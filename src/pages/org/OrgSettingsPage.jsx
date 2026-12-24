import { useSearchParams } from 'react-router-dom';
import { Building2, ShieldCheck, Smartphone, UserRound, Users } from 'lucide-react';
import { licensedServices } from './orgProfile';
import OrganisationCard from './settings/OrganisationCard';
import TeamCard from './settings/TeamCard';
import PasswordCard from './settings/PasswordCard';
import RolesCard from './settings/RolesCard';
import AppCard from './settings/AppCard';
import OrgDeveloperPage, { ACCOUNT_SUBPAGES } from './OrgDeveloperPage';

/**
 * /org/<tenant>/account: everything about the account in one place, opened from "Account" in the top bar. It is not
 * a service. One side menu, in groups: Wallet (what checks cost and the statement), API (keys, callback, getting
 * started; only for API customers), You (profile and password) and Organisation (details, team, roles).
 * Each section has its own address (?section=<id>). `admin` sections are not offered to analysts or viewers, and the
 * server refuses them too (/team). The old /settings and /developer addresses open here.
 */
const WALLET = ['overview', 'transactions'];
// The callback is on the API keys page; the first request is on the API side (/developers), not here (owner, 24 Dec 2026).
const API = ['keys', 'traces'];
const sub = (id, label) => ({ ...ACCOUNT_SUBPAGES.find((s) => s.id === id), ...(label ? { label } : {}) });

const OrgAccountPage = ({ profile, onProfile }) => {
  const [params, setParams] = useSearchParams();
  const services = licensedServices(profile);
  const isAdmin = profile.role === 'admin';
  // The wallet pays for the EUDR check, the EUDR passport and the API; keys and the API guide only for API customers.
  const hasApi = (profile.modules || []).some((m) => String(m).endsWith('-api'));
  const hasWallet = hasApi || services.some((s) => s.id === 'eudr-check' || s.id === 'smallholder-eudr');

  const groups = [
    hasWallet && { label: 'Wallet', items: [sub('overview', 'Balance and prices'), sub('transactions')] },
    hasApi && { label: 'API', items: API.map((id) => sub(id)) },
    { label: 'You', items: [{ id: 'profile', label: 'Profile and password', icon: UserRound }] },
    { label: 'Organisation', items: [
      { id: 'organisation', label: 'Organisation', icon: Building2 },
      isAdmin && { id: 'team', label: 'Team', icon: Users },
      { id: 'roles', label: 'Roles and access', icon: ShieldCheck },
      { id: 'app', label: 'FarmIntelytics app', icon: Smartphone },
    ].filter(Boolean) },
  ].filter(Boolean);
  const all = groups.flatMap((g) => g.items);
  // Old links: ?section=account was the profile.
  const OLD = { account: 'profile', callback: 'keys', start: 'keys' };
  const asked = OLD[params.get('section')] || params.get('section');
  const current = all.find((s) => s.id === asked) || all[0];
  const open = (id) => setParams(id === all[0].id ? {} : { section: id }, { replace: true });
  const money = WALLET.includes(current.id) || API.includes(current.id);

  return (
    <>
      <div>
        <h1 className="font-display text-3xl font-semibold text-gray-900 tracking-tight">Account</h1>
        <p className="text-sm text-gray-600 mt-2">
          {[hasWallet && 'Your wallet', hasApi && 'API keys', 'your profile', 'your organisation', isAdmin && 'who can sign in'].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase())}.
        </p>
      </div>
      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
        <nav aria-label="Account" className="w-full lg:w-60 shrink-0 lg:sticky lg:top-24">
          <div className="flex lg:flex-col gap-1 lg:gap-5 overflow-x-auto">
            {groups.map((g) => (
              <div key={g.label} className="flex lg:flex-col gap-1 shrink-0">
                <p className="hidden lg:block px-3 pb-1 text-xs font-semibold text-gray-600">{g.label}</p>
                {g.items.map(({ id, label, icon: Icon }) => (
                  <button key={id} type="button" onClick={() => open(id)} aria-current={current.id === id ? 'page' : undefined}
                    className={`shrink-0 w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold text-left whitespace-nowrap ${current.id === id ? 'bg-[var(--brand-primary-dark)] text-white' : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'}`}>
                    <Icon size={16} />{label}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </nav>
        <div className="flex-1 min-w-0 w-full max-w-4xl space-y-8">
          {money && <OrgDeveloperPage profile={profile} section={current.id} onSection={open} />}
          {current.id === 'profile' && <PasswordCard profile={profile} services={services} />}
          {current.id === 'organisation' && <OrganisationCard profile={profile} services={services} canEdit={isAdmin} onLogo={(logoVersion) => onProfile({ ...profile, logoVersion })} />}
          {current.id === 'team' && isAdmin && <TeamCard profile={profile} services={services} canEdit />}
          {current.id === 'roles' && <RolesCard profile={profile} isAdmin={isAdmin} />}
          {current.id === 'app' && <AppCard profile={profile} canEdit={isAdmin} />}
        </div>
      </div>
    </>
  );
};

export default OrgAccountPage;
