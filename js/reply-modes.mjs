/**
 * Reply modes of a chat scenario.
 *
 * A scenario's mode is chosen when the scenario is created and is part of its
 * content: "single" is the legacy one-assistant chat, "compare" asks every
 * selected character independently, and "roundtable" lets a judge pick the next
 * speaker. The mode never changes at chat time; a second mode is a separate
 * scenario entry (a thin variant that inherits the main scenario's content).
 *
 * Zero dependencies on purpose: the Node self-checks import this module
 * directly (see tools/scenario-roles.test.mjs).
 */

/** Every mode, in the order the scenario picker groups them. */
export const REPLY_MODES = Object.freeze([
  { value: 'single', labelKey: 'replyModeSingle', suffixKey: 'replyModeSingleSuffix', order: 0 },
  { value: 'compare', labelKey: 'replyModeCompare', suffixKey: 'replyModeCompareSuffix', order: 1 },
  { value: 'roundtable', labelKey: 'replyModeRoundtable', suffixKey: 'replyModeRoundtableSuffix', order: 2 }
]);

/** All valid mode values. */
export const REPLY_MODE_VALUES = Object.freeze(REPLY_MODES.map((mode) => mode.value));

/** Used when a stored value is missing or unknown. */
export const DEFAULT_REPLY_MODE = 'single';

/**
 * Metadata of one mode.
 * @param {string} value - Mode value
 * @returns {Object|null} Registry entry
 */
export function replyModeMeta(value) {
  return REPLY_MODES.find((mode) => mode.value === value) || null;
}

/**
 * Normalize a stored mode.
 *
 * A scenario with characters cannot run as "single" (there would be no way to
 * choose a speaker), and a scenario without characters cannot run as a
 * multi-character mode. The caller passes `hasCharacters` so both directions are
 * folded into a value that can actually run.
 *
 * @param {*} value - Raw stored value
 * @param {Object} [options] - { hasCharacters: boolean }
 * @returns {string} A valid mode value
 */
export function normalizeReplyMode(value, { hasCharacters = false } = {}) {
  const mode = REPLY_MODE_VALUES.includes(value) ? value : DEFAULT_REPLY_MODE;
  if (hasCharacters) return mode === 'single' ? 'compare' : mode;
  return mode === 'single' ? mode : 'single';
}

/**
 * Localized label of a mode.
 * @param {string} value - Mode value
 * @param {Function} translate - browser.i18n.getMessage-like function
 * @returns {string} Label
 */
export function replyModeLabel(value, translate) {
  const meta = replyModeMeta(value) || replyModeMeta(DEFAULT_REPLY_MODE);
  const fallback = { single: 'Single', compare: 'Compare', roundtable: 'Roundtable' }[meta.value];
  return (typeof translate === 'function' && translate(meta.labelKey)) || fallback;
}

/**
 * Localized suffix used when a variant scenario's display name is built.
 * @param {string} value - Mode value
 * @param {Function} translate - browser.i18n.getMessage-like function
 * @returns {string} Suffix (without the separator)
 */
export function replyModeSuffix(value, translate) {
  const meta = replyModeMeta(value);
  if (!meta) return '';
  const fallback = { single: 'Single', compare: 'Compare', roundtable: 'Roundtable' }[meta.value];
  return (typeof translate === 'function' && translate(meta.suffixKey)) || fallback;
}

/**
 * Sort key of a mode (the picker uses it to keep compare before roundtable).
 * @param {string} value - Mode value
 * @returns {number} Order
 */
export function replyModeOrder(value) {
  return (replyModeMeta(value) || replyModeMeta(DEFAULT_REPLY_MODE)).order;
}

/** Raw stored mode (no character-count folding), for predicates. */
function rawMode(value) {
  return REPLY_MODE_VALUES.includes(value) ? value : DEFAULT_REPLY_MODE;
}

/** Whether the mode runs one assistant only. */
export function isSingleMode(value) {
  return rawMode(value) === 'single';
}

/** Whether the mode answers with independent characters. */
export function isCompareMode(value) {
  return rawMode(value) === 'compare';
}

/** Whether the mode lets a judge pick the next speaker. */
export function isRoundtableMode(value) {
  return rawMode(value) === 'roundtable';
}
