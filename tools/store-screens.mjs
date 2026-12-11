/**
 * Generate Chrome Web Store screenshots (1280×800) from the REAL unpacked
 * extension, then compose them onto marketing canvases.
 *
 *   CHROME_PATH=<chrome> node tools/store-screens.mjs [capture|compose|all]
 *
 * Raw UI captures and the composed HTML templates stay in /tmp/store-shots;
 * the repository only receives doc/store/*.png (24-bit RGB, 1280×800).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = '/tmp/store-shots';
const COMPOSED = path.join(OUT, 'composed');
const FINAL = path.join(ROOT, 'doc', 'store');
const CHROME = process.env.CHROME_PATH
  || '/home/apollo/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const ARTICLE = `file://${path.join(HERE, 'store-screens', 'article.html')}`;
const MODE = process.argv[2] || 'all';

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(COMPOSED, { recursive: true });
fs.mkdirSync(FINAL, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ demo content */

const now = Date.now();
const t = (minutesAgo) => now - minutesAgo * 60 * 1000;
const day = (d) => new Date(now - d * 86400000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const DS_LIST = [
  {
    id: 'ds-openai', service: 'OpenAI', apiUrl: 'https://api.openai.com/v1',
    modelName: 'gpt-4.1-mini', modelType: 'text', multimodal: true, supportsTools: true, createdAt: now - 86400000 * 40
  },
  {
    id: 'ds-anthropic', service: 'Anthropic', apiUrl: 'https://api.anthropic.com/v1/messages',
    modelName: 'claude-sonnet-4-5', modelType: 'text', multimodal: true, supportsTools: true, createdAt: now - 86400000 * 30
  },
  {
    id: 'ds-google', service: 'Google', apiUrl: 'https://generativelanguage.googleapis.com',
    modelName: 'gemini-2.5-flash', modelType: 'text', multimodal: true, supportsTools: true, createdAt: now - 86400000 * 20
  },
  {
    id: 'ds-ollama', service: 'Ollama', apiUrl: 'http://127.0.0.1:11434',
    modelName: 'qwen3:8b', modelType: 'text', multimodal: false, supportsTools: true, createdAt: now - 86400000 * 10
  },
  {
    id: 'ds-judge', service: 'Google', apiUrl: 'https://generativelanguage.googleapis.com',
    modelName: 'gemini-2.5-pro', modelType: 'decision', multimodal: false, supportsTools: false, createdAt: now - 86400000 * 9
  }
];

const BASE = {
  dsId: 'ds-openai',
  service: 'OpenAI',
  apiUrl: 'https://api.openai.com/v1',
  modelName: 'gpt-4.1-mini',
  modelType: 'text',
  insightService: '',
  judgeService: 'ds-judge',
  temperature: 0.7,
  top_p: 0.9,
  insightTemperature: 0.3,
  insightTopP: 0.9
};

const ACTIONS = [
  { id: 'a1', name: 'Brief', prompt: 'Condense the page into a brief with a one-paragraph gist, three key points and one open question.' },
  { id: 'a2', name: 'Key points', prompt: 'List the five most important points of this page as bullets, most important first.' },
  { id: 'a3', name: 'Counterarguments', prompt: 'What would a well-informed critic say about this page? List the strongest counterarguments.' },
  { id: 'a4', name: 'Explain simply', prompt: 'Explain this page to someone who has never read about the topic.' }
];

const SCENARIOS = [
  {
    id: 2,
    familyId: '2',
    isVariant: false,
    variantOf: '',
    name: 'Sleeper',
    prompt: 'You are debating the economics of European sleeper trains from the article the user is reading. Keep every answer short and concrete.',
    sample: 'Is the revival sustainable without subsidies?',
    replyMode: 'compare',
    characters: [
      { id: 'c_advocate', name: 'Advocate', prompt: 'You defend the night-train revival. Use concrete numbers and the public-service argument. Two or three sentences.' },
      { id: 'c_skeptic', name: 'Skeptic', prompt: 'You doubt the night-train revival. Point at costs, utilisation and the subsidy gap. Two or three sentences.' }
    ]
  },
  {
    id: 3, familyId: '2', isVariant: true, variantOf: '2', replyMode: 'roundtable'
  },
  {
    id: 4,
    familyId: '4',
    isVariant: false,
    variantOf: '',
    name: 'Article Q&A',
    prompt: 'You are a careful reading companion. Answer from the page the user is reading, quote it when it helps, and say when the page does not cover something.',
    sample: 'Ask about the argument, the numbers or the missing pieces.',
    replyMode: 'single',
    characters: []
  }
];

const INSIGHT_CONTENT = `### The gist

Europe wrote its sleeper trains off a decade ago. They are back — not because the business case suddenly works, but because climate policy, crowded airports and stubborn passengers made them useful again.

- **Demand is policy-shaped.** Flight taxes and night-flight bans push travellers toward rail, especially between cities 500–1,500 km apart.
- **The economics stay fragile.** Rolling stock is expensive and a sleeper carries about a third of the passengers a daytime train does.
- **One operator absorbs the risk.** ÖBB expanded while private entrants folded; the state guarantee, not the ticket price, closes the gap.

> "A night train is a public service that happens to sell beds."`;

const INSIGHT_LIST = [
  {
    msgId: 'insight-counter',
    title: 'Counterarguments : The Quiet Return of the Night Train',
    content: 'A sleeper carries far fewer people than a daytime train, rolling stock is the most expensive per seat on the network, and Tuesday-night occupancy is thin. Affection is not a business model.',
    ctime: `${day(1)}, 18:05`,
    url: 'https://fieldnotes.example/2026/night-trains'
  },
  {
    msgId: 'insight-key',
    title: 'Key points : The Quiet Return of the Night Train',
    content: 'Sleeper trains survive where a state operator carries the fixed costs. Demand follows policy, not price. Passengers value one journey over two, and the carbon maths is a bonus rather than the pitch.',
    ctime: `${day(1)}, 17:48`,
    url: 'https://fieldnotes.example/2026/night-trains'
  },
  {
    msgId: 'insight-brief',
    title: 'Brief : The Quiet Return of the Night Train',
    content: INSIGHT_CONTENT,
    ctime: `${day(0)}, 9:42`,
    url: 'https://fieldnotes.example/2026/night-trains'
  }
];

const CHAT_MODEL = 'gpt-4.1-mini';
const CHAT_RECORDS = [
  {
    role: 'user',
    content: 'Main argument, in one sentence?',
    rtime: t(42)
  },
  {
    role: 'assistant',
    model: CHAT_MODEL,
    content: 'Night trains work as one low-carbon journey, but only when a state-backed operator carries the fixed costs — which is why ÖBB leads the revival.',
    rtime: t(41),
    usage: { input: 1842, output: 46, total: 1888 }
  },
  {
    role: 'user',
    content: 'Would you take one?',
    rtime: t(37)
  }
];

const COMPARE_RECORDS = [
  {
    role: 'user',
    content: 'Is the revival sustainable without subsidies?',
    rtime: t(26),
    addressedTo: ['c_advocate', 'c_skeptic']
  },
  {
    role: 'assistant',
    characterId: 'c_advocate',
    characterName: 'Advocate',
    roundId: t(26),
    content: 'Yes, if the avoided flight and hotel night count. One sleeper replaces 1,000 km of flying and a night in a hotel.',
    rtime: t(25),
    usage: { input: 1620, output: 62, total: 1682 }
  },
  {
    role: 'assistant',
    characterId: 'c_skeptic',
    characterName: 'Skeptic',
    roundId: t(26),
    content: 'No. Every new route still leans on state guarantees for rolling stock, and Tuesday nights are half empty.',
    rtime: t(24),
    usage: { input: 1614, output: 61, total: 1675 }
  }
];

const SKILLS = [
  {
    id: 'skill-briefing', name: 'Page briefer', version: 1,
    description: 'Turns the page you are reading into a one-screen brief with the gist, the numbers and the open questions.',
    prompt: 'Read the current webpage and produce a one-screen brief: gist, key numbers, open questions. Quote the page, never invent facts.',
    tools: [{ name: 'get_page_content', args: {} }, { name: 'text_stats', args: {} }],
    usePage: true
  },
  {
    id: 'skill-notes', name: 'Meeting notes', version: 1,
    description: 'Cleans up rough meeting notes into decisions, owners and follow-ups.',
    prompt: 'Turn the notes the user pastes into a short record: decisions, owners, follow-ups, open questions. Ask before inventing an owner.',
    tools: [{ name: 'current_time', args: {} }]
  },
  {
    id: 'skill-compare', name: 'Two-column compare', version: 1,
    description: 'Puts two options side by side on the same criteria and names the trade-off.',
    prompt: 'Compare the two options the user names on the same criteria. End with the trade-off in one sentence.',
    tools: [{ name: 'list_tools', args: {} }]
  }
];

const STORE = {
  base: BASE,
  dsList: DS_LIST,
  actionList: ACTIONS,
  chatTpaList: SCENARIOS,
  insightList: INSIGHT_LIST,
  urls: {},
  skillList: SKILLS,
  theme: 'light',
  hubLastView: 'chat',
  hubRailLabels: false,
  hubRailSide: 'left',
  'chatHistory_0': {
    currentId: 0,
    lastSessionId: 1,
    history: [
      { id: 0, name: `${day(0)}, 10:12`, records: [] },
      {
        id: 1, name: `${day(2)}, 21:40`, records: [
          { role: 'user', content: 'Summarise this in three bullets.', rtime: t(60 * 48) },
          {
            role: 'assistant', model: CHAT_MODEL, rtime: t(60 * 47),
            content: '- Sleepers are back because of policy, not profit.\n- A state operator carries the fixed costs.\n- Passengers care about one journey, not the carbon maths.',
            usage: { input: 1510, output: 52, total: 1562 }
          }
        ]
      }
    ]
  },
  'chatHistory_2': {
    currentId: 0,
    lastSessionId: 0,
    history: [{ id: 0, name: `${day(0)}, 10:26`, records: COMPARE_RECORDS }]
  },
  'chatHistory_4': {
    currentId: 0,
    lastSessionId: 0,
    history: [{ id: 0, name: `${day(0)}, 10:12`, records: CHAT_RECORDS }]
  }
};

/* ------------------------------------------------------------------ CDP plumbing */

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener('message', (e) => {
      const msg = JSON.parse(e.data);
      if (!msg.id || !this.pending.has(msg.id)) return;
      const { resolve, reject } = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      if (msg.error) reject(new Error(`${msg.error.message} ${JSON.stringify(msg.error.data || '')}`));
      else resolve(msg.result);
    });
  }

  send(method, params = {}, sessionId) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  async attach(targetId) {
    const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true });
    return sessionId;
  }
}

async function launch() {
  const profile = '/tmp/cllama-store-profile';
  fs.rmSync(profile, { recursive: true, force: true });
  fs.mkdirSync(profile, { recursive: true });
  const child = spawn(CHROME, [
    '--headless=new',
    `--user-data-dir=${profile}`,
    '--remote-debugging-port=0',
    '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', '--mute-audio',
    '--disable-gpu', '--force-color-profile=srgb',
    '--lang=en-US',
    `--load-extension=${ROOT}`, `--disable-extensions-except=${ROOT}`,
    '--window-size=1440,1000',
    'about:blank'
  ], {
    stdio: ['ignore', 'ignore', 'pipe'],
    env: { ...process.env, LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8', LANGUAGE: 'en_US.UTF-8' }
  });
  child.stderr.on('data', (d) => {
    const s = String(d);
    if (/ERROR|FATAL|CRASH/.test(s) && !/dbus|GlobalShortcuts|GPU|gpu/.test(s)) {
      console.log(`[chrome] ${s.trim().slice(0, 300)}`);
    }
  });

  const portFile = path.join(profile, 'DevToolsActivePort');
  let port = null;
  for (let i = 0; i < 200 && !port; i++) {
    await wait(100);
    try { port = parseInt(fs.readFileSync(portFile, 'utf8').split('\n')[0], 10) || null; } catch { /* not yet */ }
  }
  if (!port) throw new Error('Chrome did not start');
  const extId = crypto.createHash('sha256').update(ROOT).digest('hex').slice(0, 32)
    .split('').map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
  const ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });
  return { child, cdp: new Cdp(ws), extId };
}

const evalIn = async (cdp, session, expression, awaitPromise = true) => {
  const res = await cdp.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true, userGesture: true }, session);
  if (res.exceptionDetails) {
    throw new Error(`eval failed: ${res.exceptionDetails.exception?.description || res.exceptionDetails.text}`);
  }
  return res.result?.value;
};

async function waitFor(cdp, session, expression, timeoutMs = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      if (await evalIn(cdp, session, expression)) return true;
    } catch { /* context may still be loading */ }
    await wait(150);
  }
  throw new Error(`timeout waiting for: ${expression}`);
}

async function shoot(cdp, session, file) {
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png', fromSurface: true, captureBeyondViewport: false
  }, session);
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  console.log('shot', path.basename(file));
}

/* ------------------------------------------------------------------ capture */

async function seedViaPage(cdp, extId, store) {
  /* A bare extension page with no scripts of its own: extension pages get the
     storage API, and opening it before any real page means no page can race
     this write with its own built-in defaults. */
  const { targetId } = await cdp.send('Target.createTarget', {
    url: `chrome-extension://${extId}/tools/store-screens/seed.html`
  });
  const session = await cdp.attach(targetId);
  await cdp.send('Runtime.enable', {}, session);
  for (let i = 0; i < 40; i++) {
    try {
      if (await evalIn(cdp, session, 'typeof chrome.storage !== "undefined"', false)) break;
    } catch { /* still loading */ }
    await wait(150);
  }
  const expected = ['actionList', 'chatTpaList', 'dsList', 'insightList'];
  for (let attempt = 0; attempt < 3; attempt++) {
    await evalIn(cdp, session, `(async () => {
      await chrome.storage.local.clear();
      await chrome.storage.local.set(${JSON.stringify(store)});
      return 'seeded';
    })()`);
    const ok = await evalIn(cdp, session, `(async () => {
      const d = await chrome.storage.local.get(${JSON.stringify(expected)});
      return ${JSON.stringify(expected)}.every((key) => Array.isArray(d[key]) && d[key].length > 0);
    })()`);
    if (ok) {
      console.log('storage seeded before the first page opened');
      await cdp.send('Target.closeTarget', { targetId });
      return;
    }
    await wait(400);
  }
  throw new Error('storage seeding did not stick');

}

async function capture() {
  const { child, cdp, extId } = await launch();
  try {
    const hubUrl = `chrome-extension://${extId}/hub/hub.html`;
    /* Seed BEFORE the first extension page opens, so no page can race us with
       its built-in defaults (insightify rewrites actionList, cllama.js rewrites
       base when they are empty at load time). */
    await seedViaPage(cdp, extId, STORE);
    const { targetId } = await cdp.send('Target.createTarget', { url: hubUrl });
    const session = await cdp.attach(targetId);
    await cdp.send('Page.enable', {}, session);
    await cdp.send('Runtime.enable', {}, session);
    await waitFor(cdp, session, 'document.readyState === "complete"');
    await wait(2500);

    const lang = await evalIn(cdp, session, 'navigator.language + " / " + chrome.i18n.getUILanguage()');
    console.log('UI language:', lang);
    if (!/^en/i.test(String(lang).split('/')[1].trim())) {
      throw new Error(`UI is not English (${lang}) — check --lang / LANG env`);
    }


    const setViewport = (w, h) => cdp.send('Emulation.setDeviceMetricsOverride', {
      width: w, height: h, deviceScaleFactor: 2, mobile: false
    }, session);

    const cleanCss = `(() => {
      if (document.getElementById('store-shot-css')) return 'ok';
      const style = document.createElement('style');
      style.id = 'store-shot-css';
      /* the empty-state watermark is a decorative tiled image; it is not part
         of what the screenshot is meant to show */
      style.textContent = '.chat-container { background-image: none !important; }';
      document.head.appendChild(style);
      return 'ok';
    })()`;

    const open = async (url, { view = 'chat', pane = null } = {}) => {
      await cdp.send('Page.navigate', { url }, session);
      await waitFor(cdp, session, 'document.readyState === "complete"');
      await wait(2200);
      await evalIn(cdp, session, cleanCss);
      await evalIn(cdp, session, `(() => {
        const rail = document.querySelector('.rail__item[data-view="${view}"]');
        if (rail) rail.click();
        ${pane ? `const item = document.querySelector('.set-nav__item[data-pane="${pane}"]'); if (item) item.click();` : ''}
        return 'ok';
      })()`);
      await wait(900);
    };

    /* ---- chat (Article Q&A scenario) */
    await setViewport(430, 720);
    await open(`${hubUrl}?id=4`, { view: 'chat' });
    await wait(1200);
    await evalIn(cdp, session, `(async () => {
      const box = document.querySelector('.chat-container');
      for (let i = 0; i < 12; i++) { if (box) box.scrollTop = 0; await new Promise(r => setTimeout(r, 60)); }
      return box ? box.scrollTop : -1;
    })()`);
    await shoot(cdp, session, path.join(OUT, 'panel-chat.png'));

    /* ---- compare scenario */
    await open(`${hubUrl}?id=2`, { view: 'chat' });
    await wait(1200);
    await evalIn(cdp, session, `(async () => {
      const box = document.querySelector('.chat-container');
      for (let i = 0; i < 12; i++) { if (box) box.scrollTop = 0; await new Promise(r => setTimeout(r, 60)); }
      return box ? box.scrollTop : -1;
    })()`);
    await shoot(cdp, session, path.join(OUT, 'panel-compare.png'));

    /* ---- insight: newest card (Brief) expanded */
    await open(hubUrl, { view: 'insight' });
    const expanded = await evalIn(cdp, session, `(() => {
      const card = document.querySelector('#summaryList .summary-card');
      if (card && card.classList.contains('is-collapsed')) card.querySelector('.insight-toggle')?.click();
      const root = document.querySelector('.view--insight .insight-root');
      if (root) root.scrollTop = 0;
      return { name: card?.querySelector('.insight-recipe')?.textContent, url: card?.querySelector('.insight-open') ? 'has-link' : 'no-link' };
    })()`);
    if (expanded?.name !== 'Brief') console.warn('unexpected insight card:', expanded?.name);
    await wait(700);
    await shoot(cdp, session, path.join(OUT, 'panel-insight.png'));

    /* ---- settings panes */
    for (const [name, pane] of [
      ['providers', null],
      ['scenarios', 'scenarios'],
      ['skills', 'skills'],
      ['recipes', 'recipes'],
      ['runs', 'runs']
    ]) {
      await open(hubUrl, { view: 'settings', pane });
      await evalIn(cdp, session, `(() => {
        const body = document.querySelector('.view--settings .card-body');
        if (body) body.scrollTop = 0;
        document.querySelectorAll('.spane-hub').forEach(el => { el.scrollTop = 0; });
        return 'ok';
      })()`);
      await wait(500);
      await shoot(cdp, session, path.join(OUT, `panel-${name}.png`));
    }

    /* ---- the page behind the hero mockup (exact CSS size it is used at) */
    await setViewport(722, 596);
    await cdp.send('Page.navigate', { url: ARTICLE }, session);
    await waitFor(cdp, session, 'document.readyState === "complete"');
    await wait(600);
    await shoot(cdp, session, path.join(OUT, 'article.png'));

    /* ---- build the composed slides on the same browser */
    await compose(cdp);
  } finally {
    child.kill();
  }
}

/* ------------------------------------------------------------------ compose */

const dataUrl = (file) => `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;

const BRAND_LOGO = dataUrl(path.join(ROOT, 'logo', '96.png'));

const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.4l3.1 3.1 6.5-6.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const BASE_CSS = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1280px; height: 800px; }
  body {
    font-family: "Noto Sans", "Liberation Sans", sans-serif;
    color: #eef5f9;
    background:
      radial-gradient(920px 640px at 84% 10%, rgba(60, 165, 202, .30), transparent 66%),
      radial-gradient(760px 560px at 6% 96%, rgba(22, 96, 132, .42), transparent 70%),
      linear-gradient(158deg, #07141d 0%, #0b2331 52%, #061119 100%);
    overflow: hidden;
  }
  .grid {
    position: absolute; inset: 0;
    background-image:
      linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px);
    background-size: 56px 56px;
    -webkit-mask-image: radial-gradient(78% 82% at 52% 26%, #000 30%, transparent 100%);
    mask-image: radial-gradient(78% 82% at 52% 26%, #000 30%, transparent 100%);
    opacity: .55;
  }
  .vignette { position: absolute; inset: 0; box-shadow: inset 0 0 220px rgba(0, 0, 0, .62); }
  .brand { position: absolute; display: flex; align-items: center; gap: 12px; }
  .brand img { width: 34px; height: 34px; border-radius: 9px; }
  .brand .name { font-size: 21px; font-weight: 700; letter-spacing: -.015em; }
  .brand .rule { width: 1px; height: 20px; background: rgba(255,255,255,.22); margin: 0 4px; }
  .brand .tag { font-size: 12.5px; letter-spacing: .12em; text-transform: uppercase; color: #8fa9b9; }
  h1 { font-size: 46px; line-height: 1.12; font-weight: 700; letter-spacing: -.022em; }
  h1 .accent { color: #6cc4e6; }
  .sub { font-size: 18px; line-height: 1.55; color: #a9c0ce; }
  .points { list-style: none; display: flex; flex-direction: column; gap: 14px; }
  .points li { display: flex; align-items: flex-start; gap: 11px; font-size: 15.5px; line-height: 1.45; color: #cfe0ea; }
  .points .tick {
    flex: none; width: 21px; height: 21px; margin-top: 1px; border-radius: 50%;
    background: rgba(108, 196, 230, .16); color: #7fd0ee;
    display: flex; align-items: center; justify-content: center;
  }
  .points .tick svg { width: 13px; height: 13px; }
  .shot {
    position: absolute; border-radius: 18px; overflow: hidden; background: #fff;
    box-shadow: 0 46px 90px -24px rgba(0, 0, 0, .78), 0 0 0 1px rgba(255, 255, 255, .13), 0 12px 34px rgba(0, 0, 0, .4);
  }
  .shot img { display: block; width: 100%; }
  .glow {
    position: absolute; border-radius: 50%; filter: blur(80px);
    background: radial-gradient(circle, rgba(96, 190, 224, .35), transparent 68%);
  }
  .hero-window {
    position: absolute; left: 64px; top: 184px; width: 1152px;
    border-radius: 16px 16px 0 0; overflow: hidden;
    box-shadow: 0 50px 100px -20px rgba(0, 0, 0, .8), 0 0 0 1px rgba(255, 255, 255, .14);
  }
  .chrome {
    height: 38px; background: #0d1a23; display: flex; align-items: flex-end; gap: 10px;
    padding: 0 14px; border-bottom: 1px solid rgba(255,255,255,.06);
  }
  .dots { display: flex; gap: 6px; align-items: center; padding-bottom: 14px; }
  .dots i { width: 8px; height: 8px; border-radius: 50%; display: block; }
  .dots i:nth-child(1) { background: #e2685f; }
  .dots i:nth-child(2) { background: #e2b04a; }
  .dots i:nth-child(3) { background: #55b768; }
  .tab {
    height: 28px; background: #12232e; color: #c2d4de; font-size: 11px;
    display: flex; align-items: center; gap: 7px; padding: 0 14px; border-radius: 8px 8px 0 0;
  }
  .tab .dot { width: 9px; height: 9px; border-radius: 3px; background: #6cc4e6; }
  .url {
    flex: 1; height: 22px; margin: 0 8px 8px; border-radius: 7px; background: #091219;
    color: #7e97a6; font-size: 10.5px; display: flex; align-items: center; gap: 7px; padding: 0 10px;
  }
  .url .lock { width: 8px; height: 9px; border: 1px solid #7e97a6; border-radius: 2px; }
  .hero-body { display: flex; height: 596px; background: #fbfaf7; }
  .hero-body .page { width: 722px; height: 596px; object-fit: cover; object-position: top left; }
  .hero-body .panel { width: 430px; height: 596px; object-fit: cover; object-position: top left; border-left: 1px solid rgba(13,34,49,.16); }
`;

const BRAND = (top = 44) => `
  <div class="brand" style="left:64px; top:${top}px">
    <img src="${BRAND_LOGO}" alt="">
    <span class="name">cllama</span>
    <span class="rule"></span>
    <span class="tag">AI sidebar for any page</span>
  </div>`;

const points = (items) => `<ul class="points">${items.map((text) => `<li><span class="tick">${CHECK}</span><span>${text}</span></li>`).join('')}</ul>`;

function featureSlide({ title, sub, bullets, panel }) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${BASE_CSS}
    .copy { position: absolute; left: 70px; top: 118px; width: 560px; }
    .copy h1 { margin-bottom: 22px; }
    .copy .sub { margin-bottom: 30px; }
    .feature-shot { left: 744px; top: 7px; width: 470px; height: 786px; }
    .feature-shot img { width: 470px; }
    .feature-glow { left: 760px; top: 220px; width: 470px; height: 400px; }
    .copy { width: 600px; }
  </style></head><body>
    <div class="grid"></div>
    ${BRAND(46)}
    <div class="glow feature-glow"></div>
    <div class="copy">
      <h1>${title}</h1>
      <p class="sub">${sub}</p>
      ${points(bullets)}
    </div>
    <div class="shot feature-shot"><img src="${dataUrl(path.join(OUT, panel))}" alt=""></div>
    <div class="vignette"></div>
  </body></html>`;
}

function heroSlide({ title, sub, panel }) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${BASE_CSS}
    h1 { font-size: 39px; }
    .hero-sub { position: absolute; left: 66px; top: 136px; width: 900px; font-size: 16.5px; }
  </style></head><body>
    <div class="grid"></div>
    ${BRAND(40)}
    <h1 style="position:absolute;left:64px;top:82px;width:1100px">${title}</h1>
    <p class="sub hero-sub">${sub}</p>
    <div class="hero-window">
      <div class="chrome">
        <div class="dots"><i></i><i></i><i></i></div>
        <div class="tab"><span class="dot"></span>The Quiet Return of the Night Train</div>
        <div class="url"><span class="lock"></span>fieldnotes.example/2026/night-trains</div>
      </div>
      <div class="hero-body">
        <img class="page" src="${dataUrl(path.join(OUT, 'article.png'))}" alt="">
        <img class="panel" src="${dataUrl(path.join(OUT, panel))}" alt="">
      </div>
    </div>
    <div class="vignette"></div>
  </body></html>`;
}

function buildSlides() {
  return [
  {
    file: '01-insight-sidebar.png',
    html: heroSlide({
      title: 'Understand any page, <span class="accent">in one click.</span>',
      sub: 'cllama reads the article, report or thread you are on and writes a structured brief in your sidebar.',
      panel: 'panel-insight.png'
    })
  },
  {
    file: '04-insight-recipes.png',
    html: featureSlide({
      title: 'Insight recipes, <span class="accent">not just summaries.</span>',
      sub: 'Run a recipe on the page — or on the text you selected — and keep each answer as a card you can reopen, copy or export.',
      bullets: [
        'Built-in recipes, or write your own prompt',
        'Works on the whole page or just a selection',
        'Every card keeps its source link and timestamp'
      ],
      panel: 'panel-insight.png'
    })
  },
  {
    file: '02-chat-with-page.png',
    html: featureSlide({
      title: 'Ask your page <span class="accent">anything.</span>',
      sub: 'Chat with what you are reading. Answers stay grounded in the text, and every reply shows what it cost in tokens.',
      bullets: [
        'No copy-paste: the page is already the context',
        'Follow-up questions keep the thread',
        'Streaming answers you can stop mid-sentence'
      ],
      panel: 'panel-chat.png'
    })
  },
  {
    file: '03-compare-scenes.png',
    html: featureSlide({
      title: 'Two perspectives, <span class="accent">one question.</span>',
      sub: 'Give a scene its own characters and each one answers independently — a researcher and a critic, a buyer and a sceptic.',
      bullets: [
        'Compare mode answers every character in turn',
        'Roundtable mode lets a judge pick the next voice',
        'Each character can use its own model and prompt'
      ],
      panel: 'panel-compare.png'
    })
  },
  {
    file: '05-your-models.png',
    html: featureSlide({
      title: 'Your models, <span class="accent">your keys.</span>',
      sub: 'OpenAI, Gemini, Claude, OpenRouter or a local Ollama — several providers side by side, no account required.',
      bullets: [
        'Bring your own API key — no proxy, no markup',
        'Keep a default model and override it per scene',
        'Run fully local with Ollama on your own machine'
      ],
      panel: 'panel-providers.png'
    })
  },
  {
    file: '06-skills.png',
    html: featureSlide({
      title: 'Skills that <span class="accent">do the work.</span>',
      sub: 'Give a Skill its own instructions and tools — page reading, web fetches, MCP servers — and call it with a slash.',
      bullets: [
        'Bind tools to a Skill, never to the whole chat',
        'MCP servers plug in over Streamable HTTP',
        'Every tool call is confirmed and logged'
      ],
      panel: 'panel-skills.png'
    })
  },
  {
    file: '07-scenes.png',
    html: featureSlide({
      title: 'Scenes for <span class="accent">every job.</span>',
      sub: 'Keep reusable scenes next to your chats: a review panel, a reading group, a debate — each with its own mode and characters.',
      bullets: [
        'Duplicate a scene to try another reply mode',
        'Characters carry their own standing instructions',
        'Conversations stay with the scene they belong to'
      ],
      panel: 'panel-scenarios.png'
    })
  }
  ];
}

/**
 * Downscale the composed 2x slides into the store dimensions (1280x800,
 * 8-bit RGB, no alpha) and copy them into doc/store.
 */
function finalize() {
  fs.mkdirSync(FINAL, { recursive: true });
  const script = `
from PIL import Image
import os, sys
src_dir, dst_dir = sys.argv[1], sys.argv[2]
for name in sys.argv[3:]:
    im = Image.open(os.path.join(src_dir, name)).convert('RGB')
    im = im.resize((1280, 800), Image.LANCZOS)
    im.save(os.path.join(dst_dir, name), 'PNG', optimize=True)
    print('final', name, im.size, im.mode)
`;
  const names = buildSlides().map((slide) => slide.file);
  const out = spawnSync('python3', ['-c', script, COMPOSED, FINAL, ...names], { encoding: 'utf8' });
  if (out.status !== 0) throw new Error(out.stderr || 'finalize failed');
  process.stdout.write(out.stdout);
}

async function compose(cdp) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const session = await cdp.attach(targetId);
  await cdp.send('Page.enable', {}, session);
  await cdp.send('Runtime.enable', {}, session);
  await cdp.send('Network.enable', {}, session);
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true }, session);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1280, height: 800, deviceScaleFactor: 2, mobile: false
  }, session);

  for (const stale of fs.readdirSync(COMPOSED)) {
    if (stale.endsWith('.png')) fs.unlinkSync(path.join(COMPOSED, stale));
  }

  for (const slide of buildSlides()) {
    const file = path.join(OUT, `slide-${slide.file.replace(/\.png$/, '.html')}`);
    fs.writeFileSync(file, slide.html);
    await cdp.send('Page.navigate', { url: `file://${file}?v=${Date.now()}` }, session);
    await waitFor(cdp, session, 'document.readyState === "complete" && [...document.images].every(i => i.complete)');
    await wait(350);
    await shoot(cdp, session, path.join(COMPOSED, slide.file));
  }
}

/* ------------------------------------------------------------------ entry */

if (MODE === 'capture' || MODE === 'all') {
  await capture();
  finalize();
} else if (MODE === 'compose') {
  const { child, cdp } = await launch();
  try {
    await compose(cdp);
  } finally {
    child.kill();
  }
  finalize();
} else if (MODE === 'finalize') {
  finalize();
} else {
  throw new Error(`unknown mode: ${MODE} (use capture | compose | finalize | all)`);
}
