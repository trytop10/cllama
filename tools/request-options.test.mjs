/**
 * Self-check for the client option mapping helpers (js/request-options.mjs).
 *
 *   node tools/request-options.test.mjs
 *
 * Pure functions only: no browser or SDK stub needed.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const {
  ANTHROPIC_DEFAULT_MAX_TOKENS,
  anthropicSamplingOptions,
  normalizeSamplingOptions,
  openAISamplingOptions,
  toAnthropicMessages,
  toAnthropicTools,
  toGeminiGenerationConfig,
  toGeminiFunctionDeclarations
} = await import('../js/request-options.mjs');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok - ${name}`);
}

check('normalizeSamplingOptions reads the Ollama-shaped nested options', () => {
  assert.deepEqual(normalizeSamplingOptions({
    options: { temperature: 0.4, top_p: 0.8, top_k: 20, num_predict: 512, stop: ['\n'] }
  }), {
    temperature: 0.4,
    topP: 0.8,
    topK: 20,
    maxOutputTokens: 512,
    stopSequences: ['\n']
  });
});

check('normalizeSamplingOptions lets explicit top-level values win', () => {
  const out = normalizeSamplingOptions({
    temperature: 0.2,
    topP: 0.3,
    topK: 5,
    maxOutputTokens: 64,
    options: { temperature: 0.9, top_p: 0.9, top_k: 99, num_predict: 999 }
  });
  assert.equal(out.temperature, 0.2);
  assert.equal(out.topP, 0.3);
  assert.equal(out.topK, 5);
  assert.equal(out.maxOutputTokens, 64);
});

check('openAISamplingOptions falls back to the historical defaults', () => {
  assert.deepEqual(openAISamplingOptions(), { temperature: 1, top_p: 0.9 });
  assert.deepEqual(openAISamplingOptions({ options: { temperature: 0.3, top_p: 0.6 } }), {
    temperature: 0.3,
    top_p: 0.6
  });
});

check('toGeminiGenerationConfig maps names and removes undefined fields', () => {
  const config = toGeminiGenerationConfig({
    options: { temperature: 0.5, top_p: 0.7, top_k: 10, num_predict: 256, stop: ['END'] }
  });
  assert.deepEqual(config, {
    temperature: 0.5,
    topP: 0.7,
    topK: 10,
    maxOutputTokens: 256,
    stopSequences: ['END']
  });
  assert.equal('thinking' in toGeminiGenerationConfig({ options: { thinking: true } }), false);
  assert.deepEqual(toGeminiGenerationConfig(), {});
});

check('toGeminiFunctionDeclarations keeps the JSON Schema for parameters', () => {
  const schema = { type: 'object', properties: { x: { type: 'number' } }, required: ['x'] };
  const declarations = toGeminiFunctionDeclarations([
    { type: 'function', function: { name: ' add ', description: 'Adds', parameters: schema } },
    { type: 'function', function: { name: 'noop' } },
    { type: 'function', function: { description: 'missing name' } }
  ]);
  assert.equal(declarations.length, 2);
  assert.deepEqual(declarations[0], {
    name: 'add',
    description: 'Adds',
    parametersJsonSchema: schema
  });
  assert.deepEqual(declarations[1], {
    name: 'noop',
    description: '',
    parametersJsonSchema: { type: 'object', properties: {} }
  });
});

check('toGeminiFunctionDeclarations tolerates missing input', () => {
  assert.deepEqual(toGeminiFunctionDeclarations(), []);
  assert.deepEqual(toGeminiFunctionDeclarations(null), []);
  assert.deepEqual(toGeminiFunctionDeclarations([null]), []);
});

check('Gemini client wires systemInstruction and function declarations', () => {
  const client = readFileSync(new URL('../js/client/gemini-client.mjs', import.meta.url), 'utf8');
  assert.match(client, /config\.systemInstruction = options\.systemInstruction/);
  assert.match(client, /toGeminiFunctionDeclarations\(options\.tools\)/);
  assert.match(client, /config\.tools = \[\{ functionDeclarations \}\]/);
  const chat = readFileSync(new URL('../js/cllama.js', import.meta.url), 'utf8');
  assert.match(chat, /functionResponse/);
  assert.match(chat, /systemInstructionText/);
  assert.doesNotMatch(chat, /supportsTools === true && !isGoogle/);
});

// ------------------- Anthropic -------------------
check('anthropicSamplingOptions always sends max_tokens', () => {
  assert.deepEqual(anthropicSamplingOptions(), { max_tokens: ANTHROPIC_DEFAULT_MAX_TOKENS });
  const out = anthropicSamplingOptions({
    options: { temperature: 0.5, top_p: 0.7, top_k: 12, num_predict: 1024, stop: ['END'] }
  });
  assert.deepEqual(out, {
    max_tokens: 1024,
    temperature: 0.5,
    top_p: 0.7,
    top_k: 12,
    stop_sequences: ['END']
  });
  // Non-positive / nonsense budgets fall back to the default (never 0 or -1).
  assert.equal(anthropicSamplingOptions({ options: { num_predict: -1 } }).max_tokens, ANTHROPIC_DEFAULT_MAX_TOKENS);
  assert.equal(anthropicSamplingOptions({ options: { num_predict: 'many' } }).max_tokens, ANTHROPIC_DEFAULT_MAX_TOKENS);
  // Anthropic's ranges are 0..1, unlike the other providers' 0..2.
  assert.equal(anthropicSamplingOptions({ options: { temperature: 1.6, top_p: 1.2 } }).temperature, 1);
  assert.equal(anthropicSamplingOptions({ options: { temperature: 1.6, top_p: 1.2 } }).top_p, 1);
  assert.equal('temperature' in anthropicSamplingOptions({ options: { temperature: 'hot' } }), false);
});

check('toAnthropicTools maps parameters to input_schema', () => {
  const schema = { type: 'object', properties: { x: { type: 'number' } }, required: ['x'] };
  const tools = toAnthropicTools([
    { type: 'function', function: { name: ' add ', description: 'Adds', parameters: schema } },
    { type: 'function', function: { name: 'noop' } },
    { type: 'function', function: { description: 'missing name' } }
  ]);
  assert.equal(tools.length, 2);
  assert.deepEqual(tools[0], { name: 'add', description: 'Adds', input_schema: schema });
  assert.deepEqual(tools[1], {
    name: 'noop',
    description: '',
    input_schema: { type: 'object', properties: {} }
  });
  assert.deepEqual(toAnthropicTools(null), []);
});

check('toAnthropicMessages folds system turns and keeps alternation', () => {
  const { system, messages } = toAnthropicMessages([
    { role: 'system', content: 'Scenario prompt' },
    { role: 'user', content: 'hello' },
    { role: 'user', content: 'again' },
    { role: 'assistant', content: 'hi' }
  ], { system: 'Skill instructions' });

  assert.equal(system, 'Skill instructions\n\nScenario prompt');
  // Consecutive user turns are merged into one (the API requires alternation).
  assert.equal(messages.length, 2);
  assert.deepEqual(messages[0], {
    role: 'user',
    content: [{ type: 'text', text: 'hello' }, { type: 'text', text: 'again' }]
  });
  assert.deepEqual(messages[1], { role: 'assistant', content: [{ type: 'text', text: 'hi' }] });
});

check('toAnthropicMessages converts tool calls and results', () => {
  const { messages } = toAnthropicMessages([
    { role: 'user', content: 'what time is it?' },
    {
      role: 'assistant',
      content: '',
      tool_calls: [
        { id: 'call_1', type: 'function', function: { name: 'current_time', arguments: '{"zone":"UTC"}' } }
      ]
    },
    { role: 'tool', tool_name: 'current_time', tool_call_id: 'call_1', content: '12:00' },
    { role: 'tool', tool_name: 'other', tool_call_id: 'call_2', content: 'more' }
  ]);

  assert.equal(messages.length, 3);
  assert.deepEqual(messages[1], {
    role: 'assistant',
    content: [{ type: 'tool_use', id: 'call_1', name: 'current_time', input: { zone: 'UTC' } }]
  });
  // Both results live in ONE user turn: the API expects the results of a
  // tool-use turn together.
  assert.deepEqual(messages[2], {
    role: 'user',
    content: [
      { type: 'tool_result', tool_use_id: 'call_1', content: '12:00' },
      { type: 'tool_result', tool_use_id: 'call_2', content: 'more' }
    ]
  });
});

check('toAnthropicMessages converts images and tolerates bad input', () => {
  const { messages } = toAnthropicMessages([
    {
      role: 'user',
      content: [
        { type: 'text', text: 'look' },
        { type: 'image_url', image_url: { url: 'data:image/png;base64,AAAA' } },
        { type: 'image_url', image_url: { url: 'https://example.com/a.jpg' } },
        { type: 'image_url', image_url: { url: 'ftp://nope' } }
      ]
    }
  ]);

  assert.deepEqual(messages[0].content, [
    { type: 'text', text: 'look' },
    { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } },
    { type: 'image', source: { type: 'url', url: 'https://example.com/a.jpg' } }
  ]);

  // Unknown/empty messages are skipped rather than producing invalid blocks.
  assert.deepEqual(toAnthropicMessages(null), { system: '', messages: [] });
  assert.deepEqual(toAnthropicMessages([null, {}, { role: 'assistant', content: '   ' }]),
    { system: '', messages: [] });
  // A malformed tool-call argument string becomes an empty object.
  const broken = toAnthropicMessages([
    { role: 'user', content: 'x' },
    { role: 'assistant', content: '', tool_calls: [{ id: 'c', function: { name: 'f', arguments: '{bad' } }] }
  ]);
  assert.deepEqual(broken.messages[1].content[0].input, {});
});


console.log(`\n${passed} checks passed.`);
