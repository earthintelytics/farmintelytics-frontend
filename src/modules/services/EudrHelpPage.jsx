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
  ['Start an upload and add your files', 'In EUDR checks, choose New upload and drop one file or many at once: CSVs of GPS points, or GeoJSON of points, polygons or multipolygons, from one plot to tens of thousands. A CSV’s columns are matched once, and files with the same columns reuse the match. Each plot keeps the ID from your file.'],
  ['Pass the basic topological check', 'Free and immediate: every plot is checked against the EU geolocation rules. A plot that breaks one is marked “Error:” with the reason in two words, such as “Error: Self-intersecting polygon”, and is not checked further. A plot sent twice is kept once.'],
  ['Choose the checks', 'First choose how your plots are grouped: by farmer, or by the column of your file that names the estate or the farm. Then choose the deforestation check (paid by the hectare actually checked), legality (paid once per farm, and less when the deforestation check is chosen too), or both.'],
  ['Work through the results', 'The upload opens on Plots: each group is one row with the plots that passed the location and forest checks, those flagged and those with errors, its PDF and JSON, and a way to file it to EU TRACES on its own. Legality is filled in the Legality tab, where each plot has its map and a Legality button. The Add legality button at the top shows the price and asks you to confirm before anything is paid. The PDF, the map, the Excel workbook, the JSON and the EU file of the whole upload are at the top. Flagged plots are confirmed in Ground check.'],
];
const FILES = [
  ['PDF report', 'The upload, or one group, designed for reading: the answer, what needs action, the maps and every plot by its own ID.'],
  ['Map', 'Every plot on the satellite picture, with the forest of 2020, the loss since, land use and protected areas, and the picture year by year since 2014 to rule out false positives.'],
  ['Excel workbook', 'Opens on Start here: the answer and what to do first. Then the summary with charts, the groups, the reasons, the plot errors and every plot with its confidence score.'],
  ['JSON', 'The same facts as the Excel for your own systems: every plot, including those with errors, with its status, reason and confidence.'],
  ['EU file', 'Only what EU TRACES accepts: the ready plots with the EU properties alone.'],
];
const COVERED = [
  ['Where each plot is', 'Every location is checked by the rules of the EU information system: longitude and latitude in range, six decimals, closed boundaries with no holes or crossing sides, and a GPS point only for a plot of up to 4 ha. This check is free on its own.'],
  ['Forest at the end of 2020', 'Read from the EU’s own reference map, JRC Global Forest Cover 2020 (10 m). Plantations such as oil palm and rubber are not forest in it.'],
  ['Forest lost since 2021', 'Yearly tree-cover loss from Global Forest Change (Hansen/UMD, 30 m). A plot fails or needs review when the forest lost reaches the limits your administrator set.'],
  ['Protected areas', 'The World Database on Protected Areas and the areas our team uploaded. A plot that touches one needs review.'],
  ['Land since 2020 and a second forest record', 'What each plot was every year since 2020 (Esri 10 m yearly land cover), natural land such as savanna turned into cropland since, and, in the humid tropics, the JRC Tropical Moist Forest record. Shown next to the result; it never changes it.'],
  ['How far a result can be trusted', 'A confidence score from 0 to 100 for each plot, with what lowers it. The method is in the questions below.'],
  ['Legality of production', 'Our legality form, plus your own questions, on the eight parts of the law (Article 2(40)), with documents, review and sign-off by your third-party auditor.'],
];
const NOT_COVERED = [
  ['The due diligence statement itself', 'You file it in the EU information system and stay responsible for it. We give the evidence behind it.'],
  ['A legal opinion or a certificate', 'FarmIntelytics provides technology and evidence; it is not an auditor or a certifier. Your third-party auditor reviews the documents and signs.'],
  ['Ground truth', 'Satellite maps are evidence, not proof. A flagged plot is confirmed on the ground, in the upload’s Ground check.'],
];
const LAYERS = [
  ['Location', 'The plot passes the basic topological check of the EU geolocation rules.'],
  ['Deforestation', 'No forest of 31 December 2020 cleared since and no overlap with a protected area, or the plot was cleared on the ground.'],
  ['Legality', 'Every question that applies passes, or is accepted as not applicable, in all sections of the form.'],
  ['Sign-off', 'Your third-party auditor has checked the documents and signed.'],
];
// The confidence score (owner, 18 Dec 2026: "put the confidence explanation in the help"); kept in step with
// monitoring/services/eudr_confidence.py.
const CONFIDENCE = [
  ['Small for the maps', 'Under 10 map squares: −25 points. Under 30 squares: −10. A Global Forest Change square is 30 m by 30 m (0.09 ha); on a small plot a few wrong squares at its edge decide the answer.'],
  ['Close to the limit', 'Forest loss within one square (0.09 ha) of the review or fail limit: −25. Within three squares: −10. One square more or less would flip the answer.'],
  ['The second forest map disagrees', 'The EU’s JRC Tropical Moist Forest map disagrees with the first map on forest in 2020 or on loss since: −20. Where it does not cover the plot, as in the savanna: −5.'],
  ['A GPS point, not a boundary', '−15: we check a circle of the plot’s size, not its real shape.'],
  ['Protected areas not checked', '−10: one part of the check is missing.'],
  ['Mostly built up', '−10: the 10 m land map can mistake bare ground for buildings.'],
];
const PASSPORT = [
  ['Built from your register', 'Every member and farm in Members and parcels is included: add them with your registration form, with Import CSV, or by typing a farm’s coordinates in the member’s details. Nothing is kept twice.'],
  ['A location is what a farm needs', 'A GPS point with the farm’s size is enough for a farm of up to 4 hectares; a larger farm needs its boundary. A member without a location stays on the register but is not checked, and the page says so.'],
  ['The EU’s rules apply', 'Every location is checked by the rules of the EU information system before it is saved. A point is checked over a circle of the farm’s size around it.'],
  ['Paid from your wallet', 'Before you press Check all parcels, the page shows the cost and your balance. You are charged only for the area actually checked, and a check that fails costs nothing.'],
  ['The result', 'For each farm: the forest at the end of 2020, tree cover lost since and any overlap with protected areas. Each member takes the worst result of their farms, and Download for the EU system gives the file the EU accepts.'],
];
const DDS = [
  ['FarmIntelytics checks plots', 'For each plot: where it is, deforestation since 31 December 2020, legality, the verdict and its due diligence report.'],
  ['Lots and shipments are traceability', 'Linking a lot or shipment to its plots and quantity is done in your traceability system, or by your traceability partner, using our plot results through the API.'],
  ['The statement is yours', 'You, or your partner, file the due diligence statement in the EU information system and stay responsible for it. One failed plot stops the whole lot.'],
];
const NOTES = [
  ['Cocoa grown under shade', 'The EUDR counts cocoa grown under tree cover as farmland, not forest. A satellite map can still read shade trees as forest, so such a plot can be flagged for review. Confirm every flagged plot on the ground.'],
  ['Limits of the maps', 'Clearings smaller than about 0.1 ha can be missed, and the yearly data does not yet show clearing after its latest year.'],
  ['Rivers, fertiliser and water', 'These are not part of the EUDR deforestation test; farm practices are covered by the legality questions.'],
];
const TOC = [['how', 'How it works'], ['files', 'What you receive'], ['covers', 'What is checked'], ['verdict', 'How a plot is judged'], ['confidence', 'The confidence score'],
  ['passport', 'The EUDR passport'], ['dds', 'Lots and the statement'], ['notes', 'Good to know'], ['faq', 'Questions and answers']];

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
        <p className="mt-2 max-w-2xl text-gray-700">How the EUDR pages work, what we check and what stays with you, and the questions clients ask most.</p>
        <label className="mt-6 flex max-w-xl items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2.5">
          <Search size={17} className="text-gray-400" aria-hidden="true" />
          <input value={q} onChange={(e) => { setQ(e.target.value); if (e.target.value) setActive('faq'); }} placeholder="Search the questions, for example “confidence” or “error”"
            className="w-full text-sm outline-none" aria-label="Search the questions" />
        </label>
      </header>

      <div className="mt-10 grid gap-12 px-4 sm:px-10 lg:grid-cols-[13rem_1fr]">
        <nav aria-label="On this page" className="self-start lg:sticky lg:top-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">On this page</p>
          <ul className="space-y-0.5 text-sm">
            {TOC.map(([id, t]) => (
              <li key={id}><button type="button" onClick={() => go(id)}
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
                <p className="max-w-3xl text-sm leading-relaxed text-gray-700">Each plot goes through four layers in order. It is <span className="font-semibold">ready</span> only when none of them stops it; otherwise it says where it stops and why, down to the section and the question.</p>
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
                <p className="max-w-3xl text-sm leading-relaxed text-gray-700">Every plot checked by satellite starts at 100 and loses points for each known reason its result could be wrong. It is <span className="font-semibold">High</span> at 80 or more, <span className="font-semibold">Medium</span> from 60 to 79 and <span className="font-semibold">Low</span> under 60, and each plot lists what lowered its score in the Excel, the JSON and on the map.</p>
                <Rows items={CONFIDENCE} />
                <div className="grid gap-6 sm:grid-cols-2">
                  <div className="rounded-lg bg-gray-50 p-5">
                    <p className="font-semibold text-gray-900">An example</p>
                    <p className="mt-1 text-sm leading-relaxed text-gray-700">A large plot with no forest lost, in the savanna where no second map exists, scores 95 (High). A small plot that is mostly built up scores 75 (Medium). A plot with an error has no score: it was never checked by satellite.</p>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-5">
                    <p className="font-semibold text-gray-900">Not yet a probability</p>
                    <p className="mt-1 text-sm leading-relaxed text-gray-700">The points come from the known limits of the maps, not from a comparison with the ground. Each plot cleared or excluded in Ground check shows whether the satellite was right; once enough are recorded, the points will be set from that record and the score will become a measured likelihood.</p>
                  </div>
                </div>
              </Section>

              <Section id="passport" eyebrow="Smallholder registers" title="The EUDR passport"><Rows items={PASSPORT} /></Section>
              <Section id="dds" eyebrow="Responsibilities" title="Lots and the due diligence statement"><Rows items={DDS} /></Section>
              <Section id="notes" eyebrow="Limits" title="Good to know"><Rows items={NOTES} /></Section>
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
