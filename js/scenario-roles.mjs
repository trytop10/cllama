/**
 * Pure scenario/character helpers for the chat page.
 *
 * A scenario owns its content (prompt, sample, characters, local API binding).
 * A "variant" is a thin, read-only scenario entry that only carries another
 * reply mode and inherits everything else from the main scenario of its family:
 *
 *   main:    { id: 's1', familyId: 's1', name: 'Review', replyMode: 'compare', ... }
 *   variant: { id: 's2', familyId: 's1', variantOf: 's1', isVariant: true,
 *              replyMode: 'roundtable' }
 *
 * Every scenario (main or variant) keeps its own conversation history; the mode
 * is chosen at creation time and never switched inside a chat.
 *
 * Zero browser/DOM dependencies on purpose: tools/scenario-roles.test.mjs runs
 * this module directly with plain Node.
 */

import { countNameChars, nameMaxLength, characterNameMaxLength, characterNameTooLong } from './name-limits.mjs';
import { normalizeModelType, normalizeArtifactModelType, resolveApiEntry } from './api-providers.mjs';
import { normalizeReplyMode, replyModeOrder, replyModeSuffix } from './reply-modes.mjs';

/** Hard cap on how many characters one scenario may hold. */
export const MAX_CHARACTERS = 8;
/** Longest accepted character prompt. */
export const CHARACTER_PROMPT_MAX = 8000;
/** Longest accepted sum of all character prompts. */
export const CHARACTERS_TOTAL_PROMPT_MAX = 20000;
/** Hard cap on mentions consumed from one message. */
export const MAX_MENTIONS = 8;

/** Default cap on how many characters may answer in one roundtable round. */
export const ROUNDTABLE_MAX_SPEAKERS_DEFAULT = 3;
/** Lowest accepted roundtable round cap (one speaker must be allowed). */
export const ROUNDTABLE_MAX_SPEAKERS_MIN = 1;
/** Highest accepted roundtable round cap (one per character). */
export const ROUNDTABLE_MAX_SPEAKERS_MAX = MAX_CHARACTERS;

/**
 * Normalize the roundtable "speakers per round" setting. Values outside the
 * supported range fall back to the default, so a broken import can never turn
 * into an endless judge loop.
 * @param {*} value - Stored value
 * @returns {number} 1..ROUNDTABLE_MAX_SPEAKERS_MAX
 */
export function normalizeRoundtableMaxSpeakers(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return ROUNDTABLE_MAX_SPEAKERS_DEFAULT;
  const rounded = Math.round(parsed);
  if (rounded < ROUNDTABLE_MAX_SPEAKERS_MIN || rounded > ROUNDTABLE_MAX_SPEAKERS_MAX) {
    return ROUNDTABLE_MAX_SPEAKERS_DEFAULT;
  }
  return rounded;
}

/** Number of code points (same basis as the name limits). */
function countChars(value) {
  return [...String(value ?? '')].length;
}

/** Truncate to a number of code points. */
function clampChars(value, max) {
  const chars = [...String(value ?? '')];
  return chars.length <= max ? chars.join('') : chars.slice(0, max).join('');
}

/**
 /**
 * Stable id for a new character. The caller may inject `now`/`rand` in tests.
 * @param {number} [now] - Timestamp
 * @param {number} [rand] - Value in [0, 1)
 * @returns {string} Character id
 */
export function makeCharacterId(now = Date.now(), rand = Math.random()) {
  return `c_${Number(now).toString(36)}_${Math.floor(rand * 1e6).toString(36)}`;
}

/**
 * Make a token unique inside a set by appending `-2`, `-3`, ...
 * @param {string} value - Candidate
 * @param {Set<string>} used - Already used values
 * @param {string} prefix - Fallback when the candidate is empty
 * @param {number} [maxLength] - Optional length cap
 * @returns {string} Unique value
 */
function uniqueToken(value, used, prefix, maxLength = 0) {
  const trim = (text) => (maxLength > 0 ? String(text).slice(0, maxLength) : String(text));
  const base = trim(String(value ?? '').trim() || prefix);
  if (!used.has(base)) return base;
  for (let n = 2; n < 1000; n++) {
    const suffix = `-${n}`;
    const candidate = trim(base.slice(0, Math.max(1, (maxLength || base.length) - suffix.length))) + suffix;
    if (!used.has(candidate)) return candidate;
  }
  return `${base}-${used.size + 1}`;
}

/**
 * Normalize the characters of one scenario.
 *
 * Invalid rows are reported in `errors` and skipped; valid rows are normalized
 * (stable id, unique name, capped prompt). The caller decides whether an error
 * blocks a save or an import.
 *
 * @param {*} raw - Raw characters array
 * @param {Object} [options] - { makeId: (index:number) => string }
 * @returns {{ok:boolean, characters:Array<Object>, notes:Array<string>, errors:Array<Object>}}
 */
export function normalizeCharacters(raw, options = {}) {
  const source = Array.isArray(raw) ? raw : [];
  const makeId = typeof options.makeId === 'function'
    ? options.makeId
    : (index) => makeCharacterId(Date.now() + index, Math.random());
  const characters = [];
  const notes = [];
  const errors = [];
  const usedIds = new Set();
  const usedNames = new Set();
  let totalPrompt = 0;

  for (let index = 0; index < source.length && characters.length < MAX_CHARACTERS; index++) {
    const item = source[index];
    if (!item || typeof item !== 'object') continue;

    const name = String(item.name ?? '').trim();
    if (!name) {
      errors.push({ index, field: 'name', message: 'A character needs a name.' });
      continue;
    }
    if (characterNameTooLong(name)) {
      errors.push({
        index,
        field: 'name',
        message: `Character name is too long (max ${characterNameMaxLength(name)} characters).`
      });
      continue;
    }
    if (/[\[\]]/.test(name)) {
      errors.push({
        index,
        field: 'name',
        message: 'Character names cannot contain "[" or "]".'
      });
      continue;
    }

    // Names double as the `@[name]` key, so they must be unique. Rename a
    // duplicate instead of dropping the character (data preservation wins).
    let displayName = name;
    let suffix = 2;
    while (usedNames.has(displayName.toLowerCase())) {
      displayName = `${name} (${suffix++})`;
    }
    if (displayName !== name) {
      notes.push(`Character "${name}" renamed to "${displayName}" to keep names unique.`);
    }
    if (characterNameTooLong(displayName)) {
      errors.push({
        index,
        field: 'name',
        message: `Character name is too long (max ${characterNameMaxLength(displayName)} characters).`
      });
      continue;
    }
    usedNames.add(displayName.toLowerCase());

    const prompt = String(item.prompt ?? '').trim();
    if (!prompt) {
      errors.push({ index, field: 'prompt', message: `Character "${name}" needs a prompt.` });
      continue;
    }
    if (countChars(prompt) > CHARACTER_PROMPT_MAX) {
      errors.push({
        index,
        field: 'prompt',
        message: `Character "${name}" prompt is too long (max ${CHARACTER_PROMPT_MAX} characters).`
      });
      continue;
    }
    totalPrompt += countChars(prompt);
    if (totalPrompt > CHARACTERS_TOTAL_PROMPT_MAX) {
      errors.push({
        index,
        field: 'characters',
        message: `All character prompts together must stay within ${CHARACTERS_TOTAL_PROMPT_MAX} characters.`
      });
      break;
    }

    const rawId = String(item.id ?? '').trim();
    const id = uniqueToken(rawId || makeId(index), usedIds, `c${index + 1}`);
    usedIds.add(id);

    const character = { id, name: displayName, prompt };
    const dsService = String(item.dsService ?? '').trim();
    if (dsService) character.dsService = dsService;
    characters.push(character);
  }

  if (source.length > MAX_CHARACTERS) {
    notes.push(`Only the first ${MAX_CHARACTERS} characters are kept.`);
  }
  return { ok: errors.length === 0, characters, notes, errors };
}


/**
 * Normalize one stored scenario (main or variant).
 * @param {*} raw - Raw chatTpaList entry
 * @param {Object} [options] - { makeId: (index:number) => string }
 * @returns {Object|null} Normalized entry, or null when unusable
 */
export function normalizeScenarioRecord(raw, options = {}) {
  if (!raw || typeof raw !== 'object') return null;

  const id = String(raw.id ?? '').trim();
  if (!id) return null;

  const isVariant = raw.isVariant === true
    || (raw.variantOf !== undefined && raw.variantOf !== null && String(raw.variantOf).trim() !== '');
  const familyId = String(raw.familyId ?? (isVariant ? raw.variantOf : id)).trim() || id;
  const variantOf = isVariant ? (String(raw.variantOf ?? familyId).trim() || familyId) : '';

  if (isVariant) {
    const out = {
      ...raw,
      id,
      familyId,
      isVariant: true,
      variantOf,
      replyMode: normalizeReplyMode(raw.replyMode, { hasCharacters: true })
    };
    // Variants are thin pointers: content lives on the main scenario only, so a
    // stale copy must never be used (or collide by name during an import).
    delete out.name;
    delete out.prompt;
    delete out.sample;
    delete out.characters;
    delete out.dsService;
    delete out.roundtableMaxSpeakers;
    return out;
  }

  const name = String(raw.name ?? '').trim();
  if (!name) return null;
  const normalizedCharacters = normalizeCharacters(raw.characters, options);
  const prompt = String(raw.prompt ?? '').trim();
  const sample = String(raw.sample ?? '').trim();
  const out = {
    ...raw,
    id,
    familyId,
    isVariant: false,
    variantOf: '',
    name,
    prompt,
    sample,
    modelType: normalizeArtifactModelType(raw.modelType),
    replyMode: normalizeReplyMode(raw.replyMode, { hasCharacters: normalizedCharacters.characters.length > 0 }),
    characters: normalizedCharacters.characters
  };
  // The roundtable cap is content (shared by every mode variant of this
  // family), so only character scenarios carry it. Absent/invalid values use
  // the default at read time.
  if (out.characters.length > 0) {
    out.roundtableMaxSpeakers = normalizeRoundtableMaxSpeakers(raw.roundtableMaxSpeakers);
  }
  const dsService = String(raw.dsService ?? '').trim();
  if (dsService) out.dsService = dsService;
  else delete out.dsService;
  return out;
}

/**
 * Normalize a whole chatTpaList.
 * @param {*} rawList - Stored list
 * @param {Object} [options] - { makeId }
 * @returns {{ok:boolean, scenarios:Array<Object>, notes:Array<string>, errors:Array<Object>}}
 */
export function normalizeScenarioList(rawList, options = {}) {
  const source = Array.isArray(rawList) ? rawList : [];
  const scenarios = [];
  const notes = [];
  const errors = [];
  const usedIds = new Set();

  for (const item of source) {
    const scenario = normalizeScenarioRecord(item, options);
    if (!scenario) {
      errors.push({ field: 'scenario', message: 'A scenario is missing its id or name.' });
      continue;
    }
    if (usedIds.has(scenario.id)) {
      errors.push({ field: 'id', message: `Duplicate scenario id "${scenario.id}".` });
      continue;
    }
    usedIds.add(scenario.id);
    scenarios.push(scenario);
  }
  return { ok: errors.length === 0, scenarios, notes, errors };
}

/**
 * The main scenario of a variant (or the scenario itself when it is a main).
 * @param {Object} scenario - Normalized scenario
 * @param {Array<Object>} list - Normalized scenario list
 * @returns {Object|null} Main scenario
 */
export function scenarioMainOf(scenario, list) {
  if (!scenario) return null;
  if (!scenario.isVariant) return scenario;
  const wanted = String(scenario.variantOf || scenario.familyId || '').trim();
  if (!wanted) return null;
  return (Array.isArray(list) ? list : []).find((item) =>
    item && !item.isVariant && String(item.id) === wanted
  ) || null;
}

/**
 * Display name of a scenario. Variants are never stored with their own name:
 * it is derived from the main scenario's name plus the mode suffix, so renaming
 * the main scenario updates every variant automatically.
 * @param {Object} main - Main scenario
 * @param {Object|null} variant - Variant scenario (or null)
 * @param {Function} [translate] - browser.i18n.getMessage-like function
 * @returns {string} Display name
 */
export function scenarioDisplayName(main, variant, translate) {
  const base = String(main?.name ?? '').trim();
  if (!variant || !variant.isVariant) return base;
  const suffix = replyModeSuffix(variant.replyMode, translate);
  return suffix ? `${base} · ${suffix}` : base;
}

/**
 * Resolve a scenario id (or entry) into the effective content + mode.
 * Variants inherit every content field from their main scenario; only `id`,
 * `familyId`, `variantOf` and `replyMode` come from the variant.
 * @param {string|number|Object} scenarioOrId - Scenario id or entry
 * @param {Array<Object>} list - Normalized scenario list
 * @param {Object} [options] - { translate }
 * @returns {Object|null} Resolved scenario (with `displayName` and `missingMain`)
 */
export function resolveScenario(scenarioOrId, list, options = {}) {
  const source = Array.isArray(list) ? list : [];
  const target = (scenarioOrId && typeof scenarioOrId === 'object')
    ? scenarioOrId
    : source.find((item) => String(item?.id) === String(scenarioOrId));
  if (!target) return null;

  if (!target.isVariant) {
    return { ...target, displayName: String(target.name ?? ''), missingMain: false };
  }

  const main = scenarioMainOf(target, source);
  if (!main) {
    return {
      ...target,
      displayName: String(target.name ?? target.id ?? ''),
      missingMain: true
    };
  }
  return {
    ...main,
    id: target.id,
    familyId: target.familyId || main.familyId || main.id,
    isVariant: true,
    variantOf: main.id,
    replyMode: target.replyMode,
    displayName: scenarioDisplayName(main, target, options.translate),
    mainName: main.name,
    missingMain: false
  };
}


/**
 * Group scenarios by family, with the main first and variants in mode order.
 * @param {Array<Object>} list - Normalized scenario list
 * @param {Object} [options] - { translate }
 * @returns {Array<{familyId:string, main:Object|null, variants:Array<Object>, items:Array<Object>, label:string}>}
 */
export function scenarioFamilyGroups(list, options = {}) {
  const groups = new Map();
  for (const item of (Array.isArray(list) ? list : [])) {
    if (!item) continue;
    const familyId = String(item.familyId || item.id || '');
    if (!familyId) continue;
    if (!groups.has(familyId)) {
      groups.set(familyId, { familyId, main: null, variants: [] });
    }
    const group = groups.get(familyId);
    if (item.isVariant) group.variants.push(item);
    else if (!group.main) group.main = item;
  }

  return Array.from(groups.values()).map((group) => {
    group.variants.sort((a, b) => replyModeOrder(a.replyMode) - replyModeOrder(b.replyMode));
    const main = group.main;
    const items = [main, ...group.variants].filter(Boolean);
    return {
      familyId: group.familyId,
      main,
      variants: group.variants,
      items,
      label: main?.name || `#${group.familyId}`,
      displayNames: items.map((item) => scenarioDisplayName(main, item, options.translate))
    };
  });
}

/**
 * Build a unique display name for a variant: `<main name> · <mode suffix>`.
 * The name limit follows the main name's script, so a long CJK name is trimmed
 * instead of silently exceeding the cap.
 * @param {string} baseName - Main scenario name
 * @param {string} mode - Variant mode
 * @param {Function} [translate] - browser.i18n.getMessage-like function
 * @returns {string} Variant name
 */
export function makeVariantName(baseName, mode, translate) {
  const suffix = replyModeSuffix(mode, translate);
  const max = nameMaxLength(baseName);
  const separator = ' · ';
  if (!suffix) return clampChars(baseName, max);
  const base = [...String(baseName ?? '')];
  let candidate = `${base.join('')}${separator}${suffix}`;
  while (base.length > 0 && countNameChars(candidate) > max) {
    base.pop();
    candidate = `${base.join('')}${separator}${suffix}`;
  }
  if (countNameChars(candidate) > max) return clampChars(suffix, max);
  return candidate;
}

/**
 * Resolve the global judge entry. The judge is a local setting (`base.judgeService`)
 * shared by every roundtable scenario, so it is configured and repaired once.
 * @param {Array<Object>} dsList - Configured data sources
 * @param {string} judgeService - Entry id (or legacy name)
 * @returns {Object|null} Data-source entry
 */
export function resolveJudgeEntry(dsList, judgeService) {
  const wanted = String(judgeService ?? '').trim();
  if (!wanted) return null;
  return resolveApiEntry(dsList, wanted);
}

/**
 * Check whether a scenario can actually run on this device.
 *
 * Roundtable scenarios need a global decision model; character scenarios must
 * run on a text/decision model (an image/video scenario cannot host personas).
 * Variants need their main scenario to exist.
 *
 * @param {Object} scenario - Resolved scenario
 * @param {Object} [context] - { dsList, judgeService }
 * @returns {{ok:boolean, reason?:string, message?:string, judge?:Object|null}}
 */
export function validateScenarioRuntime(scenario, context = {}) {
  if (!scenario) {
    return { ok: false, reason: 'missingScenario', message: 'Scenario not found.' };
  }
  if (scenario.isVariant && scenario.missingMain) {
    return {
      ok: false,
      reason: 'missingMain',
      message: 'This variant inherits from a main scenario that no longer exists.'
    };
  }

  const characters = Array.isArray(scenario.characters) ? scenario.characters : [];
  const modelType = normalizeModelType(scenario.modelType);
  if (characters.length > 0 && (modelType === 'image' || modelType === 'video')) {
    return {
      ok: false,
      reason: 'characterModelType',
      message: 'A scenario with characters must use a text or decision model.'
    };
  }

  if (scenario.replyMode === 'roundtable') {
    const judge = resolveJudgeEntry(context.dsList, context.judgeService);
    if (!judge) {
      return {
        ok: false,
        reason: 'needsJudge',
        message: 'Configure a default judge model in Settings before using roundtable scenarios.'
      };
    }
    if (normalizeModelType(judge.modelType) !== 'decision') {
      return {
        ok: false,
        reason: 'judgeNotDecision',
        message: 'The default judge must be a decision model.'
      };
    }
    return { ok: true, judge };
  }

  return { ok: true, judge: null };
}


/**
 * Parse the mentions at the start of a user message.
 *
 * Canonical syntax is `@[name]` (the `@` picker inserts it). A bare `@name`
 * is also accepted when the name has no spaces. Only the leading block is
 * consumed; `@` inside the message stays literal.
 *
 * @param {string} text - Raw input
 * @param {Array<Object>} characters - Scenario characters
 * @returns {{ids:Array<string>, unknown:Array<string>, rest:string}}
 */
export function parseLeadingMentions(text, characters) {
  const source = String(text ?? '');
  const list = Array.isArray(characters) ? characters : [];
  if (!list.length) return { ids: [], unknown: [], rest: source };

  const byName = new Map();
  for (const character of list) {
    if (!character) continue;
    const id = String(character.id ?? '');
    if (!id) continue;
    const name = String(character.name ?? '').trim().toLowerCase();
    if (name) byName.set(name, id);
  }

  const ids = [];
  const unknown = [];
  let rest = source;
  for (let i = 0; i < MAX_MENTIONS; i++) {
    const bracket = /^\s*@\[([^\]]+)\]\s*/.exec(rest);
    const plain = bracket ? null : /^\s*@([^\s@]+)\s*/.exec(rest);
    const match = bracket || plain;
    if (!match) break;
    const token = String(match[1] ?? '').trim();
    const id = byName.get(token.toLowerCase()) || '';
    if (id) {
      if (!ids.includes(id)) ids.push(id);
    } else if (token) {
      unknown.push(token);
    }
    rest = rest.slice(match[0].length);
  }
  return { ids, unknown, rest: rest.replace(/^\s+/, '') };
}

/**
 * Group records into rounds: one user message plus the answers it produced.
 * Records without `roundId` fall back to "each user message starts a round".
 * @param {Array<Object>} records - Session records
 * @returns {Array<{roundId:*, user:Object|null, answers:Array<Object>}>} Rounds
 */
export function groupRecordsByRound(records) {
  const rounds = [];
  let current = null;
  let autoId = 0;
  for (const record of (Array.isArray(records) ? records : [])) {
    if (!record) continue;
    if (record.role === 'user') {
      const roundId = record.roundId ?? `auto-${++autoId}`;
      current = { roundId, user: record, answers: [] };
      rounds.push(current);
      continue;
    }
    if (!current) {
      current = { roundId: record.roundId ?? `auto-${++autoId}`, user: null, answers: [] };
      rounds.push(current);
    }
    current.answers.push(record);
  }
  return rounds;
}

/**
 * Apply stored compression summaries to a record list.
 *
 * A record inside an active compression range is replaced by that summary, even
 * when the raw message would still fit: the user explicitly compressed it.
 * Summaries are returned in time order so the caller can place them before the
 * remaining raw messages.
 *
 * @param {Array<Object>} records - Session records
 * @param {Array<Object>} compressions - Stored compressions
 * @param {Object} [scope] - { scope: 'compare'|'roundtable', characterId }
 * @returns {{records:Array<Object>, summaries:Array<Object>}}
 */
export function applyCompressions(records, compressions, scope = {}) {
  const source = Array.isArray(records) ? records : [];
  const active = (Array.isArray(compressions) ? compressions : [])
    .filter((item) => item && item.scope === scope.scope)
    .filter((item) => scope.scope === 'roundtable' || String(item.characterId || '') === String(scope.characterId || ''))
    .filter((item) => Number.isFinite(Number(item.fromRtime)) && Number.isFinite(Number(item.toRtime)))
    .sort((a, b) => Number(a.fromRtime) - Number(b.fromRtime));

  if (!active.length) return { records: source.slice(), summaries: [] };

  const kept = source.filter((record) => {
    const rtime = Number(record?.rtime);
    if (!Number.isFinite(rtime)) return true;
    return !active.some((item) => rtime >= Number(item.fromRtime) && rtime <= Number(item.toRtime));
  });
  return {
    records: kept,
    summaries: active.map((item) => ({
      fromRtime: Number(item.fromRtime),
      toRtime: Number(item.toRtime),
      summary: String(item.summary ?? '')
    }))
  };
}

