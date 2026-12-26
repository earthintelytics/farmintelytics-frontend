import { KPI_DEFS, kpisFor } from './kpiCatalog';
import { FigureValue } from '../../../../components/page/PageKit';

// Each figure's colour says what it is about (owner, 24 Dec 2026: colour, never a faint wash); its trend line is the
// farm average of the last six months from the same readings as the charts (overviewTrends), when there is one.
const TONE = { area: '#2D6A2C', condition: '#3F8432', water: '#2563EB', alerts: '#D97706', carbon: '#034321', eudr: '#B42318', geolocation: '#475569', latest: '#475569' };
const TREND = { condition: ['ndvi', 'evi', 'fused_ndvi', 'crop_condition'], water: ['ndmi'] };

function Spark({ values, color }) {
  const v = values.filter((x) => x != null && !Number.isNaN(x));
  if (v.length < 3) return null;
  const W = 120, H = 32, lo = Math.min(...v), hi = Math.max(...v);
  const pts = v.map((x, i) => [2 + (i * (W - 4)) / (v.length - 1), H - 4 - ((x - lo) / (hi - lo || 1)) * (H - 8)]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true" className="shrink-0">
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r="3" fill={color} />
    </svg>
  );
}

/** The Overview figures for one crop or service, from real data only. */
const KpiCards = ({ serviceId, cropType, ctx, trends = {} }) => {
  const kpis = kpisFor(serviceId, cropType);
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 ${kpis.length >= 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'} gap-4`}>
      {kpis.map(({ id, label }) => {
        const def = KPI_DEFS[id];
        // Until the data has arrived a card shows Loading, never a result such as "0 of 0" or "not checked".
        const r = ctx.loading ? { missing: 'Loading…' } : def.compute(ctx);
        const tone = TONE[id] || '#2D6A2C';
        const series = (TREND[id] || []).map((k) => trends[k]).find((s) => s && s.length) || [];
        return (
          <div key={id} className="rounded-2xl bg-gray-50 p-5 flex flex-col gap-2">
            <p className="fi-tone text-sm font-semibold" style={{ color: tone }}>{label || def.label}</p>
            {r.missing ? (
              <>
                <p className="font-display text-3xl font-semibold text-gray-300">—</p>
                <p className="text-xs text-gray-500">{r.missing}</p>
              </>
            ) : (
              <>
                <div className="flex items-end justify-between gap-3">
                  <FigureValue value={r.value} base="text-3xl" className="min-w-0" />
                  <Spark values={series.map((p) => p.mean)} color={tone} />
                </div>
                {r.sub && <p className="text-xs text-gray-600">{r.sub}</p>}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default KpiCards;
