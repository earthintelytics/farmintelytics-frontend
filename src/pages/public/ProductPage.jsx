import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, ArrowRightLeft, BarChart3, BookOpen, CheckCircle2, ClipboardList, CloudRain, Droplets, FileText, Flame, Flower2, Gauge, Inbox, Layers, LayoutDashboard, Leaf, Map, MapPin, MapPinned, Mountain, Satellite, ShieldAlert, ShieldCheck, Shovel, Sprout, Target, Thermometer, Trees, TrendingUp, UserCheck, Users, Wallet, Waves } from 'lucide-react';
const ICONS = { ArrowRightLeft, BarChart3, BookOpen, CheckCircle2, ClipboardList, CloudRain, Droplets, FileText, Flame, Flower2, Gauge, Inbox, Layers, LayoutDashboard, Leaf, Map, MapPin, MapPinned, Mountain, Satellite, ShieldAlert, ShieldCheck, Shovel, Sprout, Target, Thermometer, Trees, TrendingUp, UserCheck, Users, Wallet, Waves };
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
      'Executive reports, and the Farm AI advisor to ask questions naturally',
      'In the portal, and in the FarmIntelytics phone app for the field',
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
      ['Water in the crop', "How much water the crop holds is read for every block on each clear picture, and compared with the block's normal."],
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
      ['Sentinel-2 and Landsat 8 and 9', 'Water in the crop'],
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
  // Farm credit & risk (owner, 14 Dec 2026): explain what we check for lenders, guarantee schemes and grant givers;
  // the page runs nothing (the old interactive estimator is gone). Crop type, irrigation, suitability for an
  // irrigation loan, and safety (violence, vandalism, theft, disasters), with ground checks wherever there is risk.
  credit: {
    title: 'Farm credit & risk',
    headline: 'Know the farm before you lend, and while the loan runs',
    intro: 'For banks, guarantee schemes such as NIRSAL, grant givers and insurers. We check each farm behind a loan or grant: that it is real and farmed, what it grows, whether it has water or can be irrigated, and whether the farm and the project are safe from violence, theft, vandalism and disasters. Satellite evidence first, then people on the ground wherever there is a risk.',
    steps: [
      ['Send the farms', 'Boundaries walked with the FarmIntelytics app or uploaded from your own list, with what the farmer says they grow and what the money is for: inputs, a pump, a borehole, drip lines.'],
      ['The farm’s past, from satellite', 'Several past seasons are read for each farm: was it farmed, what kind of crop, how many crop cycles a year, and was it green in the dry season, which means it is irrigated.'],
      ['Water, land and safety', 'Water sources and dry-season water, soil, slope and flooding, then the safety of the area: reported attacks, farmer and herder clashes, theft and vandalism nearby, fires and floods.'],
      ['Ground check and report', 'Where something is uncertain or risky, a field agent visits or the farmer sends geotagged photos. Each farm gets a report with its risk, the reasons and the evidence. You make the decision.'],
    ],
    covers: [
      'Rice, vegetables and other horticulture crops (tomato, okra, pepper, onion), cereals such as maize and sorghum, cassava and tree crops',
      'Irrigation loans and grants: is the farm irrigated today, and is there enough water for the pump or borehole being financed',
      'Safety of the farm and the project: violence, vandalism, theft, flooding, drought and fire',
      'Follow-up after the money is paid: run the check again after planting or in the dry season, and compare',
      'After the harvest, for inputs repaid in produce: was the crop planted, when was it harvested, and does what came back fit what the farm could grow',
      'One report per farm or per farmer group, with the evidence behind every finding',
    ],
    sources: [
      ['Sentinel-1 radar (ESA Copernicus)', 'Sees through cloud: rice and flooded fields, crop growth in the rainy season'],
      ['NISAR radar (NASA and ISRO)', 'L- and S-band radar, free and every 12 days: crop structure and soil moisture under cloud, added as its data becomes routinely available'],
      ['Sentinel-2 and Landsat 8 and 9', 'Crop type, crop cycles and dry-season greenness (irrigation)'],
      ['CHIRPS rainfall (UCSB Climate Hazards Center)', 'The dry months at the farm and drought years, over 10 years'],
      ['JRC Global Surface Water', 'Nearest river or lake, seasonal water and flooding history'],
      ['Copernicus DEM GLO-30, iSDAsoil Africa', 'Slope and soil pH'],
      ['NASA FIRMS, MODIS burnt area', 'Fires and burnt land near the farm'],
      ['ACLED incident records and field teams', 'Reported violence, clashes and unrest within 25 km in the last 12 months, confirmed locally'],
    ],
    faqs: [
      ['Can the satellite tell okra from tomato?', 'Not reliably on a small plot alone. Rice is easy to see from radar, and vegetables can be told apart from cereals, but small mixed vegetable plots need the farmer’s own word and a photo or a visit. The satellite then confirms the plot is farmed, season after season.'],
      ['How do you know a farm is irrigated?', 'A field that is green between November and March, when there is little or no rain, is being watered. Two or three crop cycles a year, wet soil in a dry spell and a water source nearby point the same way.'],
      ['How do you check the farm is safe?', 'We look at reported attacks, farmer and herder clashes, theft and vandalism around the farm, and at fire and flood risk. Where the area is risky, a local field team confirms the situation before the report is final.'],
      ['Does this decide who gets the loan?', 'No. We give the evidence and the risk for each farm. The bank, the guarantee scheme or the grant giver makes the decision.'],
      ['We give farmers seeds and inputs and they repay in produce. Can you see if they sell the harvest elsewhere?', 'Yes, as far as space allows. Send the date the inputs were given, what each farmer owes and delivered, and the yield you expect. We read when each farm was planted and harvested, and what it could have grown in that season. A farm harvested with nothing delivered, one that delivered much less than it grew, or one that delivered more than it could have grown is flagged for a visit. The satellite shows the harvest; where the produce went is confirmed on the ground.'],
      ['Does it keep checking the farm by itself?', 'No. You run the check again when you want to follow up, for example after planting or in the dry season, and compare the results.'],
      ['Can we use it in our own system?', 'Yes. The same check is in the API: send your farms, and each farm comes back with its risk, the reasons, the evidence and what to confirm on the ground.'],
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

// What makes each service page its own (owner, 1 Dec 2026): its pictures (FFB: our model's detections on our own
// field photos; farmer groups and suitability: drawn examples), the brand green, the pages a client sees in the
// platform (names from monitoring/catalogue.py and the FFB portal), and who it is for.
const EXTRAS = {
  cropHealth: {
    accent: '#3F8432', hero: '/crops/hero/estate_carbon.webp', gallery: ['/crops/maize.webp', '/crops/cocoa.webp', '/crops/rice.webp'],
    inside: [
      ['Farm overview', 'LayoutDashboard', 'Every block on the map, coloured by how it is doing, with the ones to visit first.'],
      ['Crop health', 'Leaf', 'How green and strong the crop is, measured the right way for each crop, block by block and over time.'],
      ['Leaf colour and canopy', 'Sprout', 'Leaf colour, which shows nitrogen, how fully the trees cover the ground for cocoa, and early growth for young crops.'],
      ['Compared with normal', 'TrendingUp', 'Each block against its own past seasons, so an unusual season stands out.'],
      ['Alerts and where to walk', 'MapPin', 'What changed, where, and a GPS point in the block for the field team.'],
      ['Executive reports', 'FileText', 'A designed PDF for the estate, with the evidence behind every finding.'],
    ],
    who: [['Estates and plantations', 'Every block followed, with early warnings before small problems spread.'],
      ['Farm managers and agronomists', 'Know which blocks to visit this week, and why.'],
      ['Co-operatives', 'Thousands of member farms in one view.']],
  },
  water: {
    accent: '#3F8432', hero: '/crops/rice.webp', gallery: ['/crops/sugarcane.webp', '/crops/sorghum.webp', '/crops/cashew.webp'],
    inside: [
      ['Water in the crop', 'Droplets', 'The water in the crop, block by block, compared with normal.'],
      ['Flooding and water', 'Waves', 'For rice: where fields are under water, from radar, even under cloud.'],
      ['Cloudy-season view', 'CloudRain', 'Radar pictures for oil palm and rice when clouds hide the colour pictures.'],
      ['Water demand', 'Gauge', 'For sugarcane: how much water the crop needs each week.'],
      ['Flowering weather', 'Flower2', 'For cashew: the weather at flowering, when it matters most.'],
      ['Weather and climate', 'Thermometer', 'Daily rain and temperature on the farm.'],
    ],
    who: [['Irrigated schemes', 'Rice and sugarcane: water on time, in the right fields.'],
      ['Rain-fed farms', 'See dry spells in the crop, not only in the rain gauge.'],
      ['Estates near rivers', 'Know which blocks flooded and for how long.']],
  },
  groups: {
    accent: '#3F8432', hero: '/illustrations/farmer_group_parcels.webp', gallery: ['/crops/hero/field_logs.webp', '/crops/field_logs.webp', '/crops/cassava.webp'],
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
    accent: '#3F8432', hero: '/ffb-pictures/ffb_detect_4.webp', gallery: ['/ffb-pictures/ffb_detect_1.webp', '/ffb-pictures/ffb_detect_2.webp', '/ffb-pictures/ffb_detect_3.webp'],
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
    accent: '#3F8432', hero: '/illustrations/suitability_map.webp', gallery: ['/crops/maize.webp', '/crops/cassava.webp', '/crops/millet.webp'],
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
  credit: {
    accent: '#3F8432', hero: '/crops/hero/finance.webp', gallery: ['/crops/rice.webp', '/crops/field_logs.webp', '/crops/hero/smallholder.webp'],
    inside: [
      ['The farm is real', 'MapPinned', 'The land is there, it is the size claimed, and a crop has grown on it in the last three years.'],
      ['What it grows', 'Sprout', 'Rice, vegetables, cereals or tree crops, checked against what the farmer says.'],
      ['Irrigation today', 'Droplets', 'Green in the dry season and crop cycles per year show whether the farm already has water.'],
      ['Fit for an irrigation loan', 'Waves', 'Water through the dry season, soil, slope and flooding, before a pump or borehole is financed.'],
      ['Safety and security', 'ShieldAlert', 'Violence, farmer and herder clashes, theft and vandalism around the farm and the project.'],
      ['Disasters', 'Flame', 'Flood, drought and fire risk, and any new event while the loan runs.'],
      ['The farm’s track record', 'TrendingUp', 'Past seasons from satellite, a history for farmers who have no bank records.'],
      ['After the harvest', 'ClipboardList', 'For seeds and inputs repaid in produce: planting and harvest dates from space, the quantity the farm could have grown, and deliveries that do not fit.'],
      ['Report', 'FileText', 'The risk for each farm or group, the reasons and the evidence, ready for a credit committee or a funder.'],
    ],
    who: [['Guarantee schemes such as NIRSAL', 'Know the farms behind each guaranteed loan, and lose less to bad ones.'],
      ['Banks and microfinance', 'Lend on evidence, not only paperwork, and see trouble early while the loan runs.'],
      ['Grant givers and programmes', 'Choose the farms where irrigation will help most, and show the change before and after.'],
      ['Insurers', 'Rain, flood and crop records for cover sold with the loan.']],
  },
  carbon: {
    accent: '#3F8432', hero: '/crops/estate_carbon.webp', gallery: ['/crops/cocoa.webp', '/crops/hero/advisor.webp', '/crops/rubber.webp'],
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
const IN_API = new Set(['suitability', 'carbon', 'credit']);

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
            {/* A step may carry an icon name in the middle ([title, icon, text]): the text is always the last item */}
            {p.steps.map((s) => [s[0], s[s.length - 1]]).map(([t, d], i) => (
              <li key={t}>
                <p className="text-xs font-semibold" style={{ color: x.accent }}>Step {i + 1}</p>
                <p className="mt-3 font-semibold text-gray-900">{t}</p>
                <p className="mt-1.5 text-sm text-gray-600 leading-relaxed">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Who it is for, and what it covers */}
        <section className="bg-[var(--band-green-soft)] border-y border-[var(--band-green-line)]">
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
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
