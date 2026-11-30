/**
 * The EUDR scope: who covers each EUDR requirement (FarmIntelytics or you) and the common questions. Shown on the EUDR
 * page (/eudr), which "Read more" on the front page's EUDR card and "Read full EUDR scope" on /developers open.
 */
import { Check, ChevronDown } from 'lucide-react';

// The EUDR requirements and who covers each: [requirement, what we give, what you do]. Short on purpose; the detail
// is in the FAQs below and in the API reference.
const EUDR_MATRIX = [
  ["Geolocation in the EU's format", 'Checked, EU GeoJSON export', '—'],
  ['Country of production', 'Placed and checked', '—'],
  ['No deforestation after 2020', 'Checked from maps', 'Visit flagged plots'],
  ['Protected areas', 'Overlaps flagged', 'Decide, with permits'],
  ['Risk assessment', 'PDF and CSV evidence', 'Write and keep it'],
  ['Due diligence statement', 'TRACES-ready file', 'Submit it'],
  ['Legality, degradation, records', 'Not covered', 'Documents, audits, 5-year records'],
];

const EUDR_FAQS = [
  [
    'What about cocoa grown under shade (agroforestry)?',
    'Under the EUDR, cocoa grown under shade trees is an agricultural plantation, not forest — shaded cocoa planted before 31 December 2020 is compliant. However, satellites can read dense shade canopies as forest in 2020 and flag shade-tree thinning as loss. Shaded cocoa plots can therefore be flagged for review and should be confirmed on the ground.',
  ],
  [
    'Does the EUDR check cover rivers, buffer zones, fertilizer or water?',
    'No. Rivers, buffer zones and fertilizer use are not part of the EUDR deforestation test — they sit under national environmental law or separate certification schemes. Our EUDR check focuses strictly on geolocation validity, the 31 December 2020 forest cut-off, and protected areas.',
  ],
  [
    'When can I send a GPS point instead of a polygon?',
    'Following the EU Information System (TRACES) rules, a single GPS point is accepted for plots up to 4 hectares (and for cattle establishments of any size). Any plot over 4 hectares for cocoa, oil palm, coffee, rubber, soya or wood must be supplied as a closed polygon.',
  ],
  [
    'What about large estates (10,000+ ha polygons) or large portfolios (5,000–50,000+ plots)?',
    'The 1,000-plot default is a per-batch plot count, not a hectare cap — a single 10,000+ ha estate polygon works in one request. The EU TRACES system itself caps any single submission at 25 MB and 10,000 plots, so very large portfolios must always be split into compliant batches. We default to 1,000 plots per batch so runs stay fast and resumable; per-request limits can be raised up to 10,000 plots per plan, and 5,000–50,000+ plot portfolios run smoothly in parallel batches via the API with dedicated workers for enterprise accounts.',
  ],
  [
    'Is the FarmIntelytics report a legal EU Due Diligence Statement?',
    'No. FarmIntelytics delivers satellite-based deforestation evidence, an executive PDF summary, a plot-level CSV, and a TRACES-ready GeoJSON file. Legal production checks, written risk assessments, and submitting the official Due Diligence Statement stay with the operator.',
  ],
];


function H2({ id, kicker, children, text }) {
  return (
    <div id={id} className="scroll-mt-24">
      {kicker && <p className="font-mono text-xs font-semibold text-[var(--brand-primary)]">{kicker}</p>}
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
        kicker="EUDR Responsibility Matrix"
        text="We check every plot's location against the EU's rules, against the EU's own 2020 forest map and yearly tree-loss data since 2021, and against protected areas. Legal checks and submitting the due diligence statement stay with you, and our evidence feeds directly into them."
      >
        What FarmIntelytics covers — and what stays with you
      </H2>

      {/* Matrix: one short line per requirement; a list of the same lines on a phone */}
      <div className="fi-table-wrap hidden sm:block w-full">
        <table className="fi-table w-full table-fixed">
          <colgroup><col className="w-[34%]" /><col className="w-[33%]" /><col className="w-[33%]" /></colgroup>
          <thead><tr><th>EUDR requirement</th><th>FarmIntelytics</th><th>You</th></tr></thead>
          <tbody>
            {EUDR_MATRIX.map(([part, we, you]) => (
              <tr key={part}>
                <th scope="row" className="!py-3 font-semibold text-gray-900">{part}</th>
                <td className={`!py-3 ${we === 'Not covered' ? 'text-gray-400' : 'text-gray-700'}`}>{we !== 'Not covered' && <Check size={14} className="inline -mt-0.5 mr-1.5 text-[var(--brand-primary)]" />}{we}</td>
                <td className={`!py-3 ${you === '—' ? 'text-gray-400' : 'text-gray-900'}`}>{you}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="sm:hidden divide-y divide-gray-100 border-y border-gray-100 text-sm">
        {EUDR_MATRIX.map(([part, we, you]) => (
          <li key={part} className="py-3">
            <p className="font-semibold text-gray-900">{part}</p>
            <p className="text-gray-600">{we}{you !== '—' && <span className="text-gray-900"> · You: {you}</span>}</p>
          </li>
        ))}
      </ul>

      {/* EUDR FAQs */}
      <div className="space-y-3 pt-2">
        <h3 className="font-display text-lg font-semibold text-gray-900">Frequently asked questions</h3>
        <div className="divide-y divide-gray-100 border-y border-gray-100">
          {EUDR_FAQS.map(([q, a]) => (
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
