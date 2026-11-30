import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Plus, Upload, Search, RefreshCw, Trash2, Pencil, Check, X, AlertCircle, ExternalLink, ChevronLeft, ChevronRight } from 'lucide-react';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  fetchProtectedAreas,
  fetchProtectedAreasGeojson,
  fetchWdpaAreas,
  fetchWdpaOverview,
  deleteProtectedArea,
  toggleProtectedArea,
} from '../../services/adminApi';
import { getCssToken } from '../../utils/tokens';
import UploadWdpaParquetModal from './protected_areas/UploadWdpaParquetModal';
import { useConfirm } from '../components/ConfirmProvider';
import UploadBoundaryModal from './protected_areas/UploadBoundaryModal';
import { Tabs, Toggle } from '../components/ui';

/**
 * Admin, Protected areas: every protected area the checks use, from two sources.
 *  - Our own: boundaries uploaded from files (any number at once: national and state reserves, sacred groves, and
 *    so on) or drawn by the team. Each can be switched off, edited or deleted.
 *  - The WDPA: the version uploaded as a GeoParquet, listed from what its build saved (read-only here; a new
 *    upload replaces it).
 * One map shows both, each in its own colour; a row's map button zooms to that area.
 */
const IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const LABELS = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const PAGE = 25;
const NIGERIA = [9.082, 8.6753];
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ha = (v) => (v != null ? `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 0 })} ha` : '—');

function FitTo({ target, all }) {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    try {
      if (target) { map.fitBounds(target, { padding: [30, 30], maxZoom: 13 }); return; }
      if (fitted.current || !all?.features?.length) return;
      const b = L.geoJSON(all).getBounds();
      if (b.isValid()) { map.fitBounds(b, { padding: [20, 20], maxZoom: 9 }); fitted.current = true; }
    } catch { /* bounds only */ }
  }, [target, all, map]);
  return null;
}

const popup = (p, wdpa) => `<div style="font-size:12px;line-height:1.45"><b>${esc(p.name || 'Protected area')}</b><br/>
  ${p.designation ? `${esc(p.designation)}<br/>` : ''}${wdpa ? `WDPA ${esc(p.wdpa_id || '')}` : esc(p.source_name || 'Uploaded')}${p.area_ha != null ? ` · ${esc(ha(p.area_ha))}` : ''}</div>`;

function Pager({ offset, total, onChange }) {
  if (total <= PAGE) return <span>{total} {total === 1 ? 'area' : 'areas'}</span>;
  return (
    <span className="inline-flex items-center gap-2">
      {offset + 1}–{Math.min(offset + PAGE, total)} of {total.toLocaleString()}
      <button type="button" aria-label="Previous page" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - PAGE))} className="p-1 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"><ChevronLeft size={15} /></button>
      <button type="button" aria-label="Next page" disabled={offset + PAGE >= total} onClick={() => onChange(offset + PAGE)} className="p-1 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"><ChevronRight size={15} /></button>
    </span>
  );
}

export default function ProtectedAreas() {
  const confirm = useConfirm();
  const [tab, setTab] = useState('own');
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [offset, setOffset] = useState(0);
  const [own, setOwn] = useState({ items: [], total: 0 });
  const [wdpa, setWdpa] = useState({ items: [], total: 0, available: false });
  const [ownMap, setOwnMap] = useState(null);
  const [wdpaMap, setWdpaMap] = useState(null);
  const [show, setShow] = useState({ own: true, wdpa: true });
  const [target, setTarget] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [boundaryOpen, setBoundaryOpen] = useState(false);
  const [editArea, setEditArea] = useState(null);

  // The map layers: our own areas (lightened outlines) and the WDPA overview the build saved.
  const loadMap = useCallback(() => {
    fetchProtectedAreasGeojson({ active: true }).then(setOwnMap).catch(() => setOwnMap(null));
    fetchWdpaOverview().then(setWdpaMap).catch(() => setWdpaMap(null));
  }, []);
  useEffect(() => { loadMap(); }, [loadMap]);

  // The table, by tab, searched and paged on the server.
  const loadList = useCallback(async () => {
    setLoading(true); setError('');
    try {
      if (tab === 'own') {
        const params = { search: search.trim(), limit: PAGE, offset };
        if (activeFilter !== '') params.active = activeFilter === 'true';
        const res = await fetchProtectedAreas(params);
        setOwn({ items: res.items || [], total: res.total || 0 });
      } else {
        setWdpa(await fetchWdpaAreas({ search: search.trim(), limit: PAGE, offset }));
      }
    } catch (err) {
      setError(err.message || 'Could not load the protected areas.');
    } finally {
      setLoading(false);
    }
  }, [tab, search, activeFilter, offset]);
  useEffect(() => { loadList(); }, [loadList]); // eslint-disable-line react-hooks/set-state-in-effect

  const refresh = () => { loadList(); loadMap(); };
  const pickTab = (t) => { setTab(t); setOffset(0); setSearch(''); };

  const handleToggle = async (area) => {
    try {
      const res = await toggleProtectedArea(area.id);
      setOwn((x) => ({ ...x, items: x.items.map((a) => (a.id === area.id ? { ...a, active: res.active } : a)) }));
      loadMap();
    } catch (err) { setError(err.message || 'Could not switch the area.'); }
  };
  const handleDelete = async (area) => {
    if (!(await confirm(`Delete "${area.name || 'this area'}"? The checks stop using it at once.`, { typed: true, action: 'Delete' }))) return;
    try { await deleteProtectedArea(area.id); refresh(); } catch (err) { setError(err.message || 'Could not delete the area.'); }
  };
  const onBoundarySaved = (res) => {
    setBoundaryOpen(false);
    setSuccessMsg(editArea ? 'Protected area updated.' : `${res.saved} protected area${res.saved === 1 ? '' : 's'} added.`);
    setEditArea(null);
    refresh();
  };

  // Zoom to a row: our own areas from the map layer, WDPA areas from their saved box.
  const ownById = useMemo(() => Object.fromEntries((ownMap?.features || []).map((f) => [String(f.properties?.id), f])), [ownMap]);
  const zoomOwn = (a) => {
    const f = ownById[String(a.id)];
    if (!f) return;
    try { setTarget(L.geoJSON(f).getBounds()); setShow((s) => ({ ...s, own: true })); window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* no geometry */ }
  };
  const zoomWdpa = (a) => {
    if (!a.bbox) return;
    const [w, s, e, n] = a.bbox;
    setTarget(L.latLngBounds([s, w], [n, e])); setShow((x) => ({ ...x, wdpa: true })); window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const sourceLabel = (a) => (a.source === 'manual' ? 'Drawn by the team' : a.source === 'wdpa' ? `WDPA shapefile${a.source_version ? `, ${a.source_version}` : ''}` : (a.source_name || 'Uploaded boundary'));
  const ownColour = getCssToken('--status-critical', '#DC2626');
  const wdpaColour = '#B45309';
  const ownCount = ownMap?.features?.length || 0;
  const wdpaCount = wdpaMap?.features?.length || 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-gray-900">Protected areas</h1>
          <p className="text-sm text-gray-500 mt-1 max-w-3xl">
            Every active area here is cut out of suitability analyses and checked for overlap in the EUDR check: your own
            uploaded boundaries (national and state forest reserves, parks, sacred groves, any number of files) and the WDPA.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button type="button" onClick={() => setUploadModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border border-gray-300 bg-white text-gray-800 hover:bg-gray-50">
            <Upload size={16} />Upload WDPA (GeoParquet)
          </button>
          <button type="button" onClick={() => { setEditArea(null); setBoundaryOpen(true); }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-green-700 text-white hover:bg-green-800">
            <Plus size={16} />Add boundaries from files
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          <AlertCircle size={18} className="shrink-0 text-red-600" /><p className="flex-1">{error}</p>
          <button type="button" aria-label="Close" onClick={() => setError('')} className="text-red-500 hover:text-red-700"><X size={16} /></button>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-green-50 border border-green-200 text-sm text-green-800">
          <Check size={18} className="shrink-0 text-green-600" /><p className="flex-1">{successMsg}</p>
          <button type="button" aria-label="Close" onClick={() => setSuccessMsg('')} className="text-green-500 hover:text-green-700"><X size={16} /></button>
        </div>
      )}

      {/* The map: both sources, each switchable */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-gray-900">Map of the active protected areas</h2>
          <div className="flex flex-wrap items-center gap-5 text-sm text-gray-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={show.own} onChange={(e) => setShow((s) => ({ ...s, own: e.target.checked }))} className="accent-[var(--brand-primary)]" />
              <span className="inline-block w-3.5 h-3.5 rounded-sm border-2" style={{ borderColor: ownColour }} />Your uploads ({ownCount})
            </label>
            <label className={`inline-flex items-center gap-2 ${wdpaCount ? 'cursor-pointer' : 'opacity-50'}`}>
              <input type="checkbox" disabled={!wdpaCount} checked={show.wdpa && !!wdpaCount} onChange={(e) => setShow((s) => ({ ...s, wdpa: e.target.checked }))} className="accent-[var(--brand-primary)]" />
              <span className="inline-block w-3.5 h-3.5 rounded-sm border-2" style={{ borderColor: wdpaColour }} />WDPA ({wdpaCount})
            </label>
            {target && <button type="button" onClick={() => setTarget(null)} className="text-sm font-semibold text-green-800 hover:underline">Show all</button>}
          </div>
        </div>
        <div className="h-[26rem] w-full relative isolate">
          <MapContainer center={NIGERIA} zoom={6} scrollWheelZoom={false} preferCanvas className="h-full w-full">
            <TileLayer url={IMAGERY} maxZoom={18} />
            <TileLayer url={LABELS} maxZoom={18} />
            <FitTo target={target} all={ownMap?.features?.length ? ownMap : wdpaMap} />
            {show.wdpa && wdpaMap?.features?.length > 0 && (
              <GeoJSON key={`wdpa-${wdpaCount}-${wdpaMap.version}`} data={wdpaMap}
                style={{ color: wdpaColour, weight: 1.5, fillColor: wdpaColour, fillOpacity: 0.18 }}
                onEachFeature={(f, layer) => layer.bindPopup(popup(f.properties || {}, true))} />
            )}
            {show.own && ownCount > 0 && (
              <GeoJSON key={`own-${ownCount}-${(ownMap.features || []).map((f) => f.id).join(',').length}`} data={ownMap}
                style={{ color: ownColour, weight: 2, fillColor: ownColour, fillOpacity: 0.28 }}
                onEachFeature={(f, layer) => layer.bindPopup(popup(f.properties || {}, false))} />
            )}
          </MapContainer>
        </div>
      </div>

      {/* The table */}
      <div className="space-y-4">
        <Tabs value={tab} onChange={pickTab} tabs={[
          { id: 'own', label: 'Your uploads and drawn areas', count: own.total },
          { id: 'wdpa', label: wdpa.version ? `WDPA (${wdpa.version})` : 'WDPA', count: wdpa.available ? wdpa.total : null },
        ]} />
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setOffset(0); }}
              placeholder={tab === 'own' ? 'Search by name, designation or country' : 'Search by name, designation or WDPA ID'}
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-green-600" />
          </div>
          {tab === 'own' && (
            <select value={activeFilter} onChange={(e) => { setActiveFilter(e.target.value); setOffset(0); }} className="px-3 py-2 rounded-xl border border-gray-300 text-sm bg-white text-gray-700">
              <option value="">Active and switched off</option>
              <option value="true">Active only</option>
              <option value="false">Switched off only</option>
            </select>
          )}
          <button type="button" onClick={refresh} disabled={loading} aria-label="Refresh" title="Refresh" className="p-2 text-gray-600 hover:text-gray-900 border border-gray-300 rounded-xl hover:bg-gray-50">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>

        {tab === 'own' ? (
          <div className="fi-table-wrap">
            <table className="fi-table min-w-[820px]">
              <thead><tr><th>Name</th><th>Source</th><th>Designation</th><th className="!text-right">Size</th><th>Added</th><th>Active</th><th className="!text-right">Actions</th></tr></thead>
              <tbody>
                {own.items.length === 0 ? (
                  <tr><td colSpan={7} className="!py-12 text-center text-gray-500">{loading ? 'Loading…' : search ? 'No area matches the search.' : 'No boundaries yet. Add the reserves you have as files: several at once is fine.'}</td></tr>
                ) : own.items.map((a) => (
                  <tr key={a.id}>
                    <td><div className="font-semibold text-gray-900">{a.name || 'Unnamed'}</div><div className="text-xs text-gray-500">{a.file_name || (a.wdpa_id ? `WDPA ${a.wdpa_id}` : `#${a.id}`)}</div></td>
                    <td className="text-gray-700">
                      {sourceLabel(a)}{a.source_date ? <span className="text-gray-500">, {a.source_date}</span> : null}
                      {a.source_url && <a href={a.source_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-green-700 hover:underline mt-0.5">Open source<ExternalLink size={11} /></a>}
                    </td>
                    <td className="text-gray-700">{a.designation || '—'}{a.country && <div className="text-xs text-gray-500">{a.country}</div>}</td>
                    <td className="fi-num text-gray-700">{ha(a.area_ha)}</td>
                    <td className="text-xs text-gray-600">{a.edited_by || '—'}{a.updated_at && <div className="text-gray-500">{new Date(a.updated_at).toLocaleDateString()}</div>}</td>
                    <td className="!align-middle"><Toggle on={a.active} onChange={() => handleToggle(a)} label={`Use ${a.name || 'this area'} in checks`} /></td>
                    <td className="!align-middle text-right whitespace-nowrap">
                      <button type="button" onClick={() => zoomOwn(a)} disabled={!ownById[String(a.id)]} className="px-2 py-1 text-xs font-semibold text-green-800 hover:underline disabled:opacity-40 disabled:no-underline" title={a.active ? 'Show on the map' : 'Switched off: not on the map'}>Map</button>
                      <button type="button" onClick={() => { setEditArea(a); setBoundaryOpen(true); }} aria-label="Edit" title="Edit details or replace the boundary" className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg"><Pencil size={15} /></button>
                      {a.source !== 'wdpa' && <button type="button" onClick={() => handleDelete(a)} aria-label="Delete" title="Delete" className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg"><Trash2 size={15} /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : !wdpa.available ? (
          <div className="rounded-2xl border border-dashed border-gray-300 p-8 text-sm text-gray-600 text-center">
            No WDPA list yet. Upload the WDPA GeoParquet (or upload the current one again): its areas appear here and on the map
            when the build finishes. Checks already use any WDPA that is loaded.
          </div>
        ) : (
          <div className="fi-table-wrap">
            <table className="fi-table min-w-[720px]">
              <thead><tr><th>Name</th><th>WDPA ID</th><th>Designation</th><th>IUCN</th><th className="!text-right">Size</th><th className="!text-right">Map</th></tr></thead>
              <tbody>
                {wdpa.items.length === 0 ? (
                  <tr><td colSpan={6} className="!py-12 text-center text-gray-500">{loading ? 'Loading…' : 'No area matches the search.'}</td></tr>
                ) : wdpa.items.map((a) => (
                  <tr key={a.wdpa_id || a.name}>
                    <td><div className="font-semibold text-gray-900">{a.name || 'Unnamed'}</div><div className="text-xs text-gray-500">{a.status || ''}{a.country ? ` · ${a.country}` : ''}</div></td>
                    <td className="font-mono text-xs text-gray-600">{a.wdpa_id || '—'}</td>
                    <td className="text-gray-700">{a.designation || '—'}</td>
                    <td className="text-gray-700">{a.iucn_cat && a.iucn_cat !== 'Not Reported' ? a.iucn_cat : '—'}</td>
                    <td className="fi-num text-gray-700">{ha(a.area_ha)}</td>
                    <td className="!align-middle text-right"><button type="button" onClick={() => zoomWdpa(a)} disabled={!a.bbox} className="px-2 py-1 text-xs font-semibold text-green-800 hover:underline disabled:opacity-40">Map</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
          <Pager offset={offset} total={tab === 'own' ? own.total : wdpa.total} onChange={setOffset} />
          <span>{tab === 'own' ? 'Every change is used by the next check.' : 'A new WDPA upload replaces this version.'}</span>
        </div>
      </div>

      <UploadWdpaParquetModal open={uploadModalOpen} onClose={() => setUploadModalOpen(false)}
        onDone={() => { setSuccessMsg('The WDPA is being built: its areas appear here when it finishes. Checks use it from then on.'); refresh(); }} />
      <UploadBoundaryModal open={boundaryOpen} area={editArea}
        onClose={() => { setBoundaryOpen(false); setEditArea(null); }} onSaved={onBoundarySaved} />
    </div>
  );
}
