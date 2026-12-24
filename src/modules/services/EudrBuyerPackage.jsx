import { useCallback, useEffect, useState } from 'react';
import { Copy, Send } from 'lucide-react';
import { serviceCall } from '../../services/serviceClient';
import { useConfirm } from '../../components/ConfirmProvider';
import { DoneNote, Field, Modal, PrimaryButton, SecondaryButton, StatusPill } from '../../components/page/PageKit';
import { inputCls } from '../../components/page/useLoader';
import { copyText } from '../../utils/copyText';
import { B } from './eudrUpload';
import { num } from './eudrWords';

/**
 * Send to your EU buyer (owner, 24 Dec 2026; backend services/eudr_package.py). Most exporters do not file the due
 * diligence statement: their EU importer files it. This sends the importer what it needs for the ready plots (the EU
 * geolocation file, the reports per group with their signed legality, the Excel, and a manifest with every plot's
 * fingerprint) through a private link that opens without an account, until it expires or is withdrawn. Free.
 * target: one farm or estate of the upload ({ group }), or the whole upload.
 */
const day = (t) => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '–');
const TONE = { ready: 'good', building: 'neutral', failed: 'critical' };

function SendWindow({ b, target, onClose, onSent, setErr }) {
  const [form, setForm] = useState({ buyer_name: '', buyer_email: '', note: '', days: 30, only: Boolean(target) });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const send = async () => {
    setBusy(true); setErr('');
    try {
      const r = await serviceCall(`${B}/${b.id}/packages`, { method: 'POST', body: {
        buyer_name: form.buyer_name, buyer_email: form.buyer_email, note: form.note, days: Number(form.days),
        groups: form.only && target ? [target.group] : [] } });
      onSent(r);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Send the evidence to your EU buyer" onClose={onClose}
      footer={<><SecondaryButton onClick={onClose} disabled={busy}>Cancel</SecondaryButton>
        <PrimaryButton onClick={send} disabled={busy || !form.buyer_name.trim()}><Send size={15} />{busy ? 'Preparing…' : 'Prepare and send'}</PrimaryButton></>}>
      <p className="text-sm text-gray-600">Your EU importer files the due diligence statement as the operator. It receives the ready plots only:
        their geolocation file for EU TRACES, a report for each group with its signed legality, the Excel, and the fingerprint of every plot.
        It opens them with a private link, without an account. Sending is free.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Buyer (the EU importer)" required><input className={inputCls} maxLength={200} value={form.buyer_name} onChange={set('buyer_name')} placeholder="e.g. Rotterdam Cocoa BV" /></Field>
        <Field label="Buyer's email (optional)" hint="The link is emailed when you give one."><input className={inputCls} type="email" value={form.buyer_email} onChange={set('buyer_email')} placeholder="name@company.eu" /></Field>
        <Field label="The link stays open for"><select className={inputCls} value={form.days} onChange={set('days')}>
          <option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option><option value={365}>One year</option></select></Field>
        <Field label="Note for the buyer (optional)"><input className={inputCls} maxLength={500} value={form.note} onChange={set('note')} placeholder="e.g. Shipment SHIP-2207, contract 44" /></Field>
      </div>
      {target && (
        <label className="flex items-start gap-2 text-sm text-gray-700">
          <input type="checkbox" className="mt-1" checked={form.only} onChange={set('only')} />
          Only the ready plots of {target.group}. Untick to send every ready plot of the upload.
        </label>
      )}
    </Modal>
  );
}

export default function BuyerPackages({ b, setErr, target = null }) {
  const confirm = useConfirm();
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(null);
  const [copied, setCopied] = useState('');
  const load = useCallback(() => serviceCall(`${B}/${b.id}/packages`, { quiet: true }).then((r) => setList(r.data || [])).catch(() => setList([])), [b.id]);
  useEffect(() => { load(); }, [load]);
  // While a package is being prepared, ask again every 5 seconds.
  useEffect(() => {
    if (!(list || []).some((p) => p.status === 'building')) return undefined;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [list, load]);
  const copy = async (p) => { await copyText(p.link); setCopied(p.id); setTimeout(() => setCopied(''), 2000); };
  const withdraw = async (p) => {
    if (!(await confirm(`Withdraw the package sent to ${p.buyer_name}? Its link stops opening at once.`))) return;
    try { await serviceCall(`/eudr/packages/${p.id}/revoke`, { method: 'POST' }); load(); } catch (e) { setErr(e.message); }
  };
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-gray-900">Does your EU buyer file the statement?</p>
          <p className="text-sm text-gray-600">Most importers file it themselves, as the operator. Send them the evidence of the ready plots instead of filing.</p>
        </div>
        <SecondaryButton onClick={() => setOpen(true)}><Send size={15} />Send to your EU buyer</SecondaryButton>
      </div>
      {(list || []).length > 0 && (
        <div className="fi-table-wrap">
          <table className="fi-table">
            <thead><tr><th>Sent to</th><th>Status</th><th className="!text-right">Plots</th><th className="!text-right">Opened</th><th className="!text-right">Downloaded</th><th>Open until</th><th /></tr></thead>
            <tbody>{list.map((p) => (
              <tr key={p.id}>
                <td><p className="font-semibold text-gray-900">{p.buyer_name}</p><p className="text-xs text-gray-500">{day(p.created_at)}{p.emailed_at ? ` · emailed to ${p.buyer_email}` : ''}</p></td>
                <td><StatusPill tone={p.closed ? 'neutral' : TONE[p.status] || 'neutral'}>{p.revoked_at ? 'Withdrawn' : p.closed && p.status === 'ready' ? 'Expired' : p.status_word}</StatusPill>
                  {p.error && <span className="block text-xs text-red-700">{p.error}</span>}</td>
                <td className="fi-num">{num(p.plots)}</td>
                <td className="fi-num">{num(p.opened)}</td>
                <td className="fi-num">{num(p.downloads)}</td>
                <td className="whitespace-nowrap">{day(p.expires_at)}</td>
                <td className="whitespace-nowrap text-right">
                  {!p.closed && p.status === 'ready' && <button type="button" onClick={() => copy(p)} className="mr-3 inline-flex items-center gap-1 text-sm font-semibold text-green-800 hover:underline"><Copy size={14} />{copied === p.id ? 'Copied' : 'Copy link'}</button>}
                  {!p.revoked_at && <button type="button" onClick={() => withdraw(p)} className="text-sm font-semibold text-gray-600 hover:underline">Withdraw</button>}
                </td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
      {open && <SendWindow b={b} target={target} setErr={setErr} onClose={() => setOpen(false)}
        onSent={(p) => { setOpen(false); setSent(p); load(); }} />}
      {sent && <DoneNote title="Being prepared for your buyer"
        text={`The package is put together now and is ready in a few minutes.${sent.buyer_email ? ` The link is then emailed to ${sent.buyer_email}.` : ' Copy its link from the list when it is ready.'}`}
        lines={[['Buyer', sent.buyer_name], ['Ready plots', num(sent.plots)], ['Open until', day(sent.expires_at)], ['Link', sent.link]]}
        onClose={() => setSent(null)} />}
    </section>
  );
}
