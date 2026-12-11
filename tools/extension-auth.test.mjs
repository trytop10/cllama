// Automatic sign-in (identity.launchWebAuthFlow) error mapping.
//   node tools/extension-auth.test.mjs
//
// The browser, not the extension, produces the text
// "Authorization page could not be loaded."; this test pins down how it is
// classified, because a raw English browser message in a localized dialog is
// exactly what we do not want (see connectAuthLoadFailed in _locales).
import assert from 'node:assert/strict';

const stored = {};
let flow = { mode: 'ok' };
let lastAuthorizeUrl = '';
let lastTokenRequest = null;
let tokenResponse = { ok: true, status: 200, body: { ok: true, token: 'clm_new' } };
const warnings = [];
const originalWarn = console.warn;
console.warn = (...args) => { warnings.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')); };

globalThis.chrome = {
  i18n: { getMessage: () => '', getUILanguage: () => 'en' },
  runtime: { id: 'probeextensionid', getURL: (p) => p, lastError: null },
  identity: {
    getRedirectURL: () => 'https://probeextensionid.chromiumapp.org/',
    launchWebAuthFlow: async ({ url, interactive }) => {
      lastAuthorizeUrl = url;
      assert.equal(interactive, true, 'the flow must be interactive');
      const state = new URL(url).searchParams.get('state');
      if (flow.mode === 'loadfail') throw new Error('Authorization page could not be loaded.');
      if (flow.mode === 'cancel') throw new Error('The user did not approve access.');
      if (flow.mode === 'nostate') return 'https://probeextensionid.chromiumapp.org/?code=abc&state=wrong';
      if (flow.mode === 'nocode') return `https://probeextensionid.chromiumapp.org/?state=${state}`;
      return `https://probeextensionid.chromiumapp.org/?code=abc&state=${state}`;
    }
  },
  storage: {
    local: {
      get: async (key) => (key in stored ? { [key]: stored[key] } : {}),
      set: async (values) => { Object.assign(stored, values); },
      remove: async (key) => { delete stored[key]; }
    }
  }
};
globalThis.fetch = async (url, options) => {
  lastTokenRequest = { url, options };
  return {
    ok: tokenResponse.ok,
    status: tokenResponse.status,
    json: async () => tokenResponse.body
  };
};

const { connectAccount, supportsWebAuthFlow } = await import('../js/extension-auth.mjs');

let passed = 0;
async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`ok ${passed} - ${name}`);
  } catch (err) {
    console.error(`FAIL - ${name}`);
    throw err;
  } finally {
    flow = { mode: 'ok' };
    lastAuthorizeUrl = '';
    lastTokenRequest = null;
    tokenResponse = { ok: true, status: 200, body: { ok: true, token: 'clm_new' } };
    for (const key of Object.keys(stored)) delete stored[key];
    warnings.length = 0;
  }
}

await check('a successful flow exchanges the code and stores the token', async () => {
  const result = await connectAccount('zh_CN');
  assert.equal(result.ok, true);
  assert.equal(stored.siteShareToken, 'clm_new');
  assert.match(lastAuthorizeUrl, /\/zh_CN\/extension\/authorize\?/);
  const params = new URL(lastAuthorizeUrl).searchParams;
  assert.equal(params.get('redirect_uri'), 'https://probeextensionid.chromiumapp.org/');
  assert.equal(params.get('provider'), 'cllama');
  assert.match(params.get('state'), /^[0-9a-f]{32}$/);
  assert.equal(new URL(lastTokenRequest.url).pathname, '/api/v1/extension/token');
  const body = JSON.parse(lastTokenRequest.options.body);
  assert.equal(body.code, 'abc');
  assert.equal(body.redirect_uri, 'https://probeextensionid.chromiumapp.org/');
});

await check('a failed page load is reported as E_AUTH_LOAD with its own diagnostics', async () => {
  flow = { mode: 'loadfail' };
  const result = await connectAccount('en');
  assert.equal(result.ok, false);
  assert.equal(result.code, 'E_AUTH_LOAD');
  assert.equal(result.extensionId, 'probeextensionid');
  assert.equal(result.redirectUri, 'https://probeextensionid.chromiumapp.org/');
  assert.equal(result.message, 'Authorization page could not be loaded.');
  assert.equal(lastTokenRequest, null, 'no token exchange after a failed page load');
  assert.equal(stored.siteShareToken, undefined);
  assert.ok(warnings.some((line) => line.includes('probeextensionid')), 'the extension id must be logged');
});

await check('a user-closed window stays E_AUTH_CANCELED and is not logged as a failure', async () => {
  flow = { mode: 'cancel' };
  const result = await connectAccount('en');
  assert.equal(result.ok, false);
  assert.equal(result.code, 'E_AUTH_CANCELED');
  assert.equal(warnings.length, 0);
});

await check('a state mismatch is rejected before the token exchange', async () => {
  flow = { mode: 'nostate' };
  const result = await connectAccount('en');
  assert.equal(result.ok, false);
  assert.equal(result.code, 'E_STATE');
  assert.equal(lastTokenRequest, null);
});

await check('a missing code is rejected', async () => {
  flow = { mode: 'nocode' };
  const result = await connectAccount('en');
  assert.equal(result.ok, false);
  assert.equal(result.code, 'E_NO_CODE');
});

await check('the token endpoint error is surfaced instead of storing nothing', async () => {
  tokenResponse = { ok: false, status: 403, body: { ok: false, code: 'E_DEVICE', message: 'device not allowed' } };
  const result = await connectAccount('en');
  assert.equal(result.ok, false);
  assert.equal(result.code, 'E_DEVICE');
  assert.equal(result.message, 'device not allowed');
  assert.equal(stored.siteShareToken, undefined);
});

console.warn = originalWarn;
await check('the capability check is about the API, not the platform', async () => {
  assert.equal(supportsWebAuthFlow(), true);
  const saved = chrome.identity;
  delete chrome.identity;
  try {
    assert.equal(supportsWebAuthFlow(), false);
    const result = await connectAccount('en');
    assert.equal(result.ok, false);
    assert.equal(result.code, 'E_NO_IDENTITY');
    assert.equal(lastAuthorizeUrl, '', 'nothing may be launched when the API is missing');
  } finally {
    chrome.identity = saved;
  }
});

await check('a half-present identity API (no launchWebAuthFlow) also counts as unsupported', async () => {
  const saved = chrome.identity.launchWebAuthFlow;
  delete chrome.identity.launchWebAuthFlow;
  try {
    assert.equal(supportsWebAuthFlow(), false);
    const result = await connectAccount('en');
    assert.equal(result.code, 'E_NO_IDENTITY');
  } finally {
    chrome.identity.launchWebAuthFlow = saved;
  }
});

console.log(`\n${passed} checks passed`);
