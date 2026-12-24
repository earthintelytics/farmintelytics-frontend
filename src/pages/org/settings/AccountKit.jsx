/**
 * The building blocks of the Account pages (owner, 24 Dec 2026: "redesign to look like the global standard"): each
 * page is plain sections one under the other, divided by a line, never outlined boxes; each section has a title, one
 * line on what it is for, and its actions on the right. Colour only in deep green (no faint green washes).
 * Same names as the admin console's Card and CardHeader, so a card switches by its import alone.
 */

/** A section of an Account page: no outline; a line above it when another section comes before. Inner `p-6` blocks
 *  written for outlined cards lose their side padding here, so everything lines up with the title. */
export const Card = ({ className = '', children }) => (
  <section className={`border-t border-gray-200 pt-8 first:border-t-0 first:pt-0 [&>.p-6]:px-0 [&>.p-6]:pb-0 [&>.p-6]:pt-5 ${className.replace(/\bp-6\b/g, '')}`}>
    {children}
  </section>
);

/** A section's title, its one line of explanation and its actions. */
export const CardHeader = ({ title, text, actions }) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
    <div className="min-w-0">
      <h2 className="font-display text-xl font-semibold text-gray-900">{title}</h2>
      {text && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-gray-600">{text}</p>}
    </div>
    {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

/** One figure: a label, the value, one line under it. The main figure is on deep green. */
// A figure is never cut off (24 Dec 2026: a wallet of ₦1,002,621,521.53 showed as "₦1,002,621,..."): a long value
// steps down in size and the line under it wraps.
const valueSize = (v) => {
  const n = typeof v === 'string' || typeof v === 'number' ? String(v).length : 0;
  return n > 16 ? 'text-base' : n > 12 ? 'text-xl' : 'text-2xl';
};
export const Figure = ({ label, value, sub, tip, main = false, children }) => (
  <div className={`min-w-0 rounded-2xl p-5 ${main ? 'bg-[var(--brand-forest)] text-white' : 'bg-gray-50'}`}>
    <p className={`flex items-center gap-1.5 text-xs font-semibold ${main ? 'text-white/80' : 'text-gray-600'}`}>{label}{tip}</p>
    <p className={`mt-1 whitespace-nowrap font-display ${valueSize(value)} font-semibold leading-tight tabular-nums ${main ? 'text-white' : 'text-gray-900'}`}>{value}</p>
    {sub && <p className={`mt-1 text-xs leading-snug ${main ? 'text-white/80' : 'text-gray-600'}`}>{sub}</p>}
    {children}
  </div>
);
