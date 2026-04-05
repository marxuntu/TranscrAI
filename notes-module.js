// modules/notes-module.js - FIX DUPLICAZIONI COMPLETE (v3.4.0)
console.log("Teams Caption Extractor - Notes Module ZERO DUPLICATES Loading...");

(function() {
  // SISTEMA ANTI-DUPLICAZIONE ULTRA-RIGOROSO
  const noteProcessingLock = new Set(); // Blocca note in elaborazione
  const noteTextFingerprints = new Map(); // Testo -> hash per rilevare duplicati
  const noteCreationQueue = []; // Queue per serializzare creazione note
  let isProcessingQueue = false;
  
  /**
   * GENERA FINGERPRINT UNICO PER LA NOTA
   */
  function generateNoteFingerprint(noteText, referencedCaptionId = null) {
    const cleanText = noteText.trim().toLowerCase();
    const contextId = referencedCaptionId || 'general';
    return `${contextId}:${cleanText}`;
  }
  
  /**
   * CONTROLLO DUPLICATI ASSOLUTO
   */
  function isAbsoluteDuplicate(noteText, referencedCaptionId = null) {
    const fingerprint = generateNoteFingerprint(noteText, referencedCaptionId);
    
    // 1. Controllo processing lock
    if (noteProcessingLock.has(fingerprint)) {
      console.log(" Note gi in processing:", fingerprint);
      return true;
    }
    
    // 2. Controllo fingerprint cache
    if (noteTextFingerprints.has(fingerprint)) {
      const lastCreated = noteTextFingerprints.get(fingerprint);
      const timeDiff = Date.now() - lastCreated;
      
      if (timeDiff < 10000) { // 10 secondi
        console.log(" Duplicate fingerprint detected:", fingerprint);
        return true;
      }
    }
    
    // 3. Controllo stato esistente (controllo ESATTO)
    if (TeamsCaption.state.personalNotes && TeamsCaption.state.personalNotes.length > 0) {
      const exactMatch = TeamsCaption.state.personalNotes.find(note => {
        const noteFingerprint = generateNoteFingerprint(note.text, 
          note.referencedCaption ? note.referencedCaption.id : null);
        return noteFingerprint === fingerprint;
      });
      
      if (exactMatch) {
        console.log(" Exact match found in state:", fingerprint);
        return true;
      }
    }
    
    return false;
  }
  
  /**
   * ACQUISISCE LOCK PER NOTA
   */
  function acquireNoteLock(noteText, referencedCaptionId = null) {
    const fingerprint = generateNoteFingerprint(noteText, referencedCaptionId);
    
    if (noteProcessingLock.has(fingerprint)) {
      return null; // Lock gi acquisito
    }
    
    noteProcessingLock.add(fingerprint);
    
    // Auto-rilascio lock dopo 15 secondi di sicurezza
    setTimeout(() => {
      noteProcessingLock.delete(fingerprint);
      console.log(" Lock auto-released:", fingerprint);
    }, 15000);
    
    return fingerprint;
  }
  
  /**
   * RILASCIA LOCK NOTA
   */
  function releaseNoteLock(fingerprint) {
    if (fingerprint) {
      noteProcessingLock.delete(fingerprint);
      console.log(" Lock released:", fingerprint);
    }
  }
  
  /**
   * REGISTRA NOTA NEI SISTEMI ANTI-DUPLICAZIONE
   */
  function registerNoteCreation(noteText, referencedCaptionId = null) {
    const fingerprint = generateNoteFingerprint(noteText, referencedCaptionId);
    noteTextFingerprints.set(fingerprint, Date.now());
    
    // Pulizia automatica cache (mantieni solo le pi recenti)
    if (noteTextFingerprints.size > 50) {
      const entries = Array.from(noteTextFingerprints.entries());
      const cutoff = Date.now() - 600000; // 10 minuti
      
      entries.forEach(([key, timestamp]) => {
        if (timestamp < cutoff) {
          noteTextFingerprints.delete(key);
        }
      });
    }
    
    console.log(" Note registered:", fingerprint);
  }
  
  /**
   * PROCESSA QUEUE NOTE SEQUENZIALMENTE
   */
  async function processNoteQueue() {
    if (isProcessingQueue || noteCreationQueue.length === 0) {
      return;
    }
    
    isProcessingQueue = true;
    console.log(` Processing note queue: ${noteCreationQueue.length} items`);
    
    while (noteCreationQueue.length > 0) {
      const noteRequest = noteCreationQueue.shift();
      await processNoteRequestSafe(noteRequest);
      
      // Piccolo delay per evitare race conditions
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    
    isProcessingQueue = false;
  }
  
  /**
   * PROCESSA RICHIESTA NOTA IN MODO SICURO
   */
  async function processNoteRequestSafe(noteRequest) {
    try {
      const { noteData, resolve, reject } = noteRequest;
      
      // Validazione input
      if (!noteData || !noteData.text || typeof noteData.text !== 'string') {
        console.warn(" Invalid note data in queue");
        reject(new Error('Invalid note data'));
        return;
      }
      
      const noteText = noteData.text.trim();
      const referencedCaptionId = noteData.referencedCaption ? noteData.referencedCaption.id : null;
      
      // Controllo finale duplicati (potrebbero essere cambiate le cose)
      if (isAbsoluteDuplicate(noteText, referencedCaptionId)) {
        console.log(" Queue: Duplicate detected, skipping");
        reject(new Error('Duplicate note'));
        return;
      }
      
      // Acquisisci lock
      const lockFingerprint = acquireNoteLock(noteText, referencedCaptionId);
      if (!lockFingerprint) {
        console.log(" Queue: Failed to acquire lock");
        reject(new Error('Lock acquisition failed'));
        return;
      }
      
      try {
        // Crea nota completa
        const fullNote = {
          id: noteData.id || `note-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          text: noteText,
          timestamp: noteData.timestamp || new Date().toISOString(),
          referencedCaption: noteData.referencedCaption || null
        };
        
        console.log(" Creating note with ID:", fullNote.id);
        
        // Aggiungi allo stato
        if (!TeamsCaption.state.personalNotes) {
          TeamsCaption.state.personalNotes = [];
        }
        
        TeamsCaption.state.personalNotes.push(fullNote);
        
        // Registra creazione
        registerNoteCreation(noteText, referencedCaptionId);
        
        console.log(" Note successfully added to state");
        resolve(fullNote);
        
      } finally {
        // Rilascia sempre il lock
        releaseNoteLock(lockFingerprint);
      }
      
    } catch (error) {
      console.error(" Error in processNoteRequestSafe:", error);
      noteRequest.reject(error);
    }
  }
  
  /**
   * AGGIUNGI NOTA SENZA DUPLICAZIONI - API PUBBLICA
   */
  function addNoteSafe(noteData) {
    return new Promise((resolve, reject) => {
      try {
        console.log(" Adding note (queue-based):", noteData);
        
        // Validazione iniziale
        if (!noteData || !noteData.text || typeof noteData.text !== 'string') {
          console.warn(" Invalid note data provided");
          reject(new Error('Invalid note data'));
          return;
        }
        
        const noteText = noteData.text.trim();
        
        if (noteText.length < 1) {
          console.warn(" Note text too short");
          reject(new Error('Note text too short'));
          return;
        }
        
        const referencedCaptionId = noteData.referencedCaption ? noteData.referencedCaption.id : null;
        
        // Controllo duplicati IMMEDIATO
        if (isAbsoluteDuplicate(noteText, referencedCaptionId)) {
          console.log(" Immediate duplicate detected, rejecting");
          reject(new Error('Duplicate note detected'));
          return;
        }
        
        // Aggiungi alla queue per processing sicuro
        noteCreationQueue.push({
          noteData,
          resolve: (note) => {
            // Aggiorna UI
            setTimeout(() => {
              if (TeamsCaption.PanelUI && TeamsCaption.PanelUI.updateNotesDisplay) {
                TeamsCaption.PanelUI.updateNotesDisplay();
              }
              
              if (TeamsCaption.PanelUI && TeamsCaption.PanelUI.updateNoteIconsInCaptions) {
                TeamsCaption.PanelUI.updateNoteIconsInCaptions();
              }
            }, 100);
            
            resolve(note);
          },
          reject
        });
        
        // Avvia processing queue
        setTimeout(() => {
          processNoteQueue();
        }, 10);
        
      } catch (error) {
        console.error(" Error in addNoteSafe:", error);
        reject(error);
      }
    });
  }
  
  /**
   * ELIMINA NOTA SICURA
   */
  function deleteNoteSafe(noteId) {
    try {
      if (!noteId) {
        console.warn(" Invalid note ID for deletion");
        return false;
      }
      
      console.log(" Deleting note:", noteId);
      
      const noteToDelete = TeamsCaption.state.personalNotes?.find(n => n.id === noteId);
      if (noteToDelete) {
        // Rimuovi da fingerprints
        const fingerprint = generateNoteFingerprint(
          noteToDelete.text, 
          noteToDelete.referencedCaption ? noteToDelete.referencedCaption.id : null
        );
        noteTextFingerprints.delete(fingerprint);
        
        // Rimuovi eventuali lock
        noteProcessingLock.delete(fingerprint);
      }
      
      // Rimuovi dallo stato
      if (TeamsCaption.state.personalNotes) {
        const initialLength = TeamsCaption.state.personalNotes.length;
        TeamsCaption.state.personalNotes = TeamsCaption.state.personalNotes.filter(n => n.id !== noteId);
        
        const wasDeleted = TeamsCaption.state.personalNotes.length < initialLength;
        
        if (wasDeleted) {
          console.log(" Note deleted successfully");
          
          // Aggiorna UI
          setTimeout(() => {
            if (TeamsCaption.PanelUI && TeamsCaption.PanelUI.updateNotesDisplay) {
              TeamsCaption.PanelUI.updateNotesDisplay();
            }
            
            if (TeamsCaption.PanelUI && TeamsCaption.PanelUI.updateNoteIconsInCaptions) {
              TeamsCaption.PanelUI.updateNoteIconsInCaptions();
            }
          }, 100);
          
          return true;
        }
      }
      
      return false;
      
    } catch (error) {
      console.error(" Error in deleteNoteSafe:", error);
      return false;
    }
  }
  
  /**
   * PULISCE TUTTE LE NOTE
   */
  function clearAllNotes() {
    try {
      console.log(" Clearing all notes");
      
      // Pulisci cache e lock
      noteTextFingerprints.clear();
      noteProcessingLock.clear();
      noteCreationQueue.length = 0;
      
      // Pulisci stato
      TeamsCaption.state.personalNotes = [];
      
      // Aggiorna UI
      setTimeout(() => {
        if (TeamsCaption.PanelUI && TeamsCaption.PanelUI.updateNotesDisplay) {
          TeamsCaption.PanelUI.updateNotesDisplay();
        }
        
        if (TeamsCaption.PanelUI && TeamsCaption.PanelUI.updateNoteIconsInCaptions) {
          TeamsCaption.PanelUI.updateNoteIconsInCaptions();
        }
      }, 100);
      
      return true;
    } catch (error) {
      console.error(" Error clearing notes:", error);
      return false;
    }
  }
  
  /**
   * STATISTICHE NOTE
   */
  function getNotesStats() {
    const notes = TeamsCaption.state.personalNotes || [];
    const referencedNotes = notes.filter(n => n.referencedCaption);
    const generalNotes = notes.filter(n => !n.referencedCaption);
    
    return {
      total: notes.length,
      referenced: referencedNotes.length,
      general: generalNotes.length,
      fingerprints: noteTextFingerprints.size,
      locks: noteProcessingLock.size,
      queueSize: noteCreationQueue.length
    };
  }
  
  // API PUBBLICA
  const NotesModule = {
    addNote: addNoteSafe,
    deleteNote: deleteNoteSafe,
    clearAllNotes,
    getNotesStats,
    
    getNotes() {
      return [...(TeamsCaption.state.personalNotes || [])];
    },
    
    // Debug
    getDebugInfo() {
      return {
        fingerprints: Array.from(noteTextFingerprints.entries()),
        locks: Array.from(noteProcessingLock),
        queueLength: noteCreationQueue.length,
        isProcessing: isProcessingQueue
      };
    },
    
    // Force cleanup
    forceCleanup() {
      const cutoff = Date.now() - 300000; // 5 minuti
      
      for (const [key, timestamp] of noteTextFingerprints.entries()) {
        if (timestamp < cutoff) {
          noteTextFingerprints.delete(key);
        }
      }
      
      noteProcessingLock.clear();
      console.log(" Force cleanup completed");
    }
  };
  
  // Esponi globalmente
  TeamsCaption.NotesModule = NotesModule;
  
  // Debug API
  window.NotesDebug = {
    stats: () => getNotesStats(),
    debug: () => NotesModule.getDebugInfo(),
    clear: () => clearAllNotes(),
    cleanup: () => NotesModule.forceCleanup(),
    test: (text) => addNoteSafe({ text }),
    fingerprint: (text, ref) => generateNoteFingerprint(text, ref)
  };
  
  // EVENT LISTENERS CON PROTEZIONE DUPLICAZIONI
  let lastEventTime = 0;
  const EVENT_DEBOUNCE_MS = 500;
  
  function handleNoteEvent(eventData) {
    const now = Date.now();
    
    // Debounce eventi troppo ravvicinati
    if (now - lastEventTime < EVENT_DEBOUNCE_MS) {
      console.log(" Event debounced");
      return;
    }
    
    lastEventTime = now;
    
    // Processa evento
    if (typeof eventData === 'string') {
      // Testo semplice
      addNoteSafe({ text: eventData })
        .then(() => {
          TeamsCaption.DOMUtils.showNotification('Nota aggiunta', 'success');
        })
        .catch((error) => {
          console.log(" Note not added:", error.message);
          if (!error.message.includes('Duplicate')) {
            TeamsCaption.DOMUtils.showNotification('Errore aggiungendo nota', 'error');
          }
        });
    } else if (eventData && typeof eventData === 'object') {
      // Oggetto nota completo
      addNoteSafe(eventData)
        .then(() => {
          TeamsCaption.DOMUtils.showNotification('Nota aggiunta', 'success');
        })
        .catch((error) => {
          console.log(" Note not added:", error.message);
          if (!error.message.includes('Duplicate')) {
            TeamsCaption.DOMUtils.showNotification('Errore aggiungendo nota', 'error');
          }
        });
    }
  }
  
  TeamsCaption.EventBus.subscribe('NOTE_ADDED', handleNoteEvent);
  
  TeamsCaption.EventBus.subscribe('NOTE_DELETED', (noteId) => {
    const success = deleteNoteSafe(noteId);
    if (success) {
      TeamsCaption.DOMUtils.showNotification('Nota eliminata', 'info');
    }
  });
  
  TeamsCaption.EventBus.subscribe('CLEAR_NOTES', () => {
    clearAllNotes();
    TeamsCaption.DOMUtils.showNotification('Tutte le note eliminate', 'info');
  });
  
  // Pulizia periodica
  setInterval(() => {
    NotesModule.forceCleanup();
  }, 300000); // Ogni 5 minuti
  
  // Inizializzazione
  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log(" Notes Module ZERO DUPLICATES Initialized (v3.4.0)");
    
    setTimeout(() => {
      console.log(" Initial notes stats:", getNotesStats());
    }, 2000);
  });
  
  console.log(" Notes Module ZERO DUPLICATES loaded - Queue-based processing with absolute duplicate protection");
  
})();