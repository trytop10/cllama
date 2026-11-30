// js/share-dialog.mjs — One dialog surface for every direct-share outcome.
// Rendering uses DOM nodes rather than interpolated HTML so validation
// messages from the website can never inject markup into the extension.

import { browser } from './browser.mjs';
import { openShareTokenPage } from './share-api.mjs';

const m = (key, fallback = '') => browser.i18n.getMessage(key) || fallback;

function openExtensionSettings() {
  const url = browser.runtime.getURL('option/options.html#share');
  try {
    return browser.tabs.create({ url });
  } catch (_) {
    try { return browser.runtime.openOptionsPage(); } catch (__) { return Promise.resolve(); }
  }
}

function addText(parent, tag, text, className = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  parent.appendChild(node);
  return node;
}

function showDialog({ title, message, details = [], actions = [] }) {
  return new Promise((resolve) => {
    const modal = document.createElement('div');
    modal.className = 'modal fade';
    modal.tabIndex = -1;
    modal.innerHTML = `
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title"></h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body"></div>
          <div class="modal-footer"></div>
        </div>
      </div>
    `;
    modal.querySelector('.modal-title').textContent = title;
    const body = modal.querySelector('.modal-body');
    if (message) addText(body, 'p', message, 'mb-2');
    if (details.length) {
      const list = document.createElement('ul');
      list.className = 'mb-0 small';
      for (const item of details) {
        const li = document.createElement('li');
        if (item.label) {
          const strong = document.createElement('strong');
          strong.textContent = `${item.label}: `;
          li.appendChild(strong);
        }
        li.appendChild(document.createTextNode(item.text));
        list.appendChild(li);
      }
      body.appendChild(list);
    }
    const footer = modal.querySelector('.modal-footer');
    let settled = false;
    const finish = (id) => {
      if (settled) return;
      settled = true;
      const instance = bootstrap.Modal.getInstance(modal);
      if (instance) instance.hide();
      else modal.remove();
      resolve(id);
    };
    actions.forEach((action, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn ${action.className || (index === 0 ? 'btn-primary' : 'btn-outline-secondary')}`;
      btn.textContent = action.label;
      btn.addEventListener('click', () => finish(action.id));
      footer.appendChild(btn);
    });
    modal.querySelector('.btn-close').addEventListener('click', () => finish('dismiss'));
    modal.addEventListener('hidden.bs.modal', () => {
      modal.remove();
      if (!settled) {
        settled = true;
        resolve('dismiss');
      }
    }, { once: true });
    document.body.appendChild(modal);
    const instance = new bootstrap.Modal(modal);
    instance.show();
    modal.addEventListener('shown.bs.modal', () => {
      const first = footer.querySelector('.btn-primary') || footer.querySelector('button');
      first?.focus();
    }, { once: true });
  });
}

export async function showNoTokenDialog(locale) {
  const choice = await showDialog({
    title: m('shareNoTokenTitle', 'Share token required'),
    message: m('shareNoTokenMessage', 'Generate a token on your website account page, then paste it into cllama settings.'),
    actions: [
      { id: 'settings', label: m('shareOpenSettings', 'Open settings') },
      { id: 'website', label: m('shareOpenTokenPage', 'Open website account'), className: 'btn-outline-secondary' },
      { id: 'cancel', label: m('cancel', 'Cancel'), className: 'btn-outline-secondary' }
    ]
  });
  if (choice === 'settings') openExtensionSettings();
  if (choice === 'website') openShareTokenPage(locale);
}

export async function showTokenInvalidDialog(locale) {
  const choice = await showDialog({
    title: m('shareTokenInvalidTitle', 'Share token is invalid'),
    message: m('shareTokenInvalidMessage', 'The token may have been revoked on the website. Generate a new one and update cllama settings.'),
    actions: [
      { id: 'settings', label: m('shareOpenSettings', 'Open settings') },
      { id: 'website', label: m('shareOpenTokenPage', 'Open website account'), className: 'btn-outline-secondary' },
      { id: 'close', label: m('close', 'Close'), className: 'btn-outline-secondary' }
    ]
  });
  if (choice === 'settings') openExtensionSettings();
  if (choice === 'website') openShareTokenPage(locale);
}

export async function showShareSuccess(result, locale) {
  const data = result?.data || {};
  const choice = await showDialog({
    title: m('shareSuccessTitle', 'Shared successfully'),
    message: m('shareSuccessMessage', 'Published to the content library.'),
    details: data.title ? [{ label: m('shareItemTitle', 'Item'), text: data.title }] : [],
    actions: [
      { id: 'view', label: m('shareViewDetails', 'View details') },
      { id: 'close', label: m('close', 'Close'), className: 'btn-outline-secondary' }
    ]
  });
  if (choice === 'view' && data.url) {
    try { await browser.tabs.create({ url: data.url }); } catch (_) { /* ignore */ }
  }
}

export async function showShareError(result, locale, onRetry) {
  const code = result?.code || 'E_REQUEST';
  if (code === 'E_TOKEN_INVALID' || code === 'E_TOKEN_MISSING' || result?.status === 401) {
    await showTokenInvalidDialog(locale);
    return;
  }
  if (code === 'E_VALIDATION' || result?.status === 400) {
    const details = (result.errors || []).map((e) => ({ label: e.field, text: e.message }));
    await showDialog({
      title: m('shareValidationTitle', 'Content cannot be shared'),
      message: result.message || m('shareValidationMessage', 'Fix the fields below and share again.'),
      details,
      actions: [{ id: 'close', label: m('close', 'Close') }]
    });
    return;
  }
  if (code === 'E_SLUG_EXISTS' || result?.status === 409) {
    const choice = await showDialog({
      title: m('shareConflictTitle', 'Content already exists'),
      message: m('shareConflictMessage', 'An item with the same slug already exists.'),
      actions: [
        { id: 'view', label: m('shareViewDetails', 'View details') },
        { id: 'close', label: m('close', 'Close'), className: 'btn-outline-secondary' }
      ]
    });
    if (choice === 'view' && result.existingUrl) {
      try { await browser.tabs.create({ url: result.existingUrl }); } catch (_) { /* ignore */ }
    }
    return;
  }
  const actions = [];
  if (onRetry) actions.push({ id: 'retry', label: m('retry', 'Retry') });
  actions.push({ id: 'close', label: m('close', 'Close'), className: 'btn-outline-secondary' });
  const choice = await showDialog({
    title: m('shareFailedTitle', 'Sharing failed'),
    message: result?.message || m('shareNetworkMessage', 'Could not reach the website. Check your connection and try again.'),
    actions
  });
  if (choice === 'retry' && onRetry) await onRetry();
}
