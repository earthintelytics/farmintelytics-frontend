/**
 * The EUDR scope: who covers each EUDR requirement (FarmIntelytics or you) and the common questions. Shown on the EUDR
 * page (/eudr), which "Read more" on the front page's EUDR card and "Read full EUDR scope" on /developers open.
 */
import { Check } from 'lucide-react';
import Faq from '../../components/page/Faq';
import { EUDR_TOPICS } from '../../modules/services/eudrFaqData';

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
        <Faq topics={EUDR_TOPICS} />
      </div>
    </section>
  );
}
