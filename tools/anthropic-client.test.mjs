/**
 * Self-check for the Anthropic Messages API client.
 *
 *   node tools/anthropic-client.test.mjs
 *
 * Pure/Node-only: the streaming parser is exercised with a fake Response and
 * `fetch` is stubbed, so no browser or network is involved.
 */
import assert from 'node:assert/strict';
import {
  AnthropicClient,
  ANTHROPIC_VERSION,
  buildAnthropicMessagesEndpoint,
  buildAnthropicModelsEndpoint
} from '../js/client/anthropic-client.mjs';

let passed = 0;
async function check(name, fn) {
  await fn();
  passed++;
  console.log(`ok - ${name}`);
}

/**
 * Builds a fake Response whose body yields the given SSE text.
 * @param {string} text - SSE payload
 * @returns {Object} Minimal Response-like object
 */
function sseResponse(text) {
  const bytes = new TextEncoder().encode(text);
  let sent = false;
  return {
    body: {
      getReader() {
        return {
          async read() {
            if (!sent) {
              sent = true;
              return { done: false, value: bytes };
            }
            return { done: true, value: undefined };
          },
          async cancel() {}
        };
      }
    }
  };
}

await check('endpoint builders accept host, base, messages and chat URLs', () => {
  assert.equal(buildAnthropicMessagesEndpoint('https://api.anthropic.com'), 'https://api.anthropic.com/v1/messages');
  assert.equal(buildAnthropicMessagesEndpoint('https://api.anthropic.com/v1'), 'https://api.anthropic.com/v1/messages');
  assert.equal(buildAnthropicMessagesEndpoint('https://api.anthropic.com/v1/messages/'), 'https://api.anthropic.com/v1/messages');
  assert.equal(buildAnthropicMessagesEndpoint('https://proxy.example.com/anthropic/v1/chat/completions'),
    'https://proxy.example.com/anthropic/v1/messages');
  assert.equal(buildAnthropicMessagesEndpoint('https://proxy.example.com/anthropic'),
    'https://proxy.example.com/anthropic/messages');
  assert.equal(buildAnthropicMessagesEndpoint(''), '');

  assert.equal(buildAnthropicModelsEndpoint('https://api.anthropic.com/v1/messages'), 'https://api.anthropic.com/v1/models');
  assert.equal(buildAnthropicModelsEndpoint('https://api.anthropic.com'), 'https://api.anthropic.com/v1/models');
});

await check('the streaming parser collects thinking, text, tool use and usage', async () => {
  const sse = [
    'event: message_start',
    'data: {"type":"message_start","message":{"usage":{"input_tokens":12,"cache_read_input_tokens":3,"output_tokens":1}}}',
    '',
    'event: content_block_start',
    'data: {"type":"content_block_start","index":0,"content_block":{"type":"thinking","thinking":""}}',
    'event: content_block_delta',
    'data: {"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"let me think"}}',
    '',
    'event: content_block_start',
    'data: {"type":"content_block_start","index":1,"content_block":{"type":"text","text":""}}',
    'event: content_block_delta',
    'data: {"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"Hello "}}',
    'event: content_block_delta',
    'data: {"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"world"}}',
    '',
    'event: content_block_start',
    'data: {"type":"content_block_start","index":2,"content_block":{"type":"tool_use","id":"toolu_1","name":"current_time","input":{}}}',
    'event: content_block_delta',
    'data: {"type":"content_block_delta","index":2,"delta":{"type":"input_json_delta","partial_json":"{\\"zone\\":"}}',
    'event: content_block_delta',
    'data: {"type":"content_block_delta","index":2,"delta":{"type":"input_json_delta","partial_json":"\\"UTC\\"}"}}',
    'event: content_block_stop',
    'data: {"type":"content_block_stop","index":2}',
    '',
    'event: message_delta',
    'data: {"type":"message_delta","delta":{"stop_reason":"tool_use"},"usage":{"output_tokens":42}}',
    'event: message_stop',
    'data: {"type":"message_stop"}',
    ''
  ].join('\n');

  const client = new AnthropicClient({
    endpoint: 'https://api.anthropic.com/v1/messages',
    apiKey: 'test-key',
    defaultModel: 'claude-test'
  });

  let streamed = '';
  let completed = null;
  client.activeSessions.set('s1', new AbortController());
  await client._processStreamResponse(sseResponse(sse), 's1', {
    onStream: (chunk, full) => { streamed = full; },
    onComplete: (full, sessionId, toolCalls, usage) => {
      completed = { full, sessionId, toolCalls, usage };
    }
  });

  assert.equal(streamed, '<think>let me think</think>Hello world');
  assert.equal(completed.full, '<think>let me think</think>Hello world');
  assert.equal(completed.sessionId, 's1');
  assert.equal(completed.toolCalls.length, 1);
  assert.deepEqual(completed.toolCalls[0], {
    id: 'toolu_1',
    type: 'function',
    function: { name: 'current_time', arguments: '{"zone":"UTC"}' }
  });
  // input = input_tokens + cache_read (12 + 3), output = final message_delta
  assert.deepEqual(completed.usage, { input: 15, output: 42, total: 57, cached: 3, estimated: false });
  // The session is released once the stream finishes.
  assert.equal(client.activeSessions.has('s1'), false);
});

await check('a stream error event rejects and reports through onError', async () => {
  const sse = [
    'event: error',
    'data: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}',
    ''
  ].join('\n');

  const client = new AnthropicClient({
    endpoint: 'https://api.anthropic.com/v1/messages',
    apiKey: 'test-key',
    defaultModel: 'claude-test'
  });

  let reported = null;
  client.activeSessions.set('s2', new AbortController());
  await assert.rejects(
    client._processStreamResponse(sseResponse(sse), 's2', {
      onError: (error) => { reported = error; }
    }),
    /Overloaded/
  );
  assert.ok(reported instanceof Error);
  assert.equal(client.activeSessions.has('s2'), false);
});


await check('sendRequest builds an Anthropic Messages request (no chat/completions)', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return new Response('', { status: 200 });
  };

  try {
    const client = new AnthropicClient({
      endpoint: 'https://api.anthropic.com',
      apiKey: 'test-key',
      defaultModel: 'claude-test'
    });

    await client.sendRequest([
      { role: 'system', content: 'System block' },
      { role: 'user', content: 'Hi' }
    ], {
      model: 'claude-3-5-sonnet-latest',
      options: { temperature: 0.2, num_predict: 100 },
      tools: [{
        type: 'function',
        function: { name: 'echo', description: 'Echo', parameters: { type: 'object', properties: {} } }
      }]
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.anthropic.com/v1/messages');
    assert.equal(calls[0].init.headers['x-api-key'], 'test-key');
    assert.equal(calls[0].init.headers['anthropic-version'], ANTHROPIC_VERSION);
    assert.equal(calls[0].init.headers['anthropic-dangerous-direct-browser-access'], 'true');

    const body = JSON.parse(calls[0].init.body);
    assert.equal(body.model, 'claude-3-5-sonnet-latest');
    assert.equal(body.system, 'System block');
    assert.equal(body.max_tokens, 100);
    assert.equal(body.temperature, 0.2);
    assert.equal(body.stream, true);
    assert.deepEqual(body.messages, [{ role: 'user', content: [{ type: 'text', text: 'Hi' }] }]);
    assert.deepEqual(body.tools, [{
      name: 'echo',
      description: 'Echo',
      input_schema: { type: 'object', properties: {} }
    }]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

await check('an HTTP error surfaces the provider message', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }),
    { status: 401, headers: { 'content-type': 'application/json' } }
  );

  try {
    const client = new AnthropicClient({
      endpoint: 'https://api.anthropic.com/v1/messages',
      apiKey: 'bad-key',
      defaultModel: 'claude-test'
    });
    const reported = [];
    await assert.rejects(
      client.sendRequest([{ role: 'user', content: 'Hi' }], { onError: (e) => reported.push(e) }),
      /invalid x-api-key/
    );
    assert.equal(reported.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

await check('abort and abortAllSessions close active sessions', () => {
  const client = new AnthropicClient({
    endpoint: 'https://api.anthropic.com/v1/messages',
    apiKey: 'test-key',
    defaultModel: 'claude-test'
  });
  client.activeSessions.set('a', new AbortController());
  client.activeSessions.set('b', new AbortController());
  assert.equal(client.abort('missing'), false);
  assert.equal(client.abort('a'), true);
  assert.equal(client.abortAllSessions(), 1);
  assert.equal(client.activeSessions.size, 0);
});

console.log(`\n${passed} checks passed.`);

