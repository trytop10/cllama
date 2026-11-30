// js/share-api.mjs — Direct cllama.item sharing with a website share token.
// The token is stored in browser.storage.local and sent as a Bearer token; the
// website never relies on cookies for this API, so extension requests are CORS
// safe and cannot be confused with a browser session.

import { browser } from './browser.mjs';
import { SITE_BASE, siteUrl } from './site-config.mjs';

export const SHARE_TOKEN_KEY = 'siteShareToken';
const REQUEST_TIMEOUT_MS = 20000;

function normalizeToken(raw) {
  return String(raw || '').trim();
}

/** Last four characters for display; the full token is never rendered again. */
export function maskShareToken(token) {
  const value = normalizeToken(token);
  return value ? `****${value.slice(-4)}` : '';
}

export async function loadShareToken() {
  const data = await browser.storage.local.get(SHARE_TOKEN_KEY);
  return normalizeToken(data?.[SHARE_TOKEN_KEY]);
}

export async function saveShareToken(token) {
  const value = normalizeToken(token);
  if (!value) throw new Error('empty token');
  await browser.storage.local.set({ [SHARE_TOKEN_KEY]: value });
  return value;
}

export async function clearShareToken() {
  await browser.storage.local.remove(SHARE_TOKEN_KEY);
}

/** Open the website account page where the user can generate a token.
 * Navigate the current tab like the other website entry points, so a side
 * panel bound to that tab is not left behind on a new tab.
 */
export async function openShareTokenPage(locale) {
  const url = siteUrl(locale || 'en', 'account');
  try {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    if (tabs?.[0]?.id) {
      await browser.tabs.update(tabs[0].id, { url });
      return;
    }
  } catch (_) { /* fall through to a new tab */ }
  try {
    return browser.tabs.create({ url });
  } catch (_) {
    return undefined;
  }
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
    errors: Array.isArray(data?.errors) ? data.errors : [],
    existingUrl: data?.existingUrl || ''
  };
}

/** Validate a token without publishing anything. */
export async function testShareToken(token) {
  const value = normalizeToken(token || await loadShareToken());
  if (!value) {
    return { ok: false, status: 0, code: 'E_NO_TOKEN', message: 'No share token configured.' };
  }
  return request('/api/v1/share/status', {
    method: 'GET',
    headers: { Authorization: `Bearer ${value}` }
  });
}

/** POST one cllama.item. Returns a normalized result for the dialog layer. */
export async function postShareItem(item, token) {
  const value = normalizeToken(token || await loadShareToken());
  if (!value) {
    return { ok: false, status: 0, code: 'E_NO_TOKEN', message: 'No share token configured.' };
  }
  if (!item || !item.kind) {
    return { ok: false, status: 0, code: 'E_SCHEMA', message: 'Invalid share payload.' };
  }
  return request('/api/v1/share', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${value}`
    },
    body: JSON.stringify(item)
  });
}
