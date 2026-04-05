// utils/formatting-utils.js - Utility per la formattazione di testo e date
console.log("Teams Caption Extractor - Formatting Utils Loading...");

(function() {
  /**
   * Formatta una data in formato italiano
   * @param {Date|string} date - Data da formattare
   * @returns {string} - Data formattata
   */
  function formatItalianDateTime(date) {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    
    const options = {
      timeZone: 'Europe/Rome',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    };
    
    return new Intl.DateTimeFormat('it-IT', options).format(dateObj);
  }
  
  /**
   * Formatta una durata in ore e minuti
   * @param {number} durationMs - Durata in millisecondi
   * @returns {string} - Durata formattata
   */
  function formatDuration(durationMs) {
    const minutes = Math.floor(durationMs / 60000);
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  }
  
  /**
   * Calcola la durata di un meeting dalle didascalie
   * @param {Array} captions - Array di didascalie
   * @returns {string} - Durata formattata
   */
  function calculateMeetingDuration(captions) {
    if (!captions || captions.length < 2) {
      return "N/A";
    }
    
    const firstTime = new Date(captions[0].timestamp);
    const lastTime = new Date(captions[captions.length - 1].timestamp);
    const durationMs = lastTime - firstTime;
    
    return formatDuration(durationMs);
  }
  
  /**
   * Sanitizza un testo per uso in nomi file
   * @param {string} text - Testo da sanitizzare
   * @returns {string} - Testo sanitizzato
   */
  function sanitizeForFilename(text) {
    if (!text) return 'Untitled';
    return text.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Untitled';
  }
  
  /**
   * Estrae informazioni di @menzione e date da un testo
   * @param {string} text - Testo da analizzare
   * @returns {Object} - Oggetto con informazioni estratte
   */
  function extractMetaFromText(text) {
    const result = {
      assignee: null,
      dueDate: null
    };
    
    // Estrae @name
    const assigneeMatch = text.match(/@([a-zA-Z0-9]+)/);
    if (assigneeMatch) {
      result.assignee = assigneeMatch[1];
    }
    
    // Estrae date in formato dd/mm/yyyy
    const dateMatch = text.match(/(0[1-9]|[12][0-9]|3[01])[- /.](0[1-9]|1[012])[- /.](19|20)\d\d/);
    if (dateMatch) {
      result.dueDate = dateMatch[0];
    }
    
    return result;
  }
  
  // Espone utility pubblicamente
  const FormattingUtils = {
    formatItalianDateTime,
    formatDuration,
    calculateMeetingDuration,
    sanitizeForFilename,
    extractMetaFromText
  };
  
  TeamsCaption.FormattingUtils = FormattingUtils;
  
  // Inizializzazione
  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log("Teams Caption Extractor - Formatting Utils Initialized");
  });
})();