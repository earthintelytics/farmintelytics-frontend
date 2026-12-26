/**
 * EUDR checks (owner, 6 Dec 2026): work arrives as a batch of files, from one record to tens of thousands, so the page
 * is built around batches. Backend: monitoring/router/eudr_batches.py.
 * - Home: every batch (and older single uploads) with where it stands.
 * - New batch, step by step: add files, check locations, choose the checks, the legality form; then it runs.
 * - A batch: Farms (paged, filtered; a farm's form and report in a side panel), Files, Ground check.
 * The same layout whatever the size: everything is paged and worked out on the server.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Check, ClipboardCheck, Download, ListChecks, FileJson, FileSpreadsheet, FileText, FileUp, Map as MapIcon, Plus, Search, Send, Trash2, UserPlus, X, ArrowRight } from 'lucide-react';
import JourneyRail from '../../components/page/JourneyRail';
import MenuButton from '../../components/page/MenuButton';
import { paths } from '../../routes/paths';
import { FromUpload } from '../smallholder/pages/EudrPassportPage';
import PlotsMap, { YearStrip } from './PlotsMap';
import { serviceCall } from '../../services/serviceClient';
import { useConfirm } from '../../components/ConfirmProvider';
import { PageHeader, Card, ConfirmPay, DoneNote, ErrorNote, EmptyState, PrimaryButton, SecondaryButton, Field, PageLoader } from '../../components/page/PageKit';
import { inputCls, inlineInputCls } from '../../components/page/useLoader';
import { parseCsv, suggestMapping } from '../data/tabular';
import { fetchLegalityForm } from '../../services/formsApi';
import LongForm from '../forms/LongForm';
import StepForm from '../forms/StepForm';
import { typeInfo } from '../forms/fieldTypes';
import { changedOnly, issuesText, withFiles } from './legalityFormSend';
import { LEGAL, word, satWord, naira, num } from './eudrWords';
import { FarmersTab, Pager, PdfViewer, ReportIcons, TracesPanel } from './eudrUploadParts';
import { B, download, live, slug } from './eudrUpload';

/** A file's text as the server reads it: UTF-8 (with or without the Excel mark), else Windows' ANSI (an Excel "CSV"). */
function decodeText(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, ''); }
  catch { return new TextDecoder('windows-1252').decode(buf); }
}
import { Detail as GroundDetail } from './EudrReviewPage';
import ScreeningReport from './ScreeningReport';
import InfoTip from './InfoTip';

const CROPS = [['', 'Use the crops in my files'], ['cocoa', 'Cocoa'], ['oil_palm', 'Oil palm'], ['coffee', 'Coffee'], ['rubber', 'Rubber'], ['soya', 'Soya'], ['wood', 'Wood'], ['cattle', 'Cattle']];
const COLUMNS = [
  { name: 'ref', label: 'Plot reference', aliases: ['id', 'plot', 'plot id', 'farm id', 'code'] },
  { name: 'latitude', label: 'Latitude', required: true, aliases: ['lat', 'y', 'gps latitude'] },
  { name: 'longitude', label: 'Longitude', required: true, aliases: ['lon', 'lng', 'long', 'x', 'gps longitude'] },
  { name: 'area_ha', label: 'Area (ha)', aliases: ['area', 'hectares', 'ha', 'size'] },
  { name: 'commodity', label: 'Crop', aliases: ['crop', 'product', 'eudr_commodity'] },
  { name: 'producer_name', label: 'Farmer name', aliases: ['farmer', 'name', 'producer'] },
  { name: 'producer_country', label: 'Country code', aliases: ['country'] },
];
const CSV_TEMPLATE = 'ref,latitude,longitude,area_ha,commodity,producer_name,producer_country\nfarm-001,7.881234,8.331234,1.5,cocoa,Ada Obi,NG\n';
const GEOJSON_POINT_TEMPLATE = JSON.stringify({
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { ref: 'farm-001', commodity: 'cocoa', Area: 1.5, ProducerName: 'Ada Obi', ProducerCountry: 'NG', ProductionPlace: 'Ondo State' },
      geometry: { type: 'Point', coordinates: [8.331234, 7.881234] },
    },
  ],
}, null, 2);
const GEOJSON_POLYGON_TEMPLATE = JSON.stringify({
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { ref: 'estate-001', commodity: 'cocoa', ProducerName: 'Ada Obi', ProducerCountry: 'NG', ProductionPlace: 'Ondo State' },
      geometry: {
        type: 'Polygon',
        coordinates: [[[5.250000, 6.250000], [5.252500, 6.250000], [5.252500, 6.252500], [5.250000, 6.252500], [5.250000, 6.250000]]],
      },
    },
  ],
}, null, 2);
const saveBlob = (name, text, type) => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
};


// ── Shared pieces ─────────────────────────────────────────────────────────────────────────────────────────────

function Progress({ b }) {
  const p = b.progress || {};
  const items = [
    // Every plot sent, not only those that passed (owner, 18 Dec 2026).
    ['Plots', b.status === 'draft' ? '—' : b.status === 'checking' ? 'checking…'
      : b.plots?.with_errors ? `${num(b.plots.all)}: ${num(b.plots.checked)} checked, ${num(b.plots.with_errors)} with errors` : `${num(b.plots?.all ?? p.farms)}`],
    ...(b.options?.deforestation ? [['Deforestation', p.parts ? `${p.parts_done} of ${p.parts} part${p.parts === 1 ? '' : 's'}${p.parts_failed ? `, ${p.parts_failed} failed` : ''}` : '—']] : []),
    ...(b.options?.legality && b.options.legality !== 'none' ? [['Legality', `${num(p.legality_answered)} of ${num(p.legality)} answered`], ['Signed', num(p.signed)]] : []),
  ];
  return (
    <p className="text-sm text-gray-700 flex flex-wrap gap-x-5 gap-y-1">
      {items.map(([k, v]) => <span key={k}><span className="text-gray-500">{k}</span> <span className="font-semibold text-gray-900">{v}</span></span>)}
    </p>
  );
}



// An explanation in a person's own words turned into suggested coded answers (legality_ai.py, owner 11 Dec 2026).
const explainLegality = (section, text, answers) => serviceCall('/eudr/legality/explain', { method: 'POST', quiet: true,
  body: { section, text, answers: Object.fromEntries(Object.entries(answers || {}).filter(([, v]) => typeof v === 'string')) } });

const legalFields = async () => {
  const f = await fetchLegalityForm();
  return (f.fields || []).filter((x) => !typeInfo(x.type).geo);   // the farms are already mapped
};

// ── Home ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** What is on offer and how it works, before anything is uploaded (owner's colleague, 16 Dec 2026): two checks that can be
 *  chosen alone or together, and what a person does in each. */
// How an upload goes, in one line of five stops (owner, 23 Dec 2026: fewer words, the flow shown, not two boxes of
// text). The words stay short; the Help and FAQ page has the detail.
const HOW = [
  { label: 'Add files', text: 'CSV or GeoJSON, one file or many.' },
  { label: 'Locations', text: 'Checked by the EU rules, free.' },
  { label: 'Forest', text: 'The 2020 forest map, loss since 2021 and protected areas.' },
  { label: 'Legality', text: 'If you choose it: answered once per farmer or estate, signed by your auditor.' },
  { label: 'Reports and EU file', text: 'A report per farmer or estate, the Excel workbook and the EU file.' },
];
function WhatYouCanDo() {
  return <JourneyRail steps={HOW.map((h) => ({ ...h, state: 'info' }))} label="How an upload goes" />;
}

// Where an upload stands, as a short bar of its steps (files, locations, forest, legality when chosen) and one line.
function UploadProgress({ r }) {
  if (r.kind !== 'batch') return <span className="text-gray-700">{r.status === 'done' ? 'Done' : r.status}</span>;
  const p = r.progress || {};
  const defo = r.options?.deforestation !== false;
  const legal = (r.options?.legality || 'none') !== 'none';
  const located = ['checked', 'running', 'waiting_funds', 'done'].includes(r.status);
  const steps = [
    ['Files', r.status !== 'draft'],
    ['Locations', located],
    ...(defo ? [['Forest', !!p.parts && p.parts_done >= p.parts]] : []),
    ...(legal ? [['Legality', !!p.legality && p.legality_answered >= p.legality]] : []),
  ];
  const detail = [defo && p.parts ? `forest ${p.parts_done}/${p.parts}` : '', legal && p.parts ? `legality ${num(p.legality_answered)}/${num(p.legality)}` : ''].filter(Boolean).join(' · ');
  return (
    <span className="flex min-w-[150px] flex-col gap-1">
      <span className="flex gap-1" aria-hidden="true">
        {steps.map(([k, done]) => <span key={k} title={k} className={`h-1.5 w-7 rounded-sm ${done ? 'bg-[var(--brand-primary)]' : 'bg-gray-200'}`} />)}
      </span>
      <span className="text-gray-700">{r.status_word}{detail && <span className="text-gray-500"> · {detail}</span>}</span>
    </span>
  );
}

function Home({ onOpen, forMembers = false }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();
  const load = useCallback(() => serviceCall(B, { quiet: true }).then((r) => setRows(r.data || [])).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!(rows || []).some((r) => live(r.status) || ['queued', 'running'].includes(r.status))) return undefined;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [rows, load]);
  const create = async () => {
    setBusy(true);
    try { const b = await serviceCall(B, { method: 'POST', body: { name: '' }, quiet: true }); onOpen({ kind: 'batch', id: b.id }); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const del = (r) => serviceCall(r.kind === 'batch' ? `${B}/${r.id}` : `/eudr/screen/${r.id}`, { method: 'DELETE', quiet: true });
  const remove = async (r) => {
    if (!(await confirm(`Delete "${r.name || 'this upload'}" with its files and results? Signed legality is kept for 5 years.`, { typed: true, action: 'Delete' }))) return;
    try { await del(r); load(); } catch (e) { setErr(e.message); }
  };
  // Several at once (owner, 8 Dec 2026): one typed confirmation; those still being checked are kept and named.
  const [picked, setPicked] = useState(() => new Set());
  const [deleting, setDeleting] = useState(false);
  const keyOf = (r) => `${r.kind}:${r.id}`;
  const toggle = (r) => setPicked((p) => { const n = new Set(p); if (n.has(keyOf(r))) n.delete(keyOf(r)); else n.add(keyOf(r)); return n; });
  const removeMany = async () => {
    const chosen = (rows || []).filter((r) => picked.has(keyOf(r)));
    if (!chosen.length) return;
    if (!(await confirm(`Delete ${chosen.length} upload${chosen.length === 1 ? '' : 's'} with their files and results? Signed legality is kept for 5 years. This cannot be undone.`, { typed: true, action: 'Delete' }))) return;
    setDeleting(true); setErr('');
    const kept = [];
    for (const r of chosen) {
      try { await del(r); } catch (e) { kept.push(`${r.name || 'Upload'}: ${e.message}`); }
    }
    setPicked(new Set()); setDeleting(false); load();
    if (kept.length) setErr(`Not deleted: ${kept.join('; ')}`);
  };
  return (
    <div className="p-4 sm:p-10 space-y-6">
      <PageHeader title={forMembers ? 'EUDR checks (files)' : 'EUDR checks'}
        text={forMembers
          ? 'Check your members’ plots from a file: CSV or GeoJSON, one file or many. Open a finished upload and choose Add to members to keep its farmers and results in your register and passport.'
          : 'Upload your farms: one file or many, CSV or GeoJSON, from one farm to tens of thousands. We check the locations, then deforestation and legality, and each farm gets a verdict and a report.'}
        actions={<PrimaryButton onClick={create} disabled={busy}><Plus size={15} />{busy ? 'Starting…' : 'New upload'}</PrimaryButton>} />
      {err && <ErrorNote message={err} />}
      <WhatYouCanDo />
      {!rows ? <PageLoader /> : rows.length === 0 ? (
        <EmptyState title="No upload yet" text="Start an upload, add your files, and follow the steps." action={<PrimaryButton onClick={create} disabled={busy}><Plus size={15} />{busy ? 'Starting…' : 'New upload'}</PrimaryButton>} />
      ) : (
        <div className="space-y-2">
          {picked.size > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-red-50 px-4 py-2.5 text-sm">
              <span className="font-semibold text-red-900">{picked.size} selected</span>
              <button type="button" onClick={removeMany} disabled={deleting} className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 font-semibold text-white disabled:opacity-50"><Trash2 size={14} />{deleting ? 'Deleting…' : `Delete ${picked.size}`}</button>
              <button type="button" onClick={() => setPicked(new Set())} className="font-semibold text-gray-700">Clear</button>
            </div>
          )}
        <div className="fi-table-wrap">
          <table className="fi-table">
            <thead><tr><th className="w-8"><input type="checkbox" aria-label="Select every upload" className="h-4 w-4 accent-green-700"
              checked={rows.length > 0 && picked.size === rows.length} onChange={(e) => setPicked(e.target.checked ? new Set(rows.map(keyOf)) : new Set())} /></th>
              <th>Upload</th><th className="!text-right">Files</th><th className="!text-right">Plots</th><th>Where it stands</th><th>Started</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.kind}:${r.id}`} className={`cursor-pointer ${picked.has(keyOf(r)) ? '!bg-gray-100' : ''}`} onClick={() => onOpen({ kind: r.kind, id: r.id })}>
                  <td onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${r.name || 'upload'}`} className="h-4 w-4 accent-green-700" checked={picked.has(keyOf(r))} onChange={() => toggle(r)} /></td>
                  <td className="font-semibold text-gray-900">{r.name || <span className="font-normal italic text-gray-500">No name</span>}{r.kind === 'upload' && <span className="ml-2 text-xs font-normal text-gray-500">single upload</span>}</td>
                  <td className="fi-num">{r.kind === 'batch' ? r.files : 1}</td>
                  <td className="fi-num">{num(r.kind === 'batch' ? (r.plots?.all ?? r.progress?.farms) : r.plots)}</td>
                  <td><UploadProgress r={r} /></td>
                  <td className="text-gray-600 whitespace-nowrap">{new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="text-right whitespace-nowrap">
                    <span className="inline-flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-sm font-semibold text-[var(--brand-primary-dark)] hover:bg-gray-100">Open<ArrowRight size={15} /></span>
                      <button type="button" onClick={(e) => { e.stopPropagation(); remove(r); }} aria-label="Delete" className="text-gray-400 hover:text-red-700"><Trash2 size={15} /></button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>
      )}
    </div>
  );
}

// ── New batch, step by step ───────────────────────────────────────────────────────────────────────────────────

const STEPS = ['Add files', 'Check locations', 'Choose checks', 'Legality form'];
const STEP_TEXT = ['CSV or GeoJSON, one file or many', 'The EU rules, free', 'Deforestation and legality', 'Once for many farms'];

/** The four steps: numbers joined by a line, what each is for, ticks when done; on a phone, "Step 2 of 4" and a bar. */
function Stepper({ at, onStep, reached }) {
  return (
    <nav aria-label="Steps of the upload">
      <div className="sm:hidden">
        <p className="text-xs font-semibold text-gray-500">Step {at + 1} of {STEPS.length}</p>
        <p className="text-base font-semibold text-gray-900">{STEPS[at]}</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-green-700 transition-all" style={{ width: `${((at + 1) / STEPS.length) * 100}%` }} /></div>
      </div>
      <ol className="hidden sm:flex sm:items-start">
        {STEPS.map((s, i) => {
          const done = i < at;
          const here = i === at;
          return (
            <li key={s} className="flex flex-1 items-start last:flex-none">
              <button type="button" disabled={i > reached} onClick={() => onStep(i)} aria-current={here ? 'step' : undefined}
                className="group flex min-w-0 items-start gap-3 text-left disabled:cursor-not-allowed">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold transition-colors ${done ? 'bg-green-700 text-white' : here ? 'bg-green-700 text-white ring-4 ring-gray-200' : 'border border-gray-300 bg-white text-gray-500'}`}>
                  {done ? <Check size={15} /> : i + 1}
                </span>
                <span className="min-w-0 pt-0.5">
                  <span className={`block text-sm font-semibold ${here ? 'text-gray-900' : done ? 'text-gray-800 group-hover:text-green-800' : 'text-gray-500'}`}>{s}</span>
                  <span className="block text-xs text-gray-500">{STEP_TEXT[i]}</span>
                </span>
              </button>
              {i < STEPS.length - 1 && <span className={`mx-3 mt-4 h-0.5 flex-1 rounded-full ${i < at ? 'bg-green-700' : 'bg-gray-200'}`} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The bar at the bottom of every step: back on the left, what is needed and the next step on the right. */
function StepBar({ back, hint, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
      <div className="flex flex-wrap items-center gap-2">{back}</div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {hint && <p className="text-sm text-amber-800">{hint}</p>}
        {children}
      </div>
    </div>
  );
}

const KIND_ICON = { csv: FileSpreadsheet, geojson: FileJson };

function FilesStep({ b, setB, onNext, setErr }) {
  const [sending, setSending] = useState([]);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [open, setOpen] = useState('');
  const input = useRef(null);
  const add = async (list) => {
    const files = [...list];
    if (!files.length) return;
    setErr('');
    setSending(files.map((f) => ({ name: f.name, state: 'waiting' })));
    let cur = b;
    for (const [i, f] of files.entries()) {
      setSending((s) => s.map((x, j) => (j === i ? { ...x, state: 'sending' } : x)));
      try {
        const form = new FormData();
        form.append('file', f);
        if (/\.csv$/i.test(f.name)) {
          const { headers } = parseCsv(decodeText(await f.slice(0, 65536).arrayBuffer()));
          const same = (cur.files || []).find((x) => x.kind === 'csv' && JSON.stringify(x.headers) === JSON.stringify(headers));
          form.append('mapping', JSON.stringify(same ? same.mapping : suggestMapping(COLUMNS, headers)));
        }
        cur = await serviceCall(`${B}/${b.id}/files`, { method: 'POST', form, quiet: true });
        setB(cur);
        setSending((s) => s.map((x, j) => (j === i ? { ...x, state: 'done' } : x)));
      } catch (e) {
        setSending((s) => s.map((x, j) => (j === i ? { ...x, state: 'error', why: e.message } : x)));
      }
    }
  };
  const patch = async (body) => { try { setB(await serviceCall(`${B}/${b.id}`, { method: 'PATCH', body, quiet: true })); } catch (e) { setErr(e.message); } };
  const map = async (f, col, header) => {
    try { setB(await serviceCall(`${B}/${b.id}/files/${f.id}`, { method: 'PUT', body: { mapping: { ...f.mapping, [col]: header } }, quiet: true })); } catch (e) { setErr(e.message); }
  };
  const drop = async (f) => { try { setB(await serviceCall(`${B}/${b.id}/files/${f.id}`, { method: 'DELETE', quiet: true })); } catch (e) { setErr(e.message); } };
  const check = async () => {
    setBusy(true); setErr('');
    try { setB(await serviceCall(`${B}/${b.id}/check`, { method: 'POST', quiet: true })); onNext(); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const files = b.files || [];
  const matched = (f) => f.kind !== 'csv' || (f.mapping?.latitude && f.mapping?.longitude);
  const unmatched = files.filter((f) => !matched(f));
  const rows = files.reduce((n, f) => n + (f.rows || 0), 0);
  const pending = sending.filter((s) => s.state !== 'done');
  // The name is the person's own (owner, 9 Dec 2026): required, never made up.
  const [name, setName] = useState(b.name || '');
  const [touched, setTouched] = useState(false);
  const noName = !name.trim();
  const hint = noName ? 'Give the upload a name.' : !files.length ? 'Add at least one file.'
    : unmatched.length ? `Match the latitude and longitude columns of ${unmatched.length === 1 ? unmatched[0].name : `${unmatched.length} files`}.` : '';
  return (
    <Card className="p-5 sm:p-6 space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={<>Name of the upload <span className="text-red-700" aria-hidden="true">*</span></>}>
          <input className={`${inputCls} ${touched && noName ? '!border-red-500' : ''}`} value={name} required aria-required="true" aria-invalid={touched && noName}
            placeholder="e.g. Owena co-op, December harvest" onChange={(e) => setName(e.target.value)}
            onBlur={() => { setTouched(true); if (name.trim() && name.trim() !== b.name) patch({ name: name.trim(), commodity: b.commodity }); }} />
          {touched && noName && <span className="mt-1 block text-xs text-red-700">Give the upload a name: it is how you find it later and it heads its reports.</span>}
        </Field>
        <Field label="Crop" hint="Leave this empty if your files already give the crop of each farm.">
          <select className={inputCls} value={b.commodity} onChange={(e) => patch({ name: b.name, commodity: e.target.value })}>{CROPS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </Field>
      </div>
      <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
        className={`rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors ${drag ? 'border-gray-400 bg-gray-50' : 'border-gray-300 bg-gray-50/60 hover:border-gray-400'}`}>
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-white text-green-800 ring-1 ring-gray-200"><FileUp size={22} /></span>
        <p className="mt-3 text-base font-semibold text-gray-900">Drop your files here</p>
        <p className="text-sm text-gray-600">or <button type="button" onClick={() => input.current?.click()} className="font-semibold text-green-800 underline underline-offset-2">choose them from your computer</button></p>
        <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs">
          <span className="rounded-md bg-white px-2.5 py-1 font-medium text-gray-700 ring-1 ring-gray-200">CSV · GPS points</span>
          <span className="rounded-md bg-white px-2.5 py-1 font-medium text-gray-700 ring-1 ring-gray-200">GeoJSON · points, polygons, multipolygons</span>
        </div>
        <p className="mt-2 text-xs text-gray-500">Up to {b.limits?.files} files and {num(b.limits?.farms)} farms an upload, 25 MB a file.</p>
        <input ref={input} type="file" multiple accept=".csv,.geojson,.json" className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
        <p className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
          <span className="font-semibold uppercase tracking-wide text-gray-500">Templates</span>
          <button type="button" onClick={() => saveBlob('eudr_points_template.csv', CSV_TEMPLATE, 'text/csv')} className="font-semibold text-green-800 hover:underline">CSV (GPS points)</button>
          <button type="button" onClick={() => saveBlob('eudr_points_template.geojson', GEOJSON_POINT_TEMPLATE, 'application/geo+json')} className="font-semibold text-green-800 hover:underline">GeoJSON (points)</button>
          <button type="button" onClick={() => saveBlob('eudr_polygons_template.geojson', GEOJSON_POLYGON_TEMPLATE, 'application/geo+json')} className="font-semibold text-green-800 hover:underline">GeoJSON (polygons)</button>
        </p>
      </div>
      {pending.length > 0 && (
        <ul className="space-y-1.5">
          {pending.map((s) => (
            <li key={s.name} className={`flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-4 py-2.5 text-sm ${s.state === 'error' ? 'bg-red-50' : 'border-gray-200 bg-white'}`}>
              <span className="min-w-0 truncate font-medium text-gray-900">{s.name}</span>
              <span className={`shrink-0 ${s.state === 'error' ? 'text-red-700' : 'text-gray-500'}`}>{s.state === 'error' ? `Not added: ${s.why}` : s.state === 'sending' ? 'Uploading…' : 'Waiting'}</span>
            </li>
          ))}
        </ul>
      )}
      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((f) => {
            const Icon = KIND_ICON[f.kind] || FileText;
            const ok = matched(f);
            return (
              <li key={f.id} className={`rounded-lg border border-gray-200 ${ok ? 'bg-white' : 'bg-gray-50'}`}>
                <div className="flex items-center gap-3 px-4 py-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-50 text-gray-600 ring-1 ring-gray-200"><Icon size={18} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-gray-900">{f.name}</span>
                    <span className="block text-xs text-gray-500">{f.kind === 'csv' ? 'CSV' : 'GeoJSON'} · {num(f.rows)} {f.rows === 1 ? 'row' : 'rows'}</span>
                  </span>
                  {f.kind === 'csv' ? (
                    <button type="button" onClick={() => setOpen(open === f.id ? '' : f.id)}
                      className={`shrink-0 inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold ${ok ? 'bg-gray-50 text-green-800 ring-1 ring-gray-200' : 'bg-gray-50 text-amber-900 '}`}>
                      {ok ? <><Check size={13} />{Object.values(f.mapping || {}).filter(Boolean).length} columns matched</> : 'Match the columns'}
                    </button>
                  ) : <span className="shrink-0 rounded-md bg-gray-50 px-3 py-1 text-xs font-semibold text-green-800 ring-1 ring-gray-200"><Check size={13} className="mr-1 inline" />Ready</span>}
                  <button type="button" onClick={() => drop(f)} aria-label={`Remove ${f.name}`} className="shrink-0 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-red-700"><X size={16} /></button>
                </div>
                {f.kind === 'csv' && (open === f.id || !ok) && (
                  <div className="border-t border-gray-100 px-4 py-3">
                    {!ok && <p className="mb-2 text-sm text-amber-900">Choose which columns hold the latitude and the longitude; the others are optional.</p>}
                    <div className="grid gap-2 sm:grid-cols-3">
                      {COLUMNS.map((c) => (
                        <label key={c.name} className="text-xs font-medium text-gray-600">{c.label}{c.required ? ' *' : ''}
                          <select className={`${inputCls} mt-1`} value={f.mapping?.[c.name] || ''} onChange={(e) => map(f, c.name, e.target.value)}>
                            <option value="">Not in this file</option>{(f.headers || []).map((h) => <option key={h} value={h}>{h}</option>)}
                          </select>
                        </label>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-gray-500">Other columns (an estate, a village…) are kept with each farm, to group by later.</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <StepBar back={files.length ? <span className="text-sm text-gray-600">{num(files.length)} file{files.length === 1 ? '' : 's'} · {num(rows)} rows</span> : null} hint={hint}>
        <PrimaryButton onClick={async () => { setTouched(true); if (noName) return; if (name.trim() !== b.name) await patch({ name: name.trim(), commodity: b.commodity }); check(); }} disabled={busy || (!!hint && !noName) || pending.some((s) => s.state === 'sending')}>{busy ? 'Checking…' : 'Check the locations (free)'}</PrimaryButton>
      </StepBar>
    </Card>
  );
}

function CheckStep({ b, onBack, onNext, setErr }) {
  const [refused, setRefused] = useState(null);
  const [open, setOpen] = useState('');
  const s = b.summary || {};
  useEffect(() => {
    if (b.status !== 'checked') return;
    serviceCall(`${B}/${b.id}/refused?page=1&size=200`, { quiet: true }).then(setRefused).catch((e) => setErr(e.message));
  }, [b.id, b.status, setErr]);
  if (b.status === 'checking') {
    return (
      <Card className="p-8 text-center">
        <span className="mx-auto mb-3 block h-8 w-8 animate-spin rounded-full border-2 border-green-700 border-t-transparent" aria-hidden="true" />
        <p className="font-semibold text-gray-900">Checking {num(rowsOf(b))} rows against the EU location rules</p>
        <p className="mt-1 text-sm text-gray-600">This page updates by itself.</p>
      </Card>
    );
  }
  if (s.error) return <Card className="p-6 space-y-3"><ErrorNote message={s.error} /><SecondaryButton onClick={onBack}><ArrowLeft size={15} />Back to the files</SecondaryButton></Card>;
  // The refused farms grouped by reason, so a hundred of the same mistake is one line to fix.
  const groups = {};
  (refused?.data || []).forEach((r) => {
    const k = r.code || r.message;
    (groups[k] = groups[k] || { message: r.message, rows: [] }).rows.push(r);
  });
  const stats = [['Accepted', s.valid, 'text-[var(--brand-primary-dark)]', 'Ready for the checks'], ['Refused', s.refused, 'text-red-700', 'Break an EU rule'],
    ['Sent twice', s.duplicates, 'text-amber-800', 'The first is kept']];
  const clean = !s.refused && !s.duplicates;
  return (
    <Card className="p-5 sm:p-6 space-y-5">
      <div className="grid grid-cols-3 gap-3">
        {stats.map(([label, n, tone, sub]) => (
          <div key={label} className="rounded-2xl bg-gray-50 px-4 py-3">
            <p className="text-sm font-semibold text-gray-700">{label}</p>
            <p className={`font-display text-2xl font-semibold tabular-nums ${n ? tone : 'text-gray-400'}`}>{num(n || 0)}</p>
            <p className="text-xs text-gray-500">{sub}</p>
          </div>
        ))}
      </div>
      {clean
        ? <p className="flex items-center gap-2 rounded-2xl bg-gray-50 px-4 py-3 text-sm text-green-900"><Check size={16} className="shrink-0" />All {num(s.valid)} farms pass the EU location rules.</p>
        : <p className="rounded-2xl bg-gray-50 px-4 py-3 text-sm text-amber-900">{num(s.valid)} of {num(s.plots)} farms can be checked. Fix the others in your file using the reasons below, then add it again; nothing refused is ever charged.</p>}
      {(b.files || []).length > 1 && (
        <div className="fi-table-wrap">
          <table className="fi-table">
            <thead><tr><th>File</th><th className="!text-right">Accepted</th><th className="!text-right">Refused</th><th className="!text-right">Sent twice</th></tr></thead>
            <tbody>{b.files.slice(0, 10).map((f) => (
              <tr key={f.id}><td className="font-semibold text-gray-900">{f.name}{f.error && <span className="block text-xs font-normal text-red-700">{f.error}</span>}</td>
                <td className="fi-num">{num(f.valid)}</td><td className="fi-num">{num(f.refused)}</td><td className="fi-num">{num(f.duplicates)}</td></tr>
            ))}</tbody>
          </table>
          {b.files.length > 10 && <p className="px-1 pt-2 text-xs text-gray-500">The first 10 of {num(b.files.length)} files; the verification report (CSV) has every plot of every file.</p>}
        </div>
      )}
      {Object.keys(groups).length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-gray-900">Why farms were refused</p>
            <button type="button" onClick={() => download(`${B}/${b.id}/verification.csv`, `${slug(b.name)}_geolocation_verification.csv`).catch((e) => setErr(e.message))}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline"><Download size={14} />Every plot and its reason (CSV)</button>
          </div>
          {Object.entries(groups).map(([k, g]) => (
            <div key={k} className="rounded-lg bg-gray-50">
              <button type="button" onClick={() => setOpen(open === k ? '' : k)} className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left">
                <span className="min-w-0 text-sm text-gray-900">{g.message}</span>
                <span className="shrink-0 text-sm font-semibold text-red-800 tabular-nums">{num(g.rows.length)} farm{g.rows.length === 1 ? '' : 's'}</span>
              </button>
              {open === k && (
                <ul className="border-t border-gray-200 px-4 py-2 text-sm text-gray-700">
                  {g.rows.slice(0, 10).map((r, i) => <li key={i} className="py-0.5"><span className="font-medium text-gray-900">{r.ref ?? `Plot ${(r.index ?? 0) + 1}`}</span> <span className="text-gray-500">· {r.file}</span></li>)}
                  {g.rows.length > 10 && <li className="py-0.5 text-gray-500">A preview of 10 of {num(g.rows.length)}: download the CSV above for all of them.</li>}
                </ul>
              )}
            </div>
          ))}
          {refused?.total > 200 && <p className="text-xs text-gray-500">Counted from the first 200 refused farms; the CSV lists all {num(refused.total)}.</p>}
        </div>
      )}
      <StepBar back={<>
        <SecondaryButton onClick={onBack}><ArrowLeft size={15} />Files</SecondaryButton>
        <SecondaryButton onClick={() => download(`${B}/${b.id}/verification.csv`, `${slug(b.name)}_geolocation_verification.csv`).catch((e) => setErr(e.message))}><Download size={15} />Verification report (CSV)</SecondaryButton>
      </>} hint={s.valid ? '' : 'No farm passed: fix the file and add it again.'}>
        <PrimaryButton onClick={onNext} disabled={!s.valid}>Choose the checks</PrimaryButton>
      </StepBar>
    </Card>
  );
}

const rowsOf = (b) => (b.files || []).reduce((n, f) => n + (f.rows || 0), 0);

// Legality follows the grouping (owner, 11 Dec 2026): once for each estate (or farm, or farmer), once for the whole
// upload, or plot by plot later. "Once per file" stays for uploads made before.
const unitOf = (by) => (!by || by === 'farmer' ? 'farmer' : by === 'place' ? 'production place' : by === 'file' ? 'file' : by.replace(/^attr:/, '').replace(/_/g, ' ').toLowerCase());
// Legality belongs to the farm (owner, 15 Dec 2026): one form for each farm of the chosen grouping, answered now
// (next step) or later from the upload's "Legality per ..." tab. No plot-by-plot mode.

/** One check to choose: a card with its name, what it covers, and its price on the right; selected when ticked. */
function CheckCard({ on, onToggle, title, tip, text, price, amount, children }) {
  return (
    <div className={`flex flex-col rounded-2xl border border-gray-200 p-5 transition-colors ${on ? 'bg-gray-50' : 'bg-white'}`}>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" className="mt-1 h-4 w-4 rounded-sm accent-green-700" checked={on} onChange={(e) => onToggle(e.target.checked)} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-base font-semibold text-gray-900">{title} {tip}</span>
          <span className="mt-1 block text-sm leading-relaxed text-gray-600">{text}</span>
        </span>
      </label>
      {children}
      <div className="mt-auto pt-4">
        <div className="flex items-end justify-between gap-3 border-t border-gray-200 pt-3">
          <span className="text-xs text-gray-500">{price}</span>
          <span className={`text-base font-semibold tabular-nums ${on ? 'text-gray-900' : 'text-gray-400'}`}>{on ? amount : 'Not chosen'}</span>
        </div>
      </div>
    </div>
  );
}

const roundNaira = (minor) => naira(Math.round((minor || 0) / 100) * 100);

/**
 * How the plots are grouped (owner, 9 Dec 2026): by farmer, or by a column of the file (Estate, Farm...). Each group can
 * be one farm (one plot of land): one PDF, one CSV and one JSON for it, ready only when all its plots are, and an issues
 * CSV naming the plots that hold it back.
 */
function GroupingCard({ b, setB }) {
  const [options, setOptions] = useState(null);
  const [preview, setPreview] = useState(null);
  const [listing, setListing] = useState(false);   // every group, in a list to read
  const [err, setErr] = useState('');
  useEffect(() => { serviceCall(`${B}/${b.id}/group-by`, { quiet: true }).then((r) => setOptions(r.data || [])).catch(() => setOptions([])); }, [b.id]);
  const by = b.options?.group_by || '';                  // nothing chosen yet: the person chooses (owner, 9 Dec 2026)
  const whole = !!b.options?.plot_of_land_by;
  const column = by === 'place' || by.startsWith('attr:');
  const chosen = (options || []).find((o) => o.id === by);
  const label = (chosen?.label || 'farmer').toLowerCase();
  useEffect(() => {
    if (!by) return;
    serviceCall(`${B}/${b.id}/group-preview?by=${encodeURIComponent(by)}`, { quiet: true }).then(setPreview).catch(() => setPreview(null));
  }, [b.id, by]);
  const save = async (next) => {
    setErr('');
    try { setB(await serviceCall(`${B}/${b.id}/grouping`, { method: 'PUT', quiet: true, body: { by: next.by ?? by, one_farm: next.one_farm ?? whole } })); }
    catch (e) { setErr(e.message); }
  };
  const unit = column && whole ? 'farm' : 'group';
  const describe = (o) => (o.one_per_plot ? 'one group per plot' : `${num(o.groups)} group${o.groups === 1 ? '' : 's'}`)
    + (o.filled < o.plots ? `, ${num(o.plots - o.filled)} plot${o.plots - o.filled === 1 ? '' : 's'} without a value` : '');
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 space-y-3">
      <div>
        <p className="font-semibold text-gray-900">1. How are your plots grouped? <span className="text-red-700">*</span></p>
        <p className="mt-0.5 text-sm text-gray-600">Choose the column of your file that names the farmer, estate or farm. Each group gets one report.</p>
      </div>
      {options === null ? <p className="text-sm text-gray-500">Reading the columns of your files…</p> : (
        <select className={`${inputCls} max-w-xl`} value={by} aria-label="Group the plots by"
          onChange={(e) => save({ by: e.target.value, one_farm: false })}>
          <option value="" disabled>Choose a column…</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}: {describe(o)}</option>)}
        </select>
      )}
      {chosen?.one_per_plot && (
        <p className="text-sm text-amber-900">Every plot has its own {label}, so each plot will be its own group with its own report. Choose the farmer or estate column instead if plots belong together.</p>
      )}
      {by && preview && preview.by === by && (
        <p className="text-sm text-gray-700">
          <span className="font-semibold">{preview.farms === 1 ? `1 ${unit}` : `${num(preview.farms)} ${unit}s`}</span> from {num(preview.plots)} plots. The biggest: {preview.names.slice(0, 5).map((n) => `${n.name} (${num(n.plots)})`).join(', ')}.
          {preview.farms > 5 && <button type="button" onClick={() => setListing(true)} className="ml-2 font-semibold text-green-800 hover:underline">Preview all {num(preview.farms)}</button>}
          {preview.unnamed > 0 && <span className="text-amber-900"> {num(preview.unnamed)} plot{preview.unnamed === 1 ? ' has' : 's have'} no {label}: grouped as "Not given".</span>}
        </p>
      )}
      {column && (
        <label className="flex items-start gap-2 text-sm text-gray-800">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-green-700" checked={whole} onChange={(e) => save({ one_farm: e.target.checked })} />
          <span>Treat each {label} as one farm <span className="text-gray-500">(one report, ready only when all its plots are)</span></span>
        </label>
      )}
      {err && <p className="text-sm text-red-700">{err}</p>}
      {listing && preview && <GroupsPreview preview={preview} unit={unit} onClose={() => setListing(false)} />}
    </div>
  );
}

/** Every group the chosen column makes, with its plots, to read before running (a long list is searched, not shortened). */
function GroupsPreview({ preview, unit, onClose }) {
  const [q, setQ] = useState('');
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const all = [...(preview.all || [])].sort((x, y) => y.plots - x.plots || x.name.localeCompare(y.name));
  const shown = all.filter((g) => g.name.toLowerCase().includes(q.trim().toLowerCase()));
  return createPortal(
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Groups" onClick={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 px-5 py-4">
          <div>
            <p className="font-display text-lg font-semibold text-gray-900">{num(preview.farms)} {unit}s from {num(preview.plots)} plots</p>
            <p className="text-sm text-gray-500">Each gets one report. Biggest first.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-2 text-gray-600 hover:bg-gray-100"><X size={18} /></button>
        </div>
        {all.length > 8 && <div className="px-5 pb-3"><input className={inputCls} placeholder="Find a name" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
        <ul className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto border-t border-gray-100">
          {shown.slice(0, 500).map((g) => (
            <li key={g.name} className="flex items-center justify-between gap-3 px-5 py-2 text-sm"><span className="min-w-0 truncate text-gray-900">{g.name}</span><span className="shrink-0 tabular-nums text-gray-600">{num(g.plots)} plot{g.plots === 1 ? '' : 's'}</span></li>
          ))}
          {!shown.length && <li className="px-5 py-4 text-sm text-gray-500">No name matches.</li>}
          {shown.length > 500 && <li className="px-5 py-3 text-xs text-gray-500">The first 500 are shown: search to find one.</li>}
        </ul>
      </div>
    </div>,
    document.body,
  );
}

function ChooseStep({ b, setB, choice, setChoice, onBack, onNext }) {
  const q = b.summary?.quote;
  const farms = b.summary?.valid || 0;
  // Legality is paid per farm, for the whole upload when it runs (less with the deforestation check).
  const lp = b.legality_price;
  const legalOn = choice.legality !== 'none';
  const perFarm = lp ? (choice.deforestation ? lp.per_farm_with_deforestation_minor : lp.per_farm_minor) : 0;
  const defoCost = choice.deforestation && q ? q.cost_minor : 0;
  const legalCost = legalOn ? perFarm * farms : 0;
  const total = defoCost + legalCost;
  const balance = (q || lp)?.balance_minor ?? null;
  const legalShort = !!lp && legalOn && legalCost > (lp.balance_minor || 0);
  const defoShort = choice.deforestation && q && q.balance_minor < q.cost_minor;
  const nothing = !choice.deforestation && !legalOn;
  const ha = q ? Number(q.area_ha).toLocaleString(undefined, { maximumFractionDigits: 1 }) : '';
  return (
    <Card className="p-5 sm:p-6 space-y-4">
      <GroupingCard b={b} setB={setB} />
      <div>
        <p className="font-semibold text-gray-900">2. Which checks? <span className="font-normal text-gray-600">Choose one or both.</span></p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
      <CheckCard on={choice.deforestation} onToggle={(v) => setChoice({ ...choice, deforestation: v })} title="Deforestation check"
        tip={<InfoTip section="covers" text="Forest at the end of 2020 from the EU's own map, tree cover lost since 2021, protected areas, and the land each year since 2020." />}
        text={`Was forest cleared after 31 December 2020? ${num(farms)} plot${farms === 1 ? '' : 's'} against the EU's 2020 forest map, tree loss since and protected areas. You pay only for the area really checked.`}
        amount={q ? `about ${roundNaira(q.cost_minor)}` : ''} price={q ? `${naira(q.price_per_ha_minor)} a hectare · ${ha} ha` : ''} />
      <CheckCard on={legalOn} onToggle={(v) => setChoice({ ...choice, legality: v ? 'group' : 'none' })} title="Legality"
        tip={<InfoTip section="verdict" text="Was the crop grown within the country's laws (EUDR Article 2(40))? Six categories of questions plus your own. Your auditor reviews and signs." />}
        text="Was it produced legally? Land rights, environment and workers, others' rights, tax and trade: six categories of questions plus your own, signed by your auditor."
        amount={lp ? roundNaira(perFarm * farms) : ''} price={lp ? `${naira(perFarm)} a farm${choice.deforestation ? ' with the deforestation check' : ''}` : ''}>
        {legalOn && (
          <p className="mt-3 text-sm text-gray-700 pl-7">
            One form for each {unitOf(b.options?.group_by)}: its plots share the answers. Answer it in the next step, or skip and
            answer later from the upload, {unitOf(b.options?.group_by)} by {unitOf(b.options?.group_by)}.
          </p>
        )}
      </CheckCard>
      </div>
      {!nothing && (lp || q) && (
        <dl className="ml-auto w-full max-w-sm divide-y divide-gray-200 text-sm">
          {choice.deforestation && q && <div className="flex justify-between py-1.5"><dt className="text-gray-600">Deforestation check</dt><dd className="tabular-nums text-gray-900">about {roundNaira(defoCost)}</dd></div>}
          {legalOn && lp && <div className="flex justify-between py-1.5"><dt className="text-gray-600">Legality</dt><dd className="tabular-nums text-gray-900">{roundNaira(legalCost)}</dd></div>}
          <div className="flex justify-between py-1.5 font-semibold"><dt className="text-gray-900">Total</dt><dd className="tabular-nums text-gray-900">about {roundNaira(total)}</dd></div>
          {balance !== null && <div className="flex justify-between py-1.5"><dt className="text-gray-600">Your balance</dt><dd className="tabular-nums text-gray-900">{naira(balance)}</dd></div>}
          {balance !== null && total > balance && <div className="flex justify-between py-1.5"><dt className="text-amber-900">To top up</dt><dd className="tabular-nums font-semibold text-amber-900">{roundNaira(total - balance)}</dd></div>}
        </dl>
      )}
      {(legalShort || defoShort) && (
        <p className="text-sm text-amber-900">
          {legalShort ? 'Top up before running: legality is paid when the upload runs.' : 'Your balance covers part of it: those farms start now, the rest after you top up.'} Pay by bank transfer quoting the payment reference under Account.
        </p>
      )}
      <StepBar back={<SecondaryButton onClick={onBack}><ArrowLeft size={15} />Locations</SecondaryButton>}
        hint={!b.options?.group_by ? 'Choose how your plots are grouped.' : nothing ? 'Choose at least one check.' : ''}>
        <PrimaryButton onClick={onNext} disabled={!b.options?.group_by || nothing || legalShort}>
          {legalOn ? 'Next: the legality form' : 'Run the checks'}
        </PrimaryButton>
      </StepBar>
    </Card>
  );
}
function FormStep({ b, choice, onBack, onRun, running }) {
  const [fields, setFields] = useState(null);
  const [err, setErr] = useState('');
  const [answers, setAnswers] = useState({});         // per file id, or "" for the whole upload
  const [fileId, setFileId] = useState(choice.legality === 'file' ? (b.files || []).find((f) => f.valid)?.id || '' : '');
  useEffect(() => { legalFields().then(setFields).catch((e) => setErr(e.message)); }, []);
  // Once for each estate (or farm, or farmer): the groups of the chosen grouping, one form each.
  const perGroup = choice.legality === 'group';
  const unit = unitOf(b.options?.group_by);
  const [groups, setGroups] = useState(null);
  useEffect(() => {
    if (!perGroup) return;
    serviceCall(`${B}/${b.id}/group-preview?by=${encodeURIComponent(b.options?.group_by || 'farmer')}`, { quiet: true })
      .then((r) => { const all = r.all || r.names || []; setGroups(all); setFileId((cur) => cur || all[0]?.name || ''); })
      .catch((e) => setErr(e.message));
  }, [b.id, b.options?.group_by, perGroup]);
  const files = (b.files || []).filter((f) => f.valid);
  const filled = (id) => Object.keys(changedOnly(answers[id] || {})).length > 0;
  const doneGroups = (groups || []).filter((g) => filled(g.name)).length;
  // One form for every group at once: a co-operative whose farmers share the same documents and practices.
  const [same, setSame] = useState(false);
  const formKey = perGroup && same ? '' : fileId;
  return (
    <Card className="p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-sm text-gray-700 max-w-2xl">{perGroup ? `One form for each ${unit}: its plots share the answers. Choose a ${unit}, answer, then the next.`
          : choice.legality === 'file' ? 'One form for each file: choose a file, answer, then the next.' : `One form for all ${num(b.summary?.valid)} plots.`} Skip it to answer later from the upload.</p>
        <SecondaryButton onClick={() => onRun({})} disabled={running}>Skip the form and run</SecondaryButton>
      </div>
      {choice.legality === 'file' && (
        <div className="flex flex-wrap gap-2">
          {files.map((f) => (
            <button key={f.id} type="button" onClick={() => setFileId(f.id)}
              className={`rounded-lg border px-3 py-2 text-sm font-semibold ${fileId === f.id ? 'border-gray-300 bg-[var(--brand-primary-dark)] text-white' : 'border-gray-200 text-gray-700'}`}>
              {filled(f.id) && <Check size={13} className="inline mr-1" />}{f.name} <span className="font-normal text-gray-500">({num(f.valid)})</span>
            </button>
          ))}
        </div>
      )}
      {perGroup && groups && groups.length > 1 && (
        <label className="flex items-center gap-2 text-sm text-gray-800">
          <input type="checkbox" className="h-4 w-4 accent-green-700" checked={same} onChange={(e) => setSame(e.target.checked)} />
          Same answers for every {unit} ({num(groups.length)})
        </label>
      )}
      {perGroup && groups && !same && (groups.length <= 12 ? (
        <div className="flex flex-wrap gap-2">
          {groups.map((g) => (
            <button key={g.name} type="button" onClick={() => setFileId(g.name)}
              className={`rounded-lg border px-3 py-2 text-sm font-semibold ${fileId === g.name ? 'border-gray-300 bg-[var(--brand-primary-dark)] text-white' : 'border-gray-200 text-gray-700'}`}>
              {filled(g.name) && <Check size={13} className="inline mr-1" />}{g.name} <span className="font-normal text-gray-500">({num(g.plots)} plots)</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <select className={`${inlineInputCls} min-w-[16rem]`} value={fileId} onChange={(e) => setFileId(e.target.value)} aria-label={`The ${unit} to answer`}>
            {groups.map((g) => <option key={g.name} value={g.name}>{filled(g.name) ? '✓ ' : ''}{g.name} ({num(g.plots)} plots)</option>)}
          </select>
          <span className="text-sm text-gray-600">{num(doneGroups)} of {num(groups.length)} answered</span>
        </div>
      ))}
      {err && <ErrorNote message={err} />}
      {(!fields || (perGroup && !groups)) ? <PageLoader label="Loading the form…" /> : (
        <StepForm wide onExplain={explainLegality} key={formKey || 'all'} fields={fields} answers={answers[formKey] || {}} onChange={(a) => setAnswers({ ...answers, [formKey]: a })}
          onSubmit={() => onRun(perGroup && same ? { '': answers[''] || {} } : answers, fields)} submitting={running} submitLabel="Save and run the checks" />
      )}
      <SecondaryButton onClick={onBack}><ArrowLeft size={15} />The checks</SecondaryButton>
    </Card>
  );
}

function Setup({ b, setB, onRan }) {
  const reached = b.status === 'checked' ? 3 : b.status === 'checking' ? 1 : 0;
  const [want, setAt] = useState(Math.min(reached, 2));
  // A file changed after the check: back to the files (unless the check itself failed, which step 2 explains).
  const at = b.status === 'draft' && want > 0 && !b.summary?.error ? 0 : want;
  const [choice, setChoice] = useState({ deforestation: true, legality: 'none' });   // legality only when ticked (owner, 15 Dec 2026)
  const [err, setErr] = useState('');
  const [running, setRunning] = useState(false);
  const run = async (answers, fields) => {
    setRunning(true); setErr('');
    try {
      await serviceCall(`${B}/${b.id}/run`, { method: 'POST', body: choice, quiet: true });
      const notes = [];
      for (const [fid, a] of Object.entries(answers || {})) {
        const given = changedOnly(a);
        if (!Object.keys(given).length) continue;
        const where = choice.legality === 'group' ? { group: fid, by: b.options?.group_by || 'farmer' } : { file_id: fid };
        const r = await serviceCall(`${B}/${b.id}/legality`, { method: 'PUT', quiet: true, body: { answers: await withFiles(given, fields), ...where } });
        if (issuesText(r)) notes.push(issuesText(r));
      }
      onRan(notes.join(' '), receipt());
    } catch (e) { setErr(e.message); }
    setRunning(false);
    setPay(null);
  };
  // What the run costs, asked in a window before anything is paid (owner, 18 Dec 2026), and a receipt after.
  const [pay, setPay] = useState(null);
  const q = b.summary?.quote;
  const lp = b.legality_price;
  const farms = b.summary?.valid || 0;
  const legalOn = choice.legality !== 'none';
  const perFarm = lp ? (choice.deforestation ? lp.per_farm_with_deforestation_minor : lp.per_farm_minor) : 0;
  const defoCost = choice.deforestation && q ? q.cost_minor : 0;
  const legalCost = legalOn ? perFarm * farms : 0;
  const total = defoCost + legalCost;
  const balance = (q || lp)?.balance_minor ?? null;
  const ha = q ? Number(q.area_ha).toLocaleString('en-GB', { maximumFractionDigits: 1 }) : '';
  const costLines = [
    ...(defoCost ? [[`Deforestation check: ${ha} ha at ${naira(q.price_per_ha_minor)} a hectare`, `about ${naira(defoCost)}`]] : []),
    ...(legalCost ? [[`Legality: ${num(farms)} farm${farms === 1 ? '' : 's'} at ${naira(perFarm)}`, naira(legalCost)]] : []),
  ];
  const receipt = () => (total ? {
    title: 'The checks have started',
    text: 'The satellite checks the plots part by part, and the upload shows the progress. The deforestation check is charged as each part starts, for the area actually checked.',
    lines: [...costLines, ['Wallet balance before', balance != null ? naira(balance) : '—']],
  } : null);
  const start = (answers, fields) => (total > 0 ? setPay({ answers, fields }) : run(answers, fields));
  const steps = [
    <FilesStep key="f" b={b} setB={setB} setErr={setErr} onNext={() => setAt(1)} />,
    <CheckStep key="c" b={b} setErr={setErr} onBack={() => setAt(0)} onNext={() => setAt(2)} />,
    <ChooseStep key="h" b={b} setB={setB} choice={choice} setChoice={setChoice} onBack={() => setAt(1)} onNext={() => (['batch', 'file', 'group'].includes(choice.legality) ? setAt(3) : start({}))} />,
    <FormStep key="l" b={b} choice={choice} running={running} onBack={() => setAt(2)} onRun={start} />,
  ];
  return (
    <div className="space-y-5">
      <Stepper at={at} reached={Math.max(reached, at)} onStep={setAt} />
      {err && <ErrorNote message={err} />}
      {pay && (
        <ConfirmPay title="Start the checks?" text={`${num(farms)} plot${farms === 1 ? '' : 's'} of ${b.name || 'this upload'}.`}
          lines={[...costLines, ['Total', `${defoCost ? 'about ' : ''}${naira(total)}`, true], ['Your wallet balance', balance != null ? naira(balance) : '—'],
            ['Balance after', balance != null ? `about ${naira(Math.max(0, balance - total))}` : '—']]}
          short={balance != null && balance < total ? `Your wallet is short by ${naira(total - balance)}. Top it up first, then start the checks.` : ''}
          question={`Are you sure? ${defoCost ? 'The deforestation check is charged as each part starts, only for the area actually checked. ' : ''}${legalCost ? 'Legality is charged for each farm. ' : ''}`}
          confirmLabel={`Yes, start the checks`} busy={running} onConfirm={() => run(pay.answers, pay.fields)} onCancel={() => setPay(null)} />
      )}
      {running && at !== 3 && <p className="text-sm text-gray-600">Starting the checks…</p>}
      {steps[at]}
    </div>
  );
}

// ── A batch at work ───────────────────────────────────────────────────────────────────────────────────────────

// The cards are the filters: one place shows the numbers and narrows the list.
// The Legality tab's cards are about legality only (owner, 18 Dec 2026). The reviewer (lawyer or auditor) reviews only
// accepted plots, with their documents, and signs (owner, 7 Dec 2026).
const CARDS = [
  ['', 'Plots', 'Passed the location and forest checks', 'text-gray-900'],
  ['legal_not_started', 'Not started', 'No answers yet', 'text-gray-900'],
  ['legal_answered', 'Answered', 'At least one answer given', 'text-gray-900'],
  ['legal_shared', 'Answered with others', 'One form shared by several plots', 'text-gray-900'],
  ['legal_to_fix', 'To answer or fix', 'Questions or documents missing', 'text-amber-800'],
  ['for_review', 'For the reviewer', 'Documents to check and sign', 'text-gray-900'],
  ['legal_signed', 'Signed', 'Signed by your reviewer', 'text-[var(--brand-primary-dark)]'],
];

function FarmPanel({ b, farm, onClose, onSaved, onMap }) {
  const [form, setForm] = useState(null);
  const [answers, setAnswers] = useState({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(null);
  useEffect(() => {
    serviceCall(`${B}/${b.id}/farms/${farm.index}/legality`, { method: 'POST', quiet: true })
      .then(({ id }) => serviceCall(`/eudr/legality/${id}/form`, { quiet: true }).then((f) => { setForm({ ...f, id }); setAnswers(f.known || {}); }))
      .catch((e) => setErr(e.message));
  }, [b.id, farm.index]);
  const send = async (final) => {
    setBusy(true); setErr('');
    try {
      const r = await serviceCall(`/eudr/legality/${form.id}/form`, { method: 'PUT', quiet: true, body: { answers: await withFiles(changedOnly(final, form.known), form.fields) } });
      setSaved(r); if (issuesText(r)) setErr(issuesText(r)); onSaved();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const v = saved?.verdict;
  // The plot's legality in a window like the others (owner, 18 Dec 2026): about legality only, no outlined box.
  const stop = ((v ? v.stopped_at : farm.stopped_at) || '').split(' › ')[0];
  const isReady = v ? v.ready : farm.ready;
  const unanswered = !v && (!farm.legality || farm.legality.answered === false);
  const nextStep = isReady ? 'Ready for EU TRACES' : unanswered ? 'Fill the legality form' : stop === 'Sign-off' ? 'Waiting for your reviewer to sign'
    : stop === 'Plot of land' ? 'Held by its group' : 'Answer or fix';
  const detail = isReady || unanswered || stop === 'Sign-off' ? '' : (v ? v.summary : farm.why);
  return (
    <Modal label={`Legality of ${farm.ref}`} wide onClose={onClose}>
      <div className="sticky top-0 z-10 flex items-start justify-between gap-3 rounded-t-lg border-b border-gray-100 bg-white px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-green-800">Legality</p>
          <p className="font-display text-xl font-semibold text-gray-900">{farm.ref}</p>
          <p className="text-sm text-gray-600">{[farm.farmer || 'Farmer not named', farm.file, farm.area_ha ? `${farm.area_ha} ha` : ''].filter(Boolean).join(' · ')}</p>
        </div>
        <span className="flex shrink-0 gap-2">
          {onMap && <button type="button" onClick={() => onMap(`${B}/${b.id}/map?plot=${farm.index}`, `${farm.ref}: map`)} title="See the plot on the map" aria-label="Map"
            className="flex h-9 w-9 items-center justify-center rounded-md bg-gray-100 text-gray-700 hover:bg-gray-200"><MapIcon size={17} /></button>}
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100"><X size={18} /></button>
        </span>
      </div>
      <div className="space-y-5 px-4 pb-6 pt-4 sm:px-6">
        <div>
          <p className="text-sm">
            {v && <span className="font-semibold text-gray-900">Saved. </span>}
            <span className="text-gray-500">Next step </span>
            <span className={`font-semibold ${isReady ? 'text-[var(--brand-primary-dark)]' : 'text-amber-800'}`}>{nextStep}</span>
          </p>
          {detail && <p className="mt-1 text-sm text-gray-600">{detail}</p>}
          {/* One form shared by several plots (owner, 18 Dec 2026: how to show answers linked to many plots). */}
          {farm.shared_with > 0 && (
            <p className="mt-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">These answers were given once for {num(farm.shared_with + 1)} plots. Saving here changes this plot only; to change them all, use Fill legality for the same plots.</p>
          )}
        </div>
        {err && <ErrorNote message={err} />}
        {!form ? (!err && <PageLoader label="Loading the form…" />) : (
          form.can_answer
            ? <StepForm wide onExplain={explainLegality} fields={form.fields} answers={answers} onChange={setAnswers} known={form.known} onSubmit={send}
                submitting={busy} submitLabel="Save the answers" />
            : <LongForm fields={form.fields} answers={answers} onChange={setAnswers} known={form.known} onSubmit={send}
                submitting={busy} submitLabel="Save the answers" readOnly />
        )}
      </div>
    </Modal>
  );
}

/** Fill legality for many plots at once (owner, 18 Dec 2026: "one button; choose the groups one by one or by the
 *  attribute in a window before the form"): all the plots of the tab, the plots sharing a value of a column of the
 *  file, or plots ticked one by one; then one form answers them all. */
function LegalityPicker({ b, setErr, onClose, onSaved }) {
  const [mode, setMode] = useState('all');
  const [options, setOptions] = useState([]);
  const [by, setBy] = useState('');
  const [values, setValues] = useState([]);
  const [value, setValue] = useState('');
  const [plots, setPlots] = useState(null);
  const [q, setQ] = useState('');
  const [ticked, setTicked] = useState(() => new Set());
  const [fields, setFields] = useState(null);
  const [answers, setAnswers] = useState({});
  const [step, setStep] = useState('choose');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(null);
  useEffect(() => {
    serviceCall(`${B}/${b.id}/group-by`, { quiet: true }).then((r) => {
      const o = r.data || [];
      setOptions(o); setBy((o.find((x) => x.id === b.options?.group_by) || o[0] || {}).id || 'farmer');
    }).catch(() => {});
  }, [b.id, b.options?.group_by]);
  useEffect(() => {
    serviceCall(`${B}/${b.id}/farms?size=200&stage=legality&q=${encodeURIComponent(q)}`, { quiet: true }).then((r) => setPlots(r)).catch((e) => setErr(e.message));
  }, [b.id, q, setErr]);
  useEffect(() => {
    if (!by) return;
    serviceCall(`${B}/${b.id}/farmers?size=200&by=${encodeURIComponent(by)}`, { quiet: true })
      .then((r) => { const v = (r.data || []).filter((g) => g.plots > (g.skipped || 0)).map((g) => ({ name: g.farmer, plots: g.plots - (g.skipped || 0) })); setValues(v); setValue(v[0]?.name || ''); })
      .catch(() => setValues([]));
  }, [b.id, by]);
  const total = plots?.counts?.all ?? plots?.total ?? 0;
  const chosen = mode === 'all' ? total : mode === 'column' ? (values.find((v) => v.name === value)?.plots || 0) : ticked.size;
  const target = mode === 'pick' ? { indexes: [...ticked] }
    : mode === 'column' ? { group: value, by }
      : (plots && plots.total <= 200 && !q ? { indexes: plots.data.map((r) => r.index) } : {});
  const open = async () => { setStep('form'); if (!fields) setFields(await legalFields().catch((e) => { setErr(e.message); return []; })); };
  const send = async (final) => {
    setBusy(true);
    try {
      const r = await serviceCall(`${B}/${b.id}/legality`, { method: 'PUT', quiet: true, body: { answers: await withFiles(changedOnly(final), fields), ...target } });
      setSaved({ title: r.queued ? `Saving for ${num(r.queued)} plots` : `Saved for ${num(r.written)} plot${r.written === 1 ? '' : 's'}`,
        text: r.queued ? 'The answers are written in the background; the upload says when it is done.' : (issuesText(r) || 'The answers are saved; your reviewer can now check the documents and sign.') });
      onSaved();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  if (saved) return <DoneNote {...saved} onClose={onClose} />;
  if (step === 'form') {
    return (
      <Modal label="Legality form" wide onClose={onClose}>
        <div className="sticky top-0 z-10 flex flex-wrap items-start justify-between gap-3 rounded-t-lg border-b border-gray-100 bg-white px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-green-800">Legality</p>
            <p className="font-display text-xl font-semibold text-gray-900">{num(chosen)} plot{chosen === 1 ? '' : 's'}, one form</p>
            <p className="text-sm text-gray-600">{mode === 'column' ? `${value} (${(options.find((o) => o.id === by) || {}).label || by}). ` : ''}One set of answers for all of them. A “Yes” opens the proof to attach.</p>
          </div>
          <SecondaryButton onClick={() => setStep('choose')}>Back</SecondaryButton>
        </div>
        <div className="p-5">{!fields ? <PageLoader label="Loading the form…" /> : (
          <StepForm wide onExplain={explainLegality} fields={fields} answers={answers} onChange={setAnswers} onSubmit={send} submitting={busy} submitLabel={`Save for ${num(chosen)} plot${chosen === 1 ? '' : 's'}`} />
        )}</div>
      </Modal>
    );
  }
  const radio = (id, label) => (
    <label className="flex cursor-pointer items-center gap-2.5 py-1 text-sm text-gray-900">
      <input type="radio" name="legal-pick" className="h-4 w-4 accent-green-700" checked={mode === id} onChange={() => setMode(id)} />{label}
    </label>
  );
  return (
    <Modal label="Fill legality" onClose={onClose}>
      <div className="space-y-4 p-4 sm:p-6">
        <div>
          <p className="font-display text-xl font-semibold text-gray-900">Fill legality</p>
          <p className="mt-1 text-sm text-gray-600">Choose the plots first; one form then answers them all. Only plots that passed the location and forest checks are here.</p>
        </div>
        <div className="space-y-1 rounded-2xl bg-gray-50 px-4 py-3">
          {radio('all', `All the plots (${num(total)})`)}
          {radio('column', 'The plots sharing a value of a column of your file')}
          {mode === 'column' && (
            <div className="grid gap-2 py-2 pl-7 sm:grid-cols-2">
              <select className={inputCls} value={by} onChange={(e) => setBy(e.target.value)} aria-label="Column">{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
              <select className={inputCls} value={value} onChange={(e) => setValue(e.target.value)} aria-label="Value">{values.map((v) => <option key={v.name} value={v.name}>{v.name} ({num(v.plots)})</option>)}</select>
            </div>
          )}
          {radio('pick', 'Plots I choose one by one')}
          {mode === 'pick' && (
            <div className="space-y-2 py-2 pl-7">
              <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a plot or farmer" aria-label="Find a plot or farmer" />
              <div className="max-h-56 divide-y divide-gray-100 overflow-y-auto rounded-md bg-white">
                {(plots?.data || []).map((r) => (
                  <label key={r.index} className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-green-700" checked={ticked.has(r.index)}
                      onChange={() => setTicked((t) => { const n = new Set(t); if (n.has(r.index)) n.delete(r.index); else n.add(r.index); return n; })} />
                    <span className="font-semibold text-gray-900">{r.ref}</span><span className="text-gray-500">{r.farmer || ''}</span>
                  </label>
                ))}
                {plots && !plots.data.length && <p className="px-3 py-2 text-sm text-gray-500">No plot matches.</p>}
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
          <PrimaryButton onClick={open} disabled={!chosen}>{`Open the form for ${num(chosen)} plot${chosen === 1 ? '' : 's'}`}</PrimaryButton>
        </div>
      </div>
    </Modal>
  );
}

/** Legality (owner, 18 Dec 2026: the tab beside Plots is about legality): every plot with its legality and verdict; a
 *  plot opens its form. Opened from a group's "Fill legality", it shows that group's plots. */
function FarmsTab({ b, setErr, onMap, target, onTarget, onSummary }) {
  const [q, setQ] = useState('');
  const [size, setSize] = useState(25);
  const group = target?.group || '';
  const by = target?.by || '';
  const [fileId, setFileId] = useState('');
  const [chip, setChip] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [farm, setFarm] = useState(null);
  const load = useCallback(() => serviceCall(`${B}/${b.id}/farms?page=${page}&size=${size}&q=${encodeURIComponent(q)}&file_id=${fileId}&filter=${chip}&group=${encodeURIComponent(group)}&by=${encodeURIComponent(by)}&stage=legality`, { quiet: true })
    .then(setData).catch((e) => setErr(e.message)), [b.id, page, size, q, fileId, chip, group, by, setErr]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => { if (!live(b.status)) return undefined; const t = setInterval(load, 8000); return () => clearInterval(t); }, [b.status, load]);
  const reset = (fn) => (v) => { fn(v); setPage(1); };
  const legal = (b.options?.legality || 'none') !== 'none';
  // Only the cards that hold plots (owner, 18 Dec 2026: a card with nothing in it is not needed); Plots always.
  // Plots, Not started, Answered and Signed always; the others when they hold plots (owner, 18 Dec 2026).
  const always = ['', 'legal_not_started', 'legal_answered', 'legal_signed'];
  const cards = legal ? CARDS.filter(([id]) => always.includes(id) || (data?.counts?.[id] || 0) > 0 || chip === id) : CARDS.slice(0, 1);
  const [picking, setPicking] = useState(false);
  // On a phone: the plot, its legality, the next step and its map (owner, 18 Dec 2026: mobile friendly).
  const heads = [['Plot ID', ''], ['Farmer', 'hidden sm:table-cell'], ['File', 'hidden sm:table-cell'], ['Legality', ''], ['Next step', '']];
  // What the plot needs next for its legality (owner, 18 Dec 2026: the Legality tab is about legality, not the forest).
  const stop = (r) => (r.stopped_at || '').split(' › ')[0];
  const next = (r) => {
    if (r.ready) return ['Ready for EU TRACES', 'text-[var(--brand-primary-dark)]', ''];
    if (stop(r) === 'Deforestation') return ['After the ground check', 'text-gray-500', 'Legality opens once Ground check clears the plot.'];
    if (stop(r) === 'Plot of land') return ['Held by its group', 'text-gray-700', r.why];
    if (!r.legality || r.legality.answered === false) return ['Fill the legality form', 'text-amber-800', ''];
    if (stop(r) === 'Sign-off') return ['Waiting for your reviewer to sign', 'text-amber-800', ''];
    return ['Answer or fix', 'text-amber-800', r.why];
  };
  return (
    <div className="space-y-4">
      {!legal && <p className="rounded-2xl bg-gray-50 px-4 py-3 text-sm text-gray-700">Legality is not part of this upload yet. Add it with “Add legality” above; then each plot’s form opens here.</p>}
      {/* From legality to filing (owner, 18 Dec 2026): the plots ready lead to the Summary window, where they are filed. */}
      {legal && (data?.counts?.ready || 0) > 0 && (
        <p className="flex flex-wrap items-center gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-sm text-gray-700">
          <span><span className="font-semibold text-gray-900">{num(data.counts.ready)} plot{data.counts.ready === 1 ? ' is' : 's are'} ready for EU TRACES</span>: legality signed and the forest check passed.</span>
          {onSummary && <button type="button" onClick={onSummary} className="font-semibold text-green-800 hover:underline">File to EU TRACES</button>}
        </p>
      )}
      {legal && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-600">Choose a plot to see its answers, or fill the form for many plots at once.</p>
          <PrimaryButton onClick={() => setPicking(true)}><ClipboardCheck size={15} />Fill legality</PrimaryButton>
        </div>
      )}
      {picking && <LegalityPicker b={b} setErr={setErr} onClose={() => setPicking(false)} onSaved={load} />}
      {group && (
        <p className="flex flex-wrap items-center gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-sm text-gray-700">
          Showing the plots of <span className="font-semibold text-gray-900">{group}</span>. Choose a plot to fill its legality form.
          <button type="button" onClick={() => { onTarget(null); setPage(1); }} className="font-semibold text-green-800 hover:underline">Show every plot</button>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative w-full sm:w-auto sm:min-w-[16rem] sm:max-w-md sm:flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className={`${inputCls} pl-9`} value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Find a plot or farmer" aria-label="Find a plot or farmer" />
        </label>
        {(b.files || []).length > 1 && (
          <select className={`${inlineInputCls}`} value={fileId} onChange={(e) => reset(setFileId)(e.target.value)}>
            <option value="">All files</option>{b.files.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        )}
      </div>
      <div className={`grid grid-cols-2 gap-3 ${{ 7: 'lg:grid-cols-4', 6: 'lg:grid-cols-3 xl:grid-cols-6', 5: 'lg:grid-cols-5', 4: 'lg:grid-cols-4' }[cards.length] || 'lg:grid-cols-3'}`}>
        {cards.map(([id, label, hint, tone]) => (
          <button key={id} type="button" onClick={() => reset(setChip)(id)} aria-pressed={chip === id}
            className={`rounded-2xl px-4 py-3 text-left ${chip === id ? 'bg-gray-200' : 'bg-gray-50 hover:bg-gray-100'}`}>
            <span className={`block text-sm ${chip === id ? 'font-bold text-gray-900' : 'font-semibold text-gray-700'}`}>{label}</span>
            <span className={`block font-display text-2xl font-semibold tabular-nums ${tone}`}>{data ? num(data.counts?.[id || 'all']) : '—'}</span>
            <span className="block text-xs text-gray-500">{hint}</span>
          </button>
        ))}
      </div>
      {!data ? <PageLoader /> : (
        <div className="fi-table-wrap">
          <table className="fi-table">
            <thead><tr>{heads.map(([x, cls]) => <th key={x} className={cls}>{x}</th>)}<th className="!text-right">Report</th></tr></thead>
            <tbody>
              {data.data.map((r) => (
                <tr key={r.index} className={`align-top ${legal && stop(r) !== 'Deforestation' ? 'cursor-pointer' : ''}`} onClick={() => { if (legal && stop(r) !== 'Deforestation') setFarm(r); }}>
                  <td className="font-semibold text-gray-900">{r.ref}</td>
                  <td className="hidden text-gray-700 sm:table-cell">{r.farmer || '—'}</td>
                  <td className="hidden text-gray-600 sm:table-cell">{r.file}</td>
                  <td className={r.legality && r.legality.answered !== false ? word(LEGAL, r.legality.result, 'Started')[1] : 'text-gray-500'}>{r.legality && r.legality.answered === false && r.legality.status !== 'signed' ? 'Not answered yet' : r.legality ? <>{`${r.legality.status === 'signed' ? 'Signed · ' : ''}${word(LEGAL, r.legality.result, 'Started')[0]}`}{r.shared_with > 0 && <span className="block text-xs font-normal text-gray-500">Same answers as {num(r.shared_with)} other plot{r.shared_with === 1 ? '' : 's'}</span>}</> : (!legal ? 'Not part of this upload' : stop(r) === 'Deforestation' ? 'Not yet' : 'Not started')}</td>
                  <td className="max-w-xs"><span className={`font-semibold ${next(r)[1]}`}>{next(r)[0]}</span>{next(r)[2] && <span className="block text-xs text-gray-500">{next(r)[2]}</span>}</td>
                  <td className="!py-1"><ReportIcons onMap={() => onMap(`${B}/${b.id}/map?plot=${r.index}`, `${r.ref}: map`)} /></td>
                </tr>
              ))}
              {!data.data.length && <tr><td colSpan={heads.length + 1} className="text-center text-gray-500 py-8">No plot matches. Choose another card or clear the search.</td></tr>}
            </tbody>
          </table>
          <Pager page={page} size={size} total={data.total} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />
        </div>
      )}
      {farm && <FarmPanel b={b} farm={farm} onClose={() => setFarm(null)} onSaved={load} onMap={onMap} />}
    </div>
  );
}

function FilesTab({ b, setErr, reload }) {
  const [fields, setFields] = useState(null);
  const [open, setOpen] = useState('');
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const answer = async (f) => { setOpen(f.id); setAnswers({}); setNote(''); if (!fields) setFields(await legalFields().catch((e) => { setErr(e.message); return []; })); };
  const send = async (final) => {
    setBusy(true);
    try {
      const r = await serviceCall(`${B}/${b.id}/legality`, { method: 'PUT', quiet: true, body: { answers: await withFiles(changedOnly(final), fields), file_id: open } });
      setNote(r.queued ? `Saving for ${num(r.queued)} farms in the background: the upload says when it is done.` : `Saved for ${num(r.written)} farms.${issuesText(r) ? ` ${issuesText(r)}` : ''}`); setOpen(''); reload();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div className="space-y-4">
      {note && <p className="text-sm text-green-800">{note}</p>}
      <div className="fi-table-wrap">
        <table className="fi-table">
          <thead><tr><th>File</th><th>Kind</th><th className="!text-right">Accepted</th><th className="!text-right">Refused</th><th className="!text-right">Sent twice</th><th /></tr></thead>
          <tbody>{(b.files || []).map((f) => (
            <tr key={f.id}>
              <td className="font-semibold text-gray-900">{f.name}</td><td className="text-xs uppercase text-gray-600">{f.kind}</td>
              <td className="fi-num">{num(f.valid)}</td><td className="fi-num">{num(f.refused)}</td><td className="fi-num">{num(f.duplicates)}</td>
              <td className="text-right">{b.options?.legality && b.options.legality !== 'none' && f.valid > 0 && <button type="button" onClick={() => answer(f)} className="text-sm font-semibold text-green-800 hover:underline whitespace-nowrap">Answer legality for this file</button>}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {open && fields && (
        <Card className="p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between"><p className="font-semibold text-gray-900">Legality for every farm of {b.files.find((f) => f.id === open)?.name}</p>
            <button type="button" onClick={() => setOpen('')} aria-label="Close" className="p-1.5 rounded-lg hover:bg-gray-100"><X size={16} /></button></div>
          <StepForm wide onExplain={explainLegality} fields={fields} answers={answers} onChange={setAnswers} onSubmit={send} submitting={busy} submitLabel="Save for every farm of this file" />
        </Card>
      )}
    </div>
  );
}

/** Legality once for each estate (or farm, or farmer), answered or changed after the upload ran (owner, 11 Dec 2026). */
function GroupLegalityTab({ b, setErr, reload }) {
  const by = b.options?.group_by || 'farmer';
  const unit = unitOf(by);
  const [groups, setGroups] = useState(null);
  const [fields, setFields] = useState(null);
  const [open, setOpen] = useState('');
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => {
    serviceCall(`${B}/${b.id}/group-preview?by=${encodeURIComponent(by)}`, { quiet: true }).then((r) => setGroups(r.all || r.names || [])).catch((e) => setErr(e.message));
  }, [b.id, by, setErr]);
  const answer = async (g) => { setOpen(g); setAnswers({}); setNote(''); if (!fields) setFields(await legalFields().catch((e) => { setErr(e.message); return []; })); };
  const send = async (final) => {
    setBusy(true);
    try {
      const r = await serviceCall(`${B}/${b.id}/legality`, { method: 'PUT', quiet: true, body: { answers: await withFiles(changedOnly(final), fields), group: open, by } });
      setNote(r.queued ? `Saving for ${num(r.queued)} plots of ${open} in the background.` : `Saved for ${num(r.written)} plots of ${open}.${issuesText(r) ? ` ${issuesText(r)}` : ''}`);
      setOpen(''); reload();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  if (open && fields) {
    return (
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="font-semibold text-gray-900">Legality for {open}: every plot of this {unit}</p>
          <SecondaryButton onClick={() => setOpen('')}><ArrowLeft size={15} />All {unit}s</SecondaryButton>
        </div>
        <StepForm wide onExplain={explainLegality} fields={fields} answers={answers} onChange={setAnswers} onSubmit={send} submitting={busy} submitLabel={`Save for every plot of ${open}`} />
      </Card>
    );
  }
  return (
    <div className="space-y-4">
      {note && <p className="text-sm text-green-800">{note}</p>}
      {!groups ? <PageLoader /> : (
        <div className="fi-table-wrap">
          <table className="fi-table">
            <thead><tr><th className="capitalize">{unit}</th><th className="!text-right">Plots</th><th /></tr></thead>
            <tbody>{groups.map((g) => (
              <tr key={g.name}>
                <td className="font-semibold text-gray-900">{g.name}</td><td className="fi-num">{num(g.plots)}</td>
                <td className="text-right"><button type="button" onClick={() => answer(g.name)} className="text-sm font-semibold text-green-800 hover:underline whitespace-nowrap">Answer legality for this {unit}</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const GROUND_CARDS = [
  ['', 'Flagged', 'By the satellite', 'text-red-700', 'all'],
  ['open', 'To decide', 'Evidence to add and a decision', 'text-amber-800', 'open'],
  ['cleared', 'Cleared', 'Confirmed on the ground', 'text-[var(--brand-primary-dark)]', 'cleared'],
  ['excluded', 'Excluded', 'Kept out of EU shipments', 'text-gray-900', 'excluded'],
];

/** Ground check (owner, 18 Dec 2026): its own figures first, then every flagged plot; the plot you choose opens in a
 *  window over the page, with its satellite figures, its evidence and the decision. */
function GroundTab({ b, setErr, onMap }) {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [chip, setChip] = useState('');
  const [picked, setPicked] = useState(null);
  const load = useCallback(() => serviceCall(`${B}/${b.id}/flagged?page=${page}&size=${size}&filter=${chip}`, { quiet: true }).then(setData).catch((e) => setErr(e.message)), [b.id, page, size, chip, setErr]);
  useEffect(() => { load(); }, [load]);
  const pick = (r) => setPicked(r);
  useEffect(() => {
    if (!picked) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setPicked(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [picked]);
  if (!data) return <PageLoader />;
  if (!data.counts?.all && !data.total) return <EmptyState title="Nothing flagged" text="When a plot is flagged on the deforestation map, you check it on the ground here." />;
  const row = (r) => ({ subject: 'upload', subject_id: r.id, label: `${r.farmer ? `${r.farmer} · ` : ''}${r.ref}`, group: r.file, status: r.deforestation.status, area_ha: r.area_ha,
    reason: r.deforestation.reason, forest_2020_pct: r.forest_2020_pct, loss_after_cutoff_ha: r.loss_after_cutoff_ha, loss_year: r.loss_year,
    protected_overlap: r.protected_overlap, checked_at: r.checked_at });
  const c = data.counts || { all: data.total, open: data.open };
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {GROUND_CARDS.map(([id, label, hint, tone, key]) => (
          <button key={id} type="button" onClick={() => { setChip(id); setPage(1); }} aria-pressed={chip === id}
            className={`rounded-2xl px-4 py-3 text-left ${chip === id ? 'bg-gray-200' : 'bg-gray-50 hover:bg-gray-100'}`}>
            <span className={`block text-sm ${chip === id ? 'font-bold text-gray-900' : 'font-semibold text-gray-700'}`}>{label}</span>
            <span className={`block font-display text-2xl font-semibold tabular-nums ${tone}`}>{num(c[key])}</span>
            <span className="block text-xs text-gray-500">{hint}</span>
          </button>
        ))}
        <div className="rounded-2xl bg-gray-50 px-4 py-3">
          <span className="block text-sm font-semibold text-gray-700">Area flagged</span>
          <span className="block font-display text-2xl font-semibold tabular-nums text-gray-900">{c.area_ha != null ? `${Number(c.area_ha).toLocaleString('en-GB', { maximumFractionDigits: 1 })} ha` : '—'}</span>
          <span className="block text-xs text-gray-500">Of the plots flagged</span>
        </div>
      </div>
      <p className="text-sm text-gray-700">The satellite can be wrong, mostly under shade trees. Add what you found at the plot; an admin then clears it or keeps it out of EU shipments.</p>
      {picked && createPortal(
        <div className="fixed inset-0 z-[1100] flex items-start justify-center overflow-y-auto bg-black/40 p-3 sm:p-8" role="dialog" aria-modal="true" aria-label={`Ground check: ${picked.ref}`} onClick={() => setPicked(null)}>
          <div className="w-full max-w-4xl rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-lg border-b border-gray-100 bg-white px-4 py-3 sm:px-5">
              <p className="min-w-0 truncate font-display text-lg font-semibold text-gray-900">Ground check · {picked.farmer ? `${picked.farmer} · ` : ''}{picked.ref}</p>
              {/* On a phone the buttons are icons, so the title keeps its room (owner, 18 Dec 2026: mobile friendly). */}
              <span className="flex shrink-0 gap-2">
                {onMap && <button type="button" onClick={() => onMap(`${B}/${b.id}/map?plot=${picked.index}`, `${picked.ref}: map`)} aria-label="See on the map" title="See on the map"
                  className="inline-flex items-center gap-1.5 rounded-md bg-gray-100 px-2.5 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-200 sm:px-3"><MapIcon size={15} /><span className="hidden sm:inline">See on the map</span></button>}
                <button type="button" onClick={() => setPicked(null)} aria-label="Close" title="Close"
                  className="inline-flex items-center gap-1.5 rounded-md bg-gray-100 px-2.5 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-200 sm:px-3"><X size={15} /><span className="hidden sm:inline">Close</span></button>
              </span>
            </div>
            <div className="px-4 pb-6 pt-5 sm:px-6">
              <GroundDetail bare key={picked.id} row={row(picked)} canDecide onChanged={load}>
                {picked.geometry ? <YearStrip geometry={picked.geometry} areaHa={picked.area_ha} /> : null}
              </GroundDetail>
            </div>
          </div>
        </div>, document.body)}
      <div className="fi-table-wrap">
        <table className="fi-table">
          <thead><tr><th>Plot ID</th><th className="hidden sm:table-cell">Farmer</th><th className="hidden sm:table-cell">File</th><th>Satellite</th><th>Ground</th></tr></thead>
          <tbody>{data.data.map((r) => (
            <tr key={r.id} className={`cursor-pointer ${picked?.id === r.id ? '!bg-gray-100' : ''}`} onClick={() => pick(r)}>
              <td className="font-semibold text-gray-900">{r.ref}</td><td className="hidden text-gray-700 sm:table-cell">{r.farmer || '—'}</td><td className="hidden text-gray-600 sm:table-cell">{r.file}</td>
              <td className={satWord(r.deforestation.status, r.deforestation.reason)[1]}>{satWord(r.deforestation.status, r.deforestation.reason)[0]}</td>
              <td className="text-gray-700">{r.ground ? r.ground[0].toUpperCase() + r.ground.slice(1) : 'To decide'}</td>
            </tr>
          ))}
          {!data.data.length && <tr><td colSpan={5} className="py-8 text-center text-gray-500">No plot here. Choose another card.</td></tr>}
          </tbody>
        </table>
        <Pager page={page} size={size} total={data.total} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />
      </div>
      <p className="text-sm text-gray-500">Choose a plot to see why it was flagged, add evidence and decide. It opens in a window over the page.</p>
    </div>
  );
}

/** A window over the page (owner, 18 Dec 2026): the legality confirmation and form. */
function Modal({ label, wide, children, onClose }) {
  return createPortal(
    <div className="fixed inset-0 z-[1100] flex items-start justify-center overflow-y-auto bg-black/40 p-3 sm:p-8" role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      <div className={`w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} rounded-lg bg-white shadow-xl`} onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>, document.body);
}

/**
 * Legality after the forest check (owner, 8 Dec 2026): an upload sent for deforestation alone can add legality to the
 * farms that passed, paid once for all of them, then answer one form for every one.
 */
function AddLegality({ b, reload, setErr }) {
  const [offer, setOffer] = useState(null);
  const [step, setStep] = useState('offer');          // offer · form · done
  const [fields, setFields] = useState(null);
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [paid, setPaid] = useState(null);         // the receipt, in a window
  const done = b.status === 'done' || b.status === 'running';
  useEffect(() => {
    if (!done) return;
    serviceCall(`${B}/${b.id}/legality/add`, { quiet: true }).then(setOffer).catch(() => setOffer(null));
  }, [b.id, b.status, b.progress?.ready, done]);
  if (step === 'offer' && !(offer?.farms > 0)) return null;
  const q = offer?.quote;
  const short = q && q.cost_minor > q.balance_minor;
  // The quoted total for the farms offered; a share of it if fewer were added.
  const cost = (added) => (q && offer?.farms ? Math.round((q.cost_minor * (added || 0)) / offer.farms) : 0);
  const add = async () => {
    setBusy(true);
    try {
      const r = await serviceCall(`${B}/${b.id}/legality/add`, { method: 'POST', quiet: true });
      setNote(`Legality added for ${num(r.added)} farm${r.added === 1 ? '' : 's'}.`);
      setConfirm(false);
      setPaid(q ? { title: `Legality added for ${num(r.added)} farm${r.added === 1 ? '' : 's'}`, text: 'The form opens next: one set of answers for all of them.',
        lines: [['Paid', naira(cost(r.added))], ['Balance before', naira(q.balance_minor)], ['Balance now', naira(q.balance_minor - cost(r.added))]] } : null);
      setFields(await legalFields());
      setStep('form');
      reload();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const send = async (final) => {
    setBusy(true);
    try {
      const r = await serviceCall(`${B}/${b.id}/legality`, { method: 'PUT', quiet: true, body: { answers: await withFiles(changedOnly(final), fields), file_id: '' } });
      setNote(r.queued ? `Saving for ${num(r.queued)} farms in the background: the upload says when it is done.` : `Saved for ${num(r.written)} farms.${issuesText(r) ? ` ${issuesText(r)}` : ''}`);
      setStep('done');
      reload();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  if (step === 'done') return <span className="self-center text-sm text-green-800">{note}</span>;
  if (step === 'form' && paid) return <DoneNote {...paid} onClose={() => setPaid(null)} />;
  if (step === 'form') {
    return (
      <Modal label="Legality form" wide onClose={() => setStep('done')}>
        <div className="sticky top-0 z-10 flex flex-wrap items-start justify-between gap-3 rounded-t-lg border-b border-gray-100 bg-white px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-green-800">Legality</p>
            <p className="font-display text-xl font-semibold text-gray-900">One form for these farms</p>
            <p className="max-w-2xl text-sm text-gray-600">{note} Answer once for all of them, or later plot by plot in the Legality tab. A “Yes” opens the proof to attach.</p>
          </div>
          <SecondaryButton onClick={() => setStep('done')}>Answer later</SecondaryButton>
        </div>
        <div className="p-5">
          {!fields ? <PageLoader label="Loading the form…" /> : (
            <StepForm wide onExplain={explainLegality} fields={fields} answers={answers} onChange={setAnswers} onSubmit={send} submitting={busy} submitLabel="Save for these farms" />
          )}
        </div>
      </Modal>
    );
  }
  // At the top of the upload (owner, 18 Dec 2026): one green button; the amount and a confirmation in a window first.
  const farms = offer.farms;
  const after = q ? q.balance_minor - q.cost_minor : null;
  return (
    <>
      <SecondaryButton onClick={() => setConfirm(true)}><Check size={15} />Add legality</SecondaryButton>
      {confirm && (
        <Modal label="Add legality" onClose={() => !busy && setConfirm(false)}>
          <div className="space-y-4 p-6">
            <div>
              <p className="font-display text-xl font-semibold text-gray-900">Add legality to {num(farms)} farm{farms === 1 ? '' : 's'}?</p>
              <p className="mt-1 text-sm text-gray-600">The farms that passed the forest check. Farms flagged on the deforestation map are left out; add one later in the Legality tab once it is cleared on the ground.</p>
            </div>
            {q && (
              <dl className="divide-y divide-gray-100 rounded-2xl bg-gray-50 px-4 text-sm">
                {[['Farms', num(farms)], ['Price a farm', naira(q.per_farm_with_deforestation_minor)], ['Total', naira(q.cost_minor)],
                  ['Your wallet balance', naira(q.balance_minor)], ['Balance after', after >= 0 ? naira(after) : '—']].map(([k, v]) => (
                  <div key={k} className="flex justify-between py-2.5"><dt className="text-gray-600">{k}</dt><dd className={`tabular-nums ${k === 'Total' ? 'font-semibold text-gray-900' : 'text-gray-900'}`}>{v}</dd></div>
                ))}
              </dl>
            )}
            {short
              ? <p className="text-sm text-gray-800">Your wallet is short by <span className="font-semibold">{naira(q.cost_minor - q.balance_minor)}</span>. Top it up first, then add legality.</p>
              : <p className="text-sm text-gray-700">Are you sure? {q ? <><span className="font-semibold">{naira(q.cost_minor)}</span> is taken from your wallet when you confirm. </> : ''}Then one form answers all {num(farms)} farm{farms === 1 ? '' : 's'}.</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <SecondaryButton onClick={() => setConfirm(false)} disabled={busy}>Cancel</SecondaryButton>
              <PrimaryButton onClick={add} disabled={busy || short}>{busy ? 'Adding…' : `Yes, add legality${q ? ` for ${naira(q.cost_minor)}` : ''}`}</PrimaryButton>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

/** What to file to EU TRACES (owner, 18 Dec 2026: "one button that brings the choices"): the whole upload, or one group
 *  chosen by a column of the file and its value. A statement is filed for a farm, an estate or the upload. */
function TracesChoice({ b, target, onTarget }) {
  const [options, setOptions] = useState([]);
  const [by, setBy] = useState(target?.by || '');
  const [groups, setGroups] = useState([]);
  useEffect(() => {
    serviceCall(`${B}/${b.id}/group-by`, { quiet: true }).then((r) => {
      const o = r.data || [];
      setOptions(o);
      setBy((cur) => cur || (o.find((x) => x.id === b.options?.group_by) || o[0] || {}).id || 'farmer');
    }).catch(() => {});
  }, [b.id, b.options?.group_by]);
  useEffect(() => {
    if (!by) return;
    serviceCall(`${B}/${b.id}/farmers?size=200&by=${encodeURIComponent(by)}&sort=name`, { quiet: true })
      .then((r) => setGroups((r.data || []).filter((g) => g.plots > (g.skipped || 0)))).catch(() => setGroups([]));
  }, [b.id, by]);
  const one = !!target;
  return (
    <section className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">1. What to file</p>
      <div className="space-y-1 rounded-2xl bg-gray-50 px-4 py-3">
        <label className="flex cursor-pointer items-center gap-2.5 py-1 text-sm text-gray-900">
          <input type="radio" name="traces-what" className="h-4 w-4 accent-green-700" checked={!one} onChange={() => onTarget(null)} />
          The ready plots of the whole upload
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 py-1 text-sm text-gray-900">
          <input type="radio" name="traces-what" className="h-4 w-4 accent-green-700" checked={one}
            onChange={() => groups[0] && onTarget({ group: groups[0].farmer, by })} />
          One farm, estate or group
        </label>
        {one && (
          <div className="grid gap-2 py-2 pl-7 sm:grid-cols-2">
            <select className={inputCls} value={by} aria-label="Column" onChange={(e) => { setBy(e.target.value); onTarget(null); }}>
              {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            <select className={inputCls} value={target?.group || ''} aria-label="Group" onChange={(e) => onTarget({ group: e.target.value, by })}>
              {groups.map((g) => <option key={g.farmer} value={g.farmer}>{g.farmer} ({num(g.plots - (g.skipped || 0))} plot{g.plots - (g.skipped || 0) === 1 ? '' : 's'})</option>)}
            </select>
          </div>
        )}
      </div>
    </section>
  );
}

// The upload's steps in one line at its top (owner, 23 Dec 2026: show the flow, not only in the Summary window).
const RAIL = { location: 'Locations', forest: 'Forest check', fresh: 'Up to date', legality: 'Legality', signoff: 'Signed', credentials: 'EU TRACES' };
// The checks set the first two steps; a plot they refused is fixed by a new upload, not here. So the next step, the one the
// header's main button does, is the first of the others that is not done (live check, 24 Dec 2026: with one plot refused,
// "Locations" stayed the next step for ever and the button never showed).
const CHECKED = ['location', 'forest'];
const nextStepOf = (steps) => !steps?.length ? '' : (steps.find((st) => !st.ok && !CHECKED.includes(st.key))?.key || 'file');
function UploadRail({ r, onStep }) {
  if (!r?.steps?.length) return null;
  const next = nextStepOf(r.steps);
  const steps = r.steps.map((st) => {
    const now = st.key === next;
    const refused = CHECKED.includes(st.key) && !st.ok && st.total > st.done ? `${num(st.total - st.done)} not accepted` : null;
    // No "8 of 15": a bar shows how far the step has got, and one line says it in words.
    const words = st.key === 'credentials' ? (st.ok ? 'Your TRACES login is saved and tested' : 'Add your TRACES login in Account')
      // "Up to date": checked against the newest maps (owner, 26 Dec 2026: "The plot is done" said nothing).
      : st.key === 'fresh' && st.ok ? (st.total > 1 ? `All ${num(st.total)} checked with the latest maps` : 'Checked with the latest maps')
      : st.ok ? (st.total === 1 ? 'The plot is done' : st.total ? `All ${num(st.total)} plots done` : 'Done')
      : refused ? `${num(st.done)} accepted, ${refused}`
      : st.total ? `${num(st.done)} done, ${num(st.total - st.done)} to go` : (now ? 'Next step' : 'Not started');
    return { label: RAIL[st.key] || st.label, done: st.key === 'credentials' ? null : st.done, total: st.key === 'credentials' ? null : st.total,
      text: words,
      state: st.ok || refused ? 'done' : now ? 'now' : 'todo', onClick: onStep };
  });
  return <JourneyRail steps={steps} label="Where the upload stands" />;
}

// startTab: the tab the EUDR overview sent the person to: plots, ground, legality, or file (the filing window).
const START_TAB = { plots: 'farmers', ground: 'ground', legality: 'farms', file: 'farmers' };
function Workspace({ b, reload, note, onBack, forMembers = false, onOpenPage, startTab = '' }) {
  const [bringing, setBringing] = useState(false);          // Add this upload's farmers to the member register
  const [brought, setBrought] = useState(null);
  const [fileTarget, setFileTarget] = useState(null);       // one farm or estate to file on its own
  const [summary, setSummary] = useState(false);            // the Summary window: where the upload stands
  const [filing, setFiling] = useState(startTab === 'file');  // the File to EU TRACES window
  const [tab, setTab] = useState(START_TAB[startTab] || 'farmers');
  const [legalTarget, setLegalTarget] = useState(null);   // the group whose plots the Legality tab shows ("Fill legality")
  const [err, setErr] = useState('');
  const [viewing, setViewing] = useState(null);   // a PDF read on the page
  const [mapping, setMapping] = useState(null);   // plots on the map (a popup)
  const onMap = useCallback((path, title) => setMapping({ path, title }), []);
  const [flagged, setFlagged] = useState(0);       // farms flagged on the deforestation map: the Ground check tab shows only then
  useEffect(() => {
    if (b.options?.deforestation === false || b.status === 'draft') return;
    serviceCall(`${B}/${b.id}/flagged?size=1`, { quiet: true }).then((r) => setFlagged(r.total || 0)).catch(() => {});
  }, [b.id, b.status, b.options?.deforestation, b.progress?.parts_done]);
  const onView = useCallback((path, name, title) => setViewing({ path, name, title: title || name }), []);
  const dl = (path, name) => download(path, name).catch((e) => setErr(e.message));
  // Where the upload stands: the step line, and the header's one main button, the next step (layout approved 24 Dec 2026).
  const [ready, setReady] = useState(null);
  useEffect(() => {
    serviceCall(`${B}/${b.id}/readiness`, { quiet: true }).then(setReady).catch(() => setReady(null));
  }, [b.id, b.status, b.progress?.parts_done]);
  const next = nextStepOf(ready?.steps);
  const legalityOn = Boolean(b.options?.legality && b.options.legality !== 'none');
  const openFiling = () => { setFileTarget(null); setFiling(true); };
  const tenant = localStorage.getItem('fi_tenant') || '';
  const nextStep = live(b.status) || b.status === 'draft' ? null
    : next === 'legality' && legalityOn ? <PrimaryButton onClick={() => setTab('farms')}><ClipboardCheck size={15} />Answer legality</PrimaryButton>
    : next === 'signoff' ? <span className="text-sm text-gray-600">Waiting for your auditor to sign</span>
    : next === 'credentials' && tenant ? <a href={paths.orgAccount(tenant)} className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--brand-primary-dark)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-forest)]">Add your TRACES login</a>
    : next === 'file' ? <PrimaryButton onClick={openFiling}><Send size={15} />File to EU TRACES</PrimaryButton>
    : null;
  const name = b.name || 'Upload';
  return (
    <div className="space-y-5">
      {/* The service layout's page header (approved 24 Dec 2026): the way back, the name, one line of figures, then
          More, Download and one main button, the upload's next step. It stays at the top from a tablet up. */}
      <div className="-mx-4 space-y-3 border-b border-gray-100 bg-white px-4 pb-4 pt-2 sm:sticky sm:top-0 sm:z-30 sm:-mx-10 sm:px-10">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary-dark)] hover:underline"><ArrowLeft size={15} />Uploads</button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-gray-900">{name}</h1>
            <p className="mt-1 text-sm text-gray-600">{b.files.length} file{b.files.length === 1 ? '' : 's'} · {num(b.plots?.all ?? b.progress?.farms)} plots · {b.status_word}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Each action on its own button beside Download (owner, 25 Dec 2026: people do not look inside "More"). */}
            {b.status !== 'draft' && <SecondaryButton onClick={() => { setFileTarget(null); setSummary(true); }}><ListChecks size={15} />Summary</SecondaryButton>}
            <SecondaryButton onClick={() => onMap(`${B}/${b.id}/map`, `${name}: map`)}><MapIcon size={15} />Open the map</SecondaryButton>
            {/* The EUDR passport's uploads feed the member register (owner, 23 Dec 2026: the two must be connected). */}
            {forMembers && (b.plots?.checked || 0) > 0 && <SecondaryButton onClick={() => setBringing(true)}><UserPlus size={15} />Add to members</SecondaryButton>}
            {b.status !== 'draft' && next !== 'file' && <SecondaryButton onClick={openFiling}><Send size={15} />File to EU TRACES</SecondaryButton>}
            <MenuButton label="Download" icon={<Download size={15} />} items={[
              { label: 'Report (PDF)', hint: 'The upload, with its map', icon: <FileText size={16} />, onClick: () => onView(`${B}/${b.id}/summary.pdf`, `eudr_${slug(b.name)}.pdf`, `${name}: summary`) },
              { label: 'Workbook (Excel)', hint: 'Every plot and its reasons', icon: <FileSpreadsheet size={16} />, onClick: () => dl(`${B}/${b.id}/export.xlsx`, `eudr_${slug(b.name)}.xlsx`) },
              // JSON in place of the CSV (owner, 18 Dec 2026): every plot with why, the skipped ones too.
              { label: 'Data (JSON)', hint: 'Every plot with its status and reason', icon: <FileJson size={16} />, onClick: () => dl(`${B}/${b.id}/export.json`, `eudr_${slug(b.name)}.json`) },
              { label: 'EU file (GeoJSON)', hint: 'Only the plots EU TRACES accepts', icon: <Download size={16} />, onClick: () => dl(`${B}/${b.id}/export.geojson`, `eudr_plots_${slug(b.name)}.geojson`) },
            ]} />
            {b.status !== 'draft' && <AddLegality b={b} reload={reload} setErr={setErr} />}
            {nextStep}
          </div>
        </div>
        {/* The figures line only while checks run: then it is the progress (owner, 18 Dec 2026). */}
        {live(b.status) && <Progress b={b} />}
        {b.status === 'waiting_funds' && <p className="text-sm text-gray-800">{b.note || 'The other farms start after you top up.'}</p>}
        {b.status !== 'waiting_funds' && b.note && <p className="text-sm text-gray-700">{b.note}</p>}
      </div>
      {(note || err) && <ErrorNote message={note || err} />}
      <UploadRail r={ready} onStep={() => { setFileTarget(null); setSummary(true); }} />
      <nav className="flex gap-6 overflow-x-auto whitespace-nowrap border-b border-gray-200 sm:gap-8">
        {[['farmers', 'Plots'], ['farms', 'Legality'],
          // Only when needed (owner, 8 Dec 2026): legality answered once per file, and farms flagged on the deforestation map.
          ...(b.options?.legality === 'file' ? [['files', 'Legality per file']] : []),
          ...(b.options?.legality === 'group' ? [['glegal', `Legality per ${unitOf(b.options?.group_by)}`]] : []),
          ...(b.options?.deforestation !== false && flagged > 0 ? [['ground', 'Ground check']] : [])].map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined} className={`-mb-px min-h-[40px] border-b-2 pb-2 text-sm font-semibold ${tab === id ? 'border-[var(--brand-primary-dark)] text-[var(--brand-forest)]' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>{label}</button>
        ))}
      </nav>
      {tab === 'farmers' && <FarmersTab b={b} setErr={setErr} onView={onView} reload={reload} onGo={(id, t) => { setLegalTarget(t || null); setTab(id); }} />}
      {tab === 'farms' && <FarmsTab b={b} setErr={setErr} onMap={onMap} target={legalTarget} onTarget={setLegalTarget} onSummary={() => { setFileTarget(null); setFiling(true); }} />}
      {tab === 'files' && <FilesTab b={b} setErr={setErr} reload={reload} />}
      {tab === 'glegal' && <GroupLegalityTab b={b} setErr={setErr} reload={reload} />}
      {tab === 'ground' && <GroundTab b={b} setErr={setErr} onMap={onMap} />}
      {/* Two windows, two jobs (owner, 18 Dec 2026): Summary says where the upload stands; File to EU TRACES files. */}
      {summary && (
        <Modal label="Summary" wide onClose={() => setSummary(false)}>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-lg border-b border-gray-100 bg-white px-4 py-4 sm:px-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-green-800">Summary</p>
              <p className="font-display text-xl font-semibold text-gray-900">{b.name || 'Upload'}</p>
            </div>
            <button type="button" onClick={() => setSummary(false)} aria-label="Close" className="rounded-md p-2 text-gray-600 hover:bg-gray-100"><X size={18} /></button>
          </div>
          <div className="px-4 pb-6 pt-5 sm:px-6">
            <TracesPanel bare mode="summary" key="summary" b={b} setErr={setErr} onFile={() => { setSummary(false); setFileTarget(null); setFiling(true); }} />
          </div>
        </Modal>
      )}
      {filing && (
        <Modal label="File to EU TRACES" wide onClose={() => setFiling(false)}>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-lg border-b border-gray-100 bg-white px-4 py-4 sm:px-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-green-800">File to EU TRACES</p>
              <p className="font-display text-xl font-semibold text-gray-900">{b.name || 'Upload'}{fileTarget ? ` · ${fileTarget.group}` : ''}</p>
            </div>
            <button type="button" onClick={() => setFiling(false)} aria-label="Close" className="rounded-md p-2 text-gray-600 hover:bg-gray-100"><X size={18} /></button>
          </div>
          <div className="space-y-6 px-4 pb-6 pt-5 sm:px-6">
            <TracesChoice b={b} target={fileTarget} onTarget={setFileTarget} />
            <TracesPanel bare mode="file" key={fileTarget ? `${fileTarget.by}:${fileTarget.group}` : 'all'} b={b} setErr={setErr} target={fileTarget}
              onSummary={() => { setFiling(false); setSummary(true); }} />
          </div>
        </Modal>
      )}
      {viewing && <PdfViewer {...viewing} onClose={() => setViewing(null)} />}
      {mapping && <PlotsMap {...mapping} onClose={() => setMapping(null)} />}
      {bringing && <FromUpload batchId={b.id} onClose={() => setBringing(false)} onDone={(r) => { setBringing(false); setBrought(r); }} />}
      {brought && (
        <DoneNote title="Added to your members"
          text={`${num(brought.members_new)} new member${brought.members_new === 1 ? '' : 's'} and ${num(brought.parcels_new)} parcel${brought.parcels_new === 1 ? '' : 's'} are in your register, each with the result of its check${brought.legality ? ` and ${num(brought.legality)} with ${brought.legality === 1 ? 'its' : 'their'} legality` : ''}. Nothing was charged. The EUDR passport shows them by member.`}
          onClose={() => setBrought(null)} action={onOpenPage ? { label: 'Open the passport', onClick: () => { setBrought(null); onOpenPage('eudr-passport'); } } : undefined} />
      )}
    </div>
  );
}

function Batch({ id, onBack, forMembers, onOpenPage, startTab = '' }) {
  const [b, setB] = useState(null);
  const [err, setErr] = useState('');
  const [receipt, setReceipt] = useState(null);   // what a paid action did and cost, in a window
  const [note, setNote] = useState('');
  const load = useCallback(() => serviceCall(`${B}/${id}`, { quiet: true }).then(setB).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!b || !live(b.status)) return undefined; const t = setInterval(load, 5000); return () => clearInterval(t); }, [b, load]);
  const setup = b && ['draft', 'checking', 'checked'].includes(b.status);
  return (
    <div className="p-4 sm:p-10 space-y-6">
      {(!b || setup) && <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline"><ArrowLeft size={15} />All uploads</button>}
      {err && <ErrorNote message={err} />}
      {!b ? (!err && <PageLoader />) : setup ? (
        <>
          <PageHeader title={b.name || 'New upload'} text="Add your files, check the locations, choose the checks, and fill the legality form once if many farms share it." />
          <Setup b={b} setB={setB} onRan={(n, rc) => { setNote(n); setReceipt(rc || null); load(); }} />
        </>
      ) : <Workspace b={b} reload={load} note={note} onBack={onBack} forMembers={forMembers} onOpenPage={onOpenPage} startTab={startTab} />}
      {receipt && <DoneNote {...receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}

// service: in the EUDR passport ('smallholder-eudr') an upload can be added to the member register; onOpen opens
// another page of the service (the passport, after adding).
export default function EudrBatchesPage({ service, onOpen: onOpenPage }) {
  // An upload chosen or started on the EUDR overview opens here directly (EudrOverview hands its id over).
  const [open, setOpen] = useState(() => {
    const id = sessionStorage.getItem('fi_eudr_open');
    const tab = sessionStorage.getItem('fi_eudr_open_tab') || '';
    sessionStorage.removeItem('fi_eudr_open_tab');
    if (!id) return null;
    sessionStorage.removeItem('fi_eudr_open');
    return { kind: 'batch', id, tab };
  });
  const forMembers = service === 'smallholder-eudr';
  if (open?.kind === 'upload') return <ScreeningReport id={open.id} onBack={() => setOpen(null)} />;
  if (open?.kind === 'batch') return <Batch id={open.id} onBack={() => setOpen(null)} forMembers={forMembers} onOpenPage={onOpenPage} startTab={open.tab || ''} />;
  return <Home onOpen={setOpen} forMembers={forMembers} />;
}
