// The Carbon survey, the fourth app inside FarmIntelytics (/carbon-survey), owner 26 Dec 2026: the carbon field survey
// farm by farm. Choose a member's parcel, stand on the farm, answer one question per screen (the GPS point first:
// tillage, residues, trees, fertiliser, fuel, animals) and go to the next farmer. Group carbon counts each member from
// their own survey (backend monitoring/services/carbon_survey.py). Works without signal: the form and the parcels are
// kept from the last time there was signal, and the answers wait on the phone (forms/offlineQueue.js) until they go.
import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CloudOff, MapPin, RefreshCw, Search } from 'lucide-react';
import AppFrame from '../../pages/apps/AppFrame';
import { CarbonSurveyIcon } from '../../pages/apps/AppIcons';
import { readOrgProfile } from '../../pages/org/orgProfile';
import StepForm from '../forms/StepForm';
import { serviceCall } from '../../services/serviceClient';
import { fetchParcels } from '../../services/smallholderApi';
import { flush, keep, waiting } from '../forms/offlineQueue';
import { btnLine, inputBox, main, muted, rowButton } from '../buddy/ui';

const CACHE = 'fi_carbon_survey_cache';
const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE) || '{}'); } catch { return {}; } };
const writeCache = (d) => { try { localStorage.setItem(CACHE, JSON.stringify({ ...readCache(), ...d, at: new Date().toISOString() })); } catch { /* storage full */ } };
const slim = (geo) => (geo?.features || []).map((f) => f.properties).filter(Boolean)
  .map((p) => ({ id: p.id, member_name: p.member_name, group_name: p.group_name, crop: p.crop, area_ha: p.area_ha }));

function Survey() {
  const [cached] = useState(readCache);
  const [form, setForm] = useState(cached.form || null);
  const [parcels, setParcels] = useState(cached.parcels || []);
  const [done, setDone] = useState(cached.done || []);
  const [find, setFind] = useState('');
  const [parcel, setParcel] = useState(null);
  const [answers, setAnswers] = useState({});
  const [outbox, setOutbox] = useState(0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const countWaiting = useCallback(() => waiting().then((w) => setOutbox(w.length)).catch(() => {}), []);
  const send = useCallback(async () => {
    setBusy(true);
    const r = await flush().catch((e) => ({ sent: 0, left: 0, error: e.message }));
    setNote(r.error ? r.error : r.sent ? `${r.sent} sent.` : r.left ? 'No signal: the surveys wait on this phone.' : '');
    await countWaiting();
    setBusy(false);
  }, [countWaiting]);

  useEffect(() => {
    Promise.all([serviceCall('/forms/carbon-survey', { quiet: true }), fetchParcels()])
      .then(([f, geo]) => { const list = slim(geo); setForm(f); setParcels(list); writeCache({ form: f, parcels: list }); })
      .catch(() => { /* no signal: the form and parcels kept from last time */ });
    countWaiting().then(send);
    window.addEventListener('online', send);
    return () => window.removeEventListener('online', send);
  }, [countWaiting, send]);

  const save = async (final) => {
    await keep({ formId: form.id, parcelId: parcel.id, label: `${parcel.member_name} · parcel ${parcel.id}`, answers: final });
    const list = [...new Set([...done, parcel.id])];
    setDone(list); writeCache({ done: list });
    setNote(`Saved for ${parcel.member_name}.`);
    setParcel(null);
    await countWaiting();
    send();
  };

  const status = (
    <div className={`flex items-center justify-between gap-3 rounded-xl border border-[var(--border-light)] bg-white px-4 py-3 text-sm ${main}`}>
      <span className="flex items-center gap-2">{outbox ? <CloudOff size={16} /> : null}{outbox ? `${outbox} waiting to send` : 'Everything is sent'}</span>
      {outbox > 0 && <button type="button" className={btnLine} onClick={send} disabled={busy}><RefreshCw size={15} />Send now</button>}
    </div>
  );

  if (parcel && form) {
    return (
      <div className="px-4 py-4 space-y-4">
        <button type="button" className={`${btnLine} !px-3`} onClick={() => setParcel(null)}><ArrowLeft size={16} />Farmers</button>
        <StepForm fields={form.fields || []} answers={answers} onChange={setAnswers}
          parcel={{ label: `${parcel.member_name} · parcel ${parcel.id}`, crop: parcel.crop, area_ha: parcel.area_ha }}
          onSubmit={save} submitLabel="Save and next farmer" />
      </div>
    );
  }
  const rows = parcels.filter((p) => !find || `${p.member_name} ${p.group_name} ${p.id}`.toLowerCase().includes(find.toLowerCase()))
    .sort((a, b) => (done.includes(a.id) ? 1 : 0) - (done.includes(b.id) ? 1 : 0));
  return (
    <div className="px-4 py-4 space-y-4 max-w-xl mx-auto">
      <div>
        <h1 className={`text-xl font-semibold ${main}`}>Carbon field survey</h1>
        <p className={`text-sm ${muted} mt-1`}>Choose the farmer's parcel and stand on the farm. Works without signal: the answers are sent when the signal is back.</p>
      </div>
      {parcels.length > 0 && (
        <div className="rounded-xl border border-[var(--border-light)] bg-white px-4 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className={`text-[15px] font-semibold ${main}`}>{parcels.filter((p) => done.includes(p.id)).length} of {parcels.length} parcels surveyed</span>
            <span className={`text-xs ${muted}`}>on this phone</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded bg-gray-100" aria-hidden="true">
            <div className="h-full rounded bg-[var(--brand-primary-dark)]" style={{ width: `${Math.round((parcels.filter((p) => done.includes(p.id)).length / parcels.length) * 100)}%` }} />
          </div>
        </div>
      )}
      {status}
      {note && <p className={`text-sm ${main}`}>{note}</p>}
      {!form && <p className={`text-sm ${muted}`}>Open this app once with signal to load the survey.</p>}
      <label className="relative block">
        <Search size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${muted}`} />
        <input className={`${inputBox} pl-9`} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Farmer, group or parcel" />
      </label>
      <ul className="space-y-2">
        {rows.slice(0, 200).map((p) => (
          <li key={p.id}>
            <button type="button" className={rowButton} onClick={() => { setParcel(p); setAnswers({}); setNote(''); }} disabled={!form}>
              {done.includes(p.id) ? <CheckCircle2 size={18} className="shrink-0 text-[var(--brand-primary)]" /> : <MapPin size={18} className="shrink-0 text-[var(--brand-primary)]" />}
              <span className="min-w-0">
                <span className={`block text-[15px] font-medium ${main} truncate`}>{p.member_name}</span>
                <span className={`block text-xs ${muted}`}>Parcel {p.id}{p.crop ? ` · ${p.crop}` : ''}{p.area_ha ? ` · ${Number(p.area_ha).toFixed(1)} ha` : ''}{done.includes(p.id) ? ' · surveyed on this phone' : ''}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!parcels.length && form && <p className={`text-sm ${muted}`}>No parcels registered yet: add members and their parcels in Smallholder first.</p>}
      {rows.length > 200 && <p className={`text-xs ${muted}`}>Search to find the others.</p>}
    </div>
  );
}

/** The Carbon survey app: one page, its own frame (way back to all apps). */
export default function CarbonSurveyApp() {
  const [profile] = useState(readOrgProfile);
  return (
    <AppFrame title="Carbon survey" subtitle={profile.name || profile.tenant} logo={CarbonSurveyIcon}>
      <Routes>
        <Route index element={<Survey />} />
        <Route path="*" element={<Navigate to="/carbon-survey" replace />} />
      </Routes>
    </AppFrame>
  );
}
