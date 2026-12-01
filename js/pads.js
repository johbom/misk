// Rutor i allmänhet: spela/släpp, mus-hover och pekskärm.

// ---------- Gemensamt för alla rutor ----------
// En ruta (pad) har: el (hela rutan), notes() (vilka MIDI-toner), label (för loggen)
const notePads = [];
const chordPads = [];
const allPads = () => [...notePads, ...chordPads];

const noteName = (n) => `${NOTE_NAMES[n % 12]}${Math.floor(n / 12) - 1}`;
const clampNote = (n) => Math.max(0, Math.min(127, n));

// ---------- Pekare över en ruta (mus, ögonstyrning, finger) ----------
// Alla pekare går genom enterPad/leavePad. Tillgänglighetsinställningarna gäller pekare som SVÄVAR
// (blick eller mus utan nedtryckt knapp). Trycker man eller drar med finger/musknapp är det avsiktligt,
// och då spelar det direkt – annars skulle t.ex. svep och harpa över strängarna sluta fungera.
//  - aktiveringstid: pekaren måste vila på rutan en stund innan den spelar (mot "Midas touch")
//  - släppfördröjning: pekaren får darra ut över kanten en kort stund utan att tonen släpps
//  - spärrtid: samma ruta kan inte spelas igen direkt (mot stamning vid kanten)
const ms = (el) => Number(el.value) || 0;

function hoverState(pad) {
  if (!pad.hover) pad.hover = { on: new Set(), dwell: 0, leave: 0, last: -Infinity };
  return pad.hover;
}

function enterPad(pad, src, pressed = false) {
  if (scanning() || restOn()) return;
  const h = hoverState(pad);
  const wasEmpty = h.on.size === 0;
  h.on.add(src);
  if (h.leave) { clearTimeout(h.leave); h.leave = 0; return; } // tillbaka inom tålighetstiden
  if (!wasEmpty) return;
  const wait = pressed ? 0 : ms(ui.dwell);
  if (!wait) { activate(pad, pressed); return; }
  pad.el.style.setProperty('--dwell-ms', `${wait}ms`);
  pad.el.classList.add('dwelling');
  gazeDwell(wait);
  h.dwell = setTimeout(() => { h.dwell = 0; pad.el.classList.remove('dwelling'); gazeDwell(0); activate(pad); }, wait);
}

function leavePad(pad, src, pressed = false) {
  const h = hoverState(pad);
  if (!h.on.delete(src) || h.on.size) return;
  const grace = pressed ? 0 : ms(ui.releaseDelay);
  const done = () => {
    h.leave = 0;
    cancelDwell(pad);
    if (ui.playMode.value === 'hold' || pad.followHeld) release(pad); // (Följ tonen med Hold av: alltid)
  };
  if (grace) h.leave = setTimeout(done, grace);
  else done();
}

function cancelDwell(pad) {
  const h = hoverState(pad);
  if (h.dwell) { clearTimeout(h.dwell); h.dwell = 0; gazeDwell(0); }
  pad.el.classList.remove('dwelling');
}

// Spela, om spärrtiden har gått ut (gäller inte när man trycker/drar)
function activate(pad, pressed = false) {
  if (restOn()) return; // Vila: inget spelas (js/access.js)
  if (typeof padRecOn === 'function' && padRecOn() && notePads.includes(pad)) return; // inspelningsläget (js/padrec.js)
  const h = hoverState(pad);
  const now = performance.now();
  if (!pressed && now - h.last < ms(ui.lockout)) return;
  h.last = now;
  trigger(pad);
}

function resetHover() {
  slop.pad = null;
  allPads().forEach((p) => {
    const h = hoverState(p);
    clearTimeout(h.leave);
    h.leave = 0;
    h.on.clear();
    cancelDwell(p);
  });
}

// Musen (och ögonstyrning, som styr muspekaren); fingrar sköts av setupTouch() nedan.
function attachHover(pad, hitEl) {
  hitEl.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch') return;
    // Spela vid klick: bara svävning räknas inte (ögonprogram som klickar själv ska inte låta när blicken bara passerar)
    if (ui.playOn.value === 'click' && !e.buttons) return;
    enterPad(pad, 'mouse', e.buttons > 0);
  });
  hitEl.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'touch') leavePad(pad, 'mouse', e.buttons > 0);
  });
  hitEl.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' && ui.playOn.value === 'click') leavePad(pad, 'mouse', true);
  });
  // Trycker man på en ruta som väntar ut aktiveringstiden spelar den direkt
  hitEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' && ui.playOn.value === 'click' && !scanning()) { enterPad(pad, 'mouse', true); return; }
    if (e.pointerType === 'touch' || !hoverState(pad).dwell || scanning()) return;
    cancelDwell(pad);
    activate(pad, true);
  });
}

// ---------- Pekskärm ----------
// Ett finger "fångas" av elementet det landade på, så enter/leave på rutorna går inte att lita på
// (särskilt i Safari på iPhone). I stället kollar vi vid varje rörelse vilken ruta som ligger under
// fingret. Varje finger följs för sig, så flera fingrar kan spela samtidigt.
const fingers = new Map(); // pointerId -> ruta under fingret (eller null i ett mellanrum)

// Spelytan = allt utom reglage, flikar, inställningar och menyer – även bakgrunden runt rutorna,
// så att man kan börja dra var som helst och glida in på rutorna.
const CONTROLS = 'header, #play-bar, #seq-bar, #settings, #song-panel, #chord-picker, #start-overlay, dialog, input, select, label, a, button:not(.pad)';
const inPlayArea = (target) => target instanceof Element && !target.closest(CONTROLS);

function padAt(x, y) {
  const el = document.elementFromPoint(x, y)?.closest('.pad');
  return el ? allPads().find((p) => p.el === el) || null : null;
}

function moveFinger(id, pad) {
  const old = fingers.get(id) || null;
  if (pad === old) return;
  fingers.set(id, pad);
  if (old) leavePad(old, id, true); // ett finger på skärmen trycker alltid
  if (pad) enterPad(pad, id, true);
}

function liftFinger(id) {
  if (!fingers.has(id)) return;
  moveFinger(id, null);
  fingers.delete(id);
}

function setupTouch() {
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !inPlayArea(e.target) || scanning()) return;
    // iOS kan ha pausat ljudet (skärmlås, samtal) – väck det vid beröring
    wakeAudio();
    try { e.target.releasePointerCapture(e.pointerId); } catch {}
    fingers.set(e.pointerId, null);
    moveFinger(e.pointerId, padAt(e.clientX, e.clientY));
  });
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || !fingers.has(e.pointerId)) return;
    moveFinger(e.pointerId, padAt(e.clientX, e.clientY));
  });
  document.addEventListener('pointerup', (e) => liftFinger(e.pointerId));
  document.addEventListener('pointercancel', (e) => liftFinger(e.pointerId));

  // Hindra iOS från att tolka dragningen som scroll/zoom (då avbryts fingret mitt i)
  const block = (e) => { if (inPlayArea(e.target)) e.preventDefault(); };
  document.addEventListener('touchstart', block, { passive: false });
  document.addEventListener('touchmove', block, { passive: false });
}

// ---------- Träffzon: blick och pekare som är lite fel räknas ändå som på rutan ----------
// En ögonstyrningsenhet visar ofta lite fel (felvisning). Hamnar pekaren utanför alla rutor men inom träffzonen från en av dem,
// räknas den som på den närmaste rutan, så att en liten miss inte betyder att inget händer. Bara för pekare som svävar
// (inte finger, och inte när rutorna spelar vid klick).
const slop = { pad: null };
function slopTarget(x, y, r) {
  let best = null;
  let bestD = r + 1;
  for (const pad of visiblePads()) {
    const b = pad.el.getBoundingClientRect();
    if (!b.width) continue;
    const dx = Math.max(b.left - x, 0, x - b.right);
    const dy = Math.max(b.top - y, 0, y - b.bottom);
    const d = Math.hypot(dx, dy);
    if (d < bestD) { bestD = d; best = pad; }
  }
  return best;
}
function slopMove(e) {
  const r = Number(ui.hitSlop.value) || 0;
  let want = null;
  if (r && e.pointerType !== 'touch' && ui.playOn.value !== 'click' && !padAt(e.clientX, e.clientY)) want = slopTarget(e.clientX, e.clientY, r);
  if (slop.pad && !slop.pad.el.isConnected) slop.pad = null;
  if (want === slop.pad) return;
  const old = slop.pad;
  slop.pad = want;
  if (want) enterPad(want, 'slop'); // (in på den nya före ut från den gamla, så att samma ruta inte släpps och spelas om)
  if (old) leavePad(old, 'slop');
}
function setupHitSlop() {
  window.addEventListener('pointermove', slopMove, { passive: true });
  ui.hitSlop.addEventListener('change', () => { if (!Number(ui.hitSlop.value)) slopMove({ pointerType: 'mouse', clientX: -1e6, clientY: -1e6 }); });
}

function trigger(pad) {
  if (!audioCtx) return; // inte startat än
  if (picker.open) return; // tyst medan högerklicksmenyn är öppen
  if (seqFollow(pad)) return; // Följ tonen: rutan flyttar slingan på Toner i skalan i stället (js/seq.js)
  seqInput(pad); // stegsequencern: skriv in rutan i markerat steg (js/seq.js)
  const mode = ui.playMode.value;
  if (mode === 'latch') {
    // Ligg kvar: samma ruta igen stänger av, en annan ruta tar över
    const wasOn = !!pad.release;
    allPads().forEach(release);
    if (wasOn) { log(`■ ${pad.label()}`); return; }
  }
  release(pad);
  pad.el.classList.add('active');

  // Läge på rutan = Voicing: var på ackordrutan pekaren är väljer voicing (js/position.js)
  pad.voiceAt = posVoicingFor(pad, padPosNow(pad));
  const notes = pad.notes(pad.voiceAt);
  const stops = [];
  const useSample = ui.outAudio.checked && !!pad.sample;
  // Ny voicing när pekaren går över till ett annat band på rutan: tonerna i den nya (eller null)
  const revoice = (x) => {
    const v = posVoicingFor(pad, x, pad.voiceAt);
    if (!v || v === pad.voiceAt) return null;
    pad.voiceAt = v;
    const next = pad.notes(v);
    showVoicing(pad);
    log(`▶ ${pad.label()} · ${t(voicingName(v))}  (${next.map(noteName).join(' ')})`);
    return next;
  };
  if (arpOn()) {
    // Arpeggiator: tonerna spelas en i taget i takt (js/arp.js) så länge rutan låter
    arpAdd(pad, notes);
    pad.release = () => arpRemove(pad);
    pad.vibrato = (cents, rate) => arpVibrato(pad, cents, rate);
    pad.posTarget = (x, first) => {
      if (posVoicingOn()) { const next = revoice(x); if (next) arpReplace(pad, next); return; }
      arpPos(pad, x, first);
      if (ui.outMidi.checked) posMidi(x);
    };
  } else {
  if (useSample) stops.push(playSample(pad.sample));
  else if (ui.outAudio.checked && pad.drum) stops.push(drumHit(pad.drum));
  // Varje ton för sig (ljud och MIDI), så att en ny voicing kan låta de gemensamma tonerna ligga kvar
  const level = 1 / Math.sqrt(notes.length);
  const held = new Map(); // ton -> dess stopp
  const noteStart = (n) => {
    const s = [];
    if (ui.outAudio.checked && !useSample && !pad.drum) s.push(padEngine(pad).noteOn(n, level));
    if (ui.outMidi.checked) { const ch = midiChannel(); noteOn(n, ch); s.push(() => noteOff(n, ch)); }
    held.set(n, s);
  };
  notes.forEach(noteStart);
  let oscStop = oscNoteOn(pad, notes);
  const all = () => [...stops, ...[...held.values()].flat(), ...(oscStop ? [oscStop] : [])];
  pad.release = () => all().forEach((s) => s());
  // Vibrato på allt som rutan spelar just nu (styrs av js/vibrato.js)
  pad.vibrato = (cents, rate) => all().forEach((s) => s.vibrato && s.vibrato(cents, rate));
  // Läge på rutan (avancerat, js/position.js)
  pad.posTarget = (x, first) => {
    if (posVoicingOn()) {
      const next = revoice(x);
      if (!next) return;
      for (const [n, s] of held) if (!next.includes(n)) { s.forEach((f) => f()); held.delete(n); }
      next.forEach((n) => { if (!held.has(n)) noteStart(n); });
      if (oscStop) { oscStop(); oscStop = oscNoteOn(pad, next); }
      return;
    }
    all().forEach((s) => s.pos && s.pos(x, posParam(), first));
    if (ui.outMidi.checked) posMidi(x);
  };
  }
  showVoicing(pad);
  pad.posX = null;
  posStart(pad);
  log(`▶ ${pad.label()}${pad.voiceAt ? ` · ${t(voicingName(pad.voiceAt))}` : ''}${pad.drum ? '' : `  (${notes.map(noteName).join(' ')})`}${arpOn() ? '  · arp' : ''}`);

  // One-shot och Bestämd längd: släpps av en timer, inte av pekaren
  const length = mode === 'fixed' ? ms(ui.noteLength) || ONESHOT_MS
    : mode === 'shot' ? (useSample ? pad.sample.duration * 1000 : pad.drum ? DRUM_SHOT_MS : naturalLength(pad)) : 0;
  if (length) {
    const r = pad.release;
    setTimeout(() => { if (pad.release === r) release(pad); }, length);
  }
}

// One-shot för syntljud: anslag + avklingning enligt ljudets volymkurva (0,3–5 s)
function naturalLength(pad) {
  const p = padEngine(pad).p;
  return Math.min(5000, Math.max(300, (p.attack + 2 * p.decay) * 1000));
}

function release(pad) {
  pad.el.classList.remove('active');
  if (pad.release) { pad.release(); pad.release = null; }
  pad.vibrato = null;
  if (pad.posTarget) { pad.posTarget = null; pad.posX = null; posReleased(); }
  if (pad.voiceAt !== undefined) { pad.voiceAt = null; showVoicing(pad); }
}

// Läge på rutan = Voicing: rutan visar vilken voicing som låter
function showVoicing(pad) {
  const el = pad.el.querySelector('.chord-voicing');
  if (el) el.textContent = pad.voiceAt ? t(voicingName(pad.voiceAt)) : '';
}
