/**
 * Bulk legality upload (EudrLegalityPage): a CSV with one row per plot reference and a column per question, and many
 * documents (PDF, JPEG, PNG) at once. Each file is matched to its plot by the reference its name starts with, and to
 * its question by the question id after it ("P-1_a2.pdf"), or to the question chosen below. The matches are shown
 * before anything is sent, and can be corrected. Backend: /eudr/legality/import, /references, .../evidence.
 */
import { useEffect, useMemo, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { Card, ErrorNote, PrimaryButton, Field } from '../../components/page/PageKit';
import { inputCls } from '../../components/page/useLoader';
import { parseCsv, suggestMapping, applyMapping } from '../data/tabular';

const REF_COL = { name: 'ref', label: 'Plot reference', required: true, aliases: ['plot', 'plot id', 'plot_id', 'reference', 'parcel', 'parcel id', 'id', 'farm id'] };
const stem = (name) => name.replace(/\.[^.]+$/, '').trim().toLowerCase();

/** The plot reference a file name starts with (the longest that fits), and the question id after it. */
function matchFile(name, refs, qids) {
  const s = stem(name);
  let ref = '';
  for (const r of Object.keys(refs)) if (s.startsWith(r) && r.length > ref.length && (s.length === r.length || /[\s_\-.]/.test(s[r.length]))) ref = r;
  const rest = s.slice(ref.length).split(/[\s_\-.]+/).filter(Boolean);
  const qid = rest.map((t) => qids.find((q) => q.toLowerCase() === t)).find(Boolean) || '';
  return { ref, qid };
}

export default function LegalityBulkImport({ onDone }) {
  const [questions, setQuestions] = useState([]);
  const [refs, setRefs] = useState(null);
  const [csv, setCsv] = useState(null);           // {name, headers, rows}
  const [mapping, setMapping] = useState({});
  const [files, setFiles] = useState([]);         // [{file, ref, qid, state}]
  const [defaultQ, setDefaultQ] = useState('a2');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    Promise.all([serviceCall('/eudr/legality/questions'), serviceCall('/eudr/legality/references')])
      .then(([q, r]) => { setQuestions(q.questions.filter((x) => x.response_type !== 'auto')); setRefs(r.references); })
      .catch((e) => setErr(e.message));
  }, []);
  const columns = useMemo(() => [REF_COL, ...questions.map((q) => ({ name: q.id, label: `${q.id}: ${q.text}`, aliases: [q.id] }))], [questions]);
  const qids = useMemo(() => questions.map((q) => q.id), [questions]);
  const docQuestions = questions.filter((q) => (q.evidence?.types || []).length);

  const template = () => {
    const head = ['ref', ...questions.map((q) => q.id)].join(',');
    const help = ['# plot reference', ...questions.map((q) => `"${q.text.replace(/"/g, "'")}${q.choices?.length ? ` (${q.choices.join(' / ')})` : q.response_type === 'yes_no' ? ' (yes / no)' : ''}"`)].join(',');
    const url = URL.createObjectURL(new Blob([`${head}\n${help}\n`], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: 'legality_answers_template.csv' }).click();
    URL.revokeObjectURL(url);
  };

  const chooseCsv = async (f) => {
    setErr(''); setResult(null);
    if (!f) return;
    const { headers, rows } = parseCsv(await f.text());
    const real = rows.filter((r) => !String(Object.values(r)[0] || '').startsWith('#'));
    if (!real.length) { setErr('The file has no rows.'); return; }
    setMapping(suggestMapping(columns, headers));
    setCsv({ name: f.name, headers, rows: real });
  };
  const chooseFiles = (list) => {
    setResult(null);
    const add = [...list].filter((f) => /\.(pdf|jpe?g|png|webp|heic)$/i.test(f.name)).map((file) => ({ file, ...matchFile(file.name, refs || {}, qids), state: '' }));
    if (add.length < list.length) setErr('Only PDF, JPEG, PNG, WebP and HEIC files are kept.');
    setFiles((prev) => [...prev, ...add]);
  };
  const setFile = (i, patch) => setFiles((prev) => prev.map((x, n) => (n === i ? { ...x, ...patch } : x)));

  const rows = csv && mapping.ref ? applyMapping(csv.rows, mapping) : [];
  const known = (r) => refs && refs[String(r || '').trim().toLowerCase()];
  const ready = (rows.length || files.length) && !busy;

  const send = async () => {
    setBusy('Saving the answers…'); setErr('');
    const out = { saved: [], issues: [], files: 0 };
    try {
      const ids = {};
      if (rows.length) {
        const body = { rows: rows.map((r) => ({ ref: String(r.ref || ''), answers: Object.fromEntries(qids.filter((q) => mapping[q]).map((q) => [q, r[q] ?? null])) })) };
        const res = await serviceCall('/eudr/legality/import', { method: 'POST', quiet: true, body });
        out.saved = res.saved; out.issues = res.issues;
        res.saved.forEach((s) => { ids[String(s.ref).trim().toLowerCase()] = s.id; });
      }
      for (let i = 0; i < files.length; i += 1) {
        const f = files[i];
        const q = f.qid || defaultQ;
        const ref = known(f.ref);
        if (!ref) { setFile(i, { state: 'No plot with this reference' }); continue; }
        setBusy(`Uploading documents: ${i + 1} of ${files.length}…`);
        try {
          let id = ids[f.ref];
          if (!id) {
            id = (await serviceCall('/eudr/legality', { method: 'POST', quiet: true, body: { subject: ref.subject, subject_id: ref.subject_id, commodity: ref.commodity, label: ref.label } })).id;
            ids[f.ref] = id;
          }
          const form = new FormData();
          form.append('file', f.file);
          const up = await serviceCall('/eudr/legality/file', { method: 'POST', form, quiet: true });
          const type = questions.find((x) => x.id === q)?.evidence?.types?.[0] || 'Document';
          await serviceCall(`/eudr/legality/${id}/answers/${q}/evidence`, { method: 'POST', quiet: true, body: { file_path: up.file_path, document_type: type, note: f.file.name } });
          setFile(i, { state: 'Added' });
          out.files += 1;
        } catch (e) { setFile(i, { state: e.message }); }
      }
      setResult(out);
      onDone?.();
    } catch (e) { setErr(e.message); }
    setBusy('');
  };

  if (!refs) return <Card className="p-5"><p className="text-sm text-gray-500">{err || 'Loading…'}</p></Card>;
  return (
    <Card className="p-5 sm:p-6 space-y-5">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-gray-900">Upload many plots at once</p>
        <p className="text-sm text-gray-600">A CSV with one row per plot reference and a column per question, and the documents (PDF or photos). Name each file after its plot, with the question if you like: <span className="font-mono">P-1_a2.pdf</span>. The matches show below before anything is sent.</p>
      </div>
      {err && <ErrorNote message={err} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Answers (.csv)" hint={<button type="button" onClick={template} className="inline-flex items-center gap-1 font-semibold text-green-800 hover:underline"><Download size={13} />CSV template with every question</button>}>
          <input type="file" accept=".csv" className={inputCls} onChange={(e) => { chooseCsv(e.target.files?.[0]); e.target.value = ''; }} />
        </Field>
        <Field label="Documents (PDF, JPEG, PNG)">
          <input type="file" multiple accept="application/pdf,image/*" className={inputCls} onChange={(e) => { chooseFiles(e.target.files || []); e.target.value = ''; }} />
        </Field>
      </div>

      {csv && (
        <div className="space-y-3 border-t border-gray-100 pt-4">
          <p className="text-sm text-gray-700"><span className="font-semibold">{csv.name}</span>: {csv.rows.length} rows. Columns matched to our questions:</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {columns.map((c) => (
              <Field key={c.name} label={c.label} required={c.required}>
                <select className={inputCls} value={mapping[c.name] || ''} onChange={(e) => setMapping({ ...mapping, [c.name]: e.target.value })}>
                  <option value="">Not in my file</option>
                  {csv.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </Field>
            ))}
          </div>
          {rows.length > 0 && (
            <div className="max-h-64 overflow-y-auto rounded-xl border border-gray-200">
              <table className="w-full text-sm"><tbody className="divide-y divide-gray-100">
                {rows.slice(0, 300).map((r, i) => (
                  <tr key={i}><td className="px-4 py-2 font-semibold text-gray-800">{r.ref || `Row ${i + 2}`}</td>
                    <td className={`px-4 py-2 ${known(r.ref) ? 'text-gray-700' : 'text-red-700'}`}>{known(r.ref)?.label || 'No plot with this reference'}</td>
                    <td className="px-4 py-2 text-gray-600">{qids.filter((q) => mapping[q] && r[q]).length} answers</td></tr>
                ))}
              </tbody></table>
            </div>
          )}
        </div>
      )}

      {files.length > 0 && (
        <div className="space-y-3 border-t border-gray-100 pt-4">
          <div className="flex flex-wrap items-end gap-3">
            <p className="text-sm text-gray-700 flex-1">{files.length} documents. A file whose name has no question goes to:</p>
            <select className={`${inputCls} max-w-sm`} value={defaultQ} onChange={(e) => setDefaultQ(e.target.value)}>
              {docQuestions.map((q) => <option key={q.id} value={q.id}>{q.id}: {q.text}</option>)}
            </select>
          </div>
          <div className="max-h-72 overflow-y-auto rounded-xl border border-gray-200">
            <table className="w-full text-sm"><tbody className="divide-y divide-gray-100">
              {files.map((f, i) => (
                <tr key={`${f.file.name}-${i}`}>
                  <td className="px-4 py-2 text-gray-800">{f.file.name}</td>
                  <td className="px-4 py-2"><input className={`${inputCls} ${known(f.ref) ? '' : 'border-gray-200'}`} value={f.ref} placeholder="Plot reference" onChange={(e) => setFile(i, { ref: e.target.value.trim().toLowerCase() })} /></td>
                  <td className="px-4 py-2">
                    <select className={inputCls} value={f.qid} onChange={(e) => setFile(i, { qid: e.target.value })}>
                      <option value="">{`Default (${defaultQ})`}</option>
                      {questions.map((q) => <option key={q.id} value={q.id}>{q.id}: {q.text}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-2 text-gray-600 whitespace-nowrap">{f.state || (known(f.ref) ? known(f.ref).label : 'No plot found')}</td>
                  <td className="px-4 py-2 text-right"><button type="button" onClick={() => setFiles((prev) => prev.filter((_, n) => n !== i))} className="text-sm text-gray-500 hover:underline">Remove</button></td>
                </tr>
              ))}
            </tbody></table>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <PrimaryButton onClick={send} disabled={!ready}><Upload size={15} />{busy || 'Send everything'}</PrimaryButton>
        {result && <p className="text-sm text-gray-700">{result.saved.length} plots updated, {result.files} documents added{result.issues.length ? `; ${result.issues.length} problems:` : '.'}</p>}
      </div>
      {result?.issues?.length > 0 && (
        <ul className="text-sm text-red-700 space-y-1">{result.issues.slice(0, 50).map((x, i) => <li key={i}>Row {x.row} ({x.ref}){x.question ? `, ${x.question}` : ''}: {x.message}</li>)}</ul>
      )}
    </Card>
  );
}
