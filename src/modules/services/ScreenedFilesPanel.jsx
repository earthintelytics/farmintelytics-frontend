/**
 * The files an organisation screened ("Screen a file"), listed with their results, so they can be read from the
 * EUDR passport as well. Open one to see each plot's result and download the CSV or the EU information system's
 * GeoJSON. A file still running shows its percentage and time left. Backend: monitoring/router/eudr_screen.py.
 */
import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { API_BASE } from '../../services/apiBase';
import { Card, EmptyState, SecondaryButton } from '../../components/page/PageKit';

const STATUS = {
  pass: ['No deforestation found', 'text-green-800'], review: ['Needs review', 'text-amber-800'],
  fail: ['Deforestation found', 'text-red-700'], not_checked: ['Not checked', 'text-gray-600'],
};
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const save = (name, blob) => {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
};
const eta = (s) => (s == null ? '' : s < 10 ? 'a few seconds' : s < 90 ? `${Math.round(s)} seconds` : `${Math.ceil(s / 60)} minutes`);

export default function ScreenedFilesPanel() {
  const [past, setPast] = useState(null);   // null until loaded
  const [open, setOpen] = useState(null);
  const [live, setLive] = useState(null);
  const [error, setError] = useState('');

  const loadPast = useCallback(() => serviceCall('/eudr/screen', { quiet: true }).then((r) => setPast(r.data)).catch(() => setPast([])), []);
  useEffect(() => { loadPast(); }, [loadPast]);

  const show = (id) => { setError(''); serviceCall(`/eudr/screen/${id}`).then(setOpen).catch((e) => setError(e.message)); };

  // A file that is still running: ask again every 3 seconds.
  const running = open && (open.status === 'queued' || open.status === 'running') ? open.id : null;
  useEffect(() => {
    if (!running) { setLive(null); return undefined; } // eslint-disable-line react-hooks/set-state-in-effect
    const tick = () => {
      serviceCall(`/tasks/${running}`, { quiet: true }).then(setLive).catch(() => {});
      serviceCall(`/eudr/screen/${running}`).then((r) => { setOpen(r); if (r.status === 'done' || r.status === 'failed') loadPast(); }).catch(() => {});
    };
    tick();
    const t = setInterval(tick, 3000);
    return () => clearInterval(t);
  }, [running, loadPast]);

  const downloadCsv = () => {
    const cols = ['ref', 'producer', 'country', 'geolocation', 'area_ha', 'status', 'reason', 'forest_2020_ha', 'loss_after_cutoff_ha', 'loss_year', 'protected_overlap'];
    const lines = [cols.join(','), ...open.results.map((r) => cols.map((c) => csvCell(r[c])).join(','))];
    save(`eudr_screening_${open.id.slice(0, 8)}.csv`, new Blob([lines.join('\n')], { type: 'text/csv' }));
  };
  const downloadEu = async () => {
    try {
      const res = await fetch(`${API_BASE}/eudr/screen/${open.id}/geojson`, { headers: { Authorization: `Bearer ${localStorage.getItem('fi_token')}` } });
      if (!res.ok) throw new Error(`Error ${res.status}`);
      save(`eudr_plots_${open.id.slice(0, 8)}.geojson`, await res.blob());
    } catch (e) { setError(e.message); }
  };

  if (past === null) return null;

  return (
    <section className="space-y-3">
      <h3 className="text-lg font-bold text-gray-900">Files you screened</h3>
      <p className="text-sm text-gray-600">The lists of plots you uploaded under Screen a file, with their results.</p>
      {error && <p className="text-sm text-red-700">{error}</p>}
      {past.length === 0 ? <EmptyState title="No file screened yet" text="Upload a list of plots under Screen a file and it appears here." /> : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-gray-100">
              {past.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 font-semibold text-gray-900">{p.name || 'Screening'}</td>
                  <td className="px-5 py-3 text-gray-600">{p.plots} plots</td>
                  <td className="px-5 py-3 text-gray-600 whitespace-nowrap">{new Date(p.created_at).toLocaleDateString()}</td>
                  <td className="px-5 py-3 text-gray-600 capitalize">{p.status}</td>
                  <td className="px-5 py-3 text-right"><button type="button" onClick={() => show(p.id)} className="text-sm font-semibold text-green-800 hover:underline">Open</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {open && (
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-bold text-gray-900">{open.name || 'Screening'}</h4>
              <p className="text-sm text-gray-600">{open.plots} plots · {new Date(open.created_at).toLocaleString()}</p>
            </div>
            {open.results && (
              <div className="flex flex-wrap gap-2">
                <SecondaryButton onClick={downloadCsv}><Download size={15} />Results (CSV)</SecondaryButton>
                <SecondaryButton onClick={downloadEu}><Download size={15} />File for the EU system</SecondaryButton>
              </div>
            )}
          </div>
          {(open.status === 'queued' || open.status === 'running') && (
            <div className="space-y-2">
              <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                <div className="h-full rounded-full bg-green-600 transition-all duration-700" style={{ width: `${Math.max(live?.status === 'running' ? live.progress : 3, 3)}%` }} />
              </div>
              <p className="text-sm text-gray-700">
                {live?.status === 'running' ? `${live.progress}% done` : 'Starting'}
                {live?.eta_seconds != null ? ` · about ${eta(live.eta_seconds)} left` : ''}
              </p>
            </div>
          )}
          {open.status === 'failed' && <p className="text-sm text-red-700">The check could not be done. Nothing was charged: send the file again.</p>}
          {open.results && (
            <>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                {Object.entries(STATUS).map(([k, [label, cls]]) => {
                  const n = open.results.filter((r) => r.status === k).length;
                  return n ? <span key={k} className={cls}><span className="font-mono font-semibold">{n}</span> {label.toLowerCase()}</span> : null;
                })}
              </div>
              <div className="overflow-x-auto rounded-xl border border-gray-200 max-h-[28rem] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-white text-left text-xs font-semibold text-gray-600 sticky top-0"><tr>{['Plot', 'Farmer', 'Country', 'Area', 'Result', 'Why'].map((h) => <th key={h} className="px-4 py-3 bg-white">{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-gray-100">
                    {open.results.map((r, n) => (
                      <tr key={n}>
                        <td className="px-4 py-2.5 font-semibold text-gray-900">{r.ref}</td>
                        <td className="px-4 py-2.5 text-gray-700">{r.producer || '—'}</td>
                        <td className="px-4 py-2.5 text-gray-700 whitespace-nowrap">{r.country || '—'}</td>
                        <td className="px-4 py-2.5 font-mono text-gray-700 whitespace-nowrap">{r.area_ha != null ? `${r.area_ha} ha` : '—'}{r.geolocation === 'point' ? ' (point)' : ''}</td>
                        <td className={`px-4 py-2.5 font-semibold whitespace-nowrap ${(STATUS[r.status] || STATUS.not_checked)[1]}`}>{(STATUS[r.status] || STATUS.not_checked)[0]}</td>
                        <td className="px-4 py-2.5 text-gray-600 min-w-[16rem]">{r.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-gray-500">A check from satellite maps, not a due diligence statement: confirm flagged plots on the ground. {(open.sources || []).map((s) => s.name).join(' · ')}</p>
            </>
          )}
        </Card>
      )}
    </section>
  );
}
