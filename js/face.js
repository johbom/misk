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
];
const FACE_SRC = Object.fromEntries(FACE_SOURCES.map((s) => [s.id, s]));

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

function faceRows() {
  try {
    const a = JSON.parse(ui.faceMap.value || '[]');
    return Array.isArray(a) ? a.filter((r) => r && FACE_SRC[r.src]).map((r) => ({ ...FACE_DEFAULT_ROW, ...r })) : [];
  } catch { return []; }
}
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
  last: null, // senaste mätningen
};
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
  const v = p.values[row.src];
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
    st.pad = null; st.playing = null; st.down = false; st.gate = false;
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

// Släpp allt som hålls (ansiktet försvann, kameran stängs, kopplingarna ändras)
function faceReleaseAll() {
  const rows = faceRows();
  face.st.forEach((st, i) => {
    if (!st) return;
    if (rows[i] && (st.down || rows[i].tgt === 'zone')) faceUp(rows[i], st);
    faceRestoreSynth(st);
  });
  face.st = [];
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
  const v = p.values[row.src];
  let t = FACE_SRC[row.src].bi ? (v + 1) / 2 : v;
  if (row.inv) t = 1 - t;
  const raw = faceClamp(t, 0, 0.9999) * n;
  // Hysteres: kvar i rutan tills man kommit en bit in i nästa (så att det inte fladdrar vid kanten)
  let idx = Math.floor(raw);
  if (st.zone != null && st.zone < n && raw > st.zone - 0.15 && raw < st.zone + 1.15) idx = st.zone;
  let gateOn = true;
  if (row.gate) {
    const g = FACE_SRC[row.gate].bi ? Math.abs(p.values[row.gate]) : p.values[row.gate];
    const th = faceClamp(Number(row.gon) / 100, 0.05, 0.95);
    st.gate = st.gate ? g > th * 0.7 : g > th;
    gateOn = st.gate;
  }
  const want = gateOn && faceCanPlay() && n > 0 ? idx : null;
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
function faceHandle(p) {
  face.last = p;
  const rows = faceRows();
  if (!p.tracking) {
    faceReleaseAll();
    faceRenderLive();
    return;
  }
  const now = p.t;
  rows.forEach((row, i) => {
    const st = face.st[i] || (face.st[i] = { active: false, since: 0, fired: false, next: 0, down: false });
    const tg = faceTarget(row.tgt);
    if (!tg) return;
    if (tg.zone) { faceZone(row, p, st); return; }
    if (tg.cont) {
      const v = p.values[row.src];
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
      face.fc.onUpdate(faceHandle);
      await face.fc.init();
    }
    faceStatus('Startar kameran …');
    await face.fc.start($('face-video'));
    face.on = true;
    document.body.classList.add('face-on');
    $('face-toggle').setAttribute('aria-pressed', 'true');
    $('face-toggle').querySelector('span').textContent = t('Stäng av kameran');
    $('face-calibrate').disabled = false;
    $('face-view').hidden = false;
    faceApplyView();
    faceStatus('Kameran är på. Titta rakt fram och tryck på Kalibrera.');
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
  if ($('face-view')) $('face-view').hidden = true;
  faceApplyView();
  faceStatus('Kameran är av.');
}

async function faceCalibrate() {
  if (!face.on) return;
  $('face-calibrate').disabled = true;
  faceStatus('Kalibrerar … titta rakt fram med slappt ansikte och stängd mun.');
  await face.fc.calibrate(2000);
  $('face-calibrate').disabled = false;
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
  document.body.classList.toggle('face-hud', face.on && ui.faceHud.checked && faceRows().length > 0);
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

function faceHudUpdate(rows, p) {
  if (!face.hud || !ui.faceHud.checked) return;
  face.hud.forEach((h, i) => {
    const row = rows[i];
    const st = face.st[i];
    if (!row || !st) return;
    const tg = faceTarget(row.tgt);
    let w, txt, on = false;
    if (tg?.cont) { w = st.f ?? 0; txt = st.txt ?? ''; on = !!st.live; }
    else { w = p?.tracking ? faceMag(row, p) : 0; on = !!st.active; txt = on ? t('på') : ''; }
    const wp = Math.round(faceClamp(w, 0, 1) * 100);
    if (wp !== h.w) { h.w = wp; h.bar.style.width = `${wp}%`; }
    if (txt !== h.txt) { h.txt = txt; h.val.textContent = txt; }
    h.el.classList.toggle('on', on);
  });
}

// ---------- Gränssnittet ----------
const faceOpt = (v, label, sel) => `<option value="${v}"${sel ? ' selected' : ''}>${label}</option>`;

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
      <select data-k="src">${FACE_SOURCES.map((x) => faceOpt(x.id, t(x.name), x.id === row.src)).join('')}</select></label>
    ${s.bi && !cont ? `<label class="face-f"><span>${t('Riktning')}</span><select data-k="side">${sideOpts}</select></label>` : ''}
    <label class="face-f face-wide"><span>${t('styr')}</span>
      <select data-k="tgt">${faceTargetOptions(row.tgt, row.src)}</select></label>
    ${zone ? `
      <label class="face-f"><span>${t('Antal rutor (0 = alla)')}</span><input type="number" data-k="n" min="0" max="32" step="1" value="${row.n}"></label>
      <label class="face-f"><span>${t('Spela när')}</span><select data-k="gate">${faceOpt('', t('Alltid'), !row.gate)}${FACE_SOURCES.map((x) => faceOpt(x.id, t(x.name), x.id === row.gate)).join('')}</select></label>
      ${row.gate ? `<label class="face-f"><span>${t('Tröskel (%)')}</span><input type="number" data-k="gon" min="10" max="90" step="5" value="${row.gon}"></label>` : ''}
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
      const all = faceRows();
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
      const all = faceRows();
      all.splice(i, 1);
      faceReleaseAll();
      faceSaveRows(all);
      faceRender();
    });
  });
  $('face-clear').disabled = !rows.length;
  faceHudBuild();
  faceTryHint();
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

// Live: värdet per källa (så man ser vad som rör sig) och mätaren på varje rad
function faceRenderLive() {
  const p = face.last;
  const live = $('face-live');
  if (!live || !face.on) return;
  if (!live.children.length) {
    live.innerHTML = FACE_SOURCES.map((s) => `<div class="face-lv" data-src="${s.id}"><span>${t(s.name)}</span><div class="bar${s.bi ? ' bi' : ''}"><i></i></div><output>0.00</output></div>`).join('');
  }
  const tracking = !!p?.tracking;
  $('face-view').classList.toggle('lost', !tracking);
  live.querySelectorAll('.face-lv').forEach((el) => {
    const s = FACE_SRC[el.dataset.src];
    const v = tracking ? p.values[s.id] : 0;
    const bar = el.querySelector('i');
    if (s.bi) { bar.style.left = v < 0 ? `${50 + v * 50}%` : '50%'; bar.style.width = `${Math.abs(v) * 50}%`; }
    else { bar.style.left = '0'; bar.style.width = `${v * 100}%`; }
    el.querySelector('output').textContent = v.toFixed(2);
  });
  const rows = faceRows();
  faceTryHint();
  faceHudUpdate(rows, p);
  document.querySelectorAll('#face-rows .face-row').forEach((el, i) => {
    const row = rows[i];
    if (!row) return;
    const tg = faceTarget(row.tgt);
    const m = tracking ? (tg?.cont ? (FACE_SRC[row.src].bi ? (p.values[row.src] + 1) / 2 : p.values[row.src]) : faceMag(row, p)) : 0;
    el.querySelector('.face-meter i').style.width = `${faceClamp(m, 0, 1) * 100}%`;
    // Värdet i klartext på raden (t.ex. "7/12 · B4", "5.3 kHz", "på"), så att man ser vad kopplingen gör medan man provar
    const stt = face.st[i];
    const txt = !tracking || !stt ? '' : tg?.cont ? (stt.txt ?? '') : stt.active ? t('på') : '';
    const vEl = el.querySelector('.face-val');
    if (vEl && vEl.textContent !== txt) vEl.textContent = txt;
    el.classList.toggle('on', !!face.st[i]?.active);
  });
}

function setupFace() {
  if (!$('face-set')) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    $('face-toggle').disabled = true;
    faceStatus('Kameran stöds inte här (kräver https eller localhost).');
  }
  $('face-toggle').addEventListener('click', () => (face.on ? faceStop() : faceStart()));
  $('face-calibrate').addEventListener('click', faceCalibrate);
  ui.faceShow.addEventListener('change', faceApplyView);
  ui.faceHud.addEventListener('change', faceApplyView);
  ui.faceOpacity.addEventListener('input', faceApplyView);
  faceApplyView();
  $('face-add').addEventListener('click', () => {
    const all = faceRows();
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
