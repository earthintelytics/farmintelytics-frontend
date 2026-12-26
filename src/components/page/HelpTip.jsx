/**
 * The (?) beside a word on screen (owner, 26 Dec 2026: "the (?) is very important, to be well and thoughtfully
 * designed"). One component for the carbon pages and any page that adopts it:
 * - tap or click it (phones and desktops alike), focus it with the keyboard, or rest the pointer on it a moment;
 * - a card opens above the page (never cut off by a table or a scrolling box), flips above or below to stay on screen,
 *   and points at its (?);
 * - it says what the word means and why it matters, in a sentence or two, and opens the word in the Glossary, where
 *   the full breakdown, an example and the source are;
 * - Escape or a click elsewhere closes it and gives the focus back; screen readers hear its name and its card.
 * The words come from one list (e.g. modules/carbon/carbonGlossary.js), so the (?) and the Glossary never disagree.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, HelpCircle } from 'lucide-react';

const WIDTH = 304;          // px, the card
const GAP = 10;             // px between the (?) and the card
const EDGE = 12;            // px kept from the window's edges
const fine = () => typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;

/** Opens the Glossary of the service at a word (CropDashboardLayout listens for "fi:open-glossary"). */
const openGlossaryAt = (key) => window.dispatchEvent(new CustomEvent('fi:open-glossary', { detail: { key } }));

export default function HelpTip({ word, title, text, why, glossaryKey, label, className = '' }) {
  const name = title || word?.plain || label || 'this';
  const meaning = text || word?.meaning || '';
  const reason = why ?? word?.why ?? '';
  const key = glossaryKey ?? word?.key ?? null;
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);       // opened by a click or tap: stays until closed
  const [pos, setPos] = useState(null);
  const btn = useRef(null);
  const card = useRef(null);
  const timer = useRef(0);
  const id = useId();

  const place = useCallback(() => {
    const b = btn.current?.getBoundingClientRect();
    if (!b) return;
    const h = card.current?.offsetHeight || 160;
    const below = b.bottom + GAP + h <= window.innerHeight - EDGE || b.top - GAP - h < EDGE;
    const w = Math.min(WIDTH, window.innerWidth - 2 * EDGE);
    const left = Math.max(EDGE, Math.min(b.left + b.width / 2 - w / 2, window.innerWidth - w - EDGE));
    setPos({ top: below ? b.bottom + GAP : b.top - GAP - h, left, width: w, below, arrow: b.left + b.width / 2 - left });
  }, []);

  const show = useCallback((pin = false) => { clearTimeout(timer.current); setOpen(true); if (pin) setPinned(true); }, []);
  const hide = useCallback((back = false) => {
    clearTimeout(timer.current); setOpen(false); setPinned(false); setPos(null);
    if (back) btn.current?.focus();
  }, []);
  const later = (fn, ms) => { clearTimeout(timer.current); timer.current = setTimeout(fn, ms); };

  useLayoutEffect(() => { if (open) place(); }, [open, place]);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!btn.current?.contains(e.target) && !card.current?.contains(e.target)) hide(); };
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); hide(true); } };
    const move = () => place();
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', esc, true);
    window.addEventListener('scroll', move, true);
    window.addEventListener('resize', move);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', esc, true);
      window.removeEventListener('scroll', move, true);
      window.removeEventListener('resize', move);
    };
  }, [open, hide, place]);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!meaning) return null;
  return (
    <>
      <button ref={btn} type="button" aria-label={`What is ${name}?`} aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (open && pinned) hide(); else show(true); }}
        onMouseEnter={() => { if (fine() && !pinned) later(() => show(), 220); }}
        onMouseLeave={() => { if (!pinned) later(() => hide(), 180); }}
        onFocus={(e) => { if (e.target.matches(':focus-visible')) show(); }}
        onBlur={(e) => { if (!pinned && !card.current?.contains(e.relatedTarget)) later(() => hide(), 120); }}
        className={`fi-helptip inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg align-middle text-gray-400 transition-colors hover:text-[var(--brand-primary-dark)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary-dark)] ${open ? 'text-[var(--brand-primary-dark)]' : ''} ${className}`}>
        <HelpCircle size={15} strokeWidth={2} aria-hidden="true" />
      </button>
      {open && createPortal(
        <div ref={card} id={id} role="dialog" aria-label={name}
          onMouseEnter={() => clearTimeout(timer.current)} onMouseLeave={() => { if (!pinned) later(() => hide(), 180); }}
          style={{ position: 'fixed', top: pos?.top ?? -9999, left: pos?.left ?? -9999, width: pos?.width ?? WIDTH, zIndex: 1400, visibility: pos ? 'visible' : 'hidden' }}
          className="rounded-2xl bg-white p-4 text-left shadow-[0_8px_28px_rgba(15,23,42,0.16)] ring-1 ring-gray-200">
          {pos && (
            <span aria-hidden="true" style={{ left: Math.max(14, Math.min(pos.arrow - 6, (pos.width || WIDTH) - 26)) }}
              className={`absolute h-3 w-3 rotate-45 bg-white ring-1 ring-gray-200 ${pos.below ? '-top-1.5 [clip-path:polygon(0_0,100%_0,0_100%)]' : '-bottom-1.5 [clip-path:polygon(100%_0,100%_100%,0_100%)]'}`} />
          )}
          <p className="font-display text-sm font-semibold text-gray-900">{name}</p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-gray-700">{meaning}</p>
          {reason && (
            <p className="mt-2.5 text-[13px] leading-relaxed text-gray-700">
              <span className="font-semibold text-gray-900">Why it matters. </span>{reason}
            </p>
          )}
          {key && (
            <button type="button" onClick={() => { hide(); openGlossaryAt(key); }}
              className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--brand-primary-dark)] hover:underline focus:outline-none focus-visible:underline">
              How it is worked out, in the Glossary<ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
