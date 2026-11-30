/**
 * The screened plots on a map (report page of an upload): polygons as drawn, a point with the circle of its area
 * (EUDR points stand for plots up to 4 ha), each coloured by its result; click one for its data.
 * Light basemap by default with zoom-gated, viewport-only layers: JRC Global Forest Cover 2020, Protected Areas
 * (loaded only for the visible bbox when zoomed in), and optional Tree Cover Loss.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, WMSTileLayer, GeoJSON, useMap, useMapEvents } from 'react-leaflet';
import { Maximize2, Minimize2, Layers } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { serviceCall } from '../../services/serviceClient';

const RESULT_COLOURS = { pass: '#166534', review: '#b45309', fail: '#b91c1c', not_checked: '#6b7280' };
const LABELS = { pass: 'No deforestation found', review: 'Needs review', fail: 'Deforestation found', not_checked: 'Not checked' };
const MIN_LAYER_ZOOM = 8;
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The bounds a plot is drawn with: its outline, or for a point the circle of its area (4 ha when none is given). */
const plotBounds = (geometry, areaHa) => {
  if (geometry?.type === 'Point') {
    const [lng, lat] = geometry.coordinates;
    const ha = Number(areaHa) > 0 ? Number(areaHa) : 4;
    return L.latLng(lat, lng).toBounds(2 * Math.sqrt((ha * 10000) / Math.PI));
  }
  return L.geoJSON({ type: 'Feature', geometry, properties: {} }).getBounds();
};

const FitTo = ({ collection, focus, mapBox }) => {
  const map = useMap();
  const fittedKey = useRef('');
  useEffect(() => {
    const key = collection.features.map((f) => f.properties.ref).join('|');
    if (!key || key === fittedKey.current) return;
    fittedKey.current = key;
    try {
      const b = L.geoJSON(collection).getBounds();
      if (b.isValid()) map.fitBounds(b, { padding: [30, 30], maxZoom: 14 });
    } catch { /* nothing to fit */ }
  }, [map, collection]);

  // A row clicked in the table: zoom to the plot (every click, even the same row again), and bring the map into view.
  useEffect(() => {
    if (!focus?.row?.geometry) return;
    try {
      const b = plotBounds(focus.row.geometry, focus.row.area_ha);
      if (b.isValid()) map.flyToBounds(b, { padding: [60, 60], maxZoom: 17, duration: 0.6 });
      const box = mapBox?.current?.getBoundingClientRect();
      if (box && (box.top < 0 || box.bottom > window.innerHeight)) mapBox.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch { /* not a drawable shape */ }
  }, [focus, map, mapBox]);
  return null;
};

/** Resizes Leaflet cleanly when the user expands or collapses the map view. */
const ResizeWatch = ({ expanded }) => {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 120);
    return () => clearTimeout(t);
  }, [expanded, map]);
  return null;
};

/** Tracks zoom and fetches Protected Areas ONLY for the visible viewport when zoomed in (>= MIN_LAYER_ZOOM). */
const ViewportLayers = ({ showProtected, onZoomChange, onProtected }) => {
  const map = useMap();
  const timer = useRef(null);

  const loadViewport = useCallback(() => {
    const z = map.getZoom();
    onZoomChange(z);
    if (!showProtected || z < MIN_LAYER_ZOOM) {
      onProtected(null);
      return;
    }
    const b = map.getBounds();
    const bbox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map((n) => n.toFixed(4)).join(',');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      serviceCall(`/eudr/screen/protected-areas?bbox=${bbox}`, { quiet: true })
        .then((fc) => onProtected(fc?.features?.length ? fc : null))
        .catch(() => onProtected(null));
    }, 280);
  }, [map, showProtected, onZoomChange, onProtected]);

  useMapEvents({ moveend: loadViewport, zoomend: loadViewport });
  useEffect(() => {
    loadViewport();
    return () => clearTimeout(timer.current);
  }, [loadViewport]);
  return null;
};

export default function ScreeningMap({ rows, focus = null, expanded = false, onToggleExpand }) {
  const mapBox = useRef(null);
  const [basemap, setBasemap] = useState('satellite');   // 'satellite' | 'light'
  const [showForest, setShowForest] = useState(true);
  const [showProtected, setShowProtected] = useState(true);
  const [showLoss, setShowLoss] = useState(false);
  const [zoom, setZoom] = useState(10);
  const [protectedFc, setProtectedFc] = useState(null);
  const [cartoKey, setCartoKey] = useState('');

  useEffect(() => {
    serviceCall('/eudr/screen/basemap', { quiet: true })
      .then((d) => setCartoKey(d?.carto_api_key || ''))
      .catch(() => setCartoKey(''));
  }, []);

  const features = useMemo(() => rows.filter((r) => r.geometry).map((r) => ({
    type: 'Feature',
    geometry: r.geometry,
    properties: { ref: r.ref, producer: r.producer, country: r.country, area_ha: r.area_ha, status: r.status, reason: r.reason, point: r.geometry.type === 'Point' },
  })), [rows]);

  const collection = useMemo(() => ({ type: 'FeatureCollection', features }), [features]);
  if (!features.length) return null;

  const popup = (p) => `<div style="font-size:12px;line-height:1.5"><b>${esc(p.ref)}</b>${p.producer ? `<br/>${esc(p.producer)}` : ''}${p.country ? ` · ${esc(p.country)}` : ''}<br/>${p.area_ha != null ? `${esc(p.area_ha)} ha${p.point ? ' (point)' : ''}<br/>` : ''}<b style="color:${RESULT_COLOURS[p.status] || RESULT_COLOURS.not_checked}">${esc(LABELS[p.status] || LABELS.not_checked)}</b>${p.reason ? `<br/>${esc(p.reason)}` : ''}</div>`;
  const paPopup = (p) => `<div style="font-size:12px;line-height:1.4"><b>${esc(p.name)}</b>${p.designation ? `<br/>${esc(p.designation)}` : ''}${p.iucn ? ` (IUCN ${esc(p.iucn)})` : ''}</div>`;
  const zoomedIn = zoom >= MIN_LAYER_ZOOM;

  return (
    <div className="space-y-2.5">
      {/* Map controls bar: basemap + zoom-gated layers + expand */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-gray-500 font-semibold mr-1"><Layers size={13} />Layers</span>
          <button
            type="button"
            onClick={() => setBasemap(basemap === 'light' ? 'satellite' : 'light')}
            className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-gray-700 font-semibold hover:bg-gray-50"
          >
            {basemap === 'light' ? 'Light map' : 'Satellite'}
          </button>
          <button
            type="button"
            onClick={() => setShowForest((v) => !v)}
            className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors ${showForest ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-gray-200 bg-white text-gray-500'}`}
          >
            Forest 2020
          </button>
          <button
            type="button"
            onClick={() => setShowProtected((v) => !v)}
            className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors ${showProtected ? 'border-purple-300 bg-purple-50 text-purple-800' : 'border-gray-200 bg-white text-gray-500'}`}
          >
            Protected areas
          </button>
          <button
            type="button"
            onClick={() => setShowLoss((v) => !v)}
            className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors ${showLoss ? 'border-rose-300 bg-rose-50 text-rose-800' : 'border-gray-200 bg-white text-gray-500'}`}
          >
            Tree loss
          </button>
        </div>
        {onToggleExpand && (
          <button
            type="button"
            onClick={onToggleExpand}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-gray-700 font-semibold hover:bg-gray-50"
          >
            {expanded ? <><Minimize2 size={13} />Side by side</> : <><Maximize2 size={13} />Expand map</>}
          </button>
        )}
      </div>

      {/* Map canvas */}
      <div ref={mapBox} className={`relative w-full rounded-xl overflow-hidden border border-gray-200 transition-all ${expanded ? 'h-[38rem]' : 'h-[34rem]'}`}>
        {!zoomedIn && (showForest || showProtected || showLoss) && (
          <div className="absolute top-3 right-3 z-[400] px-3 py-1.5 rounded-lg bg-white/95 border border-gray-200 text-xs font-medium text-gray-700 shadow-sm pointer-events-none">
            Zoom in to load forest &amp; protected area tiles
          </div>
        )}
        <MapContainer center={[0, 0]} zoom={2} className="h-full w-full" scrollWheelZoom preferCanvas>
          {basemap === 'light' ? (
            // CARTO needs a key; without one it stamps its tiles, so OpenStreetMap is shown instead.
            <TileLayer
              key={cartoKey ? 'carto' : 'osm'}
              url={cartoKey
                ? `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(cartoKey)}`
                : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'}
              attribution={cartoKey ? '&copy; OpenStreetMap &copy; CARTO' : '&copy; OpenStreetMap contributors'}
              maxZoom={19}
            />
          ) : (
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              attribution="Esri"
              maxZoom={19}
            />
          )}

          {/* JRC Global Forest Cover 2020 — only loads tiles in view at zoom >= 8 */}
          {showForest && (
            <WMSTileLayer
              url="https://ies-ows.jrc.ec.europa.eu/iforce/gfc2020/wms.py"
              layers="gfc2020_v2"
              format="image/png"
              transparent
              opacity={basemap === 'light' ? 0.45 : 0.35}
              minZoom={MIN_LAYER_ZOOM}
              attribution="JRC GFC2020"
            />
          )}

          {/* Global Forest Watch Tree Cover Loss — only loads tiles in view at zoom >= 8 */}
          {showLoss && (
            <TileLayer
              url="https://tiles.globalforestwatch.org/umd_tree_cover_loss/latest/dynamic/{z}/{x}/{y}.png"
              opacity={0.7}
              minZoom={MIN_LAYER_ZOOM}
              maxNativeZoom={12}
              attribution="Hansen/UMD/GFW"
            />
          )}

          {/* Protected Areas — only for current viewport bbox at zoom >= 8 */}
          {showProtected && zoomedIn && protectedFc && (
            <GeoJSON
              key={`pa-${protectedFc.features.map((f) => f.id).join(',')}`}
              data={protectedFc}
              style={{ color: '#7c3aed', weight: 1.5, dashArray: '4 3', fillColor: '#a78bfa', fillOpacity: 0.18 }}
              onEachFeature={(f, layer) => layer.bindPopup(paPopup(f.properties))}
            />
          )}

          {/* Uploaded plots */}
          <GeoJSON
            key={features.map((f) => f.properties.ref).join('|')}
            data={collection}
            style={(f) => ({ color: RESULT_COLOURS[f.properties.status] || RESULT_COLOURS.not_checked, weight: 2, fillOpacity: 0.32 })}
            pointToLayer={(f, latlng) => {
              const colour = RESULT_COLOURS[f.properties.status] || RESULT_COLOURS.not_checked;
              const ha = Number(f.properties.area_ha) > 0 ? Number(f.properties.area_ha) : 4;
              return L.featureGroup([
                L.circle(latlng, { radius: Math.sqrt((ha * 10000) / Math.PI), color: colour, weight: 2, fillOpacity: 0.3 }),
                L.circleMarker(latlng, { radius: 4, color: '#ffffff', weight: 1, fillColor: colour, fillOpacity: 1 }),
              ]);
            }}
            onEachFeature={(f, layer) => {
              layer.bindPopup(popup(f.properties));
              // Clicking a plot on the map zooms to it too.
              layer.on('click', () => { try { layer._map?.flyToBounds(plotBounds(f.geometry, f.properties.area_ha), { padding: [60, 60], maxZoom: 17, duration: 0.6 }); } catch { /* ignore */ } });
            }}
          />

          <FitTo collection={collection} focus={focus} mapBox={mapBox} />
          <ResizeWatch expanded={expanded} />
          <ViewportLayers showProtected={showProtected} onZoomChange={setZoom} onProtected={setProtectedFc} />
        </MapContainer>
      </div>

      {/* Compact legend */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
        {Object.entries(LABELS).map(([k, label]) => (
          <span key={k} className="inline-flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: RESULT_COLOURS[k] }} />{label}</span>
        ))}
        {showForest && <span className="inline-flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-emerald-500/60" />Forest 2020</span>}
        {showProtected && <span className="inline-flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm border border-purple-600 bg-purple-400/30" />Protected area</span>}
        <span>A point is drawn with the circle of its area.</span>
      </div>
    </div>
  );
}
