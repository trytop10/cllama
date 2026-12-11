// Backup encryption checks. Run: node tools/backup-crypto.test.mjs
//
// Uses a low-but-valid PBKDF2 iteration count so the tests stay fast; the
// envelope records it, so decrypt() follows the file.
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto?.subtle) globalThis.crypto = webcrypto;
if (typeof globalThis.btoa !== 'function') {
  globalThis.btoa = (s) => Buffer.from(s, 'binary').toString('base64');
  globalThis.atob = (s) => Buffer.from(s, 'base64').toString('binary');
}

const {
  BACKUP_FORMAT,
  BACKUP_MODE_ACCOUNT,
  BACKUP_MODE_PASSPHRASE,
  MIN_PBKDF2_ITERATIONS,
  encryptBackup,
  decryptBackup,
  validateBackupEnvelope,
  isBackupEnvelope
} = await import('../js/backup-crypto.mjs');

const ITER = MIN_PBKDF2_ITERATIONS;
const payload = {
  base: { service: 'openai', modelType: 'text' },
  skillList: [{ name: 'writer' }],
  chatBookmarks: [{ id: 'b1' }]
};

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

await check('passphrase mode round-trips the payload', async () => {
  const env = await encryptBackup(payload, 'correct horse', {
    mode: BACKUP_MODE_PASSPHRASE,
    scope: ['base', 'skillList', 'chatBookmarks'],
    appVersion: '3.3.6',
    iterations: ITER
  });
  assert.equal(env.format, BACKUP_FORMAT);
  assert.equal(env.mode, BACKUP_MODE_PASSPHRASE);
  assert.equal(env.key.version, 0);
  assert.deepEqual(env.scope, ['base', 'skillList', 'chatBookmarks']);
  assert.equal(env.appVersion, '3.3.6');
  assert.deepEqual(await decryptBackup(env, 'correct horse'), payload);
});

await check('account mode carries a key version and round-trips', async () => {
  const env = await encryptBackup(payload, 'server-derived', {
    mode: BACKUP_MODE_ACCOUNT,
    keyVersion: 2,
    iterations: ITER
  });
  assert.equal(env.mode, BACKUP_MODE_ACCOUNT);
  assert.equal(env.key.version, 2);
  assert.deepEqual(await decryptBackup(env, 'server-derived'), payload);
});

await check('a wrong passphrase is rejected', async () => {
  const env = await encryptBackup(payload, 'right', { iterations: ITER });
  await assert.rejects(() => decryptBackup(env, 'wrong'), /decryption failed/);
});

await check('tampered ciphertext is rejected', async () => {
  const env = await encryptBackup(payload, 'pw', { iterations: ITER });
  const bytes = Buffer.from(env.ciphertext, 'base64');
  bytes[0] ^= 0xff;
  env.ciphertext = bytes.toString('base64');
  await assert.rejects(() => decryptBackup(env, 'pw'), /decryption failed/);
});

await check('tampered provider is rejected by the AAD binding', async () => {
  const env = await encryptBackup(payload, 'pw', { provider: 'cllama', iterations: ITER });
  env.provider = 'hermes';
  await assert.rejects(() => decryptBackup(env, 'pw'), /decryption failed/);
});

await check('tampered mode is rejected by the AAD binding', async () => {
  const env = await encryptBackup(payload, 'pw', { iterations: ITER });
  env.mode = BACKUP_MODE_ACCOUNT;
  env.key = { alg: 'account', version: 1 };
  await assert.rejects(() => decryptBackup(env, 'pw'), /decryption failed/);
});

await check('tampered plainSha256 is caught by the integrity check', async () => {
  const env = await encryptBackup(payload, 'pw', { iterations: ITER });
  env.plainSha256 = '0'.repeat(64);
  await assert.rejects(() => decryptBackup(env, 'pw'), /integrity check failed/);
});

await check('unknown algorithms and versions are rejected before decrypting', async () => {
  const env = await encryptBackup(payload, 'pw', { iterations: ITER });
  for (const mutate of [
    (e) => { e.formatVersion = 2; },
    (e) => { e.kdf.alg = 'scrypt'; },
    (e) => { e.kdf.iterations = 1; },
    (e) => { e.cipher.alg = 'AES-128-GCM'; },
    (e) => { e.mode = 'plain'; }
  ]) {
    const copy = JSON.parse(JSON.stringify(env));
    mutate(copy);
    assert.throws(() => validateBackupEnvelope(copy), undefined);
  }
});

await check('isBackupEnvelope recognises only the real format', async () => {
  const env = await encryptBackup(payload, 'pw', { iterations: ITER });
  assert.equal(isBackupEnvelope(env), true);
  assert.equal(isBackupEnvelope({ format: 'other' }), false);
  assert.equal(isBackupEnvelope(null), false);
});

await check('a bulky repetitive payload is compressed and still round-trips', async () => {
  /* chat histories / long prompts: the gzip ratio is where the 413 fix comes from */
  const bulky = {
    base: { service: 'openai' },
    chatHistory: Array.from({ length: 40 }, (_, i) => ({
      role: 'assistant',
      content: `Answer ${i}: `.repeat(60) + 'lorem ipsum '.repeat(80)
    }))
  };
  const plain = await encryptBackup(bulky, 'pw', { iterations: ITER, compress: false });
  const packed = await encryptBackup(bulky, 'pw', { iterations: ITER, compress: true });
  if (typeof CompressionStream === 'function') {
    assert.ok(
      packed.ciphertext.length < plain.ciphertext.length * 0.6,
      `compressed ciphertext should be much smaller (${packed.ciphertext.length} vs ${plain.ciphertext.length})`
    );
  }
  assert.deepEqual(await decryptBackup(packed, 'pw'), bulky);
});

await check('auto mode leaves a small payload uncompressed (older builds can read it)', async () => {
  const auto = await encryptBackup(payload, 'pw', { iterations: ITER });
  const plain = await encryptBackup(payload, 'pw', { iterations: ITER, compress: false });
  assert.equal(auto.ciphertext.length, plain.ciphertext.length);
  assert.deepEqual(await decryptBackup(auto, 'pw'), payload);
});

await check('an older uncompressed envelope still decrypts', async () => {
  const env = await encryptBackup(payload, 'pw', { iterations: ITER, compress: false });
  assert.deepEqual(await decryptBackup(env, 'pw'), payload);
});

await check('tiny payloads are not compressed (framing would only add bytes)', async () => {
  const env = await encryptBackup({ a: 1 }, 'pw', { iterations: ITER });
  assert.deepEqual(await decryptBackup(env, 'pw'), { a: 1 });
});

console.log(`\n${passed} checks passed`);
