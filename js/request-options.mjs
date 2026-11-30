/**
 * Pure mapping helpers shared by the AI clients.
 *
 * `chat()` historically passes the sampling options in the Ollama shape, under
 * `options.options` (`temperature`, `top_p`, `top_k`, `num_predict`, `stop`).
 * Each backend names those fields differently, so the mapping lives here instead
 * of being duplicated (and silently forgotten) inside every client.
 */

/** Returns the first value that is actually defined. */
function firstDefined(...values) {
  return values.find((value) => value !== undefined && value !== null);
}

/**
 * Normalize the caller's options to the common sampling shape.
 * @param {Object} [options] - Options passed to a client's sendRequest()
 * @returns {{temperature: (number|undefined), topP: (number|undefined), topK: (number|undefined), maxOutputTokens: (number|undefined), stopSequences: (Array|undefined)}}
 */
export function normalizeSamplingOptions(options = {}) {
  const nested = options.options || {};
  return {
    temperature: firstDefined(options.temperature, nested.temperature),
    topP: firstDefined(options.topP, nested.top_p, nested.topP),
    topK: firstDefined(options.topK, nested.top_k, nested.topK),
    maxOutputTokens: firstDefined(options.maxOutputTokens, nested.num_predict, nested.maxTokens),
    stopSequences: firstDefined(options.stopSequences, nested.stop)
  };
}

/**
 * OpenAI-compatible request fields. Falls back to the historical defaults.
 * @param {Object} [options] - Options passed to sendRequest()
 * @returns {{temperature: number, top_p: number}}
 */
export function openAISamplingOptions(options = {}) {
  const sampling = normalizeSamplingOptions(options);
  return {
    temperature: sampling.temperature ?? 1,
    top_p: sampling.topP ?? 0.9
  };
}

/**
 * Gemini's GenerateContentConfig. Only known fields are forwarded: spreading the
 * Ollama-style options would send `num_ctx`, `think`, … to the Gemini API.
 * @param {Object} [options] - Options passed to sendRequest()
 * @returns {Object} Generation config (undefined fields removed)
 */
export function toGeminiGenerationConfig(options = {}) {
  const sampling = normalizeSamplingOptions(options);
  const config = {
    temperature: sampling.temperature,
    topP: sampling.topP,
    topK: sampling.topK,
    maxOutputTokens: sampling.maxOutputTokens,
    stopSequences: sampling.stopSequences
  };
  for (const key of Object.keys(config)) {
    if (config[key] === undefined) delete config[key];
  }
  return config;
}

/**
 * Default output budget for Anthropic. `max_tokens` is a required field of the
 * Messages API and 4096 is accepted by every current Claude model (newer models
 * allow much more, but sending a larger value would break older ones).
 */
export const ANTHROPIC_DEFAULT_MAX_TOKENS = 4096;

/**
 * Anthropic Messages API request fields. The caller's Ollama-shaped options are
 * mapped to the documented names; `max_tokens` is always present because the
 * API rejects requests without it.
 * @param {Object} [options] - Options passed to sendRequest()
 * @returns {Object} Request fields (max_tokens, temperature, top_p, top_k, stop_sequences)
 */
export function anthropicSamplingOptions(options = {}) {
  const sampling = normalizeSamplingOptions(options);
  const requested = Number(sampling.maxOutputTokens);
  const maxTokens = Number.isFinite(requested) && requested > 0
    ? Math.floor(requested)
    : ANTHROPIC_DEFAULT_MAX_TOKENS;

  const config = { max_tokens: maxTokens };
  if (sampling.temperature !== undefined) {
    // Anthropic accepts 0..1 (the other backends allow up to 2); clamping keeps
    // a value saved for another provider from turning into a 400.
    const temperature = Number(sampling.temperature);
    if (Number.isFinite(temperature)) {
      config.temperature = Math.max(0, Math.min(1, temperature));
    }
  }
  if (sampling.topP !== undefined) {
    const topP = Number(sampling.topP);
    if (Number.isFinite(topP)) config.top_p = Math.max(0, Math.min(1, topP));
  }
  if (sampling.topK !== undefined) config.top_k = sampling.topK;
  if (Array.isArray(sampling.stopSequences) && sampling.stopSequences.length) {
    config.stop_sequences = sampling.stopSequences;
  }
  return config;
}

/**
 * Convert the registry's OpenAI-style tool definitions to Gemini function
 * declarations. `parametersJsonSchema` lets the SDK accept the original JSON
 * Schema (including MCP input schemas) without narrowing it to Gemini's Schema
 * subset first.
 * @param {Array<Object>} [tools] - [{ type:'function', function:{ name, description, parameters } }]
 * @returns {Array<Object>} Gemini function declarations
 */
export function toGeminiFunctionDeclarations(tools = []) {
  const list = Array.isArray(tools) ? tools : [];
  return list
    .map((tool) => {
      const fn = tool?.function || tool || {};
      const name = typeof fn.name === 'string' ? fn.name.trim() : '';
      if (!name) return null;
      return {
        name,
        description: typeof fn.description === 'string' ? fn.description : '',
        parametersJsonSchema: fn.parameters && typeof fn.parameters === 'object'
          ? fn.parameters
          : { type: 'object', properties: {} }
      };
    })
    .filter(Boolean);
}

/**
 * Converts one OpenAI-style image URL into an Anthropic image block. Base64
 * data URLs become `source.type: "base64"`, ordinary http(s) URLs become
 * `source.type: "url"`.
 * @param {string} url - Image URL or data URL
 * @returns {Object|null} Anthropic image block, or null when unusable
 */
function toAnthropicImageBlock(url) {
  const text = typeof url === 'string' ? url.trim() : '';
  if (!text) return null;
  const dataUrl = /^data:([^;,]+);base64,([\s\S]+)$/.exec(text);
  if (dataUrl) {
    return { type: 'image', source: { type: 'base64', media_type: dataUrl[1], data: dataUrl[2] } };
  }
  if (/^https?:\/\//i.test(text)) {
    return { type: 'image', source: { type: 'url', url: text } };
  }
  return null;
}

/**
 * Converts the content of one message (string, OpenAI content array or an
 * already Anthropic-shaped block list) into Anthropic content blocks.
 * Empty text blocks are dropped because the API rejects them.
 * @param {*} content - Message content
 * @returns {Array<Object>} Anthropic content blocks
 */
function toAnthropicContentBlocks(content) {
  if (typeof content === 'string') {
    return content.trim() ? [{ type: 'text', text: content }] : [];
  }
  if (!Array.isArray(content)) return [];

  const blocks = [];
  for (const part of content) {
    if (typeof part === 'string') {
      if (part.trim()) blocks.push({ type: 'text', text: part });
      continue;
    }
    if (!part || typeof part !== 'object') continue;

    if (part.type === 'text' && typeof part.text === 'string') {
      if (part.text.trim()) blocks.push({ type: 'text', text: part.text });
      continue;
    }
    if (part.type === 'image_url') {
      const block = toAnthropicImageBlock(part.image_url?.url);
      if (block) blocks.push(block);
      continue;
    }
    // Already-Anthropic blocks (kept so re-sent history keeps working).
    if (['image', 'tool_use', 'tool_result', 'document'].includes(part.type)) {
      blocks.push(part);
    }
  }
  return blocks;
}

/**
 * Converts the chat pipeline's OpenAI-shaped messages into an Anthropic
 * Messages API request body fragment.
 *
 * Differences handled here:
 *  - `system` messages are not valid turns: they are collected into `system`.
 *  - assistant `tool_calls` become `tool_use` blocks.
 *  - `role: 'tool'` messages become `tool_result` blocks inside a user turn
 *    (consecutive results are merged, as the API expects one user turn).
 *  - OpenAI `image_url` parts become Anthropic `image` blocks.
 *  - consecutive same-role turns are merged, since the API requires alternation.
 *
 * @param {Array<Object>} messages - Chat history [{ role, content, images?, tool_calls? }]
 * @param {Object} [options] - { system } extra system text (Skill/scenario block)
 * @returns {{system: string, messages: Array<Object>}} Anthropic request fields
 */
export function toAnthropicMessages(messages = [], options = {}) {
  const systemParts = [];
  if (typeof options.system === 'string' && options.system.trim()) {
    systemParts.push(options.system.trim());
  }

  const turns = [];
  const pushTurn = (role, blocks) => {
    if (!blocks.length) return;
    const last = turns[turns.length - 1];
    if (last && last.role === role) {
      last.content.push(...blocks);
      return;
    }
    turns.push({ role, content: blocks });
  };

  for (const message of Array.isArray(messages) ? messages : []) {
    if (!message || typeof message !== 'object') continue;

    if (message.role === 'system') {
      const text = typeof message.content === 'string'
        ? message.content
        : toAnthropicContentBlocks(message.content).map(b => b.text || '').join('\n');
      if (text.trim()) systemParts.push(text.trim());
      continue;
    }

    if (message.role === 'tool') {
      const toolUseId = message.tool_call_id || message.toolUseId || '';
      const blocks = toAnthropicContentBlocks(message.content)
        .filter(b => b.type === 'text' || b.type === 'image');
      const fallback = typeof message.content === 'string'
        ? (message.content || '(empty result)')
        : (blocks.length ? blocks : '(empty result)');
      if (toolUseId) {
        pushTurn('user', [{ type: 'tool_result', tool_use_id: toolUseId, content: fallback }]);
      } else if (blocks.length) {
        // No id to answer: keep the text instead of losing the payload.
        pushTurn('user', blocks);
      }
      continue;
    }

    const role = message.role === 'assistant' ? 'assistant' : 'user';
    const blocks = toAnthropicContentBlocks(message.content);

    if (role === 'assistant') {
      for (const call of message.tool_calls || message.toolCalls || []) {
        const name = typeof call?.function?.name === 'string' ? call.function.name.trim() : '';
        if (!name) continue;
        let input = call.function?.arguments;
        if (typeof input === 'string') {
          try { input = JSON.parse(input); } catch (e) { input = {}; }
        }
        blocks.push({
          type: 'tool_use',
          id: call.id || `toolu_${name}`,
          name,
          input: input && typeof input === 'object' ? input : {}
        });
      }
    }

    pushTurn(role, blocks);
  }

  return { system: systemParts.join('\n\n'), messages: turns };
}


/**
 * Convert the registry's OpenAI-style tool definitions to Anthropic tool
 * definitions (`input_schema` instead of `parameters`).
 * @param {Array<Object>} [tools] - [{ type:'function', function:{ name, description, parameters } }]
 * @returns {Array<Object>} Anthropic tool definitions
 */
export function toAnthropicTools(tools = []) {
  const list = Array.isArray(tools) ? tools : [];
  return list
    .map((tool) => {
      const fn = tool?.function || tool || {};
      const name = typeof fn.name === 'string' ? fn.name.trim() : '';
      if (!name) return null;
      return {
        name,
        description: typeof fn.description === 'string' ? fn.description : '',
        input_schema: fn.parameters && typeof fn.parameters === 'object'
          ? fn.parameters
          : { type: 'object', properties: {} }
      };
    })
    .filter(Boolean);
}
