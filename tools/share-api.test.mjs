// Direct-share API mapping tests. Run: node tools/share-api.test.mjs
import assert from 'node:assert/strict';

globalThis.chrome = {
  i18n: { getMessage: () => '', getUILanguage: () => 'en' },
  storage: {
    local: {
      get: async () => ({}),
      set: async () => {},
      remove: async () => {}
    }
  },
  runtime: { getURL: (p) => p, lastError: null },
  tabs: { create: async () => ({}) }
};

let lastRequest = null;
let nextResponse = { ok: true, status: 200, body: { ok: true } };
globalThis.fetch = async (url, options) => {
  lastRequest = { url, options };
  return {
    ok: nextResponse.ok,
    status: nextResponse.status,
    json: async () => nextResponse.body
  };
};

const { postShareItem, testShareToken } = await import('../js/share-api.mjs');
let passed = 0;
async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`ok ${passed} - ${name}`);
  } catch (err) {
    console.error(`FAIL - ${name}`);
    throw err;
  }
}

await check('no token never sends a request', async () => {
  lastRequest = null;
  const result = await postShareItem({ kind: 'skill' });
  assert.equal(result.code, 'E_NO_TOKEN');
  assert.equal(lastRequest, null);
});

await check('posts cllama.item with a bearer token', async () => {
  lastRequest = null;
  nextResponse = { ok: true, status: 200, body: { ok: true, url: 'https://example.test/x/' } };
  const item = { format: 'cllama.item', formatVersion: 1, kind: 'skill', slug: 'x' };
  const result = await postShareItem(item, 'clm_abc');
  assert.equal(result.ok, true);
  assert.match(lastRequest.url, /\/api\/v1\/share$/);
  assert.equal(lastRequest.options.method, 'POST');
  assert.equal(lastRequest.options.headers.Authorization, 'Bearer clm_abc');
  assert.deepEqual(JSON.parse(lastRequest.options.body), item);
});

await check('maps 401 to a token error', async () => {
  nextResponse = { ok: false, status: 401, body: { ok: false, code: 'E_TOKEN_INVALID', message: 'no' } };
  const result = await postShareItem({ kind: 'skill' }, 'clm_bad');
  assert.equal(result.ok, false);
  assert.equal(result.code, 'E_TOKEN_INVALID');
  assert.equal(result.status, 401);
});

await check('keeps existingUrl on 409', async () => {
  nextResponse = {
    ok: false, status: 409,
    body: { ok: false, code: 'E_SLUG_EXISTS', message: 'dup', existingUrl: 'https://example.test/x/' }
  };
  const result = await postShareItem({ kind: 'skill' }, 'clm_abc');
  assert.equal(result.code, 'E_SLUG_EXISTS');
  assert.equal(result.existingUrl, 'https://example.test/x/');
});

await check('status check uses GET and the token', async () => {
  lastRequest = null;
  nextResponse = { ok: true, status: 200, body: { ok: true, user: { name: 'A' } } };
  const result = await testShareToken('clm_abc');
  assert.equal(result.ok, true);
  assert.match(lastRequest.url, /\/api\/v1\/share\/status$/);
  assert.equal(lastRequest.options.method, 'GET');
  assert.equal(lastRequest.options.headers.Authorization, 'Bearer clm_abc');
});

console.log(`\n${passed} checks passed`);
