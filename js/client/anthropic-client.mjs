/**
 * Anthropic Claude API client (Messages API).
 *
 * Implements the same AI Service SDK surface as the other clients:
 * `getModels()`, `sendRequest()`, `abort()` and `abortAllSessions()`.
 * Unlike the OpenAI-compatible client, this one speaks the Anthropic protocol:
 *  - `POST /v1/messages` with `x-api-key` + `anthropic-version` headers,
 *  - a top-level `system` field instead of a system turn,
 *  - `tool_use` / `tool_result` content blocks instead of `tool_calls`,
 *  - SSE events (`message_start`, `content_block_delta`, …).
 * The chat pipeline keeps using its OpenAI-shaped messages and tools; the
 * conversion lives in `js/request-options.mjs` (pure functions, testable).
 */
import { normalizeAnthropicUsage } from '../token-usage.mjs';
import { anthropicSamplingOptions, toAnthropicMessages, toAnthropicTools } from '../request-options.mjs';
import { sortModelNames } from '../api-providers.mjs';

/** Version header required by every Messages API request. */
export const ANTHROPIC_VERSION = '2023-06-01';

/**
 * Normalises a configured endpoint to the Messages API URL. Accepts the bare
 * host (`https://api.anthropic.com`), a `/v1` base, an already complete
 * `/v1/messages` URL, or a pasted OpenAI-style `/chat/completions` URL.
 * @param {string} endpoint - Configured API endpoint
 * @returns {string} Messages API endpoint
 */
export function buildAnthropicMessagesEndpoint(endpoint) {
  const raw = String(endpoint || '').trim().replace(/\/+$/, '');
  if (!raw) return '';
  if (/\/messages$/i.test(raw)) return raw;
  if (/\/chat\/completions$/i.test(raw)) {
    return raw.replace(/\/chat\/completions$/i, '/messages');
  }

  let path = '';
  try {
    path = new URL(raw).pathname.replace(/\/+$/, '');
  } catch (error) {
    path = '';
  }
  // A bare host has no API version in the path; the official API lives under /v1.
  if (!path) return `${raw}/v1/messages`;
  return `${raw}/messages`;
}

/**
 * Model catalogue endpoint derived from the configured endpoint.
 * @param {string} endpoint - Configured API endpoint
 * @returns {string} Models endpoint
 */
export function buildAnthropicModelsEndpoint(endpoint) {
  const messagesEndpoint = buildAnthropicMessagesEndpoint(endpoint);
  if (!messagesEndpoint) return '';
  return messagesEndpoint.replace(/\/messages$/i, '/models');
}

export class AnthropicClient {
  /**
   * @param {object} config - Must contain { endpoint, apiKey }
   */
  constructor(config) {
    if (!config || !config.endpoint || !config.apiKey) {
      throw new Error('Missing required configuration: endpoint, apiKey');
    }

    if (config.service) this._service = config.service;

    this.endpoint = buildAnthropicMessagesEndpoint(config.endpoint);
    this.apiKey = config.apiKey;
    this.defaultModel = config.defaultModel;
    this.modelsEndpoint = buildAnthropicModelsEndpoint(config.endpoint);

    this.modelsCache = null;
    this.activeSessions = new Map(); // sessionId -> AbortController
  }

  /**
   * Headers shared by every request. The `anthropic-dangerous-direct-browser-access`
   * flag is what allows the browser to call the API directly (the extension runs
   * in a page context, not on a server).
   * @param {object} [extra] - Additional headers
   * @returns {object} Request headers
   * @private
   */
  _headers(extra = {}) {
    return {
      'content-type': 'application/json',
      'x-api-key': this.apiKey,
      'anthropic-version': ANTHROPIC_VERSION,
      'anthropic-dangerous-direct-browser-access': 'true',
      ...extra
    };
  }

  /**
   * Retrieves available models list.
   * @param {boolean} forceRefresh - Whether to skip the cache
   * @returns {Promise<string[]>} Array of model IDs
   */
  async getModels(forceRefresh = false) {
    if (!forceRefresh && this.modelsCache) {
      return this.modelsCache;
    }

    try {
      let url = this.modelsEndpoint;
      try {
        const parsed = new URL(url);
        if (!parsed.searchParams.has('limit')) parsed.searchParams.set('limit', '1000');
        url = parsed.toString();
      } catch (error) {
        // Non-absolute endpoints keep the plain string.
      }

      const response = await fetch(url, {
        headers: this._headers({ accept: 'application/json' })
      });

      if (!response.ok) {
        throw new Error(`API request failed with status ${response.status}`);
      }

      const data = await response.json();
      const list = Array.isArray(data?.data) ? data.data : [];
      this.modelsCache = sortModelNames(list.map(model => model.id).filter(Boolean));
      return this.modelsCache;
    } catch (error) {
      console.error('Failed to fetch models:', error);
      throw new Error('Failed to retrieve model list');
    }
  }

  /**
   * Sends a chat request with streaming support.
   * @param {object[]} messages - Conversation history (OpenAI-shaped)
   * @param {object} options - Request options including callbacks
   * @returns {Promise<string>} Session ID
   */
  async sendRequest(messages, options = {}) {
    const model = options.model || this.defaultModel;
    if (!model) {
      throw new Error('AnthropicClient: model must be specified or a defaultModel must be configured.');
    }

    const sessionId = this._generateSessionId();
    const controller = new AbortController();
    this.activeSessions.set(sessionId, controller);

    const converted = toAnthropicMessages(messages, {
      system: options.systemInstruction
    });

    const requestOptions = {
      model,
      ...anthropicSamplingOptions(options),
      messages: converted.messages,
      stream: true
    };
    if (converted.system) requestOptions.system = converted.system;

    const tools = toAnthropicTools(options.tools);
    if (tools.length) requestOptions.tools = tools;

    if (typeof options.onStart === 'function') {
      options.onStart(sessionId);
    }

    try {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: this._headers({ accept: 'text/event-stream' }),
        body: JSON.stringify(requestOptions),
        signal: controller.signal
      });

      if (!response.ok) {
        // Anthropic answers with { type: 'error', error: { type, message } }.
        let detail = `Request failed with status ${response.status}`;
        try {
          const errorData = await response.json();
          detail = errorData?.error?.message || detail;
        } catch (error) {
          // Not JSON: keep the status line.
        }
        throw new Error(detail);
      }

      await this._processStreamResponse(response, sessionId, options);
      return sessionId;
    } catch (error) {
      this.activeSessions.delete(sessionId);
      if (error.name !== 'AbortError') {
        // The stream parser already reported the failure; do not fire the
        // callback twice (it surfaces an alert in the chat page).
        const alreadyReported = error?.reportedByAnthropicClient === true;
        if (!alreadyReported && typeof options.onError === 'function') {
          options.onError(error, sessionId);
        }
      }
      throw error;
    }
  }


  /**
   * Parses the Messages API SSE stream.
   * @param {Response} response - Fetch response
   * @param {string} sessionId - Session ID
   * @param {object} options - Callbacks
   * @returns {Promise<void>}
   * @private
   */
  async _processStreamResponse(response, sessionId, options) {
    if (!response.body || typeof response.body.getReader !== 'function') {
      throw new Error('AnthropicClient: response body is not a readable stream.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let thinkingText = '';
    let contentText = '';
    let buffer = '';
    let completedNormally = false;
    // Tool-use blocks stream their JSON in `input_json_delta` fragments keyed by
    // content block index; the argument string is only complete at block stop.
    const toolBlocks = new Map();
    let stopReason = null;
    // Anthropic splits usage over two events: input in message_start, output in
    // message_delta, so both halves are merged before normalisation.
    let usageRaw = null;

    const fullText = () =>
      (thinkingText ? '<think>' + thinkingText + '</think>' : '') + contentText;

    try {
      while (true) {
        // Check if the session was aborted
        if (!this.activeSessions.has(sessionId)) {
          await reader.cancel();
          break;
        }

        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        let streamEnded = false;
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith(':')) continue; // keep-alive comment
          if (!trimmed.startsWith('data:')) continue; // `event:` lines carry no data

          const payload = trimmed.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;

          let event;
          try {
            event = JSON.parse(payload);
          } catch (jsonError) {
            console.warn('[AnthropicClient] ignored unparsable stream event:', payload);
            continue;
          }

          switch (event.type) {
            case 'message_start': {
              const usage = event.message?.usage;
              if (usage) usageRaw = { ...(usageRaw || {}), ...usage };
              break;
            }
            case 'content_block_start': {
              const block = event.content_block || {};
              if (block.type === 'tool_use') {
                toolBlocks.set(event.index, {
                  id: block.id || `toolu_${event.index}`,
                  name: block.name || '',
                  json: ''
                });
              }
              break;
            }
            case 'content_block_delta': {
              const delta = event.delta || {};
              if (delta.type === 'thinking_delta' && typeof delta.thinking === 'string') {
                thinkingText += delta.thinking;
                if (typeof options.onStream === 'function') {
                  options.onStream(delta.thinking, fullText(), sessionId);
                }
              } else if (delta.type === 'text_delta' && typeof delta.text === 'string') {
                contentText += delta.text;
                if (typeof options.onStream === 'function') {
                  options.onStream(delta.text, fullText(), sessionId);
                }
              } else if (delta.type === 'input_json_delta') {
                const acc = toolBlocks.get(event.index);
                if (acc && typeof delta.partial_json === 'string') {
                  acc.json += delta.partial_json;
                }
              }
              // signature_delta / citations_delta carry no answer text.
              break;
            }
            case 'message_delta': {
              if (event.delta?.stop_reason) stopReason = event.delta.stop_reason;
              if (event.usage) usageRaw = { ...(usageRaw || {}), ...event.usage };
              break;
            }
            case 'message_stop': {
              streamEnded = true;
              break;
            }
            case 'error': {
              throw new Error(event.error?.message || 'Anthropic stream error');
            }
            default:
              break;
          }
        }

        if (streamEnded) break;
      }


      if (buffer.trim()) {
        console.warn('[AnthropicClient] unprocessed residual data:', buffer);
      }

      completedNormally = true;
      this.activeSessions.delete(sessionId);

      const fullResponse = fullText();
      const toolCalls = [...toolBlocks.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([, block]) => {
          let args = block.json;
          if (args && args.trim()) {
            try { args = JSON.stringify(JSON.parse(args)); } catch (error) { /* keep raw */ }
          } else {
            args = '{}';
          }
          return {
            id: block.id,
            type: 'function',
            function: { name: block.name, arguments: args }
          };
        })
        .filter((call) => call.function.name);

      if (!contentText.trim() && !toolCalls.length) {
        // Explain an empty bubble instead of leaving it silent.
        console.warn('[AnthropicClient] empty completion', {
          stopReason,
          sawThinking: Boolean(thinkingText.trim()),
          sawToolBlocks: toolBlocks.size > 0
        });
      }

      if (typeof options.onComplete === 'function') {
        options.onComplete(fullResponse, sessionId, toolCalls, normalizeAnthropicUsage(usageRaw));
      }
    } catch (error) {
      this.activeSessions.delete(sessionId);
      if (error.name !== 'AbortError' && typeof options.onError === 'function') {
        options.onError(error, sessionId);
        error.reportedByAnthropicClient = true;
      }
      if (error.name !== 'AbortError') {
        throw error;
      }
    } finally {
      // Only cancel an unfinished stream: cancelling a completed one can leave a
      // reset keep-alive connection that breaks the next tool-loop request.
      if (!completedNormally) {
        await reader.cancel().catch(() => {});
      }
    }
  }

  /**
   * Aborts a specific session.
   * @param {string} sessionId - Session to abort
   * @returns {boolean} Whether the session existed
   */
  abort(sessionId) {
    const controller = this.activeSessions.get(sessionId);
    if (controller) {
      controller.abort();
      this.activeSessions.delete(sessionId);
      return true;
    }
    return false;
  }

  /**
   * Aborts all active sessions.
   * @returns {number} Number of sessions aborted
   */
  abortAllSessions() {
    let count = 0;
    for (const [sessionId, controller] of this.activeSessions) {
      controller.abort();
      this.activeSessions.delete(sessionId);
      count++;
    }
    return count;
  }

  /**
   * Generates a unique session ID.
   * @returns {string} Session ID
   * @private
   */
  _generateSessionId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return Date.now().toString(36) + Math.random().toString(36).substring(2);
  }
}

