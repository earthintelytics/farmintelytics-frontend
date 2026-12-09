/**
 * Add members and their land from a CSV file (owner, 28 Nov 2026): choose the file, match its columns to ours (as in
 * Farm data), see what would happen to every row, the EU-rules problems first, then add. A member without a location
 * is added too: the location can be typed later. Backend: monitoring/router/smallholder_import.py.
 */
import { useState } from 'react';
import { Download } from 'lucide-react';
import { serviceCall } from '../../../services/serviceClient';
import { Modal, PrimaryButton, SecondaryButton, ErrorNote, Field } from '../../../components/page/PageKit';
import { inputCls } from '../../../components/page/useLoader';
import { parseCsv, suggestMapping, applyMapping } from '../../data/tabular';

const COLUMNS = [
  { name: 'name', label: 'Farmer name', required: true, aliases: ['full name', 'farmer', 'member', 'names'] },
  { name: 'phone', label: 'Phone', aliases: ['telephone', 'mobile', 'phone number', 'tel'] },
  { name: 'national_id', label: 'National ID', aliases: ['nin', 'id number', 'id'] },
  { name: 'code', label: 'Member code', aliases: ['member id', 'member code', 'farmer id'] },
  { name: 'group', label: 'Group or community', aliases: ['community', 'cooperative', 'village', 'society'] },
  { name: 'crop', label: 'Main crop', aliases: ['crop', 'commodity'] },
  { name: 'planting_year', label: 'Year planted', aliases: ['year', 'planted', 'planting year'] },
  { name: 'latitude', label: 'Latitude', aliases: ['lat', 'y', 'gps latitude', 'gps lat', 'gps_lat', 'farm lat', 'farm latitude', 'latitude y', 'north', 'northing'] },
  { name: 'longitude', label: 'Longitude', aliases: ['lon', 'lng', 'long', 'x', 'gps longitude', 'gps long', 'gps lon', 'gps_long', 'gps_lon', 'farm long', 'farm longitude', 'longitude x', 'east', 'easting'] },
  { name: 'area_ha', label: 'Farm size (hectares, up to 4 for a point)', aliases: ['area', 'hectares', 'ha', 'size'] },
];
const TEMPLATE = 'name,phone,group,crop,planting_year,latitude,longitude,area_ha\nAda Obi,08012345678,Owena,Cocoa,2015,7.881234,8.331234,1.5\nBayo Ade,08087654321,Owena,Cocoa,2012,,,\n';
const TONE = { error: 'text-red-700', warning: 'text-amber-800', info: 'text-gray-600' };
const save = (name, blob) => {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
};

export default function ImportMembers({ onClose, onDone }) {
  const [file, setFile] = useState(null);
  const [mapping, setMapping] = useState({});
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const choose = async (f) => {
    setError(''); setPreview(null); setResult(null); setFile(null);
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) { setError('Choose a .csv file (in Excel: Save as CSV).'); return; }
    const { headers, rows } = parseCsv(await f.text());
    if (!rows.length) { setError('The file has no rows.'); return; }
    setMapping(suggestMapping(COLUMNS, headers));
    setFile({ name: f.name, headers, rows });
  };
  const rows = () => applyMapping(file.rows, mapping);
  const missing = file ? COLUMNS.filter((c) => c.required && !mapping[c.name]) : [];
  const halfLocation = file && !mapping.latitude !== !mapping.longitude;
  const run = async (dry) => {
    setBusy(dry ? 'check' : 'add'); setError('');
    try {
      const r = await serviceCall('/smallholder/import', { method: 'POST', body: { rows: rows(), dry_run: dry }, quiet: dry });
      if (dry) setPreview(r); else { setResult(r); onDone(); }
    } catch (e) { setError(e.message); }
    setBusy('');
  };
  const s = (result || preview)?.summary;

  return (
    <Modal wide title="Import members from a CSV file" onClose={onClose}
      footer={result
        ? <PrimaryButton onClick={onClose}>Close</PrimaryButton>
        : <><SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
          <SecondaryButton onClick={() => run(true)} disabled={!file || missing.length > 0 || !!busy}>{busy === 'check' ? 'Checking…' : 'Check the file'}</SecondaryButton>
          <PrimaryButton onClick={() => run(false)} disabled={!preview || !!busy || preview.summary.members_new + preview.summary.members_found === 0}>{busy === 'add' ? 'Adding…' : 'Add to the register'}</PrimaryButton></>}>
      {error && <ErrorNote message={error} />}
      {!result && (
        <div className="space-y-4">
          <p className="text-sm text-gray-600">One row per farmer (or per farm). A location is a latitude and longitude in decimal degrees; a point is accepted for a farm of up to 4 ha, with its size in hectares (a point with no size is kept but not checked until its size or boundary is added). Farmers without a location are added too; add the location later in their details.</p>
          <button type="button" onClick={() => save('members_template.csv', new Blob([TEMPLATE], { type: 'text/csv' }))} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline"><Download size={14} />CSV template</button>
          <Field label="CSV file"><input type="file" accept=".csv" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} className={inputCls} /></Field>
          {file && (
            <>
              <p className="text-sm text-gray-700"><span className="font-semibold">{file.name}</span>: {file.rows.length} rows. Match your columns to ours:</p>
              {halfLocation && <p className="text-sm text-amber-800">A location needs both the latitude and the longitude: choose the other column too, or the locations are left out.</p>}
              <div className="grid gap-3 sm:grid-cols-2">
                {COLUMNS.map((c) => (
                  <Field key={c.name} label={c.label} required={c.required}>
                    <select value={mapping[c.name] || ''} onChange={(e) => { setMapping({ ...mapping, [c.name]: e.target.value }); setPreview(null); }} className={inputCls}>
                      <option value="">Not in my file</option>
                      {file.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </Field>
                ))}
              </div>
            </>
          )}
        </div>
      )}
      {s && (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-gray-900">
            {result ? 'Added' : 'Would add'}: {s.members_new} new member{s.members_new === 1 ? '' : 's'}{s.members_found ? `, ${s.members_found} already in the register` : ''}, {s.parcels} location{s.parcels === 1 ? '' : 's'}
            {s.without_location ? `, ${s.without_location} without a location yet` : ''}{s.refused ? `, ${s.refused} row${s.refused === 1 ? '' : 's'} refused` : ''}.
          </p>
          {result?.check_started && <p className="text-sm text-gray-700">The deforestation check of the new farms has started and is charged to your wallet by the area checked; see the EUDR passport for the results.</p>}
          {result && result.check_started === false && result.parcel_ids?.length > 0 && <p className="text-sm text-amber-900">The members and farms are added, but the deforestation check was not started{result.check_message ? `: ${result.check_message}` : ''}. Start it from the EUDR passport when ready.</p>}
          <div className="max-h-64 overflow-y-auto rounded-xl border border-gray-200 divide-y divide-gray-100 text-sm">
            {(result || preview).rows.filter((r) => r.messages.length).map((r) => (
              <div key={r.line} className="px-4 py-2.5">
                <p className="font-semibold text-gray-900">Line {r.line}{r.name ? `: ${r.name}` : ''}</p>
                {r.messages.map((m, i) => <p key={i} className={TONE[m.severity] || TONE.info}>{m.message}</p>)}
              </div>
            ))}
            {(result || preview).rows.every((r) => !r.messages.length) && <p className="px-4 py-3 text-gray-700">Every row is fine.</p>}
          </div>
        </div>
      )}
    </Modal>
  );
}
