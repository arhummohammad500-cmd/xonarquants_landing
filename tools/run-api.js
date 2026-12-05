// Runs one Vercel function (landing/api/<name>.js) for the local dev server.
// stdin: {"method","headers","body"}   stdout: {"status","headers","body"}
const path = require("path");
const name = process.argv[2];
if (!/^[a-z-]+$/.test(name)) process.exit(2);
const fn = require(path.join(__dirname, "..", "landing", "api", name + ".js"));

let input = "";
process.stdin.on("data", (c) => (input += c));
process.stdin.on("end", async () => {
  const r = JSON.parse(input);
  let body = r.body;
  if ((r.headers["content-type"] || "").includes("application/json")) { try { body = JSON.parse(body); } catch (e) {} }
  const out = { status: 200, headers: {}, body: "" };
  const res = {
    setHeader: (k, v) => { out.headers[k] = v; return res; },
    status: (s) => { out.status = s; return res; },
    send: (b) => { out.body = String(b); done(); return res; },
    json: (o) => { out.headers["Content-Type"] = "application/json; charset=utf-8"; out.body = JSON.stringify(o); done(); return res; }
  };
  let sent = false;
  function done() { if (!sent) { sent = true; process.stdout.write(JSON.stringify(out)); } }
  await fn({ method: r.method, headers: r.headers, body }, res);
});
