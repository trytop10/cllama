import { i18n, DB_KEY } from "../js/cllama.js";
import { loadHelpBlocks, resolveHelpLocale } from "../help/help-content.mjs";
import { browser } from "../js/browser.mjs";

const VIEW_TITLE_KEYS = { insight: "Insightify", chat: "chat", settings: "settings" };
const DEFAULT_VIEW = "chat";
/* The view the user was in before opening settings. The top-level settings
   pages (API providers, generation parameters, account, backup, restore) have
   no list to go back to, so their back button returns here. */
let lastOuterView = DEFAULT_VIEW;

const railButtons = [...document.querySelectorAll(".rail__item")];
const viewSections = [...document.querySelectorAll(".view")];
const sidepanes = [...document.querySelectorAll(".sidepane")];
const hubBarTitle = document.querySelector(".hub-bar__title");
const scenarioSwitcher = document.getElementById("hubScenario");
const openSideBtn = document.querySelector("[data-open-side]");
const sideEl = document.getElementById("hubSide");
const tabContent = document.getElementById("nav-tabContent");
const setNavItems = [...document.querySelectorAll(".set-nav__item")];
const hubPanes = [...document.querySelectorAll(".spane-hub[data-pane]")];
/* the insight view's own pages (recipes / anchors / parameters) — they carry
   data-view="insight" and live inside .view--insight, not the settings card */
const insightPanes = [...document.querySelectorAll('.spane-hub[data-view="insight"]')];
const insightRoot = document.querySelector(".view--insight .insight-root");
/* the chat view's own pages (scenarios / skills / MCP / run history): the
   composer is the view's "list", these are the pages that belong to it */
const chatPanes = [...document.querySelectorAll('.spane-hub[data-view="chat"]')];
const chatRoot = document.querySelector(".view--chat .chat-root");
const railSubGroups = [...document.querySelectorAll(".rail__subs[data-rail-view]")];
const railSubs = [...document.querySelectorAll(".rail__sub")];
/* the shell bar's title for a page (the view key covers the view's list) */
const INSIGHT_PAGE_KEYS = { recipes: "InsightRecipes", anchors: "urlCssSelector", params: "insightParamsTitle" };
const CHAT_PAGE_KEYS = { scenarios: "navScenarios", skills: "expSkills", mcp: "mcpServers", runs: "navRuns" };

/* The chat view's hub-bar title IS the scenario switcher: chat.js fills it
   once the scenario list is loaded (dataset.ready) and hub.js swaps the static
   title for it on the composer only — a chat page keeps the plain title. */
function syncHubBar(name, page) {
  const ready = !!scenarioSwitcher && scenarioSwitcher.dataset.ready === "1";
  const useSwitcher = name === "chat" && !page && ready;
  if (scenarioSwitcher) scenarioSwitcher.hidden = !useSwitcher;
  if (hubBarTitle) hubBarTitle.hidden = useSwitcher;
}

/**
 * Show one of the insight view's pages (recipes / anchors / parameters). The
 * view itself stays put, so the rail keeps its insight shortcuts on screen and
 * the clicked icon stays lit — that was the whole point of moving these pages
 * out of the settings card (2026-12).
 * @param {string|null} page - recipes | anchors | params (anything else = list)
 * @returns {string|null} The page actually shown (null for the insight list)
 */
function showInsightPage(page) {
  const wanted = page && insightPanes.some((p) => p.dataset.pane === page) ? page : null;
  if (insightRoot) insightRoot.hidden = !!wanted;
  insightPanes.forEach((pane) => { pane.hidden = pane.dataset.pane !== wanted; });
  return wanted;
}

/**
 * Show one of the chat view's pages (scenarios / skills / MCP / run history).
 * Like the insight pages these live in the view they belong to, so opening one
 * never moves the rail onto another view (2026-12).
 * @param {string|null} page - scenarios | skills | mcp | runs (else: composer)
 * @returns {string|null} The page actually shown (null for the composer)
 */
function showChatPage(page) {
  const wanted = page && chatPanes.some((p) => p.dataset.pane === page) ? page : null;
  if (chatRoot) chatRoot.hidden = !!wanted;
  chatPanes.forEach((pane) => { pane.hidden = pane.dataset.pane !== wanted; });
  return wanted;
}

/**
 * Show one view and mark its rail button as the current page. The three views
 * live in one document, so switching never reloads anything: an answer that is
 * still streaming keeps going while the user reads the settings.
 * @param {string} name - insight | chat | settings
 * @param {string} [pane] - optional page to open with the view (a settings pane,
 *   a settings tab id or one of the insight pages)
 */
function showView(name, pane) {
  if (!VIEW_TITLE_KEYS[name]) name = DEFAULT_VIEW;
  /* hashes written before the 2026-12 move (#view-settings/skills …) still
     point at a settings view with a page name: send them to the owning view */
  if (name === "settings" && pane) {
    if (CHAT_PAGE_KEYS[pane]) name = "chat";
    else if (INSIGHT_PAGE_KEYS[pane]) name = "insight";
  }
  viewSections.forEach((section) => { section.hidden = section.dataset.view !== name; });
  sidepanes.forEach((pane) => { pane.hidden = pane.dataset.side !== name; });
  railButtons.forEach((button) => {
    if (button.dataset.view === name) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  if (name === "insight") pane = showInsightPage(pane);
  else if (name === "chat") pane = showChatPage(pane);
  if (name !== "settings") lastOuterView = name;
  if (hubBarTitle) {
    const pageKey = name === "insight" ? INSIGHT_PAGE_KEYS[pane] : name === "chat" ? CHAT_PAGE_KEYS[pane] : null;
    const key = pageKey || VIEW_TITLE_KEYS[name];
    hubBarTitle.textContent = browser.i18n.getMessage(key) || name;
  }
  syncHubBar(name, pane);
  if (name === "settings") {
    const item = pane ? setNavItems.find((el) => el.dataset.pane === pane) : null;
    if (item) selectSettingsItem(item);
    else showTabMode();
  }
  syncRailSubs();
  closeSide();
  /* reopen on the view the user left: every switch funnels through here */
  try {
    const saved = browser.storage.local.set({ [DB_KEY.hubLastView]: name });
    if (saved?.catch) saved.catch(err => console.warn("[hub] failed to save the last view:", err));
  } catch (err) {
    console.warn("[hub] failed to save the last view:", err);
  }
}

/**
 * Show the shortcut group that belongs to the view on screen and mark the page
 * it is currently on. The groups are siblings under the settings button, so a
 * switch only swaps the group's contents: the three view icons never move.
 */
function syncRailSubs() {
  const view = currentViewName();
  railSubGroups.forEach((group) => {
    const mine = group.dataset.railView === view;
    group.hidden = !mine;
    if (mine) group.setAttribute("aria-label", browser.i18n.getMessage(VIEW_TITLE_KEYS[view]) || view);
  });
  let active = null;
  if (view === "chat") {
    active = document.querySelector(".view--chat .spane-hub:not([hidden])")?.dataset.pane || null;
  } else if (view === "insight") {
    active = document.querySelector(".view--insight .spane-hub:not([hidden])")?.dataset.pane || null;
  } else if (view === "settings") {
    active = document.querySelector(".view--settings .spane-hub:not([hidden])")?.dataset.pane || null;
    if (!active && tabContent && !tabContent.hidden) {
      active = document.querySelector(".view--settings .nav-tabs .active")?.id || null;
    }
  }
  railSubs.forEach((button) => {
    const key = button.dataset.openInsight || button.dataset.openChat || button.dataset.openPane || button.dataset.openTabpane || null;
    if (key && key === active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  document.body.classList.toggle("rail-sub-active", railSubs.some((btn) => btn.getAttribute("aria-current") === "page"));
}

/**
 * Read the requested view from the address hash: "#view-<name>" or, for a
 * page of that view, "#view-<name>/<page>" ("#view-chat/skills").
 * @returns {{view: string, pane: string|null}} The view and optional pane
 */
function viewFromHash() {
  const rest = location.hash.replace(/^#view-/, "");
  const [name, pane] = rest.split("/");
  if (!VIEW_TITLE_KEYS[name]) return { view: DEFAULT_VIEW, pane: null };
  return { view: name, pane: pane || null };
}

railButtons.forEach((button) => {
  button.addEventListener("click", () => {
    showView(button.dataset.view);
    history.replaceState(null, "", `#view-${button.dataset.view}`);
  });
});

window.addEventListener("hashchange", () => {
  /* only our own view links carry "#view-…"; the embedded pages' tab pills
     (#nav-…) and any other anchor must not flip the view back to chat */
  if (!location.hash.startsWith("#view-")) return;
  paneOriginView = currentViewName();
  const { view, pane } = viewFromHash();
  showView(view, pane);
});

/* ---------------------------------------------------------------- the drawer (narrow sidebar) */
function openSide() {
  document.documentElement.classList.add("ax-side-open");
  document.querySelector(".scrim").hidden = false;
  if (openSideBtn) openSideBtn.setAttribute("aria-expanded", "true");
}

function closeSide() {
  document.documentElement.classList.remove("ax-side-open");
  document.querySelector(".scrim").hidden = true;
  if (openSideBtn) openSideBtn.setAttribute("aria-expanded", "false");
}

document.querySelectorAll("[data-open-side]").forEach((el) => {
  el.addEventListener("click", () => openSide());
});
document.querySelectorAll("[data-close-side]").forEach((el) => {
  el.addEventListener("click", () => closeSide());
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.documentElement.classList.contains("ax-side-open")) closeSide();
});

/* ---------------------------------------------------------------- settings navigation
   Two kinds of entries: the page's own bootstrap tabs (options.js keeps working
   untouched) and panes folded in from the management pages (skills.js binds its
   own markup, which hub.html carries with the same ids). Management pages that
   are still standalone open in a tab, so the hub stays alive. */
function showTabMode() {
  if (tabContent) tabContent.hidden = false;
  hubPanes.forEach((pane) => { pane.hidden = true; });
}

function showHubPane(name) {
  if (tabContent) tabContent.hidden = true;
  hubPanes.forEach((pane) => { pane.hidden = pane.dataset.pane !== name; });
}

function selectSettingsItem(item) {
  setNavItems.forEach((el) => {
    if (el === item) el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });
  if (item.dataset.tab) {
    showTabMode();
    const trigger = document.getElementById(item.dataset.tab);
    if (trigger && window.bootstrap) bootstrap.Tab.getOrCreateInstance(trigger).show();
  } else if (item.dataset.pane) {
    showHubPane(item.dataset.pane);
  }
  syncRailSubs();
}

setNavItems.forEach((item) => {
  item.addEventListener("click", () => {
    /* the "open in a tab" links are not a selection */
    if (!item.dataset.tab && !item.dataset.pane) return;
    if (item.dataset.pane) paneOriginView = "settings";
    selectSettingsItem(item);
    closeSide();
  });
});

/* embedded pages close the drawer themselves once their action has passed its
   error guards (chat.js session chips, insightify.js recipe buttons) */
window.hubCloseSide = closeSide;

/**
 * Open the settings view on one of its pages from an embedded page (the chat
 * and insight "go to configuration" links). In the hub the settings live in
 * this same document, so opening the standalone options page would leave the
 * shell behind — and its freshly saved provider would only reach the chat
 * after a reload. Builds without the hub (Android, the standalone pages) do
 * not define this hook and keep using browser.runtime.openOptionsPage().
 * @param {string} [tabId] - Settings tab to select (default: API providers)
 */
window.hubOpenSettings = (tabId = "aiserver-tab") => {
  showView("settings");
  const item = setNavItems.find((entry) => entry.dataset.tab === tabId);
  if (item) selectSettingsItem(item);
  else showTabMode();
  history.replaceState(null, "", "#view-settings");
};

/* A view requested by an embedded page while the hub is still resolving its
   initial view (the right-click insight flow): applied once the shell is ready,
   so the request cannot be overwritten by the initial view. */
let hubReady = false;
let deferredView = null;

/**
 * Switch views from an embedded page. The context-menu insight flow uses it to
 * bring the insight view forward even when the hub is already open (on the
 * chat, say) — the card must not stream out of sight. The hash follows, so a
 * reload lands on the same view.
 * @param {string} name - insight | chat | settings
 * @param {string} [page] - Optional page inside that view
 */
window.hubShowView = (name, page) => {
  if (!VIEW_TITLE_KEYS[name]) return;
  const target = { name, page: page || null };
  if (!hubReady) {
    deferredView = target;
    return;
  }
  showView(target.name, target.page);
  history.replaceState(null, "", target.page ? `#view-${target.name}/${target.page}` : `#view-${target.name}`);
};

/* ---------------------------------------------------------------- help sheet
   One overlay for the three views: the shell bar's ? button opens it in place
   (nothing navigates, a streaming answer keeps going) and it closes with the x,
   the scrim or Esc. The copy is imported on demand from help/content/<locale>.mjs
   (fetching one language costs nothing for the other fourteen); the tab labels
   reuse the view keys, and the body starts on the view the user is in. */
const helpButton = document.getElementById("b_help");
const helpSheet = document.getElementById("helpSheet");
const helpBody = document.getElementById("helpSheetBody");
const helpTabs = [...document.querySelectorAll(".help-tab[data-help-tab]")];
let helpReturnFocus = null;
let helpBlocks = null;
let helpLoading = null;

/**
 * Which help block matches the view currently on screen (chat is the fallback).
 * @returns {string} insight | chat | settings
 */
function helpTabForCurrentView() {
  const view = document.querySelector(".view:not([hidden])")?.dataset.view;
  return view === "insight" || view === "settings" ? view : "chat";
}

/**
 * Load the help copy once per page, following the UI language. A second call
 * while the import is still running joins it instead of importing again.
 * @returns {Promise<object|null>} Blocks, or null when even English failed
 */
function ensureHelpBlocks() {
  if (helpBlocks) return Promise.resolve(helpBlocks);
  if (!helpLoading) {
    const locale = resolveHelpLocale(browser.i18n?.getUILanguage?.());
    helpLoading = loadHelpBlocks(locale)
      .then((blocks) => { helpBlocks = blocks; return blocks; })
      .catch((err) => { console.warn("[hub] could not load the help copy:", err); return null; })
      .finally(() => { helpLoading = null; });
  }
  return helpLoading;
}

/**
 * Mark one tab as the selected one.
 * @param {string} tab - insight | chat | settings
 */
function markHelpTab(tab) {
  helpTabs.forEach((button) => {
    const active = button.dataset.helpTab === tab;
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
  });
}

/**
 * Render one help block and mark its tab. Before the copy has loaded (and if it
 * could not be loaded at all) the body explains itself instead of staying blank.
 * @param {string} tab - insight | chat | settings
 */
function renderHelpBlock(tab) {
  if (!helpBody) return;
  markHelpTab(tab);
  const block = helpBlocks ? (helpBlocks[tab] || helpBlocks.chat) : null;
  if (block) {
    helpBody.innerHTML = block.html;
  } else {
    helpBody.innerHTML = "";
    const note = document.createElement("p");
    note.textContent = browser.i18n.getMessage("helpUnavailable") || "Help content could not be loaded.";
    helpBody.appendChild(note);
  }
  helpBody.scrollTop = 0;
}

/**
 * Show the overlay on a given block (defaults to the current view's block).
 * The sheet opens immediately and fills in once the copy is imported, so the
 * click responds even on the very first open.
 * @param {string} [tab] - insight | chat | settings
 */
async function openHelpSheet(tab = helpTabForCurrentView()) {
  if (!helpSheet) return;
  helpReturnFocus = document.activeElement;
  helpSheet.hidden = false;
  /* the shell behind the overlay is inert while it is open: the scrim already
     blocks the pointer, this keeps Tab from wandering into hidden buttons */
  document.querySelector(".app")?.setAttribute("inert", "");
  helpSheet.querySelector(".help-sheet__panel")?.focus();
  if (helpBody) helpBody.innerHTML = "";
  markHelpTab(tab);
  await ensureHelpBlocks();
  /* closed again while the import was running: nothing to paint */
  if (helpSheet.hidden) return;
  renderHelpBlock(tab);
}

/** Hide the overlay and give focus back to whatever opened it. */
function closeHelpSheet() {
  if (!helpSheet || helpSheet.hidden) return;
  helpSheet.hidden = true;
  document.querySelector(".app")?.removeAttribute("inert");
  if (helpBody) helpBody.innerHTML = "";
  const back = helpReturnFocus;
  helpReturnFocus = null;
  if (back && back.isConnected && typeof back.focus === "function") back.focus();
}

if (helpButton) helpButton.addEventListener("click", () => openHelpSheet());
helpTabs.forEach((button) => {
  button.addEventListener("click", async () => {
    const tab = button.dataset.helpTab;
    markHelpTab(tab);
    await ensureHelpBlocks();
    if (helpSheet && !helpSheet.hidden) renderHelpBlock(tab);
  });
});
helpSheet?.querySelectorAll("[data-help-close]").forEach((el) => {
  el.addEventListener("click", closeHelpSheet);
});
/* capture phase: Esc closes the help sheet before any other Escape handler runs */
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && helpSheet && !helpSheet.hidden) {
    e.preventDefault();
    closeHelpSheet();
  }
}, true);

/* ---------------------------------------------------------------- styled tooltips
   Native title popups cannot be themed, so while the pointer (or focus) is on
   an element we hold its title in a stash, show our own bubble and restore the
   attribute afterwards. Elements keep the title for accessibility. */
const hubTip = document.createElement("div");
hubTip.className = "hub-tip";
hubTip.setAttribute("role", "tooltip");
hubTip.hidden = true;
document.body.appendChild(hubTip);
let hubTipEl = null;

function showHubTip(el) {
  /* the delayed timer may fire after a list re-render dropped the element */
  if (!el.isConnected) return;
  const text = el.getAttribute("title");
  if (!text || el === hubTipEl) return;
  hideHubTip();
  hubTipEl = el;
  el.dataset.tipStash = text;
  el.removeAttribute("title");
  hubTip.textContent = text;
  hubTip.hidden = false;
  const r = el.getBoundingClientRect();
  const t = hubTip.getBoundingClientRect();
  const x = Math.max(8, Math.min(r.left + r.width / 2 - t.width / 2, window.innerWidth - t.width - 8));
  let y = r.top - t.height - 6;
  if (y < 8) y = r.bottom + 6;
  hubTip.style.left = `${Math.round(x)}px`;
  hubTip.style.top = `${Math.round(y)}px`;
}

function hideHubTip() {
  if (hubTipEl) {
    if (hubTipEl.dataset.tipStash !== undefined) {
      hubTipEl.setAttribute("title", hubTipEl.dataset.tipStash);
      delete hubTipEl.dataset.tipStash;
    }
    hubTipEl = null;
  }
  hubTip.hidden = true;
}

/* Both transitions are delayed. Showing the bubble on the very first mouseover
   flickers wherever the buttons are packed (a sweep across the toolbar rained a
   bubble on every icon, and the bubble kept blinking as the pointer crossed a
   button's own children); the native title popup would also race ours.
   Resting on an element for 450 ms still feels immediate, and the 120 ms grace
   on the way out lets the pointer hop between neighbouring icons without the
   bubble collapsing in between. */
const TIP_SHOW_DELAY_MS = 450;
const TIP_HIDE_DELAY_MS = 120;
let tipShowTimer = null;
let tipHideTimer = null;
/* the element whose bubble is currently being waited for */
let tipPendingEl = null;

function cancelTipShow() {
  if (tipShowTimer) { clearTimeout(tipShowTimer); tipShowTimer = null; }
  tipPendingEl = null;
}
function cancelTipHide() {
  if (tipHideTimer) { clearTimeout(tipHideTimer); tipHideTimer = null; }
}

function scheduleHubTip(el) {
  cancelTipHide();
  /* already showing this very element (its title is stashed, so the lookup
     below cannot find it): just keep it */
  if (el === hubTipEl && !hubTip.hidden) { cancelTipShow(); return; }
  /* the pointer merely moved onto a child of the element we are waiting for:
     restarting the timer here would push the bubble back by another 450 ms */
  if (el === tipPendingEl && tipShowTimer) return;
  cancelTipShow();
  tipPendingEl = el;
  tipShowTimer = setTimeout(() => {
    tipShowTimer = null;
    tipPendingEl = null;
    showHubTip(el);
  }, TIP_SHOW_DELAY_MS);
}

function scheduleHubTipHide() {
  cancelTipShow();
  if (!hubTipEl) return;
  cancelTipHide();
  tipHideTimer = setTimeout(() => {
    tipHideTimer = null;
    hideHubTip();
  }, TIP_HIDE_DELAY_MS);
}

function hideHubTipNow() {
  cancelTipShow();
  cancelTipHide();
  hideHubTip();
}

document.addEventListener("mouseover", (e) => {
  const el = e.target.closest?.("[title]");
  if (el) { scheduleHubTip(el); return; }
  /* moving between children of a tipped / pending element: keep the bubble (or
     the pending timer) instead of starting to hide */
  if (hubTipEl?.contains(e.target) || tipPendingEl?.contains(e.target)) {
    cancelTipHide();
    return;
  }
  scheduleHubTipHide();
});
document.addEventListener("mouseout", (e) => {
  const intoTipper = hubTipEl?.contains(e.relatedTarget) || tipPendingEl?.contains(e.relatedTarget);
  if (intoTipper || e.relatedTarget === hubTip) return;
  /* the pointer may be heading for another tipped element: its own mouseover
     cancels this hide, so sweeping the toolbar shows nothing at all */
  scheduleHubTipHide();
});
document.addEventListener("focusin", (e) => {
  const el = e.target.closest?.("[title]");
  if (!el) return;
  /* keyboard focus answers at once — no delay to sit through */
  cancelTipShow();
  cancelTipHide();
  showHubTip(el);
});
document.addEventListener("focusout", hideHubTipNow);
document.addEventListener("mousedown", hideHubTipNow, true);
window.addEventListener("scroll", hideHubTipNow, true);
window.addEventListener("blur", hideHubTipNow);

document.querySelectorAll('#nav-tab [data-bs-toggle="tab"]').forEach((trigger) => {
  trigger.addEventListener("shown.bs.tab", () => {
    showTabMode();
    setNavItems.forEach((el) => {
      if (el.dataset.tab === trigger.id) el.setAttribute("aria-current", "page");
      else if (el.dataset.tab) el.removeAttribute("aria-current");
    });
    syncRailSubs();
  });
});

/* links that must open in a tab instead of navigating the shell (the About
   pane's homepage / source links use the same hook) */
document.querySelectorAll("[data-open-tab]").forEach((link) => {
  link.addEventListener("click", (e) => {
    e.preventDefault();
    try {
      const opened = browser.tabs.create({ url: browser.runtime.getURL(link.getAttribute("href")) });
      if (opened?.catch) opened.catch(err => console.warn("[hub] failed to open the page:", err));
    } catch (err) {
      console.warn("[hub] failed to open the page:", err);
    }
  });
});

/* deep links from the embedded pages: the composer's three management buttons
   (#view-chat/skills|mcp|runs), the insight side pane's page entries and the
   settings drawer's cross-view links. Each one remembers where it came from so
   a settings pane's back button can return there. */
let paneOriginView = "settings";
const currentViewName = () => document.querySelector(".view:not([hidden])")?.dataset.view || DEFAULT_VIEW;

function goBackFromPane() {
  /* the insight view's pages return to the insight list: the view itself is the
     only place they live now, so there is no other view to go back to */
  if (currentViewName() === "insight") {
    showView("insight");
    history.replaceState(null, "", "#view-insight");
    return;
  }
  /* the chat pages go back to the composer */
  if (currentViewName() === "chat") {
    showView("chat");
    history.replaceState(null, "", "#view-chat");
    return;
  }
  const target = paneOriginView === "insight" || paneOriginView === "chat" ? paneOriginView : "settings";
  showView(target);
  /* leaving a pane: its nav entry un-highlights, the tab one re-highlights */
  const activeTabId = document.querySelector(".nav-tabs .active")?.id;
  setNavItems.forEach((el) => {
    if (el.dataset.pane) el.removeAttribute("aria-current");
    else if (el.dataset.tab && el.dataset.tab === activeTabId) el.setAttribute("aria-current", "page");
  });
  syncRailSubs();
  history.replaceState(null, "", `#view-${target}`);
}

document.querySelectorAll("[data-open-pane]").forEach((el) => {
  el.addEventListener("click", (e) => {
    e.preventDefault();
    paneOriginView = currentViewName();
    const pane = el.dataset.openPane;
    showView("settings", pane);
    history.replaceState(null, "", `#view-settings/${pane}`);
  });
});

/* the insight view's own pages (recipes / anchors / parameters): same view, so
   the rail's insight shortcuts stay on screen and the clicked icon stays lit */
document.querySelectorAll("[data-open-insight]").forEach((el) => {
  el.addEventListener("click", (e) => {
    e.preventDefault();
    const page = el.dataset.openInsight;
    showView("insight", page);
    history.replaceState(null, "", `#view-insight/${page}`);
  });
});

/* the chat view's own pages (scenarios / skills / MCP / run history): same
   rule as the insight pages — the rail keeps the chat group and the icon lit */
document.querySelectorAll("[data-open-chat]").forEach((el) => {
  el.addEventListener("click", (e) => {
    e.preventDefault();
    const page = el.dataset.openChat;
    showView("chat", page);
    history.replaceState(null, "", `#view-chat/${page}`);
  });
});

/* a settings tab reached from the rail: switch the view, then select the tab the
   same way the drawer's own entry does */
document.querySelectorAll("[data-open-tabpane]").forEach((el) => {
  el.addEventListener("click", (e) => {
    e.preventDefault();
    const tabId = el.dataset.openTabpane;
    showView("settings");
    const item = setNavItems.find((entry) => entry.dataset.tab === tabId);
    if (item) selectSettingsItem(item);
    history.replaceState(null, "", "#view-settings");
  });
});

/* the session list lives in the drawer, and the drawer's chat pane follows the
   view: this shortcut turns "chat icon, then hamburger" into one click. */
document.querySelectorAll("[data-open-sessions]").forEach((el) => {
  el.addEventListener("click", (e) => {
    e.preventDefault();
    showView("chat");
    history.replaceState(null, "", "#view-chat");
    openSide();
  });
});

document.querySelectorAll("[data-pane-back]").forEach((btn) => {
  btn.addEventListener("click", goBackFromPane);
});

/* the top-level settings pages lead with the same back affordance; there is no
   pane to close, so it returns to the view the user came from */
document.querySelectorAll("[data-view-back]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = lastOuterView || DEFAULT_VIEW;
    showView(target);
    history.replaceState(null, "", `#view-${target}`);
  });
});

/* Initial view: an explicit "#view-…" hash wins, then the chat deep links
   (?id=/&session=/&find=/&goto= — a scenario or search jump is always a chat
   navigation), then the view the user left last time, then the chat. */
const CHAT_LINK_PARAMS = ["id", "session", "find", "goto"];

function resolveInitialView() {
  if (location.hash.startsWith("#view-")) {
    const { view, pane } = viewFromHash();
    return { view, pane };
  }
  const params = new URLSearchParams(location.search);
  if (CHAT_LINK_PARAMS.some((key) => params.has(key))) return { view: DEFAULT_VIEW, pane: null };
  return null;
}

/* ---------------------------------------------------------------- shell preferences
   Settings → Other: which side the navigation rail sits on and whether it shows
   the names under the icons. Both live on <body> as plain attributes, so a
   CSS-only change is enough and the embedded pages never re-render. Defaults:
   rail on the right (a wide shell reads better with the content column first),
   icon-only (see hub.css). */
const railSideSelect = document.getElementById("railSide");
const railLabelsToggle = document.getElementById("railLabels");
const DEFAULT_RAIL_SIDE = "right";

/**
 * Only an explicit "left" moves the rail; everything else (missing key, a
 * restored backup from an older version, garbage) lands on the default right.
 * @param {*} value - Stored preference value
 * @returns {string} "left" or "right"
 */
function normalizeRailSide(value) {
  return value === "left" ? "left" : DEFAULT_RAIL_SIDE;
}

function applyRailSide(side) {
  const normalized = normalizeRailSide(side);
  document.body.dataset.railSide = normalized;
  if (railSideSelect) railSideSelect.value = normalized;
}

function applyRailLabels(on) {
  document.body.dataset.railLabels = on ? "1" : "0";
  if (railLabelsToggle) railLabelsToggle.checked = !!on;
}

/**
 * Read both shell preferences and put them into effect. Awaited before the
 * initial view so the rail never visibly slides to its other side.
 * @returns {Promise<void>}
 */
async function loadShellPreferences() {
  let data = {};
  try {
    data = await browser.storage.local.get([DB_KEY.hubRailSide, DB_KEY.hubRailLabels]) || {};
  } catch (e) {
    console.warn("[hub] failed to read the rail preferences:", e);
  }
  applyRailSide(data[DB_KEY.hubRailSide]);
  applyRailLabels(data[DB_KEY.hubRailLabels] === true);
}

railSideSelect?.addEventListener("change", () => {
  const side = normalizeRailSide(railSideSelect.value);
  applyRailSide(side);
  browser.storage.local.set({ [DB_KEY.hubRailSide]: side });
});
railLabelsToggle?.addEventListener("change", () => {
  const on = railLabelsToggle.checked;
  applyRailLabels(on);
  browser.storage.local.set({ [DB_KEY.hubRailLabels]: on });
});

/* another window / a restored backup may change them while this one is open */
browser.storage.onChanged?.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes[DB_KEY.hubRailSide]) {
    applyRailSide(changes[DB_KEY.hubRailSide].newValue);
  }
  if (changes[DB_KEY.hubRailLabels]) {
    applyRailLabels(changes[DB_KEY.hubRailLabels].newValue === true);
  }
});

i18n();
/* the About pane reports the installed version straight from the manifest */
const aboutVersion = document.getElementById("aboutVersionValue");
if (aboutVersion) aboutVersion.textContent = browser.runtime.getManifest().version;

(async () => {
  await loadShellPreferences();
  const initial = resolveInitialView();
  if (initial) {
    showView(initial.view, initial.pane);
  } else {
    let saved = null;
    try {
      const data = await browser.storage.local.get(DB_KEY.hubLastView);
      saved = data[DB_KEY.hubLastView];
    } catch (err) {
      console.warn("[hub] failed to read the last view:", err);
    }
    showView(VIEW_TITLE_KEYS[saved] ? saved : DEFAULT_VIEW);
  }
  hubReady = true;
  /* an embedded page asked for a view while we were resolving the initial one */
  if (deferredView) {
    const { name, page } = deferredView;
    deferredView = null;
    showView(name, page);
    history.replaceState(null, "", page ? `#view-${name}/${page}` : `#view-${name}`);
  }
})();
