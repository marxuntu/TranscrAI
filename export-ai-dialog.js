console.log("Teams Caption Extractor - Export AI Dialog Module v2.1.0 Loading...");
(function() {
  if (!window.TeamsCaption?.ExportAIModule) {
    console.error("Export AI Dialog: Missing ExportAIModule namespace");
    return;
  }

  /**
   * HELPER: Safely remove overlay from body
   * Prevents errors during Teams teardown
   */
  function safeRemoveOverlay(overlay) {
    try {
      if (overlay && document.body.contains(overlay)) {
        safeRemoveOverlay(overlay);
      }
    } catch (e) {
      try { overlay?.remove?.(); } catch (e2) { /* ignore */ }
    }
  }

  // ========================================
  // DEFAULT PROMPT TEMPLATES
  // ========================================
  const DEFAULT_PROMPTS = {
    change: {
      name: "Change Management",
      description: "Stakeholder analysis, resistance management, adoption strategies",
      template: `{languageInstruction} {focusInstruction}

Analyze this Microsoft Teams meeting transcript from a Change Management perspective.

Focus on:
- Stakeholders: roles, influence, alignment, concerns.
- Resistance: objections, blockers, risks, mitigation.
- Adoption: training, enablement, comms, rollout approach.
- Decisions: what was approved or rejected and why.
- Next steps: concrete actions, owners, timing.

{meetingInfo}

{contentSections}

Provide the analysis in this exact format:

## SUMMARY
[Executive summary in 2-3 sentences focused on change management]

## HIGHLIGHTS
- Stakeholder: [Key stakeholders and alignment]
- Resistance: [Main resistance points]
- Adoption: [Adoption strategies discussed]
- Decision: [Most relevant decision]

## TODO
- Communication: [Action with owner and timing]
- Training: [Action with owner and timing]
- Risk Mitigation: [Action with owner and timing]

## EMAIL_CONTENT
[Follow-up email draft with bullet action list and owners]

## EXTENDED_SUMMARY
[Detailed change management analysis: stakeholder mapping, resistance analysis, adoption roadmap, communication plan]

## NOTES
[Recommendations for change management, risks, follow-ups]`
    },

    project: {
      name: "Project Management",
      description: "Milestones, risks, decisions, action items with owners",
      template: `{languageInstruction} {focusInstruction}

Analyze this Microsoft Teams meeting transcript from a Project Management perspective.

Focus on:
- Milestones and deliverables discussed.
- Risks, blockers, and dependencies.
- Decisions and rationale.
- Resource allocation and ownership.
- Timeline updates and next steps.

{meetingInfo}

{contentSections}

Provide the analysis in this exact format:

## SUMMARY
[Executive summary in 2-3 sentences focused on project management]

## HIGHLIGHTS
- Key Milestone: [Most important milestone]
- Critical Decision: [Most important decision]
- Risks/Blockers: [Top risks or blockers]
- Timeline Update: [What changed]

## TODO
- Project Tasks: [Specific tasks with owner and due date]
- Risk Mitigation: [Mitigation actions with owner]
- Stakeholder Actions: [Stakeholder actions with owner]

## EMAIL_CONTENT
[Follow-up email with summary + action items]

## EXTENDED_SUMMARY
[Detailed project management analysis: milestone timeline, resource planning, risk assessment, decision impact]

## NOTES
[Recommendations for project management, next steps, critical paths]`
    },

    product: {
      name: "Product Management",
      description: "User requirements, roadmap elements, feature prioritization",
      template: `{languageInstruction} {focusInstruction}

Analyze this Microsoft Teams meeting transcript from a Product Management perspective.

Focus on:
- User requirements and pain points.
- Feature prioritization and trade-offs.
- Roadmap updates and scope changes.
- Market or competitive insights.
- UX decisions and validation needs.

{meetingInfo}

{contentSections}

Provide the analysis in this exact format:

## SUMMARY
[Executive summary in 2-3 sentences focused on product management]

## HIGHLIGHTS
- User Need: [Primary user need]
- Feature Priority: [Top priority feature]
- Market Insight: [Most relevant market insight]
- UX Decision: [Key UX decision]

## TODO
- Feature Development: [Actions with owner and timing]
- User Research: [Actions with owner and timing]
- Roadmap Update: [Updates with owner and timing]

## EMAIL_CONTENT
[Follow-up email draft with action items]

## EXTENDED_SUMMARY
[Detailed product management analysis: user journey, feature impact, market positioning, roadmap implications]

## NOTES
[Recommendations for product management, user feedback, market opportunities]`
    }
  };

  // ========================================
  // CUSTOM PROMPT STORAGE
  // ========================================
  function getCustomPrompts() {
    const stored = localStorage.getItem('teams-caption-custom-prompts');
    return stored ? JSON.parse(stored) : {};
  }

  function saveCustomPrompts(prompts) {
    localStorage.setItem('teams-caption-custom-prompts', JSON.stringify(prompts));
  }

  function getPromptTemplate(type) {
    const customPrompts = getCustomPrompts();
    return customPrompts[type] || DEFAULT_PROMPTS[type];
  }

  // ========================================
  // MAIN CONFIG DIALOG
  // ========================================
  function showAnalysisDialog() {
    return new Promise((resolve) => {
      const overlay = createDialogOverlay();
      const dialog = createConfigurationDialog();

      let selectedLang = 'en';
      let selectedType = null;

      setupLanguageButtons(dialog, (lang) => {
        selectedLang = lang;
        updateSelectedInfo(dialog, selectedLang, selectedType);
      });

      setupAnalysisButtons(dialog, async (type) => {
        selectedType = type;

        const promptConfig = await showPromptEditDialog(type, selectedLang);
        if (promptConfig) {
          safeRemoveOverlay(overlay);
          resolve({
            type: selectedType,
            language: selectedLang,
            customPrompt: promptConfig.prompt,
            useCustomPrompt: promptConfig.useCustom
          });
        }
      });

      setupSettingsButton(dialog, () => {
        showSettingsDialog();
      });

      setupCancelButton(dialog, () => {
        safeRemoveOverlay(overlay);
        resolve(null);
      });

      overlay.appendChild(dialog);
      document.body.appendChild(overlay);

      const englishBtn = dialog.querySelector('.lang-btn[data-lang="en"]');
      if (englishBtn) englishBtn.click();
    });
  }

  // ========================================
  // PROMPT EDIT DIALOG
  // ========================================
  function showPromptEditDialog(analysisType, language) {
    return new Promise((resolve) => {
      const overlay = createDialogOverlay();
      const dialog = createPromptEditDialog(analysisType, language);

      const promptTemplate = getPromptTemplate(analysisType);
      const textarea = dialog.querySelector('#prompt-textarea');
      textarea.value = promptTemplate.template;

      dialog.querySelector('#use-standard-btn').addEventListener('click', () => {
        safeRemoveOverlay(overlay);
        resolve({ prompt: promptTemplate.template, useCustom: false });
      });

      dialog.querySelector('#use-custom-btn').addEventListener('click', () => {
        const customPrompt = textarea.value.trim();
        if (customPrompt) {
          safeRemoveOverlay(overlay);
          resolve({ prompt: customPrompt, useCustom: true });
        }
      });

      dialog.querySelector('#cancel-prompt-btn').addEventListener('click', () => {
        safeRemoveOverlay(overlay);
        resolve(null);
      });

      dialog.querySelector('#save-template-btn').addEventListener('click', () => {
        saveAsTemplate(analysisType, textarea.value.trim());
        showToast('Template saved');
      });

      overlay.appendChild(dialog);
      document.body.appendChild(overlay);
    });
  }

  // ========================================
  // SETTINGS DIALOG
  // ========================================
  function showSettingsDialog() {
    const overlay = createDialogOverlay();
    const dialog = createSettingsDialog();

    setupSettingsHandlers(dialog);

    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    dialog.querySelector('#close-settings-btn').addEventListener('click', () => {
      safeRemoveOverlay(overlay);
    });
  }

  // ========================================
  // UI HELPERS
  // ========================================
  function ensureDialogScrollbarStyles() {
    if (document.getElementById('tcx-dialog-scrollbar-styles')) return;
    const style = document.createElement('style');
    style.id = 'tcx-dialog-scrollbar-styles';
    style.textContent = `
      .tcx-export-dialog::-webkit-scrollbar {
        width: 8px;
        height: 8px;
      }
      .tcx-export-dialog::-webkit-scrollbar-track {
        background: rgba(0, 0, 0, 0.05);
        border-radius: 4px;
      }
      .tcx-export-dialog::-webkit-scrollbar-thumb {
        background: linear-gradient(180deg, #94a3b8 0%, #64748b 100%);
        border-radius: 4px;
        border: 2px solid transparent;
        background-clip: padding-box;
      }
      .tcx-export-dialog::-webkit-scrollbar-thumb:hover {
        background: linear-gradient(180deg, #64748b 0%, #475569 100%);
        border: 2px solid transparent;
        background-clip: padding-box;
      }
      .tcx-export-dialog textarea::-webkit-scrollbar {
        width: 6px;
      }
      .tcx-export-dialog textarea::-webkit-scrollbar-track {
        background: rgba(0, 0, 0, 0.03);
        border-radius: 3px;
      }
      .tcx-export-dialog textarea::-webkit-scrollbar-thumb {
        background: #94a3b8;
        border-radius: 3px;
      }
      .tcx-export-dialog textarea::-webkit-scrollbar-thumb:hover {
        background: #64748b;
      }
    `;
    document.head.appendChild(style);
  }

  function createDialogOverlay() {
    ensureDialogScrollbarStyles();
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      background: rgba(0,0,0,0.8); z-index: 999999; display: flex;
      align-items: center; justify-content: center; padding: 20px;
    `;
    return overlay;
  }

  function createConfigurationDialog() {
    const dialog = document.createElement('div');
    dialog.style.cssText = `
      background: white; padding: 30px; border-radius: 12px;
      max-width: 700px; width: 100%; box-shadow: 0 8px 32px rgba(0,0,0,0.2);
    `;

    dialog.innerHTML = `
      <h3 style="margin: 0 0 25px 0; color: #333; text-align: center; font-size: 22px;">
        AI Export Configuration
      </h3>

      <div style="margin-bottom: 25px; padding: 20px; background: #f0f4ff; border-radius: 8px; border: 2px solid #4a90e2;">
        <label style="display: block; margin-bottom: 12px; font-weight: 700; font-size: 16px; color: #2c5aa0;">
          Output Language:
        </label>
        <div style="display: flex; gap: 15px; justify-content: center;">
          <button class="lang-btn" data-lang="it" style="padding: 15px 25px; border: 3px solid #4a90e2; background: #e3f2fd; border-radius: 8px; cursor: pointer; font-size: 16px; font-weight: 600; transition: all 0.2s ease; min-width: 120px;">
            Italian
          </button>
          <button class="lang-btn" data-lang="en" style="padding: 15px 25px; border: 3px solid #ddd; background: #f5f5f5; border-radius: 8px; cursor: pointer; font-size: 16px; font-weight: 600; transition: all 0.2s ease; min-width: 120px;">
            English
          </button>
        </div>
      </div>

      <div style="margin-bottom: 25px;">
        <label style="display: block; margin-bottom: 12px; font-weight: 600; font-size: 16px;">
          Analysis Type:
        </label>
        <div style="display: grid; gap: 12px;">

          <button class="analysis-btn" data-type="change" style="padding: 15px; border: 2px solid #f39c12; background: #fff3cd; border-radius: 8px; cursor: pointer; text-align: left; transition: all 0.2s ease;">
            <strong style="font-size: 16px;">Change Management</strong><br>
            <small style="color: #666; font-size: 14px;">Stakeholder analysis, resistance management, adoption strategies</small>
          </button>

          <button class="analysis-btn" data-type="project" style="padding: 15px; border: 2px solid #3498db; background: #e3f2fd; border-radius: 8px; cursor: pointer; text-align: left; transition: all 0.2s ease;">
            <strong style="font-size: 16px;">Project Management</strong><br>
            <small style="color: #666; font-size: 14px;">Milestones, risks, decisions, action items with owners</small>
          </button>

          <button class="analysis-btn" data-type="product" style="padding: 15px; border: 2px solid #e91e63; background: #fce4ec; border-radius: 8px; cursor: pointer; text-align: left; transition: all 0.2s ease;">
            <strong style="font-size: 16px;">Product Management</strong><br>
            <small style="color: #666; font-size: 14px;">User requirements, roadmap elements, feature prioritization</small>
          </button>

        </div>
      </div>

      <div style="text-align: center; margin-top: 25px; display: flex; justify-content: space-between; align-items: center;">
        <button id="settings-btn" style="padding: 12px 24px; background: #6c757d; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 14px;">
          Settings
        </button>
        <div>
          <button id="cancel-btn" style="padding: 12px 24px; background: #999; color: white; border: none; border-radius: 6px; margin-right: 15px; cursor: pointer; font-size: 14px;">
            Cancel
          </button>
          <span id="selected-info" style="font-size: 14px; color: #666; font-style: italic;">
            Select language and analysis type to continue
          </span>
        </div>
      </div>
    `;

    return dialog;
  }

  function createPromptEditDialog(analysisType, language) {
    const promptTemplate = getPromptTemplate(analysisType);
    const dialog = document.createElement('div');
    dialog.className = 'tcx-export-dialog';

    dialog.style.cssText = `
      background: white; padding: 30px; border-radius: 12px;
      max-width: 900px; width: 100%; max-height: 90vh; overflow-y: auto;
      box-shadow: 0 8px 32px rgba(0,0,0,0.2);
    `;

    dialog.innerHTML = `
      <h3 style="margin: 0 0 20px 0; color: #333; text-align: center; font-size: 20px;">
        Prompt Editor: ${promptTemplate.name}
      </h3>

      <div style="margin-bottom: 20px; padding: 15px; background: #f8f9fa; border-radius: 8px; border-left: 4px solid #007bff;">
        <strong>Description:</strong> ${promptTemplate.description}<br>
        <strong>Language:</strong> ${language === 'it' ? 'Italian' : 'English'}<br>
        <strong>Tip:</strong> Keep the section headers (## SUMMARY, ## HIGHLIGHTS, ## TODO, ## EMAIL_CONTENT, ## EXTENDED_SUMMARY, ## NOTES).
      </div>

      <div style="margin-bottom: 20px;">
        <label style="display: block; margin-bottom: 8px; font-weight: 600; color: #495057;">
          Prompt template
        </label>
        <textarea id="prompt-textarea" style="width: 100%; height: 400px; padding: 15px; border: 2px solid #dee2e6; border-radius: 8px; font-family: 'Courier New', monospace; font-size: 13px; line-height: 1.4; resize: vertical;" placeholder="Enter your custom prompt template..."></textarea>
      </div>

      <div style="margin-bottom: 20px; padding: 15px; background: #fff3cd; border-radius: 8px; border-left: 4px solid #ffc107;">
        <strong>Available Variables:</strong><br>
        <code>{languageInstruction}</code> - Language instruction<br>
        <code>{focusInstruction}</code> - Focus area instruction<br>
        <code>{meetingInfo}</code> - Meeting metadata<br>
        <code>{contentSections}</code> - Transcript and marked content
      </div>

      <div style="text-align: center; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
        <button id="save-template-btn" style="padding: 10px 20px; background: #28a745; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 14px;">
          Save Template
        </button>
        <div>
          <button id="cancel-prompt-btn" style="padding: 12px 24px; background: #6c757d; color: white; border: none; border-radius: 6px; margin-right: 10px; cursor: pointer; font-size: 14px;">
            Cancel
          </button>
          <button id="use-standard-btn" style="padding: 12px 24px; background: #17a2b8; color: white; border: none; border-radius: 6px; margin-right: 10px; cursor: pointer; font-size: 14px;">
            Use Default
          </button>
          <button id="use-custom-btn" style="padding: 12px 24px; background: #007bff; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 14px;">
            Use Custom
          </button>
        </div>
      </div>
    `;

    return dialog;
  }

  function createSettingsDialog() {
    const dialog = document.createElement('div');
    dialog.className = 'tcx-export-dialog';
    dialog.style.cssText = `
      background: white; padding: 30px; border-radius: 12px;
      max-width: 800px; width: 100%; max-height: 80vh; overflow-y: auto;
      box-shadow: 0 8px 32px rgba(0,0,0,0.2);
    `;

    const customPrompts = getCustomPrompts();

    dialog.innerHTML = `
      <h3 style="margin: 0 0 25px 0; color: #333; text-align: center; font-size: 22px;">
        Prompt Template Settings
      </h3>

      <div style="margin-bottom: 25px;">
        <h4 style="color: #495057; margin-bottom: 15px;">Standard Templates</h4>
        ${Object.entries(DEFAULT_PROMPTS).map(([key, prompt]) => `
          <div style="margin-bottom: 15px; padding: 15px; background: #f8f9fa; border-radius: 8px; border-left: 4px solid #007bff;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div>
                <strong>${prompt.name}</strong><br>
                <small style="color: #6c757d;">${prompt.description}</small>
              </div>
              <button class="edit-template-btn" data-type="${key}" style="padding: 8px 16px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 12px;">
                Edit
              </button>
            </div>
          </div>
        `).join('')}
      </div>

      ${Object.keys(customPrompts).length > 0 ? `
        <div style="margin-bottom: 25px;">
          <h4 style="color: #495057; margin-bottom: 15px;">Custom Templates</h4>
          ${Object.entries(customPrompts).map(([key, prompt]) => `
            <div style="margin-bottom: 15px; padding: 15px; background: #fff3cd; border-radius: 8px; border-left: 4px solid #ffc107;">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <div>
                  <strong>${prompt.name}</strong><br>
                  <small style="color: #6c757d;">${prompt.description}</small><br>
                  <small style="color: #28a745;">Custom Template</small>
                </div>
                <div>
                  <button class="edit-custom-btn" data-type="${key}" style="padding: 6px 12px; background: #ffc107; color: #212529; border: none; border-radius: 4px; cursor: pointer; font-size: 12px; margin-right: 5px;">
                    Edit
                  </button>
                  <button class="reset-template-btn" data-type="${key}" style="padding: 6px 12px; background: #dc3545; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 12px;">
                    Reset
                  </button>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <div style="text-align: center;">
        <button id="close-settings-btn" style="padding: 12px 24px; background: #6c757d; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 14px;">
          Close
        </button>
      </div>
    `;

    return dialog;
  }

  // ========================================
  // EVENT HANDLERS
  // ========================================
  function setupLanguageButtons(dialog, onLanguageSelect) {
    dialog.querySelectorAll('.lang-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        dialog.querySelectorAll('.lang-btn').forEach(b => {
          b.style.border = '3px solid #ddd';
          b.style.background = '#f5f5f5';
        });
        btn.style.border = '3px solid #4a90e2';
        btn.style.background = '#e3f2fd';
        onLanguageSelect(btn.getAttribute('data-lang'));
      });
    });
  }

  function setupAnalysisButtons(dialog, onAnalysisSelect) {
    dialog.querySelectorAll('.analysis-btn').forEach(btn => {
      btn.addEventListener('mouseover', () => {
        btn.style.transform = 'scale(1.02)';
        btn.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
      });
      btn.addEventListener('mouseout', () => {
        btn.style.transform = 'scale(1)';
        btn.style.boxShadow = 'none';
      });
      btn.addEventListener('click', () => {
        onAnalysisSelect(btn.getAttribute('data-type'));
      });
    });
  }

  function setupSettingsButton(dialog, onSettingsClick) {
    const settingsBtn = dialog.querySelector('#settings-btn');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', onSettingsClick);
    }
  }

  function setupCancelButton(dialog, onCancel) {
    const cancelBtn = dialog.querySelector('#cancel-btn');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', onCancel);
    }
  }

  function setupSettingsHandlers(dialog) {
    dialog.querySelectorAll('.edit-template-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const type = btn.getAttribute('data-type');
        editTemplateInline(type);
      });
    });

    dialog.querySelectorAll('.edit-custom-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const type = btn.getAttribute('data-type');
        editCustomTemplateInline(type);
      });
    });

    dialog.querySelectorAll('.reset-template-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const type = btn.getAttribute('data-type');
        resetTemplate(type);
      });
    });
  }

  function updateSelectedInfo(dialog, selectedLang) {
    const info = dialog.querySelector('#selected-info');
    if (info) {
      const langText = selectedLang === 'it' ? 'Italian' : 'English';
      info.textContent = `Language: ${langText}. Select analysis type to continue.`;
      info.style.color = '#4a90e2';
      info.style.fontWeight = '600';
    }
  }

  // ========================================
  // TEMPLATE MANAGEMENT
  // ========================================
  function saveAsTemplate(type, promptText) {
    const customPrompts = getCustomPrompts();
    const originalTemplate = DEFAULT_PROMPTS[type];

    customPrompts[type] = {
      name: originalTemplate.name,
      description: `${originalTemplate.description} (Custom)`,
      template: promptText
    };

    saveCustomPrompts(customPrompts);
  }

  function editTemplateInline(type) {
    const prompt = getPromptTemplate(type);
    const newTemplate = window.prompt(`Edit template for ${prompt.name}:`, prompt.template);
    if (newTemplate && newTemplate.trim()) {
      saveAsTemplate(type, newTemplate.trim());
      showToast('Template saved');
    }
  }

  function editCustomTemplateInline(type) {
    const customPrompts = getCustomPrompts();
    const prompt = customPrompts[type];
    const newTemplate = window.prompt(`Edit custom template for ${prompt.name}:`, prompt.template);
    if (newTemplate && newTemplate.trim()) {
      prompt.template = newTemplate.trim();
      saveCustomPrompts(customPrompts);
      showToast('Custom template updated');
    }
  }

  function resetTemplate(type) {
    if (confirm(`Reset "${getPromptTemplate(type).name}" to default template?`)) {
      const customPrompts = getCustomPrompts();
      delete customPrompts[type];
      saveCustomPrompts(customPrompts);
      showToast('Template reset to default');

      setTimeout(() => {
        const overlay = document.querySelector('div[style*="position: fixed"]');
        if (overlay) {
          safeRemoveOverlay(overlay);
          showSettingsDialog();
        }
      }, 500);
    }
  }

  // ========================================
  // UTILITIES
  // ========================================
  function showToast(message) {
    const toast = document.createElement('div');
    toast.style.cssText = `
      position: fixed; top: 20px; right: 20px; background: #28a745; color: white;
      padding: 12px 20px; border-radius: 8px; z-index: 999999; font-size: 14px;
      box-shadow: 0 4px 6px rgba(0,0,0,0.1);
    `;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => {
      try {
        if (toast.parentNode && document.body.contains(toast)) {
          document.body.removeChild(toast);
        }
      } catch (e) { /* ignore */ }
    }, 3000);
  }

  // ========================================
  // PUBLIC API
  // ========================================
  TeamsCaption.ExportAIModule.Dialog = {
    showAnalysisDialog,
    showPromptEditDialog,
    showSettingsDialog,
    getPromptTemplate,
    saveAsTemplate,
    DEFAULT_PROMPTS
  };

  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log("Export AI Dialog Module v2.1.0 Initialized");
  });

})();
