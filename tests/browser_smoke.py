"""Optional offline smoke tests. Run as a normal user with Chrome/Chromium installed."""
import argparse
import base64
import hashlib
import html
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from pavilion.config import read_json
from pavilion.page import POEMS, build_page
from pavilion.release import EMPTY


def allow_script(source):
    return "'sha256-" + base64.b64encode(hashlib.sha256(source.encode()).digest()).decode() + "'"


def test_page(mode, poetry=False):
    site = read_json(ROOT / "examples/site.json")
    status = read_json(ROOT / "examples/status.json")
    if mode == "portable":
        page = build_page(EMPTY, editor="portable", poetry=poetry)[0].decode()
    else:
        page = build_page(site, status, poetry=poetry)[0].decode()
    before = """window.failures=[];
window.addEventListener('error', ev => window.failures.push(ev.message));
window.addEventListener('securitypolicyviolation', ev => window.failures.push(ev.violatedDirective));
window.calls=[];
window.fetch=async url=>{
  window.calls.push(url);
  throw Error('unexpected network request');
};
"""
    if poetry:
        # Install a controlled API before boot. The first request stays pending until
        # the test has checked that the rest of the homepage is usable without it.
        before += "window.poemEndpoint=" + json.dumps(POEMS) + """;
window.poemCalls=[];
window.poemAnswer=new Promise(resolve=>{window.deliverPoem=resolve});
const statusFetch=window.fetch;
window.fetch=async (url,opts)=>{
  if (!url.startsWith(window.poemEndpoint+'?')) return statusFetch(url,opts);
  poemCalls.push({url,opts});
  const answer=await poemAnswer;
  if (answer==='fail') throw Error('offline');
  if (answer==='pending') return new Promise((resolve,reject)=>{
    if (opts.signal.aborted) reject(Error());
    else opts.signal.addEventListener('abort',()=>reject(Error()));
  });
  if (answer instanceof Response) return answer;
  return new Response(JSON.stringify({data:answer}),{headers:{'Content-Type':'application/json'}});
};
localStorage.setItem('pavilion:garden:v1', JSON.stringify({source:'local'}));
localStorage.setItem('pavilion:shiquan:v1:attempt', String(Date.now()));
"""
    after = (ROOT / "tests/browser_smoke.js").read_text(encoding="utf-8")
    page = page.replace("script-src ", f"script-src {allow_script(before)} {allow_script(after)} ", 1)
    page = re.sub(r"<body(?:\s[^>]*)?>", lambda m: m[0] + f"<script>{before}</script>", page, count=1)
    return page.replace("</body>", f"<script>{after}</script></body>", 1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chrome", default=shutil.which("google-chrome") or shutil.which("chromium"))
    browser = parser.parse_args().chrome
    if not browser:
        parser.error("Pass the location of Chrome or Chromium with --chrome")
    with tempfile.TemporaryDirectory() as temp:
        folder = Path(temp)
        cases = [(360, True, "demo"), (728, False, "demo"), (1280, False, "demo"),
                 (360, False, "portable"), (1440, True, "portable")]
        # Include shorter screens where only the body of the appearance dialog can scroll.
        sizes = [(width, 1000, dark, mode) for width, dark, mode in cases]
        for width, height, dark, mode in sizes + [
                (360, 800, False, "poetry-demo"), (1440, 900, True, "poetry-demo"),
                (390, 844, False, "poetry-portable"),
                (700, 460, False, "poetry-demo"), (390, 680, True, "poetry-demo"),
                (844, 390, False, "poetry-demo"), (1024, 768, True, "poetry-demo"),
                (320, 568, True, "poetry-portable"), (1366, 768, False, "poetry-portable")]:
            path = folder / f"{mode}-{width}.html"
            path.write_text(test_page(mode.removeprefix("poetry-"), mode.startswith("poetry-")), encoding="utf-8")
            cmd = [browser, "--headless", "--disable-background-networking", "--disable-component-update",
                   "--disable-sync", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
                   "--host-resolver-rules=MAP * ~NOTFOUND", f"--user-data-dir={folder / path.stem}",
                   # Allow for cross-process Web Locks in the scheduled poetry cases.
                   "--virtual-time-budget=4500" if mode.startswith("poetry-") else "--virtual-time-budget=1400",
                   f"--window-size={width},{height}", "--dump-dom"]
            if dark:
                cmd.append("--force-dark-mode")
            if (mode, width) in {("portable", 360), ("poetry-portable", 320)}:
                cmd.append("--force-prefers-reduced-motion")
            process = subprocess.run([*cmd, path.as_uri()], capture_output=True, text=True, timeout=20)
            match = re.search(r"<output id=\"qa\">(.*?)</output>", process.stdout, re.S)
            if process.returncode or not match:
                sys.exit(f"Browser did not complete for {path.stem}: {process.stderr[-450:]}")
            result = json.loads(html.unescape(match[1]))
            print(f"{width}x{height}, dark={dark}, {mode}: {result['checks']} checks")
            if result["errors"]:
                sys.exit("\n".join(result["errors"]))


if __name__ == "__main__":
    main()
