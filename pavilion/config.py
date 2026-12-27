"""Validate the public data contract before embedding any input in a page."""
from functools import cache
import ipaddress
import json
from pathlib import Path
import re
from urllib.parse import urlsplit


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def check(condition, reason):
    if not condition:
        raise ValueError(reason)


def fields(obj, allowed, required=""):
    check(isinstance(obj, dict) and obj.keys() <= set(allowed.split()) and
          set(required.split()) <= obj.keys(), f"expected fields from [{allowed}], required [{required}]")


def key(value):
    check(isinstance(value, str) and re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,62}", value)
          and value not in {"constructor", "prototype"}, "invalid id")


def label(value):
    check(isinstance(value, str) and value.strip() and len(value) <= 2048, "expected non-empty text")


def items(obj, name):
    rows = obj.get(name, [])
    check(isinstance(rows, list), f"expected a list of {name}")
    return rows


@cache
def site_schema():
    return read_json(Path(__file__).with_name("site-v1.schema.json"))


def _shape(value, rule, path):
    """Check the fixed subset used by our bundled schema. Never resolve user-supplied schemas."""
    if "$ref" in rule:
        rule = site_schema()["$defs"][rule["$ref"].split("/")[-1]]
    if "enum" in rule:
        check(value in rule["enum"], f"{path}: unsupported value")
        return
    kind = rule["type"]
    if kind == "object":
        check(isinstance(value, dict), f"{path}: expected an object")
        for name in rule.get("required", ()):
            check(name in value, f"{path}.{name}: required")
        for name, child in value.items():
            check(name in rule["properties"], f"{path}.{name}: unsupported field")
            _shape(child, rule["properties"][name], f"{path}.{name}")
    elif kind == "array":
        check(isinstance(value, list), f"{path}: expected an array")
        for i, child in enumerate(value):
            _shape(child, rule["items"], f"{path}[{i}]")
    elif kind == "integer":
        check(type(value) is int or (type(value) is float and value.is_integer()), f"{path}: expected an integer")
        check(rule.get("minimum", value) <= value <= rule.get("maximum", value), f"{path}: out of range")
        check(value == rule.get("const", value), f"{path}: unsupported version")
    elif kind == "boolean":
        check(type(value) is bool, f"{path}: expected a boolean")
    elif kind in ("string", ["string", "null"]):
        if value is None and isinstance(kind, list):
            return
        check(isinstance(value, str) and len(value) <= rule.get("maxLength", 2048), f"{path}: invalid text")
        pattern = rule["pattern"]
        match = re.fullmatch if pattern.startswith("^") else re.search
        check(match(pattern, value), f"{path}: invalid format")
    else:
        raise ValueError("unexpected type in bundled schema")


def validate_url(value, path="url"):
    _shape(value, site_schema()["$defs"]["url"], path)
    try:
        url = urlsplit(value)
        host = url.hostname or ""
        valid = host and url.port != 0 and url.username is None and url.password is None
        # urlsplit accepts dotted numbers even when the browser rejects them as IP addresses.
        if re.fullmatch(r"(?:[0-9]+\.){3}[0-9]+\.?", host):
            ipaddress.IPv4Address(host.removesuffix("."))
    except ValueError:
        valid = False
    check(valid, f"{path}: invalid HTTP(S) address")


def _references(data):
    """Uniqueness, references and URL parsing require more than field types."""
    network = data.get("network", {})

    def unique(rows, path):
        ids = set()
        for i, row in enumerate(rows):
            check(row["id"] not in ids, f"{path}[{i}].id: duplicate id")
            ids.add(row["id"])
        return ids

    sites = unique(network.get("sites", []), "network.sites")
    devices = unique(network.get("devices", []), "network.devices")
    unique(data.get("services", []), "services")
    for i, device in enumerate(network.get("devices", [])):
        check(device.get("site") is None or device["site"] in sites, f"network.devices[{i}].site: unknown site")
    for i, service in enumerate(data.get("services", [])):
        path = f"services[{i}]"
        if "url" in service:
            validate_url(service["url"], f"{path}.url")
        check(service.get("host") is None or service["host"] in devices, f"{path}.host: unknown device")
        for j, step in enumerate(service.get("steps", [])):
            check(step.get("device") is None or step["device"] in devices,
                  f"{path}.steps[{j}].device: unknown device")
    for i, link in enumerate(network.get("links", [])):
        check(link["from"] in devices and link["to"] in devices and link["from"] != link["to"],
              f"network.links[{i}]: expected two different registered devices")


def site_document(site):
    """Validate a personal profile and upgrade legacy flat files without mutating them."""
    check(isinstance(site, dict), "expected a homepage configuration")
    if "version" in site:
        check(type(site["version"]) in (int, float) and site["version"] == 1, "unsupported profile version")
    else:
        fields(site, "id title demo suffix sites devices services links", "id title")
        check(site.get("demo", False) is False, "demo data cannot be imported as a personal profile")
        network = {k: site[k] for k in site_schema()["properties"]["network"]["properties"] if k in site}
        site = {"version": 1, **{k: site[k] for k in ("id", "title", "services") if k in site}}
        if network:
            site["network"] = network
    _shape(site, site_schema(), "site")
    _references(site)
    return site


def validate_site(site):
    """Adapt the public format to the flat view model. Only read-only builds allow a demo."""
    if isinstance(site, dict) and "version" not in site:
        if "demo" in site:
            check(type(site["demo"]) is bool, "demo must be boolean")
        site_document({k: v for k, v in site.items() if k != "demo"})
        return site
    doc = site_document(site)
    return {**{k: doc[k] for k in ("id", "title", "services") if k in doc}, **doc.get("network", {})}


def validate_status(data):
    """Reject raw provider responses, credentials and unknown keys instead of passing them through."""
    fields(data, "version sampledAt collector nodes services sources pending exitOptions subnetRoutes",
           "version sampledAt nodes services sources")
    check(type(data["version"]) is int and data["version"] == 1 and
          type(data["sampledAt"]) is int and data["sampledAt"] > 0, "invalid status version or time")
    for section in ("nodes", "services", "sources"):
        check(isinstance(data[section], dict), "expected a status mapping")
        for name, row in data[section].items():
            key(name)
            if section == "sources":
                if row is None:
                    continue
                fields(row, "at peers", "at peers")
                check(type(row["at"]) is int and isinstance(row["peers"], dict), "invalid observation")
                for other, mode in row["peers"].items():
                    key(other)
                    check(mode in ("direct", "derp", "peer", "unknown"), "unknown link type")
                continue
            if section == "nodes":
                fields(row, "ip v6 online os tags")
                check(row.get("online") is None or type(row["online"]) is bool, "invalid online flag")
                if "os" in row:
                    label(row["os"])
                for tag in items(row, "tags"):
                    label(tag)
            else:
                fields(row, "ip v6 owner state route4 route6", "state")
                check(row["state"] in {"ok", "partial", "split", "missing", "absent"}, "invalid route state")
                for name in items(row, "route4") + items(row, "route6"):
                    key(name)
                if row.get("owner") is not None:
                    key(row["owner"])
                if row["state"] == "ok":
                    check(row.get("owner") in data["nodes"] and row.get("route4") == row.get("route6")
                          == [row["owner"]], "ambiguous service owner")
            for addr, version in (("ip", 4), ("v6", 6)):
                if row.get(addr) is not None:
                    check(isinstance(row[addr], str) and ipaddress.ip_address(row[addr]).version == version,
                          "invalid address family")
    if data.get("collector") is not None:
        key(data["collector"])
    for name in items(data, "pending"):
        key(name)
    for subnet in items(data, "subnetRoutes"):
        ipaddress.ip_network(subnet)
    check(type(data.get("exitOptions", 0)) is int and data.get("exitOptions", 0) >= 0, "invalid exit count")
    return data
