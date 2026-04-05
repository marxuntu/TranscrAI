// options.js - Settings management

document.addEventListener('DOMContentLoaded', () => {
  const rawPathInput = document.getElementById('rawPath');
  const processedPathInput = document.getElementById('processedPath');
  const changePromptInput = document.getElementById('changePrompt');
  const projectPromptInput = document.getElementById('projectPrompt');
  const productPromptInput = document.getElementById('productPrompt');
  const aiProviderSelect = document.getElementById('aiProvider');
  const aiServerUrlInput = document.getElementById('aiServerUrl');
  const aiServerTokenInput = document.getElementById('aiServerToken');
  const defaultCustomerInput = document.getElementById('defaultCustomer');
  const defaultProjectInput = document.getElementById('defaultProject');
  const archiveUrlInput = document.getElementById('archiveUrl');
  const autoActivateCheckbox = document.getElementById('autoActivateOnTeams');
  const autoExportCheckbox = document.getElementById('autoExportOnEnd');
  const autoSendCheckbox = document.getElementById('autoSendOnEnd');
  const autoExportFormatSelect = document.getElementById('autoExportFormat');
  const dockModeCheckbox = document.getElementById('dockMode');
  const dockRatioSelect = document.getElementById('dockRatio');
  const saveButton = document.getElementById('save');
  const saveSuccessMessage = document.getElementById('saveSuccess');

  loadSavedSettings();
  saveButton.addEventListener('click', saveSettings);

  function loadSavedSettings() {
    chrome.storage.local.get([
      'rawPath',
      'processedPath',
      'changePrompt',
      'projectPrompt',
      'productPrompt',
      'aiProvider',
      'aiServerUrl',
      'aiServerToken',
      'defaultCustomer',
      'defaultProject',
      'archiveUrl',
      'autoActivateOnTeams',
      'autoExportOnEnd',
      'autoSendOnEnd',
      'autoExportFormat',
      'dockMode',
      'dockRatio'
    ], (prefs) => {
      rawPathInput.value = prefs.rawPath || '';
      processedPathInput.value = prefs.processedPath || '';
      changePromptInput.value = prefs.changePrompt || '';
      projectPromptInput.value = prefs.projectPrompt || '';
      productPromptInput.value = prefs.productPrompt || '';
      aiProviderSelect.value = prefs.aiProvider || 'openrouter';
      aiServerUrlInput.value = prefs.aiServerUrl || '';
      aiServerTokenInput.value = prefs.aiServerToken || '';
      defaultCustomerInput.value = prefs.defaultCustomer || '';
      defaultProjectInput.value = prefs.defaultProject || '';
      archiveUrlInput.value = prefs.archiveUrl || '';
      autoActivateCheckbox.checked = prefs.autoActivateOnTeams !== undefined ? prefs.autoActivateOnTeams : true;
      autoExportCheckbox.checked = prefs.autoExportOnEnd !== undefined ? prefs.autoExportOnEnd : true;
      autoSendCheckbox.checked = prefs.autoSendOnEnd !== undefined ? prefs.autoSendOnEnd : true;
      autoExportFormatSelect.value = prefs.autoExportFormat || 'txt';
      dockModeCheckbox.checked = prefs.dockMode || false;
      dockRatioSelect.value = (prefs.dockRatio || 0.3).toString();
    });
  }

  function saveSettings() {
    const raw = rawPathInput.value.trim();
    const processed = processedPathInput.value.trim();
    const changePrompt = changePromptInput.value.trim();
    const projectPrompt = projectPromptInput.value.trim();
    const productPrompt = productPromptInput.value.trim();
    const aiProvider = aiProviderSelect.value;
    const aiServerUrl = aiServerUrlInput.value.trim();
    const aiServerToken = aiServerTokenInput.value.trim();
    const defaultCustomer = defaultCustomerInput.value.trim();
    const defaultProject = defaultProjectInput.value.trim();
    const archiveUrl = archiveUrlInput.value.trim();
    const autoActivateOnTeams = autoActivateCheckbox.checked;
    const autoExportOnEnd = autoExportCheckbox.checked;
    const autoSendOnEnd = autoSendCheckbox.checked;
    const autoExportFormat = autoExportFormatSelect.value;
    const dockMode = dockModeCheckbox.checked;
    const dockRatio = parseFloat(dockRatioSelect.value || '0.3');

    if (raw && !isValidWindowsPath(raw)) {
      showError(rawPathInput, 'Raw path does not look like a valid Windows path.');
      return;
    }

    if (processed && !isValidWindowsPath(processed)) {
      showError(processedPathInput, 'Processed path does not look like a valid Windows path.');
      return;
    }

    chrome.storage.local.set({
      rawPath,
      processedPath,
      changePrompt,
      projectPrompt,
      productPrompt,
      aiProvider,
      aiServerUrl,
      aiServerToken,
      defaultCustomer,
      defaultProject,
      archiveUrl,
      autoActivateOnTeams,
      autoExportOnEnd,
      autoSendOnEnd,
      autoExportFormat,
      dockMode,
      dockRatio: Number.isFinite(dockRatio) ? dockRatio : 0.3
    }, () => {
      saveSuccessMessage.style.display = 'block';
      setTimeout(() => {
        saveSuccessMessage.style.display = 'none';
      }, 2500);
    });
  }

  function isValidWindowsPath(path) {
    return /^([a-zA-Z]:\\|\\\\[^\\]+\\[^\\]+)([^<>:"/\\|?*]+\\)*[^<>:"/\\|?*]*$/.test(path);
  }

  function showError(inputElement, message) {
    const originalBorderColor = inputElement.style.borderColor;
    inputElement.style.borderColor = '#e11d48';
    alert(message);
    setTimeout(() => {
      inputElement.style.borderColor = originalBorderColor;
    }, 1000);
  }
});
