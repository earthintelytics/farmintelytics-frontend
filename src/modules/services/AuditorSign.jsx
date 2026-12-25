import { useCallback, useEffect, useState } from 'react';
import { Check, Pencil } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { Card, Field, Modal, PrimaryButton, SecondaryButton, StatusPill } from '../../components/page/PageKit';
import { inputCls } from '../../components/page/useLoader';

/**
 * The auditor's sign-off (owner, 24 Dec 2026; backend services/auditor.py). Before signing, the auditor completes their
 * profile (name, firm, profession, professional registration) and declares themselves independent of the
 * organisation; the signed report names them with those details and whether FarmIntelytics has verified them.
 * onSign(note): signs with the declaration made.
 */
const BLANK = { full_name: '', firm: '', profession: '', professional_body: '', registration_number: '', country: 'NG', phone: '' };
const TONE = { verified: 'good', unverified: 'neutral', rejected: 'critical' };

function ProfileWindow({ profile, onClose, onSaved }) {
  const [form, setForm] = useState({ ...BLANK, ...Object.fromEntries(Object.keys(BLANK).map((k) => [k, profile[k] ?? BLANK[k]])) });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const save = async () => {
    setBusy(true); setErr('');
    try { onSaved(await serviceCall('/eudr/auditor/profile', { method: 'PUT', body: form })); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Your auditor profile" onClose={onClose}
      footer={<><SecondaryButton onClick={onClose} disabled={busy}>Cancel</SecondaryButton><PrimaryButton onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</PrimaryButton></>}>
      <p className="text-sm text-gray-600">The reports you sign name you with these details, so that a buyer or an EU authority can rely on your signature.
        FarmIntelytics verifies them once; a change of name, firm or registration is verified again.</p>
      {err && <p className="text-sm text-red-700">{err}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name" required><input className={inputCls} maxLength={200} value={form.full_name} onChange={set('full_name')} /></Field>
        <Field label="Firm or practice" required><input className={inputCls} maxLength={200} value={form.firm} onChange={set('firm')} /></Field>
        <Field label="Profession" required><select className={inputCls} value={form.profession} onChange={set('profession')}>
          <option value="">Choose…</option>
          {Object.entries(profile.professions || {}).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></Field>
        <Field label="Professional body" hint="For example the Nigerian Bar Association or ICAN."><input className={inputCls} maxLength={200} value={form.professional_body} onChange={set('professional_body')} /></Field>
        <Field label="Registration number" required><input className={inputCls} maxLength={100} value={form.registration_number} onChange={set('registration_number')} /></Field>
        <Field label="Phone (optional)"><input className={inputCls} maxLength={50} value={form.phone} onChange={set('phone')} /></Field>
      </div>
    </Modal>
  );
}

export default function AuditorSign({ onSign, busy = false }) {
  const [profile, setProfile] = useState(null);
  const [editing, setEditing] = useState(false);
  const [declared, setDeclared] = useState(false);
  const [note, setNote] = useState('');
  const load = useCallback(() => serviceCall('/eudr/auditor/profile', { quiet: true }).then(setProfile).catch(() => setProfile(null)), []);
  useEffect(() => { load(); }, [load]);
  const p = profile || {};
  const rejected = p.status === 'rejected';
  return (
    <Card className="p-5 space-y-4">
      <div>
        <p className="text-sm font-semibold text-gray-900">Sign the assessment</p>
        <p className="text-sm text-gray-600">As the third-party auditor: verify or reject every document first. After signing nothing changes; the report names you, your firm and your registration, and when you signed.</p>
      </div>
      {profile && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-white px-4 py-3">
          <div className="min-w-0 text-sm">
            {p.complete
              ? <><p className="font-semibold text-gray-900">{p.full_name}, {p.firm}</p>
                <p className="text-gray-600">{(p.professions || {})[p.profession] || p.profession}{p.professional_body ? `, ${p.professional_body}` : ''}, registration {p.registration_number}</p></>
              : <p className="text-gray-800">Complete your auditor profile before you sign: {p.missing.join(', ')}.</p>}
            {p.status_note && <p className="mt-1 text-red-700">{p.status_note}</p>}
          </div>
          <div className="flex items-center gap-2">
            <StatusPill tone={TONE[p.status] || 'neutral'}>{p.status_word}</StatusPill>
            <SecondaryButton onClick={() => setEditing(true)}><Pencil size={14} />{p.complete ? 'Edit' : 'Complete your profile'}</SecondaryButton>
          </div>
        </div>
      )}
      {p.declaration && (
        <label className="flex items-start gap-2 text-sm text-gray-800">
          <input type="checkbox" className="mt-1" checked={declared} onChange={(e) => setDeclared(e.target.checked)} />
          <span>{p.declaration}</span>
        </label>
      )}
      <input className={inputCls} placeholder="Note for the report (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <PrimaryButton onClick={() => onSign(note)} disabled={busy || !p.complete || !declared || rejected}><Check size={15} />Sign</PrimaryButton>
      {editing && <ProfileWindow profile={p} onClose={() => setEditing(false)} onSaved={(np) => { setProfile(np); setEditing(false); }} />}
    </Card>
  );
}
