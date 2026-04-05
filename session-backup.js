/**
 * Session Backup Module
 * Auto-saves meeting sessions to chrome.storage.local for recovery
 *
 * Storage keys:
 * - tcx-sessions: Object with session data keyed by sessionId
 * - tcx-sessions-index: Array of session metadata for quick listing
 */

(function() {
  'use strict';

  // Ensure namespace exists
  window.TeamsCaption = window.TeamsCaption || {};

  const STORAGE_KEY_SESSIONS = 'tcx-sessions';
  const STORAGE_KEY_INDEX = 'tcx-sessions-index';
  const AUTO_SAVE_INTERVAL_MS = 120000; // 2 minutes
  const CAPTION_DEBOUNCE_MS = 5000; // 5 seconds after last caption
  const MAX_SESSIONS = 50; // Keep max 50 sessions
  const SESSION_MAX_AGE_DAYS = 30; // Cleanup sessions older than 30 days

  let autoSaveTimer = null;
  let captionDebounceTimer = null;
  let currentSessionId = null;
  let isInitialized = false;

  /**
   * Generate a unique session ID based on meeting info
   */
  function generateSessionId() {
    const url = window.location.href;
    const today = new Date().toISOString().split('T')[0];

    // Extract meeting ID from URL (Teams pattern: 20+ alphanumeric chars)
    const urlMatch = url.match(/\/([a-zA-Z0-9\-_]{20,})/);
    const meetingId = urlMatch ? urlMatch[1].substring(0, 30) : '';

    // Use meeting title as fallback
    const title = TeamsCaption.state?.customMeetingTitle ||
                  (TeamsCaption.getMeetingTitle?.() || '').substring(0, 20);

    const base = (meetingId || title || 'meeting').replace(/[^\w\-]/g, '');
    return `${base}-${today}`;
  }

  /**
   * Get current session ID, creating one if needed
   */
  function getCurrentSessionId() {
    if (!currentSessionId) {
      currentSessionId = generateSessionId();
    }
    return currentSessionId;
  }

  /**
   * Safe wrapper for chrome.storage.local.get
   */
  function safeStorageGet(keys) {
    return new Promise((resolve) => {
      if (!chrome?.storage?.local) {
        resolve({});
        return;
      }
      try {
        chrome.storage.local.get(keys, (result) => {
          if (chrome.runtime.lastError) {
            console.warn('TCX Session: Storage get error', chrome.runtime.lastError);
            resolve({});
          } else {
            resolve(result || {});
          }
        });
      } catch (e) {
        console.warn('TCX Session: Storage get exception', e);
        resolve({});
      }
    });
  }

  /**
   * Safe wrapper for chrome.storage.local.set
   */
  function safeStorageSet(items) {
    return new Promise((resolve) => {
      if (!chrome?.storage?.local) {
        resolve(false);
        return;
      }
      try {
        chrome.storage.local.set(items, () => {
          if (chrome.runtime.lastError) {
            console.warn('TCX Session: Storage set error', chrome.runtime.lastError);
            resolve(false);
          } else {
            resolve(true);
          }
        });
      } catch (e) {
        console.warn('TCX Session: Storage set exception', e);
        resolve(false);
      }
    });
  }

  /**
   * Save current session to storage
   * @param {boolean} forceComplete - If true, ensure we capture everything including current UI captions
   */
  async function saveCurrentSession(forceComplete = false) {
    if (!TeamsCaption.state) return false;

    // Get captions from current state (limited to 300 for UI performance)
    const currentCaptions = TeamsCaption.state.captions || [];
    if (currentCaptions.length === 0) {
      console.log('TCX Session: No captions to save');
      return false;
    }

    const sessionId = getCurrentSessionId();
    const now = new Date().toISOString();

    // Get existing sessions to merge captions
    const storage = await safeStorageGet([STORAGE_KEY_SESSIONS, STORAGE_KEY_INDEX]);
    const sessions = storage[STORAGE_KEY_SESSIONS] || {};
    let index = storage[STORAGE_KEY_INDEX] || [];

    // MERGE CAPTIONS: Combine existing stored captions with current UI captions
    // This preserves full history even though UI only shows last 300
    // FIX: Use compound key (timestamp + speaker + text hash) for better deduplication
    let allCaptions = [];
    if (sessions[sessionId] && sessions[sessionId].captions) {
      const existingCaptions = sessions[sessionId].captions;

      // Create a Set using compound key for more reliable deduplication
      const createCaptionKey = (c) => {
        const text = (c.text || '').substring(0, 50); // Use first 50 chars for matching
        return `${c.timestamp}|${c.speaker || ''}|${text}`;
      };

      const existingKeys = new Set(existingCaptions.map(createCaptionKey));

      // Start with all existing captions
      allCaptions = [...existingCaptions];

      // Add only new captions (not already in storage)
      let newCount = 0;
      for (const caption of currentCaptions) {
        const key = createCaptionKey(caption);
        if (!existingKeys.has(key)) {
          allCaptions.push(caption);
          existingKeys.add(key); // Prevent duplicates within currentCaptions
          newCount++;
        }
      }

      // Sort by timestamp to maintain chronological order
      allCaptions.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

      console.log(`TCX Session: Merged ${existingCaptions.length} existing + ${newCount} new = ${allCaptions.length} total captions`);
    } else {
      // First save for this session - use current captions
      allCaptions = currentCaptions;
      console.log(`TCX Session: First save with ${allCaptions.length} captions`);
    }

    // Build session data with merged captions
    const sessionData = {
      id: sessionId,
      meetingTitle: TeamsCaption.state.customMeetingTitle ||
                    TeamsCaption.getMeetingTitle?.() || 'Untitled Meeting',
      customer: TeamsCaption.state.customerInfo || TeamsCaption.state.customer || '',
      project: TeamsCaption.state.projectInfo || TeamsCaption.state.project || '',
      startTime: TeamsCaption.state.startTime || now,
      lastUpdate: now,
      captionsCount: allCaptions.length,
      notesCount: (TeamsCaption.state.personalNotes || []).length,
      screenshotsCount: (TeamsCaption.state.screenshots || []).length,
      captions: allCaptions,
      notes: TeamsCaption.state.personalNotes || [],
      // Only store screenshot metadata, not base64 data (too large)
      screenshotsMeta: (TeamsCaption.state.screenshots || []).map(s => ({
        id: s.id,
        timestamp: s.timestamp,
        context: s.context
      })),
      exported: false,
      apiSent: false
    };

    // Check if this session already exists and preserve export flags
    if (sessions[sessionId]) {
      sessionData.exported = sessions[sessionId].exported || false;
      sessionData.apiSent = sessions[sessionId].apiSent || false;
      sessionData.startTime = sessions[sessionId].startTime || sessionData.startTime;
    }

    // Update session data
    sessions[sessionId] = sessionData;

    // Update index
    const existingIdx = index.findIndex(s => s.id === sessionId);
    const indexEntry = {
      id: sessionId,
      title: sessionData.meetingTitle,
      lastUpdate: now,
      captionsCount: sessionData.captionsCount,
      notesCount: sessionData.notesCount,
      exported: sessionData.exported,
      apiSent: sessionData.apiSent
    };

    if (existingIdx >= 0) {
      index[existingIdx] = indexEntry;
    } else {
      index.unshift(indexEntry); // Add to beginning
    }

    // Limit number of sessions
    if (index.length > MAX_SESSIONS) {
      const toRemove = index.slice(MAX_SESSIONS);
      index = index.slice(0, MAX_SESSIONS);
      toRemove.forEach(s => delete sessions[s.id]);
    }

    // Save to storage
    const success = await safeStorageSet({
      [STORAGE_KEY_SESSIONS]: sessions,
      [STORAGE_KEY_INDEX]: index
    });

    if (success) {
      console.log(`TCX Session: ✅ Saved session ${sessionId} (${allCaptions.length} total captions, UI had ${currentCaptions.length})`);
    } else {
      console.error(`TCX Session: ❌ Failed to save session ${sessionId}`);
    }

    return success;
  }

  /**
   * Load a session into current state
   * @param {string} sessionId - Session ID to load
   * @param {boolean} merge - If true, merge with current; if false, replace
   */
  async function loadSession(sessionId, merge = false) {
    const storage = await safeStorageGet([STORAGE_KEY_SESSIONS]);
    const sessions = storage[STORAGE_KEY_SESSIONS] || {};
    const session = sessions[sessionId];

    if (!session) {
      console.warn('TCX Session: Session not found', sessionId);
      return false;
    }

    if (!TeamsCaption.state) {
      console.warn('TCX Session: TeamsCaption.state not available');
      return false;
    }

    if (merge) {
      // Merge captions (avoid duplicates by checking text+speaker+timestamp)
      const existingKeys = new Set(
        (TeamsCaption.state.captions || []).map(c => `${c.speaker}|${c.text}|${c.timestamp}`)
      );
      const newCaptions = session.captions.filter(c =>
        !existingKeys.has(`${c.speaker}|${c.text}|${c.timestamp}`)
      );
      TeamsCaption.state.captions = [
        ...(TeamsCaption.state.captions || []),
        ...newCaptions
      ].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

      // Merge notes
      const existingNoteIds = new Set(
        (TeamsCaption.state.personalNotes || []).map(n => n.id)
      );
      const newNotes = session.notes.filter(n => !existingNoteIds.has(n.id));
      TeamsCaption.state.personalNotes = [
        ...(TeamsCaption.state.personalNotes || []),
        ...newNotes
      ];
    } else {
      // Replace
      TeamsCaption.state.captions = session.captions || [];
      TeamsCaption.state.personalNotes = session.notes || [];
      TeamsCaption.state.customMeetingTitle = session.meetingTitle;
      TeamsCaption.state.customerInfo = session.customer || '';
      TeamsCaption.state.projectInfo = session.project || '';
      // Backward compatibility with legacy keys used in older versions
      TeamsCaption.state.customer = session.customer || '';
      TeamsCaption.state.project = session.project || '';
    }

    // Update current session ID
    currentSessionId = sessionId;

    // Trigger UI updates
    TeamsCaption.EventBus?.publish?.('STATE_CHANGED', { source: 'session-load' });
    TeamsCaption.PanelUI?.updateCaptionDisplay?.();
    TeamsCaption.PanelUI?.updateNotesDisplay?.();

    console.log(`TCX Session: Loaded session ${sessionId} (${merge ? 'merged' : 'replaced'})`);
    return true;
  }

  /**
   * List all saved sessions
   * @returns {Array} Array of session index entries
   */
  async function listSessions() {
    const storage = await safeStorageGet([STORAGE_KEY_INDEX]);
    return storage[STORAGE_KEY_INDEX] || [];
  }

  /**
   * Get full session data
   * @param {string} sessionId - Session ID
   * @returns {Object|null} Session data or null
   */
  async function getSession(sessionId) {
    const storage = await safeStorageGet([STORAGE_KEY_SESSIONS]);
    const sessions = storage[STORAGE_KEY_SESSIONS] || {};
    return sessions[sessionId] || null;
  }

  /**
   * Delete a session
   * @param {string} sessionId - Session ID to delete
   */
  async function deleteSession(sessionId) {
    const storage = await safeStorageGet([STORAGE_KEY_SESSIONS, STORAGE_KEY_INDEX]);
    const sessions = storage[STORAGE_KEY_SESSIONS] || {};
    let index = storage[STORAGE_KEY_INDEX] || [];

    delete sessions[sessionId];
    index = index.filter(s => s.id !== sessionId);

    await safeStorageSet({
      [STORAGE_KEY_SESSIONS]: sessions,
      [STORAGE_KEY_INDEX]: index
    });

    console.log(`TCX Session: Deleted session ${sessionId}`);
    return true;
  }

  /**
   * Mark session as exported
   * @param {string} sessionId - Session ID (defaults to current)
   */
  async function markSessionExported(sessionId = null) {
    const id = sessionId || getCurrentSessionId();
    const storage = await safeStorageGet([STORAGE_KEY_SESSIONS, STORAGE_KEY_INDEX]);
    const sessions = storage[STORAGE_KEY_SESSIONS] || {};
    let index = storage[STORAGE_KEY_INDEX] || [];

    if (sessions[id]) {
      sessions[id].exported = true;
      const idx = index.findIndex(s => s.id === id);
      if (idx >= 0) {
        index[idx].exported = true;
      }

      await safeStorageSet({
        [STORAGE_KEY_SESSIONS]: sessions,
        [STORAGE_KEY_INDEX]: index
      });

      console.log(`TCX Session: Marked ${id} as exported`);
    }
  }

  /**
   * Mark session as sent to API
   * @param {string} sessionId - Session ID (defaults to current)
   */
  async function markSessionApiSent(sessionId = null) {
    const id = sessionId || getCurrentSessionId();
    const storage = await safeStorageGet([STORAGE_KEY_SESSIONS, STORAGE_KEY_INDEX]);
    const sessions = storage[STORAGE_KEY_SESSIONS] || {};
    let index = storage[STORAGE_KEY_INDEX] || [];

    if (sessions[id]) {
      sessions[id].apiSent = true;
      const idx = index.findIndex(s => s.id === id);
      if (idx >= 0) {
        index[idx].apiSent = true;
      }

      await safeStorageSet({
        [STORAGE_KEY_SESSIONS]: sessions,
        [STORAGE_KEY_INDEX]: index
      });

      console.log(`TCX Session: Marked ${id} as API sent`);
    }
  }

  /**
   * Cleanup old sessions
   * @param {number} days - Delete sessions older than this many days
   */
  async function cleanupOldSessions(days = SESSION_MAX_AGE_DAYS) {
    const storage = await safeStorageGet([STORAGE_KEY_SESSIONS, STORAGE_KEY_INDEX]);
    const sessions = storage[STORAGE_KEY_SESSIONS] || {};
    let index = storage[STORAGE_KEY_INDEX] || [];

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    const toRemove = [];
    index = index.filter(s => {
      const lastUpdate = new Date(s.lastUpdate);
      if (lastUpdate < cutoff) {
        toRemove.push(s.id);
        return false;
      }
      return true;
    });

    toRemove.forEach(id => delete sessions[id]);

    if (toRemove.length > 0) {
      await safeStorageSet({
        [STORAGE_KEY_SESSIONS]: sessions,
        [STORAGE_KEY_INDEX]: index
      });
      console.log(`TCX Session: Cleaned up ${toRemove.length} old sessions`);
    }

    return toRemove.length;
  }

  /**
   * Clear all exported sessions
   */
  async function clearExportedSessions() {
    const storage = await safeStorageGet([STORAGE_KEY_SESSIONS, STORAGE_KEY_INDEX]);
    const sessions = storage[STORAGE_KEY_SESSIONS] || {};
    let index = storage[STORAGE_KEY_INDEX] || [];

    const toRemove = index.filter(s => s.exported && s.apiSent).map(s => s.id);
    index = index.filter(s => !(s.exported && s.apiSent));
    toRemove.forEach(id => delete sessions[id]);

    if (toRemove.length > 0) {
      await safeStorageSet({
        [STORAGE_KEY_SESSIONS]: sessions,
        [STORAGE_KEY_INDEX]: index
      });
      console.log(`TCX Session: Cleared ${toRemove.length} fully exported sessions`);
    }

    return toRemove.length;
  }

  /**
   * Check for recoverable sessions on startup
   * @returns {Object|null} Session to recover, or null
   */
  async function checkForRecovery() {
    const currentId = generateSessionId();
    const storage = await safeStorageGet([STORAGE_KEY_SESSIONS]);
    const sessions = storage[STORAGE_KEY_SESSIONS] || {};

    // Check if there's an existing session for current meeting
    if (sessions[currentId] && sessions[currentId].captionsCount > 0) {
      return sessions[currentId];
    }

    return null;
  }

  /**
   * Debounced save on new caption
   */
  function onNewCaption() {
    if (captionDebounceTimer) {
      clearTimeout(captionDebounceTimer);
    }
    captionDebounceTimer = setTimeout(() => {
      saveCurrentSession();
    }, CAPTION_DEBOUNCE_MS);
  }

  /**
   * Initialize auto-save timer and event listeners
   */
  function initSessionBackup() {
    if (isInitialized) return;
    isInitialized = true;

    // Auto-save every 2 minutes
    autoSaveTimer = setInterval(() => {
      saveCurrentSession();
    }, AUTO_SAVE_INTERVAL_MS);

    // Save on new captions (debounced)
    if (TeamsCaption.EventBus) {
      TeamsCaption.EventBus.subscribe('NEW_CAPTION_ADDED', onNewCaption);
      TeamsCaption.EventBus.subscribe('CAPTION_UPDATED', onNewCaption);
    }

    // Save on page hide
    window.addEventListener('pagehide', () => {
      saveCurrentSession();
    });

    // Cleanup old sessions on init
    cleanupOldSessions();

    console.log('TCX Session: Backup system initialized');
  }

  /**
   * Stop auto-save (for cleanup)
   */
  function stopSessionBackup() {
    if (autoSaveTimer) {
      clearInterval(autoSaveTimer);
      autoSaveTimer = null;
    }
    if (captionDebounceTimer) {
      clearTimeout(captionDebounceTimer);
      captionDebounceTimer = null;
    }
    isInitialized = false;
  }

  /**
   * Debug function to check session status and caption counts
   */
  async function debugSessionStatus() {
    const sessionId = getCurrentSessionId();
    const uiCaptions = TeamsCaption.state?.captions?.length || 0;

    const storage = await safeStorageGet([STORAGE_KEY_SESSIONS, STORAGE_KEY_INDEX]);
    const sessions = storage[STORAGE_KEY_SESSIONS] || {};
    const session = sessions[sessionId];

    const storageCaptions = session?.captions?.length || 0;

    const status = {
      sessionId,
      uiCaptions,
      storageCaptions,
      difference: storageCaptions - uiCaptions,
      isStorageComplete: storageCaptions >= uiCaptions,
      sessionExists: !!session,
      exported: session?.exported || false,
      apiSent: session?.apiSent || false,
      lastUpdate: session?.lastUpdate || null,
      totalSessions: Object.keys(sessions).length
    };

    console.log('[TCX Session Debug]', status);
    return status;
  }

  // Export module
  TeamsCaption.SessionBackup = {
    init: initSessionBackup,
    stop: stopSessionBackup,
    save: saveCurrentSession,
    load: loadSession,
    list: listSessions,
    get: getSession,
    delete: deleteSession,
    markExported: markSessionExported,
    markApiSent: markSessionApiSent,
    cleanup: cleanupOldSessions,
    clearExported: clearExportedSessions,
    checkForRecovery: checkForRecovery,
    getCurrentSessionId: getCurrentSessionId,
    // NEW: Debug function
    debug: debugSessionStatus
  };

  // Expose debug globally for console access
  window.TCXSessionDebug = debugSessionStatus;

  console.log('TCX: Session Backup module loaded');
})();
