import { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { openNote } from '../services/appNotes';

/** A small pop-up at the corner of the screen when something finishes (owner, 25 Dec 2026). It goes after 8 seconds;
 *  the notice stays under the bell. */
export default function NoteToasts() {
  const [shown, setShown] = useState([]);
  useEffect(() => {
    const onNew = (e) => {
      const n = e.detail;
      setShown((s) => [...s.slice(-2), n]);
      setTimeout(() => setShown((s) => s.filter((x) => x.id !== n.id)), 8000);
    };
    window.addEventListener('fi-note-new', onNew);
    return () => window.removeEventListener('fi-note-new', onNew);
  }, []);
  if (!shown.length) return null;
  return (
    <div className="fixed bottom-5 right-5 z-[2500] flex w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col gap-3" role="status" aria-live="polite">
      {shown.map((n) => (
        <div key={n.id} className="flex items-start gap-3 rounded-2xl bg-[var(--brand-forest)] p-4 text-white shadow-lg">
          <Bell size={18} className="mt-0.5 shrink-0 text-[#9FDC7F]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{n.title}</p>
            {n.text && <p className="mt-0.5 line-clamp-2 text-sm text-white/80">{n.text}</p>}
            {n.module && (
              <button type="button" onClick={() => { openNote(n); setShown((s) => s.filter((x) => x.id !== n.id)); }}
                className="mt-2 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-[var(--brand-forest)] hover:bg-gray-100">Open</button>
            )}
          </div>
          <button type="button" onClick={() => setShown((s) => s.filter((x) => x.id !== n.id))} aria-label="Close" className="rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white"><X size={16} /></button>
        </div>
      ))}
    </div>
  );
}
