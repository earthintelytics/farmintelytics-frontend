/**
 * Farm credit & risk in the platform (owner, 14 Dec 2026). Send a file of farms, follow the checks, and read each farm:
 * its risk with every reason, crop, irrigation, hazards, security, the harvest follow-up and what a visit must confirm.
 * Every check is the same as the API's (backend monitoring/router/farm_risk.py → api_platform/products/farm_risk), so
 * the page offers the same two results: the designed PDF and the JSON.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowLeft, FileJson, FileText, FileUp } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { PageHeader, Card, ErrorNote, EmptyState, PrimaryButton, SecondaryButton, Field, PageLoader } from '../../components/page/PageKit';
import { inputCls } from '../../components/page/useLoader';
import { PdfViewer } from './eudrUploadParts';

const B = '/farm-risk/checks';
const LEVEL = { low: ['Low risk', '#3F8432'], medium: ['Some risk', '#B45309'], high: ['High risk', '#B91C1C'] };
const IRR = { irrigated: 'Irrigated', likely_irrigated: 'Likely irrigated', rainfed: 'Rain-fed', unclear: 'Unclear' };
const FIT = { good: 'Good', possible: 'Possible', poor: 'Poor', needs_ground_check: 'Needs a ground check' };
const HZ = { low: 'Low', medium: 'Some', high: 'High', unknown: 'Not measured', not_checked: 'Not checked' };
const PURPOSES = [['', 'Not said'], ['inputs', 'Inputs'], ['irrigation', 'Irrigation (pump, borehole, drip)'], ['equipment', 'Equipment'], ['land', 'Land'], ['other', 'Other']];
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

function Level({ level }) {
  const [label, color] = LEVEL[level] || ['Not rated', '#6B7280'];
  return <span className="inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color }}><span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />{label}</span>;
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

function FarmsMap({ shapes, onPick }) {
  if (!shapes?.features?.length) return null;
  // Outlined in white on the satellite picture, like a printed map: the risk is in the table, not painted on the land.
  const style = () => ({ color: '#FFFFFF', weight: 2, fillColor: '#FFFFFF', fillOpacity: 0.05 });
  return (
    <div className="h-[28rem] rounded-lg overflow-hidden">
      <MapContainer center={[9, 8]} zoom={6} className="h-full w-full" scrollWheelZoom={false}>
        <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" attribution="Esri, Maxar, Earthstar Geographics" />
        <GeoJSON key={shapes.features.length} data={shapes} style={style}
          onEachFeature={(f, layer) => { layer.bindTooltip(String(f.properties.ref)); layer.on('click', () => onPick(f.properties.ref)); }} />
        <Fit data={shapes} />
      </MapContainer>
    </div>
  );
}

function Rows({ rows }) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-sm">
      {rows.filter(Boolean).map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 border-b border-gray-100 py-1.5"><dt className="text-gray-500">{k}</dt><dd className="text-gray-900 text-right">{v}</dd></div>
      ))}
    </dl>
  );
}

function FarmDetail({ farm, onBack }) {
  const r = farm.risk || {};
  const hz = farm.hazards || {};
  const hv = farm.harvest;
  const crop = farm.crop || {};
  const dist = (v) => (v == null ? 'Not measured' : typeof v === 'string' ? v : v < 1000 ? `${Math.round(v)} m` : `${(v / 1000).toFixed(1)} km`);
  return (
    <Card className="p-6 space-y-6">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary)]"><ArrowLeft size={16} />All farms</button>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="font-display text-2xl font-semibold text-gray-900">{farm.ref}</h3>
        <p className="text-sm"><span className="font-display text-2xl font-semibold text-gray-900">{score(farm)}</span><span className="text-gray-500"> of 100 · </span><Level level={r.level} />
          {score(farm) >= 20 && <span className="block text-gray-600">Visit before a decision</span>}</p>
      </div>
      <div>
        <h4 className="font-semibold text-gray-900 mb-2">Why</h4>
        {r.reasons?.length ? <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
          : <p className="text-sm text-gray-600">No risk was found in the satellite record.</p>}
      </div>
      <Rows rows={[
        ['Area', `${(farm.area_ha || 0).toFixed(2)} ha${farm.parcels > 1 ? `, ${farm.parcels} parcels checked together as one farm` : ''}`],
        ['Crop seen', crop.group_name || 'Not known'],
        farm.declared_crop && ['Crop declared', `${farm.declared_crop}${crop.matches_declared === false ? ' (does not match)' : crop.matches_declared == null ? ' (confirm on the ground)' : ''}`],
        ['Irrigation', IRR[farm.irrigation?.status] || 'Unclear'],
        ['Fit for an irrigation loan', FIT[farm.irrigation_suitability?.class] || 'Not rated'],
        ['Nearest river or lake', dist(farm.water?.nearest_permanent_water_m)],
        ['Flood', HZ[hz.flood?.level] || 'Not measured'], ['Fire', HZ[hz.fire?.level] || 'Not measured'],
        ['Drought', HZ[hz.drought?.level] || 'Not measured'], ['Security, last 12 months', HZ[farm.security?.level] || 'Not checked'],
      ]} />
      {hv && (
        <div>
          <h4 className="font-semibold text-gray-900 mb-2">After the harvest</h4>
          <Rows rows={[
            ['Inputs given', hv.inputs_given_on || 'Not given'], ['Planted', hv.planted || 'Not seen'], ['Harvested', hv.harvested || 'Not seen'],
            hv.expected_kg && ['Could have grown', `${hv.expected_kg.low_kg.toLocaleString()} to ${hv.expected_kg.high_kg.toLocaleString()} kg`],
            hv.owed_kg != null && ['Owed', `${hv.owed_kg.toLocaleString()} kg`], hv.delivered_kg != null && ['Delivered', `${hv.delivered_kg.toLocaleString()} kg`],
          ]} />
          {hv.flags?.length > 0 && <ul className="list-disc pl-5 mt-3 text-sm text-gray-700 space-y-1">{hv.flags.map((f) => <li key={f.code}>{f.message}</li>)}</ul>}
          {hv.note && <p className="mt-2 text-sm text-gray-600">{hv.note}</p>}
        </div>
      )}
      {r.ground_check?.what_to_confirm?.length > 0 && (
        <div>
          <h4 className="font-semibold text-gray-900 mb-2">Confirm on the ground</h4>
          <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1">{r.ground_check.what_to_confirm.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}
    </Card>
  );
}

function CheckView({ id, onBack }) {
  const [chk, setChk] = useState(null);
  const [err, setErr] = useState('');
  const [farm, setFarm] = useState(null);
  const [viewing, setViewing] = useState(null);   // the PDF, read on the page
  const load = useCallback(() => serviceCall(`${B}/${id}`).then(setChk).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!chk || !live(chk.status)) return undefined; const t = setInterval(load, 10000); return () => clearInterval(t); }, [chk, load]);
  if (err) return <ErrorNote message={err} onRetry={load} />;
  if (!chk) return <PageLoader />;
  const farms = chk.results || [];
  const pick = (ref) => setFarm(farms.find((f) => String(f.ref) === String(ref)) || null);
  const json = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(chk, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `farm-risk-${chk.reference || chk.id}.json` }).click();
    URL.revokeObjectURL(url);
  };
  if (farm) return <FarmDetail farm={farm} onBack={() => setFarm(null)} />;
  const s = chk.summary?.by_risk || {};
  return (
    <div className="space-y-5">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary)]"><ArrowLeft size={16} />All checks</button>
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-xl font-semibold text-gray-900">{chk.reference || 'Farm check'}</h3>
            <p className="text-sm text-gray-500 mt-1">{when(chk.created_at)} · {chk.plots?.valid || 0} farms · {(chk.area_ha?.valid || 0).toFixed(1)} ha
              {chk.validation?.merged ? ` · ${chk.validation.merged.parcels} parcels joined into ${chk.validation.merged.farms} whole farm${chk.validation.merged.farms === 1 ? '' : 's'}` : ''}</p>
          </div>
          {chk.status === 'done' && (
            <div className="flex flex-wrap gap-2">
              <PrimaryButton onClick={() => setViewing({ path: `${B}/${chk.id}/report.pdf`, name: `farm-risk-${chk.reference || chk.id}.pdf`, title: `${chk.reference || 'Farm check'}: report`, wait: 'The first time takes a few seconds: the report is drawn with the maps of your farms. After that it opens at once.', })}><FileText size={16} />Report (PDF)</PrimaryButton>
              <SecondaryButton onClick={json}><FileJson size={16} />Data (JSON)</SecondaryButton>
            </div>
          )}
        </div>
        {live(chk.status) && <p className="mt-4 text-sm text-gray-600">The farms are being read from satellite. This page updates by itself; most checks take a few minutes.</p>}
        {chk.status === 'failed' && <p className="mt-4 text-sm text-red-700">{chk.error?.message || 'The check could not be done.'} Nothing was charged.</p>}
        {chk.status === 'done' && (
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[['Low risk', s.low || 0], ['Some risk', s.medium || 0], ['High risk', s.high || 0], ['To visit (score 20 or more)', farms.filter((f) => score(f) >= 20).length]].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-[var(--band-green-soft)] px-4 py-3"><p className="text-xs text-gray-500">{k}</p><p className="font-display text-2xl font-semibold text-gray-900">{v}</p></div>
            ))}
          </div>
        )}
      </Card>
      {chk.status === 'done' && <FarmsMap shapes={chk.shapes} onPick={pick} />}
      {chk.status === 'done' && (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-gray-500 border-b border-gray-100">
              <th className="px-4 py-3 font-medium">Farm</th><th className="px-4 py-3 font-medium">Area</th><th className="px-4 py-3 font-medium">Crop seen</th>
              <th className="px-4 py-3 font-medium">Irrigation</th><th className="px-4 py-3 font-medium text-right">Score</th><th className="px-4 py-3 font-medium">Risk</th><th className="px-4 py-3 font-medium">Main reason</th><th />
            </tr></thead>
            <tbody>
              {[...farms].sort((a, b) => score(b) - score(a)).map((f) => (
                <tr key={f.ref} className="border-b border-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{f.ref}</td><td className="px-4 py-3">{(f.area_ha || 0).toFixed(2)} ha</td>
                  <td className="px-4 py-3">{f.crop?.group_name || ''}</td><td className="px-4 py-3">{IRR[f.irrigation?.status] || ''}</td>
                  <td className="px-4 py-3 text-right font-display font-semibold tabular-nums">{score(f)}</td><td className="px-4 py-3"><Level level={f.risk?.level} /></td><td className="px-4 py-3 text-gray-600">{f.risk?.reasons?.[0] || 'None'}</td>
                  <td className="px-4 py-3 text-right"><button type="button" onClick={() => setFarm(f)} className="text-sm font-semibold text-[var(--brand-primary)]">Details</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {viewing && <PdfViewer {...viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}

function NewCheck({ onSent }) {
  const [file, setFile] = useState(null);
  const [v, setV] = useState({ reference: '', crop: '', purpose: '', farm_by: '', inputs_given_on: '', yield_low_t_ha: '', yield_high_t_ha: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const send = async () => {
    if (!file) return setErr('Choose a file of your farms first.');
    setBusy(true); setErr('');
    const form = new FormData();
    form.append('file', file);
    Object.entries(v).forEach(([k, x]) => { if (x !== '') form.append(k, x); });
    try { const chk = await serviceCall(B, { method: 'POST', form }); onSent(chk.id); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Card className="p-6 space-y-5">
      <h3 className="font-display text-lg font-semibold text-gray-900">Check farms</h3>
      {err && <ErrorNote message={err} />}
      <Field label="Your farms" hint="A map file (GeoJSON, KML, zipped shapefile) or a sheet (CSV, Excel) with each farm's boundary or position. Columns crop, purpose, owed_kg and delivered_kg are read per farm.">
        <input type="file" accept=".geojson,.json,.kml,.zip,.csv,.xlsx" onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-800" />
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Field label="Name of this check" hint="For example the loan batch."><input className={inputCls} value={v.reference} onChange={set('reference')} /></Field>
        <Field label="Crop the farmers grow" hint="For example tomato, rice, maize."><input className={inputCls} value={v.crop} onChange={set('crop')} /></Field>
        <Field label="What the money is for">
          <select className={inputCls} value={v.purpose} onChange={set('purpose')}>{PURPOSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </Field>
      </div>
      <Field label="Column that names the farm (optional)" hint="A farm is checked as a whole. Polygons that share a farm name or ID are joined into one farm, whatever its blocks or plots. We look for farm, farm_id, farmer, owner; type your own column here if it is called something else.">
        <input className={inputCls} value={v.farm_by} onChange={set('farm_by')} placeholder="For example farm_id" />
      </Field>
      <details className="rounded-lg bg-gray-50 px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-gray-800">Inputs repaid in produce (harvest follow-up)</summary>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
          <Field label="Inputs given on"><input type="date" className={inputCls} value={v.inputs_given_on} onChange={set('inputs_given_on')} /></Field>
          <Field label="Lowest expected yield (t/ha)"><input type="number" step="0.1" min="0" className={inputCls} value={v.yield_low_t_ha} onChange={set('yield_low_t_ha')} /></Field>
          <Field label="Highest expected yield (t/ha)"><input type="number" step="0.1" min="0" className={inputCls} value={v.yield_high_t_ha} onChange={set('yield_high_t_ha')} /></Field>
        </div>
      </details>
      <PrimaryButton onClick={send} disabled={busy}><FileUp size={16} />{busy ? 'Sending…' : 'Check the farms'}</PrimaryButton>
      <p className="text-xs text-gray-500">Charged per hectare from your wallet when the check finishes; farms the satellite could not see are free.</p>
    </Card>
  );
}

export default function FarmRiskPage() {
  const [items, setItems] = useState(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState(null);   // the PDF, read on the page
  const load = useCallback(() => serviceCall(B).then((d) => setItems(d.items || [])).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const anyLive = useMemo(() => (items || []).some((c) => live(c.status)), [items]);
  useEffect(() => { if (!anyLive) return undefined; const t = setInterval(load, 15000); return () => clearInterval(t); }, [anyLive, load]);

  if (open) return <div className="p-6 max-w-6xl mx-auto"><CheckView id={open} onBack={() => { setOpen(null); load(); }} /></div>;
  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <PageHeader title="Farm checks" text="Each farm behind a loan or grant: real and farmed, crop, irrigation, flood, fire, drought and security, the harvest follow-up, and what a visit must confirm."
        actions={!adding && <PrimaryButton onClick={() => setAdding(true)}><FileUp size={16} />Check farms</PrimaryButton>} />
      {adding && <NewCheck onSent={(id) => { setAdding(false); setOpen(id); }} />}
      {err && <ErrorNote message={err} onRetry={load} />}
      {!err && items === null && <PageLoader />}
      {items && items.length === 0 && !adding && (
        <EmptyState title="No farm checks yet" text="Send a file of farms to see each one's risk, with a PDF report and the data." action={<PrimaryButton onClick={() => setAdding(true)}>Check farms</PrimaryButton>} />
      )}
      {items && items.length > 0 && (
        <Card className="divide-y divide-gray-100">
          {items.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div>
                <p className="font-semibold text-gray-900">{c.reference || 'Farm check'}</p>
                <p className="text-sm text-gray-500">{when(c.created_at)} · {c.plots?.valid || 0} farms · {live(c.status) ? 'Being checked' : c.status === 'failed' ? 'Could not be done' : `${c.summary?.by_risk?.high || 0} high, ${c.summary?.by_risk?.medium || 0} some risk`}</p>
              </div>
              <div className="flex gap-2">
                {c.status === 'done' && <SecondaryButton onClick={() => setViewing({ path: `${B}/${c.id}/report.pdf`, name: `farm-risk-${c.reference || c.id}.pdf`, title: `${c.reference || 'Farm check'}: report`, wait: 'The first time takes a few seconds: the report is drawn with the maps of your farms. After that it opens at once.', })}><FileText size={15} />PDF</SecondaryButton>}
                <SecondaryButton onClick={() => setOpen(c.id)}>Details</SecondaryButton>
              </div>
            </div>
          ))}
        </Card>
      )}
      {viewing && <PdfViewer {...viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
