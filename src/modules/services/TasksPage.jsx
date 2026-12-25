import { bigNum } from '../../components/page/PageKit';
/**
 * Tasks page: shows the jobs this organisation started in the app (file screenings,
 * single-plot deforestation checks) with live status, a progress bar, estimated
 * finish time, and a link to the result. Polls every 4 s while any job is active.
 *
 * API: GET /farmintelytics-engine/agromonitoring/tasks
 *      GET /farmintelytics-engine/agromonitoring/tasks/{job_id}   (single refresh)
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { CheckCircle, Clock, Loader2, AlertCircle, ChevronRight, FileText, RefreshCw, Search } from 'lucide-react';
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

// Plain words in a colour, no capsules or outlines (owner, 15 Dec 2026); brand colours only.
const STATUS_META = {
  waiting:  { label: 'Waiting',  color: 'text-amber-800', Icon: Clock },
  running:  { label: 'Running',  color: 'text-green-800', Icon: Loader2 },
  done:     { label: 'Done',     color: 'text-green-800', Icon: CheckCircle },
  completed:{ label: 'Done',     color: 'text-green-800', Icon: CheckCircle },
  failed:   { label: 'Failed',   color: 'text-red-700',   Icon: AlertCircle },
};
const isActive = (t) => t.status === 'waiting' || t.status === 'running';
const isDone = (t) => t.status === 'done' || t.status === 'completed';
const dayOf = (iso) => {
  if (!iso) return 'Earlier';
  const d = new Date(iso); const today = new Date(); const y = new Date(); y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
};

/* ── one task: a row with its status, progress and actions ─────────────────── */
function TaskRow({ task, onOpen, onReport }) {
  const meta = STATUS_META[task.status] || STATUS_META.waiting;
  const { Icon } = meta;
  const pct = task.progress ?? 0;
  return (
    <li className="grid gap-3 py-4 sm:grid-cols-[1fr_15rem_auto] sm:items-center sm:gap-6">
      <div className="min-w-0">
        <p className="truncate font-semibold text-gray-900">{task.title}</p>
        <p className="mt-0.5 text-xs text-gray-500">
          {task.kind ? `${task.kind} · ` : ''}Started {fmt(task.created_at)}{isDone(task) && task.finished_at ? ` · finished ${fmt(task.finished_at)}` : ''}
        </p>
        {task.status === 'failed' && task.message && <p className="mt-1 text-sm text-red-700">{task.message}</p>}
      </div>
      <div className="space-y-1.5">
        <p className={`flex items-center gap-1.5 text-sm font-semibold ${meta.color}`}>
          <Icon size={14} className={task.status === 'running' ? 'animate-spin' : ''} aria-hidden="true" />{meta.label}
          {task.status === 'running' && pct > 0 && <span className="font-normal tabular-nums text-gray-500">{Math.round(pct)}%</span>}
        </p>
        {isActive(task) && (
          <>
            <div className="h-1.5 w-full overflow-hidden rounded-sm bg-gray-200">
              <div className={`h-full transition-all duration-700 ${task.status === 'running' ? 'bg-green-700' : 'bg-[#F2B233]'}`}
                style={{ width: `${task.status === 'waiting' ? 3 : Math.max(4, pct)}%` }} />
            </div>
            <p className="text-xs text-gray-500">
              {task.overdue
                ? `Taking longer than usual: running for ${fmtEta(task.running_for_seconds).replace('about ', '')}.`
                : task.status === 'waiting' ? `Number ${task.queue_position ?? '—'} in the queue.`
                  : `${task.step || 'Processing'}${task.eta_seconds != null ? ` · ${fmtEta(task.eta_seconds)} left` : ''}`}
            </p>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        {isDone(task) && task.report && (
          <button type="button" onClick={() => onReport(task)} className="inline-flex items-center gap-1.5 rounded-md bg-gray-100 px-3 py-1.5 text-sm font-semibold text-gray-800 hover:bg-gray-200">
            <FileText size={14} aria-hidden="true" />Report
          </button>
        )}
        {isDone(task) && task.open && (
          <button type="button" onClick={() => onOpen(task.open)} className="inline-flex items-center gap-1 rounded-md bg-green-800 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-900">
            Open<ChevronRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </li>
  );
}

/* ── main page ────────────────────────────────────────────────────────────── */
// Redesigned (owner, 18 Dec 2026: "the task page needs enhancement"): the figures first, then every task in one list
// with filters and a search, grouped by day, each row with its status, progress and actions.
export default function TasksPage({ service, onNavigate }) {
  const [tasks, setTasks] = useState([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState(null);   // a finished farm check's PDF, read on the page
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const [from, setFrom] = useState('');      // dates as YYYY-MM-DD (owner, 18 Dec 2026: filter by kind and by dates)
  const [to, setTo] = useState('');
  const [limit, setLimit] = useState(30);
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
      setError(e.message || 'The tasks could not be loaded.');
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

  const counts = {
    running: tasks.filter((t) => t.status === 'running').length,
    waiting: tasks.filter((t) => t.status === 'waiting').length,
    done: tasks.filter(isDone).length,
    failed: tasks.filter((t) => t.status === 'failed').length,
  };
  const needle = q.trim().toLowerCase();
  const shown = tasks
    .filter((t) => (filter === 'all' ? true : filter === 'done' ? isDone(t) : t.status === filter))
    .filter((t) => !needle || String(t.title || '').toLowerCase().includes(needle))
    .filter((t) => !kind || t.kind === kind)
    .filter((t) => { const d = String(t.created_at || '').slice(0, 10); return (!from || d >= from) && (!to || d <= to); })
    .sort((a, b) => (isActive(b) - isActive(a)) || String(b.created_at || '').localeCompare(String(a.created_at || '')));
  const days = [];
  shown.slice(0, limit).forEach((t) => {
    const k = isActive(t) ? 'In progress' : dayOf(t.finished_at || t.created_at);
    const last = days[days.length - 1];
    if (last && last[0] === k) last[1].push(t); else days.push([k, [t]]);
  });

  return (
    <div className="space-y-8 p-6 md:p-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-gray-900">My tasks</h2>
          <p className="mt-1 max-w-2xl text-sm text-gray-600">
            The uploads, plot checks and farm checks you started, with where each one stands and its report. Your own tasks run ahead of scheduled background work.
          </p>
        </div>
        <button type="button" onClick={() => load()} className="inline-flex items-center gap-1.5 rounded-md bg-gray-100 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-200" title="Refresh">
          <RefreshCw size={15} aria-hidden="true" />Refresh
        </button>
      </div>

      {/* The figures are the filter (owner, 18 Dec 2026: the page checked again): no second row of tabs. */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[['all', 'All tasks', tasks.length, 'text-gray-900'], ['running', 'Running', counts.running, 'text-green-800'], ['waiting', 'Waiting', counts.waiting, 'text-amber-800'],
          ['done', 'Finished', counts.done, 'text-gray-900'], ['failed', 'Failed', counts.failed, counts.failed ? 'text-red-700' : 'text-gray-900']].map(([id, label, n, tone]) => (
          <button key={id} type="button" onClick={() => { setFilter(id); setLimit(30); }} aria-pressed={filter === id}
            className={`rounded-2xl px-4 py-3 text-left ${filter === id ? 'bg-gray-200' : 'bg-gray-50 hover:bg-gray-100'}`}>
            <span className={`block text-sm ${filter === id ? 'font-bold text-gray-900' : 'font-semibold text-gray-600'}`}>{label}</span>
            <span title={loading ? '' : Number(n || 0).toLocaleString()} className={`block font-display text-2xl font-semibold tabular-nums whitespace-nowrap overflow-hidden text-ellipsis ${tone}`}>{loading ? '—' : bigNum(n)}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-[14rem] flex-1 items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 py-2">
          <Search size={15} className="text-gray-400" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a task by name" className="w-full text-sm outline-none" aria-label="Find a task by name" />
        </label>
        <label className="text-xs font-semibold text-gray-500">Kind
          <select value={kind} onChange={(e) => { setKind(e.target.value); setLimit(30); }}
            className="mt-1 block rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-normal text-gray-900">
            <option value="">Every kind</option>
            {[...new Set(tasks.map((t) => t.kind).filter(Boolean))].sort().map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-gray-500">From
          <input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setLimit(30); }}
            className="mt-1 block rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-sm font-normal text-gray-900" />
        </label>
        <label className="text-xs font-semibold text-gray-500">To
          <input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setLimit(30); }}
            className="mt-1 block rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-sm font-normal text-gray-900" />
        </label>
        {(kind || from || to || q || filter !== 'all') && (
          <button type="button" onClick={() => { setKind(''); setFrom(''); setTo(''); setQ(''); setFilter('all'); }}
            className="rounded-md bg-gray-100 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-200">Clear the filters</button>
        )}
      </div>

      {error && <p className="rounded-2xl bg-gray-50 px-4 py-3 text-sm text-red-700">{error} <button type="button" onClick={() => load()} className="font-semibold text-green-800 hover:underline">Try again</button></p>}

      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-gray-50" />)}
        </div>
      )}

      {!loading && days.map(([day, list]) => (
        <section key={day}>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">{day}</h3>
          <ul className="divide-y divide-gray-200">
            {list.map((t) => <TaskRow key={t.id} task={t} onOpen={handleOpen} onReport={openReport} />)}
          </ul>
        </section>
      ))}
      {!loading && shown.length > limit && (
        <button type="button" onClick={() => setLimit(limit + 30)} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-200">
          Show {Math.min(30, shown.length - limit)} more of {shown.length - limit}
        </button>
      )}

      {!loading && !error && shown.length === 0 && (
        <div className="rounded-2xl bg-gray-50 px-6 py-10 text-center">
          <p className="font-semibold text-gray-800">{tasks.length ? 'No task matches.' : 'No tasks yet.'}</p>
          <p className="mt-1 text-sm text-gray-600">
            {tasks.length ? 'Choose another filter, change the dates or clear the search.' : 'When you screen a file or run a check, it appears here with its progress and its result.'}
          </p>
        </div>
      )}
      {viewing && <PdfViewer {...viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
