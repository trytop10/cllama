/**
 * Self-check for the insight card helpers (and the two strings they surface).
 *
 *   node tools/insight-title.test.mjs
 *
 * `splitInsightTitle()` turns the stored `<recipe> : <page>` title back into a
 * two-level card header; `insightPreview()` builds the collapsed one-liner. Both
 * are pure so they run here — the sidebar, the hub and the node check share the
 * same code.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { splitInsightTitle, insightPreview, INSIGHT_PREVIEW_CHARS } from '../js/insight-title.mjs';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok - ${name}`);
}

check('splits a stored title into recipe and page', () => {
  assert.deepEqual(splitInsightTitle('摘要 : React 19 的新特性一览'), {
    recipe: '摘要',
    page: 'React 19 的新特性一览'
  });
});

check('only the first separator splits (page titles may contain it)', () => {
  assert.deepEqual(splitInsightTitle('摘要 : Foo : bar'), { recipe: '摘要', page: 'Foo : bar' });
});

check('a title without a separator is a plain page title', () => {
  assert.deepEqual(splitInsightTitle('Über den Wolken'), { recipe: '', page: 'Über den Wolken' });
});

check('a leading separator yields no recipe (no empty chip)', () => {
  // trimmed first, so nothing matches the separator anymore
  assert.deepEqual(splitInsightTitle(' : No recipe'), { recipe: '', page: ': No recipe' });
});

check('a trailing separator falls back to the whole string', () => {
  assert.deepEqual(splitInsightTitle('摘要 : '), { recipe: '', page: '摘要 :' });
});

check('empty, null and undefined are tolerated', () => {
  assert.deepEqual(splitInsightTitle(''), { recipe: '', page: '' });
  assert.deepEqual(splitInsightTitle(null), { recipe: '', page: '' });
  assert.deepEqual(splitInsightTitle(undefined), { recipe: '', page: '' });
  assert.deepEqual(splitInsightTitle('   '), { recipe: '', page: '' });
});

check('surrounding whitespace is trimmed on both parts', () => {
  assert.deepEqual(splitInsightTitle('  摘要  :  页面  '), { recipe: '摘要', page: '页面' });
});

check('preview collapses newlines and repeated whitespace', () => {
  assert.equal(insightPreview('第一行\n\n第二行\t 第三行'), '第一行 第二行 第三行');
  assert.equal(insightPreview('   '), '');
  assert.equal(insightPreview(null), '');
});

check('preview cuts at code points, keeping the ellipsis marker', () => {
  const text = '😀'.repeat(INSIGHT_PREVIEW_CHARS + 5);
  const cut = insightPreview(text);
  assert.equal(Array.from(cut).length, INSIGHT_PREVIEW_CHARS + 1); // + the …
  assert.ok(cut.endsWith('…'));
  // the cut string is still valid text (no lone surrogate)
  assert.equal(Array.from(cut).slice(0, -1).every((ch) => ch === '😀'), true);
});

check('preview keeps short text untouched and honours a custom budget', () => {
  assert.equal(insightPreview('short answer'), 'short answer');
  assert.equal(insightPreview('abcdefghij', 4), 'abcd…');
  // an unusable budget falls back to the default instead of cutting to nothing
  assert.equal(insightPreview('short answer', 0), 'short answer');
  assert.equal(insightPreview('short answer', NaN), 'short answer');
});

check('the new insight strings exist in every locale', () => {
  const keys = ['insightEmpty', 'insightOpenPage'];
  const locales = readdirSync(new URL('../_locales', import.meta.url));
  assert.ok(locales.length >= 15, `only ${locales.length} locales`);
  for (const locale of locales) {
    const messages = JSON.parse(readFileSync(new URL(`../_locales/${locale}/messages.json`, import.meta.url), 'utf8'));
    for (const key of keys) {
      assert.ok(messages[key]?.message, `${locale}: missing "${key}"`);
    }
  }
});

console.log(`\n${passed} checks passed.`);
