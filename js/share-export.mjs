import { normalizeArtifactModelType } from './api-providers.mjs';
import { normalizeRoundtableMaxSpeakers } from './scenario-roles.mjs';

export const SHARE_FORMAT = 'cllama.item';
export const SHARE_FORMAT_VERSION = 1;

export function shareLocale(code) {
  return code === 'zh_Hant' ? 'zh_TW' : (code || 'en');
}

function shortHash(value) {
  let h = 0;
  const s = String(value || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function slugify(value) {
  const s = String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  return s || `item-${shortHash(value)}`;
}

function oneLine(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function summaryFor(entry, payload) {
  return oneLine(entry?.description || entry?.sample || entry?.prompt || payload?.description || entry?.url || entry?.name, 500);
}

function baseItem(kind, entry, locale) {
  const name = String(entry?.name || '').trim();
  return {
    format: SHARE_FORMAT,
    formatVersion: SHARE_FORMAT_VERSION,
    kind,
    slug: slugify(name),
    locale: locale || 'en',
    version: String(entry?.version || '1.0.0').slice(0, 32),
    title: name,
    summary: '',
    license: String(entry?.license || 'CC-BY-4.0'),
    payload: { name }
  };
}

export function buildScenarioItem(entry, locale) {
  const item = baseItem('scenario', entry, locale);
  item.summary = summaryFor(entry, item.payload);
  item.payload.prompt = String(entry?.prompt || '');
  // Content metadata: tells the receiving extension which kind of API the
  // scenario expects. The provider binding itself is local-only and never shared.
  item.payload.modelType = normalizeArtifactModelType(entry?.modelType);
  if (entry?.sample) item.payload.sample = String(entry.sample);
  // Characters are content; their local model bindings are not.
  const characters = Array.isArray(entry?.characters) ? entry.characters : [];
  if (characters.length) {
    item.payload.characters = characters.map((character) => ({
      id: String(character?.id || ''),
      name: String(character?.name || ''),
      prompt: String(character?.prompt || '')
    }));
  }
  item.payload.replyMode = entry?.replyMode || (characters.length ? 'compare' : 'single');
  if (characters.length) {
    item.payload.roundtableMaxSpeakers = normalizeRoundtableMaxSpeakers(entry?.roundtableMaxSpeakers);
  }
  // Multi-character content uses format v2 so an older extension refuses it
  // instead of silently importing only the shared prompt.
  if (characters.length) item.formatVersion = 2;
  return item;
}

export function buildRecipeItem(entry, locale) {
  const item = baseItem('recipe', entry, locale);
  item.summary = summaryFor(entry, item.payload);
  item.payload.prompt = String(entry?.prompt || '');
  item.payload.modelType = normalizeArtifactModelType(entry?.modelType);
  return item;
}

export function buildSkillItem(entry, locale) {
  const item = baseItem('skill', entry, locale);
  item.summary = oneLine(entry?.description || entry?.prompt || entry?.name, 500);
  item.payload.description = String(entry?.description || '');
  item.payload.prompt = String(entry?.prompt || '');
  item.payload.tools = Array.isArray(entry?.tools) ? entry.tools : [];
  if (entry?.manualOnly === true) item.payload.manualOnly = true;
  if (entry?.usePage === true) item.payload.usePage = true;
  if (entry?.starter) item.payload.starter = String(entry.starter);
  const toolNames = item.payload.tools
    .map((t) => (typeof t === 'string' ? t : t?.name))
    .filter(Boolean);
  if (toolNames.length) item.requirements = { tools: toolNames };
  return item;
}

export function buildMcpItem(entry, locale) {
  const item = baseItem('mcp', entry, locale);
  item.summary = oneLine(entry?.description || entry?.url || entry?.name, 500);
  item.payload.url = String(entry?.url || '');
  item.payload.headers = entry?.headers && typeof entry.headers === 'object' ? entry.headers : {};
  if (entry?.autoSkill === true) item.payload.autoSkill = true;
  if (item.payload.name) item.requirements = { mcpServers: [item.payload.name] };
  return item;
}

export function shareFileName(item) {
  return `${item?.slug || 'cllama-item'}.cllama.json`;
}
