"""Run from the project root with python3 -m pavilion."""
import argparse
import json
import os
from pathlib import Path
import sys
import tempfile

from .config import read_json, site_document
from .page import build_page


def build(args):
    example = Path(__file__).resolve().parents[1] / "examples"
    if not args.site and args.status:
        raise ValueError("--status requires --site")
    site = read_json(args.site or example / "site.json")
    status = read_json(args.status) if args.status else None
    if not args.site:
        status = read_json(example / "status.json")
    page, _ = build_page(site, status, poetry=args.poetry)
    name = "poetry.html" if args.poetry else "index.html"
    demo = Path("dist/poetry/index.html" if args.poetry else "dist/index.html")
    output = args.output or (args.site.with_name(name) if args.site else demo)
    if output.suffix.lower() not in (".html", ".htm"):
        raise ValueError("expected an HTML output path")
    output.parent.mkdir(parents=True, exist_ok=True)
    # Publish a complete page atomically. Personal builds are owner-readable only.
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as tmp:
        staged = Path(tmp.name)
        try:
            tmp.write(page)
            tmp.flush()
            if not args.site:
                staged.chmod(0o644)
            staged.replace(output)
        finally:
            staged.unlink(missing_ok=True)
    print(output.resolve())


def config(args):
    """Check a personal file, optionally writing an importable v1 copy."""
    limit = 1024 * 1024
    if args.site.stat().st_size > limit:
        raise ValueError("browser profiles must be at most 1 MiB")
    doc = site_document(read_json(args.site))
    if args.output:
        if args.output.suffix.lower() != ".json":
            raise ValueError("expected a new .json file")
        data = (json.dumps(doc, ensure_ascii=False, indent=2) + "\n").encode()
        if len(data) > limit:
            data = json.dumps(doc, ensure_ascii=False, separators=(",", ":")).encode()
        if len(data) > limit:
            raise ValueError("the v1 file exceeds 1 MiB")
        # Never replace the input or a pre-existing backup.
        with open(args.output, "xb", opener=lambda path, flags: os.open(path, flags, 0o600)) as out:
            out.write(data)
    print(f"Valid Pavilion v1 profile ({len(doc.get('services', []))} services)")


def package(args):
    from .release import package_files
    for name, body in package_files(args.extension, poetry=args.poetry).items():
        output = Path("dist/poetry" if args.poetry else "dist") / name
        output.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as tmp:
            tmp.write(body)
        staged = Path(tmp.name)
        staged.chmod(0o644)
        staged.replace(output)
        print(output.resolve())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(required=True)
    static = commands.add_parser("build", help="build an offline HTML page (demo by default)")
    static.add_argument("--site", type=Path, help="personal site.json, no sample data added")
    static.add_argument("--status", type=Path, help="optional filtered status.json")
    static.add_argument("--output", type=Path,
                        help="with --site, defaults to index.html or poetry.html next to the configuration")
    static.set_defaults(command=build)
    profile = commands.add_parser("config", help="validate or upgrade a personal homepage profile offline")
    profile.add_argument("site", type=Path, help="a v1 or legacy JSON file")
    profile.add_argument("--output", type=Path, help="write a new v1 .json file without replacing existing files")
    profile.set_defaults(command=config)
    release = commands.add_parser("package", help="build clean, empty, browser-ready artifacts locally")
    release.add_argument("--extension", action="store_true", help="also package a Manifest V3 zip (ImageMagick 7)")
    release.set_defaults(command=package)
    for command in (static, release):
        command.add_argument("--poetry", action="store_true",
                             help="use the minimal homepage with local scenery and optional Shiquan poems")
    args = parser.parse_args()
    try:
        args.command(args)
    except (ValueError, KeyError, OSError, TypeError) as exc:
        sys.exit(f"pavilion: {exc}")


if __name__ == "__main__":
    main()
