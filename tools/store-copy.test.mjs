/**
 * Store copy self-check: `doc/store-listing/<locale>.txt` vs `_locales`.
 *
 *   node tools/store-copy.test.mjs
 *
 * The listing copy is what gets pasted into the Chrome Web Store / AMO
 * dashboards. The extension itself reads the same strings from
 * `_locales/<locale>/messages.json`, so the two copies must be identical or
 * the store page and the installed extension drift apart (and reviewers treat
 * a mismatching name as a problem).
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';

const charCount = (value) => [...value].length;
const locales = readdirSync('_locales').filter((name) => statSync(`_locales/${name}`).isDirectory()).sort();

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok - ${name}`);
}

/** Split one copy file into its three paste-ready sections. */
function sections(text, file) {
  const markers = [...text.matchAll(/^=== (NAME|SUMMARY|DESCRIPTION) ===$/gm)];
  assert.equal(markers.length, 3, `${file}: expected three === markers`);
  const out = {};
  for (let i = 0; i < markers.length; i += 1) {
    const start = markers[i].index + markers[i][0].length;
    const end = i + 1 < markers.length ? markers[i + 1].index : text.length;
    out[markers[i][1].toLowerCase()] = text.slice(start, end).trim();
  }
  return out;
}

check('every locale has a listing copy file', () => {
  for (const locale of locales) {
    assert.ok(existsSync(`doc/store-listing/${locale}.txt`), `doc/store-listing/${locale}.txt is missing`);
  }
});

check('the copy has the same name and summary as the extension', () => {
  for (const locale of locales) {
    const file = `doc/store-listing/${locale}.txt`;
    const messages = JSON.parse(readFileSync(`_locales/${locale}/messages.json`, 'utf8'));
    const copy = sections(readFileSync(file, 'utf8'), file);
    assert.equal(copy.name, messages.extensionName.message, `${file}: NAME drifted from extensionName`);
    assert.equal(copy.summary, messages.cllamaDescription.message, `${file}: SUMMARY drifted from cllamaDescription`);
  }
});

check('names and summaries stay inside the store limits', () => {
  for (const locale of locales) {
    const file = `doc/store-listing/${locale}.txt`;
    const copy = sections(readFileSync(file, 'utf8'), file);
    assert.ok(copy.name.startsWith('cllama'), `${file}: NAME must start with cllama`);
    assert.ok(charCount(copy.name) <= 45, `${file}: NAME is ${charCount(copy.name)} chars`);
    assert.ok(charCount(copy.summary) <= 132, `${file}: SUMMARY is ${charCount(copy.summary)} chars`);
  }
});

check('descriptions are paste-ready plain text', () => {
  for (const locale of locales) {
    const file = `doc/store-listing/${locale}.txt`;
    const copy = sections(readFileSync(file, 'utf8'), file);
    assert.ok(charCount(copy.description) >= 300, `${file}: DESCRIPTION looks truncated`);
    assert.ok(copy.description.length <= 16000, `${file}: DESCRIPTION exceeds the 16,000 character limit`);
    assert.ok(!/^#\s/m.test(copy.description), `${file}: DESCRIPTION still contains comment lines`);
    assert.ok(!copy.description.includes('=== '), `${file}: DESCRIPTION contains a section marker`);
  }
});

check('every copy file is for a shipped locale', () => {
  const files = readdirSync('doc/store-listing').filter((name) => name.endsWith('.txt'));
  for (const name of files) {
    assert.ok(locales.includes(name.replace(/\.txt$/, '')), `doc/store-listing/${name} has no matching _locales entry`);
  }
});

console.log(`\n${passed} checks passed (${locales.length} locales match _locales).`);
