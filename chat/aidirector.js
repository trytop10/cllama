import { i18n, DB_KEY, applyArtifact, isBuiltinArtifact, getRuntimeConfig } from '../js/cllama.js';
import { browser } from '../js/browser.mjs';
import { escapeHtml, getLanguageCode, replaceElementContent } from '../js/util.js';
import { buildScenarioItem, shareLocale } from '../js/share-export.mjs';
import { shareArtifact } from '../js/share-action.mjs';
import { SITE_BASE, siteKindUrl } from '../js/site-config.mjs';
import { countNameChars, nameMaxLength, nameTooLong } from '../js/name-limits.mjs';
import {
    ARTIFACT_MODEL_TYPE_DEFAULT,
    ARTIFACT_MODEL_TYPES,
    apiEntryId,
    apiEntryDisplay,
    apiEntriesForModelType,
    isArtifactDefaultModelType,
    modelTypeLabel,
    normalizeArtifactModelType,
    resolveApiEntry
} from '../js/api-providers.mjs';

document.addEventListener('DOMContentLoaded', async () => {

    const configList = document.getElementById('config-list');
    const addConfigModal = new bootstrap.Modal(document.getElementById('addConfigModal'));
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
    const wordsRemaining = browser.i18n.getMessage("wordsRemaining");

    let configurations = [];
    let pendingImport = null;
    const parser = new DOMParser();
    const tr = (key) => browser.i18n.getMessage(key);
    let serviceEntries = []; // Configured LLM APIs available for binding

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
        document.querySelectorAll('#name, #prompt, #sample').forEach(input => {
            const counter = input.closest('.mb-3').querySelector('.character-counter');
            
            const updateCounter = () => {
                // Name cap depends on the script: 10 for CJK/Japanese, 50 for letters.
                const isName = input.id === 'name';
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
     * Save configuration handler
     */
    document.getElementById('save-config-btn').addEventListener('click', () => {
        const aidId = document.getElementById("aidId").value.trim() * 1;
        const name = document.getElementById('name').value.trim();
        const prompt = document.getElementById('prompt').value.trim();
        const sample = document.getElementById('sample').value.trim();
        const modelType = normalizeArtifactModelType(document.getElementById('scenarioModelType').value);
        const dsService = (document.getElementById('scenarioService').value || '').trim();

        // A concrete model type requires a matching configured API; otherwise the
        // scenario would silently run on an unrelated default provider.
        if (!isArtifactDefaultModelType(modelType) && !dsService) {
            alert(tr('artifactSelectModelError') || 'Select a model before saving.');
            return;
        }
        const binding = isArtifactDefaultModelType(modelType) ? '' : dsService;
        
        if (name.length > 0 && prompt.length > 1) {
            if (nameTooLong(name)) {
                alert(browser.i18n.getMessage("nameLimitError") ||
                    `Name is too long: use at most ${nameMaxLength(name)} characters.`);
                return;
            }
            if (aidId > 0) {
                // Update existing configuration
                const data = configurations.find(it => it.id === aidId);
                if (data) {
                    data.name = name;
                    data.prompt = prompt;
                    data.sample = sample || "";
                    data.modelType = modelType;
                    setServiceBinding(data, binding);
                    
                    const targetDom = document.getElementById("sp_" + aidId);
                    if (targetDom) {
                        targetDom.querySelector(".card-title").innerText = name;
                        replaceElementContent(targetDom.querySelector(".card-text"), prompt);
                        targetDom.querySelector(".card-sample").innerText = sample;
                        const service = targetDom.querySelector(".card-service");
                        if (service) service.textContent = describeService(data);
                    }
                } else {
                    alert(browser.i18n.getMessage("noUpdateDataError"));
                }
            } else {
                // Create new configuration
                const acId = Date.now();
                const data = { id: acId, name, prompt, sample, modelType };
                setServiceBinding(data, binding);
                configurations.push(data);
                appendConfigItem(data);
            }
            
            browser.storage.local.set({ [DB_KEY.chatTpaList]: configurations });
            addConfigModal.hide();
            resetForm();
        } else {
            alert(browser.i18n.getMessage("requiredError"));
        }
    });

    /**
     * Reset form fields and counters
     */
    function resetForm() {
        document.getElementById('add-config-form').reset();
        document.querySelectorAll('.character-counter').forEach(c => c.textContent = '');
    }

    /**
     * Initialize add configuration modal
     */
    document.getElementById('add-config-btn').addEventListener('click', () => {
        resetForm();
        document.getElementById("aidId").value = "";
        const typeSelect = document.getElementById('scenarioModelType');
        if (typeSelect) typeSelect.value = ARTIFACT_MODEL_TYPE_DEFAULT;
        rebuildServiceOptions('');
        addConfigModal.show();
        setTimeout(setupCharacterCounters, 100);
    });

    // The API list depends on the model type: switching it clears an incompatible
    // binding instead of leaving one the user cannot see.
    document.getElementById('scenarioModelType').addEventListener('change', () => {
        rebuildServiceOptions('');
    });

    /**
     * Append configuration item to the list
     */
    function appendConfigItem(item) {
        const itemStr = createItemHTML(item);
        const doc = parser.parseFromString(itemStr, 'text/html').body.firstChild.cloneNode(true);
        
        // Delete button handler
        doc.querySelector(".delete-btn").addEventListener('click', () => {
            configurations = configurations.filter(it => it.id !== item.id);
            document.getElementById("sp_" + item.id).remove();
            browser.storage.local.remove("chatHistory_" + item.id);
            browser.storage.local.set({ [DB_KEY.chatTpaList]: configurations });
        });
        
        // Share button handler
        doc.querySelector(".share-btn")?.addEventListener('click', () => {
            const locale = shareLocale(getLanguageCode());
            shareArtifact(buildScenarioItem(item, locale), { kind: 'scenario', entry: item, locale });
        });

        // Edit button handler
        doc.querySelector(".edit-btn").addEventListener('click', () => {
            resetForm();
            document.getElementById("aidId").value = item.id;
            document.getElementById('name').value = item.name;
            document.getElementById('prompt').value = item.prompt;
            document.getElementById('sample').value = item.sample || "";
            const typeSelect = document.getElementById('scenarioModelType');
            if (typeSelect) typeSelect.value = normalizeArtifactModelType(item.modelType);
            rebuildServiceOptions(item.dsService || '');
            addConfigModal.show();
            setTimeout(setupCharacterCounters, 100);
        });
        
        configList.appendChild(doc);
    }

    /**
     * Create HTML string for configuration item card
     */
    function createItemHTML(item) {
        const sample = item.sample || "";
        return `
            <div class="col-12" id="sp_${item.id}">
                <div class="config-card card mb-3">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-center mb-2">
                            <h3 class="card-title">${item.name}</h3>
                            <div class="btn-group flex-shrink-0">
                                ${isBuiltinArtifact('scenario', item) ? '' : `<button class="btn btn-sm btn-outline-secondary share-btn" type="button" title="${browser.i18n.getMessage('shareToWebsite') || 'Share to website'}">⤴</button>`}
                                <button class="btn btn-sm btn-outline-secondary delete-btn" type="button">✘</button>
                                <button class="btn btn-sm btn-outline-secondary edit-btn" type="button">✍</button>
                            </div>
                        </div>
                        <div class="card-service text-muted small mb-1">${escapeHtml(describeService(item))}</div>
                        <div class="card-text text-muted card-cust-height markdown-body">${escapeHtml(item.prompt)}</div>
                        <div class="card-sample">${sample}</div>
                    </div>
                </div>
            </div>
        `;
    }
    
    // Model types / API options must exist before the first card is rendered.
    loadModelTypeOptions();
    await loadServiceConfig();

    /**
     * Load configurations from storage. The promise lets the import preview
     * check for name conflicts before it is shown.
     */
    const configurationsReady = new Promise((resolve) => {
        browser.storage.local.get(DB_KEY.chatTpaList, (sysp) => {
            configurations = sysp[DB_KEY.chatTpaList] || [];
            configurations.forEach(item => appendConfigItem(item));
            resolve();
        });
    });

    i18n();

    const msg = (key, fallback) => browser.i18n.getMessage(key) || fallback;

    /**
     * Setup the "import" button: open the new content library (scenario list),
     * not the legacy /aidir.html page.
     */
    const importButton = document.getElementById("b_import");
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
                modelType: pendingImport.item.modelType
            }, { overwrite: importPreviewOverwrite.checked });
            if (!res.ok) {
                importPreviewError.textContent = res.error === 'exists'
                    ? msg('shareImportConflict', 'A scenario with this name already exists. Tick “overwrite” to replace it.')
                    : (res.message || msg('shareImportFail', 'Import failed.'));
                importPreviewError.classList.remove('d-none');
                if (res.error === 'exists') importPreviewConflict.classList.remove('d-none');
                return;
            }
            await finishPendingImport(true, res.action || 'created');
            importPreviewModal.hide();
            window.location.replace('aidirector.html');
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
            window.location.replace('aidirector.html');
        }
    });
});