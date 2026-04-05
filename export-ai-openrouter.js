console.log("Teams Caption Extractor - Export AI OpenRouter Module v1.0.0 Loading...");
(function() {
  if (!window.TeamsCaption?.ExportAIModule) {
    console.error("Export AI OpenRouter: Missing ExportAIModule namespace");
    return;
  }

  const OPENROUTER_CONFIG = {
    TEMPERATURE: 0.7,
    MAX_TOKENS: 4000,
    MAX_PROMPT_CHARS: 45000
  };

  async function processWithAI(meetingData, analysisConfig, settings) {
    const apiKey = settings?.openRouterKey || '';
    const model = (settings?.openRouterModel || '').trim().replace(/\s+\(.*\)$/, '');
    if (!apiKey) {
      throw new Error('OpenRouter API key not configured');
    }
    if (!model) {
      throw new Error('OpenRouter model not configured');
    }

    const prompt = buildOpenRouterPrompt(meetingData, analysisConfig);
    const apiResponse = await callOpenRouterAPI(prompt, model, apiKey);
    const content = extractResponseContent(apiResponse);
    return parseOpenRouterResponse(content);
  }

  async function fetchFreeModels(apiKey) {
    const response = await new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({
        action: 'fetchOpenRouterModels',
        apiKey: apiKey || ''
      }, (result) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (!result || !result.success) {
          reject(new Error(result?.error || 'Failed to load OpenRouter models'));
          return;
        }
        resolve(result.data);
      });
    });

    const models = response?.data || response?.models || [];
    const mapped = models.map(model => {
      const pricing = model?.pricing || {};
      const prompt = parseFloat(pricing.prompt || '1');
      const completion = parseFloat(pricing.completion || '1');
      const byPricing = prompt === 0 && completion === 0;
      const byId = typeof model?.id === 'string' && model.id.includes(':free');
      return {
        id: model.id,
        name: model.name || model.id,
        context_length: model.context_length || 0,
        isFree: byPricing || byId,
        pricing
      };
    });

    mapped.sort((a, b) => {
      if (a.isFree !== b.isFree) return a.isFree ? -1 : 1;
      if (b.context_length !== a.context_length) {
        return b.context_length - a.context_length;
      }
      return a.id.localeCompare(b.id);
    });

    const freeCount = mapped.filter(m => m.isFree).length;
    return { models: mapped, freeCount, totalCount: mapped.length };
  }

  function extractResponseContent(response) {
    if (!response) return '';
    const choice = response.choices && response.choices[0] ? response.choices[0] : null;
    if (choice?.message?.content) return choice.message.content;
    if (choice?.text) return choice.text;
    if (response?.output_text) return response.output_text;
    if (response?.raw) return response.raw;
    return '';
  }

  function buildOpenRouterPrompt(meetingData, analysisConfig) {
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

Analyze this Microsoft Teams meeting transcript and provide a complete structured analysis.

${meetingInfo}

${contentSections}

Return the analysis in this exact format:

## SUMMARY
[Executive summary in 2-3 sentences]

## HIGHLIGHTS
- [Key point 1 with specific details]
- [Key point 2 with specific details]
- [Key point 3 with specific details]
- [Other important points discussed]

## TODO
- [Action 1 with owner if available and deadline if mentioned]
- [Action 2 with owner if available and deadline if mentioned]
- [Action 3 with owner if available and deadline if mentioned]
- [Other actions required from the meeting]

## EMAIL_CONTENT
${emailInstructions}

## EXTENDED_SUMMARY
[Detailed analysis including context, decisions, discussion highlights, next steps, references to screenshots if present, team dynamics, issues identified, proposed solutions]

## NOTES
[Additional observations, strategic insights, follow-up recommendations, risks, opportunities]
`);
  }

  function getEmailInstructions(language) {
    if (language === 'it') {
      return `[Scrivi una email di follow-up professionale in italiano che includa:
- Saluto appropriato ai partecipanti
- Ringraziamento per la partecipazione
- Breve riassunto dei punti chiave discussi
- Lista delle azioni da intraprendere con responsabili
- Prossimi passi/appuntamenti se menzionati
- Chiusura professionale
- Tono professionale ma cordiale
- Circa 200-300 parole]`;
    }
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

  function getLanguageInstruction(language) {
    return language === 'it' ? 'Rispondi in italiano.' : 'Please respond in English.';
  }

  function getFocusInstruction(analysisType) {
    const instructions = {
      change: 'Analizza dal punto di vista del Change Management: stakeholder, resistenze, strategie di adozione, impatti organizzativi.',
      project: 'Analizza dal punto di vista del Project Management: milestone, rischi, decisioni, resource allocation, timeline.',
      product: 'Analizza dal punto di vista del Product Management: requisiti utente, roadmap, prioritizzazione, market feedback.'
    };
    return instructions[analysisType] || instructions.project;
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

    if (meetingData.transcriptText) {
      let transcript = meetingData.transcriptText;
      if (transcript.length > 30000) {
        transcript = transcript.substring(0, 30000) + '\n[...TRANSCRIPT TRUNCATED FOR LENGTH...]';
        console.warn('Transcript truncated due to length');
      }
      sections.push(`TRASCRIZIONE COMPLETA:
${transcript}`);
    }

    if (meetingData.highlights && meetingData.highlights.length > 0) {
      sections.push(`HIGHLIGHTS MARCATI MANUALMENTE:
${meetingData.highlights.map(h => `- [${new Date(h.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}] ${h.speaker}: ${h.text}`).join('\n')}`);
    }

    if (meetingData.todos && meetingData.todos.length > 0) {
      sections.push(`TODO MARCATI MANUALMENTE:
${meetingData.todos.map(t => `- [${new Date(t.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}] ${t.speaker}: ${t.text}`).join('\n')}`);
    }

    if (meetingData.notes && meetingData.notes.length > 0) {
      sections.push(`NOTE PERSONALI:
${meetingData.notes.map(n => `- [${new Date(n.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}] ${n.text}${n.referencedCaption ? ` (Rif: "${n.referencedCaption.text.substring(0, 100)}...")` : ''}`).join('\n')}`);
    }

    if (meetingData.screenshots && meetingData.screenshots.length > 0) {
      sections.push(`SCREENSHOTS CATTURATI:
${meetingData.screenshots.map((s, i) => `- Screenshot ${i + 1} alle ${new Date(s.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}${s.context ? ` - ${s.context}` : ''}`).join('\n')}`);
    }

    if (meetingData.participants && meetingData.participants.length > 0) {
      const participantSummary = meetingData.participants.slice(0, 10).map(p =>
        `${p.name}: ${p.messageCount} messaggi, ${p.role || 'Participant'}`
      ).join(', ');
      sections.push(`ANALISI PARTECIPANTI:
${participantSummary}`);
    }

    return sections.join('\n\n');
  }

  function validatePrompt(prompt) {
    if (prompt.length > OPENROUTER_CONFIG.MAX_PROMPT_CHARS) {
      console.warn(`Prompt too long (${prompt.length} chars), truncating`);
      return prompt.substring(0, OPENROUTER_CONFIG.MAX_PROMPT_CHARS);
    }
    return prompt;
  }

  async function callOpenRouterAPI(prompt, model, apiKey) {
    const requestBody = {
      model: model,
      messages: [{ role: 'user', content: prompt }],
      temperature: OPENROUTER_CONFIG.TEMPERATURE,
      max_tokens: OPENROUTER_CONFIG.MAX_TOKENS
    };

    const response = await new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({
        action: 'callOpenRouter',
        apiKey: apiKey,
        payload: requestBody
      }, (result) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (!result || !result.success) {
          reject(new Error(result?.error || 'OpenRouter request failed'));
          return;
        }
        resolve(result.data);
      });
    });

    return response;
  }

  function parseOpenRouterResponse(content) {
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
        sectionsFound += 1;
      } else {
        sections[key] = getDefaultSection(key);
      }
    });

    if (sectionsFound === 0) {
      return parseFreeFormResponse(content);
    }
    return sections;
  }

  function parseFreeFormResponse(content) {
    const lines = content.split('\n').filter(line => line.trim());
    return {
      summary: lines.slice(0, 3).join(' ') || 'Riassunto non disponibile.',
      highlights: lines.filter(line => line.includes('-')).slice(0, 5).join('\n') || 'Highlights non identificati.',
      todos: lines.filter(line => line.toLowerCase().includes('azione') || line.toLowerCase().includes('todo')).slice(0, 3).join('\n') || 'Azioni non identificate.',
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
      .replace(/^\s*[\[\]]/gm, '')
      .replace(/^\s*[\-\*]\s*/gm, '- ')
      .replace(/\n\s*\n/g, '\n')
      .replace(/^\s+|\s+$/g, '');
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

  TeamsCaption.ExportAIModule.OpenRouter = {
    processWithAI,
    fetchFreeModels
  };
})();
