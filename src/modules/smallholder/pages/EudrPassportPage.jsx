import { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, Download, FileInput, MapPin, Search, ShieldCheck, UserPlus } from 'lucide-react';
import { checkParcelsEudr, fetchEudrFileForEu, fetchEudrQuote, fetchEudrSummary, fetchEudrUploads, fetchMembers, fetchParcels, membersFromUpload } from '../../../services/smallholderApi';
import { PageHeader, Card, NotConnectedNote, ErrorNote, SecondaryButton, PrimaryButton, ConfirmPay, DoneNote, Modal } from '../../../components/page/PageKit';
import MenuButton from '../../../components/page/MenuButton';
import JourneyRail from '../../../components/page/JourneyRail';
import { useLoader } from '../../../components/page/useLoader';
import { EUDR_STATUS } from '../smallholderLabels';
import { serviceCall } from '../../../services/serviceClient';

/**
 * EUDR passport (owner, 23 Dec 2026): the EUDR check for a co-operative's MEMBERS, where the EUDR check service is for
 * plots sent as files. One line shows where the members stand (members, locations, forest check, legality, EU file);
 * below it, each member with their result. Members come from the register, or from an EUDR upload brought in here
 * with its results (nothing checked or charged twice). A result is shown only after a real check (G29). Every charge
 * opens a pay window first and a receipt after (owner, 18 Dec 2026).
 */
const loadMembers = () => fetchMembers({ page_size: 500 });
const loadLegality = () => serviceCall('/eudr/legality/summary?subject=parcel');
const RUNNING = ['queued', 'running'];
// The result of a member as a coloured word (deep green, amber, red), never a pill.
const TONE = { good: 'text-[var(--brand-primary-dark)]', warning: 'text-amber-800', critical: 'text-red-700', neutral: 'text-gray-600' };
// [filter, label]: one row of filters with their counts, in place of tiles.
const FILTERS = [['all', 'All members'], ['pass', 'No deforestation found'], ['review', 'Needs review'], ['fail', 'Deforestation found'],
  ['not_checked', 'Not checked'], ['no_farm', 'No farm on the map']];
const filterOf = (m) => (!(m.parcels_count > 0) ? 'no_farm' : (m.eudr_status in EUDR_STATUS ? m.eudr_status : 'not_checked'));
const naira = (minor) => `₦${(Number(minor || 0) / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
const num = (n) => Number(n || 0).toLocaleString('en-GB');
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
const download = (data, name) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/geo+json' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
};

/** Choose an upload (or open with one: batchId), see what it brings, then bring it in. Used here and on an upload. */
export function FromUpload({ batchId = '', onClose, onDone }) {
  const [uploads, setUploads] = useState(batchId ? [] : null);
  const [picked, setPicked] = useState(batchId);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const choose = async (id) => {
    setPicked(id); setPreview(null); setErr('');
    try { setPreview(await membersFromUpload(id, true)); } catch (e) { setErr(e.message); }
  };
  useEffect(() => {
    let on = true;
    if (batchId) {
      membersFromUpload(batchId, true).then((r) => on && setPreview(r)).catch((e) => on && setErr(e.message));
    } else {
      fetchEudrUploads().then((r) => on && setUploads((r?.data || []).filter((u) => u.kind === 'batch' && (u.plots?.checked || 0) > 0)))
        .catch((e) => { if (on) { setUploads([]); setErr(e.message); } });
    }
    return () => { on = false; };
  }, [batchId]);
  const bring = async () => {
    setBusy(true); setErr('');
    try { onDone(await membersFromUpload(picked, false)); } catch (e) { setErr(e.message); setBusy(false); }
  };
  const p = preview;
  return (
    <Modal title={batchId ? 'Add this upload to your members' : 'Bring in an EUDR upload'} onClose={busy ? () => {} : onClose} wide
      footer={<>
        <SecondaryButton onClick={onClose} disabled={busy}>Cancel</SecondaryButton>
        <PrimaryButton onClick={bring} disabled={busy || !p || !p.parcels_new}>{busy ? 'Adding…' : p?.parcels_new ? `Add ${plural(p.parcels_new, 'plot')} to the register` : 'Add to the register'}</PrimaryButton>
      </>}>
      <p className="text-sm text-gray-600">The farmers of an upload you have already checked become members, and their plots become parcels with the result they already have and their legality: answers, documents and the auditor's signature. Nothing is checked again and nothing is charged.</p>
      {err && <ErrorNote message={err} />}
      {batchId ? null : uploads === null ? <p className="text-sm text-gray-500">Loading your uploads…</p> : uploads.length === 0 ? (
        <p className="text-sm text-gray-600">You have no checked uploads yet. Send a file under EUDR checks first.</p>
      ) : (
        <ul className="max-h-72 divide-y divide-gray-100 overflow-y-auto">
          {uploads.map((u) => (
            <li key={u.id}>
              <button type="button" onClick={() => choose(u.id)} aria-pressed={picked === u.id}
                className={`flex w-full items-center justify-between gap-4 rounded-lg px-3 py-3 text-left text-sm ${picked === u.id ? 'bg-[var(--brand-primary-dark)] text-white [&_*]:!text-white' : 'hover:bg-gray-50'}`}>
                <span className="min-w-0"><span className="block truncate font-semibold text-gray-900">{u.name || 'Upload'}</span>
                  <span className="block text-xs text-gray-500">{new Date(u.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · {u.status_word}</span></span>
                <span className="shrink-0 font-mono text-gray-700">{plural(u.plots?.checked || 0, 'plot')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {picked && !p && !err && <p className="text-sm text-gray-500">Reading the upload…</p>}
      {p && (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg bg-gray-50 p-4 text-sm sm:grid-cols-4">
          {[['New members', p.members_new], ['Members found', p.members_found], ['New parcels', p.parcels_new], ['With a result', p.checked], ...(p.legality ? [['With legality', p.legality]] : [])].map(([k, v]) => (
            <div key={k}><dt className="text-xs text-gray-500">{k}</dt><dd className="font-display text-xl font-semibold text-gray-900">{num(v)}</dd></div>
          ))}
          {p.legality_signed > 0 && <p className="col-span-full text-xs text-gray-600">{plural(p.legality_signed, 'plot is', 'plots are')} signed by your auditor and will stay signed.</p>}
          {(p.parcels_known > 0 || p.without_farmer > 0) && (
            <p className="col-span-full text-xs text-gray-600">
              {p.parcels_known > 0 && `${plural(p.parcels_known, 'plot is', 'plots are')} already in the register and will not be added twice. `}
              {p.without_farmer > 0 && `${plural(p.without_farmer, 'plot has', 'plots have')} no farmer name or ID in the file and will be left out.`}
            </p>
          )}
        </dl>
      )}
    </Modal>
  );
}

const EudrPassportPage = ({ onOpen }) => {
  const { data, state, error: loadError, reload } = useLoader(loadMembers);
  const rows = useMemo(() => data?.rows || [], [data]);
  const summaryLoader = useLoader(fetchEudrSummary);
  const quoteLoader = useLoader(fetchEudrQuote);
  const legal = useLoader(loadLegality);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [show, setShow] = useState('all');
  const [pay, setPay] = useState(null);          // 'check' | 'legality'
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [bringing, setBringing] = useState(false);
  const summary = summaryLoader.data;
  const quote = quoteLoader.data?.quote;
  const reloadSummary = summaryLoader.reload;
  const checking = RUNNING.includes(summary?.last_check?.status);
  const error = err || loadError;

  // While a check runs, look again every 15 seconds; when it ends, the members' results are reloaded.
  useEffect(() => {
    if (!checking) return undefined;
    const t = setInterval(() => { reloadSummary(); reload(); }, 15000);
    return () => clearInterval(t);
  }, [checking, reloadSummary, reload]);

  const reloadAll = () => { reload(); reloadSummary(); quoteLoader.reload(); legal.reload(); };
  const shown = useMemo(() => rows.filter((r) => (show === 'all' || filterOf(r) === show)
    && (!q || `${r.name} ${r.code} ${r.group_name || ''}`.toLowerCase().includes(q.toLowerCase()))), [rows, q, show]);
  const counts = useMemo(() => rows.reduce((c, r) => ({ ...c, [filterOf(r)]: (c[filterOf(r)] || 0) + 1 }), { all: rows.length }), [rows]);

  // ── Paying: a window with the amounts first, a receipt after ─────────────────────────────────────────────
  const checkAll = async () => {
    setBusy(true); setErr('');
    try {
      const r = await checkParcelsEudr();
      setPay(null);
      if (!r.job_id) { setErr(r.message || 'No parcel could be checked.'); return; }
      const left = [r.without_location?.length ? `${plural(r.without_location.length, 'parcel')} without a location ${r.without_location.length === 1 ? 'was' : 'were'} left out.` : '',
        r.need_boundary?.length ? `${plural(r.need_boundary.length, 'parcel is a point', 'parcels are points')} with no size or over 4 ha: map the boundary, or record a size of up to 4 ha, to check ${r.need_boundary.length === 1 ? 'it' : 'them'}.` : ''].filter(Boolean).join(' ');
      setDone({ title: 'The check has started', text: `${plural(r.parcels, 'parcel is', 'parcels are')} being checked. The results appear on this page when it finishes. ${left}`.trim(),
        lines: quote ? [['Area to check', `${quote.area_ha} ha`], ['Charged', `about ${naira(quote.cost_minor)}`], ['Wallet balance before', naira(quote.balance_minor)]] : [] });
      reloadAll();
    } catch (e) { setPay(null); setErr(e.message); } finally { setBusy(false); }
  };
  const startLegality = async () => {
    setBusy(true); setErr('');
    try {
      const r = await serviceCall('/eudr/legality/start-all', { method: 'POST', body: { subject: 'parcel' }, quiet: true });
      const sq = legal.data?.start_quote;
      setPay(null);
      setDone({ title: r.started ? 'Legality has started' : 'Nothing to start', text: r.started
        ? `Legality was started for ${plural(r.started, 'parcel')}. Answer the questions under EUDR checks, in the Legality tab, one by one or for many parcels at once with a CSV file.`
        : 'Every parcel already has its legality assessment.',
      lines: sq && r.started ? [['Charged', naira(sq.cost_minor)], ['Wallet balance before', naira(sq.balance_minor)]] : [] });
      legal.reload();
    } catch (e) { setPay(null); setErr(e.message); } finally { setBusy(false); }
  };
  const downloadForEu = async () => {
    setErr('');
    try {
      const fc = await fetchEudrFileForEu();
      download({ type: fc.type, features: fc.features }, 'eudr-plots-for-eu.geojson');
      if (fc.excluded?.length) setDone({ title: 'The EU file is downloaded', text: `${plural(fc.features.length, 'plot is', 'plots are')} in the file. ${plural(fc.excluded.length, 'plot was', 'plots were')} left out because the EU system would refuse ${fc.excluded.length === 1 ? 'it' : 'them'}: ${fc.excluded.slice(0, 3).map((x) => x.message).join(' ')}` });
    } catch (e) { setErr(e.message); }
  };
  const exportGeojson = async () => {
    try { download(await fetchParcels({}), 'eudr-parcels.geojson'); } catch (e) { setErr(e.message); }
  };

  // ── Where the members stand ──────────────────────────────────────────────────────────────────────────
  const parcels = summary?.parcels || {};
  const withLocation = rows.filter((m) => (m.parcels_count || 0) > 0).length;
  const checked = (parcels.pass || 0) + (parcels.review || 0) + (parcels.fail || 0);
  const ld = legal.data;
  const steps = [
    { label: 'Members', value: num(rows.length), text: rows.length ? 'In your register' : 'Add or bring in your farmers', state: rows.length ? 'done' : 'now', onClick: onOpen ? () => onOpen('members') : undefined },
    { label: 'Farm locations', value: num(parcels.total || 0), text: rows.length ? `${num(withLocation)} of ${num(rows.length)} members have a farm on the map` : 'Parcels with a boundary or a point', state: !rows.length ? 'todo' : withLocation === rows.length && rows.length ? 'done' : 'now' },
    { label: 'Forest check', value: `${num(checked)} of ${num(parcels.total || 0)}`, text: checking ? 'Checking now…' : checked ? `${num(parcels.pass || 0)} clear, ${num(parcels.review || 0)} to review, ${num(parcels.fail || 0)} with forest loss` : 'Not checked yet', state: !parcels.total ? 'todo' : checked >= parcels.total ? 'done' : 'now' },
    { label: 'Legality', value: ld ? `${num(ld.signed)} of ${num(ld.total)}` : '—', text: ld?.started ? `${num(ld.started)} started, ${num(ld.signed)} signed by your auditor` : 'Land, labour, consent and tax', state: !ld?.total || !checked ? 'todo' : ld.signed >= ld.total ? 'done' : 'now' },
    { label: 'EU file', value: null, text: (parcels.pass || 0) > 0 ? 'Ready to download for the EU system' : 'Available once parcels are clear', state: (parcels.pass || 0) > 0 ? 'done' : 'todo', onClick: (parcels.pass || 0) > 0 ? downloadForEu : undefined },
  ];

  const short = quote && quote.balance_minor < quote.cost_minor;
  const sq = ld?.start_quote;
  const canStartLegality = Boolean(ld?.can_answer && ld.total > 0 && ld.started < ld.total);
  // The header's one main button: the next step the co-operative can take (service layout, 24 Dec 2026).
  const nextStep = state !== 'ready' ? null
    : !rows.length ? <PrimaryButton onClick={() => setBringing(true)}><FileInput size={15} />Bring in an upload</PrimaryButton>
    : !parcels.total ? <PrimaryButton onClick={() => onOpen?.('members')}><MapPin size={15} />Add farm locations</PrimaryButton>
    : checking ? <PrimaryButton disabled><ShieldCheck size={15} />Checking…</PrimaryButton>
    : checked < parcels.total ? <PrimaryButton onClick={() => setPay('check')}><ShieldCheck size={15} />Check all parcels</PrimaryButton>
    : canStartLegality ? <PrimaryButton onClick={() => setPay('legality')}><ClipboardCheck size={15} />Start legality</PrimaryButton>
    : ld && ld.total > 0 && ld.signed < ld.total ? <span className="text-sm text-gray-600">Waiting for the answers and your auditor's signature</span>
    : parcels.pass ? <PrimaryButton onClick={downloadForEu}><Download size={15} />Download the EU file</PrimaryButton>
    : null;

  return (
    <div className="space-y-10 p-6 sm:p-10">
      <PageHeader
        title="EUDR passport"
        text="Your members’ farms, checked for forest loss after 31 December 2020, with their legality. The EU buyer of your members’ crop asks for this."
        actions={<>
          <MenuButton label="More" width="w-72" items={[
            rows.length > 0 && { label: 'Bring in an upload', hint: 'The farmers and plots of a file you checked', icon: <FileInput size={16} />, onClick: () => setBringing(true) },
            onOpen && { label: 'Members and parcels', hint: 'Add members, their farms and forms', icon: <UserPlus size={16} />, onClick: () => onOpen('members') },
            parcels.total > 0 && checked >= parcels.total && !checking && { label: 'Check all parcels again', hint: 'Charged for the area checked', icon: <ShieldCheck size={16} />, onClick: () => setPay('check') },
            canStartLegality && checked < parcels.total && { label: 'Start legality', hint: 'Land, labour, consent and tax', icon: <ClipboardCheck size={16} />, onClick: () => setPay('legality') },
          ]} />
          {rows.length > 0 && <MenuButton label="Download" icon={<Download size={15} />} items={[
            parcels.pass > 0 && { label: 'EU file (GeoJSON)', hint: 'The clear plots, as the EU system takes them', icon: <Download size={16} />, onClick: downloadForEu },
            { label: 'All parcels (GeoJSON)', hint: 'Every parcel of your members', icon: <Download size={16} />, onClick: exportGeojson },
          ]} />}
          {nextStep}
        </>}
      />

      {(state === 'error' || err) && <ErrorNote message={error} onRetry={reloadAll} />}
      {state === 'not_connected' && <NotConnectedNote what="The member register" />}

      <JourneyRail steps={steps} label="Where your members stand" />

      {state === 'ready' && rows.length === 0 && (
        <section aria-label="Two ways to start" className="grid gap-6 md:grid-cols-2">
          <Card className="p-6">
            <FileInput size={20} className="text-[var(--brand-primary-dark)]" aria-hidden="true" />
            <h3 className="mt-3 font-display text-lg font-semibold text-gray-900">Bring in an upload you have checked</h3>
            <p className="mt-1 text-sm text-gray-600">The farmers and plots of a file you sent under EUDR checks, with their results. Nothing is checked or charged again.</p>
            <PrimaryButton className="mt-5" onClick={() => setBringing(true)}>Choose an upload</PrimaryButton>
          </Card>
          <Card className="p-6">
            <UserPlus size={20} className="text-[var(--brand-primary-dark)]" aria-hidden="true" />
            <h3 className="mt-3 font-display text-lg font-semibold text-gray-900">Add your members</h3>
            <p className="mt-1 text-sm text-gray-600">One by one, from a CSV list, or with your registration form sent to farmers’ phones.</p>
            <SecondaryButton className="mt-5" onClick={() => onOpen?.('members')}>Open members and parcels</SecondaryButton>
          </Card>
        </section>
      )}

      {rows.length > 0 && (
        <section className="space-y-4">
          <label className="flex w-full max-w-sm items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 min-h-[40px]">
            <Search size={15} className="text-gray-500" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search members" aria-label="Search members" className="w-full text-sm outline-none" />
          </label>
          <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
            {FILTERS.map(([id, label]) => (
              <button key={id} type="button" onClick={() => setShow(id)} aria-pressed={show === id}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3 text-sm font-semibold ${show === id
                  ? 'border-[var(--brand-primary-dark)] bg-[var(--brand-primary-dark)] text-white' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'}`}>
                {label}<span className={`font-mono text-xs tabular-nums ${show === id ? 'text-white' : 'text-gray-600'}`}>{num(counts[id] || 0)}</span>
              </button>
            ))}
          </div>
          <div className="fi-table-wrap">
            <table className="fi-table">
              <thead><tr><th>Member</th><th>Group</th><th className="!text-right">Parcels</th><th className="!text-right">Area</th><th>Forest check</th></tr></thead>
              <tbody>
                {shown.map((m) => {
                  const [label, tone] = EUDR_STATUS[m.eudr_status] || EUDR_STATUS.not_checked;
                  return (
                    <tr key={m.id}>
                      <td><p className="font-semibold text-gray-900">{m.name}</p>{m.code && <p className="text-xs text-gray-600">{m.code}</p>}</td>
                      <td className="text-gray-700">{m.group_name || '—'}</td>
                      <td className="fi-num">{m.parcels_count ?? 0}</td>
                      <td className="fi-num">{m.area_ha != null ? `${Number(m.area_ha).toFixed(2)} ha` : '—'}</td>
                      <td>{m.parcels_count > 0 ? <span className={`text-sm font-semibold ${TONE[tone] || TONE.neutral}`}>{label}</span> : <span className="text-sm text-gray-600">No farm on the map yet</span>}</td>
                    </tr>
                  );
                })}
                {shown.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-gray-600">{q ? `No member matches “${q}”.` : 'No member in this filter.'}</td></tr>}
              </tbody>
            </table>
          </div>
          {summary?.last_check && (
            <p className="text-xs text-gray-600">Last check {new Date(summary.last_check.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}, {plural(summary.last_check.parcels, 'parcel')}, {summary.last_check.status === 'done' ? 'finished' : summary.last_check.status}.</p>
          )}
        </section>
      )}

      {pay === 'check' && (
        <ConfirmPay title="Check all parcels?" text={`The forest check of ${plural(quoteLoader.data?.parcels || 0, 'parcel')} with a location.`}
          lines={quote ? [[`${quote.area_ha} ha at ${naira(quote.price_per_ha_minor)} a hectare`, `about ${naira(quote.cost_minor)}`], ['Total', `about ${naira(quote.cost_minor)}`, true],
            ['Your wallet balance', naira(quote.balance_minor)], ['Balance after', `about ${naira(Math.max(0, quote.balance_minor - quote.cost_minor))}`]] : [['Cost', 'No charge for your organisation']]}
          short={short ? `Your wallet is short by ${naira(quote.cost_minor - quote.balance_minor)}. Top it up by bank transfer, quoting the payment reference under Account, then check the parcels.` : ''}
          question="Are you sure? You are charged only for the area actually checked." confirmLabel="Yes, check the parcels" busy={busy} onConfirm={checkAll} onCancel={() => setPay(null)} />
      )}
      {pay === 'legality' && (
        <ConfirmPay title="Start legality?" text={`The legality questions for ${plural(sq?.farms ?? Math.max(0, (ld?.total || 0) - (ld?.started || 0)), 'parcel')}: land rights, labour, consent and tax. Your third-party auditor checks the documents and signs.`}
          lines={sq ? [
            ...(sq.with_check ? [[`${plural(sq.with_check, 'parcel')} with the forest check, at ${naira(sq.per_farm_with_check_minor)}`, naira(sq.per_farm_with_check_minor * sq.with_check)]] : []),
            ...(sq.farms - sq.with_check ? [[`${plural(sq.farms - sq.with_check, 'parcel')} without it, at ${naira(sq.per_farm_minor)}`, naira(sq.per_farm_minor * (sq.farms - sq.with_check))]] : []),
            ['Total', naira(sq.cost_minor), true], ['Your wallet balance', naira(sq.balance_minor)], ['Balance after', naira(Math.max(0, sq.balance_minor - sq.cost_minor))]] : [['Cost', 'No charge for your organisation']]}
          short={sq && sq.balance_minor < sq.cost_minor ? `Your wallet is short by ${naira(sq.cost_minor - sq.balance_minor)}. Top it up first, then start legality.` : ''}
          question="Are you sure? Each parcel is paid once; answering, the auditor’s review and the reports are included." confirmLabel="Yes, start legality" busy={busy} onConfirm={startLegality} onCancel={() => setPay(null)} />
      )}
      {done && <DoneNote title={done.title} text={done.text} lines={done.lines} onClose={() => setDone(null)} />}
      {bringing && (
        <FromUpload onClose={() => setBringing(false)} onDone={(r) => {
          setBringing(false);
          setDone({ title: 'The upload is in your register', text: `${plural(r.members_new, 'new member')} and ${plural(r.parcels_new, 'parcel')} were added${r.members_found ? `, and ${plural(r.members_found, 'member')} already in the register received their plots` : ''}. Each parcel keeps the result of its check${r.legality ? `, and ${plural(r.legality, 'parcel')} kept ${r.legality === 1 ? 'its' : 'their'} legality${r.legality_signed ? ` (${num(r.legality_signed)} signed)` : ''}` : ''}. Nothing was charged.` });
          reloadAll();
        }} />
      )}
    </div>
  );
};

export default EudrPassportPage;
