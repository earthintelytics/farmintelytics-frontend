/**
 * "Help and FAQ" (EUDR services): one page to read and learn, instead of folded panels on the working pages (owner,
 * 2 Dec 2026). What the check covers and what it does not, how the passport is made, legality and the due diligence
 * report, what "Land since 2020" shows, and every question and answer (shared with the public /eudr page).
 * Keep it in step with pipeline/processing/eudr/plot_check.py and plot_land.py, and monitoring/services/eudr_legality.py.
 */
import { PageHeader, Card } from '../../components/page/PageKit';
import { EUDR_QA } from './eudrFaqData';

const COVERED = [
  ['Where each plot is', 'Every location is checked by the rules of the EU information system: longitude and latitude in range, six decimals, closed boundaries with no holes or crossing sides, a GPS point only for a plot up to 4 ha. Each plot is placed in its country. This verification is free on its own.'],
  ['Forest at the end of 2020', 'Read from the EU’s own reference map, JRC Global Forest Cover 2020 (10 m). Plantations such as oil palm and rubber are not forest in it.'],
  ['Forest lost since 2021', 'Yearly tree-cover loss from Global Forest Change (Hansen/UMD, 30 m). A plot fails or needs review when the forest lost reaches the limits your administrator set.'],
  ['Protected areas', 'The World Database on Protected Areas and the areas our team uploaded. A plot that touches one needs review.'],
  ['Land since 2020, and a second forest record', 'What each plot was every year since 2020 (Esri 10 m yearly land cover), natural land such as savanna turned into cropland since, and, in the humid tropics, the EU JRC Tropical Moist Forest record of 2020 forest cleared or degraded since. Shown next to the result; it never changes it.'],
  ['Legality of production', 'The Legality page: questions on land rights, environment, forest rules, others’ rights, labour, human rights, consent of communities and tax and trade (Article 2(40)), with documents, review and sign-off by your third-party auditor, and the due diligence report.'],
  ['What you hand on', 'Reports (PDF), tables (CSV), the file the EU system accepts, and a due diligence statement draft per lot.'],
];
const NOT_COVERED = [
  ['The due diligence statement itself', 'You file it in the EU information system and stay responsible for it. We give the evidence behind it (the due diligence report) and a draft of its fields.'],
  ['A legal opinion or a certificate', 'FarmIntelytics is a technology and evidence provider, not an auditor or a certifier. Your third-party auditor reviews the documents and signs; the questions are a draft not yet reviewed by counsel.'],
  ['Ground truth', 'Satellite maps are evidence, not proof. A flagged plot is confirmed on the ground (Plots to review).'],
];
const PASSPORT = [
  ['It is built from your register.', 'Every member and farm in Members and parcels is here: add them with your registration form, with Import CSV, or by typing a farm’s coordinates in the member’s details. Nothing is kept twice.'],
  ['What a farm needs is its location.', 'A GPS point is enough for a farm of up to 4 hectares, with its size in hectares (without a size, 4 hectares is assumed, as the EU does). A farm over 4 hectares needs its boundary. A member without a location is on the register but is not checked, and the page says so.'],
  ['The rules are the EU’s.', 'Every location is checked by the rules of the EU information system before it is saved. A point is checked over a circle of the farm’s size around it.'],
  ['It uses your wallet, like the API.', 'Before you press Check all parcels the page shows what it will cost (your EUDR price per hectare times the area) and your balance. The cost is held when the check starts; you are charged only for the area really checked, and a check that fails costs nothing.'],
  ['Then Check all parcels', 'measures, for each farm, the forest at the end of 2020, tree cover lost since, and overlap with protected areas. Each member takes the worst result of their farms. Download for the EU system gives the farms as the file the EU system accepts.'],
];
const NOTES = [
  ['Cocoa grown under shade.', 'The EUDR counts cocoa grown under tree cover as farmland, not forest. A satellite map can still read shade trees as forest, so such a plot can be flagged for review, for example when shade trees are thinned. Confirm every flagged plot on the ground.'],
  ['Limits of the maps.', 'Clearings smaller than about 0.1 ha can be missed, and the yearly data does not yet show clearing after its latest year.'],
  ['Rivers, fertilizer and water.', 'These are not part of the EUDR deforestation test; farm practices are asked on the Legality page and never change the legality result.'],
];

const Section = ({ id, title, children }) => (
  <section id={id} className="space-y-4 scroll-mt-6">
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
  const toc = [['covers', 'What the check covers, and what it does not'], ['passport', 'How the passport is made, and what each farm needs'],
    ['notes', 'Good to know'], ['faq', 'Questions and answers']];
  return (
    <div className="p-4 sm:p-10 space-y-10 max-w-5xl">
      <PageHeader title="Help and FAQ" text="Everything about the EUDR pages in one place: what is checked and how, what stays with you, and the questions clients ask most." />
      <Card className="p-5">
        <p className="text-sm font-semibold text-gray-900 mb-2">On this page</p>
        <ol className="space-y-1 text-sm">
          {toc.map(([id, t], i) => <li key={id}><a href={`#${id}`} className="text-green-800 hover:underline">{i + 1}. {t}</a></li>)}
        </ol>
      </Card>

      <Section id="covers" title="What the check covers, and what it does not">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5 space-y-3"><p className="font-semibold text-green-800">Covered</p><Lines items={COVERED.map(([t, d]) => [`${t}.`, d])} /></Card>
          <Card className="p-5 space-y-3"><p className="font-semibold text-amber-800">Not covered: these stay with you</p><Lines items={NOT_COVERED.map(([t, d]) => [`${t}.`, d])} /></Card>
        </div>
      </Section>

      <Section id="passport" title="How the passport is made, and what each farm needs">
        <Card className="p-5"><Lines items={PASSPORT} /></Card>
      </Section>

      <Section id="notes" title="Good to know">
        <Card className="p-5"><Lines items={NOTES} /></Card>
      </Section>

      <Section id="faq" title="Questions and answers">
        <div className="space-y-4">
          {EUDR_QA.map(([q, a]) => (
            <Card key={q} className="p-5 space-y-2">
              <p className="text-sm font-semibold text-gray-900">{q}</p>
              <p className="text-sm leading-relaxed text-gray-700">{a}</p>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  );
}
