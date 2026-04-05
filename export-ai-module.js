onsole.log("Teams Caption Extractor - Export AI Core Module v2.0.0 Loading...");
(function() {
  // ========================================
  // CREA NAMESPACE PRINCIPALE SUBITO - PRIMA DI TUTTO
  // ========================================
  window.TeamsCaption = window.TeamsCaption || {};
  window.TeamsCaption.ExportAIModule = {};  // ← QUESTA È LA RIGA DA AGGIUNGERE

  // ========================================
  // CONTROLLO DIPENDENZE CRITICHE
  // ========================================
  if (!window.TeamsCaption?.EventBus) {
    console.error("❌ Export AI Core: Missing EventBus dependency");
    return;
  }
  if (!window.TeamsCaption?.DOMUtils) {
    console.error("❌ Export AI Core: Missing DOMUtils dependency");
    return;
  }

  let isProcessingAI = false;
  // ========================================
  // CONTROLLO DIPENDENZE
  // ========================================
  if (!window.TeamsCaption?.ExportAIModule) {
    console.error("❌ Export AI Dialog: Missing ExportAIModule namespace");
    return;
  }

  // ========================================
  // DIALOG CONFIGURAZIONE ANALISI AI
  // ========================================
  function showAnalysisDialog() {
    return new Promise((resolve) => {
      const overlay = createDialogOverlay();
      const dialog = createDialogContent();
      
      let selectedLang = 'it';
      let selectedType = null;

      // Setup event handlers
      setupLanguageButtons(dialog, (lang) => {
        selectedLang = lang;
        updateSelectedInfo(dialog, selectedLang, selectedType);
      });

      setupAnalysisButtons(dialog, (type) => {
        selectedType = type;
        // Auto-close dialog quando tipo selezionato
        document.body.removeChild(overlay);
        resolve({ type: selectedType, language: selectedLang });
      });

      setupCancelButton(dialog, () => {
        document.body.removeChild(overlay);
        resolve(null);
      });

      // Assemblaggio e mostra
      overlay.appendChild(dialog);
      document.body.appendChild(overlay);
      
      // Auto-select italiano
      const italianBtn = dialog.querySelector('.lang-btn[data-lang="it"]');
      if (italianBtn) italianBtn.click();
    });
  }

  // ========================================
  // CREAZIONE ELEMENTI UI
  // ========================================
  function createDialogOverlay() {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: fixed; 
      top: 0; 
      left: 0; 
      width: 100%; 
      height: 100%; 
      background: rgba(0,0,0,0.8); 
      z-index: 999999; 
      display: flex; 
      align-items: center; 
      justify-content: center; 
      padding: 20px;
    `;
    return overlay;
  }

  function createDialogContent() {
    const dialog = document.createElement('div');
    dialog.style.cssText = `
      background: white; 
      padding: 30px; 
      border-radius: 12px; 
      max-width: 650px; 
      width: 100%; 
      box-shadow: 0 8px 32px rgba(0,0,0,0.2);
    `;
    
    dialog.innerHTML = generateDialogHTML();
    return dialog;
  }

  function generateDialogHTML() {
    return `
      <h3 style="margin: 0 0 25px 0; color: #333; text-align: center; font-size: 20px;">
        🤖 Configurazione Export AI
      </h3>
      
      <!-- SELEZIONE LINGUA -->
      <div style="margin-bottom: 25px; padding: 20px; background: #f0f8ff; border-radius: 8px; border: 2px solid #4a90e2;">
        <label style="display: block; margin-bottom: 12px; font-weight: 700; font-size: 16px; color: #2c5aa0;">
          🌍 Seleziona Lingua Output:
        </label>
        <div style="display: flex; gap: 15px; justify-content: center;">
          <button class="lang-btn" data-lang="it" style="padding: 15px 25px; border: 3px solid #4a90e2; background: #e3f2fd; border-radius: 8px; cursor: pointer; font-size: 16px; font-weight: 600; transition: all 0.2s ease; min-width: 120px;">
            🇮🇹 Italiano
          </button>
          <button class="lang-btn" data-lang="en" style="padding: 15px 25px; border: 3px solid #ddd; background: #f5f5f5; border-radius: 8px; cursor: pointer; font-size: 16px; font-weight: 600; transition: all 0.2s ease; min-width: 120px;">
            🇺🇸 English
          </button>
        </div>
      </div>

      <!-- SELEZIONE TIPO ANALISI -->
      <div style="margin-bottom: 25px;">
        <label style="display: block; margin-bottom: 12px; font-weight: 600; font-size: 16px;">
          🎯 Tipo di Analisi:
        </label>
        <div style="display: grid; gap: 12px;">
          
          <button class="analysis-btn" data-type="change" style="padding: 15px; border: 2px solid #f39c12; background: #fff3cd; border-radius: 8px; cursor: pointer; text-align: left; transition: all 0.2s ease;">
            <strong style="font-size: 16px;">🔄 Change Management</strong><br>
            <small style="color: #666; font-size: 14px;">Stakeholder analysis, resistance management, adoption strategies</small>
          </button>
          
          <button class="analysis-btn" data-type="project" style="padding: 15px; border: 2px solid #3498db; background: #e3f2fd; border-radius: 8px; cursor: pointer; text-align: left; transition: all 0.2s ease;">
            <strong style="font-size: 16px;">📋 Project Management</strong><br>
            <small style="color: #666; font-size: 14px;">Milestones, risks, decisions, action items with owners</small>
          </button>
          
          <button class="analysis-btn" data-type="product" style="padding: 15px; border: 2px solid #e91e63; background: #fce4ec; border-radius: 8px; cursor: pointer; text-align: left; transition: all 0.2s ease;">
            <strong style="font-size: 16px;">🚀 Product Management</strong><br>
            <small style="color: #666; font-size: 14px;">User requirements, roadmap elements, feature prioritization</small>
          </button>
          
        </div>
      </div>

      <!-- FOOTER -->
      <div style="text-align: center; margin-top: 25px;">
        <button id="cancel-btn" style="padding: 12px 24px; background: #999; color: white; border: none; border-radius: 6px; margin-right: 15px; cursor: pointer; font-size: 14px;">
          Annulla
        </button>
        <span id="selected-info" style="font-size: 14px; color: #666; font-style: italic;">
          Seleziona lingua e tipo di analisi per continuare
        </span>
      </div>
    `;
  }

  // ========================================
  // EVENT HANDLERS
  // ========================================
  function setupLanguageButtons(dialog, onLanguageSelect) {
    dialog.querySelectorAll('.lang-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        // Reset tutti i pulsanti lingua
        dialog.querySelectorAll('.lang-btn').forEach(b => {
          b.style.border = '3px solid #ddd';
          b.style.background = '#f5f5f5';
        });
        
        // Attiva pulsante selezionato
        btn.style.border = '3px solid #4a90e2';
        btn.style.background = '#e3f2fd';
        
        const selectedLang = btn.getAttribute('data-lang');
        onLanguageSelect(selectedLang);
      });
    });
  }

  function setupAnalysisButtons(dialog, onAnalysisSelect) {
    dialog.querySelectorAll('.analysis-btn').forEach(btn => {
      // Hover effects
      btn.addEventListener('mouseover', () => {
        btn.style.transform = 'scale(1.02)';
        btn.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
      });
      
      btn.addEventListener('mouseout', () => {
        btn.style.transform = 'scale(1)';
        btn.style.boxShadow = 'none';
      });
      
      // Click handler
      btn.addEventListener('click', () => {
        const selectedType = btn.getAttribute('data-type');
        onAnalysisSelect(selectedType);
      });
    });
  }

  function setupCancelButton(dialog, onCancel) {
    const cancelBtn = dialog.querySelector('#cancel-btn');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', onCancel);
    }
  }

  function updateSelectedInfo(dialog, selectedLang, selectedType) {
    const info = dialog.querySelector('#selected-info');
    if (info) {
      const langText = selectedLang === 'it' ? 'Italiano' : 'English';
      info.textContent = `Lingua selezionata: ${langText}. Ora scegli il tipo di analisi.`;
      info.style.color = '#4a90e2';
      info.style.fontWeight = '600';
    }
  }

  // ========================================
  // DIALOG UTILITIES
  // ========================================
  function closeDialog(overlay) {
    if (overlay && overlay.parentNode) {
      document.body.removeChild(overlay);
    }
  }

  function showDialogError(message) {
    // Mostra errore nel dialog se necessario
    console.error('Dialog Error:', message);
  }

  // ========================================
  // ESPOSIZIONE API PUBBLICA
  // ========================================
  TeamsCaption.ExportAIModule.Dialog = {
    showAnalysisDialog,
    closeDialog,
    showDialogError
  };

  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log("✅ Export AI Dialog Module v1.0.0 Initialized");
  });

})();