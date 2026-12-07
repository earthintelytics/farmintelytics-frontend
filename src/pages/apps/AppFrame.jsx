// The frame of every app inside FarmIntelytics (EUDR field agent; FarmBuddy has its own with voice): a slim header
// with a way back to all apps, a body that scrolls on its own (nothing runs under the tabs), and the app's own tabs.
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutGrid } from 'lucide-react';

const tab = ({ isActive }) => `flex-1 flex flex-col items-center justify-center gap-0.5 min-h-[56px] text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand-primary)] ${isActive ? 'text-[var(--brand-primary)]' : 'text-[var(--text-muted)]'}`;

export default function AppFrame({ title, subtitle, logo: Logo = null, tabs = [], children }) {
  const navigate = useNavigate();
  return (
    <div className="h-[100dvh] flex flex-col bg-[var(--bg-subtle,#F9FAFB)] text-[var(--text-main)] font-sans">
      <header className="shrink-0 flex items-center gap-2 bg-white px-2 pt-[calc(8px+env(safe-area-inset-top))] pb-2 border-b border-[var(--border-light)]">
        <button type="button" onClick={() => navigate('/apps')} aria-label="All FarmIntelytics apps"
          className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-[var(--text-main)] active:bg-[var(--bg-subtle)]">
          <LayoutGrid size={20} />
        </button>
        {Logo && <Logo size={30} />}
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-base font-semibold leading-tight truncate">{title}</h1>
          {subtitle && <p className="text-xs text-[var(--text-muted)] truncate">{subtitle}</p>}
        </div>
      </header>
      <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain">{children}</main>
      {tabs.length > 0 && (
        <nav className="shrink-0 flex border-t border-[var(--border-light)] bg-white pb-[env(safe-area-inset-bottom)]" aria-label={title}>
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={tab}><Icon size={20} aria-hidden="true" />{label}</NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
