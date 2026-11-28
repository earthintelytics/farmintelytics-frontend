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

const STATUS = {
  pass: ['No deforestation found', 'text-green-800', [22, 101, 52]],
  review: ['Needs review', 'text-amber-800', [146, 64, 14]],
  fail: ['Deforestation found', 'text-red-700', [185, 28, 28]],
  not_checked: ['Not checked', 'text-gray-600', [75, 85, 99]],
};
const CSV_COLS = ['ref', 'producer', 'country', 'geolocation', 'area_ha', 'status', 'reason', 'forest_2020_ha', 'loss_after_cutoff_ha', 'loss_year', 'protected_overlap'];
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

/** The plots drawn on a plain grey map (no imagery, so it always prints): shapes as drawn, a point as the circle of its
 *  area, coloured by result. Returns the height used, with a gap below; 0 when no plot has a location. */
const drawMap = (doc, results, x0, y0, w, h) => {
  const shapes = [];
  results.forEach((r) => {
    const g = r.geometry;
    if (!g) return;
    if (g.type === 'Point') shapes.push({ r, point: g.coordinates });
    else if (g.type === 'Polygon') shapes.push({ r, ring: g.coordinates[0] });
    else if (g.type === 'MultiPolygon') g.coordinates.forEach((p) => shapes.push({ r, ring: p[0] }));
  });
  if (!shapes.length) return 0;
  const all = shapes.flatMap((s) => (s.point ? [s.point] : s.ring));
  const lons = all.map((p) => p[0]); const lats = all.map((p) => p[1]);
  const minLon = Math.min(...lons); const maxLon = Math.max(...lons);
  const minLat = Math.min(...lats); const maxLat = Math.max(...lats);
  const cLon = (minLon + maxLon) / 2; const cLat = (minLat + maxLat) / 2;
  const kx = Math.cos((cLat * Math.PI) / 180);
  const spanX = Math.max((maxLon - minLon) * kx, 0.002); const spanY = Math.max(maxLat - minLat, 0.002);
  const scale = Math.min(w / spanX, h / spanY) * 0.9;
  const px = (lon) => x0 + w / 2 + (lon - cLon) * kx * scale;
  const py = (lat) => y0 + h / 2 - (lat - cLat) * scale;
  const mix = (rgb, t) => rgb.map((c) => Math.round(c + (255 - c) * t));
  doc.setFillColor(243, 244, 246); doc.rect(x0, y0, w, h, 'F');
  shapes.forEach(({ r, point, ring }) => {
    const rgb = (STATUS[r.status] || STATUS.not_checked)[2];
    doc.setDrawColor(...rgb); doc.setFillColor(...mix(rgb, 0.6)); doc.setLineWidth(0.3);
    if (point) {
      const ha = Number(r.area_ha) > 0 ? Number(r.area_ha) : 4;
      const mm = (Math.sqrt((ha * 10000) / Math.PI) / 111320) * scale;
      doc.circle(px(point[0]), py(point[1]), Math.max(mm, 0.9), 'FD');
    } else if (ring.length > 2) {
      const segs = ring.slice(1).map((p, i) => [px(p[0]) - px(ring[i][0]), py(p[1]) - py(ring[i][1])]);
      doc.lines(segs, px(ring[0][0]), py(ring[0][1]), [1, 1], 'FD', true);
    }
  });
  doc.setDrawColor(209, 213, 219); doc.setLineWidth(0.2); doc.rect(x0, y0, w, h);
  doc.setFontSize(8); doc.setTextColor(107, 114, 128); doc.setFont('helvetica', 'normal');
  doc.text('Plots by result. A point is drawn with the circle of its area.', x0, y0 + h + 4);
  return h + 9;
};

/** The PDF: FarmIntelytics header on every page, the summary, the map, then one row per plot. */
async function buildPdf(report) {
  const { jsPDF } = await import('jspdf');
  const logo = await loadLogo();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = 297; const M = 12; const BOTTOM = 190;
  const cols = [['Plot', 38], ['Farmer', 40], ['Country', 28], ['Area', 24], ['Result', 40], ['Why', 103]];
  const header = (first) => {
    if (logo) { const h = first ? 14 : 8; doc.addImage(logo.data, 'PNG', M, 8, h * (logo.w / logo.h), h); }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(107, 114, 128);
    doc.text('EUDR deforestation screening', W - M, 12, { align: 'right' });
    return first ? 28 : 20;
  };
  let y = header(true);
  doc.setTextColor(17, 24, 39); doc.setFont('helvetica', 'bold'); doc.setFontSize(16);
  doc.text(report.name || 'Screened file', M, y); y += 7;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(75, 85, 99);
  const who = localStorage.getItem('fi_full_name') || localStorage.getItem('fi_email') || '';
  doc.text(`${report.plots} plots · screened ${new Date(report.created_at).toLocaleString()}${who ? ` · ${who}` : ''}`, M, y); y += 7;
  const counts = Object.entries(STATUS).map(([k, [label]]) => [label, report.results.filter((r) => r.status === k).length]).filter(([, n]) => n);
  doc.setFontSize(11);
  let x = M;
  counts.forEach(([label, n]) => { const t = `${n} ${label.toLowerCase()}`; doc.text(t, x, y); x += doc.getTextWidth(t) + 10; });
  y += 9;
  y += drawMap(doc, report.results, M, y, W - 2 * M, 72);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);

  const head = () => {
    doc.setFillColor(243, 244, 246); doc.rect(M, y - 4.5, W - 2 * M, 7, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(55, 65, 81);
    let cx = M + 2; cols.forEach(([t, w]) => { doc.text(t, cx, y); cx += w; });
    y += 6;
  };
  head();
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
  report.results.forEach((r) => {
    const why = doc.splitTextToSize(String(r.reason || ''), cols[5][1] - 4);
    const rowH = Math.max(5.5, why.length * 4 + 1.5);
    if (y + rowH > BOTTOM) { doc.addPage(); y = header(false); head(); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); }
    const [label, , rgb] = STATUS[r.status] || STATUS.not_checked;
    const cells = [String(r.ref ?? ''), String(r.producer || '-'), String(r.country || '-'), r.area_ha != null ? `${r.area_ha} ha${r.geolocation === 'point' ? ' (point)' : ''}` : '-', label];
    let cx = M + 2;
    cells.forEach((c, i) => {
      if (i === 4) { doc.setTextColor(...rgb); doc.setFont('helvetica', 'bold'); } else { doc.setTextColor(31, 41, 55); doc.setFont('helvetica', 'normal'); }
      doc.text(doc.splitTextToSize(c, cols[i][1] - 3)[0] || '', cx, y); cx += cols[i][1];
    });
    doc.setTextColor(75, 85, 99); doc.setFont('helvetica', 'normal'); doc.text(why, cx, y);
    doc.setDrawColor(229, 231, 235); doc.line(M, y + rowH - 3.5, W - M, y + rowH - 3.5);
    y += rowH;
  });
  if (y + 14 > BOTTOM) { doc.addPage(); y = header(false); }
  y += 4; doc.setFontSize(8); doc.setTextColor(107, 114, 128);
  const note = `A check from satellite maps, not a due diligence statement: confirm flagged plots on the ground. ${(report.sources || []).map((s) => s.name).join(' · ')}`;
  doc.text(doc.splitTextToSize(note, W - 2 * M), M, y);
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p); doc.setFontSize(8); doc.setTextColor(107, 114, 128);
    doc.text('Generated by FarmIntelytics · farmintelytics.earthintelytics.com', M, 203);
    doc.text(`Page ${p} of ${pages}`, W - M, 203, { align: 'right' });
  }
  return doc;
}

export default function ScreeningReport({ id, onBack }) {
  const [report, setReport] = useState(null);
  const [live, setLive] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [focusRef, setFocusRef] = useState(null);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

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
    const lines = [CSV_COLS.join(','), ...report.results.map((r) => CSV_COLS.map((c) => csvCell(r[c])).join(','))];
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
  return (
    <div className="p-4 sm:p-10 space-y-8">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline">
        <ArrowLeft size={15} />Back
      </button>
      <PageHeader
        title={report?.name || 'Screened file'}
        text={report ? `${report.plots} plots · screened ${new Date(report.created_at).toLocaleString()}${report.billing ? ` · ${(report.billing.held_minor / 100).toLocaleString('en-NG')} held from your wallet, charged on the area checked` : ''}` : 'Loading…'}
        actions={done && (
          <div className="flex flex-wrap gap-2">
            <PrimaryButton onClick={downloadPdf} disabled={!!busy}><FileText size={15} />{busy === 'pdf' ? 'Making the PDF…' : 'Download PDF'}</PrimaryButton>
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

      {done && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(STATUS).map(([k, [label, cls]]) => (
              <button key={k} type="button" onClick={() => setFilter(filter === k ? 'all' : k)} className="text-left">
                <Card className={`p-5 ${filter === k ? 'ring-2 ring-green-600' : ''}`}>
                  <p className={`text-sm font-semibold ${cls}`}>{label}</p>
                  <p className="font-mono text-2xl text-gray-900 mt-2">{report.results.filter((r) => r.status === k).length}</p>
                </Card>
              </button>
            ))}
          </div>
          {/* Search & filter above the map and table */}
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-300 bg-white">
              <Search size={15} className="text-gray-400" />
              <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search plots" className="text-sm outline-none w-52" />
            </label>
            <select value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} className={`${inputCls} !w-auto`}>
              <option value="all">All results</option>
              {Object.entries(STATUS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
            </select>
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
                  <thead className="bg-white text-left text-xs font-semibold text-gray-600 sticky top-0 z-10"><tr>{['#', 'Plot', 'Farmer', 'Country', 'Area', 'Result', 'Why'].map((h) => <th key={h} className="px-3.5 py-3 bg-white">{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-gray-100">
                    {pageRows.map((r, n) => (
                      <tr
                        key={`${startIdx + n}-${r.ref}`}
                        onClick={() => setFocusRef(r.ref)}
                        className={`cursor-pointer hover:bg-gray-50 transition-colors ${focusRef === r.ref ? 'bg-green-50/70' : ''}`}
                        title="Click to focus on map"
                      >
                        <td className="px-3.5 py-2.5 font-mono text-xs text-gray-400 whitespace-nowrap">{startIdx + n + 1}</td>
                        <td className="px-3.5 py-2.5 font-semibold text-gray-900 whitespace-nowrap">{r.ref}</td>
                        <td className="px-3.5 py-2.5 text-gray-700">{r.producer || '—'}</td>
                        <td className="px-3.5 py-2.5 text-gray-700 whitespace-nowrap">{r.country || '—'}</td>
                        <td className="px-3.5 py-2.5 font-mono text-gray-700 whitespace-nowrap">{r.area_ha != null ? `${r.area_ha} ha` : '—'}{r.geolocation === 'point' ? ' (point)' : ''}</td>
                        <td className={`px-3.5 py-2.5 font-semibold whitespace-nowrap ${(STATUS[r.status] || STATUS.not_checked)[1]}`}>{(STATUS[r.status] || STATUS.not_checked)[0]}</td>
                        <td className="px-3.5 py-2.5 text-gray-600 min-w-[14rem]">{r.reason}</td>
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
              <ScreeningMap rows={rows} focusRef={focusRef} expanded={mapExpanded} onToggleExpand={() => setMapExpanded((v) => !v)} />
            </div>
          </div>
          <p className="text-xs text-gray-500">A check from satellite maps, not a due diligence statement: confirm flagged plots on the ground. {(report.sources || []).map((s) => s.name).join(' · ')}</p>
        </>
      )}
    </div>
  );
}
