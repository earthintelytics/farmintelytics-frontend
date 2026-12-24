/**
 * The EUDR check's overview (owner, 24 Dec 2026): built from the organisation's uploads alone. The EUDR check stands on
 * its own: it never takes registered plots, and a plot is checked only when it is uploaded on purpose. (Only the
 * smallholder service, the EUDR passport, takes its registered members' plots.)
 *
 * The figures across every upload, where the plots stand, the latest uploads, and the steps of a check.
 * Backend: GET /eudr/overview (monitoring/router/eudr_batches.py), read from the saved results.
 */
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { PageHeader, Card, ErrorNote, PrimaryButton, SecondaryButton, PageLoader } from '../../components/page/PageKit';

const STEPS = [
  ['Upload your plots', 'A CSV of points or a GeoJSON of boundaries, one file or many. Each plot keeps the ID from your file.'],
  ['Basic topological check', 'Every plot against the EU location rules, free. A plot with an error says what to fix.'],
  ['Deforestation and protected areas', 'Forest at the end of 2020, tree cover lost since, protected areas, and land use year by year.'],
  ['Legality and sign-off', 'One form for many plots when they share it; a third-party auditor reviews and signs.'],
  ['File to EU TRACES', 'Only the ready plots, with your own EU credentials. Excel, JSON and PDF for the rest.'],
];
const num = (v) => Number(v || 0).toLocaleString();
const when = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

function Figure({ value, label, note }) {
  return (
    <div className="rounded-lg bg-gray-50 px-5 py-5">
      <p className="font-display text-4xl font-semibold tracking-tight text-gray-900 tabular-nums">{value}</p>
      <p className="mt-1.5 text-sm text-gray-600">{label}</p>
      {note && <p className="mt-0.5 text-xs text-gray-500">{note}</p>}
    </div>
  );
}

/** Where the plots stand, as one bar: ready, flagged, with errors, and the rest still on their way. */
function StandBar({ t }) {
  const parts = [
    ['ready for EU TRACES', t.ready, 'var(--brand-primary)'],
    ['flagged on the deforestation map', t.flagged, '#B45309'],
    ['with errors in the basic topological check', t.with_errors, '#B91C1C'],
    ['still on their way', Math.max(0, t.plots - t.ready - t.flagged - t.with_errors), '#D1D5DB'],
  ].filter(([, n]) => n > 0);
  if (!t.plots) return null;
  return (
    <Card className="p-6 space-y-4">
      <h3 className="font-display text-lg font-semibold text-gray-900">Where your plots stand</h3>
      <div className="flex h-4 w-full overflow-hidden rounded-sm bg-gray-200" role="img" aria-label="Where your plots stand">
        {parts.map(([label, n, colour]) => <div key={label} style={{ width: `${(100 * n) / t.plots}%`, background: colour }} title={`${label}: ${num(n)}`} />)}
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
        {parts.map(([label, n, colour]) => (
          <li key={label} className="flex items-start gap-2.5">
            <span className="mt-1 h-3 w-3 shrink-0 rounded-sm" style={{ background: colour }} aria-hidden="true" />
            <span><span className="font-semibold text-gray-900 tabular-nums">{num(n)}</span> <span className="text-gray-600">{label}</span>
              <span className="text-gray-400"> · {Math.round((100 * n) / t.plots)}%</span></span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Steps() {
  return (
    <Card className="p-6">
      <h3 className="font-display text-lg font-semibold text-gray-900">How a check works</h3>
      <ol className="mt-4 space-y-4">
        {STEPS.map(([title, text], i) => (
          <li key={title} className="grid grid-cols-[2.25rem_1fr] gap-2">
            <span className="font-display text-2xl font-semibold leading-none text-[var(--brand-primary)] tabular-nums">{String(i + 1).padStart(2, '0')}</span>
            <span><span className="block text-sm font-semibold text-gray-900">{title}</span><span className="block text-sm text-gray-600">{text}</span></span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export default function EudrOverview({ onOpen }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => serviceCall('/eudr/overview', { quiet: true }).then(setD).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!d?.running) return undefined; const t = setInterval(load, 15000); return () => clearInterval(t); }, [d, load]);

  const openUpload = (id) => { sessionStorage.setItem('fi_eudr_open', id); onOpen?.('screen'); };
  const startNew = async () => {
    setBusy(true);
    try { const b = await serviceCall('/eudr/batches', { method: 'POST', body: { name: '' }, quiet: true }); openUpload(b.id); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const newButton = <PrimaryButton onClick={startNew} disabled={busy}><Plus size={16} />{busy ? 'Starting…' : 'New upload'}</PrimaryButton>;

  if (err && !d) return <div className="p-6 lg:p-10 max-w-6xl mx-auto"><ErrorNote message={err} onRetry={load} /></div>;
  if (!d) return <PageLoader label="Reading your uploads…" />;
  const t = d.totals || {};
  return (
    <div className="p-6 lg:p-10 max-w-6xl mx-auto space-y-8">
      {err && <ErrorNote message={err} />}
      <PageHeader title="EUDR overview"
        text="Your uploads at a glance. The EUDR check works only on the plots you upload to it: nothing is taken from a register or from another service."
        actions={<>{d.uploads > 0 && <SecondaryButton onClick={() => onOpen?.('screen')}>All uploads</SecondaryButton>}{newButton}</>} />

      {d.uploads === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-6 items-start">
          <Card className="p-8 space-y-4">
            <p className="font-display text-2xl font-semibold text-gray-900">Start with a file of your plots</p>
            <p className="text-sm text-gray-600">Upload a CSV of GPS points with each plot's size, or a GeoJSON of boundaries. The location check is free, and you see what every check costs before it starts.</p>
            {newButton}
          </Card>
          <Steps />
        </div>
      ) : <>
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <Figure value={num(t.plots)} label="Plots" note={`in ${num(d.uploads)} upload${d.uploads === 1 ? '' : 's'}`} />
          <Figure value={num(Math.round(t.area_ha))} label="Hectares" />
          <Figure value={num(t.ready)} label="Ready for EU TRACES" />
          <Figure value={num(t.flagged)} label="Flagged" note="Checked on the ground next" />
          <Figure value={num(t.with_errors)} label="With errors" note="Fixed in the file" />
          <Figure value={num(t.checked)} label="Checked by satellite" />
        </div>
        <StandBar t={t} />
        <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-6 items-start">
          <Card className="overflow-x-auto">
            <div className="flex items-center justify-between px-6 pt-5 pb-3">
              <h3 className="font-display text-lg font-semibold text-gray-900">Latest uploads</h3>
              <button type="button" onClick={() => onOpen?.('screen')} className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--brand-primary)] hover:underline">All uploads<ArrowRight size={15} /></button>
            </div>
            <table className="w-full text-sm">
              <thead><tr className="text-left text-gray-500 border-y border-gray-200">
                <th className="px-6 py-2.5 font-medium">Upload</th><th className="px-3 py-2.5 font-medium text-right">Plots</th>
                <th className="px-3 py-2.5 font-medium text-right">Ready</th><th className="px-3 py-2.5 font-medium text-right">Flagged</th><th className="px-6 py-2.5 font-medium">Stands</th>
              </tr></thead>
              <tbody>
                {d.latest.map((u) => (
                  <tr key={u.id} className="border-b border-gray-100 last:border-0">
                    <td className="px-6 py-3"><button type="button" onClick={() => openUpload(u.id)} className="text-left font-semibold text-gray-900 hover:text-[var(--brand-primary)]">{u.name}</button>
                      <span className="block text-xs text-gray-500">{when(u.created_at)}</span></td>
                    <td className="px-3 py-3 text-right tabular-nums">{num(u.plots)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{num(u.ready)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{num(u.flagged)}</td>
                    <td className="px-6 py-3 text-gray-600 whitespace-nowrap">{u.status_word}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Steps />
        </div>
      </>}
    </div>
  );
}
