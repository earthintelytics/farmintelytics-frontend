// Forms in the EUDR field agent app (/eudr-agent/forms): choose a farmer's parcel, fill the legality form one question
// per screen, photograph the documents, save and go to the next farmer. Without signal the answers wait on the phone
// (forms/offlineQueue.js) and are sent when the signal is back; the organisation approves them in Smallholder farmers › Answers to review.
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CloudOff, MapPin, RefreshCw, Search } from 'lucide-react';
import StepForm from '../forms/StepForm';
import { fetchForms, fetchLegalityForm, fetchLegalityKnown } from '../../services/formsApi';
import { fetchParcels } from '../../services/smallholderApi';
import { flush, keep, readCache, waiting, writeCache } from '../forms/offlineQueue';
import { btnLine, inputBox, main, muted, rowButton } from './ui';

const slim = (geo) => (geo?.features || []).map((f) => f.properties).filter(Boolean)
  .map((p) => ({ id: p.id, member_name: p.member_name, group_name: p.group_name, crop: p.crop, area_ha: p.area_ha }));

// The forms the organisation turned on for the app (Settings, FarmIntelytics app); all of them until it chooses.
const inApp = () => { try { return JSON.parse(localStorage.getItem('fi_app') || 'null')?.forms || null; } catch { return null; } };

/** Any other form (for example member registration): filled one question per screen, kept on the phone, sent later. */
function OtherForm({ form, onBack, onSaved }) {
  const [answers, setAnswers] = useState({});
  const save = async (final) => {
    await keep({ formId: form.id, parcelId: null, label: form.title, answers: final });
    onSaved(`Saved: ${form.title}.`);
  };
  return (
    <div className="px-4 py-4 space-y-4">
      <button type="button" className={`${btnLine} !px-3`} onClick={onBack}><ArrowLeft size={16} />Forms</button>
      <p className={`text-[15px] font-semibold ${main}`}>{form.title}</p>
      <StepForm fields={form.fields || []} answers={answers} onChange={setAnswers} onSubmit={save} submitLabel="Save" />
    </div>
  );
}

export default function FormsScreen() {
  const [cached] = useState(readCache);
  const [others, setOthers] = useState(cached.others || []);
  const [other, setOther] = useState(null);
  const [legal, setLegal] = useState(false);
  const [form, setForm] = useState(cached.form || null);
  const [parcels, setParcels] = useState(cached.parcels || []);
  const [find, setFind] = useState('');
  const [parcel, setParcel] = useState(null);
  const [known, setKnown] = useState({});
  const [answers, setAnswers] = useState({});
  const [outbox, setOutbox] = useState(0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const countWaiting = useCallback(() => waiting().then((w) => setOutbox(w.length)).catch(() => {}), []);
  const send = useCallback(async () => {
    setBusy(true);
    const r = await flush().catch((e) => ({ sent: 0, left: 0, error: e.message }));
    setNote(r.error ? r.error : r.sent ? `${r.sent} sent.` : r.left ? 'No signal: they wait on this phone.' : '');
    await countWaiting();
    setBusy(false);
  }, [countWaiting]);

  // Fresh form and parcels when there is signal (kept for the next time there is none), and the outbox sent.
  useEffect(() => {
    Promise.all([fetchLegalityForm(), fetchParcels()])
      .then(([f, geo]) => { const list = slim(geo); setForm(f); setParcels(list); writeCache({ form: f, parcels: list }); })
      .catch(() => {});
    fetchForms().then((list) => {
      const on = inApp();
      // The legality form has its own screen here and the carbon survey its own app: neither is listed again.
      const rest = (Array.isArray(list) ? list : []).filter((f) => !['legality', 'carbon_survey'].includes(f.purpose) && (!on || on.includes(f.id)));
      setOthers(rest); writeCache({ others: rest });
    }).catch(() => {});
    countWaiting().then(send);
    window.addEventListener('online', send);
    return () => window.removeEventListener('online', send);
  }, [countWaiting, send]);

  const choose = async (p) => {
    setParcel(p); setKnown({}); setAnswers({}); setNote('');
    // What is already known comes with signal; without it every question is shown.
    try { const k = await fetchLegalityKnown(p.id); setKnown(k.known || {}); setAnswers(k.known || {}); } catch { /* offline */ }
  };
  const save = async (final) => {
    const changed = Object.fromEntries(Object.entries(final).filter(([k, v]) => v !== known[k]));
    await keep({ formId: form.id, parcelId: parcel.id, label: `${parcel.member_name} · parcel ${parcel.id}`, answers: changed });
    setParcel(null);
    setNote(`Saved for ${parcel.member_name}.`);
    await countWaiting();
    send();
  };

  const status = (
    <div className={`flex items-center justify-between gap-3 rounded-xl border border-[var(--border-light)] bg-white px-4 py-3 text-sm ${main}`}>
      <span className="flex items-center gap-2">{outbox ? <CloudOff size={16} /> : null}{outbox ? `${outbox} waiting to send` : 'Everything is sent'}</span>
      {outbox > 0 && <button type="button" className={btnLine} onClick={send} disabled={busy}><RefreshCw size={15} />Send now</button>}
    </div>
  );

  if (other) return <OtherForm form={other} onBack={() => setOther(null)} onSaved={(n) => { setOther(null); setNote(n); countWaiting().then(send); }} />;
  const legalOn = !form || !inApp() || inApp().includes(form.id);
  if (!legal && others.length > 0) {
    return (
      <div className="px-4 py-4 space-y-4">
        <div>
          <h1 className={`text-xl font-semibold ${main}`}>Forms</h1>
          <p className={`text-sm ${muted} mt-1`}>Works without signal: what you save is sent when the signal is back.</p>
        </div>
        {status}
        {note && <p className={`text-sm ${main}`}>{note}</p>}
        <ul className="space-y-2">
          {legalOn && <li><button type="button" className={rowButton} onClick={() => setLegal(true)}><MapPin size={18} className="shrink-0 text-[var(--brand-primary)]" />
            <span className={`text-[15px] font-medium ${main}`}>Legality form (a member's parcel)</span></button></li>}
          {others.map((f) => (
            <li key={f.id}><button type="button" className={rowButton} onClick={() => setOther(f)}><MapPin size={18} className="shrink-0 text-[var(--brand-primary)]" />
              <span className={`text-[15px] font-medium ${main}`}>{f.title}</span></button></li>
          ))}
        </ul>
      </div>
    );
  }

  if (parcel && form) {
    return (
      <div className="px-4 py-4 space-y-4">
        <button type="button" className={`${btnLine} !px-3`} onClick={() => setParcel(null)}><ArrowLeft size={16} />Farmers</button>
        <StepForm fields={form.fields} answers={answers} onChange={setAnswers} known={known}
          parcel={{ label: `${parcel.member_name} · parcel ${parcel.id}`, crop: parcel.crop, area_ha: parcel.area_ha }}
          onSubmit={save} submitLabel="Save and next farmer" />
      </div>
    );
  }

  const rows = parcels.filter((p) => !find || `${p.member_name} ${p.group_name} ${p.id}`.toLowerCase().includes(find.toLowerCase()));
  return (
    <div className="px-4 py-4 space-y-4">
      {others.length > 0 && <button type="button" className={`${btnLine} !px-3`} onClick={() => setLegal(false)}><ArrowLeft size={16} />Forms</button>}
      <div>
        <h1 className={`text-xl font-semibold ${main}`}>Legality form</h1>
        <p className={`text-sm ${muted} mt-1`}>Choose the farmer's parcel. Works without signal: the answers are sent when the signal is back.</p>
      </div>
      {status}
      {note && <p className={`text-sm ${main}`}>{note}</p>}
      {!form && <p className={`text-sm ${muted}`}>Open this screen once with signal to load the form.</p>}
      <label className="relative block">
        <Search size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${muted}`} />
        <input className={`${inputBox} pl-9`} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Farmer, group or parcel" />
      </label>
      <ul className="space-y-2">
        {rows.slice(0, 200).map((p) => (
          <li key={p.id}>
            <button type="button" className={rowButton} onClick={() => choose(p)} disabled={!form}>
              <MapPin size={18} className="shrink-0 text-[var(--brand-primary)]" />
              <span className="min-w-0">
                <span className={`block text-[15px] font-medium ${main} truncate`}>{p.member_name}</span>
                <span className={`block text-xs ${muted}`}>Parcel {p.id}{p.crop ? ` · ${p.crop}` : ''}{p.group_name ? ` · ${p.group_name}` : ''}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!parcels.length && form && <p className={`text-sm ${muted}`}>No parcels registered yet.</p>}
      {rows.length > 200 && <p className={`text-xs ${muted}`}>Search to find the others.</p>}
    </div>
  );
}
