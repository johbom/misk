// Ljudmotorns reglage, snabbvalet (fem ljud per motor, tio oscillatorljud) och presetbiblioteket.

// ---------- Ljudmotor: presets och reglage ----------
const CUSTOM = '__custom';
let synthParams;
let synthPreset;
const synthInputs = {}; // key -> { row, input, output, def }
// Ljud från presetbiblioteket laddas in i "Eget": namn + om man har skruvat efteråt
let synthLib = { name: '', edited: false };

// Toner och Ackord har var sitt ljud. synthParams/synthPreset/synthLib gäller sidan i soundSlot (den som
// visas, eller den man valt under Inställningar → Ljud); den andra sidans ljud ligger i soundSlots.
const SYNTH_KEYS = { notes: 'hoverPadsSynth', chords: 'hoverPadsSynthChords' };
let soundSlot = 'notes';
const soundSlots = { notes: null, chords: null };

// Ett sparat ljud { preset, params, lib } i den form appen använder
function normSound(saved) {
  if (!saved || !saved.params) return null;
  let preset = saved.preset in SYNTH_PRESETS || saved.preset === CUSTOM ? saved.preset : CUSTOM;
  let lib = saved.lib && preset === CUSTOM ? { ...saved.lib } : { name: '', edited: false };
  // Ett äldre snabbval som inte längre står i listan blir "Eget: namnet"
  if (preset !== CUSTOM && !QUICK_NAMES.includes(preset)) {
    lib = { name: preset, edited: false };
    preset = CUSTOM;
  }
  return { preset, params: { ...SYNTH_DEFAULTS, ...saved.params }, lib };
}

function readSynth(slot) {
  try { return normSound(JSON.parse(localStorage.getItem(SYNTH_KEYS[slot]))); } catch { return null; }
}

(function loadSynth() {
  const notes = readSynth('notes') || { preset: DEFAULT_PRESET, params: presetParams(DEFAULT_PRESET), lib: { name: '', edited: false } };
  // Ackord: eget sparat ljud, annars samma som Toner (som innan sidorna fick var sitt ljud)
  const chords = readSynth('chords') || { preset: notes.preset, params: { ...notes.params }, lib: { ...notes.lib } };
  synthPreset = notes.preset;
  synthParams = notes.params;
  synthLib = notes.lib;
  soundSlots.chords = chords;
})();

const saveSynth = () =>
  localStorage.setItem(SYNTH_KEYS[soundSlot], JSON.stringify({ preset: synthPreset, params: synthParams, lib: synthLib }));

// Ljudet för en sida (den valda sidans ljud ligger i synthParams m.fl.)
function soundState(slot) {
  if (slot === soundSlot) return { preset: synthPreset, params: synthParams, lib: synthLib };
  return soundSlots[slot];
}

// Byt vilken sidas ljud som visas i listan Ljud och i reglagen (anropas av showTab och av valet under Ljud)
function useSoundSlot(slot) {
  if (slot === soundSlot || !(slot in SYNTH_KEYS)) return;
  soundSlots[soundSlot] = { preset: synthPreset, params: synthParams, lib: synthLib };
  ({ preset: synthPreset, params: synthParams, lib: synthLib } = soundSlots[slot]);
  soundSlots[slot] = null;
  soundSlot = slot;
  if (engines[slot]) engine = engines[slot];
  updateCustomLabel();
  syncSoundSelect();
  syncSynthPanel();
  syncSoundSlotUi();
}

// Sätt ljudet för en sida (t.ex. från ett preset), oavsett vilken sida som är vald
function setSlotSound(slot, saved) {
  const snd = normSound(saved);
  if (!snd) return;
  if (slot === soundSlot) {
    synthLib = snd.lib;
    applySynth(snd.params, snd.preset);
    return;
  }
  soundSlots[slot] = snd;
  engines[slot]?.setParams(snd.params);
  localStorage.setItem(SYNTH_KEYS[slot], JSON.stringify(snd));
}

function syncSoundSlotUi() {
  document.querySelectorAll('#sound-slot [data-slot]').forEach((b) => {
    b.classList.toggle('on', b.dataset.slot === soundSlot);
    b.setAttribute('aria-checked', b.dataset.slot === soundSlot);
  });
}

// Logaritmiska reglage går 0..1000 och räknas om till t.ex. 40 Hz..18 kHz.
const toSlider = (d, v) => (d.log ? Math.round(1000 * Math.log(v / d.min) / Math.log(d.max / d.min)) : v);
const fromSlider = (d, s) => {
  if (!d.log) return Number(s);
  const v = d.min * Math.pow(d.max / d.min, Number(s) / 1000);
  return v < 1 ? Number(v.toFixed(3)) : v < 100 ? Number(v.toFixed(2)) : Math.round(v);
};

// Ljudgrupperna under Ljud: [id, symbol]
const SYNTH_GROUP_META = {
  Motor: ['engine', 'engine'], 'Oscillator 1': ['osc1', 'wave'], 'Oscillator 2': ['osc2', 'wave'], Filter: ['filter', 'filter'],
  Volymkurva: ['env', 'env'], LFO: ['lfo', 'wobble'], Effekter: ['fx', 'sparkle'], FM: ['fm', 'wave'], Wavetable: ['wt', 'wave'],
  Röst: ['voice', 'voice'], Blås: ['wind', 'wind'], Granulär: ['grain', 'grain'], Vocoder: ['vocoder', 'chart'],
};

function buildSynthPanel() {
  const root = $('synth-groups');
  let box;
  for (const d of SYNTH_PARAMS) {
    if (d.group) {
      box = document.createElement('fieldset');
      const g = SYNTH_GROUP_META[d.group];
      box.innerHTML = `<legend${g ? ` data-icon="${g[1]}"` : ''}>${d.group}</legend>`;
      if (g) box.id = `synth-g-${g[0]}`; // (id och symbol: hjälptexten hittas även i engelska läget)
      if (d.op) box.dataset.op = d.op;
      if (d.group === 'Effekter') box.id = 'synth-fx'; // flyttas till snabbrutan av Effekter-knappen (js/quick.js)
      root.append(box);
    }
    const row = document.createElement('label');
    row.className = 'knob';
    row.dataset.key = d.key;
    row.append(d.label);
    let input;
    const output = document.createElement('output');
    if (d.options) {
      input = document.createElement('select');
      d.options.forEach(([v, text]) => input.append(new Option(text, v)));
    } else {
      input = document.createElement('input');
      input.type = 'range';
      input.min = d.log ? 0 : d.min;
      input.max = d.log ? 1000 : d.max;
      input.step = d.log ? 1 : d.step;
    }
    row.append(input);
    if (!d.options) row.append(output);
    box.append(row);
    synthInputs[d.key] = { row, input, output, def: d };

    input.addEventListener('input', () => {
      const v = d.options ? input.value : fromSlider(d, input.value);
      synthParams[d.key] = v;
      if (!d.options) output.textContent = d.fmt(v);
      engine && engine.set(d.key, v);
      if (synthPreset === CUSTOM && synthLib.name) synthLib.edited = true;
      else if (synthPreset !== CUSTOM) synthLib = { name: synthPreset, edited: true }; // "Piano (ändrat)"
      synthPreset = CUSTOM;
      updateCustomLabel();
      ui.preset.value = CUSTOM;
      refreshSynthDisabled();
      saveSynth();
    });
  }
}

function syncSynthPanel() {
  for (const { input, output, def } of Object.values(synthInputs)) {
    const v = synthParams[def.key];
    input.value = def.options ? v : toSlider(def, v);
    if (!def.options) output.textContent = def.fmt(v);
    if (input.segBox) syncSegment(input);
  }
  refreshSynthDisabled();
}

// Döljer reglage för en annan motor och gråar ut sådana som inte gör något just nu
function refreshSynthDisabled() {
  for (const [key, { row }] of Object.entries(synthInputs)) {
    const hide = !!SYNTH_HIDDEN_WHEN[key]?.(synthParams);
    row.classList.toggle('hide', hide);
    row.classList.toggle('off', !hide && !!SYNTH_DISABLED_WHEN[key]?.(synthParams));
  }
  document.querySelectorAll('#synth-groups > fieldset').forEach((fs) => {
    fs.hidden = !fs.querySelector('.knob:not(.hide)');
  });
  syncPosOptions(); // Läge på rutan: motorns egna val följer motorn
  // FM: rubriken visar vad varje operator gör i den valda algoritmen
  const algo = FM_ALGOS[synthParams.fmAlgo] || FM_ALGOS[1];
  document.querySelectorAll('#synth-groups > fieldset[data-op]').forEach((fs) => {
    const k = Number(fs.dataset.op) - 1;
    const targets = algo.mods.map((m, i) => (m.includes(k) ? i + 1 : 0)).filter(Boolean);
    const role = algo.car.includes(k) ? 'hörs' : `→ modulerar ${targets.join(' och ')}`;
    fs.querySelector('legend').textContent = `Operator ${k + 1} · ${role}${k === 3 && synthParams.fmFb > 0 ? ' (feedback)' : ''}`;
    fs.classList.toggle('fm-carrier', algo.car.includes(k));
  });
}

function applySynth(params, preset) {
  allPads().forEach(release);
  if (preset !== CUSTOM && !QUICK_NAMES.includes(preset)) { // (t.ex. från ett äldre sparat preset)
    synthLib = { name: preset, edited: false };
    preset = CUSTOM;
  }
  synthParams = { ...params };
  synthPreset = preset;
  updateCustomLabel();
  syncSoundSelect();
  syncSynthPanel();
  engine && engine.setParams(synthParams);
  saveSynth();
}

function randomSynth() {
  const p = { ...SYNTH_DEFAULTS };
  for (const d of SYNTH_PARAMS) {
    if (d.options) p[d.key] = d.options[Math.floor(Math.random() * d.options.length)][0];
    else p[d.key] = fromSlider(d, d.log ? Math.random() * 1000
      : Math.round((d.min + Math.random() * (d.max - d.min)) / d.step) * d.step);
  }
  // Håll slumpen spelbar: hörbar nivå, inte för lång attack, inte för mycket effekter.
  Object.assign(p, {
    osc1Level: Math.max(p.osc1Level, 0.6),
    attack: Math.min(p.attack, 0.5),
    sustain: Math.max(p.sustain, 0.3),
    cutoff: Math.max(p.cutoff, 300),
    q: Math.min(p.q, 10),
    delayFeedback: Math.min(p.delayFeedback, 0.6),
    reverbMix: Math.min(p.reverbMix, 0.6),
    drive: Math.min(p.drive, 0.6),
    postFilter: 'off',
    unison: Math.min(p.unison, 5),
    vol: 1,
  });
  synthLib = { name: '', edited: false };
  applySynth(p, CUSTOM);
  log('Slumpade ett nytt ljud');
}

// "Eget" i listan Ljud öppnar Inställningar → Ljud för sidan man spelar på (färdiga ljud och reglagen)
function openSoundSettings() {
  showTab('settings');
  showSettingsPanel('sound');
  window.scrollTo(0, 0);
  log(t(`Ljudet för ${soundSlot === 'chords' ? 'Ackord' : 'Toner'}`));
}

// "Eget" i presetmenyn visar vilket biblioteksljud som är inladdat
function updateCustomLabel() {
  const opt = [...ui.preset.options].find((o) => o.value === CUSTOM);
  if (opt) {
    opt.textContent = synthPreset !== CUSTOM ? 'Eget ljud …' // öppnar Inställningar → Ljud
      : !synthLib.name ? 'Eget (ändrat)'
      : `Eget: ${synthLib.name}${synthLib.edited ? ' (ändrat)' : ''}`;
  }
  const now = $('sound-now-name');
  if (now) {
    now.textContent = synthPreset !== CUSTOM ? synthPreset
      : synthLib.name ? `${synthLib.name}${synthLib.edited ? ' (ändrat)' : ''}` : 'Eget ljud';
  }
  const current = synthPreset === CUSTOM ? synthLib.name : synthPreset;
  document.querySelectorAll('.lib-preset').forEach((b) =>
    b.classList.toggle('on', b.dataset.name === current));
}

// ---------- Presetbibliotek (js/sound-library.js och js/fm-library.js) ----------
// Grupp (Alla eller en motor) -> kategori -> ljud, plus sökning på namn och kategori.
let libGroup = 'Alla';
let libCategory = 'Alla';
let libQuery = '';

function buildPresetLibrary() {
  $('lib-count').textContent = PRESET_LIBRARY.length;
  const groups = $('lib-groups');
  ['Alla', ...PRESET_GROUPS].forEach((g) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lib-group';
    b.dataset.group = g;
    const n = g === 'Alla' ? PRESET_LIBRARY.length : PRESET_LIBRARY.filter((e) => e.group === g).length;
    b.innerHTML = `${g} <small>${n}</small>`;
    b.addEventListener('click', () => { libGroup = g; libCategory = 'Alla'; renderPresetLibrary(); });
    groups.append(b);
  });
  const cats = $('lib-cats');
  ['Alla', ...PRESET_CATEGORIES.map((c) => c.name)].forEach((cat) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lib-cat';
    b.dataset.cat = cat;
    b.dataset.group = PRESET_CATEGORIES.find((c) => c.name === cat)?.group || '';
    // Inom FM-gruppen behövs inte "FM-" framför varje kategori
    const label = b.dataset.group === 'FM' ? cat.replace(/^FM-/, '') : cat;
    b.textContent = label.charAt(0).toUpperCase() + label.slice(1);
    b.addEventListener('click', () => { libCategory = cat; renderPresetLibrary(); });
    cats.append(b);
  });
  const list = $('lib-list');
  PRESET_LIBRARY.forEach((entry) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lib-preset';
    b.dataset.name = entry.name;
    b.dataset.cat = entry.cat;
    b.dataset.group = entry.group;
    b.innerHTML = `<span>${entry.name}</span><small>${entry.cat}</small>`;
    b.addEventListener('click', () => loadLibraryPreset(entry, true));
    list.append(b);
  });
  $('lib-search').addEventListener('input', (e) => { libQuery = e.target.value.trim().toLowerCase(); renderPresetLibrary(); });
  // Visa kategorin för ljudet som är inladdat, annars alla
  const cur = PRESET_LIBRARY.find((e) => e.name === synthLib.name);
  if (cur && synthPreset === CUSTOM) { libGroup = cur.group; libCategory = cur.cat; }
  renderPresetLibrary();
}

function renderPresetLibrary() {
  document.querySelectorAll('.lib-group').forEach((b) => b.classList.toggle('on', b.dataset.group === libGroup));
  // Kategorierna visas när man valt en grupp (alla 28 på en gång blir för många)
  $('lib-cats').hidden = libGroup === 'Alla';
  document.querySelectorAll('.lib-cat').forEach((b) => {
    b.hidden = b.dataset.group && b.dataset.group !== libGroup;
    b.classList.toggle('on', b.dataset.cat === libCategory);
  });
  let shown = 0;
  document.querySelectorAll('.lib-preset').forEach((b) => {
    // Sökning gäller alla ljud; annars grupp och kategori
    const hit = libQuery
      ? b.dataset.name.toLowerCase().includes(libQuery) || b.dataset.cat.toLowerCase().includes(libQuery)
        || b.textContent.toLowerCase().includes(libQuery) // även översatta namn
      : (libGroup === 'Alla' || b.dataset.group === libGroup) && (libCategory === 'Alla' || b.dataset.cat === libCategory);
    b.hidden = !hit;
    if (hit) shown++;
  });
  $('lib-empty').hidden = shown > 0;
}

function loadLibraryPreset(entry, preview) {
  synthLib = { name: entry.name, edited: false };
  applySynth(entry.params, CUSTOM);
  log(`Eget: ${entry.name} (${entry.cat})`);
  // Provlyssna: en kort ton (C4) om ljudet är igång
  if (preview && audioCtx && ui.outAudio.checked) {
    const stop = engine.noteOn(60, 0.7);
    setTimeout(stop, 450);
  }
}

// Trumseten är en egen grupp i listan Ljud, men bara på sidan Toner (de spelas bara där).
// Värdet "drum:<id>" väljer trumset, ett vanligt ljud går tillbaka till toner.
const DRUM_OPT = 'drum:';
function syncSoundSelect() {
  const custom = [...ui.preset.options].find((o) => o.value === CUSTOM);
  if (!custom) return; // listan är inte byggd än
  const onNotes = document.body.dataset.tab === 'notes';
  let group = ui.preset.querySelector('optgroup.drum-group');
  if (onNotes && !group) {
    group = document.createElement('optgroup');
    group.className = 'drum-group';
    group.label = 'Trumset och ljudeffekter';
    Object.entries(DRUM_KITS).forEach(([id, k]) => group.append(new Option(`${k.fx ? 'Ljudeffekter' : 'Trumset'}: ${k.name}`, DRUM_OPT + id)));
    ui.preset.append(group); // sist, efter motorernas ljud
  } else if (!onNotes && group) group.remove();
  ui.preset.value = onNotes && drumKitOn() ? DRUM_OPT + ui.drumKit.value : synthPreset;
}

// Trumset av/på från listan Ljud (samma val som under Inställningar → Instrument → Toner)
function setNotesKind(kit) {
  ui.notesKind.value = kit ? (DRUM_KITS[kit]?.fx ? 'fx' : 'drums') : 'tones';
  if (kit) ui.drumKit.value = kit;
  ui.notesKind.dispatchEvent(new Event('change'));
  ui.drumKit.dispatchEvent(new Event('change'));
  syncSegment(ui.notesKind);
  syncSegment(ui.drumKit);
}

function setupSynthUi() {
  // "Eget" står överst och öppnar Inställningar → Ljud; därefter fem ljud från varje motor, i grupper
  ui.preset.append(new Option('Eget (ändrat)', CUSTOM));
  QUICK_SOUNDS.forEach(([engineName, names]) => {
    const group = document.createElement('optgroup');
    group.label = engineName;
    names.forEach((name) => group.append(new Option(name, name)));
    ui.preset.append(group);
  });
  buildSynthPanel();
  buildPresetLibrary();
  updateCustomLabel();
  syncSoundSelect();
  syncSynthPanel();

  ui.preset.addEventListener('change', () => {
    const v = ui.preset.value;
    if (v.startsWith(DRUM_OPT)) {
      setNotesKind(v.slice(DRUM_OPT.length));
      const k = DRUM_KITS[ui.drumKit.value];
      log(`${k.fx ? 'Ljudeffekter' : 'Trumset'}: ${k.name}`);
      return;
    }
    if (document.body.dataset.tab === 'notes' && drumKitOn()) setNotesKind(''); // tillbaka till toner
    if (v === CUSTOM) { syncSoundSelect(); openSoundSettings(); return; }
    synthLib = { name: '', edited: false };
    applySynth(presetParams(v), v);
    log(`Preset: ${v}`);
  });

  // "Återställ" går tillbaka till senast valda preset (eller standard om ljudet är eget)
  let lastPreset = synthPreset === CUSTOM ? DEFAULT_PRESET : synthPreset;
  ui.preset.addEventListener('change', () => {
    if (ui.preset.value !== CUSTOM && !ui.preset.value.startsWith(DRUM_OPT)) lastPreset = ui.preset.value;
  });
  $('synth-reset').addEventListener('click', () => {
    // Laddat från biblioteket? Då går "Återställ" tillbaka till det biblioteksljudet.
    const lib = synthPreset === CUSTOM && PRESET_LIBRARY.find((e) => e.name === synthLib.name);
    if (lib) loadLibraryPreset(lib, false);
    else if (synthPreset === CUSTOM && synthLib.name in SYNTH_PRESETS) {
      synthLib = { name: synthLib.name, edited: false };
      applySynth(presetParams(synthLib.name), CUSTOM);
    }
    else { synthLib = { name: '', edited: false }; applySynth(presetParams(lastPreset), lastPreset); }
  });
  $('synth-random').addEventListener('click', randomSynth);
  // Synkad delay: nytt tempo (reglagen, Tap) ger ny delaytid direkt, på båda sidornas ljud.
  // (efter en mikrostund: sequencerns tempo hinner föras över till arpens först)
  const retime = () => queueMicrotask(() => Object.values(engines).forEach((e) => e?.updateEffects()));
  [ui.arpBpm, ui.seqBpm].forEach((el) => ['input', 'change'].forEach((ev) => el.addEventListener(ev, retime)));
  // Ljud för Toner eller Ackord (Inställningar → Ljud)
  document.querySelectorAll('#sound-slot [data-slot]').forEach((b) => b.addEventListener('click', () => {
    useSoundSlot(b.dataset.slot);
    log(t(`Ljudet för ${b.dataset.slot === 'chords' ? 'Ackord' : 'Toner'}`));
  }));
  syncSoundSlotUi();
}
