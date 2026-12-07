import { useMemo, useState } from 'react';
import { ArrowLeft, Check, MapPin, Satellite } from 'lucide-react';
import { isShown, typeInfo } from './fieldTypes';
import { Input } from './FormRenderer';

const filled = (v) => !(v == null || v === '' || (Array.isArray(v) && v.length === 0));
const shown = (v) => (Array.isArray(v) ? (v[0] instanceof File ? v.map((f) => f.name).join(', ') : v.join(', ')) : v === 'yes' ? 'Yes' : v === 'no' ? 'No' : String(v));

/**
 * A form one question per screen, phone-first (the legality form in the portal, from a farmer's link and in the field
 * app). Nothing is asked twice: the register's facts are shown, not asked; answers already given come filled in and
 * are skipped unless the person wants to see them; "Yes" opens the proof on the same screen, "No" moves on.
 */
export default function StepForm({ fields, answers, onChange, known = {}, parcel = null, onSubmit, submitting = false,
  submitLabel = 'Send answers', footer = null, error = '' }) {
  const [at, setAt] = useState(0);
  const [showKnown, setShowKnown] = useState(false);

  // Each step: a question, the heading it sits under, and its proof (a document field for the same question).
  const steps = useMemo(() => {
    const out = [];
    let section = null;
    let sub = null;
    fields.forEach((f) => {
      if (typeInfo(f.type).noAnswer) {
        if (f.subsection) sub = f; else { section = f; sub = null; }
        return;
      }
      if (f.doc_for) return;
      if (!isShown(f, answers)) return;
      if (!showKnown && filled(known[f.id]) && answers[f.id] === known[f.id]) return;
      const doc = fields.find((d) => d.doc_for && d.doc_for === f.qid && isShown(d, answers));
      out.push({ field: f, doc, section, sub });
    });
    return out;
  }, [fields, answers, known, showKnown]);

  const knownCount = Object.keys(known).filter((k) => filled(known[k])).length;
  const summary = at >= steps.length;
  const step = steps[Math.min(at, steps.length - 1)];
  const set = (id, v) => onChange({ ...answers, [id]: v });
  const next = () => setAt((i) => Math.min(i + 1, steps.length));
  const back = () => setAt((i) => Math.max(i - 1, 0));

  const pick = (v) => {
    const after = { ...answers, [step.field.id]: v };
    onChange(after);
    // "No" (or any answer without proof to add) moves on by itself.
    const doc = fields.find((d) => d.doc_for && d.doc_for === step.field.qid && isShown(d, after));
    if (step.field.type === 'yes_no' && !doc) setTimeout(next, 150);
  };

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
        <button type="button" onClick={() => { setShowKnown(!showKnown); setAt(0); }} className="text-sm font-semibold text-green-800 hover:underline">
          {showKnown ? 'Hide the questions already answered' : `${knownCount} already answered: skipped. Show them to change one`}
        </button>
      )}
    </div>
  );

  if (!steps.length && !summary) return <div className="space-y-4">{head}<p className="text-sm text-gray-600">Nothing left to answer.</p></div>;

  if (summary) {
    const done = fields.filter((f) => !typeInfo(f.type).noAnswer && isShown(f, answers) && filled(answers[f.id]));
    return (
      <div className="space-y-5">
        {head}
        <div>
          <h2 className="font-display text-xl font-semibold text-gray-900">Check and send</h2>
          <p className="text-sm text-gray-600 mt-1">{done.length} answers. Tap one to change it.</p>
        </div>
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
          {done.map((f) => (
            <li key={f.id}>
              <button type="button" className="w-full text-left px-4 py-3 hover:bg-gray-50"
                onClick={() => { const i = steps.findIndex((s) => s.field.id === f.id || s.doc?.id === f.id); if (i >= 0) setAt(i); else { setShowKnown(true); setAt(0); } }}>
                <p className="text-xs text-gray-500">{f.label}</p>
                <p className="text-sm font-medium text-gray-900">{shown(answers[f.id])}</p>
              </button>
            </li>
          ))}
        </ul>
        {footer}
        {error && <p className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}
        <div className="sticky bottom-0 z-10 flex gap-3 border-t border-gray-100 bg-white py-3">
          <button type="button" onClick={back} className="px-5 py-3.5 rounded-xl border border-gray-300 text-base font-semibold text-gray-800">Back</button>
          <button type="button" onClick={() => onSubmit(answers)} disabled={submitting} className="flex-1 py-3.5 rounded-xl text-base font-semibold text-white bg-green-700 active:bg-green-800 disabled:opacity-50">
            {submitting ? 'Sending…' : submitLabel}
          </button>
        </div>
      </div>
    );
  }

  const f = step.field;
  return (
    <div className="space-y-5">
      {at === 0 && head}
      <div className="space-y-2">
        <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden"><div className="h-full bg-green-700" style={{ width: `${Math.round((at / steps.length) * 100)}%` }} /></div>
        <p className="text-xs text-gray-500">{[step.section?.label, step.sub?.label].filter(Boolean).join(' › ')}{step.section ? ' · ' : ''}{at + 1} of {steps.length}</p>
        {step.section?.help && at === steps.findIndex((s) => s.section === step.section) && <p className="text-xs text-gray-500">{step.section.help}</p>}
      </div>
      <div className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-gray-900 leading-snug break-words">{f.label}</h2>
        {f.help && <p className="text-sm text-gray-600">{f.help}</p>}
        {f.type === 'yes_no'
          ? <Input field={f} value={answers[f.id]} onChange={pick} />
          : <Input field={f} value={answers[f.id]} onChange={(v) => set(f.id, v)} />}
        {step.doc && (
          <div className="space-y-2 pt-2">
            <p className="text-sm font-semibold text-gray-900">{step.doc.label}</p>
            {step.doc.help && <p className="text-xs text-gray-500">{step.doc.help}</p>}
            <Input field={step.doc} value={answers[step.doc.id]} onChange={(v) => set(step.doc.id, v)} />
          </div>
        )}
      </div>
      <div className="sticky bottom-0 z-10 flex items-center gap-3 border-t border-gray-100 bg-white py-3">
        <button type="button" onClick={back} disabled={at === 0} aria-label="Back" className="p-3.5 rounded-xl border border-gray-300 text-gray-800 disabled:opacity-30"><ArrowLeft size={18} /></button>
        <button type="button" onClick={next} className="px-4 py-3.5 text-sm font-semibold text-gray-600">Skip</button>
        <button type="button" onClick={next} className="flex-1 py-3.5 rounded-xl text-base font-semibold text-white bg-green-700 active:bg-green-800 inline-flex items-center justify-center gap-2">
          {at === steps.length - 1 ? <><Check size={17} />Review</> : 'Next'}
        </button>
      </div>
    </div>
  );
}
