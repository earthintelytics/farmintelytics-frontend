import { useEffect, useState } from 'react';
import { useModalHelp } from '../../../components/page/ModalHelp';
import { MODAL_HELP } from '../../../components/page/modalHelpText';
import { X, Upload, CheckCircle2, AlertTriangle, XCircle, Trash2 } from 'lucide-react';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import L from 'leaflet';
import { checkProtectedAreaBoundary, saveProtectedAreaBoundary } from '../../../services/adminApi';
import { getCssToken } from '../../../utils/tokens';

const IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const EMPTY = { designation: '', iucn_category: '', status: 'Designated', country: 'NGA', source_name: '', source_url: '', source_date: '', source_reference: '', source_licence: '', notes: '' };
const input = 'w-full px-3.5 py-2.5 rounded-xl border border-gray-300 bg-white text-sm text-gray-900 outline-none focus:border-green-600';
const ICON = { ok: <CheckCircle2 size={16} className="text-green-600" />, warn: <AlertTriangle size={16} className="text-amber-600" />, fail: <XCircle size={16} className="text-red-600" /> };
const MAX_FILES = 50;
// "okomu_forest_reserve.geojson" -> "Okomu forest reserve"
const nameFromFile = (n) => { const s = n.replace(/\.(geojson|json|kml|zip)$/i, '').replace(/[_-]+/g, ' ').trim(); return s ? s[0].toUpperCase() + s.slice(1) : ''; };

function Fit({ data }) {
  const map = useMap();
  useEffect(() => {
    try { const b = L.geoJSON(data).getBounds(); if (b.isValid()) map.fitBounds(b, { padding: [16, 16] }); } catch { /* preview only */ }
  }, [data, map]);
  return null;
}

const Field = ({ label, hint, children, required }) => (
  <label className="block">
    <span className="block text-sm font-medium text-gray-800 mb-1">{label}{required && <span className="text-red-600"> *</span>}</span>
    {children}
    {hint && <span className="block text-xs text-gray-500 mt-1">{hint}</span>}
  </label>
);

/**
 * Add protected areas from boundary files (GeoJSON, KML or zipped shapefile): one file or many at once, each checked
 * before anything is saved and each saved as its own area (or one per shape, named from a column). The source details
 * apply to every file chosen. With `area`, replaces that one area's boundary and details instead (T66).
 */
export default function UploadBoundaryModal({ open, area, onClose, onSaved }) {
  const [files, setFiles] = useState([]);     // [{ key, file, report, checking, error, name, name_column, saved }]
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [f, setF] = useState(EMPTY);
  const [areaName, setAreaName] = useState('');

  useEffect(() => {
    if (!open) return;
    setFiles([]); setError(''); // eslint-disable-line react-hooks/set-state-in-effect -- reset on open
    setF(area ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, area[k] ?? EMPTY[k]])) : EMPTY);
    setAreaName(area?.name || '');
  }, [open, area]);

  const help = useModalHelp(MODAL_HELP.protectedAreaFile);
  if (!open) return null;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const patch = (key, p) => setFiles((xs) => xs.map((x) => (x.key === key ? { ...x, ...p } : x)));

  const pick = (list) => {
    const chosen = [...(list || [])].slice(0, area ? 1 : MAX_FILES);
    if (!chosen.length) return;
    setError('');
    const added = chosen.map((file, i) => ({ key: `${Date.now()}-${i}-${file.name}`, file, report: null, checking: true, error: '', name: area ? areaName : nameFromFile(file.name), name_column: '', saved: false }));
    setFiles((xs) => (area ? added : [...xs.filter((x) => !x.saved), ...added]));
    added.forEach((x) => {
      checkProtectedAreaBoundary(x.file, area?.id)
        .then((report) => patch(x.key, { report, checking: false }))
        .catch((e) => patch(x.key, { error: e.message || 'The file could not be checked.', checking: false }));
    });
  };

  const urlBad = f.source_url && !/^https?:\/\//i.test(f.source_url.trim());
  const pending = files.filter((x) => !x.saved);
  const problems = [
    !area && !pending.length && 'Choose at least one boundary file.',
    pending.some((x) => x.checking) && 'Files are still being checked.',
    pending.some((x) => x.error || (x.report && !x.report.ok)) && 'Remove the files that did not pass the checks.',
    !f.source_name.trim() && 'Say who published these boundaries.',
    urlBad && 'The source link must start with http:// or https://.',
    area ? !areaName.trim() && 'Give the area a name.' : pending.some((x) => !x.name.trim() && !x.name_column) && 'Give every file a name.',
  ].filter(Boolean);

  const save = async (e) => {
    e.preventDefault();
    if (problems.length) { setError(problems.join(' ')); return; }
    setSaving(true); setError('');
    try {
      if (area) {
        onSaved(await saveProtectedAreaBoundary(files[0]?.file || null, { ...f, name: areaName, name_column: '' }, area.id));
        return;
      }
      let saved = 0;
      let failed = 0;
      const items = [];
      for (const x of pending) {   // one after another, so each file's result is clear
        try {
          const r = await saveProtectedAreaBoundary(x.file, { ...f, name: x.name, name_column: x.name_column });
          saved += r.saved || 0; items.push(...(r.items || []));
          patch(x.key, { saved: true });
        } catch (err) {
          failed += 1;
          patch(x.key, { error: err.message || 'Not saved.' });
        }
      }
      if (!failed) onSaved({ saved, items });
      else setError(`${saved} area(s) saved; ${failed} file(s) were not (marked below). Fix or remove them, then save again.`);
    } finally {
      setSaving(false);
    }
  };

  const preview = files.length === 1 ? files[0].report?.preview : null;
  return (
    <div className="fixed inset-0 z-[1100] flex items-start sm:items-center justify-center p-4 bg-black/40 overflow-y-auto">
      <form onSubmit={save} className="bg-white rounded-2xl max-w-3xl w-full border border-gray-200 shadow-xl my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2.5"><h3 className="font-display text-xl font-semibold text-gray-900">{area ? `Update ${area.name || 'protected area'}` : 'Add protected areas from files'}</h3>{help.button}</div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-[var(--bg-subtle)]"><X size={18} /></button>
        </div>

        <div className="px-6 py-5 space-y-6 max-h-[75vh] overflow-y-auto">
          {help.panel}
          <section className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-900">1. Boundary {area ? 'file' : 'files'}</h4>
            <label className="flex items-center gap-3 p-4 rounded-xl border-2 border-dashed border-gray-300 hover:border-green-600 cursor-pointer">
              <Upload size={18} className="text-gray-500 shrink-0" />
              <span className="text-sm text-gray-700">{area ? 'Choose a new file to replace the boundary (optional)' : `Choose one or more GeoJSON, KML or zipped shapefiles (up to ${MAX_FILES} at once)`}</span>
              <input type="file" multiple={!area} accept=".geojson,.json,.kml,.zip" className="sr-only" onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
            </label>

            {files.length > 0 && (
              <ul className="divide-y divide-gray-100 border-y border-gray-100">
                {files.map((x) => {
                  const fails = (x.report?.checks || []).filter((c) => c.state !== 'ok');
                  const several = (x.report?.shapes?.length || 0) > 1;
                  return (
                    <li key={x.key} className="py-3 space-y-2">
                      <div className="flex items-start gap-3">
                        <span className="mt-2.5 shrink-0">{x.saved ? ICON.ok : x.checking ? <span className="text-xs text-gray-400">…</span> : x.error || (x.report && !x.report.ok) ? ICON.fail : fails.length ? ICON.warn : ICON.ok}</span>
                        <div className="flex-1 min-w-0 grid gap-2 sm:grid-cols-2">
                          {!area && (
                            <input className={input} value={x.name} disabled={x.saved || !!x.name_column} onChange={(e) => patch(x.key, { name: e.target.value })} aria-label={`Name for ${x.file.name}`} placeholder="Area name" />
                          )}
                          {!area && several && (
                            <select className={input} value={x.name_column} disabled={x.saved} onChange={(e) => patch(x.key, { name_column: e.target.value })} aria-label={`Shapes in ${x.file.name}`}>
                              <option value="">{x.report.shapes.length} shapes: save as one area</option>
                              {x.report.columns.map((c) => <option key={c} value={c}>One area per shape, named from {c}</option>)}
                            </select>
                          )}
                          <p className="sm:col-span-2 text-xs text-gray-500 break-all">
                            {x.file.name}{x.report?.area_ha != null ? ` · ${Number(x.report.area_ha).toLocaleString(undefined, { maximumFractionDigits: 0 })} ha` : ''}
                            {x.saved ? ' · saved' : x.checking ? ' · checking…' : ''}
                          </p>
                          {x.error && <p className="sm:col-span-2 text-xs text-red-700">{x.error}</p>}
                          {fails.map((c) => <p key={c.id} className={`sm:col-span-2 text-xs ${c.state === 'fail' ? 'text-red-700' : 'text-amber-800'}`}>{c.label}. {c.detail}</p>)}
                        </div>
                        {!area && !x.saved && <button type="button" aria-label={`Remove ${x.file.name}`} onClick={() => setFiles((xs) => xs.filter((y) => y.key !== x.key))} className="p-2 text-gray-400 hover:text-red-600"><Trash2 size={15} /></button>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {preview && (
              <div className="h-48 rounded-xl overflow-hidden border border-gray-200 isolate">
                <MapContainer center={[0, 0]} zoom={2} scrollWheelZoom={false} className="h-full w-full">
                  <TileLayer url={IMAGERY} maxZoom={18} />
                  <GeoJSON key={files[0].key} data={preview} style={{ color: getCssToken('--status-critical', '#DC2626'), weight: 2, fillOpacity: 0.25 }} />
                  <Fit data={preview} />
                </MapContainer>
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h4 className="text-sm font-semibold text-gray-900">2. The {area ? 'area' : 'areas'}{!area && <span className="font-normal text-gray-500"> (applies to every file)</span>}</h4>
            <div className="grid gap-4 sm:grid-cols-2">
              {area && <Field label="Name" required><input className={input} value={areaName} onChange={(e) => setAreaName(e.target.value)} /></Field>}
              <Field label="Designation" hint="e.g. Forest reserve, National park, Sacred grove"><input className={input} value={f.designation} onChange={set('designation')} /></Field>
              <Field label="Status"><select className={input} value={f.status} onChange={set('status')}>{['Designated', 'Proposed', 'Inscribed', 'Established'].map((s) => <option key={s}>{s}</option>)}</select></Field>
              <Field label="Country code" hint="Three letters, e.g. NGA"><input className={input} value={f.country} onChange={set('country')} maxLength={3} /></Field>
              <Field label="IUCN category" hint="If the source gives one"><input className={input} value={f.iucn_category} onChange={set('iucn_category')} /></Field>
            </div>
          </section>

          <section className="space-y-4">
            <h4 className="text-sm font-semibold text-gray-900">3. Where {area ? 'it' : 'they'} came from</h4>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Published by" required hint="The agency, ministry or project that made the boundaries"><input className={input} value={f.source_name} onChange={set('source_name')} placeholder="e.g. Federal Department of Forestry" /></Field>
              <Field label="Link to the source" hint={urlBad ? 'Must start with http:// or https://' : 'Where we found it'}><input className={`${input} ${urlBad ? 'border-red-400' : ''}`} value={f.source_url} onChange={set('source_url')} placeholder="https://…" /></Field>
              <Field label="Date of the boundaries" hint="When they were published or gazetted"><input type="date" className={input} value={f.source_date} onChange={set('source_date')} /></Field>
              <Field label="Reference" hint="Gazette number, document title or dataset ID"><input className={input} value={f.source_reference} onChange={set('source_reference')} /></Field>
              <Field label="Licence or permission" hint="e.g. Open data, used with permission"><input className={input} value={f.source_licence} onChange={set('source_licence')} /></Field>
            </div>
            <Field label="Notes"><textarea className={`${input} min-h-[72px]`} value={f.notes} onChange={set('notes')} /></Field>
          </section>
          {error && <p className="text-sm text-red-700">{error}</p>}
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-gray-200">
          <p className="text-xs text-gray-500">{problems[0] || (area ? 'Ready to save.' : `Ready to save ${pending.length} file${pending.length === 1 ? '' : 's'}.`)}</p>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-semibold border border-gray-300 text-gray-700 hover:bg-[var(--bg-subtle)]">Cancel</button>
            <button type="submit" disabled={saving || problems.length > 0} className="px-5 py-2 rounded-xl text-sm font-semibold bg-green-700 text-white hover:bg-green-800 disabled:opacity-50">{saving ? 'Saving…' : area ? 'Save changes' : `Add ${pending.length || ''} ${pending.length === 1 ? 'file' : 'files'}`}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
