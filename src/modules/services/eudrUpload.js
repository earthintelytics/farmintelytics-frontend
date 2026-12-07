// Shared by an upload's page and its parts (eudrUploadParts.jsx): the API path, the states still running, file names and
// authenticated downloads.
import { API_BASE } from '../../services/apiBase';

export const B = '/eudr/batches';
export const live = (s) => ['checking', 'running', 'waiting_funds'].includes(s);
export const slug = (s) => (s || 'batch').replace(/[^\w-]+/g, '_');

export const authed = (path) => fetch(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${localStorage.getItem('fi_token') || ''}` } });

export async function download(path, name) {
  const res = await authed(path);
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || `Error ${res.status}`);
  const url = URL.createObjectURL(await res.blob());
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

