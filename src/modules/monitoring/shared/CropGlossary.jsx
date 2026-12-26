import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { TOOLTIP_DESCRIPTIONS } from './dashboard/constants/tooltipDescriptions';

/**
 * Crop glossary (docs/METHODS.md): where technical terms live.
 * Built per crop from the crop's own indices as served by the backend
 * (labels, notes and legend classes set by the admin), plus a catalogue
 * `glossary` list when the backend provides one. Each entry links the farmer
 * word shown on screen to its technical name. The glossary is a technical
 * place, so radar measures are named here (they are not named on plain screens).
 */
const GENERAL = [
  { key: 'block', group: 'farm', plain: 'Block', technical: 'Plot / field polygon', meaning: 'One area of your farm as drawn in the boundary file you registered.' },
  { key: 'estate', group: 'farm', plain: 'Estate', technical: 'Farm (site)', meaning: 'One location of your organisation, with its own boundary and blocks.' },
  { key: 'clear-view', group: 'how', plain: 'Clear view', technical: 'Cloud-free satellite image', meaning: 'A date when the satellite could see your farm without cloud. Figures on screen use clear views only.' },
  { key: 'compared-normal', group: 'how', plain: 'Compared with normal', technical: 'Deviation from the multi-year range for the same period', meaning: 'Whether a block is doing better or worse than it usually does at this time of year.' },
  { key: 'estimate', group: 'how', plain: 'Estimate', technical: 'Model output (uncalibrated unless stated)', meaning: 'A figure worked out from satellite signals, not measured on the ground. Shown as a range.' },
];
// The glossary by subject (owner, 24 Dec 2026: pages grouped by subject, few words, well designed).
const GROUPS = [
  ['readings', 'What the satellite measures', 'The measures behind the maps and charts, with how to read their colours.'],
  ['farm', 'Your farm', 'How your land is divided on screen.'],
  ['how', 'How the figures are made', 'What a figure on screen is based on.'],
  ['more', 'More words', ''],
];

// extraGroups: a service's own subjects ([id, title, text]) for its words (the carbon balance: frame, land, livestock…).
export default function CropGlossary({ entries, extra, cropName, focusKey, extraTitle = 'More words', extraGroups = null }) {
  const [q, setQ] = useState('');
  const items = useMemo(() => {
    const fromIndices = (entries || []).map(e => {
      const tech = TOOLTIP_DESCRIPTIONS[e.key?.toUpperCase?.()] || TOOLTIP_DESCRIPTIONS[e.key] || {};
      return {
        key: e.key,
        group: 'readings',
        plain: e.crop_label || e.label || e.title || e.key,
        technical: `${String(e.key).toUpperCase()}${tech.full ? ` (${tech.full})` : ''}`,
        meaning: e.notes || tech.desc || tech.description || '',
        detail: e.technical_note || '',
        classes: (e.legend || []).map(l => ({ label: l.label, color: l.color })),
      };
    });
    const fromCatalogue = (extra || []).map(g => ({ key: g.key || g.term, group: g.group || 'more', plain: g.plain || g.term, technical: g.technical || '',
      meaning: g.meaning || g.definition || '', why: g.why || '', how: g.how || [], example: g.example || '', source: g.source || '', classes: [] }));
    const seen = new Set();
    // A service with its own words and no satellite measures (EUDR, farm credit) shows only its own words.
    return [...fromIndices, ...fromCatalogue, ...(fromIndices.length || !fromCatalogue.length ? GENERAL : [])]
      .filter(i => (seen.has(i.key) ? false : seen.add(i.key)));
  }, [entries, extra]);
  const shown = items.filter(i => !q || `${i.plain} ${i.technical} ${i.meaning} ${i.why || ''} ${(i.how || []).join(' ')}`.toLowerCase().includes(q.toLowerCase()));
  // The service's own words first when it has no satellite measures (EUDR), named after the service; its own subjects
  // first when it has them (the carbon balance), then the satellite measures.
  const base = (entries || []).length ? GROUPS : [GROUPS[3], GROUPS[0], GROUPS[1], GROUPS[2]];
  const order = extraGroups?.length ? [...extraGroups, ...base] : base;
  const own = new Set((extraGroups || []).map(([id]) => id));
  // A service's own subjects keep the order of its list (the terms build on each other); the rest go A to Z.
  const groups = order.map(([id, title, text]) => ({ id, title: id === 'more' ? extraTitle : title, text,
    items: shown.filter(i => (i.group || 'more') === id).sort((a, b) => (own.has(id) ? 0 : a.plain.localeCompare(b.plain))) })).filter(g => g.items.length);

  useEffect(() => {
    if (!focusKey) return;
    const el = document.getElementById(`glossary-${focusKey}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [focusKey]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="w-full px-4 py-6 sm:px-6 lg:px-8 2xl:px-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex items-start gap-3">
            <BookOpen size={22} className="mt-1.5 shrink-0 text-[var(--brand-primary-dark)]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-3xl font-semibold text-gray-900 tracking-tight">Glossary{cropName ? `: ${cropName}` : ''}</h2>
              <p className="text-sm text-gray-600 mt-2 max-w-2xl">The words on your screens, what they mean, and the technical name behind each one.</p>
            </div>
          </div>
          <label className="flex items-center gap-2 px-3.5 min-h-[44px] rounded-xl border border-gray-300 bg-white w-full md:w-80">
            <Search size={16} className="text-gray-500" aria-hidden="true" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search the glossary" aria-label="Search the glossary" className="text-sm outline-none w-full bg-transparent" />
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)] gap-8 items-start">
          {/* The subjects, to jump to (wide screens) */}
          <nav aria-label="Subjects" className="hidden lg:block lg:sticky lg:top-6 space-y-1">
            {groups.map(g => (
              <a key={g.id} href={`#glossary-group-${g.id}`} className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">
                {g.title}<span className="text-xs font-normal text-gray-500 tabular-nums">{g.items.length}</span>
              </a>
            ))}
          </nav>

          <div className="space-y-10">
            {groups.map(g => (
              <section key={g.id} id={`glossary-group-${g.id}`} className="space-y-4 scroll-mt-6">
                <div>
                  <h3 className="font-display text-xl font-semibold text-gray-900">{g.title}</h3>
                  {g.text && <p className="text-sm text-gray-600 mt-1">{g.text}</p>}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
                  {g.items.map(i => (
                    <article key={i.key} id={`glossary-${i.key}`}
                      className={`rounded-2xl bg-gray-50 p-5 flex flex-col gap-2.5 scroll-mt-6 ${focusKey === i.key ? 'ring-2 ring-[var(--brand-primary-dark)]' : ''}`}>
                      <h4 className="font-display text-lg font-semibold text-gray-900">{i.plain}</h4>
                      {i.meaning && <p className="text-sm text-gray-700 leading-relaxed">{i.meaning}</p>}
                      {i.why && (
                        <p className="text-sm text-gray-700 leading-relaxed"><span className="font-semibold text-gray-900">Why it matters. </span>{i.why}</p>
                      )}
                      {i.how?.length > 0 && (
                        <div className="rounded-xl bg-white p-3.5">
                          <p className="text-xs font-semibold text-gray-900">How it is worked out</p>
                          <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[13px] text-gray-700 leading-relaxed">
                            {i.how.map((step) => <li key={step}>{step}</li>)}
                          </ol>
                        </div>
                      )}
                      {i.example && <p className="text-[13px] text-gray-700 leading-relaxed"><span className="font-semibold text-gray-900">Example. </span>{i.example}</p>}
                      {i.classes?.length > 0 && (
                        <div className="pt-1">
                          {/* The colour scale as one bar, its classes under it */}
                          <div className="flex h-2.5 overflow-hidden rounded-full" aria-hidden="true">
                            {i.classes.map(c => <span key={c.label} className="flex-1" style={{ background: c.color }} />)}
                          </div>
                          <div className="mt-1.5 flex justify-between gap-2 text-[11px] text-gray-600">
                            <span>{i.classes[0].label}</span>
                            {i.classes.length > 2 && <span className="text-center">{i.classes[Math.floor(i.classes.length / 2)].label}</span>}
                            <span className="text-right">{i.classes[i.classes.length - 1].label}</span>
                          </div>
                        </div>
                      )}
                      <p className="mt-auto pt-1 text-xs text-gray-500">Technical name: <span className="font-mono text-gray-700">{i.technical || '—'}</span></p>
                      {i.source && <p className="text-xs text-gray-500">Source: {i.source}</p>}
                      {i.detail && <p className="text-xs text-gray-500">For agronomists: {i.detail}</p>}
                    </article>
                  ))}
                </div>
              </section>
            ))}
            {groups.length === 0 && <p className="text-sm text-gray-600">No word matches your search.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

// Terms a view uses besides index measures (weather, alerts…)

