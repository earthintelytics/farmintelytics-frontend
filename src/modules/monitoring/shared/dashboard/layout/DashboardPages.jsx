/**
 * The page area: shows the page chosen in the sidebar or header tabs (maps, overview, alerts, reports, assistant, data, smallholder pages).
 * Moved out of CropDashboardLayout.jsx unchanged: each function receives the
 * layout's state and helpers it uses as `ctx`.
 */
import { EmptyState, PrimaryButton } from '../../../../../components/page/PageKit';
import BlockSummaryPage from '../pages/BlockSummaryPage';
import { Droplets, Sun, TrendingUp, LayoutDashboard, X, RefreshCw, Clock, Waves, Plus, Trash2 } from 'lucide-react';
import { Radar } from 'react-chartjs-2';
import FarmDataPage from '../../../../data/FarmDataPage';
import RegisterPage from '../../../../services/RegisterPage';
import CropGlossary from '../../CropGlossary';
import ReportBuilder from '../../../../reports/ReportBuilder';
import VerificationPage from '../../../../reports/VerificationPage';
import { CheckPage, AdvicePage } from '../../../../services/ServicePages';
import MembersPage from '../../../../smallholder/pages/MembersPage';
import KpiCards from '../KpiCards';
import AlertsPage from '../alerts/AlertsPage';
import LastUpdated from '../LastUpdated';
import ParcelMapPage from '../pages/ParcelMapPage';
import CropHealthMapPage from '../pages/CropHealthMapPage';
import YieldMapPage from '../pages/YieldMapPage';
import WaterMapPage from '../pages/WaterMapPage';
import RestorationMapPage from '../pages/RestorationMapPage';
import WeatherPage from '../pages/WeatherPage';
import OverviewCharts from '../charts/OverviewCharts';
import { chartsFor, healthChartsFor, waterChartsFor } from '../charts/chartCatalog';
import GroupCarbonPage from '../../../../smallholder/pages/GroupCarbonPage';
import EudrPassportPage from '../../../../smallholder/pages/EudrPassportPage';
import EudrBatchesPage from '../../../../services/EudrBatchesPage';
import EudrOverview from '../../../../services/EudrOverview';
import PassportOverview from '../../../../services/EudrOverviewMore';
import FarmRiskPage from '../../../../services/FarmRiskPage';
import CarbonBalancePage from '../../../../carbon/CarbonBalancePage';
import EudrReviewPage from '../../../../services/EudrReviewPage';
import EudrLegalityPage from '../../../../services/EudrLegalityPage';
import EudrHelpPage from '../../../../services/EudrHelpPage';
import CarbonHelpPage from '../../../../carbon/CarbonHelpPage';
import TasksPage from '../../../../services/TasksPage';
import FormsPage from '../../../../forms/FormsPage';
import SubmissionsPage from '../../../../forms/SubmissionsPage';
import ScenarioBuilder from '../../../../assistant/ScenarioBuilder';
import AdvisorChat from '../../../../../components/ai/AdvisorChat';

export function renderDashboardPages(ctx) {
  const { overviewRange = { from: '', to: '' }, setOverviewRange, conversations = [], conversationId, newConversation, openConversation, deleteConversation, advisorSuggestions, blockMeasures, TIMELINE_DATA, activeAnalyticsSubpage, activeSidebarItem, activeTab, alerts, answersForm, basemapAttribution, basemapMaxNativeZoom, basemapUrl, blockValue, chatLoading, chatMessages, climateBoundariesOpacity, climatePlotsData, climatePlotsDataA, climatePlotsDataB, climateShowBoundaries, climateShowLayers, cropLabel, cropProfileEntries, cropType, currentTileUrl, currentTileUrlB, currentTimelineA, currentTimelineB, dashboardFilterKeys, dataFocus, defaultMapCenter, dynamicFilterValues, estateOptions, farmBoundary, filterDate, filterEstate, filterPlot, filteredPlotsData, glossaryFocus, handleAcknowledgeAlert, handleChatSubmit, handleEstateChange, handlePlotClick, handlePlotFilterChange, handleSidebarClick, handleSplitDragStart, healthBoundariesOpacity, healthPlotsData, healthPlotsDataA, healthPlotsDataB, healthShowBoundaries, healthShowLayers, intelBoundariesOpacity, intelShowBoundaries, intelShowLayers, isAiOnly, isCompareMode, isOrg, kpiContext, landCover, landCoverLoading, loadIssues, mapOpacity, moistureBoundariesOpacity, moisturePlotsData, moisturePlotsDataA, moisturePlotsDataB, moistureShowBoundaries, moistureShowLayers, nutrientData, overviewTrends, pageSet, pick, pixelTimeseries, plots, plotsData, plotsDataA, plotsDataB, rasterOverlayBounds, renderClimatePolygons, renderFloatingBasemapSelector, renderHealthPolygons, renderInfoTooltip, renderIntelPolygons, renderLegendCards, renderMapBottomPanel, renderMoisturePolygons, renderRestorePolygons, renderYieldPolygons, restorationPlotsData, restorationPlotsDataA, restorationPlotsDataB, restoreBoundariesOpacity, restoreShowBoundaries, restoreShowLayers, scenarioFormOpen, selectedIndex, selectedPlot, service, setActiveAnalyticsSubpage, setActiveSidebarItem, setActiveTab, setAnswersForm, setChatMessages, setClimateBoundariesOpacity, setClimateShowBoundaries, setClimateShowLayers, setDataFocus, setDynamicFilterValues, setFilterDate, setFilterEstate, setFilterPlot, setHealthBoundariesOpacity, setHealthShowBoundaries, setHealthShowLayers, setIntelBoundariesOpacity, setIntelShowBoundaries, setIntelShowLayers, setLoadIssues, setMapOpacity, setMoistureBoundariesOpacity, setMoistureShowBoundaries, setMoistureShowLayers, setRestoreBoundariesOpacity, setRestoreShowBoundaries, setRestoreShowLayers, setScenarioFormOpen, setSelectedPlot, setShowRasterLayer, setYieldBoundariesOpacity, setYieldShowBoundaries, setYieldShowLayers, showRasterLayer, splitPosition, tenant, tenantDisplayName, tileRefreshing, waterDemandData, waterDemandLoading, yieldBoundariesOpacity, yieldPlotsData, yieldPlotsDataA, yieldPlotsDataB, yieldShowBoundaries, yieldShowLayers, zarrBounds } = ctx;
  return (
<main className={`flex-1 flex flex-col relative bg-white ${['intelligence-layers', 'crop-health', 'crop-yield', 'moisture-content', 'climate', 'land-restoration', 'block-summary'].includes(activeSidebarItem) ? 'overflow-hidden' : 'overflow-y-auto'}`}>
          {loadIssues.length > 0 && (
            <div role="alert" className="shrink-0 mx-4 mt-3 px-4 py-2.5 rounded-xl bg-gray-50 text-sm text-gray-800 flex items-center justify-between gap-3 z-[1100]">
              <span>Could not load {loadIssues.join(', ')}. What is shown may be incomplete.</span>
              <span className="flex gap-2 shrink-0">
                <button type="button" onClick={() => window.location.reload()} className="font-semibold underline">Try again</button>
                <button type="button" onClick={() => setLoadIssues([])} className="font-semibold">Close</button>
              </span>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════
              DASHBOARD — MONITOR
          ══════════════════════════════════════════════════════════════ */}
          {/* The EUDR check's overview comes from its uploads alone, never from registered plots (owner, 24 Dec 2026). */}
          {activeSidebarItem === 'analytics' && activeTab === 'monitor' && service?.id === 'eudr-check' && <EudrOverview onOpen={(page) => handleSidebarClick(page)} />}
          {/* The passport's overview: its members and parcels added up (owner, 24 Dec 2026). */}
          {activeSidebarItem === 'analytics' && activeTab === 'monitor' && service?.id === 'smallholder-eudr' && <PassportOverview onOpen={(page) => handleSidebarClick(page)} />}
          {activeSidebarItem === 'analytics' && activeTab === 'monitor' && !['eudr-check', 'smallholder-eudr'].includes(service?.id) && (() => {
            const ANALYTICS_SUBPAGES = pick([
              { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={15} /> },
              { id: 'vigor-health', label: 'Vigor & phenology', icon: <TrendingUp size={15} /> },
              { id: 'moisture-et', label: 'Moisture and water use', icon: <Droplets size={15} /> },
              { id: 'et-log', label: 'Water use by date', icon: <Clock size={15} /> },
              { id: 'water-management', label: 'Water management', icon: <Waves size={15} /> },
              { id: 'soil-nutrients', label: 'Canopy signals', icon: <Sun size={15} /> },
            ], pageSet?.analytics);
            return (
              <div className="w-full px-4 py-6 sm:px-6 lg:px-8 2xl:px-10 space-y-8">
                {/* Page header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                  <div>
                    <h2 className="font-display text-3xl font-semibold text-gray-900 tracking-tight">{pageSet?.overviewTitle || 'Overview'}</h2>
                    <p className="text-sm text-gray-500 mt-2 max-w-lg">
                      {pageSet?.overviewText || 'How your fields are doing, from the latest satellite passes.'}
                    </p>
                  </div>
                  <LastUpdated newestImageDate={TIMELINE_DATA.length ? TIMELINE_DATA[TIMELINE_DATA.length - 1].date : null} />
                </div>

                {/* Subtabs Menu: only when there is more than one page to move between */}
                {ANALYTICS_SUBPAGES.length > 1 && <div className="flex border-b border-gray-200">
                  {ANALYTICS_SUBPAGES.map(sub => (
                    <button
                      key={sub.id}
                      onClick={() => setActiveAnalyticsSubpage(sub.id)}
                      className={`flex items-center gap-2 px-6 py-3 border-b-2 font-bold text-sm transition-all outline-none ${
                        activeAnalyticsSubpage === sub.id
                          ? 'border-[var(--brand-primary-dark)] text-[var(--brand-primary-dark)]'
                          : 'border-transparent text-gray-600 hover:text-gray-800'
                      }`}
                    >
                      {sub.icon}
                      {sub.label}
                    </button>
                  ))}
                </div>}

                {/* Search & Filters: not on the EUDR overview, where they filter nothing a person needs (owner, 16 Dec 2026) */}
                {/* The filters in one quiet row (owner, 24 Dec 2026): no outlined box, and no "Search blocks" field, which was
                    wired to nothing; the Plot list picks a block. */}
                {service?.id !== 'eudr-check' && <div className="flex flex-col gap-4 lg:flex-row lg:items-center justify-between">
                  {/* Active Filter Dropdowns */}
                  <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                    {/* Estate Filter: only when this service has two or more of its own estates */}
                    {estateOptions.length >= 2 && (
                    <div className="flex items-center gap-2 bg-gray-50 rounded-md px-3 py-2">
                      <span className="text-[11px] font-semibold text-gray-600">Estate</span>
                      <select
                        value={filterEstate}
                        onChange={e => handleEstateChange(e.target.value)}
                        className="bg-transparent text-xs font-bold text-gray-700 outline-none cursor-pointer pr-1"
                      >
                        <option value="All">All estates</option>
                        {estateOptions.map(sf => (
                          <option key={sf} value={sf}>{sf}</option>
                        ))}
                      </select>
                    </div>
                    )}

                    {/* Plot Filter — populated from real plot IDs */}
                    <div className="flex items-center gap-2 bg-gray-50 rounded-md px-3 py-2">
                      <span className="text-[11px] font-semibold text-gray-600">Plot</span>
                      <select
                        value={filterPlot}
                        onChange={e => handlePlotFilterChange(e.target.value)}
                        className="bg-transparent text-xs font-bold text-gray-700 outline-none cursor-pointer pr-1"
                      >
                        <option value="All">All plots</option>
                        {plotsData.map(p => (
                          <option key={p.id} value={p.id}>{p.name && p.name !== p.id ? `${p.name}${p.subfarm ? ` (${p.subfarm})` : ""}` : p.id}</option>
                        ))}
                      </select>
                    </div>

                    {/* Dates: a quick choice and a From–To calendar (owner, 25 Dec 2026: "a calendar to filter a range").
                        The charts read the period; the block figures use the last satellite pass on or before To. */}
                    {(() => {
                      const iso = (d) => d.toISOString().slice(0, 10);
                      const today = iso(new Date());
                      const first = TIMELINE_DATA[0]?.date?.slice(0, 10) || '2017-01-01';
                      const setRange = (from, to, preset = 'custom') => {
                        setOverviewRange?.({ from, to, preset });
                        const last = to ? [...TIMELINE_DATA].reverse().find((t) => String(t.date).slice(0, 10) <= to) : null;
                        setFilterDate(last ? last.date : 'All');
                      };
                      const back = (months) => { const d = new Date(); d.setMonth(d.getMonth() - months); return iso(d); };
                      const presets = [['', 'Last 6 months'], ['3', 'Last 3 months'], ['12', 'Last 12 months'], ['year', 'This year'], ['custom', 'Choose dates']];
                      const preset = !overviewRange.from && !overviewRange.to ? '' : (overviewRange.preset || 'custom');
                      return (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-gray-600">Dates</span>
                          <select value={preset} aria-label="Period" onChange={(e) => {
                            const v = e.target.value;
                            if (v === '') setRange('', '', '');
                            else if (v === 'year') setRange(`${new Date().getFullYear()}-01-01`, today, 'year');
                            else if (v !== 'custom') setRange(back(Number(v)), today, v);
                            else setRange(overviewRange.from || back(6), overviewRange.to || today);
                          }} className="min-h-[40px] rounded-xl border border-gray-200 bg-white px-3 text-sm font-semibold text-gray-800 outline-none">
                            {presets.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                          </select>
                          <input type="date" aria-label="From" value={overviewRange.from} min={first} max={overviewRange.to || today}
                            onChange={(e) => setRange(e.target.value, overviewRange.to || today)}
                            className="min-h-[40px] rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none" />
                          <span className="text-sm text-gray-500">to</span>
                          <input type="date" aria-label="To" value={overviewRange.to} min={overviewRange.from || first} max={today}
                            onChange={(e) => setRange(overviewRange.from || back(6), e.target.value)}
                            className="min-h-[40px] rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none" />
                        </div>
                      );
                    })()}

                    {/* Clear Button */}
                    {(filterEstate !== 'All' || filterPlot !== 'All' || filterDate !== 'All' || overviewRange.from || overviewRange.to) && (
                      <button
                        onClick={() => { setFilterEstate('All'); setFilterPlot('All'); setFilterDate('All'); setOverviewRange?.({ from: '', to: '' }); }}
                        className="text-xs font-bold text-green-700 hover:text-green-800 transition-colors flex items-center gap-1.5 px-3 py-2 bg-gray-50 hover:bg-gray-100 rounded-md"
                      >
                        <X size={14} /> Clear filters
                      </button>
                    )}
                  </div>
                </div>}

                {/* Subpage Contents */}
                {/* No estate in this service yet: one clear next step instead of empty figures and charts (owner, 24 Dec 2026) */}
                {activeAnalyticsSubpage === 'overview' && !kpiContext.loading && !plotsData.length && (
                  <EmptyState title="No farms in this service yet"
                    text="A farm appears here once its boundary is uploaded and this service is ticked for it. Then the figures and charts fill in after the first monitoring run."
                    action={<PrimaryButton onClick={() => handleSidebarClick('farm-data')}>Go to Farm data</PrimaryButton>} />
                )}
                {activeAnalyticsSubpage === 'overview' && (kpiContext.loading || plotsData.length > 0) && (
                  <div className="space-y-8">
                    {/* KPI cards: chosen per crop or service (dashboard/kpiCatalog.js) */}
                    <KpiCards serviceId={service?.id} cropType={cropType} ctx={kpiContext} trends={overviewTrends} />

                    {/* Charts chosen per crop or service (dashboard/charts/chartCatalog.js) */}
                    <OverviewCharts
                      charts={chartsFor(service?.id, cropType)}
                      landCover={landCover}
                      carbon={kpiContext.carbon}
                      trends={overviewTrends}
                      plots={plotsData}
                      classify={kpiContext.classify}
                      valueOf={blockValue}
                      primaryKey={kpiContext.primaryKey}
                      unitLabel={kpiContext.unitLabel}
                    />
                  </div>
                )}

                {activeAnalyticsSubpage === 'vigor-health' && (
                  <OverviewCharts
                    charts={healthChartsFor(service?.id, cropType)}
                    trends={overviewTrends}
                    plots={plotsData}
                    classify={kpiContext.classify}
                    valueOf={blockValue}
                    primaryKey={kpiContext.primaryKey}
                    unitLabel={kpiContext.unitLabel}
                  />
                )}

                {activeAnalyticsSubpage === 'moisture-et' && (
                  <OverviewCharts
                    charts={waterChartsFor(service?.id, cropType)}
                    trends={overviewTrends}
                    plots={plotsData}
                    classify={kpiContext.classify}
                    valueOf={blockValue}
                    primaryKey={kpiContext.primaryKey}
                    unitLabel={kpiContext.unitLabel}
                  />
                )}

                {activeAnalyticsSubpage === 'et-log' && (
                  <div className="space-y-10">
                    {/* Was a hardcoded table — fake dates (May 24-30, never
                        actually the current period) with every value as a
                        placeholder dash. No backend endpoint provides a
                        day-by-day ETo/Kc/ETa/deficit/soil-moisture history
                        (the water-demand endpoint only returns each plot's
                        current snapshot — see Water Management). Left as an
                        honest empty state rather than real-looking fake
                        rows until that endpoint exists. */}
                    <div className="bg-gray-50 p-8 rounded-2xl space-y-5">
                      <h3 className="text-base font-bold text-gray-900 flex items-center gap-2.5">
                        <Clock size={18} className="text-gray-600" />
                        Water the crop uses now, per plot {renderInfoTooltip("7-Day Evapotranspiration Historical Log")}</h3>
                      {waterDemandData && waterDemandData.length > 0 ? (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-gray-200 text-gray-600 font-semibold text-[11px]">
                                <th className="py-3 px-4">Plot</th>
                                <th className="py-3 px-4">Area (ha)</th>
                                <th className="py-3 px-4">Crop water use (mm per day)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                              {waterDemandData.map(p => (
                                <tr key={p.plot_id} className="hover:bg-gray-50/50">
                                  <td className="py-3 px-4 font-bold">{p.name}</td>
                                  <td className="py-3 px-4">{p.area_ha != null ? p.area_ha.toFixed(2) : '—'}</td>
                                  <td className="py-3 px-4">{p.etc_mm_day != null ? p.etc_mm_day.toFixed(2) : '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          <div className="text-[11px] text-gray-600 mt-3">
                            Each plot's estimated water use on the latest clear satellite image (crop greenness and the weather). A day-by-day record and a soil water balance are not calculated yet.
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl bg-white p-6 text-sm text-gray-600 text-center">
                          No crop water use measured yet. It appears after the next satellite monitoring run.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeAnalyticsSubpage === 'water-management' && (
                  <div className="space-y-6">
                    {waterDemandLoading && (
                      <div className="flex items-center gap-2 text-sm text-gray-600 font-semibold">
                        <RefreshCw size={14} className="animate-spin" /> Loading water demand data…
                      </div>
                    )}

                    {!waterDemandLoading && (!waterDemandData || waterDemandData.length === 0) && (
                      <div className="rounded-xl bg-gray-50 p-6 text-sm text-gray-600 text-center">
                        No crop water use measured yet. It appears after the next satellite monitoring run.
                      </div>
                    )}

                    {!waterDemandLoading && waterDemandData && waterDemandData.length > 0 && (() => {
                      const withEtc = waterDemandData.filter(p => p.etc_mm_day != null);
                      const avgEtc = withEtc.length
                        ? withEtc.reduce((sum, p) => sum + p.etc_mm_day, 0) / withEtc.length
                        : null;
                      const farm = waterDemandData[0];
                      return (
                        <>
                          {/* KPI cards */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="rounded-2xl p-4 bg-gray-50">
                              <div className="text-[11px] font-bold text-gray-600 mb-1">Average crop water use</div>
                              <div className="text-2xl font-bold text-gray-800">
                                {avgEtc != null ? `${avgEtc.toFixed(2)}` : '—'} <span className="text-xs font-semibold text-gray-600">mm/day</span>
                              </div>
                            </div>
                            <div className="rounded-2xl p-4 bg-gray-50">
                              <div className="text-[11px] font-bold text-gray-600 mb-1">Cumulative rainfall</div>
                              <div className="text-2xl font-bold text-gray-800">
                                {farm.cumulative_rainfall_mm != null ? farm.cumulative_rainfall_mm.toFixed(1) : '—'} <span className="text-xs font-semibold text-gray-600">mm</span>
                              </div>
                            </div>
                            <div className="rounded-2xl p-4 bg-gray-50">
                              <div className="text-[11px] font-bold text-gray-600 mb-1">Rain against crop water use</div>
                              <div className="text-2xl font-bold text-gray-800">
                                {farm.irrigation_efficiency != null ? `${(farm.irrigation_efficiency * 100).toFixed(0)}%` : '—'}
                              </div>
                              <div className="text-[11px] text-gray-600 mt-1">Rain received as a share of what the crop used over the period. Below 100%: the crop used more than fell as rain. This is not a measure of irrigation.</div>
                            </div>
                          </div>

                          {/* Per-plot ETc table */}
                          <div className="rounded-xl bg-gray-50 overflow-hidden">
                            <div className="px-4 py-3 border-b border-gray-100 text-xs font-bold text-gray-700">Crop water use per block</div>
                            <div className="max-h-80 overflow-y-auto">
                              <table className="w-full text-xs">
                                <thead className="bg-white text-gray-600 text-[11px]">
                                  <tr>
                                    <th className="text-left px-4 py-2">Plot</th>
                                    <th className="text-left px-4 py-2">Area (ha)</th>
                                    <th className="text-left px-4 py-2">Water use (mm per day)</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {waterDemandData.map(p => (
                                    <tr key={p.plot_id} className="border-t border-gray-50">
                                      <td className="px-4 py-2 font-semibold text-gray-700">{p.name}</td>
                                      <td className="px-4 py-2 text-gray-500">{p.area_ha != null ? p.area_ha.toFixed(2) : '—'}</td>
                                      <td className="px-4 py-2 text-gray-500">{p.etc_mm_day != null ? p.etc_mm_day.toFixed(2) : '—'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>

                          <div className="text-[11px] text-gray-600 px-1">
                            Crop water use is also a map layer: open the Map page and choose it in the layer list.
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}

                {activeAnalyticsSubpage === 'soil-nutrients' && (
                  <div className="space-y-10">
                    <div className="grid grid-cols-1 gap-8">
                      {/* Canopy signals (radar chart) */}
                      <div className="bg-gray-50 p-8 rounded-2xl space-y-5 max-w-3xl">
                        <h3 className="text-base font-bold text-gray-900 flex items-center gap-2.5">
                          <Sun size={18} className="text-green-600" />
                          Canopy signals {renderInfoTooltip("Nutrient Profiling")}</h3>
                        <p className="text-xs text-gray-500 -mt-2">Satellite signals for the selected date, scaled 0–100. They show canopy condition, not soil nutrients.</p>
                        <div className="h-[320px] flex items-center justify-center">
                          {!nutrientData.hasData ? <div className="text-sm text-gray-500 text-center px-6">No clear satellite image for this date yet. The signals appear once the monitoring pipeline has processed images for this farm.</div> : <Radar
                            data={nutrientData}
                            options={{
                              scales: { r: { angleLines: { display: false }, suggestedMin: 0, suggestedMax: 100, ticks: { display: false }, pointLabels: { font: { size: 11, weight: '600' } } } },
                              plugins: { legend: { display: false } }
                            }}
                          />}
                        </div>
                      </div>

                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* ══════════════════════════════════════════════════════════════
              MAP ANALYTICS
          ══════════════════════════════════════════════════════════════ */}
          {activeSidebarItem === 'intelligence-layers' && (
            <ParcelMapPage alerts={alerts} cropType={cropType} basemapAttribution={basemapAttribution} basemapMaxNativeZoom={basemapMaxNativeZoom} basemapUrl={basemapUrl} currentTileUrl={currentTileUrl} currentTileUrlB={currentTileUrlB} currentTimelineA={currentTimelineA} currentTimelineB={currentTimelineB} dashboardFilterKeys={dashboardFilterKeys} defaultMapCenter={defaultMapCenter} dynamicFilterValues={dynamicFilterValues} farmBoundary={farmBoundary} filterEstate={filterEstate} filteredPlotsData={filteredPlotsData} handlePlotClick={handlePlotClick} handleSplitDragStart={handleSplitDragStart} intelBoundariesOpacity={intelBoundariesOpacity} intelShowBoundaries={intelShowBoundaries} intelShowLayers={intelShowLayers} isCompareMode={isCompareMode} mapOpacity={mapOpacity} pixelTimeseries={pixelTimeseries} plotsData={plotsData} plotsDataA={plotsDataA} plotsDataB={plotsDataB} rasterOverlayBounds={rasterOverlayBounds} renderFloatingBasemapSelector={renderFloatingBasemapSelector} renderIntelPolygons={renderIntelPolygons} renderMapBottomPanel={renderMapBottomPanel} selectedIndex={selectedIndex} selectedPlot={selectedPlot} setDynamicFilterValues={setDynamicFilterValues} setIntelBoundariesOpacity={setIntelBoundariesOpacity} setIntelShowBoundaries={setIntelShowBoundaries} setIntelShowLayers={setIntelShowLayers} setMapOpacity={setMapOpacity} setSelectedPlot={setSelectedPlot} setShowRasterLayer={setShowRasterLayer} showRasterLayer={showRasterLayer} splitPosition={splitPosition} tileRefreshing={tileRefreshing} zarrBounds={zarrBounds} />
          )}

          {activeSidebarItem === 'crop-health' && (
            <CropHealthMapPage cropType={cropType} basemapAttribution={basemapAttribution} basemapMaxNativeZoom={basemapMaxNativeZoom} basemapUrl={basemapUrl} currentTileUrl={currentTileUrl} currentTileUrlB={currentTileUrlB} currentTimelineA={currentTimelineA} currentTimelineB={currentTimelineB} defaultMapCenter={defaultMapCenter} farmBoundary={farmBoundary} filterEstate={filterEstate} handleSplitDragStart={handleSplitDragStart} healthBoundariesOpacity={healthBoundariesOpacity} healthPlotsData={healthPlotsData} healthPlotsDataA={healthPlotsDataA} healthPlotsDataB={healthPlotsDataB} healthShowBoundaries={healthShowBoundaries} healthShowLayers={healthShowLayers} isCompareMode={isCompareMode} isOrg={isOrg} mapOpacity={mapOpacity} plotsData={plotsData} rasterOverlayBounds={rasterOverlayBounds} renderFloatingBasemapSelector={renderFloatingBasemapSelector} renderHealthPolygons={renderHealthPolygons} renderLegendCards={renderLegendCards} renderMapBottomPanel={renderMapBottomPanel} selectedIndex={selectedIndex} setHealthBoundariesOpacity={setHealthBoundariesOpacity} setHealthShowBoundaries={setHealthShowBoundaries} setHealthShowLayers={setHealthShowLayers} setMapOpacity={setMapOpacity} setShowRasterLayer={setShowRasterLayer} showRasterLayer={showRasterLayer} splitPosition={splitPosition} tileRefreshing={tileRefreshing} zarrBounds={zarrBounds} />
          )}

          {/* ══════════════════════════════════════════════════════════════
              CROP YIELD MAP VIEW
          ══════════════════════════════════════════════════════════════ */}
          {activeSidebarItem === 'crop-yield' && (
            <YieldMapPage cropType={cropType} basemapAttribution={basemapAttribution} basemapMaxNativeZoom={basemapMaxNativeZoom} basemapUrl={basemapUrl} currentTileUrl={currentTileUrl} currentTileUrlB={currentTileUrlB} currentTimelineA={currentTimelineA} currentTimelineB={currentTimelineB} defaultMapCenter={defaultMapCenter} farmBoundary={farmBoundary} filterEstate={filterEstate} handleSplitDragStart={handleSplitDragStart} isCompareMode={isCompareMode} mapOpacity={mapOpacity} plotsData={plotsData} rasterOverlayBounds={rasterOverlayBounds} renderFloatingBasemapSelector={renderFloatingBasemapSelector} renderMapBottomPanel={renderMapBottomPanel} renderYieldPolygons={renderYieldPolygons} selectedIndex={selectedIndex} setMapOpacity={setMapOpacity} setShowRasterLayer={setShowRasterLayer} setYieldBoundariesOpacity={setYieldBoundariesOpacity} setYieldShowBoundaries={setYieldShowBoundaries} setYieldShowLayers={setYieldShowLayers} showRasterLayer={showRasterLayer} splitPosition={splitPosition} tileRefreshing={tileRefreshing} yieldBoundariesOpacity={yieldBoundariesOpacity} yieldPlotsData={yieldPlotsData} yieldPlotsDataA={yieldPlotsDataA} yieldPlotsDataB={yieldPlotsDataB} yieldShowBoundaries={yieldShowBoundaries} yieldShowLayers={yieldShowLayers} zarrBounds={zarrBounds} />
          )}

          {activeSidebarItem === 'moisture-content' && (
            <WaterMapPage cropType={cropType} basemapAttribution={basemapAttribution} basemapMaxNativeZoom={basemapMaxNativeZoom} basemapUrl={basemapUrl} currentTileUrl={currentTileUrl} currentTileUrlB={currentTileUrlB} currentTimelineA={currentTimelineA} currentTimelineB={currentTimelineB} defaultMapCenter={defaultMapCenter} farmBoundary={farmBoundary} filterEstate={filterEstate} handleSplitDragStart={handleSplitDragStart} isCompareMode={isCompareMode} mapOpacity={mapOpacity} moistureBoundariesOpacity={moistureBoundariesOpacity} moisturePlotsData={moisturePlotsData} moisturePlotsDataA={moisturePlotsDataA} moisturePlotsDataB={moisturePlotsDataB} moistureShowBoundaries={moistureShowBoundaries} moistureShowLayers={moistureShowLayers} plotsData={plotsData} rasterOverlayBounds={rasterOverlayBounds} renderFloatingBasemapSelector={renderFloatingBasemapSelector} renderLegendCards={renderLegendCards} renderMapBottomPanel={renderMapBottomPanel} renderMoisturePolygons={renderMoisturePolygons} selectedIndex={selectedIndex} setMapOpacity={setMapOpacity} setMoistureBoundariesOpacity={setMoistureBoundariesOpacity} setMoistureShowBoundaries={setMoistureShowBoundaries} setMoistureShowLayers={setMoistureShowLayers} setShowRasterLayer={setShowRasterLayer} showRasterLayer={showRasterLayer} splitPosition={splitPosition} tileRefreshing={tileRefreshing} zarrBounds={zarrBounds} />
          )}

          {activeSidebarItem === 'land-restoration' && (
            <RestorationMapPage cropType={cropType} basemapAttribution={basemapAttribution} basemapMaxNativeZoom={basemapMaxNativeZoom} basemapUrl={basemapUrl} currentTileUrl={currentTileUrl} currentTileUrlB={currentTileUrlB} currentTimelineA={currentTimelineA} currentTimelineB={currentTimelineB} defaultMapCenter={defaultMapCenter} farmBoundary={farmBoundary} filterEstate={filterEstate} handleSplitDragStart={handleSplitDragStart} isCompareMode={isCompareMode} landCover={landCover} landCoverLoading={landCoverLoading} mapOpacity={mapOpacity} plotsData={plotsData} rasterOverlayBounds={rasterOverlayBounds} renderFloatingBasemapSelector={renderFloatingBasemapSelector} renderMapBottomPanel={renderMapBottomPanel} renderRestorePolygons={renderRestorePolygons} restorationPlotsData={restorationPlotsData} restorationPlotsDataA={restorationPlotsDataA} restorationPlotsDataB={restorationPlotsDataB} restoreBoundariesOpacity={restoreBoundariesOpacity} restoreShowBoundaries={restoreShowBoundaries} restoreShowLayers={restoreShowLayers} selectedIndex={selectedIndex} setMapOpacity={setMapOpacity} setRestoreBoundariesOpacity={setRestoreBoundariesOpacity} setRestoreShowBoundaries={setRestoreShowBoundaries} setRestoreShowLayers={setRestoreShowLayers} setShowRasterLayer={setShowRasterLayer} showRasterLayer={showRasterLayer} splitPosition={splitPosition} tileRefreshing={tileRefreshing} zarrBounds={zarrBounds} />
          )}

          {/* ══════════════════════════════════════════════════════════════
              ALERTS COMMAND CENTER
          ══════════════════════════════════════════════════════════════ */}
          {activeSidebarItem === 'block-summary' && (
            <BlockSummaryPage plotsData={plotsData} measures={blockMeasures} basemapUrl={basemapUrl} basemapAttribution={basemapAttribution} basemapMaxNativeZoom={basemapMaxNativeZoom}
              defaultMapCenter={defaultMapCenter} farmBoundary={farmBoundary} filterEstate={filterEstate} unitLabel={service?.unit || 'blocks'} />
          )}

          {activeSidebarItem === 'alerts' && (
            <AlertsPage
              alerts={alerts}
              places={plotsData}
              serviceId={service?.id}
              cropType={cropType}
              onAcknowledge={handleAcknowledgeAlert}
              onAcknowledgeAll={(ids) => ids.forEach(handleAcknowledgeAlert)}
              onLocate={(plotId) => { setActiveSidebarItem('intelligence-layers'); setSelectedPlot(plotId); }}
            />
          )}

          {/* ══════════════════════════════════════════════════════════════
              CLIMATE
          ══════════════════════════════════════════════════════════════ */}
          {/* ══════════════════════════════════════════════════════════════
              CLIMATE MAP VIEW
          ══════════════════════════════════════════════════════════════ */}
          {activeSidebarItem === 'climate' && (
            <WeatherPage setShowRasterLayer={setShowRasterLayer} setMapOpacity={setMapOpacity} cropType={cropType} basemapAttribution={basemapAttribution} basemapMaxNativeZoom={basemapMaxNativeZoom} basemapUrl={basemapUrl} climateBoundariesOpacity={climateBoundariesOpacity} climatePlotsData={climatePlotsData} climatePlotsDataA={climatePlotsDataA} climatePlotsDataB={climatePlotsDataB} climateShowBoundaries={climateShowBoundaries} climateShowLayers={climateShowLayers} currentTileUrl={currentTileUrl} currentTileUrlB={currentTileUrlB} currentTimelineA={currentTimelineA} currentTimelineB={currentTimelineB} defaultMapCenter={defaultMapCenter} farmBoundary={farmBoundary} filterEstate={filterEstate} handleSplitDragStart={handleSplitDragStart} isCompareMode={isCompareMode} mapOpacity={mapOpacity} plotsData={plotsData} rasterOverlayBounds={rasterOverlayBounds} renderClimatePolygons={renderClimatePolygons} renderFloatingBasemapSelector={renderFloatingBasemapSelector} renderMapBottomPanel={renderMapBottomPanel} selectedIndex={selectedIndex} setClimateBoundariesOpacity={setClimateBoundariesOpacity} setClimateShowBoundaries={setClimateShowBoundaries} setClimateShowLayers={setClimateShowLayers} showRasterLayer={showRasterLayer} splitPosition={splitPosition} tileRefreshing={tileRefreshing} zarrBounds={zarrBounds} />
          )}

          {/* ══════════════════════════════════════════════════════════════
              VERIFICATION
          ══════════════════════════════════════════════════════════════ */}
          {activeSidebarItem === 'analytics' && activeTab === 'verification' && (
            <VerificationPage plots={plotsData} serviceId={service?.id} onOpenData={(id) => { setDataFocus(id); setActiveTab('monitor'); setActiveSidebarItem('farm-data'); }} />
          )}

          {((isAiOnly && activeTab === 'reports') || (activeSidebarItem === 'analytics' && activeTab === 'reports')) && (
            <ReportBuilder
              plots={plotsDataA?.length ? plotsDataA : plotsData}
              loading={kpiContext?.loading}
              alerts={alerts}
              estates={estateOptions}
              tenant={tenant}
              orgName={tenantDisplayName}
              subject={service ? `${tenantDisplayName} ${service.title}` : isOrg ? tenantDisplayName : `${tenantDisplayName} ${cropLabel}`}
              serviceId={service?.id || (cropType ? `rs-${cropType}` : '')}
              cropType={cropType}
            />
          )}

          {/* ══════════════════════════════════════════════════════════════
              AI ASSISTANT
          ══════════════════════════════════════════════════════════════ */}
          {((isAiOnly && activeTab === 'ai-assistant') || (activeSidebarItem === 'analytics' && activeTab === 'ai-assistant')) && (
            <div className="flex flex-1 h-full min-h-0 bg-white overflow-hidden">
              {/* The history of conversations, as a chat assistant has it (owner, 25 Dec 2026) */}
              <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-gray-200 bg-white" aria-label="Conversations">
                <div className="p-3">
                  <button type="button" onClick={() => newConversation?.()}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] rounded-xl bg-[var(--brand-primary-dark)] px-3 text-sm font-semibold text-white hover:bg-[var(--brand-forest)]">
                    <Plus size={16} />New conversation
                  </button>
                </div>
                <p className="px-4 pb-1 text-xs font-semibold text-gray-600">History</p>
                <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-0.5">
                  {conversations.length === 0 && <p className="px-2 py-2 text-xs text-gray-500">Your conversations appear here.</p>}
                  {conversations.map((c) => (
                    <div key={c.id} className={`group flex items-center gap-1 rounded-xl ${c.id === conversationId ? 'bg-[var(--brand-primary-dark)] text-white' : 'text-gray-700 hover:bg-gray-50'}`}>
                      <button type="button" onClick={() => openConversation?.(c.id)} className="min-w-0 flex-1 px-3 py-2 text-left" title={c.title}>
                        <span className="block truncate text-sm font-medium">{c.title}</span>
                        <span className={`block text-[11px] ${c.id === conversationId ? 'text-white/75' : 'text-gray-500'}`}>{new Date(c.updated).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
                      </button>
                      <button type="button" onClick={() => deleteConversation?.(c.id)} aria-label={`Delete ${c.title}`} title="Delete"
                        className={`mr-1 rounded-lg p-1.5 opacity-0 group-hover:opacity-100 focus:opacity-100 ${c.id === conversationId ? 'text-white/80 hover:bg-white/10' : 'text-gray-500 hover:bg-gray-100'}`}><Trash2 size={14} /></button>
                    </div>
                  ))}
                </div>
              </aside>
              <div className="flex flex-col flex-1 min-w-0 h-full min-h-0">
              {/* The shared advisor chat; before the first question: the questions by topic and the what-ifs. */}
              <AdvisorChat
                messages={chatMessages.slice(1).map((m) => ({ role: m.sender === 'user' ? 'user' : 'assistant', text: m.text, followUps: m.followUps, error: m.error }))}
                busy={chatLoading}
                onAsk={(q) => handleChatSubmit(q)}
                onNew={() => newConversation?.()}
                groups={advisorSuggestions?.groups}
                suggestions={advisorSuggestions?.suggestions}
                about={[tenantDisplayName, service?.title || (cropLabel ? `${cropLabel} monitoring` : '')].filter(Boolean).join(' · ')}
                placeholder={['eudr-check', 'smallholder-eudr'].includes(service?.id) ? 'Ask about your plots, e.g. Which plots need a ground check?' : 'Ask about your farm, e.g. Which blocks are short of water this month?'}
                hideInput={scenarioFormOpen && chatMessages.length === 1}
                // No what-if builder in the EUDR services: their questions are about the checks run and the regulation.
                extra={['eudr-check', 'smallholder-eudr'].includes(service?.id) ? null : (
                  <ScenarioBuilder
                    cropType={isOrg ? null : cropType}
                    serviceId={service?.id}
                    estates={estateOptions}
                    onRun={(text, meta) => handleChatSubmit(text, meta)}
                    onFormOpen={setScenarioFormOpen}
                  />
                )}
              />
              </div>
            </div>
          )}

          {activeSidebarItem === 'check' && service?.check && (
            <CheckPage page={service.check} plots={plotsData} onOpenData={() => setActiveSidebarItem('farm-data')} />
          )}
          {activeSidebarItem === 'advice' && service?.advice && (
            <AdvicePage page={service.advice} alerts={alerts} onAsk={(q) => { setActiveSidebarItem('analytics'); setActiveTab('ai-assistant'); handleChatSubmit(q); }} />
          )}

          {activeSidebarItem === 'members' && <MembersPage onOpenForms={() => handleSidebarClick('forms')} onOpenAnswers={() => handleSidebarClick('submissions')} />}
          {activeSidebarItem === 'forms' && <FormsPage onOpenAnswers={(id) => { setAnswersForm(id); setActiveSidebarItem('submissions'); }} />}
          {activeSidebarItem === 'submissions' && <SubmissionsPage key={answersForm || 'all'} formId={answersForm} />}
          {activeSidebarItem === 'group-carbon' && <GroupCarbonPage />}
          {activeSidebarItem === 'eudr-passport' && <EudrPassportPage onOpen={(page) => handleSidebarClick(page)} />}
          {activeSidebarItem === 'screen' && <EudrBatchesPage service={service?.id} onOpen={(page) => handleSidebarClick(page)} />}
          {activeSidebarItem === 'farm-risk' && <FarmRiskPage />}
          {activeSidebarItem === 'carbon-balance' && <CarbonBalancePage service="carbon-estimator" />}
          {activeSidebarItem === 'group-balance' && <CarbonBalancePage service="carbon-groups" />}
          {activeSidebarItem === 'review' && <EudrReviewPage />}
          {/* Lots and shipments: switched off, traceability is our partners' work (owner, 4 Dec 2026). EudrLotsPage.jsx is kept. */}
          {activeSidebarItem === 'legality' && <EudrLegalityPage />}
          {activeSidebarItem === 'eudr-help' && <EudrHelpPage />}
          {activeSidebarItem === 'carbon-help' && <CarbonHelpPage service={service?.id} />}
          {activeSidebarItem === 'analytics' && activeTab === 'tasks' && <TasksPage service={service?.id} onNavigate={(page) => handleSidebarClick(page)} />}

          {activeSidebarItem === 'register' && service?.register && (
            <RegisterPage register={service.register} plots={plotsData} />
          )}

          {activeSidebarItem === 'farm-data' && (
            <FarmDataPage key={dataFocus || 'data'} cropType={isOrg ? null : cropType} serviceId={service?.id} plots={plots} initialDataset={dataFocus} />
          )}



          {activeSidebarItem === 'help' && (
            <CropGlossary entries={['eudr-check', 'smallholder-eudr', 'farm-risk'].includes(service?.id) ? [] : cropProfileEntries} extra={pageSet?.glossary}
              extraGroups={pageSet?.glossaryGroups}
              extraTitle={service ? `${service.title} words` : 'More words'} cropName={service ? service.title : isOrg ? '' : cropLabel} focusKey={glossaryFocus} />
          )}
        </main>
  );
}
