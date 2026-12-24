import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Check, ChevronDown, Code2, Copy, Database, FileCheck2, Landmark, Leaf, ShieldCheck, Terminal, Trees } from 'lucide-react';
import LandingNav from '../landing/components/LandingNav';
import LandingFooter from '../landing/components/LandingFooter';
import { copyText } from '../../utils/copyText';
import { highlight } from './highlight';

/**
 * /developers: the front door of the FarmIntelytics API ("Developers" in the menu). What it is (the products), a first
 * request in three languages, four steps to a result, and the way to the reference: ReDoc to read it (/redoc, the
 * default) and Swagger to try it (/docs). The detail (endpoints, fields, errors, webhooks, charging) lives only in the
 * reference, so it is written once (api_platform/public_api.py); the data, methods and limits of each product are on
 * /developers/data (DevelopersDataPage.jsx). Prices and test allowances are read from the API, so none are written here.
 */
const BASE = '/public-api/v1';
// The live address, so code copied from the page runs as it is (the demo shows its own address).
const ORIGIN = typeof window !== 'undefined' ? window.location.origin : 'https://farmintelytics.earthintelytics.com';

const PRODUCTS = [
  {
    code: 'eudr-check', icon: ShieldCheck, name: 'EUDR deforestation check', path: '/eudr', more: '/eudr', data: 'eudr-check',
    short: 'Pass, review or fail for each plot against the 2020 cut-off, with the file the EU accepts.',
    text: 'Send each plot as its boundary (a polygon), or as a point for a plot of up to 4 ha, as the EU allows. For each plot you get pass, review or fail against the 31 December 2020 cut-off, with forest in 2020, tree cover lost since and the year, protected-area overlap, and a GeoJSON file the EU information system accepts.',
    facts: ['Batch uploads: 1,000 plots per batch by default (scalable up to EU TRACES limits; no hectare cap on polygons)', 'Point screening: a GPS point with its area, for a plot up to 4 ha', 'EU information system geolocation rules, checked first and free', 'JRC GFC2020 · Hansen/UMD GFC · protected areas', 'Map versions named in every result', 'Land since 2020 per plot (Esri 10 m yearly) and a second forest record (JRC Tropical Moist Forest); savanna conversion shown, never changing the result', 'Filing to EU TRACES (/eudr/dds): your statement filed with your own TRACES credentials, a dry run first, the EU reference followed for you; charged per statement filed'],
  },
  {
    code: 'eudr-legality', icon: FileCheck2, name: 'EUDR legality and due diligence report', path: '/legality', more: '/eudr', data: 'eudr-legality',
    short: 'Legal production for each plot (Article 2(40)): questions, documents, your review, and the due diligence report.',
    text: 'Start an assessment per plot by your own reference, answer the questions that apply (land rights, environment, forest rules, others’ rights, labour, human rights, consent of communities, tax and trade), and upload documents; your third-party auditor verifies, rejects and signs in the portal. The due diligence report (JSON or PDF) carries the plot’s satellite EUDR check and every finding. It supports your due diligence statement; it is not one, and FarmIntelytics does not certify compliance.',
    facts: ['Questions as data: read them from /legality/questions, follow-ups shown only when they apply', 'Outcomes per question, category and plot: pass, n/a, verify, flag, critical, with the reason in words', 'Documents: photo or PDF up to 15 MB per upload', 'Link your EUDR check so the report carries its satellite result', 'Uses your EUDR key; charged per farm from your wallet (the price is in GET /pricing)', 'Assessments also show in your organisation’s portal'],
  },
  {
    code: 'suitability-check', icon: Leaf, name: 'Crop suitability', path: '/suitability', more: '/crop-suitability', data: 'crop-suitability',
    short: 'How well each field suits a crop (FAO S1 to N), what limits it, and a PDF report.',
    text: 'Send fields as polygons and a crop. Each field gets an FAO suitability class from S1 (very suitable) to N (not suitable), the factors that hold it back and how sure the rating is, and you get the designed suitability report as a PDF.',
    facts: ['Slope, rainfall, dry season, temperature, soil pH, water, flooding', '30 m grid, worst limiting factor (FAO)', 'The PDF report of every check, included'],
  },
  {
    code: 'carbon-check', icon: Trees, name: 'Carbon accounting', path: '/carbon', more: '/carbon', data: 'carbon-accounting',
    short: 'Biomass, root and soil carbon for each plot, as ranges, for planning and ESG.',
    text: 'Send plot polygons and a crop. Each plot gets its estimated biomass and root carbon as a low to high range and its top-30 cm soil organic carbon estimate in the same response. A planning estimate, not a carbon credit.',
    facts: ['Biomass and roots in t C and tCO2e, as ranges', 'Top-30 cm soil organic carbon estimate', 'Methodology notes and limits included in every response', 'For planning and disclosure support; not field-calibrated'],
  },
  {
    code: 'farm-risk', icon: Landmark, name: 'Farm credit & risk', path: '/farm-risk', more: '/credit-risk', data: 'farm-credit-risk',
    short: 'Before a loan or grant: is the farm real and farmed, its crop, irrigation, hazards and security, and what to confirm on the ground.',
    text: 'For banks, guarantee schemes such as NIRSAL, grant givers and insurers. Send farm polygons with the declared crop and what the money is for. Each farm gets its risk level with every reason: farmed or not, crop group against the declared crop, irrigation, fit for an irrigation loan, flood, fire and drought, reported violence nearby, and the list of what a field visit must confirm.',
    facts: ['Three years of satellite history per farm (Sentinel-2, Sentinel-1 radar)', 'Rice, vegetables, field crops and tree crops; okra and tomato confirmed on the ground', 'Irrigation from dry-season greenness; water, slope, flooding and soil for irrigation loans', 'Flood, fire, drought and recorded violence with deaths (UCDP) near each farm', 'Farms the satellite could not see are not charged'],
  },
];

const PLOT = `{"type": "FeatureCollection", "features": [{
         "type": "Feature",
         "properties": {"ref": "farm-1001", "ProducerCountry": "NG"},
         "geometry": {"type": "Polygon", "coordinates": [[
           [8.330123, 7.880456], [8.331223, 7.880456],
           [8.331223, 7.881556], [8.330123, 7.881556],
           [8.330123, 7.880456]]]}}]}`;

// One first request per product, in three languages. `done` is what the call answers with.
const REQUESTS = [
  { id: 'eudr', label: 'EUDR', url: '/eudr/checks', idem: 'po-1001', field: 'commodity', ref: 'PO-1001', done: '202: {"id": "chk_…", "status": "queued", …}' },
  { id: 'suitability', label: 'Suitability', url: '/suitability/checks', idem: 'field-1001', field: 'crop', ref: 'North block', done: '202: {"id": "chk_…", "status": "queued", …}' },
  { id: 'carbon', label: 'Carbon', url: '/carbon/checks', idem: 'estate-1001', field: 'crop', ref: 'Estate 1', done: '200: {"status": "done", "summary": {…}, …}' },
  { id: 'farm-risk', label: 'Farm credit & risk', url: '/farm-risk/checks', idem: 'loan-1001', field: 'crop', ref: 'Loan batch 1', done: '202: {"id": "chk_…", "status": "queued", …}' },
];

const samplesFor = ({ url, idem, field, ref, done }) => ({
  curl: `curl -X POST \\
  ${ORIGIN}${BASE}${url} \\
  -H "Authorization: Bearer $FI_API_KEY" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: ${idem}" \\
  -d '{"${field}": "cocoa", "reference": "${ref}",
       "geojson": ${PLOT}}'`,
  python: `import os, requests

r = requests.post(
    "${ORIGIN}${BASE}${url}",
    headers={"Authorization": f"Bearer {os.environ['FI_API_KEY']}",
             "Idempotency-Key": "${idem}"},
    json={"${field}": "cocoa", "reference": "${ref}",
          "geojson": plots},   # a GeoJSON FeatureCollection
    timeout=120,
)
check = r.json()   # ${done}`,
  javascript: `const r = await fetch("${ORIGIN}${BASE}${url}", {
  method: "POST",
  headers: {
    "Authorization": \`Bearer \${process.env.FI_API_KEY}\`,
    "Content-Type": "application/json",
    "Idempotency-Key": "${idem}",
  },
  body: JSON.stringify({ ${field}: "cocoa", reference: "${ref}", geojson: plots }),
});
const check = await r.json();  // ${done}`,
});

function Code({ code, label, lang }) {
  const [done, setDone] = useState(false);
  return (
    <div className="relative rounded-xl border border-gray-200 bg-[var(--band-grey-soft)] min-w-0">
      {label && <div className="px-4 pt-3 text-xs font-semibold text-gray-500">{label}</div>}
      <button type="button" aria-label="Copy" onClick={() => copyText(code).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}
        className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-semibold text-gray-600 hover:text-gray-900">
        {done ? <Check size={13} /> : <Copy size={13} />}{done ? 'Copied' : 'Copy'}
      </button>
      <pre className="overflow-x-auto px-4 py-4 pr-20 font-mono text-[12.5px] leading-relaxed text-gray-800"><code>{highlight(code, lang)}</code></pre>
    </div>
  );
}

function Tabs({ label, items, value, onChange }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex p-1 rounded-lg bg-gray-100 border border-gray-200">
      {items.map(([id, text]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} onClick={() => onChange(id)}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold ${value === id ? 'bg-white text-gray-900 border border-gray-200' : 'text-gray-600 border border-transparent hover:text-gray-900'}`}>{text}</button>
      ))}
    </div>
  );
}

function CodeTabs() {
  const [product, setProduct] = useState('eudr');
  const [lang, setLang] = useState('curl');
  const request = REQUESTS.find((r) => r.id === product);
  return (
    <div className="space-y-2 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs label="Product" items={REQUESTS.map((r) => [r.id, r.label])} value={product} onChange={setProduct} />
        <Tabs label="Language" items={[['curl', 'cURL'], ['python', 'Python'], ['javascript', 'JavaScript']]} value={lang} onChange={setLang} />
      </div>
      <Code code={samplesFor(request)[lang]} lang={lang === 'curl' ? 'python' : lang} />
    </div>
  );
}

function H2({ id, kicker, children, text }) {
  return (
    <div id={id} className="scroll-mt-24">
      {kicker && <p className="font-mono text-xs font-semibold text-[var(--brand-primary)]">{kicker}</p>}
      <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-gray-900">{children}</h2>
      {text && <p className="mt-2 text-[15px] text-gray-600 leading-relaxed max-w-2xl">{text}</p>}
    </div>
  );
}

export default function DevelopersPage() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900 font-sans">
      <LandingNav />

      {/* Hero */}
      <header className="border-b border-gray-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] items-center">
          <div className="min-w-0">
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08]">
              Satellite checks for farm land, <span className="text-[var(--brand-primary)]">from your own code</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-gray-600 leading-relaxed max-w-xl">
              Send plot boundaries and get evidence back, plot by plot, with the sources named: deforestation after the EUDR cut-off, how suited a field is to a crop, and how much carbon it holds.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" onClick={() => navigate('/contact')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)]">
                Get a test key<ArrowRight size={16} />
              </button>
              <a href={`${BASE}/redoc`} target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-gray-800 border border-gray-300 hover:bg-gray-50">
                <BookOpen size={16} />API reference
              </a>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-[var(--brand-primary)]">
              <a href="/developers/tutorial" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:underline"><Code2 size={15} />Step-by-step tutorial</a>
              <a href={`${BASE}/docs`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:underline"><Terminal size={15} />Try it in Swagger</a>
              <a href="/developers/data" className="inline-flex items-center gap-2 hover:underline"><Database size={15} />Data and methods</a>
            </div>
            <ul className="mt-8 space-y-2 text-sm text-gray-600">
              {['Test keys run the real check, free', 'Paid in naira from a prepaid wallet: per hectare, per farm or per statement', 'Idempotency keys, so a retry is never charged twice'].map((x) => (
                <li key={x} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-[var(--brand-primary)]" />{x}</li>
              ))}
            </ul>
          </div>
          <CodeTabs />
        </div>
      </header>

      <div className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <main className="min-w-0 space-y-16">
          <section className="space-y-6">
            <H2 id="quickstart" kicker="Quickstart" text="Four calls from a test key to a result.">From zero to a result</H2>
            <ol className="grid gap-4 sm:grid-cols-2">
              {[
                ['1', 'Get a test key', 'We set up your account and send a fi_test_ key. Test keys run the real check, free, within a test allowance per product: GET /me shows yours and how much you have used.'],
                ['2', 'Validate your file', 'POST /eudr/validate tells you, plot by plot, what the EU rules would refuse and why. It costs nothing.'],
                ['3', 'Send the plots', 'POST /eudr/checks, /suitability/checks or /farm-risk/checks answers 202 with a check id; /carbon/checks answers with the result at once. Send an Idempotency-Key.'],
                ['4', 'Read the result', 'Poll GET …/checks/{id} every 10 to 30 seconds until its status is done, or let us call your webhook.'],
              ].map(([n, t, x]) => (
                <li key={n} className="rounded-2xl border border-gray-200 p-5">
                  <span className="font-mono text-xs font-semibold text-[var(--brand-primary)]">STEP {n}</span>
                  <p className="mt-1 font-semibold text-gray-900">{t}</p>
                  <p className="mt-1.5 text-sm text-gray-600 leading-relaxed">{x}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="space-y-6">
            <H2 id="products" kicker="Products" text="Each product is switched on per account, priced per hectare from a prepaid wallet. More services join the same API, keys and wallet.">What you can call</H2>
            {/* A catalogue that grows: one short row per product, the detail opens under it. New products add a row,
                not another tall card. */}
            <div className="rounded-2xl border border-gray-200 divide-y divide-gray-200 overflow-hidden bg-white">
              {PRODUCTS.map((p) => (
                <details key={p.code} className="group">
                  <summary className="list-none cursor-pointer grid gap-2 sm:gap-6 sm:grid-cols-[minmax(0,17rem)_minmax(0,1fr)_auto] items-center px-5 py-4 hover:bg-[var(--band-grey-soft)] [&::-webkit-details-marker]:hidden">
                    <div className="flex items-center gap-3 min-w-0">
                      <p.icon size={20} className="shrink-0 text-[var(--brand-primary)]" />
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-semibold text-gray-900">{p.name}</h3>
                        <code className="font-mono text-xs text-gray-500 break-all">{p.path}</code>
                      </div>
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed sm:pl-0 pl-8">{p.short}</p>
                    <span className="hidden sm:inline-flex items-center gap-1 text-sm font-semibold text-[var(--brand-primary)]">
                      <span className="group-open:hidden">Details</span><span className="hidden group-open:inline">Less</span>
                      <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
                    </span>
                  </summary>
                  <div className="px-5 pb-5 pl-[3.25rem] grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
                    <div>
                      <p className="text-sm text-gray-600 leading-relaxed">{p.text}</p>
                      <p className="mt-2 font-mono text-xs text-gray-500 break-all">{BASE}{p.path}</p>
                    </div>
                    <div>
                      <ul className="space-y-1.5 text-sm text-gray-700">
                        {p.facts.map((f) => <li key={f} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-[var(--brand-primary)]" />{f}</li>)}
                      </ul>
                      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
                        {p.more && <a href={p.more} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-[var(--brand-primary)] hover:underline">Read more <ArrowRight size={15} /></a>}
                        <a href={`/developers/data#${p.data}`} className="inline-flex items-center gap-1.5 text-[var(--brand-primary)] hover:underline">Data and methods <ArrowRight size={15} /></a>
                        <a href="/public-api/v1/redoc" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[var(--brand-primary)] hover:underline">API reference <ArrowRight size={15} /></a>
                      </div>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-[var(--band-grey-soft)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-gray-900">Ready to build?</h2>
              <p className="mt-1 text-sm text-gray-600">Tell us your volumes and systems; we set up your account and send your test key.</p>
            </div>
            <button type="button" onClick={() => navigate('/contact')}
              className="shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)]">
              Talk to us<ArrowRight size={16} />
            </button>
          </section>

          <p className="text-xs text-gray-500">Results come from satellite maps and models. They are evidence for your own checks, not a due diligence statement, a legal opinion or a soil survey: confirm plots marked review or fail, and fields before planting, on the ground.</p>
        </main>
      </div>
      <LandingFooter />
    </div>
  );
}
