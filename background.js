import { DB_KEY, loadDefaultActions, applyArtifact } from './js/cllama.js';
import { browser, isFirefox } from './js/browser.mjs';
import { handleViewerMessage } from './js/viewer-bridge.mjs';
import { isAllowedOrigin, normalizeShareItem, isOversized } from './js/share-import.mjs';

const INSIGHT_MENU_ID = 'cllama-insight';
const INSIGHT_ACTION_PREFIX = 'cllama-insight-action-';

let actionList = [];

/**
 * Open the insight sidebar (Firefox sidebar / Chrome side panel)
 * @param {string} url - Relative path of the panel page
 * @param {Object} [tab] - The tab from which the context menu was triggered
 */
function openSidebar(url, tab) {
  if (isFirefox) {
    const sidebar = browser.sidebarAction;
    sidebar.setPanel({ panel: browser.runtime.getURL(url) });
    sidebar.open();
  } else {
    const tabId = tab?.id;
    const opts = { enabled: true, path: url };
    if (tabId) opts.tabId = tabId;
    browser.sidePanel.setOptions(opts, () => {
      if (tabId) {
        browser.sidePanel.open({ tabId });
      } else {
        browser.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs?.[0]?.id) browser.sidePanel.open({ tabId: tabs[0].id });
        });
      }
    });
  }
}

/**
 * Toolbar icon click: open the unified hub (洞察 / 对话 / 设置 in one sidebar).
 * The popup was removed, so the click reaches this handler.
 * @param {Object} [tab] - The active tab the icon was clicked on
 */
function onActionClicked(tab) {
  openSidebar('/hub/hub.html', tab);
}

if (isFirefox) {
  (browser.browserAction || browser.action).onClicked.addListener(onActionClicked);
} else if (browser.action?.onClicked) {
  browser.action.onClicked.addListener(onActionClicked);
}

/**
 * Load the list of insight actions (stored config, fallback to defaults)
 * @returns {Promise<Array>} Array of { id, name, prompt } objects
 */
function loadActions() {
  return new Promise((resolve) => {
    browser.storage.local.get(DB_KEY.actionList, (data) => {
      const stored = data[DB_KEY.actionList];
      if (stored && stored.length) {
        resolve(stored);
      } else {
        loadDefaultActions().then(resolve);
      }
    });
  });
}

/**
 * Rebuild the insight context menu (parent + one item per action)
 */
async function initContextMenu() {
  actionList = await loadActions();

  browser.contextMenus.removeAll(() => {
    browser.contextMenus.create({
      id: INSIGHT_MENU_ID,
      title: browser.i18n.getMessage("Insightify"),
      contexts: ["selection"]
    });

    actionList.forEach((action) => {
      browser.contextMenus.create({
        id: `${INSIGHT_ACTION_PREFIX}${action.id}`,
        parentId: INSIGHT_MENU_ID,
        title: action.name,
        contexts: ["selection"]
      });
    });
  });
}

browser.contextMenus.onClicked.addListener((info, tab) => {
  if (typeof info.menuItemId === 'string' && info.menuItemId.startsWith(INSIGHT_ACTION_PREFIX)) {
    const actionId = info.menuItemId.substring(INSIGHT_ACTION_PREFIX.length);
    const action = actionList.find(a => String(a.id) === String(actionId));
    if (!action) return;

    // Store the pending insight so the sidebar can start processing automatically.
    // Also remember the insight view: the hub reopens on the view used last, so
    // without this a right-click would land on the chat (or the settings) while
    // the card renders out of sight.
    browser.storage.local.set({
      [DB_KEY.pendingInsight]: {
        // Keep the recipe's own model type and API binding so the sidebar runs
        // the same configuration as the button/menu it was started from.
        action: {
          id: action.id,
          name: action.name,
          prompt: action.prompt,
          modelType: action.modelType,
          dsService: action.dsService
        },
        selectionText: info.selectionText || '',
        url: info.pageUrl,
        title: tab?.title || ''
      },
      [DB_KEY.hubLastView]: 'insight'
    });

    openSidebar('/hub/hub.html', tab);
  }
});

// Rebuild the context menu whenever the action list changes
browser.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[DB_KEY.actionList]) {
    initContextMenu();
  }
});

/**
 * Ask an already-open extension page (scenario manager / import panel) to show
 * the pending import. This is how a side panel that is already open receives the
 * confirmation without Chrome's user-gesture restriction.
 * @param {Object} pending - Pending scenario import
 * @returns {Promise<boolean>} true when an open page accepted it
 */
function notifyOpenImportPages(pending) {
  return new Promise((resolve) => {
    let settled = false;
    let timer = null;
    const finish = (shown) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve(shown === true);
    };
    timer = setTimeout(() => finish(false), 800);
    try {
      browser.runtime.sendMessage({ action: 'cllama.showPendingImport', pending }, (response) => {
        const lastError = browser.runtime.lastError;
        finish(!lastError && response && response.shown === true);
      });
    } catch (_) {
      finish(false);
    }
  });
}

/**
 * Choose where the confirmation appears:
 *   1. an already-open manager page (scenario/skills/recipes) if visible;
 *   2. the extension side panel/sidebar;
 *   3. a small extension popup window.
 * The website itself never renders the confirmation UI. The content-script
 * drawer remains only as a last-resort fallback if every plugin surface fails.
 * @param {Object} pending - Pending scenario import
 * @param {number} [tabId] - Website tab
 * @returns {Promise<{mode: 'open-page'|'sidebar'|'popup'|'inline', url: string}>}
 */
async function presentScenarioImport(pending, tabId) {
  if (await notifyOpenImportPages(pending)) {
    return { mode: 'open-page', url: '' };
  }

  const relative = `chat/import-scenario.html?import=${encodeURIComponent(pending.id)}`;
  const url = browser.runtime.getURL(relative);

  // Prefer the extension side panel/sidebar: it is the same plugin surface used
  // by the scenario manager, not a browser tab.
  if (!isFirefox && browser.sidePanel && tabId) {
    try {
      await new Promise((resolve, reject) => {
        browser.sidePanel.setOptions({ tabId, path: relative, enabled: true }, () => {
          const err = browser.runtime.lastError;
          if (err) reject(new Error(err.message));
          else resolve();
        });
      });
      const opened = browser.sidePanel.open({ tabId });
      if (opened && typeof opened.then === 'function') await opened;
      return { mode: 'sidebar', url };
    } catch (err) {
      console.warn('[cllama] sidePanel.open failed, trying popup window:', err);
    }
  }

  if (isFirefox && browser.sidebarAction) {
    try {
      await browser.sidebarAction.setPanel({ panel: url });
      await browser.sidebarAction.open();
      return { mode: 'sidebar', url };
    } catch (err) {
      console.warn('[cllama] sidebarAction.open failed, trying popup window:', err);
    }
  }

  // A small extension popup window is still plugin UI and works without a tab.
  try {
    await browser.windows.create({ url, type: 'popup', width: 560, height: 760 });
    return { mode: 'popup', url };
  } catch (err) {
    console.warn('[cllama] popup window failed, using in-page drawer:', err);
    return { mode: 'inline', url };
  }
}

/**
 * Check whether an item with the same name already exists locally.
 * @param {string} kind - recipe | scenario | skill | mcp
 * @param {string} name - Item name
 * @returns {Promise<boolean>}
 */
async function artifactNameExists(kind, name) {
  const target = String(name || '').trim().toLowerCase();
  if (!target) return false;
  const key = {
    scenario: DB_KEY.chatTpaList,
    recipe: DB_KEY.actionList,
    skill: DB_KEY.skillList,
    mcp: DB_KEY.mcpServers
  }[kind];
  if (!key) return false;
  const data = await browser.storage.local.get(key);
  const list = Array.isArray(data[key]) ? data[key] : [];
  return list.some((it) => String(it?.name || '').trim().toLowerCase() === target);
}

/**
 * Import one MCP server. MCP tools are never copied from the website: the
 * extension fetches them after connecting. Imported servers start disabled.
 * @param {Object} item - Normalized MCP item
 * @param {boolean} overwrite - Replace a server with the same name
 * @returns {Promise<Object>} apply result
 */
async function applyMcpImport(item, overwrite) {
  const data = await browser.storage.local.get(DB_KEY.mcpServers);
  const list = Array.isArray(data[DB_KEY.mcpServers]) ? data[DB_KEY.mcpServers] : [];
  const target = String(item?.name || '').trim().toLowerCase();
  const index = list.findIndex((it) => String(it?.name || '').trim().toLowerCase() === target);
  if (index >= 0 && overwrite !== true) {
    return { ok: false, error: 'exists', name: item.name, message: 'An MCP server with this name already exists.' };
  }
  const entry = {
    id: index >= 0 ? (list[index].id || `mcp_${Date.now()}`) : `mcp_${Date.now()}`,
    name: item.name,
    url: item.url,
    headers: item.headers && typeof item.headers === 'object' ? item.headers : {},
    enabled: false,
    autoSkill: item.autoSkill === true
  };
  const action = index >= 0 ? 'updated' : 'created';
  if (index >= 0) list[index] = entry;
  else list.push(entry);
  await browser.storage.local.set({ [DB_KEY.mcpServers]: list });
  return { ok: true, name: item.name, action };
}

/**
 * Validate and queue one website cllama.item. Supports recipe, scenario, skill
 * and MCP. The content script checks the shape first, this is the authoritative
 * check because sender.tab.url cannot be spoofed by the page.
 * @param {Object} request - { item, pageUrl, requestId }
 * @param {Object} sender - runtime sender (must contain a tab)
 * @returns {Promise<Object>} response for the website bridge
 */
async function handleImportShare(request, sender) {
  const tabUrl = sender?.tab?.url || '';
  if (!sender?.tab?.id || !isAllowedOrigin(tabUrl)) {
    return { ok: false, code: 'E_ORIGIN', message: 'This page is not allowed to import into cllama.' };
  }
  if (isOversized(request?.item)) {
    return { ok: false, code: 'E_TOO_LARGE', message: 'The import payload is larger than 1 MB.' };
  }
  const normalized = normalizeShareItem(request?.item);
  if (!normalized.ok) {
    return { ok: false, code: normalized.code || 'E_SCHEMA', message: normalized.message || 'Invalid import payload.' };
  }
  const kind = normalized.item.kind;
  const importId = `${kind}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  const exists = await artifactNameExists(kind, normalized.item.name);
  const pending = {
    id: importId,
    status: 'pending',
    kind,
    item: normalized.item,
    exists,
    source: {
      pageUrl: tabUrl,
      requestId: String(request?.requestId || ''),
      locale: normalized.item.locale || ''
    },
    tabId: sender.tab.id,
    createdAt: Date.now()
  };
  await browser.storage.local.set({ [DB_KEY.pendingScenarioImport]: pending });
  const preview = await presentScenarioImport(pending, sender.tab.id);
  return {
    ok: true,
    status: 'accepted',
    code: 'OK',
    kind,
    importId,
    previewUrl: preview.url,
    previewMode: preview.mode,
    exists,
    pending: preview.mode === 'inline' ? pending : undefined
  };
}

/**
 * Apply one pending website import on behalf of the in-page drawer or import
 * page. The page only sends an import id + overwrite flag; the item itself comes
 * from storage, so a different page cannot tamper with it.
 * @param {Object} request - { importId, overwrite }
 * @param {Object} sender - runtime sender (content script of the website tab)
 * @returns {Promise<Object>} apply result
 */
async function handleApplyScenarioImport(request, sender) {
  const tabUrl = sender?.tab?.url || '';
  const senderUrl = sender?.tab?.url || sender?.url || '';
  const fromExtensionPage = String(senderUrl).startsWith('chrome-extension://') || String(senderUrl).startsWith('moz-extension://');
  if (!fromExtensionPage && (!sender?.tab?.id || !isAllowedOrigin(tabUrl))) {
    return { ok: false, code: 'E_ORIGIN', message: 'This page is not allowed to import into cllama.' };
  }
  const data = await browser.storage.local.get(DB_KEY.pendingScenarioImport);
  const pending = data[DB_KEY.pendingScenarioImport];
  if (!pending || String(pending.id) !== String(request?.importId || '')) {
    return { ok: false, code: 'E_PENDING', message: 'The pending import has expired. Import it again from the website.' };
  }
  if (!fromExtensionPage && pending.tabId && Number(pending.tabId) !== Number(sender.tab.id)) {
    return { ok: false, code: 'E_ORIGIN', message: 'The pending import belongs to another tab.' };
  }
  const kind = pending.item?.kind || pending.kind;
  const res = kind === 'mcp'
    ? await applyMcpImport(pending.item, request?.overwrite === true)
    : await applyArtifact(kind, pending.item, { overwrite: request?.overwrite === true });
  if (!res.ok) {
    return {
      ok: false,
      code: res.error || 'E_IMPORT',
      message: res.message || 'Import failed.',
      exists: res.error === 'exists'
    };
  }
  await browser.storage.local.remove(DB_KEY.pendingScenarioImport);
  return { ok: true, kind, status: res.action || 'created' };
}

/**
 * Drop one pending import when the user cancels in the in-page drawer.
 * @param {Object} request - { importId }
 * @param {Object} sender - runtime sender
 */
async function handleCancelScenarioImport(request, sender) {
  const tabUrl = sender?.tab?.url || '';
  const senderUrl = sender?.tab?.url || sender?.url || '';
  const fromExtensionPage = String(senderUrl).startsWith('chrome-extension://') || String(senderUrl).startsWith('moz-extension://');
  if (!fromExtensionPage && (!sender?.tab?.id || !isAllowedOrigin(tabUrl))) {
    return { ok: false, code: 'E_ORIGIN' };
  }
  const data = await browser.storage.local.get(DB_KEY.pendingScenarioImport);
  const pending = data[DB_KEY.pendingScenarioImport];
  if (pending && String(pending.id) === String(request?.importId || '')) {
    await browser.storage.local.remove(DB_KEY.pendingScenarioImport);
  }
  return { ok: true };
}

/**
 * Relay the result from the scenario page back to the originating website tab.
 * @param {Object} request - { importId, tabId, ok, status }
 */
function handleImportConfirmed(request) {
  const tabId = Number(request?.tabId);
  if (Number.isFinite(tabId) && tabId > 0) {
    try {
      const sent = browser.tabs.sendMessage(tabId, {
        action: 'cllama.import-confirmed',
        data: {
          importId: String(request?.importId || ''),
          ok: request?.ok !== false,
          status: String(request?.status || 'created')
        }
      });
      if (sent && typeof sent.catch === 'function') sent.catch(() => {});
    } catch (_) {
      // The tab may have been closed; the import has already been applied.
    }
  }
  return { ok: true };
}

function handleMessage(request, sender, sendResponse) {
  if (handleViewerMessage(request, sender)) return true;

  if (request?.action === 'cllama.importShare') {
    handleImportShare(request, sender)
      .then(sendResponse)
      .catch((err) => sendResponse({ ok: false, code: 'E_INTERNAL', message: String(err?.message || err) }));
    return true;
  }
  if (request?.action === 'cllama.importConfirmed') {
    sendResponse(handleImportConfirmed(request));
    return true;
  }
  if (request?.action === 'cllama.applyScenarioImport') {
    handleApplyScenarioImport(request, sender)
      .then(sendResponse)
      .catch((err) => sendResponse({ ok: false, code: 'E_INTERNAL', message: String(err?.message || err) }));
    return true;
  }
  if (request?.action === 'cllama.cancelScenarioImport') {
    handleCancelScenarioImport(request, sender)
      .then(sendResponse)
      .catch(() => sendResponse({ ok: false, code: 'E_INTERNAL' }));
    return true;
  }

  return false;
}

function handleInstalled() {
  initContextMenu();
}

browser.runtime.onMessage.addListener(handleMessage);
browser.runtime.onInstalled.addListener(handleInstalled);
initContextMenu();
