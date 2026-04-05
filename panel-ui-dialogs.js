// modules/panel-ui-dialogs.js - Gestisce i dialoghi e le interazioni utente
console.log("Teams Caption Extractor - Panel UI Dialogs Module Loading...");

(function() {
  // Verifica che il namespace TeamsCaption.PanelUI esista
  window.TeamsCaption = window.TeamsCaption || {};
  window.TeamsCaption.PanelUI = window.TeamsCaption.PanelUI || {};
  
  /**
   * Mostra il dialogo per aggiungere una nota in risposta a una didascalia
   */
  function showReplyNoteDialog(caption, isGroup = false) {
    console.log("Opening reply note dialog");
    const hasCaption = !!caption;
    
    // Chiudi eventuali dialoghi esistenti (FIX: with try-catch for teardown safety)
    const existingDialog = document.querySelector('[data-note-dialog]');
    if (existingDialog && existingDialog.parentNode) {
      try {
        existingDialog.parentNode.removeChild(existingDialog);
      } catch (e) {
        try { existingDialog.remove(); } catch (e2) { /* ignore */ }
      }
    }
    
    // Crea un overlay modal
    const modalOverlay = document.createElement('div');
    modalOverlay.setAttribute('data-note-dialog', 'true');
    modalOverlay.style.position = 'fixed';
    modalOverlay.style.top = '0';
    modalOverlay.style.left = '0';
    modalOverlay.style.width = '100%';
    modalOverlay.style.height = '100%';
    modalOverlay.style.backgroundColor = 'rgba(0, 0, 0, 0.5)';
    modalOverlay.style.display = 'flex';
    modalOverlay.style.alignItems = 'center';
    modalOverlay.style.justifyContent = 'center';
    modalOverlay.style.zIndex = '2147483647'; // z-index massimo
    
    // Funzione di chiusura universale (FIX: with try-catch for teardown safety)
    const closeDialog = () => {
      console.log("Closing dialog");
      try {
        if (escListener) {
          document.removeEventListener('keydown', escListener);
          escListener = null;
        }
        if (modalOverlay && modalOverlay.parentNode) {
          try {
            modalOverlay.parentNode.removeChild(modalOverlay);
          } catch (e) {
            try { modalOverlay.remove(); } catch (e2) { /* ignore */ }
          }
        }
      } catch (e) {
        console.warn('[TCX] Error closing dialog:', e.message);
      }
    };
    
    // Crea contenuto modal
    const modalContent = document.createElement('div');
    modalContent.style.backgroundColor = 'white';
    modalContent.style.borderRadius = '8px';
    modalContent.style.padding = '16px';
    modalContent.style.width = '400px';
    modalContent.style.maxWidth = '90%';
    modalContent.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.15)';
    modalContent.style.position = 'relative';
    
    // Pulsante chiudi
    const closeButton = document.createElement('button');
    closeButton.innerHTML = '&times;';
    closeButton.type = 'button';
    closeButton.style.position = 'absolute';
    closeButton.style.top = '8px';
    closeButton.style.right = '8px';
    closeButton.style.background = 'none';
    closeButton.style.border = 'none';
    closeButton.style.fontSize = '20px';
    closeButton.style.cursor = 'pointer';
    closeButton.style.color = '#777';
    closeButton.style.zIndex = '1';
    closeButton.style.width = '30px';
    closeButton.style.height = '30px';
    closeButton.style.display = 'flex';
    closeButton.style.alignItems = 'center';
    closeButton.style.justifyContent = 'center';
    
    closeButton.onclick = closeDialog;
    
    // Titolo modal
    const modalTitle = document.createElement('h3');
    modalTitle.textContent = hasCaption ? (isGroup ? 
      `Add note for ${caption.speaker}'s group` : 
      'Add note to this message') : 'Add note';
    modalTitle.style.margin = '0 0 12px 0';
    modalTitle.style.color = '#333';
    modalTitle.style.fontSize = '16px';
    modalTitle.style.paddingRight = '25px';
    
    // Container per il messaggio di contesto
    let contextContainer = null;
    if (hasCaption) {
      contextContainer = document.createElement('div');
      contextContainer.style.backgroundColor = '#f5f5f5';
      contextContainer.style.borderRadius = '4px';
      contextContainer.style.padding = '8px';
      contextContainer.style.marginBottom = '12px';
      contextContainer.style.fontSize = '13px';
      contextContainer.style.border = '1px solid #e0e0e0';
      
      // Info speaker e testo
      const speakerEl = document.createElement('div');
      speakerEl.textContent = caption.speaker;
      speakerEl.style.fontWeight = 'bold';
      speakerEl.style.color = '#0078d4';
      speakerEl.style.marginBottom = '2px';
      
      const textEl = document.createElement('div');
      textEl.textContent = caption.text;
      textEl.style.color = '#333';
      
      contextContainer.appendChild(speakerEl);
      contextContainer.appendChild(textEl);
    }
    
    // Textarea per la nota
    const textareaContainer = document.createElement('div');
    textareaContainer.style.marginBottom = '12px';
    
    const textarea = document.createElement('textarea');
    textarea.placeholder = 'Write your note here...';
    textarea.style.width = '100%';
    textarea.style.height = '100px';
    textarea.style.padding = '8px';
    textarea.style.borderRadius = '4px';
    textarea.style.border = '1px solid #ddd';
    textarea.style.fontSize = '14px';
    textarea.style.resize = 'vertical';
    textarea.style.boxSizing = 'border-box';
    
    textareaContainer.appendChild(textarea);
    
    // Container pulsanti
    const buttonContainer = document.createElement('div');
    buttonContainer.style.display = 'flex';
    buttonContainer.style.justifyContent = 'flex-end';
    buttonContainer.style.gap = '8px';
    
    // Pulsante Annulla
    const cancelButton = document.createElement('button');
    cancelButton.textContent = 'Cancel';
    cancelButton.type = 'button';
    cancelButton.style.padding = '6px 12px';
    cancelButton.style.border = '1px solid #ddd';
    cancelButton.style.borderRadius = '4px';
    cancelButton.style.backgroundColor = '#f5f5f5';
    cancelButton.style.color = '#333';
    cancelButton.style.fontSize = '14px';
    cancelButton.style.cursor = 'pointer';
    
    cancelButton.onclick = closeDialog;
    
    // Pulsante Salva
    const saveButton = document.createElement('button');
    saveButton.textContent = 'Save note';
    saveButton.type = 'button';
    saveButton.style.padding = '6px 12px';
    saveButton.style.border = 'none';
    saveButton.style.borderRadius = '4px';
    saveButton.style.backgroundColor = '#9c27b0';
    saveButton.style.color = 'white';
    saveButton.style.fontSize = '14px';
    saveButton.style.cursor = 'pointer';
    
    saveButton.onclick = () => {
      const noteText = textarea.value.trim();
      if (noteText) {
        console.log("Saving note:", noteText);
        // Crea una nuova nota con riferimento al messaggio
        const newNote = {
          id: TeamsCaption.DOMUtils.generateUniqueId(),
          text: noteText,
          timestamp: new Date().toISOString(),
          referencedCaption: hasCaption ? {
            id: caption.id,
            speaker: caption.speaker,
            text: caption.text,
            timestamp: caption.timestamp || null,
            isGroup: isGroup
          } : null
        };
        
        // Pubblica evento di nuova nota
        TeamsCaption.EventBus.publish('NOTE_ADDED', newNote);
        
        // Chiudi il modal
        closeDialog();
        
        // Mostra notifica
        TeamsCaption.DOMUtils.showNotification('Note saved!', 'success');
      } else {
        // Show error if text is empty
        textarea.style.borderColor = 'red';
        setTimeout(() => {
          textarea.style.borderColor = '#ddd';
        }, 2000);
      }
    };
    
    buttonContainer.appendChild(cancelButton);
    buttonContainer.appendChild(saveButton);
    
    // Assembla modal
    modalContent.appendChild(closeButton);
    modalContent.appendChild(modalTitle);
    if (contextContainer) {
      modalContent.appendChild(contextContainer);
    }
    modalContent.appendChild(textareaContainer);
    modalContent.appendChild(buttonContainer);
    
    modalOverlay.appendChild(modalContent);
    document.body.appendChild(modalOverlay);
    
    // Focus sulla textarea
    setTimeout(() => {
      textarea.focus();
    }, 100);
    
    // Event listener per chiusura con ESC
    let escListener = (e) => {
      if (e.key === 'Escape') {
        closeDialog();
      }
    };
    document.addEventListener('keydown', escListener);
    
    // Event listener per click fuori dal modal
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) {
        closeDialog();
      }
    });
  }
  
  // Esponi funzioni pubbliche
  TeamsCaption.PanelUI.showReplyNoteDialog = showReplyNoteDialog;
  
  // Inizializzazione
  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log("Teams Caption Extractor - Panel UI Dialogs Module Initialized");
  });
})();
