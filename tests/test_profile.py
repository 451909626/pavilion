"""Homepage files use the same contract in the editor, build and migration command."""
import copy
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

from pavilion.config import read_json, site_document, site_schema, validate_site
from pavilion.page import build_page
from pavilion.release import EMPTY, extension_files, portable_page
from tools.check_public import issues

try:
    from jsonschema import Draft202012Validator
except ImportError:
    Draft202012Validator = None

ROOT = Path(__file__).resolve().parents[1]
EXAMPLE = ROOT / "examples" / "pavilion.json"


def bootstrap(raw):
    return json.loads(re.search(rb'id="bootstrap" type="application/json">(.*?)</script>', raw)[1])


class ProfileTests(unittest.TestCase):
    def setUp(self):
        self.doc = read_json(EXAMPLE)
        self.legacy = read_json(ROOT / "examples" / "site.json")
        self.legacy.pop("demo")

    def test_minimal_and_example(self):
        self.assertEqual(site_document(EMPTY), {"version": 1, **EMPTY})
        self.assertEqual(validate_site({"version": 1, "title": "家", "id": "home"}),
                         {"id": "home", "title": "家"})
        self.assertEqual(site_document(self.doc), self.doc)
        self.assertFalse(issues("examples/pavilion.json", EXAMPLE.read_bytes()))
        self.doc["services"][0]["url"] = "https://not-an-example.test/"
        self.assertTrue(issues("examples/pavilion.json", json.dumps(self.doc).encode()))

    def test_lossless_legacy_migration(self):
        original = copy.deepcopy(self.legacy)
        upgraded = site_document(self.legacy)
        self.assertEqual(self.legacy, original)
        self.assertEqual(set(upgraded), {"version", "id", "title", "services", "network"})
        self.assertEqual(set(upgraded["network"]), {"suffix", "sites", "devices", "links"})
        self.assertEqual(validate_site(upgraded), original)
        self.assertEqual(site_document(upgraded), upgraded)
        for poetry in (False, True):
            old_page, old_policy = build_page(original, poetry=poetry)
            new_page, new_policy = build_page(upgraded, poetry=poetry)
            self.assertEqual(bootstrap(old_page), bootstrap(new_page))
            self.assertEqual(old_policy, new_policy)

    def test_demo_is_for_read_only_builds(self):
        demo = {**self.legacy, "demo": True}
        self.assertEqual(validate_site(demo), demo)
        with self.assertRaises(ValueError):
            site_document(demo)
        self.assertEqual(site_document({**self.legacy, "demo": False}), site_document(self.legacy))

    def test_rejects_unknown_or_mixed_documents(self):
        for update in ({"version": True}, {"version": 2}, {"version": None}, {"version": "1"},
                       {"sites": []}, {"network": {"status": {}}}, {"appearance": []}, {"demo": True},
                       {"status": {}}, {"collector": {}}, {"__proto__": {}}, {"id": "prototype"},
                       {"id": "home\n"}, {"services": [self.doc["services"][0]] * 2}):
            with self.subTest(update=update), self.assertRaises(ValueError):
                validate_site({**self.doc, **update})
        for key in ("network", "appearance"):
            with self.assertRaises(ValueError):
                site_document({**EMPTY, key: {}})

    def test_checks_references_and_addresses(self):
        service = self.doc["services"][0]
        for more in ({"steps": [{"name": "Next", "device": "missing"}]}, {"host": "none"},
                     {"url": "https://user@files.example/"}, {"url": "https://files.example:65536/"},
                     {"url": "https://256.300.1.1/"}, {"url": "http://files|bad.example/"},
                     {"url": "http://%zz/"}, {"url": "http://[::1]extra/"},
                     {"url": "https://files.example/?", "tracked": False}, {"url": "https:///path"},
                     {"url": "https://files.example/#"}, {"url": "https://files.example/\n"}):
            with self.subTest(more=more), self.assertRaises(ValueError):
                validate_site({**self.doc, "services": [{**service, **more}]})
        for network in ({"devices": [{"id": "a", "name": "A", "site": "missing"}]},
                        {"devices": [{"id": "a", "name": "A"}],
                         "links": [{"from": "a", "to": "a", "label": "loop"}]}):
            with self.assertRaises(ValueError):
                site_document({**self.doc, "network": network})

    def test_validates_both_appearances_even_if_inactive(self):
        bad = [
            {"garden": {"tone": "dawn"}}, {"garden": {"hours": True}}, {"garden": {"hours": 25}},
            {"garden": {"hours": 1.5}}, {"garden": {"levels": {"stream": -1}}},
            {"garden": {"layers": {"bamboo": 1}}}, {"garden": {"showPoem": "false"}},
            {"garden": {"font": "Font\n"}}, {"garden": {"font": "A"*121}},
            {"garden": {"cachedPoem": {}}}, {"garden": {"source": "local"}},
            {"scroll": {"grain": 101}}, {"scroll": {"ink": "blue"}}, {"unknown": {}},
        ]
        for appearance in bad:
            with self.subTest(appearance=appearance), self.assertRaises(ValueError):
                site_document({**self.doc, "appearance": appearance})

    def test_appearance_is_data_only(self):
        appearance = {"garden": {"font": "</script><&", "hours": 24, "showPoem": False},
                      "scroll": {"motion": "still", "grain": 0}}
        for poetry in (False, True):
            raw, policy = build_page({**self.doc, "appearance": appearance}, poetry=poetry)
            self.assertNotIn(b"</script><&", raw)
            state = bootstrap(raw)
            self.assertEqual(state["appearance"], appearance)
            self.assertNotIn("appearance", state["site"])
            self.assertNotIn("siteSchema", raw.decode())
            self.assertNotIn("json-schema.org", policy)
            for output in (extension_files(poetry=poetry)["app.js"], portable_page(poetry=poetry)[0]):
                embedded = re.search(rb"const siteSchema = (.*?);\n", output)
                self.assertEqual(json.loads(embedded[1]), site_schema())

    @unittest.skipUnless(Draft202012Validator, "optional independent JSON Schema check")
    def test_schema_with_standard_validator(self):
        schema = site_schema()
        Draft202012Validator.check_schema(schema)
        validator = Draft202012Validator(schema)
        for doc in (self.doc, site_document(self.legacy), site_document(EMPTY)):
            validator.validate(doc)
        for patch in ({"version": True}, {"version": 2}, {"network": {"unknown": 1}},
                      {"appearance": {"garden": {"hours": 0}}}, {"devices": []}):
            self.assertFalse(validator.is_valid({**self.doc, **patch}))

    def test_config_command_is_non_destructive(self):
        def run(*args):
            return subprocess.run([sys.executable, "-B", "-m", "pavilion", "config", *args],
                                  cwd=ROOT, capture_output=True)

        with tempfile.TemporaryDirectory() as workdir:
            old, new = Path(workdir)/"old.json", Path(workdir)/"new.json"
            original = json.dumps(self.legacy, ensure_ascii=False)
            old.write_text(original, encoding="utf-8")
            self.assertEqual(run(old).returncode, 0)
            self.assertFalse(new.exists())
            self.assertEqual(run(old, "--output", new).returncode, 0)
            self.assertEqual(new.stat().st_mode & 0o777, 0o600)
            self.assertEqual(read_json(new), site_document(self.legacy))
            self.assertNotEqual(run(old, "--output", old).returncode, 0)
            self.assertEqual(old.read_text(encoding="utf-8"), original)
            new.unlink()
            old.write_text('{"version":2}', encoding="utf-8")
            self.assertNotEqual(run(old, "--output", new).returncode, 0)
            self.assertFalse(new.exists())
