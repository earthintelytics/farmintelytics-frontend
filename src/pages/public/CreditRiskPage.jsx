import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, CheckCircle2, AlertTriangle, Landmark, ShieldCheck,
  Umbrella, Layers, Sprout, Flame, CloudRain, Droplets, Tractor,
  MapPin, Scale, Printer, Code2, Sparkles, Loader2,
} from 'lucide-react';
import LandingNav from '../landing/components/LandingNav';
import LandingFooter from '../landing/components/LandingFooter';
import { API_BASE } from '../../services/apiBase';

const CROPS = [
  { id: 'oil_palm', name: 'Oil palm (Fresh Fruit Bunches)', yield: 8.0, price: 220000, ltv: 0.40, drought: 350, flood: 15, ndvi: 20, blend: 'NPK 12-12-17 + 2MgO', fertBagsHa: 9 },
  { id: 'cocoa', name: 'Cocoa (Dry beans)', yield: 0.45, price: 8500000, ltv: 0.40, drought: 300, flood: 10, ndvi: 18, blend: 'NPK 0-22-18 + CaMg', fertBagsHa: 6 },
  { id: 'cashew', name: 'Cashew (Raw nuts)', yield: 0.60, price: 1800000, ltv: 0.40, drought: 650, flood: 8, ndvi: 22, blend: 'NPK 15-15-15', fertBagsHa: 4 },
  { id: 'rubber', name: 'Natural rubber (Cuplump)', yield: 1.20, price: 1600000, ltv: 0.40, drought: 350, flood: 12, ndvi: 20, blend: 'NPK 15-15-15 + Rock Phosphate', fertBagsHa: 6 },
  { id: 'maize', name: 'Maize (Dry grain)', yield: 2.20, price: 550000, ltv: 0.45, drought: 500, flood: 10, ndvi: 25, blend: 'NPK 20-10-10 + Urea', fertBagsHa: 7 },
  { id: 'rice', name: 'Rice (Paddy)', yield: 2.80, price: 680000, ltv: 0.45, drought: 350, flood: 75, ndvi: 25, blend: 'NPK 15-15-15 + Urea', fertBagsHa: 7 },
  { id: 'cassava', name: 'Cassava (Fresh roots)', yield: 12.0, price: 110000, ltv: 0.40, drought: 650, flood: 8, ndvi: 25, blend: 'NPK 15-15-15 (Potassium-rich)', fertBagsHa: 6 },
  { id: 'sesame', name: 'Sesame seed', yield: 0.50, price: 2200000, ltv: 0.45, drought: 900, flood: 5, ndvi: 22, blend: 'NPK 15-15-15', fertBagsHa: 3 },
  { id: 'soybean', name: 'Soybean', yield: 1.20, price: 850000, ltv: 0.45, drought: 650, flood: 10, ndvi: 22, blend: 'Single Super Phosphate (SSP)', fertBagsHa: 3 },
  { id: 'ginger', name: 'Ginger (Fresh rhizomes)', yield: 8.0, price: 950000, ltv: 0.35, drought: 400, flood: 8, ndvi: 20, blend: 'NPK 15-15-15 + Organic Manure', fertBagsHa: 8 },
  { id: 'sorghum', name: 'Sorghum', yield: 1.20, price: 520000, ltv: 0.45, drought: 950, flood: 10, ndvi: 25, blend: 'NPK 20-10-10', fertBagsHa: 4 },
  { id: 'hibiscus', name: 'Hibiscus (Dried calyces)', yield: 0.60, price: 2400000, ltv: 0.40, drought: 1000, flood: 5, ndvi: 22, blend: 'NPK 15-15-15', fertBagsHa: 3 },
];

const CLIMATE_PROFILES = [
  { id: 'S1', label: 'Highly suitable (S1)', score: 28, mult: 1.05, note: 'Low annual water deficit and strong rainfall fit' },
  { id: 'S2', label: 'Moderately suitable (S2)', score: 22, mult: 1.00, note: 'Moderate dry season; commercially viable rainfed' },
  { id: 'S3', label: 'Marginally suitable (S3)', score: 14, mult: 0.78, note: 'Elevated water deficit; supplemental irrigation advised' },
  { id: 'N', label: 'Not suitable rainfed (N)', score: 6, mult: 0.45, note: 'Severe moisture stress without dedicated irrigation' },
];

const PROCESS_STEPS = [
  {
    num: '01',
    title: 'Capture or upload farm boundaries',
    text: 'Walk boundaries on the FarmIntelytics mobile app or upload existing Excel, CSV, or map files from your cooperative or estate.',
  },
  {
    num: '02',
    title: 'Automatic satellite & climate verification',
    text: 'All-weather radar, optical satellites, IRHO water-deficit models, and soil maps verify land size, overlaps, and crop viability.',
  },
  {
    num: '03',
    title: 'Layer farmer & value-chain records',
    text: 'Combine space data with ground truth: BVN or NIN verification, cooperative backing, off-taker contracts, and warehouse receipts.',
  },
  {
    num: '04',
    title: 'Make confident credit & insurance decisions',
    text: 'Receive a clear 0 to 100 Bankability Score, safe credit limit in Naira, input voucher plan, and automated weather triggers.',
  },
];

const SAFEGUARDS = [
  {
    icon: Layers,
    title: 'Double-financing & overlap guard',
    text: 'Automatically detects duplicate farm boundaries within an upload or against your previously funded portfolio, stopping ghost farms before disbursement.',
  },
  {
    icon: Scale,
    title: 'Harvest volume & commingling guard',
    text: 'Compares declared harvest or export tonnes against verified hectares and realistic crop ceilings to catch side-selling or unmapped produce mixing.',
  },
  {
    icon: Sprout,
    title: 'Site-specific lime & fertilizer voucher plan',
    text: 'Reads soil acidity and organic carbon for each farm (blending global soil maps with your lab tests) to calculate exact lime and NPK bag needs in Naira.',
  },
  {
    icon: ShieldCheck,
    title: 'Mid-season planting & cloud-proof radar',
    text: 'Checks 30 to 60 days after loan disbursement whether the crop is actively growing, switching automatically to cloud-penetrating radar in rainy months.',
  },
  {
    icon: Flame,
    title: 'Bush-burning & active fire alerts',
    text: 'Monitors Harmattan fire danger and nearby thermal hotspots around mapped plantations so estate crews can respond before crops are lost.',
  },
  {
    icon: CloudRain,
    title: '14-day planting & pest-weather advisories',
    text: 'Identifies safe planting windows, false-start dry spells, and humid Black Pod or Fall Armyworm windows—ready for SMS, WhatsApp, or voice calls.',
  },
  {
    icon: Droplets,
    title: 'Weekly irrigation water scheduler',
    text: 'Calculates exact weekly crop water demand minus forecast rainfall in millimetres and litres per hectare, cutting diesel and pumping waste.',
  },
  {
    icon: Tractor,
    title: 'Hub placement & tractor-readiness screening',
    text: 'Scores solar cold-room and processing hub sites by solar yield and flood safety, and screens farm terrain and wetness before dispatching tractors.',
  },
];

const ngn = (n) => `₦${Math.round(Number(n) || 0).toLocaleString('en-NG')}`;

export default function CreditRiskPage() {
  useEffect(() => { document.title = 'Farm Credit, Insurance & Resilience | FarmIntelytics'; }, []);

  const [activeTab, setActiveTab] = useState('estimator');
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
  const [farmerNotes, setFarmerNotes] = useState('');
  const [aiReport, setAiReport] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState('');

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
    const estFertBags = Math.round(ha * crop.fertBagsHa * 10) / 10;
    const estInputVoucher = estFertBags * 35000;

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
      A: 'Low risk · Bankable',
      B: 'Moderate risk · Viable with monitoring',
      C: 'Elevated risk · In-kind inputs & insurance advised',
      D: 'High risk · Do not disburse unhedged credit',
    }[tier];
    const tierTone = {
      A: 'bg-[#EEF6EC] text-[#034321]',
      B: 'bg-[#F3F8EF] text-[#2E6F32]',
      C: 'bg-[#FEF7E6] text-[#9A5B00]',
      D: 'bg-[#FDEEEE] text-[#9B1C1C]',
    }[tier];

    return { land, climScore, revScore, vc, total, tier, tierText, tierTone, grossRev, maxCredit, dscr, band, estFertBags, estInputVoucher };
  }, [areaHa, loanNgn, isPolygon, eudrVerified, irrigated, climate, crop, coopBacked, offtaker, bvnVerified, wrsBacked]);

  const generateReport = async () => {
    setAiBusy(true);
    setAiErr('');
    try {
      const res = await fetch(`${API_BASE}/public/credit-risk/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          crop: crop.id,
          crop_name: crop.name,
          area_ha: Number(areaHa) || 1,
          loan_ngn: Number(loanNgn) || 0,
          total_score: sim.total,
          tier: sim.tier,
          tier_text: sim.tierText,
          gross_rev_ngn: sim.grossRev,
          max_credit_ngn: sim.maxCredit,
          dscr: sim.dscr,
          climate_band: sim.band,
          is_polygon: isPolygon,
          irrigated,
          eudr_verified: eudrVerified,
          coop_backed: coopBacked,
          offtaker,
          bvn_verified: bvnVerified,
          wrs_backed: wrsBacked,
          fertilizer_blend: crop.blend,
          est_fert_bags: sim.estFertBags,
          est_input_voucher_ngn: sim.estInputVoucher,
          drought_trigger_mm: crop.drought,
          flood_trigger_pct: crop.flood,
          ndvi_trigger_pct: crop.ndvi,
          farmer_notes: farmerNotes,
        }),
      });
      if (!res.ok) throw new Error('Could not generate the report right now.');
      const data = await res.json();
      setAiReport(data);
    } catch (e) {
      setAiErr(e.message || 'Could not generate the report right now.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#1E293B] font-sans">
      <div className="print:hidden"><LandingNav /></div>

      {/* Calm Pure-White Hero */}
      <header className="bg-white pt-28 pb-16 sm:pt-36 sm:pb-20 print:hidden">
        <div className="max-w-6xl mx-auto px-6 sm:px-8">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#3F8432]">
            Farm Credit, Insurance &amp; Climate Resilience
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-tight text-[#034321] mt-4 max-w-3xl leading-[1.12]">
            Turn verified farmland into bankable credit and resilient harvests
          </h1>
          <p className="mt-6 text-lg text-[#64748B] font-normal leading-relaxed max-w-2xl">
            Designed for credit committees, agricultural lenders, insurers, co-operatives, and commercial estates. Verify real farm boundaries, measure climate and water-deficit risk, size safe loans in Naira, and protect every season—all inside one calm workspace, with zero coding required.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <a
              href="#workspace"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-medium text-white bg-[#034321] hover:bg-[#05572C] transition-colors"
            >
              Try the underwriting workspace <ArrowRight size={15} strokeWidth={1.7} />
            </a>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-medium text-[#034321] bg-[#F3F8EF] hover:bg-[#E7F2E1] transition-colors"
            >
              Book a partner walkthrough
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 sm:px-8 pb-24 space-y-24 print:max-w-none print:px-0 print:pb-0 print:space-y-0">
        {/* Who It Serves — Zero Borders, Whisper Neutral Surfaces */}
        <section className="grid gap-6 md:grid-cols-3 print:hidden">
          {[
            {
              icon: Landmark,
              title: 'Banks, MfBs & NIRSAL lenders',
              points: [
                'Verify every financed farm exists before releasing funds',
                'Check conservative harvest value and Debt-Service Coverage Ratio',
                'Screen portfolios for NIRSAL Credit Risk Guarantee readiness',
              ],
            },
            {
              icon: Umbrella,
              title: 'Agricultural & parametric insurers',
              points: [
                'Set clear drought, flood, and canopy-stress triggers per crop',
                'Verify post-flood losses rapidly with cloud-penetrating radar',
                'Reduce basis risk by combining satellite data with ground truth',
              ],
            },
            {
              icon: MapPin,
              title: 'Co-operatives, off-takers & estates',
              points: [
                'Stop duplicate farm registrations and side-selling commingling',
                'Generate site-specific lime and fertilizer voucher budgets in Naira',
                'Unlock higher farmgate prices with verifiable land and climate proof',
              ],
            },
          ].map(({ icon: Icon, title, points }) => (
            <div key={title} className="rounded-3xl bg-[#F8FAFC] p-7 space-y-4">
              <div className="w-10 h-10 rounded-2xl bg-[#EEF6EC] flex items-center justify-center text-[#034321]">
                <Icon size={20} strokeWidth={1.6} />
              </div>
              <h2 className="font-display text-lg font-medium text-[#1E293B]">{title}</h2>
              <ul className="space-y-2 text-sm text-[#64748B] leading-relaxed">
                {points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <span className="text-[#3F8432] mt-0.5">•</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        {/* 4-Step Non-Technical Process */}
        <section className="space-y-10 print:hidden">
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#3F8432]">How the process works</p>
            <h2 className="font-display text-3xl font-medium text-[#034321] mt-2">
              From farm boundary to credit decision in four clear steps
            </h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PROCESS_STEPS.map((s) => (
              <div key={s.num} className="rounded-3xl bg-[#F8FAFC] p-6 space-y-3">
                <span className="font-mono text-xs text-[#3F8432]">{s.num}</span>
                <h3 className="font-display text-base font-medium text-[#1E293B]">{s.title}</h3>
                <p className="text-sm text-[#64748B] leading-relaxed">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive No-Code Workspace */}
        <section id="workspace" className="space-y-8 print:space-y-0">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 print:hidden">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#3F8432]">Interactive workspace</p>
              <h2 className="font-display text-3xl font-medium text-[#034321] mt-2">
                Explore the underwriting &amp; field resilience experience
              </h2>
            </div>

            {/* Calm Pill Switcher */}
            <div className="inline-flex p-1 rounded-2xl bg-[#F3F8EF] self-start">
              {[
                ['estimator', 'Credit & Insurance Estimator'],
                ['safeguards', '8 Built-In Safeguards'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
                    activeTab === id ? 'bg-white text-[#034321]' : 'text-[#64748B] hover:text-[#1E293B]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {activeTab === 'estimator' ? (
            <div className="grid gap-8 lg:grid-cols-12 items-start print:block">
              {/* Left: Calm Input Panel (hidden when printing) */}
              <div className="lg:col-span-5 rounded-3xl bg-[#F8FAFC] p-7 space-y-6 print:hidden">
                <div>
                  <h3 className="font-display text-base font-medium text-[#1E293B]">Farm &amp; loan profile</h3>
                  <p className="text-xs text-[#64748B] mt-1">Adjust any field below to see how credit risk and insurance triggers respond in real time.</p>
                </div>

                <div className="space-y-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs text-[#64748B]">Crop financed</span>
                    <select
                      value={cropId}
                      onChange={(e) => setCropId(e.target.value)}
                      className="w-full rounded-xl bg-white px-3.5 py-2.5 text-sm text-[#1E293B] focus:outline-none"
                    >
                      {CROPS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs text-[#64748B]">Climate &amp; water-deficit class</span>
                    <select
                      value={climateId}
                      onChange={(e) => setClimateId(e.target.value)}
                      disabled={irrigated}
                      className="w-full rounded-xl bg-white px-3.5 py-2.5 text-sm text-[#1E293B] disabled:opacity-50 focus:outline-none"
                    >
                      {CLIMATE_PROFILES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1.5">
                      <span className="text-xs text-[#64748B]">Verified area (ha)</span>
                      <input
                        type="number"
                        min={0.1}
                        max={10000}
                        step={0.5}
                        value={areaHa}
                        onChange={(e) => setAreaHa(e.target.value)}
                        className="w-full rounded-xl bg-white px-3.5 py-2.5 text-sm font-mono text-[#1E293B] focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs text-[#64748B]">Requested loan (NGN)</span>
                      <input
                        type="number"
                        min={0}
                        step={100000}
                        value={loanNgn}
                        onChange={(e) => setLoanNgn(e.target.value)}
                        className="w-full rounded-xl bg-white px-3.5 py-2.5 text-sm font-mono text-[#1E293B] focus:outline-none"
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-2.5 pt-2">
                  <p className="text-xs text-[#64748B]">Field &amp; borrower verifications</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[
                      ['Walked GPS boundary', isPolygon, setIsPolygon],
                      ['Working irrigation', irrigated, setIrrigated],
                      ['Deforestation-free check', eudrVerified, setEudrVerified],
                      ['Co-operative backed', coopBacked, setCoopBacked],
                      ['Off-taker repayment link', offtaker, setOfftaker],
                      ['BVN or NIN verified', bvnVerified, setBvnVerified],
                      ['Warehouse receipt / history', wrsBacked, setWrsBacked],
                    ].map(([label, val, setter]) => (
                      <label key={label} className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2.5 text-xs text-[#1E293B] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={val}
                          onChange={(e) => setter(e.target.checked)}
                          className="accent-[#034321] rounded"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Optional Farmer / Field-Agent Note for AI Interpretation */}
                <label className="block space-y-1.5 pt-1">
                  <span className="text-xs text-[#64748B]">Farmer or field-agent note (optional)</span>
                  <textarea
                    rows={3}
                    value={farmerNotes}
                    onChange={(e) => setFarmerNotes(e.target.value)}
                    placeholder="e.g. Farmer belongs to Ovia Palm Co-op, uses improved Tenera seedlings, applied NPK last season, delivers to Presco mill..."
                    className="w-full rounded-xl bg-white px-3.5 py-2.5 text-xs text-[#1E293B] placeholder:text-[#94A3B8] focus:outline-none resize-none"
                  />
                </label>

                <button
                  type="button"
                  onClick={generateReport}
                  disabled={aiBusy}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-medium text-white bg-[#034321] hover:bg-[#05572C] disabled:opacity-60 transition-colors"
                >
                  {aiBusy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} strokeWidth={1.6} />}
                  {aiBusy ? 'Generating full underwriting report…' : 'Generate AI full report & explanations'}
                </button>
                {aiErr && <p className="text-xs text-[#9B1C1C]">{aiErr}</p>}
              </div>

              {/* Right: Executive Credit Committee Brief (ONLY THIS PRINTS!) */}
              <div className="lg:col-span-7 rounded-3xl bg-[#F3F8EF] p-7 sm:p-8 space-y-7 print:bg-white print:p-6 print:rounded-none">
                {/* Print-Only Official FarmIntelytics Header */}
                <div className="hidden print:flex items-center justify-between pb-4 mb-2">
                  <img src="/farmintelytics-logo.png" alt="FarmIntelytics" className="h-9 object-contain" />
                  <div className="text-right text-xs text-[#64748B]">
                    <p className="font-medium text-[#034321]">Farm Credit &amp; Climate Underwriting Brief</p>
                    <p>{crop.name} · {areaHa} ha · {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.12em] text-[#3F8432]">Executive credit brief</p>
                    <div className="flex items-baseline gap-2.5 mt-2">
                      <span className="font-display text-5xl font-medium text-[#034321]">{sim.total}</span>
                      <span className="text-sm text-[#64748B]">/ 100 bankability score</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className={`px-4 py-1.5 rounded-full text-xs font-medium ${sim.tierTone}`}>
                      Tier {sim.tier} · {sim.tierText}
                    </span>
                    <div className="flex items-center gap-4 print:hidden">
                      <button
                        type="button"
                        onClick={generateReport}
                        disabled={aiBusy}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3F8432] hover:underline disabled:opacity-50"
                      >
                        <Sparkles size={13} strokeWidth={1.6} /> {aiReport ? 'Refresh AI report' : 'Generate AI report'}
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#034321] hover:underline"
                      >
                        <Printer size={13} strokeWidth={1.6} /> Print / Save PDF
                      </button>
                    </div>
                  </div>
                </div>

                {/* 4 Pillar Bars */}
                <div className="rounded-2xl bg-white p-5 space-y-3.5">
                  {[
                    ['Land & boundary integrity', sim.land, 25],
                    ['Climate & water-deficit viability', sim.climScore, 30],
                    ['Harvest revenue & loan coverage', sim.revScore, 25],
                    ['Co-operative, buyer & KYC strength', sim.vc, 20],
                  ].map(([label, val, max]) => (
                    <div key={label} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#1E293B]">{label}</span>
                        <span className="font-mono text-[#034321]">{val} / {max}</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                        <div className="h-full rounded-full bg-[#3F8432] transition-all duration-300" style={{ width: `${(val / max) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Key Financial Figures */}
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-white p-4">
                    <p className="text-xs text-[#64748B]">Conservative harvest value</p>
                    <p className="font-mono text-lg font-medium text-[#1E293B] mt-1">{ngn(sim.grossRev)}</p>
                  </div>
                  <div className="rounded-2xl bg-white p-4">
                    <p className="text-xs text-[#64748B]">Safe credit ceiling</p>
                    <p className="font-mono text-lg font-medium text-[#034321] mt-1">{ngn(sim.maxCredit)}</p>
                  </div>
                  <div className="rounded-2xl bg-white p-4">
                    <p className="text-xs text-[#64748B]">Debt coverage (DSCR)</p>
                    <p className={`font-mono text-lg font-medium mt-1 ${sim.dscr !== null && sim.dscr < 1.25 ? 'text-[#9B1C1C]' : 'text-[#1E293B]'}`}>
                      {sim.dscr !== null ? `${sim.dscr}x` : '—'}
                    </p>
                  </div>
                </div>

                {/* Input Voucher, Parametric Triggers & NIRSAL Checklist */}
                <div className="grid gap-3 sm:grid-cols-3 text-xs">
                  <div className="rounded-2xl bg-white p-4 space-y-1.5">
                    <p className="font-medium text-[#034321]">Recommended input voucher</p>
                    <p className="text-[#64748B]">• {crop.blend}</p>
                    <p className="text-[#64748B]">• Approx. {sim.estFertBags} bags (50 kg)</p>
                    <p className="font-mono text-[#1E293B] pt-1">{ngn(sim.estInputVoucher)}</p>
                  </div>
                  <div className="rounded-2xl bg-white p-4 space-y-1.5">
                    <p className="font-medium text-[#034321]">Parametric insurance triggers</p>
                    <p className="text-[#64748B]">• Drought: &gt; {crop.drought} mm/yr deficit</p>
                    <p className="text-[#64748B]">• Flood: &gt; {crop.flood}% inundation</p>
                    <p className="text-[#64748B]">• Canopy stress: &gt; {crop.ndvi}% drop</p>
                  </div>
                  <div className="rounded-2xl bg-white p-4 space-y-1.5">
                    <p className="font-medium text-[#034321]">NIRSAL guarantee checklist</p>
                    <p className="text-[#64748B] flex items-center gap-1.5">
                      {isPolygon ? <CheckCircle2 size={13} className="text-[#3F8432] shrink-0" /> : <AlertTriangle size={13} className="text-[#9A5B00] shrink-0" />}
                      {isPolygon ? 'Walked boundary verified' : 'Walk boundary first'}
                    </p>
                    <p className="text-[#64748B] flex items-center gap-1.5">
                      {coopBacked || offtaker ? <CheckCircle2 size={13} className="text-[#3F8432] shrink-0" /> : <AlertTriangle size={13} className="text-[#9A5B00] shrink-0" />}
                      {coopBacked || offtaker ? 'Structured buyer linked' : 'Add buyer or co-op'}
                    </p>
                    <p className="text-[#64748B] flex items-center gap-1.5">
                      {bvnVerified ? <CheckCircle2 size={13} className="text-[#3F8432] shrink-0" /> : <AlertTriangle size={13} className="text-[#9A5B00] shrink-0" />}
                      {bvnVerified ? 'Borrower KYC verified' : 'Complete BVN / NIN'}
                    </p>
                  </div>
                </div>

                {/* Full AI Section-by-Section Underwriting Report */}
                {aiReport?.sections && (
                  <div className="rounded-2xl bg-white p-6 space-y-5 print:bg-[#F8FAFC] print:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs uppercase tracking-[0.12em] text-[#3F8432]">Full underwriting analysis &amp; explanations</p>
                      <span className="text-[11px] text-[#64748B]">{aiReport.ai_used ? 'AI-assisted interpretation' : 'Underwriting engine'}</span>
                    </div>

                    <p className="text-sm text-[#1E293B] leading-relaxed">{aiReport.sections.executive_summary}</p>

                    <div className="grid gap-4 sm:grid-cols-2 text-xs leading-relaxed">
                      {[
                        ['Land & boundary integrity', aiReport.sections.land_and_boundary],
                        ['Climate & IRHO water deficit', aiReport.sections.climate_and_water],
                        ['Harvest revenue & DSCR', aiReport.sections.financial_and_dscr],
                        ['Co-operative, off-taker & KYC', aiReport.sections.value_chain_and_kyc],
                        ['Input voucher & parametric insurance', aiReport.sections.voucher_and_insurance],
                      ].map(([heading, body]) => (
                        <div key={heading} className="rounded-xl bg-[#F8FAFC] p-3.5 space-y-1 print:bg-white">
                          <p className="font-medium text-[#034321]">{heading}</p>
                          <p className="text-[#64748B]">{body}</p>
                        </div>
                      ))}
                    </div>

                    {Array.isArray(aiReport.conditions_precedent) && aiReport.conditions_precedent.length > 0 && (
                      <div className="pt-1 space-y-1.5">
                        <p className="text-xs font-medium text-[#034321]">Recommended conditions before disbursement</p>
                        <ul className="space-y-1 text-xs text-[#64748B]">
                          {aiReport.conditions_precedent.map((c, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-[#3F8432]">•</span>
                              <span>{c}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
              {SAFEGUARDS.map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-3xl bg-[#F8FAFC] p-6 space-y-3">
                  <div className="w-9 h-9 rounded-xl bg-[#EEF6EC] flex items-center justify-center text-[#034321]">
                    <Icon size={18} strokeWidth={1.6} />
                  </div>
                  <h3 className="font-display text-base font-medium text-[#1E293B]">{title}</h3>
                  <p className="text-xs text-[#64748B] leading-relaxed">{text}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Quiet CTA — Primary for Business Teams, Subtle Secondary Link for Technical Teams */}
        <section className="rounded-3xl bg-[#F3F8EF] p-8 sm:p-12 flex flex-col md:flex-row md:items-center md:justify-between gap-8 print:hidden">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#034321]">
              Start with a 50-farm shadow-scoring pilot
            </h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Send us an anonymised sample of your farms or past loans. Our team runs the full satellite, climate, overlap, and credit-risk assessment and delivers a clear boardroom report—no software integration needed to begin.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-medium text-white bg-[#034321] hover:bg-[#05572C] transition-colors"
            >
              Request a pilot <ArrowRight size={15} strokeWidth={1.7} />
            </Link>
            <Link
              to="/developers/tutorial#finance"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#034321] hover:underline"
            >
              <Code2 size={14} strokeWidth={1.6} /> Have a tech team? View API guide
            </Link>
          </div>
        </section>
      </main>

      <div className="print:hidden"><LandingFooter /></div>
    </div>
  );
}
