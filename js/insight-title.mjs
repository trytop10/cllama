/**
 * Pure helpers for the insight result cards (no DOM, no browser API, so both
 * the page and the node self-check can use them).
 *
 * An insight record stores one string as its title — `<recipe> : <page title>`
 * (see insightify.js) — because that is what the sidebar showed for years.
 * Splitting it back apart gives the card a two-level header (which recipe ran,
 * on which page) without touching the stored shape or old records.
 */

/** Separator the insight flow uses between the recipe name and the page title. */
export const INSIGHT_TITLE_SEPARATOR = ' : ';

/**
 * Split a stored insight title into its recipe and page parts.
 * @param {string} title - Stored title (`<recipe> : <page>` or just a page)
 * @returns {{recipe: string, page: string}} Parts; `recipe` is '' when absent
 */
export function splitInsightTitle(title) {
  const raw = String(title ?? '').trim();
  if (!raw) return { recipe: '', page: '' };
  const at = raw.indexOf(INSIGHT_TITLE_SEPARATOR);
  // at === 0 means the title starts with the separator (no recipe name); a
  // trailing separator leaves no page title, so the whole string reads better.
  if (at <= 0 || at + INSIGHT_TITLE_SEPARATOR.length >= raw.length) {
    return { recipe: '', page: raw };
  }
  const recipe = raw.slice(0, at).trim();
  const page = raw.slice(at + INSIGHT_TITLE_SEPARATOR.length).trim();
  if (!recipe || !page) return { recipe: '', page: raw };
  return { recipe, page };
}

/** Characters kept for a collapsed card's preview line. */
export const INSIGHT_PREVIEW_CHARS = 240;

/**
 * Collapse an answer into a single-line preview: whitespace runs (including the
 * newlines between markdown blocks) become one space, then the text is cut at
 * `max` code points so an emoji or CJK character is never sliced in half.
 * @param {string} text - Plain text (usually `element.textContent`)
 * @param {number} [max] - Maximum code points to keep
 * @returns {string} Preview text
 */
export function insightPreview(text, max = INSIGHT_PREVIEW_CHARS) {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  const limit = Number.isFinite(max) && max > 0 ? Math.floor(max) : INSIGHT_PREVIEW_CHARS;
  const chars = Array.from(flat);
  return chars.length > limit ? `${chars.slice(0, limit).join('').trimEnd()}…` : flat;
}
