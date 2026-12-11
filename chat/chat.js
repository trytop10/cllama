import { getService, getImageServiceInstance } from '../js/client/client.mjs';
import { providerLabel, apiEntryLabel, apiEntryId, resolveApiEntry } from '../js/api-providers.mjs';
import { chat, i18n, DB_KEY, getRuntimeConfig, setRuntimeConfig, abortSession, generateImages, loadSkills, applySkillArguments, applyArtifact, loadPendingArtifact, loadPendingChoice, clearPendingChoice, clearPendingArtifact, clearPendingRejected, removePendingDraft, artifactTargetLabel, parseChoiceOptions, collectArtifactDraftsDetailed, setPendingChoice, setPendingArtifact, recordUserAction, recordPageEvent, recordAppViewEvent, loadScenarioLearn, setLearnEnabled, removeLesson, clearLessons, loadBookmarks, toggleBookmark, deleteBookmark, buildToolContext, startSkillRun, finishSkillRun, loadMcpAppAutoRender, loadMcpAppDebug, loadSkillSelection, saveSkillSelection, removeSkillSelection } from '../js/cllama.js';
import { buildLessonsBlock, buildReflectExcerpt, reflectReadiness, REFLECT_PROMPT, LESSONS_INJECT_CHARS, REFLECT_MIN_MESSAGES } from '../js/scenario-learn.mjs';
import { normalizeScenarioList, resolveScenario, scenarioFamilyGroups, validateScenarioRuntime, parseLeadingMentions, applyCompressions, resolveJudgeEntry, normalizeRoundtableMaxSpeakers } from '../js/scenario-roles.mjs';
import { buildCharacterSystemPrompt, buildCompareMessages, buildRoundtableMessages, buildJudgeContext, parseJudgeAnswer, sanitizeCharacterAnswer, COMPRESSION_SYSTEM_PROMPT, buildCompressionInput, formatCompressedBlock } from '../js/prompt-assembly.mjs';
import { replyModeLabel } from '../js/reply-modes.mjs';
import { bookmarkId, bookmarkText, groupBookmarks, sortBookmarks } from '../js/chat-bookmarks.mjs';
import { getMcpServerByName, initMcpTools, loadMcpServers, readMcpResource } from '../js/mcp.mjs';
import { runTool, getTool, getMcpReady, listTools } from '../js/skill-tools.mjs';
import { buildMcpSkills, serverIdFromSkillId } from '../js/mcp-skills.mjs';
import { MCP_APP_CONSOLE_TYPE, MCP_APP_ERROR_TYPE, MCP_APP_GET_HTML_TYPE, MCP_APP_HTML_MAX, MCP_APP_HTML_TYPE, MCP_APP_NETWORK_TYPE, MCP_APP_HTML_MIME_PREFIX, MCP_APP_INIT_TIMEOUT_MS, MCP_APP_METHODS, MCP_APP_PROTOCOL_VERSION, MCP_APP_READY_TIMEOUT_MS, MCP_APP_READY_TYPE, MCP_APP_RENDERED_TYPE, MCP_APP_RENDER_TYPE, MCP_APP_SANDBOX_PAGE, MCP_APP_TRACE_TEXT_MAX, MCP_APP_VIEW_ERROR_TYPE, buildAppDiagnostics, buildInitResult, clampPayload, createAppTrace, formatTraceEntry, hostCapabilities, hostSupportsSandboxPages, isAllowedAppLink, isAppToolAllowed, makeAppRef, normalizeAppRefs, parseAppMessage, pickViewHtml, resolveAppToolName } from '../js/mcp-apps.mjs';
import { browser } from '../js/browser.mjs';
import { marked } from '../js/marked.mjs';
import { balert, confirm } from '../js/dialog.mjs';
import { TextProcessor } from '../js/text-processor.mjs';
import { buildChatHtml, buildExportFileName, formatDateTime } from '../js/chat-export.mjs';
import { findMatches, searchHistoryStore } from '../js/chat-search.mjs';
import { formatUsage } from '../js/token-usage.mjs';
import { copyToClipboard, thinkCollapseExpanded } from '../js/marked/copy.mjs';
import { escapeHtml, exportFile, findMatchingParentNode, formatTimestamp, getQueryParam, openPrintView, replaceElementContent, replaceThinkTags, sendToContentScript } from '../js/util.js';

document.addEventListener("DOMContentLoaded", async () => {
    // API configuration settings
    let apiSettings = {
        temperature: 1,
        top_p: 0.9,
        think: false
    };

    // DOM element references
    const messagesContainer = document.getElementById('messages');
    const msgInput = document.getElementById('msgInput');
    const chatCategory = document.getElementById("chatCategory");
    const sendButton = document.getElementById("sendBtn");
    const cancelButton = document.getElementById("cancelBtn");
    const bFish = document.getElementById("b_fish");
    const bImage = document.getElementById("b_image");
    const bImageUpload = document.getElementById("imageUpload");
    const bCollapseAll = document.getElementById("b_collapseAll");
    const bExpandAll = document.getElementById("b_expandAll");
    const skillPicker = document.getElementById("skillPicker");
    const mentionPicker = document.getElementById("mentionPicker");
    const skillBar = document.getElementById("skillBar");
    const skillNameSpan = document.getElementById("skillName");
    const bSkillSettings = document.getElementById("b_skillSettings");
    const bMcpSettings = document.getElementById("b_mcpSettings");
    const bSkillRuns = document.getElementById("b_skillRuns");
    const bSearch = document.getElementById("b_search");
    const searchBar = document.getElementById("chatSearch");
    const searchInput = document.getElementById("searchInput");
    const searchScope = document.getElementById("searchScope");
    const searchCount = document.getElementById("searchCount");
    const searchPrev = document.getElementById("searchPrev");
    const searchNext = document.getElementById("searchNext");
    const searchClose = document.getElementById("searchClose");
    const searchResults = document.getElementById("chatSearchResults");
    const bBookmarks = document.getElementById("b_bookmarks");
    const compressBadge = document.getElementById("compressBadge");
    const compressBadgeCount = document.getElementById("compressBadgeCount");
    const compressStatus = document.getElementById("compressStatus");
    const compressModalEl = document.getElementById("compressModal");
    const compressList = document.getElementById("compressList");
    const compressClearAll = document.getElementById("compressClearAll");
    const bookmarkPanel = document.getElementById("bookmarkPanel");
    const scenarioCluster = document.getElementById("scenarioCluster");

    // The unified hub (hub/hub.html) embeds this page (body[data-hub="1"]).
    // Navigations must then retarget: management pages open in a tab so the hub
    // (and a running answer) stays alive, while scenario switches reload the hub
    // itself — the scenario id, the target session and the search/bookmark jumps
    // all travel as URL params that this page reads on load either way.
    const isHubPage = () => document.body?.dataset.hub === '1';
    const chatPageUrl = (query) => isHubPage() ? `/hub/hub.html${query}` : `./chat.html${query}`;
    const openManagementPage = (path) => {
        try {
            const opened = browser.tabs.create({ url: browser.runtime.getURL(path) });
            if (opened?.catch) opened.catch(err => console.warn('Failed to open the page:', err));
        } catch (err) {
            console.warn('Failed to open the page:', err);
        }
    };

    if (bSkillSettings) {
        // The title comes from the markup (`.i18n`, key expSkills) — setting it
        // here too would let the two mechanisms fight.
        bSkillSettings.addEventListener('click', (e) => {
            e.preventDefault();
            if (isHubPage()) {
                // Skills live inside the hub's chat view; switching pages keeps
                // this page (and a running answer) alive.
                location.hash = '#view-chat/skills';
                return;
            }
            const ccId = getQueryParam("id");
            location.href = ccId ? `./skills.html?id=${ccId}` : './skills.html';
        });
    }
    if (bMcpSettings) {
        // MCP servers were split out of the skills page (2026-12), so the
        // composer offers its own entry: the hub's own pane, or the standalone
        // page that still carries the MCP section.
        bMcpSettings.addEventListener('click', (e) => {
            e.preventDefault();
            if (isHubPage()) {
                location.hash = '#view-chat/mcp';
                return;
            }
            const ccId = getQueryParam("id");
            location.href = ccId ? `./skills.html?id=${ccId}` : './skills.html';
        });
    }
    if (bSkillRuns) {
        // The audit trail lives on its own page so the Skill configuration page
        // stays about configuration (see AGENTS.md §7.7).
        bSkillRuns.addEventListener('click', (e) => {
            e.preventDefault();
            if (isHubPage()) {
                // The run history is one of the chat view's own pages; switch in place.
                location.hash = '#view-chat/runs';
                return;
            }
            const ccId = getQueryParam("id");
            location.href = ccId ? `./skill-runs.html?id=${ccId}` : './skill-runs.html';
        });
    }
    
    // About menu: the anchors keep their href (middle-click and "copy link" work),
    // but a plain click goes through tabs.create so it behaves the same in the
    // Chrome side panel and in the Firefox sidebar.
    document.querySelectorAll('#aboutMenu a[href]').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const url = link.getAttribute('href');
            try {
                const opened = browser.tabs.create({ url });
                if (opened?.catch) opened.catch(err => console.warn('Failed to open the About link:', err));
            } catch (err) {
                console.warn('Failed to open the About link:', err);
            }
        });
    });

    // Tooltips of the toolbar icons come from the HTML (`class="i18n"
    // i18n="title" title="<message key>"`, applied by i18n() at the end of this
    // handler), so there is exactly one place to look for them.
    if (bCollapseAll) {
        bCollapseAll.addEventListener('click', (e) => {
            e.preventDefault();
            const messages = messagesContainer.querySelectorAll('.message');
            messages.forEach(msg => msg.classList.add('collapsed-message'));
        });
    }

    if (bExpandAll) {
        bExpandAll.addEventListener('click', (e) => {
            e.preventDefault();
            const messages = messagesContainer.querySelectorAll('.message');
            messages.forEach(msg => msg.classList.remove('collapsed-message'));
        });
    }

    // Scenario learning controls: "Reflect" runs one review turn (see
    // runReflection), the other button toggles the learned-notes of this scenario.
    // Both are manual by design — nothing about learning happens on its own, and
    // both only exist for a real chat scenario (updateLearnControls decides).
    const bReflect = document.getElementById("b_reflect");
    if (bReflect) {
        bReflect.addEventListener('click', (e) => {
            e.preventDefault();
            if (!hasScenario()) return;
            const state = reflectReadiness(historyMessages, { busy: !stopFlag });
            if (!state.ready) {
                // Greyed out, but a click still explains why instead of doing
                // nothing (a hard disable would also kill the tooltip).
                if (!state.busy) appendArtifactNote(reflectNeedMoreText(state), false);
                return;
            }
            runReflection();
        });
    }
    const bLessons = document.getElementById("b_lessons");
    if (bLessons) {
        bLessons.addEventListener('click', (e) => {
            e.preventDefault();
            if (!hasScenario()) return;
            toggleLessonPanel();
        });
    }
    
    // User-resizable message input. Height is changed by dragging the handle
    // that sits above the textarea (see #msgResizeHandle). The textarea height
    // is clamped between the current (default) height and 2/3 of the current
    // window height; window resize updates the upper bound live.
    function setupResizableInput() {
        if (!msgInput) return;
        const handle = document.getElementById('msgResizeHandle');
        const baseHeight = msgInput.offsetHeight || 60; // current (default) height
        let maxHeight = Math.max(baseHeight, Math.floor(window.innerHeight * 2 / 3));
        function applyInputLimits() {
            // "Max height = 2/3 of the current window height", never below the base.
            maxHeight = Math.max(baseHeight, Math.floor(window.innerHeight * 2 / 3));
            msgInput.style.minHeight = baseHeight + 'px';
            msgInput.style.maxHeight = maxHeight + 'px';
        }
        applyInputLimits();
        window.addEventListener('resize', applyInputLimits);

        if (!handle) return;
        handle.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            const startY = e.clientY;
            const startH = msgInput.offsetHeight;
            const onMove = (ev) => {
                // Grabbing the top edge: pulling it up grows the input,
                // pushing it down shrinks it.
                const dy = ev.clientY - startY;
                const h = Math.max(baseHeight, Math.min(maxHeight, startH - dy));
                msgInput.style.height = h + 'px';
            };
            const onUp = () => {
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
                document.body.style.userSelect = '';
                document.body.style.cursor = '';
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
            document.body.style.userSelect = 'none';
            document.body.style.cursor = 'ns-resize';
        });
    }
    setupResizableInput();

    const ccId = getQueryParam("id");

    // State variables
    let stopFlag = true;
    let historyMessages = [];
    // Compression summaries of the conversation on screen. They are persisted
    // with the session and applied when building a model context (never shown
    // as chat bubbles).
    let currentCompressions = [];
    // Compression panel state: the modal instance and whether an automatic
    // compression request is currently running.
    let compressModal = null;
    let compressing = false;
    // Ask before sending once a context grows past this estimate; keep the most
    // recent exchanges raw so the model still sees the immediate conversation.
    const COMPRESSION_TRIGGER_TOKENS = 6000;
    const COMPRESSION_KEEP_RECENT = 6;
    let responseId = null;
    // Image generation has no text session: its own controller is what the
    // stop button aborts (and what cancels the 180s request timeout).
    let imageAbortController = null;
    let lastScrollTop = messagesContainer.scrollTop;
    let stopScrollFlag = false;
    let currentModel = "";
    let currentServiceConfig = null; // Currently active data source config from dsList
    // The "no provider configured" notice is one bubble, not a log: the hub
    // keeps Settings and Chat in one document, so saving a provider has to
    // remove it (and refilling the toolbar) without a reload.
    let configGuidanceEl = null;
    let lastProviderSignature = '';
    let modelRefreshTimer = null;
    let currentConfigurations = [];
    let apiSettingsPopover;
    let historyMemory = true;
    let activeSkill = null;    // Currently fixed skill (or null)
    let activeSkillArgs = '';  // Argument string captured when "/skill args..." ran
    let skillDisabled = true; // true => "No Skill (off)" mode: no Skill injection. This is the default state.
    // Set as soon as the user picks / clears a Skill explicitly. An in-flight
    // refreshSkills() must not overwrite that choice with the value it read from
    // storage before the (async) save landed — that race made a freshly selected
    // Skill silently fall back to "No Skill", so the next turn ran without it.
    let skillSelectionDirty = false;
    let skills = [];           // All available skills
    // Server ids that currently qualify for an automatic MCP Skill (enabled +
    // autoSkill). Used to tell "still probing" from "server was removed" when a
    // remembered `mcp:<id>` choice cannot be resolved yet (see
    // applyStoredSkillSelection). Never persisted.
    let mcpSkillServerIds = new Set();
    let skillPickerOpen = false;
    let skillHighlight = -1;
    // Character mention picker (typing "@"): keyboard-driven single pick; the
    // inserted token is `@[name]` so it can be removed as one unit.
    let mentionPickerOpen = false;
    let mentionHighlight = -1;
    // Scenario samples the user closed in this page session, keyed by
    // "<scenarioId>:<sessionId>", so switching sessions back and forth does not
    // bring a dismissed hint back.
    const dismissedSamples = new Set();
    // When the current turn started: lets the page tell apart the cards the tools
    // created during this turn from cards left over from earlier turns.
    let turnStartedAt = 0;
    // The sub-conversation currently on screen. Together with the scenario id it
    // forms the key that pending cards are stamped with (see sessionKey()), so a
    // list asked in one chat is never rendered inside another one.
    // Kept in sync by loadChatHistory() and the "new session" button.
    let currentSessionId = 0;
    // The assistant bubble of the running turn (tool-step traces are attached to
    // it) and the page the turn was started from (handed to tools via ctx).
    let currentAssistantBlock = null;
    let turnPageUrl = null;
    let turnPageTitle = null;
    // Interactive MCP App views (see AGENTS.md §7.13): whether a view renders as
    // soon as a tool produces one, and the references collected during the
    // running turn — they are attached to the assistant record so the views can
    // be rebuilt after a reload (the frames themselves are torn down).
    let mcpAppAutoRender = true;
    // Debug mode for MCP Apps: mirrors each view's console into this page and
    // shows its handshake timeline on the card (see AGENTS.md §7.13). The trace
    // itself is always recorded — this only controls what is *shown*.
    let mcpAppDebug = false;
    // Character bubbles normally show only the character name. When this
    // preference is on, the header becomes "Name · model" so it is easy to see
    // which persona answered with which model.
    let characterNameWithModel = false;
    let pendingAppRefs = [];
    // Cached data source list, so scenario/Skill model bindings can be resolved
    // synchronously while sending.
    let dsListCache = [];
    // Global roundtable judge (base.judgeService), read with the data sources.
    let judgeServiceCache = '';
    // Scenario learning (see js/scenario-learn.mjs): the notes imported for this
    // scenario and whether they are injected. Always driven by explicit clicks -
    // nothing here changes on its own.
    let learnState = { enabled: true, lessons: [], revisions: [], updatedAt: 0 };
    // Whether the learned-notes panel is expanded (pure UI state).
    let lessonPanelOpen = false;
    // True while a reflection turn runs, so its numbered list is turned into
    // clickable candidates just like a builder Skill's answer would be.
    let reflectInProgress = false;
    // The fixed "Skill" that carries the reflection prompt. It declares no tools
    // and is never offered in the "/" picker: a reflection is a normal turn whose
    // only output is a proposal.
    const REFLECT_SKILL = {
        id: '__reflect__',
        name: browser.i18n.getMessage('reflectTitle') || 'Reflection',
        prompt: REFLECT_PROMPT,
        tools: [],
        // Learned notes are read by the user, so they follow the interface
        // language instead of the language the model happens to answer in
        // (see cllama.js chat() -> withUiLanguageRule).
        uiLanguage: true
    };

    /**
     * Identity of the conversation on screen: "<scenarioId>:<sessionId>". Pending
     * cards (option lists, draft confirmations) are stamped with it, so a list the
     * model displayed in one scenario/session is never re-rendered as a question
     * inside another one (it would look like it was asked here).
     * @returns {string}
     */
    function sessionKey() {
        return `${ccId || '0'}:${currentSessionId}`;
    }

    /**
     * Whether a pending card (option list or draft proposal) belongs to the
     * conversation currently on screen. Cards written before this field existed
     * carry no stamp and are accepted everywhere.
     * @param {Object|null} pending - Pending card read from storage
     * @returns {boolean}
     */
    function belongsToThisSession(pending) {
        return !pending?.sessionKey || pending.sessionKey === sessionKey();
    }

    /**
     * The chat scenario currently on screen, or null for "chat only" (id 0).
     * @returns {Object|null} chatTpaList entry
     */
    function currentScenarioConfig() {
        if (!ccId || ccId === '0' || !currentConfigurations.length) return null;
        return resolveScenario(ccId, currentConfigurations, { translate: (key) => browser.i18n.getMessage(key) }) || null;
    }

    /**
     * Header text of a character answer. The default is just the character
     * name; the user can turn on "Name · model" to see which model answered.
     * @param {Object} record - Assistant history record
     * @returns {string} Display name
     */
    function characterDisplayName(record) {
        const name = String(record?.characterName || '').trim();
        if (!name) return '';
        if (!characterNameWithModel) return name;
        const model = String(record?.model || '').trim();
        return model ? `${name} · ${model}` : name;
    }

    /**
     * Refresh the sender labels of the character bubbles that are on screen.
     * Only records with a `characterName` are touched, so single-chat answers
     * keep showing the model name they always used.
     * @returns {void}
     */
    function updateCharacterNameDisplay() {
        if (!messagesContainer) return;
        messagesContainer.querySelectorAll('.bot-message').forEach((block) => {
            const timestamp = block.dataset.timestamp;
            const record = historyMessages.find((item) =>
                item?.role === 'assistant'
                && String(item.rtime) === String(timestamp)
            );
            if (!record?.characterName) return;
            const sender = block.querySelector('.message-sender');
            if (sender) sender.textContent = characterDisplayName(record);
        });
    }

    /**
     * Resolve mention ids to display names. Stored records keep only ids, so a
     * reloaded conversation uses the scenario's current names; a record written
     * before `mentionNames` existed falls back to the id when the character is
     * gone.
     * @param {Array<string>|string|null} ids - Addressed character ids
     * @param {Array<Object>} [characters] - Characters to resolve against
     * @returns {Array<string>} Display names
     */
    function mentionNamesForIds(ids, characters = null) {
        const list = Array.isArray(ids) ? ids : (ids ? [ids] : []);
        if (!list.length) return [];
        const source = Array.isArray(characters)
            ? characters
            : (currentScenarioConfig()?.characters || []);
        return list.map((id) => {
            const character = source.find((item) => String(item.id) === String(id));
            return character?.name || String(id);
        });
    }

    /**
     * Text a user bubble shows/copies: the stored content is clean (no routing
     * tokens), so mentions are prefixed here for display and clipboard.
     * @param {Object} record - User history record
     * @returns {string} Display text
     */
    function userDisplayContent(record) {
        const content = String(record?.content ?? '');
        const names = Array.isArray(record?.mentionNames) && record.mentionNames.length
            ? record.mentionNames
            : mentionNamesForIds(record?.addressedTo);
        if (!names.length) return content;
        const prefix = names.map((name) => `@${String(name)}`).join(' ');
        return content ? `${prefix} ${content}` : prefix;
    }

    /**
     * Show a blocking notice when the selected scenario cannot run on this
     * device (missing judge, missing main scenario, image model with personas).
     * Roundtable execution itself is added in the next stage; until then the
     * notice also explains that the mode is not runnable yet.
     * @returns {Object} Runtime validation result
     */
    function updateScenarioRuntimeNotice() {
        const notice = document.getElementById('scenarioRuntimeNotice');
        const scenario = currentScenarioConfig();
        if (!notice) return { ok: true };
        if (!scenario) {
            notice.classList.add('d-none');
            notice.textContent = '';
            return { ok: true };
        }

        const result = validateScenarioRuntime(scenario, {
            dsList: dsListCache,
            judgeService: judgeServiceCache
        });
        if (result.ok) {
            notice.classList.add('d-none');
            notice.textContent = '';
            return result;
        }

        const key = result.reason === 'needsJudge' ? 'judgeModelMissing'
            : result.reason === 'judgeNotDecision' ? 'judgeModelNotDecision'
                : result.reason === 'missingMain' ? 'variantMissingMain'
                    : 'characterModelType';
        const message = browser.i18n.getMessage(key)
            || result.message
            || 'This scenario cannot run here.';
        notice.textContent = message;
        notice.classList.toggle('d-none', !notice.textContent);
        return result;
    }

    /**
     * The API entry a scenario binds, if any.
     * @returns {string|null} dsList entry id
     */
    function scenarioServiceId() {
        return currentScenarioConfig()?.dsService || null;
    }

    /**
     * Resolve the data-source key that will answer the next message.
     * A Skill bound to a specific source wins, then the scenario's own binding,
     * and finally the source selected in the toolbar. Character-level bindings
     * are inserted here once the multi-character pipeline lands.
     * @returns {string|null} Entry id, or null for the current/default source
     */
    function effectiveServiceKey() {
        return activeSkill?.dsService || scenarioServiceId() || null;
    }

    /**
     * The data-source configuration that will answer the next message.
     * @param {string|null} [overrideId] - Already-resolved entry id
     * @returns {Object|null} Data-source entry (or the base config)
     */
    function effectiveServiceConfig(overrideId = null) {
        const key = overrideId || effectiveServiceKey();
        if (key) {
            const entry = resolveApiEntry(dsListCache, key);
            if (entry) return entry;
        }
        return currentServiceConfig;
    }

    /**
     * Whether the next message may carry attachments at all. `multimodal` is the
     * single capability switch for images, PDF, audio and video.
     * @param {string|null} [overrideId] - Already-resolved override entry id
     * @returns {boolean}
     */
    function supportsAttachments(overrideId = null) {
        const entry = effectiveServiceConfig(overrideId);
        if (!entry) return false;
        // Image models accept attachments as reference images (img2img), even
        // when the entry does not advertise the text-multimodal flag.
        if (entry.modelType === 'image') return true;
        return entry.multimodal === true;
    }

    /**
     * Enable or disable the attachment button for the effective model. The whole
     * button is disabled (not just images): a model that does not advertise
     * attachment support must not receive any file.
     * @returns {void}
     */
    function updateAttachmentAvailability() {
        if (!bImage) return;
        const supported = supportsAttachments();
        bImage.classList.toggle('attachment-disabled', !supported);
        bImage.setAttribute('aria-disabled', supported ? 'false' : 'true');
        bImage.title = browser.i18n.getMessage(supported ? 'uploadFile' : 'multimodalUnsupported') || '';
        if (bImageUpload) bImageUpload.disabled = !supported;
        updateModelKindUi();
    }

    /**
     * The placeholder tells the user what the input means for this model kind.
     * Skills stay available for image models: many of them are pure
     * text-to-image prompt templates, and a Skill that needs tools is reported
     * when it runs instead of being silently removed from the picker.
     */
    function updateModelKindUi() {
        const entry = effectiveServiceConfig();
        const modelType = entry?.modelType || 'text';
        const isImage = modelType === 'image';
        const isVideo = modelType === 'video';

        if (msgInput) {
            const key = isImage ? 'imageInputPlaceholder' : isVideo ? 'videoInputPlaceholder' : 'inputMessage';
            msgInput.placeholder = browser.i18n.getMessage(key)
                || (isImage ? 'Describe the image you want to generate…'
                    : isVideo ? 'Video generation is not available yet.' : '');
        }
    }

    /**
     * Load the available skills from storage (and kick off MCP tool
     * registration in the background — chat() awaits the readiness promise
     * only when tools are actually needed, so startup is never blocked).
     */
    async function refreshSkills() {
        initMcpTools().catch(e => console.warn('[MCP] init failed:', e));
        // Rendering preference for MCP App views (see §7.13), read here so the
        // very first turn already honours it.
        mcpAppAutoRender = await loadMcpAppAutoRender();
        mcpAppDebug = await loadMcpAppDebug();
        const stored = await loadSkills();
        // Automatic Skills of MCP servers with `autoSkill` on. They are derived
        // from the server list + the tools registered so far and are NEVER
        // stored in skillList, so the Skills page keeps showing only Skills the
        // user created (see js/mcp-skills.mjs). Deriving costs no network call:
        // a server that is still being probed simply contributes nothing yet,
        // and the getMcpReady() hook at startup rebuilds the list afterwards.
        let mcpSkills = [];
        try {
            const servers = await loadMcpServers();
            mcpSkillServerIds = new Set(servers
                .filter(s => s && s.autoSkill === true && s.enabled !== false && s.id !== undefined && s.id !== null)
                .map(s => String(s.id)));
            const derived = buildMcpSkills(servers, listTools());
            mcpSkills = derived.skills;
            for (const skip of derived.skipped) {
                if (skip.reason === 'duplicate-name') {
                    console.warn(`[MCP] "${skip.server?.name}": automatic Skill skipped — another server uses the same name.`);
                }
            }
        } catch (e) {
            console.warn('[MCP] failed to derive automatic Skills:', e);
        }
        skills = [...stored, ...mcpSkills];
        // The Skill list is finally available, so a choice remembered for this
        // conversation can be resolved to a real Skill (a chat may have loaded
        // before the list was ready).
        await applyStoredSkillSelection({ skillsReady: true });
    }

    /**
     * React to Skill list changes made while this page stays open — either by
     * the model itself (save_skill tool, e.g. when a webpage is compiled into a
     * Skill) or by the Skill management page in another tab — so the "/" picker
     * and the status capsule stay in sync without a reload.
     * @param {Object} changes - Storage change payload
     * @param {string} area - Storage area name
     */
    /**
     * Re-point the fixed Skill at the rebuilt list after refreshSkills(): keeps
     * edits (name/description/tools) and drops a Skill that no longer exists —
     * including an automatic MCP Skill whose server was deleted or disabled.
     * @returns {void}
     */
    function syncActiveSkillAfterRefresh() {
        if (activeSkill) {
            const still = skills.find(s => String(s.id) === String(activeSkill.id));
            if (still) activeSkill = still;
            else { activeSkill = null; activeSkillArgs = ''; }
        }
        closeSkillPicker();
        renderActiveSkillBar();
    }

    function handleSkillStorageChange(changes, area) {
        if (area !== 'local' || !changes[DB_KEY.skillList]) return;
        refreshSkills().then(() => syncActiveSkillAfterRefresh());
    }

    /**
     * MCP server configuration changed (server added / edited / removed, or its
     * `autoSkill` toggle flipped). Re-register the tools first — a derived Skill
     * can only list tools that exist — then rebuild the automatic Skills.
     * No storage cleanup is needed: they are derived, never stored.
     * @param {Object} changes - Storage change payload
     * @param {string} area - Storage area name
     */
    function handleMcpServersStorageChange(changes, area) {
        if (area !== 'local' || !changes[DB_KEY.mcpServers]) return;
        initMcpTools()
            .catch(e => console.warn('[MCP] re-init after config change failed:', e))
            .then(() => refreshSkills())
            .then(() => syncActiveSkillAfterRefresh());
    }

    /**
     * Update the skill status capsule. Three states: a fixed Skill
     * (activeSkill != null), "Auto" (activeSkill == null, model may self-select),
     * and "No Skill / off" (skillDisabled). Hidden entirely when there are no
     * configured Skills.
     */
    function renderActiveSkillBar() {
        updateAttachmentAvailability();
        if (!skillBar || !skillNameSpan) return;
        const clearSkillBtn = skillBar.querySelector("#clearSkill");
        const labelEl = skillBar.querySelector(".skill-bar-label");
        // No usable skills => the bar shows nothing, but it must keep its box in
        // the layout: hiding it with `display: none` would let the Skill settings
        // gear jump to the left end of the toolbar and sit lower than usual.
        if (!skills.length) {
            skillBar.classList.remove('d-none');
            skillBar.classList.add('d-flex', 'skill-bar-empty');
            return;
        }
        skillBar.classList.remove('d-none', 'skill-bar-empty');
        skillBar.classList.add('d-flex');

        if (skillDisabled) {
            if (labelEl) labelEl.style.display = '';
            skillNameSpan.textContent = browser.i18n.getMessage("skillNoSkill") || 'No Skill';
            skillBar.title = browser.i18n.getMessage("skillBarOffHint") || 'Skills are off. Click to pick one or enable Auto.';
            if (clearSkillBtn) clearSkillBtn.style.display = 'none';
        } else if (activeSkill) {
            if (labelEl) labelEl.style.display = '';
            skillNameSpan.textContent = activeSkill.name;
            skillBar.title = browser.i18n.getMessage("skillBarFixedHint") || 'AI will use this Skill';
            if (clearSkillBtn) clearSkillBtn.style.display = '';
        } else {
            // Auto mode: AI picks a Skill when relevant. Keep the same capsule
            // shape (icon prefix + status) as when a Skill is fixed.
            skillNameSpan.textContent = browser.i18n.getMessage("skillAutoSelect") || 'Auto-select Skill';
            skillBar.title = browser.i18n.getMessage("skillBarAutoHint") || 'AI will choose a Skill when relevant. Click to pick one.';
            if (clearSkillBtn) clearSkillBtn.style.display = 'none';
        }
    }

    /**
     * The current Skill choice in the shape that gets stored: a fixed Skill (with
     * its inline args), Auto, or "off".
     * @returns {Object} { skillId, args } | { auto: true } | { disabled: true }
     */
    function currentSkillSelection() {
        if (skillDisabled) return { disabled: true };
        if (activeSkill) return { skillId: activeSkill.id, args: activeSkillArgs || '' };
        return { auto: true };
    }

    /**
     * Remember the choice for *this conversation only* (DB_KEY.skillSelection):
     * reopening the chat brings it back, and no other chat is affected — the user
     * should not have to pick the same Skill again and again.
     * @returns {void}
     */
    function persistSkillSelection() {
        skillSelectionDirty = true;
        saveSkillSelection(sessionKey(), currentSkillSelection())
            .catch((e) => console.warn('Failed to remember the Skill selection:', e));
    }

    /**
     * Apply the choice remembered for the conversation on screen.
     * @param {Object} [opts] - { skillsReady } true once the Skill list is loaded,
     *   { force } true when a conversation switch must win over an explicit
     *   choice made in the previous one
     * @returns {Promise<void>}
     */
    async function applyStoredSkillSelection({ skillsReady = false, force = false } = {}) {
        // A choice made here is newer than anything a background refresh read
        // from storage. Only a conversation switch (force) may override it.
        if (skillSelectionDirty && !force) return;
        if (force) skillSelectionDirty = false;
        let entry = null;
        try {
            entry = await loadSkillSelection(sessionKey());
        } catch (e) {
            console.warn('Failed to read the remembered Skill selection:', e);
            return;
        }
        // The user picked / cleared a Skill while we were reading storage: that
        // choice is newer than the value we just read, even across a switch.
        if (skillSelectionDirty) return;
        if (!entry) {
            // No memory for THIS conversation → fall back to the page default
            // ("No Skill"), never to whatever the previous conversation happened
            // to have selected: the choice belongs to the conversation, not to
            // the page. (Nothing is written back here — an entry is only created
            // by an explicit choice, so browsing chats leaves no trace.)
            activeSkill = null;
            activeSkillArgs = '';
            skillDisabled = true;
            closeSkillPicker();
            renderActiveSkillBar();
            return;
        }

        if (entry.skillId) {
            const skill = skills.find((s) => String(s.id) === String(entry.skillId));
            // The list may still be loading: wait for refreshSkills() rather than
            // silently degrading to "off".
            if (!skill) {
                if (!skillsReady) return;
                // An automatic MCP Skill exists only while its server is enabled
                // *and* its tools are registered. At startup the probe may still
                // be running, so keep the remembered choice instead of deleting
                // it (the getMcpReady() hook refreshes the list afterwards).
                const serverId = serverIdFromSkillId(String(entry.skillId));
                if (serverId && mcpSkillServerIds.has(serverId)) {
                    // Still probing: do not delete the remembered choice, but
                    // never leave another conversation's Skill on the bar.
                    activeSkill = null;
                    activeSkillArgs = '';
                    skillDisabled = true;
                    closeSkillPicker();
                    renderActiveSkillBar();
                    return;
                }
                // The Skill was deleted meanwhile — drop the stale entry.
                removeSkillSelection(sessionKey()).catch(() => {});
                return;
            }
            activeSkill = skill;
            activeSkillArgs = entry.args || '';
            skillDisabled = false;
        } else if (entry.auto) {
            activeSkill = null;
            activeSkillArgs = '';
            skillDisabled = false;
        } else {
            activeSkill = null;
            activeSkillArgs = '';
            skillDisabled = true;
        }
        closeSkillPicker();
        renderActiveSkillBar();
    }

    /**
     * Show the skill picker filtered by the typed query.
     * @param {string} query - Text after the leading "/"
     */
    function openSkillPicker(query) {
        if (!skillPicker) return;
        const q = (query || '').toLowerCase();

        if (!skills.length) {
            skillPicker.innerHTML = `<div class="skill-picker-empty">${browser.i18n.getMessage("skillPickerEmpty")}</div>`;
            skillPicker.style.display = 'block';
            skillPickerOpen = true;
            skillHighlight = -1;
            return;
        }

        const matches = skills.filter(s => !q || s.name.toLowerCase().includes(q) || (s.description || '').toLowerCase().includes(q));

        if (!matches.length) {
            skillPicker.innerHTML = `<div class="skill-picker-empty">${browser.i18n.getMessage("skillPickerNoMatch")}</div>`;
            skillPicker.style.display = 'block';
            skillPickerOpen = true;
            skillHighlight = -1;
            return;
        }

        skillHighlight = -1;
        const isAutoState = !activeSkill && !skillDisabled;
        // State-control rows ("Auto" / "No Skill"). While in Auto + a typed query
        // we keep the list focused on matching Skills; otherwise expose the
        // controls so the user can switch mode.
        const autoRow =
            `<div class="skill-picker-item skill-picker-autoskill" data-auto="1">
                <span class="skill-picker-name">${browser.i18n.getMessage("skillAutoSelect") || "Let AI choose a Skill"}</span>
              </div>`;
        const offRow =
            `<div class="skill-picker-item skill-picker-autoskill" data-off="1">
                <span class="skill-picker-name">${browser.i18n.getMessage("skillNoSkill") || "No Skill"}</span>
              </div>`;
        let controls = '';
        if (!q || !isAutoState) {
            if (!isAutoState) controls += autoRow;   // already Auto => hide
            if (!skillDisabled) controls += offRow;  // already off => hide
        }
        skillPicker.innerHTML = controls + matches.map((s) => {
            // Automatic MCP Skills are derived (never stored), so mark them:
            // they do not appear in the Skills page, and this picker is their
            // only entry point.
            const badge = s.source === 'mcp'
                ? `<span class="skill-picker-badge">${browser.i18n.getMessage("mcpAutoSkillBadge") || "MCP"}</span>`
                : '';
            return `<div class="skill-picker-item" data-id="${s.id}">
                <span class="skill-picker-name">${s.name}${badge}</span>
                <span class="skill-picker-desc">${s.description || ''}</span>
            </div>`;
        }).join('');
        skillPicker.style.display = 'block';
        skillPickerOpen = true;

        const autoEl = skillPicker.querySelector('[data-auto]');
        if (autoEl) {
            autoEl.addEventListener('mousedown', (e) => {
                e.preventDefault();
                clearActiveSkill();
            });
        }
        const offEl = skillPicker.querySelector('[data-off]');
        if (offEl) {
            offEl.addEventListener('mousedown', (e) => {
                e.preventDefault();
                disableSkills();
            });
        }
        skillPicker.querySelectorAll('.skill-picker-item[data-id]').forEach(el => {
            el.addEventListener('mousedown', (e) => {
                e.preventDefault();
                const id = el.getAttribute('data-id');
                const skill = skills.find(s => String(s.id) === String(id));
                if (skill) selectSkill(skill);
            });
        });
    }

    /**
     * Close the skill picker.
     */
    function closeSkillPicker() {
        if (!skillPicker) return;
        skillPicker.style.display = 'none';
        skillPicker.innerHTML = '';
        skillPickerOpen = false;
        skillHighlight = -1;
    }

    /**
     * Close the character mention picker.
     */
    function closeMentionPicker() {
        if (!mentionPicker) return;
        mentionPicker.style.display = 'none';
        mentionPicker.innerHTML = '';
        mentionPickerOpen = false;
        mentionHighlight = -1;
    }

    /**
     * Insert one character as `@[name]` (removable as one unit). Names that
     * still contain brackets (legacy data) fall back to the stable handle.
     * @param {Object} character - Character to insert
     */
    function insertMention(character) {
        if (!character) {
            closeMentionPicker();
            return;
        }
        const name = String(character.name || '').trim();
        if (!name) {
            closeMentionPicker();
            return;
        }
        const token = `@[${name}]`;
        // Replace the trailing "@query" only: earlier mentions stay intact.
        const rest = String(msgInput.value || '').replace(/@[^\s@]*$/, '').trimEnd();
        msgInput.value = `${rest}${rest ? ' ' : ''}${token} `;
        closeMentionPicker();
        msgInput.focus();
    }

    /**
     * Move the keyboard highlight in the mention picker.
     * @param {number} index - Target index
     */
    function setMentionHighlight(index) {
        if (!mentionPicker) return;
        const items = mentionPicker.querySelectorAll('.mention-picker-item[data-id]');
        if (!items.length) {
            mentionHighlight = -1;
            return;
        }
        mentionHighlight = Math.max(0, Math.min(items.length - 1, index));
        items.forEach((item, i) => item.classList.toggle('skill-picker-active', i === mentionHighlight));
        items[mentionHighlight]?.scrollIntoView?.({ block: 'nearest' });
    }

    /**
     * Commit the highlighted character (Enter / Tab).
     */
    function commitHighlightedMention() {
        const items = mentionPicker?.querySelectorAll('.mention-picker-item[data-id]') || [];
        const el = items[mentionHighlight];
        if (!el) {
            closeMentionPicker();
            return;
        }
        const characters = currentScenarioConfig()?.characters || [];
        const character = characters.find((item) => String(item.id) === String(el.dataset.id));
        insertMention(character);
    }

    /**
     * Render the mention picker for the current scenario.
     * @param {string} query - Text typed after "@"
     */
    function openMentionPicker(query = '') {
        if (!mentionPicker) return;
        const characters = currentScenarioConfig()?.characters || [];
        const q = String(query || '').toLowerCase();
        const matches = characters.filter((character) =>
            !q || String(character.name || '').toLowerCase().includes(q)
        );

        if (!characters.length) {
            mentionPicker.innerHTML = `<div class="skill-picker-empty">${escapeHtml(browser.i18n.getMessage('mentionPickerEmpty') || 'This scenario has no characters.')}</div>`;
            mentionPicker.style.display = 'block';
            mentionPickerOpen = true;
            mentionHighlight = -1;
            return;
        }
        if (!matches.length) {
            mentionPicker.innerHTML = `<div class="skill-picker-empty">${escapeHtml(browser.i18n.getMessage('mentionPickerNoMatch') || 'No matching character.')}</div>`;
            mentionPicker.style.display = 'block';
            mentionPickerOpen = true;
            mentionHighlight = -1;
            return;
        }

        mentionPicker.innerHTML = `
            <div class="mention-picker-title">${escapeHtml(browser.i18n.getMessage('mentionPickerTitle') || 'Mention a character')}</div>
            ${matches.map((character) => `
                <div class="skill-picker-item mention-picker-item" data-id="${escapeHtml(character.id)}">
                    <span class="skill-picker-name">${escapeHtml(character.name || '')}</span>
                    <span class="skill-picker-desc">${escapeHtml(character.description || '')}</span>
                </div>`).join('')}`;
        mentionPicker.style.display = 'block';
        mentionPickerOpen = true;
        mentionHighlight = -1;

        mentionPicker.querySelectorAll('.mention-picker-item[data-id]').forEach((el) => {
            el.addEventListener('mousedown', (event) => {
                event.preventDefault();
                const character = matches.find((item) => String(item.id) === String(el.dataset.id));
                insertMention(character);
            });
        });
        setMentionHighlight(0);
    }


    /**
     * Keep the highlighted item visible by scrolling the picker's own scroll
     * container so the active row is not hidden above / below the visible area.
     * The .skill-picker div is the scroll container (overflow-y: auto). Uses
     * getBoundingClientRect deltas so it works regardless of the offsetParent.
     * @param {HTMLElement} el - The highlighted .skill-picker-item element.
     */
    function scrollActiveSkillIntoView(el) {
        if (!skillPicker || !el) return;
        const crect = skillPicker.getBoundingClientRect();
        const er = el.getBoundingClientRect();
        let dy = 0;
        if (er.top < crect.top) {
            // Item is above the visible area: scroll up to reveal it.
            dy = er.top - crect.top;
        } else if (er.bottom > crect.bottom) {
            // Item is below the visible area: scroll down to reveal it.
            dy = er.bottom - crect.bottom;
        }
        if (dy) skillPicker.scrollTop += dy;
    }

    /**
     * Highlight the item at the given index.
     */
    function setSkillHighlight(index) {
        if (!skillPicker) return;
        const items = skillPicker.querySelectorAll('.skill-picker-item');
        if (!items.length) return;
        skillHighlight = (index + items.length) % items.length;
        items.forEach((el, i) => {
            if (i === skillHighlight) el.classList.add('skill-picker-active');
            else el.classList.remove('skill-picker-active');
        });
        scrollActiveSkillIntoView(items[skillHighlight]);
    }

    /**
     * Prefill the input with a Skill's "starter" message (the request a user
     * most often sends to it), so selecting the Skill is enough — Enter can be
     * pressed right away. Skills without a starter keep the previous behaviour
     * (an empty input).
     * @param {Object} skill - The Skill being selected
     * @returns {string} The prefilled text ('' when the Skill has no starter)
     */
    function prefillStarter(skill) {
        const starter = typeof skill?.starter === 'string' ? skill.starter.trim() : '';
        if (!msgInput) return starter;
        msgInput.value = starter;
        // Caret at the end, so the text can be edited straight away.
        if (starter && typeof msgInput.setSelectionRange === 'function') {
            msgInput.setSelectionRange(starter.length, starter.length);
        }
        return starter;
    }

    /**
     * Activate a skill: clear the "/..." prefix from the input, or prefill it
     * with the skill's starter message when it declares one.
     */
    function selectSkill(skill) {
        activeSkill = skill;
        activeSkillArgs = '';
        skillDisabled = false;
        closeSkillPicker();
        renderActiveSkillBar();
        persistSkillSelection();
        if (msgInput) {
            prefillStarter(skill);
            msgInput.focus();
        }
    }

    /**
     * Clear the currently active skill.
     */
    function clearActiveSkill() {
        activeSkill = null;
        activeSkillArgs = '';
        skillDisabled = false; // go back to Auto (model may self-select)
        // Drop a leftover "/..." draft used to open the picker (keep real text).
        if (msgInput && msgInput.value.startsWith('/')) msgInput.value = '';
        closeSkillPicker();
        renderActiveSkillBar();
        persistSkillSelection();
    }

    /**
     * Switch to "No Skill (off)": no Skill index / tools are injected at all and
     * the model answers as a plain assistant until the user picks or enables Auto.
     */
    function disableSkills() {
        activeSkill = null;
        activeSkillArgs = '';
        skillDisabled = true;
        // Drop a leftover "/..." draft used to open the picker (keep real text).
        if (msgInput && msgInput.value.startsWith('/')) msgInput.value = '';
        closeSkillPicker();
        renderActiveSkillBar();
        persistSkillSelection();
    }

    /**
     * Parse a draft that starts with "/" into an inline Skill command.
     * Format: "/skillname [args...]". Returns null when the first token does not
     * exactly match a known Skill (so fuzzy "/" autocomplete keeps working).
     * @param {string} text - The raw input draft.
     * @returns {null|{skill:Object, args:string}}
     */
    function parseSkillCommand(text) {
        if (!text) return null;
        const m = /^\/[ \t]*([^\s]+)[ \t]*(.*)$/.exec(text);
        if (!m) return null;
        const skill = skills.find(s => s.name.toLowerCase() === m[1].toLowerCase());
        return skill ? { skill, args: m[2] || '' } : null;
    }

    /**
     * Best-effort URL/title of the page the chat is working on, so tools receive
     * them through the tool context instead of guessing the active tab later.
     * @returns {Promise<{url: string|null, title: string|null}>}
     */
    async function getActiveTabInfo() {
        try {
            const tabs = await browser.tabs.query({ active: true, currentWindow: true });
            const tab = tabs?.[0];
            return { url: tab?.url || null, title: tab?.title || null };
        } catch (e) {
            return { url: null, title: null };
        }
    }

    /**
     * Commit the currently highlighted item of the skill picker (arrow navigation).
     */
    function commitHighlightedSkill() {
        const items = skillPicker.querySelectorAll('.skill-picker-item');
        if (skillHighlight >= 0 && items[skillHighlight]) {
            const el = items[skillHighlight];
            if (el.hasAttribute('data-auto')) {
                clearActiveSkill();
            } else if (el.hasAttribute('data-off')) {
                disableSkills();
            } else {
                const id = el.getAttribute('data-id');
                const skill = skills.find(s => String(s.id) === String(id));
                if (skill) selectSkill(skill);
            }
        }
    }

    /**
     * Called on input: open the "/" skill picker when appropriate.
     */
    function handleSkillInput() {
        const val = msgInput.value;
        updateAttachmentAvailability();
        // Only trigger when "/" is the very first character of the draft. The
        // query is the first token only, so "/name arg1 arg2" keeps matching
        // "name" (args are handled as an inline command on send).
        if (val.startsWith('/')) {
            closeMentionPicker();
            const rest = val.slice(1).trimStart();
            const query = rest.split(/\s+/, 1)[0] || '';
            openSkillPicker(query);
            return;
        }
        // "@" opens the character mention picker (multi-select). Only the
        // leading mention block triggers it: "@alice @bo" is a draft, while
        // "@alice hello" is a finished mention plus a message.
        const mentionDraft = /^(?:@\[[^\]]+\]\s+|@[^\s]+\s+)*@([^\s]*)$/.exec(val);
        if (mentionDraft) {
            closeSkillPicker();
            openMentionPicker(mentionDraft[1]);
            return;
        }
        closeSkillPicker();
        closeMentionPicker();
    }

    /**
     * Update resend button visibility for the last user message
     */
    function updateResendButtonVisibility() {
        const messageElements = messagesContainer.querySelectorAll('.user-message');
        messageElements.forEach(el => {
            const resendBtn = el.querySelector('.resend-message-btn');
            if (resendBtn) resendBtn.style.display = 'none';
        });

        if (historyMessages.length > 0 && stopFlag) {
            const lastMsg = historyMessages[historyMessages.length - 1];
            if (lastMsg.role === 'user') {
                const lastUserMsgEl = Array.from(messageElements).find(el => parseInt(el.dataset.timestamp, 10) === lastMsg.rtime);
                if (lastUserMsgEl) {
                    const resendBtn = lastUserMsgEl.querySelector('.resend-message-btn');
                    if (resendBtn) resendBtn.style.display = 'inline-block';
                }
            }
        }
    }

    function updateCollapseExpandButtonsState() {
        const messageElements = messagesContainer.querySelectorAll('.message');
        const count = messageElements.length;
        const isDisabled = count < 2;
        
        [bCollapseAll, bExpandAll].forEach(btn => {
            if (btn) {
                if (isDisabled) {
                    btn.style.opacity = '0.5';
                    btn.style.pointerEvents = 'none';
                } else {
                    btn.style.opacity = '1';
                    btn.style.pointerEvents = 'auto';
                }
            }
        });
    }

    /**
     * One image-generation turn. Kept separate from the text pipeline on
     * purpose: no history, no Skills, no tools, no token stream. Only the
     * prompt plus this turn's reference images are sent.
     * @param {Object} params - { messageContent, rtime, callDsService }
     */
    async function runImageTurn({ messageContent, rtime, callDsService, model }) {
        const currModelName = model || currentModel;
        // An image turn answers whatever was pending in this conversation too;
        // dropping the list here keeps it from lingering into another turn.
        await clearPendingChoice(sessionKey());

        // Reference images for this turn: queued uploads plus the generated
        // images the user ticked for the next turn. Read-only until the request
        // succeeds, so a failure does not lose the selection.
        const references = [];
        historyMessages.forEach((msg) => {
            if (msg.role === 'user' && msg.fileInfo?.send && String(msg.fileInfo.type || '').startsWith('image/')) {
                references.push(msg.content);
                msg.fileInfo.send = false;
            } else if (msg.role === 'assistant' && Array.isArray(msg.images)) {
                const selected = Array.isArray(msg.imageSelections) ? msg.imageSelections : [];
                msg.images.forEach((image, index) => {
                    if (selected[index] && image) references.push(image);
                });
            }
        });

        // Scenario prompt + learned notes + Skill prompt are the image model's
        // "system prompt": the Images API has no system role, so they are
        // prepended to the prompt as clearly labelled blocks.
        const instructions = [];
        const scenarioConfig = currentScenarioConfig();
        if (scenarioConfig?.prompt) instructions.push(`[Scenario instructions]\n${scenarioConfig.prompt}`);
        if (learnState.enabled) {
            const lessons = buildLessonsBlock(learnState.lessons, { maxChars: LESSONS_INJECT_CHARS });
            if (lessons) instructions.push(lessons);
        }
        let skillWarning = false;
        let pageWarning = false;
        if (activeSkill) {
            const skillPrompt = applySkillArguments(activeSkill.prompt || '', activeSkillArgs);
            if (skillPrompt.trim()) instructions.push(`[Skill: ${activeSkill.name}]\n${skillPrompt}`);
            // Image generation has no tool loop. Keep the prompt usable, but tell
            // the user that this Skill's tools were not executed.
            if (Array.isArray(activeSkill.tools) && activeSkill.tools.length) skillWarning = true;
            if (activeSkill.usePage) {
                try {
                    console.debug('[Image] usePage requested by Skill:', activeSkill.name);
                    const pageInfo = await sendToContentScript({ action: 'getPageInfo' });
                    if (pageInfo?.content) {
                        console.debug('[Image] page content chars:', String(pageInfo.content).length);
                        instructions.push(
                            `[Current webpage]\nTitle: ${pageInfo.title || ''}\nURL: ${pageInfo.url || ''}\n\nContent:\n${pageInfo.content}`
                        );
                    } else {
                        pageWarning = true;
                        console.warn('[Image] usePage returned no content:', pageInfo);
                    }
                } catch (error) {
                    pageWarning = true;
                    // No content script on this tab (chrome://, PDF viewer, …).
                    console.warn('[Image] usePage failed:', error);
                }
            }
        }

        msgInput.value = '';
        appendMessage(messageContent, 'self', rtime);
        historyMessages.push({ role: 'user', content: messageContent, rtime });
        updateResendButtonVisibility();

        const assistantMsgBlock = appendMessage('', currModelName, rtime + 1, false);
        const assistantMsgDiv = assistantMsgBlock.querySelector('.message-text');
        currentAssistantBlock = assistantMsgBlock;
        assistantMsgDiv.textContent = browser.i18n.getMessage('imageGenerating') || 'Generating image…';

        imageAbortController = new AbortController();
        setComponentState(true);

        try {
            const result = await generateImages(messageContent, {
                dsService: callDsService,
                model: currModelName,
                references,
                instructions,
                signal: imageAbortController.signal,
                onStart: (id) => { responseId = id; }
            });

            const dataUrls = (result.images || []).map((image) => image.dataUrl).filter(Boolean);
            if (!dataUrls.length) {
                const error = new Error('empty image response');
                error.code = 'empty';
                throw error;
            }

            const warnings = [...(result.warnings || [])];
            const visibleWarnings = [];
            if (skillWarning) {
                const message = browser.i18n.getMessage('imageSkillToolsIgnored')
                    || 'This Skill declares tools; image generation cannot run tools, so only its prompt was used.';
                warnings.push({ code: 'skill_tools_ignored', message });
                visibleWarnings.push(message);
            }
            if (pageWarning) {
                const message = browser.i18n.getMessage('imagePageUnavailable')
                    || 'This Skill asks for the current webpage, but no page content could be read from the active tab.';
                warnings.push({ code: 'page_unavailable', message });
                visibleWarnings.push(message);
            }
            // The newest image is pre-selected for the next turn; earlier
            // selected images were just consumed by this request.
            const imageSelections = dataUrls.map((_, index) => index === dataUrls.length - 1);
            consumeGeneratedImageSelections();

            const assistantRtime = Date.now();
            assistantMsgBlock.dataset.timestamp = assistantRtime;
            renderImagesIntoMessage(assistantMsgBlock, dataUrls, imageSelections);
            visibleWarnings.forEach((message) => appendImageWarning(assistantMsgDiv, message));
            const pdiv = findMatchingParentNode(assistantMsgDiv, '.bot-message');
            if (pdiv) {
                pdiv.dataset.timestamp = assistantRtime;
                pdiv.querySelector('.copy-message-btn')?.setAttribute('data-flag', 'true');
                pdiv.querySelector('.delete-message-btn')?.setAttribute('data-flag', 'true');
                pdiv.querySelector('.export-message-btn')?.setAttribute('data-flag', 'true');
                refreshBookmarkButton(pdiv);
            }
            setImageUsage(assistantMsgBlock, result.usage, warnings);

            historyMessages.push({
                role: 'assistant',
                content: '',
                images: dataUrls,
                imageSelections,
                imageMeta: {
                    prompt: messageContent,
                    finalPrompt: result.meta?.prompt || '',
                    model: currModelName,
                    provider: result.meta?.service || '',
                    protocol: result.meta?.protocol || '',
                    revisedPrompt: (result.images || [])
                        .map((image) => image.revised_prompt)
                        .filter(Boolean),
                    usage: result.usage || {},
                    warnings,
                    skillToolsIgnored: skillWarning,
                    pageUnavailable: pageWarning
                },
                rtime: assistantRtime,
                model: currModelName,
                // Keep usage on the record too: the image-only line is restored
                // from here when the conversation is reopened.
                usage: result.usage || {}
            });
            saveCurrentSession();
            updateLearnControls();
        } catch (error) {
            if (error?.code === 'cancelled') {
                assistantMsgDiv.textContent = browser.i18n.getMessage('imageGenCancelled') || 'Cancelled.';
            } else {
                assistantMsgDiv.textContent = imageErrorText(error);
                if (error?.message) assistantMsgDiv.title = error.message;
            }
            console.warn('[Image] generation failed:', error);
        } finally {
            imageAbortController = null;
            setComponentState(false);
        }
    }

    /**
     * Run one compare round: every selected character answers the same user
     * message with its own isolated context. Turns are serial on purpose:
     * tool/choice cards are single-slot, and a serial queue keeps stop/retry
     * predictable.
     * @param {Object} params - { scenario, characters, messageContent, mentions, rtime }
     */
    async function runCompareRound({ scenario, characters, messageContent, mentions, rtime }) {
        const selected = mentions.ids.length
            ? characters.filter((character) => mentions.ids.includes(String(character.id)))
            : characters.slice();
        if (!selected.length) return;

        const roundId = rtime;
        const addressedTo = mentions.ids.length ? mentions.ids : null;
        const mentionNames = mentionNamesForIds(mentions.ids, characters);
        await clearPendingChoice(sessionKey());
        msgInput.value = '';
        appendMessage(
            mentions.rest || messageContent,
            'self',
            rtime,
            true,
            null,
            null,
            null,
            null,
            mentionNames
        );
        historyMessages.push({
            role: 'user',
            content: mentions.rest || messageContent,
            rtime,
            roundId,
            ...(addressedTo ? { addressedTo } : {}),
            ...(mentionNames.length ? { mentionNames } : {})
        });
        updateResendButtonVisibility();

        const lessonsBlock = learnState.enabled
            ? buildLessonsBlock(learnState.lessons, { maxChars: LESSONS_INJECT_CHARS })
            : '';
        const pageInfo = await getActiveTabInfo();
        turnStartedAt = Date.now();
        turnPageUrl = pageInfo.url;
        turnPageTitle = pageInfo.title;
        setComponentState(true);
        stopFlag = false;

        // Skills/tools follow the same chat-page selection as a single turn: a
        // fixed Skill is applied to every character answer, Auto lets the model
        // choose, and "off" keeps tools out. Serial turns keep tool cards
        // single-slot, so no extra coordination is needed.
        const turnSkill = activeSkill
            ? { ...activeSkill, prompt: applySkillArguments(activeSkill.prompt || '', activeSkillArgs) }
            : null;
        const skillEntry = turnSkill?.dsService ? resolveApiEntry(dsListCache, turnSkill.dsService) : null;
        const fallbackScenarioEntry = !skillEntry && scenario.dsService
            ? resolveApiEntry(dsListCache, scenario.dsService)
            : null;

        for (let index = 0; index < selected.length; index++) {
            if (stopFlag) break;
            const character = selected[index];
            const assistantRtime = rtime + 1 + index;
            const block = appendMessage('', character.name, assistantRtime, false);
            const textDiv = block.querySelector('.message-text');
            currentAssistantBlock = block;
            replaceElementContent(textDiv, "<img src='/images/thinking.webp' style='width:52px;height:52px;' />");

            const compressed = applyCompressions(historyMessages, currentCompressions, {
                scope: 'compare',
                characterId: character.id
            });
            const systemPrompt = buildCharacterSystemPrompt({
                scenario,
                character,
                mode: 'compare',
                sharedLessons: lessonsBlock,
                compressedSummaries: compressed.summaries
            });
            const messagesForAPI = buildCompareMessages({
                records: compressed.records,
                characterId: character.id,
                historyMemory
            });

            // A page-bound Skill hands the same page context to every character,
            // exactly like the single-chat turn does.
            if (turnSkill?.usePage) {
                try {
                    const page = await sendToContentScript({ action: "getPageInfo" });
                    if (page?.content) {
                        messagesForAPI.unshift({
                            role: "user",
                            content: `[Current webpage]\nTitle: ${page.title || ''}\nURL: ${page.url || ''}\n\nContent:\n${page.content}\n\nAnswer the user's question based on the webpage content above.`
                        });
                    }
                } catch (err) {
                    const message = String(err?.message || err);
                    if (!/receiving end does not exist|could not establish connection/i.test(message)) {
                        console.warn(`Failed to get page info for the Skill in "${character.name}":`, err);
                    }
                }
            }

            const boundEntry = character.dsService ? resolveApiEntry(dsListCache, character.dsService) : null;
            const turnEntry = boundEntry || skillEntry || fallbackScenarioEntry;
            const turnDsService = turnEntry ? apiEntryId(turnEntry) : null;
            let finished = false;
            pendingAppRefs = [];

            try {
                await chat(messagesForAPI, {
                    msgDiv: textDiv,
                    messages: messagesContainer,
                    model: currentModel,
                    temperature: apiSettings.temperature,
                    top_p: apiSettings.top_p,
                    think: apiSettings.think,
                    systemPrompt,
                    activeSkill: turnSkill,
                    skills: skillDisabled ? [] : skills,
                    sessionId: ccId || '0',
                    sessionKey: sessionKey(),
                    pageUrl: turnPageUrl,
                    pageTitle: turnPageTitle,
                    dsService: turnDsService,
                    onToolStep: (step) => showToolStep(step),
                    onToolResult: (info) => renderMcpApp(info),
                    onEmptyResponse: (info) => showEmptyResponseNotice(info),
                    onTokenEstimate: (usage) => setTokenUsage(block, usage),
                    onUsage: (usage) => setTokenUsage(block, usage),
                    start: () => {},
                    finish: (apiResultMessages) => {
                        const response = apiResultMessages?.[apiResultMessages.length - 1];
                        if (response?.role !== 'assistant') return;
                        finished = true;
                        const clean = sanitizeCharacterAnswer(
                            response.content || '',
                            character.name,
                            characters.map((item) => item.name)
                        );
                        if (clean.warnings.length) appendArtifactNote(clean.warnings.join(' '), false);
                        const record = {
                            ...response,
                            content: clean.text,
                            rtime: assistantRtime,
                            roundId,
                            characterId: String(character.id),
                            characterName: character.name,
                            model: turnEntry?.modelName || currentModel
                        };
                        if (pendingAppRefs.length) {
                            record.mcpApps = normalizeAppRefs(pendingAppRefs);
                        }
                        pendingAppRefs = [];
                        historyMessages.push(record);
                        block.dataset.timestamp = assistantRtime;
                        block.querySelector('.copy-message-btn')?.setAttribute('data-flag', 'true');
                        block.querySelector('.delete-message-btn')?.setAttribute('data-flag', 'true');
                        const starBtn = block.querySelector('.bookmark-message-btn');
                        if (starBtn) {
                            starBtn.setAttribute('data-flag', 'true');
                            refreshBookmarkButton(block);
                        }
                        block.querySelector('.export-message-btn')?.setAttribute('data-flag', 'true');
                        setTokenUsage(block, record.usage);
                        updateCharacterNameDisplay();
                        saveCurrentSession();
                    },
                    stop: () => stopFlag,
                    stopScroll: () => stopScrollFlag
                });
            } catch (error) {
                pendingAppRefs = [];
                if (error?.name !== 'AbortError') {
                    console.error(`Compare turn failed for "${character.name}":`, error);
                    appendArtifactNote(
                        browser.i18n.getMessage('cllamaError') || 'The model failed to answer.',
                        false
                    );
                }
            }
            if (!finished) {
                textDiv.textContent = stopFlag
                    ? (browser.i18n.getMessage('imageGenCancelled') || 'Cancelled.')
                    : (browser.i18n.getMessage('cllamaError') || 'The model failed to answer.');
            }
            if (stopFlag) break;
        }

        currentAssistantBlock = null;
        setComponentState(false);
        saveCurrentSession();
        updateResendButtonVisibility();
        updateLearnControls();
    }

    /**
     * One judge decision for the roundtable. The judge runs in its own fresh
     * context (cast + transcript only) on the global decision model and returns
     * either a speaker or "wait for the user".
     * @param {Object} params - { judge, characters, records, maxRemaining }
     * @returns {Promise<Object>} parseJudgeAnswer-style result
     */
    async function askRoundtableJudge({ judge, characters, records, maxRemaining }) {
        const context = buildJudgeContext({
            characters,
            records,
            currentUser: null,
            lastSpeakerIds: [],
            maxRemaining
        });
        let answer = '';
        // The judge must stay invisible: a detached div absorbs the stream
        // rendering, and a stub "container" keeps scroll handling a no-op (the
        // same pattern generateCompression() uses).
        const detached = document.createElement('div');
        try {
            answer = await chat(context.messages, {
                msgDiv: detached,
                messages: { scrollTop: 0, scrollHeight: 0 },
                model: judge.modelName || currentModel,
                temperature: 0,
                top_p: 0.9,
                think: false,
                systemPrompt: context.system,
                activeSkill: null,
                skills: [],
                sessionId: ccId || '0',
                sessionKey: sessionKey(),
                dsService: apiEntryId(judge),
                start: () => {},
                finish: (apiResultMessages) => {
                    const response = apiResultMessages?.[apiResultMessages.length - 1];
                    if (response?.role === 'assistant') answer = response.content || '';
                },
                stop: () => stopFlag,
                stopScroll: () => stopScrollFlag
            });
        } catch (error) {
            if (error?.name !== 'AbortError') {
                console.error('Roundtable judge call failed:', error);
            }
            return { ok: false, error: 'judge-failed' };
        }
        return parseJudgeAnswer(answer || '', characters);
    }

    /**
     * One character answer inside the roundtable: the shared transcript is
     * projected (own answers as assistant, others as labelled user lines), the
     * page-bound Skill context is injected, and the record is saved like a
     * compare answer.
     * @param {Object} params - { scenario, characters, character, assistantRtime, roundId, lessonsBlock }
     * @returns {Promise<boolean>} Whether an answer was recorded
     */
    async function runRoundtableCharacterTurn({
        scenario,
        characters,
        character,
        assistantRtime,
        roundId,
        lessonsBlock
    }) {
        const block = appendMessage('', character.name, assistantRtime, false);
        const textDiv = block.querySelector('.message-text');
        currentAssistantBlock = block;
        replaceElementContent(textDiv, "<img src='/images/thinking.webp' style='width:52px;height:52px;' />");

        const compressed = applyCompressions(historyMessages, currentCompressions, {
            scope: 'shared',
            characterId: null
        });
        const systemPrompt = buildCharacterSystemPrompt({
            scenario,
            character,
            mode: 'roundtable',
            sharedLessons: lessonsBlock,
            compressedSummaries: compressed.summaries
        });
        const messagesForAPI = buildRoundtableMessages({
            records: compressed.records,
            characterId: character.id,
            characterName: character.name
        });

        const turnSkill = activeSkill
            ? { ...activeSkill, prompt: applySkillArguments(activeSkill.prompt || '', activeSkillArgs) }
            : null;
        const skillEntry = turnSkill?.dsService ? resolveApiEntry(dsListCache, turnSkill.dsService) : null;
        const fallbackScenarioEntry = !skillEntry && scenario.dsService
            ? resolveApiEntry(dsListCache, scenario.dsService)
            : null;
        if (turnSkill?.usePage) {
            try {
                const page = await sendToContentScript({ action: "getPageInfo" });
                if (page?.content) {
                    messagesForAPI.unshift({
                        role: "user",
                        content: `[Current webpage]\nTitle: ${page.title || ''}\nURL: ${page.url || ''}\n\nContent:\n${page.content}\n\nAnswer the user's question based on the webpage content above.`
                    });
                }
            } catch (err) {
                const message = String(err?.message || err);
                if (!/receiving end does not exist|could not establish connection/i.test(message)) {
                    console.warn(`Failed to get page info for the Skill in "${character.name}":`, err);
                }
            }
        }

        const boundEntry = character.dsService ? resolveApiEntry(dsListCache, character.dsService) : null;
        const turnEntry = boundEntry || skillEntry || fallbackScenarioEntry;
        const turnDsService = turnEntry ? apiEntryId(turnEntry) : null;
        let finished = false;
        pendingAppRefs = [];

        try {
            await chat(messagesForAPI, {
                msgDiv: textDiv,
                messages: messagesContainer,
                model: currentModel,
                temperature: apiSettings.temperature,
                top_p: apiSettings.top_p,
                think: apiSettings.think,
                systemPrompt,
                activeSkill: turnSkill,
                skills: skillDisabled ? [] : skills,
                sessionId: ccId || '0',
                sessionKey: sessionKey(),
                pageUrl: turnPageUrl,
                pageTitle: turnPageTitle,
                dsService: turnDsService,
                onToolStep: (step) => showToolStep(step),
                onToolResult: (info) => renderMcpApp(info),
                onEmptyResponse: (info) => showEmptyResponseNotice(info),
                onTokenEstimate: (usage) => setTokenUsage(block, usage),
                onUsage: (usage) => setTokenUsage(block, usage),
                start: () => {},
                finish: (apiResultMessages) => {
                    const response = apiResultMessages?.[apiResultMessages.length - 1];
                    if (response?.role !== 'assistant') return;
                    finished = true;
                    const clean = sanitizeCharacterAnswer(
                        response.content || '',
                        character.name,
                        characters.map((item) => item.name)
                    );
                    if (clean.warnings.length) appendArtifactNote(clean.warnings.join(' '), false);
                    const record = {
                        ...response,
                        content: clean.text,
                        rtime: assistantRtime,
                        roundId,
                        characterId: String(character.id),
                        characterName: character.name,
                        model: turnEntry?.modelName || currentModel
                    };
                    if (pendingAppRefs.length) {
                        record.mcpApps = normalizeAppRefs(pendingAppRefs);
                    }
                    pendingAppRefs = [];
                    historyMessages.push(record);
                    block.dataset.timestamp = assistantRtime;
                    block.querySelector('.copy-message-btn')?.setAttribute('data-flag', 'true');
                    block.querySelector('.delete-message-btn')?.setAttribute('data-flag', 'true');
                    const starBtn = block.querySelector('.bookmark-message-btn');
                    if (starBtn) {
                        starBtn.setAttribute('data-flag', 'true');
                        refreshBookmarkButton(block);
                    }
                    block.querySelector('.export-message-btn')?.setAttribute('data-flag', 'true');
                    setTokenUsage(block, record.usage);
                    updateCharacterNameDisplay();
                    saveCurrentSession();
                },
                stop: () => stopFlag,
                stopScroll: () => stopScrollFlag
            });
        } catch (error) {
            pendingAppRefs = [];
            if (error?.name !== 'AbortError') {
                console.error(`Roundtable turn failed for "${character.name}":`, error);
                appendArtifactNote(
                    browser.i18n.getMessage('cllamaError') || 'The model failed to answer.',
                    false
                );
            }
        }
        if (!finished) {
            textDiv.textContent = stopFlag
                ? (browser.i18n.getMessage('imageGenCancelled') || 'Cancelled.')
                : (browser.i18n.getMessage('cllamaError') || 'The model failed to answer.');
        }
        currentAssistantBlock = null;
        return finished && !stopFlag;
    }

    /**
     * Roundtable round: the judge (global decision model) picks one speaker at
     * a time; each answer is re-judged until the judge waits for the user, the
     * per-round speaker cap is reached, the user stops, or the judge fails.
     * Leading @mentions override the judge for their first picks and still
     * count toward the cap.
     * @param {Object} params - { scenario, characters, messageContent, mentions, rtime }
     * @returns {Promise<void>}
     */
    async function runRoundtableRound({ scenario, characters, messageContent, mentions, rtime }) {
        const roundId = rtime;
        const mentionNames = mentionNamesForIds(mentions.ids, characters);
        await clearPendingChoice(sessionKey());
        msgInput.value = '';
        appendMessage(
            mentions.rest || messageContent,
            'self',
            rtime,
            true,
            null,
            null,
            null,
            null,
            mentionNames
        );
        historyMessages.push({
            role: 'user',
            content: mentions.rest || messageContent,
            rtime,
            roundId,
            ...(mentionNames.length ? { mentionNames } : {})
        });
        updateResendButtonVisibility();

        const judge = resolveJudgeEntry(dsListCache, judgeServiceCache);
        const lessonsBlock = learnState.enabled
            ? buildLessonsBlock(learnState.lessons, { maxChars: LESSONS_INJECT_CHARS })
            : '';
        const pageInfo = await getActiveTabInfo();
        turnStartedAt = Date.now();
        turnPageUrl = pageInfo.url;
        turnPageTitle = pageInfo.title;
        setComponentState(true);
        stopFlag = false;

        const maxSpeakers = normalizeRoundtableMaxSpeakers(scenario.roundtableMaxSpeakers);
        const pendingMentions = mentions.ids.slice();
        let spoken = 0;

        while (spoken < maxSpeakers && !stopFlag) {
            let character = null;
            if (pendingMentions.length) {
                const wanted = pendingMentions.shift();
                character = characters.find((item) => String(item.id) === String(wanted)) || null;
            } else {
                if (!judge) {
                    appendArtifactNote(
                        browser.i18n.getMessage('judgeModelMissing')
                            || 'This scenario needs a global judge model (Settings).',
                        false
                    );
                    break;
                }
                const decision = await askRoundtableJudge({
                    judge,
                    characters,
                    records: historyMessages,
                    maxRemaining: maxSpeakers - spoken
                });
                if (stopFlag) break;
                if (!decision.ok) {
                    appendArtifactNote(
                        (browser.i18n.getMessage('judgeDecisionFailed')
                            || 'The judge could not decide ({error}); waiting for your input.')
                            .replace('{error}', decision.error === 'unknown-speaker'
                                ? String(decision.rawSpeaker ?? '')
                                : String(decision.error ?? '')),
                        false
                    );
                    break;
                }
                if (decision.wait) break;
                character = characters.find((item) => String(item.id) === String(decision.speakerId)) || null;
            }
            if (!character) break;

            const ok = await runRoundtableCharacterTurn({
                scenario,
                characters,
                character,
                assistantRtime: rtime + 1 + spoken,
                roundId,
                lessonsBlock
            });
            if (!ok) break;
            spoken++;
            saveCurrentSession();
        }

        setComponentState(false);
        saveCurrentSession();
        updateResendButtonVisibility();
        updateLearnControls();
    }

    /**
     * Send message: handle user input, add system prompts, call chat API
     */
    async function sendMessage() {
        // An automatic compression is running: its result must be applied before
        // this message is sent, so ignore a second Enter/click meanwhile.
        if (compressing) return;

        // Inline "/evolve" command: run a reflection turn instead of sending a
        // chat message. Together with the toolbar button this is the only way a
        // reflection ever starts - nothing is learned automatically.
        if (/^\/evolve\b/i.test(msgInput.value.trim())) {
            const modelType = effectiveServiceConfig()?.modelType || 'text';
            if (modelType !== 'text' && modelType !== 'decision') {
                balert(browser.i18n.getMessage('imageModelNoSkills')
                    || 'Skills and reflection are unavailable for this model type.');
                return;
            }
            // Only consume the command when a reflection can actually run. It
            // shares reflectReadiness() with the button, so the command and the
            // UI can never disagree about whether a reflection is possible.
            if (!hasScenario()) {
                appendArtifactNote(browser.i18n.getMessage('reflectNoScenario')
                    || 'Learned notes belong to a chat scenario - pick one first.', false);
                return;
            }
            const state = reflectReadiness(historyMessages, { busy: !stopFlag });
            if (!state.ready) {
                if (!state.busy) appendArtifactNote(reflectNeedMoreText(state), false);
                return;
            }
            msgInput.value = '';
            runReflection();
            return;
        }

        // Inline "/skill [args...]" command: fix that Skill (sticky) and treat
        // everything after its name as the message / $ARGUMENTS. A bare "/skill"
        // with no args just activates the Skill and sends nothing.
        let rawMessage = msgInput.value;
        const cmd = parseSkillCommand(rawMessage);
        if (cmd) {
            activeSkill = cmd.skill;
            activeSkillArgs = cmd.args || '';
            skillDisabled = false; // adopting a Skill overrides "off"
            if (skillPickerOpen) closeSkillPicker();
            renderActiveSkillBar();
            // Remember the choice for this conversation too: an inline command is
            // as explicit as picking the Skill from the "/" list, so a background
            // refresh must not drop it.
            persistSkillSelection();
            if (!(cmd.args || '').trim()) {
                // Bare "/skill": there is nothing to send. Adopt the Skill and, when
                // it declares a starter message, prefill the input with it so the
                // next Enter sends that request instead of an empty message.
                prefillStarter(cmd.skill);
                return;
            }
            rawMessage = cmd.args;
            msgInput.value = cmd.args;
        }

        const messageContent = rawMessage.trim();
        const rtime = Date.now();
        if (!messageContent) return;

        // A scenario that cannot run on this device (missing judge, missing main,
        // image model with personas) must never silently fall back to a plain
        // chat. Compare is handled below; roundtable is blocked until its judge
        // loop lands.
        const runtime = updateScenarioRuntimeNotice();
        const activeScenario = currentScenarioConfig();
        if (!runtime.ok) {
            const runtimeMessage = browser.i18n.getMessage(
                runtime.reason === 'needsJudge' ? 'judgeModelMissing'
                    : runtime.reason === 'judgeNotDecision' ? 'judgeModelNotDecision'
                        : runtime.reason === 'missingMain' ? 'variantMissingMain'
                            : 'characterModelType'
            );
            balert(runtimeMessage || runtime.message || 'This scenario cannot run here.');
            return;
        }
        if (activeScenario?.characters?.length) {
            if (activeScenario.replyMode === 'compare') {
                const mentions = parseLeadingMentions(rawMessage, activeScenario.characters);
                const content = (mentions.ids.length ? mentions.rest : rawMessage).trim();
                if (!content) {
                    balert(browser.i18n.getMessage('requiredError') || 'Please enter a message.');
                    return;
                }
                if (mentions.unknown.length) {
                    appendArtifactNote(
                        (browser.i18n.getMessage('unknownCharacterMention')
                            || 'Unknown character: {names}').replace('{names}', mentions.unknown.join(', ')),
                        false
                    );
                }
                const selectedCharacters = mentions.ids.length
                    ? activeScenario.characters.filter((character) => mentions.ids.includes(String(character.id)))
                    : activeScenario.characters;
                await maybeCompressBeforeSend(selectedCharacters.map((character) => ({
                    scope: 'compare',
                    characterId: character.id
                })));
                await runCompareRound({
                    scenario: activeScenario,
                    characters: activeScenario.characters,
                    messageContent: content,
                    mentions,
                    rtime
                });
                return;
            }
            if (activeScenario.replyMode === 'roundtable') {
                const mentions = parseLeadingMentions(rawMessage, activeScenario.characters);
                const content = (mentions.ids.length ? mentions.rest : rawMessage).trim();
                if (!content) {
                    balert(browser.i18n.getMessage('requiredError') || 'Please enter a message.');
                    return;
                }
                if (mentions.unknown.length) {
                    appendArtifactNote(
                        (browser.i18n.getMessage('unknownCharacterMention')
                            || 'Unknown character: {names}').replace('{names}', mentions.unknown.join(', ')),
                        false
                    );
                }
                await maybeCompressBeforeSend([{ scope: 'shared', characterId: null }]);
                await runRoundtableRound({
                    scenario: activeScenario,
                    characters: activeScenario.characters,
                    messageContent: content,
                    mentions,
                    rtime
                });
                return;
            }
            balert(browser.i18n.getMessage('multiCharacterPending')
                || 'Multi-character chat is not enabled yet.');
            return;
        }

        // Route by the model kind of the data source that will answer this
        // turn. Image models use their own endpoint/pipeline; video is a
        // declared type that is not implemented yet and must never fall through
        // to the text API. A scenario's own API binding participates here, so a
        // bound image model starts the image pipeline without any prefix.
        const turnDsService = effectiveServiceKey();
        const turnEntry = effectiveServiceConfig(turnDsService);
        const turnModelType = turnEntry?.modelType || 'text';
        if (turnModelType === 'video') {
            balert(browser.i18n.getMessage('videoNotSupported') || 'Video generation is not implemented yet.');
            return;
        }
        if (turnModelType === 'image') {
            const unsupportedAttachment = historyMessages.some((msg) =>
                msg.role === 'user'
                && msg.fileInfo?.send
                && !String(msg.fileInfo.type || '').startsWith('image/'));
            if (unsupportedAttachment) {
                balert(browser.i18n.getMessage('imageReferenceUnsupported')
                    || 'Image models only accept image attachments.');
                return;
            }
            // A bound API owns its model name: sending the chat page's default
            // model name to another provider would fail with "model not found".
            const imageModel = turnDsService && turnEntry?.modelName
                ? turnEntry.modelName
                : currentModel;
            await runImageTurn({ messageContent, rtime, callDsService: turnDsService, model: imageModel });
            return;
        }

        // Attachments already queued for sending belong to this turn. The whole
        // attachment channel depends on the effective model's `multimodal`
        // capability, so refuse to send the files rather than silently dropping
        // them (or hitting an endpoint that cannot read them).
        const hasPendingAttachments = historyMessages.some(msg => msg.role === 'user' && msg.fileInfo?.send);
        if (hasPendingAttachments && !supportsAttachments()) {
            await balert(browser.i18n.getMessage('multimodalUnsupported'));
            return;
        }

        // Whatever the user sends is the answer to a pending option list (they may
        // type "#1 #3" or explain their choice in their own words). Drop this
        // conversation's list now, so it can neither linger on screen nor be
        // re-rendered later inside another scenario.
        await clearPendingChoice(sessionKey());

        const currModelName = currentModel;

        // Single/chat-only context: offer an automatic compression before the
        // request when the accumulated history is long.
        await maybeCompressBeforeSend([{ scope: 'shared', characterId: null }]);

        msgInput.value = '';
        appendMessage(messageContent, 'self', rtime);
        historyMessages.push({ role: "user", content: messageContent, rtime });
        updateResendButtonVisibility();

        const assistantMsgBlock = appendMessage("", currModelName, rtime + 1, false);
        const assistantMsgDiv = assistantMsgBlock.querySelector(".message-text");
        currentAssistantBlock = assistantMsgBlock;
        replaceElementContent(assistantMsgDiv, "<img src='/images/thinking.webp' style='width:52px;height:52px;' />");

        // Merge file and text logic
        let imagesToSend = [];
        historyMessages.forEach(msg => {
            if (msg.role === 'user' && msg.fileInfo?.send) {
                imagesToSend.unshift(msg.content);
                msg.fileInfo.send = false;
            }
        });

        // Build messages for API
        let messagesForAPI = historyMemory 
            ? JSON.parse(JSON.stringify(historyMessages))
            : [JSON.parse(JSON.stringify(historyMessages[historyMessages.length - 1]))];

        // Attach files to last message
        if (imagesToSend.length > 0) {
            const lastApiMessage = messagesForAPI[messagesForAPI.length - 1];
            if (lastApiMessage.role === 'user') {
                lastApiMessage.images = imagesToSend;
            }
        }

        // Remove standalone file messages
        messagesForAPI = messagesForAPI.filter(msg => 
            !(msg.role === 'user' && (msg.fileInfo || msg.content.startsWith('<img')))
        );

        // Apply the shared compression summaries of this conversation: covered
        // records are replaced by their summary, even when they would still fit.
        const sharedCompressed = applyCompressions(messagesForAPI, currentCompressions, { scope: 'shared' });
        messagesForAPI = sharedCompressed.records;
        const compressedBlock = formatCompressedBlock(sharedCompressed.summaries);

        // Add system prompt based on chat category, plus the learned notes of this
        // scenario. Both go into the SAME system message: a second one would risk
        // the "EOF on an extra system message" failure some models show (see the
        // Skill injection rules). The notes block is explicitly marked as
        // reference-only material, since a note is not a vetted instruction.
        let scenarioPrompt = '';
        const activeScenarioConfig = currentScenarioConfig();
        if (activeScenarioConfig?.prompt) {
            scenarioPrompt = activeScenarioConfig.prompt;
        }
        const lessonsBlock = learnState.enabled
            ? buildLessonsBlock(learnState.lessons, { maxChars: LESSONS_INJECT_CHARS })
            : '';
        const scenarioContent = [scenarioPrompt, compressedBlock, lessonsBlock].filter(Boolean).join('\n\n');

        // Inject current webpage content for skills that need it (usePage)
        if (activeSkill?.usePage) {
            try {
                const pageInfo = await sendToContentScript({ action: "getPageInfo" });
                if (pageInfo && pageInfo.content) {
                    turnPageUrl = pageInfo.url || null;
                    messagesForAPI.unshift({
                        role: "user",
                        content: `[Current webpage]\nTitle: ${pageInfo.title || ''}\nURL: ${pageInfo.url || ''}\n\nContent:\n${pageInfo.content}\n\nAnswer the user's question based on the webpage content above.`
                    });
                }
            } catch (err) {
                // Expected when the active tab has no injected content script
                // (chrome:// / about: pages, the extension's own pages, PDF
                // viewer, or a tab that was just closed). This is not a real
                // failure: the skill simply proceeds without page content.
                // Only surface genuinely unexpected errors to the console.
                const errMsg = String((err && err.message) || err);
                const noContentScript =
                    /receiving end does not exist/i.test(errMsg) ||
                    /could not establish connection/i.test(errMsg);
                if (!noContentScript) {
                    console.warn("Failed to get page info for skill:", err);
                }
            }
        }

        turnStartedAt = Date.now();
        // Views produced by this turn: reset before the turn starts so a failed
        // or aborted turn can never leak references into the next one.
        pendingAppRefs = [];
        const activeTabInfo = await getActiveTabInfo();
        turnPageUrl = activeTabInfo.url;
        turnPageTitle = activeTabInfo.title;
        responseId = chat(messagesForAPI, {
            msgDiv: assistantMsgDiv,
            messages: messagesContainer,
            model: currModelName,
            temperature: apiSettings.temperature,
            top_p: apiSettings.top_p,
            think: apiSettings.think,
            // Scenario prompt + learned notes. chat() merges this with the
            // active Skill into one system block (systemInstruction on Gemini).
            systemPrompt: scenarioContent,
            activeSkill: activeSkill ? { ...activeSkill, prompt: applySkillArguments(activeSkill.prompt || '', activeSkillArgs) } : null,
            skills: skillDisabled ? [] : skills,
            // Where this turn runs from and which data source it uses; tools get
            // them through the tool context instead of guessing the active tab.
            sessionId: ccId || '0',
            // Conversation identity, so tools that show cards (ask_user_choice /
            // propose_artifact) can stamp them for this chat only.
            sessionKey: sessionKey(),
            pageUrl: turnPageUrl,
            pageTitle: turnPageTitle,
            dsService: turnDsService,
            // Live trace of every tool step: failures are surfaced right in the
            // message (never silently summed up by the model).
            onToolStep: (step) => showToolStep(step),
            // Tools that declare an MCP App (`_meta.ui.resourceUri`) also hand
            // their result to the sandboxed view; see the MCP Apps section.
            onToolResult: (info) => renderMcpApp(info),
            // Blank answer (empty text / undelivered tool call): say so instead of
            // leaving an empty bubble.
            onEmptyResponse: (info) => showEmptyResponseNotice(info),
            // Live token counter under the answer while it streams (estimated,
            // recomputed by chat() every ~40 characters).
            onTokenEstimate: (usage) => setTokenUsage(assistantMsgBlock, usage),
            // Final numbers of the turn (summed over every tool round).
            onUsage: (usage) => setTokenUsage(assistantMsgBlock, usage),
            start: () => {
                stopFlag = false;
                setComponentState(true);
            },
            finish: (apiResultMessages) => {
                let assistantText = '';
                if (apiResultMessages?.length > 0) {
                    const assistantResponse = apiResultMessages[apiResultMessages.length - 1];
                    if (assistantResponse.role === 'assistant') {
                        assistantText = assistantResponse.content || '';
                        const assistantMessageToAdd = {
                            ...assistantResponse,
                            rtime: assistantResponse.rtime || Date.now(),
                            model: currModelName
                        };
                        // Remember the interactive views this turn produced: the
                        // frames die with the conversation, these references do
                        // not (see mountAppView on reload).
                        if (pendingAppRefs.length) {
                            assistantMessageToAdd.mcpApps = normalizeAppRefs(pendingAppRefs);
                        }
                        pendingAppRefs = [];
                        historyMessages.push(assistantMessageToAdd);
                        
                        const pdiv = findMatchingParentNode(assistantMsgDiv, ".bot-message");
                        pdiv.dataset.timestamp = assistantMessageToAdd.rtime;
                        pdiv.querySelector(".copy-message-btn").setAttribute("data-flag", "true");
                        pdiv.querySelector(".delete-message-btn").setAttribute("data-flag", "true");
                        // The star only becomes usable now: the placeholder used a
                        // provisional rtime, so its state has to be recomputed
                        // against the final one.
                        const starBtn = pdiv.querySelector(".bookmark-message-btn");
                        if (starBtn) {
                            starBtn.setAttribute("data-flag", "true");
                            refreshBookmarkButton(pdiv);
                        }
                        // The per-answer export is only usable once the answer is
                        // final too (same placeholder-rtime reason as the star).
                        const exportBtn = pdiv.querySelector(".export-message-btn");
                        if (exportBtn) exportBtn.setAttribute("data-flag", "true");
                        // Persisted usage (or its local estimate) of this answer.
                        setTokenUsage(pdiv, assistantMessageToAdd.usage);
                    }
                }
                setAllFilesActivation(false);
                saveCurrentSession();
                setComponentState(false);
                enableToolRetries();
                // Turn the answer into clickable cards (option list / JSON drafts)
                // even when the model did not call the helper tools.
                offerCardsFromText(assistantText).catch((err) => console.warn('Failed to build cards from answer:', err));
                currentAssistantBlock = null;
            },
            stop: () => stopFlag,
            stopScroll: () => stopScrollFlag
        }).catch((e) => {
            if (e.name !== 'AbortError') {
                console.error('Chat error:', e);
                assistantMsgBlock.remove();
                displayMessage(browser.i18n.getMessage("cllamaError"), 'system-error-message');
                setAllFilesActivation(false);
                saveCurrentSession();
            }
            setComponentState(false);
            responseId = null;
            currentAssistantBlock = null;
            enableToolRetries();
        });
    }

    /**
     * No-op after a turn finished: failed tool steps offer a retry button only
     * once a new turn may be started.
     */
    function enableToolRetries() {
        messagesContainer.querySelectorAll('.tool-retry-btn').forEach(btn => { btn.disabled = false; });
    }

    /**
     * Set UI component state based on processing status
     */
    function setComponentState(processing) {
        if (processing) {
            sendButton.setAttribute("hidden", "true");
            cancelButton.removeAttribute("hidden");
            msgInput.disabled = true;
            stopFlag = false;
        } else {
            cancelButton.setAttribute("hidden", "true");
            sendButton.removeAttribute("hidden");
            msgInput.disabled = false;
            stopFlag = true;
            responseId = null;
        }
        updateResendButtonVisibility();
        // A turn starting or ending changes whether a reflection is allowed.
        updateLearnControls();
    }

    /**
     * Localized labels for the token-usage line / exported document.
     * @returns {Object} { input, output, total, cached, tokens, ... }
     */
    function tokenUsageLabels() {
        return {
            input: browser.i18n.getMessage('tokenInput') || 'Input',
            output: browser.i18n.getMessage('tokenOutput') || 'Output',
            total: browser.i18n.getMessage('tokenTotal') || 'Total',
            cached: browser.i18n.getMessage('tokenCached') || 'Cached',
            tokens: browser.i18n.getMessage('tokenUnit') || 'tokens',
            user: browser.i18n.getMessage('user') || 'You',
            assistant: 'Assistant',
            thinking: browser.i18n.getMessage('thinking') || 'Thinking',
            messages: browser.i18n.getMessage('exportChatMessages') || 'Messages',
            modelLabel: browser.i18n.getMessage('exportChatModel') || 'Model',
            generatedBy: browser.i18n.getMessage('exportGeneratedBy') || 'Exported by cllama'
        };
    }

    /**
     * Markup for the small token line under an answer. Always present (hidden
     * when empty) for bot messages, so the live counter shown while streaming
     * has a stable element to update.
     * @param {Object|null} usage - Normalized usage
     * @returns {string} HTML
     */
    function tokenUsageHtml(usage) {
        const text = usage ? formatUsage(usage, tokenUsageLabels()) : '';
        const hint = usage && usage.estimated ? (browser.i18n.getMessage('tokenEstimatedHint') || '') : '';
        return `<div class="token-usage"${text ? '' : ' hidden'}` +
            `${hint ? ` title="${escapeHtml(hint)}"` : ''}>${escapeHtml(text)}</div>`;
    }

    /**
     * Updates the token line of a message (streaming estimate or final numbers).
     * @param {HTMLElement} messageDiv - The message element
     * @param {Object|null} usage - Normalized usage
     */
    function setTokenUsage(messageDiv, usage) {
        const el = messageDiv?.querySelector('.token-usage');
        if (!el) return;
        const text = usage ? formatUsage(usage, tokenUsageLabels()) : '';
        el.textContent = text;
        if (text) el.removeAttribute('hidden');
        else el.setAttribute('hidden', '');

        const hint = usage && usage.estimated ? (browser.i18n.getMessage('tokenEstimatedHint') || '') : '';
        if (hint) el.title = hint;
        else el.removeAttribute('title');
    }

    /**
     * Grid markup for generated images. Data URLs are escaped as attributes but
     * kept intact (they contain `+`, `/`, `=` and `;`).
     * @param {Array<string>} images - Data URLs
     * @returns {string} HTML
     */
    function imageGridHtml(images, selections = []) {
        const list = (Array.isArray(images) ? images : []).filter(Boolean);
        if (!list.length) return '';
        const selected = Array.isArray(selections) ? selections : [];
        const selectLabel = browser.i18n.getMessage('imageSelectForNext')
            || 'Use this image as input for the next turn';
        const items = list.map((src, index) => `
            <div class="image-item">
                <a class="image-link" href="${escapeHtml(src)}" target="_blank" rel="noopener"
                   title="${escapeHtml(browser.i18n.getMessage('imageOpen') || 'Open image')}">
                    <img src="${escapeHtml(src)}" alt="${escapeHtml(`${browser.i18n.getMessage('imageGeneratedAlt') || 'Generated image'} ${index + 1}`)}" loading="lazy">
                </a>
                <label class="image-select" title="${escapeHtml(selectLabel)}">
                    <input type="checkbox" class="image-select-checkbox" data-index="${index}" ${selected[index] ? 'checked' : ''}>
                </label>
            </div>`).join('');
        return `<div class="image-grid">${items}</div>`;
    }

    /**
     * Replaces a bubble's content with the generated images.
     * @param {HTMLElement} messageDiv - The `.message` element
     * @param {Array<string>} images - Data URLs
     * @param {Array<boolean>} [selections] - Which images feed the next turn
     */
    function renderImagesIntoMessage(messageDiv, images, selections = []) {
        const textEl = messageDiv?.querySelector('.message-text');
        if (!textEl) return;
        textEl.classList.remove('markdown-body');
        textEl.innerHTML = imageGridHtml(images, selections);
        bindImageSelection(messageDiv);
    }

    /**
     * Persists the per-image "use as next input" checkboxes on the assistant
     * record. The record is looked up by the bubble timestamp (the same key the
     * bookmark/delete buttons use).
     * @param {HTMLElement} messageDiv - The `.message` element
     */
    function bindImageSelection(messageDiv) {
        messageDiv.querySelectorAll('.image-select-checkbox').forEach((checkbox) => {
            checkbox.addEventListener('click', (event) => {
                // The checkbox sits next to a link; never navigate or toggle twice.
                event.stopPropagation();
            });
            checkbox.addEventListener('change', () => {
                const rtime = parseInt(messageDiv.dataset.timestamp, 10);
                const record = historyMessages.find((item) =>
                    item.role === 'assistant' && Number(item.rtime) === rtime && Array.isArray(item.images));
                if (!record) return;
                const index = Number(checkbox.dataset.index);
                const next = record.images.map((_, i) => (
                    i === index
                        ? checkbox.checked
                        : Boolean(record.imageSelections?.[i])
                ));
                record.imageSelections = next;
                saveCurrentSession();
            });
        });
    }

    /**
     * Clears the "next input" selection on every generated image after a
     * successful generation consumed it.
     */
    function consumeGeneratedImageSelections() {
        historyMessages.forEach((record) => {
            if (record.role === 'assistant' && Array.isArray(record.images)) {
                record.imageSelections = record.images.map(() => false);
            }
        });
        messagesContainer.querySelectorAll('.bot-message .image-select-checkbox')
            .forEach((checkbox) => { checkbox.checked = false; });
    }

    /**
     * Renders the "N images · $cost" line. Image responses do not have token
     * counts, so reusing the token formatter would print a misleading "0".
     * @param {HTMLElement} messageDiv - The `.message` element
     * @param {Object} usage - Canonical usage
     * @param {Array} [warnings] - Canonical warnings
     */
    function setImageUsage(messageDiv, usage, warnings = []) {
        const el = messageDiv?.querySelector('.token-usage');
        if (!el) return;
        const count = Number(usage?.image_count) || 0;
        const template = browser.i18n.getMessage('imageUsageCount') || '{count} image(s)';
        let text = count ? template.replace('{count}', String(count)) : '';
        if (usage && Number.isFinite(Number(usage.cost))) {
            text += `${text ? ' · ' : ''}$${Number(usage.cost).toFixed(2)}`;
        }
        if (Array.isArray(warnings) && warnings.length) {
            const note = warnings
                .map((warning) => warning?.message || warning?.code || '')
                .filter(Boolean)
                .join('; ');
            if (note) el.title = note;
        }
        if (text) el.removeAttribute('hidden');
        else el.setAttribute('hidden', '');
        el.textContent = text;
    }

    /**
     * Appends a visible warning under generated images (e.g. a Skill declared
     * tools, which an image request cannot execute).
     * @param {HTMLElement} messageDiv - The `.message-text` element
     * @param {string} text - Warning text
     */
    function appendImageWarning(messageDiv, text) {
        if (!messageDiv || !text) return;
        const el = document.createElement('div');
        el.className = 'image-warning';
        el.textContent = text;
        messageDiv.appendChild(el);
    }

    /**
     * Localised message for an image-pipeline failure. The provider's raw text
     * stays in the tooltip instead of being dumped into the bubble.
     * @param {Error} error - Error thrown by generateImages()
     * @returns {string} User-facing text
     */
    function imageErrorText(error) {
        const map = {
            auth: 'imageErrorAuth',
            payment: 'imageErrorPayment',
            rate_limit: 'imageErrorRateLimit',
            content_policy: 'imageErrorContentPolicy',
            unsupported_parameter: 'imageErrorUnsupported',
            unsupported_protocol: 'imageErrorUnsupportedProtocol',
            timeout: 'imageErrorTimeout',
            network: 'imageErrorNetwork',
            upstream: 'imageErrorUpstream',
            empty: 'imageGenEmpty',
            too_large: 'imageErrorTooLarge',
            cancelled: 'imageGenCancelled',
            video_unsupported: 'videoNotSupported',
            not_image_model: 'imageGenFailed'
        };
        const key = map[error?.code] || 'imageGenFailed';
        const text = browser.i18n.getMessage(key) || browser.i18n.getMessage('imageGenFailed') || 'Image generation failed.';
        return text;
    }

    /**
     * Append message to chat interface
     */
    function appendMessage(messageText, sender, timestamp, flag = true, fileInfo = null, usage = null, images = null, imageSelections = null, mentionNames = null) {
        const isSelf = sender === "self";
        const senderName = isSelf ? "" : escapeHtml(sender);
        const senderClass = isSelf ? "user" : "bot";
        const rightClass = isSelf ? "rightClass" : "";
        const timeString = formatTimestamp(timestamp);

        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${senderClass}-message`;
        messageDiv.dataset.timestamp = timestamp;

        let markdownSelf = isSelf ? "self-message" : "markdown-body";
        let divpre = isSelf ? "pre" : "div";
        // Mentioned characters are part of what the user typed; show them as
        // inline tokens, but keep the stored/API content free of `@[name]`.
        const mentionHtml = isSelf && Array.isArray(mentionNames) && mentionNames.length
            ? mentionNames
                .map((name) => `<span class="message-mention">@${escapeHtml(String(name))}</span>`)
                .join(' ')
            : '';
        let msgText = isSelf
            ? `${mentionHtml}${mentionHtml && String(messageText ?? '') ? ' ' : ''}${escapeHtml(String(messageText ?? ''))}`
            : messageText;

        if (fileInfo?.type) {
            divpre = "div";
            markdownSelf = "";
            msgText = formatFileMessage(messageText, fileInfo);
        }

        messageDiv.innerHTML = `
            <div class="message-content ${rightClass}">
                <div class="message-header">
                    <span class="message-sender"${senderName ? ` title="${senderName}"` : ''}>${senderName}</span>
                    <span class="message-time">${timeString}</span>
                    ${fileInfo ? `<a href="#" class="activate-message-btn" data-flag="${flag}" style="margin-left: 5px;text-decoration: none;font-size: 10pt;" title="${browser.i18n.getMessage("activate")}">${fileInfo.send ? '☑' : '◻'}</a>` : ''}
                    <img src="/images/copy.svg" class="copy-message-btn" data-flag="${flag}" style="height:13px;" title="${browser.i18n.getMessage("copy")}" />
                    <button type="button" class="bookmark-message-btn" data-flag="${flag}" title="${browser.i18n.getMessage("bookmarkAdd")}">
                        <svg viewBox="0 0 576 512" aria-hidden="true"><use href="#svg_star"></use></svg>
                    </button>
                    ${isSelf ? '' : `<button type="button" class="export-message-btn" data-flag="${flag}" title="${browser.i18n.getMessage("exportReply")}">
                        <svg viewBox="0 0 512 512" aria-hidden="true"><use href="#svg_download"></use></svg>
                    </button>`}
                    <img src="/images/clear.svg" class="delete-message-btn" data-flag="${flag}" style="height:13px;" title="${browser.i18n.getMessage("delete")}"/>
                    ${isSelf ? `<span class="resend-message-btn" style="cursor:pointer;display:none;margin-left:5px;font-size:13px;" title="${browser.i18n.getMessage("resend")}">↺</span>` : ''}
                </div>
                <${divpre} class="message-text ${markdownSelf}">${msgText}</${divpre}>
                ${isSelf ? '' : `<div class="message-footer">
                    <div class="mcp-app-triggers"></div>
                    ${tokenUsageHtml(usage)}
                </div>`}
            </div>
        `;

        if (images && images.length) renderImagesIntoMessage(messageDiv, images, imageSelections || []);

        const msgTextEl = messageDiv.querySelector('.message-text');
        msgTextEl.addEventListener('click', (e) => {
            if (messageDiv.classList.contains('collapsed-message')) {
                e.stopPropagation();
                messageDiv.classList.remove('collapsed-message');
            }
        });

        attachMessageEventListeners(messageDiv, fileInfo);
        refreshBookmarkButton(messageDiv);
        messagesContainer.appendChild(messageDiv);
        updateCollapseExpandButtonsState();

        if (!stopScrollFlag) {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }

        return messageDiv;
    }

    /**
     * Format file message based on file type
     */
    function formatFileMessage(messageText, fileInfo) {
        const { name, type } = fileInfo;

        if (type.startsWith('image/')) {
            return `<a href="${messageText}" target="_blank"><img src="${messageText}" alt="${name}" style="max-width: 100%; max-height: 300px; border-radius: 5px;"></a>`;
        }

        const iconMap = {
            'application/pdf': 'file-pdf.svg',
            'video/': 'file-video.svg',
            'audio/': 'file-audio.svg'
        };

        const icon = Object.entries(iconMap).find(([key]) => type.startsWith(key))?.[1];
        const iconHtml = icon ? `<img src="../images/${icon}" class="filetype">` : '';

        return `<a href="${messageText}" class="file-link" download="${name}" data-filename="${name}" data-filetype="${type}">
            ${iconHtml} ${name}
        </a>`;
    }

    /**
     * Attach event listeners to message elements
     */
    function attachMessageEventListeners(messageDiv, fileInfo) {
        const msgTextEl = messageDiv.querySelector('.message-text');
        if (msgTextEl) {
            msgTextEl.addEventListener('click', (e) => {
                if (messageDiv.classList.contains('collapsed-message')) {
                    e.stopPropagation();
                    messageDiv.classList.remove('collapsed-message');
                }
            });
        }

        const copyBtn = messageDiv.querySelector('.copy-message-btn');
        const deleteBtn = messageDiv.querySelector('.delete-message-btn');
        const activateBtn = messageDiv.querySelector('.activate-message-btn');
        const resendBtn = messageDiv.querySelector('.resend-message-btn');

        if (resendBtn) {
            resendBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                retryLastUserMessage();
            });
        }

        copyBtn.addEventListener('click', async (e) => {
            e.stopPropagation();

            const msgTimestamp = parseInt(messageDiv.dataset.timestamp, 10);
            const messageRecord = historyMessages.find(record => record.rtime === msgTimestamp);
            // Always allow copying: fall back to the rendered text when the
            // message is not in the history (e.g. failed/aborted responses).
            const textToCopy = messageRecord
                ? (messageRecord.role === 'user'
                    ? userDisplayContent(messageRecord)
                    : messageRecord.content)
                : (msgTextEl?.innerText || '');

            if (textToCopy) {
                try {
                    await navigator.clipboard.writeText(textToCopy);
                    const originalTitle = copyBtn.title;
                    copyBtn.src = "/images/check.svg";
                    copyBtn.title = browser.i18n.getMessage("copied");
                    setTimeout(() => {
                        copyBtn.src = "/images/copy.svg";
                        copyBtn.title = originalTitle;
                    }, 1500);
                } catch (err) {
                    alert(browser.i18n.getMessage("replicationFailed"));
                }
            }
        });


        deleteBtn.addEventListener('click', async (e) => {
            e.stopPropagation();

            const confirmed = await confirmDialog(browser.i18n.getMessage("confirmDelete"));
            if (confirmed) {
                const msgTimestamp = parseInt(messageDiv.dataset.timestamp, 10);
                const existed = historyMessages.some(msg => msg.rtime === msgTimestamp);
                historyMessages = historyMessages.filter(msg => msg.rtime !== msgTimestamp);
                if (existed) saveCurrentSession();
                messageDiv.remove();
                updateCollapseExpandButtonsState();
                updateResendButtonVisibility();
                updateLearnControls();
                // Deleting a bubble can remove hits the bar was counting.
                applySearchAfterRender();
            }
        });

        const bookmarkBtn = messageDiv.querySelector('.bookmark-message-btn');
        if (bookmarkBtn) {
            bookmarkBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                e.stopPropagation();
                // A streaming answer is not final yet: its rtime is still the
                // placeholder value, so the bookmark would never match the stored
                // record. Same convention as the file-activation button.
                if (bookmarkBtn.getAttribute('data-flag') === 'false') {
                    showChatToast(browser.i18n.getMessage('chatSearchBusy') || 'Wait for the answer to finish.');
                    return;
                }

                const rtime = parseInt(messageDiv.dataset.timestamp, 10);
                const record = historyMessages.find(item => item.rtime === rtime) || {
                    role: messageDiv.classList.contains('user-message') ? 'user' : 'assistant',
                    content: messageTextFallback(messageDiv),
                    rtime
                };

                const result = await toggleBookmark(record, {
                    scenarioId: ccId || '0',
                    sessionId: currentSessionId,
                    scenarioName: currentScenarioName(),
                    sessionName: currentSessionName()
                });
                applyBookmarkResult(messageDiv, result);
            });
        }

        const exportBtn = messageDiv.querySelector('.export-message-btn');
        if (exportBtn) {
            exportBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                // Streaming answer: its rtime is still the placeholder value, so
                // there is no final record to export yet (same rule as the star).
                if (exportBtn.getAttribute('data-flag') === 'false') {
                    showChatToast(browser.i18n.getMessage('chatSearchBusy') || 'Wait for the answer to finish.');
                    return;
                }
                showExportMenu(exportBtn, (format) => exportReply(messageDiv, format));
            });
        }

        if (activateBtn) {
            activateBtn.addEventListener('click', async (e) => {
                if (activateBtn.getAttribute("data-flag") === "false") return;
                e.stopPropagation();

                const msgTimestamp = parseInt(messageDiv.dataset.timestamp, 10);
                const messageRecord = historyMessages.find(record => record.rtime === msgTimestamp);

                if (messageRecord?.fileInfo) {
                    messageRecord.fileInfo.send = !messageRecord.fileInfo.send;
                    activateBtn.textContent = messageRecord.fileInfo.send ? '☑' : '◻';
                }
            });
        }
    }

    function displayMessage(messageText, msgClass) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message';
        messageDiv.innerHTML = `
            <div class="message-content ${msgClass}">
                <div class="message-info">${messageText}</div>
            </div>
        `;
        messagesContainer.appendChild(messageDiv);

        if (!stopScrollFlag) {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }

        return messageDiv;
    }

    /**
     * Render the sample first message of a chat scenario, with a close button in
     * its top-right corner. The text stays selectable for copying (see
     * `.sample-message` in chat/chat.css).
     * @param {string} sampleText - The scenario's sample message
     * @param {string} key - Dismissal key ("<scenarioId>:<sessionId>")
     * @returns {HTMLElement|null} The rendered element, or null when dismissed
     */
    function showSampleMessage(sampleText, key) {
        if (!sampleText || dismissedSamples.has(key)) return null;

        const messageDiv = displayMessage(`${browser.i18n.getMessage("inputSample")} : ${sampleText}`, 'sample-message');
        const content = messageDiv.querySelector('.message-content');
        if (!content) return messageDiv;

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'sample-message-close';
        closeBtn.textContent = '×';
        const closeLabel = browser.i18n.getMessage("close") || 'Close';
        closeBtn.title = closeLabel;
        closeBtn.setAttribute('aria-label', closeLabel);
        closeBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            dismissedSamples.add(key);
            messageDiv.remove();
        });
        content.appendChild(closeBtn);

        return messageDiv;
    }

    /**
     * Render the confirmation cards for drafts the model compiled from a page
     * (see the propose_artifact tool). Nothing is imported until the user clicks
     * Import — that is the guarantee that an import is always user-confirmed.
     */
    async function renderPendingArtifacts() {
        messagesContainer.querySelectorAll('.artifact-message').forEach(el => el.remove());
        const pending = await loadPendingArtifact();
        if (!pending) return;
        // Cards belong to the conversation that produced them: another session
        // must not show them (a stale "Import" card there would import a draft
        // the user cannot see the source of). They stay stored for their own chat.
        if (!belongsToThisSession(pending)) return;

        const drafts = pending.drafts || [];
        const rejected = pending.rejected || [];
        const wrap = document.createElement('div');
        wrap.className = 'message artifact-message';

        const card = document.createElement('div');
        card.className = 'message-content artifact-card';

        const header = document.createElement('div');
        header.className = 'artifact-card-header';
        const title = document.createElement('span');
        title.className = 'artifact-card-title';
        title.textContent = `${browser.i18n.getMessage('artifactPendingTitle') || 'Waiting for your confirmation'} (${drafts.length})`;
        // Only show the confirmation header when there is something to import.
        if (drafts.length) header.appendChild(title);

        if (drafts.length > 1) {
            const importAll = document.createElement('button');
            importAll.type = 'button';
            importAll.className = 'btn btn-sm btn-primary artifact-import-all';
            importAll.textContent = browser.i18n.getMessage('artifactImportAll') || 'Import all';
            importAll.addEventListener('click', () => handleArtifactAction(null, 'import'));
            header.appendChild(importAll);
        }
        card.appendChild(header);

        drafts.forEach((draft, index) => {
            const item = document.createElement('div');
            item.className = 'artifact-item';

            const head = document.createElement('div');
            head.className = 'artifact-item-head';
            const badge = document.createElement('span');
            badge.className = 'artifact-badge';
            badge.textContent = artifactTargetLabel(draft.target);
            const nameEl = document.createElement('strong');
            nameEl.className = 'artifact-item-name';
            nameEl.textContent = draft.name || '(unnamed)';
            head.appendChild(badge);
            head.appendChild(nameEl);
            item.appendChild(head);

            if (draft.summary) {
                const summary = document.createElement('div');
                summary.className = 'artifact-item-summary';
                summary.textContent = draft.summary;
                item.appendChild(summary);
            }

            const details = document.createElement('details');
            details.className = 'artifact-item-json';
            const detailsSummary = document.createElement('summary');
            detailsSummary.textContent = browser.i18n.getMessage('artifactShowContent') || 'Show content';
            const pre = document.createElement('pre');
            pre.textContent = JSON.stringify(draft.payload, null, 2);
            details.appendChild(detailsSummary);
            details.appendChild(pre);
            item.appendChild(details);

            const actions = document.createElement('div');
            actions.className = 'artifact-item-actions';
            const importBtn = document.createElement('button');
            importBtn.type = 'button';
            importBtn.className = 'btn btn-sm btn-primary artifact-import-btn';
            importBtn.textContent = browser.i18n.getMessage('artifactImport') || 'Import';
            importBtn.addEventListener('click', () => handleArtifactAction(draft, 'import'));
            // Import again replacing an artifact with the same name: a duplicate
            // name is the most common reason an import is refused.
            const overwriteBtn = document.createElement('button');
            overwriteBtn.type = 'button';
            overwriteBtn.className = 'btn btn-sm btn-outline-primary artifact-overwrite-btn';
            overwriteBtn.textContent = browser.i18n.getMessage('artifactImportOverwrite') || 'Import (overwrite)';
            overwriteBtn.addEventListener('click', () => handleArtifactAction(draft, 'import', { overwrite: true }));
            const cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.className = 'btn btn-sm btn-outline-secondary artifact-cancel-btn';
            cancelBtn.textContent = browser.i18n.getMessage('artifactCancel') || 'Cancel';
            cancelBtn.addEventListener('click', () => handleArtifactAction(draft, 'cancel'));
            actions.appendChild(importBtn);
            actions.appendChild(overwriteBtn);
            actions.appendChild(cancelBtn);
            item.appendChild(actions);

            card.appendChild(item);
        });

        // Blocks that failed validation: show them with the reason instead of
        // dropping them, otherwise a failed import looks like "nothing happened".
        if (rejected.length) {
            // This section has no Import/Cancel button, so it needs its own way
            // out: without one the notice (stored globally, not per card) would
            // stay forever and resurface in every conversation sharing the key.
            const badHead = document.createElement('div');
            badHead.className = 'artifact-rejected-head';

            const badTitle = document.createElement('div');
            badTitle.className = 'artifact-card-title artifact-rejected-title';
            badTitle.textContent = `${browser.i18n.getMessage('artifactRejectedTitle') || 'Could not be imported'} (${rejected.length})`;
            badHead.appendChild(badTitle);

            const dismiss = document.createElement('button');
            dismiss.type = 'button';
            dismiss.className = 'artifact-rejected-dismiss';
            const dismissLabel = browser.i18n.getMessage('close') || 'Close';
            dismiss.title = dismissLabel;
            dismiss.setAttribute('aria-label', dismissLabel);
            dismiss.textContent = '×';
            dismiss.addEventListener('click', () => handleRejectedDismiss());
            badHead.appendChild(dismiss);

            card.appendChild(badHead);

            rejected.forEach((bad) => {
                const item = document.createElement('div');
                item.className = 'artifact-item artifact-item-rejected';

                const head = document.createElement('div');
                head.className = 'artifact-item-head';
                if (bad.target) {
                    const badge = document.createElement('span');
                    badge.className = 'artifact-badge';
                    badge.textContent = artifactTargetLabel(bad.target);
                    head.appendChild(badge);
                }
                const nameEl = document.createElement('strong');
                nameEl.className = 'artifact-item-name';
                nameEl.textContent = bad.name || '(unnamed)';
                head.appendChild(nameEl);
                item.appendChild(head);

                const reason = document.createElement('div');
                reason.className = 'artifact-item-summary artifact-item-reason';
                reason.textContent = bad.reason;
                item.appendChild(reason);

                if (bad.raw) {
                    const details = document.createElement('details');
                    details.className = 'artifact-item-json';
                    const summary = document.createElement('summary');
                    summary.textContent = browser.i18n.getMessage('artifactShowContent') || 'Show content';
                    const pre = document.createElement('pre');
                    pre.textContent = bad.raw;
                    details.appendChild(summary);
                    details.appendChild(pre);
                    item.appendChild(details);
                }
                card.appendChild(item);
            });
        }

        wrap.appendChild(card);
        messagesContainer.appendChild(wrap);
        if (!stopScrollFlag) messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    /**
     * Dismiss the blocks that failed validation (the red "Could not be imported"
     * section). They have no Import button, so this is the only way to clear
     * them; drafts that can still be imported are kept untouched.
     * @returns {Promise<void>}
     */
    async function handleRejectedDismiss() {
        await clearPendingRejected(sessionKey());
        await recordUserAction({
            sessionId: ccId || '0',
            action: 'cancel',
            ok: true,
            detail: 'rejected draft blocks dismissed'
        }).catch((e) => console.warn('audit write failed:', e));
        renderPendingArtifacts();
    }

    /**
     * Import or dismiss draft(s). A single draft object is handled on its own,
     * null means "all of them" (the Import all button in the card header).
     * @param {Object|null} draft - Draft to handle ({ target, payload, name }) or null for every draft
     * @param {string} action - 'import' | 'cancel'
     * @param {Object} [opts] - { overwrite: boolean } for the overwrite-import button
     */
    async function handleArtifactAction(draft, action, opts = {}) {
        // Every outcome of a card click is written to the audit trail: this path
        // is user-confirmed writing, not a tool call, so it would otherwise leave
        // no trace at all (see recordUserAction).
        const audit = (entry) => recordUserAction({
            sessionId: ccId || '0',
            ...entry
        }).catch((e) => console.warn('audit write failed:', e));

        const pending = await loadPendingArtifact();
        if (!pending) {
            // The card is gone (another window handled it, or it was replaced by a
            // newer proposal): say so instead of doing nothing silently.
            appendArtifactNote(browser.i18n.getMessage('artifactCardGone')
                || 'This card is no longer valid - the drafts were already handled or replaced.', false);
            await audit({ action: 'card_stale', ok: false, error: 'no pending drafts left' });
            return;
        }

        const all = pending.drafts || [];
        const draftList = draft === null ? all : [draft];
        const done = [];

        for (const target of draftList) {
            if (!target) continue;
            if (action !== 'import') {
                appendArtifactNote(`${browser.i18n.getMessage('artifactCancelled') || 'Cancelled'}: ${target.name}`, false);
                await audit({ action: 'cancel', ok: true, target: target.target, name: target.name });
                done.push(target);
                continue;
            }
            const overwrite = opts.overwrite === true || target.overwrite === true;
            // A learned note that just landed must be visible right away: open the
            // notes panel so the user sees where it went (the storage listener
            // re-renders it once the write is through).
            if (action === 'import' && target.target === 'memory') lessonPanelOpen = true;
            try {
                // A learned note belongs to the scenario it was proposed in, so the
                // write target has to travel with the import (see applyArtifact).
                const res = await applyArtifact(target.target, target.payload, { overwrite, scenarioId: ccId || '0' });
                if (res.ok) {
                    appendArtifactNote(`${browser.i18n.getMessage('artifactImported') || 'Imported'}: ${res.name} (${artifactTargetLabel(target.target)})`, true);
                    await audit({
                        action: overwrite ? 'import_overwrite' : 'import',
                        ok: true,
                        target: target.target,
                        name: res.name,
                        detail: res.action
                    });
                    done.push(target);
                } else {
                    const tpl = browser.i18n.getMessage('artifactImportFailed') || 'Import failed: {error}';
                    appendArtifactNote(tpl.replace('{error}', res.message), false);
                    await audit({
                        action: overwrite ? 'import_overwrite' : 'import',
                        ok: false,
                        target: target.target,
                        name: target.name,
                        error: res.message
                    });
                    // Keep the card so the user can retry, e.g. with "Import (overwrite)".
                    if (res.error && res.error !== 'exists') done.push(target);
                }
            } catch (e) {
                const tpl = browser.i18n.getMessage('artifactImportFailed') || 'Import failed: {error}';
                appendArtifactNote(tpl.replace('{error}', String(e?.message || e)), false);
                await audit({
                    action: overwrite ? 'import_overwrite' : 'import',
                    ok: false,
                    target: target.target,
                    name: target.name,
                    error: String(e?.message || e)
                });
            }
        }

        // Drop the handled drafts from the pending list (matched by target+name so
        // the card stays valid no matter how the list changed meanwhile).
        for (const t of done) {
            const live = (await loadPendingArtifact())?.drafts || [];
            const index = live.findIndex(d => d.name === t.name && d.target === t.target);
            if (index >= 0) await removePendingDraft(index);
        }
        renderPendingArtifacts();
    }

    /**
     * Leave a one-line trace in the chat after a confirmation card was handled.
     * @param {string} text - Text to show
     * @param {boolean|null} ok - true = success, false = failure, null = neutral
     */
    function appendArtifactNote(text, ok) {
        const note = document.createElement('div');
        note.className = 'message artifact-note' + (ok === false ? ' artifact-note-warn' : '');
        const inner = document.createElement('div');
        inner.className = 'artifact-note-text';
        inner.textContent = (ok === true ? '✅ ' : ok === false ? '🚫 ' : '') + text;
        note.appendChild(inner);
        messagesContainer.appendChild(note);
        if (!stopScrollFlag) messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    /**
     * React to drafts / option lists proposed while this page stays open (the
     * model stores them through propose_artifact / ask_user_choice) and to cards
     * handled elsewhere.
     * @param {Object} changes - Storage change payload
     * @param {string} area - Storage area name
     */
    function handleArtifactStorageChange(changes, area) {
        if (area !== 'local') return;
        if (changes[DB_KEY.pendingArtifact]) renderPendingArtifacts();
        if (changes[DB_KEY.pendingChoice]) renderPendingChoice();
    }

    /**
     * Render the clickable option list the model asked for (ask_user_choice), so
     * the user can pick by clicking instead of typing numbers. Confirming sends
     * the selection as the user's next message.
     */
    async function renderPendingChoice() {
        messagesContainer.querySelectorAll('.choice-message').forEach(el => el.remove());
        const pending = await loadPendingChoice();
        if (!pending) return;
        // Same rule as the draft cards: an option list is only shown in the
        // conversation it was asked in (see sessionKey()).
        if (!belongsToThisSession(pending)) return;

        const wrap = document.createElement('div');
        wrap.className = 'message choice-message';

        const card = document.createElement('div');
        card.className = 'message-content choice-card';

        const header = document.createElement('div');
        header.className = 'choice-header';
        const title = document.createElement('span');
        title.className = 'choice-title';
        title.textContent = pending.question
            || `${browser.i18n.getMessage('choicePendingTitle') || 'Pick one or more'} (${pending.options.length})`;
        header.appendChild(title);

        const headerActions = document.createElement('div');
        headerActions.className = 'choice-header-actions';
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn btn-sm btn-outline-secondary choice-cancel-btn';
        cancelBtn.textContent = browser.i18n.getMessage('artifactCancel') || 'Cancel';
        const confirmBtn = document.createElement('button');
        confirmBtn.type = 'button';
        confirmBtn.className = 'btn btn-sm btn-primary choice-confirm-btn';
        confirmBtn.disabled = true;
        confirmBtn.textContent = browser.i18n.getMessage('choiceConfirm') || 'Confirm selection';
        headerActions.appendChild(cancelBtn);
        headerActions.appendChild(confirmBtn);
        header.appendChild(headerActions);
        card.appendChild(header);

        const hint = document.createElement('div');
        hint.className = 'choice-hint';
        hint.textContent = browser.i18n.getMessage('choiceMultiHint') || 'You can select several, then press Confirm.';
        card.appendChild(hint);

        const boxes = [];
        const syncConfirm = () => {
            const count = boxes.filter(b => b.checked).length;
            confirmBtn.disabled = count === 0;
            confirmBtn.textContent = count
                ? `${browser.i18n.getMessage('choiceConfirm') || 'Confirm selection'} (${count})`
                : (browser.i18n.getMessage('choiceConfirm') || 'Confirm selection');
        };

        pending.options.forEach((option, index) => {
            const label = document.createElement('label');
            label.className = 'choice-item';

            const box = document.createElement('input');
            box.type = 'checkbox';
            box.className = 'form-check-input choice-item-check';
            box.addEventListener('change', () => {
                label.classList.toggle('choice-item-selected', box.checked);
                syncConfirm();
            });
            boxes.push(box);

            const body = document.createElement('span');
            body.className = 'choice-item-body';
            const head = document.createElement('span');
            head.className = 'choice-item-head';
            const nameEl = document.createElement('strong');
            nameEl.className = 'choice-item-title';
            nameEl.textContent = `${index + 1}. ${option.title}`;
            head.appendChild(nameEl);
            if (option.target) {
                const badge = document.createElement('span');
                badge.className = 'artifact-badge';
                badge.textContent = artifactTargetLabel(option.target);
                head.appendChild(badge);
            }
            body.appendChild(head);
            if (option.detail) {
                const detail = document.createElement('span');
                detail.className = 'choice-item-detail';
                detail.textContent = option.detail;
                body.appendChild(detail);
            }

            label.appendChild(box);
            label.appendChild(body);
            card.appendChild(label);
        });

        cancelBtn.addEventListener('click', async () => {
            appendArtifactNote(browser.i18n.getMessage('choiceCancelled') || 'Selection cancelled', false);
            await clearPendingChoice();
        });

        confirmBtn.addEventListener('click', async () => {
            const picked = pending.options
                .map((option, index) => ({ option, index }))
                .filter(({ index }) => boxes[index]?.checked)
                .map(({ option, index }) => `#${index + 1} ${option.title}${option.target ? ` (${artifactTargetLabel(option.target)})` : ''}`);
            if (!picked.length) return;

            const tpl = browser.i18n.getMessage('choiceSelectionMessage') || 'Build the following selected items: {items}';
            await clearPendingChoice();
            if (msgInput) {
                msgInput.value = tpl.replace('{items}', picked.join('; '));
                sendMessage();
            }
        });

        wrap.appendChild(card);
        messagesContainer.appendChild(wrap);
        if (!stopScrollFlag) messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    /**
     * Render the confirmation card for a side-effect tool the model wants to run
     * (writes user data / calls an external service). Nothing runs until the user
     * answers; dismissing it (or the timeout) means "no".
     */
    async function renderPendingToolConfirm() {
        messagesContainer.querySelectorAll('.tool-confirm-message').forEach(el => el.remove());
        const data = await browser.storage.local.get(DB_KEY.pendingToolConfirm);
        const pending = data[DB_KEY.pendingToolConfirm];
        if (!pending || pending.resolved) return;

        const wrap = document.createElement('div');
        wrap.className = 'message tool-confirm-message';
        const card = document.createElement('div');
        card.className = 'message-content tool-confirm-card';

        const header = document.createElement('div');
        header.className = 'choice-header';
        const title = document.createElement('span');
        title.className = 'choice-title';
        const titleTpl = browser.i18n.getMessage('toolConfirmTitle') || 'Confirm running "{tool}"?';
        title.textContent = titleTpl.replace('{tool}', pending.tool);
        header.appendChild(title);
        card.appendChild(header);

        const kind = document.createElement('div');
        kind.className = 'tool-confirm-kind';
        kind.textContent = pending.sideEffect === 'write'
            ? (browser.i18n.getMessage('toolSideEffectWrite') || 'This tool writes your data.')
            : (browser.i18n.getMessage('toolSideEffectExternal') || 'This tool calls an external service.');
        card.appendChild(kind);

        // The server declared this tool as potentially destructive. It is still
        // callable (annotations are hints, every call is confirmed); the warning
        // makes the risk visible instead of silently blocking the tool.
        if (pending.destructive) {
            const risky = document.createElement('div');
            risky.className = 'tool-confirm-kind text-danger';
            risky.textContent = browser.i18n.getMessage('toolConfirmDestructive')
                || 'This tool may change or delete data.';
            card.appendChild(risky);
        }

        if (pending.skillName) {
            const from = document.createElement('div');
            from.className = 'tool-confirm-from';
            from.textContent = (browser.i18n.getMessage('toolConfirmSkill') || 'Requested by Skill: {name}').replace('{name}', pending.skillName);
            card.appendChild(from);
        }
        if (pending.argsPreview) {
            const args = document.createElement('code');
            args.className = 'tool-confirm-args';
            args.textContent = pending.argsPreview;
            card.appendChild(args);
        }

        const resolve = async (granted, always) => {
            await browser.storage.local.set({
                [DB_KEY.pendingToolConfirm]: { ...pending, resolved: true, granted, always: always === true }
            });
        };

        const actions = document.createElement('div');
        actions.className = 'artifact-item-actions';
        const allowBtn = document.createElement('button');
        allowBtn.type = 'button';
        allowBtn.className = 'btn btn-sm btn-primary';
        allowBtn.textContent = browser.i18n.getMessage('toolConfirmAllow') || 'Run once';
        allowBtn.addEventListener('click', () => resolve(true, false));

        const alwaysBtn = document.createElement('button');
        alwaysBtn.type = 'button';
        alwaysBtn.className = 'btn btn-sm btn-outline-primary';
        alwaysBtn.textContent = browser.i18n.getMessage('toolConfirmAlways') || 'Always allow in this chat';
        alwaysBtn.addEventListener('click', () => resolve(true, true));

        const denyBtn = document.createElement('button');
        denyBtn.type = 'button';
        denyBtn.className = 'btn btn-sm btn-outline-secondary';
        denyBtn.textContent = browser.i18n.getMessage('toolConfirmDeny') || 'Deny';
        denyBtn.addEventListener('click', () => resolve(false, false));

        actions.appendChild(allowBtn);
        actions.appendChild(alwaysBtn);
        actions.appendChild(denyBtn);
        card.appendChild(actions);
        wrap.appendChild(card);
        messagesContainer.appendChild(wrap);
        if (!stopScrollFlag) messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    /**
     * React to a side-effect confirmation request / answer (same tab or another
     * window). The running turn is waiting on this — see requestToolConfirmation.
     * @param {Object} changes - Storage change payload
     * @param {string} area - Storage area name
     */
    function handleToolConfirmStorageChange(changes, area) {
        if (area !== 'local') return;
        if (changes[DB_KEY.pendingToolConfirm]) renderPendingToolConfirm();
    }

    /**
     * Show one tool step of the running turn under the assistant bubble. This is
     * the explicit failure surface: a tool that failed (or was denied) stays
     * visible with its error text, even if the model's answer glides over it.
     * @param {Object} step - { tool, ok, denied?, ms?, error? }
     */
    function showToolStep(step) {
        if (!step || !currentAssistantBlock) return;
        const content = currentAssistantBlock.querySelector('.message-content');
        if (!content) return;
        let box = content.querySelector('.tool-steps');
        if (!box) {
            box = document.createElement('div');
            box.className = 'tool-steps';
            content.appendChild(box);
        }

        const chip = document.createElement('div');
        chip.className = 'tool-step' + (step.ok ? '' : ' tool-step-failed');
        const ms = typeof step.ms === 'number' ? ` · ${(step.ms / 1000).toFixed(1)}s` : '';
        const label = step.denied
            ? `${step.tool}${ms} — ${browser.i18n.getMessage('toolStepDenied') || 'not confirmed, skipped'}`
            : step.ok
                ? `${step.tool}${ms}`
                : `${step.tool}${ms} — ${browser.i18n.getMessage('toolStepFailed') || 'failed'}`;
        chip.textContent = (step.ok ? '✅ ' : (step.denied ? '🚫 ' : '⚠️ ')) + label;
        if (!step.ok && step.error) {
            // Keep the reason visible (truncated) and copyable on click.
            chip.title = String(step.error);
            const detail = document.createElement('span');
            detail.className = 'tool-step-error';
            detail.textContent = String(step.error).slice(0, 200);
            chip.appendChild(detail);
            chip.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(String(step.error));
                    appendArtifactNote(browser.i18n.getMessage('copied') || 'Copied', true);
                } catch (e) { /* clipboard can be unavailable */ }
            });
            // One-click retry: re-sends the last user message (enabled once the
            // turn has finished, i.e. when a new turn may be started).
            const retryBtn = document.createElement('button');
            retryBtn.type = 'button';
            retryBtn.className = 'btn btn-sm btn-outline-secondary tool-retry-btn';
            retryBtn.textContent = `↺ ${browser.i18n.getMessage('resend') || 'Resend'}`;
            retryBtn.disabled = !stopFlag;
            retryBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                retryLastUserMessage();
            });
            chip.appendChild(retryBtn);
            // Import-related failures also leave a note in the chat: the chip can
            // be easy to miss, and "the import did nothing" must stay explicable.
            if (String(step.tool).startsWith('propose_artifact')) {
                appendArtifactNote(`${browser.i18n.getMessage('artifactImportFailed') || 'Import failed'}: ${String(step.error).slice(0, 300)}`, false);
            }
        }
        box.appendChild(chip);
        if (!stopScrollFlag) messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    /* ------------------- MCP Apps (SEP-1865): interactive UI in the conversation -------------------
     * A tool may declare `_meta.ui.resourceUri`; the server then also ships a
     * `ui://` resource holding an HTML view. We render that view in a sandboxed
     * iframe next to the answer and bridge it to the host over postMessage.
     * The security-relevant decisions (what a valid app message is, which links
     * and tool calls an app may make, what we admit to supporting) live in
     * js/mcp-apps.mjs; this section only does DOM + dispatch.
     */

    // Live views: { frame, card, meta, serverName, tool, args, output, skill,
    //               ready, initialized, busy, readyTimer, html, failed }
    const mcpAppBridges = new Set();
    // Height bounds for an app frame (an app may ask for more, never for less).
    const MCP_APP_FRAME_MIN = 160;
    const MCP_APP_FRAME_MAX = 900;
    // An app only *prefills* the input box, so keep that text to a sane size.
    const MCP_APP_MESSAGE_MAX_CHARS = 4000;

    /**
     * Match an incoming message back to its view. A sandboxed frame reports its
     * origin as "null", so `event.source` identity — not origin — is the check
     * that actually means something here.
     * @param {MessageEventSource} source - `event.source`
     * @returns {Object|null} The bridge, or null when the message is not ours
     */
    function findMcpAppBridge(source) {
        for (const bridge of mcpAppBridges) {
            if (bridge.frame && bridge.frame.contentWindow === source) return bridge;
        }
        return null;
    }

    /**
     * Post a JSON-RPC payload (result or notification) to an app.
     * @param {Object} bridge - View state
     * @param {Object} payload - Message
     */
    function postToApp(bridge, payload) {
        try {
            bridge.frame?.contentWindow?.postMessage(payload, '*');
        } catch (e) {
            console.warn('Failed to post to MCP App:', e);
        }
    }

    /**
     * One-line, non-fatal explanation shown inside an app card (unsupported
     * environment, failed resource, blocked link...). Never silent: an app that
     * renders nothing must say why.
     * @param {HTMLElement} cardEl - The card element
     * @param {string} key - i18n key
     * @param {string} fallback - English fallback
     */
    function setCardNotice(cardEl, key, fallback) {
        setCardNoticeText(cardEl, browser.i18n.getMessage(key) || fallback);
    }

    /**
     * Same as setCardNotice for text that is already resolved (a message with a
     * runtime placeholder, say). The notice element is created on demand.
     * @param {HTMLElement} cardEl - The card element
     * @param {string} text - The text to show
     */
    function setCardNoticeText(cardEl, text) {
        if (!cardEl) return;
        let note = cardEl.querySelector('.mcp-app-notice');
        if (!note) {
            note = document.createElement('div');
            note.className = 'mcp-app-notice';
            cardEl.appendChild(note);
        }
        note.textContent = String(text ?? '');
    }

    /**
     * Same as setCardNotice, for a live view state object.
     * @param {Object} bridge - View state
     * @param {string} key - i18n key
     * @param {string} fallback - English fallback
     */
    function setMcpAppNotice(bridge, key, fallback) {
        setCardNotice(bridge?.card, key, fallback);
    }

    /**
     * Record one line of a view's timeline, mirror it to this page's console
     * while debugging is on, and keep the card's diagnostics block current.
     *
     * This is the answer to "the app doesn't work and I cannot tell where": every
     * message between host and view is a postMessage, which no browser can show.
     * The trace is always recorded (it is bounded and cheap) — `mcpAppDebug` only
     * decides whether it is visible and mirrored.
     * @param {Object} bridge - View state
     * @param {Object} entry - { dir: 'view'|'host', kind, method?, ok?, text? }
     * @returns {void}
     */
    function traceApp(bridge, entry) {
        try {
            if (!bridge?.trace) return;
            const item = bridge.trace.push(entry);
            if (mcpAppDebug) console.log(`[MCP Apps · ${bridge.tool}] ${formatTraceEntry(item)}`);
            renderAppDiagnostics(bridge);
        } catch (e) {
            // Diagnostics must never be able to break a view.
        }
    }

    /**
     * The facts a diagnostic report starts with — everything a bug report needs
     * and the reporter should not have to know to collect.
     * @param {Object} bridge - View state
     * @returns {Object}
     */
    function diagFacts(bridge) {
        return {
            tool: bridge.tool,
            serverName: bridge.serverName,
            resourceUri: bridge.meta?.resourceUri,
            protocolVersion: MCP_APP_PROTOCOL_VERSION,
            sandboxSupported: hostSupportsSandboxPages(browser.runtime?.getManifest?.() || null),
            hostCapabilities: hostCapabilities(),
            remoteScripts: bridge.remoteScripts || [],
            viewError: bridge.viewError || null,
            initialized: bridge.initialized === true,
            userAgent: navigator.userAgent
        };
    }

    /**
     * Ask the view's shell for the current HTML of its document.
     *
     * The frame has an opaque origin, so this page cannot read it — and Firefox's
     * inspector will not show it either. The shell can, and only answers once a
     * view was actually written (it replies with an empty string otherwise, so
     * the caller can fall back to the injected source).
     * @param {Object} bridge - View state
     * @param {number} [timeoutMs] - How long to wait for the answer
     * @returns {Promise<string>} Live HTML, or '' when the shell did not answer
     */
    function requestViewHtml(bridge, timeoutMs = 1500) {
        return new Promise((resolve) => {
            if (!bridge?.frame?.contentWindow) {
                resolve('');
                return;
            }
            let done = false;
            const finish = (html) => {
                if (done) return;
                done = true;
                clearTimeout(timer);
                bridge.pendingHtml = null;
                resolve(typeof html === 'string' ? html : '');
            };
            const timer = setTimeout(() => finish(''), timeoutMs);
            bridge.pendingHtml = finish;
            try {
                bridge.frame.contentWindow.postMessage({ type: MCP_APP_GET_HTML_TYPE }, '*');
            } catch (e) {
                finish('');
            }
        });
    }

    /**
     * Show — and keep updating — the card's diagnostics block.
     *
     * It appears when debugging is on, or as soon as this view failed: a failure
     * that cannot explain itself is the whole reason this exists, so it never
     * depends on a setting the user has to find first.
     * @param {Object} bridge - View state
     * @returns {void}
     */
    function renderAppDiagnostics(bridge) {
        try {
            const card = bridge?.card;
            if (!card || !bridge.trace || !card.isConnected) return;
            if (!mcpAppDebug && bridge.failed !== true) return;

            if (!bridge.diagEl || !bridge.diagEl.isConnected) {
                const box = document.createElement('details');
                box.className = 'mcp-app-diag';
                const summary = document.createElement('summary');
                summary.textContent = browser.i18n.getMessage('mcpAppDiagnostics') || 'Diagnostics';
                box.appendChild(summary);
                const pre = document.createElement('pre');
                pre.className = 'mcp-app-diag-trace';
                box.appendChild(pre);
                const actions = document.createElement('div');
                actions.className = 'mcp-app-diag-actions';
                const copyBtn = document.createElement('button');
                copyBtn.type = 'button';
                copyBtn.className = 'btn btn-sm btn-compact btn-outline-secondary';
                copyBtn.textContent = browser.i18n.getMessage('mcpAppDiagnosticsCopy') || 'Copy diagnostics';
                copyBtn.addEventListener('click', async () => {
                    // Everything needed to understand the failure, in one paste.
                    const report = buildAppDiagnostics(diagFacts(bridge), bridge.trace.list());
                    try {
                        await navigator.clipboard.writeText(report);
                        copyBtn.textContent = browser.i18n.getMessage('copied') || 'Copied';
                    } catch (e) {
                        copyBtn.textContent = browser.i18n.getMessage('replicationFailed') || 'Copy failed';
                    }
                    setTimeout(() => {
                        copyBtn.textContent = browser.i18n.getMessage('mcpAppDiagnosticsCopy') || 'Copy diagnostics';
                    }, 1500);
                });
                actions.appendChild(copyBtn);

                // Firefox cannot inspect a sandboxed frame's DOM, and this page
                // cannot read it either (opaque origin): only the shell can, so
                // it is asked for the live DOM and the answer goes to the
                // clipboard — falling back to the injected source.
                const htmlBtn = document.createElement('button');
                htmlBtn.type = 'button';
                htmlBtn.className = 'btn btn-sm btn-compact btn-outline-secondary ms-2';
                htmlBtn.textContent = browser.i18n.getMessage('mcpAppCopyHtml') || 'Copy view HTML';
                htmlBtn.addEventListener('click', async () => {
                    const picked = pickViewHtml(await requestViewHtml(bridge), bridge.html);
                    try {
                        // Nothing to copy (no view was rendered, and no source was
                        // kept) must not look like a successful copy.
                        if (!picked.text) throw new Error('nothing to copy');
                        await navigator.clipboard.writeText(picked.text);
                        htmlBtn.textContent = browser.i18n.getMessage('copied') || 'Copied';
                    } catch (e) {
                        htmlBtn.textContent = browser.i18n.getMessage('replicationFailed') || 'Copy failed';
                    }
                    setTimeout(() => {
                        htmlBtn.textContent = browser.i18n.getMessage('mcpAppCopyHtml') || 'Copy view HTML';
                    }, 1500);
                    traceApp(bridge, {
                        dir: 'host', kind: 'html', ok: picked.live,
                        text: picked.live ? 'copied the live DOM' : 'copied the injected source (the frame did not answer)'
                    });
                });
                actions.appendChild(htmlBtn);
                box.appendChild(actions);
                card.appendChild(box);
                box.open = bridge.failed === true;
                bridge.diagEl = box;
            }

            const pre = bridge.diagEl.querySelector('.mcp-app-diag-trace');
            if (pre) {
                pre.textContent = bridge.trace.list().map(formatTraceEntry).join('\n');
                // A collapsed block is fine, but a failed view must not hide its
                // own explanation.
                if (bridge.failed === true) bridge.diagEl.open = true;
            }
            if (!stopScrollFlag) messagesContainer.scrollTop = messagesContainer.scrollHeight;
        } catch (e) {
            // Never let diagnostics break the card.
        }
    }

    /**
     * Leave exactly one record in the audit trail when a view fails. Failures are
     * the events a user later asks "what happened here?" about, and the trail is
     * the only place that outlives the card (and the conversation).
     * @param {Object} bridge - View state
     * @param {string} reason - Short, human-readable reason
     * @returns {void}
     */
    function auditAppFailure(bridge, reason) {
        try {
            recordAppViewEvent({
                action: 'view_failed',
                ok: false,
                tool: bridge?.tool || null,
                sessionId: ccId || '0',
                detail: String(reason || '').slice(0, MCP_APP_TRACE_TEXT_MAX)
            }).catch((e) => console.warn('audit write failed:', e));
        } catch (e) {
            // The audit trail is best-effort.
        }
    }

    /**
     * Send the UI document to the shell (only once it said it is alive), then
     * watch for the view to introduce itself: a document whose script never runs
     * (a CSP without inline scripts, a broken view) must not look like a card
     * that simply renders nothing.
     * @param {Object} bridge - View state
     */
    function sendMcpAppHtml(bridge) {
        if (!bridge.html) return;
        // `debug` makes the shell mirror the view's console into this page: the
        // frame has an opaque origin, so its console is unreadable from here.
        postToApp(bridge, { type: MCP_APP_RENDER_TYPE, html: bridge.html, debug: mcpAppDebug === true });
        traceApp(bridge, { dir: 'host', kind: 'render', text: `html=${bridge.html.length}B debug=${mcpAppDebug === true}` });
        clearTimeout(bridge.initTimer);
        bridge.initTimer = setTimeout(() => {
            if (bridge.initialized || bridge.failed) return;
            bridge.failed = true;
            // Priority order, most specific first. All three are only announced
            // after a real timeout, so a view that works is never mislabelled.
            if (bridge.viewError) {
                // The direct evidence beats every inference: name what the view
                // actually threw (its own dependency, usually) instead of saying
                // that "the script never started".
                const template = browser.i18n.getMessage('mcpAppViewError') || "The view's script threw an error: {message}";
                setCardNoticeText(bridge.card, template.replace('{message}', bridge.viewError.message));
                traceApp(bridge, { dir: 'host', kind: 'timeout', method: 'ui/initialize', ok: false, text: `view threw: ${bridge.viewError.message}` });
                auditAppFailure(bridge, `view threw: ${bridge.viewError.message}`);
                return;
            }
            if (bridge.remoteScripts?.length) {
                setMcpAppNotice(bridge, 'mcpAppExternalScriptBlocked', 'The view loads its script from a remote URL, which the sandbox does not allow — so it rendered but never started.');
                console.error(`[MCP Apps] the view never called ui/initialize and it loads scripts the sandbox CSP blocks: ${bridge.remoteScripts.join(', ')}. Inline scripts and https: URLs are allowed — bundle the view's code inline (or load it over https) to fix this.`);
                traceApp(bridge, { dir: 'host', kind: 'timeout', method: 'ui/initialize', ok: false, text: `no initialize; remote scripts: ${bridge.remoteScripts.join(', ')}` });
                auditAppFailure(bridge, `no ui/initialize; remote scripts: ${bridge.remoteScripts.join(', ')}`);
                return;
            }
            setMcpAppNotice(bridge, 'mcpAppScriptBlocked', 'The view loaded, but its script never started — this build cannot execute it.');
            console.error('[MCP Apps] the view never called ui/initialize. Most likely the frame\'s CSP blocks inline scripts — check the frame\'s console for "Refused to execute inline script" (the sandbox CSP is declared under content_security_policy.sandbox in manifest.json), or the view is simply broken.');
            traceApp(bridge, { dir: 'host', kind: 'timeout', method: 'ui/initialize', ok: false, text: 'the view never called ui/initialize' });
            auditAppFailure(bridge, 'the view never called ui/initialize');
        }, MCP_APP_INIT_TIMEOUT_MS);
    }

    /**
     * Handle one tool result that declared a UI resource: remember it on this
     * turn's assistant message (so the view can be rebuilt later) and mount its
     * card. Best-effort by design — any failure keeps the text result (which is
     * always sent to the model) and only adds a notice.
     * @param {Object} info - { tool, args, output, ui, serverName }
     * @returns {void}
     */
    function renderMcpApp(info) {
        // A view produced by the answer being generated RIGHT NOW always renders:
        // the user just triggered it and is watching. The auto-render preference
        // is about *reopened* conversations (see loadChatHistory) — there the view
        // is not the result of an action the user is currently waiting on.
        const block = currentAssistantBlock;
        if (!block) return;
        const ref = makeAppRef(info);
        if (!ref) return;
        // The reference is what survives the conversation: frames are torn down
        // when the conversation is replaced, the reference is not.
        pendingAppRefs.push(ref);
        mountAppView(block, ref, { auto: true });
    }

    /**
     * Attach one interactive view to a message.
     *
     * Either it renders right away (auto), or the *message footer* gets a small
     * icon next to the token line and nothing else exists until it is clicked —
     * no card, no frame, no request. That is also what keeps the icon honest:
     * it appears exactly for the messages that have a view, and a message without
     * one never shows it.
     * @param {HTMLElement} block - The message element
     * @param {Object} ref - Stored view reference (see js/mcp-apps.mjs)
     * @param {Object} [opts] - { auto }
     * @returns {void}
     */
    function mountAppView(block, ref, { auto = true } = {}) {
        const content = block?.querySelector('.message-content');
        if (!content) return;
        // Decisive trace for "the switch seems ignored" reports: this names the
        // branch that actually ran for this view, and with which preference.
        console.log(`[MCP Apps] ${ref.tool}: ${auto ? 'auto-render → card' : 'on demand → footer icon'}`);
        if (auto) createAppCard(content, ref);
        else addAppTriggerIcon(block, ref);
    }

    /**
     * The footer icon that renders — and hides — one view on demand. It is the
     * only trace of a view while auto-rendering is off, which is why it exists
     * per view (the tooltip names it).
     * @param {HTMLElement} block - The message element
     * @param {Object} ref - Stored view reference
     * @returns {void}
     */
    function addAppTriggerIcon(block, ref) {
        const box = block?.querySelector('.mcp-app-triggers');
        if (!box) {
            // The footer is missing → the view would be unreachable, so say so
            // instead of dropping it silently.
            console.warn('[MCP Apps] no message footer to attach the view icon to; the view is unavailable.');
            return;
        }
        const showLabel = `${browser.i18n.getMessage('mcpAppRender') || 'Render interactive view'} · ${ref.tool}`;
        const hideLabel = `${browser.i18n.getMessage('mcpAppHide') || 'Hide interactive view'} · ${ref.tool}`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mcp-app-trigger-btn';
        btn.title = showLabel;
        btn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><use href="#svg_app"></use></svg>';

        let card = null;
        btn.addEventListener('click', (e) => {
            e.stopPropagation(); // a click on the bubble would collapse it
            if (card) {
                removeAppCard(card);
                card = null;
                btn.classList.remove('mcp-app-trigger-active');
                btn.title = showLabel;
                return;
            }
            const content = block.querySelector('.message-content');
            if (!content) return;
            card = createAppCard(content, ref);
            btn.classList.add('mcp-app-trigger-active');
            btn.title = hideLabel;
        });
        box.appendChild(btn);
    }

    /**
     * Give a view's card the window controls of a desktop window: the button in
     * its header maximizes the card to (nearly) the full width of the sidebar and
     * restores it to the width of the answer bubble.
     *
     * Why the *content* box has to grow, not just the card: a bot bubble is
     * shrink-to-fit (`.message-content` is `display: inline-block`, so a short
     * answer keeps it narrow), and a block child can never be wider than its
     * parent. The answer text does not grow with it (`.message-text` is
     * inline-block too) — only the view (and the footer row) becomes wide.
     * @param {HTMLElement} card - The card element
     * @param {HTMLButtonElement} button - The header button
     * @param {HTMLElement} content - The message's `.message-content`
     * @returns {void}
     */
    function setupAppCardResize(card, button, content) {
        const apply = (expanded) => {
            card.classList.toggle('mcp-app-expanded', expanded);
            if (content) {
                // Several views may share one bubble: it stays wide while any of
                // them is expanded (see removeAppCard for the other half).
                content.classList.toggle(
                    'mcp-app-expanded-content',
                    Boolean(content.querySelector('.mcp-app-card.mcp-app-expanded'))
                );
            }
            const label = browser.i18n.getMessage(expanded ? 'mcpAppRestore' : 'mcpAppMaximize')
                || (expanded ? 'Restore size' : 'Maximize');
            button.title = label;
            button.setAttribute('aria-label', label);
            button.setAttribute('aria-pressed', expanded ? 'true' : 'false');
            button.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><use href="#svg_${expanded ? 'restore' : 'maximize'}"></use></svg>`;
        };
        button.addEventListener('click', (e) => {
            // A click inside the bubble would otherwise collapse the message.
            e.preventDefault();
            e.stopPropagation();
            apply(!card.classList.contains('mcp-app-expanded'));
        });
        apply(false);
    }

    /**
     * Build the card for one view: heading, window controls, sandboxed frame,
     * bridge.
     * @param {HTMLElement} container - The message's `.message-content`
     * @param {Object} ref - Stored view reference
     * @returns {HTMLElement} The card element (may carry a notice instead of a frame)
     */
    function createAppCard(container, ref) {
        const card = document.createElement('div');
        card.className = 'mcp-app-card';
        const head = document.createElement('div');
        head.className = 'mcp-app-header';
        const title = document.createElement('span');
        title.className = 'mcp-app-header-title';
        title.textContent = `${browser.i18n.getMessage('mcpAppTitle') || 'Interactive app'} · ${ref.tool}`;
        head.appendChild(title);

        // Maximize / restore, at the right end of the header (like a desktop
        // window). The view can be wider than the bubble, but never the reverse,
        // so the card itself is a plain block inside the content box.
        const resizeBtn = document.createElement('button');
        resizeBtn.type = 'button';
        resizeBtn.className = 'mcp-app-expand-btn';
        head.appendChild(resizeBtn);

        card.appendChild(head);
        setupAppCardResize(card, resizeBtn, container);
        container.appendChild(card);
        if (!stopScrollFlag) messagesContainer.scrollTop = messagesContainer.scrollHeight;

        // Can this build host a view at all? Builds that do not register
        // `manifest.sandbox` (Firefox ≤153, Firefox Android <154) load the shell
        // as an ordinary extension page whose `script-src 'self'` blocks the
        // view's own script: say so up front instead of building a card that
        // would silently do nothing.
        if (!hostSupportsSandboxPages(browser.runtime?.getManifest?.() || null)) {
            setCardNotice(card, 'mcpAppUnsupported', 'Interactive apps are not supported in this environment — showing the text result instead.');
            console.warn('[MCP Apps] this build has no manifest "sandbox" support: the view is not rendered (the text result is unaffected).');
            // The audit trail gets one line: a view that never even started is
            // exactly the kind of thing asked about later.
            recordAppViewEvent({
                action: 'view_failed',
                ok: false,
                tool: ref.tool,
                sessionId: ccId || '0',
                detail: 'this build has no manifest "sandbox" support'
            }).catch((e) => console.warn('audit write failed:', e));
            return card;
        }
        openMcpAppView(card, ref);
        return card;
    }

    /**
     * Tear one card down again (the "hide" half of the footer icon). The
     * reference on the message record is untouched, so the view can be reopened.
     * @param {HTMLElement} card - The card element
     * @returns {void}
     */
    function removeAppCard(card) {
        for (const bridge of [...mcpAppBridges]) {
            if (bridge.card !== card) continue;
            clearTimeout(bridge.readyTimer);
            clearTimeout(bridge.initTimer);
            mcpAppBridges.delete(bridge);
        }
        // Read the parent while the card is still attached: hiding the maximized
        // view must also take the bubble's extra width away, otherwise the answer
        // would stay stretched with no view left in it.
        const content = card.closest('.message-content');
        try {
            card.remove();
        } catch (e) {
            // Already gone — nothing to do.
        }
        if (content && !content.querySelector('.mcp-app-card.mcp-app-expanded')) {
            content.classList.remove('mcp-app-expanded-content');
        }
    }

    /**
     * Create the sandboxed frame for a view and start loading its document.
     * @param {HTMLElement} card - The card element
     * @param {Object} ref - Stored view reference
     * @returns {void}
     */
    function openMcpAppView(card, ref) {
        const frame = document.createElement('iframe');
        frame.className = 'mcp-app-frame';
        // allow-same-origin is NOT granted: the view gets an opaque origin and
        // must never be able to touch the chat page or the extension APIs.
        frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups');
        frame.setAttribute('referrerpolicy', 'no-referrer');
        frame.style.height = `${MCP_APP_FRAME_MIN}px`;
        frame.src = browser.runtime.getURL(MCP_APP_SANDBOX_PAGE);
        card.appendChild(frame);
        if (!stopScrollFlag) messagesContainer.scrollTop = messagesContainer.scrollHeight;

        const bridge = {
            frame,
            card,
            meta: { resourceUri: ref.resourceUri },
            serverName: ref.serverName,
            tool: ref.tool,
            args: ref.args,
            output: ref.output,
            // Snapshot of the Skill of the turn that produced the view: a later
            // app-initiated tool call is checked against its whitelist like any
            // other call, even after the turn ended.
            skill: activeSkill,
            ready: false,
            initialized: false,
            busy: false,
            failed: false,
            remoteScripts: [],
            viewError: null,
            diagEl: null,
            // Resolver waiting for the shell's answer to MCP_APP_GET_HTML_TYPE.
            pendingHtml: null,
            // What happened to this view, in order (see traceApp).
            trace: createAppTrace()
        };
        mcpAppBridges.add(bridge);
        traceApp(bridge, { dir: 'host', kind: 'mount', text: `resource=${ref.resourceUri}` });

        // No "hello" from the shell means the frame never loaded at all.
        bridge.readyTimer = setTimeout(() => {
            if (bridge.ready || bridge.failed) return;
            setMcpAppNotice(bridge, 'mcpAppUnsupported', 'Interactive apps are not supported in this environment — showing the text result instead.');
            traceApp(bridge, { dir: 'host', kind: 'timeout', method: 'ready', ok: false, text: 'the sandbox shell never reported itself ready' });
            auditAppFailure(bridge, 'the sandbox shell never reported itself ready');
        }, MCP_APP_READY_TIMEOUT_MS);

        loadMcpAppDocument(bridge, ref);
    }

    /**
     * Fetch a view's document and hand it to the shell once it is alive.
     * The HTML is always re-fetched and never stored, and the tool is never
     * re-run just to show a view again (that could repeat its side effects).
     * @param {Object} bridge - View state
     * @param {Object} ref - Stored view reference
     * @returns {Promise<void>}
     */
    async function loadMcpAppDocument(bridge, ref) {
        try {
            const server = await getMcpServerByName(ref.serverName);
            if (!server) throw new Error(`unknown MCP server: ${ref.serverName}`);
            const res = await readMcpResource(server, ref.resourceUri);
            const mime = String(res.mimeType || '');
            if (mime && !mime.startsWith(MCP_APP_HTML_MIME_PREFIX)) {
                throw new Error(`unsupported UI resource type: ${mime}`);
            }
            if (res.text.length > MCP_APP_HTML_MAX) throw new Error('UI resource too large');
            bridge.html = res.text;
            traceApp(bridge, { dir: 'host', kind: 'resource', method: 'resources/read', text: `mime=${mime || '?'} ${res.text.length}B` });
            if (bridge.ready) sendMcpAppHtml(bridge);
        } catch (e) {
            bridge.failed = true;
            setMcpAppNotice(bridge, 'mcpAppLoadFailed', 'Failed to load the interactive app');
            console.warn('[MCP Apps] failed to load UI resource:', e);
            traceApp(bridge, { dir: 'host', kind: 'resource', method: 'resources/read', ok: false, text: String(e?.message || e) });
            auditAppFailure(bridge, `resources/read failed: ${String(e?.message || e)}`);
        }
    }

    /**
     * Single listener for every app view: frames are matched by identity, and
     * anything that does not belong to a live frame is ignored outright.
     */
    window.addEventListener('message', async (event) => {
        const bridge = findMcpAppBridge(event.source);
        if (!bridge) return;
        const data = event.data;

        if (data?.type === MCP_APP_READY_TYPE) {
            bridge.ready = true;
            clearTimeout(bridge.readyTimer);
            traceApp(bridge, { dir: 'view', kind: 'ready', text: `inlineScripts=${data.inlineScripts} sandboxed=${data.sandboxed} origin=${data.origin}` });
            // The shell also reports whether this frame can run the view's own
            // (inline) script at all. If it cannot, injecting would produce a
            // card that renders and then does nothing — so explain instead.
            if (data.inlineScripts === false) {
                bridge.failed = true;
                setMcpAppNotice(bridge, 'mcpAppInlineBlocked', 'This environment does not allow the view\'s script to run, so the interactive app cannot be shown.');
                console.error(`[MCP Apps] the frame cannot execute inline scripts (origin=${data.origin}, sandboxed=${data.sandboxed}), so the view would render but never respond. Check that content_security_policy.sandbox in manifest.json allows script-src 'unsafe-inline', and that this build registers ${MCP_APP_SANDBOX_PAGE} under "sandbox.pages".`);
                traceApp(bridge, { dir: 'host', kind: 'notice', method: 'inline-scripts', ok: false, text: 'the frame cannot execute inline scripts' });
                auditAppFailure(bridge, 'the frame cannot execute inline scripts');
                return;
            }
            sendMcpAppHtml(bridge);
            return;
        }
        if (data?.type === MCP_APP_ERROR_TYPE) {
            bridge.failed = true;
            setMcpAppNotice(bridge, 'mcpAppLoadFailed', 'Failed to load the interactive app');
            console.warn('[MCP Apps] shell reported an error:', data.reason);
            traceApp(bridge, { dir: 'view', kind: 'shell-error', ok: false, text: String(data.reason || '') });
            auditAppFailure(bridge, `shell error: ${String(data.reason || '')}`);
            return;
        }
        if (data?.type === MCP_APP_RENDERED_TYPE) {
            // Facts from inside the frame about what was actually written. A
            // remote bundle is blocked by the sandbox CSP and is by far the most
            // common reason a view renders and then never starts, so remember it
            // here and let the watchdog below name that cause instead of the
            // generic one.
            bridge.remoteScripts = Array.isArray(data.remoteScripts)
                ? data.remoteScripts.slice(0, 5).map(String)
                : [];
            if (bridge.remoteScripts.length) {
                console.warn(`[MCP Apps] the view loads scripts the sandbox cannot load: ${bridge.remoteScripts.join(', ')}`);
            }
            traceApp(bridge, { dir: 'view', kind: 'rendered', ok: !bridge.remoteScripts.length, text: bridge.remoteScripts.length ? `remote scripts: ${bridge.remoteScripts.join(', ')}` : '' });
            return;
        }
        if (data?.type === MCP_APP_VIEW_ERROR_TYPE) {
            // The view's own code threw. The frame has an opaque origin, so this
            // report is the only way the reason can ever leave it; keep the first
            // one (the load-time failure) and let the watchdog announce it.
            if (!bridge.viewError) {
                bridge.viewError = {
                    message: String(data.message || 'unknown error').slice(0, MCP_APP_TRACE_TEXT_MAX),
                    source: String(data.source || '').slice(0, 200),
                    line: Number(data.line) || 0
                };
            }
            console.error(`[MCP Apps] the view threw: ${bridge.viewError.message} (${bridge.viewError.source}:${bridge.viewError.line})`);
            traceApp(bridge, { dir: 'view', kind: 'view-error', method: 'error', ok: false, text: `${bridge.viewError.message} (${bridge.viewError.source}:${bridge.viewError.line})` });
            return;
        }
        if (data?.type === MCP_APP_CONSOLE_TYPE) {
            // Debug mode only (the shell patches the view's console on request).
            // It lands here so the frame's output shows up in the console the
            // user already has open, and in the card's timeline.
            const level = String(data.level || 'log');
            const text = String(data.text || '').slice(0, MCP_APP_TRACE_TEXT_MAX * 4);
            traceApp(bridge, { dir: 'view', kind: 'console', method: level, text, ok: level !== 'error' });
            const meta = `[MCP Apps · ${bridge.tool}]`;
            if (level === 'error') console.error(meta, text);
            else if (level === 'warn') console.warn(meta, text);
            else console.log(meta, text);
            return;
        }
        if (data?.type === MCP_APP_HTML_TYPE) {
            // The answer to requestViewHtml() — hand it to whoever is waiting and
            // keep the fact in the trace ("did the frame answer?" is part of the
            // diagnosis when a copy comes back empty).
            const html = String(data.html || '');
            if (typeof bridge.pendingHtml === 'function') bridge.pendingHtml(html);
            traceApp(bridge, { dir: 'view', kind: 'html', text: `${html.length}B` });
            return;
        }
        if (data?.type === MCP_APP_NETWORK_TYPE) {
            // Debug mode only (the shell wraps fetch/XMLHttpRequest on request).
            // Firefox's network panel cannot show a sandboxed frame's requests at
            // all, so the frame's traffic is only ever visible here — metadata
            // only: which request, which status, how long, never a body.
            const method = String(data.method || 'GET');
            const status = Number(data.status) || 0;
            const ok = data.ok !== false;
            const ms = Number(data.ms) || 0;
            const detail = `${method} ${String(data.url || '')} ${status || (ok ? '' : 'FAILED')} ${ms}ms${data.error ? ` (${data.error})` : ''}`.replace(/\s+/g, ' ').trim();
            traceApp(bridge, { dir: 'view', kind: 'network', method, ok, text: detail });
            const meta = `[MCP Apps · ${bridge.tool}]`;
            if (ok) console.log(meta, detail);
            else console.warn(meta, detail);
            return;
        }

        const parsed = parseAppMessage(data);
        if (!parsed.ok) {
            // Malformed frames are refused loudly-but-harmlessly: logged with a
            // reason and never half-handled (an app must not break the page).
            console.warn('[MCP Apps] ignored app message:', parsed.reason);
            traceApp(bridge, { dir: 'view', kind: 'refused', ok: false, text: `ignored app message: ${parsed.reason}` });
            return;
        }
        try {
            await handleMcpAppMessage(bridge, parsed.msg);
        } catch (e) {
            console.warn('[MCP Apps] failed to handle app message:', e);
            traceApp(bridge, { dir: 'view', kind: parsed.msg.method, method: parsed.msg.method, ok: false, text: String(e?.message || e) });
            if (parsed.msg.id !== null) {
                postToApp(bridge, {
                    jsonrpc: '2.0',
                    id: parsed.msg.id,
                    error: { code: -32603, message: String(e?.message || e) }
                });
            }
        }
    });

    /**
     * Dispatch one app request/notification. Unknown methods answer with a
     * JSON-RPC error (plus a console warning) instead of being dropped silently.
     * @param {Object} bridge - View state
     * @param {Object} msg - { id, method, params }
     * @returns {Promise<void>}
     */
    async function handleMcpAppMessage(bridge, msg) {
        const { id, method } = msg;
        const params = msg.params || {};

        if (method === MCP_APP_METHODS.INITIALIZE) {
            // The view is alive and talking: the "script never started" watchdog
            // has done its job.
            clearTimeout(bridge.initTimer);
            traceApp(bridge, { dir: 'view', kind: 'request', method, text: `protocolVersion=${params.protocolVersion || '?'}` });
            const result = buildInitResult({
                toolName: bridge.tool,
                toolInput: bridge.args,
                toolOutput: clampPayload(bridge.output),
                serverName: bridge.serverName,
                hostVersion: browser.runtime?.getManifest?.().version || '1.0',
                // Optional per the spec, but apps use it for theming and for
                // responsive layout, and every field in it is cheap to fill.
                hostContext: {
                    theme: (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light',
                    displayMode: 'inline',
                    availableDisplayModes: ['inline'],
                    platform: 'desktop',
                    locale: browser.i18n?.getUILanguage?.() || undefined,
                    userAgent: navigator.userAgent
                }
            });
            if (id !== null) postToApp(bridge, { jsonrpc: '2.0', id, result });
            traceApp(bridge, { dir: 'host', kind: 'response', method, text: `protocolVersion=${result.protocolVersion}` });
            return;
        }

        if (method === MCP_APP_METHODS.INITIALIZED) {
            if (bridge.initialized) return;
            bridge.initialized = true;
            traceApp(bridge, { dir: 'view', kind: 'notification', method });
            // Hand over the data the view exists for — twice, in fact: also in the
            // initialize result, so an app that never subscribes to notifications
            // still renders (see buildInitResult).
            // NOTE the payload shapes: the spec's notification params are closed
            // objects (`additionalProperties: false` for tool-input), so the app
            // must not receive extra keys such as `toolName`.
            postToApp(bridge, {
                jsonrpc: '2.0',
                method: MCP_APP_METHODS.TOOL_INPUT,
                params: { arguments: (bridge.args && typeof bridge.args === 'object') ? bridge.args : {} }
            });
            postToApp(bridge, {
                jsonrpc: '2.0',
                method: MCP_APP_METHODS.TOOL_RESULT,
                params: {
                    // A standard MCP tool result: `content` is the required field.
                    content: [{ type: 'text', text: clampPayload(bridge.output) }]
                }
            });
            return;
        }

        if (method === MCP_APP_METHODS.SIZE_CHANGED) {
            const height = Number(params.height);
            if (Number.isFinite(height) && height > 0) {
                bridge.frame.style.height = `${Math.max(MCP_APP_FRAME_MIN, Math.min(MCP_APP_FRAME_MAX, Math.round(height)))}px`;
            }
            traceApp(bridge, { dir: 'view', kind: 'notification', method, text: `height=${height}` });
            return;
        }

        if (method === MCP_APP_METHODS.OPEN_LINK) {
            const url = params.url || params.href;
            const allowed = isAllowedAppLink(url);
            // The SDK reads `isError` from the result, so a refusal must say so
            // (the extra `opened` flag is ours, and the result is passthrough).
            if (id !== null) postToApp(bridge, { jsonrpc: '2.0', id, result: allowed ? { opened: true } : { opened: false, isError: true } });
            if (allowed) {
                browser.tabs.create({ url });
            } else {
                setMcpAppNotice(bridge, 'mcpAppLinkBlocked', 'Blocked an unsafe link from the app');
                console.warn(`[MCP Apps] refused app link: ${String(url).slice(0, 120)}`);
            }
            traceApp(bridge, { dir: 'view', kind: 'request', method, ok: allowed, text: String(url || '') });
            return;
        }

        if (method === MCP_APP_METHODS.MESSAGE) {
            const text = String(params.content ?? params.text ?? '').trim();
            const delivered = Boolean(text && msgInput);
            if (id !== null) postToApp(bridge, { jsonrpc: '2.0', id, result: delivered ? { delivered: true } : { delivered: false, isError: true } });
            traceApp(bridge, { dir: 'view', kind: 'request', method, ok: delivered, text: text.slice(0, 120) });
            if (!text || !msgInput) return;
            // P0: prefill only. An app must not be able to spend a model call on
            // its own — the user reads the request and presses send.
            msgInput.value = text.slice(0, MCP_APP_MESSAGE_MAX_CHARS);
            msgInput.focus();
            setMcpAppNotice(bridge, 'mcpAppMessagePrefilled', 'The app prepared a request in the input box — review it and send.');
            return;
        }

        if (method === MCP_APP_METHODS.TOOLS_CALL) {
            await handleAppToolCall(bridge, msg);
            return;
        }

        console.warn(`[MCP Apps] unsupported method from app: ${method}`);
        traceApp(bridge, { dir: 'view', kind: 'request', method, ok: false, text: 'method not supported by this host' });
        if (id !== null) {
            postToApp(bridge, { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not supported: ${method}` } });
        }
    }

    /**
     * Run a tool the app asked for. It goes through exactly the same pipeline as
     * a model-issued call — Skill whitelist, side-effect confirmation card, audit
     * trail, live ✅/⚠️ chips — so an app can never quietly do more than the
     * model can. The one extra restriction: only the server that shipped this
     * view is reachable (see isAppToolAllowed).
     * @param {Object} bridge - View state
     * @param {Object} msg - { id, method, params }
     * @returns {Promise<void>}
     */
    async function handleAppToolCall(bridge, msg) {
        const rawName = String(msg.params.name || '');
        const args = (msg.params.arguments && typeof msg.params.arguments === 'object') ? msg.params.arguments : {};
        const fail = (message, code = -32602) => {
            if (msg.id !== null) postToApp(bridge, { jsonrpc: '2.0', id: msg.id, error: { code, message } });
        };

        if (bridge.busy) {
            fail('A tool call from this app is already running');
            return;
        }
        bridge.busy = true;

        const modelName = currentServiceConfig?.modelName || currentModel || null;
        const service = currentServiceConfig?.service || null;
        // Its own audit run with origin 'app', so the timeline keeps showing who
        // did what (model call vs. interactive app vs. user import).
        const run = startSkillRun({
            origin: 'app',
            skillId: bridge.skill?.id || null,
            skillName: bridge.skill?.name || null,
            model: modelName,
            service,
            sessionId: ccId || '0'
        });
        const ctx = buildToolContext({
            run,
            activeSkill: bridge.skill || null,
            model: modelName,
            service,
            options: {
                sessionId: ccId || '0',
                sessionKey: sessionKey(),
                pageUrl: turnPageUrl,
                pageTitle: turnPageTitle,
                onToolStep: (step) => showToolStep(step)
            }
        });
        // A refusal must be visible in the conversation as well as in the audit
        // trail: an app call that silently does nothing is indistinguishable from
        // a broken button.
        const deny = (message) => {
            fail(message);
            ctx.onStep({ tool: rawName || 'app-tool', ok: false, denied: true, error: message });
            traceApp(bridge, { dir: 'view', kind: 'request', method: 'tools/call', ok: false, text: `${rawName}: ${message}` });
        };
        traceApp(bridge, { dir: 'view', kind: 'request', method: 'tools/call', text: `${rawName} ${JSON.stringify(args).slice(0, 120)}` });

        try {
            // Apps name tools the way their server does ("add_point"); the
            // registry uses "mcp_<server>_<tool>" (see resolveAppToolName).
            const name = resolveAppToolName(rawName, bridge.serverName);
            if (!name) {
                deny(`Tool not available to this app: ${rawName}`);
                return;
            }
            const tool = getTool(name);
            if (!tool) {
                deny(`Unknown tool: ${rawName}`);
                return;
            }
            // Same pipeline as a model-issued call: skill whitelist, side-effect
            // confirmation card, audit trail and the live ✅/⚠️ chips.
            const output = await runTool(name, args, bridge.skill || null, ctx);
            if (msg.id !== null) {
                postToApp(bridge, {
                    jsonrpc: '2.0',
                    id: msg.id,
                    result: { content: [{ type: 'text', text: clampPayload(output) }] }
                });
            }
            traceApp(bridge, { dir: 'host', kind: 'response', method: 'tools/call', text: String(output).slice(0, 120) });
        } catch (e) {
            fail(String(e?.message || e));
            traceApp(bridge, { dir: 'host', kind: 'response', method: 'tools/call', ok: false, text: String(e?.message || e) });
        } finally {
            await finishSkillRun(run);
            bridge.busy = false;
        }
    }

    /**
     * Drop every app view when the conversation it belongs to is replaced: a
     * frame left behind would keep sending and receiving messages for a chat
     * that is no longer on screen.
     */
    function teardownMcpApps() {
        for (const bridge of mcpAppBridges) {
            clearTimeout(bridge.readyTimer);
            clearTimeout(bridge.initTimer);
            try {
                bridge.frame?.remove();
            } catch (e) {
                // Frame already gone (conversation was re-rendered) — nothing to do.
            }
        }
        mcpAppBridges.clear();
    }

    /**
     * Re-send the last user message (used by the ↺ button and by failed tool
     * steps). No-op while a turn is still running.
     */
    function retryLastUserMessage() {
        if (!stopFlag) return;
        const lastMsg = historyMessages[historyMessages.length - 1];
        if (!lastMsg || lastMsg.role !== 'user') return;
        const el = Array.from(messagesContainer.querySelectorAll('.user-message'))
            .find(node => parseInt(node.dataset.timestamp, 10) === lastMsg.rtime);
        msgInput.value = lastMsg.content;
        historyMessages = historyMessages.filter(msg => msg.rtime !== lastMsg.rtime);
        if (el) el.remove();
        updateLearnControls();
        sendMessage();
    }

    /**
     * Run one reflection turn over the current conversation: the model reviews the
     * recent messages and proposes learned notes for this scenario (see
     * js/scenario-learn.mjs).
     *
     * The turn is rendered like a normal answer so the user can read the proposal,
     * but it is deliberately kept OUT of the conversation and out of storage: it
     * must not become context for later turns, and only clicking Import on a
     * resulting card ever writes a note. Nothing here happens on its own — the
     * button and `/evolve` are the only entry points.
     */
    async function runReflection() {
        // Defence in depth: the button and `/evolve` already checked, but the
        // reflection must never start on a stale decision (e.g. history cleared
        // between the check and the call).
        if (!hasScenario()) return;
        const state = reflectReadiness(historyMessages, { busy: !stopFlag });
        if (!state.ready) {
            if (!state.busy) appendArtifactNote(reflectNeedMoreText(state), false);
            return;
        }

        const excerpt = buildReflectExcerpt(historyMessages);
        if (!excerpt) {
            appendArtifactNote(reflectNeedMoreText(state), false);
            return;
        }

        const rtime = Date.now();
        const block = appendMessage('', browser.i18n.getMessage('reflectTitle') || 'Reflection', rtime, false);
        const textDiv = block.querySelector('.message-text');
        replaceElementContent(textDiv, "<img src='/images/thinking.webp' style='width:52px;height:52px;' />");

        // A throwaway history array: chat() appends its answer to the array it is
        // given, so passing a fresh one leaves the real conversation untouched.
        const reflectMessages = [{
            role: 'user',
            content: `Reflect on this conversation excerpt and propose what to remember.\n\n${excerpt}`
        }];

        reflectInProgress = true;
        turnStartedAt = Date.now();
        currentAssistantBlock = block;
        try {
            const answer = await chat(reflectMessages, {
                msgDiv: textDiv,
                messages: messagesContainer,
                model: currentModel,
                temperature: apiSettings.temperature,
                top_p: apiSettings.top_p,
                think: apiSettings.think,
                // A fixed pseudo-Skill with no tools: deterministic prompt
                // injection, no Auto-skill index, no use_skill, no tool calls.
                activeSkill: REFLECT_SKILL,
                skills: [],
                sessionId: ccId || '0',
                // The proposed notes' cards belong to the chat being reflected on.
                sessionKey: sessionKey(),
                pageUrl: turnPageUrl,
                pageTitle: turnPageTitle,
                start: () => {
                    stopFlag = false;
                    setComponentState(true);
                },
                // Nothing is persisted: a reflection is a proposal, not a turn.
                finish: () => {},
                stop: () => stopFlag,
                stopScroll: () => stopScrollFlag
            });

            // Reuse the existing card pipeline: the numbered candidate list becomes
            // a clickable list, and the notes the user picks come back as ```json
            // blocks that render as Import cards.
            await offerCardsFromText(answer);
            recordPageEvent({
                action: 'reflect',
                ok: true,
                count: collectArtifactDraftsDetailed(answer || '').drafts.length,
                sessionId: ccId || '0'
            }).catch((e) => console.warn('audit write failed:', e));
        } catch (e) {
            if (e.name !== 'AbortError') {
                console.error('Reflection failed:', e);
                appendArtifactNote(browser.i18n.getMessage('reflectFailed')
                    || 'Reflection failed. Try again or switch model.', false);
            }
        } finally {
            reflectInProgress = false;
            currentAssistantBlock = null;
            setComponentState(false);
        }
    }

    /**
     * Whether the page is open on a real chat scenario. "Chat only" (id 0), a
     * hand-typed id, or a scenario that has since been deleted are all "no
     * scenario": learned notes belong to a scenario, so the learning controls
     * must not appear there.
     * @returns {boolean}
     */
    function hasScenario() {
        if (!ccId || String(ccId) === '0') return false;
        return currentConfigurations.some(c => String(c.id) === String(ccId));
    }

    /**
     * Why a reflection is not possible yet, in the user's language.
     * @param {Object} state - Result of reflectReadiness()
     * @returns {string} Message for the chat
     */
    function reflectNeedMoreText(state) {
        const tpl = browser.i18n.getMessage('reflectNeedMore')
            || 'Need a bit more conversation first (at least {count} messages, including one answer).';
        return tpl.replace('{count}', String(state?.need?.messages ?? REFLECT_MIN_MESSAGES));
    }

    /**
     * Decide what the two learning controls show. Single source of truth for their
     * visibility and for the Reflect button's greyed-out state:
     *  - no scenario  -> both buttons are removed from the toolbar entirely;
     *  - scenario but too little conversation (or a turn in flight) -> Reflect is
     *    greyed out and a click explains why (see the click handler).
     * Called on every path that changes `historyMessages` (see the call sites).
     */
    function updateLearnControls() {
        const modelType = effectiveServiceConfig()?.modelType || 'text';
        // Reflection works on text answers; an image/video model has no text
        // history to learn from, so the whole cluster is unavailable there.
        const scenario = hasScenario() && (modelType === 'text' || modelType === 'decision');
        // The cluster carries its own divider, so hiding it hides the divider too.
        if (scenarioCluster) scenarioCluster.style.display = scenario ? '' : 'none';
        for (const el of [bReflect, bLessons]) {
            if (el) el.style.display = scenario ? '' : 'none';
        }
        if (!scenario) {
            // Nothing may stay open for a scenario the user has left.
            if (lessonPanelOpen) {
                lessonPanelOpen = false;
                renderLessonPanel();
            }
            return;
        }

        if (bReflect) {
            const state = reflectReadiness(historyMessages, { busy: !stopFlag });
            bReflect.classList.toggle('reflect-disabled', !state.ready);
            bReflect.setAttribute('aria-disabled', state.ready ? 'false' : 'true');
            bReflect.title = state.ready
                ? (browser.i18n.getMessage('reflectButton') || 'Reflect on this chat')
                : state.busy
                    ? (browser.i18n.getMessage('reflectBusy') || 'A turn is running - reflect once it finishes.')
                    : reflectNeedMoreText(state);
        }
        if (bLessons) {
            const count = learnState.lessons.length;
            bLessons.title = `${browser.i18n.getMessage('lessonPanelTitle') || 'Learned notes'} (${count})`;
        }
    }

    /**
     * Open or close the learned-notes panel of the current scenario.
     */
    function toggleLessonPanel() {
        lessonPanelOpen = !lessonPanelOpen;
        renderLessonPanel();
    }

    /**
     * Render the learned-notes panel: the injection switch, the notes themselves
     * (each deletable) and a clear-all button. The panel is informational — every
     * note in it got there through an explicit Import click.
     */
    function renderLessonPanel() {
        const panel = document.getElementById('lessonPanel');
        const button = document.getElementById('b_lessons');
        if (!panel) return;

        // Without a scenario there is no learning feature at all: keep the panel
        // (and its toggle button) out of the way.
        if (!hasScenario()) {
            lessonPanelOpen = false;
            panel.style.display = 'none';
            return;
        }

        const count = learnState.lessons.length;
        if (button) {
            button.title = `${browser.i18n.getMessage('lessonPanelTitle') || 'Learned notes'} (${count})`;
            button.classList.toggle('lesson-button-active', count > 0);
        }

        if (!lessonPanelOpen) {
            panel.style.display = 'none';
            return;
        }
        panel.style.display = '';
        panel.innerHTML = '';

        const header = document.createElement('div');
        header.className = 'lesson-panel-header';

        const title = document.createElement('span');
        title.className = 'lesson-panel-title';
        title.textContent = `${browser.i18n.getMessage('lessonPanelTitle') || 'Learned notes'} (${count})`;
        header.appendChild(title);

        const actions = document.createElement('div');
        actions.className = 'lesson-panel-actions';

        const switchLabel = document.createElement('label');
        switchLabel.className = 'lesson-switch';
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.className = 'form-check-input';
        box.checked = learnState.enabled;
        box.addEventListener('change', async () => {
            await setLearnEnabled(ccId || '0', box.checked);
        });
        const switchText = document.createElement('span');
        switchText.textContent = browser.i18n.getMessage(learnState.enabled ? 'lessonsInjectOn' : 'lessonsInjectOff')
            || (learnState.enabled ? 'Learned notes are used in this scenario.' : 'Learned notes are stored but not used.');
        switchLabel.appendChild(box);
        switchLabel.appendChild(switchText);
        actions.appendChild(switchLabel);

        if (count) {
            const clearBtn = document.createElement('button');
            clearBtn.type = 'button';
            clearBtn.className = 'btn btn-sm btn-outline-secondary lesson-clear-btn';
            clearBtn.textContent = browser.i18n.getMessage('lessonsClear') || 'Clear all';
            clearBtn.addEventListener('click', async () => {
                const ask = browser.i18n.getMessage('lessonsClearConfirm')
                    || 'Delete all learned notes of this scenario?';
                if (!(await confirmDialog(ask))) return;
                const removed = await clearLessons(ccId || '0');
                if (removed) {
                    appendArtifactNote(browser.i18n.getMessage('lessonsCleared') || 'All learned notes deleted.', true);
                }
            });
            actions.appendChild(clearBtn);
        }
        header.appendChild(actions);
        panel.appendChild(header);

        if (!count) {
            const empty = document.createElement('div');
            empty.className = 'lesson-empty';
            empty.textContent = browser.i18n.getMessage('lessonsEmpty') || 'Nothing learned in this scenario yet.';
            panel.appendChild(empty);
        } else {
            learnState.lessons.forEach((lesson) => {
                const item = document.createElement('div');
                item.className = 'lesson-item';

                const text = document.createElement('span');
                text.className = 'lesson-text';
                text.textContent = lesson.text || '';
                item.appendChild(text);

                const del = document.createElement('a');
                del.href = '#';
                del.className = 'lesson-delete';
                del.title = browser.i18n.getMessage('delete') || 'Delete';
                del.textContent = '×';
                del.addEventListener('click', async (e) => {
                    e.preventDefault();
                    const ok = await removeLesson(ccId || '0', lesson.id);
                    if (ok) {
                        appendArtifactNote((browser.i18n.getMessage('lessonRemoved') || 'Note deleted: {name}')
                            .replace('{name}', lesson.name || ''), true);
                    }
                });
                item.appendChild(del);
                panel.appendChild(item);
            });
        }

        const hint = document.createElement('div');
        hint.className = 'lesson-hint';
        hint.textContent = browser.i18n.getMessage('lessonsHint')
            || 'Learned notes are reference only - they never override your instructions.';
        panel.appendChild(hint);
    }

    /**
     * Reload the learned-note state into memory and re-render the panel.
     */
    async function refreshLearnState() {
        learnState = await loadScenarioLearn(ccId || '0');
        renderLessonPanel();
        updateLearnControls();
    }

    /**
     * React to learned notes changing while this page stays open (this page, or a
     * chat page in another window on the same scenario).
     * @param {Object} changes - Storage change payload
     * @param {string} area - Storage area name
     */
    function handleLearnStorageChange(changes, area) {
        if (area !== 'local' || !changes[DB_KEY.scenarioLearn]) return;
        refreshLearnState();
    }

    /**
     * Render every pending card (option list + artifact confirmations).
     */
    function renderPendingCards() {
        renderPendingChoice();
        renderPendingArtifacts();
        renderPendingToolConfirm();
    }

    /**
     * After an assistant turn, turn what the model wrote into clickable cards, so
     * the flow works even with models that never call ask_user_choice /
     * propose_artifact:
     *  - a numbered candidate list becomes a clickable option list;
     *  - fenced ```json draft block(s) become confirmation cards with Import.
     * Anything the tools already rendered for this same turn is left untouched.
     * @param {string} text - The assistant's final answer
     */
    async function offerCardsFromText(text) {
        if (!text) return;
        // A "builder"-like turn: the page-builder / conversation-builder itself,
        // or any Skill that owns the propose_artifact tool. A reflection turn
        // counts too: its numbered candidate list is meant to become clickable
        // options. ONLY these turns asked the model to draft candidates/artifacts.
        const isBuilder = reflectInProgress ||
            activeSkill?.id === 'page-builder' ||
            (Array.isArray(activeSkill?.tools) && activeSkill.tools.some(t => (t?.name || t) === 'propose_artifact'));

        // Ordinary chats must stay card-free. Two independent false positives
        // used to fire here with no builder running:
        //  - a normal answer often contains "select"/"choose"/"请选择" plus a
        //    numbered list (steps, options, a how-to) → it became a clickable
        //    "Pick what to distill" list;
        //  - a normal answer may carry a fenced or bare JSON block for a dozen
        //    unrelated reasons (an example payload, a config snippet, braces in
        //    pseudo-code) → an unparsable one became a red
        //    "Could not be imported (unnamed): invalid JSON" card.
        // Confirming either did nothing, because no builder was there to draft
        // anything. Nothing in such an answer is actually a draft, so nothing is
        // dropped by returning: the ask_user_choice / propose_artifact tools
        // write their cards through storage (renderPendingChoice /
        // renderPendingArtifacts) and do not depend on this text parsing.
        if (!isBuilder) return;

        // Option list (skip when the ask_user_choice tool did it in this turn).
        const choiceStored = await loadPendingChoice();
        const choice = belongsToThisSession(choiceStored) ? choiceStored : null;
        if (!(choice && choice.id >= turnStartedAt)) {
            const options = parseChoiceOptions(text);
            if (options.length) {
                // Keep the options of an identical card instead of re-creating it.
                const same = choice && choice.options.length === options.length &&
                    choice.options.every((o, i) => o.title === options[i].title);
                if (!same) await setPendingChoice(options, '', sessionKey());
            }
        }

        // Artifact drafts (skip when the propose_artifact tool did it this turn).
        // Inside a builder turn a draft must never be dropped silently — that is
        // why rejected blocks are surfaced instead of ignored. (Outside such a
        // turn this whole function returned early: there is no draft to drop.)
        const pendingStored = await loadPendingArtifact();
        // A card left over from another conversation must not count as "already
        // shown": this turn's identical draft still has to be written for THIS chat.
        let pending = belongsToThisSession(pendingStored) ? pendingStored : null;
        // A proposal made only of rejected blocks is a notice about an *older*
        // answer, not something to import. Once a new answer arrives it is stale
        // (and would otherwise sit there forever, since it has no buttons).
        if (pending && pending.id < turnStartedAt && !(pending.drafts || []).length) {
            await clearPendingArtifact(sessionKey());
            pending = null;
        }
        if (!(pending && pending.id >= turnStartedAt)) {
            const { drafts, rejected } = collectArtifactDraftsDetailed(text);
            if (drafts.length || rejected.length) {
                const same = pending &&
                    (pending.drafts || []).length === drafts.length &&
                    (pending.drafts || []).every((d, i) => d.name === drafts[i].name && d.target === drafts[i].target) &&
                    (pending.rejected || []).length === rejected.length;
                if (!same) {
                    await setPendingArtifact(drafts, rejected, sessionKey());
                    // A turn whose answer was parsed into cards called no tool at
                    // all (the model just wrote JSON). Record the event, so the
                    // audit trail still shows how the cards came to be.
                    recordPageEvent({
                        action: 'parse_drafts',
                        count: drafts.length,
                        ok: true,
                        sessionId: ccId || '0',
                        detail: rejected.length ? `${rejected.length} rejected` : ''
                    }).catch((e) => console.warn('audit write failed:', e));
                }
            }
        }
    }

    /**
     * The model returned nothing usable (blank text, or a tool call the backend
     * never delivered). Say so in the bubble instead of leaving it empty, and
     * name the tools involved so the user knows what to fix.
     * @param {Object} info - { hadToolCalls, reason, tools, failures, maxIterations }
     */
    function showEmptyResponseNotice(info = {}) {
        if (currentAssistantBlock) {
            const textDiv = currentAssistantBlock.querySelector('.message-text');
            if (textDiv) {
                textDiv.classList.remove('markdown-body');
                textDiv.textContent = browser.i18n.getMessage('emptyResponseNotice')
                    || 'The model returned no text.';
            }
        }

        const tools = (Array.isArray(info.tools) ? info.tools : [])
            .map(t => String(t || '').trim())
            // `use_skill` is the internal Auto-mode adoption call, not a tool the
            // user can act on; naming it would only add noise here.
            .filter(t => t && t !== 'use_skill');
        const toolList = tools.length
            ? tools.slice(0, 5).join(', ') + (tools.length > 5 ? ` +${tools.length - 5}` : '')
            : '';
        const vars = {
            tools: toolList || '?',
            count: String(info.maxIterations || '')
        };
        const key = info.reason === 'tool-limit' ? 'emptyResponseToolLoop'
            : info.reason === 'tool-failed' ? 'emptyResponseToolFailed'
            : info.reason === 'after-tools' ? 'emptyResponseAfterTools'
            : info.hadToolCalls ? 'emptyResponseToolHint' : 'emptyResponseHint';
        const fallback = {
            emptyResponseToolLoop: `The model kept calling tools (${vars.count} rounds max) without producing a final answer. Last tools: ${vars.tools}. Try again, reduce the enabled tools, or switch to another model.`,
            emptyResponseToolFailed: `Tool calls failed (${vars.tools}) and the model then returned no answer. Check the tool configuration, or retry with another model.`,
            emptyResponseAfterTools: `The tools ran (${vars.tools}) but the model returned no final answer. Try again, or switch to another model.`,
            emptyResponseToolHint: `It answered with a tool call (${vars.tools}) that could not be carried out. Try again, or switch to another model.`,
            emptyResponseHint: 'This endpoint sent an empty answer. Try again, or switch to another model.'
        }[key];
        let hint = browser.i18n.getMessage(key) || fallback;
        hint = hint.replace(/\{tools\}/g, vars.tools).replace(/\{count\}/g, vars.count);
        appendArtifactNote(hint, false);

        // The failing calls themselves (name + reason) — the part that makes the
        // notice actionable. Kept on one line; the console has the full trace.
        const failures = (Array.isArray(info.failures) ? info.failures : [])
            .filter(f => f && f.name);
        if (failures.length) {
            const detail = failures
                .map(f => `${f.name}: ${String(f.error || '').trim()}`)
                .join(' · ')
                .slice(0, 600);
            if (detail) appendArtifactNote(detail, false);
        }
    }

    messagesContainer.addEventListener('click', (e) => {
        if (e.target && e.target.classList.contains('go-to-config')) {
            e.preventDefault();
            // In the hub the settings view lives in this same document: open it
            // in place so the shell (and any running answer) stays alive. The
            // standalone chat page and Android have no hub and keep the old
            // behaviour.
            if (typeof window.hubOpenSettings === 'function') {
                window.hubOpenSettings('aiserver-tab');
                return;
            }
            browser.runtime.openOptionsPage();
        }
    });

    messagesContainer.addEventListener('scroll', function() {
        const { scrollTop, scrollHeight, clientHeight } = messagesContainer;
        const currentScrollTop = scrollTop;

        if (currentScrollTop < lastScrollTop && (scrollHeight - clientHeight - scrollTop > 20)) {
            stopScrollFlag = true;
        }
        lastScrollTop = currentScrollTop <= 0 ? 0 : currentScrollTop;

        const isAtBottom = Math.abs(scrollTop + clientHeight - scrollHeight) < 5;
        if (isAtBottom) {
            stopScrollFlag = false;
        }
    });

    // Skill picker keyboard navigation + send
    msgInput.addEventListener('input', handleSkillInput);

    msgInput.addEventListener('keydown', (e) => {
        if (mentionPickerOpen) {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setMentionHighlight(mentionHighlight + 1);
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                setMentionHighlight(mentionHighlight - 1);
                return;
            }
            if (e.key === 'Enter' || e.key === 'Tab') {
                e.preventDefault();
                commitHighlightedMention();
                return;
            }
            if (e.key === 'Escape') {
                e.preventDefault();
                closeMentionPicker();
                return;
            }
        }

        // Treat `@[name] ` (and bare `@name `) as one unit when backspacing at
        // its end, so a mention is removed in a single keystroke.
        if (!mentionPickerOpen && e.key === 'Backspace' && msgInput.selectionStart === msgInput.selectionEnd) {
            const value = msgInput.value;
            const pos = msgInput.selectionStart;
            const match = /(?:^|\s)@\[[^\]]+\]\s?$|(?:^|\s)@[^\s@]+\s?$/.exec(value.slice(0, pos));
            if (match) {
                e.preventDefault();
                const next = value.slice(0, pos - match[0].length) + value.slice(pos);
                msgInput.value = next;
                const caret = pos - match[0].length;
                msgInput.setSelectionRange(caret, caret);
                return;
            }
        }

        if (skillPickerOpen) {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSkillHighlight(skillHighlight + 1);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSkillHighlight(skillHighlight - 1);
            } else if (e.key === 'Enter') {
                // An exact "/skillname [args]" command adopts the Skill and sends
                // the trailing text; otherwise Enter commits the highlighted pick.
                if (parseSkillCommand(msgInput.value)) {
                    e.preventDefault();
                    sendMessage();
                } else {
                    e.preventDefault();
                    commitHighlightedSkill();
                }
            } else if (e.key === 'Tab') {
                e.preventDefault();
                commitHighlightedSkill();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                closeSkillPicker();
            }
            return;
        }

        if (e.key === 'Enter' && (e.ctrlKey || e.shiftKey)) {
            // Allow line break
        } else if (e.key === 'Enter') {
            e.preventDefault();
            sendMessage();
        }
    });

    // Skill bar: clear active skill / open picker
    if (skillBar) {
        const clearSkillBtn = skillBar.querySelector("#clearSkill");
        if (clearSkillBtn) clearSkillBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            clearActiveSkill();
        });
        // Clicking the bar toggles the picker; clicking again (or losing focus
        // to somewhere else) closes it.
        skillBar.addEventListener('click', (e) => {
            if (e.target.closest('#clearSkill')) return;
            if (skillPickerOpen) {
                closeSkillPicker();
            } else {
                openSkillPicker('');
            }
        });
    }

    // Close the pickers when the user clicks / presses anywhere outside of
    // them (the skill bar itself toggles, so it is excluded here).
    document.addEventListener('mousedown', (e) => {
        if (mentionPickerOpen) {
            if (!mentionPicker.contains(e.target) && !msgInput.contains(e.target)) {
                closeMentionPicker();
            }
        }
        if (!skillPickerOpen) return;
        if (skillPicker.contains(e.target) || skillBar.contains(e.target)) return;
        closeSkillPicker();
    });

    sendButton.addEventListener('click', (e) => {
        e.preventDefault();
        sendMessage();
    });

    cancelButton.addEventListener('click', async (e) => {
        e.preventDefault();
        stopFlag = true;
        if (imageAbortController) {
            imageAbortController.abort();
        } else if (responseId) {
            abortSession(responseId);
        }
        setComponentState(false);
    });

    bImage.addEventListener('click', (e) => {
        e.preventDefault();
        if (!supportsAttachments()) {
            balert(browser.i18n.getMessage('multimodalUnsupported'));
            return;
        }
        bImageUpload.click();
    });

    bImageUpload.addEventListener('change', (event) => {
        const file = event.target.files[0];
        if (!file) return;

        if (!supportsAttachments()) {
            event.target.value = '';
            balert(browser.i18n.getMessage('multimodalUnsupported'));
            return;
        }

        if (file.size > 1024 * 1024 * 5) {
            alert(browser.i18n.getMessage("fileTooLarge"));
            return;
        }

        const supportedTypes = ['application/pdf', 'video/', 'audio/', 'image/'];
        if (!supportedTypes.some(type => file.type.startsWith(type) || file.type === type)) {
            alert("Unsupported file format");
            return;
        }
        if (effectiveServiceConfig()?.modelType === 'image' && !file.type.startsWith('image/')) {
            event.target.value = '';
            balert(browser.i18n.getMessage('imageReferenceUnsupported')
                || 'Image models only accept image attachments.');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const fileInfo = {
                name: file.name,
                type: file.type,
                size: file.size,
                send: true
            };
            const messageContent = e.target.result;
            const rtime = Date.now();
            appendMessage(messageContent, 'self', rtime, true, fileInfo);
            historyMessages.push({ role: "user", content: messageContent, rtime, fileInfo });
            saveCurrentSession();
            updateLearnControls();
        };
        reader.readAsDataURL(file);
    });

    if (bFish) {
        bFish.addEventListener('click', (e) => {
            e.preventDefault();
            bFish.classList.toggle('active-fish');
            saveFishIconState(bFish.classList.contains('active-fish'));
        });
    }

    chatCategory?.addEventListener("change", (e) => {
        e.preventDefault();
        location.href = chatPageUrl(`?id=${e.target.value}`);
    });

    document.getElementById("b_clear").addEventListener('click', async (e) => {
        if (!stopFlag) return;
        e.preventDefault();

        const confirmed = await confirmDialog(browser.i18n.getMessage('confirmDeleteChat'));
        if (!confirmed) return;

        const currentScenario = ccId || "0";
        const storageKey = `chatHistory_${currentScenario}`;

        browser.storage.local.get(storageKey, async (data) => {
            let scenarioData = data[storageKey] || {
                currentId: 0,
                history: [{ id: 0, name: formatDateTime(Date.now()), records: [] }]
            };

            const sessionIndexToDelete = scenarioData.history.findIndex(
                session => session.id === scenarioData.currentId
            );
            if (sessionIndexToDelete !== -1) {
                scenarioData.history.splice(sessionIndexToDelete, 1);
                // The conversation is gone: drop the Skill choice remembered for
                // it instead of leaving an orphan pointing at a dead session.
                removeSkillSelection(`${ccId || '0'}:${scenarioData.currentId}`).catch(() => {});
            }

            if (scenarioData.history.length === 0) {
                scenarioData.currentId = 0;
                scenarioData.history.push({
                    id: 0,
                    name: formatDateTime(Date.now()),
                    records: []
                });
            } else {
                scenarioData.currentId = scenarioData.history[scenarioData.history.length - 1].id;
            }

            await browser.storage.local.set({ [storageKey]: scenarioData });
            messagesContainer.innerText = "";
            historyMessages = [];
            currentCompressions = [];
            updateCompressBadge();
            // The conversation this list belonged to is gone: drop it instead of
            // leaving an orphaned card stamped with a deleted session.
            await clearPendingChoice(sessionKey());
            // Same for a draft proposal: it lives in one global storage key, so an
            // orphan would come back in a later conversation that reuses this id.
            await clearPendingArtifact(sessionKey());
            loadChatHistory(currentScenario, scenarioData.currentId);
            updateChatRecordsList(scenarioData.history, scenarioData.currentId);
            updateLearnControls();
        });
    });

    document.getElementById("b_new").addEventListener('click', async (e) => {
        if (!stopFlag) return;
        e.preventDefault();
        if (historyMessages.length === 0) return;

        const currentScenario = ccId || "0";
        const storageKey = `chatHistory_${currentScenario}`;

        browser.storage.local.get(storageKey, async (data) => {
            let scenarioData = data[storageKey] || {
                currentId: 0,
                history: [{ id: 0, name: formatDateTime(Date.now()), records: [] }]
            };

            const currentIndex = scenarioData.history.findIndex(
                session => session.id === scenarioData.currentId
            );
            if (currentIndex !== -1) {
                scenarioData.history[currentIndex].records = [...historyMessages];
            } else {
                scenarioData.history.push({
                    id: scenarioData.currentId,
                    name: "Session " + scenarioData.currentId,
                    records: [...historyMessages]
                });
            }

            // Never reuse the id of a deleted conversation: pending cards and the
            // remembered Skill are keyed by "<scenarioId>:<sessionId>", so a reused
            // id would resurrect data that belongs to the conversation that is gone.
            // `lastSessionId` keeps a monotonic high-water mark for that reason
            // (old data without it falls back to the ids actually in the list).
            const newSessionId = Math.max(
                0,
                ...scenarioData.history.map(s => Number(s.id) || 0),
                Number(scenarioData.lastSessionId) || 0
            ) + 1;
            scenarioData.lastSessionId = newSessionId;
            const newSession = {
                id: newSessionId,
                name: formatDateTime(Date.now()),
                records: []
            };

            scenarioData.history.push(newSession);
            scenarioData.currentId = newSessionId;
            await browser.storage.local.set({ [storageKey]: scenarioData });

            messagesContainer.innerText = "";
            historyMessages = [];
            currentCompressions = [];
            updateCompressBadge();
            clearSearchHighlights();
            updateChatRecordsList(scenarioData.history, scenarioData.currentId);
            checkAndShowSampleMessage(currentScenario, scenarioData.currentId);
            currentSessionId = newSessionId;
            // A brand-new conversation has no remembered choice (AGENTS §7.6):
            // do not carry the previous conversation's Skill over to it.
            applyStoredSkillSelection({ skillsReady: skills.length > 0, force: true });
            renderPendingCards();
            updateLearnControls();
            // The conversation on screen was replaced: refresh the search bar so
            // it does not keep reporting the hits of the session that was left.
            applySearchAfterRender();

             updateCollapseExpandButtonsState();
        });       
    });

    /**
     * Inlines the stylesheets the exported document relies on, so a single
     * exported file keeps its formatting when opened offline. KaTeX's web fonts
     * cannot be embedded here: formulas still render, only the font falls back.
     * @returns {Promise<string>} Concatenated CSS
     */
    async function loadExportStylesheets() {
        const files = ['/css/github-markdown-light.css', '/css/katex.css'];
        const parts = await Promise.all(files.map(async (path) => {
            try {
                const res = await fetch(browser.runtime.getURL(path));
                return res.ok ? await res.text() : '';
            } catch (e) {
                console.warn('Failed to inline stylesheet for export:', path, e);
                return '';
            }
        }));
        return parts.filter(Boolean).join('\n');
    }

    /**
     * Name of the session currently open, read from storage (the records list
     * in the DOM only knows the visible buttons).
     * @param {string} scenarioId - Scenario id
     * @returns {Promise<string>} Session name, '' when unknown
     */
    function getCurrentSessionName(scenarioId) {
        const storageKey = `chatHistory_${scenarioId}`;
        return new Promise((resolve) => {
            browser.storage.local.get(storageKey, (data) => {
                const scenarioData = data?.[storageKey];
                const session = scenarioData?.history?.find(s => s.id === scenarioData.currentId);
                resolve(session?.name || '');
            });
        });
    }

    /**
     * Records of the conversation on screen that carry something to export.
     * @returns {Array<Object>} Exportable records
     */
    function exportableRecords() {
        return (historyMessages || []).filter(r => String(r?.content || '').trim() || r?.fileInfo);
    }

    /**
     * Export the current session as one self-contained document: markdown
     * rendered, styles inlined, attachments embedded as data URLs. HTML is
     * downloaded, PDF goes through the browser's own print dialog.
     * @param {'html'|'pdf'} [format='html'] - Export target
     */
    async function exportCurrentSession(format = 'html') {
        const records = exportableRecords();
        if (!records.length) {
            balert(browser.i18n.getMessage('exportChatEmpty') || 'Nothing to export.');
            return;
        }

        const scenarioId = ccId || '0';
        const scenarioName = currentScenarioName();
        const sessionName = await getCurrentSessionName(scenarioId);
        const labels = tokenUsageLabels();
        const title = [scenarioName, sessionName].filter(Boolean).join(' · ') || document.title;

        const html = buildChatHtml({
            title,
            lang: browser.i18n.getUILanguage(),
            meta: [
                `${labels.messages || 'Messages'}: ${records.length}`,
                currentModel ? `${labels.modelLabel || 'Model'}: ${currentModel}` : ''
            ],
            records,
            css: await loadExportStylesheets(),
            renderMarkdown: (md) => marked.parse(md),
            labels,
            options: { includeThinking: true, includeImages: true }
        });

        if (format === 'pdf') {
            // Same hand-off as the per-answer export: the document is printed
            // from its own tab, where "Save as PDF" is one of the targets.
            await openPrintView(html, title);
        } else {
            exportFile(
                html,
                'html',
                buildExportFileName({ scenario: scenarioName, session: sessionName }),
                'text/html;charset=utf-8'
            );
        }
    }

    // The toolbar button offers the same two targets as the per-answer export.
    const bExport = document.getElementById("b_export");
    bExport?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!exportableRecords().length) {
            balert(browser.i18n.getMessage('exportChatEmpty') || 'Nothing to export.');
            return;
        }
        showExportMenu(bExport, (format) => exportCurrentSession(format));
    });

    /* ── Export menu (HTML / PDF) ─────────────────────────────────────────────
       Two buttons share this menu: the toolbar's "export this chat" and the
       download icon of every answer. Both offer a standalone HTML file and a
       PDF produced by the browser's own print dialog (`viewer/print.html`, see
       openPrintView in js/util.js). The per-answer export drops every wrapper
       (see `minimal`); the session export keeps its header, model and token
       lines. */

    let exportMenu = null;        // the open menu, if any
    let exportMenuAnchor = null;  // the button it belongs to (for toggling)

    /** Closes the export menu. */
    function closeExportMenu() {
        if (!exportMenu) return;
        exportMenu.remove();
        exportMenu = null;
        exportMenuAnchor = null;
        document.removeEventListener('click', handleExportMenuOutsideClick);
        document.removeEventListener('keydown', handleExportMenuKeydown, true);
    }

    /**
     * A click anywhere outside the menu closes it.
     *
     * The click that just opened the menu is still propagating when this
     * listener is registered, and a listener added to an ancestor during
     * dispatch *is* called once the event gets there — without the anchor check
     * the menu would close within the very same click and nothing would appear
     * to happen. The button's own handler owns the open/close toggle.
     */
    function handleExportMenuOutsideClick(e) {
        if (!exportMenu) return;
        if (exportMenu.contains(e.target)) return;
        if (exportMenuAnchor?.contains(e.target)) return;
        closeExportMenu();
    }

    /** Escape closes the menu. */
    function handleExportMenuKeydown(e) {
        if (e.key === 'Escape') closeExportMenu();
    }

    /**
     * Shows the HTML / PDF menu right under the button that opened it.
     * @param {HTMLElement} anchorEl - The button the menu belongs to
     * @param {Function} onPick - async (format: 'html'|'pdf') => void
     */
    function showExportMenu(anchorEl, onPick) {
        // Clicking the button that opened the menu closes it again.
        if (exportMenu && exportMenuAnchor === anchorEl) {
            closeExportMenu();
            return;
        }
        closeExportMenu();

        const menu = document.createElement('div');
        menu.className = 'export-menu';
        menu.setAttribute('role', 'menu');
        menu.innerHTML = `
            <button type="button" class="export-menu-item" role="menuitem" data-format="html">${escapeHtml(browser.i18n.getMessage('exportReplyHtml') || 'HTML')}</button>
            <button type="button" class="export-menu-item" role="menuitem" data-format="pdf">${escapeHtml(browser.i18n.getMessage('exportReplyPdf') || 'PDF')}</button>
        `;
        document.body.appendChild(menu);
        exportMenu = menu;
        exportMenuAnchor = anchorEl;

        // Fixed positioning: the message list scrolls underneath, the menu must
        // not travel with it. Flip above the button when there is no room below.
        const rect = anchorEl.getBoundingClientRect();
        const width = menu.offsetWidth;
        const height = menu.offsetHeight;
        let left = Math.min(rect.left, window.innerWidth - width - 8);
        let top = rect.bottom + 4;
        if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 4);
        menu.style.left = `${Math.max(8, left)}px`;
        menu.style.top = `${top}px`;

        menu.querySelectorAll('.export-menu-item').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const format = btn.dataset.format;
                closeExportMenu();
                try {
                    await onPick(format);
                } catch (err) {
                    console.error('Export failed:', err);
                    balert(browser.i18n.getMessage('cllamaError') || 'Export failed.');
                }
            });
        });

        document.addEventListener('click', handleExportMenuOutsideClick);
        document.addEventListener('keydown', handleExportMenuKeydown, true);
    }

    /**
     * Saves ONE answer as a standalone document.
     * @param {HTMLElement} messageDiv - The .message element of the answer
     * @param {'html'|'pdf'} format - 'html' downloads a file, 'pdf' opens the print dialog
     */
    async function exportReply(messageDiv, format) {
        const rtime = parseInt(messageDiv.dataset.timestamp, 10);
        const record = historyMessages.find(item => item.rtime === rtime) || {
            role: messageDiv.classList.contains('user-message') ? 'user' : 'assistant',
            content: messageTextFallback(messageDiv),
            rtime
        };

        if (!String(record.content || '').trim()) {
            balert(browser.i18n.getMessage('exportChatEmpty') || 'Nothing to export.');
            return;
        }

        const scenarioName = currentScenarioName();
        const sessionName = await getCurrentSessionName(ccId || '0');
        const labels = tokenUsageLabels();

        const html = buildChatHtml({
            lang: browser.i18n.getUILanguage(),
            records: [record],
            css: await loadExportStylesheets(),
            renderMarkdown: (md) => marked.parse(md),
            labels,
            // Nothing but the answer itself: no scenario/session heading, no
            // model name, no token line, no footer, no thinking block. Only the
            // file name remembers where it came from.
            options: { includeThinking: false, includeImages: true, minimal: true }
        });

        const fileName = buildExportFileName({ scenario: scenarioName, session: sessionName });
        if (format === 'pdf') {
            // Handing off to the browser's own print dialog keeps this simple:
            // no PDF library, no generated fonts, and the user picks
            // "Save as PDF" as the target.
            await openPrintView(html);
        } else {
            exportFile(html, 'html', fileName, 'text/html;charset=utf-8');
        }
    }

    /* ── Chat-history search ──────────────────────────────────────────────────
       One bar, two scopes. "session" walks the conversation on screen and wraps
       every match in a <mark> (what you see is what is searched); "scenario" and
       "all" scan the stored `chatHistory_*` records through js/chat-search.mjs
       and render a result list whose rows jump to the message. */
    const SEARCH_RESULT_LIMIT = 200;
    const SEARCH_DEBOUNCE_MS = 150;

    let searchOpen = false;
    let searchMarks = [];      // <mark> elements of the session search, in display order
    let searchHitIndex = -1;   // index of the focused mark
    let searchTimer = null;    // input debounce
    let globalHits = [];       // rows of the last scenario/all search
    // Set when a result (or an ?find= URL) asks for a specific message: the
    // conversation has to be rendered first, so the request is consumed by
    // applyPendingSearchJump() at the end of loadChatHistory().
    let pendingSearchJump = null;

    /** Current query, trimmed; empty means "nothing to search for". */
    function searchQuery() {
        return (searchInput?.value || '').trim();
    }

    function isSessionScope() {
        return (searchScope?.value || 'session') === 'session';
    }

    /**
     * Removes every highlight and merges the text nodes back together, so the
     * conversation returns to exactly the markup the renderer produced.
     */
    function clearSearchHighlights() {
        searchMarks = [];
        searchHitIndex = -1;
        if (!messagesContainer) return;
        const marks = messagesContainer.querySelectorAll('mark.chat-search-hit');
        if (!marks.length) return;
        marks.forEach(mark => {
            const parent = mark.parentNode;
            if (parent) parent.replaceChild(document.createTextNode(mark.textContent), mark);
        });
        messagesContainer.normalize();
    }

    /**
     * Wraps every occurrence of the query inside the rendered conversation.
     * Only bubbles that actually hold message text are searched, so the
     * confirmation cards and tool-step chips are not treated as content.
     * @param {string} query - Search query
     * @returns {Array<HTMLElement>} The marks, in display order
     */
    function highlightSession(query) {
        const marks = [];
        if (!query) return marks;

        messagesContainer.querySelectorAll('.message').forEach(messageEl => {
            const textEl = messageEl.querySelector('.message-text');
            if (!textEl) return;
            // Snapshot the text nodes first: replacing them while walking would
            // confuse the TreeWalker.
            const walker = document.createTreeWalker(textEl, NodeFilter.SHOW_TEXT);
            const nodes = [];
            let node = walker.nextNode();
            while (node) {
                if (!node.parentNode?.closest('mark.chat-search-hit')) nodes.push(node);
                node = walker.nextNode();
            }

            nodes.forEach(textNode => {
                const text = textNode.nodeValue || '';
                const matches = findMatches(text, query);
                if (!matches.length) return;

                const frag = document.createDocumentFragment();
                let cursor = 0;
                matches.forEach(m => {
                    if (m.start > cursor) frag.appendChild(document.createTextNode(text.slice(cursor, m.start)));
                    const mark = document.createElement('mark');
                    mark.className = 'chat-search-hit';
                    mark.textContent = text.slice(m.start, m.end);
                    frag.appendChild(mark);
                    marks.push(mark);
                    cursor = m.end;
                });
                if (cursor < text.length) frag.appendChild(document.createTextNode(text.slice(cursor)));
                textNode.parentNode.replaceChild(frag, textNode);
            });
        });

        return marks;
    }

    /**
     * Makes a hit visible: a collapsed bubble expands, and a match inside a
     * folded thinking block opens that block (the same two mechanisms the
     * collapse/expand toolbar buttons drive).
     * @param {HTMLElement} mark - Match element
     */
    function revealMatch(mark) {
        const messageEl = mark?.closest('.message');
        if (messageEl) messageEl.classList.remove('collapsed-message');

        const foldable = mark?.closest('.think-foldable-content');
        if (!foldable) return;
        const wrapper = foldable.querySelector('.think-content-wrapper');
        if (wrapper?.classList.contains('think-collapsed')) {
            wrapper.classList.remove('think-collapsed');
            foldable.classList.add('think-expanded');
        }
    }

    /** Updates the "3/12" readout (or the "no match" note) in the bar. */
    function updateSearchCount() {
        if (!searchCount) return;
        if (!searchQuery()) {
            searchCount.textContent = '';
            return;
        }
        if (!isSessionScope()) {
            const tpl = browser.i18n.getMessage('chatSearchResultsCount') || '{count}';
            searchCount.textContent = tpl.replace('{count}', String(globalHits.length));
            return;
        }
        if (!searchMarks.length) {
            searchCount.textContent = browser.i18n.getMessage('chatSearchNoMatch') || 'No match';
            return;
        }
        const tpl = browser.i18n.getMessage('chatSearchCount') || '{index}/{total}';
        searchCount.textContent = tpl
            .replace('{index}', String(searchHitIndex + 1))
            .replace('{total}', String(searchMarks.length));
    }

    /** The prev/next buttons only make sense for the in-session highlights. */
    function updateSearchNav() {
        const enabled = isSessionScope() && searchMarks.length > 0;
        if (searchPrev) searchPrev.disabled = !enabled;
        if (searchNext) searchNext.disabled = !enabled;
    }

    /**
     * Focuses one of the session highlights (wrapping around), opening whatever
     * hides it and scrolling it into view.
     * @param {number} index - Target index
     */
    function focusSearchHit(index) {
        if (!searchMarks.length) {
            searchHitIndex = -1;
            updateSearchCount();
            return;
        }
        const count = searchMarks.length;
        const clamped = ((index % count) + count) % count;
        searchMarks.forEach(mark => mark.classList.remove('chat-search-current'));
        const mark = searchMarks[clamped];
        revealMatch(mark);
        mark.classList.add('chat-search-current');
        searchHitIndex = clamped;
        mark.scrollIntoView({ block: 'center' });
        updateSearchCount();
    }

    /** Moves the focus by one hit (+1 next, -1 previous), wrapping around. */
    function gotoSearchHit(delta) {
        if (!isSessionScope() || !searchMarks.length) return;
        const from = searchHitIndex < 0 ? (delta > 0 ? -1 : 0) : searchHitIndex;
        focusSearchHit(from + delta);
    }

    function hideSearchResults() {
        if (!searchResults) return;
        searchResults.style.display = 'none';
        searchResults.innerHTML = '';
    }

    /** Scope "session": highlight everything currently rendered. */
    function runSessionSearch() {
        const query = searchQuery();
        clearSearchHighlights();
        globalHits = [];
        hideSearchResults();
        searchMarks = highlightSession(query);
        updateSearchNav();
        if (query && searchMarks.length) focusSearchHit(0);
        else updateSearchCount();
    }

    /** Display name of a scenario; scenario "0" is the plain "Chat" one. */
    function scenarioLabel(hit) {
        if (hit.scenarioName) return hit.scenarioName;
        if (String(hit.scenarioId) === '0') return browser.i18n.getMessage('defaultChatName') || '00';
        return `#${hit.scenarioId}`;
    }

    function scenarioNamesMap() {
        const map = {};
        (currentConfigurations || []).forEach(config => {
            if (config?.id != null) map[String(config.id)] = config.name || '';
        });
        return map;
    }

    /**
     * Scope "scenario"/"all": scan the stored conversations. The whole
     * `storage.local` snapshot is read once per search (the input is debounced),
     * which keeps the deep history searchable without an index to maintain.
     */
    async function runGlobalSearch() {
        const query = searchQuery();
        clearSearchHighlights();
        globalHits = [];
        if (!query) {
            hideSearchResults();
            updateSearchCount();
            updateSearchNav();
            return;
        }

        const store = await new Promise((resolve) => {
            try {
                browser.storage.local.get(null, (data) => resolve(data || {}));
            } catch (e) {
                console.warn('Failed to read storage for the chat search:', e);
                resolve({});
            }
        });
        // A newer keystroke may have replaced the query while storage was read.
        if (searchQuery() !== query || isSessionScope()) return;

        globalHits = searchHistoryStore(store, query, {
            scenarioNames: scenarioNamesMap(),
            scenarioId: searchScope.value === 'scenario' ? (ccId || '0') : null,
            limit: SEARCH_RESULT_LIMIT
        });
        renderSearchResults();
        updateSearchCount();
        updateSearchNav();
    }

    function renderSearchResults() {
        if (!searchResults) return;
        searchResults.innerHTML = '';

        if (!globalHits.length) {
            const empty = document.createElement('div');
            empty.className = 'chat-search-empty';
            empty.textContent = browser.i18n.getMessage('chatSearchNoMatch') || 'No match';
            searchResults.appendChild(empty);
            searchResults.style.display = 'block';
            return;
        }

        globalHits.forEach(hit => searchResults.appendChild(createSearchResultRow(hit)));
        searchResults.style.display = 'block';
    }

    /**
     * One clickable result row: where the hit lives, who said it, when, and the
     * excerpt with the match marked.
     * @param {Object} hit - Hit returned by searchHistoryStore()
     * @returns {HTMLElement} Row button
     */
    function createSearchResultRow(hit) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'chat-search-item';

        const meta = document.createElement('div');
        meta.className = 'chat-search-item-meta';
        const role = document.createElement('span');
        role.className = 'chat-search-item-role';
        role.textContent = hit.characterName || (hit.role === 'user'
            ? (browser.i18n.getMessage('user') || 'You')
            : (browser.i18n.getMessage('assistant') || 'Assistant'));

        const time = Number.isFinite(hit.rtime) ? formatTimestamp(hit.rtime) : '';
        [scenarioLabel(hit), hit.sessionName, role, time].filter(Boolean).forEach((part, i) => {
            if (i) {
                const sep = document.createElement('span');
                sep.textContent = '·';
                meta.appendChild(sep);
            }
            if (part instanceof HTMLElement) meta.appendChild(part);
            else {
                const span = document.createElement('span');
                span.textContent = part;
                meta.appendChild(span);
            }
        });
        row.appendChild(meta);

        const snippet = document.createElement('div');
        snippet.className = 'chat-search-snippet';
        const { text = '', hitStart = -1, hitEnd = -1 } = hit.snippet || {};
        if (hitStart >= 0 && hitEnd > hitStart) {
            snippet.innerHTML = escapeHtml(text.slice(0, hitStart))
                + `<mark class="chat-search-hit">${escapeHtml(text.slice(hitStart, hitEnd))}</mark>`
                + escapeHtml(text.slice(hitEnd));
        } else {
            snippet.textContent = text;
        }
        row.appendChild(snippet);

        row.addEventListener('click', () => jumpToSearchHit(hit));
        return row;
    }


    /**
     * Opens the message a result points at.
     * @param {Object} hit - Hit returned by searchHistoryStore()
     */
    function jumpToSearchHit(hit) {
        if (!stopFlag) {
            // A turn is streaming: re-rendering the conversation now would drop
            // the answer being written.
            balert(browser.i18n.getMessage('chatSearchBusy') || 'Wait for the answer to finish.');
            return;
        }
        const targetScenario = String(hit.scenarioId);
        const query = searchQuery();
        if (targetScenario === (ccId || '0')) {
            pendingSearchJump = { rtime: hit.rtime, query };
            loadChatHistory(targetScenario, hit.sessionId);
        } else {
            location.href = chatPageUrl(`?id=${encodeURIComponent(targetScenario)}`
                + `&session=${encodeURIComponent(String(hit.sessionId))}`
                + `&find=${encodeURIComponent(query)}`);
        }
    }

    /**
     * Focuses the first highlight inside the message that was rendered from the
     * record with the given timestamp.
     * @param {number} rtime - Record timestamp (messageDiv.dataset.timestamp)
     */
    function focusSearchMessage(rtime) {
        const messageEl = messagesContainer.querySelector(`.message[data-timestamp="${rtime}"]`);
        const mark = messageEl?.querySelector('mark.chat-search-hit');
        if (!mark) return;
        const index = searchMarks.indexOf(mark);
        if (index >= 0) focusSearchHit(index);
        else mark.scrollIntoView({ block: 'center' });
    }

    /**
     * Consumes a jump requested before the conversation was (re-)rendered: opens
     * the bar with the query, then focuses the target message. Called after every
     * render, so it also covers a jump that spans sessions.
     */
    function applyPendingSearchJump() {
        const jump = pendingSearchJump;
        pendingSearchJump = null;

        if (!jump) {
            applySearchAfterRender();
            return;
        }
        if (jump.query) {
            if (searchInput) searchInput.value = jump.query;
            if (searchScope) searchScope.value = 'session';
            openSearchUI(jump.query);
        }
        if (Number.isFinite(jump.rtime)) focusSearchMessage(jump.rtime);
    }

    /** Re-applies the search to freshly rendered messages. */
    function applySearchAfterRender() {
        if (!searchOpen) return;
        if (isSessionScope()) runSessionSearch();
        else runGlobalSearch();
    }

    /** Shows the bar and runs the search for its current query. */
    function openSearchUI(prefill) {
        if (!searchBar) return;
        closeBookmarkPanel(); // only one of the two panels is open at a time
        if (typeof prefill === 'string' && prefill && searchInput && prefill !== searchInput.value) {
            searchInput.value = prefill;
        }
        searchBar.style.display = 'flex';
        searchOpen = true;
        searchInput?.focus();
        searchInput?.select?.();
        runSearch();
    }

    /** Hides the bar and restores the conversation markup. */
    function closeSearch() {
        if (!searchOpen) return;
        searchOpen = false;
        clearTimeout(searchTimer);
        searchTimer = null;
        clearSearchHighlights();
        globalHits = [];
        hideSearchResults();
        if (searchCount) searchCount.textContent = '';
        if (searchBar) searchBar.style.display = 'none';
    }

    /** Runs the search matching the selected scope. */
    function runSearch() {
        if (!searchOpen) return;
        if (isSessionScope()) runSessionSearch();
        else runGlobalSearch();
    }

    /**
     * Wires the search bar, its toolbar button and the shortcuts. Also picks up
     * an `?find=` parameter, which is how a result clicked in another scenario
     * hands the query over to this freshly opened page.
     */
    function setupSearch() {
        if (bSearch) {
            bSearch.addEventListener('click', (e) => {
                e.preventDefault();
                if (searchOpen) closeSearch();
                else openSearchUI();
            });
        }
        if (!searchBar) return;

        if (searchPrev) searchPrev.title = browser.i18n.getMessage('chatSearchPrev') || 'Previous match';
        if (searchNext) searchNext.title = browser.i18n.getMessage('chatSearchNext') || 'Next match';
        if (searchClose) {
            searchClose.title = browser.i18n.getMessage('chatSearchClose') || 'Close search';
            searchClose.addEventListener('click', (e) => {
                e.preventDefault();
                closeSearch();
            });
        }
        searchPrev?.addEventListener('click', (e) => { e.preventDefault(); gotoSearchHit(-1); });
        searchNext?.addEventListener('click', (e) => { e.preventDefault(); gotoSearchHit(1); });

        searchInput.addEventListener('input', () => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(runSearch, SEARCH_DEBOUNCE_MS);
        });
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                gotoSearchHit(e.shiftKey ? -1 : 1);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                closeSearch();
            }
        });
        searchScope.addEventListener('change', runSearch);

        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'f' || e.key === 'F')) {
                // The composer owns Enter; nobody else uses Ctrl/Cmd+F, so it is
                // safe to claim it for the in-chat search.
                e.preventDefault();
                openSearchUI();
            } else if (e.key === 'Escape' && searchOpen && document.activeElement !== searchInput) {
                closeSearch();
            }
        });

        const initialFind = getQueryParam('find');
        if (initialFind) pendingSearchJump = { rtime: null, query: initialFind };
    }

    setupSearch();



    /* ── Bookmarks (收藏) ─────────────────────────────────────────────────────
       Every star saves a snapshot of one answer into DB_KEY.chatBookmarks, so a
       bookmark survives clearing its session. The snapshot rules live in
       js/chat-bookmarks.mjs, the storage boundary in js/cllama.js; this part owns
       the star buttons, the panel and the jump. */
    let bookmarkIds = new Set();   // ids of the saved bookmarks, for the star state
    let bookmarkPanelOpen = false;
    // Set when a bookmark asks for a specific message (also from the ?goto=
    // parameter); consumed after the conversation has been rendered, exactly like
    // the search jump.
    let pendingGoto = null;

    /** Scenario name of the conversation on screen ('' when unknown). */
    function currentScenarioName() {
        const option = chatCategory?.selectedOptions?.[0];
        if (option) {
            const label = option.textContent?.trim() || '';
            const group = option.parentElement?.tagName === 'OPTGROUP'
                ? option.parentElement.label
                : '';
            return group ? `${group} · ${label}` : label;
        }
        /* hub page: no select — the switcher's button shows the active label */
        if (document.getElementById('hubScenario')?.dataset.ready === '1') {
            return document.getElementById('hubScenarioName')?.textContent?.trim() || '';
        }
        return '';
    }

    /** Session name of the conversation on screen, read from the session buttons. */
    function currentSessionName() {
        const activeId = String(currentSessionId);
        const buttons = document.querySelectorAll('#chat_records [data-session-id], #more_records_list [data-session-id]');
        for (const button of buttons) {
            if (String(button.dataset.sessionId) === activeId) return button.textContent?.trim() || '';
        }
        return '';
    }

    /** Text of a bubble that has no history record (failed / aborted answer). */
    function messageTextFallback(messageDiv) {
        return messageDiv?.querySelector('.message-text')?.innerText || '';
    }

    /**
     * Short-lived inline notice. Starring an answer is a frequent, low-stakes
     * action, so it must not open a modal the user has to dismiss.
     * @param {string} text - Message (empty strings are ignored)
     */
    function showChatToast(text) {
        if (!text) return;
        const toast = document.createElement('div');
        toast.className = 'chat-toast';
        toast.textContent = text;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 1600);
    }

    /**
     * Paints a star: filled + warning colour when the message is saved, a thin
     * outline otherwise (one symbol, two states — see #svg_star).
     * @param {HTMLElement} btn - The star button
     * @param {boolean} active - Whether the message is bookmarked
     */
    function setBookmarkButtonState(btn, active) {
        if (!btn) return;
        btn.classList.toggle('bookmark-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.title = browser.i18n.getMessage(active ? 'bookmarkRemove' : 'bookmarkAdd') || '';
    }

    /**
     * Recomputes the star of one bubble. Always called when a bubble is created
     * (the timestamp may be a placeholder then) and again when the turn finishes.
     * @param {HTMLElement} messageDiv - The `.message` element
     */
    function refreshBookmarkButton(messageDiv) {
        const btn = messageDiv?.querySelector('.bookmark-message-btn');
        if (!btn) return;
        const rtime = parseInt(messageDiv.dataset.timestamp, 10);
        const id = bookmarkId(ccId || '0', currentSessionId, rtime);
        setBookmarkButtonState(btn, Boolean(id) && bookmarkIds.has(id));
    }

    /**
     * Reflects the outcome of a toggle: the star, the local id set, and the panel
     * when it is open. A capacity refusal is always surfaced.
     * @param {HTMLElement} messageDiv - The bubble that was toggled
     * @param {Object} result - Return value of toggleBookmark()
     */
    function applyBookmarkResult(messageDiv, result) {
        if (!result?.ok) {
            if (result?.action === 'atCapacity') {
                balert(browser.i18n.getMessage('bookmarkLimitReached') || '');
            } else {
                // 'invalid' means there was nothing to save (an empty record with
                // no attachment). The star is disabled for streaming answers and
                // system notices have no star at all, so this is unreachable in
                // practice — log rather than invent a message for it.
                console.warn('Bookmark not saved:', result?.action);
            }
            return;
        }

        const rtime = parseInt(messageDiv.dataset.timestamp, 10);
        const id = bookmarkId(ccId || '0', currentSessionId, rtime);
        if (id) {
            if (result.bookmarked) bookmarkIds.add(id);
            else bookmarkIds.delete(id);
        }
        setBookmarkButtonState(messageDiv.querySelector('.bookmark-message-btn'), result.bookmarked);
        showChatToast(browser.i18n.getMessage(result.bookmarked ? 'bookmarkAdded' : 'bookmarkRemoved') || '');
        if (bookmarkPanelOpen) renderBookmarkPanel();
    }

    /** Display name of a scenario a bookmark came from. */
    function bookmarkScenarioLabel(scenarioId, scenarioName) {
        if (scenarioName) return scenarioName;
        if (String(scenarioId) === '0') return browser.i18n.getMessage('defaultChatName') || '00';
        return `#${scenarioId}`;
    }

    function bookmarkRoleLabel(role) {
        return role === 'user'
            ? (browser.i18n.getMessage('user') || 'You')
            : (browser.i18n.getMessage('assistant') || 'Assistant');
    }

    /**
     * Ids of every message that still exists in storage: `<scenario>:<session>:<rtime>`.
     * Used to tell a bookmark that can be jumped to from one whose conversation
     * was deleted (which keeps its snapshot but loses the jump).
     * @param {Object} store - Full `storage.local` snapshot
     * @returns {Set<string>} Existing message ids
     */
    function collectExistingMessageIds(store) {
        const ids = new Set();
        Object.keys(store || {}).forEach(key => {
            if (!key.startsWith('chatHistory_')) return;
            const scenarioId = key.slice('chatHistory_'.length);
            const sessions = Array.isArray(store[key]?.history) ? store[key].history : [];
            sessions.forEach(session => {
                (Array.isArray(session?.records) ? session.records : []).forEach(record => {
                    const id = bookmarkId(scenarioId, session?.id, record?.rtime);
                    if (id) ids.add(id);
                });
            });
        });
        return ids;
    }

    /** Text of a bookmark as shown in the panel (snapshot, or the file name). */
    function bookmarkDisplayText(item) {
        const text = bookmarkText(item);
        if (!text) return '';
        // The snapshot is markdown; the panel shows it as plain text, collapsed.
        return text.length > 400 ? `${text.slice(0, 400)}…` : text;
    }

    /**
     * Builds one row of the bookmarks panel.
     * @param {Object} item - Bookmark entry
     * @param {Set<string>} existing - Ids of messages that still exist
     * @returns {HTMLElement} Row element
     */
    function createBookmarkRow(item, existing) {
        const row = document.createElement('div');
        row.className = 'bookmark-item';

        const meta = document.createElement('div');
        meta.className = 'bookmark-item-meta';
        const role = document.createElement('span');
        role.className = 'bookmark-item-role';
        role.textContent = item.characterName || bookmarkRoleLabel(item.role);

        const time = Number.isFinite(item.rtime) ? formatTimestamp(item.rtime) : '';
        [item.sessionName, role, time].filter(Boolean).forEach((part, i) => {
            if (i) {
                const sep = document.createElement('span');
                sep.textContent = '·';
                meta.appendChild(sep);
            }
            if (part instanceof HTMLElement) meta.appendChild(part);
            else {
                const span = document.createElement('span');
                span.textContent = part;
                meta.appendChild(span);
            }
        });
        row.appendChild(meta);

        const text = document.createElement('div');
        text.className = 'bookmark-item-text';
        text.textContent = bookmarkDisplayText(item);
        if (item.truncated) text.title = browser.i18n.getMessage('bookmarkTruncated') || '';
        row.appendChild(text);

        const actions = document.createElement('div');
        actions.className = 'bookmark-item-actions';

        if (existing.has(item.id)) {
            const jump = document.createElement('button');
            jump.type = 'button';
            jump.className = 'btn btn-sm btn-outline-secondary';
            jump.textContent = browser.i18n.getMessage('bookmarkJump') || 'Go to message';
            jump.addEventListener('click', () => jumpToBookmark(item));
            actions.appendChild(jump);
        } else {
            const gone = document.createElement('span');
            gone.className = 'bookmark-gone';
            gone.textContent = browser.i18n.getMessage('bookmarkGone') || '';
            actions.appendChild(gone);
        }

        const copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'btn btn-sm btn-outline-secondary';
        copy.textContent = browser.i18n.getMessage('copy') || 'Copy';
        copy.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(bookmarkText(item));
                showChatToast(browser.i18n.getMessage('copied') || '');
            } catch (err) {
                showChatToast(browser.i18n.getMessage('replicationFailed') || '');
            }
        });
        actions.appendChild(copy);

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'btn btn-sm btn-outline-danger';
        remove.textContent = browser.i18n.getMessage('delete') || 'Delete';
        remove.addEventListener('click', async () => {
            await deleteBookmark(item.id);
            bookmarkIds.delete(item.id);
            renderBookmarkPanel();
        });
        actions.appendChild(remove);

        row.appendChild(actions);
        return row;
    }

    /**
     * Renders the whole panel: header + count, then the bookmarks grouped by
     * scenario and session (newest first).
     */
    async function renderBookmarkPanel() {
        if (!bookmarkPanel) return;

        const items = sortBookmarks(await loadBookmarks());
        bookmarkIds = new Set(items.map(item => item.id));

        const store = await new Promise((resolve) => {
            try {
                browser.storage.local.get(null, (data) => resolve(data || {}));
            } catch (e) {
                console.warn('Failed to read storage for the bookmarks panel:', e);
                resolve({});
            }
        });
        const existing = collectExistingMessageIds(store);

        bookmarkPanel.innerHTML = '';
        const header = document.createElement('div');
        header.className = 'bookmark-panel-header';
        const title = document.createElement('span');
        title.className = 'bookmark-panel-title';
        title.textContent = `★ ${browser.i18n.getMessage('bookmarkList') || 'Bookmarks'}`;
        const count = document.createElement('span');
        count.className = 'bookmark-panel-count';
        count.textContent = (browser.i18n.getMessage('bookmarkCount') || '{count}')
            .replace('{count}', String(items.length));
        header.appendChild(title);
        header.appendChild(count);
        bookmarkPanel.appendChild(header);

        if (!items.length) {
            const empty = document.createElement('div');
            empty.className = 'bookmark-empty';
            empty.textContent = browser.i18n.getMessage('bookmarkEmpty') || '';
            bookmarkPanel.appendChild(empty);
            return;
        }

        groupBookmarks(items).forEach(group => {
            const groupTitle = document.createElement('div');
            groupTitle.className = 'bookmark-group-title';
            groupTitle.textContent = bookmarkScenarioLabel(group.scenarioId, group.scenarioName);
            bookmarkPanel.appendChild(groupTitle);
            group.sessions.forEach(session => {
                session.items.forEach(item => bookmarkPanel.appendChild(createBookmarkRow(item, existing)));
            });
        });

        // The stars reflect the freshly loaded list.
        messagesContainer.querySelectorAll('.message').forEach(refreshBookmarkButton);
    }

    function openBookmarkPanel() {
        if (!bookmarkPanel) return;
        closeSearch(); // only one of the two panels is open at a time
        bookmarkPanelOpen = true;
        bookmarkPanel.style.display = 'block';
        renderBookmarkPanel();
    }

    function closeBookmarkPanel() {
        if (!bookmarkPanel) return;
        bookmarkPanelOpen = false;
        bookmarkPanel.style.display = 'none';
    }

    function toggleBookmarkPanel() {
        if (bookmarkPanelOpen) closeBookmarkPanel();
        else openBookmarkPanel();
    }

    /**
     * Opens the message a bookmark points at, in this scenario or another one.
     * @param {Object} item - Bookmark entry
     */
    function jumpToBookmark(item) {
        if (!stopFlag) {
            showChatToast(browser.i18n.getMessage('chatSearchBusy') || 'Wait for the answer to finish.');
            return;
        }
        const sessionId = parseInt(item.sessionId, 10);
        const rtime = Number(item.rtime);
        if (!Number.isFinite(rtime)) return;

        if (String(item.scenarioId) === (ccId || '0')) {
            pendingGoto = rtime;
            loadChatHistory(String(item.scenarioId), Number.isFinite(sessionId) ? sessionId : 0);
        } else {
            location.href = chatPageUrl(`?id=${encodeURIComponent(item.scenarioId)}`
                + `&session=${encodeURIComponent(String(item.sessionId))}`
                + `&goto=${encodeURIComponent(String(rtime))}`);
        }
    }

    /**
     * Consumes a jump requested before the conversation was (re-)rendered and
     * flashes the target message. Called after every render, right after the
     * search jump is applied.
     */
    function applyPendingGoto() {
        const rtime = pendingGoto;
        pendingGoto = null;
        if (!Number.isFinite(rtime)) return;

        const messageEl = messagesContainer.querySelector(`.message[data-timestamp="${rtime}"]`);
        if (!messageEl) return;
        messageEl.scrollIntoView({ block: 'center' });
        messageEl.classList.add('bookmark-flash');
        setTimeout(() => messageEl.classList.remove('bookmark-flash'), 2000);
    }

    /**
     * Keeps the stars (and the panel) in sync when the bookmarks change — e.g. the
     * same chat page open in another window, or an import of a backup file.
     * @param {Object} changes - Storage change payload
     * @param {string} area - Storage area name
     */
    function handleBookmarkStorageChange(changes, area) {
        if (area !== 'local' || !changes[DB_KEY.chatBookmarks]) return;
        const next = changes[DB_KEY.chatBookmarks].newValue || [];
        bookmarkIds = new Set(next.map(item => item?.id).filter(Boolean));
        messagesContainer.querySelectorAll('.message').forEach(refreshBookmarkButton);
        if (bookmarkPanelOpen) renderBookmarkPanel();
    }

    /** Wires the toolbar button, the storage listener and the ?goto= parameter. */
    function setupBookmarks() {
        if (bBookmarks) {
            bBookmarks.addEventListener('click', (e) => {
                e.preventDefault();
                toggleBookmarkPanel();
            });
        }
        browser.storage.onChanged.addListener(handleBookmarkStorageChange);

        const initialGoto = parseInt(getQueryParam('goto'), 10);
        if (Number.isFinite(initialGoto)) pendingGoto = initialGoto;
    }

    setupBookmarks();

    // Floating compression badge: view/delete the summaries of this conversation.
    compressBadge?.addEventListener('click', (e) => {
        e.preventDefault();
        openCompressPanel();
    });
    compressClearAll?.addEventListener('click', clearAllCompressions);



    async function loadChatHistory(scenarioId, sessionId) {
        // Restored views are the ones the auto-render preference governs, so read
        // it fresh here (never from a value cached at page load or by an earlier
        // visit): reopening a conversation must honour the switch as it is now.
        try {
            mcpAppAutoRender = await loadMcpAppAutoRender();
            mcpAppDebug = await loadMcpAppDebug();
        } catch (e) {
            console.warn('Failed to read the MCP App rendering preference:', e);
        }
        const effectiveScenarioId = scenarioId || "0";
        const storageKey = `chatHistory_${effectiveScenarioId}`;

        browser.storage.local.get([storageKey, DB_KEY.chatBookmarks], (data) => {
            let scenarioData = data[storageKey];

            if (!scenarioData?.history?.length) {
                scenarioData = {
                    currentId: 0,
                    history: [{ id: 0, name: formatDateTime(Date.now()), records: [] }]
                };
                browser.storage.local.set({ [storageKey]: scenarioData });
                sessionId = 0;
            }

            const session = scenarioData.history.find(s => s.id === sessionId);

            if (session) {
                // The bubbles are about to be thrown away, so any highlight that
                // still points at them must be dropped too (the search itself is
                // re-applied once the new conversation is rendered).
                clearSearchHighlights();
                // Same for live MCP app views: their frames belong to the old
                // conversation and must not linger (or keep messaging) here.
                teardownMcpApps();
                messagesContainer.innerText = "";
                // From here on the pending cards are rendered for THIS session only.
                currentSessionId = session.id;
                // Stars are painted from this set while the bubbles are built, so
                // it has to be ready before the loop below.
                bookmarkIds = new Set((data[DB_KEY.chatBookmarks] || []).map(item => item?.id).filter(Boolean));
                historyMessages = session.records ? [...session.records] : [];
                currentCompressions = Array.isArray(session.compressions) ? [...session.compressions] : [];
                updateCompressBadge();

                historyMessages.forEach((item) => {
                    const content = item.role === "user" 
                        ? item.content 
                        : marked.parse(item.content);
                    const role = item.role === "user" ? "self" : "assistant";
                    const mentionNames = item.role === 'user'
                        ? (Array.isArray(item.mentionNames) && item.mentionNames.length
                            ? item.mentionNames
                            : mentionNamesForIds(item.addressedTo))
                        : null;
                    const block = appendMessage(
                        replaceThinkTags(content),
                        item.characterName || item.model || role,
                        item.rtime,
                        true,
                        item.fileInfo,
                        item.usage || null,
                        Array.isArray(item.images) ? item.images : null,
                        Array.isArray(item.imageSelections) ? item.imageSelections : null,
                        mentionNames
                    );
                    if (Array.isArray(item.images) && item.images.length) {
                        setImageUsage(block, item.usage || item.imageMeta?.usage, item.imageMeta?.warnings || []);
                        if (item.imageMeta?.skillToolsIgnored) {
                            appendImageWarning(block.querySelector('.message-text'),
                                browser.i18n.getMessage('imageSkillToolsIgnored')
                                || 'This Skill declares tools; image generation cannot run tools, so only its prompt was used.');
                        }
                        if (item.imageMeta?.pageUnavailable) {
                            appendImageWarning(block.querySelector('.message-text'),
                                browser.i18n.getMessage('imagePageUnavailable')
                                || 'This Skill asks for the current webpage, but no page content could be read from the active tab.');
                        }
                    }
                    // Interactive views are rebuilt from the references stored on
                    // the record, never from stored HTML: the document is
                    // re-fetched, and with auto-rendering off nothing runs until
                    // the user clicks the view's button.
                    const refs = normalizeAppRefs(item.mcpApps);
                    if (refs.length && block) {
                        refs.forEach((ref) => mountAppView(block, ref, { auto: mcpAppAutoRender }));
                    }
                });

                copyToClipboard(messagesContainer);
                updateCharacterNameDisplay();
                thinkCollapseExpanded(messagesContainer);
                updateCollapseExpandButtonsState();

                if (scenarioData.currentId !== sessionId) {
                    scenarioData.currentId = sessionId;
                    browser.storage.local.set({ [storageKey]: scenarioData });
                }

                updateChatRecordsList(scenarioData.history, scenarioData.currentId);
                checkAndShowSampleMessage(effectiveScenarioId, sessionId);
                renderPendingCards();
                updateResendButtonVisibility();
                updateLearnControls();
                // Last step: the conversation exists again, so a search that was
                // open (or a result the user clicked) can be re-applied to it,
                // and a bookmark's jump target can be flashed.
                applyPendingSearchJump();
                applyPendingGoto();
                // The Skill choice belongs to the conversation: restore whatever
                // was picked here last time (see applyStoredSkillSelection). The
                // switch is authoritative, so it may override an in-memory
                // choice made in the conversation we just left.
                applyStoredSkillSelection({ skillsReady: skills.length > 0, force: true });
            } else {
                const fallbackSession = scenarioData.history.find(s => s.id === 0) || scenarioData.history[0];
                if (fallbackSession) {
                    loadChatHistory(effectiveScenarioId, fallbackSession.id);
                } else {
                    messagesContainer.innerText = browser.i18n.getMessage("chatHistoryCorrupted") || "Chat history error";
                }
            }
        });
    }

    function updateChatRecordsList(sessionsArray, activeSessionId) {
        /* hub: the drawer lists every configured scenario's history, grouped
           under the scenario name — the standalone page keeps the single-row
           chip strip of the current scenario */
        if (document.body.dataset.hub === '1') {
            renderGroupedSessionList();
            return;
        }
        const chatRecordsDiv = document.getElementById("chat_records");
        const moreRecordsDropdown = document.getElementById("more_records_dropdown");
        const moreRecordsList = document.getElementById("more_records_list");
        if (!chatRecordsDiv) return;

        chatRecordsDiv.innerHTML = "";
        if (moreRecordsList) moreRecordsList.innerHTML = "";
        if (moreRecordsDropdown) moreRecordsDropdown.style.display = "none";

        if (!Array.isArray(sessionsArray) || sessionsArray.length === 0) {
            const noRecordsMsg = document.createElement('span');
            noRecordsMsg.className = 'text-muted small';
            noRecordsMsg.textContent = browser.i18n.getMessage("noChatHistorySessions") || "No chat sessions";
            chatRecordsDiv.appendChild(noRecordsMsg);
            return;
        }

        function createSessionButton(session, activeId, isDropdownItem = false) {
            const link = document.createElement("a");
            if (isDropdownItem) {
                link.className = `dropdown-item ${session.id === activeId ? 'active' : ''}`;
            } else {
                link.className = `btn btn-sm btn-outline-secondary mb-1 me-1 ${session.id === activeId ? 'active' : ''}`;
            }
            link.href = "#";
            link.textContent = session.name;
            link.dataset.sessionId = session.id;
            link.addEventListener('click', (e) => {
                if (!stopFlag) return;
                e.preventDefault();
                /* any chip click is a deliberate menu action — dismiss the hub
                   drawer even when the tapped session is already the current one */
                if (typeof window.hubCloseSide === 'function') window.hubCloseSide();
                const targetSessionId = parseInt(e.currentTarget.dataset.sessionId, 10);
                if (targetSessionId !== activeId) {
                    loadChatHistory(ccId || "0", targetSessionId);
                }
            });
            return link;
        }

        // Initially enable wrapping to detect overflow
        chatRecordsDiv.style.flexWrap = "wrap";
        chatRecordsDiv.style.height = "auto";

        sessionsArray.forEach(session => {
            chatRecordsDiv.appendChild(createSessionButton(session, activeSessionId));
        });

        // Use a microtask to measure
        setTimeout(() => {
            const buttons = Array.from(chatRecordsDiv.children);
            if (buttons.length === 0) return;

            const firstBtnTop = buttons[0].offsetTop;
            let overflowIndex = -1;

            // Check which button starts a new line
            for (let i = 1; i < buttons.length; i++) {
                if (buttons[i].offsetTop > firstBtnTop) {
                    overflowIndex = i;
                    break;
                }
            }

            if (overflowIndex !== -1) {
                if (moreRecordsDropdown) {
                    moreRecordsDropdown.style.display = "block";
                    // If the dropdown itself now wraps, move the previous button too
                    if (moreRecordsDropdown.offsetTop > firstBtnTop && overflowIndex > 0) {
                        overflowIndex--;
                    }
                }

                // Move buttons from overflowIndex onwards to dropdown
                const toMove = sessionsArray.slice(overflowIndex);
                // Remove buttons from DOM
                for (let i = buttons.length - 1; i >= overflowIndex; i--) {
                    chatRecordsDiv.removeChild(buttons[i]);
                }
                // Add to dropdown
                toMove.forEach(session => {
                    const li = document.createElement("li");
                    li.appendChild(createSessionButton(session, activeSessionId, true));
                    moreRecordsList.appendChild(li);
                });
            }

            // Finally disable wrapping to keep them in one line
            chatRecordsDiv.style.flexWrap = "nowrap";
            chatRecordsDiv.style.height = "";
        }, 50); // Increased timeout slightly to ensure more reliable offsetTop measurement
    }

    /**
     * Hub drawer: one group per scenario (default chat first, then the
     * configured ones), each listing that scenario's sessions. A chip of the
     * current scenario selects in place; any other scenario's chip navigates
     * to it with the session parameter. Every chip carries rename / delete
     * actions and every group head a "delete all" action; groups without
     * sessions are skipped.
     */
    function renderGroupedSessionList() {
        const chatRecordsDiv = document.getElementById("chat_records");
        const moreRecordsDropdown = document.getElementById("more_records_dropdown");
        if (!chatRecordsDiv) return;
        if (moreRecordsDropdown) moreRecordsDropdown.style.display = "none";

        browser.storage.local.get(null, (data) => {
            const currentScenario = String(ccId || "0");
            const groups = [];
            scenarioPickerEntries().forEach((entry) => {
                const store = data[`chatHistory_${entry.id}`];
                if (!store || !Array.isArray(store.history) || !store.history.length) return;
                groups.push({ id: entry.id, label: entry.label, sessions: store.history });
            });

            chatRecordsDiv.innerHTML = "";
            chatRecordsDiv.style.flexWrap = "wrap";
            chatRecordsDiv.style.height = "auto";
            if (!groups.length) {
                const span = document.createElement('span');
                span.className = 'text-muted small';
                span.textContent = browser.i18n.getMessage("noChatHistorySessions") || "No chat sessions";
                chatRecordsDiv.appendChild(span);
                return;
            }
            groups.forEach((group) => {
                const head = document.createElement('div');
                head.className = 'chat-records-head';
                const headLabel = document.createElement('span');
                headLabel.textContent = group.label;
                head.appendChild(headLabel);
                head.appendChild(makeSessionIconButton('trash', 'delete', () => clearScenarioHistoryWithConfirm(group.id)));
                chatRecordsDiv.appendChild(head);
                const isCurrent = group.id === currentScenario;
                group.sessions.forEach((session) => {
                    chatRecordsDiv.appendChild(makeSessionRow(group, session, isCurrent));
                });
            });
        });
    }

    /**
     * Chip label of a session. Sessions created before the time-stamp default
     * carry padded-id names ("01", "02", …): for those, show when the
     * conversation actually started (its first record's time). Renamed or
     * time-stamped names pass through untouched.
     */
    function sessionDisplayName(session) {
        const name = String(session?.name || '');
        const legacy = String(session?.id ?? '').padStart(2, '0');
        if (name === legacy) {
            const first = (session?.records || []).find(r => r && r.rtime);
            if (first) return formatDateTime(first.rtime);
        }
        return name || legacy;
    }

    /**
     * One ghost icon button inside a session chip / group head. The icons
     * swallow the click so opening them never switches the session.
     */
    function makeSessionIconButton(kind, titleKey, onClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `chat-session-icon chat-session-icon-${kind}`;
        btn.title = browser.i18n.getMessage(titleKey) || '';
        btn.innerHTML = `<svg aria-hidden="true"><use href="#${kind === 'edit' ? 'pencil' : 'trash'}"/></svg>`;
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            onClick();
        });
        btn.addEventListener('mousedown', (e) => e.stopPropagation());
        return btn;
    }

    /**
     * One full-width session row: the name on the left (click = open that
     * conversation), the rename and delete actions on the right.
     */
    function makeSessionRow(group, session, isCurrent) {
        const row = document.createElement('div');
        row.className = 'chat-session-row' + (isCurrent && session.id === currentSessionId ? ' active' : '');
        row.dataset.sessionId = session.id;

        const label = document.createElement('a');
        label.className = 'chat-session-label';
        label.href = '#';
        label.textContent = sessionDisplayName(session);
        label.addEventListener('click', (e) => {
            if (!stopFlag) return;
            e.preventDefault();
            if (typeof window.hubCloseSide === 'function') window.hubCloseSide();
            if (!isCurrent) {
                location.href = chatPageUrl(`?id=${group.id}&session=${session.id}`);
            } else if (session.id !== currentSessionId) {
                loadChatHistory(ccId || "0", session.id);
            }
        });
        row.appendChild(label);
        // How many records the session holds (quiet pill, right of the name).
        const count = document.createElement('span');
        count.className = 'chat-session-count';
        count.textContent = String((session.records || []).length);
        row.appendChild(count);
        row.appendChild(makeSessionIconButton('edit', 'rename', () => beginSessionRename(row, label, group, session)));
        row.appendChild(makeSessionIconButton('trash', 'delete', () => deleteSessionWithConfirm(group, session)));
        return row;
    }

    /**
     * Swap the chip's label for an inline input; Enter or blur commits, Esc
     * cancels. An empty or unchanged value keeps the old name.
     */
    function beginSessionRename(chip, label, group, session) {
        if (chip.querySelector('.session-rename-input')) return;
        const current = sessionDisplayName(session);
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'session-rename-input';
        input.value = current;
        input.maxLength = 60;
        input.addEventListener('mousedown', (e) => e.stopPropagation());
        input.addEventListener('click', (e) => e.stopPropagation());
        input.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') { e.preventDefault(); finish(true); }
            else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
        });
        input.addEventListener('blur', () => finish(true));
        let done = false;
        function finish(save) {
            if (done) return;
            done = true;
            const value = input.value.trim();
            if (save && value && value !== current) renameSessionInStore(group.id, session.id, value);
            input.replaceWith(label);
        }
        label.replaceWith(input);
        input.focus();
        input.select();
    }

    /**
     * Store the new name of one session. The chatHistory_* change listener
     * re-renders the grouped list afterwards.
     */
    function renameSessionInStore(scenarioId, sessionId, name) {
        const storageKey = `chatHistory_${scenarioId}`;
        browser.storage.local.get(storageKey, (data) => {
            const store = data[storageKey];
            const session = store?.history?.find(s => String(s.id) === String(sessionId));
            if (!session) return;
            session.name = name;
            browser.storage.local.set({ [storageKey]: store });
        });
    }

    /**
     * Delete one session after user confirmation. Deleting the session that is
     * on screen switches to the scenario's last remaining conversation; an
     * emptied scenario is reseeded with a fresh one (same rule as b_clear).
     */
    async function deleteSessionWithConfirm(group, session) {
        if (!stopFlag) return;
        const confirmed = await confirmDialog(browser.i18n.getMessage('confirmDeleteSession'));
        if (!confirmed) return;
        const scenarioId = group.id;
        const storageKey = `chatHistory_${scenarioId}`;
        const isCurrentScenario = scenarioId === String(ccId || "0");
        const onScreen = isCurrentScenario && Number(session.id) === Number(currentSessionId);
        browser.storage.local.get(storageKey, async (data) => {
            const store = data[storageKey];
            if (!store || !Array.isArray(store.history)) return;
            const index = store.history.findIndex(s => String(s.id) === String(session.id));
            if (index === -1) return;
            store.history.splice(index, 1);
            /* orphan cards and the remembered Skill would point at a dead id */
            removeSkillSelection(`${scenarioId}:${session.id}`).catch(() => {});
            await clearPendingChoice(`${scenarioId}:${session.id}`);
            await clearPendingArtifact(`${scenarioId}:${session.id}`);
            // Only reseed a fresh session for the current scenario (the one the
            // user is actively viewing). Non-current scenarios can be emptied.
            if (!store.history.length) {
                if (isCurrentScenario) {
                    store.currentId = 0;
                    store.history.push({ id: 0, name: formatDateTime(Date.now()), records: [] });
                } else {
                    store.currentId = 0;
                }
            } else if (Number(store.currentId) === Number(session.id)) {
                store.currentId = store.history[store.history.length - 1].id;
            }
            await browser.storage.local.set({ [storageKey]: store });
            if (onScreen) {
                const next = store.history.find(s => String(s.id) === String(store.currentId)) || store.history[0];
                loadChatHistory(ccId || "0", next.id);
            }
        });
    }

    /**
     * Delete every conversation of one scenario after user confirmation: the
     * whole storage key goes away and the next visit reseeds a fresh session.
     * Deleting the current scenario's history reloads it into a clean state.
     */
    async function clearScenarioHistoryWithConfirm(scenarioId) {
        if (!stopFlag) return;
        const confirmed = await confirmDialog(browser.i18n.getMessage('confirmDeleteScenarioHistory'));
        if (!confirmed) return;
        const isCurrent = scenarioId === String(ccId || "0");
        if (isCurrent) {
            removeSkillSelection(sessionKey()).catch(() => {});
            await clearPendingChoice(sessionKey());
            await clearPendingArtifact(sessionKey());
        }
        await browser.storage.local.remove(`chatHistory_${scenarioId}`);
        if (isCurrent) loadChatHistory(ccId || "0");
    }

    function setAllFilesActivation(isActive) {
        historyMessages.forEach(msg => {
            if (msg.fileInfo) {
                msg.fileInfo.send = isActive;
            }
        });

        const messageElements = messagesContainer.querySelectorAll('.message');
        messageElements.forEach(msgElement => {
            const timestamp = parseInt(msgElement.dataset.timestamp, 10);
            const messageRecord = historyMessages.find(record => record.rtime === timestamp);
            if (messageRecord?.fileInfo) {
                const activateBtn = msgElement.querySelector('.activate-message-btn');
                if (activateBtn) {
                    activateBtn.textContent = isActive ? '☑' : '◻';
                }
            }
        });
    }

    /** Label of a compression's scope (character name or shared). */
    function compressionScopeLabel(item) {
        if (item?.scope === 'compare') {
            const character = (currentScenarioConfig()?.characters || [])
                .find((entry) => String(entry.id) === String(item.characterId));
            return character?.name || browser.i18n.getMessage('compressCharacter') || 'Character';
        }
        return browser.i18n.getMessage('compressShared') || 'Shared';
    }

    /** Show/hide the floating compression badge and its count. */
    function updateCompressBadge() {
        if (!compressBadge) return;
        const count = currentCompressions.length;
        if (compressBadgeCount) compressBadgeCount.textContent = String(count);
        compressBadge.hidden = count === 0;
        compressBadge.title = browser.i18n.getMessage('compressBadgeTitle') || 'Compression summaries';
    }

    /** Open the read-only compression panel. */
    function openCompressPanel() {
        if (!compressModalEl) return;
        if (!compressModal) compressModal = new bootstrap.Modal(compressModalEl);
        renderCompressList();
        compressModal.show();
    }

    /** Render every compression of the current conversation. */
    function renderCompressList() {
        if (!compressList) return;
        compressList.innerHTML = '';
        if (!currentCompressions.length) {
            const empty = document.createElement('div');
            empty.className = 'text-muted small';
            empty.textContent = browser.i18n.getMessage('compressEmpty') || 'Nothing compressed yet.';
            compressList.appendChild(empty);
        } else {
            currentCompressions.forEach((item) => {
                const row = document.createElement('div');
                row.className = 'compress-item border rounded p-2 mb-2';
                const head = document.createElement('div');
                head.className = 'd-flex justify-content-between align-items-center';
                const meta = document.createElement('span');
                meta.className = 'text-muted small';
                meta.textContent = `${compressionScopeLabel(item)} · ${formatTimestamp(item.fromRtime)} → ${formatTimestamp(item.toRtime)}`;
                const remove = document.createElement('button');
                remove.type = 'button';
                remove.className = 'btn btn-sm btn-outline-danger';
                remove.textContent = browser.i18n.getMessage('delete') || 'Delete';
                remove.addEventListener('click', () => deleteCompression(item.id));
                head.append(meta, remove);
                const text = document.createElement('div');
                text.className = 'small mt-1 compress-item-text';
                text.textContent = item.summary || '';
                row.append(head, text);
                compressList.appendChild(row);
            });
        }
        if (compressClearAll) compressClearAll.disabled = currentCompressions.length === 0;
    }

    /** Delete one compression and restore its range to the raw context. */
    function deleteCompression(id) {
        currentCompressions = currentCompressions.filter((item) => String(item.id) !== String(id));
        saveCurrentSession();
        updateCompressBadge();
        renderCompressList();
    }

    /** Delete every compression of this conversation. */
    async function clearAllCompressions() {
        if (!currentCompressions.length) return;
        if (!(await confirm(browser.i18n.getMessage('compressClearConfirm') || 'Delete all compression summaries?'))) return;
        currentCompressions = [];
        saveCurrentSession();
        updateCompressBadge();
        renderCompressList();
    }

    /** Show the status overlay and block sending while compression runs. */
    function setCompressing(value) {
        compressing = Boolean(value);
        if (compressStatus) compressStatus.hidden = !compressing;
        if (sendButton) sendButton.disabled = compressing;
        updateCompressBadge();
    }

    /** Drop file/image records: they are not part of the text transcript. */
    function textCompressionRecords(records) {
        return (Array.isArray(records) ? records : []).filter((record) =>
            !(record?.role === 'user'
                && (record.fileInfo
                    || String(record.content || '').startsWith('<img')
                    || /^data:/i.test(String(record.content || ''))))
        );
    }

    /**
     * Records visible to one compression scope, excluding ranges already
     * compressed (a second compression must not cover them again).
     * @param {{scope:string, characterId:string|null}} meta - Scope
     * @returns {Array<Object>} Records
     */
    function compressionRecords(meta) {
        if (meta.scope === 'shared') {
            return textCompressionRecords(
                applyCompressions(historyMessages, currentCompressions, { scope: 'shared' }).records
            );
        }
        const id = String(meta.characterId || '');
        const visible = historyMessages.filter((record) => {
            if (!record) return false;
            if (record.role === 'user') {
                const addressed = record.addressedTo;
                if (addressed === undefined || addressed === null || addressed === '') return true;
                if (Array.isArray(addressed)) return addressed.map(String).includes(id);
                return String(addressed) === id;
            }
            return record.role === 'assistant' && String(record.characterId || '') === id;
        });
        return textCompressionRecords(
            applyCompressions(visible, currentCompressions, { scope: 'compare', characterId: id }).records
        );
    }

    /** Rough token estimate of one scope's projected context. */
    function compressionTokens(meta) {
        const records = compressionRecords(meta);
        return TextProcessor.estimateTokens(records.map((record) => `${record.role}: ${record.content || ''}`).join('\n'));
    }

    /**
     * Generate one summary for a scope. Returns null when there is too little
     * older material to compress.
     * @param {{scope:string, characterId:string|null}} meta - Scope
     * @returns {Promise<Object|null>} Compression entry
     */
    async function generateCompression(meta) {
        const records = compressionRecords(meta);
        const candidates = records.filter((record) =>
            Number.isFinite(Number(record?.rtime)) && String(record?.content ?? '').trim()
        );
        const selected = candidates.slice(0, Math.max(0, candidates.length - COMPRESSION_KEEP_RECENT));
        if (selected.length < 4) return null;
        const fromRtime = Number(selected[0].rtime);
        const toRtime = Number(selected[selected.length - 1].rtime);
        const character = meta.scope === 'compare'
            ? (currentScenarioConfig()?.characters || []).find((item) => String(item.id) === String(meta.characterId))
            : null;
        const input = buildCompressionInput(selected, { characterName: character?.name || '' });
        const throwaway = [{ role: 'user', content: input }];
        const detached = document.createElement('div');

        await chat(throwaway, {
            msgDiv: detached,
            messages: { scrollTop: 0, scrollHeight: 0 },
            model: currentModel,
            temperature: 0.3,
            top_p: 0.9,
            think: false,
            systemPrompt: COMPRESSION_SYSTEM_PROMPT,
            activeSkill: null,
            skills: [],
            sessionId: ccId || '0',
            sessionKey: sessionKey(),
            pageUrl: null,
            pageTitle: null,
            dsService: character?.dsService || currentScenarioConfig()?.dsService || null,
            start: () => {},
            finish: () => {},
            stop: () => false,
            stopScroll: () => true
        });
        const last = throwaway[throwaway.length - 1];
        const summary = last?.role === 'assistant' ? String(last.content || '').trim() : '';
        if (!summary) throw new Error('empty summary');
        return {
            id: `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            scope: meta.scope,
            ...(meta.scope === 'compare' ? { characterId: meta.characterId } : {}),
            fromRtime,
            toRtime,
            summary,
            createdAt: Date.now()
        };
    }

    /**
     * Before a request, ask once if any selected context is long, then compress
     * the oversized scopes automatically. Always returns true so the caller can
     * proceed (a declined/failed compression must not swallow the message).
     * @param {Array<{scope:string, characterId:string|null}>} metas - Scopes
     * @returns {Promise<boolean>} Always true
     */
    async function maybeCompressBeforeSend(metas) {
        if (compressing || !historyMemory) return true;
        const oversized = (Array.isArray(metas) ? metas : [])
            .map((meta) => ({ meta, tokens: compressionTokens(meta), records: compressionRecords(meta) }))
            .filter((item) => item.tokens > COMPRESSION_TRIGGER_TOKENS
                && item.records.length > COMPRESSION_KEEP_RECENT + 4);
        if (!oversized.length) return true;

        const maxTokens = Math.max(...oversized.map((item) => item.tokens));
        const question = (browser.i18n.getMessage('compressAsk')
            || 'The context is long (about {tokens} tokens). Compress it before sending?')
            .replace('{tokens}', String(Math.round(maxTokens)))
            .replace('{count}', String(oversized.length));
        // Block a second send while the confirmation dialog is open.
        compressing = true;
        let confirmed = false;
        try {
            // Cancel means "send without compressing": return true below and let
            // the caller continue with the existing (uncompressed) context.
            confirmed = await confirm(question, {
                title: browser.i18n.getMessage('compressConfirmTitle') || 'Compress context',
                okText: browser.i18n.getMessage('compressConfirmOk') || 'Compress and send',
                cancelText: browser.i18n.getMessage('compressConfirmCancel') || 'Send without compressing'
            });
        } finally {
            if (!confirmed) compressing = false;
        }
        if (!confirmed) return true;

        setCompressing(true);
        let generated = 0;
        try {
            for (const item of oversized) {
                const entry = await generateCompression(item.meta);
                if (entry) {
                    currentCompressions.push(entry);
                    generated++;
                }
            }
        } catch (error) {
            console.warn('Automatic compression failed:', error);
            alert(browser.i18n.getMessage('compressFailed') || 'Failed to compress the context.');
        } finally {
            if (generated) {
                saveCurrentSession();
                updateCompressBadge();
            }
            setCompressing(false);
        }
        return true;
    }

    function saveCurrentSession() {
        const currentScenario = ccId || "0";
        const storageKey = `chatHistory_${currentScenario}`;

        browser.storage.local.get(storageKey, async (data) => {
            let scenarioData = data[storageKey];
            if (!scenarioData?.history) {
                scenarioData = {
                    currentId: scenarioData?.currentId ?? 0,
                    history: []
                };
                if (!scenarioData.history.some(s => s.id === scenarioData.currentId)) {
                    scenarioData.history.push({ id: scenarioData.currentId, name: formatDateTime(Date.now()), records: [] });
                }
            }

            const currentIndex = scenarioData.history.findIndex(
                session => session.id === scenarioData.currentId
            );
            if (currentIndex !== -1) {
                scenarioData.history[currentIndex].records = [...historyMessages];
                scenarioData.history[currentIndex].compressions = [...currentCompressions];
            } else {
                scenarioData.history.push({
                    id: scenarioData.currentId,
                    name: formatDateTime(Date.now()),
                    records: [...historyMessages],
                    compressions: [...currentCompressions]
                });
                updateChatRecordsList(scenarioData.history, scenarioData.currentId);
            }
            await browser.storage.local.set({ [storageKey]: scenarioData });
        });
    }

    function checkAndShowSampleMessage(scenarioId, sessionId) {
        const activeChatType = ccId || "0";
        if (activeChatType !== "0" && currentConfigurations.length > 0) {
            const config = currentConfigurations.find(c => String(c.id) === activeChatType);
            if (config?.sample && historyMessages.length === 0) {
                // The sample is a dismissible hint: closed once per scenario +
                // session, it stays closed until the page is reloaded.
                showSampleMessage(config.sample, `${activeChatType}:${sessionId ?? 0}`);
            }
        }
    }

    async function confirmDialog(messageText) {
        /* the themed bootstrap dialog (dialog.mjs) instead of the blocking
           native window.confirm — same look in both themes */
        return confirm(messageText, { title: browser.i18n.getMessage('delete') || 'Confirm' });
    }

    async function saveFishIconState(isActive) {
        const storageKey = `${DB_KEY.fishIconActive}_${ccId || "0"}`;
        await browser.storage.local.set({ [storageKey]: isActive });
        historyMemory = !isActive;
    }

    async function loadFishIconState() {
        const storageKey = `${DB_KEY.fishIconActive}_${ccId || "0"}`;
        browser.storage.local.get(storageKey, function(result) {
            const isActive = result[storageKey] || false;
            if (bFish) {
                bFish.classList.toggle('active-fish', isActive);
            }
            historyMemory = !isActive;
        });
    }

    i18n();

    browser.storage.local.get(DB_KEY.apiConfig, function(result) {
        apiSettings = result[DB_KEY.apiConfig] || {
            temperature: 0.7,
            top_p: 0.9,
            think: false
        };
    });

    initializeApiSettingsPopover();

    function initializeApiSettingsPopover() {
        const apiSettingsBtn = document.getElementById("b_apiSettings");
        const popoverTemplate = `
        <div style="min-width: 250px;">
        <form id="api-settings-form-popover">
          <div class="mb-4">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <label for="temperatureInputPopover" class="form-label mb-0">${browser.i18n.getMessage("apiSettingsCreativityLabel")}</label>
              <span class="badge bg-primary rounded-pill" id="temperatureValueDisplayPopover">1.0</span>
            </div>
            <input type="range" class="form-range" id="temperatureInputPopover" step="0.1" min="0" max="2">
            <div class="text-muted small mt-1">${browser.i18n.getMessage("apiSettingsCreativityDesc")}</div>
          </div>
          <div class="mb-4">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <label for="topPInputPopover" class="form-label mb-0">${browser.i18n.getMessage("apiSettingsFocusLabel")}</label>
              <span class="badge bg-primary rounded-pill" id="topPValueDisplayPopover">1.0</span>
            </div>
            <input type="range" class="form-range" id="topPInputPopover" step="0.1" min="0" max="1">
            <div class="text-muted small mt-1">${browser.i18n.getMessage("apiSettingsFocusDesc")}</div>
          </div>
          <div class="mb-3">
            <div class="form-check form-switch">
              <input class="form-check-input" type="checkbox" id="thinkModeTogglePopover">
              <label class="form-check-label" for="thinkModeTogglePopover">${browser.i18n.getMessage("thinkModeLabel")}</label>
            </div>
            <div class="text-muted small mt-1">${browser.i18n.getMessage("thinkModeDesc")}</div>
          </div>
          <div class="mb-3">
            <div class="form-check form-switch">
              <input class="form-check-input" type="checkbox" id="characterNameWithModelPopover">
              <label class="form-check-label" for="characterNameWithModelPopover">${browser.i18n.getMessage("characterNameWithModelLabel")}</label>
            </div>
            <div class="text-muted small mt-1">${browser.i18n.getMessage("characterNameWithModelDesc")}</div>
          </div>
          <div class="d-flex justify-content-end">
            <button type="button" class="btn btn-sm btn-secondary me-2" id="resetApiSettingsBtnPopover">${browser.i18n.getMessage("apiSettingsResetButton")}</button>
            <button type="button" class="btn btn-primary btn-sm" id="saveApiSettingsBtnPopover">${browser.i18n.getMessage("apiSettingsSaveButton")}</button>
          </div>
        </form>
        </div>`;

        if (!apiSettingsBtn) return;

        apiSettingsPopover = new bootstrap.Popover(apiSettingsBtn, {
            content: popoverTemplate,
            html: true,
            sanitize: false,
            placement: 'top',
            trigger: 'click focus',
        });

        apiSettingsBtn.addEventListener('shown.bs.popover', () => {
            const popoverBody = document.querySelector('.popover-body');
            if (!popoverBody) return;

            const tempInput = popoverBody.querySelector('#temperatureInputPopover');
            const tempValueDisplay = popoverBody.querySelector('#temperatureValueDisplayPopover');
            const topPIn = popoverBody.querySelector('#topPInputPopover');
            const topPValueDisplay = popoverBody.querySelector('#topPValueDisplayPopover');
            const thinkModeToggle = popoverBody.querySelector('#thinkModeTogglePopover');
            const saveBtn = popoverBody.querySelector('#saveApiSettingsBtnPopover');
            const resetBtn = popoverBody.querySelector('#resetApiSettingsBtnPopover');

            if (tempInput && tempValueDisplay) {
                tempInput.value = apiSettings.temperature;
                tempValueDisplay.textContent = parseFloat(tempInput.value).toFixed(1);
                tempInput.addEventListener('input', () => 
                    tempValueDisplay.textContent = parseFloat(tempInput.value).toFixed(1)
                );
            }

            if (topPIn && topPValueDisplay) {
                topPIn.value = apiSettings.top_p;
                topPValueDisplay.textContent = parseFloat(topPIn.value).toFixed(1);
                topPIn.addEventListener('input', () => 
                    topPValueDisplay.textContent = parseFloat(topPIn.value).toFixed(1)
                );
            }

            if (thinkModeToggle) {
                thinkModeToggle.checked = apiSettings.think;
            }

            const nameModelToggle = popoverBody.querySelector('#characterNameWithModelPopover');
            if (nameModelToggle) nameModelToggle.checked = characterNameWithModel === true;

            if (saveBtn) saveBtn.addEventListener('click', saveApiSettingsFromPopover);
            if (resetBtn) resetBtn.addEventListener('click', resetAndSaveApiSettingsInPopover);
        });

        document.body.addEventListener('click', (event) => {
            const popoverElement = document.querySelector('.popover');
            if (popoverElement && 
                !popoverElement.contains(event.target) && 
                !apiSettingsBtn.contains(event.target)) {
                apiSettingsPopover?.hide();
            }
        });
    }

    function saveApiSettingsFromPopover() {
        const popoverBody = document.querySelector('.popover-body');
        if (!popoverBody) return;

        const tempInput = popoverBody.querySelector("#temperatureInputPopover");
        const topPInput = popoverBody.querySelector("#topPInputPopover");
        const thinkModeToggle = popoverBody.querySelector("#thinkModeTogglePopover");
        const nameModelToggle = popoverBody.querySelector("#characterNameWithModelPopover");

        if (tempInput && topPInput && thinkModeToggle) {
            apiSettings = {
                temperature: parseFloat(tempInput.value),
                top_p: parseFloat(topPInput.value),
                think: thinkModeToggle.checked
            };
            browser.storage.local.set({ [DB_KEY.apiConfig]: apiSettings });
            apiSettingsPopover?.hide();
        }

        if (nameModelToggle) {
            characterNameWithModel = nameModelToggle.checked === true;
            browser.storage.local.set({ [DB_KEY.characterNameWithModel]: characterNameWithModel });
            updateCharacterNameDisplay();
        }
    }

    async function resetAndSaveApiSettingsInPopover() {
        const defaultSettings = {
            temperature: 0.7,
            top_p: 0.9,
            think: false
        };
        apiSettings = { ...defaultSettings };

        const popoverBody = document.querySelector('.popover-body');
        if (popoverBody) {
            const tempInput = popoverBody.querySelector('#temperatureInputPopover');
            const tempValueDisplay = popoverBody.querySelector('#temperatureValueDisplayPopover');
            const topPIn = popoverBody.querySelector('#topPInputPopover');
            const topPValueDisplay = popoverBody.querySelector('#topPValueDisplayPopover');
            const thinkModeToggle = popoverBody.querySelector('#thinkModeTogglePopover');

            if (tempInput && tempValueDisplay) {
                tempInput.value = defaultSettings.temperature;
                tempValueDisplay.textContent = parseFloat(tempInput.value).toFixed(1);
            }
            if (topPIn && topPValueDisplay) {
                topPIn.value = defaultSettings.top_p;
                topPValueDisplay.textContent = parseFloat(topPIn.value).toFixed(1);
            }
            if (thinkModeToggle) {
                thinkModeToggle.checked = defaultSettings.think;
            }
        }
        browser.storage.local.set({ [DB_KEY.apiConfig]: apiSettings });
    }

    /**
     * Build the scenario picker entries shared by the standalone dropdown and
     * the hub shell's title switcher: the default chat first, then every
     * configured scenario; family variants are labeled with their mode.
     */
    function scenarioPickerEntries() {
        const entries = [{ id: "0", label: browser.i18n.getMessage("chatOnly") || "0" }];
        const groups = scenarioFamilyGroups(currentConfigurations, {
            translate: (key) => browser.i18n.getMessage(key)
        });
        groups.forEach((group) => {
            const items = group.items || [];
            if (items.length <= 1) {
                // Independent scenario: no group and no mode prefix.
                const item = items[0];
                if (!item) return;
                const resolved = resolveScenario(item, currentConfigurations, {
                    translate: (key) => browser.i18n.getMessage(key)
                }) || item;
                entries.push({ id: String(item.id), label: resolved.displayName || item.name || String(item.id) });
                return;
            }
            items.forEach((item) => {
                const resolved = resolveScenario(item, currentConfigurations, {
                    translate: (key) => browser.i18n.getMessage(key)
                }) || item;
                const label = replyModeLabel(resolved.replyMode, (key) => browser.i18n.getMessage(key));
                entries.push({ id: String(item.id), label: `${group.label} · ${label}` });
            });
        });
        return entries;
    }

    /**
     * Rebuild the scenario dropdown (chat category) from currentConfigurations,
     * keeping the scenario that is currently selected. On the hub page there is
     * no select — the entries go to the hub-bar switcher instead.
     */
    function renderChatCategory() {
        const entries = scenarioPickerEntries();
        if (chatCategory) {
            // Which scenario must stay selected: the one in the URL always wins (a
            // fresh page load after switching scenarios), otherwise the current valid
            // selection, otherwise the default. The placeholder option in chat.html
            // carries no real value, so an unmatched value must never be trusted —
            // that would silently leave the browser's first option displayed.
            const current = String(chatCategory.value || '');
            const known = Array.from(chatCategory.options).some(o => o.value === current);
            const fromUrl = (ccId !== null && ccId !== undefined && ccId !== '') ? String(ccId) : null;
            const selected = fromUrl !== null ? fromUrl : (known && current ? current : "0");

            chatCategory.options.length = 0;
            entries.forEach((entry) => chatCategory.appendChild(new Option(entry.label, entry.id)));
            // Assign the value once every option exists: the browser then shows the
            // matching entry (an unknown value leaves the first option selected).
            chatCategory.value = selected;
        }
        renderHubScenarioSwitcher(entries);
    }

    /**
     * The hub shell's hub-bar title doubles as the scenario switcher: the
     * button shows the active scenario, the menu lists all of them plus the
     * management entry. The list drawer only holds the session chips.
     */
    function renderHubScenarioSwitcher(entries) {
        if (document.body.dataset.hub !== '1') return;
        const wrap = document.getElementById('hubScenario');
        const nameEl = document.getElementById('hubScenarioName');
        const menu = document.getElementById('hubScenarioMenu');
        if (!wrap || !nameEl || !menu) return;
        const fromUrl = (ccId !== null && ccId !== undefined && ccId !== '') ? String(ccId) : null;
        const selected = fromUrl !== null ? fromUrl : "0";
        const active = entries.find((entry) => entry.id === selected) || entries[0];
        nameEl.textContent = active.label;

        menu.innerHTML = '';
        entries.forEach((entry) => {
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.className = 'dropdown-item' + (entry.id === selected ? ' active' : '');
            a.href = '#';
            a.textContent = entry.label;
            a.addEventListener('click', (e) => {
                e.preventDefault();
                if (entry.id === selected) return;
                location.href = chatPageUrl(`?id=${entry.id}`);
            });
            li.appendChild(a);
            menu.appendChild(li);
        });
        const liHr = document.createElement('li');
        const hr = document.createElement('hr');
        hr.className = 'dropdown-divider';
        liHr.appendChild(hr);
        menu.appendChild(liHr);
        const liManage = document.createElement('li');
        const aManage = document.createElement('a');
        aManage.className = 'dropdown-item';
        aManage.href = '#';
        aManage.textContent = browser.i18n.getMessage('ScenarioManage');
        aManage.addEventListener('click', (e) => {
            e.preventDefault();
            /* the scenario page is one of the chat view's own pages now, so the
               rail keeps the chat group on screen */
            location.hash = '#view-chat/scenarios';
        });
        liManage.appendChild(aManage);
        menu.appendChild(liManage);

        wrap.dataset.ready = '1';
        /* hub.js shows the switcher on the composer only; flip immediately when
           the composer is already on screen (the first render races hub.js) —
           a chat page (skills / MCP / scenarios / runs) keeps the plain title */
        const view = document.querySelector('.view:not([hidden])');
        const onChatPage = view?.dataset.view === 'chat' && !!view.querySelector('.spane-hub:not([hidden])');
        if (view?.dataset.view === 'chat' && !onChatPage) {
            wrap.hidden = false;
            document.querySelector('.hub-bar__title')?.setAttribute('hidden', '');
        }
    }

    async function loadInitialConfigurations() {
        return new Promise((resolve) => {
            browser.storage.local.get(DB_KEY.chatTpaList, (sysp) => {
                const stored = sysp[DB_KEY.chatTpaList];
                const normalized = normalizeScenarioList(stored || [{
                    id: 1,
                    familyId: '1',
                    isVariant: false,
                    variantOf: '',
                    name: browser.i18n.getMessage("directorExample1_name"),
                    prompt: browser.i18n.getMessage("directorExample1_prompt"),
                    sample: browser.i18n.getMessage("directorExample1_sample"),
                    characters: [],
                    replyMode: 'single'
                }]);
                currentConfigurations = normalized.scenarios.length ? normalized.scenarios : [{
                    id: 1,
                    familyId: '1',
                    isVariant: false,
                    variantOf: '',
                    name: browser.i18n.getMessage("directorExample1_name"),
                    prompt: browser.i18n.getMessage("directorExample1_prompt"),
                    sample: browser.i18n.getMessage("directorExample1_sample"),
                    characters: [],
                    replyMode: 'single'
                }];

                if (!stored && currentConfigurations.length > 0) {
                    browser.storage.local.set({ [DB_KEY.chatTpaList]: currentConfigurations });
                }

                renderChatCategory();
                updateScenarioRuntimeNotice();
                resolve();
            });
        });
    }

    /**
     * React to scenario changes made while this page stays open — typically the
     * model saving one through save_chat_scenario (see the "Scenario Builder"
     * default Skill) — so the dropdown updates without a reload.
     * @param {Object} changes - Storage change payload
     * @param {string} area - Storage area name
     */
    function handleScenarioStorageChange(changes, area) {
        if (area !== 'local' || !changes[DB_KEY.chatTpaList]) return;
        browser.storage.local.get(DB_KEY.chatTpaList, (sysp) => {
            currentConfigurations = normalizeScenarioList(sysp[DB_KEY.chatTpaList] || []).scenarios;
            renderChatCategory();
            // A scenario edit can change its bound API / model kind; keep the
            // attachment button and input placeholder in sync right away.
            updateAttachmentAvailability();
            updateScenarioRuntimeNotice();
        });
    }

    await loadInitialConfigurations();

    const initialScenarioId = ccId || "0";
    const initialStorageKey = `chatHistory_${initialScenarioId}`;

    const loadHistory = () => {
        return new Promise((resolve) => {
            browser.storage.local.get(initialStorageKey, async (data) => {
                let scenarioData = data[initialStorageKey];
                if (!scenarioData?.history?.length) {
                    scenarioData = {
                        currentId: 0,
                        history: [{ id: 0, name: formatDateTime(Date.now()), records: [] }]
                    };
                    await browser.storage.local.set({ [initialStorageKey]: scenarioData });
                }

                if (!scenarioData.history.some(s => s.id === scenarioData.currentId)) {
                    scenarioData.currentId = scenarioData.history[0]?.id ?? 0;
                }

                // A search result in another scenario links back here with
                // ?session=<id>; it only wins when that session still exists.
                const requestedSessionId = parseInt(getQueryParam("session"), 10);
                const targetSessionId = Number.isFinite(requestedSessionId)
                    && scenarioData.history.some(s => s.id === requestedSessionId)
                    ? requestedSessionId
                    : scenarioData.currentId;

                await loadChatHistory(initialScenarioId, targetSessionId);
                updateChatRecordsList(scenarioData.history, targetSessionId);
                updateResendButtonVisibility();
                resolve();
            });
        });
    };

    // Read the MCP Apps rendering preference BEFORE the first history load: a
    // restored conversation mounts its views right there, so reading it later
    // (as refreshSkills() does) would let the default win and make the switch
    // look like it does nothing on reload. Same for the debug switch — it decides
    // whether a restored view gets its console mirrored.
    mcpAppAutoRender = await loadMcpAppAutoRender();
    mcpAppDebug = await loadMcpAppDebug();

    // The character-name display mode is a chat-page preference; read it before
    // the first history render so restored conversations show the right labels.
    try {
        const data = await browser.storage.local.get(DB_KEY.characterNameWithModel);
        characterNameWithModel = data[DB_KEY.characterNameWithModel] === true;
    } catch (e) {
        console.warn('[chat] could not read the character-name display preference:', e);
    }

    await loadHistory();
    await initializeModelSelection();

    /**
     * Populate the model dropdown for a given data source configuration
     * @param {Object} dsConfig - The data source config { service, apiUrl, apiKey, modelName }
     */
    async function populateModelList(dsConfig, { notify = false } = {}) {
        const modelListDiv = document.getElementById("modelList");
        const currentModelDisplay = document.getElementById("modelDropdown");
        if (modelListDiv) modelListDiv.textContent = "";

        const isImageEntry = dsConfig?.modelType === 'image';
        if (!dsConfig || (!dsConfig.apiUrl && !(isImageEntry && dsConfig.imageApiUrl))) {
            if (currentModelDisplay) currentModelDisplay.textContent = "--";
            return;
        }

        try {
            let models = [];
            if (isImageEntry) {
                // The text /models catalogue is the wrong list for image models:
                // use the provider's image catalogue (OpenRouter /images/models).
                const imageClient = getImageServiceInstance(dsConfig);
                const catalogue = await imageClient.getImageModels();
                models = catalogue.ids;
            } else {
                const serviceInstance = getService(
                    dsConfig.service,
                    dsConfig.apiUrl,
                    dsConfig.apiKey
                );
                models = await serviceInstance.getModels();
            }

            // Use current modelName if present in the list, otherwise use the first model
            if (models.length > 0) {
                if (dsConfig.modelName && models.includes(dsConfig.modelName)) {
                    currentModel = dsConfig.modelName;
                } else {
                    currentModel = models[0];
                }
                if (currentModelDisplay) currentModelDisplay.textContent = currentModel;
            } else {
                currentModel = dsConfig.modelName || "";
                if (currentModelDisplay) currentModelDisplay.textContent = currentModel || "--";
            }

            if (modelListDiv) {
                models.forEach(modelName => {
                    const listItem = document.createElement("li");
                    const link = document.createElement("a");
                    link.className = "dropdown-item";
                    link.href = "#";
                    link.textContent = modelName;
                    link.addEventListener("click", (e) => {
                        e.preventDefault();
                        if (currentModelDisplay) currentModelDisplay.textContent = modelName;
                        currentModel = modelName;
                    });
                    listItem.appendChild(link);
                    modelListDiv.appendChild(listItem);
                });
            }
        } catch (error) {
            console.error("Failed to populate model list:", error);
            currentModel = dsConfig.modelName || "";
            if (currentModelDisplay) currentModelDisplay.textContent = currentModel || "Error";
            /* a failed switch is the user's action and must be visible — the
               service is dead and messages against it would fail too. Startup
               stays quiet: the display shows the fallback and the send path
               reports its own error. */
            if (notify) {
                balert(`${browser.i18n.getMessage("modelListError") || "Failed to fetch the model list"}\n${error.message || error}`);
            }
        }
    }

    /**
     * Localised label for a data source. The stored `service` key stays the
     * canonical value (it is what historical data and call routing use); only
     * the text shown to the user changes.
     * @param {Object|string} config - Data source config or service key
     * @returns {string} Display label
     */
    function serviceDisplayName(config) {
        if (!config) return '';
        if (typeof config === 'string') {
            return providerLabel(config, (key) => browser.i18n.getMessage(key)) || config;
        }
        return apiEntryLabel(config, (key) => browser.i18n.getMessage(key))
            || providerLabel(config.service, (key) => browser.i18n.getMessage(key))
            || config.service || '';
    }

    /**
     * Switch the active data source and refresh the model list
     * @param {Object} dsConfig - The new data source configuration
     */
    async function switchService(dsConfig) {
        if (!dsConfig) return;
        currentServiceConfig = dsConfig;
        setRuntimeConfig(dsConfig);
        updateAttachmentAvailability();
        // Refresh the Skill capsule for the new data source (Skills also stay
        // available for image models).
        renderActiveSkillBar();
        await populateModelList(dsConfig, { notify: true });

        const serviceDropdown = document.getElementById("serviceDropdown");
        if (serviceDropdown) serviceDropdown.textContent = serviceDisplayName(dsConfig);
    }

    /**
     * Build the service selector dropdown from the dsList
     * @param {Array} dsList - Array of data source configuration objects
     * @param {Object} baseConfig - The base/default configuration
     */
    function buildServiceSelector(dsList, baseConfig) {
        const serviceSelectDiv = document.getElementById("serviceSelectDiv");
        const serviceList = document.getElementById("serviceList");
        if (!serviceSelectDiv || !serviceList) return;

        serviceList.textContent = "";

        // Build a combined list: the base config first, then dsList entries.
        // Several entries may share a provider type, so identity is the entry
        // id (never service+URL).
        const allServices = [];
        const seen = new Set();
        [baseConfig, ...dsList].forEach((item) => {
            const key = apiEntryId(item) || `${item.service}|${item.apiUrl}|${item.modelName}`;
            if (seen.has(key)) return;
            seen.add(key);
            allServices.push(item);
        });

        allServices.forEach((dsConfig, index) => {
            const listItem = document.createElement("li");
            const link = document.createElement("a");
            link.className = "dropdown-item";
            link.href = "#";
            link.textContent = serviceDisplayName(dsConfig) + (dsConfig.apiUrl ? " (" + dsConfig.apiUrl + ")" : "");
            link.addEventListener("click", (e) => {
                e.preventDefault();
                switchService(dsConfig);
            });
            listItem.appendChild(link);
            serviceList.appendChild(listItem);
        });

        serviceSelectDiv.style.display = "";
    }

    /**
     * Identity of the configuration the toolbar shows. Only provider fields are
     * part of it: saving an unrelated setting (insight temperature, the judge…)
     * writes `base` too and must not refetch every model list.
     * @param {Object} config - Base configuration
     * @param {Array} list - dsList entries
     * @returns {string} Stable signature
     */
    function providerSignature(config, list) {
        const fields = [config?.dsId, config?.service, config?.apiUrl, config?.imageApiUrl,
            config?.apiKey, config?.modelName, config?.modelType, config?.multimodal, config?.supportsTools];
        const entries = (Array.isArray(list) ? list : []).map((entry) => [
            entry?.id, entry?.service, entry?.apiUrl, entry?.imageApiUrl, entry?.apiKey,
            entry?.modelName, entry?.modelType, entry?.multimodal, entry?.supportsTools
        ].join('~'));
        return [...fields, entries.join('|')].join('§');
    }

    /**
     * Show or clear the "configure a provider first" notice. It is a single
     * bubble: the shell hosts Settings and Chat in one document, so saving a
     * provider has to remove it in place (it used to stay until the sidebar was
     * reopened).
     * @param {boolean} show - Whether a provider is still missing
     */
    function showConfigGuidance(show) {
        if (!show) {
            if (configGuidanceEl) {
                configGuidanceEl.remove();
                configGuidanceEl = null;
            }
            return;
        }
        if (configGuidanceEl?.isConnected) return;
        const guidanceMsg = `${browser.i18n.getMessage("apiConfigGuidance")} <a href="#" class="go-to-config">${browser.i18n.getMessage("goToConfig")}</a>`;
        configGuidanceEl = displayMessage(guidanceMsg, 'system-error-message');
    }

    /**
     * Re-read the provider configuration and refresh the toolbar when it really
     * changed. Debounced: one save writes both `base` and `dsList`, and the hub
     * keeps this page next to the settings view.
     * @returns {void}
     */
    function scheduleProviderRefresh() {
        if (modelRefreshTimer) clearTimeout(modelRefreshTimer);
        modelRefreshTimer = setTimeout(async () => {
            modelRefreshTimer = null;
            try {
                const data = await browser.storage.local.get([DB_KEY.base, DB_KEY.dsList]);
                const base = data[DB_KEY.base] || {};
                const list = Array.isArray(data[DB_KEY.dsList]) ? data[DB_KEY.dsList] : [];
                if (providerSignature(base, list) === lastProviderSignature) return;
                await initializeModelSelection();
            } catch (err) {
                console.warn('Failed to refresh the provider configuration:', err);
            }
        }, 150);
    }

    async function initializeModelSelection() {
        try {
            const runtimeConfig = await getRuntimeConfig();
            const dsList = runtimeConfig.dsList || [];
            dsListCache = dsList;
            judgeServiceCache = String(runtimeConfig.judgeService || '');
            updateScenarioRuntimeNotice();

            // Find the entry mirrored in `base` so the dropdown shows the same
            // identity as the provider list.
            const defaultEntry = dsList.find((d) => apiEntryId(d) === String(runtimeConfig.dsId || ''))
                || dsList.find((d) => d.service === runtimeConfig.service
                    && (!runtimeConfig.apiUrl || d.apiUrl === runtimeConfig.apiUrl)
                    && (!runtimeConfig.modelName || d.modelName === runtimeConfig.modelName))
                || dsList.find((d) => d.service === runtimeConfig.service);

            // Build the service selector with the base config and dsList
            const baseConfig = {
                id: defaultEntry ? apiEntryId(defaultEntry) : (runtimeConfig.dsId || null),
                service: runtimeConfig.service,
                apiUrl: runtimeConfig.apiUrl,
                imageApiUrl: runtimeConfig.imageApiUrl,
                imageDefaults: runtimeConfig.imageDefaults,
                apiKey: runtimeConfig.apiKey,
                modelName: runtimeConfig.modelName,
                modelType: runtimeConfig.modelType,
                multimodal: runtimeConfig.multimodal,
                supportsTools: runtimeConfig.supportsTools
            };
            currentServiceConfig = baseConfig;
            updateAttachmentAvailability();

            buildServiceSelector(dsList, baseConfig);

            const serviceDropdown = document.getElementById("serviceDropdown");
            if (serviceDropdown) serviceDropdown.textContent = serviceDisplayName(baseConfig) || "N/A";

            lastProviderSignature = providerSignature(runtimeConfig, dsList);
            showConfigGuidance(!runtimeConfig.apiUrl);

            await populateModelList(baseConfig);

        } catch (error) {
            console.error("Failed to initialize model selection:", error);
            const modelSelectDiv = document.getElementById("modelSelectDiv");
            if (modelSelectDiv) modelSelectDiv.style.display = "";
            const currentModelDisplay = document.getElementById("modelDropdown");
            if (currentModelDisplay) currentModelDisplay.textContent = "Error";
        }

        const modelSelectDiv = document.getElementById("modelSelectDiv");
        if (modelSelectDiv) modelSelectDiv.style.display = "";
    }

    refreshSkills().then(() => renderActiveSkillBar());
    // MCP tools register asynchronously (a dead server must not delay the first
    // render), so the automatic MCP Skills are derived again once registration
    // settles. Rebuilding them is local work only — no server is contacted.
    getMcpReady().then(() => refreshSkills()).then(() => syncActiveSkillAfterRefresh());
    // Keep the Skill list live: the model can create Skills at runtime through
    // the save_skill tool (see the "Page Builder" default Skill).
    browser.storage.onChanged.addListener(handleSkillStorageChange);
    // Adding / editing / removing an MCP server adds or removes its automatic
    // Skill. Nothing is stored, so there is nothing to clean up either.
    browser.storage.onChanged.addListener(handleMcpServersStorageChange);
    // The MCP App rendering preference can be changed on the Skills page while
    // this chat stays open (see §7.13).
    browser.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        if (changes[DB_KEY.mcpAppAutoRender]) {
            mcpAppAutoRender = changes[DB_KEY.mcpAppAutoRender].newValue !== false;
        }
        if (changes[DB_KEY.mcpAppDebug]) {
            mcpAppDebug = changes[DB_KEY.mcpAppDebug].newValue === true;
            // The switch also decides whether the diagnostics block is shown on
            // views that are *not* failing, so re-render what is on screen.
            for (const bridge of mcpAppBridges) {
                if (mcpAppDebug) {
                    renderAppDiagnostics(bridge);
                } else if (bridge.diagEl) {
                    bridge.diagEl.remove?.();
                    bridge.diagEl = null;
                }
            }
        }
    });
    // Same for chat scenarios created through save_chat_scenario.
    browser.storage.onChanged.addListener(handleScenarioStorageChange);
    // Hub drawer: the grouped session list mirrors every scenario's history.
    browser.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || document.body.dataset.hub !== '1') return;
        if (!Object.keys(changes).some(k => k.startsWith('chatHistory_'))) return;
        renderGroupedSessionList();
    });
    // The global judge is a local setting: a change in Settings must enable or
    // block roundtable scenarios without a page reload.
    browser.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes[DB_KEY.base]) return;
        judgeServiceCache = String(changes[DB_KEY.base].newValue?.judgeService || '');
        updateScenarioRuntimeNotice();
    });
    // The hub keeps Settings and Chat in one document (and a second window may
    // have the standalone options page): a provider saved there must reach the
    // toolbar and clear the "configure first" notice without a reload.
    browser.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        if (!changes[DB_KEY.base] && !changes[DB_KEY.dsList]) return;
        scheduleProviderRefresh();
    });
    // Show the pending cards: the clickable option list (ask_user_choice) and
    // the artifact confirmations (propose_artifact). Nothing is imported until
    // the user clicks Import on a card.
    browser.storage.onChanged.addListener(handleArtifactStorageChange);
    // Side-effect confirmation cards: a tool that writes data or calls an
    // external service waits here until the user answers.
    browser.storage.onChanged.addListener(handleToolConfirmStorageChange);
    // Learned notes of this scenario: reflect turns only propose them, so this
    // listener keeps the panel (and the injection state) in sync with storage.
    browser.storage.onChanged.addListener(handleLearnStorageChange);
    renderPendingCards();
    refreshLearnState();
    loadFishIconState();
});
