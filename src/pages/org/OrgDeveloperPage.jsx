import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight, BookOpen, Check, Coins, Copy, FileCheck2, KeyRound, LayoutDashboard, ReceiptText, RefreshCw, Rocket, Terminal, Trash2, Webhook,
} from 'lucide-react';
import { useLoader } from '../../components/page/useLoader';
import InfoTip from '../../components/page/InfoTip';
import { Button, Field, Note } from '../../farmintelytics-admin/components/ui';
import { API_FIELD_HELP as H } from '../../components/page/apiHelpText';
import { createApiKey, deleteTraces, fetchDeveloperOverview, fetchDocsLink, fetchDeveloperStatement, fetchTraces, revokeApiKey, rotateApiKey, saveTraces, setApiKeyIps, saveWebhook } from '../../services/developerApi';
import { naira } from '../../utils/money';
import { copyText } from '../../utils/copyText';
import { useConfirm } from '../../components/ConfirmProvider';
import { PageLoader } from '../../components/page/PageKit';
import { Card, CardHeader, Figure } from './settings/AccountKit';

/**
 * The wallet and API part of the Account page (/org/<tenant>/account, OrgSettingsPage), which picks the sub-page;
 * it can still stand on its own with its own menu. The money is always at the top: balance, spent this month, hectares checked and free tests used. Sub-pages
 * on the side: Overview (prices, how to pay, the latest transactions), Transactions (the statement month by month),
 * Keys, Callback and Get started. Every figure has an (i) that says what it means. Admins of the organisation make
 * and revoke keys and set the callback; everyone else can see.
 */
const inputCls = 'w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-green-700 outline-none';
const SUBPAGES = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: ReceiptText },
  { id: 'keys', label: 'API keys', icon: KeyRound },
  { id: 'callback', label: 'Callback', icon: Webhook },
  { id: 'traces', label: 'EU TRACES', icon: FileCheck2 },
  { id: 'start', label: 'Get started', icon: Rocket },
];
const KIND = { topup: 'Top-up', hold: 'Held for a check', release: 'Released', charge: 'Charged', refund: 'Refund', adjustment: 'Adjustment' };
const thisMonth = () => new Date().toISOString().slice(0, 7);

function Secret({ label, value }) {
  const [done, setDone] = useState(false);
  return (
    <div className="rounded-lg bg-gray-50 p-4 space-y-2">
      <p className="text-sm font-semibold text-amber-900">{label}: copy it now, it is shown only once.</p>
      <div className="flex items-center gap-2">
        <code className="flex-1 min-w-0 break-all rounded-lg bg-white border border-gray-200 px-3 py-2 text-xs">{value}</code>
        <Button variant="secondary" onClick={() => copyText(value).then(() => setDone(true))}>{done ? <Check size={15} /> : <Copy size={15} />}{done ? 'Copied' : 'Copy'}</Button>
      </div>
    </div>
  );
}

// A long reference (a check id, a hold) in a few characters, the whole of it on hover and copied with one click
// (owner, 24 Dec 2026: the references ran over three lines).
function Ref({ value }) {
  const [done, setDone] = useState(false);
  if (!value) return <span className="text-gray-400">–</span>;
  const s = String(value);
  const short = s.length > 14 ? `${s.slice(0, 10)}…` : s;
  return (
    <button type="button" title={`${s} (click to copy)`} onClick={() => copyText(s).then(() => { setDone(true); setTimeout(() => setDone(false), 1200); })}
      className="inline-flex items-center gap-1.5 whitespace-nowrap font-mono text-xs text-gray-600 hover:text-gray-900">
      {short}{done ? <Check size={12} className="text-[var(--brand-primary-dark)]" /> : <Copy size={12} className="text-gray-400" />}
    </button>
  );
}

function Statement({ entries }) {
  if (!entries?.length) return <p className="text-sm text-gray-600 py-6 text-center rounded-lg bg-gray-50">Nothing in this month.</p>;
  return (
    <div className="fi-table-wrap">
      <table className="fi-table min-w-[620px]">
        <thead><tr>
          <th>Date</th><th>What</th><th>Reference</th><th className="!text-right">Amount</th><th className="!text-right">Balance after</th>
        </tr></thead>
        <tbody>
          {[...entries].reverse().map((e, i) => (
            <tr key={i}>
              <td className="whitespace-nowrap text-gray-700">{new Date(e.created_at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
              <td className="min-w-[14rem]"><span className="font-semibold text-gray-900">{KIND[e.kind] || e.kind}</span>{e.note ? <span className="block text-xs text-gray-600 mt-0.5">{e.note}</span> : null}</td>
              <td><Ref value={e.reference} /></td>
              <td className={`fi-num ${e.amount_minor > 0 ? 'text-[var(--brand-primary-dark)] font-semibold' : 'text-gray-900'}`}>{e.amount_minor > 0 ? '+' : ''}{naira(e.amount_minor)}</td>
              <td className="fi-num text-gray-600">{naira(e.balance_after_minor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// The wallet and API sections, for the Account page's side menu (OrgAccountPage).
export const ACCOUNT_SUBPAGES = SUBPAGES;

const STATUS_TONE = { AVAILABLE: 'text-green-800', SUBMITTED: 'text-amber-800', REJECTED: 'text-red-700', failed: 'text-red-700', WITHDRAWN: 'text-gray-500' };

/** EU TRACES: the operator's own credentials (the key is never shown back) and the statements filed through the API. */
/** Where a key may be used from (owner, 8 Dec 2026: the API secure): a stolen key then works nowhere else. */
function KeyIps({ k, isAdmin, busy, onSave }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState((k.allowed_ips || []).join(', '));
  const list = k.allowed_ips || [];
  return (
    <div className="w-full pl-7 text-xs text-gray-600">
      {!open ? (
        <span>
          {list.length ? <>Works only from <b className="text-gray-800">{list.join(', ')}</b></> : 'Works from any address'}
          {isAdmin && <button type="button" onClick={() => setOpen(true)} className="ml-2 font-semibold text-green-800 hover:underline">{list.length ? 'Change addresses' : 'Limit to my servers'}</button>}
        </span>
      ) : (
        <div className="flex flex-wrap items-end gap-2 pt-1">
          <label className="flex-1 min-w-[240px]">
            <span className="block text-xs font-semibold text-gray-700">Your servers' addresses</span>
            <input className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. 102.89.1.7, 102.89.0.0/16" />
            <span className="block mt-1 text-gray-500">Separate with commas. Calls from any other address are refused, so a copied key is useless. Leave empty to allow any address.</span>
          </label>
          <Button disabled={busy} onClick={async () => { await onSave(text.split(/[\s,]+/).filter(Boolean)); setOpen(false); }}>Save</Button>
          <Button variant="secondary" disabled={busy} onClick={() => { setText(list.join(', ')); setOpen(false); }}>Cancel</Button>
        </div>
      )}
    </div>
  );
}

function TracesSection({ isAdmin }) {
  const loader = useLoader(fetchTraces);
  const confirm = useConfirm();
  const [form, setForm] = useState({ environment: 'acceptance', username: '', auth_key: '', client_id: '', operator_access_identifier: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const data = loader.data;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const saved = (env) => (data?.accounts || []).find((a) => a.environment === env);
  const save = async () => {
    setBusy(true); setErr('');
    try { await saveTraces(form); setForm({ ...form, auth_key: '' }); loader.reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const remove = async (env) => {
    if (!(await confirm(`Remove the ${env} TRACES credentials? Statements already filed stay, with their numbers.`, { typed: true, action: 'Remove' }))) return;
    try { await deleteTraces(env); loader.reload(); } catch (e) { setErr(e.message); }
  };
  if (!data) return loader.error ? <Note tone="info">{loader.error}</Note> : <PageLoader />;
  const current = saved(form.environment);
  return (
    <Card className="space-y-6">
      <CardHeader title="EU TRACES" text="The operator's own TRACES credentials, to file due diligence statements to the EU. Use the credentials of a named person of the operator, and test on the EU acceptance system first: statements there have no legal value." />
      <p className="text-sm text-gray-700">Where to get them: in TRACES, the user's profile, Web Services Access, which shows the username, the authentication key and the client id.{' '}
        <a href="https://eudr.webcloud.ec.europa.eu/tracesnt/help/eudr-documentation/operator/acquiring-credentials.html" target="_blank" rel="noreferrer" className="font-semibold text-[var(--brand-primary-dark)] hover:underline">The EU's guide</a></p>
      <div className="grid gap-3 sm:grid-cols-2">
        {['acceptance', 'production'].map((env) => {
          const a = saved(env);
          return (
            <div key={env} className="rounded-lg bg-gray-50 p-4 text-sm">
              <p className="font-semibold text-gray-900 capitalize">{env}</p>
              {a ? (
                <>
                  <p className="mt-1 text-gray-700">{a.username} · client id {a.client_id}</p>
                  <p className={`mt-1 ${a.last_test_ok ? 'text-green-800' : 'text-red-700'}`}>{a.last_test_ok ? 'Connection tested: works' : `Not working: ${a.last_error || 'not tested'}`}</p>
                  {isAdmin && <button type="button" onClick={() => remove(env)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-red-700"><Trash2 size={13} />Remove</button>}
                </>
              ) : <p className="mt-1 text-gray-500">No credentials yet.</p>}
            </div>
          );
        })}
      </div>
      {isAdmin && (
        <div className="space-y-3 rounded-xl bg-gray-50 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Environment"><select className={inputCls} value={form.environment} onChange={set('environment')}><option value="acceptance">Acceptance (EU test system)</option><option value="production">Production</option></select></Field>
            <Field label="Username"><input className={inputCls} value={form.username} onChange={set('username')} autoComplete="off" /></Field>
            <Field label="Authentication key" help={current ? 'Leave empty to keep the saved key.' : 'Stored encrypted; never shown again.'}><input className={inputCls} type="password" value={form.auth_key} onChange={set('auth_key')} autoComplete="new-password" /></Field>
            <Field label="Client id (WebServiceClientId)"><input className={inputCls} value={form.client_id} onChange={set('client_id')} autoComplete="off" /></Field>
            <Field label="Operator access identifier" help="Only when one technical user files for several operators."><input className={inputCls} value={form.operator_access_identifier} onChange={set('operator_access_identifier')} maxLength={16} /></Field>
          </div>
          {err && <Note tone="error">{err}</Note>}
          <Button disabled={busy || !form.username || !form.client_id || (!form.auth_key && !current)} onClick={save}>{busy ? 'Saving and testing…' : 'Save and test'}</Button>
        </div>
      )}
      <div>
        <p className="font-semibold text-gray-900">Statements filed</p>
        {(data.statements || []).length ? (
          <div className="mt-2 overflow-x-auto">
            <table className="fi-table w-full text-sm">
              <thead><tr><th>Filed</th><th>Your reference</th><th>Activity</th><th>Status</th><th>Reference number</th><th>Verification</th><th>Where</th></tr></thead>
              <tbody>{data.statements.map((d) => (
                <tr key={d.id}>
                  <td className="whitespace-nowrap">{d.created_at.slice(0, 16).replace('T', ' ')}</td><td>{d.internal_reference || '–'}</td><td>{d.activity}</td>
                  <td className={`font-semibold ${STATUS_TONE[d.status] || 'text-gray-700'}`}>{d.status}{d.rejection_reason ? `: ${d.rejection_reason}` : ''}</td>
                  <td className="font-mono">{d.reference_number || '–'}</td><td className="font-mono">{d.verification_number || '–'}</td><td className="capitalize">{d.environment}</td>
                </tr>))}</tbody>
            </table>
          </div>
        ) : <p className="mt-1 text-sm text-gray-600">None yet. File with POST /eudr/dds; try ?dry_run=true first.</p>}
      </div>
    </Card>
  );
}

export default function OrgDeveloperPage({ profile, section, onSection }) {
  // Inside the Account page, the Account page's side menu picks the sub-page (`section`); there is no own title or menu.
  const embedded = Boolean(section);
  const isAdmin = profile.role === 'admin';
  // The page is the organisation's Account: the wallet every paid check draws from (EUDR check, EUDR passport, the API).
  // Keys, callback and the API guide are only for organisations that use the API.
  const hasApi = (profile.modules || []).some((m) => String(m).endsWith('-api'));
  const subpages = hasApi ? SUBPAGES : SUBPAGES.filter((s) => s.id === 'overview' || s.id === 'transactions');
  const confirm = useConfirm();
  const [ownPage, setOwnPage] = useState(() => (SUBPAGES.some((s) => s.id === window.location.hash.slice(1)) ? window.location.hash.slice(1) : 'overview'));
  const page = section || ownPage;
  const setPage = onSection || setOwnPage;
  const [month, setMonth] = useState(thisMonth);
  const load = useCallback(async () => {
    const [overview, current] = await Promise.all([fetchDeveloperOverview(), fetchDeveloperStatement()]);
    return { overview, current };
  }, []);
  const loader = useLoader(load);
  const data = loader.data?.overview;
  const current = loader.data?.current;
  const [picked, setPicked] = useState(null);     // the statement of another month, on Transactions
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [shown, setShown] = useState(null);
  const [keyName, setKeyName] = useState('');
  const [keyMode, setKeyMode] = useState('test');
  const [hookDraft, setHook] = useState(null);
  const hook = hookDraft ?? data?.callback_url ?? '';

  useEffect(() => { if (!embedded) window.history.replaceState(null, '', `#${page}`); }, [page, embedded]);
  useEffect(() => {
    if (page !== 'transactions' || month === thisMonth()) return undefined;
    let live = true;
    fetchDeveloperStatement(month).then((s) => { if (live) setPicked(s); }).catch((e) => { if (live) setErr(e.message); });
    return () => { live = false; };
  }, [page, month]);
  const statement = month === thisMonth() ? current : picked;

  const act = async (name, fn) => {
    setBusy(name); setErr('');
    try { await fn(); setHook(null); loader.reload(); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };

  if (!data) return loader.error ? <Note tone="info">{loader.error}</Note> : <PageLoader />;

  const product = data.products?.[0];
  const used = product?.test_used || { requests: 0, hectares: 0 };
  const testPct = product?.test_max_requests ? Math.min(100, (used.requests / product.test_max_requests) * 100) : 0;
  const base = `${window.location.origin}${data.base_url}`;
  const curl = `curl -X POST ${base}/eudr/checks \\
  -H "Authorization: Bearer <your test key>" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: order-1001" \\
  -d '{"commodity":"cocoa","reference":"PO-1001","geojson":{"type":"FeatureCollection","features":[
       {"type":"Feature","properties":{"ref":"farm-1","ProducerName":"Ada Obi","ProducerCountry":"NG"},
        "geometry":{"type":"Polygon","coordinates":[[[8.330000,7.880000],[8.330800,7.880000],[8.330800,7.880800],[8.330000,7.880800],[8.330000,7.880000]]]}}]}}'`;

  // The reference is closed to everyone who is not a customer: a signed link opens it in a new tab.
  const openReference = (which) => {
    const tab = window.open('', '_blank');
    fetchDocsLink()
      .then((d) => { if (tab) { tab.opener = null; tab.location.href = d[which]; } else window.location.assign(d[which]); })
      .catch(() => { if (tab) tab.close(); });
  };

  const reference = hasApi && (
    <>
      <button type="button" onClick={() => openReference('redoc_url')} className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[var(--brand-primary-dark)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-forest)]"><BookOpen size={16} />API reference<ArrowUpRight size={15} /></button>
      <button type="button" onClick={() => openReference('swagger_url')} className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-800 hover:bg-gray-50"><Terminal size={16} />Swagger<ArrowUpRight size={15} /></button>
    </>
  );
  return (
    <div className="space-y-8">
      {!embedded && (
        <div>
          <p className="text-sm font-semibold text-[var(--brand-primary-dark)]">Account</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-gray-900 mt-1">{hasApi ? 'Wallet and API' : 'Wallet'} for {profile.name}</h1>
        </div>
      )}

      {data.status !== 'active' && <Note tone="error">This account is suspended: checks and API calls are refused. Contact FarmIntelytics.</Note>}
      {err && <Note tone="error">{err}</Note>}

      {/* The money: on the wallet's first page only, not repeated on every API page (owner, 24 Dec 2026). */}
      {page === 'overview' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Figure main label="Balance" value={naira(data.balance_minor)} sub="Prepaid wallet"
            tip={<InfoTip text="What is in your wallet now. Each live check holds its cost first; when it finishes only the area really checked is charged and the rest comes back." side="bottom" />} />
          <Figure label="Spent this month" value={naira(data.usage?.spend_minor)} sub={current?.month}
            tip={<InfoTip text="Charges for finished live checks this month, after any part of a hold that came back." side="bottom" />} />
          <Figure label="Hectares checked this month" value={(data.usage?.hectares_checked ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
            sub={product ? `${naira(product.price_per_unit_minor, product.currency)} per hectare` : ''}
            tip={<InfoTip text="The total area of the plots checked with live keys this month. A plot under a hectare counts its fraction." side="bottom" />} />
          {hasApi && <Figure label="Free tests used" value={product ? `${used.requests} of ${product.test_max_requests}` : '—'}
            sub={product ? `${Number(used.hectares).toFixed(2)} of ${product.test_units_per_day} ha, up to ${product.test_max_ha_per_request} ha a request` : ''}
            tip={<InfoTip text="Test keys run the same real check, free, up to your plan's allowance in total (not per day). After that, use a live key." side="bottom" />}>
            {product && <div className="mt-3 h-1.5 overflow-hidden rounded-sm bg-gray-200"><div className="h-full bg-[var(--brand-primary-dark)]" style={{ width: `${testPct}%` }} /></div>}
          </Figure>}
        </div>
      )}

      <div className={`grid grid-cols-1 gap-6 items-start ${embedded ? '' : 'lg:grid-cols-[220px_1fr]'}`}>
        {/* Sub-pages */}
        {!embedded && <nav className="lg:sticky lg:top-20" aria-label="Account pages">
          {subpages.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setPage(id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-left ${page === id ? 'bg-[var(--brand-primary)] text-white font-semibold' : 'text-gray-700 hover:bg-gray-50'}`}>
              <Icon size={16} /> {label}
            </button>
          ))}
        </nav>}

        <div className="space-y-6 min-w-0">
          {page === 'overview' && (
            <>
              <Card className="space-y-4">
                <CardHeader title="Your products and prices" text="What your plan lets you use, its price and its limits. FarmIntelytics sets the prices in your plan." />
                {data.products.map((p) => (
                  <div key={p.code} className="grid gap-3 rounded-lg bg-gray-50 p-4 text-sm sm:grid-cols-3">
                    <div className="min-w-0"><p className="text-xs text-gray-600">Product</p><p className="font-semibold text-gray-900">{p.name}</p></div>
                    <div className="min-w-0"><p className="flex items-center gap-1 text-xs text-gray-600">Price <InfoTip text={H.price || 'Price per hectare of the plots checked.'} /></p><p className="font-semibold text-gray-900">{naira(p.price_per_unit_minor, p.currency)} per hectare</p></div>
                    <div className="min-w-0"><p className="flex items-center gap-1 text-xs text-gray-600">Plots per request <InfoTip text="The most plots one request may hold. Larger files are refused before anything is charged." /></p><p className="font-semibold text-gray-900">Up to {p.max_units_per_request}</p></div>
                  </div>
                ))}
              </Card>
              <Card className="space-y-4">
                <CardHeader title="Latest transactions" text="The last six entries of your wallet."
                  actions={<button type="button" onClick={() => setPage('transactions')} className="text-sm font-semibold text-[var(--brand-primary-dark)] hover:underline">All transactions</button>} />
                <Statement entries={(current?.entries || []).slice(-6)} />
              </Card>
            </>
          )}

          {page === 'transactions' && (
            <Card className="space-y-4">
              <CardHeader title="Transactions" text="Every top-up, hold, release and charge of the month, newest first, with the balance after each."
                actions={<label className="flex items-center gap-2 text-sm text-gray-700">Month <input type="month" value={month} max={thisMonth()} onChange={(e) => setMonth(e.target.value || thisMonth())} className="min-h-[40px] rounded-lg border border-gray-300 px-3" /></label>} />
              {statement?.usage && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  {[['Live checks', statement.usage.eudr_checks?.checks ?? 0], ['Hectares checked', (statement.usage.hectares_checked ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })],
                    ['Spent', naira(statement.usage.spend_minor)], ['Topped up', naira(statement.usage.topups_minor)]].map(([k, v]) => (
                    <div key={k} className="min-w-0 rounded-lg bg-gray-50 px-4 py-3"><p className="text-xs text-gray-600">{k}</p><p className="truncate font-semibold tabular-nums text-gray-900">{v}</p></div>
                  ))}
                </div>
              )}
              {statement ? <Statement entries={statement.entries} /> : <PageLoader />}
            </Card>
          )}

          {page === 'keys' && (
            <Card className="space-y-5">
              <CardHeader title="API keys" text="Test keys (fi_test_…) run the real checks free, within your test allowance. Live keys (fi_live_…) are charged from your wallet. A key is shown in full only once, when it is made." actions={reference} />
              {shown && <Secret label={shown.label} value={shown.value} />}
              <div className="divide-y divide-gray-200 border-y border-gray-200">
                {data.keys.length === 0 && <p className="py-4 text-sm text-gray-600">No keys yet.</p>}
                {data.keys.map((k) => (
                  <div key={k.id} className="flex flex-wrap items-center gap-3 py-4">
                    <KeyRound size={16} className="text-gray-400" />
                    <span className="text-sm font-semibold">{k.name}</span>
                    <code className="text-xs text-gray-600">{k.shown}</code>
                    <span className={`text-xs font-semibold ${k.active ? (k.mode === 'live' ? 'text-[var(--brand-primary-dark)]' : 'text-gray-700') : 'text-gray-500'}`}>{k.active ? (k.mode === 'live' ? 'Live' : 'Test') : 'Revoked'}</span>
                    <span className="text-xs text-gray-600 mr-auto">{k.last_used_at ? `Last used ${new Date(k.last_used_at).toLocaleString()}` : 'Not used yet'}</span>
                    {isAdmin && k.active && (
                      <>
                        <Button variant="secondary" disabled={!!busy} onClick={() => act('rot', async () => { const r = await rotateApiKey(k.id); setShown({ label: `New key for ${r.name}`, value: r.key }); })}><RefreshCw size={14} />Rotate</Button>
                        <Button variant="secondary" disabled={!!busy} onClick={async () => { if (await confirm(`Revoke the key "${k.name}"? Calls with it stop at once.`, { typed: true, action: 'Revoke' })) act('rev', () => revokeApiKey(k.id)); }}><Trash2 size={14} />Revoke</Button>
                      </>
                    )}
                    {k.active && <KeyIps k={k} isAdmin={isAdmin} busy={!!busy} onSave={(ips) => act('ips', () => setApiKeyIps(k.id, ips))} />}
                  </div>
                ))}
              </div>
              {isAdmin && (
                <div className="flex flex-wrap items-end gap-3 pt-1">
                  <Field label="Key name" help={H.keyName} className="flex-1 min-w-[180px]"><input className={inputCls} value={keyName} onChange={(e) => setKeyName(e.target.value)} placeholder="e.g. ERP server" /></Field>
                  <Field label="Mode" help={H.keyMode}><select className={inputCls} value={keyMode} onChange={(e) => setKeyMode(e.target.value)}><option value="test">Test (free)</option><option value="live">Live (charged)</option></select></Field>
                  <Button disabled={!!busy} onClick={() => act('new', async () => { const r = await createApiKey(keyName || 'Default', keyMode); setShown({ label: `Your ${r.mode} key "${r.name}"`, value: r.key }); setKeyName(''); })}>Create key</Button>
                </div>
              )}
            </Card>
          )}

          {page === 'callback' && (
            <Card className="space-y-5">
              <CardHeader title="Callback" text="When a check ends, we send its result to this https address, signed with your secret in the FI-Signature header. If your server does not answer with a 2xx, we try 5 more times over about 7 hours." actions={reference} />
              {shown && <Secret label={shown.label} value={shown.value} />}
              <div className="flex flex-wrap items-end gap-3">
                <Field label="Callback URL" help={H.callback} className="flex-1 min-w-[240px]"><input className={inputCls} value={hook} disabled={!isAdmin} onChange={(e) => setHook(e.target.value)} placeholder="https://your-system.example/eudr-webhook" /></Field>
                {isAdmin && <Button disabled={!!busy} onClick={() => act('hook', async () => { const r = await saveWebhook(hook); if (r.webhook_secret) setShown({ label: 'Your webhook signing secret', value: r.webhook_secret }); })}>Save</Button>}
                {isAdmin && <Button variant="secondary" disabled={!!busy} onClick={() => act('sec', async () => { const r = await saveWebhook(hook, true); setShown({ label: 'Your new webhook signing secret', value: r.webhook_secret }); })}>New signing secret</Button>}
              </div>
            </Card>
          )}

          {page === 'traces' && <TracesSection isAdmin={isAdmin} />}

          {page === 'start' && (
            <Card className="space-y-5 text-sm text-gray-700">
              <CardHeader title="Get started" text={`Four calls from a test key to a result. Every path starts with ${base}.`} actions={reference} />
              <ol className="grid gap-3 sm:grid-cols-2">
                {[['Make a test key', 'Under API keys. Free, within your plan’s test allowance.'],
                  ['Check your plots, free', 'POST /eudr/validate answers at once, plot by plot, with the EU information system’s rules.'],
                  ['Send them for the check', 'POST /eudr/checks answers 202 with a check id. Send an Idempotency-Key so a retry is never charged twice.'],
                  ['Read the result', 'GET /eudr/checks/{id}, or wait for your callback; then download the EU file with /geojson.']].map(([t, d], i) => (
                  <li key={t} className="rounded-lg bg-gray-50 p-4"><p className="text-xs font-semibold text-gray-600">Step {i + 1}</p><p className="font-semibold text-gray-900 mt-1">{t}</p><p className="mt-1">{d}</p></li>
                ))}
              </ol>
              <div>
                <p className="font-semibold text-gray-900 mb-2 flex items-center gap-2"><Coins size={15} /> A first request (a plot of about 0.8 ha, within a test key's limit)</p>
                <pre className="overflow-x-auto rounded-lg bg-gray-50 p-4 text-xs leading-relaxed">{curl}</pre>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
