/**
 * "Plots to review" (EUDR pages): every estate plot and member parcel the deforestation check flagged, with the
 * ground evidence people add and the admin's decision. Satellites flag; the ground decides: a plot is cleared only
 * with ground evidence (a field visit with a photo, the planting year, or a document), or excluded from EU shipments.
 * A newer satellite check reopens a decision. Backend: monitoring/router/eudr_review.py.
 */
import { useCallback, useEffect, useState } from 'react';
import { Camera, Check, FileText, MapPin, RefreshCw } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { API_BASE } from '../../services/apiBase';
import { useLoader, inputCls } from '../../components/page/useLoader';
import { PageHeader, Card, ErrorNote, EmptyState, PrimaryButton, SecondaryButton, Field, PageLoader } from '../../components/page/PageKit';
import { FINDINGS } from './eudrWords';

const TABS = [['open', 'To review'], ['cleared', 'Cleared on the ground'], ['excluded', 'Excluded']];
const SAT = { review: 'Needs review', fail: 'Deforestation found' };
const KINDS = [
  ['field_visit', 'Field visit with a photo'],
  ['planting_year', 'Planting year'],
  ['document', 'Document (land, permit)'],
  ['declaration', 'Declaration'],
];
const DOC_TYPES = [['land_title', 'Land title or C of O'], ['customary_land_letter', 'Customary land letter'], ['permit', 'Permit'], ['lease', 'Lease'], ['other', 'Other']];
const words = (v) => String(v || '').replace(/_/g, ' ');
const day = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

function ReviewFile({ path, image }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let live = true;
    let made = null;
    fetch(`${API_BASE}/eudr/reviews/file?path=${encodeURIComponent(path)}`, { headers: { Authorization: `Bearer ${localStorage.getItem('fi_token') || ''}` } })
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((b) => { made = URL.createObjectURL(b); if (live) setUrl(made); })
      .catch(() => {});
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [path]);
  if (!url) return <span className="text-xs text-gray-400">Loading file…</span>;
  return image && !path.endsWith('.pdf')
    ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Evidence" className="w-40 h-28 object-cover rounded-lg border border-gray-200" /></a>
    : <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline"><FileText size={15} />Open the document</a>;
}

function EvidenceItem({ e }) {
  return (
    <li className="py-3 space-y-1.5">
      <p className="text-sm font-semibold text-gray-900">{KINDS.find(([k]) => k === e.kind)?.[1] || words(e.kind)}</p>
      {e.kind === 'field_visit' && (
        <p className="text-sm text-gray-700">
          {e.finding ? FINDINGS.find(([k]) => k === e.finding)?.[1] || words(e.finding) : 'No finding chosen'}
          {e.visited_on ? ` · visited ${e.visited_on}` : ''}
          {e.distance_m != null && <span className={e.at_plot ? 'text-green-800' : 'text-amber-800'}> · {e.distance_m === 0 ? 'phone inside the parcel' : `phone ${Math.round(e.distance_m)} m from the parcel`}</span>}
          {e.latitude != null && e.distance_m == null && ` · GPS ${e.latitude.toFixed(5)}, ${e.longitude.toFixed(5)}`}
        </p>
      )}
      {e.kind === 'planting_year' && <p className="text-sm text-gray-700">Planted in {e.planting_year}{e.shade_grown ? ', under shade trees' : ''}{e.before_cutoff ? ' (before the 31 Dec 2020 cut-off)' : ' (after the cut-off)'}</p>}
      {e.kind === 'document' && <p className="text-sm text-gray-700">{DOC_TYPES.find(([k]) => k === e.document_type)?.[1] || words(e.document_type)}{e.issuer ? ` · ${e.issuer}` : ''}{e.reference ? ` · ${e.reference}` : ''}{e.valid_until ? ` · valid until ${e.valid_until}` : ''}</p>}
      {e.note && <p className="text-sm text-gray-600 whitespace-pre-line">{e.note}</p>}
      {e.file_path && <ReviewFile path={e.file_path} image={e.kind === 'field_visit'} />}
      <p className="text-xs text-gray-500">{e.added_by || 'Someone'} · {day(e.added_at)}</p>
    </li>
  );
}

const EMPTY = { kind: 'field_visit', note: '', finding: '', visited_on: '', planting_year: '', shade_grown: false, document_type: 'land_title', issuer: '', reference: '', valid_until: '' };

function AddEvidence({ row, onSaved }) {
  const [f, setF] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [gps, setGps] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const locate = () => {
    if (!navigator.geolocation) { setErr('This device cannot give its location.'); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => setGps({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy_m: Math.round(p.coords.accuracy) }),
      () => setErr('The location could not be read: allow location for this site and try again.'),
      { enableHighAccuracy: true, timeout: 20000 });
  };
  const save = async () => {
    setBusy(true); setErr('');
    try {
      let file_path = null;
      if (file) {
        const form = new FormData();
        form.append('file', file);
        file_path = (await serviceCall('/eudr/reviews/file', { method: 'POST', form })).file_path;
      }
      const body = { ...f, file_path, planting_year: f.planting_year ? Number(f.planting_year) : null, ...(f.kind === 'field_visit' && gps ? gps : {}) };
      onSaved(await serviceCall(`/eudr/reviews/${row.subject}/${encodeURIComponent(row.subject_id)}/evidence`, { method: 'POST', body }));
      setF(EMPTY); setFile(null); setGps(null);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-4">
      <Field label="Evidence"><select className={inputCls} value={f.kind} onChange={set('kind')}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      {f.kind === 'field_visit' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="What was found"><select className={inputCls} value={f.finding} onChange={set('finding')}>{FINDINGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Date of the visit"><input type="date" className={inputCls} value={f.visited_on} onChange={set('visited_on')} /></Field>
          <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
            <SecondaryButton type="button" onClick={locate}><MapPin size={15} />{gps ? 'Location taken' : 'Take my location'}</SecondaryButton>
            <span className="text-xs text-gray-500">{gps ? `${gps.latitude.toFixed(5)}, ${gps.longitude.toFixed(5)} (±${gps.accuracy_m} m)` : 'At the plot, so the record shows the visit was there.'}</span>
          </div>
        </div>
      )}
      {f.kind === 'planting_year' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Year the crop was planted" required><input className={inputCls} inputMode="numeric" value={f.planting_year} onChange={set('planting_year')} placeholder="e.g. 2014" /></Field>
          <label className="flex items-center gap-2 text-sm text-gray-700 sm:mt-8"><input type="checkbox" checked={f.shade_grown} onChange={set('shade_grown')} className="accent-[var(--brand-primary)]" />Grown under shade trees</label>
        </div>
      )}
      {f.kind === 'document' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type of document"><select className={inputCls} value={f.document_type} onChange={set('document_type')}>{DOC_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Issued by" hint="e.g. Ministry of Lands, the village head"><input className={inputCls} value={f.issuer} onChange={set('issuer')} /></Field>
          <Field label="Number or reference"><input className={inputCls} value={f.reference} onChange={set('reference')} /></Field>
          <Field label="Valid until" hint="If it expires"><input type="date" className={inputCls} value={f.valid_until} onChange={set('valid_until')} /></Field>
        </div>
      )}
      {(f.kind === 'field_visit' || f.kind === 'document') && (
        <label className="flex items-center gap-3 p-3 rounded-xl border border-dashed border-gray-300 hover:border-green-600 cursor-pointer text-sm text-gray-700">
          <Camera size={17} className="text-gray-500 shrink-0" />
          {file ? file.name : f.kind === 'field_visit' ? 'Take or choose the photo of the plot' : 'Choose the document (photo or PDF)'}
          <input type="file" accept={f.kind === 'field_visit' ? 'image/*' : 'image/*,application/pdf'} capture={f.kind === 'field_visit' ? 'environment' : undefined} className="sr-only" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </label>
      )}
      <Field label={f.kind === 'declaration' ? 'What was declared' : 'Note'} required={f.kind === 'declaration'}>
        <textarea className={`${inputCls} min-h-[72px]`} value={f.note} onChange={set('note')} placeholder={f.kind === 'declaration' ? 'e.g. The farmer declares the cocoa was planted in 2012 on family land' : ''} />
      </Field>
      {err && <p className="text-sm text-red-700">{err}</p>}
      <PrimaryButton type="button" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Add the evidence'}</PrimaryButton>
    </div>
  );
}

function Decide({ row, onSaved }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const go = async (decision) => {
    setBusy(decision); setErr('');
    try { onSaved(await serviceCall(`/eudr/reviews/${row.subject}/${encodeURIComponent(row.subject_id)}/decision`, { method: 'POST', body: { decision, note } })); setNote(''); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  if (row.decision !== 'open') {
    return <SecondaryButton type="button" disabled={!!busy} onClick={() => go('open')}><RefreshCw size={15} />Reopen the review</SecondaryButton>;
  }
  return (
    <div className="space-y-3">
      <Field label="Reason for the record" required hint={row.has_ground_evidence ? 'Shown with the decision in the plot\'s record.' : 'A plot can be excluded now; clearing it needs ground evidence first.'}>
        <textarea className={`${inputCls} min-h-[64px]`} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {err && <p className="text-sm text-red-700">{err}</p>}
      <div className="flex flex-wrap gap-3">
        <PrimaryButton type="button" disabled={!!busy || !row.has_ground_evidence || !note.trim()} onClick={() => go('cleared')}><Check size={15} />Cleared on the ground</PrimaryButton>
        <SecondaryButton type="button" disabled={!!busy || !note.trim()} onClick={() => go('excluded')}>Exclude from EU shipments</SecondaryButton>
      </div>
    </div>
  );
}

/** A section's heading in the ground check: small capitals in a window, plain bold on the page. */
function H({ bare, children }) {
  return <h4 className={bare ? 'text-xs font-semibold uppercase tracking-wide text-gray-500' : 'text-sm font-semibold text-gray-900'}>{children}</h4>;
}

export function Detail({ row, canDecide, onChanged, bare = false, children = null }) {
  const load = useCallback(() => serviceCall(`/eudr/reviews/${row.subject}/${encodeURIComponent(row.subject_id)}`), [row.subject, row.subject_id]);
  const { state, data, error, reload } = useLoader(load);
  const d = data || row;
  const saved = () => { reload(); onChanged(); };
  const Wrap = bare ? 'div' : Card;
  // In a window (bare, owner 18 Dec 2026): no card inside the window, no second title; why it was flagged first, then the
  // pictures year by year (children), the evidence and the decision, each under a small heading.
  const facts = [['Satellite result', SAT[row.status] || row.status], ['Forest in 2020', row.forest_2020_pct != null ? `${row.forest_2020_pct}%` : '—'],
    ['Forest lost since 2021', row.loss_after_cutoff_ha != null ? `${row.loss_after_cutoff_ha} ha${row.loss_year ? ` (${row.loss_year})` : ''}` : '—'],
    ['Protected area', row.protected_overlap === true ? 'Touches one' : row.protected_overlap === false ? 'None' : 'Not checked'],
    ['Checked on', day(row.checked_at)], ...(!bare || row.planting_year ? [['Planting year on record', row.planting_year || '—']] : [])];
  return (
    <Wrap className={bare ? 'space-y-6' : 'p-6 space-y-6 lg:sticky lg:top-4'}>
      {bare ? (
        <div>
          <p className="text-sm"><span className="text-gray-500">Status </span><span className="font-semibold text-gray-900">{d.decision_words}{d.out_of_date ? ' (a newer check reopened it)' : ''}</span></p>
          {d.decision_note && <p className="mt-1 text-sm text-gray-600">“{d.decision_note}”, {d.decided_by}, {day(d.decided_at)}</p>}
        </div>
      ) : (
        <div>
          <p className="text-xs text-gray-500">{{ parcel: 'Member parcel', upload: 'Uploaded farm' }[row.subject] || 'Estate plot'}{row.group ? ` · ${row.group}` : ''}</p>
          <h3 className="font-display text-xl font-semibold text-gray-900">{row.label}</h3>
          <p className="mt-1 text-sm font-semibold text-gray-900">{d.decision_words}{d.out_of_date ? ' (a newer check reopened it)' : ''}</p>
          {d.decision_note && <p className="text-sm text-gray-600 mt-1">“{d.decision_note}”, {d.decided_by}, {day(d.decided_at)}</p>}
        </div>
      )}
      <section className="space-y-3">
        {bare && <H bare={bare}>Why it was flagged</H>}
        {bare && row.reason && <p className="text-gray-800">{row.reason}</p>}
        <dl className={bare ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5' : 'grid grid-cols-2 gap-3 text-sm'}>
          {facts.map(([k, v]) => (
            <div key={k} className={bare ? 'rounded-lg bg-gray-50 px-3 py-2.5' : ''}>
              <dt className="text-xs text-gray-500">{k}</dt><dd className={bare ? 'mt-0.5 font-semibold text-gray-900' : 'font-semibold text-gray-900'}>{v}</dd>
            </div>
          ))}
        </dl>
        {!bare && row.reason && <p className="text-sm text-gray-700">{row.reason}</p>}
      </section>
      {children && <section className={bare ? 'border-t border-gray-100 pt-5' : ''}>{children}</section>}

      <section className={bare ? 'space-y-2 border-t border-gray-100 pt-5' : ''}>
        <H bare={bare}>Evidence ({d.evidence?.length || 0})</H>
        {state === 'error' && <ErrorNote message={error} onRetry={reload} />}
        {d.evidence?.length ? <ul className="divide-y divide-gray-100">{d.evidence.map((e) => <EvidenceItem key={e.id} e={e} />)}</ul>
          : <p className="text-sm text-gray-500 mt-1">None yet. A field visit with its position at the farm, or a document, is what clears a plot; a planting year or a declaration supports it.</p>}
      </section>

      {d.decision === 'open' && (
        <section className="border-t border-gray-100 pt-5"><div className="mb-3"><H bare={bare}>Add evidence</H></div><AddEvidence row={row} onSaved={saved} /></section>
      )}
      <section className="border-t border-gray-100 pt-5">
        <div className="mb-3"><H bare={bare}>Decision</H></div>
        {canDecide ? <Decide row={d} onSaved={saved} /> : <p className="text-sm text-gray-500">An admin of your organisation decides once the evidence is in.</p>}
      </section>

      {d.history?.length > 0 && (
        <section className="border-t border-gray-100 pt-5">
          <H bare={bare}>Record</H>
          <ul className="mt-2 space-y-1 text-xs text-gray-600">{[...d.history].reverse().map((h, i) => <li key={i}>{day(h.at)} · {h.by || 'Someone'}: {h.what}</li>)}</ul>
        </section>
      )}
    </Wrap>
  );
}

export default function EudrReviewPage({ embedded = false }) {
  const [tab, setTab] = useState('open');
  const [picked, setPicked] = useState(null);
  const load = useCallback(() => serviceCall('/eudr/reviews'), []);
  const { state, data, error, reload } = useLoader(load);
  const rows = (data?.items || []).filter((r) => r.decision === tab);
  const sel = rows.find((r) => `${r.subject}:${r.subject_id}` === picked) || null;

  return (
    <div className="space-y-6">
      <PageHeader title={embedded ? undefined : 'Plots to review'}
        text="Registered plots and parcels the satellite check flagged. Maps can be wrong, above all for crops under shade trees, so each flagged plot is checked on the ground: add what was found, then an admin clears it or excludes it from EU shipments. Everything is kept for 5 years." />
      {state === 'error' && <ErrorNote message={error} onRetry={reload} />}
      <nav className="flex gap-8 border-b border-gray-200 overflow-x-auto">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" onClick={() => { setTab(id); setPicked(null); }}
            className={`-mb-px pb-3 border-b-2 text-sm font-medium whitespace-nowrap ${tab === id ? 'border-green-600 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>
            {label} <span className="text-gray-400">{data?.counts?.[id] ?? ''}</span>
          </button>
        ))}
      </nav>
      {state === 'loading' && <PageLoader />}
      {state !== 'loading' && rows.length === 0 && (
        <EmptyState title={tab === 'open' ? 'Nothing to review' : 'None yet'}
          text={tab === 'open' ? 'Plots the deforestation check marks "needs review" or "deforestation found" appear here.' : ''} />
      )}
      {rows.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-6 items-start">
          <div className="fi-table-wrap">
            <table className="fi-table">
              <thead><tr><th>Plot</th><th>Satellite result</th><th className="!text-right">Evidence</th><th>Checked</th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const key = `${r.subject}:${r.subject_id}`;
                  return (
                    <tr key={key} onClick={() => setPicked(key)} className={`cursor-pointer ${picked === key ? '!bg-[#F5FAF3]' : ''}`}>
                      <td><div className="font-semibold text-gray-900">{r.label}</div><div className="text-xs text-gray-500">{r.subject === 'parcel' ? 'Member parcel' : r.group || 'Estate plot'}{r.area_ha ? ` · ${Number(r.area_ha).toFixed(2)} ha` : ''}{r.out_of_date ? ' · reopened by a newer check' : ''}</div></td>
                      <td className={r.status === 'fail' ? 'text-red-700 font-semibold' : 'text-amber-800 font-semibold'}>{SAT[r.status] || r.status}</td>
                      <td className="fi-num">{r.evidence_count}</td>
                      <td className="text-gray-600 whitespace-nowrap">{day(r.checked_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {sel ? <Detail key={picked} row={sel} canDecide={!!data?.can_decide} onChanged={reload} />
            : <Card className="p-6 text-sm text-gray-500">Choose a plot to see why it was flagged, add evidence and decide.</Card>}
        </div>
      )}
    </div>
  );
}
