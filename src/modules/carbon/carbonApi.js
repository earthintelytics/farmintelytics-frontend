/**
 * How the carbon balance pages reach the server. In Group carbon: the organisation's own sign-in (serviceCall). In the
 * Carbon estimator, the FarmIntelytics team's tool since 26 Dec 2026 (owner: "not what you give a company to use"):
 * the team's sign-in, with ?company=<client> on every call (monitoring/router/carbon_balance.py). The pages take one
 * or the other from CarbonApi, so they are written once.
 */
import { createContext, useContext } from 'react';
import { API_BASE } from '../../services/apiBase';
import { NotConnectedError } from '../../services/datasetsApi';
import { serviceCall } from '../../services/serviceClient';
import { authed, download as tenantDownload } from '../services/eudrUpload';
import { trackChange } from '../../farmintelytics-admin/components/activityBus';

async function tenantBlobUrl(path) {
  const res = await authed(path);
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || `Error ${res.status}`);
  return URL.createObjectURL(await res.blob());
}

export const tenantApi = { team: false, company: '', call: serviceCall, download: tenantDownload, blobUrl: tenantBlobUrl };

/** The team's calls for one client: the team sign-in and ?company= on each path. */
export function teamApi(company) {
  const withClient = (path) => `${path}${path.includes('?') ? '&' : '?'}company=${encodeURIComponent(company)}`;
  const send = (path, opts = {}) => fetch(`${API_BASE}${withClient(path)}`, {
    method: opts.method || 'GET',
    headers: {
      Authorization: `Bearer ${localStorage.getItem('fi_admin_token') || ''}`,
      ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: opts.form || (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
  });
  const raw = async (path, opts) => {
    let res;
    try { res = await send(path, opts); } catch { throw new NotConnectedError(); }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const err = new Error(data?.detail || data?.message || (res.status === 401 ? 'Your team sign-in has ended. Sign in again.' : `Error ${res.status}`));
      err.status = res.status;
      throw err;
    }
    return data;
  };
  const file = async (path) => {
    const res = await send(path);
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || `Error ${res.status}`);
    return res;
  };
  return {
    team: true,
    company,
    call: (path, opts = {}) => {
      const method = (opts.method || 'GET').toUpperCase();
      return method === 'GET' || opts.quiet ? raw(path, opts) : trackChange(raw(path, opts), { success: 'Saved', what: `${method} ${path.split('?')[0]}` });
    },
    download: async (path, name) => {
      const res = await file(path);
      const given = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') || '')?.[1];
      const url = URL.createObjectURL(await res.blob());
      Object.assign(document.createElement('a'), { href: url, download: given || name }).click();
      URL.revokeObjectURL(url);
    },
    blobUrl: async (path) => URL.createObjectURL(await (await file(path)).blob()),
  };
}

export const CarbonApi = createContext(tenantApi);
export const useCarbonApi = () => useContext(CarbonApi);
