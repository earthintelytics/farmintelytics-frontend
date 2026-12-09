import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, MapPin, Satellite } from 'lucide-react';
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
export default function StepForm({ fields, answers, onChange, known = {}, parcel = null, onSubmit, submitting = false,
  submitLabel = 'Send answers', footer = null, error = '', wide = false }) {
  // wide: the website (owner, 9 Dec 2026): a form view, one category a page, wider on a desktop, still centred.
  const width = wide ? 'max-w-4xl' : 'max-w-2xl';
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
    const done = fields.filter((f) => !typeInfo(f.type).noAnswer && isShown(f, answers) && filled(answers[f.id]));
    return (
      <div ref={top} className={`mx-auto w-full ${width} space-y-5 scroll-mt-4`}>
        {head}
        <div>
          <h2 className="font-display text-xl font-semibold text-gray-900">Check and send</h2>
          <p className="text-sm text-gray-600 mt-1">{done.length} answers. Tap one to change it.</p>
        </div>
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
          {done.map((f) => (
            <li key={f.id}>
              <button type="button" className="w-full text-left px-4 py-3 hover:bg-gray-50"
                onClick={() => { const i = pages.findIndex((p) => p.items.some((s) => s.field.id === f.id || s.doc?.id === f.id)); if (i >= 0) setAt(i); else { setShowKnown(true); setAt(0); } }}>
                <p className="text-xs text-gray-500">{f.label}</p>
                <p className="text-sm font-medium text-gray-900 break-words">{shown(answers[f.id])}</p>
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

  const answeredHere = page.items.filter((s) => filled(answers[s.field.id])).length;
  return (
    <div ref={top} className={`mx-auto w-full ${width} space-y-5 scroll-mt-4`}>
      {at === 0 && head}
      {/* The six categories stay on top while the page scrolls: any of them is one tap back or forward. */}
      <div className="sticky top-0 z-20 -mx-1 space-y-1 bg-white px-1 pb-2 pt-1">
        <CategoryBar sections={sectionsOf(fields, answers)} current={page.section?.id}
          onPick={(id) => { const i = pages.findIndex((p) => p.section?.id === id); if (i >= 0) setAt(i); }} />
        <p className="text-xs text-gray-500">Part {at + 1} of {pages.length} · {answeredHere} of {page.items.length} answered</p>
      </div>
      {page.section && <SectionHeading label={page.section.label} help={page.section.help} />}
      <div className="space-y-4">
        {page.items.map(({ field: f, doc, sub }, i) => (
          <div key={f.id} className="space-y-2.5">
            {sub && sub !== page.items[i - 1]?.sub && <SubHeading label={sub.label} />}
            <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-3.5">
              <div className={'space-y-2'}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900 leading-snug break-words">{f.label}</p>
                  {f.help && <p className="mt-0.5 text-xs text-gray-500">{f.help}</p>}
                </div>
                <div><Input field={f} value={answers[f.id]} onChange={(v) => set(f.id, v)} /></div>
              </div>
              {doc && (
                <div className="space-y-2 border-t border-gray-100 pt-3">
                  <p className="text-sm font-semibold text-gray-900">{doc.label}</p>
                  {doc.help && <p className="text-xs text-gray-500">{doc.help}</p>}
                  <Input field={doc} value={answers[doc.id]} onChange={(v) => set(doc.id, v)} />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="sticky bottom-0 z-10 flex items-center gap-3 border-t border-gray-100 bg-white py-3">
        <button type="button" onClick={back} disabled={at === 0} aria-label="Back" className="p-3.5 rounded-xl border border-gray-300 text-gray-800 disabled:opacity-30"><ArrowLeft size={18} /></button>
        <button type="button" onClick={next} className="flex-1 py-3.5 rounded-xl text-base font-semibold text-white bg-green-700 active:bg-green-800 inline-flex items-center justify-center gap-2">
          {at === pages.length - 1 ? <><Check size={17} />Check and send</> : `Next: part ${at + 2} of ${pages.length}`}
        </button>
      </div>
    </div>
  );
}
