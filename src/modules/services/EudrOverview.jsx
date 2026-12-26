/**
 * The EUDR check's overview (owner, 24 Dec 2026): the company's figures across every upload, in four figures and four
 * charts, and nothing else. The uploads, their steps and what to do next are inside "EUDR checks"; this page only
 * adds everything up. Built from the organisation's uploads alone, never from registered plots.
 * Backend: GET /eudr/overview (monitoring/router/eudr_batches.py), read from the saved results.
 */
import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Chart as ChartJS, ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend } from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { serviceCall } from '../../services/serviceClient';
import { PageHeader, Card, ErrorNote, PrimaryButton, SecondaryButton, PageLoader, FigureValue, bigNum } from '../../components/page/PageKit';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const num = (v) => Number(v || 0).toLocaleString();
const C = { ready: '#2D6A2C', pass: '#3F8432', review: '#D97706', fail: '#B91C1C', error: '#B91C1C', wait: '#64748B', other: '#A3B1C2', blue: '#2563EB' };
const axis = { grid: { color: 'rgba(0,0,0,0.05)' }, ticks: { font: { size: 11 }, precision: 0 }, border: { display: false } };
const bare = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } };

function Figure({ value, exact, label, note, tone }) {
  return (
    <div className="rounded-2xl bg-gray-50 p-5">
      <p className="fi-tone text-sm font-semibold" style={{ color: tone }}>{label}</p>
      <FigureValue value={value} exact={exact} className="mt-2" />
      {note && <p className="mt-1 text-xs text-gray-600">{note}</p>}
    </div>
  );
}

function ChartCard({ title, children, legend }) {
  return (
    <Card className="!rounded-2xl p-5 space-y-3">
      <h3 className="font-display text-base font-semibold text-gray-900">{title}</h3>
      <div className="relative h-64">{children}</div>
      {legend && <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-gray-700">{legend.map(([l, n, c]) => (
        <li key={l} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{l} <span className="font-semibold tabular-nums text-gray-900">{num(n)}</span></li>))}</ul>}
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

  // tab: the upload's tab to open on (plots, ground, legality, or file for the File to EU TRACES window).
  const openUpload = (id, tab = 'plots') => { sessionStorage.setItem('fi_eudr_open', id); sessionStorage.setItem('fi_eudr_open_tab', tab); onOpen?.('screen'); };
  const startNew = async () => {
    setBusy(true);
    try { const b = await serviceCall('/eudr/batches', { method: 'POST', body: { name: '' }, quiet: true }); openUpload(b.id); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const newButton = <PrimaryButton onClick={startNew} disabled={busy}><Plus size={16} />{busy ? 'Starting…' : 'New upload'}</PrimaryButton>;

  if (err && !d) return <div className="w-full px-4 py-6 sm:px-6 lg:px-8 2xl:px-10"><ErrorNote message={err} onRetry={load} /></div>;
  if (!d) return <PageLoader label="Reading your uploads…" />;
  const t = d.totals || {};
  return (
    <div className="w-full px-4 py-6 sm:px-6 lg:px-8 2xl:px-10 space-y-8">
      {err && <ErrorNote message={err} />}
      <PageHeader title="EUDR overview"
        actions={<>{d.uploads > 0 && <SecondaryButton onClick={() => onOpen?.('screen')}>Open the uploads</SecondaryButton>}{newButton}</>} />

      {d.uploads === 0 ? (
        <Card className="!rounded-2xl p-8 space-y-4 max-w-2xl">
          <p className="font-display text-2xl font-semibold text-gray-900">Start with a file of your plots</p>
          <p className="text-sm text-gray-600">A CSV of GPS points or a GeoJSON of boundaries. The location check is free.</p>
          {newButton}
        </Card>
      ) : (() => {
        const rest = Math.max(0, t.plots - t.ready - t.flagged - t.with_errors);
        const stand = [['Ready for EU TRACES', t.ready, C.ready], ['Flagged', t.flagged, C.review], ['With errors', t.with_errors, C.error], ['On their way', rest, C.other]].filter((x) => x[1] > 0);
        const df = t.deforestation || {};
        const defo = [['No deforestation', df.pass, C.pass], ['To review', df.review, C.review], ['Deforestation found', df.fail, C.fail], ['Could not be checked', df.failed, C.wait], ['Waiting', df.waiting, C.other]].filter((x) => x[1] > 0);
        const ORDER = ['Location', 'Deforestation', 'Ground check', 'Legality', 'Filing', 'Ready'];
        const stops = Object.entries(t.stopped_at || {}).sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]));
        const months = d.by_month || [];
        const mLabel = (m) => new Date(`${m}-01`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
        return <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <Figure tone={C.ready} value={bigNum(t.plots)} exact={num(t.plots)} label="Plots" note={`in ${num(d.uploads)} upload${d.uploads === 1 ? '' : 's'}`} />
            <Figure tone="#475569" value={bigNum(Math.round(t.area_ha))} exact={num(Math.round(t.area_ha))} label="Hectares" />
            <Figure tone={C.pass} value={bigNum(t.ready)} exact={num(t.ready)} label="Ready for EU TRACES" note={t.plots ? `${Math.round((100 * t.ready) / t.plots)}% of the plots` : ''} />
            <Figure tone={C.review} value={bigNum(t.flagged + t.with_errors)} exact={num(t.flagged + t.with_errors)} label="Need attention" note={`${num(t.flagged)} flagged, ${num(t.with_errors)} with errors`} />
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <ChartCard title="Where all plots stand" legend={stand}>
              <Doughnut data={{ labels: stand.map((x) => x[0]), datasets: [{ data: stand.map((x) => x[1]), backgroundColor: stand.map((x) => x[2]), borderWidth: 0 }] }}
                options={{ ...bare, cutout: '68%' }} />
            </ChartCard>
            <ChartCard title="Deforestation check results" legend={defo}>
              <Doughnut data={{ labels: defo.map((x) => x[0]), datasets: [{ data: defo.map((x) => x[1]), backgroundColor: defo.map((x) => x[2]), borderWidth: 0 }] }}
                options={{ ...bare, cutout: '68%' }} />
            </ChartCard>
            <ChartCard title="Where the plots have reached">
              <Bar data={{ labels: stops.map((x) => x[0]), datasets: [{ data: stops.map((x) => x[1]), backgroundColor: stops.map((x) => (x[0] === 'Ready' ? C.ready : C.blue)), borderRadius: 8, maxBarThickness: 40 }] }}
                options={{ ...bare, indexAxis: 'y', scales: { x: axis, y: { ...axis, grid: { display: false } } } }} />
            </ChartCard>
            <ChartCard title="Plots by month" legend={[['Plots', months.reduce((a, m) => a + (m.plots || 0), 0), C.blue], ['Ready', months.reduce((a, m) => a + (m.ready || 0), 0), C.ready]]}>
              <Bar data={{ labels: months.map((m) => mLabel(m.month)), datasets: [
                { label: 'Plots', data: months.map((m) => m.plots), backgroundColor: C.blue, borderRadius: 8, maxBarThickness: 44, categoryPercentage: 0.5, barPercentage: 0.9 },
                { label: 'Ready', data: months.map((m) => m.ready), backgroundColor: C.ready, borderRadius: 8, maxBarThickness: 44, categoryPercentage: 0.5, barPercentage: 0.9 }] }}
                options={{ ...bare, scales: { x: { ...axis, grid: { display: false } }, y: axis } }} />
            </ChartCard>
          </div>
        </>;
      })()}
    </div>
  );
}
