import { SERVICE_GROUPS } from '../../../constants/servicePhotos';
import { CROP_LABELS } from '../../components/orgConstants';

// Services a monitoring run produces results for: crop monitoring, the
// sustainability checks and the smallholder parcel services. Not the advisor,
// drone uploads, the member register or internal sub-module ids.
const RUN_SERVICES = new Set(['carbon-ffb', 'forestry-intel', 'carbon-estimator', 'land-restoration', 'eudr-check', 'group-monitoring', 'carbon-groups', 'smallholder-eudr']);
export function runnableServiceOptions(org) {
  return licensedServiceOptions(org).filter((o) => (o.id.startsWith('rs-') && o.id !== 'rs-drone') || RUN_SERVICES.has(o.id));
}

// Services that never use the organisation's estate boundaries: the EUDR check and passport take their plots from
// their own uploads, Farm credit & risk from its own, the member register and the hub have no estates.
export const NEVER_BOUNDARIES = ['eudr-check', 'smallholder-eudr', 'farm-risk', 'smallholder-members', 'smallholder-hub', 'ffb-counter', 'suitability-tool'];

// Services a boundary can be for: licensed services with a plain name that use estate boundaries (old internal module
// ids such as activity-ffb or management-cashew are left out).
export function boundaryServiceOptions(org) {
  return licensedServiceOptions(org).filter((o) => o.label !== o.id && !NEVER_BOUNDARIES.includes(o.id));
}

// The organisation's licensed services, with plain names.
export function licensedServiceOptions(org) {
  const named = Object.fromEntries(SERVICE_GROUPS.flatMap((g) => g.services.map((s) => [s.id, s.label])));
  return (org.allowed_modules || []).map((id) => ({
    id,
    label: named[id] || (id.startsWith('rs-') ? `${CROP_LABELS[id.slice(3)] || id.slice(3)} monitoring` : id),
  }));
}

