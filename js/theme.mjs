import { browser } from './browser.mjs';

/**
 * ThemeManager handles theme state management and switching functionality.
 * Only two themes exist (light and dark): the old "auto" option was removed and
 * the toolbar control is a plain toggle — one click flips light ↔ dark. A legacy
 * `auto` value (or a fresh install) is resolved once to the system preference and
 * then stored as an explicit choice, so the theme stops following the system.
 * Implements the singleton pattern to ensure a single instance per page.
 */
export class ThemeManager {
    static instance;
    static STORAGE_KEY = 'theme';

    constructor() {
      if (ThemeManager.instance) {
        return ThemeManager.instance;
      }
      ThemeManager.instance = this;

      this.currentTheme = null;
      this.darkMedia = window.matchMedia('(prefers-color-scheme: dark)');
      this.initPromise = this.initialize();
    }

    /**
     * Resolve a stored value to one of the two supported themes. Anything that
     * is not an explicit choice ("auto" from older versions, a missing key,
     * junk) follows the system preference at the moment it is first seen.
     * @param {*} theme - Stored value
     * @returns {string} 'light' or 'dark'
     */
    resolveTheme(theme) {
      if (theme === 'light' || theme === 'dark') return theme;
      return this.darkMedia?.matches ? 'dark' : 'light';
    }

    /**
     * Initialize theme manager by loading the saved theme from storage
     * Sets up the initial theme and the toggle listener
     */
    async initialize() {
      try {
        // Check if browser API is available
        if (!browser || !browser.storage || !browser.storage.local) {
          console.warn('Browser storage API not available, using the system theme');
          this.currentTheme = this.resolveTheme(null);
          this.applyTheme(this.currentTheme);
          this.updateUI(this.currentTheme);
          this.setupListeners();
          return;
        }

        // Read the theme from storage. A stored "auto" (or nothing at all)
        // becomes an explicit light/dark value right away.
        const data = await browser.storage.local.get(ThemeManager.STORAGE_KEY);
        const stored = data?.[ThemeManager.STORAGE_KEY];
        this.currentTheme = this.resolveTheme(stored);
        if (stored !== this.currentTheme) {
          await browser.storage.local.set({ [ThemeManager.STORAGE_KEY]: this.currentTheme });
        }

        // Initialize DOM theme
        this.applyTheme(this.currentTheme);
        this.updateUI(this.currentTheme);
        this.setupListeners();
      } catch (error) {
        console.error('Failed to initialize theme manager:', error);
        // Fallback to the system preference, without persisting it
        this.currentTheme = this.resolveTheme(null);
        this.applyTheme(this.currentTheme);
        this.updateUI(this.currentTheme);
        this.setupListeners();
      }
    }

    /**
     * Switch GitHub Markdown CSS theme between dark and light versions
     * @param {string} theme - 'dark' or 'light' theme
     */
    switchGitHubMarkdownTheme(theme) {
      const link = document.querySelector('link[href*="github-markdown-dark.css"]') || document.querySelector('link[href*="github-markdown-light.css"]');
      if (!link) return;

      // Replace with appropriate dark/light version of CSS
      const newHref = theme === 'dark' ? '/css/github-markdown-dark.css' : '/css/github-markdown-light.css';

      if (link.href !== newHref) {
        link.href = newHref;
      }
    }

    /**
     * Get the currently active theme
     * @returns {string} 'dark' or 'light'
     */
    getActiveTheme() {
      return this.currentTheme === 'dark' ? 'dark' : 'light';
    }

    /**
     * Apply the specified theme to the document
     * @param {string} theme - 'dark' or 'light'
     */
    applyTheme(theme) {
      const effectiveTheme = theme === 'dark' ? 'dark' : 'light';

      document.documentElement.setAttribute('data-bs-theme', effectiveTheme);
      this.switchGitHubMarkdownTheme(effectiveTheme);
    }

    /**
     * Set the current theme and persist it to storage
     * @param {string} theme - 'dark' or 'light'
     */
    async setTheme(theme) {
      const next = theme === 'dark' ? 'dark' : 'light';
      try {
        // Check if browser API is available
        if (browser && browser.storage && browser.storage.local) {
          await browser.storage.local.set({ [ThemeManager.STORAGE_KEY]: next });
        }
        this.currentTheme = next;
        this.applyTheme(next);
        this.updateUI(next);
      } catch (error) {
        console.error('Failed to set theme:', error);
        // Still apply the theme locally even if storage fails
        this.currentTheme = next;
        this.applyTheme(next);
        this.updateUI(next);
      }
    }

    /**
     * Update every theme toggle button: icon, accessible name and tooltip. The
     * icon shows the action (moon while light, sun while dark). The selector is
     * scoped to [data-theme-toggle] on purpose — the copy/download toolbars still
     * carry the legacy .theme-icon-active class and must never be rewritten.
     * @param {string} theme - Current theme
     * @param {boolean} focus - Whether to focus the toggle
     */
    updateUI(theme, focus = false) {
      const isDark = theme === 'dark';
      const key = isDark ? 'themeSwitchToLight' : 'themeSwitchToDark';
      const label = browser?.i18n?.getMessage?.(key)
        || (isDark ? 'Switch to light theme' : 'Switch to dark theme');
      const icon = isDark ? '#sun-fill' : '#moon-stars-fill';

      const toggles = document.querySelectorAll('[data-theme-toggle]');
      toggles.forEach(btn => {
        btn.setAttribute('aria-label', label);
        btn.setAttribute('title', label);
        btn.querySelector('use')?.setAttribute('href', icon);
      });
      if (focus && toggles.length) toggles[0].focus();
    }

    /**
     * One click flips the theme: the control is a plain button, not a dropdown.
     */
    setupListeners() {
      document.body.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-theme-toggle]');
        if (!btn) return;
        await this.setTheme(this.getActiveTheme() === 'dark' ? 'light' : 'dark');
      });
    }
  }
