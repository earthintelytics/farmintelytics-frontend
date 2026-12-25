/**
 * Farm credit & risk in the platform (owner, 14 Dec 2026). Send a file of farms, follow the checks, and read each farm:
 * its risk with every reason, crop, irrigation, hazards, security, the harvest follow-up and what a visit must confirm.
 * Every check is the same as the API's (backend monitoring/router/farm_risk.py → api_platform/products/farm_risk), so
 * the page offers the same two results: the designed PDF and the JSON.
 *
 * Each step is its own page (owner, 23 Dec 2026: "when you click on a plus, bring in a new page, not things on each
 * other"): the list of checks, a new check, one check, one farm. The page is kept in the address (?fr_new, ?fr_check,
 * ?fr_farm), so the browser's Back button goes back a step. A new check shows what it will cost before anything is held
 * (money pop-ups rule): the file is priced first, then a window asks to confirm the amount.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowLeft, ArrowRight, Download, FileJson, FileText, Plus, Trash2, Upload, X } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { PageHeader, Card, ConfirmPay, ErrorNote, EmptyState, PrimaryButton, SecondaryButton, Field, PageLoader, FilterSelect } from '../../components/page/PageKit';
import { inputCls } from '../../components/page/useLoader';
import { naira } from '../../utils/money';
import { PdfViewer } from './eudrUploadParts';
import MenuButton from '../../components/page/MenuButton';
import { useConfirm } from '../../components/ConfirmProvider';
import { Chart as ChartJS, ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend } from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const B = '/farm-risk/checks';
const LEVEL = { low: ['Low risk', '#2D6A2C'], medium: ['Some risk', '#B45309'], high: ['High risk', '#B91C1C'] };
const IRR = { irrigated: 'Irrigated', likely_irrigated: 'Likely irrigated', rainfed: 'Rain-fed', unclear: 'Unclear' };
const FIT = { good: 'Good', possible: 'Possible', poor: 'Poor', needs_ground_check: 'Needs a ground check' };
const HZ = { low: 'Low', medium: 'Some', high: 'High', unknown: 'Not measured', not_checked: 'Not checked' };
// What the money is for decides what the check asks and reads (owner, 24 Dec 2026). The pipeline reads the purpose:
// irrigation adds whether each farm suits irrigation; the harvest follow-up belongs to input loans repaid in produce.
const PURPOSES = [
  ['inputs', 'Inputs: seed, fertiliser, crop protection', 'Each farm is read for being real and farmed, whether the crop seen is the crop declared, and the season\u2019s flood, fire, drought and security risks. If the inputs are repaid in produce, the harvest is compared with what came back.', { crop: true, followUp: true }],
  ['irrigation', 'Irrigation: pump, borehole, drip', 'Adds whether each farm suits irrigation: water nearby, slope and soil, on top of the crop and the flood, fire, drought and security risks.', { crop: true }],
  ['equipment', 'Equipment: tractor, thresher, processing', 'Each farm is read for being real and farmed season after season, and for its flood, fire, drought and security risks.', { crop: true }],
  ['land', 'Land: buying or leasing', 'Each piece of land is read for being real, what it is used for now, and its flood, fire, drought and security risks.', { crop: false }],
  ['other', 'Something else', 'Each farm is read for being real and farmed, its crop, and its flood, fire, drought and security risks.', { crop: true }],
];
const purposeOf = (k) => PURPOSES.find((x) => x[0] === k);
// The crops the check compares, by group (data pipeline: processing/farm_risk/rules.py, CROP_GROUPS).
const CROPS = [
  ['Rice', ['rice']],
  ['Vegetables and short-cycle crops', ['tomato', 'okra', 'pepper', 'onion', 'cabbage', 'carrot', 'lettuce', 'spinach', 'amaranth', 'garden_egg', 'cucumber', 'watermelon', 'leafy_vegetables']],
  ['Field crops: cereals, legumes, tubers', ['maize', 'sorghum', 'millet', 'soybean', 'cowpea', 'beans', 'groundnut', 'sesame', 'cassava', 'yam', 'ginger', 'potato', 'sweet_potato', 'wheat', 'sugarcane', 'hibiscus', 'cotton']],
  ['Tree crops', ['oil_palm', 'cocoa', 'cashew', 'rubber', 'citrus', 'mango', 'plantain', 'banana', 'coffee', 'kola', 'shea', 'coconut']],
];
const cropName = (c) => c.charAt(0).toUpperCase() + c.slice(1).replace(/_/g, ' ');
const ACCEPT = '.geojson,.json,.kml,.zip,.csv,.xlsx';
const live = (s) => s === 'queued' || s === 'running';
// The risk score, 0 to 100, higher is riskier (owner, 15 Dec 2026); a farm scoring 20 or more is visited. Checks made
// before scores get the same score from their reasons (as the report does: report_engine/farm_risk.py score()).
// What each reason is worth: the same weights as the pipeline's (farm_risk/rules.py), found by its words, for checks made
// before the score was saved with them.
const POINTS = [['no crop seen', 80], ['is not the crop declared', 40], ['violence reported', 40], ['incidents reported', 15], ['poorly suited', 30],
  ['not proven', 10], ['already irrigated', 5], ['a history of', 10], ['too few clear', 15]];
function reasonPoints(text) {
  const t = String(text).toLowerCase();
  const hit = POINTS.find(([k]) => t.includes(k));
  if (hit) return hit[1];
  return t.startsWith('high ') ? 25 : t.startsWith('some ') ? 10 : 15;
}
function score(f) {
  const r = f.risk || {};
  if (r.score != null) return r.score;
  const raw = (r.reasons || []).reduce((a, t) => a + reasonPoints(t), 0) + 3 * Math.min((r.ground_check?.what_to_confirm || []).length, 4);
  if (r.level === 'high') return Math.min(100, Math.max(50, raw));
  if (r.level === 'medium') return Math.min(49, Math.max(20, raw));
  return Math.min(19, raw);
}
const when = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const ha = (v, d = 1) => `${Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d })} ha`;
const plural = (n, one, many = `${one}s`) => `${Number(n || 0).toLocaleString()} ${n === 1 ? one : many}`;
const pdfOf = (c) => ({ path: `${B}/${c.id}/report.pdf`, name: `farm-risk-${c.reference || c.id}.pdf`, title: `${c.reference || 'Farm check'}: report`,
  wait: 'The first time takes a few seconds: the report is drawn with the maps of your farms. After that it opens at once.' });

/** Where this page is: the list, a new check, one check, or one farm of a check, kept in the address. */
function usePlace() {
  const [params, setParams] = useSearchParams();
  const place = { isNew: params.get('fr_new') === '1', check: params.get('fr_check') || '', farm: params.get('fr_farm') || '' };
  const go = useCallback((next) => {
    setParams((p) => {
      const q = new URLSearchParams(p);
      ['fr_new', 'fr_check', 'fr_farm'].forEach((k) => q.delete(k));
      if (next.isNew) q.set('fr_new', '1');
      if (next.check) q.set('fr_check', next.check);
      if (next.farm) q.set('fr_farm', next.farm);
      return q;
    });
    window.scrollTo({ top: 0 });
  }, [setParams]);
  return [place, go];
}

/** The trail at the top of a page under the list: where you are, and the way back. */
function Trail({ items }) {
  return (
    <nav aria-label="Where you are" className="flex flex-wrap items-center gap-2 text-sm">
      {items.map(([label, onClick], i) => (
        <span key={label} className="inline-flex items-center gap-2">
          {i > 0 && <span className="text-gray-300" aria-hidden="true">/</span>}
          {onClick ? (
            <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 font-semibold text-[var(--brand-primary-dark)] hover:underline">
              {i === 0 && <ArrowLeft size={15} />}{label}
            </button>
          ) : <span className="text-gray-600">{label}</span>}
        </span>
      ))}
    </nav>
  );
}

function Level({ level }) {
  const [label, color] = LEVEL[level] || ['Not rated', '#6B7280'];
  return <span className="text-sm font-semibold whitespace-nowrap" style={{ color }}>{label}</span>;
}

function Fit({ data }) {
  const map = useMap();
  useEffect(() => {
    if (!data?.features?.length) return;
    const b = L.geoJSON(data).getBounds();
    if (b.isValid()) map.fitBounds(b, { padding: [24, 24] });
  }, [data, map]);
  return null;
}

function FarmsMap({ shapes, onPick, height = 'h-[26rem]' }) {
  if (!shapes?.features?.length) return null;
  // Outlined in white on the satellite picture, like a printed map: the risk is in the table, not painted on the land.
  const style = () => ({ color: '#FFFFFF', weight: 2, fillColor: '#FFFFFF', fillOpacity: 0.05 });
  return (
    <div className={`${height} rounded-lg overflow-hidden`}>
      <MapContainer center={[9, 8]} zoom={6} className="h-full w-full" scrollWheelZoom={false}>
        <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" attribution="Esri, Maxar, Earthstar Geographics" />
        <GeoJSON key={shapes.features.length} data={shapes} style={style}
          onEachFeature={(f, layer) => { layer.bindTooltip(String(f.properties.ref)); if (onPick) layer.on('click', () => onPick(f.properties.ref)); }} />
        <Fit data={shapes} />
      </MapContainer>
    </div>
  );
}

function Rows({ rows, one = false }) {
  return (
    <dl className={`grid grid-cols-1 ${one ? '' : 'sm:grid-cols-2 '}gap-x-10 gap-y-1 text-sm`}>
      {rows.filter(Boolean).map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 border-b border-gray-100 py-2"><dt className="text-gray-500">{k}</dt><dd className="text-gray-900 text-right">{v}</dd></div>
      ))}
    </dl>
  );
}

function Section({ title, children }) {
  return (
    <section className="space-y-3">
      <h4 className="font-display text-lg font-semibold text-gray-900">{title}</h4>
      {children}
    </section>
  );
}

// ── One farm ───────────────────────────────────────────────────────────────────────────────────────────────────────

function FarmDetail({ farm, check, onList, onCheck }) {
  const shape = (check.shapes?.features || []).find((x) => String(x.properties?.ref) === String(farm.ref));
  const r = farm.risk || {};
  const hz = farm.hazards || {};
  const hv = farm.harvest;
  const crop = farm.crop || {};
  const dist = (v) => (v == null ? 'Not measured' : typeof v === 'string' ? v : v < 1000 ? `${Math.round(v)} m` : `${(v / 1000).toFixed(1)} km`);
  const s = score(farm);
  return (
    <div className="space-y-6">
      <Trail items={[['Farm checks', onList], [check.reference || 'Farm check', onCheck], [String(farm.ref)]]} />
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h2 className="font-display text-3xl font-semibold text-gray-900 tracking-tight">{farm.ref}</h2>
          <p className="mt-2 text-sm text-gray-500">{ha(farm.area_ha, 2)}{farm.parcels > 1 ? ` · ${farm.parcels} parcels checked together as one farm` : ''}{crop.group_name ? ` · ${crop.group_name} seen` : ''}</p>
        </div>
        <div className="text-right">
          <p><span className="font-display text-4xl font-semibold text-gray-900 tabular-nums">{s}</span><span className="text-sm text-gray-500"> of 100</span></p>
          <div className="mt-1 flex items-center justify-end gap-3"><Level level={r.level} />{s >= 20 && <span className="text-sm text-gray-600">Visit before a decision</span>}</div>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-6 items-start">
        <div className="space-y-6">
        <Card className="p-6 space-y-6">
          <Section title="Why">
            {r.reasons?.length ? <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1.5">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
              : <p className="text-sm text-gray-600">No risk was found in the satellite record.</p>}
          </Section>
          {r.ground_check?.what_to_confirm?.length > 0 && (
            <Section title="Confirm on the ground">
              <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1.5">{r.ground_check.what_to_confirm.map((x) => <li key={x}>{x}</li>)}</ul>
            </Section>
          )}
        </Card>
        {shape && <FarmsMap shapes={{ type: 'FeatureCollection', features: [shape] }} height="h-72" />}
        </div>
        <Card className="p-6">
          <Section title="The farm">
            <Rows one rows={[
              ['Crop seen', crop.group_name || 'Not known'],
              farm.declared_crop && ['Crop declared', `${farm.declared_crop}${crop.matches_declared === false ? ' (does not match)' : crop.matches_declared == null ? ' (confirm on the ground)' : ''}`],
              ['Irrigation', IRR[farm.irrigation?.status] || 'Unclear'],
              ['Fit for an irrigation loan', FIT[farm.irrigation_suitability?.class] || 'Not rated'],
              ['Nearest river or lake', dist(farm.water?.nearest_permanent_water_m)],
              ['Flood', HZ[hz.flood?.level] || 'Not measured'], ['Fire', HZ[hz.fire?.level] || 'Not measured'],
              ['Drought', HZ[hz.drought?.level] || 'Not measured'], ['Security, last 12 months', HZ[farm.security?.level] || 'Not checked'],
            ]} />
          </Section>
        </Card>
      </div>
      {hv && (
        <Card className="p-6">
          <Section title="After the harvest">
            <Rows rows={[
              ['Inputs given', hv.inputs_given_on || 'Not given'], ['Planted', hv.planted || 'Not seen'], ['Harvested', hv.harvested || 'Not seen'],
              hv.expected_kg && ['Could have grown', `${hv.expected_kg.low_kg.toLocaleString()} to ${hv.expected_kg.high_kg.toLocaleString()} kg`],
              hv.owed_kg != null && ['Owed', `${hv.owed_kg.toLocaleString()} kg`], hv.delivered_kg != null && ['Delivered', `${hv.delivered_kg.toLocaleString()} kg`],
            ]} />
            {hv.flags?.length > 0 && <ul className="list-disc pl-5 mt-3 text-sm text-gray-700 space-y-1">{hv.flags.map((f) => <li key={f.code}>{f.message}</li>)}</ul>}
            {hv.note && <p className="mt-2 text-sm text-gray-600">{hv.note}</p>}
          </Section>
        </Card>
      )}
    </div>
  );
}

// ── One check ──────────────────────────────────────────────────────────────────────────────────────────────────────

function CheckView({ id, farmRef, onList, onFarm }) {
  const [chk, setChk] = useState(null);
  const [err, setErr] = useState('');
  const [viewing, setViewing] = useState(null);   // the PDF, read on the page
  const [show, setShow] = useState('all');         // the filter of the farms' table
  const load = useCallback(() => serviceCall(`${B}/${id}`).then(setChk).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!chk || !live(chk.status)) return undefined; const t = setInterval(load, 10000); return () => clearInterval(t); }, [chk, load]);
  if (err) return <div className="space-y-5"><Trail items={[['Farm checks', onList], ['Farm check']]} /><ErrorNote message={err} onRetry={load} /></div>;
  if (!chk) return <PageLoader label="Opening the check…" />;
  const farms = chk.results || [];
  const farm = farmRef ? farms.find((f) => String(f.ref) === String(farmRef)) : null;
  if (farm) return <FarmDetail farm={farm} check={chk} onList={onList} onCheck={() => onFarm('')} />;
  const json = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(chk, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `farm-risk-${chk.reference || chk.id}.json` }).click();
    URL.revokeObjectURL(url);
  };
  const s = chk.summary?.by_risk || {};
  const visit = farms.filter((f) => score(f) >= 20).length;
  // One row of filters with their counts, in place of four figures (service layout, 24 Dec 2026).
  const FILTERS = [['all', 'All farms', farms.length], ['high', 'High risk', s.high || 0], ['medium', 'Some risk', s.medium || 0],
    ['low', 'Low risk', s.low || 0], ['visit', 'To visit', visit]];
  const shown = [...farms].sort((a, b) => score(b) - score(a))
    .filter((f) => show === 'all' || (show === 'visit' ? score(f) >= 20 : f.risk?.level === show));
  return (
    <div className="space-y-6">
      <Trail items={[['Farm checks', onList], [chk.reference || 'Farm check']]} />
      <PageHeader title={chk.reference || 'Farm check'}
        text={`Sent on ${when(chk.created_at)} · ${plural(chk.plots?.valid || 0, 'farm')} · ${ha(chk.area_ha?.valid)}${chk.validation?.merged ? ` · ${chk.validation.merged.parcels} parcels joined into ${plural(chk.validation.merged.farms, 'whole farm')}` : ''}`}
        actions={chk.status === 'done' && <>
          <MenuButton label="Download" icon={<Download size={15} />} items={[
            { label: 'Report (PDF)', hint: 'For a credit committee or a funder, with the map', icon: <FileText size={16} />, onClick: () => setViewing(pdfOf(chk)) },
            { label: 'Data (JSON)', hint: 'Every farm with its figures and reasons', icon: <FileJson size={16} />, onClick: json },
          ]} />
          <PrimaryButton onClick={() => setViewing(pdfOf(chk))}><FileText size={16} />Open the report</PrimaryButton>
        </>} />
      {live(chk.status) && (
        <Card className="p-6 flex items-center gap-4">
          <span aria-hidden="true" className="h-6 w-6 shrink-0 animate-spin rounded-full border-[3px] border-gray-200 border-t-[var(--brand-primary-dark)]" />
          <p className="text-sm text-gray-700">The farms are being read from satellite. This page updates by itself; most checks take a few minutes, and you can leave it and come back.</p>
        </Card>
      )}
      {chk.status === 'failed' && <Card className="p-6"><p className="text-sm text-gray-800">{chk.error?.message || 'The check could not be done.'} Nothing was charged.</p></Card>}
      {chk.status === 'done' && <>
        <FarmsMap shapes={chk.shapes} onPick={(ref) => onFarm(String(ref))} />
        <FilterSelect label="Show" value={show} onChange={setShow} options={FILTERS} />
        <div className="fi-table-wrap">
          <table className="fi-table">
            <thead><tr>
              <th>Farm</th><th className="!text-right">Area</th><th>Crop seen</th><th>Irrigation</th><th className="!text-right" title="0 to 100, higher is riskier; a farm scoring 20 or more is visited">Score</th><th>Risk</th><th>Main reason</th><th className="!text-right"><span className="sr-only">Open</span></th>
            </tr></thead>
            <tbody>
              {shown.map((f) => (
                // The whole row opens the farm, and an Open button says so (owner, 25 Dec 2026: people must see a farm opens).
                <tr key={f.ref} onClick={() => onFarm(String(f.ref))} className="cursor-pointer">
                  <td className="whitespace-nowrap"><button type="button" onClick={(e) => { e.stopPropagation(); onFarm(String(f.ref)); }} className="font-semibold text-gray-900 hover:text-[var(--brand-primary-dark)] hover:underline">{f.ref}</button></td>
                  <td className="fi-num">{ha(f.area_ha, 2)}</td>
                  <td>{f.crop?.group_name || ''}</td><td>{IRR[f.irrigation?.status] || ''}</td>
                  <td className="fi-num font-semibold text-gray-900">{score(f)}</td><td><Level level={f.risk?.level} /></td>
                  <td className="min-w-[16rem] text-gray-700">{f.risk?.reasons?.[0] || 'None'}</td>
                  <td className="text-right whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-sm font-semibold text-[var(--brand-primary-dark)] hover:bg-gray-100">Open<ArrowRight size={15} /></span>
                  </td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={8} className="py-8 text-center text-gray-600">No farm in this filter.</td></tr>}
            </tbody>
          </table>
        </div>
      </>}
      {viewing && <PdfViewer {...viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}

// ── A new check ────────────────────────────────────────────────────────────────────────────────────────────────────

function FilePick({ file, onFile }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const take = (f) => { if (f) onFile(f); };
  if (file) {
    return (
      <div className="flex items-center justify-between gap-4 rounded-2xl bg-white px-5 py-4">
        <div className="min-w-0">
          <p className="truncate font-semibold text-gray-900">{file.name}</p>
          <p className="text-xs text-gray-500">{file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024)).toLocaleString()} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <SecondaryButton className="!py-1.5 !px-3" onClick={() => input.current?.click()}>Change</SecondaryButton>
          <button type="button" aria-label="Remove the file" onClick={() => onFile(null)} className="rounded-md p-2 text-gray-500 hover:bg-gray-100"><X size={16} /></button>
        </div>
        <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => take(e.target.files?.[0])} />
      </div>
    );
  }
  return (
    <button type="button" onClick={() => input.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }}
      className={`flex w-full flex-col items-center justify-center gap-2 rounded-lg px-6 py-10 text-center transition-colors ${over ? 'bg-gray-100' : 'bg-white hover:bg-gray-100'} ring-1 ring-gray-200`}>
      <Upload size={22} className="text-[var(--brand-primary)]" aria-hidden="true" />
      <span className="font-semibold text-gray-900">Choose a file, or drop it here</span>
      <span className="text-xs text-gray-500">GeoJSON, KML, zipped shapefile, CSV or Excel, with each farm's boundary or position</span>
      <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => take(e.target.files?.[0])} />
    </button>
  );
}

function NewCheck({ onList, onSent }) {
  const [file, setFile] = useState(null);
  const [v, setV] = useState({ reference: '', crop: '', purpose: '', farm_by: '', inputs_given_on: '', yield_low_t_ha: '', yield_high_t_ha: '', loan_amount: '', loan_column: '', tenor_months: '', season_start: '' });
  const [followUp, setFollowUp] = useState(false);
  const [quote, setQuote] = useState(null);       // what the file holds and what it costs, before anything is held
  const [pricing, setPricing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  // The file is priced as soon as it is chosen, and again when the farm column changes (it changes how farms are counted).
  useEffect(() => {
    if (!file) return undefined;      // a removed file has its price cleared where it is removed
    let gone = false;
    const t = setTimeout(async () => {
      setPricing(true); setErr('');
      const form = new FormData();
      form.append('file', file);
      if (v.farm_by) form.append('farm_by', v.farm_by);
      try { const q = await serviceCall(`${B}/quote`, { method: 'POST', form }); if (!gone) setQuote(q); } catch (e) { if (!gone) { setQuote(null); setErr(e.message); } } finally { if (!gone) setPricing(false); }
    }, 400);
    return () => { gone = true; clearTimeout(t); };
  }, [file, v.farm_by]);

  const send = async () => {
    setBusy(true); setErr('');
    const form = new FormData();
    form.append('file', file);
    Object.entries(v).forEach(([k, x]) => {
      const fu = followUp && purposeOf(v.purpose)?.[3].followUp;
      if (x === '' || (!fu && ['inputs_given_on', 'yield_low_t_ha', 'yield_high_t_ha'].includes(k))) return;
      form.append(k, x);
    });
    try { const chk = await serviceCall(B, { method: 'POST', form }); onSent(chk.id); } catch (e) { setErr(e.message); setConfirm(false); } finally { setBusy(false); }
  };

  const q = quote;
  const purpose = purposeOf(v.purpose);
  const columns = q?.columns || [];
  const cropColumn = columns.some((c) => c.toLowerCase() === 'crop');
  const short = q && q.billing !== 'postpaid' && q.balance_minor < q.cost_minor ? `Your wallet is short by ${naira(q.cost_minor - q.balance_minor, q.currency)}. Top it up first, then send the check.` : '';
  const ready = !!purpose && !!file && !!q && q.valid > 0 && !pricing;
  return (
    <div className="space-y-6">
      <Trail items={[['Farm checks', onList], ['New check']]} />
      <PageHeader title="New farm check" text="Send the farms behind a loan or grant. Each one is read from satellite: real and farmed, crop, irrigation, flood, fire, drought and security, and what a visit must confirm." />
      {err && <ErrorNote message={err} />}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_22rem] gap-8 items-start">
        <div className="space-y-6">
          <Card className="p-6 space-y-5">
            <h3 className="font-display text-xl font-semibold text-gray-900"><span className="text-[var(--brand-primary-dark)] mr-2 tabular-nums">1</span>What the money is for</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Field label="The money is for">
                <select className={inputCls} value={v.purpose} onChange={set('purpose')}>
                  <option value="" disabled>Choose what the money is for</option>
                  {PURPOSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </Field>
              <Field label="Name of this check" hint="For example the loan batch or the scheme."><input className={inputCls} value={v.reference} onChange={set('reference')} /></Field>
            </div>
            {purpose && <p className="text-sm text-gray-700">{purpose[2]}</p>}
          </Card>

          <Card className="p-6 space-y-5">
            <h3 className="font-display text-xl font-semibold text-gray-900"><span className="text-[var(--brand-primary-dark)] mr-2 tabular-nums">2</span>Your farms</h3>
            <FilePick file={file} onFile={(f) => { setFile(f); setQuote(null); setV((o) => ({ ...o, farm_by: '' })); }} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Field label="Column that names the farm" hint="Boundaries that share a farm name or ID are joined and checked as one farm.">
                <select className={inputCls} value={v.farm_by} onChange={set('farm_by')} disabled={!columns.length}>
                  <option value="">{columns.length ? 'Found by itself (farm, farm_id, farmer or owner)' : 'Choose a file first'}</option>
                  {columns.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
            </div>
            {pricing && <p className="text-sm text-gray-600">Reading the file…</p>}
            {q && !pricing && (
              <div className="rounded-2xl bg-white px-5 py-4">
                <p className="text-sm text-gray-800">
                  <span className="font-semibold">{plural(q.valid, 'farm')} ready to check</span>, {ha(q.area_ha)}
                  {q.merged ? `, after joining ${q.merged.parcels} parcels into ${plural(q.merged.farms, 'farm')}` : ''}.
                  {q.with_errors > 0 && ` ${plural(q.with_errors, 'farm')} cannot be checked as ${q.with_errors === 1 ? 'it stands' : 'they stand'} in the file and ${q.with_errors === 1 ? 'is' : 'are'} not charged.`}
                </p>
                {q.issues?.length > 0 && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-sm font-semibold text-[var(--brand-primary)]">See the farms that cannot be checked</summary>
                    <ul className="mt-2 space-y-1 text-sm text-gray-700">
                      {q.issues.map((x, i) => <li key={`${x.index}-${i}`}><span className="font-medium text-gray-900">{x.ref ?? `Farm ${Number(x.index) + 1}`}</span>: {x.message}</li>)}
                    </ul>
                  </details>
                )}
              </div>
            )}
          </Card>

          {purpose && (
          <Card className="p-6 space-y-5">
            <h3 className="font-display text-xl font-semibold text-gray-900"><span className="text-[var(--brand-primary-dark)] mr-2 tabular-nums">3</span>{purpose[0] === 'land' ? 'The land' : 'The crop'}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Field label={purpose[3].crop ? 'Crop the farmers grow' : 'What will be grown (optional)'} hint={cropColumn ? 'A crop column in the file wins for the farms that fill it in.' : 'Compared with the crop the satellite sees on each farm.'}>
                <select className={inputCls} value={v.crop} onChange={set('crop')}>
                  <option value="">{cropColumn ? 'From the crop column of the file' : 'Not said'}</option>
                  {CROPS.map(([g, list]) => <optgroup key={g} label={g}>{list.map((c) => <option key={c} value={c}>{cropName(c)}</option>)}</optgroup>)}
                </select>
              </Field>
            </div>
          </Card>
          )}

          {purpose && (
          <Card className="p-6 space-y-5">
            {/* The loan behind the farms (owner, 25 Dec 2026: the form follows how farm credit is assessed): the amount per
                farm, the term and the season. With amounts, the check shows how much money sits at each risk level. */}
            <div>
              <h3 className="font-display text-xl font-semibold text-gray-900"><span className="text-[var(--brand-primary-dark)] mr-2 tabular-nums">{purpose[0] === 'land' ? 3 : 4}</span>The loan</h3>
              <p className="mt-1 text-sm text-gray-500">Optional. With the amount on each farm, the result shows how much money sits at high, some and low risk.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
              <Field label="Amount on each farm (₦)">
                <input type="number" min="0" step="1000" className={inputCls} value={v.loan_amount} onChange={set('loan_amount')} disabled={Boolean(v.loan_column)} placeholder={v.loan_column ? 'From the file' : 'For example 250000'} />
              </Field>
              <Field label="Or the file's column with each amount">
                <select className={inputCls} value={v.loan_column} onChange={set('loan_column')} disabled={!columns.length}>
                  <option value="">{columns.length ? 'No column: one amount for every farm' : 'Choose a file first'}</option>
                  {columns.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Term">
                <select className={inputCls} value={v.tenor_months} onChange={set('tenor_months')}>
                  <option value="">Not said</option>
                  {[3, 6, 9, 12, 18, 24, 36, 48, 60].map((m) => <option key={m} value={m}>{m} months</option>)}
                </select>
              </Field>
              <Field label="The season starts in">
                <select className={inputCls} value={v.season_start} onChange={set('season_start')}>
                  <option value="">Not said</option>
                  {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
              </Field>
            </div>
          </Card>
          )}

          {purpose?.[3].followUp && (
          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-semibold text-gray-900"><span className="text-[var(--brand-primary-dark)] mr-2 tabular-nums">5</span>Harvest follow-up</h3>
                <p className="mt-1 text-sm text-gray-500">Optional. When inputs are repaid in produce, we compare what each farm could have grown with what came back.</p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-gray-800">
                <input type="checkbox" checked={followUp} onChange={(e) => setFollowUp(e.target.checked)} className="h-4 w-4 accent-green-700" />
                Inputs are repaid in produce
              </label>
            </div>
            {followUp && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <Field label="Inputs given on"><input type="date" className={inputCls} value={v.inputs_given_on} onChange={set('inputs_given_on')} /></Field>
                <Field label="Lowest expected yield (t/ha)"><input type="number" step="0.1" min="0" className={inputCls} value={v.yield_low_t_ha} onChange={set('yield_low_t_ha')} /></Field>
                <Field label="Highest expected yield (t/ha)"><input type="number" step="0.1" min="0" className={inputCls} value={v.yield_high_t_ha} onChange={set('yield_high_t_ha')} /></Field>
                <p className="md:col-span-3 text-xs text-gray-500">Columns owed_kg and delivered_kg in the file are read for each farm.</p>
              </div>
            )}
          </Card>
          )}
        </div>

        <aside className="lg:sticky lg:top-6 space-y-4">
          <Card className="p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-gray-900">Cost</h3>
            {q ? (
              <dl className="divide-y divide-gray-200 text-sm">
                <div className="flex justify-between gap-4 py-2"><dt className="text-gray-600">Farms</dt><dd className="tabular-nums text-gray-900">{q.valid.toLocaleString()}</dd></div>
                <div className="flex justify-between gap-4 py-2"><dt className="text-gray-600">Area</dt><dd className="tabular-nums text-gray-900">{ha(q.area_ha)}</dd></div>
                <div className="flex justify-between gap-4 py-2"><dt className="text-gray-600">Price per hectare</dt><dd className="tabular-nums text-gray-900">{naira(q.price_per_ha_minor, q.currency)}</dd></div>
                <div className="flex justify-between gap-4 py-2.5"><dt className="font-semibold text-gray-900">Total, at most</dt><dd className="font-display text-xl font-semibold tabular-nums text-gray-900">{naira(q.cost_minor, q.currency)}</dd></div>
                <div className="flex justify-between gap-4 py-2"><dt className="text-gray-600">Your wallet</dt><dd className="tabular-nums text-gray-900">{naira(q.balance_minor, q.currency)}</dd></div>
              </dl>
            ) : <p className="text-sm text-gray-500">{file ? 'Working out the cost…' : 'Choose your file of farms to see what the check costs.'}</p>}
            <p className="text-xs text-gray-500">The amount is held when you send the check and charged when it finishes. Farms the satellite cannot see are not charged.</p>
            <PrimaryButton className="w-full justify-center" disabled={!ready || busy} onClick={() => setConfirm(true)}>Check the farms</PrimaryButton>
            {!ready && <p className="text-xs text-gray-500">{!purpose ? 'Choose what the money is for first.' : !file ? 'Choose your file of farms.' : pricing ? 'Reading the file\u2026' : q && !q.valid ? 'No farm in this file can be checked.' : ''}</p>}
            {short && <p className="text-sm text-gray-800">{short}</p>}
          </Card>
          <Card className="p-6">
            <h3 className="font-display text-lg font-semibold text-gray-900">What you get</h3>
            <ul className="mt-3 space-y-2 text-sm text-gray-700">
              <li>A risk score from 0 to 100 for each farm, with every reason</li>
              <li>The farms to visit before a decision, and what to confirm there</li>
              <li>A designed PDF report with the map of your farms, and the data as JSON</li>
            </ul>
          </Card>
        </aside>
      </div>
      {confirm && q && (
        <ConfirmPay title="Send the check?" text={`${plural(q.valid, 'farm')}, ${ha(q.area_ha)}${v.reference ? `, for ${v.reference}` : ''}. The money is for ${(purpose?.[1] || '').split(':')[0].toLowerCase()}.`}
          lines={[['Price per hectare', naira(q.price_per_ha_minor, q.currency)], ['Area', ha(q.area_ha)], ['Total, at most', naira(q.cost_minor, q.currency), true],
            ['Your wallet balance', naira(q.balance_minor, q.currency)], ['Balance after', naira(Math.max(0, q.balance_minor - q.cost_minor), q.currency)]]}
          short={short}
          question="The total is held now and charged when the check finishes; farms the satellite cannot see are given back."
          confirmLabel="Yes, send the check" busy={busy} onConfirm={send} onCancel={() => setConfirm(false)} />
      )}
    </div>
  );
}

// ── The list of checks ─────────────────────────────────────────────────────────────────────────────────────────────

function result(c) {
  if (live(c.status)) return <span className="text-gray-600">Being checked</span>;
  if (c.status === 'failed') return <span className="text-gray-600">Could not be done</span>;
  const r = c.summary?.by_risk || {};
  return (
    <span className="whitespace-nowrap">
      <span style={{ color: LEVEL.high[1] }} className="font-semibold">{(r.high || 0).toLocaleString()} high</span>
      <span className="text-gray-300"> · </span><span style={{ color: LEVEL.medium[1] }} className="font-semibold">{(r.medium || 0).toLocaleString()} some</span>
      <span className="text-gray-300"> · </span><span style={{ color: LEVEL.low[1] }} className="font-semibold">{(r.low || 0).toLocaleString()} low</span>
    </span>
  );
}

export default function FarmRiskPage() {
  const [place, go] = usePlace();
  const [items, setItems] = useState(null);
  const [err, setErr] = useState('');
  const [viewing, setViewing] = useState(null);   // the PDF, read on the page
  const [picked, setPicked] = useState([]);        // checks ticked for deleting
  const [deleting, setDeleting] = useState(false);
  const confirm = useConfirm();
  const load = useCallback(() => serviceCall(B).then((d) => setItems(d.items || [])).catch((e) => setErr(e.message)), []);
  // Deleting removes each check from the database and its stored files from the server (owner, 25 Dec 2026).
  const removePicked = async () => {
    const n = picked.length;
    if (!n || !(await confirm(`Delete ${n === 1 ? 'this farm check' : `these ${n} farm checks`}? Each one's farms, results, maps and report are removed from the server for good. The wallet keeps its record of what was paid.`, { typed: true, action: 'Delete' }))) return;
    setDeleting(true); setErr('');
    try {
      const r = await serviceCall('/farm-risk/delete', { method: 'POST', body: { ids: picked } });
      if (r.not_deleted?.length) setErr(`${r.not_deleted.length} check${r.not_deleted.length === 1 ? ' is' : 's are'} still being checked and ${r.not_deleted.length === 1 ? 'was' : 'were'} kept.`);
      setPicked([]); await load();
    } catch (e) { setErr(e.message); } finally { setDeleting(false); }
  };
  useEffect(() => { load(); }, [load]);
  const anyLive = useMemo(() => (items || []).some((c) => live(c.status)), [items]);
  useEffect(() => { if (!anyLive) return undefined; const t = setInterval(load, 15000); return () => clearInterval(t); }, [anyLive, load]);
  const toList = () => { go({}); load(); };

  const wrap = (child) => <div className="w-full px-4 py-6 sm:px-6 lg:px-8 2xl:px-10">{child}</div>;
  if (place.isNew) return wrap(<NewCheck onList={toList} onSent={(id) => go({ check: id })} />);
  if (place.check) return wrap(<CheckView id={place.check} farmRef={place.farm} onList={toList} onFarm={(ref) => go({ check: place.check, farm: ref })} />);

  const done = (items || []).filter((c) => c.status === 'done');
  const farms = done.reduce((a, c) => a + (c.plots?.valid || 0), 0);
  const high = done.reduce((a, c) => a + (c.summary?.by_risk?.high || 0), 0);
  const sumRisk = (k) => done.reduce((a, c) => a + (c.summary?.by_risk?.[k] || 0), 0);
  const area = done.reduce((a, c) => a + (Number(c.area_ha?.valid) || 0), 0);
  const risks = ['high', 'medium', 'low'].map((k) => [LEVEL[k][0], sumRisk(k), LEVEL[k][1]]);
  const recent = done.slice(0, 8).reverse();
  const lent = done.reduce((a, c) => a + (c.loan?.total_minor || 0), 0);
  const lentHigh = done.reduce((a, c) => a + (c.loan?.by_risk_minor?.high || 0), 0);
  return wrap(
    <div className="space-y-6">
      <PageHeader title="Farm checks"
        text={items?.length ? '' : 'Each farm behind a loan or grant: real and farmed, crop, irrigation, flood, fire, drought and security, and what a visit must confirm.'}
        actions={<PrimaryButton onClick={() => go({ isNew: true })}><Plus size={16} />New check</PrimaryButton>} />
      {err && <ErrorNote message={err} onRetry={load} />}
      {!err && items === null && <PageLoader />}
      {items && items.length === 0 && (
        <EmptyState title="No farm checks yet" text="Send a file of farms to see each one's risk, with a PDF report and the data." action={<PrimaryButton onClick={() => go({ isNew: true })}><Plus size={16} />New check</PrimaryButton>} />
      )}
      {items && items.length > 0 && <>
        {/* The portfolio at a glance (owner, 24 Dec 2026: use the page, draw it): four figures and two charts, then the checks. */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {[['Checks', items.length.toLocaleString(), '#475569', `${done.length.toLocaleString()} finished`],
            ['Farms checked', farms.toLocaleString(), '#2D6A2C', ''],
            lent > 0 ? ['Money at high risk', naira(lentHigh, 'NGN'), LEVEL.high[1], `of ${naira(lent, 'NGN')} lent`] : ['Hectares', Math.round(area).toLocaleString(), '#2563EB', ''],
            ['At high risk', high.toLocaleString(), LEVEL.high[1], farms ? `${Math.round((100 * high) / farms)}% of the farms` : '']].map(([l, v, c, n]) => (
            <div key={l} className="rounded-2xl bg-gray-50 p-5">
              <p className="text-sm font-semibold" style={{ color: c }}>{l}</p>
              <p className="mt-2 font-display text-4xl font-semibold tracking-tight text-gray-900 tabular-nums">{v}</p>
              {n && <p className="mt-1 text-xs text-gray-600">{n}</p>}
            </div>
          ))}
        </div>
        {done.length > 0 && (
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-5">
            <Card className="!rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-gray-900">All farms by risk</h3>
              <div className="relative h-60"><Doughnut data={{ labels: risks.map((x) => x[0]), datasets: [{ data: risks.map((x) => x[1]), backgroundColor: risks.map((x) => x[2]), borderWidth: 0 }] }}
                options={{ responsive: true, maintainAspectRatio: false, cutout: '68%', plugins: { legend: { display: false } } }} /></div>
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-gray-700">{risks.map(([l, n, c]) => <li key={l} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{l} <span className="font-semibold text-gray-900 tabular-nums">{n.toLocaleString()}</span></li>)}</ul>
            </Card>
            <Card className="!rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-gray-900">Risk in each check</h3>
              <div className="relative h-72"><Bar data={{ labels: recent.map((c) => c.reference || when(c.created_at)), datasets: ['high', 'medium', 'low'].map((k) => ({ label: LEVEL[k][0], data: recent.map((c) => c.summary?.by_risk?.[k] || 0), backgroundColor: LEVEL[k][1], borderRadius: 6, maxBarThickness: 48 })) }}
                options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, font: { size: 11 } } } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { precision: 0 }, grid: { color: 'rgba(0,0,0,0.05)' }, border: { display: false } } } }} /></div>
            </Card>
          </div>
        )}
        {picked.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-gray-50 px-5 py-3">
            <span className="text-sm font-semibold text-gray-900">{picked.length} chosen</span>
            <button type="button" onClick={removePicked} disabled={deleting}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50">
              <Trash2 size={15} />{deleting ? 'Deleting…' : 'Delete'}
            </button>
            <button type="button" onClick={() => setPicked([])} className="text-sm font-semibold text-gray-700 hover:underline">Clear the choice</button>
          </div>
        )}
        <div className="fi-table-wrap">
          <table className="fi-table">
            <thead><tr>
              <th className="w-10"><input type="checkbox" aria-label="Choose every finished check" className="h-4 w-4 accent-[var(--brand-primary-dark)]"
                checked={picked.length > 0 && picked.length === items.filter((c) => !live(c.status)).length}
                onChange={(e) => setPicked(e.target.checked ? items.filter((c) => !live(c.status)).map((c) => c.id) : [])} /></th>
              <th>Check</th><th>Sent</th><th className="!text-right">Farms</th><th className="!text-right">Area</th><th>Result</th><th className="!text-right">Open</th>
            </tr></thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <td><input type="checkbox" aria-label={`Choose ${c.reference || 'this check'}`} disabled={live(c.status)} className="h-4 w-4 accent-[var(--brand-primary-dark)] disabled:opacity-30"
                    checked={picked.includes(c.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, c.id] : p.filter((x) => x !== c.id)))} /></td>
                  <td><button type="button" onClick={() => go({ check: c.id })} className="text-left font-semibold text-gray-900 hover:text-[var(--brand-primary-dark)] hover:underline">{c.reference || 'Farm check'}</button></td>
                  <td className="whitespace-nowrap text-gray-700">{when(c.created_at)}</td>
                  <td className="fi-num">{(c.plots?.valid || 0).toLocaleString()}</td>
                  <td className="fi-num">{ha(c.area_ha?.valid)}</td>
                  <td>{result(c)}</td>
                  <td className="text-right whitespace-nowrap">
                    {/* Open the check's farms on the page, or its PDF report */}
                    <span className="inline-flex items-center justify-end gap-4">
                      <button type="button" onClick={() => go({ check: c.id })} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary-dark)] hover:underline">Open<ArrowRight size={15} /></button>
                      {c.status === 'done' && <button type="button" onClick={() => setViewing(pdfOf(c))} className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-700 hover:text-[var(--brand-primary-dark)] hover:underline"><FileText size={15} />PDF</button>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>}
      {viewing && <PdfViewer {...viewing} onClose={() => setViewing(null)} />}
    </div>,
  );
}
