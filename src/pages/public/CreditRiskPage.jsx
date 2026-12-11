import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Check, CheckCircle2, Code2, Copy, Landmark, ShieldCheck,
  Sprout, Umbrella, AlertTriangle, Layers,
} from 'lucide-react';
import LandingNav from '../landing/components/LandingNav';
import LandingFooter from '../landing/components/LandingFooter';
import { copyText } from '../../utils/copyText';

const CROPS = [
  { id: 'oil_palm', name: 'Oil palm (FFB)', yield: 8.0, price: 220000, ltv: 0.40, drought: 350, flood: 15, ndvi: 20 },
  { id: 'cocoa', name: 'Cocoa (dry beans)', yield: 0.45, price: 8500000, ltv: 0.40, drought: 300, flood: 10, ndvi: 18 },
  { id: 'cashew', name: 'Cashew (raw nuts)', yield: 0.60, price: 1800000, ltv: 0.40, drought: 650, flood: 8, ndvi: 22 },
  { id: 'rubber', name: 'Natural rubber', yield: 1.20, price: 1600000, ltv: 0.40, drought: 350, flood: 12, ndvi: 20 },
  { id: 'maize', name: 'Maize (dry grain)', yield: 2.20, price: 550000, ltv: 0.45, drought: 500, flood: 10, ndvi: 25 },
  { id: 'rice', name: 'Rice (paddy)', yield: 2.80, price: 680000, ltv: 0.45, drought: 350, flood: 75, ndvi: 25 },
  { id: 'cassava', name: 'Cassava (fresh roots)', yield: 12.0, price: 110000, ltv: 0.40, drought: 650, flood: 8, ndvi: 25 },
  { id: 'sesame', name: 'Sesame seed', yield: 0.50, price: 2200000, ltv: 0.45, drought: 900, flood: 5, ndvi: 22 },
  { id: 'soybean', name: 'Soybean', yield: 1.20, price: 850000, ltv: 0.45, drought: 650, flood: 10, ndvi: 22 },
  { id: 'ginger', name: 'Ginger (rhizomes)', yield: 8.0, price: 950000, ltv: 0.35, drought: 400, flood: 8, ndvi: 20 },
  { id: 'sorghum', name: 'Sorghum', yield: 1.20, price: 520000, ltv: 0.45, drought: 950, flood: 10, ndvi: 25 },
  { id: 'hibiscus', name: 'Hibiscus (calyces)', yield: 0.60, price: 2400000, ltv: 0.40, drought: 1000, flood: 5, ndvi: 22 },
];

const CLIMATE_PROFILES = [
  { id: 'S1', label: 'Optimal (S1)', score: 28, mult: 1.05, note: 'Low IRHO water deficit & strong rainfall fit' },
  { id: 'S2', label: 'Suitable (S2)', score: 22, mult: 1.00, note: 'Moderate dry season; commercially viable rainfed' },
  { id: 'S3', label: 'Marginal (S3)', score: 14, mult: 0.78, note: 'Elevated water deficit; irrigation or tolerant variety advised' },
  { id: 'N', label: 'Unsuitable (N)', score: 6, mult: 0.45, note: 'Severe drought or climate mismatch without irrigation' },
];

const ngn = (n) => `₦${Math.round(Number(n) || 0).toLocaleString('en-NG')}`;

export default function CreditRiskPage() {
  useEffect(() => { document.title = 'Farm Credit & Insurance Risk | FarmIntelytics'; }, []);

  const [cropId, setCropId] = useState('oil_palm');
  const [areaHa, setAreaHa] = useState(5);
  const [loanNgn, setLoanNgn] = useState(3000000);
  const [climateId, setClimateId] = useState('S1');
  const [isPolygon, setIsPolygon] = useState(true);
  const [irrigated, setIrrigated] = useState(false);
  const [eudrVerified, setEudrVerified] = useState(true);
  const [coopBacked, setCoopBacked] = useState(true);
  const [offtaker, setOfftaker] = useState(true);
  const [bvnVerified, setBvnVerified] = useState(true);
  const [wrsBacked, setWrsBacked] = useState(false);
  const [copied, setCopied] = useState(false);

  const crop = useMemo(() => CROPS.find((c) => c.id === cropId) || CROPS[0], [cropId]);
  const climate = useMemo(() => CLIMATE_PROFILES.find((c) => c.id === climateId) || CLIMATE_PROFILES[0], [climateId]);

  const sim = useMemo(() => {
    const ha = Math.max(0.1, Number(areaHa) || 1);
    const loan = Math.max(0, Number(loanNgn) || 0);
    const land = Math.min(25, (isPolygon ? (ha >= 0.25 ? 22 : 18) : 15) + (eudrVerified ? 3 : 0));
    const climScore = irrigated ? 28 : climate.score;
    const band = irrigated ? 'S1' : climate.id;
    const mult = irrigated ? 1.05 : climate.mult;

    const grossRev = ha * crop.yield * mult * crop.price;
    const maxCredit = grossRev * crop.ltv * (band === 'S1' || band === 'S2' ? 1.0 : 0.6);
    const dscr = loan > 0 ? Math.round((grossRev / loan) * 100) / 100 : null;

    let revScore = band === 'S1' || band === 'S2' ? 20 : band === 'S3' ? 14 : 6;
    if (dscr !== null) {
      revScore = dscr >= 2.5 ? 25 : dscr >= 1.8 ? 20 : dscr >= 1.25 ? 13 : 5;
    }

    let vc = 4;
    if (coopBacked) vc += 4;
    if (offtaker) vc += 4;
    if (bvnVerified) vc += 3;
    if (wrsBacked) vc += 3;
    if (irrigated || band === 'S1' || band === 'S2') vc += 2;
    vc = Math.min(20, vc);

    const total = Math.min(100, Math.round((land + climScore + revScore + vc) * 10) / 10);
    const tier = total >= 80 ? 'A' : total >= 65 ? 'B' : total >= 50 ? 'C' : 'D';
    const tierText = {
      A: 'Low risk — Bankable',
      B: 'Moderate risk — Viable with monitoring',
      C: 'Elevated risk — In-kind inputs & insurance advised',
      D: 'High risk — Do not disburse unhedged credit',
    }[tier];
    const tierTone = {
      A: 'bg-emerald-50 text-emerald-800',
      B: 'bg-lime-50 text-lime-800',
      C: 'bg-amber-50 text-amber-800',
      D: 'bg-red-50 text-red-800',
    }[tier];

    return { land, climScore, revScore, vc, total, tier, tierText, tierTone, grossRev, maxCredit, dscr, band };
  }, [areaHa, loanNgn, isPolygon, eudrVerified, irrigated, climate, crop, coopBacked, offtaker, bvnVerified, wrsBacked]);

  const samplePayload = useMemo(() => JSON.stringify({
    crop: crop.id,
    requested_loan_ngn: Number(loanNgn) || 0,
    irrigated,
    cooperative_backed: coopBacked,
    offtaker_contract: offtaker,
    eudr_verified: eudrVerified,
    farmer_inputs: {
      bvn_verified: bvnVerified,
      warehouse_receipt_id: wrsBacked ? 'WRS-2026-009' : null,
    },
    reference: `LOAN-${crop.id.toUpperCase()}-001`,
    geojson: { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { ref: 'FARM-01' }, geometry: { type: isPolygon ? 'Polygon' : 'Point', coordinates: isPolygon ? [[[5.60, 6.30], [5.603, 6.30], [5.603, 6.302], [5.60, 6.302], [5.60, 6.30]]] : [5.60, 6.30] } }] },
  }, null, 2), [crop.id, loanNgn, irrigated, coopBacked, offtaker, eudrVerified, bvnVerified, wrsBacked, isPolygon]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900 font-sans">
      <LandingNav />

      {/* Hero */}
      <header className="bg-[#F5FAF3] border-b border-[#E3EFDF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-14 sm:pt-32 sm:pb-16">
          <p className="text-sm font-medium text-[var(--brand-primary)]">Farm Credit &amp; Insurance Risk · Platform &amp; API</p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-tight text-gray-900 mt-3 max-w-3xl">
            Turn verified farmland into bankable credit and parametric insurance
          </h1>
          <p className="mt-5 text-lg text-gray-600 leading-relaxed max-w-2xl">
            Combine satellite climate and IRHO water-deficit verification with farmer ground-truth inputs (BVN/NIN KYC, cooperatives, off-takers, and warehouse receipts) to score farm bankability, Debt-Service Coverage Ratio (DSCR), safe credit ceilings in Naira, and automated drought/flood insurance triggers.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#sandbox" className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)]">
              Try interactive estimator <ArrowRight size={15} />
            </a>
            <Link to="/developers/tutorial#finance" className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium text-gray-800 bg-white border border-gray-200 hover:bg-gray-50">
              <Code2 size={15} /> API integration guide
            </Link>
            <Link to="/contact" className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium text-gray-700 hover:text-gray-900 px-3">
              Partner with us
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-20">
        {/* Who it powers — neutral infrastructure positioning */}
        <section className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: Landmark,
              title: 'Banks, MfBs & NIRSAL lenders',
              text: 'Verify that every financed farm exists, is agronomically viable (S1–S3), and has conservative harvest capacity (DSCR) before disbursing input credit.',
            },
            {
              icon: Layers,
              title: 'Traceability & WRS platforms',
              text: 'White-label API: keep 100% of your farmer onboarding, cooperative, and warehouse receipt UX while FarmIntelytics powers satellite EUDR, suitability, and credit scoring behind the scenes.',
            },
            {
              icon: Umbrella,
              title: 'Parametric insurers (Pula / NAIC)',
              text: 'Receive crop-specific drought (IRHO water deficit), flood inundation, and mid-season NDVI anomaly thresholds per polygon for rapid automated payouts.',
            },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl bg-[#F9FBF8] p-6 space-y-3">
              <Icon size={22} className="text-[var(--brand-primary)]" />
              <h2 className="font-display text-lg font-medium text-gray-900">{title}</h2>
              <p className="text-sm text-gray-600 leading-relaxed">{text}</p>
            </div>
          ))}
        </section>

        {/* Interactive Farm Credit & Risk Estimator */}
        <section id="sandbox" className="space-y-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--brand-primary)]">Interactive estimator</p>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-gray-900 mt-1">
              Preview how satellite data + farmer inputs produce a bankable score
            </h2>
            <p className="text-sm text-gray-600 mt-2 max-w-2xl">
              Adjust crop, farm size, loan request, climate viability, and ground-truth controls below to see the exact 4-pillar score, safe credit ceiling (NGN), and API payload.
            </p>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 items-start">
            {/* Controls */}
            <div className="lg:col-span-6 rounded-2xl bg-[#F8FAF7] p-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-gray-700">Crop (12 Nigerian benchmarks)</span>
                  <select value={cropId} onChange={(e) => setCropId(e.target.value)} className="w-full rounded-xl bg-white px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-emerald-600">
                    {CROPS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-gray-700">Climate viability (NASA POWER / IRHO)</span>
                  <select value={climateId} onChange={(e) => setClimateId(e.target.value)} disabled={irrigated} className="w-full rounded-xl bg-white px-3 py-2.5 text-sm text-gray-900 disabled:opacity-50">
                    {CLIMATE_PROFILES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-gray-700">Verified farm area (hectares)</span>
                  <input type="number" min={0.1} max={10000} step={0.5} value={areaHa} onChange={(e) => setAreaHa(e.target.value)} className="w-full rounded-xl bg-white px-3 py-2.5 text-sm text-gray-900" />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-gray-700">Requested loan (NGN)</span>
                  <input type="number" min={0} step={100000} value={loanNgn} onChange={(e) => setLoanNgn(e.target.value)} className="w-full rounded-xl bg-white px-3 py-2.5 text-sm text-gray-900" />
                </label>
              </div>

              <div className="pt-2 space-y-2.5">
                <p className="text-xs font-medium text-gray-700">Ground-truth farmer &amp; value-chain inputs</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    ['Walked GPS polygon (vs point)', isPolygon, setIsPolygon],
                    ['Working irrigation', irrigated, setIrrigated],
                    ['EUDR deforestation verified', eudrVerified, setEudrVerified],
                    ['Cooperative / LBA backed', coopBacked, setCoopBacked],
                    ['Off-taker auto-deduction', offtaker, setOfftaker],
                    ['Farmer BVN / NIN verified', bvnVerified, setBvnVerified],
                    ['Warehouse receipt / harvest history', wrsBacked, setWrsBacked],
                  ].map(([label, val, setter]) => (
                    <label key={label} className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2 text-xs text-gray-800 cursor-pointer">
                      <input type="checkbox" checked={val} onChange={(e) => setter(e.target.checked)} className="rounded text-emerald-600 focus:ring-emerald-500" />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Result Card */}
            <div className="lg:col-span-6 rounded-2xl bg-[#FBFDFB] p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-gray-500">Farm Bankability Score</p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="font-display text-4xl font-medium text-gray-900">{sim.total}</span>
                    <span className="text-sm text-gray-400">/ 100</span>
                  </div>
                </div>
                <span className={`px-3.5 py-1.5 rounded-full text-xs font-medium ${sim.tierTone}`}>
                  Tier {sim.tier} · {sim.tierText}
                </span>
              </div>

              {/* 4 Pillars */}
              <div className="space-y-3">
                {[
                  ['Land & geolocation integrity', sim.land, 25],
                  ['Agro-climatic viability (IRHO)', sim.climScore, 30],
                  ['Revenue & debt coverage (DSCR)', sim.revScore, 25],
                  ['Value-chain & farmer KYC resilience', sim.vc, 20],
                ].map(([label, val, max]) => (
                  <div key={label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-gray-700">{label}</span>
                      <span className="font-medium text-gray-900">{val} / {max}</span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-[var(--brand-primary)] transition-all" style={{ width: `${(val / max) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Key Economics */}
              <div className="grid gap-3 sm:grid-cols-3 pt-2">
                <div className="rounded-xl bg-white p-3.5">
                  <p className="text-[11px] text-gray-500">Conservative harvest</p>
                  <p className="text-base font-medium text-gray-900 mt-1">{ngn(sim.grossRev)}</p>
                </div>
                <div className="rounded-xl bg-white p-3.5">
                  <p className="text-[11px] text-gray-500">Safe credit ceiling</p>
                  <p className="text-base font-medium text-emerald-700 mt-1">{ngn(sim.maxCredit)}</p>
                </div>
                <div className="rounded-xl bg-white p-3.5">
                  <p className="text-[11px] text-gray-500">Loan coverage (DSCR)</p>
                  <p className={`text-base font-medium mt-1 ${sim.dscr !== null && sim.dscr < 1.25 ? 'text-red-700' : 'text-gray-900'}`}>
                    {sim.dscr !== null ? `${sim.dscr}x` : '—'}
                  </p>
                </div>
              </div>

              {/* Parametric Insurance Triggers & NIRSAL */}
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-xl bg-white p-3.5 space-y-1">
                  <p className="font-medium text-gray-900 flex items-center gap-1.5"><Umbrella size={13} className="text-[var(--brand-primary)]" /> Parametric triggers</p>
                  <p className="text-gray-600">Drought: water deficit &gt; {crop.drought} mm/yr</p>
                  <p className="text-gray-600">Flood: inundation &gt; {crop.flood}%</p>
                  <p className="text-gray-600">Canopy stress: NDVI drop &gt; {crop.ndvi}%</p>
                </div>
                <div className="rounded-xl bg-white p-3.5 space-y-1">
                  <p className="font-medium text-gray-900 flex items-center gap-1.5"><ShieldCheck size={13} className="text-[var(--brand-primary)]" /> NIRSAL CRG readiness</p>
                  <p className="text-gray-600 flex items-center gap-1.5">
                    {isPolygon ? <CheckCircle2 size={12} className="text-emerald-600" /> : <AlertTriangle size={12} className="text-amber-600" />}
                    {isPolygon ? 'Walked polygon verified' : 'Walk polygon for CRG'}
                  </p>
                  <p className="text-gray-600 flex items-center gap-1.5">
                    {coopBacked || offtaker ? <CheckCircle2 size={12} className="text-emerald-600" /> : <AlertTriangle size={12} className="text-amber-600" />}
                    {coopBacked || offtaker ? 'Structured aggregation linked' : 'Add cooperative or off-taker'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Copyable live API payload */}
          <div className="rounded-2xl bg-[#F7F9F7] p-5 relative">
            <div className="flex items-center justify-between gap-3 mb-2">
              <p className="text-xs font-medium text-gray-600">POST /public-api/v1/finance/checks · JSON payload for your configuration</p>
              <button
                type="button"
                onClick={() => copyText(samplePayload).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:text-gray-900"
              >
                {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                {copied ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
            <pre className="overflow-x-auto text-xs font-mono text-gray-800 leading-relaxed">{samplePayload}</pre>
          </div>
        </section>

        {/* Built-in Anti-Fraud & Agronomic Verification Suite */}
        <section className="space-y-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--brand-primary)]">Verification &amp; anti-fraud API suite</p>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-gray-900 mt-1">
              Four extra guardrails included with every Credit &amp; Risk plan
            </h2>
            <p className="text-sm text-gray-600 mt-2 max-w-2xl">
              Built directly from the hardest problems Nigerian agritechs, exporters, and lenders face in the field.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {[
              ['POST /verify/overlap', 'Polygon overlap & double-financing detector', 'Detects duplicate farms inside a batch and cross-checks new applicants against your existing funded registry to stop ghost farms and double lending.'],
              ['POST /verify/mass-balance', 'Yield-plausibility & commingling guard', 'Compares declared harvest or export tonnes against verified hectares and crop biological ceilings to flag side-selling or unmapped bean mixing before EU TRACES filing.'],
              ['POST /verify/soil-rx', 'SoilGrids 2.0 lime & NPK prescription', 'Queries live 0–30 cm SoilGrids pH & SOC (or your lab samples) to calculate exact agricultural lime, NPK bags, and input voucher cost (NGN) per farm.'],
              ['POST /verify/cultivation', 'Mid-season planting & cloud-SAR check', 'Checks live Sentinel-2 60-day availability and NDVI after disbursement to flag bare/abandoned plots and trigger all-weather SAR radar when cloud cover exceeds 70%.'],
            ].map(([ep, title, text]) => (
              <div key={ep} className="rounded-2xl bg-[#F9FBF8] p-6 space-y-2">
                <p className="font-mono text-xs font-medium text-[var(--brand-primary)]">{ep}</p>
                <h3 className="font-display text-lg font-medium text-gray-900">{title}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="rounded-3xl bg-[#F5FAF3] p-8 sm:p-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-medium text-gray-900">Ready to plug bankable farm intelligence into your platform?</h2>
            <p className="text-sm text-gray-600 mt-2 leading-relaxed">
              Send polygons, points (up to 4 ha), or CSV/Excel/Shapefile batches via `/public-api/v1/finance/checks` and `/finance/checks/file`. Prepaid per hectare in Naira with free test keys.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/developers" className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)]">
              Open Developers <ArrowRight size={15} />
            </Link>
            <Link to="/contact" className="inline-flex items-center px-5 py-3 rounded-xl text-sm font-medium text-gray-800 bg-white">
              Request API access
            </Link>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
