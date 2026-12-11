// Account backup API mapping tests. Run: node tools/backup-api.test.mjs
import assert from 'node:assert/strict';

let storedToken = '';

globalThis.chrome = {
  i18n: { getMessage: () => '', getUILanguage: () => 'en' },
  storage: {
    local: {
      get: async (key) => (key === 'siteShareToken' && storedToken ? { siteShareToken: storedToken } : {}),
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

const {
  getBackupStatus,
  downloadBackup,
  uploadBackup,
  deleteBackup,
  getAccountPassphrase
} = await import('../js/backup-api.mjs');

const envelope = { format: 'cllama.backup', formatVersion: 1, provider: 'cllama' };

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
  const result = await uploadBackup('', envelope, 0);
  assert.equal(result.code, 'E_NO_TOKEN');
  assert.equal(lastRequest, null);
});

await check('upload sends PUT with a bearer token and baseRevision', async () => {
  lastRequest = null;
  nextResponse = { ok: true, status: 200, body: { ok: true, revision: 4 } };
  const result = await uploadBackup('clm_abc', envelope, 3);
  assert.equal(result.ok, true);
  assert.match(lastRequest.url, /\/api\/v1\/backup$/);
  assert.equal(lastRequest.options.method, 'PUT');
  assert.equal(lastRequest.options.headers.Authorization, 'Bearer clm_abc');
  assert.deepEqual(JSON.parse(lastRequest.options.body), { envelope, baseRevision: 3 });
});

await check('upload rejects a non-backup object before sending', async () => {
  lastRequest = null;
  const result = await uploadBackup('clm_abc', { format: 'other' }, 0);
  assert.equal(result.code, 'E_SCHEMA');
  assert.equal(lastRequest, null);
});

await check('status uses GET /backup/status', async () => {
  lastRequest = null;
  nextResponse = { ok: true, status: 200, body: { ok: true, hasBackup: false } };
  const result = await getBackupStatus('clm_abc');
  assert.equal(result.ok, true);
  assert.match(lastRequest.url, /\/api\/v1\/backup\/status$/);
  assert.equal(lastRequest.options.method, 'GET');
});

await check('download returns the envelope', async () => {
  lastRequest = null;
  nextResponse = { ok: true, status: 200, body: { ok: true, revision: 2, envelope } };
  const result = await downloadBackup('clm_abc');
  assert.equal(result.ok, true);
  assert.deepEqual(result.data.envelope, envelope);
  assert.match(lastRequest.url, /\/api\/v1\/backup$/);
});

await check('delete uses DELETE /backup', async () => {
  lastRequest = null;
  nextResponse = { ok: true, status: 200, body: { ok: true } };
  const result = await deleteBackup('clm_abc');
  assert.equal(result.ok, true);
  assert.equal(lastRequest.options.method, 'DELETE');
  assert.match(lastRequest.url, /\/api\/v1\/backup$/);
});

await check('account passphrase uses GET /backup/key', async () => {
  lastRequest = null;
  nextResponse = { ok: true, status: 200, body: { ok: true, passphrase: 'p', keyVersion: 1 } };
  const result = await getAccountPassphrase('clm_abc');
  assert.equal(result.ok, true);
  assert.match(lastRequest.url, /\/api\/v1\/backup\/key$/);
  assert.equal(lastRequest.options.headers.Authorization, 'Bearer clm_abc');
});

await check('account passphrase can request an explicit key version', async () => {
  lastRequest = null;
  nextResponse = { ok: true, status: 200, body: { ok: true, passphrase: 'p', keyVersion: 1 } };
  const result = await getAccountPassphrase('clm_abc', 1);
  assert.equal(result.ok, true);
  assert.match(lastRequest.url, /\/api\/v1\/backup\/key\?version=1$/);
});

await check('409 keeps the current revision', async () => {
  nextResponse = {
    ok: false,
    status: 409,
    body: { ok: false, code: 'E_BACKUP_CONFLICT', message: 'newer', revision: 9 }
  };
  const result = await uploadBackup('clm_abc', envelope, 3);
  assert.equal(result.ok, false);
  assert.equal(result.code, 'E_BACKUP_CONFLICT');
  assert.equal(result.revision, 9);
});

await check('a stored token is used when none is passed', async () => {
  storedToken = 'clm_stored';
  lastRequest = null;
  nextResponse = { ok: true, status: 200, body: { ok: true } };
  const result = await getBackupStatus();
  assert.equal(result.ok, true);
  assert.equal(lastRequest.options.headers.Authorization, 'Bearer clm_stored');
});

await check('upload reports XMLHttpRequest progress when asked', async () => {
  /* fetch has no portable upload-progress event, so a progress-aware upload
     switches to XHR; both paths must return the same result shape */
  class FakeXHR {
    constructor() {
      this.upload = {};
      this.status = 0;
      this.responseText = '';
      FakeXHR.last = this;
    }
    open(method, url) { this.method = method; this.url = url; }
    setRequestHeader(name, value) { (this.headers ||= {})[name] = value; }
    send(body) {
      FakeXHR.lastBody = body;
      this.upload.onprogress?.({ lengthComputable: true, loaded: 5, total: 10 });
      this.upload.onprogress?.({ lengthComputable: true, loaded: 10, total: 10 });
      this.status = 200;
      this.responseText = JSON.stringify({ ok: true, revision: 7 });
      this.onload?.();
    }
  }
  globalThis.XMLHttpRequest = FakeXHR;
  lastRequest = null;
  const fractions = [];
  const result = await uploadBackup('clm_abc', envelope, 2, { onProgress: (f) => fractions.push(f) });
  assert.equal(result.ok, true);
  assert.equal(result.data.revision, 7);
  assert.deepEqual(fractions, [0.5, 1]);
  assert.equal(lastRequest, null, 'fetch must not be used when XHR can report progress');
  assert.equal(FakeXHR.last.url, 'https://fxdq.net/api/v1/backup');
  assert.deepEqual(JSON.parse(FakeXHR.lastBody), { envelope, baseRevision: 2 });
});

await check('a progress request falls back to fetch when XHR is unavailable', async () => {
  delete globalThis.XMLHttpRequest;
  lastRequest = null;
  nextResponse = { ok: true, status: 200, body: { ok: true, envelope } };
  const result = await downloadBackup('clm_abc', { onProgress: () => {} });
  assert.equal(result.ok, true);
  assert.deepEqual(result.data.envelope, envelope);
  assert.ok(lastRequest, 'the fetch fallback must run');
  assert.equal(lastRequest.options.method, 'GET');
});

await check('an nginx 413 becomes E_BACKUP_TOO_LARGE, not a raw HTTP code', async () => {
  /* nginx rejects a too-large body before the app, with an HTML page: no JSON
     code exists, so the status alone has to classify it */
  nextResponse = { ok: false, status: 413, body: {} };
  const result = await uploadBackup('clm_abc', envelope, 1);
  assert.equal(result.ok, false);
  assert.equal(result.code, 'E_BACKUP_TOO_LARGE');
  assert.equal(result.status, 413);
});

console.log(`\n${passed} checks passed`);
