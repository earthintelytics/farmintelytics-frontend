// EUDR field work in FarmIntelytics Buddy (/buddy/eudr), for field agents (owner, 7 Dec 2026):
// - Batch farms: choose a batch and a farm, fill its legality form one question per screen;
// - Ground visits: the farms the satellite flagged (batches and registered parcels), with a photo taken at the farm, the
//   GPS position, what was found, the planting year and a note, into the farm's Ground check;
// - Registered parcels: the legality form of a member's parcel (FormsScreen).
// Everything works without signal: the lists and the form are kept from the last time there was signal, and the work
// waits on the phone (eudrOutbox.js) until it can be sent.
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Camera, CloudOff, Leaf, MapPin, RefreshCw, Search, ShieldAlert, Trash2, Users } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { fetchLegalityForm } from '../../services/formsApi';
import StepForm from '../forms/StepForm';
import { typeInfo } from '../forms/fieldTypes';
import { FINDINGS } from '../services/eudrWords';
import { shrink } from './photo';
import { drop, flush, keep, readCache, waiting, writeCache } from './eudrOutbox';
import { btnLine, btnPrimary, inputBox, main, muted, rowButton } from './ui';

const SAT = { review: 'Needs review', fail: 'Deforestation found' };

function Outbox({ refresh }) {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const load = useCallback(() => waiting().then(setItems).catch(() => {}), []);
  const send = useCallback(async () => {
    setBusy(true);
    const r = await flush().catch((e) => ({ sent: 0, left: 0, refused: [], error: e.message }));
    setNote(r.error || (r.sent ? `${r.sent} sent.` : r.left ? 'No signal: the work waits on this phone.' : ''));
    await load();
    setBusy(false);
  }, [load]);
  useEffect(() => {
    load().then(send);
    window.addEventListener('online', send);
    return () => window.removeEventListener('online', send);
  }, [load, send, refresh]);
  const left = items.filter((i) => !i.error);
  const refused = items.filter((i) => i.error);
  return (
    <div className="space-y-2">
      <div className={`flex items-center justify-between gap-3 rounded-xl border border-[var(--border-light)] bg-white px-4 py-3 text-sm ${main}`}>
        <span className="flex items-center gap-2">{left.length ? <CloudOff size={16} /> : null}{left.length ? `${left.length} waiting to send` : 'Everything is sent'}</span>
        {left.length > 0 && <button type="button" className={btnLine} onClick={send} disabled={busy}><RefreshCw size={15} />Send now</button>}
      </div>
      {note && <p className={`text-sm ${main}`}>{note}</p>}
      {refused.map((i) => (
        <div key={i.uuid} className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm">
          <span><span className="font-semibold text-red-800">Not sent: {i.label}</span><span className="block text-red-700">{i.error}</span></span>
          <button type="button" aria-label="Remove" className="text-red-700" onClick={() => drop(i.uuid).then(load)}><Trash2 size={16} /></button>
        </div>
      ))}
    </div>
  );
}

// ── Batch farms ──────────────────────────────────────────────────────────────────────────────────────────────

function BatchFarms({ onSaved }) {
  const cache = readCache();
  const [batches, setBatches] = useState(cache.batches || []);
  const [batch, setBatch] = useState(null);
  const [farms, setFarms] = useState([]);
  const [find, setFind] = useState('');
  const [farm, setFarm] = useState(null);
  const [fields, setFields] = useState(cache.fields || null);
  const [known, setKnown] = useState({});
  const [answers, setAnswers] = useState({});
  const [note, setNote] = useState('');

  useEffect(() => {
    serviceCall('/eudr/batches', { quiet: true }).then((r) => {
      const list = (r.data || []).filter((b) => b.kind === 'batch' && b.status !== 'draft');
      setBatches(list); writeCache({ batches: list });
    }).catch(() => {});
    fetchLegalityForm().then((f) => {
      const list = (f.fields || []).filter((x) => !typeInfo(x.type).geo);
      setFields(list); writeCache({ fields: list });
    }).catch(() => {});
  }, []);

  const openBatch = async (b) => {
    setBatch(b); setFind('');
    const kept = (readCache().farms || {})[b.id] || [];
    setFarms(kept);
    try {
      const r = await serviceCall(`/eudr/batches/${b.id}/farms?size=200`, { quiet: true });
      setFarms(r.data); writeCache({ farms: { ...(readCache().farms || {}), [b.id]: r.data } });
    } catch { /* no signal: the farms kept from last time */ }
  };
  const openFarm = async (f) => {
    setFarm(f); setKnown({}); setAnswers({}); setNote('');
    try {   // what this farm already holds comes with signal; without it every question is asked
      const { id } = await serviceCall(`/eudr/batches/${batch.id}/farms/${f.index}/legality`, { method: 'POST', quiet: true });
      const form = await serviceCall(`/eudr/legality/${id}/form`, { quiet: true });
      setKnown(form.known || {}); setAnswers(form.known || {});
    } catch { /* offline */ }
  };
  const save = async (final) => {
    const changed = Object.fromEntries(Object.entries(final).filter(([k, v]) => v !== known[k]));
    await keep({ kind: 'legality', batchId: batch.id, index: farm.index, fields, answers: changed, label: `${farm.farmer || farm.ref} (${batch.name})` });
    setNote(`Saved for ${farm.farmer || farm.ref}.`);
    setFarm(null);
    onSaved();
  };

  if (farm && fields) {
    return (
      <div className="space-y-4">
        <button type="button" className={`${btnLine} !px-3`} onClick={() => setFarm(null)}><ArrowLeft size={16} />Farms</button>
        <StepForm fields={fields} answers={answers} onChange={setAnswers} known={known}
          parcel={{ label: `${farm.farmer || 'Farmer not named'} · ${farm.ref}`, crop: farm.crop, area_ha: farm.area_ha }}
          onSubmit={save} submitLabel="Save and next farm" />
      </div>
    );
  }
  if (batch) {
    const rows = farms.filter((f) => !find || `${f.farmer} ${f.ref}`.toLowerCase().includes(find.toLowerCase()));
    return (
      <div className="space-y-3">
        <button type="button" className={`${btnLine} !px-3`} onClick={() => setBatch(null)}><ArrowLeft size={16} />Batches</button>
        <p className={`text-[15px] font-semibold ${main}`}>{batch.name}</p>
        {note && <p className={`text-sm ${main}`}>{note}</p>}
        {!fields && <p className={`text-sm ${muted}`}>Open this screen once with signal to load the legality form.</p>}
        <label className="relative block">
          <Search size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${muted}`} />
          <input className={`${inputBox} pl-9`} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Farmer or plot" />
        </label>
        <ul className="space-y-2">
          {rows.slice(0, 200).map((f) => (
            <li key={f.index}>
              <button type="button" className={rowButton} onClick={() => openFarm(f)} disabled={!fields}>
                <MapPin size={18} className="shrink-0 text-[var(--brand-primary)]" />
                <span className="min-w-0">
                  <span className={`block text-[15px] font-medium ${main} truncate`}>{f.farmer || 'Farmer not named'}</span>
                  <span className={`block text-xs ${muted}`}>{f.ref}{f.legality ? ` · legality ${f.legality.result || 'started'}` : ' · legality not started'}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {!farms.length && <p className={`text-sm ${muted}`}>No farms kept on this phone for this batch yet: open it once with signal.</p>}
      </div>
    );
  }
  return (
    <ul className="space-y-2">
      {batches.map((b) => (
        <li key={b.id}>
          <button type="button" className={rowButton} onClick={() => openBatch(b)}>
            <Leaf size={18} className="shrink-0 text-[var(--brand-primary)]" />
            <span className="min-w-0">
              <span className={`block text-[15px] font-medium ${main} truncate`}>{b.name || 'Batch'}</span>
              <span className={`block text-xs ${muted}`}>{b.progress?.farms ?? 0} farms</span>
            </span>
          </button>
        </li>
      ))}
      {!batches.length && <p className={`text-sm ${muted}`}>No batches yet, or none kept on this phone: open this screen once with signal.</p>}
    </ul>
  );
}

// ── Ground visits ────────────────────────────────────────────────────────────────────────────────────────────

function Visit({ item, onDone, onBack }) {
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [gps, setGps] = useState(null);
  const [gpsNote, setGpsNote] = useState(() => (navigator.geolocation ? 'Finding your position…' : 'This phone cannot give its position.'));
  const [finding, setFinding] = useState('');
  const [year, setYear] = useState('');
  const [shade, setShade] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const locate = useCallback(() => {
    navigator.geolocation?.getCurrentPosition(
      (p) => { setGps({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy_m: Math.round(p.coords.accuracy) }); setGpsNote(''); },
      () => setGpsNote('No position: allow location for this app, or step outside.'),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  }, []);
  useEffect(() => { locate(); }, [locate]);
  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const small = await shrink(f);
    setPhoto(small); setPreview(URL.createObjectURL(small));
  };
  const save = async () => {
    setBusy(true);
    const y = parseInt(year, 10);
    await keep({ kind: 'visit', subject: item.subject, subjectId: item.subjectId, label: item.label, photo,
      visit: { note: text.trim(), finding, visited_on: new Date().toISOString().slice(0, 10), ...(gps || {}) },
      plantingYear: Number.isFinite(y) ? y : null, shadeGrown: shade });
    setBusy(false);
    onDone(`Visit saved for ${item.label}.`);
  };
  return (
    <div className="space-y-4">
      <button type="button" className={`${btnLine} !px-3`} onClick={onBack}><ArrowLeft size={16} />Flagged farms</button>
      <div>
        <p className={`text-[15px] font-semibold ${main}`}>{item.label}</p>
        <p className="text-sm text-red-700 mt-1">{SAT[item.status] || item.status}{item.reason ? `: ${item.reason}` : ''}</p>
      </div>
      <label className={`${btnPrimary} w-full`}>
        <Camera size={18} />{photo ? 'Take another photo' : 'Take a photo at the farm'}
        <input type="file" accept="image/*" capture="environment" className="hidden" onChange={pick} />
      </label>
      {preview && <img src={preview} alt="The photo taken at the farm" className="w-full rounded-xl border border-[var(--border-light)]" />}
      <p className={`text-sm ${gps ? main : muted}`}>
        {gps ? `Position: ${gps.latitude.toFixed(6)}, ${gps.longitude.toFixed(6)} (± ${gps.accuracy_m} m)` : gpsNote}
        {!gps && <button type="button" className="ml-2 font-semibold text-[var(--brand-primary)]" onClick={() => { setGpsNote('Finding your position…'); locate(); }}>Try again</button>}
      </p>
      <select className={inputBox} value={finding} onChange={(e) => setFinding(e.target.value)}>
        {FINDINGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <div className="grid grid-cols-2 gap-3">
        <input className={inputBox} inputMode="numeric" placeholder="Year planted" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} />
        <label className={`flex items-center gap-2 text-sm ${main}`}><input type="checkbox" className="h-5 w-5 accent-[var(--brand-primary)]" checked={shade} onChange={(e) => setShade(e.target.checked)} />Under shade trees</label>
      </div>
      <textarea className={inputBox} rows={3} placeholder="What you saw (optional)" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="button" className={`${btnPrimary} w-full`} onClick={save} disabled={busy || !photo}>Save the visit</button>
      {!photo && <p className={`text-xs ${muted}`}>A visit needs a photo taken at the farm.</p>}
    </div>
  );
}

function GroundVisits({ onSaved }) {
  const [items, setItems] = useState(readCache().flagged || []);
  const [pickd, setPicked] = useState(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    (async () => {
      try {
        const out = [];
        const reg = await serviceCall('/eudr/reviews?decision=open', { quiet: true }).catch(() => ({ items: [] }));
        (reg.items || []).forEach((r) => out.push({ subject: r.subject, subjectId: r.subject_id, label: r.label, status: r.status, reason: r.reason, group: r.subject === 'parcel' ? 'Registered parcel' : 'Estate plot' }));
        const list = await serviceCall('/eudr/batches', { quiet: true });
        for (const b of (list.data || []).filter((x) => x.kind === 'batch' && x.options?.deforestation !== false && x.status !== 'draft')) {
          const f = await serviceCall(`/eudr/batches/${b.id}/flagged?size=200`, { quiet: true }).catch(() => ({ data: [] }));
          (f.data || []).filter((r) => !r.ground).forEach((r) => out.push({ subject: 'upload', subjectId: r.id, label: `${r.farmer ? `${r.farmer} · ` : ''}${r.ref}`,
            status: r.deforestation.status, reason: r.deforestation.reason, group: b.name }));
        }
        setItems(out); writeCache({ flagged: out });
      } catch { /* no signal: the list kept from last time */ }
    })();
  }, []);
  if (pickd) return <Visit item={pickd} onBack={() => setPicked(null)} onDone={(n) => { setNote(n); setPicked(null); onSaved(); }} />;
  return (
    <div className="space-y-3">
      {note && <p className={`text-sm ${main}`}>{note}</p>}
      <ul className="space-y-2">
        {items.map((i) => (
          <li key={`${i.subject}:${i.subjectId}`}>
            <button type="button" className={rowButton} onClick={() => setPicked(i)}>
              <ShieldAlert size={18} className="shrink-0 text-red-700" />
              <span className="min-w-0">
                <span className={`block text-[15px] font-medium ${main} truncate`}>{i.label}</span>
                <span className={`block text-xs ${muted}`}>{SAT[i.status] || i.status} · {i.group}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!items.length && <p className={`text-sm ${muted}`}>No flagged farm to visit, or none kept on this phone yet: open this screen once with signal.</p>}
    </div>
  );
}

export default function EudrFieldScreen({ onRegistered }) {
  const [tab, setTab] = useState('farms');
  const [tick, setTick] = useState(0);
  const saved = () => setTick((t) => t + 1);
  return (
    <div className="px-4 py-4 space-y-4">
      <div>
        <h1 className={`text-xl font-semibold ${main}`}>EUDR field work</h1>
        <p className={`text-sm ${muted} mt-1`}>Works without signal: what you save is sent when the signal is back.</p>
      </div>
      <Outbox refresh={tick} />
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-light)] bg-white p-1">
        {[['farms', 'Batch farms'], ['visits', 'Ground visits'], ['parcels', 'Parcels']].map(([id, label]) => (
          <button key={id} type="button" onClick={() => (id === 'parcels' ? onRegistered() : setTab(id))}
            className={`min-h-[40px] rounded-lg text-sm font-semibold ${tab === id ? 'bg-[var(--brand-primary)] text-white' : main}`}>
            {id === 'parcels' ? <span className="inline-flex items-center gap-1"><Users size={14} />{label}</span> : label}
          </button>
        ))}
      </div>
      {tab === 'farms' ? <BatchFarms onSaved={saved} /> : <GroundVisits onSaved={saved} />}
    </div>
  );
}
