// modules/panel-ui-renderers.js - ICONE FIXED E TAGGING MICRO-MESSAGGI (v5.0.0)
console.log("Teams Caption Extractor - Panel UI Renderers ICONS FIXED Loading...");

(function() {
  const CURRENT_USER_NAME = 'Marco Amabili';
  const SPEAKER_PALETTE = [
    '#0ea5a4',
    '#2563eb',
    '#f97316',
    '#10b981',
    '#f59e0b',
    '#e11d48',
    '#8b5cf6',
    '#22c55e'
  ];
  const speakerColorMap = new Map();

  function normalizeSpeakerName(name) {
    return (name || '').trim().toLowerCase();
  }

  function hashString(value) {
    let hash = 0;
    for (let i = 0; i < value.length; i += 1) {
      hash = ((hash << 5) - hash) + value.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }

  function hexToRgb(hex) {
    const cleaned = (hex || '').replace('#', '');
    if (cleaned.length !== 6) return null;
    return {
      r: parseInt(cleaned.slice(0, 2), 16),
      g: parseInt(cleaned.slice(2, 4), 16),
      b: parseInt(cleaned.slice(4, 6), 16)
    };
  }

  function toRgba(hex, alpha) {
    const rgb = hexToRgb(hex);
    if (!rgb) return `rgba(99, 102, 241, ${alpha})`;
    return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
  }

  function getSpeakerColor(name) {
    const normalized = normalizeSpeakerName(name);
    if (!normalized) return SPEAKER_PALETTE[0];
    if (normalized === normalizeSpeakerName(CURRENT_USER_NAME)) {
      return '#8b5cf6';
    }
    if (speakerColorMap.has(normalized)) {
      return speakerColorMap.get(normalized);
    }
    const index = hashString(normalized) % SPEAKER_PALETTE.length;
    const color = SPEAKER_PALETTE[index];
    speakerColorMap.set(normalized, color);
    return color;
  }

  function isCurrentUser(name) {
    return normalizeSpeakerName(name) === normalizeSpeakerName(CURRENT_USER_NAME);
  }

  function applySelfShadow(entry) {
    if (!entry || entry.dataset.isSelf !== 'true') return;
    const baseShadow = entry.dataset.baseShadow || '';
    const selfColor = entry.dataset.selfColor || '#1d4ed8';
    const inset = `inset 0 2px 0 ${selfColor}`;
    entry.style.boxShadow = baseShadow ? `${baseShadow}, ${inset}` : inset;
    entry.style.outline = `1px solid ${toRgba(selfColor, 0.45)}`;
    entry.style.outlineOffset = '-1px';
  }
  window.TeamsCaption = window.TeamsCaption || {};
  window.TeamsCaption.PanelUI = window.TeamsCaption.PanelUI || {};
  
  let lastUpdateTime = 0;
  let isCurrentlyUpdating = false;
  let lastCaptionCount = 0;
  let autoTaggingEnabled = true;

  // KEYWORDS AGGIORNATE PER TAGGING AUTOMATICO MICRO-MESSAGGI
  const AUTO_TAGGING_KEYWORDS = {
    highlight: {
      it: [
        'importante', 'attenzione', 'da ricordare', 'da notare', 'punto chiave', 
        'evidenza', 'tema centrale', 'concentrarsi su', 'mettere a fuoco', 
        'nota bene', 'informazione critica', 'cruciale', 'fondamentale',
        'strategico', 'priorita', 'focus', 'centrale', 'rilevante',
        'chiave', 'essenziale', 'vitale', 'significativo', 'decisivo',
        'sottolineare', 'enfatizzare', 'highlight', 'mettere in evidenza',
        // AGGIUNTE
        'critico', 'urgente', 'principale', 'primario', 'basilare',
        'determinante', 'influente', 'impattante', 'sostanziale', 'notevole',
        'rilevante', 'saliente', 'pregnante', 'cardine', 'fulcro'
      ],
      en: [
        'important', 'attention', 'focus on', 'key point', 'noteworthy', 
        'to highlight', 'critical info', 'remember this', 'core topic', 
        'take note', 'crucial', 'essential', 'vital', 'strategic',
        'priority', 'significant', 'relevant', 'highlight this', 'note this',
        'emphasis', 'emphasize', 'underline', 'stress', 'accentuate',
        'spotlight', 'feature', 'showcase', 'critical', 'fundamental',
        // AGGIUNTE
        'urgent', 'primary', 'paramount', 'pivotal', 'major',
        'substantial', 'notable', 'remarkable', 'outstanding', 'prominent',
        'salient', 'milestone', 'breakthrough', 'game-changer', 'cornerstone'
      ]
    },
    todo: {
      it: [
        'da fare', 'da completare', 'da sistemare', 'da verificare', 
        'azione necessaria', 'ricordare', 'pianificare', 'preparare', 
        'seguire', 'rivedere', 'inviare', 'rispondere', 'da assegnare', 
        'task', 'compito', 'attivita', 'mandare', 'chiamare', 'contattare',
        'organizzare', 'coordinare', 'gestire', 'implementare', 'eseguire',
        'realizzare', 'sviluppare', 'creare', 'produrre', 'elaborare',
        // AGGIUNTE
        'schedulare', 'programmare', 'predisporre', 'avviare', 'attivare',
        'definire', 'stabilire', 'fissare', 'concordare', 'decidere',
        'procedere', 'proseguire', 'continuare', 'finalizzare', 'concludere'
      ],
      en: [
        'to do', 'follow-up', 'check', 'review', 'send', 'respond', 
        'complete', 'plan', 'assign', 'schedule', 'must do', 'action item', 
        'pending', 'task', 'assignment', 'call', 'contact', 'reach out',
        'organize', 'coordinate', 'manage', 'implement', 'execute',
        'deliver', 'develop', 'create', 'produce', 'handle', 'process',
        // AGGIUNTE
        'arrange', 'setup', 'establish', 'initiate', 'launch',
        'define', 'determine', 'decide', 'agree on', 'confirm',
        'proceed', 'continue', 'finalize', 'wrap up', 'close out'
      ]
    }
  };

// STILI ICONE PERFEZIONATI E COERENTI - FIXED NOTES
const ICON_STYLES = {
  inactive: {
    backgroundColor: 'transparent',
    color: '#ccc',
    border: '1px solid rgba(200, 200, 200, 0.3)',
    transform: 'scale(1)',
    boxShadow: 'none',
    opacity: '0.5'
  },
  highlight: {
    backgroundColor: 'var(--tcx-highlight)',
    color: 'white',
    border: '1px solid var(--tcx-highlight)',
    transform: 'scale(1)',
    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.25)',
    opacity: '1'
  },
  todo: {
    backgroundColor: 'var(--tcx-todo)',
    color: 'white', 
    border: '1px solid var(--tcx-todo)',
    transform: 'scale(1)',
    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.25)',
    opacity: '1'
  },
  note: {
    backgroundColor: 'transparent', // FIX: trasparente quando inattiva
    color: '#ccc', // FIX: grigio chiaro quando inattiva
    border: '1px solid rgba(200, 200, 200, 0.3)',
    transform: 'scale(1)',
    boxShadow: 'none',
    opacity: '0.5'
  },
  noteActive: {
    backgroundColor: 'transparent',
    color: 'var(--tcx-note)',
    border: '1px solid var(--tcx-note)',
    transform: 'scale(1)',
    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
    opacity: '1'
  },
  hover: {
    transform: 'scale(1.1)',
    opacity: '1'
  }
};


/**
 * OTTIENI STILI PULSANTE - FIXED NOTES
 */
function getButtonStyles(isActive, buttonType, isHover = false) {
  const baseInactive = {
    backgroundColor: 'transparent',
    color: '#bbb',
    border: '1px solid rgba(200, 200, 200, 0.5)',
    boxShadow: 'none',
    opacity: '0.6'
  };
  
  const baseActive = {
    color: 'white',
    border: '1px solid',
    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.3)',
    opacity: '1'
  };
  
  if (!isActive) {
    return {
      ...baseInactive,
      transform: isHover ? 'scale(1.1)' : 'scale(1)',
      opacity: isHover ? '0.8' : '0.6'
    };
  }
  
  // Stati attivi per tipo - FIX NOTES
  const activeStyles = {
    highlight: {
      backgroundColor: 'var(--tcx-highlight)',
      borderColor: 'var(--tcx-highlight)',
      color: 'white'
    },
    todo: {
      backgroundColor: 'var(--tcx-todo)',
      borderColor: 'var(--tcx-todo)',
      color: 'white'
    },
    note: {
      backgroundColor: 'transparent', // FIX: NOTE sempre trasparenti
      borderColor: 'var(--tcx-note)',
      color: 'var(--tcx-note)'
    }
  };
  
  const typeStyle = activeStyles[buttonType] || activeStyles.highlight;
  
  return {
    ...baseActive,
    ...typeStyle,
    transform: isHover ? 'scale(1.1)' : 'scale(1)',
    filter: isHover ? 'brightness(1.1)' : 'brightness(1)'
  };
}
  /**
   * AUTO-TAGGING SOLO SU MICRO-MESSAGGI SPECIFICI
   */
  function analyzeTextForMicroTagging(text) {
    const lowercaseText = text.toLowerCase();
    const result = {
      isHighlight: false,
      isTodo: false,
      matchedKeywords: [],
      confidence: 0
    };

    // Controlla highlight keywords con scoring
    const highlightKeywords = [...AUTO_TAGGING_KEYWORDS.highlight.it, ...AUTO_TAGGING_KEYWORDS.highlight.en];
    let highlightScore = 0;
    
    for (const keyword of highlightKeywords) {
      if (lowercaseText.includes(keyword.toLowerCase())) {
        highlightScore += keyword.length > 8 ? 2 : 1; // Parole pi lunghe pesano di pi
        result.matchedKeywords.push(`highlight: ${keyword}`);
        
        // Se trova parole molto specifiche, aumenta il punteggio
        if (['cruciale', 'strategico', 'critical', 'essential'].includes(keyword.toLowerCase())) {
          highlightScore += 2;
        }
      }
    }

    // Controlla todo keywords con scoring
    const todoKeywords = [...AUTO_TAGGING_KEYWORDS.todo.it, ...AUTO_TAGGING_KEYWORDS.todo.en];
    let todoScore = 0;
    
    for (const keyword of todoKeywords) {
      if (lowercaseText.includes(keyword.toLowerCase())) {
        todoScore += keyword.length > 6 ? 2 : 1;
        result.matchedKeywords.push(`todo: ${keyword}`);
        
        // Action words specifici pesano di pi
        if (['inviare', 'rispondere', 'follow-up', 'assign'].includes(keyword.toLowerCase())) {
          todoScore += 2;
        }
      }
    }

    // Determina tagging con soglia di confidenza
    if (highlightScore >= 2) {
      result.isHighlight = true;
      result.confidence = Math.min(highlightScore * 0.2, 1.0);
    }
    
    if (todoScore >= 2) {
      result.isTodo = true;
      result.confidence = Math.max(result.confidence, Math.min(todoScore * 0.2, 1.0));
    }

    return result;
  }

/**
 * APPLICA AUTO-TAGGING SOLO AL SINGOLO MICRO-MESSAGGIO
 */
function applyMicroTagging(caption) {
  if (!autoTaggingEnabled || !caption.text || caption.text.length < 15) return caption;
  
  // NON applicare se gi taggato manualmente
  if (caption.manuallyTagged) return caption;

  const analysis = analyzeTextForMicroTagging(caption.text);
  
  // Solo se ha alta confidenza e non  gi taggato
  if (analysis.isHighlight && !caption.isHighlight && analysis.confidence > 0.7) {
    caption.isHighlight = true;
    caption.autoTagged = true;
    caption.autoTaggedType = 'highlight';
    caption.tagConfidence = analysis.confidence;
    console.log(`H MICRO-Tagged HIGHLIGHT: "${caption.text.substring(0, 50)}..." (confidence: ${analysis.confidence.toFixed(2)})`);
  }
  
  if (analysis.isTodo && !caption.isTodo && analysis.confidence > 0.7) {
    caption.isTodo = true;
    caption.autoTagged = true;
    caption.autoTaggedType = 'todo';
    caption.tagConfidence = analysis.confidence;
    console.log(`MICRO-Tagged TODO: "${caption.text.substring(0, 50)}..." (confidence: ${analysis.confidence.toFixed(2)})`);
  }

  return caption;
}

/**
 * CREA PULSANTE TOGGLE ULTRA-AFFIDABILE
 */
function getToggleIconSvg(buttonType, isActive, size) {
  const sizeMap = {
    micro: 10,
    small: 12,
    normal: 14
  };
  const iconSize = sizeMap[size] || sizeMap.normal;
  const common = `width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24" aria-hidden="true"`;
  if (buttonType === 'highlight') {
    if (isActive) {
      return `<svg ${common} fill="currentColor"><path d="M12 2.5l2.83 5.73 6.32.92-4.57 4.46 1.08 6.29L12 17.9l-5.66 2.99 1.08-6.29L2.85 9.15l6.32-.92L12 2.5z"/></svg>`;
    }
    return `<svg ${common} fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3.5l2.56 5.18 5.72.83-4.14 4.03.98 5.7L12 16.3l-5.12 2.7.98-5.7L3.72 9.51l5.72-.83L12 3.5z"/></svg>`;
  }
  if (buttonType === 'todo') {
    const box = `<rect x="4" y="4" width="16" height="16" rx="3" ry="3" fill="none" stroke="currentColor" stroke-width="1.6"/>`;
    const check = `<path d="M8.5 12.5l3 3 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<svg ${common}>${box}${isActive ? check : ''}</svg>`;
  }
  if (buttonType === 'note') {
    const outline = `<path d="M6 4h9l3 3v13H6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>`;
    const lines = `<path d="M9 12h6M9 15h6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`;
    return `<svg ${common}>${outline}${lines}</svg>`;
  }
  return '';
}

function setToggleIcon(button, buttonType, isActive) {
  if (!buttonType) return;
  const size = button.getAttribute('data-size') || 'normal';
  const svg = getToggleIconSvg(buttonType, isActive, size);
  if (svg) {
    button.innerHTML = svg;
  }
}

function createPerfectToggleButton(icon, title, size = 'normal', isActive = false, buttonType = '', onClick = null) {
  const btn = document.createElement('button');
  const svg = getToggleIconSvg(buttonType, isActive, size);
  btn.innerHTML = svg || icon;
  btn.title = title;
  btn.type = 'button';
  btn.setAttribute('data-size', size);
  btn.setAttribute('data-active', isActive ? 'true' : 'false');
  btn.setAttribute('data-button-type', buttonType);
  btn.setAttribute('data-toggle-reliable', 'true');
  btn.setAttribute('data-toggle-ultra-reliable', 'true');
  btn.setAttribute('data-last-click', '0');
  
  // Dimensioni precise
  const dimensions = {
    micro: { width: '16px', height: '16px', fontSize: '10px' },
    small: { width: '18px', height: '18px', fontSize: '11px' },
    normal: { width: '20px', height: '20px', fontSize: '12px' }
  };
  
  const dim = dimensions[size] || dimensions.normal;
  
  // Stili base
  const baseStyles = {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: dim.width,
    height: dim.height,
    fontSize: dim.fontSize,
    fontWeight: '600',
    borderRadius: '4px',
    cursor: 'pointer',
    outline: 'none',
    padding: '0',
    margin: '0',
    lineHeight: '1',
    userSelect: 'none',
    flexShrink: '0',
    transition: 'all 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
    zIndex: '10'
  };
  
  Object.assign(btn.style, baseStyles);
  applyButtonVisualState(btn, isActive, buttonType);
  
  // Event listeners ULTRA-AFFIDABILI
  btn.addEventListener('mouseenter', () => {
    const isCurrentlyActive = btn.getAttribute('data-active') === 'true';
    applyButtonHoverState(btn, isCurrentlyActive, buttonType);
  });
  
  btn.addEventListener('mouseleave', () => {
    const isCurrentlyActive = btn.getAttribute('data-active') === 'true';
    applyButtonVisualState(btn, isCurrentlyActive, buttonType);
  });
  
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Protezione anti-doppio-clic
    const now = Date.now();
    const lastClick = parseInt(btn.getAttribute('data-last-click'));
    if (now - lastClick < 200) return;
    btn.setAttribute('data-last-click', now.toString());
    
    // Protezione processing
    if (btn.getAttribute('data-processing') === 'true') return;
    btn.setAttribute('data-processing', 'true');
    
    // Toggle stato
    const currentState = btn.getAttribute('data-active') === 'true';
    const newState = !currentState;
    
    // Aggiorna immediatamente l'aspetto
    btn.setAttribute('data-active', newState.toString());
    applyButtonVisualState(btn, newState, buttonType);
    
    // Aggiorna icona se necessario
    updateButtonIcon(btn, newState, buttonType);
    
    if (onClick) {
      try {
        const result = onClick(e, newState);
        if (result && typeof result.then === 'function') {
          result.finally(() => {
            setTimeout(() => btn.setAttribute('data-processing', 'false'), 50);
          });
        } else {
          setTimeout(() => btn.setAttribute('data-processing', 'false'), 50);
        }
      } catch (error) {
        console.error('Error in button click handler:', error);
        setTimeout(() => btn.setAttribute('data-processing', 'false'), 50);
      }
    } else {
      setTimeout(() => btn.setAttribute('data-processing', 'false'), 50);
    }
  });
  
  return btn;
}

function updateTagPillButton(button, count) {
  if (!button) return;
  const countEl = button.querySelector('.tcx-tag-pill-count');
  if (countEl) {
    countEl.textContent = count > 0 ? String(count) : '';
  }
  button.setAttribute('data-count', String(count || 0));
  button.classList.toggle('tcx-tag-pill-btn--has-count', count > 0);
}

function createTagPillButton(buttonType, icon, count, isActive, title, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tcx-tag-pill-btn';
  btn.title = title;
  btn.setAttribute('data-button-type', buttonType);
  btn.setAttribute('data-active', isActive ? 'true' : 'false');
  btn.setAttribute('data-toggle-reliable', 'true');

  const iconEl = document.createElement('span');
  iconEl.className = 'tcx-tag-pill-icon';
  iconEl.textContent = icon;

  const countEl = document.createElement('span');
  countEl.className = 'tcx-tag-pill-count';

  btn.appendChild(iconEl);
  btn.appendChild(countEl);
  updateTagPillButton(btn, count);

  if (onClick) {
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      onClick(event);
    });
  }

  return btn;
}

/**
 * APPLICA STATO VISUALE PULSANTE
 */
function applyButtonVisualState(button, isActive, buttonType) {
  const styles = getButtonStyles(isActive, buttonType);
  Object.assign(button.style, styles);
}

/**
 * APPLICA STATO HOVER PULSANTE
 */
function applyButtonHoverState(button, isActive, buttonType) {
  const styles = getButtonStyles(isActive, buttonType, true);
  Object.assign(button.style, styles);
}

/**
 * AGGIORNA ICONA PULSANTE
 */
function updateButtonIcon(button, isActive, buttonType) {
  if (buttonType === 'highlight' || buttonType === 'todo' || buttonType === 'note') {
    setToggleIcon(button, buttonType, isActive);
  }
}

  /**
   * APPLICA STILE ICONA CON PRECISIONE
   */
  function applyIconStyle(button, styleType, isHover = false) {
    const style = ICON_STYLES[styleType] || ICON_STYLES.inactive;
    
    const styles = {
      backgroundColor: style.backgroundColor,
      color: style.color,
      border: style.border,
      transform: isHover ? ICON_STYLES.hover.transform : style.transform,
      boxShadow: style.boxShadow,
      opacity: isHover ? ICON_STYLES.hover.opacity : style.opacity
    };
    
    Object.assign(button.style, styles);
    button.setAttribute('data-icon-state', styleType);
    
    if (isHover && style.brightness) {
      button.style.filter = `brightness(${style.brightness})`;
    } else {
      button.style.filter = 'none';
    }
  }

  /**
   * AGGIORNA STATO PULSANTE IN MODO AFFIDABILE
   */
  function updateButtonStateReliable(button, isActive, buttonType) {
    if (!button || !button.getAttribute('data-toggle-reliable')) return;

    if (button.classList.contains('tcx-tag-pill-btn')) {
      button.setAttribute('data-active', isActive ? 'true' : 'false');
      return;
    }
    
    const newState = isActive ? 
      (buttonType === 'highlight' ? 'highlight' : 
       buttonType === 'todo' ? 'todo' : 
       buttonType === 'note' ? 'noteActive' : 'inactive') : 
      'inactive';
    
    button.setAttribute('data-active', isActive ? 'true' : 'false');
    applyIconStyle(button, newState);
    
    if (buttonType === 'highlight' || buttonType === 'todo' || buttonType === 'note') {
      setToggleIcon(button, buttonType, isActive);
    }
  }

  /**
   * CONTROLLA SE CAPTION HA NOTA
   */
  function captionHasNote(captionId) {
    if (!TeamsCaption.state.personalNotes) return false;
    return TeamsCaption.state.personalNotes.some(note => 
      note.referencedCaption && note.referencedCaption.id === captionId
    );
  }

  /**
   * AGGIORNA DISPLAY CAPTION CON MICRO-TAGGING
   */
  function updateCaptionDisplayWithMicroTagging() {
    if (window.TeamsCaption.isEditingText) return;
    
    const now = Date.now();
    if (now - lastUpdateTime < 100 || isCurrentlyUpdating) return;
    
    lastUpdateTime = now;
    isCurrentlyUpdating = true;
    
    try {
      const container = document.getElementById('captions-container');
      if (!container) {
        isCurrentlyUpdating = false;
        return;
      }
      
      const currentCaptionCount = TeamsCaption.state.captions?.length || 0;
    console.log('Micro-tagging ' + (autoTaggingEnabled ? 'enabled' : 'disabled'));
      console.log(`Container exists:`, !!container);
      console.log(`Is editing text:`, window.TeamsCaption.isEditingText);
      console.log(`Last caption count:`, lastCaptionCount);
      console.log(`Is currently updating:`, isCurrentlyUpdating);


      // SEMPRE REBUILD per garantire consistenza
      if (currentCaptionCount !== lastCaptionCount || currentCaptionCount > 0) {
        rebuildCaptionDisplayWithDensity(container);
        lastCaptionCount = currentCaptionCount;
      }
      if (TeamsCaption.PanelUI?.updateCaptionsSizing) {
        TeamsCaption.PanelUI.updateCaptionsSizing();
      }
      
    } catch (error) {
      console.error('Error in updateCaptionDisplayWithMicroTagging:', error);
    } finally {
      isCurrentlyUpdating = false;
    }
  }

  /**
   * REBUILD CON DENSIT OTTIMIZZATA
   */
  function rebuildCaptionDisplayWithDensity(container) {
    const wasAtBottom = container.scrollHeight - container.scrollTop <= container.clientHeight + 50;
    const scrollPosition = container.scrollTop;
    
    container.innerHTML = '';
    
    // Applica micro-tagging a tutte le caption prima del rendering
    const captionsWithMicroTag = (TeamsCaption.state.captions || []).map(caption => 
      applyMicroTagging({...caption})
    );
    
    // Aggiorna lo stato con le caption micro-taggate
    TeamsCaption.state.captions = captionsWithMicroTag;
    
    // Raggruppa per speaker con densit migliorata
    const captionGroups = groupCaptionsBySpeakerDense(captionsWithMicroTag);
    
    console.log(`Rendering ${captionGroups.length} groups with ${captionsWithMicroTag.length} total captions`);
    
    // Renderizza ogni gruppo con densit ottimizzata
    captionGroups.forEach((group, groupIndex) => {
      renderCaptionGroupDense(container, group, groupIndex);
    });
    
    // Ripristina scroll intelligente
    if (wasAtBottom || scrollPosition === 0) {
      container.scrollTop = container.scrollHeight;
    } else {
      container.scrollTop = scrollPosition;
    }
    
    console.log('Micro-tagging ' + (autoTaggingEnabled ? 'enabled' : 'disabled'));
  }


  function updateExistingIconStates(container, captions) {
  captions.forEach(caption => {
    const paragraph = container.querySelector(`[data-caption-id="${caption.id}"]`);
    if (paragraph) {
      // Aggiorna solo gli stati delle icone senza ricostruire
      const highlightBtn = paragraph.querySelector('button[data-button-type="highlight"]');
      const todoBtn = paragraph.querySelector('button[data-button-type="todo"]');
      
      if (highlightBtn) {
        updateButtonStateReliable(highlightBtn, caption.isHighlight, 'highlight');
      }
      if (todoBtn) {
        updateButtonStateReliable(todoBtn, caption.isTodo, 'todo');
      }
      
      updateParagraphVisualStateDense(paragraph, caption);
    }
  });
}
  /**
   * RAGGRUPPA CAPTION PER SPEAKER CON DENSIT
   */
  function groupCaptionsBySpeakerDense(captions) {
    const captionGroups = [];
    let currentGroup = null;
    
    captions.forEach(caption => {
      const speakerLabel = (caption.speaker || 'Unknown').trim() || 'Unknown';
      const speakerKey = speakerLabel.toLowerCase();
      if (!currentGroup || currentGroup.speakerKey !== speakerKey) {
        if (currentGroup) {
          captionGroups.push(currentGroup);
        }
        currentGroup = {
          speaker: speakerLabel,
          speakerKey,
          captions: [caption],
          timestamps: [caption.timestamp]
        };
      } else {
        currentGroup.captions.push(caption);
        currentGroup.timestamps.push(caption.timestamp);
      }
    });
    
    if (currentGroup) {
      captionGroups.push(currentGroup);
    }
    
    return captionGroups;
  }

  /**
   * RENDERIZZA GRUPPO CON DENSIT E ICONE PERFETTE
   */
  function renderCaptionGroupDense(container, group, groupIndex) {
    const entry = document.createElement('div');
    entry.className = 'transcript-entry';
    entry.style.marginBottom = '4px'; // Densit aumentata
    entry.style.padding = '6px 8px'; // Padding ridotto
    entry.style.borderRadius = '6px';
    entry.style.backgroundColor = groupIndex % 2 === 0 ? 'rgba(248, 249, 250, 0.95)' : 'rgba(255, 255, 255, 0.95)';
    entry.style.border = '1px solid rgba(220, 220, 220, 0.7)';
    entry.style.boxShadow = '0 1px 3px rgba(0,0,0,0.08)';
    entry.style.fontSize = '12px';
    entry.style.position = 'relative';
    entry.style.transition = 'all 0.2s ease';

    const speakerColor = getSpeakerColor(group.speaker);
    const isSelf = isCurrentUser(group.speaker);
    if (isSelf) {
      entry.style.backgroundColor = toRgba(speakerColor, 0.08);
      entry.style.border = `1px solid ${toRgba(speakerColor, 0.35)}`;
    }
    entry.dataset.isSelf = isSelf ? 'true' : 'false';
    entry.dataset.selfColor = speakerColor;
    entry.dataset.baseShadow = entry.style.boxShadow || '';
    entry.dataset.baseBg = entry.style.backgroundColor;
    entry.dataset.baseBorderLeft = entry.style.borderLeft || entry.style.border || `1px solid rgba(220, 220, 220, 0.7)`;
    applySelfShadow(entry);
    
    // Stati del gruppo
    const isAnyHighlighted = group.captions.some(c => c.isHighlight);
    const isAnyTodo = group.captions.some(c => c.isTodo);
    const isAnyChat = group.captions.some(c => c.isChat);
    const hasNotes = groupHasNotes(group);
    
    // Applica stati visuali
    applyGroupVisualStateDense(entry, isAnyHighlighted, isAnyTodo, isAnyChat, hasNotes);
    updateGroupNoteVisualState(entry, hasNotes);
    
    // HEADER CON SPEAKER E ICONE GLOBALI PERFETTE
    const headerRow = document.createElement('div');
    headerRow.className = 'transcript-header-row';
    headerRow.style.display = 'flex';
    headerRow.style.justifyContent = 'space-between';
    headerRow.style.alignItems = 'center';
    headerRow.style.marginBottom = '6px'; // Ridotto
    
    // Speaker container
    const speakerContainer = document.createElement('div');
    speakerContainer.style.display = 'flex';
    speakerContainer.style.alignItems = 'center';
    speakerContainer.style.gap = '4px'; // Ridotto
    speakerContainer.style.flex = '1';
    
    const speaker = document.createElement('div');
    speaker.className = 'transcript-speaker';
    speaker.textContent = group.speaker;
    speaker.style.fontWeight = '600';
    speaker.style.color = speakerColor;
    speaker.style.fontSize = '12px'; // Ridotto
    speaker.style.lineHeight = '1.2';
    
    // ICONE GLOBALI CON TOGGLE AFFIDABILE
    const globalButtons = createGlobalActionButtonsPerfect(group, isAnyHighlighted, isAnyTodo, hasNotes);
    
    speakerContainer.appendChild(speaker);
    speakerContainer.appendChild(globalButtons);
    
    // Timestamp a destra
    const timeEl = createTimeElementDense(group);
    
    headerRow.appendChild(speakerContainer);
    headerRow.appendChild(timeEl);
    
    // TESTI CON ICONE MICRO PERFETTE
    const textsContainer = document.createElement('div');
    textsContainer.className = 'transcript-texts';
    textsContainer.style.fontSize = '12px';
    textsContainer.style.lineHeight = '1.2'; // Ridotto
    textsContainer.style.marginTop = '2px';
    
    // Renderizza ogni caption con densit ottimizzata
    group.captions.forEach((caption, captionIndex) => {
      const paragraphEl = createCaptionParagraphDense(caption, captionIndex);
      textsContainer.appendChild(paragraphEl);
    });
    
    // Assemblaggio finale
    entry.appendChild(headerRow);
    entry.appendChild(textsContainer);
    
    container.appendChild(entry);
  }

  /**
   * CREA PULSANTI GLOBALI CON TOGGLE PERFETTO
   */
function createGlobalActionButtonsPerfect(group, isAnyHighlighted, isAnyTodo, hasNotes) {
  const actionButtons = document.createElement('div');
  actionButtons.className = 'action-buttons-global';
  actionButtons.style.display = 'flex';
  actionButtons.style.alignItems = 'center';

  const pill = document.createElement('div');
  pill.className = 'tcx-tag-pill';

  const getCounts = () => {
    const highlightCount = group.captions.filter(caption => caption.isHighlight).length;
    const todoCount = group.captions.filter(caption => caption.isTodo).length;
    const noteCount = group.captions.filter(caption => captionHasNote(caption.id)).length;
    return { highlightCount, todoCount, noteCount };
  };

  const updateCounts = () => {
    const counts = getCounts();
    updateTagPillButton(highlightBtn, counts.highlightCount);
    updateTagPillButton(todoBtn, counts.todoCount);
    updateTagPillButton(noteBtn, counts.noteCount);
  };

  const highlightBtn = createTagPillButton(
    'highlight',
    '★',
    getCounts().highlightCount,
    isAnyHighlighted,
    'Toggle Highlight (Entire Group)',
    (e) => {
      e.stopPropagation();
      const newState = !isAnyHighlighted;
      group.captions.forEach(caption => {
        caption.isHighlight = newState;
        caption.manuallyTagged = true;
        caption.groupTaggedHighlight = newState;
      });
      isAnyHighlighted = newState;
      updateButtonStateReliable(highlightBtn, newState, 'highlight');
      const entry = highlightBtn.closest('.transcript-entry');
      if (entry) {
        updateEntryVisualStateDense(entry, newState, 'highlight');
      }
      updateCounts();
      console.log(`H Global highlight ${newState ? 'enabled' : 'disabled'} for ${group.speaker}`);
    }
  );

  const todoBtn = createTagPillButton(
    'todo',
    '✓',
    getCounts().todoCount,
    isAnyTodo,
    'Toggle To-Do (Entire Group)',
    (e) => {
      e.stopPropagation();
      const newState = !isAnyTodo;
      group.captions.forEach(caption => {
        caption.isTodo = newState;
        caption.manuallyTagged = true;
        caption.groupTaggedTodo = newState;
      });
      isAnyTodo = newState;
      updateButtonStateReliable(todoBtn, newState, 'todo');
      const entry = todoBtn.closest('.transcript-entry');
      if (entry) {
        updateEntryVisualStateDense(entry, newState, 'todo');
      }
      updateCounts();
      console.log(`Global todo ${newState ? 'enabled' : 'disabled'} for ${group.speaker}`);
    }
  );

  const noteBtn = createTagPillButton(
    'note',
    '✎',
    getCounts().noteCount,
    hasNotes,
    'Add Note to Entire Group',
    (e) => {
      e.stopPropagation();
      const contextCaption = group.captions[0];
      if (contextCaption) {
        TeamsCaption.state.pendingNoteCaption = contextCaption;
        if (TeamsCaption.PanelUI?.setTab) TeamsCaption.PanelUI.setTab('notes');
      }
      updateCounts();
    }
  );

  pill.appendChild(highlightBtn);
  pill.appendChild(todoBtn);
  pill.appendChild(noteBtn);
  actionButtons.appendChild(pill);
  return actionButtons;
}

  /**
   * AGGIORNA MICRO PULSANTI NEL GRUPPO AFFIDABILMENTE
   */
  function updateMicroButtonsInGroupReliable(entry, buttonType, newState) {
    const microButtons = entry.querySelectorAll(`button[data-button-type="${buttonType}"][data-toggle-reliable="true"]`);
    microButtons.forEach(btn => {
      updateButtonStateReliable(btn, newState, buttonType);
    });
  }

/**
 * CREA PARAGRAFO CAPTION CON ICONE A DESTRA
 */
// Sostituisci completamente createCaptionParagraphDense in panel-ui-renderers.js:

function createCaptionParagraphDense(caption, captionIndex = 0) {
  const paragraphEl = document.createElement('div');
  paragraphEl.className = 'transcript-paragraph';
  paragraphEl.style.marginBottom = '2px';
  paragraphEl.style.marginTop = '0';
  paragraphEl.style.position = 'relative';
  paragraphEl.style.padding = '2px 4px';
  const baseRightPadding = '12px';
  const hoverRightPadding = '42px';
  paragraphEl.style.paddingRight = baseRightPadding;
  paragraphEl.style.borderRadius = '4px';
  paragraphEl.style.transition = 'all 0.2s ease';
  paragraphEl.style.display = 'block';
  paragraphEl.setAttribute('data-caption-id', caption.id);
  
  // Testo principale
  const textElement = document.createElement('div');
  textElement.textContent = caption.text;
  textElement.style.lineHeight = '1.2';
  textElement.style.flex = '1';
  textElement.style.fontSize = '11px';
  textElement.style.minWidth = '0';
  textElement.style.wordWrap = 'break-word';
  
  // ICONE MICRO A DESTRA - SEPARATE DALLE GLOBALI
  const microButtons = document.createElement('div');
  microButtons.style.display = 'flex';
  microButtons.style.gap = '2px';
  microButtons.style.flexShrink = '0';
  microButtons.style.opacity = '0';
  microButtons.style.transition = 'opacity 0.2s ease';
  microButtons.style.alignItems = 'center';
  microButtons.style.position = 'absolute';
  microButtons.style.top = '3px';
  microButtons.style.right = '6px';
  microButtons.style.pointerEvents = 'none';
  
  // Hover effect
  paragraphEl.addEventListener('mouseenter', () => {
    microButtons.style.opacity = '1';
    microButtons.style.pointerEvents = 'auto';
    paragraphEl.style.paddingRight = hoverRightPadding;
  });
  
  paragraphEl.addEventListener('mouseleave', () => {
    microButtons.style.opacity = '0';
    microButtons.style.pointerEvents = 'none';
    paragraphEl.style.paddingRight = baseRightPadding;
  });
  
  const hasNote = captionHasNote(caption.id);
  
  // HIGHLIGHT MICRO - STELLA (INDIPENDENTE dal globale)
  const highlightBtn = createPerfectToggleButton(
    caption.isHighlight ? 'H' : 'h',
    caption.isHighlight ? 'Remove Highlight from this message' : 'Add Highlight to this message',
    'micro',
    caption.isHighlight,
    'highlight',
    (event) => {
      event.stopPropagation();
      const newState = !caption.isHighlight;
      caption.isHighlight = newState;
      caption.manuallyTagged = true;
      caption.groupTaggedHighlight = false;
      
      // Aggiorna SOLO questa icona micro
      updateButtonStateReliable(highlightBtn, newState, 'highlight');
      updateParagraphVisualStateDense(paragraphEl, caption);
      const entry = paragraphEl.closest('.transcript-entry');
      if (entry) {
        updateTagPillCountsForEntry(entry);
      }
      
      console.log(`H Micro highlight ${newState ? 'enabled' : 'disabled'} for single message`);
    }
  );
  
  // TODO MICRO - SPUNTA (INDIPENDENTE dal globale)
  const todoBtn = createPerfectToggleButton(
    'T',
    caption.isTodo ? 'Remove from To-Do this message' : 'Add to To-Do this message',
    'micro',
    caption.isTodo,
    'todo',
    (event) => {
      event.stopPropagation();
      const newState = !caption.isTodo;
      caption.isTodo = newState;
      caption.manuallyTagged = true;
      caption.groupTaggedTodo = false;
      
      // Aggiorna SOLO questa icona micro
      updateButtonStateReliable(todoBtn, newState, 'todo');
      updateParagraphVisualStateDense(paragraphEl, caption);
      const entry = paragraphEl.closest('.transcript-entry');
      if (entry) {
        updateTagPillCountsForEntry(entry);
      }
      
      console.log(`Micro todo ${newState ? 'enabled' : 'disabled'} for single message`);
    }
  );
  
  // NOTE MICRO - MATITA (deve essere TRASPARENTE quando non attiva)
  const noteBtn = createPerfectToggleButton(
    'N',
    'Add Note to this specific message',
    'micro',
    hasNote,
    'note',
    (event) => {
      event.stopPropagation();
      TeamsCaption.state.pendingNoteCaption = caption;
      if (TeamsCaption.PanelUI?.setTab) {
        TeamsCaption.PanelUI.setTab('notes');
      }
    }
  );
  
  microButtons.appendChild(highlightBtn);
  microButtons.appendChild(todoBtn);
  microButtons.appendChild(noteBtn);
  
  // Applica stili visivi iniziali
  updateParagraphVisualStateDense(paragraphEl, caption);
  
  paragraphEl.appendChild(textElement);
  paragraphEl.appendChild(microButtons);
  
  return paragraphEl;
}

  /**
   * CREA ICONE MICRO CON TOGGLE PERFETTO
   */
  function createMicroActionButtonsPerfect(caption, paragraphEl) {
    const microButtons = document.createElement('div');
    microButtons.style.display = 'flex';
    microButtons.style.gap = '2px'; // Ridotto
    microButtons.style.flexShrink = '0';
    microButtons.style.opacity = '0.6'; // Ridotto
    microButtons.style.transition = 'opacity 0.2s ease';
    
    paragraphEl.addEventListener('mouseenter', () => {
      microButtons.style.opacity = '1';
    });
    
    paragraphEl.addEventListener('mouseleave', () => {
      microButtons.style.opacity = '0.6';
    });
    
    const hasNote = captionHasNote(caption.id);
    
    // HIGHLIGHT MICRO - STELLA OUTLINE/PIENA
    const highlightBtn = createPerfectToggleButton(
      caption.isHighlight ? 'H' : 'h',
      caption.isHighlight ? 'Remove Highlight' : 'Add Highlight',
      'micro',
      caption.isHighlight,
      'highlight',
      (event) => {
        event.stopPropagation();
        const newState = !caption.isHighlight;
        caption.isHighlight = newState;
        
        // Aggiorna pulsante
        updateButtonStateReliable(highlightBtn, newState, 'highlight');
        
        // Aggiorna paragraph visual
        updateParagraphVisualStateDense(paragraphEl, caption);
        
        // Aggiorna stato
        TeamsCaption.StateManager.toggleHighlight(caption.id);
      }
    );
    
    // TODO MICRO - SPUNTA (STESSA DEL TODO GLOBALE)
    const todoBtn = createPerfectToggleButton(
      'T', // SEMPRE LA STESSA SPUNTA
      caption.isTodo ? 'Remove from To-Do' : 'Add to To-Do',
      'micro',
      caption.isTodo,
      'todo',
      (event) => {
        event.stopPropagation();
        const newState = !caption.isTodo;
        caption.isTodo = newState;
        
        updateButtonStateReliable(todoBtn, newState, 'todo');
        updateParagraphVisualStateDense(paragraphEl, caption);
        TeamsCaption.StateManager.toggleTodo(caption.id);
      }
    );
    
    // NOTE MICRO - MATITA CON STILE CORRETTO
    // MODIFIED: Invece di aprire modal, vai al tab Notes con caption preselezionata
    const noteBtn = createPerfectToggleButton(
      'N',
      'Add Note to Message',
      'micro',
      hasNote,
      'note',
      (event) => {
        event.stopPropagation();
        // Salva la caption da collegare alla nota
        TeamsCaption.state.pendingNoteCaption = caption;
        // Vai al tab Notes - TAB_CHANGED handler gestirà apertura input e focus
        if (TeamsCaption.PanelUI?.setTab) {
          TeamsCaption.PanelUI.setTab('notes');
        }
      }
    );
    
    microButtons.appendChild(highlightBtn);
    microButtons.appendChild(todoBtn);
    microButtons.appendChild(noteBtn);
    
    return microButtons;
  }

  // HELPER FUNCTIONS CON DENSIT

  function updateParagraphVisualStateDense(paragraphEl, caption) {
    // Reset stili
    paragraphEl.style.backgroundColor = '';
    paragraphEl.style.backgroundImage = '';
    paragraphEl.style.background = '';
    paragraphEl.style.borderLeft = '';
    paragraphEl.style.borderRight = '';
    paragraphEl.style.paddingLeft = '4px';
    paragraphEl.style.outline = '';
    paragraphEl.style.outlineOffset = '';
    paragraphEl.style.boxShadow = '';

    const entry = paragraphEl.closest('.transcript-entry');
    const groupHighlightActive = entry ? entry.classList.contains('tcx-group-highlight') : false;
    const groupTodoActive = entry ? entry.classList.contains('tcx-group-todo') : false;
    const localHighlight = caption.isHighlight && !groupHighlightActive;
    const localTodo = caption.isTodo && !groupTodoActive;
    const hasNote = captionHasNote(caption.id);
    
    if (localHighlight && localTodo) {
      paragraphEl.style.backgroundImage = 'linear-gradient(90deg, var(--tcx-highlight-soft), var(--tcx-todo-soft))';
      paragraphEl.style.borderLeft = '3px solid var(--tcx-highlight)';
      paragraphEl.style.borderRight = '3px solid var(--tcx-todo)';
      paragraphEl.style.paddingLeft = '6px';
    } else if (localHighlight) {
      paragraphEl.style.backgroundColor = 'var(--tcx-highlight-soft)';
      paragraphEl.style.borderLeft = '3px solid var(--tcx-highlight)';
      paragraphEl.style.paddingLeft = '6px';
    } else if (localTodo) {
      paragraphEl.style.backgroundColor = 'var(--tcx-todo-soft)';
      paragraphEl.style.borderLeft = '3px solid var(--tcx-todo)';
      paragraphEl.style.paddingLeft = '6px';
    } else if (hasNote) {
      paragraphEl.style.backgroundColor = 'var(--tcx-note-soft)';
      paragraphEl.style.borderLeft = '3px solid var(--tcx-note)';
      paragraphEl.style.paddingLeft = '6px';
    }
    
    if (hasNote && (localHighlight || localTodo)) {
      paragraphEl.style.outline = '1px solid var(--tcx-note)';
      paragraphEl.style.outlineOffset = '-1px';
    }
    
    if (caption.isChat) {
      paragraphEl.style.borderLeft = '2px solid var(--tcx-accent)';
      const textEl = paragraphEl.querySelector('div');
      if (textEl) {
        textEl.style.fontStyle = 'italic';
        textEl.style.color = 'var(--tcx-accent)';
      }
    }
    
    // Indicatore auto-tag
    if (caption.autoTagged) {
      const currentShadow = paragraphEl.style.boxShadow ? `${paragraphEl.style.boxShadow}, ` : '';
      paragraphEl.style.boxShadow = `${currentShadow}0 0 0 1px rgba(76, 175, 80, 0.3)`;
    }
  }

  function applyGroupVisualStateDense(entry, isHighlighted, isTodo, isChat, hasNotes) {
    if (isHighlighted && isTodo) {
      entry.style.borderLeft = '4px solid var(--tcx-highlight)';
      entry.style.borderRight = '4px solid var(--tcx-todo)';
      entry.style.backgroundColor = 'var(--tcx-highlight-soft)';
    } else if (isHighlighted) {
      entry.style.borderLeft = '4px solid var(--tcx-highlight)';
      entry.style.backgroundColor = 'var(--tcx-highlight-soft)';
    } else if (isTodo) {
      entry.style.borderLeft = '4px solid var(--tcx-todo)';
      entry.style.backgroundColor = 'var(--tcx-todo-soft)';
    } else if (hasNotes) {
      entry.style.borderLeft = '3px solid var(--tcx-note)';
      entry.style.backgroundColor = 'var(--tcx-note-soft)';
    }
    
    if (isChat) {
      entry.style.borderTop = '2px solid var(--tcx-accent)';
    }
    applySelfShadow(entry);
  }

  function updateEntryVisualStateDense(entry, isActive, type) {
    if (type === 'highlight') {
      if (isActive) {
        entry.style.borderLeft = '4px solid var(--tcx-highlight)';
        entry.style.backgroundColor = 'var(--tcx-highlight-soft)';
        entry.classList.add('tcx-group-highlight');
      } else {
        const isTodo = entry.style.borderRight.includes('var(--tcx-todo)');
        if (!isTodo) {
          entry.style.borderLeft = entry.dataset.baseBorderLeft || '1px solid var(--tcx-border)';
          entry.style.backgroundColor = entry.dataset.baseBg || 'var(--tcx-card)';
        }
        entry.classList.remove('tcx-group-highlight');
      }
    } else if (type === 'todo') {
      if (isActive) {
        entry.style.borderLeft = '4px solid var(--tcx-todo)';
        entry.style.backgroundColor = 'var(--tcx-todo-soft)';
        entry.classList.add('tcx-group-todo');
      } else {
        const isHighlight = entry.style.borderLeft.includes('var(--tcx-highlight)');
        if (!isHighlight) {
          entry.style.borderLeft = entry.dataset.baseBorderLeft || '1px solid var(--tcx-border)';
          entry.style.backgroundColor = entry.dataset.baseBg || 'var(--tcx-card)';
        }
        entry.classList.remove('tcx-group-todo');
      }
    }
    updateGroupNoteVisualState(entry, entry.dataset.hasNotes === 'true');
    applySelfShadow(entry);
  }

  function createTimeElementDense(group) {
  const timeEl = document.createElement('div');
  timeEl.className = 'transcript-time';
  timeEl.style.fontSize = '9px'; // Ridotto
  timeEl.style.color = 'var(--tcx-muted)';
    timeEl.style.fontStyle = 'italic';
    timeEl.style.flexShrink = '0';
    
    if (group.timestamps && group.timestamps.length > 0) {
      const firstTime = new Date(group.timestamps[0]).toLocaleTimeString('it-IT', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
      
      if (group.timestamps.length > 1) {
        const lastTime = new Date(group.timestamps[group.timestamps.length - 1]).toLocaleTimeString('it-IT', { 
          hour: '2-digit', 
          minute: '2-digit'
        });
        timeEl.textContent = `${firstTime}-${lastTime}`;
      } else {
        timeEl.textContent = firstTime;
      }
    }
    
    return timeEl;
  }

  function groupHasNotes(group) {
    if (!TeamsCaption.state.personalNotes || !group.captions) return false;
    return group.captions.some(caption => captionHasNote(caption.id));
  }

  function updateNoteIconsInCaptions() {
    const globalNoteButtons = document.querySelectorAll('.action-buttons-global button[data-button-type="note"][data-toggle-reliable="true"]');
    globalNoteButtons.forEach(btn => {
      const entry = btn.closest('.transcript-entry');
      if (entry) {
        const captions = Array.from(entry.querySelectorAll('.transcript-paragraph'));
        const hasGroupNotes = captions.some(p => {
          const captionId = p.getAttribute('data-caption-id');
          return captionHasNote(captionId);
        });
        
        updateButtonStateReliable(btn, hasGroupNotes, 'note');
        updateTagPillCountsForEntry(entry);
        updateGroupNoteVisualState(entry, hasGroupNotes);
      }
    });
    
    const microNoteButtons = document.querySelectorAll('.transcript-paragraph button[data-button-type="note"][data-toggle-reliable="true"]');
    microNoteButtons.forEach(btn => {
      const paragraph = btn.closest('.transcript-paragraph');
      if (paragraph) {
        const captionId = paragraph.getAttribute('data-caption-id');
        const hasNote = captionHasNote(captionId);
        updateButtonStateReliable(btn, hasNote, 'note');
      }
    });
  }

  function getCaptionStateById(captionId) {
    const captions = TeamsCaption.state.captions || [];
    return captions.find(caption => String(caption.id) === String(captionId));
  }

  function updateGroupNoteVisualState(entry, hasNotes) {
    if (!entry) return;
    entry.dataset.hasNotes = hasNotes ? 'true' : 'false';
    const hasHighlight = entry.classList.contains('tcx-group-highlight');
    const hasTodo = entry.classList.contains('tcx-group-todo');
    if (hasNotes && !hasHighlight && !hasTodo) {
      entry.style.borderLeft = '3px solid #b45309';
      entry.style.backgroundColor = 'rgba(251, 191, 36, 0.08)';
    } else if (!hasHighlight && !hasTodo) {
      entry.style.borderLeft = entry.dataset.baseBorderLeft || '1px solid var(--tcx-border)';
      entry.style.backgroundColor = entry.dataset.baseBg || 'var(--tcx-card)';
    }
  }

  function updateTagPillCountsForEntry(entry) {
    const pill = entry.querySelector('.tcx-tag-pill');
    if (!pill) return;
    const paragraphs = Array.from(entry.querySelectorAll('.transcript-paragraph'));
    let highlightCount = 0;
    let todoCount = 0;
    let noteCount = 0;
    paragraphs.forEach(paragraph => {
      const captionId = paragraph.getAttribute('data-caption-id');
      const caption = getCaptionStateById(captionId);
      if (caption?.isHighlight) highlightCount += 1;
      if (caption?.isTodo) todoCount += 1;
      if (captionHasNote(captionId)) noteCount += 1;
    });
    updateTagPillButton(pill.querySelector('button[data-button-type="highlight"]'), highlightCount);
    updateTagPillButton(pill.querySelector('button[data-button-type="todo"]'), todoCount);
    updateTagPillButton(pill.querySelector('button[data-button-type="note"]'), noteCount);
  }

  // Note display functions (simplified ma con densit)
  function updateNotesDisplay() {
    const notesListContainer = document.getElementById('notes-list');
    if (!notesListContainer) return;
    
    notesListContainer.innerHTML = '';

    const notesMeta = document.getElementById('notes-meta');
    if (notesMeta) {
      const meetingTitle = TeamsCaption.state.customMeetingTitle ||
        (TeamsCaption.getMeetingTitle && TeamsCaption.getMeetingTitle()) ||
        'Meeting';
      notesMeta.textContent = `Author: You | Meeting: ${meetingTitle}`;
    }

    if (TeamsCaption.PanelUI?.updateNoteCounter) {
      TeamsCaption.PanelUI.updateNoteCounter();
    }

    // Aggiorna anche il contatore nel tab Transcript
    const transcriptNotesCount = document.getElementById('tcx-transcript-notes-count');
    if (transcriptNotesCount) {
      const notes = TeamsCaption.state.personalNotes || [];
      transcriptNotesCount.textContent = notes.length > 0 ? `📝 ${notes.length} note${notes.length > 1 ? 's' : ''}` : '';
    }

    if (!TeamsCaption.state.personalNotes || TeamsCaption.state.personalNotes.length === 0) {
      const emptyMessage = document.createElement('div');
      emptyMessage.textContent = 'No notes yet. Add your first note above.';
      emptyMessage.style.color = 'var(--tcx-muted)';
      emptyMessage.style.textAlign = 'center';
      emptyMessage.style.padding = '8px'; // Ridotto
      emptyMessage.style.fontStyle = 'italic';
      emptyMessage.style.fontSize = '10px'; // Ridotto
      notesListContainer.appendChild(emptyMessage);
      return;
    }
    
    const sortedNotes = [...TeamsCaption.state.personalNotes].reverse();
    
    sortedNotes.forEach(note => {
      const noteElement = createNoteElementDense(note);
      notesListContainer.appendChild(noteElement);
    });
    
    updateNoteIconsInCaptions();
  }

  function createNoteElementDense(note) {
    const noteElement = document.createElement('div');
    noteElement.className = 'note-item';
    noteElement.style.padding = '6px'; // Ridotto
    noteElement.style.margin = '0 0 4px 0'; // Ridotto
    noteElement.style.backgroundColor = 'var(--tcx-note-soft)';
    noteElement.style.borderRadius = 'var(--tcx-radius-sm)';
    noteElement.style.border = '1px solid var(--tcx-border)';
    noteElement.style.borderLeft = '3px solid var(--tcx-note)';
    noteElement.style.position = 'relative';
    noteElement.style.fontSize = '10px'; // Ridotto
    
    if (note.referencedCaption) {
      const refContainer = document.createElement('div');
      refContainer.style.padding = '3px 4px'; // Ridotto
      refContainer.style.backgroundColor = 'var(--tcx-panel)';
      refContainer.style.borderRadius = 'var(--tcx-radius-sm)';
      refContainer.style.marginBottom = '3px'; // Ridotto
      refContainer.style.fontSize = '9px'; // Ridotto
      refContainer.style.borderLeft = '2px solid var(--tcx-note)';
      
      const refSpeaker = document.createElement('div');
      refSpeaker.textContent = note.referencedCaption.speaker;
      refSpeaker.style.fontWeight = '600';
      refSpeaker.style.color = 'var(--tcx-note)';
      refSpeaker.style.marginBottom = '1px';
      
      const refText = document.createElement('div');
      refText.textContent = note.referencedCaption.text;
      refText.style.color = 'var(--tcx-muted)';
      refText.style.lineHeight = '1.2';
      
      refContainer.appendChild(refSpeaker);
      refContainer.appendChild(refText);
      noteElement.appendChild(refContainer);
    }
    
    const noteText = document.createElement('div');
    noteText.textContent = note.text;
    noteText.style.marginRight = '16px'; // Ridotto
    noteText.style.lineHeight = '1.3';
    noteText.style.color = 'var(--tcx-text)';
    
    const noteTimestamp = document.createElement('div');
    const date = new Date(note.timestamp);
    const formattedTime = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    noteTimestamp.textContent = `${formattedTime} | You`;
    noteTimestamp.style.color = 'var(--tcx-muted)';
    noteTimestamp.style.fontSize = '9px'; // Ridotto
    noteTimestamp.style.marginTop = '2px';
    noteTimestamp.style.fontStyle = 'italic';
    
    const deleteButton = createPerfectToggleButton('X', 'Delete note', 'micro', false, '', () => {
      TeamsCaption.EventBus.publish('NOTE_DELETED', note.id);
    });
    deleteButton.style.position = 'absolute';
    deleteButton.style.right = '3px'; // Ridotto
    deleteButton.style.top = '3px'; // Ridotto
    deleteButton.style.fontWeight = 'bold';
    
    noteElement.appendChild(noteText);
    noteElement.appendChild(noteTimestamp);
    noteElement.appendChild(deleteButton);
    
    return noteElement;
  }

  // TOGGLE AUTO-TAGGING
  function toggleMicroTagging() {
    autoTaggingEnabled = !autoTaggingEnabled;
    console.log('Micro-tagging ' + (autoTaggingEnabled ? 'enabled' : 'disabled'));
    TeamsCaption.DOMUtils.showNotification(
      'Micro-tagging ' + (autoTaggingEnabled ? 'enabled' : 'disabled'),
      'info'
    );
  }

  // Esponi funzioni pubbliche
  TeamsCaption.PanelUI.updateCaptionDisplay = updateCaptionDisplayWithMicroTagging;
  TeamsCaption.PanelUI.updateNotesDisplay = updateNotesDisplay;
  TeamsCaption.PanelUI.updateNoteIconsInCaptions = updateNoteIconsInCaptions;
  TeamsCaption.PanelUI.toggleMicroTagging = toggleMicroTagging;
  TeamsCaption.PanelUI.updateButtonStateReliable = updateButtonStateReliable;
  
  // Event listeners
  let eventListenersSetup = false;
  
function setupEventListeners() {
  if (eventListenersSetup) return;
  eventListenersSetup = true;
  
  console.log('Setting up Panel UI Renderers event listeners');
  
  // CRITICAL: Aggiungi questo listener che manca
  TeamsCaption.EventBus.subscribe('STATE_CHANGED', () => {
    console.log('STATE_CHANGED received in renderers');
    updateCaptionDisplayWithMicroTagging();
  });
  
  TeamsCaption.EventBus.subscribe('NOTE_ADDED', () => {
    setTimeout(() => {
      updateNotesDisplay();
      updateNoteIconsInCaptions();
    }, 100);
  });
  
  TeamsCaption.EventBus.subscribe('NOTE_DELETED', () => {
    setTimeout(() => {
      updateNotesDisplay();
      updateNoteIconsInCaptions();
    }, 100);
  });
  
  TeamsCaption.EventBus.subscribe('NEW_CAPTION_ADDED', () => {
    updateCaptionDisplayWithMicroTagging();
  });
  
  TeamsCaption.EventBus.subscribe('CAPTION_UPDATED', () => {
    updateCaptionDisplayWithMicroTagging();
  });
  
  TeamsCaption.EventBus.subscribe('CAPTION_REVISED', () => {
    updateCaptionDisplayWithMicroTagging();
  });
  
  TeamsCaption.EventBus.subscribe('CAPTIONS_CLEARED', () => {
    lastCaptionCount = 0;
    const container = document.getElementById('captions-container');
    if (container) {
      container.innerHTML = '';
    }
    if (TeamsCaption.PanelUI?.updateCaptionsSizing) {
      TeamsCaption.PanelUI.updateCaptionsSizing();
    }
  });
  
  TeamsCaption.EventBus.subscribe('STATES_RESTORED', () => {
    setTimeout(() => {
      updateCaptionDisplayWithMicroTagging();
      updateNotesDisplay();
    }, 100);
  });
}
  
  // Debug API
  window.RendererDebug = {
    update: () => updateCaptionDisplayWithMicroTagging(),
    toggle: () => toggleMicroTagging(),
    keywords: () => AUTO_TAGGING_KEYWORDS,
    analyze: (text) => analyzeTextForMicroTagging(text),
    testIcon: (type, state) => {
      const btn = createPerfectToggleButton('DBG', 'Test', 'normal', state, type);
      document.body.appendChild(btn);
      return btn;
    }
  };
  
  // Inizializzazione
  TeamsCaption.EventBus.subscribe('CORE_INITIALIZED', () => {
    console.log('Micro-tagging ' + (autoTaggingEnabled ? 'enabled' : 'disabled'));
    setupEventListeners();
  });

})();
