import { Lock } from 'lucide-react';
import { isShown, typeInfo } from './fieldTypes';
import { Input } from './FormRenderer';
import CategoryBar, { sectionsOf } from './CategoryBar';

const filled = (v) => !(v == null || v === '' || (Array.isArray(v) && v.length === 0));

/**
 * A form on one scrolling page (owner, 6 Dec 2026): the legality form on the EUDR checks page, for one plot or for a
 * whole upload. Sections and subsections are headings; a question's proof sits right under it once it is answered
 * "Yes"; a document already on file is listed, and a new one is added to it. The save bar stays at the bottom.
 */
export default function LongForm({ fields, answers, onChange, known = {}, onSubmit, submitting = false, submitLabel = 'Save',
  readOnly = false, error = '', footer = null }) {
  const set = (id, v) => onChange({ ...answers, [id]: v });
  const asked = fields.filter((f) => !typeInfo(f.type).noAnswer && !f.doc_for && isShown(f, answers));
  const done = asked.filter((f) => filled(answers[f.id])).length;

  const rows = [];
  // A heading shows only when a question under it is shown (a subsection ends at the next heading, a section at the next section).
  const visible = (f) => !typeInfo(f.type).noAnswer && !f.doc_for && isShown(f, answers);
  const hasQuestions = (i) => {
    for (let j = i + 1; j < fields.length; j += 1) {
      const g = fields[j];
      if (typeInfo(g.type).noAnswer && (fields[i].subsection || !g.subsection)) return false;
      if (visible(g)) return true;
    }
    return false;
  };
  fields.forEach((f, i) => {
    if (typeInfo(f.type).noAnswer) {
      if (!hasQuestions(i)) return;
      rows.push(f.subsection
        ? <h4 key={f.id} className="pt-1 text-xs font-semibold uppercase tracking-wide text-gray-500">{f.label}</h4>
        : (
          <div key={f.id} id={`form-${f.id}`} className="scroll-mt-28 pt-5 first:pt-0 border-t border-gray-100 first:border-0">
            <h3 className="font-display text-base font-semibold text-gray-900">{f.label}</h3>
            {f.help && <p className="text-xs text-gray-500 mt-1">{f.help}</p>}
          </div>
        ));
      return;
    }
    if (f.doc_for || !isShown(f, answers)) return;
    const doc = fields.find((d) => d.doc_for && d.doc_for === f.qid && isShown(d, answers));
    const onFile = doc && Array.isArray(known[doc.id]) ? known[doc.id] : [];
    rows.push(
      <div key={f.id} className="space-y-1.5">
        <div className={f.type === 'yes_no' ? 'flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5' : 'space-y-1.5'}>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-gray-900 flex items-start gap-2">
              {f.source === 'eudr' ? null : <span className="mt-0.5 shrink-0 text-xs font-semibold text-gray-500 border border-gray-200 rounded-full px-2">Yours</span>}
              <span>{f.label}{f.required ? <span className="text-red-700"> *</span> : null}</span>
            </p>
            {f.help && <p className="mt-0.5 text-xs text-gray-500">{f.help}</p>}
          </div>
          {readOnly
            ? <p className="text-sm text-gray-800">{filled(answers[f.id]) ? String(answers[f.id]) : '—'}</p>
            : <div className={f.type === 'yes_no' ? 'shrink-0' : ''}><Input field={f} value={answers[f.id]} onChange={(v) => set(f.id, v)} /></div>}
        </div>
        {doc && (
          <div className="ml-0 sm:ml-4 space-y-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
            <p className="text-sm font-semibold text-gray-900">{doc.label}</p>
            {doc.help && <p className="text-xs text-gray-500">{doc.help}</p>}
            {onFile.length > 0 && <p className="text-xs text-gray-600">On file: {onFile.map((d) => d.name).join(', ')}</p>}
            {!readOnly && <Input field={doc} value={onFile.length && answers[doc.id] === known[doc.id] ? [] : answers[doc.id]} onChange={(v) => set(doc.id, v)} />}
          </div>
        )}
      </div>,
    );
  });

  const sections = sectionsOf(fields, answers);
  const go = (id) => document.getElementById(`form-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      {sections.length > 1 && <div className="sticky top-0 z-10 -mx-1 bg-white px-1 py-2"><CategoryBar sections={sections} onPick={go} /></div>}
      {rows}
      {footer}
      {error && <p className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}
      <div className="sticky bottom-0 -mx-1 px-1 py-3 bg-white border-t border-gray-200 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600">{done} of {asked.length} answered</p>
        {readOnly
          ? <p className="text-sm text-gray-600 flex items-center gap-1.5"><Lock size={14} />Signed: the auditor reopens it to change it.</p>
          : (
            <button type="button" onClick={() => onSubmit(answers)} disabled={submitting}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-green-700 active:bg-green-800 disabled:opacity-50">
              {submitting ? 'Saving…' : submitLabel}
            </button>
          )}
      </div>
    </div>
  );
}
