// js/name-limits.mjs — Shared display limits for user-facing artifact names.
//
// Recipe buttons, scenario titles, skill names and MCP server names all end up
// rendered in compact UI. CJK/Japanese/Korean names are about five times wider
// per code point than Latin letters, so they get a much smaller cap:
//   - names containing Han / Kana / Hangul / Bopomofo: 10 code points
//   - everything else (Latin, Cyrillic, accented Latin, …): 50 code points
// Keep this rule in sync with website/internal/content/name_limits.go.

export const NAME_MAX_CJK = 10;
export const NAME_MAX_LATIN = 50;

// Han (radicals, unified ideographs, compatibility), Kana, Hangul, Bopomofo
// and full-width Katakana. Mixed names (e.g. "AI摘要") use the CJK cap.
const WIDE_NAME_RE = /[\u2E80-\u2FFF\u3040-\u30FF\u31F0-\u31FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF\uFF66-\uFF9F]/;

/** Number of code points (a CJK character or emoji counts as one). */
export function countNameChars(value) {
  return [...String(value ?? '')].length;
}

/** True when the name contains characters from a wide (CJK/Kana/Hangul) script. */
export function hasWideNameChars(value) {
  return WIDE_NAME_RE.test(String(value ?? ''));
}

/** Maximum number of code points allowed for this name. */
export function nameMaxLength(value) {
  return hasWideNameChars(value) ? NAME_MAX_CJK : NAME_MAX_LATIN;
}

/** True when the name exceeds the cap for its script. */
export function nameTooLong(value) {
  return countNameChars(value) > nameMaxLength(value);
}
