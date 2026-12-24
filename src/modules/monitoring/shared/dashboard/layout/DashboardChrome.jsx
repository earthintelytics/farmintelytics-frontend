/**
 * The dashboard frame: header (service, header tabs, notifications, account) and the sidebar of pages and tools.
 * Moved out of CropDashboardLayout.jsx unchanged: each function receives the
 * layout's state and helpers it uses as `ctx`.
 */
import { Satellite, Map as MapIcon, Activity, Droplets, ArrowLeft, LogOut, TrendingUp, LayoutDashboard, Calendar as CalendarIcon, Shield, Bell, Info, FileText, Settings2, SlidersHorizontal, CloudRain, Leaf, Sparkles, AlertTriangle, Columns , BarChart3, Clock } from 'lucide-react';
import { Upload as UploadIcon, MapPin as EstateIcon } from 'lucide-react';
import { ShieldCheck as CheckIcon, Lightbulb as AdviceIcon } from 'lucide-react';
import { Table2 as RegisterIcon, Users as MembersIcon, FileText as FormsIcon, Inbox as AnswersIcon, Leaf as CarbonIcon, BadgeCheck as PassportIcon } from 'lucide-react';
import { ClipboardCheck as ReviewIcon, Scale as LegalityIcon, LifeBuoy as HelpIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import OrgLogo from '../../../../../components/OrgLogo';
import { paths } from '../../../../../routes/paths';

export function renderDashboardHeader(ctx) {
  const { activeTab, alerts, cropLabel, estateOptions, filterEstate, handleEstateChange, handleTopNavTabClick, onBack, onSignOut, pick, profileEmail, profileInitials, profileName, profileRole, service, setShowNotifications, setShowUserMenu, showNotifications, showUserMenu, tenant, tenantDisplayName, userMenuRef } = ctx;
  return (
<header className="min-h-[64px] md:h-[72px] bg-white border-b border-gray-100 flex flex-wrap md:flex-nowrap items-center justify-between gap-2 px-3 py-2 md:py-0 md:px-8 z-[100] shadow-sm shrink-0">

        {/* Brand */}
        <div className="flex items-center gap-2 md:gap-6 min-w-0">
          <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-xl transition-all border border-gray-200 text-gray-500 hover:text-gray-800">
            <ArrowLeft size={17} />
          </button>
          <div className="flex items-center gap-3.5">
            {/* The organisation's logo once uploaded; the default icon until then. */}
            <OrgLogo tenant={tenant} version={localStorage.getItem('fi_logo_version') || ''} className="w-9 h-9 md:w-11 md:h-11 rounded-xl" fallback={(
              <div className="w-9 h-9 md:w-11 md:h-11 rounded-xl flex items-center justify-center bg-green-700">
                <Satellite className="text-white" size={21} />
              </div>
            )} />
            <div className="hidden sm:block min-w-0">
              <h1 className="text-base font-bold tracking-tight text-gray-900 leading-none flex items-center gap-1.5">
                {service ? service.title : `${cropLabel} monitoring`}
              </h1>
              <p className="text-xs font-medium mt-1 leading-none text-gray-500">
                {tenantDisplayName}
              </p>
            </div>
          </div>
          {estateOptions.length >= 2 && (
            <label className="flex max-md:order-last max-md:basis-full items-center gap-2 md:pl-4 md:ml-1 md:border-l border-gray-200">
              <EstateIcon size={16} className="text-green-600" />
              <span className="sr-only">Estate</span>
              <select
                value={estateOptions.includes(filterEstate) ? filterEstate : 'All'}
                onChange={e => handleEstateChange(e.target.value)}
                className="max-md:flex-1 min-w-0 px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-800 hover:border-gray-300 outline-none cursor-pointer"
                aria-label="Estate"
              >
                <option value="All">All estates ({estateOptions.length})</option>
                {estateOptions.map(name => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
          )}
        </div>

        {/* ── TOP TABS ── */}
        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl overflow-x-auto max-w-full shrink-0">
          {pick([
            { id: 'monitor',      label: 'Monitor',      icon: <Activity size={15} /> },
            { id: 'reports',      label: 'Reports',      icon: <FileText size={15} /> },
            { id: 'verification', label: 'Verification', icon: <Shield size={15} /> },
            { id: 'ai-assistant', label: 'Assistant', icon: <Sparkles size={15} /> },
            { id: 'tasks',        label: 'Tasks',        icon: <Clock size={15} /> }
          ], service?.topTabs).map(tab => (
            <button
              key={tab.id}
              onClick={() => handleTopNavTabClick(tab.id)}
              title={tab.label}
              className={`flex items-center gap-2 px-3 md:px-5 py-2.5 rounded-lg text-sm font-semibold transition-all shrink-0 ${
                activeTab === tab.id
                  ? 'bg-white text-green-600 shadow-sm'
                  : 'text-gray-500 hover:text-gray-800 hover:bg-white/50'
              }`}
            >
              {tab.icon}
              <span className="hidden md:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* User area */}
        <div className="flex items-center gap-2 md:gap-4 shrink-0">
          <div className="md:relative">
            <button 
              onClick={() => { setShowNotifications(n => !n); setShowUserMenu(false); }}
              className={`p-2.5 rounded-xl transition-all relative ${showNotifications ? 'bg-green-50 text-green-700' : 'bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-800'}`}
            >
              <Bell size={17} />
              {alerts.filter(a => a.status === 'Active').length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full border-2 border-white" style={{ backgroundColor: '#EF4444' }}></span>
              )}
            </button>
            {showNotifications && (
              <div className="absolute right-0 top-full mt-2 w-80 max-md:fixed max-md:inset-x-3 max-md:top-16 max-md:w-auto bg-white border border-gray-200 rounded-2xl shadow-xl z-[500] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-gray-100 flex justify-between items-center bg-white">
                  <div className="text-xs font-bold text-gray-700">Live alerts feed</div>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${'bg-green-50 text-green-700'}`}>
                    {alerts.filter(a => a.status === 'Active').length} Active
                  </span>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-gray-100">
                  {/* Real alerts from the backend feed — no canned notifications */}
                  {alerts.slice(0, 6).map(a => (
                    <div key={a.id} className="p-3 hover:bg-gray-50 transition-colors flex gap-2.5">
                      <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${a.severity === 'Critical' ? 'bg-status-critical' : a.severity === 'Warning' ? 'bg-status-warning' : 'bg-status-good'}`} />
                      <div>
                        <div className="text-[11px] font-bold text-gray-900">{a.category} — {a.plot}</div>
                        <div className="text-[11px] text-gray-600 mt-0.5">{a.desc}</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">{a.date} {a.time}</div>
                      </div>
                    </div>
                  ))}
                  {alerts.length === 0 && (
                    <div className="p-5 text-center">
                      <div className="text-[11px] font-bold text-gray-500">No active alerts</div>
                      <div className="text-[11px] text-gray-600 mt-0.5">Alerts from the monitoring pipeline appear here.</div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="hidden md:block w-px h-8 bg-gray-200"></div>
          {/* Clickable user avatar with sign-out dropdown */}
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => { setShowUserMenu(s => !s); setShowNotifications(false); }}
              className="flex items-center gap-3 hover:opacity-80 transition-all"
            >
              <div className="hidden md:block text-right">
                <div className="text-sm font-bold text-gray-900 leading-none">{profileName}</div>
                <div className="text-xs font-medium mt-1 text-gray-500">{profileRole}</div>
              </div>
              <div className="w-9 h-9 md:w-11 md:h-11 rounded-xl flex items-center justify-center font-semibold text-sm text-green-800 bg-green-50">
                {profileInitials}
              </div>
            </button>
            {showUserMenu && (
              <div className="absolute right-0 top-full mt-2.5 w-64 max-w-[calc(100vw-1.5rem)] bg-white border border-gray-200 rounded-2xl shadow-xl z-[500] overflow-hidden">
                <div className="p-4 bg-white flex flex-col items-center text-center border-b border-gray-100">
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center font-semibold text-white text-lg mb-2.5 bg-green-700">
                    {profileInitials}
                  </div>
                  <div className="text-sm font-semibold text-gray-950">{profileName}</div>
                  <div className="text-[11px] font-semibold text-gray-600 mt-0.5">{profileEmail}</div>
                  <span className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md mt-2 bg-green-50 text-green-800`}>
                    {profileRole}
                  </span>
                </div>
                <div className="p-1.5 space-y-0.5">
                  {tenant && (
                    <Link
                      to={paths.orgAccount(tenant)}
                      state={{ from: `${window.location.pathname}${window.location.search}` }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 rounded-xl"
                    >
                      <Settings2 size={15} className="text-gray-500" />
                      Account
                    </Link>
                  )}
                  <button
                    onClick={() => { setShowUserMenu(false); onSignOut(); }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 rounded-xl"
                  >
                    <LogOut size={15} className="text-gray-500" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
  );
}

/** The dashboard's pages, tools and settings: one list for the sidebar (wide screens) and the bottom bar (phone). */
/** The services that never use farm data: no Farm data page, no reminder to upload it. */
export const NO_FARM_DATA = ['eudr-check', 'smallholder-eudr', 'farm-risk'];

export function dashboardNav(ctx) {
  const { TIMELINE_DATA, alerts, compareTimelineIndex, isCompareMode, pageSet, pick, selectedTimelineIndex, service, setActiveDateSlot, setCompareTimelineIndex, setIsCompareMode, setShowCalendarTool, setShowTimeSliderTool, showCalendarTool, showTimeSliderTool } = ctx;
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
                    { id: 'eudr-help', label: 'Help and FAQ', icon: <HelpIcon size={17} /> }] : []),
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
  const tools = !hasMaps ? [] : [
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
  const helpItem = main.find((x) => x.id === 'eudr-help');
  return { main: main.filter((x) => x.id !== 'eudr-help'), tools, settings: helpItem ? [...settings, helpItem] : settings };
}

export function renderDashboardSidebar(ctx) {
  const { activeDateSlot, activeSidebarItem, handleSidebarClick, isCompareMode, setActiveDateSlot, sidebarWidth, startSidebarResize } = ctx;
  const nav = dashboardNav(ctx);
  return (
<aside style={{ '--sidebar-w': `${sidebarWidth}px` }} className="hidden md:flex w-[var(--sidebar-w)] bg-white border-r border-gray-100 flex-col z-50 shadow-sm shrink-0 relative">
            {/* Draggable vertical divider */}
            <div 
              onMouseDown={startSidebarResize} 
              className="hidden md:block absolute right-[-4px] top-0 bottom-0 w-2 cursor-col-resize hover:bg-green-500/50 active:bg-green-500 transition-colors z-50"
            />
            <div className="flex-1 overflow-y-auto py-6 px-2 md:px-4 space-y-8">

              {/* MAIN */}
              <div className="space-y-1">
                <div className="hidden md:block text-[11px] font-bold text-gray-600 px-3 mb-3">Main</div>
                {nav.main.map(item => (
                  <button
                    key={item.id}
                    onClick={() => handleSidebarClick(item.id)}
                    title={item.label}
                    className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-3 rounded-xl text-sm font-semibold transition-all ${
                      activeSidebarItem === item.id
                        ? 'text-white shadow-sm'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                    style={{ backgroundColor: activeSidebarItem === item.id ? ('#3F8432') : undefined }}
                  >
                    <span className={activeSidebarItem === item.id ? 'text-white' : 'text-gray-600'}>
                      {item.icon}
                    </span>
                    <span className="hidden md:inline flex-1 text-left">{item.label}</span>
                    {item.badge > 0 && (
                      <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-md min-w-[18px] text-center ${activeSidebarItem === item.id ? 'bg-white/25 text-white' : 'bg-green-100 text-green-700'}`}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* TOOLS */}
              {nav.tools.length > 0 && <div className="space-y-1">
                <div className="hidden md:block text-[11px] font-bold text-gray-600 px-3 mb-3">Tools</div>
                {nav.tools.map(item => (
                  <button
                    key={item.id}
                    onClick={item.toggle}
                    title={item.label}
                    className={`w-full flex items-center justify-center md:justify-between px-3 py-3 rounded-xl text-sm font-semibold transition-all ${
                      item.active
                        ? 'bg-green-50 text-green-700'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={item.active ? 'text-green-600' : 'text-gray-600'}>
                        {item.icon}
                      </span>
                      <span className="hidden md:inline">{item.label}</span>
                    </div>
                    {item.active && (
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                    )}
                  </button>
                ))}

                {isCompareMode && (
                  <div className="px-3 py-2.5 bg-green-50/40 rounded-xl mt-1.5 space-y-2 /50">
                    <div className="text-[11px] font-bold text-green-700 px-1">Active date slot</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => setActiveDateSlot('A')}
                        className={`py-2 px-1.5 rounded-lg text-[11px] font-semibold text-center border transition-all ${
                          activeDateSlot === 'A'
                            ? 'bg-green-600 text-white border-green-600 shadow-sm'
                            : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        Left
                      </button>
                      <button
                        onClick={() => setActiveDateSlot('B')}
                        className={`py-2 px-1.5 rounded-lg text-[11px] font-semibold text-center border transition-all ${
                          activeDateSlot === 'B'
                            ? 'bg-green-600 text-white border-green-600 shadow-sm'
                            : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        Right
                      </button>
                    </div>
                  </div>
                )}
              </div>}

              {/* SETTINGS */}
              <div className="space-y-1">
                <div className="hidden md:block text-[11px] font-bold text-gray-600 px-3 mb-3">Settings</div>
                {nav.settings.map(item => (
                  <button
                    key={item.id}
                    onClick={() => handleSidebarClick(item.id)}
                    title={item.label}
                    className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-3 rounded-xl text-sm font-semibold transition-all ${
                      activeSidebarItem === item.id
                        ? 'text-white shadow-sm'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                    style={{ backgroundColor: activeSidebarItem === item.id ? ('#3F8432') : undefined }}
                  >
                    <span className={activeSidebarItem === item.id ? 'text-white' : 'text-gray-600'}>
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
