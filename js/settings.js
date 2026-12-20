// Inställningar som sparas i webbläsaren.

// ---------- Inställningar ----------
const SAVED = ['outAudio', 'outMidi', 'outOsc', 'oscUrl', 'oscPrefix', 'playMode', 'padSpace', 'stringLength', 'ringSpace', 'ringHole', 'hexOrder', 'stringDir', 'formation', 'noteCount', 'notesKind', 'drumKit', 'root', 'octave', 'scale',
  'chordCount', 'chordOctave', 'chordBass', 'chordRandom', 'chordAdvanced', 'volume', 'midiCh', 'velocity',
  // Styrning och Visning (Tillgänglighet)
  'noteLength', 'vibrato', 'posParam', 'ballOn', 'ballCount', 'ballSize', 'ballTilt', 'ballGravity', 'ballBounce', 'arpOn', 'arpPattern', 'arpBpm', 'arpRate', 'arpOctaves', 'arpGate', 'arpRetrig', 'seqOn', 'seqSteps', 'seqRate', 'seqGate', 'seqAdvance', 'seqAskClear', 'seqFollow', 'seqHold', 'fxpadOn', 'fxpadX', 'fxpadY', 'fxpadHold', 'lineIn', 'lineInLevel', 'xyOctaves', 'xySound', 'xyReverb', 'xyFxParams', 'xyQuantize', 'dwell', 'releaseDelay', 'lockout', 'showPointer', 'dwellClick', 'uiSize', 'steppers',
  'appTheme', 'highContrast', 'reduceMotion', 'scanMode', 'scanSpeed', 'switch1Key', 'switch2Key', 'noteKeys', 'chordKeys', 'showKeys',
  'lockSound', 'lockPresets', 'shortcutKeys', 'faceMap', 'faceShow', 'faceMask', 'faceFigure', 'faceChar', 'faceSkin', 'faceHair', 'faceShirt', 'faceOpacity', 'faceHud', 'faceHidePads', 'btnShowFxpad', 'btnShowSong', 'btnShowSeq', 'btnShowFx', 'btnShowArp', 'btnShowBall', 'btnShowPos', 'markHide', 'faceRange', 'faceDead', 'gpDead', 'keepAwake', 'gpDevice', 'playOn', 'hitSlop'];

// Äldre värden som bytt namn (sparade inställningar och presets)
function normalizeSetting(k, v) {
  if (k === 'faceFigure' && v === 'bear') return 'fox'; // björnen ersattes av räv
  if (k === 'faceChar' && v === 'rebel') return 'gips'; // tuppkamsfiguren ersattes av gipsbysten
  if (k === 'faceFigure' && v === 'cat') return 'lion'; // katten blev lejon
  if (k === 'playMode' && v === 'oneshot') return 'fixed';
  if (k === 'drumKit' && !(v in DRUM_KITS)) return 'acoustic'; // (förr betydde tomt "toner")
  if (k === 'xySound' && v === 'sawtooth') return 'supersaw'; // Sågtand finns inte längre: Bred är också en sågtand
  if (k === 'xySound' && !(v in XY_SOUNDS)) return 'sine'; // annars blir XY-klangen tom (tyst)
  return v;
}

// Förr angavs mellanrummen i px; nu i procent av rutans (eller sektorns) storlek.
// Omräkningen utgår från en vanlig rutstorlek (ca 150 px) och sektorbredd (ca 120 px).
function migrateSpace(s) {
  if (!('padSpace' in s) && 'padGap' in s) ui.padSpace.value = gapFromSlider(sliderFromGap(Number(s.padGap) / 1.5));
  if (!('ringSpace' in s) && 'ringGap' in s) ui.ringSpace.value = Math.min(75, Math.round(Number(s.ringGap) / 1.2));
}

// Sparade inställningar som gått sönder (ogiltig JSON, fel form) ska aldrig hindra appen från att starta
function savedSettings() {
  try {
    const s = JSON.parse(localStorage.getItem('hoverPads') || '{}');
    return s && typeof s === 'object' && !Array.isArray(s) ? s : {};
  } catch { return {}; }
}

function loadSettings() {
  const s = savedSettings();
  for (const k of SAVED) {
    if (!(k in s) || k === 'lineIn') continue; // Line-in startar inte av sig själv vid uppstart (kräver mikrofonbehörighet och ett tryck): bara presets bär det
    if (ui[k].type === 'checkbox') ui[k].checked = s[k];
    else ui[k].value = normalizeSetting(k, s[k]);
  }
  migrateNotesKind(s);
  migrateSpace(s);
}

// Förr låg "toner" och trumseten i samma val: ett valt trumset betydde trummor
function migrateNotesKind(s) {
  if (!('notesKind' in s) && s.drumKit in DRUM_KITS) ui.notesKind.value = DRUM_KITS[s.drumKit].fx ? 'fx' : 'drums';
}

function saveSettings() {
  if (typeof restSync === 'function') restSync();
  if (typeof pupilAutosave === 'function') pupilAutosave();
  const s = {};
  for (const k of SAVED) s[k] = ui[k].type === 'checkbox' ? ui[k].checked : ui[k].value;
  localStorage.setItem('hoverPads', JSON.stringify(s));
  localStorage.setItem('midiOut', ui.midiOut.value);
}
