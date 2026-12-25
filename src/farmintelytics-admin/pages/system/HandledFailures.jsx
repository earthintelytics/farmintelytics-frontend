import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchHandledFailures } from '../../../services/adminApi';

const ago = (t) => {
  const s = Math.max(0, Date.now() / 1000 - t);
  return s < 90 ? 'just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`;
};

/** Failures that pages and tasks handled quietly (owner, 25 Dec 2026: no hidden errors). The page still worked, with
 *  a fallback; this list says where it happened so the cause can be fixed. The full traceback is in the server log. */
export default function HandledFailures() {
  const [items, setItems] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => { setErr(''); fetchHandledFailures().then((d) => setItems(d.items || [])).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-gray-900">Handled failures</h3>
          <p className="mt-1 text-sm text-gray-600">Where a page or task fell back quietly in the last week. Each one still worked for the person; the cause is worth fixing. The server log has the full error.</p>
        </div>
        <button type="button" onClick={load} className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 text-sm font-semibold text-gray-800 hover:bg-gray-50"><RefreshCw size={15} />Refresh</button>
      </div>
      {err && <p className="rounded-2xl bg-gray-50 px-4 py-3 text-sm text-red-700">{err}</p>}
      {items && items.length === 0 && <p className="rounded-2xl bg-gray-50 px-5 py-8 text-center text-sm text-gray-600">No handled failure in the last week.</p>}
      {items && items.length > 0 && (
        <div className="fi-table-wrap">
          <table className="fi-table">
            <thead><tr><th>Where</th><th>What</th><th className="!text-right">Times</th><th>Last</th></tr></thead>
            <tbody>
              {items.map((x) => (
                <tr key={x.where}>
                  <td className="whitespace-nowrap font-mono text-xs text-gray-900">{x.where}</td>
                  <td className="text-sm text-gray-700 break-words">{x.what}</td>
                  <td className="fi-num">{Number(x.count).toLocaleString()}</td>
                  <td className="whitespace-nowrap text-sm text-gray-600">{ago(x.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
