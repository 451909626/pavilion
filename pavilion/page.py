"""Assemble one portable document from the shared shell and independent views."""
import base64
import hashlib
import json
from pathlib import Path

from .config import site_schema, validate_site, validate_status

STATIC = Path(__file__).parent / "static"
POEMS = "https://poetry.palemoky.com/api/poems/random"
# Every module before "app" only declares. The editor copies the untouched document first,
# then "app" draws the scene and applies local appearance preferences.
SCROLL = ("scene", "studio", "views/home")
GARDEN = ("garden/poetry", "garden/fonts", "garden/studio", "views/garden")


def digest(text):
    return "'sha256-" + base64.b64encode(hashlib.sha256(text.encode()).digest()).decode() + "'"


def garden_assets(css, template):
    folder = STATIC / "garden"
    for name, mime in (("bamboo.webp", "image/webp"), ("pavilion.webp", "image/webp"),
                       ("stream.webp", "image/webp"), ("WenKai.woff2", "font/woff2"),
                       ("InterStudy.woff2", "font/woff2")):
        data = base64.b64encode((folder / name).read_bytes()).decode()
        css = css.replace(f"url({name})", f'url("data:{mime};base64,{data}")')
    # These notices also travel with personal HTML copies and new-tab packages.
    licenses = "\n".join((folder / f).read_text(encoding="utf-8")
                         for f in ("FONT-INTER-LICENSE.txt", "FONT-WENKAI-OFL.txt"))
    # The portable editor snapshots the DOM as soon as the script runs.
    return css, template.replace("</head>", f"<!--\n{licenses}\n-->\n</head>")


def build_page(site, status=None, *, editor=None, poetry=False):
    if editor and (status is not None or editor not in {"portable", "extension"}):
        raise ValueError("the browser editor is only for standalone start pages")
    state = {"site": validate_site(site), "live": False,
             "status": validate_status(status) if status is not None else None}
    if "appearance" in site:
        state["appearance"] = site["appearance"]
    if editor:
        state["editor"] = editor
    if poetry:
        state["poetry"] = POEMS
    payload = json.dumps(state, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    payload = payload.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    styles = ("base", *(("garden",) if poetry else ("scene", "home")), "editor", "topology",
              "garden-studio" if poetry else "studio")
    css = "\n".join((STATIC / "styles" / f"{name}.css").read_text(encoding="utf-8") for name in styles)
    template = (STATIC / "index.html").read_text(encoding="utf-8")
    # A copy saved from the portable editor retains comments inside the document.
    license_text = (STATIC.parents[1] / "LICENSE").read_text(encoding="utf-8")
    template = template.replace("</head>", f"<!--\n{license_text}-->\n</head>")
    if poetry:
        css, template = garden_assets(css, template)
    scripts = ("icons", "model", "ui", "almanac", *(GARDEN if poetry else SCROLL),
               "views/topology", "views/directory", *(("profile", "editor") if editor else ("views/activity",)),
               "app")
    js = "\n".join((STATIC / f"{name}.js").read_text(encoding="utf-8") for name in scripts)
    if editor:
        # Only the bundled rules are used. Loading a profile never downloads a schema.
        schema = json.dumps(site_schema(), ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
        js = f"const siteSchema = {schema};\n" + js
    script = "(() => {\n'use strict';\n" + js + "\n})();"
    connection = POEMS if poetry else "'none'"
    fonts = "font-src data:; " if poetry else ""
    policy = (f"default-src 'none'; script-src {digest(script)}; style-src {digest(css)}; "
              f"connect-src {connection}; img-src data: blob:; {fonts}"
              "base-uri 'none'; form-action 'none'; object-src 'none'")
    for token, value in [("POLICY", policy), ("STYLES", css), ("SCRIPT", script), ("DATA", payload)]:
        marker = "{{" + token + "}}"
        if template.count(marker) != 1:
            raise ValueError(f"expected a single {marker}")
        template = template.replace(marker, value)
    return template.encode(), policy + "; frame-ancestors 'none'"
