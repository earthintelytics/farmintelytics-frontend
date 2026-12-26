// FarmIntelytics, the phone app (/apps), owner 7 Dec 2026: a home screen of app icons, four to a row since 26 Dec 2026 (Plantation360,
// FarmBuddy, the EUDR field agent and, since 26 Dec 2026, the Carbon survey). Tap the one you need; if you are not signed in, enter your organisation's
// code and sign in, and that app opens. Signed in, the apps the organisation does not have (or turned off in Settings,
// FarmIntelytics app) still show, greyed out as inactive. The phone app (Capacitor) opens here.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CloudOff, LogOut, RefreshCw, Wifi } from 'lucide-react';
import { readOrgProfile } from '../org/orgProfile';
import { clearTenantSession } from '../../services/session';
import { fetchCropMonitoringConfig } from '../../services/organizationMonitorApi';
import { APPS, OPEN_AFTER_SIGN_IN, offered } from './appList';

const LAST_ORG = 'fi_last_org';
const nativeApp = () => !!window.Capacitor?.isNativePlatform?.();

/** Plantation360's field app is its own app on the phone for now: open it when installed, else its pages here. */
async function openPlantation(navigate, tenant) {
  const launcher = window.Capacitor?.Plugins?.AppLauncher;
  if (nativeApp() && launcher) {
    try {
      const { value } = await launcher.canOpenUrl({ url: 'com.earthintelytics.ffb' });
      if (value) { await launcher.openUrl({ url: 'com.earthintelytics.ffb' }); return; }
    } catch { /* not installed: its pages below */ }
  }
  navigate(`/org/${encodeURIComponent(tenant)}/ffb-counter`);
}

function openApp(id, navigate, tenant) {
  if (id === 'buddy') navigate('/buddy');
  else if (id === 'eudr') navigate('/eudr-agent');
  else if (id === 'carbon') navigate('/carbon-survey');
  else if (id === 'ffb') openPlantation(navigate, tenant);
}

/** What waits on this phone, from every app's outbox, and whether there is signal (owner, 26 Dec 2026: the home tells the
 * agent at a glance whether the field work has gone). */
function PhoneStatus() {
  const [online, setOnline] = useState(() => navigator.onLine);
  const [left, setLeft] = useState(null);
  const count = async () => {
    const [{ waiting: forms }, { waiting: visits }] = await Promise.all([import('../../modules/forms/offlineQueue'), import('../../modules/buddy/eudrOutbox')]);
    const [a, b] = await Promise.all([forms().catch(() => []), visits().catch(() => [])]);
    setLeft(a.length + b.length);
  };
  useEffect(() => {
    count(); // eslint-disable-line react-hooks/set-state-in-effect -- reads the phone's outboxes, then sets the count
    const on = () => { setOnline(true); count(); };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return (
    <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5" role="status">
      {online ? <Wifi size={20} className="shrink-0 text-[var(--brand-primary-dark)]" aria-hidden="true" /> : <CloudOff size={20} className="shrink-0 text-amber-700" aria-hidden="true" />}
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-gray-900">{online ? 'Online' : 'No signal'}</p>
        <p className="text-[13px] text-gray-600">
          {left == null ? 'Checking the work on this phone…' : left === 0 ? 'Everything you did in the field is sent.'
            : `${left} ${left === 1 ? 'entry waits' : 'entries wait'} on this phone${online ? ': open its app to send it now.' : ', and will go when the signal is back.'}`}
        </p>
      </div>
      {online && left > 0 && <button type="button" onClick={count} aria-label="Check again" className="rounded-xl p-2.5 text-gray-600 active:bg-gray-100"><RefreshCw size={18} /></button>}
    </div>
  );
}

/** One app icon: a rounded square with the app's mark and its name below, like a phone's home screen. */
function AppIcon({ app, inactive = false, onOpen }) {
  const { Logo } = app;
  return (
    <button type="button" onClick={onOpen} aria-label={inactive ? `${app.name}, not active for your organisation` : app.name}
      className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl py-1 active:scale-95 transition-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700">
      <span className={inactive ? 'grayscale opacity-40' : ''}><Logo size={60} /></span>
      {/* A long one-word name (Plantation360) may break before its number on a narrow phone, as two-word names wrap. */}
      <span className={`w-full text-center text-[12.5px] font-medium leading-tight ${inactive ? 'text-gray-400' : 'text-gray-900'}`}>{app.short.replace(/([a-z])(\d)/i, '$1\u200b$2')}</span>
    </button>
  );
}

/** Sign in for the app that was tapped: the organisation code, then the organisation's sign-in page. */
function OrgCode({ app, onBack }) {
  const navigate = useNavigate();
  const [code, setCode] = useState(() => localStorage.getItem(LAST_ORG) || '');
  const go = (e) => {
    e.preventDefault();
    const c = code.trim().toLowerCase();
    if (!c) return;
    localStorage.setItem(LAST_ORG, c);
    sessionStorage.setItem(OPEN_AFTER_SIGN_IN, app.id);
    navigate(`/org/${encodeURIComponent(c)}/login?next=apps`);
  };
  const { Logo } = app;
  return (
    <div className="min-h-[100dvh] bg-white px-5 pt-[calc(12px+env(safe-area-inset-top))] pb-8">
      <button type="button" onClick={onBack} className="-ml-2 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-semibold text-gray-700"><ArrowLeft size={18} />All apps</button>
      <form onSubmit={go} className="mx-auto mt-8 w-full max-w-sm space-y-5">
        <Logo size={64} />
        <div>
          <h1 className="font-display text-2xl font-semibold text-gray-900">{app.name}</h1>
          <p className="mt-1 text-sm text-gray-600 leading-relaxed">Sign in to your organisation to start. Your organisation gives you its code.</p>
        </div>
        <label className="block text-sm font-semibold text-gray-700">Organisation code
          <input autoFocus autoCapitalize="none" autoCorrect="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-1 focus:ring-green-700" placeholder="e.g. travia" />
        </label>
        <button type="submit" disabled={!code.trim()} className="w-full min-h-[48px] rounded-xl bg-green-700 text-base font-semibold text-white disabled:opacity-50">Continue to sign in</button>
      </form>
    </div>
  );
}

export default function AppsHome() {
  const navigate = useNavigate();
  const profile = readOrgProfile();
  const signedIn = !!(localStorage.getItem('fi_token') && profile.tenant);
  const [asking, setAsking] = useState(null);   // the app tapped before signing in
  const [notOn, setNotOn] = useState(null);     // an inactive app that was tapped
  const [, setFresh] = useState(0);              // redrawn once the organisation's choice is read again

  // Just signed in for an app: open it.
  useEffect(() => {
    const id = sessionStorage.getItem(OPEN_AFTER_SIGN_IN);
    if (!signedIn || !id) return;
    sessionStorage.removeItem(OPEN_AFTER_SIGN_IN);
    openApp(id, navigate, profile.tenant);
  }, [signedIn, navigate, profile.tenant]);

  // The apps the organisation turned on and its services, read again whenever there is signal: a change in Settings or
  // an app added since the sign-in reaches the phone without signing in again (kept for the next time there is none).
  useEffect(() => {
    if (!signedIn || !navigator.onLine) return undefined;
    let live = true;
    fetchCropMonitoringConfig().then((config) => {
      if (!live || !config) return;
      if (config.app && Array.isArray(config.app.apps)) localStorage.setItem('fi_app', JSON.stringify(config.app));
      if (Array.isArray(config.modules)) localStorage.setItem('fi_allowed_modules', JSON.stringify(config.modules));
      if (Array.isArray(config.allowed_crops)) localStorage.setItem('fi_allowed_crops', JSON.stringify(config.allowed_crops));
      setFresh((n) => n + 1);
    }).catch(() => { /* no signal or no answer: the choice kept on the phone stands */ });
    return () => { live = false; };
  }, [signedIn]);

  if (asking) return <OrgCode app={asking} onBack={() => setAsking(null)} />;

  // What the organisation turned on in Settings, FarmIntelytics app (all of its apps until it chooses).
  const turnedOn = (() => { try { return JSON.parse(localStorage.getItem('fi_app') || 'null')?.apps || null; } catch { return null; } })();
  // A sign-in from before the services were kept on the phone knows none: every app shown, the server still decides.
  const knowsServices = (profile.modules || []).length || (profile.crops || []).length;
  // Every app is shown; one the organisation does not have (or turned off) looks inactive and says why when tapped.
  const active = (a) => !signedIn || ((!knowsServices || offered(a, profile)) && (!turnedOn || turnedOn.includes(a.id)));
  const signOut = () => { clearTenantSession(); navigate('/apps', { replace: true }); };

  return (
    <div className="min-h-[100dvh] bg-gray-50">
      <header className="mx-auto flex max-w-md items-center justify-between gap-3 px-5 pb-4 pt-[calc(16px+env(safe-area-inset-top))]">
        <div className="flex min-w-0 items-center gap-3">
          <img src="/farmintelytics-mark.png" alt="" className="h-9 w-9" />
          <div className="min-w-0">
            <p className="font-display text-lg font-semibold leading-tight text-gray-900">FarmIntelytics</p>
            <p className="truncate text-sm text-gray-600">{signedIn ? (profile.name || profile.tenant) : 'Tap an app to sign in'}</p>
          </div>
        </div>
        {signedIn && (
          <button type="button" onClick={signOut} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-gray-700"><LogOut size={18} />Sign out</button>
        )}
      </header>
      <main className="mx-auto max-w-md px-5 pb-10">
        <div className="rounded-3xl bg-white px-3 py-5">
          {/* Four to a row, as on a phone's own home screen. */}
          <div className="grid grid-cols-4 gap-x-2 gap-y-6">
            {APPS.map((a) => (
              <AppIcon key={a.id} app={a} inactive={!active(a)}
                onOpen={() => { setNotOn(null); if (!signedIn) setAsking(a); else if (active(a)) openApp(a.id, navigate, profile.tenant); else setNotOn(a); }} />
            ))}
          </div>
          {notOn && (
            <p role="status" className="mt-5 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700 leading-relaxed">
              <span className="font-semibold text-gray-900">{notOn.name} is not active for your organisation.</span>{' '}
              {offered(notOn, profile) ? 'Your organisation turned it off in Settings, FarmIntelytics app.' : 'Ask your organisation to add the service it needs.'}
            </p>
          )}
        </div>
        {signedIn ? <PhoneStatus /> : (
          <p className="mt-4 px-1 text-[13px] text-gray-600 leading-relaxed">One sign-in opens every app your organisation has. The field apps work without signal: what you do waits on the phone and goes when the signal is back.</p>
        )}
      </main>
    </div>
  );
}
