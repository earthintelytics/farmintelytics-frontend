/** Helpers of the custom suitability settings (factors, weights, thresholds): validation and the request body. */
export const BANDS = [
  { key: 'S1', label: 'S1 (Optimal)', tone: 'text-emerald-700' },
  { key: 'S2', label: 'S2 (Suitable)', tone: 'text-lime-700' },
  { key: 'S3', label: 'S3 (Marginal)', tone: 'text-amber-700' },
  { key: 'N', label: 'N (Unsuitable)', tone: 'text-red-700' },
];

/**
 * Validates custom factor selection, weights (must sum to 100%), and S1/S2/S3/N threshold bounds.
 * Returns { valid, errors, fieldErrors, weightSumPct }.
 */
export function validateCustomConfig(factors, config, irrigated = false) {
  const errors = [];
  const fieldErrors = {};
  if (!Array.isArray(factors) || !factors.length) {
    return { valid: true, errors: [], fieldErrors: {}, weightSumPct: 100 };
  }

  const selected = factors.filter((f) => config.selected[f.id]);
  if (selected.length === 0) {
    errors.push('Select at least one factor to include in the suitability analysis.');
  }

  const active = selected.filter((f) => !(irrigated && f.climate));
  if (selected.length > 0 && active.length === 0) {
    errors.push('When irrigated is enabled, select at least one non-climate factor (e.g. slope, soil pH, temperature).');
  }

  let weightSumPct = 0;
  for (const f of active) {
    const rawW = Number(config.weights[f.id]);
    if (!Number.isFinite(rawW) || rawW <= 0 || rawW > 100) {
      fieldErrors[f.id] = 'Weight must be between 1% and 100%.';
      errors.push(`${f.label}: weight must be between 1% and 100%.`);
    } else {
      weightSumPct += rawW;
    }
  }
  weightSumPct = Math.round(weightSumPct * 10) / 10;

  if (active.length > 0 && (weightSumPct < 99 || weightSumPct > 101)) {
    errors.push(`Active factor weights must sum to 100% (currently ${weightSumPct}%). Use "Balance to 100%" or adjust the weights.`);
  }

  for (const f of selected) {
    const bands = config.thresholds[f.rule_key];
    if (!bands) continue;
    for (const { key } of BANDS) {
      const pair = bands[key];
      if (!Array.isArray(pair) || pair.length !== 2) {
        fieldErrors[f.id] = `${key} range is incomplete.`;
        errors.push(`${f.label} (${key}): enter both min and max.`);
        continue;
      }
      const lo = Number(pair[0]);
      const hi = Number(pair[1]);
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
        fieldErrors[f.id] = `${key} must be numeric.`;
        errors.push(`${f.label} (${key}): min and max must be valid numbers.`);
      } else if (lo > hi) {
        fieldErrors[f.id] = `${key}: min (${lo}) cannot exceed max (${hi}).`;
        errors.push(`${f.label} (${key}): minimum (${lo}) cannot be greater than maximum (${hi}).`);
      } else if (lo < f.min || hi > f.max) {
        fieldErrors[f.id] = `${key}: must be within ${f.min}–${f.max} ${f.unit}.`;
        errors.push(`${f.label} (${key}): values must stay within ${f.min}–${f.max} ${f.unit}.`);
      }
    }
  }

  return { valid: errors.length === 0, errors, fieldErrors, weightSumPct };
}

/**
 * Builds the initial editable state from backend crop defaults.
 */
export function buildInitialCustomConfig(factors = []) {
  const selected = {};
  const weights = {};
  const thresholds = {};
  for (const f of factors) {
    selected[f.id] = Boolean(f.default_selected);
    weights[f.id] = Math.round((Number(f.default_weight) || 0) * 1000) / 10; // store as %
    thresholds[f.rule_key] = {
      S1: [...(f.default_thresholds?.S1 || [0, 0])],
      S2: [...(f.default_thresholds?.S2 || [0, 0])],
      S3: [...(f.default_thresholds?.S3 || [0, 0])],
      N: [...(f.default_thresholds?.N || [0, 0])],
    };
  }
  return { selected, weights, thresholds };
}

/**
 * Converts UI state into the exact payload fields expected by POST /suitability/runs.
 */
export function serializeCustomConfig(factors, config, irrigated = false) {
  const selected_factors = factors.filter((f) => config.selected[f.id]).map((f) => f.id);
  const active = factors.filter((f) => config.selected[f.id] && !(irrigated && f.climate));
  const total = active.reduce((acc, f) => acc + (Number(config.weights[f.id]) || 0), 0) || 100;
  const mcda_weights = {};
  for (const f of active) {
    mcda_weights[f.id] = Math.round(((Number(config.weights[f.id]) || 0) / total) * 10000) / 10000;
  }
  const custom_thresholds = {};
  for (const f of factors) {
    if (!config.selected[f.id]) continue;
    const b = config.thresholds[f.rule_key];
    if (!b) continue;
    custom_thresholds[f.rule_key] = {
      S1: [Number(b.S1[0]), Number(b.S1[1])],
      S2: [Number(b.S2[0]), Number(b.S2[1])],
      S3: [Number(b.S3[0]), Number(b.S3[1])],
      N: [Number(b.N[0]), Number(b.N[1])],
    };
  }
  return { use_custom_config: true, selected_factors, mcda_weights, custom_thresholds };
}

