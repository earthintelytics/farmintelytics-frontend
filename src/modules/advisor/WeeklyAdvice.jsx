import { useCallback, useEffect, useState } from 'react';
import { CloudRain, MapPin, RefreshCw, Sun, Wind } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { PageLoader } from '../../components/page/PageKit';

/**
 * This week, field by field (owner, 15 Dec 2026): the advice the pipeline made at the latest monitoring run from each
 * block's condition and the 7-day forecast (backend GET /advisor/weekly, pipeline weekly_advice.py). Most urgent first.
 */
const PRIO = {
  act_now: ['Act now', 'bg-red-50 text-red-800'],
  this_week: ['This week', 'bg-gray-100 text-amber-800'],
  watch: ['Good to know', 'bg-gray-100 text-gray-700'],
};
const day = (d) => { try { return new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }); } catch { return d; } };

export default function WeeklyAdvice({ module = '', onAsk }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    serviceCall(`/advisor/weekly${module ? `?module=${encodeURIComponent(module)}` : ''}`)
      .then(setData).catch((e) => { setData({ advice: [] }); setError(e?.message || 'Could not load this week\'s advice'); });
  }, [module]);
  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect
  if (data === null) return <PageLoader />;
  const items = data.advice || [];
  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">This week</h2>
          <p className="text-sm text-gray-500 mt-1">
            {data.made_on ? `What to do in each field, made on ${data.made_on}${data.picture_date ? ` from the satellite picture of ${data.picture_date}` : ''} and the 7-day forecast.`
              : 'What to do in each field, most urgent first.'}
          </p>
        </div>
        <button type="button" onClick={load} aria-label="Refresh" className="p-2 rounded-lg text-gray-500 hover:bg-gray-100"><RefreshCw size={18} /></button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      {data.out_of_date && (
        <p className="text-sm rounded-xl bg-gray-50 px-4 py-3 text-gray-800">
          This advice is from a run more than a week ago: the weather part may no longer hold. Run the monitoring again for this week.
        </p>
      )}
      {(data.forecast || []).length > 0 && (
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {data.forecast.map((d) => (
            <div key={d.date} className="rounded-lg bg-gray-50 px-1 py-2">
              <p className="text-xs font-semibold text-gray-700">{day(d.date)}</p>
              <p className="mt-1 text-xs text-gray-600 inline-flex items-center gap-0.5">{d.rain_mm >= 1 ? <CloudRain size={12} /> : <Sun size={12} />}{Math.round(d.rain_mm)} mm</p>
              <p className="text-xs text-gray-600">{d.tmax != null ? `${Math.round(d.tmax)}°` : ''}</p>
              <p className="text-[11px] text-gray-500 inline-flex items-center gap-0.5"><Wind size={11} />{d.wind_kmh != null ? Math.round(d.wind_kmh) : ''}</p>
            </div>
          ))}
        </div>
      )}
      {/* Before the first run (owner, 23 Dec 2026: no blank pages): monitoring never starts by itself (no automatic
          runs, 1 Dec 2026), so say who starts it and what can be done meanwhile. */}
      {!data.made_on && !error && (
        <div className="rounded-2xl bg-gray-50 p-6">
          <p className="font-display text-lg font-semibold text-gray-900">Your first advice comes after the first monitoring run</p>
          <p className="mt-1 max-w-xl text-sm text-gray-600">Monitoring starts when your FarmIntelytics team switches it on for your fields, once their boundaries are in. Ask them to start it. Meanwhile, you can ask the advisor about your farm and the weather.</p>
          {onAsk && <button type="button" onClick={() => onAsk('What can you tell me about my fields and this week\'s weather?')} className="mt-4 rounded-md bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white">Ask the advisor</button>}
        </div>
      )}
      {items.length === 0 && data.made_on && (
        <div className="rounded-xl bg-gray-50 p-5">
          <p className="text-sm font-medium">Nothing needs action this week.</p>
          <p className="text-sm text-gray-500 mt-1">No block is weakening or drying, and the weather needs no change of plan.</p>
        </div>
      )}
      {/* Two columns on a wide screen (owner, 24 Dec 2026: use the page width, no long strips) */}
      <div className="grid gap-4 xl:grid-cols-2">
      {items.map((it, i) => {
        const [label, cls] = PRIO[it.priority] || PRIO.watch;
        return (
          <article key={`${it.kind}-${i}`} className="rounded-xl bg-gray-50 p-4 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-md ${cls}`}>{label}</span>
              <span className="text-sm font-semibold">{it.title}</span>
            </div>
            <p className="text-sm text-gray-800">{it.action}</p>
            <p className="text-sm text-gray-500">{it.why}</p>
            <div className="flex flex-wrap items-center gap-4">
              {it.gps && (
                <a href={`https://www.google.com/maps?q=${it.gps[0]},${it.gps[1]}`} target="_blank" rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-medium text-green-800 hover:underline"><MapPin size={14} />Open the point on a map</a>
              )}
              {onAsk && (
                <button type="button" onClick={() => onAsk(`${it.title}: ${it.why} What exactly should we do?`)}
                  className="text-sm font-medium text-green-800 hover:underline">Ask the advisor about this</button>
              )}
            </div>
          </article>
        );
      })}
      </div>
      {(data.notes || []).map((n) => <p key={n} className="text-xs text-gray-500">{n}</p>)}
      {(data.sources || []).length > 0 && (
        <p className="text-xs text-gray-500">From: {data.sources.map((s) => s.name).join('; ')}. {(data.limits || [])[0] || ''}</p>
      )}
    </section>
  );
}
