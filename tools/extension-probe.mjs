// Load the REAL unpacked extension in headless Chromium and verify the hub by
// actually driving it: console errors, layout metrics, per-view screenshots.
// See memory/reference_prototype_screenshots + AGENTS.md for the pitfalls
// (extension id = sha256(absPath) mapped to a-p, use mobile:false, do NOT
//  trust the first chrome-extension:// id in /json/list).
// usage: CHROME_PATH=<chrome> node tools/extension-probe.mjs /mnt/agent/cllama [wide]
// Load the real unpacked extension in headless Chrome, open hub/hub.html, and
// report console errors + layout diagnostics + screenshots for each view.
// usage: node /tmp/ax-ext-probe.mjs <ext-root> [wide]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(process.argv[2] || '/mnt/agent/cllama');
const WIDE = process.argv[3] === 'wide';
const W = WIDE ? 900 : 400, H = WIDE ? 700 : 800;
const chrome = process.env.CHROME_PATH || '/home/apollo/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const profile = '/tmp/cllama-ext-profile';
const TAG = WIDE ? 'wide' : 'narrow';

fs.rmSync(profile, { recursive: true, force: true });
fs.mkdirSync(profile, { recursive: true });
const portFile = path.join(profile, 'DevToolsActivePort');
const child = spawn(chrome, [
  '--headless=new', `--user-data-dir=${profile}`, '--remote-debugging-port=0',
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
  `--load-extension=${ROOT}`, `--disable-extensions-except=${ROOT}`,
  `--window-size=${W},${H}`, 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
child.stderr.on('data', (d) => { const s = String(d); if (/ERROR|FATAL/.test(s)) console.log(`[chrome] ${s.trim().slice(0, 300)}`); });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let debugPort = null;
  for (let i = 0; i < 200 && !debugPort; i++) { await wait(100); try { debugPort = parseInt(fs.readFileSync(portFile, 'utf8').split('\n')[0], 10) || null; } catch { /* not yet */ } }
  if (!debugPort) throw new Error('Chrome did not start');

  // the id of an unpacked extension is derived from its absolute path
  const { createHash } = await import('node:crypto');
  const extId = createHash('sha256').update(ROOT).digest('hex').slice(0, 32).split('').map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
  console.log(`extId: ${extId} (from path hash)`);
  const ver = await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json();
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
  let id = 0; const pend = new Map(); const logs = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      logs.push('EXCEPTION: ' + ((d.exception?.description || d.text) + (d.stackTrace ? ` @ ${d.stackTrace.callFrames[0]?.url}:${d.stackTrace.callFrames[0]?.lineNumber}` : '')).split('\n').slice(0, 3).join(' | '));
    } else if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) {
      logs.push(`console.${m.params.type}: ` + m.params.args.map((a) => a.value !== undefined ? JSON.stringify(a.value) : (a.description || '')).join(' ').split('\n').slice(0, 2).join(' | '));
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((r) => { const i = ++id; pend.set(i, (m) => { if (m.error) console.log(`[cdp error] ${method}: ${JSON.stringify(m.error).slice(0, 200)}`); r(m); }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  const { result: { targetId } } = await send('Target.createTarget', { url: `chrome-extension://${extId}/hub/hub.html` });
  const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
  const S = async (m, p) => (await send(m, p, sessionId)).result;
  await S('Page.enable'); await S('Runtime.enable');
  await S('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W < 600 });

  const EVAL = (expr) => S('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }).then((r) => {
    const out = r.result || {};
    if (out.exceptionDetails) return 'EVAL-EXC: ' + (out.exceptionDetails.exception?.description || out.exceptionDetails.text).split('\n')[0];
    if (out.subtype === 'error') return 'EVAL-ERR: ' + (out.description || '').split('\n')[0];
    return out.value;
  });
  const SHOT = (name) => S('Page.captureScreenshot', { format: 'png' }).then((r) => { const data = r.data ?? r.result?.data; if (!data) { console.log('SHOT FAILED ' + name + ': ' + JSON.stringify(r).slice(0, 200)); return; } fs.writeFileSync(`/tmp/hub-${name}-${TAG}.png`, Buffer.from(data, 'base64')); console.log(`shot: /tmp/hub-${name}-${TAG}.png`); });

  await wait(3000);
  await EVAL(`(async () => {
    const now = Date.now();
    await chrome.storage.local.set({
      base: { dsId: 'ds1', temperature: 0.7, judgeService: 'ds1' },
      dsList: [{ id: 'ds1', service: 'Ollama', apiUrl: 'http://127.0.0.1:11434', modelName: 'qwen3:4b', modelType: 'text', multimodal: false, supportsTools: true, createdAt: now }],
    });
    location.reload();
    return 'ok';
  })()`);
  await wait(3000);

  const DIAG = `(() => {
    const r = (el) => el ? el.getBoundingClientRect() : null;
    const sendBtn = document.getElementById('sendBtn');
    const rail = document.querySelector('.rail');
    const card = document.querySelector('.view--settings .card');
    const cardBody = document.querySelector('.view--settings .card-body');
    return {
      views: [...document.querySelectorAll('.view')].map(v => ({ v: v.dataset.view, hidden: v.hidden, h: Math.round(r(v)?.height || 0) })),
      sidepanes: [...document.querySelectorAll('.sidepane')].map(p => ({ side: p.dataset.side, hidden: p.hidden })),
      hubTitle: document.querySelector('.hub-bar__title')?.textContent,
      chat: {
        msgs: document.getElementById('messages')?.childElementCount,
        cat: document.getElementById('chatCategory') ? document.getElementById('chatCategory').options.length : -1,
        records: document.getElementById('chat_records')?.childElementCount,
        sendBtn: sendBtn ? { top: Math.round(r(sendBtn).top), bottom: Math.round(r(sendBtn).bottom), w: Math.round(r(sendBtn).width), visible: r(sendBtn).height > 0 } : null,
        railTop: rail ? Math.round(r(rail).top) : null,
        composer: (() => { const c = document.querySelector('.input-container'); return c ? { bottom: Math.round(r(c).bottom) } : null; })(),
        functionBar: (() => { const c = document.querySelector('.function-bar'); return c ? { bottom: Math.round(r(c).bottom), right: Math.round(r(c).right) } : null; })(),
        skillsReady: typeof window.buildSkillVariant === 'function',
        skillPickerBtns: document.querySelectorAll('#skillToolbar .btn, #skillToolbar button').length,
      },
      insight: {
        actions: document.getElementById('actions') ? { n: document.getElementById('actions').childElementCount, html: document.getElementById('actions').innerHTML.slice(0, 120) } : null,
        summary: document.getElementById('summaryList')?.childElementCount,
        pagebar: document.getElementById('insightPageTitle')?.textContent,
        insightVisible: !document.querySelector('.view--insight')?.hidden,
      },
      settings: {
        cardBodyH: cardBody ? Math.round(r(cardBody).height) : null,
        cardBodyScroll: cardBody ? cardBody.scrollHeight : null,
        navTabsHidden: (() => { const t = document.querySelector('.view--settings .nav-tabs'); return t ? getComputedStyle(t).display === 'none' : null; })(),
        providers: document.getElementById('apiProviderList')?.childElementCount,
        providerText: (document.getElementById('apiProviderList')?.textContent || '').slice(0, 80),
        judgeSelect: !!document.getElementById('judgeService'),
        setNavVisible: (() => { const n = document.querySelector('.sidepane[data-side="settings"] .set-nav'); if (!n) return false; const rr = r(n); return rr.width > 0 && rr.height > 0; })(),
        setNavItems: document.querySelectorAll('.sidepane[data-side="settings"] .set-nav__item').length,
        skillsPane: !!document.querySelector('.spane-hub[data-pane="skills"]'),
        skillsPaneChildren: document.querySelector('.spane-hub[data-pane="skills"]')?.childElementCount,
        activeTab: document.querySelector('.view--settings .nav-tabs .active')?.id,
      },
      theme: document.documentElement.getAttribute('data-bs-theme'),
      bodyOverflow: getComputedStyle(document.body).overflow,
      docH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
      rail: rail ? { pos: getComputedStyle(rail).position, top: Math.round(r(rail).top), h: Math.round(r(rail).height) } : null,
      railOffsetParent: rail ? rail.offsetParent?.tagName : null,
      /* the view shortcuts: exactly one group visible, the current page lit */
      railSubs: {
        groups: [...document.querySelectorAll('.rail__subs[data-rail-view]')].map(g => ({ v: g.dataset.railView, hidden: g.hidden, n: g.childElementCount, h: Math.round(r(g)?.height || 0) })),
        active: (() => { const b = document.querySelector('.rail__sub[aria-current="page"]'); return b ? (b.dataset.openInsight || b.dataset.openChat || b.dataset.openPane || b.dataset.openTabpane || 'sessions') : null; })(),
        view: document.querySelector('.view:not([hidden])')?.dataset.view || null,
        drawer: document.documentElement.classList.contains('ax-side-open'),
      },
    };
  })()`;

  // ---- chat view
  console.log('--- CHAT ' + JSON.stringify(await EVAL(DIAG), null, 1));
  await SHOT('chat');
  logs.length = 0;

  // ---- insight view (click its rail button)
  await EVAL(`(() => { document.querySelector('.rail__item[data-view="insight"]').click(); return 'ok'; })()`);
  await wait(600);
  console.log('--- INSIGHT ' + JSON.stringify(await EVAL(DIAG), null, 1));
  await SHOT('insight');
  logs.length = 0;

  // ---- settings view
  await EVAL(`(() => { document.querySelector('.rail__item[data-view="settings"]').click(); return 'ok'; })()`);
  await wait(600);
  console.log('--- SETTINGS ' + JSON.stringify(await EVAL(DIAG), null, 1));
  await SHOT('settings');
  logs.length = 0;

  // ---- settings drawer → a chat page (cross-view link; the page itself lives
  //      in the chat view since 2026-12, so landing there is correct)
  await EVAL(`(() => { const it = document.querySelector('.set-nav__item[data-open-chat="skills"]'); if (it) it.click(); return it ? 'clicked' : 'NOT FOUND'; })()`);
  await wait(700);
  console.log('--- DRAWER/CHAT-SKILLS ' + JSON.stringify(await EVAL(`(() => {
    const view = document.querySelector('.view:not([hidden])');
    const pane = view?.querySelector('.spane-hub[data-pane="skills"]');
    const tabc = document.getElementById('nav-tabContent');
    return { view: view?.dataset.view, paneHidden: pane?.hidden, tabHidden: tabc?.hidden,
      paneH: pane ? Math.round(pane.getBoundingClientRect().height) : null,
      addSkillBtn: !!document.getElementById('b_add_skill'), mcpList: document.getElementById('mcpList')?.childElementCount, runList: !!document.getElementById('skillRunFilters') };
  })()`), null, 1));
  await SHOT('skills');

  /* the shared import-preview modal was lifted to body level: it must open even
     while a chat page (not a settings tab) is on screen */
  await EVAL(`(() => { bootstrap.Modal.getOrCreateInstance(document.getElementById('importPreviewModal')).show(); return 'ok'; })()`);
  await wait(400);
  console.log('--- IMPORT-PREVIEW (from a chat page) ' + JSON.stringify(await EVAL(`(() => {
    const m = document.getElementById('importPreviewModal');
    const r = m?.getBoundingClientRect();
    return { open: !!m && m.classList.contains('show'), h: r ? Math.round(r.height) : 0, parent: m?.parentElement?.tagName || null };
  })()`), null, 1));
  await EVAL(`(() => { const m = document.getElementById('importPreviewModal'); if (m) bootstrap.Modal.getOrCreateInstance(m).hide(); return 'ok'; })()`);
  await wait(400);

  // ---- the rail's view shortcuts (wide only): insight page, settings tab, sessions
  await EVAL(`(() => {
    const b = document.querySelector('.rail__item[data-view="insight"]'); if (b) b.click();
    return 'ok';
  })()`);
  await wait(400);
  await EVAL(`(() => { const b = document.querySelector('.rail__sub[data-open-insight="recipes"]'); if (b) b.click(); return b ? 'clicked' : 'NO SHORTCUT'; })()`);
  await wait(600);
  console.log('--- RAIL/INSIGHT-RECIPES ' + JSON.stringify(await EVAL(`(() => {
    const pane = document.querySelector('.view--insight .spane-hub[data-pane="recipes"]');
    return {
      view: document.querySelector('.view:not([hidden])')?.dataset.view,
      groupHidden: document.querySelector('.rail__subs[data-rail-view="insight"]')?.hidden,
      active: document.querySelector('.rail__sub[aria-current="page"]')?.dataset.openInsight || null,
      paneHidden: pane?.hidden,
      paneH: pane ? Math.round(pane.getBoundingClientRect().height) : null,
      list: document.getElementById('ra-config-list')?.childElementCount,
      tabContentHidden: document.getElementById('nav-tabContent')?.hidden,
    };
  })()`), null, 1));
  await SHOT('rail-insight-recipes');
  /* the recipes page moved into the insight view with its modal: it must still
     pop up (bootstrap cannot show a modal inside a display:none ancestor) */
  await EVAL(`(() => { const b = document.getElementById('ra-add-config-btn'); if (b) b.click(); return 'ok'; })()`);
  await wait(500);
  console.log('--- RAIL/INSIGHT-RECIPES-MODAL ' + JSON.stringify(await EVAL(`(() => {
    const m = document.getElementById('ra-addConfigModal');
    const r = m?.getBoundingClientRect();
    return { open: !!m && m.classList.contains('show'), h: r ? Math.round(r.height) : 0, bodyLocked: document.body.classList.contains('modal-open') };
  })()`), null, 1));
  await EVAL(`(() => { const m = document.getElementById('ra-addConfigModal'); if (m) bootstrap.Modal.getOrCreateInstance(m).hide(); return 'ok'; })()`);
  await wait(400);
  await EVAL(`(() => { const b = document.querySelector('.view--insight [data-pane-back]'); if (b) b.click(); return 'ok'; })()`);
  await wait(400);
  console.log('--- RAIL/INSIGHT-BACK ' + JSON.stringify(await EVAL(`(() => ({
    view: document.querySelector('.view:not([hidden])')?.dataset.view,
    rootHidden: document.querySelector('.view--insight .insight-root')?.hidden,
    active: document.querySelector('.rail__sub[aria-current="page"]')?.dataset.openInsight || null,
  }))()`), null, 1));

  await EVAL(`(() => { const b = document.querySelector('.rail__item[data-view="settings"]'); if (b) b.click(); return 'ok'; })()`);
  await wait(400);
  await EVAL(`(() => { const b = document.querySelector('.rail__sub[data-open-tabpane="export-tab"]'); if (b) b.click(); return b ? 'clicked' : 'NO SHORTCUT'; })()`);
  await wait(500);
  console.log('--- RAIL/SETTINGS-TAB ' + JSON.stringify(await EVAL(`(() => ({
    view: document.querySelector('.view:not([hidden])')?.dataset.view,
    activeTab: document.querySelector('.view--settings .nav-tabs .active')?.id,
    activeSub: document.querySelector('.rail__sub[aria-current="page"]')?.dataset.openTabpane || null,
    groupHidden: document.querySelector('.rail__subs[data-rail-view="settings"]')?.hidden,
  }))()`), null, 1));

  await EVAL(`(() => { const b = document.querySelector('.rail__sub[data-open-sessions]'); if (b) b.click(); return b ? 'clicked' : 'NO SHORTCUT'; })()`);
  await wait(500);
  console.log('--- RAIL/SESSIONS ' + JSON.stringify(await EVAL(`(() => ({
    view: document.querySelector('.view:not([hidden])')?.dataset.view,
    drawer: document.documentElement.classList.contains('ax-side-open'),
    rows: document.getElementById('chat_records')?.childElementCount,
  }))()`), null, 1));

  /* every chat page must stay inside the chat view: the rail keeps the chat
     group, the clicked icon stays lit and the composer steps aside */
  for (const page of ['scenarios', 'skills', 'mcp', 'runs']) {
    await EVAL(`(() => { const b = document.querySelector('.rail__sub[data-open-chat="${page}"]'); if (b) b.click(); return b ? 'clicked' : 'NO SHORTCUT'; })()`);
    await wait(600);
    console.log('--- RAIL/CHAT-' + page.toUpperCase() + ' ' + JSON.stringify(await EVAL(`(() => {
      const view = document.querySelector('.view:not([hidden])');
      const pane = view?.querySelector('.spane-hub[data-pane="${page}"]');
      return {
        view: view?.dataset.view,
        groupHidden: document.querySelector('.rail__subs[data-rail-view="chat"]')?.hidden,
        active: document.querySelector('.rail__sub[aria-current="page"]')?.dataset.openChat || null,
        paneHidden: pane?.hidden,
        paneH: pane ? Math.round(pane.getBoundingClientRect().height) : null,
        rootHidden: view?.querySelector('.chat-root')?.hidden,
        title: document.querySelector('.hub-bar__title')?.textContent,
        switcherHidden: document.getElementById('hubScenario')?.hidden,
      };
    })()`), null, 1));
    if (page === 'skills') await SHOT('rail-chat-skills');
    await EVAL(`(() => { const b = document.querySelector('.view--chat [data-pane-back]'); if (b) b.click(); return 'ok'; })()`);
    await wait(400);
    console.log('--- RAIL/CHAT-BACK ' + JSON.stringify(await EVAL(`(() => ({
      view: document.querySelector('.view:not([hidden])')?.dataset.view,
      rootHidden: document.querySelector('.view--chat .chat-root')?.hidden,
      active: document.querySelector('.rail__sub[aria-current="page"]')?.dataset.openChat || null,
    }))()`), null, 1));
  }

  /* an old bookmark (#view-settings/skills) must land on the owning view */
  await EVAL(`(() => { location.hash = '#view-settings/skills'; return 'ok'; })()`);
  await wait(800);
  console.log('--- LEGACY-HASH ' + JSON.stringify(await EVAL(`(() => ({
    view: document.querySelector('.view:not([hidden])')?.dataset.view,
    active: document.querySelector('.rail__sub[aria-current="page"]')?.dataset.openChat || null,
    paneHidden: document.querySelector('.view--chat .spane-hub[data-pane="skills"]')?.hidden,
  }))()`), null, 1));

  console.log('--- console errors: ' + (logs.length ? '\n' + [...new Set(logs)].join('\n') : 'none'));
} finally {
  child.kill();
}
