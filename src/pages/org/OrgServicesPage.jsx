import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Empty } from '../../farmintelytics-admin/components/ui';
import { paths } from '../../routes/paths';
import { licensedServices, SERVICE_TABS } from './orgProfile';

import { fetchCropMonitoringConfig } from '../../services/organizationMonitorApi';

/** /org/<tenant>: the services this organisation was given at onboarding. */
const OrgServicesPage = ({ profile }) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState('all');
  const services = licensedServices(profile);
  const first = (profile.fullName || '').split(' ')[0];
  // Account (wallet, API keys, profile, organisation) is not a service: it is "Account" in the top bar (owner, 30 Nov 2026).
  const total = services.length;
  const tabs = SERVICE_TABS
    .map((t) => ({ ...t, count: t.id === 'all' ? total : services.filter((s) => s.group === t.id).length }))
    .filter((t) => t.id === 'all' || t.count > 0);
  // Tabs only when the services fall in two groups or more: one group's tab would repeat "All".
  const showTabs = tabs.length > 2;
  const shown = tab === 'all' ? services : services.filter((s) => s.group === tab);
  // Licensed crops with no estate blocks yet are marked, so nobody opens an empty dashboard expecting data.
  const [withBlocks, setWithBlocks] = useState(null);
  useEffect(() => {
    let live = true;
    fetchCropMonitoringConfig().then((c) => { if (live && Array.isArray(c?.services_with_blocks)) setWithBlocks(new Set(c.services_with_blocks)); }).catch(() => {});
    return () => { live = false; };
  }, []);
  const noBlocks = (s) => s.group === 'crops' && withBlocks && !withBlocks.has(s.id);

  const open = (id) => {
    const s = services.find((x) => x.id === id);
    if (s?.href) { navigate(s.href); return; }       // a managed platform opens at its own address
    navigate(paths.service(id, profile.tenant));
  };

  return (
    <>
      {/* The welcome (owner, 23 Dec 2026): no outlined box and no filler figures ("Crops 0", today's date), a soft
          green band whose lower edge curves, as on the public pages. */}
      <section className="relative overflow-hidden rounded-lg bg-[#F5FAF3] px-6 pb-14 pt-8 sm:px-10">
        <p className="text-sm font-medium text-green-800">{profile.name}</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">{first ? `Welcome, ${first}` : 'Your services'}</h1>
        <p className="mt-2 text-sm text-gray-600">{total === 1 ? 'Your service is below.' : `Your ${total} services are below.`} Open one to see your farms, results and reports.</p>
        <svg aria-hidden="true" viewBox="0 0 1200 60" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-8 w-full text-white">
          <path d="M0 60 L0 38 C 260 0 520 0 760 26 C 930 44 1080 48 1200 30 L1200 60 Z" fill="currentColor" />
        </svg>
      </section>

      {showTabs && (
        <div role="tablist" className="flex flex-wrap gap-x-1 border-b border-gray-200">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} type="button" onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 -mb-px border-b-2 text-sm font-semibold ${tab === t.id ? 'border-[var(--brand-primary)] text-[var(--brand-primary-dark)]' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>
              {t.label} <span className="font-normal text-gray-400">{t.count}</span>
            </button>
          ))}
        </div>
      )}

      {total === 0 ? (
        <Empty>No services are set up for {profile.name} yet. FarmIntelytics adds them during onboarding; contact your FarmIntelytics team.</Empty>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {shown.map((s) => (
            <button key={s.id} type="button" onClick={() => open(s.id)}
              className="group w-full text-left flex flex-col items-stretch bg-gray-50 hover:bg-gray-100 rounded-lg overflow-hidden transition-colors">
              <div className="w-full h-40 bg-gray-100 overflow-hidden">
                {s.photo && <img src={s.photo} alt="" loading="lazy" className="block w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />}
              </div>
              <div className="flex-1 flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-gray-900">{s.title}</h3>
                  {noBlocks(s) && <span className="shrink-0 rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">No blocks yet</span>}
                </div>
                <p className="mt-1.5 text-sm text-gray-500 leading-relaxed flex-1">{noBlocks(s) ? 'Licensed, but no estate has blocks for this crop yet. Results appear once its boundaries are uploaded.' : s.text}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-green-700">
                  Open <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </>
  );
};

export default OrgServicesPage;
