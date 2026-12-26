// FarmIntelytics, the phone app (/apps), owner 7 Dec 2026: a home screen of app icons, three to a row (Plantation360,
// FarmBuddy, the EUDR field agent and, since 26 Dec 2026, the Carbon survey). Tap the one you need; if you are not signed in, enter your organisation's
// code and sign in, and that app opens. Signed in, the apps the organisation does not have (or turned off in Settings,
// FarmIntelytics app) still show, greyed out as inactive. The phone app (Capacitor) opens here.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, LogOut } from 'lucide-react';
import { readOrgProfile } from '../org/orgProfile';
import { clearTenantSession } from '../../services/session';
import { APPS, OPEN_AFTER_SIGN_IN, offered } from './appList';

const LAST_ORG = 'fi_last_org';
// The home's background: faint rounded app shapes on pale green, so it reads as the home of several apps (flat, no glow).
const TILES_BG = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72"><rect x="10" y="10" width="34" height="34" rx="9" fill="none" stroke="#2E7D32" stroke-opacity="0.07" stroke-width="2"/><circle cx="58" cy="58" r="4" fill="#2E7D32" fill-opacity="0.06"/></svg>')}")`;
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

/** One app icon: a rounded square with the app's mark and its name below, like a phone's home screen. */
function AppIcon({ app, inactive = false, onOpen }) {
  const { Logo } = app;
  return (
    <button type="button" onClick={onOpen} aria-label={inactive ? `${app.name}, not active for your organisation` : app.name}
      className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl py-1 active:scale-95 transition-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700">
      <span className={inactive ? 'grayscale opacity-40' : ''}><Logo size={68} /></span>
      <span className={`w-full truncate text-center text-[13px] font-medium leading-tight ${inactive ? 'text-gray-400' : 'text-gray-900'}`}>{app.short}</span>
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

  // Just signed in for an app: open it.
  useEffect(() => {
    const id = sessionStorage.getItem(OPEN_AFTER_SIGN_IN);
    if (!signedIn || !id) return;
    sessionStorage.removeItem(OPEN_AFTER_SIGN_IN);
    openApp(id, navigate, profile.tenant);
  }, [signedIn, navigate, profile.tenant]);

  if (asking) return <OrgCode app={asking} onBack={() => setAsking(null)} />;

  // What the organisation turned on in Settings, FarmIntelytics app (all of its apps until it chooses).
  const turnedOn = (() => { try { return JSON.parse(localStorage.getItem('fi_app') || 'null')?.apps || null; } catch { return null; } })();
  // A sign-in from before the services were kept on the phone knows none: every app shown, the server still decides.
  const knowsServices = (profile.modules || []).length || (profile.crops || []).length;
  // Every app is shown; one the organisation does not have (or turned off) looks inactive and says why when tapped.
  const active = (a) => !signedIn || ((!knowsServices || offered(a, profile)) && (!turnedOn || turnedOn.includes(a.id)));
  const signOut = () => { clearTenantSession(); navigate('/apps', { replace: true }); };

  return (
    <div className="min-h-[100dvh] bg-gray-50" style={{ backgroundImage: TILES_BG }}>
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
        <div className="rounded-3xl border border-gray-200 bg-white px-3 py-5">
          <div className="grid grid-cols-3 gap-x-3 gap-y-6">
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
        <p className="mt-4 px-1 text-xs text-gray-500 leading-relaxed">
          {signedIn ? 'Field work is kept on this phone without signal and sent when the signal is back.' : 'One sign-in opens every app your organisation has.'}
        </p>
      </main>
    </div>
  );
}
