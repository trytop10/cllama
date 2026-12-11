import { i18n, DB_KEY, applyArtifact, isBuiltinArtifact, getRuntimeConfig } from '../js/cllama.js';
import { browser } from '../js/browser.mjs';
import { confirm } from '../js/dialog.mjs';
import { escapeHtml, getLanguageCode } from '../js/util.js';
import { buildScenarioItem, shareLocale } from '../js/share-export.mjs';
import { shareArtifact } from '../js/share-action.mjs';
import { SITE_BASE, siteKindUrl } from '../js/site-config.mjs';
import { countNameChars, nameMaxLength, nameTooLong } from '../js/name-limits.mjs';
import {
    normalizeCharacters,
    normalizeScenarioList,
    resolveScenario,
    scenarioMainOf,
    scenarioFamilyGroups,
    makeCharacterId,
    resolveJudgeEntry,
    normalizeRoundtableMaxSpeakers
} from '../js/scenario-roles.mjs';
import { REPLY_MODES, replyModeLabel, normalizeReplyMode } from '../js/reply-modes.mjs';
import { cfgIconButton } from '../js/list-icons.mjs';
import {
    ARTIFACT_MODEL_TYPE_DEFAULT,
    ARTIFACT_MODEL_TYPES,
    apiEntryId,
    apiEntryDisplay,
    apiEntriesForModelType,
    isArtifactDefaultModelType,
    modelTypeLabel,
    normalizeArtifactModelType,
    normalizeModelType,
    resolveApiEntry
} from '../js/api-providers.mjs';

document.addEventListener('DOMContentLoaded', async () => {
    // The hub embeds this page (body[data-hub="1"]); a reload there would leave the
    // unified interface, so the list simply re-renders instead.
    const isHubPage = () => document.body?.dataset.hub === '1';


    const configList = document.getElementById('sc-config-list');
    const addConfigModal = new bootstrap.Modal(document.getElementById('sc-addConfigModal'));
    const importPreviewModal = new bootstrap.Modal(document.getElementById('importPreviewModal'));
    const importPreviewName = document.getElementById('importPreviewName');
    const importPreviewPrompt = document.getElementById('importPreviewPrompt');
    const importPreviewSample = document.getElementById('importPreviewSample');
    const importPreviewSampleWrap = document.getElementById('importPreviewSampleWrap');
    const importPreviewSource = document.getElementById('importPreviewSource');
    const importPreviewConflict = document.getElementById('importPreviewConflict');
    const importPreviewOverwrite = document.getElementById('importPreviewOverwrite');
    const importPreviewError = document.getElementById('importPreviewError');
    const importPreviewConfirm = document.getElementById('importPreviewConfirm');
    const importPreviewCancel = document.getElementById('importPreviewCancel');
    const importPreviewCharacters = document.getElementById('importPreviewCharacters');
    const importPreviewCharactersWrap = document.getElementById('importPreviewCharactersWrap');
    const replyModeSelect = document.getElementById('scenarioReplyMode');
    const charactersSection = document.getElementById('charactersSection');
    const characterList = document.getElementById('characterList');
    const addCharacterBtn = document.getElementById('addCharacterBtn');
    const judgeRequirement = document.getElementById('judgeRequirement');
    const roundtableMaxSpeakersSection = document.getElementById('roundtableMaxSpeakersSection');
    const roundtableMaxSpeakersInput = document.getElementById('roundtableMaxSpeakers');
    const wordsRemaining = browser.i18n.getMessage("wordsRemaining");

    let configurations = [];
    let configurationsLoaded = false;
    let pendingImport = null;
    const parser = new DOMParser();
    const tr = (key) => browser.i18n.getMessage(key);
    let serviceEntries = []; // Configured LLM APIs available for binding
    let judgeService = ''; // Global default judge (base.judgeService)

    /** Fill the reply-mode select once. */
    function loadReplyModeOptions() {
        if (!replyModeSelect || replyModeSelect.options.length) return;
        REPLY_MODES.forEach((mode) => {
            replyModeSelect.add(new Option(replyModeLabel(mode.value, tr), mode.value));
        });
        replyModeSelect.value = 'single';
    }

    /** The judge entry currently configured, or null. */
    function currentJudgeEntry() {
        const entry = resolveJudgeEntry(serviceEntries, judgeService);
        return entry && normalizeModelType(entry.modelType) === 'decision' ? entry : null;
    }

    /** Toggle the roundtable judge warning and the save button state. */
    function updateJudgeRequirement() {
        if (!judgeRequirement) return;
        const needsJudge = replyModeSelect?.value === 'roundtable' && !currentJudgeEntry();
        judgeRequirement.classList.toggle('d-none', !needsJudge);
    }

    /** Characters only exist in compare/roundtable modes. */
    function updateCharactersVisibility() {
        if (!charactersSection) return;
        charactersSection.classList.toggle('d-none', (replyModeSelect?.value || 'single') === 'single');
    }

    /**
     * The roundtable cap belongs to the family's shared content. Show it when
     * this editor is actually about roundtable mode, or when the family already
     * has a roundtable variant (a compare main can carry the roundtable copy).
     * @returns {boolean} Whether the setting applies here
     */
    function roundtableCapApplies() {
        if ((replyModeSelect?.value || 'single') === 'roundtable') return true;
        const id = document.getElementById('aidId')?.value;
        const existing = configurations.find((item) => String(item.id) === String(id));
        const familyId = String(existing?.familyId || existing?.id || '');
        return configurations.some((item) =>
            String(item.familyId || item.id) === familyId
            && item.replyMode === 'roundtable'
        );
    }

    function updateRoundtableMaxSpeakersVisibility() {
        if (!roundtableMaxSpeakersSection) return;
        roundtableMaxSpeakersSection.classList.toggle('d-none', !roundtableCapApplies());
    }

    /**
     * Fill the model-type select once (labels are localised). The default option
     * means "use the default provider"; concrete types require choosing a model.
     */
    function loadModelTypeOptions() {
        const select = document.getElementById('scenarioModelType');
        if (!select || select.options.length) return;
        select.add(new Option(tr('apiUseDefaultProvider') || 'Same as default', ARTIFACT_MODEL_TYPE_DEFAULT));
        ARTIFACT_MODEL_TYPES.forEach((item) => {
            select.add(new Option(modelTypeLabel(item.value, tr), item.value));
        });
    }

    /**
     * Read the configured APIs so the binding dropdown can be filtered.
     */
    async function loadServiceConfig() {
        const config = await getRuntimeConfig();
        serviceEntries = Array.isArray(config?.dsList) ? config.dsList : [];
        judgeService = String(config?.judgeService || '');
    }

    /**
     * Rebuild the API dropdown for the selected model type.
     *
     * - "Same as default provider" keeps a single disabled option: no concrete
     *   model needs to be chosen.
     * - A concrete type lists only the configured APIs of that type and starts on
     *   "Please select model"; saving without a choice is rejected by the caller.
     * @param {string} [selectedId] - Binding to select
     */
    function rebuildServiceOptions(selectedId = '') {
        const select = document.getElementById('scenarioService');
        const typeSelect = document.getElementById('scenarioModelType');
        if (!select) return;

        select.innerHTML = '';
        if (isArtifactDefaultModelType(typeSelect?.value)) {
            select.add(new Option(tr('apiUseDefaultProvider') || 'Same as default', ''));
            select.disabled = true;
            return;
        }

        select.disabled = false;
        select.add(new Option(tr('artifactSelectModel') || 'Select a model', ''));
        apiEntriesForModelType(serviceEntries, typeSelect?.value).forEach((entry) => {
            select.add(new Option(apiEntryDisplay(entry, tr) || entry.service, apiEntryId(entry)));
        });

        if (selectedId) {
            // Keep a stored binding visible even when its entry is temporarily gone.
            const known = Array.from(select.options).some((opt) => opt.value === selectedId);
            if (!known) select.add(new Option(selectedId, selectedId));
        }
        select.value = selectedId || '';
    }

    /**
     * One-line description of an item's model type and bound API.
     * @param {Object} item - Scenario entry
     * @returns {string} Display text
     */
    function describeService(item) {
        if (isArtifactDefaultModelType(item?.modelType)) {
            return tr('apiUseDefaultProvider') || 'Same as default';
        }
        const type = modelTypeLabel(item?.modelType, tr);
        const entry = item?.dsService ? resolveApiEntry(serviceEntries, item.dsService) : null;
        const bound = entry ? apiEntryDisplay(entry, tr) : (item?.dsService || '');
        return bound ? `${type} · ${bound}` : type;
    }

    /**
     * Store or remove the local API binding.
     * @param {Object} target - Entry being saved
     * @param {string} dsService - Selected entry id ('' removes it)
     */
    function setServiceBinding(target, dsService) {
        if (dsService) target.dsService = dsService;
        else delete target.dsService;
    }

    /**
     * Setup character counters for input fields with maxlength attribute
     */
    function setupCharacterCounters() {
        document.querySelectorAll('#sc-name, #sc-prompt, #sample').forEach(input => {
            const counter = input.closest('.mb-3').querySelector('.character-counter');
            
            const updateCounter = () => {
                // Name cap depends on the script: 10 for CJK/Japanese, 50 for letters.
                const isName = input.id === 'sc-name';
                const max = isName ? nameMaxLength(input.value) : Number(input.getAttribute('maxlength'));
                const used = isName ? countNameChars(input.value) : input.value.length;
                const remaining = max - used;
                counter.textContent = `${wordsRemaining}：${remaining}`;
                counter.style.color = remaining < 10 ? '#dc3545' : '#6c757d';
            };
            
            input.addEventListener('input', updateCounter);
            updateCounter();
        });
    }
    /**
     * Options of the per-character model select. Empty means "inherit the
     * scenario model"; only text/decision entries are offered (image/video
     * models cannot host a persona).
     * @param {string} selectedId - Currently bound entry id
     * @returns {string} HTML options
     */
    function characterModelOptions(selectedId) {
        const options = [`<option value="">${escapeHtml(tr('characterInheritModel') || 'Inherit scenario model')}</option>`];
        serviceEntries
            .filter((entry) => {
                const type = normalizeModelType(entry.modelType);
                return type === 'text' || type === 'decision';
            })
            .forEach((entry) => {
                const id = apiEntryId(entry);
                options.push(`<option value="${escapeHtml(id)}"${id === selectedId ? ' selected' : ''}>${escapeHtml(apiEntryDisplay(entry, tr) || entry.service)}</option>`);
            });
        return options.join('');
    }

    /**
     * Append one editable character row.
     * @param {Object} [character] - Existing character (or empty for a new one)
     */
    function addCharacterRow(character = {}) {
        if (!characterList) return;
        const id = String(character.id || makeCharacterId());
        const row = document.createElement('div');
        row.className = 'character-row border rounded p-2 mb-2';
        row.dataset.characterRow = '1';
        row.innerHTML = `
            <input type="hidden" data-field="id" value="${escapeHtml(id)}">
            <div class="row g-2">
                <div class="col-sm-7">
                    <label class="form-label small mb-0">${escapeHtml(tr('characterNameLabel') || 'Name')}</label>
                    <input class="form-control form-control-sm" data-field="name" maxlength="100" value="${escapeHtml(character.name || '')}">
                </div>
                <div class="col-sm-5">
                    <label class="form-label small mb-0">${escapeHtml(tr('characterModelLabel') || 'Model')}</label>
                    <select class="form-select form-select-sm" data-field="dsService">${characterModelOptions(character.dsService || '')}</select>
                </div>
                <div class="col-12">
                    <label class="form-label small mb-0">${escapeHtml(tr('characterPromptLabel') || 'Character prompt')}</label>
                    <textarea class="form-control form-control-sm" data-field="prompt" rows="3">${escapeHtml(character.prompt || '')}</textarea>
                </div>
            </div>
            <div class="text-end mt-1">
                <button type="button" class="btn btn-sm btn-outline-danger" data-remove>${escapeHtml(tr('removeCharacter') || 'Remove')}</button>
            </div>`;
        row.querySelector('[data-remove]')?.addEventListener('click', () => row.remove());
        characterList.appendChild(row);
    }

    /** Replace the editor's character list. */
    function renderCharacters(characters = []) {
        if (!characterList) return;
        characterList.innerHTML = '';
        (Array.isArray(characters) ? characters : []).forEach((character) => addCharacterRow(character));
    }

    /**
     * Read + validate the character rows.
     * @returns {Array<Object>|null} Normalized characters, or null on error
     */
    function readCharacters() {
        const rows = characterList
            ? Array.from(characterList.querySelectorAll('[data-character-row]'))
            : [];
        const raw = rows.map((row) => ({
            id: row.querySelector('[data-field="id"]')?.value || '',
            name: row.querySelector('[data-field="name"]')?.value || '',
            prompt: row.querySelector('[data-field="prompt"]')?.value || '',
            dsService: row.querySelector('[data-field="dsService"]')?.value || ''
        }));
        const normalized = normalizeCharacters(raw);
        if (!normalized.ok) {
            alert(normalized.errors[0]?.message || 'Invalid character.');
            return null;
        }
        return normalized.characters;
    }



    /**
     * Save configuration handler
     */
    document.getElementById('sc-save-config-btn').addEventListener('click', async () => {
        const aidId = document.getElementById("aidId").value.trim() * 1;
        const name = document.getElementById('sc-name').value.trim();
        const prompt = document.getElementById('sc-prompt').value.trim();
        const sample = document.getElementById('sample').value.trim();
        const modelType = normalizeArtifactModelType(document.getElementById('scenarioModelType').value);
        const dsService = (document.getElementById('scenarioService').value || '').trim();
        const characters = readCharacters();
        if (!characters) return;

        // A concrete model type requires a matching configured API; otherwise the
        // scenario would silently run on an unrelated default provider.
        if (!isArtifactDefaultModelType(modelType) && !dsService) {
            alert(tr('artifactSelectModelError') || 'Select a model before saving.');
            return;
        }
        const binding = isArtifactDefaultModelType(modelType) ? '' : dsService;

        if (!(name.length > 0 && prompt.length > 1)) {
            alert(browser.i18n.getMessage("requiredError"));
            return;
        }
        if (nameTooLong(name)) {
            alert(browser.i18n.getMessage("nameLimitError") ||
                `Name is too long: use at most ${nameMaxLength(name)} characters.`);
            return;
        }

        const existing = aidId > 0
            ? configurations.find((item) => String(item.id) === String(aidId))
            : null;
        if (existing?.isVariant) {
            alert(tr('variantReadOnly') || 'Edit the main scenario to change this variant.');
            return;
        }
        // The mode is fixed at creation: a single-character scenario cannot gain
        // characters (that would silently turn it into compare), and a
        // multi-character scenario cannot lose all of them.
        if (existing?.replyMode === 'single' && characters.length > 0) {
            alert(tr('singleCannotAddCharacters') || 'Create a new scenario to use characters.');
            return;
        }
        if (existing && existing.replyMode !== 'single' && characters.length === 0) {
            alert(tr('scenarioNeedsCharacter') || 'A multi-character scenario needs at least one character.');
            return;
        }

        // The mode is chosen when the scenario is created and never switched in
        // a chat. Editing a scenario keeps its original mode; use "duplicate"
        // to get the other mode.
        const requestedMode = replyModeSelect?.value || 'single';
        if (!existing && characters.length === 0 && requestedMode !== 'single') {
            alert(tr('scenarioNeedsCharacter') || 'Add at least one character before choosing this mode.');
            return;
        }
        if (!existing && characters.length > 0 && requestedMode === 'single') {
            alert(tr('scenarioNeedsCharacter') || 'Add at least one character before choosing this mode.');
            return;
        }
        const replyMode = existing
            ? existing.replyMode
            : normalizeReplyMode(requestedMode, { hasCharacters: characters.length > 0 });
        if (!existing && characters.length > 0 && replyMode === 'single') {
            alert(tr('scenarioNeedsCharacter') || 'Add at least one character before choosing this mode.');
            return;
        }
        if (characters.length > 0 && (normalizeModelType(modelType) === 'image' || normalizeModelType(modelType) === 'video')) {
            alert(tr('characterModelType') || 'A scenario with characters must use a text or decision model.');
            return;
        }
        if (replyMode === 'roundtable' && !currentJudgeEntry()) {
            alert(tr('judgeRequiredForRoundtable') || 'Configure a default judge model first.');
            return;
        }

        if (existing) {
            existing.name = name;
            existing.prompt = prompt;
            existing.sample = sample || "";
            existing.modelType = modelType;
            existing.characters = characters;
            if (characters.length > 0) {
                existing.roundtableMaxSpeakers = normalizeRoundtableMaxSpeakers(roundtableMaxSpeakersInput?.value);
            } else {
                delete existing.roundtableMaxSpeakers;
            }
            setServiceBinding(existing, binding);
        } else {
            const acId = Date.now();
            const data = {
                id: acId,
                familyId: String(acId),
                isVariant: false,
                variantOf: '',
                name,
                prompt,
                sample,
                modelType,
                replyMode,
                characters
            };
            if (characters.length > 0) {
                data.roundtableMaxSpeakers = normalizeRoundtableMaxSpeakers(roundtableMaxSpeakersInput?.value);
            }
            setServiceBinding(data, binding);
            configurations.push(data);
        }

        await browser.storage.local.set({ [DB_KEY.chatTpaList]: configurations });
        addConfigModal.hide();
        resetForm();
        refreshList();
    });

    /**
     * Reset form fields and counters
     */
    function resetForm() {
        document.getElementById('sc-add-config-form').reset();
        document.querySelectorAll('.character-counter').forEach(c => c.textContent = '');
        if (characterList) characterList.innerHTML = '';
        if (replyModeSelect) {
            replyModeSelect.value = 'single';
            replyModeSelect.disabled = false;
        }
        if (roundtableMaxSpeakersInput) {
            roundtableMaxSpeakersInput.value = String(normalizeRoundtableMaxSpeakers(undefined));
        }
        updateJudgeRequirement();
        updateCharactersVisibility();
        updateRoundtableMaxSpeakersVisibility();
    }

    /**
     * Initialize add configuration modal
     */
    document.getElementById('sc-add-config-btn').addEventListener('click', () => {
        resetForm();
        document.getElementById("aidId").value = "";
        const typeSelect = document.getElementById('scenarioModelType');
        if (typeSelect) typeSelect.value = ARTIFACT_MODEL_TYPE_DEFAULT;
        if (replyModeSelect) {
            replyModeSelect.disabled = false;
            replyModeSelect.value = 'single';
        }
        renderCharacters([]);
        rebuildServiceOptions('');
        updateJudgeRequirement();
        addConfigModal.show();
        setTimeout(setupCharacterCounters, 100);
    });

    // The API list depends on the model type: switching it clears an incompatible
    // binding instead of leaving one the user cannot see.
    document.getElementById('scenarioModelType').addEventListener('change', () => {
        rebuildServiceOptions('');
    });

    replyModeSelect?.addEventListener('change', () => {
        updateJudgeRequirement();
        updateCharactersVisibility();
        updateRoundtableMaxSpeakersVisibility();
    });
    addCharacterBtn?.addEventListener('click', () => addCharacterRow());

    /** Resolve a scenario (variant -> main content) for display. */
    function resolvedOf(item) {
        return resolveScenario(item, configurations, { translate: tr }) || item;
    }

    /** Rebuild the list in place inside the hub, or reload the standalone page. */
    function refreshList() {
        if (isHubPage()) renderConfigList();
        else window.location.reload();
    }

    /** Persist configurations and rebuild the list (cards are cheap to rebuild). */
    async function saveAndReload() {
        await browser.storage.local.set({ [DB_KEY.chatTpaList]: configurations });
        refreshList();
    }

    /** Remove a scenario and (optionally) its family variants + histories. */
    async function deleteScenario(item) {
        const main = item.isVariant ? scenarioMainOf(item, configurations) : item;
        const familyId = String(item.familyId || item.id);
        const variants = configurations.filter((entry) => entry.isVariant && String(entry.familyId) === familyId);
        let remove = [item];
        if (!item.isVariant && variants.length) {
            const ok = await confirm(tr('deleteMainWithVariants') || `Delete this main scenario and its ${variants.length} variant(s)?`);
            if (!ok) return;
            remove = [item, ...variants];
        } else if (item.isVariant && main) {
            remove = [item];
        }
        const ids = new Set(remove.map((entry) => String(entry.id)));
        configurations = configurations.filter((entry) => !ids.has(String(entry.id)));
        await browser.storage.local.set({ [DB_KEY.chatTpaList]: configurations });
        await Promise.all(Array.from(ids).map((id) => browser.storage.local.remove(`chatHistory_${id}`)));
        refreshList();
    }

    /** Create the other-mode variant of a family. */
    async function duplicateScenario(item, targetMode) {
        const main = item.isVariant ? scenarioMainOf(item, configurations) : item;
        if (!main) return;
        const familyId = String(main.familyId || main.id);
        const family = configurations.filter((entry) => String(entry.familyId || entry.id) === familyId);
        if (family.some((entry) => entry.replyMode === targetMode)) {
            alert(tr('variantAlreadyExists') || 'This mode already exists in the family.');
            return;
        }
        if (targetMode === 'roundtable' && !currentJudgeEntry()) {
            alert(tr('judgeRequiredForRoundtable') || 'Configure a default judge model first.');
            return;
        }
        const id = Date.now();
        configurations.push({
            id,
            familyId,
            isVariant: true,
            variantOf: main.id,
            replyMode: targetMode
        });
        await saveAndReload();
    }

    /** Open the editor for a scenario (variants open their main). */
    function openEditor(item) {
        const target = item.isVariant ? scenarioMainOf(item, configurations) : item;
        if (!target) return;
        resetForm();
        document.getElementById('aidId').value = target.id;
        document.getElementById('sc-name').value = target.name || '';
        document.getElementById('sc-prompt').value = target.prompt || '';
        document.getElementById('sample').value = target.sample || '';
        const typeSelect = document.getElementById('scenarioModelType');
        if (typeSelect) typeSelect.value = normalizeArtifactModelType(target.modelType);
        rebuildServiceOptions(target.dsService || '');
        if (replyModeSelect) {
            replyModeSelect.value = target.replyMode || 'single';
            replyModeSelect.disabled = true; // mode is fixed after creation
        }
        renderCharacters(target.characters || []);
        if (roundtableMaxSpeakersInput) {
            roundtableMaxSpeakersInput.value = String(normalizeRoundtableMaxSpeakers(target.roundtableMaxSpeakers));
        }
        updateJudgeRequirement();
        updateCharactersVisibility();
        updateRoundtableMaxSpeakersVisibility();
        addConfigModal.show();
        setTimeout(setupCharacterCounters, 100);
    }

    function appendConfigItem(item, container = configList) {
        const resolved = resolvedOf(item);
        const itemStr = createItemHTML(item, resolved);
        const doc = parser.parseFromString(itemStr, 'text/html').body.firstElementChild?.cloneNode(true);
        if (!doc) return;

        doc.querySelector('.cfg-delete-btn')?.addEventListener('click', () => deleteScenario(item));
        doc.querySelector('.cfg-share-btn')?.addEventListener('click', () => {
            const locale = shareLocale(getLanguageCode());
            shareArtifact(buildScenarioItem(resolved, locale), { kind: 'scenario', entry: resolved, locale });
        });
        doc.querySelector('.cfg-edit-btn')?.addEventListener('click', () => openEditor(item));
        const duplicateBtn = doc.querySelector('.cfg-duplicate-btn');
        duplicateBtn?.addEventListener('click', () => {
            const mode = duplicateBtn.dataset.mode || '';
            if (mode) duplicateScenario(item, mode);
        });

        container.appendChild(doc);
    }

    /**
     * Render the scenario list grouped by family. A family with several modes
     * (main + variants) gets one bordered section, so the main card and its
     * read-only mode copies are always adjacent instead of being separated by
     * unrelated scenarios in storage order.
     */
    function renderConfigList() {
        configList.innerHTML = '';
        if (!configurations.length) {
            const empty = document.createElement('div');
            empty.className = 'cfg-empty';
            empty.textContent = tr('scenarioListEmpty') || 'No chat scenarios yet.';
            configList.appendChild(empty);
            return;
        }
        const groups = scenarioFamilyGroups(configurations, { translate: tr });
        groups.forEach((group) => {
            const items = Array.isArray(group.items) ? group.items : [];
            if (items.length <= 1) {
                items.forEach((item) => appendConfigItem(item));
                return;
            }
            // One frame keeps the main scenario and its read-only copies together.
            // The main card already carries the family name, so the frame itself
            // stays unlabelled on screen and only names the group for screen
            // readers (a visible heading would repeat the main card's title).
            const section = document.createElement('div');
            section.className = 'scenario-family';
            section.setAttribute('role', 'group');
            section.setAttribute('aria-label', group.label);
            configList.appendChild(section);
            items.forEach((item) => appendConfigItem(item, section));
        });
    }

    /**
     * One quiet pill (mode, role count, warning) used on the scenario cards.
     * @param {string} modifier - Extra class such as "cfg-chip--accent"
     * @param {string} text - Visible text
     * @returns {string} Markup
     */
    function cfgChip(modifier, text) {
        return `<span class="cfg-chip${modifier ? ` ${modifier}` : ''}">${escapeHtml(text)}</span>`;
    }

    /**
     * Compact row for a read-only mode copy. Content and model live on the
     * main scenario, so the only action here is deleting the copy; the main
     * card (in the same family section) owns editing.
     */
    function createVariantHTML(item, resolved) {
        const modeLabel = replyModeLabel(resolved.replyMode, tr);
        const displayName = resolved.displayName || resolved.name || String(item.id);
        const broken = resolved.missingMain === true;
        const brokenText = tr('variantMissingMain') || 'Its main scenario no longer exists.';
        const note = broken
            ? `<span class="sc-variant-note">${escapeHtml(brokenText)}</span>`
            : cfgChip('', tr('variantBadge') || 'Variant');
        // A roundtable copy cannot run before a judge model exists; the whole
        // family would look usable while this one copy silently refuses to send.
        const needsJudge = (resolved.replyMode || 'single') === 'roundtable' && !currentJudgeEntry();
        return `
            <div class="cfg-item" id="sp_${item.id}">
                <div class="sc-variant${broken ? ' sc-variant--broken' : ''}" title="${escapeHtml(broken ? brokenText : displayName)}">
                    <span class="sc-variant-mode">${escapeHtml(modeLabel)}</span>
                    ${note}
                    ${needsJudge ? cfgChip('cfg-chip--warn', tr('needsJudge') || 'Judge model missing') : ''}
                    ${cfgIconButton('cfg-icon-btn--danger cfg-delete-btn', 'trash', tr('delete') || 'Delete')}
                </div>
            </div>
        `;
    }

    function createItemHTML(item, resolved) {
        if (item.isVariant) return createVariantHTML(item, resolved);
        const sample = resolved.sample || '';
        const displayName = resolved.displayName || resolved.name || String(item.id);
        const mode = resolved.replyMode || 'single';
        const characters = Array.isArray(resolved.characters) ? resolved.characters : [];
        const family = configurations.filter((entry) => String(entry.familyId || entry.id) === String(item.familyId || item.id));
        const usedModes = new Set(family.map((entry) => entry.replyMode));
        const targetMode = characters.length
            ? REPLY_MODES.find((entry) =>
                entry.value !== 'single'
                && entry.value !== mode
                && !usedModes.has(entry.value)
            )
            : null;

        // Badges answer "which shape of scenario is this?" at a glance; the
        // default single-character mode is the norm, so it stays unlabelled.
        const badges = [];
        if (family.length > 1) badges.push(cfgChip('cfg-chip--accent', tr('mainScenarioBadge') || 'Main'));
        if (mode !== 'single') badges.push(cfgChip('', replyModeLabel(mode, tr)));

        // Meta chips carry facts that are not visible anywhere else on the card:
        // how many characters speak, and a roundtable that cannot run yet.
        const chips = [];
        if (characters.length) {
            chips.push(cfgChip('', (tr('scenarioCharacterCount') || '{count} characters')
                .replace('{count}', String(characters.length))));
        }
        if (mode === 'roundtable' && !currentJudgeEntry()) {
            chips.push(cfgChip('cfg-chip--warn', tr('needsJudge') || 'Judge model missing'));
        }

        const shareButton = isBuiltinArtifact('scenario', resolved)
            ? ''
            : cfgIconButton('cfg-share-btn', 'share', tr('shareToWebsite') || 'Share to website');
        const duplicateButton = targetMode
            ? cfgIconButton(
                'cfg-duplicate-btn',
                'copy',
                (tr('duplicateAsMode') || 'Duplicate as {mode}').replace('{mode}', replyModeLabel(targetMode.value, tr)),
                ` data-mode="${targetMode.value}"`
            )
            : '';
        const editButton = cfgIconButton('cfg-edit-btn', 'pencil', tr('edit') || 'Edit');
        const deleteButton = cfgIconButton('cfg-icon-btn--danger cfg-delete-btn', 'trash', tr('delete') || 'Delete');

        return `
            <div class="cfg-item" id="sp_${item.id}">
                <article class="config-card card cfg-card">
                    <div class="card-body">
                        <div class="cfg-head">
                            <div class="cfg-heading">
                                <div class="card-title cfg-name">${escapeHtml(displayName)}</div>
                                ${badges.join('')}
                            </div>
                            <div class="cfg-actions">${shareButton}${duplicateButton}${editButton}${deleteButton}</div>
                        </div>
                        <div class="cfg-meta">
                            <span class="cfg-meta-service">${escapeHtml(describeService(resolved))}</span>
                            ${chips.join('')}
                        </div>
                        <p class="cfg-prompt">${escapeHtml(resolved.prompt || '')}</p>
                        ${sample ? `<div class="sc-card-sample">
                            <span class="sc-card-sample-label">${escapeHtml(tr('inputSample') || 'Sample')}</span>
                            <span class="sc-card-sample-text">${escapeHtml(sample)}</span>
                        </div>` : ''}
                    </div>
                </article>
            </div>
        `;
    }

    // Model types / API options must exist before the first card is rendered.
    loadModelTypeOptions();
    loadReplyModeOptions();
    await loadServiceConfig();

    /**
     * Load configurations from storage. The promise lets the import preview
     * check for name conflicts before it is shown.
     */
    const configurationsReady = new Promise((resolve) => {
        browser.storage.local.get(DB_KEY.chatTpaList, (sysp) => {
            const normalized = normalizeScenarioList(sysp[DB_KEY.chatTpaList] || []);
            configurations = normalized.scenarios;
            configurationsLoaded = true;
            renderConfigList();
            resolve();
        });
    });

    // The cards name the bound provider/model and warn when a roundtable has no
    // judge, so a change made in the settings panes must reach this list.
    browser.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !configurationsLoaded) return;
        if (!changes[DB_KEY.base] && !changes[DB_KEY.dsList]) return;
        loadServiceConfig().then(() => renderConfigList());
    });

    i18n();

    const msg = (key, fallback) => browser.i18n.getMessage(key) || fallback;

    /**
     * Setup the "import" button: open the new content library (scenario list),
     * not the legacy /aidir.html page.
     */
    const importButton = document.getElementById("sc-b-import");
    const siteLocale = getLanguageCode().replace('zh_Hant', 'zh_TW');
    const siteImportUrl = siteKindUrl('scenario', siteLocale);
    importButton.setAttribute("href", siteImportUrl);
    importButton.addEventListener('click', async (e) => {
        e.preventDefault();
        // Navigate the current tab instead of creating a new one: a side panel
        // is bound to the tab and would otherwise look "closed" on the new tab.
        try {
            const tabs = await browser.tabs.query({ active: true, currentWindow: true });
            if (tabs?.[0]?.id) {
                await browser.tabs.update(tabs[0].id, { url: siteImportUrl });
            } else {
                browser.tabs.create({ url: siteImportUrl });
            }
        } catch (_) {
            browser.tabs.create({ url: siteImportUrl });
        }
    });

    /**
     * Legacy bridge for the old /aidir.html page: show the same preview instead
     * of writing straight into chatTpaList.
     */
    browser.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'cllama.showPendingImport' && request.pending) {
            if (document.visibilityState !== 'visible') return false;
            if ((request.pending.item?.kind || request.pending.kind) !== 'scenario') return false;
            configurationsReady.then(() => {
                showImportPreview(request.pending);
                sendResponse({ shown: true });
            });
            return true;
        }
        if (request.action === "callImportAIdirPrompt") {
            const d = request.data || {};
            const item = {
                name: String(d.name || '').trim(),
                prompt: String(d.prompt || '').trim(),
                sample: String(d.sample || '').trim(),
                modelType: d.modelType,
                title: String(d.name || '').trim()
            };
            configurationsReady.then(() => {
                if (!item.name || !item.prompt) {
                    sendResponse({ success: false, error: 'invalid' });
                    return;
                }
                showImportPreview({
                    id: `legacy-${Date.now()}`,
                    item,
                    source: { pageUrl: SITE_BASE + '/', tabId: null },
                    tabId: null
                });
                sendResponse({ success: true, status: 'preview' });
            });
            return true;
        }
        return false;
    });

    // A new website import arrives as a pending record + ?import=<id>.
    configurationsReady.then(async () => {
        const wanted = new URLSearchParams(window.location.search).get('import');
        if (!wanted) return;
        const data = await browser.storage.local.get(DB_KEY.pendingScenarioImport);
        const pending = data[DB_KEY.pendingScenarioImport];
        if (!pending || pending.status !== 'pending') return;
        if (String(pending.id) !== String(wanted)) return;
        showImportPreview(pending);
    });
  
    /**
     * Show one pending scenario import. Nothing is written here; the user must
     * still click the confirm button.
     * @param {Object} pending - { id, item, source, tabId }
     */
    function showImportPreview(pending) {
        if (!pending || !pending.item) return;
        pendingImport = pending;
        const item = pending.item;
        importPreviewName.textContent = item.name;
        importPreviewPrompt.textContent = item.prompt;
        importPreviewSample.textContent = item.sample || '';
        importPreviewSampleWrap.classList.toggle('d-none', !item.sample);
        const characters = Array.isArray(item.characters) ? item.characters : [];
        if (importPreviewCharactersWrap) {
            importPreviewCharactersWrap.classList.toggle('d-none', characters.length === 0);
        }
        if (importPreviewCharacters) {
            importPreviewCharacters.innerHTML = characters.map((character) => `
                <div class="mb-2">
                    <div class="fw-semibold">${escapeHtml(character.name || '')}</div>
                    <pre class="import-preview-pre">${escapeHtml(character.prompt || '')}</pre>
                </div>
            `).join('');
        }
        importPreviewError.classList.add('d-none');
        importPreviewError.textContent = '';
        importPreviewOverwrite.checked = false;

        const hasConflict = configurations.some(
            (it) => String(it?.name || '').trim().toLowerCase() === String(item.name || '').trim().toLowerCase()
        );
        importPreviewConflict.classList.toggle('d-none', !hasConflict);

        const sourceUrl = pending.source?.pageUrl || '';
        if (sourceUrl) {
            importPreviewSource.href = sourceUrl;
            importPreviewSource.textContent = sourceUrl;
        } else {
            importPreviewSource.removeAttribute('href');
            importPreviewSource.textContent = item.title || item.name;
        }
        importPreviewModal.show();
    }

    async function finishPendingImport(ok, status) {
        if (!pendingImport) return;
        const current = pendingImport;
        pendingImport = null;
        await browser.storage.local.remove(DB_KEY.pendingScenarioImport);
        try {
            browser.runtime.sendMessage({
                action: 'cllama.importConfirmed',
                importId: current.id,
                tabId: current.tabId,
                ok,
                status
            }, () => { void browser.runtime.lastError; });
        } catch (_) {
            // The website tab may be gone; the local import is already done.
        }
    }

    importPreviewConfirm.addEventListener('click', async () => {
        if (!pendingImport) return;
        importPreviewConfirm.disabled = true;
        importPreviewError.classList.add('d-none');
        try {
            const res = await applyArtifact('scenario', {
                name: pendingImport.item.name,
                prompt: pendingImport.item.prompt,
                sample: pendingImport.item.sample || '',
                modelType: pendingImport.item.modelType,
                replyMode: pendingImport.item.replyMode,
                characters: pendingImport.item.characters || []
            }, { overwrite: importPreviewOverwrite.checked });
            if (!res.ok) {
                importPreviewError.textContent = res.error === 'exists'
                    ? msg('shareImportConflict', 'A scenario with this name already exists. Tick “overwrite” to replace it.')
                    : res.error === 'needsJudge'
                        ? msg('judgeModelMissing', 'Configure a default judge model first.')
                        : (res.message || msg('shareImportFail', 'Import failed.'));
                importPreviewError.classList.remove('d-none');
                if (res.error === 'exists') importPreviewConflict.classList.remove('d-none');
                return;
            }
            await finishPendingImport(true, res.action || 'created');
            importPreviewModal.hide();
            if (isHubPage()) renderConfigList();
            else window.location.replace('aidirector.html');
        } catch (err) {
            importPreviewError.textContent = String(err?.message || err);
            importPreviewError.classList.remove('d-none');
        } finally {
            importPreviewConfirm.disabled = false;
        }
    });

    importPreviewCancel.addEventListener('click', async () => {
        await finishPendingImport(false, 'cancelled');
        importPreviewModal.hide();
        if (new URLSearchParams(window.location.search).get('import')) {
            if (isHubPage()) renderConfigList();
            else window.location.replace('aidirector.html');
        }
    });
});