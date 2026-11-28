/**
 * Restoration monitoring: the vegetation chart beside the map. For the chosen area (registered sites, or the state,
 * LGA or ward in the filters, or the whole frontline) it reads the same 16-day NASA vegetation pictures the map
 * draws, at points spread over the area, turns each point's colour back into NDVI with the picture's own legend, and
 * averages them: one line for the chosen year, one for the year compared with. Play, the date slider and a click on
 * the chart move the date shared with the map. An estimate from map colours, said so on the card.
 */
import { useEffect, useMemo, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import LEGENDS from './legends.json';
import { ndviPeriods, tileUrl } from './layers';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const STOPS = LEGENDS.ndvi.stops.map((s) => ({ rgb: hex(s.color), v: Number(s.label) }));

/** A picture colour → NDVI by the legend; null when the colour is not on the scale (no data, water, cloud). */
function toNdvi(r, g, b) {
  let best = null;
  for (let i = 0; i + 1 < STOPS.length; i++) {
    const a = STOPS[i].rgb, z = STOPS[i + 1].rgb;
    const ab = [z[0] - a[0], z[1] - a[1], z[2] - a[2]];
    const len = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((r - a[0]) * ab[0] + (g - a[1]) * ab[1] + (b - a[2]) * ab[2]) / len));
    const d = (r - a[0] - ab[0] * t) ** 2 + (g - a[1] - ab[1] * t) ** 2 + (b - a[2] - ab[2] * t) ** 2;
    if (!best || d < best.d) best = { d, v: STOPS[i].v + t * (STOPS[i + 1].v - STOPS[i].v) };
  }
  return best && best.d < 2500 ? best.v : null;
}

const inRing = (x, y, ring) => {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const polygonsOf = (g) => (g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : []);

/** About `want` points evenly spread inside the features (their polygons). */
function samplePoints(features, want = 48) {
  const polys = features.flatMap((f) => polygonsOf(f.geometry));
  if (!polys.length) return features.map((f) => f.geometry?.coordinates).filter((c) => typeof c?.[0] === 'number');
  const all = polys.flatMap((p) => p[0]);
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let pts = [];
  for (let n = Math.ceil(Math.sqrt(want)); n <= 40 && pts.length < want * 0.7; n += 2) {
    pts = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = x0 + ((i + 0.5) / n) * (x1 - x0), y = y0 + ((j + 0.5) / n) * (y1 - y0);
      if (polys.some((p) => inRing(x, y, p[0]))) pts.push([x, y]);
    }
  }
  return pts.length ? pts.slice(0, want * 2) : [[(x0 + x1) / 2, (y0 + y1) / 2]];
}

const tiles = new Map();   // url → Promise of the tile's pixels (kept while the page is open)
const loadTile = (url) => {
  if (!tiles.has(url)) {
    tiles.set(url, new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = 256; c.height = 256;
          const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
          resolve(g.getImageData(0, 0, 256, 256).data);
        } catch { resolve(null); }
      };
      img.onerror = () => { tiles.delete(url); resolve(null); };
      img.src = url;
    }));
  }
  return tiles.get(url);
};

/** Mean NDVI of the points on one 16-day picture; null when too few points can be read. */
async function meanNdvi(points, period, zoom) {
  const n = 2 ** zoom;
  const values = await Promise.all(points.map(async ([lon, lat]) => {
    const x = ((lon + 180) / 360) * n;
    const rad = (lat * Math.PI) / 180;
    const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
    const data = await loadTile(tileUrl('ndvi', period).replace('{z}', zoom).replace('{x}', Math.floor(x)).replace('{y}', Math.floor(y)));
    if (!data) return null;
    const i = (Math.floor((y % 1) * 256) * 256 + Math.floor((x % 1) * 256)) * 4;
    return data[i + 3] < 20 ? null : toNdvi(data[i], data[i + 1], data[i + 2]);
  }));
  const ok = values.filter((v) => v != null);
  return ok.length >= Math.max(1, points.length * 0.3) ? ok.reduce((s, v) => s + v, 0) / ok.length : null;
}

const W = 640, H = 300, L = 44, R = 12, T = 14, B = 30;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const long = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export default function RestorationChart({ areaName, focus, states, sites = [], date, onDate }) {
  const year = Number(date.slice(0, 4));
  const thisYear = new Date().getUTCFullYear();
  const [against, setAgainst] = useState(null);
  const other = against && against !== year ? against : year - 1;
  const [useSites, setUseSites] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [series, setSeries] = useState({});            // "key|date" → mean NDVI or null

  const siteMode = useSites && sites.length > 0;
  const points = useMemo(() => {
    if (siteMode) {
      return sites.flatMap((s) => samplePoints([s], 9)).slice(0, 120);
    }
    const features = focus ? [focus] : states?.features || [];
    return features.length ? samplePoints(features, 48) : [];
  }, [siteMode, sites, focus, states]);
  const zoom = siteMode || (focus && points.length && Math.abs(points[0][0] - points[points.length - 1][0]) < 0.6) ? 9 : 6;
  const key = `${siteMode ? 'sites' : areaName}|${points.length}`;

  const periods = useMemo(() => ndviPeriods(year), [year]);
  const otherPeriods = useMemo(() => ndviPeriods(other), [other]);

  // Read the pictures a few at a time; each value appears on the chart as it arrives.
  useEffect(() => {
    if (!points.length) return undefined;
    let stop = false;
    const todo = [...periods, ...otherPeriods].filter((d) => series[`${key}|${d}`] === undefined);
    (async () => {
      for (let i = 0; i < todo.length && !stop; i += 4) {
        const part = todo.slice(i, i + 4);
        const got = await Promise.all(part.map((d) => meanNdvi(points, d, zoom)));
        if (!stop) setSeries((s) => ({ ...s, ...Object.fromEntries(part.map((d, k) => [`${key}|${d}`, got[k]])) }));
      }
    })();
    return () => { stop = true; };
  }, [key, periods, otherPeriods, zoom]); // eslint-disable-line react-hooks/exhaustive-deps

  const at = periods.includes(date) ? periods.indexOf(date) : periods.length - 1;
  useEffect(() => {
    if (!playing || !periods.length) return undefined;
    const t = setTimeout(() => onDate(periods[(at + 1) % periods.length]), 900);
    return () => clearTimeout(t);
  }, [playing, at, periods, onDate]);

  const now = periods.map((d) => series[`${key}|${d}`]);
  const before = otherPeriods.map((d) => series[`${key}|${d}`]);
  const read = [...now, ...before].filter((v) => v != null);
  const lo = read.length ? Math.max(0, Math.floor((Math.min(...read) - 0.05) * 10) / 10) : 0;
  const hi = read.length ? Math.min(1, Math.ceil((Math.max(...read) + 0.05) * 10) / 10) : 1;
  const X = (i) => L + (i / 22) * (W - L - R);
  const Y = (v) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const path = (vals) => vals.reduce((d, v, i) => (v == null ? d : `${d}${vals[i - 1] == null || !d ? 'M' : 'L'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`), '');
  const loading = [...periods, ...otherPeriods].some((d) => series[`${key}|${d}`] === undefined);
  const a = now[at], b = before[at];
  const change = a != null && b != null ? a - b : null;
  const pick = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((((e.clientX - box.left) / box.width) * W - L) / (W - L - R)) * 22);
    onDate(periods[Math.max(0, Math.min(periods.length - 1, i))]);
  };
  const sel = 'px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-sm';
  const years = Array.from({ length: thisYear - 2014 }, (_, i) => thisYear - i);

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-display text-base font-semibold text-gray-900">Vegetation through the year</p>
          <p className="text-xs text-gray-600">{siteMode ? `${sites.length} registered site${sites.length === 1 ? '' : 's'}` : areaName} · NDVI, 16-day pictures</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
          {sites.length > 0 && (
            <select value={siteMode ? 'sites' : 'area'} onChange={(e) => setUseSites(e.target.value === 'sites')} aria-label="What to measure" className={sel}>
              <option value="area">Whole area</option>
              <option value="sites">Registered sites</option>
            </select>
          )}
          <select value={year} onChange={(e) => { const tl = ndviPeriods(Number(e.target.value)); onDate(tl.find((d) => d.slice(5) >= date.slice(5)) || tl[tl.length - 1]); }} aria-label="Year" className={sel}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <span>against</span>
          <select value={other} onChange={(e) => setAgainst(Number(e.target.value))} aria-label="Compare with" className={sel}>
            {years.filter((y) => y !== year).map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm">
        <span className="font-semibold text-gray-900">{long(periods[at] || date)}</span>
        <span className="text-gray-700"><span className="inline-block w-4 h-0.5 align-middle mr-1.5 bg-[#007248]" />{year}: <span className="font-mono">{a != null ? a.toFixed(2) : '—'}</span></span>
        <span className="text-gray-700"><span className="inline-block w-4 border-t-2 border-dashed border-[#8A97A3] align-middle mr-1.5" />{other}: <span className="font-mono">{b != null ? b.toFixed(2) : '—'}</span></span>
        {change != null && <span className={`font-semibold ${change < -0.02 ? 'text-amber-700' : change > 0.02 ? 'text-[#007248]' : 'text-gray-600'}`}>{change > 0.02 ? 'Greener' : change < -0.02 ? 'Browner' : 'About the same'} ({change > 0 ? '+' : ''}{change.toFixed(2)})</span>}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto cursor-pointer select-none" role="img" aria-label={`Vegetation index ${year} against ${other}`} onClick={pick}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const v = lo + f * (hi - lo);
          return (
            <g key={f}>
              <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="#EEF1F3" />
              <text x={L - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#6B7280">{v.toFixed(2)}</text>
            </g>
          );
        })}
        {MONTHS.map((m, i) => <text key={m} x={X((i * 30.4) / 16)} y={H - 10} fontSize="11" fill="#6B7280">{m}</text>)}
        <line x1={X(at)} x2={X(at)} y1={T} y2={H - B} stroke="#DDE6EA" strokeWidth="2" />
        <path d={path(before)} fill="none" stroke="#8A97A3" strokeWidth="2" strokeDasharray="5 4" />
        <path d={path(now)} fill="none" stroke="#007248" strokeWidth="2.5" />
        {now.map((v, i) => v != null && <circle key={periods[i]} cx={X(i)} cy={Y(v)} r={i === at ? 5 : 2.5} fill="#007248"><title>{`${long(periods[i])}: ${v.toFixed(2)}`}</title></circle>)}
        {b != null && <circle cx={X(at)} cy={Y(b)} r="4" fill="#8A97A3" />}
      </svg>

      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#007248] text-white text-sm font-semibold shrink-0">
          {playing ? <Pause size={15} /> : <Play size={15} />}{playing ? 'Pause' : 'Play'}
        </button>
        <input type="range" min="0" max={Math.max(0, periods.length - 1)} value={at} onChange={(e) => { setPlaying(false); onDate(periods[Number(e.target.value)]); }} aria-label="Date" className="w-full accent-[#007248]" />
      </div>
      <p className="text-xs text-gray-500">{loading ? 'Reading the pictures… ' : ''}Estimated from the colours of NASA’s MODIS 16-day vegetation pictures at {points.length} points in the area. Click the chart to move the map to that date.</p>
    </div>
  );
}
