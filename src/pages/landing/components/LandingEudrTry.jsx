/**
 * The free EUDR check on the front page (owner, 30 Nov 2026): type farms by latitude and longitude, or drop a CSV,
 * Excel or GeoJSON file, and see at once which plots the EU information system would accept, the country each is in
 * and that country's EU risk level. Only the EU location rules run here (free, no satellite work); the deforestation
 * check itself runs after sign-in. Backend: monitoring/router/public_eudr.py.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowRight, Check, Plus, Trash2, Upload, X } from 'lucide-react';
import { API_BASE } from '../../../services/apiBase';

const COMMODITIES = [['cocoa', 'Cocoa'], ['oil_palm', 'Oil palm'], ['coffee', 'Coffee'], ['rubber', 'Rubber'], ['soya', 'Soya'], ['wood', 'Wood'], ['cattle', 'Cattle']];
const RISK = { low: 'Low risk', standard: 'Standard risk', high: 'High risk' };
const IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const OK = '#3F8432';
const BAD = '#B91C1C';
const blank = () => ({ ref: '', latitude: '', longitude: '', area_ha: '' });
const num = (v) => (String(v).trim() === '' ? null : Number(String(v).replace(',', '.')));
const input = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-[var(--brand-primary)] outline-none';

function Fit({ plots }) {
  const map = useMap();
  useEffect(() => {
    const shapes = plots.filter((p) => p.geometry).map((p) => ({ type: 'Feature', geometry: p.geometry, properties: {} }));
    if (!shapes.length) return;
    try {
      const b = L.geoJSON({ type: 'FeatureCollection', features: shapes }).getBounds();
      if (b.isValid()) map.fitBounds(b, { padding: [30, 30], maxZoom: 15 });
    } catch { /* nothing to fit */ }
  }, [plots, map]);
  return null;
}

async function send(path, init) {
  const r = await fetch(`${API_BASE}${path}`, init);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.detail || data.message || 'The check could not be done. Try again.');
  return data;
}

export default function LandingEudrTry() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('type');
  const [commodity, setCommodity] = useState('cocoa');
  const [rows, setRows] = useState([{ ref: 'Farm 1', latitude: '7.100512', longitude: '5.120734', area_ha: '1.5' }, blank()]);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState(null);

  const setRow = (i, k) => (e) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: e.target.value } : r)));
  const run = async () => {
    setBusy(true); setErr('');
    try {
      if (mode === 'type') {
        const points = rows.filter((r) => r.latitude !== '' || r.longitude !== '')
          .map((r, i) => ({ ref: r.ref || `Farm ${i + 1}`, latitude: num(r.latitude), longitude: num(r.longitude), area_ha: num(r.area_ha) }));
        if (!points.length) throw new Error('Type at least one latitude and longitude.');
        setResult(await send('/public/eudr/try', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ commodity, points }) }));
      } else {
        if (!file) throw new Error('Choose a file first.');
        const form = new FormData();
        form.append('file', file);
        form.append('commodity', commodity);
        setResult(await send('/public/eudr/try/file', { method: 'POST', body: form }));
      }
    } catch (e) { setErr(e.message); setResult(null); } finally { setBusy(false); }
  };

  const plots = result?.plots || [];
  const tab = (id, label) => (
    <button type="button" onClick={() => { setMode(id); setErr(''); }} aria-pressed={mode === id}
      className={`-mb-px pb-2.5 border-b-2 text-sm font-semibold ${mode === id ? 'border-[var(--brand-primary)] text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{label}</button>
  );

  return (
    <section id="eudr-try" className="bg-white border-y border-gray-100 scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[var(--brand-primary)]">EUDR check, free to try</p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 mt-2">Will the EU accept your farms' locations?</h2>
          <p className="mt-4 text-gray-600 leading-relaxed">
            Type your farms' latitude and longitude, or drop the sheet your co-operative already keeps. We check every plot the way
            the EU information system will, and show the country each is in and its EU risk level. No sign-in needed.
          </p>

          <div className="mt-6 space-y-5">
            <label className="block max-w-xs">
              <span className="block text-sm font-semibold text-gray-800 mb-1.5">Commodity</span>
              <select className={input} value={commodity} onChange={(e) => setCommodity(e.target.value)}>
                {COMMODITIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>

            <div className="flex gap-6 border-b border-gray-200">{tab('type', 'Type coordinates')}{tab('file', 'Upload a file')}</div>

            {mode === 'type' ? (
              <div className="space-y-2">
                <div className="hidden sm:grid grid-cols-[1.2fr_1fr_1fr_0.8fr_auto] gap-2 text-xs font-semibold text-gray-600">
                  <span>Farm</span><span>Latitude</span><span>Longitude</span><span>Hectares <span className="text-red-700">*</span></span><span className="w-8" />
                </div>
                {rows.map((r, i) => (
                  <div key={i} className="grid grid-cols-2 sm:grid-cols-[1.2fr_1fr_1fr_0.8fr_auto] gap-2">
                    <input className={`${input} col-span-2 sm:col-span-1`} value={r.ref} onChange={setRow(i, 'ref')} placeholder="Farm name or code" aria-label="Farm" />
                    <input className={input} value={r.latitude} onChange={setRow(i, 'latitude')} placeholder="7.100512" inputMode="decimal" aria-label="Latitude" />
                    <input className={input} value={r.longitude} onChange={setRow(i, 'longitude')} placeholder="5.120734" inputMode="decimal" aria-label="Longitude" />
                    <input className={input} value={r.area_ha} onChange={setRow(i, 'area_ha')} placeholder="1.5" inputMode="decimal" aria-label="Hectares" />
                    <button type="button" onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : [blank()]))} aria-label="Remove this farm"
                      className="w-8 h-9 inline-flex items-center justify-center text-gray-400 hover:text-red-600"><Trash2 size={15} /></button>
                  </div>
                ))}
                {rows.length < 10 && (
                  <button type="button" onClick={() => setRows((rs) => [...rs, blank()])} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary)] hover:underline">
                    <Plus size={15} />Add a farm
                  </button>
                )}
              </div>
            ) : (
              <label className="flex items-center gap-3 p-4 rounded-xl border-2 border-dashed border-gray-300 hover:border-[var(--brand-primary)] cursor-pointer">
                <Upload size={18} className="text-gray-500 shrink-0" />
                <span className="text-sm text-gray-700">{file ? file.name : 'A CSV or Excel sheet with latitude, longitude and hectares columns (a point needs its size, up to 4 ha), or a GeoJSON, KML or zipped shapefile (up to 200 plots, 2 MB)'}</span>
                <input type="file" accept=".csv,.tsv,.txt,.xlsx,.geojson,.json,.kml,.zip" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] || null)} />
              </label>
            )}

            {err && <p className="text-sm text-red-700">{err}</p>}
            <button type="button" onClick={run} disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)] disabled:opacity-60">
              {busy ? 'Checking…' : 'Check my farms'}<ArrowRight size={16} />
            </button>
            <p className="text-xs text-gray-500">Free and instant: only the EU location rules. The other check runs on satellite maps after you sign in.</p>
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <div className="h-80 rounded-xl overflow-hidden border border-gray-200 isolate">
            <MapContainer center={[8.6, 7.4]} zoom={5} scrollWheelZoom={false} className="h-full w-full">
              <TileLayer url={IMAGERY} maxZoom={18} attribution="Imagery © Esri, Maxar, Earthstar Geographics" />
              {plots.filter((p) => p.geometry).length > 0 && (
                <GeoJSON key={JSON.stringify(plots.map((p) => [p.index, p.accepted]))}
                  data={{ type: 'FeatureCollection', features: plots.filter((p) => p.geometry).map((p) => ({ type: 'Feature', geometry: p.geometry, properties: { ok: p.accepted, ref: p.ref } })) }}
                  style={(f) => ({ color: f.properties.ok ? OK : BAD, weight: 2, fillOpacity: 0.3 })}
                  pointToLayer={(f, latlng) => L.circleMarker(latlng, { radius: 7, color: '#fff', weight: 2, fillColor: f.properties.ok ? OK : BAD, fillOpacity: 1 })}
                  onEachFeature={(f, layer) => layer.bindTooltip(String(f.properties.ref))} />
              )}
              <Fit plots={plots} />
            </MapContainer>
          </div>

          {result ? (
            <div className="space-y-3">
              <p className="text-sm text-gray-900">
                <span className="font-semibold">{result.summary.accepted} of {result.summary.plots}</span> plot{result.summary.plots === 1 ? '' : 's'} meet the EU location rules
                {result.summary.refused ? <span className="text-red-700">; {result.summary.refused} need fixing</span> : ''}.
              </p>
              <div className="fi-table-wrap max-h-72 overflow-y-auto">
                <table className="fi-table">
                  <thead><tr><th>Farm</th><th>EU rules</th><th>Country</th></tr></thead>
                  <tbody>
                    {plots.map((p) => (
                      <tr key={p.index}>
                        <td className="font-semibold text-gray-900">{p.ref}{p.area_ha ? <span className="block text-xs font-normal text-gray-500">{Number(p.area_ha).toFixed(2)} ha</span> : null}</td>
                        <td>
                          <span className={`inline-flex items-center gap-1.5 font-semibold ${p.accepted ? 'text-[var(--brand-primary-dark)]' : 'text-red-700'}`}>
                            {p.accepted ? <Check size={14} /> : <X size={14} />}{p.accepted ? 'Accepted' : 'Refused'}
                          </span>
                          {p.problems.map((x, k) => <span key={k} className="block text-xs text-gray-600 mt-0.5">{x.message}</span>)}
                        </td>
                        <td className="text-gray-700">{p.country_name || p.country || 'Unknown'}{p.country_risk ? <span className="block text-xs text-gray-500">{RISK[p.country_risk]}</span> : null}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {result.summary.accepted > 0 && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button type="button" onClick={() => navigate('/login')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)]">
                    Sign in to run the deforestation check<ArrowRight size={15} />
                  </button>
                  <button type="button" onClick={() => navigate('/contact')} className="text-sm font-semibold text-[var(--brand-primary)] hover:underline">Talk to us</button>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-gray-500">Your farms appear on the map, green where the EU would accept the location and red where it needs fixing.</p>
          )}
        </div>
      </div>
    </section>
  );
}
