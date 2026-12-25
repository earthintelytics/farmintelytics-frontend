import { NavLink } from 'react-router-dom';
import { Building2, LayoutGrid, LogOut, UserRound } from 'lucide-react';
import OrgLogo from '../../components/OrgLogo';
import { paths } from '../../routes/paths';
import { ThemeButton } from '../../modules/monitoring/shared/dashboard/layout/ServiceTopBar';

/**
 * Frame of the organisation pages (/org/<tenant> and /org/<tenant>/account): the organisation's logo and name, then
 * Services, Account and Sign out. Account holds the wallet, API keys, profile and organisation (it is not a service).
 */
const OrgShell = ({ profile, onSignOut, children }) => {
  // The page open: deep green, underlined like the services' tabs (owner, 24 Dec 2026: no faint green).
  const link = ({ isActive }) => `inline-flex min-h-[40px] items-center gap-2 border-b-2 px-3 text-sm font-semibold ${isActive ? 'border-[var(--brand-primary-dark)] text-[var(--brand-forest)]' : 'border-transparent text-gray-600 hover:text-gray-900'}`;
  return (
    <div className="min-h-screen bg-white">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="w-full px-4 sm:px-6 lg:px-8 2xl:px-10 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <OrgLogo tenant={profile.tenant} version={profile.logoVersion} className="w-10 h-10 rounded-xl shrink-0" fallback={(
              <div className="w-10 h-10 rounded-xl border border-gray-200 bg-white flex items-center justify-center shrink-0">
                <Building2 size={20} className="text-gray-500" />
              </div>
            )} />
            <div className="min-w-0">
              <p className="font-display text-base font-semibold text-gray-900 truncate">{profile.name}</p>
              <p className="text-xs text-gray-500 truncate">FarmIntelytics</p>
            </div>
          </div>
          <nav className="flex items-center gap-1">
            <NavLink end to={paths.orgHub(profile.tenant)} className={link}><LayoutGrid size={16} /><span className="hidden sm:inline">Services</span></NavLink>
            <NavLink to={paths.orgAccount(profile.tenant)} className={link}><UserRound size={16} /><span className="hidden sm:inline">Account</span></NavLink>
            <ThemeButton />
            <button type="button" onClick={onSignOut} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-gray-600 hover:text-gray-900 hover:bg-gray-100">
              <LogOut size={16} /><span className="hidden sm:inline">Sign out</span>
            </button>
          </nav>
        </div>
      </header>
      <main className="w-full px-4 sm:px-6 lg:px-8 2xl:px-10 py-8 space-y-8">{children}</main>
    </div>
  );
};

export default OrgShell;
