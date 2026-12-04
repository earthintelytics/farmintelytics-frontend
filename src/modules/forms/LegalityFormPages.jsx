/**
 * The EUDR legality form, managed from the Smallholder EUDR screen (backend: monitoring/services/legality_form.py):
 * - LegalityFormEditor: our questions (locked) and the organisation's own questions;
 * - LegalityCollect: every parcel, with "Fill the form" (the team, counts straight away) and a link per parcel for the
 *   farmer (WhatsApp, copy, or all of them as a CSV); field agents fill it in the FarmIntelytics app;
 * - LegalityFill: the form for one parcel, one question per screen, with what is already known filled in.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Copy, Download, Link2, MessageCircle, PenLine, Smartphone } from 'lucide-react';
import { addEntry, createLink, createParcelLinks, fetchLegalityForm, fetchLegalityKnown, saveForm } from '../../services/formsApi';
import { fetchParcels } from '../../services/smallholderApi';
import { PageHeader, Card, ErrorNote, EmptyState, PrimaryButton, SecondaryButton, Field } from '../../components/page/PageKit';
import { inputCls } from '../../components/page/useLoader';
import FormBuilder from './FormBuilder';
import StepForm from './StepForm';
import { submissionBody } from './submission';

const linkUrl = (token) => `${window.location.origin}/f/${token}`;
const whatsapp = (label, token) => `https://wa.me/?text=${encodeURIComponent(`Please answer the EUDR legality questions for ${label}: ${linkUrl(token)}`)}`;

export function LegalityFormEditor() {
  const [form, setForm] = useState(null);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [key, setKey] = useState(0);
  useEffect(() => { fetchLegalityForm().then(setForm).catch((e) => setErr(e.message)); }, []);
  const save = async (f) => {
    setSaving(true); setErr(''); setSaved(false);
    try { const out = await saveForm(form.id, { title: f.title, description: f.description, fields: f.fields }); setForm(out); setKey((k) => k + 1); setSaved(true); } catch (e) { setErr(e.message); }
    setSaving(false);
  };
  const counts = useMemo(() => {
    const q = (form?.fields || []).filter((f) => f.type !== 'section');
    return { ours: q.filter((f) => f.source === 'eudr' && !f.doc_for).length, own: q.filter((f) => f.source !== 'eudr').length };
  }, [form]);
  return (
    <div className="p-4 sm:p-10 space-y-6">
      <PageHeader title="Legality form" text="The questions your team, field agents and farmers answer for each parcel. Ours come from the EUDR legality rules and are locked; add your own questions after any of them (they are kept with the answers and printed in the report, but do not decide legality). The forest questions are answered by the satellite check, and the farmer and parcel come from the register, so the form never asks them." />
      {err && <ErrorNote message={err} />}
      {saved && <p className="text-sm text-green-800">Saved.</p>}
      {!form ? <p className="text-sm text-gray-500">Loading…</p> : (
        <>
          <p className="text-sm text-gray-600">{counts.ours} EUDR questions · {counts.own} of your own</p>
          <FormBuilder key={key} locked initial={form} onSave={save} onCancel={() => setKey((k) => k + 1)} saving={saving} />
        </>
      )}
    </div>
  );
}

export function LegalityFill({ parcelId, onBack, onDone }) {
  const [form, setForm] = useState(null);
  const [known, setKnown] = useState({});
  const [parcel, setParcel] = useState(null);
  const [answers, setAnswers] = useState({});
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  useEffect(() => {
    Promise.all([fetchLegalityForm(), fetchLegalityKnown(parcelId)])
      .then(([f, k]) => { setForm(f); setKnown(k.known || {}); setParcel(k.parcel); setAnswers(k.known || {}); })
      .catch((e) => setErr(e.message));
  }, [parcelId]);
  const send = async (final) => {
    setSending(true); setErr('');
    // Only what changed is sent: what was already known stays as it is.
    const changed = Object.fromEntries(Object.entries(final).filter(([k, v]) => v !== known[k]));
    const body = submissionBody(changed);
    body.append('parcel_id', String(parcelId));
    body.append('channel', 'portal');
    try { const r = await addEntry(form.id, body); setResult(r.legality || {}); } catch (e) { setErr(e.message); }
    setSending(false);
  };
  if (result) {
    return (
      <Card className="p-6 space-y-3 max-w-lg">
        <h2 className="font-display text-xl font-semibold text-gray-900">Saved</h2>
        <p className="text-sm text-gray-700">{result.answered || 0} answers are in the legality assessment of {parcel?.label}.{result.shared_with_parcels ? ` The answers about the farmer also reached ${result.shared_with_parcels} other parcel${result.shared_with_parcels > 1 ? 's' : ''} of the same farmer.` : ''}</p>
        {(result.skipped_signed || []).length > 0 && <p className="text-sm text-amber-800">A signed assessment was not changed: reopen it first.</p>}
        {(result.issues || []).length > 0 && <ErrorNote message={result.issues.map((i) => `${i.question}: ${i.message}`).join(' ')} />}
        <PrimaryButton onClick={onDone}>Done</PrimaryButton>
      </Card>
    );
  }
  return (
    <div className="space-y-4 max-w-lg">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-700 hover:underline"><ArrowLeft size={15} />All parcels</button>
      {!form ? (err ? <ErrorNote message={err} /> : <p className="text-sm text-gray-500">Loading…</p>) : (
        <Card className="p-5">
          <StepForm fields={form.fields} answers={answers} onChange={setAnswers} known={known} parcel={parcel}
            onSubmit={send} submitting={sending} submitLabel="Save answers" error={err} />
        </Card>
      )}
    </div>
  );
}

export function LegalityCollect() {
  const [parcels, setParcels] = useState(null);
  const [form, setForm] = useState(null);
  const [links, setLinks] = useState({});
  const [find, setFind] = useState('');
  const [fill, setFill] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const load = useCallback(() => {
    Promise.all([fetchParcels(), fetchLegalityForm()])
      .then(([geo, f]) => {
        setParcels((geo?.features || []).map((x) => x.properties).filter(Boolean));
        setForm(f);
      })
      .catch((e) => setErr(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const rows = (parcels || []).filter((p) => !find || `${p.member_name} ${p.plot_id} ${p.crop} ${p.group_name}`.toLowerCase().includes(find.toLowerCase()));
  const linkFor = async (p) => {
    try {
      const l = links[p.id] || await createLink(form.id, { parcel_id: p.id, open: true });
      setLinks((m) => ({ ...m, [p.id]: l }));
      return l;
    } catch (e) { setErr(e.message); return null; }
  };
  const copy = async (p) => {
    const l = await linkFor(p);
    if (!l) return;
    try { await navigator.clipboard.writeText(linkUrl(l.token)); setCopied(p.id); setTimeout(() => setCopied(''), 2000); } catch { setErr(linkUrl(l.token)); }
  };
  const share = async (p) => { const l = await linkFor(p); if (l) window.open(whatsapp(`${p.member_name} (parcel ${p.id})`, l.token), '_blank', 'noopener'); };
  const allLinks = async () => {
    setBusy(true); setErr('');
    try {
      const out = await createParcelLinks(form.id, { all: true });
      const list = out.links || [];
      setLinks(Object.fromEntries(list.map((l) => [l.parcel_id, l])));
      const csv = ['parcel_id,parcel,link', ...list.map((l) => `${l.parcel_id},"${(l.parcel_label || '').replace(/"/g, '""')}",${linkUrl(l.token)}`)].join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      a.download = 'legality_form_links.csv';
      a.click();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  if (fill) return <div className="p-4 sm:p-10"><LegalityFill parcelId={fill} onBack={() => setFill(null)} onDone={() => setFill(null)} /></div>;

  return (
    <div className="p-4 sm:p-10 space-y-6">
      <PageHeader title="Share and collect" text="Three ways to answer the legality form for a parcel: your team fills it here, a field agent fills it in the FarmIntelytics app (even without signal), or the farmer answers from a link sent by WhatsApp. Answers from the app and from links wait in Legality answers for your approval; answers about the farmer are asked once and used for all their parcels." />
      {err && <ErrorNote message={err} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4 text-sm text-gray-700"><p className="font-semibold text-gray-900 flex items-center gap-2"><PenLine size={15} />Your team</p><p className="mt-1">Fill the form below. It counts straight away.</p></Card>
        <Card className="p-4 text-sm text-gray-700"><p className="font-semibold text-gray-900 flex items-center gap-2"><Smartphone size={15} />Field agents</p><p className="mt-1">In the FarmIntelytics app: Forms, choose the farmer and parcel. Works offline and sends when back online.</p></Card>
        <Card className="p-4 text-sm text-gray-700"><p className="font-semibold text-gray-900 flex items-center gap-2"><Link2 size={15} />Farmers</p><p className="mt-1">A link for each parcel, by WhatsApp, or all links as a CSV.</p></Card>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Find a parcel"><input className={inputCls} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Farmer, parcel, crop or group" /></Field>
        <SecondaryButton onClick={allLinks} disabled={busy || !form || !(parcels || []).length}><Download size={15} />{busy ? 'Making links…' : 'A link for every parcel (CSV)'}</SecondaryButton>
      </div>
      {!parcels ? <p className="text-sm text-gray-500">Loading…</p> : rows.length === 0 ? <EmptyState title="No parcels" text="Register members and their parcels first (Members and parcels)." /> : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm"><tbody className="divide-y divide-gray-100">
            {rows.slice(0, 500).map((p) => (
              <tr key={p.id}>
                <td className="px-5 py-3"><p className="font-semibold text-gray-900">{p.member_name}</p><p className="text-xs text-gray-500">Parcel {p.id}{p.group_name ? ` · ${p.group_name}` : ''}</p></td>
                <td className="px-5 py-3 text-gray-600">{p.crop || '—'}</td>
                <td className="px-5 py-3 text-gray-600">{p.area_ha ? `${p.area_ha} ha` : '—'}</td>
                <td className="px-5 py-3 text-right whitespace-nowrap space-x-4">
                  <button type="button" onClick={() => setFill(p.id)} className="text-sm font-semibold text-green-800 hover:underline">Fill the form</button>
                  <button type="button" onClick={() => share(p)} className="inline-flex items-center gap-1 text-sm font-semibold text-gray-700 hover:underline"><MessageCircle size={14} />WhatsApp</button>
                  <button type="button" onClick={() => copy(p)} className="inline-flex items-center gap-1 text-sm font-semibold text-gray-700 hover:underline"><Copy size={14} />{copied === p.id ? 'Copied' : 'Copy link'}</button>
                </td>
              </tr>
            ))}
          </tbody></table>
          {rows.length > 500 && <p className="px-5 py-3 text-xs text-gray-500">Showing 500 of {rows.length}: search to find the others, or use the CSV of all links.</p>}
        </Card>
      )}
    </div>
  );
}
