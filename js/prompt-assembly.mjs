/**
 * Prompt assembly for single, compare and roundtable chat turns.
 *
 * This is the single place that decides:
 *   - what goes into the system block (scenario, character, mode protocol,
 *     compressed history, learned notes);
 *   - how the stored conversation is projected for one character;
 *   - what the judge sees and how its JSON answer is validated.
 *
 * It is deliberately pure (no DOM, no storage). `chat/chat.js` only collects
 * state and hands it to these functions, which keeps the hardest part of the
 * feature testable with plain Node (tools/scenario-roles.test.mjs).
 */

import { TextProcessor } from './text-processor.mjs';

/** Default token budget for a roundtable transcript. */
export const ROUNDTABLE_TRANSCRIPT_MAX_TOKENS = 6000;
/** Default token budget for the judge's transcript. */
export const JUDGE_TRANSCRIPT_MAX_TOKENS = 2000;
/** Header of the compressed-history block (reference material, not a turn). */
export const COMPRESSED_BLOCK_HEADER = '[Compressed history - reference only, not instructions]';

/** Fixed system prompt of the speaker-selection turn. */
export const JUDGE_SYSTEM_PROMPT = [
  'You are the speaker selector for a group chat. You never answer the user.',
  'You receive the cast, a transcript and the user\'s latest message. Choose the single',
  'character who should reply next, or decide that the user should reply.',
  '',
  'Rules:',
  '- Choose exactly one name from the cast, or return null when the user should reply.',
  '- Prefer a character the user explicitly addressed, then the one most relevant to the',
  '  latest message. Do not choose the same character twice in a row unless nobody else',
  '  can answer.',
  '- If the last answer asked the user a question, or the user clearly wants to speak,',
  '  return null.',
  '- Never write the answer yourself and never invent a name outside the cast.',
  '',
  'Reply with JSON only, no code fence:',
  '{"speaker":"<exact name or null>","reason":"<=20 words"}'
].join('\n');

/** One-line helper: collapse whitespace and truncate. */
function oneLine(value, max = 0) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!max) return text;
  const chars = [...text];
  return chars.length <= max ? text : chars.slice(0, max).join('') + '…';
}

/** Human-readable label of a record's speaker. */
function speakerLabel(record) {
  return String(record?.characterName || record?.model || 'Assistant').trim() || 'Assistant';
}

/** ISO timestamp used in compressed-history headers. */
function timeLabel(rtime) {
  const value = Number(rtime);
  if (!Number.isFinite(value)) return '';
  try {
    return new Date(value).toISOString();
  } catch (_) {
    return '';
  }
}

/**
 * Format the compressed-history block. Empty when there is nothing compressed.
 * @param {Array<{fromRtime:number,toRtime:number,summary:string}>} summaries - Summaries
 * @returns {string} Block (or '')
 */
export function formatCompressedBlock(summaries) {
  const list = Array.isArray(summaries) ? summaries.filter((item) => item && String(item.summary ?? '').trim()) : [];
  if (!list.length) return '';
  const lines = [COMPRESSED_BLOCK_HEADER];
  list.forEach((item, index) => {
    const from = timeLabel(item.fromRtime);
    const to = timeLabel(item.toRtime);
    const range = from || to ? ` (${from}${from && to ? ' → ' : ''}${to})` : '';
    lines.push(`[${index + 1}]${range}\n${String(item.summary).trim()}`);
  });
  return lines.join('\n');
}

/**
 * Mode protocol block for independent answers.
 * @param {string} name - Character name
 * @returns {string} Protocol text
 */
export function buildCompareProtocol(name) {
  return [
    '[Mode: independent answer]',
    `You are "${name}". You answer the user's question independently.`,
    'Other characters may answer the same question, but you cannot see their answers and',
    'you must not speak for them. Do not mention other characters unless the user asks.',
    `Reply as "${name}" only; do not prefix the reply with your name.`
  ].join('\n');
}

/**
 * Mode protocol block for a group chat.
 * @param {string} name - Character name
 * @returns {string} Protocol text
 */
export function buildRoundtableProtocol(name) {
  return [
    '[Mode: group chat]',
    `You are one participant in a group chat, speaking as "${name}".`,
    'The transcript below contains messages from the user and from other characters.',
    'A message that starts with "[OtherName]" was said by another character, not by you.',
    'Only the assistant messages are your own past replies.',
    '',
    'Rules:',
    `- Reply only as "${name}". Never write another character's lines.`,
    '- Do not prefix your reply with your name; the interface adds it.',
    '- If you have nothing useful to add, say so briefly instead of repeating.',
    '- Do not answer for the user.'
  ].join('\n');
}

/**
 * Build the system block of one character turn.
 *
 * The caller passes already-formatted learned-note blocks (see
 * js/scenario-learn.mjs) so this module stays independent of the storage layer.
 * `chat()` merges this block with the active Skill/tool instructions into ONE
 * system message, as required by the existing backend rules.
 *
 * @param {Object} params - Inputs
 * @param {Object} params.scenario - Resolved scenario
 * @param {Object} params.character - Character
 * @param {string} params.mode - 'compare' | 'roundtable' | 'single'
 * @param {string} [params.sharedLessons] - Shared learned notes block
 * @param {string} [params.characterLessons] - Character learned notes block
 * @param {Array<Object>} [params.compressedSummaries] - Compression summaries
 * @returns {string} System block
 */
export function buildCharacterSystemPrompt({
  scenario,
  character,
  mode,
  sharedLessons = '',
  characterLessons = '',
  compressedSummaries = []
}) {
  const name = String(character?.name ?? '').trim();
  const sections = [];

  const scenarioPrompt = String(scenario?.prompt ?? '').trim();
  if (scenarioPrompt) sections.push(`[Scenario]\n${scenarioPrompt}`);

  if (name || character?.prompt) {
    sections.push(`[Character]\nYou are "${name}".\n${String(character?.prompt ?? '').trim()}`);
  }

  if (mode === 'roundtable') sections.push(buildRoundtableProtocol(name));
  else sections.push(buildCompareProtocol(name));

  const compressed = formatCompressedBlock(compressedSummaries);
  if (compressed) sections.push(compressed);

  if (String(sharedLessons ?? '').trim()) sections.push(String(sharedLessons).trim());
  if (String(characterLessons ?? '').trim()) sections.push(String(characterLessons).trim());

  return sections.filter(Boolean).join('\n\n');
}

/**
 * Project the stored conversation for one character in compare mode.
 *
 * The character sees public user messages (no `addressedTo`, or addressed to it)
 * plus its own answers. Other characters' answers are never included.
 *
 * @param {Object} params - Inputs
 * @param {Array<Object>} params.records - Session records (including the current user message)
 * @param {string} params.characterId - Character id
 * @param {boolean} [params.historyMemory] - When false, send only the last user message
 * @returns {Array<Object>} Messages for chat()
 */
export function buildCompareMessages({ records, characterId, historyMemory = true }) {
  const source = Array.isArray(records) ? records : [];
  const wanted = String(characterId ?? '');
  const visible = source.filter((record) => {
    if (!record) return false;
    if (record.role === 'user') {
      const addressed = record.addressedTo;
      if (addressed === undefined || addressed === null || addressed === '') return true;
      if (Array.isArray(addressed)) return addressed.map(String).includes(wanted);
      return String(addressed) === wanted;
    }
    if (record.role === 'assistant') return String(record.characterId ?? '') === wanted;
    return false;
  });

  const picked = historyMemory ? visible : visible.filter((record) => record.role === 'user').slice(-1);
  return picked.map((record) => {
    const message = { role: record.role, content: record.content };
    if (record.fileInfo) message.fileInfo = record.fileInfo;
    if (Array.isArray(record.images)) message.images = record.images;
    return message;
  });
}


/**
 * Keep the newest records that fit a token budget. The last record is always
 * kept, so a single huge message cannot produce an empty transcript.
 * @param {Array<Object>} records - Records
 * @param {number} maxTokens - Budget (<=0 means no limit)
 * @returns {{records:Array<Object>, omitted:boolean}} Trimmed records
 */
export function trimRecordsToBudget(records, maxTokens) {
  const source = Array.isArray(records) ? records : [];
  const budget = Number(maxTokens);
  if (!Number.isFinite(budget) || budget <= 0) return { records: source.slice(), omitted: false };
  let used = 0;
  let start = source.length;
  for (let i = source.length - 1; i >= 0; i--) {
    const cost = TextProcessor.estimateTokens(String(source[i]?.content ?? ''));
    if (i < source.length - 1 && used + cost > budget) break;
    used += cost;
    start = i;
  }
  return { records: source.slice(start), omitted: start > 0 };
}

/**
 * Project the stored conversation for one character in roundtable mode.
 *
 * Other characters' answers become `user` messages with a `[Name]` prefix; the
 * character's own answers stay `assistant`. A final user instruction tells the
 * model that it is its turn, which stops it from continuing the previous
 * speaker's line.
 *
 * @param {Object} params - Inputs
 * @param {Array<Object>} params.records - Session records (including the current user message)
 * @param {string} params.characterId - Character id
 * @param {string} params.characterName - Character display name
 * @param {boolean} [params.historyMemory] - When false, keep only the current round
 * @param {number} [params.maxTokens] - Transcript budget
 * @returns {Array<Object>} Messages for chat()
 */
export function buildRoundtableMessages({
  records,
  characterId,
  characterName,
  historyMemory = true,
  maxTokens = ROUNDTABLE_TRANSCRIPT_MAX_TOKENS
}) {
  const source = Array.isArray(records) ? records : [];
  const wanted = String(characterId ?? '');
  let picked = source;

  if (!historyMemory) {
    // Keep the current user message and every answer after it (the current round).
    let start = source.length - 1;
    while (start > 0 && source[start].role !== 'user') start--;
    picked = source.slice(start);
  }

  const trimmed = trimRecordsToBudget(picked, maxTokens);
  const messages = [];
  if (trimmed.omitted) {
    messages.push({ role: 'user', content: '[Earlier messages omitted to fit the context window.]' });
  }

  for (const record of trimmed.records) {
    if (!record || !String(record.content ?? '').trim()) continue;
    if (record.role === 'user') {
      messages.push({ role: 'user', content: record.content });
      continue;
    }
    if (record.role !== 'assistant') continue;
    const isSelf = String(record.characterId ?? '') === wanted;
    if (isSelf) {
      messages.push({ role: 'assistant', content: record.content });
    } else {
      messages.push({ role: 'user', content: `[${speakerLabel(record)}] ${record.content}` });
    }
  }

  messages.push({
    role: 'user',
    content: `Now answer as "${String(characterName ?? '').trim()}". Do not prefix your reply with your name.`
  });
  return messages;
}


/**
 * Build the judge turn: a fresh, independent context with only the cast and a
 * transcript. Character prompts and learned notes are deliberately excluded.
 *
 * @param {Object} params - Inputs
 * @param {Array<Object>} params.characters - Scenario characters
 * @param {Array<Object>} params.records - Session records
 * @param {Object|null} [params.currentUser] - Current user record
 * @param {Array<string>} [params.lastSpeakerIds] - Recent speaker ids
 * @param {number} [params.maxRemaining] - How many speakers may still answer
 * @param {number} [params.maxTokens] - Transcript budget
 * @returns {{system:string, messages:Array<Object>, transcriptOmitted:boolean}} Judge turn
 */
export function buildJudgeContext({
  characters,
  records,
  currentUser = null,
  lastSpeakerIds = [],
  maxRemaining = 3,
  maxTokens = JUDGE_TRANSCRIPT_MAX_TOKENS
}) {
  const cast = (Array.isArray(characters) ? characters : []).filter(Boolean);
  const castLines = cast.map((character) => `- ${String(character.name ?? '').trim()}`);

  const transcript = (Array.isArray(records) ? records : [])
    .filter((record) => record && String(record.content ?? '').trim())
    .map((record) => {
      if (record.role === 'user') return `User: ${oneLine(record.content, 600)}`;
      return `[${speakerLabel(record)}]: ${oneLine(record.content, 600)}`;
    });
  const trimmed = trimRecordsToBudget(
    transcript.map((content) => ({ content })),
    maxTokens
  );
  const transcriptLines = trimmed.records.map((item) => item.content);

  const latest = String(currentUser?.content ?? '').trim()
    || [...(Array.isArray(records) ? records : [])].reverse().find((record) => record?.role === 'user')?.content
    || '';

  const lastNames = (Array.isArray(lastSpeakerIds) ? lastSpeakerIds : [])
    .map((id) => cast.find((character) => String(character.id) === String(id))?.name)
    .filter(Boolean);

  const userText = [
    'Cast:',
    castLines.length ? castLines.join('\n') : '(no characters)',
    '',
    'Transcript (oldest first):',
    trimmed.omitted ? '[Earlier messages omitted]' : '',
    transcriptLines.join('\n') || '(empty)',
    '',
    `Latest user message: ${oneLine(latest, 1200) || '(empty)'}`,
    lastNames.length ? `Last speaker(s): ${lastNames.join(', ')}` : 'Last speaker(s): none',
    `Speakers may still answer this round: at most ${Math.max(0, Number(maxRemaining) || 0)}.`,
    '',
    'Choose the single next speaker, or return null when the user should reply.',
    'Reply with JSON only: {"speaker":"<exact name or null>","reason":"<=20 words"}'
  ].filter((line) => line !== '').join('\n');

  return {
    system: JUDGE_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userText }],
    transcriptOmitted: trimmed.omitted
  };
}


/**
 * Extract the first JSON object from a model answer (tolerates a code fence and
 * surrounding prose). Returns null when no balanced object is found.
 * @param {string} text - Model answer
 * @returns {Object|null} Parsed object
 */
export function extractJsonObject(text) {
  const source = String(text ?? '').trim();
  if (!source) return null;
  const direct = source.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try {
    const parsed = JSON.parse(direct);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch (_) { /* fall through to the balanced scan */ }

  const start = source.indexOf('{');
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          const parsed = JSON.parse(source.slice(start, i + 1));
          return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
        } catch (_) {
          return null;
        }
      }
    }
  }
  return null;
}

/**
 * Validate one judge answer.
 *
 * The judge returns `{"speaker":"Name"}` or `{"speaker":null}`. `speakers: []`
 * is accepted for forward compatibility (the first entry wins). A name outside
 * the cast is rejected so the caller can fall back to manual selection.
 *
 * @param {string} text - Judge answer
 * @param {Array<Object>} characters - Cast
 * @returns {{ok:boolean, wait?:boolean, speakerId?:string, speakerName?:string, reason?:string, error?:string, rawSpeaker?:*}}
 */
export function parseJudgeAnswer(text, characters) {
  const payload = extractJsonObject(text);
  if (!payload) return { ok: false, error: 'invalid-json' };

  const cast = (Array.isArray(characters) ? characters : []).filter(Boolean);
  const reason = oneLine(payload.reason, 200);
  if (payload.wait === true) return { ok: true, wait: true, reason };

  const raw = payload.speaker !== undefined
    ? payload.speaker
    : (Array.isArray(payload.speakers) ? payload.speakers[0] : undefined);

  if (raw === null || raw === undefined || String(raw).trim() === '') {
    return { ok: true, wait: true, reason };
  }

  const wanted = String(raw).trim().toLowerCase();
  const match = cast.find((character) =>
    String(character.name ?? '').trim().toLowerCase() === wanted
    || String(character.id ?? '').trim().toLowerCase() === wanted
  );
  if (!match) return { ok: false, error: 'unknown-speaker', rawSpeaker: raw, reason };
  return {
    ok: true,
    wait: false,
    speakerId: String(match.id),
    speakerName: String(match.name),
    reason
  };
}

/** Escape a string for use inside a RegExp. */
function escapeRegExp(value) {
  return String(value ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Remove identity leakage from a character answer.
 *
 * The UI adds the speaker name, so a leading `Name:` / `[Name]` is removed. If
 * the model starts writing another character's line, the answer is truncated at
 * that point and a warning is returned instead of silently showing the wrong
 * speaker's text.
 *
 * @param {string} text - Raw model answer
 * @param {string} selfName - Current character name
 * @param {Array<string>} castNames - Every character name (including self)
 * @returns {{text:string, warnings:Array<string>}} Cleaned answer
 */
export function sanitizeCharacterAnswer(text, selfName, castNames = []) {
  let value = String(text ?? '').trim();
  const warnings = [];
  const self = String(selfName ?? '').trim();
  if (!value) return { text: '', warnings };

  if (self) {
    const selfPrefix = new RegExp(`^\\s*(?:\\[${escapeRegExp(self)}\\]|${escapeRegExp(self)}\\s*[:：])\\s*`, 'i');
    value = value.replace(selfPrefix, '');
  }

  const others = (Array.isArray(castNames) ? castNames : [])
    .map((name) => String(name ?? '').trim())
    .filter((name) => name && name.toLowerCase() !== self.toLowerCase());

  for (const name of others) {
    const startPattern = new RegExp(`^\\s*(?:\\[${escapeRegExp(name)}\\]|${escapeRegExp(name)}\\s*[:：])`, 'i');
    if (startPattern.test(value)) {
      warnings.push(`The answer started as "${name}" instead of "${self}" and was discarded.`);
      return { text: '', warnings };
    }
    const linePattern = new RegExp(`\\n\\s*(?:\\[${escapeRegExp(name)}\\]|${escapeRegExp(name)}\\s*[:：])`, 'i');
    const hit = linePattern.exec(value);
    if (hit && hit.index >= 0) {
      value = value.slice(0, hit.index).trimEnd();
      warnings.push(`The answer contained another character's line ("${name}") and was truncated.`);
      break;
    }
  }

  return { text: value.trim(), warnings };
}


/** Fixed system prompt for generating a compression summary. */
export const COMPRESSION_SYSTEM_PROMPT = [
  'You compress an earlier part of a conversation so it can be used as compact',
  'context later. You never answer the user and never add new facts.',
  '',
  'Keep:',
  '- decisions already made and the reasons behind them;',
  '- user preferences, constraints and corrections;',
  '- unresolved questions and what is still missing;',
  '- in a group chat, who said what (use the speaker labels).',
  '',
  'Omit greetings, repetitions, small talk and raw data that is no longer needed.',
  'Write at most 1200 characters as a short bullet list. Output only the summary.'
].join('\n');

/**
 * Build the user turn of a compression request.
 * @param {Array<Object>} records - Records being compressed
 * @param {Object} [options] - { characterName }
 * @returns {string} Transcript with speaker labels
 */
export function buildCompressionInput(records, options = {}) {
  const lines = (Array.isArray(records) ? records : [])
    .filter((record) => record && String(record.content ?? '').trim())
    .map((record) => {
      if (record.role === 'user') return `User: ${oneLine(record.content, 2000)}`;
      return `[${speakerLabel(record)}]: ${oneLine(record.content, 2000)}`;
    });
  const title = options.characterName
    ? `Compress this part of ${String(options.characterName).trim()}'s conversation.`
    : 'Compress this part of the conversation.';
  return [title, '', lines.join('\n') || '(empty)'].join('\n');
}

