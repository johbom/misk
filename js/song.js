// Song: en spårsequencer med ett trumspår och ett ackordspår.
//
// Man skapar mönster (en takt på 16 steg): trumpmönster (vilka trummor som slås an på varje steg) och
// ackordmönster (vilket ackord som spelas på ett steg, och hur länge det klingar). Mönstren sparas på enheten
// och läggs sedan efter varandra i ett spår, en takt per plats, så man bygger en grund till en låt. Spåren
// spelas samtidigt och går runt; är de olika långa går det kortare spåret runt inom det längre.
//
// Ackorden är rutorna på sidan Ackord (ett mönster minns vilken ruta, inte vilket ackord): ändrar man
// ackorden eller tonarten följer låten med. Allt spelas med samma ljud som annars (inklusive MIDI ut och OSC).
// Tempot är detsamma som arpeggiatorns och sequencerns.

const SONG_KEY = 'hoverPadsSong';
const SONG_STEPS = 16;
const SONG_MAX_BARS = 16;
// Trummorna i mönstret: GM-nummer, och reserver om trumsetet saknar den första (trumseten har olika uppsättning)
const SONG_DRUMS = [
  { id: 'kick', name: 'Bastrumma', gm: [36] },
  { id: 'snare', name: 'Virvel', gm: [38] },
  { id: 'hat', name: 'Hihat', gm: [42, 44] },
  { id: 'ohat', name: 'Öppen hihat', gm: [46] },
  { id: 'clap', name: 'Handklapp', gm: [39, 37] },
  { id: 'tomlo', name: 'Låg tom', gm: [45, 41, 47] },
  { id: 'tomhi', name: 'Hög tom', gm: [48, 50, 43, 47] },
  { id: 'crash', name: 'Cymbal', gm: [49, 51, 55, 53, 56] },
];

const song = {
  data: null, // { patterns, tracks: { drums: [id|null], chords: [id|null] }, kit }
  play: false,
  preview: null, // { kind, id }: ett mönster som går runt ensamt
  step: 0,
  nextTime: 0,
  timer: null,
  pending: [],
  now: -1, // spelande taktnummer (för markeringen)
  nowStep: -1,
  edit: { kind: 'drums', id: null, brush: 0 },
  pen: { drums: null, chords: null }, // valt mönster per spår: det som läggs i takterna
};

// ---------- Data ----------
const songId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const songBlank = (kind) => ({ id: songId(), kind, name: '', steps: Array(SONG_STEPS).fill(kind === 'drums' ? 0 : -1), ...(kind === 'drums' ? { acc: Array(SONG_STEPS).fill(0) } : {}) });

// Bitmask för en lista med steg: [steg → lista med trum-index]
const songDrumPat = (name, rows, acc = []) => {
  const p = songBlank('drums');
  p.name = name;
  acc.forEach((s) => { p.acc[s] = 1; });
  SONG_DRUMS.forEach((d, bit) => { (rows[d.id] || []).forEach((s) => { p.steps[s] |= 1 << bit; }); });
  return p;
};
const songChordPat = (name, at) => {
  const p = songBlank('chords');
  p.name = name;
  Object.entries(at).forEach(([s, c]) => { p.steps[Number(s)] = c; });
  return p;
};

// Trummaskinens mixer: nivå, mute och solo per trumma, och swing (50 = rakt, 75 = tydlig shuffle)
// Symboler: tysta (högtalare med kryss), solo (hörlurar), accent (kraftigare slag) och swing
const songIco = (b) => `<svg class="song-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
const SONG_ICO = {
  mute: songIco('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>'),
  solo: songIco('<path d="M4.5 15v-3a7.5 7.5 0 0 1 15 0v3"/><rect x="3.5" y="14.5" width="4" height="6" rx="1.5"/><rect x="16.5" y="14.5" width="4" height="6" rx="1.5"/>'),
  accent: songIco('<path d="M7 5l9 7-9 7"/><path d="M17.5 4.5v15" opacity=".6"/>'),
  swing: songIco('<path d="M3 15c3-9 6-9 9 0s6 9 9 0"/>'),
  metro: songIco('<path d="M8 20h8l-2.2-14h-3.6z"/><path d="M12 15l4-7"/><path d="M4 4l2 2M20 4l-2 2" opacity=".6"/>'),
  tempo: songIco('<path d="M8 20h8l-2.2-14h-3.6z"/><path d="M12 15l4-7"/>'),
  drums: songIco('<ellipse cx="12" cy="9" rx="8" ry="3"/><path d="M4 9v7c0 1.7 3.6 3 8 3s8-1.3 8-3V9M8 4 5 2M16 4l3-2"/>'),
  chords: songIco('<path d="M3 8h18M3 12h18M3 16h18" opacity=".5"/><circle cx="8" cy="8" r="1.7" fill="currentColor" stroke="none"/><circle cx="8" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="8" cy="16" r="1.7" fill="currentColor" stroke="none"/><circle cx="16" cy="10" r="1.7" fill="currentColor" stroke="none"/><circle cx="16" cy="14" r="1.7" fill="currentColor" stroke="none"/>'),
  add: songIco('<path d="M12 5v14M5 12h14"/>'),
  copy: songIco('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  clear: songIco('<path d="M4 18 14 5l6 5-8 9H7z"/><path d="M10 14l4 3.5"/>'),
  trash: songIco('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>'),
  kit: songIco('<ellipse cx="12" cy="9" rx="8" ry="3"/><path d="M4 9v7c0 1.7 3.6 3 8 3s8-1.3 8-3V9"/>'),
};
const songMixDefault = () => ({ level: SONG_DRUMS.map(() => 0.8), mute: SONG_DRUMS.map(() => false), solo: SONG_DRUMS.map(() => false) });

function songDefaults() {
  const pats = [
    songDrumPat('Fyrtakt', { kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14] }, [0, 8]),
    songDrumPat('Rock', { kick: [0, 6, 8, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] }),
    songDrumPat('Halvtid', { kick: [0, 10], snare: [8], hat: [0, 4, 8, 12], ohat: [14] }),
    songDrumPat('Fill', { kick: [0, 8], snare: [4, 8, 10, 12, 13, 14, 15], tomlo: [11], crash: [0] }),
    songChordPat('Hel takt: ruta 1', { 0: 0 }),
    songChordPat('Hel takt: ruta 2', { 0: 1 }),
    songChordPat('Hel takt: ruta 3', { 0: 2 }),
    songChordPat('Hel takt: ruta 4', { 0: 3 }),
    songChordPat('Två ackord: 1 och 4', { 0: 0, 8: 3 }),
    songChordPat('Synkoperat: ruta 1', { 0: 0, 6: 0, 10: 0 }),
  ];
  const drum = pats.filter((p) => p.kind === 'drums');
  const ch = pats.filter((p) => p.kind === 'chords');
  return {
    patterns: pats,
    tracks: { drums: [drum[0].id, drum[0].id, drum[0].id, drum[3].id], chords: [ch[0].id, ch[1].id, ch[2].id, ch[3].id] },
    kit: 'acoustic',
    mix: songMixDefault(),
    swing: 50,
    metro: false,
  };
}

// Läser det sparade (skadat eller gammalt innehåll ger standardvärden i stället för fel)
function songLoad() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(pupilKey(SONG_KEY)) || 'null'); } catch { /* skadat */ }
  return songClean(d) || songDefaults();
}

// Rensar en Song (ur lagringen eller ett preset); null om den inte går att läsa
function songClean(d) {
  const ok = d && Array.isArray(d.patterns) && d.tracks && Array.isArray(d.tracks.drums) && Array.isArray(d.tracks.chords);
  if (!ok) return null;
  d.patterns = d.patterns.filter((p) => p && typeof p.id === 'string' && (p.kind === 'drums' || p.kind === 'chords') && Array.isArray(p.steps)).map((p) => ({
    id: p.id, kind: p.kind, name: String(p.name || '').slice(0, 40),
    steps: Array.from({ length: SONG_STEPS }, (_, i) => {
      const v = Number(p.steps[i]);
      return Number.isFinite(v) ? v : (p.kind === 'drums' ? 0 : -1);
    }),
    ...(p.kind === 'drums' ? { acc: Array.from({ length: SONG_STEPS }, (_, i) => (Array.isArray(p.acc) && p.acc[i] ? 1 : 0)) } : {}),
  }));
  const ids = new Set(d.patterns.map((p) => p.id));
  for (const k of ['drums', 'chords']) d.tracks[k] = d.tracks[k].slice(0, SONG_MAX_BARS).map((id) => (ids.has(id) ? id : null));
  if (!(d.kit in DRUM_KITS)) d.kit = 'acoustic';
  const m = d.mix || {};
  d.mix = songMixDefault();
  SONG_DRUMS.forEach((_, i) => {
    if (Number.isFinite(Number(m.level?.[i]))) d.mix.level[i] = Math.max(0, Math.min(1, Number(m.level[i])));
    d.mix.mute[i] = !!m.mute?.[i];
    d.mix.solo[i] = !!m.solo?.[i];
  });
  d.metro = !!d.metro;
  d.swing = Number.isFinite(Number(d.swing)) ? Math.max(50, Math.min(75, Number(d.swing))) : 50;
  return d;
}

function songSave() {
  try { localStorage.setItem(pupilKey(SONG_KEY), JSON.stringify(song.data)); } catch { /* ingen lagring */ }
}

const songPat = (id) => song.data.patterns.find((p) => p.id === id);
const songPatsOf = (kind) => song.data.patterns.filter((p) => p.kind === kind);
const songLen = () => Math.max(1, song.data.tracks.drums.length, song.data.tracks.chords.length);

// ---------- Spela ----------
const songStepDur = () => 60 / (Number(ui.arpBpm.value) || 120) / 4; // sextondelar

// Trummans ruta i valt trumset (eller null om setet saknar den)
function songDrumPad(kit, d) {
  const pieces = DRUM_KITS[kit].pieces;
  for (const gm of d.gm) {
    const i = pieces.findIndex((p) => p[0] === gm);
    if (i >= 0) {
      const piece = drumPiece(kit, i);
      return { drum: piece, notes: () => [piece.gm], el: null };
    }
  }
  return null;
}

function songPlayStep(kind, pat, i, time) {
  if (!pat) return;
  const stepDur = songStepDur();
  const n0 = seq.pending.length;
  if (kind === 'drums') {
    const mask = pat.steps[i] | 0;
    if (!mask) return;
    const mix = song.data.mix;
    const anySolo = mix.solo.some(Boolean);
    SONG_DRUMS.forEach((d, bit) => {
      if (!(mask & (1 << bit)) || mix.mute[bit] || (anySolo && !mix.solo[bit])) return;
      const pad = songDrumPad(song.data.kit, d);
      const level = Math.min(1, 0.85 * mix.level[bit] * (pat.acc?.[i] ? 1.45 : 1)); // accent: starkare slag
      if (pad && level > 0) seqPlayPad(pad, time, time + stepDur * 0.9, level, null, 'notes');
    });
  } else {
    const c = pat.steps[i];
    const pad = c >= 0 ? chordPads[c] : null;
    if (!pad) return;
    let len = 1; // ackordet klingar till nästa ackord (eller takten slut)
    while (i + len < SONG_STEPS && pat.steps[i + len] < 0) len++;
    const count = pad.notes().length;
    seqPlayPad(pad, time, time + stepDur * len * 0.97, 0.8 / Math.sqrt(Math.max(1, count)), null, 'chords');
  }
  // Det som seqPlayPad lade i sequencerns lista hör till låten (så att Stopp kan ta bort det som inte börjat)
  song.pending.push(...seq.pending.splice(n0));
}

// Metronom: ett klick på varje fjärdedel, högre och ljusare på ettan i takten. Alltid rakt (påverkas inte av swing).
function songClick(time, strong) {
  if (!audioCtx || !ui.outAudio.checked) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = 'square';
  o.frequency.value = strong ? 1600 : 1000;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(strong ? 0.35 : 0.2, time + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
  o.connect(g).connect(audioMaster || audioCtx.destination);
  o.start(time);
  o.stop(time + 0.06);
  song.pending.push({ time, cancel: () => { try { o.stop(); o.disconnect(); } catch { /* redan stoppad */ } } });
}

function songTick() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  song.pending = song.pending.filter((e) => e.time > now);
  const sd = songStepDur();
  if (song.nextTime < now - 0.05) { // webbläsaren har varit upptagen: hoppa över missade steg (i takt)
    const skip = Math.ceil((now + NOTE_LOOKAHEAD - song.nextTime) / sd);
    song.nextTime += skip * sd;
    song.step += skip;
  }
  while (song.nextTime < now + ARP_LOOKAHEAD) {
    const i = song.step % SONG_STEPS;
    // Swing: varannan sextondel skjuts fram (en rak takt = 50 %)
    const time = song.nextTime + (i % 2 ? ((song.data.swing - 50) / 100) * 2 * sd : 0);
    if (song.data.metro && i % 4 === 0) songClick(song.nextTime, i === 0);
    if (song.preview) {
      songPlayStep(song.preview.kind, songPat(song.preview.id), i, time);
    } else {
      const bar = Math.floor(song.step / SONG_STEPS) % songLen();
      for (const kind of ['drums', 'chords']) {
        const arr = song.data.tracks[kind];
        if (arr.length) songPlayStep(kind, songPat(arr[bar % arr.length]), i, time);
      }
    }
    const bar = song.preview ? -1 : Math.floor(song.step / SONG_STEPS) % songLen();
    const wait = Math.max(0, (time - audioCtx.currentTime) * 1000);
    const tm = setTimeout(() => { song.now = bar; song.nowStep = i; songMark(); }, wait);
    song.pending.push({ time, cancel: () => clearTimeout(tm) });
    song.nextTime += sd;
    song.step++;
  }
}

function songStart(preview = null) {
  if (!audioCtx) return; // (ljudet startas av startrutan)
  if (song.play) songStop(false);
  wakeAudio();
  song.preview = preview;
  song.step = 0;
  song.nextTime = audioCtx.currentTime + NOTE_LOOKAHEAD + 0.05;
  song.play = true;
  song.timer = setInterval(songTick, ARP_TICK_MS);
  songTick();
  songSync();
  log(t(preview ? 'Provlyssnar mönstret' : '▶ Song'));
}

function songStop(render = true) {
  if (!song.play) return;
  song.play = false;
  song.preview = null;
  clearInterval(song.timer);
  song.timer = null;
  const now = audioCtx ? audioCtx.currentTime : 0;
  song.pending.filter((e) => e.time > now).forEach((e) => e.cancel?.());
  song.pending = [];
  song.now = -1;
  song.nowStep = -1;
  if (render) { songSync(); songMark(); }
}

// ---------- Gränssnitt ----------
const songEl = () => $('song-panel');
const songOpen = () => !songEl().hidden;
const songEsc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Mönstren känns igen på färg, nummer och en miniatyr av själva mönstret (inte på namn)
const SONG_COLORS = ['#e5484d', '#f97316', '#f5c518', '#3fb950', '#14b8a6', '#3b82f6', '#a855f7', '#ec4899'];
const songIndex = (p) => songPatsOf(p.kind).indexOf(p);
const songColor = (p) => SONG_COLORS[songIndex(p) % SONG_COLORS.length];
const songName = (p) => (p ? `${t(p.kind === 'drums' ? 'Trummönster' : 'Ackordmönster')} ${songIndex(p) + 1}` : t('Tom takt'));

// Miniatyr: trummönster som en liten rutnätsbild (en rad per trumma), ackordmönster som en rad med ackordens färger
function songThumb(p) {
  if (!p) return '<svg class="song-thumb" viewBox="0 0 32 16" aria-hidden="true"></svg>';
  let body = '';
  if (p.kind === 'drums') {
    SONG_DRUMS.forEach((_, bit) => p.steps.forEach((m, i) => {
      if (m & (1 << bit)) body += `<rect x="${i * 2 + 0.2}" y="${bit * 2 + 0.2}" width="1.6" height="1.6" rx=".3"/>`;
    }));
  } else {
    p.steps.forEach((c, i) => {
      if (c < 0) return;
      let len = 1;
      while (i + len < SONG_STEPS && p.steps[i + len] < 0) len++;
      body += `<rect x="${i * 2 + 0.2}" y="3" width="${len * 2 - 0.4}" height="10" rx="1" fill="${chordPads[c]?.chord.color || '#8a90a6'}"/>`;
    });
  }
  return `<svg class="song-thumb" viewBox="0 0 32 16" aria-hidden="true" fill="currentColor">${body}</svg>`;
}
const songBankBtn = (p, cls, extra = '') => `<button type="button" class="${cls}" ${extra} style="--pc:${songColor(p)}" title="${songEsc(songName(p))}" aria-label="${songEsc(songName(p))}">${songThumb(p)}<b>${songIndex(p) + 1}</b></button>`;

function songSync() {
  const b = $('song-toggle');
  if (b) b.setAttribute('aria-pressed', String(song.play && !song.preview));
  const go = $('song-go');
  if (go) {
    const on = song.play && !song.preview;
    go.innerHTML = `${on ? '■' : '▶'} <span>${t(on ? 'Stoppa' : 'Spela låten')}</span>`;
    go.classList.toggle('on', on);
  }
  const pv = $('song-preview');
  if (pv) {
    const on = song.play && !!song.preview;
    pv.innerHTML = on ? '■' : '▶';
    pv.title = t(on ? 'Stoppa' : 'Provlyssna mönstret');
    pv.setAttribute('aria-label', pv.title);
    pv.classList.toggle('on', on);
  }
}

// Markerar takten och steget som spelar, utan att bygga om rutan
function songMark() {
  const box = songEl();
  if (box.hidden) return;
  box.querySelectorAll('.song-slot').forEach((el) => el.classList.toggle('now', song.play && !song.preview && Number(el.dataset.bar) === song.now % Number(el.dataset.len)));
  box.querySelectorAll('.song-led').forEach((el) => el.classList.toggle('now', song.play && Number(el.dataset.i) === song.nowStep));
  box.querySelectorAll('.song-cell').forEach((el) => el.classList.toggle('now', song.play && Number(el.dataset.i) === song.nowStep));
}

function songChordLabel(c) {
  const pad = chordPads[c];
  return pad ? pad.label() : '';
}

function songRender() {
  const box = songEl();
  const d = song.data;
  for (const k of ['drums', 'chords']) if (!songPat(song.pen[k]) || songPat(song.pen[k]).kind !== k) song.pen[k] = songPatsOf(k)[0]?.id || null;
  song.edit.id = song.pen[song.edit.kind];
  const cur = songPat(song.edit.id);
  const kinds = { drums: 'Trummor', chords: 'Ackord' };

  // Spåren: en plats per takt. Välj ett mönster i banken och tryck på takterna där det ska ligga.
  const track = (kind) => {
    const arr = d.tracks[kind];
    const pen = songPat(song.pen[kind]);
    return `<div class="song-track" data-kind="${kind}">
      <span class="song-track-name" title="${t(kinds[kind])}">${SONG_ICO[kind]}<span class="sr">${t(kinds[kind])}</span></span>
      ${pen ? songBankBtn(pen, 'song-pen', `data-pen="${kind}"`) : ''}
      <div class="song-slots">${arr.map((id, bar) => {
    const p = songPat(id);
    return `<button type="button" class="song-slot${p ? '' : ' empty'}" data-bar="${bar}" data-len="${arr.length}" style="--pc:${p ? songColor(p) : 'transparent'}" aria-label="${t(kinds[kind])} ${t('takt')} ${bar + 1}: ${songEsc(songName(p))}"><span>${bar + 1}</span>${songThumb(p)}</button>`;
  }).join('')}
        <button type="button" class="song-add" data-kind="${kind}" ${arr.length >= SONG_MAX_BARS ? 'disabled' : ''} title="${t('Lägg till en takt')}">+</button>
        <button type="button" class="song-del" data-kind="${kind}" ${arr.length ? '' : 'disabled'} title="${t('Ta bort sista takten')}">−</button>
      </div></div>`;
  };

  // Mönsterredigeraren
  let grid = '';
  if (cur && cur.kind === 'drums') {
    const mix = d.mix;
    const grp = (i) => `g${Math.floor(i / 4)}`; // som på en klassisk trummaskin: fyra färger, ett per taktslag
    const accRow = `<div class="song-row song-acc"><span class="song-rl" title="${t('Accent')}">${SONG_ICO.accent}</span><span class="song-mix"></span>${cur.acc.map((a, i) =>
      `<button type="button" class="song-cell acc${a ? ' on' : ''}" data-i="${i}" data-acc="1" aria-pressed="${!!a}" aria-label="${t('Accent')} ${i + 1}"></button>`).join('')}</div>`;
    grid = accRow + SONG_DRUMS.map((dr, bit) => {
      const pad = songDrumPad(d.kit, dr);
      const has = !!pad;
      const ico = pad ? drumIcon(pad.drum) : '';
      return `<div class="song-row${has ? '' : ' off'}"><button type="button" class="song-rl song-aud" data-bit="${bit}" title="${t(dr.name)} – ${t('Lyssna')}" aria-label="${t(dr.name)}" ${has ? '' : 'disabled'}>${ico || t(dr.name)}</button>
        <span class="song-mix"><button type="button" class="song-ms${mix.mute[bit] ? ' on' : ''}" data-mute="${bit}" aria-pressed="${mix.mute[bit]}" title="${t('Tysta')}" aria-label="${t('Tysta')} ${t(dr.name)}">${SONG_ICO.mute}</button><button type="button" class="song-ms solo${mix.solo[bit] ? ' on' : ''}" data-solo="${bit}" aria-pressed="${mix.solo[bit]}" title="${t('Solo')}" aria-label="${t('Solo')} ${t(dr.name)}">${SONG_ICO.solo}</button>
        <input type="range" class="song-lvl" data-bit="${bit}" min="0" max="1" step="0.05" value="${mix.level[bit]}" aria-label="${t('Nivå')} ${t(dr.name)}"></span>${cur.steps.map((m, i) =>
        `<button type="button" class="song-cell ${grp(i)}${m & (1 << bit) ? ' on' : ''}${i % 4 === 0 ? ' beat' : ''}" data-i="${i}" data-bit="${bit}" aria-pressed="${!!(m & (1 << bit))}" aria-label="${t(dr.name)} ${t('Steg nr')} ${i + 1}" ${has ? '' : 'disabled'}></button>`).join('')}</div>`;
    }).join('');
  } else if (cur) {
    const brush = song.edit.brush;
    const chordBtns = chordPads.map((p, i) => `<button type="button" class="song-brush${brush === i ? ' on' : ''}" data-brush="${i}" style="--cr:${p.chord.color || 'var(--border)'}">${songEsc(p.label())}</button>`).join('');
    grid = `<div class="song-brushes" role="radiogroup" aria-label="${t('Välj ackord att rita med')}">${chordBtns}<button type="button" class="song-brush${brush === -1 ? ' on' : ''}" data-brush="-1">${t('Sudda')}</button></div>
      <div class="song-row"><span class="song-rl">${t('Ackord')}</span>${cur.steps.map((c, i) =>
    `<button type="button" class="song-cell chord${c >= 0 ? ' on' : ''}${i % 4 === 0 ? ' beat' : ''}" data-i="${i}" aria-label="${t('Steg nr')} ${i + 1}" style="${c >= 0 && chordPads[c]?.chord.color ? `--cr:${chordPads[c].chord.color}` : ''}">${c >= 0 ? songEsc(songChordLabel(c)) : ''}</button>`).join('')}</div>
      <p class="hint">${t('Välj ett ackord och klicka på stegen där det ska spela. Det klingar tills nästa ackord. Klicka på ett ifyllt steg med samma ackord för att ta bort det.')}</p>`;
  }
  const drumsEd = cur?.kind === 'drums';
  const beats = `<div class="song-row song-beats${drumsEd ? ' with-mix' : ''}"><span class="song-rl"></span>${drumsEd ? '<span class="song-mix"></span>' : ''}${Array.from({ length: SONG_STEPS }, (_, i) => `<span class="song-led" data-i="${i}">${i % 4 === 0 ? i / 4 + 1 : ''}</span>`).join('')}</div>`;

  box.innerHTML = `<div class="song-card">
    <div class="song-head">
      <h2>${t('Song')}</h2>
      <button type="button" id="song-go" class="song-btn"></button>
      <label class="song-lab" title="${t('Tempo')}">${SONG_ICO.tempo} <input type="number" id="song-bpm" aria-label="${t('Tempo')}" min="40" max="240" step="1" value="${Number(ui.arpBpm.value) || 120}"></label>
      <label class="song-lab" title="${t('Metronom')}">${SONG_ICO.metro} <input type="checkbox" id="song-metro" aria-label="${t('Metronom')}"${d.metro ? ' checked' : ''}> <span>${t('Metronom')}</span></label>
      <label class="song-lab" title="${t('Swing')}">${SONG_ICO.swing} <input type="range" id="song-swing" min="50" max="75" step="1" value="${d.swing}" aria-label="${t('Swing')}"></label>
      <label class="song-lab" title="${t('Trumset')}">${SONG_ICO.kit} <select id="song-kit" aria-label="${t('Trumset')}">${Object.entries(DRUM_KITS).filter(([, k]) => !k.fx).map(([id, k]) => `<option value="${id}"${id === d.kit ? ' selected' : ''}>${songEsc(t(k.name))}</option>`).join('')}</select></label>
      <button type="button" id="song-close" class="song-x" aria-label="${t('Stäng')}">✕</button>
    </div>
    <h3>${t('Spår')}</h3>
    <p class="hint">${t('Välj ett mönster längst ner och tryck på takterna där det ska ligga. Tryck igen för att ta bort. Spåren spelar samtidigt och går runt.')}</p>
    ${track('drums')}${track('chords')}
    <h3>${t('Mönster')}</h3>
    <div class="song-edit-head">
      <div class="seg" role="radiogroup" aria-label="${t('Typ av mönster')}">${Object.entries(kinds).map(([k, n]) => `<button type="button" role="radio" aria-checked="${song.edit.kind === k}" class="${song.edit.kind === k ? 'on' : ''}" data-kind="${k}" title="${t(n)}" aria-label="${t(n)}">${SONG_ICO[k]}</button>`).join('')}</div>
      <div class="song-edit-btns">
        <button type="button" id="song-new" title="${t('Nytt')}" aria-label="${t('Nytt')}">${SONG_ICO.add}</button>
        <button type="button" id="song-copy" title="${t('Kopiera')}" aria-label="${t('Kopiera')}" ${cur ? '' : 'disabled'}>${SONG_ICO.copy}</button>
        <button type="button" id="song-clear" title="${t('Töm')}" aria-label="${t('Töm')}" ${cur ? '' : 'disabled'}>${SONG_ICO.clear}</button>
        <button type="button" id="song-remove" title="${t('Ta bort')}" aria-label="${t('Ta bort')}" ${cur ? '' : 'disabled'}>${SONG_ICO.trash}</button>
        <button type="button" id="song-preview" class="song-btn" ${cur ? '' : 'disabled'}></button>
      </div>
    </div>
    <div class="song-bank" role="radiogroup" aria-label="${t('Mönster')}">${songPatsOf(song.edit.kind).map((p) => songBankBtn(p, `song-bank-item${p.id === song.edit.id ? ' on' : ''}`, `role="radio" aria-checked="${p.id === song.edit.id}" data-pat="${p.id}"`)).join('')}</div>
    <div class="song-grid${cur?.kind === 'drums' ? ' drums' : ''}">${cur ? beats + grid : `<p class="hint">${t('Inga mönster än. Tryck på Nytt.')}</p>`}</div>
    <p class="hint">${t('Mönstren och spåren sparas automatiskt på den här enheten.')}</p>
  </div>`;
  songSync();
  songMark();
}

function songChanged() { songSave(); songRender(); }

function songHandlers() {
  const box = songEl();
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = song.data;
    const cur = songPat(song.edit.id);
    if (b.id === 'song-close') { songClose(); return; }
    if (b.id === 'song-go') { if (song.play && !song.preview) songStop(); else songStart(); return; }
    if (b.id === 'song-preview') { if (song.play && song.preview) songStop(); else if (cur) songStart({ kind: cur.kind, id: cur.id }); return; }
    if (b.classList.contains('song-add')) { const a = d.tracks[b.dataset.kind]; if (a.length < SONG_MAX_BARS) { a.push(a.length ? a[a.length - 1] : null); songChanged(); } return; }
    if (b.classList.contains('song-del')) { d.tracks[b.dataset.kind].pop(); songChanged(); return; }
    if (b.dataset.pat) { song.pen[song.edit.kind] = b.dataset.pat; songRender(); return; }
    if (b.dataset.pen) { song.edit.kind = b.dataset.pen; songRender(); return; }
    if (b.classList.contains('song-slot')) {
      const kind = b.closest('.song-track').dataset.kind;
      const bar = Number(b.dataset.bar);
      const pen = song.pen[kind];
      d.tracks[kind][bar] = d.tracks[kind][bar] === pen ? null : pen; // samma mönster en gång till tar bort det
      songChanged();
      return;
    }
    if (b.closest('.song-edit-head .seg')) { song.edit.kind = b.dataset.kind; songRender(); return; }
    if (b.id === 'song-new') {
      const p = songBlank(song.edit.kind);
      d.patterns.push(p);
      song.pen[song.edit.kind] = p.id;
      songChanged();
      return;
    }
    if (b.id === 'song-copy' && cur) {
      const p = { ...cur, id: songId(), name: '', steps: [...cur.steps], ...(cur.acc ? { acc: [...cur.acc] } : {}) };
      d.patterns.push(p);
      song.pen[cur.kind] = p.id;
      songChanged();
      return;
    }
    if (b.id === 'song-clear' && cur) { cur.steps = cur.steps.map(() => (cur.kind === 'drums' ? 0 : -1)); if (cur.acc) cur.acc = cur.acc.map(() => 0); songChanged(); return; }
    if (b.id === 'song-remove' && cur) {
      askConfirm(`${t('Ta bort mönstret')} "${songName(cur)}"? ${t('Det tas också bort från spåren.')}`, t('Ta bort')).then((ok) => {
        if (!ok) return;
        d.patterns = d.patterns.filter((p) => p.id !== cur.id);
        for (const k of ['drums', 'chords']) d.tracks[k] = d.tracks[k].map((id) => (id === cur.id ? null : id));
        song.pen[cur.kind] = null;
        songChanged();
      });
      return;
    }
    if (b.dataset.brush !== undefined) { song.edit.brush = Number(b.dataset.brush); songRender(); return; }
    if (b.classList.contains('song-aud')) {
      const pad = audioCtx && songDrumPad(d.kit, SONG_DRUMS[Number(b.dataset.bit)]);
      if (pad && ui.outAudio.checked) { wakeAudio(); drumHit(pad.drum, 0, Math.min(1, 0.85 * d.mix.level[Number(b.dataset.bit)])); }
      return;
    }
    if (b.dataset.mute !== undefined) { d.mix.mute[Number(b.dataset.mute)] = !d.mix.mute[Number(b.dataset.mute)]; songChanged(); return; }
    if (b.dataset.solo !== undefined) { d.mix.solo[Number(b.dataset.solo)] = !d.mix.solo[Number(b.dataset.solo)]; songChanged(); return; }
    if (b.dataset.acc && cur?.acc) {
      const i = Number(b.dataset.i);
      cur.acc[i] = cur.acc[i] ? 0 : 1;
      songSave();
      b.classList.toggle('on', !!cur.acc[i]);
      b.setAttribute('aria-pressed', String(!!cur.acc[i]));
      return;
    }
    if (b.classList.contains('song-cell') && cur) {
      const i = Number(b.dataset.i);
      if (cur.kind === 'drums') {
        const bit = Number(b.dataset.bit);
        cur.steps[i] ^= 1 << bit;
        if (cur.steps[i] & (1 << bit) && song.play === false) { // ett litet förhör: slå an trumman
          const pad = audioCtx && songDrumPad(d.kit, SONG_DRUMS[bit]);
          if (pad && ui.outAudio.checked) { wakeAudio(); drumHit(pad.drum, 0, Math.min(1, 0.85 * d.mix.level[bit])); }
        }
        songSave();
        b.classList.toggle('on', !!(cur.steps[i] & (1 << bit)));
        b.setAttribute('aria-pressed', String(!!(cur.steps[i] & (1 << bit))));
      } else {
        const br = song.edit.brush;
        cur.steps[i] = cur.steps[i] === br ? -1 : br;
        songChanged();
      }
    }
  });
  box.addEventListener('change', (e) => {
    const el = e.target;
    const d = song.data;
    const cur = songPat(song.edit.id);
    if (el.classList.contains('song-lvl')) { d.mix.level[Number(el.dataset.bit)] = Number(el.value); songSave(); return; }
    if (el.id === 'song-metro') { d.metro = el.checked; songSave(); return; }
    if (el.id === 'song-swing') { d.swing = Math.max(50, Math.min(75, Number(el.value) || 50)); songSave(); return; }
    if (el.id === 'song-kit') { d.kit = el.value in DRUM_KITS ? el.value : 'acoustic'; songChanged(); return; }
    if (el.id === 'song-bpm') {
      ui.arpBpm.value = Math.max(40, Math.min(240, Math.round(Number(el.value)) || 120));
      ui.arpBpm.dispatchEvent(new Event('input', { bubbles: true }));
      ui.arpBpm.dispatchEvent(new Event('change', { bubbles: true }));
      el.value = ui.arpBpm.value;
      return;
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && songOpen()) songClose(); });
}

function songShow() {
  if (typeof closeQuick === 'function') closeQuick();
  allPads().forEach(release);
  songRender();
  songEl().hidden = false;
  document.body.classList.add('song-open');
  $('song-toggle').setAttribute('aria-expanded', 'true');
  songEl().querySelector('#song-go')?.focus();
}

function songClose() {
  if (song.play && song.preview) songStop();
  songEl().hidden = true;
  document.body.classList.remove('song-open');
  $('song-toggle').setAttribute('aria-expanded', 'false');
  $('song-toggle').focus();
}

// Hjälp för tester och för den enkla versionen: stäng och stoppa
function songOff() {
  songStop();
  if (songEl() && !songEl().hidden) songClose();
}

function setupSong() {
  song.data = songLoad();
  songHandlers();
  $('song-toggle').addEventListener('click', () => (songOpen() ? songClose() : songShow()));
  songSync();
}
