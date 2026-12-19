// Ljudmotor för Hover Pads (Web Audio).
//
// Per ton (röst):  osc 1 (unison) + osc 2 (mix eller FM) + brus
//                  -> filter (med envelope + LFO) -> tremolo -> volymkurva (ADSR)
// Gemensamt:       drive -> chorus -> delay -> reverb -> volym -> kompressor -> högtalare

// ---------- Vågformer ----------
const WAVES = [
  ['sine', 'Sinus'],
  ['triangle', 'Triangel'],
  ['square', 'Fyrkant'],
  ['sawtooth', 'Sågtand'],
  ['pulse', 'Puls (25 %)'],
  ['warm', 'Varm'],
  ['organ', 'Orgel'],
  ['vox', 'Röst'],
];
const BUILTIN_WAVES = new Set(['sine', 'triangle', 'square', 'sawtooth']);

// Egna vågformer byggs av övertoner (Fourier-serier).
function harmonicsFor(wave, N = 64) {
  const real = new Float32Array(N);
  const imag = new Float32Array(N);
  for (let n = 1; n < N; n++) {
    switch (wave) {
      case 'pulse': // pulsvåg med 25 % pulsbredd
        real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25);
        break;
      case 'warm': // sågtand med mjukare diskant
        imag[n] = Math.pow(n, -1.7);
        break;
      case 'organ': // ungefär som dragstänger på en tonhjulsorgel
        imag[n] = { 1: 1, 2: 0.65, 3: 0.5, 4: 0.4, 6: 0.25, 8: 0.2, 10: 0.1, 12: 0.08 }[n] || 0;
        break;
      case 'vox': // två "formanter" ger en vokalliknande klang
        imag[n] = Math.exp(-((n - 3) ** 2) / 3) + 0.6 * Math.exp(-((n - 9) ** 2) / 6) + (n === 1 ? 0.5 : 0);
        break;
    }
  }
  return [real, imag];
}

// ---------- Reglage ----------
// fmt: hur värdet visas. log: logaritmiskt reglage (för frekvenser och tider).
const pct = (v) => `${Math.round(v * 100)} %`;
const sec = (v) => (v < 1 ? `${Math.round(v * 1000)} ms` : `${v.toFixed(2)} s`);
const hz = (v) => (v < 1000 ? `${Math.round(v)} Hz` : `${(v / 1000).toFixed(1)} kHz`);
const signed = (unit) => (v) => `${v > 0 ? '+' : ''}${v} ${unit}`;

// Fysisk modellering: resonanskroppar med verkliga deltonsförhållanden (från mätningar/litteratur).
// ratios = deltonernas frekvens i förhållande till grundtonen, amps = styrka, damp = hur mycket
// fortare de högre deltonerna klingar av.
const PM_BODIES = {
  marimba: { name: 'Marimba', ratios: [1, 3.99, 10.65], amps: [1, 0.45, 0.2], damp: 0.9 },
  vibes: { name: 'Vibrafon', ratios: [1, 3.93, 9.24], amps: [1, 0.5, 0.25], damp: 0.6 },
  glass: { name: 'Glas', ratios: [1, 2.32, 4.25, 6.63, 9.38], amps: [1, 0.55, 0.35, 0.2, 0.12], damp: 0.4 },
  bell: { name: 'Klocka', ratios: [0.5, 1, 1.19, 1.5, 2, 2.66, 3.01], amps: [0.15, 1, 0.55, 0.35, 0.6, 0.25, 0.2], damp: 0.5 },
  drum: { name: 'Trumma', ratios: [1, 1.59, 2.14, 2.3, 2.65, 2.92, 3.16], amps: [1, 0.8, 0.6, 0.5, 0.4, 0.35, 0.3], damp: 0.8 },
  bar: { name: 'Metallstav', ratios: [1, 2.76, 5.4, 8.93], amps: [1, 0.4, 0.22, 0.1], damp: 0.7 },
  kalimba: { name: 'Kalimba', ratios: [1, 5.4, 13.7], amps: [1, 0.3, 0.12], damp: 0.85 },
  bowl: { name: 'Klangskål', ratios: [1, 2.71, 5.15, 8.17], amps: [1, 0.6, 0.3, 0.15], damp: 0.3 },
  steelpan: { name: 'Steelpan', ratios: [1, 2, 3, 4.02], amps: [1, 0.6, 0.35, 0.15], damp: 0.6 },
  gong: { name: 'Gong', ratios: [1, 1.42, 1.83, 2.13, 2.56, 2.9, 3.4, 3.9], amps: [1, 0.8, 0.7, 0.6, 0.5, 0.45, 0.35, 0.3], damp: 0.3 },
  wood: { name: 'Trä', ratios: [1, 2.57, 4.4], amps: [1, 0.35, 0.15], damp: 1.2 },
  tabla: { name: 'Tabla', ratios: [1, 2, 3, 4, 5], amps: [1, 0.6, 0.4, 0.25, 0.15], damp: 0.9 },
};

// FM-motorn: fyra sinusoperatorer (som klassiska FM-syntar). Algoritmen bestämmer vilka som hörs
// (bärare) och vilka som i stället moduler­ar andra. mods[k] = operatorerna som modulerar operator k
// (index 0 = operator 1). Operator 4 kan dessutom återkoppla till sig själv.
const FM_ALGOS = {
  1: { name: '1 · 4→3→2→1', mods: [[1], [2], [3], []], car: [0] },
  2: { name: '2 · (3+4)→2→1', mods: [[1], [2, 3], [], []], car: [0] },
  3: { name: '3 · 3→2→1 och 4→1', mods: [[1, 3], [2], [], []], car: [0] },
  4: { name: '4 · 4→3→1 och 2→1', mods: [[1, 2], [], [3], []], car: [0] },
  5: { name: '5 · Två par: 2→1, 4→3', mods: [[1], [], [3], []], car: [0, 2] },
  6: { name: '6 · 4→1, 2 och 3', mods: [[3], [3], [3], []], car: [0, 1, 2] },
  7: { name: '7 · 4→3, 1 och 2 hörs', mods: [[], [], [3], []], car: [0, 1, 2] },
  8: { name: '8 · Alla fyra hörs (orgel)', mods: [[], [], [], []], car: [0, 1, 2, 3] },
};
const ratioFmt = (v) => `${Number(v.toFixed(2))}×`;

// Vågtabellmotorn: tabeller med åtta vågformer var (byggs i pm-worklet.js, 'wavetable')
const WT_TABLES = [
  ['basic', 'Grund'], ['pulse', 'Puls'], ['vowel', 'Vokal'], ['organ', 'Orgel'],
  ['sync', 'Synk'], ['fold', 'Veck'], ['glass', 'Glas'], ['digital', 'Digital'],
];
// Röst, Blås och Granulär (pm-worklet.js: 'voice', 'wind', 'grain')
const VOICE_TYPES = [['bass', 'Bas'], ['tenor', 'Tenor'], ['alto', 'Alt'], ['soprano', 'Sopran'], ['child', 'Barn']];
// Vokalreglaget: u → o → a → e → i
const vowelFmt = (v) => {
  const y = v * 4;
  const i = Math.round(y);
  return Math.abs(y - i) < 0.15 ? ['u', 'o', 'a', 'e', 'i'][i] : `${['u', 'o', 'a', 'e'][Math.floor(Math.min(3.99, y))]} → ${['o', 'a', 'e', 'i'][Math.floor(Math.min(3.99, y))]}`;
};
const GRAIN_SOURCES = [
  ['choir', 'Kör (u → i)'], ['strings', 'Stråkar'], ['glass', 'Glas'], ['wind', 'Vind'],
  ['rain', 'Regn'], ['water', 'Bäck'], ['birds', 'Fåglar'], ['glitter', 'Glitter'],
];
// Motorer som räknas i ljudtråden (pm-worklet.js)
const WORKLET_MODELS = new Set(['string', 'modal', 'fm', 'wt', 'voice', 'wind', 'grain']);
// Röst, Blås och Granulär (addVwgVoice)
const CTL_MODELS = new Set(['voice', 'wind', 'grain']);
// Läge på rutan: varje motor har två egna klangkontroller (timbre och timbre2)
const ENGINE_CTLS = {
  osc: ['Oscillator 2 (nivå eller FM-djup)', 'Wah (resonansfilter)'],
  string: ['Ljushet', 'Dämpning (klingtid)'],
  modal: ['Ljushet (övertonerna)', 'Dämpning (klingtid)'],
  fm: ['Modulationsdjup', 'Feedback'],
  wt: ['Wavetable-position', 'Detune (med flera röster)'],
  voice: ['Vokal u → i', 'Luft'],
  wind: ['Blåstryck', 'Andning'],
  grain: ['Position i källan', 'Täthet'],
};

const FM_OP_PARAMS = [1, 2, 3, 4].flatMap((k) => [
  { group: `Operator ${k}`, op: k, key: `op${k}Ratio`, label: 'Förhållande', min: 0.5, max: 16, log: true, fmt: ratioFmt },
  { key: `op${k}Level`, label: 'Nivå', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: `op${k}Attack`, label: 'Attack', min: 0.001, max: 4, log: true, fmt: sec },
  { key: `op${k}Decay`, label: 'Decay', min: 0.01, max: 12, log: true, fmt: sec },
  { key: `op${k}Sustain`, label: 'Sustain', min: 0, max: 1, step: 0.01, fmt: pct },
]);

const SYNTH_PARAMS = [
  { group: 'Motor', key: 'model', label: 'Motor', options: [['osc', 'Oscillatorer'], ['string', 'Sträng'], ['modal', 'Resonans'], ['fm', 'FM'], ['wt', 'Wavetable'], ['voice', 'Röst'], ['wind', 'Blås'], ['grain', 'Granulär'], ['vocoder', 'Vocoder']] },
  // Ljudets eget oktavläge (basljuden ligger en oktav ned). Rutornas toner och MIDI ändras inte.
  { key: 'octave', label: 'Oktav', min: -2, max: 2, step: 1, fmt: (v) => (v ? `${v > 0 ? '+' : '−'}${Math.abs(v)} okt` : 'Som rutan') },
  { key: 'pmExciter', label: 'Anslag', options: [['pluck', 'Knäppt'], ['hammer', 'Slagen'], ['bow', 'Stråke']] },
  { key: 'pmBody', label: 'Kropp', options: Object.entries(PM_BODIES).map(([k, b]) => [k, b.name]) },
  { key: 'pmDecay', label: 'Klingtid', min: 0.05, max: 12, log: true, fmt: sec },
  { key: 'pmBright', label: 'Ljushet', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'pmPos', label: 'Anslagspunkt', min: 0.02, max: 0.5, step: 0.01, fmt: (v) => (v < 0.1 ? 'Vid kanten' : v > 0.4 ? 'Mitten' : pct(v)) },

  { group: 'FM', key: 'fmAlgo', label: 'Algoritm', options: Object.entries(FM_ALGOS).map(([k, a]) => [k, a.name]) },
  { key: 'fmFb', label: 'Feedback', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'fmDetune', label: 'Detune', min: 0, max: 30, step: 1, fmt: (v) => `${v} cent` },
  ...FM_OP_PARAMS,

  { group: 'Wavetable', key: 'wtTable', label: 'Tabell', options: WT_TABLES },
  { key: 'wtPos', label: 'Position', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'wtEnv', label: 'Rörelse', min: -1, max: 1, step: 0.01, fmt: (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)} %` },
  { key: 'wtEnvTime', label: 'Rörelsetid', min: 0.01, max: 10, log: true, fmt: sec },
  { key: 'wtMove', label: 'Svängning', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'wtMoveRate', label: 'Takt', min: 0.02, max: 8, log: true, fmt: (v) => `${v.toFixed(2)} Hz` },
  { key: 'wtUnison', label: 'Unison', min: 1, max: 7, step: 1, fmt: (v) => `${v} röster` },
  { key: 'wtSpread', label: 'Detune', min: 0, max: 50, step: 1, fmt: (v) => `${v} cent` },

  { group: 'Röst', key: 'voiceType', label: 'Röstläge', options: VOICE_TYPES },
  { key: 'voiceVowel', label: 'Vokal', min: 0, max: 1, step: 0.01, fmt: vowelFmt },
  { key: 'voiceMove', label: 'Vokalglidning', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'voiceMoveRate', label: 'Takt', min: 0.05, max: 8, log: true, fmt: (v) => `${v.toFixed(2)} Hz` },
  { key: 'voiceBreath', label: 'Luft', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'voiceVib', label: 'Sångvibrato', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'voiceChoir', label: 'Röster', min: 1, max: 6, step: 1, fmt: (v) => (v === 1 ? 'Solo' : `Kör, ${v} st`) },
  { key: 'voiceSpread', label: 'Detune', min: 0, max: 40, step: 1, fmt: (v) => `${v} cent` },

  { group: 'Blås', key: 'windKind', label: 'Instrument', options: [['flute', 'Flöjt'], ['reed', 'Rörblad (klarinett)']] },
  { key: 'windPressure', label: 'Blåstryck', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'windNoise', label: 'Andning', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'windBright', label: 'Ljushet', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'windVib', label: 'Vibrato', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'windAttack', label: 'Anblåsning', min: 0.005, max: 1.5, log: true, fmt: sec },

  { group: 'Granulär', key: 'grainSource', label: 'Källa', options: GRAIN_SOURCES },
  { key: 'grainPos', label: 'Position', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'grainScan', label: 'Vandring', min: -1, max: 1, step: 0.01, fmt: (v) => (v === 0 ? 'Står still' : `${v > 0 ? 'Framåt' : 'Bakåt'} ${Math.round(Math.abs(v) * 100)} %`) },
  { key: 'grainSpread', label: 'Spridning', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'grainSize', label: 'Kornstorlek', min: 0.01, max: 0.5, log: true, fmt: sec },
  { key: 'grainDensity', label: 'Täthet', min: 2, max: 120, log: true, fmt: (v) => `${Math.round(v)} korn/s` },
  { key: 'grainJitter', label: 'Tonslump', min: 0, max: 100, step: 1, fmt: (v) => `${v} cent` },
  { key: 'grainWidth', label: 'Stereobredd', min: 0, max: 1, step: 0.01, fmt: pct },

  // Vocoder: tonerna (Oscillator 1 och 2 och brus = bärvågen) formas av mikrofonen/line-in
  { group: 'Vocoder', key: 'vocBands', label: 'Band', min: 8, max: 32, step: 4, fmt: (v) => `${v} band` },
  { key: 'vocMic', label: 'Mikrofonnivå', min: 0.25, max: 8, log: true, fmt: (v) => `${Math.round(v * 100)} %` },
  { key: 'vocRelease', label: 'Release', min: 0.002, max: 0.2, log: true, fmt: sec },
  { key: 'vocShift', label: 'Formant', min: -12, max: 12, step: 1, fmt: signed('halvt.') },
  { key: 'vocSib', label: 'Sibilans', min: 0, max: 1, step: 0.01, fmt: pct },

  { group: 'Oscillator 1', key: 'osc1Wave', label: 'Vågform', options: WAVES },
  { key: 'osc1Level', label: 'Nivå', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'unison', label: 'Unison', min: 1, max: 7, step: 1, fmt: (v) => `${v} röster` },
  { key: 'spread', label: 'Detune', min: 0, max: 50, step: 1, fmt: (v) => `${v} cent` },

  { group: 'Oscillator 2', key: 'osc2Mode', label: 'Läge', options: [['mix', 'Mix'], ['fm', 'FM → osc 1']] },
  { key: 'osc2Wave', label: 'Vågform', options: WAVES },
  { key: 'osc2Level', label: 'Nivå', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'fmAmount', label: 'FM-djup', min: 0, max: 10, step: 0.1, fmt: (v) => v.toFixed(1) },
  { key: 'osc2Semi', label: 'Transp.', min: -24, max: 24, step: 1, fmt: signed('halvt.') },
  { key: 'osc2Fine', label: 'Fin', min: -50, max: 50, step: 1, fmt: signed('cent') },
  { key: 'noise', label: 'Brus', min: 0, max: 1, step: 0.01, fmt: pct },

  { group: 'Filter', key: 'filterType', label: 'Typ', options: [['lowpass', 'Lågpass'], ['highpass', 'Högpass'], ['bandpass', 'Bandpass']] },
  { key: 'cutoff', label: 'Cutoff', min: 40, max: 18000, log: true, fmt: hz },
  { key: 'q', label: 'Resonans', min: 0, max: 20, step: 0.1, fmt: (v) => v.toFixed(1) },
  { key: 'fEnv', label: 'Env-mängd', min: 0, max: 6, step: 0.1, fmt: (v) => `${v.toFixed(1)} okt` },
  { key: 'fAttack', label: 'Attack', min: 0.001, max: 4, log: true, fmt: sec },
  { key: 'fDecay', label: 'Decay', min: 0.01, max: 6, log: true, fmt: sec },
  { key: 'fSustain', label: 'Sustain', min: 0, max: 1, step: 0.01, fmt: pct },

  { group: 'Volymkurva', key: 'attack', label: 'Attack', min: 0.001, max: 4, log: true, fmt: sec },
  { key: 'decay', label: 'Decay', min: 0.01, max: 6, log: true, fmt: sec },
  { key: 'sustain', label: 'Sustain', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'release', label: 'Release', min: 0.01, max: 8, log: true, fmt: sec },
  { key: 'vol', label: 'Nivå', min: 0.1, max: 4, log: true, fmt: pct },

  { group: 'LFO', key: 'lfoTarget', label: 'Styr', options: [['off', 'Av'], ['pitch', 'Tonhöjd (vibrato)'], ['filter', 'Filter (wah)'], ['amp', 'Volym (tremolo)']] },
  { key: 'lfoRate', label: 'Hastighet', min: 0.05, max: 20, log: true, fmt: (v) => `${v.toFixed(2)} Hz` },
  { key: 'lfoDepth', label: 'Djup', min: 0, max: 1, step: 0.01, fmt: pct },

  { group: 'Effekter', key: 'drive', label: 'Drive', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'chorus', label: 'Chorus', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'delayMix', label: 'Delay', min: 0, max: 1, step: 0.01, fmt: pct },
  // Synk: delaytiden följer tempot (arpens och sequencerns) som ett notvärde; Av = fri tid i ms
  { key: 'delaySync', label: 'Synk', options: [['off', 'Av (fri tid)'], ['2', '1/2'], ['1.5', '1/4 punkterad'], ['1', '1/4'], ['0.75', '1/8 punkterad'], ['0.5', '1/8'], ['0.333', '1/8 triol'], ['0.25', '1/16']] },
  { key: 'delayTime', label: 'Delaytid', min: 0.05, max: 1.5, log: true, fmt: sec },
  { key: 'delayFeedback', label: 'Feedback', min: 0, max: 0.9, step: 0.01, fmt: pct },
  { key: 'reverbMix', label: 'Reverb', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'reverbSize', label: 'Rumsstorlek', min: 0.3, max: 10, log: true, fmt: sec },
  // Post-filter: sist i kedjan (filtrerar också eko och reverb) eller före delay och reverb
  { key: 'postFilter', label: 'Post-filter', options: [['off', 'Av'], ['lowpass', 'Lågpass'], ['highpass', 'Högpass'], ['bandpass', 'Bandpass']] },
  { key: 'postFreq', label: 'Frekvens', min: 20, max: 20000, log: true, fmt: hz },
  { key: 'postQ', label: 'Q', min: 0.1, max: 20, log: true, fmt: (v) => v.toFixed(1) },
  { key: 'postPos', label: 'Placering', options: [['after', 'Efter delay och reverb'], ['before', 'Före delay och reverb']] },
];

// Reglage som inte gör något i vissa lägen gråas ut.
// (Vocodern spelar med oscillatorerna: de är dess bärvåg)
const notOsc = (p) => p.model && p.model !== 'osc' && p.model !== 'vocoder';
const notPm = (p) => p.model !== 'string' && p.model !== 'modal';
const notFm = (p) => p.model !== 'fm';
const notWt = (p) => p.model !== 'wt';
const notVoice = (p) => p.model !== 'voice';
const notWind = (p) => p.model !== 'wind';
const notGrain = (p) => p.model !== 'grain';
// Reglage som hör till en annan motor döljs helt (en grupp utan synliga reglage döljs också)
const SYNTH_HIDDEN_WHEN = {
  pmExciter: (p) => p.model !== 'string',
  pmBody: (p) => p.model !== 'modal',
  pmDecay: notPm,
  pmBright: notPm,
  pmPos: notPm,
  ...Object.fromEntries(['osc1Wave', 'osc1Level', 'unison', 'spread', 'osc2Mode', 'osc2Wave', 'osc2Level',
    'fmAmount', 'osc2Semi', 'osc2Fine', 'noise'].map((k) => [k, notOsc])),
  ...Object.fromEntries(['fmAlgo', 'fmFb', 'fmDetune', ...FM_OP_PARAMS.map((d) => d.key)].map((k) => [k, notFm])),
  ...Object.fromEntries(['wtTable', 'wtPos', 'wtEnv', 'wtEnvTime', 'wtMove', 'wtMoveRate', 'wtUnison', 'wtSpread'].map((k) => [k, notWt])),
  ...Object.fromEntries(['voiceType', 'voiceVowel', 'voiceMove', 'voiceMoveRate', 'voiceBreath', 'voiceVib', 'voiceChoir', 'voiceSpread'].map((k) => [k, notVoice])),
  ...Object.fromEntries(['windKind', 'windPressure', 'windNoise', 'windBright', 'windVib', 'windAttack'].map((k) => [k, notWind])),
  ...Object.fromEntries(['vocBands', 'vocMic', 'vocRelease', 'vocShift', 'vocSib'].map((k) => [k, (p) => p.model !== 'vocoder'])),
  ...Object.fromEntries(['grainSource', 'grainPos', 'grainScan', 'grainSpread', 'grainSize', 'grainDensity', 'grainJitter', 'grainWidth'].map((k) => [k, notGrain])),
};
const SYNTH_DISABLED_WHEN = {
  pmExciter: (p) => p.model !== 'string',
  pmBody: (p) => p.model !== 'modal',
  pmDecay: (p) => !notOsc(p),
  pmBright: (p) => !notOsc(p),
  pmPos: (p) => !notOsc(p),
  osc1Wave: notOsc,
  osc1Level: notOsc,
  unison: notOsc,
  spread: notOsc,
  osc2Mode: notOsc,
  osc2Wave: notOsc,
  osc2Semi: notOsc,
  osc2Fine: notOsc,
  noise: notOsc,
  osc2Level: (p) => notOsc(p) || p.osc2Mode === 'fm',
  fmAmount: (p) => notOsc(p) || p.osc2Mode !== 'fm',
  fAttack: (p) => p.fEnv === 0,
  fDecay: (p) => p.fEnv === 0,
  fSustain: (p) => p.fEnv === 0,
  wtEnvTime: (p) => p.wtEnv === 0,
  wtMoveRate: (p) => p.wtMove === 0,
  wtSpread: (p) => p.wtUnison === 1,
  voiceMoveRate: (p) => p.voiceMove === 0,
  voiceSpread: (p) => p.voiceChoir === 1,
  lfoRate: (p) => p.lfoTarget === 'off',
  lfoDepth: (p) => p.lfoTarget === 'off',
  delaySync: (p) => p.delayMix === 0,
  delayTime: (p) => p.delayMix === 0 || (p.delaySync && p.delaySync !== 'off'), // synkad: tempot bestämmer
  delayFeedback: (p) => p.delayMix === 0,
  reverbSize: (p) => p.reverbMix === 0,
  postFreq: (p) => !p.postFilter || p.postFilter === 'off',
  postQ: (p) => !p.postFilter || p.postFilter === 'off',
  postPos: (p) => !p.postFilter || p.postFilter === 'off',
};

// Delaytiden i sekunder: fri, eller synkad till tempot (taktslag per eko × sekunder per taktslag)
function delaySeconds(p) {
  const beats = Number(p.delaySync);
  if (!p.delaySync || p.delaySync === 'off' || !beats) return p.delayTime;
  const bpm = (typeof ui !== 'undefined' && Number(ui.arpBpm?.value)) || 120;
  return Math.min(3.9, beats * 60 / bpm);
}

// ---------- Presets ----------
const SYNTH_DEFAULTS = {
  model: 'osc', octave: 0, pmExciter: 'pluck', pmBody: 'marimba', pmDecay: 3, pmBright: 0.6, pmPos: 0.2,
  osc1Wave: 'triangle', osc1Level: 1, unison: 1, spread: 0,
  osc2Mode: 'mix', osc2Wave: 'sine', osc2Level: 0, fmAmount: 0, osc2Semi: 0, osc2Fine: 0, noise: 0,
  // FM-motorn (ett enkelt elpiano som utgångsläge)
  fmAlgo: '5', fmFb: 0, fmDetune: 3,
  op1Ratio: 1, op1Level: 1, op1Attack: 0.002, op1Decay: 2.5, op1Sustain: 0.15,
  op2Ratio: 1, op2Level: 0.3, op2Attack: 0.002, op2Decay: 0.8, op2Sustain: 0.15,
  op3Ratio: 1, op3Level: 0.45, op3Attack: 0.002, op3Decay: 1.5, op3Sustain: 0.05,
  op4Ratio: 14, op4Level: 0.2, op4Attack: 0.002, op4Decay: 0.12, op4Sustain: 0,
  // Vågtabellmotorn
  wtTable: 'basic', wtPos: 0.35, wtEnv: 0, wtEnvTime: 1, wtMove: 0, wtMoveRate: 0.3, wtUnison: 1, wtSpread: 12,
  // Röst, Blås och Granulär
  voiceType: 'alto', voiceVowel: 0.5, voiceMove: 0, voiceMoveRate: 0.3, voiceBreath: 0.15, voiceVib: 0.4, voiceChoir: 1, voiceSpread: 12,
  windKind: 'flute', windPressure: 0.5, windNoise: 0.3, windBright: 0.5, windVib: 0.3, windAttack: 0.06,
  grainSource: 'choir', grainPos: 0.5, grainScan: 0, grainSpread: 0.15, grainSize: 0.12, grainDensity: 30, grainJitter: 8, grainWidth: 0.7,
  vocBands: 16, vocMic: 1, vocRelease: 0.008, vocShift: 0, vocSib: 0.3,
  filterType: 'lowpass', cutoff: 18000, q: 0.7, fEnv: 0, fAttack: 0.01, fDecay: 0.3, fSustain: 1,
  attack: 0.01, decay: 0.15, sustain: 0.7, release: 0.25, vol: 1,
  lfoTarget: 'off', lfoRate: 5, lfoDepth: 0,
  drive: 0, chorus: 0, delayMix: 0, delaySync: 'off', delayTime: 0.3, delayFeedback: 0.3, reverbMix: 0.1, reverbSize: 2,
  postFilter: 'off', postFreq: 1000, postQ: 0.7, postPos: 'after',
};

// Varje preset ändrar bara det som skiljer sig från SYNTH_DEFAULTS.
const SYNTH_PRESETS = {
  'Elpiano': {
    osc1Wave: 'sine', osc2Mode: 'fm', osc2Wave: 'sine', fmAmount: 1.6,
    attack: 0.003, decay: 1.4, sustain: 0.25, release: 0.6,
    lfoTarget: 'amp', lfoRate: 4, lfoDepth: 0.25,
    chorus: 0.35, reverbMix: 0.22, reverbSize: 1.8,
  },
  'Varm pad': {
    osc1Wave: 'sawtooth', unison: 5, spread: 14,
    osc2Wave: 'warm', osc2Level: 0.5, osc2Semi: -12,
    cutoff: 900, q: 1.5, fEnv: 1.5, fAttack: 0.6, fDecay: 1.5, fSustain: 0.4,
    attack: 0.35, decay: 1, sustain: 0.8, release: 1.6,
    lfoTarget: 'filter', lfoRate: 0.25, lfoDepth: 0.2,
    chorus: 0.6, reverbMix: 0.45, reverbSize: 4.5,
  },
  'Supersaw-lead': {
    osc1Wave: 'sawtooth', unison: 7, spread: 22,
    osc2Wave: 'sawtooth', osc2Level: 0.4, osc2Semi: 12,
    cutoff: 2500, q: 3, fEnv: 2, fAttack: 0.005, fDecay: 0.35, fSustain: 0.5,
    attack: 0.005, decay: 0.2, sustain: 0.85, release: 0.3,
    lfoTarget: 'pitch', lfoRate: 5.5, lfoDepth: 0.12,
    drive: 0.25, delayMix: 0.22, delayTime: 0.375, delayFeedback: 0.35, reverbMix: 0.2, reverbSize: 2.5,
  },
  'Pluck': {
    osc1Wave: 'sawtooth', osc2Wave: 'square', osc2Level: 0.35, osc2Semi: 12, osc2Fine: 6,
    cutoff: 350, q: 7, fEnv: 4.5, fAttack: 0.001, fDecay: 0.22, fSustain: 0,
    attack: 0.002, decay: 0.6, sustain: 0, release: 0.4,
    delayMix: 0.3, delayTime: 0.28, delayFeedback: 0.45, reverbMix: 0.25, reverbSize: 2.2,
  },
  'Bas': {
    octave: -1, // basljuden klingar en oktav under rutornas toner
    osc1Wave: 'square', osc2Wave: 'sine', osc2Level: 0.9, osc2Semi: -12,
    cutoff: 500, q: 4, fEnv: 2.2, fAttack: 0.002, fDecay: 0.18, fSustain: 0.15,
    attack: 0.004, decay: 0.3, sustain: 0.8, release: 0.12,
    drive: 0.35, reverbMix: 0,
  },
  'Klocka': {
    // FM-djup 1,5: grundtonen hörs i anslaget (vid 2,4–2,5 försvinner den helt och örat hör en
    // ton en oktav under), deltonerna på 2,5× och 4,5× ger klockklangen.
    osc1Wave: 'sine', osc2Mode: 'fm', osc2Wave: 'sine', fmAmount: 1.5, osc2Semi: 22, osc2Fine: -31,
    attack: 0.001, decay: 2.5, sustain: 0, release: 2.5,
    delayMix: 0.18, delayTime: 0.5, delayFeedback: 0.3, reverbMix: 0.45, reverbSize: 5,
  },
  'Orgel': {
    osc1Wave: 'organ',
    attack: 0.008, decay: 0.1, sustain: 1, release: 0.12,
    lfoTarget: 'pitch', lfoRate: 6.2, lfoDepth: 0.07,
    drive: 0.15, chorus: 0.55, reverbMix: 0.3, reverbSize: 2.2,
  },
  'Rymd': {
    osc1Wave: 'vox', unison: 3, spread: 10, noise: 0.12,
    cutoff: 1400, q: 6,
    attack: 0.5, decay: 2, sustain: 0.8, release: 3,
    lfoTarget: 'filter', lfoRate: 0.12, lfoDepth: 0.55,
    delayMix: 0.35, delayTime: 0.6, delayFeedback: 0.6, reverbMix: 0.6, reverbSize: 8,
  },
  'Chip': {
    osc1Wave: 'pulse',
    attack: 0.001, decay: 0.12, sustain: 0.6, release: 0.06,
    lfoTarget: 'pitch', lfoRate: 7, lfoDepth: 0.1,
    delayMix: 0.2, delayTime: 0.16, delayFeedback: 0.3, reverbMix: 0.08, reverbSize: 1,
  },
  // Vanliga instrument (fysisk modell för de som slås eller knäpps, oscillatorer för resten)
  'Piano': {
    model: 'string', pmExciter: 'hammer', pmDecay: 4.5, pmBright: 0.6, pmPos: 0.12,
    release: 0.5, chorus: 0.1, reverbMix: 0.25, reverbSize: 2.5,
  },
  'Gitarr': {
    model: 'string', pmExciter: 'pluck', pmDecay: 3.5, pmBright: 0.55, pmPos: 0.18,
    release: 0.4, reverbMix: 0.2, reverbSize: 2,
  },
  'Elgitarr': {
    model: 'string', pmExciter: 'pluck', pmDecay: 6, pmBright: 0.75, pmPos: 0.1,
    cutoff: 4500, release: 0.3,
    drive: 0.6, chorus: 0.2, delayMix: 0.2, delayTime: 0.33, delayFeedback: 0.3, reverbMix: 0.2,
  },
  'Kontrabas': {
    octave: -1,
    model: 'string', pmExciter: 'pluck', pmDecay: 2, pmBright: 0.25, pmPos: 0.25,
    release: 0.25, reverbMix: 0.1,
  },
  'Stråkar': {
    osc1Wave: 'sawtooth', unison: 5, spread: 12,
    cutoff: 2600, q: 0.8, fEnv: 0.8, fAttack: 0.3, fDecay: 1, fSustain: 0.7,
    attack: 0.28, decay: 0.5, sustain: 0.9, release: 0.9,
    lfoTarget: 'pitch', lfoRate: 5.2, lfoDepth: 0.06,
    chorus: 0.4, reverbMix: 0.4, reverbSize: 3.5,
  },
  'Blås': {
    osc1Wave: 'sawtooth', unison: 2, spread: 6,
    cutoff: 650, q: 1.2, fEnv: 2.4, fAttack: 0.06, fDecay: 0.4, fSustain: 0.55,
    attack: 0.04, decay: 0.3, sustain: 0.85, release: 0.2,
    lfoTarget: 'pitch', lfoRate: 5, lfoDepth: 0.04,
    drive: 0.15, reverbMix: 0.25, reverbSize: 2.2,
  },
  'Panflöjt': {
    osc1Wave: 'sine', osc2Wave: 'triangle', osc2Level: 0.2, osc2Semi: 12, noise: 0.08,
    cutoff: 3500, attack: 0.07, decay: 0.3, sustain: 0.85, release: 0.3,
    lfoTarget: 'pitch', lfoRate: 5, lfoDepth: 0.05,
    reverbMix: 0.4, reverbSize: 3.5,
  },
  'Dragspel': {
    // Två lätt ostämda röster som svävar mot varandra (musette)
    osc1Wave: 'sawtooth', osc2Wave: 'sawtooth', osc2Level: 0.8, osc2Fine: 12,
    cutoff: 2200, q: 1, attack: 0.05, decay: 0.2, sustain: 0.9, release: 0.12,
    lfoTarget: 'amp', lfoRate: 5.5, lfoDepth: 0.08,
    reverbMix: 0.2, reverbSize: 2,
  },
  'Kör': {
    osc1Wave: 'vox', unison: 4, spread: 10,
    cutoff: 3000, attack: 0.3, decay: 0.6, sustain: 0.85, release: 1,
    lfoTarget: 'pitch', lfoRate: 5, lfoDepth: 0.04,
    chorus: 0.4, reverbMix: 0.5, reverbSize: 4,
  },
  'Sitar': {
    model: 'string', pmExciter: 'pluck', pmDecay: 4, pmBright: 0.95, pmPos: 0.05,
    release: 0.5, delayMix: 0.15, delayTime: 0.4, delayFeedback: 0.3, reverbMix: 0.3, reverbSize: 3,
  },
  'Enkel': {},
};
const DEFAULT_PRESET = 'Elpiano';
const presetParams = (name) => ({ ...SYNTH_DEFAULTS, ...SYNTH_PRESETS[name] });

// ---------- Motorn ----------
const NOTE_LOOKAHEAD = 0.015; // s, se noteOn
const FM_MOD_SCALE = 6;
// Motorernas grundnivå (uppmätt mot oscillatorljuden)
const STRING_GAIN = { pluck: 2.6, hammer: 1.3, bow: 0.7 };
const WT_GAIN = 1.4; // en modulator på full nivå = moduleringsindex 6 (mycket ljust)
const VWG_GAIN = { voice: 5.4, wind: 5.7, grain: 4.5 }; // Röst, Blås, Granulär (uppmätt mot oscillatorljuden)
// Läge på rutan: motorns två klangkontroller i en ljudtrådsnod
const nodeCtls = (node) => [node.parameters.get('ctl'), node.parameters.get('ctl2')];
// Ljudtrådsnoder för röster återanvänds (pm-worklet.js: registerPooled). Safari/WebKit blir
// långsammare för varje sådan nod som skapas, även efter att den släppts – med sequencer eller ackord
// i ett par minuter hann ljudtråden till slut inte med (hack). En nod vars ton är slut läggs i en pool
// per ljudklocka och typ, och nästa ton av samma typ tar den därifrån med nya inställningar.
const WORKLET_POOL_MAX = 48; // per typ: fler än så behövs inte samtidigt (röstaket är 32)
function workletNode(ctx, name, channels, opts) {
  const key = `${name}:${channels}`;
  const pool = ctx.workletPool || (ctx.workletPool = new Map());
  const node = pool.get(key)?.pop();
  if (node) {
    node.port.postMessage({ reset: opts });
    return node;
  }
  const n = new AudioWorkletNode(ctx, name, {
    numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [channels], processorOptions: { ...opts, pooled: true },
  });
  n.poolKey = key;
  return n;
}
// Tonen är slut: koppla loss noden, nollställ dess parametrar och lägg den i poolen
const endNode = (node) => {
  try { node.disconnect(); } catch {}
  if (!node.poolKey || !node.context?.workletPool) { try { node.port.close(); } catch {} return; }
  node.parameters.forEach((prm) => {
    try { prm.cancelScheduledValues(0); prm.value = prm.defaultValue; } catch {}
  });
  const pool = node.context.workletPool;
  const list = pool.get(node.poolKey) || [];
  pool.set(node.poolKey, list);
  if (list.length < WORKLET_POOL_MAX) list.push(node);
  else try { node.port.close(); } catch {}
};

// Strängmodellen (AudioWorklet). Samma ?v= som den här filen, så att nya versioner hämtas.
const PM_WORKLET_URL = `js/pm-worklet.js${document.currentScript ? new URL(document.currentScript.src).search : ''}`;

// Felsökning av knaster: ?diag=one,norev,nocomp,nomaster,nochorus,nodelay i adressen slår av delar av
// ljudkedjan (one = en ljudmotor för Toner och Ackord, som förr). Bara för att ringa in vad som hackar.
const AUDIO_DIAG = new Set((new URLSearchParams(location.search).get('diag') || '').split(',').map((s) => s.trim()).filter(Boolean));

// Ett AudioParam som bara behöver uppdateras en gång per block (128 sampel): mycket billigare,
// särskilt för filter (som annars räknar om sina koefficienter för varje sampel) och i Safari.
function kRate(param) {
  try { param.automationRate = 'k-rate'; } catch { /* äldre webbläsare: som förut */ }
}

// Högst så här många röster per motor. Fler: de äldsta som redan släppts (och bara klingar ut) tonas
// bort på 10 ms. Toner som hålls rörs aldrig. Håller processorn på jorden med långa svansar och
// sequencer/arpeggio som spelar många toner. Android-telefoner orkar betydligt färre: där är taket lägre.
const IS_ANDROID = /Android/i.test(navigator.userAgent);
const MAX_VOICES = IS_ANDROID ? 12 : 32;
// Taket just nu: sänks tillfälligt när ljudet börjar hacka (js/audio.js: ljudvakten), och går
// sedan sakta tillbaka till MAX_VOICES
const voiceBudget = { cap: MAX_VOICES };
// En motor som varit helt tyst så här länge (s) kopplas bort från slutmixen och räknas inte alls
// (reverb, chorus, delay …), tills nästa ton väcker den.
const ENGINE_SLEEP_AFTER = 2;

// Vocoderns frekvensområde och nivå (VOC_GAIN uppmätt: med brus på ca −23 dBFS i mikrofonen låter en ton
// ungefär lika starkt som samma ton utan vocoder – inom 1,5 dB för 8–32 band)
const VOC_LO = 110;
const VOC_HI = 7600;
const VOC_GAIN = 220;
let vocRect = null;
function vocRectCurve() {
  if (vocRect) return vocRect;
  vocRect = new Float32Array(1025);
  for (let i = 0; i < vocRect.length; i++) vocRect[i] = Math.abs(i / 512 - 1);
  return vocRect;
}

class SynthEngine {
  // out: dit motorn spelar (slutmixen med gemensam limiter, js/audio.js); annars direkt till högtalarna.
  // opts.dynamics = false: ingen egen kompressor och toppbegränsare (effektplattan, js/fxpad.js: ljudet
  // som kommer in har redan gått genom motorernas).
  constructor(ctx, params, out = ctx.destination, opts = {}) {
    this.ctx = ctx;
    this.p = { ...params };
    this.waveCache = {};

    // Ingång för alla röster (och uppladdade ljudfiler)
    this.input = ctx.createGain();

    // Drive (mjuk distorsion)
    this.shaper = ctx.createWaveShaper();
    this.shaper.oversample = '4x';
    this.driveOut = ctx.createGain();
    this.shaper.connect(this.driveOut);
    this.driveOn = null; // ingången kopplas i updateEffects: via shapern bara när drive används

    // Bus = torr signal + chorus
    this.bus = ctx.createGain();
    this.driveOut.connect(this.bus);

    // Chorus: två korta, svajande delays panorerade vänster/höger
    this.chorusMix = ctx.createGain();
    this.chorusDepth = [];
    for (const [rate, pan] of [[0.31, -0.7], [0.43, 0.7]]) {
      const d = ctx.createDelay(0.1);
      d.delayTime.value = 0.015;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = rate;
      const depth = ctx.createGain();
      lfo.connect(depth).connect(d.delayTime);
      lfo.start();
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      if (!AUDIO_DIAG.has('nochorus')) this.driveOut.connect(d);
      d.connect(p).connect(this.chorusMix);
      this.chorusDepth.push(depth);
    }
    this.chorusMix.connect(this.bus);
    // Efter bus: post-filtret när det ligger före delay och reverb (kopplas i updateEffects)
    this.busOut = ctx.createGain();

    // Delay med mörkare repetitioner (lågpass i återkopplingen)
    this.delay = ctx.createDelay(4); // (synkad 1/2 i långsamt tempo blir lång)
    this.delayFb = ctx.createGain();
    const fbTone = ctx.createBiquadFilter();
    fbTone.frequency.value = 3500;
    this.delayMix = ctx.createGain();
    if (!AUDIO_DIAG.has('nodelay')) this.busOut.connect(this.delay);
    this.delay.connect(fbTone).connect(this.delayFb).connect(this.delay);
    this.delay.connect(this.delayMix);

    // Reverb (konvolution med en genererad reverb)
    this.convolver = ctx.createConvolver();
    this.reverbMix = ctx.createGain();
    if (!AUDIO_DIAG.has('norev')) {
      this.busOut.connect(this.convolver);
      this.delayMix.connect(this.convolver); // ekon får också reverb
    }
    this.convolver.connect(this.reverbMix);

    // Ut: volym -> kompressor (håller nere toppar när många toner spelas)
    this.volume = ctx.createGain();
    // Post-filter (lågpass, högpass eller bandpass): efter alla effekter, eller före delay och reverb
    // (efter drive och chorus). Av: förbi filtret. Kopplas i updateEffects.
    this.postIn = ctx.createGain();
    this.postFilter = ctx.createBiquadFilter();
    this.postOn = undefined; // (null = Av, annars plats och typ)
    this.busOut.connect(this.postIn);
    this.delayMix.connect(this.postIn);
    this.reverbMix.connect(this.postIn);
    // Tidskonstanterna är lugna med flit: en kompressor eller limiter som reagerar snabbt (1–5 ms in,
    // 0,1–0,2 s ut) ändrar nivån inom varje svängning på mörka, ihållande toner – det hörs som lätt
    // distorsion när man håller flera toner (orgel, Jazz-FM, pad), även med Drive av.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 4;
    comp.attack.value = 0.01;
    comp.release.value = 0.3;
    // Toppbegränsare sist: när många toner klingar samtidigt (snabba ackordbyten, lång release)
    // får summan aldrig gå över 0 dB – annars klipper ljudkortet hårt och det "blippar". Den tar bara
    // de högsta topparna (−1 dB, mjukt knä); slutmixens tak (js/audio.js) fångar resten.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.knee.value = 3;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.3;
    // Webbläsaren höjer automatiskt nivån efter kompressorerna – ta bort det igen, så att en ensam ton
    // låter lika starkt som förut
    const makeup = ctx.createGain();
    makeup.gain.value = 0.95;
    if (opts.dynamics === false) { makeup.gain.value = 1; this.volume.connect(makeup).connect(out); }
    else if (AUDIO_DIAG.has('nocomp')) this.volume.connect(makeup).connect(out);
    else this.volume.connect(comp).connect(limiter).connect(makeup).connect(out);
    Object.assign(this, { comp, limiter, makeup }); // (för mätning och felsökning)

    // Viloläge: tyst motor kopplas bort från slutmixen (se ENGINE_SLEEP_AFTER). En analysator lyssnar
    // efter tystnad medan motorn är vaken. (Inte vid offline-rendering, t.ex. nivåmätning.)
    this.out = out;
    this.voices = new Set();
    this.awake = true;
    this.lastWake = 0;
    this.quiet = 0;
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 512;
    this.meterBuf = new Float32Array(this.meter.fftSize);
    makeup.connect(this.meter);
    if (typeof OfflineAudioContext === 'undefined' || !(ctx instanceof OfflineAudioContext)) {
      this.sleepTimer = setInterval(() => this.checkSleep(), 1000);
    }

    // Brus (en sekund som loopas)
    this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    // Vibrato-LFO som alla röster delar. Varje röst har ett eget djup (0 = inget vibrato),
    // som styrs av hur man vickar pekaren över rutan (js/vibrato.js).
    this.vibLfo = ctx.createOscillator();
    this.vibLfo.frequency.value = 5.5;
    this.vibLfo.start();

    // Fysisk modell, FM, Wavetable m.fl. räknas i ljudtråden (pm-worklet.js). Tills den laddats spelas
    // en reserv med inbyggda noder. Modulen laddas först när ett ljud behöver den: Safari renderar då
    // allt ljud i en egen tråd, och vanliga oscillatorljud (Elpiano, Orgel …) klarar sig utan.
    this.pmReady = false;
    this.ready = Promise.resolve();
    this.loadWorklet();

    this.reverbBuiltSize = null;
    this.updateEffects();
  }

  // Laddar ljudtrådens motorer om ljudet behöver dem (en gång per ljudklocka, delas av motorerna)
  loadWorklet() {
    const { ctx } = this;
    if (this.pmLoading || !ctx.audioWorklet || !notOsc(this.p)) return this.ready;
    this.pmLoading = true;
    if (!ctx.pmModule) ctx.pmModule = ctx.audioWorklet.addModule(PM_WORKLET_URL);
    this.ready = ctx.pmModule.then(() => {
      this.pmReady = true;
      if (this.p.model === 'wt') this.warmWavetable(this.p.wtTable);
      if (this.p.model === 'grain') this.warmGrain(this.p.grainSource);
    }).catch(() => {});
    return this.ready;
  }

  setVolume(v) {
    this.volume.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  // Spela till en annan plats (effektplattan eller slutmixen, js/fxpad.js)
  setOut(node) {
    if (node === this.out) return;
    if (this.awake) {
      try { this.makeup.disconnect(this.out); } catch {}
      this.makeup.connect(node);
    }
    this.out = node;
  }

  // Väck motorn (anropas av varje ton, och av trumset, ljudfiler och XY som spelar genom den)
  wake() {
    this.lastWake = this.ctx.currentTime;
    this.quiet = 0;
    if (this.awake) return;
    this.makeup.connect(this.out);
    this.makeup.connect(this.meter);
    this.awake = true;
  }

  // Somna om inga röster finns, inget spelats på ett tag och det är helt tyst (även reverbens svans)
  checkSleep() {
    if (!this.awake || this.ctx.state !== 'running') return;
    if (this.keepAwake) { this.quiet = 0; return; } // (effektplattan medan den är på)
    if (this.voices.size || this.ctx.currentTime - this.lastWake < ENGINE_SLEEP_AFTER) { this.quiet = 0; return; }
    this.meter.getFloatTimeDomainData(this.meterBuf);
    let peak = 0;
    for (const v of this.meterBuf) peak = Math.max(peak, Math.abs(v));
    this.quiet = peak < 1e-5 ? this.quiet + 1 : 0;
    if (this.quiet < 2) return;
    this.makeup.disconnect();
    this.awake = false;
  }

  // Tak på antalet röster: tona bort de äldsta släppta
  limitVoices() {
    const cap = voiceBudget.cap;
    if (this.voices.size < cap) return;
    // Bara röster som verkligen släppts: arpeggiatorn och sequencern planerar släppet redan när tonen
    // planeras, och de tonerna (som inte hörts än, eller ännu hålls) ska inte tas bort – det var så
    // toner föll bort när snabb strum fyllde taket.
    const now = this.ctx.currentTime;
    const released = [...this.voices].filter((v) => v.released && v.released <= now).sort((a, b) => a.released - b.released);
    for (const v of released) {
      if (this.voices.size < cap) break;
      v.kill();
    }
  }

  // Ljudet hackar: tona bort alla toner som släppts och redan klingat ut en stund (svansen hörs knappt,
  // men räknas fortfarande). Toner som hålls, och de som nyss släppts, rörs inte.
  shedVoices(olderThan = 0.15) {
    const now = this.ctx.currentTime;
    [...this.voices].forEach((v) => { if (v.released && now - v.released > olderThan) v.kill(); });
  }

  setParams(params) {
    this.p = { ...params };
    this.updateEffects();
  }

  set(key, value) {
    this.p[key] = value;
    this.updateEffects();
  }

  // Effekterna ändras direkt, även medan toner spelar.
  updateEffects() {
    const { ctx, p } = this;
    this.loadWorklet();
    if (p.model === 'wt') this.warmWavetable(p.wtTable);
    if (p.model === 'grain') this.warmGrain(p.grainSource);
    const t = ctx.currentTime;
    const smooth = (param, v) => param.setTargetAtTime(v, t, 0.03);
    this.vocoderSync();

    // Drive: tanh-kurva. Kurvan förstärker svaga signaler ungefär k gånger,
    // så nivån sänks efteråt för att drive ska ge mer distorsion, inte bara mer volym.
    const k = 1 + p.drive * 30;
    // Drive av: förbi shapern (den räknar med 4× översampling även när kurvan är tom)
    if (this.driveOn !== p.drive > 0) {
      this.driveOn = p.drive > 0;
      try { this.input.disconnect(); } catch {}
      this.input.connect(this.driveOn ? this.shaper : this.driveOut);
    }
    if (p.drive > 0) {
      // Kurvan byggs om bara när drive ändrats märkbart (1 %): att byta kurva är dyrt och kan knäppa
      if (this.shaperDrive == null || this.shaperDrive === 0 || Math.abs(this.shaperDrive - p.drive) >= 0.01) {
        const curve = new Float32Array(1024);
        for (let i = 0; i < curve.length; i++) {
          const x = (i / (curve.length - 1)) * 2 - 1;
          curve[i] = Math.tanh(k * x) / Math.tanh(k);
        }
        this.shaper.curve = curve;
        this.shaperDrive = p.drive;
      }
      smooth(this.driveOut.gain, Math.pow(k, -0.85));
    } else {
      if (this.shaperDrive) this.shaper.curve = null;
      this.shaperDrive = 0;
      smooth(this.driveOut.gain, 1);
    }

    smooth(this.chorusMix.gain, p.chorus * 0.8);
    this.chorusDepth.forEach((g) => smooth(g.gain, 0.001 + p.chorus * 0.004));

    smooth(this.delay.delayTime, delaySeconds(p));
    smooth(this.delayFb.gain, p.delayFeedback);
    smooth(this.delayMix.gain, p.delayMix * 0.7);

    smooth(this.reverbMix.gain, p.reverbMix * 1.2);

    // Post-filter. Webbläsarens låg- och högpass tar Q i dB (resonanstoppen), bandpass som vanligt Q:
    // räkna om, så att reglaget betyder samma sak för alla tre (0,7 = rakt, högre = tydlig topp).
    const postType = ['lowpass', 'highpass', 'bandpass'].includes(p.postFilter) ? p.postFilter : null;
    const before = !!postType && p.postPos === 'before';
    const postKey = postType ? `${before ? 'before' : 'after'}:${postType}` : null;
    if (this.postOn !== postKey) {
      [this.bus, this.postIn, this.postFilter].forEach((n) => { try { n.disconnect(); } catch {} });
      if (before) this.bus.connect(this.postFilter).connect(this.busOut); // före delay och reverb
      else this.bus.connect(this.busOut);
      if (postType && !before) this.postIn.connect(this.postFilter).connect(this.volume); // sist
      else this.postIn.connect(this.volume);
      if (postType) this.postFilter.type = postType;
      this.postOn = postKey;
    }
    if (postType) {
      const f = Math.min(ctx.sampleRate / 2 - 100, Math.max(20, Number(p.postFreq) || 1000));
      const q = Math.min(20, Math.max(0.1, Number(p.postQ) || 0.7));
      smooth(this.postFilter.frequency, f);
      smooth(this.postFilter.Q, postType === 'bandpass' ? q : 20 * Math.log10(q));
    }
    if (this.reverbBuiltSize !== p.reverbSize) {
      // Att bygga om reverben tar lite tid – vänta tills reglaget står still.
      clearTimeout(this.reverbTimer);
      const build = () => {
        this.convolver.buffer = this.makeImpulse(this.p.reverbSize);
        this.reverbBuiltSize = this.p.reverbSize;
      };
      if (this.reverbBuiltSize === null) build();
      else this.reverbTimer = setTimeout(build, 150);
    }
  }

  // Stereo-brus som klingar av = en enkel men fin reverb.
  makeImpulse(seconds) {
    const rate = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(rate * seconds));
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const fadeIn = Math.min(1, i / (rate * 0.004));
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3) * fadeIn;
      }
    }
    return buf;
  }

  makeOsc(wave, freq) {
    const o = this.ctx.createOscillator();
    // Vibrato, böjning och Läge på rutan räcker att uppdatera en gång per block (128 sampel, ca 3 ms).
    // Per sampel kostar det en potensberäkning per oscillator och sampel – tungt i Safari.
    // (FM går till frequency, som fortfarande räknas per sampel.)
    kRate(o.detune);
    if (BUILTIN_WAVES.has(wave)) o.type = wave;
    else {
      if (!this.waveCache[wave]) {
        const [real, imag] = harmonicsFor(wave);
        this.waveCache[wave] = this.ctx.createPeriodicWave(real, imag);
      }
      o.setPeriodicWave(this.waveCache[wave]);
    }
    o.frequency.value = freq;
    return o;
  }

  // Fysisk modell: en sträng (AudioWorklet) eller en resonanskropp (bandpassfilter som ringer).
  addModelVoice(p, freq, t, out, detunes, onRelease, onEnd, level = 1, ctls = []) {
    const { ctx } = this;
    if (CTL_MODELS.has(p.model)) { this.addVwgVoice(p, freq, t, out, detunes, onRelease, onEnd, ctls); return; }
    if (p.model === 'fm') { this.addFmVoice(p, freq, t, out, detunes, onRelease, onEnd, level, ctls); return; }
    if (p.model === 'wt') { this.addWtVoice(p, freq, t, out, detunes, onRelease, onEnd, ctls); return; }
    if (p.model === 'string' && this.pmReady) {
      const node = workletNode(ctx, 'pm-string', 1,
        { start: t, decay: p.pmDecay, bright: p.pmBright, pos: p.pmPos, exciter: p.pmExciter });
      node.parameters.get('frequency').value = freq;
      detunes.push(node.parameters.get('detune'));
      ctls.push(nodeCtls(node));
      // Nivå per anslag (uppmätt): knäppt sträng är svagast, stråke starkast
      const g = ctx.createGain();
      g.gain.value = STRING_GAIN[p.pmExciter] || 1;
      node.connect(g).connect(out);
      onRelease.push((r, end) => node.port.postMessage({ release: r, end }));
      onEnd.push(() => endNode(node));
      return;
    }
    // Resonanskropp (också reserv för strängen om ljudtråden inte hunnit laddas)
    const body = PM_BODIES[p.model === 'modal' ? p.pmBody : 'bar'] || PM_BODIES.marimba;
    const sr = ctx.sampleRate;
    // Anslaget: en kort puls – hårdare klubba (ljusare) = kortare puls = fler höga deltoner
    // (högst en halv period: en längre puls släcker grundtonen, och höga toner blir nästan tysta)
    const len = Math.max(2, Math.min(Math.round(sr * (0.0004 + 0.008 * (1 - p.pmBright) ** 2)), Math.round((sr / freq) * 0.5)));
    // Deltonens styrka: kroppens egen, anslagspunkten och hur hård klubban är
    const weight = (k) => body.amps[k] * (0.3 + 0.7 * Math.abs(Math.sin(Math.PI * (k + 1) * p.pmPos)))
      * (k === 0 ? 1 : 0.3 + 0.7 * p.pmBright);
    const t60 = (ratio) => Math.max(0.03, p.pmDecay * Math.pow(ratio, -body.damp));
    if (this.pmReady) {
      const node = workletNode(ctx, 'pm-modal', 1, {
        start: t,
        ratios: body.ratios,
        // Normaliserat med summan, så att kroppar med många deltoner inte blir starkare
        amps: body.ratios.map((_, k) => (weight(k) / body.ratios.reduce((sum, __, j) => sum + weight(j), 0)) * 2.25),
        t60s: body.ratios.map(t60),
        pulseLen: len,
        noise: 0.25 * p.pmBright,
      });
      node.parameters.get('frequency').value = freq;
      detunes.push(node.parameters.get('detune'));
      ctls.push(nodeCtls(node));
      node.connect(out);
      onRelease.push((r, end) => node.port.postMessage({ end }));
      onEnd.push(() => endNode(node));
      return;
    }
    // Reserv med inbyggda filter (bara de första ögonblicken innan ljudtråden laddats)
    const buf = ctx.createBuffer(1, len + 8, sr);
    const d = buf.getChannelData(0);
    let area = 0;
    for (let i = 0; i < len; i++) {
      d[i] = Math.sin((Math.PI * i) / len) ** 2 * (1 + 0.25 * p.pmBright * (Math.random() * 2 - 1));
      area += d[i];
    }
    const hit = ctx.createBufferSource();
    hit.buffer = buf;
    hit.start(t);
    body.ratios.forEach((ratio, k) => {
      const fk = freq * ratio;
      if (fk > sr * 0.45) return; // över halva samplingsfrekvensen går inte
      const bw = 6.91 / (Math.PI * t60(ratio)); // bandbredd (Hz) som ger klingtiden
      const bq = ctx.createBiquadFilter();
      bq.type = 'bandpass';
      bq.frequency.value = fk;
      bq.Q.value = fk / bw;
      const w = weight(k);
      const g = ctx.createGain();
      g.gain.value = (w / ((2 * Math.PI * bw / sr) * area)) * 0.5; // ringningens styrka = w
      hit.connect(bq).connect(g).connect(out);
      detunes.push(bq.detune);
    });
    onEnd.push(() => hit.disconnect());
  }

  // FM-motorn: fyra operatorer i ljudtråden (pm-worklet.js, 'fm4'). Moduleringsdjupet minskar en
  // aning uppåt i registret (som på riktiga FM-syntar) så att höga toner inte blir vassa, och ökar
  // med anslagets styrka.
  addFmVoice(p, freq, t, out, detunes, onRelease, onEnd, level, ctls = []) {
    const { ctx } = this;
    const algo = FM_ALGOS[p.fmAlgo] || FM_ALGOS[1];
    const ops = [1, 2, 3, 4].map((k) => ({
      ratio: p[`op${k}Ratio`], level: p[`op${k}Level`], attack: p[`op${k}Attack`],
      decay: p[`op${k}Decay`], sustain: p[`op${k}Sustain`],
    }));
    if (!this.pmReady) {
      // Reserv de första ögonblicken innan ljudtråden laddats: operator 1 med sin närmaste modulator
      const car = this.makeOsc('sine', freq * ops[0].ratio);
      const m = algo.mods[0][0];
      if (m !== undefined) {
        const mod = this.makeOsc('sine', freq * ops[m].ratio);
        const g = ctx.createGain();
        g.gain.value = ops[m].level * FM_MOD_SCALE * freq * ops[m].ratio * 0.6;
        mod.connect(g).connect(car.frequency);
        mod.start(t);
        onRelease.push((r, end) => mod.stop(end));
      }
      const g = ctx.createGain();
      g.gain.value = 0.7;
      car.connect(g).connect(out);
      car.start(t);
      detunes.push(car.detune);
      onRelease.push((r, end) => car.stop(end));
      return;
    }
    const keyScale = Math.min(1.25, Math.max(0.35, Math.sqrt(330 / freq)));
    const node = workletNode(ctx, 'fm4', 1, {
      start: t, ops, mods: algo.mods, car: algo.car, fb: p.fmFb, detune: p.fmDetune,
      index: FM_MOD_SCALE * keyScale * (0.7 + 0.3 * Math.min(1, level)),
    });
    node.parameters.get('frequency').value = freq;
    detunes.push(node.parameters.get('detune'));
    ctls.push(nodeCtls(node));
    node.connect(out);
    onRelease.push((r, end) => node.port.postMessage({ end }));
    onEnd.push(() => endNode(node));
  }

  // Vågtabellmotorn (pm-worklet.js, 'wavetable'): stereo, med unisonrösterna spridda åt sidorna
  addWtVoice(p, freq, t, out, detunes, onRelease, onEnd, ctls = []) {
    const { ctx } = this;
    if (!this.pmReady) {
      // Reserv de första ögonblicken innan ljudtråden laddats
      const o = this.makeOsc(p.wtTable === 'organ' ? 'organ' : p.wtTable === 'vowel' ? 'vox' : 'sawtooth', freq);
      const g = ctx.createGain();
      g.gain.value = 0.6;
      o.connect(g).connect(out);
      o.start(t);
      detunes.push(o.detune);
      onRelease.push((r, end) => o.stop(end));
      return;
    }
    const node = workletNode(ctx, 'wavetable', 2, {
      start: t, table: p.wtTable, pos: p.wtPos, env: p.wtEnv, envTime: p.wtEnvTime,
      move: p.wtMove, moveRate: p.wtMoveRate, unison: p.wtUnison, spread: p.wtSpread,
    });
    node.parameters.get('frequency').value = freq;
    detunes.push(node.parameters.get('detune'));
    ctls.push(nodeCtls(node));
    const g = ctx.createGain();
    g.gain.value = WT_GAIN;
    node.connect(g).connect(out);
    onRelease.push((r, end) => node.port.postMessage({ end }));
    onEnd.push(() => endNode(node));
  }

  // Röst, Blås och Granulär (pm-worklet.js: 'voice', 'wind', 'grain'). ctls: motorns klangkontroll
  // (vokal, blåstryck, position i källan) som Läge på rutan kan styra.
  addVwgVoice(p, freq, t, out, detunes, onRelease, onEnd, ctls) {
    const { ctx } = this;
    if (!this.pmReady) {
      // Reserv de första ögonblicken innan ljudtråden laddats
      const o = this.makeOsc(p.model === 'voice' ? 'vox' : p.model === 'wind' ? 'sine' : 'triangle', freq);
      const g = ctx.createGain();
      g.gain.value = 0.6;
      o.connect(g).connect(out);
      o.start(t);
      detunes.push(o.detune);
      onRelease.push((r, end) => o.stop(end));
      return;
    }
    const opts = {
      voice: () => ({
        type: p.voiceType, vowel: p.voiceVowel, move: p.voiceMove, moveRate: p.voiceMoveRate,
        breath: p.voiceBreath, vib: p.voiceVib, voices: p.voiceChoir, spread: p.voiceSpread,
      }),
      wind: () => ({
        kind: p.windKind, pressure: p.windPressure, noise: p.windNoise, bright: p.windBright,
        vib: p.windVib, attack: p.windAttack,
      }),
      grain: () => ({
        source: p.grainSource, pos: p.grainPos, scan: p.grainScan, spread: p.grainSpread, size: p.grainSize,
        density: p.grainDensity, jitter: p.grainJitter, width: p.grainWidth,
      }),
    }[p.model]();
    const stereo = p.model !== 'wind';
    const node = workletNode(ctx, p.model, stereo ? 2 : 1, { start: t, ...opts });
    node.parameters.get('frequency').value = freq;
    detunes.push(node.parameters.get('detune'));
    ctls.push(nodeCtls(node));
    const g = ctx.createGain();
    g.gain.value = VWG_GAIN[p.model] || 1;
    node.connect(g).connect(out);
    onRelease.push((r, end) => node.port.postMessage({ release: r, end }));
    onEnd.push(() => endNode(node));
  }

  // Granulär: bygg ljudkällan i förväg, så att första tonen inte hackar
  warmGrain(source) {
    if (!this.pmReady || this.grainWarmed?.has(source)) return;
    (this.grainWarmed || (this.grainWarmed = new Set())).add(source);
    try {
      new AudioWorkletNode(this.ctx, 'grain', {
        numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { source, warm: true },
      });
    } catch {}
  }

  // Bygger vågtabellen i förväg (alla tonområden), så att första tonen inte hackar
  warmWavetable(table) {
    if (!this.pmReady || this.warmed?.has(table)) return;
    (this.warmed || (this.warmed = new Set())).add(table);
    try {
      new AudioWorkletNode(this.ctx, 'wavetable', {
        numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { table, warm: true },
      });
    } catch {}
  }

  // ---------- Vocoder ----------
  // Bärvågen (tonerna) och mikrofonen delas i lika många frekvensband. I varje band följer en
  // kuvertföljare mikrofonens styrka (likriktning + lågpass) och styr bärvågens volym i samma band.
  // Allt med inbyggda noder. Sibilans: mikrofonens högsta frekvenser (s, t, k) blandas in direkt,
  // men bara medan tonerna låter (bärvågens egen kuvertföljare öppnar dem).
  vocoderBank() {
    if (this.voc) return this.voc;
    const { ctx } = this;
    const carrier = ctx.createGain();
    const mod = ctx.createGain(); // mikrofonen/line-in (gånger Mikrofonnivå)
    const out = ctx.createGain();
    const sibHp = ctx.createBiquadFilter();
    sibHp.type = 'highpass';
    sibHp.frequency.value = 6000;
    sibHp.Q.value = 0.7;
    const sibVca = ctx.createGain();
    sibVca.gain.value = 0;
    const sibLevel = ctx.createGain();
    mod.connect(sibHp).connect(sibVca).connect(sibLevel).connect(out);
    // Bärvågens kuvert öppnar sibilansen
    const cRect = ctx.createWaveShaper();
    cRect.curve = vocRectCurve();
    const cLp = ctx.createBiquadFilter();
    cLp.type = 'lowpass';
    cLp.frequency.value = 20;
    cLp.Q.value = 0.5;
    const cAmt = ctx.createGain();
    cAmt.gain.value = 6;
    carrier.connect(cRect).connect(cLp).connect(cAmt).connect(sibVca.gain);
    this.voc = { carrier, mod, out, sibLevel, bands: [], n: 0, mic: null, live: false };
    return this.voc;
  }

  // Banden byggs om när antalet ändras; övrigt ställs om direkt. Mikrofonen öppnas när ljudet är en
  // vocoder och stängs när man byter ljud (js/livein.js).
  vocoderSync() {
    const { ctx, p } = this;
    const on = p.model === 'vocoder';
    if (!on && !this.voc) return;
    const v = this.vocoderBank();
    if (on !== v.live) {
      v.live = on;
      if (on) {
        v.out.connect(this.input);
        if (typeof liveInAcquire === 'function') {
          liveInAcquire(this).then((src) => {
            if (!src) return;
            if (!this.voc.live) { liveInRelease(this); return; }
            v.mic = src;
            src.connect(v.mod);
          });
        }
      } else {
        try { v.out.disconnect(); } catch {}
        if (v.mic) { try { v.mic.disconnect(v.mod); } catch {} v.mic = null; }
        if (typeof liveInRelease === 'function') liveInRelease(this);
      }
    }
    if (!on) return;
    const n = Math.min(32, Math.max(4, Math.round(Number(p.vocBands) || 16)));
    if (n !== v.n) this.vocoderBuild(n);
    const t = ctx.currentTime;
    const shift = Math.pow(2, (Number(p.vocShift) || 0) / 12);
    const fc = 1 / (2 * Math.PI * Math.min(0.2, Math.max(0.002, Number(p.vocRelease) || 0.008)));
    const top = ctx.sampleRate * 0.45;
    v.bands.forEach((b) => {
      b.cf.forEach((f) => f.frequency.setTargetAtTime(Math.min(top, b.f * shift), t, 0.03));
      b.lp.forEach((f) => f.frequency.setTargetAtTime(fc, t, 0.03));
    });
    v.mod.gain.setTargetAtTime(Math.min(8, Math.max(0.25, Number(p.vocMic) || 1)), t, 0.03);
    v.sibLevel.gain.setTargetAtTime((Number(p.vocSib) || 0) * 0.5, t, 0.03);
  }

  vocoderBuild(n) {
    const { ctx } = this;
    const v = this.voc;
    v.bands.forEach((b) => b.nodes.forEach((x) => { try { x.disconnect(); } catch {} }));
    const lo = VOC_LO, hi = VOC_HI;
    const bw = Math.log2(hi / lo) / n; // oktaver per band
    const r = Math.pow(2, bw);
    const q = Math.sqrt(r) / (r - 1);
    const curve = vocRectCurve();
    // Nivån per band: fler band = smalare band = svagare i varje (uppmätt, se README)
    const k = VOC_GAIN * Math.sqrt(n / 16);
    v.bands = [];
    for (let i = 0; i < n; i++) {
      const f = lo * Math.pow(hi / lo, (i + 0.5) / n);
      const bp = (freq) => {
        const b = ctx.createBiquadFilter();
        b.type = 'bandpass';
        b.frequency.value = freq;
        b.Q.value = q;
        return b;
      };
      const mf = [bp(f), bp(f)];
      const cf = [bp(f), bp(f)];
      const rect = ctx.createWaveShaper();
      rect.curve = curve;
      const lp = [0, 1].map(() => {
        const l = ctx.createBiquadFilter();
        l.type = 'lowpass';
        l.frequency.value = 20;
        l.Q.value = 0.5;
        return l;
      });
      const amt = ctx.createGain();
      amt.gain.value = k;
      const vca = ctx.createGain();
      vca.gain.value = 0;
      v.mod.connect(mf[0]).connect(mf[1]).connect(rect).connect(lp[0]).connect(lp[1]).connect(amt).connect(vca.gain);
      v.carrier.connect(cf[0]).connect(cf[1]).connect(vca).connect(v.out);
      v.bands.push({ f, cf, lp, nodes: [...mf, ...cf, rect, ...lp, amt, vca] });
    }
    v.n = n;
  }

  // Startar en ton. Returnerar en funktion som släpper den.
  // when (valfritt): ljudklockans tid då tonen ska börja (arpeggiatorn planerar i förväg).
  noteOn(note, level = 1, when = 0) {
    const { ctx } = this;
    const p = { ...this.p }; // tonen behåller sina inställningar även om reglagen ändras
    // Tonen planeras en aning framåt. ctx.currentTime kan ligga efter ljudtråden (särskilt Safari
    // på iPhone/iPad); hamnar starten i det förflutna kan webbläsaren hoppa över de korta förloppen
    // i början (FM-djup, filterkurva) och tonen låter "tom".
    const t = Math.max(ctx.currentTime + NOTE_LOOKAHEAD, when);
    const freq = 440 * Math.pow(2, (note + 12 * (p.octave || 0) - 69) / 12); // ljudets oktavläge
    const sources = [];
    const mixer = ctx.createGain();
    const carriers = [];
    const pitched = []; // alla oscillatorer som ska få vibrato
    const detunes = []; // tonhöjd (cent) för fysiska modeller – för LFO och vibrato
    const onRelease = []; // (r) => … när tonen släpps
    const onEnd = []; // städning när rösten tystnat
    const ctls = []; // [klang 1, klang 2] per ljudtrådsnod – motorns egna kontroller för Läge på rutan
    const feeds = []; // noder som styr tonhöjden (LFO, vibrato, läge): kopplas loss när rösten är slut
    let osc2Ctl = null; // Oscillatorer: oscillator 2:s nivå eller FM-djup (klang 2)

    // Rösten byggs med så få noder som möjligt: Safari hackar när många noder skapas och kopplas på en
    // gång (ackord, sequencer, arpeggio). Det som Läge på rutan och vibratot behöver skapas bara när
    // de används (inställningarna läses när tonen börjar).
    const posMode = this.posMode || 'off';
    const useVib = this.vibOn !== false;

    // Håller reda på när rösten är slut – behövs bara för ljudtrådsmotorerna (de andra har oscillatorer)
    if (WORKLET_MODELS.has(p.model)) {
      const life = ctx.createConstantSource();
      life.offset.value = 0;
      life.connect(mixer);
      sources.push(life);
    }

    if (WORKLET_MODELS.has(p.model)) {
      this.addModelVoice(p, freq, t, mixer, detunes, onRelease, onEnd, level, ctls);
    } else {
    // Oscillator 1, med unison (flera lätt ostämda kopior spridda i stereo)
    const osc1Gain = ctx.createGain();
    osc1Gain.gain.value = p.osc1Level / Math.sqrt(p.unison);
    for (let i = 0; i < p.unison; i++) {
      const o = this.makeOsc(p.osc1Wave, freq);
      if (p.unison > 1) {
        const pos = (i / (p.unison - 1)) * 2 - 1; // -1 .. 1
        o.detune.value = pos * p.spread;
        const pan = ctx.createStereoPanner();
        pan.pan.value = pos * 0.6;
        o.connect(pan).connect(osc1Gain);
      } else {
        o.connect(osc1Gain);
      }
      carriers.push(o);
      sources.push(o);
    }
    osc1Gain.connect(mixer);

    // Oscillator 2: blandas in, eller frekvensmodulerar osc 1 (FM)
    const freq2 = freq * Math.pow(2, (p.osc2Semi + p.osc2Fine / 100) / 12);
    if (p.osc2Mode === 'fm' && p.fmAmount > 0) {
      const mod = this.makeOsc(p.osc2Wave, freq2);
      pitched.push(mod);
      const fm = ctx.createGain();
      const full = p.fmAmount * freq2;
      // FM-djupet klingar av med volymkurvan -> ljust anslag, mjukare ton (piano, klocka)
      fm.gain.value = full; // startvärde direkt, även om förloppet nedan skulle hoppas över
      fm.gain.setValueAtTime(full, t);
      fm.gain.setTargetAtTime(full * Math.max(p.sustain, 0.2), t + p.attack, p.decay / 3);
      // Läge på rutan (klang 2) skalar FM-djupet: 0 = inget … 0,5 = som ljudet är … 1 = dubbelt
      const fmScale = ctx.createGain();
      mod.connect(fm).connect(fmScale);
      carriers.forEach((c) => fmScale.connect(c.frequency));
      sources.push(mod);
      osc2Ctl = (x) => (x < 0 ? 1 : 2 * x);
      osc2Ctl.param = fmScale.gain;
    } else if (p.osc2Mode === 'mix' && (p.osc2Level > 0 || this.posMode === 'timbre')) {
      // (Styr Läge på rutan oscillator 2 finns den med även när nivån är 0)
      const o2 = this.makeOsc(p.osc2Wave, freq2);
      pitched.push(o2);
      const g = ctx.createGain();
      g.gain.value = p.osc2Level;
      o2.connect(g).connect(mixer);
      sources.push(o2);
      osc2Ctl = (x) => (x < 0 ? p.osc2Level : x); // nivå 0–100 %
      osc2Ctl.param = g.gain;
    }

    // Brus
    if (p.noise > 0) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      n.loop = true;
      const g = ctx.createGain();
      g.gain.value = p.noise * 0.6;
      n.connect(g).connect(mixer);
      sources.push(n);
    }
    } // slut på oscillatorerna

    // Filter med egen envelope (styr filtrets "detune" i cent ovanför cutoff)
    const filter = ctx.createBiquadFilter();
    [filter.frequency, filter.detune, filter.Q].forEach(kRate); // (se kRate)
    filter.type = p.filterType;
    filter.frequency.value = p.cutoff;
    filter.Q.value = p.q;
    if (p.fEnv > 0) {
      const top = p.fEnv * 1200;
      filter.detune.value = top; // startvärde: öppet filter (oscillatorerna startar först vid t)
      filter.detune.setValueAtTime(0, t);
      filter.detune.linearRampToValueAtTime(top, t + p.fAttack);
      filter.detune.setTargetAtTime(top * p.fSustain, t + p.fAttack, p.fDecay / 3);
    }

    // Tremolo-steg (bara när LFO styr volymen)
    const lfoOn = p.lfoTarget !== 'off' && p.lfoDepth > 0;
    const trem = lfoOn && p.lfoTarget !== 'pitch' && p.lfoTarget !== 'filter' ? ctx.createGain() : null;

    // Volymkurva (ADSR). Minst 3 ms attack, annars knäpper det i anslaget.
    const amp = ctx.createGain();
    const peak = 0.32 * level * (p.vol ?? 1);
    const attack = Math.max(0.003, p.attack);
    const decayTau = p.decay / 3;
    amp.gain.value = 0;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(peak, t + attack);
    amp.gain.setTargetAtTime(peak * p.sustain, t + attack, decayTau);
    // Kurvans värde vid tiden r. Webbläsare utan cancelAndHoldAtTime (Safari, Firefox) kan inte
    // "hålla" volymen mitt i en ramp, och att fråga efter gain.value kan ge fel värde = hårt klick.
    const envAt = (r) => {
      const dt = r - t;
      if (dt <= 0) return 0;
      if (dt < attack) return (peak * dt) / attack;
      const s = peak * p.sustain;
      return s + (peak - s) * Math.exp(-(dt - attack) / decayTau);
    };

    // Läge på rutan (js/position.js): filter, volym, tonhöjd och vibrato som pekarens läge styr
    const expr = posMode === 'volume' ? ctx.createGain() : null;
    // Filter: för lågpassfilter (nästan alla ljud) sveper gränsfrekvensen från nära tonens grundton (mörkt, nästan
    // bara grundtonen) upp till ljudets egen gräns (ljust), med en liten resonans på vägen – så hörs det på alla
    // ljud, även de som saknar ton över någon kHz. Andra filtertyper: filtret flyttas upp till fyra oktaver (cent).
    const posSweep = posMode === 'filter' && p.filterType === 'lowpass';
    let posFilt = null; // cent på filtret (0 = som ljudet är)
    if (posMode === 'filter' && !posSweep) {
      posFilt = ctx.createConstantSource();
      posFilt.offset.value = 0;
      posFilt.connect(filter.detune);
      sources.push(posFilt);
    }

    let chain = mixer.connect(filter);
    if (trem) chain = chain.connect(trem);
    if (expr) chain = chain.connect(expr);
    chain.connect(amp).connect(p.model === 'vocoder' ? this.vocoderBank().carrier : this.input); // vocoder: bärvågen

    // LFO
    if (lfoOn) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = p.lfoRate;
      const depth = ctx.createGain();
      lfo.connect(depth);
      if (p.lfoTarget === 'pitch') {
        depth.gain.value = p.lfoDepth * 100; // upp till en halvton
        carriers.forEach((c) => depth.connect(c.detune));
        detunes.forEach((d) => depth.connect(d));
        feeds.push(depth);
      } else if (p.lfoTarget === 'filter') {
        depth.gain.value = p.lfoDepth * 3600; // upp till tre oktaver
        depth.connect(filter.detune);
      } else {
        trem.gain.value = 1 - p.lfoDepth / 2;
        depth.gain.value = p.lfoDepth / 2;
        depth.connect(trem.gain);
      }
      sources.push(lfo);
    }

    // Vibrato: delad LFO -> rösten egen djupkontroll (cent) -> tonhöjden
    let vib = null;
    if (useVib) {
      vib = ctx.createGain();
      vib.gain.value = 0;
      this.vibLfo.connect(vib);
      [...carriers, ...pitched].forEach((o) => vib.connect(o.detune));
      detunes.forEach((d) => vib.connect(d));
      feeds.push(vib);
    }
    // Läge på rutan: böjning (cent) och eget vibratodjup
    let posBend = null;
    let posVib = null;
    if (posMode === 'bend') {
      posBend = ctx.createConstantSource();
      posBend.offset.value = 0;
      sources.push(posBend);
    } else if (posMode === 'vibrato') {
      posVib = ctx.createGain();
      posVib.gain.value = 0;
      this.vibLfo.connect(posVib);
    }
    const posPitch = posBend || posVib;
    if (posPitch) {
      [...carriers, ...pitched].forEach((o) => posPitch.connect(o.detune));
      detunes.forEach((d) => posPitch.connect(d));
      feeds.push(posPitch);
    }

    sources.forEach((s) => s.start(t));

    // Städning när rösten tystnat (eller avbrutits): koppla loss allt, så att inget räknar vidare
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      this.voices.delete(voice);
      try { amp.disconnect(); } catch {}
      // (ljudtrådsnoderna återanvänds: inget från den här rösten får sitta kvar på deras parametrar)
      feeds.forEach((n) => { try { n.disconnect(); } catch {} });
      onEnd.forEach((f) => { try { f(); } catch {} });
      if (vib) try { this.vibLfo.disconnect(vib); } catch {}
      if (posVib) try { this.vibLfo.disconnect(posVib); } catch {}
    };
    // Röstregister (tak på antalet röster): en röst kan tonas bort snabbt om den redan är släppt
    const voice = {
      released: 0,
      // at (valfritt): ljudklockans tid då rösten ska tonas bort (arpeggiatorn: när samma ton slås an igen)
      kill: (at = 0) => {
        const now = Math.max(ctx.currentTime, at);
        amp.gain.cancelScheduledValues(now);
        amp.gain.setTargetAtTime(0, now, 0.01);
        sources.forEach((s) => { try { s.stop(now + 0.08); } catch {} });
        // Ljudtråden (Sträng, FM, Wavetable …) måste också få veta att rösten är slut nu – annars räknar
        // den vidare till släppets gamla sluttid fast den inte hörs, och belastningen växer (sequencer, ackord)
        onRelease.forEach((f) => { try { f(now, now + 0.08); } catch {} });
        if (!voice.released && sources[0]) sources[0].onended = cleanup;
        this.voices.delete(voice);
      },
    };
    this.limitVoices();
    this.voices.add(voice);
    this.wake();

    // at (valfritt): ljudklockans tid då tonen ska släppas
    const stop = (at = 0) => {
      // Släpp mjukt från exakt där kurvan är just nu (även mitt i anslaget)
      // Släppet planeras lika långt framåt som starten: tonen låter exakt så länge den hölls,
      // och inget av förloppen hamnar i det förflutna
      const r = Math.max(ctx.currentTime + NOTE_LOOKAHEAD, at, t + 0.003);
      if (amp.gain.cancelAndHoldAtTime) amp.gain.cancelAndHoldAtTime(r); // Chrome: exakt
      else {
        amp.gain.cancelScheduledValues(r);
        // Mitt i anslaget: lägg tillbaka samma ramp fram till nu (att bara sätta ett värde
        // ger ett hack på en sampling). Annars: fortsätt från kurvans värde.
        if (r - t < attack) amp.gain.linearRampToValueAtTime(envAt(r), r);
        else amp.gain.setValueAtTime(envAt(r), r);
      }
      amp.gain.setTargetAtTime(0, r, Math.max(0.005, p.release / 4));
      // Stopp när svansen är nere i ca −61 dB (7 tidskonstanter) – ohörbart, men kortare tid som räknas
      const end = r + Math.max(0.005, p.release / 4) * 7 + 0.05;
      voice.released = r;
      sources.forEach((s) => s.stop(end));
      onRelease.forEach((f) => f(r, end));
      sources[0].onended = cleanup;
    };
    // Samma ton slås an igen (arpeggiatorn): den här rösten tonas bort på 10 ms när den nya börjar, i stället
    // för att klinga ut ovanpå – som en sträng som knäpps igen. Håller nere antalet röster vid snabb strum.
    stop.choke = (at) => { if (this.voices.has(voice)) voice.kill(at); };
    // Avbryt en ton som är planerad men inte har börjat än (arpeggiatorns retrigg). Tyst, utan klick.
    stop.cancel = () => {
      const now = ctx.currentTime;
      if (now >= t) return false;
      sources.forEach((s) => { try { s.stop(); } catch {} });
      onRelease.forEach((f) => { try { f(now, now); } catch {} }); // ljudtråden slutar direkt (annars aldrig)
      cleanup();
      return true;
    };
    // Läge på rutan, x = 0..1. param: filter, volume, bend, vibrato, timbre (motorns klang: vokal,
    // blåstryck eller position i källan – filter för motorer utan egen) – annat = som ljudet är.
    // first: precis vid anslaget – sätts direkt i stället för att glida dit.
    stop.pos = (x, param, first = false) => {
      const now = ctx.currentTime;
      const set = (prm, v) => {
        if (first) prm.setValueAtTime(v, now);
        else prm.setTargetAtTime(v, now, 0.03);
      };
      if (posFilt) set(posFilt.offset, param === 'filter' ? (x - 1) * 4800 : 0); // upp till fyra oktaver mörkare
      if (posSweep) {
        const on = param === 'filter';
        // x = 0: strax över grundtonen. Gränsen dubblas ungefär var 0,14:e steg och når ljudets eget filter före x = 1
        set(filter.frequency, on ? Math.min(p.cutoff, Math.max(120, freq * Math.pow(2, 0.6 + 6.4 * x))) : p.cutoff);
        set(filter.Q, on ? p.q + (1 - x) * 0.8 : p.q); // lite resonans som klingar av ju ljusare det blir
      }
      // Motorns egna kontroller (klang 1 och 2): −1 = som ljudet är. Till/från sätts direkt.
      const ctl = (c, on) => {
        if (!on) { if (c.value >= 0 || first) c.setValueAtTime(-1, now); }
        else if (first || c.value < 0) c.setValueAtTime(x, now);
        else c.setTargetAtTime(x, now, 0.03);
      };
      ctls.forEach(([c1, c2]) => { ctl(c1, param === 'timbre'); ctl(c2, param === 'timbre2'); });
      if (!WORKLET_MODELS.has(p.model)) {
        // Oscillatorer: klang 1 = oscillator 2 (nivå eller FM-djup), klang 2 = wah: ett
        // resonansfilter som sveper 300 Hz → 9,6 kHz (aldrig ljusare än ljudets eget filter)
        if (osc2Ctl) set(osc2Ctl.param, osc2Ctl(param === 'timbre' ? x : -1));
        const wah = param === 'timbre2';
        if (!(posSweep && param === 'filter')) { // (Filter-läget styr frekvensen och resonansen här ovanför)
          set(filter.frequency, wah ? Math.min(p.cutoff, 300 * Math.pow(2, 5 * x)) : p.cutoff);
          set(filter.Q, wah ? Math.max(p.q, 5) : p.q);
        }
      }
      // (noderna finns bara för den parameter som var vald när tonen började)
      if (expr) set(expr.gain, param === 'volume' ? 0.08 + 0.92 * x * x : 1);
      if (posBend) set(posBend.offset, param === 'bend' ? x * 200 : 0); // upp till en helton
      if (posVib) set(posVib.gain, param === 'vibrato' ? x * 50 : 0); // upp till 50 cent
    };
    // Djup i cent (mjukt in/ut) och takt i Hz
    stop.vibrato = (cents, rate) => {
      const now = ctx.currentTime;
      if (vib) vib.gain.setTargetAtTime(cents, now, cents > 0 ? 0.12 : 0.25);
      if (rate) this.vibLfo.frequency.setTargetAtTime(rate, now, 0.25);
    };
    return stop;
  }
}
