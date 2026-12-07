// FarmIntelytics, the phone app (/apps), owner 7 Dec 2026: one app that holds the others. Sign in once with the
// organisation's code, then open FarmBuddy (the advisor), the EUDR field agent or Plantation360 (FFB) from one home
// screen; only the apps the organisation has are shown. The phone app (Capacitor) opens here.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Leaf, LogOut, MessageCircle, ShieldCheck } from 'lucide-react';
import { readOrgProfile } from '../org/orgProfile';
import { clearTenantSession } from '../../services/session';

const LAST_ORG = 'fi_last_org';
const has = (mods, ids) => !mods?.length || ids.some((id) => mods.includes(id));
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

function OrgCode() {
  const navigate = useNavigate();
  const [code, setCode] = useState(() => localStorage.getItem(LAST_ORG) || '');
  const go = (e) => {
    e.preventDefault();
    const c = code.trim().toLowerCase();
    if (!c) return;
    localStorage.setItem(LAST_ORG, c);
    navigate(`/org/${encodeURIComponent(c)}/login?next=apps`);
  };
  return (
    <form onSubmit={go} className="w-full max-w-sm space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold text-gray-900">FarmIntelytics</h1>
        <p className="mt-1 text-sm text-gray-600">Enter your organisation code to sign in. Your organisation gives you this code.</p>
      </div>
      <label className="block text-sm font-semibold text-gray-700">Organisation code
        <input autoFocus autoCapitalize="none" autoCorrect="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)}
          className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-1 focus:ring-green-700" placeholder="e.g. travia" />
      </label>
      <button type="submit" disabled={!code.trim()} className="w-full min-h-[48px] rounded-xl bg-green-700 text-base font-semibold text-white disabled:opacity-50">Continue</button>
    </form>
  );
}

export default function AppsHome() {
  const navigate = useNavigate();
  const profile = readOrgProfile();
  const signedIn = !!(localStorage.getItem('fi_token') && profile.tenant);
  if (!signedIn) {
    return <div className="min-h-[100dvh] flex items-center justify-center bg-gray-50 px-5"><OrgCode /></div>;
  }
  const mods = profile.modules;
  // What the organisation turned on in Settings, FarmIntelytics app (all of its apps until it chooses).
  const turnedOn = (() => { try { return JSON.parse(localStorage.getItem('fi_app') || 'null')?.apps || null; } catch { return null; } })();
  const apps = [
    { id: 'buddy', show: true, icon: MessageCircle, name: 'FarmBuddy', text: 'Ask the farm advisor by voice or text; alerts and where to walk.', open: () => navigate('/buddy') },
    { id: 'eudr', show: has(mods, ['smallholder-eudr', 'eudr-check']), icon: ShieldCheck, name: 'EUDR field agent',
      text: 'Legality forms farm by farm and ground visits to flagged farms, without signal.', open: () => navigate('/buddy/eudr') },
    { id: 'ffb', show: has(mods, ['ffb-counter']), icon: Leaf, name: 'Plantation360', text: 'Fresh fruit bunches counted block by block at harvest.',
      open: () => openPlantation(navigate, profile.tenant) },
  ].filter((a) => a.show && (!turnedOn || turnedOn.includes(a.id)));
  const signOut = () => {
    clearTenantSession();
    navigate('/apps', { replace: true });
  };
  return (
    <div className="min-h-[100dvh] bg-gray-50">
      <header className="flex items-center justify-between gap-3 border-b border-gray-200 bg-white px-5 pb-3 pt-[calc(12px+env(safe-area-inset-top))]">
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold text-gray-900">FarmIntelytics</p>
          <p className="truncate text-sm text-gray-600">{profile.name || profile.tenant}</p>
        </div>
        <button type="button" onClick={signOut} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-sm font-semibold text-gray-700"><LogOut size={18} />Sign out</button>
      </header>
      <main className="mx-auto max-w-xl space-y-3 px-5 py-5">
        <p className="text-sm text-gray-600">Your apps</p>
        {apps.map(({ id, icon: Icon, name, text, open }) => (
          <button key={id} type="button" onClick={open}
            className="flex w-full items-center gap-4 rounded-2xl border border-gray-200 bg-white px-4 py-4 text-left active:bg-gray-50">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-800"><Icon size={24} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold text-gray-900">{name}</span>
              <span className="block text-sm text-gray-600">{text}</span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-gray-400" />
          </button>
        ))}
      </main>
    </div>
  );
}
