import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown } from 'lucide-react';
import LandingNav from '../landing/components/LandingNav';
import LandingFooter from '../landing/components/LandingFooter';

/**
 * The "Read more" page of a product, like /eudr has for the EUDR check (owner, 1 Dec 2026): /crop-suitability and
 * /carbon. Every fact here is what the product does today: the crops and factors (monitoring/utils/suitability_catalog.py,
 * monitoring/services/crop_carbon.py), the maps (pipeline/processing/suitability/site_data.py, api_platform/products/
 * carbon/service.py SOURCES and LIMITS) and the limits per plot (MAX_PLOT_HA). Change them together.
 */
const PAGES = {
  cropHealth: {
    title: 'Crop health and growth',
    headline: 'See which fields are doing well, and which need a visit',
    intro: 'Every block of your farm is read from satellite pictures as new ones arrive. Each crop has its own measures, every block is compared with its own normal, and anything unusual becomes an alert with the spot to walk to.',
    steps: [
      ['Add your fields once', 'Upload your block boundaries or draw them. Each block is then followed on every new picture.'],
      ['Satellites read every block', 'Colour pictures from Sentinel-2 and Landsat 8 and 9, and for oil palm and rice also radar, which sees through cloud.'],
      ['Compared with normal', 'Each block is compared with its own history, so a block that is weaker than usual stands out.'],
      ['Alerts and where to walk', 'A weak patch gets an alert and a GPS point inside the block. Your team checks it on the ground, and the visit is recorded.'],
    ],
    covers: [
      '8 crops: oil palm, cocoa, rubber, rice, cassava, sugarcane, cashew and maize',
      'Measures chosen per crop: crop health, leaf colour, canopy cover, early growth and more',
      'Executive reports, and the Farm AI advisor to ask questions in plain words',
      'In the portal, and in the FarmIntelytics Buddy phone app for the field',
    ],
    sources: [
      ['Sentinel-2 (ESA Copernicus)', 'Colour pictures, 10 to 20 m, every few days'],
      ['Landsat 8 and 9 (USGS and NASA)', 'More clear pictures in the rainy season, 30 m'],
      ['Sentinel-1 radar (ESA Copernicus)', 'Sees through cloud, used for oil palm and rice'],
    ],
    faqs: [
      ['What happens when it is cloudy?', 'Clouds are the main limit of satellite pictures in the rainy season. Adding Landsat to Sentinel-2 gives more clear days, and for oil palm and rice the radar keeps working through cloud. A block without a clear picture is shown as not seen, never guessed.'],
      ['Does the map decide what is wrong?', 'No. The map shows where to look. Your team visits the spot, takes a photo and answers two questions, and the farm record shows whether the ground agreed with the satellite.'],
      ['How often is a block checked?', 'Each time a new clear picture of it arrives, which is every few days in the dry season and less often when it is cloudy.'],
    ],
  },
  water: {
    title: 'Water and weather',
    headline: 'Know when crops are short of water or flooded',
    intro: 'Each block shows how much water its crop holds, compared with normal, next to the daily rain and temperature on the farm. Flooding is mapped from radar for rice, and the weather that matters for each crop is shown with it.',
    steps: [
      ['Water in the crop', "A water measure (NDMI) is read for every block on each clear picture, and compared with the block's normal."],
      ['Flooding', 'For rice, radar maps where fields are under water, even under cloud.'],
      ['Weather on the farm', 'Daily rain and temperature for the farm, next to the water in the crop.'],
      ['Alerts', 'A block short of water, or flooded, gets an alert, so the team knows where to go first.'],
    ],
    covers: [
      'Water in the crop for every crop we monitor',
      'Flooding and water for rice, from radar',
      'Water demand for sugarcane, and flowering weather for cashew',
      'Daily rain and temperature for every farm',
    ],
    sources: [
      ['Sentinel-2 and Landsat 8 and 9', 'Water in the crop (NDMI)'],
      ['Sentinel-1 radar', 'Flooding, through cloud'],
      ['Open-Meteo', 'Daily rain and temperature'],
    ],
    faqs: [
      ['Does it measure soil water directly?', "No. It reads the water in the crop's leaves from the satellite, and the rain that fell. A block that looks dry is a reason to check it, together with what your team sees on the ground."],
      ['Is the weather a forecast?', 'No. It shows the weather that happened on the farm, day by day.'],
    ],
  },
  groups: {
    title: 'Farmer groups',
    headline: 'Every member, their land and their visits, in one place',
    intro: 'For co-operatives, outgrower schemes and buyers working with many small farms. Members are registered with your own form, their parcels are checked, and the whole group is followed from the satellite.',
    steps: [
      ['Register members', 'Use your own registration form, or start from ours: name, phone, group, photo, crop, a walked boundary and a signature. Or upload your member list.'],
      ['Every parcel is checked', "For overlap with other members' parcels, a size that is too large for a smallholder, forest in 2020 and protected areas."],
      ['Follow the group', 'Crop health, water and weather for member farms, so you know which farms need a visit.'],
      ['Carbon and EUDR', "Carbon per group and per member, as an estimate, and an EUDR passport showing where each member's land is."],
    ],
    covers: [
      'A member register with search, filters and export',
      'Answers from the field reviewed before they join the register',
      "Each member's parcels on a satellite map, with their check result",
      'Group carbon and the EUDR passport as part of the same service',
    ],
    sources: null,
    faqs: [
      ['Can we use our own form?', 'Yes. You design the registration form, or start from ours and change it. The same form is used in the field and when you add a member in the portal.'],
      ['What happens when two members claim the same land?', 'The parcel check finds the overlap and the parcel is marked for review, so the register stays clean.'],
    ],
  },
  ffb: {
    title: 'Oil palm harvest (FFB)',
    headline: 'Every bunch counted, checked and paid for, block by block',
    intro: 'For oil palm estates. Harvest recorders count fresh fruit bunches with the FFB Counter phone app, with AI on the phone that counts the bunches in a photo. Every record is checked before it is approved, and approved work feeds the pay run.',
    steps: [
      ['Count in the field', 'Recorders sign in on the phone and count bunches per block, with a photo the phone counts by itself. It works offline and sends when there is signal.'],
      ['Loading is recorded too', 'Loading clerks record what leaves each block, so the harvest and the loading can be compared.'],
      ['Every record is checked', 'Nine checks: the right place, duplicates, travel time, device limits, counts that never change, unusual counts for the block, the same spot claimed twice, sudden jumps against history, and harvest against loading.'],
      ['Approve and pay', 'Supervisors approve the records, and approved work goes into the pay run, using your pay rates.'],
    ],
    covers: [
      'Dashboards for harvest, workers, blocks, bunch weight and yield',
      "A map of each block's harvest status",
      'Approvals with the reason for every flagged record',
      'Pay rates, settlement runs and itemised pay lists to export',
    ],
    sources: null,
    faqs: [
      ['Does it work without signal?', 'Yes. Recorders sign in and record offline, and the phone sends the records when it has signal again.'],
      ['Which count is used for pay?', "The supervisor's approved count first, then the count from the photo, then the typed count."],
      ['Can it be used with satellite monitoring?', 'Yes. The same estate can have oil palm crop health, water and alerts from the satellite next to its harvest records.'],
    ],
  },
  suitability: {
    title: 'Crop suitability',
    headline: 'Know where a crop will grow well, before you plant',
    intro: 'Each field is rated for the crop you choose, from S1 (very suitable) to N (not suitable), the FAO way. You see what holds each field back and get a PDF report you can share.',
    steps: [
      ['Send your fields', 'Draw them in the platform or send them through the API as polygons, each up to 5,000 ha, and pick the crop.'],
      ['Every 30 m square is checked', 'Slope, rainfall, the length of the dry season, temperature, soil pH, distance to water and flooding are compared with what the crop needs.'],
      ['The weakest factor decides', 'As in the FAO method, a field takes the class of the factor that limits it most. Permanent water, built-up land and forest count as not suitable.'],
      ['You get the rating and the report', 'Each field gets its class, the factors that limit it and how sure the rating is, with the PDF report. Most checks take a few minutes.'],
    ],
    covers: [
      '16 crops: oil palm, cocoa, rubber, cashew, rice, maize, cassava, sugarcane, millet, sorghum, ginger, cowpea, groundnut, soybean, yam and sesame',
      'The limits for each crop can be set for your organisation',
      'A field without enough data to rate is not charged',
      'The same check in the platform and through the API',
    ],
    sources: [
      ['Copernicus DEM GLO-30', 'Elevation and slope (30 m)'],
      ['NASA POWER climate', 'Rainfall, dry months and temperature (long-term means)'],
      ['ISRIC SoilGrids (250 m)', 'Soil pH, 0 to 30 cm'],
      ['JRC Global Surface Water, ESA WorldCover', 'How often land is under water, and distance to open water'],
      ['ESA WorldCover', 'Land cover, and tree cover in 2020'],
      ['Global Forest Change (Hansen/UMD)', 'Tree cover lost by year'],
    ],
    faqs: [
      ['Is this a soil survey?', 'No. The rating comes from satellite maps and global models. It shows where a crop is likely to do well and what to look at, but check a field on the ground, and test its soil, before you plant it.'],
      ['What do S1, S2, S3 and N mean?', 'S1 is very suitable, S2 suitable, S3 marginally suitable and N not suitable, as in the FAO land evaluation framework. The limiting factors tell you why a field is not S1, for example a steep slope or too long a dry season.'],
      ['Why is a field marked not suitable when crops grow there?', 'A field takes the class of its weakest factor, so one strong limit, such as flooding, makes it N even when everything else fits. Land shown as forest, water or built-up is also N. If the map is wrong for your field, a ground visit settles it.'],
    ],
  },
  carbon: {
    title: 'Carbon accounting',
    headline: 'How much carbon your land holds, and how it has changed',
    intro: 'Each plot gets the carbon in its crop and roots and in the top 30 cm of soil, and how that has changed since the land was used for something else. It is an estimate for planning and ESG reports, not a carbon credit.',
    steps: [
      ['Send your plots', 'Send them through the API as polygons, each up to 10,000 ha, typed in or as a file, with the crop.'],
      ['Carbon in the crop and roots', 'Worked out from the crop and the area, as a low to high range, with the published IPCC 2019 figures and field studies.'],
      ['Carbon in the soil', 'Read for each plot from the ISRIC SoilGrids map, for the top 30 cm.'],
      ['The change, and the answer at once', 'Compared with the earlier land use, with the effect of tillage, inputs and nitrogen fertiliser. The answer comes back straight away.'],
    ],
    covers: [
      '8 crops: oil palm, cocoa, rubber, cashew, maize, rice, cassava and sugarcane',
      'Results in tonnes of carbon and of CO2 equivalent',
      'Earlier land use: cropland, tree crop, agroforestry, paddy rice, degraded land, grassland or forest',
      'Every source and limit named in each result',
    ],
    sources: [
      ['IPCC 2019 Refinement (Vol. 4, AFOLU)', 'Crop carbon ranges, root share, soil factors, nitrous oxide from fertiliser'],
      ['IPCC AR6 (2021)', 'Warming potentials used to turn gases into CO2 equivalent'],
      ['FAO EX-ACT method', 'How the before and after balance is set up'],
      ['ISRIC SoilGrids 2.0 (250 m)', 'Soil carbon, 0 to 30 cm'],
    ],
    faqs: [
      ['Can I sell this as a carbon credit?', 'No. It is a Tier 1 estimate from published figures and a 250 m soil map, good for planning, decisions and ESG reports. A carbon credit needs soil samples taken on the ground and a certified project.'],
      ['What is not counted?', 'Dead wood and litter are left out, as IPCC Tier 1 does for cropland and orchards. Land that stays in the same use shows no change in its crop carbon.'],
      ['Why is the result a range?', 'The carbon a crop holds depends on its age, variety and how it is managed, which a map cannot see. A low to high range is more honest than one number. Field measurements narrow it.'],
    ],
  },
};

export default function ProductPage({ product }) {
  const p = PAGES[product];
  useEffect(() => { document.title = `${p.title} | FarmIntelytics`; }, [p.title]);
  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900 font-sans">
      <LandingNav />
      <header className="bg-[#F5FAF3] border-b border-[#E3EFDF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-14 sm:pt-32 sm:pb-16 grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] items-end">
          <div>
            <p className="text-sm font-medium text-[var(--brand-primary)]">{p.title}</p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-gray-900 mt-3">{p.headline}</h1>
            <p className="mt-5 text-lg text-gray-600 leading-relaxed max-w-2xl">{p.intro}</p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link to="/contact" className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)]">Talk to us <ArrowRight size={16} /></Link>
            <Link to="/developers" className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-gray-800 border border-gray-300 bg-white hover:bg-gray-50">Use it through the API</Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-16">
        <section>
          <p className="font-mono text-xs font-semibold text-[var(--brand-primary)]">How it works</p>
          <ol className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {p.steps.map(([t, x], i) => (
              <li key={t} className="rounded-2xl border border-gray-200 p-5">
                <span className="font-mono text-xs font-semibold text-[var(--brand-primary)]">STEP {i + 1}</span>
                <p className="mt-1 font-semibold text-gray-900">{t}</p>
                <p className="mt-1.5 text-sm text-gray-600 leading-relaxed">{x}</p>
              </li>
            ))}
          </ol>
          <ul className="mt-6 grid gap-2 sm:grid-cols-2 text-sm text-gray-700">
            {p.covers.map((c) => <li key={c} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-[var(--brand-primary)]" />{c}</li>)}
          </ul>
        </section>

        {p.sources && <section>
          <p className="font-mono text-xs font-semibold text-[var(--brand-primary)]">Sources</p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-gray-900">The maps and figures behind every result</h2>
          <div className="fi-table-wrap mt-5 w-full">
            <table className="fi-table w-full">
              <thead><tr><th>Source</th><th>What it gives</th></tr></thead>
              <tbody>
                {p.sources.map(([n, m]) => (
                  <tr key={n}><th scope="row" className="!py-3 font-semibold text-gray-900">{n}</th><td className="!py-3 text-gray-700">{m}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>}

        <section className="space-y-3">
          <h3 className="font-display text-lg font-semibold text-gray-900">Frequently asked questions</h3>
          <div className="divide-y divide-gray-100 border-y border-gray-100">
            {p.faqs.map(([q, a]) => (
              <details key={q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm sm:text-base font-semibold text-gray-900">
                  <span>{q}</span>
                  <ChevronDown size={17} className="shrink-0 text-gray-500 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-sm text-gray-600 leading-relaxed max-w-3xl">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-gray-100 pt-8 text-sm">
          <Link to="/pricing" className="font-semibold text-[var(--brand-primary)] hover:underline">Prices per hectare</Link>
          <Link to="/developers" className="font-semibold text-[var(--brand-primary)] hover:underline">Use it through the API</Link>
          <Link to="/contact" className="font-semibold text-[var(--brand-primary)] hover:underline">Talk to us</Link>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
