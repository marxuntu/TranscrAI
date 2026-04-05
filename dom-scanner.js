// core/dom-scanner.js - ENHANCED REAL-TIME CAPTION UPDATES (v4.2.0)
console.log("Teams Caption Extractor - DOM Scanner ENHANCED REAL-TIME Loading...");

(function() {
  let isActive = false;
  let mutationObserver = null;
  let pollingInterval = null;
  let stabilityCheckInterval = null;
  let realTimeUpdateInterval = null;
  let chatPollingInterval = null;
  let captionDisappearanceInterval = null;
  
  // TRACCIAMENTO CAPTION CON STABILIT MIGLIORATA
  const captionTracking = new Map(); // element -> trackingData
  const processedFinalCaptions = new Set(); // Set di hash delle caption finali
  const realtimeUpdateQueue = new Set(); // Queue per aggiornamenti real-time
  
  // CONFIGURAZIONE OTTIMIZZATA PER REAL-TIME (v4.3.0 - PERFORMANCE FIX)
  const CONFIG = {
    POLLING_INTERVAL: 2000,     // Aumentato da 1500 a 2000 per ridurre CPU usage
    STABILITY_DELAY: 2500,
    STABILITY_CHECK_INTERVAL: 1500, // Aumentato da 800 a 1500
    REALTIME_UPDATE_INTERVAL: 500, // Aggiornamenti UI ogni 500ms
    CHAT_POLLING_INTERVAL: 5000,   // Aumentato da 3000 a 5000
    MIN_TEXT_LENGTH: 3,
    MAX_TEXT_LENGTH: 2000,
    CLEANUP_INTERVAL: 60000,    // Ridotto da 120000 a 60000 per cleanup più frequente
    IMMEDIATE_UPDATE_THRESHOLD: 10,
    CAPTION_DISAPPEAR_CHECK: 5000 // Aumentato a 5000ms
  };

  const MEETING_END_PHRASES = [
    'meeting ended',
    'call ended',
    'you left the meeting',
    'you left the call',
    'the meeting has ended',
    'the call has ended',
    'riunione terminata',
    'chiamata terminata',
    'hai lasciato la riunione',
    'hai lasciato la chiamata',
    'la riunione è terminata',
    'la chiamata è terminata'
  ];
  
  /**
   * GENERA HASH PER SPEAKER E TESTO
   */
  function generateHash(speaker, text) {
    const combined = `${speaker}:${text.trim()}`.toLowerCase();
    let hash = 0;
    for (let i = 0; i < combined.length; i++) {
      const char = combined.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  function extractSpeakerFromText(rawText) {
    if (!rawText) return { speaker: null, text: '' };
    const trimmed = rawText.trim();
    const match = trimmed.match(/^([^:]{1,40}):\s*(.+)$/);
    if (match) {
      return { speaker: match[1].trim(), text: match[2].trim() };
    }
    return { speaker: null, text: trimmed };
  }
  
  /**
   * FIX DEDUPLICAZIONE SEMPLICE - AGGIUNTO
   */
  function isLikelyDuplicateOrRevision(tracking) {
    if (!TeamsCaption.state.captions || TeamsCaption.state.captions.length === 0) return false;
    
    const recentCaptions = TeamsCaption.state.captions.slice(-3); // Solo ultimi 3
    const now = Date.now();
    
    for (const caption of recentCaptions) {
      if (caption.speaker !== tracking.speaker) continue;
      
      const timeDiff = now - new Date(caption.timestamp).getTime();
      if (timeDiff > 15000) continue; // Solo ultimi 15 secondi
      
      // Controllo similarit semplice
      const text1 = caption.text.toLowerCase().trim();
      const text2 = tracking.text.toLowerCase().trim();
      
      // Se identici o uno contiene l'altro per almeno 70%
      if (text1 === text2) return true;
      
      const shorter = text1.length < text2.length ? text1 : text2;
      const longer = text1.length >= text2.length ? text1 : text2;
      
      if (longer.includes(shorter) && shorter.length / longer.length > 0.7) {
        console.log(` Likely revision detected: "${caption.text}" -> "${tracking.text}"`);
        
        // Aggiorna il testo esistente invece di creare duplicato
        caption.text = tracking.text;
        caption.timestamp = new Date().toISOString();
        
        TeamsCaption.EventBus.publish('CAPTION_UPDATED', {
          index: TeamsCaption.state.captions.indexOf(caption),
          caption: caption,
          oldText: text1,
          isRevision: true
        });
        
        return true;
      }
    }
    
    return false;
  }
  
  /**
   * CONTROLLA SE UN TESTO  CONTINUAZIONE DI UN ALTRO
   */
  function isTextContinuation(oldText, newText) {
    if (!oldText || !newText) return false;
    
    // Il nuovo testo deve essere pi lungo
    if (newText.length <= oldText.length) return false;
    
    // Il nuovo testo deve iniziare con il vecchio (o contenerlo)
    const oldTrimmed = oldText.trim().toLowerCase();
    const newTrimmed = newText.trim().toLowerCase();
    
    return newTrimmed.startsWith(oldTrimmed) || newTrimmed.includes(oldTrimmed);
  }
  
  /**
   * CONTROLLA SE  UN AGGIORNAMENTO MINORE
   */
  function isMinorUpdate(oldText, newText) {
    if (!oldText || !newText) return false;
    
    const diff = Math.abs(newText.length - oldText.length);
    return diff <= CONFIG.IMMEDIATE_UPDATE_THRESHOLD && isTextContinuation(oldText, newText);
  }
  
  /**
   * VERIFICA SE ELEMENTO  PARTE DELL'ESTENSIONE
   */
  function isExtensionElement(element) {
    return element.closest('#teams-caption-extractor-panel') !== null ||
           element.closest('#caption-extractor-wrapper') !== null ||
           element.id === 'teams-caption-extractor-panel';
  }
  
  /**
   * TROVA LO SPEAKER PER UNA CAPTION
   */
  function findSpeakerForCaption(captionElement) {
    try {
      // STRATEGIA 1: Cerca nell'elemento padre per data-tid="author"
      let currentElement = captionElement;
      let attempts = 0;
      
      while (currentElement && attempts < 5) {
        const authorElement = currentElement.querySelector('[data-tid="author"]');
        if (authorElement && authorElement.textContent?.trim()) {
          const authorText = authorElement.textContent.trim();
          if (authorText.length > 1 && authorText.length < 100) {
            return authorText;
          }
        }

        const altAuthorElement = currentElement.querySelector('[data-tid="participant-name"], [data-tid="primary-name"], [data-tid="message-author-name"]');
        if (altAuthorElement && altAuthorElement.textContent?.trim()) {
          const altText = altAuthorElement.textContent.trim();
          if (altText.length > 1 && altText.length < 100) {
            return altText;
          }
        }
        
        currentElement = currentElement.parentElement;
        attempts++;
      }
      
      // STRATEGIA 2: Cerca nel container di messaggio
      const messageContainer = captionElement.closest('.fui-ChatMessageCompact');
      if (messageContainer) {
        const authorInContainer = messageContainer.querySelector('[data-tid="author"]');
        if (authorInContainer && authorInContainer.textContent?.trim()) {
          return authorInContainer.textContent.trim();
        }
      }
      
      return null;
    } catch (error) {
      console.error(' Error finding speaker:', error);
      return null;
    }
  }
  
  /**
   * SCANSIONA E TRACCIA LE CAPTION CORRENTI CON REAL-TIME
   */
  function scanAndTrackCaptionsRealTime() {
    if (!isActive) return;

    // CRITICAL FIX: Verify document is still valid before scanning
    if (!document || !document.body || !document.documentElement) {
      console.warn('[TCX] Document not ready, skipping scan');
      return;
    }

    try {
      const captionSelectors = [
        '[data-tid="closed-caption-text"]',
        '[data-tid="live-caption-text"]',
        '[data-tid="live-transcript-text"]',
        '[data-tid="subtitles-text"]',
        '[data-tid="subtitle-text"]',
        '[data-tid="caption-text"]'
      ];
      const captionElements = document.querySelectorAll(captionSelectors.join(','));
    
    captionElements.forEach((captionEl, index) => {
      try {
        // Salta elementi dell'estensione
        if (isExtensionElement(captionEl)) return;
        
        let captionText = captionEl.textContent?.trim();
        if (!captionText || 
            captionText.length < CONFIG.MIN_TEXT_LENGTH || 
            captionText.length > CONFIG.MAX_TEXT_LENGTH) {
          return;
        }
        
        let speaker = findSpeakerForCaption(captionEl);
        if (!speaker) {
          const extracted = extractSpeakerFromText(captionText);
          if (extracted.speaker) {
            speaker = extracted.speaker;
            captionText = extracted.text;
          }
        }
        if (!speaker) {
          speaker = 'Speaker';
        }
        
        const now = Date.now();
        
        // Controlla se stiamo gi tracciando questo elemento
        if (captionTracking.has(captionEl)) {
          const tracking = captionTracking.get(captionEl);
          
          // Se il testo  cambiato
          if (tracking.text !== captionText) {
            console.log(` Caption updated: "${tracking.text}" -> "${captionText}"`);
            
            // Se  un aggiornamento minore, processalo immediatamente
            if (isMinorUpdate(tracking.text, captionText)) {
              console.log(` Minor update detected, processing immediately`);
              processImmediateUpdate(tracking, captionText, speaker, now);
            } else {
              // Aggiorna i dati di tracking per aggiornamenti maggiori
              tracking.text = captionText;
              tracking.speaker = speaker;
              tracking.lastUpdate = now;
              tracking.isStable = false; // Reset stabilit
              captionTracking.set(captionEl, tracking);
            }
          }
        } else {
          // Nuovo elemento da tracciare
          console.log(` New caption tracked: ${speaker} -> "${captionText.substring(0, 50)}..."`);
          
          captionTracking.set(captionEl, {
            text: captionText,
            speaker: speaker,
            lastUpdate: now,
            firstSeen: now,
            isStable: false,
            element: captionEl
          });
        }
        
      } catch (error) {
        console.error(` Error processing caption element ${index}:`, error);
      }
    });

    // Pulisci elementi che non sono pi nel DOM
    cleanupStaleElements();

    } catch (error) {
      // CRITICAL FIX: Prevent errors from propagating and causing Teams issues
      console.warn('[TCX] Error in scanAndTrackCaptionsRealTime:', error.message);
    }
  }
  
  /**
   * PROCESSA AGGIORNAMENTO IMMEDIATO PER REAL-TIME
   */
  function processImmediateUpdate(tracking, newText, speaker, timestamp) {
    try {
      // Aggiorna tracking
      tracking.text = newText;
      tracking.speaker = speaker;
      tracking.lastUpdate = timestamp;
      tracking.isStable = false;
      
      // Trova caption esistente nello stato
      const existingCaptionIndex = findExistingCaptionToUpdate(tracking);
      
      if (existingCaptionIndex >= 0) {
        // Aggiorna caption esistente immediatamente
        const caption = TeamsCaption.state.captions[existingCaptionIndex];
        const oldText = caption.text;
        
        caption.text = newText;
        caption.timestamp = new Date(timestamp).toISOString();
        
        console.log(` Real-time update: "${oldText}" -> "${newText}"`);
        
        // Aggiungi alla queue per aggiornamento UI immediato
        realtimeUpdateQueue.add(existingCaptionIndex);
        
        // Notifica aggiornamento real-time
        TeamsCaption.EventBus.publish('CAPTION_UPDATED', {
          index: existingCaptionIndex,
          caption: caption,
          oldText: oldText,
          isRealTime: true
        });
      }
      
    } catch (error) {
      console.error(' Error in immediate update:', error);
    }
  }
  
  /**
   * CONTROLLA STABILIT DELLE CAPTION
   */
  function checkCaptionStability() {
    if (!isActive) return;

    // CRITICAL FIX: Verify document is still valid
    if (!document || !document.body || !document.documentElement) {
      console.warn('[TCX] Document not ready, skipping stability check');
      return;
    }

    try {
      const now = Date.now();
      let stableCount = 0;
    
    for (const [element, tracking] of captionTracking.entries()) {
      // Verifica se l'elemento  ancora nel DOM
      if (!document.body.contains(element)) {
        captionTracking.delete(element);
        continue;
      }
      
      // Controlla se  diventato stabile
      if (!tracking.isStable) {
        const timeSinceLastUpdate = now - tracking.lastUpdate;
        
        if (timeSinceLastUpdate >= CONFIG.STABILITY_DELAY) {
          // Verifica che il testo sia ancora lo stesso
          const currentText = element.textContent?.trim();
          
          if (currentText === tracking.text && currentText.length >= CONFIG.MIN_TEXT_LENGTH) {
            console.log(` Caption stable: ${tracking.speaker} -> "${tracking.text}"`);
            
            // Marca come stabile
            tracking.isStable = true;
            
            // Processa come caption finale
            processFinalCaption(tracking);
            stableCount++;
          }
        }
      }
    }

    if (stableCount > 0) {
      console.log(` Processed ${stableCount} stable captions`);
    }

    } catch (error) {
      // CRITICAL FIX: Prevent errors from propagating
      console.warn('[TCX] Error in checkCaptionStability:', error.message);
    }
  }
  
  /**
   * PROCESSA UNA CAPTION FINALE (STABILE) - MODIFICATA
   */
  function processFinalCaption(tracking) {
    try {
      // NUOVO: Controllo anti-duplicazione
      if (isLikelyDuplicateOrRevision(tracking)) {
        return; // Skip se  duplicato o revisione gi gestita
      }
      
      const hash = generateHash(tracking.speaker, tracking.text);
      
      // Evita duplicati
      if (processedFinalCaptions.has(hash)) {
        console.log(` Caption already processed: ${hash}`);
        return;
      }
      
      // Controlla se  un aggiornamento di una caption esistente
      const existingCaptionIndex = findExistingCaptionToUpdate(tracking);
      
      if (existingCaptionIndex >= 0) {
        // Aggiorna caption esistente
        updateExistingCaption(existingCaptionIndex, tracking);
      } else {
        // Crea nuova caption
        createNewCaption(tracking);
      }
      
      // Marca come processata
      processedFinalCaptions.add(hash);
      
    } catch (error) {
      console.error(' Error processing final caption:', error);
    }
  }
  
  /**
   * TROVA CAPTION ESISTENTE DA AGGIORNARE
   */
  function findExistingCaptionToUpdate(tracking) {
    if (!TeamsCaption.state.captions) return -1;
    
    // Cerca caption dello stesso speaker con testo simile (ma pi corto) negli ultimi 30 secondi
    const recentTimeLimit = Date.now() - 30000; // 30 secondi
    
    for (let i = TeamsCaption.state.captions.length - 1; i >= 0; i--) {
      const caption = TeamsCaption.state.captions[i];
      const captionTime = new Date(caption.timestamp).getTime();
      
      // Solo caption recenti dello stesso speaker
      if (captionTime < recentTimeLimit || caption.speaker !== tracking.speaker) {
        continue;
      }
      
      // Controlla se il nuovo testo  una continuazione del vecchio
      if (isTextContinuation(caption.text, tracking.text)) {
        console.log(` Found caption to update: "${caption.text}" -> "${tracking.text}"`);
        return i;
      }
    }
    
    return -1;
  }
  
  /**
   * AGGIORNA CAPTION ESISTENTE
   */
  function updateExistingCaption(index, tracking) {
    const caption = TeamsCaption.state.captions[index];
    const oldText = caption.text;
    
    // Aggiorna il testo con la versione completa
    caption.text = tracking.text;
    caption.timestamp = new Date().toISOString();
    
    console.log(` Caption updated: "${oldText}" -> "${tracking.text}"`);
    
    // Notifica aggiornamento specifico
    TeamsCaption.EventBus.publish('CAPTION_UPDATED', {
      index: index,
      caption: caption,
      oldText: oldText,
      isStable: true
    });
  }
  
  /**
   * CREA NUOVA CAPTION
   */
  function createNewCaption(tracking) {
    const caption = {
      id: `caption-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      speaker: tracking.speaker,
      text: tracking.text,
      timestamp: new Date().toISOString(),
      isHighlight: false,
      isTodo: false,
      isChat: false
    };

    // CRITICAL FIX: Usa StateManager.addCaption invece di push diretto
    // Questo assicura che gli eventi vengano pubblicati correttamente
    if (TeamsCaption.StateManager?.addCaption) {
      const result = TeamsCaption.StateManager.addCaption(caption);
      if (result) {
        console.log(` New caption created via StateManager: ${caption.speaker} -> "${caption.text}"`);
      }
    } else {
      // Fallback: aggiungi direttamente e pubblica eventi
      if (!TeamsCaption.state.captions) {
        TeamsCaption.state.captions = [];
      }
      TeamsCaption.state.captions.push(caption);

      // PERFORMANCE FIX: Limit UI captions array to prevent memory bloat
      // Full backup is handled by session-backup.js (saves to chrome.storage every 2 min + after each caption)
      const MAX_CAPTIONS = 300;
      if (TeamsCaption.state.captions.length > MAX_CAPTIONS) {
        const removed = TeamsCaption.state.captions.length - MAX_CAPTIONS;
        TeamsCaption.state.captions = TeamsCaption.state.captions.slice(-MAX_CAPTIONS);
        console.log(`[Performance] Trimmed ${removed} old UI captions, keeping ${MAX_CAPTIONS}`);
      }

      console.log(` New caption created (fallback): ${caption.speaker} -> "${caption.text}"`);

      // Notifica nuova caption
      TeamsCaption.EventBus.publish('NEW_CAPTION_ADDED', caption);
      // CRITICAL: Pubblica anche STATE_CHANGED per forzare aggiornamento UI
      TeamsCaption.EventBus.publish('STATE_CHANGED', TeamsCaption.state);
    }

    // CRITICAL FIX: Forza aggiornamento display direttamente
    setTimeout(() => {
      if (TeamsCaption.PanelUI?.updateCaptionDisplay) {
        TeamsCaption.PanelUI.updateCaptionDisplay();
      }
    }, 100);
  }
  
  /**
   * PULISCI ELEMENTI NON PI NEL DOM
   */
  function cleanupStaleElements() {
    let cleaned = 0;
    for (const [element] of captionTracking.entries()) {
      // CRITICAL FIX: Usa document.contains invece di document.body.contains
      // perché con hard dock gli elementi sono dentro tcx-dock-host
      if (!document.contains(element)) {
        captionTracking.delete(element);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      console.log(` Cleaned ${cleaned} stale caption elements`);
    }
  }
  
  /**
   * PROCESSO AGGIORNAMENTI REAL-TIME UI
   */
  function processRealTimeUIUpdates() {
    if (!isActive || realtimeUpdateQueue.size === 0) return;
    
    console.log(` Processing ${realtimeUpdateQueue.size} real-time UI updates`);
    
    // Notifica UI che ci sono aggiornamenti real-time pronti
    if (TeamsCaption.PanelUI && TeamsCaption.PanelUI.queueUpdate) {
      TeamsCaption.PanelUI.queueUpdate('REALTIME_UPDATE', Array.from(realtimeUpdateQueue));
    }
    
    // Svuota queue
    realtimeUpdateQueue.clear();
  }
  
  /**
   * PULIZIA PERIODICA
   */
  function performCleanup() {
    // PERFORMANCE FIX: Efficient cleanup of processedFinalCaptions
    const MAX_HASHES = 100;
    if (processedFinalCaptions.size > MAX_HASHES) {
      // Convert to array, keep only the last MAX_HASHES entries
      const hashArray = Array.from(processedFinalCaptions);
      const toRemove = hashArray.slice(0, hashArray.length - MAX_HASHES);
      toRemove.forEach(hash => processedFinalCaptions.delete(hash));
      console.log(`[Performance] Cleaned ${toRemove.length} old caption hashes, keeping ${MAX_HASHES}`);
    }

    // PERFORMANCE FIX: Cleanup stale captionTracking entries
    let cleanedTracking = 0;
    for (const [element] of captionTracking.entries()) {
      if (!document.contains(element)) {
        captionTracking.delete(element);
        cleanedTracking++;
      }
    }
    if (cleanedTracking > 0) {
      console.log(`[Performance] Cleaned ${cleanedTracking} stale tracking entries`);
    }
  }
  
  /**
   * INIZIALIZZA MUTATION OBSERVER OTTIMIZZATO (v4.3.0 - PERFORMANCE FIX)
   */
  let pendingScanTimeout = null;

  function initializeMutationObserver() {
    if (mutationObserver) {
      mutationObserver.disconnect();
    }

    mutationObserver = new MutationObserver((mutations) => {
      let shouldScan = false;

      // PERFORMANCE FIX: Only check childList mutations, skip characterData
      for (const mutation of mutations) {
        if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) {
              const hasCaptions = node.querySelector && node.querySelector('[data-tid="closed-caption-text"]');
              if (hasCaptions || node.getAttribute?.('data-tid') === 'closed-caption-text') {
                shouldScan = true;
                break;
              }
            }
          }
          if (shouldScan) break;
        }
      }

      if (shouldScan) {
        // PERFORMANCE FIX: Debounce scan to prevent multiple rapid calls
        if (pendingScanTimeout) {
          clearTimeout(pendingScanTimeout);
        }
        pendingScanTimeout = setTimeout(() => {
          pendingScanTimeout = null;
          if (isActive) {
            scanAndTrackCaptionsRealTime();
          }
        }, 300); // Debounce 300ms
      }
    });

    // PERFORMANCE FIX: Removed characterData: true (too aggressive)
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true
    });

    console.log(" Enhanced Real-time MutationObserver initialized (optimized)");
  }
  
  // API PUBBLICA MIGLIORATA
  const DOMScanner = {
    activate() {
      if (isActive) {
        console.log(" Scanner already active");
        return;
      }
      
      console.log(" ACTIVATING ENHANCED REAL-TIME DOM SCANNER");
      isActive = true;
      TeamsCaption.isActive = true;
      
      // Reset stato
      captionTracking.clear();
      processedFinalCaptions.clear();
      realtimeUpdateQueue.clear();
      
      if (TeamsCaption.state.captions) {
        TeamsCaption.state.captions = [];
      }
      
      // Inizializza sistemi
      initializeMutationObserver();
      
      // Prima scansione
      setTimeout(() => {
        scanAndTrackCaptionsRealTime();
      }, 1000);
      
      // Scansione periodica ottimizzata
      pollingInterval = setInterval(() => {
        if (isActive) {
          scanAndTrackCaptionsRealTime();
        }
      }, CONFIG.POLLING_INTERVAL);

      // Scansione chat (messaggi + trigger fine meeting)
      chatPollingInterval = setInterval(() => {
        if (isActive) {
          DOMScanner.scanChatMessages();
          scanMeetingEndedSystemMessage();
        }
      }, CONFIG.CHAT_POLLING_INTERVAL);
      
      // Controllo stabilit periodico
      stabilityCheckInterval = setInterval(() => {
        if (isActive) {
          checkCaptionStability();
        }
      }, CONFIG.STABILITY_CHECK_INTERVAL);
      
      // NUOVO: Processo aggiornamenti real-time UI
      realTimeUpdateInterval = setInterval(() => {
        if (isActive) {
          processRealTimeUIUpdates();
        }
      }, CONFIG.REALTIME_UPDATE_INTERVAL);
      
      // Cleanup periodico
      setInterval(() => {
        if (isActive) {
          performCleanup();
        }
      }, CONFIG.CLEANUP_INTERVAL);

      // NUOVO: Monitor per rilevare quando i caption spariscono (call finita)
      let captionMissingCount = 0;
      const CAPTION_MISSING_THRESHOLD = 5; // 5 check consecutivi senza caption = call finita
      captionDisappearanceInterval = setInterval(() => {
        if (!isActive) return;

        // CRITICAL FIX: Verify document is still valid
        if (!document || !document.body || !document.documentElement) {
          console.warn('[TCX] Document not ready, skipping caption disappearance check');
          return;
        }

        try {
          // Verifica se ci sono caption visibili
          const captionSelectors = [
            '[data-tid="closed-caption-text"]',
            '[data-tid="live-caption-text"]',
            '[data-tid="caption-text"]',
            '.ui-caption__text',
            '.captions-text'
          ];
          const hasCaptions = document.querySelector(captionSelectors.join(','));

        // Verifica anche se siamo ancora in una call
        const inCallIndicators = [
          '[data-tid="calling-unified-bar"]',
          '[data-tid="calling-screen"]',
          '[data-tid="call-controls"]',
          '.ts-calling-screen',
          '#video-call-container'
        ];
        const inCall = document.querySelector(inCallIndicators.join(','));

        if (!hasCaptions && !inCall && TeamsCaption.state.captions?.length > 0) {
          captionMissingCount++;
          console.log(`TCX: No captions detected (${captionMissingCount}/${CAPTION_MISSING_THRESHOLD})`);

          if (captionMissingCount >= CAPTION_MISSING_THRESHOLD) {
            console.log('TCX: Call appears to have ended (captions disappeared) - deactivating scanner');
            captionMissingCount = 0;

            // CRITICAL FIX: Deactivate scanner BEFORE publishing events
            // This ensures cleanup happens and SCANNER_DEACTIVATED event is published
            setTimeout(() => {
              if (isActive) {
                console.log('TCX: Deactivating scanner after caption disappearance');
                DOMScanner.deactivate();
                // Event SCANNER_DEACTIVATED is published by deactivate(), which triggers auto-workflow
              }
            }, 1000); // Small delay to avoid race conditions
          }
        } else {
          captionMissingCount = 0; // Reset se troviamo caption o siamo ancora in call
        }

        } catch (error) {
          // CRITICAL FIX: Prevent errors from propagating
          console.warn('[TCX] Error in caption disappearance check:', error.message);
          captionMissingCount = 0; // Reset on error
        }
      }, CONFIG.CAPTION_DISAPPEAR_CHECK); // Check ogni 5 secondi

      TeamsCaption.EventBus.publish('SCANNER_ACTIVATED');
      TeamsCaption.EventBus.publish('ACTIVATE');
      
      console.log(" Enhanced real-time scanner activated");
    },
    
    deactivate() {
      // FIX: Wrap deactivation in try-catch to prevent errors during shutdown
      try {
        console.log(" DEACTIVATING SCANNER");
        isActive = false;
        TeamsCaption.isActive = false;

        // FIX: Safely disconnect mutation observer
        try {
          if (mutationObserver) {
            mutationObserver.disconnect();
            mutationObserver = null;
          }
        } catch (e) {
          console.warn('[TCX] Error disconnecting MutationObserver:', e.message);
          mutationObserver = null;
        }

        // FIX: Safely clear all intervals
        const clearIntervalSafe = (interval, name) => {
          try {
            if (interval) {
              clearInterval(interval);
            }
          } catch (e) {
            console.warn(`[TCX] Error clearing ${name}:`, e.message);
          }
          return null;
        };

        pollingInterval = clearIntervalSafe(pollingInterval, 'pollingInterval');
        chatPollingInterval = clearIntervalSafe(chatPollingInterval, 'chatPollingInterval');
        stabilityCheckInterval = clearIntervalSafe(stabilityCheckInterval, 'stabilityCheckInterval');
        realTimeUpdateInterval = clearIntervalSafe(realTimeUpdateInterval, 'realTimeUpdateInterval');
        captionDisappearanceInterval = clearIntervalSafe(captionDisappearanceInterval, 'captionDisappearanceInterval');

        // FIX: Safely clear tracking data
        try {
          captionTracking.clear();
          processedFinalCaptions.clear();
          realtimeUpdateQueue.clear();
        } catch (e) {
          console.warn('[TCX] Error clearing tracking data:', e.message);
        }

        // FIX: Safely publish events (they might fail if extension context is invalidated)
        try {
          TeamsCaption.EventBus.publish('SCANNER_DEACTIVATED');
          TeamsCaption.EventBus.publish('DEACTIVATE');
        } catch (e) {
          console.warn('[TCX] Error publishing deactivation events:', e.message);
        }
      } catch (error) {
        console.warn('[TCX] Error during scanner deactivation:', error.message);
        // Ensure we mark as inactive even if there are errors
        isActive = false;
        TeamsCaption.isActive = false;
      }
    },
    
    isActive() {
      return isActive;
    },
    
    forceScan() {
      console.log(" FORCE SCAN");
      scanAndTrackCaptionsRealTime();
      checkCaptionStability();
      return captionTracking.size;
    },
    
    reset() {
      console.log(" RESET SCANNER");
      captionTracking.clear();
      processedFinalCaptions.clear();
      realtimeUpdateQueue.clear();
      
      if (TeamsCaption.state.captions) {
        TeamsCaption.state.captions = [];
      }
      
      TeamsCaption.EventBus.publish('CAPTIONS_CLEARED');
    },
    
    getStats() {
      return {
        isActive,
        trackedElements: captionTracking.size,
        processedHashes: processedFinalCaptions.size,
        stateCount: TeamsCaption.state.captions?.length || 0,
        realtimeQueue: realtimeUpdateQueue.size,
        mutationObserverActive: !!mutationObserver
      };
    },
    
    // Debug
    debugTrackedCaptions() {
      const tracked = [];
      for (const [element, tracking] of captionTracking.entries()) {
        tracked.push({
          speaker: tracking.speaker,
          text: tracking.text.substring(0, 100),
          isStable: tracking.isStable,
          age: Date.now() - tracking.lastUpdate
        });
      }
      return tracked;
    },
    
    // NUOVO: Scansione chat messages
    scanChatMessages() {
      if (!isActive) return 0;

      // CRITICAL FIX: Verify document is still valid
      if (!document || !document.body || !document.documentElement) {
        console.warn('[TCX] Document not ready, skipping chat scan');
        return 0;
      }

      try {
        console.log(" Scanning for chat messages");

        let found = 0;
        const chatSelectors = [
          '[data-tid="chat-pane"] .ui-chat__item',
          '.ts-message-list-item',
          '.ui-chat__message',
          '[data-tid="messageBodyContent"]'
        ];
      
      chatSelectors.forEach(selector => {
        const chatElements = document.querySelectorAll(selector);
        chatElements.forEach(chatEl => {
          try {
            // Trova speaker e testo
            const speakerEl = chatEl.querySelector('[data-tid="message-author-name"], .ui-chat__title, .message-author');
            const textEl = chatEl.querySelector('[data-tid="messageBodyContent"], .ui-chat__messagecontent, .message-body');
            
            if (speakerEl && textEl) {
              const speaker = speakerEl.textContent?.trim();
              const text = textEl.textContent?.trim();
              
              if (speaker && text && text.length > 3) {
                // Controlla se gi esiste
                const existingChat = TeamsCaption.state.captions.find(c => 
                  c.speaker === speaker && c.text === text && c.isChat
                );
                
                if (!existingChat) {
                  const chatCaption = {
                    id: `chat-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                    speaker: speaker,
                    text: text,
                    timestamp: new Date().toISOString(),
                    isHighlight: false,
                    isTodo: false,
                    isChat: true
                  };
                  
                  TeamsCaption.state.captions.push(chatCaption);
                  TeamsCaption.EventBus.publish('NEW_CAPTION_ADDED', chatCaption);
                  found++;
                  
                  console.log(` Chat message added: ${speaker} -> ${text.substring(0, 50)}...`);
                }
              }
            }
          } catch (error) {
            console.error('Error processing chat element:', error);
          }
        });
      });

      return found;

      } catch (error) {
        // CRITICAL FIX: Prevent errors from propagating
        console.warn('[TCX] Error in scanChatMessages:', error.message);
        return 0;
      }
    }
  };

  function isSystemMessageElement(element) {
    if (!element) return false;

    // If there's a clear message author, it's NOT a system message
    const author = element.querySelector('[data-tid="message-author-name"], .ui-chat__title, .message-author, [data-tid="chat-message-author"]');
    if (author && author.textContent?.trim()) {
      return false;
    }

    const className = `${element.className || ''}`.toLowerCase();
    const tid = `${element.getAttribute?.('data-tid') || ''}`.toLowerCase();
    const role = `${element.getAttribute?.('role') || ''}`.toLowerCase();

    // Check for system message indicators
    const isSystem = className.includes('system') ||
      className.includes('event') ||
      className.includes('notice') ||
      className.includes('status') ||
      className.includes('notification') ||
      tid.includes('system') ||
      tid.includes('event') ||
      tid.includes('meeting-ended') ||
      tid.includes('call-ended') ||
      role === 'status' ||
      role === 'alert';

    // Additional check: system messages usually have specific styling or structure
    // Teams FluentUI system messages often have 'fui-' prefix
    const hasFluentSystemClass = className.includes('fui-chatmessage--system') ||
      className.includes('fui-message--system');

    return isSystem || hasFluentSystemClass;
  }

  function extractDateLabelFromElement(element) {
    if (!element) return null;
    const text = element.textContent?.trim() || '';
    if (!text) return null;
    const lower = text.toLowerCase();
    if (lower.includes('today') || lower.includes('oggi') || lower.includes('yesterday') || lower.includes('ieri')) {
      return text;
    }
    if (/\b\d{1,2}[\/.-]\d{1,2}([\/.-]\d{2,4})?\b/.test(text)) {
      return text;
    }
    return null;
  }

  function findNearestDateLabel(element) {
    let node = element;
    while (node && node !== document.body) {
      let sibling = node.previousElementSibling;
      while (sibling) {
        const label = extractDateLabelFromElement(sibling);
        if (label) return label;
        sibling = sibling.previousElementSibling;
      }
      node = node.parentElement;
    }
    return null;
  }

  function parseDateLabel(label) {
    if (!label) return null;
    const lower = label.toLowerCase();
    if (lower.includes('yesterday') || lower.includes('ieri')) {
      return { isYesterday: true };
    }
    if (lower.includes('today') || lower.includes('oggi')) {
      return { date: new Date() };
    }
    const parsed = new Date(label);
    if (!Number.isNaN(parsed.getTime())) {
      return { date: parsed };
    }
    const match = label.match(/(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?/);
    if (match) {
      const day = parseInt(match[1], 10);
      const month = parseInt(match[2], 10) - 1;
      const year = match[3] ? parseInt(match[3], 10) : new Date().getFullYear();
      return { date: new Date(year, month, day) };
    }
    return null;
  }

  function toDateKey(date) {
    if (!date) return null;
    return date.toISOString().slice(0, 10);
  }

  function shouldTriggerAutoSendFromLabel(label) {
    // Safety check: must have captured captions to trigger auto-export
    const captionCount = TeamsCaption.state?.captions?.length || 0;
    if (captionCount < 2) {
      console.log('[AutoSend] Skipped: not enough captions captured:', captionCount);
      return { allow: false };
    }

    const parsed = parseDateLabel(label);
    if (parsed?.isYesterday) return { allow: false };
    if (parsed?.date) {
      const todayKey = toDateKey(new Date());
      const labelKey = toDateKey(parsed.date);
      return { allow: labelKey === todayKey, dateKey: labelKey };
    }
    // If no date label found, don't allow (safety default)
    console.log('[AutoSend] Skipped: no valid date label found');
    return { allow: false };
  }

  function scanMeetingEndedSystemMessage() {
    // FIX: Wrap in try-catch to prevent errors when meeting ends
    try {
      const pane = document.querySelector('[data-tid="chat-pane"]') || document.body;
      if (!pane) return;

      // FIX: Check if document is still valid
      if (!document.body || !document.documentElement) {
        console.log('[TCX] Document not ready, skipping meeting end scan');
        return;
      }

      const candidates = pane.querySelectorAll('[data-tid], .ts-message-list-item, .ui-chat__message, .ui-chat__item, [role="status"]');
      for (const candidate of candidates) {
        try {
          // FIX: Verify element is still in DOM
          if (!document.contains(candidate)) continue;

          const text = candidate.textContent?.trim() || '';
          if (!text) continue;
          const lower = text.toLowerCase();
          const matches = MEETING_END_PHRASES.some(phrase => lower.includes(phrase));
          if (!matches) continue;
          if (!isSystemMessageElement(candidate)) continue;

          const label = findNearestDateLabel(candidate);
          const decision = shouldTriggerAutoSendFromLabel(label);
          if (!decision.allow) return;

          const meetingId = TeamsCaption.getMeetingId?.() || 'unknown';
          const dateKey = decision.dateKey || toDateKey(new Date());
          const token = `${meetingId}:${dateKey}`;
          const lastToken = localStorage.getItem('tcx-last-auto-send-key') || '';
          if (lastToken === token) return;
          localStorage.setItem('tcx-last-auto-send-key', token);

          console.log('TCX: Meeting ended system message detected - deactivating scanner');

          // CRITICAL FIX: Deactivate scanner when meeting end is detected
          // This ensures SCANNER_DEACTIVATED event is published, triggering auto-workflow
          setTimeout(() => {
            if (isActive) {
              console.log('TCX: Deactivating scanner after meeting end message');
              DOMScanner.deactivate();
              // Event SCANNER_DEACTIVATED is published by deactivate(), which triggers auto-workflow
            }
          }, 1000); // Small delay to ensure message processing completes

          return;
        } catch (innerError) {
          // FIX: Silently continue if element processing fails
          console.warn('[TCX] Error processing candidate element:', innerError.message);
          continue;
        }
      }
    } catch (error) {
      // FIX: Prevent errors from propagating and causing Teams issues
      console.warn('[TCX] Error in scanMeetingEndedSystemMessage:', error.message);
    }
  }
  
  // Esponi globalmente
  TeamsCaption.DOMScanner = DOMScanner;
  
  // Debug API migliorata
  window.ScannerDebug = {
    scan: () => DOMScanner.forceScan(),
    stats: () => DOMScanner.getStats(),
    reset: () => DOMScanner.reset(),
    activate: () => DOMScanner.activate(),
    deactivate: () => DOMScanner.deactivate(),
    tracked: () => DOMScanner.debugTrackedCaptions(),
    chat: () => DOMScanner.scanChatMessages(),
    
    testFind: () => {
      const elements = document.querySelectorAll('[data-tid="closed-caption-text"]');
      console.log(`Found ${elements.length} caption elements:`);
      elements.forEach((el, i) => {
        const text = el.textContent?.substring(0, 50);
        const speaker = findSpeakerForCaption(el);
        console.log(`${i}: "${text}..." - Speaker: ${speaker}`);
      });
      return elements.length;
    },
    
    realtime: () => {
      console.log('Real-time queue:', Array.from(realtimeUpdateQueue));
      return realtimeUpdateQueue.size;
    }
  };
  
  // Event listeners
  TeamsCaption.EventBus.subscribe('ACTIVATE_SCANNER', () => {
    DOMScanner.activate();
  });
  
  TeamsCaption.EventBus.subscribe('DEACTIVATE_SCANNER', () => {
    DOMScanner.deactivate();
  });
  
  // Inizializzazione
  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log(" DOM Scanner ENHANCED REAL-TIME Initialized (v4.2.0)");
  });
  
  console.log(" ENHANCED REAL-TIME DOM SCANNER LOADED - Real-time updates with immediate feedback");
  
})();
