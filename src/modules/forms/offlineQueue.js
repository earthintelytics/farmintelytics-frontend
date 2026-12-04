/**
 * The field app's outbox (legality form and any other form an agent fills): finished answers, with their photos and
 * documents, are kept on the phone in IndexedDB and sent when there is signal. Each answer carries its own id, so a
 * send that reached the server before the signal dropped is not saved twice (forms.py, client_uuid).
 */
import { addEntry } from '../../services/formsApi';
import { submissionBody } from './submission';

const DB = 'fi_field_outbox';
const STORE = 'answers';

function open() {
  return new Promise((ok, fail) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'uuid' });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((ok, fail) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); ok(out?.result ?? out); };
    t.onerror = () => { db.close(); fail(t.error); };
  });
}

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

/** Keeps a finished answer on the phone; returns its id. */
export async function keep({ formId, parcelId, label, answers }) {
  const item = { uuid: newId(), formId, parcelId, label, answers, savedAt: new Date().toISOString() };
  await tx('readwrite', (s) => s.put(item));
  return item.uuid;
}

export async function waiting() {
  return tx('readonly', (s) => s.getAll());
}

/** Sends what is waiting, oldest first; stops at the first missing signal. Returns { sent, left, error }. */
export async function flush() {
  const items = (await waiting()).sort((a, b) => a.savedAt.localeCompare(b.savedAt));
  let sent = 0;
  for (const item of items) {
    const body = submissionBody(item.answers);
    if (item.parcelId) body.append('parcel_id', String(item.parcelId));
    body.append('channel', 'app');
    body.append('client_uuid', item.uuid);
    try {
      await addEntry(item.formId, body);
    } catch (e) {
      const offline = e.name === 'NotConnectedError' || !navigator.onLine;
      return { sent, left: items.length - sent, error: offline ? '' : e.message };
    }
    await tx('readwrite', (s) => s.delete(item.uuid));
    sent += 1;
  }
  return { sent, left: 0, error: '' };
}

// What the agent needs without signal: the form and the parcels list, kept from the last time there was signal.
const CACHE = 'fi_field_cache';
export const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE) || '{}'); } catch { return {}; } };
export const writeCache = (data) => { try { localStorage.setItem(CACHE, JSON.stringify({ ...readCache(), ...data, at: new Date().toISOString() })); } catch { /* storage full */ } };
