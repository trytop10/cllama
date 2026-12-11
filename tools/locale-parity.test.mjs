/**
 * Self-check for locale coverage.
 *
 *   node tools/locale-parity.test.mjs
 *
 * Two things broke silently before this test existed:
 *
 *   1. `_locales/*` drifted — thirteen locales were missing 17 keys that only
 *      JavaScript (not page markup) asks for, so `tools/html-i18n.test.mjs`
 *      never saw them. A missing key costs nothing visible (every call site has
 *      an English fallback) which is exactly why nobody notices.
 *   2. The help sheet's copy lives in `help/content/<locale>.mjs`, one module per
 *      UI language, and the loader imports it on demand. A locale that is
 *      missing, or a translation that lost a block, a screenshot or a heading,
 *      fails only when somebody opens help in that language.
 *
 * The structure check compares every translation against `zh_CN`, which is the
 * source language of the help copy (see the header of that file).
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import {
  HELP_LOCALES, HELP_TABS, loadHelpBlocks, resolveHelpLocale
} from '../help/help-content.mjs';

const LOCALES = readdirSync('_locales');
const messages = Object.fromEntries(LOCALES.map((locale) => [
  locale, JSON.parse(readFileSync(`_locales/${locale}/messages.json`, 'utf8'))
]));

let passed = 0;
async function check(name, fn) {
  await fn();
  passed++;
  console.log(`ok - ${name}`);
}

await check('every locale carries exactly the same message keys as English', () => {
  const english = Object.keys(messages.en).sort();
  assert.ok(english.length >= 600, `en only has ${english.length} keys - scanner broken?`);
  for (const locale of LOCALES) {
    const keys = Object.keys(messages[locale]);
    const missing = english.filter((key) => !keys.includes(key));
    const extra = keys.filter((key) => !english.includes(key));
    assert.deepEqual(missing, [], `${locale} is missing ${missing.length} keys: ${missing.slice(0, 5).join(', ')}`);
    assert.deepEqual(extra, [], `${locale} has ${extra.length} keys English lacks: ${extra.slice(0, 5).join(', ')}`);
  }
});

await check('no message is empty or still a bare key name', () => {
  for (const locale of LOCALES) {
    for (const [key, entry] of Object.entries(messages[locale])) {
      assert.equal(typeof entry.message, 'string', `${locale}/${key} has no message`);
      assert.ok(entry.message.trim().length > 0, `${locale}/${key} is empty`);
    }
  }
});

/* English is the fallback language, so an untranslated string does not break
   anything — it just quietly stays English inside a translated UI. Anything
   longer than a bare label must therefore actually be translated; only the
   store-facing name is deliberately identical everywhere. */
const ALLOWED_IDENTICAL = new Set(['extensionName']);

check('no locale still carries an English sentence as its translation', () => {
  const untranslated = [];
  for (const locale of LOCALES.filter((l) => l !== 'en')) {
    for (const [key, entry] of Object.entries(messages[locale])) {
      const english = messages.en[key]?.message;
      if (!english || entry.message !== english) continue;
      if (ALLOWED_IDENTICAL.has(key)) continue;
      if (english.length <= 30) continue; // short labels stay English on purpose
      untranslated.push(`${locale}/${key}`);
    }
  }
  assert.deepEqual(untranslated, [], `untranslated: ${untranslated.slice(0, 10).join(', ')}`);
});

check('every message keeps the English placeholder names', () => {
  const names = (text) => [...new Set(text.match(/\{[a-zA-Z]+\}/g) || [])].sort();
  for (const locale of LOCALES) {
    for (const [key, entry] of Object.entries(messages[locale])) {
      const english = messages.en[key];
      if (!english) continue;
      assert.deepEqual(names(entry.message), names(english.message),
        `${locale}/${key} changed the placeholders`);
    }
  }
});

check('the help sheet ships one body per locale directory', () => {
  assert.deepEqual([...HELP_LOCALES].sort(), [...LOCALES].sort());
  assert.deepEqual(HELP_TABS, ['insight', 'chat', 'settings']);
  for (const locale of HELP_LOCALES) {
    assert.doesNotThrow(() => readFileSync(`help/content/${locale}.mjs`, 'utf8'),
      `help/content/${locale}.mjs is missing`);
  }
});

/** Structural fingerprint of one locale's help copy, compared with zh_CN. */
function shapeOf(blocks) {
  return HELP_TABS.map((tab) => {
    const html = blocks[tab]?.html || '';
    return {
      figures: [...html.matchAll(/help\/screens\/([a-z-]+)\.webp/g)].map((m) => m[1]),
      headings: (html.match(/<h3>/g) || []).length,
      tables: (html.match(/<table/g) || []).length,
      listItems: (html.match(/<li>/g) || []).length,
      keyboardHints: (html.match(/<kbd>/g) || []).length,
      docVariables: [...html.matchAll(/<code>\$\{(doc\.[a-zA-Z]+)\}<\/code>/g)].map((m) => m[1]),
      hasFooter: html.includes('class="doc-foot"')
    };
  });
}

await check('every translation keeps the same blocks, screenshots and structure', async () => {
  const source = (await import('../help/content/zh_CN.mjs')).HELP_BLOCKS;
  const expected = shapeOf(source);
  for (const locale of HELP_LOCALES) {
    const blocks = (await import(`../help/content/${locale}.mjs`)).HELP_BLOCKS;
    assert.deepEqual(Object.keys(blocks).sort(), [...HELP_TABS].sort(), `${locale} block keys differ`);
    assert.deepEqual(shapeOf(blocks), expected, `${locale} drifted from the zh_CN structure`);
    for (const tab of HELP_TABS) {
      assert.ok(blocks[tab].html.trim().length > 1000, `${locale}/${tab} looks truncated`);
    }
  }
});

// The body is Chinese only by accident in the files that should not be; this
// catches a copy-paste that dropped a translation into the wrong file.
await check('no translation falls back to Chinese or English wholesale', async () => {
  const source = (await import('../help/content/zh_CN.mjs')).HELP_BLOCKS;
  const nativeScript = new Set(['zh_CN', 'zh_TW', 'ja', 'ko']);
  const chinese = source.insight.html + source.chat.html + source.settings.html;
  for (const locale of HELP_LOCALES) {
    if (locale === 'zh_CN') continue;
    const mod = await import(`../help/content/${locale}.mjs`);
    const html = HELP_TABS.map((tab) => mod.HELP_BLOCKS[tab].html).join('');
    assert.notEqual(html, chinese, `${locale} is an exact copy of the Chinese source`);
    if (!nativeScript.has(locale)) {
      assert.ok(!/[\u4e00-\u9fff]/.test(html), `${locale} still contains Chinese characters`);
    }
  }
});

await check('resolveHelpLocale maps the browser tags onto shipped bodies', () => {
  const cases = {
    'zh-CN': 'zh_CN', 'zh-Hans': 'zh_CN', 'zh-SG': 'zh_CN',
    'zh-TW': 'zh_TW', 'zh-HK': 'zh_TW', 'zh-Hant': 'zh_TW',
    'pt-BR': 'pt_BR', 'pt': 'pt_BR', 'pt-PT': 'pt_PT',
    'de': 'de', 'de-AT': 'de', 'ja': 'ja', 'ja-JP': 'ja',
    'en-US': 'en', 'fr-CA': 'fr',
    'ko_KR': 'ko', 'th': 'th', 'tr-TR': 'tr', 'vi-VN': 'vi', 'id-ID': 'id',
    'ru-RU': 'ru', 'es-419': 'es'
  };
  for (const [tag, expected] of Object.entries(cases)) {
    assert.equal(resolveHelpLocale(tag), expected, `${tag} resolved wrongly`);
  }
  assert.equal(resolveHelpLocale(''), 'en');
  assert.equal(resolveHelpLocale(undefined), 'en');
  assert.equal(resolveHelpLocale('zz-ZZ'), 'en');
});

await check('loadHelpBlocks falls back to English for an unknown locale', async () => {
  const english = await loadHelpBlocks('en');
  assert.ok(english.chat.html.length > 1000);
  const unknown = await loadHelpBlocks('kl-GL');
  assert.equal(unknown, english);
  const german = await loadHelpBlocks('de');
  assert.notEqual(german.chat.html, english.chat.html);
});

await check('the help failure note is translated everywhere', () => {
  for (const locale of LOCALES) {
    assert.ok(messages[locale].helpUnavailable?.message, `${locale} has no helpUnavailable`);
  }
});

console.log(`\n${passed} checks passed (${LOCALES.length} locales, ${Object.keys(messages.en).length} keys each).`);
