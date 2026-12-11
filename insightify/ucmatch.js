import { i18n, DB_KEY } from '../js/cllama.js';
import { browser } from '../js/browser.mjs';
import { confirm } from '../js/dialog.mjs';
import { escapeHtml } from '../js/util.js';
import { cfgIconButton } from '../js/list-icons.mjs';

/**
 * Content anchors: URL prefix → CSS selector pairs used by the content script
 * when it extracts a page. Rendered as the same quiet rows as the scenario and
 * recipe managers (the old page was a striped table with a "十" glyph button).
 */
document.addEventListener('DOMContentLoaded', function () {

    const configList = document.getElementById('ua-config-list');
    const addConfigBtn = document.getElementById('ua-add-config-btn');
    const saveConfigBtn = document.getElementById('ua-save-config-btn');
    const addConfigModal = new bootstrap.Modal(document.getElementById('ua-addConfigModal'));
    const urlInput = document.getElementById('url');
    const cssSelectorInput = document.getElementById('css-selector');

    let configurations = [];
    const parser = new DOMParser();
    const tr = (key) => browser.i18n.getMessage(key);

    addConfigBtn.addEventListener('click', () => {
        addConfigModal.show();
    });

    saveConfigBtn.addEventListener('click', (e) => {
        const url = urlInput.value.trim();
        const cssSelector = cssSelectorInput.value.trim();

        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            alert(browser.i18n.getMessage('urlPrefixError'));
            e.preventDefault();
            return;
        }

        if (url && cssSelector) {
            const data = { url: url, cssSelector: cssSelector, id: new Date().getTime() };
            configurations.push(data);
            append(data);
            browser.storage.local.set({ [DB_KEY.urls]: configurations });

            urlInput.value = '';
            cssSelectorInput.value = '';
            addConfigModal.hide();
        }
    });

    /** "Nothing here yet" notice; it disappears as soon as a row is appended. */
    function renderEmptyState() {
        if (!configList) return;
        if (configList.querySelector('.cfg-item')) return;
        if (configList.querySelector('.cfg-empty')) return;
        const empty = document.createElement('div');
        empty.className = 'cfg-empty';
        empty.textContent = tr('anchorListEmpty') || 'No content anchors yet.';
        configList.appendChild(empty);
    }

    /**
     * One anchor row: the URL prefix as the name, the selector as a mono chip,
     * and a delete action. Anchors are edited by removing and re-adding them —
     * there is no in-place editor for this list.
     * @param {Object} item - { id, url, cssSelector }
     */
    function createItemStr(item) {
        return `
            <div class="cfg-item" id="cu_${escapeHtml(String(item.id))}">
                <article class="config-card card cfg-card">
                    <div class="card-body">
                        <div class="cfg-head">
                            <div class="cfg-heading">
                                <div class="card-title cfg-name">${escapeHtml(item.url || '')}</div>
                            </div>
                            <div class="cfg-actions">
                                ${cfgIconButton('cfg-icon-btn--danger cfg-delete-btn', 'trash', tr('delete') || 'Delete')}
                            </div>
                        </div>
                        <div class="cfg-meta">
                            <code class="cfg-code" title="${escapeHtml(item.cssSelector || '')}">${escapeHtml(item.cssSelector || '')}</code>
                        </div>
                    </div>
                </article>
            </div>
        `;
    }

    function append(item) {
        const doc = parser.parseFromString(createItemStr(item), 'text/html');
        const element = doc.body.firstElementChild;
        if (!element) return;
        element.querySelector('.cfg-delete-btn')?.addEventListener('click', () => handleDelete(item.id));
        configList.querySelector('.cfg-empty')?.remove();
        configList.appendChild(element);
    }

    /**
     * Remove one anchor; the mapping decides how the next page is extracted, so
     * it asks first like the other management lists.
     * @param {number} itemId - Anchor id
     */
    async function handleDelete(itemId) {
        const ok = await confirm(tr('confirmDelete') || 'Delete?');
        if (!ok) return;
        configurations = configurations.filter((it) => it.id !== itemId);
        await browser.storage.local.set({ [DB_KEY.urls]: configurations });
        document.getElementById(`cu_${itemId}`)?.remove();
        renderEmptyState();
    }

    browser.storage.local.get(DB_KEY.urls, function (urls) {
        configurations = urls[DB_KEY.urls] || [];
        configurations.forEach((item) => append(item));
        renderEmptyState();
    });

    i18n();
});
