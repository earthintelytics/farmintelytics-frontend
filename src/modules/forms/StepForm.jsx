import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, MapPin, Satellite } from 'lucide-react';
import { isShown, typeInfo } from './fieldTypes';
import { Input } from './FormRenderer';
import CategoryBar, { sectionsOf } from './CategoryBar';
import { SectionHeading, SubHeading } from './LongForm';

const filled = (v) => !(v == null || v === '' || (Array.isArray(v) && v.length === 0));
const shown = (v) => (Array.isArray(v) ? (v[0] instanceof File ? v.map((f) => f.name).join(', ') : v.join(', ')) : v === 'yes' ? 'Yes' : v === 'no' ? 'No' : String(v));

/**
 * A form one group per screen, phone-first (the legality form from a farmer's link and in the field app; owner, 7 Dec
 * 2026): every question of the group on one page that scrolls, so Next is tapped once per group (six for the legality
 * form). A follow-up question opens right under the answer that needs it ("Yes" opens the proof, "No" opens what to
 * give instead) and closes again if the answer changes. Nothing is asked twice: the register's facts are shown, not
 * asked; answers already given come filled in and are left out unless the person wants to see them.
 */
/**
 * Coded answers first (owner, 11 Dec 2026). When the choices do not cover a case, the person explains in their own
 * words and the AI suggests the coded answers of this category; the person ticks the ones to use. Nothing counts until
 * it is ticked and the form is saved; our decision tree then judges the coded answers as always.
 */
function Explain({ section, answers, onExplain, other, onApply }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState(null);
  const [picked, setPicked] = useState({});
  const max = 1000;
  const shown = open || other;
  const read = async () => {
    setBusy(true); setOut(null);
    try {
      const r = await onExplain(section, text, answers);
      setOut(r);
      setPicked(Object.fromEntries((r.suggestions || []).map((x) => [x.field, true])));
    } catch (e) { setOut({ suggestions: [], message: e.message }); }
    setBusy(false);
  };
  if (!shown) {
    return <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-green-800 hover:underline">Not covered by the choices? Explain in your own words</button>;
  }
  const use = () => {
    const chosen = Object.fromEntries((out?.suggestions || []).filter((x) => picked[x.field]).map((x) => [x.field, x.value]));
    onApply({ ...chosen, [`_explain_${section}`]: text.trim() });
    setOut({ suggestions: [], message: `${Object.keys(chosen).length} answer${Object.keys(chosen).length === 1 ? '' : 's'} filled in from your explanation: check them above.` });
  };
  return (
    <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
      <div>
        <p className="text-sm font-semibold text-gray-900">{other ? 'You chose "Other": explain in your own words' : 'Explain in your own words'}</p>
        <p className="text-xs text-gray-600 mt-0.5">We read it and suggest the answers above; you choose which to use. Your words are kept with the farm's record.</p>
      </div>
      <textarea className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm outline-none focus:border-green-700" rows={4} maxLength={max}
        value={text} onChange={(e) => setText(e.target.value)} placeholder="For example: the land was given to my father by the village chief in 1998; we have a letter from the chief." />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-gray-500">{text.length.toLocaleString()} / {max.toLocaleString()}</span>
        <button type="button" onClick={read} disabled={busy || !text.trim()} className="rounded-xl bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Reading…' : 'Suggest answers'}</button>
      </div>
      {out?.suggestions?.length > 0 && (
        <div className="space-y-2">
          {out.suggestions.map((x) => (
            <label key={x.field} className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-green-700" checked={!!picked[x.field]} onChange={(e) => setPicked({ ...picked, [x.field]: e.target.checked })} />
              <span className="min-w-0"><span className="block text-gray-600">{x.question}</span><span className="block font-semibold text-gray-900">{x.value === 'yes' ? 'Yes' : x.value === 'no' ? 'No' : x.value}</span>{x.why && <span className="block text-xs text-gray-500">{x.why}</span>}</span>
            </label>
          ))}
          <button type="button" onClick={use} className="rounded-xl border border-green-700 px-4 py-2 text-sm font-semibold text-green-800">Use the ticked answers</button>
        </div>
      )}
      {out?.message && <p className="text-sm text-gray-700">{out.message}</p>}
    </div>
  );
}

export default function StepForm({ fields, answers, onChange, known = {}, parcel = null, onSubmit, submitting = false,
  submitLabel = 'Send answers', footer = null, error = '', wide = false, onExplain = null }) {
  // wide: the website (owner, 9 Dec 2026): a form view, one category a page, wider on a desktop, still centred.
  const width = wide ? 'max-w-5xl' : 'max-w-2xl';
  const [at, setAt] = useState(0);
  const [showKnown, setShowKnown] = useState(false);
  const top = useRef(null);

  // Pages: one per group (a top-level heading); each item a question, the subsection it sits under, and its proof.
  const pages = useMemo(() => {
    const out = [];
    let page = null;
    let sub = null;
    const open = (section) => { page = { section, items: [] }; out.push(page); sub = null; };
    fields.forEach((f) => {
      if (typeInfo(f.type).noAnswer) {
        if (f.subsection) sub = f; else open(f);
        return;
      }
      if (f.doc_for) return;
      if (!isShown(f, answers)) return;
      if (!showKnown && filled(known[f.id]) && answers[f.id] === known[f.id]) return;
      if (!page) open(null);
      const doc = fields.find((d) => d.doc_for && d.doc_for === f.qid && isShown(d, answers));
      page.items.push({ field: f, doc, sub });
    });
    return out.filter((p) => p.items.length);
  }, [fields, answers, known, showKnown]);

  const summary = at >= pages.length;
  const page = pages[Math.min(at, pages.length - 1)];
  // Each new page starts at its top.
  useEffect(() => { top.current?.scrollIntoView?.({ block: 'start' }); }, [at]);

  const knownCount = Object.keys(known).filter((k) => filled(known[k])).length;
  const set = (id, v) => onChange({ ...answers, [id]: v });
  const next = () => setAt((i) => Math.min(i + 1, pages.length));
  const back = () => setAt((i) => Math.max(i - 1, 0));

  const head = (
    <div className="space-y-3">
      {parcel && (
        <div className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm">
          <p className="font-semibold text-gray-900 flex items-center gap-2"><MapPin size={15} className="text-green-700" />{parcel.label}</p>
          <p className="text-gray-600 mt-1">{[parcel.crop, parcel.area_ha ? `${parcel.area_ha} ha` : ''].filter(Boolean).join(' · ') || 'From the register'}</p>
          <p className="text-xs text-gray-500 mt-2 flex items-start gap-1.5"><Satellite size={13} className="mt-0.5 shrink-0" />The farmer, the parcel and the boundary come from the register, and the forest questions from the satellite check: they are not asked here.</p>
        </div>
      )}
      {knownCount > 0 && (
        <button type="button" onClick={() => { setShowKnown(!showKnown); setAt(0); }} className="text-sm font-semibold text-green-800 hover:underline text-left">
          {showKnown ? 'Hide the questions already answered' : `${knownCount} already answered: left out. Show them to change one`}
        </button>
      )}
    </div>
  );

  if (!pages.length) return <div className={`mx-auto w-full ${width} space-y-4`}>{head}<p className="text-sm text-gray-600">Nothing left to answer.</p></div>;

  if (summary) {
    // Every answer by category, each one tap away from its page (owner, 11 Dec 2026: the summary reads like the form).
    const groups = pages.map((p, i) => ({ i, name: p.section ? (p.section.short || p.section.label.replace(/^\d+\.\s*/, '')) : 'Questions',
      rows: p.items.filter(({ field: f }) => filled(answers[f.id])).map(({ field: f }) => f) })).filter((g) => g.rows.length);
    const count = groups.reduce((n, g) => n + g.rows.length, 0);
    return (
      <div ref={top} className={`mx-auto w-full ${width} space-y-6 scroll-mt-4`}>
        {head}
        <div>
          <h2 className="font-display text-2xl font-bold text-gray-900">Check and send</h2>
          <p className="text-sm text-gray-600 mt-1">{count} answers. Tap one to change it.</p>
        </div>
        {groups.map((g) => (
          <section key={g.i} className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-gray-700">{g.name}</h3>
            <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white">
              {g.rows.map((f) => (
                <li key={f.id}>
                  <button type="button" className="flex w-full items-start justify-between gap-4 px-4 py-3 text-left hover:bg-gray-50" onClick={() => setAt(g.i)}>
                    <span className="min-w-0">
                      <span className="block text-sm text-gray-600">{f.label}</span>
                      <span className="block text-sm font-semibold text-gray-900 break-words">{shown(answers[f.id])}</span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-green-800">Change</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {footer}
        {error && <p className="text-sm text-red-800 bg-red-50 rounded-xl px-4 py-3">{error}</p>}
        <div className="sticky bottom-0 z-20 flex gap-3 border-t border-gray-200 bg-white py-3 shadow-[0_-12px_24px_-18px_rgba(0,0,0,0.45)]">
          <button type="button" onClick={back} className="inline-flex items-center gap-2 rounded-xl border border-gray-300 px-4 py-3.5 text-sm font-semibold text-gray-800"><ArrowLeft size={17} />Back</button>
          <button type="button" onClick={() => onSubmit(answers)} disabled={submitting} className="flex-1 py-3.5 rounded-xl text-base font-semibold text-white bg-green-700 hover:bg-green-800 active:bg-green-800 disabled:opacity-50">
            {submitting ? 'Sending…' : submitLabel}
          </button>
        </div>
      </div>
    );
  }

  const answeredHere = page.items.filter((s) => filled(answers[s.field.id])).length;
  // The whole form's progress, for the thin bar under the categories.
  const asked = fields.filter((f) => !typeInfo(f.type).noAnswer && !f.doc_for && isShown(f, answers));
  const doneAll = asked.filter((f) => filled(answers[f.id])).length;
  const pct = asked.length ? Math.round((doneAll / asked.length) * 100) : 0;
  const nextName = pages[at + 1]?.section ? (pages[at + 1].section.short || pages[at + 1].section.label.replace(/^\d+\.\s*/, '')) : '';
  // Desktop (wide): the question on the left, the answer on the right; a phone keeps one column.
  const cols = wide ? 'md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-8' : '';
  return (
    <div ref={top} className={`mx-auto w-full ${width} space-y-6 scroll-mt-4`}>
      {at === 0 && head}
      {/* The six categories stay on top while the page scrolls: any of them is one tap back or forward. */}
      <div className="sticky top-0 z-20 -mx-1 space-y-2 bg-white px-1 pb-3 pt-2">
        <CategoryBar sections={sectionsOf(fields, answers)} current={page.section?.id}
          onPick={(id) => { const i = pages.findIndex((p) => p.section?.id === id); if (i >= 0) setAt(i); }} />
        <div className="flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Answered">
            <div className="h-full rounded-full bg-green-700 transition-all" style={{ width: `${pct}%` }} />
          </div>
          <span className="shrink-0 text-xs tabular-nums text-gray-500">{doneAll} of {asked.length} answered</span>
        </div>
      </div>
      {page.section && <div className="pt-1"><SectionHeading label={page.section.label} help={page.section.help} /></div>}
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Part {at + 1} of {pages.length} · {answeredHere} of {page.items.length} answered here</p>
      <div className="space-y-4">
        {page.items.map(({ field: f, doc, sub }, i) => {
          const done = filled(answers[f.id]);
          return (
            <div key={f.id} className="space-y-3">
              {sub && sub !== page.items[i - 1]?.sub && <div className="pt-2"><SubHeading label={sub.label} /></div>}
              <div className={`rounded-2xl bg-white p-4 sm:p-5 transition-colors ${done ? '' : ''}`}>
                <div className={cols}>
                  <div className="flex min-w-0 gap-3">
                    <span className={`mt-0.5 w-6 shrink-0 text-right text-sm font-semibold tabular-nums ${done ? 'text-green-700' : 'text-gray-400'}`} aria-hidden="true">
                      {done ? <Check size={16} className="ml-auto" /> : `${i + 1}.`}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold leading-snug text-gray-900 break-words">{f.label}</p>
                      {f.help && <p className="mt-1 text-sm leading-relaxed text-gray-500">{f.help}</p>}
                    </div>
                  </div>
                  <div className={`mt-3 ${wide ? 'md:mt-0' : ''} ${wide ? '' : 'pl-9'}`}>
                    <Input field={f} value={answers[f.id]} onChange={(v) => set(f.id, v)} />
                    {doc && (
                      <div className="mt-3 space-y-2 rounded-xl bg-gray-50 p-3">
                        <p className="text-xs font-bold uppercase tracking-wide text-green-900">Proof</p>
                        <p className="text-sm font-semibold text-gray-900">{doc.label}</p>
                        {doc.help && <p className="text-xs text-gray-600">{doc.help}</p>}
                        <Input field={doc} value={answers[doc.id]} onChange={(v) => set(doc.id, v)} />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {onExplain && page.section && (
        <Explain key={page.section.id} section={page.section.id} answers={answers} onExplain={onExplain}
          other={page.items.some(({ field: f }) => answers[f.id] === 'Other')}
          onApply={(picked) => onChange({ ...answers, ...picked })} />
      )}
      {/* The bar stays at the foot of the screen, solid and lifted (owner, 25 Dec 2026); Back only after the first part. */}
      <div className="sticky bottom-0 z-20 flex items-center gap-3 border-t border-gray-200 bg-white py-3 shadow-[0_-12px_24px_-18px_rgba(0,0,0,0.45)]">
        {at > 0 && <button type="button" onClick={back} className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-3.5 text-sm font-semibold text-gray-800 hover:bg-gray-50"><ArrowLeft size={17} />Back</button>}
        <button type="button" onClick={next} className="flex-1 py-3.5 rounded-xl text-base font-semibold text-white bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-forest)] inline-flex items-center justify-center gap-2">
          {at === pages.length - 1 ? <><Check size={17} />Check and send</> : <>Next: {nextName || `part ${at + 2}`}<ArrowRight size={17} /></>}
        </button>
      </div>
    </div>
  );
}
