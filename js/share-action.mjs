// js/share-action.mjs — User-facing direct-share flow.
// The extension never opens the website submit page as a fallback here: with no
// token it explains how to get one; with a token it calls the API and renders
// the result in one dialog.

import { isBuiltinArtifact } from './cllama.js';
import { loadShareToken, clearShareToken, postShareItem } from './share-api.mjs';
import { connectAccount } from './extension-auth.mjs';
import {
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

  let token = await loadShareToken();
  if (!token) {
    // 用户不需要复制令牌：先在网站上登录/授权，插件自动拿回凭证。
    const connected = await connectAccount(locale);
    if (!connected.ok) {
      await showShareError(
        { code: connected.code, message: connected.message, status: connected.status },
        locale,
        () => shareArtifact(item, options)
      );
      return false;
    }
    token = await loadShareToken();
  }

  const result = await postShareItem(item, token);
  if (result.ok) {
    await showShareSuccess(result, locale);
    return result;
  }
  if (result.code === 'E_TOKEN_INVALID' || result.code === 'E_TOKEN_MISSING') {
    // 旧令牌可能因为网站重建/撤销而失效：清掉后自动重新登录一次。
    if (!options.retried) {
      await clearShareToken();
      const connected = await connectAccount(locale);
      if (connected.ok) {
        return shareArtifact(item, { ...options, retried: true });
      }
    }
    await showTokenInvalidDialog(locale);
    return result;
  }
  await showShareError(result, locale, () => shareArtifact(item, options));
  return result;
}
