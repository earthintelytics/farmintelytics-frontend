/**
 * Keeps a signed-in organisation signed in (owner, 7 Dec 2026): the access token lasts 24 hours and the refresh token
 * 30 days (backend: POST /auth/refresh). When a call is refused with 401, a new token is fetched once (several calls
 * at once share it) and the call is sent again, so pages and downloads never stop on "Invalid or expired token".
 * Only when the refresh token itself has ended does the person go back to sign-in. A token close to its end is also
 * refreshed when the portal opens.
 */
import { API_BASE } from './apiBase';

let pending = null;

const claims = (token) => {
  try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch { return null; }
};

/** A fresh access token from the refresh token; resolves to the new token, or null when it cannot. */
export function refreshTenantToken(nativeFetch = window.fetch.bind(window)) {
  const refresh = localStorage.getItem('fi_refresh');
  if (!refresh) return Promise.resolve(null);
  if (!pending) {
    pending = nativeFetch(`${API_BASE}/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh }) })
      .then(async (res) => {
        if (!res.ok) { localStorage.removeItem('fi_refresh'); return null; }
        const data = await res.json();
        if (!data.token) return null;
        localStorage.setItem('fi_token', data.token);
        if (data.refresh) localStorage.setItem('fi_refresh', data.refresh);
        return data.token;
      })
      .catch(() => null)
      .finally(() => { setTimeout(() => { pending = null; }, 0); });
  }
  return pending;
}

const bearerOf = (init, input) => {
  const h = (init && init.headers) || (input instanceof Request ? input.headers : null);
  if (!h) return '';
  if (h instanceof Headers) return h.get('Authorization') || '';
  return h.Authorization || h.authorization || '';
};

const withBearer = (init, token) => {
  const h = init.headers instanceof Headers ? new Headers(init.headers) : { ...(init.headers || {}) };
  if (h instanceof Headers) h.set('Authorization', `Bearer ${token}`); else h.Authorization = `Bearer ${token}`;
  return { ...init, headers: h };
};

/** Once, at start: every call sent with the organisation's token gets a refresh-and-retry on 401. */
export function installTokenRefresh() {
  if (typeof window === 'undefined' || window.__fiTokenRefresh) return;
  window.__fiTokenRefresh = true;
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const res = await nativeFetch(input, init);
    if (res.status !== 401) return res;
    const url = typeof input === 'string' ? input : input?.url || '';
    const token = localStorage.getItem('fi_token');
    if (!token || url.includes('/auth/') || bearerOf(init, input) !== `Bearer ${token}` || input instanceof Request) return res;
    const fresh = await refreshTenantToken(nativeFetch);
    return fresh ? nativeFetch(input, withBearer(init, fresh)) : res;
  };
  // A token that ends within two hours is refreshed now, before a page needs it.
  const c = claims(localStorage.getItem('fi_token') || '');
  if (c?.exp && c.exp * 1000 - Date.now() < 2 * 3600 * 1000) refreshTenantToken(nativeFetch);
}
