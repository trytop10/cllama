// js/share-action.mjs — User-facing direct-share flow.
// The extension never opens the website submit page as a fallback here: with no
// token it explains how to get one; with a token it calls the API and renders
// the result in one dialog.

import { isBuiltinArtifact } from './cllama.js';
import { loadShareToken, postShareItem } from './share-api.mjs';
import {
  showNoTokenDialog,
  showShareError,
  showShareSuccess,
  showTokenInvalidDialog
} from './share-dialog.mjs';

/**
 * Share one built item through the website API.
 * @param {Object} item - cllama.item payload
 * @param {Object} [options] - { kind, entry, locale }
 * @returns {Promise<Object|false>} normalized API result, or false when skipped
 */
export async function shareArtifact(item, options = {}) {
  const { kind, entry, locale } = options;
  if (isBuiltinArtifact(kind, entry)) return false;

  const token = await loadShareToken();
  if (!token) {
    await showNoTokenDialog(locale);
    return false;
  }

  const result = await postShareItem(item, token);
  if (result.ok) {
    await showShareSuccess(result, locale);
    return result;
  }
  if (result.code === 'E_TOKEN_INVALID' || result.code === 'E_TOKEN_MISSING') {
    await showTokenInvalidDialog(locale);
    return result;
  }
  await showShareError(result, locale, () => shareArtifact(item, options));
  return result;
}
