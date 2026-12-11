// js/backup-crypto.mjs — End-to-end encryption for account (cloud) backups.
//
// One envelope format serves both modes:
//   - passphrase: the user types a passphrase; the website cannot decrypt.
//   - account:    the passphrase is derived by the server from its master key
//                 (see content.DeriveAccountPassphrase); the user remembers
//                 nothing, but the website can decrypt to help recover.
//
// Both modes use PBKDF2-SHA-256 -> AES-256-GCM, so encrypt/decrypt have a
// single code path. This module is dependency-free and works in the extension
// options page and in Node (crypto.subtle).

export const BACKUP_FORMAT = 'cllama.backup';
export const BACKUP_FORMAT_VERSION = 1;
export const BACKUP_MODE_PASSPHRASE = 'passphrase';
export const BACKUP_MODE_ACCOUNT = 'account';
export const BACKUP_KDF_ALG = 'PBKDF2-SHA256';
export const BACKUP_CIPHER_ALG = 'AES-256-GCM';

export const PBKDF2_ITERATIONS = 600000;
export const MIN_PBKDF2_ITERATIONS = 100000;
export const MAX_PBKDF2_ITERATIONS = 2000000;

function subtle() {
  const s = globalThis.crypto?.subtle;
  if (!s) throw new Error('WebCrypto is not available');
  return s;
}

/** Cryptographically random bytes. */
export function randomBytes(length) {
  const out = new Uint8Array(length);
  globalThis.crypto.getRandomValues(out);
  return out;
}

/** Base64-encode bytes without blowing the call stack on large inputs. */
export function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

/** Base64-decode into bytes; throws on malformed input. */
export function base64ToBytes(text) {
  let bin;
  try {
    bin = atob(String(text || ''));
  } catch (_) {
    throw new Error('invalid base64');
  }
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** SHA-256 hex of a string or bytes. */
export async function sha256Hex(input) {
  const data = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const digest = await subtle().digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* ---------------------------------------------------------------- compression
   Cloud uploads are JSON -> AES -> base64, so the request body is ~1.4x the
   plaintext. A site behind nginx (default client_max_body_size = 1 MB) rejects
   anything bigger with HTTP 413 before the app even sees it. Gzip shrinks chat
   histories / repeated JSON by 5-15x, which is the difference between "backup
   works" and "413". The envelope format is unchanged: the reader detects gzip
   by its magic bytes, so older uncompressed backups still decrypt and no
   server-side schema has to know about compression. */
const GZIP_MAGIC = [0x1f, 0x8b];

function bytesLookGzip(bytes) {
  return bytes.length >= 2 && bytes[0] === GZIP_MAGIC[0] && bytes[1] === GZIP_MAGIC[1];
}

/** True when the platform can (de)compress streams (Chrome 80+, Firefox 113+). */
export function supportsBackupCompression() {
  return typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
}

/**
 * Gzip the bytes, but only when that actually helps.
 * @param {Uint8Array} bytes - Plaintext bytes
 * @returns {Promise<Uint8Array>} Compressed bytes, or the input unchanged
 */
/** Compress only payloads that are likely to hit a server upload limit. */
const COMPRESS_MIN_BYTES = 256 * 1024;

async function gzipIfSmaller(bytes, force = false) {
  if (!supportsBackupCompression()) return bytes;
  if (!force && bytes.length < COMPRESS_MIN_BYTES) return bytes;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
    const packed = new Uint8Array(await new Response(stream).arrayBuffer());
    /* gzip has ~20 bytes of framing: only keep it when it really saves space */
    return packed.length + 64 < bytes.length ? packed : bytes;
  } catch (_) {
    return bytes;
  }
}

/**
 * Inflate a gzip body produced by gzipIfSmaller().
 * @param {Uint8Array} bytes - Compressed bytes
 * @returns {Promise<Uint8Array>} Plaintext bytes
 */
async function gunzip(bytes) {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('this build cannot read compressed backups');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** AAD binds an envelope to its format version, provider and mode. */
function aadFor(provider, mode, version = BACKUP_FORMAT_VERSION) {
  return new TextEncoder().encode(`${BACKUP_FORMAT}:${version}:${provider}:${mode}`);
}

async function deriveAesKey(passphrase, salt, iterations) {
  const material = await subtle().importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return subtle().deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/** True when the object looks like a cllama.backup envelope. */
export function isBackupEnvelope(obj) {
  return !!obj && typeof obj === 'object' && obj.format === BACKUP_FORMAT;
}

/**
 * Reject unknown algorithms / out-of-range parameters before doing any work.
 * The same rules are enforced by the server, but decrypting must never trust
 * the file it was handed (downgrade attacks).
 */
export function validateBackupEnvelope(env) {
  if (!isBackupEnvelope(env)) throw new Error('not a cllama.backup envelope');
  if (env.formatVersion !== BACKUP_FORMAT_VERSION) {
    throw new Error(`unsupported formatVersion ${env.formatVersion}`);
  }
  if (!env.provider || typeof env.provider !== 'string') throw new Error('missing provider');
  if (env.mode !== BACKUP_MODE_PASSPHRASE && env.mode !== BACKUP_MODE_ACCOUNT) {
    throw new Error(`unsupported mode ${env.mode}`);
  }
  if (!env.kdf || env.kdf.alg !== BACKUP_KDF_ALG) throw new Error('unsupported kdf');
  if (!Number.isInteger(env.kdf.iterations) ||
      env.kdf.iterations < MIN_PBKDF2_ITERATIONS ||
      env.kdf.iterations > MAX_PBKDF2_ITERATIONS) {
    throw new Error('kdf iterations out of range');
  }
  if (base64ToBytes(env.kdf.salt).length < 16) throw new Error('invalid kdf salt');
  if (!env.cipher || env.cipher.alg !== BACKUP_CIPHER_ALG) throw new Error('unsupported cipher');
  if (base64ToBytes(env.cipher.iv).length !== 12) throw new Error('invalid cipher iv');
  if (base64ToBytes(env.ciphertext).length <= 16) throw new Error('invalid ciphertext');
  if (!/^[0-9a-f]{64}$/i.test(String(env.plainSha256 || ''))) throw new Error('invalid plainSha256');
  if (env.mode === BACKUP_MODE_ACCOUNT &&
      (!Number.isInteger(env.key?.version) || env.key.version < 1)) {
    throw new Error('account backup requires a key version');
  }
  return true;
}

/**
 * Encrypt a backup payload into a cllama.backup envelope.
 *
 * @param {Object} payload - Plain backup payload (same shape as db.json)
 * @param {string} passphrase - User passphrase (A) or server-derived passphrase (D)
 * @param {Object} [options]
 * @param {string} [options.mode] - 'passphrase' (default) or 'account'
 * @param {string} [options.provider] - Plugin id, default 'cllama'
 * @param {number} [options.keyVersion] - Server keyring version for account mode
 * @param {string[]} [options.scope] - Included backup keys (for the preview)
 * @param {string} [options.appVersion]
 * @param {string} [options.deviceLabel]
 * @param {string} [options.hint] - Optional passphrase hint (stored in clear)
 * @returns {Promise<Object>} Envelope
 */
export async function encryptBackup(payload, passphrase, options = {}) {
  if (!passphrase) throw new Error('passphrase is required');
  const mode = options.mode === BACKUP_MODE_ACCOUNT
    ? BACKUP_MODE_ACCOUNT
    : BACKUP_MODE_PASSPHRASE;
  const provider = String(options.provider || 'cllama');
  const iterations = options.iterations || PBKDF2_ITERATIONS;

  const plaintext = typeof payload === 'string' ? payload : JSON.stringify(payload ?? {});
  const plainBytes = new TextEncoder().encode(plaintext);
  /* options.compress === false keeps the old, uncompressed envelope, true forces
     the attempt, and the default only compresses payloads big enough to risk a
     server limit (so ordinary backups stay byte-compatible with older builds
     and with a server that expects plain JSON inside the ciphertext). */
  const bodyBytes = options.compress === false
    ? plainBytes
    : (options.compress === true || plainBytes.length >= COMPRESS_MIN_BYTES)
      ? await gzipIfSmaller(plainBytes, options.compress === true)
      : plainBytes;
  const salt = randomBytes(16);
  const iv = randomBytes(12);

  const key = await deriveAesKey(passphrase, salt, iterations);
  const ciphertext = await subtle().encrypt(
    { name: 'AES-GCM', iv, additionalData: aadFor(provider, mode), tagLength: 128 },
    key,
    bodyBytes
  );

  const scope = Array.isArray(options.scope)
    ? options.scope.map(String)
    : Object.keys(payload || {});

  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    provider,
    mode,
    kdf: {
      alg: BACKUP_KDF_ALG,
      iterations,
      salt: bytesToBase64(salt)
    },
    key: mode === BACKUP_MODE_ACCOUNT
      ? { alg: 'account', version: Math.max(1, Number(options.keyVersion) || 1) }
      : { alg: 'passphrase', version: 0 },
    cipher: {
      alg: BACKUP_CIPHER_ALG,
      iv: bytesToBase64(iv)
    },
    scope,
    appVersion: String(options.appVersion || ''),
    deviceLabel: String(options.deviceLabel || ''),
    createdAt: options.createdAt || new Date().toISOString(),
    hint: String(options.hint || ''),
    /* hash of the bytes that were encrypted (gzip or plain) */
    plainSha256: await sha256Hex(bodyBytes),
    ciphertext: bytesToBase64(new Uint8Array(ciphertext))
  };
}

/**
 * Decrypt and integrity-check an envelope. Throws a user-safe error on a wrong
 * passphrase, tampering, or an unknown algorithm.
 *
 * @param {Object} envelope - Parsed cllama.backup envelope
 * @param {string} passphrase
 * @returns {Promise<Object>} Plain payload
 */
export async function decryptBackup(envelope, passphrase) {
  validateBackupEnvelope(envelope);
  if (!passphrase) throw new Error('passphrase is required');

  const salt = base64ToBytes(envelope.kdf.salt);
  const iv = base64ToBytes(envelope.cipher.iv);
  const key = await deriveAesKey(passphrase, salt, envelope.kdf.iterations);

  let plain;
  try {
    plain = await subtle().decrypt(
      {
        name: 'AES-GCM',
        iv,
        additionalData: aadFor(envelope.provider, envelope.mode, envelope.formatVersion),
        tagLength: 128
      },
      key,
      base64ToBytes(envelope.ciphertext)
    );
  } catch (_) {
    throw new Error('backup decryption failed: wrong passphrase or corrupted envelope');
  }

  let bytes = new Uint8Array(plain);
  if ((await sha256Hex(bytes)) !== String(envelope.plainSha256 || '').toLowerCase()) {
    throw new Error('backup integrity check failed');
  }
  if (bytesLookGzip(bytes)) {
    try {
      bytes = await gunzip(bytes);
    } catch (err) {
      throw new Error(`backup decompression failed: ${err.message || err}`);
    }
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

