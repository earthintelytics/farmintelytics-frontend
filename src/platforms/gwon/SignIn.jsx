/**
 * GWON sign-in: an account of an organisation with the GWON service (the Agency's staff). Public visitors see the
 * dashboard, maps and analysis; signing in unlocks the project registry, the Assistant, programme publishing and
 * report downloads. Locked shows what a page needs, with the sign-in button.
 */
import { useState } from 'react';
import { X, LogIn, Lock } from 'lucide-react';
import { gwonSignIn } from './gwonApi';

export function SignInDialog({ open, onClose, onSignedIn }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!open) return null;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const me = await gwonSignIn(email.trim(), code);
      if (me?.error) setErr(me.error);
      else if (me) { onSignedIn(me); onClose(); }
      else setErr('Could not sign in.');
    } catch (ex) { setErr(ex.status === 401 ? 'Wrong email or password.' : ex.message); }
    setBusy(false);
  };
  const cls = 'w-full px-3 py-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-[#007248]';
  return (
    <div className="fixed inset-0 z-[3100] flex" role="dialog" aria-modal="true" aria-label="Sign in to GWON">
      {/* Left: the frontline, as on the home page */}
      <div className="hidden lg:flex relative flex-1">
        <img src="/gwon-data/photos/hero.webp" alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0E2D41]/90 via-[#0E2D41]/70 to-[#007248]/50" />
        <div className="relative mt-auto p-12 text-white max-w-xl">
          <img src="/gwon-data/naggw-seal.png" alt="" className="w-16 h-16 rounded-full bg-white p-0.5" />
          <p className="font-display text-4xl font-semibold leading-tight mt-6">GreenWall Observatory Nigeria</p>
          <p className="text-white/85 mt-3">For the National Agency for the Great Green Wall’s staff and partners: the project registry, programme results, the Assistant and alerts for your area.</p>
        </div>
      </div>
      {/* Right: the sign-in form */}
      <div className="relative w-full lg:w-[480px] bg-white flex flex-col">
        <div className="lg:hidden relative h-44">
          <img src="/gwon-data/photos/hero.webp" alt="" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-[#0E2D41]/60" />
        </div>
        <button type="button" onClick={onClose} className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50"><X size={15} /> Back to GWON</button>
        <form onSubmit={submit} className="flex-1 flex flex-col justify-center px-8 sm:px-12 py-10 space-y-5">
          <div className="flex items-center gap-3">
            <img src="/gwon-data/naggw-seal.png" alt="" className="w-12 h-12" />
            <div>
              <p className="font-display text-2xl font-semibold text-gray-900">Sign in</p>
              <p className="text-sm text-gray-600">GreenWall Observatory Nigeria</p>
            </div>
          </div>
          <label className="block space-y-1.5"><span className="text-sm font-semibold text-gray-700">Email</span>
            <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={cls} /></label>
          <label className="block space-y-1.5"><span className="text-sm font-semibold text-gray-700">Password</span>
            <input type="password" autoComplete="current-password" required value={code} onChange={(e) => setCode(e.target.value)} className={cls} /></label>
          {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
          <button type="submit" disabled={busy} className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#007248] text-white text-sm font-semibold disabled:opacity-60">
            <LogIn size={16} /> {busy ? 'Signing in…' : 'Sign in'}
          </button>
          <p className="text-xs text-gray-500">Accounts are given by the Agency’s GWON administrator. Forgotten your password? Use “Forgot password” on the FarmIntelytics sign-in page.</p>
        </form>
        <p className="px-8 sm:px-12 pb-6 text-xs text-gray-400">Powered by Earthintelytics</p>
      </div>
    </div>
  );
}

export function Locked({ what, onSignIn, note }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-8 flex flex-col items-center text-center gap-3">
      <span className="w-12 h-12 rounded-2xl bg-[#E8F5EE] text-[#007248] flex items-center justify-center"><Lock size={22} /></span>
      <p className="font-display text-lg font-semibold text-gray-900">Sign in to {what}</p>
      <p className="text-sm text-gray-600 max-w-md">{note || 'This part of GWON holds the Agency’s own data, so it is for signed-in staff and partners.'}</p>
      <button type="button" onClick={onSignIn} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#007248] text-white text-sm font-semibold"><LogIn size={16} /> Sign in</button>
    </div>
  );
}
