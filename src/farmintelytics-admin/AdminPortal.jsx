import { useState, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import {
  Building2,
  Key,
  Activity,
  PlayCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
  Clock,
  Database,
  Rocket,
  SlidersHorizontal,
  Sparkles,
  ShieldCheck,
  LifeBuoy,
  Radio,
  Mail,
  Shield,
  FileText,
  BookOpen,
  Code2,
  Globe2,
  FileCheck,
} from 'lucide-react';

import { ThemeButton } from '../modules/monitoring/shared/dashboard/layout/ServiceTopBar';
import Onboarding from './pages/Onboarding';
import CropThresholds from './pages/CropThresholds';
import Organizations from './pages/Organizations';
import Credentials from './pages/Credentials';
import Logs from './pages/Logs';
import Scheduler from './pages/Scheduler';
import Inventory from './pages/Inventory';
import AiSettings from './pages/AiSettings';
import PipelineRuns from './pages/PipelineRuns';
import TeamAccounts from './pages/TeamAccounts';
import ProblemReports from './pages/ProblemReports';
import Integrations from './pages/Integrations';
import ApiClients from './pages/ApiClients';
import EmailLog from './pages/EmailLog';
import ProtectedAreas from './pages/ProtectedAreas';
import LegalityQuestions from './pages/LegalityQuestions';
import EudrStatements from './pages/EudrStatements';
import Auditors from './pages/Auditors';
import SystemStatus from './pages/SystemStatus';
import ActivityLog from './pages/Activity';
import FfbControlPlane from './pages/FfbControlPlane';
import ManagedPlatforms from './pages/ManagedPlatforms';
// Loaded on demand: the markdown renderer is only needed on this page.
const Documentation = lazy(() => import('./pages/Documentation'));
import { fetchSystemStatus } from '../services/adminApi';
import useIsPhone from '../hooks/useIsPhone';
import { hasValidTeamToken, redirectToTeamSignIn, teamRole, TEAM_ROLES } from '../services/session';
import { ConfirmProvider } from './components/ConfirmProvider';

// Grouped by what the team is doing: setting clients up, running the
// platform, or tuning how data is interpreted. `owner` pages are only for
// team owners (the server refuses the others too).
const NAV_GROUPS = [
  { label: 'Setup', items: [
    { id: 'onboarding',    label: 'Onboard organisation', icon: Rocket,    path: '/admin/onboarding' },
    { id: 'organizations', label: 'Organisations',        icon: Building2, path: '/admin/organizations' },
    { id: 'credentials',   label: 'Sign-in details',      icon: Key,       path: '/admin/credentials' },
    { id: 'auditors',      label: 'Auditors',             icon: ShieldCheck, path: '/admin/auditors' },
    { id: 'team',          label: 'Team accounts',        icon: ShieldCheck, path: '/admin/team', owner: true },
  ]},
  { label: 'Operations', items: [
    { id: 'status',        label: 'System status',        icon: Activity,  path: '/admin/system-status' },
    { id: 'scheduler',     label: 'Monitoring schedule',  icon: Clock,     path: '/admin/scheduler' },
    { id: 'runs',          label: 'Pipeline runs',        icon: PlayCircle,  path: '/admin/runs' },
    { id: 'eu-statements', label: 'EU statements',        icon: FileCheck, path: '/admin/eu-statements' },
    { id: 'inventory',     label: 'Storage',              icon: Database,  path: '/admin/inventory' },
    { id: 'activity',      label: 'Activity',             icon: FileText,  path: '/admin/activity' },
    { id: 'emaillog',      label: 'Email log',            icon: Mail,      path: '/admin/email-log' },
    { id: 'logs',          label: 'Logs',                 icon: Activity,  path: '/admin/logs' },
    { id: 'reports',       label: 'Problem reports',      icon: LifeBuoy,  path: '/admin/reports' },
  ]},
  { label: 'Configuration', items: [
    { id: 'thresholds',      label: 'Map classes',     icon: SlidersHorizontal, path: '/admin/thresholds' },
    { id: 'protected-areas', label: 'Protected areas', icon: Shield,            path: '/admin/protected-areas' },
    { id: 'eudr-legality', label: 'EUDR legality questions', icon: Shield, path: '/admin/eudr-legality' },
    { id: 'ai',              label: 'AI settings',     icon: Sparkles,          path: '/admin/ai', owner: true },
    { id: 'ffb',             label: 'Plantation360 & Mobile',icon: ShieldCheck,       path: '/admin/ffb' },
    { id: 'api-clients',     label: 'API clients',     icon: Code2,             path: '/admin/api-clients' },
    { id: 'platforms',       label: 'Managed platforms', icon: Globe2,          path: '/admin/platforms' },
    { id: 'integrations',    label: 'Integrations',    icon: Radio,             path: '/admin/integrations', owner: true },
  ]},
  { label: 'Help', items: [
    { id: 'docs', label: 'Documentation', icon: BookOpen, path: '/admin/docs' },
  ]},
];
const NAV_ITEMS = NAV_GROUPS.flatMap(g => g.items);

const AdminPortal = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const phone = useIsPhone();
  // On a wide screen the sidebar is open or slim; on a phone it is a slide-in menu, closed until asked for.
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const wide = phone || sidebarOpen;             // labels shown (always in the phone menu)
  const [systemHealth, setSystemHealth] = useState(null);
  const adminEmail = localStorage.getItem('fi_admin_email') || '';
  const role = teamRole();
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.owner || role === 'owner') })).filter((g) => g.items.length);
  const ownerOnly = (el) => (role === 'owner' ? el : (
    <div className="max-w-xl mx-auto px-6 py-16 text-center">
      <h1 className="font-display text-2xl font-semibold text-gray-900">Only team owners can open this page</h1>
      <p className="text-sm text-gray-500 mt-2">Your role is {TEAM_ROLES[role]?.label || 'not set'}. Ask a team owner if you need it.</p>
    </div>
  ));

  useEffect(() => {
    // An outdated or missing team sign-in goes to the sign-in page, not to "Forbidden".
    if (!hasValidTeamToken()) redirectToTeamSignIn();

    // Check system status for top red alert banner (T38)
    let isMounted = true;
    const checkHealth = () => {
      fetchSystemStatus()
        .then((res) => { if (isMounted) setSystemHealth(res); })
        .catch(() => {});
    };
    checkHealth();
    const timer = setInterval(checkHealth, 30000);
    return () => { isMounted = false; clearInterval(timer); };
  }, [navigate]);

  const handleSignOut = () => {
    localStorage.removeItem('fi_admin_token');
    localStorage.removeItem('fi_admin_email');
    navigate('/admin-engine');
  };

  const activeId = NAV_ITEMS.find(n => location.pathname.startsWith(n.path))?.id || 'organizations';

  const activeItem = NAV_ITEMS.find(n => n.id === activeId);
  const activeAlertsCount = systemHealth?.active_alerts_count || 0;
  const isSystemDegraded = systemHealth?.status === 'degraded' || systemHealth?.status === 'unhealthy';

  return (
    <ConfirmProvider>
    <div className="relative flex h-screen overflow-hidden bg-[var(--bg-main)] text-[var(--text-main)] font-sans">

      {/* ── Sidebar ── */}
      {phone && menuOpen && <div className="fixed inset-0 z-40 bg-gray-900/30" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
      <aside className={phone
        ? `fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-white border-r border-gray-200 transition-transform duration-200 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`
        : `relative flex flex-col shrink-0 bg-white border-r border-gray-200 transition-[width] duration-200 ${wide ? 'w-64' : 'w-[68px]'}`}>
        <div className={`h-16 flex items-center gap-3 border-b border-gray-200 ${wide ? 'px-5' : 'justify-center'}`}>
          <img src="/farmintelytics-mark.png" alt="FarmIntelytics" className="h-9 w-9 object-contain shrink-0" width="36" height="36" />
          {wide && (
            <div className="leading-tight min-w-0">
              <p className="font-display text-sm font-semibold truncate">FarmIntelytics</p>
              <p className="text-xs text-[var(--text-muted)]">Admin console</p>
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {groups.map(group => (
            <div key={group.label}>
              {wide && <p className="px-3 mb-2 text-xs font-medium text-gray-400">{group.label}</p>}
              <div className="space-y-0.5">
                {group.items.map(item => {
                  const active = activeId === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => { setMenuOpen(false); navigate(item.path); }}   // picking a page closes the phone menu
                      title={!wide ? item.label : undefined}
                      className={`w-full flex items-center gap-3 rounded-[10px] text-sm transition-colors ${wide ? 'px-3 py-2' : 'justify-center py-2.5'} ${
 active ? 'bg-[var(--brand-primary-dark)] text-white font-medium' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
 }`}
                    >
                      <item.icon size={17} className="shrink-0" />
                      {wide && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-gray-200 space-y-1">
          {wide && (
            <div className="px-3 py-2">
              <p className="text-xs text-gray-400">Signed in as</p>
              <p className="text-sm text-gray-700 truncate">{adminEmail}</p>
              {role && <p className="text-xs font-medium text-green-800 mt-0.5">{TEAM_ROLES[role].label}</p>}
            </div>
          )}
          <button onClick={() => navigate('/platformhub')} title="Platform hub"
            className={`w-full flex items-center gap-3 rounded-[10px] text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors ${wide ? 'px-3 py-2' : 'justify-center py-2.5'}`}>
            <LayoutDashboard size={17} className="shrink-0" />{wide && 'Platform hub'}
          </button>
          <button onClick={handleSignOut} title="Sign out"
            className={`w-full flex items-center gap-3 rounded-[10px] text-sm text-gray-600 hover:bg-red-50 hover:text-red-700 transition-colors ${wide ? 'px-3 py-2' : 'justify-center py-2.5'}`}>
            <LogOut size={17} className="shrink-0" />{wide && 'Sign out'}
          </button>
        </div>

        {phone ? (
          <button onClick={() => setMenuOpen(false)} aria-label="Close menu"
            className="absolute top-4 right-3 w-9 h-9 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-50 hover:text-gray-900">
            <X size={18} />
          </button>
        ) : (
          <button onClick={() => setSidebarOpen(!sidebarOpen)} aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            className="absolute top-5 -right-3 w-6 h-6 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-900 z-30">
            {sidebarOpen ? <X size={12} /> : <Menu size={12} />}
          </button>
        )}
      </aside>

      {/* ── Main ── */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Slim breadcrumb: each page renders its own title, counts and actions */}
        <header className="shrink-0 h-12 flex items-center bg-white border-b border-gray-200 px-4 md:px-8 text-sm">
          {phone && (
            <button onClick={() => setMenuOpen(true)} aria-label="Open menu"
              className="-ml-1 mr-2 w-10 h-10 rounded-lg flex items-center justify-center text-gray-700 hover:bg-gray-50">
              <Menu size={20} />
            </button>
          )}
          {phone ? <span className="font-medium text-gray-800 truncate">{activeItem?.label || 'Admin console'}</span> : <span className="text-gray-400">Admin console</span>}
          {!phone && activeItem && <>
            <span className="mx-2 text-gray-300">/</span>
            <span className="text-gray-400">{NAV_GROUPS.find(g => g.items.includes(activeItem))?.label}</span>
            <span className="mx-2 text-gray-300">/</span>
            <span className="font-medium text-gray-800">{activeItem.label}</span>
          </>}
          <span className="ml-auto"><ThemeButton /></span>
        </header>

        {/* ── Red status alert line on admin console (T38) ── */}
        {(activeAlertsCount > 0 || isSystemDegraded) && (
          <div className="shrink-0 bg-red-50 border-b border-gray-200 px-4 md:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-red-900">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0" />
              <span className="font-semibold">System attention required:</span>
              <span>
                {activeAlertsCount > 0
                  ? `${activeAlertsCount} active operational issue(s) detected (${systemHealth.active_alerts[0]?.title}).`
                  : 'Platform health degraded. Check system services.'}
              </span>
            </div>
            <button
              onClick={() => navigate('/admin/system-status')}
              className="font-medium underline hover:text-red-950 shrink-0"
            >
              View system status →
            </button>
          </div>
        )}

        {role === 'support' && (
          <p className="shrink-0 px-4 md:px-8 py-2 bg-gray-50 border-b border-gray-200 text-sm text-amber-900">Support access: you can look at everything, but changes will be refused.</p>
        )}
        <main className="relative flex-1 overflow-auto">
          <Routes>
            <Route index element={<Navigate to="organizations" replace />} />
            <Route path="onboarding"    element={<Onboarding />} />
            <Route path="team"          element={ownerOnly(<TeamAccounts />)} />
            <Route path="organizations" element={<Organizations />} />
            <Route path="system-status" element={<SystemStatus />} />
            <Route path="inventory"     element={<Inventory />} />
            <Route path="credentials"   element={<Credentials />} />
            <Route path="auditors"      element={<Auditors />} />
            <Route path="scheduler"     element={<Scheduler />} />
            <Route path="runs"          element={<PipelineRuns />} />
            <Route path="eu-statements" element={<EudrStatements />} />
            <Route path="email-log"     element={<EmailLog />} />
            <Route path="activity"        element={<ActivityLog />} />
            <Route path="thresholds"      element={<CropThresholds />} />
            <Route path="protected-areas" element={<ProtectedAreas />} />
            <Route path="eudr-legality" element={<LegalityQuestions />} />
            <Route path="ai"              element={ownerOnly(<AiSettings />)} />
            <Route path="ffb"             element={<FfbControlPlane />} />
            <Route path="api-clients"     element={<ApiClients />} />
            <Route path="platforms"       element={<ManagedPlatforms />} />
            <Route path="integrations"    element={ownerOnly(<Integrations />)} />
            <Route path="logs"            element={<Logs />} />
            <Route path="reports"         element={<ProblemReports />} />
            <Route path="docs"            element={<Suspense fallback={<div className="py-16 text-center text-sm text-gray-500">Loading…</div>}><Documentation /></Suspense>} />
          </Routes>
        </main>
      </div>
    </div>
    </ConfirmProvider>
  );
};

export default AdminPortal;

