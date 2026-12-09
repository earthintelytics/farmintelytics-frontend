/**
 * "Legality" (EUDR pages): was the crop produced under the laws of the country (EUDR Art. 2(40), categories a to h)?
 * One assessment per plot or member parcel: answered one question per screen (a phone works), with photos or PDFs
 * of documents; an admin of the organisation verifies, rejects or accepts "not applicable", then signs. The due
 * diligence report (PDF, JSON) carries the plot's satellite EUDR check, its ground review and the legality findings.
 * Backend: monitoring/router/eudr_legality.py. Questions are edited by the superadmin (admin: EUDR legality questions).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Download, FileText, PenLine, RotateCcw, Send, Trash2, Upload, X } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { API_BASE } from '../../services/apiBase';
import { redirectToTenantSignIn } from '../../services/session';
import { PageHeader, Card, ErrorNote, EmptyState, PrimaryButton, SecondaryButton, Field, StatusPill, PageLoader } from '../../components/page/PageKit';
import { inputCls } from '../../components/page/useLoader';
import { useConfirm } from '../../components/ConfirmProvider';
import LegalityBulkImport from './LegalityBulkImport';
import InfoTip from './InfoTip';
import StepForm from '../forms/StepForm';
import { typeInfo } from '../forms/fieldTypes';

const TONE = { pass: 'good', na: 'neutral', verify: 'info', flag: 'warning', critical: 'critical' };
const WORD = { pass: 'Pass', na: 'Not applicable', verify: 'Verification required', flag: 'Flag', critical: 'Critical' };
const Outcome = ({ value }) => (value ? <StatusPill tone={TONE[value]}>{WORD[value] || value}</StatusPill> : <StatusPill>Not started</StatusPill>);
const day = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const auth = () => ({ Authorization: `Bearer ${localStorage.getItem('fi_token') || ''}` });

async function saveFile(path, name) {
  const r = await fetch(`${API_BASE}${path}`, { headers: auth() });
  if (r.status === 401 && !localStorage.getItem('fi_admin_token')) { redirectToTenantSignIn(); throw new Error('Your session has ended. Sign in again.'); }
  if (!r.ok) throw new Error(r.status === 409 ? 'The deforestation check of this upload is still running: the verdicts come when it has finished.' : 'The report could not be made.');
  const url = URL.createObjectURL(await r.blob());
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function DocLink({ path }) {
  const open = async () => {
    const r = await fetch(`${API_BASE}/eudr/legality/file?path=${encodeURIComponent(path)}`, { headers: auth() });
    if (r.ok) window.open(URL.createObjectURL(await r.blob()), '_blank', 'noopener');
  };
  return <button type="button" onClick={open} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline"><FileText size={14} />Open</button>;
}

/** One question on its own screen: big answer buttons, documents, "does not apply". */
// base: /eudr/legality/{id} for one plot, /eudr/screen/{job}/legality for every plot of an upload (answered once).
function QuestionScreen({ q, base, upload, locked, onSaved, onBack, onNext, index, total }) {
  const cur = q.answer || {};
  const [value, setValue] = useState(cur.value ?? '');
  const [note, setNote] = useState(cur.note || '');
  const [na, setNa] = useState(!!cur.na_reason);
  const [naReason, setNaReason] = useState(cur.na_reason || '');
  const [doc, setDoc] = useState({ document_type: q.evidence?.types?.[0] || '', issuer: '', reference: '', valid_until: '' });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const types = q.evidence?.types || [];
  const [wantDoc, setWantDoc] = useState(false);
  // Does this answer need a document? "Yes" to a right usually does; "No" usually does not, and moves on at once.
  // The rule is kept on the server; it says only that a document is asked for this question, and why after saving.
  const needsDoc = (v) => !!q.evidence?.asked && v != null && v !== '';
  const options = q.response_type === 'yes_no' ? [['yes', 'Yes'], ['no', 'No']] : (q.choices || []).map((c) => [c, c]);

  const save = async (next, picked = value) => {
    setBusy(true); setErr('');
    try {
      const evidence = [];
      if (file) {
        const form = new FormData();
        form.append('file', file);
        const up = await serviceCall('/eudr/legality/file', { method: 'POST', form, quiet: true });
        evidence.push({ ...doc, file_path: up.file_path });
      }
      const out = await serviceCall(`${base}/answers/${q.id}`, { method: 'PUT', quiet: true,
        body: { value: na ? null : (picked === '' ? null : picked), note, na_reason: na ? naReason : '', evidence } });
      setFile(null);
      onSaved(out);
      if (next) onNext();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const pick = (v) => { setValue(v); if (!locked && !na && !file && !needsDoc(v)) save(true, v); };
  const showDoc = !locked && (needsDoc(value) || wantDoc);

  return (
    <Card className="p-5 sm:p-8 space-y-6 max-w-2xl">
      <div className="flex items-center justify-between gap-3 text-sm text-gray-500">
        <span>{q.category_name}{q.subcategory ? ` › ${q.subcategory}` : ''} · question {index + 1} of {total}{upload ? ` · for all ${upload} plots` : ''}</span>
        <Outcome value={q.outcome} />
      </div>
      <div className="space-y-2">
        <h3 className="text-xl font-bold text-gray-900 leading-snug">{q.text}</h3>
        {q.help && <p className="text-sm text-gray-600">{q.help}</p>}
        {cur.review?.state === 'rejected' ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><b>Rejected by {cur.review.by}:</b> {cur.review.note} Change the answer or add the missing document; it goes back to the reviewer.</p>
        ) : q.why && q.outcome && q.outcome !== 'pass' && <p className="text-sm text-gray-700">{q.why}</p>}
      </div>
      {err && <ErrorNote message={err} />}

      {!na && (options.length ? (
        <div className={`grid gap-3 ${q.response_type === 'yes_no' ? 'grid-cols-2' : 'sm:grid-cols-2'}`}>
          {options.map(([v, l]) => (
            <button key={v} type="button" disabled={locked || busy} onClick={() => pick(v)}
              className={`min-h-14 rounded-xl border px-4 py-3 text-left text-base font-semibold ${String(value).toLowerCase() === String(v).toLowerCase() ? 'border-green-700 bg-green-50 text-green-900' : 'border-gray-200 bg-white text-gray-800 hover:border-gray-300'}`}>{l}</button>
          ))}
        </div>
      ) : (
        <input className={inputCls} disabled={locked} type={q.response_type === 'number' ? 'number' : q.response_type === 'date' ? 'date' : 'text'} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Your answer" />
      ))}

      {!locked && (
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={na} onChange={(e) => setNa(e.target.checked)} />{upload ? 'This does not apply to these plots' : 'This does not apply to this plot'}
        </label>
      )}
      {na && <Field label="Why it does not apply" hint="A reviewer must accept the reason."><input className={inputCls} disabled={locked} value={naReason} onChange={(e) => setNaReason(e.target.value)} /></Field>}

      {(cur.evidence || []).length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-gray-800">Documents</p>
          {cur.evidence.map((e) => (
            <div key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-700">
              <span className="font-medium">{e.document_type || 'Document'}</span>{e.issuer && <span>{e.issuer}</span>}{e.reference && <span>No. {e.reference}</span>}
              {e.file_path && <DocLink path={e.file_path} />}
              {!locked && <button type="button" onClick={async () => onSaved(await serviceCall(upload ? `${base}/answers/${q.id}/evidence?file_path=${encodeURIComponent(e.file_path || '')}` : `${base}/answers/${q.id}/evidence/${e.id}`, { method: 'DELETE', quiet: true }))} className="text-gray-500 hover:text-red-700" aria-label="Remove the document"><X size={14} /></button>}
            </div>
          ))}
        </div>
      )}
      {!locked && !showDoc && types.length > 0 && (
        <button type="button" onClick={() => setWantDoc(true)} className="text-sm font-semibold text-green-800 hover:underline">Add a document</button>
      )}
      {showDoc && (
        <div className="space-y-3 rounded-xl border border-gray-200 p-4">
          <p className="text-sm font-semibold text-gray-800">{needsDoc(value) ? 'Upload the document that shows it' : 'Add a document'}{upload ? ' (it goes with every plot of the upload)' : ''}</p>
          <p className="text-xs text-gray-500">Take a photo of each page or choose a PDF. No document? Say what else shows it in the note.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="What it is">
              <select className={inputCls} value={doc.document_type} onChange={(e) => setDoc({ ...doc, document_type: e.target.value })}>
                {types.map((t) => <option key={t} value={t}>{t}</option>)}<option value="Other">Other</option>
              </select>
            </Field>
            <Field label="Photo or PDF"><input type="file" accept="image/*,application/pdf" className={inputCls} onChange={(e) => setFile(e.target.files?.[0] || null)} /></Field>
            <Field label="Issued by"><input className={inputCls} value={doc.issuer} onChange={(e) => setDoc({ ...doc, issuer: e.target.value })} /></Field>
            <Field label="Number"><input className={inputCls} value={doc.reference} onChange={(e) => setDoc({ ...doc, reference: e.target.value })} /></Field>
            <Field label="Valid until"><input type="date" className={inputCls} value={doc.valid_until} onChange={(e) => setDoc({ ...doc, valid_until: e.target.value })} /></Field>
          </div>
        </div>
      )}
      <Field label="Note (optional)"><textarea rows={2} className={inputCls} disabled={locked} value={note} onChange={(e) => setNote(e.target.value)} /></Field>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SecondaryButton onClick={onBack} disabled={busy || index === 0}><ArrowLeft size={15} />Back</SecondaryButton>
        {locked ? <PrimaryButton onClick={onNext}>Next<ArrowRight size={15} /></PrimaryButton>
          : <PrimaryButton onClick={() => save(true)} disabled={busy}>{busy ? 'Saving…' : index + 1 === total ? 'Save' : 'Save and next'}<ArrowRight size={15} /></PrimaryButton>}
      </div>
    </Card>
  );
}

function ReviewActions({ q, base, onSaved }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const act = async (state) => {
    setBusy(true); setErr('');
    try { onSaved(await serviceCall(`${base}/review/${q.id}`, { method: 'POST', quiet: true, body: { state, note: reason } })); setReason(''); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const ans = q.answer || {};
  return (
    <div className="flex flex-wrap items-center gap-2 pt-2">
      {ans.na_reason ? <SecondaryButton onClick={() => act('na_accepted')} disabled={busy}><Check size={14} />Accept: does not apply</SecondaryButton>
        : <SecondaryButton onClick={() => act('verified')} disabled={busy}><Check size={14} />Verified</SecondaryButton>}
      <input className={`${inputCls} max-w-xs`} placeholder="Reason to reject" value={reason} onChange={(e) => setReason(e.target.value)} />
      <SecondaryButton onClick={() => act('rejected')} disabled={busy || !reason.trim()}><X size={14} />Reject</SecondaryButton>
      {ans.review && <button type="button" onClick={() => act('clear')} className="text-sm text-gray-500 hover:underline">Undo review</button>}
      {err && <span className="text-sm text-red-700">{err}</span>}
    </div>
  );
}

/** The final verdict of every plot of an upload, as CSV, JSON or PDF (answers by section, documents attached). */
export function VerdictDownloads({ job, onError }) {
  const get = (fmt) => saveFile(`/eudr/screen/${job}/verdicts?format=${fmt}`, `eudr_verdicts_${String(job).slice(0, 8)}.${fmt}`).catch((e) => onError(e.message));
  return (
    <>
      <SecondaryButton onClick={() => get('pdf')}><Download size={15} />Final verdicts (PDF)</SecondaryButton>
      <SecondaryButton onClick={() => get('csv')}><Download size={15} />CSV</SecondaryButton>
      <SecondaryButton onClick={() => get('json')}><Download size={15} />JSON</SecondaryButton>
    </>
  );
}

/** The organisation's own questions (its legality form) for a whole upload, one per screen, after ours. Saved for
 * every plot; files go up first. Map fields are left out: the plots come from the file. */
function OwnQuestions({ base, fields, initial, plots, onSaved, onBack }) {
  const [answers, setAnswers] = useState(initial || {});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const send = async (final) => {
    setBusy(true); setErr('');
    try {
      const body = {};
      for (const f of fields) {
        if (f.type === 'section' || !(f.id in final)) continue;
        const v = final[f.id];
        if (Array.isArray(v) && v[0] instanceof File) {
          const docs = [];
          for (const file of v) {
            const form = new FormData();
            form.append('file', file);
            const up = await serviceCall('/eudr/legality/file', { method: 'POST', form, quiet: true });
            docs.push({ file_path: up.file_path, name: file.name, document_type: f.label });
          }
          body[f.id] = docs;
        } else body[f.id] = v;
      }
      onSaved(await serviceCall(`${base}/own`, { method: 'PUT', quiet: true, body: { answers: body } }));
      onBack();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <Card className="p-5 max-w-lg">
      <StepForm fields={fields} answers={answers} onChange={setAnswers} onSubmit={send} submitting={busy} error={err}
        submitLabel={`Save for all ${plots} plots`} />
    </Card>
  );
}

/** One plot's legality assessment: questions one per screen, documents, the auditor's review and sign-off, the DDR.
 * uploadJob: the questions of a whole upload, answered once for all its plots (owner, 4 Dec 2026). */
export function Assessment({ id, uploadJob, onBack }) {
  const [a, setA] = useState(null);
  const [step, setStep] = useState(null);     // index of the question on screen, or null for the summary
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [signNote, setSignNote] = useState('');
  const base = uploadJob ? `/eudr/screen/${uploadJob}/legality` : `/eudr/legality/${id}`;
  useEffect(() => { serviceCall(base).then(setA).catch((e) => setErr(e.message)); }, [base]);
  const asked = useMemo(() => (a?.questions || []).filter((q) => q.response_type !== 'auto'), [a]);
  // The organisation's own questions (uploads only); map fields are not asked, the plots come from the file.
  const own = useMemo(() => (a?.own_fields || []).filter((f) => !typeInfo(f.type).geo), [a]);
  const ownCount = own.filter((f) => f.type !== 'section').length;
  if (!a) return err ? <ErrorNote message={err} /> : <PageLoader />;
  const locked = a.status === 'signed';
  const readOnly = locked || a.can_answer === false;   // the auditor reviews; staff answer
  const saved = (out) => setA((prev) => ({ ...prev, ...out, can_review: prev?.can_review, can_answer: prev?.can_answer }));
  const act = async (what, body) => {
    setBusy(what); setErr('');
    try { saved(await serviceCall(`${base}/${what}`, { method: 'POST', quiet: true, body: body || {} })); } catch (e) { setErr(e.message); }
    setBusy('');
  };
  const pct = a.progress.asked ? Math.round((100 * a.progress.answered) / a.progress.asked) : 0;
  const sat = a.satellite || {};

  return (
    <div className="space-y-6">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-800 hover:underline"><ArrowLeft size={15} />{uploadJob ? 'Back to the upload' : 'All assessments'}</button>
      <PageHeader title={uploadJob ? `Legality: ${a.label}` : a.label}
        text={uploadJob ? `Answered once for all ${a.plots} plots of this upload; ${a.plots_signed} signed. A single plot can still be changed from the upload's table.`
          : `${a.commodity || 'Crop not given'} · ${a.status_word}${a.signed_at ? ` by ${a.signed_by} on ${day(a.signed_at)}` : ''}`}
        actions={<div className="flex flex-wrap gap-2">
          {uploadJob ? <VerdictDownloads job={uploadJob} onError={setErr} /> : <>
            <SecondaryButton onClick={() => saveFile(`/eudr/legality/${a.id}/ddr.pdf`, `due_diligence_report_${a.subject_id}.pdf`).catch((e) => setErr(e.message))}><Download size={15} />Report (PDF)</SecondaryButton>
            <SecondaryButton onClick={() => saveFile(`/eudr/legality/${a.id}/ddr.json`, `due_diligence_report_${a.subject_id}.json`).catch((e) => setErr(e.message))}><Download size={15} />JSON</SecondaryButton>
          </>}
        </div>} />
      {a.skipped?.length > 0 && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Not done on {a.skipped.length} plot{a.skipped.length > 1 ? 's' : ''}: {a.skipped.slice(0, 3).map((s) => `${s.plot} (${s.why})`).join('; ')}</p>}
      {err && <ErrorNote message={err} />}

      {a.verdict && (
        <Card className={`p-5 space-y-3 border ${a.verdict.ready ? 'border-green-200' : 'border-amber-200'}`}>
          <p className={`text-base font-semibold ${a.verdict.ready ? 'text-[var(--brand-primary-dark)]' : 'text-gray-900'}`}>{a.verdict.summary} <InfoTip section="verdict" text="Ready only when every layer passes: location, deforestation, each legality section, and the third-party auditor's signature." /></p>
          {a.verdict.reasons.length > 0 && (
            <ol className="space-y-2 text-sm">
              {a.verdict.reasons.map((r, i) => (
                <li key={i} className="flex flex-wrap gap-x-2">
                  <span className="font-semibold text-gray-900">{r.layer}{r.section ? ` › ${r.section}` : ''}</span>
                  <Outcome value={r.outcome} />
                  <span className="text-gray-700">{r.question ? `${r.question}: ` : ''}{r.why}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="text-xs text-gray-500">The plot goes layer by layer: location, deforestation, each legality section, then the auditor's sign-off. Ready only when nothing stops it.</p>
        </Card>
      )}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <span className="text-sm text-gray-600">Legality result</span><Outcome value={a.result} />
          <span className="text-sm text-gray-600">Satellite check</span>
          <span className="text-sm font-semibold text-gray-900">{sat.status ? `${sat.status}${sat.checked_at ? ` (${day(sat.checked_at)})` : ''}` : 'Not checked yet'}</span>
          {sat.ground_review && <span className="text-sm text-gray-700">Ground review: {sat.ground_review.decision}</span>}
        </div>
        <div>
          <div className="h-2 rounded-full bg-gray-100 overflow-hidden"><div className="h-full bg-green-700" style={{ width: `${pct}%` }} /></div>
          <p className="mt-1 text-sm text-gray-600">{a.progress.answered} of {a.progress.asked} answered</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!readOnly && <PrimaryButton onClick={() => setStep(Math.max(0, asked.findIndex((q) => !q.answer)))}><PenLine size={15} />{a.progress.answered ? 'Continue answering' : 'Start answering'}</PrimaryButton>}
          {step !== null && <SecondaryButton onClick={() => setStep(null)}>Summary</SecondaryButton>}
          {a.status === 'draft' && !readOnly && <SecondaryButton onClick={() => act('submit')} disabled={!!busy}><Send size={15} />Send for review</SecondaryButton>}
          {a.status === 'signed' && a.can_review && <SecondaryButton onClick={() => act('reopen')} disabled={!!busy}><RotateCcw size={15} />Reopen</SecondaryButton>}
        </div>
      </Card>

      {uploadJob && step === null && a.progress.asked > 0 && a.progress.answered >= a.progress.asked && (
        <Card className="p-5 space-y-3 border border-green-200">
          <p className="text-base font-semibold text-gray-900">Every question is answered for all {a.plots} plots.</p>
          <p className="text-sm text-gray-700">{a.status === 'draft' ? 'Send it to your third-party auditor, who checks the documents and signs. ' : ''}The final verdict of every plot (location, deforestation, each legality section, sign-off) is ready to download.</p>
          <div className="flex flex-wrap gap-2">
            {a.status === 'draft' && !readOnly && <PrimaryButton onClick={() => act('submit')} disabled={!!busy}><Send size={15} />Send for review</PrimaryButton>}
            <VerdictDownloads job={uploadJob} onError={setErr} />
          </div>
        </Card>
      )}
      {uploadJob && ownCount > 0 && step === null && !readOnly && (
        <Card className="p-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-700"><span className="font-semibold text-gray-900">Your own questions</span>: {Object.keys(a.own_answers || {}).length} of {ownCount} answered. Kept with every plot and printed in the report and the CSV; they do not decide legality.</p>
          <SecondaryButton onClick={() => setStep('own')}><PenLine size={15} />Answer your own questions</SecondaryButton>
        </Card>
      )}
      {step === 'own' ? (
        <OwnQuestions base={base} fields={own} initial={a.own_answers} plots={a.plots} onSaved={saved} onBack={() => setStep(null)} />
      ) : step !== null && asked[step] ? (
        <QuestionScreen key={asked[step].id} q={asked[step]} base={base} upload={uploadJob ? a.plots : 0} locked={readOnly} index={step} total={asked.length} onSaved={saved}
          onBack={() => setStep(Math.max(0, step - 1))} onNext={() => setStep(step + 1 < asked.length ? step + 1 : (uploadJob && ownCount > 0 && !readOnly ? 'own' : null))} />
      ) : (
        <>
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-gray-900">By category</h3>
            <Card className="overflow-x-auto">
              <table className="w-full text-sm"><tbody className="divide-y divide-gray-100">
                {a.categories.map((c) => (
                  <tr key={c.category}><td className="px-5 py-3 font-semibold text-gray-900">{c.name}{!c.counts && <span className="ml-2 text-xs font-normal text-gray-500">not legality</span>}</td>
                    <td className="px-5 py-3"><Outcome value={c.outcome} /></td>
                    <td className="px-5 py-3 text-gray-600">{c.critical ? `${c.critical} critical` : ''}{c.critical && c.flags ? ', ' : ''}{c.flags ? `${c.flags} to fix` : ''}</td></tr>
                ))}
              </tbody></table>
            </Card>
          </section>
          <section className="space-y-4">
            <h3 className="text-lg font-bold text-gray-900">Every answer, group by group</h3>
            {(a.sections || []).map((s) => (
              <Card key={s.code} className="overflow-x-auto">
                <div className="flex flex-wrap items-center gap-3 px-5 pt-4">
                  <p className="text-base font-semibold text-gray-900">{s.name}</p><Outcome value={s.outcome} />
                  {s.law && <span className="text-xs text-gray-500">{s.law}</span>}
                  {!s.counts && <span className="text-xs text-gray-500">information, not legality</span>}
                </div>
                {s.subsections.map((sub) => (
                  <div key={sub.name} className="px-5 pb-4">
                    <p className="pt-3 pb-1 text-sm font-semibold text-gray-700">{sub.name}</p>
                    <table className="w-full text-sm">
                      <thead><tr className="text-left text-xs text-gray-500"><th className="py-1.5 pr-3 font-medium w-2/5">Question</th><th className="py-1.5 pr-3 font-medium">Answer</th><th className="py-1.5 pr-3 font-medium">Result</th><th className="py-1.5 pr-3 font-medium">Documents</th><th /></tr></thead>
                      <tbody className="divide-y divide-gray-100">
                        {sub.questions.map((sq) => {
                          const q = a.questions.find((x) => x.id === sq.id) || {};
                          const i = asked.findIndex((x) => x.id === sq.id);
                          return (
                            <tr key={sq.id} className="align-top">
                              <td className="py-2 pr-3 text-gray-900">{sq.text}{q.answer?.review?.state === 'rejected' && <span className="block text-red-700">Rejected by {q.answer.review.by}: {q.answer.review.note}</span>}
                                {a.can_review && !locked && q.answer && q.response_type !== 'auto' && <ReviewActions q={q} base={base} onSaved={saved} />}</td>
                              <td className="py-2 pr-3 text-gray-700">{sq.na_reason ? `Does not apply: ${sq.na_reason}` : (sq.answer ?? 'Not answered')}{sq.outcome && sq.outcome !== 'pass' && sq.why ? <span className="block text-xs text-gray-500">{sq.why}</span> : null}</td>
                              <td className="py-2 pr-3"><Outcome value={sq.outcome} /></td>
                              <td className="py-2 pr-3 text-gray-700">{(q.answer?.evidence || []).length ? q.answer.evidence.map((d) => <span key={d.id} className="block">{d.document_type || 'Document'}{d.file_path ? <> · <DocLink path={d.file_path} /></> : ''}</span>) : '–'}</td>
                              <td className="py-2 text-right">{i >= 0 && !readOnly && <button type="button" onClick={() => setStep(i)} className="text-sm font-semibold text-green-800 hover:underline">Answer</button>}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ))}
              </Card>
            ))}
          </section>
          {a.can_review && !locked && (
            <Card className="p-5 space-y-3">
              <p className="text-sm font-semibold text-gray-900">Sign the assessment</p>
              <p className="text-sm text-gray-600">As the third-party auditor: verify or reject every document first. After signing nothing changes; the report names you as the auditor who signed, and when.</p>
              <input className={inputCls} placeholder="Note for the report (optional)" value={signNote} onChange={(e) => setSignNote(e.target.value)} />
              <PrimaryButton onClick={() => act('sign', { note: signNote })} disabled={!!busy}><Check size={15} />Sign</PrimaryButton>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

/** Legality of registered plots and parcels (and every assessment). `embedded`: inside EUDR checks, Legality check, without its own header. */
export default function EudrLegalityPage({ embedded = false }) {
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const [pick, setPick] = useState('');
  const [find, setFind] = useState('');
  const [err, setErr] = useState('');
  const [bulk, setBulk] = useState(false);
  const confirm = useConfirm();
  const load = useCallback(() => serviceCall('/eudr/legality').then(setData).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);

  if (open) return <div className={embedded ? '' : 'p-4 sm:p-10'}><Assessment id={open} onBack={() => { setOpen(null); load(); }} /></div>;
  const candidates = (data?.to_start || []).filter((c) => !find || `${c.label} ${c.group}`.toLowerCase().includes(find.toLowerCase()));
  const start = async () => {
    const c = data.to_start.find((x) => `${x.subject}:${x.subject_id}` === pick);
    if (!c) return;
    try { const a = await serviceCall('/eudr/legality', { method: 'POST', quiet: true, body: { subject: c.subject, subject_id: c.subject_id, commodity: c.commodity || '', label: c.label } }); setOpen(a.id); } catch (e) { setErr(e.message); }
  };
  const remove = async (row) => {
    if (!(await confirm(`Delete the legality assessment of ${row.label} with its answers and documents? This cannot be undone.`, { typed: true, action: 'Delete' }))) return;
    try { await serviceCall(`/eudr/legality/${row.id}`, { method: 'DELETE', quiet: true }); load(); } catch (e) { setErr(e.message); }
  };

  return (
    <div className={embedded ? 'space-y-8' : 'p-4 sm:p-10 space-y-8'}>
      {embedded ? <p className="text-sm text-gray-600 max-w-3xl">Legality of your registered estate plots and member parcels, and every assessment, including those started from an upload. Plots you upload are answered in the list of uploaded plots.</p> : <PageHeader title="Legality" text="Was the crop produced under the laws of the country? For each plot: land rights, environment, forest rules, others' rights, labour, human rights, consent of communities, and tax and trade (EUDR Article 2(40)). Answer on a phone or here, add photos of documents, then your third-party auditor reviews the documents and signs (add the auditor under Account, Team, with the Auditor role). The report also carries the plot's deforestation check. The questions are taken from the requirements of the EUDR itself (Article 2(40))." />}
      {err && <ErrorNote message={err} />}
      {data && data.can_answer === false && (
        <p className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700">You are the third-party auditor: open an assessment to review its documents, then sign it. The organisation's staff answer the questions.</p>
      )}
      {(!data || data.can_answer !== false) && <Card className="p-5 space-y-4">
        <p className="text-sm font-semibold text-gray-900">Start an assessment</p>
        <div className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] items-end">
          <Field label="Find a plot"><input className={inputCls} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Plot, estate or farmer" /></Field>
          <Field label="Plot or parcel">
            <select className={inputCls} value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">{candidates.length ? 'Choose one' : 'No plot left to start'}</option>
              {candidates.slice(0, 300).map((c) => <option key={`${c.subject}:${c.subject_id}`} value={`${c.subject}:${c.subject_id}`}>{c.label}{c.group && c.group !== c.label ? ` · ${c.group}` : ''}{c.commodity ? ` · ${c.commodity}` : ''}</option>)}
            </select>
          </Field>
          <PrimaryButton onClick={start} disabled={!pick}><Upload size={15} />Start</PrimaryButton>
        </div>
        <button type="button" onClick={() => setBulk(!bulk)} className="text-sm font-semibold text-green-800 hover:underline">{bulk ? 'Hide the upload of many plots' : 'Or upload many plots at once: a CSV of answers and the documents'}</button>
      </Card>}
      {bulk && data?.can_answer !== false && <LegalityBulkImport onDone={load} />}
      <section className="space-y-3">
        <h3 className="text-lg font-bold text-gray-900">Assessments</h3>
        {!data ? <PageLoader /> : data.assessments.length === 0 ? <EmptyState title="No assessment yet" text="Start one above for a plot or a member parcel." /> : (
          <Card className="overflow-x-auto">
            <table className="w-full text-sm"><tbody className="divide-y divide-gray-100">
              {data.assessments.map((r) => (
                <tr key={r.id}>
                  <td className="px-5 py-3 font-semibold text-gray-900">{r.label}</td>
                  <td className="px-5 py-3 text-gray-600">{r.commodity || '—'}</td>
                  <td className="px-5 py-3 text-gray-600">{r.status_word}</td>
                  <td className="px-5 py-3"><Outcome value={r.result} />{r.reason && <span className="block mt-1 max-w-xs text-xs text-gray-500">{r.reason}</span>}</td>
                  <td className="px-5 py-3 text-gray-600 whitespace-nowrap">{day(r.updated_at)}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <button type="button" onClick={() => setOpen(r.id)} className="text-sm font-semibold text-green-800 hover:underline">Open</button>
                    {data.can_review && r.status !== 'signed' && <button type="button" onClick={() => remove(r)} aria-label="Delete" className="ml-4 inline-flex align-middle text-gray-500 hover:text-red-700"><Trash2 size={15} /></button>}
                  </td>
                </tr>
              ))}
            </tbody></table>
          </Card>
        )}
      </section>
    </div>
  );
}
