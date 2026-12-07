const browser = (typeof chrome !== 'undefined') ? chrome : (typeof browser !== 'undefined') ? browser : null;

/**
 * Extract page content using Readability.js
 */
function extractContentWithReadability() {
    try {
        const documentClone = document.cloneNode(true);
        const reader = new Readability(documentClone);
        const article = reader.parse();

        if (article && article.textContent && article.textContent.trim().length > 0) {
            return {
                title: article.title || document.title,
                content: article.textContent.trim()
            };
        }
    } catch (e) {
        console.error("Readability parsing failed:", e);
    }
    return null;
}

/**
 * Extract page content based on custom CSS selectors, or use Readability as fallback
 */
function getPageInfo() {
    return new Promise((resolve) => {
        const url = window.location.href;

        browser.storage.local.get("urls", (urlsResult) => {
            const configurations = urlsResult.urls || [];

            // Check if there's a matching CSS selector configuration
            for (const item of configurations) {
                if (url.startsWith(item.url)) {
                    let content = "";
                    const elements = document.body.querySelectorAll(item.cssSelector);

                    elements.forEach((element) => {
                        content += element.innerText + " ";
                    });

                    if (content.trim().length > 0) {
                        resolve({
                            title: document.title,
                            content,
                            url
                        });
                        return;
                    }

                    console.error(`No content found with CSS selector [${item.cssSelector}], falling back to Readability`);
                    break;
                }
            }

            // No CSS selector configured or selector found nothing — use Readability
            const readabilityResult = extractContentWithReadability();
            if (readabilityResult) {
                resolve({
                    title: readabilityResult.title,
                    content: readabilityResult.content,
                    url
                });
                return;
            }

            // Ultimate fallback to full body text
            console.warn("Readability extraction failed or returned empty, falling back to body.innerText");
            resolve({
                title: document.title,
                content: document.body.innerText,
                url
            });
        });
    });
}

/**
 * Handle page info request with browser-specific response
 */
function handlePageInfoRequest(sendResponse) {
    getPageInfo()
        .then(data => sendResponse(data))
        .catch(error => sendResponse({ success: false, error: error.toString() }));
    return true; // Keep channel open for async response
}

/**
 * Message listener for extension commands
 */
browser.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.action) {
        case "getPageInfo":
            return handlePageInfoRequest(sendResponse);
        case "cllama.import-confirmed":
            // The scenario page finished importing: tell the website so it can
            // show the real result instead of leaving the button in "pending".
            window.postMessage(
                { type: "cllama:import-confirmed", data: request.data || {} },
                window.location.origin
            );
            sendResponse({ ok: true });
            return true;
    }
});

/**
 * Origins allowed to send a cllama.item into the extension.
 * The background repeats this check against sender.tab.url.
 */
const SITE_IMPORT_HOSTS = ["fxdq.net", "www.fxdq.net", "localhost", "127.0.0.1"];

function isAllowedSiteOrigin(origin) {
    try {
        const u = new URL(String(origin || ""));
        if (u.protocol !== "https:" && u.protocol !== "http:") return false;
        return SITE_IMPORT_HOSTS.includes(u.hostname.toLowerCase());
    } catch (_) {
        return false;
    }
}

function postSiteImport(type, origin, data) {
    window.postMessage(Object.assign({ type }, data || {}), origin || "*");
}

function importMsg(key, fallback) {
    try {
        return (browser.i18n && browser.i18n.getMessage(key)) || fallback;
    } catch (_) {
        return fallback;
    }
}

let activeImportDrawer = null;

/**
 * In-page fallback when Chrome cannot open its side panel from a page click.
 * The drawer is isolated in a Shadow DOM so the site's CSS cannot affect it.
 * @param {Object} pending - { id, item, source, tabId }
 * @param {boolean} exists - Same-name scenario already exists
 */
function showScenarioImportDrawer(pending, exists) {
    if (!pending || !pending.item) return;
    if (activeImportDrawer) {
        activeImportDrawer.remove();
        activeImportDrawer = null;
    }
    const item = pending.item;
    const host = document.createElement('div');
    host.id = 'cllama-import-drawer-host';
    host.style.cssText = 'all: initial; position: fixed; inset: 0; z-index: 2147483647;';
    activeImportDrawer = host;
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host { all: initial; }
      * { box-sizing: border-box; }
      .backdrop { position: fixed; inset: 0; z-index: 2147483646; background: rgba(0,0,0,.14); }
      .drawer { position: absolute; right: 0; top: 0; bottom: 0; width: min(390px, 100vw); display: flex;
        flex-direction: column; gap: 11px; padding: 16px; overflow: auto; background: #fff; color: #1f2328;
        box-shadow: -10px 0 30px rgba(0,0,0,.2); font: 14px/1.6 system-ui, -apple-system, "Segoe UI", "PingFang SC", sans-serif; }
      header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
      h2 { margin: 0; font-size: 16px; line-height: 1.3; }
      .close { border: 0; background: transparent; color: #656d76; font-size: 22px; line-height: 1; cursor: pointer; padding: 0 6px; border-radius: 6px; }
      .close:hover { background: #f0f2f5; }
      .source { margin: 0; color: #656d76; font-size: 12px; word-break: break-all; }
      .source a { color: #0969da; }
      .field { display: flex; flex-direction: column; gap: 3px; }
      .label { font-size: 12px; font-weight: 600; color: #656d76; }
      .name { font-weight: 600; }
      pre { margin: 0; padding: 9px; background: #f6f8fa; border: 1px solid #d0d7de; border-radius: 8px;
        white-space: pre-wrap; word-break: break-word; max-height: 260px; overflow: auto; font-size: 12.5px; font-family: ui-monospace, Consolas, monospace; }
      .sample { color: #656d76; white-space: pre-wrap; word-break: break-word; border-left: 3px solid #d0d7de; padding: 4px 9px; }
      .conflict, .error { padding: 8px 10px; border-radius: 8px; font-size: 12.5px; }
      .conflict { background: #fff8e5; border: 1px solid #e6c46a; color: #7a5d00; }
      .error { background: #ffebe9; border: 1px solid #ffb3ad; color: #a40e26; white-space: pre-wrap; }
      .conflict p { margin: 0 0 5px; }
      .check { display: flex; align-items: center; gap: 7px; }
      .actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: auto; padding-top: 8px; }
      button.btn { font: inherit; font-size: 13px; border-radius: 7px; padding: 7px 13px; cursor: pointer; border: 1px solid #d0d7de; background: #f6f8fa; color: #1f2328; }
      button.btn.primary { background: #0969da; border-color: #0969da; color: #fff; }
      button.btn:disabled { opacity: .6; cursor: default; }
      .done { color: #1a7f37; font-weight: 600; }
      @media (prefers-color-scheme: dark) {
        .drawer { background: #0d1117; color: #e6edf3; }
        .close { color: #8d96a0; } .close:hover { background: #161b22; }
        .source, .label, .sample { color: #8d96a0; } .source a { color: #58a6ff; }
        pre { background: #161b22; border-color: #30363d; } .sample { border-color: #30363d; }
        .conflict { background: #2b230f; border-color: #5c4a1a; color: #d29922; }
        .error { background: #2d1214; border-color: #6e2a2a; color: #ff7b72; }
        button.btn { background: #161b22; border-color: #30363d; color: #e6edf3; }
        button.btn.primary { background: #1f6feb; border-color: #1f6feb; color: #fff; }
        .done { color: #3fb950; }
      }
    `;
    const wrap = document.createElement('div');
    wrap.className = 'backdrop';
    wrap.innerHTML = `
      <aside class="drawer" role="dialog" aria-modal="true">
        <header><h2></h2><button type="button" class="close" aria-label="close">×</button></header>
        <p class="source"><span class="source-label"></span>: <a target="_blank" rel="noopener"></a></p>
        <div class="conflict" hidden>
          <p class="conflict-text"></p>
          <label class="check"><input type="checkbox" class="overwrite"><span class="overwrite-text"></span></label>
        </div>
        <div class="field"><div class="label kind-label"></div><div class="kind"></div></div>
        <div class="field"><div class="label name-label"></div><div class="name"></div></div>
        <div class="field prompt-field"><div class="label prompt-label"></div><pre class="prompt"></pre></div>
        <div class="field description-field"><div class="label description-label"></div><div class="description"></div></div>
        <div class="field url-field"><div class="label url-label"></div><pre class="url"></pre></div>
        <div class="field sample-field"><div class="label sample-label"></div><div class="sample"></div></div>
        <div class="error" hidden></div>
        <div class="actions">
          <button type="button" class="btn cancel"></button>
          <button type="button" class="btn primary confirm"></button>
        </div>
      </aside>`;

    const $ = (sel) => wrap.querySelector(sel);
    $('h2').textContent = importMsg('shareImportTitle', 'Import content from website');
    $('.close').title = importMsg('shareImportCancel', 'Cancel');
    $('.source-label').textContent = importMsg('shareImportSource', 'Source');
    $('.conflict-text').textContent = importMsg('shareImportConflict', 'An item with this name already exists');
    $('.overwrite-text').textContent = importMsg('shareImportOverwrite', 'Overwrite the existing item');
    $('.kind-label').textContent = importMsg('shareImportKind', 'Type');
    $('.name-label').textContent = importMsg('shareImportName', 'Name');
    $('.prompt-label').textContent = importMsg('shareImportPrompt', 'Prompt');
    $('.description-label').textContent = importMsg('shareImportDescription', 'Description');
    $('.url-label').textContent = importMsg('shareImportUrl', 'URL');
    $('.sample-label').textContent = importMsg('shareImportSample', 'Opening example');
    $('.cancel').textContent = importMsg('shareImportCancel', 'Cancel');
    $('.confirm').textContent = importMsg('shareImportConfirm', 'Import');
    $('.kind').textContent = item.kind || '';
    $('.name').textContent = item.name;
    $('.prompt').textContent = item.prompt || '';
    $('.prompt-field').hidden = !item.prompt;
    $('.description').textContent = item.description || '';
    $('.description-field').hidden = !item.description;
    $('.url').textContent = item.url || '';
    $('.url-field').hidden = !item.url;
    $('.sample').textContent = item.sample || '';
    $('.sample-field').hidden = !item.sample;
    $('.conflict').hidden = !exists;

    const source = pending.source?.pageUrl || '';
    const sourceLink = $('.source a');
    if (source) {
        sourceLink.href = source;
        sourceLink.textContent = source;
    } else {
        sourceLink.removeAttribute('href');
        sourceLink.textContent = item.title || item.name;
    }

    let finished = false;
    const close = () => {
        host.remove();
        if (activeImportDrawer === host) activeImportDrawer = null;
        document.removeEventListener('keydown', onKey, true);
    };
    const cancel = () => {
        if (finished) return;
        finished = true;
        try {
            browser.runtime.sendMessage({ action: 'cllama.cancelScenarioImport', importId: pending.id }, () => {
                void browser.runtime.lastError;
            });
        } catch (_) { /* ignore */ }
        postSiteImport('cllama:import-confirmed', window.location.origin, {
            importId: pending.id, ok: false, status: 'cancelled'
        });
        close();
    };
    const onKey = (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            cancel();
        }
    };
    $('.close').addEventListener('click', cancel);
    $('.cancel').addEventListener('click', cancel);
    document.addEventListener('keydown', onKey, true);

    $('.confirm').addEventListener('click', () => {
        const button = $('.confirm');
        const error = $('.error');
        button.disabled = true;
        error.hidden = true;
        try {
            browser.runtime.sendMessage({
                action: 'cllama.applyScenarioImport',
                importId: pending.id,
                overwrite: $('.overwrite').checked
            }, (response) => {
                const lastError = browser.runtime.lastError;
                if (lastError || !response) {
                    error.textContent = importMsg('shareImportFail', 'Import failed.');
                    error.hidden = false;
                    button.disabled = false;
                    return;
                }
                if (!response.ok) {
                    error.textContent = response.message || importMsg('shareImportFail', 'Import failed.');
                    error.hidden = false;
                    if (response.exists) $('.conflict').hidden = false;
                    button.disabled = false;
                    return;
                }
                finished = true;
                postSiteImport('cllama:import-confirmed', window.location.origin, {
                    importId: pending.id, ok: true, status: response.status || 'created'
                });
                const actions = $('.actions');
                actions.innerHTML = '';
                const done = document.createElement('div');
                done.className = 'done';
                done.textContent = importMsg('shareImportSuccessGeneric', 'Imported');
                actions.appendChild(done);
                setTimeout(close, 1200);
            });
        } catch (err) {
            error.textContent = String(err?.message || err);
            error.hidden = false;
            button.disabled = false;
        }
    });

    shadow.appendChild(style);
    shadow.appendChild(wrap);
    document.documentElement.appendChild(host);
    $('.confirm').focus();

}

/**
 * Website import bridge: validate the shape here, then let background do the
 * authoritative origin/size/schema checks and open the scenario preview.
 */
function handleSiteImport(event, data) {
    const origin = event.origin;
    const requestId = String((data && data.requestId) || "");
    if (!isAllowedSiteOrigin(origin)) {
        postSiteImport("cllama:import-response", origin, {
            requestId,
            ok: false,
            code: "E_ORIGIN",
            message: "This site is not allowed to import into cllama."
        });
        return;
    }
    const item = data && data.payload;
    if (!item || typeof item !== "object") {
        postSiteImport("cllama:import-response", origin, {
            requestId,
            ok: false,
            code: "E_FORMAT",
            message: "The import payload is missing."
        });
        return;
    }
    let size = 0;
    try {
        size = JSON.stringify(item).length;
    } catch (_) {
        size = 1024 * 1024 + 1;
    }
    if (size > 1024 * 1024) {
        postSiteImport("cllama:import-response", origin, {
            requestId,
            ok: false,
            code: "E_TOO_LARGE",
            message: "The import payload is larger than 1 MB."
        });
        return;
    }
    if (item.format !== "cllama.item" || (Number(item.formatVersion) !== 1 && Number(item.formatVersion) !== 2)) {
        postSiteImport("cllama:import-response", origin, {
            requestId,
            ok: false,
            code: "E_FORMAT",
            message: "Unsupported cllama.item format version."
        });
        return;
    }
    if (!["recipe", "scenario", "skill", "mcp"].includes(item.kind)) {
        postSiteImport("cllama:import-response", origin, {
            requestId,
            ok: false,
            code: "E_KIND",
            message: "Unsupported content kind."
        });
        return;
    }

    try {
        browser.runtime.sendMessage(
            {
                action: "cllama.importShare",
                requestId,
                item,
                pageUrl: window.location.href
            },
            (response) => {
                const lastError = browser.runtime.lastError;
                if (lastError || !response) {
                    postSiteImport("cllama:import-response", origin, {
                        requestId,
                        ok: false,
                        code: "E_INTERNAL",
                        message: "cllama did not answer the import request."
                    });
                    return;
                }
                try {
                    if (response && response.previewMode === "inline" && response.pending) {
                        showScenarioImportDrawer(response.pending, response.exists === true);
                    }
                } catch (err) {
                    postSiteImport("cllama:import-response", origin, {
                        requestId,
                        ok: false,
                        code: "E_UI",
                        message: String(err?.message || err)
                    });
                    return;
                }
                postSiteImport("cllama:import-response", origin, Object.assign({ requestId }, response));
            }
        );
    } catch (err) {
        postSiteImport("cllama:import-response", origin, {
            requestId,
            ok: false,
            code: "E_INTERNAL",
            message: String(err?.message || err)
        });
    }
}

/**
 * Listen for messages from page scripts
 */
window.addEventListener("message", (event) => {
    // Only accept messages from same window
    if (event.source !== window) return;
    if (!event.data || typeof event.data !== "object") return;

    const { type, payload } = event.data;

    if (type === "cllama:import-share") {
        handleSiteImport(event, event.data);
        return;
    }

    // Handle legacy import requests from the old fxdq pages.
    if (type === "callImportInsightPrompt" || type === "callImportAIdirPrompt") {
        browser.runtime.sendMessage(
            {
                action: type,
                data: payload
            },
            (response) => {
                window.postMessage(
                    {
                        type: "EXTENSION_RESPONSE",
                        payload: response
                    },
                    event.origin || "*"
                );
            }
        );
    }
});
