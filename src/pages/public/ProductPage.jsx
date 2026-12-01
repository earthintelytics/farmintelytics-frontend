import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, ArrowRightLeft, BarChart3, BookOpen, CheckCircle2, ClipboardList, CloudRain, Droplets, FileText, Flower2, Gauge, Inbox, Layers, LayoutDashboard, Leaf, Map, MapPin, MapPinned, Mountain, Satellite, ShieldCheck, Shovel, Sprout, Target, Thermometer, Trees, TrendingUp, UserCheck, Users, Wallet, Waves } from 'lucide-react';
const ICONS = { ArrowRightLeft, BarChart3, BookOpen, CheckCircle2, ClipboardList, CloudRain, Droplets, FileText, Flower2, Gauge, Inbox, Layers, LayoutDashboard, Leaf, Map, MapPin, MapPinned, Mountain, Satellite, ShieldCheck, Shovel, Sprout, Target, Thermometer, Trees, TrendingUp, UserCheck, Users, Wallet, Waves };
import LandingNav from '../landing/components/LandingNav';
import LandingFooter from '../landing/components/LandingFooter';
import { creditFor } from '../landing/components/photoCredits';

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
      ['Compared with normal', 'TrendingUp', 'Each block is compared with its own history, so a block that is weaker than usual stands out.'],
      ['Alerts and where to walk', 'MapPin', 'A weak patch gets an alert and a GPS point inside the block. Your team checks it on the ground, and the visit is recorded.'],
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
      ['Carbon in the soil', 'Shovel', 'Read for each plot from the ISRIC SoilGrids map, for the top 30 cm.'],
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

// What makes each service page its own (owner, 1 Dec 2026): its photos, its colour, the pages a client sees in the
// platform (names from monitoring/catalogue.py and the FFB portal), and who it is for.
const EXTRAS = {
  cropHealth: {
    accent: '#3F8432', hero: '/crops/hero/estate_carbon.webp', gallery: ['/crops/maize.webp', '/crops/cocoa.webp', '/crops/rice.webp'],
    inside: [
      ['Farm overview', 'LayoutDashboard', 'Every block on the map, coloured by how it is doing, with the ones to visit first.'],
      ['Crop health', 'Leaf', 'The main health measure for the crop (EVI or NDVI), block by block and over time.'],
      ['Leaf colour and canopy', 'Sprout', 'Leaf colour (RECI) for nitrogen, canopy cover (LAI) for cocoa, early growth (MSAVI2) for young crops.'],
      ['Compared with normal', 'TrendingUp', 'Each block against its own history (VCI), so an unusual season stands out.'],
      ['Alerts and where to walk', 'MapPin', 'What changed, where, and a GPS point in the block for the field team.'],
      ['Executive reports', 'FileText', 'A designed PDF for the estate, with the evidence behind every finding.'],
    ],
    who: [['Estates and plantations', 'Every block followed, with early warnings before small problems spread.'],
      ['Farm managers and agronomists', 'Know which blocks to visit this week, and why.'],
      ['Co-operatives', 'Thousands of member farms in one view.']],
  },
  water: {
    accent: '#1C6E9C', hero: '/crops/rice.webp', gallery: ['/crops/sugarcane.webp', '/crops/sorghum.webp', '/crops/cashew.webp'],
    inside: [
      ['Water (NDMI)', 'Droplets', 'The water in the crop, block by block, compared with normal.'],
      ['Flooding and water', 'Waves', 'For rice: where fields are under water, from radar, even under cloud.'],
      ['Cloudy-season view', 'CloudRain', 'Radar pictures for oil palm and rice when clouds hide the colour pictures.'],
      ['Water demand', 'Gauge', 'For sugarcane: how much water the crop needs (ETc).'],
      ['Flowering weather', 'Flower2', 'For cashew: the weather at flowering, when it matters most.'],
      ['Weather and climate', 'Thermometer', 'Daily rain and temperature on the farm.'],
    ],
    who: [['Irrigated schemes', 'Rice and sugarcane: water on time, in the right fields.'],
      ['Rain-fed farms', 'See dry spells in the crop, not only in the rain gauge.'],
      ['Estates near rivers', 'Know which blocks flooded and for how long.']],
  },
  groups: {
    accent: '#9A6A00', hero: '/crops/smallholder.webp', gallery: ['/crops/hero/field_logs.webp', '/crops/field_logs.webp', '/crops/cassava.webp'],
    inside: [
      ['Members and parcels', 'Users', 'The register: every member, their parcels, area and check result, with search and export.'],
      ['Registration forms', 'ClipboardList', 'Your own form for the field, with photos, a walked boundary and a signature.'],
      ['Answers to review', 'Inbox', 'What the field team sent, checked before it joins the register.'],
      ['Parcel map', 'Map', "Every member's parcels on a satellite map."],
      ['Field monitoring', 'Satellite', 'Crop health, water and weather for member farms, and which need a visit.'],
      ['Group carbon and EUDR passport', 'ShieldCheck', 'Carbon per group and member, and where each member’s land is for EU buyers.'],
    ],
    who: [['Co-operatives', 'One clean register for every member and parcel.'],
      ['Outgrower schemes', 'Follow every outgrower’s farm without visiting each one.'],
      ['Buyers and programmes', 'Evidence of where produce comes from, member by member.']],
  },
  ffb: {
    accent: '#B54708', hero: '/crops/oil_palm.webp', gallery: ['/crops/suitability.webp', '/crops/estate_carbon.webp', '/crops/hero/estate_carbon.webp'],
    inside: [
      ['Dashboard', 'LayoutDashboard', 'Bunches harvested and picked today and over time, for the whole estate.'],
      ['Approvals', 'CheckCircle2', 'Each record with its checks, and the reason for every flag, for the supervisor to approve.'],
      ['Workers', 'UserCheck', 'What each harvester and picker did, and how efficiently.'],
      ['Blocks and yield', 'BarChart3', 'Harvest per block, bunch weight and yield, compared with history.'],
      ['Map', 'MapPinned', 'Every block’s harvest status, and where each record was made.'],
      ['Settlement and pay', 'Wallet', 'Pay rates, settlement runs, and itemised and total pay lists to export.'],
    ],
    who: [['Oil palm estates', 'Every bunch counted where it is cut.'],
      ['Supervisors and payroll', 'Approve with evidence, pay from approved work only.'],
      ['Estate management', 'Harvest compared with loading, block by block, day by day.']],
  },
  suitability: {
    accent: '#5B7F1F', hero: '/crops/suitability_palm.webp', gallery: ['/crops/maize.webp', '/crops/cassava.webp', '/crops/millet.webp'],
    inside: [
      ['Class map', 'Layers', 'Every 30 m square of the field rated S1, S2, S3 or N.'],
      ['What limits each field', 'Mountain', 'The factors that hold a field back, such as slope, rain or soil pH.'],
      ['How sure the rating is', 'Target', 'Shown with every result, with the sources named.'],
      ['PDF report', 'FileText', 'The designed suitability report, ready to share.'],
    ],
    who: [['Investors and estates', 'Choose land, or plan an expansion, before planting.'],
      ['Programmes and agencies', 'Know where a crop will do well across a region.'],
      ['Farmers', 'Pick the right crop for the field you have.']],
  },
  carbon: {
    accent: '#2F6B5A', hero: '/crops/estate_carbon.webp', gallery: ['/crops/cocoa.webp', '/crops/hero/advisor.webp', '/crops/rubber.webp'],
    inside: [
      ['Carbon in the crop', 'Trees', 'Above ground and in the roots, per plot, as a low to high range.'],
      ['Carbon in the soil', 'Shovel', 'The top 30 cm, from the ISRIC SoilGrids map.'],
      ['The change', 'ArrowRightLeft', 'Compared with the earlier land use, with tillage, inputs and fertiliser.'],
      ['Sources and limits', 'BookOpen', 'Named in every result, so the estimate can be checked.'],
    ],
    who: [['Estates reporting ESG', 'A clear, sourced figure for disclosure.'],
      ['Lenders and buyers', 'Evidence of how the land has changed.'],
      ['Agroforestry projects', 'Plan what the land could hold.']],
  },
};

// Only these services are in the public API (api_platform/products): the others are offered in the platform and app.
const IN_API = new Set(['suitability', 'carbon']);

function Kicker({ color, children }) {
  return <p className="font-mono text-xs font-semibold uppercase tracking-wide" style={{ color }}>{children}</p>;
}

export default function ProductPage({ product }) {
  const p = PAGES[product];
  const x = EXTRAS[product];
  const api = IN_API.has(product);
  useEffect(() => { document.title = `${p.title} | FarmIntelytics`; }, [p.title]);
  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900 font-sans">
      <LandingNav />

      {/* Hero: the service's own photo and colour */}
      <header className="border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-12 sm:pt-28 sm:pb-16 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center">
          <div className="min-w-0">
            <p className="text-sm font-semibold" style={{ color: x.accent }}>{p.title}</p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-gray-900 mt-2 leading-[1.08]">{p.headline}</h1>
            <p className="mt-5 text-lg text-gray-600 leading-relaxed">{p.intro}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/contact" className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)]">Talk to us <ArrowRight size={16} /></Link>
              <Link to={api ? '/developers' : '/services'} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-gray-800 border border-gray-300 bg-white hover:bg-gray-50">{api ? 'Use it through the API' : 'All services'}</Link>
            </div>
          </div>
          <figure className="relative overflow-hidden rounded-3xl h-64 sm:h-80 lg:h-[26rem]">
            <img src={x.hero} alt="" data-credit={creditFor(x.hero)} className="absolute inset-0 w-full h-full object-cover" />
          </figure>
        </div>
      </header>

      <main className="flex-1 w-full">
        {/* What the client sees: the service's own pages */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <Kicker color={x.accent}>In the platform</Kicker>
          <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900">What you see</h2>
          <div className="mt-8 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {x.inside.map(([t, icon, d]) => {
              const Icon = ICONS[icon] || Check;
              return (
                <div key={t} className="flex gap-3.5">
                  <Icon size={22} strokeWidth={1.75} className="mt-0.5 shrink-0" style={{ color: x.accent }} aria-hidden="true" />
                  <div>
                    <h3 className="font-semibold text-gray-900">{t}</h3>
                    <p className="mt-1 text-sm text-gray-600 leading-relaxed">{d}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Photos */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid gap-3 grid-cols-3">
            {x.gallery.map((src) => (
              <figure key={src} className="relative overflow-hidden rounded-2xl h-32 sm:h-48 lg:h-56">
                <img src={src} alt="" data-credit={creditFor(src)} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
              </figure>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <Kicker color={x.accent}>How it works</Kicker>
          <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900">From your fields to an answer</h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {p.steps.map(([t, d], i) => (
              <li key={t}>
                <span className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold text-white" style={{ background: x.accent }}>{i + 1}</span>
                <p className="mt-3 font-semibold text-gray-900">{t}</p>
                <p className="mt-1.5 text-sm text-gray-600 leading-relaxed">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Who it is for, and what it covers */}
        <section className="bg-[#F5FAF3] border-y border-[#E3EFDF]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div>
              <Kicker color={x.accent}>Who it is for</Kicker>
              <div className="mt-6 space-y-5">
                {x.who.map(([t, d]) => (
                  <div key={t}>
                    <h3 className="font-semibold text-gray-900">{t}</h3>
                    <p className="mt-1 text-sm text-gray-600 leading-relaxed">{d}</p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <Kicker color={x.accent}>What it covers</Kicker>
              <ul className="mt-6 space-y-3 text-sm text-gray-700">
                {p.covers.map((c) => <li key={c} className="flex gap-2.5"><Check size={16} className="mt-0.5 shrink-0" style={{ color: x.accent }} />{c}</li>)}
              </ul>
            </div>
          </div>
        </section>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-16">
          {p.sources && <section>
            <Kicker color={x.accent}>Sources</Kicker>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-gray-900">The maps and figures behind every result</h2>
            <div className="fi-table-wrap mt-6 w-full">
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
            <Link to="/services" className="font-semibold text-[var(--brand-primary)] hover:underline">All services</Link>
            <Link to="/pricing" className="font-semibold text-[var(--brand-primary)] hover:underline">Prices per hectare</Link>
            {api && <Link to="/developers" className="font-semibold text-[var(--brand-primary)] hover:underline">Use it through the API</Link>}
            <Link to="/contact" className="font-semibold text-[var(--brand-primary)] hover:underline">Talk to us</Link>
          </div>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
