// Central place for the content-library base URL. Change this one constant when
// testing against a local website (for example http://localhost:8080).
export const SITE_BASE = 'https://fxdq.net';
//export const SITE_BASE = 'http://localhost:8080';

/** Build a URL under a locale: siteUrl('zh_CN', 'scenario/'). */
export function siteUrl(locale, path = '') {
  const clean = String(path || '').replace(/^\/+/, '');
  return `${SITE_BASE}/${encodeURIComponent(locale || 'en')}/${clean}`;
}

export function siteKindUrl(kind, locale) {
  return siteUrl(locale, `${kind}/`);
}
