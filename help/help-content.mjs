// Loader for the in-hub help sheet (see AGENTS.md §7.19).
//
// The copy lives in help/content/<locale>.mjs, one module per UI language, and
// is imported on demand the first time the sheet is opened — the hub pays
// nothing for it until then, and a reader never downloads the other 14.
//
// Layout per block: a short intro, screenshots from help/screens/*.webp (always
// captured in the English UI), and the "what happens when you click it" tables.
// Settings panes that serve a workflow (recipes, anchors, scenarios, skills,
// MCP, runs) are documented in the block they belong to; the settings block only
// covers what is left.
//
// Markup contract: plain HTML with `help-figure` / `help-table` / `help-note` /
// `code` / `kbd`. Styles live in hub.css, scoped under `.help-sheet__body`.
// `zh_CN` is the source language; every other file is a translation of it, so a
// change to the Chinese copy is a change to all fifteen.

export const HELP_TABS = ['insight', 'chat', 'settings'];

/** Help bodies that ship, in the same spelling as the _locales directories. */
export const HELP_LOCALES = [
  'en', 'zh_CN', 'zh_TW', 'de', 'es', 'fr', 'id', 'ja', 'ko',
  'pt_BR', 'pt_PT', 'ru', 'th', 'tr', 'vi'
];

/**
 * Map `browser.i18n.getUILanguage()` onto one of the shipped help bodies.
 *
 * Browsers report hyphenated tags ("zh-CN", "pt-BR", "en-US") while the folders
 * use underscores, and several tags share one translation: any Han-script tag
 * that is not explicitly traditional reads Simplified, `pt` without a region
 * goes to Brazilian Portuguese (the larger audience), everything else falls back
 * to its base language and finally to English.
 * @param {string} [uiLang] - UI language tag from the browser
 * @returns {string} One of HELP_LOCALES
 */
export function resolveHelpLocale(uiLang) {
  const raw = String(uiLang || '').trim().toLowerCase().replace(/_/g, '-');
  if (!raw) return 'en';

  const exact = {
    'zh-cn': 'zh_CN', 'zh-sg': 'zh_CN', 'zh-hans': 'zh_CN', 'zh-my': 'zh_CN',
    'zh-tw': 'zh_TW', 'zh-hk': 'zh_TW', 'zh-mo': 'zh_TW', 'zh-hant': 'zh_TW',
    'pt-br': 'pt_BR', 'pt-pt': 'pt_PT'
  };
  if (exact[raw]) return exact[raw];

  if (raw === 'zh' || raw.startsWith('zh-')) {
    return /hant|tw|hk|mo/.test(raw) ? 'zh_TW' : 'zh_CN';
  }
  if (raw === 'pt' || raw.startsWith('pt-')) return 'pt_BR';

  const base = raw.split('-')[0];
  return HELP_LOCALES.includes(base) ? base : 'en';
}

const cache = new Map();

/**
 * Load one locale's help blocks, falling back to English.
 * @param {string} locale - Entry from HELP_LOCALES (anything else falls back)
 * @returns {Promise<{insight: {html: string}, chat: {html: string}, settings: {html: string}}|null>}
 *   Blocks, or null when even the English copy cannot be loaded.
 */
export async function loadHelpBlocks(locale) {
  const wanted = HELP_LOCALES.includes(locale) ? locale : 'en';
  if (cache.has(wanted)) return cache.get(wanted);

  for (const candidate of wanted === 'en' ? ['en'] : [wanted, 'en']) {
    try {
      const mod = await import(`./content/${candidate}.mjs`);
      if (mod?.HELP_BLOCKS?.chat) {
        cache.set(wanted, mod.HELP_BLOCKS);
        return mod.HELP_BLOCKS;
      }
    } catch (err) {
      console.warn(`[help] could not load help/content/${candidate}.mjs:`, err);
    }
  }
  return null;
}
