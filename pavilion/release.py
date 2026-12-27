"""Deterministic local release artifacts. No network, Git data or personal profiles."""
import hashlib
import io
import json
import re
import shutil
import subprocess
import zipfile

from .page import POEMS, build_page

EMPTY = {"id": "local", "title": "我的网络", "services": []}
SIZES = (16, 32, 48, 128)
MANIFEST = {
    "manifest_version": 3,
    "name": "Pavilion · 兰亭",
    "description": "将新标签页替换为你的局域网与私域服务导航，在本机管理常用入口和设备地址。",
    "version": "0.1.0",
    "permissions": ["storage"],
    "chrome_url_overrides": {"newtab": "index.html"},
    "icons": {str(n): f"icon-{n}.png" for n in SIZES},
    "content_security_policy": {
        "extension_pages": "default-src 'self'; script-src 'self'; style-src 'self'; "
                           "img-src 'self' data: blob:; connect-src 'none'; object-src 'none'; "
                           "base-uri 'none'; form-action 'none'"
    },
}


def extension_files(*, poetry=False):
    """Split the standalone template into local files, as required for extension pages."""
    page = build_page(EMPTY, editor="extension", poetry=poetry)[0].decode()
    manifest = MANIFEST
    if poetry:
        policy = MANIFEST["content_security_policy"]["extension_pages"]
        manifest = {**MANIFEST, "content_security_policy": {"extension_pages":
                    policy.replace("connect-src 'none'", f"connect-src {POEMS}; font-src data:")}}
    css, = re.findall(r"<style>(.*?)</style>", page, re.S)
    js, = re.findall(r"<script>(.*?)</script>", page, re.S)
    page = page.replace(f"<style>{css}</style>", '<link rel="stylesheet" href="app.css">')
    page = page.replace(f"<script>{js}</script>", '<script src="app.js"></script>')
    page = re.sub(r'<meta http-equiv="Content-Security-Policy".*?>\n', '', page)
    page = re.sub(r'<link rel="icon".*?>', '<link rel="icon" href="icon-32.png">', page)
    return {
        "manifest.json": json.dumps(manifest, ensure_ascii=False, indent=2).encode(),
        "index.html": page.encode(), "app.css": css.encode(), "app.js": js.encode(),
    }


def extension_zip(*, poetry=False):
    files = extension_files(poetry=poetry)
    magick = shutil.which("magick")
    if not magick:
        raise ValueError("The optional extension icon build needs ImageMagick 7")
    # Draw the same 44-unit mark as the header without relying on an external SVG delegate.
    logo = ("scale 8,8 fill '#b5412d' roundrectangle 0,0 44,44 11,11 "
            "fill none stroke '#fff6e6' stroke-opacity 0.45 stroke-width 1 roundrectangle 3.5,3.5 40.5,40.5 8,8 "
            "stroke none fill '#fff6e6' circle 22,9.6 23.9,9.6 "
            "path 'M6.5 21.5Q15 20 22 11Q29 20 37.5 21.5L33 24H11Z' "
            "fill none stroke '#fff6e6' stroke-opacity 1 stroke-width 2.4 stroke-linecap round stroke-linejoin round "
            "path 'M14.5 25V33.5M29.5 25V33.5M10.5 34.5H33.5M19.5 33V28.5H24.5V33'")
    for size in SIZES:
        result = subprocess.run([magick, "-size", "352x352", "xc:none", "-draw", logo,
                                 "-resize", f"{size}x{size}", "-strip", "PNG32:-"],
                                stdout=subprocess.PIPE, timeout=15)
        if result.returncode or not result.stdout.startswith(b"\x89PNG"):
            raise ValueError("could not render extension icon")
        files[f"icon-{size}.png"] = result.stdout
    out = io.BytesIO()
    with zipfile.ZipFile(out, mode="w") as archive:
        for name, body in sorted(files.items()):
            info = zipfile.ZipInfo(name, date_time=(2024, 1, 1, 0, 0, 0))
            info.external_attr = 0o100644 << 16
            archive.writestr(info, body, compress_type=zipfile.ZIP_DEFLATED)
    return out.getvalue()


def portable_page(*, poetry=False):
    """Build the empty first-run document and its matching HTTP policy."""
    return build_page(EMPTY, editor="portable", poetry=poetry)


def package_files(extension=False, *, poetry=False):
    files = {"pavilion.html": portable_page(poetry=poetry)[0]}
    if extension:
        files["pavilion-extension.zip"] = extension_zip(poetry=poetry)
    files["SHA256SUMS"] = "".join(f"{hashlib.sha256(body).hexdigest()}  {name}\n"
                                  for name, body in files.items()).encode()
    return files
