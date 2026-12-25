/**
 * The parts of the top bar every service shares (DashboardChrome.jsx): the service switcher and the notifications
 * button. Design approved by the owner on 24 Dec 2026.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Bell, Check, ChevronDown, LogOut, Moon, Settings2, Sun } from 'lucide-react';
import useFiTheme from '../../../../../hooks/useFiTheme';
import { markNotesRead, openNote, readNotes } from '../../../../../services/appNotes';
import { canonicalModuleId, resolveModule } from '../../../../registry';
import { paths } from '../../../../../routes/paths';
import { ORG_SERVICES, SERVICE_TABS } from '../../../../../pages/org/orgProfile';

/** The organisation's services (licensed at onboarding, stored at sign-in), by name: the service switcher's list. A
 *  Smallholder licence lists its licensed services directly, so a switch never passes through the hub's cards. */
function orgServices(currentId) {
  let allowed;
  try { allowed = JSON.parse(localStorage.getItem('fi_allowed_modules') || '[]') || []; } catch { allowed = []; }
  const ids = [];
  for (const raw of allowed.map(canonicalModuleId)) {
    const mod = resolveModule(raw);
    if (!mod || mod.teamOnly) continue;
    // The Smallholder hub is only cards: its services are listed by themselves, each licensed on its own, as the hub shows them.
    if (mod.kind !== 'smallholder') ids.push(mod.id);
  }
  if (currentId && !ids.includes(currentId)) ids.unshift(currentId);
  return [...new Set(ids)].map((id) => ({ id, name: resolveModule(id)?.name || id }));
}

/** The service's name, opening the list of the organisation's other services (the same top bar in every service). */
export function ServiceSwitcher({ tenant, current, title }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  // Only the services of the same group as on the home page (owner, 24 Dec 2026: the whole list made no sense);
  // a group of one shows the name alone, and the back arrow goes home for anything else.
  const groupOf = (id) => ORG_SERVICES.find((s) => s.id === id)?.group || (/^(smallholder|group-|carbon-groups)/.test(id || '') ? 'advisory' : '');
  const group = groupOf(current);
  const services = orgServices(current).filter((s) => !group || groupOf(s.id) === group);
  const groupName = SERVICE_TABS.find((t) => t.id === group)?.label || 'Your services';
  if (services.length <= 1) return <p className="min-w-0 max-w-[18rem] truncate text-sm font-semibold text-gray-900">{title}</p>;
  return (
    <div className="relative min-w-0" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
        className="flex min-h-[40px] max-w-[16rem] items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 text-sm font-semibold text-gray-900 hover:bg-gray-50">
        <span className="truncate">{title}</span>
        <ChevronDown size={16} className="shrink-0 text-gray-500" />
      </button>
      {open && (
        <div role="menu" className="absolute left-0 top-full z-[500] mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg">
          <p className="px-3 pb-1 pt-2 text-xs font-semibold text-gray-600">{groupName}</p>
          {services.map((s) => (
            <Link key={s.id} role="menuitem" to={`${paths.orgHub(tenant)}/${s.id}`} onClick={() => setOpen(false)}
              aria-current={s.id === current ? 'page' : undefined}
              className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm ${s.id === current ? 'font-semibold text-[var(--brand-primary-dark)]' : 'text-gray-700 hover:bg-gray-50'}`}>
              {s.name}{s.id === current && <Check size={15} className="text-[var(--brand-primary-dark)]" />}
            </Link>
          ))}
          <div className="my-1 border-t border-gray-100" />
          <Link role="menuitem" to={paths.orgHub(tenant)} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-[var(--brand-primary-dark)] hover:bg-gray-50">All services</Link>
        </div>
      )}
    </div>
  );
}

/** The notifications button and its list (the alerts of the service). */
export function NotificationsButton({ alerts, showNotifications, setShowNotifications, setShowUserMenu }) {
  const active = alerts.filter(a => a.status === 'Active');
  // The app's own notices (an advisor answer ready, owner 25 Dec 2026) beside the farm alerts, with a count.
  const [notes, setNotes] = useState(readNotes);
  useEffect(() => { const on = () => setNotes(readNotes()); window.addEventListener('fi-notes', on); return () => window.removeEventListener('fi-notes', on); }, []);
  useEffect(() => { if (showNotifications) markNotesRead(); }, [showNotifications]);
  const unread = notes.filter((n) => !n.read).length;
  const count = unread + active.length;
  return (
    <div className="md:relative">
      <button type="button" aria-label={`Notifications${active.length ? `: ${active.length} active` : ''}`}
        onClick={() => { setShowNotifications(n => !n); setShowUserMenu(false); }}
        className={`relative flex h-10 w-10 items-center justify-center rounded-lg ${showNotifications ? 'bg-gray-100 text-gray-900' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}`}>
        <Bell size={18} />
        {count > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-md bg-[var(--status-critical)] px-1 text-center text-[11px] font-semibold leading-[18px] text-white">{count > 9 ? '9+' : count}</span>}
      </button>
      {showNotifications && (
        <div className="absolute right-0 top-full z-[1200] mt-2 w-80 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg max-md:fixed max-md:inset-x-3 max-md:top-16 max-md:w-auto">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <p className="text-sm font-semibold text-gray-900">Notifications</p>
            <span className="text-xs font-semibold text-gray-600">{active.length ? `${active.length} active` : ''}</span>
          </div>
          <div className="max-h-72 divide-y divide-gray-100 overflow-y-auto">
            {notes.slice(0, 6).map((n) => (
              <button key={n.id} type="button" onClick={() => { setShowNotifications(false); openNote(n); }} className="block w-full px-4 py-3 text-left hover:bg-gray-50">
                <p className="text-sm font-semibold text-gray-900">{n.title}</p>
                {n.text && <p className="mt-0.5 line-clamp-2 text-sm text-gray-700">{n.text}</p>}
                <p className="mt-0.5 text-xs text-gray-600">{new Date(n.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
              </button>
            ))}
            {alerts.slice(0, 6).map(a => (
              <div key={a.id} className="px-4 py-3">
                <p className="text-sm font-semibold text-gray-900">{a.category}: {a.plot}</p>
                <p className="mt-0.5 text-sm text-gray-700">{a.desc}</p>
                <p className="mt-0.5 text-xs text-gray-600">{a.date} {a.time}</p>
              </div>
            ))}
            {alerts.length === 0 && notes.length === 0 && (
              <div className="px-4 py-6 text-center">
                <p className="text-sm font-semibold text-gray-800">No notifications</p>
                <p className="mt-1 text-sm text-gray-600">Alerts about your farms appear here.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * The same top bar for a service that has its own page instead of the dashboard (the Smallholder hub, the Farm advisor):
 * back to all services, the organisation, the service switcher, the service's own tabs, Account and Sign out.
 * tabs: [{ id, label }] (none: no tabs).
 */
/** Light or dark for the whole service, kept in this browser. */
export function ThemeButton() {
  const [theme, toggle] = useFiTheme();
  const dark = theme === 'dark';
  return (
    <button type="button" onClick={toggle} aria-pressed={dark} aria-label={dark ? 'Light mode' : 'Dark mode'} title={dark ? 'Light mode' : 'Dark mode'}
      className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900">
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export function ServiceBar({ title, moduleId, tabs = [], activeTab, onTab, onBack, onSignOut }) {
  const tenant = localStorage.getItem('fi_tenant') || '';
  const orgName = localStorage.getItem('fi_display_name') || tenant;
  return (
    <header className="z-[100] shrink-0 border-b border-gray-200 bg-white">
      <div className="flex min-h-[64px] flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 md:flex-nowrap md:px-6">
        <div className="flex min-w-0 items-center gap-2 md:gap-3">
          {onBack && (
            <button type="button" onClick={onBack} aria-label="All services" title="All services"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900"><ArrowLeft size={18} /></button>
          )}
          <div className="hidden min-w-0 leading-tight lg:block">
            <p className="truncate text-sm font-semibold text-gray-900">{orgName}</p>
            <p className="text-xs text-gray-600">FarmIntelytics</p>
          </div>
          <span className="hidden h-7 w-px bg-gray-200 lg:block" aria-hidden="true" />
          {tenant ? <ServiceSwitcher tenant={tenant} current={moduleId} title={title} /> : <p className="text-sm font-semibold text-gray-900">{title}</p>}
        </div>
        {tabs.length > 0 && (
          <nav aria-label="Views" className="hidden items-center gap-1 overflow-x-auto sm:flex md:ml-4">
            {tabs.map((t) => (
              <button key={t.id} type="button" onClick={() => onTab?.(t.id)} aria-current={activeTab === t.id ? 'page' : undefined}
                className={`min-h-[40px] shrink-0 border-b-2 px-3 text-sm font-semibold ${activeTab === t.id ? 'border-[var(--brand-primary-dark)] text-[var(--brand-forest)]' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>
                {t.label}
              </button>
            ))}
          </nav>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <ThemeButton />
          {tenant && (
            <Link to={paths.orgAccount(tenant)} className="flex min-h-[40px] items-center gap-2 rounded-lg px-3 text-sm font-semibold text-gray-700 hover:bg-gray-100 hover:text-gray-900">
              <Settings2 size={16} className="md:hidden" /><span className="max-md:sr-only">Account</span>
            </Link>
          )}
          {onSignOut && (
            <button type="button" onClick={onSignOut} className="flex min-h-[40px] items-center gap-2 rounded-lg px-3 text-sm font-semibold text-gray-700 hover:bg-gray-100 hover:text-gray-900">
              <LogOut size={16} className="md:hidden" /><span className="max-md:sr-only">Sign out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
