/**
 * Tasks page — shows the jobs this organisation started in the app (file screenings,
 * single-plot deforestation checks) with live status, a progress bar, estimated
 * finish time, and a link to the result. Polls every 4 s while any job is active.
 *
 * API: GET /farmintelytics-engine/agromonitoring/tasks
 *      GET /farmintelytics-engine/agromonitoring/tasks/{job_id}   (single refresh)
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { CheckCircle, Clock, Loader2, AlertCircle, ChevronRight, FileText, RefreshCw } from 'lucide-react';
import { PdfViewer } from './eudrUploadParts';
import { serviceCall } from '../../services/serviceClient';

/* ── helpers ──────────────────────────────────────────────────────────────── */
const fmt = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

const fmtEta = (secs) => {
  if (!secs || secs < 5) return 'almost done';
  if (secs < 60) return `about ${Math.round(secs)} s`;
  const m = Math.round(secs / 60);
  if (m >= 90) { const hr = Math.floor(m / 60); return `about ${hr} h ${m % 60} min`; }
  return `about ${m} min`;
};

// Plain words in a colour on a grey card: no coloured outlines, no capsules (owner, 15 Dec 2026).
const STATUS_META = {
  waiting:  { label: 'Waiting',    color: 'text-amber-800',  bg: 'bg-gray-50', border: 'border-transparent', Icon: Clock },
  running:  { label: 'Running',    color: 'text-blue-700',   bg: 'bg-gray-50', border: 'border-transparent', Icon: Loader2 },
  done:     { label: 'Done',       color: 'text-green-700',  bg: 'bg-gray-50', border: 'border-transparent', Icon: CheckCircle },
  failed:   { label: 'Failed',     color: 'text-red-700',    bg: 'bg-gray-50', border: 'border-transparent', Icon: AlertCircle },
  completed:{ label: 'Done',       color: 'text-green-700',  bg: 'bg-gray-50', border: 'border-transparent', Icon: CheckCircle },
};

/* ── single task card ─────────────────────────────────────────────────────── */
function TaskCard({ task, onOpen, onReport }) {
  const meta = STATUS_META[task.status] || STATUS_META.waiting;
  const { Icon } = meta;
  const isActive = task.status === 'waiting' || task.status === 'running';
  const pct = task.progress ?? 0;

  return (
    <div className={`rounded-lg ${meta.bg} p-5 flex flex-col gap-3`}>
      {/* header row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-900 truncate">{task.title}</p>
          <p className="text-xs text-gray-500 mt-0.5">{fmt(task.created_at)}</p>
        </div>
        <span className={`flex items-center gap-1.5 text-xs font-semibold shrink-0 ${meta.color}`}>
          <Icon size={12} className={task.status === 'running' ? 'animate-spin' : ''} />
          {meta.label}
        </span>
      </div>

      {/* progress bar (waiting + running) */}
      {isActive && (
        <div className="space-y-1.5">
          <div className="h-1.5 w-full bg-gray-200 overflow-hidden">
            <div
              className={`h-full transition-all duration-700 ${task.status === 'running' ? 'bg-blue-500' : 'bg-amber-400'}`}
              style={{ width: `${task.status === 'waiting' ? 2 : Math.max(4, pct)}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-gray-500 font-medium">
            <span>{task.step || (task.status === 'waiting' ? `Position ${task.queue_position ?? '—'} in queue` : 'Processing…')}</span>
            {task.overdue
              ? <span className="text-amber-700">Taking longer than usual · running for {fmtEta(task.running_for_seconds).replace('about ', '')}</span>
              : task.eta_seconds != null && <span>{fmtEta(task.eta_seconds)} remaining</span>}
          </div>
        </div>
      )}

      {/* done: show time taken */}
      {task.status === 'done' && task.finished_at && (
        <p className="text-xs text-gray-500">
          Finished {fmt(task.finished_at)}
        </p>
      )}

      {/* failed message */}
      {task.status === 'failed' && task.message && (
        <p className="text-xs text-red-700">{task.message}</p>
      )}

      {/* open result button */}
      {(task.status === 'done' || task.status === 'completed') && (task.open || task.report) && (
        <div className="flex flex-wrap items-center gap-4">
          {task.report && (
            <button onClick={() => onReport(task)} className="flex items-center gap-1 text-xs font-semibold text-green-700 hover:text-green-900">
              <FileText size={13} /> Report (PDF)
            </button>
          )}
          {task.open && (
            <button onClick={() => onOpen(task.open)} className="flex items-center gap-1 text-xs font-semibold text-green-700 hover:text-green-900">
              View results <ChevronRight size={13} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ── main page ────────────────────────────────────────────────────────────── */
export default function TasksPage({ service, onNavigate }) {
  const [tasks, setTasks] = useState([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState(null);   // a finished farm check's PDF, read on the page
  const timerRef = useRef(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const r = await serviceCall('/tasks');
      // Each service's own work (owner, 16 Dec 2026): farm checks on Farm credit & risk, the rest elsewhere.
      const mine = (t) => (service === 'farm-risk' ? t.open?.page === 'farm-risk' : t.open?.page !== 'farm-risk');
      setTasks((r.data ?? []).filter(mine));
      setActive(r.active ?? 0);
      setError('');
    } catch (e) {
      setError(e.message || 'Could not load tasks');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [service]);

  /* initial load + live poll every 4 s when any task is active */
  useEffect(() => {
    Promise.resolve().then(load);   // after this render, not inside it
  }, [load]);

  useEffect(() => {
    clearInterval(timerRef.current);
    if (active > 0) {
      timerRef.current = setInterval(() => load(true), 4000);
    }
    return () => clearInterval(timerRef.current);
  }, [active, load]);

  /* open a finished task: navigate to its page */
  const handleOpen = ({ page, id }) => {
    if (onNavigate) onNavigate(page, id);
  };

  const openReport = (t) => setViewing({ path: t.report.path, name: t.report.name, title: `${t.title}: report`, wait: 'The first time takes a few seconds: the report is drawn with the maps of your farms. After that it opens at once.', });

  const waiting = tasks.filter((t) => t.status === 'waiting');
  const running = tasks.filter((t) => t.status === 'running');
  const done    = tasks.filter((t) => t.status === 'done' || t.status === 'completed' || t.status === 'failed');

  return (
    <div className="p-6 md:p-10 max-w-2xl space-y-8">
      {/* header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">My tasks</h2>
          <p className="text-sm text-gray-500 mt-1">
            Your uploads, plots and farm checks, with where each stands and its report. Your tasks run ahead of scheduled background jobs.
          </p>
        </div>
        <button
          onClick={() => load()}
          className="p-2 rounded-xl hover:bg-gray-50 text-gray-400 hover:text-gray-700 transition-colors mt-1"
          title="Refresh"
        >
          <RefreshCw size={16} />
        </button>
      </div>

      {/* error */}
      {error && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {/* loading skeleton */}
      {loading && (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="rounded-lg bg-gray-50 h-24 animate-pulse" />
          ))}
        </div>
      )}

      {/* active: running first, then waiting */}
      {!loading && (running.length > 0 || waiting.length > 0) && (
        <section className="space-y-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Active</h3>
          {[...running, ...waiting].map((t) => (
            <TaskCard key={t.id} task={t} onOpen={handleOpen} onReport={openReport} />
          ))}
        </section>
      )}

      {/* finished */}
      {!loading && done.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Finished</h3>
          {done.map((t) => (
            <TaskCard key={t.id} task={t} onOpen={handleOpen} onReport={openReport} />
          ))}
        </section>
      )}

      {/* empty */}
      {!loading && tasks.length === 0 && !error && (
        <div className="rounded-lg bg-gray-50 px-6 py-10 text-center space-y-2">
          <p className="text-sm font-semibold text-gray-700">No tasks yet</p>
          <p className="text-xs text-gray-500">
            When you screen a file or run a deforestation check, it appears here with its progress and result.
          </p>
        </div>
      )}
      {viewing && <PdfViewer {...viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
