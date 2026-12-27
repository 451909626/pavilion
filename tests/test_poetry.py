"""The optional poetry presentation must not weaken the default release."""
import base64
import hashlib
import json
import re
import unittest

from pavilion.page import POEMS, STATIC, build_page
from pavilion.release import EMPTY, extension_files, package_files
from tools.check_public import ART, issues


class PoetryTests(unittest.TestCase):
    def test_no_poems_or_source_selector_in_deliverables(self):
        pages = [build_page(EMPTY, poetry=True)[0]]
        pages.append(package_files(poetry=True)["pavilion.html"])
        pages.append(b"".join(extension_files(poetry=True).values()))
        for page in pages:
            self.assertIn(POEMS.encode(), page)
            for text in ("山居秋暝", "竹里馆", "宿建德江", "独坐敬亭山", "鸟鸣涧", "鹿柴",
                         "明月松间照", "anthology", "诗源", "本地 6 首", "look.source"):
                self.assertNotIn(text.encode(), page, text)

    def test_appearance_styles_are_isolated(self):
        for poetry in (False, True):
            sheet = (STATIC / "styles" / ("garden-studio.css" if poetry else "studio.css")).read_bytes()
            unused = (STATIC / "styles" / ("studio.css" if poetry else "garden-studio.css")).read_bytes()
            for output in (extension_files(poetry=poetry)["app.css"], package_files(poetry=poetry)["pavilion.html"]):
                self.assertIn(sheet, output)
                self.assertNotIn(unused, output)

    def test_offline_policy_and_edition_are_separate(self):
        raw, policy = build_page(EMPTY)
        self.assertIn("connect-src 'none'", policy)
        self.assertNotIn(POEMS.encode(), raw)
        self.assertNotIn(b"data:font/woff2", raw)
        page, policy = build_page(EMPTY, poetry=True)
        self.assertIn(f"connect-src {POEMS};", policy)
        self.assertNotIn("unsafe-inline", policy)
        self.assertIn("font-src data:", policy)
        self.assertEqual((page, policy), build_page(EMPTY, poetry=True))
        for tag in ["script", "style"]:
            content, = re.findall(rf"<{tag}>(.*?)</{tag}>", page.decode(), re.S)
            hash_value = base64.b64encode(hashlib.sha256(content.encode()).digest()).decode()
            self.assertIn(f"'sha256-{hash_value}'", policy)

    def test_local_art_and_font_notices(self):
        page = package_files(poetry=True)["pavilion.html"].decode()
        self.assertNotRegex(page, r"""(?i)@import\s+|url\(\s*['"]?(?:https?:)?//""")
        self.assertIn("Copyright 2021-2026 LXGW", page)
        self.assertIn("The Inter Project Authors", page)
        for name in ART:
            data = (STATIC / "garden" / name.split('/')[-1]).read_bytes()
            self.assertFalse(issues(name, data))
            self.assertTrue(issues(name, data + b"unreviewed"))
            self.assertTrue(issues("new.woff2", data))
            self.assertEqual(page.count(base64.b64encode(data).decode()), 1)
        self.assertEqual(page.count("data:image/webp;base64,"), 3)
        self.assertNotIn("url(stream.webp)", page)
        self.assertNotIn("stream.svg", page)
        self.assertNotIn("harbor.example", page)

    def test_extension_permissions(self):
        files = extension_files(poetry=True)
        manifest = json.loads(files["manifest.json"])
        self.assertEqual(manifest["permissions"], ["storage"])
        self.assertNotIn("host_permissions", manifest)
        csp = manifest["content_security_policy"]["extension_pages"]
        self.assertIn(f"connect-src {POEMS};", csp)
        self.assertIn("font-src data:", csp)
        self.assertNotIn(b"<script>", files["index.html"])
        self.assertIn(b"data:font/woff2", files["app.css"])
        self.assertEqual(files["app.css"].count(b"data:image/webp;base64,"), 3)
        self.assertIn(b"queryLocalFonts", files["app.js"])
        self.assertNotIn(b"queryLocalFonts", extension_files()["app.js"])
        default = json.loads(extension_files()["manifest.json"])
        self.assertIn("connect-src 'none'", default["content_security_policy"]["extension_pages"])
