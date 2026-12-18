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
/** The satellite result, and for one to review or failed, its reason in a few words (owner, 18 Dec 2026: "Needs review" is
 *  not an issue in itself, so say why). [words, colour class] */
export function satWord(status, reason = '') {
  const [w, tone] = word(DEFO, status);
  if (status !== 'review' && status !== 'fail') return [w, tone];
  const r = String(reason || '');
  const m = /([\d.]+) ha of land that was forest/.exec(r);
  const why = r.includes('protected areas were not checked') ? 'protected areas not checked'
    : r.includes('touches a protected area') ? 'touches a protected area'
      : /built up/i.test(r) ? 'mostly built up'
        : m ? `${m[1]} ha of 2020 forest lost` : '';
  return [why ? `${w}: ${why}` : w, tone];
}
export const naira = (minor) => `₦${((minor || 0) / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
export const num = (n) => (n ?? 0).toLocaleString('en-NG');
// What a ground visit found (the review page and the field app).
export const FINDINGS = [
  ['', 'What was found'],
  ['shaded_cocoa_before_2021', 'Crop under shade trees, planted before 2021'],
  ['crop_before_2021', 'Crop planted before 2021, no forest cleared'],
  ['cleared_after_2020', 'Forest cleared after 2020'],
  ['not_the_plot', 'The mapped boundary is wrong'],
  ['other', 'Something else (say in the note)'],
];
