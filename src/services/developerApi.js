/** The organisation's Developer and API page: its API account, keys, callback and statement (api_platform/client_router.py). */
import { serviceCall, query } from './serviceClient';

export const fetchDeveloperOverview = () => serviceCall('/developer/overview');
// A signed link (10 minutes) that opens the API reference, which is closed to everyone who is not a customer.
export const fetchDocsLink = () => serviceCall('/developer/docs-link');
export const createApiKey = (name, mode) => serviceCall('/developer/keys', { method: 'POST', body: { name, mode } });
export const revokeApiKey = (id) => serviceCall(`/developer/keys/${encodeURIComponent(id)}/revoke`, { method: 'POST', body: {} });
export const setApiKeyIps = (id, ips) => serviceCall(`/developer/keys/${encodeURIComponent(id)}/ips`, { method: 'PUT', body: { allowed_ips: ips } });
export const rotateApiKey = (id) => serviceCall(`/developer/keys/${encodeURIComponent(id)}/rotate`, { method: 'POST', body: {} });
export const saveWebhook = (callbackUrl, newSecret = false) =>
  serviceCall('/developer/webhook', { method: 'PUT', body: { callback_url: callbackUrl, new_secret: newSecret } });
export const fetchDeveloperStatement = (month) => serviceCall(`/developer/statement${query(month ? { month } : {})}`);

// EU TRACES: the operator's own credentials and the statements filed through the API (owner, 7 Dec 2026).
export const fetchTraces = () => serviceCall('/developer/traces');
export const saveTraces = (body) => serviceCall('/developer/traces', { method: 'PUT', body });
export const deleteTraces = (environment) => serviceCall(`/developer/traces/${encodeURIComponent(environment)}`, { method: 'DELETE' });
