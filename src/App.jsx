import { fetchTeamDocsLink } from './services/apiPlatformAdminApi';
import React, { useState, useEffect, Component } from 'react';
import AdminActivity from './farmintelytics-admin/components/AdminActivity';

// After a new deploy the page chunks get new file names; a tab opened before
// the deploy still asks for the old ones and the import fails ("Failed to
// fetch dynamically imported module"). Reload once to pick up the new build
// instead of showing an error.
const RELOAD_KEY = 'fi_chunk_reload';
const isChunkError = (e) => /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(String(e?.message || e));
const lazyWithReload = (factory) => React.lazy(() => factory().then(
  (m) => { sessionStorage.removeItem(RELOAD_KEY); return m; },
  (e) => {
    if (isChunkError(e) && !sessionStorage.getItem(RELOAD_KEY)) {
      sessionStorage.setItem(RELOAD_KEY, '1');
      window.location.reload();
      return new Promise(() => {}); // keep the loading state until the reload
    }
    throw e;
  },
));

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(err) { return { error: err }; }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-white flex items-center justify-center p-8">
          <div className="max-w-xl w-full bg-white border border-gray-200 rounded-2xl p-7 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-gray-900">Something went wrong on this page</h2>
            <p className="text-sm text-gray-600">Try again. If it keeps happening, send the details below to the FarmIntelytics team.</p>
            <details className="text-xs text-gray-500">
              <summary className="cursor-pointer text-sm text-gray-700">Technical details</summary>
              <pre className="whitespace-pre-wrap font-mono mt-2">{this.state.error?.message}</pre>
            </details>
            <button onClick={() => this.setState({ error: null })} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-green-700 hover:bg-green-800">Try again</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
import { Routes, Route, Navigate, useNavigate, useLocation, useParams } from 'react-router-dom';
import FirstPasswordGate from './components/FirstPasswordGate';
import Login from './pages/Login';
import PortalHub from './pages/PortalHub';

// Everything below is route-gated content — a user only ever needs ONE of
// these per session, but they used to all be top-level imports, so every
// visitor downloaded the entire app (every crop dashboard, every
// sustainability portal, the whole admin console) just to see the login
// screen. React.lazy() + the <Suspense> boundary in App below means each
// chunk is only fetched when its route actually renders.

// === Sustainability, Field Advisory & Finance ===
// One portal for all of them: the organisation monitoring layout with the
const ServicePortal = lazyWithReload(() => import('./modules/services/ServicePortal'));
const AdvisorApp = lazyWithReload(() => import('./modules/advisor/AdvisorApp'));
const FfbCounterPage = lazyWithReload(() => import('./modules/management/FfbCounterPage'));
const SuitabilityPortal = lazyWithReload(() => import('./modules/suitability/SuitabilityPortal'));
const CarbonEstimatorTool = lazyWithReload(() => import('./modules/carbon/CarbonEstimatorTool'));
const SmallholderHub = lazyWithReload(() => import('./modules/smallholder/SmallholderHub'));
// FarmIntelytics Buddy: the farmers' phone app (ask the advisor by voice or text; alerts and where to walk).
const BuddyApp = lazyWithReload(() => import('./modules/buddy/BuddyApp'));
const AppsHome = lazyWithReload(() => import('./pages/apps/AppsHome'));
const CarbonSurveyApp = lazyWithReload(() => import('./modules/carbon/CarbonSurveyApp'));   // the fourth app: the carbon field survey
const EudrAgentApp = lazyWithReload(() => import('./modules/buddy/EudrFieldScreen'));   // the EUDR field agent app   // FarmIntelytics, the phone app that holds the others
const PublicFormPage = lazyWithReload(() => import('./modules/forms/PublicFormPage'));
const BuyerPackagePage = lazyWithReload(() => import('./pages/public/BuyerPackagePage'));
const ReportCheckPage = lazyWithReload(() => import('./pages/public/ReportCheckPage'));
const PublicSuitabilitySharePage = lazyWithReload(() => import('./modules/suitability/pages/PublicSuitabilitySharePage'));

// === Public Information & Compliance Pages ===
const TrustCenterPage = lazyWithReload(() => import('./pages/public/TrustCenterPage'));
const PoliciesPage = lazyWithReload(() => import('./pages/public/PoliciesPage'));
const DevelopersPage = lazyWithReload(() => import('./pages/public/DevelopersPage'));
const EudrPage = lazyWithReload(() => import('./pages/public/EudrPage'));
const ProductPage = lazyWithReload(() => import('./pages/public/ProductPage'));
const ServicesPage = lazyWithReload(() => import('./pages/public/ServicesPage'));
const DevTutorialPage = lazyWithReload(() => import('./pages/public/DevTutorialPage'));
const DevelopersDataPage = lazyWithReload(() => import('./pages/public/DevelopersDataPage'));
const AppPage = lazyWithReload(() => import('./pages/public/AppPage'));
const PricingPage = lazyWithReload(() => import('./pages/public/PricingPage'));
const CreditsPage = lazyWithReload(() => import('./pages/public/CreditsPage'));
const DocumentationPage = lazyWithReload(() => import('./pages/public/DocumentationPage'));
const ContactPage = lazyWithReload(() => import('./pages/public/ContactPage'));

// === Crop monitoring (one portal for every crop) ===
const CropPortal = lazyWithReload(() => import('./modules/monitoring/CropPortal'));

// === Super Admin Portal ===
const AdminLogin = lazyWithReload(() => import('./farmintelytics-admin/AdminLogin'));
const AdminPortal = lazyWithReload(() => import('./farmintelytics-admin/AdminPortal'));

import { resolveModule, canonicalModuleId, SMALLHOLDER_SERVICES, moduleName as moduleDisplayName } from './modules/registry';

const RouteLoading = () => (
  <div className="flex items-center justify-center h-screen bg-white">
    <div className="w-10 h-10 border-4 border-gray-100 border-t-green-600 rounded-full animate-spin" />
  </div>
);

// ─── Build-time access restriction ──────────────────────────────────────────
// If VITE_RESTRICT_TO_MODULE is set (e.g. in netlify.toml), the app bypasses
// the hub and locks users into that single module.
const RESTRICTED_MODULE = import.meta.env.VITE_RESTRICT_TO_MODULE || null;

const OrgShell = lazyWithReload(() => import('./pages/org/OrgShell'));
const OrgServicesPage = lazyWithReload(() => import('./pages/org/OrgServicesPage'));
const OrgSettingsPage = lazyWithReload(() => import('./pages/org/OrgSettingsPage'));
import { readOrgProfile } from './pages/org/orgProfile';
import { paths, sessionTenant } from './routes/paths';
import { clearTenantSession, clearTeamSession, hasValidTeamToken } from './services/session';

// ─── Hub page ────────────────────────────────────────────────────────────────
// The hub is the FarmIntelytics team's own screen (every crop and organisation
// service) or an authenticated tenant's personalized multi-service launchpad.
const hasValidTeamSession = hasValidTeamToken;

// "Back to hub" on an organisation's page always means that organisation's
// own hub, never the FarmIntelytics team hub or the admin console. Team-only
// tools (/tools/<id>) go back to the team hub.
const backHub = (tenant) => (tenant ? paths.orgHub(tenant) : paths.teamHub);
import LandingPage from './pages/LandingPage';
import { ConfirmProvider } from './components/ConfirmProvider';
import NoteToasts from './components/NoteToasts';
import { useTheme } from './theme';
const GwonPortal = React.lazy(() => import('./platforms/gwon/GwonPortal'));

// ─── Root Landing Page ───────────────────────────────────────────────────────
// "/" always shows the FarmIntelytics website, signed in or not (owner, 24 Nov 2026: it used to jump to the
// organisation's last hub). "Sign in" takes a signed-in visitor straight to their dashboard.
const RootPage = () => <LandingPage />;

// "/admin-engine" & "/admin/login" is the Super Admin & Team sign-in page.
const AdminLoginPage = () => {
  const navigate = useNavigate();
  const [teamSignedIn] = useState(hasValidTeamSession);
  if (teamSignedIn) return <Navigate to="/admin/organizations" replace />;
  return <AdminLogin context="admin" onSuccess={() => navigate('/admin/organizations')} />;
};

// "/platformhub" is the internal platform hub for the FarmIntelytics team ("/hub" redirects there).
const TeamHubPage = () => {
  const navigate = useNavigate();
  const [teamSignedIn, setTeamSignedIn] = useState(hasValidTeamSession);

  const handleSelectModule = (id) => {
    // A card that opens a page of its own: the API pages, a managed platform.
    if (id.startsWith('link:')) {
      const to = id.slice(5);
      if (to.startsWith('/public-api/')) {   // served by the backend, open to customers and the team only: a signed link
        fetchTeamDocsLink().then((d) => window.location.assign(d.redoc_url)).catch(() => window.location.assign(to));
      }
      else navigate(to);
      return;
    }
    if (id.startsWith('org:')) {
      const org = id.slice(4);
      navigate(sessionTenant() === org ? paths.orgHub(org) : paths.orgLogin(org));
      return;
    }
    navigate(paths.service(id, sessionTenant()));
  };

  const handleTeamSignOut = () => {
    clearTeamSession();
    setTeamSignedIn(false);
    navigate('/admin-engine');
  };

  if (teamSignedIn) return <PortalHub onSelectModule={handleSelectModule} onSignOut={handleTeamSignOut} onOpenAdmin={() => navigate('/admin/organizations')} />;
  return <Navigate to="/admin-engine" replace />;
};

// /org/<tenant> and /org/<tenant>/settings. The URL names the organisation;
// a session for another organisation (or none) goes to this one's sign-in.
// Old addresses of the Account page: /settings?section=… and /developer#keys open the same section under /account.
const OldAccountAddress = ({ section }) => {
  const { tenant } = useParams();
  const location = useLocation();
  const asked = new URLSearchParams(location.search).get('section') || location.hash.slice(1);
  return <Navigate to={paths.orgAccount(tenant, asked || section)} state={location.state} replace />;
};

const OrgPage = ({ view }) => {
  const { tenant } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(readOrgProfile);
  const location = useLocation();
  if (sessionTenant() !== tenant) return <Navigate to={paths.orgLogin(tenant)} replace />;
  const signOut = () => { clearTenantSession(); navigate(paths.orgLogin(tenant)); };
  // Settings opened from a service page: a way straight back to where the person was.
  const from = view === 'account' ? location.state?.from : null;
  return (
    <OrgShell profile={profile} onSignOut={signOut}>
      {from && (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6">
          <button type="button" onClick={() => navigate(from)}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50">
            <span aria-hidden="true">←</span>Back
          </button>
        </div>
      )}
      {view === 'account' ? <OrgSettingsPage profile={profile} onProfile={setProfile} /> : <OrgServicesPage profile={profile} />}
    </OrgShell>
  );
};

// /buddy: FarmIntelytics Buddy, the farmers' phone app. Signed in to an organisation, or to its sign-in and back.
const BuddyPage = () => (sessionTenant()
  ? <ErrorBoundary><BuddyApp /></ErrorBoundary>
  : <Navigate to={window.Capacitor?.isNativePlatform?.() ? '/apps' : '/login?next=buddy'} replace />);

// /eudr-agent: the EUDR field agent, an app inside FarmIntelytics. Signed in, or back to the apps to sign in.
const EudrAgentPage = () => (sessionTenant()
  ? <ErrorBoundary><EudrAgentApp /></ErrorBoundary>
  : <Navigate to="/apps" replace />);

// /carbon-survey: the Carbon survey app, the fourth app inside FarmIntelytics.
const CarbonSurveyPage = () => (sessionTenant()
  ? <ErrorBoundary><CarbonSurveyApp /></ErrorBoundary>
  : <Navigate to="/apps" replace />);

// Old addresses → the new ones (paths.js).
const LegacyTenantHub = () => {
  const tenant = sessionTenant();
  return <Navigate to={tenant ? paths.orgHub(tenant) : '/login'} replace />;
};
const LegacyPortal = () => {
  const { moduleId } = useParams();
  return <Navigate to={paths.service(canonicalModuleId(moduleId), sessionTenant())} replace />;
};


// ─── Login page ──────────────────────────────────────────────────────────────
// /org/<tenant>/login signs in to one organisation; /login?module=<id> signs
// in from a service link. After sign-in the person lands on the organisation
// hub, or on the service they came for (?next=<id>).
const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { tenant: urlTenant } = useParams();
  const searchParams = new URLSearchParams(location.search);
  const legacyTenant = searchParams.get('tenant') || searchParams.get('org');
  const directModule = searchParams.get('module') || searchParams.get('next') || null;
  const moduleId = RESTRICTED_MODULE || directModule;

  useEffect(() => {
    if (urlTenant) sessionStorage.setItem('fi_target_tenant', urlTenant);
  }, [urlTenant]);

  if (!urlTenant && legacyTenant) return <Navigate to={paths.orgLogin(legacyTenant)} replace />;

  const handleLogin = () => {
    const tenant = sessionTenant();
    if (!tenant) return;
    if (moduleId === 'buddy') { navigate('/buddy', { replace: true }); return; } // FarmIntelytics Buddy phone app
    if (moduleId === 'apps') { navigate('/apps', { replace: true }); return; }   // FarmIntelytics phone app: its apps
    if (moduleId === 'api-docs') {
      // Sent here by the API reference's sign-in link: open the reference itself (a 10-minute signed link), not the hub.
      import('./services/developerApi').then(({ fetchDocsLink }) => fetchDocsLink())
        .then((r) => { window.location.assign(r.redoc_url || r.swagger_url); })
        .catch(() => navigate(paths.orgHub(tenant), { replace: true }));
      return;
    }
    navigate(moduleId ? paths.service(moduleId, tenant) : paths.orgHub(tenant), { replace: true });
  };

  // Back to the organisation's hub only for someone already signed in to
  // this organisation; nobody is sent to another hub from a sign-in page.
  const hasOrgAccess = !!urlTenant && sessionTenant() === urlTenant;
  const handleBack = (RESTRICTED_MODULE || !hasOrgAccess) ? null : () => navigate(paths.orgHub(urlTenant));

  return (
    <Login
      onLogin={handleLogin}
      moduleId={moduleId}
      tenant={urlTenant || null}
      moduleName={moduleId === 'api-docs' ? 'the API reference' : moduleId === 'apps' ? 'FarmIntelytics' : (moduleDisplayName(moduleId) || moduleId)}
      onBack={handleBack}
    />
  );
};


// ─── Portal page (generic modules) ──────────────────────────────────────────

const PortalMessage = ({ title, text, action }) => (
  <div className="flex flex-col items-center justify-center min-h-screen p-8 text-center bg-white">
    <h2 className="font-display text-3xl font-semibold text-[var(--text-main)] mb-3 tracking-tight">{title}</h2>
    <p className="text-[var(--text-muted)] max-w-md text-sm">{text}</p>
    {action}
  </div>
);

// /org/<tenant>/<service> for an organisation's service, /tools/<id> for a
// team-only tool. The URL is checked against the session before anything
// renders, so one organisation's page never opens with another's sign-in.
const PortalPage = () => {
  const navigate = useNavigate();
  const { tenant, moduleId: moduleFromUrl } = useParams();
  const moduleId = canonicalModuleId(moduleFromUrl);
  const isToolRoute = !tenant;
  // Saved while rendering, before the pages below fetch: an effect here runs after theirs, so they
  // fetched with the service opened before (the same page showed different numbers by route).
  if (moduleId) {
    try { if (sessionStorage.getItem('fi_module') !== moduleId) sessionStorage.setItem('fi_module', moduleId); } catch { /* storage blocked: requests go without a service */ }
  }

  const handleSignOut = () => {
    if (isToolRoute) { clearTeamSession(); navigate('/admin-engine'); return; }
    clearTenantSession();
    navigate(`${paths.orgLogin(tenant)}?next=${encodeURIComponent(moduleId || '')}`);
  };
  // Back: a Smallholder service to the Smallholder hub, otherwise the hub it
  // was opened from (the organisation hub, or the team hub for the team).
  const handleBackToHub = () => navigate(
    SMALLHOLDER_SERVICES.includes(moduleId) && tenant ? paths.service('smallholder-hub', tenant) : backHub(tenant),
  );

  if (!moduleId) return <Navigate to="/" replace />;
  const team = hasValidTeamSession();
  const preMod = resolveModule(moduleId);
  // Each kind of page has one address: tools under /tools, services under /org.
  if (moduleFromUrl !== moduleId || (preMod?.teamOnly && !isToolRoute) || (preMod && !preMod.teamOnly && isToolRoute)) {
    return <Navigate to={paths.service(moduleId, tenant || sessionTenant())} replace />;
  }
  if (isToolRoute && !team) return <Navigate to="/admin-engine" replace />;
  if (!isToolRoute && sessionTenant() !== tenant) {
    return <Navigate to={`${paths.orgLogin(tenant)}?next=${encodeURIComponent(moduleId)}`} replace />;
  }

  const backButton = (label, onClick) => (
    <button onClick={onClick} className="mt-8 px-6 py-3 bg-white text-[var(--text-main)] border border-[var(--border-light)] rounded-xl font-semibold text-sm hover:bg-[var(--bg-subtle)] transition-colors">{label}</button>
  );
  const exitAction = backButton(isToolRoute ? 'Back to hub' : 'Back to your services', () => navigate(isToolRoute ? paths.teamHub : paths.orgHub(tenant)));

  const mod = resolveModule(moduleId);
  if (!mod) {
    return <PortalMessage title="Not available" text="This link does not open a FarmIntelytics service." action={exitAction} />;
  }

  // Licensing: the admin portal assigns each organisation its modules
  // (TenantConfig.allowed_modules, stored at sign-in). Team-only tools never
  // open for a client.
  let allowedModules = null;
  try {
    const raw = localStorage.getItem('fi_allowed_modules');
    if (raw) allowedModules = JSON.parse(raw);
  } catch { allowedModules = null; }
  let allowedCrops;
  try { allowedCrops = JSON.parse(localStorage.getItem('fi_allowed_crops') || '[]') || []; } catch { allowedCrops = []; }
  const allowed = Array.isArray(allowedModules) ? allowedModules.map(canonicalModuleId) : [];
  const notLicensed = mod.kind === 'smallholder'
    ? !allowed.some((m) => m === moduleId || SMALLHOLDER_SERVICES.includes(m))
    : mod.kind === 'crop'
      ? !allowed.includes(moduleId) && !allowedCrops.includes(moduleId.replace('rs-', ''))
      : !allowed.includes(moduleId);
  if (!team && (mod.teamOnly || notLicensed)) {
    return <PortalMessage title="Not enabled" text="This service is not enabled for your organisation. Contact your administrator to request access." action={exitAction} />;
  }

  const props = { onSignOut: handleSignOut, onBack: handleBackToHub };
  let content;
  if (mod.kind === 'crop') {
    content = <CropPortal moduleId={moduleId} {...props} />;
  } else if (mod.kind === 'suitability') {
    content = <SuitabilityPortal {...props} />;
  } else if (mod.kind === 'carbon-tool') {
    content = <CarbonEstimatorTool {...props} />;
  } else if (mod.kind === 'smallholder') {
    content = <SmallholderHub team={team} {...props} />;
  } else if (mod.kind === 'advisor') {
    content = <AdvisorApp {...props} />;
  } else if (mod.kind === 'management') {
    content = <FfbCounterPage {...props} />;
  } else {
    content = <ServicePortal moduleId={moduleId} {...props} />;
  }
  return <ErrorBoundary key={moduleId}>{content}</ErrorBoundary>;
};


// Light or dark (src/theme.js) on every page: the website, the sign-in, the organisation pages and the services, so
// a person reading the website in dark signs in to dark (owner, 26 Dec 2026). Pages with a look of their own stay
// as they are: GWON (its own switch), the phone apps and the links shared with outsiders. The admin and the team's
// platform hub follow the setting too since 26 Dec 2026 (owner: "the admin also needs dark mode").
const ownLook = (path) => path.startsWith('/platforms/')
  || path.startsWith('/buddy') || path.startsWith('/eudr-agent') || path.startsWith('/carbon-survey') || path === '/apps' || /^\/(f|b|v|s)\//.test(path);
const ThemeRoot = () => {
  const { pathname } = useLocation();
  const dark = useTheme() === 'dark' && !ownLook(pathname);
  useEffect(() => { document.documentElement.classList.toggle('fi-dark', dark); }, [dark]);
  return null;
};

// ─── Root App ────────────────────────────────────────────────────────────────
const App = () => (
  <ConfirmProvider>
    <ThemeRoot />
    <AdminActivity />
    <AppRoutes />
    <NoteToasts />
  </ConfirmProvider>
);

const AppRoutes = () => {
  // In restricted mode, always start at /login regardless of entered URL
  if (RESTRICTED_MODULE) {
    return (
      <React.Suspense fallback={<RouteLoading />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/org/:tenant/login" element={<LoginPage />} />
          <Route path="/org/:tenant/:moduleId" element={<FirstPasswordGate><PortalPage /></FirstPasswordGate>} />
          {/* Redirect everything else to /login */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </React.Suspense>
    );
  }

  return (
    <React.Suspense fallback={<RouteLoading />}>
      <Routes>
        {/* The FarmIntelytics Buddy Android app opens on FarmIntelytics Buddy itself. */}
        <Route path="/"                         element={window.Capacitor?.isNativePlatform?.() ? <Navigate to="/apps" replace /> : <RootPage />} />
        <Route path="/apps"                     element={<ErrorBoundary><AppsHome /></ErrorBoundary>} />
        <Route path="/login"                    element={<LoginPage />} />
        <Route path="/policies"                 element={<PoliciesPage />} />
        <Route path="/developers"               element={<DevelopersPage />} />
        <Route path="/eudr"                     element={<EudrPage />} />
        <Route path="/services"                 element={<ServicesPage />} />
        <Route path="/crop-suitability"         element={<ProductPage product="suitability" />} />
        <Route path="/carbon"                   element={<ProductPage product="carbon" />} />
        <Route path="/credit-risk"              element={<ProductPage product="credit" />} />
        <Route path="/finance"                  element={<ProductPage product="credit" />} />
        <Route path="/crop-health"              element={<ProductPage product="cropHealth" />} />
        <Route path="/water-weather"            element={<ProductPage product="water" />} />
        <Route path="/farmer-groups"            element={<ProductPage product="groups" />} />
        <Route path="/ffb"                      element={<ProductPage product="ffb" />} />
        <Route path="/developers/tutorial"               element={<DevTutorialPage />} />
        <Route path="/developers/data"          element={<DevelopersDataPage />} />
        <Route path="/app"                      element={<AppPage />} />
        <Route path="/pricing"                  element={<PricingPage />} />
        {/* Organisation platforms hosted on the hub (custom name, menu and pages): GreenWall Observatory Nigeria */}
        <Route path="/platforms/gwon"           element={<GwonPortal />} />
        <Route path="/credits"                  element={<CreditsPage />} />
        <Route path="/privacy"                  element={<Navigate to="/policies?tab=privacy" replace />} />
        <Route path="/trust"                    element={<TrustCenterPage />} />
        <Route path="/legal"                    element={<Navigate to="/policies?tab=terms" replace />} />
        <Route path="/docs"                     element={<DocumentationPage />} />
        <Route path="/contact"                  element={<ContactPage />} />
        <Route path="/admin-engine"             element={<AdminLoginPage />} />
        <Route path="/admin-login"              element={<Navigate to="/admin-engine" replace />} />
        <Route path="/admin/login"              element={<Navigate to="/admin-engine" replace />} />
        <Route path="/platformhub"              element={<TeamHubPage />} />
        <Route path="/hub"                      element={<Navigate to="/platformhub" replace />} />
        <Route path="/f/:token"                 element={<PublicFormPage />} />
        <Route path="/b/:token"                 element={<BuyerPackagePage />} />
        <Route path="/v/:id"                    element={<ReportCheckPage />} />
        <Route path="/s/:token"                 element={<PublicSuitabilitySharePage />} />
        <Route path="/suitability"              element={<Navigate to="/tools/suitability-tool" replace />} />
        <Route path="/tools/:moduleId"          element={<FirstPasswordGate><PortalPage /></FirstPasswordGate>} />
        <Route path="/org/:tenant"              element={<FirstPasswordGate><OrgPage view="services" /></FirstPasswordGate>} />
        <Route path="/org/:tenant/account"      element={<FirstPasswordGate><OrgPage view="account" /></FirstPasswordGate>} />
        <Route path="/org/:tenant/settings"     element={<OldAccountAddress section="profile" />} />
        <Route path="/org/:tenant/field"        element={<FirstPasswordGate><OrgPage view="services" /></FirstPasswordGate>} />
        <Route path="/org/:tenant/developer"    element={<OldAccountAddress section="overview" />} />
        {/* The installed phone app opens here: the signed-in organisation's Field page. */}
        {/* The Field page was removed (owner, 30 Nov 2026): old links open the services page. */}
        <Route path="/field"                    element={<Navigate to={sessionTenant() ? paths.orgHub(sessionTenant()) : '/login'} replace />} />
        {/* FarmIntelytics Buddy, the farmers' phone app: /buddy (Ask) and /buddy/alerts. */}
        <Route path="/buddy/*"                  element={<FirstPasswordGate><BuddyPage /></FirstPasswordGate>} />
        <Route path="/eudr-agent/*"             element={<FirstPasswordGate><EudrAgentPage /></FirstPasswordGate>} />
        <Route path="/carbon-survey/*"          element={<FirstPasswordGate><CarbonSurveyPage /></FirstPasswordGate>} />
        <Route path="/org/:tenant/login"        element={<LoginPage />} />
        <Route path="/org/:tenant/:moduleId"    element={<FirstPasswordGate><PortalPage /></FirstPasswordGate>} />
        {/* Old addresses */}
        <Route path="/tenant/hub"               element={<LegacyTenantHub />} />
        <Route path="/portal/:moduleId"         element={<LegacyPortal />} />
        <Route path="/portal"                   element={<Navigate to="/" replace />} />
        <Route path="/admin/*"                  element={<AdminPortal />} />
        {/* Catch-all: back to root */}
        <Route path="*"                         element={<Navigate to="/" replace />} />
      </Routes>
    </React.Suspense>
  );
};

export default App;
