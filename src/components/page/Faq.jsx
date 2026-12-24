/**
 * The one way questions are shown, on the public pages and in the portal (owner, 24 Dec 2026: "those are too long, they
 * need to be well managed, collapsible as much as possible, across all FAQs"). Everything starts closed, opening one row
 * closes the one before it, and a long list is folded into topics. Keep an answer to one to three short sentences.
 *   <Faq items={[[question, answer], ...]} />            a short list; past six, four show and a button opens the rest
 *   <Faq topics={[{ id, title, items }, ...]} />         a long list, by topic
 */
import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

const SHOWN = 4;

/** When a longer row above closes, the row just opened could slide off the screen: keep its title in view. */
const keepInView = (e) => {
  if (e.target === e.currentTarget && e.currentTarget.open) e.currentTarget.firstElementChild?.scrollIntoView({ block: 'nearest' });
};

/** One row that opens. Rows with the same `group` open one at a time (the browser's own exclusive <details>). */
export function Fold({ id, group, title, note, large = false, children }) {
  return (
    <details id={id} name={group} onToggle={keepInView} className="scroll-mt-24">
      <summary className={`flex scroll-mt-24 cursor-pointer list-none items-center justify-between gap-4 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-green-600 [&::-webkit-details-marker]:hidden [details[open]>&>svg]:rotate-180 ${large ? 'py-4' : 'py-3'}`}>
        <span className="min-w-0">
          <span className={`block font-semibold text-gray-900 ${large ? 'text-base' : 'text-sm sm:text-[15px]'}`}>{title}</span>
          {note && <span className="mt-0.5 block text-sm text-gray-500">{note}</span>}
        </span>
        <ChevronDown size={17} className="shrink-0 text-gray-500 transition-transform" aria-hidden="true" />
      </summary>
      {children}
    </details>
  );
}

function Questions({ items, all = false }) {
  const group = useId();
  const [more, setMore] = useState(false);
  const cut = !all && !more && items.length > SHOWN + 1;
  return (
    <>
      <div className="divide-y divide-gray-100">
        {(cut ? items.slice(0, SHOWN) : items).map(([q, a]) => (
          <Fold key={q} group={group} title={q}>
            <p className="max-w-3xl pb-4 text-sm leading-relaxed text-gray-600">{a}</p>
          </Fold>
        ))}
      </div>
      {cut && (
        <button type="button" onClick={() => setMore(true)} className="py-3 text-sm font-semibold text-green-800 hover:underline">
          Show {items.length - SHOWN} more questions
        </button>
      )}
    </>
  );
}

export default function Faq({ items, topics, all = false }) {
  const group = useId();
  if (!topics) return <div className="border-y border-gray-100"><Questions items={items} all={all} /></div>;
  return (
    <div className="divide-y divide-gray-200 border-y border-gray-200">
      {topics.map((t) => (
        <Fold key={t.title} id={t.id} group={group} large title={t.title} note={`${t.items.length} questions`}>
          <div className="pb-3 pl-4 sm:pl-6"><Questions items={t.items} all /></div>
        </Fold>
      ))}
    </div>
  );
}
