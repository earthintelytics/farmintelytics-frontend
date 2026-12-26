/**
 * The carbon balance of a project, built like FAO's EX-ACT and easier than its workbook (owner, 25 Dec 2026): bring a
 * file or describe the project, the assistant fills the tables in and asks for what is missing, then the balance comes
 * back by module and by gas, with the project against the baseline, as a PDF and an EX-ACT style workbook.
 *
 * In the Carbon estimator a balance counts hectares of one site; in Group carbon (service "carbon-groups") it is
 * written per hectare of each crop the members grow and counted for every member, then added up per group
 * (backend monitoring/router/carbon_balance.py, monitoring/services/exact).
 *
 * Each step is its own page, kept in the address (?cb_new, ?cb), so Back goes back a step (as Farm checks do).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Calculator, ChevronDown, ChevronRight, Download, FileSpreadsheet, FileText, Plus, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend } from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import { PageHeader, Card, ErrorNote, EmptyState, PrimaryButton, SecondaryButton, Field, PageLoader, FigureValue, bigNum } from '../../components/page/PageKit';
import { inputCls } from '../../components/page/useLoader';
import MenuButton from '../../components/page/MenuButton';
import { useConfirm } from '../../components/ConfirmProvider';
import { PdfViewer } from '../services/eudrUploadParts';
import HelpTip from '../../components/page/HelpTip';
import { carbonWord } from './carbonGlossary';
import { useCarbonApi } from './carbonApi';

/** Whether the organisation has the Carbon survey app (its licence tick, given by the team at onboarding). */
const surveyLicensed = () => { try { return (JSON.parse(localStorage.getItem('fi_allowed_modules') || '[]') || []).includes('carbon-survey'); } catch { return false; } };

ChartJS.register(BarElement, CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend);

const B = '/carbon/balance';
const STORE = '#2D6A2C';
const EMIT = '#B45309';
const GREY = '#9CA3AF';
const MODULES = [['land_use_change', 'Land-use change'], ['annual', 'Annual crops'], ['perennial', 'Tree crops and agroforestry'],
  ['rice', 'Flooded rice'], ['grassland', 'Grassland management'], ['degradation', 'Forest degradation'],
  ['organic_soils', 'Drained organic soils'], ['livestock', 'Livestock'], ['inputs', 'Inputs and energy']];
// What each table is for, shown above it.
const MODULE_HELP = {
  land_use_change: 'Land that changes use: forest cleared, cropland planted with trees, degraded land restored. Its vegetation, litter and soil carbon are counted.',
  annual: 'Each system with its tillage and carbon input (the IPCC multiplies them) or its improved practices. A change of practice is two systems: the old one goes to 0 with the project, the new one takes its land.',
  perennial: 'Cocoa, oil palm, rubber, orchards and crops with trees. Land coming into a system grows its carbon; land leaving it loses it.',
  rice: 'Rice grown in standing water. Upland rice belongs under Annual crops.',
  grassland: 'Grazing land by its state: degraded, nominal or improved. Soil carbon moves with the management over 20 years.',
  degradation: 'Forest that loses or regains trees without changing use: the share of its carbon lost now, without and with the project.',
  organic_soils: 'Peat or swamp soils that are drained: they lose carbon and give off nitrous oxide every year they stay drained. Rewetting stops it.',
  livestock: 'Animals by kind and number. Tier 1 uses the IPCC tables; Tier 2 (cattle, buffalo, sheep) counts from each animal\u2019s weight, milk, growth and feed (Details).',
};
// The word behind each module, column and field: its (?) shows it, and opens it in the Glossary (carbonGlossary.js).
const MODULE_WORD = { land_use_change: 'luc', annual: 'stock_factors', perennial: 'tree_crops', rice: 'rice_methane', grassland: 'grassland',
  degradation: 'degradation', organic_soils: 'organic_soil', livestock: 'enteric', inputs: 'fertiliser_n2o' };
const COLUMN_WORD = { 'area.without': 'without', 'area.with': 'with', 'head.without': 'without', 'head.with': 'with', without: 'without', with: 'with',
  'timing.with': 'timing', tillage: 'tillage', carbon_input: 'carbon_input', practices: 'practices', burning: 'burning', from: 'luc',
  kind: 'tree_crops', state: 'grassland', 'level.start': 'degradation', use: 'organic_soil', tier: 'tier', water: 'rice_methane', fire: 'burning' };
const Tip = ({ k }) => (carbonWord(k) ? <HelpTip word={carbonWord(k)} className="ml-0.5" /> : null);
const TABS = [['result', 'Result'], ['todo', 'To do'], ['tables', 'Tables'], ['data', 'Bring data'], ['method', 'Method']];
const GASES = [['co2', 'Carbon dioxide'], ['ch4', 'Methane'], ['n2o', 'Nitrous oxide']];
const ACCEPT = '.xlsx,.xlsm,.csv,.docx,.txt,.md';
const ACCEPT_DATA = '.xlsx,.xlsm,.csv,.tsv,.geojson,.json,.kml,.zip';

/** Tonnes of CO2 equivalent, signed, readable from 0.05 to millions. */
const tco2 = (v) => {
  if (v == null || Number.isNaN(Number(v))) return '–';
  const x = Number(v);
  const a = Math.abs(x);
  if (a < 0.005) return '0';   // nothing in a module: 0, not 0.00 beside whole tonnes
  const s = a >= 100000 ? bigNum(a) : a >= 100 ? Math.round(a).toLocaleString() : a >= 1 ? a.toFixed(1) : a.toFixed(2);
  return `${x < 0 ? '−' : ''}${s}`;
};
const said = (v) => (v == null ? '' : v < 0 ? 'stored or avoided' : v > 0 ? 'emitted' : 'no change');
const when = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const clone = (o) => JSON.parse(JSON.stringify(o ?? {}));
function setIn(obj, path, value) {
  const out = clone(obj);
  const parts = path.split('.');
  let cur = out;
  parts.slice(0, -1).forEach((k, i) => {
    const key = Array.isArray(cur) ? Number(k) : k;
    if (cur[key] == null) cur[key] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    cur = cur[key];
  });
  cur[Array.isArray(cur) ? Number(parts.at(-1)) : parts.at(-1)] = value;
  return out;
}
const getIn = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[Array.isArray(o) ? Number(k) : k]), obj);
const num = (v) => (v === '' || v == null ? null : Number(v));

function usePlace() {
  const [params, setParams] = useSearchParams();
  const place = { isNew: params.get('cb_new') === '1', id: params.get('cb') || '' };
  const go = useCallback((next) => {
    setParams((p) => {
      const q = new URLSearchParams(p);
      ['cb_new', 'cb'].forEach((k) => q.delete(k));
      if (next.isNew) q.set('cb_new', '1');
      if (next.id) q.set('cb', next.id);
      return q;
    });
    window.scrollTo({ top: 0 });
  }, [setParams]);
  // Leaving for another page of the service takes the balance out of the address, so a refresh opens that page.
  useEffect(() => () => {
    const q = new URLSearchParams(window.location.search);
    if (!q.has('cb') && !q.has('cb_new')) return;
    q.delete('cb'); q.delete('cb_new');
    const rest = q.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${rest ? `?${rest}` : ''}`);
  }, []);
  return [place, go];
}

function Trail({ onList, here }) {
  return (
    <nav aria-label="Where you are" className="flex flex-wrap items-center gap-2 text-sm">
      <button type="button" onClick={onList} className="inline-flex items-center gap-1.5 font-semibold text-[var(--brand-primary-dark)] hover:underline"><ArrowLeft size={15} />Carbon balances</button>
      <ChevronRight size={14} className="text-gray-400" /><span className="font-semibold text-gray-900">{here}</span>
    </nav>
  );
}

export default function CarbonBalancePage({ service = 'carbon-estimator' }) {
  const api = useCarbonApi();
  const group = service === 'carbon-groups';
  const [place, go] = usePlace();
  const [options, setOptions] = useState(null);
  const [items, setItems] = useState(null);
  const [err, setErr] = useState('');
  const [picked, setPicked] = useState([]);
  const [deleting, setDeleting] = useState(false);
  const confirm = useConfirm();
  const load = useCallback(() => api.call(`${B}?service=${service}`).then((d) => setItems(d.items || [])).catch((e) => setErr(e.message)), [api, service]);
  useEffect(() => { load(); api.call(`${B}/options?service=${service}`).then(setOptions).catch((e) => setErr(e.message)); }, [api, load, service]);
  const toList = () => { go({}); load(); };
  const wrap = (child) => <div className="w-full px-4 py-6 sm:px-6 lg:px-8 2xl:px-10">{child}</div>;

  if (place.isNew) return wrap(<NewBalance service={service} options={options} onList={toList} onMade={(id) => go({ id })} />);
  if (place.id) return wrap(<BalanceView id={place.id} service={service} options={options} onList={toList} />);

  // Deleting removes each balance and the files kept with it (owner, 2 Dec 2026: what is deleted goes from the server too).
  const removePicked = async () => {
    const n = picked.length;
    if (!n || !(await confirm(`Delete ${n === 1 ? 'this carbon balance' : `these ${n} carbon balances`}? Each one's project, the file brought with it and its results are removed from the server for good.`, { typed: true, action: 'Delete' }))) return;
    setDeleting(true); setErr('');
    try { await api.call('/carbon/balances/delete', { method: 'POST', body: { ids: picked } }); setPicked([]); await load(); } catch (e) { setErr(e.message); } finally { setDeleting(false); }
  };
  const done = (items || []).filter((x) => x.status === 'done');
  const stored = done.reduce((a, x) => a + Math.min(0, x.summary?.total || 0), 0);
  const area = done.reduce((a, x) => a + (x.summary?.area_ha || 0), 0);
  return wrap(
    <div className="space-y-6">
      <PageHeader title={group ? 'Project balance' : 'Carbon balance'}
        text={items?.length ? '' : (group
          ? 'The carbon balance of a project for your members, built like FAO EX-ACT: written once per hectare of each crop, counted for every member and added up per group.'
          : 'The carbon balance of a project before it starts, built like FAO EX-ACT: bring the client\u2019s plan or describe it, answer what is missing, then send them the report and the workbook.')}
        actions={<PrimaryButton onClick={() => go({ isNew: true })}><Plus size={16} />New balance</PrimaryButton>} />
      {err && <ErrorNote message={err} onRetry={load} />}
      {!err && items === null && <PageLoader />}
      {items && items.length === 0 && (
        <EmptyState title="No carbon balance yet"
          text="Bring a project plan in Excel, CSV or Word, or describe it in your own words. The assistant fills the tables in, asks only for what is missing, and the balance comes with a report and a workbook."
          action={<PrimaryButton onClick={() => go({ isNew: true })}><Plus size={16} />New balance</PrimaryButton>} />
      )}
      {items && items.length > 0 && <>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {[['Balances', bigNum(items.length), '#475569', `${done.length.toLocaleString()} calculated`],
            ['Stored or avoided', tco2(stored), STORE, 't CO2e, all calculated balances'],
            ['Hectares', bigNum(Math.round(area)), '#2563EB', ''],
            ['Drafts', bigNum(items.length - done.length), '#475569', 'still to calculate']].map(([l, v, c, n]) => (
            <div key={l} className="rounded-2xl bg-gray-50 p-5">
              <p className="fi-tone text-sm font-semibold" style={{ color: c }}>{l}</p>
              <FigureValue value={v} className="mt-2" />
              {n && <p className="mt-1 text-xs text-gray-600">{n}</p>}
            </div>
          ))}
        </div>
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
              <th className="w-10"><input type="checkbox" aria-label="Choose every balance" className="h-4 w-4 accent-[var(--brand-primary-dark)]"
                checked={picked.length > 0 && picked.length === items.length} onChange={(e) => setPicked(e.target.checked ? items.map((x) => x.id) : [])} /></th>
              <th>Balance</th><th>Made</th><th className="!text-right">Hectares</th><th className="!text-right">Balance, t CO2e</th><th className="!text-right">Per ha a year</th><th className="!text-right">Open</th>
            </tr></thead>
            <tbody>
              {items.map((x) => (
                <tr key={x.id} className="cursor-pointer" onClick={() => go({ id: x.id })}>
                  <td onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Choose ${x.name}`} className="h-4 w-4 accent-[var(--brand-primary-dark)]"
                    checked={picked.includes(x.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, x.id] : p.filter((y) => y !== x.id)))} /></td>
                  <td><span className="font-semibold text-gray-900">{x.name}</span>{x.status !== 'done' && <span className="ml-2 text-xs font-semibold text-gray-500">Draft</span>}</td>
                  <td className="whitespace-nowrap text-gray-700">{when(x.created_at)}</td>
                  <td className="fi-num">{x.summary?.area_ha != null ? Number(x.summary.area_ha).toLocaleString(undefined, { maximumFractionDigits: 1 }) : '–'}</td>
                  <td className="fi-num font-semibold" style={{ color: x.summary?.total < 0 ? STORE : x.summary?.total > 0 ? EMIT : undefined }}>{x.status === 'done' ? tco2(x.summary?.total) : '–'}</td>
                  <td className="fi-num">{x.status === 'done' ? tco2(x.summary?.per_ha_year) : '–'}</td>
                  <td className="text-right"><span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary-dark)]">Open<ArrowRight size={15} /></span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>}
    </div>,
  );
}

/** A new balance: words and/or a file, and where it is. Nothing is counted until the person has checked the draft. */
function NewBalance({ service, options, onList, onMade }) {
  const api = useCarbonApi();
  const group = service === 'carbon-groups';
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [where, setWhere] = useState(group ? 'members' : 'estate');
  const [farmId, setFarmId] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [groupId, setGroupId] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const estates = options?.estates || [];
  // Group carbon counts the register's parcels: with none yet, say so before anyone writes the project.
  const noMembers = group && !!options && !(options.groups || []).some((g) => Number(g.members) > 0);
  const submit = async () => {
    setBusy(true); setErr('');
    const fd = new FormData();
    fd.append('service', service);
    fd.append('name', name.trim());
    fd.append('text', text.trim());
    if (file) fd.append('file', file);
    if (where === 'estate' && farmId) fd.append('farm_id', farmId);
    if (where === 'point' && lat && lon) { fd.append('lat', lat); fd.append('lon', lon); }
    if (group && groupId) fd.append('group_id', groupId);
    try { const d = await api.call(B, { method: 'POST', form: fd }); onMade(d.id); } catch (e) { setErr(e.message); setBusy(false); }
  };
  const canGo = !busy && (text.trim() || file || group || farmId || (lat && lon));
  return (
    <div className="space-y-6">
      <Trail onList={onList} here="New balance" />
      <PageHeader title="New carbon balance" text="Tell us about the project: the assistant fills the EX-ACT tables in from your words or your file, then asks only for what is still missing." />
      {err && <ErrorNote message={err} />}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-5">
        <Card className="!rounded-2xl p-6 space-y-5">
          <h3 className="font-display text-lg font-semibold text-gray-900">1. The project</h3>
          <Field label="Name" hint="For your list and the report, for example Cocoa agroforestry, Ondo.">
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={200} placeholder="Name of the project" />
          </Field>
          <Field label="In your own words" hint="What the land is now, what the project changes and on how many hectares, practices, fertiliser, rice water, fuel. Say what would happen without the project if you know.">
            <textarea className={`${inputCls} min-h-[180px]`} value={text} onChange={(e) => setText(e.target.value)} maxLength={20000}
              placeholder={group ? 'Our cocoa farmers will plant shade trees on all their cocoa over 3 years, stop burning maize residues and use 100 kg of NPK 15-15-15 per hectare instead of none…'
                : '500 ha of maize, ploughed and burnt after harvest. The project brings no-till and keeps residues on 300 ha over 4 years, and turns 50 ha of degraded land into cocoa agroforestry…'} />
          </Field>
          <div>
            <span className="block text-sm font-semibold text-gray-800 mb-1.5">Or bring a file</span>
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-gray-300 bg-white px-5 py-5 hover:border-[var(--brand-primary-dark)]">
              <Upload size={20} className="text-gray-500" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-gray-900">{file ? file.name : 'Excel, CSV, Word or text'}</span>
                <span className="block text-xs text-gray-600">Our Excel form (read exactly), an EX-ACT workbook, a project plan, a survey of farms: up to 8 MB.</span>
              </span>
              {file && <button type="button" onClick={(e) => { e.preventDefault(); setFile(null); }} className="text-gray-500 hover:text-gray-900" aria-label="Remove the file"><X size={16} /></button>}
              <input type="file" accept={ACCEPT} className="sr-only" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </label>
            <button type="button" onClick={() => api.download(`/carbon/balance-form.xlsx?service=${service}`, 'carbon-balance-form.xlsx').catch((e) => setErr(e.message))}
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary-dark)] hover:underline">
              <FileSpreadsheet size={15} />No file yet? Download the Excel form to fill, or to take to the field
            </button>
          </div>
        </Card>
        <Card className="!rounded-2xl p-6 space-y-5">
          <h3 className="font-display text-lg font-semibold text-gray-900">2. Where</h3>
          <p className="text-sm text-gray-600">The location tells the climate zone and the soil type. You can change them afterwards.</p>
          {group ? (
            <Field label="Members" hint={noMembers
              ? 'Your register has no members with parcels yet. Add them under Smallholder, Members and parcels: you can describe the project now and calculate once they are in.'
              : 'Their parcels give the land per crop; their middle point gives the climate and soil.'}>
              <select className={inputCls} value={groupId} onChange={(e) => setGroupId(e.target.value)}>
                <option value="">All groups</option>
                {(options?.groups || []).filter((g) => g.id != null).map((g) => <option key={g.id} value={g.id}>{g.name} · {g.members} members · {Number(g.area_ha).toLocaleString()} ha</option>)}
              </select>
            </Field>
          ) : (
            <>
              <Field label="The site">
                <select className={inputCls} value={where} onChange={(e) => setWhere(e.target.value)}>
                  <option value="estate">One of our estates</option>
                  <option value="point">A point on the map</option>
                  <option value="none">I will pick the climate and soil</option>
                </select>
              </Field>
              {where === 'estate' && (
                <Field label="Estate" hint={estates.length ? 'Its boundary gives the place and the hectares.' : 'No estate boundary is uploaded yet: use a point instead.'}>
                  <select className={inputCls} value={farmId} onChange={(e) => setFarmId(e.target.value)} disabled={!estates.length}>
                    <option value="">Choose an estate</option>
                    {estates.map((e) => <option key={e.farm_id} value={e.farm_id}>{e.name}</option>)}
                  </select>
                </Field>
              )}
              {where === 'point' && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Latitude"><input className={inputCls} inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="7.25" /></Field>
                  <Field label="Longitude"><input className={inputCls} inputMode="decimal" value={lon} onChange={(e) => setLon(e.target.value)} placeholder="5.19" /></Field>
                </div>
              )}
            </>
          )}
          {group && options?.crops?.length > 0 && <p className="text-sm text-gray-700">Crops on the members' parcels: <span className="font-semibold">{options.crops.map((c) => c.replace(/_/g, ' ')).join(', ')}</span>.</p>}
        </Card>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <PrimaryButton onClick={submit} disabled={!canGo}><Sparkles size={16} />{busy ? 'Reading your project…' : (text.trim() || file ? 'Read it and fill the tables' : 'Start with empty tables')}</PrimaryButton>
        <SecondaryButton onClick={onList}>Cancel</SecondaryButton>
        {busy && <span className="text-sm text-gray-600">This takes up to a minute for a long file.</span>}
      </div>
    </div>
  );
}

/** One balance: the result when calculated, the questions still open, and the project's tables to correct. */
function BalanceView({ id, service, options, onList }) {
  const api = useCarbonApi();
  const group = service === 'carbon-groups';
  const [surveyOn] = useState(surveyLicensed);
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [viewing, setViewing] = useState(null);
  const [more, setMore] = useState('');
  const [moreFile, setMoreFile] = useState(null);
  const [proposal, setProposal] = useState(null);
  const [tab, setTab] = useState('');
  const [opened, setOpened] = useState([]);      // modules added on the Tables page, shown before they have rows saved
  const [matching, setMatching] = useState(null);
  // The dashboard scrolls inside its own panel, not the window: back to the top of the balance by scrolling it into view.
  const topRef = useRef(null);
  const toTop = () => topRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  const take = (d) => { setData(d); setDraft(clone(d.project)); setDirty(false); setOpened([]); };
  const load = useCallback(() => api.call(`${B}/${id}`).then(take).catch((e) => setErr(e.message)), [api, id]);
  useEffect(() => { load(); }, [load]);
  const edit = (path, value) => { setDraft((p) => setIn(p, path, value)); setDirty(true); };
  // reading: the notes of a reading the person keeps, so "How the assistant read your project" shows that reading.
  const save = async (project = draft, reading = undefined) => {
    setBusy('save'); setErr('');
    try { take(await api.call(`${B}/${id}`, { method: 'PUT', body: reading ? { project, reading } : { project } })); setProposal(null); return true; } catch (e) { setErr(e.message); return false; } finally { setBusy(''); }
  };
  const calculate = async () => {
    if (dirty && !(await save())) return;
    setBusy('calc'); setErr('');
    try { take(await api.call(`${B}/${id}/calculate`, { method: 'POST' })); setTab('result'); toTop(); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  const readMore = async () => {
    setBusy('read'); setErr('');
    const fd = new FormData();
    fd.append('text', more.trim());
    if (moreFile) fd.append('file', moreFile);
    try { setProposal(await api.call(`${B}/${id}/read`, { method: 'POST', form: fd, quiet: true })); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  const readFile = async (f) => {
    setBusy('file'); setErr(''); setMatching(null); setProposal(null);
    const fd = new FormData();
    fd.append('file', f);
    try {
      const d = await api.call(`${B}/${id}/file`, { method: 'POST', form: fd });
      if (d.kind === 'form') setProposal(d);
      else setMatching({ ...d, maps: Object.fromEntries((d.tables || []).map((t) => [t.id, { ...(t.mapping || {}) }])) });
    } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  if (err && !data) return <div className="space-y-6"><Trail onList={onList} here="Carbon balance" /><ErrorNote message={err} onRetry={load} /></div>;
  if (!data || !draft || !options) return <PageLoader />;
  const blocking = (data.issues || []).filter((x) => x.blocking);
  const notes = (data.issues || []).filter((x) => !x.blocking && !x.ask);
  // Figures measured on the land that replace a default (the agroforestry carbon of shaded cocoa): asked, never required.
  const optional = (data.issues || []).filter((x) => !x.blocking && x.ask && x.path);
  const r = data.status === 'done' ? data.result : null;
  const tabs = TABS.filter(([k]) => k !== 'result' || r);
  const shown = tabs.some(([k]) => k === tab) ? tab : (r ? 'result' : blocking.length ? 'todo' : 'tables');
  const keep = async (p) => { if (await save(p.proposal.project, { notes: p.notes || [], unclear: p.unclear || [] })) { setMore(''); setMoreFile(null); setMatching(null); } };
  return (
    <div ref={topRef} className="space-y-6 pb-24 scroll-mt-4">
      <Trail onList={onList} here={data.name} />
      <PageHeader title={data.name}
        text={r ? `Calculated ${when(data.calculated_at)}. Change the project and calculate again at any time.` : blocking.length ? 'A draft: answer what is still missing (To do), then calculate.' : 'A draft: check the tables, then calculate.'}
        actions={<div className="flex flex-wrap items-center gap-3">
          {r && <MenuButton label="Download" icon={<Download size={15} />} items={[
            { label: 'Report (PDF)', hint: 'The designed report, read on the page', icon: <FileText size={15} />, onClick: () => setViewing({ path: `${B}/${id}/report.pdf`, name: `carbon-balance-${id.slice(0, 8)}.pdf`, title: `${data.name}: report`, wait: 'The first time takes a few seconds while the report is drawn.' }) },
            { label: 'Workbook (Excel)', hint: 'Every input, factor and figure, sheet by sheet like EX-ACT', icon: <FileSpreadsheet size={15} />, onClick: () => api.download(`${B}/${id}/workbook.xlsx`, `carbon-balance-${id.slice(0, 8)}.xlsx`).catch((e) => setErr(e.message)) },
          ]} />}
          <PrimaryButton onClick={calculate} disabled={!!busy || blocking.length > 0}><Calculator size={16} />{busy === 'calc' ? 'Calculating…' : r && !dirty ? 'Calculate again' : 'Calculate'}</PrimaryButton>
        </div>} />
      {/* The balance in pages, not one long scroll (owner, 26 Dec 2026). */}
      <div role="tablist" aria-label="Carbon balance pages" className="flex flex-wrap gap-1 border-b border-gray-200">
        {tabs.map(([k, label]) => (
          <button key={k} role="tab" type="button" aria-selected={shown === k} onClick={() => { setTab(k); toTop(); }}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${shown === k ? 'border-[var(--brand-primary-dark)] text-[var(--brand-primary-dark)]' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>
            {label}
          </button>
        ))}
      </div>
      {err && <ErrorNote message={err} />}

      {shown === 'result' && r && <Result r={r} group={group} />}

      {shown === 'todo' && (
        <div className="space-y-6">
          {blocking.length > 0 ? (
            <Card className="!rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-gray-900">Still needed before calculating</h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {blocking.map((q) => <Question key={q.id} q={q} value={q.path ? getIn(draft, q.path) : undefined} onChange={(v) => edit(q.path, v)} />)}
              </div>
              {dirty && <PrimaryButton onClick={() => save()} disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save the answers'}</PrimaryButton>}
            </Card>
          ) : (
            <Card className="!rounded-2xl p-6"><p className="text-sm text-gray-700">Nothing is missing: check the tables if you wish, then calculate.</p></Card>
          )}
          {optional.length > 0 && (
            <Card className="!rounded-2xl p-6 space-y-4">
              <div>
                <h3 className="flex items-center gap-1 font-display text-lg font-semibold text-gray-900">Your own figures<Tip k="own_figures" /></h3>
                <p className="mt-1 text-sm text-gray-600">Optional. Measured on your land, a figure replaces the default and the report says it is yours.</p>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {optional.map((q) => <Question key={q.id} q={q} value={getIn(draft, q.path)} onChange={(v) => edit(q.path, v)} />)}
              </div>
            </Card>
          )}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {(notes.length > 0 || data.assumptions?.length > 0) && (
              <Card className="!rounded-2xl p-6 space-y-2">
                <h3 className="font-display text-base font-semibold text-gray-900">Good to know</h3>
                <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
                  {[...(data.assumptions || []), ...notes.map((n) => n.message)].map((n) => <li key={n}>{n}</li>)}
                </ul>
              </Card>
            )}
            {(data.reading?.notes?.length > 0 || data.reading?.unclear?.length > 0 || data.reading?.message) && (
              <Card className="!rounded-2xl p-6 space-y-3">
                <h3 className="font-display text-base font-semibold text-gray-900">How your project was read</h3>
                {data.reading.message && <p className="text-sm text-gray-700">{data.reading.message}</p>}
                {data.reading.notes?.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">{data.reading.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
                {data.reading.unclear?.length > 0 && <>
                  <p className="text-sm font-semibold text-gray-900">It could not tell</p>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">{data.reading.unclear.map((n) => <li key={n}>{n}</li>)}</ul>
                </>}
              </Card>
            )}
          </div>
        </div>
      )}

      {shown === 'tables' && (
        <div className="space-y-6">
          <SiteYears draft={draft} edit={edit} options={options} group={group} />
          {MODULES.filter(([m]) => (draft[m] || []).length > 0 || opened.includes(m)).map(([m, title]) => (
            <Rows key={m} module={m} title={m === 'inputs' ? 'Inputs and energy, each year' : title} draft={draft} options={options} group={group}
              setDraft={(p) => { setDraft(p); setDirty(true); }}
              help={m === 'inputs' ? (group ? 'Per hectare of the crop, each year: kg of nutrient (not of fertiliser), litres of fuel, kWh.' : 'For the whole project, each year: tonnes of nutrient (not of fertiliser), litres of fuel, MWh of electricity.') : MODULE_HELP[m]} />
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <MenuButton label="Add a module" icon={<Plus size={15} />} items={MODULES.filter(([m]) => !(draft[m] || []).length && !opened.includes(m)).map(([m, title]) => ({
              label: title, hint: (MODULE_HELP[m] || '').split(':')[0], onClick: () => { setDraft((p) => ({ ...p, [m]: [...(p[m] || []), clone(NEW_ROW[m])] })); setDirty(true); setOpened((o) => [...o, m]); },
            }))} />
            <span className="text-sm text-gray-600">Only the modules your project uses are shown.</span>
          </div>
        </div>
      )}

      {shown === 'data' && (
        <div className="space-y-6">
          {(proposal || matching?.proposal) && (
            <ProposalCard p={matching?.proposal || proposal} busy={busy} onKeep={keep} onLeave={() => { setProposal(null); setMatching((m) => (m ? { ...m, proposal: null } : m)); }} />
          )}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <Card className="!rounded-2xl p-6 space-y-3">
              <h3 className="flex items-center gap-1 font-display text-base font-semibold text-gray-900">1. The Excel form<Tip k="excel_form" /></h3>
              <p className="text-sm text-gray-600">A sheet for each part of the project, with a list to pick from in every column. Fill it in the office, or print it and take it to the field: one row per farm or plot.</p>
              <SecondaryButton onClick={() => api.download(`/carbon/balance-form.xlsx?service=${service}`, 'carbon-balance-form.xlsx').catch((e) => setErr(e.message))}><FileSpreadsheet size={15} />Download the form</SecondaryButton>
            </Card>
            <Card className="!rounded-2xl p-6 space-y-3">
              <h3 className="flex items-center gap-1 font-display text-base font-semibold text-gray-900">2. Bring a file<Tip k="matching" /></h3>
              <p className="text-sm text-gray-600">The filled form is read as it is. Any other spreadsheet, CSV or map file (GeoJSON, KML, zipped shapefile): you match its columns to the form, or let the assistant match them, before anything is read.</p>
              <label className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-[var(--brand-primary-dark)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-forest)] ${busy ? 'pointer-events-none opacity-60' : ''}`}>
                <Upload size={15} />{busy === 'file' ? 'Reading the file…' : 'Choose a file'}
                <input type="file" accept={ACCEPT_DATA} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) readFile(f); }} />
              </label>
            </Card>
            <Card className="!rounded-2xl p-6 space-y-3">
              <h3 className="font-display text-base font-semibold text-gray-900">3. Tell the assistant</h3>
              <textarea className={`${inputCls} min-h-[90px]`} value={more} onChange={(e) => setMore(e.target.value)} maxLength={8000} placeholder="The rice stays in the field 120 days; we keep 40 goats and will have 60…" />
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-gray-100 px-4 text-sm font-semibold text-gray-800 hover:bg-gray-200">
                  <Upload size={15} />{moreFile ? moreFile.name.slice(0, 22) : 'A document'}
                  <input type="file" accept={ACCEPT} className="sr-only" onChange={(e) => setMoreFile(e.target.files?.[0] || null)} />
                </label>
                <PrimaryButton onClick={readMore} disabled={!!busy || (!more.trim() && !moreFile)}><Sparkles size={15} />{busy === 'read' ? 'Reading…' : 'Read it'}</PrimaryButton>
              </div>
            </Card>
          </div>
          {group && (
            <Card className="!rounded-2xl p-6 space-y-2">
              <h3 className="flex items-center gap-1 font-display text-base font-semibold text-gray-900">4. The field survey, farm by farm<Tip k="field_survey" /></h3>
              <p className="text-sm text-gray-600">In the FarmIntelytics phone app, the Carbon survey app takes each member's farm in turn: its GPS point, how the land is prepared, the residues, trees, fertiliser, fuel and animals, without signal if need be. A member with a survey is counted from it: where their land starts, what they use and keep now; the project's changes above apply from there. The others are counted from the project alone.</p>
              {/* Switched on by the FarmIntelytics team at onboarding (owner, 26 Dec 2026): its own licence tick. */}
              {!surveyOn && <p className="text-sm font-semibold text-gray-800">The Carbon survey is not switched on for your organisation yet. The FarmIntelytics team switches it on: ask us and your field agents will find it in the phone app.</p>}
            </Card>
          )}
          {matching?.tables && <Matching m={matching} setM={setMatching} id={id} busy={busy} setBusy={setBusy} setErr={setErr} onProposal={toTop} />}
        </div>
      )}

      {shown === 'method' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <Card className="!rounded-2xl p-6 space-y-3 text-sm text-gray-700">
            <h3 className="font-display text-base font-semibold text-gray-900">How it is counted</h3>
            <p>Every word on these pages, with why it matters and how it is worked out, is in the Glossary: tap a (?) beside it, or open the Glossary from the menu.</p>
            <p>Every row is counted twice, as the land, the animals and the inputs would go without the project and with it, year by year; the balance is the difference. Negative means carbon stored or emissions avoided.</p>
            <p>Defaults come from the IPCC 2006 Guidelines (Tier 1, and Tier 2 for livestock where you give the animals' details), Smith et al. (2008) and Lal (2004), as EX-ACT uses them; each one is listed with its table in the workbook. Your own measured figures replace them.</p>
            <ul className="list-disc space-y-1 pl-5">{(options.limits || []).map((x) => <li key={x}>{x}</li>)}</ul>
          </Card>
          <Card className="!rounded-2xl p-6 space-y-3 text-sm text-gray-700">
            <h3 className="font-display text-base font-semibold text-gray-900">Sources</h3>
            <ul className="list-disc space-y-1 pl-5">{(options.sources || []).map((x) => <li key={x.name}><span className="font-semibold">{x.name}</span>: {x.measures}.</li>)}</ul>
          </Card>
        </div>
      )}

      {dirty && (
        <div className="fixed inset-x-0 bottom-0 z-[900] bg-white shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
          <div className="mx-auto flex w-full items-center justify-end gap-3 px-6 py-3">
            <span className="mr-auto text-sm font-semibold text-gray-700">You have changes not saved yet.</span>
            <SecondaryButton onClick={() => { setDraft(clone(data.project)); setDirty(false); setOpened([]); }}>Undo</SecondaryButton>
            <PrimaryButton onClick={() => save()} disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save changes'}</PrimaryButton>
          </div>
        </div>
      )}
      {viewing && <PdfViewer {...viewing} load={api.blobUrl} onClose={() => setViewing(null)} />}
    </div>
  );
}

/** What a reading or a file would change, kept only when the person says so. */
function ProposalCard({ p, busy, onKeep, onLeave }) {
  return (
    <Card className="!rounded-2xl p-6 space-y-3">
      {p.message ? <p className="text-sm text-gray-700">{p.message}</p> : <>
        <h3 className="font-display text-base font-semibold text-gray-900">Proposed changes to the tables</h3>
        <ul className="list-disc pl-5 text-sm text-gray-700">{(p.changes?.length ? p.changes : ['No change to the tables']).map((c) => <li key={c}>{c}</li>)}</ul>
        {p.notes?.length > 0 && <ul className="list-disc pl-5 text-xs text-gray-600">{p.notes.map((c) => <li key={c}>{c}</li>)}</ul>}
        <div className="flex gap-3">
          <PrimaryButton onClick={() => onKeep(p)} disabled={!!busy}>Keep these changes</PrimaryButton>
          <SecondaryButton onClick={onLeave}>Leave it</SecondaryButton>
        </div>
      </>}
    </Card>
  );
}

/** A file's tables: each column matched to a field of the form (by its name, by the person, or by the assistant). */
function Matching({ m, setM, id, busy, setBusy, setErr, onProposal }) {
  const api = useCarbonApi();
  const groups = useMemo(() => {
    const out = {};
    (m.fields || []).forEach((f) => { (out[f.module] = out[f.module] || []).push(f); });
    return out;
  }, [m.fields]);
  const label = Object.fromEntries([['site', 'Site'], ...MODULES]);
  const setCol = (t, col, key) => setM((x) => ({ ...x, maps: { ...x.maps, [t]: { ...(x.maps[t] || {}), [col]: key || undefined } } }));
  const askAi = async (t) => {
    setBusy(`ai:${t}`); setErr('');
    try {
      const d = await api.call(`${B}/${id}/file/suggest`, { method: 'POST', body: { file: m.file, table: t } });
      setM((x) => ({ ...x, maps: { ...x.maps, [t]: { ...(x.maps[t] || {}), ...(d.mapping || {}) } }, aiNotes: { ...(x.aiNotes || {}), [t]: [d.message, ...(d.notes || [])].filter(Boolean) } }));
    } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  const apply = async () => {
    setBusy('apply'); setErr('');
    const mappings = Object.fromEntries(Object.entries(m.maps).map(([t, mp]) => [t, Object.fromEntries(Object.entries(mp).filter(([, v]) => v))]));
    try { const d = await api.call(`${B}/${id}/file/apply`, { method: 'POST', body: { file: m.file, mappings } }); setM((x) => ({ ...x, proposal: d })); onProposal?.(); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  return (
    <Card className="!rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-gray-900">Match the columns of {m.name}</h3>
          <p className="mt-1 text-sm text-gray-600">Each column goes to one field of the form, or nowhere. Rows of the same system are added up when they are read.</p>
        </div>
        <div className="flex gap-3">
          <SecondaryButton onClick={() => setM(null)}>Close</SecondaryButton>
          <PrimaryButton onClick={apply} disabled={!!busy || !Object.values(m.maps).some((mp) => Object.values(mp).some(Boolean))}>{busy === 'apply' ? 'Reading…' : 'Read these columns'}</PrimaryButton>
        </div>
      </div>
      {m.tables.map((t) => (
        <div key={t.id} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-gray-900">{t.sheet} <span className="font-normal text-gray-600">· {t.rows.toLocaleString()} row{t.rows === 1 ? '' : 's'}{t.geo ? ' · plots on the map, each with its area' : ''}</span></p>
            <SecondaryButton onClick={() => askAi(t.id)} disabled={!!busy}><Sparkles size={15} />{busy === `ai:${t.id}` ? 'Matching…' : 'Let the assistant match'}</SecondaryButton>
          </div>
          {(m.aiNotes?.[t.id] || []).length > 0 && <ul className="list-disc pl-5 text-xs text-gray-600">{m.aiNotes[t.id].map((n) => <li key={n}>{n}</li>)}</ul>}
          <div className="fi-table-wrap overflow-x-auto">
            <table className="fi-table">
              <thead><tr><th>Column in the file</th><th>First values</th><th className="min-w-[20rem]">Field of the form</th></tr></thead>
              <tbody>
                {t.columns.map((col) => (
                  <tr key={col}>
                    <td className="font-semibold text-gray-900">{col}</td>
                    <td className="text-xs text-gray-600">{t.sample.map((r) => r[col]).filter((v) => v != null && v !== '').slice(0, 3).map(String).join(' · ') || '–'}</td>
                    <td>
                      <select className={`${inputCls} !h-9`} value={m.maps[t.id]?.[col] || ''} onChange={(e) => setCol(t.id, col, e.target.value)}>
                        <option value="">Not read</option>
                        {Object.entries(groups).map(([mod, list]) => (
                          <optgroup key={mod} label={label[mod] || mod}>{list.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</optgroup>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </Card>
  );
}

function Question({ q, value, onChange }) {
  const a = q.ask || {};
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <p className="text-sm font-semibold text-gray-900">{q.message}</p>
      {a.kind === 'choice' ? (
        <select className={`${inputCls} mt-2`} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
          <option value="">Choose…</option>
          {(a.options || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : a.kind === 'number' ? (
        <div className="mt-2 flex items-center gap-2">
          <input className={inputCls} type="number" min="0" step="any" value={value ?? ''} onChange={(e) => onChange(num(e.target.value))} />
          {a.unit && <span className="shrink-0 text-sm text-gray-600">{a.unit}</span>}
        </div>
      ) : null}
    </div>
  );
}

function SiteYears({ draft, edit, options, group }) {
  const s = draft.site || {};
  const y = draft.years || {};
  const sel = (path, value, list, placeholder) => (
    <select className={inputCls} value={value ?? ''} onChange={(e) => edit(path, e.target.value || null)}>
      <option value="">{placeholder}</option>
      {list.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
  return (
    <Card className="!rounded-2xl p-6 space-y-5">
      <h3 className="font-display text-lg font-semibold text-gray-900">Site and years</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-4">
        <Field label={<span className="inline-flex items-center gap-0.5">Climate<Tip k="climate" /></span>} hint={s.climate_source}>{sel('site.climate', s.climate, options.climates, 'Choose the climate')}</Field>
        <Field label={<span className="inline-flex items-center gap-0.5">Soil<Tip k="soil" /></span>} hint={s.soil_source}>{sel('site.soil', s.soil, options.soils, 'Choose the soil')}</Field>
        <Field label="Region" hint="Sets the forest values.">{sel('site.continent', s.continent, options.continents, 'Choose the region')}</Field>
        <Field label={<span className="inline-flex items-center gap-0.5">Warming potentials<Tip k="co2e" /></span>}>{sel('gwp', draft.gwp, options.gwp, 'IPCC AR6')}</Field>
        <Field label={<span className="inline-flex items-center gap-0.5">Implementation years<Tip k="implementation" /></span>} hint="Changes happen in these years.">
          <input className={inputCls} type="number" min="0" max="30" value={y.implementation ?? ''} placeholder="5" onChange={(e) => edit('years.implementation', num(e.target.value))} />
        </Field>
        <Field label={<span className="inline-flex items-center gap-0.5">Capitalisation years<Tip k="capitalisation" /></span>} hint="Their effects carry on: 20 years in all is usual.">
          <input className={inputCls} type="number" min="0" max="40" value={y.capitalisation ?? ''} placeholder="15" onChange={(e) => edit('years.capitalisation', num(e.target.value))} />
        </Field>
        <Field label={<span className="inline-flex items-center gap-0.5">Your own soil carbon (optional)<Tip k="soc_ref" /></span>} hint="t C per ha, 0-30 cm, from soil samples.">
          <input className={inputCls} type="number" min="0" step="any" value={s.soc_ref ?? ''} onChange={(e) => edit('site.soc_ref', num(e.target.value))} />
        </Field>
        <label className="flex items-center gap-3 self-end pb-3 text-sm font-semibold text-gray-800">
          <input type="checkbox" className="h-4 w-4 accent-[var(--brand-primary-dark)]" checked={!!s.irrigated} onChange={(e) => edit('site.irrigated', e.target.checked)} />
          The land is irrigated
        </label>
      </div>
      {!group && s.farm_name && <p className="text-sm text-gray-600">Estate: <span className="font-semibold text-gray-900">{s.farm_name}</span>{s.area_ha ? ` · ${Number(s.area_ha).toLocaleString()} ha` : ''}</p>}
    </Card>
  );
}

// The columns of each table: [key, label, kind, extra]. Areas are hectares, or shares of the crop land for Group carbon.
function columnsFor(module, options, group) {
  const unit = group ? '%' : 'ha';
  const crops = (options.crops || []).map((c) => ({ value: c, label: c.replace(/_/g, ' ') }));
  const applies = group ? [['applies_to', 'Members\u2019 crop', 'select', crops]] : [];
  const areas = [['area.start', `Now (${unit})`, 'number'], ['area.without', `Without (${unit})`, 'number'], ['area.with', `With (${unit})`, 'number']];
  const timing = [['timing.with', 'Timing with the project', 'select', options.timings]];
  if (module === 'land_use_change') return [['name', 'Row', 'text'], ...applies, ['area_ha', `Area (${unit})`, 'number'], ['from', 'Now', 'select', options.land_uses],
    ['without_to', 'Without the project', 'select', options.land_uses], ['with_to', 'With the project', 'select', options.land_uses],
    ['crop', 'Tree crop', 'text'], ['fire', 'Burnt', 'check'], ...timing];
  if (module === 'annual') return [['name', 'System', 'text'], ...applies, ['crop', 'Crop', 'text'],
    ['tillage', 'Tillage', 'select', options.tillage], ['carbon_input', 'Carbon input', 'select', options.carbon_input],
    ['practices', 'Other practices', 'practices'], ['burning', 'Residues burnt', 'check'], ...areas, ...timing];
  if (module === 'grassland') return [['name', 'Grassland', 'text'], ...applies, ['state', 'Management', 'select', options.grass_states],
    ['high_input', 'Extra inputs', 'check'], ...areas, ...timing];
  if (module === 'degradation') return [['name', 'Forest', 'text'], ...applies, ['area_ha', `Area (${unit})`, 'number'],
    ['level.start', 'Degraded now', 'select', options.degradation], ['level.without', 'Without the project', 'select', options.degradation],
    ['level.with', 'With the project', 'select', options.degradation], ...timing];
  if (module === 'organic_soils') return [['name', 'Drained soil', 'text'], ...applies, ['use', 'Land on it', 'select', options.organic_uses], ...areas, ...timing];
  if (module === 'livestock') return [['name', 'Animals', 'text'], ['species', 'Kind', 'select', options.species],
    ['head.start', group ? 'Now (per farm)' : 'Head now', 'number'], ['head.without', 'Without', 'number'], ['head.with', 'With', 'number'],
    ['tier', 'Tier', 'select', [{ value: 1, label: 'Tier 1 (IPCC tables)' }, { value: 2, label: 'Tier 2 (your animals)' }]], ['details', 'Details', 'details'], ...timing];
  if (module === 'perennial') return [['name', 'System', 'text'], ...applies, ['crop', 'Crop', 'text'],
    ['kind', 'Kind', 'select', [{ value: 'perennial', label: 'Tree crop' }, { value: 'agroforestry', label: 'Agroforestry' }]], ...areas, ...timing];
  if (module === 'rice') return [['name', 'System', 'text'], ...applies, ['days', 'Days a season', 'number'], ['seasons', 'Seasons a year', 'number'],
    ['water', 'Water while growing', 'select', options.rice_water], ['preseason', 'Before the season', 'select', options.rice_preseason],
    ['burning', 'Straw burnt', 'check'], ...areas, ...timing];
  return [['key', 'Input', 'select', options.inputs], ...applies, ['unit', 'Unit', 'unit'], ['start', 'Now', 'number'], ['without', 'Without', 'number'], ['with', 'With', 'number'], ...timing];
}

const NEW_ROW = {
  land_use_change: { name: '', from: '', area_ha: null, without_to: '', with_to: '', fire: false, timing: { without: 'linear', with: 'linear' } },
  annual: { name: '', crop: '', practices: {}, burning: false, area: { start: null, without: null, with: null }, timing: { without: 'linear', with: 'linear' } },
  perennial: { name: '', crop: '', kind: 'perennial', area: { start: null, without: null, with: null }, timing: { without: 'linear', with: 'linear' } },
  rice: { name: '', days: null, seasons: 1, water: '', preseason: '', amendments: [], burning: false, area: { start: null, without: null, with: null }, timing: { without: 'linear', with: 'linear' } },
  inputs: { key: 'other_n', start: null, without: null, with: null, timing: { without: 'linear', with: 'linear' } },
  grassland: { name: '', state: 'nominal', high_input: false, area: { start: null, without: null, with: null }, timing: { without: 'linear', with: 'linear' } },
  degradation: { name: '', area_ha: null, level: { start: '', without: '', with: '' }, timing: { without: 'linear', with: 'linear' } },
  organic_soils: { name: '', use: '', area: { start: null, without: null, with: null }, timing: { without: 'linear', with: 'linear' } },
  livestock: { name: '', species: '', tier: 1, head: { start: null, without: null, with: null }, params: {}, params_with: {}, manure: {}, manure_with: {}, timing: { without: 'linear', with: 'linear' } },
};

// Tier 2 details of an animal row (IPCC 2006 Ch. 10 units), now and with the project.
const PARAMS = [['weight', 'Live weight (kg)'], ['mature_weight', 'Mature weight (kg)'], ['gain', 'Daily gain (kg)'], ['milk', 'Milk (kg a day)'],
  ['fat', 'Milk fat (%)'], ['pregnant', 'Pregnant (%)'], ['work_hours', 'Work (hours a day)'], ['de', 'Feed digestibility (%)'], ['crude_protein', 'Crude protein (%)']];

function LivestockDetails({ row, i, change, options }) {
  const sheep = row.species === 'sheep';
  const feeding = sheep ? options.feeding_sheep : options.feeding;
  const box = 'h-9 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-900 focus:border-[var(--brand-primary-dark)] focus:outline-none';
  const part = (key, title) => (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-gray-900">{title}</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-5">
        {PARAMS.filter(([k]) => !(sheep && ['work_hours', 'gain', 'mature_weight'].includes(k))).map(([k, label]) => (
          <label key={k} className="text-xs font-semibold text-gray-700"><span className="inline-flex items-center gap-0.5">{label}<Tip k={{ de: 'de', crude_protein: 'n_excretion', weight: 'gross_energy', milk: 'gross_energy' }[k]} /></span>
            <input className={`${box} mt-1`} type="number" min="0" step="any" value={(row[key] || {})[k] ?? ''} onChange={(e) => change(i, `${key}.${k}`, num(e.target.value))} />
          </label>
        ))}
        <label className="text-xs font-semibold text-gray-700">Feeding
          <select className={`${box} mt-1`} value={(row[key] || {}).feeding || ''} onChange={(e) => change(i, `${key}.feeding`, e.target.value || null)}>
            <option value="">–</option>{(feeding || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
      </div>
      <p className="flex items-center gap-0.5 text-xs font-semibold text-gray-700">Where the manure goes (% of it)<Tip k="manure_system" /></p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 2xl:grid-cols-6">
        {(options.manure_systems || []).slice(0, 12).map((o) => (
          <label key={o.value} className="text-xs text-gray-700">{o.label}
            <input className={`${box} mt-1`} type="number" min="0" max="100" step="any"
              value={(row[key === 'params' ? 'manure' : 'manure_with'] || {})[o.value] != null ? Math.round(((row[key === 'params' ? 'manure' : 'manure_with'] || {})[o.value]) * 1000) / 10 : ''}
              onChange={(e) => change(i, `${key === 'params' ? 'manure' : 'manure_with'}.${o.value}`, e.target.value === '' ? null : Number(e.target.value) / 100)} />
          </label>
        ))}
      </div>
    </div>
  );
  return (
    <div className="space-y-5 rounded-2xl bg-gray-50 p-5">
      <p className="text-sm text-gray-600">{(options.tier2_species || []).includes(row.species)
        ? 'Tier 2 counts from these: live weight and feed digestibility are needed; the rest only if you know them. Leave a field empty and the IPCC default is used and said.'
        : 'This kind of animal is counted with the IPCC tables (Tier 1). Its weight and where its manure goes still make the result closer to your farms.'}</p>
      {part('params', 'Now, and without the project')}
      {part('params_with', 'With the project (only what changes)')}
    </div>
  );
}

function Rows({ module, title, help, draft, setDraft, options, group }) {
  const rows = draft[module] || [];
  const [open, setOpen] = useState(true);
  const [details, setDetails] = useState(null);
  const cols = useMemo(() => columnsFor(module, options, group), [module, options, group]);
  const change = (i, key, value) => setDraft(setIn(draft, `${module}.${i}.${key}`, value));
  const add = () => { setDraft({ ...draft, [module]: [...rows, clone(NEW_ROW[module])] }); setOpen(true); };
  const remove = (i) => setDraft({ ...draft, [module]: rows.filter((_, k) => k !== i) });
  const cell = 'h-9 w-full min-w-[6.5rem] rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-900 focus:border-[var(--brand-primary-dark)] focus:outline-none';
  const inputUnit = (row) => {
    const o = (options.inputs || []).find((x) => x.value === row.key);
    return o ? (group ? o.unit_per_ha : o.unit) : '';
  };
  return (
    <Card className="!rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-2 text-left" aria-expanded={open}>
          {open ? <ChevronDown size={18} className="text-gray-500" /> : <ChevronRight size={18} className="text-gray-500" />}
          <span className="font-display text-lg font-semibold text-gray-900">{title}</span>
          <span className="text-sm font-semibold text-gray-500">{rows.length ? `${rows.length} row${rows.length > 1 ? 's' : ''}` : 'None'}</span>
        </button>
        <Tip k={MODULE_WORD[module]} />
        <span className="flex-1" />
        <SecondaryButton onClick={add}><Plus size={15} />Add a row</SecondaryButton>
      </div>
      {open && <p className="text-sm text-gray-600">{help}</p>}
      {open && rows.length > 0 && (
        <div className="fi-table-wrap overflow-x-auto">
          <table className="fi-table">
            <thead><tr>{cols.map(([k, label]) => <th key={k} className="whitespace-nowrap"><span className="inline-flex items-center gap-0.5">{label}<Tip k={COLUMN_WORD[k]} /></span></th>)}<th className="w-10" /></tr></thead>
            <tbody>
              {rows.map((row, i) => [
                <tr key={i}>
                  {cols.map(([k, , kind, list]) => (
                    <td key={k} className="align-top">
                      {kind === 'text' && <input className={`${cell} ${k === 'name' ? 'min-w-[12rem]' : ''}`} value={getIn(row, k) ?? ''} onChange={(e) => change(i, k, e.target.value)} />}
                      {kind === 'number' && <input className={cell} type="number" min="0" step="any" value={getIn(row, k) ?? ''} onChange={(e) => change(i, k, num(e.target.value))} />}
                      {kind === 'select' && (
                        <select className={`${cell} min-w-[10rem]`} value={getIn(row, k) ?? ''} onChange={(e) => change(i, k, k === 'tier' ? Number(e.target.value) || 1 : (e.target.value || null))}>
                          <option value="">–</option>
                          {(list || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      )}
                      {kind === 'check' && <input type="checkbox" className="mt-2.5 h-4 w-4 accent-[var(--brand-primary-dark)]" checked={!!getIn(row, k)} onChange={(e) => change(i, k, e.target.checked)} />}
                      {kind === 'unit' && <span className="block pt-2 text-xs text-gray-600 whitespace-nowrap">{inputUnit(row)}</span>}
                      {kind === 'details' && (
                        <button type="button" onClick={() => setDetails((d) => (d === i ? null : i))} aria-expanded={details === i}
                          className="mt-0.5 inline-flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-[var(--brand-primary-dark)] hover:bg-gray-100">
                          {details === i ? <ChevronDown size={15} /> : <ChevronRight size={15} />}Details
                        </button>
                      )}
                      {kind === 'practices' && (
                        <div className="grid min-w-[15rem] grid-cols-1 gap-1 py-1">
                          {(options.practices || []).map((p) => (
                            <label key={p.value} className="inline-flex items-center gap-2 text-xs text-gray-800">
                              <input type="checkbox" className="h-3.5 w-3.5 accent-[var(--brand-primary-dark)]" checked={!!(row.practices || {})[p.value]}
                                onChange={(e) => change(i, `practices.${p.value}`, e.target.checked)} />{p.label.split(' (')[0]}
                            </label>
                          ))}
                        </div>
                      )}
                    </td>
                  ))}
                  <td className="align-top"><button type="button" onClick={() => remove(i)} className="mt-1.5 rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-red-700" aria-label="Remove the row"><Trash2 size={15} /></button></td>
                </tr>,
                details === i && module === 'livestock' && (
                  <tr key={`${i}-details`}><td colSpan={cols.length + 1}><LivestockDetails row={row} i={i} change={change} options={options} /></td></tr>
                ),
              ])}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/** The balance: four figures, the balance by module, the running totals, the table by module and gas; groups and members. */
function Result({ r, group }) {
  const b = r.balance || {};
  const sc = r.scenarios || {};
  const mods = MODULES.filter(([m]) => ['baseline', 'project'].some((s) => Object.values(sc[s]?.by_module?.[m] || {}).some((v) => Math.abs(v) > 0.005)));
  const shown = mods.length ? mods : MODULES;
  const tot = (s, m) => Object.values(sc[s]?.by_module?.[m] || {}).reduce((a, v) => a + v, 0);
  const years = Array.from({ length: r.years || 0 }, (_, i) => `Year ${i + 1}`);
  const [openGroup, setOpenGroup] = useState(null);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {[['Balance over the years', tco2(b.total), b.total < 0 ? STORE : EMIT, `t CO2e ${said(b.total)}`, 'balance'],
          ['Per hectare a year', tco2(b.per_ha_year), b.per_ha_year < 0 ? STORE : EMIT, 't CO2e', 'per_ha_year'],
          ['Hectares', bigNum(Math.round(r.area_ha || 0)), '#2563EB', group ? `${(r.groups || []).length} group${(r.groups || []).length === 1 ? '' : 's'}` : '', 'per_ha_year'],
          ['Years', `${r.implementation} + ${r.capitalisation}`, '#475569', 'implementation + capitalisation', 'capitalisation']].map(([l, v, c, n, w]) => (
          <div key={l} className="rounded-2xl bg-gray-50 p-5">
            <p className="flex items-center gap-1"><span className="fi-tone text-sm font-semibold" style={{ color: c }}>{l}</span><Tip k={w} /></p>
            <FigureValue value={v} className="mt-2" />
            {n && <p className="mt-1 text-xs text-gray-600">{n}</p>}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card className="!rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-gray-900">The balance by module</h3>
          <div className="relative h-64"><Bar data={{ labels: shown.map(([, l]) => l), datasets: [{ data: shown.map(([m]) => b.by_module?.[m]?.total || 0), backgroundColor: shown.map(([m]) => ((b.by_module?.[m]?.total || 0) < 0 ? STORE : EMIT)), borderRadius: 6, maxBarThickness: 36 }] }}
            options={{ indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `${tco2(c.raw)} t CO2e` } } },
              scales: { x: { grid: { color: 'rgba(0,0,0,0.05)' }, border: { display: false }, ticks: { callback: (v) => tco2(v) } }, y: { grid: { display: false } } } }} /></div>
          <p className="text-xs text-gray-600"><span className="inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: STORE }} /> stored or avoided <span className="ml-3 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: EMIT }} /> emitted</p>
        </Card>
        <Card className="!rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-gray-900">Year by year, running total</h3>
          <div className="relative h-64"><Line data={{ labels: years, datasets: [
            { label: 'Without the project', data: sc.baseline?.cumulative || [], borderColor: GREY, backgroundColor: GREY, pointRadius: 0, borderWidth: 2.5, tension: 0.2 },
            { label: 'With the project', data: sc.project?.cumulative || [], borderColor: STORE, backgroundColor: STORE, pointRadius: 0, borderWidth: 2.5, tension: 0.2 }] }}
            options={{ responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
              plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, font: { size: 11 } } }, tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${tco2(c.raw)} t CO2e` } } },
              scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 10 } }, y: { grid: { color: 'rgba(0,0,0,0.05)' }, border: { display: false }, ticks: { callback: (v) => tco2(v) } } } }} /></div>
        </Card>
      </div>
      <div className="fi-table-wrap">
        <table className="fi-table">
          <thead><tr><th>Module</th><th className="!text-right">Without the project</th><th className="!text-right">With the project</th><th className="!text-right">Balance, t CO2e</th></tr></thead>
          <tbody>
            {shown.map(([m, l]) => (
              <tr key={m}><td className="font-semibold text-gray-900">{l}</td><td className="fi-num">{tco2(tot('baseline', m))}</td><td className="fi-num">{tco2(tot('project', m))}</td>
                <td className="fi-num font-semibold" style={{ color: (b.by_module?.[m]?.total || 0) < 0 ? STORE : EMIT }}>{tco2(b.by_module?.[m]?.total)}</td></tr>
            ))}
            <tr><td className="font-semibold text-gray-900">All</td><td className="fi-num">{tco2(sc.baseline?.total)}</td><td className="fi-num">{tco2(sc.project?.total)}</td><td className="fi-num font-bold">{tco2(b.total)}</td></tr>
          </tbody>
        </table>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {GASES.map(([g, l]) => (
          <div key={g} className="rounded-2xl bg-gray-50 p-4">
            <p className="text-sm font-semibold text-gray-700">{l}</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums" style={{ color: (b.by_gas?.[g] || 0) < 0 ? STORE : (b.by_gas?.[g] || 0) > 0 ? EMIT : undefined }}>{tco2(b.by_gas?.[g])}</p>
            <p className="text-xs text-gray-600">t CO2e balance</p>
          </div>
        ))}
      </div>
      {group && (r.groups || []).length > 0 && (
        <div className="fi-table-wrap">
          <table className="fi-table">
            <thead><tr><th>Group / member</th><th className="!text-right">Hectares</th><th className="!text-right">Balance, t CO2e</th><th className="!text-right">Per ha a year</th></tr></thead>
            <tbody>
              {r.groups.map((g) => {
                const k = g.id ?? 'none';
                const isOpen = openGroup === k;
                return [
                  <tr key={k} className="cursor-pointer" onClick={() => setOpenGroup(isOpen ? null : k)}>
                    <td className="font-semibold text-gray-900"><span className="inline-flex items-center gap-2">{isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}{g.name}</span></td>
                    <td className="fi-num">{Number(g.area_ha || 0).toLocaleString(undefined, { maximumFractionDigits: 1 })}</td>
                    <td className="fi-num font-semibold" style={{ color: (g.balance?.total || 0) < 0 ? STORE : EMIT }}>{tco2(g.balance?.total)}</td>
                    <td className="fi-num">{tco2(g.balance?.per_ha_year)}</td>
                  </tr>,
                  ...(isOpen ? g.members.map((m) => (
                    <tr key={`${k}-${m.id}`} className="bg-white">
                      <td className="pl-10 text-gray-700">{m.name}{(m.note || (m.surveyed === false && m.balance != null)) && <span className="block text-xs text-gray-500">{m.note || 'Not surveyed: counted from the project alone.'}</span>}</td>
                      <td className="fi-num">{Number(m.area_ha || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                      <td className="fi-num">{m.balance == null ? '–' : tco2(m.balance)}</td>
                      <td className="fi-num">{m.balance == null ? '–' : tco2(m.per_ha_year)}</td>
                    </tr>
                  )) : []),
                ];
              })}
            </tbody>
          </table>
        </div>
      )}
      {(r.notes?.length > 0) && <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
    </div>
  );
}
