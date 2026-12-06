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
  if (response.ok && data?.ok !== false) {
    return { ok: true, status: response.status, data };
  }
  return {
    ok: false,
    status: response.status,
    code: data?.code || (response.status === 401 ? 'E_TOKEN_INVALID' : 'E_REQUEST'),
    message: data?.message || `HTTP ${response.status}`,
    revision: data?.revision,
    upgradeUrl: data?.upgradeUrl
  };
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

/** Download the encrypted envelope (still useless without the passphrase). */
export async function downloadBackup(token) {
  const value = await resolveToken(token);
  if (!value) return noToken();
  return request('/api/v1/backup', {
    method: 'GET',
    headers: { Authorization: `Bearer ${value}` }
  });
}

/** Upload/replace the encrypted envelope with optimistic revision control. */
export async function uploadBackup(token, envelope, baseRevision = 0) {
  const value = await resolveToken(token);
  if (!value) return noToken();
  if (!envelope || envelope.format !== 'cllama.backup') {
    return { ok: false, status: 0, code: 'E_SCHEMA', message: 'Invalid backup envelope.' };
  }
  return request('/api/v1/backup', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${value}`
    },
    body: JSON.stringify({ envelope, baseRevision: Number(baseRevision) || 0 })
  });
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
