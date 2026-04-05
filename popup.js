document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.getElementById('toggleBtn');
  const minimizeBtn = document.getElementById('minimizeBtn');
  const saveBtn = document.getElementById('saveBtn');
  const chatGptBtn = document.getElementById('chatGptBtn');
  const forceExpandBtn = document.getElementById('forceExpandBtn');
  const statusEl = document.getElementById('status');
  const captionCountEl = document.getElementById('caption-count');
  const panelStateEl = document.getElementById('panel-state');
  const searchBoxEl = document.getElementById('search-box');
  const transcriptListEl = document.getElementById('transcript-list');
  const defaultCustomerInput = document.getElementById('default-customer');
  const defaultProjectInput = document.getElementById('default-project');
  const saveDefaultsBtn = document.getElementById('save-defaults');
  const defaultsSavedIndicator = document.getElementById('defaults-saved');
  const autoActivateCheckbox = document.getElementById('auto-activate');
  const autoExportCheckbox = document.getElementById('auto-export-end');
  const autoSendCheckbox = document.getElementById('auto-send-end');
  const autoExportFormatSelect = document.getElementById('auto-export-format');
  const dockModeCheckbox = document.getElementById('dock-mode');
  const dockRatioSelect = document.getElementById('dock-ratio');
  const saveSettingsBtn = document.getElementById('save-settings');
  const settingsSavedIndicator = document.getElementById('settings-saved');
  const openArchiveBtn = document.getElementById('open-archive');
  const historyBlock = document.getElementById('history-block');
  const recDotEl = document.getElementById('rec-dot');
  const recLabelEl = document.getElementById('rec-label');
  const openOptionsBtn = document.getElementById('open-options');

  const CONTENT_SCRIPTS = [
    'core.js',
    'dom-utils.js',
    'formatting-utils.js',
    'state-manager.js',
    'dom-scanner.js',
    'panel-ui-components.js',
    'panel-ui-renderers.js',
    'panel-ui-dialogs.js',
    'panel-ui-core.js',
    'caption-manager.js',
    'export-module.js',
    'screenshot-module.js',
    'notes-module.js',
    'chatgpt-module.js',
    'storage-module.js',
    'export-ai-core.js',
    'export-ai-dialog.js',
    'export-ai-mistral.js',
    'export-ai-html.js',
    'state-persistence-manager.js'
  ];

  function isTeamsUrl(url) {
    return !!url && (
      /teams\.(microsoft|live|office)\.com/i.test(url) ||
      /teams\.cloud\.microsoft/i.test(url)
    );
  }

  function injectContentScripts(tabId, onDone) {
    if (!chrome.scripting || !chrome.scripting.executeScript) {
      onDone(new Error('scripting API not available'));
      return;
    }

    chrome.scripting.executeScript({
      target: { tabId },
      files: CONTENT_SCRIPTS
    }, () => {
      if (chrome.runtime.lastError) {
        onDone(new Error(chrome.runtime.lastError.message));
        return;
      }
      onDone(null);
    });
  }

  function sendMessageToActiveTab(message, onSuccess, onError) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs || !tabs.length) {
        onError('No active tab');
        return;
      }

      const tab = tabs[0];
      if (!isTeamsUrl(tab.url)) {
        onError('Open Teams');
        return;
      }

      const trySend = (retry) => {
        chrome.tabs.sendMessage(tab.id, message, (response) => {
          if (chrome.runtime.lastError || !response) {
            const err = chrome.runtime.lastError ? chrome.runtime.lastError.message : '';
            if (!retry && err && (err.includes('Receiving end does not exist') || err.includes('Extension context invalidated'))) {
              injectContentScripts(tab.id, (injectError) => {
                if (injectError) {
                  onError('Extension not available');
                  return;
                }
                trySend(true);
              });
              return;
            }

            onError('Extension not available');
            return;
          }

          onSuccess(response);
        });
      };

      trySend(false);
    });
  }

  function setStatusPill(text, mode) {
    statusEl.textContent = text;
    if (mode === 'active') {
      statusEl.style.background = 'rgba(79, 82, 165, 0.12)';
      statusEl.style.color = '#3730a3';
    } else if (mode === 'error') {
      statusEl.style.background = '#fee2e2';
      statusEl.style.color = '#b91c1c';
    } else {
      statusEl.style.background = '#f3f4f6';
      statusEl.style.color = '#6b7280';
    }
  }

  function updateStatus() {
    sendMessageToActiveTab({ action: 'getStatus' }, (response) => {
      const count = response.captionsCount || 0;
      const uiCount = response.captionsCount || 0;
      const totalCount = response.totalCaptionsInStorage || uiCount;
      captionCountEl.textContent = `${uiCount} / ${totalCount}`;
      if (totalCount > uiCount) {
        captionCountEl.title = `Caption mostrate in UI / Totali salvate (${totalCount - uiCount} più in storage)`;
      }
      panelStateEl.textContent = response.isMinimized ? 'Minimized' : 'Open';

      if (response.status === 'active') {
        setStatusPill('Active', 'active');
        toggleBtn.textContent = 'Turn off';
      } else {
        setStatusPill('Inactive', 'idle');
        toggleBtn.textContent = 'Turn on';
      }

      minimizeBtn.textContent = response.isMinimized ? 'Expand panel' : 'Collapse panel';
      minimizeBtn.disabled = response.status !== 'active';
      forceExpandBtn.disabled = response.status !== 'active';
      saveBtn.disabled = response.status !== 'active' || count === 0;
      chatGptBtn.disabled = response.status !== 'active' || count === 0;

      // Update recording indicator
      if (response.status === 'active' && count > 0) {
        recDotEl.className = 'rec-active';
        recLabelEl.textContent = 'Recording';
        recLabelEl.style.color = '#dc2626';
        recLabelEl.style.fontWeight = '700';
      } else if (response.status === 'active') {
        recDotEl.className = '';
        recDotEl.style.background = '#f59e0b';
        recLabelEl.textContent = 'Waiting...';
        recLabelEl.style.color = '#d97706';
        recLabelEl.style.fontWeight = '600';
      } else {
        recDotEl.className = '';
        recDotEl.style.background = '#6b7280';
        recLabelEl.textContent = 'Off';
        recLabelEl.style.color = '#6b7280';
        recLabelEl.style.fontWeight = '400';
      }
    }, (errorMessage) => {
      setStatusPill(errorMessage, 'error');
      captionCountEl.textContent = '0 / 0';
      panelStateEl.textContent = '-';
      toggleBtn.textContent = 'Turn on';
      minimizeBtn.disabled = true;
      forceExpandBtn.disabled = true;
      saveBtn.disabled = true;
      chatGptBtn.disabled = true;
      recDotEl.className = '';
      recDotEl.style.background = '#6b7280';
      recLabelEl.textContent = 'Off';
      recLabelEl.style.color = '#6b7280';
      recLabelEl.style.fontWeight = '400';
    });
  }

  toggleBtn.addEventListener('click', () => {
    toggleBtn.disabled = true;
    sendMessageToActiveTab({ action: 'toggle' }, (response) => {
      toggleBtn.disabled = false;
      updateStatus();
    }, () => {
      toggleBtn.disabled = false;
    });
  });

  minimizeBtn.addEventListener('click', () => {
    minimizeBtn.disabled = true;
    sendMessageToActiveTab({ action: 'toggleMinimize' }, (response) => {
      minimizeBtn.disabled = false;
      minimizeBtn.textContent = response.isMinimized ? 'Expand panel' : 'Collapse panel';
      updateStatus();
    }, () => {
      minimizeBtn.disabled = false;
    });
  });

  forceExpandBtn.addEventListener('click', () => {
    forceExpandBtn.disabled = true;
    sendMessageToActiveTab({ action: 'forceExpandPanel' }, () => {
      forceExpandBtn.disabled = false;
      updateStatus();
    }, () => {
      forceExpandBtn.disabled = false;
    });
  });

  saveBtn.addEventListener('click', () => {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      chrome.tabs.sendMessage(tabs[0].id, { action: 'saveLocally' }, () => {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save transcript';
        updateStatus();
      });
    });
  });

  chatGptBtn.addEventListener('click', () => {
    chatGptBtn.disabled = true;
    chatGptBtn.textContent = 'Opening...';
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      chrome.tabs.sendMessage(tabs[0].id, { action: 'showChatGPTIntegration' }, () => {
        chatGptBtn.disabled = false;
        chatGptBtn.textContent = 'ChatGPT summary';
      });
    });
  });

  openArchiveBtn.addEventListener('click', () => {
    chrome.storage.local.get(['archiveUrl'], (result) => {
      const url = (result.archiveUrl || 'https://your-archive.vercel.app').trim();
      if (!url) return;
      chrome.tabs.create({ url });
    });
  });

  openOptionsBtn.addEventListener('click', () => {
    if (chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      chrome.tabs.create({ url: 'options.html' });
    }
  });

  saveDefaultsBtn.addEventListener('click', () => {
    const customer = defaultCustomerInput.value.trim();
    const project = defaultProjectInput.value.trim();

    chrome.storage.local.set({
      defaultCustomer: customer,
      defaultProject: project
    }, () => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        chrome.tabs.sendMessage(tabs[0].id, {
          action: 'updateCustomerProject',
          customer,
          project
        });
      });

      defaultsSavedIndicator.classList.add('visible');
      setTimeout(() => {
        defaultsSavedIndicator.classList.remove('visible');
      }, 2000);
    });
  });

  function loadSettings() {
    chrome.storage.local.get([
      'autoActivateOnTeams',
      'autoExportOnEnd',
      'autoSendOnEnd',
      'autoExportFormat',
      'dockMode',
      'dockRatio'
    ], (result) => {
      autoActivateCheckbox.checked = result.autoActivateOnTeams !== undefined ? result.autoActivateOnTeams : true;
      autoExportCheckbox.checked = result.autoExportOnEnd !== undefined ? result.autoExportOnEnd : true;
      autoSendCheckbox.checked = result.autoSendOnEnd !== undefined ? result.autoSendOnEnd : true;
      autoExportFormatSelect.value = result.autoExportFormat || 'txt';
      dockModeCheckbox.checked = result.dockMode || false;
      dockRatioSelect.value = (result.dockRatio || 0.3).toString();
    });
  }

  saveSettingsBtn.addEventListener('click', () => {
    const dockRatio = parseFloat(dockRatioSelect.value || '0.3');
    const settings = {
      autoActivateOnTeams: autoActivateCheckbox.checked,
      autoExportOnEnd: autoExportCheckbox.checked,
      autoSendOnEnd: autoSendCheckbox.checked,
      autoExportFormat: autoExportFormatSelect.value,
      dockMode: dockModeCheckbox.checked,
      dockRatio: Number.isFinite(dockRatio) ? dockRatio : 0.3
    };

    chrome.storage.local.set(settings, () => {
      sendMessageToActiveTab({
        action: 'updateSettings',
        settings: {
          dockMode: settings.dockMode,
          dockRatio: settings.dockRatio
        }
      }, () => {}, () => {});

      settingsSavedIndicator.classList.add('visible');
      setTimeout(() => {
        settingsSavedIndicator.classList.remove('visible');
      }, 2000);
    });
  });

  function loadTranscriptHistory() {
    if (!transcriptListEl) return;
    transcriptListEl.innerHTML = '<div class="loading">Loading transcripts...</div>';

    chrome.runtime.sendMessage({ action: 'loadTranscripts' }, (response) => {
      if (chrome.runtime.lastError || !response || !response.success) {
        transcriptListEl.innerHTML = '<div class="no-transcripts">Unable to load transcripts.</div>';
        return;
      }

      if (!response.transcripts || response.transcripts.length === 0) {
        transcriptListEl.innerHTML = '<div class="no-transcripts">No transcripts found.</div>';
        return;
      }

      renderTranscriptList(response.transcripts);
    });
  }

  function renderTranscriptList(transcripts) {
    transcriptListEl.innerHTML = '';

    transcripts.forEach((item) => {
      const container = document.createElement('div');
      container.className = 'transcript-item';
      container.addEventListener('click', () => {
        if (item.filePath) {
          chrome.runtime.sendMessage({
            action: 'openFile',
            path: item.filePath
          });
        }
      });

      const title = document.createElement('div');
      title.className = 'transcript-title';
      title.textContent = item.title || 'Transcript';

      const date = document.createElement('div');
      date.className = 'transcript-date';
      date.textContent = item.date || '';

      container.appendChild(title);
      container.appendChild(date);
      transcriptListEl.appendChild(container);
    });
  }

  if (searchBoxEl) {
    searchBoxEl.addEventListener('input', () => {
      const term = searchBoxEl.value.toLowerCase();
      chrome.runtime.sendMessage({ action: 'loadTranscripts' }, (response) => {
        if (!response || !response.success || !response.transcripts) return;
        const filtered = response.transcripts.filter(item =>
          (item.title || '').toLowerCase().includes(term) ||
          (item.date || '').toLowerCase().includes(term)
        );
        if (filtered.length === 0) {
          transcriptListEl.innerHTML = '<div class="no-transcripts">No transcripts found.</div>';
          return;
        }
        renderTranscriptList(filtered);
      });
    });
  }

  if (historyBlock) {
    historyBlock.addEventListener('toggle', () => {
      if (historyBlock.open) {
        loadTranscriptHistory();
      }
    });
  }

  loadSettings();
  updateStatus();
});
