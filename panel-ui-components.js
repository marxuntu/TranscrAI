// modules/panel-ui-components.js - FIX PANNELLO NOTE SCORREVOLE (v3.2.0)
console.log("Teams Caption Extractor - Panel UI Components SCROLLABLE NOTES Loading...");

(function() {
  // Verifica che il namespace TeamsCaption.PanelUI esista
  window.TeamsCaption = window.TeamsCaption || {};
  window.TeamsCaption.PanelUI = window.TeamsCaption.PanelUI || {};

  const THEME_KEY = 'teams-caption-theme';
  const ACCENT_KEY = 'teams-caption-accent';
  const STYLE_ID = 'tcx-panel-theme-style';

  function canUseChromeRuntime() {
    try {
      return !!(chrome && chrome.runtime && chrome.runtime.id);
    } catch (error) {
      return false;
    }
  }

  function safeSendMessage(message, callback) {
    if (!canUseChromeRuntime()) return;
    try {
      chrome.runtime.sendMessage(message, callback);
    } catch (error) {
      console.warn('Runtime sendMessage failed', error);
    }
  }

  function safeStorageGet(keys, callback) {
    if (!canUseChromeRuntime() || !chrome?.storage?.local) return;
    try {
      chrome.storage.local.get(keys, callback);
    } catch (error) {
      console.warn('Storage get failed', error);
    }
  }

  function safeStorageSet(items, callback) {
    if (!canUseChromeRuntime() || !chrome?.storage?.local) return;
    try {
      chrome.storage.local.set(items, callback);
    } catch (error) {
      console.warn('Storage set failed', error);
    }
  }

  function getStoredTheme() {
    const stored = localStorage.getItem(THEME_KEY) || 'auto';
    return ['auto', 'light', 'dark'].includes(stored) ? stored : 'auto';
  }

  function parseRgbColor(color) {
    if (!color || color === 'transparent') return null;
    const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/i);
    if (!match) return null;
    const alpha = typeof match[4] !== 'undefined' ? parseFloat(match[4]) : 1;
    if (alpha === 0) return null;
    return {
      r: parseInt(match[1], 10),
      g: parseInt(match[2], 10),
      b: parseInt(match[3], 10)
    };
  }

  function parseHexColor(color) {
    if (!color || color[0] !== '#') return null;
    const hex = color.trim();
    if (hex.length === 4) {
      const r = parseInt(hex[1] + hex[1], 16);
      const g = parseInt(hex[2] + hex[2], 16);
      const b = parseInt(hex[3] + hex[3], 16);
      return { r, g, b };
    }
    if (hex.length === 7 || hex.length === 9) {
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      if (hex.length === 9) {
        const alpha = parseInt(hex.slice(7, 9), 16) / 255;
        if (alpha === 0) return null;
      }
      return { r, g, b };
    }
    return null;
  }

  function parseCssColor(color) {
    return parseRgbColor(color) || parseHexColor(color);
  }

  function detectThemeFromAttributes() {
    const elements = [];
    const seen = new Set();
    const pushElement = (el) => {
      if (el && !seen.has(el)) {
        elements.push(el);
        seen.add(el);
      }
    };

    pushElement(document.documentElement);
    pushElement(document.body);

    const selectors = [
      '.app-container',
      '.ts-app',
      '.ts-app-main',
      '.teams-app',
      '[data-tid="app-layout"]',
      '[data-theme]',
      '[data-tf-theme]',
      '[data-color-scheme]',
      '[data-theme-mode]'
    ];
    selectors.forEach(selector => {
      pushElement(document.querySelector(selector));
    });

    for (const element of elements) {
      if (!element) continue;
      const attrs = [
        element.getAttribute('data-theme'),
        element.getAttribute('data-tf-theme'),
        element.getAttribute('data-theme-id'),
        element.getAttribute('data-theme-name'),
        element.getAttribute('data-color-scheme'),
        element.getAttribute('data-theme-mode')
      ].filter(Boolean);
      for (const attr of attrs) {
        const value = attr.toLowerCase();
        if (value.includes('dark')) return 'dark';
        if (value.includes('light')) return 'light';
      }
      const className = `${element.className || ''}`.toLowerCase();
      if (className.includes('theme-dark') || className.includes('dark')) return 'dark';
      if (className.includes('theme-light') || className.includes('light')) return 'light';
    }
    return null;
  }

  function getCssVarColor(varName) {
    const elements = [
      document.documentElement,
      document.body,
      document.querySelector('.app-container'),
      document.querySelector('.ts-app'),
      document.querySelector('.teams-app')
    ].filter(Boolean);
    for (const element of elements) {
      const value = window.getComputedStyle(element).getPropertyValue(varName).trim();
      if (value) {
        const parsed = parseCssColor(value);
        if (parsed) return parsed;
      }
    }
    return null;
  }

  function getTeamsBaseColor() {
    const selectors = [
      '.app-container',
      '.ts-app',
      '.ts-app-main',
      '.teams-app',
      '#app',
      'body',
      'html'
    ];
    for (const selector of selectors) {
      const element = selector === 'body' ? document.body : selector === 'html' ? document.documentElement : document.querySelector(selector);
      if (!element) continue;
      const color = window.getComputedStyle(element).backgroundColor;
      const parsed = parseCssColor(color);
      if (parsed) return parsed;
    }
    return null;
  }

  function detectTeamsTheme() {
    const attrTheme = detectThemeFromAttributes();
    if (attrTheme) return attrTheme;
    const docScheme = window.getComputedStyle(document.documentElement).colorScheme || '';
    const bodyScheme = document.body ? window.getComputedStyle(document.body).colorScheme : '';
    const scheme = `${docScheme} ${bodyScheme}`.toLowerCase();
    if (scheme.includes('dark')) return 'dark';
    if (scheme.includes('light')) return 'light';
    const cssVars = [
      '--colorNeutralBackground1',
      '--colorNeutralBackground2',
      '--colorNeutralBackground3',
      '--colorNeutralForeground1',
      '--colorNeutralForeground2',
      '--colorNeutralForeground3',
      '--colorNeutralStroke1',
      '--colorBrandBackground',
      '--themePrimary'
    ];
    for (const name of cssVars) {
      const color = getCssVarColor(name);
      if (color) {
        const luminance = (0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b) / 255;
        return luminance < 0.5 ? 'dark' : 'light';
      }
    }
    const rgb = getTeamsBaseColor();
    if (rgb) {
      const luminance = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
      return luminance < 0.5 ? 'dark' : 'light';
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  function resolveTheme(theme) {
    if (theme === 'auto') {
      return detectTeamsTheme();
    }
    return theme;
  }

  function getStoredAccent() {
    return 'teams';
  }

  let lastAutoTheme = null;

  function applyTheme(theme) {
    injectPanelStyles();
    const panel = document.getElementById('teams-caption-extractor-panel');
    if (panel) {
      const resolved = resolveTheme(theme);
      panel.setAttribute('data-theme', resolved);
      lastAutoTheme = resolved;
      panel.setAttribute('data-accent', getStoredAccent());
    }
    localStorage.setItem(THEME_KEY, theme);
  }

  function applyAccent(accent) {
    injectPanelStyles();
    const panel = document.getElementById('teams-caption-extractor-panel');
    if (panel) {
      panel.setAttribute('data-accent', accent);
    }
    localStorage.setItem(ACCENT_KEY, accent);
  }

  const themeMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  if (themeMedia) {
    const themeListener = () => {
      if (getStoredTheme() === 'auto') {
        applyTheme('auto');
      }
    };
    if (themeMedia.addEventListener) {
      themeMedia.addEventListener('change', themeListener);
    } else if (themeMedia.addListener) {
      themeMedia.addListener(themeListener);
    }
  }

  // PERFORMANCE FIX: Reduced theme check frequency from 2s to 10s
  setInterval(() => {
    if (getStoredTheme() !== 'auto') return;
    const nextTheme = detectTeamsTheme();
    if (nextTheme && nextTheme !== lastAutoTheme) {
      const panel = document.getElementById('teams-caption-extractor-panel');
      if (panel) {
        panel.setAttribute('data-theme', nextTheme);
        lastAutoTheme = nextTheme;
      }
    }
  }, 10000);

  function injectPanelStyles() {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = `
      #teams-caption-extractor-panel {
        --tcx-bg: #f3f2f1;
        --tcx-panel: #faf9f8;
        --tcx-card: #ffffff;
        --tcx-text: #201f1e;
        --tcx-muted: #605e5c;
        --tcx-border: #e1dfdd;
        --tcx-accent: #6264a7;
        --tcx-accent-strong: #4f52a5;
        --tcx-accent-soft: rgba(98, 100, 167, 0.14);
        --tcx-highlight: #fbbf24;
        --tcx-highlight-soft: rgba(251, 191, 36, 0.18);
        --tcx-todo: #2563eb;
        --tcx-todo-soft: rgba(37, 99, 235, 0.16);
        --tcx-note: #6264a7;
        --tcx-note-soft: rgba(139, 92, 246, 0.16);
        --tcx-shadow: none;
        --tcx-radius-lg: 12px;
        --tcx-radius-md: 7px;
        --tcx-radius-sm: 4px;
        --tcx-mini-size: 48px;
        background: var(--tcx-bg) !important;
        color: var(--tcx-text) !important;
        border-left: 1px solid var(--tcx-border) !important;
        box-shadow: var(--tcx-shadow) !important;
        font-family: "Bahnschrift", "Trebuchet MS", sans-serif;
        border-radius: 0;
        padding: 4px;
        box-sizing: border-box;
        font-size: 11px;
      }
      /* SAFETY NET: Hide orphaned notes container */
      #teams-caption-extractor-panel > #personal-notes-container {
        display: none !important;
      }
      #teams-caption-extractor-panel[data-accent="blue"] {
        --tcx-accent: #2457d6;
        --tcx-accent-strong: #1d4ed8;
        --tcx-accent-soft: rgba(36, 87, 214, 0.16);
      }
      #teams-caption-extractor-panel[data-accent="teams"] {
        --tcx-accent: #6264a7;
        --tcx-accent-strong: #4f52a5;
        --tcx-accent-soft: rgba(98, 100, 167, 0.18);
      }
      #teams-caption-extractor-panel[data-theme="dark"] {
        --tcx-bg: #1f1f1f;
        --tcx-panel: #252525;
        --tcx-card: #2b2b2b;
        --tcx-text: #f3f2f1;
        --tcx-muted: #c8c6c4;
        --tcx-border: #3a3a3a;
        --tcx-accent: #8a8bd9;
        --tcx-accent-strong: #7475c8;
        --tcx-accent-soft: rgba(138, 139, 217, 0.18);
        --tcx-highlight: #fbbf24;
        --tcx-highlight-soft: rgba(251, 191, 36, 0.22);
        --tcx-todo: #60a5fa;
        --tcx-todo-soft: rgba(96, 165, 250, 0.18);
        --tcx-note: #c4b5fd;
        --tcx-note-soft: rgba(196, 181, 253, 0.2);
        --tcx-shadow: none;
        background: var(--tcx-bg) !important;
      }
      #teams-caption-extractor-panel.minimized {
        width: var(--tcx-mini-size) !important;
        height: var(--tcx-mini-size) !important;
        padding: 4px;
        border-radius: 0;
        background: rgba(255, 255, 255, 0.88) !important;
        backdrop-filter: blur(10px);
      }
      #teams-caption-extractor-panel[data-theme="dark"].minimized {
        background: rgba(21, 28, 36, 0.82) !important;
      }
      .tcx-resize-handle {
        position: absolute;
        left: -4px;
        top: 0;
        width: 8px;
        height: 100%;
        cursor: ew-resize;
        z-index: 5;
        background: transparent;
      }
      .tcx-resize-handle::before {
        content: '';
        position: absolute;
        left: 3px;
        top: 8px;
        width: 2px;
        height: calc(100% - 16px);
        border-radius: 2px;
        background: rgba(100, 116, 139, 0.25);
      }
      #teams-caption-extractor-panel[data-theme="dark"] .tcx-resize-handle::before {
        background: rgba(148, 163, 184, 0.35);
      }
      #teams-caption-extractor-panel.tcx-resize-active {
        transition: none !important;
      }
      #caption-extractor-wrapper.tcx-resize-active {
        transition: none !important;
      }
      #teams-caption-extractor-panel.minimized .tcx-header {
        padding: 4px !important;
        height: auto !important;
        justify-content: center;
      }
      #teams-caption-extractor-panel.minimized .tcx-controls {
        gap: 4px;
      }
      .tcx-header {
        background: transparent !important;
        border-bottom: none !important;
        padding: 4px 8px 2px !important;
      }
      #teams-caption-extractor-panel.minimized .tcx-tab-label,
      #teams-caption-extractor-panel.minimized .tcx-pill-label,
      #teams-caption-extractor-panel.minimized .tcx-btn {
        font-size: 9px !important;
      }
      #teams-caption-extractor-panel.minimized .tcx-tab {
        padding: 6px 6px !important;
      }
      .tcx-brand {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .tcx-brand-icon {
        width: 18px;
        height: 18px;
        border-radius: 4px;
        border: 1px solid var(--tcx-border);
        background: var(--tcx-card);
        object-fit: contain;
        display: block;
      }
      .tcx-brand-fallback {
        width: 18px;
        height: 18px;
        border-radius: 4px;
        border: 1px solid var(--tcx-border);
        background: var(--tcx-panel);
        color: var(--tcx-accent-strong);
        font-size: 10px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        letter-spacing: 0.3px;
      }
      .tcx-brand-text {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .tcx-brand-title {
        font-size: 12px;
        font-weight: 700;
        color: var(--tcx-text);
        line-height: 1.1;
      }
      .tcx-brand-subtitle {
        font-size: 8px;
        color: var(--tcx-muted);
      }
      .tcx-controls {
        display: flex;
        gap: 4px;
        align-items: center;
      }
      .tcx-btn {
        border-radius: var(--tcx-radius-sm);
        border: 1px solid var(--tcx-border);
        background: var(--tcx-card);
        color: var(--tcx-text);
        cursor: pointer;
        transition: all 0.2s ease;
        font-size: 10px;
        height: 24px;
        padding: 0 6px;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .tcx-btn:hover {
        transform: translateY(-1px);
      }
      .tcx-btn--icon {
        width: 22px !important;
        height: 22px !important;
        border-radius: var(--tcx-radius-sm) !important;
        background: var(--tcx-card) !important;
        border: 1px solid var(--tcx-border) !important;
        color: var(--tcx-text) !important;
        box-shadow: none !important;
        font-weight: 600 !important;
      }
      .tcx-btn--primary {
        background: var(--tcx-accent);
        border-color: var(--tcx-accent);
        color: #fff;
        padding: 0 8px;
        height: 24px;
      }
      .tcx-btn--primary:hover {
        background: var(--tcx-accent-strong);
        border-color: var(--tcx-accent-strong);
      }
      .tcx-btn--danger {
        background: rgba(220, 38, 38, 0.12);
        border-color: rgba(220, 38, 38, 0.4);
        color: #dc2626;
      }
      .tcx-btn--danger:hover {
        background: rgba(220, 38, 38, 0.2);
      }
      #info-container,
      #actions-container {
        background: var(--tcx-panel) !important;
        border: 1px solid var(--tcx-border) !important;
        border-radius: var(--tcx-radius-md) !important;
        box-shadow: none !important;
      }
      #info-container {
        margin: 4px 6px 0 6px !important;
        padding: 4px !important;
      }
      #actions-container {
        margin: 6px 6px 0 6px !important;
        padding: 4px !important;
        display: flex !important;
        flex-direction: column !important;
        gap: 6px !important;
        flex: 1 1 auto !important;
        min-height: 0 !important;
        overflow: hidden;
      }
      #captions-container,
      #personal-notes-container {
        background: var(--tcx-card) !important;
        border: 1px solid var(--tcx-border) !important;
        border-radius: var(--tcx-radius-md) !important;
        box-shadow: none !important;
        flex: 0 1 auto !important;
        flex-grow: 0 !important;
      }
      #tcx-captions-slot #captions-container,
      #tcx-notes-slot #personal-notes-container {
        margin: 0 !important;
        padding: 6px 0 0 0 !important;
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
      }
      /* CRITICAL FIX: Rimosso CSS aggressivo che nascondeva container vuoti.
         Questo impediva la visualizzazione delle caption in tempo reale */
      /* CRITICAL FIX: Rimosso display:none che nascondeva le captions.
         Il selettore :has() annidato non funziona in tutti i browser.
         Ora il slot è sempre visibile e il container si ridimensiona automaticamente */
      #tcx-captions-slot {
        display: flex !important;
        flex-direction: column;
        min-height: 0;
        flex: 1 1 auto;
      }
      .tcx-tab-view[data-tab="transcript"] .tcx-card--scroll {
        flex: 0 0 auto;
      }
      .tcx-tab-view[data-tab="transcript"] .tcx-card--scroll:has(#captions-container:has(.transcript-entry, .transcript-paragraph, [data-caption-id])) {
        flex: 1 1 auto;
      }
      /* CRITICAL FIX: Rimosso CSS che nascondeva captions-container quando vuoto.
         Questo causava problemi di visibilità quando le caption arrivavano.
         Ora il container è sempre visibile ma si ridimensiona naturalmente */
      #captions-container:empty {
        min-height: 50px;
      }
      /* ===== GLOBAL SCROLLBAR STYLES ===== */
      /* Light theme scrollbars */
      #teams-caption-extractor-panel ::-webkit-scrollbar {
        width: 8px;
        height: 8px;
      }
      #teams-caption-extractor-panel ::-webkit-scrollbar-track {
        background: transparent;
        border-radius: 4px;
      }
      #teams-caption-extractor-panel ::-webkit-scrollbar-thumb {
        background: rgba(100, 116, 139, 0.3);
        border-radius: 4px;
        border: 2px solid transparent;
        background-clip: padding-box;
      }
      #teams-caption-extractor-panel ::-webkit-scrollbar-thumb:hover {
        background: rgba(100, 116, 139, 0.5);
        border: 2px solid transparent;
        background-clip: padding-box;
      }
      #teams-caption-extractor-panel ::-webkit-scrollbar-corner {
        background: transparent;
      }

      /* Dark theme scrollbars - elegant thin style */
      #teams-caption-extractor-panel[data-theme="dark"] ::-webkit-scrollbar {
        width: 6px;
        height: 6px;
      }
      #teams-caption-extractor-panel[data-theme="dark"] ::-webkit-scrollbar-track {
        background: rgba(255, 255, 255, 0.03);
        border-radius: 3px;
        margin: 2px;
      }
      #teams-caption-extractor-panel[data-theme="dark"] ::-webkit-scrollbar-thumb {
        background: linear-gradient(180deg, rgba(148, 163, 184, 0.4) 0%, rgba(100, 116, 139, 0.3) 100%);
        border-radius: 3px;
        min-height: 30px;
      }
      #teams-caption-extractor-panel[data-theme="dark"] ::-webkit-scrollbar-thumb:hover {
        background: linear-gradient(180deg, rgba(148, 163, 184, 0.6) 0%, rgba(100, 116, 139, 0.5) 100%);
      }
      #teams-caption-extractor-panel[data-theme="dark"] ::-webkit-scrollbar-thumb:active {
        background: var(--tcx-accent);
      }
      #teams-caption-extractor-panel[data-theme="dark"] ::-webkit-scrollbar-corner {
        background: transparent;
      }
      #info-container label {
        font-size: 11px !important;
        color: var(--tcx-muted) !important;
        letter-spacing: 0.2px;
      }
      .tcx-label {
        font-size: 11px;
        color: var(--tcx-muted);
        letter-spacing: 0.2px;
      }
      #info-container input {
        border-radius: var(--tcx-radius-sm) !important;
        border: 1px solid var(--tcx-border) !important;
        padding: 5px 8px !important;
        font-size: 11px !important;
        height: 26px !important;
        background: var(--tcx-card) !important;
        color: var(--tcx-text) !important;
      }
      .tcx-info-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }
      .tcx-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .tcx-field--full {
        grid-column: 1 / -1;
      }
      .tcx-input-row {
        display: flex;
        gap: 6px;
        align-items: center;
      }
      .tcx-actions {
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex: 1 1 auto;
        min-height: 0;
      }
      .tcx-tabs {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
        background: transparent;
        padding: 0;
        border: none;
      }
      .tcx-tab {
        border: 1px solid var(--tcx-border);
        border-radius: 8px;
        background: var(--tcx-card);
        font-size: 10px;
        padding: 6px 10px;
        cursor: pointer;
        transition: all 0.2s ease;
        color: #6264a7;
        font-weight: 700;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        min-width: 0;
      }
      .tcx-tab-icon {
        width: 20px;
        height: 20px;
        border-radius: 6px;
        background: var(--tcx-panel);
        color: var(--tcx-accent-strong);
        font-size: 12px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-weight: 700;
        border: 1px solid var(--tcx-border);
        flex: 0 0 auto;
      }
      .tcx-tab-label {
        font-size: 10px;
        font-weight: 700;
        color: #6264a7;
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .tcx-tag-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 2px;
        padding: 1px 2px;
        border-radius: 999px;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(15, 23, 42, 0.04);
        box-shadow: none;
        margin-left: 6px;
      }
      #teams-caption-extractor-panel[data-theme="dark"] .tcx-tag-pill {
        background: rgba(148, 163, 184, 0.08);
        border: 1px solid rgba(148, 163, 184, 0.25);
        box-shadow: none;
      }
      .tcx-tag-pill-btn {
        border: 1px solid transparent;
        background: transparent;
        color: var(--tcx-muted);
        font-size: 9px;
        font-weight: 700;
        height: 16px;
        min-width: 16px;
        padding: 0 3px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 3px;
        border-radius: 999px;
        cursor: pointer;
        transition: all 0.2s ease;
      }
      .tcx-tag-pill-btn .tcx-tag-pill-count {
        font-size: 8px;
        font-weight: 600;
      }
      .tcx-tag-pill-btn[data-button-type="highlight"][data-active="true"] {
        background: var(--tcx-highlight-soft);
        color: var(--tcx-highlight);
        border-color: rgba(251, 191, 36, 0.45);
      }
      .tcx-tag-pill-btn[data-button-type="todo"][data-active="true"] {
        background: var(--tcx-todo-soft);
        color: var(--tcx-todo);
        border-color: rgba(37, 99, 235, 0.35);
      }
      .tcx-tag-pill-btn[data-button-type="note"][data-active="true"] {
        background: var(--tcx-note-soft);
        color: var(--tcx-note);
        border-color: rgba(139, 92, 246, 0.4);
      }
      .tcx-tag-pill-btn:hover {
        transform: translateY(-1px);
        color: var(--tcx-text);
      }
      .tcx-tab.active {
        background: rgba(98, 100, 167, 0.12);
        color: #6264a7;
        border-color: #6264a7;
        box-shadow: none;
      }
      .tcx-tab.active .tcx-tab-label {
        color: #6264a7;
      }
      .tcx-tab-content {
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex: 1 1 auto;
        min-height: 0;
        overflow: hidden;
      }
      .tcx-tab-view {
        display: none;
        flex-direction: column;
        gap: 6px;
        flex: 1 1 auto;
        min-height: 0;
        animation: tcxFade 0.2s ease;
      }
      .tcx-actions[data-tab="transcript"] .tcx-tab-view[data-tab="transcript"],
      .tcx-actions[data-tab="screens"] .tcx-tab-view[data-tab="screens"],
      .tcx-actions[data-tab="notes"] .tcx-tab-view[data-tab="notes"],
      .tcx-actions[data-tab="recap"] .tcx-tab-view[data-tab="recap"],
      .tcx-actions[data-tab="settings"] .tcx-tab-view[data-tab="settings"],
      .tcx-actions[data-tab="upload"] .tcx-tab-view[data-tab="upload"],
      .tcx-actions[data-tab="export"] .tcx-tab-view[data-tab="export"] {
        display: flex;
      }
      .tcx-actions[data-tab="export"] .tcx-tab-view[data-tab="export"],
      .tcx-actions[data-tab="upload"] .tcx-tab-view[data-tab="upload"],
      .tcx-actions[data-tab="settings"] .tcx-tab-view[data-tab="settings"],
      .tcx-actions[data-tab="recap"] .tcx-tab-view[data-tab="recap"] {
        overflow-y: auto;
        padding-right: 2px;
      }
      .tcx-card {
        background: var(--tcx-card);
        border: 1px solid var(--tcx-border);
        border-radius: var(--tcx-radius-md);
        padding: 6px;
        box-shadow: none;
      }
      .tcx-card-title {
        font-weight: 700;
        font-size: 11px;
        margin-bottom: 6px;
      }
      .tcx-card-note {
        margin-top: 4px;
        font-size: 9px;
        color: var(--tcx-muted);
      }
      .tcx-recap-actions {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
      .tcx-recap-output {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .tcx-recap-section {
        border: 1px dashed var(--tcx-border);
        border-radius: var(--tcx-radius-sm);
        padding: 6px;
        background: var(--tcx-card);
      }
      .tcx-recap-label {
        font-weight: 700;
        font-size: 10px;
        margin-bottom: 4px;
      }
      .tcx-recap-body {
        font-size: 10px;
        line-height: 1.4;
        white-space: pre-wrap;
      }
      .tcx-screens-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        overflow-y: auto;
        padding-right: 4px;
      }
      .tcx-screens-item {
        display: grid;
        grid-template-columns: 72px 1fr;
        gap: 8px;
        align-items: start;
        padding: 8px;
        border: 1px solid var(--tcx-border);
        border-radius: var(--tcx-radius-md);
        background: var(--tcx-card);
      }
      .tcx-screens-thumb {
        width: 72px;
        height: 48px;
        border-radius: var(--tcx-radius-sm);
        border: 1px solid var(--tcx-border);
        object-fit: cover;
        cursor: pointer;
      }
      .tcx-screens-title {
        font-size: 11px;
        font-weight: 600;
        color: var(--tcx-text);
      }
      .tcx-screens-meta {
        font-size: 10px;
        color: var(--tcx-muted);
      }
      .tcx-screens-item--compact {
        grid-template-columns: 56px 1fr;
        padding: 6px;
      }
      .tcx-screens-item--compact .tcx-screens-thumb {
        width: 56px;
        height: 36px;
      }
      .tcx-screens-preview {
        display: none;
        flex-direction: column;
        gap: 8px;
        overflow-y: auto;
        min-height: 0;
      }
      .tcx-screens-preview-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        position: sticky;
        top: 0;
        background: var(--tcx-card);
        padding-bottom: 4px;
        border-bottom: 1px solid var(--tcx-border);
      }
      .tcx-screens-preview-image {
        width: 100%;
        border-radius: var(--tcx-radius-md);
        border: 1px solid var(--tcx-border);
        box-shadow: 0 10px 18px rgba(0, 0, 0, 0.12);
      }
      .tcx-screens-preview-meta {
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: 10px;
        color: var(--tcx-muted);
      }
      .tcx-transcript-screens {
        margin-top: 8px;
        padding-top: 8px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .tcx-transcript-screens-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }
      .tcx-transcript-screens-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-height: 160px;
        overflow-y: auto;
        padding-right: 4px;
      }
      .tcx-screens-actions {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        margin-top: 6px;
      }
      .tcx-btn-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 6px;
        align-items: stretch;
      }
      .tcx-pill-btn {
        border: 1px solid var(--tcx-border);
        border-radius: var(--tcx-radius-sm);
        padding: 3px 6px;
        background: var(--tcx-card);
        font-size: 10px;
        cursor: pointer;
        transition: all 0.2s ease;
        font-weight: 600;
        color: var(--tcx-text);
        min-height: 22px;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        width: 100%;
        flex-wrap: wrap;
        text-align: center;
      }
      .tcx-pill-btn--no-icon {
        gap: 0;
      }
      .tcx-pill-icon {
        width: 16px;
        height: 16px;
        border-radius: 4px;
        background: var(--tcx-accent-soft);
        color: var(--tcx-accent-strong);
        font-size: 11px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-weight: 700;
        letter-spacing: 0.3px;
        flex: 0 0 auto;
      }
      .tcx-pill-label {
        font-size: 10px;
        font-weight: 600;
        white-space: normal;
        text-align: center;
      }
      .tcx-pill-btn:hover {
        border-color: var(--tcx-accent);
        color: var(--tcx-accent);
        transform: translateY(-1px);
      }
      .tcx-pill-btn--danger {
        border-color: rgba(220, 38, 38, 0.5);
        background: rgba(220, 38, 38, 0.08);
        color: #b91c1c;
      }
      .tcx-pill-btn--danger .tcx-pill-icon {
        background: rgba(220, 38, 38, 0.12);
        color: #b91c1c;
      }
      .tcx-card--scroll {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
        overflow: hidden;
      }
      .tcx-slot {
        flex: 1 1 auto;
        min-height: 0;
        display: flex;
        flex-direction: column;
      }
      .transcript-entry {
        background: var(--tcx-card) !important;
        border: 1px solid var(--tcx-border) !important;
        border-radius: var(--tcx-radius-md) !important;
        box-shadow: none !important;
      }
      .transcript-entry + .transcript-entry {
        margin-top: 4px !important;
      }
      .transcript-speaker {
        color: inherit;
        font-weight: 700;
      }
      .note-item {
        background: var(--tcx-highlight-soft) !important;
        border: 1px solid var(--tcx-border) !important;
        border-radius: var(--tcx-radius-sm) !important;
      }
      .tcx-section {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .tcx-section-title {
        font-size: 9px;
        color: var(--tcx-muted);
        text-transform: uppercase;
        letter-spacing: 0.6px;
      }
      .tcx-chip-group {
        display: flex;
        gap: 5px;
        flex-wrap: wrap;
      }
      .tcx-chip {
        border: 1px solid var(--tcx-border);
        border-radius: var(--tcx-radius-sm);
        padding: 4px 7px;
        font-size: 9px;
        background: var(--tcx-card);
        cursor: pointer;
        transition: all 0.2s ease;
        color: var(--tcx-text);
        font-weight: 600;
      }
      .tcx-chip.active {
        background: var(--tcx-accent);
        border-color: var(--tcx-accent);
        color: white;
      }
      .tcx-row {
        display: flex;
        gap: 6px;
        align-items: center;
        flex-wrap: wrap;
      }
      .tcx-row--nowrap {
        flex-wrap: nowrap;
      }
      .tcx-row--nowrap .tcx-btn {
        flex: 0 0 auto;
      }
      .tcx-field-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 6px;
      }
      .tcx-input,
      .tcx-select,
      .tcx-textarea {
        border: 1px solid var(--tcx-border);
        border-radius: var(--tcx-radius-sm);
        padding: 4px 7px;
        font-size: 10px;
        background: var(--tcx-card);
        color: var(--tcx-text);
      }
      .tcx-textarea {
        min-height: 72px;
        resize: vertical;
      }
      .tcx-toggle {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 10px;
        color: var(--tcx-text);
      }
      .tcx-actions-row {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
      #notes-input-container {
        display: none;
      }
      @keyframes tcxFade {
        from { opacity: 0; transform: translateY(6px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes tcxRecPulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.3; }
      }
      .tcx-rec-indicator {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 1px 6px 1px 4px;
        border-radius: 4px;
        background: rgba(239, 68, 68, 0.12);
        font-size: 9px;
        font-weight: 700;
        color: #dc2626;
        letter-spacing: 0.5px;
        margin-left: 6px;
        flex-shrink: 0;
      }
      .tcx-rec-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #ef4444;
        animation: tcxRecPulse 1.4s ease-in-out infinite;
        flex-shrink: 0;
      }
      .tcx-rec-indicator--ended {
        background: rgba(107, 114, 128, 0.12);
        color: #6b7280;
      }
      .tcx-rec-indicator--ended .tcx-rec-dot {
        background: #6b7280;
        animation: none;
      }
      #teams-caption-extractor-panel[data-theme="dark"] .tcx-rec-indicator {
        background: rgba(239, 68, 68, 0.2);
        color: #f87171;
      }
      #teams-caption-extractor-panel[data-theme="dark"] .tcx-rec-indicator--ended {
        background: rgba(107, 114, 128, 0.2);
        color: #9ca3af;
      }
      @media (max-width: 380px) {
        .tcx-tabs {
          grid-template-columns: repeat(2, 1fr);
        }
        .tcx-btn-grid {
          grid-template-columns: 1fr;
        }
        .tcx-info-grid {
          grid-template-columns: 1fr;
        }
        .tcx-brand-subtitle {
          display: none;
        }
      }
      @media (max-width: 330px) {
        .tcx-btn--icon {
          width: 24px !important;
          height: 24px !important;
          font-size: 11px;
        }
        .tcx-tabs {
          grid-template-columns: repeat(2, 1fr);
        }
      }
    `;
  }
  
  /**
   * Crea l'header del pannello
   */
  function createHeader() {
    const header = document.createElement('div');
    header.className = TeamsCaption.state.isMinimized ? 'tcx-header tcx-header--mini' : 'tcx-header';
    header.style.padding = TeamsCaption.state.isMinimized ? '4px' : '4px 6px 2px';
    header.style.display = 'flex';
    header.style.justifyContent = TeamsCaption.state.isMinimized ? 'center' : 'space-between';
    header.style.alignItems = TeamsCaption.state.isMinimized ? 'center' : 'flex-start';
    header.style.height = TeamsCaption.state.isMinimized ? '36px' : '38px';
    header.style.flexShrink = '0'; // Non si riduce mai
    
    const titleWrap = document.createElement('div');
    titleWrap.className = 'tcx-brand';

    const appIcon = document.createElement('img');
    appIcon.className = 'tcx-brand-icon';
    appIcon.alt = 'TranscrAI';
    let iconUrl = '';
    try {
      iconUrl = chrome?.runtime?.getURL ? chrome.runtime.getURL('icons/icon48.png') : '';
    } catch (error) {
      iconUrl = '';
    }
    if (iconUrl) {
      appIcon.src = iconUrl;
    } else {
      appIcon.style.display = 'none';
    }
    
    const textWrap = document.createElement('div');
    textWrap.className = 'tcx-brand-text';

    const title = document.createElement('div');
    title.textContent = TeamsCaption.state.isMinimized ? '' : 'TranscrAI';
    title.className = 'tcx-brand-title';
    
    const subtitle = document.createElement('div');
    subtitle.textContent = TeamsCaption.state.isMinimized ? '' : 'Meeting console';
    subtitle.className = 'tcx-brand-subtitle';

    textWrap.appendChild(title);
    textWrap.appendChild(subtitle);
    // Recording indicator (REC) - visible when capturing captions
    const recIndicator = document.createElement('span');
    recIndicator.className = 'tcx-rec-indicator';
    recIndicator.id = 'tcx-rec-indicator';
    const recDot = document.createElement('span');
    recDot.className = 'tcx-rec-dot';
    const recLabel = document.createElement('span');
    recLabel.textContent = 'REC';
    recIndicator.appendChild(recDot);
    recIndicator.appendChild(recLabel);

    // Determine recording indicator state
    const hasCaptions = TeamsCaption.state.captions && TeamsCaption.state.captions.length > 0;
    const meetingEnded = TeamsCaption.state._meetingEnded === true;
    if (TeamsCaption.state.isMinimized) {
      recIndicator.style.display = 'none';
    } else if (meetingEnded) {
      recIndicator.classList.add('tcx-rec-indicator--ended');
      recLabel.textContent = 'ENDED';
    } else if (!TeamsCaption.isActive || !hasCaptions) {
      recIndicator.style.display = 'none';
    }

    titleWrap.appendChild(appIcon);
    titleWrap.appendChild(textWrap);
    titleWrap.appendChild(recIndicator);
    appIcon.addEventListener('error', () => {
      appIcon.style.display = 'none';
      if (!titleWrap.querySelector('.tcx-brand-fallback')) {
        const fallback = document.createElement('span');
        fallback.className = 'tcx-brand-fallback';
        fallback.textContent = 'TR';
        titleWrap.insertBefore(fallback, textWrap);
      }
    });
    if (!iconUrl) {
      const fallback = document.createElement('span');
      fallback.className = 'tcx-brand-fallback';
      fallback.textContent = 'TR';
      titleWrap.insertBefore(fallback, textWrap);
    }

    if (TeamsCaption.state.isMinimized) {
      textWrap.style.display = 'none';
    }
    
    const controlsContainer = document.createElement('div');
    controlsContainer.className = 'tcx-controls';
    controlsContainer.style.display = 'flex';
    controlsContainer.style.alignItems = 'center';
    controlsContainer.style.gap = '4px';
    
    // Pulsante minimizza/espandi
    const minimizeBtn = document.createElement('button');
    minimizeBtn.className = 'tcx-btn tcx-btn--icon';
    if (TeamsCaption.state.isMinimized) {
      minimizeBtn.textContent = '<';
      minimizeBtn.title = 'Restore panel';
    } else {
      minimizeBtn.textContent = '-';
      minimizeBtn.title = 'Minimize panel';
    }
    
    minimizeBtn.addEventListener('click', () => {
      TeamsCaption.EventBus.publish('TOGGLE_MINIMIZE');
    });
    
    
    controlsContainer.appendChild(minimizeBtn);
    
    // Resize button (expand or restore width)
    if (!TeamsCaption.state.isMinimized) {
      const resizeBtn = document.createElement('button');
      resizeBtn.className = 'tcx-btn tcx-btn--icon';
      
      resizeBtn.textContent = TeamsCaption.state.isExpanded ? '>' : '<';
      resizeBtn.title = TeamsCaption.state.isExpanded ? 'Restore width' : 'Expand width';
      
      resizeBtn.addEventListener('click', () => {
        if (TeamsCaption.state.dockMode) {
          TeamsCaption.state.dockMode = false;
        }
        TeamsCaption.EventBus.publish('TOGGLE_EXPANDED');
      });
      
      controlsContainer.appendChild(resizeBtn);
    }

    if (!TeamsCaption.state.isMinimized) {
      const modeBtn = document.createElement('button');
      modeBtn.className = 'tcx-btn tcx-btn--icon';
      const isFullscreen = TeamsCaption.state.panelMode === 'fullscreen';
      modeBtn.textContent = isFullscreen ? 'COL' : 'FS';
      modeBtn.title = isFullscreen ? 'Docked column view' : 'Fullscreen view';
      modeBtn.addEventListener('click', () => {
        TeamsCaption.EventBus.publish('TOGGLE_PANEL_MODE');
      });
      controlsContainer.appendChild(modeBtn);

      const themeBtn = document.createElement('button');
      themeBtn.className = 'tcx-btn tcx-btn--icon';
      const setThemeLabel = (theme) => {
        const label = theme === 'light' ? 'L' : theme === 'dark' ? 'D' : 'A';
        const title = theme === 'light' ? 'Light' : theme === 'dark' ? 'Dark' : 'Auto';
        themeBtn.textContent = label;
        themeBtn.title = `Theme: ${title}`;
      };
      let currentTheme = getStoredTheme();
      setThemeLabel(currentTheme);
      themeBtn.addEventListener('click', () => {
        const nextTheme = currentTheme === 'auto' ? 'light' : currentTheme === 'light' ? 'dark' : 'auto';
        applyTheme(nextTheme);
        currentTheme = nextTheme;
        setThemeLabel(currentTheme);
      });
      controlsContainer.appendChild(themeBtn);

    const settingsBtn = document.createElement('button');
      settingsBtn.className = 'tcx-btn tcx-btn--icon';
      settingsBtn.title = 'Settings';
      settingsBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6zm8.4 3.8a6.5 6.5 0 0 0-.1-.9l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-1.6-.9l-.4-2.5h-4l-.4 2.5c-.6.2-1.1.5-1.6.9l-2.4-1-2 3.4 2 1.6a6.5 6.5 0 0 0 0 1.8l-2 1.6 2 3.4 2.4-1c.5.4 1 .7 1.6.9l.4 2.5h4l.4-2.5c.6-.2 1.1-.5 1.6-.9l2.4 1 2-3.4-2-1.6c.1-.3.1-.6.1-.9z" fill="currentColor"/></svg>';
      settingsBtn.addEventListener('click', () => {
        if (TeamsCaption.PanelUI?.setTab) {
          TeamsCaption.PanelUI.setTab('settings');
        }
      });
      controlsContainer.appendChild(settingsBtn);
    }

    if (!TeamsCaption.state.isMinimized) {
      const archiveBtn = document.createElement('button');
      archiveBtn.className = 'tcx-btn tcx-btn--icon';
      archiveBtn.textContent = 'AR';
      archiveBtn.title = 'Open archive';
      archiveBtn.addEventListener('click', () => {
        const archiveUrl = localStorage.getItem('tcx-archive-url') || 'https://your-archive.vercel.app';
        window.open(archiveUrl, '_blank', 'noopener');
      });
      controlsContainer.appendChild(archiveBtn);
    }
    
    header.appendChild(titleWrap);
    header.appendChild(controlsContainer);
    
    return header;
  }
  
  // Aggiungi questa funzione per migliorare il rilevamento dello stato di editing
  function setupEditingFlags() {
    // Flag per controllare lo stato di editing
    window.TeamsCaption.isEditingText = false;
    
    // Funzione per aggiornare lo stato di editing
    const setEditing = (isEditing) => {
      const old = window.TeamsCaption.isEditingText;
      window.TeamsCaption.isEditingText = isEditing;
      if (old !== isEditing) {
        console.log(`Editing state changed to: ${isEditing ? 'editing' : 'not editing'}`);
      }
    };
    
    // Monitora tutti gli eventi di focus/blur nel pannello
    document.addEventListener('focusin', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        // Verifica se e nel nostro pannello
        const panel = e.target.closest('#teams-caption-extractor-panel');
        if (panel) {
          setEditing(true);
        }
      }
    }, true);
    
    document.addEventListener('focusout', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        const panel = e.target.closest('#teams-caption-extractor-panel');
        if (panel) {
          // Piccolo ritardo per gestire click su altri elementi
          setTimeout(() => {
            // Controlla se il focus e ancora su un input del pannello
            const activeElement = document.activeElement;
            const activeInPanel = activeElement && activeElement.closest('#teams-caption-extractor-panel');
            const isInputOrTextarea = activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA');
            
            if (!activeInPanel || !isInputOrTextarea) {
              setEditing(false);
            }
          }, 200);
        }
      }
    }, true);
    
    console.log("Global editing flags setup completed");
  }

  /**
   * Crea il container per le informazioni (Customer, Project, Title)
   */
  function createInfoContainer() {
    const infoContainer = document.createElement('div');
    infoContainer.className = 'tcx-info-grid';
    infoContainer.style.flexShrink = '0';
    
    // Campo Meeting Title con pulsante di cattura
    const titleContainer = document.createElement('div');
    titleContainer.className = 'tcx-field tcx-field--full';

    // Removed label - using placeholder instead

    // Crea un contenitore flex per l'input e il pulsante
    const titleInputContainer = document.createElement('div');
    titleInputContainer.className = 'tcx-input-row';

    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.placeholder = 'Meeting title';
    titleInput.value = TeamsCaption.state.customMeetingTitle || '';
    titleInput.className = 'tcx-input';
    titleInput.style.flex = '1';
    
    // Aggancio listener per pulire caratteri proibiti e salvare
    titleInput.addEventListener('focus', () => {
      window.TeamsCaption.isEditingText = true;
    });
    
    titleInput.addEventListener('blur', () => {
      setTimeout(() => {
        window.TeamsCaption.isEditingText = false;
      }, 200);
    });
    
    titleInput.addEventListener('input', () => {
      TeamsCaption.StateManager.setMeetingTitle(titleInput.value);
      
      safeSendMessage({
        action: 'saveItem',
        key: 'meetingTitle',
        value: titleInput.value
      });

      if (TeamsCaption.PanelUI?.updateNotesDisplay) {
        TeamsCaption.PanelUI.updateNotesDisplay();
      }
    });
    
    // Pulsante per catturare il titolo automaticamente
    const captureTitleBtn = document.createElement('button');
    captureTitleBtn.type = 'button';
    captureTitleBtn.innerHTML = 'Grab';
    captureTitleBtn.title = 'Grab meeting title';
    captureTitleBtn.className = 'tcx-btn tcx-btn--primary';
    captureTitleBtn.style.minWidth = '56px';
    captureTitleBtn.style.height = '26px';
    captureTitleBtn.style.padding = '0 8px';
    
    captureTitleBtn.addEventListener('click', () => {
      let title = TeamsCaption.getMeetingTitle();
      
      if (title) {
        titleInput.value = title.trim();
        const inputEvent = new Event('input', { bubbles: true });
        titleInput.dispatchEvent(inputEvent);
        
        TeamsCaption.DOMUtils.showNotification('Meeting title captured!', 'success');
      } else {
        TeamsCaption.DOMUtils.showNotification('Unable to detect meeting title', 'error');
      }
    });
    
    titleInputContainer.appendChild(titleInput);
    titleInputContainer.appendChild(captureTitleBtn);

    titleContainer.appendChild(titleInputContainer);
    
    // Campo Customer
    const customerContainer = document.createElement('div');
    customerContainer.className = 'tcx-field';

    // Removed label - using placeholder instead

    const customerInput = document.createElement('input');
    customerInput.type = 'text';
    customerInput.placeholder = 'Customer';
    customerInput.value = TeamsCaption.state.customerInfo || '';
    customerInput.className = 'tcx-input';
    
    customerInput.addEventListener('focus', () => {
      window.TeamsCaption.isEditingText = true;
    });
    
    customerInput.addEventListener('blur', () => {
      setTimeout(() => {
        window.TeamsCaption.isEditingText = false;
      }, 200);
    });
    
    customerInput.addEventListener('input', () => {
      TeamsCaption.StateManager.setCustomerInfo(customerInput.value);
    });
    
    customerContainer.appendChild(customerInput);

    // Campo Project
    const projectContainer = document.createElement('div');
    projectContainer.className = 'tcx-field';

    // Removed label - using placeholder instead

    const projectInput = document.createElement('input');
    projectInput.type = 'text';
    projectInput.placeholder = 'Project';
    projectInput.value = TeamsCaption.state.projectInfo || '';
    projectInput.className = 'tcx-input';
    
    projectInput.addEventListener('focus', () => {
      window.TeamsCaption.isEditingText = true;
    });
    
    projectInput.addEventListener('blur', () => {
      setTimeout(() => {
        window.TeamsCaption.isEditingText = false;
      }, 200);
    });
    
    projectInput.addEventListener('input', () => {
      TeamsCaption.StateManager.setProjectInfo(projectInput.value);
    });

    projectContainer.appendChild(projectInput);
    
    // Assemblaggio
    infoContainer.appendChild(titleContainer);
    infoContainer.appendChild(customerContainer);
    infoContainer.appendChild(projectContainer);
    
    return infoContainer;
  }
  
  /**
   * Crea il container per i pulsanti di azione
   */
  function createActionsContainer() {
    const actionsContainer = document.createElement('div');
    actionsContainer.className = 'tcx-actions';

    const tabsRow = document.createElement('div');
    tabsRow.className = 'tcx-tabs';

      const tabs = [
        { id: 'transcript', label: 'Transcript', icon: 'TR' },
        { id: 'notes', label: 'Notes', icon: 'NT' },
        { id: 'screens', label: 'Screens', icon: 'SC' },
        { id: 'recap', label: 'Recap', icon: 'RC' },
        { id: 'upload', label: 'Upload', icon: 'UP' },
        { id: 'export', label: 'Export', icon: 'EX' }
      ];

    const tabKey = 'tcx-panel-tab';
    const getTab = () => {
      const stored = localStorage.getItem(tabKey);
      return tabs.some(t => t.id === stored) ? stored : 'transcript';
    };
    const setTab = (tab) => {
      actionsContainer.dataset.tab = tab;
      localStorage.setItem(tabKey, tab);
      Array.from(tabsRow.querySelectorAll('button')).forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tab);
      });
      if (tab === 'export' && typeof updateAiStats === 'function') {
        updateAiStats();
      }
      if (tab === 'transcript') {
        scheduleCaptionsSizing();
      }
      // Pubblica evento per aggiornare UI quando si cambia tab
      TeamsCaption.EventBus?.publish?.('TAB_CHANGED', tab);
    };

    tabs.forEach(tab => {
      const btn = document.createElement('button');
      btn.className = 'tcx-tab';
      btn.dataset.tab = tab.id;

      // Removed icon - only label now

      const label = document.createElement('span');
      label.className = 'tcx-tab-label';
      label.textContent = tab.label;
      label.style.fontWeight = '700'; // Bold
      label.style.color = '#6264a7'; // Violet

      btn.appendChild(label);
      btn.addEventListener('click', () => setTab(tab.id));
      tabsRow.appendChild(btn);
    });

    const content = document.createElement('div');
    content.className = 'tcx-tab-content';
    content.style.flex = '1';
    content.style.minHeight = '0';

    let transcriptCard = null;
    let transcriptActions = null;
    let transcriptScreens = null;
    let captionsSlot = null;
    let captionsSizingRaf = null;

    function scheduleCaptionsSizing() {
      if (captionsSizingRaf) {
        cancelAnimationFrame(captionsSizingRaf);
      }
      captionsSizingRaf = requestAnimationFrame(() => {
        captionsSizingRaf = null;
        updateCaptionsSizing();
      });
    }

    function updateCaptionsSizing() {
      if (!captionsSlot || !transcriptCard) return;
      const captionsContainer = captionsSlot.querySelector('#captions-container');
      if (!captionsContainer) return;
      const renderedCount = captionsContainer.querySelectorAll(
        '.transcript-entry, .transcript-paragraph, [data-caption-id]'
      ).length;
      const hasCaptions = renderedCount > 0;
      const contentHeight = content ? content.clientHeight : 0;
      if (!contentHeight) return;
      const cardStyle = window.getComputedStyle(transcriptCard);
      const gapValue = parseFloat(cardStyle.rowGap || cardStyle.gap || '0') || 0;
      const paddingY = (parseFloat(cardStyle.paddingTop) || 0) + (parseFloat(cardStyle.paddingBottom) || 0);
      const actionsHeight = transcriptActions ? transcriptActions.offsetHeight : 0;
      const screensHeight = transcriptScreens ? transcriptScreens.offsetHeight : 0;
      const titleEl = transcriptCard.querySelector('.tcx-card-title');
      const titleHeight = titleEl ? titleEl.offsetHeight : 0;
      const visibleChildren = Array.from(transcriptCard.children).filter(child => (
        child !== captionsSlot || hasCaptions
      ));
      const gapCount = Math.max(0, visibleChildren.length - 1);
      const fixedHeights = titleHeight + actionsHeight + screensHeight;
      const availableHeight = Math.max(0, contentHeight - fixedHeights - paddingY - gapValue * gapCount);
      captionsContainer.classList.toggle('tcx-captions-empty', !hasCaptions);
      if (captionsSlot) {
        captionsSlot.style.display = hasCaptions ? 'flex' : 'none';
      }
      if (transcriptCard) {
        transcriptCard.style.flex = hasCaptions ? '1 1 auto' : '0 0 auto';
      }
      if (!availableHeight || !hasCaptions) {
        captionsContainer.style.flex = '0 1 auto';
        captionsContainer.style.maxHeight = '0px';
        captionsContainer.style.minHeight = '0';
        captionsContainer.style.height = 'auto';
        captionsContainer.style.overflowY = 'hidden';
        return;
      }

      captionsContainer.style.flex = '0 1 auto';
      captionsContainer.style.maxHeight = `${availableHeight}px`;
      captionsContainer.style.minHeight = '0';
      captionsContainer.style.height = 'auto';
      captionsContainer.style.overflowY = 'auto';
    }

    function createCard(titleText) {
      const card = document.createElement('div');
      card.className = 'tcx-card';
      if (titleText) {
        const title = document.createElement('div');
        title.className = 'tcx-card-title';
        title.textContent = titleText;
        card.appendChild(title);
      }
      return card;
    }

      const primaryIconLabels = new Set([
        'export ai',
        'upload transcript',
        'test api',
        'import txt',
        'import folder',
        'load selected',
        'save export ai settings'
      ]);

      function getActionIcon(label) {
        const normalized = label.toLowerCase();
        const iconMap = {
          'export ai': 'AI',
          'upload transcript': 'UP',
          'test api': 'TS',
          'import txt': 'IM',
          'import folder': 'IM',
          'load selected': 'LD',
          'save export ai settings': 'SV'
        };

        return iconMap[normalized] || label.slice(0, 2).toUpperCase();
      }
      function createActionButtonBase(text) {
        const btn = document.createElement('button');
        btn.className = 'tcx-pill-btn';
        btn.type = 'button';
        const icon = document.createElement('span');
        icon.className = 'tcx-pill-icon';
        const normalized = text.toLowerCase();
        const showIcon = primaryIconLabels.has(normalized);
        icon.textContent = showIcon ? getActionIcon(text) : '';
        icon.style.display = showIcon ? '' : 'none';
        const label = document.createElement('span');
        label.className = 'tcx-pill-label';
        label.textContent = text;
        if (!showIcon) {
          btn.classList.add('tcx-pill-btn--no-icon');
        }
        btn.appendChild(icon);
        btn.appendChild(label);
        return { btn, icon, label };
      }

      function createActionButton(text, onClick) {
        const { btn } = createActionButtonBase(text);
        btn.addEventListener('click', onClick);
        return btn;
      }

      function createConfirmActionButton(text, onConfirm, options = {}) {
        const { btn, icon, label } = createActionButtonBase(text);
        const confirmLabel = options.confirmLabel || 'Confirm';
        const confirmIcon = options.confirmIcon || '!!';
        const timeoutMs = options.timeoutMs || 2500;
        let isConfirming = false;
        let timer = null;

        const reset = () => {
          isConfirming = false;
          btn.classList.remove('tcx-pill-btn--danger');
          label.textContent = text;
          icon.textContent = getActionIcon(text);
          if (timer) {
            clearTimeout(timer);
            timer = null;
          }
        };

        btn.addEventListener('click', () => {
          if (!isConfirming) {
            isConfirming = true;
            btn.classList.add('tcx-pill-btn--danger');
            label.textContent = confirmLabel;
            icon.textContent = confirmIcon;
            timer = setTimeout(() => reset(), timeoutMs);
            return;
          }
          reset();
          onConfirm();
        });

        return btn;
      }

      function runExport() {
        if (TeamsCaption.ExportModulePMCM && TeamsCaption.ExportModulePMCM.exportTranscript) {
          TeamsCaption.ExportModulePMCM.exportTranscript();
        } else if (TeamsCaption.ExportModule && TeamsCaption.ExportModule.exportTranscript) {
          TeamsCaption.ExportModule.exportTranscript();
        } else {
          TeamsCaption.EventBus.publish('EXPORT_TRANSCRIPT');
        }
      }

      const apiConfigKey = 'tcx-api-config';
      const defaultApiConfig = {
        url: 'https://memoranda-ai.vercel.app/api/meetings/webhook',
        token: 'actai-webhook-transcrai-2025',
        includeText: true,
        includeCaptions: true,
        includeNotes: true,
        includeScreenshots: true,
        includeChat: true
      };
      const loadApiConfig = () => {
        try {
          const raw = localStorage.getItem(apiConfigKey);
          if (!raw) return { ...defaultApiConfig };
          const parsed = JSON.parse(raw);
          return { ...defaultApiConfig, ...parsed };
        } catch (error) {
          return { ...defaultApiConfig };
        }
      };
      const saveApiConfig = (config) => {
        localStorage.setItem(apiConfigKey, JSON.stringify(config));
      };
      let apiConfig = loadApiConfig();

      const getMeetingDataSnapshot = () => {
        const exportModule = TeamsCaption.ExportModulePMCM || TeamsCaption.ExportModule;
        return exportModule?.extractMeetingData ? exportModule.extractMeetingData() : {
          title: TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle(),
          customer: TeamsCaption.state.customerInfo || '',
          project: TeamsCaption.state.projectInfo || '',
          date: new Date(),
          participants: [],
          captions: TeamsCaption.state.captions || [],
          notes: TeamsCaption.state.personalNotes || [],
          screenshots: TeamsCaption.state.screenshots || [],
          meetingId: TeamsCaption.getMeetingId?.() || '',
          meetingUrl: window.location.href,
          platform: 'Microsoft Teams'
        };
      };

      const buildApiPayload = () => {
        const exportModule = TeamsCaption.ExportModulePMCM || TeamsCaption.ExportModule;
        const meetingData = getMeetingDataSnapshot();
        const transcriptText = exportModule?.generateTextContent ? exportModule.generateTextContent() : '';
        const allCaptions = meetingData.captions || [];
        const chatMessages = allCaptions.filter(c => c && c.isChat);
        const captionsPayload = apiConfig.includeChat ? allCaptions : allCaptions.filter(c => c && !c.isChat);

        return {
          api_key: apiConfig.token || '',
          meeting: {
            title: meetingData.title,
            customer: meetingData.customer,
            project: meetingData.project,
            meetingId: meetingData.meetingId,
            meetingUrl: meetingData.meetingUrl,
            platform: meetingData.platform,
            date: meetingData.date,
            duration: meetingData.duration,
            participants: (meetingData.participants || []).map(p => p.name || p).filter(Boolean),
            stats: meetingData.stats || null
          },
          transcriptText: apiConfig.includeText ? transcriptText : null,
          captions: apiConfig.includeCaptions ? captionsPayload : null,
          chatMessages: apiConfig.includeChat ? chatMessages : null,
          notes: apiConfig.includeNotes ? meetingData.notes || [] : null,
          screenshots: apiConfig.includeScreenshots ? meetingData.screenshots || [] : null
        };
      };

      const sendApiPayloadAuto = (autoData = {}) => {
        const url = (apiConfig.url || '').trim();
        if (!url) {
          TeamsCaption.DOMUtils.showNotification('Auto-send skipped: API endpoint missing', 'error');
          return;
        }
        const payload = buildApiPayload();
        payload.autoTriggered = true;
        payload.autoReason = autoData.reason || 'meeting_ended';
        payload.autoDateKey = autoData.dateKey || '';
        payload.autoLabel = autoData.label || '';
        payload.autoMeetingId = autoData.meetingId || '';

        safeSendMessage({
          action: 'sendTranscriptToApi',
          data: {
            url,
            token: apiConfig.token || '',
            payload
          }
        }, () => {});
        TeamsCaption.DOMUtils.showNotification('Auto-send triggered', 'info');
      };

      const buildApiTestPayload = () => {
        const meetingData = getMeetingDataSnapshot();
        return {
          api_key: apiConfig.token || '',
          ping: true,
          timestamp: new Date().toISOString(),
          meeting: {
            title: meetingData.title,
            meetingId: meetingData.meetingId,
            meetingUrl: meetingData.meetingUrl,
            platform: meetingData.platform
          }
        };
      };

    const showScreensTab = () => setTab('screens');

    if (!TeamsCaption.PanelUI.__autoSendSetup) {
      TeamsCaption.PanelUI.__autoSendSetup = true;
      TeamsCaption.EventBus.subscribe('AUTO_SEND_API', (data) => {
        if (TeamsCaption.PanelUI?.sendApiPayloadAuto) {
          TeamsCaption.PanelUI.sendApiPayloadAuto(data);
        }
      });
    }
    TeamsCaption.PanelUI.sendApiPayloadAuto = sendApiPayloadAuto;

      function closeScreensPreview() {
        const list = document.getElementById('tcx-screenshots-list');
        const preview = document.getElementById('tcx-screens-preview');
        if (list) list.style.display = '';
        if (preview) {
          preview.style.display = 'none';
          preview.dataset.activeId = '';
        }
      }

      function openScreensPreview(shot) {
        if (!shot || !shot.dataUrl) return;

        showScreensTab();
        const list = document.getElementById('tcx-screenshots-list');
        const preview = document.getElementById('tcx-screens-preview');
        const image = document.getElementById('tcx-screens-preview-image');
        const time = document.getElementById('tcx-screens-preview-time');
        const size = document.getElementById('tcx-screens-preview-size');
        const context = document.getElementById('tcx-screens-preview-context');

        if (!preview || !image) {
          if (TeamsCaption.ScreenshotModule?.openScreenshotInTab) {
            TeamsCaption.ScreenshotModule.openScreenshotInTab(shot);
          } else {
            window.open(shot.dataUrl, '_blank');
          }
          return;
        }

        preview.dataset.activeId = shot.id || '';
        image.src = shot.dataUrl;
        if (time) {
          const stamp = new Date(shot.timestamp || Date.now()).toLocaleString();
          time.textContent = stamp;
        }
        if (size) {
          size.textContent = shot.size ? `${shot.size}KB` : 'Unknown size';
        }
        if (context) {
          context.textContent = shot.context ? shot.context.split('\n')[0] : 'No context';
        }

        if (list) list.style.display = 'none';
        preview.style.display = 'flex';
      }

      function updateScreenshotsDisplay() {
        const list = document.getElementById('tcx-screenshots-list');
        const countEl = document.getElementById('tcx-transcript-screens-count');
        const notesCountEl = document.getElementById('tcx-transcript-notes-count');
        const screenshots = TeamsCaption.state.screenshots || [];
        const notes = TeamsCaption.state.personalNotes || [];

        // Aggiorna contatore screenshots nel tab Transcript
        if (countEl) {
          countEl.textContent = screenshots.length > 0 ? `📷 ${screenshots.length} screenshot${screenshots.length > 1 ? 's' : ''}` : '';
        }

        // Aggiorna contatore note nel tab Transcript
        if (notesCountEl) {
          notesCountEl.textContent = notes.length > 0 ? `📝 ${notes.length} note${notes.length > 1 ? 's' : ''}` : '';
        }

        // Renderizza lista SOLO nel tab Screenshots (non nel Transcript)
        const renderList = (target, options = {}) => {
          if (!target) return;
          target.innerHTML = '';

          if (screenshots.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'tcx-card-note';
            empty.textContent = options.emptyText || 'No screenshots yet.';
            target.appendChild(empty);
            return;
          }

          const items = [...screenshots].reverse();
          items.forEach((shot, index) => {
            const item = document.createElement('div');
            item.className = 'tcx-screens-item';

            const thumb = document.createElement('img');
            thumb.className = 'tcx-screens-thumb';
            thumb.src = shot.dataUrl;
            thumb.alt = `Screenshot ${items.length - index}`;
            thumb.addEventListener('click', () => openScreensPreview(shot));

            const meta = document.createElement('div');
            const title = document.createElement('div');
            title.className = 'tcx-screens-title';
            title.textContent = `Screenshot ${items.length - index}`;

            const time = document.createElement('div');
            time.className = 'tcx-screens-meta';
            const stamp = new Date(shot.timestamp || Date.now()).toLocaleString();
            const size = shot.size ? `${shot.size}KB` : 'Unknown size';
            time.textContent = `${stamp} - ${size}`;

            const context = document.createElement('div');
            context.className = 'tcx-screens-meta';
            context.textContent = shot.context ? shot.context.split('\n')[0] : 'No context';

            const actions = document.createElement('div');
            actions.className = 'tcx-screens-actions';
            const viewBtn = createActionButton('View', () => openScreensPreview(shot));
            const downloadBtn = createActionButton('Download', () => {
              if (TeamsCaption.ScreenshotModule?.saveScreenshots) {
                TeamsCaption.ScreenshotModule.saveScreenshots([shot]);
              }
            });
            actions.appendChild(viewBtn);
            actions.appendChild(downloadBtn);

            meta.appendChild(title);
            meta.appendChild(time);
            meta.appendChild(context);
            meta.appendChild(actions);

            item.appendChild(thumb);
            item.appendChild(meta);
            target.appendChild(item);
          });
        };

        // Renderizza SOLO nella lista del tab Screenshots
        renderList(list, { emptyText: 'No screenshots yet. Capture one to see it here.' });

        const preview = document.getElementById('tcx-screens-preview');
        if (preview && preview.style.display !== 'none') {
          const activeId = preview.dataset.activeId;
          if (activeId && !screenshots.some(shot => shot.id === activeId)) {
            closeScreensPreview();
          }
        }

        // Update separator visibility
        if (TeamsCaption.PanelUI?.updateCountersVisibility) {
          TeamsCaption.PanelUI.updateCountersVisibility();
        }

        scheduleCaptionsSizing();
      }

      const transcriptView = document.createElement('div');
      transcriptView.className = 'tcx-tab-view';
      transcriptView.dataset.tab = 'transcript';
      transcriptView.style.flex = '1';
      transcriptView.style.minHeight = '0';

    transcriptCard = createCard(''); // Removed 'Live transcript' title
    transcriptCard.classList.add('tcx-card--scroll');
    transcriptCard.style.gap = '10px';
    transcriptCard.style.flex = '0 0 auto';
    transcriptActions = document.createElement('div');
    transcriptActions.className = 'tcx-btn-grid';
    transcriptActions.style.gridTemplateColumns = 'repeat(auto-fit, minmax(110px, 1fr))';
    transcriptActions.style.rowGap = '6px';
    transcriptActions.appendChild(createConfirmActionButton('Clear', () => TeamsCaption.EventBus.publish('CLEAR_CAPTIONS')));
    transcriptActions.appendChild(createActionButton('Copy', () => {
      const text = TeamsCaption.state.captions.map(c => `${c.speaker}: ${c.text}`).join('\n');
      navigator.clipboard.writeText(text).then(() => {
        TeamsCaption.DOMUtils.showNotification('Copied to clipboard!', 'success');
      });
    }));
    transcriptActions.appendChild(createActionButton('Screenshot', () => TeamsCaption.EventBus.publish('TAKE_SCREENSHOT')));
    transcriptActions.appendChild(createActionButton('Capture area', () => TeamsCaption.EventBus.publish('TAKE_SCREENSHOT_AREA')));
    transcriptActions.appendChild(createActionButton('Demo', () => {
      if (!TeamsCaption?.StateManager?.addCaption) {
        TeamsCaption.DOMUtils.showNotification('State manager not available', 'error');
        return;
      }
      const now = Date.now();
      const samples = [
        { speaker: 'Marco Amabili', text: 'Ok, avviamo il giro di aggiornamenti.', isHighlight: true },
        { speaker: 'Marco Amabili', text: 'Mi serve un punto chiaro su tempi e rischi.' },
        { speaker: 'Giulia', text: 'Rischio: dipendenza dalla consegna del vendor.', isHighlight: true },
        { speaker: 'Giulia', text: 'Mitigazione: piano B con fornitore alternativo.' },
        { speaker: 'Alex', text: 'Possiamo chiudere lo scope entro venerdi?', isTodo: true },
        { speaker: 'Alex', text: 'Io preparo il draft della mail di follow-up.', isTodo: true },
        { speaker: 'Sara', text: 'Decisione: spostiamo la sprint review a martedi.', isHighlight: true },
        { speaker: 'Luca', text: 'Budget ancora dentro il range approvato.' }
      ];
      samples.forEach((item, index) => {
        TeamsCaption.StateManager.addCaption({
          speaker: item.speaker,
          text: item.text,
          timestamp: new Date(now + index * 1000).toISOString(),
          isHighlight: !!item.isHighlight,
          isTodo: !!item.isTodo
        });
      });
      TeamsCaption.DOMUtils.showNotification('Demo captions added', 'success');
    }));
    transcriptCard.appendChild(transcriptActions);

    captionsSlot = document.createElement('div');
    captionsSlot.id = 'tcx-captions-slot';
    captionsSlot.className = 'tcx-slot';
    captionsSlot.style.marginTop = '4px';
    captionsSlot.style.flex = '0 1 auto';
    transcriptCard.appendChild(captionsSlot);

    // Solo contatori per screenshots e note nel tab Transcript (contenuti nei rispettivi tab)
    const transcriptCounters = document.createElement('div');
    transcriptCounters.className = 'tcx-transcript-counters';
    transcriptCounters.style.cssText = `
      display: flex;
      gap: 12px;
      padding: 6px 8px;
      margin-top: 6px;
      font-size: 11px;
      color: var(--tcx-muted);
      border-top: 1px dashed var(--tcx-border);
    `;

    const screenshotCounter = document.createElement('span');
    screenshotCounter.id = 'tcx-transcript-screens-count';
    screenshotCounter.style.cursor = 'pointer';
    screenshotCounter.title = 'View screenshots';
    screenshotCounter.addEventListener('click', () => setTab('screens'));

    const notesCounter = document.createElement('span');
    notesCounter.id = 'tcx-transcript-notes-count';
    notesCounter.style.cursor = 'pointer';
    notesCounter.title = 'View notes';
    notesCounter.addEventListener('click', () => setTab('notes'));

    transcriptCounters.appendChild(screenshotCounter);
    transcriptCounters.appendChild(notesCounter);
    transcriptCard.appendChild(transcriptCounters);

    // Hide separator if no counts - INITIAL CHECK
    const screensCount = TeamsCaption.state.screenshots?.length || 0;
    const notesCount = TeamsCaption.state.personalNotes?.length || 0;
    transcriptCounters.style.display = (screensCount === 0 && notesCount === 0) ? 'none' : 'flex';

    // Store function reference for future updates
    if (!TeamsCaption.PanelUI) TeamsCaption.PanelUI = {};
    TeamsCaption.PanelUI.updateCountersVisibility = () => {
      const screensCount = TeamsCaption.state.screenshots?.length || 0;
      const notesCount = TeamsCaption.state.personalNotes?.length || 0;
      transcriptCounters.style.display = (screensCount === 0 && notesCount === 0) ? 'none' : 'flex';
    };

    transcriptView.appendChild(transcriptCard);

      const screensView = document.createElement('div');
      screensView.className = 'tcx-tab-view';
      screensView.dataset.tab = 'screens';
      screensView.style.flex = '1';
      screensView.style.minHeight = '0';
      const screensCard = createCard('Screenshots');
      screensCard.classList.add('tcx-card--scroll');
      const screensActions = document.createElement('div');
      screensActions.className = 'tcx-actions-row';
      screensActions.appendChild(createActionButton('Capture', () => TeamsCaption.EventBus.publish('TAKE_SCREENSHOT')));
      screensActions.appendChild(createActionButton('Capture area', () => TeamsCaption.EventBus.publish('TAKE_SCREENSHOT_AREA')));
      screensActions.appendChild(createActionButton('Save all', () => {
        if (TeamsCaption.ScreenshotModule?.saveScreenshots) {
          TeamsCaption.ScreenshotModule.saveScreenshots();
        } else {
          TeamsCaption.DOMUtils.showNotification('Screenshot module not available', 'error');
        }
      }));
      screensActions.appendChild(createActionButton('Clear', () => {
        if (TeamsCaption.ScreenshotModule?.clearScreenshots) {
          TeamsCaption.ScreenshotModule.clearScreenshots();
          updateScreenshotsDisplay();
        }
      }));
      const screensList = document.createElement('div');
      screensList.id = 'tcx-screenshots-list';
      screensList.className = 'tcx-screens-list';
      const screensPreview = document.createElement('div');
      screensPreview.id = 'tcx-screens-preview';
      screensPreview.className = 'tcx-screens-preview';

      const previewHeader = document.createElement('div');
      previewHeader.className = 'tcx-screens-preview-header';
      const previewTitle = document.createElement('div');
      previewTitle.textContent = 'Screenshot preview';
      previewTitle.style.fontWeight = '600';
      previewTitle.style.fontSize = '12px';
      const previewBack = createActionButton('Back', () => closeScreensPreview());
      previewHeader.appendChild(previewTitle);
      previewHeader.appendChild(previewBack);

      const previewImage = document.createElement('img');
      previewImage.id = 'tcx-screens-preview-image';
      previewImage.className = 'tcx-screens-preview-image';
      previewImage.alt = 'Screenshot preview';

      const previewMeta = document.createElement('div');
      previewMeta.className = 'tcx-screens-preview-meta';
      const previewTime = document.createElement('div');
      previewTime.id = 'tcx-screens-preview-time';
      const previewSize = document.createElement('div');
      previewSize.id = 'tcx-screens-preview-size';
      const previewContext = document.createElement('div');
      previewContext.id = 'tcx-screens-preview-context';
      previewMeta.appendChild(previewTime);
      previewMeta.appendChild(previewSize);
      previewMeta.appendChild(previewContext);

      const previewActions = document.createElement('div');
      previewActions.className = 'tcx-screens-actions';
      const getActiveScreenshot = () => {
        const activeId = screensPreview.dataset.activeId;
        const shots = TeamsCaption.state.screenshots || [];
        if (!shots.length) return null;
        if (activeId) {
          const match = shots.find(shot => shot.id === activeId);
          if (match) return match;
        }
        return shots[shots.length - 1] || null;
      };
      const previewOpen = createActionButton('Open in tab', () => {
        const shot = getActiveScreenshot();
        if (shot && TeamsCaption.ScreenshotModule?.openScreenshotInTab) {
          TeamsCaption.ScreenshotModule.openScreenshotInTab(shot);
        } else if (shot?.dataUrl) {
          window.open(shot.dataUrl, '_blank');
        }
      });
      const previewDownload = createActionButton('Download', () => {
        const shot = getActiveScreenshot();
        if (shot && TeamsCaption.ScreenshotModule?.saveScreenshots) {
          TeamsCaption.ScreenshotModule.saveScreenshots([shot]);
        } else if (!TeamsCaption.ScreenshotModule?.saveScreenshots) {
          TeamsCaption.DOMUtils.showNotification('Screenshot module not available', 'error');
        }
      });
      previewActions.appendChild(previewOpen);
      previewActions.appendChild(previewDownload);

      screensPreview.appendChild(previewHeader);
      screensPreview.appendChild(previewImage);
      screensPreview.appendChild(previewMeta);
      screensPreview.appendChild(previewActions);
      screensCard.appendChild(screensActions);
      screensCard.appendChild(screensList);
      screensCard.appendChild(screensPreview);
      screensView.appendChild(screensCard);

    const notesView = document.createElement('div');
    notesView.className = 'tcx-tab-view';
    notesView.dataset.tab = 'notes';
    // NOTA: Non impostare display inline! Il CSS gestisce la visibilità basandosi sul tab attivo
    // display:none di default, display:flex quando .tcx-actions[data-tab="notes"]

    // Slot per il container note - panel-ui-core.js inserirà qui #personal-notes-container
    const notesSlot = document.createElement('div');
    notesSlot.id = 'tcx-notes-slot';
    notesSlot.className = 'tcx-slot';
    notesSlot.style.flex = '1';
    notesSlot.style.display = 'flex';
    notesSlot.style.flexDirection = 'column';
    notesSlot.style.minHeight = '0';
    notesSlot.style.overflow = 'auto';
    notesView.appendChild(notesSlot);

    const recapView = document.createElement('div');
    recapView.className = 'tcx-tab-view';
    recapView.dataset.tab = 'recap';
    recapView.style.flex = '1';
    recapView.style.minHeight = '0';

    const recapCard = createCard('Meeting recap');
    const recapNote = document.createElement('div');
    recapNote.className = 'tcx-card-note';
    recapNote.textContent = 'Generate a running recap from transcript, notes, todos, and screenshots collected so far.';
    recapCard.appendChild(recapNote);

    const recapLangKey = 'tcx-recap-language';
    const recapPromptKey = {
      en: 'tcx-recap-prompt-en',
      it: 'tcx-recap-prompt-it'
    };
    const defaultRecapPromptEn = `{languageInstruction}

Create a concise meeting recap using the data below. Be specific and mention speakers by name when possible.

{meetingInfo}

{contentSections}

Return the recap in this exact format:

## SUMMARY
[Short summary in 2-3 sentences]

## HIGHLIGHTS
- [Discussion point with speaker]
- [Discussion point with speaker]

## NOTES
- [Requests addressed directly to me. If none, write "None."]

## TODO
- [Next steps with owner]

## EXTENDED_SUMMARY
[Optional short paragraph]`;

    const defaultRecapPromptIt = `{languageInstruction}

Crea un recap sintetico del meeting usando i dati sotto. Sii specifico e indica i relatori quando possibile.

{meetingInfo}

{contentSections}

Restituisci il recap in questo formato esatto:

## SUMMARY
[Sintesi breve in 2-3 frasi]

## HIGHLIGHTS
- [Punto discusso con relatore]
- [Punto discusso con relatore]

## NOTES
- [Richieste rivolte direttamente a me. Se non ci sono, scrivi "Nessuna."]

## TODO
- [Prossimi step con responsabile]

## EXTENDED_SUMMARY
[Paragrafo breve opzionale]`;

    const getRecapPrompt = (lang) => {
      const key = recapPromptKey[lang] || recapPromptKey.en;
      const fallback = lang === 'it' ? defaultRecapPromptIt : defaultRecapPromptEn;
      const stored = localStorage.getItem(key);
      return stored && stored.trim() ? stored : fallback;
    };

    const recapLangSection = document.createElement('div');
    recapLangSection.className = 'tcx-section';
    const recapLangTitle = document.createElement('div');
    recapLangTitle.className = 'tcx-section-title';
    recapLangTitle.textContent = 'Language';
    const recapLangGroup = document.createElement('div');
    recapLangGroup.className = 'tcx-chip-group';
    let recapLanguage = (localStorage.getItem(recapLangKey) || '').toLowerCase();
    if (!recapLanguage) {
      try {
        const aiPrefs = JSON.parse(localStorage.getItem('tcx-ai-panel-config') || '{}');
        recapLanguage = (aiPrefs.language || '').toLowerCase();
      } catch (error) {
        recapLanguage = '';
      }
    }
    if (!recapLanguage) recapLanguage = 'en';
    if (recapLanguage !== 'it' && recapLanguage !== 'en') recapLanguage = 'en';

    const recapLangButtons = [];
    const createRecapChip = (label, value) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tcx-chip';
      btn.textContent = label;
      btn.dataset.value = value;
      btn.addEventListener('click', () => {
        recapLanguage = value;
        localStorage.setItem(recapLangKey, recapLanguage);
        recapLangButtons.forEach(b => b.classList.toggle('active', b.dataset.value === recapLanguage));
        recapPromptArea.value = getRecapPrompt(recapLanguage);
      });
      recapLangButtons.push(btn);
      return btn;
    };

    recapLangGroup.appendChild(createRecapChip('EN', 'en'));
    recapLangGroup.appendChild(createRecapChip('IT', 'it'));
    recapLangButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.value === recapLanguage));
    recapLangSection.appendChild(recapLangTitle);
    recapLangSection.appendChild(recapLangGroup);
    recapCard.appendChild(recapLangSection);

    const recapPromptSection = document.createElement('div');
    recapPromptSection.className = 'tcx-section';
    const recapPromptTitle = document.createElement('div');
    recapPromptTitle.className = 'tcx-section-title';
    recapPromptTitle.textContent = 'Recap prompt';
    const recapPromptToggleLabel = document.createElement('label');
    recapPromptToggleLabel.className = 'tcx-toggle';
    const recapPromptToggleInput = document.createElement('input');
    recapPromptToggleInput.type = 'checkbox';
    recapPromptToggleInput.checked = false;
    recapPromptToggleLabel.appendChild(recapPromptToggleInput);
    recapPromptToggleLabel.appendChild(document.createTextNode('Edit prompt'));
    recapPromptSection.appendChild(recapPromptTitle);
    recapPromptSection.appendChild(recapPromptToggleLabel);

    const recapPromptArea = document.createElement('textarea');
    recapPromptArea.className = 'tcx-textarea';
    recapPromptArea.value = getRecapPrompt(recapLanguage);
    recapPromptArea.style.display = 'none';
    recapPromptArea.addEventListener('input', () => {
      const key = recapPromptKey[recapLanguage] || recapPromptKey.en;
      localStorage.setItem(key, recapPromptArea.value);
    });
    recapPromptToggleInput.addEventListener('change', () => {
      recapPromptArea.style.display = recapPromptToggleInput.checked ? 'block' : 'none';
    });
    const recapPromptHint = document.createElement('div');
    recapPromptHint.className = 'tcx-card-note';
    recapPromptHint.textContent = 'Placeholders: {languageInstruction} {meetingInfo} {contentSections} {focusInstruction}';
    recapPromptSection.appendChild(recapPromptArea);
    recapPromptSection.appendChild(recapPromptHint);
    recapCard.appendChild(recapPromptSection);

    const recapActions = document.createElement('div');
    recapActions.className = 'tcx-recap-actions';
    let recapLastText = '';
    let recapLastAnalysis = null;
    const recapStatus = document.createElement('div');
    recapStatus.className = 'tcx-card-note';
    recapStatus.textContent = 'No recap generated yet.';

    const recapOutputCard = createCard('Recap output');
    const recapOutput = document.createElement('div');
    recapOutput.className = 'tcx-recap-output';
    const recapSummary = document.createElement('div');
    recapSummary.className = 'tcx-recap-section';
    const recapSummaryLabel = document.createElement('div');
    recapSummaryLabel.className = 'tcx-recap-label';
    recapSummaryLabel.textContent = 'Summary';
    const recapSummaryBody = document.createElement('div');
    recapSummaryBody.className = 'tcx-recap-body';
    recapSummaryBody.textContent = '...';
    recapSummary.appendChild(recapSummaryLabel);
    recapSummary.appendChild(recapSummaryBody);

    const recapHighlights = document.createElement('div');
    recapHighlights.className = 'tcx-recap-section';
    const recapHighlightsLabel = document.createElement('div');
    recapHighlightsLabel.className = 'tcx-recap-label';
    recapHighlightsLabel.textContent = 'Discussion points';
    const recapHighlightsBody = document.createElement('div');
    recapHighlightsBody.className = 'tcx-recap-body';
    recapHighlightsBody.textContent = '...';
    recapHighlights.appendChild(recapHighlightsLabel);
    recapHighlights.appendChild(recapHighlightsBody);

    const recapRequests = document.createElement('div');
    recapRequests.className = 'tcx-recap-section';
    const recapRequestsLabel = document.createElement('div');
    recapRequestsLabel.className = 'tcx-recap-label';
    recapRequestsLabel.textContent = 'Requests to me';
    const recapRequestsBody = document.createElement('div');
    recapRequestsBody.className = 'tcx-recap-body';
    recapRequestsBody.textContent = '...';
    recapRequests.appendChild(recapRequestsLabel);
    recapRequests.appendChild(recapRequestsBody);

    const recapNext = document.createElement('div');
    recapNext.className = 'tcx-recap-section';
    const recapNextLabel = document.createElement('div');
    recapNextLabel.className = 'tcx-recap-label';
    recapNextLabel.textContent = 'Next steps';
    const recapNextBody = document.createElement('div');
    recapNextBody.className = 'tcx-recap-body';
    recapNextBody.textContent = '...';
    recapNext.appendChild(recapNextLabel);
    recapNext.appendChild(recapNextBody);

    recapOutput.appendChild(recapSummary);
    recapOutput.appendChild(recapHighlights);
    recapOutput.appendChild(recapRequests);
    recapOutput.appendChild(recapNext);
    recapOutputCard.appendChild(recapOutput);

    const updateRecapOutput = (analysis) => {
      recapSummaryBody.textContent = analysis.summary || 'No summary provided.';
      recapHighlightsBody.textContent = analysis.highlights || 'No discussion points provided.';
      recapRequestsBody.textContent = analysis.notes || 'No requests found.';
      recapNextBody.textContent = analysis.todos || 'No next steps found.';
      recapLastAnalysis = {
        summary: recapSummaryBody.textContent,
        highlights: recapHighlightsBody.textContent,
        requests: recapRequestsBody.textContent,
        nextSteps: recapNextBody.textContent
      };
      recapLastText = [
        'SUMMARY',
        recapSummaryBody.textContent,
        '',
        'DISCUSSION POINTS',
        recapHighlightsBody.textContent,
        '',
        'REQUESTS TO ME',
        recapRequestsBody.textContent,
        '',
        'NEXT STEPS',
        recapNextBody.textContent
      ].join('\n');
    };

    const generateRecapBtn = createActionButton('Generate recap', async () => {
      if (!TeamsCaption.ExportAIModule?.Core?.generateQuickRecap) {
        TeamsCaption.DOMUtils.showNotification('AI module not available', 'error');
        return;
      }
      generateRecapBtn.disabled = true;
      generateRecapBtn.classList.add('tcx-pill-btn--danger');
      recapStatus.textContent = 'Generating recap...';
      const recapPrompt = (recapPromptArea.value || '').trim() || getRecapPrompt(recapLanguage);
      const result = await TeamsCaption.ExportAIModule.Core.generateQuickRecap({
        language: recapLanguage,
        type: 'project',
        useCustomPrompt: true,
        customPrompt: recapPrompt
      });
      generateRecapBtn.disabled = false;
      generateRecapBtn.classList.remove('tcx-pill-btn--danger');
      if (!result || !result.analysis) {
        recapStatus.textContent = 'Recap not available yet.';
        return;
      }
      const analysis = result.analysis;
      updateRecapOutput(analysis);
      recapStatus.textContent = 'Recap updated.';
    });

    const copyRecapBtn = createActionButton('Copy recap', async () => {
      if (!recapLastText) {
        TeamsCaption.DOMUtils.showNotification('Recap is empty', 'info');
        return;
      }
      try {
        await navigator.clipboard.writeText(recapLastText);
        TeamsCaption.DOMUtils.showNotification('Recap copied', 'success');
      } catch (error) {
        TeamsCaption.DOMUtils.showNotification('Copy failed', 'error');
      }
    });

    const sendRecapBtn = createActionButton('Send recap', () => {
      const url = (apiConfig.url || '').trim();
      if (!url) {
        TeamsCaption.DOMUtils.showNotification('API endpoint required', 'error');
        return;
      }
      if (!recapLastAnalysis || !recapLastText) {
        TeamsCaption.DOMUtils.showNotification('Generate a recap first', 'info');
        return;
      }
      if (!canUseChromeRuntime()) {
        TeamsCaption.DOMUtils.showNotification('Extension not available', 'error');
        return;
      }

      const payload = buildApiPayload();
      payload.recap = {
        summary: recapLastAnalysis.summary,
        highlights: recapLastAnalysis.highlights,
        requestsToMe: recapLastAnalysis.requests,
        nextSteps: recapLastAnalysis.nextSteps,
        rawText: recapLastText,
        language: recapLanguage,
        generatedAt: new Date().toISOString()
      };

      safeSendMessage({
        action: 'sendTranscriptToApi',
        data: {
          url,
          token: apiConfig.token || '',
          payload
        }
      }, (response) => {
        try {
          if (chrome.runtime.lastError) {
            TeamsCaption.DOMUtils.showNotification('Recap upload failed', 'error');
            return;
          }
        } catch (error) {
          TeamsCaption.DOMUtils.showNotification('Recap upload failed', 'error');
          return;
        }
        if (!response || !response.success) {
          TeamsCaption.DOMUtils.showNotification(response?.error || 'Recap upload failed', 'error');
          return;
        }
        TeamsCaption.DOMUtils.showNotification('Recap sent', 'success');
      });
    });

    recapActions.appendChild(generateRecapBtn);
    recapActions.appendChild(copyRecapBtn);
    recapActions.appendChild(sendRecapBtn);
    recapCard.appendChild(recapActions);
    recapCard.appendChild(recapStatus);

    recapView.appendChild(recapCard);
    recapView.appendChild(recapOutputCard);

    const settingsView = document.createElement('div');
    settingsView.className = 'tcx-tab-view';
    settingsView.dataset.tab = 'settings';
    settingsView.style.flex = '1';
    settingsView.style.minHeight = '0';
    const settingsCard = createCard('Settings');
    settingsView.appendChild(settingsCard);

    const uploadView = document.createElement('div');
    uploadView.className = 'tcx-tab-view';
    uploadView.dataset.tab = 'upload';
    uploadView.style.flex = '1';
    uploadView.style.minHeight = '0';

    const exportView = document.createElement('div');
    exportView.className = 'tcx-tab-view';
    exportView.dataset.tab = 'export';
    exportView.style.alignContent = 'flex-start';
    exportView.style.alignItems = 'stretch';
    const exportCard = createCard('Export actions');
    const exportHeader = document.createElement('div');
    exportHeader.className = 'tcx-section-title';
    exportHeader.textContent = 'Send & Export';
    exportCard.appendChild(exportHeader);

    const exportGrid = document.createElement('div');
    exportGrid.className = 'tcx-btn-grid';
    exportGrid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(120px, 1fr))';
    exportGrid.style.rowGap = '8px';
    exportGrid.appendChild(createActionButton('Send to API', () => {
      const url = (apiConfig.url || '').trim();
      if (!url) {
        TeamsCaption.DOMUtils.showNotification('API endpoint required', 'error');
        return;
      }
      const payload = buildApiPayload();
      if (!canUseChromeRuntime()) {
        TeamsCaption.DOMUtils.showNotification('Extension not available', 'error');
        return;
      }
      safeSendMessage({
        action: 'sendTranscriptToApi',
        data: {
          url,
          token: apiConfig.token || '',
          payload
        }
      }, (response) => {
        try {
          if (chrome.runtime.lastError) {
            TeamsCaption.DOMUtils.showNotification('Upload failed', 'error');
            return;
          }
        } catch (error) {
          TeamsCaption.DOMUtils.showNotification('Upload failed', 'error');
          return;
        }
        if (!response || !response.success) {
          TeamsCaption.DOMUtils.showNotification(response?.error || 'Upload failed', 'error');
          return;
        }
        TeamsCaption.DOMUtils.showNotification('Upload complete', 'success');
      });
    }));
    exportGrid.appendChild(createActionButton('Export AI', () => {
      if (TeamsCaption.ExportAIModule?.Core?.exportWithAI) {
        TeamsCaption.ExportAIModule.Core.exportWithAI();
      } else {
        TeamsCaption.DOMUtils.showNotification('AI module not loaded', 'error');
      }
    }));
    exportGrid.appendChild(createActionButton('TXT', () => {
      TeamsCaption.StateManager.setFileFormat('txt');
      runExport();
    }));
    exportGrid.appendChild(createActionButton('HTML', () => {
      TeamsCaption.StateManager.setFileFormat('html');
      runExport();
    }));
    exportGrid.appendChild(createActionButton('TXT+HTML', () => {
      TeamsCaption.StateManager.setFileFormat('txt');
      runExport();
      TeamsCaption.StateManager.setFileFormat('html');
      runExport();
    }));
    exportGrid.appendChild(createActionButton('TXT+ZIP', () => {
      if (TeamsCaption.ExportModule?.exportTranscriptTxtWithZip) {
        TeamsCaption.ExportModule.exportTranscriptTxtWithZip();
      } else {
        TeamsCaption.DOMUtils.showNotification('TXT+ZIP not available', 'error');
      }
    }));
      exportGrid.appendChild(createActionButton('Save screenshots', () => {
        if (TeamsCaption.ScreenshotModule?.saveScreenshots) {
          TeamsCaption.ScreenshotModule.saveScreenshots();
        } else {
          TeamsCaption.DOMUtils.showNotification('Screenshot module not available', 'error');
        }
      }));
    exportCard.appendChild(exportGrid);
    const exportNote = document.createElement('div');
    exportNote.className = 'tcx-card-note';
    exportNote.textContent = 'Send to API or save TXT/HTML/screenshots in one place.';
    exportCard.appendChild(exportNote);
    exportView.appendChild(exportCard);

    const apiSettingsTitle = document.createElement('div');
    apiSettingsTitle.className = 'tcx-section-title';
    apiSettingsTitle.textContent = 'API settings';
    const apiCard = createCard('Upload to API');
    apiCard.style.gap = '8px';
    apiCard.style.display = 'flex';
    apiCard.style.flexDirection = 'column';
    apiCard.style.gap = '8px';

    const apiSummary = document.createElement('div');
    apiSummary.className = 'tcx-card-note';
    const setApiSummary = () => {
      const url = (apiConfig.url || '').trim();
      apiSummary.textContent = url ? `Endpoint: ${url}` : 'Endpoint not set';
    };
    setApiSummary();

    const apiFields = document.createElement('div');
    apiFields.className = 'tcx-field-grid';

    const apiUrlField = document.createElement('div');
    apiUrlField.className = 'tcx-field';
    const apiUrlLabel = document.createElement('label');
    apiUrlLabel.textContent = 'API endpoint';
    const apiUrlInput = document.createElement('input');
    apiUrlInput.type = 'text';
    apiUrlInput.className = 'tcx-input';
    apiUrlInput.placeholder = 'https://api.example.com/transcript';
    apiUrlInput.value = apiConfig.url || '';
    apiUrlInput.addEventListener('input', () => {
      apiConfig.url = apiUrlInput.value.trim();
      saveApiConfig(apiConfig);
      setApiSummary();
    });
    apiUrlField.appendChild(apiUrlLabel);
    apiUrlField.appendChild(apiUrlInput);

    const apiTokenField = document.createElement('div');
    apiTokenField.className = 'tcx-field';
    const apiTokenLabel = document.createElement('label');
    apiTokenLabel.textContent = 'API token';
    const apiTokenInput = document.createElement('input');
    apiTokenInput.type = 'password';
    apiTokenInput.className = 'tcx-input';
    apiTokenInput.placeholder = 'Optional';
    apiTokenInput.value = apiConfig.token || '';
    apiTokenInput.addEventListener('input', () => {
      apiConfig.token = apiTokenInput.value.trim();
      saveApiConfig(apiConfig);
    });
    apiTokenField.appendChild(apiTokenLabel);
    apiTokenField.appendChild(apiTokenInput);

    apiFields.appendChild(apiUrlField);
    apiFields.appendChild(apiTokenField);

    const apiToggles = document.createElement('div');
    apiToggles.className = 'tcx-row';
    const apiToggleInputs = {};

    const buildToggle = (labelText, key) => {
      const wrapper = document.createElement('label');
      wrapper.className = 'tcx-toggle';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = !!apiConfig[key];
      checkbox.addEventListener('change', () => {
        apiConfig[key] = checkbox.checked;
        saveApiConfig(apiConfig);
      });
      wrapper.appendChild(checkbox);
      wrapper.appendChild(document.createTextNode(labelText));
      apiToggleInputs[key] = checkbox;
      return wrapper;
    };

    apiToggles.appendChild(buildToggle('Include transcript text', 'includeText'));
    apiToggles.appendChild(buildToggle('Include raw captions', 'includeCaptions'));
    apiToggles.appendChild(buildToggle('Include chat messages', 'includeChat'));
    apiToggles.appendChild(buildToggle('Include notes', 'includeNotes'));
    apiToggles.appendChild(buildToggle('Include screenshots', 'includeScreenshots'));

    const apiStatus = document.createElement('div');
    apiStatus.className = 'tcx-card-note';
    apiStatus.textContent = '';
    const setApiStatus = (text, isError = false) => {
      apiStatus.textContent = text || '';
      apiStatus.style.color = isError ? 'var(--tcx-danger, #c0392b)' : 'var(--tcx-muted)';
    };

    const apiActions = document.createElement('div');
    apiActions.className = 'tcx-actions-row';
    const sendApiBtn = createActionButton('Upload transcript', () => {
      const url = (apiConfig.url || '').trim();
      if (!url) {
        TeamsCaption.DOMUtils.showNotification('API endpoint required', 'error');
        return;
      }
      const payload = buildApiPayload();
      if (!canUseChromeRuntime()) {
        TeamsCaption.DOMUtils.showNotification('Extension not available', 'error');
        return;
      }
      safeSendMessage({
        action: 'sendTranscriptToApi',
        data: {
          url,
          token: apiConfig.token || '',
          payload
        }
      }, (response) => {
        try {
          if (chrome.runtime.lastError) {
            TeamsCaption.DOMUtils.showNotification('API request failed', 'error');
            return;
          }
        } catch (error) {
          TeamsCaption.DOMUtils.showNotification('API request failed', 'error');
          return;
        }
        if (!response || !response.success) {
          TeamsCaption.DOMUtils.showNotification(response?.error || 'API request failed', 'error');
          return;
        }
        setApiStatus(`Last send: ${response.status || '200'} OK`, false);
        TeamsCaption.DOMUtils.showNotification('Transcript sent to API', 'success');
      });
    });
    const testApiBtn = createActionButton('Test API', () => {
      const url = (apiConfig.url || '').trim();
      if (!url) {
        TeamsCaption.DOMUtils.showNotification('API endpoint required', 'error');
        return;
      }
      const payload = buildApiTestPayload();
      if (!canUseChromeRuntime()) {
        TeamsCaption.DOMUtils.showNotification('Extension not available', 'error');
        return;
      }
      safeSendMessage({
        action: 'sendTranscriptToApi',
        data: {
          url,
          token: apiConfig.token || '',
          payload
        }
      }, (response) => {
        try {
          if (chrome.runtime.lastError) {
            TeamsCaption.DOMUtils.showNotification('API test failed', 'error');
            return;
          }
        } catch (error) {
          TeamsCaption.DOMUtils.showNotification('API test failed', 'error');
          return;
        }
        if (!response || !response.success) {
          TeamsCaption.DOMUtils.showNotification(response?.error || 'API test failed', 'error');
          return;
        }
        setApiStatus(`Test ok: ${response.status || '200'}`, false);
        TeamsCaption.DOMUtils.showNotification('API test ok', 'success');
      });
    });
    apiActions.appendChild(sendApiBtn);
    apiActions.appendChild(testApiBtn);

    const apiNote = document.createElement('div');
    apiNote.className = 'tcx-card-note';
    apiNote.textContent = 'Payload includes meeting metadata and selected sections.';

    apiCard.appendChild(apiActions);
    apiCard.appendChild(apiSummary);
    apiCard.appendChild(apiFields);
    apiCard.appendChild(apiToggles);
    apiCard.appendChild(apiNote);
    apiCard.appendChild(apiStatus);
    exportView.appendChild(apiSettingsTitle);
    exportView.appendChild(apiCard);

    const aiView = exportView;
    const aiCard = createCard('Export AI');
    aiCard.style.display = 'flex';
    aiCard.style.flexDirection = 'column';
    aiCard.style.gap = '10px';
    const aiStatsSection = document.createElement('div');
    aiStatsSection.className = 'tcx-section';
    const aiStatsTitle = document.createElement('div');
    aiStatsTitle.className = 'tcx-section-title';
    aiStatsTitle.textContent = 'Meeting snapshot';
    const aiStatsRow = document.createElement('div');
    aiStatsRow.className = 'tcx-chip-group';

    const statCaptions = document.createElement('div');
    statCaptions.className = 'tcx-chip';
    statCaptions.style.cursor = 'default';
    const statNotes = document.createElement('div');
    statNotes.className = 'tcx-chip';
    statNotes.style.cursor = 'default';
    const statScreens = document.createElement('div');
    statScreens.className = 'tcx-chip';
    statScreens.style.cursor = 'default';
    const statTodos = document.createElement('div');
    statTodos.className = 'tcx-chip';
    statTodos.style.cursor = 'default';

    aiStatsRow.appendChild(statCaptions);
    aiStatsRow.appendChild(statNotes);
    aiStatsRow.appendChild(statScreens);
    aiStatsRow.appendChild(statTodos);
    aiStatsSection.appendChild(aiStatsTitle);
    aiStatsSection.appendChild(aiStatsRow);

    function updateAiStats() {
      const captionsCount = TeamsCaption.state.captions?.length || 0;
      const notesCount = TeamsCaption.state.personalNotes?.length || 0;
      const screensCount = TeamsCaption.state.screenshots?.length || 0;
      const todosCount = TeamsCaption.state.captions?.filter(c => c.isTodo).length || 0;
      statCaptions.textContent = `Captions ${captionsCount}`;
      statNotes.textContent = `Notes ${notesCount}`;
      statScreens.textContent = `Screens ${screensCount}`;
      statTodos.textContent = `Todos ${todosCount}`;
    }
    const aiConfigKey = 'tcx-ai-panel-config';
    const defaultAIConfig = {
      language: 'en',
      type: 'project',
      useCustomPrompt: false,
      customPrompt: ''
    };
    const loadAIConfig = () => {
      try {
        const raw = localStorage.getItem(aiConfigKey);
        if (!raw) return { ...defaultAIConfig };
        const parsed = JSON.parse(raw);
        return { ...defaultAIConfig, ...parsed };
      } catch (error) {
        return { ...defaultAIConfig };
      }
    };
    const saveAIConfig = (config) => {
      localStorage.setItem(aiConfigKey, JSON.stringify(config));
    };
    let aiConfig = loadAIConfig();

    const langSection = document.createElement('div');
    langSection.className = 'tcx-section';
    const langTitle = document.createElement('div');
    langTitle.className = 'tcx-section-title';
    langTitle.textContent = 'Language';
    const langGroup = document.createElement('div');
    langGroup.className = 'tcx-chip-group';

    const langButtons = [];
    const createChip = (label, value, buttons, onSelect) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tcx-chip';
      btn.textContent = label;
      btn.addEventListener('click', () => {
        buttons.forEach(b => b.classList.toggle('active', b.dataset.value === value));
        onSelect(value);
      });
      btn.dataset.value = value;
      buttons.push(btn);
      return btn;
    };

    langGroup.appendChild(createChip('EN', 'en', langButtons, (value) => {
      aiConfig.language = value;
      saveAIConfig(aiConfig);
    }));
    langGroup.appendChild(createChip('IT', 'it', langButtons, (value) => {
      aiConfig.language = value;
      saveAIConfig(aiConfig);
    }));
    langButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.value === aiConfig.language));
    langSection.appendChild(langTitle);
    langSection.appendChild(langGroup);

    const typeSection = document.createElement('div');
    typeSection.className = 'tcx-section';
    const typeTitle = document.createElement('div');
    typeTitle.className = 'tcx-section-title';
    typeTitle.textContent = 'Analysis type';
    const typeGroup = document.createElement('div');
    typeGroup.className = 'tcx-chip-group';
    const typeButtons = [];
    typeGroup.appendChild(createChip('Change', 'change', typeButtons, (value) => {
      aiConfig.type = value;
      saveAIConfig(aiConfig);
    }));
    typeGroup.appendChild(createChip('Project', 'project', typeButtons, (value) => {
      aiConfig.type = value;
      saveAIConfig(aiConfig);
    }));
    typeGroup.appendChild(createChip('Product', 'product', typeButtons, (value) => {
      aiConfig.type = value;
      saveAIConfig(aiConfig);
    }));
    typeButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.value === aiConfig.type));
    typeSection.appendChild(typeTitle);
    typeSection.appendChild(typeGroup);

    const appearanceSection = document.createElement('div');
    appearanceSection.className = 'tcx-section';
    const appearanceTitle = document.createElement('div');
    appearanceTitle.className = 'tcx-section-title';
    appearanceTitle.textContent = 'Appearance';
    const appearanceGroup = document.createElement('div');
    appearanceGroup.className = 'tcx-chip-group';
    const themeButtons = [];
    const selectTheme = (value) => {
      applyTheme(value);
      themeButtons.forEach(b => b.classList.toggle('active', b.dataset.value === value));
    };
    appearanceGroup.appendChild(createChip('Auto', 'auto', themeButtons, selectTheme));
    appearanceGroup.appendChild(createChip('Light', 'light', themeButtons, selectTheme));
    appearanceGroup.appendChild(createChip('Dark', 'dark', themeButtons, selectTheme));
    const currentTheme = getStoredTheme();
    themeButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.value === currentTheme));
    appearanceSection.appendChild(appearanceTitle);
    appearanceSection.appendChild(appearanceGroup);

    const automationSection = document.createElement('div');
    automationSection.className = 'tcx-section';
    const automationTitle = document.createElement('div');
    automationTitle.className = 'tcx-section-title';
    automationTitle.textContent = 'Automation';
    const autoUploadToggle = document.createElement('label');
    autoUploadToggle.className = 'tcx-toggle';
    const autoUploadInput = document.createElement('input');
    autoUploadInput.type = 'checkbox';
    autoUploadToggle.appendChild(autoUploadInput);
    autoUploadToggle.appendChild(document.createTextNode('Auto upload on meeting end'));
    automationSection.appendChild(automationTitle);
    automationSection.appendChild(autoUploadToggle);

    safeStorageGet(['autoSendOnEnd'], prefs => {
      autoUploadInput.checked = prefs?.autoSendOnEnd !== undefined ? prefs.autoSendOnEnd : true;
    });
    autoUploadInput.addEventListener('change', () => {
      safeStorageSet({ autoSendOnEnd: autoUploadInput.checked });
    });

    const promptSection = document.createElement('div');
    promptSection.className = 'tcx-section';
    const promptTitle = document.createElement('div');
    promptTitle.className = 'tcx-section-title';
    promptTitle.textContent = 'Prompt settings';
    const promptNote = document.createElement('div');
    promptNote.className = 'tcx-card-note';
    promptNote.textContent = 'Editing a template does not change the analysis type.';
    const promptToggleRow = document.createElement('div');
    promptToggleRow.className = 'tcx-row';
    const promptToggle = document.createElement('input');
    promptToggle.type = 'checkbox';
    promptToggle.checked = !!aiConfig.useCustomPrompt;
    const promptToggleLabel = document.createElement('label');
    promptToggleLabel.className = 'tcx-toggle';
    promptToggleLabel.appendChild(promptToggle);
    promptToggleLabel.appendChild(document.createTextNode('Use custom prompt'));
    promptToggleRow.appendChild(promptToggleLabel);
    let promptEditType = aiConfig.type;
    const promptTemplateRow = document.createElement('div');
    promptTemplateRow.className = 'tcx-row';
    const promptTemplateLabel = document.createElement('span');
    promptTemplateLabel.className = 'tcx-label';
    promptTemplateLabel.textContent = 'Template';
    const promptTemplateSelect = document.createElement('select');
    promptTemplateSelect.className = 'tcx-select';
    promptTemplateSelect.innerHTML = '<option value="change">Change</option><option value="project">Project</option><option value="product">Product</option>';
    promptTemplateSelect.value = aiConfig.type;
    promptTemplateSelect.addEventListener('change', () => {
      promptEditType = promptTemplateSelect.value;
    });
    promptTemplateRow.appendChild(promptTemplateLabel);
    promptTemplateRow.appendChild(promptTemplateSelect);

    const promptActions = document.createElement('div');
    promptActions.className = 'tcx-actions-row';
    const editBasePromptButton = createActionButton('Prompt editor', () => {
      const dialogApi = TeamsCaption.ExportAIModule?.Dialog?.showPromptEditDialog;
      if (!dialogApi) {
        TeamsCaption.DOMUtils.showNotification('Prompt editor not available', 'error');
        return;
      }
      dialogApi(promptEditType, aiConfig.language).then((promptConfig) => {
        if (!promptConfig) return;
        aiConfig.useCustomPrompt = !!promptConfig.useCustom;
        aiConfig.customPrompt = promptConfig.useCustom ? promptConfig.prompt : '';
        promptToggle.checked = aiConfig.useCustomPrompt;
        promptArea.value = aiConfig.customPrompt;
        promptArea.style.display = aiConfig.useCustomPrompt ? 'block' : 'none';
        saveAIConfig(aiConfig);
      });
    });
    promptActions.appendChild(editBasePromptButton);
    const promptArea = document.createElement('textarea');
    promptArea.className = 'tcx-textarea';
    promptArea.placeholder = 'Optional custom prompt...';
    promptArea.value = aiConfig.customPrompt || '';
    promptArea.style.display = aiConfig.useCustomPrompt ? 'block' : 'none';
    promptToggle.addEventListener('change', () => {
      aiConfig.useCustomPrompt = promptToggle.checked;
      promptArea.style.display = promptToggle.checked ? 'block' : 'none';
      saveAIConfig(aiConfig);
    });
    promptArea.addEventListener('input', () => {
      aiConfig.customPrompt = promptArea.value;
      saveAIConfig(aiConfig);
    });
    promptSection.appendChild(promptTitle);
    promptSection.appendChild(promptNote);
    promptSection.appendChild(promptTemplateRow);
    promptSection.appendChild(promptToggleRow);
    promptSection.appendChild(promptActions);
    promptSection.appendChild(promptArea);

    const promptCard = createCard('Manual prompt');
    promptCard.appendChild(promptSection);

    const importCard = createCard('Import transcript');
    importCard.style.display = 'flex';
    importCard.style.flexDirection = 'column';
    importCard.style.gap = '8px';
    const importActions = document.createElement('div');
    importActions.className = 'tcx-actions-row';
    const importFileInput = document.createElement('input');
    importFileInput.type = 'file';
    importFileInput.accept = '.txt';
    importFileInput.style.display = 'none';
    const importFolderInput = document.createElement('input');
    importFolderInput.type = 'file';
    importFolderInput.style.display = 'none';
    importFolderInput.setAttribute('webkitdirectory', '');
    importFolderInput.setAttribute('directory', '');

    const importFileBtn = createActionButton('Import TXT', () => {
      importFileInput.click();
    });
    const importFolderBtn = createActionButton('Import folder', () => {
      importFolderInput.click();
    });
    importActions.appendChild(importFileBtn);
    importActions.appendChild(importFolderBtn);

    const importOptions = document.createElement('div');
    importOptions.className = 'tcx-row';
    const clearBeforeLabel = document.createElement('label');
    clearBeforeLabel.className = 'tcx-toggle';
    const clearBeforeInput = document.createElement('input');
    clearBeforeInput.type = 'checkbox';
    clearBeforeInput.checked = true;
    clearBeforeLabel.appendChild(clearBeforeInput);
    clearBeforeLabel.appendChild(document.createTextNode('Clear before import'));
    importOptions.appendChild(clearBeforeLabel);

    const importList = document.createElement('select');
    importList.className = 'tcx-select';
    importList.size = 6;
    importList.style.width = '100%';
    importList.style.marginTop = '6px';

    const importButtons = document.createElement('div');
    importButtons.className = 'tcx-actions-row';
    const doImportBtn = createActionButton('Load selected', () => {
      const file = importList._selectedFile;
      if (!file) {
        TeamsCaption.DOMUtils.showNotification('Select a file to import', 'error');
        return;
      }
      if (!TeamsCaption?.StateManager?.addCaption) {
        TeamsCaption.DOMUtils.showNotification('State manager not available', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result ? reader.result.toString() : '';
        if (!text.trim()) {
          TeamsCaption.DOMUtils.showNotification('Selected file is empty', 'error');
          return;
        }
        if (clearBeforeInput.checked) {
          TeamsCaption.EventBus.publish('CLEAR_CAPTIONS');
        }
        const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
        const maxLines = 400;
        const now = Date.now();
        const used = lines.slice(0, maxLines);
        used.forEach((line, index) => {
          let cleaned = line.replace(/^\s*\[[^\]]+\]\s*/g, '').trim();
          let isTodo = false;
          let isHighlight = false;
          if (cleaned.includes('[TODO]')) {
            isTodo = true;
            cleaned = cleaned.replace('[TODO]', '').trim();
          }
          if (cleaned.includes('[H]')) {
            isHighlight = true;
            cleaned = cleaned.replace('[H]', '').trim();
          }
          let speaker = 'Imported';
          let textContent = cleaned;
          const splitIndex = cleaned.indexOf(':');
          if (splitIndex > 0 && splitIndex < 30) {
            speaker = cleaned.slice(0, splitIndex).trim() || speaker;
            textContent = cleaned.slice(splitIndex + 1).trim();
          }
          if (!textContent) return;
          TeamsCaption.StateManager.addCaption({
            speaker,
            text: textContent,
            timestamp: new Date(now + index * 1000).toISOString(),
            isHighlight,
            isTodo
          });
        });
        TeamsCaption.DOMUtils.showNotification(`Imported ${used.length} lines`, 'success');
      };
      reader.readAsText(file);
    });
    importButtons.appendChild(doImportBtn);

    const importNote = document.createElement('div');
    importNote.className = 'tcx-card-note';
    importNote.textContent = 'Choose a TXT or a folder, then select a file to load.';

    importCard.appendChild(importActions);
    importCard.appendChild(importOptions);
    importCard.appendChild(importList);
    importCard.appendChild(importButtons);
    importCard.appendChild(importNote);
    importCard.appendChild(importFileInput);
    importCard.appendChild(importFolderInput);

    const populateImportList = (files) => {
      importList.innerHTML = '';
      importList._files = files;
      importList._selectedFile = null;
      if (!files || files.length === 0) {
        const option = document.createElement('option');
        option.value = '';
        option.textContent = 'No TXT files found';
        importList.appendChild(option);
        return;
      }
      files.forEach((file, index) => {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = file.webkitRelativePath || file.name;
        importList.appendChild(option);
      });
      importList.selectedIndex = 0;
      importList._selectedFile = files[0];
    };

    importList.addEventListener('change', () => {
      const files = importList._files || [];
      const index = parseInt(importList.value, 10);
      importList._selectedFile = Number.isFinite(index) ? files[index] : null;
    });

    importFileInput.addEventListener('change', () => {
      const files = Array.from(importFileInput.files || []).filter(file => file.name.toLowerCase().endsWith('.txt'));
      populateImportList(files);
    });

    importFolderInput.addEventListener('change', () => {
      const files = Array.from(importFolderInput.files || []).filter(file => file.name.toLowerCase().endsWith('.txt'));
      populateImportList(files);
    });

    const providerSection = document.createElement('div');
    providerSection.className = 'tcx-section';
    const providerTitle = document.createElement('div');
    providerTitle.className = 'tcx-section-title';
    providerTitle.textContent = 'Provider settings';
    const providerHelp = document.createElement('div');
    providerHelp.className = 'tcx-card-note';
    providerHelp.textContent = 'Local uses URL/token. OpenRouter uses API key + model. Mistral uses built-in key.';
    const providerRow = document.createElement('div');
    providerRow.className = 'tcx-field-grid';

    const providerField = document.createElement('div');
    providerField.className = 'tcx-field';
    const providerLabel = document.createElement('label');
    providerLabel.textContent = 'Provider';
    const providerSelect = document.createElement('select');
    providerSelect.className = 'tcx-select';
    providerSelect.innerHTML = '<option value=\"local\">Local</option><option value=\"mistral\">Mistral</option><option value=\"openrouter\">OpenRouter</option>';
    providerField.appendChild(providerLabel);
    providerField.appendChild(providerSelect);

    const urlField = document.createElement('div');
    urlField.className = 'tcx-field';
    const urlLabel = document.createElement('label');
    urlLabel.textContent = 'Server URL';
    const urlInput = document.createElement('input');
    urlInput.type = 'text';
    urlInput.className = 'tcx-input';
    urlInput.placeholder = 'http://localhost:11434';
    urlField.appendChild(urlLabel);
    urlField.appendChild(urlInput);

    const tokenField = document.createElement('div');
    tokenField.className = 'tcx-field';
    const tokenLabel = document.createElement('label');
    tokenLabel.textContent = 'Server token';
    const tokenInput = document.createElement('input');
    tokenInput.type = 'password';
    tokenInput.className = 'tcx-input';
    tokenInput.placeholder = 'Optional';
    tokenField.appendChild(tokenLabel);
    tokenField.appendChild(tokenInput);

    providerRow.appendChild(providerField);
    providerRow.appendChild(urlField);
    providerRow.appendChild(tokenField);

    const openRouterRow = document.createElement('div');
    openRouterRow.className = 'tcx-field-grid';

    const openRouterKeyField = document.createElement('div');
    openRouterKeyField.className = 'tcx-field';
    const openRouterKeyLabel = document.createElement('label');
    openRouterKeyLabel.textContent = 'OpenRouter API key';
    const openRouterKeyInput = document.createElement('input');
    openRouterKeyInput.type = 'password';
    openRouterKeyInput.className = 'tcx-input';
    openRouterKeyInput.placeholder = 'sk-or-...';
    openRouterKeyField.appendChild(openRouterKeyLabel);
    openRouterKeyField.appendChild(openRouterKeyInput);

    const openRouterModelField = document.createElement('div');
    openRouterModelField.className = 'tcx-field';
    const openRouterModelLabel = document.createElement('label');
    openRouterModelLabel.textContent = 'OpenRouter model';
    const openRouterModelInput = document.createElement('input');
    openRouterModelInput.type = 'text';
    openRouterModelInput.className = 'tcx-input';
    openRouterModelInput.placeholder = 'Select or type model';
    const openRouterModelList = document.createElement('datalist');
    openRouterModelList.id = 'tcx-openrouter-models';
    openRouterModelInput.setAttribute('list', openRouterModelList.id);
    const openRouterModelSelect = document.createElement('select');
    openRouterModelSelect.className = 'tcx-select';
    openRouterModelSelect.size = 6;
    openRouterModelSelect.style.marginTop = '6px';
    openRouterModelField.appendChild(openRouterModelLabel);
    openRouterModelField.appendChild(openRouterModelInput);
    openRouterModelField.appendChild(openRouterModelList);
    openRouterModelField.appendChild(openRouterModelSelect);

    const openRouterActions = document.createElement('div');
    openRouterActions.className = 'tcx-actions-row';
    const openRouterFilterRow = document.createElement('div');
    openRouterFilterRow.className = 'tcx-row';
    const freeOnlyToggle = document.createElement('label');
    freeOnlyToggle.className = 'tcx-toggle';
    const freeOnlyInput = document.createElement('input');
    freeOnlyInput.type = 'checkbox';
    freeOnlyToggle.appendChild(freeOnlyInput);
    freeOnlyToggle.appendChild(document.createTextNode('Free only'));
    const modelCount = document.createElement('span');
    modelCount.className = 'tcx-card-note';
    modelCount.style.marginLeft = '8px';
    openRouterFilterRow.appendChild(freeOnlyToggle);
    openRouterFilterRow.appendChild(modelCount);
    const refreshModelsBtn = createActionButton('Refresh models', () => {
      const apiKey = openRouterKeyInput.value.trim();
      if (!apiKey) {
        TeamsCaption.DOMUtils.showNotification('OpenRouter API key required', 'error');
        return;
      }
      if (!TeamsCaption.ExportAIModule?.OpenRouter?.fetchFreeModels) {
        TeamsCaption.DOMUtils.showNotification('OpenRouter module not loaded', 'error');
        return;
      }
      TeamsCaption.DOMUtils.showNotification('Loading OpenRouter models...', 'info');
      TeamsCaption.ExportAIModule.OpenRouter.fetchFreeModels(apiKey).then((result) => {
        const models = result?.models || [];
        openRouterModelList.__models = models;
        updateOpenRouterModelOptions(models, openRouterModelInput.value, freeOnlyInput.checked);
        safeStorageSet({
          openRouterModels: models,
          openRouterModel: openRouterModelInput.value.trim(),
          openRouterFreeOnly: !!freeOnlyInput.checked
        }, () => {
          TeamsCaption.DOMUtils.showNotification('OpenRouter models updated', 'success');
        });
      }).catch((error) => {
        TeamsCaption.DOMUtils.showNotification(error.message || 'Failed to load models', 'error');
      });
    });
    openRouterActions.appendChild(refreshModelsBtn);
    openRouterActions.appendChild(openRouterFilterRow);

    openRouterRow.appendChild(openRouterKeyField);
    openRouterRow.appendChild(openRouterModelField);

    const openRouterNote = document.createElement('div');
    openRouterNote.className = 'tcx-card-note';
    openRouterNote.textContent = 'Free models can be rate-limited. Use Refresh models and pick a different free model if needed.';
    const openRouterHint = document.createElement('div');
    openRouterHint.className = 'tcx-card-note';
    openRouterHint.textContent = 'Tip: disable "Free only" to browse all models.';
    const openRouterFreeWarning = document.createElement('div');
    openRouterFreeWarning.className = 'tcx-card-note';
    openRouterFreeWarning.textContent = '';

    const saveProviderRow = document.createElement('div');
    saveProviderRow.className = 'tcx-actions-row';
    const saveProviderBtn = createActionButton('Save Export AI settings', () => {
      if (!canUseChromeRuntime() || !chrome?.storage?.local) {
        TeamsCaption.DOMUtils.showNotification('Storage not available', 'error');
        return;
      }
      safeStorageSet({
        aiProvider: providerSelect.value,
        aiServerUrl: urlInput.value.trim(),
        aiServerToken: tokenInput.value.trim(),
        openRouterKey: openRouterKeyInput.value.trim(),
        openRouterModel: openRouterModelInput.value.trim()
      }, () => {
        TeamsCaption.DOMUtils.showNotification('Export AI settings saved', 'success');
      });
    });
    saveProviderRow.appendChild(saveProviderBtn);
    const checkAIButton = createActionButton('Check AI settings', () => {
      if (!canUseChromeRuntime() || !chrome?.storage?.local) {
        TeamsCaption.DOMUtils.showNotification('Storage not available', 'error');
        return;
      }
      safeStorageGet(['aiProvider', 'aiServerUrl', 'openRouterKey', 'openRouterModel'], prefs => {
        const provider = prefs?.aiProvider || 'openrouter';
        if (provider === 'local') {
          if (!prefs?.aiServerUrl) {
            TeamsCaption.DOMUtils.showNotification('Local server URL is missing', 'error');
            return;
          }
          TeamsCaption.DOMUtils.showNotification('Local AI settings look OK', 'success');
          return;
        }
        if (provider === 'openrouter') {
          if (!prefs?.openRouterKey) {
            TeamsCaption.DOMUtils.showNotification('OpenRouter API key is missing', 'error');
            return;
          }
          if (!prefs?.openRouterModel) {
            TeamsCaption.DOMUtils.showNotification('OpenRouter model is missing', 'error');
            return;
          }
          TeamsCaption.DOMUtils.showNotification('OpenRouter settings look OK', 'success');
          return;
        }
        TeamsCaption.DOMUtils.showNotification('Mistral settings look OK', 'success');
      });
    });
    saveProviderRow.appendChild(checkAIButton);

    function updateOpenRouterModelOptions(models, selected, freeOnly) {
      openRouterModelList.innerHTML = '';
      openRouterModelSelect.innerHTML = '';
      if (!models || models.length === 0) {
        openRouterModelInput.placeholder = 'Refresh to load free models';
        const empty = document.createElement('option');
        empty.value = '';
        empty.textContent = 'No models loaded';
        openRouterModelSelect.appendChild(empty);
        modelCount.textContent = '';
        return;
      }
      const filtered = freeOnly ? models.filter(m => m.isFree) : models;
      const ids = new Set();
      filtered.forEach((model) => {
        const option = document.createElement('option');
        const ctx = model.context_length ? ` (${model.context_length} ctx)` : '';
        option.value = model.id;
        option.label = `${model.id}${ctx}`;
        openRouterModelList.appendChild(option);
        ids.add(model.id);
        const selectOption = document.createElement('option');
        selectOption.value = model.id;
        selectOption.textContent = `${model.id}${ctx}`;
        openRouterModelSelect.appendChild(selectOption);
      });
      let nextValue = openRouterModelInput.value;
      if (selected && ids.has(selected)) {
        nextValue = selected;
      } else if (!ids.has(openRouterModelInput.value)) {
        nextValue = filtered[0]?.id || '';
      }
      openRouterModelInput.value = nextValue;
      openRouterModelInput.placeholder = 'Select or type model';
      safeStorageSet({ openRouterModel: openRouterModelInput.value.trim() });
      modelCount.textContent = `${filtered.length}/${models.length} models`;
      openRouterModelSelect.value = openRouterModelInput.value;
      updateOpenRouterFreeWarning(models);
    }

    function updateOpenRouterFreeWarning(models) {
      const current = (openRouterModelInput.value || '').trim();
      const list = models || [];
      const match = list.find(m => m.id === current);
      if (match && match.isFree) {
        openRouterFreeWarning.textContent = 'Warning: free model may be rate-limited.';
      } else if (current.includes(':free')) {
        openRouterFreeWarning.textContent = 'Warning: free model may be rate-limited.';
      } else {
        openRouterFreeWarning.textContent = '';
      }
    }

    function updateProviderVisibility() {
      const isOpenRouter = providerSelect.value === 'openrouter';
      urlField.style.display = isOpenRouter ? 'none' : '';
      tokenField.style.display = isOpenRouter ? 'none' : '';
      openRouterRow.style.display = isOpenRouter ? '' : 'none';
      openRouterActions.style.display = isOpenRouter ? '' : 'none';
      openRouterNote.style.display = isOpenRouter ? '' : 'none';
    }

    providerSelect.addEventListener('change', () => {
      updateProviderVisibility();
      safeStorageSet({ aiProvider: providerSelect.value });
    });
    openRouterKeyInput.addEventListener('input', () => {
      safeStorageSet({ openRouterKey: openRouterKeyInput.value.trim() });
    });
    openRouterModelInput.addEventListener('input', () => {
      safeStorageSet({ openRouterModel: openRouterModelInput.value.trim() });
      updateOpenRouterFreeWarning(openRouterModelList.__models || []);
    });
    openRouterModelSelect.addEventListener('change', () => {
      if (openRouterModelSelect.value) {
        openRouterModelInput.value = openRouterModelSelect.value;
        safeStorageSet({ openRouterModel: openRouterModelSelect.value });
        updateOpenRouterFreeWarning(openRouterModelList.__models || []);
      }
    });
    freeOnlyInput.addEventListener('change', () => {
      safeStorageSet({ openRouterFreeOnly: !!freeOnlyInput.checked });
      const models = openRouterModelList.__models || [];
      updateOpenRouterModelOptions(models, openRouterModelInput.value, freeOnlyInput.checked);
    });

    safeStorageGet(['aiProvider', 'aiServerUrl', 'aiServerToken', 'openRouterKey', 'openRouterModel', 'openRouterModels', 'openRouterFreeOnly'], prefs => {
      if (!prefs) return;
      const providerValue = prefs.aiProvider || 'openrouter';
      providerSelect.value = providerValue;
      urlInput.value = prefs.aiServerUrl || '';
      tokenInput.value = prefs.aiServerToken || '';
      openRouterKeyInput.value = prefs.openRouterKey || '';
      freeOnlyInput.checked = prefs.openRouterFreeOnly !== false;
      openRouterModelList.__models = prefs.openRouterModels || [];
      updateOpenRouterModelOptions(openRouterModelList.__models, prefs.openRouterModel || '', freeOnlyInput.checked);
      updateProviderVisibility();
      if (!prefs.aiProvider) {
        safeStorageSet({ aiProvider: providerValue });
      }
    });

    providerSection.appendChild(providerTitle);
    providerSection.appendChild(providerHelp);
    providerSection.appendChild(providerRow);
    providerSection.appendChild(openRouterRow);
    providerSection.appendChild(openRouterActions);
    providerSection.appendChild(openRouterNote);
    providerSection.appendChild(openRouterHint);
    providerSection.appendChild(openRouterFreeWarning);
    providerSection.appendChild(saveProviderRow);

    const resetSettingsRow = document.createElement('div');
    resetSettingsRow.className = 'tcx-actions-row';
    const resetSettingsBtn = createConfirmActionButton('Reset settings', () => {
      localStorage.removeItem(aiConfigKey);
      localStorage.removeItem('teams-caption-custom-prompts');
      localStorage.removeItem(apiConfigKey);

      aiConfig = { ...defaultAIConfig };
      saveAIConfig(aiConfig);
      langButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.value === aiConfig.language));
      typeButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.value === aiConfig.type));
      promptToggle.checked = false;
      promptArea.value = '';
      promptArea.style.display = 'none';

      apiConfig = { ...defaultApiConfig };
      saveApiConfig(apiConfig);
      apiUrlInput.value = '';
      apiTokenInput.value = '';
      Object.keys(apiToggleInputs).forEach((key) => {
        if (apiToggleInputs[key]) {
          apiToggleInputs[key].checked = !!apiConfig[key];
        }
      });

      providerSelect.value = 'local';
      urlInput.value = '';
      tokenInput.value = '';
      openRouterKeyInput.value = '';
      openRouterModelInput.value = '';
      freeOnlyInput.checked = true;
      openRouterModelList.__models = [];
      updateOpenRouterModelOptions([], '', true);
      updateProviderVisibility();

      safeStorageSet({
        aiProvider: 'local',
        aiServerUrl: '',
        aiServerToken: '',
        openRouterKey: '',
        openRouterModel: '',
        openRouterModels: [],
        openRouterFreeOnly: true
      });

      selectTheme('auto');
      TeamsCaption.DOMUtils.showNotification('Settings reset to defaults', 'success');
    }, { confirmLabel: 'Reset?', confirmIcon: '!!', timeoutMs: 3000 });
    resetSettingsRow.appendChild(resetSettingsBtn);

    const reloadRow = document.createElement('div');
    reloadRow.className = 'tcx-actions-row';
    const reloadBtn = createActionButton('Reload extension', () => {
      if (canUseChromeRuntime()) {
        safeSendMessage({ action: 'reloadExtensionAndTab' }, () => {});
        TeamsCaption.DOMUtils.showNotification('Reloading extension + Teams...', 'info');
        return;
      }
      window.location.reload();
    });
    reloadRow.appendChild(reloadBtn);
    const reloadNote = document.createElement('div');
    reloadNote.className = 'tcx-card-note';
    reloadNote.textContent = 'Ricarica estensione e pagina Teams in un solo click.';

    const aiNote = document.createElement('div');
    aiNote.className = 'tcx-card-note';
    aiNote.textContent = 'Export AI generates ai.txt and ai.html with summary, highlights, todos, email, notes.';

    aiCard.appendChild(aiStatsSection);
    aiCard.appendChild(langSection);
    aiCard.appendChild(typeSection);
    settingsCard.appendChild(appearanceSection);
    settingsCard.appendChild(automationSection);
    settingsCard.appendChild(providerSection);
    settingsCard.appendChild(reloadRow);
    settingsCard.appendChild(reloadNote);
    settingsCard.appendChild(resetSettingsRow);
    aiCard.appendChild(aiNote);
    aiView.appendChild(aiCard);
    exportView.appendChild(promptCard);
    uploadView.appendChild(importCard);

    // === SESSIONS CARD - Saved meeting sessions ===
    const sessionsCard = createCard('Saved Sessions');
    sessionsCard.style.display = 'flex';
    sessionsCard.style.flexDirection = 'column';
    sessionsCard.style.gap = '8px';

    const sessionsList = document.createElement('div');
    sessionsList.id = 'tcx-sessions-list';
    sessionsList.className = 'tcx-sessions-list';
    sessionsList.style.cssText = `
      max-height: 200px;
      overflow-y: auto;
      border: 1px solid var(--tcx-border);
      border-radius: var(--tcx-radius-sm);
      background: var(--tcx-panel);
    `;

    const sessionsActions = document.createElement('div');
    sessionsActions.className = 'tcx-actions-row';

    const loadSessionBtn = createActionButton('Load', async () => {
      const selected = sessionsList.querySelector('.tcx-session-item.selected');
      if (!selected) {
        TeamsCaption.DOMUtils.showNotification('Select a session first', 'error');
        return;
      }
      const sessionId = selected.dataset.sessionId;
      const merge = confirm('Merge with current transcript?\n\nOK = Merge (add to existing)\nCancel = Replace (clear current)');
      const success = await TeamsCaption.SessionBackup?.load?.(sessionId, merge);
      if (success) {
        TeamsCaption.DOMUtils.showNotification('Session loaded', 'success');
        refreshSessionsList();
      }
    });

    const exportSessionBtn = createActionButton('Export', async () => {
      const selected = sessionsList.querySelector('.tcx-session-item.selected');
      if (!selected) {
        TeamsCaption.DOMUtils.showNotification('Select a session first', 'error');
        return;
      }
      const sessionId = selected.dataset.sessionId;
      const session = await TeamsCaption.SessionBackup?.get?.(sessionId);
      if (!session) {
        TeamsCaption.DOMUtils.showNotification('Session not found', 'error');
        return;
      }
      // Temporarily swap state to export this session
      const originalCaptions = TeamsCaption.state.captions;
      const originalNotes = TeamsCaption.state.personalNotes;
      const originalTitle = TeamsCaption.state.customMeetingTitle;
      try {
        TeamsCaption.state.captions = session.captions;
        TeamsCaption.state.personalNotes = session.notes;
        TeamsCaption.state.customMeetingTitle = session.meetingTitle;
        if (TeamsCaption.ExportModule?.exportTranscript) {
          TeamsCaption.ExportModule.exportTranscript('txt');
        }
        await TeamsCaption.SessionBackup?.markExported?.(sessionId);
        TeamsCaption.DOMUtils.showNotification('Session exported', 'success');
        refreshSessionsList();
      } finally {
        TeamsCaption.state.captions = originalCaptions;
        TeamsCaption.state.personalNotes = originalNotes;
        TeamsCaption.state.customMeetingTitle = originalTitle;
      }
    });

    const deleteSessionBtn = createActionButton('Delete', async () => {
      const selected = sessionsList.querySelector('.tcx-session-item.selected');
      if (!selected) {
        TeamsCaption.DOMUtils.showNotification('Select a session first', 'error');
        return;
      }
      if (!confirm('Delete this session?')) return;
      const sessionId = selected.dataset.sessionId;
      await TeamsCaption.SessionBackup?.delete?.(sessionId);
      TeamsCaption.DOMUtils.showNotification('Session deleted', 'success');
      refreshSessionsList();
    });

    const clearExportedBtn = createActionButton('Clear exported', async () => {
      if (!confirm('Delete all fully exported sessions?')) return;
      const count = await TeamsCaption.SessionBackup?.clearExported?.();
      TeamsCaption.DOMUtils.showNotification(`Cleared ${count || 0} sessions`, 'success');
      refreshSessionsList();
    });

    sessionsActions.appendChild(loadSessionBtn);
    sessionsActions.appendChild(exportSessionBtn);
    sessionsActions.appendChild(deleteSessionBtn);
    sessionsActions.appendChild(clearExportedBtn);

    const sessionsNote = document.createElement('div');
    sessionsNote.id = 'tcx-sessions-note';
    sessionsNote.className = 'tcx-card-note';
    sessionsNote.textContent = 'Auto-saved every 2 minutes. Click a session to select it.';

    sessionsCard.appendChild(sessionsList);
    sessionsCard.appendChild(sessionsActions);
    sessionsCard.appendChild(sessionsNote);

    // Function to refresh sessions list
    async function refreshSessionsList() {
      const list = document.getElementById('tcx-sessions-list');
      const note = document.getElementById('tcx-sessions-note');
      if (!list) return;

      const sessions = await TeamsCaption.SessionBackup?.list?.() || [];
      list.innerHTML = '';

      if (sessions.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'padding: 12px; text-align: center; color: var(--tcx-muted); font-size: 11px;';
        empty.textContent = 'No saved sessions yet';
        list.appendChild(empty);
        if (note) note.textContent = 'Sessions are auto-saved every 2 minutes during meetings.';
        return;
      }

      // Count unexported
      const unexported = sessions.filter(s => !s.exported || !s.apiSent).length;
      if (note) {
        note.textContent = unexported > 0
          ? `⚠️ ${unexported} session${unexported > 1 ? 's' : ''} not fully exported`
          : '✅ All sessions exported';
      }

      sessions.forEach(session => {
        const item = document.createElement('div');
        item.className = 'tcx-session-item';
        item.dataset.sessionId = session.id;
        item.style.cssText = `
          padding: 8px 10px;
          border-bottom: 1px solid var(--tcx-border);
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: background 0.15s;
        `;

        // Status indicator
        const status = document.createElement('span');
        status.style.fontSize = '12px';
        if (session.exported && session.apiSent) {
          status.textContent = '🟢';
          status.title = 'Exported + API sent';
        } else if (session.exported || session.apiSent) {
          status.textContent = '🟡';
          status.title = session.exported ? 'Exported only' : 'API sent only';
        } else {
          status.textContent = '🔴';
          status.title = 'Not exported';
        }

        // Session info
        const info = document.createElement('div');
        info.style.cssText = 'flex: 1; min-width: 0;';

        const title = document.createElement('div');
        title.style.cssText = 'font-weight: 600; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;';
        title.textContent = session.title || 'Untitled';

        const meta = document.createElement('div');
        meta.style.cssText = 'font-size: 10px; color: var(--tcx-muted);';
        const date = new Date(session.lastUpdate);
        const isToday = date.toDateString() === new Date().toDateString();
        const dateStr = isToday ? 'Today' : date.toLocaleDateString();
        const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        meta.textContent = `${dateStr} ${timeStr} · ${session.captionsCount} captions, ${session.notesCount || 0} notes`;

        info.appendChild(title);
        info.appendChild(meta);

        item.appendChild(status);
        item.appendChild(info);

        // Selection handling
        item.addEventListener('click', () => {
          list.querySelectorAll('.tcx-session-item').forEach(el => {
            el.classList.remove('selected');
            el.style.background = '';
          });
          item.classList.add('selected');
          item.style.background = 'var(--tcx-accent-soft)';
        });

        // Hover effect
        item.addEventListener('mouseenter', () => {
          if (!item.classList.contains('selected')) {
            item.style.background = 'var(--tcx-hover)';
          }
        });
        item.addEventListener('mouseleave', () => {
          if (!item.classList.contains('selected')) {
            item.style.background = '';
          }
        });

        list.appendChild(item);
      });
    }

    // Expose refresh function and refresh on tab change
    TeamsCaption.PanelUI = TeamsCaption.PanelUI || {};
    TeamsCaption.PanelUI.refreshSessionsList = refreshSessionsList;

    // Refresh when switching to upload tab
    TeamsCaption.EventBus?.subscribe?.('TAB_CHANGED', (tab) => {
      if (tab === 'upload') {
        refreshSessionsList();
      }
    });

    // Initial refresh after short delay
    setTimeout(refreshSessionsList, 500);

    uploadView.appendChild(sessionsCard);
    // === END SESSIONS CARD ===

    content.appendChild(transcriptView);
      content.appendChild(screensView);
      content.appendChild(notesView);
      content.appendChild(recapView);
      content.appendChild(settingsView);
      content.appendChild(uploadView);
      content.appendChild(exportView);

    actionsContainer.appendChild(tabsRow);
    actionsContainer.appendChild(content);

      TeamsCaption.PanelUI.updateScreenshotsDisplay = updateScreenshotsDisplay;
      TeamsCaption.PanelUI.openScreensPreview = openScreensPreview;
      TeamsCaption.PanelUI.showScreensTab = showScreensTab;
      TeamsCaption.PanelUI.updateCaptionsSizing = scheduleCaptionsSizing;
      TeamsCaption.PanelUI.setTab = setTab;
      updateScreenshotsDisplay();
      updateAiStats();
      setTab(getTab());
      scheduleCaptionsSizing();
      return actionsContainer;
    }

  function createNotesContainer() {
    const notesContainer = document.createElement('div');
    notesContainer.id = 'personal-notes-container';
    notesContainer.className = 'tcx-notes';
    notesContainer.style.display = 'flex';
    notesContainer.style.flexDirection = 'column';
    notesContainer.style.borderTop = 'none';
    notesContainer.style.backgroundColor = 'transparent';
    notesContainer.style.position = 'relative';
    notesContainer.style.flex = '1 1 auto';
    notesContainer.style.minHeight = '0';
    // Container interno con padding
    const innerContainer = document.createElement('div');
    innerContainer.style.padding = '6px 8px';
    innerContainer.style.display = 'flex';
    innerContainer.style.flexDirection = 'column';
    innerContainer.style.height = '100%';
    innerContainer.style.overflow = 'hidden';
    
    // Header con titolo e controlli
    const notesHeader = document.createElement('div');
    notesHeader.style.display = 'flex';
    notesHeader.style.justifyContent = 'space-between';
    notesHeader.style.alignItems = 'center';
    notesHeader.style.marginBottom = '6px';
    notesHeader.style.marginTop = '0';
    notesHeader.style.gap = '6px';
    notesHeader.style.flexShrink = '0';
    
    const notesTitleWrap = document.createElement('div');
    notesTitleWrap.style.display = 'flex';
    notesTitleWrap.style.flexDirection = 'column';
    notesTitleWrap.style.gap = '2px';
    notesTitleWrap.style.flex = '1';

    const notesTitle = document.createElement('div');
    notesTitle.textContent = 'Your notes';
    notesTitle.style.fontWeight = 'bold';
    notesTitle.style.fontSize = '11px';
    notesTitle.style.color = 'var(--tcx-text)';
    
    // Contatore note
    const noteCounter = document.createElement('span');
    noteCounter.id = 'note-counter';
    noteCounter.style.fontSize = '9px';
    noteCounter.style.color = 'var(--tcx-muted)';
    noteCounter.style.marginLeft = '6px';
    
    function updateNoteCounter() {
      const count = TeamsCaption.state.personalNotes?.length || 0;
      noteCounter.textContent = count > 0 ? `(${count})` : '';
    }
    
    notesTitle.appendChild(noteCounter);

    const notesMeta = document.createElement('div');
    notesMeta.id = 'notes-meta';
    notesMeta.style.fontSize = '9px';
    notesMeta.style.color = 'var(--tcx-muted)';
    notesMeta.textContent = 'Author: You';

    notesTitleWrap.appendChild(notesTitle);
    notesTitleWrap.appendChild(notesMeta);
    
    // Pulsanti di controllo
    const notesControls = document.createElement('div');
    notesControls.className = 'tcx-row tcx-row--nowrap';
    notesControls.style.display = 'flex';
    notesControls.style.alignItems = 'center';
    notesControls.style.gap = '4px';
    notesControls.style.flexWrap = 'nowrap';
    notesControls.style.marginLeft = 'auto';
    notesControls.style.flexShrink = '0';

    const addNoteDialogBtn = document.createElement('button');
    addNoteDialogBtn.type = 'button';
    addNoteDialogBtn.textContent = 'Add note';
    addNoteDialogBtn.className = 'tcx-btn tcx-btn--primary';
    addNoteDialogBtn.style.height = '24px';
    addNoteDialogBtn.style.padding = '0 8px';
    addNoteDialogBtn.style.fontSize = '11px';
    addNoteDialogBtn.addEventListener('click', () => {
      const notesInput = document.getElementById('notes-input-container');
      if (!notesInput) return;
      const isHidden = notesInput.style.display === 'none';
      notesInput.style.display = isHidden ? 'flex' : 'none';
      addNoteDialogBtn.textContent = isHidden ? 'Close' : 'Add note';
      if (isHidden) {
        const input = document.getElementById('notes-input');
        if (input) input.focus();
      }
    });
    
    // Pulsante minimizza note
    const minimizeNotesBtn = document.createElement('button');
    minimizeNotesBtn.type = 'button';
    minimizeNotesBtn.innerHTML = '-';
    minimizeNotesBtn.title = 'Collapse notes';
    minimizeNotesBtn.className = 'tcx-btn tcx-btn--icon';
    
    minimizeNotesBtn.addEventListener('click', () => {
      const notesContent = document.getElementById('notes-content');
      const notesInput = document.getElementById('notes-input-container');
      
      if (notesContent.style.display === 'none') {
        // Espandi
        notesContent.style.display = 'flex';
        notesInput.style.display = 'none';
        addNoteDialogBtn.textContent = 'Add note';
        minimizeNotesBtn.innerHTML = '-';
        minimizeNotesBtn.title = 'Collapse notes';
        innerContainer.style.overflow = 'hidden';
      } else {
        // Minimizza
        notesContent.style.display = 'none';
        notesInput.style.display = 'none';
        addNoteDialogBtn.textContent = 'Add note';
        minimizeNotesBtn.innerHTML = '+';
        minimizeNotesBtn.title = 'Expand notes';
        innerContainer.style.overflow = 'visible';
      }
    });
    
    // Pulsante clear notes
    const clearNotesBtn = document.createElement('button');
    clearNotesBtn.type = 'button';
    clearNotesBtn.innerHTML = 'X';
    clearNotesBtn.title = 'Clear all notes';
    clearNotesBtn.className = 'tcx-btn tcx-btn--icon tcx-btn--danger';
    
    clearNotesBtn.addEventListener('click', () => {
      if (confirm('Delete all notes?')) {
        TeamsCaption.EventBus.publish('CLEAR_NOTES');
      }
    });
    
    notesControls.appendChild(addNoteDialogBtn);
    notesControls.appendChild(minimizeNotesBtn);
    notesControls.appendChild(clearNotesBtn);
    
    notesHeader.appendChild(notesTitleWrap);
    notesHeader.appendChild(notesControls);
    
    // Input per nuove note
    const notesInputContainer = document.createElement('div');
    notesInputContainer.id = 'notes-input-container';
    notesInputContainer.style.display = 'none';
    notesInputContainer.style.flexDirection = 'column';
    notesInputContainer.style.marginBottom = '8px';
    notesInputContainer.style.flexShrink = '0';
    notesInputContainer.style.gap = '4px';

    // Indicatore caption collegata
    const linkedIndicator = document.createElement('div');
    linkedIndicator.id = 'notes-linked-caption-indicator';
    linkedIndicator.style.cssText = `
      display: none;
      font-size: 9px;
      color: var(--tcx-muted);
      padding: 4px 6px;
      background: var(--tcx-note-soft);
      border-radius: 4px;
      border-left: 2px solid var(--tcx-note);
    `;

    const linkedText = document.createElement('span');
    linkedText.id = 'notes-linked-caption-text';
    linkedIndicator.appendChild(linkedText);

    const clearLinkedBtn = document.createElement('button');
    clearLinkedBtn.textContent = '✕';
    clearLinkedBtn.title = 'Clear linked caption';
    clearLinkedBtn.style.cssText = `
      margin-left: 8px;
      background: none;
      border: none;
      color: var(--tcx-danger);
      cursor: pointer;
      font-size: 10px;
      padding: 0 2px;
    `;
    linkedIndicator.appendChild(clearLinkedBtn);

    const notesInputRow = document.createElement('div');
    notesInputRow.className = 'tcx-row';
    notesInputRow.style.display = 'flex';
    notesInputRow.style.gap = '4px';

    const notesInput = document.createElement('textarea');
    notesInput.id = 'notes-input';
    notesInput.placeholder = 'Write a note...';
    notesInput.className = 'tcx-textarea';
    notesInput.style.flex = '1';
    notesInput.style.resize = 'none';
    notesInput.style.height = '34px';
    notesInput.style.minHeight = '34px';

    notesInput.addEventListener('focus', () => {
      window.TeamsCaption.isEditingText = true;
    });

    notesInput.addEventListener('blur', () => {
      setTimeout(() => {
        window.TeamsCaption.isEditingText = false;
      }, 200);
    });

    notesInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        addNoteBtn.click();
      }
    });

    const addNoteBtn = document.createElement('button');
    addNoteBtn.type = 'button';
    addNoteBtn.textContent = 'Add';
    addNoteBtn.className = 'tcx-btn tcx-btn--primary';
    addNoteBtn.style.height = '34px';

    addNoteBtn.addEventListener('click', () => {
      const noteText = notesInput.value.trim();
      if (!noteText) return;

      // Usa pendingNoteCaption se disponibile, altrimenti latest caption
      const pendingCaption = TeamsCaption.state.pendingNoteCaption;
      let refCaption = null;

      if (pendingCaption) {
        refCaption = {
          id: pendingCaption.id,
          speaker: pendingCaption.speaker,
          text: pendingCaption.text,
          timestamp: pendingCaption.timestamp || null,
          isGroup: false
        };
      }
      // Nota: se non c'è pendingCaption, la nota ha solo timestamp (come richiesto dall'utente)

      TeamsCaption.EventBus.publish('NOTE_ADDED', {
        text: noteText,
        timestamp: new Date().toISOString(),
        referencedCaption: refCaption
      });

      // Reset
      notesInput.value = '';
      notesInput.placeholder = 'Write a note...';
      TeamsCaption.state.pendingNoteCaption = null;
      linkedIndicator.style.display = 'none';
      notesInputContainer.style.display = 'none';
      addNoteDialogBtn.textContent = 'Add note';
    });

    notesInputRow.appendChild(notesInput);
    notesInputRow.appendChild(addNoteBtn);

    notesInputContainer.appendChild(linkedIndicator);
    notesInputContainer.appendChild(notesInputRow);

    // Handler per clear linked caption (dopo che notesInput è definito)
    clearLinkedBtn.addEventListener('click', () => {
      TeamsCaption.state.pendingNoteCaption = null;
      linkedIndicator.style.display = 'none';
      notesInput.placeholder = 'Write a note...';
    });

    // Funzione per aggiornare indicatore linked caption
    const updateLinkedIndicatorOld = () => {
      const pending = TeamsCaption.state.pendingNoteCaption;
      if (pending) {
        linkedIndicator.style.display = 'block';
        linkedText.textContent = `📎 Linked to: ${pending.speaker}: "${pending.text.substring(0, 35)}..."`;
        notesInput.placeholder = `Note for "${pending.text.substring(0, 30)}..."`;
      } else {
        linkedIndicator.style.display = 'none';
        notesInput.placeholder = 'Write a note...';
      }
    };

    // Ascolta evento TAB_CHANGED per mostrare input automaticamente se c'è pendingCaption
    TeamsCaption.EventBus?.subscribe?.('TAB_CHANGED', (tab) => {
      if (tab === 'notes') {
        updateLinkedIndicatorOld();
        // Se abbiamo una caption pendente, mostra l'input automaticamente
        if (TeamsCaption.state.pendingNoteCaption) {
          notesInputContainer.style.display = 'flex';
          addNoteDialogBtn.textContent = 'Close';
          setTimeout(() => notesInput.focus(), 50);
        }
      }
    });

    // Lista note CON SCROLL PERFETTO
    const notesContent = document.createElement('div');
    notesContent.id = 'notes-content';
    notesContent.style.flex = '1';
    notesContent.style.display = 'flex';
    notesContent.style.flexDirection = 'column';
    notesContent.style.overflow = 'hidden'; // Container non scrolla
    notesContent.style.minHeight = '50px';
    
    const notesList = document.createElement('div');
    notesList.id = 'notes-list';
    notesList.style.display = 'flex';
    notesList.style.flexDirection = 'column';
    notesList.style.gap = '4px';
    notesList.style.overflowY = 'auto'; // Solo il contenuto scrolla
    notesList.style.overflowX = 'hidden';
    notesList.style.height = '100%';
    notesList.style.paddingRight = '4px'; // Spazio per scrollbar
    notesList.style.boxSizing = 'border-box';
    // Scrollbar styles are now handled globally in panel CSS

    notesContent.appendChild(notesList);
    
    // Assemblaggio finale
    innerContainer.appendChild(notesHeader);
    innerContainer.appendChild(notesInputContainer);
    innerContainer.appendChild(notesContent);
    
    notesContainer.appendChild(innerContainer);
    
    TeamsCaption.PanelUI.updateNoteCounter = updateNoteCounter;
    setTimeout(updateNoteCounter, 100);
    
    return notesContainer;
  }

  // Esponi funzioni pubblicamente
  TeamsCaption.PanelUI.createHeader = createHeader;
  TeamsCaption.PanelUI.createInfoContainer = createInfoContainer;
  TeamsCaption.PanelUI.createActionsContainer = createActionsContainer;
  TeamsCaption.PanelUI.setupEditingFlags = setupEditingFlags;
  TeamsCaption.PanelUI.createNotesContainer = createNotesContainer;
  TeamsCaption.PanelUI.applyTheme = applyTheme;
  TeamsCaption.PanelUI.applyAccent = applyAccent;
  TeamsCaption.PanelUI.getTheme = getStoredTheme;
  TeamsCaption.PanelUI.componentsReady = true;

  // Inizializzazione quando il core e pronto
  const subscribeCoreInit = () => {
    if (!TeamsCaption.EventBus || !TeamsCaption.EventBus.subscribe) {
      setTimeout(subscribeCoreInit, 300);
      return;
    }
    TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
      console.log("Panel UI Components Initialized (v3.2.0)");

      // Setup editing flags dopo un breve delay
      setTimeout(() => {
        setupEditingFlags();
      }, 1000);
    });
  };
  subscribeCoreInit();
})();
