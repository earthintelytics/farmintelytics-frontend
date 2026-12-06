/** The same words and colours for EUDR results everywhere (batches, farms, reports). */
export const DEFO = {
  pass: ['No deforestation', 'text-[var(--brand-primary-dark)]'],
  review: ['Needs review', 'text-amber-700'],
  fail: ['Deforestation found', 'text-red-700'],
  not_requested: ['Not chosen', 'text-gray-500'],
  not_checked: ['Being checked', 'text-gray-500'],
  waiting: ['Waiting', 'text-gray-500'],
  failed: ['Check failed', 'text-red-700'],
};
export const LEGAL = {
  pass: ['Pass', 'text-[var(--brand-primary-dark)]'],
  na: ['Not applicable', 'text-gray-600'],
  verify: ['To verify', 'text-sky-700'],
  flag: ['To fix', 'text-amber-700'],
  critical: ['Critical', 'text-red-700'],
};
export const word = (map, k, fallback = '—') => map[k] || [fallback, 'text-gray-500'];
export const naira = (minor) => `₦${((minor || 0) / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
export const num = (n) => (n ?? 0).toLocaleString('en-NG');
