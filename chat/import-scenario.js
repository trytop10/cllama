import { i18n, DB_KEY } from '../js/cllama.js';
import { browser } from '../js/browser.mjs';

const sourceLink = document.getElementById('sourceLink');
const conflict = document.getElementById('conflict');
const overwrite = document.getElementById('overwrite');
const kindEl = document.getElementById('kind');
const nameEl = document.getElementById('name');
const promptEl = document.getElementById('prompt');
const promptWrap = document.getElementById('promptWrap');
const charactersEl = document.getElementById('characters');
const charactersWrap = document.getElementById('charactersWrap');
const descriptionEl = document.getElementById('description');
const descriptionWrap = document.getElementById('descriptionWrap');
const itemUrlEl = document.getElementById('itemUrl');
const urlWrap = document.getElementById('urlWrap');
const sampleEl = document.getElementById('sample');
const sampleWrap = document.getElementById('sampleWrap');
const errorEl = document.getElementById('error');
const formState = document.getElementById('formState');
const doneState = document.getElementById('doneState');
const doneText = document.getElementById('doneText');
const confirmBtn = document.getElementById('confirm');
const cancelBtn = document.getElementById('cancel');
const openManagerBtn = document.getElementById('openManager');

let pendingImport = null;
let lastKind = 'scenario';

const msg = (key, fallback) => browser.i18n.getMessage(key) || fallback;

function sendMessage(message) {
    return new Promise((resolve) => {
        try {
            browser.runtime.sendMessage(message, (response) => {
                void browser.runtime.lastError;
                resolve(response || { ok: false, message: msg('shareImportFail', 'Import failed.') });
            });
        } catch (err) {
            resolve({ ok: false, message: String(err?.message || err) });
        }
    });
}

function showDone(text, allowManager) {
    formState.hidden = true;
    doneState.hidden = false;
    doneText.textContent = text;
    openManagerBtn.hidden = !allowManager;
}

async function finish(ok, status) {
    if (!pendingImport) return;
    const current = pendingImport;
    pendingImport = null;
    try {
        browser.runtime.sendMessage({
            action: 'cllama.importConfirmed',
            importId: current.id,
            tabId: current.tabId,
            ok,
            status
        }, () => { void browser.runtime.lastError; });
    } catch (_) { /* the website tab may be gone */ }
}

confirmBtn.addEventListener('click', async () => {
    if (!pendingImport) return;
    confirmBtn.disabled = true;
    errorEl.hidden = true;
    const res = await sendMessage({
        action: 'cllama.applyScenarioImport',
        importId: pendingImport.id,
        overwrite: overwrite.checked
    });
    if (!res.ok) {
        errorEl.textContent = res.exists
            ? msg('shareImportConflict', 'An item with this name already exists. Tick "overwrite" to replace it.')
            : (res.code === 'needsJudge' || res.error === 'needsJudge')
                ? msg('judgeModelMissing', 'Configure a default judge model first.')
                : (res.message || msg('shareImportFail', 'Import failed.'));
        errorEl.hidden = false;
        if (res.exists) conflict.hidden = false;
        confirmBtn.disabled = false;
        return;
    }
    await finish(true, res.status || 'created');
    showDone(msg('shareImportSuccessGeneric', 'Imported'), true);
    confirmBtn.disabled = false;
});

cancelBtn.addEventListener('click', async () => {
    const current = pendingImport;
    if (current) {
        await sendMessage({ action: 'cllama.cancelScenarioImport', importId: current.id });
    }
    await finish(false, 'cancelled');
    showDone(msg('shareImportCanceled', 'Import cancelled'), true);
});

openManagerBtn.addEventListener('click', () => {
    const page = lastKind === 'scenario'
        ? 'chat/aidirector.html'
        : lastKind === 'recipe'
            ? 'insightify/actions.html'
            : 'chat/skills.html';
    try {
        browser.tabs.create({ url: browser.runtime.getURL(page) });
    } catch (_) { /* ignore */ }
});

async function init() {
    i18n();
    const wanted = new URLSearchParams(window.location.search).get('import');
    const data = await browser.storage.local.get(DB_KEY.pendingScenarioImport);
    const pending = data[DB_KEY.pendingScenarioImport];
    if (!pending || pending.status !== 'pending' || (wanted && String(pending.id) !== String(wanted))) {
        showDone(msg('shareImportNoPending', 'No pending import.'), true);
        return;
    }
    pendingImport = pending;
    const item = pending.item;
    lastKind = item.kind || pending.kind || 'scenario';
    kindEl.textContent = lastKind;
    nameEl.textContent = item.name;
    promptEl.textContent = item.prompt || '';
    promptWrap.hidden = !item.prompt;
    const characters = Array.isArray(item.characters) ? item.characters : [];
    charactersWrap.hidden = characters.length === 0;
    charactersEl.textContent = '';
    characters.forEach((character) => {
        const box = document.createElement('div');
        box.className = 'character-preview';
        const title = document.createElement('div');
        title.className = 'character-preview-name';
        title.textContent = character.name || '';
        const prompt = document.createElement('pre');
        prompt.textContent = character.prompt || '';
        box.append(title, prompt);
        charactersEl.appendChild(box);
    });
    descriptionEl.textContent = item.description || '';
    descriptionWrap.hidden = !item.description;
    itemUrlEl.textContent = item.url || '';
    urlWrap.hidden = !item.url;
    sampleEl.textContent = item.sample || '';
    sampleWrap.hidden = !item.sample;
    errorEl.hidden = true;
    overwrite.checked = false;
    conflict.hidden = pending.existing !== true;

    const sourceUrl = pending.source?.pageUrl || '';
    if (sourceUrl) {
        sourceLink.href = sourceUrl;
        sourceLink.textContent = sourceUrl;
    } else {
        sourceLink.removeAttribute('href');
        sourceLink.textContent = item.title || item.name;
    }
}

init().catch((err) => {
    showDone(String(err?.message || err), false);
});

// If this page is already open in a side panel, a new website import can be
// routed here (no user gesture is needed for an already-open panel).
browser.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action !== 'cllama.showPendingImport' || !request.pending) return false;
    if (document.visibilityState !== 'visible') return false;
    const id = String(request.pending.id || '');
    if (!id) return false;
    window.location.replace(`import-scenario.html?import=${encodeURIComponent(id)}`);
    sendResponse({ shown: true });
    return true;
});
