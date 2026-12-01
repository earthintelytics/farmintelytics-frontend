import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { useLoader } from '../../components/page/useLoader';
import { fetchOrganizations } from '../../services/adminApi';
import { Page, Button } from '../components/ui';

/**
 * Managed platforms: the platforms Earthintelytics builds and runs for an organisation, on the same engine. One short
 * row per platform (a list that grows by rows, not by tall cards), with what needs attention first: how many of its
 * datasets are late. Details opens who has it (the service in Licence), its catalogue, the integrations it uses and
 * each dataset with its last update (from the platform's STAC catalogue) and how it is refreshed. Prototype:
 * refreshing from here, as a pipeline run, comes with the full platform; today the scripts are run by the team.
 */
const PLATFORMS = [
  {
    id: 'platform-gwon', name: 'GreenWall Observatory Nigeria (GWON)', client: 'National Agency for the Great Green Wall', url: '/platforms/gwon', stac: '/gwon-data/stac/catalog.json', status: 'Prototype',
    integrations: 'AI settings (Assistant), NASA FIRMS (fire points), Earth Engine (forestry layers)',
    scripts: {
      'climate-series': 'scripts/gwon_climate_series.py', 'drought-indices': 'scripts/gwon_drought_indices.py', 'climate-projections': 'scripts/gwon_projections.py',
      'land-use': 'scripts/gwon_landcover_series.py', 'cropland-kinds': 'scripts/gwon_cropland_series.py', people: 'scripts/gwon_socioeconomic.py',
      'people-by-lga-ward': 'scripts/gwon_people_drilldown.py', 'admin-boundaries': 'scratch boundaries script (OCHA, GRID3)', 'frontline-states': 'geoBoundaries (fixed)',
    },
    cadence: { 'climate-series': 'Weekly', 'drought-indices': 'Monthly', 'climate-projections': 'Yearly', 'land-use': 'When ESA publishes a year', 'cropland-kinds': 'When ESA publishes a year', people: 'Yearly', 'people-by-lga-ward': 'Yearly', 'admin-boundaries': 'When boundaries change', 'frontline-states': 'Fixed' },
  },
];

// How long each refresh cycle may run before a dataset counts as late (days). Others are never late.
const LATE_AFTER = { Weekly: 10, Monthly: 35, Yearly: 400 };
const DAY = 86400000;
const daysSince = (iso, now) => (iso ? Math.floor((now - new Date(iso).getTime()) / DAY) : null);
const ago = (d) => (d == null ? '' : d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`);

/** The platform's datasets from its STAC catalogue, each with its age and whether it is late. */
function useDatasets(p) {
  const [state, setState] = useState({ rows: null, error: false });
  useEffect(() => {
    let live = true;
    const now = Date.now();
    fetch(p.stac).then((r) => r.json())
      .then((cat) => Promise.all(cat.links.filter((l) => l.rel === 'child')
        .map((l) => fetch(p.stac.replace('catalog.json', l.href.replace('./', ''))).then((r) => r.json()).catch(() => null))))
      .then((cols) => {
        const rows = cols.filter(Boolean).map((c) => {
          const updated = c.assets?.data?.updated || null;
          const cadence = p.cadence[c.id] || 'Not set';
          const days = daysSince(updated, now);
          const late = days != null && LATE_AFTER[cadence] != null && days > LATE_AFTER[cadence];
          return { id: c.id, title: c.title, source: c.providers?.[0]?.name || 'Not named', updated, days, cadence, late, how: p.scripts[c.id] || 'Not set' };
        }).sort((a, b) => Number(b.late) - Number(a.late) || a.title.localeCompare(b.title));
        if (live) setState({ rows, error: false });
      })
      .catch(() => live && setState({ rows: [], error: true }));
    return () => { live = false; };
  }, [p]);
  return state;
}

function PlatformRow({ p, orgs, orgsLoading }) {
  const navigate = useNavigate();
  const { rows, error } = useDatasets(p);
  const holders = orgs.filter((o) => (o.allowed_modules || []).includes(p.id));
  const late = rows ? rows.filter((r) => r.late).length : 0;
  const newest = rows && rows.length ? rows.reduce((a, r) => (r.updated && (!a || r.updated > a) ? r.updated : a), null) : null;
  const dataLine = !rows ? 'Reading the catalogue…' : error ? 'The catalogue could not be read' : `${rows.length} datasets${late ? `, ${late} late` : ', all on time'}`;

  return (
    <details className="group">
      <summary className="list-none cursor-pointer grid gap-2 md:gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)_minmax(0,0.8fr)_auto] items-center px-5 py-4 hover:bg-gray-50 [&::-webkit-details-marker]:hidden">
        <div className="min-w-0">
          <p className="font-semibold text-gray-900">{p.name}</p>
          <p className="text-sm text-gray-600">For {p.client} · {p.status}</p>
        </div>
        <p className="text-sm text-gray-700">{orgsLoading ? '…' : holders.length === 1 ? '1 organisation' : `${holders.length} organisations`}</p>
        <div className="text-sm">
          <p className={late || error ? 'font-semibold text-amber-700' : 'text-gray-700'}>{dataLine}</p>
          {newest && <p className="text-xs text-gray-500">Last update {ago(daysSince(newest, Date.now()))}</p>}
        </div>
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--brand-primary)]">
          <span className="group-open:hidden">Details</span><span className="hidden group-open:inline">Less</span>
          <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
        </span>
      </summary>

      <div className="px-5 pb-6 space-y-6">
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-3 text-sm">
          <div>
            <dt className="text-xs font-semibold text-gray-500">Organisations with it</dt>
            <dd className="mt-1 text-gray-900">{holders.map((o) => o.display_name || o.schema_name).join(', ') || 'None yet'}</dd>
            <dd className="mt-1 text-xs text-gray-500">Switch the service on in an organisation's Licence to let its staff sign in.</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-gray-500">Data catalogue</dt>
            <dd className="mt-1"><a href={p.stac} target="_blank" rel="noreferrer" className="font-semibold text-[var(--brand-primary)] hover:underline">STAC catalogue</a></dd>
            <dd className="mt-1 text-xs text-gray-500">Public and free to download, listed on the platform's Data and API page.</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-gray-500">Integrations it uses</dt>
            <dd className="mt-1 text-gray-900">{p.integrations}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap gap-2">
          <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-700 bg-white border border-gray-300 hover:bg-gray-50"><ExternalLink size={15} />Open the platform</a>
          <Button variant="secondary" onClick={() => navigate('/admin/organizations')}>Give it to an organisation</Button>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-semibold text-gray-900">Datasets and their refresh</p>
          {!rows ? <p className="text-sm text-gray-500">Reading the catalogue…</p> : error ? <p className="text-sm text-amber-700">The catalogue at {p.stac} could not be read.</p> : (
            <div className="fi-table-wrap">
              <table className="fi-table min-w-[760px]">
                <thead><tr><th>Dataset</th><th>Source</th><th>Updated</th><th>Refresh</th><th>How</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="font-medium text-gray-900">{r.title}</td>
                      <td className="text-gray-600">{r.source}</td>
                      <td className={r.late ? 'font-semibold text-amber-700' : 'text-gray-700'}>
                        {r.updated ? <>{r.updated.slice(0, 10)}<span className="block text-xs font-normal">{ago(r.days)}{r.late ? ', late' : ''}</span></> : 'Not given'}
                      </td>
                      <td className="text-gray-700">{r.cadence}</td>
                      <td className="font-mono text-xs text-gray-600">{r.how}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-gray-500">Late: older than its refresh cycle allows (weekly 10 days, monthly 35, yearly 400). In this prototype the team runs the scripts and redeploys; in the full platform each refresh is a scheduled pipeline run, shown under Pipeline runs.</p>
        </div>
      </div>
    </details>
  );
}

export default function ManagedPlatforms() {
  const load = useCallback(() => fetchOrganizations(), []);
  const orgs = useLoader(load);
  const list = Array.isArray(orgs.data) ? orgs.data : orgs.data?.organizations || orgs.data?.data || [];
  return (
    <Page
      wide
      eyebrow="Managed platforms"
      title="Platforms we build and run"
      text="Each managed platform runs on the FarmIntelytics engine with its own name, pages and data. Give an organisation the platform's service in its Licence to let its staff sign in."
    >
      <div className="rounded-2xl border border-gray-200 bg-white divide-y divide-gray-200 overflow-hidden">
        <div className="hidden md:grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)_minmax(0,0.8fr)_auto] gap-6 px-5 py-2.5 text-xs font-semibold text-gray-500">
          <span>Platform</span><span>Who has it</span><span>Data</span><span className="w-16" />
        </div>
        {PLATFORMS.map((p) => <PlatformRow key={p.id} p={p} orgs={list} orgsLoading={orgs.state === 'loading'} />)}
      </div>
    </Page>
  );
}
