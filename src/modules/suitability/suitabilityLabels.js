/** Plain words for suitability classes and run status, and the crops (identity only). */

// hex: the class colours of the maps and the report (report_engine/suitability.py CLASS_WORDS).
export const CLASSES = [
  { key: 'S1', label: 'Well suited', tone: 'good', bar: 'bg-green-700', hex: '#2E7D32' },
  { key: 'S2', label: 'Suited', tone: 'good', bar: 'bg-green-400', hex: '#7CB342' },
  { key: 'S3', label: 'Marginal', tone: 'warning', bar: 'bg-amber-400', hex: '#FBC02D' },
  { key: 'N', label: 'Not suited', tone: 'critical', bar: 'bg-red-500', hex: '#C62828' },
];
const EXTRA = { N1: 'Not suited now (fixable with investment)', N2: 'Not suited' };
export const classLabel = (k) => EXTRA[k] || CLASSES.find((c) => c.key === k)?.label || k || '—';
export const classTone = (k) => (String(k).startsWith('N') ? 'critical' : CLASSES.find((c) => c.key === k)?.tone || 'neutral');

export const RUN_STATUS = {
  completed: ['Ready', 'good'],
  done: ['Ready', 'good'],
  running: ['Running', 'info'],
  queued: ['Waiting', 'warning'],
  pending_pipeline_execution: ['Waiting for the pipeline', 'warning'],
  failed: ['Failed', 'critical'],
};
export const runStatus = (s) => RUN_STATUS[s] || [s || 'Unknown', 'neutral'];
export const isFinished = (s) => ['completed', 'done', 'failed'].includes(s);

// Thresholds, variants and advice come from Admin → Map classes and suitability;
// only names and photos live here.
export const CROPS = [
  { id: 'oil_palm', admin: 'ffb', name: 'Oil palm', photo: '/crops/oil_palm.webp' },
  { id: 'cocoa', admin: 'cocoa', name: 'Cocoa', photo: '/crops/cocoa.webp' },
  { id: 'rubber', admin: 'rubber', name: 'Rubber', photo: '/crops/rubber.webp' },
  { id: 'cashew', admin: 'cashew', name: 'Cashew', photo: '/crops/cashew.webp' },
  { id: 'maize', admin: 'maize', name: 'Maize', photo: '/crops/maize.webp' },
  { id: 'rice', admin: 'rice', name: 'Rice', photo: '/crops/rice.webp' },
  { id: 'cassava', admin: 'cassava', name: 'Cassava', photo: '/crops/cassava.webp' },
  { id: 'sugarcane', admin: 'sugarcane', name: 'Sugarcane', photo: '/crops/sugarcane.webp' },
  // Limits from FAO EcoCrop (docs/services/suitability-ecocrop-crops.md); photos from Wikimedia Commons (public/crops/CREDITS.md).
  { id: 'millet', admin: 'millet', name: 'Millet (pearl)', photo: '/crops/millet.webp' },
  { id: 'sorghum', admin: 'sorghum', name: 'Sorghum', photo: '/crops/sorghum.webp' },
  { id: 'ginger', admin: 'ginger', name: 'Ginger', photo: '/crops/ginger.webp' },
  { id: 'cowpea', admin: 'cowpea', name: 'Cowpea', photo: '/crops/cowpea.webp' },
  { id: 'groundnut', admin: 'groundnut', name: 'Groundnut', photo: '/crops/groundnut.webp' },
  { id: 'soybean', admin: 'soybean', name: 'Soybean', photo: '/crops/soybean.webp' },
  { id: 'yam', admin: 'yam', name: 'Yam (white)', photo: '/crops/yam.webp' },
  { id: 'sesame', admin: 'sesame', name: 'Sesame', photo: '/crops/sesame.webp' },
];
export const cropName = (id) => CROPS.find((c) => c.id === id || c.admin === id)?.name || id;

/** Which admin advice applies to a limiting factor. */
export function adviceFor(factor, actions = {}) {
  const f = String(factor || '').toLowerCase();
  if (/slope|terrain/.test(f)) return actions.slope;
  if (/rain|dry season|water deficit|drought/.test(f)) return actions.rainfall;
  if (/ph|acid|soil|texture|depth/.test(f)) return actions.soil_ph;
  if (/flood|waterlog|drain/.test(f)) return actions.drainage;
  if (/forest|eudr|tree cover|loss/.test(f)) return actions.forest;
  if (/elevation|temp|heat/.test(f)) return actions.elevation;
  if (/distance to water|water body|riparian/.test(f)) return actions.water_access;
  return null;
}

/** '1 day', '3 days', or 'today' for the last day of a share link. */
export const daysLeftText = (n) => { const d = Number(n); return !Number.isFinite(d) ? '' : d <= 0 ? 'today' : d === 1 ? '1 day' : `${d} days`; };
