import { Check } from 'lucide-react';
import { isShown, typeInfo } from './fieldTypes';

const filled = (v) => !(v == null || v === '' || (Array.isArray(v) && v.length === 0));

/** The form's top-level sections (the six legality categories), each with its questions shown and answered. */
// eslint-disable-next-line react-refresh/only-export-components
export function sectionsOf(fields, answers) {
  const out = [];
  let cur = null;
  fields.forEach((f) => {
    if (typeInfo(f.type).noAnswer) {
      if (!f.subsection) { cur = { id: f.id, label: f.label, total: 0, done: 0 }; out.push(cur); }
      return;
    }
    if (!cur || f.doc_for || !isShown(f, answers)) return;
    cur.total += 1;
    if (filled(answers[f.id])) cur.done += 1;
  });
  return out.filter((s) => s.total);
}

/**
 * The six categories at the top of the form (owner, 7 Dec 2026): where you are, what is done; tap one to go there.
 */
export default function CategoryBar({ sections, current, onPick }) {
  if (sections.length < 2) return null;
  return (
    <nav aria-label="Form sections" className="-mx-1 overflow-x-auto px-1">
      <ol className="flex min-w-max gap-1.5 sm:grid sm:min-w-0" style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }}>
        {sections.map((s, i) => {
          const complete = s.total && s.done === s.total;
          const here = current === s.id;
          const name = s.label.replace(/^\d+\.\s*/, '');
          return (
            <li key={s.id}>
              <button type="button" onClick={() => onPick?.(s.id, i)} title={name} aria-current={here ? 'step' : undefined}
                className={`flex h-full w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${here ? 'border-green-700 bg-green-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${complete ? 'bg-green-700 text-white' : here ? 'bg-green-100 text-green-900' : 'bg-gray-100 text-gray-600'}`}>
                  {complete ? <Check size={12} /> : i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block max-w-[9rem] truncate text-xs font-semibold text-gray-900 sm:max-w-none sm:whitespace-normal sm:leading-tight">{name}</span>
                  <span className="block text-[11px] text-gray-500">{s.done} of {s.total}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
