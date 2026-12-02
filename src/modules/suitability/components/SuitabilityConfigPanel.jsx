import { useState } from 'react';
import { BANDS, buildInitialCustomConfig } from '../suitabilityConfig';
import { ChevronDown, ChevronUp, RotateCcw, Scale, AlertCircle, CheckCircle2 } from 'lucide-react';


const SuitabilityConfigPanel = ({
  factors,
  loading,
  mode,
  onModeChange,
  config,
  onChange,
  irrigated,
  validation,
  showErrors,
}) => {
  const [expandedId, setExpandedId] = useState(null);

  if (loading) {
    return (
      <div className="border-t border-gray-100 pt-5">
        <p className="text-xs text-gray-500">Loading crop suitability factors, weights, and thresholds…</p>
      </div>
    );
  }
  if (!Array.isArray(factors) || !factors.length) return null;

  const toggleFactor = (f) => {
    const nextSel = !config.selected[f.id];
    const nextWeights = { ...config.weights };
    if (nextSel && (!nextWeights[f.id] || Number(nextWeights[f.id]) <= 0)) {
      nextWeights[f.id] = Math.max(5, Math.round((f.default_weight || 0.1) * 100));
    }
    onChange({
      ...config,
      selected: { ...config.selected, [f.id]: nextSel },
      weights: nextWeights,
    });
  };

  const setWeight = (id, val) => {
    onChange({
      ...config,
      weights: { ...config.weights, [id]: val === '' ? '' : Number(val) },
    });
  };

  const setBandValue = (ruleKey, bandKey, idx, val) => {
    const prev = config.thresholds[ruleKey] || {};
    const pair = [...(prev[bandKey] || [0, 0])];
    pair[idx] = val === '' ? '' : Number(val);
    onChange({
      ...config,
      thresholds: {
        ...config.thresholds,
        [ruleKey]: { ...prev, [bandKey]: pair },
      },
    });
  };

  const autoBalance = () => {
    const active = factors.filter((f) => config.selected[f.id] && !(irrigated && f.climate));
    if (!active.length) return;
    const rawSum = active.reduce((s, f) => s + Math.max(0, Number(config.weights[f.id]) || 0), 0);
    const nextWeights = { ...config.weights };
    let running = 0;
    active.forEach((f, idx) => {
      if (idx === active.length - 1) {
        nextWeights[f.id] = Math.max(0.1, Math.round((100 - running) * 10) / 10);
      } else {
        const share = rawSum > 0
          ? (Math.max(0, Number(config.weights[f.id]) || 0) / rawSum) * 100
          : 100 / active.length;
        const rounded = Math.round(share * 10) / 10;
        nextWeights[f.id] = rounded;
        running += rounded;
      }
    });
    onChange({ ...config, weights: nextWeights });
  };

  const resetDefaults = () => {
    onChange(buildInitialCustomConfig(factors));
    setExpandedId(null);
  };

  const activeDefaultFactors = factors.filter((f) => f.default_selected && !(irrigated && f.climate));
  const weightOk = validation.weightSumPct >= 99 && validation.weightSumPct <= 101;

  return (
    <div className="border-t border-gray-100 pt-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-gray-900">Factors, weights &amp; thresholds</p>
          <p className="text-xs text-gray-500 mt-0.5">
            Run with FarmIntelytics agronomic defaults or select which factors to include and customize their AHP weights and S1–N bands.
          </p>
        </div>
      </div>

      {/* Default vs Custom selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {[
          {
            id: 'default',
            title: 'Use FarmIntelytics defaults',
            desc: 'Recommended FAO & IRHO bands with calibrated AHP weights',
          },
          {
            id: 'custom',
            title: 'Customize factors, weights & thresholds',
            desc: 'Choose included layers, adjust weights (100%), and edit S1–N ranges',
          },
        ].map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onModeChange(opt.id)}
            className={`text-left px-3.5 py-2.5 rounded-xl transition-colors ${
              mode === opt.id
                ? 'bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500/40'
                : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
            }`}
          >
            <span className="block text-sm font-medium text-gray-900">{opt.title}</span>
            <span className="block text-xs text-gray-500 mt-0.5">{opt.desc}</span>
          </button>
        ))}
      </div>

      {/* Default summary chips */}
      {mode === 'default' && (
        <div className="rounded-xl bg-gray-50/80 p-3 space-y-2">
          <p className="text-xs text-gray-600">
            Active default factors &amp; AHP weights:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {activeDefaultFactors.map((f) => (
              <span
                key={f.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white text-xs text-gray-800"
              >
                <span>{f.label}</span>
                <span className="text-emerald-700 font-medium">{Math.round(f.default_weight * 100)}%</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Custom editor */}
      {mode === 'custom' && (
        <div className="rounded-xl bg-gray-50/70 p-3.5 space-y-3">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-200/70">
            <div className="flex items-center gap-2 text-xs">
              {weightOk ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <CheckCircle2 size={14} /> Total weight: {validation.weightSumPct}%
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                  <AlertCircle size={14} /> Total weight: {validation.weightSumPct}% (must be 100%)
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={autoBalance}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-xs text-emerald-700 hover:bg-emerald-50 font-medium"
              >
                <Scale size={12} /> Balance to 100%
              </button>
              <button
                type="button"
                onClick={resetDefaults}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-xs text-gray-600 hover:bg-gray-100"
              >
                <RotateCcw size={12} /> Reset defaults
              </button>
            </div>
          </div>

          {/* Factor rows */}
          <div className="space-y-2">
            {factors.map((f) => {
              const isSelected = Boolean(config.selected[f.id]);
              const skippedByIrrigation = irrigated && f.climate;
              const isOpen = expandedId === f.id;
              const fErr = showErrors ? validation.fieldErrors[f.id] : null;
              const bands = config.thresholds[f.rule_key] || f.default_thresholds;

              return (
                <div
                  key={f.id}
                  className={`rounded-xl p-2.5 transition-colors ${
                    isSelected ? 'bg-white' : 'bg-gray-100/60 opacity-75'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2.5 cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleFactor(f)}
                        className="rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="text-xs font-medium text-gray-900 truncate">{f.label}</span>
                      <span className="text-[11px] text-gray-400">({f.unit})</span>
                      {skippedByIrrigation && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                          Irrigated (skipped)
                        </span>
                      )}
                    </label>

                    <div className="flex items-center gap-2 shrink-0">
                      {isSelected && !skippedByIrrigation && (
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] text-gray-500">Weight</span>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            step={1}
                            value={config.weights[f.id] ?? ''}
                            onChange={(e) => setWeight(f.id, e.target.value)}
                            className="w-16 px-2 py-1 text-xs text-right rounded-lg bg-gray-50 text-gray-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                          <span className="text-[11px] text-gray-500">%</span>
                        </div>
                      )}
                      {isSelected && (
                        <button
                          type="button"
                          onClick={() => setExpandedId(isOpen ? null : f.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-gray-600 hover:bg-gray-100"
                        >
                          <span>Thresholds</span>
                          {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </button>
                      )}
                    </div>
                  </div>

                  {fErr && <p className="text-[11px] text-red-600 mt-1.5 pl-6">{fErr}</p>}

                  {/* Editable S1 / S2 / S3 / N threshold ranges */}
                  {isSelected && isOpen && (
                    <div className="mt-2.5 pt-2.5 border-t border-gray-100 pl-6 space-y-2">
                      <p className="text-[11px] text-gray-500">
                        Valid range: {f.min}–{f.max} {f.unit}. Minimum must be less than or equal to maximum.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {BANDS.map(({ key, label, tone }) => (
                          <div key={key} className="flex items-center justify-between gap-2 bg-gray-50/80 rounded-lg px-2.5 py-1.5">
                            <span className={`text-[11px] font-medium ${tone}`}>{label}</span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={f.min}
                                max={f.max}
                                step={f.step || 'any'}
                                value={bands?.[key]?.[0] ?? ''}
                                onChange={(e) => setBandValue(f.rule_key, key, 0, e.target.value)}
                                className="w-16 px-1.5 py-0.5 text-xs text-right rounded bg-white text-gray-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                aria-label={`${f.label} ${key} min`}
                              />
                              <span className="text-[11px] text-gray-400">–</span>
                              <input
                                type="number"
                                min={f.min}
                                max={f.max}
                                step={f.step || 'any'}
                                value={bands?.[key]?.[1] ?? ''}
                                onChange={(e) => setBandValue(f.rule_key, key, 1, e.target.value)}
                                className="w-16 px-1.5 py-0.5 text-xs text-right rounded bg-white text-gray-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                aria-label={`${f.label} ${key} max`}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Summary validation errors */}
          {showErrors && !validation.valid && (
            <div className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700 space-y-1">
              {validation.errors.slice(0, 4).map((msg, i) => (
                <p key={i}>• {msg}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SuitabilityConfigPanel;
