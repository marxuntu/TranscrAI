console.log("Teams Caption Extractor - Export AI Mistral Module v2.1.0 Loading...");
(function() {
  if (!window.TeamsCaption?.ExportAIModule) {
    console.error("❌ Export AI Mistral: Missing ExportAIModule namespace");
    return;
  }

  // ========================================
  // CONFIGURAZIONE API
  // ========================================
  const MISTRAL_CONFIG = {
    API_URL: 'https://api.mistral.ai/v1/chat/completions',
    API_KEY: 'BDUX1Kaw2XULcKJF6uQhumvi4O03jqc4',
    MODEL: 'mistral-large-latest',
    TEMPERATURE: 0.7,
    MAX_TOKENS: 4000
  };

  // ========================================
  // FUNZIONE PRINCIPALE - ELABORAZIONE AI  
  // ========================================
  async function processWithAI(meetingData, analysisConfig) {
    try {
      const prompt = buildMistralPrompt(meetingData, analysisConfig);
      console.log("📝 Generated prompt length:", prompt.length);
      
      const apiResponse = await callMistralAPI(prompt);
      const parsedAnalysis = parseMistralResponse(apiResponse);
      
      return parsedAnalysis;
    } catch (error) {
      console.error('❌ Mistral processing error:', error);
      throw new Error(`Errore elaborazione AI: ${error.message}`);
    }
  }

  // ========================================
  // COSTRUZIONE PROMPT MIGLIORATA CON EMAIL
  // ========================================
  function buildMistralPrompt(meetingData, analysisConfig) {
    if (analysisConfig.customPrompt) {
      return buildCustomPrompt(meetingData, analysisConfig);
    }
    
    return buildStandardPromptWithEmail(meetingData, analysisConfig);
  }

  function buildCustomPrompt(meetingData, analysisConfig) {
    const languageInstruction = getLanguageInstruction(analysisConfig.language);
    const focusInstruction = getFocusInstruction(analysisConfig.type);
    const meetingInfo = formatMeetingInfo(meetingData);
    const contentSections = formatContentSections(meetingData);
    
    let prompt = analysisConfig.customPrompt;
    prompt = prompt.replace('{languageInstruction}', languageInstruction);
    prompt = prompt.replace('{focusInstruction}', focusInstruction);
    prompt = prompt.replace('{meetingInfo}', meetingInfo);
    prompt = prompt.replace('{contentSections}', contentSections);
    
    return validatePrompt(prompt);
  }

  function buildStandardPromptWithEmail(meetingData, analysisConfig) {
    const languageInstruction = getLanguageInstruction(analysisConfig.language);
    const focusInstruction = getFocusInstruction(analysisConfig.type);
    const meetingInfo = formatMeetingInfo(meetingData);
    const contentSections = formatContentSections(meetingData);
    const emailInstructions = getEmailInstructions(analysisConfig.language);
    
    return validatePrompt(`${languageInstruction} ${focusInstruction}

Analizza questa trascrizione di meeting Microsoft Teams e fornisci un'analisi completa strutturata.

${meetingInfo}

${contentSections}

Fornisci l'analisi in questo formato ESATTO:

## SUMMARY
[Riassunto esecutivo di 2-3 frasi del meeting]

## HIGHLIGHTS  
- [Punto chiave 1 con dettagli specifici]
- [Punto chiave 2 con dettagli specifici] 
- [Punto chiave 3 con dettagli specifici]
- [Altri punti importanti emersi dalla discussione]

## TODO
- [Azione 1 con responsabile se identificabile e deadline se menzionata]
- [Azione 2 con responsabile se identificabile e deadline se menzionata]
- [Azione 3 con responsabile se identificabile e deadline se menzionata]
- [Altre azioni necessarie emerse dal meeting]

## EMAIL_CONTENT
${emailInstructions}

## EXTENDED_SUMMARY
[Analisi dettagliata che include: contesto del meeting, decisioni prese, discussioni importanti, next steps, riferimenti a screenshot se presenti, dinamiche del team, problemi identificati, soluzioni proposte]

## NOTES
[Osservazioni aggiuntive, insights strategici, raccomandazioni per il follow-up, considerazioni sui rischi, opportunità identificate]

Sii preciso, professionale e fornisci dettagli specifici basati sul contenuto del meeting.`);
  }

  function getEmailInstructions(language) {
    if (language === 'it') {
      return `[Scrivi una email di follow-up professionale in italiano che includa:
- Saluto appropriato ai partecipanti
- Ringraziamento per la partecipazione
- Riassunto breve dei punti chiave discussi
- Lista delle azioni da intraprendere con responsabili
- Prossimi passi/appuntamenti se menzionati
- Chiusura professionale
- Mantieni un tono professionale ma cordiale
- Lungo circa 200-300 parole]`;
    } else {
      return `[Write a professional follow-up email in English that includes:
- Appropriate greeting to participants
- Thank you for participation
- Brief summary of key points discussed
- List of action items with owners
- Next steps/appointments if mentioned
- Professional closing
- Keep professional but friendly tone
- Around 200-300 words]`;
    }
  }

  function getLanguageInstruction(language) {
    return language === 'it' ? 'Rispondi in italiano.' : 'Please respond in English.';
  }

  function getFocusInstruction(analysisType) {
    const instructions = {
      'change': 'Analizza dal punto di vista del Change Management: stakeholder, resistenze, strategie di adozione, impatti organizzativi.',
      'project': 'Analizza dal punto di vista del Project Management: milestone, rischi, decisioni, resource allocation, timeline.',
      'product': 'Analizza dal punto di vista del Product Management: requisiti utente, roadmap, prioritizzazione, market feedback.'
    };
    
    return instructions[analysisType] || instructions['project'];
  }

  function formatMeetingInfo(meetingData) {
    return `INFORMAZIONI MEETING:
Titolo: ${meetingData.title}
Cliente: ${meetingData.customer || 'N/A'}
Progetto: ${meetingData.project || 'N/A'}
Data: ${meetingData.date.toLocaleDateString('it-IT')}
Durata: ${meetingData.duration.text}
Partecipanti: ${meetingData.participants.length} (${meetingData.participants.slice(0, 5).map(p => p.name).join(', ')})
Messaggi totali: ${meetingData.stats.totalMessages}
Highlights marcati: ${meetingData.stats.highlights}
Todo marcati: ${meetingData.stats.todos}
Note personali: ${meetingData.stats.personalNotes}
Screenshots: ${meetingData.stats.screenshots}`;
  }

  function formatContentSections(meetingData) {
    const sections = [];
    
    // Trascrizione completa (troncata se troppo lunga)
    if (meetingData.transcriptText) {
      let transcript = meetingData.transcriptText;
      if (transcript.length > 30000) { // Limite per evitare prompt troppo lunghi
        transcript = transcript.substring(0, 30000) + '\n[...TRANSCRIPT TRUNCATED FOR LENGTH...]';
        console.warn('⚠️ Transcript truncated due to length');
      }
      sections.push(`TRASCRIZIONE COMPLETA:
${transcript}`);
    }
    
    // Highlights marcati manualmente
    if (meetingData.highlights && meetingData.highlights.length > 0) {
      sections.push(`HIGHLIGHTS MARCATI MANUALMENTE:
${meetingData.highlights.map(h => `• [${new Date(h.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}] ${h.speaker}: ${h.text}`).join('\n')}`);
    }
    
    // Todo marcati manualmente
    if (meetingData.todos && meetingData.todos.length > 0) {
      sections.push(`TODO MARCATI MANUALMENTE:
${meetingData.todos.map(t => `• [${new Date(t.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}] ${t.speaker}: ${t.text}`).join('\n')}`);
    }
    
    // Note personali
    if (meetingData.notes && meetingData.notes.length > 0) {
      sections.push(`NOTE PERSONALI:
${meetingData.notes.map(n => `• [${new Date(n.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}] ${n.text}${n.referencedCaption ? ` (Rif: "${n.referencedCaption.text.substring(0, 100)}...")` : ''}`).join('\n')}`);
    }

    // Screenshots info
    if (meetingData.screenshots && meetingData.screenshots.length > 0) {
      sections.push(`SCREENSHOTS CATTURATI:
${meetingData.screenshots.map((s, i) => `• Screenshot ${i + 1} alle ${new Date(s.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}${s.context ? ` - ${s.context}` : ''}`).join('\n')}`);
    }
    
    // Analisi partecipanti per contesto aggiuntivo
    if (meetingData.participants && meetingData.participants.length > 0) {
      const participantSummary = meetingData.participants.slice(0, 10).map(p => 
        `${p.name}: ${p.messageCount} messaggi, ${p.role || 'Participant'}`
      ).join(', ');
      sections.push(`ANALISI PARTECIPANTI:
${participantSummary}`);
    }
    
    return sections.join('\n\n');
  }

  // ========================================
  // CHIAMATA API MISTRAL
  // ========================================
  async function callMistralAPI(prompt) {
    const requestBody = {
      model: MISTRAL_CONFIG.MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: MISTRAL_CONFIG.TEMPERATURE,
      max_tokens: MISTRAL_CONFIG.MAX_TOKENS
    };

    const estimatedTokens = estimateTokens(prompt);
    console.log(`📊 Estimated input tokens: ~${estimatedTokens}`);

    try {
      console.log('📡 Calling Mistral API...');
      const response = await fetch(MISTRAL_CONFIG.API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${MISTRAL_CONFIG.API_KEY}`
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ API Error Response:', errorText);
        throw new Error(`API Error ${response.status}: ${response.statusText} - ${errorText}`);
      }

      const data = await response.json();
      
      if (!data.choices || !data.choices[0] || !data.choices[0].message) {
        console.error('❌ Invalid API response structure:', data);
        throw new Error('Invalid API response structure');
      }

      const responseContent = data.choices[0].message.content;
      const responseTokens = estimateTokens(responseContent);
      
      console.log(`✅ API Success - Response tokens: ~${responseTokens}`);
      logAPIUsage(estimatedTokens, responseTokens);

      return responseContent;
      
    } catch (error) {
      console.error('❌ Mistral API call failed:', error);
      
      if (error.message.includes('401') || error.message.includes('403')) {
        throw new Error('Errore autenticazione API Mistral. Verificare API key.');
      } else if (error.message.includes('429')) {
        throw new Error('Limite richieste API raggiunto. Riprovare più tardi.');
      } else if (error.message.includes('500')) {
        throw new Error('Errore server Mistral. Riprovare più tardi.');
      } else if (error.message.includes('Failed to fetch')) {
        throw new Error('Errore di connessione. Verificare la connessione internet.');
      } else {
        throw new Error(`Errore API: ${error.message}`);
      }
    }
  }

  // ========================================
  // PARSING RISPOSTA MISTRAL MIGLIORATA
  // ========================================
  function parseMistralResponse(content) {
    console.log('📝 Parsing Mistral response...');
    const sections = {};
    
    const sectionPatterns = {
      summary: /##\s*SUMMARY\s*\n(.*?)(?=##|$)/is,
      highlights: /##\s*HIGHLIGHTS?\s*\n(.*?)(?=##|$)/is,
      todos: /##\s*TODO\s*\n(.*?)(?=##|$)/is,
      emailContent: /##\s*EMAIL[_\s]CONTENT\s*\n(.*?)(?=##|$)/is,
      extendedSummary: /##\s*EXTENDED[_\s]SUMMARY\s*\n(.*?)(?=##|$)/is,
      notes: /##\s*NOTES?\s*\n(.*?)(?=##|$)/is
    };

    let sectionsFound = 0;
    Object.entries(sectionPatterns).forEach(([key, pattern]) => {
      const match = content.match(pattern);
      if (match) {
        sections[key] = cleanSection(match[1]);
        sectionsFound++;
        console.log(`✅ Found section: ${key} (${sections[key].length} chars)`);
      } else {
        console.warn(`⚠️ Section "${key}" not found in Mistral response`);
        sections[key] = getDefaultSection(key);
      }
    });

    console.log(`📊 Parsed ${sectionsFound}/6 sections successfully`);
    
    // Debug: mostra primi 200 caratteri di ogni sezione
    Object.entries(sections).forEach(([key, value]) => {
      console.log(`🔍 ${key}: ${value.substring(0, 200)}...`);
    });
    
    // Fallback: se non trova nessuna sezione strutturata
    if (sectionsFound === 0) {
      console.warn('⚠️ No structured sections found, trying free-form parsing...');
      return parseFreeFormResponse(content);
    }

    return sections;
  }

  function parseFreeFormResponse(content) {
    console.log('🔄 Using fallback parsing for unstructured response');
    const lines = content.split('\n').filter(line => line.trim());
    
    return {
      summary: lines.slice(0, 3).join(' ') || 'Riassunto non disponibile.',
      highlights: lines.filter(line => line.includes('•') || line.includes('-')).slice(0, 5).join('\n') || '• Highlights non identificati.',
      todos: lines.filter(line => line.toLowerCase().includes('azione') || line.toLowerCase().includes('todo')).slice(0, 3).join('\n') || '• Azioni non identificate.',
      emailContent: generateFallbackEmail(lines),
      extendedSummary: lines.slice(3, 10).join(' ') || 'Analisi estesa non disponibile.',
      notes: lines.slice(-3).join(' ') || 'Note aggiuntive non disponibili.'
    };
  }

  function generateFallbackEmail(lines) {
    const summary = lines.slice(0, 2).join(' ');
    return `Hi team,

Thank you for attending today's meeting.

Here's a brief summary of what we discussed:
${summary}

Please review and let me know if I missed anything important.

Best regards`;
  }

  function cleanSection(text) {
    return text.trim()
      .replace(/^\s*[\[\]]/gm, '')        // Rimuovi [ ] all'inizio delle righe
      .replace(/^\s*[\-\*•]\s*/gm, '- ')  // Normalizza bullet points
      .replace(/\n\s*\n/g, '\n')          // Rimuovi righe vuote multiple
      .replace(/^\s+|\s+$/g, '');         // Trim generale
  }

  function getDefaultSection(sectionKey) {
    const defaults = {
      summary: 'Riassunto non disponibile dalla risposta AI.',
      highlights: '- Highlights non identificati dalla risposta AI.\n- Controllare manualmente i contenuti del meeting.',
      todos: '- Azioni non identificate dalla risposta AI.\n- Rivedere manualmente per identificare task.',
      emailContent: `Hi team,

Thank you for attending today's meeting.

Unfortunately, the AI was unable to generate a proper email summary. Please review the meeting transcript for important details.

Best regards`,
      extendedSummary: 'Analisi estesa non disponibile dalla risposta AI.',
      notes: 'Note aggiuntive non disponibili dalla risposta AI.'
    };
    
    return defaults[sectionKey] || 'Contenuto non disponibile.';
  }

  // ========================================
  // UTILITIES E DEBUGGING MIGLIORATI
  // ========================================
  function validatePrompt(prompt) {
    const maxLength = 45000; // Limite più conservativo
    
    if (prompt.length > maxLength) {
      console.warn(`⚠️ Prompt molto lungo (${prompt.length} chars), troncamento necessario`);
      
      const sections = prompt.split('\n\n');
      const criticalSections = [];
      const transcriptSections = [];
      let currentLength = 0;
      
      // Prima aggiungi sezioni critiche (istruzioni, info meeting)
      for (const section of sections) {
        if (section.includes('INFORMAZIONI MEETING') || 
            section.includes('formato ESATTO') ||
            section.includes('Analizza questa trascrizione')) {
          criticalSections.push(section);
          currentLength += section.length + 2;
        } else if (section.includes('TRASCRIZIONE COMPLETA')) {
          transcriptSections.push(section);
        }
      }
      
      // Poi aggiungi trascrizione quanto basta
      const remainingLength = maxLength - currentLength;
      if (transcriptSections.length > 0 && remainingLength > 1000) {
        let transcriptContent = transcriptSections[0];
        if (transcriptContent.length > remainingLength) {
          transcriptContent = transcriptContent.substring(0, remainingLength - 100) + '\n[...TRANSCRIPT TRUNCATED DUE TO LENGTH LIMITS...]';
        }
        criticalSections.push(transcriptContent);
      }
      
      const truncatedPrompt = criticalSections.join('\n\n');
      console.log(`✂️ Prompt truncated from ${prompt.length} to ${truncatedPrompt.length} characters`);
      return truncatedPrompt;
    }
    
    return prompt;
  }

  function estimateTokens(text) {
    // Stima migliorata basata su analisi token reali
    return Math.ceil(text.length / 3.5);
  }

  function logAPIUsage(requestTokens, responseTokens) {
    const totalTokens = requestTokens + responseTokens;
    const estimatedCost = totalTokens * 0.000007; // $7 per million tokens
    
    console.log(`📊 API Usage Summary:
    Input: ~${requestTokens} tokens
    Output: ~${responseTokens} tokens
    Total: ~${totalTokens} tokens
    Estimated cost: ~$${estimatedCost.toFixed(4)} USD`);
    
    // Salva statistiche per monitoring
    const usage = JSON.parse(localStorage.getItem('mistral-api-usage') || '[]');
    usage.push({
      timestamp: new Date().toISOString(),
      inputTokens: requestTokens,
      outputTokens: responseTokens,
      totalTokens: totalTokens,
      estimatedCost: estimatedCost
    });
    
    // Mantieni solo ultimi 50 utilizzi
    if (usage.length > 50) {
      usage.splice(0, usage.length - 50);
    }
    
    localStorage.setItem('mistral-api-usage', JSON.stringify(usage));
  }

  // ========================================
  // DEBUG E TESTING MIGLIORATI
  // ========================================
  function testPromptGeneration(meetingData, analysisConfig) {
    console.log('🧪 Testing prompt generation...');
    const prompt = buildMistralPrompt(meetingData, analysisConfig);
    console.log('Generated prompt preview:', prompt.substring(0, 1000) + '...');
    console.log('Prompt length:', prompt.length);
    console.log('Estimated tokens:', estimateTokens(prompt));
    
    // Test sezioni del prompt
    const sections = ['INFORMAZIONI MEETING', 'TRASCRIZIONE COMPLETA', 'formato ESATTO'];
    sections.forEach(section => {
      const hasSection = prompt.includes(section);
      console.log(`🔍 Section "${section}": ${hasSection ? '✅ Found' : '❌ Missing'}`);
    });
    
    return prompt;
  }

  function debugResponse(content) {
    console.log('🔍 Debug - Raw API response preview:', content.substring(0, 1000) + '...');
    console.log('🔍 Response length:', content.length);
    
    // Controlla se contiene le sezioni richieste
    const sections = ['SUMMARY', 'HIGHLIGHTS', 'TODO', 'EMAIL_CONTENT', 'EXTENDED_SUMMARY', 'NOTES'];
    sections.forEach(section => {
      const found = content.includes(section);
      console.log(`🔍 Section ${section}: ${found ? '✅ Found' : '❌ Missing'}`);
      
      // Se trovata, mostra preview
      if (found) {
        const regex = new RegExp(`##\\s*${section}\\s*\\n(.*?)(?=##|$)`, 'is');
        const match = content.match(regex);
        if (match) {
          console.log(`📝 Preview ${section}:`, match[1].substring(0, 200) + '...');
        }
      }
    });
  }

  function getAPIUsageStats() {
    const usage = JSON.parse(localStorage.getItem('mistral-api-usage') || '[]');
    if (usage.length === 0) return null;
    
    const totalCost = usage.reduce((sum, u) => sum + u.estimatedCost, 0);
    const totalTokens = usage.reduce((sum, u) => sum + u.totalTokens, 0);
    const avgTokensPerCall = Math.round(totalTokens / usage.length);
    
    return {
      totalCalls: usage.length,
      totalTokens: totalTokens,
      totalCost: totalCost,
      avgTokensPerCall: avgTokensPerCall,
      lastCall: usage[usage.length - 1].timestamp
    };
  }

  // ========================================
  // ESPOSIZIONE API PUBBLICA
  // ========================================
  TeamsCaption.ExportAIModule.Mistral = {
    processWithAI,
    buildMistralPrompt,
    buildCustomPrompt,
    buildStandardPromptWithEmail,
    callMistralAPI,
    parseMistralResponse,
    validatePrompt,
    estimateTokens,
    testPromptGeneration,
    debugResponse,
    getAPIUsageStats,
    cleanSection,
    MISTRAL_CONFIG
  };

  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log("✅ Export AI Mistral Module v2.1.0 Initialized");
  });

})();