import { hasValidTeamToken, redirectToTeamSignIn } from './session';
import { trackChange } from '../farmintelytics-admin/components/activityBus';
import { ADMIN_API_BASE } from './apiBase';
/**
 * adminApi.js
 * ─────────────────────────────────────────────────────────────────────────────
 * API client for the FarmIntelytics Super Admin Portal backend.
 * Base path: /farmintelytics-engine/admin
 * Token stored separately from the regular tenant token.
 * ─────────────────────────────────────────────────────────────────────────────
 */


// A 401 here always means the stored superadmin token is missing/expired/
// invalid (see _require_admin on the backend) — every admin page used to
// just surface the raw "Invalid or expired token" JSON as a generic error
// banner, leaving a signed-out user stuck staring at a broken page instead
// of being sent back to log in.
const handleAdminAuthFailure = redirectToTeamSignIn;

/**
 * Admin API call. Changes (POST/PUT/PATCH/DELETE, except signing in) show the
 * console's progress bar and a "Saved" or "Not saved" message.
 */
export function adminFetch(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const isChange = method !== 'GET' && !path.startsWith('/auth/');
  return isChange ? trackChange(rawAdminFetch(path, options), { success: method === 'DELETE' ? 'Removed' : 'Saved' }) : rawAdminFetch(path, options);
}

async function rawAdminFetch(path, options = {}) {
  const url = `${ADMIN_API_BASE}${path}`;
  const token = localStorage.getItem('fi_admin_token');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(url, { cache: 'no-store', ...options, headers });
  const requestId = res.headers.get('X-Request-ID');
  // 401, or 403 with an outdated team token: sign in again.
  if (res.status === 401 || (res.status === 403 && !hasValidTeamToken())) handleAdminAuthFailure();
  if (!res.ok) {
    const text = await res.text();
    let msg;
    let code = 'ERROR';
    try {
      const parsed = JSON.parse(text);
      if (typeof parsed === 'string') {
        msg = parsed;
      } else if (parsed.error && typeof parsed.error === 'object') {
        msg = parsed.error.message || JSON.stringify(parsed.error);
        code = parsed.error.code || 'ERROR';
      } else if (parsed.message) {
        msg = parsed.message;
      } else if (parsed.error) {
        msg = typeof parsed.error === 'string' ? parsed.error : JSON.stringify(parsed.error);
      } else if (parsed.detail) {
        if (Array.isArray(parsed.detail)) {
          msg = parsed.detail.map(d => d.msg || (typeof d === 'string' ? d : JSON.stringify(d))).join('; ');
        } else {
          msg = typeof parsed.detail === 'string' ? parsed.detail : JSON.stringify(parsed.detail);
        }
      } else {
        msg = text;
      }
    } catch {
      // An HTML page (proxy or server "Not Found") is never shown to the user.
      const isHtml = /^\s*<(!doctype|html)/i.test(text);
      if (res.status === 404 || res.status === 405) {
        msg = 'This part of the backend is not available on this server yet.';
        code = 'NOT_CONNECTED';
      } else if (isHtml || !text) {
        msg = `The server could not complete the request (error ${res.status}). Try again in a moment.`;
      } else {
        msg = text;
      }
    }
    const err = new Error(msg);
    err.status = res.status;
    err.code = code;
    err.path = path;
    err.requestId = requestId;
    err.raw = text;
    throw err;
  }
  const json = await res.json();
  // Support both enveloped and direct payloads
  if (json && typeof json === 'object' && json.status === 'success' && json.data !== undefined) {
    return json.data;
  }
  return json;
}

/** Multipart upload helper with XMLHttpRequest progress tracking */
function adminUpload(path, formData, onProgress = null) {
  const url = `${ADMIN_API_BASE}${path}`;
  const token = localStorage.getItem('fi_admin_token');

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const pct = Math.min(99, Math.round((e.loaded / e.total) * 100));
          onProgress({ loaded: e.loaded, total: e.total, percent: pct });
        }
      };
    }

    xhr.onload = () => {
      if (xhr.status === 401) {
        handleAdminAuthFailure();
        return reject(new Error('Unauthorized'));
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        if (onProgress) onProgress({ loaded: 100, total: 100, percent: 100 });
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          resolve(xhr.responseText);
        }
      } else {
        reject(new Error(`Admin Upload ${xhr.status} – ${path}: ${xhr.responseText}`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.send(formData);
  });
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export async function adminLogin(email, accessCode) {
  return adminFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, access_code: accessCode }),
  });
}

// ─── Team accounts (owners only) ─────────────────────────────────────────────

export const fetchTeamAccounts = () => adminFetch('/team-accounts');
export const createTeamAccount = (data) => adminFetch('/team-accounts', { method: 'POST', body: JSON.stringify(data) });
export const updateTeamAccount = (id, data) => adminFetch(`/team-accounts/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const newTeamAccountCode = (id) => adminFetch(`/team-accounts/${id}/new-code`, { method: 'POST' });
export const deleteTeamAccount = (id) => adminFetch(`/team-accounts/${id}`, { method: 'DELETE' });

// ─── Organizations ────────────────────────────────────────────────────────────

export async function fetchOrganizations() {
  return adminFetch('/organizations');
}

export async function createOrganization(data) {
  return adminFetch('/organizations', { method: 'POST', body: JSON.stringify(data) });
}

export async function updateOrganization(id, data) {
  return adminFetch(`/organizations/${id}`, { method: 'PUT', body: JSON.stringify(data) });
}

export async function uploadOrganizationLogo(id, file) {
  const form = new FormData();
  form.append('file', file);
  return adminUpload(`/organizations/${id}/logo`, form);
}

export async function deleteOrganization(id) {
  return adminFetch(`/organizations/${id}`, { method: 'DELETE' });
}

export async function exportOrganizationData(orgId) {
  const url = `${ADMIN_API_BASE}/organizations/${orgId}/export`;
  const token = localStorage.getItem('fi_admin_token');
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(url, { cache: 'no-store', headers });
  if (res.status === 401 || (res.status === 403 && !hasValidTeamToken())) handleAdminAuthFailure();
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Export failed: ${text}`);
  }
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match ? match[1] : `organization_${orgId}_export.zip`;

  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(blobUrl);
  return { filename, size: blob.size };
}

export async function deleteOrganizationData(id, confirmation) {
  return adminFetch(`/organizations/${id}/delete-data`, {
    method: 'POST',
    body: JSON.stringify({ confirmation }),
  });
}

// ─── Farms ────────────────────────────────────────────────────────────────────

export async function fetchFarms(companyId) {
  const qs = companyId ? `?company_id=${companyId}` : '';
  return adminFetch(`/farms${qs}`);
}

export async function createFarm(data) {
  return adminFetch('/farms', { method: 'POST', body: JSON.stringify(data) });
}

export async function updateFarm(farmId, data) {
  return adminFetch(`/farms/${farmId}`, { method: 'PUT', body: JSON.stringify(data) });
}

export async function deleteFarm(farmId) {
  return adminFetch(`/farms/${farmId}`, { method: 'DELETE' });
}

/**
 * POST /farms/{farm_id}/generate-config
 * Renders a ready-to-run pipeline batch YAML from the farm registry entry and
 * writes it into the shared pipeline configs folder.
 * Returns { status, filename, boundary_expected_at, boundary_uploaded, content }.
 */
export async function generateFarmConfig(farmId) {
  return adminFetch(`/farms/${farmId}/generate-config`, { method: 'POST' });
}

/**
 * POST /farms/parent/{parent_farm_id}/generate-config
 * Same as generateFarmConfig, but for a parent farm made of several
 * sub-farms sharing one parent_farm_id (e.g. Okomu's mainestate/
 * extension1/extension2) — emits ONE batch YAML with one job per sub-farm.
 * Returns { status, filename, sub_farms, content }.
 */
export async function generateParentConfig(parentFarmId) {
  return adminFetch(`/farms/parent/${parentFarmId}/generate-config`, { method: 'POST' });
}

// ─── Boundaries ───────────────────────────────────────────────────────────────

export async function uploadBoundary(farmId, file, onProgress = null) {
  const form = new FormData();
  form.append('file', file);
  return adminUpload(`/boundaries/${farmId}`, form, onProgress);
}

/**
 * GET /boundaries/{farm_id}/properties
 * Introspects the just-uploaded boundary's real GeoJSON property keys (e.g.
 * Estate, Crop, CodeBloc) so onboarding can offer them as dashboard filter
 * choices without guessing column names ahead of upload.
 * Returns { farm_id, properties: [{ key, sample_values }] }.
 */
export async function getBoundaryProperties(farmId) {
  return adminFetch(`/boundaries/${farmId}/properties`);
}

/**
 * GET /boundaries/{farm_id}
 * Fetches boundary metadata, center coordinates, bounding box and GeoJSON features.
 */
export async function getBoundaryInfo(farmId) {
  return adminFetch(`/boundaries/${encodeURIComponent(farmId)}`);
}


// ─── Credentials ──────────────────────────────────────────────────────────────

export async function fetchCredentials(companyId) {
  const qs = companyId ? `?company_id=${companyId}` : '';
  return adminFetch(`/credentials${qs}`);
}

export async function createCredential(data) {
  return adminFetch('/credentials', { method: 'POST', body: JSON.stringify(data) });
}

export async function deleteCredential(id) {
  return adminFetch(`/credentials/${id}`, { method: 'DELETE' });
}

export async function rotateCredential(id) {
  return adminFetch(`/credentials/${id}/rotate`, { method: 'POST' });
}

// ─── Crop Index Thresholds (agronomist calibration) ──────────────────────────

/**
 * GET /crop-thresholds?crop_type=rice&company_id=
 * Effective legend classes for every index in the crop's profile, each flagged
 * `calibrated` (saved calibration) or not (shipped science-based default).
 */
export async function fetchCropThresholds(cropType, companyId = '') {
  const p = new URLSearchParams({ crop_type: cropType });
  if (companyId) p.set('company_id', companyId);
  return adminFetch(`/crop-thresholds?${p}`);
}

/** PUT /crop-thresholds — save a calibration for one crop × index */
export async function saveCropThreshold(data) {
  return adminFetch('/crop-thresholds', { method: 'PUT', body: JSON.stringify(data) });
}

/** DELETE /crop-thresholds — reset one crop × index back to the default */
export async function resetCropThreshold(cropType, indexKey, companyId = '') {
  const p = new URLSearchParams({ crop_type: cropType, index_key: indexKey });
  if (companyId) p.set('company_id', companyId);
  return adminFetch(`/crop-thresholds?${p}`, { method: 'DELETE' });
}

export async function fetchSuitabilityThresholds(cropType, companyId = '') {
  const p = new URLSearchParams({ crop_type: cropType });
  if (companyId) p.set('company_id', companyId);
  return adminFetch(`/suitability-thresholds?${p}`);
}

export async function saveSuitabilityThreshold(data) {
  return adminFetch('/suitability-thresholds', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

// ─── Logs ─────────────────────────────────────────────────────────────────────

export async function fetchLogs({ status, sensor, search, page = 1, pageSize = 50 } = {}) {
  const p = new URLSearchParams({ page, page_size: pageSize });
  if (status) p.set('status', status);
  if (sensor) p.set('sensor', sensor);
  if (search) p.set('search', search);
  return adminFetch(`/logs?${p}`);
}

export async function fetchPipelineLogs(companyId, limit = 20, status, kind) {
  const p = new URLSearchParams({ limit });
  if (companyId) p.set('company_id', companyId);
  if (status) p.set('status', status);
  if (kind) p.set('kind', kind);
  return adminFetch(`/logs/pipeline?${p}`);
}

// ─── Scheduler ────────────────────────────────────────────────────────────────

export async function fetchSchedulerJobs() {
  return adminFetch('/scheduler');
}

export async function createSchedulerJob(data) {
  return adminFetch('/scheduler', { method: 'POST', body: JSON.stringify(data) });
}

export async function updateSchedulerJob(name, data) {
  return adminFetch(`/scheduler/${name}`, { method: 'PUT', body: JSON.stringify(data) });
}

export async function deleteSchedulerJob(name) {
  return adminFetch(`/scheduler/${name}`, { method: 'DELETE' });
}


// ─── Pipeline Configs ─────────────────────────────────────────────────────────

export async function fetchPipelineConfigs() {
  return adminFetch('/pipeline-configs');
}

export async function fetchPipelineConfigContent(filename) {
  return adminFetch(`/pipeline-configs/${filename}`);
}

export async function savePipelineConfig(data) {
  return adminFetch('/pipeline-configs', { method: 'POST', body: JSON.stringify(data) });
}

export async function deletePipelineConfig(filename) {
  return adminFetch(`/pipeline-configs/${filename}`, { method: 'DELETE' });
}


// ─── MinIO & Postgres Sync ───────────────────────────────────────────────────

export async function fetchMinioInventory(companyId, farmId) {
  const p = new URLSearchParams();
  if (companyId) p.set('company_id', companyId);
  if (farmId) p.set('farm_id', farmId);
  const qs = p.toString() ? `?${p}` : '';
  return adminFetch(`/minio/inventory${qs}`);
}

export async function fetchMinioObjectContent(key) {
  return adminFetch(`/minio/object-content?key=${encodeURIComponent(key)}`);
}

export async function syncDatabaseWithMinio() {
  return adminFetch('/minio/sync-database', { method: 'POST' });
}

export async function deleteMinioObject(key) {
  return adminFetch('/minio/delete-object', {
    method: 'POST',
    body: JSON.stringify({ key }),
  });
}


// ─── Users / Account Management ───────────────────────────────────────────────

export async function fetchUsers({ accountType, search, page = 1, pageSize = 50 } = {}) {
  const p = new URLSearchParams({ page, page_size: pageSize });
  if (accountType) p.set('account_type', accountType);
  if (search)      p.set('search', search);
  return adminFetch(`/users?${p}`);
}

export async function createUser(data) {
  return adminFetch('/users', { method: 'POST', body: JSON.stringify(data) });
}

export async function updateUser(userId, data) {
  return adminFetch(`/users/${userId}`, { method: 'PUT', body: JSON.stringify(data) });
}

export async function toggleUserActive(userId) {
  return adminFetch(`/users/${userId}/toggle-active`, { method: 'PATCH' });
}

export async function resetUserPassword(userId, password = null) {
  return adminFetch(`/users/${userId}/reset-password`, {
    method: 'POST',
    body: JSON.stringify(password ? { password } : {}),
  });
}

export async function deleteUser(userId) {
  return adminFetch(`/users/${userId}`, { method: 'DELETE' });
}



// ── Pipeline jobs (G27) ─────────────────────────────────────────────────────
/** POST /admin/scheduler/{name}/run — start a scheduled site now → { job_id } */
export async function runSchedulerJob(name) {
  return adminFetch(`/scheduler/${encodeURIComponent(name)}/run`, { method: 'POST' });
}

/** POST /admin/organizations/{id}/run {services} → one monitoring job per service (G63) */
export async function runOrganizationServices(orgId, services) {
  return adminFetch(`/organizations/${encodeURIComponent(orgId)}/run`, { method: 'POST', body: JSON.stringify({ services }) });
}

// ── Problem reports (G61) ───────────────────────────────────────────────────
/** GET /admin/support/reports?company_id=&is_handled= */
export async function fetchSupportReports({ companyId = '', handled = null } = {}) {
  const q = new URLSearchParams();
  if (companyId) q.set('company_id', companyId);
  if (handled !== null) q.set('is_handled', String(handled));
  const qs = q.toString();
  return adminFetch(`/support/reports${qs ? `?${qs}` : ''}`);
}
/** POST /admin/support/reports/{id}/handle {handled} */
export async function markSupportReport(id, handled = true) {
  return adminFetch(`/support/reports/${id}/handle`, { method: 'POST', body: JSON.stringify({ handled }) });
}

/** GET /admin/jobs?company_id=&status=&kind=&limit= — every organisation's jobs */
export async function fetchAdminJobs({ companyId = '', status = '', kind = '', limit = 100 } = {}) {
  const p = new URLSearchParams(Object.entries({ company_id: companyId, status, kind, limit }).filter(([, v]) => v !== '' && v != null));
  return adminFetch(`/jobs?${p}`);
}

/** POST /admin/jobs/{id}/retry → { job_id } */
export async function retryAdminJob(id) {
  return adminFetch(`/jobs/${encodeURIComponent(id)}/retry`, { method: 'POST' });
}

// ── Integrations (T23 / T27) ────────────────────────────────────────────────
/** GET /admin/integrations */
export async function fetchIntegrations() {
  return adminFetch('/integrations');
}

/** PUT /admin/integrations/{integration} { fields: { ... } } */
export async function updateIntegrationSettings(integration, fields) {
  return adminFetch(`/integrations/${encodeURIComponent(integration)}`, {
    method: 'PUT',
    body: JSON.stringify({ fields }),
  });
}

/** POST /admin/integrations/smtp/test { recipient_email?: string } */
export async function testSmtpConnection(recipientEmail = '') {
  return adminFetch('/integrations/smtp/test', {
    method: 'POST',
    body: JSON.stringify(recipientEmail ? { recipient_email: recipientEmail } : {}),
  });
}

/** POST /admin/integrations/cdse/test */
export async function testCdseConnection() {
  return adminFetch('/integrations/cdse/test', {
    method: 'POST',
  });
}

/** POST /admin/integrations/gee/test */
export async function testGeeConnection() {
  return adminFetch('/integrations/gee/test', {
    method: 'POST',
  });
}

// ── Documentation (team only) ───────────────────────────────────────────────
/** GET /admin/documentation (team only): { built, groups: [{label, ids}], docs: {id: {title, path, markdown}} } */
export async function fetchAdminDocs() {
  return adminFetch('/documentation');
}

// ── System status & health diagnostics (T38) ────────────────────────────────
/** GET /admin/system-status — health per service, active alerts, team emails */
export async function fetchSystemStatus() {
  return adminFetch('/system-status');
}

/** PUT /admin/system-status/settings { team_emails: [] } */
export async function updateSystemAlertSettings(teamEmails) {
  return adminFetch('/system-status/settings', {
    method: 'PUT',
    body: JSON.stringify({ team_emails: teamEmails }),
  });
}

/** POST /admin/system-status/alerts/resolve { ids } or { all: true }: resolve many incidents at once */
export async function resolveSystemAlerts({ ids = [], all = false } = {}) {
  return adminFetch('/system-status/alerts/resolve', { method: 'POST', body: JSON.stringify({ ids, all }) });
}

/** POST /admin/system-status/alerts/{id}/resolve */
export async function resolveSystemAlert(alertId) {
  return adminFetch(`/system-status/alerts/${encodeURIComponent(alertId)}/resolve`, {
    method: 'POST',
  });
}

// ── Alert emails and email log (T2/T28) ──────────────────────────────────────
/** GET /admin/organizations/{id}/alert-recipients */
export async function fetchAlertRecipients(orgId) {
  return adminFetch(`/organizations/${encodeURIComponent(orgId)}/alert-recipients`);
}

/** PUT /admin/organizations/{id}/alert-recipients */
export async function updateAlertRecipients(orgId, recipients) {
  return adminFetch(`/organizations/${encodeURIComponent(orgId)}/alert-recipients`, {
    method: 'PUT',
    body: JSON.stringify({ alert_recipients: recipients }),
  });
}

/** GET /admin/email-log?company_id=&limit= */
export async function fetchEmailLogs({ companyId = '', limit = 100 } = {}) {
  const p = new URLSearchParams({ limit });
  if (companyId) p.set('company_id', companyId);
  return adminFetch(`/email-log?${p}`);
}

// ── Protected areas (WDPA & statutory reserves, T7 / T26) ───────────────────
export async function fetchProtectedAreas({ search = '', source = '', active = null, limit = 50, offset = 0 } = {}) {
  const p = new URLSearchParams();
  if (search) p.set('search', search);
  if (source) p.set('source', source);
  if (active !== null) p.set('active', String(active));
  if (limit) p.set('limit', String(limit));
  if (offset) p.set('offset', String(offset));
  return adminFetch(`/protected-areas?${p.toString()}`);
}

export async function fetchProtectedAreasGeojson({ active = true, source = '' } = {}) {
  const p = new URLSearchParams();
  if (active !== null) p.set('active', String(active));
  if (source) p.set('source', source);
  return adminFetch(`/protected-areas/geojson?${p.toString()}`);
}

/** The areas of the WDPA version checks use now, from its build (search and pages). */
export async function fetchWdpaAreas({ search = '', limit = 25, offset = 0 } = {}) {
  const p = new URLSearchParams({ search, limit: String(limit), offset: String(offset) });
  return adminFetch(`/protected-areas/wdpa/areas?${p.toString()}`);
}

/** The WDPA outlines for the admin map (simplified when built). */
export async function fetchWdpaOverview() {
  return adminFetch('/protected-areas/wdpa/overview');
}

export async function fetchProtectedArea(id) {
  return adminFetch(`/protected-areas/${id}`);
}

export async function createProtectedArea(data) {
  return adminFetch('/protected-areas', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateProtectedArea(id, data) {
  return adminFetch(`/protected-areas/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteProtectedArea(id) {
  return adminFetch(`/protected-areas/${id}`, { method: 'DELETE' });
}

export async function toggleProtectedArea(id) {
  return adminFetch(`/protected-areas/${id}/toggle`, { method: 'POST' });
}

/** The WDPA as a GeoParquet, uploaded in parts (backend monitoring/services/wdpa_upload.py). */
export async function startWdpaUpload(payload) {
  return adminFetch('/protected-areas/wdpa/uploads', { method: 'POST', body: JSON.stringify(payload) });
}
export async function uploadWdpaPart(uploadId, n, blob) {
  const fd = new FormData();
  fd.append('part', blob, `part-${n}`);
  return adminUpload(`/protected-areas/wdpa/uploads/${uploadId}/parts/${n}`, fd);
}
export async function completeWdpaUpload(uploadId) {
  return adminFetch(`/protected-areas/wdpa/uploads/${uploadId}/complete`, { method: 'POST' });
}
/** The Global Terrorism Database as CSV, uploaded in parts (backend monitoring/services/gtd_upload.py). */
export async function startGtdUpload(payload) {
  return adminFetch('/security/gtd/uploads', { method: 'POST', body: JSON.stringify(payload) });
}
export async function uploadGtdPart(uploadId, n, blob) {
  const fd = new FormData();
  fd.append('part', blob, `part-${n}`);
  return adminUpload(`/security/gtd/uploads/${uploadId}/parts/${n}`, fd);
}
export async function completeGtdUpload(uploadId) {
  return adminFetch(`/security/gtd/uploads/${uploadId}/complete`, { method: 'POST' });
}
/** UCDP security records: load the newest files, and what is loaded (backend admin_router/protected_areas.py). */
export async function loadUcdp() {
  return adminFetch('/security/ucdp/load', { method: 'POST' });
}
export async function fetchUcdpStatus() {
  return rawAdminFetch('/security/ucdp/status');
}
export async function fetchGtdReleases() {
  return rawAdminFetch('/security/gtd/releases');
}
export async function fetchWdpaReleases() {
  return rawAdminFetch('/protected-areas/wdpa/releases');
}

export async function uploadWdpaZip(file, sourceVersion = 'Oct2026', marginKm = 50.0) {
  const fd = new FormData();
  fd.append('file', file);
  return adminUpload(`/protected-areas/upload?source_version=${encodeURIComponent(sourceVersion)}&margin_km=${marginKm}`, fd);
}
/** Checks a protected-area boundary file (nothing is saved): checks, size, columns, preview (T66). */
export async function checkProtectedAreaBoundary(file, areaId = null) {
  const fd = new FormData();
  fd.append('file', file);
  if (areaId) fd.append('area_id', areaId);
  return adminUpload('/protected-area-boundaries/check', fd);
}

/** Saves an uploaded protected-area boundary with its source details; with areaId, replaces that area (T66). */
export async function saveProtectedAreaBoundary(file, details, areaId = null) {
  const fd = new FormData();
  if (file) fd.append('file', file);
  if (areaId) fd.append('area_id', areaId);
  Object.entries(details).forEach(([k, v]) => fd.append(k, v ?? ''));
  return adminUpload('/protected-area-boundaries', fd);
}
/** POST /admin/system-status/test-alert { message } */
export async function sendTestSystemAlert(message = '') {
  return adminFetch('/system-status/test-alert', {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
}

/** GET /admin/system-status/storage — MinIO space in total and per organisation */
export async function fetchStorageUsage(refresh = false) {
  return adminFetch(`/system-status/storage${refresh ? '?refresh=true' : ''}`);
}

// The failures pages and tasks handled quietly lately (no hidden errors, 25 Dec 2026).
export async function fetchHandledFailures() {
  return adminFetch('/system-status/failures');
}

// ── Monthly subscriptions by size (crop monitoring per hectare a month) ─────────────────────────
export async function fetchSubscriptionPrices() {
  return adminFetch('/subscription-prices');
}
export async function updateSubscriptionPrice(code, data) {
  return adminFetch(`/subscription-prices/${encodeURIComponent(code)}`, { method: 'PUT', body: JSON.stringify(data) });
}
export async function fetchSubscriptionEstimate(orgId) {
  return adminFetch(`/organizations/${orgId}/subscription-estimate`);
}

// ── Service dates and billing per organisation (first and last day; subscription, trial, free or paused) ──
export async function fetchServicePeriods(orgId) {
  return adminFetch(`/organizations/${orgId}/service-periods`);
}
export async function updateServicePeriod(orgId, service, data) {
  return adminFetch(`/organizations/${orgId}/service-periods/${encodeURIComponent(service)}`, { method: 'PUT', body: JSON.stringify(data) });
}
