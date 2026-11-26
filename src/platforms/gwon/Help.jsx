/**
 * GWON help: what every page and sub-page shows, how to use it, where its figures come from, and a button that
 * opens it. Searchable. Plain layout (headings, text, thin dividers): no coloured boxes.
 */
import { useMemo, useState } from 'react';
import { Search, ArrowRight } from 'lucide-react';

const BASICS = [
  ['The four tabs', 'Home is the front page. Monitor holds the dashboard, the maps, the analysis and planning tools. Reports holds the printable reports, the Results Framework, programmes, story maps, data, the glossary and this help. The Assistant answers questions in plain words.'],
  ['The filters', 'At the top of Monitor and Reports: choose a state, then an LGA and a ward; the map date; and the years for the yearly charts. Every page follows them. Reset clears them. With no state chosen, pages show all eleven frontline states.'],
  ['The menu', 'On the left (at the top on a phone). Monitor pages are grouped: Dashboard, Advisory and inclusion, Maps, Analysis and Planning.'],
  ['The (i) buttons', 'Every page title, chart and map layer has an (i). It says what the figure means and where it comes from. Nothing on GWON is a forecast unless it says so.'],
  ['Charts', 'Hover (or tap) a chart to read its figures. The CSV button above a chart downloads exactly what it draws.'],
  ['Light or dark', 'The sun and moon button switches the whole platform to dark mode, for a control room or the evening.'],
  ['The tour', 'The Tour button in the header opens the dashboard and points at the filters, tabs, menu and charts, step by step.'],
  ['Signing in', 'Anyone can see the maps, dashboard and analysis. The Agency’s staff and partners sign in (Sign in, top right) to use the project registry, the Assistant, programme publishing and report downloads. Accounts are given by the Agency’s GWON administrator.'],
];

const SECTIONS = [
  {
    title: 'Home',
    pages: [
      { tab: 'home', page: null, name: 'Home', what: 'The front page of the observatory: what GWON is, the frontline at a glance, how the observatory works, and doors into each tool.', how: 'Choose a door (maps, climate, people, planning) or a tool card’s “Go there” to open that page. Sign in from the top right.' },
    ],
  },
  {
    title: 'Monitor: Dashboard',
    pages: [
      { page: 'overview', name: 'Overview', what: 'The frontline (or the state you choose) on one page: area, registered sites, rain this season against normal, the state driest against last year, and charts by state and month.', how: 'Pick a state in the filters to see only that state. Hover the bars for exact figures.', src: 'geoBoundaries (areas), ERA5 through Open-Meteo (rain, one point inside each state), the Project registry (sites).' },
    ],
  },
  {
    title: 'Monitor: Advisory and inclusion',
    pages: [
      { page: 'advisor', name: 'Advisor', what: 'What to do now, this season and for the future, for the state, LGA or ward in the filters. Each piece of advice says why.', how: 'Choose the area in the filters; read the advice from top (now) to bottom (future).', src: 'The drought record, the season so far, the 16-day and seasonal forecasts, land cover, people and climate futures.' },
      { page: 'resilience', name: 'Climate resilience', what: 'How exposed each state is to drought and heat, how sensitive its people are, and the state of its land, combined in one score.', how: 'Move the weights to change how much each part counts; the ranking updates at once.' },
      { page: 'gender', name: 'Gender and youth', what: 'Women, men and young people in each state, and the gender and youth figures the Agency publishes in its programmes.', src: 'OCHA population statistics 2022; Agency programme reports.' },
    ],
  },
  {
    title: 'Monitor: Maps',
    pages: [
      { page: 'map', name: 'Map', what: 'How green the land is now, with every registered site. More than twenty layers: satellite picture, vegetation (NDVI and EVI), plant growth, soil moisture, rainfall, land surface heat, floods, fires, forest loss, protected areas, land cover, population, night lights, drought hazard and soil (carbon, pH, clay, sand, nitrogen).', how: 'Open the Layers panel to switch layers on or off, set their opacity and read their legend. The strip under the map is the time slider: step through the year, press play, change speed, or pick a day in the calendar. Split screen compares two dates side by side or with a swipe line. Choosing an LGA or ward zooms in and shows sharp satellite imagery underneath.' },
      { page: 'atlas', name: 'Baseline atlas', what: 'The same layers for every state, so progress is always measured against a fixed starting point.', how: 'Pick a state and a layer; compare it with later dates on the Map.' },
      { page: 'registry', name: 'Project registry', what: 'Every restoration site in one place: shelterbelts, woodlots, orchards, water points, with name, programme, partner, state and hectares.', how: 'Sign in, then load a GeoJSON file of site boundaries. Sites then appear on the map, the dashboard and in monitoring.', signin: true },
      { page: 'monitoring', name: 'Restoration monitoring', what: 'Each registered site compared with itself: the same 16-day picture this year and a year before, to see whether it is growing, holding or lost.', how: 'Choose a site, or a state to see its sites; look for sites that are browner than last year.' },
      { page: 'warning', name: 'Early warning', what: 'Signs that planted sites are at risk: dry soil where roots reach, and rain that has not come.', how: 'Check the states and sites flagged at the top first; open the Map for the detail.' },
      { page: 'planning', name: 'Planning', what: 'Where restoration helps most and is likely to succeed: land cover shows what is there now, population shows who it serves.', how: 'Switch between land cover and population; zoom to an LGA to choose places.' },
    ],
  },
  {
    title: 'Monitor: Analysis',
    pages: [
      { page: 'drought', name: 'Drought', what: 'This season’s rain against a normal season (the 2015–2024 mean), and how long the dry spells were, every state and every year.', how: 'Choose a state for its season curve; use the years filter for the yearly charts.', src: 'ERA5 at one point inside each state: read it as that point’s rain, not the whole state’s.' },
      { page: 'indices', name: 'Drought indices', what: 'The standard drought indices month by month since 1991: SPI (rain only) and SPEI (rain minus evaporation) at 1 to 12 months, percent of normal and deciles, in the WMO drought classes.', how: 'Choose the index and its time scale (1, 3, 6 or 12 months); below −1 is a moderate drought, below −2 extreme.' },
      { page: 'water', name: 'Water stress', what: 'Whether plants get the water the air takes from them: rain minus evaporation, the year’s aridity, hot days (40 °C or more) and topsoil moisture.', src: 'ERA5; evaporation by the FAO-56 method.' },
      { page: 'landuse', name: 'Land use change', what: 'Hectares of each land type every year, and the change between two years you choose. This is the land-cover input of the Great Green Wall’s first core indicator.', how: 'Choose two years in the filters to see what was gained and lost.', src: 'ESA Climate Change Initiative land cover, 300 m, yearly.' },
      { page: 'climate', name: 'Climate and rain', what: 'Rain, temperature and the season’s progress at one point inside each state, this year against past years.', src: 'ERA5 reanalysis (ECMWF) through the Open-Meteo archive.' },
      { page: 'futures', name: 'Climate futures', what: 'How heat, rain and dry spells may change: Nigeria under four emissions scenarios to 2100, and each state model by model to 2050.', how: 'Choose a scenario; the lower scenarios show what cutting emissions avoids.', src: 'CMIP6, through the World Bank Climate Change Knowledge Portal and Open-Meteo (HighResMIP).' },
      { page: 'people', name: 'People and livelihoods', what: 'Population, multidimensional poverty and people displaced in each frontline state.', how: 'Click a state to see it in more detail.', src: 'OCHA COD-PS 2022, Global MPI (DHS 2024), IOM DTM.' },
    ],
  },
  {
    title: 'Monitor: Planning',
    pages: [
      { page: 'slm', name: 'Land management', what: 'Which land management practices fit the rain and land here, how cropland is changing, and where to look at the soil.' },
      { page: 'scenarios', name: 'Scenario planner', what: 'Plan a restoration with your own assumptions and see how many trees could live through the droughts the record shows, with carbon, cost and people reached.', how: 'Enter your own assumptions (hectares, species, survival, years, the cost of planting and of replacing a dead tree); add up to four scenarios and compare them side by side.' },
      { page: 'compare', name: 'Compare', what: 'Any yearly series side by side for the states you tick, or years against each other for one state.', how: 'Tick the states and choose the series; download the figures as CSV.' },
    ],
  },
  {
    title: 'Reports',
    pages: [
      { tab: 'reports', page: 'report', name: 'Report', what: 'A printable report of the kind you choose: summary, drought, water stress, land cover change or restoration sites.', how: 'Choose the kind, then the state and years in the filters. Print it, or save it as PDF from the print window.' },
      { tab: 'reports', page: 'research', name: 'Research report', what: 'A full study in the shape of a research paper: study area, data and methods, rain, drought, heat, land cover, people, climate futures, recommendations, limitations and references.', how: 'Follows the state filter; print or save as PDF.' },
      { tab: 'reports', page: 'results', name: 'Results Framework', what: 'The five core indicators of the Great Green Wall Accelerator Harmonized Results Framework, reported to the UNCCD each year. GWON calculates the satellite-based ones the same way every year.' },
      { tab: 'reports', page: 'programmes', name: 'Programmes', what: 'The programme indicators the Agency publishes (ACReSAL, the Great Green Wall Accelerator, state programmes): baseline, target, achieved and source.', how: 'Signed-in staff add and publish indicators; everyone can read them.', signin: true },
      { tab: 'reports', page: 'stories', name: 'Story maps', what: 'Chapters of words, maps and charts that change as the reader scrolls.', how: 'Open a story and scroll; share it with its link.' },
      { tab: 'reports', page: 'catalogue', name: 'Data and API', what: 'GWON’s datasets as an open catalogue (STAC), free to download, and the public API for other systems.' },
      { tab: 'reports', page: 'glossary', name: 'Glossary', what: 'Every term used on GWON in plain words: NDVI, SPI, SPEI, aridity, land cover classes and more.' },
      { tab: 'reports', page: 'models', name: 'Models', what: 'What GWON calculates now, and the models planned for the full platform.' },
      { tab: 'reports', page: 'about', name: 'About GWON', what: 'The platform, its data, who it is for, and the photograph credits.' },
    ],
  },
  {
    title: 'Assistant',
    pages: [
      { tab: 'assistant', page: null, name: 'Assistant', what: 'Ask questions in plain words. It answers only from the figures GWON shows (states, areas, climate, registered sites) and says where each comes from.', how: 'Sign in, type a question such as “Which state had the driest season?”, and follow up.', signin: true },
    ],
  },
];

export default function Help({ go }) {
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return SECTIONS;
    return SECTIONS.map((sec) => ({ ...sec, pages: sec.pages.filter((p) => [p.name, p.what, p.how, p.src].join(' ').toLowerCase().includes(s)) })).filter((sec) => sec.pages.length);
  }, [q]);
  const basics = BASICS.filter(([t, d]) => !q.trim() || `${t} ${d}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="space-y-8">
      <label className="flex items-center gap-2 max-w-lg px-3 py-2.5 rounded-xl border border-gray-200 bg-white">
        <Search size={16} className="text-gray-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the help, e.g. drought, layers, print" className="flex-1 bg-transparent text-sm outline-none" aria-label="Search the help" />
      </label>

      {!q.trim() && (
        <nav aria-label="Help contents" className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <a href="#help-basics" onClick={(e) => { e.preventDefault(); document.getElementById('help-basics')?.scrollIntoView({ behavior: 'smooth' }); }} className="font-semibold text-[#007248] hover:underline">Using GWON</a>
          {SECTIONS.map((s, i) => (
            <a key={s.title} href={`#help-${i}`} onClick={(e) => { e.preventDefault(); document.getElementById(`help-${i}`)?.scrollIntoView({ behavior: 'smooth' }); }} className="font-semibold text-[#007248] hover:underline">{s.title}</a>
          ))}
        </nav>
      )}

      {basics.length > 0 && (
        <section id="help-basics" className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-gray-900">Using GWON</h2>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4">
            {basics.map(([t, d]) => (
              <div key={t}><dt className="text-sm font-semibold text-gray-900">{t}</dt><dd className="text-sm text-gray-700 mt-0.5">{d}</dd></div>
            ))}
          </dl>
        </section>
      )}

      {shown.map((sec) => (
        <section key={sec.title} id={`help-${SECTIONS.findIndex((x) => x.title === sec.title)}`} className="space-y-1">
          <h2 className="font-display text-xl font-semibold text-gray-900 pb-2">{sec.title}</h2>
          <div className="divide-y divide-gray-200 border-t border-gray-200">
            {sec.pages.map((p) => (
              <article key={p.name} className="py-4 grid grid-cols-1 lg:grid-cols-[220px_1fr_auto] gap-x-6 gap-y-2">
                <h3 className="font-semibold text-gray-900">{p.name}{p.signin && <span className="block text-xs font-normal text-gray-500 mt-0.5">Needs sign-in</span>}</h3>
                <div className="space-y-1.5 text-sm text-gray-700 max-w-3xl">
                  <p><span className="font-semibold text-gray-900">What it shows: </span>{p.what}</p>
                  {p.how && <p><span className="font-semibold text-gray-900">How to use it: </span>{p.how}</p>}
                  {p.src && <p className="text-gray-500"><span className="font-semibold">Data: </span>{p.src}</p>}
                </div>
                <div>
                  <button type="button" onClick={() => go(p.tab || 'monitor', p.page)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007248] hover:underline whitespace-nowrap">Open {p.name} <ArrowRight size={14} /></button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
      {!basics.length && !shown.length && <p className="text-sm text-gray-600">Nothing matches “{q}”. Try another word, or ask the Assistant.</p>}
    </div>
  );
}
