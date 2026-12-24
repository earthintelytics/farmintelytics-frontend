/**
 * The EUDR scope: who covers each EUDR requirement (FarmIntelytics or you) and the common questions. Shown on the EUDR
 * page (/eudr), which "Read more" on the front page's EUDR card and "Read full EUDR scope" on /developers open.
 */
import { Check, ChevronDown } from 'lucide-react';
import { EUDR_QA } from '../../modules/services/eudrFaqData';

// The EUDR requirements and who covers each: [requirement, what we give, what you do, where it is in Regulation (EU)
// 2023/1115]. Short on purpose; the detail is in the FAQs below and in the API reference.
const EUDR_MATRIX = [
  ["Geolocation in the EU's format", 'Checked, EU GeoJSON export', 'Nothing', 'Art. 9(1)(d), Art. 2(28)'],
  ['Country of production', 'Placed and checked', 'Nothing', 'Art. 9(1)(c)'],
  ['No deforestation after 2020', 'Checked from maps', 'Visit flagged plots', 'Art. 3(a), Art. 2(13)'],
  ['Protected areas', 'Overlaps flagged', 'Decide, with permits', 'Art. 3(b), Art. 2(40)'],
  ['Quantity and harvest dates (lots)', 'Plot results your traceability system links to each lot', 'Weigh and date each lot (your traceability system)', 'Art. 9(1)(b), 9(1)(d)'],
  ['Risk assessment', 'PDF and CSV evidence', 'Write and keep it', 'Art. 10'],
  ['Legality of production', 'Questions, documents and the due diligence report (DDR)', 'Answer; your third-party auditor reviews and signs', 'Art. 3(b), Art. 2(40)'],
  ['Due diligence statement', 'The EU GeoJSON, one report per farm or estate, and filing to EU TRACES with your own TRACES account (₦5,000 a statement)', 'Decide to file; you stay responsible for the statement', 'Art. 4(2), Art. 33, Annex II'],
  ['Forest degradation', 'Second forest record per plot (JRC Tropical Moist Forest, humid tropics)', 'Check flagged plots', 'Art. 2(7)'],
  ['Records for 5 years', 'Signed legality assessments kept 5 years; reports to download', 'Keep the reports and statements', 'Art. 4(3), Art. 9(1)'],
];
const LAW_URL = 'https://eur-lex.europa.eu/eli/reg/2023/1115/oj';

const EUDR_FAQS = [
  [
    'What about cocoa grown under shade (agroforestry)?',
    'Under the EUDR, cocoa grown under shade trees is an agricultural plantation, not forest, so shaded cocoa planted before 31 December 2020 is compliant. However, satellites can read dense shade canopies as forest in 2020 and flag shade-tree thinning as loss. Shaded cocoa plots can therefore be flagged for review and should be confirmed on the ground.',
  ],
  [
    'Does the EUDR check cover rivers, buffer zones, fertilizer or water?',
    'No. Rivers, buffer zones and fertilizer use are not part of the EUDR deforestation test, they sit under national environmental law or separate certification schemes. Our EUDR check focuses strictly on geolocation validity, the 31 December 2020 forest cut-off, and protected areas.',
  ],
  [
    'When can I send a GPS point instead of a polygon?',
    'Following the EU Information System (TRACES) rules, a single GPS point is accepted for plots up to 4 hectares (and for cattle establishments of any size). Any plot over 4 hectares for cocoa, oil palm, coffee, rubber, soya or wood must be supplied as a closed polygon. A point must give its size in hectares: without it, the plot is refused, because its size cannot be told from a point.',
  ],
  [
    'What about large estates (10,000+ ha polygons) or large portfolios (5,000–50,000+ plots)?',
    'In the portal, send it all as one upload: up to 20 files and 50,000 farms (CSV or GeoJSON, points, polygons or multipolygons). FarmIntelytics checks it in parts of 1,000 behind the scenes, two at a time, so you see one upload with one name, its farms, its reports and the file for the EU system. A 10,000+ ha estate polygon is one farm, not a hectare cap. Through the API, a request takes up to 1,000 plots by default (up to 10,000 per plan); the EU information system itself caps one submission at 25 MB and 10,000 plots.',
  ],
  [
    'Do you link lots and shipments to their plots?',
    'No. FarmIntelytics checks plots: where each one is, deforestation since 31 December 2020, legality, and the evidence. Linking a lot or shipment to its plots, its quantity and harvest dates is traceability, done in your traceability system or by a traceability partner, which can read our plot results through the API. Every plot of a lot must have passed: under the EUDR one failed plot keeps the whole lot off the EU market (Articles 3 and 9 of Regulation (EU) 2023/1115).',
  ],
  [
    'Is the FarmIntelytics report a legal EU Due Diligence Statement?',
    'No. FarmIntelytics delivers the evidence: the deforestation check, the legality answers and documents signed by your auditor, one PDF per farm or estate, a plot-level CSV and a TRACES-ready GeoJSON file. It can file the statement to EU TRACES for you, with your own TRACES credentials, once every farm in it is ready; the statement stays yours, and so do the written risk assessment and the responsibility for it.',
  ],
];


function H2({ id, kicker, children, text }) {
  return (
    <div id={id} className="scroll-mt-24">
      {kicker && <p className="text-sm font-medium text-[var(--brand-primary)]">{kicker}</p>}
      <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-gray-900">{children}</h2>
      {text && <p className="mt-2 text-[15px] text-gray-600 leading-relaxed max-w-3xl">{text}</p>}
    </div>
  );
}

export default function EudrScope() {
  return (
    <section className="space-y-8">
      <H2
        id="eudr-scope"
        kicker="Who does what"
        text="We check every plot's location against the EU's rules, against the EU's own 2020 forest map and yearly tree-loss data since 2021, and against protected areas. For legal production we collect the answers and documents, your third-party auditor reviews and signs them, and the due diligence report carries it all. The due diligence statement stays yours: we can file it to EU TRACES with your own credentials once every farm in it is ready."
      >
        What FarmIntelytics covers, and what stays with you
      </H2>

      {/* Matrix: one short line per requirement; a list of the same lines on a phone */}
      <div className="fi-table-wrap hidden sm:block w-full">
        <table className="fi-table w-full table-fixed">
          <colgroup><col className="w-[34%]" /><col className="w-[33%]" /><col className="w-[33%]" /></colgroup>
          <thead><tr><th>EUDR requirement</th><th>FarmIntelytics</th><th>You</th></tr></thead>
          <tbody>
            {EUDR_MATRIX.map(([part, we, you, law]) => (
              <tr key={part}>
                <th scope="row" className="!py-3 font-semibold text-gray-900">{part}<span className="block mt-0.5 text-xs font-normal text-gray-500">{law}</span></th>
                <td className={`!py-3 ${we === 'Not covered' ? 'text-gray-400' : 'text-gray-700'}`}>{we !== 'Not covered' && <Check size={14} className="inline -mt-0.5 mr-1.5 text-[var(--brand-primary)]" />}{we}</td>
                <td className={`!py-3 ${you === 'Nothing' ? 'text-gray-400' : 'text-gray-900'}`}>{you}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="sm:hidden divide-y divide-gray-100 border-y border-gray-100 text-sm">
        {EUDR_MATRIX.map(([part, we, you, law]) => (
          <li key={part} className="py-3">
            <p className="font-semibold text-gray-900">{part} <span className="text-xs font-normal text-gray-500">{law}</span></p>
            <p className="text-gray-600">{we}{you !== 'Nothing' && <span className="text-gray-900"> · You: {you}</span>}</p>
          </li>
        ))}
      </ul>
      <p className="text-xs text-gray-500">
        Articles of <a href={LAW_URL} target="_blank" rel="noreferrer" className="underline hover:text-gray-700">Regulation (EU) 2023/1115</a>, the EU Deforestation Regulation, as amended.
      </p>

      {/* EUDR FAQs */}
      <div className="space-y-3 pt-2">
        <h3 className="font-display text-lg font-semibold text-gray-900">Frequently asked questions</h3>
        <div className="divide-y divide-gray-100 border-y border-gray-100">
          {[...EUDR_QA, ...EUDR_FAQS].map(([q, a]) => (
            <details key={q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm sm:text-base font-semibold text-gray-900">
                <span>{q}</span>
                <ChevronDown size={17} className="shrink-0 text-gray-500 transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-sm text-gray-600 leading-relaxed max-w-3xl">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
