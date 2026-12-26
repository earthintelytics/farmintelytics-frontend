import { createPortal } from 'react-dom';
// Parts of an upload's page (EudrBatchesPage.jsx), owner 7 Dec 2026: reports read on the page (no need to leave
// FarmIntelytics; they can still be downloaded), the farms grouped by farmer (a farmer with 20 plots is one row, one
// PDF, every plot's issue flagged), and filing the statement to EU TRACES with its answer followed on the page.
import { Fragment, useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, AlertCircle, ClipboardCheck, Download, FileText, FileUp, Info, Map as MapIcon, Search, X } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { Card, ConfirmPay, DoneNote, Field, PageLoader, PrimaryButton, SecondaryButton, FilterSelect } from '../../components/page/PageKit';
import { inputCls, inlineInputCls } from '../../components/page/useLoader';
import { naira, num } from './eudrWords';
import { authed, B, download, live, slug } from './eudrUpload';
import BuyerPackages from './EudrBuyerPackage';
import RecheckNote from './EudrRecheck';

async function blobUrl(path) {
  const res = await authed(path);
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || `Error ${res.status}`);
  return URL.createObjectURL(await res.blob());
}

/** A PDF read on the page; it can still be downloaded from the viewer. */
export function PdfViewer({ path, name, title, wait, onClose, load = blobUrl }) {
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    let made = '';
    const t = setTimeout(() => setSlow(true), 3000);
    load(path).then((u) => { made = u; setUrl(u); }).catch((e) => setErr(e.message)).finally(() => clearTimeout(t));
    return () => { clearTimeout(t); if (made) URL.revokeObjectURL(made); };
  }, [path, load]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  // Drawn on the page itself (owner, 9 Dec 2026): inside the scrolling area the top bar covered Download and the X.
  return createPortal(
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/40 p-4 sm:p-8" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 px-4 py-3">
          <p className="min-w-0 truncate font-semibold text-gray-900">{title}</p>
          <div className="flex shrink-0 gap-2">
            {url && <a href={url} download={name} className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"><Download size={15} />Download</a>}
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-xl p-2 text-gray-600 hover:bg-gray-100"><X size={18} /></button>
          </div>
        </div>
        {err ? <p className="p-6 text-sm text-red-700">{err}</p> : url ? <iframe title={title} src={url} className="w-full flex-1" /> : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
            <PageLoader label="Preparing the report…" />
            {slow && <p className="max-w-sm text-sm text-gray-600">{wait || 'The first time takes a few seconds: each legality report is drawn with its documents. After that it opens at once.'}</p>}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Pages of a table (owner, 18 Dec 2026: "multiple pages management"): where you are, the page numbers around it,
 *  first and last, and the rows a page when onSize is given. */
export function Pager({ page, size, total, onPage, onSize, sizes = [25, 50, 100, 200] }) {
  const last = Math.max(1, Math.ceil(total / size));
  const pages = [...new Set([1, page - 1, page, page + 1, last])].filter((n) => n >= 1 && n <= last).sort((a, x) => a - x);
  const btn = 'min-w-[2rem] rounded-md px-2 py-1 text-sm tabular-nums hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-4 py-3 text-sm text-gray-600">
      <span>{total ? `${num((page - 1) * size + 1)}–${num(Math.min(total, page * size))} of ${num(total)}` : 'None'}</span>
      <span className="flex flex-wrap items-center gap-3">
        {onSize && (
          <label className="flex items-center gap-2">Rows a page
            <select className="rounded-md border border-gray-300 bg-white px-2 py-1 text-sm" value={size} onChange={(e) => onSize(Number(e.target.value))}>
              {sizes.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        )}
        {last > 1 && (
          <span className="flex items-center gap-0.5">
            <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className={btn}><ChevronLeft size={16} className="mx-auto" /></button>
            {pages.map((n, k) => (
              <span key={n} className="flex items-center">
                {k > 0 && n - pages[k - 1] > 1 && <span className="px-1 text-gray-400">…</span>}
                <button type="button" onClick={() => onPage(n)} aria-current={n === page ? 'page' : undefined}
                  className={`${btn} ${n === page ? 'bg-gray-100 font-semibold text-gray-900' : ''}`}>{num(n)}</button>
              </span>
            ))}
            <button type="button" aria-label="Next page" disabled={page >= last} onClick={() => onPage(page + 1)} className={btn}><ChevronRight size={16} className="mx-auto" /></button>
          </span>
        )}
      </span>
    </div>
  );
}

const iconBtn = 'inline-flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-gray-600 hover:bg-gray-100 hover:text-green-800';

/** A plot has its Map (owner, 16 Dec 2026): results are read by farmer, estate or state, in the group's PDF and Excel
 *  workbook; the API gives each plot's JSON. No CSV or JSON for every plot. */
export function ReportIcons({ onMap, onLegality }) {
  return (
    <div className="flex justify-end gap-0.5">
      {onMap && <button type="button" title="See the plot on the map" aria-label="Map" className={iconBtn} onClick={(e) => { e.stopPropagation(); onMap(); }}><MapIcon size={17} /><span className="text-[11px] font-semibold">Map</span></button>}
      {onLegality && <button type="button" title="Fill the plot's legality form" aria-label="Legality" className={iconBtn} onClick={(e) => { e.stopPropagation(); onLegality(); }}><ClipboardCheck size={17} /><span className="text-[11px] font-semibold">Legality</span></button>}
    </div>
  );
}

// ── Farmers ────────────────────────────────────────────────────────────────────────────────────────────────────
// One row of filters with their counts (layout approved 24 Dec 2026), in place of five tiles and a "Show" list.
// [filter, label, key of its count in data.counts, explanation]
const FARMER_FILTERS = [
  ['', 'All groups', 'all', 'Every group of the upload'],
  ['not_ready', 'Not ready', 'not_ready', 'At least one plot is not ready yet'],
  ['ready', 'All plots passed', 'ready', 'Passed the location and forest checks'],
  ['issues', 'With issues', 'issues', 'At least one plot stopped or with an error'],
  ['flagged', 'Flagged on the map', 'flagged', 'At least one plot flagged on the deforestation map'],
  ['errors', 'Plot errors', 'errors', 'At least one plot failed the basic topological check'],
];
/** A plot problem in a few words for the table; the full sentence opens with the group. */
const shortWhy = (why) => {
  const t = String(why || '').replace(/^(Error|Warning):\s*/i, '').split(/[.:(]/)[0].trim();
  return t ? t.charAt(0).toLowerCase() + t.slice(1) : 'an error';
};
/** The short labels of a group's result, most serious first, each with its colour. */
function resultLabels(g) {
  const out = [];
  if (g.flagged) out.push([`${num(g.flagged)} flagged on the map`, 'text-red-700']);
  if (g.skipped) out.push([`${num(g.skipped)} refused: ${shortWhy(g.skipped_why)}`, 'text-red-700']);
  Object.entries(g.stopped_at || {}).filter(([k]) => k !== 'Deforestation' || !g.flagged)
    .forEach(([k, n]) => out.push([`${num(n)} stopped at ${k.toLowerCase()}`, 'text-amber-800']));
  if ((g.far || []).length) out.push([`${num(g.far.length)} far from the others`, 'text-amber-800']);
  if (g.checking) out.push([`${num(g.checking)} being checked`, 'text-gray-600']);
  if (!out.length) out.push(['All passed', 'text-[var(--brand-primary-dark)]']);
  return out;
}
const SORTS = [['name', 'Name'], ['work', 'Most work first'], ['area', 'Largest area'], ['plots', 'Most plots']];
/** The upload's plots by group (farmer, estate, the plot's own ID...): one row each, with filters, sorting and pages
 *  (owner, 18 Dec 2026); a group's plots are read in its JSON and on the map. */
export function FarmersTab({ b, setErr, reload, onView, onGo }) {
  const [by, setBy] = useState(b.options?.group_by || 'farmer');   // as chosen when the upload was set up
  const whole = b.options?.plot_of_land_by || '';
  const [saving, setSaving] = useState(false);
  const [options, setOptions] = useState([{ id: 'farmer', label: 'Farmer' }]);
  useEffect(() => { serviceCall(`${B}/${b.id}/group-by`, { quiet: true }).then((r) => setOptions(r.data || [])).catch(() => {}); }, [b.id]);
  const byLabel = (options.find((o) => o.id === by) || options[0]).label;
  const [q, setQ] = useState('');
  const [chip, setChip] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [sort, setSort] = useState('name');
  const [data, setData] = useState(null);
  const [open, setOpen] = useState('');     // the group whose details (the full sentences) are open
  const load = useCallback(() => serviceCall(`${B}/${b.id}/farmers?page=${page}&size=${size}&q=${encodeURIComponent(q)}&filter=${chip}&by=${encodeURIComponent(by)}&sort=${sort}`, { quiet: true })
    .then(setData).catch((e) => setErr(e.message)), [b.id, page, size, q, chip, by, sort, setErr]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => { if (!live(b.status)) return undefined; const t = setInterval(load, 10000); return () => clearInterval(t); }, [b.status, load]);
  const reset = (fn) => (v) => { fn(v); setPage(1); };
  const qs = (g) => `group=${encodeURIComponent(g.farmer)}&by=${encodeURIComponent(by)}`;
  const json = (g) => download(`${B}/${b.id}/export.json?${qs(g)}`, `${slug(g.farmer)}_eudr.json`).catch((x) => setErr(x.message));
  const pdf = (g) => onView?.(`${B}/${b.id}/summary.pdf?${qs(g)}`, `${slug(g.farmer)}_eudr.pdf`, `${g.farmer}: report`);
  // An issue links to where it is fixed (owner, 18 Dec 2026: "find ways to link things").
  const link = 'text-left underline decoration-dotted underline-offset-2 hover:decoration-solid';
  // One plot to a row (each plot id its own group): the Plots column is always 1 and Passed says what Result says.
  const single = !!data?.data?.length && data.data.every((g) => g.plots === 1);
  const cols = single ? 4 : 6;
  // Something more to say than the result: a problem in full, where it is fixed, or plots still being checked.
  const more = (g) => Boolean(g.flagged || g.skipped || g.checking || (g.far || []).length
    || Object.keys(g.stopped_at || {}).some((k) => k !== 'Deforestation' || !g.flagged));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative block min-w-[14rem] max-w-md flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className={`${inputCls} pl-9`} value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder={`Find a ${byLabel.toLowerCase()}`} aria-label={`Find a ${byLabel.toLowerCase()}`} />
        </label>
        {options.length > 1 && (
          <label className="flex items-center gap-2 whitespace-nowrap text-sm text-gray-700">Group by
            <select className={`${inlineInputCls}`} value={by} onChange={(e) => reset(setBy)(e.target.value)}>
              {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </label>
        )}
        <label className="flex items-center gap-2 whitespace-nowrap text-sm text-gray-700">Sort by
          <select className={`${inlineInputCls}`} value={sort} onChange={(e) => reset(setSort)(e.target.value)}>
            {SORTS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {/* An estate as one plot of land (EUDR Art. 2(28)): its parcels are ready, and filed, only together. */}
        {(by === 'place' || by.startsWith('attr:')) && (
          <label className="flex items-center gap-2 text-sm text-gray-700" title="EUDR Article 2(28): land within one property, assessed as a whole. One parcel not ready holds every parcel of the same group, and the group is filed to EU TRACES whole or not at all.">
            <input type="checkbox" className="h-4 w-4 accent-green-700" disabled={saving} checked={whole === by}
              onChange={async (e) => {
                setSaving(true);
                try { await serviceCall(`${B}/${b.id}/plot-of-land`, { method: 'PUT', quiet: true, body: { by: e.target.checked ? by : '' } }); await load(); reload?.(); }
                catch (x) { setErr(x.message); }
                setSaving(false);
              }} />
            Each {byLabel.toLowerCase()} is one farm
          </label>
        )}
      </div>
      {whole && whole !== by && (
        <p className="text-xs text-gray-600">Set for this upload: each {(options.find((o) => o.id === whole)?.label || 'group').toLowerCase()} is one farm, ready only when all its plots are.</p>
      )}
      <FilterSelect label="Show" value={chip} onChange={(id) => reset(setChip)(id)}
        options={FARMER_FILTERS.map(([id, label, key]) => [id, label, data?.counts?.[key]])} />
      {data?.data?.some((g) => (g.far || []).some((x) => x.swap_km != null && x.swap_km <= 50)) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-sm">
          <p className="text-gray-700">Some plots appear to have their latitude and longitude swapped. Download them with the coordinates corrected, then add the file as a new upload to check them again.</p>
          <SecondaryButton onClick={() => download(`${B}/${b.id}/swapped.geojson`, `${slug(b.name)}_swapped_fixed.geojson`).catch((x) => setErr(x.message))}><Download size={15} />Corrected file</SecondaryButton>
        </div>
      )}
      {!data ? <PageLoader /> : (
        <div className="fi-table-wrap">
          <table className="fi-table">
            <thead><tr><th>{byLabel}</th>{!single && <th className="!text-right">Plots</th>}<th className="!text-right">Area (ha)</th>{!single && <th className="!text-right" title="Passed the basic topological check and the forest check">Passed</th>}<th>Result</th><th className="!text-right">Report</th></tr></thead>
            <tbody>
              {data.data.map((g) => (
                <Fragment key={g.farmer}>
                  <tr className="align-top">
                    <td className="font-semibold text-gray-900">
                      {g.farmer}
                      {g.files.length > 1 && <span className="block text-xs font-normal text-gray-600">{g.files.length} files</span>}
                    </td>
                    {!single && <td className="fi-num">{num(g.plots)}</td>}
                    <td className="fi-num">{g.area_ha}</td>
                    {!single && <td className="fi-num">
                      {/* A small bar and the count passed, not "3 of 5" (owner, 24 Dec 2026) */}
                      <span className="inline-flex items-center justify-end gap-2" title={`${num(g.ready)} of ${num(g.plots)} plots passed`}>
                        <span className="h-1.5 w-14 overflow-hidden rounded-full bg-gray-200" aria-hidden="true"><span className="block h-full rounded-full bg-[var(--brand-primary)]" style={{ width: `${g.plots ? (100 * g.ready) / g.plots : 0}%` }} /></span>
                        <span className={`font-semibold ${g.ready === g.plots ? 'text-[var(--brand-primary-dark)]' : 'text-gray-700'}`}>{g.ready === g.plots ? 'All' : num(g.ready)}</span>
                      </span>
                    </td>}
                    <td className="text-sm">
                      {/* The result opens the full explanation, and only when there is something to explain (owner, 26 Dec
                          2026: the arrow on every row was not needed; "All passed" has nothing more to say). */}
                      {more(g) ? (
                        <button type="button" onClick={() => setOpen(open === g.farmer ? '' : g.farmer)} aria-expanded={open === g.farmer}
                          title={open === g.farmer ? 'Hide the details' : 'Show what this means and where it is fixed'} className="text-left">
                          {resultLabels(g).map(([text, tone]) => <span key={text} className={`block font-semibold ${tone} underline decoration-dotted underline-offset-2 hover:decoration-solid`}>{text}</span>)}
                        </button>
                      ) : resultLabels(g).map(([text, tone]) => <span key={text} className={`block font-semibold ${tone}`}>{text}</span>)}
                    </td>
                    <td className="!py-1">
                      <div className="flex justify-end gap-0.5">
                        {/* PDF and JSON per group; EU TRACES is one button above the table, with its choices (owner, 18 Dec 2026). */}
                        <button type="button" className={iconBtn} title="This group's report (PDF)" onClick={(e) => { e.stopPropagation(); pdf(g); }}><FileText size={17} /><span className="text-[11px] font-semibold">PDF</span></button>
                        <button type="button" className={iconBtn} title="This group's result as JSON: every plot with its status, reason and confidence" onClick={(e) => { e.stopPropagation(); json(g); }}><FileText size={17} /><span className="text-[11px] font-semibold">JSON</span></button>
                      </div>
                    </td>
                  </tr>
                  {open === g.farmer && more(g) && (
                    <tr className="bg-[var(--band-grey-soft)]">
                      <td colSpan={cols} className="text-sm">
                        <div className="max-w-3xl space-y-1.5 py-1">
                          {g.flagged ? <button type="button" onClick={() => onGo?.('ground')} className={`block font-semibold text-red-700 ${link}`}>{num(g.flagged)} flagged on the deforestation map: open Ground check to confirm them on the ground.</button> : null}
                          {g.skipped ? <p className="text-red-700">{g.skipped === 1 ? g.skipped_why : `${num(g.skipped)} plots with errors. For example: ${g.skipped_why}`}</p> : null}
                          {Object.entries(g.stopped_at || {}).filter(([k]) => k !== 'Deforestation' || !g.flagged).map(([k, n]) => <p key={k} className="text-amber-800">{num(n)} plot{n === 1 ? '' : 's'} stopped at {k.toLowerCase()}.</p>)}
                          {(g.far || []).map((x) => (
                            <p key={x.index} className="text-amber-800">{x.ref} is {num(x.km)} km from {x.from === 'upload' ? 'the other plots of the upload' : 'the other plots of this group'}.{x.swap_km != null && x.swap_km <= 50
                              ? ` With latitude and longitude swapped back, it is ${num(x.swap_km)} km from them, so the coordinates are probably swapped in the file.`
                              : ' Check its coordinates.'}</p>
                          ))}
                          {g.checking ? <p className="text-gray-600">{num(g.checking)} being checked by satellite.</p> : null}
                          <p className="text-gray-600">Each plot's result is in this group's JSON and report, and on the map.</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {!data.data.length && <tr><td colSpan={cols} className="py-8 text-center text-gray-500">No group matches. Choose another filter or clear the search.</td></tr>}
            </tbody>
          </table>
          <Pager page={page} size={size} total={data.total} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />
        </div>
      )}
    </div>
  );
}

// ── EU TRACES ──────────────────────────────────────────────────────────────────────────────────────────────────
const HS = { cocoa: ['1801', 'Cocoa beans, whole or broken, raw or roasted'], coffee: ['0901', 'Coffee, not roasted'], rubber: ['4001', 'Natural rubber'],
  oil_palm: ['1207', 'Palm nuts and kernels'], soya: ['1201', 'Soya beans'], cattle: ['0102', 'Live cattle'], wood: ['4403', 'Wood in the rough'] };
const DDS_TONE = { AVAILABLE: 'text-[var(--brand-primary-dark)]', SUBMITTED: 'text-amber-800', SENDING: 'text-amber-800', REJECTED: 'text-red-700', failed: 'text-red-700', WITHDRAWN: 'text-gray-500' };

/** File the due diligence statement of the upload's ready farms to EU TRACES, check first, then follow the EU's answer. */
/** "Can I submit this to EU TRACES?" (owner, 11 Dec 2026): each step the EU needs, ticked or with what is left. */
function Readiness({ r }) {
  if (!r) return null;
  // Each step a row: a tick or a mark, what it is and what to do, and how far it is (owner, 18 Dec 2026: the Summary
  // window designed well; no boxes inside boxes, no outlines).
  return (
    <ul className="divide-y divide-gray-100">
      {r.steps.map((st) => {
        const share = st.total ? Math.min(1, st.done / st.total) : 0;
        return (
          <li key={st.key} className="flex items-start gap-3 py-3">
            {st.info || (st.advice && !st.ok) ? <Info size={20} className={`mt-0.5 shrink-0 ${st.advice ? 'text-amber-600' : 'text-gray-500'}`} aria-label="For your information" />
              : st.ok ? <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-green-700" aria-label="Done" />
                : <AlertCircle size={20} className="mt-0.5 shrink-0 text-amber-600" aria-label="Left to do" />}
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-gray-900">{st.label}</p>
              {st.todo && <p className="mt-0.5 text-sm text-gray-600">{st.todo}</p>}
              {st.note && <p className="mt-0.5 text-sm text-gray-600">{st.note}</p>}
            </div>
            {st.key !== 'credentials' && st.total > 0 && (
              <div className="w-28 shrink-0 text-right">
                <p className="text-sm tabular-nums text-gray-700">{num(st.done)} of {num(st.total)}</p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-sm bg-gray-200">
                  <div className={`h-full ${st.ok ? 'bg-green-700' : 'bg-[#F2B233]'}`} style={{ width: `${Math.round(share * 100)}%` }} />
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** mode (owner, 18 Dec 2026: Summary and File to EU TRACES must not be alike): "summary" shows where the upload
 *  stands, step by step, with nothing to file; "file" shows whether it can be filed, the filing and the statements
 *  filed, without the steps. Without a mode: both, as a card on a page. */
export function TracesPanel({ b, setErr, target = null, bare = false, mode = '', onSummary = null, onFile = null }) {
  const crop = String(b.crop || b.files?.[0]?.crop || 'cocoa').toLowerCase().replace(' ', '_');
  const [hs, desc] = HS[crop] || ['', ''];
  const legal = (b.options?.legality || 'none') !== 'none';
  const forest = b.options?.deforestation !== false;
  const [open, setOpen] = useState(false);
  // IMPORT by default: goods coming into the EU. In TRACES, EXPORT means goods leaving the EU (owner review, 23 Dec 2026).
  const [form, setForm] = useState({ environment: 'acceptance', activity: 'IMPORT', internal_reference: (b.name || '').slice(0, 50), description: desc, hs_heading: hs,
    commodity: crop, net_weight_kg: '', country_of_activity: '', comment: '', legality_checked_elsewhere: false, deforestation_checked_elsewhere: false });
  const [check, setCheck] = useState(null);
  const [busy, setBusy] = useState('');
  const [list, setList] = useState(null);
  const load = useCallback(() => serviceCall(`${B}/${b.id}/dds`, { quiet: true }).then((r) => setList(r.data || [])).catch(() => setList([])), [b.id]);
  useEffect(() => { load(); }, [load]);
  // Can it be filed? The whole upload, or one farm or estate chosen on its row.
  const [readiness, setReadiness] = useState(null);
  const q = target ? `?group=${encodeURIComponent(target.group)}&by=${encodeURIComponent(target.by)}` : '';
  useEffect(() => {
    serviceCall(`${B}/${b.id}/readiness${q}`, { quiet: true }).then(setReadiness).catch(() => setReadiness(null));
  }, [b.id, b.status, b.progress?.parts_done, q]);
  const ready = readiness?.ready_plots ?? 0;
  // While the EU processes a statement, ask again every 30 seconds.
  useEffect(() => {
    if (!(list || []).some((d) => ['SUBMITTED', 'SENDING'].includes(d.status))) return undefined;
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [list, load]);
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }); setCheck(null); };
  // Filing costs money: asked in a window first, with a receipt after (owner, 18 Dec 2026).
  const [sure, setSure] = useState(false);
  const [filed, setFiled] = useState(null);
  const run = async (dry) => {
    setBusy(dry ? 'check' : 'file'); setErr('');
    try {
      const r = await serviceCall(`${B}/${b.id}/dds${dry ? '?dry_run=true' : ''}`, { method: 'POST', body: { ...form, net_weight_kg: form.net_weight_kg ? Number(form.net_weight_kg) : null, ...(target ? { group: target.group, by: target.by } : {}) } });
      if (dry) {
        setCheck(r);
        if (!r.ready && r.issues?.length) setErr(`It cannot be filed yet. ${r.issues.slice(0, 3).map((i) => i.message).join(' ')}${r.issues.length > 3 ? ` And ${r.issues.length - 3} more, listed under the form.` : ''}`);
      } else {
        setFiled({ title: 'Filed to EU TRACES', text: 'The EU answers with a reference number and a verification number; this panel asks again every 30 seconds while it waits.',
          lines: [['Farms', num(check?.farms)], ['Where', form.environment === 'production' ? 'EU production' : 'EU test system (no legal value)'],
            ...(check?.price_minor ? [['Paid', naira(check.price_minor)]] : [])] });
        setSure(false); setOpen(false); setCheck(null); load();
      }
    } catch (e) { setSure(false); setErr(e.message); } finally { setBusy(''); }
  };
  const Wrap = bare ? 'section' : Card;
  return (
    <Wrap className={bare ? 'space-y-3' : 'p-5 space-y-3'}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {bare && mode === 'file' && <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">2. Can it be filed</p>}
          {bare && mode !== 'file' && <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Where the upload stands</p>}
          <p className={bare ? 'mt-1 font-display text-lg font-semibold text-gray-900' : 'font-semibold text-gray-900'}>
            {!bare ? 'EU TRACES' : !readiness ? 'Checking…' : mode === 'file' ? (ready > 0 ? `${num(ready)} plot${ready === 1 ? '' : 's'} ready to file` : 'Nothing ready to file yet')
              : readiness.ready ? 'Ready to file' : readiness.summary}
            {target && <span className="font-normal text-gray-600"> · {target.group}</span>}
          </p>
          <p className="text-sm text-gray-600">
            {mode === 'summary' ? 'Each step the EU needs before the plots can be filed, how far each one is, and what is left to do.'
              : <>{target ? 'The due diligence statement for this farm or estate alone. ' : 'The due diligence statement for the ready farms of this upload. '}
                It is filed with your operator's own TRACES account, and the operator remains responsible for it.</>}
            {mode === 'file' && readiness && !readiness.ready && onSummary && (
              <button type="button" onClick={onSummary} className="ml-2 font-semibold text-green-800 hover:underline">See what is left in Summary</button>)}
          </p>
        </div>
        {!open && !mode && (readiness?.ready
          ? <PrimaryButton onClick={() => setOpen(true)}><FileUp size={15} />{target ? `File ${target.group} to EU TRACES` : `File ${num(ready)} ready plot${ready === 1 ? '' : 's'} to EU TRACES`}</PrimaryButton>
          : !bare && <span className="rounded-md bg-gray-100 px-3 py-2 text-sm text-gray-600">{readiness ? readiness.summary : 'Checking…'}</span>)}
        {mode === 'summary' && readiness?.ready && onFile && <PrimaryButton onClick={onFile}><FileUp size={15} />File to EU TRACES</PrimaryButton>}
      </div>
      {/* Re-check before shipping (owner, 24 Dec 2026): a deforestation result older than the admin's limit. */}
      <RecheckNote b={b} step={(readiness?.steps || []).find((s) => s.key === 'fresh')} setErr={setErr} onStarted={() => serviceCall(`${B}/${b.id}/readiness${q}`, { quiet: true }).then(setReadiness).catch(() => {})} />
      {!open && mode !== 'file' && <Readiness r={readiness} />}
      {/* Most EU importers file the statement themselves: send them the evidence instead (owner, 24 Dec 2026). */}
      {mode === 'file' && <BuyerPackages b={b} setErr={setErr} target={target} />}
      {sure && check?.ready && (
        <ConfirmPay title="File the statement to EU TRACES?" text={target ? `The statement for ${target.group} alone.` : 'The statement for the ready farms of this upload.'}
          lines={[['Farms', num(check.farms)], ['Where', form.environment === 'production' ? 'EU production' : 'EU test system (no legal value)'],
            ['Your reference', form.internal_reference || '—'], ...(check.price_minor ? [['Price of the statement', naira(check.price_minor), true]] : [])]}
          question={`Are you sure? It is filed with your operator's own TRACES account${check.price_minor ? `, and ${naira(check.price_minor)} is taken from your wallet` : ''}.${form.environment === 'production' ? ' A statement filed to EU production is a legal statement.' : ''}`}
          confirmLabel="Yes, file it" busy={busy === 'file'} onConfirm={() => run(false)} onCancel={() => setSure(false)} />
      )}
      {filed && <DoneNote {...filed} onClose={() => setFiled(null)} />}
      {(open || (mode === 'file' && readiness?.ready)) && (
        <div className={mode === 'file' ? 'space-y-6' : 'space-y-3 rounded-xl bg-gray-50 p-4'}>
          {mode === 'file' && <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">3. The statement</p>}
          <div className={`grid gap-3 ${mode === 'file' ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
            <Field label="Where"><select className={inputCls} value={form.environment} onChange={set('environment')}><option value="acceptance">EU test system (no legal value)</option><option value="production">EU production</option></select>
              {mode === 'file' && <span className="mt-1 block text-xs text-gray-500">{form.environment === 'production' ? 'A legal statement, with the EU’s reference and verification numbers.' : 'To try it first: the EU answers, but the statement has no legal value.'}</span>}</Field>
            <Field label="Activity"><select className={inputCls} value={form.activity} onChange={set('activity')}><option value="IMPORT">Import into the EU</option><option value="EXPORT">Export out of the EU</option><option value="DOMESTIC">Domestic (already in the EU)</option></select></Field>
            <Field label="Your reference"><input className={inputCls} maxLength={50} value={form.internal_reference} onChange={set('internal_reference')} /></Field>
            <Field label="Goods (trade name and type)"><input className={inputCls} maxLength={150} value={form.description} onChange={set('description')} /></Field>
            <Field label="HS heading"><input className={inputCls} value={form.hs_heading} onChange={set('hs_heading')} placeholder="e.g. 1801" /></Field>
            <Field label="Net mass (kg)"><input className={inputCls} inputMode="decimal" value={form.net_weight_kg} onChange={set('net_weight_kg')} /></Field>
            <Field label="EU country of activity (optional)"><input className={inputCls} maxLength={2} value={form.country_of_activity} onChange={set('country_of_activity')} placeholder="e.g. NL" /></Field>
          </div>
          {!forest && (
            <label className="flex items-start gap-2 text-sm text-gray-700">
              <input type="checkbox" className="mt-1" checked={form.deforestation_checked_elsewhere} onChange={set('deforestation_checked_elsewhere')} />
              The deforestation check was not part of this upload: our organisation holds the deforestation evidence for these farms.
            </label>
          )}
          {!legal && (
            <label className="flex items-start gap-2 text-sm text-gray-700">
              <input type="checkbox" className="mt-1" checked={form.legality_checked_elsewhere} onChange={set('legality_checked_elsewhere')} />
              Legality was not part of this upload: our organisation holds the legality evidence for these farms.
            </label>
          )}
          {mode === 'file' && <p className="border-t border-gray-100 pt-5 text-xs font-semibold uppercase tracking-wide text-gray-500">4. Check and file</p>}
          {check && (check.ready
            ? <p className="text-sm text-green-800">The statement meets the EU rules: {num(check.farms)} plot{check.farms === 1 ? '' : 's'}{check.price_minor ? `, ${naira(check.price_minor)} for the statement` : ''}.</p>
            : <ul className="list-disc pl-5 text-sm text-red-700">{check.issues.slice(0, 8).map((i, n) => <li key={n}>{i.message}</li>)}</ul>)}
          <div className="flex flex-wrap gap-2">
            <SecondaryButton onClick={() => run(true)} disabled={!!busy}>{busy === 'check' ? 'Checking…' : mode === 'file' ? 'Check the statement' : 'Check first'}</SecondaryButton>
            <PrimaryButton onClick={() => setSure(true)} disabled={!!busy || !check?.ready}>{mode === 'file' ? 'File to EU TRACES' : 'File to TRACES'}</PrimaryButton>
            {mode !== 'file' && <SecondaryButton onClick={() => { setOpen(false); setCheck(null); }} disabled={!!busy}>Cancel</SecondaryButton>}
          </div>
          {mode === 'file' && !check && <p className="text-xs text-gray-500">Check the statement first: it is tested against the EU’s own rules, and the price is shown before anything is paid.</p>}
        </div>
      )}
      {mode !== 'summary' && (list || []).length > 0 && (
        <div className={mode === 'file' ? 'space-y-2 border-t border-gray-100 pt-5' : ''}>
        {mode === 'file' && <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Statements filed</p>}
        <div className="fi-table-wrap">
          <table className="fi-table">
            <thead><tr><th>Filed</th><th>Where</th><th>Status</th><th>Reference number</th><th>Verification number</th><th className="!text-right">Farms</th></tr></thead>
            <tbody>{list.map((d) => (
              <tr key={d.id}>
                <td className="whitespace-nowrap">{d.created_at.slice(0, 16).replace('T', ' ')}</td>
                <td>{d.environment === 'production' ? 'EU production' : 'EU test system'}</td>
                <td className={`font-semibold ${DDS_TONE[d.status] || 'text-gray-700'}`}>{d.status === 'SUBMITTED' ? 'Sent: waiting for the EU' : d.status}
                  {d.rejection_reason && <span className="block text-xs font-normal text-red-700">{d.rejection_reason}</span>}
                  {d.errors?.[0] && <span className="block text-xs font-normal text-red-700">{d.errors[0].message}</span>}</td>
                <td className="font-mono">{d.reference_number || '–'}</td>
                <td className="font-mono">{d.verification_number || '–'}</td>
                <td className="fi-num">{num(d.plots?.length)}</td>
              </tr>))}</tbody>
          </table>
        </div>
        </div>
      )}
    </Wrap>
  );
}
