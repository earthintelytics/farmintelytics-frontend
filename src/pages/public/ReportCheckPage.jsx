import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, XCircle } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { PageLoader } from '../../components/page/PageKit';

/**
 * The public check of a signed EUDR legality report (/v/<id>?h=<fingerprint>, owner 24 Dec 2026; backend
 * services/report_check.py). Reached from the QR code or the link printed on the report, without an account: genuine,
 * withdrawn (reopened since) or unknown (changed, or not from FarmIntelytics), with who signed it and when.
 */
const day = (t) => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '–');
const LOOK = {
  genuine: { Icon: CheckCircle2, tone: 'text-[var(--brand-primary-dark)]', title: 'Genuine' },
  withdrawn: { Icon: AlertCircle, tone: 'text-[var(--status-warning)]', title: 'Withdrawn' },
  unknown: { Icon: XCircle, tone: 'text-[var(--status-critical)]', title: 'Not recognised' },
};

function Row({ label, children }) {
  return <div className="grid grid-cols-[10rem_1fr] gap-4 py-2.5 text-sm"><dt className="text-gray-500">{label}</dt><dd className="text-gray-900">{children}</dd></div>;
}

export default function ReportCheckPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const h = params.get('h') || '';
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    serviceCall(`/public/eudr/check/${encodeURIComponent(id)}?h=${encodeURIComponent(h)}`, { auth: false, quiet: true })
      .then(setD).catch((e) => setErr(e.message || 'The check could not be made.'));
  }, [id, h]);
  const look = LOOK[d?.state] || LOOK.unknown;
  const a = d?.auditor;
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-2xl items-center gap-3 px-6 pt-8">
        <img src="/farmintelytics-mark.png" alt="" className="h-9 w-9" />
        <span className="font-display text-lg font-semibold text-gray-900">FarmIntelytics</span>
      </header>
      <main className="mx-auto max-w-2xl space-y-8 px-6 py-10">
        <p className="text-sm font-medium text-green-700">Check of a signed EUDR legality report</p>
        {!d && !err && <PageLoader label="Checking the report…" />}
        {err && <div className="rounded-lg bg-gray-50 px-6 py-8"><p className="font-semibold text-gray-900">The check could not be made.</p><p className="text-sm text-gray-600">{err}</p></div>}
        {d && (
          <>
            <div className="flex items-start gap-4">
              <look.Icon size={40} className={`shrink-0 ${look.tone}`} aria-hidden="true" />
              <div>
                <h1 className="font-display text-3xl font-semibold tracking-tight text-gray-900">{look.title}</h1>
                <p className="mt-1 text-gray-700">{d.message}</p>
              </div>
            </div>
            {d.state !== 'unknown' && (
              <dl className="divide-y divide-gray-100">
                <Row label="Organisation">{d.organisation}</Row>
                <Row label="Plot">{d.plot}{d.commodity ? ` · ${d.commodity}` : ''}{d.country ? ` · ${d.country}` : ''}</Row>
                {d.result && <Row label="Legality result">{d.result}</Row>}
                <Row label="Signed on">{day(d.signed_at)}</Row>
                {a ? (
                  <Row label="Signed by">
                    <span className="font-semibold">{a.full_name}</span>{a.firm ? `, ${a.firm}` : ''}
                    <span className="block text-gray-600">{[a.profession_word, a.professional_body, a.registration_number ? `registration ${a.registration_number}` : ''].filter(Boolean).join(', ')}</span>
                    <span className="block text-gray-600">{a.verified ? `FarmIntelytics verified these details on ${day(a.verified_at)}.` : 'FarmIntelytics had not yet verified these details.'}</span>
                    {d.declared_independence && <span className="block text-gray-600">The auditor declared their independence from the organisation when signing.</span>}
                  </Row>
                ) : d.signed_by && <Row label="Signed by">{d.signed_by}</Row>}
                {d.withdrawn_at && <Row label="Reopened on">{day(d.withdrawn_at)}</Row>}
              </dl>
            )}
            <div className="space-y-2 text-sm text-gray-600">
              <p>How the check works: when the auditor signs, FarmIntelytics keeps the fingerprint (SHA-256) of the report as it was signed. The link on the report carries that fingerprint; if a single figure of the report is changed, its fingerprint no longer matches.</p>
              {h && <p className="break-all text-xs text-gray-500">Fingerprint checked: <span className="font-mono">{h}</span></p>}
              <p>The operator who places the goods on the EU market files the due diligence statement and remains responsible for it.</p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
