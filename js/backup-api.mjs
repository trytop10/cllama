// js/backup-api.mjs — Account (cloud) backup API client.
//
// Reuses the share token already configured for /api/v1/share; the website
// never relies on cookies here, so extension requests stay CORS-safe and
// cannot be confused with a browser session. The server only ever receives
// ciphertext (see js/backup-crypto.mjs).

import { SITE_BASE } from './site-config.mjs';
import { loadShareToken } from './share-api.mjs';

const REQUEST_TIMEOUT_MS = 30000;

function normalizeToken(raw) {
  return String(raw || '').trim();
}

async function resolveToken(token) {
  return normalizeToken(token || await loadShareToken());
}

function noToken() {
  return { ok: false, status: 0, code: 'E_NO_TOKEN', message: 'No share token configured.' };
}

async function readJSON(response) {
  try {
    return await response.json();
  } catch (_) {
    return {};
  }
}

/**
 * Map an HTTP response onto this module's result shape. Shared by the fetch and
 * the XMLHttpRequest (progress-reporting) paths so both behave identically.
 * @param {number} status - HTTP status (0 when the transport failed)
 * @param {object} data - Parsed JSON body (may be empty)
 * @param {boolean} ok - Whether the transport considered it a success
 * @returns {object} ok/status/data or ok/status/code/message
 */
function shapeResult(status, data, ok) {
  if (ok && data?.ok !== false) {
    return { ok: true, status, data };
  }
  return {
    ok: false,
    status,
    /* 413 usually comes from nginx (client_max_body_size) as an HTML page, so
       there is no JSON code to read; map it to the size-limit code the UI knows */
    code: data?.code || (status === 401 ? 'E_TOKEN_INVALID' : status === 413 ? 'E_BACKUP_TOO_LARGE' : 'E_REQUEST'),
    message: data?.message || `HTTP ${status}`,
    revision: data?.revision,
    upgradeUrl: data?.upgradeUrl
  };
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${SITE_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      credentials: 'omit',
      cache: 'no-store'
    });
  } catch (err) {
    return {
      ok: false,
      status: 0,
      code: 'E_NETWORK',
      message: String(err?.message || err)
    };
  } finally {
    clearTimeout(timer);
  }
  const data = await readJSON(response);
  return shapeResult(response.status, data, response.ok);
}

/**
 * Same request through XMLHttpRequest, purely so upload/download progress can be
 * reported (fetch has no portable upload-progress event). Only used when the
 * caller passes `onProgress`; Node-based tests therefore still exercise the
 * fetch path.
 * @param {string} path - API path below SITE_BASE
 * @param {object} options - method/headers/body
 * @param {Function} onProgress - Receives the completed fraction (0..1)
 * @returns {Promise<object|null>} Result, or null when XHR is unavailable
 */
function requestWithProgress(path, options, onProgress) {
  if (typeof XMLHttpRequest === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    let xhr;
    try {
      xhr = new XMLHttpRequest();
    } catch (_) {
      resolve(null);
      return;
    }
    const report = (event) => {
      if (!event.lengthComputable || !event.total) return;
      onProgress(Math.min(1, event.loaded / event.total));
    };
    try {
      xhr.open(options.method || 'GET', `${SITE_BASE}${path}`, true);
      xhr.timeout = REQUEST_TIMEOUT_MS;
      Object.entries(options.headers || {}).forEach(([name, value]) => xhr.setRequestHeader(name, value));
    } catch (_) {
      resolve(null);
      return;
    }
    if (xhr.upload) xhr.upload.onprogress = report;
    xhr.onprogress = report;
    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch (_) { /* not JSON: shapeResult reports the status instead */ }
      resolve(shapeResult(xhr.status, data, xhr.status >= 200 && xhr.status < 300));
    };
    xhr.onerror = () => resolve({ ok: false, status: 0, code: 'E_NETWORK', message: 'Network error' });
    xhr.ontimeout = () => resolve({ ok: false, status: 0, code: 'E_NETWORK', message: 'Request timed out' });
    xhr.send(options.body ?? null);
  });
}

/**
 * Run a request, reporting transfer progress when an onProgress sink is given.
 * @param {string} path - API path below SITE_BASE
 * @param {object} options - method/headers/body
 * @param {Function} [onProgress] - Receives the completed fraction (0..1)
 * @returns {Promise<object>} API result
 */
async function requestWithOptionalProgress(path, options, onProgress) {
  if (typeof onProgress === 'function') {
    const result = await requestWithProgress(path, options, onProgress);
    if (result) return result;
  }
  return request(path, options);
}

/** Metadata only: hasBackup, mode, revision, size, scope, hint… */
export async function getBackupStatus(token) {
  const value = await resolveToken(token);
  if (!value) return noToken();
  return request('/api/v1/backup/status', {
    method: 'GET',
    headers: { Authorization: `Bearer ${value}` }
  });
}

/**
 * Download the encrypted envelope (still useless without the passphrase).
 * @param {string} token - Share token
 * @param {object} [options] - { onProgress(fraction) } for a progress UI
 * @returns {Promise<object>} API result
 */
export async function downloadBackup(token, options = {}) {
  const value = await resolveToken(token);
  if (!value) return noToken();
  return requestWithOptionalProgress('/api/v1/backup', {
    method: 'GET',
    headers: { Authorization: `Bearer ${value}` }
  }, options.onProgress);
}

/**
 * Upload/replace the encrypted envelope with optimistic revision control.
 * @param {string} token - Share token
 * @param {object} envelope - Encrypted backup envelope
 * @param {number} [baseRevision] - Revision this upload is based on
 * @param {object} [options] - { onProgress(fraction) } for a progress UI
 * @returns {Promise<object>} API result
 */
export async function uploadBackup(token, envelope, baseRevision = 0, options = {}) {
  const value = await resolveToken(token);
  if (!value) return noToken();
  if (!envelope || envelope.format !== 'cllama.backup') {
    return { ok: false, status: 0, code: 'E_SCHEMA', message: 'Invalid backup envelope.' };
  }
  return requestWithOptionalProgress('/api/v1/backup', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${value}`
    },
    body: JSON.stringify({ envelope, baseRevision: Number(baseRevision) || 0 })
  }, options.onProgress);
}

/** Delete the stored backup for this token's provider. */
export async function deleteBackup(token) {
  const value = await resolveToken(token);
  if (!value) return noToken();
  return request('/api/v1/backup', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${value}` }
  });
}

/**
 * D (account) mode only: ask the server for the stable passphrase derived from
 * its master key. Pass a key version when restoring an older backup so a
 * rotated master key still decrypts it.
 */
export async function getAccountPassphrase(token, version) {
  const value = await resolveToken(token);
  if (!value) return noToken();
  const query = Number(version) > 0 ? `?version=${encodeURIComponent(version)}` : '';
  return request(`/api/v1/backup/key${query}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${value}` }
  });
}
