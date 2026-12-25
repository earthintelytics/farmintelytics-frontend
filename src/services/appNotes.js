/*
 * Notices of the app (owner, 25 Dec 2026): something finished while the person was elsewhere, such as the advisor's
 * answer. Kept in this browser per organisation, shown under the bell with a count, and announced once by a small
 * pop-up at the corner of the screen (NoteToasts). A notice can open its page again: { module, tab }.
 */
const key = () => `fi_notes:${localStorage.getItem('fi_tenant') || ''}`;

export function readNotes() {
  try { return JSON.parse(localStorage.getItem(key()) || '[]') || []; } catch { return []; }
}

function write(list) {
  try { localStorage.setItem(key(), JSON.stringify(list.slice(0, 30))); } catch { /* storage full or private */ }
  window.dispatchEvent(new CustomEvent('fi-notes'));
}

export function addNote({ title, text = '', module = '', tab = '' }) {
  const note = { id: `n${Date.now().toString(36)}`, title, text: String(text).slice(0, 160), module, tab, at: Date.now(), read: false };
  write([note, ...readNotes()]);
  window.dispatchEvent(new CustomEvent('fi-note-new', { detail: note }));
  return note;
}

export function markNotesRead() {
  const list = readNotes();
  if (list.some((n) => !n.read)) write(list.map((n) => ({ ...n, read: true })));
}

/** Opens a notice's page: the service, and the tab it names (read by the dashboard when it opens). */
export function openNote(note) {
  if (!note?.module) return;
  if (note.tab) sessionStorage.setItem('fi_open_tab', note.tab);
  const tenant = localStorage.getItem('fi_tenant') || '';
  const here = window.location.pathname.split('/')[3];
  if (here === note.module) window.dispatchEvent(new CustomEvent('fi-open-tab', { detail: note.tab }));
  else window.location.assign(`/org/${encodeURIComponent(tenant)}/${note.module}`);
}
