/**
 * "Help and FAQ" of the carbon services (owner, 26 Dec 2026: "I don't understand how it works and how we run it"):
 * built like the EUDR Help page (EudrHelpPage), a short list of rows that open, then the questions by topic with one
 * search. The words themselves are in the Glossary (carbonGlossary.js); this page says how the service works, who does
 * what, how the numbers are worked out, what the client receives and what is counted. Content: carbonHelpData.js.
 */
import { useMemo, useState } from 'react';
import { Check, Minus, Search } from 'lucide-react';
import Faq, { Fold } from '../../components/page/Faq';
import { CARBON_HELP, CARBON_SERVICES, CARBON_TOPICS } from './carbonHelpData';

/** Terms and their explanations: the term on the left, the text on the right, a hairline between rows. */
const Rows = ({ items, icon: Icon, tone = 'text-green-800' }) => (
  <dl className="divide-y divide-gray-200">
    {items.map(([t, d]) => (
      <div key={t} className="grid gap-1 py-3 text-sm sm:grid-cols-[14rem_1fr] sm:gap-8">
        <dt className="flex items-start gap-2 font-semibold text-gray-900">{Icon && <Icon size={17} className={`mt-0.5 shrink-0 ${tone}`} aria-hidden="true" />}{t}</dt>
        <dd className="leading-relaxed text-gray-700">{d}</dd>
      </div>
    ))}
  </dl>
);

/** Numbered steps side by side. */
const Numbered = ({ items }) => (
  <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
    {items.map(([t, d], i) => (
      <li key={t}>
        <p className="font-display text-2xl font-semibold tabular-nums text-[#F2B233]">{String(i + 1).padStart(2, '0')}</p>
        <p className="mt-1 text-sm font-semibold text-gray-900">{t}</p>
        <p className="mt-1 text-sm leading-relaxed text-gray-700">{d}</p>
      </li>
    ))}
  </ol>
);

/** The three services in one table, the one being read marked. */
const Services = ({ current }) => (
  <div className="fi-table-wrap">
    <table className="fi-table">
      <thead><tr><th>Service</th><th>The question it answers</th><th>For</th><th>Who runs it</th></tr></thead>
      <tbody>
        {CARBON_SERVICES.map(([name, question, forWhom, runs]) => (
          <tr key={name} className="align-top">
            <td className="font-semibold text-gray-900">{name}{name === current && <span className="block text-xs font-normal text-gray-500">This service</span>}</td>
            <td className="text-sm text-gray-700">{question}</td>
            <td className="text-sm text-gray-700">{forWhom}</td>
            <td className="text-sm text-gray-700">{runs}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const TITLES = { 'carbon-estimator': 'Carbon estimator', 'carbon-groups': 'Group carbon', 'carbon-ffb': 'Estate carbon' };

export default function CarbonHelpPage({ service = 'carbon-estimator' }) {
  const help = CARBON_HELP[service] || CARBON_HELP['carbon-estimator'];
  const topics = useMemo(() => help.topics.map((id) => CARBON_TOPICS[id]), [help]);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const found = useMemo(() => topics.flatMap((t) => t.items).filter(([qq, a]) => `${qq} ${a}`.toLowerCase().includes(needle)), [topics, needle]);

  const guide = [
    ['cb-how', 'How it works', 'Four steps, from the start to the result', <Numbered items={help.steps} />],
    ['cb-roles', 'Who does what', 'Our team and the client', <Rows items={help.roles} />],
    ['cb-services', 'The three carbon services', 'Which one answers which question', <Services current={TITLES[service]} />],
    ...(help.numbers ? [['cb-numbers', 'How the balance is worked out', 'In five lines; each word is in the Glossary', <Rows items={help.numbers} />]] : []),
    ...(help.stock ? [['cb-stock', service === 'carbon-groups' ? 'How Carbon by group is worked out' : 'How the carbon is worked out', 'The crop, the roots and the soil', <Rows items={help.stock} />]] : []),
    ['cb-receive', 'What the client receives', 'Pages, report and workbook', <Rows items={help.receive} />],
    ['cb-covers', 'What is counted', 'And what is not', (
      <div className="space-y-4">
        <Rows items={help.covers} icon={Check} />
        <div>
          <p className="text-sm font-semibold text-gray-500">Not counted</p>
          <Rows items={help.not} icon={Minus} tone="text-gray-500" />
        </div>
      </div>
    )],
  ];

  return (
    <div className="pb-16">
      <header className="bg-gray-50 px-4 py-8 sm:px-10">
        <h1 className="font-display text-3xl font-semibold text-gray-900">Help and FAQ</h1>
        <p className="mt-2 max-w-3xl text-gray-700">{help.intro}</p>
        <label className="mt-5 flex max-w-xl items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 py-2.5">
          <Search size={17} className="text-gray-400" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the questions" className="w-full bg-transparent text-sm outline-none" aria-label="Search the questions" />
        </label>
      </header>

      <div className="max-w-5xl space-y-10 px-4 pt-8 sm:px-10">
        {needle ? (
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-gray-900">{found.length} {found.length === 1 ? 'question' : 'questions'} for “{q.trim()}”</h2>
            {found.length === 0 ? <p className="text-sm text-gray-600">No question matches. Try another word, look in the Glossary, or clear the search.</p> : <Faq items={found} all />}
            <button type="button" onClick={() => setQ('')} className="text-sm font-semibold text-green-800 hover:underline">Clear the search</button>
          </section>
        ) : (
          <>
            <section className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-gray-900">How {TITLES[service] || 'it'} works</h2>
              <div className="divide-y divide-gray-200 border-y border-gray-200">
                {guide.map(([id, title, note, body]) => (
                  <Fold key={id} id={id} group="carbon-guide" large title={title} note={note}><div className="pb-6 pt-1">{body}</div></Fold>
                ))}
              </div>
            </section>
            <section className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-gray-900">Questions and answers</h2>
              <Faq topics={topics} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
