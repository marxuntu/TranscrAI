// modules/caption-manager.js - Gestisce la raccolta e manipolazione delle didascalie
console.log("Teams Caption Extractor - Caption Manager Loading...");

(function() {
  // API pubblica
  const CaptionManager = {
    handleCaptionDetected(caption) {
      if (!caption || !caption.text || !caption.speaker) return;
      
      // Controllo se la didascalia è un duplicato
      const isDuplicate = TeamsCaption.state.captions.some(c => 
        c.speaker === caption.speaker && 
        c.text === caption.text &&
        Math.abs(new Date(c.timestamp) - new Date(caption.timestamp)) < 1000
      );
      
      if (isDuplicate) return;
      
      // Aggiungi la didascalia alla collezione
      TeamsCaption.StateManager.addCaption(caption);
      
      // Aggiorna la visualizzazione se necessario
      if (!TeamsCaption.state.isMinimized) {
        TeamsCaption.EventBus.publish('UPDATE_DISPLAY');
      }
    },
    
    toggleHighlight(captionId) {
      if (!captionId) return;
      
      // Log di debug
      console.log(`Toggling highlight for caption ${captionId}`);
      
      // Trova la didascalia nello stato
      const caption = TeamsCaption.state.captions.find(c => c.id === captionId);
      if (!caption) {
        console.error(`Caption with ID ${captionId} not found in state`);
        return;
      }
      
      // Log dello stato attuale
      console.log(`Current highlight state: ${caption.isHighlight}`);
      
      // Aggiorna lo stato dell'highlight
      TeamsCaption.StateManager.toggleHighlight(captionId);
      
      // Feedback visivo
      const updatedCaption = TeamsCaption.state.captions.find(c => c.id === captionId);
      const isHighlighted = updatedCaption ? updatedCaption.isHighlight : false;
      
      console.log(`New highlight state: ${isHighlighted}`);
      
      TeamsCaption.DOMUtils.showNotification(
        isHighlighted ? 
          'Added to highlights' : 
          'Removed from highlights', 
        'success'
      );
      
      TeamsCaption.EventBus.publish('UPDATE_DISPLAY');
    },
    
    toggleTodo(captionId) {
      if (!captionId) return;
      
      // Log di debug
      console.log(`Toggling todo for caption ${captionId}`);
      
      // Trova la didascalia nello stato
      const caption = TeamsCaption.state.captions.find(c => c.id === captionId);
      if (!caption) {
        console.error(`Caption with ID ${captionId} not found in state`);
        return;
      }
      
      // Log dello stato attuale
      console.log(`Current todo state: ${caption.isTodo}`);
      
      // Aggiorna lo stato del todo
      TeamsCaption.StateManager.toggleTodo(captionId);
      
      // Feedback visivo
      const updatedCaption = TeamsCaption.state.captions.find(c => c.id === captionId);
      const isTodo = updatedCaption ? updatedCaption.isTodo : false;
      
      console.log(`New todo state: ${isTodo}`);
      
      TeamsCaption.DOMUtils.showNotification(
        isTodo ? 
          'Added to to-do list' : 
          'Removed from to-do list', 
        'success'
      );
      
      TeamsCaption.EventBus.publish('UPDATE_DISPLAY');
    },
    
    clearCaptions() {
      TeamsCaption.StateManager.clearCaptions();
      TeamsCaption.StateManager.updateState({
        screenshots: [],
        personalNotes: []
      });
      
      TeamsCaption.EventBus.publish('UPDATE_DISPLAY');
    },
    
    getCaptions() {
      return [...TeamsCaption.state.captions];
    },
    
    getHighlights() {
      return TeamsCaption.state.captions.filter(c => c.isHighlight);
    },
    
    getTodos() {
      return TeamsCaption.state.captions.filter(c => c.isTodo);
    }
  };
  
  // Esponi il modulo globalmente
  TeamsCaption.CaptionManager = CaptionManager;
  
  // Event listeners
  TeamsCaption.EventBus.subscribe('CAPTION_DETECTED', (caption) => {
    CaptionManager.handleCaptionDetected(caption);
  });
  
  TeamsCaption.EventBus.subscribe('TOGGLE_HIGHLIGHT', (captionId) => {
    CaptionManager.toggleHighlight(captionId);
  });
  
  TeamsCaption.EventBus.subscribe('TOGGLE_TODO', (captionId) => {
    CaptionManager.toggleTodo(captionId);
  });
  
  TeamsCaption.EventBus.subscribe('CLEAR_CAPTIONS', () => {
    CaptionManager.clearCaptions();
  });
  
  // Inizializzazione quando il core è pronto
  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log("Teams Caption Extractor - Caption Manager Initialized");
  });
})();