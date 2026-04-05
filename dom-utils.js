// utils/dom-utils.js - Utility per manipolazione DOM (Versione 3.0.1)
console.log("Teams Caption Extractor - DOM Utils Loading...");

(function() {
  // Utility per generare ID unici
  function generateUniqueId() {
    return Date.now().toString(36) + Math.random().toString(36).substring(2);
  }
  
  // Utility per rilevare la piattaforma meeting
  function detectMeetingPlatform(url) {
    if (url.includes('teams.microsoft.com')) return 'Microsoft Teams';
    return 'Unknown Platform';
  }
  
  // Utility per estrarre l'ID meeting dall'URL
  function extractMeetingId(url) {
    if (url.includes('teams.microsoft.com')) {
      const match = url.match(/teams\.microsoft\.com\/.*\/([a-zA-Z0-9\-_]+)/i);
      return match ? match[1] : '';
    }
    return generateUniqueId();
  }
  
  // Utility per mostrare notifiche all'utente - Z-INDEX RIDOTTO per non coprire errori
  function showNotification(message, type = 'info') {
    // Rimuovi notifiche esistenti (FIX: with try-catch for safety)
    const existingNotifications = document.querySelectorAll('.teams-caption-notification');
    existingNotifications.forEach(notification => {
      try { notification.remove(); } catch (e) { /* ignore */ }
    });
    
    const notification = document.createElement('div');
    notification.className = 'teams-caption-notification';
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 8px 12px;
      border-radius: 4px;
      color: white;
      font-size: 12px;
      max-width: 280px;
      z-index: 50000;
      box-shadow: 0 2px 10px rgba(0,0,0,0.2);
      animation: fadeIn 0.3s, fadeOut 0.3s 2.7s;
    `;
    
    if (type === 'success') {
      notification.style.backgroundColor = '#0f9d58';
    } else if (type === 'error') {
      notification.style.backgroundColor = '#db4437';
    } else {
      notification.style.backgroundColor = '#4285f4';
    }
    
    notification.textContent = message;
    
    const style = document.createElement('style');
    style.textContent = `
      @keyframes fadeIn {
        from { opacity: 0; transform: translateY(-20px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes fadeOut {
        from { opacity: 1; transform: translateY(0); }
        to { opacity: 0; transform: translateY(-20px); }
      }
    `;
    document.head.appendChild(style);
    
    document.body.appendChild(notification);

    setTimeout(() => {
      try { notification.remove(); } catch (e) { /* ignore */ }
    }, 3000);
  }
  
  // Funzione per verificare se il pannello è visibile
  function verifyPanelVisibility() {
    setTimeout(() => {
      const panel = document.getElementById('teams-caption-extractor-panel');
      if (!panel) {
        console.warn("Panel still not visible after activation, forcing re-integration");
        TeamsCaption.EventBus.publish('STATE_CHANGED');
      } else {
        console.log("Panel verification successful");
      }
    }, 3000);
  }
  
  function injectStyles() {
    const style = document.createElement('style');
    style.id = 'teams-caption-extractor-global-styles';
    style.textContent = `
      /* Stili generali per il pannello - Z-INDEX RIDOTTO per non coprire errori */
      #teams-caption-extractor-panel {
        font-family: 'Bahnschrift', 'Trebuchet MS', sans-serif;
        z-index: 10000 !important;
        visibility: visible !important;
        opacity: 1 !important;
        pointer-events: auto !important;
      }
      
      /* Stili per elementi di transcript con maggiore specificità */
      #teams-caption-extractor-panel .transcript-entry {
        transition: all 0.2s ease;
      }
      
      #teams-caption-extractor-panel .transcript-entry.highlight {
        border-left-color: #0ea5a4 !important;
        border-left-width: 3px !important;
        background-color: rgba(14, 165, 164, 0.12) !important;
      }
      
      #teams-caption-extractor-panel .transcript-entry.todo {
        border-left-color: #2457d6 !important;
        border-left-width: 3px !important;
        background-color: rgba(36, 87, 214, 0.12) !important;
      }
      
      #teams-caption-extractor-panel .transcript-entry.highlight-todo {
        border-left-color: #0ea5a4 !important;
        border-left-width: 3px !important;
        border-right-color: #2457d6 !important;
        border-right-width: 3px !important;
      }
      
      #teams-caption-extractor-panel .transcript-paragraph {
        position: relative;
      }
      
      #teams-caption-extractor-panel .transcript-paragraph .highlight-btn,
      #teams-caption-extractor-panel .transcript-paragraph .todo-btn {
        opacity: 0.9;
      }
      
      /* Stili per paragrafi highlight e todo */
      #teams-caption-extractor-panel .transcript-paragraph[data-highlighted="true"] {
        background-color: rgba(14, 165, 164, 0.12) !important;
        border-left: 2px solid #0ea5a4 !important;
        padding-left: 4px !important;
      }
      
      #teams-caption-extractor-panel .transcript-paragraph[data-todo="true"] {
        background-color: rgba(36, 87, 214, 0.12) !important;
        border-left: 2px solid #2457d6 !important;
        padding-left: 4px !important;
      }
      
      /* Stile per resize notes */
      .notes-resizing {
        transition: none !important;
        user-select: none !important;
      }

      #resize-overlay {
        background: transparent;
      }
      
      /* Fix per resize e UI */
      #notes-container {
        height: 200px;
        min-height: 35px;
        transition: height 0.2s ease;
      }
      
      /* Fix per spazio non utilizzato */
      body.with-caption-extractor {
        overflow-x: hidden;
      }
      
      /* Fix per eventi mouse pannello - Z-INDEX RIDOTTO */
      #caption-extractor-wrapper, #teams-caption-extractor-panel {
        z-index: 10000 !important;
      }

      /* Stili forzati per visibilità ma Z-INDEX RAGIONEVOLE */
      #teams-caption-extractor-panel {
        visibility: visible !important;
        display: flex !important;
        opacity: 1 !important;
        z-index: 10000 !important;
        pointer-events: auto !important;
      }
    `;
    
    document.head.appendChild(style);
    
    // Aggiungi classe al body per altri stili
    document.body.classList.add('with-caption-extractor');
  }
    
  // Assicura che il pannello rimanga visibile
  function ensurePanelVisibility() {
    setInterval(() => {
      const shouldKeepPanelAlive = TeamsCaption.isActive || TeamsCaption.state?._meetingEnded;
      if (!shouldKeepPanelAlive) return;

      const panel = document.getElementById('teams-caption-extractor-panel');
      if (!panel) {
        console.log("WATCHDOG: Panel missing, rebuilding");
        TeamsCaption.EventBus.publish('STATE_CHANGED');
        return;
      }

      const isMinimized = panel.classList.contains('minimized') || TeamsCaption.state?.isMinimized;
      if (!isMinimized) {
        const rect = panel.getBoundingClientRect();
        const isHidden = panel.style.display === 'none' || panel.style.visibility === 'hidden';
        const isZeroSize = rect.width === 0 || rect.height === 0;
        if (isHidden || isZeroSize) {
          console.log("WATCHDOG: Panel not visible, fixing visibility");
          panel.style.display = 'flex';
          panel.style.visibility = 'visible';
          panel.style.opacity = '1';
          panel.style.zIndex = '10000';
        }
      } else {
        return;
      }

      const actionsContainer = panel.querySelector('.tcx-actions');
      if (actionsContainer && actionsContainer.dataset?.tab && actionsContainer.dataset.tab !== 'transcript') {
        return;
      }

      const container = document.getElementById('captions-container');
      if (!container) {
        console.log("WATCHDOG: Captions container missing, rebuilding panel");
        TeamsCaption.EventBus.publish('STATE_CHANGED');
        return;
      }

      if (TeamsCaption.state.captions && TeamsCaption.state.captions.length > 0) {
        const captionElements = container.querySelectorAll(
          '.caption-text, .transcript-paragraph, .transcript-entry, [data-caption-id]'
        );
        if (captionElements.length === 0) {
          console.log("WATCHDOG: No caption elements found despite having captions in state, forcing update");
          TeamsCaption.EventBus.publish('UPDATE_DISPLAY');
        } else if (captionElements.length < TeamsCaption.state.captions.length) {
          console.log(`WATCHDOG: Missing captions (displayed: ${captionElements.length}, state: ${TeamsCaption.state.captions.length}), forcing update`);
          TeamsCaption.EventBus.publish('UPDATE_DISPLAY');
        }
      }
    }, 3000);
  }

  ensurePanelVisibility();
    
  // Controlla e ripara elementi mancanti
  function checkAndRepairUI() {
    setInterval(() => {
      const panel = document.getElementById('teams-caption-extractor-panel');
      const wrapper = document.getElementById('caption-extractor-wrapper');
      
      const shouldKeepPanelAlive = TeamsCaption.isActive || TeamsCaption.state?._meetingEnded;
      if (shouldKeepPanelAlive && (!panel || !wrapper)) {
        console.log("Panel missing, reactivating...");
        TeamsCaption.EventBus.publish('STATE_CHANGED');
      }
    }, 5000);
  }
  
  // Esponi utility pubblicamente
  const DOMUtils = {
    generateUniqueId,
    detectMeetingPlatform,
    extractMeetingId,
    showNotification,
    injectStyles,
    verifyPanelVisibility,
    checkAndRepairUI
  };
  
  TeamsCaption.DOMUtils = DOMUtils;
  
  // Inizializzazione
  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log("Teams Caption Extractor - DOM Utils Initialized (v3.0.1)");
    injectStyles();
    checkAndRepairUI();
  });
  
  TeamsCaption.EventBus.subscribe('ACTIVATE_SCANNER', () => {
    verifyPanelVisibility();
  });
})();
