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
/**
 * Whether this browser exposes the web-auth-flow half of the identity API.
 * Firefox for Android does not (identity is missing / launchWebAuthFlow is
 * absent), so automatic sign-in has to fall back to a pasted token there —
 * this is a capability check, not a platform check.
 * @returns {boolean}
 */
export function supportsWebAuthFlow() {
  const identity = browser.identity;
  return !!(identity
    && typeof identity.launchWebAuthFlow === 'function'
    && typeof identity.getRedirectURL === 'function');
}

export async function connectAccount(locale) {
  if (!supportsWebAuthFlow()) {
    return { ok: false, code: 'E_NO_IDENTITY', message: 'This browser does not support automatic sign-in.' };
  }
  const identity = browser.identity;

  const redirectUri = identity.getRedirectURL();
  const state = randomState();
  const url = `${SITE_BASE}/${encodeURIComponent(locale || 'en')}/extension/authorize`
    + `?redirect_uri=${encodeURIComponent(redirectUri)}`
    + `&state=${state}&provider=cllama`;

  const extensionId = browser.runtime?.id || '';
  let responseUrl;
  try {
    responseUrl = await identity.launchWebAuthFlow({ url, interactive: true });
  } catch (err) {
    const raw = String(err?.message || err);
    /* Chrome raises "Authorization page could not be loaded." for a failed
       main-frame load — which includes the website rejecting/redirecting away
       from this extension's https://<id>.chromiumapp.org/ URL. Keep that apart
       from a user-canceled window so the UI can say something useful. */
    const canceled = /did not approve|user.*(cancel|denied)|cancel(?:led|ed)|window.*closed|closed by/i.test(raw);
    if (!canceled) {
      console.warn('[auth] the authorization page did not come back to this extension', {
        extensionId,
        redirectUri,
        authorizeUrl: url,
        error: raw
      });
    }
    return {
      ok: false,
      code: canceled ? 'E_AUTH_CANCELED' : 'E_AUTH_LOAD',
      message: raw,
      extensionId,
      redirectUri
    };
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
  // 反向代理可能把 /api/v1/ 转到旧站并返回 200 HTML；此时 data 为空，
  // 直接 saveShareToken(undefined) 会抛异常且没有任何提示。这里显式校验。
  const token = String(data?.token || '').trim();
  if (!token) {
    return {
      ok: false,
      status: response.status,
      code: 'E_TOKEN',
      message: 'The website did not return a token. Check that /api/v1/ is routed to the website.'
    };
  }
  try {
    await saveShareToken(token);
  } catch (err) {
    return { ok: false, code: 'E_STORAGE', message: String(err?.message || err) };
  }
  return { ok: true, provider: data.provider || 'cllama', deviceLabel: data.device_label || deviceLabel() };
}
