/**
 * /developers tutorial: the EUDR check from your own code, step by step, in Python and JavaScript (Node 18+).
 * Each step: what it does in plain words, then the code. The same steps join into one working script.
 * Field names, endpoints, errors and the webhook signature follow api_platform/public_api.py and webhooks.py.
 */
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyText } from '../../utils/copyText';

const STEPS = (api) => [
  {
    title: 'Set up',
    text: 'Install the HTTP library, keep your key in an environment variable (never in your code or in git), and point at the API. A fi_test_ key runs the real check for free within the test allowance; a fi_live_ key draws on your wallet.',
    python: `# pip install requests
# export FI_API_KEY="fi_test_..."      (Windows: set FI_API_KEY=fi_test_...)
import csv, json, os, time
import requests

API = "${api}"
session = requests.Session()
session.headers["Authorization"] = f"Bearer {os.environ['FI_API_KEY']}"`,
    javascript: `// Node 18 or later (fetch is built in). Save as eudr.mjs, run: node eudr.mjs
// export FI_API_KEY="fi_test_..."      (Windows: set FI_API_KEY=fi_test_...)
import { readFile, writeFile } from "node:fs/promises";

const API = "${api}";
const AUTH = { Authorization: \`Bearer \${process.env.FI_API_KEY}\` };
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));`,
  },
  {
    title: 'A call that waits and retries',
    text: 'Every call goes through one helper. The API protects the server with limits: too many requests a minute (429 rate_limited), too many of your checks still queued or running (429 too_many_checks_in_progress), or its queue full (503 service_busy). Each comes with a Retry-After header: wait that long and send again; nothing was held or charged. Any other error is shown with its code and message.',
    python: `def call(method, path, **kw):
    for attempt in range(10):
        r = session.request(method, f"{API}{path}", timeout=120, **kw)
        code = r.json().get("error", {}).get("code") if r.headers.get("content-type", "").startswith("application/json") else None
        if (r.status_code == 429 and code in ("rate_limited", "too_many_checks_in_progress")) or r.status_code >= 500:
            time.sleep(int(r.headers.get("Retry-After", 2 ** attempt)))
            continue
        if r.status_code >= 400:
            err = r.json()["error"]
            raise RuntimeError(f"{r.status_code} {err['code']}: {err['message']}")
        return r
    raise RuntimeError("The API is busy; try again later.")`,
    javascript: `async function call(method, path, { body, headers = {} } = {}) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const r = await fetch(API + path, {
      method,
      headers: { ...AUTH, ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = (r.headers.get("content-type") || "").startsWith("application/json") ? await r.clone().json() : null;
    if ((r.status === 429 && ["rate_limited", "too_many_checks_in_progress"].includes(json?.error?.code)) || r.status >= 500) {
      await sleep(Number(r.headers.get("Retry-After")) || 2 ** attempt);
      continue;
    }
    if (r.status >= 400) throw new Error(\`\${r.status} \${json.error.code}: \${json.error.message}\`);
    return r;
  }
  throw new Error("The API is busy; try again later.");
}`,
  },
  {
    title: 'Check your key and limits',
    text: 'GET /me is free. It tells you whether the key is test or live, your wallet balance, your price per hectare and how many plots you may send in one request (max_plots_per_request). Amounts are in kobo: divide by 100 for naira.',
    python: `me = call("GET", "/me").json()
eudr = next(p for p in me["products"] if p["code"] == "eudr-check")
print("key:", me["key"]["mode"], "| balance:", me["balance_minor"] / 100, "NGN")
print("price per ha:", eudr["price_per_ha_minor"] / 100, "NGN",
      "| plots per request:", eudr["max_plots_per_request"])`,
    javascript: `const me = await (await call("GET", "/me")).json();
const eudr = me.products.find((p) => p.code === "eudr-check");
console.log("key:", me.key.mode, "| balance:", me.balance_minor / 100, "NGN");
console.log("price per ha:", eudr.price_per_ha_minor / 100, "NGN",
            "| plots per request:", eudr.max_plots_per_request);`,
  },
  {
    title: 'Validate your plots (free)',
    text: 'Load your GeoJSON FeatureCollection: each plot a Polygon or MultiPolygon in WGS 84 longitude/latitude (or, for a plot of up to 4 ha, a Point with its size in "Area", as the EU allows), with your own "ref" so you can match results back, and ideally ProducerName, ProducerCountry and ProductionPlace. POST /eudr/validate checks it by the EU information system’s rules and lists each problem. Codes starting E_ refuse the plot; W_ are warnings.',
    python: `with open("plots.geojson", encoding="utf-8") as f:
    plots = json.load(f)

v = call("POST", "/eudr/validate", json={"commodity": "cocoa", "geojson": plots}).json()
print(v["summary"])                      # plots, valid, with errors, with warnings
for issue in v["issues"]:
    print(issue["index"], issue.get("ref"), issue["code"], issue["message"])`,
    javascript: `const plots = JSON.parse(await readFile("plots.geojson", "utf8"));

const v = await (await call("POST", "/eudr/validate", { body: { commodity: "cocoa", geojson: plots } })).json();
console.log(v.summary);                  // plots, valid, with errors, with warnings
for (const issue of v.issues) console.log(issue.index, issue.ref, issue.code, issue.message);`,
  },
  {
    title: 'Send the plots, in batches',
    text: 'POST /eudr/checks answers at once with 202 and a check id; the check itself runs in the background. A large file is sent in batches of at most max_plots_per_request plots. Give every batch its own Idempotency-Key (your order number plus the batch number): if your program stops and sends a batch again, you get the same check back and are never charged twice. The cost (valid hectares × your price) is held from the wallet; a 402 insufficient_balance means nothing was run or charged.',
    python: `ORDER = "PO-1001"
size = eudr["max_plots_per_request"]
features = plots["features"]
check_ids = []
for n, start in enumerate(range(0, len(features), size), start=1):
    batch = {"type": "FeatureCollection", "features": features[start:start + size]}
    chk = call("POST", "/eudr/checks",
               headers={"Idempotency-Key": f"{ORDER}-part-{n}"},
               json={"commodity": "cocoa", "reference": f"{ORDER} part {n}", "geojson": batch}).json()
    check_ids.append(chk["id"])
    print("sent", chk["id"], chk["plots"], "| held", chk["billing"]["held_minor"] / 100, "NGN")`,
    javascript: `const ORDER = "PO-1001";
const size = eudr.max_plots_per_request;
const checkIds = [];
for (let start = 0, n = 1; start < plots.features.length; start += size, n++) {
  const batch = { type: "FeatureCollection", features: plots.features.slice(start, start + size) };
  const chk = await (await call("POST", "/eudr/checks", {
    headers: { "Idempotency-Key": \`\${ORDER}-part-\${n}\` },
    body: { commodity: "cocoa", reference: \`\${ORDER} part \${n}\`, geojson: batch },
  })).json();
  checkIds.push(chk.id);
  console.log("sent", chk.id, chk.plots, "| held", chk.billing.held_minor / 100, "NGN");
}`,
  },
  {
    title: 'Wait for the results',
    text: 'Read GET /eudr/checks/{id} until status is done or failed, waiting a little longer each time (5 s, 10 s, 20 s, then every minute). Small checks finish in seconds; a thousand plots can take several minutes. A failed check is never charged: its hold goes back to the wallet. Instead of polling you can receive a webhook (last step).',
    python: `def wait(check_id):
    delay = 5
    while True:
        chk = call("GET", f"/eudr/checks/{check_id}").json()
        if chk["status"] in ("done", "failed"):
            return chk
        time.sleep(delay)
        delay = min(delay * 2, 60)

checks = [wait(c) for c in check_ids]`,
    javascript: `async function wait(checkId) {
  for (let delay = 5; ; delay = Math.min(delay * 2, 60)) {
    const chk = await (await call("GET", \`/eudr/checks/\${checkId}\`)).json();
    if (chk.status === "done" || chk.status === "failed") return chk;
    await sleep(delay);
  }
}

const checks = [];
for (const id of checkIds) checks.push(await wait(id));`,
  },
  {
    title: 'Save the results',
    text: 'Each plot comes back with your ref and a status: pass, review or fail, the reason in plain words, forest in 2020, tree cover lost since 2021 and the year, and protected-area overlap. Plots marked review or fail need checking on the ground. GET /eudr/checks/{id}/geojson gives the plots as a file the EU information system accepts.',
    python: `cols = ["ref", "status", "reason", "area_ha", "forest_2020_ha", "loss_after_cutoff_ha",
        "loss_year", "protected_overlap"]
with open("eudr_results.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
    w.writeheader()
    for chk in checks:
        if chk["status"] == "failed":
            print(chk["id"], "failed:", chk["error"]["message"], "(nothing charged)")
            continue
        print(chk["id"], chk["summary"]["counts"], "| charged", chk["billing"]["charged_minor"] / 100, "NGN")
        w.writerows(chk["results"])
        with open(f"{chk['id']}.geojson", "wb") as g:
            g.write(call("GET", f"/eudr/checks/{chk['id']}/geojson").content)`,
    javascript: `const cols = ["ref", "status", "reason", "area_ha", "forest_2020_ha", "loss_after_cutoff_ha",
              "loss_year", "protected_overlap"];
const cell = (x) => (x == null ? "" : \`"\${String(x).replaceAll('"', '""')}"\`);
const rows = [cols.join(",")];
for (const chk of checks) {
  if (chk.status === "failed") { console.log(chk.id, "failed:", chk.error.message, "(nothing charged)"); continue; }
  console.log(chk.id, chk.summary.counts, "| charged", chk.billing.charged_minor / 100, "NGN");
  for (const p of chk.results) rows.push(cols.map((c) => cell(p[c])).join(","));
  await writeFile(\`\${chk.id}.geojson\`, await (await call("GET", \`/eudr/checks/\${chk.id}/geojson\`)).text());
}
await writeFile("eudr_results.csv", rows.join("\\n"));`,
  },
  {
    title: 'Optional: receive a webhook instead of polling',
    text: 'Send callback_url (a public https address) with the check, or set one in your account. When the check finishes we POST {"event": "eudr.check.completed" or "eudr.check.failed", "data": {...}} with the header FI-Signature: t=<time>,v1=<signature>. Check the signature with your webhook secret before trusting the body, answer 2xx quickly, then fetch the full result with GET /eudr/checks/{id}. We retry for about 7 hours until you answer 2xx.',
    python: `# pip install flask      export FI_WEBHOOK_SECRET="..."
import hashlib, hmac, os, time
from flask import Flask, abort, request

app = Flask(__name__)
SECRET = os.environ["FI_WEBHOOK_SECRET"].encode()

@app.post("/fi-webhook")
def fi_webhook():
    parts = dict(p.split("=", 1) for p in request.headers.get("FI-Signature", "").split(",") if "=" in p)
    body = request.get_data()
    expected = hmac.new(SECRET, f"{parts.get('t', '')}.".encode() + body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, parts.get("v1", "")) or abs(time.time() - int(parts.get("t", 0))) > 300:
        abort(400)
    event = request.get_json()
    print(event["event"], event["data"]["id"])     # then GET /eudr/checks/{id} for every plot
    return "", 204`,
    javascript: `// npm install express      export FI_WEBHOOK_SECRET="..."
import crypto from "node:crypto";
import express from "express";

const app = express();
app.post("/fi-webhook", express.raw({ type: "application/json" }), (req, res) => {
  const parts = Object.fromEntries((req.get("FI-Signature") || "").split(",").map((p) => p.split("=")));
  const expected = crypto.createHmac("sha256", process.env.FI_WEBHOOK_SECRET)
    .update(\`\${parts.t}.\`).update(req.body).digest("hex");
  const ok = parts.v1 && parts.v1.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1)) &&
    Math.abs(Date.now() / 1000 - Number(parts.t)) < 300;
  if (!ok) return res.sendStatus(400);
  const event = JSON.parse(req.body);
  console.log(event.event, event.data.id);        // then GET /eudr/checks/{id} for every plot
  res.sendStatus(204);
});
app.listen(3000);`,
  },
];

function Code({ code }) {
  const [done, setDone] = useState(false);
  return (
    <div className="relative rounded-xl border border-gray-200 bg-[#F7F9F7] min-w-0">
      <button type="button" aria-label="Copy" onClick={() => copyText(code).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}
        className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-semibold text-gray-600 hover:text-gray-900">
        {done ? <Check size={13} /> : <Copy size={13} />}{done ? 'Copied' : 'Copy'}
      </button>
      <pre className="overflow-x-auto px-4 py-4 pr-20 font-mono text-[12.5px] leading-relaxed text-gray-800"><code>{code}</code></pre>
    </div>
  );
}

export default function DevTutorial({ api }) {
  const [lang, setLang] = useState('python');
  const steps = STEPS(api);
  const whole = steps.slice(0, 7).map((s) => s[lang]).join('\n\n');
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Language" className="inline-flex p-1 rounded-lg bg-gray-100 border border-gray-200">
          {[['python', 'Python'], ['javascript', 'JavaScript (Node)']].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={lang === id} onClick={() => setLang(id)}
              className={`px-3 py-1.5 rounded-md text-sm font-semibold ${lang === id ? 'bg-white text-gray-900 border border-gray-200' : 'text-gray-600 border border-transparent hover:text-gray-900'}`}>{label}</button>
          ))}
        </div>
        <button type="button" onClick={() => copyText(whole)} className="text-sm font-semibold text-[var(--brand-primary)] hover:underline">
          Copy steps 1 to 7 as one script
        </button>
      </div>
      <ol className="space-y-10">
        {steps.map((s, i) => (
          <li key={s.title} className="grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div>
              <p className="font-mono text-xs font-semibold text-[var(--brand-primary)]">STEP {i + 1}</p>
              <h3 className="mt-1 font-display text-lg font-semibold text-gray-900">{s.title}</h3>
              <p className="mt-2 text-sm text-gray-600 leading-relaxed">{s.text}</p>
            </div>
            <Code code={s[lang]} />
          </li>
        ))}
      </ol>
      <p className="text-sm text-gray-600">
        Crop suitability works the same way: <code className="font-mono text-[13px]">POST /suitability/checks</code> with
        <code className="font-mono text-[13px]"> crop</code> instead of commodity, then
        <code className="font-mono text-[13px]"> GET /suitability/checks/{'{id}'}</code> and
        <code className="font-mono text-[13px]"> /report</code> for the PDF. Every field is in the API reference.
      </p>
    </div>
  );
}
