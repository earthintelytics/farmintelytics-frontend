/**
 * The Carbon estimator, the FarmIntelytics team's tool (owner, 26 Dec 2026: "like the suitability model, not what you
 * give a company to use"). Opened from the team hub at /tools/carbon-estimator with the team's sign-in. Choose the
 * client (an organisation, or a new client who is not on FarmIntelytics), then the same balance pages as Group carbon
 * (CarbonBalancePage), each call made for that client (carbonApi.teamApi). The client receives the report and workbook.
 * Help and FAQ and the Glossary sit beside the balances, as in a service.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ThemeButton } from '../monitoring/shared/dashboard/layout/ServiceTopBar';
import { ErrorNote, PageLoader } from '../../components/page/PageKit';
import { inputCls } from '../../components/page/useLoader';
import CropGlossary from '../monitoring/shared/CropGlossary';
import CarbonBalancePage from './CarbonBalancePage';
import CarbonHelpPage from './CarbonHelpPage';
import { CARBON_GROUPS, CARBON_WORDS } from './carbonGlossary';
import { CarbonApi, teamApi } from './carbonApi';

const TABS = [['balances', 'Balances'], ['help', 'Help and FAQ'], ['glossary', 'Glossary']];
const NEW = '__new__';
const asId = (name) => name.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 100);

export default function CarbonEstimatorTool({ onBack, onSignOut }) {
  const [params, setParams] = useSearchParams();
  const company = params.get('client') || '';
  const [tab, setTab] = useState('balances');
  const [focus, setFocus] = useState(null);
  const [clients, setClients] = useState(null);
  const [err, setErr] = useState('');
  const [picking, setPicking] = useState('');
  const [newName, setNewName] = useState('');
  const api = useMemo(() => teamApi(company), [company]);

  // The clients come from the team's list (every organisation, and clients with a balance but no organisation).
  const loadClients = useCallback(() => teamApi('').call('/carbon/team/clients')
    .then((d) => setClients(d.items || [])).catch((e) => setErr(e.message)), []);
  useEffect(() => { loadClients(); }, [loadClients, company]);   // a new client appears once it has a balance

  // "How it is worked out, in the Glossary" from a (?) on the balance: the Glossary tab at that word.
  useEffect(() => {
    const open = (e) => { if (e.detail?.key) { setFocus(e.detail.key); setTab('glossary'); } };
    window.addEventListener('fi:open-glossary', open);
    return () => window.removeEventListener('fi:open-glossary', open);
  }, []);

  const choose = (id) => {
    setParams((p) => {
      const q = new URLSearchParams(p);
      ['cb', 'cb_new'].forEach((k) => q.delete(k));
      if (id) q.set('client', id); else q.delete('client');
      return q;
    });
    setPicking('');
    setNewName('');
    setTab('balances');
  };
  const current = (clients || []).find((c) => c.id === company);
  const clientName = current?.name || (company ? company.replace(/[_-]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()) : '');

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] font-sans">
      <header className="bg-white border-b border-gray-200">
        <div className="w-full px-4 sm:px-6 lg:px-8 2xl:px-10 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {onBack && <button onClick={onBack} aria-label="Back to the hub" className="p-2 rounded-lg hover:bg-gray-100 text-gray-600"><ArrowLeft size={18} /></button>}
            <div className="leading-tight">
              <p className="font-display text-base font-semibold">Carbon estimator{clientName ? ` · ${clientName}` : ''}</p>
              <p className="text-xs text-[var(--text-muted)]">FarmIntelytics team</p>
            </div>
          </div>
          <div className="flex items-center gap-1"><ThemeButton />
            {onSignOut && <button onClick={onSignOut} className="px-4 py-2 rounded-[10px] text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100">Sign out</button>}</div>
        </div>
      </header>

      <main className="w-full px-4 sm:px-6 lg:px-8 2xl:px-10 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <h1 className="font-display text-3xl font-semibold tracking-tight">A project's carbon balance, before it starts</h1>
            <p className="mt-2 text-sm text-gray-600">Choose the client, then build the balance from their plan, answer what is missing and calculate. Send them the report and the workbook; clients do not run it themselves.</p>
          </div>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">Client
            <select className={`${inputCls} min-w-[16rem]`} value={picking === NEW ? NEW : company}
              onChange={(e) => (e.target.value === NEW ? setPicking(NEW) : choose(e.target.value))} aria-label="Client">
              <option value="">Choose a client</option>
              {company && !current && <option value={company}>{clientName} (new)</option>}
              {(clients || []).filter((c) => c.balances > 0 || c.organisation).map((c) => (
                <option key={c.id} value={c.id}>{c.name}{c.balances ? ` · ${c.balances} ${c.balances === 1 ? 'balance' : 'balances'}` : ''}</option>
              ))}
              <option value={NEW}>A new client, not on FarmIntelytics…</option>
            </select>
          </label>
        </div>

        {picking === NEW && (
          <form className="flex flex-wrap items-end gap-3 rounded-2xl border border-gray-200 bg-white p-4"
            onSubmit={(e) => { e.preventDefault(); if (asId(newName)) choose(asId(newName)); }}>
            <label className="flex min-w-[16rem] flex-1 flex-col gap-1 text-sm font-medium text-gray-700">The client's name
              <input className={inputCls} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="For example: Green Delta Ventures" autoFocus />
            </label>
            <button type="submit" disabled={!asId(newName)} className="rounded-xl bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-white disabled:bg-gray-300">Use this client</button>
            <button type="button" onClick={() => setPicking('')} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancel</button>
          </form>
        )}

        <nav className="flex gap-8 border-b border-gray-200 overflow-x-auto [scrollbar-width:none]">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)}
              className={`-mb-px whitespace-nowrap border-b-2 pb-3 text-sm font-medium ${tab === id ? 'border-green-600 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{label}</button>
          ))}
        </nav>

        {err && <ErrorNote message={err} />}
        {tab === 'help' && <CarbonHelpPage service="carbon-estimator" />}
        {tab === 'glossary' && (
          <CropGlossary entries={[]} extra={CARBON_WORDS} extraGroups={CARBON_GROUPS} extraTitle="Carbon estimator words" cropName="Carbon estimator" focusKey={focus} />
        )}
        {tab === 'balances' && (clients == null && !err ? <PageLoader /> : !company ? (
          <p className="rounded-2xl border border-gray-200 bg-white p-6 text-sm text-gray-700">Choose the client above to see their balances or start one. A client who is not on FarmIntelytics yet can be added by name.</p>
        ) : (
          <CarbonApi.Provider value={api}>
            <CarbonBalancePage key={company} service="carbon-estimator" />
          </CarbonApi.Provider>
        ))}
      </main>
    </div>
  );
}
