import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { changePassword } from '../services/authApi';
import { clearTenantSession } from '../services/session';

const FLAG = 'fi_must_change_password';
const inputCls = 'w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-[var(--brand-primary)] outline-none';

/**
 * First sign-in with a password someone else gave (onboarding, an admin, a team admin): the person chooses their own
 * before any page opens. The sign-in answer says so (must_change_password); the server clears it once they change it.
 */
export default function FirstPasswordGate({ children }) {
  const [must, setMust] = useState(() => {
    try { return localStorage.getItem(FLAG) === '1'; } catch { return false; }
  });
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!must) return children;

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (f.next.length < 8) { setErr('Choose a password of at least 8 characters.'); return; }
    if (f.next !== f.confirm) { setErr('The two new passwords are not the same.'); return; }
    setBusy(true);
    try {
      await changePassword({ current_password: f.current, new_password: f.next });
      try { localStorage.removeItem(FLAG); } catch { /* storage blocked */ }
      setMust(false);
    } catch (x) {
      setErr(x.message || 'The password could not be changed. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const signOut = () => {
    const tenant = localStorage.getItem('fi_tenant');
    clearTenantSession();
    window.location.href = tenant ? `/org/${encodeURIComponent(tenant)}/login` : '/login';
  };

  return (
    <div className="min-h-screen bg-[#F5FAF3] flex items-center justify-center px-4 py-10">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 space-y-5">
        <div>
          <KeyRound size={22} className="text-[var(--brand-primary)]" />
          <h1 className="mt-3 font-display text-2xl font-semibold text-gray-900">Choose your own password</h1>
          <p className="mt-2 text-sm text-gray-600 leading-relaxed">
            You signed in with a password you were given. Choose your own now; only you will know it.
          </p>
        </div>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-gray-700">The password you were given</span>
          <input type="password" autoComplete="current-password" className={inputCls} value={f.current} onChange={set('current')} required />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-gray-700">New password</span>
          <input type="password" autoComplete="new-password" className={inputCls} value={f.next} onChange={set('next')} required minLength={8} />
          <span className="block text-xs text-gray-500">At least 8 characters.</span>
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-gray-700">New password again</span>
          <input type="password" autoComplete="new-password" className={inputCls} value={f.confirm} onChange={set('confirm')} required minLength={8} />
        </label>
        {err && <p className="text-sm text-red-700">{err}</p>}
        <button type="submit" disabled={busy}
          className="w-full inline-flex items-center justify-center px-5 py-3 rounded-xl text-sm font-semibold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)] disabled:opacity-60">
          {busy ? 'Saving…' : 'Save and continue'}
        </button>
        <button type="button" onClick={signOut} className="w-full text-sm font-semibold text-gray-600 hover:text-gray-900">Sign out</button>
      </form>
    </div>
  );
}
