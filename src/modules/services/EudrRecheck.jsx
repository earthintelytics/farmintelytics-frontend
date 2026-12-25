import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { ConfirmPay, DoneNote, SecondaryButton } from '../../components/page/PageKit';
import { B } from './eudrUpload';
import { naira, num } from './eudrWords';

/**
 * Re-check before shipping (owner, 24 Dec 2026; backend services/eudr_batch.recheck). A deforestation result older
 * than the admin's limit is flagged in the upload's readiness; this runs the check again at the deforestation price,
 * after a window with the price and the balance, and a receipt after. The plots keep their legality and ground
 * decisions; their verdicts follow the fresh result. Nothing runs by itself.
 * step: the readiness step "fresh" (label, todo, age_days), when the result is older than the limit.
 */
const day = (t) => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '–');

export default function RecheckNote({ b, step, setErr, onStarted }) {
  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  if (!step || step.ok) return null;
  const ask = async () => {
    setBusy(true); setErr('');
    try { setQuote(await serviceCall(`${B}/${b.id}/recheck`, { quiet: true })); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const run = async () => {
    setBusy(true); setErr('');
    try {
      await serviceCall(`${B}/${b.id}/recheck`, { method: 'POST', quiet: true });
      setDone({ title: 'Re-check started', text: 'The deforestation check runs again on every plot of the upload. The page updates as each part finishes; the legality answers and ground decisions stay.',
        lines: [['Plots', num(quote?.plots)], ...(quote?.quote ? [['Held from your wallet', naira(quote.quote.cost_minor)]] : [])] });
      setQuote(null);
      onStarted?.();
    } catch (e) { setQuote(null); setErr(e.message); } finally { setBusy(false); }
  };
  const q = quote?.quote;
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-gray-50 px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-gray-900">The deforestation result is {num(step.age_days)} days old.</p>
        <p className="text-sm text-gray-600">{step.todo}</p>
      </div>
      <SecondaryButton onClick={ask} disabled={busy}><RefreshCw size={15} className={busy ? 'animate-spin' : ''} />Re-check before shipping</SecondaryButton>
      {quote && (
        <ConfirmPay title="Check the upload again?" text={`The deforestation check runs again on its ${num(quote.plots)} plots, last checked on ${day(quote.checked_at)}.`}
          lines={q ? [['Area', `${num(q.area_ha)} ha`], ['Price', `${naira(q.price_per_ha_minor)} a hectare`], ['Cost', naira(q.cost_minor), true],
            ['Balance now', naira(q.balance_minor)], ['Balance after', naira(q.balance_minor - q.cost_minor)]] : [['Cost', 'Not charged']]}
          question={q ? `Are you sure? ${naira(q.cost_minor)} is held from your wallet; only the area really checked is charged.` : 'Are you sure?'}
          confirmLabel="Yes, check again" busy={busy} onConfirm={run} onCancel={() => setQuote(null)} />
      )}
      {done && <DoneNote {...done} onClose={() => setDone(null)} />}
    </div>
  );
}
