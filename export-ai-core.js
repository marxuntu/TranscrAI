console.log("Teams Caption Extractor - Export AI Core Module v2.0.0 Loading...");
(function() {
  // ========================================
  // CREA NAMESPACE PRINCIPALE SUBITO - PRIMA DI TUTTO
  // ========================================
  window.TeamsCaption = window.TeamsCaption || {};
  window.TeamsCaption.ExportAIModule = {};

  // ========================================
  // CONTROLLO DIPENDENZE CRITICHE
  // ========================================
  if (!window.TeamsCaption?.EventBus) {
    console.error("Export AI Core: Missing EventBus dependency");
    return;
  }
  if (!window.TeamsCaption?.DOMUtils) {
    console.error("Export AI Core: Missing DOMUtils dependency");
    return;
  }

  let isProcessingAI = false;
  let isProcessingRecap = false;
  const VALID_AI_TYPES = ['change', 'project', 'product'];
  const VALID_AI_LANGS = ['en', 'it'];
  const PANEL_AI_CONFIG_KEY = 'tcx-ai-panel-config';

  function normalizeAIConfig(config) {
    const normalized = {
      type: 'project',
      language: 'en',
      useCustomPrompt: false,
      customPrompt: ''
    };
    if (config && VALID_AI_TYPES.includes(config.type)) {
      normalized.type = config.type;
    }
    if (config && VALID_AI_LANGS.includes(config.language)) {
      normalized.language = config.language;
    }
    if (config && config.useCustomPrompt && typeof config.customPrompt === 'string') {
      const trimmed = config.customPrompt.trim();
      if (trimmed) {
        normalized.useCustomPrompt = true;
        normalized.customPrompt = trimmed;
      }
    }
    return normalized;
  }

  function loadPanelAIConfig() {
    try {
      const raw = localStorage.getItem(PANEL_AI_CONFIG_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }

  function loadAISettings() {
    return new Promise((resolve) => {
      chrome.storage.local.get([
        'aiProvider',
        'aiServerUrl',
        'aiServerToken',
        'openRouterKey',
        'openRouterModel'
      ], (prefs) => {
        resolve({
          provider: prefs.aiProvider || 'openrouter',
          serverUrl: prefs.aiServerUrl || '',
          serverToken: prefs.aiServerToken || '',
          openRouterKey: prefs.openRouterKey || '',
          openRouterModel: prefs.openRouterModel || ''
        });
      });
    });
  }

  function normalizeAIResponse(data) {
    if (!data) return {};
    if (data.analysis && typeof data.analysis === 'object') return data.analysis;
    if (data.summary || data.highlights || data.todos || data.extendedSummary) return data;
    if (data.text) {
      return { summary: data.text };
    }
    return data;
  }

  async function processWithLocalAI(meetingData, analysisConfig, settings) {
    if (!settings.serverUrl) {
      throw new Error('Local AI server URL not configured');
    }
    const payload = {
      meetingData,
      analysisConfig
    };

    const response = await new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({
        action: 'callLocalAI',
        url: settings.serverUrl,
        token: settings.serverToken || '',
        payload
      }, (result) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (!result || !result.success) {
          reject(new Error(result?.error || 'Local AI request failed'));
          return;
        }
        resolve(result.data);
      });
    });

    return normalizeAIResponse(response);
  }

  function generateAITextOutput(meetingData, aiAnalysis) {
    const isItalian = meetingData.language === 'it';
    const labels = isItalian ? {
      date: 'Data',
      participants: 'Partecipanti',
      summary: 'Sintesi',
      highlights: 'Punti chiave',
      todo: 'Azioni',
      email: 'Email',
      extended: 'Sintesi estesa',
      notes: 'Note'
    } : {
      date: 'Date',
      participants: 'Participants',
      summary: 'Summary',
      highlights: 'Highlights',
      todo: 'Action items',
      email: 'Email',
      extended: 'Extended summary',
      notes: 'Notes'
    };

    const lines = [];
    lines.push(`# ${meetingData.title}`);
    lines.push(`${labels.date}: ${meetingData.date.toLocaleString(isItalian ? 'it-IT' : 'en-US')}`);
    lines.push(`${labels.participants}: ${meetingData.participants?.length || 0}`);
    lines.push('');
    lines.push(`## ${labels.summary}`);
    lines.push(aiAnalysis.summary || '');
    lines.push('');
    lines.push(`## ${labels.highlights}`);
    lines.push(aiAnalysis.highlights || '');
    lines.push('');
    lines.push(`## ${labels.todo}`);
    lines.push(aiAnalysis.todos || '');
    lines.push('');
    if (aiAnalysis.emailContent) {
      lines.push(`## ${labels.email}`);
      lines.push(aiAnalysis.emailContent);
      lines.push('');
    }
    lines.push(`## ${labels.extended}`);
    lines.push(aiAnalysis.extendedSummary || '');
    lines.push('');
    lines.push(`## ${labels.notes}`);
    lines.push(aiAnalysis.notes || '');
    lines.push('');
    return lines.join('\n');
  }

  async function saveAIText(aiText, meetingData) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({
        action: 'saveAIText',
        data: {
          title: meetingData.title,
          customer: meetingData.customer,
          project: meetingData.project,
          textContent: aiText
        }
      }, (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (!response || !response.success) {
          reject(new Error(response?.error || 'Failed to save AI text'));
          return;
        }
        resolve(response.filename);
      });
    });
  }

  // ========================================
  // FUNZIONE PRINCIPALE - ORCHESTRAZIONE
  // ========================================
  async function exportWithAI(configOverride) {
    if (isProcessingAI) {
      TeamsCaption.DOMUtils.showNotification('AI export already running...', 'info');
      return;
    }

    // ========================================
    // CONTROLLO CONTESTO ESTENSIONE
    // ========================================
    if (!chrome?.runtime?.id) {
      console.warn('Extension context invalidated');
      TeamsCaption.DOMUtils.showNotification('Extension disconnected. Reload and try again.', 'error');
      return;
    }

    isProcessingAI = true;
    
    try {
      // 1. Verifica dipendenze moduli
      if (!validateModuleDependencies()) {
        throw new Error('AI modules not fully loaded');
      }

      let analysisConfig = null;
      if (configOverride) {
        analysisConfig = normalizeAIConfig(configOverride);
      } else if (TeamsCaption.ExportAIModule?.Config?.getActiveConfig) {
        analysisConfig = normalizeAIConfig(TeamsCaption.ExportAIModule.Config.getActiveConfig());
      } else {
        const storedPanelConfig = loadPanelAIConfig();
        if (storedPanelConfig) {
          analysisConfig = normalizeAIConfig(storedPanelConfig);
        }
      }

      if (!analysisConfig) {
        TeamsCaption.DOMUtils.showNotification('Set AI options in the panel first.', 'error');
        isProcessingAI = false;
        return;
      }

      console.log("Analysis configuration:", {
        type: analysisConfig.type,
        language: analysisConfig.language,
        useCustomPrompt: analysisConfig.useCustomPrompt,
        promptLength: analysisConfig.customPrompt?.length || 0
      });

      // 3. Estrai dati meeting completi
      TeamsCaption.DOMUtils.showNotification('Gathering meeting data...', 'info');
      const meetingData = extractEnhancedMeetingData();
      meetingData.analysisType = analysisConfig.type;
      meetingData.language = analysisConfig.language;
      
      console.log("Enhanced meeting data extracted:", {
        title: meetingData.title,
        participants: meetingData.participants.length,
        messages: meetingData.stats.totalMessages,
        highlights: meetingData.stats.highlights,
        todos: meetingData.stats.todos,
        notes: meetingData.stats.personalNotes,
        screenshots: meetingData.stats.screenshots,
        duration: meetingData.duration.text
      });

      // 4. Elaborazione AI con prompt personalizzato
      const aiSettings = await loadAISettings();
      let aiAnalysis;
      if (aiSettings.provider === 'local') {
        TeamsCaption.DOMUtils.showNotification('Running local AI...', 'info');
        aiAnalysis = await processWithLocalAI(meetingData, analysisConfig, aiSettings);
      } else if (aiSettings.provider === 'openrouter') {
        const modelName = (aiSettings.openRouterModel || '').trim();
        if (modelName.includes(':free')) {
          TeamsCaption.DOMUtils.showNotification('OpenRouter free model may be rate-limited.', 'info');
        }
        TeamsCaption.DOMUtils.showNotification('Running OpenRouter AI...', 'info');
        aiAnalysis = await TeamsCaption.ExportAIModule.OpenRouter.processWithAI(meetingData, analysisConfig, aiSettings);
      } else {
        TeamsCaption.DOMUtils.showNotification('Running Mistral AI...', 'info');
        aiAnalysis = await TeamsCaption.ExportAIModule.Mistral.processWithAI(meetingData, analysisConfig);
      }

      console.log("AI analysis completed:", {
        sectionsFound: Object.keys(aiAnalysis).length,
        summaryLength: aiAnalysis.summary?.length || 0,
        highlightsLength: aiAnalysis.highlights?.length || 0,
        todosLength: aiAnalysis.todos?.length || 0
      });

      // 5. Generazione documento HTML migliorato
      TeamsCaption.DOMUtils.showNotification('Building AI report...', 'info');
      const htmlDocument = TeamsCaption.ExportAIModule.HTML.generateDocument(meetingData, aiAnalysis);
      const aiText = generateAITextOutput(meetingData, aiAnalysis);
      await saveAIText(aiText, meetingData);

      // 6. Salvataggio con metadata estesi
      TeamsCaption.DOMUtils.showNotification('Saving AI output...', 'info');
      const filename = await TeamsCaption.ExportAIModule.HTML.saveDocument(htmlDocument, meetingData, aiAnalysis, { suffix: 'ai' });

      // 7. Successo con statistiche
      const stats = generateExportStats(meetingData, aiAnalysis);
      TeamsCaption.DOMUtils.showNotification('AI export complete! ' + stats, 'success');
      
      // 8. Log per analytics/debugging
      logExportAnalytics(meetingData, analysisConfig, aiAnalysis, filename);
      
    } catch (error) {
      console.error('Error in AI export:', error);
      
      // Errori specifici con messaggi utili
      let errorMessage = 'General error during AI export';
      if (error.message.includes('context invalidated')) {
        errorMessage = 'Extension disconnected. Reload and try again.';
      } else if (error.message.includes('OpenRouter 429') || error.message.includes('rate-limited')) {
        errorMessage = 'OpenRouter rate limit hit. Retry later or switch to another free model.';
      } else if (error.message.includes('API')) {
        errorMessage = `Mistral API error: ${error.message}`;
      } else if (error.message.includes('prompt')) {
        errorMessage = `Prompt error: ${error.message}`;
      } else if (error.message.includes('parsing')) {
        errorMessage = `Response parsing error: ${error.message}`;
      } else if (error.message.includes('save')) {
        errorMessage = `Save error: ${error.message}`;
      } else {
        errorMessage = `AI export error: ${error.message}`;
      }
      
      TeamsCaption.DOMUtils.showNotification(errorMessage, 'error');
      
    } finally {
      isProcessingAI = false;
    }
  }

  // ========================================
  // ESTRAZIONE DATI MEETING MIGLIORATA
  // ========================================
  function extractEnhancedMeetingData() {
    const captions = TeamsCaption.state.captions || [];
    const notes = TeamsCaption.state.personalNotes || [];
    const screenshots = TeamsCaption.state.screenshots || [];

    // Analisi partecipanti avanzata
    const participantsMap = new Map();
    const speakerInteractions = new Map();
    
    captions.forEach((caption, index) => {
      if (caption.speaker) {
        // Dati partecipante base
        if (!participantsMap.has(caption.speaker)) {
          participantsMap.set(caption.speaker, {
            name: caption.speaker,
            messageCount: 0,
            firstMessage: caption.timestamp,
            lastMessage: caption.timestamp,
            role: '',
            avgMessageLength: 0,
            totalChars: 0,
            highlightCount: 0,
            todoCount: 0
          });
        }
        
        const participant = participantsMap.get(caption.speaker);
        participant.messageCount++;
        participant.lastMessage = caption.timestamp;
        participant.totalChars += caption.text.length;
        participant.avgMessageLength = Math.round(participant.totalChars / participant.messageCount);
        
        if (caption.isHighlight) participant.highlightCount++;
        if (caption.isTodo) participant.todoCount++;

        // Analisi interazioni (chi risponde a chi)
        if (index > 0) {
          const prevSpeaker = captions[index - 1].speaker;
          if (prevSpeaker && prevSpeaker !== caption.speaker) {
            const interactionKey = `${prevSpeaker}->${caption.speaker}`;
            speakerInteractions.set(interactionKey, (speakerInteractions.get(interactionKey) || 0) + 1);
          }
        }
      }
    });

    // Inferisci ruoli in base ai dati
    const participants = Array.from(participantsMap.values()).map(p => {
      p.role = inferAdvancedParticipantRole(p, captions.length, speakerInteractions);
      return p;
    }).sort((a, b) => b.messageCount - a.messageCount);

    const duration = calculateDetailedMeetingDuration(captions);
    const meetingFlow = analyzeMeetingFlow(captions);
    const contentAnalysis = analyzeContentPatterns(captions);

    // Statistiche avanzate
    const stats = {
      totalMessages: captions.length,
      highlights: captions.filter(c => c && c.isHighlight).length,
      todos: captions.filter(c => c && c.isTodo).length,
      chatMessages: captions.filter(c => c && c.isChat).length,
      personalNotes: notes.length,
      screenshots: screenshots.length,
      participants: participants.length,
      avgMessagesPerParticipant: participants.length > 0 ? Math.round(captions.length / participants.length) : 0,
      avgMessageLength: Math.round(captions.reduce((sum, c) => sum + c.text.length, 0) / captions.length),
      speakerInteractions: speakerInteractions.size,
      mostActiveHour: findMostActiveHour(captions),
      meetingPhases: meetingFlow.phases
    };

    // Trascrizione con metadata temporali
    const transcriptText = captions.map((c, index) => {
      const time = new Date(c.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
      const prefix = c.isHighlight ? '[H] ' : c.isTodo ? '[TODO] ' : c.isChat ? '[CHAT] ' : '';
      const contextInfo = index === 0 ? '[INIZIO] ' : 
                         index === captions.length - 1 ? '[FINE] ' : '';
      return `[${time}] ${contextInfo}${prefix}${c.speaker}: ${c.text}`;
    }).join('\n');

    const highlights = captions.filter(c => c.isHighlight);
    const todos = captions.filter(c => c.isTodo);

    return {
      title: TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle() || 'Meeting',
      customer: TeamsCaption.state.customerInfo || '',
      project: TeamsCaption.state.projectInfo || '',
      date: new Date(),
      duration: duration,
      participants: participants,
      meetingId: TeamsCaption.getMeetingId?.() || generateMeetingId(),
      meetingUrl: window.location.href,
      platform: 'Microsoft Teams',
      recordingInfo: detectRecordingInfo(),
      stats: stats,
      captions: captions,
      notes: notes,
      screenshots: screenshots,
      transcriptText: transcriptText,
      highlights: highlights,
      todos: todos,
      meetingFlow: meetingFlow,
      contentAnalysis: contentAnalysis,
      speakerInteractions: Object.fromEntries(speakerInteractions)
    };
  }

  // ========================================
  // UTILITY FUNCTIONS AVANZATE
  // ========================================
  function inferAdvancedParticipantRole(participant, totalMessages, interactions) {
    const participationRate = participant.messageCount / totalMessages;
    const avgLength = participant.avgMessageLength;
    const hasHighlights = participant.highlightCount > 0;
    const hasTodos = participant.todoCount > 0;
    
    // Conta quante volte altri rispondono a questa persona
    let responsesReceived = 0;
    for (const [key, count] of interactions) {
      if (key.includes(`->${participant.name}`)) {
        responsesReceived += count;
      }
    }
    
    const isInfluential = responsesReceived > totalMessages * 0.1;
    
    if (participationRate > 0.4 || (isInfluential && hasHighlights)) return 'Meeting Lead';
    if (participationRate > 0.25 && avgLength > 100) return 'Subject Matter Expert';
    if (participationRate > 0.2 || hasTodos) return 'Active Participant';
    if (participationRate > 0.05) return 'Contributor';
    return 'Observer';
  }

  function calculateDetailedMeetingDuration(captions) {
    if (!captions || captions.length < 2) {
      return { text: "N/A", minutes: 0, phases: [] };
    }
    
    const start = new Date(captions[0].timestamp);
    const end = new Date(captions[captions.length - 1].timestamp);
    const minutes = Math.round((end - start) / 60000);
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    
    // Analizza le fasi del meeting (inizio, meta, fine)
    const phases = [];
    const phaseLength = Math.floor(captions.length / 3);
    
    if (phaseLength > 0) {
      phases.push({
        name: 'Opening',
        start: captions[0].timestamp,
        end: captions[phaseLength - 1].timestamp,
        messageCount: phaseLength
      });
      
      phases.push({
        name: 'Discussion',
        start: captions[phaseLength].timestamp,
        end: captions[phaseLength * 2 - 1].timestamp,
        messageCount: phaseLength
      });
      
      phases.push({
        name: 'Closing',
        start: captions[phaseLength * 2].timestamp,
        end: captions[captions.length - 1].timestamp,
        messageCount: captions.length - (phaseLength * 2)
      });
    }
    
    return {
      text: hours > 0 ? `${hours}h ${remainingMinutes}m` : `${minutes}m`,
      minutes: minutes,
      start: start,
      end: end,
      phases: phases
    };
  }

  function analyzeMeetingFlow(captions) {
    const flow = {
      phases: [],
      silentPeriods: [],
      peakActivity: [],
      speakerChanges: 0
    };
    
    // Conta cambi di speaker
    for (let i = 1; i < captions.length; i++) {
      if (captions[i].speaker !== captions[i-1].speaker) {
        flow.speakerChanges++;
      }
    }
    
    // Trova periodi di silenzio (gap > 2 minuti tra messaggi)
    for (let i = 1; i < captions.length; i++) {
      const gap = new Date(captions[i].timestamp) - new Date(captions[i-1].timestamp);
      if (gap > 120000) { // 2 minuti
        flow.silentPeriods.push({
          start: captions[i-1].timestamp,
          end: captions[i].timestamp,
          duration: Math.round(gap / 60000) + ' minutes'
        });
      }
    }
    
    return flow;
  }

  function analyzeContentPatterns(captions) {
    const patterns = {
      questionCount: 0,
      decisionCount: 0,
      agreementCount: 0,
      concernCount: 0,
      commonWords: {}
    };
    
    captions.forEach(caption => {
      const text = caption.text.toLowerCase();
      
      // Analisi pattern comunicativi
      if (text.includes('?') || text.includes('how') || text.includes('why') || text.includes('what')) {
        patterns.questionCount++;
      }
      
      if (text.includes('decide') || text.includes('decision') || text.includes('approved') || text.includes('agreed')) {
        patterns.decisionCount++;
      }
      
      if (text.includes('yes') || text.includes('agree') || text.includes('correct') || text.includes('exactly')) {
        patterns.agreementCount++;
      }
      
      if (text.includes('concern') || text.includes('issue') || text.includes('problem') || text.includes('risk')) {
        patterns.concernCount++;
      }
      
      // Parole comuni (semplificato)
      const words = text.split(' ').filter(word => word.length > 4);
      words.forEach(word => {
        patterns.commonWords[word] = (patterns.commonWords[word] || 0) + 1;
      });
    });
    
    return patterns;
  }

  function findMostActiveHour(captions) {
    const hourCounts = {};
    captions.forEach(caption => {
      const hour = new Date(caption.timestamp).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });
    
    let maxHour = 0;
    let maxCount = 0;
    Object.entries(hourCounts).forEach(([hour, count]) => {
      if (count > maxCount) {
        maxHour = hour;
        maxCount = count;
      }
    });
    
    return `${maxHour}:00-${parseInt(maxHour) + 1}:00`;
  }

  function detectRecordingInfo() {
    const recordingIndicators = document.querySelectorAll('[data-tid*="recording"], .recording-indicator, .rec-indicator');
    const transcriptionIndicators = document.querySelectorAll('[data-tid*="transcription"], .transcription-indicator');
    
    return {
      isRecorded: recordingIndicators.length > 0,
      isTranscribed: transcriptionIndicators.length > 0,
      indicatorsFound: recordingIndicators.length,
      timestamp: new Date().toISOString()
    };
  }

  function generateMeetingId() {
    return 'meeting_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  // ========================================
  // VALIDAZIONE E MONITORING
  // ========================================
  function validateModuleDependencies() {
    const requiredModules = [
      'TeamsCaption.ExportAIModule.Dialog',
      'TeamsCaption.ExportAIModule.Mistral',
      'TeamsCaption.ExportAIModule.OpenRouter',
      'TeamsCaption.ExportAIModule.HTML'
    ];
    
    for (const modulePath of requiredModules) {
      const module = modulePath.split('.').reduce((obj, path) => obj && obj[path], window);
      if (!module) {
        console.error(`Missing required module: ${modulePath}`);
        return false;
      }
    }
    
    console.log('All AI modules loaded successfully');
    return true;
  }

  function generateExportStats(meetingData, aiAnalysis) {
    const isItalian = meetingData.language === 'it';
    const stats = [];
    stats.push(`${meetingData.participants.length} ${isItalian ? 'partecipanti' : 'participants'}`);
    stats.push(`${meetingData.stats.totalMessages} ${isItalian ? 'messaggi' : 'messages'}`);
    if (meetingData.stats.highlights > 0) stats.push(`${meetingData.stats.highlights} ${isItalian ? 'highlights' : 'highlights'}`);
    if (meetingData.stats.todos > 0) stats.push(`${meetingData.stats.todos} ${isItalian ? 'azioni' : 'action items'}`);
    
    return stats.join(', ');
  }

  async function generateQuickRecap(configOverride) {
    if (isProcessingRecap || isProcessingAI) {
      TeamsCaption.DOMUtils.showNotification('AI already running. Please wait.', 'info');
      return null;
    }

    if (!chrome?.runtime?.id) {
      console.warn('Extension context invalidated');
      TeamsCaption.DOMUtils.showNotification('Extension disconnected. Reload and try again.', 'error');
      return null;
    }

    isProcessingRecap = true;

    try {
      if (!validateModuleDependencies()) {
        throw new Error('AI modules not fully loaded');
      }

      const analysisConfig = normalizeAIConfig(configOverride || {});
      if (!analysisConfig.customPrompt) {
        throw new Error('Recap prompt is missing');
      }

      TeamsCaption.DOMUtils.showNotification('Building recap...', 'info');
      const meetingData = extractEnhancedMeetingData();
      meetingData.analysisType = analysisConfig.type;
      meetingData.language = analysisConfig.language;

      const aiSettings = await loadAISettings();
      let aiAnalysis;
      if (aiSettings.provider === 'local') {
        TeamsCaption.DOMUtils.showNotification('Running local AI...', 'info');
        aiAnalysis = await processWithLocalAI(meetingData, analysisConfig, aiSettings);
      } else if (aiSettings.provider === 'openrouter') {
        TeamsCaption.DOMUtils.showNotification('Running OpenRouter AI...', 'info');
        aiAnalysis = await TeamsCaption.ExportAIModule.OpenRouter.processWithAI(meetingData, analysisConfig, aiSettings);
      } else {
        TeamsCaption.DOMUtils.showNotification('Running Mistral AI...', 'info');
        aiAnalysis = await TeamsCaption.ExportAIModule.Mistral.processWithAI(meetingData, analysisConfig);
      }

      const normalized = normalizeAIResponse(aiAnalysis);
      TeamsCaption.DOMUtils.showNotification('Recap ready', 'success');
      return {
        analysis: normalized,
        meetingData,
        config: analysisConfig
      };
    } catch (error) {
      console.error('Error generating recap:', error);
      const message = error?.message || 'Error generating recap';
      TeamsCaption.DOMUtils.showNotification(message, 'error');
      return null;
    } finally {
      isProcessingRecap = false;
    }
  }

  function logExportAnalytics(meetingData, analysisConfig, aiAnalysis, filename) {
    const analytics = {
      timestamp: new Date().toISOString(),
      meetingDuration: meetingData.duration.minutes,
      participantCount: meetingData.participants.length,
      messageCount: meetingData.stats.totalMessages,
      analysisType: analysisConfig.type,
      language: analysisConfig.language,
      useCustomPrompt: analysisConfig.useCustomPrompt,
      customPromptLength: analysisConfig.customPrompt?.length || 0,
      aiResponseSections: Object.keys(aiAnalysis).length,
      filename: filename,
      processingSuccess: true
    };
    
      console.log('Export Analytics:', analytics);
    
    // Salva analytics in localStorage per statistiche usage
    const existingAnalytics = JSON.parse(localStorage.getItem('teams-caption-analytics') || '[]');
    existingAnalytics.push(analytics);
    
    // Mantieni solo gli ultimi 50 export
    if (existingAnalytics.length > 50) {
      existingAnalytics.splice(0, existingAnalytics.length - 50);
    }
    
    localStorage.setItem('teams-caption-analytics', JSON.stringify(existingAnalytics));
  }

  // ========================================
  // API DIAGNOSTICHE
  // ========================================
  function getExportStatistics() {
    const analytics = JSON.parse(localStorage.getItem('teams-caption-analytics') || '[]');
    if (analytics.length === 0) return null;
    
    return {
      totalExports: analytics.length,
      avgMeetingDuration: Math.round(analytics.reduce((sum, a) => sum + a.meetingDuration, 0) / analytics.length),
      avgParticipants: Math.round(analytics.reduce((sum, a) => sum + a.participantCount, 0) / analytics.length),
      analysisTypes: analytics.reduce((acc, a) => {
        acc[a.analysisType] = (acc[a.analysisType] || 0) + 1;
        return acc;
      }, {}),
      customPromptUsage: analytics.filter(a => a.useCustomPrompt).length,
      lastExport: analytics[analytics.length - 1].timestamp
    };
  }

  function resetAnalytics() {
    localStorage.removeItem('teams-caption-analytics');
    console.log('Analytics reset');
  }

  // ========================================
  // ESPOSIZIONE API PUBBLICA
  // ========================================
  TeamsCaption.ExportAIModule.Core = {
    exportWithAI,
    generateQuickRecap,
    extractEnhancedMeetingData,
    inferAdvancedParticipantRole,
    calculateDetailedMeetingDuration,
    detectRecordingInfo,
    analyzeMeetingFlow,
    analyzeContentPatterns,
    getExportStatistics,
    resetAnalytics,
    isProcessing: () => isProcessingAI,
    isRecapProcessing: () => isProcessingRecap,
    validateModuleDependencies
  };

  // ========================================
  // EVENT LISTENERS
  // ========================================
  TeamsCaption.EventBus.subscribe('EXPORT_WITH_AI', exportWithAI);
  
  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log("Export AI Core Module v2.0.0 Initialized");
    
    // Verifica dipendenze dopo un breve delay
    setTimeout(() => {
      validateModuleDependencies();
    }, 1000);
  });

})();










