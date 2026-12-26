// Settings, FarmIntelytics app (owner, 7 Dec 2026): how an organisation manages its phone app. The code people type to
// sign in to this organisation (with a QR code that opens the sign-in directly), the apps it shows (only those the
// organisation has the service for) and the forms field agents fill in it. Backend: monitoring/router/app_settings.py.
import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Download, ExternalLink } from 'lucide-react';
import { serviceCall } from '../../../services/serviceClient';
import { ErrorNote, PrimaryButton, PageLoader } from '../../../components/page/PageKit';
import { Card } from './AccountKit';

export default function AppCard({ profile, canEdit }) {
  const [data, setData] = useState(null);
  const [apps, setApps] = useState([]);
  const [forms, setForms] = useState([]);
  const [qr, setQr] = useState('');
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const signIn = `${window.location.origin}/org/${encodeURIComponent(profile.tenant)}/login?next=apps`;

  const take = useCallback((r) => {
    setData(r);
    setApps(r.apps.filter((a) => a.on).map((a) => a.id));
    setForms(r.forms.filter((f) => f.on).map((f) => f.id));
  }, []);
  useEffect(() => { serviceCall('/org/app', { quiet: true }).then(take).catch((e) => setErr(e.message)); }, [take]);
  useEffect(() => { QRCode.toDataURL(signIn, { width: 220, margin: 1 }).then(setQr).catch(() => setQr('')); }, [signIn]);

  const flip = (list, set, id) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const save = async () => {
    setBusy(true); setErr(''); setSaved(false);
    try { take(await serviceCall('/org/app', { method: 'PUT', body: { apps, forms }, quiet: true })); setSaved(true); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(profile.tenant); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the code is on the page */ }
  };

  if (!data) return err ? <ErrorNote message={err} /> : <PageLoader />;
  const listed = data.forms.filter((f) => f.purpose !== 'carbon_survey');
  return (
    <div className="space-y-6">
      <Card className="p-6 space-y-4">
        <div>
          <h3 className="font-display text-lg font-semibold text-gray-900">Sign in to {data.name} in the app</h3>
          <p className="text-sm text-gray-600 mt-1">Your people open FarmIntelytics, type this organisation code, then sign in with their own details.</p>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          {qr && <img src={qr} alt={`QR code: sign in to ${data.name} in FarmIntelytics`} className="h-36 w-36 rounded-lg" />}
          <div className="space-y-3">
            <p className="text-sm text-gray-600">Organisation code</p>
            <p className="flex items-center gap-3">
              <span className="font-mono text-2xl font-semibold text-gray-900">{data.code}</span>
              <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline"><Copy size={14} />{copied ? 'Copied' : 'Copy'}</button>
            </p>
            <p className="text-xs text-gray-500 max-w-xs">Scanning the QR code opens the sign-in for {data.name} directly.</p>
            <a href="/app" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline"><Download size={14} />Download FarmIntelytics for Android</a>
          </div>
        </div>
      </Card>

      <Card className="p-6 space-y-4">
        <div>
          <h3 className="font-display text-lg font-semibold text-gray-900">Apps your people see</h3>
          <p className="text-sm text-gray-600 mt-1">Only the apps of the services your organisation has. Turned off, an app is not shown in FarmIntelytics.</p>
        </div>
        <ul className="divide-y divide-gray-100">
          {data.apps.map((a) => (
            <li key={a.id}>
              <label className="flex items-start gap-3 py-3">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-green-700" disabled={!canEdit} checked={apps.includes(a.id)} onChange={() => flip(apps, setApps, a.id)} />
                <span><span className="block text-sm font-semibold text-gray-900">{a.name}</span><span className="block text-sm text-gray-600">{a.text}</span></span>
              </label>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-6 space-y-4">
        <div>
          <h3 className="font-display text-lg font-semibold text-gray-900">Forms in the app</h3>
          <p className="text-sm text-gray-600 mt-1">The forms field agents fill in FarmIntelytics, also without signal. Their questions are edited in Smallholder farmers, Registration forms.</p>
        </div>
        {/* The carbon survey is its own app above, edited in Group carbon: it is not listed with these forms. */}
        {listed.length === 0 ? <p className="text-sm text-gray-500">No forms yet.</p> : (
          <ul className="divide-y divide-gray-100">
            {listed.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 py-3">
                <label className="flex items-center gap-3">
                  <input type="checkbox" className="h-4 w-4 accent-green-700" disabled={!canEdit} checked={forms.includes(f.id)} onChange={() => flip(forms, setForms, f.id)} />
                  <span className="text-sm font-semibold text-gray-900">{f.title}{f.purpose === 'legality' ? <span className="ml-2 text-xs font-normal text-gray-500">EUDR legality</span> : null}</span>
                </label>
                <a href={`/org/${encodeURIComponent(profile.tenant)}/smallholder-members`} className="inline-flex items-center gap-1 text-sm font-semibold text-green-800 hover:underline">Edit questions<ExternalLink size={13} /></a>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {err && <ErrorNote message={err} />}
      {canEdit && (
        <div className="flex items-center gap-3">
          <PrimaryButton onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</PrimaryButton>
          {saved && <span className="text-sm text-green-800">Saved. People see it the next time they sign in.</span>}
        </div>
      )}
    </div>
  );
}
