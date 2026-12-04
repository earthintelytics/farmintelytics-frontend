/**
 * The report page of one screened file (EUDR "Screen a file"): opens over the page that listed it, with a Back
 * button. Shows the file's summary and every plot's result, and downloads it as a FarmIntelytics PDF, as the table
 * (CSV) and as the EU information system's GeoJSON. A file still running shows its percentage and time left.
 * Backend: monitoring/router/eudr_screen.py (GET /eudr/screen/{id}, /geojson) and GET /tasks/{id}.
 */
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Download, FileText, Search } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { API_BASE } from '../../services/apiBase';
import { PageHeader, Card, ErrorNote, SecondaryButton, PrimaryButton } from '../../components/page/PageKit';
import { inputCls } from '../../components/page/useLoader';
import ScreeningMap from './ScreeningMap';
import { Assessment, VerdictDownloads } from './EudrLegalityPage';
import LegalityBulkImport from './LegalityBulkImport';
import InfoTip from './InfoTip';

const LEGAL = { pass: ['Pass', 'text-[var(--brand-primary-dark)]'], na: ['Not applicable', 'text-gray-600'], verify: ['To verify', 'text-sky-700'],
  flag: ['Flag', 'text-amber-700'], critical: ['Critical', 'text-red-700'] };

const STATUS = {
  pass: ['No deforestation found', 'text-green-800', [22, 101, 52]],
  review: ['Needs review', 'text-amber-800', [146, 64, 14]],
  fail: ['Deforestation found', 'text-red-700', [185, 28, 28]],
  not_checked: ['Not checked', 'text-gray-600', [75, 85, 99]],
};
const CSV_COLS = ['ref', 'producer', 'country', 'geolocation', 'area_ha', 'status', 'reason', 'forest_2020_ha', 'loss_after_cutoff_ha', 'loss_year', 'protected_overlap',
  'land_2020', 'land_now', 'land_now_year', 'land_by_year', 'converted_natural_ha', 'conversion_note', 'jrc_tmf_forest_2020_ha', 'jrc_tmf_cleared_ha', 'jrc_tmf_degraded_ha',
  'legality_status', 'legality_result', 'verdict'];
/** The land of a plot each year since 2020, as one line: "2020: Savanna, grass or shrub (90%); 2023: Cropland (95%)". */
const landByYear = (r) => (r.land_history || []).map((h) => `${h.year}: ${h.main}${h.shares?.[h.main] != null ? ` (${Math.round(h.shares[h.main])}%)` : ''}`).join('; ');
const csvRow = (r) => ({ ...r, land_by_year: landByYear(r), jrc_tmf_forest_2020_ha: r.tmf?.covered ? r.tmf.forest_2020_ha : (r.tmf ? 'outside the humid tropics' : ''),
  jrc_tmf_cleared_ha: r.tmf?.covered ? r.tmf.cleared_ha : '', jrc_tmf_degraded_ha: r.tmf?.covered ? r.tmf.degraded_ha : '',
  // Legality and the plot's verdict, layer by layer (empty when legality was not chosen for this upload).
  legality_status: r.legality?.status || '', legality_result: r.legality?.result || '', verdict: r.legality?.reason || '' });
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const save = (name, blob) => {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
};
const eta = (s) => (s == null ? '' : s < 10 ? 'a few seconds' : s < 90 ? `${Math.round(s)} seconds` : `${Math.ceil(s / 60)} minutes`);

/** The FarmIntelytics logo as a data URL with its size, for the PDF header. Null when it cannot be loaded. */
const loadLogo = async () => {
  try {
    const blob = await (await fetch('/farmintelytics-logo.png')).blob();
    const data = await new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob); });
    const size = await new Promise((resolve) => { const i = new Image(); i.onload = () => resolve({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => resolve(null); i.src = data; });
    return size ? { data, ...size } : null;
  } catch { return null; }
};

/** Draws the plots onto a clean light canvas (shapes as drawn, points as scaled area circles) with bounding coords. */
const drawExecutiveMap = (doc, results, x0, y0, w, h) => {
  const shapes = [];
  results.forEach((r) => {
    const g = r.geometry;
    if (!g) return;
    if (g.type === 'Point') shapes.push({ r, point: g.coordinates });
    else if (g.type === 'Polygon') shapes.push({ r, ring: g.coordinates[0] });
    else if (g.type === 'MultiPolygon') g.coordinates.forEach((p) => shapes.push({ r, ring: p[0] }));
  });
  // Soft light-grey map canvas (no heavy border)
  doc.setFillColor(246, 248, 247);
  doc.roundedRect(x0, y0, w, h, 3, 3, 'F');
  if (!shapes.length) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(120, 128, 138);
    doc.text('No plot geometries available for map preview.', x0 + w / 2, y0 + h / 2, { align: 'center' });
    return;
  }
  const all = shapes.flatMap((s) => (s.point ? [s.point] : s.ring));
  const lons = all.map((p) => p[0]); const lats = all.map((p) => p[1]);
  const minLon = Math.min(...lons); const maxLon = Math.max(...lons);
  const minLat = Math.min(...lats); const maxLat = Math.max(...lats);
  const cLon = (minLon + maxLon) / 2; const cLat = (minLat + maxLat) / 2;
  const kx = Math.cos((cLat * Math.PI) / 180);
  const spanX = Math.max((maxLon - minLon) * kx, 0.004); const spanY = Math.max(maxLat - minLat, 0.004);
  const padW = w - 16; const padH = h - 22;
  const scale = Math.min(padW / spanX, padH / spanY) * 0.88;
  const px = (lon) => x0 + w / 2 + (lon - cLon) * kx * scale;
  const py = (lat) => y0 + (h - 8) / 2 - (lat - cLat) * scale;
  const mix = (rgb, t) => rgb.map((c) => Math.round(c + (255 - c) * t));

  // Subtle coordinate gridlines
  doc.setDrawColor(232, 236, 234); doc.setLineWidth(0.15);
  for (let i = 1; i <= 3; i += 1) {
    doc.line(x0 + (w / 4) * i, y0 + 3, x0 + (w / 4) * i, y0 + h - 10);
    doc.line(x0 + 3, y0 + ((h - 10) / 4) * i, x0 + w - 3, y0 + ((h - 10) / 4) * i);
  }

  // Plot features
  shapes.forEach(({ r, point, ring }) => {
    const rgb = (STATUS[r.status] || STATUS.not_checked)[2];
    doc.setDrawColor(...rgb); doc.setFillColor(...mix(rgb, 0.55)); doc.setLineWidth(0.35);
    if (point) {
      const ha = Number(r.area_ha) > 0 ? Number(r.area_ha) : 4;
      const mm = (Math.sqrt((ha * 10000) / Math.PI) / 111320) * scale;
      doc.circle(px(point[0]), py(point[1]), Math.min(Math.max(mm, 1.3), 8), 'FD');
    } else if (ring.length > 2) {
      const segs = ring.slice(1).map((p, i) => [px(p[0]) - px(ring[i][0]), py(p[1]) - py(ring[i][1])]);
      doc.lines(segs, px(ring[0][0]), py(ring[0][1]), [1, 1], 'FD', true);
    }
  });

  // Compact bottom legend strip inside map card
  const ly = y0 + h - 4.5;
  let lx = x0 + 6;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
  Object.entries(STATUS).forEach(([, [label, , rgb]]) => {
    doc.setFillColor(...rgb); doc.circle(lx + 1.2, ly - 0.9, 1.1, 'F');
    doc.setTextColor(75, 85, 99); doc.text(label, lx + 3.6, ly);
    lx += doc.getTextWidth(label) + 9;
  });
  const extentText = `${minLat.toFixed(3)}°, ${minLon.toFixed(3)}° to ${maxLat.toFixed(3)}°, ${maxLon.toFixed(3)}°`;
  doc.setTextColor(120, 128, 138);
  doc.text(extentText, x0 + w - 6, ly, { align: 'right' });
};

/** Executive 1-page FarmIntelytics EUDR Summary PDF: logo header, KPI counts, spatial map, and aggregates (no raw table). */
async function buildPdf(report) {
  const { jsPDF } = await import('jspdf');
  const logo = await loadLogo();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = 210; const H = 297; const M = 16; const CW = W - 2 * M;
  const results = report.results || [];
  const total = results.length;
  const fmtHa = (v) => `${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ha`;
  const pct = (n) => (total ? `${Math.round((n / total) * 100)}%` : '0%');

  // Aggregates
  const byStatus = Object.fromEntries(Object.keys(STATUS).map((k) => [k, results.filter((r) => r.status === k)]));
  const sumHa = (arr) => arr.reduce((s, r) => s + (Number(r.area_ha) || 0), 0);
  const totalHa = sumHa(results);
  const forest2020Ha = results.reduce((s, r) => s + (Number(r.forest_2020_ha) || 0), 0);
  const lossHa = results.reduce((s, r) => s + (Number(r.loss_after_cutoff_ha) || 0), 0);
  const protectedCount = results.filter((r) => r.protected_overlap).length;
  const pointCount = results.filter((r) => r.geolocation === 'point' || r.geometry?.type === 'Point').length;
  const polyCount = Math.max(0, total - pointCount);

  const byCountryMap = new Map();
  results.forEach((r) => {
    const c = r.country || 'Unspecified';
    const cur = byCountryMap.get(c) || { name: c, total: 0, ha: 0, pass: 0, review: 0, fail: 0 };
    cur.total += 1; cur.ha += Number(r.area_ha) || 0;
    if (r.status === 'pass') cur.pass += 1;
    else if (r.status === 'review') cur.review += 1;
    else if (r.status === 'fail') cur.fail += 1;
    byCountryMap.set(c, cur);
  });
  const countries = Array.from(byCountryMap.values()).sort((a, b) => b.total - a.total);

  // ── 1. Clean Top Header ────────────────────────────────────────────────────
  let y = 14;
  if (logo) {
    const lh = 11;
    doc.addImage(logo.data, 'PNG', M, y - 1, lh * (logo.w / logo.h), lh);
  } else {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(20, 83, 45);
    doc.text('FarmIntelytics', M, y + 6);
  }
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(107, 114, 128);
  doc.text('EUDR DEFORESTATION SCREENING SUMMARY', W - M, y + 3, { align: 'right' });
  doc.text(`Ref ${String(report.id || '').slice(0, 8).toUpperCase()}  ·  ${new Date(report.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`, W - M, y + 8, { align: 'right' });
  y += 15;
  doc.setDrawColor(232, 236, 234); doc.setLineWidth(0.3); doc.line(M, y, W - M, y);
  y += 9;

  // ── 2. Title & Metadata ────────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(17, 24, 39);
  doc.text(report.name || 'Uploaded plot screening', M, y);
  y += 6.5;
  const who = localStorage.getItem('fi_full_name') || localStorage.getItem('fi_email') || '';
  const cropLabel = report.commodity ? report.commodity.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '';
  const meta = [`${total.toLocaleString('en-US')} plot${total === 1 ? '' : 's'}`, fmtHa(totalHa), cropLabel, who].filter(Boolean).join('   ·   ');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(100, 116, 139);
  doc.text(meta, M, y);
  y += 9;

  // ── 3. Four Soft-Tinted KPI Cards (zero heavy borders) ─────────────────────
  const kpis = [
    { key: 'pass', label: 'No deforestation', bg: [240, 253, 244], fg: [22, 101, 52] },
    { key: 'review', label: 'Needs review', bg: [255, 251, 235], fg: [146, 64, 14] },
    { key: 'fail', label: 'Deforestation found', bg: [254, 242, 242], fg: [185, 28, 28] },
    { key: 'not_checked', label: 'Not checked', bg: [248, 250, 252], fg: [71, 85, 105] },
  ];
  const gap = 4; const cardW = (CW - gap * 3) / 4; const cardH = 26;
  kpis.forEach((k, idx) => {
    const cx = M + idx * (cardW + gap);
    const list = byStatus[k.key] || [];
    doc.setFillColor(...k.bg);
    doc.roundedRect(cx, y, cardW, cardH, 2.5, 2.5, 'F');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...k.fg);
    doc.text(k.label, cx + 4, y + 6.5);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.setTextColor(17, 24, 39);
    doc.text(String(list.length), cx + 4, y + 15.5);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(100, 116, 139);
    doc.text(`${pct(list.length)}  ·  ${fmtHa(sumHa(list))}`, cx + 4, y + 22);
  });
  y += cardH + 5;

  // ── 4. Stacked Compliance Proportion Bar ───────────────────────────────────
  if (total > 0) {
    let bx = M;
    const barH = 3.2;
    kpis.forEach((k) => {
      const n = (byStatus[k.key] || []).length;
      if (!n) return;
      const bw = (n / total) * CW;
      doc.setFillColor(...STATUS[k.key][2]);
      doc.rect(bx, y, bw, barH, 'F');
      bx += bw;
    });
    y += barH + 8;
  }

  // ── 5. Spatial Map View ────────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(30, 41, 59);
  doc.text('Spatial overview of screened plots', M, y);
  y += 3.5;
  drawExecutiveMap(doc, results, M, y, CW, 94);
  y += 102;

  // ── 6. Two-Column Aggregates (Forest & Area Metrics + Country Breakdown) ───
  const colGap = 8; const colW = (CW - colGap) / 2;
  const leftX = M; const rightX = M + colW + colGap;

  // Left: Forest, Protected Area & Geolocation Aggregates
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(30, 41, 59);
  doc.text('Screening aggregates', leftX, y);
  const metrics = [
    ['Total area screened', fmtHa(totalHa)],
    ['Forest cover (31 Dec 2020)', fmtHa(forest2020Ha)],
    ['Tree cover loss (post-2020)', fmtHa(lossHa)],
    ['Protected area overlap', `${protectedCount} plot${protectedCount === 1 ? '' : 's'} (${pct(protectedCount)})`],
    ['Geolocation types', `${polyCount} polygon${polyCount === 1 ? '' : 's'}, ${pointCount} GPS point${pointCount === 1 ? '' : 's'}`],
  ];
  let my = y + 6;
  metrics.forEach(([label, val]) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8); doc.setTextColor(100, 116, 139);
    doc.text(label, leftX, my);
    doc.setFont('helvetica', 'bold'); doc.setTextColor(17, 24, 39);
    doc.text(val, leftX + colW, my, { align: 'right' });
    doc.setDrawColor(241, 245, 249); doc.setLineWidth(0.2); doc.line(leftX, my + 2.2, leftX + colW, my + 2.2);
    my += 7.5;
  });

  // Right: Country Breakdown & Compliance Takeaway
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(30, 41, 59);
  doc.text('Coverage by country', rightX, y);
  let cy = y + 6;
  countries.slice(0, 5).forEach((c) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.8); doc.setTextColor(17, 24, 39);
    doc.text(c.name, rightX, cy);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(100, 116, 139);
    doc.text(`${c.total} plots  ·  ${fmtHa(c.ha)}`, rightX + colW, cy, { align: 'right' });
    doc.setFontSize(7.8); doc.setTextColor(71, 85, 105);
    doc.text(`${c.pass} pass   ·   ${c.review} review   ·   ${c.fail} fail`, rightX, cy + 4);
    doc.setDrawColor(241, 245, 249); doc.setLineWidth(0.2); doc.line(rightX, cy + 6.2, rightX + colW, cy + 6.2);
    cy += 10.5;
  });
  if (countries.length > 5) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(100, 116, 139);
    doc.text(`+ ${countries.length - 5} more countries (see CSV export)`, rightX, cy);
  }

  // ── 7. Methodology Note & Footer ───────────────────────────────────────────
  const noteY = H - 40;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(M, noteY, CW, 26, 2, 2, 'F');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); doc.setTextColor(71, 85, 105);
  const sources = (report.sources || []).map((s) => s.name).join(' · ') || 'JRC GFC2020 · Hansen/UMD Global Forest Change · WDPA Protected Areas';
  const noteText = `Covers: plot locations against the EU geolocation rules, forest at 31 December 2020, tree-cover loss since 2021, and protected areas. Legal production is in each plot's legality assessment and due diligence report. Not covered: the due diligence statement itself. This is a satellite screening, not a formal EU due diligence statement: confirm flagged plots on the ground (cocoa grown under shade can be flagged for review). Plot-level records are in the accompanying CSV and EU GeoJSON exports. Data sources: ${sources}.`;
  doc.text(doc.splitTextToSize(noteText, CW - 8), M + 4, noteY + 5);

  // ── Page 2: the land before and after 2020, and the plots the EU rules refused ─────────────────────
  const withLand = results.filter((r) => r.land_2020);
  const refused = report.refused || [];
  if (withLand.length || refused.length) {
    doc.addPage();
    let y = M + 4;
    const head = (t) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(15, 23, 42); doc.text(t, M, y); y += 7; };
    const line = (t, color = [71, 85, 105]) => {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...color);
      const parts = doc.splitTextToSize(t, CW);
      if (y + parts.length * 4.4 > H - 18) { doc.addPage(); y = M + 4; }
      doc.text(parts, M, y); y += parts.length * 4.4 + 1.5;
    };
    if (withLand.length) {
      head('What the land was in 2020, and what it is now');
      const by = {};
      withLand.forEach((r) => { const k = r.land_now && r.land_now !== r.land_2020 ? `${r.land_2020} in 2020, ${r.land_now.toLowerCase()} in ${r.land_now_year}` : `${r.land_2020}, unchanged`; by[k] = by[k] || { n: 0, ha: 0 }; by[k].n += 1; by[k].ha += Number(r.area_ha) || 0; });
      Object.entries(by).sort((a, b) => b[1].ha - a[1].ha).slice(0, 12).forEach(([k, v]) => line(`${k}: ${v.n} plot${v.n === 1 ? '' : 's'}, ${fmtHa(v.ha)}`));
      const conv = withLand.filter((r) => (r.converted_natural_ha || 0) >= 0.1);
      line(conv.length
        ? `${conv.length} plot${conv.length === 1 ? '' : 's'} turned natural land (savanna, grass, shrub, wetland or trees that were not forest) into cropland or buildings after 2020: ${fmtHa(conv.reduce((s, r) => s + (r.converted_natural_ha || 0), 0))} in all. This is not deforestation under the EUDR, which counts only land that was forest at the end of 2020, but buyers with a no-conversion policy may ask about it.`
        : 'No natural land was turned into cropland or buildings after 2020 on these plots.', conv.length ? [146, 64, 14] : [71, 85, 105]);
      const tmf = results.filter((r) => r.tmf?.covered);
      if (tmf.length) {
        const cleared = tmf.filter((r) => r.tmf.cleared_ha > 0);
        line(`Second forest record (JRC Tropical Moist Forest, the EU's Joint Research Centre): ${tmf.length} plots lie in the humid tropics it covers; ${cleared.length ? `${cleared.length} show 2020 forest cleared since (${fmtHa(cleared.reduce((s, r) => s + r.tmf.cleared_ha, 0))})` : 'none shows 2020 forest cleared since'}. Plots in the savanna belt lie outside this record.`);
      }
      y += 4;
    }
    if (refused.length) {
      head(`${refused.length} plot${refused.length === 1 ? ' was' : 's were'} not checked, and why`);
      line('The EU geolocation rules refuse these plots as they are in the file. They were not charged. Fix them and upload them again.');
      refused.slice(0, 60).forEach((i) => line(`${i.ref ?? (i.index >= 0 ? `Plot ${i.index + 1}` : 'File')}: ${i.message}`, [185, 28, 28]));
      if (refused.length > 60) line(`+ ${refused.length - 60} more in the CSV export.`);
    }
  }
  const pagesN = doc.getNumberOfPages();
  for (let n = 1; n <= pagesN; n += 1) {
    doc.setPage(n);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); doc.setTextColor(148, 163, 184);
    doc.text('Generated by FarmIntelytics  ·  farmintelytics.earthintelytics.com', M, H - 8);
    doc.text(`Page ${n} of ${pagesN}`, W - M, H - 8, { align: 'right' });
  }
  return doc;
}

// startLegality: just uploaded with legality chosen: the questions open at once (answered once for every plot).
export default function ScreeningReport({ id, onBack, startLegality = false }) {
  const [report, setReport] = useState(null);
  const [live, setLive] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  // The plot to show on the map: the row itself and a counter, so clicking the same row again zooms again.
  const [focus, setFocus] = useState(null);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [answering, setAnswering] = useState(startLegality ? 'upload' : null);   // 'upload' (all plots at once) or one plot's assessment
  const [bulk, setBulk] = useState(false);
  const refresh = () => serviceCall(`/eudr/screen/${id}`, { quiet: true }).then(setReport).catch((e) => setError(e.message));
  const addLegality = async () => {
    setBusy('legality'); setError('');
    try { await serviceCall(`/eudr/screen/${id}/legality`, { method: 'POST', quiet: true }); await refresh(); } catch (e) { setError(e.message); }
    setBusy('');
  };

  const running = !report || report.status === 'queued' || report.status === 'running';
  useEffect(() => {
    if (!running) { setLive(null); return undefined; } // eslint-disable-line react-hooks/set-state-in-effect
    let alive = true;
    const tick = () => {
      serviceCall(`/eudr/screen/${id}`, { quiet: true }).then((r) => { if (alive) setReport(r); }).catch((e) => { if (alive) setError(e.message); });
      serviceCall(`/tasks/${id}`, { quiet: true }).then((r) => { if (alive) setLive(r); }).catch(() => { });
    };
    tick();
    const t = setInterval(tick, 3000);
    return () => { alive = false; clearInterval(t); };
  }, [id, running]);

  const rows = useMemo(() => (report?.results || []).filter((r) => (filter === 'all' || r.status === filter)
    && (!q || `${r.ref} ${r.producer} ${r.country} ${r.reason}`.toLowerCase().includes(q.toLowerCase()))), [report, filter, q]);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageRows = useMemo(() => rows.slice(startIdx, startIdx + pageSize), [rows, startIdx, pageSize]);

  const short = id.slice(0, 8);
  const downloadPdf = async () => {
    setBusy('pdf'); setError('');
    try { (await buildPdf(report)).save(`eudr_screening_${short}.pdf`); } catch (e) { setError(e.message || 'The PDF could not be made.'); }
    setBusy('');
  };
  const downloadCsv = () => {
    // Every plot of the file: the checked ones with their results, then the ones the EU rules refused, with why.
    const refused = (report.refused || []).map((i) => ({ ref: i.ref ?? `Plot ${i.index + 1}`, status: 'refused (not checked)', reason: i.message }));
    const lines = [CSV_COLS.join(','), ...report.results.map(csvRow).map((r) => CSV_COLS.map((c) => csvCell(r[c])).join(',')),
      ...refused.map((r) => CSV_COLS.map((c) => csvCell(r[c])).join(','))];
    save(`eudr_screening_${short}.csv`, new Blob([lines.join('\n')], { type: 'text/csv' }));
  };
  const downloadEu = async () => {
    try {
      const res = await fetch(`${API_BASE}/eudr/screen/${id}/geojson`, { headers: { Authorization: `Bearer ${localStorage.getItem('fi_token')}` } });
      if (!res.ok) throw new Error(`Error ${res.status}`);
      save(`eudr_plots_${short}.geojson`, await res.blob());
    } catch (e) { setError(e.message); }
  };

  const done = !!report?.results;
  const defo = report?.deforestation !== false;      // false: the upload was sent for legality only
  const lg = report?.legality || { total: 0, signed: 0, critical: 0 };
  if (answering) return <div className="p-4 sm:p-10">{answering === 'upload' ? <Assessment uploadJob={id} onBack={() => { setAnswering(null); refresh(); }} />
    : <Assessment id={answering} onBack={() => { setAnswering(null); refresh(); }} />}</div>;
  return (
    <div className="p-4 sm:p-10 space-y-8">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline">
        <ArrowLeft size={15} />Back
      </button>
      <PageHeader
        title={report?.name || 'Screened file'}
        text={report ? `${report.plots} plots · ${defo ? 'checked' : 'uploaded for legality'} ${new Date(report.created_at).toLocaleString()}${report.billing ? ` · ${(report.billing.held_minor / 100).toLocaleString('en-NG')} held from your wallet, charged on the area checked` : ''}` : 'Loading…'}
        actions={done && (
          <div className="flex flex-wrap gap-2">
            {defo && <PrimaryButton onClick={downloadPdf} disabled={!!busy}><FileText size={15} />{busy === 'pdf' ? 'Making the PDF…' : 'Download PDF'}</PrimaryButton>}
            <SecondaryButton onClick={downloadCsv}><Download size={15} />Table (CSV)</SecondaryButton>
            <SecondaryButton onClick={downloadEu}><Download size={15} />File for the EU system</SecondaryButton>
          </div>
        )}
      />
      {error && <ErrorNote message={error} />}

      {report && (report.status === 'queued' || report.status === 'running') && (
        <Card className="p-5 sm:p-6 space-y-2">
          <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
            <div className="h-full rounded-full bg-green-600 transition-all duration-700" style={{ width: `${Math.max(live?.status === 'running' ? live.progress : 3, 3)}%` }} />
          </div>
          <p className="text-sm text-gray-700">
            {live?.status === 'running' ? `${live.progress}% done` : 'Starting'}
            {live?.eta_seconds != null ? ` · about ${eta(live.eta_seconds)} left` : ''}
            {live?.status === 'waiting' && live.jobs_ahead ? ` · ${live.jobs_ahead} check${live.jobs_ahead === 1 ? '' : 's'} ahead of yours` : ''}
          </p>
          <p className="text-xs text-gray-500">{live?.step || 'Checking forest in 2020 and tree cover lost since'}. You can leave this page: the check keeps running and is listed under Tasks.</p>
        </Card>
      )}
      {report?.status === 'failed' && <p className="text-sm text-red-700">The check could not be done. Nothing was charged: send the file again.</p>}

      {(report?.refused || []).length > 0 && (
        <Card className="p-5 sm:p-6 space-y-3">
          <p className="text-sm font-semibold text-gray-900">{report.refused.length} plot{report.refused.length === 1 ? ' was' : 's were'} not checked, and why</p>
          <p className="text-sm text-gray-600">The EU rules refuse these plots as they are in the file. Fix them and upload them again; they were not charged.</p>
          <div className="max-h-64 overflow-y-auto rounded-xl border border-gray-200">
            <table className="w-full text-sm"><tbody className="divide-y divide-gray-100">
              {report.refused.map((i, n) => (
                <tr key={n}><td className="px-4 py-2 whitespace-nowrap font-semibold text-gray-800">{i.ref || (i.index >= 0 ? `Plot ${i.index + 1}` : 'File')}</td><td className="px-4 py-2 text-red-700">{i.message}</td></tr>
              ))}
            </tbody></table>
          </div>
        </Card>
      )}

      {(done || lg.total > 0) && (
        <Card className="p-5 space-y-3">
          {lg.total ? (
            <div className="space-y-3">
              <p className="text-sm text-gray-800"><span className="font-semibold">Legality</span> <InfoTip section="verdict" text="Each plot goes layer by layer: location, deforestation, each legality section, then the auditor's sign-off. Its verdict says where it stops and why." />: {lg.signed} of {lg.total} plots signed by your third-party auditor{lg.critical ? `, ${lg.critical} critical` : ''}. The questions are answered once for every plot; change a single plot with Answer in the table.</p>
              <div className="flex flex-wrap gap-2">
                <PrimaryButton onClick={() => setAnswering('upload')}>Legality questions for all {lg.total} plots</PrimaryButton>
                {done && <VerdictDownloads job={id} onError={setError} />}
                <SecondaryButton onClick={() => setBulk(!bulk)}>{bulk ? 'Hide the CSV upload' : 'Different answers per plot (CSV)'}</SecondaryButton>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-gray-700"><span className="font-semibold text-gray-900">Legality questions</span> were not started for this upload. They are free: land rights, labour, consent and tax, per plot.</p>
              <SecondaryButton onClick={addLegality} disabled={!!busy}>{busy === 'legality' ? 'Starting…' : 'Add legality questions'}</SecondaryButton>
            </div>
          )}
          {bulk && lg.total > 0 && <LegalityBulkImport onDone={refresh} />}
        </Card>
      )}

      {done && (
        <>
          {defo && <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(STATUS).map(([k, [label, cls]]) => (
              <button key={k} type="button" onClick={() => setFilter(filter === k ? 'all' : k)} className="text-left">
                <Card className={`p-5 ${filter === k ? 'ring-2 ring-green-600' : ''}`}>
                  <p className={`text-sm font-semibold ${cls}`}>{label}</p>
                  <p className="font-mono text-2xl text-gray-900 mt-2">{report.results.filter((r) => r.status === k).length}</p>
                </Card>
              </button>
            ))}
          </div>}
          {/* Search & filter above the map and table */}
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-300 bg-white">
              <Search size={15} className="text-gray-400" />
              <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search plots" className="text-sm outline-none w-52" />
            </label>
            {defo && <select value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} className={`${inputCls} !w-auto`}>
              <option value="all">All results</option>
              {Object.entries(STATUS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
            </select>}
            <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className={`${inputCls} !w-auto`}>
              {[20, 50, 100].map((n) => <option key={n} value={n}>{n} per page</option>)}
            </select>
            <span className="text-sm text-gray-500">
              {rows.length === 0 ? '0 plots' : `Showing ${startIdx + 1}–${Math.min(startIdx + pageSize, rows.length)} of ${rows.length} plot${rows.length === 1 ? '' : 's'}${rows.length !== report.results.length ? ` (filtered from ${report.results.length})` : ''}`}
            </span>
          </div>

          {/* Balanced side-by-side: table on the left, map on the right (or full-width when expanded) */}
          <div className={`grid grid-cols-1 gap-6 items-start ${mapExpanded ? '' : 'xl:grid-cols-12'}`}>
            <div className={`space-y-3 ${mapExpanded ? 'order-2' : 'xl:col-span-6 order-2 xl:order-1'}`}>
              <div className="overflow-x-auto rounded-xl border border-gray-200 max-h-[38rem] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-white text-left text-xs font-semibold text-gray-600 sticky top-0 z-10"><tr>{(defo ? ['#', 'Plot', 'Farmer', 'Country', 'Area', 'Result', 'Why', 'Land since 2020', 'Legality'] : ['#', 'Plot', 'Farmer', 'Country', 'Area', 'Legality']).map((h) => <th key={h} className="px-3.5 py-3 bg-white">{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-gray-100">
                    {pageRows.map((r, n) => (
                      <tr
                        key={`${startIdx + n}-${r.ref}`}
                        onClick={() => setFocus({ row: r, n: (focus?.n || 0) + 1 })}
                        className={`cursor-pointer hover:bg-gray-50 transition-colors ${focus?.row === r ? 'bg-green-50/70' : ''}`}
                        title="Show this plot on the map"
                      >
                        <td className="px-3.5 py-2.5 font-mono text-xs text-gray-400 whitespace-nowrap">{startIdx + n + 1}</td>
                        <td className="px-3.5 py-2.5 font-semibold text-gray-900 whitespace-nowrap">{r.ref}</td>
                        <td className="px-3.5 py-2.5 text-gray-700">{r.producer || '—'}</td>
                        <td className="px-3.5 py-2.5 text-gray-700 whitespace-nowrap">{r.country || '—'}</td>
                        <td className="px-3.5 py-2.5 font-mono text-gray-700 whitespace-nowrap">{r.area_ha != null ? `${r.area_ha} ha` : '—'}{r.geolocation === 'point' ? ' (point)' : ''}</td>
                        {defo && <td className={`px-3.5 py-2.5 font-semibold whitespace-nowrap ${(STATUS[r.status] || STATUS.not_checked)[1]}`}>{(STATUS[r.status] || STATUS.not_checked)[0]}</td>}
                        {defo && <td className="px-3.5 py-2.5 text-gray-600 min-w-[14rem]">{r.reason}</td>}
                        {defo && <td className="px-3.5 py-2.5 text-gray-600 min-w-[12rem]">
                          {r.land_2020 ? `${r.land_2020}${r.land_now && r.land_now !== r.land_2020 ? ` → ${r.land_now} (${r.land_now_year})` : ''}` : '—'}
                          {r.conversion_note && <span className="block text-xs text-amber-800">{r.conversion_note}</span>}
                          {r.tmf?.covered && r.tmf.cleared_ha > 0 && <span className="block text-xs text-red-700">JRC forest record: {r.tmf.cleared_ha} ha of 2020 forest cleared by {r.tmf.last_year}.</span>}
                        </td>}
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          {r.legality ? (
                            <span className="inline-flex items-center gap-3">
                              <span className={`text-sm font-semibold ${(LEGAL[r.legality.result] || ['Not started', 'text-gray-500'])[1]}`}>{r.legality.status === 'signed' ? 'Signed · ' : ''}{(LEGAL[r.legality.result] || ['Not started'])[0]}</span>
                              <button type="button" onClick={(e) => { e.stopPropagation(); setAnswering(r.legality.id); }} className="text-sm font-semibold text-green-800 hover:underline">{r.legality.status === 'signed' ? 'Open' : 'Answer'}</button>
                            </span>
                          ) : <span className="text-gray-400">—</span>}
                          {r.legality?.reason ? <span className="block mt-1 max-w-xs whitespace-normal text-xs text-gray-500">{r.legality.reason}</span> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center justify-between gap-3 text-sm">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-xs font-medium text-gray-600">Page {safePage} of {totalPages}</span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
            <div className={mapExpanded ? 'order-1' : 'xl:col-span-6 xl:sticky xl:top-4 order-1 xl:order-2'}>
              <ScreeningMap rows={rows} focus={focus} expanded={mapExpanded} onToggleExpand={() => setMapExpanded((v) => !v)} />
            </div>
          </div>
          <p className="text-xs text-gray-500">A check from satellite maps, not a due diligence statement: confirm flagged plots on the ground. {(report.sources || []).map((s) => s.name).join(' · ')}</p>
        </>
      )}
    </div>
  );
}
