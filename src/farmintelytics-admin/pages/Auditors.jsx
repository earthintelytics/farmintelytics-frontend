import { useCallback, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Page, Button, Chip, Pill, Table, Td, Empty, Loading, Stat, Modal } from '../components/ui';
import { inputCls } from '../components/formHelpers';
import ErrorBanner from '../components/ErrorBanner';
import { useLoader } from '../../components/page/useLoader';
import { adminFetch } from '../../services/adminApi';

/**
 * Admin, Auditors (owner, 24 Dec 2026; backend admin_router/auditors.py): every third-party auditor's profile across
 * organisations. The team verifies each one once against the professional body's register, or does not accept it with
 * the reason the auditor sees. Signed reports say whether their auditor was verified.
 */
const SHOW = [['', 'All'], ['unverified', 'To verify'], ['verified', 'Verified'], ['rejected', 'Not accepted']];
const TONE = { verified: 'good', unverified: 'warning', rejected: 'critical' };

export default function Auditors() {
  const [show, setShow] = useState('unverified');
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const load = useCallback(() => adminFetch(`/eudr-auditors${show ? `?status=${show}` : ''}`), [show]);
  const { state, data, error, reload } = useLoader(load);
  const rows = data?.data || [];
  const counts = data?.counts || {};
  const decide = async (status) => {
    setBusy(true); setErr('');
    try {
      await adminFetch(`/eudr-auditors/${open.id}/status`, { method: 'POST', body: JSON.stringify({ status, note }) });
      setOpen(null); setNote(''); reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Page wide eyebrow="Setup" title="Auditors"
      text="The third-party auditors who sign EUDR legality reports, for every organisation. Check each profile once against the professional body's register (for example the Nigerian Bar Association roll or ICAN), then verify it. A change of name, firm or registration comes back here."
      actions={<Button variant="secondary" onClick={reload}><RefreshCw size={15} className={state === 'loading' ? 'animate-spin' : ''} />Refresh</Button>}>
      <ErrorBanner message={state === 'error' ? error : err} onRetry={reload} onDismiss={() => setErr('')} />
      <div className="grid grid-cols-3 gap-4">
        <Stat label="To verify" value={counts.unverified ?? '–'} />
        <Stat label="Verified" value={counts.verified ?? '–'} />
        <Stat label="Not accepted" value={counts.rejected ?? '–'} />
      </div>
      <div className="flex flex-wrap gap-3">{SHOW.map(([v, label]) => <Chip key={v} on={show === v} onClick={() => setShow(v)}>{label}</Chip>)}</div>
      {state === 'loading' && !rows.length ? <Loading>Loading the auditors…</Loading>
        : !rows.length ? <Empty>{show ? 'No auditor in this list.' : 'No auditor has filled in a profile yet.'}</Empty> : (
          <Table columns={[{ label: 'Auditor' }, { label: 'Organisation' }, { label: 'Profession and registration' }, { label: 'Status' },
            { label: 'Signed', className: '!text-right' }, { label: '' }]}>
            {rows.map((r) => (
              <tr key={r.id}>
                <Td><p className="font-semibold text-gray-900">{r.full_name || '–'}</p><p className="text-xs text-gray-500">{r.firm || 'No firm given'} · {r.email}</p></Td>
                <Td className="text-sm">{r.organisation}</Td>
                <Td className="text-sm">{r.professional_body || '–'}<span className="block text-xs text-gray-500">Registration {r.registration_number || '–'}</span></Td>
                <Td><Pill tone={TONE[r.status] || 'neutral'}>{r.status_word}</Pill>{!r.complete && <span className="block text-xs text-gray-500">Not complete</span>}</Td>
                <Td className="fi-num">{r.signed}</Td>
                <Td><Button variant="secondary" onClick={() => { setOpen(r); setNote(r.status_note || ''); }}>Check</Button></Td>
              </tr>
            ))}
          </Table>
        )}
      {open && (
        <Modal title={open.full_name || open.email} text={`${open.organisation} · ${open.email}`} onClose={() => setOpen(null)}
          footer={<>
            <Button variant="secondary" disabled={busy} onClick={() => decide('rejected')}>Not accepted</Button>
            <Button disabled={busy || !open.complete} onClick={() => decide('verified')}>Verify</Button></>}>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div><dt className="text-gray-500">Firm</dt><dd className="text-gray-900">{open.firm || '–'}</dd></div>
            <div><dt className="text-gray-500">Profession</dt><dd className="text-gray-900">{open.profession || '–'}</dd></div>
            <div><dt className="text-gray-500">Professional body</dt><dd className="text-gray-900">{open.professional_body || '–'}</dd></div>
            <div><dt className="text-gray-500">Registration number</dt><dd className="font-mono text-gray-900">{open.registration_number || '–'}</dd></div>
            <div><dt className="text-gray-500">Phone</dt><dd className="text-gray-900">{open.phone || '–'}</dd></div>
            <div><dt className="text-gray-500">Reports signed</dt><dd className="text-gray-900">{open.signed}</dd></div>
          </dl>
          {!open.complete && <p className="text-sm text-gray-700">Not complete yet: {(open.missing || []).join(', ')}.</p>}
          <label className="block text-sm text-gray-700">Reason, if not accepted (the auditor sees it)
            <input className={`${inputCls} mt-1`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. The registration number is not on the NBA roll." /></label>
          <ul className="divide-y divide-gray-100 text-xs text-gray-600">
            {(open.history || []).map((h, i) => <li key={i} className="py-1.5">{String(h.at).slice(0, 16).replace('T', ' ')} · {h.what}{h.by ? ` · ${h.by}` : ''}</li>)}
          </ul>
        </Modal>
      )}
    </Page>
  );
}
