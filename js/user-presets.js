// Mina presets: användaren sparar hela uppsättningen (ljud, ackord, färger, voicing, toner,
// formation, mellanrum, utgångar) under ett namn och kan ladda den igen. Sparas i webbläsaren
// och kan exporteras/importeras som JSON-fil.

const USER_PRESETS_KEY = 'hoverPadsUserPresets';
const USER_PRESET_ACTIVE_KEY = 'hoverPadsUserPresetActive';
const USER_PRESET_ON_PLAY_KEY = 'hoverPadsUserPresetsOnPlay'; // visa presetraden på spelsidan

function loadUserPresets() {
  try {
    const list = JSON.parse(localStorage.getItem(pupilKey(USER_PRESETS_KEY)));
    return Array.isArray(list) ? list.filter((p) => p && p.name && p.data) : [];
  } catch {
    return [];
  }
}

const saveUserPresets = (list) => localStorage.setItem(pupilKey(USER_PRESETS_KEY), JSON.stringify(list));

const snapSound = (slot) => {
  const snd = soundState(slot);
  return { preset: snd.preset, params: { ...snd.params }, lib: { ...snd.lib } };
};

const PRESET_TABS = ['notes', 'chords', 'xy'];
// Sidan som presetet sparas på: den som visas, eller (i Inställningar och liknande) den man senast spelade på
function presetTab() {
  const cur = document.body.dataset.tab;
  if (PRESET_TABS.includes(cur)) return cur;
  const last = localStorage.getItem('hoverPadsPlayTab');
  return PRESET_TABS.includes(last) ? last : 'notes';
}

// Ögonblicksbild av allt som går att ställa in
function snapshot() {
  const settings = {};
  for (const k of SAVED) if (!pupilSkips(k)) settings[k] = ui[k].type === 'checkbox' ? ui[k].checked : ui[k].value;
  return {
    v: 1,
    settings,
    chords: chords.map((c) => ({ ...c })),
    synth: snapSound('notes'), // Toner
    synthChords: snapSound('chords'), // Ackord (eget ljud)
    seq: seqData(), // stegsequencerns mönster
    song: typeof song !== 'undefined' && song.data ? JSON.parse(JSON.stringify(song.data)) : undefined, // Song: mönster, takter, kit, mix
    level: ui.appLevel.value, // Enkel eller Avancerad
    tab: presetTab(), // sidan man spelade på: Toner, Ackord eller XY
    padSamples: padSetIndices(), // rutorna som har ett eget ljud (själva ljuden sparas med presetet, js/padrec.js)
    // Styrsättet (mus, ögon, kontakt, tangentbord, ansikte, joystick) när en elevprofil är vald; inställningarna för
    // varje styrsätt ligger i profilen (js/profiles.js)
    ...(pupilCur() ? { control: pupilCur().control } : {}),
  };
}

function applySnapshot(data) {
  allPads().forEach(release);
  closeChordPicker();

  // Inställningar (bara kända nycklar)
  for (const [k, v] of Object.entries(data.settings || {})) {
    if (!SAVED.includes(k) || pupilSkips(k)) continue;
    if (ui[k].type === 'checkbox') ui[k].checked = !!v;
    else ui[k].value = normalizeSetting(k, v);
  }
  // (presets från innan Slumpad voicing fanns: av)
  if (data.settings && !('chordRandom' in data.settings)) ui.chordRandom.checked = false;
  if (data.settings && !('seqFollow' in data.settings)) ui.seqFollow.checked = false;
  if (data.settings && !('seqHold' in data.settings)) ui.seqHold.checked = true;
  if (typeof seqFollowReset === 'function') seqFollowReset();
  migrateNotesKind(data.settings || {});
  migrateSpace(data.settings || {});
  saveSettings();
  if (typeof syncPlayButtons === 'function') syncPlayButtons();
  if (typeof faceRender === 'function') { faceReleaseAll(); faceRender(); faceApplyView(); faceRangeRender(); faceGpDevices(); }

  // Stegsequencerns mönster (äldre presets saknar det: då behålls det som finns)
  if (data.seq) { seqStopAll(); applySeqData(data.seq); saveSeq(); }
  else { seqCfgFromControls(); saveSeq(); } // äldre: samma steg, notvärde och tonlängd på båda sidorna

  // Song (äldre presets saknar den: då behålls den som finns)
  const sg = data.song && typeof songClean === 'function' ? songClean(JSON.parse(JSON.stringify(data.song))) : null;
  if (sg) {
    songStop();
    song.data = sg;
    songSave();
    songSync();
    if (songOpen()) songRender();
  }

  // Ackord
  if (isChordList(data.chords)) {
    chords = fillChords(data.chords);
    saveChords();
  }

  // Ljud
  // Äldre presets har ett ljud för båda sidorna
  if (data.synth && data.synth.params) {
    setSlotSound('notes', data.synth);
    setSlotSound('chords', data.synthChords || data.synth);
  }
  Object.values(engines).forEach((e) => e && e.setVolume(Number(ui.volume.value)));

  // Rita om allt
  syncFormationButtons();
  document.body.classList.toggle('advanced', isAdvanced());
  applyGap();
  applyFormationOpts();
  refreshAccess();
  syncSeqBpm(ui.arpBpm); // tempot delas med sequencern (reglaget och texten där)
  ui.lineInLevel.dispatchEvent(new Event('input')); // Line-in: texten (och nivån om det spelar)
  $('pos-hint').hidden = !posOn(); // Läge på rutan: hjälptexten och motorns val
  syncPosOptions();
  syncXyQuant(); // XY: knappen Skala
  renderShortcuts(); // Kortkommandon: listan och Återställ-knappen
  buildNotePads();
  buildChordPads();
  ui.xyReverb.dispatchEvent(new Event('input')); // XY:s reverb: ljud och värdetext
  xyFxSync(); // XY:s övriga effekter
  fxPadSync(); // effektplattan
  ballSync(); // bollen (js/ball.js)
  syncQuick(); // snabbknapparna formation och tonart
  syncKeyState(); // presetets ackord hör redan till dess tonart
  // Enkel eller Avancerad (äldre presets saknar det: då behålls det som gäller). Sist, så att den enkla versionens
  // begränsningar (sequencern av m.m.) läggs på det som just lästs in.
  if ((data.level === 'simple' || data.level === 'advanced') && ui.appLevel.value !== data.level) {
    ui.appLevel.value = data.level;
    ui.appLevel.dispatchEvent(new Event('change'));
  }
}

function describe(data) {
  const s = data.settings || {};
  const n = Number(s.chordCount) || 4;
  const chordList = (data.chords || []).slice(0, n).map(chordName).join(' ');
  const sound = data.synth?.preset in SYNTH_PRESETS ? data.synth.preset
    : data.synth?.lib?.name || 'eget ljud';
  const ctl = data.control && PUPIL_TYPE_INFO[data.control] ? ` · ${t(PUPIL_TYPE_INFO[data.control][1])}` : '';
  return `${chordList} · ${FORMATIONS[s.formation] || ''} · ${sound}${ctl}`;
}

// Laddar ett sparat preset med namn
function loadUserPreset(name) {
  const p = loadUserPresets().find((q) => q.name === name);
  if (!p) return;
  applySnapshot(p.data);
  if (Array.isArray(p.data.padSamples)) padSetLoad(p.name); // rutornas egna ljud (äldre presets saknar det: då behålls de som finns)
  if (p.data.control) pupilSetControl(p.data.control); // elevens inställningar för det styrsättet läggs på (och kameran följer)
  // Sidan presetet sparades på (äldre presets saknar den: då stannar man där man är). Står man i Inställningar
  // stannar man där, men Toner/Ackord/XY-knappen går till den sidan nästa gång
  if (PRESET_TABS.includes(p.data.tab)) {
    if (PRESET_TABS.includes(document.body.dataset.tab) && document.body.dataset.tab !== p.data.tab) showTab(p.data.tab);
    else if (!PRESET_TABS.includes(document.body.dataset.tab)) {
      localStorage.setItem('hoverPadsPlayTab', p.data.tab);
      if (p.data.tab !== 'xy') localStorage.setItem('hoverPadsPadsTab', p.data.tab);
    }
  }
  localStorage.setItem(pupilKey(USER_PRESET_ACTIVE_KEY), p.name);
  renderUserPresets();
  log(`Laddade presetet "${p.name}"`);
  // Ett preset med ansiktskopplingar startar kameran själv (laddandet är ett klick, så webbläsaren kan fråga om lov)
  if (typeof faceStart === 'function' && !face.on && !face.busy && !$('face-toggle').disabled
    && faceRows().some((r) => faceFamily(r.src) === 'face')) faceStart();
}

// Nästa (dir = 1) eller föregående (dir = -1) preset, runt i en ring
function stepUserPreset(dir) {
  const list = loadUserPresets();
  if (!list.length) return;
  const i = list.findIndex((p) => p.name === localStorage.getItem(pupilKey(USER_PRESET_ACTIVE_KEY)));
  const next = i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length;
  loadUserPreset(list[next].name);
}

// Raden på spelsidan: ◀ lista ▶
function renderPresetBar() {
  const list = loadUserPresets();
  const active = localStorage.getItem(pupilKey(USER_PRESET_ACTIVE_KEY));
  const show = !!localStorage.getItem(USER_PRESET_ON_PLAY_KEY);
  $('up-show').checked = show;
  // (raden finns också när den bara ska synas på en låst spelyta – css döljer den då annars)
  $('up-bar').hidden = !list.length || !(show || ui.lockPresets.checked);
  document.body.classList.toggle('up-bar-on', show && list.length > 0);
  const sel = $('up-select');
  sel.innerHTML = '';
  if (!list.some((p) => p.name === active)) {
    const o = new Option('– välj –', '');
    o.setAttribute('translate', 'yes');
    o.disabled = true;
    sel.append(o);
  }
  list.forEach((p) => sel.append(new Option(p.name, p.name)));
  sel.value = list.some((p) => p.name === active) ? active : '';
  const one = list.length < 2;
  $('up-prev').disabled = one && sel.value !== '';
  $('up-next').disabled = one && sel.value !== '';
}

function renderUserPresets() {
  renderPresetBar();
  const box = $('up-list');
  const list = loadUserPresets();
  const active = localStorage.getItem(pupilKey(USER_PRESET_ACTIVE_KEY));
  box.innerHTML = '';
  if (!list.length) {
    box.innerHTML = '<p class="up-empty">Inga sparade presets än. Ställ in allt som du vill ha det, skriv ett namn och tryck Spara.</p>';
    return;
  }
  list.forEach((p) => {
    const row = document.createElement('div');
    row.className = 'up-item';
    row.classList.toggle('on', p.name === active);
    const n = Number(p.data.settings?.chordCount) || 4;
    const swatches = (p.data.chords || []).slice(0, n)
      .map((c) => `<i style="background:${c.color || '#3a3f55'}"></i>`).join('');
    row.innerHTML = `<span class="swatches">${swatches}</span>
      <div><strong translate="no"></strong><br><small></small></div>
      <button type="button" class="up-load">Ladda</button>
      <button type="button" class="up-over" title="Spara nuvarande inställningar under det här namnet">Skriv över</button>
      <button type="button" class="up-del" title="Ta bort" aria-label="Ta bort">✕</button>`;
    row.querySelector('strong').textContent = p.name;
    row.querySelector('small').textContent = describe(p.data);
    row.querySelector('.up-load').addEventListener('click', () => loadUserPreset(p.name));
    row.querySelector('.up-over').addEventListener('click', async () => {
      if (!await askConfirm(`Skriva över "${p.name}" med nuvarande inställningar?`, 'Skriv över')) return;
      storeUserPreset(p.name);
    });
    row.querySelector('.up-del').addEventListener('click', async () => {
      if (!await askConfirm(`Ta bort presetet "${p.name}"?`, 'Ta bort')) return;
      saveUserPresets(loadUserPresets().filter((q) => q.name !== p.name));
      padSetDelete(p.name, pupilId());
      renderUserPresets();
      log(`Tog bort presetet "${p.name}"`);
    });
    box.append(row);
  });
}

function storeUserPreset(name) {
  const list = loadUserPresets();
  const entry = { name, saved: new Date().toISOString(), data: snapshot() };
  const i = list.findIndex((p) => p.name === name);
  if (i >= 0) list[i] = entry;
  else list.push(entry);
  saveUserPresets(list);
  padSetSave(name); // rutornas ljud hör till presetet
  localStorage.setItem(pupilKey(USER_PRESET_ACTIVE_KEY), name);
  renderUserPresets();
  log(`Sparade presetet "${name}"`);
}

async function exportUserPresets() {
  const list = loadUserPresets();
  if (!list.length) { log('Det finns inga presets att exportera.'); return; }
  const withSamples = [];
  for (const p of list) { const samples = await padSetPack(p.name, pupilId()); withSamples.push(samples ? { ...p, samples } : p); } // med rutornas ljud
  const blob = new Blob([JSON.stringify({ app: 'hover-pads', v: 1, presets: withSamples }, null, 2)],
    { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'hover-pads-presets.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importUserPresets(file) {
  try {
    const json = JSON.parse(await file.text());
    const incoming = (Array.isArray(json) ? json : json.presets || []).filter((p) => p && p.name && p.data);
    if (!incoming.length) throw new Error('inga presets');
    const list = loadUserPresets();
    for (const raw of incoming) {
      const { samples, ...p } = raw;
      if (samples && p.data && typeof p.data === 'object') { // rutornas ljud ur filen
        const idx = await padSetUnpack(p.name, pupilId(), samples);
        if (idx.length) p.data.padSamples = idx;
        else delete p.data.padSamples;
      } else if (p.data && typeof p.data === 'object') delete p.data.padSamples; // utan ljud i filen: rutornas nuvarande behålls
      const i = list.findIndex((q) => q.name === p.name);
      if (i >= 0) list[i] = p;
      else list.push(p);
    }
    saveUserPresets(list);
    renderUserPresets();
    log(`Importerade ${incoming.length} preset${incoming.length === 1 ? '' : 's'} från ${file.name}`);
  } catch {
    log(`Kunde inte läsa presets från ${file.name}`);
  }
}

function setupUserPresets() {
  $('up-save').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('up-name').value.trim();
    if (!name) { $('up-name').focus(); return; }
    if (loadUserPresets().some((p) => p.name === name)
      && !await askConfirm(`Det finns redan ett preset som heter "${name}". Skriva över det?`, 'Skriv över')) return;
    storeUserPreset(name);
    $('up-name').value = '';
  });
  $('up-export').addEventListener('click', exportUserPresets);
  $('up-show').addEventListener('change', () => {
    localStorage.setItem(USER_PRESET_ON_PLAY_KEY, $('up-show').checked ? '1' : '');
    renderPresetBar();
    layoutPads(); // spelraden kan bli högre
  });
  $('up-select').addEventListener('change', () => { loadUserPreset($('up-select').value); $('up-select').blur(); });
  $('up-prev').addEventListener('click', () => stepUserPreset(-1));
  $('up-next').addEventListener('click', () => stepUserPreset(1));
  $('up-import').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) importUserPresets(file);
    e.target.value = '';
  });
  renderUserPresets();
}
