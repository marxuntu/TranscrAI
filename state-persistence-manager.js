// core/state-persistence-manager.js - GESTIONE PERSISTENZA STATI (v3.2.0)
console.log("Teams Caption Extractor - State Persistence Manager Loading...");

(function() {
  // Cache per stati persistenti
  const persistentStates = new Map();
  const uiStates = new Map();
  
  /**
   * SALVA STATI HIGHLIGHT/TODO/NOTE IN MODO PERSISTENTE
   */
  function saveUIStates() {
    if (!TeamsCaption.state.captions) return;
    
    const stateData = {
      highlights: {},
      todos: {},
      notes: TeamsCaption.state.personalNotes || [],
      timestamp: Date.now()
    };
    
    // Salva stati highlight e todo per ogni caption
    TeamsCaption.state.captions.forEach(caption => {
      if (caption.isHighlight) {
        stateData.highlights[caption.id] = {
          speaker: caption.speaker,
          text: caption.text.substring(0, 100), // Prime 100 char per identificazione
          timestamp: caption.timestamp
        };
      }
      
      if (caption.isTodo) {
        stateData.todos[caption.id] = {
          speaker: caption.speaker,
          text: caption.text.substring(0, 100),
          timestamp: caption.timestamp
        };
      }
    });
    
    // Salva in localStorage con chiave meeting
    const meetingKey = getMeetingKey();
    localStorage.setItem(`teams-caption-states-${meetingKey}`, JSON.stringify(stateData));
    
    console.log(`💾 UI States saved for meeting: ${meetingKey}`, {
      highlights: Object.keys(stateData.highlights).length,
      todos: Object.keys(stateData.todos).length,
      notes: stateData.notes.length
    });
  }
  
  /**
   * CARICA STATI SALVATI E LI APPLICA
   */
  function loadUIStates() {
    const meetingKey = getMeetingKey();
    const saved = localStorage.getItem(`teams-caption-states-${meetingKey}`);
    
    if (!saved) {
      console.log("📄 No saved UI states found");
      return;
    }
    
    try {
      const stateData = JSON.parse(saved);
      console.log("📥 Loading UI states:", {
        highlights: Object.keys(stateData.highlights || {}).length,
        todos: Object.keys(stateData.todos || {}).length,
        notes: (stateData.notes || []).length
      });
      
      // Applica stati alle caption esistenti
      if (TeamsCaption.state.captions) {
        TeamsCaption.state.captions.forEach(caption => {
          // Ripristina highlight
          if (stateData.highlights && stateData.highlights[caption.id]) {
            caption.isHighlight = true;
            console.log(`⭐ Restored highlight for: ${caption.speaker}`);
          }
          
          // Ripristina todo
          if (stateData.todos && stateData.todos[caption.id]) {
            caption.isTodo = true;
            console.log(`✅ Restored todo for: ${caption.speaker}`);
          }
        });
      }
      
      // Ripristina note personali
      if (stateData.notes && Array.isArray(stateData.notes)) {
        TeamsCaption.state.personalNotes = stateData.notes;
        console.log(`📝 Restored ${stateData.notes.length} personal notes`);
      }
      
      // Forza aggiornamento UI
      setTimeout(() => {
        TeamsCaption.EventBus.publish('STATES_RESTORED');
      }, 500);
      
    } catch (error) {
      console.error("❌ Error loading UI states:", error);
    }
  }
  
  /**
   * GENERA CHIAVE UNIVOCA PER IL MEETING
   */
  function getMeetingKey() {
    // Usa URL del meeting o titolo personalizzato o data
    const url = window.location.href;
    const title = TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle?.() || '';
    const today = new Date().toISOString().split('T')[0];
    
    // Estrai ID meeting dall'URL se possibile
    const urlMatch = url.match(/\/([a-zA-Z0-9\-_]{20,})/);
    const meetingId = urlMatch ? urlMatch[1] : '';
    
    // Combina elementi per creare chiave stabile
    const keyParts = [
      meetingId || title.substring(0, 20) || 'meeting',
      today
    ].filter(Boolean);
    
    return keyParts.join('-').replace(/[^\w\-]/g, '');
  }
  
  /**
   * APPLICA STATI A CAPTION SPECIFICA (per nuove caption)
   */
  function applyStatestoCaption(caption) {
    const meetingKey = getMeetingKey();
    const saved = localStorage.getItem(`teams-caption-states-${meetingKey}`);
    
    if (!saved) return caption;
    
    try {
      const stateData = JSON.parse(saved);
      
      // Controlla se questa caption dovrebbe essere highlighted/todo
      // basandosi su speaker e contenuto simile
      const similarHighlight = Object.values(stateData.highlights || {}).find(h => 
        h.speaker === caption.speaker && 
        (h.text === caption.text.substring(0, 100) || 
         caption.text.includes(h.text.substring(0, 50)))
      );
      
      const similarTodo = Object.values(stateData.todos || {}).find(t => 
        t.speaker === caption.speaker && 
        (t.text === caption.text.substring(0, 100) || 
         caption.text.includes(t.text.substring(0, 50)))
      );
      
      if (similarHighlight) {
        caption.isHighlight = true;
        console.log(`⭐ Auto-applied highlight to new caption: ${caption.speaker}`);
      }
      
      if (similarTodo) {
        caption.isTodo = true;
        console.log(`✅ Auto-applied todo to new caption: ${caption.speaker}`);
      }
      
    } catch (error) {
      console.error("❌ Error applying states to caption:", error);
    }
    
    return caption;
  }
  
  /**
   * GESTISCE IL CAMBIO DI DIMENSIONI DEL PANNELLO
   */
  function handlePanelResize() {
    console.log("📐 Panel resize detected, preserving states");
    
    // Salva gli stati attuali prima del resize
    saveUIStates();
    
    // Dopo un breve ritardo, ricarica e applica gli stati
    setTimeout(() => {
      loadUIStates();
      
      // Forza re-render con stati preservati
      if (TeamsCaption.PanelUI && TeamsCaption.PanelUI.updateCaptionDisplay) {
        TeamsCaption.PanelUI.updateCaptionDisplay();
      }
      
      if (TeamsCaption.PanelUI && TeamsCaption.PanelUI.updateNotesDisplay) {
        TeamsCaption.PanelUI.updateNotesDisplay();
      }
      
    }, 300);
  }
  
  /**
   * SINCRONIZZA STATI QUANDO CAMBIANO
   */
  function syncStatesOnChange() {
    // Salva automaticamente quando gli stati cambiano
    saveUIStates();
  }
  
  /**
   * PULIZIA STATI VECCHI
   */
  function cleanupOldStates() {
    const keys = Object.keys(localStorage);
    const stateKeys = keys.filter(key => key.startsWith('teams-caption-states-'));
    const cutoff = Date.now() - (7 * 24 * 60 * 60 * 1000); // 7 giorni
    
    let cleaned = 0;
    stateKeys.forEach(key => {
      try {
        const data = JSON.parse(localStorage.getItem(key));
        if (data.timestamp && data.timestamp < cutoff) {
          localStorage.removeItem(key);
          cleaned++;
        }
      } catch (e) {
        // Rimuovi stati corrotti
        localStorage.removeItem(key);
        cleaned++;
      }
    });
    
    if (cleaned > 0) {
      console.log(`🧹 Cleaned ${cleaned} old state entries`);
    }
  }
  
  // API pubblica
  const StatePersistenceManager = {
    saveUIStates,
    loadUIStates,
    applyStatestoCaption,
    handlePanelResize,
    syncStatesOnChange,
    cleanupOldStates,
    getMeetingKey,
    
    // Utility per debug
    getStoredStates() {
      const meetingKey = getMeetingKey();
      const saved = localStorage.getItem(`teams-caption-states-${meetingKey}`);
      return saved ? JSON.parse(saved) : null;
    },
    
    clearStates() {
      const meetingKey = getMeetingKey();
      localStorage.removeItem(`teams-caption-states-${meetingKey}`);
      console.log("🗑️ States cleared for current meeting");
    }
  };
  
  // Esponi globalmente
  TeamsCaption.StatePersistenceManager = StatePersistenceManager;
  
  // Debug API
  window.StatesPersistenceDebug = {
    save: () => StatePersistenceManager.saveUIStates(),
    load: () => StatePersistenceManager.loadUIStates(),
    get: () => StatePersistenceManager.getStoredStates(),
    clear: () => StatePersistenceManager.clearStates(),
    key: () => StatePersistenceManager.getMeetingKey()
  };
  
  // Event listeners
  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log("✅ State Persistence Manager Initialized (v3.2.0)");
    
    // Carica stati salvati all'avvio
    setTimeout(() => {
      loadUIStates();
      cleanupOldStates();
    }, 2000);
  });
  
  // Salva stati quando cambiano
  TeamsCaption.EventBus.subscribe('TOGGLE_HIGHLIGHT', () => {
    setTimeout(syncStatesOnChange, 100);
  });
  
  TeamsCaption.EventBus.subscribe('TOGGLE_TODO', () => {
    setTimeout(syncStatesOnChange, 100);
  });
  
  TeamsCaption.EventBus.subscribe('NOTE_ADDED', () => {
    setTimeout(syncStatesOnChange, 100);
  });
  
  TeamsCaption.EventBus.subscribe('NOTE_DELETED', () => {
    setTimeout(syncStatesOnChange, 100);
  });
  
  // Gestisci resize pannello
  TeamsCaption.EventBus.subscribe('STATE_CHANGED', (state) => {
    if (state && ('isMinimized' in state || 'isExpanded' in state)) {
      handlePanelResize();
    }
  });
  
  // Salva periodicamente
  setInterval(() => {
    if (TeamsCaption.isActive) {
      saveUIStates();
    }
  }, 30000); // Ogni 30 secondi
  
  console.log("💾 State Persistence Manager loaded");
  
})();