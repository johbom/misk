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
};

// ---------- Data ----------
const songId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const songBlank = (kind) => ({ id: songId(), kind, name: '', steps: Array(SONG_STEPS).fill(kind === 'drums' ? 0 : -1) });

// Bitmask för en lista med steg: [steg → lista med trum-index]
const songDrumPat = (name, rows) => {
  const p = songBlank('drums');
  p.name = name;
  SONG_DRUMS.forEach((d, bit) => { (rows[d.id] || []).forEach((s) => { p.steps[s] |= 1 << bit; }); });
  return p;
};
const songChordPat = (name, at) => {
  const p = songBlank('chords');
  p.name = name;
  Object.entries(at).forEach(([s, c]) => { p.steps[Number(s)] = c; });
  return p;
};

function songDefaults() {
  const pats = [
    songDrumPat('Fyrtakt', { kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14] }),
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
  };
}

// Läser det sparade (skadat eller gammalt innehåll ger standardvärden i stället för fel)
function songLoad() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(SONG_KEY) || 'null'); } catch { /* skadat */ }
  const ok = d && Array.isArray(d.patterns) && d.tracks && Array.isArray(d.tracks.drums) && Array.isArray(d.tracks.chords);
  if (!ok) return songDefaults();
  d.patterns = d.patterns.filter((p) => p && typeof p.id === 'string' && (p.kind === 'drums' || p.kind === 'chords') && Array.isArray(p.steps)).map((p) => ({
    id: p.id, kind: p.kind, name: String(p.name || '').slice(0, 40),
    steps: Array.from({ length: SONG_STEPS }, (_, i) => {
      const v = Number(p.steps[i]);
      return Number.isFinite(v) ? v : (p.kind === 'drums' ? 0 : -1);
    }),
  }));
  const ids = new Set(d.patterns.map((p) => p.id));
  for (const k of ['drums', 'chords']) d.tracks[k] = d.tracks[k].slice(0, SONG_MAX_BARS).map((id) => (ids.has(id) ? id : null));
  if (!(d.kit in DRUM_KITS)) d.kit = 'acoustic';
  return d;
}

function songSave() {
  try { localStorage.setItem(SONG_KEY, JSON.stringify(song.data)); } catch { /* ingen lagring */ }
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
    SONG_DRUMS.forEach((d, bit) => {
      if (!(mask & (1 << bit))) return;
      const pad = songDrumPad(song.data.kit, d);
      if (pad) seqPlayPad(pad, time, time + stepDur * 0.9, 0.7, null, 'notes');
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
    const time = song.nextTime;
    const i = song.step % SONG_STEPS;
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
const songName = (p) => (p ? (p.name || t('(namnlöst)')) : t('Tom takt'));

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
    pv.innerHTML = `${on ? '■' : '▶'} <span>${t(on ? 'Stoppa' : 'Provlyssna mönstret')}</span>`;
    pv.classList.toggle('on', on);
  }
}

// Markerar takten och steget som spelar, utan att bygga om rutan
function songMark() {
  const box = songEl();
  if (box.hidden) return;
  box.querySelectorAll('.song-slot').forEach((el) => el.classList.toggle('now', song.play && !song.preview && Number(el.dataset.bar) === song.now % Number(el.dataset.len)));
  box.querySelectorAll('.song-cell').forEach((el) => el.classList.toggle('now', song.play && Number(el.dataset.i) === song.nowStep));
}

function songChordLabel(c) {
  const pad = chordPads[c];
  return pad ? pad.label() : '';
}

function songRender() {
  const box = songEl();
  const d = song.data;
  if (!songPat(song.edit.id) || songPat(song.edit.id).kind !== song.edit.kind) song.edit.id = songPatsOf(song.edit.kind)[0]?.id || null;
  const cur = songPat(song.edit.id);
  const kinds = { drums: 'Trummor', chords: 'Ackord' };

  // Spåren: en plats per takt med en lista över mönster
  const track = (kind) => {
    const arr = d.tracks[kind];
    const opts = (sel) => `<option value="">${t('Tom takt')}</option>${songPatsOf(kind).map((p) => `<option value="${p.id}"${p.id === sel ? ' selected' : ''}>${songEsc(songName(p))}</option>`).join('')}`;
    return `<div class="song-track" data-kind="${kind}">
      <b class="song-track-name">${t(kinds[kind])}</b>
      <div class="song-slots">${arr.map((id, bar) => `<label class="song-slot" data-bar="${bar}" data-len="${arr.length}"><span>${bar + 1}</span>
        <select data-bar="${bar}" aria-label="${t(kinds[kind])} ${t('takt')} ${bar + 1}">${opts(id)}</select></label>`).join('')}
        <button type="button" class="song-add" data-kind="${kind}" ${arr.length >= SONG_MAX_BARS ? 'disabled' : ''} title="${t('Lägg till en takt')}">+</button>
        <button type="button" class="song-del" data-kind="${kind}" ${arr.length ? '' : 'disabled'} title="${t('Ta bort sista takten')}">−</button>
      </div></div>`;
  };

  // Mönsterredigeraren
  let grid = '';
  if (cur && cur.kind === 'drums') {
    grid = SONG_DRUMS.map((dr, bit) => {
      const has = !!songDrumPad(d.kit, dr);
      return `<div class="song-row${has ? '' : ' off'}"><span class="song-rl">${t(dr.name)}</span>${cur.steps.map((m, i) =>
        `<button type="button" class="song-cell${m & (1 << bit) ? ' on' : ''}${i % 4 === 0 ? ' beat' : ''}" data-i="${i}" data-bit="${bit}" aria-pressed="${!!(m & (1 << bit))}" ${has ? '' : 'disabled'}></button>`).join('')}</div>`;
    }).join('');
  } else if (cur) {
    const brush = song.edit.brush;
    const chordBtns = chordPads.map((p, i) => `<button type="button" class="song-brush${brush === i ? ' on' : ''}" data-brush="${i}" style="--cr:${p.chord.color || 'var(--border)'}">${songEsc(p.label())}</button>`).join('');
    grid = `<div class="song-brushes" role="radiogroup" aria-label="${t('Välj ackord att rita med')}">${chordBtns}<button type="button" class="song-brush${brush === -1 ? ' on' : ''}" data-brush="-1">${t('Sudda')}</button></div>
      <div class="song-row"><span class="song-rl">${t('Ackord')}</span>${cur.steps.map((c, i) =>
    `<button type="button" class="song-cell chord${c >= 0 ? ' on' : ''}${i % 4 === 0 ? ' beat' : ''}" data-i="${i}" style="${c >= 0 && chordPads[c]?.chord.color ? `--cr:${chordPads[c].chord.color}` : ''}">${c >= 0 ? songEsc(songChordLabel(c)) : ''}</button>`).join('')}</div>
      <p class="hint">${t('Välj ett ackord och klicka på stegen där det ska spela. Det klingar tills nästa ackord. Klicka på ett ifyllt steg med samma ackord för att ta bort det.')}</p>`;
  }
  const beats = `<div class="song-row song-beats"><span class="song-rl"></span>${Array.from({ length: SONG_STEPS }, (_, i) => `<span class="${i % 4 === 0 ? 'beat' : ''}">${i % 4 === 0 ? i / 4 + 1 : ''}</span>`).join('')}</div>`;

  box.innerHTML = `<div class="song-card">
    <div class="song-head">
      <h2>${t('Song')}</h2>
      <button type="button" id="song-go" class="song-btn"></button>
      <label class="song-lab">${t('Tempo')} <input type="number" id="song-bpm" min="40" max="240" step="1" value="${Number(ui.arpBpm.value) || 120}"></label>
      <label class="song-lab">${t('Trumset')} <select id="song-kit">${Object.entries(DRUM_KITS).filter(([, k]) => !k.fx).map(([id, k]) => `<option value="${id}"${id === d.kit ? ' selected' : ''}>${songEsc(t(k.name))}</option>`).join('')}</select></label>
      <button type="button" id="song-close" class="song-x" aria-label="${t('Stäng')}">✕</button>
    </div>
    <h3>${t('Spår')}</h3>
    <p class="hint">${t('Lägg mönster efter varandra, en takt per ruta. Spåren spelar samtidigt och går runt.')}</p>
    ${track('drums')}${track('chords')}
    <h3>${t('Mönster')}</h3>
    <div class="song-edit-head">
      <div class="seg" role="radiogroup" aria-label="${t('Typ av mönster')}">${Object.entries(kinds).map(([k, n]) => `<button type="button" role="radio" aria-checked="${song.edit.kind === k}" class="${song.edit.kind === k ? 'on' : ''}" data-kind="${k}">${t(n)}</button>`).join('')}</div>
      <select id="song-pat" aria-label="${t('Mönster')}">${songPatsOf(song.edit.kind).map((p) => `<option value="${p.id}"${p.id === song.edit.id ? ' selected' : ''}>${songEsc(songName(p))}</option>`).join('')}</select>
      <input type="text" id="song-name" maxlength="40" placeholder="${t('Namn')}" value="${cur ? songEsc(cur.name) : ''}" aria-label="${t('Namn på mönstret')}" ${cur ? '' : 'disabled'}>
    </div>
    <div class="song-edit-btns">
      <button type="button" id="song-new">${t('Nytt')}</button>
      <button type="button" id="song-copy" ${cur ? '' : 'disabled'}>${t('Kopiera')}</button>
      <button type="button" id="song-clear" ${cur ? '' : 'disabled'}>${t('Töm')}</button>
      <button type="button" id="song-remove" ${cur ? '' : 'disabled'}>${t('Ta bort')}</button>
      <button type="button" id="song-preview" class="song-btn" ${cur ? '' : 'disabled'}></button>
    </div>
    <div class="song-grid">${cur ? beats + grid : `<p class="hint">${t('Inga mönster än. Tryck på Nytt.')}</p>`}</div>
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
    if (b.closest('.song-edit-head .seg')) { song.edit.kind = b.dataset.kind; song.edit.id = null; songRender(); return; }
    if (b.id === 'song-new') {
      const p = songBlank(song.edit.kind);
      p.name = `${t(song.edit.kind === 'drums' ? 'Trummönster' : 'Ackordmönster')} ${songPatsOf(song.edit.kind).length + 1}`;
      d.patterns.push(p);
      song.edit.id = p.id;
      songChanged();
      return;
    }
    if (b.id === 'song-copy' && cur) {
      const p = { ...cur, id: songId(), name: `${cur.name} ${t('(kopia)')}`.slice(0, 40), steps: [...cur.steps] };
      d.patterns.push(p);
      song.edit.id = p.id;
      songChanged();
      return;
    }
    if (b.id === 'song-clear' && cur) { cur.steps = cur.steps.map(() => (cur.kind === 'drums' ? 0 : -1)); songChanged(); return; }
    if (b.id === 'song-remove' && cur) {
      askConfirm(`${t('Ta bort mönstret')} "${songName(cur)}"? ${t('Det tas också bort från spåren.')}`, t('Ta bort')).then((ok) => {
        if (!ok) return;
        d.patterns = d.patterns.filter((p) => p.id !== cur.id);
        for (const k of ['drums', 'chords']) d.tracks[k] = d.tracks[k].map((id) => (id === cur.id ? null : id));
        song.edit.id = null;
        songChanged();
      });
      return;
    }
    if (b.dataset.brush !== undefined) { song.edit.brush = Number(b.dataset.brush); songRender(); return; }
    if (b.classList.contains('song-cell') && cur) {
      const i = Number(b.dataset.i);
      if (cur.kind === 'drums') {
        const bit = Number(b.dataset.bit);
        cur.steps[i] ^= 1 << bit;
        if (cur.steps[i] & (1 << bit) && song.play === false) { // ett litet förhör: slå an trumman
          const pad = audioCtx && songDrumPad(d.kit, SONG_DRUMS[bit]);
          if (pad && ui.outAudio.checked) { wakeAudio(); drumHit(pad.drum, 0, 0.8); }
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
    if (el.id === 'song-pat') { song.edit.id = el.value; songRender(); return; }
    if (el.id === 'song-name' && cur) { cur.name = el.value.trim().slice(0, 40); songChanged(); return; }
    if (el.id === 'song-kit') { d.kit = el.value in DRUM_KITS ? el.value : 'acoustic'; songChanged(); return; }
    if (el.id === 'song-bpm') {
      ui.arpBpm.value = Math.max(40, Math.min(240, Math.round(Number(el.value)) || 120));
      ui.arpBpm.dispatchEvent(new Event('input', { bubbles: true }));
      ui.arpBpm.dispatchEvent(new Event('change', { bubbles: true }));
      el.value = ui.arpBpm.value;
      return;
    }
    if (el.matches('.song-slot select')) {
      const kind = el.closest('.song-track').dataset.kind;
      d.tracks[kind][Number(el.dataset.bar)] = el.value || null;
      songSave();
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
