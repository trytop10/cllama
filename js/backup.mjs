// js/backup.mjs — Shared backup payload helpers.
//
// The local "export / import" tabs (option/options.js) and the upcoming
// account (cloud) backup must agree on WHAT a backup contains. Keeping the
// allow-list in one dependency-free module avoids the classic drift where the
// exporter writes a key the importer silently drops.
//
// This module only imports dependency-free helpers (nothing browser-specific):
// the Node self-checks in tools/ load it directly. Key names are the same
// strings as DB_KEY in js/cllama.js; tools/backup.test.mjs locks them down.

import { normalizeArtifactModelType } from './api-providers.mjs';

/** Chat sessions live under one storage key per conversation. */
export const CHAT_HISTORY_PREFIX = 'chatHistory_';

/**
 * Storage keys a backup may contain. `base` also pulls `dsList` and
 * `toolMaxIterations` (see collectBackupPayload); `chatData` expands to every
 * `chatHistory_*` key plus `chatBookmarks`.
 */
export const BACKUP_KEYS = {
  base: 'base',
  dsList: 'dsList',
  actionList: 'actionList',
  chatTpaList: 'chatTpaList',
  insightList: 'insightList',
  scenarioLearn: 'scenarioLearn',
  urls: 'urls',
  skillList: 'skillList',
  mcpServers: 'mcpServers',
  chatBookmarks: 'chatBookmarks',
  toolMaxIterations: 'toolMaxIterations'
};

/**
 * Keys a backup file is allowed to restore.
 *
 * `siteShareToken` is deliberately absent: a token is a credential, and a
 * backup must never be able to carry one. Session-scoped keys (pending*,
 * toolGrants, skillRuns) are absent for the same reason — they are UI state,
 * not user data.
 */
export const IMPORT_ALLOWED_KEYS = [
  BACKUP_KEYS.base,
  BACKUP_KEYS.dsList,
  BACKUP_KEYS.actionList,
  BACKUP_KEYS.chatTpaList,
  BACKUP_KEYS.insightList,
  BACKUP_KEYS.scenarioLearn,
  BACKUP_KEYS.urls,
  BACKUP_KEYS.skillList,
  BACKUP_KEYS.mcpServers,
  BACKUP_KEYS.chatBookmarks,
  BACKUP_KEYS.toolMaxIterations
];

/** 恢复前自动保存的本地快照键；不参与备份/恢复本身。 */
export const BACKUP_SNAPSHOT_KEY = 'backupBeforeRestore';

/** Lists whose entries may bind a local API configuration. */
export const BOUND_ARTIFACT_KEYS = [BACKUP_KEYS.actionList, BACKUP_KEYS.chatTpaList];

/**
 * Remove local-only bindings from a recipe/scenario list and make sure every
 * entry carries its model type (default `text`).
 *
 * A binding is an entry id from THIS device's `dsList`; the same id means
 * something else (or nothing) after a restore, so it must never travel with a
 * backup. The model type, on the other hand, is content: it tells the receiving
 * device which kind of API the item expects and is always exported.
 *
 * Input is never mutated.
 * @param {*} value - Stored actionList / chatTpaList
 * @returns {*} Sanitised list (non-arrays are returned unchanged)
 */
export function sanitizeArtifactList(value) {
  if (!Array.isArray(value)) return value;
  return value.map((item) => {
    if (!item || typeof item !== 'object') return item;
    const out = { ...item };
    delete out.dsService;
    // Character-level bindings are local too: a backup must never carry a
    // provider id that only exists on this device.
    if (Array.isArray(out.characters)) {
      out.characters = out.characters.map((character) => {
        if (!character || typeof character !== 'object') return character;
        const copy = { ...character };
        delete copy.dsService;
        return copy;
      });
    }
    out.modelType = normalizeArtifactModelType(out.modelType);
    return out;
  });
}

/**
 * Whether a backup key holds artifacts with local-only bindings.
 * @param {string} key - Storage key
 * @returns {boolean}
 */
function isBoundArtifactKey(key) {
  return BOUND_ARTIFACT_KEYS.includes(key);
}

/**
 * Collect the selected storage keys into a plain backup payload.
 *
 * Mirrors the original exportData() semantics exactly:
 * - `chatData` → all `chatHistory_*` entries + `chatBookmarks` (default []);
 * - `base`     → `base` + `dsList` + `toolMaxIterations`;
 * - otherwise  → the selected key, copied as-is.
 *
 * Recipe and scenario lists additionally have their local API bindings removed
 * (see sanitizeArtifactList), so a backup never carries a provider id that only
 * exists on this device.
 *
 * Keys that are missing in storage are still assigned (as undefined), which
 * JSON.stringify then omits — the same shape the previous implementation
 * produced.
 *
 * @param {Object} data - Full `browser.storage.local.get(null)` result
 * @param {string[]} selected - Checked export option values
 * @returns {Object} Backup payload
 */
export function collectBackupPayload(data, selected = []) {
  const source = data && typeof data === 'object' ? data : {};
  const out = {};

  for (const option of selected) {
    if (option === 'chatData') {
      for (const key of Object.keys(source)) {
        if (key.startsWith(CHAT_HISTORY_PREFIX)) {
          out[key] = source[key];
        }
      }
      out[BACKUP_KEYS.chatBookmarks] = source[BACKUP_KEYS.chatBookmarks] || [];
    } else if (option === BACKUP_KEYS.base) {
      out[BACKUP_KEYS.base] = source[BACKUP_KEYS.base];
      out[BACKUP_KEYS.dsList] = source[BACKUP_KEYS.dsList];
      out[BACKUP_KEYS.toolMaxIterations] = source[BACKUP_KEYS.toolMaxIterations];
    } else if (isBoundArtifactKey(option)) {
      out[option] = sanitizeArtifactList(source[option]);
    } else {
      out[option] = source[option];
    }
  }

  return out;
}

/**
 * Filter a parsed backup file down to the keys that may be imported.
 *
 * Unknown keys, credentials and session state are dropped. Recipe and scenario
 * lists are sanitised again so a hand-edited (or older) file cannot smuggle a
 * local-only API binding back in. Returns a new object; the input is never
 * mutated.
 *
 * @param {Object} jsonData - Parsed JSON from the chosen file
 * @returns {Object} Data safe to write into browser.storage.local
 */
export function normalizeImportPayload(jsonData) {
  const source = jsonData && typeof jsonData === 'object' ? jsonData : {};
  const out = {};

  for (const key of Object.keys(source)) {
    if (IMPORT_ALLOWED_KEYS.includes(key) || key.startsWith(CHAT_HISTORY_PREFIX)) {
      out[key] = isBoundArtifactKey(key) ? sanitizeArtifactList(source[key]) : source[key];
    }
  }

  return out;
}

/**
 * Describe a payload without exposing its contents: how many keys it holds,
 * whether it carries chat history, and how many sessions. Used by the account
 * backup UI to preview a decrypted envelope before restoring.
 *
 * @param {Object} payload - Backup payload
 * @returns {{keys: number, hasChatHistory: boolean, chatSessions: number}}
 */
export function backupSummary(payload) {
  const source = payload && typeof payload === 'object' ? payload : {};
  const keys = Object.keys(source);
  const chatSessions = keys.filter((key) => key.startsWith(CHAT_HISTORY_PREFIX)).length;
  return {
    keys: keys.length,
    hasChatHistory: chatSessions > 0,
    chatSessions
  };
}

/**
 * Human-readable counts for a backup payload. Used by the post-backup report
 * and the restore preview; contains no content, only counts.
 */
export function describeBackup(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const count = (v) => (Array.isArray(v) ? v.length : 0);
  const learn = p.scenarioLearn && typeof p.scenarioLearn === 'object' ? p.scenarioLearn : {};
  let learnScenarios = 0;
  let learnNotes = 0;
  for (const id of Object.keys(learn)) {
    learnScenarios++;
    if (Array.isArray(learn[id])) learnNotes += learn[id].length;
  }
  let chatScenarios = 0;
  let chatSessions = 0;
  let chatMessages = 0;
  for (const key of Object.keys(p)) {
    if (!key.startsWith(CHAT_HISTORY_PREFIX)) continue;
    chatScenarios++;
    const history = Array.isArray(p[key]?.history) ? p[key].history : [];
    chatSessions += history.length;
    for (const session of history) {
      chatMessages += Array.isArray(session?.records) ? session.records.length : 0;
    }
  }
  return {
    base: !!p.base,
    providers: count(p.dsList),
    skills: count(p.skillList),
    mcp: count(p.mcpServers),
    bookmarks: count(p.chatBookmarks),
    insights: count(p.insightList),
    learnScenarios,
    learnNotes,
    chatScenarios,
    chatSessions,
    chatMessages,
    urls: p.urls && typeof p.urls === 'object' ? Object.keys(p.urls).length : 0,
    actions: count(p.actionList),
    scenarios: count(p.chatTpaList)
  };
}

/**
 * Decide what a restore will replace:
 *   - categories present in the backup are replaced wholesale;
 *   - categories absent from the backup are left untouched;
 *   - chat history is replaced only when the backup contains `chatHistory_*`.
 *
 * @param {Object} local - Current storage.local snapshot
 * @param {Object} payload - Decrypted backup payload
 * @returns {{fixedKeys: string[], clearChat: boolean, localChatKeys: string[], write: Object}}
 */
export function planRestore(local, payload) {
  const backup = payload && typeof payload === 'object' ? payload : {};
  const fixedKeys = new Set();
  let clearChat = false;
  for (const key of Object.keys(backup)) {
    if (key.startsWith(CHAT_HISTORY_PREFIX)) {
      clearChat = true;
      continue;
    }
    if (IMPORT_ALLOWED_KEYS.includes(key)) fixedKeys.add(key);
  }
  // `base` 的附带 key 与导出时保持一致。
  if (fixedKeys.has(BACKUP_KEYS.base)) {
    fixedKeys.add(BACKUP_KEYS.dsList);
    fixedKeys.add(BACKUP_KEYS.toolMaxIterations);
  }
  const localChatKeys = Object.keys(local || {}).filter((key) => key.startsWith(CHAT_HISTORY_PREFIX));
  return {
    fixedKeys: [...fixedKeys],
    clearChat,
    localChatKeys,
    write: normalizeImportPayload(backup)
  };
}
