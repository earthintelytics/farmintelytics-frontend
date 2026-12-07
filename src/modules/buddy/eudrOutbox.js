/**
 * The field agent's EUDR outbox (owner, 7 Dec 2026): work done at a farm without signal waits on the phone, with its
 * photos and documents, and is sent when the signal is back, oldest first.
 * - "legality": the legality form for one farm of a batch (POST .../farms/{i}/legality, then PUT /eudr/legality/{id}/form);
 * - "visit": a ground visit to a flagged farm (photo uploaded, then POST /eudr/reviews/{subject}/{id}/evidence), and the
 *   planting year when the farmer gave it.
 * A send refused by the server (not a missing signal) stays with its reason, so the agent can see it and remove it.
 */
import { serviceCall, NotConnectedError } from '../../services/serviceClient';
import { changedOnly, withFiles } from '../services/legalityFormSend';

const DB = 'fi_eudr_outbox';
const STORE = 'work';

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

export async function keep(item) {
  const full = { ...item, uuid: newId(), savedAt: new Date().toISOString(), error: '' };
  await tx('readwrite', (s) => s.put(full));
  return full.uuid;
}

export const waiting = () => tx('readonly', (s) => s.getAll());
export const drop = (uuid) => tx('readwrite', (s) => s.delete(uuid));
const save = (item) => tx('readwrite', (s) => s.put(item));

async function sendLegality(item) {
  const { id } = await serviceCall(`/eudr/batches/${item.batchId}/farms/${item.index}/legality`, { method: 'POST', quiet: true });
  const body = { answers: await withFiles(changedOnly(item.answers), item.fields || []) };
  await serviceCall(`/eudr/legality/${id}/form`, { method: 'PUT', quiet: true, body });
}

async function sendVisit(item) {
  let filePath = item.filePath || '';
  if (!filePath && item.photo) {
    const form = new FormData();
    form.append('file', item.photo, 'visit.jpg');
    filePath = (await serviceCall('/eudr/reviews/file', { method: 'POST', form, quiet: true })).file_path;
    await save({ ...item, filePath });          // a retry does not upload the photo again
  }
  const base = `/eudr/reviews/${item.subject}/${encodeURIComponent(item.subjectId)}/evidence`;
  if (!item.visitSent) {
    await serviceCall(base, { method: 'POST', quiet: true, body: { ...item.visit, kind: 'field_visit', file_path: filePath } });
    await save({ ...item, filePath, visitSent: true });
  }
  if (item.plantingYear) {
    await serviceCall(base, { method: 'POST', quiet: true, body: { kind: 'planting_year', planting_year: item.plantingYear, shade_grown: !!item.shadeGrown, note: '' } });
  }
}

/** Sends what is waiting, oldest first; stops at the first missing signal. Returns { sent, left, refused }. */
export async function flush() {
  const items = (await waiting()).filter((i) => !i.error).sort((a, b) => a.savedAt.localeCompare(b.savedAt));
  let sent = 0;
  for (const item of items) {
    try {
      if (item.kind === 'legality') await sendLegality(item);
      else await sendVisit(item);
    } catch (e) {
      if (e instanceof NotConnectedError || !navigator.onLine) break;
      const latest = (await waiting()).find((x) => x.uuid === item.uuid) || item;
      await save({ ...latest, error: e.message || 'Refused by the server.' });
      continue;
    }
    await drop(item.uuid);
    sent += 1;
  }
  const left = await waiting();
  return { sent, left: left.filter((i) => !i.error).length, refused: left.filter((i) => i.error) };
}

// What the agent needs without signal, kept from the last time there was signal.
const CACHE = 'fi_eudr_field_cache';
export const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE) || '{}'); } catch { return {}; } };
export const writeCache = (data) => { try { localStorage.setItem(CACHE, JSON.stringify({ ...readCache(), ...data, at: new Date().toISOString() })); } catch { /* storage full */ } };
