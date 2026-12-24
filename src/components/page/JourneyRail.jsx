/**
 * Where a piece of work stands, as one line of numbered steps joined by a track that fills as the steps are done
 * (owner, 23 Dec 2026: pages should flow like the approved story style, not stand as boxes). No boxes, no pills:
 * a number, a word, a figure and the track. Each step: { label, value, text, state: 'done' | 'now' | 'todo', onClick }.
 */
export default function JourneyRail({ steps, label = 'Where it stands' }) {
  // The track fills over the steps done in a row from the first: a later step done early does not skip one left to do.
  const firstOpen = steps.findIndex((s) => s.state !== 'done');
  const doneUpTo = firstOpen === -1 ? steps.length : firstOpen;
  const fill = steps.length > 1 ? Math.min(100, (Math.max(0, doneUpTo - 0.5) / (steps.length - 1)) * 100) : 0;
  return (
    <nav aria-label={label} className="relative">
      {/* The track behind the numbers, filled up to the last step done. */}
      <div aria-hidden="true" className="absolute left-0 right-0 top-[11px] hidden h-[3px] rounded bg-gray-100 md:block" />
      <div aria-hidden="true" className="absolute left-0 top-[11px] hidden h-[3px] rounded bg-[var(--brand-primary)] transition-[width] duration-700 ease-out md:block" style={{ width: `${fill}%` }} />
      <ol className="relative grid grid-cols-2 gap-x-6 gap-y-5 md:gap-y-0 md:[grid-template-columns:repeat(var(--steps),minmax(0,1fr))]" style={{ '--steps': steps.length }}>
        {steps.map((s, i) => {
          const Tag = s.onClick ? 'button' : 'div';
          return (
            <li key={s.label} className="min-w-0">
              <Tag type={s.onClick ? 'button' : undefined} onClick={s.onClick} aria-current={s.state === 'now' ? 'step' : undefined}
                className={`group block w-full min-w-0 text-left ${s.onClick ? 'cursor-pointer' : ''}`}>
                <span className={`relative inline-flex h-6 items-center bg-white pr-2 font-mono text-xs font-semibold ${s.state === 'todo' ? 'text-gray-400' : 'text-[var(--brand-primary-dark)]'}`}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className={`mt-2 block text-sm font-semibold ${s.state === 'todo' ? 'text-gray-500' : 'text-gray-900'} ${s.onClick ? 'group-hover:text-[var(--brand-primary-dark)]' : ''}`}>{s.label}</span>
                {s.value != null && <span className="mt-0.5 block font-display text-2xl font-semibold tabular-nums text-gray-900">{s.value}</span>}
                {s.text && <span className="mt-0.5 block text-xs leading-snug text-gray-500">{s.text}</span>}
              </Tag>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
