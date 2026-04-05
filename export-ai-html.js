console.log("Teams Caption Extractor - Export AI HTML Module v3.1.0 Loading...");
(function() {
  if (!window.TeamsCaption?.ExportAIModule) {
    console.error("❌ Export AI HTML: Missing ExportAIModule namespace");
    return;
  }
  if (!window.TeamsCaption?.FormattingUtils?.formatItalianDateTime) {
    console.error("❌ Export AI HTML: Missing FormattingUtils dependency");
    return;
  }

  function generateDocument(meetingData, aiAnalysis) {
    const formattedDate = TeamsCaption.FormattingUtils.formatItalianDateTime(meetingData.date);
    const isItalian = meetingData.language === 'it';
    return generateProfessionalLayoutHTML(meetingData, aiAnalysis, formattedDate, isItalian);
  }

  function generateProfessionalLayoutHTML(meetingData, aiAnalysis, formattedDate, isItalian) {
    return `<!DOCTYPE html>
<html lang="${isItalian ? 'it' : 'en'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${meetingData.title} - Meeting Report</title>
  <style>${generateImprovedStyles()}</style>
</head>
<body>
  <div class="container">
    ${generateModernToolbar(isItalian)}
    ${generateCompactHeader(meetingData, formattedDate, isItalian)}
    
    <div class="main-layout">
      <!-- TABLE OF CONTENTS - IMPROVED -->
      ${generateImprovedTableOfContents(meetingData, aiAnalysis, isItalian)}
      
      <!-- CONTENT -->
      <div class="content-container">
        ${generateCompactMeetingInfo(meetingData, isItalian)}
        ${generateExecutiveSummary(aiAnalysis, isItalian)}
        ${generateStructuredAnalysis(aiAnalysis, isItalian)}
        ${generateEmailSummarySection(meetingData, isItalian)}
        ${generateSidebarContent(aiAnalysis, meetingData, isItalian)}
        ${generateScreenshotsSection(meetingData, isItalian)}
        ${generateTranscriptSection(meetingData, isItalian)}
      </div>
    </div>
    
    ${generateFloatingActions(isItalian)}
  </div>
  ${generateEnhancedJavaScript(isItalian)}
</body>
</html>`;
  }

  function generateImprovedTableOfContents(meetingData, aiAnalysis, isItalian) {
    const sections = [];
    
    sections.push({ id: 'meeting-info', title: 'Meeting Information', icon: '📋' });
    sections.push({ id: 'executive-summary', title: 'Executive Summary', icon: '📝' });
    sections.push({ id: 'extended-analysis', title: 'Extended Analysis', icon: '🔍' });
    sections.push({ id: 'email-summary', title: 'Email Summary', icon: '📧' });
    sections.push({ id: 'highlights', title: 'Key Highlights', icon: '⭐' });
    sections.push({ id: 'action-items', title: 'Action Items', icon: '✅' });
    
    if (meetingData.screenshots && meetingData.screenshots.length > 0) {
      sections.push({ id: 'screenshots', title: `Screenshots (${meetingData.screenshots.length})`, icon: '📷' });
    }
    
    sections.push({ id: 'transcript', title: 'Full Transcript', icon: '💬' });

    return `<nav class="table-contents-improved">
      <div class="toc-header">
        <h3 class="toc-title">📚 Table of Contents</h3>
      </div>
      <div class="toc-items-container">
        ${sections.map(section => 
          `<a href="#${section.id}" class="toc-item-improved">
            <span class="toc-icon">${section.icon}</span>
            <span class="toc-text">${section.title}</span>
          </a>`
        ).join('')}
      </div>
    </nav>`;
  }

  function generateModernToolbar(isItalian) {
    return `<div class="toolbar">
      <div class="toolbar-group">
        <button class="toolbar-btn primary" onclick="toggleEditMode()">
          <span class="btn-icon">✏️</span>
          <span class="btn-text">Edit</span>
        </button>
        <button class="toolbar-btn success" onclick="saveDocument()">
          <span class="btn-icon">💾</span>
          <span class="btn-text">Save</span>
        </button>
      </div>
      <div class="toolbar-group">
        <button class="toolbar-btn secondary" onclick="exportToPDF()">
          <span class="btn-icon">📄</span>
          <span class="btn-text">PDF</span>
        </button>
        <button class="toolbar-btn secondary" onclick="copyToClipboard()">
          <span class="btn-icon">📋</span>
          <span class="btn-text">Copy</span>
        </button>
        <button class="toolbar-btn danger" onclick="resetDocument()">
          <span class="btn-icon">🔄</span>
          <span class="btn-text">Reset</span>
        </button>
      </div>
      <div class="edit-indicator" id="editIndicator" style="display:none;">
        📝 EDIT MODE
      </div>
    </div>`;
  }

  function generateCompactHeader(meetingData, formattedDate, isItalian) {
    return `<header class="header">
      <div class="header-content">
        <h1 class="meeting-title editable" contenteditable="false">${meetingData.title}</h1>
        <div class="meeting-meta">
          <span class="meta-item">📅 ${formattedDate}</span>
          <span class="meta-item">⏱️ ${meetingData.duration?.text || 'N/A'}</span>
          <span class="meta-item">👥 ${meetingData.participants?.length || 0} participants</span>
          <span class="meta-item">💬 ${meetingData.stats?.totalMessages || 0} messages</span>
        </div>
      </div>
    </header>`;
  }

  function generateCompactMeetingInfo(meetingData, isItalian) {
    return `<section class="content-section" id="meeting-info">
      <h2 class="section-title">
        <span class="title-icon">📋</span>
        Meeting Information
      </h2>
      <div class="info-grid">
        <div class="info-card customer">
          <div class="card-header">
            <span class="card-icon">🏢</span>
            <span class="card-title">Customer</span>
          </div>
          <div class="card-value editable" contenteditable="false">${meetingData.customer || 'Not specified'}</div>
        </div>
        <div class="info-card project">
          <div class="card-header">
            <span class="card-icon">📋</span>
            <span class="card-title">Project</span>
          </div>
          <div class="card-value editable" contenteditable="false">${meetingData.project || 'Not specified'}</div>
        </div>
        <div class="info-card participants">
          <div class="card-header">
            <span class="card-icon">👥</span>
            <span class="card-title">Participants</span>
          </div>
          <div class="participants-list">
            ${(meetingData.participants || []).slice(0, 8).map(p => 
              `<span class="participant-chip">${p.name} (${p.messageCount})</span>`
            ).join('')}
            ${meetingData.participants?.length > 8 ? `<span class="participant-chip more">+${meetingData.participants.length - 8} more</span>` : ''}
          </div>
        </div>
      </div>
    </section>`;
  }

  function generateExecutiveSummary(aiAnalysis, isItalian) {
    return `<section class="content-section executive" id="executive-summary">
      <h2 class="section-title">
        <span class="title-icon">📝</span>
        Executive Summary
      </h2>
      <div class="summary-content">
        <div class="ai-badge">AI Generated</div>
        <div class="summary-text editable" contenteditable="false">
          ${formatCleanContent(aiAnalysis.summary || 'Summary not available')}
        </div>
      </div>
    </section>`;
  }

  function generateStructuredAnalysis(aiAnalysis, isItalian) {
    const content = formatCleanContent(aiAnalysis.extendedSummary || 'Extended analysis not available');
    const additionalNotes = aiAnalysis.notes ? formatCleanContent(aiAnalysis.notes) : '';

    return `<section class="content-section analysis" id="extended-analysis">
      <h2 class="section-title">
        <span class="title-icon">🔍</span>
        Extended Analysis
      </h2>
      <div class="analysis-content">
        <div class="ai-badge">AI Generated</div>
        <div class="analysis-text editable" contenteditable="false">${content}</div>
        ${additionalNotes ? `
          <div class="analysis-additional">
            <h4>Additional Insights</h4>
            <div class="additional-content editable" contenteditable="false">${additionalNotes}</div>
          </div>
        ` : ''}
      </div>
    </section>`;
  }

  function generateEmailSummarySection(meetingData, isItalian) {
    let emailContent = extractEmailContent(meetingData);
    
    if (!emailContent || emailContent.trim() === '') {
      emailContent = `<div class="email-placeholder">
        <p class="editable" contenteditable="false">No email content extracted from the meeting. You can add email summary manually by editing this section.</p>
        <button class="add-email-btn" onclick="addEmailContent()">+ Add Email Content</button>
      </div>`;
    }

    return `<section class="content-section email-section" id="email-summary">
      <h2 class="section-title">
        <span class="title-icon">📧</span>
        Email Summary
      </h2>
      <div class="email-container">
        ${emailContent}
      </div>
    </section>`;
  }

  function generateSidebarContent(aiAnalysis, meetingData, isItalian) {
    return `<div class="sidebar-container">
      ${generateHighlightsBox(aiAnalysis, meetingData, isItalian)}
      ${generateActionItemsBox(aiAnalysis, meetingData, isItalian)}
      ${generateNotesBox(meetingData, isItalian)}
    </div>`;
  }

  function generateHighlightsBox(aiAnalysis, meetingData, isItalian) {
    const hasAiHighlights = aiAnalysis.highlights && aiAnalysis.highlights.trim();
    const hasManualHighlights = meetingData.highlights && meetingData.highlights.length > 0;
    
    if (!hasAiHighlights && !hasManualHighlights) {
      return `<div class="highlights-box empty-box" id="highlights">
        <h3 class="box-title">
          <span class="title-icon">⭐</span>
          Key Highlights
        </h3>
        <div class="empty-message">No highlights identified</div>
      </div>`;
    }

    let highlightContent = '';
    
    if (hasAiHighlights) {
      const highlights = parseHighlights(aiAnalysis.highlights);
      highlightContent += `<div class="highlights-ai">
        <div class="subsection-header">
          <span class="ai-badge">AI Identified</span>
        </div>
        <div class="highlights-list">
          ${highlights.map((highlight, i) => 
            `<div class="highlight-item">
              <div class="highlight-number">${i + 1}</div>
              <div class="highlight-content">
                <div class="highlight-title editable" contenteditable="false">${highlight.title}</div>
                <div class="highlight-text editable" contenteditable="false">${highlight.content}</div>
              </div>
            </div>`
          ).join('')}
        </div>
      </div>`;
    }

    if (hasManualHighlights) {
      highlightContent += `<div class="highlights-manual">
        <div class="subsection-header">
          <span class="manual-badge">Manually Tagged</span>
        </div>
        <div class="highlights-list">
          ${meetingData.highlights.map((h, i) => 
            `<div class="highlight-item manual">
              <div class="highlight-number">${i + 1}</div>
              <div class="highlight-content">
                <div class="highlight-speaker">${h.speaker}</div>
                <div class="highlight-text editable" contenteditable="false">${h.text}</div>
              </div>
            </div>`
          ).join('')}
        </div>
      </div>`;
    }

    return `<div class="highlights-box" id="highlights">
      <h3 class="box-title">
        <span class="title-icon">⭐</span>
        Key Highlights
      </h3>
      ${highlightContent}
    </div>`;
  }

  function generateActionItemsBox(aiAnalysis, meetingData, isItalian) {
    const hasAiTodos = aiAnalysis.todos && aiAnalysis.todos.trim();
    const hasManualTodos = meetingData.todos && meetingData.todos.length > 0;
    
    let todoContent = '';

    if (hasAiTodos) {
      const todos = parseTodos(aiAnalysis.todos);
      todoContent += `<div class="todos-ai">
        <div class="subsection-header">
          <span class="ai-badge">AI Identified</span>
        </div>
        <div class="todos-list">
          ${todos.map((todo, i) => 
            `<div class="todo-item">
              <div class="todo-checkbox-wrapper">
                <input type="checkbox" class="todo-checkbox" id="ai-todo-${i}">
              </div>
              <div class="todo-content">
                <div class="todo-text editable" contenteditable="false">${todo.task}</div>
                ${todo.assignee ? `<div class="todo-assignee">@${todo.assignee}</div>` : ''}
                ${todo.priority ? `<div class="todo-priority priority-${todo.priority}">${todo.priority}</div>` : ''}
              </div>
            </div>`
          ).join('')}
        </div>
      </div>`;
    }

    if (hasManualTodos) {
      todoContent += `<div class="todos-manual">
        <div class="subsection-header">
          <span class="manual-badge">Manually Tagged</span>
        </div>
        <div class="todos-list">
          ${meetingData.todos.map((todo, i) => 
            `<div class="todo-item manual">
              <div class="todo-checkbox-wrapper">
                <input type="checkbox" class="todo-checkbox" id="manual-todo-${i}">
              </div>
              <div class="todo-content">
                <div class="todo-speaker">${todo.speaker}:</div>
                <div class="todo-text editable" contenteditable="false">${todo.text}</div>
              </div>
            </div>`
          ).join('')}
        </div>
      </div>`;
    }

    // Bottone per aggiungere nuovi todos sempre presente
    todoContent += `<div class="add-todo-section">
      <button class="add-todo-btn" onclick="addNewActionItem()">
        <span class="btn-icon">+</span>
        <span class="btn-text">Add Action Item</span>
      </button>
    </div>`;

    if (!hasAiTodos && !hasManualTodos) {
      return `<div class="action-items-box empty-box" id="action-items">
        <h3 class="box-title">
          <span class="title-icon">✅</span>
          Action Items
        </h3>
        <div class="empty-message">No action items identified</div>
        ${todoContent}
      </div>`;
    }

    return `<div class="action-items-box" id="action-items">
      <h3 class="box-title">
        <span class="title-icon">✅</span>
        Action Items
      </h3>
      ${todoContent}
    </div>`;
  }

  function generateNotesBox(meetingData, isItalian) {
    if (!meetingData.notes || meetingData.notes.length === 0) {
      return '';
    }

    const notesContent = `<div class="notes-list">
      ${meetingData.notes.map((note, i) => 
        `<div class="note-item">
          <div class="note-number">${i + 1}</div>
          <div class="note-content">
            <div class="note-text editable" contenteditable="false">${note.text}</div>
            <div class="note-time">${new Date(note.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</div>
            ${note.referencedCaption ? `<div class="note-reference">Ref: "${note.referencedCaption.text.substring(0, 50)}..."</div>` : ''}
          </div>
        </div>`
      ).join('')}
    </div>`;

    return `<div class="notes-box" id="notes">
      <h3 class="box-title">
        <span class="title-icon">📝</span>
        Personal Notes
      </h3>
      ${notesContent}
    </div>`;
  }

  function extractEmailContent(meetingData) {
    let emailContent = '';
    
    const emailNotes = meetingData.notes?.filter(n => 
      n.text.toLowerCase().includes('email') || 
      n.text.toLowerCase().includes('mail') ||
      n.text.toLowerCase().includes('@') ||
      n.text.toLowerCase().includes('send') ||
      n.text.toLowerCase().includes('follow up')
    );
    
    if (emailNotes && emailNotes.length > 0) {
      emailContent += `<div class="email-from-notes">
        <h4>📧 Email Related Notes</h4>
        ${emailNotes.map(note => 
          `<div class="email-note-item">
            <div class="email-note-time">${new Date(note.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</div>
            <div class="email-note-content editable" contenteditable="false">${note.text}</div>
          </div>`
        ).join('')}
      </div>`;
    }
    
    const emailCaptions = meetingData.captions?.filter(c => 
      c.text.toLowerCase().includes('email') ||
      c.text.toLowerCase().includes('mail') ||
      c.text.toLowerCase().includes('send') ||
      c.text.toLowerCase().includes('follow up')
    );
    
    if (emailCaptions && emailCaptions.length > 0) {
      emailContent += `<div class="email-from-transcript">
        <h4>📧 Email Mentions in Transcript</h4>
        ${emailCaptions.slice(0, 5).map(caption => 
          `<div class="email-transcript-item">
            <div class="email-transcript-speaker">${caption.speaker}:</div>
            <div class="email-transcript-content editable" contenteditable="false">${caption.text}</div>
          </div>`
        ).join('')}
      </div>`;
    }
    
    return emailContent;
  }

  function generateScreenshotsSection(meetingData, isItalian) {
    if (!meetingData.screenshots || meetingData.screenshots.length === 0) {
      return '';
    }

    const content = `<div class="screenshots-grid">
      ${meetingData.screenshots.map((screenshot, i) => 
        `<div class="screenshot-card" id="screenshot-${i}">
          <div class="screenshot-header">
            <span class="screenshot-title">Screenshot ${i + 1}</span>
            <span class="screenshot-time">${new Date(screenshot.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          <img src="${screenshot.dataUrl}" alt="Screenshot ${i + 1}" class="screenshot-img" onclick="openFullscreen(this)">
          ${screenshot.context ? `<div class="screenshot-context">${screenshot.context}</div>` : ''}
        </div>`
      ).join('')}
    </div>`;

    return `<section class="content-section screenshots" id="screenshots">
      <h2 class="section-title">
        <span class="title-icon">📷</span>
        Screenshots
        <span class="item-count">${meetingData.screenshots.length}</span>
      </h2>
      ${content}
    </section>`;
  }

  function generateTranscriptSection(meetingData, isItalian) {
    if (!meetingData.captions || meetingData.captions.length === 0) {
      return `<section class="content-section transcript" id="transcript">
        <h2 class="section-title">
          <span class="title-icon">💬</span>
          Full Transcript
        </h2>
        <div class="empty-state">No transcript available</div>
      </section>`;
    }

    const content = `<div class="transcript-container">
      ${meetingData.captions.map(caption => {
        const time = new Date(caption.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
        let lineClass = 'transcript-line';
        if (caption.isHighlight) lineClass += ' highlight';
        if (caption.isTodo) lineClass += ' todo';
        if (caption.isChat) lineClass += ' chat';
        
        return `<div class="${lineClass}">
          <span class="transcript-time">[${time}]</span>
          <span class="transcript-speaker">${caption.speaker}:</span>
          <span class="transcript-text editable" contenteditable="false">${caption.text}</span>
        </div>`;
      }).join('')}
    </div>`;

    return `<section class="content-section transcript" id="transcript">
      <h2 class="section-title">
        <span class="title-icon">💬</span>
        Full Transcript
      </h2>
      ${content}
    </section>`;
  }

  function generateFloatingActions(isItalian) {
    return `<div class="floating-actions">
      <button class="fab primary" onclick="scrollToTop()" title="Scroll to top">↑</button>
    </div>`;
  }

  // UTILITY FUNCTIONS
  function parseHighlights(highlightsText) {
    return highlightsText.split('\n')
      .filter(line => line.trim())
      .map(line => {
        const cleaned = line.replace(/^[•\-\*\s]+/, '').trim();
        const parts = cleaned.split(':');
        return {
          title: parts[0]?.trim() || 'Key Point',
          content: parts.slice(1).join(':').trim() || cleaned
        };
      });
  }

  function parseTodos(todosText) {
    return todosText.split('\n')
      .filter(line => line.trim())
      .map(line => {
        const cleaned = line.replace(/^[•\-\*\s]+/, '').trim();
        const assigneeMatch = cleaned.match(/@(\w+)/);
        const priorityMatch = cleaned.match(/\[(\w+)\]/i);
        
        return {
          task: cleaned.replace(/@\w+/g, '').replace(/\[\w+\]/gi, '').trim(),
          assignee: assigneeMatch ? assigneeMatch[1] : null,
          priority: priorityMatch ? priorityMatch[1].toLowerCase() : null
        };
      });
  }

  function formatCleanContent(content) {
    if (!content) return 'Content not available';
    
    return content
      .split('\n')
      .filter(line => line.trim())
      .map(line => {
        line = line.trim();
        
        // FIXED: Gestione migliorata degli asterischi
        line = line.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');  // ** → <strong>
        line = line.replace(/\*([^*]+)\*/g, '<em>$1</em>');              // * → <em>
        line = line.replace(/\*\*/g, '');                                // Rimuovi ** residui
        line = line.replace(/(?<!\w)\*(?!\w)/g, '');                     // Rimuovi * isolati
        
        // Headers
        if (line.match(/^#+\s/)) {
          const level = (line.match(/^#+/) || [''])[0].length;
          const text = line.replace(/^#+\s/, '');
          return `<h${Math.min(level + 2, 6)}>${text}</h${Math.min(level + 2, 6)}>`;
        }
        
        // Lists
        if (line.startsWith('-') || line.startsWith('•')) {
          return `<li>${line.substring(1).trim()}</li>`;
        }
        
        return `<p>${line}</p>`;
      })
      .join('')
      .replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
  }

  async function saveDocument(htmlContent, meetingData, aiAnalysis, options = {}) {
    const suffix = options.suffix || 'ai';
    try {
      const data = {
        title: meetingData.title,
        customer: meetingData.customer,
        project: meetingData.project,
        htmlContent: htmlContent,
        isProcessed: true,
        hasAIAnalysis: true,
        aiAnalysisType: meetingData.analysisType || 'general',
        generatedAt: new Date().toISOString(),
        suffix: suffix
      };

      return new Promise((resolve, reject) => {
        if (!chrome?.runtime?.id) {
          console.warn('⚠️ Extension context invalidated, using fallback download');
          downloadDirectly(htmlContent, meetingData.title, suffix);
          resolve('document-downloaded-directly.html');
          return;
        }

        try {
          chrome.runtime.sendMessage({ action: 'saveProjectKnowledge', data: data }, (response) => {
            if (chrome.runtime.lastError) {
              console.warn('⚠️ Chrome runtime error:', chrome.runtime.lastError.message);
              if (chrome.runtime.lastError.message.includes('context invalidated') || 
                  chrome.runtime.lastError.message.includes('receiving end does not exist')) {
                console.log('🔄 Fallback to direct download');
                downloadDirectly(htmlContent, meetingData.title, suffix);
                resolve('document-downloaded-directly.html');
                return;
              }
              reject(new Error(chrome.runtime.lastError.message));
              return;
            }

            if (response && response.success) {
              console.log(`✅ AI-processed document saved: ${response.filename}`);
              resolve(response.filename);
            } else {
              console.warn('⚠️ No response from background, using fallback');
              downloadDirectly(htmlContent, meetingData.title, suffix);
              resolve('document-downloaded-directly.html');
            }
          });
        } catch (error) {
          console.warn('⚠️ Error sending message to background:', error);
          downloadDirectly(htmlContent, meetingData.title, suffix);
          resolve('document-downloaded-directly.html');
        }
      });
    } catch (error) {
      throw new Error(`Export error: ${error.message}`);
    }
  }

  function downloadDirectly(htmlContent, title, suffix = 'ai') {
    try {
      const blob = new Blob([htmlContent], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_${suffix}_report_${new Date().getTime()}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      console.log('✅ Document downloaded directly via fallback');
    } catch (error) {
      console.error('❌ Fallback download failed:', error);
      navigator.clipboard.writeText(htmlContent).then(() => {
        alert('⚠️ Download fallito. HTML copiato negli appunti - incollalo in un file .html');
      }).catch(() => {
        alert('❌ Impossibile salvare il documento. Ricarica l\'estensione e riprova.');
      });
    }
  }

  function generateImprovedStyles() {
    return `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    
    body { 
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif; 
      line-height: 1.5; 
      color: #1a202c; 
      background: #f7fafc; 
      font-size: 14px;
    }
    
    .container { 
      max-width: 1400px; 
      margin: 0 auto; 
      background: white; 
      min-height: 100vh; 
      box-shadow: 0 4px 6px rgba(0,0,0,0.05);
    }
    
    /* TOOLBAR */
    .toolbar { 
      position: sticky; 
      top: 0; 
      background: #2d3748; 
      color: white; 
      padding: 12px 24px; 
      display: flex; 
      align-items: center; 
      justify-content: space-between; 
      z-index: 100; 
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    
    .toolbar-group { display: flex; gap: 8px; }
    .toolbar-btn { display: flex; align-items: center; gap: 6px; padding: 8px 16px; border: none; border-radius: 6px; cursor: pointer; font-size: 13px; font-weight: 500; transition: all 0.2s; }
    .toolbar-btn.primary { background: #3182ce; color: white; }
    .toolbar-btn.primary:hover { background: #2c5282; transform: translateY(-1px); }
    .toolbar-btn.success { background: #38a169; color: white; }
    .toolbar-btn.success:hover { background: #2f855a; }
    .toolbar-btn.secondary { background: #4a5568; color: white; }
    .toolbar-btn.secondary:hover { background: #2d3748; }
    .toolbar-btn.danger { background: #e53e3e; color: white; }
    .toolbar-btn.danger:hover { background: #c53030; }
    .edit-indicator { background: #ed8936; padding: 4px 12px; border-radius: 16px; font-size: 11px; font-weight: 600; text-transform: uppercase; }
    
    /* HEADER */
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 32px 24px; }
    .header-content { max-width: 1200px; margin: 0 auto; }
    .meeting-title { font-size: 28px; font-weight: 700; margin-bottom: 16px; line-height: 1.2; }
    .meeting-meta { display: flex; flex-wrap: wrap; gap: 24px; font-size: 14px; opacity: 0.9; }
    .meta-item { display: flex; align-items: center; gap: 6px; }
    
    /* MAIN LAYOUT */
    .main-layout { max-width: 1200px; margin: 0 auto; }
    
    /* TABLE OF CONTENTS - IMPROVED */
    .table-contents-improved { 
      background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%); 
      border-bottom: 2px solid #cbd5e0; 
      padding: 20px 24px;
    }
    
    .toc-header {
      max-width: 1200px;
      margin: 0 auto;
      text-align: center;
      margin-bottom: 20px;
    }
    
    .toc-title { 
      font-size: 18px; 
      font-weight: 700; 
      color: #2d3748; 
      border-bottom: 2px solid #4a5568;
      padding-bottom: 10px;
      display: inline-block;
    }
    
    .toc-items-container { 
      max-width: 1200px;
      margin: 0 auto;
      display: grid; 
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); 
      gap: 12px; 
    }
    
    .toc-item-improved { 
      display: flex; 
      align-items: center; 
      gap: 10px; 
      padding: 12px 16px; 
      text-decoration: none; 
      color: #4a5568; 
      background: white;
      border: 1px solid #e2e8f0;
      border-radius: 8px; 
      transition: all 0.2s; 
      font-size: 14px;
      font-weight: 500;
    }
    
    .toc-item-improved:hover { 
      background: #edf2f7; 
      color: #2d3748; 
      transform: translateY(-2px);
      box-shadow: 0 4px 6px rgba(0,0,0,0.1);
    }
    
    .toc-icon { 
      font-size: 16px; 
    }
    
    /* CONTENT CONTAINER */
    .content-container { 
      padding: 32px 24px; 
      max-width: 1200px; 
      margin: 0 auto;
    }
    
    /* CONTENT SECTIONS */
    .content-section { 
      margin-bottom: 40px; 
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 32px;
    }
    
    .content-section:last-child { 
      border-bottom: none; 
    }
    
    .section-title { 
      display: flex; 
      align-items: center; 
      gap: 12px; 
      font-size: 24px; 
      font-weight: 700; 
      color: #2d3748; 
      margin-bottom: 24px;
    }
    
    .title-icon { 
      font-size: 20px;
    }
    
    .item-count { 
      background: #edf2f7; 
      color: #4a5568; 
      padding: 2px 8px; 
      border-radius: 12px; 
      font-size: 12px; 
      font-weight: 600;
    }
    
    /* INFO SECTION */
    .info-grid { 
      display: grid; 
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); 
      gap: 16px;
    }
    
    .info-card { 
      background: #f8fafc; 
      border: 1px solid #e2e8f0; 
      border-radius: 8px; 
      padding: 16px;
    }
    
    .card-header { 
      display: flex; 
      align-items: center; 
      gap: 8px; 
      margin-bottom: 8px;
    }
    
    .card-icon { 
      font-size: 16px;
    }
    
    .card-title { 
      font-size: 12px; 
      font-weight: 600; 
      text-transform: uppercase; 
      color: #4a5568; 
      letter-spacing: 0.5px;
    }
    
    .card-value { 
      font-size: 15px; 
      font-weight: 600; 
      color: #2d3748;
    }
    
    .participants-list { 
      display: flex; 
      flex-wrap: wrap; 
      gap: 6px;
    }
    
    .participant-chip { 
      background: #edf2f7; 
      color: #4a5568; 
      padding: 4px 8px; 
      border-radius: 12px; 
      font-size: 12px; 
      font-weight: 500;
    }
    
    .participant-chip.more { 
      background: #bee3f8; 
      color: #2b6cb0;
    }
    
    /* BADGES */
    .ai-badge { 
      display: inline-flex; 
      align-items: center; 
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
      color: white; 
      padding: 4px 10px; 
      border-radius: 12px; 
      font-size: 11px; 
      font-weight: 600; 
      text-transform: uppercase; 
      margin-bottom: 12px;
    }
    
    .manual-badge { 
      display: inline-flex; 
      align-items: center; 
      background: #ed8936; 
      color: white; 
      padding: 4px 10px; 
      border-radius: 12px; 
      font-size: 11px; 
      font-weight: 600; 
      text-transform: uppercase; 
      margin-bottom: 12px;
    }
    
    .subsection-header { 
      margin-bottom: 12px;
    }
    
    /* EXECUTIVE SUMMARY - VIOLA CHIARISSIMO */
    .summary-content { 
      background: linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%); 
      border: 1px solid #c4b5fd; 
      border-radius: 8px; 
      padding: 20px;
    }
    
    .summary-text h3, .summary-text h4, .summary-text h5, .summary-text h6 { 
      color: #2d3748; 
      font-weight: 700; 
      margin: 16px 0 8px 0; 
      line-height: 1.3;
    }
    
    .summary-text p { 
      margin-bottom: 12px; 
      line-height: 1.6;
    }
    
    .summary-text ul { 
      margin: 12px 0; 
      padding-left: 20px;
    }
    
    .summary-text li { 
      margin-bottom: 6px; 
      line-height: 1.5;
    }
    
    /* EXTENDED ANALYSIS - VIOLA CHIARISSIMO */
    .analysis-content { 
      background: linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%); 
      border: 1px solid #c4b5fd; 
      border-radius: 8px; 
      padding: 20px;
    }
    
    .analysis-text h3, .analysis-text h4, .analysis-text h5, .analysis-text h6 { 
      color: #2d3748; 
      font-weight: 700; 
      margin: 16px 0 8px 0; 
      line-height: 1.3;
    }
    
    .analysis-text p { 
      margin-bottom: 12px; 
      line-height: 1.6;
    }
    
    .analysis-text ul { 
      margin: 12px 0; 
      padding-left: 30px; 
    }
    
    .analysis-text li { 
      margin-bottom: 8px; 
      line-height: 1.5;
      padding-left: 10px;
    }
    
    .analysis-additional { 
      margin-top: 20px; 
      padding-top: 20px; 
      border-top: 1px solid #c4b5fd;
    }
    
    .analysis-additional h4 { 
      color: #2d3748; 
      margin-bottom: 12px;
    }
    
    .additional-content ul {
      padding-left: 50px; /* PIÙ A DESTRA PER ADDITIONAL INSIGHTS */
    }
    
    .additional-content li {
      padding-left: 20px; /* EXTRA PADDING PER ADDITIONAL INSIGHTS */
    }
    
    /* EMAIL SECTION */
    .email-container { 
      background: #fef7e0; 
      border: 1px solid #fbbf24; 
      border-radius: 8px; 
      padding: 20px;
    }
    
    .email-placeholder { 
      text-align: center; 
      padding: 20px;
    }
    
    .add-email-btn { 
      background: #fbbf24; 
      color: #92400e; 
      border: none; 
      padding: 10px 20px; 
      border-radius: 6px; 
      cursor: pointer; 
      font-weight: 600; 
      margin-top: 10px;
    }
    
    .add-email-btn:hover { 
      background: #f59e0b;
    }
    
    .email-from-notes, .email-from-transcript { 
      margin-bottom: 20px;
    }
    
    .email-from-notes:last-child, .email-from-transcript:last-child { 
      margin-bottom: 0;
    }
    
    .email-note-item, .email-transcript-item { 
      background: white; 
      border: 1px solid #e2e8f0; 
      border-radius: 6px; 
      padding: 12px; 
      margin-bottom: 8px;
    }
    
    .email-note-time { 
      color: #718096; 
      font-size: 12px; 
      margin-bottom: 6px;
    }
    
    .email-transcript-speaker { 
      font-weight: 600; 
      color: #2d3748; 
      margin-bottom: 6px;
    }
    
    /* SIDEBAR BOXES */
    .sidebar-container {
      display: grid;
      gap: 24px;
      margin-bottom: 40px;
    }
    
    .highlights-box, .action-items-box, .notes-box {
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 0;
    }
    
    /* HIGHLIGHTS BOX - GIALLO */
    .highlights-box {
      background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
      border: 2px solid #fcd34d;
    }
    
    /* ACTION ITEMS BOX - BLU */
    .action-items-box {
      background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%);
      border: 2px solid #3b82f6;
    }
    
    /* NOTES BOX - VIOLA */
    .notes-box {
      background: linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%);
      border: 2px solid #a855f7;
    }
    
    .box-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 18px;
      font-weight: 700;
      color: #2d3748;
      margin-bottom: 16px;
      padding-bottom: 8px;
      border-bottom: 2px solid currentColor;
    }
    
    .empty-box .box-title {
      border-bottom-color: #cbd5e0;
    }
    
    .empty-message {
      text-align: center;
      color: #6b7280;
      font-style: italic;
      padding: 20px;
    }
    
    /* HIGHLIGHTS CONTENT */
    .highlights-ai, .highlights-manual {
      margin-bottom: 16px;
    }
    
    .highlights-ai:last-child, .highlights-manual:last-child {
      margin-bottom: 0;
    }
    
    .highlights-list {
      display: grid;
      gap: 10px;
    }
    
    .highlight-item {
      display: flex;
      gap: 10px;
      padding: 12px;
      background: white;
      border: 1px solid #fcd34d;
      border-radius: 6px;
    }
    
    .highlight-item.manual {
      background: #fffbeb;
      border-color: #f59e0b;
    }
    
    .highlight-number {
      background: #fbbf24;
      color: #92400e;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 600;
      flex-shrink: 0;
    }
    
    .highlight-content {
      flex: 1;
    }
    
    .highlight-title {
      font-weight: 600;
      color: #2d3748;
      margin-bottom: 4px;
      font-size: 13px;
    }
    
    .highlight-speaker {
      font-weight: 600;
      color: #2d3748;
      margin-bottom: 4px;
      font-size: 13px;
    }
    
    .highlight-text {
      color: #4a5568;
      line-height: 1.4;
      font-size: 13px;
    }
    
    /* ACTION ITEMS CONTENT */
    .todos-ai, .todos-manual {
      margin-bottom: 16px;
    }
    
    .todos-ai:last-child, .todos-manual:last-child {
      margin-bottom: 0;
    }
    
    .todos-list {
      display: grid;
      gap: 8px;
    }
    
    .todo-item {
      background: white;
      border: 1px solid #3b82f6;
      border-radius: 6px;
      padding: 10px;
      display: flex;
      align-items: flex-start;
      gap: 10px;
    }
    
    .todo-item.manual {
      background: #eff6ff;
      border-color: #2563eb;
    }
    
    .todo-checkbox-wrapper {
      padding-top: 2px;
    }
    
    .todo-checkbox {
      transform: scale(1.1);
      margin: 0;
    }
    
    .todo-content {
      flex: 1;
    }
    
    .todo-speaker {
      font-weight: 600;
      color: #2d3748;
      margin-bottom: 4px;
      font-size: 12px;
    }
    
    .todo-text {
      color: #4a5568;
      line-height: 1.4;
      cursor: pointer;
      font-size: 13px;
    }
    
    .todo-assignee {
      background: #dbeafe;
      color: #1d4ed8;
      padding: 2px 6px;
      border-radius: 8px;
      font-size: 10px;
      font-weight: 600;
      margin-top: 4px;
      display: inline-block;
    }
    
    .todo-priority {
      padding: 2px 6px;
      border-radius: 8px;
      font-size: 9px;
      font-weight: 600;
      text-transform: uppercase;
      margin-top: 4px;
      display: inline-block;
      margin-left: 6px;
    }
    
    .priority-high { background: #fed7d7; color: #c53030; }
    .priority-medium { background: #feebc8; color: #dd6b20; }
    .priority-low { background: #c6f6d5; color: #38a169; }
    
    /* ADD ACTION ITEM BUTTON */
    .add-todo-section {
      margin-top: 16px;
      padding-top: 16px;
      border-top: 1px solid #cbd5e0;
    }
    
    .add-todo-btn {
      display: flex;
      align-items: center;
      gap: 6px;
      width: 100%;
      padding: 12px;
      background: #3b82f6;
      color: white;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      font-weight: 500;
      transition: all 0.2s;
    }
    
    .add-todo-btn:hover {
      background: #2563eb;
      transform: translateY(-1px);
    }
    
    /* NOTES CONTENT */
    .notes-list {
      display: grid;
      gap: 10px;
    }
    
    .note-item {
      display: flex;
      gap: 10px;
      padding: 12px;
      background: white;
      border: 1px solid #c084fc;
      border-radius: 6px;
    }
    
    .note-number {
      background: #a855f7;
      color: white;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 600;
      flex-shrink: 0;
    }
    
    .note-content {
      flex: 1;
    }
    
    .note-text {
      color: #4a5568;
      line-height: 1.4;
      margin-bottom: 6px;
      font-size: 13px;
    }
    
    .note-time {
      color: #718096;
      font-size: 11px;
    }
    
    .note-reference {
      margin-top: 6px;
      padding: 6px;
      background: #edf2f7;
      border-radius: 4px;
      font-size: 11px;
      color: #718096;
      font-style: italic;
    }
    
    /* SCREENSHOTS */
    .screenshots-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 20px;
    }
    
    .screenshot-card {
      background: white;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      overflow: hidden;
      transition: transform 0.2s;
    }
    
    .screenshot-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 6px rgba(0,0,0,0.1);
    }
    
    .screenshot-header {
      padding: 12px 16px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    
    .screenshot-title {
      font-weight: 600;
      color: #2d3748;
    }
    
    .screenshot-time {
      color: #718096;
      font-size: 12px;
    }
    
    .screenshot-img {
      width: 100%;
      height: 200px;
      object-fit: cover;
      cursor: pointer;
    }
    
    .screenshot-context {
      padding: 12px 16px;
      background: #fafafa;
      color: #4a5568;
      font-size: 13px;
    }
    
    /* TRANSCRIPT */
    .transcript-container {
      max-height: 600px;
      overflow-y: auto;
      background: #f8fafc;
      border-radius: 8px;
      padding: 16px;
    }
    
    .transcript-line {
      padding: 8px 12px;
      margin-bottom: 4px;
      border-radius: 6px;
      transition: background-color 0.2s;
    }
    
    .transcript-line:hover {
      background: #edf2f7;
    }
    
    .transcript-line.highlight {
      background: #fffaf0;
      border-left: 3px solid #ed8936;
    }
    
    .transcript-line.todo {
      background: #f0fff4;
      border-left: 3px solid #38a169;
    }
    
    .transcript-line.chat {
      background: #faf5ff;
      border-left: 3px solid #805ad5;
    }
    
    .transcript-time {
      color: #718096;
      font-size: 12px;
      font-family: 'Courier New', monospace;
      margin-right: 8px;
    }
    
    .transcript-speaker {
      font-weight: 600;
      color: #2d3748;
      margin-right: 8px;
    }
    
    .transcript-text {
      color: #4a5568;
    }
    
    /* FLOATING ACTIONS */
    .floating-actions {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 50;
    }
    
    .fab {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      box-shadow: 0 4px 8px rgba(0,0,0,0.15);
      transition: all 0.3s;
    }
    
    .fab.primary {
      background: #3182ce;
      color: white;
    }
    
    .fab.primary:hover {
      background: #2c5282;
      transform: scale(1.1);
    }
    
    /* EMPTY STATE */
    .empty-state {
      text-align: center;
      color: #a0aec0;
      font-style: italic;
      padding: 32px;
    }
    
    /* EDITABLE */
    .editable {
      transition: all 0.2s;
      border-radius: 4px;
    }
    
    .editable:focus {
      outline: 2px solid #3182ce;
      outline-offset: 2px;
      background: #fefefe;
    }
    
    .editable:hover {
      background: #f9fafb;
    }
    
    .editable[contenteditable="true"] {
      border: 1px dashed #3182ce;
      padding: 4px;
    }
    
    /* RESPONSIVE */
    @media (max-width: 1024px) {
      .toc-items-container {
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      }
    }
    
    @media (max-width: 768px) {
      .toolbar {
        flex-direction: column;
        gap: 8px;
        padding: 16px;
      }
      
      .toolbar-group {
        width: 100%;
        justify-content: center;
      }
      
      .header {
        padding: 24px 16px;
      }
      
      .meeting-title {
        font-size: 24px;
      }
      
      .meeting-meta {
        gap: 12px;
      }
      
      .content-container {
        padding: 16px;
      }
      
      .info-grid {
        grid-template-columns: 1fr;
      }
      
      .screenshots-grid {
        grid-template-columns: 1fr;
      }
      
      .floating-actions {
        bottom: 16px;
        right: 16px;
      }
      
      .toc-items-container {
        grid-template-columns: 1fr;
      }
    }
    
    /* PRINT */
    @media print {
      .toolbar, .floating-actions {
        display: none;
      }
      
      body {
        background: white;
      }
      
      .container {
        box-shadow: none;
      }
      
      .content-section {
        page-break-inside: avoid;
      }
    }
    `;
  }

  function generateEnhancedJavaScript(isItalian) {
    return `<script>
    let isEditMode = false;
    let autoSaveTimer;

    function toggleEditMode() {
      isEditMode = !isEditMode;
      const editables = document.querySelectorAll('.editable');
      const indicator = document.getElementById('editIndicator');
      
      editables.forEach(el => {
        el.contentEditable = isEditMode;
        if (isEditMode) {
          el.addEventListener('input', handleContentChange);
        } else {
          el.removeEventListener('input', handleContentChange);
        }
      });
      
      indicator.style.display = isEditMode ? 'block' : 'none';
      showToast(isEditMode ? 'Edit mode activated' : 'Edit mode deactivated');
    }

    function handleContentChange() {
      clearTimeout(autoSaveTimer);
      autoSaveTimer = setTimeout(() => {
        saveToLocalStorage();
        showSaveIndicator();
      }, 1000);
    }

    function saveDocument() {
      saveToLocalStorage();
      showToast('Document saved!');
    }

    function saveToLocalStorage() {
      const content = {
        title: document.querySelector('.meeting-title').textContent,
        timestamp: new Date().toISOString(),
        sections: {}
      };
      document.querySelectorAll('.editable').forEach((el, i) => {
        content.sections[i] = el.innerHTML;
      });
      localStorage.setItem('meeting-report-' + Date.now(), JSON.stringify(content));
    }

    function exportToPDF() { 
      window.print(); 
    }

    function copyToClipboard() {
      const content = document.documentElement.outerHTML;
      navigator.clipboard.writeText(content).then(() => {
        showToast('HTML copied to clipboard!');
      });
    }

    function resetDocument() {
      if (confirm('Reset to original document?')) {
        location.reload();
      }
    }

    function addNewActionItem() {
      const actionItemsBox = document.querySelector('.action-items-box');
      const todosList = actionItemsBox.querySelector('.todos-list') || createTodosListIfNeeded(actionItemsBox);
      const todoCount = todosList.querySelectorAll('.todo-item').length;
      
      const newTodo = document.createElement('div');
      newTodo.className = 'todo-item new-item';
      newTodo.innerHTML = \`
        <div class="todo-checkbox-wrapper">
          <input type="checkbox" class="todo-checkbox" id="new-todo-\${todoCount}">
        </div>
        <div class="todo-content">
          <div class="todo-text editable" contenteditable="true" style="border: 1px dashed #3b82f6; padding: 4px; background: white;">Click to add new action item...</div>
        </div>
      \`;
      
      todosList.appendChild(newTodo);
      
      // Remove empty message if exists
      const emptyMessage = actionItemsBox.querySelector('.empty-message');
      if (emptyMessage) {
        emptyMessage.remove();
      }
      
      // Focus sul nuovo todo
      const editableText = newTodo.querySelector('.todo-text');
      editableText.focus();
      editableText.addEventListener('blur', () => {
        if (editableText.textContent.trim() === '' || editableText.textContent === 'Click to add new action item...') {
          newTodo.remove();
          // Se non ci sono più todos, rimuovi la lista
          if (todosList.querySelectorAll('.todo-item').length === 0) {
            todosList.remove();
          }
        } else {
          editableText.style.border = 'none';
          editableText.style.padding = '0';
          editableText.style.background = 'transparent';
          newTodo.classList.remove('new-item');
        }
      });
    }
    
    function createTodosListIfNeeded(actionItemsBox) {
      const existingList = actionItemsBox.querySelector('.todos-list');
      if (existingList) return existingList;
      
      const todosList = document.createElement('div');
      todosList.className = 'todos-list';
      
      const addTodoSection = actionItemsBox.querySelector('.add-todo-section');
      if (addTodoSection) {
        addTodoSection.parentNode.insertBefore(todosList, addTodoSection);
      } else {
        actionItemsBox.appendChild(todosList);
      }
      
      return todosList;
    }

    function addEmailContent() {
      const emailContainer = document.querySelector('.email-container');
      emailContainer.innerHTML = \`
        <div class="email-from-notes">
          <h4>📧 Email Content</h4>
          <div class="email-note-item">
            <div class="email-note-content editable" contenteditable="true" style="border: 1px dashed #fbbf24; padding: 8px; min-height: 100px;">Click here to add email content, follow-up actions, or email summary...</div>
          </div>
        </div>
      \`;
      
      const editableContent = emailContainer.querySelector('.editable');
      editableContent.focus();
    }

    function showToast(message) {
      const toast = document.createElement('div');
      toast.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #38a169; color: white; padding: 12px 20px; border-radius: 8px; z-index: 200; font-size: 14px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);';
      toast.textContent = message;
      document.body.appendChild(toast);
      setTimeout(() => document.body.removeChild(toast), 3000);
    }

    function showSaveIndicator() {
      showToast('Auto-saved');
    }

    function scrollToTop() {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function openFullscreen(img) {
      const overlay = document.createElement('div');
      overlay.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.9); z-index: 9999; display: flex; align-items: center; justify-content: center; cursor: pointer;';
      const fullImg = document.createElement('img');
      fullImg.src = img.src;
      fullImg.style.cssText = 'max-width: 90%; max-height: 90%; border-radius: 8px; box-shadow: 0 8px 32px rgba(0,0,0,0.5);';
      overlay.appendChild(fullImg);
      overlay.onclick = () => document.body.removeChild(overlay);
      document.body.appendChild(overlay);
    }

    // Smooth scrolling for TOC links
    document.addEventListener('DOMContentLoaded', function() {
      document.querySelectorAll('.toc-item-improved').forEach(link => {
        link.addEventListener('click', function(e) {
          e.preventDefault();
          const targetId = this.getAttribute('href').substring(1);
          const targetElement = document.getElementById(targetId);
          if (targetElement) {
            targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      });
    });
    </script>`;
  }

  // ESPOSIZIONE API PUBBLICA
  TeamsCaption.ExportAIModule.HTML = {
    generateDocument,
    saveDocument,
    generateProfessionalLayoutHTML,
    formatCleanContent,
    parseHighlights,
    parseTodos,
    downloadDirectly
  };

  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log("✅ Export AI HTML Module v3.1.0 Initialized");
  });

})();
