// js/import-preview.mjs — Extension-side confirmation modal for website
// imports. Skills and insight-recipe manager pages use this so website imports
// are confirmed inside the plugin, exactly like the chat-scenario manager.

import { browser } from './browser.mjs';

const msg = (key, fallback = '') => browser.i18n.getMessage(key) || fallback;

function send(message) {
  return new Promise((resolve) => {
    try {
      browser.runtime.sendMessage(message, (response) => {
        const err = browser.runtime.lastError;
        resolve(err ? { ok: false, message: err.message } : (response || { ok: false }));
      });
    } catch (err) {
      resolve({ ok: false, message: String(err?.message || err) });
    }
  });
}

function showPreview(pending) {
  if (!pending?.item) return;
  const item = pending.item;
  const modal = document.createElement('div');
  modal.className = 'modal fade';
  modal.tabIndex = -1;
  modal.innerHTML = `
    <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title"></h5>
          <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
          <p class="text-muted small mb-3"><span class="source-label"></span>: <a href="#" target="_blank" rel="noopener"></a></p>
          <div class="alert alert-warning d-none conflict">
            <div class="conflict-text"></div>
            <label class="form-check mt-2 mb-0">
              <input class="form-check-input overwrite" type="checkbox">
              <span class="form-check-label overwrite-text"></span>
            </label>
          </div>
          <div class="mb-3">
            <div class="form-label kind-label"></div>
            <div class="form-control-plaintext kind"></div>
          </div>
          <div class="mb-3">
            <div class="form-label name-label"></div>
            <div class="form-control-plaintext fw-semibold name"></div>
          </div>
          <div class="mb-3 prompt-wrap">
            <div class="form-label prompt-label"></div>
            <pre class="prompt mb-0" style="white-space:pre-wrap;max-height:18rem;overflow:auto"></pre>
          </div>
          <div class="mb-3 description-wrap">
            <div class="form-label description-label"></div>
            <div class="description text-muted"></div>
          </div>
          <div class="mb-3 url-wrap">
            <div class="form-label url-label"></div>
            <pre class="url mb-0" style="white-space:pre-wrap"></pre>
          </div>
          <div class="mb-3 sample-wrap">
            <div class="form-label sample-label"></div>
            <div class="sample text-muted" style="white-space:pre-wrap"></div>
          </div>
          <div class="alert alert-danger d-none error mb-0"></div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary cancel"></button>
          <button type="button" class="btn btn-primary confirm"></button>
        </div>
      </div>
    </div>`;
  const $ = (selector) => modal.querySelector(selector);
  $('.modal-title').textContent = msg('shareImportTitle', 'Import content from website');
  $('.source-label').textContent = msg('shareImportSource', 'Source');
  $('.kind-label').textContent = msg('shareImportKind', 'Type');
  $('.name-label').textContent = msg('shareImportName', 'Name');
  $('.prompt-label').textContent = msg('shareImportPrompt', 'Prompt');
  $('.description-label').textContent = msg('shareImportDescription', 'Description');
  $('.url-label').textContent = msg('shareImportUrl', 'URL');
  $('.sample-label').textContent = msg('shareImportSample', 'Opening example');
  $('.conflict-text').textContent = msg('shareImportConflict', 'An item with this name already exists');
  $('.overwrite-text').textContent = msg('shareImportOverwrite', 'Overwrite the existing item');
  $('.cancel').textContent = msg('shareImportCancel', 'Cancel');
  $('.confirm').textContent = msg('shareImportConfirm', 'Import');

  $('.kind').textContent = item.kind || pending.kind || '';
  $('.name').textContent = item.name || '';
  $('.prompt').textContent = item.prompt || '';
  $('.prompt-wrap').classList.toggle('d-none', !item.prompt);
  $('.description').textContent = item.description || '';
  $('.description-wrap').classList.toggle('d-none', !item.description);
  $('.url').textContent = item.url || '';
  $('.url-wrap').classList.toggle('d-none', !item.url);
  $('.sample').textContent = item.sample || '';
  $('.sample-wrap').classList.toggle('d-none', !item.sample);
  $('.conflict').classList.toggle('d-none', pending.exists !== true);

  const sourceUrl = pending.source?.pageUrl || '';
  const source = $('.source-label').parentElement.querySelector('a');
  if (sourceUrl) {
    source.href = sourceUrl;
    source.textContent = sourceUrl;
  } else {
    source.removeAttribute('href');
    source.textContent = item.title || item.name || '';
  }

  let finished = false;
  const instance = new bootstrap.Modal(modal);
  const close = () => {
    if (modal.isConnected) instance.hide();
    setTimeout(() => modal.remove(), 300);
  };
  const cancel = async () => {
    if (finished) return;
    finished = true;
    await send({ action: 'cllama.cancelScenarioImport', importId: pending.id });
    await send({
      action: 'cllama.importConfirmed',
      importId: pending.id,
      tabId: pending.tabId,
      ok: false,
      status: 'cancelled'
    });
    close();
  };
  const fail = (message) => {
    $('.error').textContent = message || msg('shareImportFail', 'Import failed.');
    $('.error').classList.remove('d-none');
    $('.confirm').disabled = false;
  };

  $('.cancel').addEventListener('click', cancel);
  $('.btn-close').addEventListener('click', cancel);
  $('.confirm').addEventListener('click', async () => {
    if (finished) return;
    $('.confirm').disabled = true;
    $('.error').classList.add('d-none');
    const result = await send({
      action: 'cllama.applyScenarioImport',
      importId: pending.id,
      overwrite: $('.overwrite').checked === true
    });
    if (!result.ok) {
      if (result.exists) $('.conflict').classList.remove('d-none');
      fail(result.message);
      return;
    }
    finished = true;
    await send({
      action: 'cllama.importConfirmed',
      importId: pending.id,
      tabId: pending.tabId,
      ok: true,
      status: result.status || 'created'
    });
    close();
    setTimeout(() => window.location.reload(), 350);
  });

  document.body.appendChild(modal);
  instance.show();
}

/**
 * Register an extension page as a confirmation surface for one or more kinds.
 * The background broadcasts `cllama.showPendingImport`; the matching visible
 * page shows the modal and claims the request.
 * @param {string[]} kinds - recipe / scenario / skill / mcp
 */
export function registerImportPreview(kinds) {
  const allowed = new Set(kinds);
  browser.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request?.action !== 'cllama.showPendingImport' || !request.pending) return false;
    const kind = request.pending.item?.kind || request.pending.kind;
    if (!allowed.has(kind)) return false;
    if (document.visibilityState !== 'visible') return false;
    showPreview(request.pending);
    sendResponse({ shown: true });
    return true;
  });
}

