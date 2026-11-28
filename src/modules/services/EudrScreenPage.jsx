/**
 * "Screen a file" (EUDR pages): upload plots that need not be registered, as GeoJSON (polygons or points) or as a
 * CSV of GPS points whose columns are matched to ours; the file is checked by the EU rules first, then every valid
 * plot gets the deforestation check. Results download as CSV and as the EU information system's GeoJSON.
 * Backend: monitoring/router/eudr_screen.py.
 */
import { useCallback, useEffect, useState } from 'react';
import { Download, ShieldCheck, Upload } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { API_BASE } from '../../services/apiBase';
import { PageHeader, Card, ErrorNote, EmptyState, PrimaryButton, SecondaryButton, Field } from '../../components/page/PageKit';
import { inputCls } from '../../components/page/useLoader';
import { parseCsv, suggestMapping, applyMapping } from '../data/tabular';

const CROPS = [['cocoa', 'Cocoa'], ['oil_palm', 'Oil palm'], ['coffee', 'Coffee'], ['rubber', 'Rubber'], ['soya', 'Soya'], ['wood', 'Wood'], ['cattle', 'Cattle']];
// Our template for a CSV of points.
const COLUMNS = [
  { name: 'ref', label: 'Plot reference', required: false, aliases: ['id', 'plot', 'plot id', 'farm id', 'code'] },
  { name: 'latitude', label: 'Latitude', required: true, aliases: ['lat', 'y', 'gps latitude'] },
  { name: 'longitude', label: 'Longitude', required: true, aliases: ['lon', 'lng', 'long', 'x', 'gps longitude'] },
  { name: 'area_ha', label: 'Area (hectares, up to 4)', required: false, aliases: ['area', 'hectares', 'ha', 'size'] },
  { name: 'producer_name', label: 'Farmer name', required: false, aliases: ['farmer', 'name', 'producer'] },
  { name: 'producer_country', label: 'Country code (e.g. NG)', required: false, aliases: ['country'] },
];
const TEMPLATE = 'ref,latitude,longitude,area_ha,producer_name,producer_country\nfarm-001,7.881234,8.331234,1.5,Ada Obi,NG\n';
const STATUS = {
  pass: ['No deforestation found', 'text-green-800'], review: ['Needs review', 'text-amber-800'],
  fail: ['Deforestation found', 'text-red-700'], not_checked: ['Not checked', 'text-gray-600'],
};

const save = (name, blob) => {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
};
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

/** CSV rows (keyed by our column names) → GeoJSON points. A cell that is not a number is left for the EU check to report. */
const toPoints = (rows) => ({
  type: 'FeatureCollection',
  features: rows.map((r, i) => {
    const num = (v) => (String(v ?? '').trim() === '' ? null : Number(String(v).replace(',', '.')));
    const area = num(r.area_ha);
    return {
      type: 'Feature',
      properties: {
        ref: r.ref || `row ${i + 2}`,
        ...(area != null && !Number.isNaN(area) ? { Area: area } : {}),
        ...(r.producer_name ? { ProducerName: r.producer_name } : {}),
        ...(r.producer_country ? { ProducerCountry: r.producer_country.trim().toUpperCase() } : {}),
      },
      geometry: { type: 'Point', coordinates: [num(r.longitude), num(r.latitude)] },
    };
  }),
});

export default function EudrScreenPage() {
  const [commodity, setCommodity] = useState('cocoa');
  const [file, setFile] = useState(null);       // {name, geojson} or {name, headers, rows}
  const [mapping, setMapping] = useState({});
  const [checked, setChecked] = useState(null); // the EU-rules check of the file
  const [past, setPast] = useState([]);
  const [open, setOpen] = useState(null);       // the screening shown
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const loadPast = useCallback(() => serviceCall('/eudr/screen').then((r) => setPast(r.data)).catch((e) => setError(e.message)), []);
  useEffect(() => { loadPast(); }, [loadPast]);

  // While the open screening runs, ask again every 3 seconds: its state, and its percentage and time left.
  const running = open && (open.status === 'queued' || open.status === 'running') ? open.id : null;
  const [live, setLive] = useState(null);
  useEffect(() => {
    if (!running) { setLive(null); return undefined; } // eslint-disable-line react-hooks/set-state-in-effect
    const tick = () => {
      serviceCall(`/tasks/${running}`, { quiet: true }).then(setLive).catch(() => {});
      serviceCall(`/eudr/screen/${running}`).then((r) => { setOpen(r); if (r.status === 'done' || r.status === 'failed') loadPast(); }).catch(() => {});
    };
    tick();
    const t = setInterval(tick, 3000);
    return () => clearInterval(t);
  }, [running, loadPast]);
  const eta = (s) => (s == null ? '' : s < 10 ? 'a few seconds' : s < 90 ? `${Math.round(s)} seconds` : `${Math.ceil(s / 60)} minutes`);

  const choose = async (f) => {
    setError(''); setChecked(null); setFile(null);
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) { setError('The file is larger than 25 MB (the EU limit): split it.'); return; }
    const text = await f.text();
    if (/\.csv$/i.test(f.name)) {
      const { headers, rows } = parseCsv(text);
      if (!rows.length) { setError('The file has no rows.'); return; }
      setMapping(suggestMapping(COLUMNS, headers));
      setFile({ name: f.name, headers, rows });
    } else {
      try { setFile({ name: f.name, geojson: JSON.parse(text) }); } catch { setError('This is not a GeoJSON or CSV file we can read.'); }
    }
  };

  const geojson = () => file.geojson || toPoints(applyMapping(file.rows, mapping));
  const missing = file?.rows ? COLUMNS.filter((c) => c.required && !mapping[c.name]) : [];
  const body = () => ({ commodity, geojson: geojson(), name: file.name });

  const checkFile = async () => {
    setBusy('validate'); setError('');
    try { setChecked(await serviceCall('/eudr/screen/validate', { method: 'POST', body: body(), quiet: true })); } catch (e) { setError(e.message); }
    setBusy('');
  };
  const start = async () => {
    setBusy('start'); setError('');
    try {
      const job = await serviceCall('/eudr/screen', { method: 'POST', body: body(), quiet: true });
      setOpen(job); setFile(null); setChecked(null); loadPast();
    } catch (e) { setError(e.message); }
    setBusy('');
  };
  const show = (id) => serviceCall(`/eudr/screen/${id}`).then(setOpen).catch((e) => setError(e.message));

  const downloadCsv = () => {
    const cols = ['ref', 'producer', 'country', 'geolocation', 'area_ha', 'status', 'reason', 'forest_2020_ha', 'loss_after_cutoff_ha', 'loss_year', 'protected_overlap'];
    const lines = [cols.join(','), ...open.results.map((r) => cols.map((c) => csvCell(r[c])).join(','))];
    save(`eudr_screening_${open.id.slice(0, 8)}.csv`, new Blob([lines.join('\n')], { type: 'text/csv' }));
  };
  const downloadEu = async () => {
    try {
      const res = await fetch(`${API_BASE}/eudr/screen/${open.id}/geojson`, { headers: { Authorization: `Bearer ${localStorage.getItem('fi_token')}` } });
      if (!res.ok) throw new Error(`Error ${res.status}`);
      save(`eudr_plots_${open.id.slice(0, 8)}.geojson`, await res.blob());
    } catch (e) { setError(e.message); }
  };

  const errors = checked?.issues.filter((i) => i.severity === 'error') || [];
  const quote = checked?.quote;
  const naira = (minor) => `₦${(minor / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
  const short = quote && quote.balance_minor < quote.cost_minor;

  return (
    <div className="p-4 sm:p-10 space-y-8">
      <PageHeader title="Screen a file" text="Check any list of plots for deforestation after 31 December 2020, without registering them. The cost is shown before you send it and is drawn from your wallet. Boundaries (GeoJSON, grouped shapes too), or GPS points for plots up to 4 ha (GeoJSON or CSV). Up to 1,000 plots in a file." />
      {error && <ErrorNote message={error} />}

      <Card className="p-5 sm:p-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Crop">
            <select value={commodity} onChange={(e) => { setCommodity(e.target.value); setChecked(null); }} className={inputCls}>
              {CROPS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="File (.geojson, .json or .csv)">
            <input type="file" accept=".geojson,.json,.csv" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} className={inputCls} />
          </Field>
        </div>
        <button type="button" onClick={() => save('eudr_points_template.csv', new Blob([TEMPLATE], { type: 'text/csv' }))} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline">
          <Download size={14} />CSV template for GPS points
        </button>

        {file && (
          <div className="space-y-4 border-t border-gray-100 pt-4">
            <p className="text-sm text-gray-700"><span className="font-semibold">{file.name}</span>: {file.rows ? `${file.rows.length} rows` : `${file.geojson?.features?.length ?? 1} plots`}</p>
            {file.rows && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {COLUMNS.map((c) => (
                  <Field key={c.name} label={c.label} required={c.required}>
                    <select value={mapping[c.name] || ''} onChange={(e) => { setMapping({ ...mapping, [c.name]: e.target.value }); setChecked(null); }} className={inputCls}>
                      <option value="">Not in my file</option>
                      {file.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </Field>
                ))}
              </div>
            )}
            <SecondaryButton onClick={checkFile} disabled={!!busy || missing.length > 0}><Upload size={15} />{busy === 'validate' ? 'Checking the file…' : 'Check the file'}</SecondaryButton>
            {missing.length > 0 && <p className="text-sm text-amber-800">Choose the column for: {missing.map((c) => c.label.toLowerCase()).join(', ')}.</p>}
          </div>
        )}

        {checked && (
          <div className="space-y-3 border-t border-gray-100 pt-4">
            <p className="text-sm text-gray-800">{checked.valid} of {checked.summary.plots} plots can be checked{errors.length ? '; the others have the problems below.' : '.'}</p>
            {checked.issues.length > 0 && (
              <div className="max-h-52 overflow-y-auto rounded-xl border border-gray-200">
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-gray-100">
                    {checked.issues.slice(0, 200).map((i, n) => (
                      <tr key={n}><td className="px-4 py-2 whitespace-nowrap font-semibold text-gray-800">{i.ref || (i.index >= 0 ? `Plot ${i.index + 1}` : 'File')}</td><td className={`px-4 py-2 ${i.severity === 'error' ? 'text-red-700' : 'text-gray-600'}`}>{i.message}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {quote && (
              <p className={`text-sm ${short ? 'text-amber-900' : 'text-gray-700'}`}>
                Screening {checked.valid} plot{checked.valid === 1 ? '' : 's'} ({quote.area_ha} ha) costs <span className="font-semibold">{naira(quote.cost_minor)}</span> at {naira(quote.price_per_ha_minor)} a hectare, from your wallet (balance {naira(quote.balance_minor)}).
                {short ? ' The balance is not enough: top up by bank transfer, quoting your payment reference.' : ' You are charged only for the area really checked.'}
              </p>
            )}
            <PrimaryButton onClick={start} disabled={!!busy || !checked.valid || short}><ShieldCheck size={15} />{busy === 'start' ? 'Sending…' : `Screen ${checked.valid} plot${checked.valid === 1 ? '' : 's'}${quote ? ` for ${naira(quote.cost_minor)}` : ''}`}</PrimaryButton>
          </div>
        )}
      </Card>

      {open && (
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-gray-900">{open.name || 'Screening'}</h3>
              <p className="text-sm text-gray-600">{open.plots} plots · {new Date(open.created_at).toLocaleString()}{open.billing ? ` · ${naira(open.billing.held_minor)} held from your wallet, charged on the area checked` : ''}</p>
            </div>
            {open.results && (
              <div className="flex flex-wrap gap-2">
                <SecondaryButton onClick={downloadCsv}><Download size={15} />Results (CSV)</SecondaryButton>
                <SecondaryButton onClick={downloadEu}><Download size={15} />File for the EU system</SecondaryButton>
              </div>
            )}
          </div>
          {(open.status === 'queued' || open.status === 'running') && (
            <div className="space-y-2">
              <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                <div className="h-full rounded-full bg-green-600 transition-all duration-700" style={{ width: `${Math.max(live?.status === 'running' ? live.progress : 3, 3)}%` }} />
              </div>
              <p className="text-sm text-gray-700">
                {live?.status === 'running' ? `${live.progress}% done` : 'Starting'}
                {live?.eta_seconds != null ? ` · about ${eta(live.eta_seconds)} left` : ''}
                {live?.status === 'waiting' && live.jobs_ahead ? ` · ${live.jobs_ahead} check${live.jobs_ahead === 1 ? '' : 's'} ahead of yours` : ''}
              </p>
              <p className="text-xs text-gray-500">{live?.step || 'Checking forest in 2020 and tree cover lost since'}. You can leave: it keeps running, and it is listed under the Tasks tab.</p>
            </div>
          )}
          {open.status === 'failed' && <p className="text-sm text-red-700">The check could not be done. Please send the file again.</p>}
          {open.results && (
            <>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                {Object.entries(STATUS).map(([k, [label, cls]]) => {
                  const n = open.results.filter((r) => r.status === k).length;
                  return n ? <span key={k} className={cls}><span className="font-mono font-semibold">{n}</span> {label.toLowerCase()}</span> : null;
                })}
              </div>
              <div className="overflow-x-auto rounded-xl border border-gray-200 max-h-[28rem] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-white text-left text-xs font-semibold text-gray-600 sticky top-0"><tr>{['Plot', 'Farmer', 'Country', 'Area', 'Result', 'Why'].map((h) => <th key={h} className="px-4 py-3 bg-white">{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-gray-100">
                    {open.results.map((r, n) => (
                      <tr key={n}>
                        <td className="px-4 py-2.5 font-semibold text-gray-900">{r.ref}</td>
                        <td className="px-4 py-2.5 text-gray-700">{r.producer || '—'}</td>
                        <td className="px-4 py-2.5 text-gray-700 whitespace-nowrap">{r.country || '—'}</td>
                        <td className="px-4 py-2.5 font-mono text-gray-700 whitespace-nowrap">{r.area_ha != null ? `${r.area_ha} ha` : '—'}{r.geolocation === 'point' ? ' (point)' : ''}</td>
                        <td className={`px-4 py-2.5 font-semibold whitespace-nowrap ${(STATUS[r.status] || STATUS.not_checked)[1]}`}>{(STATUS[r.status] || STATUS.not_checked)[0]}</td>
                        <td className="px-4 py-2.5 text-gray-600 min-w-[16rem]">{r.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-gray-500">A check from satellite maps, not a due diligence statement: confirm flagged plots on the ground. {(open.sources || []).map((s) => s.name).join(' · ')}</p>
            </>
          )}
        </Card>
      )}

      <section className="space-y-3">
        <h3 className="text-lg font-bold text-gray-900">Files screened</h3>
        {past.length === 0 ? <EmptyState title="No file screened yet" text="Upload a list of plots above." /> : (
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-gray-100">
                {past.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3 font-semibold text-gray-900">{p.name || 'Screening'}</td>
                    <td className="px-5 py-3 text-gray-600">{p.plots} plots</td>
                    <td className="px-5 py-3 text-gray-600 whitespace-nowrap">{new Date(p.created_at).toLocaleDateString()}</td>
                    <td className="px-5 py-3 text-gray-600 capitalize">{p.status}</td>
                    <td className="px-5 py-3 text-right"><button type="button" onClick={() => show(p.id)} className="text-sm font-semibold text-green-800 hover:underline">Open</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>
    </div>
  );
}
