// Grunddata som alla delar använder: tonnamn, skalor, ackordtyper, ui-referenser.
// Hover Pads – spelar ljud (Web Audio) och/eller skickar MIDI (Web MIDI) vid mouseover.
// Två sidor: "Toner" (en ton per ruta) och "Ackord" (2–12 rutor, valfritt ackord i varje).

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const CHORD_ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pentatonic: [0, 2, 4, 7, 9],
  blues: [0, 3, 5, 6, 7, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  // Fler skalor (bara i den avancerade versionen; i den enkla finns Dur, Moll och Pentatonisk)
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  wholeTone: [0, 2, 4, 6, 8, 10],
};
const EXTRA_SCALES = ['blues', 'chromatic', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'harmonicMinor', 'wholeTone'];
// [suffix, namn i listan, intervall i halvtoner från grundtonen]
const CHORD_TYPES = [
  ['', 'dur', [0, 4, 7]],
  ['m', 'moll', [0, 3, 7]],
  ['7', '7', [0, 4, 7, 10]],
  ['maj7', 'maj7', [0, 4, 7, 11]],
  ['m7', 'm7', [0, 3, 7, 10]],
  ['6', '6', [0, 4, 7, 9]],
  ['m6', 'm6', [0, 3, 7, 9]],
  ['9', '9', [0, 4, 7, 10, 14]],
  ['add9', 'add9', [0, 4, 7, 14]],
  ['sus2', 'sus2', [0, 2, 7]],
  ['sus4', 'sus4', [0, 5, 7]],
  ['dim', 'dim', [0, 3, 6]],
  ['dim7', 'dim7', [0, 3, 6, 9]],
  ['m7b5', 'm7b5', [0, 3, 6, 10]],
  ['aug', 'aug', [0, 4, 8]],
];
const CHORD_INTERVALS = Object.fromEntries(CHORD_TYPES.map(([s, , iv]) => [s, iv]));
const MAX_CHORDS = 12;
// Standard: C G Am F Dm Em E7 Bb D7 Fm A7 G7
const DEFAULT_CHORDS = [[0, ''], [7, ''], [9, 'm'], [5, ''], [2, 'm'], [4, 'm'], [4, '7'], [10, ''], [2, '7'], [5, 'm'], [9, '7'], [7, '7']]
  .map(([root, type]) => ({ root, type }));
// Färdig färgpreset: 1 röd, 2 gul, 3 grön, 4 blå, 5 orange, 6 lila, 7 rosa, 8 turkos, 9 limegrön, 10 brun, 11 indigo, 12 grå
const CHORD_PALETTE = ['#e5484d', '#f5c518', '#3fb950', '#3b82f6', '#f97316', '#a855f7', '#ec4899', '#14b8a6', '#84cc16', '#a16207', '#6366f1', '#94a3b8'];

// Boomwhackers: varje ton har en egen färg, så att man kan läsa noter och ackord på färg. De sju stamtonerna: C röd, D orange, E gul,
// F ljusgrön, G mörkgrön, A mörkblå, B lila. Kors- och b-toner (C#, Eb, F# …) har ingen egen färg här: de får en blandning av
// grannfärgerna (C# mellan röd och orange, Bb mellan mörkblå och lila). Ändra kulörerna här. Index = tonhöjdsklass (0 = C, 1 = C#/Db …).
const BOOMWHACKERS_NATURALS = {
  0: '#e53935', // C  röd
  2: '#f7931e', // D  orange
  4: '#ffd91a', // E  gul
  5: '#7ac943', // F  ljusgrön
  7: '#1b7a3a', // G  mörkgrön
  9: '#1f3b99', // A  mörkblå
  11: '#9b4fd0', // B  lila
};
const mixHex = (h1, h2) => {
  const n = [h1, h2].map((h) => parseInt(h.slice(1), 16));
  const ch = (shift) => Math.round(n.reduce((s, v) => s + ((v >> shift) & 255), 0) / 2);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
};
const BOOMWHACKERS_COLORS = Array.from({ length: 12 }, (_, pc) =>
  BOOMWHACKERS_NATURALS[pc] || mixHex(BOOMWHACKERS_NATURALS[(pc + 11) % 12] || mixHex(BOOMWHACKERS_NATURALS[(pc + 10) % 12], BOOMWHACKERS_NATURALS[(pc + 12) % 12]), BOOMWHACKERS_NATURALS[(pc + 1) % 12]));

const NOTE_COUNT_MIN = 1;
const NOTE_COUNT_DEFAULT = 12;
const NOTE_COUNT_MAX = 32;
const ONESHOT_MS = 300;

const $ = (id) => document.getElementById(id);
const ui = {
  outAudio: $('out-audio'),
  outMidi: $('out-midi'),
  outOsc: $('out-osc'),
  oscUrl: $('osc-url'),
  oscPrefix: $('osc-prefix'),
  playMode: $('play-mode'),
  noteLength: $('note-length'),
  vibrato: $('vibrato'),
  posParam: $('pos-param'),
  ballOn: $('ball-on'),
  ballCount: $('ball-count'),
  ballSize: $('ball-size'),
  ballTilt: $('ball-tilt'),
  ballGravity: $('ball-gravity'),
  ballBounce: $('ball-bounce'),
  xyOctaves: $('xy-octaves'),
  arpOn: $('arp-on'),
  arpPattern: $('arp-pattern'),
  arpBpm: $('arp-bpm'),
  arpRate: $('arp-rate'),
  arpOctaves: $('arp-octaves'),
  arpGate: $('arp-gate'),
  arpRetrig: $('arp-retrig'),
  seqOn: $('seq-on'),
  fxpadOn: $('fxpad-on'), // effektplattan (js/fxpad.js)
  fxpadX: $('fxpad-x'),
  fxpadY: $('fxpad-y'),
  fxpadHold: $('fxpad-hold'),
  lineIn: $('line-in'),
  lineInLevel: $('line-in-level'),
  seqSteps: $('seq-steps-count'),
  seqRate: $('seq-rate'),
  seqBpm: $('seq-bpm'), // samma tempo som arpeggiatorn (sparas inte för sig)
  seqGate: $('seq-gate'),
  seqAskClear: $('seq-ask-clear'),
  seqFollow: $('seq-follow'),
  seqHold: $('seq-hold'),
  shortcutKeys: $('shortcut-keys'),
  faceMap: $('face-map'),
  faceShow: $('face-show'),
  faceMask: $('face-mask-sel'),
  faceFigure: $('face-figure'),
  faceChar: $('face-char'),
  faceSkin: $('face-skin'),
  faceHair: $('face-hair'),
  faceShirt: $('face-shirt'),
  faceOpacity: $('face-opacity'),
  faceHud: $('face-hud-on'),
  faceHidePads: $('face-hidepads'),
  btnShowFxpad: $('btn-show-fxpad'),
  btnShowSong: $('btn-show-song'),
  btnShowSeq: $('btn-show-seq'),
  btnShowFx: $('btn-show-fx'),
  btnShowArp: $('btn-show-arp'),
  btnShowBall: $('btn-show-ball'),
  btnShowPos: $('btn-show-pos'),
  markHide: $('mark-hide'),
  faceRange: $('face-range-store'),
  faceDead: $('face-dead'),
  gpDead: $('gp-dead'),
  gpDevice: $('gp-device'),
  keepAwake: $('keep-awake'),
  seqAdvance: $('seq-advance'),
  xySound: $('xy-sound'),
  xyQuantize: $('xy-quantize'),
  xyReverb: $('xy-reverb'),
  xyFxParams: $('xy-fx-params'),
  playOn: $('play-on'),
  hitSlop: $('hit-slop'),
  dwell: $('dwell'),
  releaseDelay: $('release-delay'),
  lockout: $('lockout'),
  showPointer: $('show-pointer'),
  dwellClick: $('dwell-click'),
  uiSize: $('ui-size'),
  steppers: $('steppers'),
  appTheme: $('app-theme'),
  highContrast: $('high-contrast'),
  lockSound: $('lock-sound'),
  lockPresets: $('lock-presets'),
  reduceMotion: $('reduce-motion'),
  scanMode: $('scan-mode'),
  switch1Key: $('switch1-key'), // inlärd tangent för kontakt 1 (tom = standard)
  switch2Key: $('switch2-key'),
  noteKeys: $('note-keys'), // inlärda tangenter för tonrutorna (JSON-lista, tom plats = siffran)
  chordKeys: $('chord-keys'), // … och för ackordrutorna
  keyPage: $('key-page'), // vilken sidas tangenter som visas under Hjälpmedel → Tangentbord
  scanSpeed: $('scan-speed'),
  showKeys: $('show-keys'),
  padSpace: $('pad-space'),
  stringLength: $('string-length'),
  ringSpace: $('ring-space'),
  ringHole: $('ring-hole'),
  hexOrder: $('hex-order'),
  stringDir: $('string-dir'),
  formation: $('formation'),
  root: $('root'),
  notesKind: $('notes-kind'),
  drumKit: $('drum-kit'),
  octave: $('octave'),
  scale: $('scale'),
  noteCount: $('note-count'),
  chordCount: $('chord-count'),
  chordOctave: $('chord-octave'),
  chordBass: $('chord-bass'),
  chordRandom: $('chord-random'),
  chordAdvanced: $('chord-advanced'),
  preset: $('preset'),
  volume: $('volume'),
  midiOut: $('midi-out'),
  midiCh: $('midi-ch'),
  velocity: $('velocity'),
  panic: $('panic'),
  midiStatus: $('midi-status'),
  appLevel: $('app-level'), // Enkel / Avancerad (överst under Inställningar)
  pads: $('pads'),
  chordPads: $('chord-pads'),
  log: $('log'),
};

// Mobil och iPad: hela sidan ryms på skärmen och scrollar inte (bara Inställningar scrollar inuti).
// (?fast i adressen slår på det även på dator.)
const FIXED_SCREEN = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1
  || new URLSearchParams(location.search).has('fast');

// kind 'error' = ett fel som måste gå att läsa i sin helhet (radbryts även på mobilen, style.css)
function log(msg, kind) {
  ui.log.textContent = msg;
  // ▶ ♪ ■ = det som spelas just nu; döljs under Inställningar (style.css)
  ui.log.dataset.kind = kind || (/^[▶♪■]/.test(msg) ? 'play' : 'info');
}
