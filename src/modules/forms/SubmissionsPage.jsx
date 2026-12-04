import { useCallback, useState } from 'react';
import { FileText } from 'lucide-react';
import { API_BASE } from '../../services/apiBase';
import { fetchForms, fetchSubmissions, reviewSubmission } from '../../services/formsApi';
import { PageHeader, Card, NotConnectedNote, ErrorNote, EmptyState, StatusPill, Modal, PrimaryButton, SecondaryButton } from '../../components/page/PageKit';
import { inputCls, useLoader } from '../../components/page/useLoader';
import { typeInfo } from './fieldTypes';
import { geometryAreaHa, lineLengthM, toServerGeometry } from './geo';
import GeometryPreview from './inputs/GeometryPreview';
import SecurePhoto from '../../components/SecurePhoto';
import { useSecurePhoto } from '../../components/useSecurePhoto';

import { MODAL_HELP } from '../../components/page/modalHelpText';
const STATUS = {
  new: ['To review', 'info'],
  approved: ['Approved', 'good'],
  rejected: ['Rejected', 'neutral'],
  changes_requested: ['Changes asked', 'warning'],
};

// A geometry answer as GeoJSON, also for older answers kept as {lat, lon} or corner lists.
const geometryOf = (field, v) => {
  if (!typeInfo(field.type).geo || v == null) return null;
  if (v.type && v.coordinates) return v;
  return toServerGeometry(v) || null;
};

// The opened photo, full size (same private fetch as the thumbnails).
const BigPhoto = ({ path }) => {
  const { url } = useSecurePhoto(path);
  return url ? <img src={url} alt="" className="max-h-full max-w-full rounded-xl" /> : null;
};

const answerText = (field, v) => {
  if (v == null || v === '') return '—';
  const g = geometryOf(field, v);
  if (g) {
    const from = g.source === 'file' && g.file_name ? ` · from ${g.file_name}` : g.source === 'gps' ? ' · phone location' : '';
    if (g.type === 'Point') return `${g.coordinates[1].toFixed(6)}, ${g.coordinates[0].toFixed(6)}${g.accuracy_m ? ` (± ${g.accuracy_m} m)` : ''}${from}`;
    if (g.type === 'LineString') return `Line of about ${Math.round(lineLengthM(g))} m${from}`;
    return `Area of about ${geometryAreaHa(g).toFixed(2)} ha${from}`;
  }
  if (field.type === 'signature') return 'Signed';
  if (field.type === 'yes_no') return v === 'yes' ? 'Yes' : v === 'no' ? 'No' : String(v);
  if (Array.isArray(v) && v.some((x) => x && typeof x === 'object')) return v.map((x) => x?.name || x?.document_type || 'document').join(', ');
  return Array.isArray(v) ? v.join(', ') : String(v);
};

const CHANNEL = { link: "Farmer's link", app: 'Field app', portal: 'Portal' };

// A document sent with a legality answer (kept privately, opened with the signed-in session).
const DocOpen = ({ path, name }) => {
  const open = async () => {
    const r = await fetch(`${API_BASE}/eudr/legality/file?path=${encodeURIComponent(path)}`, { headers: { Authorization: `Bearer ${localStorage.getItem('fi_token') || ''}` } });
    if (r.ok) window.open(URL.createObjectURL(await r.blob()), '_blank', 'noopener');
  };
  return <button type="button" onClick={open} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline mr-3"><FileText size={14} />{name || 'Open'}</button>;
};

/**
 * Answers farmers sent through form links. Approving copies mapped answers
 * into the member and parcel register and starts the parcel checks.
 */
const SubmissionsPage = ({ formId: initialFormId, legality = false }) => {
  const [chosenForm, setFormId] = useState(initialFormId || '');
  const [status, setStatus] = useState('new');
  const [open, setOpen] = useState(null);

  // The forms, then the answers to the chosen one (the first form until one is chosen).
  const load = useCallback(async () => {
    const list = await fetchForms();
    const forms = (Array.isArray(list) ? list : []).filter((f) => (legality ? f.purpose === 'legality' : f.purpose !== 'legality'));
    const formId = chosenForm || forms[0]?.id || '';
    const rows = formId ? await fetchSubmissions(formId, { status }) : [];
    return { forms, formId, rows: Array.isArray(rows) ? rows : [] };
  }, [chosenForm, status, legality]);
  const { data, state, error, reload } = useLoader(load);
  const forms = data?.forms || [];
  const formId = data?.formId || chosenForm;
  const rows = data?.rows || [];
  const form = forms.find((f) => f.id === formId);

  return (
    <div className="p-10 space-y-8">
      {legality
        ? <PageHeader title="Legality answers" text="What farmers sent from their link and field agents from the app. Approve to put the answers into the parcel's legality assessment (and the answers about the farmer into all their parcels), ask for changes, or reject." />
        : <PageHeader title="Form answers" text="Review what farmers sent. Approve to add them to the member register, ask for changes, or reject." />}
      {state === 'not_connected' && <NotConnectedNote what="Forms" />}
      {state === 'error' && <ErrorNote message={error} onRetry={reload} />}

      {forms.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {legality ? null : (
          <select className={`${inputCls} w-auto`} value={formId} onChange={(e) => setFormId(e.target.value)}>
            {forms.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}
          </select>)}
          <select className={`${inputCls} w-auto`} value={status} onChange={(e) => setStatus(e.target.value)}>
            {Object.entries(STATUS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
            <option value="all">All answers</option>
          </select>
        </div>
      )}

      {state === 'ready' && !forms.length && (legality
        ? <EmptyState title="No legality answers yet" text="Send links from Share and collect, or let field agents fill the form in the app." />
        : <EmptyState title="No forms yet" text="Create a form on the Forms page and send its link to farmers." />)}
      {state === 'ready' && forms.length > 0 && rows.length === 0 && <EmptyState title="Nothing here" text="No answers with this status yet." />}

      {rows.length > 0 && form && (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-white text-left text-xs font-semibold text-gray-600">
              <tr><th className="px-5 py-3">Sent</th><th className="px-5 py-3">{legality ? 'Parcel' : 'First answer'}</th><th className="px-5 py-3">{legality ? 'From' : 'Photos'}</th><th className="px-5 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((s) => {
                const first = form.fields.find((f) => !typeInfo(f.type).noAnswer);
                const [label, tone] = STATUS[s.status] || [s.status, 'neutral'];
                return (
                  <tr key={s.id} onClick={() => setOpen(s)} className="cursor-pointer hover:bg-gray-50">
                    <td className="px-5 py-3 text-gray-700">{new Date(s.submitted_at).toLocaleString()}</td>
                    <td className="px-5 py-3 text-gray-900">{legality ? (s.parcel_label || 'No parcel named') : first ? answerText(first, s.answers?.[first.id]) : '—'}</td>
                    <td className="px-5 py-3 text-gray-700">{legality ? (CHANNEL[s.channel] || '—') : <span className="font-mono">{(s.photos || []).length}</span>}</td>
                    <td className="px-5 py-3"><StatusPill tone={tone}>{label}</StatusPill></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {open && form && <SubmissionDialog form={form} submission={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); reload(); }} />}
    </div>
  );
};

const SubmissionDialog = ({ form, submission, onClose, onDone }) => {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState(null);
  const act = async (action) => {
    setBusy(true); setError('');
    try { await reviewSubmission(submission.id, action, note); onDone(); } catch (e) { setError(e.message); setBusy(false); }
  };
  const pending = submission.status === 'new' || submission.status === 'changes_requested';
  return (
    <Modal help={MODAL_HELP.formAnswers} wide title={form.title} onClose={onClose} footer={pending ? <>
      <SecondaryButton disabled={busy} onClick={() => act('reject')}>Reject</SecondaryButton>
      <SecondaryButton disabled={busy || !note.trim()} onClick={() => act('request-changes')}>Ask for changes</SecondaryButton>
      <PrimaryButton disabled={busy} onClick={() => act('approve')}>Approve</PrimaryButton>
    </> : <SecondaryButton onClick={onClose}>Close</SecondaryButton>}>
      {error && <ErrorNote message={error} />}
      {form.purpose === 'legality' && <p className="text-sm text-gray-700"><b>{submission.parcel_label || 'No parcel named'}</b>{submission.channel ? ` · ${CHANNEL[submission.channel] || submission.channel}` : ''}. Approving puts these answers into the parcel's legality assessment.</p>}
      <dl className="divide-y divide-gray-100 border border-gray-200 rounded-xl">
        {form.fields.filter((f) => !typeInfo(f.type).noAnswer && f.type !== 'photo' && (form.purpose !== 'legality' || (submission.answers?.[f.id] ?? '') !== '')).map((f) => (
          <div key={f.id} className="px-4 py-2.5 grid grid-cols-2 gap-4 text-sm">
            <dt className="text-gray-500">{f.label}</dt>
            <dd className="text-gray-900">
              {f.type === 'document' && Array.isArray(submission.answers?.[f.id])
                ? submission.answers[f.id].map((d) => <DocOpen key={d.file_path} path={d.file_path} name={d.name} />)
                : answerText(f, submission.answers?.[f.id])}
              {f.maps_to && <span className="block text-xs text-gray-500">Goes to the register</span>}
              {geometryOf(f, submission.answers?.[f.id]) && <GeometryPreview geometry={geometryOf(f, submission.answers?.[f.id])} />}
            </dd>
          </div>
        ))}
      </dl>
      {(submission.photos || []).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {submission.photos.map((src) => <button key={src} onClick={() => setPhoto(src)} aria-label="Open photo"><SecurePhoto path={src} className="w-24 h-24 object-cover rounded-lg border border-gray-200" /></button>)}
        </div>
      )}
      {pending && <textarea className={inputCls} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note to keep with the decision (needed when asking for changes)" />}
      {photo && (
        <div className="fixed inset-0 z-[1100] bg-gray-900/70 flex items-center justify-center p-6" onClick={() => setPhoto(null)}>
          <BigPhoto path={photo} />
        </div>
      )}
    </Modal>
  );
};

export default SubmissionsPage;
