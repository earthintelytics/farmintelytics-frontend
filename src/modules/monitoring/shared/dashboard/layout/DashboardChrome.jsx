/**
 * The dashboard frame: header (service, header tabs, notifications, account) and the sidebar of pages and tools.
 * Moved out of CropDashboardLayout.jsx unchanged: each function receives the
 * layout's state and helpers it uses as `ctx`.
 */
import { Satellite, Map as MapIcon, Activity, Droplets, ArrowLeft, LogOut, TrendingUp, LayoutDashboard, Calendar as CalendarIcon, Info, Settings2, SlidersHorizontal, CloudRain, Leaf, AlertTriangle, Columns , BarChart3 } from 'lucide-react';
import { Upload as UploadIcon, MapPin as EstateIcon } from 'lucide-react';
import { ShieldCheck as CheckIcon, Lightbulb as AdviceIcon } from 'lucide-react';
import { Table2 as RegisterIcon, Users as MembersIcon, FileText as FormsIcon, Inbox as AnswersIcon, Leaf as CarbonIcon, BadgeCheck as PassportIcon, Calculator as BalanceIcon } from 'lucide-react';
import { ClipboardCheck as ReviewIcon, Scale as LegalityIcon, LifeBuoy as HelpIcon, FileBarChart as ReportsIcon, Sparkles as AssistantIcon, ListChecks as TasksIcon, ShieldCheck as VerifyIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NotificationsButton, ServiceSwitcher, ThemeButton } from './ServiceTopBar';
import OrgLogo from '../../../../../components/OrgLogo';
import { paths } from '../../../../../routes/paths';

/** The top bar every service shares (design approved 24 Dec 2026): the organisation, a service switcher, light or dark,
 *  notifications, Account and Sign out. Reports, Assistant and Tasks are pages of the side menu (owner, 24 Dec 2026:
 *  no tabs in the middle of the top bar). */
export function renderDashboardHeader(ctx) {
  const { alerts, cropLabel, estateOptions, filterEstate, handleEstateChange, onBack, onSignOut, service, setShowNotifications, setShowUserMenu, showNotifications, tenant, tenantDisplayName } = ctx;
  const title = service ? service.title : `${cropLabel} monitoring`;
  const moduleId = (window.location.pathname.split('/')[3] || '').trim() || service?.id;
  return (
    <header className="z-[100] shrink-0 border-b border-gray-200 bg-white">
      <div className="flex min-h-[64px] flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 md:flex-nowrap md:px-6">
        <div className="flex min-w-0 items-center gap-2 md:gap-3">
          <button type="button" onClick={onBack} aria-label="All services" title="All services"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-gray-600 hover:bg-gray-100 hover:text-gray-900">
            <ArrowLeft size={18} />
          </button>
          {/* The organisation's logo once uploaded; the leaf until then. */}
          <OrgLogo tenant={tenant} version={localStorage.getItem('fi_logo_version') || ''} className="h-8 w-8 shrink-0 rounded-lg" fallback={(
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-primary-dark)]">
              <Satellite className="text-white" size={17} />
            </div>
          )} />
          <div className="hidden min-w-0 leading-tight lg:block">
            <p className="truncate text-sm font-semibold text-gray-900">{tenantDisplayName}</p>
            <p className="text-xs text-gray-600">FarmIntelytics</p>
          </div>
          <span className="hidden h-7 w-px bg-gray-200 lg:block" aria-hidden="true" />
          <ServiceSwitcher tenant={tenant} current={moduleId} title={title} />
          {estateOptions.length >= 2 && (
            <label className="flex items-center gap-2 max-md:order-last max-md:basis-full">
              <EstateIcon size={16} className="text-[var(--brand-primary)]" />
              <span className="sr-only">Estate</span>
              <select value={estateOptions.includes(filterEstate) ? filterEstate : 'All'} onChange={e => handleEstateChange(e.target.value)}
                className="min-h-[40px] min-w-0 cursor-pointer rounded-xl border border-gray-200 bg-white px-3 text-sm font-semibold text-gray-800 outline-none hover:border-gray-300 max-md:flex-1" aria-label="Estate">
                <option value="All">All estates ({estateOptions.length})</option>
                {estateOptions.map(name => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
          )}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <ThemeButton />
          <NotificationsButton alerts={alerts} showNotifications={showNotifications} setShowNotifications={setShowNotifications} setShowUserMenu={setShowUserMenu} />
          {tenant && (
            <Link to={paths.orgAccount(tenant)} state={{ from: `${window.location.pathname}${window.location.search}` }}
              className="flex min-h-[40px] items-center gap-2 rounded-lg px-3 text-sm font-semibold text-gray-700 hover:bg-gray-100 hover:text-gray-900">
              <Settings2 size={16} className="md:hidden" /><span className="max-md:sr-only">Account</span>
            </Link>
          )}
          <button type="button" onClick={onSignOut}
            className="flex min-h-[40px] items-center gap-2 rounded-lg px-3 text-sm font-semibold text-gray-700 hover:bg-gray-100 hover:text-gray-900">
            <LogOut size={16} className="md:hidden" /><span className="max-md:sr-only">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}

/** The dashboard's pages, tools and settings: one list for the sidebar (wide screens) and the bottom bar (phone). */
/** The services that never use farm data: no Farm data page, no reminder to upload it. */
export const NO_FARM_DATA = ['eudr-check', 'smallholder-eudr', 'farm-risk'];
/** The Help and FAQ pages: the EUDR services' and the carbon services' (26 Dec 2026). Always the last item. */
export const HELP_PAGES = ['eudr-help', 'carbon-help'];

export function dashboardNav(ctx) {
  const { TIMELINE_DATA, activeSidebarItem, activeTab, alerts, handleTopNavTabClick, compareTimelineIndex, isCompareMode, pageSet, pick, selectedTimelineIndex, service, setActiveDateSlot, setCompareTimelineIndex, setIsCompareMode, setShowCalendarTool, setShowTimeSliderTool, showCalendarTool, showTimeSliderTool } = ctx;
  const main = pick([
                  { id: 'analytics',           label: 'Analytics hub',       icon: <LayoutDashboard size={17} /> },
                  { id: 'intelligence-layers', label: 'Map',                 icon: <MapIcon size={17} /> },
                  { id: 'crop-health',         label: 'Crop health',         icon: <Activity size={17} /> },
                  { id: 'crop-yield',          label: 'Crop yield',          icon: <TrendingUp size={17} /> },
                  { id: 'moisture-content',    label: 'Moisture content',    icon: <Droplets size={17} /> },
                  { id: 'climate',             label: 'Climate',             icon: <CloudRain size={17} /> },
                  { id: 'land-restoration',    label: 'Land restoration',    icon: <Leaf size={17} /> },
                  { id: 'alerts',              label: 'Alerts',              icon: <AlertTriangle size={17} />, badge: alerts.filter(a => a.status === 'Active').length },
                  // Service-only page kinds: pick() keeps them only when the service lists them
                  ...(service ? [{ id: 'register', label: 'Register', icon: <RegisterIcon size={17} /> }, { id: 'check', label: 'Check', icon: <CheckIcon size={17} /> }, { id: 'advice', label: 'Advice', icon: <AdviceIcon size={17} /> },
                    { id: 'members', label: 'Members', icon: <MembersIcon size={17} /> }, { id: 'forms', label: 'Forms', icon: <FormsIcon size={17} /> }, { id: 'submissions', label: 'Answers', icon: <AnswersIcon size={17} /> },
                    { id: 'group-carbon', label: 'Group carbon', icon: <CarbonIcon size={17} /> }, { id: 'eudr-passport', label: 'EUDR passport', icon: <PassportIcon size={17} /> }, { id: 'screen', label: 'EUDR checks', icon: <PassportIcon size={17} /> },
                    // EUDR pages: they were missing here, so pick() dropped them from the menu although the service lists them.
                    { id: 'review', label: 'Plots to review', icon: <ReviewIcon size={17} /> }, { id: 'legality', label: 'Legality', icon: <LegalityIcon size={17} /> },
                    // Farm credit & risk's own page: missing here, so its menu showed an empty "Main" (24 Dec 2026).
                    { id: 'farm-risk', label: 'Farm checks', icon: <CheckIcon size={17} /> },
                    // The carbon balance (EX-ACT) of the Carbon estimator and of Group carbon (25 Dec 2026).
                    { id: 'carbon-balance', label: 'Carbon balance', icon: <BalanceIcon size={17} /> }, { id: 'group-balance', label: 'Project balance', icon: <BalanceIcon size={17} /> },
                    { id: 'eudr-help', label: 'Help and FAQ', icon: <HelpIcon size={17} /> }, { id: 'carbon-help', label: 'Help and FAQ', icon: <HelpIcon size={17} /> }] : []),
                ], pageSet?.sidebar).flatMap((item, i, all) => {
                  // Block summary sits after the last map page of the service.
                  const MAPS = ['intelligence-layers', 'crop-health', 'crop-yield', 'moisture-content', 'climate', 'land-restoration'];
                  const lastMap = all.map(x => x.id).filter(id => MAPS.includes(id)).pop();
                  // EUDR services have no Block summary (owner, 4 Dec 2026).
                  return item.id === lastMap && !all.some(x => x.id === 'eudr-help') ? [item, { id: 'block-summary', label: 'Block summary', icon: <BarChart3 size={17} /> }] : [item];});
  // The map tools only where there is a map to use them on (owner, 23 Dec 2026): an EUDR or farm-check service has
  // none, and the three buttons did nothing there.
  const MAP_PAGES = ['intelligence-layers', 'crop-health', 'crop-yield', 'moisture-content', 'climate', 'land-restoration'];
  const hasMaps = main.some((x) => MAP_PAGES.includes(x.id));
  // ...and only while a map is open: on the overview, alerts or glossary they do nothing (owner, 24 Dec 2026).
  const onMap = MAP_PAGES.includes(activeSidebarItem);
  const tools = !hasMaps || !onMap ? [] : [
                  { id: 'calendar-tool', label: 'Calendar',     icon: <CalendarIcon size={17} />, active: showCalendarTool, toggle: () => setShowCalendarTool(!showCalendarTool) },
                  { id: 'slider-tool',   label: 'Time slider',  icon: <SlidersHorizontal size={17} />, active: showTimeSliderTool, toggle: () => setShowTimeSliderTool(!showTimeSliderTool) },
                  { id: 'compare-tool',  label: 'Split comparison', icon: <Columns size={17} />, active: isCompareMode, toggle: () => {
                    const nextVal = !isCompareMode;
                    setIsCompareMode(nextVal);
                    if (nextVal) {
                      if (compareTimelineIndex === selectedTimelineIndex) {
                        setCompareTimelineIndex((selectedTimelineIndex + 1) % TIMELINE_DATA.length);
                      }
                      setActiveDateSlot('B');
                    } else {
                      setActiveDateSlot('A');
                    }
                  } }];
  // Services that work only on what is uploaded to them have no Farm data page (owner, 24 Dec 2026): the EUDR check, the
  // EUDR passport and Farm credit & risk take their plots from their own uploads, never from farm data.
  const ownUploads = NO_FARM_DATA.includes(service?.id);
  const settings = [
                  ...(ownUploads ? [] : [{ id: 'farm-data', label: 'Farm data', icon: <UploadIcon size={17} /> }]),
                  { id: 'help',      label: 'Glossary',         icon: <Info size={17} /> }];
  // Help and FAQ is always the last item of the sidebar (owner, 4 Dec 2026).
  const helpItem = main.find((x) => HELP_PAGES.includes(x.id));
  // Reports, Assistant, Tasks (and Verification where a service has it): pages of the side menu, as the service lists
  // them; they were tabs in the middle of the top bar.
  const work = pick([
    { id: 'reports',      label: 'Reports',      icon: <ReportsIcon size={17} /> },
    { id: 'verification', label: 'Verification', icon: <VerifyIcon size={17} /> },
    { id: 'ai-assistant', label: 'Assistant',    icon: <AssistantIcon size={17} /> },
    { id: 'tasks',        label: 'Tasks',        icon: <TasksIcon size={17} /> },
  ], service?.topTabs)
    // Tasks only where the client runs work itself (EUDR check, passport, farm credit, suitability); crop monitoring
    // is run by the admin, so its dashboards have no Tasks page (owner, 25 Dec 2026).
    .filter((x) => x.id !== 'tasks' || Boolean(service))
    .map((x) => ({ ...x, tab: true, onClick: () => handleTopNavTabClick?.(x.id), active: activeTab === x.id }));
  const onMonitor = !activeTab || activeTab === 'monitor';
  return {
    main: main.filter((x) => !HELP_PAGES.includes(x.id)).map((x) => ({ ...x, active: onMonitor && activeSidebarItem === x.id })),
    work, tools,
    settings: (helpItem ? [...settings, helpItem] : settings).map((x) => ({ ...x, active: onMonitor && activeSidebarItem === x.id })),
  };
}

/** A service with three main pages or fewer has no side menu (owner, 24 Dec 2026: two or three items in a sidebar
 *  wastes the page): its pages sit in one bar under the top bar, and the content takes the whole width. */
export function isCompactNav(ctx) {
  const nav = dashboardNav(ctx);
  return nav.main.length <= 3 && nav.tools.length === 0;
}

export function renderDashboardPageBar(ctx) {
  const { handleSidebarClick } = ctx;
  const nav = dashboardNav(ctx);
  const btn = (item, onClick) => (
    <button key={item.id} type="button" onClick={onClick} aria-current={item.active ? 'page' : undefined}
      className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl px-3.5 text-sm transition-colors ${item.active ? 'bg-[var(--brand-primary-dark)] font-semibold text-white' : 'font-medium text-gray-700 hover:bg-gray-100 hover:text-gray-900'}`}>
      <span className={item.active ? 'text-white' : 'text-gray-500'}>{item.icon}</span>{item.label}
      {item.badge > 0 && <span className={`rounded-md px-1.5 text-xs font-semibold ${item.active ? 'bg-white text-[var(--brand-forest)]' : 'bg-gray-100 text-gray-700'}`}>{item.badge > 99 ? '99+' : item.badge}</span>}
    </button>
  );
  return (
    <nav aria-label="Pages" className="hidden md:flex shrink-0 items-center gap-1 overflow-x-auto border-b border-gray-200 bg-white px-4 py-2 sm:px-6 lg:px-8 2xl:px-10">
      {nav.main.map((item) => btn(item, () => handleSidebarClick(item.id)))}
      {nav.main.length > 0 && nav.work.length > 0 && <span className="mx-2 h-6 w-px shrink-0 bg-gray-200" aria-hidden="true" />}
      {nav.work.map((item) => btn(item, item.onClick))}
      <span className="ml-auto" />
      {nav.settings.map((item) => btn(item, () => handleSidebarClick(item.id)))}
    </nav>
  );
}

export function renderDashboardSidebar(ctx) {
  const { activeDateSlot, activeSidebarItem, handleSidebarClick, isCompareMode, setActiveDateSlot, sidebarWidth, startSidebarResize } = ctx;
  const nav = dashboardNav(ctx);
  return (
<aside style={{ '--sidebar-w': `${sidebarWidth}px` }} className="hidden md:flex w-[var(--sidebar-w)] bg-white border-r border-gray-200 flex-col z-50 shrink-0 relative">
            {/* Draggable vertical divider */}
            <div 
              onMouseDown={startSidebarResize} 
              className="hidden md:block absolute right-[-4px] top-0 bottom-0 w-2 cursor-col-resize hover:bg-gray-200 active:bg-gray-300 transition-colors z-50"
            />
            <div className="flex-1 overflow-y-auto py-5 px-2 md:px-3 space-y-6 flex flex-col">

              {/* MAIN */}
              <div className="space-y-1">
                <div className="hidden md:block text-xs font-semibold text-gray-600 px-3 mb-2">Main</div>
                {nav.main.map(item => (
                  <button
                    key={item.id}
                    onClick={() => handleSidebarClick(item.id)}
                    title={item.label}
                    aria-current={item.active ? 'page' : undefined}
                    className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${
                      item.active
                        ? 'bg-[var(--brand-primary-dark)] font-semibold text-white'
                        : 'font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                  >
                    <span className={item.active ? 'text-white' : 'text-gray-500'}>
                      {item.icon}
                    </span>
                    <span className="hidden md:inline flex-1 text-left">{item.label}</span>
                    {item.badge > 0 && (
                      <span className="min-w-[20px] rounded-md bg-white px-1.5 py-0.5 text-center text-xs font-semibold text-[var(--brand-forest)]">
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* REPORTS, ASSISTANT, TASKS (were tabs in the top bar) */}
              {nav.work.length > 0 && <div className="space-y-1">
                <div className="hidden md:block text-xs font-semibold text-gray-600 px-3 mb-2">Work</div>
                {nav.work.map(item => (
                  <button key={item.id} type="button" onClick={item.onClick} title={item.label} aria-current={item.active ? 'page' : undefined}
                    className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${
                      item.active ? 'bg-[var(--brand-primary-dark)] font-semibold text-white' : 'font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900'}`}>
                    <span className={item.active ? 'text-white' : 'text-gray-500'}>{item.icon}</span>
                    <span className="hidden md:inline flex-1 text-left">{item.label}</span>
                  </button>
                ))}
              </div>}

              {/* TOOLS */}
              {nav.tools.length > 0 && <div className="space-y-1">
                <div className="hidden md:block text-xs font-semibold text-gray-600 px-3 mb-2">Tools</div>
                {nav.tools.map(item => (
                  <button
                    key={item.id}
                    onClick={item.toggle}
                    title={item.label}
                    className={`w-full flex items-center justify-center md:justify-between px-3 py-3 rounded-xl text-sm font-semibold transition-all ${
                      item.active
                        ? 'bg-gray-100 text-[var(--brand-primary-dark)]'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={item.active ? 'text-[var(--brand-primary-dark)]' : 'text-gray-600'}>
                        {item.icon}
                      </span>
                      <span className="hidden md:inline">{item.label}</span>
                    </div>
                    {item.active && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--brand-primary-dark)]" />
                    )}
                  </button>
                ))}

                {isCompareMode && (
                  <div className="px-3 py-2.5 bg-gray-50 rounded-xl mt-1.5 space-y-2 /50">
                    <div className="text-[11px] font-bold text-green-700 px-1">Active date slot</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => setActiveDateSlot('A')}
                        className={`py-2 px-1.5 rounded-lg text-[11px] font-semibold text-center border transition-all ${
                          activeDateSlot === 'A'
                            ? 'bg-[var(--brand-primary-dark)] text-white border-[var(--brand-primary-dark)]'
                            : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        Left
                      </button>
                      <button
                        onClick={() => setActiveDateSlot('B')}
                        className={`py-2 px-1.5 rounded-lg text-[11px] font-semibold text-center border transition-all ${
                          activeDateSlot === 'B'
                            ? 'bg-[var(--brand-primary-dark)] text-white border-[var(--brand-primary-dark)]'
                            : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        Right
                      </button>
                    </div>
                  </div>
                )}
              </div>}

              {/* SETTINGS: pinned at the foot of the menu, out of the way of the daily pages */}
              <div className="space-y-1 mt-auto pt-4 border-t border-gray-100">
                <div className="hidden md:block text-xs font-semibold text-gray-600 px-3 mb-2">Settings</div>
                {nav.settings.map(item => (
                  <button
                    key={item.id}
                    onClick={() => handleSidebarClick(item.id)}
                    title={item.label}
                    aria-current={item.active ? 'page' : undefined}
                    className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${
                      item.active
                        ? 'bg-[var(--brand-primary-dark)] font-semibold text-white'
                        : 'font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                  >
                    <span className={item.active ? 'text-white' : 'text-gray-500'}>
                      {item.icon}
                    </span>
                    <span className="hidden md:inline">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

          </aside>
  );
}
