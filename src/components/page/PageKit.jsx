/**
 * Building blocks for pages inside the portal layout (service page kinds): soft grey cards without outlines,
 * square-cornered buttons and tags, sentence case, status colours from tokens, no glows (owner, 16 Dec 2026).
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useModalHelp } from './ModalHelp';


/** A page (or a panel) still loading: a spinner in the centre with what is loading under it (owner, 7 Dec 2026). */
export const PageLoader = ({ label = 'Loading…' }) => (
  <div role="status" aria-live="polite" className="flex min-h-[40vh] w-full flex-col items-center justify-center gap-3 text-sm text-gray-500">
    <span aria-hidden="true" className="h-8 w-8 animate-spin rounded-full border-[3px] border-gray-200 border-t-green-700" />
    <span>{label}</span>
  </div>
);

export const PageHeader = ({ title, text, actions }) => (
  <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
    <div>
      {title && <h2 className="font-display text-3xl font-semibold text-gray-900 tracking-tight">{title}</h2>}
      {text && <p className={`text-sm text-gray-500 max-w-2xl${title ? ' mt-2' : ''}`}>{text}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
  </div>
);

export const Card = ({ children, className = '' }) => (
  <div className={`bg-gray-50 rounded-2xl ${className}`}>{children}</div>
);

/** Shown when the backend endpoint for a page does not exist yet. */
export const NotConnectedNote = ({ what }) => (
  <div className="rounded-2xl bg-gray-50 px-5 py-4 text-sm text-gray-800">
    {what} is not connected yet. Nothing is shown until it is: no sample data.
  </div>
);

/** A problem or caution opens as a dialog in the middle of the screen (owner, 16 Dec 2026), not a red bar that is easy to
 *  miss: what happened, what to do, and Try again where it helps. Closing it hides it until the message changes. */
const titleFor = (m) => {
  const t = String(m || '').toLowerCase();
  if (/balance|top up|top-up|wallet|insufficient|credit/.test(t)) return 'Your wallet needs a top up';
  if (/not connected|network|failed to fetch|timed out|unavailable|try again later/.test(t)) return 'We could not reach the service';
  if (/not set up|not switched on|permission|not allowed|forbidden/.test(t)) return 'This is not available to you yet';
  return 'This could not be done';
};
export const ErrorNote = ({ message, onRetry }) => {
  const [closed, setClosed] = useState('');
  useEffect(() => {
    if (!message || closed === message) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setClosed(message); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [message, closed]);
  if (!message) return null;
  // Closed: a quiet line stays on the page, so a page that could not load is never left blank.
  if (closed === message) {
    return (
      <div className="flex items-center justify-between gap-4 rounded-2xl bg-gray-50 px-5 py-3 text-sm text-gray-700">
        <span className="min-w-0 break-words"><span className="font-semibold text-amber-800">{titleFor(message)}.</span> {message}</span>
        {onRetry && <button type="button" onClick={onRetry} className="shrink-0 rounded-md bg-gray-100 px-3 py-1.5 text-sm font-medium hover:bg-gray-200">Try again</button>}
      </div>
    );
  }
  return createPortal(
    <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/40 p-4" role="alertdialog" aria-modal="true" aria-label={titleFor(message)} onClick={() => setClosed(message)}>
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <AlertTriangle size={22} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-display text-lg font-semibold text-gray-900">{titleFor(message)}</p>
            <p className="mt-1.5 text-sm text-gray-700 break-words">{message}</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          {onRetry && <button type="button" onClick={onRetry} className="rounded-md bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white">Try again</button>}
          <button type="button" onClick={() => setClosed(message)} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-200">Close</button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

/** Money in a window (owner, 18 Dec 2026: "pop-ups for amounts, money transactions, errors and failures"): what is
 *  being paid for, the amounts, the balance before and after, and a plain question before anything is paid. lines:
 *  [[label, value], ...]; the last line is the total. short: the wallet cannot cover it. */
export const ConfirmPay = ({ title, text, lines = [], question, confirmLabel, busy, short, onConfirm, onCancel }) => createPortal(
  <div className="fixed inset-0 z-[1100] flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-8" role="dialog" aria-modal="true" aria-label={title} onClick={() => !busy && onCancel()}>
    <div className="w-full max-w-lg space-y-4 rounded-lg bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
      <div>
        <p className="font-display text-xl font-semibold text-gray-900">{title}</p>
        {text && <p className="mt-1 text-sm text-gray-600">{text}</p>}
      </div>
      {lines.length > 0 && (
        <dl className="divide-y divide-gray-100 rounded-2xl bg-gray-50 px-4 text-sm">
          {lines.map(([k, v, strong]) => (
            <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-gray-600">{k}</dt><dd className={`text-right tabular-nums ${strong ? 'font-semibold text-gray-900' : 'text-gray-900'}`}>{v}</dd></div>
          ))}
        </dl>
      )}
      {short ? <p className="text-sm text-gray-800">{short}</p> : question && <p className="text-sm text-gray-700">{question}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-200 disabled:opacity-50">Cancel</button>
        <button type="button" onClick={onConfirm} disabled={busy || !!short} className="rounded-md bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Working…' : confirmLabel}</button>
      </div>
    </div>
  </div>,
  document.body,
);

/** What was done and what it cost, in a window once a paid action succeeds (a receipt on the screen). */
export const DoneNote = ({ title, text, lines = [], onClose, action }) => createPortal(
  <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
    <div className="w-full max-w-md space-y-4 rounded-lg bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-start gap-3">
        <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold text-gray-900">{title}</p>
          {text && <p className="mt-1 text-sm text-gray-700">{text}</p>}
        </div>
      </div>
      {lines.length > 0 && (
        <dl className="divide-y divide-gray-100 rounded-2xl bg-gray-50 px-4 text-sm">
          {lines.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-gray-600">{k}</dt><dd className="text-right tabular-nums text-gray-900">{v}</dd></div>)}
        </dl>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-200">Close</button>
        {action && <button type="button" onClick={action.onClick} className="rounded-md bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white">{action.label}</button>}
      </div>
    </div>
  </div>,
  document.body,
);

export const EmptyState = ({ title, text, action }) => (
  <div className="rounded-2xl bg-gray-50 px-6 py-12 text-center">
    <p className="font-semibold text-gray-900">{title}</p>
    {text && <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">{text}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

const PILL = {
  good: 'bg-gray-50 text-[var(--brand-primary-dark)] ',
  warning: 'bg-gray-50 text-[var(--status-warning)] ',
  critical: 'bg-red-50 text-[var(--status-critical)] ',
  info: 'bg-sky-50 text-[var(--status-info)] ',
  neutral: 'bg-gray-100 text-gray-700',
};
export const StatusPill = ({ tone = 'neutral', children }) => (
  <span className={`inline-flex items-center text-xs font-semibold px-1.5 py-0.5 rounded ${PILL[tone] || PILL.neutral}`}>{children}</span>
);

export const PrimaryButton = ({ children, className = '', ...props }) => (
  <button {...props} className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-forest)] disabled:bg-gray-200 disabled:text-gray-500 disabled:cursor-not-allowed ${className}`}>{children}</button>
);

export const SecondaryButton = ({ children, className = '', ...props }) => (
  <button {...props} className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-gray-800 bg-gray-100 hover:bg-gray-200 disabled:text-gray-400 disabled:hover:bg-gray-100 disabled:cursor-not-allowed ${className}`}>{children}</button>
);

export const Field = ({ label, hint, error, required = false, children }) => (
  <label className="block">
    <span className="block text-sm font-semibold text-gray-800 mb-1.5">{label}{required && <span className="text-red-600" aria-label="required"> *</span>}</span>
    {children}
    {error ? <span className="block text-xs text-red-700 mt-1">{error}</span> : hint && <span className="block text-xs text-gray-500 mt-1">{hint}</span>}
  </label>
);

export const Modal = ({ title, children, onClose, footer, wide = false, help }) => {
  const { button, panel } = useModalHelp(help);
  return (
    <div className="fixed inset-0 z-[1100] bg-gray-900/30 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} onClick={onClose}>
      <div className={`w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-xl p-7 space-y-5`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2.5">
          <h3 className="font-display text-xl font-semibold text-gray-900">{title}</h3>
          {button}
        </div>
        {panel}
        {children}
        {footer && <div className="flex justify-end gap-3 pt-2">{footer}</div>}
      </div>
    </div>
  );
};

/** A short number for a list: 950, 1.2K, 3.4M (owner, 25 Dec 2026: counts can reach millions). */
export const shortCount = (n) => {
  const v = Number(n || 0);
  if (v < 1000) return v.toLocaleString();
  if (v < 1e6) return `${(v / 1e3).toFixed(v < 1e4 ? 1 : 0).replace(/\.0$/, '')}K`;
  return `${(v / 1e6).toFixed(v < 1e7 ? 1 : 0).replace(/\.0$/, '')}M`;
};

/** A filter as one drop-down instead of a row of buttons with counts (owner, 25 Dec 2026). options: [[id, label, count?]]. */
export const FilterSelect = ({ label = 'Show', value, onChange, options, className = '' }) => (
  <label className={`inline-flex items-center gap-2 text-sm ${className}`}>
    <span className="font-semibold text-gray-600">{label}</span>
    <select value={value} onChange={(e) => onChange(e.target.value)}
      className="min-h-[40px] min-w-[14rem] cursor-pointer rounded-xl border border-gray-200 bg-white px-3 text-sm font-semibold text-gray-900 outline-none hover:border-gray-300 focus:border-[var(--brand-primary-dark)]">
      {options.map(([id, text, n]) => <option key={id} value={id}>{n == null ? text : `${text} (${shortCount(n)})`}</option>)}
    </select>
  </label>
);

/** A figure that fits its box at any size (owner, 25 Dec 2026: "what if we have 1,000 or 2 million?"): numbers from
 *  100,000 up are shortened (2.1M, 345K) with the exact value on hover, and the text steps down as it grows. */
export const bigNum = (n) => {
  const v = Number(n || 0);
  return Math.abs(v) < 100000 ? v.toLocaleString() : shortCount(v);
};
export const fitSize = (value, base = 'text-4xl') => {
  const len = String(value ?? '').length;
  const steps = ['text-4xl', 'text-3xl', 'text-2xl', 'text-xl', 'text-lg'];
  const start = Math.max(0, steps.indexOf(base));
  const down = len <= 7 ? 0 : len <= 10 ? 1 : len <= 14 ? 2 : len <= 18 ? 3 : 4;
  return steps[Math.min(steps.length - 1, start + down)];
};
export const FigureValue = ({ value, exact, base = 'text-4xl', className = '' }) => (
  <p title={exact != null ? String(exact) : String(value ?? '')}
    className={`font-display ${fitSize(value, base)} font-semibold tracking-tight tabular-nums leading-tight text-gray-900 whitespace-nowrap overflow-hidden text-ellipsis ${className}`}>{value}</p>
);

