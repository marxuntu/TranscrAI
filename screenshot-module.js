// modules/screenshot-module.js - SCREENSHOT WORKING GUARANTEED (v3.4.0)
console.log("Teams Caption Extractor - Screenshot Module GUARANTEED Loading...");

(function() {

/**
 * CATTURA SCREENSHOT CON METODI MULTIPLI E FALLBACK
 */
async function takeScreenshotGuaranteed() {
  try {
    console.log(" Starting guaranteed screenshot capture");
    TeamsCaption.DOMUtils.showNotification(' Capturing screenshot...', 'info');
    
    // STEP 1: Prepara la pagina per screenshot pulito
    const cleanupActions = await preparePageForScreenshot();
    const screenshotData = await captureScreenshotData({ allowDisplayMedia: true });
    
    // STEP 3: Ripristina la pagina
    await restorePageAfterScreenshot(cleanupActions);
    
    // STEP 4: Processa risultato
    if (screenshotData && screenshotData.startsWith('data:image/')) {
      await processSuccessfulScreenshot(screenshotData);
    } else {
      throw new Error('All screenshot methods failed');
    }
    
  } catch (error) {
    console.error(' Screenshot capture failed:', error);
    TeamsCaption.DOMUtils.showNotification(`Screenshot failed: ${error.message}`, 'error');
  }
}

async function takeScreenshotArea() {
  try {
    const area = await selectCaptureArea();
    if (!area) {
      TeamsCaption.DOMUtils.showNotification('Capture canceled', 'info');
      return;
    }

    TeamsCaption.DOMUtils.showNotification(' Capturing selected area...', 'info');
    const cleanupActions = await preparePageForScreenshot();
    let screenshotData = null;
    try {
      const methods = [
        { name: 'background', handler: () => captureViaBackgroundScript() }
      ];
      // Use ONLY getDisplayMedia for area capture (no tabs API - causes double prompt)
      if (navigator.mediaDevices?.getDisplayMedia) {
        methods.push({ name: 'display', handler: () => captureViaDisplayMedia() });
      }
      // REMOVED: chrome?.tabs?.captureVisibleTab - eliminates double prompt

      const errors = [];
      for (const [index, method] of methods.entries()) {
        try {
          console.log(` Trying area capture method ${index + 1}/${methods.length}`);
          screenshotData = await method.handler();
          if (screenshotData && screenshotData.startsWith('data:image/')) {
            break;
          }
        } catch (error) {
          const message = error?.message || 'Unknown error';
          errors.push(`${method.name}: ${message}`);
        }
      }

      if (!screenshotData || !screenshotData.startsWith('data:image/')) {
        const message = errors.length ? errors.join(' | ') : 'All screenshot methods failed';
        throw new Error(message);
      }
    } finally {
      await restorePageAfterScreenshot(cleanupActions);
    }

    if (!screenshotData || !screenshotData.startsWith('data:image/')) {
      throw new Error('All screenshot methods failed');
    }

    const croppedDataUrl = await cropDataUrlToArea(screenshotData, area);
    if (!croppedDataUrl) {
      throw new Error('Crop failed');
    }
    await processSuccessfulScreenshot(croppedDataUrl);
  } catch (error) {
    console.error(' Area screenshot failed:', error);
    TeamsCaption.DOMUtils.showNotification(`Area capture failed: ${error.message}`, 'error');
  }
}

async function captureScreenshotData(options = {}) {
  const allowDisplayMedia = options.allowDisplayMedia !== false;
  const skipCanvas = options.skipCanvas === true;
  const methods = [
    { name: 'background', handler: () => captureViaBackgroundScript() }
  ];

  // Use ONLY getDisplayMedia (no tabs API - causes double prompt)
  if (allowDisplayMedia && navigator.mediaDevices?.getDisplayMedia) {
    methods.push({ name: 'display', handler: () => captureViaDisplayMedia() });
  }
  // REMOVED: chrome?.tabs?.captureVisibleTab - eliminates double prompt

  if (!skipCanvas) {
    methods.push({ name: 'canvas', handler: () => captureViaCanvas() });
  }

  let screenshotData = null;
  let lastError = null;
  let firstError = null;
  const errorMessages = [];

  for (const [index, method] of methods.entries()) {
    try {
      console.log(` Trying capture method ${index + 1}/${methods.length}`);
      screenshotData = await method.handler();
      if (screenshotData && screenshotData.startsWith('data:image/')) {
        console.log(` Screenshot captured with method ${index + 1}`);
        return screenshotData;
      }
    } catch (error) {
      const message = error?.message || 'Unknown error';
      console.warn(` Method ${index + 1} failed:`, message);
      lastError = error;
      if (!firstError) firstError = error;
      errorMessages.push(`${method.name}: ${message}`);
    }
  }

  const fallbackMessage = errorMessages.length ? errorMessages.join(' | ') : (lastError?.message || 'All screenshot methods failed');
  throw new Error(fallbackMessage);
}

/**
 * PREPARA PAGINA PER SCREENSHOT PULITO
 */
async function preparePageForScreenshot() {
  console.log(" Preparing page for clean screenshot");
  
  const cleanupActions = {
    hiddenElements: [],
    modifiedStyles: []
  };
  
  try {
    // Nascondi il nostro pannello temporaneamente
    const panel = document.getElementById('teams-caption-extractor-panel');
    if (panel && !TeamsCaption.state.isMinimized) {
      cleanupActions.hiddenElements.push({
        element: panel,
        originalDisplay: panel.style.display
      });
      panel.style.display = 'none';
      console.log(" Panel hidden for screenshot");
    }
    
    // Nascondi notifiche e overlay
    const notificationSelectors = [
      '.teams-caption-notification',
      '.ms-ToastNotification',
      '.ui-toast',
      '[class*="notification"]',
      '[class*="toast"]'
    ];
    
    notificationSelectors.forEach(selector => {
      const elements = document.querySelectorAll(selector);
      elements.forEach(el => {
        cleanupActions.hiddenElements.push({
          element: el,
          originalDisplay: el.style.display
        });
        el.style.display = 'none';
      });
    });
    
    // Attendere che le modifiche CSS si applicano
    await new Promise(resolve => setTimeout(resolve, 300));
    
  } catch (error) {
    console.warn(" Error preparing page:", error);
  }
  
  return cleanupActions;
}

/**
 * RIPRISTINA PAGINA DOPO SCREENSHOT
 */
async function restorePageAfterScreenshot(cleanupActions) {
  console.log(" Restoring page after screenshot");

  try {
    // Ripristina elementi nascosti
    // CRITICAL FIX: Usa document.contains invece di document.body.contains
    // perché con hard dock, gli elementi sono dentro tcx-dock-host, non body
    cleanupActions.hiddenElements.forEach(({ element, originalDisplay }) => {
      if (element && document.contains(element)) {
        element.style.display = originalDisplay || 'flex';
      }
    });
    
    // Ripristina stili modificati
    cleanupActions.modifiedStyles.forEach(({ element, property, originalValue }) => {
      if (element && document.contains(element)) {
        element.style[property] = originalValue;
      }
    });
    
    console.log(" Page restored");
    
  } catch (error) {
    console.warn(" Error restoring page:", error);
  }
}

/**
 * METODO 1: CATTURA VIA BACKGROUND SCRIPT (PREFERITO)
 */
async function captureViaBackgroundScript() {
  console.log(" Method 1: Capturing via background script");
  
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ action: 'captureVisibleTab' }, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(`Background script error: ${chrome.runtime.lastError.message}`));
        return;
      }
      
      if (response && typeof response === 'string' && response.startsWith('data:image/')) {
        console.log(` Background capture success: ${Math.round(response.length / 1024)}KB`);
        resolve(response);
      } else if (response && response.error) {
        const details = Array.isArray(response.details) ? response.details.join(' | ') : response.details;
        const message = details ? `${response.error} (${details})` : response.error;
        reject(new Error(`Background script error: ${message}`));
      } else {
        reject(new Error('Invalid response from background script'));
      }
    });
  });
}

/**
 * METODO 2: CATTURA VIA TABS API DIRETTA
 */
async function captureViaTabsAPI() {
  console.log(" Method 2: Capturing via tabs API");
  
  if (!chrome.tabs || !chrome.tabs.captureVisibleTab) {
    throw new Error('Tabs API not available');
  }
  
  return new Promise((resolve, reject) => {
    chrome.tabs.captureVisibleTab(null, { format: 'png', quality: 90 }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        reject(new Error(`Tabs API error: ${chrome.runtime.lastError.message}`));
        return;
      }
      
      if (dataUrl && dataUrl.startsWith('data:image/')) {
        console.log(` Tabs API success: ${Math.round(dataUrl.length / 1024)}KB`);
        resolve(dataUrl);
      } else {
        reject(new Error('Tabs API returned invalid data'));
      }
    });
  });
}

/**
 * METODO 3: CATTURA VIA DISPLAY MEDIA API
 */
async function captureViaDisplayMedia() {
  console.log(" Method 3: Capturing via Display Media API");
  
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
    throw new Error('Display Media API not available');
  }
  
  try {
    // Richiedi cattura schermo
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        mediaSource: 'screen',
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      }
    });
    
    // Crea video element per catturare frame
    const video = document.createElement('video');
    video.srcObject = stream;
    video.style.position = 'absolute';
    video.style.top = '-9999px';
    video.style.left = '-9999px';
    document.body.appendChild(video);
    
    return new Promise((resolve, reject) => {
      video.onloadedmetadata = () => {
        video.play();
        
        setTimeout(() => {
          try {
            // Crea canvas per catturare frame
            const canvas = document.createElement('canvas');
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0);
            
            // Converte in data URL
            const dataUrl = canvas.toDataURL('image/png', 0.9);
            
            // Cleanup
            stream.getTracks().forEach(track => track.stop());
            try {
              if (video.parentNode && document.contains(video)) {
                video.parentNode.removeChild(video);
              }
            } catch (e) { /* ignore */ }
            
            if (dataUrl && dataUrl.startsWith('data:image/')) {
              console.log(` Display Media success: ${Math.round(dataUrl.length / 1024)}KB`);
              resolve(dataUrl);
            } else {
              reject(new Error('Failed to generate data URL from Display Media'));
            }
            
          } catch (error) {
            // Cleanup on error
            stream.getTracks().forEach(track => track.stop());
            try {
              if (video.parentNode && document.contains(video)) {
                video.parentNode.removeChild(video);
              }
            } catch (e) { /* ignore */ }
            reject(error);
          }
        }, 500); // Aspetta che il video sia pronto
      };
      
      video.onerror = () => {
        stream.getTracks().forEach(track => track.stop());
        try {
          if (video.parentNode && document.contains(video)) {
            video.parentNode.removeChild(video);
          }
        } catch (e) { /* ignore */ }
        reject(new Error('Video load error'));
      };
    });
    
  } catch (error) {
    throw new Error(`Display Media error: ${error.message}`);
  }
}

/**
 * METODO 4: CATTURA VIA CANVAS (FALLBACK)
 */
async function captureViaCanvas() {
  console.log(" Method 4: Capturing via Canvas (viewport only)");
  
  try {
    // Questo metodo cattura solo la viewport, non l'intera pagina
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    // Cattura contenuto viewport usando html2canvas-like approach
    const html2canvasLite = await loadHTML2CanvasLite();
    
    if (html2canvasLite) {
      const dataUrl = await html2canvasLite(document.body, {
        allowTaint: true,
        useCORS: true,
        scale: 0.5, // Ridotto per performance
        width: window.innerWidth,
        height: window.innerHeight
      });
      
      if (dataUrl && dataUrl.startsWith('data:image/')) {
        console.log(` Canvas capture success: ${Math.round(dataUrl.length / 1024)}KB`);
        return dataUrl;
      }
    }
    
    throw new Error('Canvas capture method not available');
    
  } catch (error) {
    throw new Error(`Canvas error: ${error.message}`);
  }
}

/**
 * CARICA HTML2CANVAS SE DISPONIBILE
 */
async function loadHTML2CanvasLite() {
  // Per ora ritorna null, ma potrebbe essere implementato
  // caricando dinamicamente html2canvas o implementando una versione lite
  return null;
}

async function selectCaptureArea() {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.id = 'tcx-capture-area-overlay';
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.zIndex = '2147483647';
    overlay.style.background = 'rgba(0, 0, 0, 0.1)';
    overlay.style.cursor = 'crosshair';
    overlay.style.userSelect = 'none';
    overlay.style.pointerEvents = 'auto';
    overlay.style.touchAction = 'none';
    overlay.tabIndex = 0;
    // CRITICAL FIX: Assicurati che l'overlay sia sopra tutto, incluso hard dock
    overlay.style.isolation = 'isolate';

    const box = document.createElement('div');
    box.style.position = 'absolute';
    box.style.border = '2px dashed #4a90e2';
    box.style.background = 'rgba(74, 144, 226, 0.15)';
    box.style.pointerEvents = 'none';
    overlay.appendChild(box);

    let startX = 0;
    let startY = 0;
    let dragging = false;

    const updateBox = (x, y) => {
      const left = Math.min(startX, x);
      const top = Math.min(startY, y);
      const width = Math.abs(startX - x);
      const height = Math.abs(startY - y);
      box.style.left = `${left}px`;
      box.style.top = `${top}px`;
      box.style.width = `${width}px`;
      box.style.height = `${height}px`;
    };

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        cleanup();
        resolve(null);
      }
    };

    const finalizeSelection = () => {
      if (!dragging) return;
      dragging = false;
      const rect = box.getBoundingClientRect();
      cleanup();
      if (rect.width < 8 || rect.height < 8) {
        resolve(null);
        return;
      }
      resolve({
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height
      });
    };

    const onPointerDown = (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      dragging = true;
      startX = event.clientX;
      startY = event.clientY;
      updateBox(startX, startY);
      if (overlay.setPointerCapture) {
        overlay.setPointerCapture(event.pointerId);
      }
    };

    const onPointerMove = (event) => {
      if (!dragging) return;
      event.preventDefault();
      event.stopPropagation();
      updateBox(event.clientX, event.clientY);
    };

    const onPointerUp = (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      if (overlay.releasePointerCapture) {
        try {
          overlay.releasePointerCapture(event.pointerId);
        } catch (error) {
          // Ignore release errors.
        }
      }
      finalizeSelection();
    };

    const onPointerCancel = (event) => {
      event.preventDefault();
      event.stopPropagation();
      cleanup();
      resolve(null);
    };

    const onContextMenu = (event) => {
      event.preventDefault();
      event.stopPropagation();
    };

    const cleanup = () => {
      document.removeEventListener('keydown', onKeyDown, true);
      overlay.removeEventListener('pointerdown', onPointerDown, true);
      overlay.removeEventListener('pointermove', onPointerMove, true);
      overlay.removeEventListener('pointerup', onPointerUp, true);
      overlay.removeEventListener('pointercancel', onPointerCancel, true);
      overlay.removeEventListener('contextmenu', onContextMenu, true);
      try {
        if (overlay.parentNode && document.contains(overlay)) {
          overlay.parentNode.removeChild(overlay);
        }
      } catch (e) { /* ignore */ }
    };

    // CRITICAL FIX: Aggiungi l'overlay a document.documentElement (html) invece di body
    // Questo garantisce che sia sopra tutto, incluso tcx-dock-root quando hard dock è attivo
    document.documentElement.appendChild(overlay);
    document.addEventListener('keydown', onKeyDown, true);
    overlay.addEventListener('pointerdown', onPointerDown, true);
    overlay.addEventListener('pointermove', onPointerMove, true);
    overlay.addEventListener('pointerup', onPointerUp, true);
    overlay.addEventListener('pointercancel', onPointerCancel, true);
    overlay.addEventListener('contextmenu', onContextMenu, true);
    overlay.focus({ preventScroll: true });
  });
}

async function cropDataUrlToArea(dataUrl, area) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scaleX = img.width / window.innerWidth;
      const scaleY = img.height / window.innerHeight;
      let sx = Math.round(area.x * scaleX);
      let sy = Math.round(area.y * scaleY);
      let sw = Math.round(area.width * scaleX);
      let sh = Math.round(area.height * scaleY);

      sx = Math.max(0, Math.min(sx, img.width - 1));
      sy = Math.max(0, Math.min(sy, img.height - 1));
      sw = Math.max(1, Math.min(sw, img.width - sx));
      sh = Math.max(1, Math.min(sh, img.height - sy));

      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas not available'));
        return;
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = dataUrl;
  });
}

/**
 * PROCESSA SCREENSHOT RIUSCITO
 */
async function processSuccessfulScreenshot(dataUrl) {
  try {
    console.log(" Processing successful screenshot");
    
    // Crea oggetto screenshot
    const newScreenshot = {
      dataUrl: dataUrl,
      timestamp: new Date().toISOString(),
      context: getScreenshotContext(),
      meetingTitle: TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle?.() || 'Teams Meeting',
      captureMethod: 'auto-detected',
      size: Math.round(dataUrl.length / 1024) // KB
    };
    
    console.log(" Adding screenshot to state");
    
    // Aggiungi allo stato
    const success = TeamsCaption.StateManager.addScreenshot(newScreenshot);
    if (success) {
      TeamsCaption.DOMUtils.showNotification(
        `Screenshot captured (${newScreenshot.size}KB)`,
        'success'
      );
      // CRITICAL FIX: Forza aggiornamento display con retry
      const updateDisplay = () => {
        if (TeamsCaption.PanelUI?.updateScreenshotsDisplay) {
          TeamsCaption.PanelUI.updateScreenshotsDisplay();
          console.log(" Screenshot display updated");
        } else {
          console.warn(" updateScreenshotsDisplay not available, retrying in 500ms");
          setTimeout(updateDisplay, 500);
        }
      };
      updateDisplay();
      // Trigger anche STATE_CHANGED per forzare re-render
      TeamsCaption.EventBus.publish('STATE_CHANGED', TeamsCaption.state);
    } else {
      TeamsCaption.DOMUtils.showNotification('Screenshot captured but failed to save', 'error');
    }
    
  } catch (error) {
    console.error(" Error processing screenshot:", error);
    TeamsCaption.DOMUtils.showNotification('Error processing screenshot', 'error');
  }
}

/**
 * OTTIENI CONTESTO SCREENSHOT
 */
function getScreenshotContext() {
  if (!TeamsCaption.state.captions || TeamsCaption.state.captions.length === 0) {
    return 'No captions available at screenshot time';
  }
  
  const recentCaptions = TeamsCaption.state.captions.slice(-3);
  return recentCaptions.map(c => `${c.speaker}: ${c.text.substring(0, 100)}`).join('\n');
}

function dataUrlToBlob(dataUrl) {
  if (!dataUrl || !dataUrl.includes(',')) {
    return null;
  }
  const parts = dataUrl.split(',');
  const header = parts[0] || '';
  const base64 = parts[1] || '';
  const match = header.match(/data:(.*?);base64/);
  const mime = match ? match[1] : 'image/png';
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function openDataUrlInNewTab(dataUrl) {
  const blob = dataUrlToBlob(dataUrl);
  if (!blob) return;
  try {
    const blobUrl = URL.createObjectURL(blob);
    const opened = window.open(blobUrl, '_blank');
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    return opened;
  } catch (error) {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'screenshot.png';
    link.target = '_blank';
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    try { link.remove(); } catch (e) { /* ignore */ }
  }
}

/**
 * MOSTRA PREVIEW SCREENSHOT
 */
function showScreenshotPreview(screenshots = null) {
  const screenshotsToShow = screenshots || TeamsCaption.state.screenshots;
  
  if (!screenshotsToShow || screenshotsToShow.length === 0) {
    TeamsCaption.DOMUtils.showNotification('No screenshots available', 'info');
    return;
  }

  if (TeamsCaption.PanelUI?.openScreensPreview) {
    if (screenshotsToShow.length === 1) {
      TeamsCaption.PanelUI.openScreensPreview(screenshotsToShow[0]);
    } else if (TeamsCaption.PanelUI.showScreensTab) {
      TeamsCaption.PanelUI.showScreensTab();
    }
    return;
  }
  
  console.log(" Opening screenshot preview");
  
  // Crea overlay modale
  const overlay = document.createElement('div');
  overlay.style.cssText = `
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
  
  // Container screenshots
  const container = document.createElement('div');
  container.style.cssText = `
    background-color: white;
    border-radius: 8px;
    padding: 20px;
    max-width: 90%;
    max-height: 90%;
    overflow: auto;
    position: relative;
  `;
  
  // Header
  const header = document.createElement('div');
  header.style.cssText = `
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 15px;
    border-bottom: 1px solid #eee;
    padding-bottom: 10px;
  `;
  
  const title = document.createElement('h3');
  title.textContent = `Screenshots (${screenshotsToShow.length})`;
  title.style.cssText = `
    margin: 0;
    color: #333;
    font-size: 18px;
  `;
  
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = 'Close';
  closeBtn.style.cssText = `
    background: #f1f5f9;
    border: 1px solid #d7dde5;
    font-size: 12px;
    cursor: pointer;
    color: #1f2937;
    padding: 6px 10px;
    border-radius: 6px;
    transition: background-color 0.2s;
  `;
  
  closeBtn.onmouseover = () => closeBtn.style.backgroundColor = '#e2e8f0';
  closeBtn.onmouseout = () => closeBtn.style.backgroundColor = '#f1f5f9';
  const closeOverlay = () => {
    try {
      if (overlay && document.body.contains(overlay)) {
        document.body.removeChild(overlay);
      }
    } catch (e) { /* ignore */ }
  };
  closeBtn.onclick = closeOverlay;
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      closeOverlay();
    }
  });
  
  header.appendChild(title);
  header.appendChild(closeBtn);
  
  // Grid screenshots
  const grid = document.createElement('div');
  grid.style.cssText = `
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 15px;
    margin-top: 10px;
  `;
  
  screenshotsToShow.forEach((screenshot, index) => {
    const item = document.createElement('div');
    item.style.cssText = `
      border: 1px solid #ddd;
      border-radius: 6px;
      overflow: hidden;
      transition: transform 0.2s;
      cursor: pointer;
    `;
    
    item.onmouseover = () => item.style.transform = 'scale(1.02)';
    item.onmouseout = () => item.style.transform = 'scale(1)';
    
    const img = document.createElement('img');
    img.src = screenshot.dataUrl;
    img.style.cssText = `
      width: 100%;
      height: auto;
      display: block;
    `;
    
    // Click per aprire full size
    img.onclick = (e) => {
      e.stopPropagation();
      openDataUrlInNewTab(screenshot.dataUrl);
    };
    
    const info = document.createElement('div');
    info.style.cssText = `
      padding: 10px;
      font-size: 12px;
      background-color: #f8f9fa;
      border-top: 1px solid #eee;
    `;
    
    const time = new Date(screenshot.timestamp).toLocaleString('it-IT');
    const size = screenshot.size ? `${screenshot.size}KB` : 'Unknown size';
    
    info.innerHTML = `
      <div style="font-weight: 600; margin-bottom: 4px;">Screenshot ${index + 1}</div>
      <div style="color: #666;">${time}</div>
      <div style="color: #888; font-size: 11px;">${size}</div>
    `;
    
    item.appendChild(img);
    item.appendChild(info);
    grid.appendChild(item);
  });
  
  container.appendChild(header);
  container.appendChild(grid);
  overlay.appendChild(container);
  
  document.body.appendChild(overlay);
  
  // Helper per chiusura sicura
  const safeClose = () => {
    try {
      if (overlay && document.body.contains(overlay)) {
        document.body.removeChild(overlay);
      }
    } catch (e) { /* ignore */ }
  };

  // Chiudi con ESC
  const escHandler = (e) => {
    if (e.key === 'Escape') {
      safeClose();
      document.removeEventListener('keydown', escHandler);
    }
  };
  document.addEventListener('keydown', escHandler);

  // Chiudi cliccando fuori
  overlay.onclick = (e) => {
    if (e.target === overlay) {
      safeClose();
    }
  };
}

/**
 * SAVE SCREENSHOTS TO DISK
 */
async function saveScreenshots(screenshots = null) {
  const screenshotsToSave = screenshots || TeamsCaption.state.screenshots || [];
  if (!screenshotsToSave || screenshotsToSave.length === 0) {
    TeamsCaption.DOMUtils.showNotification('No screenshots to save', 'info');
    return;
  }

  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({
      action: 'saveScreenshots',
      data: {
        title: TeamsCaption.state.customMeetingTitle || TeamsCaption.getMeetingTitle?.() || 'Meeting',
        customer: TeamsCaption.state.customerInfo || '',
        project: TeamsCaption.state.projectInfo || '',
        screenshots: screenshotsToSave
      }
    }, (response) => {
      if (chrome.runtime.lastError) {
        TeamsCaption.DOMUtils.showNotification('Screenshot save failed', 'error');
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (!response || !response.success) {
        TeamsCaption.DOMUtils.showNotification(response?.error || 'Screenshot save failed', 'error');
        reject(new Error(response?.error || 'Save failed'));
        return;
      }
      const hasCount = Number.isFinite(response.savedCount);
      const count = hasCount ? response.savedCount : screenshotsToSave.length;
      if (!count) {
        TeamsCaption.DOMUtils.showNotification('No screenshots were saved', 'error');
        reject(new Error('No screenshots were saved'));
        return;
      }
      TeamsCaption.DOMUtils.showNotification(`Saved ${count} screenshot${count === 1 ? '' : 's'}`, 'success');
      resolve(response.files || []);
    });
  });
}

/**
 * SCREENSHOT AREA VIDEO (SPECIALIZZATO)
 */
async function takeVideoScreenshot() {
  try {
    console.log(" Capturing video area screenshot");
    
    // Cerca elementi video di Teams
    const videoSelectors = [
      '[data-tid="video-container"]',
      '.video-tile',
      '[data-tid="call-video-stream"]',
      '.calling-screen',
      '.ms-Grid-row.video-container',
      '.ts-calling-video-tile',
      'video'
    ];
    
    let videoElement = null;
    for (const selector of videoSelectors) {
      videoElement = document.querySelector(selector);
      if (videoElement) {
        console.log(` Found video element: ${selector}`);
        break;
      }
    }
    
    if (videoElement) {
      // Scorri verso video per centrarlo
      videoElement.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'center', 
        inline: 'center' 
      });
      
      // Aspetta scroll e cattura
      setTimeout(() => {
        takeScreenshotGuaranteed();
      }, 1000);
    } else {
      console.log(" No video element found, taking regular screenshot");
      takeScreenshotGuaranteed();
    }
    
  } catch (error) {
    console.error(' Video screenshot error:', error);
    // Fallback a screenshot normale
    takeScreenshotGuaranteed();
  }
}

// API PUBBLICA
const ScreenshotModule = {
  takeScreenshot: takeScreenshotGuaranteed,
  takeScreenshotArea,
  takeVideoScreenshot,
  showScreenshotPreview,
  openScreenshotInTab(screenshot) {
    if (screenshot?.dataUrl) {
      openDataUrlInNewTab(screenshot.dataUrl);
    }
  },
  saveScreenshots,
  getScreenshotContext,
  
  // Metodi diretti per test
  captureViaBackgroundScript,
  captureViaTabsAPI,
  captureViaDisplayMedia,
  
  // Utility
  getScreenshotCount() {
    return TeamsCaption.state.screenshots?.length || 0;
  },
  
  clearScreenshots() {
    TeamsCaption.state.screenshots = [];
    TeamsCaption.DOMUtils.showNotification('Screenshots cleared', 'info');
    if (TeamsCaption.PanelUI?.updateScreenshotsDisplay) {
      TeamsCaption.PanelUI.updateScreenshotsDisplay();
    }
  }
};

// Esponi globalmente
TeamsCaption.ScreenshotModule = ScreenshotModule;

// Event listeners
TeamsCaption.EventBus.subscribe('TAKE_SCREENSHOT', () => {
  takeScreenshotGuaranteed();
});

TeamsCaption.EventBus.subscribe('TAKE_SCREENSHOT_AREA', () => {
  takeScreenshotArea();
});

TeamsCaption.EventBus.subscribe('TAKE_VIDEO_SCREENSHOT', () => {
  takeVideoScreenshot();
});

TeamsCaption.EventBus.subscribe('SHOW_SCREENSHOT_PREVIEW', () => {
  showScreenshotPreview();
});

// Inizializzazione
TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
  console.log(" Screenshot Module GUARANTEED Initialized (v3.4.0)");
});

// Debug API
window.ScreenshotDebug = {
  capture: () => takeScreenshotGuaranteed(),
  captureArea: () => takeScreenshotArea(),
  captureVideo: () => takeVideoScreenshot(),
  preview: () => showScreenshotPreview(),
  count: () => ScreenshotModule.getScreenshotCount(),
  clear: () => ScreenshotModule.clearScreenshots(),
  methods: {
    background: () => captureViaBackgroundScript(),
    tabs: () => captureViaTabsAPI(),
    display: () => captureViaDisplayMedia()
  }
};

console.log(" Screenshot Module GUARANTEED loaded - Multiple capture methods with automatic fallback");

})();
