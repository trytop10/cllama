// js/extension-auth.mjs — "Sign in on the website, then come back" flow.
//
// The user never copies a token: the browser opens the website authorization
// page, the user logs in / approves, and the extension receives a one-time code
// through its own redirect URL. The code is exchanged for a long-lived token.

import { browser } from './browser.mjs';
import { SITE_BASE } from './site-config.mjs';
import { saveShareToken } from './share-api.mjs';

function randomState() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Human-readable device label stored on the server (in clear). */
function deviceLabel() {
  const ua = navigator.userAgent || '';
  const name = /Firefox/.test(ua) ? 'Firefox'
    : /Edg\//.test(ua) ? 'Edge'
      : /Chrome/.test(ua) ? 'Chrome' : 'Browser';
  const os = /Android/.test(ua) ? 'Android'
    : /iPhone|iPad/.test(ua) ? 'iOS'
      : /Windows/.test(ua) ? 'Windows'
        : /Mac/.test(ua) ? 'macOS'
          : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${name} / ${os}` : name;
}

/**
 * Open the website authorization page and store the returned token.
 *
 * @param {string} [locale] - Website locale id (en, zh_CN…)
 * @returns {Promise<{ok: boolean, code?: string, message?: string, provider?: string}>}
 */
export async function connectAccount(locale) {
  const identity = browser.identity;
  if (!identity?.launchWebAuthFlow || !identity?.getRedirectURL) {
    return { ok: false, code: 'E_NO_IDENTITY', message: 'This browser does not support automatic sign-in.' };
  }

  const redirectUri = identity.getRedirectURL();
  const state = randomState();
  const url = `${SITE_BASE}/${encodeURIComponent(locale || 'en')}/extension/authorize`
    + `?redirect_uri=${encodeURIComponent(redirectUri)}`
    + `&state=${state}&provider=cllama`;

  let responseUrl;
  try {
    responseUrl = await identity.launchWebAuthFlow({ url, interactive: true });
  } catch (err) {
    return { ok: false, code: 'E_AUTH_CANCELED', message: String(err?.message || err) };
  }

  let parsed;
  try {
    parsed = new URL(responseUrl);
  } catch (_) {
    return { ok: false, code: 'E_REDIRECT', message: 'Invalid authorization redirect.' };
  }
  if (parsed.searchParams.get('state') !== state) {
    return { ok: false, code: 'E_STATE', message: 'Authorization state mismatch.' };
  }
  const code = parsed.searchParams.get('code');
  if (!code) {
    return { ok: false, code: 'E_NO_CODE', message: 'No authorization code returned.' };
  }

  let response;
  try {
    response = await fetch(`${SITE_BASE}/api/v1/extension/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      cache: 'no-store',
      body: JSON.stringify({
        code,
        redirect_uri: redirectUri,
        provider: 'cllama',
        device_label: deviceLabel()
      })
    });
  } catch (err) {
    return { ok: false, code: 'E_NETWORK', message: String(err?.message || err) };
  }

  let data = {};
  try {
    data = await response.json();
  } catch (_) {
    data = {};
  }
  if (!response.ok || data?.ok === false) {
    return {
      ok: false,
      status: response.status,
      code: data?.code || 'E_TOKEN',
      message: data?.message || `HTTP ${response.status}`
    };
  }
  await saveShareToken(data.token);
  return { ok: true, provider: data.provider || 'cllama', deviceLabel: data.device_label || deviceLabel() };
}
