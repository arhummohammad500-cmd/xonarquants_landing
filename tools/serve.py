"""Local preview that behaves like Vercel for this site: clean URLs, headers from vercel.json,
and the /api functions (run with Node, env from code/.env.local if present).
Usage: python3 tools/serve.py [port]   (serves ./landing)"""
import json, os, re, subprocess, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "landing")
CFG = json.load(open(os.path.join(ROOT, "vercel.json")))
HERE = os.path.dirname(os.path.abspath(__file__))

def env():
    e = dict(os.environ)
    f = os.path.join(HERE, "..", ".env.local")
    if os.path.exists(f):
        for line in open(f):
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                e[k.strip()] = v.strip().strip('"').strip("'")
    return e

def rules():
    for r in CFG.get("headers", []):
        pat = "^" + re.sub(r"\(\.\*\)", ".*", r["source"]) + "$"
        yield re.compile(pat), r["headers"]

class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def translate_path(self, path):
        p = path.split("?")[0].split("#")[0]
        full = super().translate_path(p)
        if not os.path.exists(full) and os.path.exists(full + ".html"):
            return full + ".html"
        return full
    def send_error(self, code, message=None, explain=None):
        if code == 404:
            body = open(os.path.join(ROOT, "404.html"), "rb").read()
            self.send_response(404); self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body); return
        super().send_error(code, message, explain)
    def api(self, method):
        m = re.match(r"^/api/([a-z-]+)$", self.path.split("?")[0])
        if not m or not os.path.exists(os.path.join(ROOT, "api", m.group(1) + ".js")): return False
        n = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(n).decode("utf-8", "replace") if n else ""
        hdrs = {k.lower(): v for k, v in self.headers.items()}
        hdrs.setdefault("x-forwarded-for", self.client_address[0])
        p = subprocess.run(["node", os.path.join(HERE, "run-api.js"), m.group(1)], env=env(),
                           input=json.dumps({"method": method, "headers": hdrs, "body": body}), capture_output=True, text=True, timeout=15)
        if p.stderr: sys.stderr.write(p.stderr)
        try: out = json.loads(p.stdout)
        except Exception: out = {"status": 500, "headers": {}, "body": "function crashed"}
        data = out["body"].encode()
        self.send_response(out["status"])
        for k, v in out["headers"].items(): self.send_header(k, v)
        self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)
        return True
    def do_GET(self):
        if not self.api("GET"): super().do_GET()
    def do_POST(self):
        if not self.api("POST"): self.send_error(404)
    def end_headers(self):
        path = self.path.split("?")[0]
        for rx, hs in rules():
            if rx.match(path):
                for h in hs: self.send_header(h["key"], h["value"])
        super().end_headers()

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 4173
    print(f"http://localhost:{port}")
    ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()
