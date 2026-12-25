import { ArrowRight } from 'lucide-react';
import { useCallback } from 'react';
import { serviceCall } from '../../services/serviceClient';
import { useLoader } from '../../components/page/useLoader';
import { Card, EmptyState, ErrorNote, PageHeader, PageLoader, PrimaryButton, SecondaryButton, StatusPill } from '../../components/page/PageKit';

/**
 * What the EUDR overview adds below its figures (owner, 24 Dec 2026: "aggregate information about what we've run, the
 * grouping we've run, the list of runs, how many passed"): what to do next, where the plots stand step by step, month
 * by month, by commodity and through the API, how each upload is grouped, and every upload. Also the passport's own
 * overview (members and parcels, by group, and the checks run). Figures from GET /eudr/overview; nothing is estimated.
 */
const num = (n) => Number(n || 0).toLocaleString('en-GB');
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
const day = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const month = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
const sum = (o, keys) => keys.reduce((a, k) => a + Number((o || {})[k] || 0), 0);

function Tile({ label, value, text }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-gray-600">{label}</p>
      <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-gray-900">{value}</p>
      {text && <p className="mt-1 text-xs text-gray-500">{text}</p>}
    </Card>
  );
}

/** How many plots are past each step: one hue, each bar out of its own total, the figure beside it. */
function StepBars({ steps }) {
  return (
    <ul className="divide-y divide-gray-100">
      {steps.map((s) => {
        const share = s.total ? Math.min(1, s.done / s.total) : 0;
        return (
          <li key={s.label} className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_8rem] sm:items-center"
            title={`${s.label}: ${num(s.done)} of ${num(s.total)} (${pct(s.done, s.total)}%)`}>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900">{s.label}</p>
              {s.text && <p className="text-xs text-gray-500">{s.text}</p>}
            </div>
            <div className="h-2 overflow-hidden rounded-sm bg-gray-200" role="img" aria-label={`${pct(s.done, s.total)}%`}>
              <div className="h-full rounded-sm bg-[var(--brand-primary)]" style={{ width: `${Math.round(share * 100)}%` }} />
            </div>
            <p className="text-sm tabular-nums text-gray-700 sm:text-right">{num(s.done)} of {num(s.total)} <span className="text-gray-500">· {pct(s.done, s.total)}%</span></p>
          </li>
        );
      })}
    </ul>
  );
}

/** Plots checked month by month: one series, the hovered month's figures in its tooltip, the latest labelled. */
function MonthBars({ months }) {
  if (!months?.length) return null;
  const max = Math.max(1, ...months.map((m) => m.plots));
  return (
    <div>
      <div className="flex h-40 items-end gap-2 border-b border-gray-200" role="img" aria-label="Plots checked each month">
        {months.map((m, i) => (
          <div key={m.month} className="group flex h-full flex-1 flex-col items-center justify-end" title={`${month(m.month)}: ${plural(m.plots, 'plot')} checked in ${plural(m.uploads, 'upload')}, ${num(m.ready)} ready`}>
            {i === months.length - 1 && <span className="mb-1 text-xs tabular-nums text-gray-700">{num(m.plots)}</span>}
            <div className="w-full max-w-[2.5rem] rounded-t-[4px] bg-[var(--brand-primary)] group-hover:bg-[var(--brand-primary-dark)]" style={{ height: `${Math.max(2, (85 * m.plots) / max)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {months.map((m) => <span key={m.month} className="flex-1 text-center text-xs text-gray-500">{month(m.month)}</span>)}
      </div>
    </div>
  );
}

function Section({ title, text, children, actions }) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-gray-900">{title}</h3>
          {text && <p className="text-sm text-gray-500">{text}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function UploadsMore({ data, onOpen, openUpload }) {
  const t = data.totals;
  const open = openUpload;
  const s = t.stopped_at || {};
  const legalAsked = Object.values(t.legality || {}).some(Boolean);
  const pastDefo = Math.max(0, t.located - (s.Deforestation || 0) - (s.Waiting || 0));
  const pastLegal = Math.max(0, pastDefo - (s.Legality || 0));
  const pastSign = Math.max(0, pastLegal - (s['Sign-off'] || 0));
  const flagged = sum(t.deforestation, ['review', 'fail']);
  const steps = [
    { label: 'Passed the basic topological check', done: t.located, total: t.plots_sent, text: t.with_errors ? `${plural(t.with_errors, 'plot')} with errors were not checked further.` : '' },
    { label: 'No deforestation after 31 December 2020, or cleared on the ground', done: pastDefo, total: t.located,
      text: flagged ? `${plural(flagged, 'plot')} flagged on the deforestation map; ${num((t.ground || {}).open)} still to check on the ground.` : '' },
    ...(legalAsked ? [
      { label: 'Legality answered and passing', done: pastLegal, total: t.located, text: 'Plots sent without legality count as passed here.' },
      { label: 'Signed by your auditor', done: pastSign, total: t.located },
    ] : []),
    { label: 'Ready to file to EU TRACES', done: t.ready, total: t.located },
    { label: 'Filed to EU TRACES (production)', done: t.filed_plots, total: t.ready, text: 'Statements filed to the EU test system are not counted.' },
  ];
  const crops = Object.entries(t.crops || {}).sort((a, b) => b[1] - a[1]);
  return (
    <div className="space-y-10">
      {data.next_steps?.length > 0 && (
        <Section title="What to do next" text="Across all your uploads, the biggest first. Each opens the upload with the most of it.">
          <ul className="divide-y divide-gray-100 rounded-2xl bg-gray-50 px-5">
            {data.next_steps.map((n) => (
              <li key={n.kind} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900">{n.text}</p>
                  <p className="text-xs text-gray-500">Most of them are in {n.upload}.</p>
                </div>
                <SecondaryButton onClick={() => open(n.upload_id, n.tab)}>Open {n.upload}<ArrowRight size={15} /></SecondaryButton>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Where your plots stand, step by step" text="Every plot checked in your uploads, through each step the EU needs before a plot can be filed.">
        <StepBars steps={steps} />
      </Section>

      <div className="grid gap-10 lg:grid-cols-2">
        <Section title="Plots checked each month" text="Hover over a month to see its uploads and how many plots are ready.">
          <MonthBars months={data.by_month} />
        </Section>
        <Section title="By commodity" text="The plots checked, by the crop each upload or plot names.">
          <ul className="divide-y divide-gray-100">
            {crops.map(([c, n]) => (
              <li key={c} className="flex items-center justify-between py-2 text-sm"><span className="capitalize text-gray-800">{c.replace('_', ' ')}</span><span className="tabular-nums text-gray-700">{plural(n, 'plot')}</span></li>
            ))}
          </ul>
          {data.api && (
            <p className="text-sm text-gray-600">Through the API, your software also ran {plural(data.api.checks, 'check')} on {plural(data.api.plots, 'plot')}:
              {' '}{num(data.api.deforestation?.pass)} with no deforestation found, {num(data.api.deforestation?.review)} to review and {num(data.api.deforestation?.fail)} failed.</p>
          )}
        </Section>
      </div>

      <Section title="How your plots are grouped" text="Each upload's reports are made per group: by farmer, or by a column of your file such as the estate or the co-operative.">
        <div className="fi-table-wrap">
          <table className="fi-table">
            <thead><tr><th>Upload</th><th>Grouped by</th><th className="!text-right">Groups</th><th className="!text-right">Every plot ready</th><th className="!text-right">With a flagged plot</th><th>Largest groups</th></tr></thead>
            <tbody>{data.groupings.map((g) => (
              <tr key={g.upload_id} className="cursor-pointer" onClick={() => open(g.upload_id, 'plots')}>
                <td className="font-semibold text-gray-900">{g.upload}</td>
                <td>{g.label}</td>
                <td className="fi-num">{num(g.groups)}</td>
                <td className="fi-num">{num(g.ready)}</td>
                <td className="fi-num">{num(g.with_flags)}</td>
                <td className="text-xs text-gray-600">{(g.largest || []).slice(0, 3).map((x) => `${x.name} (${num(x.plots)})`).join(', ')}</td>
              </tr>))}</tbody>
          </table>
        </div>
      </Section>

      <Section title="Your uploads" text="Newest first. Open one to see its plots, ground checks, legality and filing."
        actions={<SecondaryButton onClick={() => onOpen?.('screen')}>All uploads</SecondaryButton>}>
        <div className="fi-table-wrap">
          <table className="fi-table">
            <thead><tr><th>Upload</th><th>Status</th><th className="!text-right">Plots checked</th><th className="!text-right">Ready</th><th className="!text-right">Flagged</th>
              <th className="!text-right">To check on the ground</th><th className="!text-right">Legality signed</th><th className="!text-right">Filed</th></tr></thead>
            <tbody>{data.upload_list.map((u) => {
              const legal = sum(u.legality, ['not_started', 'to_fill', 'to_fix', 'waiting_signature', 'signed']);
              return (
                <tr key={u.id} className="cursor-pointer" onClick={() => open(u.id, 'plots')}>
                  <td><p className="font-semibold text-gray-900">{u.name}</p><p className="text-xs text-gray-500">{day(u.created_at)} · grouped by {u.grouped_by.toLowerCase()}</p></td>
                  <td><StatusPill tone={u.status === 'done' ? 'good' : u.status === 'waiting_funds' ? 'warning' : 'neutral'}>{u.status_word}</StatusPill></td>
                  <td className="fi-num">{num(u.located)}{u.with_errors ? <span className="block text-xs text-gray-500">{num(u.with_errors)} with errors</span> : null}</td>
                  <td className="fi-num">{num(u.ready)}</td>
                  <td className="fi-num">{num(sum(u.deforestation, ['review', 'fail']))}</td>
                  <td className="fi-num">{num((u.ground || {}).open)}</td>
                  <td className="fi-num">{legal ? `${num((u.legality || {}).signed)} of ${num(legal)}` : '–'}</td>
                  <td className="fi-num">{num(u.filed_plots)}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

function MembersHome({ data, onOpen }) {
  const t = data.totals;
  if (!t.members) {
    return <EmptyState title="No members yet" text="Add your members and their parcels, or bring in the farmers of an EUDR upload. Their checks are added up here."
      action={<PrimaryButton onClick={() => onOpen?.('eudr-passport')}>Open the passport</PrimaryButton>} />;
  }
  const d = t.deforestation || {};
  const checked = sum(d, ['pass', 'review', 'fail']);
  const flagged = sum(d, ['review', 'fail']);
  const legal = sum(t.legality, ['not_started', 'to_fill', 'to_fix', 'waiting_signature', 'signed']);
  const steps = [
    { label: 'Parcels checked for deforestation', done: checked, total: t.parcels },
    { label: 'No deforestation after 31 December 2020', done: d.pass || 0, total: checked,
      text: flagged ? `${plural(flagged, 'parcel')} flagged; ${num((t.ground || {}).open)} still to check on the ground.` : '' },
    ...(legal ? [{ label: 'Legality signed by your auditor', done: (t.legality || {}).signed || 0, total: legal }] : []),
    { label: 'Members whose parcels all passed', done: (t.members_by_status || {}).pass || 0, total: t.members },
  ];
  return (
    <div className="space-y-10">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile label="Members" value={num(t.members)} text={`${plural(t.parcels, 'parcel')}, ${num(t.area_ha)} ha`} />
        <Tile label="Parcels checked" value={num(checked)} text={`of ${plural(t.parcels, 'parcel')}`} />
        <Tile label="Members passed" value={num((t.members_by_status || {}).pass)} text={`${pct((t.members_by_status || {}).pass, t.members)}% of the members`} />
        <Tile label="Parcels flagged" value={num(flagged)} text={`${num((t.ground || {}).cleared)} cleared and ${num((t.ground || {}).excluded)} excluded on the ground`} />
      </div>
      <Section title="Where your members stand, step by step">
        <StepBars steps={steps} />
      </Section>
      <div className="grid gap-10 lg:grid-cols-2">
        <Section title="By group" text="Your members by the group or cluster they belong to."
          actions={<SecondaryButton onClick={() => onOpen?.('members')}>Members and parcels</SecondaryButton>}>
          <div className="fi-table-wrap">
            <table className="fi-table">
              <thead><tr><th>Group</th><th className="!text-right">Members</th><th className="!text-right">Passed</th></tr></thead>
              <tbody>{data.groupings.map((g) => (
                <tr key={g.name}><td className="font-semibold text-gray-900">{g.name}</td><td className="fi-num">{num(g.members)}</td><td className="fi-num">{num(g.passed)} <span className="text-gray-500">· {pct(g.passed, g.members)}%</span></td></tr>))}</tbody>
            </table>
          </div>
        </Section>
        <Section title="Checks run" text="The deforestation checks run on your members' parcels, newest first."
          actions={<SecondaryButton onClick={() => onOpen?.('eudr-passport')}>Open the passport</SecondaryButton>}>
          {data.runs.length ? (
            <ul className="divide-y divide-gray-100">
              {data.runs.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-gray-800">{day(r.created_at)} · {plural(r.parcels, 'parcel')}</span>
                  <StatusPill tone={['done', 'completed'].includes(r.status) ? 'good' : r.status === 'failed' ? 'critical' : 'neutral'}>{r.status}</StatusPill>
                </li>))}
            </ul>
          ) : <p className="text-sm text-gray-500">No check has been run on the members' parcels yet.</p>}
        </Section>
      </div>
    </div>
  );
}


/** The passport's overview (smallholder-eudr): its members and parcels, added up. */
export default function PassportOverview({ onOpen }) {
  const load = useCallback(() => serviceCall('/eudr/overview?scope=members', { quiet: true }), []);
  const { state, data, error, reload } = useLoader(load);
  return (
    <div className="w-full px-4 py-6 sm:px-6 lg:px-8 2xl:px-10 space-y-8">
      <PageHeader title="Passport overview" text="Your members and their parcels, added up: how many were checked, passed, flagged and signed, by group."
        actions={<PrimaryButton onClick={() => onOpen?.('eudr-passport')}>Open the passport</PrimaryButton>} />
      {state === 'loading' && <PageLoader label="Adding up your members…" />}
      {state === 'error' && <ErrorNote message={error} onRetry={reload} />}
      {state === 'ready' && data && <MembersHome data={data} onOpen={onOpen} />}
    </div>
  );
}
