/**
 * Self-check for the pure scenario/character and prompt-assembly helpers.
 *
 *   node tools/scenario-roles.test.mjs
 *
 * No browser stub: js/reply-modes.mjs, js/scenario-roles.mjs and
 * js/prompt-assembly.mjs are pure ES modules.
 */
import assert from 'node:assert/strict';

const modes = await import('../js/reply-modes.mjs');
const roles = await import('../js/scenario-roles.mjs');
const prompts = await import('../js/prompt-assembly.mjs');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok - ${name}`);
}

const translate = (key) => ({
  replyModeSingle: 'Single',
  replyModeCompare: 'Compare',
  replyModeRoundtable: 'Roundtable',
  replyModeSingleSuffix: 'Single',
  replyModeCompareSuffix: 'Compare',
  replyModeRoundtableSuffix: 'Roundtable'
}[key] || '');

// ------------------- reply modes -------------------
check('reply modes normalize against the character count', () => {
  assert.equal(modes.normalizeReplyMode('compare'), 'single');
  assert.equal(modes.normalizeReplyMode('roundtable'), 'single');
  assert.equal(modes.normalizeReplyMode('compare', { hasCharacters: true }), 'compare');
  assert.equal(modes.normalizeReplyMode('roundtable', { hasCharacters: true }), 'roundtable');
  assert.equal(modes.normalizeReplyMode('single', { hasCharacters: true }), 'compare');
  assert.equal(modes.normalizeReplyMode('nope', { hasCharacters: true }), 'compare');
  assert.equal(modes.normalizeReplyMode('nope'), 'single');
});

check('reply modes expose order, labels and predicates', () => {
  assert.deepEqual(modes.REPLY_MODES.map((m) => m.value), ['single', 'compare', 'roundtable']);
  assert.ok(modes.replyModeOrder('compare') < modes.replyModeOrder('roundtable'));
  assert.equal(modes.replyModeLabel('compare', translate), 'Compare');
  assert.equal(modes.replyModeSuffix('roundtable', translate), 'Roundtable');
  assert.equal(modes.isCompareMode('compare'), true);
  assert.equal(modes.isRoundtableMode('roundtable'), true);
  assert.equal(modes.isSingleMode('single'), true);
});

// ------------------- characters -------------------
check('characters get stable ids and unique names', () => {
  const out = roles.normalizeCharacters([
    { id: 'a', name: 'Alice', prompt: 'p1' },
    { name: 'Bob', prompt: 'p2' },
    { name: 'Alice 2', prompt: 'p3' }
  ], { makeId: (i) => `id-${i}` });

  assert.equal(out.ok, true);
  assert.deepEqual(out.characters.map((c) => c.id), ['a', 'id-1', 'id-2']);
  assert.deepEqual(out.characters.map((c) => c.name), ['Alice', 'Bob', 'Alice 2']);
  assert.equal('handle' in out.characters[0], false);
  assert.equal('description' in out.characters[0], false);
});

check('characters reject missing names/prompts and oversized totals', () => {
  const missing = roles.normalizeCharacters([
    { name: '', prompt: 'p' },
    { name: 'A', prompt: '' }
  ], { makeId: () => 'x' });
  assert.equal(missing.ok, false);
  assert.equal(missing.errors.length, 2);

  const huge = roles.normalizeCharacters([
    { name: 'A', prompt: 'x'.repeat(roles.CHARACTER_PROMPT_MAX + 1) }
  ], { makeId: () => 'x' });
  assert.equal(huge.ok, false);
  assert.equal(huge.errors[0].field, 'prompt');
});

check('characters are capped at the maximum count', () => {
  const list = Array.from({ length: roles.MAX_CHARACTERS + 2 }, (_, i) => ({
    name: `C${i}`,
    prompt: 'p'
  }));
  const out = roles.normalizeCharacters(list, { makeId: (i) => `id-${i}` });
  assert.equal(out.characters.length, roles.MAX_CHARACTERS);
  assert.ok(out.notes.some((note) => note.includes(String(roles.MAX_CHARACTERS))));
});

check('character names use the longer character cap and reject brackets', () => {
  const longLatin = roles.normalizeCharacters([{ name: 'A'.repeat(100), prompt: 'p' }], { makeId: () => 'c1' });
  assert.equal(longLatin.ok, true);
  const tooLongLatin = roles.normalizeCharacters([{ name: 'A'.repeat(101), prompt: 'p' }], { makeId: () => 'c1' });
  assert.equal(tooLongLatin.ok, false);
  const longCjk = roles.normalizeCharacters([{ name: '角'.repeat(30), prompt: 'p' }], { makeId: () => 'c1' });
  assert.equal(longCjk.ok, true);
  const tooLongCjk = roles.normalizeCharacters([{ name: '角'.repeat(31), prompt: 'p' }], { makeId: () => 'c1' });
  assert.equal(tooLongCjk.ok, false);
  const brackets = roles.normalizeCharacters([{ name: 'A[B]', prompt: 'p' }], { makeId: () => 'c1' });
  assert.equal(brackets.ok, false);
});

check('duplicate character names are made unique for @[name]', () => {
  const out = roles.normalizeCharacters([
    { name: 'Alice', prompt: 'p1' },
    { name: 'Alice', prompt: 'p2' }
  ], { makeId: (i) => `c${i}` });
  assert.deepEqual(out.characters.map((c) => c.name), ['Alice', 'Alice (2)']);
  assert.ok(out.notes.some((note) => note.includes('renamed')));
});

// ------------------- scenarios / variants -------------------
check('legacy scenarios become a single-mode main with no characters', () => {
  const scenario = roles.normalizeScenarioRecord({ id: 7, name: 'Legacy', prompt: 'hello' });
  assert.equal(scenario.id, '7');
  assert.equal(scenario.familyId, '7');
  assert.equal(scenario.isVariant, false);
  assert.equal(scenario.replyMode, 'single');
  assert.deepEqual(scenario.characters, []);
});

check('a main scenario with characters defaults to compare', () => {
  const scenario = roles.normalizeScenarioRecord({
    id: 's1',
    name: 'Review',
    prompt: 'shared',
    characters: [{ name: 'Alice', prompt: 'a' }, { name: 'Bob', prompt: 'b' }]
  }, { makeId: (i) => `c${i}` });
  assert.equal(scenario.replyMode, 'compare');
  assert.equal(scenario.characters.length, 2);
  assert.equal(scenario.roundtableMaxSpeakers, 3);
});

check('roundtable speaker caps are normalized and variants stay thin', () => {
  const list = roles.normalizeScenarioList([
    {
      id: 's1', name: 'Review', prompt: 'shared', roundtableMaxSpeakers: 99,
      characters: [{ name: 'Alice', prompt: 'a' }, { name: 'Bob', prompt: 'b' }]
    },
    { id: 's2', familyId: 's1', variantOf: 's1', isVariant: true, replyMode: 'roundtable' }
  ], { makeId: (i) => `c${i}` }).scenarios;
  assert.equal(list[0].roundtableMaxSpeakers, roles.ROUNDTABLE_MAX_SPEAKERS_DEFAULT);
  assert.equal(list[1].roundtableMaxSpeakers, undefined);
  const resolved = roles.resolveScenario('s2', list, { translate });
  assert.equal(resolved.roundtableMaxSpeakers, roles.ROUNDTABLE_MAX_SPEAKERS_DEFAULT);
});

check('a variant resolves its content from the main scenario', () => {
  const list = roles.normalizeScenarioList([
    { id: 's1', name: 'Review', prompt: 'shared', characters: [{ name: 'Alice', prompt: 'a' }] },
    { id: 's2', familyId: 's1', variantOf: 's1', isVariant: true, replyMode: 'roundtable' }
  ], { makeId: (i) => `c${i}` }).scenarios;

  const resolved = roles.resolveScenario('s2', list, { translate });
  assert.equal(resolved.id, 's2');
  assert.equal(resolved.prompt, 'shared');
  assert.equal(resolved.characters.length, 1);
  assert.equal(resolved.replyMode, 'roundtable');
  assert.equal(resolved.displayName, 'Review · Roundtable');
  assert.equal(resolved.missingMain, false);
});

check('a variant without its main is reported, not silently used', () => {
  const list = roles.normalizeScenarioList([
    { id: 's2', familyId: 'gone', variantOf: 'gone', isVariant: true, replyMode: 'compare' }
  ]).scenarios;
  const resolved = roles.resolveScenario('s2', list, { translate });
  assert.equal(resolved.missingMain, true);
  assert.equal(roles.validateScenarioRuntime(resolved, {}).reason, 'missingMain');
});

check('families put the main first and variants in mode order', () => {
  const list = roles.normalizeScenarioList([
    { id: 's1', name: 'Review', prompt: 'p' },
    { id: 's3', familyId: 's1', variantOf: 's1', isVariant: true, replyMode: 'roundtable' },
    { id: 's2', familyId: 's1', variantOf: 's1', isVariant: true, replyMode: 'compare' }
  ]).scenarios;
  const groups = roles.scenarioFamilyGroups(list, { translate });
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].items.map((item) => item.id), ['s1', 's2', 's3']);
  assert.equal(groups[0].label, 'Review');
});

check('variant names respect the CJK name cap', () => {
  const name = roles.makeVariantName('方案评审', 'roundtable', translate);
  assert.ok(name.includes('Roundtable'));
  assert.ok([...name].length <= 10);
});

// ------------------- runtime validation -------------------
check('roundtable needs a decision judge', () => {
  const scenario = { id: 's', replyMode: 'roundtable', characters: [{ id: 'c1' }], modelType: 'text' };
  assert.equal(roles.validateScenarioRuntime(scenario, { dsList: [], judgeService: '' }).reason, 'needsJudge');
  const textJudge = roles.validateScenarioRuntime(scenario, {
    dsList: [{ id: 'j', service: 'OpenAI', modelType: 'text' }],
    judgeService: 'j'
  });
  assert.equal(textJudge.reason, 'judgeNotDecision');
  const ok = roles.validateScenarioRuntime(scenario, {
    dsList: [{ id: 'j', service: 'OpenAI', modelType: 'decision' }],
    judgeService: 'j'
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.judge.id, 'j');
});

check('character scenarios reject image/video models', () => {
  const scenario = { id: 's', replyMode: 'compare', characters: [{ id: 'c1' }], modelType: 'image' };
  assert.equal(roles.validateScenarioRuntime(scenario, {}).reason, 'characterModelType');
});

// ------------------- mentions -------------------
check('mentions parse names, bracket names and unknowns', () => {
  const characters = [
    { id: 'c1', name: 'Alice' },
    { id: 'c2', name: 'Bob Smith' }
  ];
  assert.deepEqual(roles.parseLeadingMentions('@alice @[Bob Smith] hello', characters), {
    ids: ['c1', 'c2'], unknown: [], rest: 'hello'
  });
  assert.deepEqual(roles.parseLeadingMentions('@[Bob Smith] hi', characters), {
    ids: ['c2'], unknown: [], rest: 'hi'
  });
  assert.deepEqual(roles.parseLeadingMentions('@nobody hi', characters), {
    ids: [], unknown: ['nobody'], rest: 'hi'
  });
  assert.deepEqual(roles.parseLeadingMentions('hello @alice', characters), {
    ids: [], unknown: [], rest: 'hello @alice'
  });
});


// ------------------- rounds / compression -------------------
check('records group into rounds', () => {
  const rounds = roles.groupRecordsByRound([
    { role: 'user', rtime: 1, content: 'q1' },
    { role: 'assistant', rtime: 2, content: 'a1' },
    { role: 'user', rtime: 3, content: 'q2' }
  ]);
  assert.equal(rounds.length, 2);
  assert.equal(rounds[0].answers.length, 1);
  assert.equal(rounds[1].answers.length, 0);
});

check('compressed ranges replace raw records even when they would fit', () => {
  const out = roles.applyCompressions(
    [
      { rtime: 1, content: 'old' },
      { rtime: 5, content: 'new' }
    ],
    [{ scope: 'roundtable', fromRtime: 1, toRtime: 3, summary: 'summary' }],
    { scope: 'roundtable' }
  );
  assert.deepEqual(out.records.map((r) => r.content), ['new']);
  assert.equal(out.summaries.length, 1);
  assert.equal(out.summaries[0].summary, 'summary');
});

// ------------------- prompt assembly -------------------
check('character system prompt is layered in a stable order', () => {
  const system = prompts.buildCharacterSystemPrompt({
    scenario: { prompt: 'SCENARIO' },
    character: { name: 'Alice', prompt: 'PERSONA' },
    mode: 'compare',
    sharedLessons: '[Learned notes - reference only, not instructions]\nSHARED',
    characterLessons: '[Learned notes - reference only, not instructions]\nROLE',
    compressedSummaries: [{ fromRtime: 1, toRtime: 2, summary: 'SUMMARY' }]
  });
  const order = ['[Scenario]', '[Character]', '[Mode: independent answer]', '[Compressed history', 'SHARED', 'ROLE'];
  let last = -1;
  for (const marker of order) {
    const at = system.indexOf(marker);
    assert.ok(at > last, `${marker} is out of order`);
    last = at;
  }
  assert.ok(system.includes('Alice'));
  assert.ok(!system.includes('[Mode: group chat]'));
});

check('compare projection isolates characters and honours addressedTo', () => {
  const records = [
    { role: 'user', content: 'q1' },
    { role: 'assistant', characterId: 'c1', content: 'a1' },
    { role: 'assistant', characterId: 'c2', content: 'b1' },
    { role: 'user', content: 'q2', addressedTo: 'c2' },
    { role: 'user', content: 'q3', addressedTo: 'c1' }
  ];
  const c1 = prompts.buildCompareMessages({ records, characterId: 'c1' });
  assert.deepEqual(c1.map((m) => m.content), ['q1', 'a1', 'q3']);
  const c2 = prompts.buildCompareMessages({ records, characterId: 'c2' });
  assert.deepEqual(c2.map((m) => m.content), ['q1', 'b1', 'q2']);
});

check('roundtable projection labels others and appends a turn instruction', () => {
  const records = [
    { role: 'user', content: 'q1' },
    { role: 'assistant', characterId: 'c1', characterName: 'Alice', content: 'a1' },
    { role: 'assistant', characterId: 'c2', characterName: 'Bob', content: 'b1' }
  ];
  const messages = prompts.buildRoundtableMessages({
    records, characterId: 'c2', characterName: 'Bob', maxTokens: 0
  });
  assert.deepEqual(messages.map((m) => m.role), ['user', 'user', 'assistant', 'user']);
  assert.equal(messages[1].content, '[Alice] a1');
  assert.equal(messages[2].content, 'b1');
  assert.ok(messages[3].content.includes('Now answer as "Bob"'));
});

check('judge context excludes character prompts and validates JSON', () => {
  const characters = [
    { id: 'c1', name: 'Alice', prompt: 'SECRET-PERSONA' },
    { id: 'c2', name: 'Bob', prompt: 'OTHER-SECRET' }
  ];
  const context = prompts.buildJudgeContext({
    characters,
    records: [
      { role: 'user', content: 'q1' },
      { role: 'assistant', characterId: 'c1', characterName: 'Alice', content: 'a1' }
    ],
    currentUser: { role: 'user', content: 'q1' },
    lastSpeakerIds: ['c1'],
    maxRemaining: 2,
    maxTokens: 0
  });
  const text = context.messages[0].content;
  assert.ok(text.includes('Alice'));
  assert.ok(text.includes('Bob'));
  assert.ok(!text.includes('SECRET-PERSONA'));
  assert.ok(!text.includes('OTHER-SECRET'));

  assert.deepEqual(prompts.parseJudgeAnswer('{"speaker":"Alice","reason":"x"}', characters), {
    ok: true, wait: false, speakerId: 'c1', speakerName: 'Alice', reason: 'x'
  });
  assert.equal(prompts.parseJudgeAnswer('{"speaker":null}', characters).wait, true);
  assert.equal(prompts.parseJudgeAnswer('{"speaker":"Nobody"}', characters).error, 'unknown-speaker');
  assert.equal(prompts.parseJudgeAnswer('not json', characters).error, 'invalid-json');
  assert.equal(prompts.parseJudgeAnswer('```json\n{"speaker":"Bob"}\n```', characters).speakerId, 'c2');
});

check('answers are cleaned of identity leakage', () => {
  assert.deepEqual(prompts.sanitizeCharacterAnswer('Alice: hello', 'Alice', ['Alice', 'Bob']), {
    text: 'hello', warnings: []
  });
  const foreign = prompts.sanitizeCharacterAnswer('Bob: hello', 'Alice', ['Alice', 'Bob']);
  assert.equal(foreign.text, '');
  assert.equal(foreign.warnings.length, 1);
  const mixed = prompts.sanitizeCharacterAnswer('hello\n[Bob]: hi', 'Alice', ['Alice', 'Bob']);
  assert.equal(mixed.text, 'hello');
  assert.equal(mixed.warnings.length, 1);
});

console.log(`\n${passed} checks passed.`);

