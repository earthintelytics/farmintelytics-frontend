import { useEffect, useMemo, useState } from 'react';
import { Download, Search, ShieldCheck } from 'lucide-react';
import { checkParcelsEudr, fetchEudrFileForEu, fetchEudrQuote, fetchEudrSummary, fetchMembers, fetchParcels } from '../../../services/smallholderApi';
import { PageHeader, Card, NotConnectedNote, ErrorNote, EmptyState, StatusPill, SecondaryButton, PrimaryButton } from '../../../components/page/PageKit';
import { useLoader } from '../../../components/page/useLoader';
import { EUDR_STATUS } from '../smallholderLabels';
import ScreenedFilesPanel from '../../services/ScreenedFilesPanel';
import ScreeningReport from '../../services/ScreeningReport';

/**
 * EUDR passport: per member, the geolocation and deforestation-check result a
 * buyer asks for. A result is shown only after a real check has run (G29);
 * the export carries the check result as recorded, never an assumed one.
 * "Check all parcels" runs the smallholder EUDR check (points over their area,
 * polygons as drawn); "Download for the EU system" gives the members' plots as
 * GeoJSON by the EU information system's rules, with what it had to leave out.
 */
const loadMembers = () => fetchMembers({ page_size: 500 });
const RUNNING = ['queued', 'running'];
const download = (data, name) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/geo+json' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
};

const EudrPassportPage = () => {
  const { data, state, error: loadError, reload } = useLoader(loadMembers);
  const rows = useMemo(() => data?.rows || [], [data]);
  const [exportError, setError] = useState('');
  const error = exportError || loadError;
  const [q, setQ] = useState('');
  const [reportId, setReportId] = useState(null);   // a screened file opened as its own page
  const summaryLoader = useLoader(fetchEudrSummary);
  const quoteLoader = useLoader(fetchEudrQuote);
  const quote = quoteLoader.data?.quote;
  const naira = (minor) => `₦${(minor / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
  const short = quote && quote.balance_minor < quote.cost_minor;
  const summary = summaryLoader.data;
  const reloadSummary = summaryLoader.reload;
  const [note, setNote] = useState('');
  const checking = RUNNING.includes(summary?.last_check?.status);
  // While a check runs, look again every 15 seconds; when it ends, the members' statuses are reloaded.
  useEffect(() => {
    if (!checking) return undefined;
    const t = setInterval(() => { reloadSummary(); reload(); }, 15000);
    return () => clearInterval(t);
  }, [checking, reloadSummary, reload]);

  const checkAll = async () => {
    setError(''); setNote('');
    try {
      const r = await checkParcelsEudr();
      setNote(r.job_id ? `Checking ${r.parcels} parcel${r.parcels === 1 ? '' : 's'}${r.without_location?.length ? ` (${r.without_location.length} without a location are left out)` : ''}${r.need_boundary?.length ? `. ${r.need_boundary.length} parcel${r.need_boundary.length === 1 ? ' is' : 's are'} over 4 ha but only a point: map ${r.need_boundary.length === 1 ? 'its' : 'their'} boundary to check ${r.need_boundary.length === 1 ? 'it' : 'them'} (EUDR plots are polygons)` : ''}. Results appear here when it finishes.` : r.message);
      reloadSummary(); quoteLoader.reload();
    } catch (e) { setError(e.message); }
  };
  const downloadForEu = async () => {
    setError(''); setNote('');
    try {
      const fc = await fetchEudrFileForEu();
      download({ type: fc.type, features: fc.features }, 'eudr-plots-for-eu.geojson');
      if (fc.excluded?.length) setNote(`${fc.features.length} plots in the file. ${fc.excluded.length} left out because the EU system would refuse them: ${fc.excluded.slice(0, 3).map((x) => x.message).join(' ')}`);
    } catch (e) { setError(e.message); }
  };

  const shown = useMemo(() => rows.filter((r) => !q || `${r.name} ${r.code} ${r.group_name || ''}`.toLowerCase().includes(q.toLowerCase())), [rows, q]);
  const counts = useMemo(() => rows.reduce((c, r) => ({ ...c, [r.eudr_status || 'not_checked']: (c[r.eudr_status || 'not_checked'] || 0) + 1 }), {}), [rows]);

  // GeoJSON of all parcels with the recorded check, for the buyer's due-diligence system.
  const exportGeojson = async () => {
    try {
      const fc = await fetchParcels({});
      download(fc, 'eudr-parcels.geojson');
    } catch (e) {
      setError(e.message);
    }
  };

  if (reportId) return <ScreeningReport id={reportId} onBack={() => setReportId(null)} />;

  return (
    <div className="p-10 space-y-8">
      <PageHeader
        title="EUDR passport"
        text="For each member: where the land is and whether forest was cleared after 31 December 2020. Whoever sells your members’ crop into the EU will ask for this."
        actions={(
          <div className="flex flex-wrap gap-2">
            <PrimaryButton onClick={checkAll} disabled={!rows.length || checking || short}><ShieldCheck size={15} />{checking ? 'Checking…' : 'Check all parcels'}</PrimaryButton>
            <SecondaryButton onClick={downloadForEu} disabled={!rows.length}><Download size={15} />Download for the EU system</SecondaryButton>
            <SecondaryButton onClick={exportGeojson} disabled={!rows.length}><Download size={15} />Parcels with results</SecondaryButton>
          </div>
        )}
      />
      {note && <p className="text-sm text-gray-700 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">{note}</p>}
      {quote && (
        <p className={`text-sm rounded-xl border px-4 py-3 ${short ? 'border-amber-300 text-amber-900' : 'border-gray-200 text-gray-700'}`}>
          Checking {quoteLoader.data.parcels} farm{quoteLoader.data.parcels === 1 ? '' : 's'} ({quote.area_ha} ha) costs <span className="font-semibold">{naira(quote.cost_minor)}</span> at {naira(quote.price_per_ha_minor)} a hectare, from your wallet (balance {naira(quote.balance_minor)}).
          {short ? ' The balance is not enough: top up your wallet by bank transfer, quoting your payment reference.' : ' You are charged only for the area really checked.'}
        </p>
      )}
      <details className="rounded-xl border border-gray-200 bg-white px-5 py-4 text-sm text-gray-700">
        <summary className="cursor-pointer font-semibold text-gray-900">How the passport is made, and what each farm needs</summary>
        <div className="mt-3 space-y-2 max-w-3xl leading-relaxed">
          <p><span className="font-semibold">It is built from your register.</span> Every member and farm in Members and parcels is here: add them with your registration form, with Import CSV, or by typing a farm's coordinates in the member's details. Nothing is kept twice.</p>
          <p><span className="font-semibold">What a farm needs is its location.</span> A GPS point is enough for a farm of up to 4 hectares, with its size in hectares (without a size, 4 hectares is assumed, as the EU does). A farm over 4 hectares needs its boundary. A member without a location is on the register but is not checked, and the page says so.</p>
          <p><span className="font-semibold">The rules are the EU's.</span> Every location is checked by the rules of the EU information system before it is saved: longitude and latitude in range, six decimals, boundaries closed with no holes or crossing sides. A point is checked over a circle of the farm's size around it.</p>
          <p><span className="font-semibold">It uses your wallet, like the API.</span> Before you press Check all parcels the page shows what it will cost (your EUDR price per hectare times the area) and your balance. The cost is held when the check starts, you are charged only for the area really checked, and a check that fails costs nothing. If the balance is not enough, top up by bank transfer quoting your payment reference.</p>
          <p><span className="font-semibold">Then Check all parcels</span> measures, for each farm, the forest at the end of 2020, tree cover lost since, and overlap with protected areas. Each member takes the worst result of their farms. Download for the EU system gives the farms as the file the EU system accepts. Each location is also placed in a country (Nigeria first; a farm in another country is fine and is named).</p>
        </div>
      </details>
      {summary?.last_check && (
        <p className="text-sm text-gray-600">
          Last check: {new Date(summary.last_check.created_at).toLocaleString()}, {summary.last_check.parcels} parcels, {summary.last_check.status === 'done' ? 'finished' : summary.last_check.status}.
          {' '}{summary.parcels.total} parcels in all: {summary.parcels.pass} pass, {summary.parcels.review} to review, {summary.parcels.fail} fail.
        </p>
      )}

      {state === 'not_connected' && <NotConnectedNote what="The member register" />}
      {(state === 'error' || exportError) && <ErrorNote message={error} onRetry={reload} />}

      {rows.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(EUDR_STATUS).map(([k, [label, tone]]) => (
            <Card key={k} className="p-5">
              <StatusPill tone={tone}>{label}</StatusPill>
              <p className="font-mono text-2xl text-gray-900 mt-3">{counts[k] || 0}</p>
            </Card>
          ))}
        </div>
      )}

      {state === 'ready' && rows.length === 0 && <EmptyState title="No members yet" text="Add members and their parcel boundaries under Members and parcels." />}

      {rows.length > 0 && (
        <>
          <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-300 bg-white w-fit">
            <Search size={15} className="text-gray-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search members" className="text-sm outline-none w-52" />
          </label>
          <Card className="overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-white text-left text-xs font-semibold text-gray-600">
                <tr><th className="px-5 py-3">Member</th><th className="px-5 py-3">Group</th><th className="px-5 py-3">Parcels</th><th className="px-5 py-3">Area</th><th className="px-5 py-3">Check result</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {shown.map((m) => {
                  const [label, tone] = EUDR_STATUS[m.eudr_status] || EUDR_STATUS.not_checked;
                  return (
                    <tr key={m.id}>
                      <td className="px-5 py-3"><p className="font-semibold text-gray-900">{m.name}</p><p className="text-xs text-gray-500">{m.code}</p></td>
                      <td className="px-5 py-3 text-gray-700">{m.group_name || '—'}</td>
                      <td className="px-5 py-3 font-mono text-gray-700">{m.parcels_count ?? 0}</td>
                      <td className="px-5 py-3 font-mono text-gray-700">{m.area_ha != null ? `${Number(m.area_ha).toFixed(2)} ha` : '—'}</td>
                      <td className="px-5 py-3">
                        <StatusPill tone={tone}>{label}</StatusPill>
                        {!(m.parcels_count > 0) && <p className="mt-1 text-xs text-gray-600">No location yet: add the farm in Members and parcels.</p>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </>
      )}

      <ScreenedFilesPanel onOpen={setReportId} />
    </div>
  );
};

export default EudrPassportPage;
