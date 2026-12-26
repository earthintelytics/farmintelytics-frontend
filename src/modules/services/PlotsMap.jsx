/**
 * The map view of an upload's plots (owner, 15 Dec 2026: "a Map beside CSV, JSON and TRACES, a popup screen of a map
 * loading and showing them"): a group's plots, one plot, or the whole upload, on the satellite picture, outlined in
 * white like a printed map (never filled red or green), with the forest of 2020, tree cover lost since 2021, land use
 * and protected areas as layers, a legend, and each plot's data beside the map. The plots with errors (they failed the
 * basic topological check at upload) show too, where the file put them, dashed, with their error (owner, 18 Dec 2026).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MapContainer, TileLayer, WMSTileLayer, GeoJSON, useMap } from 'react-leaflet';
import { CalendarClock, ChevronLeft, Pause, Play, X } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { serviceCall } from '../../services/serviceClient';
import { API_BASE } from '../../services/apiBase';
import { PageLoader } from '../../components/page/PageKit';
import { satWord } from './eudrWords';

const DEFO = { pass: ['No deforestation', 'text-[var(--brand-primary-dark)]'], review: ['Needs review', 'text-amber-800'], fail: ['Deforestation found', 'text-red-700'],
  waiting: ['Not checked yet', 'text-gray-500'], not_checked: ['Not checked yet', 'text-gray-500'], not_requested: ['Not chosen', 'text-gray-500'], failed: ['Check failed', 'text-gray-500'],
  skipped: ['Plot error', 'text-red-700'] };
const SKIP = '#E53935';
// Each layer, and the check's dataset it stands for (its version is shown from the run, owner 26 Dec 2026).
const LAYERS = [
  ['forest', 'Forest on 31 Dec 2020', '#1B5E20', 'JRC Global Forest Cover 2020', 'Forest baseline'],
  ['loss', 'Tree cover lost since 2021', '#D32F2F', 'Hansen/UMD, Global Forest Watch', 'Tree-cover loss'],
  ['land', 'Land use', null, 'ESA WorldCover 2021, picture only (the figures use the Esri 10 m map)', ''],
  ['protected', 'Protected areas', '#7C3AED', 'WDPA', 'Protected areas'],
];
// The forest of 2020 drawn from our copy of JRC GFC2020 V4, the version the checks read (JRC's map server is down and
// served version 2): monitoring/router/forest_tiles.py.
const FOREST_TILES = `${API_BASE}/public/forest-2020/{z}/{x}/{y}.png`;
const LAND = [['Trees', '#006400'], ['Shrubland', '#FFBB22'], ['Grassland', '#FFFF4C'], ['Cropland', '#F096FF'], ['Built-up', '#FA0000'],
  ['Bare or sparse', '#B4B4B4'], ['Water', '#0064C8'], ['Wetland', '#0096A0']];
const SUN = '#F2B233';
// The satellite picture has real tiles to this zoom over most of the country; past it the tiles are blank, so the map stops here.
const MAX_ZOOM = 17;
const num = (v, d = 0) => (v == null || v === '' ? '' : Number(v).toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: d }));

/** ", V4" after a layer's source: the version the check used, from the run (nothing when the run does not say). */
const versionOf = (fc, layer) => {
  const v = layer && (fc?.run?.datasets || []).find((d) => d.layer === layer)?.version;
  return v ? ` · ${v}` : '';
};

/** The plot's bounds: its outline, or for a point the circle of its area (4 ha when none is given). */
function plotBounds(f) {
  if (f.geometry?.type === 'Point') {
    const [lng, lat] = f.geometry.coordinates;
    const ha = Number(f.properties.area_ha) > 0 ? Number(f.properties.area_ha) : 4;
    return L.latLng(lat, lng).toBounds(2 * Math.sqrt((ha * 10000) / Math.PI));
  }
  return L.geoJSON(f).getBounds();
}

function Fit({ fc, pick }) {
  const map = useMap();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !fc.features.length) return;
    done.current = true;
    const b = L.geoJSON(fc).getBounds();
    if (b.isValid()) map.fitBounds(b, { padding: [40, 40], maxZoom: 16 });
  }, [fc, map]);
  useEffect(() => {
    if (!pick) return;
    const b = plotBounds(pick);
    if (b.isValid()) map.flyToBounds(b, { padding: [80, 80], maxZoom: 17, duration: 0.6 });
  }, [pick, map]);
  return null;
}

// The satellite picture year by year (owner, 18 Dec 2026: "a time series of yearly clear images, to slide through and
// see the natural view and false positives"): Esri World Imagery Wayback, the archived versions of the same picture the
// map shows, the last version of each year since 2014. A version shows the newest picture Esri had of each place then,
// so the date the picture was taken is read for the middle of the view and said under the timeline.
const WAYBACK_CONFIG = 'https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json';
const WAYBACK_TILE = (release) => `https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/${release}/{z}/{y}/{x}`;
const fmtDate = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

function useWaybackYears() {
  const [years, setYears] = useState([]);
  useEffect(() => {
    let live = true;
    fetch(WAYBACK_CONFIG).then((r) => r.json()).then((cfg) => {
      const last = {};
      Object.entries(cfg).forEach(([release, v]) => {
        const d = /(\d{4})-(\d{2})-(\d{2})/.exec(v.itemTitle || '');
        if (!d) return;
        const year = Number(d[1]);
        if (!last[year] || d[0] > last[year].date) last[year] = { year, release, date: d[0], meta: v.metadataLayerUrl };
      });
      if (live) setYears(Object.values(last).sort((a, b) => a.year - b.year));
    }).catch(() => {});
    return () => { live = false; };
  }, []);
  return years;
}

/** When the picture in the middle of the view was taken, in the chosen version (its metadata, finest layer first). */
function PictureDate({ version, onDate }) {
  const map = useMap();
  useEffect(() => {
    if (!version?.meta) { onDate(''); return undefined; }
    let t;
    let live = true;
    const read = async () => {
      const c = map.getCenter();
      for (const layer of [3, 4, 5, 6, 7, 8]) {
        try {
          const r = await fetch(`${version.meta}/${layer}/query?geometry=${c.lng},${c.lat}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=SRC_DATE2,SRC_RES,NICE_DESC&returnGeometry=false&f=json`).then((x) => x.json());
          const a = r.features?.[0]?.attributes;
          if (a?.SRC_DATE2) {
            if (live) onDate(`Picture here taken on ${fmtDate(a.SRC_DATE2)}${a.SRC_RES ? `, ${a.SRC_RES < 1 ? `${Math.round(a.SRC_RES * 100)} cm` : `${a.SRC_RES} m`} detail` : ''}${a.NICE_DESC ? ` (${a.NICE_DESC})` : ''}.`);
            return;
          }
        } catch { /* the date is a help, not needed */ }
      }
      if (live) onDate('');
    };
    const later = () => { clearTimeout(t); t = setTimeout(read, 400); };
    later();
    map.on('moveend', later);
    return () => { live = false; clearTimeout(t); map.off('moveend', later); };
  }, [version, map, onDate]);
  return null;
}

/** The frame of a plot in pictures (Web Mercator tiles): the zoom that fits it, and where its outline falls. */
const SW = 300;
const SH = 200;
const toPx = (lon, lat, z) => {
  const n = 256 * 2 ** z;
  const r = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n];
};
function frameOf(geometry, areaHa) {
  if (!geometry?.coordinates) return null;
  const pts = [];
  const walk = (c) => { if (typeof c?.[0] === 'number') pts.push(c); else (c || []).forEach(walk); };
  walk(geometry.coordinates);
  if (!pts.length) return null;
  const isPoint = geometry.type === 'Point' || geometry.type === 'MultiPoint';
  let z = MAX_ZOOM;
  for (; z > 3; z -= 1) {
    const xy = pts.map(([lo, la]) => toPx(lo, la, z));
    const w = Math.max(...xy.map((p) => p[0])) - Math.min(...xy.map((p) => p[0]));
    const h = Math.max(...xy.map((p) => p[1])) - Math.min(...xy.map((p) => p[1]));
    if (w <= SW * 0.7 && h <= SH * 0.7) break;
  }
  const xy = pts.map(([lo, la]) => toPx(lo, la, z));
  const cx = (Math.max(...xy.map((p) => p[0])) + Math.min(...xy.map((p) => p[0]))) / 2;
  const cy = (Math.max(...xy.map((p) => p[1])) + Math.min(...xy.map((p) => p[1]))) / 2;
  const left = cx - SW / 2;
  const top = cy - SH / 2;
  const tiles = [];
  for (let tx = Math.floor(left / 256); tx <= Math.floor((left + SW) / 256); tx += 1) {
    for (let ty = Math.floor(top / 256); ty <= Math.floor((top + SH) / 256); ty += 1) tiles.push([tx, ty, tx * 256 - left, ty * 256 - top]);
  }
  const rings = [];
  const ringsOf = (c, depth) => { if (depth === 0) rings.push(c); else c.forEach((x) => ringsOf(x, depth - 1)); };
  if (geometry.type === 'Polygon') ringsOf(geometry.coordinates, 1);
  if (geometry.type === 'MultiPolygon') ringsOf(geometry.coordinates, 2);
  const paths = rings.map((ring) => `M${ring.map(([lo, la]) => { const [x, y] = toPx(lo, la, z); return `${(x - left).toFixed(1)},${(y - top).toFixed(1)}`; }).join('L')}Z`);
  let circle = null;
  if (isPoint) {
    const [lo, la] = pts[0];
    const metres = Math.sqrt(((Number(areaHa) > 0 ? Number(areaHa) : 4) * 10000) / Math.PI);
    const mpp = (156543.03392 * Math.cos((la * Math.PI) / 180)) / 2 ** z;
    const [x, y] = toPx(lo, la, z);
    circle = [x - left, y - top, metres / mpp];
  }
  return { z, tiles, paths, circle };
}

/** The plot's satellite picture year by year, side by side (owner, 18 Dec 2026: "see the satellite image timeline"),
 *  to see how the land looked each year and rule out a false positive. Each picture is the newest Esri had of the place
 *  at the end of that year, so two years can show the same picture. */
export function YearStrip({ geometry, areaHa }) {
  const years = useWaybackYears();
  const f = useMemo(() => frameOf(geometry, areaHa), [geometry, areaHa]);
  if (!f) return null;
  const frames = [...years.map((y) => ({ key: y.year, label: String(y.year), sub: `Version of ${fmtDate(y.date)}`, url: WAYBACK_TILE(y.release) })),
    { key: 'today', label: 'Today', sub: 'The current picture', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' }];
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">The plot year by year</p>
        <p className="text-xs text-gray-500">Esri World Imagery Wayback · scroll sideways</p>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {frames.map((fr) => (
          <figure key={fr.key} className="shrink-0">
            <div className="relative overflow-hidden rounded-md bg-gray-200" style={{ width: SW, height: SH }}>
              {f.tiles.map(([tx, ty, x, y]) => (
                <img key={`${tx}-${ty}`} alt="" loading="lazy" draggable={false} className="absolute max-w-none" style={{ left: x, top: y, width: 256, height: 256 }}
                  src={fr.url.replace('{z}', f.z).replace('{y}', ty).replace('{x}', tx)} />
              ))}
              <svg className="absolute inset-0" width={SW} height={SH} aria-hidden="true">
                {f.paths.map((d, k) => <path key={k} d={d} fill="none" stroke="#FFFFFF" strokeWidth="2.5" />)}
                {f.circle && <circle cx={f.circle[0]} cy={f.circle[1]} r={f.circle[2]} fill="none" stroke="#FFFFFF" strokeWidth="2.5" />}
              </svg>
            </div>
            <figcaption className="mt-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="font-display font-semibold tabular-nums text-gray-900">{fr.label}</span>
              <span className="text-xs text-gray-500">{fr.sub}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="text-xs text-gray-500">Each picture is the newest Esri had of this place at the end of that year, so two years can show the same picture.</p>
    </div>
  );
}

function Protected({ on }) {
  const map = useMap();
  const [fc, setFc] = useState(null);
  useEffect(() => {
    if (!on) return undefined;
    let t;
    const load = () => {
      clearTimeout(t);
      if (map.getZoom() < 8) { setFc(null); return; }
      const b = map.getBounds();
      const bbox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map((n) => n.toFixed(4)).join(',');
      t = setTimeout(() => serviceCall(`/eudr/screen/protected-areas?bbox=${bbox}`, { quiet: true }).then((r) => setFc(r?.features?.length ? r : null)).catch(() => setFc(null)), 250);
    };
    load();
    map.on('moveend', load);
    return () => { clearTimeout(t); map.off('moveend', load); };
  }, [on, map]);
  if (!on || !fc) return null;
  return <GeoJSON key={fc.features.map((f) => f.id).join(',')} data={fc} style={{ color: '#7C3AED', weight: 1.5, dashArray: '5 4', fill: false }}
    onEachFeature={(f, layer) => layer.bindTooltip(String(f.properties?.name || 'Protected area'), { sticky: true })} />;
}

function Facts({ p }) {
  const [word, tone] = p.skipped ? [p.error || 'Plot error', 'text-red-700'] : DEFO[p.deforestation] ? satWord(p.deforestation, p.reason) : [p.deforestation || 'Not checked yet', 'text-gray-500'];
  const rows = [
    ['Farmer', p.farmer],
    ['Area', p.area_ha != null ? `${num(p.area_ha, 2)} ha` : ''],
    ['Forest on 31 Dec 2020', p.forest_2020_pct != null ? `${num(p.forest_2020_pct)}% of the plot` : 'Not measured'],
    // Every tree lost (the red on the map) and, of it, what was forest in 2020 (owner, 26 Dec 2026: T08 showed 0.01 ha while
    // most of the plot was red). Results made before then have only the forest part.
    ['Tree cover lost since 2021', p.loss_after_cutoff_ha == null ? 'Not measured'
      : p.tree_cover_lost_ha != null && p.tree_cover_lost_ha - p.loss_after_cutoff_ha >= 0.01
        ? `${num(p.tree_cover_lost_ha, 2)} ha in all, ${num(p.loss_after_cutoff_ha, 2)} ha on 2020 forest`
        : `${num(p.loss_after_cutoff_ha, 2)} ha${p.loss_year ? ` (${p.loss_year})` : ''}`],
    ['Second EU forest map', p.tmf ? `${num(p.tmf.forest_2020_ha, 2)} ha forest in 2020, ${num(p.tmf.cleared_ha, 2)} ha cleared` : ''],
    ['Land use 2020, now', [p.land_2020, p.land_now].filter(Boolean).join(', ')],
    ['Natural land turned to farm', p.converted_natural_ha != null ? `${num(p.converted_natural_ha, 2)} ha` : ''],
    // which protected areas, by name and kind (a client asks "which reserve?")
    ['In a protected area', p.protected_overlap ? ([...new Map((p.protected_areas || []).map((a) => [`${a.name}${a.designation ? ` (${a.designation})` : ''}`, 1])).keys()].join(', ') || 'Yes') : 'No'],
    ['Built up', p.built_up_pct != null ? `${num(p.built_up_pct)}% of the plot` : ''],
    ['Confidence of the result', p.confidence ? `${p.confidence.score} of 100, ${p.confidence.level}` : ''],
  ].filter(([k, v]) => v && !(p.skipped && k !== 'Farmer' && k !== 'Area'));
  return (
    <div className="space-y-3">
      <div>
        <p className={`text-sm font-semibold ${tone}`}>{word}</p>
        {p.reason && <p className="text-sm text-gray-600">{p.reason}</p>}
      </div>
      <dl className="divide-y divide-gray-100 text-sm">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-1.5"><dt className="text-gray-500">{k}</dt><dd className="text-right text-gray-900">{v}</dd></div>)}
      </dl>
      {!p.skipped && p.tree_cover_lost_ha != null && p.loss_after_cutoff_ha != null && p.tree_cover_lost_ha - p.loss_after_cutoff_ha >= 0.1 && (
        <p className="text-sm text-gray-600">
          The red on the map is every tree lost since 2021. {num(p.tree_cover_lost_ha - p.loss_after_cutoff_ha, 2)} ha of it was not forest on the EU&apos;s
          2020 map, for example a plantation cleared and replanted, which is not deforestation under the EUDR.
          {p.tmf?.cleared_ha >= 0.1 ? ` The EU's second forest map does count ${num(p.tmf.cleared_ha, 2)} ha of forest cleared: the plot needs a check on the ground.` : ''}
        </p>
      )}
      <div className="rounded-md bg-gray-50 px-3 py-2 text-sm">
        <p className={`font-semibold ${p.ready ? 'text-[var(--brand-primary-dark)]' : 'text-amber-800'}`}>{p.ready ? 'Ready' : p.skipped ? `${p.error || 'Error'}. Not checked by satellite.` : `Stopped at ${p.stopped_at || 'a check'}`}</p>
        {!p.ready && p.why && <p className="text-gray-600">{p.why}</p>}
      </div>
      {p.confidence?.lowered_by?.length > 0 && (
        <div className="text-xs text-gray-600">
          <p className="font-semibold text-gray-700">What lowers the confidence</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">{p.confidence.lowered_by.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

/** path: the map endpoint with its query (a group, a plot or the whole upload); title: what is shown. */
export default function PlotsMap({ path, title, onClose }) {
  const [fc, setFc] = useState(null);
  const [err, setErr] = useState('');
  const [on, setOn] = useState({ forest: true, loss: true, land: false, protected: true, skipped: true });
  const [pick, setPick] = useState(null);
  const [q, setQ] = useState('');
  // Folded on a phone, where the legend would cover most of the map (owner, 18 Dec 2026: mobile friendly).
  const [legend, setLegend] = useState(() => typeof window === 'undefined' || window.innerWidth >= 640);
  const years = useWaybackYears();
  const [year, setYear] = useState(null);           // null: today's picture
  const [showYears, setShowYears] = useState(false);
  const [speed, setSpeed] = useState(5);            // seconds a year while playing (owner, 18 Dec 2026: 5, 10 or 20)
  const [playing, setPlaying] = useState(false);
  const [taken, setTaken] = useState('');
  const version = years.find((y) => y.year === year) || null;
  useEffect(() => {
    if (!playing || !years.length) return undefined;
    const t = setInterval(() => setYear((y) => {
      const i = years.findIndex((v) => v.year === y);
      return i < 0 || i === years.length - 1 ? years[0].year : years[i + 1].year;
    }), speed * 1000);
    return () => clearInterval(t);
  }, [playing, years, speed]);
  useEffect(() => { serviceCall(path, { quiet: true }).then(setFc).catch((e) => setErr(e.message)); }, [path]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (fc?.features || []).filter((f) => (on.skipped || !f.properties.skipped) && (!needle || `${f.properties.ref} ${f.properties.farmer}`.toLowerCase().includes(needle)));
  }, [fc, q, on.skipped]);
  // What is drawn: the skipped plots only when their layer is on (the plots are told apart by their number: a skipped one has no index).
  const drawn = useMemo(() => (fc ? { ...fc, features: fc.features.filter((f) => on.skipped || !f.properties.skipped) } : fc), [fc, on.skipped]);
  const style = (f) => {
    const me = pick && pick.properties.n === f.properties.n;
    if (f.properties.skipped) return { color: me ? SUN : SKIP, weight: me ? 3.5 : 2.5, dashArray: '6 5', fillColor: SKIP, fillOpacity: me ? 0.12 : 0.05 };
    return { color: me ? SUN : '#FFFFFF', weight: me ? 3.5 : 2, fillColor: '#FFFFFF', fillOpacity: me ? 0.12 : 0.04 };
  };
  const one = fc?.features?.length === 1;
  const shown = pick || (one ? fc.features[0] : null);

  return createPortal(
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/40 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="flex h-[92vh] w-full max-w-7xl flex-col overflow-hidden rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 px-5 py-3">
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold text-gray-900">{title}</p>
            {fc && <p className="text-sm text-gray-500">{num(fc.total)} plot{fc.total === 1 ? '' : 's'} · {num(fc.area_ha, 1)} ha{fc.skipped ? ` · ${num(fc.skipped)} with errors${fc.skipped_shown < fc.skipped ? ` (${num(fc.skipped - fc.skipped_shown)} with no position to draw)` : ''}` : ''}{fc.shown < fc.total - (fc.skipped || 0) + (fc.skipped_shown || 0) ? ` · the first ${num(fc.shown)} on the map` : ''}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-2 text-gray-600 hover:bg-gray-100"><X size={18} /></button>
        </div>
        {err ? <p className="p-6 text-sm text-red-700">{err}</p> : !fc ? <div className="flex flex-1 items-center justify-center"><PageLoader label="Loading the map…" /></div> : !fc.features.length ? (
          <p className="p-6 text-sm text-gray-600">No plot with a location to show.</p>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            <div className="relative min-h-[50vh] flex-1">
              <MapContainer center={[7, 6]} zoom={6} maxZoom={MAX_ZOOM} className="h-full w-full" scrollWheelZoom preferCanvas>
                {version
                  ? <TileLayer key={version.release} url={WAYBACK_TILE(version.release)} attribution={`Esri World Imagery Wayback, ${version.date}`} maxZoom={MAX_ZOOM} maxNativeZoom={MAX_ZOOM} />
                  : <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" attribution="Esri, Maxar, Earthstar Geographics" maxZoom={MAX_ZOOM} maxNativeZoom={MAX_ZOOM} />}
                <PictureDate version={version} onDate={setTaken} />
                {on.land && <WMSTileLayer url="https://services.terrascope.be/wms/v2" layers="WORLDCOVER_2021_MAP" format="image/png" transparent opacity={0.55} attribution="ESA WorldCover" />}
                {on.forest && <TileLayer url={FOREST_TILES} opacity={0.6} minZoom={8} maxNativeZoom={17} attribution="JRC GFC2020 V4" />}
                {on.loss && <TileLayer url="https://tiles.globalforestwatch.org/umd_tree_cover_loss/latest/dynamic/{z}/{x}/{y}.png?start_year=2021&tree_cover_density_threshold=30" opacity={0.85} minZoom={8} maxNativeZoom={12} attribution="Hansen/UMD/GFW" />}
                <Protected on={on.protected} />
                <GeoJSON key={`${drawn.features.length}-${pick?.properties.n ?? ''}`} data={drawn} style={style}
                  pointToLayer={(f, latlng) => L.circle(latlng, { radius: Math.sqrt(((Number(f.properties.area_ha) > 0 ? Number(f.properties.area_ha) : 4) * 10000) / Math.PI) })}
                  onEachFeature={(f, layer) => {
                    layer.bindTooltip(String(f.properties.ref || ''), { sticky: true });
                    layer.on('click', () => setPick(f));
                  }} />
                <Fit fc={drawn} pick={pick} />
              </MapContainer>
              {/* The timeline opens from a button and closes again (owner, 18 Dec 2026: not always on screen). */}
              {years.length > 0 && (
                <button type="button" onClick={() => { if (showYears) { setPlaying(false); setYear(null); } setShowYears(!showYears); }} aria-expanded={showYears}
                  title={showYears ? 'Close the timeline' : 'The satellite picture year by year'} aria-label={showYears ? 'Close the timeline' : 'Timeline'}
                  className={`absolute right-3 top-3 z-[400] flex h-10 w-10 items-center justify-center rounded-md shadow-md ${showYears ? 'bg-green-800 text-white' : 'bg-white/95 text-gray-800 hover:bg-white'}`}>
                  <CalendarClock size={19} aria-hidden="true" />
                </button>
              )}
              {years.length > 0 && showYears && (
                <div className="absolute left-2 right-14 top-3 z-[400] rounded-2xl bg-white/95 px-3 py-2 sm:left-1/2 sm:right-auto sm:w-[min(44rem,calc(100%-8rem))] sm:-translate-x-1/2 sm:px-4 sm:py-3 text-sm shadow-md">
                  {/* A slider from the first year to today (owner, 18 Dec 2026: a better timeline, no scrollbar). */}
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => { if (!playing && year === null) setYear(years[0].year); setPlaying(!playing); }}
                      aria-label={playing ? 'Pause the years' : 'Play the years'} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-green-800 text-white hover:bg-green-900">
                      {playing ? <Pause size={16} /> : <Play size={16} />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <input type="range" min={0} max={years.length} step={1} value={year === null ? years.length : Math.max(0, years.findIndex((y) => y.year === year))}
                        onChange={(e) => { setPlaying(false); const k = Number(e.target.value); setYear(k >= years.length ? null : years[k].year); }}
                        className="w-full accent-green-800" aria-label="Year of the satellite picture" />
                      <div className="flex justify-between text-[11px] tabular-nums text-gray-500">
                        {years.filter((_, k) => k % Math.max(1, Math.ceil(years.length / 6)) === 0).map((y) => <span key={y.year}>{y.year}</span>)}
                        <span>Today</span>
                      </div>
                    </div>
                    <span className="w-12 shrink-0 text-right font-display text-lg font-semibold tabular-nums text-gray-900 sm:w-16 sm:text-2xl">{year ?? 'Today'}</span>
                    <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Seconds a year while playing" title="Seconds a year while playing"
                      className="shrink-0 rounded-md border border-gray-300 bg-white px-2 py-1 text-xs">
                      {[5, 10, 20].map((n) => <option key={n} value={n}>{n} s a year</option>)}
                    </select>
                  </div>
                  <p className="mt-1 px-1 text-xs text-gray-600">
                    {version ? `The picture as Esri published it at the end of ${version.year} (version of ${fmtDate(version.date)}). ` : 'Today\'s satellite picture. Choose a year, or press play, to see the plots year by year. '}
                    {version && (taken || 'Reading when this picture was taken…')}
                  </p>
                </div>
              )}
              {/* The legend (owner, 18 Dec 2026): larger, in the lower-left corner, the plots' key first, then each layer
                  with its colour and source; it can be folded away to see the whole map. */}
              <div className="absolute bottom-6 left-3 z-[400] w-80 max-w-[calc(100%-1.5rem)] rounded-lg bg-white/95 text-sm shadow-md">
                <button type="button" onClick={() => setLegend(!legend)} aria-expanded={legend}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-left font-semibold text-gray-900">
                  Legend <span className="text-xs font-semibold text-green-800">{legend ? 'Hide' : 'Show'}</span>
                </button>
                {legend && (
                  <div className="max-h-[55vh] space-y-3 overflow-y-auto border-t border-gray-100 px-4 pb-4 pt-3">
                    <div>
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">Plots</p>
                      <p className="flex items-center gap-2.5 py-0.5 text-gray-800"><span className="inline-block h-4 w-4 shrink-0 border-2 border-white bg-gray-700" aria-hidden="true" />A checked plot</p>
                      <p className="flex items-center gap-2.5 py-0.5 text-gray-800"><span className="inline-block h-4 w-4 shrink-0 border-2" style={{ borderColor: SUN }} aria-hidden="true" />The plot you chose</p>
                      {fc.skipped_shown > 0 && (
                        <label className="flex cursor-pointer items-center gap-2.5 py-0.5 text-gray-800">
                          <input type="checkbox" className="h-4 w-4 accent-green-700" checked={on.skipped} onChange={() => { setOn({ ...on, skipped: !on.skipped }); if (pick?.properties.skipped) setPick(null); }} />
                          <span className="inline-block h-4 w-4 shrink-0" style={{ border: `2px dashed ${SKIP}` }} aria-hidden="true" />
                          Plots with errors ({num(fc.skipped_shown)})
                        </label>
                      )}
                    </div>
                    <div>
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">Layers</p>
                      {LAYERS.map(([k, label, colour, source, layer]) => (
                        <label key={k} className="flex cursor-pointer items-start gap-2.5 py-1 text-gray-800">
                          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-green-700" checked={on[k]} onChange={() => setOn({ ...on, [k]: !on[k] })} />
                          <span className="mt-0.5 inline-block h-4 w-4 shrink-0" style={k === 'protected' ? { border: `2px dashed ${colour}` } : colour ? { background: colour } : { background: 'linear-gradient(135deg, #006400 0 33%, #F096FF 33% 66%, #FFBB22 66%)' }} aria-hidden="true" />
                          <span className="min-w-0"><span className="block">{label}</span><span className="block text-xs text-gray-500">{source}{versionOf(fc, layer)}</span></span>
                        </label>
                      ))}
                      {on.land && (
                        <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 pl-7 text-xs text-gray-700">
                          {LAND.map(([n, c]) => <span key={n} className="inline-flex items-center gap-1.5"><span className="inline-block h-3 w-3" style={{ background: c }} />{n}</span>)}
                        </div>
                      )}
                    </div>
                    {(on.forest || on.loss || on.protected) && <p className="text-xs text-gray-500">The forest, loss and protected-area layers appear when you zoom in.</p>}
                    {fc.run?.satellite_check && <p className="text-xs text-gray-500">Satellite check: {fc.run.satellite_check}. Every layer&apos;s source and version is in the JSON and the workbook.</p>}
                  </div>
                )}
              </div>
            </div>
            <aside className="flex max-h-[40vh] w-full shrink-0 flex-col border-t border-gray-200 lg:max-h-none lg:w-96 lg:border-l lg:border-t-0">
              {shown ? (
                <div className="min-h-0 flex-1 overflow-y-auto p-5">
                  {!one && <button type="button" onClick={() => setPick(null)} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-green-800 hover:underline"><ChevronLeft size={15} />All plots</button>}
                  <p className="font-display text-lg font-semibold text-gray-900">{shown.properties.ref}</p>
                  <div className="mt-3"><Facts p={shown.properties} /></div>
                </div>
              ) : (
                <>
                  {fc.features.length > 8 && (
                    <div className="border-b border-gray-100 p-3"><input className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="Find a plot or farmer" value={q} onChange={(e) => setQ(e.target.value)} /></div>
                  )}
                  <ul className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto">
                    {list.slice(0, 500).map((f) => {
                      const p = f.properties;
                      const [word, tone] = p.skipped ? [p.error || 'Plot error', 'text-red-700'] : DEFO[p.deforestation] ? satWord(p.deforestation, p.reason) : [p.deforestation, 'text-gray-500'];
                      return (
                        <li key={p.n}>
                          <button type="button" onClick={() => setPick(f)} className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-gray-50">
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-gray-900">{p.ref}</span>
                              <span className="block truncate text-xs text-gray-500">{[p.farmer, p.area_ha != null ? `${num(p.area_ha, 2)} ha` : ''].filter(Boolean).join(' · ')}</span>
                            </span>
                            <span className={`shrink-0 text-xs font-semibold ${tone}`}>{word}</span>
                          </button>
                        </li>
                      );
                    })}
                    {list.length > 500 && <li className="px-4 py-3 text-xs text-gray-500">And {num(list.length - 500)} more: search to find one.</li>}
                  </ul>
                </>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
