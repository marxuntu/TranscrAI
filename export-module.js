// modules/export-module.js - EXPORT ORIENTATO PM/CM (v5.0.2) - FULL CAPTIONS FROM STORAGE
console.log("Teams Caption Extractor - Export Module PM/CM ORIENTED Loading...");

(function() {
  // Configurazione per l'export strutturato
  const EXPORT_CONFIG = {
    includeAIAnalysis: true,
    includeScreenshots: true,
    includePersonalNotes: true,
    includeTranscript: true,
    timeZone: 'Europe/Rome',
    dateFormat: 'it-IT'
  };

  /**
   * LOAD FULL CAPTIONS FROM STORAGE
   * UI only keeps 300 captions for performance, but storage has all of them
   * FIX: Force save before loading to ensure all current captions are included
   */
  async function loadFullCaptionsFromStorage() {
    const uiCaptions = TeamsCaption.state.captions || [];
    const uiCount = uiCaptions.length;

    try {
      // CRITICAL FIX: Force save current state BEFORE loading
      // This ensures that any captions in UI memory are saved to storage first
      if (TeamsCaption.SessionBackup?.save) {
        console.log('[Export] Forcing session save before loading full captions...');
        await TeamsCaption.SessionBackup.save(true); // forceComplete = true
      }

      const sessionId = TeamsCaption.SessionBackup?.getCurrentSessionId?.();
      if (!sessionId) {
        console.warn('[Export] No session ID available, using current UI captions only');
        return uiCaptions;
      }

      const session = await TeamsCaption.SessionBackup?.get?.(sessionId);
      if (session && session.captions && session.captions.length > 0) {
        const storageCount = session.captions.length;
        console.log(`[Export] ✅ Loaded ${storageCount} captions from storage (UI had ${uiCount})`);

        // Sanity check: if storage has fewer than UI, something is wrong
        if (storageCount < uiCount) {
          console.warn(`[Export] ⚠️ Storage has fewer captions (${storageCount}) than UI (${uiCount}). This should not happen.`);
          // Force another save and reload
          await TeamsCaption.SessionBackup.save(true);
          const retrySession = await TeamsCaption.SessionBackup.get(sessionId);
          if (retrySession && retrySession.captions && retrySession.captions.length >= storageCount) {
            console.log(`[Export] Retry loaded ${retrySession.captions.length} captions`);
            return retrySession.captions;
          }
        }

        return session.captions;
      } else {
        console.warn('[Export] No captions found in storage session, using UI captions');
      }
    } catch (e) {
      console.error('[Export] Failed to load from storage:', e);
    }

    // Fallback to UI captions if storage fails
    console.log(`[Export] Fallback: returning ${uiCount} UI captions`);
    return uiCaptions;
  }

  /**
   * ESPORTA TRASCRIZIONE CON STRUTTURA PM/CM - ASYNC VERSION
   * Loads full captions from storage before export
   */
  async function exportTranscriptPMCM() {
    console.log("🚀 Starting PM/CM oriented export");

    // Load full captions from storage (UI only has 300 for performance)
    const fullCaptions = await loadFullCaptionsFromStorage();

    // Temporarily store full captions for extractMeetingData() to use
    TeamsCaption.state._fullCaptionsForExport = fullCaptions;

    // Verifica dati disponibili
    if (!fullCaptions || fullCaptions.length === 0) {
      TeamsCaption.DOMUtils.showNotification('Nessuna trascrizione da esportare', 'error');
      delete TeamsCaption.state._fullCaptionsForExport;
      return;
    }

    // Ottieni formato selezionato
    const format = TeamsCaption.state.fileFormat || 'html';
    console.log("📄 Export format:", format);

    // Debug: statistiche export
    const stats = getExportStatistics();
    console.log("📊 Export stats:", stats);

    // Se formato TXT e ci sono screenshots, usa export ZIP
    const screenshots = TeamsCaption.state.screenshots || [];
    if (format === 'txt' && screenshots.length > 0) {
      console.log("📸 Screenshots found, using TXT+ZIP export");
      exportTranscriptTxtWithZip();
      return;
    }

    // Genera contenuto secondo il formato
    let content, extension, mimeType;

    if (format === 'html') {
      content = generatePMCMHtmlContent();
      extension = 'html';
      mimeType = 'text/html';
    } else {
      content = generatePMCMTextContent();
      extension = 'txt';
      mimeType = 'text/plain';
    }

    // FIXED: Avvia download usando browser download
    downloadFileFixed(content, extension, mimeType);

    if (format === 'txt') {
      saveLatestTranscriptText(content);
    }

    // Notifica successo
    TeamsCaption.DOMUtils.showNotification(
      `📄 Export completato: ${stats.totalSections} sezioni, ${stats.totalCaptions} messaggi`,
      'success'
    );

    // Cleanup temporary full captions
    delete TeamsCaption.state._fullCaptionsForExport;
  }

  /**
   * ESPORTA TXT + SCREENSHOTS IN ZIP - ASYNC VERSION
   */
  async function exportTranscriptTxtWithZip() {
    console.log("Starting TXT+ZIP export");

    // Load full captions from storage if not already loaded
    if (!TeamsCaption.state._fullCaptionsForExport) {
      TeamsCaption.state._fullCaptionsForExport = await loadFullCaptionsFromStorage();
    }

    const fullCaptions = TeamsCaption.state._fullCaptionsForExport;
    if (!fullCaptions || fullCaptions.length === 0) {
      TeamsCaption.DOMUtils.showNotification('Nessuna trascrizione da esportare', 'error');
      delete TeamsCaption.state._fullCaptionsForExport;
      return;
    }

    const textContent = generatePMCMTextContent();
    const screenshots = TeamsCaption.state.screenshots || [];
    const baseName = buildExportBaseName();
    const files = [];

    files.push({
      name: `${baseName}.txt`,
      data: new TextEncoder().encode(textContent)
    });

    screenshots.forEach((shot, index) => {
      if (!shot?.dataUrl) return;
      const { bytes, ext } = dataUrlToBytes(shot.dataUrl);
      const suffix = String(index + 1).padStart(2, '0');
      files.push({
        name: `screenshots/${baseName}_screenshot_${suffix}.${ext}`,
        data: bytes
      });
    });

    const chatMessages = fullCaptions.filter(c => c && c.isChat);
    if (chatMessages.length > 0) {
      const chatLines = chatMessages.map((msg) => {
        const time = msg.timestamp ? formatTime(msg.timestamp) : '';
        const speaker = msg.speaker || 'Unknown';
        return `${time} ${speaker}: ${msg.text}`;
      });
      const chatContent = `CHAT (${chatMessages.length})\n${'-'.repeat(20)}\n${chatLines.join('\n')}\n`;
      files.push({
        name: `${baseName}-chat.txt`,
        data: new TextEncoder().encode(chatContent)
      });
    }

    const zipBytes = createZipStore(files);
    const blob = new Blob([zipBytes], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}.zip`;
    document.body.appendChild(a);
    a.click();
    try { document.body.removeChild(a); } catch (e) { /* ignore */ }
    URL.revokeObjectURL(url);

    TeamsCaption.DOMUtils.showNotification('TXT+ZIP export completato', 'success');

    // Cleanup temporary full captions
    delete TeamsCaption.state._fullCaptionsForExport;
  }

  /**
   * DOWNLOAD FILE FIXED - USA BROWSER DOWNLOAD
   */
  function downloadFileFixed(content, extension, mimeType) {
    console.log("💾 Starting browser download...");
    
    try {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      
      a.download = `${buildExportBaseName()}.${extension}`;
      
      document.body.appendChild(a);
      a.click();
      try { document.body.removeChild(a); } catch (e) { /* ignore */ }
      URL.revokeObjectURL(url);

      console.log("✅ Browser download completed:", a.download);
      
    } catch (error) {
      console.error("❌ Error in browser download:", error);
      TeamsCaption.DOMUtils.showNotification('Errore nel download del file', 'error');
    }
  }

  function buildExportBaseName() {
    const now = new Date();
    const timestamp = formatItalianDateTime(now)
      .replace(/[\/\s:]/g, '-')
      .replace(/,/g, '');
    const meetingTitle = TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle();
    const sanitizedTitle = (meetingTitle || 'meeting')
      .replace(/[\\/:*?"<>|]/g, '_')
      .substring(0, 50);
    const customer = TeamsCaption.state.customerInfo;
    const customerPrefix = customer ? `${customer.replace(/[\\/:*?"<>|]/g, '_')}-` : '';
    return `${customerPrefix}${sanitizedTitle}-meeting-analysis-${timestamp}`;
  }

  function dataUrlToBytes(dataUrl) {
    const match = /^data:(.*?);base64,(.*)$/.exec(dataUrl || '');
    if (!match) {
      return { bytes: new Uint8Array(), ext: 'bin' };
    }
    const mime = match[1] || 'application/octet-stream';
    const base64 = match[2] || '';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const ext = mime.includes('png') ? 'png' : mime.includes('jpeg') ? 'jpg' : 'bin';
    return { bytes, ext };
  }

  function crc32(bytes) {
    let crc = 0 ^ -1;
    for (let i = 0; i < bytes.length; i += 1) {
      crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ bytes[i]) & 0xff];
    }
    return (crc ^ -1) >>> 0;
  }

  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i += 1) {
      let c = i;
      for (let k = 0; k < 8; k += 1) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function writeUint16(value) {
    return new Uint8Array([value & 0xff, (value >>> 8) & 0xff]);
  }

  function writeUint32(value) {
    return new Uint8Array([
      value & 0xff,
      (value >>> 8) & 0xff,
      (value >>> 16) & 0xff,
      (value >>> 24) & 0xff
    ]);
  }

  function concatBytes(parts) {
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    parts.forEach((part) => {
      out.set(part, offset);
      offset += part.length;
    });
    return out;
  }

  function createZipStore(files) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    files.forEach((file) => {
      const nameBytes = new TextEncoder().encode(file.name);
      const data = file.data || new Uint8Array();
      const crc = crc32(data);
      const compressedSize = data.length;
      const uncompressedSize = data.length;

      const localHeader = concatBytes([
        writeUint32(0x04034b50),
        writeUint16(20),
        writeUint16(0),
        writeUint16(0),
        writeUint16(0),
        writeUint16(0),
        writeUint32(crc),
        writeUint32(compressedSize),
        writeUint32(uncompressedSize),
        writeUint16(nameBytes.length),
        writeUint16(0),
        nameBytes
      ]);
      localParts.push(localHeader);
      localParts.push(data);

      const centralHeader = concatBytes([
        writeUint32(0x02014b50),
        writeUint16(20),
        writeUint16(20),
        writeUint16(0),
        writeUint16(0),
        writeUint16(0),
        writeUint16(0),
        writeUint32(crc),
        writeUint32(compressedSize),
        writeUint32(uncompressedSize),
        writeUint16(nameBytes.length),
        writeUint16(0),
        writeUint16(0),
        writeUint16(0),
        writeUint16(0),
        writeUint32(0),
        writeUint32(offset),
        nameBytes
      ]);
      centralParts.push(centralHeader);

      offset += localHeader.length + data.length;
    });

    const centralDir = concatBytes(centralParts);
    const endRecord = concatBytes([
      writeUint32(0x06054b50),
      writeUint16(0),
      writeUint16(0),
      writeUint16(files.length),
      writeUint16(files.length),
      writeUint32(centralDir.length),
      writeUint32(offset),
      writeUint16(0)
    ]);

    return concatBytes([...localParts, centralDir, endRecord]);
  }

  function saveLatestTranscriptText(content) {
    if (!content || !chrome?.runtime?.sendMessage) return;

    const transcriptData = {
      title: TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle(),
      meetingId: TeamsCaption.getMeetingId?.() || '',
      date: new Date().toISOString(),
      captions: TeamsCaption.state._fullCaptionsForExport || TeamsCaption.state.captions || [],
      screenshots: TeamsCaption.state.screenshots || [],
      personalNotes: TeamsCaption.state.personalNotes || [],
      fileFormat: 'txt',
      customer: TeamsCaption.state.customerInfo || '',
      project: TeamsCaption.state.projectInfo || '',
      isProcessed: true,
      isPMCMStructured: true,
      latestFile: true,
      textContent: content
    };

    chrome.runtime.sendMessage(
      { action: 'saveTranscriptLocally', data: transcriptData },
      () => {}
    );
  }

  /**
   * GENERA CONTENUTO HTML ORIENTATO PM/CM
   */
  function generatePMCMHtmlContent() {
    const meetingData = extractMeetingData();
    const pmcmSections = generatePMCMSections(meetingData);
    
    return `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${meetingData.title} - Meeting Analysis</title>
  <style>${generatePMCMStyles()}</style>
  <script>${generateInteractiveScript()}</script>
</head>
<body>
  <div class="document-container">
    ${generateDocumentHeader(meetingData)}
    ${generateTableOfContents(pmcmSections)}
    ${generateMeetingDetails(meetingData)}
    ${generateSummarySection(pmcmSections.summary)}
    ${generateHighlightsSection(pmcmSections.highlights)}
    ${generateTodoSection(pmcmSections.todos)}
    ${generateExtendedSummarySection(pmcmSections.extendedSummary)}
    ${generateNotesSection(pmcmSections.notes)}
    ${generateScreenshotsSection(pmcmSections.screenshots)}
    ${generateTranscriptSection(pmcmSections.transcript)}
    ${generateDocumentFooter(meetingData)}
  </div>
</body>
</html>`;
  }

/**
 * ESTRAI DATI MEETING COMPLETI CON PARTECIPANTI - USES FULL CAPTIONS FROM STORAGE
 */
function extractMeetingData() {
  // Use full captions from storage (loaded before export), fallback to UI captions
  const captions = TeamsCaption.state._fullCaptionsForExport || TeamsCaption.state.captions || [];
  const notes = TeamsCaption.state.personalNotes || [];
  const screenshots = TeamsCaption.state.screenshots || [];
  
  // Estrai partecipanti unici con statistiche - FIX: Controllo sicurezza
  const participantsMap = new Map();
  captions.forEach(caption => {
    if (caption.speaker) {
      if (!participantsMap.has(caption.speaker)) {
        participantsMap.set(caption.speaker, {
          name: caption.speaker,
          messageCount: 0,
          firstMessage: caption.timestamp,
          lastMessage: caption.timestamp,
          role: inferParticipantRole(caption.speaker, captions)
        });
      }
      const participant = participantsMap.get(caption.speaker);
      participant.messageCount++;
      participant.lastMessage = caption.timestamp;
    }
  });
  
  // FIX: Garantisci che participants sia sempre un array
  const participants = Array.from(participantsMap.values())
    .sort((a, b) => b.messageCount - a.messageCount);
  
  // FIX: Durata con controllo sicurezza
  const duration = calculateDetailedMeetingDuration(captions);
  
  // FIX: Statistiche con controlli di sicurezza
  const stats = {
    totalMessages: captions.length,
    highlights: captions.filter(c => c && c.isHighlight).length,
    todos: captions.filter(c => c && c.isTodo).length,
    chatMessages: captions.filter(c => c && c.isChat).length,
    personalNotes: notes.length,
    screenshots: screenshots.length,
    participants: participants.length,
    avgMessagesPerParticipant: participants.length > 0 ? Math.round(captions.length / participants.length) : 0
  };
  
  return {
    title: TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle() || 'Meeting',
    customer: TeamsCaption.state.customerInfo || '',
    project: TeamsCaption.state.projectInfo || '',
    date: new Date(),
    duration: duration,
    participants: participants, // FIX: Sempre definito
    meetingId: TeamsCaption.getMeetingId?.() || 'unknown',
    meetingUrl: window.location.href,
    platform: 'Microsoft Teams',
    recordingInfo: detectRecordingInfo(),
    stats: stats,
    captions: captions,
    notes: notes,
    screenshots: screenshots
  };
}

/**
 * INFERISCE RUOLO PARTECIPANTE - FIXED: RESA GLOBALE
 */
function inferParticipantRole(speakerName, allCaptions) {
  const speakerCaptions = allCaptions.filter(c => c.speaker === speakerName);
  const messageCount = speakerCaptions.length;
  const totalMessages = allCaptions.length;
  const participationRate = messageCount / totalMessages;
  
  // Logica semplice per inferire ruolo
  if (participationRate > 0.4) return 'Meeting Lead';
  if (participationRate > 0.2) return 'Active Participant';
  if (participationRate > 0.05) return 'Participant';
  return 'Observer';
}

/**
 * CALCOLA DURATA DETTAGLIATA
 */
function calculateDetailedMeetingDuration(captions) {
  if (!captions || captions.length < 2) return { text: "N/A", minutes: 0 };
  
  const start = new Date(captions[0].timestamp);
  const end = new Date(captions[captions.length - 1].timestamp);
  const durationMs = end - start;
  const minutes = Math.round(durationMs / 60000);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  
  let text;
  if (hours > 0) {
    text = `${hours}h ${remainingMinutes}m`;
  } else {
    text = `${minutes}m`;
  }
  
  return { text, minutes, start, end };
}

/**
 * RILEVA INFO REGISTRAZIONE
 */
function detectRecordingInfo() {
  // Cerca indicatori di registrazione nella pagina
  const recordingIndicators = document.querySelectorAll('[data-tid*="recording"], .recording-indicator, .rec-indicator');
  return {
    isRecorded: recordingIndicators.length > 0,
    indicatorsFound: recordingIndicators.length
  };
}

  /**
   * GENERA SEZIONI PM/CM STRUTTURATE
   */
  function generatePMCMSections(meetingData) {
    return {
      summary: generateAISummary(meetingData),
      highlights: generateStructuredHighlights(meetingData),
      todos: generateStructuredTodos(meetingData),
      extendedSummary: generateExtendedAnalysis(meetingData),
      notes: generateStructuredNotes(meetingData),
      screenshots: generateStructuredScreenshots(meetingData),
      transcript: generateStructuredTranscript(meetingData)
    };
  }

  /**
   * GENERA HEADER DOCUMENTO
   */
  function generateDocumentHeader(meetingData) {
    const formattedDate = formatItalianDateTime(meetingData.date);
    
    return `
    <header class="document-header">
      <div class="header-main">
        <h1 class="document-title">${meetingData.title}</h1>
        <div class="document-subtitle">Meeting Analysis & Transcript</div>
      </div>
      <div class="header-meta">
        <div class="meta-badge">📅 ${formattedDate}</div>
        <div class="meta-badge">⏱️ ${meetingData.duration.text}</div>
        <div class="meta-badge">👥 ${meetingData.participants.length} participants</div>
      </div>
    </header>`;
  }

  /**
   * GENERA INDICE
   */
  function generateTableOfContents(sections) {
    const tocItems = [
      { id: 'meeting-details', title: 'Meeting Details', icon: '📋' },
      { id: 'summary', title: 'Summary', icon: '📝', condition: sections.summary },
      { id: 'highlights', title: 'Highlights', icon: '⭐', condition: sections.highlights },
      { id: 'todos', title: 'Action Items', icon: '✅', condition: sections.todos },
      { id: 'extended-summary', title: 'Extended Analysis', icon: '🔍', condition: sections.extendedSummary },
      { id: 'notes', title: 'Personal Notes', icon: '📔', condition: sections.notes },
      { id: 'screenshots', title: 'Screenshots', icon: '📷', condition: sections.screenshots },
      { id: 'transcript', title: 'Full Transcript', icon: '💬', condition: sections.transcript }
    ].filter(item => item.condition !== false);
    
    return `
    <nav class="table-of-contents">
      <h2>📚 Table of Contents</h2>
      <ul class="toc-list">
        ${tocItems.map(item => `
          <li class="toc-item">
            <a href="#${item.id}" class="toc-link">
              <span class="toc-icon">${item.icon}</span>
              <span class="toc-title">${item.title}</span>
            </a>
          </li>
        `).join('')}
      </ul>
    </nav>`;
  }

  /**
   * GENERA DETTAGLI MEETING
   */
  function generateMeetingDetails(meetingData) {
    const formattedDate = formatItalianDateTime(meetingData.date);
    
    return `
    <section id="meeting-details" class="section">
      <h2 class="section-title">📋 Meeting Details</h2>
      <div class="details-grid">
        <div class="detail-group">
          <h3>Basic Information</h3>
          <div class="detail-item">
            <span class="detail-label">Customer:</span>
            <span class="detail-value">${meetingData.customer}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Project:</span>
            <span class="detail-value">${meetingData.project}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Date & Time:</span>
            <span class="detail-value">${formattedDate}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Duration:</span>
            <span class="detail-value">${meetingData.duration.text}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Platform:</span>
            <span class="detail-value">Microsoft Teams</span>
          </div>
        </div>
        
        <div class="detail-group">
          <h3>Participants (${meetingData.participants.length})</h3>
          <div class="participants-professional-list">
            ${meetingData.participants.map(p => `
              <div class="participant-item-professional">
                <div class="participant-info">
                  <div class="participant-name">${p.name}</div>
                  <div class="participant-role">${p.role}</div>
                </div>
                <div class="participant-stats">
                  <div class="participant-messages">${p.messageCount} messages</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        
        <div class="detail-group">
          <h3>Content Statistics</h3>
          <div class="stats-grid">
            <div class="stat-item">
              <div class="stat-number">${meetingData.stats.totalMessages}</div>
              <div class="stat-label">Total Messages</div>
            </div>
            <div class="stat-item">
              <div class="stat-number">${meetingData.stats.highlights}</div>
              <div class="stat-label">Highlights</div>
            </div>
            <div class="stat-item">
              <div class="stat-number">${meetingData.stats.todos}</div>
              <div class="stat-label">Action Items</div>
            </div>
            <div class="stat-item">
              <div class="stat-number">${meetingData.stats.personalNotes}</div>
              <div class="stat-label">Notes</div>
            </div>
            <div class="stat-item">
              <div class="stat-number">${meetingData.stats.screenshots}</div>
              <div class="stat-label">Screenshots</div>
            </div>
          </div>
        </div>
      </div>
    </section>`;
  }

/**
 * GENERA SEZIONE SUMMARY EXECUTIVE
 */
function generateSummarySection(summaryData) {
  if (!summaryData) return '';
  
  return `
  <section id="summary" class="section highlight-section">
    <h2 class="section-title">📝 Executive Summary</h2>
    <div class="summary-content">
      <div class="summary-main executive-summary">
        ${summaryData.main || 'Executive summary will be generated after AI processing. This section will contain key decisions, outcomes, and strategic directions discussed during the meeting.'}
      </div>
      ${summaryData.keyPoints ? `
      <div class="key-points">
        <h3>Strategic Outcomes</h3>
        <ul class="key-points-list">
          ${summaryData.keyPoints.map(point => `<li class="key-point"><strong>${extractKeyPhrase(point)}</strong> ${point.replace(extractKeyPhrase(point), '').trim()}</li>`).join('')}
        </ul>
      </div>
      ` : ''}
    </div>
  </section>`;
}

/**
 * ESTRAE FRASE CHIAVE PER GRASSETTO
 */
function extractKeyPhrase(text) {
  const words = text.split(' ');
  if (words.length <= 3) return words.slice(0, 2).join(' ');
  return words.slice(0, 3).join(' ');
}

/**
 * GENERA SEZIONE HIGHLIGHTS PROFESSIONALE
 */
function generateHighlightsSection(highlightsData) {
  if (!highlightsData || !highlightsData.items || highlightsData.items.length === 0) {
    return `
  <section id="highlights" class="section">
    <h2 class="section-title">⭐ Key Highlights</h2>
    <div class="empty-section">
      <p>No key highlights identified during the meeting.</p>
    </div>
  </section>`;
  }
  
  return `
  <section id="highlights" class="section">
    <h2 class="section-title">⭐ Key Highlights <span class="section-count">(${highlightsData.items.length})</span></h2>
    <div class="highlights-content">
      ${highlightsData.ai ? `
      <div class="ai-generated">
        <h3>🤖 AI-Identified Highlights</h3>
        <div class="ai-content highlights-list">
          ${formatHighlightsAsList(highlightsData.ai)}
        </div>
      </div>
      ` : ''}
      
      <div class="manual-highlights">
        <h3>📌 Manually Marked Highlights</h3>
        <div class="highlights-professional-list">
          ${highlightsData.items.map((highlight, index) => `
          <div class="highlight-item professional">
            <div class="highlight-bullet">•</div>
            <div class="highlight-content">
              <div class="highlight-text">
                <strong>${extractKeyTopic(highlight.text)}</strong> ${highlight.text.replace(extractKeyTopic(highlight.text), '').trim()}
              </div>
              <div class="highlight-meta">
                <span class="highlight-speaker">${highlight.speaker}</span>
                <span class="highlight-time">${formatTime(highlight.timestamp)}</span>
              </div>
            </div>
          </div>
          `).join('')}
        </div>
      </div>
    </div>
  </section>`;
}

/**
 * FORMATTA HIGHLIGHTS COME LISTA PROFESSIONALE
 */
function formatHighlightsAsList(content) {
  if (!content) return '';
  
  // Trasforma il contenuto in lista con bullet points ben formattati
  return content
    .split('\n')
    .filter(line => line.trim())
    .map(line => {
      const cleaned = line.replace(/^[•\-\*\s]+/, '').trim();
      if (cleaned) {
        const keyPhrase = extractKeyTopic(cleaned);
        return `<div class="ai-highlight-item">• <strong>${keyPhrase}</strong> ${cleaned.replace(keyPhrase, '').trim()}</div>`;
      }
      return '';
    })
    .filter(Boolean)
    .join('');
}

/**
 * ESTRAE TOPIC CHIAVE
 */
function extractKeyTopic(text) {
  const sentences = text.split(/[.!?]+/);
  const firstSentence = sentences[0] || text;
  const words = firstSentence.split(' ');
  
  // Estrae le prime 2-4 parole significative
  const significantWords = words.filter(word => 
    word.length > 3 && 
    !['that', 'this', 'with', 'from', 'they', 'were', 'been', 'have'].includes(word.toLowerCase())
  );
  
  return significantWords.slice(0, Math.min(3, significantWords.length)).join(' ');
}

/**
 * GENERA SEZIONE TODO CON CHECKBOX REALI
 */
function generateTodoSection(todosData) {
  if (!todosData || !todosData.items || todosData.items.length === 0) {
    return `
  <section id="todos" class="section">
    <h2 class="section-title">✅ Action Items</h2>
    <div class="empty-section">
      <p>No action items identified during the meeting.</p>
    </div>
  </section>`;
  }
  
  return `
  <section id="todos" class="section">
    <h2 class="section-title">✅ Action Items <span class="section-count">(${todosData.items.length})</span></h2>
    <div class="todos-content">
      ${todosData.ai ? `
      <div class="ai-generated">
        <h3>🤖 AI-Identified Action Items</h3>
        <div class="ai-content todos-list">
          ${formatTodosAsList(todosData.ai)}
        </div>
      </div>
      ` : ''}
      
      <div class="manual-todos">
        <h3>📋 Manually Marked Action Items</h3>
        <div class="todos-professional-list">
          ${todosData.items.map((todo, index) => {
            const assigneeInfo = extractAssigneeAndDeadline(todo.text);
            const cleanAction = cleanActionText(todo.text);
            
            return `
            <div class="todo-item professional">
              <input type="checkbox" id="todo-${index}" class="todo-checkbox-real" onchange="toggleTodoComplete('todo-${index}')">
              <label for="todo-${index}" class="todo-label">
                <div class="todo-content-professional">
                  <div class="todo-assignee">${assigneeInfo.assignee || 'Team'}</div>
                  <div class="todo-action" id="todo-text-${index}">${cleanAction}</div>
                  <div class="todo-deadline">${assigneeInfo.deadline || 'No deadline specified'}</div>
                </div>
              </label>
            </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  </section>`;
}

/**
 * FORMATTA TODO COME LISTA CON CHECKBOX
 */
function formatTodosAsList(content) {
  if (!content) return '';
  
  return content
    .split('\n')
    .filter(line => line.trim())
    .map((line, index) => {
      const cleaned = line.replace(/^[•\-\*\s]+/, '').trim();
      if (cleaned) {
        const assigneeInfo = extractAssigneeAndDeadline(cleaned);
        const cleanAction = cleanActionText(cleaned);
        
        return `
        <div class="ai-todo-item">
          <input type="checkbox" id="ai-todo-${index}" class="todo-checkbox-real">
          <label for="ai-todo-${index}">
            <strong>${assigneeInfo.assignee || 'Team'}</strong> – ${cleanAction} – <em>${assigneeInfo.deadline || 'TBD'}</em>
          </label>
        </div>`;
      }
      return '';
    })
    .filter(Boolean)
    .join('');
}

/**
 * PULISCE TESTO AZIONE RIMUOVENDO RIFERIMENTI
 */
function cleanActionText(text) {
  return text
    .replace(/\([^)]*IAE[^)]*\)/gi, '') // Rimuove (IAE) e simili
    .replace(/\([^)]*\)/g, '') // Rimuove altre parentesi
    .replace(/\s+/g, ' ')
    .trim();
}

  /**
   * GENERA SEZIONE EXTENDED SUMMARY
   */
  function generateExtendedSummarySection(extendedData) {
    if (!extendedData) return '';
    
    return `
    <section id="extended-summary" class="section">
      <h2 class="section-title">🔍 Extended Analysis</h2>
      <div class="extended-content">
        ${extendedData.ai ? `
        <div class="ai-analysis">
          <h3>🤖 AI Deep Analysis</h3>
          <div class="ai-content">${extendedData.ai}</div>
        </div>
        ` : ''}
        
        <div class="structured-analysis">
          <h3>📊 Structured Analysis</h3>
          <div class="analysis-grid">
            ${extendedData.decisions ? `
            <div class="analysis-section">
              <h4>🎯 Key Decisions Made</h4>
              <ul>${extendedData.decisions.map(d => `<li>${d}</li>`).join('')}</ul>
            </div>
            ` : ''}
            
            ${extendedData.risks ? `
            <div class="analysis-section">
              <h4>⚠️ Risks Identified</h4>
              <ul>${extendedData.risks.map(r => `<li>${r}</li>`).join('')}</ul>
            </div>
            ` : ''}
            
            ${extendedData.opportunities ? `
            <div class="analysis-section">
              <h4>💡 Opportunities</h4>
              <ul>${extendedData.opportunities.map(o => `<li>${o}</li>`).join('')}</ul>
            </div>
            ` : ''}
            
            ${extendedData.nextSteps ? `
            <div class="analysis-section">
              <h4>➡️ Next Steps</h4>
              <ul>${extendedData.nextSteps.map(s => `<li>${s}</li>`).join('')}</ul>
            </div>
            ` : ''}
          </div>
        </div>
        
        ${extendedData.screenshotReferences ? `
        <div class="screenshot-references">
          <h3>📷 Referenced Screenshots</h3>
          <p>This analysis references the following screenshots: ${extendedData.screenshotReferences.join(', ')}</p>
        </div>
        ` : ''}
      </div>
    </section>`;
  }

  /**
   * GENERA SEZIONE NOTE
   */
  function generateNotesSection(notesData) {
    if (!notesData || !notesData.items || notesData.items.length === 0) {
      return `
    <section id="notes" class="section">
      <h2 class="section-title">📔 Personal Notes</h2>
      <div class="empty-section">
        <p>No personal notes were added during the meeting.</p>
      </div>
    </section>`;
    }
    
    return `
    <section id="notes" class="section">
      <h2 class="section-title">📔 Personal Notes <span class="section-count">(${notesData.items.length})</span></h2>
      <div class="notes-content">
        <div class="notes-list">
          ${notesData.items.map((note, index) => `
          <div class="note-item">
            <div class="note-header">
              <span class="note-number">${index + 1}</span>
              <span class="note-time">${formatTime(note.timestamp)}</span>
            </div>
            <div class="note-content">${note.text}</div>
            ${note.referencedCaption ? `
            <div class="note-reference">
              <strong>Reference:</strong> ${note.referencedCaption.speaker}: "${note.referencedCaption.text.substring(0, 100)}..."
            </div>
            ` : ''}
          </div>
          `).join('')}
        </div>
      </div>
    </section>`;
  }

  /**
   * GENERA SEZIONE SCREENSHOTS
   */
  function generateScreenshotsSection(screenshotsData) {
    if (!screenshotsData || !screenshotsData.items || screenshotsData.items.length === 0) {
      return `
    <section id="screenshots" class="section">
      <h2 class="section-title">📷 Screenshots</h2>
      <div class="empty-section">
        <p>No screenshots were captured during the meeting.</p>
      </div>
    </section>`;
    }
    
    return `
    <section id="screenshots" class="section">
      <h2 class="section-title">📷 Screenshots <span class="section-count">(${screenshotsData.items.length})</span></h2>
      <div class="screenshots-content">
        <div class="screenshots-grid">
          ${screenshotsData.items.map((screenshot, index) => `
          <div class="screenshot-item">
            <div class="screenshot-header">
              <h4>Screenshot ${index + 1}</h4>
              <span class="screenshot-time">${formatTime(screenshot.timestamp)}</span>
            </div>
            <div class="screenshot-image-container">
              <img src="${screenshot.dataUrl}" alt="Screenshot ${index + 1}" class="screenshot-image" onclick="openScreenshotModal('${screenshot.dataUrl}', ${index + 1})">
              <div class="screenshot-overlay">
                <button onclick="openScreenshotModal('${screenshot.dataUrl}', ${index + 1})" class="screenshot-expand">🔍 View Full Size</button>
              </div>
            </div>
            ${screenshot.context ? `
            <div class="screenshot-context">
              <h5>Context:</h5>
              <p>${screenshot.context}</p>
            </div>
            ` : ''}
          </div>
          `).join('')}
        </div>
      </div>
    </section>`;
  }

  /**
   * GENERA SEZIONE TRASCRIZIONE
   */
  function generateTranscriptSection(transcriptData) {
    if (!transcriptData || !transcriptData.groups || transcriptData.groups.length === 0) {
      return `
    <section id="transcript" class="section">
      <h2 class="section-title">💬 Full Transcript</h2>
      <div class="empty-section">
        <p>No transcript available.</p>
      </div>
    </section>`;
    }
    
    return `
    <section id="transcript" class="section">
      <h2 class="section-title">💬 Full Transcript <span class="section-count">(${transcriptData.totalMessages} messages)</span></h2>
      <div class="transcript-controls">
        <button onclick="toggleTranscriptExpansion()" class="transcript-toggle" id="transcript-toggle">📖 Expand All Groups</button>
        <button onclick="searchTranscript()" class="transcript-search">🔍 Search Transcript</button>
      </div>
      <div class="transcript-content">
        ${transcriptData.groups.map((group, groupIndex) => `
        <div class="transcript-group ${group.isHighlighted ? 'group-highlighted' : ''} ${group.isTodo ? 'group-todo' : ''}" data-group="${groupIndex}">
          <div class="transcript-group-header" onclick="toggleGroup(${groupIndex})">
            <div class="group-speaker">
              <span class="speaker-name">${group.speaker}</span>
              ${group.isChat ? '<span class="chat-badge">CHAT</span>' : ''}
              ${group.isHighlighted ? '<span class="highlight-badge">★</span>' : ''}
              ${group.isTodo ? '<span class="todo-badge">✓</span>' : ''}
            </div>
            <div class="group-meta">
              <span class="group-time">${group.timeRange}</span>
              <span class="group-count">${group.messages.length} messages</span>
              <span class="group-toggle" id="toggle-${groupIndex}">▼</span>
            </div>
          </div>
          <div class="transcript-group-content" id="content-${groupIndex}">
            ${group.messages.map((message, msgIndex) => `
            <div class="transcript-message ${message.isHighlight ? 'message-highlighted' : ''} ${message.isTodo ? 'message-todo' : ''}" data-message="${msgIndex}">
              <div class="message-content">${message.text}</div>
              <div class="message-meta">
                <span class="message-time">${formatTime(message.timestamp)}</span>
                ${message.isHighlight ? '<span class="message-badge highlight-badge">★</span>' : ''}
                ${message.isTodo ? '<span class="message-badge todo-badge">✓</span>' : ''}
                ${message.isChat ? '<span class="message-badge chat-badge">💬</span>' : ''}
              </div>
            </div>
            `).join('')}
          </div>
        </div>
        `).join('')}
      </div>
    </section>`;
  }

  /**
   * GENERA FOOTER DOCUMENTO
   */
  function generateDocumentFooter(meetingData) {
    const generatedAt = formatItalianDateTime(new Date());
    
    return `
    <footer class="document-footer">
      <div class="footer-content">
        <div class="footer-main">
          <h3>📄 Document Information</h3>
          <div class="footer-details">
            <div class="footer-item">
              <span class="footer-label">Generated by:</span>
              <span class="footer-value">Teams Caption Extractor v5.0.1</span>
            </div>
            <div class="footer-item">
              <span class="footer-label">Generated at:</span>
              <span class="footer-value">${generatedAt}</span>
            </div>
            <div class="footer-item">
              <span class="footer-label">Meeting ID:</span>
              <span class="footer-value">${meetingData.meetingId}</span>
            </div>
          </div>
        </div>
        <div class="footer-actions">
          <button onclick="window.print()" class="footer-action">🖨️ Print Document</button>
          <button onclick="exportToPDF()" class="footer-action">📄 Export to PDF</button>
        </div>
      </div>
    </footer>`;
  }

  // HELPER FUNCTIONS

  function generateAISummary(meetingData) {
    // Placeholder per AI summary - sarà popolato dall'integrazione ChatGPT
    return {
      main: "AI summary will be generated here after processing with ChatGPT.",
      keyPoints: []
    };
  }

  function generateStructuredHighlights(meetingData) {
    const highlightedCaptions = meetingData.captions.filter(c => c.isHighlight);
    return {
      items: highlightedCaptions,
      ai: null // Sarà popolato dall'AI
    };
  }

  function generateStructuredTodos(meetingData) {
    const todoCaptions = meetingData.captions.filter(c => c.isTodo);
    return {
      items: todoCaptions,
      ai: null // Sarà popolato dall'AI
    };
  }

  function generateExtendedAnalysis(meetingData) {
    return {
      ai: null, // Sarà popolato dall'AI
      decisions: [],
      risks: [],
      opportunities: [],
      nextSteps: [],
      screenshotReferences: []
    };
  }

  function generateStructuredNotes(meetingData) {
    return {
      items: meetingData.notes
    };
  }

  function generateStructuredScreenshots(meetingData) {
    return {
      items: meetingData.screenshots
    };
  }

  function generateStructuredTranscript(meetingData) {
    const groups = groupCaptionsBySpeakerForExport(meetingData.captions);
    return {
      groups: groups.map(group => ({
        speaker: group.speaker,
        messages: group.captions,
        timeRange: formatTimeRange(group.timestamps),
        isHighlighted: group.captions.some(c => c.isHighlight),
        isTodo: group.captions.some(c => c.isTodo),
        isChat: group.captions.some(c => c.isChat)
      })),
      totalMessages: meetingData.captions.length
    };
  }

  function formatItalianDateTime(date) {
    return new Intl.DateTimeFormat('it-IT', {
      timeZone: 'Europe/Rome',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(date);
  }

  function formatTime(timestamp) {
    return new Date(timestamp).toLocaleTimeString('it-IT', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  }

  function formatTimeRange(timestamps) {
    if (!timestamps || timestamps.length === 0) return '';
    if (timestamps.length === 1) return formatTime(timestamps[0]);
    
    const start = formatTime(timestamps[0]);
    const end = formatTime(timestamps[timestamps.length - 1]);
    return `${start} - ${end}`;
  }

  function extractAssigneeAndDeadline(text) {
    const assigneeMatch = text.match(/@([a-zA-Z0-9]+)/);
    const dateMatch = text.match(/\b(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\b/);
    
    return {
      assignee: assigneeMatch ? assigneeMatch[1] : null,
      deadline: dateMatch ? dateMatch[1] : null
    };
  }

  function groupCaptionsBySpeakerForExport(captions) {
    const groups = [];
    let currentGroup = null;
    
    captions.forEach(caption => {
      if (!currentGroup || currentGroup.speaker !== caption.speaker) {
        if (currentGroup) groups.push(currentGroup);
        currentGroup = {
          speaker: caption.speaker,
          captions: [caption],
          timestamps: [caption.timestamp]
        };
      } else {
        currentGroup.captions.push(caption);
        currentGroup.timestamps.push(caption.timestamp);
      }
    });
    
    if (currentGroup) groups.push(currentGroup);
    return groups;
  }

  function getExportStatistics() {
    // Use full captions from storage for accurate stats
    const captions = TeamsCaption.state._fullCaptionsForExport || TeamsCaption.state.captions || [];
    const notes = TeamsCaption.state.personalNotes || [];
    const screenshots = TeamsCaption.state.screenshots || [];

    return {
      totalCaptions: captions.length,
      totalHighlights: captions.filter(c => c.isHighlight).length,
      totalTodos: captions.filter(c => c.isTodo).length,
      totalNotes: notes.length,
      totalScreenshots: screenshots.length,
      totalSections: 8 // Numero fisso di sezioni nella struttura PM/CM
    };
  }

  function generatePMCMStyles() {
    return `
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      line-height: 1.6;
      color: #333;
      background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
      min-height: 100vh;
    }
    
    .document-container {
      max-width: 1200px;
      margin: 0 auto;
      background: white;
      box-shadow: 0 10px 30px rgba(0,0,0,0.1);
      border-radius: 12px;
      overflow: hidden;
    }
    
    .document-header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 40px;
      text-align: center;
    }
    
    .document-title {
      font-size: 2.5em;
      font-weight: 700;
      margin-bottom: 10px;
      text-shadow: 0 2px 4px rgba(0,0,0,0.3);
    }
    
    .document-subtitle {
      font-size: 1.2em;
      opacity: 0.9;
      margin-bottom: 20px;
    }
    
    .header-meta {
      display: flex;
      justify-content: center;
      gap: 20px;
      flex-wrap: wrap;
    }
    
    .meta-badge {
      background: rgba(255,255,255,0.2);
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 0.9em;
      backdrop-filter: blur(10px);
    }
    
    .section {
      padding: 40px;
      border-bottom: 1px solid #eee;
    }
    
    .section:last-child {
      border-bottom: none;
    }
    
    .section-title {
      font-size: 1.8em;
      color: #2c3e50;
      margin-bottom: 30px;
      padding-bottom: 15px;
      border-bottom: 3px solid #3498db;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    
    .section-count {
      background: #3498db;
      color: white;
      padding: 4px 12px;
      border-radius: 15px;
      font-size: 0.7em;
      font-weight: 600;
    }
    
    .highlight-section {
      background: linear-gradient(135deg, #ffeaa7 0%, #fab1a0 100%);
      border-radius: 12px;
      margin: 20px 0;
    }
    
    .details-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 30px;
    }
    
    .detail-group h3 {
      color: #2c3e50;
      margin-bottom: 15px;
      font-size: 1.2em;
    }
    
    .detail-item {
      display: flex;
      justify-content: space-between;
      padding: 12px 0;
      border-bottom: 1px solid #ecf0f1;
    }
    
    .detail-label {
      font-weight: 600;
      color: #7f8c8d;
    }
    
    .detail-value {
      color: #2c3e50;
      font-weight: 500;
    }
    
    .participants-professional-list {
      display: grid;
      gap: 10px;
    }
    
    .participant-item-professional {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px;
      background: #f8f9fa;
      border-radius: 8px;
    }
    
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 15px;
    }
    
    .stat-item {
      text-align: center;
      padding: 20px;
      background: linear-gradient(135deg, #74b9ff 0%, #0984e3 100%);
      color: white;
      border-radius: 12px;
      box-shadow: 0 4px 15px rgba(116, 185, 255, 0.3);
    }
    
    .stat-number {
      font-size: 2em;
      font-weight: 700;
      display: block;
    }
    
    .stat-label {
      font-size: 0.9em;
      opacity: 0.9;
      margin-top: 5px;
    }
    
    .table-of-contents {
      background: #f8f9fa;
      padding: 30px;
      border-bottom: 1px solid #dee2e6;
    }
    
    .toc-list {
      list-style: none;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 10px;
      margin-top: 20px;
    }
    
    .toc-link {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 15px;
      background: white;
      border-radius: 8px;
      text-decoration: none;
      color: #495057;
      transition: all 0.3s ease;
      box-shadow: 0 2px 5px rgba(0,0,0,0.05);
    }
    
    .toc-link:hover {
      background: #007bff;
      color: white;
      transform: translateY(-2px);
      box-shadow: 0 4px 15px rgba(0,123,255,0.3);
    }
    
    .toc-icon {
      font-size: 1.2em;
    }
    
    .highlight-item, .todo-item, .note-item {
      background: white;
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 15px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.08);
      border-left: 4px solid #3498db;
      transition: transform 0.2s ease;
    }
    
    .highlight-item {
      border-left-color: #f39c12;
      background: linear-gradient(135deg, #fff9e6 0%, #fff3cd 100%);
    }
    
    .todo-item {
      border-left-color: #27ae60;
      background: linear-gradient(135deg, #e8f5e8 0%, #d4edda 100%);
      display: flex;
      gap: 15px;
      align-items: flex-start;
    }
    
    .todo-checkbox-real {
      width: 20px;
      height: 20px;
      cursor: pointer;
      margin-top: 5px;
    }
    
    .todo-content-professional {
      flex: 1;
    }
    
    .screenshot-item {
      background: white;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 4px 15px rgba(0,0,0,0.1);
      margin-bottom: 25px;
    }
    
    .screenshot-image-container {
      position: relative;
      overflow: hidden;
    }
    
    .screenshot-image {
      width: 100%;
      height: auto;
      cursor: pointer;
      transition: transform 0.3s ease;
    }
    
    .screenshot-image:hover {
      transform: scale(1.02);
    }
    
    .screenshot-overlay {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0,0,0,0.7);
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transition: opacity 0.3s ease;
    }
    
    .screenshot-item:hover .screenshot-overlay {
      opacity: 1;
    }
    
    .screenshot-expand {
      background: #007bff;
      color: white;
      border: none;
      padding: 12px 24px;
      border-radius: 25px;
      cursor: pointer;
      font-weight: 600;
    }
    
    .transcript-group {
      border: 1px solid #dee2e6;
      border-radius: 12px;
      margin-bottom: 15px;
      overflow: hidden;
      background: white;
      box-shadow: 0 2px 8px rgba(0,0,0,0.05);
    }
    
    .transcript-group-header {
      background: #f8f9fa;
      padding: 15px 20px;
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: center;
      transition: background-color 0.2s ease;
    }
    
    .transcript-group-header:hover {
      background: #e9ecef;
    }
    
    .group-speaker {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    
    .speaker-name {
      font-weight: 600;
      color: #495057;
    }
    
    .chat-badge, .highlight-badge, .todo-badge {
      font-size: 0.75em;
      padding: 2px 8px;
      border-radius: 10px;
      font-weight: 600;
    }
    
    .chat-badge {
      background: #e7e3ff;
      color: #6f42c1;
    }
    
    .highlight-badge {
      background: #fff3cd;
      color: #856404;
    }
    
    .todo-badge {
      background: #d1ecf1;
      color: #0c5460;
    }
    
    .group-meta {
      display: flex;
      align-items: center;
      gap: 15px;
      font-size: 0.9em;
      color: #6c757d;
    }
    
    .transcript-group-content {
      padding: 0 20px 20px 20px;
      display: none;
    }
    
    .transcript-group-content.expanded {
      display: block;
    }
    
    .transcript-message {
      padding: 12px;
      margin-bottom: 8px;
      border-radius: 8px;
      background: #f8f9fa;
    }
    
    .message-highlighted {
      background: linear-gradient(135deg, #fff3cd 0%, #ffeaa7 100%);
      border-left: 3px solid #f39c12;
    }
    
    .message-todo {
      background: linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%);
      border-left: 3px solid #27ae60;
    }
    
    .message-meta {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 8px;
      font-size: 0.8em;
      color: #6c757d;
    }
    
    .document-footer {
      background: #2c3e50;
      color: white;
      padding: 40px;
    }
    
    .footer-content {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 20px;
    }
    
    .footer-details {
      display: grid;
      gap: 10px;
      margin-top: 15px;
    }
    
    .footer-item {
      display: flex;
      gap: 10px;
    }
    
    .footer-label {
      font-weight: 600;
      opacity: 0.8;
    }
    
    .footer-actions {
      display: flex;
      gap: 15px;
    }
    
    .footer-action {
      background: #3498db;
      color: white;
      border: none;
      padding: 12px 20px;
      border-radius: 25px;
      cursor: pointer;
      font-weight: 600;
      transition: all 0.3s ease;
    }
    
    .footer-action:hover {
      background: #2980b9;
      transform: translateY(-2px);
    }
    
    .empty-section {
      text-align: center;
      padding: 40px;
      color: #6c757d;
      font-style: italic;
    }
    
    @media print {
      body {
        background: white;
      }
      
      .document-container {
        box-shadow: none;
        border-radius: 0;
      }
      
      .section {
        break-inside: avoid;
      }
      
      .screenshot-overlay {
        display: none;
      }
    }
    
    @media (max-width: 768px) {
      .document-header {
        padding: 20px;
      }
      
      .document-title {
        font-size: 1.8em;
      }
      
      .section {
        padding: 20px;
      }
      
      .details-grid {
        grid-template-columns: 1fr;
      }
      
      .header-meta {
        flex-direction: column;
        gap: 10px;
      }
      
      .footer-content {
        flex-direction: column;
        text-align: center;
      }
    }`;
  }

  function generateInteractiveScript() {
    return `
    function toggleGroup(groupIndex) {
      const content = document.getElementById('content-' + groupIndex);
      const toggle = document.getElementById('toggle-' + groupIndex);
      
      if (content.classList.contains('expanded')) {
        content.classList.remove('expanded');
        content.style.display = 'none';
        toggle.textContent = '▼';
      } else {
        content.classList.add('expanded');
        content.style.display = 'block';
        toggle.textContent = '▲';
      }
    }
    
    function toggleTranscriptExpansion() {
      const contents = document.querySelectorAll('.transcript-group-content');
      const toggle = document.getElementById('transcript-toggle');
      const allExpanded = Array.from(contents).every(c => c.classList.contains('expanded'));
      
      contents.forEach((content, index) => {
        const toggleBtn = document.getElementById('toggle-' + index);
        if (allExpanded) {
          content.classList.remove('expanded');
          content.style.display = 'none';
          toggleBtn.textContent = '▼';
        } else {
          content.classList.add('expanded');
          content.style.display = 'block';
          toggleBtn.textContent = '▲';
        }
      });
      
      toggle.textContent = allExpanded ? '📖 Expand All Groups' : '📕 Collapse All Groups';
    }
    
    function toggleTodoComplete(todoId) {
      const checkbox = document.getElementById(todoId);
      const textElement = document.getElementById('todo-text-' + todoId.split('-')[1]);
      
      if (checkbox.checked) {
        textElement.style.textDecoration = 'line-through';
        textElement.style.opacity = '0.6';
      } else {
        textElement.style.textDecoration = 'none';
        textElement.style.opacity = '1';
      }
      
      // Save state in localStorage
      const todos = JSON.parse(localStorage.getItem('documentTodos') || '{}');
      todos[todoId] = checkbox.checked;
      localStorage.setItem('documentTodos', JSON.stringify(todos));
    }
    
    function openScreenshotModal(dataUrl, index) {
      const modal = document.createElement('div');
      modal.style.cssText = \`
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.9);
        z-index: 10000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        box-sizing: border-box;
      \`;
      
      modal.innerHTML = \`
        <div style="position: relative; max-width: 90%; max-height: 90%;">
          <img src="\${dataUrl}" style="max-width: 100%; max-height: 100%; border-radius: 8px;">
          <button onclick="this.parentElement.parentElement.remove()" 
                  style="position: absolute; top: -15px; right: -15px; 
                         background: white; border: none; border-radius: 50%; 
                         width: 30px; height: 30px; cursor: pointer; 
                         font-size: 18px; font-weight: bold;">×</button>
        </div>
      \`;
      
      modal.onclick = (e) => {
        if (e.target === modal) {
          try { modal.remove(); } catch (err) { /* ignore */ }
        }
      };

      document.body.appendChild(modal);
    }
    
    function searchTranscript() {
      const searchTerm = prompt('Search in transcript:');
      if (!searchTerm) return;
      
      const messages = document.querySelectorAll('.transcript-message');
      let found = 0;
      
      messages.forEach(msg => {
        const content = msg.querySelector('.message-content');
        if (content.textContent.toLowerCase().includes(searchTerm.toLowerCase())) {
          msg.style.backgroundColor = '#ffeb3b';
          msg.scrollIntoView({ behavior: 'smooth', block: 'center' });
          found++;
        } else {
          msg.style.backgroundColor = '';
        }
      });
      
      alert(\`Found \${found} matches for "\${searchTerm}"\`);
    }
    
    function exportToPDF() {
      alert('PDF export functionality would be implemented here');
    }
    
    // Load saved todo states on page load
    document.addEventListener('DOMContentLoaded', function() {
      const savedTodos = JSON.parse(localStorage.getItem('documentTodos') || '{}');
      Object.entries(savedTodos).forEach(([todoId, isChecked]) => {
        const checkbox = document.getElementById(todoId);
        if (checkbox && isChecked) {
          checkbox.checked = true;
          toggleTodoComplete(todoId);
        }
      });
      
      // Auto-expand first few transcript groups
      const firstGroups = document.querySelectorAll('.transcript-group-content');
      firstGroups.forEach((content, index) => {
        if (index < 3) {
          content.classList.add('expanded');
          content.style.display = 'block';
          const toggle = document.getElementById('toggle-' + index);
          if (toggle) toggle.textContent = '▲';
        }
      });
    });`;
  }

  function generatePMCMTextContent() {
    const meetingData = extractMeetingData();
    const formattedDate = formatItalianDateTime(meetingData.date);
    const participants = meetingData.participants.map(p => p.name).join(', ');
    const stats = meetingData.stats || {};

    let content = `${meetingData.title}\n`;
    content += `${'='.repeat(meetingData.title.length)}\n\n`;
    
    // Meeting Metadata
    content += `MEETING METADATA\n`;
    content += `${'-'.repeat(20)}\n`;
    content += `Title: ${meetingData.title}\n`;
    content += `Customer: ${meetingData.customer}\n`;
    content += `Project: ${meetingData.project}\n`;
    content += `Meeting ID: ${meetingData.meetingId}\n`;
    content += `Meeting URL: ${meetingData.meetingUrl}\n`;
    content += `Date: ${formattedDate}\n`;
    content += `Duration: ${meetingData.duration.text}\n`;
    content += `Platform: ${meetingData.platform}\n`;
    content += `Participants (${meetingData.participants.length}): ${participants}\n`;
    content += `Stats: messages=${stats.totalMessages || 0}, highlights=${stats.highlights || 0}, todos=${stats.todos || 0}, notes=${stats.personalNotes || 0}, screenshots=${stats.screenshots || 0}, chat=${stats.chatMessages || 0}\n\n`;
    
    // Summary (placeholder)
    content += `EXECUTIVE SUMMARY (AI)\n`;
    content += `${'-'.repeat(20)}\n`;
    content += `Run AI export to generate this section.\n\n`;
    
    // Highlights
    const highlights = meetingData.captions.filter(c => c.isHighlight);
    if (highlights.length > 0) {
      content += `HIGHLIGHTS (${highlights.length})\n`;
      content += `${'-'.repeat(20)}\n`;
      highlights.forEach((highlight, index) => {
        const time = formatTime(highlight.timestamp);
        content += `${index + 1}. [${time}] ${highlight.speaker}: ${highlight.text}\n`;
      });
      content += '\n';
    }
    
    // Action Items
    const todos = meetingData.captions.filter(c => c.isTodo);
    if (todos.length > 0) {
      content += `ACTION ITEMS (${todos.length})\n`;
      content += `${'-'.repeat(20)}\n`;
      todos.forEach((todo, index) => {
        const time = formatTime(todo.timestamp);
        const assignee = extractAssigneeFromText(todo.text);
        content += `${index + 1}. [ ] [${time}] ${todo.speaker}: ${todo.text}`;
        if (assignee) content += ` (Assigned: ${assignee})`;
        content += '\n';
      });
      content += '\n';
    }
    
    // Extended Analysis (placeholder)
    content += `EXTENDED ANALYSIS\n`;
    content += `${'-'.repeat(20)}\n`;
    content += `Detailed AI analysis will appear here after ChatGPT processing.\n`;
    content += `This section will include references to screenshots and notes.\n\n`;
    
    // Personal Notes
    if (meetingData.notes.length > 0) {
      content += `PERSONAL NOTES (${meetingData.notes.length})\n`;
      content += `${'-'.repeat(20)}\n`;
      meetingData.notes.forEach((note, index) => {
        const time = formatTime(note.timestamp);
        content += `${index + 1}. [${time}] ${note.text}\n`;
        if (note.referencedCaption) {
          content += `   Reference: ${note.referencedCaption.speaker} - ${note.referencedCaption.text.substring(0, 50)}...\n`;
        }
      });
      content += '\n';
    }
    
    // Screenshots
    if (meetingData.screenshots.length > 0) {
      content += `SCREENSHOTS (${meetingData.screenshots.length})\n`;
      content += `${'-'.repeat(20)}\n`;
      meetingData.screenshots.forEach((screenshot, index) => {
        const time = formatTime(screenshot.timestamp);
        content += `${index + 1}. Screenshot captured at ${time}\n`;
        if (screenshot.context) {
          content += `   Context: ${screenshot.context}\n`;
        }
      });
      content += '\n';
    }
    
    // Full Transcript
    content += `FULL TRANSCRIPT (${meetingData.captions.length} messages)\n`;
    content += `${'-'.repeat(30)}\n`;
    
    const groups = groupCaptionsBySpeakerForExport(meetingData.captions);
    groups.forEach(group => {
      const timeRange = formatTimeRange(group.timestamps);
      content += `\n[${group.speaker}] ${timeRange}\n`;
      group.captions.forEach((caption, index) => {
        const time = formatTime(caption.timestamp);
        let prefix = '';
        if (caption.isHighlight) prefix += '[HL] ';
        if (caption.isTodo) prefix += '[TODO] ';
        if (caption.isChat) prefix += '[CHAT] ';
        
        content += `  ${time} ${prefix}${caption.text}\n`;
      });
    });
    
    content += `\n\nGenerated by Teams Caption Extractor v5.0.1 - ${formattedDate}`;
    
    return content;
  }

  function extractAssigneeFromText(text) {
    const match = text.match(/@([a-zA-Z0-9]+)/);
    return match ? match[1] : null;
  }

  // SAVE LOCALLY ENHANCED
  async function saveTranscriptLocallyPMCM() {
    console.log("💾 Starting PM/CM oriented local save");

    TeamsCaption.DOMUtils.showNotification('Saving PM/CM structured document...', 'info');

    // Load full captions from storage
    const fullCaptions = await loadFullCaptionsFromStorage();
    TeamsCaption.state._fullCaptionsForExport = fullCaptions;

    if (!fullCaptions || fullCaptions.length === 0) {
      TeamsCaption.DOMUtils.showNotification('Nessuna trascrizione da salvare', 'error');
      delete TeamsCaption.state._fullCaptionsForExport;
      return;
    }

    const fileFormat = TeamsCaption.state.fileFormat || 'html';
    const stats = getExportStatistics();

    console.log("💾 Save data (PM/CM):", stats);

    const transcriptData = {
      title: TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle(),
      meetingId: TeamsCaption.getMeetingId?.() || '',
      date: new Date().toISOString(),
      captions: fullCaptions,
      screenshots: TeamsCaption.state.screenshots || [],
      personalNotes: TeamsCaption.state.personalNotes || [],
      fileFormat: fileFormat,
      textContent: fileFormat === 'txt' ? generatePMCMTextContent() : null,
      customer: TeamsCaption.state.customerInfo || '',
      project: TeamsCaption.state.projectInfo || '',
      isProcessed: true,
      isPMCMStructured: true,
      htmlContent: fileFormat === 'html' ? generatePMCMHtmlContent() : null
    };
    
    chrome.runtime.sendMessage(
      { 
        action: 'saveTranscriptLocally',
        data: transcriptData
      },
      (response) => {
        // Cleanup temporary full captions
        delete TeamsCaption.state._fullCaptionsForExport;

        if (response && response.success) {
          TeamsCaption.DOMUtils.showNotification(
            `📄 PM/CM document saved: ${response.filename} (${stats.totalSections} sections)`,
            'success'
          );
        } else {
          const errorMsg = response ? response.error : 'Unknown error';
          TeamsCaption.DOMUtils.showNotification(`Error saving: ${errorMsg}`, 'error');
          console.error('❌ Error in PM/CM local saving:', errorMsg);
        }
      }
    );
  }

  // ESPONI INFERPARTICIPANTROLE GLOBALMENTE PER EXPORT-AI
  window.inferParticipantRole = inferParticipantRole;

  // API PUBBLICA
  const ExportModulePMCM = {
    exportTranscript: exportTranscriptPMCM,
    exportTranscriptTxtWithZip,
    saveTranscriptLocally: saveTranscriptLocallyPMCM,
    generateHtmlContent: generatePMCMHtmlContent,
    generateTextContent: generatePMCMTextContent,
    extractMeetingData,
    getExportStatistics,
    // CRITICAL: Expose loadFullCaptionsFromStorage for core.js API payload building
    loadFullCaptionsFromStorage,
    // AGGIUNGI per compatibilità export-ai
    inferParticipantRole,
    calculateDetailedMeetingDuration,
    formatItalianDateTime
  };
  
  // Esponi il modulo globalmente
  TeamsCaption.ExportModulePMCM = ExportModulePMCM;
  TeamsCaption.ExportModule = ExportModulePMCM; // Sostituisce il vecchio
  
  // Event listeners
  TeamsCaption.EventBus.subscribe('EXPORT_TRANSCRIPT', () => {
    exportTranscriptPMCM();
  });
  
  TeamsCaption.EventBus.subscribe('SAVE_TRANSCRIPT', () => {
    saveTranscriptLocallyPMCM();
  });
  
  // Debug API
  window.ExportDebug = {
    export: () => exportTranscriptPMCM(),
    save: () => saveTranscriptLocallyPMCM(),
    data: () => extractMeetingData(),
    stats: () => getExportStatistics(),
    html: () => generatePMCMHtmlContent(),
    text: () => generatePMCMTextContent()
  };
  
  // Inizializzazione
  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log("✅ Export Module PM/CM ORIENTED Initialized (v5.0.1) - EXPORT CLASSICO FIXED");
  });
  
})();

