// modules/panel-ui-core.js - ENHANCED REAL-TIME PANEL MANAGEMENT (v3.2.0)
console.log("Teams Caption Extractor - Panel UI Core REAL-TIME ENHANCED Loading...");

(function() {
  // Variabili condivise
  let panelElement = null;
  let isTransitioning = false;
  let lastPanelUpdate = 0;
  let realtimeUpdateQueue = [];
  let isProcessingRealtimeUpdates = false;
  let panelInitRetries = 0;
  let dockTargets = [];
  
  // Cache per elementi UI per evitare ricreazioni
  const uiCache = new Map();
  const componentCache = new Map();
  const dockTargetStyles = new WeakMap();
  let dockRetryTimer = null;
  let dockRetryAttempts = 0;
  let hardDockActive = false;
  let dockObserver = null;
  const dockedIframes = new Map();
  const forcedDockStyles = new Map();
  
  // Namespace condiviso per i moduli UI
  window.TeamsCaption = window.TeamsCaption || {};
  window.TeamsCaption.PanelUI = window.TeamsCaption.PanelUI || {};
  
  // Flag per tracciare se l'utente sta digitando
  window.TeamsCaption.isEditingText = false;

  /**
   * HELPER: Safely remove an element from DOM
   * Prevents errors during Teams teardown or when elements are already removed
   */
  function safeRemove(element, logName = 'element') {
    if (!element) return;
    try {
      if (document.contains(element)) {
        element.remove();
      }
    } catch (e) {
      // Silently ignore removal errors during teardown
      console.warn(`[TCX] Safe remove failed for ${logName}:`, e.message);
    }
  }
  
  // CONFIGURAZIONE REAL-TIME OTTIMIZZATA
  const REALTIME_CONFIG = {
    TRANSITION_SPEED_MS: 120,           // Transizioni pi veloci
    DEBOUNCE_UPDATE_MS: 100,            // Debounce per aggiornamenti
    REALTIME_PROCESS_INTERVAL: 200,     // Processa aggiornamenti ogni 200ms
    MAX_QUEUE_SIZE: 50,                 // Massimo 50 aggiornamenti in queue
    CACHE_VALIDITY_MS: 5000             // Cache UI valida per 5 secondi
  };

  function buildFallbackHeader() {
    const header = document.createElement('div');
    header.className = 'tcx-header';
    header.style.display = 'flex';
    header.style.alignItems = 'center';
    header.style.justifyContent = 'space-between';
    header.style.padding = '6px 10px';
    const title = document.createElement('div');
    title.textContent = 'TranscrAI';
    title.style.fontWeight = '700';
    header.appendChild(title);
    return header;
  }

  function ensurePanelFallbacks() {
    if (typeof TeamsCaption.PanelUI.createHeader !== 'function') {
      TeamsCaption.PanelUI.createHeader = buildFallbackHeader;
    }

    if (typeof TeamsCaption.PanelUI.createInfoContainer !== 'function') {
      TeamsCaption.PanelUI.createInfoContainer = function() {
        const info = document.createElement('div');
        info.id = 'info-container';
        return info;
      };
    }

    if (typeof TeamsCaption.PanelUI.createActionsContainer !== 'function') {
      TeamsCaption.PanelUI.createActionsContainer = function() {
        const actions = document.createElement('div');
        actions.id = 'actions-container';
        return actions;
      };
    }

    if (typeof TeamsCaption.PanelUI.createNotesContainer !== 'function') {
      TeamsCaption.PanelUI.createNotesContainer = function() {
        const notes = document.createElement('div');
        notes.id = 'personal-notes-container';
        return notes;
      };
    }
  }

  function safeCreateHeader() {
    ensurePanelFallbacks();
    const creator = TeamsCaption.PanelUI && TeamsCaption.PanelUI.createHeader;
    if (typeof creator === 'function') {
      try {
        return creator();
      } catch (error) {
        console.warn('createHeader failed, using fallback', error);
      }
    }
    return buildFallbackHeader();
  }

  function storeDockTargetStyles(target) {
    if (!target || dockTargetStyles.has(target)) return;
    dockTargetStyles.set(target, {
      right: target.style.right,
      width: target.style.width,
      maxWidth: target.style.maxWidth,
      marginRight: target.style.marginRight,
      paddingRight: target.style.paddingRight,
      boxSizing: target.style.boxSizing,
      transform: target.style.transform,
      minWidth: target.style.minWidth,
      flexBasis: target.style.flexBasis
    });
  }

  function restoreDockTargetStyles(target) {
    if (!target) return;
    const stored = dockTargetStyles.get(target);
    if (!stored) return;
    target.style.right = stored.right || '';
    target.style.width = stored.width || '';
    target.style.maxWidth = stored.maxWidth || '';
    target.style.marginRight = stored.marginRight || '';
    target.style.paddingRight = stored.paddingRight || '';
    target.style.boxSizing = stored.boxSizing || '';
    target.style.transform = stored.transform || '';
    target.style.minWidth = stored.minWidth || '';
    target.style.flexBasis = stored.flexBasis || '';
    dockTargetStyles.delete(target);
  }

  function restoreDockedIframes() {
    dockedIframes.forEach((styles, frame) => {
      if (!frame || !frame.style) return;
      frame.style.width = styles.width || '';
      frame.style.maxWidth = styles.maxWidth || '';
      frame.style.right = styles.right || '';
      frame.style.left = styles.left || '';
      frame.style.transform = styles.transform || '';
      frame.style.marginRight = styles.marginRight || '';
      frame.style.boxSizing = styles.boxSizing || '';
      frame.style.minWidth = styles.minWidth || '';
      frame.style.flexBasis = styles.flexBasis || '';
    });
    dockedIframes.clear();
  }

  function restoreForcedDockElements() {
    forcedDockStyles.forEach((styles, element) => {
      if (!element || !element.style) return;
      element.style.width = styles.width || '';
      element.style.maxWidth = styles.maxWidth || '';
      element.style.minWidth = styles.minWidth || '';
      element.style.right = styles.right || '';
      element.style.left = styles.left || '';
      element.style.transform = styles.transform || '';
      element.style.marginRight = styles.marginRight || '';
      element.style.boxSizing = styles.boxSizing || '';
      element.style.flexBasis = styles.flexBasis || '';
    });
    forcedDockStyles.clear();
  }

  function forceDockWideElements(pushWidth) {
    if (!pushWidth) {
      restoreForcedDockElements();
      return;
    }

    const viewWidth = window.innerWidth || 0;
    const viewHeight = window.innerHeight || 0;
    if (!viewWidth || !viewHeight) return;

    const candidates = new Set();
    Array.from(document.body.children).forEach((child) => {
      candidates.add(child);
      Array.from(child.children || []).forEach((grandChild) => candidates.add(grandChild));
    });
    Array.from(document.querySelectorAll('iframe')).forEach((frame) => candidates.add(frame));
    // Fallback: include deep fixed layers that often sit over the entire app.
    const deepNodes = document.querySelectorAll('body *');
    const maxScan = 1500;
    for (let i = 0; i < deepNodes.length && i < maxScan; i += 1) {
      const node = deepNodes[i];
      if (!node || node.closest('#caption-extractor-wrapper')) continue;
      const nodeStyle = window.getComputedStyle(node);
      if (['fixed', 'absolute', 'sticky'].includes(nodeStyle.position)) {
        candidates.add(node);
      }
    }

    candidates.forEach((element) => {
      if (!element || element.closest('#caption-extractor-wrapper')) return;
      if (element.id === 'tcx-dock-frame' || element.id === 'tcx-dock-host') return;

      const style = window.getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') return;

      const isFixed = ['fixed', 'absolute', 'sticky'].includes(style.position);
      const inDockHost = hardDockActive && element.closest('#tcx-dock-host');
      const effectiveWidth = (inDockHost && !isFixed) ? Math.max(0, viewWidth - pushWidth) : viewWidth;
      if (!effectiveWidth) return;

      const rect = element.getBoundingClientRect();
      const widthRatio = isFixed ? 0.55 : 0.85;
      const heightRatio = isFixed ? 0.3 : 0.4;
      if (!rect || rect.width < effectiveWidth * widthRatio || rect.height < viewHeight * heightRatio) return;
      if (rect.right < effectiveWidth - 4) return;

      if (!forcedDockStyles.has(element)) {
        forcedDockStyles.set(element, {
          width: element.style.width,
          maxWidth: element.style.maxWidth,
          minWidth: element.style.minWidth,
          right: element.style.right,
          left: element.style.left,
          transform: element.style.transform,
          marginRight: element.style.marginRight,
          boxSizing: element.style.boxSizing,
          flexBasis: element.style.flexBasis
        });
      }

      const setImportant = (prop, value) => element.style.setProperty(prop, value, 'important');
      const widthValue = (inDockHost && !isFixed) ? '100%' : `calc(100% - ${pushWidth}px)`;
      const rightValue = isFixed ? `${pushWidth}px` : (inDockHost ? '0px' : `${pushWidth}px`);
      const flexBasisValue = widthValue;
      setImportant('box-sizing', 'border-box');
      setImportant('width', widthValue);
      setImportant('max-width', widthValue);
      setImportant('min-width', '0px');
      setImportant('right', rightValue);
      setImportant('left', '0px');
      setImportant('transform', 'none');
      setImportant('flex-basis', flexBasisValue);
    });
  }

  function dockIframes(pushWidth) {
    if (!pushWidth) {
      restoreDockedIframes();
      return;
    }

    const viewWidth = window.innerWidth || 0;
    const viewHeight = window.innerHeight || 0;
    if (!viewWidth || !viewHeight) return;

    const frames = Array.from(document.querySelectorAll('iframe'));
    frames.forEach((frame) => {
      if (!frame || frame.closest('#caption-extractor-wrapper')) return;
      const style = window.getComputedStyle(frame);
      const isFixed = ['fixed', 'absolute', 'sticky'].includes(style.position);
      const inDockHost = hardDockActive && frame.closest('#tcx-dock-host');
      const effectiveWidth = (inDockHost && !isFixed) ? Math.max(0, viewWidth - pushWidth) : viewWidth;
      if (!effectiveWidth) return;
      const rect = frame.getBoundingClientRect();
      if (!rect || rect.width < effectiveWidth * 0.7 || rect.height < viewHeight * 0.6) return;
      if (!dockedIframes.has(frame)) {
        dockedIframes.set(frame, {
          width: frame.style.width,
          maxWidth: frame.style.maxWidth,
          right: frame.style.right,
          left: frame.style.left,
          transform: frame.style.transform,
          marginRight: frame.style.marginRight,
          boxSizing: frame.style.boxSizing,
          minWidth: frame.style.minWidth,
          flexBasis: frame.style.flexBasis
        });
      }
      const setImportant = (prop, value) => frame.style.setProperty(prop, value, 'important');
      const widthValue = (inDockHost && !isFixed) ? '100%' : `calc(100% - ${pushWidth}px)`;
      const rightValue = isFixed ? `${pushWidth}px` : (inDockHost ? '0px' : `${pushWidth}px`);
      const flexBasisValue = widthValue;
      setImportant('box-sizing', 'border-box');
      setImportant('width', widthValue);
      setImportant('max-width', widthValue);
      setImportant('min-width', '0px');
      setImportant('right', rightValue);
      setImportant('left', '0px');
      setImportant('transform', 'none');
      setImportant('flex-basis', flexBasisValue);
    });
  }

  function clearDockTargets() {
    if (!dockTargets.length) return;
    dockTargets.forEach((target) => {
      restoreDockTargetStyles(target);
      target.classList.remove('tcx-docked-target');
    });
    dockTargets = [];
  }

  function shouldForceDock(element, pushWidth) {
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    const viewportWidth = window.innerWidth || rect.width;
    if (!viewportWidth) return false;
    const shrinkThreshold = Math.max(24, Math.min(pushWidth * 0.6, 140));
    return rect.width > (viewportWidth - shrinkThreshold);
  }

  function applyDockStyles(target, pushWidth) {
    if (!target) return;
    storeDockTargetStyles(target);
    target.classList.add('tcx-docked-target');
    const style = window.getComputedStyle(target);
    const setImportant = (prop, value) => target.style.setProperty(prop, value, 'important');
    const isFixed = ['fixed', 'absolute', 'sticky'].includes(style.position);
    const inDockHost = hardDockActive && target.closest('#tcx-dock-host');
    const widthValue = (inDockHost && !isFixed) ? '100%' : `calc(100% - ${pushWidth}px)`;
    const flexBasisValue = widthValue;
    setImportant('box-sizing', 'border-box');
    setImportant('width', widthValue);
    setImportant('max-width', widthValue);
    setImportant('min-width', '0px');
    setImportant('flex-basis', flexBasisValue);
    setImportant('transform', 'none');
    if (isFixed) {
      setImportant('right', `${pushWidth}px`);
    } else if (inDockHost) {
      setImportant('right', '0px');
    }
  }

  function isDockCandidate(element) {
    if (!element) return false;
    if (element.id === 'caption-extractor-wrapper' || element.id === 'teams-caption-extractor-panel') return false;
    if (element.closest('#caption-extractor-wrapper')) return false;
    const rect = element.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return false;
    const viewportWidth = window.innerWidth || rect.width;
    const viewportHeight = window.innerHeight || rect.height;
    const widthRatio = rect.width / viewportWidth;
    const heightRatio = rect.height / viewportHeight;
    const coversWidth = rect.left <= 2 && rect.right >= viewportWidth - 2;
    if (!coversWidth && widthRatio < 0.7) return false;
    if (heightRatio < 0.5) return false;
    const style = window.getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    return true;
  }

  function pickDockTarget() {
    const preferredSelectors = [
      '[data-tid="app-layout"]',
      '[data-tid="app-content"]',
      '[data-tid="app-content-area"]',
      '[data-tid="app-body"]',
      '[data-tid="app-shell"]',
      '#app',
      '#app-root',
      '#root',
      '.app-container',
      '.app-main',
      '.teams-app',
      '.ts-app'
    ];

    for (const selector of preferredSelectors) {
      const candidate = document.querySelector(selector);
      if (isDockCandidate(candidate)) return candidate;
    }

    const topLevelCandidates = Array.from(document.body.children)
      .filter((element) => isDockCandidate(element));
    if (topLevelCandidates.length) {
      topLevelCandidates.sort((a, b) => {
        const rectA = a.getBoundingClientRect();
        const rectB = b.getBoundingClientRect();
        return (rectB.width * rectB.height) - (rectA.width * rectA.height);
      });
      return topLevelCandidates[0];
    }

    const deepCandidates = Array.from(document.body.querySelectorAll('main, [role=\"main\"], section, div'))
      .filter((element) => isDockCandidate(element));
    if (!deepCandidates.length) return null;

    deepCandidates.sort((a, b) => {
      const rectA = a.getBoundingClientRect();
      const rectB = b.getBoundingClientRect();
      return (rectB.width * rectB.height) - (rectA.width * rectA.height);
    });
    return deepCandidates[0];
  }

  function collectDockTargets() {
    const candidates = [];

    const preferred = pickDockTarget();
    if (preferred) candidates.push(preferred);

    const fixedCandidates = Array.from(document.body.querySelectorAll('body > *'))
      .filter((element) => isDockCandidate(element))
      .filter((element) => {
        const style = window.getComputedStyle(element);
        return ['fixed', 'absolute', 'sticky'].includes(style.position);
      });
    candidates.push(...fixedCandidates);

    const unique = [];
    const seen = new Set();
    const sorted = Array.from(new Set(candidates))
      .filter(Boolean)
      .sort((a, b) => {
        const rectA = a.getBoundingClientRect();
        const rectB = b.getBoundingClientRect();
        return (rectB.width * rectB.height) - (rectA.width * rectA.height);
      });

    sorted.forEach((candidate) => {
      if (seen.has(candidate)) return;
      const contained = unique.some((existing) => existing.contains(candidate));
      if (contained) return;
      for (let i = unique.length - 1; i >= 0; i -= 1) {
        if (candidate.contains(unique[i])) {
          unique.splice(i, 1);
        }
      }
      unique.push(candidate);
      seen.add(candidate);
    });

    return unique.slice(0, 3);
  }

  function scheduleDockRetry(pushWidth) {
    if (!pushWidth) return;
    if (dockRetryTimer || dockRetryAttempts >= 3) return;
    dockRetryAttempts += 1;
    dockRetryTimer = setTimeout(() => {
      dockRetryTimer = null;
      applyDockTarget(pushWidth);
    }, 250);
  }

  function applyDockTarget(pushWidth) {
    clearDockTargets();
    if (!pushWidth) {
      dockRetryAttempts = 0;
      if (dockRetryTimer) {
        clearTimeout(dockRetryTimer);
        dockRetryTimer = null;
      }
      restoreDockedIframes();
      restoreForcedDockElements();
      return;
    }

    // CRITICAL FIX: Quando hard dock è attivo, il flexbox gestisce già lo spazio.
    // Non applicare ulteriori stili width/right che causerebbero doppio offset.
    if (hardDockActive) {
      console.log("Hard dock active - skipping additional dock styles (flexbox handles layout)");
      return;
    }

    const targets = collectDockTargets();
    if (!targets.length) {
      scheduleDockRetry(pushWidth);
      dockIframes(pushWidth);
      forceDockWideElements(pushWidth);
      return;
    }

    const forcedTargets = targets.filter((target) => shouldForceDock(target, pushWidth));
    const finalTargets = forcedTargets.length ? forcedTargets : targets.slice(0, 1);
    finalTargets.forEach((target) => applyDockStyles(target, pushWidth));
    dockTargets = finalTargets;
    dockRetryAttempts = 0;
    dockIframes(pushWidth);
    forceDockWideElements(pushWidth);
  }

  function moveBodyChildrenIntoDockHost(host, wrapper) {
    if (!host) return;
    const children = Array.from(document.body.children);
    children.forEach((child) => {
      if (!child || child === host || child === wrapper) return;
      if (child.id === 'tcx-dock-root') return;
      if (child.id === 'tcx-dock-host' || child.id === 'caption-extractor-wrapper' || child.id === 'tcx-dock-frame') return;
      if (child.tagName === 'SCRIPT' || child.tagName === 'STYLE') return;
      host.appendChild(child);
    });
  }

  function startDockObserver(host, wrapper) {
    if (dockObserver || !host) return;
    dockObserver = new MutationObserver((mutations) => {
      if (!hardDockActive) return;
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (!node || node.nodeType !== 1) return;
          const element = node;
          if (element === host || element === wrapper) return;
          if (element.id === 'tcx-dock-host' || element.id === 'tcx-dock-root' || element.id === 'caption-extractor-wrapper' || element.id === 'tcx-dock-frame') return;
          if (element.closest && element.closest('#tcx-dock-host')) return;
          if (element.tagName === 'SCRIPT' || element.tagName === 'STYLE') return;
          host.appendChild(element);
        });
      });
    });
    dockObserver.observe(document.body, { childList: true });
  }

  function stopDockObserver() {
    if (!dockObserver) return;
    dockObserver.disconnect();
    dockObserver = null;
  }

  function ensureHardDockFrame(pushWidth, topOffset) {
    if (!pushWidth) return;
    const wrapper = document.getElementById('caption-extractor-wrapper');
    if (!wrapper) return;

    let root = document.getElementById('tcx-dock-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'tcx-dock-root';
    }

    let host = document.getElementById('tcx-dock-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'tcx-dock-host';
    }

    if (host.parentElement !== root) {
      root.appendChild(host);
    }

    if (wrapper.parentElement !== root) {
      root.appendChild(wrapper);
    }

    if (root.parentElement !== document.body) {
      document.body.appendChild(root);
    }

    root.style.cssText = `
      position: fixed;
      inset: 0;
      display: flex;
      align-items: stretch;
      width: 100%;
      height: 100vh;
      z-index: 0;
    `;

    host.style.cssText = `
      flex: 1 1 auto;
      min-width: 0;
      height: 100%;
      overflow: hidden;
      position: relative;
      transform: translateZ(0);
    `;

    moveBodyChildrenIntoDockHost(host, wrapper);

    wrapper.style.position = 'relative';
    wrapper.style.top = '0';
    wrapper.style.right = '0';
    wrapper.style.left = 'auto';
    wrapper.style.marginTop = `${topOffset}px`;
    wrapper.style.height = `calc(100% - ${topOffset}px)`;
    wrapper.style.width = `${pushWidth}px`;
    wrapper.style.flex = `0 0 ${pushWidth}px`;
    wrapper.style.pointerEvents = 'auto';
    wrapper.style.boxSizing = 'border-box';
    wrapper.style.zIndex = '10000';

    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';

    document.body.classList.add('tcx-hard-dock');
    hardDockActive = true;

    clearDockTargets();
    restoreDockedIframes();
    restoreForcedDockElements();
    startDockObserver(host, wrapper);
  }

  function teardownHardDockFrame() {
    if (!hardDockActive) return;

    // Stop observer first to avoid re-parent races while tearing down.
    // If left active, nodes moved back to body can be immediately moved again.
    stopDockObserver();
    hardDockActive = false;

    try {
      const root = document.getElementById('tcx-dock-root');
      const host = document.getElementById('tcx-dock-host');
      const wrapper = document.getElementById('caption-extractor-wrapper');

      // Sposta i children del host nel body in modo sicuro
      if (host && host.parentElement) {
        const children = Array.from(host.children);
        children.forEach((child) => {
          try {
            // Verifica che il child sia ancora nel DOM e sia figlio di host
            if (child.parentElement === host && document.contains(child)) {
              document.body.appendChild(child);
            }
          } catch (e) {
            console.warn('TCX: Error moving child during teardown:', e);
          }
        });
      }

      if (wrapper) {
        wrapper.style.position = '';
        wrapper.style.top = '';
        wrapper.style.right = '';
        wrapper.style.left = '';
        wrapper.style.marginTop = '';
        wrapper.style.height = '';
        wrapper.style.width = '';
        wrapper.style.flex = '';
        wrapper.style.pointerEvents = '';
        wrapper.style.boxSizing = '';
        wrapper.style.zIndex = '';
      }

      // Rimuovi host in modo sicuro
      if (host && host.parentElement) {
        try {
          host.parentElement.removeChild(host);
        } catch (e) {
          console.warn('TCX: Error removing host:', e);
          // Prova con remove() come fallback
          try { host.remove(); } catch (e2) { /* ignore */ }
        }
      }

      // Rimuovi root in modo sicuro
      if (root && root.parentElement) {
        try {
          root.parentElement.removeChild(root);
        } catch (e) {
          console.warn('TCX: Error removing root:', e);
          try { root.remove(); } catch (e2) { /* ignore */ }
        }
      }
    } catch (e) {
      console.error('TCX: Error in teardownHardDockFrame:', e);
    }

    // Cleanup finale sempre eseguito
    document.body.classList.remove('tcx-hard-dock');
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
    hardDockActive = false;
    restoreDockedIframes();
    restoreForcedDockElements();
    clearDockTargets();
  }

  function getPanelTopOffset() {
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
    let offset = 0;

    const headerSelectors = [
      '[data-tid="app-header"]',
      '[data-tid="app-header-bar"]',
      '[data-tid="app-banner"]',
      '[data-tid="notification-banner"]',
      '[data-tid="app-notification-bar"]',
      '[role="banner"]',
      'header',
      '.app-header',
      '.app-banner'
    ];

    headerSelectors.forEach((selector) => {
      const elements = document.querySelectorAll(selector);
      elements.forEach((el) => {
        if (!el || el.closest('#caption-extractor-wrapper')) return;
        const rect = el.getBoundingClientRect();
        if (rect.height <= 0) return;
        const style = window.getComputedStyle(el);
        const isTopAnchored = (style.position === 'fixed' || style.position === 'sticky')
          && rect.top <= 1;
        if (!isTopAnchored) return;
        if (rect.bottom > offset && rect.bottom < viewportHeight) {
          offset = rect.bottom;
        }
      });
    });

    if (!offset) {
      const containers = document.querySelectorAll(
        '.ts-app, .app-container, .ts-app-main, .flex-fill, .teams-app'
      );
      let minPositive = null;
      containers.forEach((el) => {
        if (!el || el.closest('#caption-extractor-wrapper')) return;
        const rect = el.getBoundingClientRect();
        if (rect.height <= 0) return;
        if (rect.top > 0 && rect.top < viewportHeight) {
          if (minPositive === null || rect.top < minPositive) {
            minPositive = rect.top;
          }
        }
      });
      if (minPositive !== null) {
        offset = minPositive;
      }
    }

    return Math.max(0, Math.round(offset));
  }
  
  /**
   * SISTEMA DI QUEUE REAL-TIME PER AGGIORNAMENTI UI
   */
  function queueRealtimeUIUpdate(updateType, data) {
    realtimeUpdateQueue.push({
      type: updateType,
      data: data,
      timestamp: Date.now()
    });
    
    // Limita dimensione queue
    if (realtimeUpdateQueue.length > REALTIME_CONFIG.MAX_QUEUE_SIZE) {
      realtimeUpdateQueue = realtimeUpdateQueue.slice(-REALTIME_CONFIG.MAX_QUEUE_SIZE);
      console.warn("Realtime queue overflow, trimmed to max size");
    }
    
    if (!isProcessingRealtimeUpdates) {
      processRealtimeUIUpdates();
    }
  }
  
  /**
   * PROCESSA AGGIORNAMENTI REAL-TIME UI
   */
  async function processRealtimeUIUpdates() {
    if (isProcessingRealtimeUpdates || realtimeUpdateQueue.length === 0) return;
    
    isProcessingRealtimeUpdates = true;
    
    try {
      const startTime = Date.now();
      const processedUpdates = [];
      
      // Processa al massimo 10 aggiornamenti per ciclo
      const batchSize = Math.min(10, realtimeUpdateQueue.length);
      
      for (let i = 0; i < batchSize; i++) {
        const update = realtimeUpdateQueue.shift();
        if (update) {
          await processRealtimeUpdate(update);
          processedUpdates.push(update.type);
        }
        
        // Break se stiamo impiegando troppo tempo
        if (Date.now() - startTime > 50) break;
      }
      
      if (processedUpdates.length > 0) {
        console.log(`Processed ${processedUpdates.length} real-time UI updates:`, processedUpdates);
      }
      
    } finally {
      isProcessingRealtimeUpdates = false;
      
      // Se ci sono ancora aggiornamenti, programmane il processing
      if (realtimeUpdateQueue.length > 0) {
        setTimeout(() => processRealtimeUIUpdates(), REALTIME_CONFIG.REALTIME_PROCESS_INTERVAL);
      }
    }
  }
  
  /**
   * PROCESSA SINGOLO AGGIORNAMENTO REAL-TIME
   */
  async function processRealtimeUpdate(update) {
    try {
      const panel = document.getElementById('teams-caption-extractor-panel');
      if (!panel) return;
      
      switch (update.type) {
        case 'CAPTION_UPDATE':
          await handleRealtimeCaptionUpdate(update.data, panel);
          break;
        case 'BUTTON_STATE_SYNC':
          await handleRealtimeButtonSync(update.data, panel);
          break;
        case 'SCROLL_UPDATE':
          await handleRealtimeScroll(update.data, panel);
          break;
        case 'COMPONENT_REFRESH':
          await handleRealtimeComponentRefresh(update.data, panel);
          break;
        case 'SCREENSHOT_INTEGRATION':
          await handleRealtimeScreenshotIntegration(update.data, panel);
          break;
      }
    } catch (error) {
      console.error(`Error processing realtime update ${update.type}:`, error);
    }
  }
  
  /**
   * GESTISCE AGGIORNAMENTO CAPTION REAL-TIME
   */
  async function handleRealtimeCaptionUpdate(data, panel) {
    const { captionId, newText, oldText } = data;
    
    // Trova elemento caption specifico
    const captionElement = panel.querySelector(`[data-caption-id="${captionId}"]`);
    if (captionElement) {
      const textElement = captionElement.querySelector('.transcript-text, div');
      if (textElement && textElement.textContent !== newText) {
        // Aggiorna testo con animazione smooth
        textElement.style.transition = 'opacity 0.15s ease';
        textElement.style.opacity = '0.7';
        
        setTimeout(() => {
          textElement.textContent = newText;
          textElement.style.opacity = '1';
        }, 75);
        
        console.log(`Real-time caption text updated: ${captionId}`);
      }
    }
  }
  
  /**
   * GESTISCE SYNC STATI PULSANTI REAL-TIME
   */
  async function handleRealtimeButtonSync(data, panel) {
    const { captionId, type, state } = data;
    
    // Trova tutti i pulsanti relativi a questa caption
    const buttons = panel.querySelectorAll(`button[data-icon-type="${type}"]`);
    
    buttons.forEach(button => {
      const relatedElement = button.closest('.transcript-entry, .transcript-paragraph');
      if (relatedElement) {
        const relatedCaptionId = relatedElement.getAttribute('data-caption-id') ||
          relatedElement.querySelector('[data-caption-id]')?.getAttribute('data-caption-id');
        
        if (relatedCaptionId === captionId) {
          // Aggiorna stato pulsante con feedback visivo
          if (TeamsCaption.PanelUI.updateButtonState) {
            TeamsCaption.PanelUI.updateButtonState(button, state, type);
          }
          
          // Piccola animazione per feedback
          button.style.transform = 'scale(1.1)';
          setTimeout(() => {
            button.style.transform = 'scale(1)';
          }, 150);
        }
      }
    });
  }
  
  /**
   * GESTISCE SCROLL AUTOMATICO REAL-TIME
   */
  async function handleRealtimeScroll(data, panel) {
    const { shouldScroll, position } = data;
    const container = panel.querySelector('#captions-container');
    
    if (container && shouldScroll) {
      if (position === 'bottom') {
        container.scrollTop = container.scrollHeight;
      } else if (typeof position === 'number') {
        container.scrollTop = position;
      }
    }
  }
  
  /**
   * GESTISCE REFRESH COMPONENTI REAL-TIME
   */
  async function handleRealtimeComponentRefresh(data, panel) {
    const { componentId, refreshType } = data;

    switch (refreshType) {
      case 'full':
        // CRITICAL FIX: Gestisce il refresh completo del pannello
        // Questo caso mancava e causava il blocco dei pulsanti dopo click ripetuti
        if (!isTransitioning) {
          integratePanelEnhanced();
        }
        break;
      case 'notes':
        if (TeamsCaption.PanelUI.updateNotesDisplay) {
          TeamsCaption.PanelUI.updateNotesDisplay();
        }
        break;
      case 'captions':
        if (TeamsCaption.PanelUI.updateCaptionDisplay) {
          TeamsCaption.PanelUI.updateCaptionDisplay();
        }
        break;
      case 'screenshots':
        if (TeamsCaption.PanelUI.updateScreenshotsDisplay) {
          TeamsCaption.PanelUI.updateScreenshotsDisplay();
        }
        break;
      case 'actions':
        await refreshActionsContainer(panel);
        break;
    }
  }
  
  /**
   * GESTISCE INTEGRAZIONE SCREENSHOT REAL-TIME
   */
  async function handleRealtimeScreenshotIntegration(data, panel) {
    const { screenshot, placement } = data;
    
    // Usa il modulo di integrazione timeline se disponibile
    if (TeamsCaption.ScreenshotTimelineIntegration) {
      const enrichedContext = TeamsCaption.ScreenshotTimelineIntegration.generateRichScreenshotContext(screenshot);
      
      // Trova posizione ottimale nel UI
      const optimalPosition = findOptimalUIPosition(enrichedContext.placement, panel);
      
      if (optimalPosition) {
        // Crea preview screenshot inline
        const screenshotPreview = await createInlineScreenshotPreview(screenshot, enrichedContext);
        
        // Inserisci con animazione
        screenshotPreview.style.opacity = '0';
        screenshotPreview.style.transform = 'translateY(20px)';
        
        optimalPosition.insertAdjacentElement('afterend', screenshotPreview);
        
        // Animazione di entrata
        requestAnimationFrame(() => {
          screenshotPreview.style.transition = 'all 0.3s ease';
          screenshotPreview.style.opacity = '1';
          screenshotPreview.style.transform = 'translateY(0)';
        });
        
        console.log("Screenshot integrated in real-time");
      }
    }
  }
  
  /**
   * TROVA POSIZIONE OTTIMALE NEL UI PER SCREENSHOT
   */
  function findOptimalUIPosition(placement, panel) {
    const container = panel.querySelector('#captions-container');
    if (!container) return null;
    
    const entries = container.querySelectorAll('.transcript-entry');
    
    switch (placement.placement) {
      case 'after-previous':
        if (placement.insertAfter) {
          const targetEntry = Array.from(entries).find(entry => 
            entry.querySelector(`[data-caption-id="${placement.insertAfter.id}"]`)
          );
          return targetEntry;
        }
        break;
      case 'before-next':
        if (placement.insertBefore) {
          const targetEntry = Array.from(entries).find(entry => 
            entry.querySelector(`[data-caption-id="${placement.insertBefore.id}"]`)
          );
          return targetEntry ? targetEntry.previousElementSibling : null;
        }
        break;
      case 'after-conversation':
        return entries[entries.length - 1];
      default:
        return entries[0];
    }
    
    return null;
  }
  
  /**
   * CREA PREVIEW SCREENSHOT INLINE
   */
  async function createInlineScreenshotPreview(screenshot, enrichedContext) {
    const previewContainer = document.createElement('div');
    previewContainer.className = 'screenshot-preview-inline';
    previewContainer.style.cssText = `
      margin: 15px 0;
      padding: 12px;
      background: linear-gradient(145deg, #f0f8ff, #e6f3ff);
      border: 2px solid #4a90e2;
      border-radius: 8px;
      text-align: center;
      box-shadow: 0 4px 12px rgba(74, 144, 226, 0.15);
      transition: all 0.3s ease;
    `;
    
    // Header con timestamp
    const header = document.createElement('div');
    header.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin-bottom: 10px;
      font-weight: 600;
      color: #2c5aa0;
      font-size: 12px;
    `;
    
    const icon = document.createElement('span');
    icon.textContent = 'Shot';
    icon.style.fontSize = '14px';
    
    const timestamp = document.createElement('span');
    timestamp.textContent = `Screenshot - ${enrichedContext.metadata.capturedAt}`;
    
    header.appendChild(icon);
    header.appendChild(timestamp);
    
    // Thumbnail
    try {
      const thumbnail = await TeamsCaption.ScreenshotTimelineIntegration.generateScreenshotThumbnail(screenshot, 120, 80);
      
      const thumbnailImg = document.createElement('img');
      thumbnailImg.src = thumbnail.dataUrl;
      thumbnailImg.style.cssText = `
        max-width: 120px;
        max-height: 80px;
        border-radius: 4px;
        cursor: pointer;
        transition: transform 0.2s ease;
        border: 1px solid #ccc;
      `;
      
      thumbnailImg.addEventListener('mouseover', () => {
        thumbnailImg.style.transform = 'scale(1.05)';
      });
      
      thumbnailImg.addEventListener('mouseout', () => {
        thumbnailImg.style.transform = 'scale(1)';
      });
      
      thumbnailImg.addEventListener('click', () => {
        window.open(screenshot.dataUrl, '_blank');
      });
      
      previewContainer.appendChild(header);
      previewContainer.appendChild(thumbnailImg);
      
      // Context preview se disponibile
      if (enrichedContext.conversationContext && enrichedContext.conversationContext.trim()) {
        const contextPreview = document.createElement('div');
        contextPreview.style.cssText = `
          margin-top: 8px;
          font-size: 10px;
          color: #666;
          font-style: italic;
          max-height: 30px;
          overflow: hidden;
          text-overflow: ellipsis;
        `;
        contextPreview.textContent = enrichedContext.conversationContext.substring(0, 80) + '...';
        previewContainer.appendChild(contextPreview);
      }
      
    } catch (error) {
      console.error('Error creating thumbnail:', error);
      
      // Fallback senza thumbnail
      const fallbackText = document.createElement('div');
      fallbackText.textContent = 'Screenshot captured (click to view)';
      fallbackText.style.cssText = `
        color: #2c5aa0;
        cursor: pointer;
        padding: 10px;
      `;
      
      fallbackText.addEventListener('click', () => {
        window.open(screenshot.dataUrl, '_blank');
      });
      
      previewContainer.appendChild(header);
      previewContainer.appendChild(fallbackText);
    }
    
    return previewContainer;
  }
  
  /**
   * Integra il pannello con TRANSIZIONI ULTRA-VELOCI E REAL-TIME
   */
  function integratePanelEnhanced() {
    console.log("Enhanced panel integration START");
    ensurePanelFallbacks();

    if (!TeamsCaption.PanelUI || !TeamsCaption.PanelUI.componentsReady) {
      panelInitRetries += 1;
      if (panelInitRetries <= 6) {
        setTimeout(integratePanelEnhanced, 300);
        console.warn('Panel UI components not ready, retrying', panelInitRetries);
        return;
      }
    }
    panelInitRetries = 0;
    
    if (isTransitioning) {
      console.log("Transition already in progress, scheduling retry");
      // CRITICAL FIX: Invece di mettere in coda (che poteva non processarsi),
      // schedula un retry diretto dopo che la transizione è completata
      setTimeout(() => {
        if (!isTransitioning) {
          integratePanelEnhanced();
        }
      }, REALTIME_CONFIG.TRANSITION_SPEED_MS + 50);
      return;
    }
    
    isTransitioning = true;
    const startTime = Date.now();
    
    try {
      console.log("Panel state:", {
        isActive: TeamsCaption.isActive, 
        isMinimized: TeamsCaption.state.isMinimized,
        isExpanded: TeamsCaption.state.isExpanded,
        existingPanel: !!document.getElementById('teams-caption-extractor-panel')
      });
      
      // STEP 1: Determina larghezza IMMEDIATAMENTE
      const isMinimized = TeamsCaption.state.isMinimized;
      const panelMode = TeamsCaption.state.panelMode || 'dock';
      const minWidth = TeamsCaption.state.minimizedWidth || 48;
      const dockMode = !!TeamsCaption.state.dockMode;
      const dockRatio = typeof TeamsCaption.state.dockRatio === 'number' ? TeamsCaption.state.dockRatio : 0.3;
      let panelWidth;
      if (isMinimized) {
        panelWidth = minWidth;
      } else if (panelMode === 'fullscreen') {
        panelWidth = window.innerWidth;
      } else if (dockMode) {
        const ratioWidth = Math.round(window.innerWidth * dockRatio);
        const maxWidth = Math.max(minWidth + 60, Math.min(window.innerWidth - 220, 640));
        panelWidth = Math.max(minWidth, Math.min(maxWidth, ratioWidth));
      } else if (TeamsCaption.state.isExpanded) {
        panelWidth = TeamsCaption.state.expandedWidth || 380;
      } else {
        panelWidth = TeamsCaption.state.panelWidth || 280;
      }
      panelWidth = Math.max(panelWidth, minWidth);
      
      console.log("Panel width determined:", panelWidth);
      
      // STEP 2: Modifica layout ULTRA-VELOCE
      modifyTeamsLayoutEnhanced(panelWidth, isMinimized, panelMode, dockMode);
      
      // STEP 3: Aggiorna pannello esistente o crea nuovo
      const existingPanel = document.getElementById('teams-caption-extractor-panel');
      
      if (existingPanel) {
        // AGGIORNAMENTO ULTRA-VELOCE DEL PANNELLO ESISTENTE
        updateExistingPanelEnhanced(existingPanel, panelWidth);
      } else {
        // CREAZIONE VELOCE NUOVO PANNELLO
        panelElement = createPanelEnhanced(panelWidth);
      }
      
      // STEP 4: Aggiorna contenuto SENZA BLOCCARE UI
      if (!TeamsCaption.state.isMinimized) {
        // Aggiorna contenuto in modo asincrono con priorit
        requestAnimationFrame(() => {
          updatePanelContentEnhanced();
        });
      }
      
      lastPanelUpdate = Date.now();
      console.log(`Enhanced panel integration COMPLETE in ${Date.now() - startTime}ms`);
      
    } catch (error) {
      console.error("Error in enhanced panel integration:", error);
    } finally {
      // Rilascia lock dopo breve delay
      setTimeout(() => {
        isTransitioning = false;
      }, REALTIME_CONFIG.TRANSITION_SPEED_MS);
    }
  }
  
  /**
   * AGGIORNA PANNELLO ESISTENTE ULTRA-VELOCE CON CACHE
   */
  function updateExistingPanelEnhanced(panel, newWidth) {
    console.log("Updating existing panel enhanced");
    
    // Aggiorna larghezza con transizione ultra-veloce
    panel.style.transition = `width ${REALTIME_CONFIG.TRANSITION_SPEED_MS}ms cubic-bezier(0.25, 0.46, 0.45, 0.94)`;
    panel.style.width = `${newWidth}px`;
    panel.style.height = TeamsCaption.state.isMinimized ? `${newWidth}px` : '100%';
    panel.style.top = TeamsCaption.state.isMinimized ? '12px' : '0';
    attachResizeHandle(panel);
    
    // Aggiorna visibilit contenuto IMMEDIATAMENTE con cache
    const wasMinimized = panel.classList.contains('minimized');
    const shouldBeMinimized = TeamsCaption.state.isMinimized;
    
    if (wasMinimized !== shouldBeMinimized) {
      if (shouldBeMinimized) {
        // MINIMIZZA: nascondi contenuto immediatamente
        hideContentElementsEnhanced(panel);
        panel.classList.add('minimized');
      } else {
        // ESPANDI: mostra contenuto immediatamente con cache
        showContentElementsEnhanced(panel);
        panel.classList.remove('minimized');
      }
    }
    
    // Aggiorna header per stato corrente usando cache
    updateHeaderEnhanced(panel);
    if (TeamsCaption.PanelUI?.updateCaptionsSizing) {
      TeamsCaption.PanelUI.updateCaptionsSizing();
    }
    
    console.log("Existing panel updated enhanced");
  }
  
  /**
   * NASCONDI ELEMENTI CONTENUTO VELOCEMENTE CON CACHE
   */
  function hideContentElementsEnhanced(panel) {
    const elementsToHide = [
      '#info-container',
      '#actions-container',
      '#captions-container'
      // NOTA: #personal-notes-container NON è qui - è gestito solo dentro #tcx-notes-slot
    ];

    const defaultDisplayMap = {
      '#info-container': 'grid',
      '#actions-container': 'flex',
      '#captions-container': 'block'
    };

    elementsToHide.forEach(selector => {
      const element = panel.querySelector(selector);
      if (element) {
        const inlineDisplay = element.style.display;
        let displayValue = inlineDisplay && inlineDisplay !== 'none' ? inlineDisplay : '';
        if (!displayValue) {
          const computedDisplay = window.getComputedStyle(element).display;
          if (computedDisplay && computedDisplay !== 'none') {
            displayValue = computedDisplay;
          }
        }
        if (!displayValue || displayValue === 'none') {
          displayValue = defaultDisplayMap[selector] || 'block';
        }

        // Cache stato prima di nascondere
        componentCache.set(selector, {
          display: displayValue,
          element: element
        });
        element.style.display = 'none';
      }
    });
  }
  
  /**
   * MOSTRA ELEMENTI CONTENUTO VELOCEMENTE CON CACHE
   */
  function showContentElementsEnhanced(panel) {
    const elementsToShow = [
      { selector: '#info-container', display: 'grid' },
      { selector: '#actions-container', display: 'flex' },
      { selector: '#captions-container', display: 'block' }
      // NOTA: #personal-notes-container NON è qui - è gestito solo dentro #tcx-notes-slot
    ];
    
    elementsToShow.forEach(({selector, display}) => {
      let element = panel.querySelector(selector);
      
      // Verifica cache prima
      const cached = componentCache.get(selector);
      if (cached && cached.element && document.body.contains(cached.element)) {
        element = cached.element;
      } else if (!element) {
        // Crea elemento se manca
        element = createMissingElementEnhanced(selector, panel);
      }
      
      if (element) {
        const cachedDisplay = cached && cached.display && cached.display !== 'none' ? cached.display : '';
        element.style.display = cachedDisplay || display;
      }
    });
  }
  
  /**
   * CREA ELEMENTO MANCANTE CON CACHE
   */
  function createMissingElementEnhanced(selector, panel) {
    console.log("Creating missing element enhanced:", selector);
    
    // Verifica cache prima
    const cacheKey = `create_${selector}`;
    if (uiCache.has(cacheKey)) {
      const cachedElement = uiCache.get(cacheKey);
      if (document.body.contains(cachedElement)) {
        
        // FIX: Ensure element is in the correct slot if it's a slotted element
        if (selector === '#personal-notes-container') {
          const slot = panel.querySelector('#tcx-notes-slot');
          if (slot && cachedElement.parentElement !== slot) {
            slot.appendChild(cachedElement);
          } else if (!slot) {
            // Se lo slot non esiste, non usare cache
            safeRemove(cachedElement, 'cachedElement');
            uiCache.delete(cacheKey);
            return null;
          }
        }

        if (selector === '#captions-container') {
          const slot = panel.querySelector('#tcx-captions-slot');
          if (slot && cachedElement.parentElement !== slot) {
            slot.appendChild(cachedElement);
          }
        }

        return cachedElement;
      } else {
        uiCache.delete(cacheKey);
      }
    }
    
    let element = null;
    
    switch (selector) {
      case '#info-container':
        element = TeamsCaption.PanelUI.createInfoContainer();
        element.id = 'info-container';
        break;
      case '#actions-container':
        element = TeamsCaption.PanelUI.createActionsContainer();
        element.id = 'actions-container';
        break;
      case '#captions-container':
        element = document.createElement('div');
        element.id = 'captions-container';
        element.style.cssText = `
          flex: 0 1 auto;
          overflow-y: auto;
          min-height: 0;
          padding: 8px 4px 12px;
          background-color: var(--tcx-card);
          border: 1px solid var(--tcx-border);
          border-radius: 8px;
          box-shadow: inset 0 -12px 12px -12px rgba(0,0,0,0.08);
        `;
        break;
      case '#personal-notes-container':
        // Crea SOLO se lo slot esiste (dentro tab Notes)
        const notesSlotCheck = panel.querySelector('#tcx-notes-slot');
        if (notesSlotCheck && TeamsCaption.PanelUI?.createNotesContainer) {
          element = TeamsCaption.PanelUI.createNotesContainer();
          element.id = 'personal-notes-container';
        }
        break;
    }

    if (element) {
      // Cache elemento creato
      uiCache.set(cacheKey, element);

      if (selector === '#captions-container') {
        const slot = panel.querySelector('#tcx-captions-slot');
        if (slot) {
          slot.appendChild(element);
          if (TeamsCaption.PanelUI?.updateCaptionsSizing) {
            TeamsCaption.PanelUI.updateCaptionsSizing();
          }
          return element;
        }
      }

      // Note container - SOLO dentro #tcx-notes-slot (nel tab Notes)
      if (selector === '#personal-notes-container') {
        const slot = panel.querySelector('#tcx-notes-slot');
        if (slot) {
          const existing = slot.querySelector('#personal-notes-container');
          if (existing) safeRemove(existing, 'existing notes container');
          
          slot.appendChild(element);
          return element;
        } else {
          // Do not append to panel as fallback to avoid layout issues
          return null;
        }
      }

      if (selector === '#actions-container') {
        const info = panel.querySelector('#info-container');
        if (info && info.parentNode === panel) {
          panel.insertBefore(element, info.nextSibling);
          return element;
        }
      }
      
      // Trova posizione corretta nel pannello
      const header = panel.querySelector('.transcript-header-row') || panel.firstChild;
      if (header && header.nextSibling) {
        panel.insertBefore(element, header.nextSibling);
      } else {
        panel.appendChild(element);
      }
    }
    
    return element;
  }
  
  /**
   * AGGIORNA HEADER VELOCEMENTE CON CACHE
   */
  function updateHeaderEnhanced(panel) {
    const cacheKey = `header_${TeamsCaption.state.isMinimized}_${TeamsCaption.state.isExpanded}`;
    let header = panel.querySelector('.tcx-header');
    if (!header) {
      header = safeCreateHeader();
      header.dataset.tcxHeaderKey = cacheKey;
      panel.insertBefore(header, panel.firstChild);
      return;
    }

    const currentKey = header.dataset.tcxHeaderKey || '';
    const shouldRebuild = currentKey !== cacheKey
      || Date.now() - lastPanelUpdate > REALTIME_CONFIG.CACHE_VALIDITY_MS;

    if (shouldRebuild) {
      const newHeader = safeCreateHeader();
      newHeader.dataset.tcxHeaderKey = cacheKey;
      uiCache.set(cacheKey, newHeader);
      panel.replaceChild(newHeader, header);
    }
  }
  
  /**
   * AGGIORNA CONTENUTO PANNELLO ENHANCED
   */
  function updatePanelContentEnhanced() {
    console.log("Updating panel content enhanced");
    
    // FIX: Rimuovi eventuali note container orfani (diretti figli del pannello)
    const panel = document.getElementById('teams-caption-extractor-panel');
    if (panel) {
      const orphanNotes = Array.from(panel.children).filter(c => c.id === 'personal-notes-container');
      orphanNotes.forEach(el => safeRemove(el, 'orphan notes'));
    }
    
    // Priorit agli aggiornamenti real-time
    queueRealtimeUIUpdate('COMPONENT_REFRESH', { componentId: 'captions', refreshType: 'captions' });
    queueRealtimeUIUpdate('COMPONENT_REFRESH', { componentId: 'notes', refreshType: 'notes' });
    queueRealtimeUIUpdate('COMPONENT_REFRESH', { componentId: 'screenshots', refreshType: 'screenshots' });
  }
  
  /**
   * Modifica il layout di Teams CON CACHE E VELOCIT
   */
  function modifyTeamsLayoutEnhanced(panelWidth, isMinimized, panelMode, dockMode = false) {
    console.log("Modifying Teams layout enhanced with width:", panelWidth);
    // Rimuovi eventuali stili precedenti
    const existingStyle = document.getElementById('teams-caption-extractor-style');
    if (existingStyle) {
      safeRemove(existingStyle, 'existing style');
    }

    document.body.classList.remove('teams-frame');
    document.body.style.marginRight = '';
    document.body.style.width = '';
    document.documentElement.style.marginRight = '';
    document.documentElement.style.width = '';
    
    const shouldPush = panelMode === 'dock' && !isMinimized;
    const pushWidth = shouldPush ? panelWidth : 0;
    const topOffset = getPanelTopOffset();
    
    // Crea un elemento di stile ULTRA-OTTIMIZZATO
    const style = document.createElement('style');
    style.id = 'teams-caption-extractor-style';
    style.textContent = `
      /* Il sistema hard dock (flexbox) gestisce il layout principale */
      /* Queste regole sono solo per transizioni e override specifici */
      body.teams-frame.tcx-resize-active {
        transition: none !important;
      }

      /* Fix per i contenitori principali - quando hard dock è attivo, i contenitori
         sono già dentro tcx-dock-host che ha flex: 1, quindi non serve modificare width */
      .tcx-docked-target {
        box-sizing: border-box !important;
      }

      /* Questi stili NON devono applicare width/right quando hard dock è attivo
         perché il flexbox già gestisce lo spazio */
      body.teams-frame:not(.tcx-hard-dock) .ts-app,
      body.teams-frame:not(.tcx-hard-dock) .app-container,
      body.teams-frame:not(.tcx-hard-dock) .ts-app-main,
      body.teams-frame:not(.tcx-hard-dock) .flex-fill,
      body.teams-frame:not(.tcx-hard-dock) .teams-app {
        right: ${pushWidth}px !important;
      }
      body.teams-frame:not(.tcx-hard-dock) [data-tid="app-layout"],
      body.teams-frame:not(.tcx-hard-dock) [data-tid="app-content"],
      body.teams-frame:not(.tcx-hard-dock) [data-tid="app-content-area"],
      body.teams-frame:not(.tcx-hard-dock) [data-tid="app-body"],
      body.teams-frame:not(.tcx-hard-dock) [data-tid="app-shell"],
      body.teams-frame:not(.tcx-hard-dock) #app,
      body.teams-frame:not(.tcx-hard-dock) #app-root,
      body.teams-frame:not(.tcx-hard-dock) #root,
      body.teams-frame:not(.tcx-hard-dock) main[role="main"] {
        width: calc(100% - ${pushWidth}px) !important;
        max-width: calc(100% - ${pushWidth}px) !important;
        right: ${pushWidth}px !important;
        box-sizing: border-box !important;
      }
      /* Wrapper quando hard dock è attivo - il flexbox gestisce tutto */
      body.tcx-hard-dock #caption-extractor-wrapper {
        position: relative !important;
        top: 0 !important;
        right: 0 !important;
        left: auto !important;
        pointer-events: auto !important;
        /* NON impostare width/height qui - lo fa ensureHardDockFrame con flex */
      }

      /* Wrapper del pannello - SOLO quando hard dock NON è attivo */
      body:not(.tcx-hard-dock) #caption-extractor-wrapper {
        position: fixed;
        top: ${topOffset}px;
        right: 0;
        width: ${panelWidth}px;
        height: calc(100vh - ${topOffset}px);
        z-index: 10000 !important;
        pointer-events: none;
        transition: width ${REALTIME_CONFIG.TRANSITION_SPEED_MS}ms cubic-bezier(0.25, 0.46, 0.45, 0.94) !important;
      }

      /* Proprietà comuni per il wrapper */
      #caption-extractor-wrapper {
        z-index: 10000 !important;
        transition: width ${REALTIME_CONFIG.TRANSITION_SPEED_MS}ms cubic-bezier(0.25, 0.46, 0.45, 0.94) !important;
      }
      
      /* Pannello principale */
      #teams-caption-extractor-panel {
        pointer-events: auto !important;
        visibility: visible !important;
        opacity: 1 !important;
        display: flex !important;
        transition: width ${REALTIME_CONFIG.TRANSITION_SPEED_MS}ms cubic-bezier(0.25, 0.46, 0.45, 0.94) !important;
      }
      
      /* Ottimizzazioni per transizioni veloci */
      #teams-caption-extractor-panel * {
        transition-duration: ${REALTIME_CONFIG.TRANSITION_SPEED_MS}ms !important;
      }
      
      /* Disabilita transizioni su contenuto durante resize */
      #teams-caption-extractor-panel.minimized #info-container,
      #teams-caption-extractor-panel.minimized #actions-container,
      #teams-caption-extractor-panel.minimized #captions-container,
      #teams-caption-extractor-panel.minimized #personal-notes-container {
        display: none !important;
      }
      
      /* Miglioramenti performance */
      #teams-caption-extractor-panel {
        will-change: width;
        transform: translateZ(0);
      }
    `;
    
    document.head.appendChild(style);

    // Crea o aggiorna il wrapper VELOCEMENTE
    let wrapper = document.getElementById('caption-extractor-wrapper');
    if (!wrapper) {
      wrapper = document.createElement('div');
      wrapper.id = 'caption-extractor-wrapper';
      document.body.appendChild(wrapper);
      console.log("Created caption extractor wrapper enhanced");
    } else {
      // Aggiorna larghezza con transizione ultra-veloce
      wrapper.style.transition = `width ${REALTIME_CONFIG.TRANSITION_SPEED_MS}ms cubic-bezier(0.25, 0.46, 0.45, 0.94)`;
      wrapper.style.width = `${panelWidth}px`;
    }

    if (pushWidth > 0) {
      // Usa SOLO il sistema hard dock (flexbox) - NON applicare margin/width sul body
      // altrimenti lo spazio viene "riservato" due volte creando un gap
      ensureHardDockFrame(pushWidth, topOffset);
      document.body.classList.add('teams-frame');
      // Rimuovi eventuali margin/width residui che causano il doppio spazio
      document.body.style.marginRight = '';
      document.body.style.width = '';
      document.documentElement.style.marginRight = '';
      document.documentElement.style.width = '';
    } else {
      teardownHardDockFrame();
      document.body.classList.remove('teams-frame');
      document.body.style.marginRight = '';
      document.body.style.width = '';
      document.documentElement.style.marginRight = '';
      document.documentElement.style.width = '';
    }

    applyDockTarget(pushWidth);
    
    return wrapper;
  }
  
  /**
   * Crea il pannello dell'estensione ENHANCED
   */
  function createPanelEnhanced(width) {
    const wrapper = document.getElementById('caption-extractor-wrapper');
    if (!wrapper) {
      console.error("Wrapper not found, cannot create panel");
      return null;
    }
    
    console.log("Creating panel enhanced with width:", width);
    
    // Crea il pannello principale
    const panel = document.createElement('div');
    panel.id = 'teams-caption-extractor-panel';
    panel.className = 'tcx-panel';
    panel.style.cssText = `
      width: ${width}px;
      height: ${TeamsCaption.state.isMinimized ? `${width}px` : '100%'};
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: width ${REALTIME_CONFIG.TRANSITION_SPEED_MS}ms cubic-bezier(0.25, 0.46, 0.45, 0.94);
      pointer-events: auto;
      z-index: 10000;
      position: absolute;
      right: 0;
      top: ${TeamsCaption.state.isMinimized ? '12px' : '0'};
      visibility: visible;
      opacity: 1;
      will-change: width;
      transform: translateZ(0);
    `;
    attachResizeHandle(panel);
    
    // Header con titolo e controlli
    const header = safeCreateHeader();
    header.dataset.tcxHeaderKey = `header_${TeamsCaption.state.isMinimized}_${TeamsCaption.state.isExpanded}`;
    panel.appendChild(header);
    
    // Solo se non  minimizzato, aggiungi il resto del contenuto
    if (!TeamsCaption.state.isMinimized) {
      // Info container (titolo, customer, project)
      if (TeamsCaption.PanelUI?.createInfoContainer) {
        const infoContainer = TeamsCaption.PanelUI.createInfoContainer();
        infoContainer.id = 'info-container';
        panel.appendChild(infoContainer);
      }

      // Container azioni (pulsanti)
      const actionsContainer = TeamsCaption.PanelUI.createActionsContainer();
      actionsContainer.id = 'actions-container';
      panel.appendChild(actionsContainer);
      
      // Separatore sopra le caption
      const captionsSeparator = document.createElement('div');
      captionsSeparator.className = 'tcx-captions-separator';
      captionsSeparator.style.cssText = `
        margin: 8px 0 6px;
        padding-top: 0;
        display: flex;
        align-items: center;
        gap: 8px;
        color: var(--tcx-muted);
        font-size: 10px;
        font-weight: 600;
      `;

      const separatorText = document.createElement('span');
      separatorText.textContent = 'TRANSCRIPT';
      captionsSeparator.appendChild(separatorText);

      const separatorLine = document.createElement('div');
      separatorLine.style.cssText = 'flex: 1; border-top: 1px dashed rgba(148, 163, 184, 0.3);';
      captionsSeparator.appendChild(separatorLine);

      // Container per le didascalie
      const captionsContainer = document.createElement('div');
      captionsContainer.id = 'captions-container';
      captionsContainer.style.cssText = `
        flex: 0 1 auto;
        overflow-y: auto;
        min-height: 0;
        padding: 8px 4px 12px;
        background-color: var(--tcx-card);
        border: 1px solid var(--tcx-border);
        border-radius: 8px;
        box-shadow: inset 0 -12px 12px -12px rgba(0,0,0,0.08);
      `;

      const captionsSlot = panel.querySelector('#tcx-captions-slot');
      if (captionsSlot) {
        captionsSlot.appendChild(captionsSeparator);
        captionsSlot.appendChild(captionsContainer);
      } else {
        panel.appendChild(captionsSeparator);
        panel.appendChild(captionsContainer);
      }
      if (TeamsCaption.PanelUI?.updateCaptionsSizing) {
        TeamsCaption.PanelUI.updateCaptionsSizing();
      }
      
      // Container note - SOLO nel tab Notes (dentro #tcx-notes-slot)
      if (TeamsCaption.state.isExpanded || (!TeamsCaption.state.isMinimized && !TeamsCaption.state.isExpanded)) {
        const notesSlot = panel.querySelector('#tcx-notes-slot');
        // IMPORTANTE: Aggiungi le note SOLO se esiste lo slot dedicato nel tab Notes
        if (notesSlot && TeamsCaption.PanelUI?.createNotesContainer) {
          const existing = notesSlot.querySelector('#personal-notes-container');
          if (!existing) {
            const notesContainer = TeamsCaption.PanelUI.createNotesContainer();
            notesContainer.id = 'personal-notes-container';
            notesSlot.appendChild(notesContainer);
          }
          queueRealtimeUIUpdate('COMPONENT_REFRESH', { componentId: 'notes', refreshType: 'notes' });
        }
      }
    } else {
      // Quando minimizzato, aggiungi classe
      panel.classList.add('minimized');
    }
    
    // Aggiungi il pannello al wrapper con fade in ultra-veloce
    panel.style.opacity = '0';
    wrapper.appendChild(panel);
    
    if (TeamsCaption.PanelUI && TeamsCaption.PanelUI.applyTheme) {
      const theme = TeamsCaption.PanelUI.getTheme ? TeamsCaption.PanelUI.getTheme() : 'light';
      TeamsCaption.PanelUI.applyTheme(theme);
    }
    
    // Fade in ultra-veloce
    requestAnimationFrame(() => {
      panel.style.transition = `opacity ${REALTIME_CONFIG.TRANSITION_SPEED_MS}ms ease, width ${REALTIME_CONFIG.TRANSITION_SPEED_MS}ms cubic-bezier(0.25, 0.46, 0.45, 0.94)`;
      panel.style.opacity = '1';
    });
    
    console.log("Panel created enhanced and added to wrapper");
    
    return panel;
  }

  function attachResizeHandle(panel) {
    if (!panel) return;
    const wrapper = document.getElementById('caption-extractor-wrapper');
    let handle = null;
    if (wrapper) {
      handle = wrapper.querySelector('.tcx-resize-handle') || panel.querySelector('.tcx-resize-handle');
    } else {
      handle = panel.querySelector('.tcx-resize-handle');
    }
    if (!handle) {
      handle = document.createElement('div');
      handle.className = 'tcx-resize-handle';
    }
    if (wrapper) {
      if (handle.parentElement !== wrapper) {
        wrapper.appendChild(handle);
      }
    } else if (handle.parentElement !== panel) {
      panel.appendChild(handle);
    }
    handle.style.pointerEvents = 'auto';
    handle.style.zIndex = '10002';
    handle.style.display = TeamsCaption.state.isMinimized || TeamsCaption.state.panelMode === 'fullscreen' ? 'none' : 'block';
    if (handle.dataset.bound === 'true') return;
    handle.dataset.bound = 'true';

    const startDrag = (event) => {
      if (TeamsCaption.state.isMinimized || TeamsCaption.state.panelMode === 'fullscreen') return;
      event.preventDefault();
      event.stopPropagation();
      const isTouch = event.type === 'touchstart';
      const startX = isTouch ? event.touches[0].clientX : event.clientX;
      const startWidth = panel.getBoundingClientRect().width;
      const minWidth = Math.max(220, TeamsCaption.state.minimizedWidth || 48);
      const maxWidth = Math.max(minWidth + 60, Math.min(window.innerWidth - 220, 560));
      const wasExpanded = !!TeamsCaption.state.isExpanded;
      const dockModeWasOn = !!TeamsCaption.state.dockMode;

      document.body.style.cursor = 'ew-resize';
      document.documentElement.style.cursor = 'ew-resize';

      const wrapper = document.getElementById('caption-extractor-wrapper');
      panel.classList.add('tcx-resize-active');
      if (wrapper) {
        wrapper.classList.add('tcx-resize-active');
      }
      document.body.classList.add('tcx-resize-active');

      let pendingWidth = null;
      let rafId = null;

      const applyWidth = (width) => {
        panel.style.width = `${width}px`;
        panel.style.height = TeamsCaption.state.isMinimized ? `${width}px` : '100%';
        if (wrapper) {
          wrapper.style.width = `${width}px`;
          // CRITICAL: Quando hard dock è attivo, aggiorna anche flex-basis
          if (hardDockActive) {
            wrapper.style.flex = `0 0 ${width}px`;
          }
        }
      };

      const scheduleApply = () => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = null;
          if (pendingWidth !== null) {
            applyWidth(pendingWidth);
            pendingWidth = null;
          }
        });
      };

      const onMove = (moveEvent) => {
        const clientX = moveEvent.type.startsWith('touch')
          ? moveEvent.touches[0].clientX
          : moveEvent.clientX;
        const delta = startX - clientX;
        pendingWidth = Math.max(minWidth, Math.min(maxWidth, startWidth + delta));
        scheduleApply();
      };

      const onEnd = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onEnd);
        document.removeEventListener('touchmove', onMove);
        document.removeEventListener('touchend', onEnd);
        document.body.style.cursor = '';
        document.documentElement.style.cursor = '';
        document.body.style.marginRight = '';
        document.body.style.width = '';
        document.documentElement.style.marginRight = '';
        document.documentElement.style.width = '';
        document.body.classList.remove('tcx-resize-active');
        panel.classList.remove('tcx-resize-active');
        if (wrapper) {
          wrapper.classList.remove('tcx-resize-active');
        }
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }

      const finalWidth = parseInt(panel.style.width, 10) || startWidth;
      if (dockModeWasOn) {
        TeamsCaption.state.dockMode = false;
      }
      if (wasExpanded) {
        TeamsCaption.state.expandedWidth = finalWidth;
      } else {
        TeamsCaption.state.panelWidth = finalWidth;
      }
      TeamsCaption.EventBus.publish('STATE_CHANGED', TeamsCaption.state);
      if (TeamsCaption.PanelUI?.updateCaptionsSizing) {
        TeamsCaption.PanelUI.updateCaptionsSizing();
      }
    };

      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onEnd);
      document.addEventListener('touchmove', onMove, { passive: false });
      document.addEventListener('touchend', onEnd);
    };

    handle.addEventListener('mousedown', startDrag);
    handle.addEventListener('touchstart', startDrag, { passive: false });
  }
  
  /**
   * Rimuove pannelli esistenti VELOCEMENTE
   */
  function removeExistingPanelEnhanced() {
    // FIX: Wrap all removal operations in try-catch to prevent errors during Teams teardown
    const safeRemoveElement = (element, name) => {
      try {
        if (element && element.parentNode && document.contains(element)) {
          element.parentNode.removeChild(element);
          console.log(`Removed existing ${name}`);
        }
      } catch (e) {
        console.warn(`[TCX] Error removing ${name}:`, e.message);
        try { element?.remove?.(); } catch (e2) { /* ignore */ }
      }
    };

    const existingPanel = document.getElementById('teams-caption-extractor-panel');
    if (existingPanel && existingPanel.parentNode) {
      // Transizione fade out ultra-veloce
      try {
        existingPanel.style.transition = `opacity ${REALTIME_CONFIG.TRANSITION_SPEED_MS}ms ease-out`;
        existingPanel.style.opacity = '0';
      } catch (e) {
        // Ignore style errors during teardown
      }

      setTimeout(() => {
        safeRemoveElement(existingPanel, 'panel enhanced');
      }, REALTIME_CONFIG.TRANSITION_SPEED_MS);
    }

    const existingWrapper = document.getElementById('caption-extractor-wrapper');
    safeRemoveElement(existingWrapper, 'wrapper');

    // Rimuovi anche gli stili
    const existingStyle = document.getElementById('teams-caption-extractor-style');
    safeRemoveElement(existingStyle, 'styles');

    document.body.classList.remove('teams-frame');
    document.body.style.marginRight = '';
    document.body.style.width = '';
    document.documentElement.style.marginRight = '';
    document.documentElement.style.width = '';

    teardownHardDockFrame();
    
    // Pulisci cache
    uiCache.clear();
    componentCache.clear();
  }
  
  // Intercetta tutti gli eventi di focus sui campi di input
  document.addEventListener('focusin', function(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
      const panel = e.target.closest('#teams-caption-extractor-panel');
      if (panel) {
        window.TeamsCaption.isEditingText = true;
      }
    }
  }, true);

  document.addEventListener('focusout', function(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
      const panel = e.target.closest('#teams-caption-extractor-panel');
      if (panel) {
        setTimeout(() => {
          // Controlla se il focus  ancora su un input del pannello
          const activeElement = document.activeElement;
          const activeInPanel = activeElement && activeElement.closest('#teams-caption-extractor-panel');
          const isInputOrTextarea = activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA');
          
          if (!activeInPanel || !isInputOrTextarea) {
            window.TeamsCaption.isEditingText = false;
          }
        }, 50); // Ridotto delay per reattivit enhanced
      }
    }
  }, true);
  
  // Avvia processing real-time updates periodicamente
  setInterval(() => {
    if (realtimeUpdateQueue.length > 0 && !isProcessingRealtimeUpdates) {
      processRealtimeUIUpdates();
    }
  }, REALTIME_CONFIG.REALTIME_PROCESS_INTERVAL);
  
  // Esponi funzioni pubbliche
  TeamsCaption.PanelUI.integratePanel = integratePanelEnhanced;
  TeamsCaption.PanelUI.removeExistingPanel = removeExistingPanelEnhanced;
  TeamsCaption.PanelUI.queueRealtimeUIUpdate = queueRealtimeUIUpdate;
  
  // Event listeners OTTIMIZZATI CON DEBOUNCING
  let lastStateChange = 0;
  let lastPanelStateSnapshot = {
    isMinimized: TeamsCaption.state?.isMinimized,
    isExpanded: TeamsCaption.state?.isExpanded,
    panelMode: TeamsCaption.state?.panelMode,
    dockMode: TeamsCaption.state?.dockMode,
    dockRatio: TeamsCaption.state?.dockRatio,
    panelWidth: TeamsCaption.state?.panelWidth,
    expandedWidth: TeamsCaption.state?.expandedWidth
  };
  
  TeamsCaption.EventBus.subscribe('STATE_CHANGED', () => {
    const now = Date.now();
    const state = TeamsCaption.state || {};
    const sizeCritical = state.isMinimized !== lastPanelStateSnapshot.isMinimized
      || state.isExpanded !== lastPanelStateSnapshot.isExpanded
      || state.panelMode !== lastPanelStateSnapshot.panelMode
      || state.dockMode !== lastPanelStateSnapshot.dockMode
      || state.dockRatio !== lastPanelStateSnapshot.dockRatio
      || state.panelWidth !== lastPanelStateSnapshot.panelWidth
      || state.expandedWidth !== lastPanelStateSnapshot.expandedWidth;
    lastPanelStateSnapshot = {
      isMinimized: state.isMinimized,
      isExpanded: state.isExpanded,
      panelMode: state.panelMode,
      dockMode: state.dockMode,
      dockRatio: state.dockRatio,
      panelWidth: state.panelWidth,
      expandedWidth: state.expandedWidth
    };
    if (sizeCritical || now - lastStateChange > REALTIME_CONFIG.DEBOUNCE_UPDATE_MS) {
      lastStateChange = now;
      integratePanelEnhanced();
    } else {
      // Queue se troppo frequente
      queueRealtimeUIUpdate('COMPONENT_REFRESH', { componentId: 'panel', refreshType: 'full' });
    }
  });
  
  TeamsCaption.EventBus.subscribe('SCANNER_ACTIVATED', () => {
    console.log("SCANNER_ACTIVATED event received - integrating enhanced");
    // Reset meeting ended state when scanner is re-activated
    TeamsCaption.state._meetingEnded = false;
    integratePanelEnhanced();
  });
  
  TeamsCaption.EventBus.subscribe('SCANNER_DEACTIVATED', () => {
    // Instead of removing the panel, transition to "meeting ended" state
    // so the user can still see and interact with captured data
    console.log('[TCX] Scanner deactivated - transitioning panel to ended state');
    TeamsCaption.state._meetingEnded = true;

    // Update the recording indicator to "ENDED"
    const recIndicator = document.querySelector('#tcx-rec-indicator');
    if (recIndicator) {
      recIndicator.classList.add('tcx-rec-indicator--ended');
      recIndicator.style.display = '';
      const recLabel = recIndicator.querySelector('span:last-child');
      if (recLabel) recLabel.textContent = 'ENDED';
    }

    // Refresh header to reflect ended state
    const panel = document.getElementById('teams-caption-extractor-panel');
    if (panel) {
      const header = panel.querySelector('.tcx-header');
      if (header) {
        const subtitle = header.querySelector('.tcx-brand-subtitle');
        if (subtitle) subtitle.textContent = 'Meeting ended';
      }
    }
  });
  
  // Show REC indicator when first caption arrives
  TeamsCaption.EventBus.subscribe('NEW_CAPTION_ADDED', () => {
    if (TeamsCaption.state._meetingEnded) return;
    const recIndicator = document.querySelector('#tcx-rec-indicator');
    if (recIndicator && recIndicator.style.display === 'none') {
      recIndicator.style.display = '';
      recIndicator.classList.remove('tcx-rec-indicator--ended');
      const recLabel = recIndicator.querySelector('span:last-child');
      if (recLabel) recLabel.textContent = 'REC';
    }
  });

  // NUOVO: Event listeners per real-time
  TeamsCaption.EventBus.subscribe('REALTIME_CAPTION_UPDATED', (data) => {
    queueRealtimeUIUpdate('CAPTION_UPDATE', data);
  });
  
  TeamsCaption.EventBus.subscribe('REALTIME_BUTTON_SYNC', (data) => {
    queueRealtimeUIUpdate('BUTTON_STATE_SYNC', data);
  });
  
  TeamsCaption.EventBus.subscribe('SCREENSHOT_CONTEXT_READY', (data) => {
    queueRealtimeUIUpdate('SCREENSHOT_INTEGRATION', data);
  });

  let resizeDebounce = null;
  window.addEventListener('resize', () => {
    if (!TeamsCaption.state.dockMode || TeamsCaption.state.isMinimized) return;
    if (resizeDebounce) {
      clearTimeout(resizeDebounce);
    }
    resizeDebounce = setTimeout(() => {
      integratePanelEnhanced();
    }, 150);
  });
  
  // Inizializzazione
// Inizializzazione
TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
  console.log("Panel UI Core REAL-TIME ENHANCED Initialized (v3.2.0)");
  
  // Verifica che i moduli critici siano caricati
  setTimeout(() => {
    console.log("Module availability check:");
    console.log('- ExportModule:', !!TeamsCaption.ExportModule);
    console.log('- ExportModulePMCM:', !!TeamsCaption.ExportModulePMCM);
    console.log('- ExportAIModule:', !!TeamsCaption.ExportAIModule);
    console.log('- PanelUI.updateCaptionDisplay:', !!TeamsCaption.PanelUI?.updateCaptionDisplay);
    console.log('- State captions count:', TeamsCaption.state?.captions?.length || 0);
  }, 2000);
});
  
})();
