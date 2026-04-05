// modules/storage-module.js - Gestisce la persistenza locale
console.log("Teams Caption Extractor - Storage Module Loading...");

(function() {
  /**
   * Salva un elemento nel local storage
   * @param {string} key - Chiave di storage
   * @param {any} value - Valore da salvare
   * @returns {Promise} Promise risolta al termine del salvataggio
   */
  function saveItem(key, value) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
        { 
          action: 'saveItem',
          key: key,
          value: value
        },
        (response) => {
          if (response && response.success) {
            resolve(true);
          } else {
            reject(new Error('Failed to save item'));
          }
        }
      );
    });
  }
  
  /**
   * Recupera un elemento dal local storage
   * @param {string} key - Chiave di storage
   * @returns {Promise} Promise risolta con il valore recuperato
   */
  function getItem(key) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
        { 
          action: 'getItem',
          key: key
        },
        (response) => {
          if (response && response.success) {
            resolve(response.value);
          } else {
            reject(new Error('Failed to get item'));
          }
        }
      );
    });
  }
  
  /**
   * Carica le impostazioni utente
   * @returns {Promise} Promise risolta con le impostazioni caricate
   */
  function loadSettings() {
    return new Promise((resolve, reject) => {
      chrome.storage.local.get(
        [
          'defaultCustomer', 
          'defaultProject', 
          'fileFormat',
          'autoSave',
          'saveInterval',
          'baseSavePath',
          'theme',
          'groupBySpeaker'
        ], 
        (result) => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
            return;
          }
          
          resolve(result);
        }
      );
    });
  }
  
  /**
   * Imposta auto-save e relativo intervallo
   * @param {boolean} enabled - Se abilitare l'auto-save
   * @param {number} intervalMinutes - Intervallo in minuti
   */
  function setupAutoSave(enabled, intervalMinutes = 5) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.set(
        {
          'autoSave': enabled,
          'saveInterval': intervalMinutes
        },
        () => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
            return;
          }
          
          resolve(true);
        }
      );
    });
  }
  
  /**
   * Carica la cronologia delle trascrizioni
   * @returns {Promise} Promise risolta con la cronologia
   */
  function loadTranscriptHistory() {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
        { action: 'loadTranscripts' },
        (response) => {
          if (response && response.success) {
            resolve(response.transcripts);
          } else {
            reject(new Error(response ? response.error : 'Unknown error'));
          }
        }
      );
    });
  }
  
  // Esponi API pubblicamente
  const StorageModule = {
    saveItem,
    getItem,
    loadSettings,
    setupAutoSave,
    loadTranscriptHistory
  };
  
  // Esponi il modulo globalmente
  TeamsCaption.StorageModule = StorageModule;
  
  // Inizializzazione quando il core è pronto
  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log("Teams Caption Extractor - Storage Module Initialized");
    
    // Carica impostazioni iniziali
    loadSettings()
      .then(settings => {
        if (settings.defaultCustomer) {
          TeamsCaption.StateManager.setCustomerInfo(settings.defaultCustomer);
        }
        if (settings.defaultProject) {
          TeamsCaption.StateManager.setProjectInfo(settings.defaultProject);
        }
        if (settings.fileFormat) {
          TeamsCaption.StateManager.setFileFormat(settings.fileFormat);
        }
      })
      .catch(error => {
        console.error('Error loading settings:', error);
      });
  });
})();