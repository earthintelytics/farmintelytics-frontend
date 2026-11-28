/**
 * The screened plots on a satellite map (report page of a screened file): polygons as drawn, a point with the circle of
 * its area (EUDR points stand for plots up to 4 ha), each coloured by its result; click one for its data.
 */
import { useEffect } from 'react';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export const RESULT_COLOURS = { pass: '#166534', review: '#b45309', fail: '#b91c1c', not_checked: '#6b7280' };
const LABELS = { pass: 'No deforestation found', review: 'Needs review', fail: 'Deforestation found', not_checked: 'Not checked' };
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const FitTo = ({ collection }) => {
  const map = useMap();
  useEffect(() => {
    try {
      const b = L.geoJSON(collection).getBounds();
      if (b.isValid()) map.fitBounds(b, { padding: [30, 30], maxZoom: 17 });
    } catch { /* nothing to fit */ }
  }, [map, collection]);
  return null;
};

export default function ScreeningMap({ rows }) {
  const features = rows.filter((r) => r.geometry).map((r) => ({
    type: 'Feature', geometry: r.geometry, properties: { ref: r.ref, producer: r.producer, country: r.country, area_ha: r.area_ha, status: r.status, reason: r.reason, point: r.geometry.type === 'Point' },
  }));
  if (!features.length) return null;
  const collection = { type: 'FeatureCollection', features };
  const popup = (p) => `<div style="font-size:12px;line-height:1.5"><b>${esc(p.ref)}</b>${p.producer ? `<br/>${esc(p.producer)}` : ''}${p.country ? ` · ${esc(p.country)}` : ''}<br/>${p.area_ha != null ? `${esc(p.area_ha)} ha${p.point ? ' (point)' : ''}<br/>` : ''}<b style="color:${RESULT_COLOURS[p.status] || RESULT_COLOURS.not_checked}">${esc(LABELS[p.status] || LABELS.not_checked)}</b>${p.reason ? `<br/>${esc(p.reason)}` : ''}</div>`;
  return (
    <div className="space-y-2">
      <div className="h-[26rem] w-full rounded-xl overflow-hidden border border-gray-200">
        <MapContainer center={[0, 0]} zoom={2} className="h-full w-full" scrollWheelZoom>
          <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" attribution="Esri" maxZoom={19} />
          <GeoJSON
            key={features.map((f) => f.properties.ref).join('|')}
            data={collection}
            style={(f) => ({ color: RESULT_COLOURS[f.properties.status] || RESULT_COLOURS.not_checked, weight: 2, fillOpacity: 0.3 })}
            pointToLayer={(f, latlng) => {
              const colour = RESULT_COLOURS[f.properties.status] || RESULT_COLOURS.not_checked;
              const ha = Number(f.properties.area_ha) > 0 ? Number(f.properties.area_ha) : 4;
              return L.featureGroup([
                L.circle(latlng, { radius: Math.sqrt((ha * 10000) / Math.PI), color: colour, weight: 2, fillOpacity: 0.3 }),
                L.circleMarker(latlng, { radius: 4, color: '#ffffff', weight: 1, fillColor: colour, fillOpacity: 1 }),
              ]);
            }}
            onEachFeature={(f, layer) => layer.bindPopup(popup(f.properties))}
          />
          <FitTo collection={collection} />
        </MapContainer>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600">
        {Object.entries(LABELS).map(([k, label]) => (
          <span key={k} className="inline-flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: RESULT_COLOURS[k] }} />{label}</span>
        ))}
        <span>A point is drawn with the circle of its area.</span>
      </div>
    </div>
  );
}
