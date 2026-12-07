// js/share-import.mjs — Pure helpers for importing one cllama.item from the
// website into the extension. No DOM/browser dependencies so it can be tested
// with plain Node (tools/share-import.test.mjs).
//
// Security model: the page is never trusted. The content script checks the
// origin and shape, the background repeats both checks, and the user still has
// to confirm before anything is written.

import { nameMaxLength, nameTooLong } from './name-limits.mjs';
import { normalizeArtifactModelType } from './api-providers.mjs';
import { normalizeCharacters, normalizeRoundtableMaxSpeakers } from './scenario-roles.mjs';
import { normalizeReplyMode } from './reply-modes.mjs';

export const SHARE_FORMAT = 'cllama.item';
export const SHARE_FORMAT_VERSION = 1;
export const MAX_SHARE_BYTES = 1024 * 1024; // 1 MB, same as the design doc

export const SHARE_KINDS = ['recipe', 'scenario', 'skill', 'mcp'];

/** Origins allowed to hand a cllama.item to the extension. */
export const ALLOWED_HOSTS = ['fxdq.net', 'www.fxdq.net', 'localhost', '127.0.0.1'];

export function isAllowedOrigin(originOrUrl) {
  try {
    const u = new URL(String(originOrUrl || ''));
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    return ALLOWED_HOSTS.includes(u.hostname.toLowerCase());
  } catch (_) {
    return false;
  }
}

/** Character count that matches the plugin UI (code points). */
function countChars(text) {
  return [...String(text || '')].length;
}

function text(value, max = 0) {
  const s = String(value || '').trim();
  return max > 0 ? [...s].slice(0, max).join('') : s;
}

function bool(value) {
  return value === true;
}

function isHttpUrl(value) {
  try {
    const u = new URL(String(value || ''));
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.length > 0;
  } catch (_) {
    return false;
  }
}

function normalizeTools(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const entry of raw.slice(0, 50)) {
    if (typeof entry === 'string') {
      const name = text(entry, 100);
      if (name) out.push(name);
      continue;
    }
    if (entry && typeof entry === 'object') {
      const name = text(entry.name, 100);
      if (!name) continue;
      const tool = { name };
      if (text(entry.hint, 200)) tool.hint = text(entry.hint, 200);
      if (entry.args && typeof entry.args === 'object' && !Array.isArray(entry.args)) tool.args = entry.args;
      if (entry.blocked === true) tool.blocked = true;
      out.push(tool);
    }
  }
  return out;
}

function normalizeHeaders(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [key, value] of Object.entries(raw).slice(0, 30)) {
    const k = text(key, 100);
    if (!k) continue;
    out[k] = text(value, 1000);
  }
  return out;
}

/**
 * Validate and normalize one website payload for any supported kind.
 * @param {Object} raw - cllama.item payload from the website
 * @returns {{ok: boolean, item?: Object, code?: string, message?: string}}
 */
export function normalizeShareItem(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fail('E_FORMAT', 'The import payload is not a cllama.item object.');
  }
  const formatVersion = Number(raw.formatVersion);
  if (raw.format !== SHARE_FORMAT || (formatVersion !== 1 && formatVersion !== 2)) {
    return fail('E_FORMAT', 'Unsupported cllama.item format version.');
  }
  const kind = text(raw.kind);
  if (!SHARE_KINDS.includes(kind)) {
    return fail('E_KIND', 'Unsupported content kind.');
  }
  if (formatVersion === 2 && kind !== 'scenario') {
    return fail('E_FORMAT', 'Only scenarios use format version 2.');
  }
  const p = raw.payload;
  if (!p || typeof p !== 'object' || Array.isArray(p)) {
    return fail('E_SCHEMA', 'The content payload is missing.');
  }
  const name = text(p.name);
  if (!name) return fail('E_SCHEMA', 'The content needs a name.');

  const base = {
    kind,
    name,
    title: text(raw.title || name, 200) || name,
    summary: text(raw.summary, 500),
    slug: text(raw.slug, 120),
    locale: text(raw.locale, 10),
    version: text(raw.version || '1.0.0', 32) || '1.0.0'
  };

  if (kind === 'recipe') {
    const prompt = text(p.prompt);
    if (nameTooLong(name)) return fail('E_SCHEMA', `A recipe name must be at most ${nameMaxLength(name)} characters.`);
    if (!prompt) return fail('E_SCHEMA', 'A recipe needs a prompt.');
    if (countChars(prompt) > 2000) return fail('E_SCHEMA', 'A recipe prompt must be at most 2000 characters.');
    return { ok: true, item: { ...base, prompt, modelType: normalizeArtifactModelType(p.modelType) } };
  }

  if (kind === 'scenario') {
    const prompt = text(p.prompt);
    if (nameTooLong(name)) return fail('E_SCHEMA', `A scenario name must be at most ${nameMaxLength(name)} characters.`);
    if (!prompt) return fail('E_SCHEMA', 'A scenario needs a prompt.');
    if (countChars(prompt) > 20000) return fail('E_SCHEMA', 'A scenario prompt must be at most 20000 characters.');
    const characterResult = normalizeCharacters(p.characters);
    if (!characterResult.ok) {
      return fail('E_SCHEMA', characterResult.errors[0]?.message || 'Invalid character.');
    }
    // Never import a local provider binding: only content travels.
    const characters = characterResult.characters.map(({ dsService, ...rest }) => rest);
    const replyMode = normalizeReplyMode(p.replyMode, { hasCharacters: characters.length > 0 });
    const item = {
      ...base,
      prompt,
      sample: text(p.sample, 300),
      modelType: normalizeArtifactModelType(p.modelType),
      characters,
      replyMode
    };
    if (characters.length) {
      item.roundtableMaxSpeakers = normalizeRoundtableMaxSpeakers(p.roundtableMaxSpeakers);
    }
    return { ok: true, item };
  }

  if (kind === 'skill') {
    const prompt = text(p.prompt);
    if (nameTooLong(name)) return fail('E_SCHEMA', `A skill name must be at most ${nameMaxLength(name)} characters.`);
    if (!prompt) return fail('E_SCHEMA', 'A skill needs a prompt.');
    if (countChars(prompt) > 8000) return fail('E_SCHEMA', 'A skill prompt must be at most 8000 characters.');
    const item = {
      ...base,
      prompt,
      description: text(p.description || base.summary, 200),
      tools: normalizeTools(p.tools)
    };
    if (bool(p.manualOnly)) item.manualOnly = true;
    if (bool(p.usePage)) item.usePage = true;
    if (text(p.starter, 500)) item.starter = text(p.starter, 500);
    return { ok: true, item };
  }

  // mcp: tools are fetched by the extension after connecting; never imported.
  if (nameTooLong(name)) return fail('E_SCHEMA', `An MCP server name must be at most ${nameMaxLength(name)} characters.`);
  if (!isHttpUrl(p.url)) return fail('E_SCHEMA', 'An MCP server needs an absolute http(s) URL.');
  const item = {
    ...base,
    url: text(p.url),
    headers: normalizeHeaders(p.headers)
  };
  if (bool(p.autoSkill)) item.autoSkill = true;
  return { ok: true, item };
}

function fail(code, message) {
  return { ok: false, code, message };
}

/** Size guard used by the content script and background. */
export function isOversized(value) {
  try {
    return JSON.stringify(value).length > MAX_SHARE_BYTES;
  } catch (_) {
    return true;
  }
}

