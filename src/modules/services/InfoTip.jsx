/**
 * (i) on the EUDR pages: a short explanation on the spot, and "More in Help and FAQ" that opens the Help page at the
 * right section (owner, 4 Dec 2026). The dashboard listens for the event and switches page (CropDashboardLayout).
 */
import { useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { openHelp } from './helpLinks';

export default function InfoTip({ text, section = '', label = 'What is this?' }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <span ref={box} className="relative inline-flex align-middle">
      <button type="button" aria-label={label} aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-gray-400 hover:text-green-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-600">
        <Info size={15} />
      </button>
      {open && (
        <span role="dialog" className="absolute left-0 top-6 z-40 w-72 rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm">
          <span className="block text-sm leading-relaxed text-gray-700">{text}</span>
          <button type="button" onClick={() => { setOpen(false); openHelp(section); }} className="mt-2 text-sm font-semibold text-green-800 hover:underline">
            More in Help and FAQ
          </button>
        </span>
      )}
    </span>
  );
}
