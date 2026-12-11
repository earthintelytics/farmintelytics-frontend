/**
 * /developers/tutorial: the API from your own code, step by step, in Python and JavaScript (Node 18+), one guide
 * per job chosen from the side menu (getting started, EUDR check, crop suitability, carbon estimate, webhooks, wallet and usage).
 * Each step: what it does in plain words, then the code. A product guide's steps join, after the two setup steps,
 * into one working script.
 * Field names, endpoints, errors and the webhook signature follow api_platform/public_api.py and webhooks.py.
 */
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyText } from '../../utils/copyText';
import { highlight } from './highlight';

const STEPS = (api) => [
  {
    title: 'Set up',
    text: 'Install the HTTP library, keep your key in an environment variable (never in your code or in git), and point at the API. A fi_test_ key runs the real check for free within the test allowance; a fi_live_ key draws on your wallet. For a live key, set the addresses of your servers on it (Account, API keys): calls from anywhere else are refused (403 ip_not_allowed), so a copied key is useless. Many wrong keys from one address make that address wait (429 too_many_failed_keys).',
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
    text: 'Load your GeoJSON FeatureCollection: each plot a Polygon or MultiPolygon in WGS 84 longitude/latitude (or, for a plot of up to 4 ha, a Point with its size in "Area", as the EU allows; a point without "Area" is refused), with your own "ref" so you can match results back, and ideally ProducerName, ProducerCountry and ProductionPlace. POST /eudr/validate checks it by the EU information system’s rules and lists each problem. Codes starting E_ refuse the plot; W_ are warnings.',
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

// Carbon estimate (public_api.py "Carbon accounting", products/carbon/service.py). The answer is immediate.
const CARBON_STEPS = [
  {
    title: 'Pick the crop (free)',
    text: 'The carbon estimate must be switched on for your account (otherwise the API answers 403 product_not_allowed: ask us). GET /carbon/factors lists the crops, their biomass ranges and the sources.',
    python: `factors = call("GET", "/carbon/factors").json()
for c in factors["crops"]:
    print(c["crop"], c["above_ground_t_c_ha"])`,
    javascript: `const factors = await (await call("GET", "/carbon/factors")).json();
for (const c of factors.crops) console.log(c.crop, c.above_ground_t_c_ha);`,
  },
  {
    title: 'Send the plots and read the result',
    text: 'Plots are polygons only, each at most 10,000 ha, with your own "ref". The response is the finished result: nothing to poll. Biomass is a low to high range; soil carbon is empty if the soil map could not be reached. It is a planning estimate, not a carbon credit.',
    python: `with open("plots.geojson", encoding="utf-8") as f:
    plots = json.load(f)

chk = call("POST", "/carbon/checks",
           headers={"Idempotency-Key": "estate-2027-north"},
           json={"crop": "cocoa", "reference": "North block", "geojson": plots}).json()
s = chk["summary"]
print(s["plots"], "plots,", s["total_area_ha"], "ha")
print("biomass t C:", s["biomass_t_c"]["low"], "to", s["biomass_t_c"]["high"])
print("soil t C (0-30 cm):", s["soil_organic_carbon_0_30cm_t_c"])`,
    javascript: `const plots = JSON.parse(await readFile("plots.geojson", "utf8"));

const chk = await (await call("POST", "/carbon/checks", {
  headers: { "Idempotency-Key": "estate-2027-north" },
  body: { crop: "cocoa", reference: "North block", geojson: plots },
})).json();
const s = chk.summary;
console.log(s.plots, "plots,", s.total_area_ha, "ha");
console.log("biomass t C:", s.biomass_t_c.low, "to", s.biomass_t_c.high);
console.log("soil t C (0-30 cm):", s.soil_organic_carbon_0_30cm_t_c);`,
  },
  {
    title: 'Save the plot by plot table',
    text: 'Each plot in results carries its own area, biomass range and soil carbon. Keep the sources and limits with the figures when you pass them on.',
    python: `with open("carbon.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["ref", "area_ha", "biomass_low_t_c", "biomass_high_t_c", "soil_t_c"])
    for p in chk["results"]:
        w.writerow([p["ref"], p["area_ha"], p["total_biomass_t_c"]["low"],
                    p["total_biomass_t_c"]["high"], p["soil_organic_carbon_0_30cm_t_c"]])
print("\\n".join(chk["limits"]))`,
    javascript: `const rows = [["ref", "area_ha", "biomass_low_t_c", "biomass_high_t_c", "soil_t_c"],
  ...chk.results.map((p) => [p.ref, p.area_ha, p.total_biomass_t_c.low,
    p.total_biomass_t_c.high, p.soil_organic_carbon_0_30cm_t_c])];
const cell = (v) => \`"\${String(v ?? "").replace(/"/g, '""')}"\`;
await writeFile("carbon.csv", rows.map((r) => r.map(cell).join(",")).join("\\n"));
console.log(chk.limits.join("\\n"));`,
  },
];

// Crop suitability (public_api.py "Crop suitability", products/suitability/service.py).
const SUIT_STEPS = [
  {
    title: 'Check your key and pick the crop',
    text: 'Crop suitability must be switched on for your account (otherwise the API answers 403 product_not_allowed: ask us). GET /suitability/crops lists the crops that can be rated and the factors each one is rated on.',
    python: `me = call("GET", "/me").json()
suit = next(p for p in me["products"] if p["code"] == "suitability-check")
print("price per ha:", suit["price_per_ha_minor"] / 100, "NGN | fields per request:", suit["max_plots_per_request"])

for c in call("GET", "/suitability/crops").json()["data"]:
    print(c["crop"], c["factors"])`,
    javascript: `const me = await (await call("GET", "/me")).json();
const suit = me.products.find((p) => p.code === "suitability-check");
console.log("price per ha:", suit.price_per_ha_minor / 100, "NGN | fields per request:", suit.max_plots_per_request);

const crops = await (await call("GET", "/suitability/crops")).json();
for (const c of crops.data) console.log(c.crop, c.factors);`,
  },
  {
    title: 'Send your fields',
    text: 'Fields are polygons only (a rating needs an area, so GPS points are refused), each at most 5,000 ha, with your own "ref". Set irrigated to true for irrigated land: rainfall and the dry season are then measured but do not limit the class. Send an Idempotency-Key so a retry is never run or charged twice.',
    python: `with open("fields.geojson", encoding="utf-8") as f:
    fields = json.load(f)

chk = call("POST", "/suitability/checks",
           headers={"Idempotency-Key": "season-2027-north"},
           json={"crop": "cocoa", "irrigated": False, "reference": "North block", "geojson": fields}).json()
print("sent", chk["id"], chk["plots"], "| held", chk["billing"]["held_minor"] / 100, "NGN")
for issue in chk.get("validation_issues", []):
    print(issue["index"], issue.get("ref"), issue["code"], issue["message"])`,
    javascript: `const fields = JSON.parse(await readFile("fields.geojson", "utf8"));

let chk = await (await call("POST", "/suitability/checks", {
  headers: { "Idempotency-Key": "season-2027-north" },
  body: { crop: "cocoa", irrigated: false, reference: "North block", geojson: fields },
})).json();
console.log("sent", chk.id, chk.plots, "| held", chk.billing.held_minor / 100, "NGN");
for (const i of chk.validation_issues || []) console.log(i.index, i.ref, i.code, i.message);`,
  },
  {
    title: 'Wait for the rating',
    text: 'Read the check until its status is done or failed, waiting a little longer each time. Most checks take a few minutes. A failed check is not charged.',
    python: `delay = 10
while chk["status"] not in ("done", "failed"):
    time.sleep(delay)
    delay = min(delay * 2, 60)
    chk = call("GET", f"/suitability/checks/{chk['id']}").json()
print(chk["status"], chk.get("summary"))`,
    javascript: `for (let delay = 10; chk.status !== "done" && chk.status !== "failed"; delay = Math.min(delay * 2, 60)) {
  await sleep(delay);
  chk = await (await call("GET", \`/suitability/checks/\${chk.id}\`)).json();
}
console.log(chk.status, chk.summary);`,
  },
  {
    title: 'Save the classes and the PDF report',
    text: 'Each field comes back with its FAO class (S1 very suitable, S2 suitable, S3 marginally suitable, N not suitable), what limits it and what data was missing. The designed report of the check, as a PDF, is included in the price. It is a rating from maps and models, not a soil survey: confirm a field on the ground before planting.',
    python: `if chk["status"] == "done":
    with open("suitability.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["ref", "class", "class_name", "area_ha", "limiting_factors", "missing_factors"])
        for p in chk["results"]:
            w.writerow([p["ref"], p["class"], p["class_name"], p["area_ha"],
                        "; ".join(p["limiting_factors"]), "; ".join(p["missing_factors"])])
    with open("suitability_report.pdf", "wb") as f:
        f.write(call("GET", f"/suitability/checks/{chk['id']}/report.pdf").content)
    print("saved suitability.csv and suitability_report.pdf")`,
    javascript: `if (chk.status === "done") {
  const cell = (x) => \`"\${String(x ?? "").replaceAll('"', '""')}"\`;
  const rows = ["ref,class,class_name,area_ha,limiting_factors,missing_factors"];
  for (const p of chk.results) {
    rows.push([p.ref, p.class, p.class_name, p.area_ha, p.limiting_factors.join("; "), p.missing_factors.join("; ")].map(cell).join(","));
  }
  await writeFile("suitability.csv", rows.join("\\n"));
  const pdf = await call("GET", \`/suitability/checks/\${chk.id}/report.pdf\`);
  await writeFile("suitability_report.pdf", Buffer.from(await pdf.arrayBuffer()));
  console.log("saved suitability.csv and suitability_report.pdf");
}`,
  },
];

const ACCOUNT_STEPS = [
  {
    title: 'Balance and wallet entries',
    text: 'GET /wallet gives your balance and the latest entries: top-ups, holds, releases and charges, each with the check it belongs to. To top up, pay by bank transfer quoting the payment_reference from GET /me. Amounts are in kobo.',
    python: `w = call("GET", "/wallet", params={"limit": 20}).json()
print("balance:", w["balance_minor"] / 100, "NGN")
for e in w["entries"]:
    print(e["created_at"][:10], e["kind"], e["amount_minor"] / 100, e["reference"])`,
    javascript: `const w = await (await call("GET", "/wallet?limit=20")).json();
console.log("balance:", w.balance_minor / 100, "NGN");
for (const e of w.entries) console.log(e.created_at.slice(0, 10), e.kind, e.amount_minor / 100, e.reference);`,
  },
  {
    title: 'What you used in a month',
    text: 'GET /usage?month=YYYY-MM gives the checks, plots, hectares and spend of one month (this month when left out).',
    python: `u = call("GET", "/usage", params={"month": "2026-11"}).json()
print(json.dumps(u, indent=2))`,
    javascript: `const u = await (await call("GET", "/usage?month=2026-11")).json();
console.log(JSON.stringify(u, null, 2));`,
  },
];

const guides = (api) => {
  const all = STEPS(api);
  const setup = all.slice(0, 2);
  const hook = {
    ...all[7],
    title: 'Receive a webhook instead of polling',
    text: all[7].text.replace('Send callback_url', 'Works for both products (events eudr.check.* and suitability.check.*). Send callback_url').replace(' (last step)', ''),
  };
  const FINANCE_STEPS = [
    {
      title: 'Read the Nigeria crop credit benchmarks (free)',
      text: 'GET /finance/benchmarks is free. It lists the 12 supported crops (oil palm, cocoa, cashew, rubber, maize, rice, cassava, sesame, soybean, ginger, sorghum, hibiscus), indicative yields and NGN farmgate prices, safe credit LTV ratios, and parametric drought/flood/NDVI triggers.',
      python: `bm = call("GET", "/finance/benchmarks").json()
for c in bm["crops"]:
    print(c["crop"], "| price:", c["indicative_price_ngn_t"], "NGN/t | drought trigger:", c["parametric_triggers"]["drought_water_deficit_mm"], "mm")`,
      javascript: `const bm = await (await call("GET", "/finance/benchmarks")).json();
for (const c of bm.crops) {
  console.log(c.crop, "| price:", c.indicative_price_ngn_t, "NGN/t | drought trigger:", c.parametric_triggers.drought_water_deficit_mm, "mm");
}`,
    },
    {
      title: 'Score farm bankability with satellite + farmer inputs',
      text: 'POST /finance/checks combines live NASA POWER rainfall and IRHO water deficit with your farmer ground-truth inputs (BVN/NIN KYC, cooperative, off-taker, warehouse receipt, requested loan in NGN) and returns immediately with a 0-100 score, Risk Tier (A-D), DSCR, safe credit ceiling in NGN, NIRSAL CRG flags, and parametric insurance triggers.',
      python: `with open("plots.geojson", encoding="utf-8") as f:
    plots = json.load(f)

res = call("POST", "/finance/checks",
    headers={"Idempotency-Key": "loan-2026-001"},
    json={
        "crop": "oil_palm",
        "requested_loan_ngn": 3500000,
        "irrigated": False,
        "cooperative_backed": True,
        "offtaker_contract": True,
        "eudr_verified": True,
        "farmer_inputs": {
            "bvn_verified": True,
            "cooperative_name": "Edo Palm Growers Coop",
            "warehouse_receipt_id": "WRS-2026-009",
            "improved_seedlings": True,
        },
        "reference": "LOAN-EDO-001",
        "geojson": plots,
    }).json()

s = res["summary"]
print("Score:", s["portfolio_farm_score"], "| Tier:", s["portfolio_risk_tier"],
      "| DSCR:", s["portfolio_dscr"], "| Max credit:", s["recommended_max_credit_ngn"], "NGN")`,
      javascript: `const plots = JSON.parse(await readFile("plots.geojson", "utf8"));

const res = await (await call("POST", "/finance/checks", {
  headers: { "Idempotency-Key": "loan-2026-001" },
  body: {
    crop: "oil_palm",
    requested_loan_ngn: 3500000,
    irrigated: false,
    cooperative_backed: true,
    offtaker_contract: true,
    eudr_verified: true,
    farmer_inputs: {
      bvn_verified: true,
      cooperative_name: "Edo Palm Growers Coop",
      warehouse_receipt_id: "WRS-2026-009",
      improved_seedlings: true,
    },
    reference: "LOAN-EDO-001",
    geojson: plots,
  },
})).json();

const s = res.summary;
console.log("Score:", s.portfolio_farm_score, "| Tier:", s.portfolio_risk_tier,
            "| DSCR:", s.portfolio_dscr, "| Max credit:", s.recommended_max_credit_ngn, "NGN");`,
    },
    {
      title: 'Or upload a CSV / Excel / GeoJSON batch directly',
      text: 'No GeoJSON builder needed: POST /finance/checks/file accepts a CSV, Excel (.xlsx), GeoJSON, KML, or zipped shapefile of farmer plots directly as multipart form-data.',
      python: `with open("farmers_batch.csv", "rb") as f:
    batch = call("POST", "/finance/checks/file",
        headers={"Idempotency-Key": "batch-coop-01"},
        files={"file": ("farmers_batch.csv", f)},
        data={"crop": "cocoa", "requested_loan_ngn": "12000000", "cooperative_backed": "true", "offtaker_contract": "true"},
    ).json()
print("Batch scored:", batch["plots_valid"], "plots | Tier:", batch["summary"]["portfolio_risk_tier"])`,
      javascript: `const form = new FormData();
form.append("file", new Blob([await readFile("farmers_batch.csv")]), "farmers_batch.csv");
form.append("crop", "cocoa");
form.append("requested_loan_ngn", "12000000");
form.append("cooperative_backed", "true");
form.append("offtaker_contract", "true");

const r = await fetch(API + "/finance/checks/file", {
  method: "POST",
  headers: { ...AUTH, "Idempotency-Key": "batch-coop-01" },
  body: form,
});
const batch = await r.json();
console.log("Batch scored:", batch.plots_valid, "plots | Tier:", batch.summary.portfolio_risk_tier);`,
    },
    {
      title: 'Run anti-fraud & agronomic checks (overlap, mass-balance, soil Rx, planting)',
      text: 'Use the 4 verification endpoints included on your Credit & Risk plan: /verify/overlap stops double-financing, /verify/mass-balance catches unmapped commingling, /verify/soil-rx calculates site-specific lime and NPK input vouchers, and /verify/cultivation checks active mid-season planting and cloud cover.',
      python: `# 1. Double-financing & polygon overlap check
ov = call("POST", "/verify/overlap", json={"geojson": plots, "max_overlap_pct": 10.0}).json()
print("Overlap conflicts:", ov["summary"]["conflicts_found"])

# 2. Mass-balance / side-selling plausibility check
mb = call("POST", "/verify/mass-balance", json={"crop": "cocoa", "declared_quantity_tonnes": 12.0, "geojson": plots}).json()
print("Mass balance:", mb["verdict"], "| excess:", mb["excess_suspicious_tonnes"], "t")

# 3. SoilGrids 2.0 lime & NPK input voucher prescription
rx = call("POST", "/verify/soil-rx", json={"crop": "oil_palm", "geojson": plots}).json()
print("Input voucher:", rx["summary"]["estimated_total_input_voucher_ngn"], "NGN")

# 4. Mid-season active cultivation & cloud-SAR check
cv = call("POST", "/verify/cultivation", json={"crop": "oil_palm", "planting_date": "2026-04-15", "geojson": plots}).json()
print("SAR radar needed:", cv["sar_radar_recommended"], "| status:", cv["results"][0]["cultivation_status"])`,
      javascript: `const ov = await (await call("POST", "/verify/overlap", { body: { geojson: plots, max_overlap_pct: 10.0 } })).json();
const mb = await (await call("POST", "/verify/mass-balance", { body: { crop: "cocoa", declared_quantity_tonnes: 12.0, geojson: plots } })).json();
const rx = await (await call("POST", "/verify/soil-rx", { body: { crop: "oil_palm", geojson: plots } })).json();
const cv = await (await call("POST", "/verify/cultivation", { body: { crop: "oil_palm", planting_date: "2026-04-15", geojson: plots } })).json();
console.log({ conflicts: ov.summary.conflicts_found, massBalance: mb.verdict, voucherNgn: rx.summary.estimated_total_input_voucher_ngn, sarNeeded: cv.sar_radar_recommended });`,
    },
  ];
  return [
    { id: 'start', label: 'Getting started', intro: 'Do these two steps first: every other guide uses the key and the helper they set up.', steps: setup, setup: [] },
    { id: 'eudr', label: 'EUDR check', intro: 'Was forest cleared on a plot after 31 December 2020? Do the two Getting started steps first.', steps: all.slice(2, 7), setup },
    { id: 'suitability', label: 'Crop suitability', intro: 'How suitable is a field for a crop? Do the two Getting started steps first.', steps: SUIT_STEPS, setup },
    { id: 'carbon', label: 'Carbon estimate', intro: 'How much carbon do your plots hold? Do the two Getting started steps first.', steps: CARBON_STEPS, setup },
    { id: 'finance', label: 'Farm credit & risk', intro: 'Score farm bankability, DSCR, NIRSAL CRG readiness and parametric insurance triggers by combining satellite climate data with farmer ground inputs.', steps: FINANCE_STEPS, setup },
    { id: 'webhooks', label: 'Webhooks', intro: 'Let us call your server when a check finishes. This is a small server of its own.', steps: [hook], setup: [] },
    { id: 'account', label: 'Wallet and usage', intro: 'Your balance, charges and monthly use. Do the two Getting started steps first.', steps: ACCOUNT_STEPS, setup },
  ];
};

function CopyButton({ code, label = 'Copy code' }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" aria-label={label} title={done ? 'Copied' : label}
      onClick={() => copyText(code).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => {})}
      className="inline-flex items-center justify-center w-9 h-9 shrink-0 rounded-lg border border-gray-200 bg-white text-gray-600 hover:text-gray-900 hover:border-gray-400">
      {done ? <Check size={16} className="text-[var(--brand-primary)]" /> : <Copy size={16} />}
    </button>
  );
}

function Code({ code, lang }) {
  return (
    <div className="relative rounded-xl border border-gray-200 bg-[#F7F9F7] min-w-0 self-start">
      <div className="absolute top-2 right-2"><CopyButton code={code} /></div>
      <pre className="overflow-x-auto px-4 py-4 pr-14 font-mono text-[12.5px] leading-relaxed text-gray-800"><code>{highlight(code, lang)}</code></pre>
    </div>
  );
}

const fromHash = () => (typeof window !== 'undefined' ? window.location.hash.slice(1) : '');

export default function DevTutorial({ api }) {
  const [lang, setLang] = useState('python');
  const all = guides(api);
  const [pick, setPick] = useState(() => (all.some((g) => g.id === fromHash()) ? fromHash() : 'start'));
  const guide = all.find((g) => g.id === pick) || all[0];
  const whole = [...guide.setup, ...guide.steps].map((s) => s[lang]).join('\n\n');
  const open = (id) => {
    setPick(id);
    window.history.replaceState(null, '', `#${id}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  return (
    <div className="grid gap-8 lg:grid-cols-[210px_minmax(0,1fr)]">
      <nav aria-label="Tutorials" className="lg:sticky lg:top-24 self-start flex flex-wrap lg:flex-col gap-1">
        {all.map((g) => (
          <button key={g.id} type="button" onClick={() => open(g.id)} aria-current={pick === g.id ? 'page' : undefined}
            className={`text-left px-3 py-2.5 rounded-lg text-sm font-semibold border ${pick === g.id ? 'border-gray-300 bg-[#F7F9F7] text-[var(--brand-primary)]' : 'border-transparent text-gray-700 hover:bg-gray-50'}`}>
            {g.label}
          </button>
        ))}
      </nav>

      <div className="min-w-0 space-y-8">
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-gray-900">{guide.label}</h2>
          <p className="text-sm text-gray-600">{guide.intro}</p>
          <div className="flex flex-wrap items-center gap-3">
            <div role="tablist" aria-label="Language" className="inline-flex p-1 rounded-lg bg-gray-100 border border-gray-200">
              {[['python', 'Python'], ['javascript', 'JavaScript (Node)']].map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={lang === id} onClick={() => setLang(id)}
                  className={`px-3 py-1.5 rounded-md text-sm font-semibold ${lang === id ? 'bg-white text-gray-900 border border-gray-200' : 'text-gray-600 border border-transparent hover:text-gray-900'}`}>{label}</button>
              ))}
            </div>
            {guide.id !== 'webhooks' && (
              <span className="inline-flex items-center gap-2 text-sm text-gray-600">
                <CopyButton code={whole} label="Copy the whole script" />Whole script
              </span>
            )}
          </div>
        </div>

        <ol className="space-y-10">
          {guide.steps.map((s, i) => (
            <li key={s.title} className="grid gap-4 xl:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
              <div>
                <p className="font-mono text-xs font-semibold text-[var(--brand-primary)]">STEP {i + 1}</p>
                <h3 className="mt-1 font-display text-lg font-semibold text-gray-900">{s.title}</h3>
                <p className="mt-2 text-sm text-gray-600 leading-relaxed">{s.text}</p>
              </div>
              <Code code={s[lang]} lang={lang} />
            </li>
          ))}
        </ol>

        {guide.id === 'start' && (
          <button type="button" onClick={() => open('eudr')} className="text-sm font-semibold text-[var(--brand-primary)] hover:underline">Next: the EUDR check</button>
        )}
      </div>
    </div>
  );
}
