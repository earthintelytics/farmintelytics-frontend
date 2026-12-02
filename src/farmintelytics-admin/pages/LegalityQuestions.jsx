/**
 * EUDR legality questions (superadmin): every question the farmers and the API see, as data (rule no. 1). Edit the
 * wording, when a question shows, which answers flag or are critical, the documents that support it, and the date
 * counsel reviewed it. A question in use is switched off, never deleted. Backend: monitoring/admin_router/legality.py.
 */
import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { adminFetch } from '../../services/adminApi';

const input = 'w-full rounded-lg border border-gray-200 px-3 py-2 text-sm';
const list = (v) => (v || []).join(', ');
const split = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
const BLANK = { id: '', category: 'a', order: 100, text: '', help: '', response_type: 'yes_no', choices: [], show_if: {}, applies_to: {}, rules: {}, evidence: {}, if_missing: 'flag', legal_basis: '', active: true, reviewed_by_counsel_on: null };

function Editor({ q, cats, types, onClose, onSaved }) {
  const [f, setF] = useState({ ...q, choicesText: list(q.choices), flagText: list(q.rules?.flag_if), critText: list(q.rules?.critical_if),
    docText: list(q.evidence?.types), reqIfText: list(q.evidence?.required_if), commText: list(q.applies_to?.commodities) });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async () => {
    setErr('');
    if (!f.id.trim()) { setErr('Give the question an id, such as a5.'); return; }
    const body = {
      category: f.category, order: Number(f.order) || 0, text: f.text, help: f.help, response_type: f.response_type, choices: split(f.choicesText),
      show_if: f.show_if?.q ? { q: f.show_if.q, equals: f.show_if.equals || '' } : {}, applies_to: split(f.commText).length ? { commodities: split(f.commText) } : {},
      rules: { flag_if: split(f.flagText), critical_if: split(f.critText) },
      evidence: split(f.docText).length ? { types: split(f.docText), required: !!f.evidence?.required, required_if: split(f.reqIfText), needs_review: !!f.evidence?.needs_review } : {},
      if_missing: f.if_missing, legal_basis: f.legal_basis, active: !!f.active, reviewed_by_counsel_on: f.reviewed_by_counsel_on || null,
    };
    try { onSaved(await adminFetch(`/eudr-legality/questions/${encodeURIComponent(f.id.trim())}`, { method: 'PUT', body: JSON.stringify(body) })); } catch (e) { setErr(e.message); }
  };
  const ev = f.evidence || {};
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-white/80 p-5" onClick={onClose}>
      <div className="w-full max-w-2xl space-y-4 rounded-2xl border border-gray-200 bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-bold text-gray-900">{q.id ? `Question ${q.id}` : 'New question'}</h3>
        {err && <p className="text-sm text-red-700">{err}</p>}
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm">Id<input className={input} value={f.id} disabled={!!q.id} onChange={set('id')} /></label>
          <label className="text-sm">Category<select className={input} value={f.category} onChange={set('category')}>{Object.entries(cats).map(([k, v]) => <option key={k} value={k}>{k}: {v}</option>)}</select></label>
          <label className="text-sm">Order<input className={input} type="number" value={f.order} onChange={set('order')} /></label>
        </div>
        <label className="block text-sm">Question<textarea className={input} rows={2} value={f.text} onChange={set('text')} /></label>
        <label className="block text-sm">Help in plain words<textarea className={input} rows={2} value={f.help} onChange={set('help')} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Answer type<select className={input} value={f.response_type} onChange={set('response_type')}>{types.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
          <label className="text-sm">Not answered gives<select className={input} value={f.if_missing} onChange={set('if_missing')}><option value="flag">flag</option><option value="critical">critical</option><option value="none">nothing (optional)</option></select></label>
        </div>
        {f.response_type === 'choice' && <label className="block text-sm">Choices (comma between)<input className={input} value={f.choicesText} onChange={set('choicesText')} /></label>}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Answers that flag<input className={input} value={f.flagText} onChange={set('flagText')} placeholder="no" /></label>
          <label className="text-sm">Answers that are critical<input className={input} value={f.critText} onChange={set('critText')} placeholder="yes" /></label>
          <label className="text-sm">Show only when question<input className={input} value={f.show_if?.q || ''} onChange={(e) => setF({ ...f, show_if: { ...f.show_if, q: e.target.value } })} placeholder="a1" /></label>
          <label className="text-sm">…is answered<input className={input} value={f.show_if?.equals || ''} onChange={(e) => setF({ ...f, show_if: { ...f.show_if, equals: e.target.value } })} placeholder="yes" /></label>
        </div>
        <label className="block text-sm">Supporting documents (comma between)<input className={input} value={f.docText} onChange={set('docText')} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">A document is needed when the answer is<input className={input} value={f.reqIfText} onChange={set('reqIfText')} placeholder="yes" /></label>
          <label className="text-sm">Only for these crops (empty: all)<input className={input} value={f.commText} onChange={set('commText')} placeholder="cocoa, oil_palm" /></label>
        </div>
        <div className="flex flex-wrap gap-5 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={!!ev.required} onChange={(e) => setF({ ...f, evidence: { ...ev, required: e.target.checked } })} />A document is always needed</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={!!ev.needs_review} onChange={(e) => setF({ ...f, evidence: { ...ev, needs_review: e.target.checked } })} />A reviewer must check the document</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={!!f.active} onChange={set('active')} />In use</label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Legal basis<input className={input} value={f.legal_basis} onChange={set('legal_basis')} /></label>
          <label className="text-sm">Reviewed by counsel on<input className={input} type="date" value={f.reviewed_by_counsel_on || ''} onChange={set('reviewed_by_counsel_on')} /></label>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold">Cancel</button>
          <button type="button" onClick={save} className="rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white">Save</button>
        </div>
      </div>
    </div>
  );
}

export default function LegalityQuestions() {
  const [data, setData] = useState(null);
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => adminFetch('/eudr-legality/questions').then(setData).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  if (!data) return <p className="p-8 text-sm text-gray-500">{err || 'Loading…'}</p>;
  const reviewed = data.questions.filter((q) => q.reviewed_by_counsel_on).length;
  return (
    <div className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-gray-900">EUDR legality questions</h1>
          <p className="text-sm text-gray-600 max-w-3xl">What farmers, agents and API clients are asked for each plot (EUDR Article 2(40)). {reviewed} of {data.questions.length} reviewed by counsel. A question in use is switched off, never deleted, so old assessments keep their meaning.</p>
        </div>
        <button type="button" onClick={() => setEdit(BLANK)} className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white"><Plus size={15} />Add a question</button>
      </div>
      {err && <p className="text-sm text-red-700">{err}</p>}
      {Object.entries(data.categories).map(([k, name]) => {
        const qs = data.questions.filter((q) => q.category === k);
        if (!qs.length) return null;
        return (
          <section key={k} className="space-y-2">
            <h2 className="text-base font-bold text-gray-900">{k}: {name}</h2>
            <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
              <table className="w-full text-sm"><tbody className="divide-y divide-gray-100">
                {qs.map((q) => (
                  <tr key={q.id} className={q.active ? '' : 'text-gray-400'}>
                    <td className="px-4 py-2 font-mono text-xs">{q.id}</td>
                    <td className="px-4 py-2">{q.text}{!q.active && ' (off)'}</td>
                    <td className="px-4 py-2 text-gray-600">{q.response_type}</td>
                    <td className="px-4 py-2 text-gray-600 whitespace-nowrap">{q.reviewed_by_counsel_on ? `Counsel ${q.reviewed_by_counsel_on}` : 'Not reviewed'}</td>
                    <td className="px-4 py-2 text-right"><button type="button" onClick={() => setEdit(q)} aria-label="Edit" className="text-gray-500 hover:text-gray-900"><Pencil size={15} /></button></td>
                  </tr>
                ))}
              </tbody></table>
            </div>
          </section>
        );
      })}
      {edit && <Editor q={edit} cats={data.categories} types={data.types} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}
