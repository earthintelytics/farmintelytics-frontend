import { ArrowRight, BookOpen, Check } from 'lucide-react';
import LandingNav from '../landing/components/LandingNav';
import LandingFooter from '../landing/components/LandingFooter';

/**
 * /developers/data: the Data and methods page of the API. A developer's review (23 Dec 2026) found the reference doing
 * everything at once, so the reference now holds only method, path, parameters, payload, response and errors, and
 * links here (each section's anchor is the reference's link) for what each product measures, the data it uses, how
 * the result is worked out, its limits and what it is used for. Every statement must match what the pipeline does
 * (docs/METHODS.md). Public page: no satellite index names; say what is measured in words.
 */
const PRODUCTS = [
  {
    id: 'eudr-check', name: 'EUDR check', path: '/eudr',
    answers: 'Was forest cleared on the plot after the EUDR cut-off date of 31 December 2020?',
    data: [
      ['JRC Global Forest Cover 2020', 'Forest at the end of 2020: the EU’s own reference map', '10 m'],
      ['Hansen/UMD Global Forest Change', 'Tree cover lost each year since 2021', '30 m, yearly'],
      ['World Database on Protected Areas (UNEP-WCMC and IUCN)', 'Protected areas, with the areas FarmIntelytics adds for a region', 'Polygons'],
      ['Esri and Impact Observatory land cover', 'What the land was each year since 2020', '10 m, yearly'],
      ['JRC Tropical Moist Forest', 'A second forest record in the humid tropics', '30 m'],
      ['EU information system (TRACES)', 'The location rules every plot must meet', 'Rules'],
    ],
    method: [
      'Every plot is first checked against the location rules of the EU information system: WGS 84 coordinates cut to 6 decimals, closed polygons without holes or crossing sides, and a point only for a plot of up to 4 ha, with its area. A plot that breaks a rule is refused with a code and is not charged.',
      'For each valid plot, the check measures how much of it was forest at the end of 2020, and how much of that forest has lost tree cover since 2021. A point is checked over a circle of its declared area. By default, a plot is marked review from 0.1 ha of loss and fail from 0.5 ha; a plot that touches a protected area is flagged as well.',
      'Each result names the maps and the versions it was worked out from. Conversion of savanna or other land is shown for each plot, but it never changes the result, because the EUDR concerns forest.',
    ],
    limits: [
      'The result comes from maps. A plot marked review or fail needs checking on the ground before it is accepted or refused.',
      'It is evidence for your due diligence, not a due diligence statement or a legal opinion.',
      'Very small clearings, below what the maps can resolve, may not be seen.',
    ],
    uses: [
      'Show that a plot was not deforested after 31 December 2020',
      'Screen the plots of a supplier or a co-operative before buying from them',
      'Fix a plot file before filing it in the EU information system',
      'Find the plots that need a field visit',
    ],
  },
  {
    id: 'eudr-legality', name: 'EUDR legality', path: '/legality',
    answers: 'Was the crop produced under the laws of the country of production (EUDR Article 2(40))?',
    data: [
      ['FarmIntelytics legality questions', 'The questions that apply to the plot, from the requirements of Article 2(40), for Nigeria', 'Per plot'],
      ['Your answers and documents', 'Land rights, environment, forest rules, the rights of others, workers, human rights, community consent, tax and trade', 'Per question'],
      ['Your third-party auditor', 'The review of each document and the signature of the assessment, in the portal', 'Per plot'],
      ['The plot’s EUDR check', 'The satellite result, which answers the environmental questions', 'Per plot'],
    ],
    method: [
      'Each answer is judged on our side, and each question, category and plot gets one outcome: pass, not applicable (accepted by a reviewer), verify (a document waits for review), flag (missing or uncertain) or critical (a possible breach: hold the supply). The plot’s result is the worst outcome among the categories that count. Farm practices are shown, but they never count.',
      'Your auditor reviews the documents and signs each assessment in the FarmIntelytics portal. The due diligence report then carries the plot’s satellite check, the result per category, the register of documents, every answer and the signature.',
    ],
    limits: [
      'The report supports your due diligence statement. It is not the statement, and FarmIntelytics does not certify compliance.',
      'The questions are for Nigeria. Another country needs its own questions.',
    ],
    uses: [
      'Collect the legality evidence of each plot in one place',
      'Give your auditor one place to review and sign',
      'Hand a due diligence report to a buyer or a traceability system',
    ],
  },
  {
    id: 'eudr-statements', name: 'EUDR statements (TRACES)', path: '/eudr/dds',
    answers: 'Can this shipment’s due diligence statement be filed to the EU, and what are its reference and verification numbers?',
    data: [
      ['EU TRACES due diligence statement service (V4)', 'Filing, status, the reference and verification numbers, amendment and withdrawal', 'EU system'],
      ['The EU’s schemas and rules', 'What a statement must hold before it is sent', 'Rules'],
      ['Your checked plots', 'The geolocation of each plot, with its deforestation and legality result', 'Per plot'],
    ],
    method: [
      'The statement is built from your request and the plots of your finished checks. Every plot must be ready: deforestation passed or cleared on the ground, and legality ready or held in your own system. The statement is checked against the EU’s rules and schema, then filed with the operator’s own TRACES credentials.',
      'Each plot filed keeps a fingerprint (SHA-256) of its geometry, so the shape filed can be proved later. Statements are kept for five years, as the EUDR requires.',
    ],
    limits: [
      'The operator who places the product on the EU market stays responsible for the statement. FarmIntelytics never files under its own account.',
      'The EU allows a statement to be amended or withdrawn only within 72 hours of it becoming available.',
      'A statement filed to the EU’s acceptance (test) system has no legal value, and filing there is free. Test keys file only there.',
    ],
    uses: [
      'File the statement for a shipment without leaving your own system',
      'Get the numbers that customs and your buyer ask for',
      'Amend or withdraw a statement within the EU’s 72 hours',
    ],
  },
  {
    id: 'crop-suitability', name: 'Crop suitability', path: '/suitability',
    answers: 'How well does each field suit a crop, and what holds it back?',
    data: [
      ['Copernicus DEM GLO-30', 'Elevation and slope', '30 m'],
      ['CHIRPS rainfall (UC Santa Barbara)', 'Yearly rainfall, the dry months and the water deficit, from 1991 to 2020', 'About 5 km'],
      ['NASA POWER', 'Temperature and evaporation', 'About 50 km'],
      ['ISRIC SoilGrids 2.0', 'Soil pH, 0 to 30 cm', '250 m'],
      ['JRC Global Surface Water', 'How often the land is under water, and the distance to permanent water', '30 m'],
      ['ESA WorldCover', 'Built-up land and water', '10 m'],
      ['Protected areas', 'Land that is left out of the rating', 'Polygons'],
    ],
    method: [
      'Every source is read onto one grid of about 30 m. In each square, each factor (slope, rainfall, dry season, temperature, soil pH, water and flooding) is compared with what the crop needs, and the field gets the class of its weakest factor, as the FAO land suitability method does: S1 very suitable, S2 suitable, S3 marginally suitable or N not suitable.',
      'Permanent water and built-up land are not suited. Land inside a protected area or forest reserve is left out of the rating and is not counted. For irrigated land, rainfall and the dry season are still measured, but they no longer lower the class.',
    ],
    limits: [
      'The rating comes from maps and models, not a soil survey. Check a field on the ground before you plant it.',
      'Soil comes from regional maps (250 m). Field samples are more precise.',
      'A field without enough data gets no class, and it is not charged.',
    ],
    uses: [
      'Choose where to plant a crop, or where to expand',
      'Screen land before buying or leasing it',
      'Plan an outgrower scheme field by field',
      'See what holds a field back: water, soil or slope',
    ],
  },
  {
    id: 'carbon-accounting', name: 'Carbon accounting', path: '/carbon',
    answers: 'How much carbon do the plots hold in the crop, its roots and the soil, and how has it changed since the earlier land use?',
    data: [
      ['IPCC 2019 Refinement (Volume 4)', 'Carbon in each crop as a low to high range, the share in roots, the soil factors and the nitrous oxide from fertiliser', 'Per crop'],
      ['IPCC AR6 (2021)', 'The warming potentials of carbon dioxide, methane and nitrous oxide over 100 years', 'Factors'],
      ['FAO EX-ACT', 'The balance between the earlier land use and the crop, counted over the years you choose', 'Method'],
      ['ISRIC SoilGrids 2.0', 'Soil organic carbon, 0 to 30 cm', '250 m'],
    ],
    method: [
      'The carbon in the crop and its roots comes from the IPCC ranges for that crop, times each plot’s area. The soil’s carbon comes from the soil map, adjusted for land use, tillage and organic inputs with the IPCC factors.',
      'The balance compares the earlier land use with the crop over the accounting years, and counts the effect of tillage, organic inputs and nitrogen fertiliser. A negative balance means carbon gained; a positive one means carbon lost. Land that stays in the same use shows no change in its crop carbon.',
    ],
    limits: [
      'It is an indicative estimate (IPCC Tier 1), not measured in the field and not a carbon credit. A credit needs soil samples taken on the ground.',
    ],
    uses: [
      'Sustainability reporting on your plots',
      'Compare the carbon of a crop with the land use before it',
      'Find where a carbon project could be worth measuring in the field',
    ],
  },
  {
    id: 'farm-credit-risk', name: 'Farm credit & risk', path: '/farm-risk',
    answers: 'Before a loan or a grant: is the farm real and farmed, what does it grow, is it irrigated, what are its hazards, and what must a field visit confirm?',
    data: [
      ['Sentinel-2 (ESA Copernicus)', 'How green the crop is, month by month', '36 months'],
      ['Sentinel-1 radar (ESA Copernicus)', 'Flooding and growth through cloud, for rice above all', '24 months'],
      ['CHIRPS rainfall (UC Santa Barbara)', 'The dry months and the drought years', '10 years'],
      ['JRC Global Surface Water', 'The nearest permanent and seasonal water, and past flooding', '30 m'],
      ['Copernicus DEM GLO-30', 'Slope', '30 m'],
      ['iSDAsoil Africa', 'Soil pH, 0 to 20 cm', '30 m'],
      ['NASA FIRMS and MODIS burnt area', 'Fires and burnt land near the farm', 'Daily and monthly'],
      ['UCDP (Uppsala University)', 'Organised violence with deaths within 25 km of the farm: the last 12 months, and the 10 years before', 'Refreshed monthly'],
    ],
    method: [
      'The crop group comes from the pattern of greenness over three years: how many growing seasons a year, how long each lasts, and whether the field floods. It is compared with the crop the farmer declared. Irrigation is read from a crop that stays green through the dry season.',
      'Each farm’s flood, fire, drought and security findings, its crop and its fit for an irrigation loan add up to a risk score and a level (low, medium or high), with every reason. A field visit is advised from a score of 20, with the list of what it must confirm. With the harvest follow-up fields, each farm also shows whether a crop was planted and harvested after the inputs were given, and what it could have grown.',
    ],
    limits: [
      'Satellites show the crop group, not the exact crop on a small plot: okra, tomato and pepper are confirmed on the ground.',
      'Groundwater is not mapped from space: water for a borehole or a well is confirmed on the ground.',
      'Security comes from reported incidents and the local field team. An area without reports is not proof that it is safe.',
      'The result is evidence for a decision, not a decision: the lender, guarantor or grant giver decides.',
    ],
    uses: [
      'Check that a farm is real and farmed before a loan or a grant',
      'See whether a farm is irrigated, or suits an irrigation loan',
      'Know the flood, fire, drought and security risk of each farm',
      'Follow up a season: planted, harvested and delivered',
    ],
  },
];

function Section({ p }) {
  return (
    <section id={p.id} className="scroll-mt-24 space-y-6">
      <div>
        <p className="font-mono text-xs font-semibold text-[var(--brand-primary)]">{`/public-api/v1${p.path}`}</p>
        <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-gray-900">{p.name}</h2>
        <p className="mt-2 text-[15px] text-gray-600 leading-relaxed max-w-3xl">{p.answers}</p>
      </div>

      <div>
        <h3 className="font-display text-base font-semibold text-gray-900">The data it uses</h3>
        <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--band-grey-soft)] text-xs font-semibold text-gray-600">
              <tr><th className="px-4 py-2.5">Source</th><th className="px-4 py-2.5">What it gives</th><th className="px-4 py-2.5 whitespace-nowrap">Detail</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {p.data.map(([source, gives, detail]) => (
                <tr key={source} className="align-top">
                  <td className="px-4 py-2.5 font-medium text-gray-900">{source}</td>
                  <td className="px-4 py-2.5 text-gray-600">{gives}</td>
                  <td className="px-4 py-2.5 text-gray-500 whitespace-nowrap">{detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h3 className="font-display text-base font-semibold text-gray-900">How the result is worked out</h3>
        <div className="mt-2 space-y-3 max-w-3xl">
          {p.method.map((m) => <p key={m} className="text-[15px] text-gray-600 leading-relaxed">{m}</p>)}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="font-display text-base font-semibold text-gray-900">Its limits</h3>
          <ul className="mt-2 space-y-2 text-sm text-gray-700">
            {p.limits.map((x) => <li key={x} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-[var(--brand-primary)]" />{x}</li>)}
          </ul>
        </div>
        <div>
          <h3 className="font-display text-base font-semibold text-gray-900">What it is used for</h3>
          <ul className="mt-2 space-y-2 text-sm text-gray-700">
            {p.uses.map((x) => <li key={x} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-[var(--brand-primary)]" />{x}</li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}

export default function DevelopersDataPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900 font-sans">
      <LandingNav />
      <header className="border-b border-gray-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <p className="font-mono text-xs font-semibold text-[var(--brand-primary)]">Developers</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-semibold tracking-tight">Data and methods</h1>
          <p className="mt-4 text-[15px] sm:text-base text-gray-600 leading-relaxed max-w-3xl">
            What each product of the FarmIntelytics API measures, the data it uses, how its result is worked out, what the result
            cannot tell you, and what it is used for. The endpoints, their fields and their errors are in the API reference.
          </p>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-[var(--brand-primary)]">
            <a href="/public-api/v1/redoc" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:underline"><BookOpen size={15} />API reference</a>
            <a href="/developers" className="inline-flex items-center gap-2 hover:underline">Developer guide<ArrowRight size={15} /></a>
          </div>
        </div>
      </header>

      <div className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid gap-10 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Products" className="hidden lg:block">
          <ul className="sticky top-24 space-y-1 text-sm">
            {PRODUCTS.map((p) => (
              <li key={p.id}><a href={`#${p.id}`} className="block rounded-lg px-3 py-1.5 text-gray-600 hover:bg-[var(--band-grey-soft)] hover:text-gray-900">{p.name}</a></li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0 space-y-16">
          {PRODUCTS.map((p) => <Section key={p.id} p={p} />)}
          <p className="text-xs text-gray-500">
            Results come from satellite maps and models. They are evidence for your own checks: they are not a due diligence
            statement, a legal opinion, a soil survey or a carbon credit. Confirm on the ground what a result asks you to confirm.
          </p>
        </main>
      </div>
      <LandingFooter />
    </div>
  );
}
