// modules/chatgpt-module.js - INTEGRAZIONE CHATGPT COMPLETA (v4.0.0)
console.log("Teams Caption Extractor - ChatGPT Module ENHANCED Loading...");

(function() {
  // Stato dell'elaborazione AI
  let isProcessingAI = false;
  let lastAIOutput = null;
  let aiProcessingStartTime = null;

/**
 * APRE PANNELLO CHATGPT FULLSCREEN CON COPY BUTTON - VERSIONE COMPLETA
 */
function openChatGPTIntegrationEnhanced() {
  // FIX: Crea overlay fullscreen invece che nel pannello
  const modalOverlay = document.createElement('div');
  modalOverlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-color: rgba(0, 0, 0, 0.85);
    z-index: 999999;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    box-sizing: border-box;
  `;
  
  // Crea contenuto modal
  const modalContent = document.createElement('div');
  modalContent.style.cssText = `
    width: 90%;
    max-width: 600px;
    backgroundColor: white;
    border-radius: 12px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
    padding: 25px;
    max-height: 85vh;
    overflow-y: auto;
    position: relative;
  `;
  
  // Header modal
  const modalHeader = document.createElement('div');
  modalHeader.style.cssText = `
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
  `;
  
  const modalTitle = document.createElement('h3');
  modalTitle.textContent = 'AI Analysis with ChatGPT';
  modalTitle.style.cssText = `
    margin: 0;
    font-size: 18px;
    color: #10a37f;
    font-weight: 600;
  `;
  
  const closeButton = document.createElement('button');
  closeButton.innerHTML = '&times;';
  closeButton.style.cssText = `
    background: none;
    border: none;
    font-size: 24px;
    cursor: pointer;
    color: #666;
    padding: 0 8px;
    border-radius: 4px;
    transition: background-color 0.2s;
  `;
  
  closeButton.addEventListener('click', () => {
    try {
      if (modalOverlay && document.body.contains(modalOverlay)) {
        document.body.removeChild(modalOverlay);
      }
    } catch (e) {
      try { modalOverlay?.remove?.(); } catch (e2) { /* ignore */ }
    }
  });
  
  closeButton.addEventListener('mouseover', () => {
    closeButton.style.backgroundColor = '#f0f0f0';
  });
  
  closeButton.addEventListener('mouseout', () => {
    closeButton.style.backgroundColor = 'transparent';
  });
  
  modalHeader.appendChild(modalTitle);
  modalHeader.appendChild(closeButton);
  
  // Form principale
  const form = document.createElement('div');
  
  // Sezione statistiche meeting
  const statsSection = document.createElement('div');
  statsSection.style.cssText = `
    margin-bottom: 20px;
    padding: 15px;
    background-color: #f8f9fa;
    border-radius: 8px;
    border: 1px solid #e9ecef;
  `;
  
  const statsTitle = document.createElement('h4');
  statsTitle.textContent = 'Meeting Overview';
  statsTitle.style.cssText = `
    margin: 0 0 10px 0;
    font-size: 14px;
    color: #495057;
    font-weight: 600;
  `;
  
  const statsGrid = document.createElement('div');
  statsGrid.style.cssText = `
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    gap: 10px;
    font-size: 12px;
  `;
  
  const stats = getTranscriptStats();
  const statsItems = [
    { label: 'Messages', value: stats.totalMessages, icon: '💬' },
    { label: 'Highlights', value: stats.highlights, icon: '⭐' },
    { label: 'To-Dos', value: stats.todos, icon: '✅' },
    { label: 'Notes', value: stats.notes, icon: '📝' },
    { label: 'Screenshots', value: stats.screenshots, icon: '📷' },
    { label: 'Duration', value: stats.duration, icon: '⏱️' }
  ];
  
  statsItems.forEach(item => {
    const statItem = document.createElement('div');
    statItem.style.cssText = `
      text-align: center;
      padding: 8px;
      background-color: white;
      border-radius: 4px;
      border: 1px solid #dee2e6;
    `;
    
    statItem.innerHTML = `
      <div style="font-size: 16px; margin-bottom: 2px;">${item.icon}</div>
      <div style="font-weight: 600; color: #495057;">${item.value}</div>
      <div style="color: #6c757d; font-size: 11px;">${item.label}</div>
    `;
    
    statsGrid.appendChild(statItem);
  });
  
  statsSection.appendChild(statsTitle);
  statsSection.appendChild(statsGrid);
  form.appendChild(statsSection);
  
  // Selezione tipo di analisi
  const typeSection = document.createElement('div');
  typeSection.style.marginBottom = '20px';
  
  const typeLabel = document.createElement('label');
  typeLabel.textContent = 'Analysis Type:';
  typeLabel.style.cssText = `
    display: block;
    margin-bottom: 8px;
    font-weight: 600;
    color: #333;
  `;
  
  const typeSelect = document.createElement('select');
  typeSelect.id = 'analysis-type-select';
  typeSelect.style.cssText = `
    width: 100%;
    padding: 10px;
    margin-bottom: 8px;
    border-radius: 6px;
    border: 2px solid #e0e0e0;
    font-size: 14px;
    background-color: white;
    transition: border-color 0.2s;
  `;
  
  typeSelect.addEventListener('focus', () => {
    typeSelect.style.borderColor = '#10a37f';
  });
  
  typeSelect.addEventListener('blur', () => {
    typeSelect.style.borderColor = '#e0e0e0';
  });
  
  const typeOptions = [
    { value: 'change', text: '🔄 Change Management Analysis', desc: 'Focus on stakeholder perspectives, resistance, and adoption strategies' },
    { value: 'project', text: '📋 Project Management Analysis', desc: 'Identify milestones, risks, decisions, and action items' },
    { value: 'product', text: '🚀 Product Management Analysis', desc: 'Extract user requirements, features, and roadmap elements' },
    { value: 'general', text: '💼 General Business Analysis', desc: 'Comprehensive analysis for general business meetings' }
  ];
  
  typeOptions.forEach(option => {
    const optionEl = document.createElement('option');
    optionEl.value = option.value;
    optionEl.textContent = option.text;
    typeSelect.appendChild(optionEl);
  });
  
  const typeDescription = document.createElement('div');
  typeDescription.style.cssText = `
    font-size: 12px;
    color: #666;
    font-style: italic;
    margin-top: 4px;
  `;
  typeDescription.textContent = typeOptions[0].desc;
  
  typeSelect.addEventListener('change', () => {
    const selectedOption = typeOptions.find(opt => opt.value === typeSelect.value);
    typeDescription.textContent = selectedOption ? selectedOption.desc : '';
  });
  
  typeSection.appendChild(typeLabel);
  typeSection.appendChild(typeSelect);
  typeSection.appendChild(typeDescription);
  form.appendChild(typeSection);
  
  // Selezione lingua
  const langSection = document.createElement('div');
  langSection.style.marginBottom = '20px';
  
  const langLabel = document.createElement('label');
  langLabel.textContent = 'Output Language:';
  langLabel.style.cssText = `
    display: block;
    margin-bottom: 8px;
    font-weight: 600;
    color: #333;
  `;
  
  const langSelect = document.createElement('select');
  langSelect.id = 'language-select';
  langSelect.style.cssText = `
    width: 100%;
    padding: 10px;
    border-radius: 6px;
    border: 2px solid #e0e0e0;
    font-size: 14px;
    background-color: white;
    transition: border-color 0.2s;
  `;
  
  langSelect.addEventListener('focus', () => {
    langSelect.style.borderColor = '#10a37f';
  });
  
  langSelect.addEventListener('blur', () => {
    langSelect.style.borderColor = '#e0e0e0';
  });
  
  const langOptions = [
    { value: 'it', text: '🇮🇹 Italian' },
    { value: 'en', text: '🇺🇸 English' },
    { value: 'both', text: '🌍 Both (Italian + English)' }
  ];
  
  langOptions.forEach(option => {
    const optionEl = document.createElement('option');
    optionEl.value = option.value;
    optionEl.textContent = option.text;
    langSelect.appendChild(optionEl);
  });
  
  langSection.appendChild(langLabel);
  langSection.appendChild(langSelect);
  form.appendChild(langSection);
  
  // Opzioni avanzate
  const advancedSection = document.createElement('div');
  advancedSection.style.marginBottom = '20px';
  
  const advancedTitle = document.createElement('h4');
  advancedTitle.textContent = 'Advanced Options';
  advancedTitle.style.cssText = `
    margin: 0 0 12px 0;
    font-size: 14px;
    color: #495057;
    font-weight: 600;
  `;
  
  const optionsGrid = document.createElement('div');
  optionsGrid.style.cssText = `
    display: grid;
    gap: 10px;
  `;
  
  // Include Screenshots
  const screenshotsOption = document.createElement('div');
  screenshotsOption.style.cssText = `
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px;
    background-color: #f8f9fa;
    border-radius: 6px;
    border: 1px solid #e9ecef;
  `;
  
  const screenshotsCheckbox = document.createElement('input');
  screenshotsCheckbox.type = 'checkbox';
  screenshotsCheckbox.id = 'include-screenshots-check';
  screenshotsCheckbox.checked = true;
  screenshotsCheckbox.style.cssText = `
    margin-top: 2px;
    transform: scale(1.2);
  `;
  
  const screenshotsTextContainer = document.createElement('div');
  screenshotsTextContainer.style.flex = '1';
  
  const screenshotsLabel = document.createElement('label');
  screenshotsLabel.htmlFor = 'include-screenshots-check';
  screenshotsLabel.textContent = 'Include Screenshot Context';
  screenshotsLabel.style.cssText = `
    font-weight: 500;
    color: #495057;
    cursor: pointer;
    display: block;
    margin-bottom: 2px;
  `;
  
  const screenshotsDesc = document.createElement('div');
  screenshotsDesc.textContent = 'Add screenshot timing and context to analysis';
  screenshotsDesc.style.cssText = `
    font-size: 11px;
    color: #6c757d;
    line-height: 1.3;
  `;
  
  screenshotsTextContainer.appendChild(screenshotsLabel);
  screenshotsTextContainer.appendChild(screenshotsDesc);
  screenshotsOption.appendChild(screenshotsCheckbox);
  screenshotsOption.appendChild(screenshotsTextContainer);
  
  // Include Notes
  const notesOption = document.createElement('div');
  notesOption.style.cssText = `
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px;
    background-color: #f8f9fa;
    border-radius: 6px;
    border: 1px solid #e9ecef;
  `;
  
  const notesCheckbox = document.createElement('input');
  notesCheckbox.type = 'checkbox';
  notesCheckbox.id = 'include-notes-check';
  notesCheckbox.checked = true;
  notesCheckbox.style.cssText = `
    margin-top: 2px;
    transform: scale(1.2);
  `;
  
  const notesTextContainer = document.createElement('div');
  notesTextContainer.style.flex = '1';
  
  const notesLabel = document.createElement('label');
  notesLabel.htmlFor = 'include-notes-check';
  notesLabel.textContent = 'Include Personal Notes';
  notesLabel.style.cssText = `
    font-weight: 500;
    color: #495057;
    cursor: pointer;
    display: block;
    margin-bottom: 2px;
  `;
  
  const notesDesc = document.createElement('div');
  notesDesc.textContent = 'Include manually added notes in the analysis';
  notesDesc.style.cssText = `
    font-size: 11px;
    color: #6c757d;
    line-height: 1.3;
  `;
  
  notesTextContainer.appendChild(notesLabel);
  notesTextContainer.appendChild(notesDesc);
  notesOption.appendChild(notesCheckbox);
  notesOption.appendChild(notesTextContainer);
  
  optionsGrid.appendChild(screenshotsOption);
  optionsGrid.appendChild(notesOption);
  
  advancedSection.appendChild(advancedTitle);
  advancedSection.appendChild(optionsGrid);
  form.appendChild(advancedSection);
  
  // Sezione import/output
  const outputSection = document.createElement('div');
  outputSection.id = 'import-section';
  outputSection.style.cssText = `
    margin-top: 20px;
    display: none;
  `;
  
  const outputTitle = document.createElement('h4');
  outputTitle.textContent = 'Import ChatGPT Output';
  outputTitle.style.cssText = `
    margin: 0 0 12px 0;
    font-size: 14px;
    color: #495057;
    font-weight: 600;
  `;
  
  const outputDescription = document.createElement('p');
  outputDescription.textContent = 'Paste the complete ChatGPT response here. The system will automatically parse and integrate it.';
  outputDescription.style.cssText = `
    font-size: 12px;
    color: #6c757d;
    margin: 0 0 10px 0;
    line-height: 1.4;
  `;
  
  const textarea = document.createElement('textarea');
  textarea.id = 'import-textarea';
  textarea.placeholder = 'Paste ChatGPT output here...';
  textarea.style.cssText = `
    width: 100%;
    height: 180px;
    padding: 12px;
    border-radius: 6px;
    border: 2px solid #e0e0e0;
    font-size: 13px;
    resize: vertical;
    font-family: monospace;
    line-height: 1.4;
    transition: border-color 0.2s;
  `;
  
  textarea.addEventListener('focus', () => {
    textarea.style.borderColor = '#10a37f';
  });
  
  textarea.addEventListener('blur', () => {
    textarea.style.borderColor = '#e0e0e0';
  });
  
  outputSection.appendChild(outputTitle);
  outputSection.appendChild(outputDescription);
  outputSection.appendChild(textarea);
  form.appendChild(outputSection);
  
  // Container pulsanti - FIX: Aggiungi Copy button
  const buttonContainer = document.createElement('div');
  buttonContainer.style.cssText = `
    display: flex;
    justify-content: space-between;
    margin-top: 25px;
    gap: 12px;
  `;
  
  // FIX: NUOVO - Pulsante Copy for ChatGPT
  const copyButton = document.createElement('button');
  copyButton.textContent = '📋 Copy for ChatGPT';
  copyButton.style.cssText = `
    padding: 12px 20px;
    background-color: #FF6B35;
    color: white;
    border: none;
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
    font-weight: 600;
    flex: 1;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    transition: all 0.2s ease;
  `;
  
  copyButton.addEventListener('mouseover', () => {
    copyButton.style.backgroundColor = '#E55A2B';
    copyButton.style.transform = 'translateY(-1px)';
    copyButton.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.15)';
  });
  
  copyButton.addEventListener('mouseout', () => {
    copyButton.style.backgroundColor = '#FF6B35';
    copyButton.style.transform = 'translateY(0)';
    copyButton.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.1)';
  });
  
  copyButton.addEventListener('click', () => {
    const analysisType = typeSelect.value;
    const language = langSelect.value;
    const includeScreenshots = screenshotsCheckbox.checked;
    const includeNotes = notesCheckbox.checked;
    
    // Genera il prompt usando la funzione esistente
    const meetingData = extractMeetingDataForAI();
    meetingData.analysisType = analysisType;
    
    const prompt = buildStructuredPrompt(analysisType, {
      meetingTitle: meetingData.title,
      transcriptText: meetingData.transcriptText,
      highlightSection: meetingData.highlights.length > 0 ? 
        meetingData.highlights.map(h => `• ${h.speaker}: ${h.text}`).join('\n') : 'None marked',
      todoSection: meetingData.todos.length > 0 ? 
        meetingData.todos.map(t => `• ${t.speaker}: ${t.text}`).join('\n') : 'None marked',
      notesSection: includeNotes && meetingData.notes.length > 0 ? 
        meetingData.notes.map(n => `• ${n.text}${n.referencedCaption ? ` (ref: ${n.referencedCaption.speaker})` : ''}`).join('\n') : 'None added',
      screenshotSection: includeScreenshots && meetingData.screenshots.length > 0 ? 
        meetingData.screenshots.map((s, i) => {
          const time = new Date(s.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
          return `• Screenshot ${i + 1} at ${time}${s.context ? `: ${s.context.substring(0, 100)}...` : ''}`;
        }).join('\n') : 'None captured',
      stats: meetingData.stats
    });
    
    // Aggiungi istruzioni sulla lingua
    let finalPrompt = prompt;
    if (language === 'it') {
      finalPrompt += `\n\nIMPORTANT: Please write the entire analysis in Italian.`;
    } else if (language === 'both') {
      finalPrompt += `\n\nIMPORTANT: Please provide the analysis in both Italian and English. Structure it as:\n[Italian version]\n\n---ENGLISH VERSION---\n[English version]`;
    } else {
      finalPrompt += `\n\nIMPORTANT: Please write the entire analysis in English.`;
    }
    
    finalPrompt += `\n\nOUTPUT FORMAT: Please structure your response EXACTLY as follows:\n\n## Summary\n[Brief overview]\n\n## Highlights\n• [Key point 1]\n• [Key point 2]\n\n## To Do\n• [Action item 1]\n• [Action item 2]\n\n## Extended Summary\n[Detailed analysis with references to screenshots and notes]\n\n## Notes\n[Additional observations]`;
    
    // Copia negli appunti
    navigator.clipboard.writeText(finalPrompt).then(() => {
      // Apri ChatGPT in nuova tab
      window.open('https://chat.openai.com/', '_blank');
      
      // Mostra feedback
      const originalBg = copyButton.style.backgroundColor;
      const originalText = copyButton.textContent;
      copyButton.style.backgroundColor = '#27AE60';
      copyButton.textContent = '✅ Copied! ChatGPT opened';
      setTimeout(() => {
        copyButton.style.backgroundColor = originalBg;
        copyButton.textContent = originalText;
      }, 2000);
      
      TeamsCaption.DOMUtils.showNotification('📋 Prompt copied to clipboard and ChatGPT opened!', 'success');
    }).catch(err => {
      console.error('Failed to copy: ', err);
      TeamsCaption.DOMUtils.showNotification('❌ Failed to copy to clipboard', 'error');
    });
  });
  
  // Pulsante Process with ChatGPT
  const processButton = document.createElement('button');
  processButton.textContent = '🤖 Process with ChatGPT';
  processButton.style.cssText = `
    padding: 12px 20px;
    background-color: #10a37f;
    color: white;
    border: none;
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
    font-weight: 600;
    flex: 1;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    transition: all 0.2s ease;
  `;
  
  processButton.addEventListener('mouseover', () => {
    processButton.style.backgroundColor = '#0e8d6d';
    processButton.style.transform = 'translateY(-1px)';
    processButton.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.15)';
  });
  
  processButton.addEventListener('mouseout', () => {
    processButton.style.backgroundColor = '#10a37f';
    processButton.style.transform = 'translateY(0)';
    processButton.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.1)';
  });
  
  processButton.addEventListener('click', () => {
    const analysisType = typeSelect.value;
    const language = langSelect.value;
    const includeScreenshots = screenshotsCheckbox.checked;
    const includeNotes = notesCheckbox.checked;
    
    generateAndOpenChatGptPromptEnhanced(analysisType, language, {
      includeScreenshots,
      includeNotes
    });
    
    // Mostra sezione import
    outputSection.style.display = 'block';
  });
  
  // Pulsante Import & Process
  const importButton = document.createElement('button');
  importButton.textContent = '📥 Import & Process';
  importButton.style.cssText = `
    padding: 12px 20px;
    background-color: #8B5CF6;
    color: white;
    border: none;
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
    font-weight: 600;
    flex: 1;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    transition: all 0.2s ease;
  `;
  
  importButton.addEventListener('mouseover', () => {
    importButton.style.backgroundColor = '#7C3AED';
    importButton.style.transform = 'translateY(-1px)';
    importButton.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.15)';
  });
  
  importButton.addEventListener('mouseout', () => {
    importButton.style.backgroundColor = '#8B5CF6';
    importButton.style.transform = 'translateY(0)';
    importButton.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.1)';
  });
  
  importButton.addEventListener('click', () => {
    const outputText = textarea.value;
    processAndIntegrateChatGptOutput(outputText);
    try {
      if (modalOverlay && document.body.contains(modalOverlay)) {
        document.body.removeChild(modalOverlay);
      }
    } catch (e) {
      try { modalOverlay?.remove?.(); } catch (e2) { /* ignore */ }
    }
  });
  
  buttonContainer.appendChild(copyButton); // FIX: Nuovo pulsante
  buttonContainer.appendChild(processButton);
  buttonContainer.appendChild(importButton);
  
  // Assemblaggio finale
  modalContent.appendChild(modalHeader);
  modalContent.appendChild(form);
  modalContent.appendChild(buttonContainer);
  
  modalOverlay.appendChild(modalContent);
  document.body.appendChild(modalOverlay); // FIX: Aggiungi al body invece che al panel
  
  // Helper per rimuovere in modo sicuro
  const safeRemove = () => {
    try {
      if (modalOverlay && document.body.contains(modalOverlay)) {
        document.body.removeChild(modalOverlay);
      }
    } catch (e) {
      try { modalOverlay?.remove?.(); } catch (e2) { /* ignore */ }
    }
  };

  // Chiudi con ESC
  const escHandler = (e) => {
    if (e.key === 'Escape') {
      safeRemove();
      document.removeEventListener('keydown', escHandler);
    }
  };
  document.addEventListener('keydown', escHandler);

  // Chiudi cliccando fuori
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) {
      safeRemove();
    }
  });
}

  /**
   * CREA SEZIONE STATISTICHE MEETING
   */
  function createMeetingStatsSection() {
    const statsSection = document.createElement('div');
    statsSection.style.marginBottom = '20px';
    statsSection.style.padding = '15px';
    statsSection.style.backgroundColor = '#f8f9fa';
    statsSection.style.borderRadius = '8px';
    statsSection.style.border = '1px solid #e9ecef';
    
    const statsTitle = document.createElement('h4');
    statsTitle.textContent = 'Meeting Overview';
    statsTitle.style.margin = '0 0 10px 0';
    statsTitle.style.fontSize = '14px';
    statsTitle.style.color = '#495057';
    statsTitle.style.fontWeight = '600';
    
    const statsGrid = document.createElement('div');
    statsGrid.style.display = 'grid';
    statsGrid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(120px, 1fr))';
    statsGrid.style.gap = '10px';
    statsGrid.style.fontSize = '12px';
    
    const stats = getTranscriptStats();
    const statsItems = [
      { label: 'Messages', value: stats.totalMessages, icon: '💬' },
      { label: 'Highlights', value: stats.highlights, icon: '⭐' },
      { label: 'To-Dos', value: stats.todos, icon: '✅' },
      { label: 'Notes', value: stats.notes, icon: '📝' },
      { label: 'Screenshots', value: stats.screenshots, icon: '📷' },
      { label: 'Duration', value: stats.duration, icon: '⏱️' }
    ];
    
    statsItems.forEach(item => {
      const statItem = document.createElement('div');
      statItem.style.textAlign = 'center';
      statItem.style.padding = '8px';
      statItem.style.backgroundColor = 'white';
      statItem.style.borderRadius = '4px';
      statItem.style.border = '1px solid #dee2e6';
      
      statItem.innerHTML = `
        <div style="font-size: 16px; margin-bottom: 2px;">${item.icon}</div>
        <div style="font-weight: 600; color: #495057;">${item.value}</div>
        <div style="color: #6c757d; font-size: 11px;">${item.label}</div>
      `;
      
      statsGrid.appendChild(statItem);
    });
    
    statsSection.appendChild(statsTitle);
    statsSection.appendChild(statsGrid);
    
    return statsSection;
  }

  /**
   * CREA SEZIONE OPZIONI AVANZATE
   */
  function createAdvancedOptionsSection() {
    const advancedSection = document.createElement('div');
    advancedSection.style.marginBottom = '20px';
    
    const advancedTitle = document.createElement('h4');
    advancedTitle.textContent = 'Advanced Options';
    advancedTitle.style.margin = '0 0 12px 0';
    advancedTitle.style.fontSize = '14px';
    advancedTitle.style.color = '#495057';
    advancedTitle.style.fontWeight = '600';
    
    const optionsGrid = document.createElement('div');
    optionsGrid.style.display = 'grid';
    optionsGrid.style.gap = '10px';
    
    // Include Screenshots
    const screenshotsOption = createCheckboxOption(
      'include-screenshots-check',
      'Include Screenshot Context',
      'Add screenshot timing and context to analysis',
      true
    );
    
    // Include Notes
    const notesOption = createCheckboxOption(
      'include-notes-check',
      'Include Personal Notes',
      'Include manually added notes in the analysis',
      true
    );
    
    optionsGrid.appendChild(screenshotsOption);
    optionsGrid.appendChild(notesOption);
    
    advancedSection.appendChild(advancedTitle);
    advancedSection.appendChild(optionsGrid);
    
    return advancedSection;
  }

  /**
   * CREA OPZIONE CHECKBOX
   */
  function createCheckboxOption(id, label, description, defaultChecked = false) {
    const container = document.createElement('div');
    container.style.display = 'flex';
    container.style.alignItems = 'flex-start';
    container.style.gap = '10px';
    container.style.padding = '10px';
    container.style.backgroundColor = '#f8f9fa';
    container.style.borderRadius = '6px';
    container.style.border = '1px solid #e9ecef';
    
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = id;
    checkbox.checked = defaultChecked;
    checkbox.style.marginTop = '2px';
    checkbox.style.transform = 'scale(1.2)';
    
    const textContainer = document.createElement('div');
    textContainer.style.flex = '1';
    
    const labelEl = document.createElement('label');
    labelEl.htmlFor = id;
    labelEl.textContent = label;
    labelEl.style.fontWeight = '500';
    labelEl.style.color = '#495057';
    labelEl.style.cursor = 'pointer';
    labelEl.style.display = 'block';
    labelEl.style.marginBottom = '2px';
    
    const descEl = document.createElement('div');
    descEl.textContent = description;
    descEl.style.fontSize = '11px';
    descEl.style.color = '#6c757d';
    descEl.style.lineHeight = '1.3';
    
    textContainer.appendChild(labelEl);
    textContainer.appendChild(descEl);
    
    container.appendChild(checkbox);
    container.appendChild(textContainer);
    
    return container;
  }

  /**
   * CREA SEZIONE OUTPUT/IMPORT
   */
  function createOutputSection() {
    const outputSection = document.createElement('div');
    outputSection.id = 'import-section';
    outputSection.style.marginTop = '20px';
    outputSection.style.display = 'none';
    
    const outputTitle = document.createElement('h4');
    outputTitle.textContent = 'Import ChatGPT Output';
    outputTitle.style.margin = '0 0 12px 0';
    outputTitle.style.fontSize = '14px';
    outputTitle.style.color = '#495057';
    outputTitle.style.fontWeight = '600';
    
    const outputDescription = document.createElement('p');
    outputDescription.textContent = 'Paste the complete ChatGPT response here. The system will automatically parse and integrate it.';
    outputDescription.style.fontSize = '12px';
    outputDescription.style.color = '#6c757d';
    outputDescription.style.margin = '0 0 10px 0';
    outputDescription.style.lineHeight = '1.4';
    
    const textarea = document.createElement('textarea');
    textarea.id = 'import-textarea';
    textarea.placeholder = 'Paste ChatGPT output here...';
    textarea.style.width = '100%';
    textarea.style.height = '180px';
    textarea.style.padding = '12px';
    textarea.style.borderRadius = '6px';
    textarea.style.border = '2px solid #e0e0e0';
    textarea.style.fontSize = '13px';
    textarea.style.resize = 'vertical';
    textarea.style.fontFamily = 'monospace';
    textarea.style.lineHeight = '1.4';
    textarea.style.transition = 'border-color 0.2s';
    
    textarea.addEventListener('focus', () => {
      textarea.style.borderColor = '#10a37f';
    });
    
    textarea.addEventListener('blur', () => {
      textarea.style.borderColor = '#e0e0e0';
    });
    
    outputSection.appendChild(outputTitle);
    outputSection.appendChild(outputDescription);
    outputSection.appendChild(textarea);
    
    return outputSection;
  }

  /**
   * CREA PULSANTE STILIZZATO
   */
  function createStyledButton(text, bgColor, hoverColor) {
    const button = document.createElement('button');
    button.textContent = text;
    button.style.padding = '12px 20px';
    button.style.backgroundColor = bgColor;
    button.style.color = 'white';
    button.style.border = 'none';
    button.style.borderRadius = '6px';
    button.style.cursor = 'pointer';
    button.style.fontSize = '14px';
    button.style.fontWeight = '600';
    button.style.flex = '1';
    button.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.1)';
    button.style.transition = 'all 0.2s ease';
    
    button.addEventListener('mouseover', () => {
      button.style.backgroundColor = hoverColor;
      button.style.transform = 'translateY(-1px)';
      button.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.15)';
    });
    
    button.addEventListener('mouseout', () => {
      button.style.backgroundColor = bgColor;
      button.style.transform = 'translateY(0)';
      button.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.1)';
    });
    
    return button;
  }

  /**
   * OTTIENI STATISTICHE TRASCRIZIONE
   */
  function getTranscriptStats() {
    const captions = TeamsCaption.state.captions || [];
    const notes = TeamsCaption.state.personalNotes || [];
    const screenshots = TeamsCaption.state.screenshots || [];
    
    const highlights = captions.filter(c => c.isHighlight).length;
    const todos = captions.filter(c => c.isTodo).length;
    
    // Calcola durata
    let duration = 'N/A';
    if (captions.length >= 2) {
      const start = new Date(captions[0].timestamp);
      const end = new Date(captions[captions.length - 1].timestamp);
      const minutes = Math.round((end - start) / (1000 * 60));
      duration = `${minutes}m`;
    }
    
    return {
      totalMessages: captions.length,
      highlights,
      todos,
      notes: notes.length,
      screenshots: screenshots.length,
      duration
    };
  }

  /**
   * GENERA PROMPT ENHANCED PER CHATGPT
   */
  function generateAndOpenChatGptPromptEnhanced(analysisType, language, options = {}) {
    aiProcessingStartTime = Date.now();
    isProcessingAI = true;
    
    // Ottieni dati meeting
    const meetingTitle = TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle();
    const captions = TeamsCaption.state.captions || [];
    const highlights = captions.filter(c => c.isHighlight);
    const todos = captions.filter(c => c.isTodo);
    const notes = TeamsCaption.state.personalNotes || [];
    const screenshots = TeamsCaption.state.screenshots || [];
    
    // Prepara transcript SOLO TESTO (no HTML)
    const transcriptText = captions.map((c, index) => {
      const time = new Date(c.timestamp).toLocaleTimeString('it-IT', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
      const prefix = c.isHighlight ? '[★] ' : c.isTodo ? '[TODO] ' : c.isChat ? '[CHAT] ' : '';
      return `[${time}] ${prefix}${c.speaker}: ${c.text}`;
    }).join('\n');
    
    // Prepara sezioni aggiuntive
    const highlightSection = highlights.length > 0 ? 
      highlights.map(h => `• ${h.speaker}: ${h.text}`).join('\n') : 
      'None marked';
    
    const todoSection = todos.length > 0 ? 
      todos.map(t => `• ${t.speaker}: ${t.text}`).join('\n') : 
      'None marked';
    
    const notesSection = options.includeNotes && notes.length > 0 ? 
      notes.map(n => `• ${n.text}${n.referencedCaption ? ` (ref: ${n.referencedCaption.speaker})` : ''}`).join('\n') : 
      'None added';
    
    const screenshotSection = options.includeScreenshots && screenshots.length > 0 ? 
      screenshots.map((s, i) => {
        const time = new Date(s.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
        return `• Screenshot ${i + 1} at ${time}${s.context ? `: ${s.context.substring(0, 100)}...` : ''}`;
      }).join('\n') : 
      'None captured';
    
    // Costruisci prompt strutturato
    let prompt = buildStructuredPrompt(analysisType, {
      meetingTitle,
      transcriptText,
      highlightSection,
      todoSection,
      notesSection,
      screenshotSection,
      stats: getTranscriptStats()
    });
    
    // Aggiungi istruzioni sulla lingua
    if (language === 'it') {
      prompt += `\n\nIMPORTANT: Please write the entire analysis in Italian.`;
    } else if (language === 'both') {
      prompt += `\n\nIMPORTANT: Please provide the analysis in both Italian and English. Structure it as:\n[Italian version]\n\n---ENGLISH VERSION---\n[English version]`;
    } else {
      prompt += `\n\nIMPORTANT: Please write the entire analysis in English.`;
    }
    
    // Aggiungi istruzioni per output strutturato
    prompt += `\n\nOUTPUT FORMAT: Please structure your response EXACTLY as follows:\n\n## Summary\n[Brief overview]\n\n## Highlights\n• [Key point 1]\n• [Key point 2]\n\n## To Do\n• [Action item 1]\n• [Action item 2]\n\n## Extended Summary\n[Detailed analysis with references to screenshots and notes]\n\n## Notes\n[Additional observations]`;
    
    // Codifica e apri ChatGPT
    const encodedPrompt = encodeURIComponent(prompt);
    window.open(`https://chat.openai.com/?prompt=${encodedPrompt}`, '_blank');
    
    TeamsCaption.DOMUtils.showNotification(
      `🤖 ChatGPT opened with ${analysisType} analysis prompt (${transcriptText.length} chars)`, 
      'success'
    );
  }

  /**
   * COSTRUISCI PROMPT STRUTTURATO
   */
  function buildStructuredPrompt(analysisType, data) {
    const basePrompt = `Analyze this Microsoft Teams meeting transcript: "${data.meetingTitle}"

MEETING STATISTICS:
• Total Messages: ${data.stats.totalMessages}
• Duration: ${data.stats.duration}
• Highlights: ${data.stats.highlights}
• Action Items: ${data.stats.todos}
• Notes: ${data.stats.notes}
• Screenshots: ${data.stats.screenshots}

FULL TRANSCRIPT:
${data.transcriptText}

HIGHLIGHTED CONTENT:
${data.highlightSection}

MARKED ACTION ITEMS:
${data.todoSection}

PERSONAL NOTES:
${data.notesSection}

SCREENSHOT CONTEXT:
${data.screenshotSection}

`;

    switch (analysisType) {
      case 'change':
        return basePrompt + `ANALYSIS FOCUS - CHANGE MANAGEMENT:
Please analyze this meeting from a Change Management perspective and provide insights on:
1. Stakeholder positions and concerns
2. Sources of resistance to change
3. Change readiness indicators
4. Communication effectiveness
5. Next steps for change adoption
6. Risk mitigation strategies`;

      case 'project':
        return basePrompt + `ANALYSIS FOCUS - PROJECT MANAGEMENT:
Please analyze this meeting from a Project Management perspective and provide insights on:
1. Project status and milestone progress
2. Identified risks and issues
3. Resource allocation discussions
4. Decision points and outcomes
5. Dependencies and blockers
6. Next steps and action items with owners`;

      case 'product':
        return basePrompt + `ANALYSIS FOCUS - PRODUCT MANAGEMENT:
Please analyze this meeting from a Product Management perspective and provide insights on:
1. User requirements and feature requests
2. Product roadmap elements discussed
3. Prioritization decisions
4. Technical constraints and dependencies
5. User feedback and market insights
6. Product strategy implications`;

      case 'general':
        return basePrompt + `ANALYSIS FOCUS - GENERAL BUSINESS:
Please analyze this meeting from a general business perspective and provide insights on:
1. Key business decisions made
2. Strategic discussions and outcomes
3. Operational matters addressed
4. Performance metrics mentioned
5. Business opportunities identified
6. Follow-up actions required`;

      default:
        return basePrompt + `Please provide a comprehensive analysis of this meeting.`;
    }
  }

  /**
   * PROCESSA E INTEGRA OUTPUT CHATGPT
   */
  function processAndIntegrateChatGptOutput(outputText) {
    if (!outputText || !outputText.trim()) {
      TeamsCaption.DOMUtils.showNotification('❌ No output provided', 'error');
      return;
    }
    
    console.log("🤖 Processing ChatGPT output...");
    
    try {
      // Pulisci l'output
      const cleanedOutput = cleanChatGptOutput(outputText);
      
      // Parsa le sezioni
      const parsedSections = parseChatGptSections(cleanedOutput);
      
      // Valida il parsing
      if (!parsedSections.summary && !parsedSections.highlights && !parsedSections.todos) {
        console.warn("⚠️ Could not parse structured sections, using raw output");
        parsedSections.rawOutput = cleanedOutput;
      }
      
      // Salva l'output processato
      lastAIOutput = {
        rawText: outputText,
        cleanedText: cleanedOutput,
        parsedSections: parsedSections,
        processedAt: new Date().toISOString(),
        processingTime: aiProcessingStartTime ? Date.now() - aiProcessingStartTime : 0
      };
      
      // Crea e salva documento HTML integrato
      const integratedHtml = generateIntegratedHtmlDocument(parsedSections);
      saveAIProcessedDocument(integratedHtml);
      
      TeamsCaption.DOMUtils.showNotification(
        `✅ AI analysis processed and saved! (${Object.keys(parsedSections).length} sections)`, 
        'success'
      );
      
    } catch (error) {
      console.error("❌ Error processing ChatGPT output:", error);
      TeamsCaption.DOMUtils.showNotification(
        `❌ Error processing AI output: ${error.message}`, 
        'error'
      );
    } finally {
      isProcessingAI = false;
    }
  }

  /**
   * PULISCI OUTPUT CHATGPT
   */
  function cleanChatGptOutput(output) {
    return output
      .replace(/```html|```markdown|```/g, '') // Rimuovi code blocks
      .replace(/^\s*#+\s*/gm, '## ') // Normalizza headers
      .replace(/\*\*(.*?)\*\*/g, '$1') // Rimuovi bold markdown
      .replace(/\*(.*?)\*/g, '$1') // Rimuovi italic markdown
      .trim();
  }

  /**
   * PARSA SEZIONI STRUCTURED DA CHATGPT
   */
  function parseChatGptSections(text) {
    const sections = {};
    
    // Pattern per sezioni standard
    const sectionPatterns = {
      summary: /##\s*Summary\s*\n(.*?)(?=##|$)/is,
      highlights: /##\s*Highlights?\s*\n(.*?)(?=##|$)/is,
      todos: /##\s*To\s*Do\s*\n(.*?)(?=##|$)/is,
      extendedSummary: /##\s*Extended\s*Summary\s*\n(.*?)(?=##|$)/is,
      notes: /##\s*Notes?\s*\n(.*?)(?=##|$)/is
    };
    
    // Estrai ogni sezione
    Object.entries(sectionPatterns).forEach(([key, pattern]) => {
      const match = text.match(pattern);
      if (match) {
        sections[key] = match[1].trim();
      }
    });
    
    // Se ci sono versioni in entrambe le lingue
    const englishSeparator = /---\s*ENGLISH\s*VERSION\s*---/i;
    if (englishSeparator.test(text)) {
      const parts = text.split(englishSeparator);
      if (parts.length === 2) {
        sections.italianVersion = parts[0].trim();
        sections.englishVersion = parts[1].trim();
      }
    }
    
    return sections;
  }

  /**
   * GENERA DOCUMENTO HTML INTEGRATO
   */
  function generateIntegratedHtmlDocument(parsedSections) {
    const meetingTitle = TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle();
    const customer = TeamsCaption.state.customerInfo || '';
    const project = TeamsCaption.state.projectInfo || '';
    const now = new Date();
    
    // Usa export module per base HTML, poi integra AI
    const baseHtml = TeamsCaption.ExportModule ? 
      TeamsCaption.ExportModule.generateHtmlContent() : 
      generateFallbackBaseHtml();
    
    // Inserisci sezioni AI nel HTML base
    let enhancedHtml = baseHtml;
    
    // Aggiungi sezione AI Summary all'inizio
    if (parsedSections.summary) {
      const aiSummarySection = `
    <section id="ai-summary" class="ai-section">
      <h2>🤖 AI Summary</h2>
      <div class="ai-content">
        ${formatAIContent(parsedSections.summary)}
      </div>
    </section>`;
      
      enhancedHtml = enhancedHtml.replace(
        /(<div class="info-grid">.*?<\/div>)/s,
        '$1' + aiSummarySection
      );
    }
    
    // Sostituisci/aggiungi sezioni AI
    if (parsedSections.highlights) {
      const aiHighlightsSection = `
    <section id="ai-highlights" class="ai-section">
      <h2>🤖 AI Highlights</h2>
      <div class="ai-content">
        ${formatAIContent(parsedSections.highlights)}
      </div>
    </section>`;
      
      if (enhancedHtml.includes('<!-- Highlights Section -->')) {
        enhancedHtml = enhancedHtml.replace(
          /<!-- Highlights Section -->.*?<\/section>/s,
          aiHighlightsSection
        );
      } else {
        enhancedHtml = enhancedHtml.replace(
          /<section class="transcript-section">/,
          aiHighlightsSection + '\n    <section class="transcript-section">'
        );
      }
    }
    
    if (parsedSections.todos) {
      const aiTodosSection = `
    <section id="ai-todos" class="ai-section">
      <h2>🤖 AI Action Items</h2>
      <div class="ai-content">
        ${formatAIContent(parsedSections.todos)}
      </div>
    </section>`;
      
      if (enhancedHtml.includes('<!-- To-Do Section -->')) {
        enhancedHtml = enhancedHtml.replace(
          /<!-- To-Do Section -->.*?<\/section>/s,
          aiTodosSection
        );
      } else {
        enhancedHtml = enhancedHtml.replace(
          /<section class="transcript-section">/,
          aiTodosSection + '\n    <section class="transcript-section">'
        );
      }
    }
    
    if (parsedSections.extendedSummary) {
      const aiExtendedSection = `
    <section id="ai-extended" class="ai-section">
      <h2>🤖 AI Extended Analysis</h2>
      <div class="ai-content">
        ${formatAIContent(parsedSections.extendedSummary)}
      </div>
    </section>`;
      
      enhancedHtml = enhancedHtml.replace(
        /<section class="transcript-section">/,
        aiExtendedSection + '\n    <section class="transcript-section">'
      );
    }
    
    // Aggiungi stili AI
    const aiStyles = `
      .ai-section {
        background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
        border: 2px solid #0ea5e9;
        border-radius: 12px;
        padding: 20px;
        margin: 25px 0;
        box-shadow: 0 4px 12px rgba(14, 165, 233, 0.1);
      }
      .ai-section h2 {
        color: #0369a1;
        margin-top: 0;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .ai-content {
        background: white;
        padding: 15px;
        border-radius: 8px;
        border-left: 4px solid #0ea5e9;
        line-height: 1.6;
      }
      .ai-content ul {
        padding-left: 20px;
      }
      .ai-content li {
        margin-bottom: 8px;
      }
    `;
    
    // Inserisci stili AI
    enhancedHtml = enhancedHtml.replace(
      /<\/style>/,
      aiStyles + '\n  </style>'
    );
    
    return enhancedHtml;
  }

  /**
   * FORMATTA CONTENUTO AI
   */
  function formatAIContent(content) {
    return content
      .replace(/^•\s+/gm, '<li>') // Converte bullet points
      .replace(/\n\s*\n/g, '</p><p>') // Paragrafi
      .replace(/^/, '<p>') // Inizio
      .replace(/$/, '</p>') // Fine
      .replace(/<p><li>/g, '<ul><li>') // Lista inizio
      .replace(/<\/li><\/p>/g, '</li></ul>') // Lista fine
      .replace(/<\/li>\s*<li>/g, '</li><li>'); // Lista items
  }

  /**
   * SALVA DOCUMENTO AI PROCESSATO
   */
  function saveAIProcessedDocument(htmlContent) {
    const data = {
      title: TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle(),
      customer: TeamsCaption.state.customerInfo || '',
      project: TeamsCaption.state.projectInfo || '',
      htmlContent: htmlContent,
      isProcessed: true,
      hasAIAnalysis: true
    };
    
    // Salva usando il sistema di background
    chrome.runtime.sendMessage(
      { 
        action: 'saveProjectKnowledge',
        data: data
      },
      (response) => {
        if (response && response.success) {
          console.log(`✅ AI-processed document saved: ${response.filename}`);
        } else {
          console.error('❌ Error saving AI document:', response?.error);
        }
      }
    );
  }

  /**
   * GENERA HTML BASE FALLBACK
   */
  function generateFallbackBaseHtml() {
    const meetingTitle = TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle();
    const captions = TeamsCaption.state.captions || [];
    
    return `<!DOCTYPE html>
<html>
<head>
  <title>${meetingTitle} - AI Analysis</title>
  <meta charset="UTF-8">
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; max-width: 1000px; margin: 0 auto; padding: 20px; }
    h1 { color: #0078d4; border-bottom: 2px solid #0078d4; padding-bottom: 10px; }
    h2 { color: #0078d4; margin-top: 30px; }
  </style>
</head>
<body>
  <h1>${meetingTitle}</h1>
  <div class="info-grid">
    <p>Meeting processed with AI analysis</p>
  </div>
  
  <section class="transcript-section">
    <h2>Original Transcript</h2>
    ${captions.map(c => `<p><strong>${c.speaker}:</strong> ${c.text}</p>`).join('')}
  </section>
</body>
</html>`;
  }

  // API PUBBLICA
  const ChatGPTModuleEnhanced = {
    openChatGPTIntegration: openChatGPTIntegrationEnhanced,
    processAndIntegrateChatGptOutput,
    getLastAIOutput: () => lastAIOutput,
    isProcessing: () => isProcessingAI,
    
    // Utility functions
    getTranscriptStats,
    cleanChatGptOutput,
    parseChatGptSections
  };
  
  // Esponi il modulo globalmente
  TeamsCaption.ChatGPTModuleEnhanced = ChatGPTModuleEnhanced;
  TeamsCaption.ChatGPTModule = ChatGPTModuleEnhanced; // Backward compatibility
  
  // Event listeners
  TeamsCaption.EventBus.subscribe('OPEN_CHATGPT_INTEGRATION', () => {
    openChatGPTIntegrationEnhanced();
  });
  
  // Debug API
  window.ChatGPTDebug = {
    open: () => openChatGPTIntegrationEnhanced(),
    process: (text) => processAndIntegrateChatGptOutput(text),
    parse: (text) => parseChatGptSections(text),
    lastOutput: () => lastAIOutput,
    stats: () => getTranscriptStats()
  };
  
  // Inizializzazione
  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log("✅ ChatGPT Module ENHANCED Initialized (v4.0.0) - Structured processing with auto-integration");
  });
})();