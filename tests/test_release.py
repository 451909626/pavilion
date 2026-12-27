"""The public package is always created from a blank profile."""
import hashlib
import io
import json
from pathlib import Path
import re
import shutil
import struct
import unittest
import zipfile

from pavilion.page import build_page
from pavilion.release import EMPTY, extension_files, package_files, SIZES
from tools.check_public import issues


class ReleaseTests(unittest.TestCase):
    def test_license_notices_travel_with_pages(self):
        root = Path(__file__).resolve().parents[1]
        project = (root / "LICENSE").read_text(encoding="utf-8").encode()
        self.assertTrue(project.startswith(b"MIT License\n"))
        self.assertIn(b"Copyright (c) 2026 Cloud Yip", project)
        for poetry in (False, True):
            with self.subTest(poetry=poetry):
                pages = (build_page(EMPTY, poetry=poetry)[0],
                         package_files(poetry=poetry)["pavilion.html"],
                         extension_files(poetry=poetry)["index.html"])
                for page in pages:
                    head = page.split(b"</head>", 1)[0]
                    self.assertEqual(head.count(project), 1)
                    for name in ("FONT-INTER-LICENSE.txt", "FONT-WENKAI-OFL.txt"):
                        font = root / "pavilion/static/garden" / name
                        self.assertEqual(head.count(font.read_text(encoding="utf-8").encode()), int(poetry))

    def test_no_status_client_in_browser_pages(self):
        for poetry in (False, True):
            with self.subTest(poetry=poetry):
                extension = extension_files(poetry=poetry)
                portable = package_files(poetry=poetry)["pavilion.html"]
                for raw in (portable, extension["app.js"]):
                    self.assertNotIn(b"/api/status", raw)
                    self.assertNotIn(b"function activityView(", raw)
                    if not poetry:
                        self.assertNotIn(b"fetch(", raw)
                for raw in (portable, extension["index.html"]):
                    state = json.loads(re.search(rb'id="bootstrap" type="application/json">(.*?)</script>', raw)[1])
                    self.assertEqual(state["site"], {"id": "local", "title": "我的网络", "services": []})
                    self.assertFalse(state["live"])
                    self.assertIsNone(state["status"])
                self.assertNotIn(b"/api/status", build_page(EMPTY, poetry=poetry)[0])

    def test_artwork_and_typography_are_local(self):
        """Scenery must work offline and must not disclose page visits to an asset host."""
        files = extension_files()
        for label, raw in [
            ("standalone", package_files()["pavilion.html"]),
            ("new-tab page", files["index.html"]),
            ("new-tab styles", files["app.css"]),
        ]:
            with self.subTest(label):
                text = raw.decode()
                self.assertNotRegex(text, r"""(?i)@import\s+|url\(\s*['"]?(?:https?:)?//""")
                self.assertNotRegex(
                    text, r"""(?i)<(?:img|image|use|source|video|audio|script|link)\b[^>]*"""
                          r"""(?:href|src|srcset|poster)\s*=\s*['"](?:https?:)?//""")

    def test_portable_has_no_linked_sample_or_observer(self):
        result = package_files()
        self.assertEqual(set(result), {"pavilion.html", "SHA256SUMS"})
        page = result["pavilion.html"].decode()
        state = json.loads(re.search(r'id="bootstrap" type="application/json">(.*?)</script>', page)[1])
        self.assertEqual(state["editor"], "portable")
        self.assertEqual(state["site"]["services"], [])
        self.assertFalse(state["live"])
        self.assertIsNone(state["status"])
        self.assertNotIn("harbor.example", page)
        self.assertIn("connect-src 'none'", page)
        self.assertEqual(result["SHA256SUMS"].decode().split()[0], hashlib.sha256(page.encode()).hexdigest())

    def test_manifest_and_local_resources(self):
        files = extension_files()
        manifest = json.loads(files["manifest.json"])
        self.assertEqual(manifest["manifest_version"], 3)
        self.assertEqual(manifest["permissions"], ["storage"])
        for key in ("host_permissions", "content_scripts", "background", "chrome_settings_overrides"):
            self.assertNotIn(key, manifest)
        self.assertEqual(manifest["chrome_url_overrides"], {"newtab": "index.html"})
        self.assertIn("connect-src 'none'", manifest["content_security_policy"]["extension_pages"])
        self.assertIn(b'<script src="app.js">', files["index.html"])
        self.assertNotIn(b"<script>", files["index.html"])
        self.assertNotIn(b"<style>", files["index.html"])
        self.assertNotIn(b"chrome.storage.sync", files["app.js"])
        self.assertNotIn(b"harbor.example", files["app.js"])

    @unittest.skipUnless(shutil.which("magick"), "optional ImageMagick 7 extension build")
    def test_extension_zip(self):
        files = package_files(extension=True)
        self.assertEqual(files, package_files(extension=True))
        with zipfile.ZipFile(io.BytesIO(files["pavilion-extension.zip"])) as archive:
            self.assertIsNone(archive.testzip())
            self.assertEqual(set(archive.namelist()), set(extension_files()) | {f"icon-{n}.png" for n in SIZES})
            for size in SIZES:
                icon = archive.read(f"icon-{size}.png")
                self.assertEqual(struct.unpack(">II", icon[16:24]), (size, size))

    def test_publish_check_blocks_unexpected_files(self):
        for name in ["pavilion/web.py", "pavilion/sources/adapter.py", "pavilion/static/live.js",
                     "deploy/example.service", "examples/collector.json", "inbox/site.json", ".env", "known_hosts", "personal.html", "dist/SHA256SUMS"]:
            self.assertTrue(issues(name, b""))
        self.assertTrue(issues("examples/site.json", b'{"id":"home"}'))
        self.assertTrue(issues("external", None))
        self.assertFalse(issues("docs/setup.md", b"Offline setup"))
