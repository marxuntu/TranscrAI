/**
 * TCX Caption Storage Test Script
 *
 * COME USARE:
 * 1. Apri Teams in un meeting con sottotitoli attivi
 * 2. Apri la console del browser (F12 -> Console)
 * 3. Copia e incolla tutto questo script nella console
 * 4. Esegui: TCXTest.runAllTests()
 *
 * Oppure esegui test singoli:
 * - TCXTest.testSessionStatus()      -> Verifica stato sessione
 * - TCXTest.testMergeLogic()         -> Testa logica di merge
 * - TCXTest.testExportLoading()      -> Testa caricamento per export
 * - TCXTest.simulateLongMeeting()    -> Simula meeting lungo (500+ captions)
 */

window.TCXTest = {

  // Colori per output console
  styles: {
    header: 'color: #fff; background: #6200ea; padding: 4px 8px; border-radius: 4px; font-weight: bold;',
    success: 'color: #00c853; font-weight: bold;',
    error: 'color: #ff1744; font-weight: bold;',
    warning: 'color: #ff9100; font-weight: bold;',
    info: 'color: #2979ff;'
  },

  log(message, style = 'info') {
    console.log(`%c${message}`, this.styles[style] || this.styles.info);
  },

  // ========================================
  // TEST 1: Verifica stato sessione
  // ========================================
  async testSessionStatus() {
    this.log('=== TEST: Session Status ===', 'header');

    if (!window.TeamsCaption?.SessionBackup) {
      this.log('ERRORE: TeamsCaption.SessionBackup non disponibile', 'error');
      return false;
    }

    const status = await TeamsCaption.SessionBackup.debug();

    console.table(status);

    if (status.storageCaptions >= status.uiCaptions) {
      this.log(`OK: Storage (${status.storageCaptions}) >= UI (${status.uiCaptions})`, 'success');
    } else {
      this.log(`PROBLEMA: Storage (${status.storageCaptions}) < UI (${status.uiCaptions})`, 'error');
    }

    return status;
  },

  // ========================================
  // TEST 2: Testa logica di merge
  // ========================================
  async testMergeLogic() {
    this.log('=== TEST: Merge Logic ===', 'header');

    const sessionId = TeamsCaption.SessionBackup?.getCurrentSessionId?.();
    if (!sessionId) {
      this.log('ERRORE: Nessun session ID', 'error');
      return false;
    }

    // Stato prima del save
    const uiCountBefore = TeamsCaption.state?.captions?.length || 0;
    const sessionBefore = await TeamsCaption.SessionBackup.get(sessionId);
    const storageCountBefore = sessionBefore?.captions?.length || 0;

    this.log(`Prima del save: UI=${uiCountBefore}, Storage=${storageCountBefore}`, 'info');

    // Forza un save
    await TeamsCaption.SessionBackup.save(true);

    // Stato dopo il save
    const sessionAfter = await TeamsCaption.SessionBackup.get(sessionId);
    const storageCountAfter = sessionAfter?.captions?.length || 0;

    this.log(`Dopo il save: Storage=${storageCountAfter}`, 'info');

    if (storageCountAfter >= storageCountBefore) {
      this.log(`OK: Storage incrementato o mantenuto (${storageCountBefore} -> ${storageCountAfter})`, 'success');
    } else {
      this.log(`PROBLEMA: Storage decrementato (${storageCountBefore} -> ${storageCountAfter})`, 'error');
    }

    return {
      before: { ui: uiCountBefore, storage: storageCountBefore },
      after: { storage: storageCountAfter },
      merged: storageCountAfter - storageCountBefore
    };
  },

  // ========================================
  // TEST 3: Testa caricamento per export
  // ========================================
  async testExportLoading() {
    this.log('=== TEST: Export Loading ===', 'header');

    const exportModule = TeamsCaption.ExportModulePMCM || TeamsCaption.ExportModule;

    if (!exportModule?.loadFullCaptionsFromStorage) {
      this.log('ERRORE: loadFullCaptionsFromStorage non disponibile', 'error');
      return false;
    }

    const uiCount = TeamsCaption.state?.captions?.length || 0;
    this.log(`Captions in UI: ${uiCount}`, 'info');

    const fullCaptions = await exportModule.loadFullCaptionsFromStorage();
    const storageCount = fullCaptions.length;

    this.log(`Captions caricati da storage: ${storageCount}`, 'info');

    if (storageCount >= uiCount) {
      this.log(`OK: Export caricherà ${storageCount} captions (UI ne ha ${uiCount})`, 'success');
    } else {
      this.log(`PROBLEMA: Storage (${storageCount}) < UI (${uiCount})`, 'error');
    }

    // Verifica primo e ultimo caption
    if (fullCaptions.length > 0) {
      const first = fullCaptions[0];
      const last = fullCaptions[fullCaptions.length - 1];
      console.log('Primo caption:', { speaker: first.speaker, text: first.text?.substring(0, 50), time: first.timestamp });
      console.log('Ultimo caption:', { speaker: last.speaker, text: last.text?.substring(0, 50), time: last.timestamp });
    }

    return { uiCount, storageCount, difference: storageCount - uiCount };
  },

  // ========================================
  // TEST 4: Simula meeting lungo
  // ========================================
  async simulateLongMeeting(count = 500) {
    this.log(`=== TEST: Simula ${count} captions ===`, 'header');

    if (!TeamsCaption.state) {
      this.log('ERRORE: TeamsCaption.state non disponibile', 'error');
      return false;
    }

    const speakers = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve'];
    const originalCount = TeamsCaption.state.captions?.length || 0;

    this.log(`Captions iniziali: ${originalCount}`, 'info');

    // Aggiungi captions simulati
    for (let i = 0; i < count; i++) {
      const caption = {
        id: `test-${Date.now()}-${i}`,
        speaker: speakers[i % speakers.length],
        text: `Test message number ${i + 1} - This is a simulated caption for testing purposes. Lorem ipsum dolor sit amet.`,
        timestamp: new Date(Date.now() - (count - i) * 1000).toISOString(),
        isHighlight: i % 50 === 0,
        isTodo: i % 75 === 0,
        isChat: false
      };

      if (!TeamsCaption.state.captions) {
        TeamsCaption.state.captions = [];
      }
      TeamsCaption.state.captions.push(caption);

      // Salva ogni 100 captions
      if (i > 0 && i % 100 === 0) {
        await TeamsCaption.SessionBackup?.save?.(true);
        this.log(`Salvati ${i} captions...`, 'info');
      }
    }

    // Salva finale
    await TeamsCaption.SessionBackup?.save?.(true);

    // Applica il limite UI (simula quello che fa dom-scanner)
    const MAX_CAPTIONS = 300;
    if (TeamsCaption.state.captions.length > MAX_CAPTIONS) {
      TeamsCaption.state.captions = TeamsCaption.state.captions.slice(-MAX_CAPTIONS);
      this.log(`UI troncata a ${MAX_CAPTIONS} captions (simulazione performance fix)`, 'warning');
    }

    // Verifica
    const uiCount = TeamsCaption.state.captions.length;
    const status = await TeamsCaption.SessionBackup.debug();

    this.log(`Risultato:`, 'header');
    this.log(`- UI captions: ${uiCount}`, 'info');
    this.log(`- Storage captions: ${status.storageCaptions}`, 'info');

    if (status.storageCaptions >= originalCount + count - 10) { // -10 per tolleranza duplicati
      this.log(`OK: Tutti i ${count} captions salvati in storage!`, 'success');
    } else {
      this.log(`PROBLEMA: Solo ${status.storageCaptions - originalCount} dei ${count} captions salvati`, 'error');
    }

    // Test export
    const exportModule = TeamsCaption.ExportModulePMCM || TeamsCaption.ExportModule;
    if (exportModule?.loadFullCaptionsFromStorage) {
      const fullCaptions = await exportModule.loadFullCaptionsFromStorage();
      this.log(`Export caricherà: ${fullCaptions.length} captions`, 'info');

      if (fullCaptions.length >= status.storageCaptions) {
        this.log(`OK: Export riceverà tutti i captions dallo storage!`, 'success');
      } else {
        this.log(`PROBLEMA: Export riceverà solo ${fullCaptions.length} di ${status.storageCaptions}`, 'error');
      }
    }

    return {
      added: count,
      uiCount,
      storageCount: status.storageCaptions,
      expectedTotal: originalCount + count
    };
  },

  // ========================================
  // TEST 5: Pulisci captions di test
  // ========================================
  async cleanupTestCaptions() {
    this.log('=== Cleanup Test Captions ===', 'header');

    if (!TeamsCaption.state?.captions) {
      this.log('Nessun caption da pulire', 'info');
      return;
    }

    const before = TeamsCaption.state.captions.length;
    TeamsCaption.state.captions = TeamsCaption.state.captions.filter(c => !c.id?.startsWith('test-'));
    const after = TeamsCaption.state.captions.length;

    await TeamsCaption.SessionBackup?.save?.(true);

    this.log(`Rimossi ${before - after} captions di test`, 'success');
    return { before, after, removed: before - after };
  },

  // ========================================
  // Esegui tutti i test
  // ========================================
  async runAllTests() {
    this.log('========================================', 'header');
    this.log('   TCX CAPTION STORAGE TEST SUITE      ', 'header');
    this.log('========================================', 'header');
    console.log('');

    const results = {};

    // Test 1
    console.log('');
    results.sessionStatus = await this.testSessionStatus();

    // Test 2
    console.log('');
    results.mergeLogic = await this.testMergeLogic();

    // Test 3
    console.log('');
    results.exportLoading = await this.testExportLoading();

    // Sommario
    console.log('');
    this.log('========================================', 'header');
    this.log('            SOMMARIO TEST              ', 'header');
    this.log('========================================', 'header');

    console.table({
      'Session Status': results.sessionStatus?.isStorageComplete ? 'PASS' : 'FAIL',
      'Merge Logic': results.mergeLogic?.merged >= 0 ? 'PASS' : 'FAIL',
      'Export Loading': results.exportLoading?.storageCount >= results.exportLoading?.uiCount ? 'PASS' : 'FAIL'
    });

    console.log('');
    this.log('Per simulare un meeting lungo esegui:', 'info');
    console.log('TCXTest.simulateLongMeeting(500)');
    console.log('');
    this.log('Per pulire i captions di test:', 'info');
    console.log('TCXTest.cleanupTestCaptions()');

    return results;
  }
};

console.log('%c TCX Test Script Loaded! ', 'color: #fff; background: #6200ea; padding: 8px 16px; border-radius: 4px; font-size: 14px;');
console.log('');
console.log('Esegui: TCXTest.runAllTests()');
console.log('');
