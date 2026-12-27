"""Check the source tree or exact Git index for common accidental disclosures.

This is a project-specific safeguard. Review the diff, history, authors and license separately.
Never print the value that triggered a check.
"""
import argparse
import hashlib
import ipaddress
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
EXAMPLES = {"examples/site.json", "examples/status.json", "examples/pavilion.json"}
SCHEMA = "pavilion/site-v1.schema.json"
SKIP = {".git", ".venv", "__pycache__", ".pytest_cache", ".ruff_cache", "dist", "build", "node_modules"}
# Only these reviewed font subsets and illustrations may bypass the UTF-8 check.
ART = {
    "pavilion/static/garden/InterStudy.woff2": "fa096d05e5e7f9a8f3128e576514768af718d40adaba620caace9ad12fdcad4b",
    "pavilion/static/garden/WenKai.woff2": "12972147bd26296c2bc1083d59fc512324ddbe1446bc100364e6cd20ae8df418",
    "pavilion/static/garden/bamboo.webp": "22f7cce5918f5fe299bb2aa52115e769293ceaf56305aba9b5dbf8fe5c8ff2d6",
    "pavilion/static/garden/pavilion.webp": "5f9a08ea2e4204882ab578d66966c89fffe82252db414de6b3f737f4c821964c",
    "pavilion/static/garden/stream.webp": "0bcca6c817320785e8ae1ebf3e7f85fd094b63a3cdce886938b599b53a60e815",
}
PATTERNS = {
    "tailnet domain": r"(?i)\b[a-z0-9-]+\.ts\.net\b",
    "credential material": r"-----BEGIN [A-Z ]*PRIVATE KEY-----|tskey-\w+-|gh[pousr]_[a-zA-Z0-9]{20,}",
    "SSH key": r"(?:ssh-(?:ed25519|rsa)|ecdsa-sha2-[\w-]+)\s+AAAA",
    "home directory": r"(?:/[h]ome/[^/\s]+/|/[r]oot/|[A-Z]:\\Users\\[^\\]+\\)",
    "LAN address": r"(?<![\d.])(?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2}\b",
    "email": r"[\w.+-]+@(?![\w.-]+\.example\b|example\.(?:invalid|org|com|net)\b)[\w.-]+\.[a-zA-Z]{2,}\b",
}
DOCUMENTATION = tuple(map(ipaddress.ip_network, (
    "192.0.2.0/24", "198.51.100.0/24", "203.0.113.0/24", "2001:db8::/32")))


def tree(folder):
    for path in sorted(folder.iterdir()):
        name = path.relative_to(ROOT).as_posix()
        if path.is_symlink():
            yield name, None
        elif path.name not in SKIP:
            if path.is_dir():
                yield from tree(path)
            else:
                yield name, path.read_bytes() if path.is_file() else None


def index():
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=ROOT)

    if Path(git("rev-parse", "--show-toplevel").decode().strip()).resolve() != ROOT:
        sys.exit("Run this check in a dedicated Pavilion repository.")
    for item in git("ls-files", "--stage", "-z").split(b"\0"):
        if item:
            meta, path = item.split(b"\t", 1)
            mode, oid, stage = meta.split()
            normal = mode in {b"100644", b"100755"} and stage == b"0"
            yield path.decode(), git("cat-file", "blob", oid.decode()) if normal else None


def example(name, obj):
    if name == "examples/pavilion.json":
        # This one can be imported. Only the reviewed fictional bookmarks belong here.
        if (obj.get("version") != 1 or "network" in obj or "demo" in obj or not obj["services"] or
                any(not urlsplit(service["url"]).hostname.endswith(".example") for service in obj["services"])):
            raise ValueError
    elif name.endswith("site.json"):
        if obj.get("demo") is not True or not obj.get("suffix", "").endswith(".example"):
            raise ValueError
        for service in obj["services"]:
            host = urlsplit(service["url"]).hostname
            if not host.endswith(".example") and not is_doc_ip(host):
                raise ValueError
        for device in obj["devices"]:
            if device.get("lan") and not is_doc_ip(device["lan"]):
                raise ValueError
    else:
        for entry in [*obj["nodes"].values(), *obj["services"].values()]:
            if any(entry.get(k) and not is_doc_ip(entry[k]) for k in ["ip", "v6"]):
                raise ValueError
        for subnet in obj.get("subnetRoutes", []):
            network = ipaddress.ip_network(subnet)
            if not any(network.version == doc.version and network.subnet_of(doc) for doc in DOCUMENTATION):
                raise ValueError


def is_doc_ip(value):
    ip = ipaddress.ip_address(value)
    return any(ip in network for network in DOCUMENTATION)


def issues(name, raw):
    if raw is None:
        return ["symlink, special file, submodule or unresolved conflict"]
    if (name.startswith(("deploy/", "pavilion/sources/")) or
            name in {"pavilion/web.py", "pavilion/static/live.js", "docs/deployment.md",
                     "tests/test_source.py", "tests/test_web.py"}):
        return ["outside the browser-only release"]
    if name in ART:
        return [] if hashlib.sha256(raw).hexdigest() == ART[name] else ["asset changed, review before release"]
    path = Path(name)
    reasons = []
    if (any(part in SKIP | {"private", "local", "secrets"} for part in path.parts)
            or path.name.startswith((".env", "id_")) or path.name in {"known_hosts", "authorized_keys"}
            or path.suffix in {".pem", ".key", ".crt", ".log", ".bak", ".sha256", ".p12", ".jsonl"}
            or (path.suffix == ".json" and name not in EXAMPLES and name != SCHEMA)
            or (path.suffix in {".html", ".htm"} and name != "pavilion/static/index.html")):
        reasons.append("unexpected local file")
    try:
        text = raw.decode("utf-8")
    except UnicodeError:
        return reasons + ["binary file needs manual review"]
    reasons.extend(label for label, pattern in PATTERNS.items() if re.search(pattern, text))
    if name in EXAMPLES:
        try:
            example(name, json.loads(text))
        except (ValueError, KeyError, TypeError, AttributeError):
            reasons.append("expected fictional example data")
    return reasons


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--index", action="store_true", help="read all Git index blobs, including unchanged files")
    args = parser.parse_args()
    seen = set()
    failures = []
    for name, raw in (index() if args.index else tree(ROOT)):
        seen.add(name)
        failures.extend(f"{name}: {reason}" for reason in issues(name, raw))
    required = EXAMPLES | set(ART) | {
        SCHEMA, "pavilion/static/index.html", ".gitignore", "README.md", "LICENSE", "THIRD_PARTY_NOTICES.md",
        "pavilion/static/garden/FONT-INTER-LICENSE.txt", "pavilion/static/garden/FONT-WENKAI-OFL.txt",
    }
    failures.extend(f"{name}: missing" for name in sorted(required - seen))
    if failures:
        sys.exit("\n".join(failures))
    print(f"Checked {len(seen)} files. No matches for the configured disclosure checks.")


if __name__ == "__main__":
    main()
