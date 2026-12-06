// One-off helper: add the cloud-backup i18n keys to every locale.
// Run from the extension root: node tools/add-cloud-i18n.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const en = {
  cloudBackupTab: 'Cloud backup',
  cloudBackupTitle: 'Account backup',
  cloudBackupDesc: 'Encrypted backup stored under your account; restore it on any phone or PC.',
  cloudBackupHowTo: 'Generate a share token on the website account page, then paste it in the Website share tab.',
  cloudBackupModeLabel: 'Encryption',
  cloudModePassphrase: 'Passphrase (end-to-end; the website cannot decrypt)',
  cloudModeAccount: 'Follow my account (no passphrase; the website can help recover)',
  cloudModeAccountHint: 'Uses a high-entropy key derived by the server. Anyone with your share token can decrypt.',
  cloudPassphraseLabel: 'Backup passphrase',
  cloudPassphraseConfirmLabel: 'Confirm passphrase',
  cloudHintLabel: 'Passphrase hint (optional, stored in clear)',
  cloudBackupScopeLabel: 'What to back up',
  cloudBackupWarn: 'The passphrase is never uploaded. If you forget it, a passphrase backup cannot be recovered. Keep a local backup too.',
  cloudBackupNow: 'Back up now',
  cloudRestoreNow: 'Restore from cloud',
  cloudDeleteNow: 'Delete cloud backup',
  cloudBackupNeedToken: 'Configure a share token first (Website share tab).',
  cloudBackupNeedPassphrase: 'Enter your backup passphrase.',
  cloudBackupPassMismatch: 'The two passphrases do not match.',
  cloudBackupDone: 'Backup uploaded.',
  cloudBackupRestoreDone: 'Restored from cloud backup.',
  cloudBackupDeleted: 'Cloud backup deleted.',
  cloudBackupConflict: 'The cloud has a newer backup (revision {revision}). Overwrite it?',
  cloudBackupFailed: 'Backup failed: {message}',
  cloudBackupConfirmDelete: 'Delete the cloud backup? This cannot be undone.',
  cloudBackupDecryptFailed: 'Cannot decrypt: wrong passphrase or corrupted backup.',
  cloudBackupNoBackup: 'No cloud backup yet.',
  cloudBackupPreview: 'This backup contains {keys} items ({sessions} chat sessions). Restoring overwrites local data. Continue?',
  cloudBackupAccountReady: 'Account key ready (version {version}).',
  cloudBackupNotConfigured: 'Account backup is not available on this site.',
  cloudBackupUnverified: 'Verify your email on the website to use account backup.',
  cloudBackupRestoreEmpty: 'The backup contains no restorable data.',
  cloudBackupTooLarge: 'Backup is too large for the cloud. Use a local backup instead.'
};

const zhCN = {
  cloudBackupTab: '账户备份',
  cloudBackupTitle: '账户备份',
  cloudBackupDesc: '加密后保存在你的网站账号下，换手机或电脑可随时恢复。',
  cloudBackupHowTo: '请先在网站账号页生成分享令牌，再到「网站分享」标签粘贴保存。',
  cloudBackupModeLabel: '加密方式',
  cloudModePassphrase: '口令保护（端到端加密，网站无法解密）',
  cloudModeAccount: '跟随我的账号（无需记口令，网站可协助恢复）',
  cloudModeAccountHint: '使用服务端派生的高熵密钥。拿到分享令牌即可解密，请妥善保管令牌。',
  cloudPassphraseLabel: '备份口令',
  cloudPassphraseConfirmLabel: '确认口令',
  cloudHintLabel: '口令提示（可选，明文保存）',
  cloudBackupScopeLabel: '备份内容',
  cloudBackupWarn: '口令不会上传。忘记口令将无法恢复口令模式的备份，请同时保留本地备份。',
  cloudBackupNow: '立即备份到云端',
  cloudRestoreNow: '从云端恢复',
  cloudDeleteNow: '删除云端备份',
  cloudBackupNeedToken: '请先在「网站分享」中配置分享令牌。',
  cloudBackupNeedPassphrase: '请输入备份口令。',
  cloudBackupPassMismatch: '两次输入的口令不一致。',
  cloudBackupDone: '已备份到云端。',
  cloudBackupRestoreDone: '已从云端恢复。',
  cloudBackupDeleted: '云端备份已删除。',
  cloudBackupConflict: '云端有更新的备份（版本 {revision}），是否覆盖？',
  cloudBackupFailed: '备份失败：{message}',
  cloudBackupConfirmDelete: '删除云端备份？此操作无法撤销。',
  cloudBackupDecryptFailed: '无法解密：口令错误或备份已损坏。',
  cloudBackupNoBackup: '云端还没有备份。',
  cloudBackupPreview: '该备份包含 {keys} 项（{sessions} 个会话）。恢复将覆盖本地数据，继续？',
  cloudBackupAccountReady: '账号密钥就绪（版本 {version}）。',
  cloudBackupNotConfigured: '该站点未启用账号备份。',
  cloudBackupUnverified: '请先在网站验证邮箱后再使用账号备份。',
  cloudBackupRestoreEmpty: '备份里没有可恢复的数据。',
  cloudBackupTooLarge: '备份过大，无法上传云端，请改用本地备份。'
};

const zhTW = {
  cloudBackupTab: '帳戶備份',
  cloudBackupTitle: '帳戶備份',
  cloudBackupDesc: '加密後保存在你的網站帳號下，換手機或電腦可隨時恢復。',
  cloudBackupHowTo: '請先在網站帳號頁產生分享權杖，再到「網站分享」標籤貼上儲存。',
  cloudBackupModeLabel: '加密方式',
  cloudModePassphrase: '口令保護（端對端加密，網站無法解密）',
  cloudModeAccount: '跟隨我的帳號（無需記口令，網站可協助恢復）',
  cloudModeAccountHint: '使用伺服器派生的高熵金鑰。取得分享權杖即可解密，請妥善保管。',
  cloudPassphraseLabel: '備份口令',
  cloudPassphraseConfirmLabel: '確認口令',
  cloudHintLabel: '口令提示（可選，明文保存）',
  cloudBackupScopeLabel: '備份內容',
  cloudBackupWarn: '口令不會上傳。忘記口令將無法恢復口令模式的備份，請同時保留本機備份。',
  cloudBackupNow: '立即備份到雲端',
  cloudRestoreNow: '從雲端恢復',
  cloudDeleteNow: '刪除雲端備份',
  cloudBackupNeedToken: '請先在「網站分享」中設定分享權杖。',
  cloudBackupNeedPassphrase: '請輸入備份口令。',
  cloudBackupPassMismatch: '兩次輸入的口令不一致。',
  cloudBackupDone: '已備份到雲端。',
  cloudBackupRestoreDone: '已從雲端恢復。',
  cloudBackupDeleted: '雲端備份已刪除。',
  cloudBackupConflict: '雲端有更新的備份（版本 {revision}），是否覆蓋？',
  cloudBackupFailed: '備份失敗：{message}',
  cloudBackupConfirmDelete: '刪除雲端備份？此操作無法復原。',
  cloudBackupDecryptFailed: '無法解密：口令錯誤或備份已損壞。',
  cloudBackupNoBackup: '雲端還沒有備份。',
  cloudBackupPreview: '該備份包含 {keys} 項（{sessions} 個會話）。恢復將覆蓋本機資料，繼續？',
  cloudBackupAccountReady: '帳號金鑰就緒（版本 {version}）。',
  cloudBackupNotConfigured: '該站點未啟用帳號備份。',
  cloudBackupUnverified: '請先在網站驗證信箱後再使用帳號備份。',
  cloudBackupRestoreEmpty: '備份裡沒有可恢復的資料。',
  cloudBackupTooLarge: '備份過大，無法上傳雲端，請改用本機備份。'
};

let changed = 0;
for (const locale of readdirSync('_locales')) {
  const path = join('_locales', locale, 'messages.json');
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const table = locale === 'zh_CN' ? zhCN : locale === 'zh_TW' ? zhTW : en;
  let touched = false;
  for (const [key, message] of Object.entries(table)) {
    if (!data[key]?.message) {
      data[key] = { message };
      touched = true;
    }
  }
  if (touched) {
    writeFileSync(path, JSON.stringify(data, null, 4) + '\n');
    changed++;
    console.log(`updated ${locale}`);
  }
}
console.log(`done (${changed} locales changed)`);
