import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * A button that opens a short menu (the service layout approved on 24 Dec 2026: one "Download" and one "More" menu in
 * a page's header instead of a row of buttons). items: [{ label, hint?, icon?, onClick }] (falsy items are skipped).
 * Closes on a pick, a click outside or Escape.
 */
export default function MenuButton({ label, icon, items, align = 'right', width = 'w-72' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const shown = (items || []).filter(Boolean);
  if (!shown.length) return null;
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 text-sm font-semibold text-gray-900 hover:bg-gray-50">
        {icon}{label}<ChevronDown size={15} className="text-gray-500" />
      </button>
      {open && (
        <div role="menu" className={`absolute top-full z-[1200] mt-2 ${width} max-w-[calc(100vw-1.5rem)] rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg ${align === 'left' ? 'left-0' : 'right-0'}`}>
          {shown.map((it) => (
            <button key={it.label} type="button" role="menuitem" onClick={() => { setOpen(false); it.onClick?.(); }}
              className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-gray-50">
              {it.icon && <span className="mt-0.5 shrink-0 text-gray-500">{it.icon}</span>}
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-gray-900">{it.label}</span>
                {it.hint && <span className="block text-xs text-gray-600">{it.hint}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
