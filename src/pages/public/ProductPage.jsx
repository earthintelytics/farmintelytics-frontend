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

        <section>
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
        </section>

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
