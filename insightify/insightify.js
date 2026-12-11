import { processInsight, i18n, DB_KEY, getRuntimeConfig, loadDefaultActions } from '../js/cllama.js';
import { balert, confirm } from '../js/dialog.mjs';
import { marked } from '../js/marked.mjs';
import { copyToClipboard, thinkCollapseExpanded } from '../js/marked/copy.mjs';
import { addClass, escapeHtml, isMobile, removeClass, replaceElementContent, replaceThinkTags, sendToContentScript } from "../js/util.js";
import { browser } from '../js/browser.mjs';
import { splitInsightTitle, insightPreview } from '../js/insight-title.mjs';

/* Inline stroked icons for the insight card header. The card is rendered by this
   script in two different documents (the sidebar and the hub), so carrying the
   paths avoids depending on which svg symbols that page happens to define. */
const CARD_ICONS = {
    chevron: '<path d="M6 3.5 10.5 8 6 12.5"/>',
    open: '<path d="M9.6 2.8h3.6v3.6M13.2 2.8 8.2 7.8"/><path d="M12.4 9.7v2.3a1.4 1.4 0 0 1-1.4 1.4H4.6a1.4 1.4 0 0 1-1.4-1.4V5.6a1.4 1.4 0 0 1 1.4-1.4h2.3"/>',
    copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="1.6"/><path d="M10.3 3.2H4.2A1.3 1.3 0 0 0 2.9 4.5v6.1"/>',
    check: '<path d="M3 8.4 6.2 11.6 13 4.8"/>',
    trash: '<path d="M2.5 4.5h11M6 4.5V3h4v1.5M4.2 4.5l.6 9h6.4l.6-9M6.7 7.2v3.6M9.3 7.2v3.6"/>'
};

/**
 * One inline icon element.
 * @param {string} name - Key of CARD_ICONS
 * @param {string} [className] - Extra class (used to swap copy/check in CSS)
 * @returns {string} SVG markup
 */
function cardIcon(name, className = '') {
    return `<svg${className ? ` class="${className}"` : ''} viewBox="0 0 16 16" aria-hidden="true">${CARD_ICONS[name] || ''}</svg>`;
}

/**
 * One ghost icon button for the card header. Icon-only, so the label doubles as
 * the tooltip and the accessible name.
 * @param {string} className - Hook class used by the click handlers
 * @param {string} icon - Icon key from CARD_ICONS
 * @param {string} label - Tooltip / accessible name
 * @returns {string} Markup
 */
function cardIconButton(className, icon, label) {
    const text = String(label || '');
    return `<button type="button" class="insight-icon-btn ${className}" title="${escapeHtml(text)}" aria-label="${escapeHtml(text)}">${cardIcon(icon)}</button>`;
}

/**
 * Take the user to the API provider settings. In the hub that is the settings
 * view of this same document: the shell (and a running insight) stays alive,
 * and the freshly saved provider reaches this view without a reload. The
 * standalone sidebar and the Android build have no hub and open the options
 * page as before.
 * @returns {void}
 */
function openApiConfiguration() {
    if (typeof window.hubOpenSettings === 'function') {
        window.hubOpenSettings('aiserver-tab');
        return;
    }
    browser.runtime.openOptionsPage();
}

document.addEventListener("DOMContentLoaded", () => {
    const summaryList = document.getElementById("summaryList");
    const actionList = document.getElementById("actions");

    let insightList = [];
    const parser = new DOMParser();
    const MAX_INSIGHTS = 1000; // Maximum number of insights to store

    if (isMobile()) {
        actionList.style.display = "none";
    }

    /**
     * Initialize and load saved insights from storage
     */
    function loadInsights() {
        browser.storage.local.get(DB_KEY.insightList, (summaries) => {
            insightList = summaries[DB_KEY.insightList] || [];
            if (!insightList.length) {
                renderEmptyState();
                return;
            }

            insightList.forEach((item) => {
                const itemStr = replaceThinkTags(createItemHTML(item));
                const doc = parser.parseFromString(itemStr, 'text/html');
                const sumDiv = doc.body.firstChild.cloneNode(true);
                setupInsightCard(false, sumDiv, item);
                summaryList.insertBefore(sumDiv, summaryList.children[0]);
            });
        });
    }

    /**
     * "Nothing here yet" notice. It lives in #summaryList so it disappears the
     * moment a card is inserted.
     */
    function renderEmptyState() {
        if (!summaryList || summaryList.querySelector('.summary-card')) return;
        if (summaryList.querySelector('.insight-empty')) return;
        const empty = document.createElement('div');
        empty.className = 'insight-empty';
        empty.textContent = browser.i18n.getMessage('insightEmpty') || 'No insights yet.';
        summaryList.appendChild(empty);
    }

    /**
     * Insert a freshly produced card at the top of the list and open it, so the
     * streamed answer is visible while it is written (the markup ships collapsed
     * because stored cards load collapsed).
     * @param {HTMLElement} cardElement - The card
     */
    function prependCard(cardElement) {
        summaryList.querySelector('.insight-empty')?.remove();
        summaryList.insertBefore(cardElement, summaryList.children[0]);
        setExpanded(cardElement, true);
    }

    /**
     * Create HTML string for insight card.
     *
     * The header answers "what is this?" without expanding: which recipe ran,
     * on which page, when — plus a two-line preview of the answer. The chevron
     * is the expand control, so the title is no longer a link that secretly
     * toggles and only opens the page on the second click.
     */
    function createItemHTML(item) {
        const { recipe, page } = splitInsightTitle(item.title);
        const meta = [
            recipe ? `<span class="insight-recipe">${escapeHtml(recipe)}</span>` : '',
            recipe ? `<span class="insight-dot" aria-hidden="true">·</span>` : '',
            `<span class="insight-time">${escapeHtml(item.ctime || '')}</span>`
        ].join('');
        const openLabel = browser.i18n.getMessage('insightOpenPage') || 'Open source page';
        const copyLabel = browser.i18n.getMessage('copy') || 'Copy';
        const copyButton = `<button type="button" class="insight-icon-btn insight-copy" title="${escapeHtml(copyLabel)}" aria-label="${escapeHtml(copyLabel)}">${cardIcon('copy', 'icon-copy')}${cardIcon('check', 'icon-check')}</button>`;
        return `
            <article class="summary-card is-collapsed" data-id="${escapeHtml(item.msgId)}">
                <div class="insight-head">
                    <button type="button" class="insight-toggle" aria-expanded="false" aria-controls="${escapeHtml(item.msgId)}">
                        <svg class="insight-chevron" viewBox="0 0 16 16" aria-hidden="true">${CARD_ICONS.chevron}</svg>
                        <span class="insight-head-text">
                            <span class="insight-page" title="${escapeHtml(item.title)}">${escapeHtml(page)}</span>
                            <span class="insight-meta">${meta}</span>
                        </span>
                    </button>
                    <div class="insight-card-actions">
                        ${item.url ? cardIconButton('insight-open', 'open', openLabel) : ''}
                        ${copyButton}
                        ${cardIconButton('insight-icon-btn--danger trash', 'trash', browser.i18n.getMessage('delete') || 'Delete')}
                    </div>
                </div>
                <div class="insight-snippet"></div>
                <div id="${escapeHtml(item.msgId)}" class="insightifyHBody summary-content markdown-body">${marked.parse(item.content)}</div>
            </article>
        `;
    }

    /**
     * Rebuild the collapsed preview from the rendered answer, skipping the
     * model's thinking block and code toolbars (both are noise in a one-liner).
     * Runs again when a streamed answer finishes, because the snippet first
     * shows the "waiting" placeholder.
     * @param {HTMLElement} cardElement - The card
     */
    function refreshSnippet(cardElement) {
        const snippet = cardElement.querySelector('.insight-snippet');
        const body = cardElement.querySelector('.summary-content');
        if (!snippet || !body) return;
        const clone = body.cloneNode(true);
        clone.querySelectorAll('.think, .code-container, .toolbar').forEach((node) => node.remove());
        snippet.textContent = insightPreview(clone.textContent);
    }

    /**
     * Expand / collapse one card. The state lives in a class so the CSS owns
     * which parts are visible, and aria-expanded keeps the control honest.
     * @param {HTMLElement} cardElement - The card
     * @param {boolean} expanded - Desired state
     */
    function setExpanded(cardElement, expanded) {
        cardElement.classList.toggle('is-collapsed', !expanded);
        cardElement.querySelector('.insight-toggle')?.setAttribute('aria-expanded', String(expanded));
        syncInsightFocus();
    }

    /**
     * Keep the reading focus on one card. As soon as any card is open — the
     * stored answer being read, or the one currently being written — every other
     * collapsed card steps back (`.is-dimmed`, styled in insightify.css) instead
     * of shouting at the reader from the side. With nothing open the list stays
     * even, as before. Hover / keyboard focus restores a dimmed card in CSS, so
     * nothing becomes unreachable.
     */
    function syncInsightFocus() {
        if (!summaryList) return;
        const cards = Array.from(summaryList.querySelectorAll('.summary-card'));
        const someoneOpen = cards.some((card) => !card.classList.contains('is-collapsed'));
        cards.forEach((card) => {
            card.classList.toggle('is-dimmed', someoneOpen && card.classList.contains('is-collapsed'));
        });
    }

    /**
     * Bind the header toggle (new cards start expanded, stored ones collapsed).
     * @param {boolean} isNew - Whether this card was just produced
     * @param {HTMLElement} cardElement - The card
     */
    function bindToggle(isNew, cardElement) {
        const toggle = cardElement.querySelector('.insight-toggle');
        if (!toggle) return;
        setExpanded(cardElement, isNew);
        toggle.addEventListener('click', () => {
            setExpanded(cardElement, cardElement.classList.contains('is-collapsed'));
        });
    }

    /**
     * Bind the "copy answer" action: the markdown source is what users paste
     * into their own notes, so that is what the clipboard gets.
     * @param {HTMLElement} cardElement - The card
     * @param {Object} item - Insight record (its `content` holds the markdown)
     */
    function bindCopyAction(cardElement, item) {
        const button = cardElement.querySelector('.insight-copy');
        if (!button) return;
        let timer = null;
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            try {
                await navigator.clipboard.writeText(String(item?.content || ''));
                button.classList.add('is-copied');
                button.setAttribute('aria-label', browser.i18n.getMessage('copied') || 'Copied');
                clearTimeout(timer);
                timer = setTimeout(() => {
                    button.classList.remove('is-copied');
                    button.setAttribute('aria-label', browser.i18n.getMessage('copy') || 'Copy');
                }, 1500);
            } catch (_) {
                balert(browser.i18n.getMessage('replicationFailed') || 'Copy failed.');
            }
        });
    }

    /**
     * Bind "open the analysed page" — an explicit control, instead of making
     * the title open a tab on a second click.
     * @param {HTMLElement} cardElement - The card
     * @param {Object} item - Insight record
     */
    function bindOpenAction(cardElement, item) {
        const button = cardElement.querySelector('.insight-open');
        if (!button || !item?.url) return;
        button.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            browser.tabs.create({ url: item.url });
        });
    }

    /**
     * Bind delete functionality to trash icon. Saved answers ask first; the
     * placeholder card of a running insight is just removed (there is nothing
     * stored yet to lose).
     * @param {HTMLElement} cardElement - The card
     */
    function bindDeleteAction(cardElement) {
        const trashIcon = cardElement.querySelector('.trash');
        if (!trashIcon) return;
        const insightId = cardElement.getAttribute('data-id');
        const stored = insightList.some((it) => it.msgId === insightId);

        trashIcon.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (stored) {
                const ok = await confirm(browser.i18n.getMessage('confirmDelete') || 'Delete?');
                if (!ok) return;
            }
            insightList = insightList.filter(it => it.msgId !== insightId);
            await browser.storage.local.set({ [DB_KEY.insightList]: insightList });
            cardElement.remove();
            syncInsightFocus();
            renderEmptyState();
        });
    }

    /**
     * Setup all features for an insight card
     */
    function setupInsightCard(isNew, cardElement, item) {
        copyToClipboard(cardElement);
        thinkCollapseExpanded(cardElement);
        refreshSnippet(cardElement);
        bindToggle(isNew, cardElement);
        bindCopyAction(cardElement, item);
        bindOpenAction(cardElement, item);
        bindDeleteAction(cardElement);
    }

    /**
     * Load and initialize action buttons
     */
    function loadActions() {
        browser.storage.local.get(DB_KEY.actionList, async (actions) => {
            let actionDataList = actions[DB_KEY.actionList];

            if (!actionDataList?.length) {
                actionDataList = await loadDefaultActions();
                if (actionDataList.length) {
                    browser.storage.local.set({ [DB_KEY.actionList]: actionDataList });
                }
            }

            actionDataList.forEach(item => appendActionButton(item));
        });
    }

    /**
     * Re-render the recipe buttons from storage. Keeps the sidebar in sync when a
     * recipe is created while the panel is open (the model can do that through
     * the save_insight_action tool used by the "Insight Builder" Skill).
     */
    function reloadActions() {
        if (!actionList) return;
        actionList.querySelectorAll('.b_action').forEach(btn => btn.remove());
        loadActions();
    }

    /**
     * Create and append an action button
     */
    function appendActionButton(action) {
        const buttonHTML = `<a id="ac_${action.id}" href="#" class="btn btn-sm btn-outline-primary b_action i18n">${action.name}</a>`;
        const doc = parser.parseFromString(buttonHTML, 'text/html');
        actionList.appendChild(doc.body.firstChild.cloneNode(true));
        
        const actionButton = document.getElementById(`ac_${action.id}`);
        actionButton.addEventListener('click', () => handleActionClick(action, actionButton));
    }

    /**
     * Handle action button click to process page insight
     */
    async function handleActionClick(action, buttonElement) {
        try {
            const runtimeConfig = await getRuntimeConfig();
            if (!runtimeConfig || !runtimeConfig.apiUrl) {
                const confirmed = await confirm(`${browser.i18n.getMessage("apiConfigGuidance")}`, {
                    okText: browser.i18n.getMessage("goToConfig")
                });
                if (confirmed) {
                    openApiConfiguration();
                }
                return;
            }

            const response = await sendToContentScript({ action: "getPageInfo" });
            
            if (!response?.title || !response?.content) {
                balert(browser.i18n.getMessage("insightifyPageError1"));
                return;
            }

            /* the run has passed every guard — let the user watch it in the
               main view instead of behind the drawer */
            if (typeof window.hubCloseSide === 'function') window.hubCloseSide();

            addClass(buttonElement, "disabled");

            const msgId = `msg_${Date.now()}`;
            const item = {
                url: response.url,
                title: `${action.name} : ${response.title.replaceAll("\"", "'")}`,
                content: `<strong>${browser.i18n.getMessage("waitMessage")}</strong>`,
                ctime: new Date().toLocaleString(),
                msgId
            };

            const itemHTML = createItemHTML(item);
            const doc = parser.parseFromString(itemHTML, 'text/html');
            const newCard = doc.body.firstChild.cloneNode(true);
            prependCard(newCard);

            await processInsight(action.prompt, response, msgId, {
                // The recipe's bound API (if any) answers this card.
                dsService: action.dsService || '',
                finish: (summary) => {
                    item.content = summary;
                    
                    // Keep only last MAX_INSIGHTS items
                    if (insightList.length >= MAX_INSIGHTS) {
                        insightList.shift();
                    }
                    
                    insightList.push(item);
                    browser.storage.local.set({ [DB_KEY.insightList]: insightList });
                    removeClass(buttonElement, "disabled");
                    setupInsightCard(true, newCard, item);
                },
                error: (err, id) => {
                    removeClass(buttonElement, "disabled");
                    if (err.name !== 'AbortError') {
                        console.error('ProcessInsight error:', err);
                        replaceElementContent(
                            document.getElementById(msgId),
                            browser.i18n.getMessage("cllamaError")
                        );
                    }
                }
            });

        } catch (err) {
            balert(browser.i18n.getMessage("insightifyPageError2"));
            console.error('Action click error:', err);
            removeClass(buttonElement, "disabled");
        }
    }

    /**
     * Automatically run a pending insight started from the context menu
     * (right-click selection text → Insight → action). Uses the selected text
     * as the analysis content instead of the whole page.
     */
    let pendingRunning = false;

    async function runPendingInsight() {
        // Guard so DOMContentLoaded and storage.onChanged never process a
        // pending insight twice (e.g. when the sidebar is (re)opened).
        if (pendingRunning) return;
        pendingRunning = true;
        let pending = null;
        try {
            pending = await new Promise((resolve) => {
                browser.storage.local.get(DB_KEY.pendingInsight, (data) => {
                    resolve(data[DB_KEY.pendingInsight]);
                });
            });
            // Consume while still holding the lock so a racing consumer
            // (DOMContentLoaded vs storage.onChanged) can never double-run.
            if (pending && pending.action) {
                browser.storage.local.remove(DB_KEY.pendingInsight);
            }
        } finally {
            pendingRunning = false;
        }

        if (!pending || !pending.action) return;

        // In the hub the insight view lives in the same document: bring it to
        // the front before the card starts streaming (the shell may still be
        // showing the chat or the settings). Standalone pages have no hook.
        if (typeof window.hubShowView === 'function') window.hubShowView('insight');

        const action = pending.action;
        const buttonElement = document.getElementById(`ac_${action.id}`);
        if (buttonElement) addClass(buttonElement, "disabled");

        const runtimeConfig = await getRuntimeConfig();
        if (!runtimeConfig || !runtimeConfig.apiUrl) {
            const confirmed = await confirm(`${browser.i18n.getMessage("apiConfigGuidance")}`, {
                okText: browser.i18n.getMessage("goToConfig")
            });
            if (confirmed) {
                openApiConfiguration();
            }
            if (buttonElement) removeClass(buttonElement, "disabled");
            return;
        }

        if (!pending.selectionText) {
            balert(browser.i18n.getMessage("insightifyPageError1"));
            if (buttonElement) removeClass(buttonElement, "disabled");
            return;
        }

        const msgId = `msg_${Date.now()}`;
        const sourceTitle = pending.title || browser.i18n.getMessage("Insightify");
        const item = {
            url: pending.url || '',
            title: `${action.name} : ${sourceTitle.replaceAll("\"", "'")}`,
            content: `<strong>${browser.i18n.getMessage("waitMessage")}</strong>`,
            ctime: new Date().toLocaleString(),
            msgId
        };

        const itemHTML = createItemHTML(item);
        const doc = parser.parseFromString(itemHTML, 'text/html');
        const newCard = doc.body.firstChild.cloneNode(true);
        prependCard(newCard);

        const docInfo = {
            title: sourceTitle,
            content: pending.selectionText,
            url: pending.url || ''
        };

        await processInsight(action.prompt, docInfo, msgId, {
            dsService: action.dsService || '',
            finish: (summary) => {
                item.content = summary;

                if (insightList.length >= MAX_INSIGHTS) {
                    insightList.shift();
                }

                insightList.push(item);
                browser.storage.local.set({ [DB_KEY.insightList]: insightList });
                if (buttonElement) removeClass(buttonElement, "disabled");
                setupInsightCard(true, newCard, item);
            },
            error: (err) => {
                if (buttonElement) removeClass(buttonElement, "disabled");
                if (err.name !== 'AbortError') {
                    console.error('ProcessInsight error:', err);
                    replaceElementContent(
                        document.getElementById(msgId),
                        browser.i18n.getMessage("cllamaError")
                    );
                }
            }
        });
    }

    // Initialize
    loadInsights();
    loadActions();
    i18n();
    runPendingInsight();

    // Pick up a pending right-click insight even when the sidebar is already
    // open (the page won't reload in that case, so DOMContentLoaded alone is
    // not enough).
    browser.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes[DB_KEY.pendingInsight] && changes[DB_KEY.pendingInsight].newValue) {
            runPendingInsight();
        }
    });

    // Pick up recipes created while the sidebar is open (e.g. by the model
    // through the save_insight_action tool) — no reload needed.
    browser.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes[DB_KEY.actionList]) {
            reloadActions();
        }
    });
});