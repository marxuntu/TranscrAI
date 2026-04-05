// core/core.js - CORE MODULE (v4.0.0)
console.log("Teams Caption Extractor - Core Module Loading...");
console.log("TEAMS CAPTION EXTRACTOR LOADING - DEBUG", new Date().toISOString());

// Filter noisy errors and prevent extension from causing Teams issues
window.addEventListener('error', function(e) {
  const message = e && e.message ? e.message : '';

  // Suppress extension context invalidated errors
  if (message.includes('Extension context invalidated')) {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    scheduleContextReload();
    return;
  }

  // Suppress ResizeObserver errors (common and harmless)
  if (message.includes('ResizeObserver loop completed with undelivered notifications') ||
      message.includes('ResizeObserver loop limit exceeded')) {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    return;
  }

  // Suppress removeChild errors during teardown (FIX for meeting end error)
  if (message.includes('removeChild') ||
      message.includes('not a child of this node') ||
      message.includes('LAYOUT_ERROR')) {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    console.warn('[TCX] Suppressed DOM error during teardown:', message);
    return;
  }

  // CRITICAL FIX: Suppress querySelector errors on detached DOM
  if (message.includes('querySelector') ||
      message.includes('querySelectorAll') ||
      message.includes('Node was not found') ||
      message.includes('Node is no longer attached')) {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    console.warn('[TCX] Suppressed DOM query error:', message);
    return;
  }

  // CRITICAL FIX: Suppress MutationObserver errors
  if (message.includes('MutationObserver') ||
      message.includes('observe')) {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    console.warn('[TCX] Suppressed MutationObserver error:', message);
    return;
  }

  // Only log errors that might be real issues (not suppressed)
  console.warn('[TCX] Error:', message, e.filename, e.lineno);
});

let contextInvalidated = false;

function canUseChromeRuntime() {
  if (contextInvalidated || window.__tcxContextInvalidated) return false;
  try {
    return !!(chrome && chrome.runtime && chrome.runtime.id);
  } catch (error) {
    return false;
  }
}

function scheduleContextReload() {
  if (contextInvalidated) return;
  contextInvalidated = true;
  window.__tcxContextInvalidated = true;
}

function isTeamsUrl(url) {
  if (!url) return false;
  return url.includes('teams.microsoft.com') ||
    url.includes('teams.live.com') ||
    url.includes('teams.office.com') ||
    url.includes('teams.cloud.microsoft');
}

function safeStorageGet(keys, callback) {
  if (!canUseChromeRuntime() || !chrome?.storage?.local) {
    return;
  }
  try {
    chrome.storage.local.get(keys, callback);
  } catch (error) {
    if (String(error).includes('Extension context invalidated')) {
      scheduleContextReload();
    }
  }
}

function safeRuntimeSendMessage(message, callback) {
  if (!canUseChromeRuntime()) {
    callback?.({ success: false, error: 'Chrome runtime not available' });
    return;
  }

  let timeoutId;
  let responded = false;

  // Timeout after 10 seconds
  timeoutId = setTimeout(() => {
    if (!responded) {
      responded = true;
      console.warn('[TCX] Runtime message timeout');
      callback?.({ success: false, error: 'Request timeout' });
    }
  }, 10000);

  try {
    chrome.runtime.sendMessage(message, (response) => {
      if (responded) return; // Already handled by timeout
      responded = true;
      clearTimeout(timeoutId);

      // Handle context invalidation
      if (chrome.runtime.lastError) {
        const errorMsg = chrome.runtime.lastError.message;
        console.warn('[TCX] Runtime error:', errorMsg);
        if (errorMsg && errorMsg.includes('Extension context invalidated')) {
          scheduleContextReload();
        }
        callback?.({ success: false, error: 'Extension context invalidated' });
        return;
      }

      callback?.(response);
    });
  } catch (error) {
    if (!responded) {
      responded = true;
      clearTimeout(timeoutId);
      console.error('[TCX] Runtime message error:', error);
      if (String(error).includes('Extension context invalidated')) {
        scheduleContextReload();
      }
      callback?.({ success: false, error: error.message || 'Unknown error' });
    }
  }
}

/**
 * Update badge status on extension icon
 * @param {string} status - 'active', 'apiSent', 'exported', 'inactive'
 */
function updateBadgeStatus(status) {
  if (!canUseChromeRuntime()) return;
  try {
    chrome.runtime.sendMessage({ action: 'setBadgeStatus', status }, () => {
      if (chrome.runtime.lastError) {
        // Ignore badge errors silently
      }
    });
  } catch (e) {
    // Ignore badge errors
  }
}

/**
 * Clear badge after delay
 * @param {number} delay - Delay in ms before clearing badge
 */
function clearBadgeAfterDelay(delay = 30000) {
  if (!canUseChromeRuntime()) return;
  try {
    chrome.runtime.sendMessage({ action: 'clearBadge', delay }, () => {
      if (chrome.runtime.lastError) {
        // Ignore badge errors silently
      }
    });
  } catch (e) {
    // Ignore badge errors
  }
}

const EventBus = {
  events: {},

  subscribe(event, callback) {
    if (!this.events[event]) this.events[event] = [];
    this.events[event].push(callback);
    return () => this.unsubscribe(event, callback);
  },

  publish(event, data) {
    console.log(`Event published: ${event}`, data ? 'with data' : 'no data');
    if (!this.events[event]) return;
    this.events[event].forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error(`Error in event handler for ${event}:`, error);
      }
    });
  },

  unsubscribe(event, callback) {
    if (!this.events[event]) return;
    this.events[event] = this.events[event].filter(cb => cb !== callback);
  }
};

// Global namespace
window.TeamsCaption = window.TeamsCaption || {};
window.TeamsCaption.EventBus = EventBus;

// Extension init
function initExtension() {
  console.log("Teams Caption Extractor - Initializing Core Module");
  console.log("Current URL:", window.location.href);

  // Verify Teams domain
  if (!isTeamsUrl(window.location.href)) {
    console.log("Teams Caption Extractor - Not in a Teams page, stopping initialization");
    // Reset badge when not on Teams
    updateBadgeStatus('inactive');
    return;
  }

  // Reset badge at init (will be set to red when scanner activates)
  updateBadgeStatus('inactive');

  console.log("Teams Caption Extractor - URL check passed, continuing initialization");

  safeStorageGet(['autoActivateOnTeams'], (result = {}) => {
    const shouldAutoActivate = result.autoActivateOnTeams !== false;
    if (shouldAutoActivate && !TeamsCaption.isActive) {
      setTimeout(() => {
        if (!TeamsCaption.isActive) {
          TeamsCaption.EventBus.publish('ACTIVATE_SCANNER');
          TeamsCaption.isActive = true;
          TeamsCaption.EventBus.publish('STATE_CHANGED');
        }
      }, 800);
    }
  });

  // Initialize session backup system
  if (TeamsCaption.SessionBackup?.init) {
    TeamsCaption.SessionBackup.init();
    console.log("Teams Caption Extractor - Session backup initialized");

    // Check for recoverable sessions
    TeamsCaption.SessionBackup.checkForRecovery().then(session => {
      if (session && session.captionsCount > 0) {
        const msg = `Found previous session "${session.meetingTitle}" with ${session.captionsCount} captions.\n\nDo you want to continue from where you left off?`;
        if (confirm(msg)) {
          TeamsCaption.SessionBackup.load(session.id, false).then(() => {
            TeamsCaption.DOMUtils?.showNotification?.('Previous session restored', 'success');
          });
        }
      }
    });
  }

  // Publish init event
  TeamsCaption.EventBus.publish('CORE_INITIALIZED');
  console.log("Teams Caption Extractor - CORE_INITIALIZED event published");

  // Auto activation retries
  const activationAttempts = [2000, 5000, 8000, 12000];

  activationAttempts.forEach((delay, index) => {
    setTimeout(() => {
      console.log(`Teams Caption Extractor - Activation attempt ${index + 1}/4 (${delay}ms)`);

      // Skip if already active
      if (TeamsCaption.isActive) {
        console.log("Extension already active, skipping activation");
        return;
      }

      const captionElements = document.querySelectorAll('[data-tid="closed-caption-text"]');
      console.log(`Found ${captionElements.length} caption elements in DOM`);

      if (captionElements.length > 0 || index >= 2) {
        console.log("Publishing ACTIVATE_SCANNER event");
        TeamsCaption.EventBus.publish('ACTIVATE_SCANNER');

        TeamsCaption.isActive = true;
        TeamsCaption.EventBus.publish('STATE_CHANGED');

        // Immediate test
        setTimeout(() => {
          if (window.ScannerDebug) {
            console.log("Running immediate test scan...");
            const testResult = window.ScannerDebug.testFind();
            console.log(`Test result: ${testResult} caption elements found`);
          }
        }, 2000);
      }
    }, delay);
  });

  // Message listener from popup/background
  if (!canUseChromeRuntime() || !chrome?.runtime?.onMessage?.addListener) {
    return;
  }
  try {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      console.log("Message received in core:", message.action);

      if (message.action === 'toggle') {
        console.log(`Toggle requested. Current state: ${TeamsCaption.isActive ? 'active' : 'inactive'}`);

        TeamsCaption.EventBus.publish(
          TeamsCaption.isActive ? 'DEACTIVATE' : 'ACTIVATE'
        );

        TeamsCaption.isActive = !TeamsCaption.isActive;

        sendResponse({
          status: TeamsCaption.isActive ? 'active' : 'inactive',
          captionsCount: TeamsCaption.state.captions ? TeamsCaption.state.captions.length : 0,
          isMinimized: TeamsCaption.state.isMinimized || false
        });

      } else if (message.action === 'getStatus') {
        const captionsCount = TeamsCaption.state.captions ? TeamsCaption.state.captions.length : 0;

        // Read total count from storage (async)
        (async () => {
          let totalCount = captionsCount;
          try {
            const sessionId = TeamsCaption.SessionBackup?.getCurrentSessionId?.();
            if (sessionId) {
              const session = await TeamsCaption.SessionBackup?.get?.(sessionId);
              totalCount = session?.captionsCount || captionsCount;
            }
          } catch (e) {
            console.warn('[getStatus] Could not load storage count:', e);
          }

          console.log(`Status requested - Active: ${TeamsCaption.isActive}, UI: ${captionsCount}, Total: ${totalCount}`);

          sendResponse({
            status: TeamsCaption.isActive ? 'active' : 'inactive',
            captionsCount: captionsCount,
            totalCaptionsInStorage: totalCount,
            isMinimized: TeamsCaption.state.isMinimized || false
          });
        })();

        return true; // Keep message channel open for async response

      } else if (message.action === 'toggleMinimize') {
        TeamsCaption.EventBus.publish('TOGGLE_MINIMIZE');
        sendResponse({ isMinimized: TeamsCaption.state.isMinimized || false });

      } else if (message.action === 'forceExpandPanel') {
        if (!TeamsCaption.state) {
          sendResponse({ success: false });
          return true;
        }
        TeamsCaption.state.isMinimized = false;
        TeamsCaption.state.isExpanded = true;
        if (TeamsCaption.state.dockMode) {
          TeamsCaption.state.dockMode = false;
        }
        const minExpandedWidth = 380;
        TeamsCaption.state.expandedWidth = Math.max(TeamsCaption.state.expandedWidth || minExpandedWidth, minExpandedWidth);
        TeamsCaption.EventBus.publish('STATE_CHANGED', TeamsCaption.state);
        sendResponse({ success: true, isMinimized: false, isExpanded: true });

      } else if (message.action === 'updateSettings') {
        TeamsCaption.EventBus.publish('UPDATE_SETTINGS', message.settings);
        sendResponse({ success: true });

      } else if (message.action === 'saveLocally') {
        TeamsCaption.EventBus.publish('SAVE_TRANSCRIPT');
        sendResponse({ success: true });

      } else if (message.action === 'getCaptures') {
        const response = {
          captions: TeamsCaption.state.captions || [],
          title: TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle(),
          meetingId: TeamsCaption.getMeetingId(),
          screenshots: TeamsCaption.state.screenshots || [],
          personalNotes: TeamsCaption.state.personalNotes || [],
          fileFormat: TeamsCaption.state.fileFormat || 'html',
          customer: TeamsCaption.state.customerInfo || '',
          project: TeamsCaption.state.projectInfo || ''
        };
        sendResponse(response);

      } else if (message.action === 'showChatGPTIntegration') {
        TeamsCaption.EventBus.publish('OPEN_CHATGPT_INTEGRATION');
        sendResponse({ success: true });

      } else if (message.action === 'updateCustomerProject') {
        TeamsCaption.EventBus.publish('UPDATE_CUSTOMER_PROJECT', {
          customer: message.customer,
          project: message.project
        });
        sendResponse({ success: true });
      }
      return true;
    });
  } catch (error) {
    if (String(error).includes('Extension context invalidated')) {
      scheduleContextReload();
      return;
    }
    throw error;
  }
}

function getMeetingKeyForAuto() {
  if (TeamsCaption.StatePersistenceManager && TeamsCaption.StatePersistenceManager.getMeetingKey) {
    return TeamsCaption.StatePersistenceManager.getMeetingKey();
  }
  const meetingId = TeamsCaption.getMeetingId?.() || '';
  const title = TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle?.() || 'meeting';
  const date = new Date().toISOString().split('T')[0];
  const base = (meetingId || title).replace(/[^\w-]/g, '').slice(0, 40);
  const captions = TeamsCaption.state.captions || [];
  const lastCaption = captions.length ? captions[captions.length - 1] : null;
  const lastStamp = lastCaption?.timestamp ? new Date(lastCaption.timestamp).getTime() : 0;
  return `${base}-${date}-${captions.length}-${lastStamp}`;
}

const DEFAULT_AUTO_API_CONFIG = {
  url: 'https://memoranda-ai.vercel.app/api/meetings/webhook',
  token: 'actai-webhook-transcrai-2025',
  includeText: true,
  includeCaptions: true,
  includeNotes: true,
  includeScreenshots: true,
  includeChat: true
};

const AUTO_EXPORT_LAST_KEY = 'tcx-auto-export-last';
const AUTO_SEND_LAST_KEY = 'tcx-auto-send-last';
const AUTO_SEND_PENDING_KEY = 'tcx-auto-send-pending';

function loadApiConfigFromStorage() {
  const raw = localStorage.getItem('tcx-api-config');
  if (!raw) return { ...DEFAULT_AUTO_API_CONFIG };
  try {
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_AUTO_API_CONFIG, ...(parsed || {}) };
  } catch (error) {
    return { ...DEFAULT_AUTO_API_CONFIG };
  }
}

function normalizeMetadataValue(value) {
  return String(value || '').trim();
}

function getMissingMetadataFields() {
  const customer = normalizeMetadataValue(TeamsCaption.state?.customerInfo);
  const project = normalizeMetadataValue(TeamsCaption.state?.projectInfo);
  const missing = [];
  if (!customer) missing.push('customer');
  if (!project) missing.push('project');
  return missing;
}

function getPendingAutoSendData() {
  const raw = localStorage.getItem(AUTO_SEND_PENDING_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
}

function setPendingAutoSendData(data) {
  try {
    localStorage.setItem(AUTO_SEND_PENDING_KEY, JSON.stringify(data || {}));
  } catch (error) {
    console.warn('[TCX] Failed to persist pending auto-send:', error);
  }
}

function clearPendingAutoSendData() {
  try {
    localStorage.removeItem(AUTO_SEND_PENDING_KEY);
  } catch (error) {
    console.warn('[TCX] Failed to clear pending auto-send:', error);
  }
}

function tryResumePendingAutoSend(source = 'state-change') {
  const pending = getPendingAutoSendData();
  if (!pending) return;

  const missing = getMissingMetadataFields();
  if (missing.length > 0) {
    return;
  }

  const meetingKey = pending.meetingKey || '';
  if (meetingKey && localStorage.getItem(AUTO_SEND_LAST_KEY) === meetingKey) {
    clearPendingAutoSendData();
    return;
  }

  if (meetingKey) {
    localStorage.setItem(AUTO_SEND_LAST_KEY, meetingKey);
  }

  clearPendingAutoSendData();

  if (TeamsCaption?.DOMUtils?.showNotification) {
    TeamsCaption.DOMUtils.showNotification('Customer e Project compilati: invio API automatico in corso', 'info');
  }

  sendTranscriptToApiAuto({
    onFailure: (errorMessage) => {
      if (meetingKey && localStorage.getItem(AUTO_SEND_LAST_KEY) === meetingKey) {
        localStorage.removeItem(AUTO_SEND_LAST_KEY);
      }
      setPendingAutoSendData({
        ...pending,
        resumedFrom: source,
        retryAt: new Date().toISOString(),
        lastError: errorMessage || ''
      });
    },
    onSkip: (reason) => {
      if (reason === 'already_sent') {
        clearPendingAutoSendData();
        return;
      }
      if (meetingKey && localStorage.getItem(AUTO_SEND_LAST_KEY) === meetingKey) {
        localStorage.removeItem(AUTO_SEND_LAST_KEY);
      }
      setPendingAutoSendData({
        ...pending,
        resumedFrom: source,
        retryAt: new Date().toISOString(),
        lastSkipReason: reason || 'unknown'
      });
    },
    onSuccess: () => {
      clearPendingAutoSendData();
    }
  });
}

async function buildApiPayloadFromState(apiConfig) {
  // Load full captions from storage (UI only has 300 for performance)
  const exportModule = TeamsCaption.ExportModulePMCM || TeamsCaption.ExportModule;
  const uiCaptions = TeamsCaption.state.captions || [];
  let fullCaptions = uiCaptions;

  console.log(`[API Payload] Starting payload build. UI captions: ${uiCaptions.length}`);

  if (exportModule?.loadFullCaptionsFromStorage) {
    try {
      fullCaptions = await exportModule.loadFullCaptionsFromStorage();
      console.log(`[API Payload] ✅ Loaded ${fullCaptions.length} captions from storage (UI had ${uiCaptions.length})`);

      // FIX: Sanity check - if storage has fewer, log a warning
      if (fullCaptions.length < uiCaptions.length) {
        console.warn(`[API Payload] ⚠️ WARNING: Storage (${fullCaptions.length}) has fewer captions than UI (${uiCaptions.length})`);
      }
    } catch (e) {
      console.error('[API Payload] ❌ Failed to load full captions from storage:', e);
      console.log('[API Payload] Falling back to UI captions');
    }
  } else {
    console.warn('[API Payload] ⚠️ loadFullCaptionsFromStorage not available, using UI captions only');
  }

  // Temporarily store for extractMeetingData to use
  TeamsCaption.state._fullCaptionsForExport = fullCaptions;

  const meetingData = exportModule?.extractMeetingData ? exportModule.extractMeetingData() : {
    title: TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle(),
    customer: TeamsCaption.state.customerInfo || '',
    project: TeamsCaption.state.projectInfo || '',
    date: new Date(),
    participants: [],
    captions: fullCaptions,
    notes: TeamsCaption.state.personalNotes || [],
    screenshots: TeamsCaption.state.screenshots || [],
    meetingId: TeamsCaption.getMeetingId?.() || '',
    meetingUrl: window.location.href,
    platform: 'Microsoft Teams'
  };

  const transcriptText = exportModule?.generateTextContent ? exportModule.generateTextContent() : '';
  const includeText = apiConfig.includeText !== false;
  const includeCaptions = apiConfig.includeCaptions !== false;
  const includeNotes = apiConfig.includeNotes !== false;
  const includeScreenshots = apiConfig.includeScreenshots !== false;

  // Cleanup temporary full captions
  delete TeamsCaption.state._fullCaptionsForExport;

  // Get stable session ID for server-side duplicate detection
  const sessionId = TeamsCaption.SessionBackup?.getCurrentSessionId?.() || '';

  return {
    api_key: apiConfig.token || '',
    meeting: {
      title: meetingData.title,
      customer: meetingData.customer,
      project: meetingData.project,
      meetingId: meetingData.meetingId,
      sessionId: sessionId,
      meetingUrl: meetingData.meetingUrl,
      platform: meetingData.platform,
      date: meetingData.date,
      duration: meetingData.duration,
      participants: (meetingData.participants || []).map(p => p.name || p).filter(Boolean),
      stats: meetingData.stats || null
    },
    transcriptText: includeText ? transcriptText : null,
    captions: includeCaptions ? meetingData.captions || [] : null,
    notes: includeNotes ? meetingData.notes || [] : null,
    screenshots: includeScreenshots ? meetingData.screenshots || [] : null
  };
}

function runExportFromCore(format) {
  const exportModule = TeamsCaption.ExportModulePMCM || TeamsCaption.ExportModule;
  const exportFn = exportModule?.exportTranscript;
  if (!exportFn) {
    TeamsCaption.EventBus.publish('EXPORT_TRANSCRIPT');
    return;
  }

  const previousFormat = TeamsCaption.state.fileFormat || 'html';
  const setFormat = (value) => {
    if (TeamsCaption.StateManager?.setFileFormat) {
      TeamsCaption.StateManager.setFileFormat(value);
    } else {
      TeamsCaption.state.fileFormat = value;
    }
  };

  if (format === 'both') {
    setFormat('txt');
    exportFn();
    setFormat('html');
    exportFn();
  } else {
    setFormat(format || 'html');
    exportFn();
  }

  setFormat(previousFormat);
}

async function sendTranscriptToApiAuto(callbacks = {}) {
  const onSuccess = typeof callbacks.onSuccess === 'function' ? callbacks.onSuccess : null;
  const onFailure = typeof callbacks.onFailure === 'function' ? callbacks.onFailure : null;
  const onSkip = typeof callbacks.onSkip === 'function' ? callbacks.onSkip : null;

  const missingMetadata = getMissingMetadataFields();
  if (missingMetadata.length > 0) {
    const missingLabel = missingMetadata.join(' + ');
    console.log(`[TCX] Missing metadata for auto-send (${missingLabel}), skipping`);
    if (TeamsCaption?.DOMUtils?.showNotification) {
      TeamsCaption.DOMUtils.showNotification('Compila Customer e Project prima di inviare all API', 'info');
    }
    onSkip?.('missing_metadata');
    return;
  }

  // Check if already sent to API
  if (TeamsCaption.SessionBackup?.getCurrentSessionId) {
    const sessionId = TeamsCaption.SessionBackup.getCurrentSessionId();
    if (sessionId && TeamsCaption.SessionBackup?.get) {
      try {
        const session = await TeamsCaption.SessionBackup.get(sessionId);
        if (session?.apiSent) {
          console.log(`[TCX] Session ${sessionId} already sent to API, skipping auto-send`);
          if (TeamsCaption?.DOMUtils?.showNotification) {
            TeamsCaption.DOMUtils.showNotification('Already sent to API', 'info');
          }
          onSkip?.('already_sent');
          return;
        }
      } catch (e) {
        console.warn('[TCX] Failed to check apiSent flag:', e);
      }
    }
  }

  const apiConfig = loadApiConfigFromStorage();
  if (!apiConfig || !apiConfig.url) {
    console.log('[TCX] API not configured - skipping auto send. Configure API URL in extension settings.');
    // Reset badge since API send is skipped
    updateBadgeStatus('inactive');
    onSkip?.('api_not_configured');
    return;
  }
  console.log('[TCX] API configured, sending to:', apiConfig.url);
  const payload = await buildApiPayloadFromState(apiConfig);
  if (!canUseChromeRuntime() || !chrome?.runtime?.sendMessage) {
    console.warn('[TCX] Chrome runtime not available - cannot send API');
    updateBadgeStatus('inactive');
    onSkip?.('runtime_unavailable');
    return;
  }
  if (TeamsCaption?.DOMUtils?.showNotification) {
    TeamsCaption.DOMUtils.showNotification('Auto send started (meeting end)', 'info');
  }
  safeRuntimeSendMessage({
    action: 'sendTranscriptToApi',
    data: {
      url: apiConfig.url,
      token: apiConfig.token || '',
      payload
    }
  }, (response) => {
    if (!response || !response.success) {
      console.error('[TCX] API send failed:', response?.error);
      if (TeamsCaption?.DOMUtils?.showNotification) {
        TeamsCaption.DOMUtils.showNotification(response?.error || 'Auto upload failed', 'error');
      }
      // Reset badge on failure
      updateBadgeStatus('inactive');
      onFailure?.(response?.error || 'auto_upload_failed');
      return;
    }

    console.log('[TCX] API send successful');
    if (TeamsCaption?.DOMUtils?.showNotification) {
      TeamsCaption.DOMUtils.showNotification('Auto upload complete', 'success');
    }
    // Mark as sent ONLY after success
    if (TeamsCaption.SessionBackup?.markApiSent) {
      TeamsCaption.SessionBackup.markApiSent();
    }
    // Update badge to purple to indicate API sent
    updateBadgeStatus('apiSent');
    // Clear badge after 30 seconds
    clearBadgeAfterDelay(30000);
    onSuccess?.(response?.result || response);
  });
}

let autoWorkflowRunning = false;
let isPageRefreshing = false;

// Detect page refresh vs actual navigation away
window.addEventListener('beforeunload', () => {
  // Set flag to detect refresh - sessionStorage persists through refresh
  sessionStorage.setItem('tcx-page-refreshing', 'true');
});

// On load, check if this was a refresh
window.addEventListener('load', () => {
  if (sessionStorage.getItem('tcx-page-refreshing') === 'true') {
    isPageRefreshing = true;
    sessionStorage.removeItem('tcx-page-refreshing');
    // Reset after short delay
    setTimeout(() => { isPageRefreshing = false; }, 2000);
  }
  // Try to resume any pending auto-send after reload/navigation
  setTimeout(() => {
    tryResumePendingAutoSend('window-load');
  }, 1200);
});

function runAutoWorkflow(trigger) {
  // FIX: Wrap entire function in try-catch to prevent errors when meeting ends
  try {
    if (autoWorkflowRunning) return;

    // Skip pagehide trigger if this is just a page refresh
    if (trigger === 'pagehide' && isPageRefreshing) {
      console.log('TCX: Skipping auto-workflow on page refresh');
      return;
    }

    autoWorkflowRunning = true;
    console.log(`TCX: Running auto-workflow (trigger: ${trigger})`);

    // Always save session backup first (before any export)
    // FIX: Use forceComplete=true to ensure all captions are saved
    if (TeamsCaption.SessionBackup?.save) {
      TeamsCaption.SessionBackup.save(true).then(() => {
        console.log('TCX: Session backup saved before auto-workflow');
      }).catch(err => {
        console.warn('TCX: Session backup failed', err);
      });
    }

    if (!canUseChromeRuntime() || !chrome?.storage?.local) {
      autoWorkflowRunning = false;
      return;
    }

    safeStorageGet(['autoExportOnEnd', 'autoSendOnEnd', 'autoExportFormat'], (prefs = {}) => {
      try {
        // Default to TRUE for both export and API send
        const shouldExport = prefs.autoExportOnEnd !== false; // true unless explicitly set to false
        const shouldSend = prefs.autoSendOnEnd !== false;     // true unless explicitly set to false

        console.log(`[TCX AutoWorkflow] Export: ${shouldExport}, API Send: ${shouldSend}, Format: ${prefs.autoExportFormat || 'txt'}`);

        if (!shouldExport && !shouldSend) {
          console.log('[TCX AutoWorkflow] No auto-export or auto-send enabled - resetting badge');
          updateBadgeStatus('inactive');
          autoWorkflowRunning = false;
          return;
        }

        const captionsCount = TeamsCaption.state.captions ? TeamsCaption.state.captions.length : 0;
        if (captionsCount === 0) {
          console.log('TCX: No captions to export, skipping auto-workflow - resetting badge');
          updateBadgeStatus('inactive');
          autoWorkflowRunning = false;
          return;
        }

        const meetingKey = getMeetingKeyForAuto();
        const alreadyExportedThisMeeting = localStorage.getItem(AUTO_EXPORT_LAST_KEY) === meetingKey;
        const alreadySentThisMeeting = localStorage.getItem(AUTO_SEND_LAST_KEY) === meetingKey;

        if ((shouldExport ? alreadyExportedThisMeeting : true) && (shouldSend ? alreadySentThisMeeting : true)) {
          console.log('TCX: Auto workflow already processed for this meeting, skipping');
          updateBadgeStatus('inactive');
          autoWorkflowRunning = false;
          return;
        }

        if (shouldExport && !alreadyExportedThisMeeting) {
          try {
            runExportFromCore(prefs.autoExportFormat || 'txt');
            localStorage.setItem(AUTO_EXPORT_LAST_KEY, meetingKey);
            // Mark session as exported
            if (TeamsCaption.SessionBackup?.markExported) {
              TeamsCaption.SessionBackup.markExported();
            }
          } catch (exportErr) {
            console.warn('TCX: Auto export failed:', exportErr.message);
          }
        }

        if (shouldSend && !alreadySentThisMeeting) {
          const missingMetadata = getMissingMetadataFields();
          if (missingMetadata.length > 0) {
            setPendingAutoSendData({
              meetingKey,
              trigger,
              missing: missingMetadata,
              queuedAt: new Date().toISOString()
            });
            if (TeamsCaption?.DOMUtils?.showNotification) {
              TeamsCaption.DOMUtils.showNotification('Meeting finito: aspetto Customer e Project, poi invio API automatico', 'info');
            }
            console.log(`[TCX] Auto-send queued, missing fields: ${missingMetadata.join(', ')}`);
          } else {
            localStorage.setItem(AUTO_SEND_LAST_KEY, meetingKey);
            clearPendingAutoSendData();
            try {
              sendTranscriptToApiAuto({
                onFailure: () => {
                  if (localStorage.getItem(AUTO_SEND_LAST_KEY) === meetingKey) {
                    localStorage.removeItem(AUTO_SEND_LAST_KEY);
                  }
                  setPendingAutoSendData({
                    meetingKey,
                    trigger,
                    queuedAt: new Date().toISOString(),
                    retryAt: new Date().toISOString()
                  });
                },
                onSkip: (reason) => {
                  if (reason !== 'already_sent' && localStorage.getItem(AUTO_SEND_LAST_KEY) === meetingKey) {
                    localStorage.removeItem(AUTO_SEND_LAST_KEY);
                  }
                },
                onSuccess: () => {
                  clearPendingAutoSendData();
                }
              });
              // Note: apiSent flag is marked after successful API response in sendTranscriptToApiAuto callback
            } catch (sendErr) {
              console.warn('TCX: Auto send failed:', sendErr.message);
              if (localStorage.getItem(AUTO_SEND_LAST_KEY) === meetingKey) {
                localStorage.removeItem(AUTO_SEND_LAST_KEY);
              }
              // If API send fails, reset badge after delay
              setTimeout(() => {
                updateBadgeStatus('inactive');
              }, 1000);
            }
          }
        } else if (shouldSend && alreadySentThisMeeting) {
          console.log('TCX: Auto-send already attempted for this meeting key');
        }

        if (!shouldSend) {
          clearPendingAutoSendData();
          console.log('[TCX AutoWorkflow] API auto-send disabled - resetting badge after export');
          setTimeout(() => {
            updateBadgeStatus('inactive');
          }, 1000);
        } else if (shouldSend && !alreadySentThisMeeting) {
          try {
            tryResumePendingAutoSend('auto-workflow');
          } catch (resumeErr) {
            console.warn('TCX: Resume pending auto-send failed:', resumeErr.message);
          }
        } else {
          // If not sending to API, reset badge after export completes
          console.log('[TCX AutoWorkflow] Not sending to API - resetting badge after export');
          setTimeout(() => {
            updateBadgeStatus('inactive');
          }, 1000);
        }

        setTimeout(() => {
          autoWorkflowRunning = false;
        }, 2000);
      } catch (innerErr) {
        console.warn('TCX: Error in auto-workflow prefs callback:', innerErr.message);
        updateBadgeStatus('inactive');
        autoWorkflowRunning = false;
      }
    });
  } catch (error) {
    console.warn('TCX: Error in runAutoWorkflow:', error.message);
    autoWorkflowRunning = false;
  }
}

// Badge status: activated only when captions are detected, not just scanner activation
// (Scanner can be active even outside a meeting)
let badgeActivatedForSession = false;

TeamsCaption.EventBus.subscribe('SCANNER_ACTIVATED', () => {
  console.log('[TCX] Scanner activated - badge will activate when captions detected');
  badgeActivatedForSession = false; // Reset for new session
});

// Activate badge when first caption is detected (means we're in an active meeting)
TeamsCaption.EventBus.subscribe('NEW_CAPTION_ADDED', () => {
  if (!badgeActivatedForSession && TeamsCaption.state.captions?.length > 0) {
    console.log('[TCX] First caption detected - setting badge to red');
    updateBadgeStatus('active');
    badgeActivatedForSession = true;
  }
});

TeamsCaption.EventBus.subscribe('SCANNER_DEACTIVATED', () => {
  console.log('[TCX] Scanner deactivated - running auto workflow');

  // CRITICAL FIX: Run auto-workflow FIRST (before resetting badge)
  // This ensures badge can be set to purple if API sends successfully
  badgeActivatedForSession = false;

  // Run auto-workflow (will handle API send and set badge to purple if successful)
  runAutoWorkflow('scanner');

  // REMOVED: Don't reset badge here - let auto-workflow handle it
  // Badge will be:
  // - Set to purple if API sends successfully (in sendTranscriptToApiAuto callback)
  // - Stay red if auto-workflow is skipped
  // - Be cleared after 30 seconds if API sent
});

// Listener per quando viene rilevato "meeting ended" nel chat
TeamsCaption.EventBus.subscribe('MEETING_ENDED_AUTO_WORKFLOW', (data) => {
  console.log('TCX: Meeting ended detected, triggering auto workflow', data);
  runAutoWorkflow('meeting_ended');
});

TeamsCaption.EventBus.subscribe('CUSTOMER_PROJECT_UPDATED', () => {
  tryResumePendingAutoSend('customer-project-updated');
});

window.addEventListener('pagehide', () => {
  runAutoWorkflow('pagehide');
});

function setupMeetingEndClickWatcher() {
  if (window.__tcxEndClickWatcherBound) return;
  window.__tcxEndClickWatcherBound = true;

  const labelMatchers = [
    'leave',
    'leave meeting',
    'leave call',
    'end meeting',
    'end call',
    'hang up',
    'hangup',
    'terminate',
    'disconnect',
    // Italiano
    'chiudi',
    'termina',
    'esci',
    'abbandona',
    'disconnetti',
    'fine riunione',
    'fine chiamata',
    'termina riunione',
    'termina chiamata',
    'chiudi riunione',
    'chiudi chiamata',
    'lascia riunione',
    'lascia chiamata'
  ];

  const tidMatchers = [
    'hangup',
    'call-hangup',
    'leave',
    'end-call',
    'end-meeting',
    'disconnect',
    'leave-call',
    'leave-meeting'
  ];

  const matchesMeetingEnd = (element) => {
    if (!element) return false;
    const tid = (element.getAttribute('data-tid') || '').toLowerCase();
    if (tid && tidMatchers.some(matcher => tid.includes(matcher))) {
      return true;
    }
    const labelText = [
      element.getAttribute('aria-label'),
      element.getAttribute('title'),
      element.textContent
    ].filter(Boolean).join(' ').toLowerCase();
    if (!labelText) return false;
    return labelMatchers.some(matcher => labelText.includes(matcher));
  };

  document.addEventListener('click', (event) => {
    if (!TeamsCaption.isActive) return;
    const target = event.target;
    if (!target) return;
    const button = target.closest('button, [role="button"]');
    if (!button) return;
    if (!matchesMeetingEnd(button)) return;
    setTimeout(() => runAutoWorkflow('end-click'), 600);
  }, true);
}

setupMeetingEndClickWatcher();

// Meeting title helper
TeamsCaption.getMeetingTitle = function() {
  try {
    const normalizeTitle = (raw) => {
      if (!raw) return '';
      let title = String(raw).trim();
      title = title.replace(/\s*\|\s*Microsoft Teams.*$/i, '').trim();
      const bracketMatch = title.match(/\[([^\]]+)\]\s*(.*)/);
      if (bracketMatch) {
        const inside = bracketMatch[1].trim();
        const after = bracketMatch[2].trim();
        return (after ? `${inside} ${after}` : inside).trim();
      }
      return title;
    };

    const possibleElements = [
      document.querySelector('[data-tid="calling-header-text"]'),
      document.querySelector('.calendar-title'),
      document.querySelector('.meeting-title'),
      document.querySelector('.title'),
      document.querySelector('.header-title'),
      document.querySelector('.ts-calling-screen-title')
    ];

    const candidates = [];
    for (const element of possibleElements) {
      if (element && element.textContent && element.textContent.trim()) {
        candidates.push(element.textContent);
      }
    }

    if (document.title && document.title !== 'Microsoft Teams') {
      candidates.push(document.title);
    }

    const normalizedCandidates = candidates
      .map(normalizeTitle)
      .filter(Boolean);

    if (normalizedCandidates.length > 0) {
      normalizedCandidates.sort((a, b) => b.length - a.length);
      return normalizedCandidates[0];
    }

    const url = window.location.href;
    const urlParts = url.split('/');
    if (urlParts.length > 4) {
      const lastPart = urlParts[urlParts.length - 1];
      if (lastPart && lastPart.length > 0) {
        return lastPart.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      }
    }

    return `Meeting ${new Date().toLocaleString()}`;
  } catch (error) {
    console.error('Error getting meeting title:', error);
    return `Meeting ${new Date().toLocaleString()}`;
  }
};

function hashStringFNV1a(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return (hash >>> 0).toString(36);
}

function extractMeetingIdFromUrl(urlString) {
  try {
    const parsed = new URL(urlString);
    const decoded = decodeURIComponent(urlString);

    // Prefer explicit IDs in query params when available.
    const candidateKeys = ['meetingId', 'meetingid', 'callId', 'callid', 'threadId', 'threadid', 'id'];
    for (const key of candidateKeys) {
      const value = parsed.searchParams.get(key);
      if (value && value.trim().length >= 8) {
        return value.trim();
      }
    }

    // Teams thread IDs are highly stable and ideal for dedup.
    const threadMatch = decoded.match(/19:[^/?#&]+@thread\.v2/i);
    if (threadMatch && threadMatch[0]) {
      return threadMatch[0];
    }

    // Generic long token fallback from URL path/hash.
    const genericMatch = decoded.match(/([a-zA-Z0-9._:-]{20,})/);
    if (genericMatch && genericMatch[1]) {
      return genericMatch[1];
    }
  } catch (error) {
    // Ignore parse failures and continue to deterministic fallback.
  }

  return '';
}

// Meeting ID helper
TeamsCaption.getMeetingId = function() {
  const url = window.location.href || '';
  const extracted = extractMeetingIdFromUrl(url);
  if (extracted) {
    return extracted;
  }

  // Session ID is deterministic for the current meeting session.
  const sessionId = TeamsCaption.SessionBackup?.getCurrentSessionId?.();
  if (sessionId) {
    return `session:${sessionId}`;
  }

  // Final fallback must stay deterministic (never random) to support dedup.
  try {
    const parsed = new URL(url);
    return `url:${hashStringFNV1a(`${parsed.origin}${parsed.pathname}`)}`;
  } catch (error) {
    return `url:${hashStringFNV1a(url || 'teams-meeting')}`;
  }
};

// Debug helpers
window.TeamsDebug = {
  status: () => ({
    isActive: TeamsCaption.isActive,
    captionsCount: TeamsCaption.state?.captions?.length || 0,
    url: window.location.href,
    title: TeamsCaption.getMeetingTitle(),
    domCaptions: document.querySelectorAll('[data-tid="closed-caption-text"]').length,
    domAuthors: document.querySelectorAll('[data-tid="author"]').length
  }),

  activate: () => {
    console.log("Manual activation requested");
    TeamsCaption.EventBus.publish('ACTIVATE_SCANNER');
    TeamsCaption.isActive = true;
    TeamsCaption.EventBus.publish('STATE_CHANGED');
  },

  test: () => {
    console.log("Running manual test...");
    if (window.ScannerDebug) {
      return window.ScannerDebug.testFind();
    }
    console.log("ScannerDebug not available yet");
    return 0;
  },

  scan: () => {
    if (window.ScannerDebug) {
      return window.ScannerDebug.scan();
    }
    console.log("ScannerDebug not available yet");
    return 0;
  }
};

// Init on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  console.log("Teams Caption Extractor - DOMContentLoaded fired, calling initExtension");
  initExtension();
});

if (document.readyState === 'complete' || document.readyState === 'interactive') {
  console.log("Teams Caption Extractor - Document already loaded, calling initExtension");
  setTimeout(initExtension, 500);
}

// Re-init on SPA navigation
let lastUrl = window.location.href;
setInterval(() => {
  if (window.location.href !== lastUrl) {
    lastUrl = window.location.href;
    console.log("Page navigation detected, reinitializing...");
    setTimeout(initExtension, 2000);
  }
}, 1000);

console.log("Teams Caption Extractor Core Module Loaded (v4.0.0)");
