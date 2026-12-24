import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { API_BASE } from '../../services/apiBase';
import { PageLoader } from '../../components/page/PageKit';

/**
 * The EU buyer's page (/b/<token>, owner 24 Dec 2026; backend services/eudr_package.py): the EUDR evidence an exporter
 * sent, opened without an account. Who sent it, how many plots, what is inside, until when, and one download.
 */
const FILES = {
  'eudr_plots.geojson': 'The geolocation of the plots, as EU TRACES takes it: upload it to the statement you file.',
  'plots.xlsx': 'Every plot with its results, when each check ran, and the data used.',
  'manifest.json': 'Every plot with the fingerprint (SHA-256) of its geometry and of its signed legality report.',
  'README.txt': 'What each file is.',
};
const day = (t) => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const mb = (n) => `${(Number(n || 0) / 1e6).toLocaleString('en-GB', { maximumFractionDigits: 1 })} MB`;

export default function BuyerPackagePage() {
  const { token } = useParams();
  const [p, setP] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    serviceCall(`/public/eudr/packages/${encodeURIComponent(token)}`, { auth: false, quiet: true }).then(setP).catch((e) => setErr(e.message || 'This link does not exist.'));
  }, [token]);
  const files = p?.manifest?.files || [];
  const reports = files.filter((f) => f.startsWith('reports/'));
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-3xl items-center gap-3 px-6 pt-8">
        <img src="/farmintelytics-mark.png" alt="" className="h-9 w-9" />
        <span className="font-display text-lg font-semibold text-gray-900">FarmIntelytics</span>
      </header>
      <main className="mx-auto max-w-3xl space-y-8 px-6 py-10">
        {!p && !err && <PageLoader label="Opening the package…" />}
        {err && (
          <div className="rounded-lg bg-gray-50 px-6 py-10 text-center">
            <p className="font-semibold text-gray-900">This link cannot be opened.</p>
            <p className="mt-1 text-sm text-gray-600">{err}</p>
          </div>
        )}
        {p && (
          <>
            <div>
              <p className="text-sm font-medium text-green-700">EUDR evidence</p>
              <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-gray-900">From {p.from}, for {p.buyer_name}</h1>
              <p className="mt-2 text-sm text-gray-600">{p.upload}: {Number(p.plots || 0).toLocaleString('en-GB')} ready plot{p.plots === 1 ? '' : 's'}, prepared on {day(p.manifest?.made_at || p.created_at)}.
                Each plot passed the EU location rules, shows no deforestation after 31 December 2020 (or was cleared on the ground), and had its legality reviewed and signed by a third-party auditor.</p>
              {p.note && <p className="mt-3 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-800">Note from {p.from}: {p.note}</p>}
            </div>
            {p.closed ? (
              <div className="rounded-lg bg-gray-50 px-6 py-6"><p className="font-semibold text-gray-900">{p.closed}</p></div>
            ) : p.status !== 'ready' ? (
              <div className="rounded-lg bg-gray-50 px-6 py-6"><p className="font-semibold text-gray-900">The package is still being prepared.</p>
                <p className="text-sm text-gray-600">Open this link again in a few minutes.</p></div>
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                <a href={`${API_BASE}/public/eudr/packages/${encodeURIComponent(token)}/download`}
                  className="inline-flex items-center gap-2 rounded-md bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800">
                  <Download size={16} />Download the package ({mb(p.size_bytes)})</a>
                <span className="text-sm text-gray-500">Open until {day(p.expires_at)}.</span>
              </div>
            )}
            {files.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-lg font-semibold text-gray-900">What is inside</h2>
                <ul className="divide-y divide-gray-100">
                  {Object.entries(FILES).filter(([f]) => files.includes(f)).map(([f, text]) => (
                    <li key={f} className="py-3"><p className="font-mono text-sm text-gray-900">{f}</p><p className="text-sm text-gray-600">{text}</p></li>
                  ))}
                  {reports.length > 0 && (
                    <li className="py-3"><p className="font-mono text-sm text-gray-900">reports/</p>
                      <p className="text-sm text-gray-600">{reports.length === 1 ? 'One report' : `${reports.length} reports`}, one for each group of plots, with the signed legality report.</p></li>
                  )}
                </ul>
                {p.manifest?.sha256 && <p className="text-xs text-gray-500">Fingerprint of the package (SHA-256): <span className="font-mono">{p.manifest.sha256}</span></p>}
              </section>
            )}
            <p className="text-sm text-gray-600">FarmIntelytics checked these plots and keeps the evidence for five years. You file the due diligence statement as the operator and remain responsible for it.</p>
          </>
        )}
      </main>
    </div>
  );
}
