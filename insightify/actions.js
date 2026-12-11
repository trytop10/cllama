import { i18n, DB_KEY, isBuiltinArtifact, getRuntimeConfig } from '../js/cllama.js';
import { browser } from '../js/browser.mjs';
import { confirm } from '../js/dialog.mjs';
import { cfgIconButton } from '../js/list-icons.mjs';
import { escapeHtml, getLanguageCode } from '../js/util.js';
import { buildRecipeItem, shareLocale } from '../js/share-export.mjs';
import { shareArtifact } from '../js/share-action.mjs';
import { siteKindUrl } from '../js/site-config.mjs';
import { registerImportPreview } from '../js/import-preview.mjs';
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

  const configList = document.getElementById('ra-config-list');
  const addConfigModal = new bootstrap.Modal(document.getElementById('ra-addConfigModal'));
  const wordsRemaining = browser.i18n.getMessage("wordsRemaining");
  const parser = new DOMParser();
  const tr = (key) => browser.i18n.getMessage(key);

  let configurations = [];
  let serviceEntries = []; // Configured LLM APIs available for binding

  /**
   * Fill the model-type select once (labels are localised). The default option
   * means "use the default provider"; concrete types require choosing a model.
   */
  function loadModelTypeOptions() {
    const select = document.getElementById('recipeModelType');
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
    const select = document.getElementById('recipeService');
    const typeSelect = document.getElementById('recipeModelType');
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
   * @param {Object} item - Recipe entry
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
   * Sets up character counters for input fields with maxlength attribute
   */
  function setupCharacterCounters() {
    document.querySelectorAll('#ra-name, #ra-prompt').forEach(input => {
      const counter = input.closest('.mb-3').querySelector('.character-counter');

      const updateCounter = () => {
        // Name cap depends on the script: 10 for CJK/Japanese, 50 for letters.
        const isName = input.id === 'ra-name';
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
   * Saves or updates an action configuration
   * @param {number} acId - Action ID (0 for new, positive for update)
   * @param {string} name - Action name
   * @param {string} prompt - Action prompt text
   * @param {string} [modelType] - Model kind or the default-provider sentinel
   * @param {string} [dsService] - Local API binding (entry id; '' clears it)
   */
  function saveActions(acId, name, prompt, modelType = ARTIFACT_MODEL_TYPE_DEFAULT, dsService = '') {
    if (name.length <= 1 || prompt.length <= 1) {
      alert(browser.i18n.getMessage("requiredError"));
      return;
    }
    if (nameTooLong(name)) {
      alert(browser.i18n.getMessage("nameLimitError") ||
        `Name is too long: use at most ${nameMaxLength(name)} characters.`);
      return;
    }

    const type = normalizeArtifactModelType(modelType);
    const binding = isArtifactDefaultModelType(type) ? '' : dsService;
    if (acId > 0) {
      // Update existing action
      const data = configurations.find(it => it.id === acId);
      if (data) {
        data.name = name;
        data.prompt = prompt;
        data.modelType = type;
        setServiceBinding(data, binding);
        updateActionDOM(data);
      } else {
        alert(browser.i18n.getMessage("noUpdateDataError"));
        return;
      }
    } else {
      // Create new action
      const data = { id: Date.now(), name, prompt, modelType: type };
      setServiceBinding(data, binding);
      configurations.push(data);
      appendActionItem(data);
    }

    browser.storage.local.set({ [DB_KEY.actionList]: configurations });
  }

  /**
   * Updates the DOM elements for an existing action
   * @param {Object} item - Updated action item
   */
  function updateActionDOM(item) {
    const actionElement = document.getElementById(`ac_${item.id}`);
    if (!actionElement) return;
    const name = actionElement.querySelector('.cfg-name');
    if (name) name.textContent = item.name;
    const prompt = actionElement.querySelector('.cfg-prompt');
    if (prompt) prompt.textContent = item.prompt || '';
    const service = actionElement.querySelector('.cfg-meta-service');
    if (service) service.textContent = describeService(item);
  }

  /**
   * Resets the configuration form to empty state
   */
  function resetForm() {
    document.getElementById('ra-add-config-form').reset();
    document.querySelectorAll('.character-counter').forEach(c => c.textContent = '');
  }

  /**
   * Creates HTML string for an action item card.
   *
   * Same row language as the scenario manager: name and quiet meta line at the
   * top, a clamped prompt preview, ghost icon actions on the right. The old
   * markup used emoji glyphs in a bordered button group and a 168px masked
   * prompt block.
   * @param {Object} item - Action item with id, name, and prompt
   * @returns {string} HTML string
   */
  function createItemHTML(item) {
    const shareButton = isBuiltinArtifact('recipe', item)
      ? ''
      : cfgIconButton('cfg-share-btn', 'share', tr('shareToWebsite') || 'Share to website');
    return `
      <div class="cfg-item" id="ac_${item.id}">
        <article class="config-card card cfg-card">
          <div class="card-body">
            <div class="cfg-head">
              <div class="cfg-heading">
                <div class="card-title cfg-name">${escapeHtml(item.name)}</div>
              </div>
              <div class="cfg-actions">
                ${shareButton}
                ${cfgIconButton('cfg-edit-btn', 'pencil', tr('edit') || 'Edit')}
                ${cfgIconButton('cfg-icon-btn--danger cfg-delete-btn', 'trash', tr('delete') || 'Delete')}
              </div>
            </div>
            <div class="cfg-meta"><span class="cfg-meta-service">${escapeHtml(describeService(item))}</span></div>
            <p class="cfg-prompt">${escapeHtml(item.prompt || '')}</p>
          </div>
        </article>
      </div>
    `;
  }

  /** "Nothing here yet" notice; it disappears as soon as a card is appended. */
  function renderEmptyState() {
    if (!configList) return;
    if (configList.querySelector('.cfg-item')) return;
    if (configList.querySelector('.cfg-empty')) return;
    const empty = document.createElement('div');
    empty.className = 'cfg-empty';
    empty.textContent = tr('recipeListEmpty') || 'No insight recipes yet.';
    configList.appendChild(empty);
  }

  /**
   * Appends an action item to the configuration list
   * @param {Object} item - Action item to append
   */
  function appendActionItem(item) {
    const itemHTML = createItemHTML(item);
    const doc = parser.parseFromString(itemHTML, 'text/html');
    const element = doc.body.firstChild.cloneNode(true);

    element.querySelector('.cfg-share-btn')?.addEventListener('click', () => {
      const locale = shareLocale(getLanguageCode());
      shareArtifact(buildRecipeItem(item, locale), { kind: 'recipe', entry: item, locale });
    });
    element.querySelector('.cfg-edit-btn')?.addEventListener('click', () => handleEditAction(item));
    element.querySelector('.cfg-delete-btn')?.addEventListener('click', () => handleDeleteAction(item.id));

    configList.querySelector('.cfg-empty')?.remove();
    configList.appendChild(element);
  }

  /**
   * Handles action deletion (the recipe feeds the sidebar buttons and the
   * right-click menu, so it asks before removing it).
   * @param {number} itemId - ID of action to delete
   */
  async function handleDeleteAction(itemId) {
    const ok = await confirm(tr('confirmDelete') || 'Delete?');
    if (!ok) return;
    configurations = configurations.filter(it => it.id !== itemId);
    await browser.storage.local.set({ [DB_KEY.actionList]: configurations });
    document.getElementById(`ac_${itemId}`)?.remove();
    renderEmptyState();
  }

  /**
   * Handles action editing
   * @param {Object} item - Action item to edit
   */
  function handleEditAction(item) {
    resetForm();
    document.getElementById('acId').value = item.id;
    document.getElementById('ra-name').value = item.name;
    document.getElementById('ra-prompt').value = item.prompt;
    const typeSelect = document.getElementById('recipeModelType');
    if (typeSelect) typeSelect.value = normalizeArtifactModelType(item.modelType);
    rebuildServiceOptions(item.dsService || '');
    addConfigModal.show();
    setTimeout(setupCharacterCounters, 100);
  }

  /**
   * Imports an action from external source
   * @param {Object} data - Action data with name and prompt
   * @returns {string} Source ID
   */
  function importActions(data) {
    // Website imports carry a model type but never a local API binding.
    saveActions(0, data.name, data.prompt, data.modelType, '');
    window.scrollTo(0, document.body.scrollHeight);
    return data.sid;
  }

  /**
   * Initializes the import button with appropriate link/handler
   */
  function setupImportButton() {
    const importButton = document.getElementById('ra-b-import');
    const importURL = siteKindUrl('recipe', shareLocale(getLanguageCode()));

    importButton.setAttribute('href', importURL);
    importButton.addEventListener('click', (e) => {
      e.preventDefault();
      try {
        browser.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          const tabId = tabs?.[0]?.id;
          if (tabId) browser.tabs.update(tabId, { url: importURL });
          else browser.tabs.create({ url: importURL });
        });
      } catch (_) {
        try { browser.tabs.create({ url: importURL }); } catch (__) { /* ignore */ }
      }
    });
  }

  /**
   * Loads saved configurations from storage
   */
  function loadConfigurations() {
    browser.storage.local.get(DB_KEY.actionList, (data) => {
      configurations = data[DB_KEY.actionList] || [];
      configurations.forEach(item => appendActionItem(item));
      renderEmptyState();
    });
  }

  // Event Listeners
  document.getElementById('ra-save-config-btn').addEventListener('click', () => {
    const acId = parseInt(document.getElementById('acId').value.trim()) || 0;
    const name = document.getElementById('ra-name').value.trim();
    const prompt = document.getElementById('ra-prompt').value.trim();
    const modelType = normalizeArtifactModelType(document.getElementById('recipeModelType').value);
    const dsService = (document.getElementById('recipeService').value || '').trim();

    // A concrete model type is a promise about the API that will answer the
    // recipe: saving without a model would silently fall back to something else.
    if (!isArtifactDefaultModelType(modelType) && !dsService) {
      alert(tr('artifactSelectModelError') || 'Select a model before saving.');
      return;
    }

    saveActions(acId, name, prompt, modelType, dsService);
    addConfigModal.hide();
    resetForm();
  });

  document.getElementById('ra-add-config-btn').addEventListener('click', () => {
    resetForm();
    document.getElementById('acId').value = '';
    const typeSelect = document.getElementById('recipeModelType');
    if (typeSelect) typeSelect.value = ARTIFACT_MODEL_TYPE_DEFAULT;
    rebuildServiceOptions('');
    addConfigModal.show();
    setTimeout(setupCharacterCounters, 100);
  });

  // The API list depends on the model type: switching it clears an incompatible
  // binding instead of leaving one the user cannot see.
  document.getElementById('recipeModelType').addEventListener('change', () => {
    rebuildServiceOptions('');
  });

  // Message listener for external imports
  browser.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'callImportInsightPrompt') {
      const result = importActions(request.data);
      sendResponse({ success: true, data: result });
    }
    return true;
  });

  // Initialize
  loadModelTypeOptions();
  await loadServiceConfig();
  registerImportPreview(['recipe']);
  setupImportButton();
  loadConfigurations();
  i18n();
});