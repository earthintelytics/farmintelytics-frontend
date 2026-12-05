/**
 * "Upload plots" (EUDR pages): upload plots that need not be registered, as GeoJSON (polygons or points) or as a
 * CSV of GPS points whose columns are matched to ours; the file is checked by the EU rules first, then every valid
 * plot gets the deforestation check. Results open on their own report page (map, PDF, CSV, EU GeoJSON).
 * Backend: monitoring/router/eudr_screen.py.
 */
import { useCallback, useEffect, useState } from 'react';
import { Download, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useConfirm } from '../../components/ConfirmProvider';
import { serviceCall } from '../../services/serviceClient';
import { PageHeader, Card, ErrorNote, EmptyState, PrimaryButton, SecondaryButton, Field } from '../../components/page/PageKit';
import { inputCls } from '../../components/page/useLoader';
import { parseCsv, suggestMapping, applyMapping } from '../data/tabular';
import ScreeningReport from './ScreeningReport';
import EudrLegalityPage from './EudrLegalityPage';
import InfoTip from './InfoTip';
import StepForm from '../forms/StepForm';
import { typeInfo } from '../forms/fieldTypes';
import { fetchLegalityForm } from '../../services/formsApi';

const CROPS = [['cocoa', 'Cocoa'], ['oil_palm', 'Oil palm'], ['coffee', 'Coffee'], ['rubber', 'Rubber'], ['soya', 'Soya'], ['wood', 'Wood'], ['cattle', 'Cattle']];
const normCrop = (v) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, '_');

// Our template for a CSV of points (includes commodity so the file is self-contained).
const COLUMNS = [
  { name: 'ref', label: 'Plot reference', required: false, aliases: ['id', 'plot', 'plot id', 'farm id', 'code'] },
  { name: 'latitude', label: 'Latitude', required: true, aliases: ['lat', 'y', 'gps latitude'] },
  { name: 'longitude', label: 'Longitude', required: true, aliases: ['lon', 'lng', 'long', 'x', 'gps longitude'] },
  { name: 'area_ha', label: 'Area (hectares, up to 4)', required: false, aliases: ['area', 'hectares', 'ha', 'size'] },
  { name: 'commodity', label: 'Commodity / crop', required: false, aliases: ['crop', 'product', 'eudr_commodity'] },
  { name: 'producer_name', label: 'Farmer name', required: false, aliases: ['farmer', 'name', 'producer'] },
  { name: 'producer_country', label: 'Country code (e.g. NG)', required: false, aliases: ['country'] },
];

const CSV_TEMPLATE = 'ref,latitude,longitude,area_ha,commodity,producer_name,producer_country\nfarm-001,7.881234,8.331234,1.5,cocoa,Ada Obi,NG\n';
const GEOJSON_POINT_TEMPLATE = JSON.stringify({
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { ref: 'farm-001', commodity: 'cocoa', Area: 1.5, ProducerName: 'Ada Obi', ProducerCountry: 'NG', ProductionPlace: 'Ondo State' },
      geometry: { type: 'Point', coordinates: [8.331234, 7.881234] },
    },
  ],
}, null, 2);
const GEOJSON_POLYGON_TEMPLATE = JSON.stringify({
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { ref: 'estate-001', commodity: 'cocoa', ProducerName: 'Ada Obi', ProducerCountry: 'NG', ProductionPlace: 'Ondo State' },
      geometry: {
        type: 'Polygon',
        coordinates: [[[5.250000, 6.250000], [5.252500, 6.250000], [5.252500, 6.252500], [5.250000, 6.252500], [5.250000, 6.250000]]],
      },
    },
  ],
}, null, 2);

const save = (name, blob) => {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
};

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
        ...(r.commodity ? { commodity: normCrop(r.commodity) } : {}),
        ...(r.producer_name ? { ProducerName: r.producer_name } : {}),
        ...(r.producer_country ? { ProducerCountry: r.producer_country.trim().toUpperCase() } : {}),
      },
      geometry: { type: 'Point', coordinates: [num(r.longitude), num(r.latitude)] },
    };
  }),
});

export default function EudrScreenPage() {
  const [commodity, setCommodity] = useState('');
  const [file, setFile] = useState(null);       // {name, geojson} or {name, headers, rows}
  const [mapping, setMapping] = useState({});
  const [checked, setChecked] = useState(null); // the EU-rules check of the file
  const [past, setPast] = useState([]);
  const [open, setOpen] = useState(null);       // the screening shown
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  // One flow (owner, 3 Dec 2026): after the file check, choose what to do with the plots.
  const [wantCheck, setWantCheck] = useState(true);
  const [wantLegal, setWantLegal] = useState(false);
  const [tab, setTab] = useState('upload');
  // Legality chosen: the form (ours and your own questions) is filled here before the run, or skipped (owner, 5 Dec 2026).
  const [legalForm, setLegalForm] = useState(null);
  const [legalAnswers, setLegalAnswers] = useState({});
  const confirm = useConfirm();

  const loadPast = useCallback(() => serviceCall('/eudr/screen').then((r) => setPast(r.data)).catch((e) => setError(e.message)), []);
  useEffect(() => { loadPast(); }, [loadPast]);

  const choose = async (f) => {
    setError(''); setChecked(null); setFile(null); setLegalForm(null);
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) { setError('The file is larger than 25 MB (the EU limit): split it.'); return; }
    const text = await f.text();
    if (/\.csv$/i.test(f.name)) {
      const { headers, rows } = parseCsv(text);
      if (!rows.length) { setError('The file has no rows.'); return; }
      const m = suggestMapping(COLUMNS, headers);
      setMapping(m);
      setFile({ name: f.name, headers, rows });
    } else {
      try {
        const gj = JSON.parse(text);
        setFile({ name: f.name, geojson: gj });
      } catch { setError('This is not a GeoJSON or CSV file we can read.'); }
    }
  };

  const geojson = () => file.geojson || toPoints(applyMapping(file.rows, mapping));
  const missing = file?.rows ? COLUMNS.filter((c) => c.required && !mapping[c.name]) : [];
  const body = () => ({ commodity, geojson: geojson(), name: file.name, deforestation: wantCheck, legality: wantLegal });

  const checkFile = async () => {
    setBusy('validate'); setError('');
    try { setChecked(await serviceCall('/eudr/screen/validate', { method: 'POST', body: body(), quiet: true })); } catch (e) { setError(e.message); }
    setBusy('');
  };
  // Continue: with legality, the form opens here first; without, the run starts at once.
  const next = async () => {
    if (!wantLegal) { start(null); return; }
    setBusy('form'); setError('');
    try {
      const f = await fetchLegalityForm();
      setLegalForm({ ...f, fields: (f.fields || []).filter((x) => !typeInfo(x.type).geo) });   // the plots come from the file
      setLegalAnswers({});
    } catch (e) { setError(e.message); }
    setBusy('');
  };
  // Runs the upload end to end; the form's answers (null when skipped) go to every plot of the file.
  const start = async (answers) => {
    setBusy('start'); setError('');
    try {
      const job = await serviceCall('/eudr/screen', { method: 'POST', body: body(), quiet: true });
      const given = Object.entries(answers || {}).filter(([, v]) => !(v == null || v === '' || (Array.isArray(v) && !v.length)));
      let note = '';
      if (given.length) {
        const out = {};
        for (const [k, v] of given) {
          if (Array.isArray(v) && v[0] instanceof File) {
            out[k] = [];
            for (const file of v) {
              const form = new FormData();
              form.append('file', file);
              const up = await serviceCall('/eudr/legality/file', { method: 'POST', form, quiet: true });
              out[k].push({ file_path: up.file_path, name: file.name, document_type: legalForm?.fields.find((x) => x.id === k)?.label || 'Document' });
            }
          } else out[k] = v;
        }
        const r = await serviceCall(`/eudr/screen/${job.id}/legality/form`, { method: 'PUT', body: { answers: out }, quiet: true });
        if (r.issues?.length) note = r.issues.map((i) => `${i.question}: ${i.message}`).join(' ');
      }
      if (note) setError(note);
      setOpen({ ...job }); setFile(null); setChecked(null); setLegalForm(null); loadPast();
    } catch (e) { setError(e.message); }
    setBusy('');
  };
  const show = (id) => setOpen({ id });
  const remove = async (p) => {
    if (!(await confirm(`Delete "${p.name || 'this upload'}" with its results? The file and its report are removed and cannot be brought back.`, { typed: true, action: 'Delete' }))) return;
    try { await serviceCall(`/eudr/screen/${p.id}`, { method: 'DELETE', quiet: true }); loadPast(); } catch (e) { setError(e.message); }
  };

  // A file is opened as its own page (results, map, PDF, table), with Back to this one.
  if (open) return <ScreeningReport id={open.id} startLegality={!!open.startLegality} onBack={() => { setOpen(null); loadPast(); }} />;

  const errors = checked?.issues.filter((i) => i.severity === 'error') || [];
  const quote = checked?.quote;
  const naira = (minor) => `₦${(minor / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
  const short = wantCheck && quote && quote.balance_minor < quote.cost_minor;
  const n = checked?.valid || 0;
  const startText = wantCheck && wantLegal ? `Check ${n} plot${n === 1 ? '' : 's'} and start legality${quote ? ` (${naira(quote.cost_minor)})` : ''}`
    : wantCheck ? `Check ${n} plot${n === 1 ? '' : 's'}${quote ? ` for ${naira(quote.cost_minor)}` : ''}`
      : `Start legality for ${n} plot${n === 1 ? '' : 's'} (free)`;

  return (
    <div className="p-4 sm:p-10 space-y-8">
      <PageHeader title="Plots and checks" text="Upload your plots (CSV or GeoJSON, points or boundaries, up to 1,000 per file). They are checked against the EU location rules at once, free. Then choose: the deforestation check, the legality questions, or both. Each upload has one results page with every plot's location, deforestation and legality, and its reports." />
      <div className="flex gap-2 border-b border-gray-200">
        {[['upload', 'Upload and check'], ['registered', 'Registered plots']].map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)}
            className={`-mb-px px-4 py-2.5 border-b-2 text-sm font-semibold ${tab === id ? 'border-green-700 text-green-800' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{label}</button>
        ))}
      </div>
      {tab === 'registered' ? <EudrLegalityPage embedded /> : (<>
      {error && <ErrorNote message={error} />}

      <Card className="p-5 sm:p-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Crop" hint="Optional. Leave it empty if your file already has the crop on each plot (it can hold several crops). Without a crop, a GPS point stands for a plot of up to 4 ha; for cattle a point can be any size.">
            <select value={commodity} onChange={(e) => { setCommodity(e.target.value); setChecked(null); }} className={inputCls}>
              <option value="">Not chosen: use the crops in my file</option>
              {CROPS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="File (.geojson, .json or .csv)">
            <input type="file" accept=".geojson,.json,.csv" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} className={inputCls} />
          </Field>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Templates</span>
          <button type="button" onClick={() => save('eudr_points_template.csv', new Blob([CSV_TEMPLATE], { type: 'text/csv' }))} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline">
            <Download size={14} />CSV (GPS points)
          </button>
          <button type="button" onClick={() => save('eudr_points_template.geojson', new Blob([GEOJSON_POINT_TEMPLATE], { type: 'application/geo+json' }))} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline">
            <Download size={14} />GeoJSON (GPS points)
          </button>
          <button type="button" onClick={() => save('eudr_polygons_template.geojson', new Blob([GEOJSON_POLYGON_TEMPLATE], { type: 'application/geo+json' }))} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline">
            <Download size={14} />GeoJSON (polygons)
          </button>
        </div>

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
            <SecondaryButton onClick={checkFile} disabled={!!busy || missing.length > 0 }><Upload size={15} />{busy === 'validate' ? 'Checking the file…' : 'Check the file'}</SecondaryButton>
            {missing.length > 0 && <p className="text-sm text-amber-800">Choose the column for: {missing.map((c) => c.label.toLowerCase()).join(', ')}.</p>}
          </div>
        )}

        {checked && (
          <div className="space-y-3 border-t border-gray-100 pt-4">
            <p className="text-sm text-gray-800">{checked.valid} of {checked.summary.plots} plots can be checked{errors.length ? '; the others have the problems below.' : '.'}</p>
            {checked.plots && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-gray-200 px-4 py-3">
                <span className="text-sm text-gray-700">Only need the geolocation verification? Free:</span>
                <button type="button" onClick={() => {
                  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
                  const head = ['Plot', 'Result', 'Geolocation', 'Area (ha)', 'Country', 'Crop', 'Why refused', 'Warnings'];
                  const lines = checked.plots.map((p) => [p.ref ?? `Plot ${p.index + 1}`, p.result, p.geolocation, p.area_ha ?? '', p.country, p.crop, p.errors, p.warnings].map(cell).join(','));
                  save(`${(file?.name || 'plots').replace(/\.[^.]+$/, '')}_geolocation_verification.csv`, new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' }));
                }} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline"><Download size={14} />Verification report (CSV)</button>
                {checked.valid > 0 && (
                  <button type="button" onClick={() => save(`${(file?.name || 'plots').replace(/\.[^.]+$/, '')}_eu_ready.geojson`, new Blob([JSON.stringify(checked.eu_geojson)], { type: 'application/geo+json' }))}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline"><Download size={14} />Cleaned file for the EU system ({checked.valid} plots)</button>
                )}
              </div>
            )}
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
            {checked.valid > 0 && (
              <div className="space-y-3 rounded-xl border border-gray-200 p-4">
                <p className="text-sm font-semibold text-gray-900">What should we do with these {n} plots? <InfoTip section="how" text="Choose only what you need: the deforestation check, the legality questions, or both. You can add legality later from the upload's results." /></p>
                <label className="flex items-start gap-3 text-sm text-gray-700">
                  <input type="checkbox" className="mt-1 accent-green-700" checked={wantCheck} onChange={(e) => setWantCheck(e.target.checked)} />
                  <span><span className="font-semibold text-gray-900">Deforestation check.</span> <InfoTip section="covers" text="Forest at the end of 2020 from the EU's own map, tree cover lost since 2021, protected areas, and what the land was each year since 2020. Paid by the hectare really checked." /> Pass, review or fail against the 31 December 2020 cut-off, with protected areas and the land since 2020.
                    {quote ? <> Costs <span className="font-semibold">{naira(quote.cost_minor)}</span> ({quote.area_ha} ha at {naira(quote.price_per_ha_minor)} a hectare) from your wallet (balance {naira(quote.balance_minor)}); you pay only for the area really checked.</> : null}</span>
                </label>
                <label className="flex items-start gap-3 text-sm text-gray-700">
                  <input type="checkbox" className="mt-1 accent-green-700" checked={wantLegal} onChange={(e) => setWantLegal(e.target.checked)} />
                  <span><span className="font-semibold text-gray-900">Legality questions.</span> <InfoTip section="verdict" text="Was the crop produced under the country's laws (EUDR Article 2(40))? Questions in sections: land documents, workers, community consent, tax and more. Your third-party auditor checks the documents and signs." /> Free. Each plot gets the questions on land rights, labour, consent and tax (EUDR Article 2(40)), answered once for every plot of the file, one question at a time (Yes asks for the document, No moves on); your third-party auditor reviews and signs.</span>
                </label>
                {short && <p className="text-sm text-amber-900">The balance is not enough for the deforestation check: top up by bank transfer, quoting the payment reference shown under Account, or start the legality questions alone.</p>}
                {!legalForm && <PrimaryButton onClick={next} disabled={!!busy || !n || short || (!wantCheck && !wantLegal)}><ShieldCheck size={15} />{busy === 'start' ? 'Sending…' : busy === 'form' ? 'Opening the form…' : wantLegal ? 'Continue: the legality form' : startText}</PrimaryButton>}
              </div>
            )}
            {legalForm && (
              <div className="space-y-4 rounded-xl border border-gray-200 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Legality form: answered once for all {n} plots of this file</p>
                    <p className="text-sm text-gray-600 mt-1">Our questions and your own, one per screen. Fill it now, or skip it and answer later from the upload's results.</p>
                  </div>
                  <SecondaryButton onClick={() => start(null)} disabled={!!busy}>{busy === 'start' ? 'Sending…' : `Skip the form: ${startText.charAt(0).toLowerCase()}${startText.slice(1)}`}</SecondaryButton>
                </div>
                <div className="max-w-lg">
                  <StepForm fields={legalForm.fields} answers={legalAnswers} onChange={setLegalAnswers} onSubmit={start}
                    submitting={busy === 'start'} submitLabel={`Save and ${startText.charAt(0).toLowerCase()}${startText.slice(1)}`} />
                </div>
                <button type="button" onClick={() => setLegalForm(null)} className="text-sm font-semibold text-gray-600 hover:underline">Back to the choice</button>
              </div>
            )}
          </div>
        )}
      </Card>

      <section className="space-y-3">
        <h3 className="text-lg font-bold text-gray-900">Your uploads</h3>
        {past.length === 0 ? <EmptyState title="Nothing uploaded yet" text="Upload a list of plots above." /> : (
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-gray-100">
                {past.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3 font-semibold text-gray-900">{p.name || 'Screening'}</td>
                    <td className="px-5 py-3 text-gray-600">{p.plots} plots</td>
                    <td className="px-5 py-3 text-gray-600 whitespace-nowrap">{new Date(p.created_at).toLocaleDateString()}</td>
                    <td className="px-5 py-3 text-gray-600">{p.deforestation === false ? 'Legality only' : <span className="capitalize">{p.status}</span>}</td>
                    <td className="px-5 py-3 text-gray-600 whitespace-nowrap">{p.legality?.total ? `Legality ${p.legality.signed} of ${p.legality.total} signed${p.legality.critical ? `, ${p.legality.critical} critical` : ''}` : ''}</td>
                    <td className="px-5 py-3 text-right"><button type="button" onClick={() => show(p.id)} className="text-sm font-semibold text-green-800 hover:underline">Open</button>
                      {!['queued', 'running'].includes(p.status) && <button type="button" onClick={() => remove(p)} aria-label="Delete" className="ml-4 inline-flex align-middle text-gray-500 hover:text-red-700"><Trash2 size={15} /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>
      </>)}
    </div>
  );
}
