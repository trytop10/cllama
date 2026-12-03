import { browser } from './browser.mjs';
import { builtinTools } from './builtin-tools/index.mjs';

/**
 * SKILL & TOOL specifications for cllama chat.
 *
 * ── SKILL ────────────────────────────────────────────────────────────────
 * A "skill" is a user-defined capability (a subset of the skills found in
 * tools like cc / codex / cline). Each skill declares a system prompt and an
 * optional list of allowed tool names. Skills are stored in
 * `DB_KEY.skillList` and can be added/edited/deleted by the user.
 *
 *   {
 *     id: "unique-string",
 *     name: "Name shown in the / picker",
 *     description: "Short description shown in the / picker",
 *     prompt: "System prompt injected when the skill is active",
 *     tools: ["toolName1", "toolName2"]   // allowed tools; empty = none
 *   }
 *
 * ── TOOL ────────────────────────────────────────────────────────────────
 * A "tool" is a pre-written function registered in this module. Tools are
 * called by the model using a text-based protocol that works across all
 * backends (OpenAI-compatible / Gemini / Ollama).
 *
 *   {
 *     name: "toolName",
 *     description: "Description shown to the model",
 *     parameters: { type: "object", properties: {...} },  // JSON Schema-ish
 *     func: async (args) => "string result"
 *   }
 *
 * The model requests a tool by emitting a <tool_call> block; the harness
 * (see cllama.js chat()) executes it and feeds back a <tool_result> block.
 */

// Maximum number of tool-call iterations allowed per single chat turn.
// Kept as the default for installations that never changed the setting; the
// effective value is read from storage (DB_KEY.toolMaxIterations) by chat().
export const SKILL_TOOL_MAX_ITER = 6;

// Hard ceiling for the user-configurable value. A runaway model would otherwise
// turn one question into dozens of paid requests (and a very long wait).
export const SKILL_TOOL_MAX_ITER_LIMIT = 20;

/**
 * Normalize a user-provided tool-iteration limit.
 *
 * A missing / non-numeric value falls back to the default (6); valid values are
 * rounded and clamped to 1..20. This is the single place that decides what the
 * stored preference actually means, so the settings UI and chat() cannot drift.
 * @param {*} value - Raw value from storage or an input field
 * @returns {number} Integer in [1, SKILL_TOOL_MAX_ITER_LIMIT]
 */
export function normalizeToolMaxIterations(value) {
  if (value === null || value === undefined ||
      (typeof value === 'string' && value.trim() === '')) return SKILL_TOOL_MAX_ITER;
  const n = Number(value);
  if (!Number.isFinite(n)) return SKILL_TOOL_MAX_ITER;
  return Math.min(SKILL_TOOL_MAX_ITER_LIMIT, Math.max(1, Math.round(n)));
}

// ------------------- Tool registry -------------------
const toolRegistry = new Map();

// Resolves when MCP tool registration (initMcpTools) has settled. Chat awaits
// this before building tool lists so remote tools are present, but it is
// already-resolved (zero cost) when MCP is unused or registration finished.
let mcpReady = Promise.resolve();

/**
 * Replace the MCP readiness promise (called by js/mcp.mjs on init).
 * @param {Promise} p - Promise that settles when registration is done
 */
export function setMcpReady(p) {
  mcpReady = p;
}

/**
 * Promise that resolves once MCP tools have been registered (or immediately
 * when MCP is not in use).
 * @returns {Promise<void>}
 */
export function getMcpReady() {
  return mcpReady;
}


/**
 * Register a tool definition.
 * @param {Object} tool - { name, description, parameters, func, sideEffect? }
 *   sideEffect declares how "dangerous" the tool is, and is defined by the
 *   tool itself (a Skill whitelist can only restrict, never relax it):
 *   - 'read'     (default): pure reads / local computation, no confirmation.
 *   - 'external': calls an outside service (network requests, MCP...).
 *   - 'write':   writes user data (storage mutations, page modifications).
 */
export function registerTool(tool) {
  if (!tool || !tool.name || typeof tool.func !== 'function') {
    throw new Error(`Invalid tool definition: ${tool?.name || tool}`);
  }
  if (!tool.sideEffect) tool.sideEffect = 'read';
  else if (!['read', 'external', 'write'].includes(tool.sideEffect)) {
    throw new Error(`Invalid sideEffect for tool ${tool.name}: ${tool.sideEffect}`);
  }
  toolRegistry.set(tool.name, tool);
}

// 由网站同步到 js/builtin-tools/generated/ 的工具在这里统一注册。
// 这些文件由 tools/sync-web-tools.mjs 拉取并提交进 Git，构建时不访问网络。
for (const tool of builtinTools) registerTool(tool);

/**
 * Get the declared side-effect level of a tool.
 * @param {string} name - Tool name
 * @returns {string} 'read' | 'external' | 'write' ('read' when unknown)
 */
export function getToolSideEffect(name) {
  return toolRegistry.get(name)?.sideEffect || 'read';
}

// Argument keys that must never appear in previews / audit trails / confirm
// cards (metadata only — no secrets, no page content).
const SENSITIVE_ARG_RE = /(api[-_]?key|token|secret|password|authorization|cookie)/i;
const PREVIEW_MAX = 160;

/**
 * Build a short, redacted, single-line preview of tool arguments. Sensitive
 * keys are masked and the value is truncated, so it is safe to show in the UI
 * and to persist in the audit trail.
 * @param {Object} args - Tool arguments
 * @param {number} [max=160] - Max preview length
 * @returns {string}
 */
export function previewToolArgs(args, max = PREVIEW_MAX) {
  let text;
  try {
    text = typeof args === 'string' ? args : JSON.stringify(args ?? {});
  } catch (e) {
    text = String(args);
  }
  if (text && text !== '{}') {
    try {
      const obj = JSON.parse(text);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        for (const k of Object.keys(obj)) {
          if (SENSITIVE_ARG_RE.test(k)) obj[k] = '***';
        }
        // Truncate long string values (e.g. page content passed through)
        for (const k of Object.keys(obj)) {
          if (typeof obj[k] === 'string' && obj[k].length > 80) {
            obj[k] = obj[k].slice(0, 80) + `…(${obj[k].length} chars)`;
          }
        }
        text = JSON.stringify(obj);
      }
    } catch (e) { /* not JSON — keep as-is */ }
  } else {
    text = '';
  }
  if (text && text.length > max) text = text.slice(0, max) + '…';
  return text || '';
}

/**
 * Whether a tool run needs explicit user confirmation. A Skill can restrict
 * its tool set (whitelist / blocked) but can never downgrade the confirmation
 * requirement: it is derived from the tool's own sideEffect declaration.
 * @param {string} name - Tool name
 * @returns {boolean}
 */
export function toolNeedsConfirmation(name) {
  return getToolSideEffect(name) !== 'read';
}

/**
 * Hand a successful tool result to the UI data channel (MCP Apps), kept separate
 * from `ctx.onStep` on purpose: the audit trail stores *metadata only*, so the
 * raw output must not travel through it. Tools without UI metadata simply have
 * no listener and nothing happens.
 * @param {Object|null} ctx - Tool context
 * @param {Object} tool - Registered tool definition
 * @param {Object} args - Merged arguments
 * @param {*} output - Raw tool output
 * @returns {void}
 */
function notifyToolResult(ctx, tool, args, output) {
  if (!tool || typeof ctx?.onToolResult !== 'function') return;
  try {
    ctx.onToolResult({
      tool: tool.name,
      args,
      output: typeof output === 'string' ? output : String(output ?? ''),
      ui: tool.ui || null,
      serverName: tool.serverName || null
    });
  } catch (e) {
    // A broken UI channel must never fail the tool call itself.
    console.warn('onToolResult failed:', e);
  }
}

/**
 * Get a registered tool by name.
 * @param {string} name - Tool name
 * @returns {Object|undefined}
 */
export function getTool(name) {
  return toolRegistry.get(name);
}

/**
 * List all registered tools.
 * @returns {Array<Object>}
 */
export function listTools() {
  return [...toolRegistry.values()];
}

// ------------------- Built-in tools -------------------

registerTool({
  name: 'current_time',
  i18nKey: 'tool_current_time',
  description: 'Returns the current date and time in the user\'s locale.',
  parameters: { type: 'object', properties: {} },
  func: async () => new Date().toLocaleString()
});

registerTool({
  name: 'add_numbers',
  i18nKey: 'tool_add_numbers',
  description: 'Adds a list of numbers and returns the sum. Provide "numbers" as an array of numbers.',
  parameters: {
    type: 'object',
    properties: { numbers: { type: 'array', items: { type: 'number' } } },
    required: ['numbers']
  },
  func: async ({ numbers }) => {
    const arr = Array.isArray(numbers) ? numbers : [];
    const total = arr.reduce((sum, n) => sum + Number(n), 0);
    return String(total);
  }
});

registerTool({
  name: 'echo',
  i18nKey: 'tool_echo',
  description: 'Echoes back the exact text given in the "text" argument.',
  parameters: {
    type: 'object',
    properties: { text: { type: 'string' } },
    required: ['text']
  },
  func: async ({ text }) => String(text ?? '')
});

registerTool({
  name: 'fetch_url',
  i18nKey: 'tool_fetch_url',
  sideEffect: 'external',
  description: 'Fetches the text content of a URL and returns up to maxLen characters. May fail if the URL is blocked by CORS or extension permissions.',
  parameters: {
    type: 'object',
    properties: {
      url: { type: 'string' },
      maxLen: { type: 'number' }
    },
    required: ['url']
  },
  func: async ({ url, maxLen = 3000 }) => {
    if (!url) return 'Error: no url provided';
    try {
      const resp = await fetch(url);
      if (!resp.ok) return `Error: HTTP ${resp.status}`;
      const text = await resp.text();
      return text.slice(0, Number(maxLen) || 3000);
    } catch (e) {
      return `Error: ${e.message}`;
    }
  }
});

// ---- Safe arithmetic evaluator (no eval) ----
const SAFE_PREC = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 3 };

function safeCalcValue(expr) {
  const tokens = String(expr || '').replace(/\s+/g, '').match(/(\d+\.?\d*|\+|-|\*|\/|\^|%|\(|\))/g);
  if (!tokens) return NaN;
  const output = [];
  const ops = [];
  for (const t of tokens) {
    if (/^\d/.test(t)) { output.push(parseFloat(t)); continue; }
    if (t === '(') { ops.push(t); continue; }
    if (t === ')') {
      while (ops.length && ops[ops.length - 1] !== '(') output.push(ops.pop());
      ops.pop();
      continue;
    }
    if (t in SAFE_PREC) {
      while (ops.length && ops[ops.length - 1] !== '(' && SAFE_PREC[ops[ops.length - 1]] >= SAFE_PREC[t]) output.push(ops.pop());
      ops.push(t);
    } else {
      return NaN;
    }
  }
  while (ops.length) output.push(ops.pop());
  const stack = [];
  for (const t of output) {
    if (typeof t === 'number') { stack.push(t); continue; }
    const b = stack.pop();
    const a = stack.pop();
    if (a === undefined || b === undefined) return NaN;
    let r;
    switch (t) {
      case '+': r = a + b; break;
      case '-': r = a - b; break;
      case '*': r = a * b; break;
      case '/': r = b === 0 ? NaN : a / b; break;
      case '%': r = a % b; break;
      case '^': r = Math.pow(a, b); break;
    }
    stack.push(r);
  }
  return stack[0];
}

registerTool({
  name: 'safe_calculate',
  i18nKey: 'tool_safe_calculate',
  description: 'Safely evaluates a math expression using + - * / % ^ and parentheses, e.g. "2*(3+4)^2".',
  parameters: {
    type: 'object',
    properties: { expression: { type: 'string', description: 'Math expression to evaluate' } },
    required: ['expression']
  },
  func: async ({ expression }) => {
    const res = safeCalcValue(expression);
    if (typeof res !== 'number' || !isFinite(res)) return 'Error: could not evaluate expression';
    return String(Math.round(res * 1e10) / 1e10);
  }
});

registerTool({
  name: 'text_stats',
  i18nKey: 'tool_text_stats',
  description: 'Returns statistics for a text: total chars, words, sentences and CJK characters.',
  parameters: {
    type: 'object',
    properties: { text: { type: 'string' } },
    required: ['text']
  },
  func: async ({ text }) => {
    const s = String(text || '');
    const words = (s.match(/\S+/g) || []).length;
    const cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length;
    const sentences = (s.match(/[^.!?。！？]+[.!?。！？]?/g) || []).filter(x => x.trim()).length;
    return `chars: ${s.length}, words: ${words}, sentences: ${sentences}, CJK chars: ${cjk}`;
  }
});

registerTool({
  name: 'generate_uuid',
  i18nKey: 'tool_generate_uuid',
  description: 'Generates a random UUID v4 string.',
  parameters: { type: 'object', properties: {} },
  func: async () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.floor(Math.random() * 16);
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }
});

registerTool({
  name: 'random_number',
  i18nKey: 'tool_random_number',
  description: 'Returns a random integer between min and max (inclusive).',
  parameters: {
    type: 'object',
    properties: {
      min: { type: 'number', description: 'Lower bound (default 1)' },
      max: { type: 'number', description: 'Upper bound (default 100)' }
    }
  },
  func: async ({ min = 1, max = 100 }) => {
    const lo = Math.ceil(Number(min));
    const hi = Math.floor(Number(max));
    if (isNaN(lo) || isNaN(hi) || lo > hi) return 'Error: invalid range';
    return String(Math.floor(Math.random() * (hi - lo + 1)) + lo);
  }
});

registerTool({
  name: 'base64_encode',
  i18nKey: 'tool_base64_encode',
  description: 'Encodes the given text to base64 (UTF-8 safe).',
  parameters: {
    type: 'object',
    properties: { text: { type: 'string' } },
    required: ['text']
  },
  func: async ({ text }) => {
    try { return btoa(unescape(encodeURIComponent(String(text || '')))); }
    catch (e) { return `Error: ${e.message}`; }
  }
});

registerTool({
  name: 'base64_decode',
  i18nKey: 'tool_base64_decode',
  description: 'Decodes a base64 string back to text (UTF-8 safe).',
  parameters: {
    type: 'object',
    properties: { encoded: { type: 'string' } },
    required: ['encoded']
  },
  func: async ({ encoded }) => {
    try { return decodeURIComponent(escape(atob(String(encoded || '')))); }
    catch (e) { return `Error: ${e.message}`; }
  }
});

registerTool({
  name: 'url_encode',
  i18nKey: 'tool_url_encode',
  description: 'URL-encodes the given text (component encoding).',
  parameters: {
    type: 'object',
    properties: { text: { type: 'string' } },
    required: ['text']
  },
  func: async ({ text }) => encodeURIComponent(String(text || ''))
});

registerTool({
  name: 'url_decode',
  i18nKey: 'tool_url_decode',
  description: 'URL-decodes the given encoded text.',
  parameters: {
    type: 'object',
    properties: { encoded: { type: 'string' } },
    required: ['encoded']
  },
  func: async ({ encoded }) => {
    try { return decodeURIComponent(String(encoded || '')); }
    catch (e) { return `Error: ${e.message}`; }
  }
});

registerTool({
  name: 'get_browser_info',
  i18nKey: 'tool_get_browser_info',
  description: 'Returns browser/system info: user agent, language, platform, timezone and current timestamp.',
  parameters: { type: 'object', properties: {} },
  func: async () => JSON.stringify({
    userAgent: navigator.userAgent,
    language: navigator.language,
    languages: navigator.languages,
    platform: navigator.platform,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    timestamp: new Date().toLocaleString()
  })
});

registerTool({
  name: 'get_page_content',
  i18nKey: 'tool_get_page_content',
  description: 'Returns the content of the current webpage (title, url and extracted text) to answer questions about the page.',
  parameters: { type: 'object', properties: {} },
  func: async (args, ctx) => {
    if (!browser || !browser.tabs) return 'Error: tabs API unavailable';
    try {
      // Prefer the page the turn started from (passed through the tool context)
      // so a background/other-window tab cannot be picked up by accident.
      let tab = null;
      if (ctx?.pageUrl) {
        try {
          const matches = await browser.tabs.query({ url: ctx.pageUrl });
          tab = matches && matches[0];
        } catch (e) { /* url filtering may be unavailable — fall back below */ }
      }
      if (!tab) {
        const tabs = await browser.tabs.query({ active: true, currentWindow: true });
        tab = tabs && tabs[0];
      }
      if (!tab || tab.id == null) return 'Error: no active tab';
      const resp = await browser.tabs.sendMessage(tab.id, { action: 'getPageInfo' });
      if (resp && resp.content) {
        return `Title: ${resp.title || ''}\nURL: ${resp.url || ''}\n\n${resp.content}`;
      }
      return 'Error: no page content available';
    } catch (e) {
      return `Error: ${e.message}`;
    }
  }
});

registerTool({
  name: 'convert_temperature',
  i18nKey: 'tool_convert_temperature',
  description: 'Converts a temperature between Celsius (C), Fahrenheit (F) and Kelvin (K). from/to are unit codes, e.g. "C", "F", "K".',
  parameters: {
    type: 'object',
    properties: {
      value: { type: 'number' },
      from: { type: 'string', description: 'Source unit: C, F or K' },
      to: { type: 'string', description: 'Target unit: C, F or K' }
    },
    required: ['value', 'from', 'to']
  },
  func: async ({ value, from = 'C', to = 'F' }) => {
    const v = Number(value);
    if (isNaN(v)) return 'Error: invalid value';
    const uf = String(from).toUpperCase();
    const ut = String(to).toUpperCase();
    let c;
    if (uf === 'C') c = v;
    else if (uf === 'F') c = (v - 32) * 5 / 9;
    else if (uf === 'K') c = v - 273.15;
    else return `Error: unknown unit ${from}`;
    let out;
    if (ut === 'C') out = c;
    else if (ut === 'F') out = c * 9 / 5 + 32;
    else if (ut === 'K') out = c + 273.15;
    else return `Error: unknown unit ${to}`;
    return `${Math.round(out * 100) / 100} ${ut}`;
  }
});

const LENGTH_UNITS = { m: 1, cm: 0.01, mm: 0.001, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 };

registerTool({
  name: 'convert_length',
  i18nKey: 'tool_convert_length',
  description: 'Converts a length between m, cm, mm, km, in, ft, yd and mi. from/to are unit codes.',
  parameters: {
    type: 'object',
    properties: {
      value: { type: 'number' },
      from: { type: 'string', description: 'Source unit' },
      to: { type: 'string', description: 'Target unit' }
    },
    required: ['value', 'from', 'to']
  },
  func: async ({ value, from = 'm', to = 'cm' }) => {
    const v = Number(value);
    if (isNaN(v)) return 'Error: invalid value';
    const f = String(from).toLowerCase();
    const t = String(to).toLowerCase();
    if (!(f in LENGTH_UNITS) || !(t in LENGTH_UNITS)) return 'Error: unknown unit';
    const out = v * LENGTH_UNITS[f] / LENGTH_UNITS[t];
    return `${Math.round(out * 1e6) / 1e6} ${t}`;
  }
});

// ------------------- Tool-call text protocol -------------------
const TOOL_CALL_BLOCK_RE = /<tool_call>([\s\S]*?)<\/tool_call>/g;

/**
 * Parse the inner body of a <tool_call> block, tolerating the shapes weak models
 * actually produce:
 *  - `<tool_name>x</tool_name><args>{...}</args>` (documented shape)
 *  - a JSON body: `{"name":"x","arguments":{...}}` (OpenAI-style), also
 *    `tool_name`/`toolName`/`function.name` and `args`/`parameters`/`input`
 *  - args that are not valid JSON are reported via `_parseError` (the call still
 *    runs with empty args, and the caller can re-prompt the model)
 * @param {string} body - Block content between <tool_call> and </tool_call>
 * @returns {{name?: string, args?: Object, _parseError?: string, malformedReason?: string}}
 */
function parseToolCallBody(body) {
  const text = String(body ?? '');
  const nameMatch = text.match(/<tool_name>([\s\S]*?)<\/tool_name>/);
  if (nameMatch) {
    const name = nameMatch[1].trim();
    if (!name) return { malformedReason: 'the <tool_name> block is empty' };
    const argsMatch = text.match(/<args>([\s\S]*?)<\/args>/);
    if (argsMatch && argsMatch[1].trim()) {
      try {
        const args = JSON.parse(argsMatch[1].trim());
        if (args && typeof args === 'object') return { name, args };
        return { name, args: {}, _parseError: 'the <args> value is not a JSON object' };
      } catch (e) {
        return { name, args: {}, _parseError: argsMatch[1].trim().slice(0, 200) };
      }
    }
    return { name, args: {} };
  }

  // JSON body variants (no <tool_name> tags).
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return { malformedReason: 'no <tool_name> block and the body is not JSON' };
  }
  let obj;
  try {
    obj = JSON.parse(trimmed);
  } catch (e) {
    return { malformedReason: `the tool call body is not valid JSON (${e.message})` };
  }
  if (Array.isArray(obj)) obj = obj[0] || {};
  const name = String(obj?.name || obj?.tool_name || obj?.toolName || obj?.tool || obj?.function?.name || '').trim();
  if (!name) return { malformedReason: 'the tool call JSON contains no tool name' };
  let args = obj?.args ?? obj?.arguments ?? obj?.parameters ?? obj?.input ?? obj?.function?.arguments ?? {};
  if (typeof args === 'string') {
    try { args = JSON.parse(args); } catch (e) { args = {}; }
  }
  if (!args || typeof args !== 'object' || Array.isArray(args)) args = {};
  return { name, args };
}

/**
 * Extract tool call blocks from a model response, also reporting the blocks that
 * could NOT be understood. Callers use `malformed` to re-prompt the model and to
 * tell the user, instead of silently dropping what the model wrote.
 * @param {string} text - Model response text
 * @returns {{calls: Array<{name:string, args:Object}>, malformed: Array<{raw:string, reason:string}>}}
 */
export function parseToolCallsDetailed(text) {
  const calls = [];
  const malformed = [];
  if (!text) return { calls, malformed };
  const source = String(text);

  const re = new RegExp(TOOL_CALL_BLOCK_RE);
  let m;
  while ((m = re.exec(source))) {
    const parsed = parseToolCallBody(m[1]);
    if (parsed && parsed.name) {
      calls.push({ name: parsed.name, args: parsed.args || {}, ...(parsed._parseError ? { _parseError: parsed._parseError } : {}) });
    } else {
      malformed.push({ raw: m[0].slice(0, 600), reason: parsed?.malformedReason || 'unknown tool call shape' });
    }
  }

  // The closing tag may be missing (truncated stream, model mistake). Only try
  // this when no complete block was found, so a normal answer is unaffected.
  if (!calls.length && !malformed.length && source.includes('<tool_call>')) {
    const tail = source.slice(source.indexOf('<tool_call>') + '<tool_call>'.length);
    const body = tail.split('<tool_result>')[0].slice(0, 2000).trim();
    const parsed = parseToolCallBody(body);
    if (parsed && parsed.name) {
      calls.push({ name: parsed.name, args: parsed.args || {}, ...(parsed._parseError ? { _parseError: parsed._parseError } : {}) });
    } else if (body) {
      malformed.push({
        raw: `<tool_call>${body.slice(0, 600)}`,
        reason: `the tool call is not closed with </tool_call> and could not be parsed (${parsed?.malformedReason || 'unknown shape'})`
      });
    }
  }

  return { calls, malformed };
}

/**
 * Remove the tool call blocks from text intended for display. Only blocks that
 * are actually executable are removed: an unrecognized block is left visible so
 * the user (and the logs) can see what the model really emitted instead of the
 * call disappearing without a trace.
 * @param {string} text - Raw model response
 * @returns {string} Text safe for display
 */
export function stripToolCalls(text) {
  if (!text) return '';
  const re = new RegExp(TOOL_CALL_BLOCK_RE);
  return String(text)
    .replace(re, (whole, body) => {
      const parsed = parseToolCallBody(body);
      return (parsed && parsed.name) ? '' : whole;
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Whether a skill tool entry marks a *disallowed* tool (mirroring Claude's
 * `disallowed-tools`): either the entry itself is blocked, or the name starts
 * with "!" (string form). Blocked entries hide the tool from the model and
 * make its invocation fail while the skill is active.
 * @param {Object|string} entry - Skill tool entry ({ name, args, blocked }) or a plain name string
 * @returns {boolean}
 */
export function isBlockedTool(entry) {
  if (entry && typeof entry === 'object') return entry.blocked === true || String(entry.name || '').startsWith('!');
  if (typeof entry === 'string') return entry.startsWith('!');
  return false;
}

/**
 * Extract the plain tool name from a skill tool entry (strips a leading "!").
 * @param {Object|string} entry - Skill tool entry or plain name string
 * @returns {string}
 */
export function skillToolName(entry) {
  const raw = entry && typeof entry === 'object' ? entry.name : entry;
  return String(raw || '').replace(/^!/, '');
}

/**
 * Optional per-Skill "when to use" note attached to a tool entry
 * (`{ name, args, hint }`). It is appended to the tool description the model
 * sees — on the native-tools path and in the text protocol alike — so a Skill
 * can disambiguate two similarly described tools without touching the tool
 * itself. Content is the user's own words: never translated, never invented.
 * @param {Object|string} entry - Skill tool entry
 * @returns {string} The hint, or '' when none
 */
export function skillToolHint(entry) {
  if (!entry || typeof entry !== 'object') return '';
  return typeof entry.hint === 'string' ? entry.hint.trim() : '';
}

/**
 * Build the tool-calling instructions appended to a skill's system prompt.
 *
 * When the tools are also declared through the service's native tool interface
 * (`options.native`), the complete definitions (name, description, parameters)
 * already live in the request's `tools` field. Any tool text injected here is a
 * second, competing description: some models then answer with the textual
 * `<tool_call>` protocol (or hesitate between the two) instead of calling the
 * tool — which is what made "a Skill/MCP was selected but no tool ran" happen
 * on Ollama models. Therefore nothing is injected in that case.
 *
 * If the endpoint rejects the `tools` field, `chat()` switches to the text
 * protocol and rebuilds the injection with this function's default path, so the
 * fallback (full descriptions + `<tool_call>` syntax) is still available exactly
 * when it is needed.
 *
 * @param {Object} activeSkill - The active skill { name, tools: string[] }
 * @param {Object} [options]
 * @param {boolean} [options.native] - Tools are declared natively as well
 * @returns {string} Empty string if the skill declares no tools or native tools are used.
 */
export function buildToolInstructions(activeSkill, options = {}) {
  const entries = Array.isArray(activeSkill?.tools) ? activeSkill.tools : [];
  const tools = [];
  for (const entry of entries) {
    if (isBlockedTool(entry)) continue;
    const name = entry && typeof entry === 'object' ? entry.name : entry;
    const args = entry && typeof entry === 'object' ? entry.args : undefined;
    const tool = getTool(name);
    if (!tool) continue;
    tools.push({ tool, args, hint: skillToolHint(entry) });
  }
  if (!tools.length) return '';

  // Native `tools` already describe everything. Adding names/syntax here only
  // creates a competing protocol (see the doc comment above).
  if (options.native === true) return '';

  const lines = tools.map(({ tool, args, hint }) => {
    let line = `- ${tool.name}: ${tool.description}`;
    if (hint) line += ` — ${hint}`;
    if (args && Object.keys(args).length) {
      line += ` (default args: ${JSON.stringify(args)})`;
    }
    return line;
  });

  return [
    `Available tools:`,
    lines.join('\n'),
    '',
    'To call a tool, reply with exactly one line:',
    '<tool_call><tool_name>TOOL_NAME</tool_name><args>{json}</args></tool_call>',
    'then STOP and wait for the result.'
  ].join('\n');
}

/**
 * Build the full system message (skill prompt + tool instructions) for an active skill.
 *
 * A Skill may carry `nativePrompt`: the variant used when the request declares
 * tools natively. An empty string (MCP-derived Skills) means "inject nothing at
 * all" — their prompt is just the tool list, which is already in `tools`.
 * User-authored Skills have no `nativePrompt` and keep their prompt.
 *
 * @param {Object} activeSkill - Active skill
 * @param {Object} [options] - Forwarded to buildToolInstructions
 * @param {boolean} [options.native] - Tools are declared natively as well
 * @returns {string}
 */
export function buildSkillSystemMessage(activeSkill, options = {}) {
  if (!activeSkill) return '';
  const toolPart = buildToolInstructions(activeSkill, options);
  const parts = [];
  const prompt = options.native === true && typeof activeSkill.nativePrompt === 'string'
    ? activeSkill.nativePrompt
    : activeSkill.prompt;
  if (prompt) parts.push(prompt);
  if (toolPart) parts.push(toolPart);
  return parts.join('\n\n---\n\n');
}

/**
 * Split a skill's tool entries into allowed names and blocked names.
 * Blocked entries (see isBlockedTool) are excluded from the allowed list so a
 * blocked tool is rejected even when the skill otherwise declares no whitelist.
 * @param {Object} activeSkill - The active skill (with its tools config)
 * @returns {{allowed: string[], blocked: string[]}}
 */
function splitSkillTools(activeSkill) {
  const entries = Array.isArray(activeSkill?.tools) ? activeSkill.tools : [];
  const allowed = [];
  const blocked = [];
  for (const entry of entries) {
    const name = skillToolName(entry);
    if (!name) continue;
    (isBlockedTool(entry) ? blocked : allowed).push(name);
  }
  return { allowed, blocked };
}

/**
 * Execute a single parsed tool call against the active skill's allowed tools,
 * merging the skill's configured default args with the model-provided args
 * (model-provided values take precedence).
 * @param {Object} call - { name, args }
 * @param {Object} activeSkill - The active skill (with its tools config)
 * @returns {Promise<string>} A <tool_result> text block
 */
export async function executeToolCall(call, activeSkill, ctx = null) {
  const tool = toolRegistry.get(call?.name);
  const { allowed, blocked } = splitSkillTools(activeSkill);

  let defaultArgs = {};
  if (Array.isArray(activeSkill?.tools)) {
    const entry = activeSkill.tools.find(t => skillToolName(t) === call?.name);
    if (entry && typeof entry === 'object' && entry.args) defaultArgs = entry.args;
  }

  const wrap = (success, output) =>
    `<tool_result>\n<tool_name>${call.name}</tool_name>\n<success>${success}</success>\n<output>${String(output)}</output>\n</tool_result>`;

  if (!tool) return wrap(false, `Unknown tool: ${call.name}`);
  if (blocked.includes(call.name)) {
    return wrap(false, `Tool "${call.name}" is disallowed by the active skill.`);
  }
  if (allowed.length && !allowed.includes(call.name)) {
    return wrap(false, `Tool "${call.name}" is not allowed by the active skill.`);
  }

  const mergedArgs = { ...defaultArgs, ...(call.args || {}) };
  // Side-effect gate: the tool's own declaration decides; the user must
  // confirm through the ctx hook before anything runs. A refusal is reported
  // back explicitly so the model cannot paper over it.
  if (toolNeedsConfirmation(call.name)) {
    const ok = typeof ctx?.requestConfirm === 'function'
      ? await ctx.requestConfirm({ tool: call.name, args: mergedArgs, sideEffect: tool.sideEffect })
      : true; // No confirmation hook available (e.g. background usage): run as before.
    if (!ok) {
      const denial = `Execution of "${call.name}" was denied: the user did not confirm this ${tool.sideEffect} action. Do not retry it, do not claim it succeeded, and tell the user the step was blocked.`;
      typeof ctx?.onStep === 'function' && ctx.onStep({ tool: call.name, ok: false, denied: true, error: 'user denied confirmation' });
      return wrap(false, denial);
    }
  }
  const t0 = Date.now();
  try {
    const out = await tool.func(mergedArgs, ctx);
    const failed = /^Error:/i.test(String(out));
    typeof ctx?.onStep === 'function' && ctx.onStep({ tool: call.name, ok: !failed, ms: Date.now() - t0, args: mergedArgs, error: failed ? String(out) : undefined });
    if (!failed) notifyToolResult(ctx, tool, mergedArgs, out);
    return wrap(!failed, out);
  } catch (e) {
    typeof ctx?.onStep === 'function' && ctx.onStep({ tool: call.name, ok: false, ms: Date.now() - t0, args: mergedArgs, error: e.message });
    return wrap(false, `Error: ${e.message}`);
  }
}

/**
 * Execute a tool by name and return a plain-text result (used by the native
 * function-calling path). Validates against the active skill's allowed tools
 * and merges configured default args.
 * @param {string} name - Tool name
 * @param {Object} args - Arguments provided by the model
 * @param {Object} activeSkill - The active skill
 * @returns {Promise<string>} Plain text result
 */
export async function runTool(name, args, activeSkill, ctx = null) {
  const tool = toolRegistry.get(name);
  const { allowed, blocked } = splitSkillTools(activeSkill);

  if (!tool) return `Unknown tool: ${name}`;
  if (blocked.includes(name)) {
    return `Tool "${name}" is disallowed by the active skill.`;
  }
  if (allowed.length && !allowed.includes(name)) {
    return `Tool "${name}" is not allowed by the active skill.`;
  }

  let defaultArgs = {};
  if (Array.isArray(activeSkill?.tools)) {
    const entry = activeSkill.tools.find(t => skillToolName(t) === name);
    if (entry && typeof entry === 'object' && entry.args) defaultArgs = entry.args;
  }

  const mergedArgs = { ...defaultArgs, ...(args || {}) };
  // Side-effect gate (see executeToolCall) — same rules on the native path.
  if (toolNeedsConfirmation(name)) {
    const ok = typeof ctx?.requestConfirm === 'function'
      ? await ctx.requestConfirm({ tool: name, args: mergedArgs, sideEffect: tool.sideEffect })
      : true;
    if (!ok) {
      const denial = `Execution of "${name}" was denied: the user did not confirm this ${tool.sideEffect} action. Do not retry it, do not claim it succeeded, and tell the user the step was blocked.`;
      typeof ctx?.onStep === 'function' && ctx.onStep({ tool: name, ok: false, denied: true, error: 'user denied confirmation' });
      return denial;
    }
  }
  const t0 = Date.now();
  try {
    const out = String(await tool.func(mergedArgs, ctx));
    const failed = /^Error:/i.test(out);
    typeof ctx?.onStep === 'function' && ctx.onStep({ tool: name, ok: !failed, ms: Date.now() - t0, args: mergedArgs, error: failed ? out : undefined });
    if (!failed) notifyToolResult(ctx, tool, mergedArgs, out);
    return out;
  } catch (e) {
    typeof ctx?.onStep === 'function' && ctx.onStep({ tool: name, ok: false, ms: Date.now() - t0, args: mergedArgs, error: e.message });
    return `Error: ${e.message}`;
  }
}

/**
 * Build an Ollama/OpenAI-style `tools` array for the active skill's tools.
 * @param {Object} activeSkill - The active skill
 * @returns {Array} Native tools definitions (empty if none)
 */
export function buildNativeTools(activeSkill) {
  const entries = Array.isArray(activeSkill?.tools) ? activeSkill.tools : [];
  const tools = [];
  for (const entry of entries) {
    if (isBlockedTool(entry)) continue;
    const name = skillToolName(entry);
    const tool = getTool(name);
    if (!tool) continue;
    const hint = skillToolHint(entry);
    tools.push({
      type: 'function',
      function: {
        name: tool.name,
        description: hint ? `${tool.description || ''} — ${hint}` : (tool.description || ''),
        parameters: tool.parameters || { type: 'object', properties: {} }
      }
    });
  }
  return tools;
}

