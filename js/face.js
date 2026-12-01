// Ansiktsstyrning: kameran läser huvudets vridning, nick och lutning samt blinkningar, mun, mungipor och
// tunga (MediaPipe Face Landmarker, helt på enheten – bilden lämnar aldrig webbläsaren och sparas inte).
// Man väljer själv vilken ansiktsparameter som styr vad (Inställningar → Styrning → Ansikte).
//
// En koppling (rad) har en källa (ansiktsparameter) och ett mål:
//  - Händelse (på/av): spela ruta, Kontakt 1/2, flytta markeringen, bekräfta, tillbaka, kortkommandon.
//    Gäller när källan passerat tröskeln (och hållits så länge man ställt in – så att en vanlig blinkning
//    inte räknas). Samma funktioner som joysticken (js/gamepad.js) och tangenterna använder.
//  - Reglage (kontinuerligt): volym, vibrato, tempo m.m. Källans värde sätter reglaget mellan Från och Till.
// Kopplingarna sparas med inställningarna (dolda fältet #face-map, JSON) och följer med i Mina presets.
// Kameran startas bara när man slår på funktionen, och stängs när appen döljs eller man slår av den.
// Motorn (js/face/engine.js + js/face/vendor, cirka 19 MB) laddas först då – inte med appen.

// ---------- Källor ----------
// bi = går åt två håll (−1…+1, "side" väljer vilket håll som räknas som på); annars 0…1.
// (Riktningarna är med webbläsarens spegelvända bild: vrider man huvudet åt höger räknas det som "höger".
//  Går en riktning åt fel håll: välj andra sidan på raden – livevärdena visar vad som händer.)
const FACE_SOURCES = [
  { id: 'yaw', name: 'Vrida huvud', bi: true, plus: 'åt höger', minus: 'åt vänster' },
  { id: 'pitch', name: 'Nicka', bi: true, plus: 'uppåt', minus: 'nedåt' },
  { id: 'roll', name: 'Luta huvud', bi: true, plus: 'åt höger', minus: 'åt vänster' },
  { id: 'blinkL', name: 'Blinka vänster öga', bi: false },
  { id: 'blinkR', name: 'Blinka höger öga', bi: false },
  { id: 'mouthOpen', name: 'Öppna munnen', bi: false },
  { id: 'mouthWidth', name: 'Bredd på mungipor', bi: true, plus: 'bred', minus: 'smal' },
  { id: 'smile', name: 'Le', bi: false },
  { id: 'tongueOut', name: 'Tunga ut', bi: false },
  // Joystick: spakar (−1…+1) och avtryckare (0…1). Upp och höger är plus.
  { id: 'gpLX', family: 'gp', name: 'Vänster spak – sidled', bi: true, plus: 'åt höger', minus: 'åt vänster' },
  { id: 'gpLY', family: 'gp', name: 'Vänster spak – höjd', bi: true, plus: 'uppåt', minus: 'nedåt' },
  { id: 'gpRX', family: 'gp', name: 'Höger spak – sidled', bi: true, plus: 'åt höger', minus: 'åt vänster' },
  { id: 'gpRY', family: 'gp', name: 'Höger spak – höjd', bi: true, plus: 'uppåt', minus: 'nedåt' },
  { id: 'gpLT', family: 'gp', name: 'Vänster avtryckare', bi: false },
  { id: 'gpRT', family: 'gp', name: 'Höger avtryckare', bi: false },
  // Alla axlar som enheten har, i den ordning enheten anger (X, Y, Z, Rx, Ry, Rz …). Behövs för t.ex. ett virtuellt joystick från
  // huvudspårning som görs om till ett virtuellt joystick (t.ex. Opentrack och vJoy), där man själv väljer vilken axel som är vridning, nick och lutning.
  ...['Axel 1 (X)', 'Axel 2 (Y)', 'Axel 3 (Z)', 'Axel 4 (Rx)', 'Axel 5 (Ry)', 'Axel 6 (Rz)', 'Axel 7', 'Axel 8']
    .map((name, i) => ({ id: `gpA${i + 1}`, family: 'gp', name, bi: true, plus: 'plus', minus: 'minus' })),
];
const FACE_SRC = Object.fromEntries(FACE_SOURCES.map((s) => [s.id, s]));
// Källorna kommer från två håll: kameran (ansikte) och joysticken (gp). Varje håll har sin egen mätning.
const faceFamily = (id) => FACE_SRC[id]?.family || 'face';
const FACE_FAMILY_NAMES = { face: 'Ansikte', gp: 'Joystick' };

// ---------- Mål ----------
// Reglage som går att styra kontinuerligt (id på <input type="range">)
const FACE_SLIDERS = [
  ['volume', 'Volym'], ['vibrato', 'Vibrato (djup)'], ['arp-bpm', 'Arpeggiator: tempo'], ['arp-gate', 'Arpeggiator: tonlängd'],
  ['seq-bpm', 'Sequencer: tempo'], ['xy-reverb', 'XY: reverb'], ['note-length', 'Tonlängd (Bestämd längd)'],
];
// Ljudparametrar (nycklar i SYNTH_PARAMS, js/synth.js) som kan moduleras live. Ändras bara tillfälligt i
// ljudmotorn (sparas inte, och ljudvalet ändras inte); värdet går tillbaka när kopplingen slutar.
// Effekterna hörs direkt. Filter (Cutoff) och Resonans gäller toner som börjar spelas – för att svepa
// filtret på en ton som redan låter: använd målet Läge på rutan (med Filter valt där).
const FACE_SYNTH = [
  ['cutoff', 'Filter (Hz) – nya toner'], ['q', 'Filter: resonans – nya toner'], ['reverbMix', 'Reverb'], ['delayMix', 'Delay'],
  ['drive', 'Drive'], ['chorus', 'Chorus'], ['lfoDepth', 'LFO: djup'], ['lfoRate', 'LFO: hastighet'],
];
// Vilka mål som står först i listan för en källa (förstaval, andraval). Nickning: spela igenom tonerna/ackorden
// utspridda över hela omfånget, sedan Läge på rutan. Vridning: Läge på rutan.
const FACE_PREFER = { pitch: ['zone', 'pos'], yaw: ['pos'] };
// Hur ett reglages värde visas i panelen på spelsidan
const FACE_SLIDER_FMT = {
  volume: (v) => `${Math.round(v * 100)} %`, 'xy-reverb': (v) => `${Math.round(v * 100)} %`,
  vibrato: (v) => `${v} cent`, 'arp-bpm': (v) => `${v} BPM`, 'seq-bpm': (v) => `${v} BPM`,
  'arp-gate': (v) => `${v} %`, 'note-length': (v) => `${v} ms`,
};
const FACE_MOVES = { Left: 'vänster', Right: 'höger', Up: 'upp', Down: 'ned' };
const FACE_PADS = 12;

// Alla mål: id, namn, grupp, typ (act = på/av, sl = reglage), upprepas när den hålls
function faceTargets() {
  const out = [];
  out.push({ id: 'zone', name: 'Välj ruta – fördelat över flera rutor (tonhöjd på Toner, ackord på Ackord)', group: 'Tonhöjd / ackord', cont: true, zone: true });
  for (let i = 1; i <= FACE_PADS; i++) out.push({ id: `pad:${i}`, name: `Spela ruta ${i}`, group: 'Spela', hold: true });
  out.push({ id: 'confirm', name: 'Spela markerad ruta / tryck (som A på joysticken)', group: 'Spela', hold: true });
  out.push({ id: 'back', name: 'Tillbaka – stäng ruta (som B)', group: 'Spela' });
  out.push({ id: 'switch1', name: 'Kontakt 1 (stega)', group: 'Spela', hold: true });
  out.push({ id: 'switch2', name: 'Kontakt 2 (välj)', group: 'Spela', hold: true });
  Object.entries(FACE_MOVES).forEach(([d, n]) => out.push({ id: `move:${d}`, name: `Flytta markeringen ${n}`, group: 'Markering', rep: true }));
  SHORTCUTS.forEach((s) => out.push({ id: `sc:${s.id}`, name: s.name, group: 'Kortkommandon', rep: !!s.rep }));
  out.push({ id: 'pos', name: 'Läge på rutan (filter, volym, vibrato … enligt Inställningar → Läge på rutan)', group: 'Ljud', cont: true, pos: true });
  FACE_SYNTH.forEach(([key, name]) => out.push({ id: `sy:${key}`, name, group: 'Ljud', cont: true, synth: key }));
  FACE_SLIDERS.forEach(([id, name]) => out.push({ id: `sl:${id}`, name, group: 'Reglage', cont: true, slider: true }));
  return out;
}
let faceTargetList = null;
const faceTarget = (id) => (faceTargetList || (faceTargetList = faceTargets())).find((x) => x.id === id);

// ---------- Kopplingarna ----------
const FACE_DEFAULT_ROW = { src: 'mouthOpen', side: '+', tgt: 'confirm', on: 50, hold: 0, from: 0, to: 100, inv: false, n: 0, gate: '', gon: 50 };
// Förslag att börja från (justera efter eget behov)
const FACE_SUGGEST = [
  { src: 'yaw', side: '+', tgt: 'move:Right', on: 50, hold: 0 },
  { src: 'yaw', side: '-', tgt: 'move:Left', on: 50, hold: 0 },
  { src: 'pitch', side: '-', tgt: 'move:Down', on: 50, hold: 0 },
  { src: 'pitch', side: '+', tgt: 'move:Up', on: 50, hold: 0 },
  { src: 'mouthOpen', side: '+', tgt: 'confirm', on: 50, hold: 0 },
  { src: 'blinkR', side: '+', tgt: 'back', on: 60, hold: 500 },
];
// Förslag för spelsätt med kontinuerlig tonhöjd: nicka för att välja ruta, öppna munnen för att spela
// (nicka = välj ruta över hela omfånget, vrida = läge på rutan, luta = volym)
const FACE_SUGGEST_ZONE = [
  { src: 'pitch', tgt: 'zone', n: 0, gate: 'mouthOpen', gon: 40 },
  { src: 'yaw', tgt: 'pos', from: 0, to: 100 },
  { src: 'roll', tgt: 'sl:volume', from: 20, to: 100 },
];
// Förslag för huvudspårning via ett virtuellt joystick: axel 1 väljer ruta över hela omfånget, axel 2 ger läge på rutan, axel 3 volym.
// (Vilken axel som är vridning, nick och luta beror på hur man ställt in Opentrack – byt källa efter att ha sett vad som rör sig.)
const FACE_SUGGEST_HEAD = [
  { src: 'gpA1', tgt: 'zone', n: 0, hold: 500 }, // vila 0,5 s i en ruta för att spela den (ingen annan ingång behövs)
  { src: 'gpA2', tgt: 'pos', from: 0, to: 100 },
  { src: 'gpA3', tgt: 'sl:volume', from: 20, to: 100 },
];
// Förslag för joystick: vänster spak sidled väljer ruta när höger avtryckare hålls, höger spak höjd ger läge på rutan,
// vänster avtryckare styr volymen
const FACE_SUGGEST_GP = [
  { src: 'gpLX', tgt: 'zone', n: 0, gate: 'gpRT', gon: 40 },
  { src: 'gpRY', tgt: 'pos', from: 0, to: 100 },
  { src: 'gpLT', tgt: 'sl:volume', from: 100, to: 20, inv: false },
];

// Kopplingarna läses många gånger per sekund, så texten tolkas bara när den ändrats. Returnera aldrig något man ändrar i:
// för redigering finns faceRowsEdit (en kopia).
let faceRowsKey = null;
let faceRowsCache = [];
function faceRows() {
  const key = ui.faceMap.value;
  if (key !== faceRowsKey) {
    faceRowsKey = key;
    try {
      const a = JSON.parse(key || '[]');
      faceRowsCache = Array.isArray(a) ? a.filter((r) => r && FACE_SRC[r.src]).map((r) => ({ ...FACE_DEFAULT_ROW, ...r })) : [];
    } catch { faceRowsCache = []; }
  }
  return faceRowsCache;
}
const faceRowsEdit = () => faceRows().map((r) => ({ ...r }));
function faceSaveRows(rows) {
  ui.faceMap.value = rows.length ? JSON.stringify(rows) : '';
  saveSettings();
}

// ---------- Tillstånd ----------
const face = {
  fc: null, // motorn
  on: false, // kameran är igång
  busy: false,
  st: [], // körtillstånd per rad (följer faceRows() i ordning)
  last: null, // senaste mätningen från kameran
  lastGp: null, // senaste mätningen från joysticken
  rangeMs: { prep: 1200, measure: 3500 }, // tider i kalibreringen av rörelseomfånget
};
const FACE_GP_DEAD_DEFAULT = 0.12;

// ---------- Spara processorkraft: spåra bara när det behövs ----------
// Att läsa ansiktet ur kamerabilden är det som kostar mest processorkraft i appen. Kameran kan vara på (för att visa bilden)
// utan att något behöver ansiktets värden: då hoppas spårningen över. Den körs när någon koppling använder ansiktet, när
// kamera- och kalibreringsvyn syns, eller medan en kalibrering pågår. Stapelmåtten uppdateras bara medan de syns.
face.viewVisible = false; // kamerabilden och värdena under Ansikte syns
face.rowsVisible = false; // raderna under Kopplingar syns
face.gpVisible = false; // joystickens värden under Joystick syns
face.calibrating = false;
face.rangeBusy = false;
const faceUsesFace = () => faceRows().some((r) => faceFamily(r.src) === 'face' || (r.gate && faceFamily(r.gate) === 'face'));
function faceUpdateTracking() {
  if (!face.fc) return;
  const need = faceUsesFace() || face.viewVisible || face.calibrating || face.rangeBusy;
  face.fc.active = need;
  face.fc.tongueOn = face.viewVisible || face.calibrating || faceRows().some((r) => r.src === 'tongueOut' || r.gate === 'tongueOut');
  if (!need && face.last) { face.last = null; faceReleaseAll('face'); faceRenderRows(); }
}
function faceWatch(id, key) {
  const el = $(id);
  if (!el || !('IntersectionObserver' in window)) { face[key] = true; return; }
  new IntersectionObserver((entries) => {
    face[key] = entries[entries.length - 1].isIntersecting;
    if (key === 'viewVisible') faceUpdateTracking();
  }).observe(el);
}

// Alla källors senaste värden: kamerans (om ansiktet syns) och joystickens. Saknas ett värde räknas det som 0.
const faceValues = () => ({ ...(face.last?.tracking ? face.last.values : {}), ...(face.lastGp?.values || {}) });
const faceTracking = (family) => (family === 'gp' ? !!face.lastGp?.tracking : !!face.last?.tracking);
const FACE_REPEAT_DELAY = 420;
const FACE_REPEAT = 200;

const faceClamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Är det läge att styra spelet just nu? (som gamepad.js)
const faceBase = () => !learning && $('start-overlay').classList.contains('hidden') && !document.querySelector('dialog[open]');
const faceCanAct = () => faceBase() && isPlayTab();
// Provspela: inne i Inställningar går det att spela och styra ljudet (rutor, rutval, ljud, reglage), så att man hör vad
// kopplingarna gör medan man ställer in dem. Rutorna är då de på den sida man senast spelade på (Toner eller Ackord).
const faceCanPlay = () => faceBase() && (isPlayTab() || document.body.dataset.tab === 'settings');
function facePlayPage() {
  const tab = document.body.dataset.tab;
  if (tab === 'notes' || tab === 'chords') return tab;
  try {
    const last = localStorage.getItem('hoverPadsPadsTab') || localStorage.getItem('hoverPadsPlayTab');
    return last === 'chords' ? 'chords' : 'notes';
  } catch { return 'notes'; }
}
const facePads = () => (isPlayTab() ? visiblePads() : facePlayPage() === 'chords' ? chordPads : notePads);

// Styrkan 0…1 som raden ser (på/av-jämförelsen och mätaren)
function faceMag(row, p) {
  const v = p.values[row.src] ?? 0;
  const s = FACE_SRC[row.src];
  const x = s.bi ? (row.side === '-' ? -v : v) : v;
  return faceClamp(x, 0, 1);
}

// ---------- Händelser ----------
function faceKey(type, n) {
  const code = switchCodes(n)[0];
  document.body.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
}

function faceDown(row, st) {
  const tg = faceTarget(row.tgt);
  const [kind, arg] = row.tgt.split(':');
  const sound = kind === 'pad' || (kind === 'sc' && !/^tab/.test(arg)); // (det som låter går att prova i Inställningar)
  if (!tg || !(sound ? faceCanPlay() : faceCanAct())) return;
  if (kind === 'pad') {
    const pad = facePads()[Number(arg) - 1];
    if (!pad) return;
    st.pad = pad;
    if (scanning()) return;
    if (padRecOn() && notePads.includes(pad)) { padRecPick(pad); return; }
    activate(pad, true);
  } else if (kind === 'sc') runShortcut(arg);
  else if (kind === 'move') gpPress(`Gamepad${arg}`);
  else if (row.tgt === 'confirm') gpPress('Gamepad0');
  else if (row.tgt === 'back') gpPress('Gamepad1');
  else if (row.tgt === 'switch1') faceKey('keydown', 1);
  else if (row.tgt === 'switch2') faceKey('keydown', 2);
  st.down = true;
}

function faceUp(row, st) {
  if (row.tgt === 'zone') {
    if (st.pad && ui.playMode.value === 'hold') release(st.pad);
    st.pad = null; st.playing = null; st.down = false; st.gate = false; st.zoneSince = null;
    return;
  }
  if (!st.down) return;
  st.down = false;
  const [kind] = row.tgt.split(':');
  if (kind === 'pad') {
    const pad = st.pad;
    st.pad = null;
    if (pad && ui.playMode.value === 'hold') release(pad);
  } else if (row.tgt === 'confirm') gpRelease('Gamepad0');
  else if (row.tgt === 'back') gpRelease('Gamepad1');
  else if (row.tgt === 'switch1') faceKey('keyup', 1);
  else if (row.tgt === 'switch2') faceKey('keyup', 2);
}

// Släpp allt som hålls (ansiktet försvann, kameran stängs, kopplingarna ändras). Med familj ('face' eller 'gp') bara
// kopplingarna från den källan (t.ex. när joysticken kopplas bort men kameran är kvar).
function faceReleaseAll(family) {
  const rows = faceRows();
  face.st.forEach((st, i) => {
    if (!st) return;
    if (family && rows[i] && faceFamily(rows[i].src) !== family) return;
    if (rows[i] && (st.down || rows[i].tgt === 'zone')) faceUp(rows[i], st);
    faceRestoreSynth(st);
    if (family) face.st[i] = undefined;
  });
  if (!family) face.st = [];
}

// ---------- Reglage ----------
function faceSetSlider(id, frac, st) {
  const el = $(id);
  if (!el) return;
  const min = Number(el.min || 0), max = Number(el.max || 100), step = Number(el.step) || 1;
  let v = min + faceClamp(frac, 0, 1) * (max - min);
  v = Math.round(v / step) * step;
  v = Number(v.toFixed(4));
  st.txt = (FACE_SLIDER_FMT[id] || ((x) => String(x)))(v);
  if (String(v) === el.value) return;
  el.value = v;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  // 'change' (sparar) först när det stått stilla en stund
  clearTimeout(st.settle);
  st.settle = setTimeout(() => el.dispatchEvent(new Event('change', { bubbles: true })), 600);
}

function faceSetSynth(key, frac, st) {
  const d = SYNTH_PARAMS.find((x) => x.key === key);
  if (!d) return;
  const f = faceClamp(frac, 0, 1);
  let v = d.log ? d.min * Math.pow(d.max / d.min, f) : d.min + f * (d.max - d.min);
  if (d.step) v = Math.round(v / d.step) * d.step;
  const list = [engines.notes, engines.chords].filter(Boolean);
  if (!st.orig) st.orig = new Map(list.map((e) => [e, e.p[key]])); // minns värdet att gå tillbaka till
  list.forEach((e) => e.set(key, v));
  st.txt = d.fmt ? d.fmt(v) : String(v);
}

// Läge på rutan: allt som låter just nu får läget (samma som när pekaren rör sig över rutan)
function faceSetPos(frac) {
  if (!posOn()) return;
  allPads().forEach((pad) => { if (pad.posTarget) posApply(pad, faceClamp(frac, 0, 1)); });
}

// Ruta väljs av rörelsens läge: fördelat över N rutor (0 = alla som visas). Spelar bara när grinden är på.
function faceZone(row, p, st) {
  const pads = facePads();
  const n = Math.min(pads.length, Number(row.n) > 0 ? Number(row.n) : pads.length);
  const v = p.values[row.src] ?? 0;
  let t = FACE_SRC[row.src].bi ? (v + 1) / 2 : v;
  if (row.inv) t = 1 - t;
  const raw = faceClamp(t, 0, 0.9999) * n;
  // Hysteres: kvar i rutan tills man kommit en bit in i nästa (så att det inte fladdrar vid kanten)
  let idx = Math.floor(raw);
  if (st.zone != null && st.zone < n && raw > st.zone - 0.15 && raw < st.zone + 1.15) idx = st.zone;
  let gateOn = true;
  if (row.gate) {
    const gv = p.values[row.gate] ?? 0;
    const g = FACE_SRC[row.gate].bi ? Math.abs(gv) : gv;
    const th = faceClamp(Number(row.gon) / 100, 0.05, 0.95);
    st.gate = st.gate ? g > th * 0.7 : g > th;
    gateOn = st.gate;
  }
  // Vila innan det spelar (som blickens aktiveringstid): rutan spelar först när man stannat i den så länge som angetts. Utan
  // en andra ingång (grind) är det så man väljer med bara huvudet, utan att rutan i mitten låter hela tiden.
  if (idx !== st.zone || st.zoneSince == null) st.zoneSince = p.t;
  const dwelled = p.t - st.zoneSince >= (Number(row.hold) || 0);
  const want = gateOn && dwelled && faceCanPlay() && n > 0 ? idx : null;
  st.zone = idx;
  st.f = (idx + 0.5) / Math.max(1, n);
  st.txt = `${idx + 1}/${n}${pads[idx] ? ` · ${pads[idx].label()}` : ''}`;
  st.live = want != null; // spelar nu
  if (want === st.playing) return;
  if (st.pad && ui.playMode.value === 'hold') release(st.pad);
  st.pad = null;
  st.playing = want;
  if (want == null) { st.down = false; return; }
  const pad = pads[want];
  if (!pad) return;
  st.pad = pad;
  st.down = true;
  if (scanning()) return;
  if (padRecOn() && notePads.includes(pad)) return;
  activate(pad, true);
}

// Tillbaka till ljudets egna värden (kopplingen slutar, kameran stängs)
function faceRestoreSynth(st) {
  if (!st.orig) return;
  const key = st.synthKey;
  st.orig.forEach((v, e) => { if (key && v !== undefined) e.set(key, v); });
  st.orig = null;
}

// ---------- Varje mätning ----------
function faceHandle(p0, family = 'face') {
  if (family === 'gp') face.lastGp = p0; else face.last = p0;
  const rows = faceRows();
  if (!p0.tracking) {
    faceReleaseAll(family);
    faceRenderLive();
    return;
  }
  const p = { ...p0, values: faceValues() }; // (båda källornas värden, så att t.ex. en grind kan komma från ett annat håll)
  const now = p.t;
  rows.forEach((row, i) => {
    if (faceFamily(row.src) !== family) return;
    const st = face.st[i] || (face.st[i] = { active: false, since: 0, fired: false, next: 0, down: false });
    const tg = faceTarget(row.tgt);
    if (!tg) return;
    if (tg.zone) { faceZone(row, p, st); return; }
    if (tg.cont) {
      const v = p.values[row.src] ?? 0;
      let x = FACE_SRC[row.src].bi ? (v + 1) / 2 : v;
      if (row.inv) x = 1 - x;
      const a = faceClamp(Number(row.from) / 100, 0, 1), b = faceClamp(Number(row.to) / 100, 0, 1);
      const f = a + (b - a) * x;
      st.f = faceClamp(f, 0, 1);
      st.txt = `${Math.round(st.f * 100)} %`; // (reglagen och ljudparametrarna skriver över med sitt eget värde)
      if (tg.slider) faceSetSlider(row.tgt.slice(3), f, st);
      else if (tg.synth) { st.synthKey = tg.synth; faceSetSynth(tg.synth, f, st); }
      else if (tg.pos) faceSetPos(f);
      return;
    }
    const mag = faceMag(row, p);
    const on = faceClamp(Number(row.on) / 100, 0.05, 0.95);
    st.mag = mag;
    st.thr = on;
    const wasActive = st.active;
    st.active = wasActive ? mag > on * 0.7 : mag > on; // hysteres: släpper först en bit under tröskeln
    if (st.active && !wasActive) { st.since = now; st.fired = false; }
    if (!st.active) {
      st.fired = false;
      faceUp(row, st);
      return;
    }
    if (!st.fired && now - st.since >= (Number(row.hold) || 0)) {
      st.fired = true;
      faceDown(row, st);
      st.next = now + FACE_REPEAT_DELAY;
      if (!tg.hold) st.down = false; // engångshändelse: inget att släppa
    } else if (st.fired && tg.rep && now >= st.next) {
      faceDown(row, st);
      st.next = now + FACE_REPEAT;
    }
  });
  faceRenderLive();
}

// ---------- Kameran ----------
function faceStatus(msg) {
  const el = $('face-status');
  if (el) el.textContent = t(msg);
}

async function faceStart() {
  if (face.on || face.busy) return;
  face.busy = true;
  $('face-toggle').disabled = true;
  try {
    faceStatus('Laddar ansiktsmodellen …');
    if (!face.fc) {
      const mod = await import('./face/engine.js');
      face.fc = new mod.FaceControl();
      face.fc.onUpdate((p) => faceHandle(p, 'face'));
      await face.fc.init();
    }
    faceApplyRange();
    faceStatus('Startar kameran …');
    await face.fc.start($('face-video'));
    const reused = faceCalLoad(); // sparad kalibrering (bara om man själv slagit på det)
    face.on = true;
    document.body.classList.add('face-on');
    $('face-toggle').setAttribute('aria-pressed', 'true');
    $('face-toggle').querySelector('span').textContent = t('Stäng av kameran');
    $('face-calibrate').disabled = false;
    $('face-calibrate-range').disabled = false;
    $('face-view').hidden = false;
    faceApplyView();
    faceUpdateTracking();
    faceStatus(reused ? 'Kameran är på. Sparad kalibrering används – tryck på Kalibrera om den inte stämmer.' : 'Kameran är på. Titta rakt fram och tryck på Kalibrera.');
    log(t('Ansiktsstyrning på.'));
  } catch (err) {
    faceStatus(`Det gick inte: ${err.message || err}`);
    face.fc?.stop();
  } finally {
    face.busy = false;
    $('face-toggle').disabled = false;
  }
}

function faceStop() {
  if (!face.on && !face.fc) return;
  faceReleaseAll();
  face.fc?.stop();
  face.on = false;
  document.body.classList.remove('face-on');
  const v = $('face-video');
  if (v) v.srcObject = null;
  const tg = $('face-toggle');
  if (tg) { tg.setAttribute('aria-pressed', 'false'); tg.querySelector('span').textContent = t('Slå på kameran'); }
  if ($('face-calibrate')) $('face-calibrate').disabled = true;
  if ($('face-calibrate-range')) $('face-calibrate-range').disabled = true;
  faceRangeRun++; // avbryter en pågående mätning av omfånget
  if ($('face-view')) $('face-view').hidden = true;
  faceApplyView();
  faceStatus('Kameran är av.');
}

async function faceCalibrate() {
  if (!face.on) return;
  $('face-calibrate').disabled = true;
  faceStatus('Kalibrerar … titta rakt fram med slappt ansikte och stängd mun.');
  face.calibrating = true;
  faceUpdateTracking();
  try { await face.fc.calibrate(2000); } finally { face.calibrating = false; faceUpdateTracking(); }
  $('face-calibrate').disabled = false;
  faceCalStore();
  faceStatus('Kalibrerad. Rörelserna räknas nu från det här läget.');
  log(t('Ansiktsstyrning kalibrerad.'));
}

// ---------- Kameran som bakgrund eller infälld bild på spelsidan ----------
// En andra videoruta visar samma ström (spegelvänd). Bakgrund: bakom rutorna, som täcker hela sidan.
// Infälld bild: liten bild i hörnet. Båda släpper igenom pekaren, så att spelandet aldrig störs.
function faceApplyView() {
  const v = $('face-bg');
  if (!v) return;
  const mode = ui.faceShow.value;
  const pct = Number(ui.faceOpacity.value) || 40;
  $('face-opacity-value').textContent = `${pct} %`;
  document.documentElement.style.setProperty('--face-opacity', pct / 100);
  document.body.classList.toggle('face-hud', ui.faceHud.checked && faceRows().some((r) => (faceFamily(r.src) === 'gp' ? gpConnected().length > 0 : face.on)));
  const show = face.on && mode !== 'off';
  if (show && v.srcObject !== face.fc.stream) { v.srcObject = face.fc.stream; v.play().catch(() => {}); }
  if (!show) v.srcObject = null;
  v.hidden = !show;
  document.body.classList.toggle('face-bg', show && mode === 'bg');
  document.body.classList.toggle('face-pip', show && mode === 'pip');
}

// ---------- Panelen på spelsidan: valda parametrar och hur mycket de är på ----------
// En rad per koppling: rörelse → mål, ett stapelmått och värdet. På/av-mål visar rörelsens styrka med en
// markering för tröskeln (grön när det är på). Reglage och ljud visar värdet de har just nu. Rutval visar
// vilken ruta som är vald.
const faceShort = (name) => t(name).split(/ [–(]/)[0];
function faceHudBuild() {
  const box = $('face-hud');
  if (!box) return;
  const rows = faceRows();
  box.innerHTML = rows.map((r) => {
    const tg = faceTarget(r.tgt);
    return `<div class="fh-row"><span class="fh-name">${t(FACE_SRC[r.src].name)} → ${tg ? faceShort(tg.name) : '?'}</span><span class="fh-val"></span><div class="fh-bar"><i></i>${tg?.cont ? '' : `<b style="left:${r.on}%"></b>`}</div></div>`;
  }).join('');
  face.hud = [...box.querySelectorAll('.fh-row')].map((el) => ({ el, val: el.querySelector('.fh-val'), bar: el.querySelector('i'), txt: '', w: -1 }));
  faceApplyView();
}

function faceHudUpdate(rows) {
  if (!face.hud || !ui.faceHud.checked || !document.body.classList.contains('face-hud')) return;
  const p = { values: faceValues() };
  face.hud.forEach((h, i) => {
    const row = rows[i];
    const st = face.st[i];
    if (!row || !st) return;
    const tg = faceTarget(row.tgt);
    let w, txt, on = false;
    if (tg?.cont) { w = st.f ?? 0; txt = st.txt ?? ''; on = !!st.live; }
    else { w = faceTracking(faceFamily(row.src)) ? faceMag(row, p) : 0; on = !!st.active; txt = on ? t('på') : ''; }
    const wp = Math.round(faceClamp(w, 0, 1) * 100);
    if (wp !== h.w) { h.w = wp; h.bar.style.width = `${wp}%`; }
    if (txt !== h.txt) { h.txt = txt; h.val.textContent = txt; }
    h.el.classList.toggle('on', on);
  });
}

// ---------- Gränssnittet ----------
const faceOpt = (v, label, sel) => `<option value="${v}"${sel ? ' selected' : ''}>${label}</option>`;

// Källor i grupper (Ansikte / Joystick)
function faceSourceOptions(cur, withEmpty) {
  const groups = {};
  FACE_SOURCES.forEach((x) => { (groups[faceFamily(x.id)] ||= []).push(x); });
  return (withEmpty ? faceOpt('', t('Alltid'), !cur) : '')
    + Object.entries(groups).map(([g, list]) => `<optgroup label="${t(FACE_FAMILY_NAMES[g])}">${list.map((x) => faceOpt(x.id, t(x.name), x.id === cur)).join('')}</optgroup>`).join('');
}

function faceTargetOptions(cur, src) {
  const all = faceTargetList || (faceTargetList = faceTargets());
  const first = (FACE_PREFER[src] || []).map((id) => all.find((x) => x.id === id)).filter(Boolean);
  const groups = {};
  all.filter((x) => !first.includes(x)).forEach((x) => { (groups[x.group] ||= []).push(x); });
  const opt = (x) => faceOpt(x.id, t(x.name), x.id === cur);
  return (first.length ? `<optgroup label="${t('Vanligast för den här rörelsen')}">${first.map(opt).join('')}</optgroup>` : '')
    + Object.entries(groups).map(([g, list]) => `<optgroup label="${t(g)}">${list.map(opt).join('')}</optgroup>`).join('');
}

function faceRowHtml(row) {
  const s = FACE_SRC[row.src];
  const tg = faceTarget(row.tgt);
  const cont = !!tg?.cont;
  const zone = !!tg?.zone;
  const sideOpts = s.bi
    ? faceOpt('+', t(s.plus), row.side !== '-') + faceOpt('-', t(s.minus), row.side === '-')
    : '';
  return `<div class="face-row" role="group">
    <label class="face-f"><span>${t('När jag')}</span>
      <select data-k="src">${faceSourceOptions(row.src)}</select></label>
    ${s.bi && !cont ? `<label class="face-f"><span>${t('Riktning')}</span><select data-k="side">${sideOpts}</select></label>` : ''}
    <label class="face-f face-wide"><span>${t('styr')}</span>
      <select data-k="tgt">${faceTargetOptions(row.tgt, row.src)}</select></label>
    ${zone ? `
      <label class="face-f"><span>${t('Antal rutor (0 = alla)')}</span><input type="number" data-k="n" min="0" max="32" step="1" value="${row.n}"></label>
      <label class="face-f"><span>${t('Spela när')}</span><select data-k="gate">${faceSourceOptions(row.gate, true)}</select></label>
      ${row.gate ? `<label class="face-f"><span>${t('Tröskel (%)')}</span><input type="number" data-k="gon" min="10" max="90" step="5" value="${row.gon}"></label>` : ''}
      <label class="face-f"><span>${t('Vila innan det spelar (ms)')}</span><input type="number" data-k="hold" min="0" max="3000" step="50" value="${row.hold}"></label>
      <label class="face-f face-chk"><input type="checkbox" data-k="inv"${row.inv ? ' checked' : ''}> <span>${t('Omvänt')}</span></label>`
    : cont ? `
      <label class="face-f"><span>${t('Från (%)')}</span><input type="number" data-k="from" min="0" max="100" step="5" value="${row.from}"></label>
      <label class="face-f"><span>${t('Till (%)')}</span><input type="number" data-k="to" min="0" max="100" step="5" value="${row.to}"></label>
      <label class="face-f face-chk"><input type="checkbox" data-k="inv"${row.inv ? ' checked' : ''}> <span>${t('Omvänt')}</span></label>`
    : `
      <label class="face-f"><span>${t('Tröskel (%)')}</span><input type="number" data-k="on" min="10" max="90" step="5" value="${row.on}"></label>
      <label class="face-f"><span>${t('Håll (ms)')}</span><input type="number" data-k="hold" min="0" max="3000" step="50" value="${row.hold}"></label>`}
    <output class="face-val" aria-live="off"></output>
    ${tg?.pos && !posOn() ? `<p class="face-warn">${t('Välj först en parameter under Inställningar → Läge på rutan, annars händer inget.')}</p>` : ''}
    <div class="face-meter" aria-hidden="true"><i></i>${cont ? '' : `<b style="left:${row.on}%"></b>`}</div>
    <button type="button" class="face-del" aria-label="${t('Ta bort kopplingen')}">✕</button>
  </div>`;
}

function faceRender() {
  const box = $('face-rows');
  if (!box) return;
  const rows = faceRows();
  box.innerHTML = rows.length ? rows.map(faceRowHtml).join('') : `<p class="hint">${t('Inga kopplingar än. Lägg till en, eller börja från förslaget.')}</p>`;
  box.querySelectorAll('.face-row').forEach((el, i) => {
    el.querySelectorAll('[data-k]').forEach((inp) => inp.addEventListener('change', () => {
      const all = faceRowsEdit();
      const r = all[i];
      const k = inp.dataset.k;
      r[k] = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? Number(inp.value) : inp.value;
      if (k === 'src') {
        r.side = '+';
        // Har rörelsen ett förstaval och målet är det orörda förvalet: börja med förstavalet
        if (FACE_PREFER[r.src] && r.tgt === FACE_DEFAULT_ROW.tgt) r.tgt = FACE_PREFER[r.src][0];
      }
      faceReleaseAll();
      faceSaveRows(all);
      if (k === 'src' || k === 'tgt') faceRender(); else faceHudBuild(); // (tröskeln m.m. syns i panelen)
    }));
    el.querySelector('.face-del').addEventListener('click', () => {
      const all = faceRowsEdit();
      all.splice(i, 1);
      faceReleaseAll();
      faceSaveRows(all);
      faceRender();
    });
  });
  $('face-clear').disabled = !rows.length;
  faceHudBuild();
  faceTryHint();
  faceUpdateTracking();
}

// Provspela: säger vilken sida rutorna spelar på när man är inne i Inställningar
function faceTryHint() {
  const el = $('face-try');
  if (!el) return;
  const msg = facePlayPage() === 'chords'
    ? 'Prova direkt här: rutorna spelar på Ackord, den sida du senast spelade på.'
    : 'Prova direkt här: rutorna spelar på Toner, den sida du senast spelade på.';
  if (el.dataset.msg !== msg) { el.dataset.msg = msg; el.textContent = t(msg); }
}

// Live: värdet per ansiktskälla (så man ser vad som rör sig), och mätare och värde på varje rad
function faceRenderLive() {
  const p = face.last;
  const live = $('face-live');
  if (live && face.on && face.viewVisible) {
    if (!live.children.length) {
      live.innerHTML = FACE_SOURCES.filter((s) => faceFamily(s.id) === 'face').map((s) => `<div class="face-lv" data-src="${s.id}"><span>${t(s.name)}</span><div class="bar${s.bi ? ' bi' : ''}"><i></i></div><output>0.00</output></div>`).join('');
    }
    const tracking = !!p?.tracking;
    $('face-view').classList.toggle('lost', !tracking);
    faceLiveBars(live, tracking ? p.values : null);
  }
  faceRenderRows();
}

// Staplarna för en lista med källor (ansikte eller joystick). values = null: allt noll.
function faceLiveBars(box, values) {
  box.querySelectorAll('.face-lv').forEach((el) => {
    const s = FACE_SRC[el.dataset.src];
    const v = values ? (values[s.id] ?? 0) : 0;
    const bar = el.querySelector('i');
    if (s.bi) { bar.style.left = v < 0 ? `${50 + v * 50}%` : '50%'; bar.style.width = `${Math.abs(v) * 50}%`; }
    else { bar.style.left = '0'; bar.style.width = `${v * 100}%`; }
    el.querySelector('output').textContent = v.toFixed(2);
  });
}

// Raderna under Kopplingar och panelen på spelsidan (både ansikte och joystick)
function faceRenderRows() {
  const rows = faceRows();
  const values = faceValues();
  faceTryHint();
  faceHudUpdate(rows);
  if (!face.rowsVisible) return; // raderna syns inte: inget att rita
  document.querySelectorAll('#face-rows .face-row').forEach((el, i) => {
    const row = rows[i];
    if (!row) return;
    const tg = faceTarget(row.tgt);
    const tracking = faceTracking(faceFamily(row.src));
    const v = values[row.src] ?? 0;
    const m = tracking ? (tg?.cont ? (FACE_SRC[row.src].bi ? (v + 1) / 2 : v) : faceMag(row, { values })) : 0;
    el.querySelector('.face-meter i').style.width = `${faceClamp(m, 0, 1) * 100}%`;
    // Värdet i klartext på raden (t.ex. "7/12 · B4", "5.3 kHz", "på"), så att man ser vad kopplingen gör medan man provar
    const stt = face.st[i];
    const txt = !tracking || !stt ? '' : tg?.cont ? (stt.txt ?? '') : stt.active ? t('på') : '';
    const vEl = el.querySelector('.face-val');
    if (vEl && vEl.textContent !== txt) vEl.textContent = txt;
    el.classList.toggle('on', !!face.st[i]?.active);
  });
}

// ---------- Joystick: spakar och avtryckare som kontinuerlig styrning ----------
// Anropas av js/gamepad.js varje bildruta medan en joystick är ansluten. Mäter bara när någon koppling eller
// joystickpanelen behöver det. Dödzonen (Styrning → Joystick) tar bort darr och drift kring mitten.
const gpDeadzone = (v, d) => (Math.abs(v) <= d ? 0 : Math.sign(v) * (Math.abs(v) - d) / (1 - d));
const faceUsesGp = () => faceRows().some((r) => faceFamily(r.src) === 'gp' || (r.gate && faceFamily(r.gate) === 'gp'));
// Vänster spak används av en koppling: då ska den inte också flytta markeringen (js/gamepad.js)
const FACE_LEFT_STICK = ['gpLX', 'gpLY', 'gpA1', 'gpA2']; // axel 1 och 2 är det som annars flyttar markeringen
const faceUsesLeftStick = () => faceRows().some((r) => FACE_LEFT_STICK.includes(r.src) || FACE_LEFT_STICK.includes(r.gate));

// Välj enhet: listan följer vilka joysticks som är anslutna (en sparad enhet som inte är ansluten just nu syns ändå)
function faceGpDevices() {
  const pick = $('gp-device-pick');
  if (!pick) return;
  const pads = typeof gpConnected === 'function' ? gpConnected() : [];
  const saved = ui.gpDevice.value;
  const short = (id) => id.replace(/\s*\(.*$/, '').trim() || id;
  const list = pads.map((p) => ({ id: p.id, name: short(p.id) }));
  if (saved && !list.some((d) => d.id === saved)) list.push({ id: saved, name: `${short(saved)} (${t('ej ansluten')})` });
  pick.replaceChildren(new Option(t('Första enheten'), ''), ...list.map((d) => new Option(d.name, d.id)));
  pick.value = list.some((d) => d.id === saved) ? saved : '';
  $('gp-device-count').textContent = pads.length ? t(`${pads.length} ansluten`) : t('Ingen ansluten');
}

function faceGamepadFrame() {
  const pads = typeof gpConnected === 'function' ? gpConnected() : [];
  if (!pads.length) {
    if (face.lastGp) { face.lastGp = null; faceReleaseAll('gp'); faceRenderRows(); faceApplyView(); }
    return;
  }
  const box = $('gp-live');
  const liveVisible = !!box && face.gpVisible;
  if (!faceUsesGp() && !liveVisible) return;
  const want = ui.gpDevice.value;
  const pad = (want && pads.find((p) => p.id === want)) || pads[0]; // vald enhet, annars den första
  const d = (Number(ui.gpDead.value) || 0) / 100;
  const ax = pad.axes || [];
  const trig = (i) => {
    const b = pad.buttons?.[i];
    return b ? faceClamp(b.value ?? (b.pressed ? 1 : 0), 0, 1) : 0;
  };
  const values = {
    gpLX: gpDeadzone(faceClamp(ax[0] ?? 0, -1, 1), d), gpLY: gpDeadzone(faceClamp(-(ax[1] ?? 0), -1, 1), d),
    gpRX: gpDeadzone(faceClamp(ax[2] ?? 0, -1, 1), d), gpRY: gpDeadzone(faceClamp(-(ax[3] ?? 0), -1, 1), d),
    gpLT: trig(6), gpRT: trig(7),
  };
  for (let i = 0; i < 8; i++) values[`gpA${i + 1}`] = gpDeadzone(faceClamp(ax[i] ?? 0, -1, 1), d);
  const first = !face.lastGp;
  if (liveVisible) {
    // Livelistan visar de axlar och avtryckare som den valda enheten har
    const nAx = Math.min(8, ax.length), hasTrig = (pad.buttons?.length || 0) >= 8;
    const key = `${pad.id}|${nAx}|${hasTrig}`;
    if (box.dataset.key !== key) {
      box.dataset.key = key;
      const ids = [...Array.from({ length: nAx }, (_, i) => `gpA${i + 1}`), ...(hasTrig ? ['gpLT', 'gpRT'] : [])];
      box.innerHTML = ids.map((id) => { const s = FACE_SRC[id]; return `<div class="face-lv" data-src="${s.id}"><span>${t(s.name)}</span><div class="bar${s.bi ? ' bi' : ''}"><i></i></div><output>0.00</output></div>`; }).join('');
    }
    faceLiveBars(box, values);
  }
  faceHandle({ t: performance.now(), tracking: true, values }, 'gp');
  if (first) faceApplyView(); // (panelen på spelsidan visas när joysticken börjar mätas)
}

// ---------- Rörelseomfång, dödzon och sparad kalibrering ----------
// Utslaget som räknas som "fullt" är som standard ±30° vridning, ±20° nick och ±25° lutning. Den som inte når så långt kan
// mäta sitt eget omfång: Kalibrera rörelseomfång ber om största rörelsen åt varje håll och ställer in skalan efter den.
// Omfånget sparas med inställningarna (följer med i Mina presets). Själva kalibreringen (neutralläget) sparas bara på
// enheten och bara om man själv slår på det (Spara kalibreringen), och kan aldrig innehålla någon bild.
const FACE_RANGE_DEF = { yaw: 30, pitch: 20, roll: 25 };
const FACE_EXP_DEF = { mouthOpen: 0.5, smile: 0.5 };
const FACE_RANGE_STEPS = [
  { key: 'yaw', bi: true, text: 'Vrid huvudet så långt du kan åt båda hållen' },
  { key: 'pitch', bi: true, text: 'Nicka så långt du kan uppåt och nedåt' },
  { key: 'roll', bi: true, text: 'Luta huvudet så långt du kan åt båda hållen' },
  { key: 'mouthOpen', bi: false, text: 'Öppna munnen så mycket du kan' },
  { key: 'smile', bi: false, text: 'Le så brett du kan' },
];
const FACE_CAL_KEY = 'hoverPadsFaceCal';

function faceRangeStored() {
  try { const o = JSON.parse(ui.faceRange.value || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; }
}
function faceRangeSave(o) {
  ui.faceRange.value = Object.keys(o).length ? JSON.stringify(o) : '';
  saveSettings();
}
// Motorn följer de sparade värdena (anropas när motorn skapas, när omfånget ändras och efter ett laddat preset)
function faceApplyRange() {
  const dead = (Number(ui.faceDead.value) || 0) / 100;
  $('face-dead-value').textContent = `${Math.round(dead * 100)} %`;
  $('gp-dead-value').textContent = `${Number(ui.gpDead.value) || 0} %`;
  if (!face.fc) return;
  const r = faceRangeStored(), o = face.fc.opts;
  for (const k of Object.keys(FACE_RANGE_DEF)) { o.range[k] = Number(r[k]) > 0 ? Number(r[k]) : FACE_RANGE_DEF[k]; o.dead[k] = dead; }
  for (const k of Object.keys(FACE_EXP_DEF)) o.expressionRange[k] = Number(r[k]) > 0 ? Number(r[k]) : FACE_EXP_DEF[k];
}
// Siffrorna under Anpassa följer det sparade omfånget
function faceRangeRender() {
  const r = faceRangeStored();
  for (const k of Object.keys(FACE_RANGE_DEF)) {
    const el = $(`face-range-${k}`);
    if (el && document.activeElement !== el) el.value = Number(r[k]) > 0 ? r[k] : FACE_RANGE_DEF[k];
  }
  faceApplyRange();
  if ($('face-range-reset')) $('face-range-reset').disabled = !ui.faceRange.value;
}

function faceCalSaved() { try { return JSON.parse(localStorage.getItem(FACE_CAL_KEY) || 'null'); } catch { return null; } }
function faceCalStore() {
  if (!$('face-savecal').checked) return;
  const neutral = face.fc?.calibrated ? face.fc.getNeutral() : (faceCalSaved()?.neutral ?? null);
  try { localStorage.setItem(FACE_CAL_KEY, JSON.stringify({ neutral, t: Date.now() })); } catch { /* ingen lagring */ }
}
function faceCalLoad() {
  const c = faceCalSaved();
  if (!c?.neutral || !face.fc) return false;
  face.fc.setNeutral(c.neutral);
  return true;
}

let faceRangeRun = 0; // ökas när en körning startar eller avbryts
async function faceCalibrateRange() {
  const btn = $('face-calibrate-range');
  if (faceRangeRun && btn.dataset.running) { faceRangeRun++; return; } // andra trycket avbryter
  if (!face.on) return;
  const run = ++faceRangeRun;
  btn.dataset.running = '1';
  btn.querySelector('span').textContent = t('Avbryt');
  $('face-calibrate').disabled = true;
  const stored = faceRangeStored();
  const result = [];
  face.rangeBusy = true;
  faceUpdateTracking();
  try {
    if (!face.fc.calibrated) await faceCalibrate(); // omfånget mäts från neutralläget
    for (let i = 0; i < FACE_RANGE_STEPS.length; i++) {
      const s = FACE_RANGE_STEPS[i];
      const label = `${i + 1}/${FACE_RANGE_STEPS.length} ${t(s.text)}`;
      faceStatus(`${label} …`);
      await new Promise((r) => setTimeout(r, face.rangeMs.prep));
      if (run !== faceRangeRun) break;
      let top = 0;
      const t0 = performance.now();
      while (performance.now() - t0 < face.rangeMs.measure) {
        if (run !== faceRangeRun) break;
        const rel = face.last?.rel?.[s.key];
        if (Number.isFinite(rel)) top = Math.max(top, s.bi ? Math.abs(rel) : rel);
        faceStatus(`${label} – ${Math.ceil((face.rangeMs.measure - (performance.now() - t0)) / 1000)} s`);
        await new Promise((r) => setTimeout(r, 80));
      }
      if (run !== faceRangeRun) break;
      if (s.bi ? top >= 3 : top >= 0.05) { // en märkbar rörelse: skalan blir 85 % av den största
        stored[s.key] = s.bi ? faceClamp(Math.round(top * 0.85), 5, 60) : faceClamp(Math.round(top * 0.85 * 100) / 100, 0.08, 1);
        result.push(s.bi ? `${t(FACE_SRC[s.key].name)} ±${stored[s.key]}°` : `${t(FACE_SRC[s.key].name)} ${Math.round(stored[s.key] * 100)} %`);
      } else result.push(`${t(FACE_SRC[s.key].name)}: ${t('ingen rörelse märktes')}`);
      faceRangeSave(stored);
      faceRangeRender();
    }
    if (run === faceRangeRun) {
      faceStatus(`${t('Omfånget är inställt:')} ${result.join(', ')}.`);
      log(t('Rörelseomfånget är kalibrerat.'));
    } else faceStatus('Avbrutet. Det som hann mätas är sparat.');
  } finally {
    face.rangeBusy = false;
    faceUpdateTracking();
    delete btn.dataset.running;
    btn.querySelector('span').textContent = t('Kalibrera rörelseomfång');
    if (face.on) $('face-calibrate').disabled = false;
    faceCalStore();
  }
}

function setupFace() {
  if (!$('face-set')) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    $('face-toggle').disabled = true;
    faceStatus('Kameran stöds inte här (kräver https eller localhost).');
  }
  $('face-toggle').addEventListener('click', () => (face.on ? faceStop() : faceStart()));
  $('face-calibrate').addEventListener('click', faceCalibrate);
  $('face-calibrate-range').addEventListener('click', faceCalibrateRange);
  // Rörelseomfånget för hand (grader som motsvarar fullt utslag)
  for (const k of Object.keys(FACE_RANGE_DEF)) {
    $(`face-range-${k}`).addEventListener('change', (e) => {
      const o = faceRangeStored();
      o[k] = faceClamp(Math.round(Number(e.target.value)) || FACE_RANGE_DEF[k], 5, 60);
      faceRangeSave(o);
      faceRangeRender();
    });
  }
  $('face-range-reset').addEventListener('click', () => { ui.faceRange.value = ''; saveSettings(); faceRangeRender(); faceStatus('Rörelseomfånget är som från början.'); });
  ui.faceDead.addEventListener('input', faceApplyRange);
  ui.gpDead.addEventListener('input', faceApplyRange);
  // Spara kalibreringen på den här enheten (valfritt)
  $('face-savecal').checked = !!faceCalSaved();
  $('face-savecal').addEventListener('change', () => {
    if ($('face-savecal').checked) faceCalStore();
    else { try { localStorage.removeItem(FACE_CAL_KEY); } catch { /* ingen lagring */ } }
  });
  $('face-suggest-gp').addEventListener('click', () => {
    faceReleaseAll();
    faceSaveRows(FACE_SUGGEST_GP.map((r) => ({ ...FACE_DEFAULT_ROW, ...r })));
    faceRender();
  });
  $('gp-go-links').addEventListener('click', () => showControlSub('links'));
  $('face-suggest-head').addEventListener('click', () => {
    faceReleaseAll();
    faceSaveRows(FACE_SUGGEST_HEAD.map((r) => ({ ...FACE_DEFAULT_ROW, ...r })));
    faceRender();
  });
  $('gp-device-pick').addEventListener('change', () => {
    ui.gpDevice.value = $('gp-device-pick').value;
    ui.gpDevice.dispatchEvent(new Event('change')); // sparar
    faceReleaseAll('gp');
    const box = $('gp-live'); if (box) box.dataset.key = '';
  });
  window.addEventListener('gamepadconnected', faceGpDevices);
  window.addEventListener('gamepaddisconnected', faceGpDevices);
  faceGpDevices();
  window.addEventListener('gamepadconnected', faceApplyView); // panelen på spelsidan följer om joysticken syns
  faceWatch('face-view', 'viewVisible');
  faceWatch('links-set', 'rowsVisible');
  faceWatch('gamepad-set', 'gpVisible');
  faceRangeRender();
  ui.faceShow.addEventListener('change', faceApplyView);
  ui.faceHud.addEventListener('change', faceApplyView);
  ui.faceOpacity.addEventListener('input', faceApplyView);
  faceApplyView();
  $('face-add').addEventListener('click', () => {
    const all = faceRowsEdit();
    all.push({ ...FACE_DEFAULT_ROW });
    faceSaveRows(all);
    faceRender();
  });
  $('face-suggest-zone').addEventListener('click', () => {
    faceReleaseAll();
    faceSaveRows(FACE_SUGGEST_ZONE.map((r) => ({ ...FACE_DEFAULT_ROW, ...r })));
    faceRender();
  });
  ui.posParam.addEventListener('change', faceRender); // varningen på Läge på rutan följer valet
  $('face-suggest').addEventListener('click', () => {
    faceReleaseAll();
    faceSaveRows(FACE_SUGGEST.map((r) => ({ ...FACE_DEFAULT_ROW, ...r })));
    faceRender();
  });
  $('face-clear').addEventListener('click', () => { faceReleaseAll(); faceSaveRows([]); faceRender(); });
  // Kameran av när appen döljs (skärmlås, annan flik) – ingen bakgrundsövervakning
  document.addEventListener('visibilitychange', () => { if (document.hidden && face.on) faceStop(); });
  window.addEventListener('pagehide', faceStop);
  faceRender();
}
