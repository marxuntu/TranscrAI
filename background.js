// background.js - FIX SCREENSHOT E OTTIMIZZAZIONI COMPLETE (v3.5.0)
// Added: Badge status indicator for meeting state

// Percorso base per il salvataggio delle trascrizioni
const BASE_SAVE_PATH = 'C:\\Users\\amabi\\OneDrive\\Meetings';

// ========================================
// BADGE STATUS INDICATOR
// ========================================
// Colors for badge indicator
const BADGE_COLORS = {
  active: '#ef4444',      // Red - meeting active
  apiSent: '#8b5cf6',     // Purple/Violet - API sent successfully
  exported: '#22c55e',    // Green - exported
  inactive: '#6b7280'     // Gray - inactive
};

/**
 * Set badge status on extension icon
 * @param {string} status - 'active', 'apiSent', 'exported', 'inactive'
 * @param {number} tabId - Optional tab ID to set badge for specific tab
 */
async function setBadgeStatus(status, tabId = null) {
  try {
    const color = BADGE_COLORS[status] || BADGE_COLORS.inactive;
    const text = status === 'inactive' ? '' : '●';

    const options = { text };
    const colorOptions = { color };

    if (tabId) {
      options.tabId = tabId;
      colorOptions.tabId = tabId;
    }

    await chrome.action.setBadgeText(options);
    await chrome.action.setBadgeBackgroundColor(colorOptions);

    console.log(`[TCX Badge] Status set to: ${status} (color: ${color})`);
  } catch (error) {
    console.warn('[TCX Badge] Error setting badge:', error.message);
  }
}

/**
 * Clear badge after delay
 */
function clearBadgeAfterDelay(delay = 30000, tabId = null) {
  setTimeout(() => {
    setBadgeStatus('inactive', tabId);
  }, delay);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Background script received message:", message.action);

  // ========================================
  // BADGE STATUS HANDLERS
  // ========================================
  if (message.action === 'setBadgeStatus') {
    const tabId = sender?.tab?.id || null;
    setBadgeStatus(message.status, tabId);
    sendResponse({ success: true });
    return false; // Synchronous response
  }

  if (message.action === 'clearBadge') {
    const tabId = sender?.tab?.id || null;
    const delay = message.delay || 0;
    if (delay > 0) {
      clearBadgeAfterDelay(delay, tabId);
    } else {
      setBadgeStatus('inactive', tabId);
    }
    sendResponse({ success: true });
    return false;
  }

  if (message.action === 'saveTranscriptLocally') {
    saveTranscriptLocally(message.data)
      .then(result => {
        sendResponse({ success: true, filename: result });
      })
      .catch(error => {
        console.error('Error in saveTranscriptLocally:', error);
        sendResponse({ success: false, error: error.message || 'Unknown error in saveTranscriptLocally' });
      });
    return true;
  } else if (message.action === 'loadTranscripts') {
    loadSavedTranscripts()
      .then(transcripts => {
        sendResponse({ success: true, transcripts: transcripts });
      })
      .catch(error => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  } else if (message.action === 'setBasePath') {
    chrome.storage.local.set({ 'baseSavePath': message.path }, () => {
      sendResponse({ success: true });
    });
    return true;
  } else if (message.action === 'getBasePath') {
    chrome.storage.local.get('baseSavePath', (result) => {
      sendResponse({ 
        success: true, 
        path: result.baseSavePath || BASE_SAVE_PATH 
      });
    });
    return true;
  } else if (message.action === 'captureVisibleTab') {
    // GESTIONE SCREENSHOT MIGLIORATA CON MULTIPLE STRATEGIE
    handleScreenshotCaptureAdvanced(sender, sendResponse);
    return true;
  } else if (message.action === 'saveProjectKnowledge') {
    saveProjectKnowledge(message.data)
      .then(result => {
        sendResponse({ success: true, filename: result });
      })
      .catch(error => {
        console.error('Error in saveProjectKnowledge:', error);
        sendResponse({ success: false, error: error.message || 'Unknown error in saveProjectKnowledge' });
      });
    return true;
  } else if (message.action === 'saveAIText') {
    saveAIText(message.data)
      .then(result => {
        sendResponse({ success: true, filename: result });
      })
      .catch(error => {
        console.error('Error in saveAIText:', error);
        sendResponse({ success: false, error: error.message || 'Unknown error in saveAIText' });
      });
    return true;
  } else if (message.action === 'saveScreenshots') {
    saveScreenshots(message.data)
      .then(result => {
        sendResponse({ success: true, files: result.files, savedCount: result.savedCount });
      })
      .catch(error => {
        console.error('Error in saveScreenshots:', error);
        sendResponse({ success: false, error: error.message || 'Unknown error in saveScreenshots' });
      });
    return true;
  } else if (message.action === 'sendTranscriptToApi') {
    sendTranscriptToApi(message.data)
      .then(result => {
        sendResponse({ success: true, result });
      })
      .catch(error => {
        console.error('Error in sendTranscriptToApi:', error);
        sendResponse({ success: false, error: error.message || 'Unknown error in sendTranscriptToApi' });
      });
    return true;
  } else if (message.action === 'callLocalAI') {
    callLocalAI(message.url, message.payload, message.token)
      .then(data => {
        sendResponse({ success: true, data });
      })
      .catch(error => {
        console.error('Error in callLocalAI:', error);
        sendResponse({ success: false, error: error.message || 'Unknown error in callLocalAI' });
      });
    return true;
  } else if (message.action === 'callOpenRouter') {
    callOpenRouter(message.payload, message.apiKey)
      .then(data => {
        sendResponse({ success: true, data });
      })
      .catch(error => {
        console.error('Error in callOpenRouter:', error);
        sendResponse({ success: false, error: error.message || 'Unknown error in callOpenRouter' });
      });
    return true;
  } else if (message.action === 'fetchOpenRouterModels') {
    fetchOpenRouterModels(message.apiKey)
      .then(data => {
        sendResponse({ success: true, data });
      })
      .catch(error => {
        console.error('Error in fetchOpenRouterModels:', error);
        sendResponse({ success: false, error: error.message || 'Unknown error in fetchOpenRouterModels' });
      });
    return true;
  } else if (message.action === 'saveItem') {
    chrome.storage.local.set({ [message.key]: message.value }, () => {
      sendResponse({ success: true });
    });
    return true;
  } else if (message.action === 'getItem') {
    chrome.storage.local.get(message.key, result => {
      sendResponse({ success: true, value: result[message.key] });
    });
    return true;
  } else if (message.action === 'importAll') {
    chrome.storage.local.get(null, all => {
      sendResponse({ success: true, data: all });
    });
    return true;
  } else if (message.action === 'reloadExtensionAndTab') {
    const tabId = sender?.tab?.id;
    if (tabId) {
      chrome.tabs.reload(tabId, { bypassCache: true }, () => {});
    }
    setTimeout(() => {
      chrome.runtime.reload();
    }, 150);
    sendResponse({ success: true });
    return true;
  }
}); 

/**
 * GESTIONE SCREENSHOT AVANZATA CON MULTIPLE STRATEGIE
 */
async function resolveTargetTab(sender) {
  if (sender?.tab?.id) {
    return sender.tab;
  }

  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
      resolve(tabs && tabs.length ? tabs[0] : null);
    });
  });
}

async function ensureTabIsActive(tabId) {
  if (!tabId || !chrome?.tabs?.update) return;
  return new Promise((resolve) => {
    try {
      chrome.tabs.get(tabId, (tab) => {
        if (chrome.runtime.lastError || !tab) {
          resolve();
          return;
        }
        if (chrome.windows?.update && Number.isInteger(tab.windowId)) {
          chrome.windows.update(tab.windowId, { focused: true }, () => {});
        }
        chrome.tabs.update(tabId, { active: true }, () => {
          setTimeout(resolve, 120);
        });
      });
    } catch (error) {
      resolve();
    }
  });
}

async function hasOffscreenDocument() {
  if (!chrome?.offscreen?.hasDocument) return false;
  try {
    const result = chrome.offscreen.hasDocument();
    if (result && typeof result.then === 'function') {
      return await result;
    }
  } catch (error) {
    // ignore and fallback to callback style
  }
  return new Promise((resolve) => {
    try {
      chrome.offscreen.hasDocument((hasDoc) => resolve(!!hasDoc));
    } catch (error) {
      resolve(false);
    }
  });
}

async function ensureOffscreenDocument() {
  if (!chrome?.offscreen?.createDocument) {
    throw new Error('Offscreen API not available');
  }
  const hasDoc = await hasOffscreenDocument();
  if (hasDoc) return;
  const create = chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['USER_MEDIA'],
    justification: 'Capture screenshots from tab/desktop streams'
  });
  if (create && typeof create.then === 'function') {
    await create;
    return;
  }
  await new Promise((resolve, reject) => {
    try {
      chrome.offscreen.createDocument({
        url: 'offscreen.html',
        reasons: ['USER_MEDIA'],
        justification: 'Capture screenshots from tab/desktop streams'
      }, () => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve();
      });
    } catch (error) {
      reject(error);
    }
  });
}

async function captureViaOffscreen(streamId, source) {
  await ensureOffscreenDocument();
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({
      target: 'offscreen',
      action: 'offscreenCapture',
      streamId,
      source
    }, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (response && response.success && response.dataUrl) {
        resolve(response.dataUrl);
        return;
      }
      reject(new Error(response?.error || 'Offscreen capture failed'));
    });
  });
}

async function handleScreenshotCaptureAdvanced(sender, sendResponse) {
  console.log(" Starting advanced screenshot capture");
  
  try {
    const targetTab = await resolveTargetTab(sender);
    if (!targetTab || !targetTab.id) {
      console.error(" No active tab available for screenshot");
      sendResponse({ error: "No active tab available for screenshot" });
      return;
    }
    
    const tabId = targetTab.id;
    const windowId = targetTab.windowId;

    await ensureTabIsActive(tabId);
    
    console.log(` Capturing screenshot for tab ${tabId} in window ${windowId}`);
    
    const errors = [];
    
    // STRATEGIA 1: Chrome tabs API con opzioni ottimizzate
    try {
      const dataUrl = await captureWithChromeAPI(windowId);
      if (dataUrl && dataUrl.startsWith('data:image/')) {
        console.log(" Chrome API capture successful");
        console.log(` Image size: ${Math.round(dataUrl.length / 1024)}KB`);
        sendResponse(dataUrl);
        return;
      }
    } catch (chromeError) {
      console.warn(" Chrome API failed:", chromeError.message);
      errors.push(`chrome: ${chromeError.message}`);
    }
    
    // STRATEGIA 2: Tab Capture API (no prompt)
    try {
      const dataUrl = await captureWithTabAPI(tabId);
      if (dataUrl && dataUrl.startsWith('data:image/')) {
        console.log(" Tab API capture successful");
        sendResponse(dataUrl);
        return;
      }
    } catch (tabError) {
      console.warn(" Tab API failed:", tabError.message);
      errors.push(`tab: ${tabError.message}`);
    }

    // STRATEGIA 3: Desktop Capture API (prompts user)
    try {
      const dataUrl = await captureWithDesktopAPI(tabId);
      if (dataUrl && dataUrl.startsWith('data:image/')) {
        console.log(" Desktop API capture successful");
        sendResponse(dataUrl);
        return;
      }
    } catch (desktopError) {
      console.warn(" Desktop API failed:", desktopError.message);
      errors.push(`desktop: ${desktopError.message}`);
    }
    
    // Se tutte le strategie falliscono
    sendResponse({ 
      error: "All screenshot capture methods failed. Please check permissions and try reloading the page.",
      details: errors
    });
    
  } catch (error) {
    console.error(' Exception in handleScreenshotCaptureAdvanced:', error);
    sendResponse({ 
      error: `Screenshot exception: ${error.message}` 
    });
  }
}

/**
 * STRATEGIA 1: CHROME TABS API OTTIMIZZATA
 */
function captureWithChromeAPI(windowId) {
  return new Promise((resolve, reject) => {
    console.log(" Trying Chrome tabs.captureVisibleTab API");
    if (!chrome?.tabs?.captureVisibleTab) {
      reject(new Error('tabs.captureVisibleTab not available'));
      return;
    }

    const windowIds = [];
    if (Number.isInteger(windowId) && windowId >= 0) {
      windowIds.push(windowId);
    }
    windowIds.push(null);

    // Usa configurazioni multiple per massima compatibilit
    const configs = [
      { format: 'png', quality: 95 },
      { format: 'png', quality: 80 },
      { format: 'jpeg', quality: 90 },
      { format: 'jpeg', quality: 70 }
    ];

    let configIndex = 0;
    let windowIndex = 0;

    function tryCapture() {
      if (windowIndex >= windowIds.length) {
        reject(new Error('All Chrome API configs failed'));
        return;
      }
      if (configIndex >= configs.length) {
        configIndex = 0;
        windowIndex += 1;
      }
      if (windowIndex >= windowIds.length) {
        reject(new Error('All Chrome API configs failed'));
        return;
      }

      const config = configs[configIndex++];
      const winId = windowIds[windowIndex];
      console.log(` Trying config ${configIndex}/${configs.length} on window ${winId}:`, config);

      chrome.tabs.captureVisibleTab(winId, config, (dataUrl) => {
        if (chrome.runtime.lastError) {
          console.warn(`Config ${configIndex} failed:`, chrome.runtime.lastError.message);
          setTimeout(tryCapture, 120);
        } else if (dataUrl && dataUrl.startsWith('data:image/')) {
          console.log(` Config ${configIndex} successful`);
          resolve(dataUrl);
        } else {
          console.warn(`Config ${configIndex} returned invalid data`);
          setTimeout(tryCapture, 120);
        }
      });
    }

    tryCapture();
  });
}

/**
 * STRATEGIA 2: DESKTOP CAPTURE API
 */
function captureWithDesktopAPI(tabId) {
  return new Promise((resolve, reject) => {
    console.log(" Trying Desktop Capture API");

    if (!chrome.desktopCapture) {
      reject(new Error('Desktop Capture API not available'));
      return;
    }
    if (!tabId || !chrome.tabs?.get) {
      reject(new Error('Desktop capture requires a target tab'));
      return;
    }

    chrome.tabs.get(tabId, (tab) => {
      if (chrome.runtime.lastError || !tab) {
        reject(new Error(chrome.runtime.lastError?.message || 'Unable to resolve target tab'));
        return;
      }

      chrome.desktopCapture.chooseDesktopMedia(
        ['screen', 'window', 'tab'],
        tab,
        (streamId) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
            return;
          }
          if (!streamId) {
            reject(new Error('Desktop capture was cancelled or failed'));
            return;
          }

          console.log(" Desktop capture stream obtained:", streamId);
          captureViaOffscreen(streamId, 'desktop')
            .then(resolve)
            .catch(reject);
        }
      );
    });
  });
}

/**
 * STRATEGIA 3: TAB CAPTURE API
 */
function captureWithTabAPI(tabId) {
  return new Promise((resolve, reject) => {
    console.log(" Trying Tab Capture API");

    if (!chrome.tabCapture) {
      reject(new Error('Tab Capture API not available'));
      return;
    }
    if (!chrome.tabCapture.getMediaStreamId) {
      reject(new Error('Tab Capture stream ID API not available'));
      return;
    }

    chrome.tabCapture.getMediaStreamId({ targetTabId: tabId }, (streamId) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (!streamId) {
        reject(new Error('Tab capture stream not obtained'));
        return;
      }
      console.log(" Tab capture stream ID obtained:", streamId);
      captureViaOffscreen(streamId, 'tab')
        .then(resolve)
        .catch(reject);
    });
  });
}

/**
 * Salva una trascrizione in locale
 */
async function saveTranscriptLocally(transcriptData) {
  try {
    console.log("Starting saveTranscriptLocally with data:", transcriptData);
    
    // Configura i path RAW vs PROCESSED dai prefs
    const prefs = await chrome.storage.local.get(['rawPath','processedPath']);
    const rawBase  = prefs.rawPath       || BASE_SAVE_PATH;
    const procBase = prefs.processedPath || BASE_SAVE_PATH;
   
    // Scegli se salvare in raw o processed
    const baseDir = transcriptData.isProcessed ? procBase : rawBase;
    console.log("Using base directory:", baseDir);
   
    // Sanitizzazione e sottocartelle
    const sanitize = s => (s||'').replace(/[\\/:*?"<>|]/g,'_').trim() || 'Untitled';
    const cust  = sanitize(transcriptData.customer);
    const proj  = sanitize(transcriptData.project);
    
    // Use simpler relative path structure for download compatibility
    const folderPrefix = transcriptData.isProcessed && cust ? `${cust}${proj ? '-'+proj : ''}-` : '';
    
    // Prepara il contenuto del file
    let content = '';
    
    if (transcriptData.fileFormat === 'html') {
      // Genera contenuto HTML
      content = transcriptData.htmlContent ||
                generateBasicHtmlContent(transcriptData);
    } else {
      // Formato testo: usa contenuto strutturato se fornito
      content = transcriptData.textContent ||
        transcriptData.captions.map(c => `${c.speaker}: ${c.text}`).join('\n');
    }
    
    // Crea un blob e converte in base64 per il download
    const blob = new Blob([content], { 
      type: transcriptData.fileFormat === 'html' ? 'text/html' : 'text/plain' 
    });
    
    // Converti blob in reader
    const reader = new FileReader();
    
    return new Promise((resolve, reject) => {
      reader.onloadend = async function() {
        try {
          const base64data = reader.result;
          
          // Prepara il nome del file con data e ora
          const today = new Date().toISOString().slice(0, 10); // formato YYYY-MM-DD
          // Formato orario semplificato (solo ora e minuti)
          const timestamp = new Date().toLocaleTimeString('it-IT', {
            hour: '2-digit',
            minute: '2-digit'
          }).replace(':', '-');
          
          const extension = transcriptData.fileFormat === 'html' ? 'html' : 'txt';
          const meetingTitle = transcriptData.title || 'Meeting';
          const sanitizedTitle = meetingTitle.replace(/[\\/:*?"<>|]/g, '_');
          
          const isLatest = !!transcriptData.latestFile;
          const baseName = `${folderPrefix}${sanitizedTitle}`;
          const filename = isLatest
            ? `${baseName}_latest.${extension}`
            : `${baseName}_${today}_${timestamp}.${extension}`;
          console.log("Final filename:", filename);
          
          console.log('Starting download with base64 data');
          
          // Avvia il download usando l'API chrome.downloads
          try {
            const downloadId = await chrome.downloads.download({
              url: base64data,
              filename: filename,
              saveAs: false, // Non mostra il dialogo di salvataggio
              conflictAction: 'overwrite' // Sovrascrive se esiste
            });
            
            console.log('Download successful, ID:', downloadId);
            
            // Registra la trascrizione nella cronologia
            await saveTranscriptRecord({
              id: downloadId.toString(),
              title: meetingTitle,
              date: new Date().toISOString(),
              path: filename,
              timestamp: timestamp,
              customer: transcriptData.customer || '',
              project: transcriptData.project || ''
            });
            
            resolve(filename);
          } catch (downloadError) {
            console.error('Error in chrome.downloads.download:', downloadError);
            reject(downloadError);
          }
        } catch (error) {
          console.error('Error in reader.onloadend:', error);
          reject(error);
        }
      };
      
      reader.onerror = function(error) {
        console.error('Error in FileReader:', error);
        reject(error);
      };
      
      // Leggi come data URL
      reader.readAsDataURL(blob);
    });
    
  } catch (error) {
    console.error('Errore nel salvataggio locale della trascrizione:', error);
    throw error;
  }
}

/**
 * Genera contenuto HTML basilare se non fornito
 */
function generateBasicHtmlContent(transcriptData) {
  const meetingTitle = transcriptData.title || 'Transcript';
  const captions = transcriptData.captions || [];
  
  return `<!DOCTYPE html>
<html>
<head>
  <title>${meetingTitle}</title>
  <meta charset="UTF-8">
  <style>
    body { 
      font-family: 'Segoe UI', Arial, sans-serif; 
      line-height: 1.6; 
      max-width: 800px; 
      margin: 0 auto; 
      padding: 20px; 
      color: #333;
    }
    h1 { color: #0078d4; border-bottom: 2px solid #0078d4; padding-bottom: 10px; }
    .caption { margin-bottom: 10px; padding: 8px; border-radius: 4px; background-color: #f9f9f9; }
    .speaker { font-weight: bold; color: #0078d4; }
    .timestamp { font-size: 0.8em; color: #666; margin-top: 4px; }
  </style>
</head>
<body>
  <h1>${meetingTitle}</h1>
  <div class="transcript">
    ${captions.map(c => {
      const time = new Date(c.timestamp).toLocaleTimeString('it-IT', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
      return `
        <div class="caption">
          <div class="speaker">${c.speaker}:</div>
          <div>${c.text}</div>
          <div class="timestamp">[${time}]</div>
        </div>
      `;
    }).join('')}
  </div>
  <hr style="margin-top: 40px;">
  <p style="text-align: center; color: #666; font-size: 0.9em;">
    Generato da Teams Caption Extractor - ${new Date().toLocaleString('it-IT')}
  </p>
</body>
</html>`;
}

/**
 * Salva l'output elaborato nella cartella Project-Knowledge
 */
async function saveProjectKnowledge(data) {
  try {
    console.log("Starting saveProjectKnowledge with data:", data.title);
    
    // Ottieni il percorso base per i file elaborati
    const prefs = await chrome.storage.local.get(['processedPath']);
    const processedPath = prefs.processedPath || 'C:\\Users\\amabi\\OneDrive\\Project-Knowledge';
    
    // Create a descriptive prefix for the file
    const customerPrefix = data.customer ? `${data.customer.trim().replace(/[\\/:*?"<>|]/g, '_')}-` : '';
    
    // Prepara il contenuto HTML
    const content = data.htmlContent;
    const suffix = data.suffix || 'ai';
    
    // Crea un blob e converte in base64 per il download
    const blob = new Blob([content], { type: 'text/html' });
    
    // Converti blob in reader
    const reader = new FileReader();
    
    return new Promise((resolve, reject) => {
      reader.onloadend = async function() {
        try {
          const base64data = reader.result;
          
          // Prepara il nome del file con data
          const today = new Date().toISOString().slice(0, 10);
          const meetingTitle = data.title || 'Meeting';
          const sanitizedTitle = meetingTitle.replace(/[\\/:*?"<>|]/g, '_');
          
          // Simpler filename structure compatible with browsers
          const filename = `${customerPrefix}Analysis-${today}-${sanitizedTitle}.${suffix}.html`;
          console.log('Filename for analysis:', filename);
          
          // Avvia il download usando l'API chrome.downloads
          try {
            const downloadId = await chrome.downloads.download({
              url: base64data,
              filename: filename,
              saveAs: false,
              conflictAction: 'overwrite'
            });
            
            console.log('Download successful, ID:', downloadId);
            resolve(filename);
          } catch (downloadError) {
            console.error('Error in chrome.downloads.download:', downloadError);
            reject(downloadError);
          }
        } catch (error) {
          console.error('Error in reader.onloadend:', error);
          reject(error);
        }
      };
      
      reader.onerror = function(error) {
        console.error('Error in FileReader:', error);
        reject(error);
      };
      
      // Leggi come data URL
      reader.readAsDataURL(blob);
    });
    
  } catch (error) {
    console.error('Errore nel salvataggio del Project Knowledge:', error);
    throw error;
  }
}

/**
 * Salva testo AI rielaborato (meeting.ai.txt)
 */
async function saveAIText(data) {
  try {
    const customerPrefix = data.customer ? `${data.customer.trim().replace(/[\\/:*?"<>|]/g, '_')}-` : '';
    const meetingTitle = data.title || 'Meeting';
    const sanitizedTitle = meetingTitle.replace(/[\\/:*?"<>|]/g, '_');
    const today = new Date().toISOString().slice(0, 10);
    const filename = `${customerPrefix}Analysis-${today}-${sanitizedTitle}.ai.txt`;

    const blob = new Blob([data.textContent || ''], { type: 'text/plain' });
    const reader = new FileReader();

    return new Promise((resolve, reject) => {
      reader.onloadend = async function() {
        try {
          const base64data = reader.result;
          const downloadId = await chrome.downloads.download({
            url: base64data,
            filename: filename,
            saveAs: false,
            conflictAction: 'overwrite'
          });
          resolve(filename);
        } catch (downloadError) {
          reject(downloadError);
        }
      };

      reader.onerror = function(error) {
        reject(error);
      };

      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error('Errore nel salvataggio AI text:', error);
    throw error;
  }
}

async function saveScreenshots(data) {
  const screenshots = data?.screenshots || [];
  if (!screenshots.length) {
    throw new Error('No screenshots to save');
  }

  const sanitize = s => (s || '').replace(/[\\/:*?"<>|]/g, '_').trim() || 'Untitled';
  const today = new Date().toISOString().slice(0, 10);
  const title = sanitize(data.title || 'Meeting');
  const customer = sanitize(data.customer || '');
  const project = sanitize(data.project || '');
  const prefixParts = [];
  if (customer) prefixParts.push(customer);
  if (project) prefixParts.push(project);
  const prefix = prefixParts.length ? `${prefixParts.join('-')}-` : '';

  const files = [];
  for (let i = 0; i < screenshots.length; i += 1) {
    const shot = screenshots[i];
    if (!shot?.dataUrl || !shot.dataUrl.startsWith('data:image/')) {
      continue;
    }
    const time = new Date(shot.timestamp || Date.now())
      .toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .replace(/:/g, '-');
    const filename = `${prefix}${title}_${today}_${time}_${i + 1}.png`;
    await downloadDataUrl(shot.dataUrl, filename);
    files.push(filename);
  }

  if (!files.length) {
    throw new Error('No screenshots were saved');
  }

  return { files, savedCount: files.length };
}

function downloadDataUrl(dataUrl, filename) {
  if (!chrome?.downloads?.download) {
    return Promise.reject(new Error('Downloads API not available'));
  }
  return new Promise((resolve, reject) => {
    try {
      chrome.downloads.download({
        url: dataUrl,
        filename: filename,
        saveAs: false,
        conflictAction: 'overwrite'
      }, (downloadId) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (!downloadId) {
          reject(new Error('Download failed'));
          return;
        }
        resolve(downloadId);
      });
    } catch (error) {
      reject(error);
    }
  });
}

async function sendTranscriptToApi(data) {
  const url = data?.url;
  if (!url) {
    throw new Error('API endpoint is required');
  }

  const headers = {
    'Content-Type': 'application/json'
  };

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(data.payload || {})
    });
  } catch (err) {
    const isCors = err && err.name === 'TypeError';
    const message = isCors
      ? 'Network/CORS error: check Access-Control-Allow-Origin and HTTPS'
      : (err?.message || 'Network error');
    throw new Error(message);
  }

  const responseText = await response.text();
  if (!response.ok) {
    throw new Error(`API ${response.status}: ${responseText}`);
  }

  return {
    status: response.status,
    body: responseText
  };
}

/**
 * Chiama server AI locale
 */
async function callLocalAI(url, payload, token) {
  if (!url) {
    throw new Error('URL server AI locale non configurato');
  }

  const headers = {
    'Content-Type': 'application/json'
  };
  if (token) {
    headers.Authorization = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`AI locale error ${response.status}: ${text}`);
  }

  return response.json();
}

async function callOpenRouter(payload, apiKey) {
  if (!apiKey) {
    throw new Error('OpenRouter API key not configured');
  }
  if (!payload || !payload.model) {
    throw new Error('OpenRouter payload missing model');
  }

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
    'HTTP-Referer': 'https://teams.microsoft.com',
    'X-Title': 'Teams Caption Extractor'
  };

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload)
  });

  const responseText = await response.text();
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('OpenRouter authentication failed. Check API key.');
    }
    throw new Error(`OpenRouter ${response.status}: ${responseText}`);
  }

  try {
    return JSON.parse(responseText);
  } catch (error) {
    return { raw: responseText };
  }
}

async function fetchOpenRouterModels(apiKey) {
  const headers = {
    'Content-Type': 'application/json'
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const response = await fetch('https://openrouter.ai/api/v1/models', {
    method: 'GET',
    headers
  });

  const responseText = await response.text();
  if (!response.ok) {
    throw new Error(`OpenRouter models ${response.status}: ${responseText}`);
  }

  try {
    return JSON.parse(responseText);
  } catch (error) {
    throw new Error('Invalid OpenRouter models response');
  }
}

/**
 * Salva un record della trascrizione nella cronologia locale
 */
async function saveTranscriptRecord(record) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get('transcriptHistory', (result) => {
      const history = result.transcriptHistory || [];
      history.push(record);
      
      // Limita la cronologia a 100 elementi
      while (history.length > 100) {
        history.shift();
      }
      
      chrome.storage.local.set({ 'transcriptHistory': history }, () => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve(true);
        }
      });
    });
  });
}

/**
 * Carica la cronologia delle trascrizioni salvate
 */
async function loadSavedTranscripts() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get('transcriptHistory', (result) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        // Ordina per data decrescente (pi recenti prima)
        const history = result.transcriptHistory || [];
        history.sort((a, b) => new Date(b.date) - new Date(a.date));
        resolve(history);
      }
    });
  });
}

// Inizializzazione
chrome.runtime.onInstalled.addListener(() => {
  // Reset badge on install/update
  setBadgeStatus('inactive');

  // Configura l'estensione al primo avvio
  chrome.storage.local.get(['baseSavePath', 'transcriptHistory', 'autoSave', 'theme', 'groupBySpeaker', 'defaultCustomer', 'defaultProject', 'fileFormat'], (result) => {
    const defaults = {
      baseSavePath: result.baseSavePath || BASE_SAVE_PATH,
      transcriptHistory: result.transcriptHistory || [],
      autoSave: result.autoSave !== undefined ? result.autoSave : false,
      theme: result.theme || 'auto',
      groupBySpeaker: result.groupBySpeaker || false,
      defaultCustomer: result.defaultCustomer || '',
      defaultProject: result.defaultProject || '',
      fileFormat: result.fileFormat || 'html'
    };

    chrome.storage.local.set(defaults);
  });

  console.log('Teams Caption Extractor - Background script inizializzato v3.5.0');
});

// Also reset badge when browser starts (service worker wakes up)
setBadgeStatus('inactive');
