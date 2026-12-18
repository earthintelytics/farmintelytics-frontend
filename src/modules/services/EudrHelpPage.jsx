/**
 * "Help and FAQ" (EUDR services): one page to read and learn, instead of folded panels on the working pages (owner,
 * 2 Dec 2026). Redesigned 18 Dec 2026 ("the FAQ page with the EU passport is not that great"): a soft green header
 * with one search over the whole page, the steps with large accent numbers, terms and their explanations in clean
 * rows, and every question as a row that opens. No circles, no outlined boxes (the owner's UI rules).
 * Keep it in step with pipeline/processing/eudr/plot_check.py and plot_land.py, monitoring/services/eudr_legality.py
 * and monitoring/services/eudr_confidence.py.
 */
import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, Minus, Search } from 'lucide-react';
import { EUDR_QA } from './eudrFaqData';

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
const TOC = [['how', 'How it works'], ['files', 'What you receive'], ['covers', 'What is checked'], ['verdict', 'How a plot is judged'], ['confidence', 'The confidence score'], ['faq', 'Questions and answers']];

const Section = ({ id, eyebrow, title, children }) => (
  <section id={id} className="scroll-mt-24 space-y-5">
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-green-800">{eyebrow}</p>
      <h2 className="mt-1 font-display text-2xl font-semibold text-gray-900">{title}</h2>
    </div>
    {children}
  </section>
);
/** Terms and their explanations in clean rows: the term on the left, the text on the right, a hairline between rows. */
const Rows = ({ items, icon: Icon, tone = 'text-green-800' }) => (
  <dl className="divide-y divide-gray-200">
    {items.map(([t, d]) => (
      <div key={t} className="grid gap-1 py-4 sm:grid-cols-[16rem_1fr] sm:gap-8">
        <dt className="flex items-start gap-2 font-semibold text-gray-900">{Icon && <Icon size={17} className={`mt-0.5 shrink-0 ${tone}`} aria-hidden="true" />}{t}</dt>
        <dd className="text-sm leading-relaxed text-gray-700">{d}</dd>
      </div>
    ))}
  </dl>
);

export default function EudrHelpPage() {
  const [q, setQ] = useState('');
  const [active, setActive] = useState('how');
  const [open, setOpen] = useState(() => new Set());
  const go = (id) => { setActive(id); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  // An (i) on another page opens this page at its section.
  useEffect(() => {
    let id = '';
    try { id = sessionStorage.getItem('fi_help_section') || ''; sessionStorage.removeItem('fi_help_section'); } catch { /* storage blocked */ }
    if (id) setTimeout(() => go(id), 60);
    const on = (e) => e.detail?.section && go(e.detail.section);
    window.addEventListener('fi:open-help', on);
    return () => window.removeEventListener('fi:open-help', on);
  }, []);
  const needle = q.trim().toLowerCase();
  const faq = useMemo(() => EUDR_QA.filter(([qq, a]) => !needle || `${qq} ${a}`.toLowerCase().includes(needle)), [needle]);
  const toggle = (k) => setOpen((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const searching = needle.length > 0;

  return (
    <div className="pb-16">
      <header className="bg-[#F5FAF3] px-4 py-10 sm:px-10">
        <p className="text-xs font-semibold uppercase tracking-wide text-green-800">EUDR checks</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-gray-900">Help and questions</h1>
        <p className="mt-2 max-w-2xl text-gray-700">How the EUDR checks work, in short, and the questions clients ask most.</p>
        <label className="mt-6 flex max-w-xl items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2.5">
          <Search size={17} className="text-gray-400" aria-hidden="true" />
          <input value={q} onChange={(e) => { setQ(e.target.value); if (e.target.value) setActive('faq'); }} placeholder="Search the questions"
            className="w-full text-sm outline-none" aria-label="Search the questions" />
        </label>
      </header>

      <div className="mt-6 grid gap-8 px-4 sm:mt-10 sm:px-10 lg:grid-cols-[13rem_1fr] lg:gap-12">
        {/* On a phone one row that slides sideways, so the help is not a screen below; on a large screen the side menu
            (owner, 18 Dec 2026: the help page on mobile). */}
        <nav aria-label="On this page" className="-mx-4 self-start px-4 lg:sticky lg:top-6 lg:mx-0 lg:px-0">
          <p className="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-gray-500 lg:block">On this page</p>
          <ul className="flex gap-1 overflow-x-auto whitespace-nowrap border-b border-gray-200 pb-2 text-sm lg:block lg:space-y-0.5 lg:border-0 lg:pb-0">
            {TOC.map(([id, t]) => (
              <li key={id} className="shrink-0"><button type="button" onClick={() => go(id)}
                className={`w-full rounded-md px-3 py-1.5 text-left ${active === id ? 'bg-gray-100 font-semibold text-gray-900' : 'text-gray-600 hover:bg-gray-50'}`}>{t}</button></li>
            ))}
          </ul>
        </nav>

        <div className="max-w-4xl space-y-16">
          {searching ? null : (
            <>
              <Section id="how" eyebrow="Four steps" title="How it works">
                <ol className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
                  {STEPS.map(([t, d], i) => (
                    <li key={t}>
                      <p className="font-display text-4xl font-semibold tabular-nums text-[#F2B233]">{String(i + 1).padStart(2, '0')}</p>
                      <p className="mt-2 font-semibold text-gray-900">{t}</p>
                      <p className="mt-1 text-sm leading-relaxed text-gray-700">{d}</p>
                    </li>
                  ))}
                </ol>
              </Section>

              <Section id="files" eyebrow="Downloads" title="What you receive"><Rows items={FILES} /></Section>

              <Section id="covers" eyebrow="Scope" title="What is checked, and what stays with you">
                <div>
                  <p className="text-sm font-semibold text-gray-500">Checked</p>
                  <Rows items={COVERED} icon={Check} />
                </div>
                <div className="rounded-lg bg-gray-50 px-5 py-2">
                  <p className="pt-3 text-sm font-semibold text-gray-500">Not covered: these stay with you</p>
                  <Rows items={NOT_COVERED} icon={Minus} tone="text-gray-500" />
                </div>
              </Section>

              <Section id="verdict" eyebrow="The verdict" title="How a plot is judged">
                <p className="max-w-3xl text-sm leading-relaxed text-gray-700">Four layers in order; a plot is <span className="font-semibold">ready</span> when none stops it.</p>
                <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {LAYERS.map(([t, d], i) => (
                    <li key={t} className="rounded-lg bg-gray-50 p-5">
                      <p className="font-display text-3xl font-semibold tabular-nums text-[#F2B233]">{String(i + 1).padStart(2, '0')}</p>
                      <p className="mt-2 font-semibold text-gray-900">{t}</p>
                      <p className="mt-1 text-sm leading-relaxed text-gray-700">{d}</p>
                    </li>
                  ))}
                </ol>
              </Section>

              <Section id="confidence" eyebrow="How far a result can be trusted" title="The confidence score">
                <p className="max-w-3xl text-sm leading-relaxed text-gray-700">Each plot starts at 100 and loses points for each reason its result could be wrong. <span className="font-semibold">High</span> is 80 or more, <span className="font-semibold">Medium</span> 60 to 79, <span className="font-semibold">Low</span> under 60.</p>
                <Rows items={CONFIDENCE} />
                <p className="text-sm text-gray-600">An evidence score, not yet a probability: your ground checks will make it one.</p>
              </Section>

            </>
          )}

          <Section id="faq" eyebrow={searching ? `${faq.length} ${faq.length === 1 ? 'answer' : 'answers'} for “${q.trim()}”` : `${EUDR_QA.length} questions`} title="Questions and answers">
            {faq.length === 0 && <p className="text-sm text-gray-600">No question matches. Try another word, or clear the search.</p>}
            <ul className="divide-y divide-gray-200 border-y border-gray-200">
              {faq.map(([qq, a]) => {
                const shown = searching || open.has(qq);
                return (
                  <li key={qq}>
                    <button type="button" onClick={() => toggle(qq)} aria-expanded={shown}
                      className="flex w-full items-start justify-between gap-6 py-4 text-left">
                      <span className="font-semibold text-gray-900">{qq}</span>
                      <ChevronDown size={18} className={`mt-0.5 shrink-0 text-gray-500 transition-transform ${shown ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                    {shown && <p className="max-w-3xl pb-5 text-sm leading-relaxed text-gray-700">{a}</p>}
                  </li>
                );
              })}
            </ul>
            {searching && <button type="button" onClick={() => setQ('')} className="text-sm font-semibold text-green-800 hover:underline">Clear the search and show the whole page</button>}
          </Section>
        </div>
      </div>
    </div>
  );
}
