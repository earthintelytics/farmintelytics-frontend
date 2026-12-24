import { ArrowRightCircle, CheckCircle2, Circle } from 'lucide-react';

/**
 * Where a piece of work stands, as a row of rounded step tiles (owner, 24 Dec 2026: modern, no "8 of 15").
 * Each step: { label, text, done?, total? (a bar), state: 'done' | 'now' | 'todo' | 'info', onClick }.
 */
export default function JourneyRail({ steps, label = 'Where it stands' }) {
  // A modern stepper (owner, 24 Dec 2026: no "8 of 15" lines): each step a rounded tile with its name, a status word
  // and, where it counts plots, a thin bar of how far it has got. The step to do now is solid deep green.
  return (
    <nav aria-label={label}>
      <ol className="grid grid-cols-1 sm:grid-cols-2 gap-3 xl:[grid-template-columns:repeat(var(--steps),minmax(0,1fr))]" style={{ '--steps': steps.length }}>
        {steps.map((s, i) => {
          const Tag = s.onClick ? 'button' : 'div';
          // One step is "now": the first one; a state 'info' is a plain explainer step (no check, no bar).
          const now = s.state === 'now' && i === steps.findIndex((x) => x.state === 'now'), done = s.state === 'done', info = s.state === 'info';
          const pct = s.total ? Math.round((100 * (s.done || 0)) / s.total) : null;
          return (
            <li key={s.label} className="min-w-0">
              <Tag type={s.onClick ? 'button' : undefined} onClick={s.onClick} aria-current={now ? 'step' : undefined}
                className={`flex h-full w-full min-w-0 flex-col gap-2 rounded-2xl px-4 py-3.5 text-left transition-colors ${now ? 'bg-[var(--brand-primary-dark)] text-white' : 'bg-gray-50 hover:bg-gray-100'} ${s.onClick ? 'cursor-pointer' : ''}`}>
                <span className="flex items-center gap-2">
                  {info ? <span className="font-mono text-xs font-semibold text-[var(--brand-primary-dark)]">{String(i + 1).padStart(2, '0')}</span>
                    : done ? <CheckCircle2 size={18} className="shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
                    : now ? <ArrowRightCircle size={18} className="shrink-0 text-white" aria-hidden="true" />
                    : <Circle size={18} className="shrink-0 text-gray-300" aria-hidden="true" />}
                  <span className={`truncate text-sm font-semibold ${now ? 'text-white' : s.state === 'todo' ? 'text-gray-500' : 'text-gray-900'}`}>{s.label}</span>
                  {!info && <span className={`ml-auto text-[11px] font-mono ${now ? 'text-white/80' : 'text-gray-400'}`}>{i + 1}/{steps.length}</span>}
                </span>
                {pct != null && (
                  <span className={`block h-1.5 w-full overflow-hidden rounded-full ${now ? 'bg-white/25' : 'bg-gray-200'}`} aria-hidden="true">
                    <span className={`block h-full rounded-full ${now ? 'bg-white' : 'bg-[var(--brand-primary)]'}`} style={{ width: `${pct}%` }} />
                  </span>
                )}
                {s.text && <span className={`block text-xs leading-snug ${now ? 'text-white/90' : 'text-gray-600'}`}>{s.text}</span>}
              </Tag>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
