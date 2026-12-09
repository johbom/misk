// Uppstart: fyller menyer, läser sparade inställningar och kopplar alla händelser.

// ---------- Uppstart ----------
document.documentElement.classList.toggle('fixed-screen', FIXED_SCREEN);
NOTE_NAMES.forEach((n, i) => ui.root.append(new Option(n, i)));
// Toner eller ett trumset (fylls i före loadSettings, så att sparat val finns att välja)
Object.entries(DRUM_KITS).forEach(([id, k]) => ui.drumKit.append(new Option(k.name, id)));
for (let n = NOTE_COUNT_MIN; n <= NOTE_COUNT_MAX; n++) ui.noteCount.append(new Option(n, n));
ui.noteCount.value = NOTE_COUNT_DEFAULT;
accessDefaults();
loadSettings();
buildFormationButtons();
buildPlayModeButtons();
document.body.classList.toggle('advanced', isAdvanced());
applyGap();
applyFormationOpts();
showSettingsPanel(localStorage.getItem('hoverPadsSettingsTab') || 'play');
setupSynthUi();
buildNotePads();
buildChordPicker();
buildChordPads();
setupStrum();
setupTouch();
setupHitSlop();
setupVibrato();
setupPosition();
setupOsc();
setupXY();
setupXyFx();
setupXyRec();
setupPadRec();
setupBall();
setupArp();
setupSeq();
setupSong();
setupHelp();
setupFxPad();
setupUserPresets();
setupPwa();
setupAbout();
setupWizard();
setupQuick();
setupKeyFollow();
setupSegments();
setupSettingsIcons();
setupAccess();
setupShortcuts();
setupGamepad();
setupFace();
setupControlNav();
setupWakeLock();
setupEyeTest();
setupAppLevel();
setupPupils();
showTab(localStorage.getItem('hoverPadsTab') || 'notes');

for (const k of SAVED) ui[k].addEventListener('change', saveSettings);
[ui.root, ui.octave, ui.scale, ui.notesKind, ui.drumKit].forEach((el) => el.addEventListener('change', updateNotes));
// textstorleken beror på om det är trumnamn
[ui.notesKind, ui.drumKit].forEach((el) => el.addEventListener('change', layoutPads));
ui.chordCount.addEventListener('change', buildChordPads);
$('chord-colors-preset').addEventListener('click', () => setChordColors(CHORD_PALETTE));
$('chord-colors-bw').addEventListener('click', () => setChordColorsByRoot(BOOMWHACKERS_COLORS));
$('chord-colors-none').addEventListener('click', () => setChordColors(CHORD_PALETTE.map(() => '')));
ui.noteCount.addEventListener('change', buildNotePads);
ui.chordRandom.addEventListener('change', () => buildChordEditor());
[ui.chordOctave, ui.chordBass, ui.chordRandom].forEach((el) => el.addEventListener('change', updateChordLabels));
setupGapSlider();
ui.padSpace.addEventListener('input', applyGap);
[ui.stringLength, ui.ringSpace, ui.ringHole].forEach((el) => el.addEventListener('input', applyFormationOpts));
ui.hexOrder.addEventListener('change', layoutPads);
ui.stringDir.addEventListener('change', () => { layoutPads(); chordPads.forEach(renderChordPad); });
document.querySelectorAll('#settings-nav button').forEach((b) =>
  b.addEventListener('click', () => showSettingsPanel(b.dataset.panel)));
ui.formation.addEventListener('change', layoutPads);
ui.chordAdvanced.addEventListener('change', onAdvancedChange);
let resizeFrame = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(layoutPads);
});
// Vänder man iPhone/iPad hinner webbläsaren ibland skicka resize innan skärmens mått stämmer (särskilt Safari):
// lägg om igen en kort stund efteråt, och när spelytan faktiskt ändrar storlek.
const relayoutSoon = () => { cancelAnimationFrame(resizeFrame); resizeFrame = requestAnimationFrame(layoutPads); };
window.addEventListener('orientationchange', () => [120, 400, 900].forEach((ms) => setTimeout(relayoutSoon, ms)));
window.visualViewport?.addEventListener('resize', relayoutSoon);
if (typeof ResizeObserver === 'function') {
  const ro = new ResizeObserver(relayoutSoon);
  [ui.pads, ui.chordPads].forEach((el) => el && ro.observe(el));
}
ui.volume.addEventListener('input', () => Object.values(engines).forEach((e) => e && e.setVolume(Number(ui.volume.value))));
ui.midiOut.addEventListener('change', () => { panic(); updateMidiStatus(); saveSettings(); });
ui.outMidi.addEventListener('change', () => { if (!ui.outMidi.checked) panic(); });
ui.midiCh.addEventListener('change', panic);
ui.panic.addEventListener('click', panic);
document.querySelectorAll('#tabs button[data-tab]').forEach((b) =>
  b.addEventListener('click', () => showTab(b.dataset.tab))
);
window.addEventListener('blur', () => { fingers.clear(); resetHover(); allPads().forEach(release); });

// Start: ett val per flik (samma symboler som i menyn). Klicket startar ljudet och öppnar fliken.
// Släpp alltid förbi, även om ljudet inte går att starta (då syns felet i loggen).
async function startApp(tab) {
  $('start-overlay').classList.add('hidden');
  try {
    if (!audioCtx) initAudio(); // startguiden kan redan ha startat ljudet
  } catch (err) {
    log(`Kunde inte starta ljudet: ${err.message}`);
  }
  showTab(tab);
  await initMidi();
}

(function buildStartChoices() {
  const box = $('start-choices');
  const last = localStorage.getItem('hoverPadsTab') || 'notes';
  document.querySelectorAll('#tabs button[data-tab]').forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'start-choice';
    b.dataset.tab = t.dataset.tab;
    b.innerHTML = t.innerHTML;
    if (t.dataset.tab === last) {
      b.classList.add('last');
      b.title = 'Senast använd';
    }
    b.addEventListener('click', () => startApp(t.dataset.tab));
    box.append(b);
  });
  // Senast använda har fokus: Enter, mellanslag eller en kontakt startar direkt där
  box.querySelector('.last')?.focus({ preventScroll: true });

  buildStartPresets(last);
})();

// Sparade presets (den valda profilens): ett klick laddar presetet och startar på senaste spelsidan
function buildStartPresets(last = localStorage.getItem('hoverPadsTab') || 'notes') {
  const presets = loadUserPresets();
  $('start-presets').hidden = !presets.length;
  const list = $('start-preset-list');
  list.innerHTML = '';
  if (!presets.length) return;
  const active = localStorage.getItem(pupilKey(USER_PRESET_ACTIVE_KEY));
  const playTab = localStorage.getItem('hoverPadsPlayTab') || (last !== 'settings' ? last : 'notes');
  presets.forEach((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'start-preset';
    b.classList.toggle('active', p.name === active);
    const n = Number(p.data.settings?.chordCount) || 4;
    const sw = (p.data.chords || []).slice(0, n)
      .map((c) => `<i style="background:${c.color || '#3a3f55'}"></i>`).join('');
    b.innerHTML = `<span class="swatches" aria-hidden="true">${sw}</span><span translate="no"></span>`;
    b.lastChild.textContent = p.name;
    b.title = describe(p.data);
    b.addEventListener('click', () => {
      loadUserPreset(p.name);
      startApp(PRESET_TABS.includes(p.data.tab) ? p.data.tab : playTab);
    });
    list.append(b);
  });
  $('start-presets').hidden = false;
}

// Låser man telefonen (eller lägger appen i bakgrunden, byter flik i webbläsaren) tystnar allt:
// sequencerns slingor stoppas, rutor, arpeggio och XY släpps, MIDI får All Notes Off och ljudet pausas.
// Ljudet väcks igen när appen syns (och annars vid nästa tryck, se setupAccess).
function stopAllSound() {
  if (!audioCtx) return;
  seqStopAll();
  resetHover();
  panic(); // släpper alla rutor och skickar All Notes Off
  arpReset();
  xyStopAll();
  if (audioCtx.state === 'running') audioCtx.suspend();
  log(t('Pausat – appen var dold eller skärmen låst.'));
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopAllSound();
  else wakeAudio();
});
window.addEventListener('pagehide', stopAllSound);
// Tillbaka efter ett avbrott (samtal, Siri, en annan app) eller från webbläsarens cache: väck ljudet
['focus', 'pageshow'].forEach((ev) => window.addEventListener(ev, () => { if (!document.hidden) wakeAudio(); }));

// Appen startade: allt laddades. (Felhanteraren i index.html laddar om en gång om en fil saknades;
// spärren släpps när appen gått bra en stund, så att det kan hjälpa igen en annan gång.)
window.hoverPadsReady = true;
setTimeout(() => { try { sessionStorage.removeItem('hoverPadsReload'); } catch {} }, 5000);
