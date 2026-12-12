/**
 * Store listing self-check: extension names and short descriptions.
 *
 *   node tools/store-listing.test.mjs
 *
 * These fields are not covered by the page-level i18n test: the store reads
 * `manifest.name` / `manifest.description`, both of which are localized via
 * `__MSG_*__`. A missing `extensionName` in the default locale, an over-long
 * translated name, or an accidental third-party brand in the title would
 * otherwise only show up after a store review.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const charCount = (value) => [...value].length;
const locales = readdirSync('_locales').filter((name) => statSync(`_locales/${name}`).isDirectory());

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok - ${name}`);
}

check('manifests use the localized name and description placeholders', () => {
  for (const file of ['manifest.json', 'manifest.firefox.json', 'manifest.android.json']) {
    const manifest = readJson(file);
    assert.equal(manifest.name, '__MSG_extensionName__', `${file}: name is not localized`);
    assert.equal(manifest.description, '__MSG_cllamaDescription__', `${file}: description is not localized`);
    assert.equal(manifest.default_locale, 'en', `${file}: default_locale must be en`);
  }
});

check('every locale has a short description within the store limit', () => {
  for (const locale of locales) {
    const messages = readJson(`_locales/${locale}/messages.json`);
    const text = messages.cllamaDescription?.message;
    assert.ok(text, `${locale}: missing cllamaDescription`);
    assert.ok(charCount(text) <= 132, `${locale}: cllamaDescription is ${charCount(text)} chars`);
  }
});

check('every extension name is branded and within 45 characters', () => {
  const localized = locales;
  for (const locale of localized) {
    const messages = readJson(`_locales/${locale}/messages.json`);
    const name = messages.extensionName?.message;
    assert.ok(name, `${locale}: missing extensionName`);
    assert.ok(name.startsWith('cllama'), `${locale}: name must start with cllama`);
    assert.ok(charCount(name) <= 45, `${locale}: extensionName is ${charCount(name)} chars`);
    assert.ok(!name.includes('__MSG_'), `${locale}: unresolved placeholder`);
    assert.ok(!/Copilot|ChatGPT|Gemini|Ollama/i.test(name), `${locale}: third-party brand in name`);
  }
});

check('the English name is the canonical fallback', () => {
  const en = readJson('_locales/en/messages.json');
  assert.equal(en.extensionName?.message, 'cllama — AI Chat Sidebar & Page Summarizer');
});

console.log(`\n${passed} checks passed (${locales.length} locales).`);
