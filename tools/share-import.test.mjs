// Pure-function tests for the website → extension import bridge.
// Run: node tools/share-import.test.mjs
import assert from 'node:assert/strict';
import {
  isAllowedOrigin,
  normalizeShareItem,
  isOversized,
  MAX_SHARE_BYTES
} from '../js/share-import.mjs';

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
    console.log(`ok ${passed} - ${name}`);
  } catch (err) {
    console.error(`FAIL - ${name}`);
    throw err;
  }
}

function item(overrides = {}) {
  return {
    format: 'cllama.item',
    formatVersion: 1,
    kind: 'scenario',
    slug: 'research-assistant',
    locale: 'en',
    version: '1.0.0',
    title: 'Research assistant',
    summary: 'A cautious research preset.',
    payload: {
      name: 'ResearchAssistant',
      prompt: 'You are a careful research assistant. Cite every claim.',
      sample: 'Summarize the pricing changes.'
    },
    ...overrides
  };
}

check('allows the production site and local development hosts', () => {
  assert.equal(isAllowedOrigin('https://fxdq.net/zh_CN/scenario/x/'), true);
  assert.equal(isAllowedOrigin('https://www.fxdq.net/en/scenario/'), true);
  assert.equal(isAllowedOrigin('http://localhost:8080/zh_CN/'), true);
  assert.equal(isAllowedOrigin('http://127.0.0.1:8080/'), true);
});

check('rejects other origins and non-http protocols', () => {
  assert.equal(isAllowedOrigin('https://evil.example/'), false);
  assert.equal(isAllowedOrigin('javascript:alert(1)'), false);
  assert.equal(isAllowedOrigin(''), false);
});

check('normalizes a valid scenario', () => {
  const res = normalizeShareItem(item());
  assert.equal(res.ok, true);
  assert.equal(res.item.kind, 'scenario');
  assert.equal(res.item.name, 'ResearchAssistant');
  assert.equal(res.item.sample, 'Summarize the pricing changes.');
  assert.equal(res.item.locale, 'en');
  assert.equal(res.item.replyMode, 'single');
  assert.deepEqual(res.item.characters, []);
});

check('scenario characters and replyMode survive normalization without local bindings', () => {
  const res = normalizeShareItem(item({
    payload: {
      name: 'Panel',
      prompt: 'Shared rules',
      replyMode: 'roundtable',
      characters: [
        { id: 'c1', name: 'Alice', prompt: 'A', dsService: 'local-only' },
        { id: 'c2', name: 'Bob', prompt: 'B' }
      ]
    }
  }));
  assert.equal(res.ok, true);
  assert.equal(res.item.replyMode, 'roundtable');
  assert.equal(res.item.characters.length, 2);
  assert.equal(res.item.characters[0].name, 'Alice');
  assert.equal('dsService' in res.item.characters[0], false);
  assert.equal(res.item.roundtableMaxSpeakers, 3);
});

check('scenario roundtable speaker cap survives import and rejects junk', () => {
  const ok = normalizeShareItem(item({
    payload: {
      name: 'Panel', prompt: 'Shared rules', replyMode: 'roundtable', roundtableMaxSpeakers: 5,
      characters: [{ id: 'c1', name: 'Alice', prompt: 'A' }]
    }
  }));
  assert.equal(ok.ok, true);
  assert.equal(ok.item.roundtableMaxSpeakers, 5);

  const bad = normalizeShareItem(item({
    payload: {
      name: 'Panel', prompt: 'Shared rules', replyMode: 'roundtable', roundtableMaxSpeakers: 99,
      characters: [{ id: 'c1', name: 'Alice', prompt: 'A' }]
    }
  }));
  assert.equal(bad.ok, true);
  assert.equal(bad.item.roundtableMaxSpeakers, 3);
});

check('a scenario with characters but no explicit mode defaults to compare', () => {
  const res = normalizeShareItem(item({
    payload: {
      name: 'Panel',
      prompt: 'Shared rules',
      characters: [{ id: 'c1', name: 'Alice', prompt: 'A' }]
    }
  }));
  assert.equal(res.ok, true);
  assert.equal(res.item.replyMode, 'compare');
});

check('normalizes a recipe', () => {
  const res = normalizeShareItem(item({
    kind: 'recipe',
    payload: { name: 'Digest', prompt: 'Summarize this page.' }
  }));
  assert.equal(res.ok, true);
  assert.equal(res.item.kind, 'recipe');
  assert.equal(res.item.prompt, 'Summarize this page.');
  assert.equal(res.item.modelType, 'default');
});

check('carries a valid artifact model type and falls back to text', () => {
  const image = normalizeShareItem(item({
    kind: 'scenario',
    payload: {
      name: 'ImageMaker',
      prompt: 'Draw a poster.',
      modelType: 'image'
    }
  }));
  assert.equal(image.ok, true);
  assert.equal(image.item.modelType, 'image');

  const bogus = normalizeShareItem(item({
    kind: 'recipe',
    payload: { name: 'Digest', prompt: 'Summarize.', modelType: 'not-a-kind' }
  }));
  assert.equal(bogus.ok, true);
  assert.equal(bogus.item.modelType, 'text');
});

check('normalizes a skill and keeps tools', () => {
  const res = normalizeShareItem(item({
    kind: 'skill',
    payload: {
      name: 'WebpageQA',
      description: 'Answer from the page.',
      prompt: 'Use the page and cite it.',
      tools: [{ name: 'get_page_content', hint: 'Read the page' }, 'ask_user_choice'],
      usePage: true
    }
  }));
  assert.equal(res.ok, true);
  assert.equal(res.item.description, 'Answer from the page.');
  assert.equal(res.item.tools.length, 2);
  assert.equal(res.item.usePage, true);
});

check('normalizes MCP without importing tools', () => {
  const res = normalizeShareItem(item({
    kind: 'mcp',
    payload: {
      name: 'fetch',
      url: 'https://example.com/mcp',
      headers: { Accept: 'application/json' },
      tools: [{ name: 'should_not_be_imported' }],
      autoSkill: true
    }
  }));
  assert.equal(res.ok, true);
  assert.equal(res.item.kind, 'mcp');
  assert.equal(res.item.url, 'https://example.com/mcp');
  assert.equal(res.item.tools, undefined);
  assert.equal(res.item.autoSkill, true);
});

check('rejects MCP without a valid URL', () => {
  const res = normalizeShareItem(item({
    kind: 'mcp',
    payload: { name: 'bad', url: 'javascript:alert(1)' }
  }));
  assert.equal(res.ok, false);
  assert.equal(res.code, 'E_SCHEMA');
});

check('truncates the opening sample to 300 characters', () => {
  const raw = item();
  raw.payload.sample = 'x'.repeat(400);
  const res = normalizeShareItem(raw);
  assert.equal(res.ok, true);
  assert.equal([...res.item.sample].length, 300);
});

check('rejects unsupported kinds', () => {
  const res = normalizeShareItem(item({ kind: 'adapter' }));
  assert.equal(res.ok, false);
  assert.equal(res.code, 'E_KIND');
});

check('accepts format version 2 for scenarios and rejects unknown versions', () => {
  const v2 = normalizeShareItem(item({
    formatVersion: 2,
    payload: {
      name: 'Panel',
      prompt: 'Shared rules',
      characters: [{ id: 'c1', name: 'Alice', prompt: 'A' }]
    }
  }));
  assert.equal(v2.ok, true);
  assert.equal(v2.item.characters.length, 1);

  const wrongKind = normalizeShareItem(item({
    formatVersion: 2,
    kind: 'recipe',
    payload: { name: 'Digest', prompt: 'Summarize this page.' }
  }));
  assert.equal(wrongKind.ok, false);
  assert.equal(wrongKind.code, 'E_FORMAT');

  const unknown = normalizeShareItem(item({ formatVersion: 3 }));
  assert.equal(unknown.ok, false);
  assert.equal(unknown.code, 'E_FORMAT');
});

check('rejects missing name or prompt', () => {
  const noName = item();
  noName.payload.name = '';
  assert.equal(normalizeShareItem(noName).ok, false);

  const noPrompt = item();
  noPrompt.payload.prompt = '';
  assert.equal(normalizeShareItem(noPrompt).ok, false);
});

check('enforces plugin prompt length limits', () => {
  const longPrompt = item();
  longPrompt.payload.prompt = 'p'.repeat(20001);
  assert.equal(normalizeShareItem(longPrompt).ok, false);
});

check('allows 10 CJK/Japanese or 50 Latin name characters for every kind', () => {
  const kinds = {
    recipe: (name) => ({ name, prompt: 'Summarize this page.' }),
    scenario: (name) => ({ name, prompt: 'You are a researcher.' }),
    skill: (name) => ({ name, prompt: 'Use the page.', tools: ['get_page_content'] }),
    mcp: (name) => ({ name, url: 'https://example.com/mcp' })
  };
  for (const [kind, payload] of Object.entries(kinds)) {
    for (const [name, ok] of [
      ['a'.repeat(50), true],
      ['a'.repeat(51), false],
      ['摘'.repeat(10), true],
      ['摘'.repeat(11), false],
      ['AI' + '摘'.repeat(8), true],
      ['AI' + '摘'.repeat(9), false]
    ]) {
      const res = normalizeShareItem(item({ kind, payload: payload(name) }));
      assert.equal(res.ok, ok, `${kind} name=${JSON.stringify(name)}`);
    }
  }
});

check('size guard uses a 1 MB budget', () => {
  assert.equal(isOversized({ text: 'x'.repeat(100) }), false);
  assert.equal(isOversized({ text: 'x'.repeat(MAX_SHARE_BYTES + 1) }), true);
});

console.log(`\n${passed} checks passed`);
