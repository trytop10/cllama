// Backup payload helper checks. Run: node tools/backup.test.mjs
//
// These lock down the contract between the local export/import tabs and the
// account (cloud) backup: same key names, same expansion rules, and a hard
// guarantee that credentials / session state can never enter a backup.
import assert from 'node:assert/strict';

const {
  CHAT_HISTORY_PREFIX,
  BACKUP_KEYS,
  BACKUP_SNAPSHOT_KEY,
  IMPORT_ALLOWED_KEYS,
  collectBackupPayload,
  normalizeImportPayload,
  sanitizeArtifactList,
  BOUND_ARTIFACT_KEYS,
  backupSummary,
  describeBackup,
  planRestore
} = await import('../js/backup.mjs');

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

check('storage key names match DB_KEY literals', () => {
  assert.equal(BACKUP_KEYS.base, 'base');
  assert.equal(BACKUP_KEYS.dsList, 'dsList');
  assert.equal(BACKUP_KEYS.chatBookmarks, 'chatBookmarks');
  assert.equal(BACKUP_KEYS.toolMaxIterations, 'toolMaxIterations');
  assert.equal(CHAT_HISTORY_PREFIX, 'chatHistory_');
});

check('chatData expands to chat history plus bookmarks', () => {
  const data = {
    chatHistory_a: { messages: [1] },
    chatHistory_b: { messages: [2] },
    other: 1,
    chatBookmarks: [{ id: 'x' }]
  };
  const out = collectBackupPayload(data, ['chatData']);
  assert.deepEqual(Object.keys(out).sort(), ['chatBookmarks', 'chatHistory_a', 'chatHistory_b']);
  assert.deepEqual(out.chatBookmarks, [{ id: 'x' }]);
});

check('chatData defaults bookmarks to an empty array', () => {
  const out = collectBackupPayload({ chatHistory_a: {} }, ['chatData']);
  assert.deepEqual(out.chatBookmarks, []);
});

check('base pulls dsList, the judge binding and toolMaxIterations', () => {
  const data = {
    base: { service: 'openai', judgeService: 'judge-1' },
    dsList: [{ id: 'a' }, { id: 'judge-1', modelType: 'decision' }],
    toolMaxIterations: 6
  };
  const out = collectBackupPayload(data, ['base']);
  assert.deepEqual(out, {
    base: { service: 'openai', judgeService: 'judge-1' },
    dsList: [{ id: 'a' }, { id: 'judge-1', modelType: 'decision' }],
    toolMaxIterations: 6
  });
  assert.equal(normalizeImportPayload(out).base.judgeService, 'judge-1');
});

check('other options copy their key directly', () => {
  const data = { skillList: [{ name: 's' }], mcpServers: [], urls: { a: 'b' } };
  const out = collectBackupPayload(data, ['skillList', 'mcpServers', 'urls']);
  assert.deepEqual(out, {
    skillList: [{ name: 's' }],
    mcpServers: [],
    urls: { a: 'b' }
  });
});

check('an empty selection produces an empty payload', () => {
  assert.deepEqual(collectBackupPayload({ base: {} }, []), {});
});

check('recipes and scenarios drop local API bindings but keep modelType', () => {
  assert.deepEqual(BOUND_ARTIFACT_KEYS.sort(), ['actionList', 'chatTpaList']);
  const data = {
    actionList: [
      { id: 1, name: 'r', prompt: 'p', modelType: 'image', dsService: 'api-local-1' }
    ],
    chatTpaList: [
      {
        id: 2,
        name: 's',
        prompt: 'p',
        dsService: 'api-local-2',
        characters: [{ id: 'c1', name: 'A', prompt: 'x', dsService: 'api-character' }]
      }
    ]
  };
  const out = collectBackupPayload(data, ['actionList', 'chatTpaList']);
  assert.deepEqual(out.actionList, [
    { id: 1, name: 'r', prompt: 'p', modelType: 'image' }
  ]);
  // A missing model type follows the default provider and is exported as such.
  assert.deepEqual(out.chatTpaList, [
    {
      id: 2,
      name: 's',
      prompt: 'p',
      modelType: 'default',
      characters: [{ id: 'c1', name: 'A', prompt: 'x' }]
    }
  ]);
  // The stored data is not mutated.
  assert.equal(data.actionList[0].dsService, 'api-local-1');
  assert.equal(data.chatTpaList[0].dsService, 'api-local-2');
});

check('import strips a binding even from a hand-edited file', () => {
  const out = normalizeImportPayload({
    actionList: [{ id: 1, modelType: 'chat', dsService: 'api-stale' }],
    chatTpaList: [{ id: 2, modelType: 'nope', dsService: 'api-stale' }],
    insightList: []
  });
  assert.deepEqual(out.actionList, [{ id: 1, modelType: 'text' }]);
  assert.deepEqual(out.chatTpaList, [{ id: 2, modelType: 'text' }]);
  // Unsupported artifact kinds collapse to the default-provider sentinel.
  const unsupported = normalizeImportPayload({ actionList: [{ id: 3, modelType: 'decision' }] });
  assert.deepEqual(unsupported.actionList, [{ id: 3, modelType: 'default' }]);
});

check('sanitizeArtifactList tolerates non-list values', () => {
  assert.equal(sanitizeArtifactList(undefined), undefined);
  assert.equal(sanitizeArtifactList('nope'), 'nope');
  assert.deepEqual(sanitizeArtifactList([null, 'x']), [null, 'x']);
});

check('import keeps only allow-listed keys and chat history', () => {
  const json = {
    base: { a: 1 },
    dsList: [{ id: 'x' }],
    chatHistory_1: { messages: [] },
    chatBookmarks: [{ id: 'b' }],
    toolMaxIterations: 4,
    siteShareToken: 'clm_secret',
    pendingInsight: {},
    toolGrants: ['x'],
    skillRuns: [],
    unknownKey: true
  };
  const out = normalizeImportPayload(json);
  assert.deepEqual(Object.keys(out).sort(), [
    'base', 'chatBookmarks', 'chatHistory_1', 'dsList', 'toolMaxIterations'
  ]);
  assert.equal(out.siteShareToken, undefined);
});

check('import never accepts a share token, even from a tampered file', () => {
  const out = normalizeImportPayload({ siteShareToken: 'clm_abc' });
  assert.deepEqual(out, {});
});

check('import tolerates non-object input', () => {
  assert.deepEqual(normalizeImportPayload(null), {});
  assert.deepEqual(normalizeImportPayload('nope'), {});
  assert.deepEqual(normalizeImportPayload([]), {});
});

check('export then import round-trips the selected keys', () => {
  const data = {
    base: { service: 'openai' },
    dsList: [{ id: 'a' }],
    toolMaxIterations: 6,
    skillList: [{ name: 's' }],
    chatHistory_z: { messages: [] },
    chatBookmarks: [],
    siteShareToken: 'clm_secret'
  };
  const selected = ['base', 'skillList', 'chatData'];
  const file = JSON.parse(JSON.stringify(collectBackupPayload(data, selected)));
  const restored = normalizeImportPayload(file);
  assert.deepEqual(Object.keys(restored).sort(), [
    'base', 'chatBookmarks', 'chatHistory_z', 'dsList', 'skillList', 'toolMaxIterations'
  ]);
  assert.equal(restored.siteShareToken, undefined);
});

check('summary counts keys and chat sessions without leaking contents', () => {
  const summary = backupSummary({ base: {}, chatHistory_a: {}, chatHistory_b: {} });
  assert.deepEqual(summary, { keys: 3, hasChatHistory: true, chatSessions: 2 });
  assert.deepEqual(backupSummary({}), { keys: 0, hasChatHistory: false, chatSessions: 0 });
});

check('the import allow-list has no credential or session keys', () => {
  for (const forbidden of ['siteShareToken', 'pendingInsight', 'toolGrants', 'skillRuns']) {
    assert.equal(IMPORT_ALLOWED_KEYS.includes(forbidden), false, forbidden);
  }
});

check('scenarioLearn is part of a backup and survives import', () => {
  assert.equal(IMPORT_ALLOWED_KEYS.includes('scenarioLearn'), true);
  const out = collectBackupPayload({ scenarioLearn: { s1: [{ name: 'n' }] } }, ['scenarioLearn']);
  assert.deepEqual(out.scenarioLearn, { s1: [{ name: 'n' }] });
  const restored = normalizeImportPayload(out);
  assert.deepEqual(restored.scenarioLearn, { s1: [{ name: 'n' }] });
});

check('describeBackup counts every category', () => {
  const payload = {
    base: {},
    dsList: [{ id: 'a' }],
    skillList: [{}, {}],
    mcpServers: [{}],
    chatBookmarks: [{}, {}, {}],
    insightList: [{ msgId: '1' }],
    scenarioLearn: { s1: [{ name: 'a' }, { name: 'b' }], s2: [{ name: 'c' }] },
    urls: { 'a.com': 'x', 'b.com': 'y' },
    chatHistory_0: { history: [{ id: 1, records: [{ rtime: 1 }, { rtime: 2 }] }, { id: 2, records: [] }] },
    chatHistory_5: { history: [{ id: 1, records: [{ rtime: 3 }] }] }
  };
  assert.deepEqual(describeBackup(payload), {
    base: true,
    providers: 1,
    skills: 2,
    mcp: 1,
    bookmarks: 3,
    insights: 1,
    learnScenarios: 2,
    learnNotes: 3,
    chatScenarios: 2,
    chatSessions: 3,
    chatMessages: 3,
    urls: 2,
    actions: 0,
    scenarios: 0
  });
});

check('planRestore replaces only categories present in the backup', () => {
  const local = {
    skillList: [{ id: 'old' }],
    insightList: [],
    chatHistory_1: { history: [] },
    chatHistory_2: { history: [] },
    siteShareToken: 'clm_secret'
  };
  const payload = {
    base: {},
    dsList: [],
    skillList: [{ id: 'new' }],
    chatHistory_9: { history: [] }
  };
  const plan = planRestore(local, payload);
  assert.deepEqual(plan.fixedKeys.sort(), ['base', 'dsList', 'skillList', 'toolMaxIterations'].sort());
  assert.equal(plan.clearChat, true);
  assert.deepEqual(plan.localChatKeys.sort(), ['chatHistory_1', 'chatHistory_2']);
  assert.equal(plan.write.siteShareToken, undefined);
  assert.equal(plan.write.insightList, undefined);
});

check('planRestore leaves chat history alone when the backup has none', () => {
  const plan = planRestore({ chatHistory_1: {} }, { skillList: [] });
  assert.equal(plan.clearChat, false);
  assert.deepEqual(plan.fixedKeys, ['skillList']);
});

check('the snapshot key is never part of a backup', () => {
  assert.equal(BACKUP_SNAPSHOT_KEY, 'backupBeforeRestore');
  assert.equal(IMPORT_ALLOWED_KEYS.includes(BACKUP_SNAPSHOT_KEY), false);
});

console.log(`\n${passed} checks passed`);
