/**
 * Tasks (suitability portal): the analyses waiting or running, with progress, the step, place in the queue and time
 * left, refreshed every few seconds; and those finished in the last 24 hours, with "Open the result". A run that is
 * started lands here, and its map opens only when it is ready (owner, 3 Dec 2026). Backend: GET /suitability/tasks.
 */
import { useCallback, useEffect, useState } from 'react';
import { Card, EmptyState, ErrorNote, StatusPill } from '../../../components/page/PageKit';
import { fetchSuitabilityTasks } from '../../../services/suitabilityApi';
import { cropName } from '../suitabilityLabels';

const TONE = { waiting: 'info', running: 'warning', done: 'good', failed: 'critical' };
const WORD = { waiting: 'Waiting', running: 'Running', done: 'Finished', failed: 'Could not be done' };
const eta = (s) => (s == null ? '' : s < 60 ? 'under a minute' : s < 3600 ? `about ${Math.ceil(s / 60)} min` : `about ${(s / 3600).toFixed(1)} h`);

export default function SuitabilityTasks({ onOpen, highlight }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => fetchSuitabilityTasks().then((d) => { setData(d); setErr(''); }).catch((e) => setErr(e.message)), []);
  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  if (err && !data) return <ErrorNote message={err} onRetry={load} />;
  if (!data) return <p className="text-sm text-gray-500">Loading…</p>;
  if (!data.tasks.length) return <EmptyState title="No analysis running" text="Analyses you start appear here with their progress, then open when they finish." />;
  return (
    <div className="space-y-3">
      {data.tasks.map((t) => (
        <Card key={t.id} className={`p-5 space-y-3 ${highlight === t.run_id ? 'ring-2 ring-green-600' : ''}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-gray-900">{cropName(t.crop) || t.title}{t.variant ? ` · ${t.variant}` : ''}</p>
              <p className="text-xs text-gray-500">{t.company_name} · started {new Date(t.created_at).toLocaleString()}</p>
            </div>
            <StatusPill tone={TONE[t.status] || 'neutral'}>{WORD[t.status] || t.status}</StatusPill>
          </div>
          {(t.status === 'running' || t.status === 'waiting') && (
            <div className="space-y-1">
              <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                <div className="h-full rounded-full bg-green-600 transition-all duration-700" style={{ width: `${Math.max(t.status === 'running' ? t.progress : 2, 2)}%` }} />
              </div>
              <p className="text-sm text-gray-700">
                {t.status === 'running' ? `${t.progress}% done${t.step ? ` · ${t.step}` : ''}` : `In the queue${t.queue_position ? `: number ${t.queue_position}` : ''}${t.jobs_ahead ? `, ${t.jobs_ahead} ahead` : ''}`}
                {t.eta_seconds != null ? ` · ${eta(t.eta_seconds)} left` : ''}
              </p>
              <p className="text-xs text-gray-500">You can leave this page: the analysis keeps running and stays listed here.</p>
            </div>
          )}
          {t.status === 'failed' && <p className="text-sm text-red-700">{t.message || 'This analysis could not be done; start it again.'}</p>}
          {t.status === 'done' && (
            <button type="button" onClick={() => onOpen({ run_id: t.run_id, company_id: t.company_id })} className="text-sm font-semibold text-green-800 hover:underline">Open the result</button>
          )}
        </Card>
      ))}
    </div>
  );
}
