// Photo per crop and service (compressed WebP in /public/crops), shared by
// the hub cards and the admin onboarding cards so both show the same picture.
export const CROP_PHOTOS = {
  ffb: '/crops/oil_palm.webp', maize: '/crops/maize.webp', rice: '/crops/rice.webp', cassava: '/crops/cassava.webp',
  cocoa: '/crops/cocoa.webp', sugarcane: '/crops/sugarcane.webp', cashew: '/crops/cashew.webp', rubber: '/crops/rubber.webp',
};

export const SERVICE_PHOTOS = {
  'carbon-ffb': '/crops/estate_carbon.webp', 'carbon-groups': '/crops/group_carbon.webp',
  'forestry-intel': '/crops/forestry.webp', 'carbon-estimator': '/crops/estimator.webp',
  'land-restoration': '/crops/restoration.webp', 'eudr-check': '/crops/eudr.webp',
  advisor: '/crops/advisor.webp',
  'smallholder-members': '/crops/smallholder.webp',
  'group-monitoring': '/crops/advisor.webp', 'smallholder-eudr': '/crops/eudr.webp',
  'rs-drone': '/crops/drone.webp',
  'ffb-counter': '/crops/oil_palm.webp',
  'farm-risk': '/crops/rice.webp',
};

// Services an organisation can be given at onboarding, grouped as on the hub.
// Crop suitability is a FarmIntelytics team tool and is never granted.
export const SERVICE_GROUPS = [
  { id: 'sustainability', label: 'ESG & Compliance', services: [
    { id: 'carbon-ffb', label: 'Estate carbon', desc: 'Carbon stock and land-use change for estates' },
    { id: 'forestry-intel', label: 'Forestry intelligence', desc: 'Forest cover, condition and disturbance' },
    // The Carbon estimator is the team's tool since 26 Dec 2026 (team hub, like crop suitability): not given to clients.
    { id: 'land-restoration', label: 'Land restoration', desc: 'Restoration zones and recovery' },
    { id: 'eudr-check', label: 'EUDR check', desc: 'Deforestation proof for your farm' },
  ] },
  // Finance: it runs on the organisation's API account and farm-risk plan, made when the service is given.
  { id: 'finance', label: 'Finance', services: [
    { id: 'farm-risk', label: 'Farm credit & risk', desc: 'Each farm behind a loan or grant: real and farmed, crop, irrigation, disaster and security risk, harvest follow-up' },
  ] },
  { id: 'field-advisory', label: 'Field advisory', services: [
    { id: 'advisor', label: 'Farm AI advisor', desc: 'Weather and advice per field' },
  ] },
  { id: 'engine', label: 'Engine', services: [
    { id: 'rs-drone', label: 'Drone surveys', desc: 'Drone imagery with satellite context' },
  ] },
  { id: 'smallholder', label: 'Smallholder', services: [
    { id: 'smallholder-members', label: 'Members and parcels', desc: 'Registration forms the co-op designs, the member and parcel register, parcel checks' },
    { id: 'group-monitoring', label: 'Farm monitoring', desc: 'Each member farm from satellite' },
    { id: 'carbon-groups', label: 'Group carbon', desc: 'Carbon estimate per group and member' },
    // Switched on by our team at onboarding (owner, 26 Dec 2026); it works with Group carbon.
    { id: 'carbon-survey', label: 'Carbon survey app', desc: 'The carbon field survey farm by farm in the phone app, for Group carbon (tick Group carbon too)' },
    { id: 'smallholder-eudr', label: 'EUDR passport', desc: 'Location and deforestation check per member' },
  ] },
  { id: 'management', label: 'Management', services: [
    { id: 'ffb-counter', label: 'Plantation360', desc: 'Full plantation management and monitoring: fresh fruit bunches counted per block at harvest, with 9-layer anti-fraud verification' },
  ] },
  // The public API: switching it on makes the organisation an API client (wallet, keys) on the product's plan.
  { id: 'api', label: 'API', services: [
    { id: 'eudr-api', label: 'EUDR check API', desc: 'The EUDR check from the client\'s own software, charged per hectare from a prepaid wallet' },
    { id: 'suitability-api', label: 'Crop suitability API', desc: 'Crop suitability from the client\'s own software, charged per hectare' },
    { id: 'carbon-api', label: 'Carbon accounting API', desc: 'Carbon accounting from the client\'s own software, charged per hectare' },
    { id: 'farm-api', label: 'Farm credit & risk API', desc: 'Farm credit & risk from the client\'s own software, charged per hectare' },
  ] },
  // Platforms built for one organisation and hosted on the hub (their own name, menu and pages).
  { id: 'platforms', label: 'Managed platforms', services: [
    { id: 'platform-gwon', label: 'GreenWall Observatory Nigeria (GWON)', desc: 'The Great Green Wall monitoring and results platform, for NAGGW' },
  ] },
];

// Packages: one click grants a set of services (e.g. Sustainable Land Management).
export const SERVICE_PACKAGES = [
  { id: 'slm', label: 'SLM programme', desc: 'Sustainable Land Management: restoration and advisor', services: ['land-restoration', 'advisor'] },
  { id: 'eudr-supply', label: 'EUDR supply chain', desc: 'EUDR check and evidence pack', services: ['eudr-check'] },
  { id: 'smallholder', label: 'Smallholder co-operative', desc: 'Members and parcels, field monitoring, group carbon and EUDR passport', services: ['smallholder-members', 'group-monitoring', 'carbon-groups', 'smallholder-eudr'] },
];
