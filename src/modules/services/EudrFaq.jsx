/**
 * EUDR questions and answers (Upload plots, Legality): what we give and what we do not, savanna, points and polygons,
 * the free geolocation verification, and what the land history shows. Plain words; facts as built (see
 * docs/research/EUDR_LEGALITY.md for the law behind them).
 */
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Card } from '../../components/page/PageKit';

const QA = [
  ['Do you give us the due diligence statement (DDS)?',
    'No. The statement is filed by the operator who places the product on the EU market, in the EU information system, and the operator stays responsible for it. We give the due diligence report (DDR): the evidence behind your statement, for each plot: the satellite deforestation check, the ground review, the legality answers and documents, and who reviewed and signed them. Our cleaned GeoJSON is ready to upload with your statement.'],
  ['Can I only check the locations (geolocation verification), without the deforestation check?',
    'Yes, and it is free. On Upload plots, choose the file and press "Check the file". Every plot is checked against the EU geolocation rules (format, coordinates, 6 decimals, closed and valid polygons, points only up to 4 ha, the country). Download the verification report (CSV) with every plot accepted or refused and why, and the cleaned file for the EU system with the accepted plots. Nothing is charged until you start the deforestation check.'],
  ['Why was a plot refused, and was I charged for it?',
    'A refused plot breaks an EU geolocation rule as it is in the file, for example a polygon that crosses itself, a point that declares more than 4 ha, or coordinates outside the country. The reason is shown before you send, on the report page, in the CSV and in the PDF. Refused plots are never charged: fix them and upload them again.'],
  ['The farm is on savanna. Is clearing savanna deforestation?',
    'Under the EUDR, only land that was forest at the end of 2020 counts: trees over 5 m, more than 10% canopy, over 0.5 ha. Wooded savanna that meets this is forest on the EU\'s JRC 2020 map, and our check reads that map. Open savanna, grassland and shrub are not forest, so clearing them is not deforestation under the EUDR. It is conversion of natural land, which many buyers\' no-conversion policies forbid, so we show it next to the result: what the land was each year since 2020, and how many hectares of natural land became cropland or buildings. It never changes the EUDR result.'],
  ['What is "Land since 2020" in the results?',
    'The main land cover of each plot every year from 2020 to the latest year published (Esri / Impact Observatory 10 m yearly map), with the share of each kind of land. Where the plot lies in the humid tropics, a second forest record from the EU\'s Joint Research Centre (Tropical Moist Forest, to 2025) shows how much 2020 forest was cleared or degraded since. Plots in the savanna belt lie outside that record.'],
  ['Do I have to choose the crop?',
    'No. If your file has the crop on each plot (a "commodity" or "crop" column, or property), each plot keeps its own, and a file can hold several crops. Without a crop, a GPS point stands for a plot of up to 4 ha; for cattle a point can be any size.'],
  ['Point or polygon?',
    'A plot of up to 4 ha can be one GPS point (we check a circle of its declared area around it, or 4 ha when none is given). A larger plot needs its boundary as a polygon. Polygons are measured, and charged, by the area we measure.'],
  ['What does the legality assessment add?',
    'The EUDR also asks that the crop was produced under the laws of the country (Article 2(40)): land rights, environment, forest rules, the rights of others, labour, human rights, consent of communities, and tax and trade. Answer the questions for each plot, add photos or PDFs of documents, and an admin of your organisation verifies, rejects with a reason, or accepts "does not apply", then signs. The questions are a draft not yet reviewed by counsel.'],
  ['A reviewer rejected an answer. What now?',
    'The reason is shown in red on that question, in the summary and in the report. Change the answer or add the missing document; a changed answer goes back to the reviewer.'],
  ['Can I delete what I uploaded?',
    'A finished upload can be deleted with its results; one still being checked cannot. An unsigned legality assessment can be deleted with its documents. A signed one is kept 5 years, as the EUDR asks (Article 4(3)); an admin can reopen it to correct it.'],
  ['Many plots at once?',
    'Upload plots takes up to 1,000 plots per file (larger lists in batches, or through the API). Legality takes a CSV with one row per plot reference and a column per question, plus many documents at once, each matched to its plot by its file name (P-1_a2.pdf).'],
  ['Which data do you use?',
    'Forest at the end of 2020: JRC Global Forest Cover 2020 (the EU\'s own reference map, 10 m). Tree cover lost each year since 2021: Global Forest Change (Hansen/UMD, 30 m). Protected areas: WDPA and the areas our team loads. Land since 2020: Esri / Impact Observatory 10 m yearly land cover. Second forest record: JRC Tropical Moist Forest. Each report names the sources and dates it used.'],
];

export default function EudrFaq() {
  const [open, setOpen] = useState(null);
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-bold text-gray-900">Questions and answers</h3>
      <Card className="divide-y divide-gray-100">
        {QA.map(([q, a], i) => (
          <div key={q}>
            <button type="button" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}
              className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-gray-900 hover:bg-gray-50">
              {q}<ChevronDown size={16} className={`shrink-0 text-gray-500 transition-transform ${open === i ? 'rotate-180' : ''}`} />
            </button>
            {open === i && <p className="px-5 pb-4 text-sm leading-relaxed text-gray-700">{a}</p>}
          </div>
        ))}
      </Card>
    </section>
  );
}
