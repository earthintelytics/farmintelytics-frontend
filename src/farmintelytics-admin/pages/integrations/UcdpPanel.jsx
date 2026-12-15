import { useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { fetchUcdpStatus, loadUcdp } from '../../../services/adminApi';

/** UCDP security records: what is loaded, and a button to load the newest files (owner, 15 Dec 2026). */
export default function UcdpPanel() {
  const [status, setStatus] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = () => fetchUcdpStatus().then(setStatus).catch(() => {});
  const running = ['queued', 'running'].includes(status?.job?.status);
  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(refresh, 10000);
    return () => clearInterval(t);
  }, [running]);
  const load = async () => {
    setBusy(true); setMsg('');
    try { const r = await loadUcdp(); setMsg(r.message || ''); await refresh(); } catch (e) { setMsg(e.message); }
    setBusy(false);
  };
  const l = status?.loaded;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={load} disabled={busy || running}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 disabled:opacity-50 transition-colors">
        {busy || running ? <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-500" /> : <RefreshCw className="w-3.5 h-3.5 text-gray-500" />}
        {running ? `Loading UCDP data… ${status.job.progress || 0}%` : 'Load latest UCDP data'}
      </button>
      <span className="text-xs text-gray-600">
        {l ? `${Number(l.events).toLocaleString()} events, ${l.first_date} to ${l.last_date}; loaded ${String(l.built_at).slice(0, 10)}`
          : 'Not loaded yet: farm checks show security as not checked.'}
        {status?.job?.status === 'failed' && <span className="text-red-700"> The last load failed: {status.job.error?.slice(0, 160)}</span>}
        {msg && <span className="text-gray-500"> {msg}</span>}
      </span>
    </div>
  );
}
