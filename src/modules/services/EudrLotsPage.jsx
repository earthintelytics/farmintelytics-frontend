/**
 * "Lots and shipments" (EUDR pages): record a harvest, collection or shipment with the plots it came from, see whether
 * it is ready for a due diligence statement, and download its package (EU GeoJSON of the plots that can go, a plot
 * table with the reviews, and the lot record with what EUDR Article 9 asks an operator to keep).
 * Backend: monitoring/router/eudr_lots.py.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Download, Plus, Search, X, AlertTriangle } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import InfoTip from './InfoTip';
import { API_BASE } from '../../services/apiBase';
import { useLoader, inputCls } from '../../components/page/useLoader';
import { PageHeader, Card, ErrorNote, EmptyState, PrimaryButton, SecondaryButton, Field } from '../../components/page/PageKit';

const COMMODITIES = [['cocoa', 'Cocoa'], ['oil_palm', 'Oil palm'], ['coffee', 'Coffee'], ['rubber', 'Rubber'], ['soya', 'Soya'], ['wood', 'Wood'], ['cattle', 'Cattle']];
const SAT = { pass: 'Passed', review: 'Needs review', fail: 'Deforestation found', not_checked: 'Not checked' };
const ICON = { ok: <Check size={15} className="text-[var(--brand-primary)]" />, warn: <AlertTriangle size={15} className="text-amber-600" />, fail: <X size={15} className="text-red-600" /> };
const EMPTY = { reference: '', commodity: 'cocoa', hs_code: '1801', description: '', net_mass_kg: '', production_start: '', production_end: '', supplier_name: '', supplier_address: '', buyer_name: '', buyer_address: '', notes: '', plots: [] };
const day = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

async function download(lot) {
  const r = await fetch(`${API_BASE}/eudr/lots/${lot.id}/package`, { headers: { Authorization: `Bearer ${localStorage.getItem('fi_token') || ''}` } });
  if (!r.ok) throw new Error('The package could not be made.');
  const url = URL.createObjectURL(await r.blob());
  const a = document.createElement('a');
  a.href = url; a.download = `${lot.reference}-eudr-package.zip`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function PlotPicker({ chosen, onChange }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => serviceCall(`/eudr/lots/plots?search=${encodeURIComponent(q)}`).then((r) => { if (live) setItems(r.items || []); }).catch(() => {}), 250);
    return () => { live = false; clearTimeout(t); };
  }, [q]);
  const key = (p) => `${p.subject}:${p.subject_id}`;
  const picked = new Set(chosen.map(key));
  const toggle = (p) => onChange(picked.has(key(p)) ? chosen.filter((c) => key(c) !== key(p)) : [...chosen, { subject: p.subject, subject_id: p.subject_id }]);
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input className={`${inputCls} pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search plots, members or estates" />
      </div>
      <div className="fi-table-wrap max-h-72 overflow-y-auto">
        <table className="fi-table">
          <thead><tr><th className="w-10" /><th>Plot</th><th>Check</th><th className="!text-right">Area</th></tr></thead>
          <tbody>
            {items.length === 0 ? <tr><td colSpan={4} className="text-center text-gray-500 !py-6">No plots found.</td></tr> : items.map((p) => (
              <tr key={key(p)} onClick={() => toggle(p)} className="cursor-pointer">
                <td className="!align-middle"><input type="checkbox" readOnly checked={picked.has(key(p))} aria-label={`Include ${p.label}`} className="accent-[var(--brand-primary)]" /></td>
                <td><div className="font-semibold text-gray-900">{p.label}</div><div className="text-xs text-gray-500">{p.subject === 'parcel' ? 'Member parcel' : 'Estate plot'}{p.group ? ` · ${p.group}` : ''}</div></td>
                <td className={p.status === 'pass' ? 'text-gray-700' : 'text-amber-800'}>{SAT[p.status] || p.status}</td>
                <td className="fi-num">{p.area_ha != null ? `${Number(p.area_ha).toFixed(2)} ha` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">{chosen.length} plot{chosen.length === 1 ? '' : 's'} chosen. Plots flagged by the check can go only after they are cleared on the ground.</p>
    </div>
  );
}

function LotForm({ lot, hsHints, onSaved, onCancel }) {
  const [f, setF] = useState(() => (lot ? { ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, lot[k] ?? EMPTY[k]])), plots: (lot.plots || []).map(({ subject, subject_id }) => ({ subject, subject_id })) } : EMPTY));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async () => {
    setBusy(true); setErr('');
    const body = { ...f, net_mass_kg: f.net_mass_kg === '' ? null : Number(f.net_mass_kg), production_start: f.production_start || null, production_end: f.production_end || null };
    try { onSaved(await serviceCall(lot ? `/eudr/lots/${lot.id}` : '/eudr/lots', { method: lot ? 'PUT' : 'POST', body })); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Card className="p-6 space-y-6">
      <h3 className="font-display text-xl font-semibold text-gray-900">{lot ? `Edit ${lot.reference}` : 'New lot'}</h3>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Reference" required hint="Your batch, contract or shipment number"><input className={inputCls} value={f.reference} onChange={set('reference')} /></Field>
        <Field label="Commodity" required><select className={inputCls} value={f.commodity} onChange={(e) => setF((x) => ({ ...x, commodity: e.target.value, hs_code: (hsHints[e.target.value] || [''])[0] }))}>{COMMODITIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="HS code" hint={`Usual for ${f.commodity.replace('_', ' ')}: ${(hsHints[f.commodity] || []).join(', ')}`}><input className={inputCls} value={f.hs_code} onChange={set('hs_code')} list="hs-hints" /><datalist id="hs-hints">{(hsHints[f.commodity] || []).map((h) => <option key={h} value={h} />)}</datalist></Field>
        <Field label="Net mass (kg)" required hint={f.commodity === 'oil_palm' ? 'Fresh fruit bunches as weighed' : 'As weighed into the lot'}><input className={inputCls} inputMode="decimal" value={f.net_mass_kg} onChange={set('net_mass_kg')} /></Field>
        <Field label="Produced from" required><input type="date" className={inputCls} value={f.production_start || ''} onChange={set('production_start')} /></Field>
        <Field label="Produced until" required><input type="date" className={inputCls} value={f.production_end || ''} onChange={set('production_end')} /></Field>
        <Field label="Description" hint="e.g. Dried cocoa beans, main crop"><input className={inputCls} value={f.description} onChange={set('description')} /></Field>
        <Field label="Supplier"><input className={inputCls} value={f.supplier_name} onChange={set('supplier_name')} placeholder="Name" /></Field>
        <Field label="Supplier address"><input className={inputCls} value={f.supplier_address} onChange={set('supplier_address')} /></Field>
        <Field label="Buyer"><input className={inputCls} value={f.buyer_name} onChange={set('buyer_name')} placeholder="Name" /></Field>
        <Field label="Buyer address"><input className={inputCls} value={f.buyer_address} onChange={set('buyer_address')} /></Field>
        <Field label="Notes"><input className={inputCls} value={f.notes} onChange={set('notes')} /></Field>
      </section>
      <section>
        <h4 className="text-sm font-semibold text-gray-900 mb-2">Plots the produce came from</h4>
        <PlotPicker chosen={f.plots} onChange={(plots) => setF((x) => ({ ...x, plots }))} />
      </section>
      {err && <p className="text-sm text-red-700">{err}</p>}
      <div className="flex gap-3">
        <PrimaryButton type="button" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save the lot'}</PrimaryButton>
        <SecondaryButton type="button" onClick={onCancel}>Cancel</SecondaryButton>
      </div>
    </Card>
  );
}

/** The due diligence statement draft (EU DDS V4 fields): what stops it being filed, and the draft to download. Never submitted by us. */
function DdsDraft({ lot }) {
  const [activity, setActivity] = useState('EXPORT');
  const [out, setOut] = useState(null);
  const [err, setErr] = useState('');
  const make = async () => {
    setErr('');
    try { setOut(await serviceCall(`/eudr/lots/${lot.id}/dds-draft?activity=${activity}`)); } catch (e) { setErr(e.message); }
  };
  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `${lot.reference}-dds-draft.json` }).click();
    URL.revokeObjectURL(url);
  };
  return (
    <Card className="p-5 space-y-3">
      <p className="text-sm font-semibold text-gray-900">Due diligence statement draft <InfoTip section="dds" text="Your lot in the EU system's DDS fields, checked against the Commission's rules. You file it in the EU system with your EORI; we never submit it." /></p>
      <p className="text-sm text-gray-600">The lot in the fields of the EU Information System (DDS V4), checked against its rules. You file the statement in the EU system and stay responsible for it; this draft and the due diligence reports of the plots are the evidence behind it. FarmIntelytics does not submit it.</p>
      <div className="flex flex-wrap items-center gap-3">
        <select value={activity} onChange={(e) => { setActivity(e.target.value); setOut(null); }} className="rounded-xl border border-gray-200 px-3 py-2 text-sm">
          <option value="EXPORT">Export</option><option value="IMPORT">Import</option><option value="DOMESTIC">Domestic</option>
        </select>
        <SecondaryButton type="button" onClick={make}>Make the draft</SecondaryButton>
        {out && <SecondaryButton type="button" onClick={save}><Download size={15} />Download (JSON)</SecondaryButton>}
      </div>
      {err && <ErrorNote message={err} />}
      {out && (
        <div className="space-y-2">
          <p className={`text-sm font-semibold ${out.can_be_filed ? 'text-[var(--brand-primary-dark)]' : 'text-red-700'}`}>{out.can_be_filed ? `Can be filed: ${out.plots_in_geojson} plots, ${(out.geojson_bytes / 1024).toFixed(0)} KB of geolocation.` : 'Not yet: fix these first.'}</p>
          {out.issues.length > 0 && <ul className="space-y-1 text-sm">{out.issues.map((i, n) => <li key={n} className={i.severity === 'error' ? 'text-red-700' : 'text-amber-800'}><span className="font-mono text-xs">{i.field}</span> {i.message}</li>)}</ul>}
        </div>
      )}
    </Card>
  );
}

function LotDetail({ id, onBack, onEdit }) {
  const load = useCallback(() => serviceCall(`/eudr/lots/${id}`), [id]);
  const { state, data, error, reload } = useLoader(load);
  const [err, setErr] = useState('');
  if (state === 'loading') return <p className="text-sm text-gray-500">Loading…</p>;
  if (state === 'error') return <ErrorNote message={error} onRetry={reload} />;
  const lot = data;
  return (
    <div className="space-y-6">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline"><ArrowLeft size={15} />All lots</button>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className="font-display text-2xl font-semibold text-gray-900">{lot.reference}</h3>
          <p className={`mt-1 text-sm font-semibold ${lot.ready ? 'text-[var(--brand-primary-dark)]' : 'text-red-700'}`}>{lot.ready ? 'Ready for a due diligence statement' : 'Not ready yet'}</p>
        </div>
        <div className="flex gap-3">
          <SecondaryButton type="button" onClick={() => onEdit(lot)}>Edit</SecondaryButton>
          <PrimaryButton type="button" disabled={!lot.ready} title={lot.ready ? '' : 'Fix what is marked in red first'} onClick={() => download(lot).catch((e) => setErr(e.message))}><Download size={15} />Download the package</PrimaryButton>
        </div>
      </div>
      {err && <ErrorNote message={err} />}
      <DdsDraft lot={lot} />
      <Card className="p-5">
        <ul className="divide-y divide-gray-100">
          {lot.checks.map((c) => (
            <li key={c.id} className="py-2.5 flex gap-3 text-sm"><span className="mt-0.5 shrink-0">{ICON[c.state]}</span><span><span className="font-semibold text-gray-900">{c.label}.</span> <span className="text-gray-600">{c.detail}</span></span></li>
          ))}
        </ul>
      </Card>
      <div className="fi-table-wrap">
        <table className="fi-table min-w-[640px]">
          <thead><tr><th>Plot</th><th>Check</th><th>Can go</th><th>Country</th><th className="!text-right">Area</th></tr></thead>
          <tbody>
            {lot.plots.map((p) => (
              <tr key={`${p.subject}:${p.subject_id}`}>
                <td><div className="font-semibold text-gray-900">{p.label}</div><div className="text-xs text-gray-500">{p.subject === 'parcel' ? 'Member parcel' : 'Estate plot'} · checked {day(p.checked_at)}</div></td>
                <td className="text-gray-700">{SAT[p.status] || p.status}{p.decision === 'cleared' ? ', cleared on the ground' : ''}</td>
                <td className={p.outcome === 'ok' ? 'font-semibold text-[var(--brand-primary-dark)]' : 'font-semibold text-red-700'}>{p.outcome_words}</td>
                <td className="text-gray-700">{p.country || '—'}{p.country_risk ? <span className="text-gray-500"> · {p.country_risk}</span> : ''}</td>
                <td className="fi-num">{p.area_ha != null ? `${Number(p.area_ha).toFixed(2)} ha` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function EudrLotsPage() {
  const [mode, setMode] = useState({ view: 'list' });
  const load = useCallback(() => serviceCall('/eudr/lots'), []);
  const { state, data, error, reload } = useLoader(load);
  const hsHints = useMemo(() => data?.hs_hints || {}, [data]);
  const lots = data?.items || [];

  const saved = (lot) => { reload(); setMode({ view: 'detail', id: lot.id }); };
  return (
    <div className="space-y-6">
      <PageHeader title="Lots and shipments"
        text="Each harvest, collection or shipment with the plots it came from. A lot is ready when every plot passed the check or was cleared on the ground, the quantity and dates are recorded, and the quantity fits what the plots can grow. Its package goes with your due diligence statement and is kept for 5 years."
        actions={mode.view === 'list' && <PrimaryButton type="button" onClick={() => setMode({ view: 'form' })}><Plus size={15} />New lot</PrimaryButton>} />
      {mode.view === 'form' && <LotForm lot={mode.lot} hsHints={hsHints} onSaved={saved} onCancel={() => setMode(mode.lot ? { view: 'detail', id: mode.lot.id } : { view: 'list' })} />}
      {mode.view === 'detail' && <LotDetail key={mode.id} id={mode.id} onBack={() => { reload(); setMode({ view: 'list' }); }} onEdit={(lot) => setMode({ view: 'form', lot })} />}
      {mode.view === 'list' && (
        <>
          {state === 'error' && <ErrorNote message={error} onRetry={reload} />}
          {state === 'loading' && <p className="text-sm text-gray-500">Loading…</p>}
          {state === 'ready' && lots.length === 0 && <EmptyState title="No lots yet" text="Record a lot to link its produce to the plots it came from." />}
          {lots.length > 0 && (
            <div className="fi-table-wrap">
              <table className="fi-table min-w-[720px]">
                <thead><tr><th>Lot</th><th>Commodity</th><th className="!text-right">Net mass</th><th className="!text-right">Plots</th><th>Production</th><th>Status</th></tr></thead>
                <tbody>
                  {lots.map((l) => (
                    <tr key={l.id} onClick={() => setMode({ view: 'detail', id: l.id })} className="cursor-pointer">
                      <td className="font-semibold text-gray-900">{l.reference}</td>
                      <td className="text-gray-700">{COMMODITIES.find(([v]) => v === l.commodity)?.[1] || l.commodity}{l.hs_code ? <span className="text-gray-500"> · {l.hs_code}</span> : ''}</td>
                      <td className="fi-num">{l.net_mass_kg != null ? `${Number(l.net_mass_kg).toLocaleString()} kg` : '—'}</td>
                      <td className="fi-num">{l.plot_count}</td>
                      <td className="text-gray-600 whitespace-nowrap">{day(l.production_start)} – {day(l.production_end)}</td>
                      <td className={l.ready ? 'font-semibold text-[var(--brand-primary-dark)]' : 'font-semibold text-red-700'}>{l.ready ? 'Ready' : 'Not ready'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
