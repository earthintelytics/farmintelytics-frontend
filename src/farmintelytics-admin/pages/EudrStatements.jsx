import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Page, Button, Chip, Pill, Table, Td, Empty, Loading, Stat, Modal } from '../components/ui';
import { inputCls } from '../components/formHelpers';
import ErrorBanner from '../components/ErrorBanner';
import { useLoader } from '../../components/page/useLoader';
import { fetchOrganizations } from '../../services/adminApi';
import { fetchAdminDds } from '../../services/apiPlatformAdminApi';
import { naira } from '../../utils/money';

/**
 * Every due diligence statement filed to EU TRACES, from the portal and the API, across organisations (owner review,
 * 23 Dec 2026): what the team looks at when a client asks about a filing. Read only: the operator amends or withdraws.
 */
const STATUS = {
  AVAILABLE: ['Numbers given', 'good'],
  SUBMITTED: ['Waiting for the EU', 'warning'],
  SENDING: ['Sending', 'warning'],
  REJECTED: ['Rejected by the EU', 'critical'],
  failed: ['Refused', 'critical'],
  WITHDRAWN: ['Withdrawn', 'neutral'],
  CANCELLED: ['Cancelled', 'neutral'],
  ARCHIVED: ['Archived', 'neutral'],
};
const SHOW = [['', 'All'], ['attention', 'Needs attention'], ['waiting', 'Waiting for the EU'], ['available', 'Numbers given']];

const when = (t) => {
  if (!t) return '–';
  try {
    return new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return String(t);
  }
};

export default function EudrStatements() {
  const [show, setShow] = useState('');
  const [company, setCompany] = useState('');
  const [orgs, setOrgs] = useState([]);
  const [open, setOpen] = useState(null);
  useEffect(() => {
    fetchOrganizations().then((o) => setOrgs(Array.isArray(o) ? o : o?.items || [])).catch(() => {});
  }, []);
  const load = useCallback(() => fetchAdminDds({ show, companyId: company }), [show, company]);
  const { state, data, error, reload } = useLoader(load);
  const items = data?.items || [];
  const counts = data?.counts || {};

  return (
    <Page
      wide
      eyebrow="Operations"
      title="EU statements"
      text="Every due diligence statement filed to EU TRACES, from the portal and the API, for every organisation. The list is read only: only the operator can amend or withdraw its own statements."
      actions={<Button variant="secondary" onClick={reload}><RefreshCw size={15} className={state === 'loading' ? 'animate-spin' : ''} />Refresh</Button>}
    >
      <ErrorBanner message={state === 'error' ? error : ''} onRetry={reload} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Statements filed" value={counts.all ?? '–'} />
        <Stat label="Needs attention" value={counts.attention ?? '–'} sub="Refused, rejected, or no answer after a day" />
        <Stat label="Waiting for the EU" value={counts.waiting ?? '–'} />
        <Stat label="Numbers given" value={counts.available ?? '–'} sub="Reference and verification numbers" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {SHOW.map(([v, label]) => <Chip key={v} on={show === v} onClick={() => setShow(v)}>{label}</Chip>)}
        <select className={`${inputCls} ml-auto w-auto text-sm`} value={company} onChange={(e) => setCompany(e.target.value)} aria-label="Organisation">
          <option value="">All organisations</option>
          {orgs.map((o) => <option key={o.schema_name} value={o.schema_name}>{o.display_name}</option>)}
        </select>
      </div>

      {state === 'loading' && !items.length ? <Loading>Loading the statements…</Loading>
        : !items.length ? <Empty>{show || company ? 'No statement matches this choice.' : 'No statement has been filed to EU TRACES yet.'}</Empty>
          : (
            <Table columns={[{ label: 'Filed' }, { label: 'Organisation' }, { label: 'EU system' }, { label: 'Status' },
              { label: 'Reference number' }, { label: 'Verification number' }, { label: 'Plots', className: '!text-right' },
              { label: 'Charged', className: '!text-right' }, { label: 'What needs a look' }, { label: '' }]}>
              {items.map((d) => {
                const [word, tone] = STATUS[d.status] || [d.status, 'neutral'];
                return (
                  <tr key={d.id}>
                    <Td className="whitespace-nowrap text-xs text-gray-700">{when(d.created_at)}<span className="block text-gray-500">{d.via}</span></Td>
                    <Td><p className="font-semibold text-gray-900">{d.organisation}</p><p className="text-xs text-gray-500">{d.internal_reference || '–'}</p></Td>
                    <Td className="text-sm text-gray-700">{d.environment === 'production' ? 'Production' : 'Test system'}</Td>
                    <Td><Pill tone={tone}>{word}</Pill></Td>
                    <Td className="font-mono text-xs">{d.reference_number || '–'}</Td>
                    <Td className="font-mono text-xs">{d.verification_number || '–'}</Td>
                    <Td className="fi-num">{d.plots.toLocaleString()}</Td>
                    <Td className="fi-num">{d.charged_minor ? naira(d.charged_minor) : '–'}</Td>
                    <Td className="max-w-[260px] text-xs text-red-700">{d.problem}</Td>
                    <Td><Button variant="secondary" onClick={() => setOpen(d)}>Details</Button></Td>
                  </tr>
                );
              })}
            </Table>
          )}

      {open && (
        <Modal size="lg" title={open.organisation} text={`Statement ${open.id}, filed by ${open.created_by || 'an API key'} on ${when(open.created_at)}.`} onClose={() => setOpen(null)}>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div><dt className="text-gray-500">Activity</dt><dd className="text-gray-900">{open.activity}</dd></div>
            <div><dt className="text-gray-500">EU system</dt><dd className="text-gray-900">{open.environment === 'production' ? 'Production (a legal statement)' : 'Test system (no legal value)'}</dd></div>
            <div><dt className="text-gray-500">Numbers given on</dt><dd className="text-gray-900">{when(open.available_at)}</dd></div>
            <div><dt className="text-gray-500">Last asked the EU</dt><dd className="text-gray-900">{when(open.checked_at)}</dd></div>
          </dl>
          {open.problem && <p className="text-sm text-red-700">{open.problem}</p>}
          <div>
            <p className="text-sm font-semibold text-gray-900">History</p>
            <ul className="mt-2 divide-y divide-gray-100 text-sm">
              {(open.history || []).map((h, i) => (
                <li key={i} className="flex gap-4 py-2"><span className="w-40 shrink-0 text-xs text-gray-500">{when(h.at)}</span><span className="text-gray-800">{h.what}</span></li>
              ))}
              {!(open.history || []).length && <li className="py-2 text-gray-500">Nothing recorded yet.</li>}
            </ul>
          </div>
        </Modal>
      )}
    </Page>
  );
}
