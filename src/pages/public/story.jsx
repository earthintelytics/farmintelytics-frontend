import { creditFor } from '../landing/components/photoCredits';
import { useSeen } from './useSeen';

/**
 * The story style on the public pages (owner, 23 Dec 2026: "do we have the modern curves, turning, the flows?"),
 * taken from the approved pitch decks: curved edges between bands, a journey of numbered stops on a wave, round
 * photos with a sun-coloured ring, giant figures. No boxes, no outlines, no pills; colours from the tokens, so the
 * dark theme follows by itself. Motion is gentle and stops for people who ask for less motion.
 */

/** A block that rises into place the first time it is seen. */
export function Reveal({ as: Tag = 'div', className = '', delay = 0, children, ...rest }) {
  const [ref, seen] = useSeen(0.15);
  return (
    <Tag ref={ref} className={`fi-reveal ${seen ? 'fi-in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}

/** The curved lower edge of a band (or its upper edge, at="top"): the neighbouring band's colour sweeps over it, with
 *  a thin sun line along the curve. */
export function CurveEdge({ fill = 'var(--surface-page)', line = true, flip = false, at = 'bottom' }) {
  const d = flip
    ? 'M0 26 C 240 72 480 66 720 34 C 970 0 1220 8 1440 58'
    : 'M0 58 C 220 8 470 0 720 34 C 960 66 1200 72 1440 26';
  return (
    <svg aria-hidden="true" viewBox="0 0 1440 90" preserveAspectRatio="none" className={`pointer-events-none absolute inset-x-0 h-12 w-full sm:h-16 lg:h-20 ${at === 'top' ? 'top-0 rotate-180' : 'bottom-0'}`}>
      {line && <path d={d} transform="translate(0 -12)" fill="none" stroke="var(--accent-sun)" strokeWidth="2" vectorEffect="non-scaling-stroke" opacity="0.9" />}
      <path d={`${d} L1440 90 L0 90 Z`} fill={fill} />
    </svg>
  );
}

/** A round photo with a sun-coloured ring a little away from it. */
export function RoundPhoto({ src, alt = '', className = 'h-40 w-40', ring = true }) {
  return (
    // `relative` only when the caller does not place it: Tailwind's `relative` would beat a given `absolute`.
    <span className={`${/\b(absolute|fixed)\b/.test(className) ? '' : 'relative '}inline-block shrink-0 ${className}`}>
      {ring && <span aria-hidden="true" className="absolute -inset-2.5 rounded-full border-2 border-[var(--accent-sun)]" />}
      <img src={src} alt={alt} data-credit={creditFor(src)} loading="lazy" decoding="async" className="relative h-full w-full rounded-full object-cover" />
    </span>
  );
}

/**
 * A journey: numbered stops on a wave that draws itself when seen, the words alternating above and below the line
 * (the approved deck's "solution as a journey"). On a phone, the stops go down the page beside a line.
 * stops: [{ title, text }]. The last stop wears the sun ring: it is where the journey arrives.
 */
export function StoryPath({ stops, label }) {
  const [ref, seen] = useSeen(0.25);
  const n = stops.length;
  const xs = stops.map((_, i) => ((i + 0.5) / n) * 1000);
  const ys = stops.map((_, i) => (i % 2 === 0 ? 150 : 250));
  // A smooth wave through every stop, flat at each stop so the number sits on the line.
  let d = `M0 ${ys[0] + 40} C ${xs[0] / 2} ${ys[0] + 40}, ${xs[0] / 2} ${ys[0]}, ${xs[0]} ${ys[0]}`;
  for (let i = 1; i < n; i += 1) {
    const mid = (xs[i - 1] + xs[i]) / 2;
    d += ` C ${mid} ${ys[i - 1]}, ${mid} ${ys[i]}, ${xs[i]} ${ys[i]}`;
  }
  d += ` C ${(xs[n - 1] + 1000) / 2} ${ys[n - 1]}, ${(xs[n - 1] + 1000) / 2} ${ys[n - 1] - 40}, 1000 ${ys[n - 1] - 40}`;
  const node = (i) => (
    <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-sm font-semibold ${i === n - 1 ? 'bg-[var(--brand-forest)] text-white' : 'bg-[var(--surface-page)] text-[var(--brand-primary-dark)] border-2 border-[var(--brand-primary)]'}`}>
      {i === n - 1 && <span aria-hidden="true" className="absolute -inset-1.5 rounded-full border-2 border-[var(--accent-sun)]" />}
      {String(i + 1).padStart(2, '0')}
    </span>
  );
  return (
    <div ref={ref} aria-label={label} role="list" className={seen ? 'fi-in' : ''}>
      {/* Wide screens: the wave */}
      <div className="relative hidden h-[400px] lg:block">
        <svg aria-hidden="true" viewBox="0 0 1000 400" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <path d={d} fill="none" stroke="var(--band-green-mid)" strokeWidth="3" strokeLinecap="round" pathLength="1" className="fi-draw" />
        </svg>
        {stops.map((s, i) => {
          const up = i % 2 === 0;
          return (
            <div key={s.title} role="listitem" className="fi-reveal absolute flex w-[15%] min-w-[150px] -translate-x-1/2 flex-col items-center text-center"
              style={{ left: `${xs[i] / 10}%`, top: `${(ys[i] / 400) * 100}%`, transitionDelay: `${250 + i * 140}ms` }}>
              <div className="-translate-y-1/2">{node(i)}</div>
              <div className={`absolute left-0 right-0 ${up ? 'bottom-[calc(100%+30px)]' : 'top-[34px]'}`}>
                <p className="font-display text-base font-semibold text-gray-900">{s.title}</p>
                <p className="mt-1 text-sm leading-snug text-gray-600">{s.text}</p>
              </div>
            </div>
          );
        })}
      </div>
      {/* Phones and tablets: down the page */}
      <ol className="relative space-y-7 pl-1 lg:hidden">
        <span aria-hidden="true" className="absolute bottom-4 left-[22px] top-4 w-[3px] rounded bg-[var(--band-green-mid)]" />
        {stops.map((s, i) => (
          <li key={s.title} className="fi-reveal relative flex gap-4" style={{ transitionDelay: `${i * 90}ms` }}>
            {node(i)}
            <div className="pt-1.5">
              <p className="font-display text-base font-semibold text-gray-900">{s.title}</p>
              <p className="mt-1 text-sm leading-snug text-gray-600">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** A giant figure in the sun colour with what it means under it. */
export function BigFigure({ value, label, className = '' }) {
  return (
    <div className={className}>
      <p className="font-display text-5xl font-semibold leading-none tracking-tight text-[var(--accent-sun-text)] sm:text-6xl">{value}</p>
      <p className="mt-3 max-w-xs text-sm leading-snug text-gray-600">{label}</p>
    </div>
  );
}
