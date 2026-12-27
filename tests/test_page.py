"""Regression checks for the public example and private file boundary."""
import base64
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

from pavilion.config import read_json, validate_site, validate_status
from pavilion.page import build_page

ROOT = Path(__file__).resolve().parents[1]
EXAMPLES = ROOT / "examples"


def data_of(page):
    raw = re.search(r'<script id="bootstrap" type="application/json">(.*?)</script>', page, re.S)
    return json.loads(raw[1])


class PageTests(unittest.TestCase):
    def setUp(self):
        self.site = read_json(EXAMPLES / "site.json")
        self.status = read_json(EXAMPLES / "status.json")

    def test_reproducible_offline_demo(self):
        result = build_page(self.site, self.status)
        self.assertEqual(result, build_page(self.site, self.status))
        page, csp = result[0].decode(), result[1]
        self.assertIn("connect-src 'none'", csp)
        self.assertNotIn("unsafe-inline", csp)
        self.assertNotRegex(page, r'<(?:script|link|img)[^>]+(?:src|href)="https?://')
        for tag in ["style", "script"]:
            content, = re.findall(rf"<{tag}>(.*?)</{tag}>", page, re.S)
            fingerprint = base64.b64encode(hashlib.sha256(content.encode()).digest()).decode()
            self.assertIn("'sha256-" + fingerprint + "'", csp)
            self.assertIn(fingerprint, page)
        self.assertEqual(data_of(page), {"site": self.site, "status": self.status, "live": False})
        self.assertTrue(self.site["demo"])
        for service in self.site["services"]:
            self.assertRegex(service["url"], r"^https?://(?:[a-z.]+\.example|192\.0\.2\.\d+)/")

    def test_minimal_lan_only(self):
        site = {"id": "demo", "title": "LAN", "services": [
            {"id": "nas", "scope": "lan", "name": "Files", "url": "http://[2001:db8::1]:5000/"}]}
        page, _ = build_page(site)
        self.assertIsNone(data_of(page.decode())["status"])
        self.assertNotIn(b"harbor.example", page)

    def test_no_profile_injection(self):
        self.site["title"] = '</script><script>alert("demo")</script><&'
        page, _ = build_page(self.site)
        self.assertEqual(data_of(page.decode())["site"], self.site)
        self.assertNotIn(b"<script>alert", page)

    def test_editor_rejects_snapshots(self):
        for editor in ("portable", "extension"):
            with self.assertRaises(ValueError):
                build_page(self.site, self.status, editor=editor)

    def test_reject_invalid_profiles(self):
        for addr in ["javascript:alert(1)", "data:text/html,demo", "https://user:pass@app.example",
                     "http://demo.example/?key=secret", "//example.org", "https://demo.example/#secret",
                     "https://example.org:70000", "https://x.example\\@a.example/"]:
            with self.subTest(address=addr), self.assertRaises(ValueError):
                self.site["services"][0]["url"] = addr
                validate_site(self.site)
        for update in ({"identity_file": "/unused"}, {"devices": [self.site["devices"][0]] * 2},
                       {"devices": [{"id": "x", "name": "X", "site": "none"}]},
                       {"devices": [{"id": "__proto__", "name": "X"}]},
                       {"services": [{"id": "x", "name": "X", "scope": "private", "secret": "omit"}]}):
            with self.assertRaises(ValueError):
                validate_site({**read_json(EXAMPLES / "site.json"), **update})

    def test_reject_raw_or_ambiguous_samples(self):
        for raw in ({"Self": {}}, {"PrivateKey": "omit"}, {"sources": {"here": {"token": "x"}}}):
            with self.assertRaises(ValueError):
                validate_status({**self.status, **raw})
        self.status["services"]["console"]["route4"] = []
        with self.assertRaises(ValueError):
            validate_status(self.status)

    def test_build_custom_site_defaults_to_its_directory(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "site.json"
            path.write_text('{"id":"my-portal","title":"My portal"}', encoding="utf-8")
            subprocess.run([sys.executable, "-B", "-m", "pavilion", "build", "--site", str(path)],
                           cwd=ROOT, capture_output=True, check=True)
            result = Path(d) / "index.html"
            self.assertEqual(result.stat().st_mode & 0o777, 0o600)
            self.assertIsNone(data_of(result.read_text(encoding="utf-8"))["status"])
