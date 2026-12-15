/**
 * "Help and FAQ" (EUDR services): one page to read and learn, instead of folded panels on the working pages (owner,
 * 2 Dec 2026). What the check covers and what it does not, how the passport is made, legality and the due diligence
 * report, what "Land since 2020" shows, and every question and answer (shared with the public /eudr page).
 * Keep it in step with pipeline/processing/eudr/plot_check.py and plot_land.py, and monitoring/services/eudr_legality.py.
 */
import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { PageHeader, Card } from '../../components/page/PageKit';
import { EUDR_QA } from './eudrFaqData';

const COVERED = [
  ['Where each plot is', 'Every location is checked by the rules of the EU information system: longitude and latitude in range, six decimals, closed boundaries with no holes or crossing sides, a GPS point only for a plot up to 4 ha. Each plot is placed in its country. This verification is free on its own.'],
  ['Forest at the end of 2020', 'Read from the EU’s own reference map, JRC Global Forest Cover 2020 (10 m). Plantations such as oil palm and rubber are not forest in it.'],
  ['Forest lost since 2021', 'Yearly tree-cover loss from Global Forest Change (Hansen/UMD, 30 m). A plot fails or needs review when the forest lost reaches the limits your administrator set.'],
  ['Protected areas', 'The World Database on Protected Areas and the areas our team uploaded. A plot that touches one needs review.'],
  ['Land since 2020, and a second forest record', 'What each plot was every year since 2020 (Esri 10 m yearly land cover), natural land such as savanna turned into cropland since, and, in the humid tropics, the EU JRC Tropical Moist Forest record of 2020 forest cleared or degraded since. Shown next to the result; it never changes it.'],
  ['Legality of production', 'The legality form (our questions plus your own, set in Smallholder farmers, Registration forms) on land rights, environment, forest rules, others’ rights, labour, human rights, consent of communities and tax and trade (Article 2(40)), with documents, review and sign-off by your third-party auditor, and the due diligence report.'],
  ['What you hand on', 'Reports (PDF), tables (CSV), the file the EU system accepts, and the due diligence report of each plot.'],
];
const NOT_COVERED = [
  ['The due diligence statement itself', 'You file it in the EU information system and stay responsible for it. We give the evidence behind it: each plot’s result and its due diligence report.'],
  ['A legal opinion or a certificate', 'FarmIntelytics is a technology and evidence provider, not an auditor or a certifier. Your third-party auditor reviews the documents and signs; the questions are taken from the requirements of the EUDR itself (Article 2(40)).'],
  ['Ground truth', 'Satellite maps are evidence, not proof. A flagged plot is confirmed on the ground (in the upload, Ground check).'],
];
const PASSPORT = [
  ['It is built from your register.', 'Every member and farm in Members and parcels is here: add them with your registration form, with Import CSV, or by typing a farm’s coordinates in the member’s details. Nothing is kept twice.'],
  ['What a farm needs is its location.', 'A GPS point is enough for a farm of up to 4 hectares, with its size in hectares (a point without a size is not checked: its size cannot be told from a point). A farm over 4 hectares needs its boundary. A member without a location is on the register but is not checked, and the page says so.'],
  ['The rules are the EU’s.', 'Every location is checked by the rules of the EU information system before it is saved. A point is checked over a circle of the farm’s size around it.'],
  ['It uses your wallet, like the API.', 'Before you press Check all parcels the page shows what it will cost (your EUDR price per hectare times the area) and your balance. The cost is held when the check starts; you are charged only for the area really checked, and a check that fails costs nothing.'],
  ['Then Check all parcels', 'measures, for each farm, the forest at the end of 2020, tree cover lost since, and overlap with protected areas. Each member takes the worst result of their farms. Download for the EU system gives the farms as the file the EU system accepts.'],
];
const NOTES = [
  ['Cocoa grown under shade.', 'The EUDR counts cocoa grown under tree cover as farmland, not forest. A satellite map can still read shade trees as forest, so such a plot can be flagged for review, for example when shade trees are thinned. Confirm every flagged plot on the ground.'],
  ['Limits of the maps.', 'Clearings smaller than about 0.1 ha can be missed, and the yearly data does not yet show clearing after its latest year.'],
  ['Rivers, fertilizer and water.', 'These are not part of the EUDR deforestation test; farm practices are asked with the legality questions and never change the legality result.'],
];

const STEPS = [
  ['1. Start an upload and add your files', 'In EUDR checks, New upload. Drop one file or many at once: CSVs of GPS points and GeoJSON of points, polygons or multipolygons, from one record to tens of thousands. A CSV’s columns are matched once; files with the same columns reuse it.'],
  ['2. Check the locations', 'Free: every farm against the EU location rules, with every refused farm and why, and a farm sent twice in two files kept once. Download the verification report.'],
  ['3. Choose the checks', 'First, how your plots are grouped: by farmer, or by the column of your file that names the estate or the farm (each estate one farm, one report, ready only when all its plots are). Then the deforestation check (paid by the hectare really checked, part by part), legality (paid once per farm, less when the deforestation check is chosen too; prices on the Pricing page), or both. Legality is one form for each farmer or estate of your grouping: answer it before the run, or skip and answer later from the upload, one by one; the form is our questions plus your own. Tick "Treat each estate as one farm" only when all the plots of an estate should be filed together.'],
  ['4. Work through the farms', "The upload opens on Farmers and groups, grouped as you chose: each farmer or estate is one row with how many of its plots are ready, flagged or stopped. Each has one PDF, one CSV and one JSON, and an Issues CSV naming the plots that hold it back, with what to do. Plots lists every plot with its deforestation, legality and verdict; open one to answer its form. Flagged farms are confirmed in Ground check, and ready ones are filed to EU TRACES from the upload."],
];
const LAYERS = [
  ['Location', 'The plot meets the EU geolocation rules (format, six decimals, valid shapes, points only up to 4 ha and with their size).'],
  ['Deforestation', 'No forest of 31 December 2020 cleared since, and no overlap with a protected area or forest reserve, or cleared on the ground by a review.'],
  ['Legality, by section', "Land documents, Environment, Forest rules, Others' rights to the land, Workers, Human rights, Community consent and Tax and trade: every question that applies passes, or is accepted as not applicable."],
  ['Sign-off', 'Your third-party auditor has checked the documents and signed.'],
];
const DDS = [
  ['FarmIntelytics checks plots.', 'Each plot: where it is, deforestation since 31 December 2020, legality, the verdict and its due diligence report.'],
  ['Lots and shipments are traceability.', 'Linking a lot or shipment to its plots, its quantity, and the due diligence statement is done in your traceability system, or by your traceability partner, using our plot results through the API.'],
  ['The statement is yours.', 'You, or your partner, file the due diligence statement in the EU information system with your EORI and stay responsible for it. Every plot in a lot must have passed: one failed plot stops the whole lot.'],
];
const TOC = [['how', 'How it works'], ['covers', 'What is checked, and what is not'], ['verdict', 'How a plot is judged'], ['passport', 'The EUDR passport'],
  ['dds', 'Lots and the due diligence statement'], ['notes', 'Good to know'], ['faq', 'Questions and answers']];

const Section = ({ id, title, children }) => (
  <section id={id} className="space-y-4 scroll-mt-24">
    <h3 className="text-xl font-bold text-gray-900">{title}</h3>
    {children}
  </section>
);
const Lines = ({ items }) => (
  <div className="space-y-3 text-sm leading-relaxed text-gray-700">
    {items.map(([t, d]) => <p key={t}><span className="font-semibold text-gray-900">{t} </span>{d}</p>)}
  </div>
);

export default function EudrHelpPage() {
  const [q, setQ] = useState('');
  const [active, setActive] = useState('how');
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
  const faq = useMemo(() => EUDR_QA.filter(([qq, a]) => !q || `${qq} ${a}`.toLowerCase().includes(q.toLowerCase())), [q]);

  return (
    <div className="p-4 sm:p-10">
      <PageHeader title="Help and FAQ" text="How the EUDR pages work, what is checked and what stays with you, and the questions clients ask most." />
      <div className="mt-8 grid gap-10 lg:grid-cols-[14rem_1fr]">
        <nav aria-label="On this page" className="lg:sticky lg:top-6 self-start">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">On this page</p>
          <ul className="space-y-1 text-sm">
            {TOC.map(([id, t]) => (
              <li key={id}><button type="button" onClick={() => go(id)}
                className={`w-full rounded-lg px-3 py-1.5 text-left ${active === id ? 'bg-green-50 font-semibold text-green-900' : 'text-gray-600 hover:bg-gray-50'}`}>{t}</button></li>
            ))}
          </ul>
        </nav>
        <div className="space-y-12 max-w-4xl">
          <Section id="how" title="How it works">
            <div className="grid gap-4 sm:grid-cols-2">
              {STEPS.map(([t, d]) => <Card key={t} className="p-5 space-y-2"><p className="font-semibold text-gray-900">{t}</p><p className="text-sm leading-relaxed text-gray-700">{d}</p></Card>)}
            </div>
          </Section>
          <Section id="covers" title="What is checked, and what is not">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="p-5 space-y-3"><p className="font-semibold text-green-800">Covered</p><Lines items={COVERED.map(([t, d]) => [`${t}.`, d])} /></Card>
              <Card className="p-5 space-y-3"><p className="font-semibold text-amber-800">Not covered: these stay with you</p><Lines items={NOT_COVERED.map(([t, d]) => [`${t}.`, d])} /></Card>
            </div>
          </Section>
          <Section id="verdict" title="How a plot is judged">
            <p className="text-sm leading-relaxed text-gray-700">Each plot goes through four layers in order. It is <span className="font-semibold">ready</span> only when none stops it; otherwise it says where it stops and why, down to the section and the question.</p>
            <ol className="space-y-3">
              {LAYERS.map(([t, d], i) => (
                <li key={t} className="flex gap-4 rounded-xl border border-gray-200 bg-white p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-green-50 text-sm font-semibold text-green-900">{i + 1}</span>
                  <span className="text-sm leading-relaxed text-gray-700"><span className="font-semibold text-gray-900">{t}. </span>{d}</span>
                </li>
              ))}
            </ol>
          </Section>
          <Section id="passport" title="The EUDR passport"><Card className="p-5"><Lines items={PASSPORT} /></Card></Section>
          <Section id="dds" title="Lots and the due diligence statement"><Card className="p-5"><Lines items={DDS} /></Card></Section>
          <Section id="notes" title="Good to know"><Card className="p-5"><Lines items={NOTES} /></Card></Section>
          <Section id="faq" title="Questions and answers">
            <label className="flex max-w-md items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 py-2">
              <Search size={15} className="text-gray-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the questions" className="w-full text-sm outline-none" />
            </label>
            <div className="space-y-3">
              {faq.length === 0 && <p className="text-sm text-gray-500">No question matches. Try another word.</p>}
              {faq.map(([qq, a]) => (
                <Card key={qq} className="p-5 space-y-2"><p className="text-sm font-semibold text-gray-900">{qq}</p><p className="text-sm leading-relaxed text-gray-700">{a}</p></Card>
              ))}
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
