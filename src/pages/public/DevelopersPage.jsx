import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Check, ChevronDown, Code2, Copy, Leaf, ShieldCheck, Terminal, Trees } from 'lucide-react';
import LandingNav from '../landing/components/LandingNav';
import LandingFooter from '../landing/components/LandingFooter';
import { copyText } from '../../utils/copyText';
import { highlight } from './highlight';

/**
 * /developers: the front door of the FarmIntelytics API ("Developers" in the menu). What it is (the products), a first
 * request in three languages, four steps to a result, and the way to the reference: ReDoc to read it (/redoc, the
 * default) and Swagger to try it (/docs). The detail (endpoints, fields, errors, webhooks, charging) lives only in the
 * reference, so it is written once (api_platform/public_api.py). Prices are agreed per account, so none are shown.
 */
const BASE = '/public-api/v1';
// The live address, so code copied from the page runs as it is (the demo shows its own address).
const ORIGIN = typeof window !== 'undefined' ? window.location.origin : 'https://farmintelytics.earthintelytics.com';

const PRODUCTS = [
  {
    code: 'eudr-check', icon: ShieldCheck, name: 'EUDR deforestation check', path: '/eudr',
    text: 'Send each plot as its boundary (a polygon), or as a point for a plot of up to 4 ha, as the EU allows. For each plot you get pass, review or fail against the 31 December 2020 cut-off, with forest in 2020, tree cover lost since and the year, protected-area overlap, and a GeoJSON file the EU information system accepts.',
    facts: ['Batch uploads: 1,000 plots per batch by default (scalable up to EU TRACES limits; no hectare cap on polygons)', 'Point screening: a GPS point for a plot up to 4 ha', 'EU information system geolocation rules, checked first and free', 'JRC GFC2020 · Hansen/UMD GFC · protected areas', 'Map versions named in every result'],
  },
  {
    code: 'suitability-check', icon: Leaf, name: 'Crop suitability', path: '/suitability',
    text: 'Send fields as polygons and a crop. Each field gets an FAO suitability class from S1 (very suitable) to N (not suitable), the factors that hold it back and how sure the rating is, and you get the designed suitability report as a PDF.',
    facts: ['Slope, rainfall, dry season, temperature, soil pH, water, flooding', '30 m grid, worst limiting factor (FAO)', 'The PDF report of every check, included'],
  },
  {
    code: 'carbon-check', icon: Trees, name: 'Carbon accounting', path: '/carbon',
    text: 'Send plot polygons and a crop. Each plot gets its estimated biomass and root carbon as a low to high range (IPCC 2019) and its soil carbon in the top 30 cm (ISRIC SoilGrids), in the same response. A planning estimate, not a carbon credit.',
    facts: ['Biomass and roots in t C and tCO2e, as ranges', 'Soil carbon 0–30 cm, SoilGrids 2.0 (250 m map)', 'Sources and limits named in every response', 'For planning and disclosure support; not field-calibrated'],
  },
];

// The EUDR requirements and who covers each: [requirement, what we give, what you do]. Short on purpose; the detail
// is in the FAQs below and in the API reference.
const EUDR_MATRIX = [
  ["Geolocation in the EU's format", 'Checked, EU GeoJSON export', '—'],
  ['Country of production', 'Placed and checked', '—'],
  ['No deforestation after 2020', 'Checked from maps', 'Visit flagged plots'],
  ['Protected areas', 'Overlaps flagged', 'Decide, with permits'],
  ['Risk assessment', 'PDF and CSV evidence', 'Write and keep it'],
  ['Due diligence statement', 'TRACES-ready file', 'Submit it'],
  ['Legality, degradation, records', 'Not covered', 'Documents, audits, 5-year records'],
];

const EUDR_FAQS = [
  [
    'What about cocoa grown under shade (agroforestry)?',
    'Under the EUDR, cocoa grown under shade trees is an agricultural plantation, not forest — shaded cocoa planted before 31 December 2020 is compliant. However, satellites can read dense shade canopies as forest in 2020 and flag shade-tree thinning as loss. Shaded cocoa plots can therefore be flagged for review and should be confirmed on the ground.',
  ],
  [
    'Does the EUDR check cover rivers, buffer zones, fertilizer or water?',
    'No. Rivers, buffer zones and fertilizer use are not part of the EUDR deforestation test — they sit under national environmental law or separate certification schemes. Our EUDR check focuses strictly on geolocation validity, the 31 December 2020 forest cut-off, and protected areas.',
  ],
  [
    'When can I send a GPS point instead of a polygon?',
    'Following the EU Information System (TRACES) rules, a single GPS point is accepted for plots up to 4 hectares (and for cattle establishments of any size). Any plot over 4 hectares for cocoa, oil palm, coffee, rubber, soya or wood must be supplied as a closed polygon.',
  ],
  [
    'What about large estates (10,000+ ha polygons) or large portfolios (5,000–50,000+ plots)?',
    'The 1,000-plot default is a per-batch plot count, not a hectare cap — a single 10,000+ ha estate polygon works in one request. The EU TRACES system itself caps any single submission at 25 MB and 10,000 plots, so very large portfolios must always be split into compliant batches. We default to 1,000 plots per batch so runs stay fast and resumable; per-request limits can be raised up to 10,000 plots per plan, and 5,000–50,000+ plot portfolios run smoothly in parallel batches via the API with dedicated workers for enterprise accounts.',
  ],
  [
    'Is the FarmIntelytics report a legal EU Due Diligence Statement?',
    'No. FarmIntelytics delivers satellite-based deforestation evidence, an executive PDF summary, a plot-level CSV, and a TRACES-ready GeoJSON file. Legal production checks, written risk assessments, and submitting the official Due Diligence Statement stay with the operator.',
  ],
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
    <div className="relative rounded-xl border border-gray-200 bg-[#F7F9F7] min-w-0">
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
            </div>
            <ul className="mt-8 space-y-2 text-sm text-gray-600">
              {['Test keys run the real check, free', 'Priced per hectare in naira, from a prepaid wallet', 'Idempotency keys, so a retry is never charged twice'].map((x) => (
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
                ['1', 'Get a test key', 'We set up your account and send a fi_test_ key. Test keys run the real check, free: 10 test requests, each up to 1 ha.'],
                ['2', 'Validate your file', 'POST /eudr/validate tells you, plot by plot, what the EU rules would refuse and why. It costs nothing.'],
                ['3', 'Send the plots', 'POST /eudr/checks or /suitability/checks answers 202 with a check id; /carbon/checks answers with the result at once. Send an Idempotency-Key.'],
                ['4', 'Read the result', 'For EUDR and suitability, poll GET …/checks/{id} until status is done, or let us call your webhook.'],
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
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {PRODUCTS.map((p) => (
                <article key={p.code} className="rounded-2xl border border-gray-200 p-6 flex flex-col">
                  <div className="flex items-center gap-3">
                    <p.icon size={22} className="shrink-0 text-[var(--brand-primary)]" />
                    <div className="min-w-0"><h3 className="font-display text-lg font-semibold">{p.name}</h3><code className="font-mono text-xs text-gray-500 break-all">{BASE}{p.path}</code></div>
                  </div>
                  <p className="mt-4 text-sm text-gray-600 leading-relaxed">{p.text}</p>
                  <ul className="mt-4 space-y-1.5 text-sm text-gray-700">
                    {p.facts.map((f) => <li key={f} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-[var(--brand-primary)]" />{f}</li>)}
                  </ul>
                  {p.code === 'eudr-check' && (
                    <a href="#eudr-scope" className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--brand-primary)] hover:underline">
                      Read full EUDR scope <ArrowRight size={15} />
                    </a>
                  )}
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-8">
            <H2
              id="eudr-scope"
              kicker="EUDR Responsibility Matrix"
              text="We check every plot's location against the EU's rules, against the EU's own 2020 forest map and yearly tree-loss data since 2021, and against protected areas. Legal checks and submitting the due diligence statement stay with you, and our evidence feeds directly into them."
            >
              What FarmIntelytics covers — and what stays with you
            </H2>

            {/* Matrix: one short line per requirement; a list of the same lines on a phone */}
            <div className="fi-table-wrap hidden sm:block max-w-4xl">
              <table className="fi-table">
                <thead><tr><th>EUDR requirement</th><th>FarmIntelytics</th><th>You</th></tr></thead>
                <tbody>
                  {EUDR_MATRIX.map(([part, we, you]) => (
                    <tr key={part}>
                      <th scope="row" className="!py-3 font-semibold text-gray-900">{part}</th>
                      <td className={`!py-3 ${we === 'Not covered' ? 'text-gray-400' : 'text-gray-700'}`}>{we !== 'Not covered' && <Check size={14} className="inline -mt-0.5 mr-1.5 text-[var(--brand-primary)]" />}{we}</td>
                      <td className={`!py-3 ${you === '—' ? 'text-gray-400' : 'text-gray-900'}`}>{you}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="sm:hidden divide-y divide-gray-100 border-y border-gray-100 text-sm">
              {EUDR_MATRIX.map(([part, we, you]) => (
                <li key={part} className="py-3">
                  <p className="font-semibold text-gray-900">{part}</p>
                  <p className="text-gray-600">{we}{you !== '—' && <span className="text-gray-900"> · You: {you}</span>}</p>
                </li>
              ))}
            </ul>

            {/* EUDR FAQs */}
            <div className="space-y-3 pt-2">
              <h3 className="font-display text-lg font-semibold text-gray-900">Frequently asked questions</h3>
              <div className="divide-y divide-gray-100 border-y border-gray-100">
                {EUDR_FAQS.map(([q, a]) => (
                  <details key={q} className="group py-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm sm:text-base font-semibold text-gray-900">
                      <span>{q}</span>
                      <ChevronDown size={17} className="shrink-0 text-gray-500 transition-transform group-open:rotate-180" />
                    </summary>
                    <p className="mt-3 text-sm text-gray-600 leading-relaxed max-w-3xl">{a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-[#F7F9F7] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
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
