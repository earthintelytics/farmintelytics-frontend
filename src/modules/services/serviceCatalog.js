import { CARBON_GROUPS, CARBON_WORDS, ESTATE_CARBON_GROUPS, ESTATE_CARBON_WORDS } from '../carbon/carbonGlossary';
/**
 * Service catalogue: sustainability, field advisory and smallholder services.
 *
 * Every service opens in the same layout as organisation and crop monitoring
 * (CropDashboardLayout: header, sidebar, map, calendar, time slider, split
 * comparison, alerts, reports). A service only defines which sub-pages it
 * shows, in which order and under which names. Labels are plain, sentence
 * case, with no sensor or index names (docs/METHODS.md).
 *
 *   sidebar    left sidebar pages: analytics, crop-health, crop-yield,
 *              moisture-content, climate, land-restoration, alerts, and the
 *              service page kinds register, check, advice, members,
 *              forms, submissions, group-carbon, eudr-passport
 *   analytics  sub-tabs of the Overview page (overview, vigor-health,
 *              moisture-et, et-log, water-management, soil-nutrients)
 *   topTabs    CORE_TABS: Monitor, Reports, Assistant. No service has a Verification tab (owner, 24 Nov 2026):
 *              EUDR results live on the EUDR service's own pages (Overview and EUDR checks, from uploads alone).
 *
 * The backend catalogue (GET /crop-monitoring/catalogue/{id}, docs/TECHNICAL.md)
 * has the same shape and replaces this copy when it is live.
 */
const CLAIM_TABS = [
  { id: 'monitor', label: 'Monitor' },
  { id: 'reports', label: 'Reports' },
  { id: 'verification', label: 'Verification' },
  { id: 'ai-assistant', label: 'Assistant' },
];
// Verification is evidence for a buyer, auditor or lender: only where the service makes such a claim.
const CORE_TABS = CLAIM_TABS.filter(t => t.id !== 'verification');
// Services that run checks in the background also have a Tasks tab: what is running, its percentage and time left.
const TASK_TABS = [...CORE_TABS, { id: 'tasks', label: 'Tasks' }];
// The EUDR services have no Reports tab (owner, 8 Dec 2026): each upload carries its reports (PDF, CSV, EU file, per farmer or group).
const EUDR_TABS = TASK_TABS.filter((t) => t.id !== 'reports');

// The words of the EUDR services and of farm credit, for their glossary (owner, 25 Dec 2026: each glossary its own words).
const EUDR_WORDS = [
  { key: 'eudr', plain: 'EUDR', technical: 'Regulation (EU) 2023/1115', meaning: 'The EU rule that cocoa, coffee, oil palm, rubber, soy, cattle and wood sold in the EU come from land not deforested after 2020, produced legally.' },
  { key: 'cutoff', plain: 'Cut-off date', technical: '31 December 2020', meaning: 'Land that was forest on this date and was cleared after it cannot supply the EU market.' },
  { key: 'forest', plain: 'Forest', technical: 'FAO definition used by the EUDR', meaning: 'Land over half a hectare with trees taller than 5 metres covering more than a tenth of it, not used mainly for farming.' },
  { key: 'deforestation', plain: 'Deforestation', technical: 'Conversion of forest to agricultural use', meaning: 'Forest turned into farmland after the cut-off date, whether by people or not.' },
  { key: 'geolocation', plain: 'Geolocation', technical: 'Article 9(1)(d)', meaning: 'Where each plot is: one GPS point for a plot under 4 hectares, the boundary for a larger one.' },
  { key: 'topology', plain: 'Basic topological check', technical: 'Location rules of the EU information system', meaning: 'The free first step: each plot\u2019s point or boundary is valid, closed, not crossing itself and in the right country.' },
  { key: 'flagged', plain: 'Flagged on the deforestation map', technical: 'JRC GFC2020 forest with tree cover loss since 2021', meaning: 'The map shows forest at the end of 2020 and loss after it on the plot: someone checks it on the ground before it is cleared or refused.' },
  { key: 'protected', plain: 'Protected area', technical: 'Areas the admin uploads', meaning: 'A reserve or park the plot overlaps; such a plot is reviewed before it is accepted.' },
  { key: 'legality', plain: 'Legality', technical: 'Article 2(40), relevant legislation', meaning: 'Proof the farm follows the country\u2019s laws: land rights, labour, consent of communities and tax, signed by your auditor.' },
  { key: 'dds', plain: 'Due diligence statement', technical: 'DDS', meaning: 'What the operator files in EU TRACES before placing the goods on the EU market, naming the plots behind them.' },
  { key: 'traces', plain: 'EU TRACES', technical: 'EU Information System', meaning: 'The EU\u2019s system where statements are filed with the operator\u2019s own login.' },
  { key: 'operator', plain: 'Operator', technical: 'Article 2(15)', meaning: 'The company that first places the goods on the EU market or exports them; it files the statement.' },
  { key: 'ready', plain: 'Ready for EU TRACES', technical: 'Passed location and forest checks (and legality when chosen)', meaning: 'A plot that can go into a statement.' },
];
const RISK_WORDS = [
  { key: 'score', plain: 'Risk score', technical: '0 to 100, higher is riskier', meaning: 'One figure for each farm from its reasons; 20 or more means a visit before a decision.' },
  { key: 'levels', plain: 'High, some and low risk', technical: '50 and up, 20 to 49, under 20', meaning: 'The score in words, with every reason listed under the farm.' },
  { key: 'cropseen', plain: 'Crop seen', technical: 'Crop group from three years of satellite greenness and radar', meaning: 'What the satellite sees grown on the farm, compared with the crop declared.' },
  { key: 'irrigation', plain: 'Irrigation', technical: 'Dry-season greenness and water nearby', meaning: 'Whether the farm looks watered in the dry season, and for an irrigation loan whether it suits one.' },
  { key: 'visit', plain: 'To visit', technical: 'Score of 20 or more', meaning: 'Farms someone confirms on the ground before the money is given.' },
  { key: 'followup', plain: 'Harvest follow-up', technical: 'Expected yield against delivered produce', meaning: 'For inputs repaid in produce: what each farm could have grown against what came back.' },
  { key: 'exposure', plain: 'Money at high risk', technical: 'Loan amounts by risk level', meaning: 'The amount lent on the farms rated high risk, when the loan amounts were given.' },
];

export const SERVICE_CATALOG = {
  // ── ESG & Compliance ────────────────────────────────────────────────────────
  'carbon-ffb': {
    // The words of carbon on the land and of the three carbon services (owner, 26 Dec 2026).
    glossary: ESTATE_CARBON_WORDS, glossaryGroups: ESTATE_CARBON_GROUPS,
    title: 'Estate carbon',
    subtitle: 'Carbon stock and land-use change',
    overviewTitle: 'Estate carbon',
    overviewText: 'How much carbon the estate holds, block by block, and where land use has changed since the baseline.',
    sidebar: [
      { id: 'analytics', label: 'Overview' },
      { id: 'crop-health', label: 'Biomass and growth' },
      { id: 'land-restoration', label: 'Land-use change' },
      { id: 'climate', label: 'Weather' },
      { id: 'alerts', label: 'Canopy loss alerts' },
      { id: 'carbon-help', label: 'Help and FAQ' },
    ],
    analytics: [
      { id: 'overview', label: 'Overview' },
      { id: 'vigor-health', label: 'Biomass and growth' },
    ],
    topTabs: CORE_TABS,
  },
  'forestry-intel': {
    title: 'Forestry intelligence',
    subtitle: 'Forest cover, condition and disturbance',
    overviewTitle: 'Forest overview',
    overviewText: 'Where forest is healthy, where it is stressed, and where it has been cleared or disturbed.',
    sidebar: [
      { id: 'analytics', label: 'Overview' },
      { id: 'crop-health', label: 'Canopy condition' },
      { id: 'moisture-content', label: 'Canopy moisture' },
      { id: 'land-restoration', label: 'Forest cover change' },
      { id: 'climate', label: 'Weather' },
      { id: 'alerts', label: 'Disturbance alerts' },
    ],
    analytics: [
      { id: 'overview', label: 'Overview' },
      { id: 'vigor-health', label: 'Canopy condition' },
      { id: 'moisture-et', label: 'Canopy moisture' },
    ],
    topTabs: CORE_TABS,
  },
  'carbon-estimator': {
    glossary: CARBON_WORDS, glossaryGroups: CARBON_GROUPS,   // the carbon balance's words (owner, 26 Dec 2026)
    title: 'Carbon estimator',
    subtitle: 'Carbon estimates and scenarios',
    overviewTitle: 'Carbon estimate',
    overviewText: 'An estimate of the carbon a site could hold under different plans, before a project starts.',
    sidebar: [
      { id: 'analytics', label: 'Overview' },
      // The project's carbon balance, built like FAO EX-ACT (owner, 25 Dec 2026): CarbonBalancePage.
      { id: 'carbon-balance', label: 'Carbon balance' },
      { id: 'land-restoration', label: 'Land cover today' },
      { id: 'climate', label: 'Weather' },
      { id: 'carbon-help', label: 'Help and FAQ' },
    ],
    analytics: [
      { id: 'overview', label: 'Overview' },
      { id: 'vigor-health', label: 'Biomass and growth' },
    ],
    topTabs: CORE_TABS,
  },
  'land-restoration': {
    title: 'Land restoration',
    subtitle: 'Restoration sites and recovery',
    overviewTitle: 'Restoration overview',
    overviewText: 'Where land is degraded, where it is recovering, and how vegetation and moisture respond over time.',
    register: {
      title: 'Restoration zones', file: 'restoration-zones',
      text: 'Every restoration zone with its area. Planting and survival come from your planting records and surveys (Settings, Farm data).',
      columns: [{ id: 'block', label: 'Zone' }, { id: 'estate', label: 'Site' }, { id: 'area', label: 'Area' }],
    },
    sidebar: [
      { id: 'analytics', label: 'Overview' },
      { id: 'register', label: 'Zone register' },
      { id: 'land-restoration', label: 'Restoration zones' },
      { id: 'crop-health', label: 'Vegetation recovery' },
      { id: 'moisture-content', label: 'Soil moisture' },
      { id: 'climate', label: 'Weather' },
      { id: 'alerts', label: 'Degradation alerts' },
    ],
    analytics: [
      { id: 'overview', label: 'Overview' },
      { id: 'vigor-health', label: 'Vegetation recovery' },
      { id: 'moisture-et', label: 'Moisture' },
    ],
    topTabs: CORE_TABS,
  },
  'eudr-check': {
    glossary: EUDR_WORDS,
    title: 'EUDR check',
    subtitle: 'Deforestation and legality proof for the plots you upload',
    overviewTitle: 'EUDR overview',
    overviewText: 'Your uploads at a glance.',
    // The EUDR check stands on its own (owner, 24 Dec 2026): it never takes registered plots, so it has no plot register,
    // no register check and no alerts on registered estates. A plot is checked only when it is uploaded on purpose; only
    // the smallholder service (EUDR passport) takes its members' plots. The overview is built from the uploads alone.
    sidebar: [
      { id: 'analytics', label: 'Overview' },
      { id: 'screen', label: 'EUDR checks' },
      { id: 'eudr-help', label: 'Help and FAQ' },
    ],
    analytics: [
      { id: 'overview', label: 'Overview' },
    ],
    topTabs: EUDR_TABS,
  },

  // ── Finance ───────────────────────────────────────────────────────────────
  // Farm credit & risk (owner, 14 Dec 2026): the farm-risk checks, with the PDF report and the data (FarmRiskPage).
  'farm-risk': {
    glossary: RISK_WORDS,
    title: 'Farm credit & risk',
    subtitle: 'Know each farm before you lend or grant',
    overviewTitle: 'Farm credit & risk',
    overviewText: 'For each farm behind a loan or grant: real and farmed, crop, irrigation, flood, fire, drought and security risk, and the harvest follow-up.',
    sidebar: [{ id: 'farm-risk', label: 'Farm checks' }],
    analytics: [],
    topTabs: [{ id: 'monitor', label: 'Checks' }, { id: 'tasks', label: 'Tasks' }],
  },

  // ── Field advisory ────────────────────────────────────────────────────────
  'advisor': {
    title: 'Farm AI advisor',
    subtitle: 'Weather and advice per field',
    overviewTitle: 'Advisory overview',
    overviewText: 'Crop condition, water and weather, turned into advice for each field.',
    advice: {
      title: 'This week',
      text: 'What to do in each field this week, most urgent first, with the reason behind it.',
    },
    sidebar: [
      { id: 'advice', label: 'This week' },
      { id: 'analytics', label: 'Overview' },
      { id: 'crop-health', label: 'Crop condition' },
      { id: 'moisture-content', label: 'Water' },
      { id: 'climate', label: 'Weather' },
      { id: 'alerts', label: 'Advisories' },
    ],
    analytics: [
      { id: 'overview', label: 'Overview' },
      { id: 'vigor-health', label: 'Crop growth' },
      { id: 'moisture-et', label: 'Water use' },
      { id: 'water-management', label: 'Irrigation' },
    ],
    topTabs: CORE_TABS,
  },

  // ── Smallholder (opened from the Smallholder hub) ─────────────────────────
  'smallholder-members': {
    title: 'Members and parcels',
    subtitle: 'Smallholder',
    overviewTitle: 'Member parcels',
    overviewText: 'Every member parcel on the map, with its condition from satellite.',
    sidebar: [
      { id: 'members', label: 'Members and parcels' },
      { id: 'forms', label: 'Registration forms' },
      { id: 'submissions', label: 'Answers to review' },
      { id: 'intelligence-layers', label: 'Parcel map' },
    ],
    analytics: [{ id: 'overview', label: 'Overview' }],
    topTabs: CORE_TABS,
  },
  'group-monitoring': {
    title: 'Farm monitoring',
    subtitle: 'Smallholder',
    overviewTitle: 'Member farms',
    overviewText: 'How member farms are doing across groups, from satellite, and which ones need a visit.',
    sidebar: [
      { id: 'analytics', label: 'Overview' },
      { id: 'crop-health', label: 'Crop health' },
      { id: 'moisture-content', label: 'Water' },
      { id: 'climate', label: 'Weather' },
      { id: 'alerts', label: 'Alerts' },
    ],
    analytics: [
      { id: 'overview', label: 'Overview' },
      { id: 'vigor-health', label: 'Crop health' },
      { id: 'moisture-et', label: 'Water' },
    ],
    topTabs: CORE_TABS,
  },
  'carbon-groups': {
    glossary: CARBON_WORDS, glossaryGroups: CARBON_GROUPS,
    title: 'Group carbon',
    subtitle: 'Smallholder',
    overviewTitle: 'Group carbon',
    overviewText: 'Member farms, vegetation and land-use change behind the carbon estimate for each group.',
    sidebar: [
      { id: 'group-carbon', label: 'Carbon by group' },
      // A project for the members, built like FAO EX-ACT, counted member by member (owner, 25 Dec 2026).
      { id: 'group-balance', label: 'Project balance' },
      { id: 'analytics', label: 'Overview' },
      { id: 'crop-health', label: 'Farm condition' },
      { id: 'land-restoration', label: 'Land-use change' },
      { id: 'alerts', label: 'Alerts' },
      { id: 'carbon-help', label: 'Help and FAQ' },
    ],
    analytics: [
      { id: 'overview', label: 'Overview' },
      { id: 'vigor-health', label: 'Biomass and growth' },
    ],
    topTabs: CORE_TABS,
  },
  'smallholder-eudr': {
    glossary: EUDR_WORDS,
    title: 'EUDR passport',
    subtitle: 'Smallholder',
    overviewTitle: 'Member parcels',
    overviewText: 'Member parcels and forest-cover change since 31 December 2020.',
    // The passport first (23 Dec 2026): this service is about members, and opening on file uploads made it look like
    // the EUDR check (it opened on EUDR checks from 8 Dec). Uploads stay one click away and can be brought into the
    // register from the passport or from the upload itself.
    // The passport stays first (23 Dec 2026); its overview of members and parcels follows (owner, 24 Dec 2026).
    sidebar: [
      { id: 'eudr-passport', label: 'EUDR passport' },
      { id: 'analytics', label: 'Overview' },
      { id: 'members', label: 'Members and parcels' },
      { id: 'screen', label: 'EUDR checks (files)' },
      { id: 'eudr-help', label: 'Help and FAQ' },
      { id: 'alerts', label: 'Deforestation alerts' },
    ],
    analytics: [{ id: 'overview', label: 'Overview' }],
    topTabs: EUDR_TABS,
  },

  // ── Engine ────────────────────────────────────────────────────────────────
  'rs-drone': {
    title: 'Drone surveys',
    subtitle: 'Drone imagery with satellite context',
    overviewTitle: 'Survey overview',
    overviewText: 'Detailed drone surveys, next to the latest satellite view of the same fields.',
    sidebar: [
      { id: 'analytics', label: 'Overview' },
      { id: 'crop-health', label: 'Canopy problems' },
      { id: 'alerts', label: 'Survey alerts' },
    ],
    analytics: [{ id: 'overview', label: 'Overview' }],
    topTabs: CORE_TABS,
  },
};

