/**
 * "Help and FAQ" (EUDR services): one page to read and learn, instead of folded panels on the working pages (owner,
 * 2 Dec 2026). Since 24 Dec 2026 ("too long, collapsible as much as possible") the whole page is a short list of rows
 * that open, how the checks work first and the questions by topic after, with one search over the questions.
 * Keep it in step with pipeline/processing/eudr/plot_check.py and plot_land.py, monitoring/services/eudr_legality.py
 * and monitoring/services/eudr_confidence.py.
 */
import { useEffect, useMemo, useState } from 'react';
import { Check, Minus, Search } from 'lucide-react';
import Faq, { Fold } from '../../components/page/Faq';
import { EUDR_TOPICS } from './eudrFaqData';

const STEPS = [
  ['Add your files', 'CSVs of GPS points or GeoJSON of plots, one file or many. Each plot keeps the ID from your file.'],
  ['Pass the basic topological check', 'Free and at once. A plot that breaks an EU location rule shows “Error:” and why, and is not checked further.'],
  ['Choose the checks', 'Deforestation (paid by the hectare), legality (paid by the farm), or both, grouped by farmer, estate or a column of your file.'],
  ['Read, fix and file', 'Plots shows what passed, Ground check settles flagged plots, Legality is answered and signed, then File to EU TRACES.'],
];
const FILES = [
  ['PDF', 'The upload or one group: the answer, what needs action, the maps and every plot.'],
  ['Map', 'The plots on the satellite picture with forest, loss and protected areas, year by year since 2014.'],
  ['Excel and JSON', 'Every plot with its status, reason, forest loss and its range, and confidence. The Excel opens on what to do first.'],
  ['EU file', 'Only what EU TRACES accepts: the ready plots.'],
];
const COVERED = [
  ['Location', 'The EU’s geolocation rules for every plot.'],
  ['Forest', 'Forest at the end of 2020, and tree cover lost since 2021.'],
  ['Protected areas', 'Any overlap with a protected area or forest reserve.'],
  ['Legality', 'The eight parts of the law the EUDR names, with documents, signed by your auditor.'],
];
const NOT_COVERED = [
  ['The statement', 'Filed with the operator’s own TRACES account; the operator stays responsible for it.'],
  ['Ground truth', 'Maps are evidence, not proof: a flagged plot is confirmed on the ground.'],
];
const LAYERS = [
  ['Location', 'Passes the basic topological check.'],
  ['Deforestation', 'No forest of 2020 cleared since, or cleared on the ground.'],
  ['Legality', 'Every question passes or does not apply.'],
  ['Sign-off', 'Your auditor has signed.'],
];
// The confidence score (owner, 18 Dec 2026); kept in step with monitoring/services/eudr_confidence.py.
const CONFIDENCE = [
  ['Small for the maps', '−25 under 10 map squares (0.09 ha each), −10 under 30.'],
  ['Close to the limit', '−25 when the loss is within one square of the limit, −10 within three.'],
  ['The second forest map disagrees', '−20; −5 where no second map covers the plot.'],
  ['A point, not a boundary', '−15.'],
  ['Protected areas not checked', '−10.'],
  ['Mostly built up', '−10.'],
];
/** Terms and their explanations in clean rows: the term on the left, the text on the right, a hairline between rows. */
const Rows = ({ items, icon: Icon, tone = 'text-green-800' }) => (
  <dl className="divide-y divide-gray-200">
    {items.map(([t, d]) => (
      <div key={t} className="grid gap-1 py-3 text-sm sm:grid-cols-[16rem_1fr] sm:gap-8">
        <dt className="flex items-start gap-2 font-semibold text-gray-900">{Icon && <Icon size={17} className={`mt-0.5 shrink-0 ${tone}`} aria-hidden="true" />}{t}</dt>
        <dd className="text-sm leading-relaxed text-gray-700">{d}</dd>
      </div>
    ))}
  </dl>
);

/** Numbered points side by side: the steps, and the layers of the verdict. */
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

const GUIDE = [
  ['how', 'How it works', 'Four steps, from your file to the EU system', <Numbered key="how" items={STEPS} />],
  ['files', 'What you receive', 'The PDF, the map, Excel, JSON and the EU file', <Rows key="files" items={FILES} />],
  ['covers', 'What is checked', 'What we check, and what stays with you', (
    <div key="covers" className="space-y-4">
      <Rows items={COVERED} icon={Check} />
      <div>
        <p className="text-sm font-semibold text-gray-500">Not covered: these stay with you</p>
        <Rows items={NOT_COVERED} icon={Minus} tone="text-gray-500" />
      </div>
    </div>
  )],
  ['verdict', 'How a plot is judged', 'Four layers, in order; a plot is ready when none stops it', <Numbered key="verdict" items={LAYERS} />],
  ['confidence', 'The confidence score', 'What lowers a plot’s score, and by how much', (
    <div key="confidence" className="space-y-2">
      <p className="max-w-3xl text-sm leading-relaxed text-gray-700">Each plot starts at 100 and loses points for each reason its result could be wrong. High is 80 or more, Medium 60 to 79 and Low under 60.</p>
      <Rows items={CONFIDENCE} />
    </div>
  )],
];
const ALL_QUESTIONS = EUDR_TOPICS.flatMap((t) => t.items);

export default function EudrHelpPage() {
  const [q, setQ] = useState('');
  // An (i) on another page opens this page at its section: the row opens and scrolls into view.
  useEffect(() => {
    const go = (id) => {
      setQ('');
      setTimeout(() => {
        const row = document.getElementById(id);
        if (!row) return;
        row.open = true;
        row.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    };
    let id = '';
    try { id = sessionStorage.getItem('fi_help_section') || ''; sessionStorage.removeItem('fi_help_section'); } catch { /* storage blocked */ }
    if (id) go(id);
    const on = (e) => e.detail?.section && go(e.detail.section);
    window.addEventListener('fi:open-help', on);
    return () => window.removeEventListener('fi:open-help', on);
  }, []);
  const needle = q.trim().toLowerCase();
  const found = useMemo(() => ALL_QUESTIONS.filter(([qq, a]) => `${qq} ${a}`.toLowerCase().includes(needle)), [needle]);

  return (
    <div className="pb-16">
      <header className="bg-[#F5FAF3] px-4 py-8 sm:px-10">
        <h1 className="font-display text-3xl font-semibold text-gray-900">Help and FAQ</h1>
        <p className="mt-2 max-w-2xl text-gray-700">Open a topic, or search the questions.</p>
        <label className="mt-5 flex max-w-xl items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2.5">
          <Search size={17} className="text-gray-400" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the questions"
            className="w-full text-sm outline-none" aria-label="Search the questions" />
        </label>
      </header>

      <div className="max-w-5xl space-y-10 px-4 pt-8 sm:px-10">
        {needle ? (
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-gray-900">{found.length} {found.length === 1 ? 'question' : 'questions'} for “{q.trim()}”</h2>
            {found.length === 0 ? <p className="text-sm text-gray-600">No question matches. Try another word, or clear the search.</p> : <Faq items={found} all />}
            <button type="button" onClick={() => setQ('')} className="text-sm font-semibold text-green-800 hover:underline">Clear the search</button>
          </section>
        ) : (
          <>
            <section className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-gray-900">How the checks work</h2>
              <div className="divide-y divide-gray-200 border-y border-gray-200">
                {GUIDE.map(([id, title, note, body]) => (
                  <Fold key={id} id={id} group="eudr-guide" large title={title} note={note}><div className="pb-6 pt-1">{body}</div></Fold>
                ))}
              </div>
            </section>
            <section className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-gray-900">Questions and answers</h2>
              <Faq topics={EUDR_TOPICS} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
