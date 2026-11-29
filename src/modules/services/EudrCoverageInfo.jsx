/**
 * "What this check covers": plain words for a client or a buyer who asks whether FarmIntelytics covers the whole
 * EUDR. It says what the satellite and map check does, what stays with the operator, and why shade-grown cocoa can
 * be flagged. Shown (collapsed) on Upload plots, the EUDR passport and a screened file's report.
 * Keep it in step with the checks in farmintelytics-data-pipeline/pipeline/processing/eudr/plot_check.py.
 */
const COVERED = [
  ['Where each plot is', 'Every location is checked by the rules of the EU information system: longitude and latitude in range, six decimals, closed boundaries with no holes, a GPS point only for a plot up to 4 ha. Each plot is placed in its country.'],
  ['Forest at the end of 2020', 'Read from the EU’s own reference map, JRC Global Forest Cover 2020 (10 m). Plantations such as oil palm and rubber are not forest in it.'],
  ['Forest lost since 2021', 'Yearly tree-cover loss from Global Forest Change (Hansen/UMD, 30 m). A plot fails or needs review when the forest lost reaches the limits your administrator set.'],
  ['Protected areas', 'The World Database on Protected Areas and the areas our team uploaded. A plot that touches one needs review.'],
  ['What you hand on', 'A report, a CSV of the results, and the file the EU system accepts.'],
];
const NOT_COVERED = [
  ['Legal production', 'Land rights, labour, human rights, tax and environmental laws of the producing country are documents and audits, not satellite data. They stay with you.'],
  ['Forest degradation', 'We measure forest lost, not a forest that was thinned or damaged but is still standing.'],
  ['The due diligence statement', 'You submit it in the EU system, with your suppliers, quantities and risk assessment. We prepare the evidence that goes into it.'],
];

export default function EudrCoverageInfo({ className = '' }) {
  return (
    <details className={`rounded-xl border border-gray-200 bg-white px-5 py-4 text-sm text-gray-700 ${className}`}>
      <summary className="cursor-pointer font-semibold text-gray-900">What this check covers, and what it does not</summary>
      <div className="mt-4 grid gap-6 lg:grid-cols-2 max-w-5xl leading-relaxed">
        <div className="space-y-3">
          <p className="font-semibold text-green-800">Covered</p>
          {COVERED.map(([t, d]) => <p key={t}><span className="font-semibold text-gray-900">{t}. </span>{d}</p>)}
        </div>
        <div className="space-y-3">
          <p className="font-semibold text-amber-800">Not covered: these stay with you</p>
          {NOT_COVERED.map(([t, d]) => <p key={t}><span className="font-semibold text-gray-900">{t}. </span>{d}</p>)}
        </div>
      </div>
      <div className="mt-5 space-y-2 max-w-5xl leading-relaxed">
        <p><span className="font-semibold text-gray-900">Cocoa grown under shade. </span>The EUDR counts cocoa grown under tree cover as farmland, not forest. A satellite map can still read shade trees as forest, so such a plot can be flagged for review, for example when shade trees are thinned. Confirm every flagged plot on the ground.</p>
        <p><span className="font-semibold text-gray-900">Limits of the maps. </span>Clearings smaller than about 0.1 ha can be missed, and the yearly data does not yet show clearing after its latest year.</p>
        <p><span className="font-semibold text-gray-900">Rivers, fertilizer and water. </span>These are not part of the EUDR deforestation test.</p>
        <p className="text-gray-500">This is a check from maps, not a legal due diligence statement.</p>
      </div>
    </details>
  );
}
