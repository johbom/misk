// Elevprofiler: en lärare sparar hur en viss elev spelar – styrsätt (ögon, kontakt, ansikte, joystick …),
// hur stora rutorna är, vilka knappar som syns – och elevens egna presets hör till profilen.
//  - Profilens inställningar (PUPIL_KEYS) sparas i profilen, inte i presetsen: ett preset är bara musik.
//  - Mina presets och Song (mönster och låtar) är en egen lista per profil (localStorage-nyckel med profilens id som ändelse).
//  - Utan vald profil fungerar allt som förut (de gamla nycklarna).
// Lagring: hoverPadsProfiles = { v: 1, list: [...] }, vald profil: hoverPadsActiveProfile.

const PUPIL_STORE = 'hoverPadsProfiles';
const PUPIL_ACTIVE = 'hoverPadsActiveProfile';
const PUPIL_AUTO = 'hoverPadsProfileAuto'; // '0' = ändringar sparas inte av sig själva
const PUPIL_COLORS = ['#e4572e', '#f2a541', '#e9d758', '#59c36a', '#2cb1bc', '#4a8fe7', '#8b6fe0', '#d96bb8'];
const PUPIL_ICONS = ['pointer', 'eye', 'switch', 'face', 'gamepad', 'keyboard', 'sound', 'notes', 'sun', 'target'];

// Det som hör till eleven (hur man spelar och ser appen), inte till ett preset
const PUPIL_KEYS = ['playOn', 'dwell', 'releaseDelay', 'lockout', 'hitSlop', 'showPointer', 'dwellClick', 'uiSize', 'steppers',
  'highContrast', 'reduceMotion', 'scanMode', 'scanSpeed', 'switch1Key', 'switch2Key', 'noteKeys', 'chordKeys', 'showKeys',
  'lockSound', 'lockPresets', 'shortcutKeys', 'faceMap', 'faceShow', 'faceMask', 'faceFigure', 'faceChar', 'faceSkin', 'faceHair', 'faceShirt', 'faceOpacity', 'faceHud', 'faceHidePads',
  'btnShowFxpad', 'btnShowSong', 'btnShowSeq', 'btnShowFx', 'btnShowArp', 'btnShowBall', 'btnShowPos', 'markHide', 'faceRange', 'faceDead',
  'gpDead', 'keepAwake', 'gpDevice', 'playMode', 'padSpace', 'vibrato', 'noteLength'];
const pupilKeys = () => PUPIL_KEYS.filter((k) => SAVED.includes(k) && ui[k]);

let pupilApplying = false; // true medan en profils inställningar läggs på (då släpps de igenom)
let pupilTimer = 0;

function pupilStore() {
  try {
    const d = JSON.parse(localStorage.getItem(PUPIL_STORE));
    return d && Array.isArray(d.list) ? d.list.filter((p) => p && p.id && typeof p.name === 'string') : [];
  } catch { return []; }
}
const pupilSave = (list) => localStorage.setItem(PUPIL_STORE, JSON.stringify({ v: 1, list }));
const pupilId = () => {
  const id = localStorage.getItem(PUPIL_ACTIVE);
  return id && pupilStore().some((p) => p.id === id) ? id : '';
};
const pupilCur = () => pupilStore().find((p) => p.id === pupilId()) || null;
const pupilAuto = () => localStorage.getItem(PUPIL_AUTO) !== '0';

// Nyckel i localStorage för den valda profilen (utan profil: nyckeln som den är)
const pupilKey = (base) => (pupilId() ? `${base}:${pupilId()}` : base);
// Hör inställningen till profilen (och ska då inte följa med presets)?
const pupilSkips = (k) => !pupilApplying && !!pupilId() && PUPIL_KEYS.includes(k);

const pupilNewId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const pupilPresetCount = (id) => {
  try { const l = JSON.parse(localStorage.getItem(`${USER_PRESETS_KEY}:${id}`)); return Array.isArray(l) ? l.length : 0; } catch { return 0; }
};

// Aktuella styrinställningar (och version) som profilens innehåll
function pupilCapture() {
  const settings = {};
  for (const k of pupilKeys()) settings[k] = ui[k].type === 'checkbox' ? ui[k].checked : ui[k].value;
  return { settings, level: ui.appLevel.value };
}

// Sparar det som är inställt nu i den valda profilen (om den ska följa med ändringar)
function pupilFlush(force = false) {
  clearTimeout(pupilTimer);
  pupilTimer = 0;
  const list = pupilStore();
  const p = list.find((q) => q.id === pupilId());
  if (!p || !(force || pupilAuto())) return;
  Object.assign(p, pupilCapture());
  pupilSave(list);
}
function pupilAutosave() {
  if (pupilApplying || !pupilId() || !pupilAuto()) return;
  clearTimeout(pupilTimer);
  pupilTimer = setTimeout(pupilFlush, 400);
}

// Lägger profilens inställningar på appen
function pupilApply(p) {
  const d = snapshot(); // allt som är inställt nu (med styrningen, eftersom pupilApplying släpper igenom den)
  Object.assign(d.settings, p.settings || {});
  pupilApplying = true;
  try {
    applySnapshot(d);
    if ((p.level === 'simple' || p.level === 'advanced') && ui.appLevel.value !== p.level) {
      ui.appLevel.value = p.level;
      ui.appLevel.dispatchEvent(new Event('change'));
    }
  } finally { pupilApplying = false; }
}

// Byter elev (id = '' är ingen profil): spara den förra, lägg på den nya, hämta dess presets och kameran
function pupilSwitch(id) {
  if (id === pupilId()) return;
  pupilFlush();
  const p = pupilStore().find((q) => q.id === id) || null;
  if (p) localStorage.setItem(PUPIL_ACTIVE, p.id); else localStorage.removeItem(PUPIL_ACTIVE);
  if (p) {
    pupilApply(p);
    p.used = new Date().toISOString();
    const list = pupilStore();
    const q = list.find((x) => x.id === p.id);
    if (q) { q.used = p.used; pupilSave(list); }
  }
  // Kameran följer styrningen: av om profilen saknar ansiktskopplingar, på om den har
  const wantFace = faceRows().some((r) => faceFamily(r.src) === 'face');
  if (!wantFace && face.on) faceStop();
  const presets = loadUserPresets();
  const act = localStorage.getItem(pupilKey(USER_PRESET_ACTIVE_KEY));
  if (presets.some((x) => x.name === act)) loadUserPreset(act);
  else {
    renderUserPresets();
    if (wantFace && !face.on && !face.busy && !$('face-toggle').disabled) faceStart();
  }
  if (typeof songStop === 'function' && song.data) { // elevens egna låtar (Song)
    songStop();
    song.data = songLoad();
    song.pen = { drums: null, chords: null };
    song.edit = { kind: 'drums', id: null, brush: 0 };
    if (songOpen()) songRender();
    songSync();
  }
  pupilRender();
  if (typeof buildStartPresets === 'function') buildStartPresets();
  log(p ? `Elev: ${p.name}` : 'Ingen elevprofil vald');
}

// ---------- Skapa, ändra, kopiera, ta bort ----------
function pupilCreate(name, opts = {}) {
  const list = pupilStore();
  const base = { name: name.trim().slice(0, 40) || 'Elev', color: PUPIL_COLORS[list.length % PUPIL_COLORS.length],
    icon: 'pointer', note: '', created: new Date().toISOString(), used: '', ...pupilCapture(), ...opts };
  base.name = pupilUniqueName(base.name, list);
  const p = { id: pupilNewId(), ...base };
  list.push(p);
  pupilSave(list);
  return p;
}
function pupilUniqueName(name, list) {
  let n = name, i = 2;
  while (list.some((p) => p.name.toLowerCase() === n.toLowerCase())) n = `${name} ${i++}`;
  return n;
}
function pupilUpdate(id, fields) {
  const list = pupilStore();
  const p = list.find((q) => q.id === id);
  if (!p) return;
  Object.assign(p, fields);
  pupilSave(list);
}
function pupilCopy(id) {
  const src = pupilStore().find((p) => p.id === id);
  if (!src) return null;
  if (id === pupilId()) pupilFlush();
  const list = pupilStore();
  const from = list.find((p) => p.id === id);
  const p = { ...JSON.parse(JSON.stringify(from)), id: pupilNewId(), created: new Date().toISOString(), used: '' };
  p.name = pupilUniqueName(`${from.name} (kopia)`, list);
  list.push(p);
  pupilSave(list);
  const pre = localStorage.getItem(`${USER_PRESETS_KEY}:${id}`);
  if (pre) localStorage.setItem(`${USER_PRESETS_KEY}:${p.id}`, pre);
  const sg = localStorage.getItem(`${SONG_KEY}:${id}`);
  if (sg) localStorage.setItem(`${SONG_KEY}:${p.id}`, sg);
  return p;
}
function pupilRemove(id) {
  if (id === pupilId()) pupilSwitch('');
  pupilSave(pupilStore().filter((p) => p.id !== id));
  localStorage.removeItem(`${USER_PRESETS_KEY}:${id}`);
  localStorage.removeItem(`${USER_PRESET_ACTIVE_KEY}:${id}`);
  localStorage.removeItem(`${SONG_KEY}:${id}`);
}

// ---------- Fil: exportera och importera (med elevernas presets) ----------
function pupilExportData(ids) {
  if (pupilId()) pupilFlush();
  const profiles = pupilStore().filter((p) => !ids || ids.includes(p.id)).map((p) => {
    let presets = [];
    try { presets = JSON.parse(localStorage.getItem(`${USER_PRESETS_KEY}:${p.id}`)) || []; } catch {}
    let song = null;
    try { song = JSON.parse(localStorage.getItem(`${SONG_KEY}:${p.id}`)); } catch {}
    return { ...p, presets: Array.isArray(presets) ? presets : [], song };
  });
  return { app: 'hover-pads-profiles', v: 1, profiles };
}
const pupilIsObj = (o) => o && typeof o === 'object' && !Array.isArray(o);

// Rensar en importerad profil: bara kända nycklar och enkla värden, kortade texter
function pupilClean(raw) {
  if (!pupilIsObj(raw) || typeof raw.name !== 'string') return null;
  const settings = {};
  if (pupilIsObj(raw.settings)) {
    for (const k of pupilKeys()) {
      const v = raw.settings[k];
      if (typeof v === 'boolean' || (typeof v === 'string' && v.length < 4000)) settings[k] = v;
    }
  }
  const presets = (Array.isArray(raw.presets) ? raw.presets : [])
    .filter((x) => pupilIsObj(x) && typeof x.name === 'string' && x.name && pupilIsObj(x.data))
    .slice(0, 200).map((x) => ({ name: x.name.slice(0, 40), saved: typeof x.saved === 'string' ? x.saved : '', data: x.data }));
  return {
    name: raw.name.trim().slice(0, 40) || 'Elev',
    color: PUPIL_COLORS.includes(raw.color) ? raw.color : PUPIL_COLORS[0],
    icon: PUPIL_ICONS.includes(raw.icon) ? raw.icon : 'pointer',
    note: typeof raw.note === 'string' ? raw.note.slice(0, 300) : '',
    level: raw.level === 'advanced' ? 'advanced' : 'simple',
    settings, presets,
    song: pupilIsObj(raw.song) && Array.isArray(raw.song.patterns) ? raw.song : null, // (songLoad rensar innehållet vid inläsning)
  };
}
function pupilImport(text) {
  let d;
  try { d = JSON.parse(text); } catch { return -1; }
  if (!pupilIsObj(d) || d.app !== 'hover-pads-profiles' || !Array.isArray(d.profiles)) return -1;
  const list = pupilStore();
  let n = 0;
  for (const raw of d.profiles.slice(0, 100)) {
    const c = pupilClean(raw);
    if (!c) continue;
    const { presets, song: sg, ...prof } = c;
    const p = { id: pupilNewId(), created: new Date().toISOString(), used: '', ...prof };
    p.name = pupilUniqueName(p.name, list);
    list.push(p);
    if (presets.length) localStorage.setItem(`${USER_PRESETS_KEY}:${p.id}`, JSON.stringify(presets));
    if (sg) localStorage.setItem(`${SONG_KEY}:${p.id}`, JSON.stringify(sg));
    n++;
  }
  pupilSave(list);
  return n;
}

// ---------- Gränssnitt ----------
const pupilIcon = (p) => `<span class="pupil-sym" style="--c:${p.color}">${settingsIcon(p.icon)}</span>`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pupilWhen = (iso) => (iso ? new Date(iso).toLocaleDateString(document.documentElement.lang === 'en' ? 'en-GB' : 'sv-SE') : '');

function pupilRender() {
  const list = pupilStore();
  const cur = pupilId();
  // Raden i Mina presets
  const box = $('pupil-list');
  if (box) {
    box.innerHTML = '';
    if (!list.length) box.innerHTML = '<p class="up-empty">Inga elevprofiler än. Ställ in hur eleven spelar (Styrning och Visning) och tryck Spara profil.</p>';
    list.forEach((p) => {
      const n = pupilPresetCount(p.id);
      const row = document.createElement('div');
      row.className = 'pupil-card';
      row.classList.toggle('on', p.id === cur);
      row.innerHTML = `${pupilIcon(p)}<div class="pupil-main"><strong translate="no">${esc(p.name)}</strong>`
        + `<small>${p.id === cur ? `<b>${esc(t('Vald'))}</b> · ` : ''}${n} ${esc(t(n === 1 ? 'preset' : 'presets'))}`
        + `${p.used ? ` · ${esc(t('använd'))} ${esc(pupilWhen(p.used))}` : ''}</small>`
        + `${p.note ? `<small class="pupil-note" translate="no">${esc(p.note)}</small>` : ''}</div>`
        + '<div class="pupil-acts"></div>';
      const acts = row.querySelector('.pupil-acts');
      const add = (label, fn, cls = '') => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = t(label);
        if (cls) b.className = cls;
        b.addEventListener('click', fn);
        acts.append(b);
      };
      if (p.id !== cur) add('Välj', () => pupilSwitch(p.id), 'primary');
      else add('Spara nu', () => { pupilFlush(true); log(`Sparade profilen "${p.name}"`); });
      add('Ändra', () => pupilEdit(p.id));
      add('Kopiera', () => { pupilCopy(p.id); pupilRender(); });
      add('Exportera', () => pupilDownload([p.id], p.name));
      add('Ta bort', async () => {
        if (await askConfirm(t('Ta bort profilen och dess presets? Det går inte att ångra.'), t('Ta bort'))) { pupilRemove(p.id); renderUserPresets(); pupilRender(); }
      });
      box.append(row);
    });
  }
  // Rubriken på Mina presets visar vems de är
  const h = $('up-owner');
  if (h) {
    const c = pupilCur();
    h.hidden = !list.length && !c;
    h.classList.toggle('none', !c);
    h.innerHTML = c
      ? `${pupilIcon(c)}<span>${esc(t('Presets för'))} <b translate="no">${esc(c.name)}</b>. ${esc(t('Presets och Song-låtar hör bara till den här profilen och syns inte hos andra elever.'))}</span>`
      : `<span>${esc(t('Ingen elevprofil vald: presetsen här hör inte till någon elev.'))}</span>`;
  }
  const sp = $('start-presets-title');
  if (sp) {
    const c = pupilCur();
    sp.textContent = c ? `${t('Presets för')} ${c.name}` : t('eller börja med ett sparat preset');
    sp.setAttribute('translate', c ? 'no' : 'yes');
  }
  const sb = document.querySelector('#up-save .primary');
  if (sb) { const c = pupilCur(); sb.textContent = c ? `${t('Spara för')} ${c.name}` : t('Spara'); sb.setAttribute('translate', c ? 'no' : 'yes'); }
  if ($('pupil-auto')) $('pupil-auto').checked = pupilAuto();
  // Chippen i sidhuvudet
  const chip = $('pupil-btn');
  if (chip) {
    const c = pupilCur();
    chip.hidden = !list.length;
    chip.innerHTML = c ? `${pupilIcon(c)}<span translate="no">${esc(c.name)}</span>` : `<span>${esc(t('Ingen elev'))}</span>`;
    chip.title = t('Byt elevprofil');
  }
  // "Vem spelar?" på startskärmen
  const st = $('start-pupils');
  if (st) {
    st.hidden = !list.length;
    const row = $('start-pupil-list');
    row.innerHTML = '';
    list.forEach((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'start-pupil';
      b.classList.toggle('active', p.id === cur);
      b.setAttribute('aria-pressed', p.id === cur);
      b.innerHTML = `${pupilIcon(p)}<span translate="no">${esc(p.name)}</span>`;
      b.addEventListener('click', () => pupilSwitch(p.id === cur ? '' : p.id));
      row.append(b);
    });
  }
}

function pupilDownload(ids, name) {
  const blob = new Blob([JSON.stringify(pupilExportData(ids), null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `hover-pads-${(name || 'elevprofiler').replace(/[^\p{L}\p{N}]+/gu, '-')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// Dialog för att ändra namn, symbol, färg och anteckning
function pupilEdit(id) {
  const p = pupilStore().find((q) => q.id === id);
  if (!p) return;
  const dlg = $('pupil-edit');
  $('pupil-edit-name').value = p.name;
  $('pupil-edit-note').value = p.note || '';
  let icon = p.icon, color = p.color;
  const draw = () => {
    $('pupil-edit-icons').innerHTML = PUPIL_ICONS.map((i) => `<button type="button" class="pupil-opt${i === icon ? ' on' : ''}" data-i="${i}" aria-pressed="${i === icon}" aria-label="${i}">${settingsIcon(i)}</button>`).join('');
    $('pupil-edit-colors').innerHTML = PUPIL_COLORS.map((c) => `<button type="button" class="pupil-opt pupil-col${c === color ? ' on' : ''}" data-c="${c}" aria-pressed="${c === color}" aria-label="${c}" style="--c:${c}"></button>`).join('');
  };
  draw();
  dlg.onclick = (e) => {
    const b = e.target.closest('.pupil-opt');
    if (!b) return;
    if (b.dataset.i) icon = b.dataset.i; else color = b.dataset.c;
    draw();
  };
  $('pupil-edit-form').onsubmit = (e) => {
    e.preventDefault();
    const list = pupilStore();
    const name = $('pupil-edit-name').value.trim().slice(0, 40);
    if (!name) return;
    const others = list.filter((q) => q.id !== id);
    pupilUpdate(id, { name: pupilUniqueName(name, others), icon, color, note: $('pupil-edit-note').value.trim().slice(0, 300) });
    dlg.close();
    pupilRender();
  };
  $('pupil-edit-cancel').onclick = () => dlg.close();
  dlg.showModal();
  $('pupil-edit-name').focus();
}

// Byte av elev från sidhuvudet
function pupilPick() {
  const dlg = $('pupil-pick');
  const box = $('pupil-pick-list');
  box.innerHTML = '';
  const mk = (p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'start-pupil';
    const on = p ? p.id === pupilId() : !pupilId();
    b.classList.toggle('active', on);
    b.innerHTML = p ? `${pupilIcon(p)}<span translate="no">${esc(p.name)}</span>` : `<span>${esc(t('Ingen elev'))}</span>`;
    b.addEventListener('click', () => { dlg.close(); pupilSwitch(p ? p.id : ''); });
    box.append(b);
  };
  pupilStore().forEach(mk);
  mk(null);
  allPads().forEach(release);
  dlg.showModal();
  box.querySelector('.active')?.focus();
}

function setupPupils() {
  // ?profil=<namn> (t.ex. som genväg på hemskärmen) väljer en profil direkt
  const want = new URLSearchParams(location.search).get('profil');
  if (want) {
    const p = pupilStore().find((q) => q.name.toLowerCase() === want.toLowerCase() || q.id === want);
    if (p && p.id !== pupilId()) localStorage.setItem(PUPIL_ACTIVE, p.id);
    if (p) pupilApply(p);
  } else if (pupilId() && !pupilAuto()) {
    pupilApply(pupilCur()); // utan automatisk sparning börjar eleven alltid som profilen sparades
  }
  $('pupil-new').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('pupil-name').value.trim();
    if (!name) return;
    const p = pupilCreate(name, $('pupil-template').value === 'now' ? {} : pupilTemplate($('pupil-template').value));
    $('pupil-name').value = '';
    pupilRender();
    pupilSwitch(p.id);
  });
  // Mall: "som nu" eller en färdig styrning (Standard, Ögon …)
  const sel = $('pupil-template');
  ACCESS_PROFILES.forEach((a, i) => sel.append(new Option(a.name, String(i))));
  $('pupil-auto').addEventListener('change', () => {
    localStorage.setItem(PUPIL_AUTO, $('pupil-auto').checked ? '1' : '0');
    if ($('pupil-auto').checked) pupilFlush();
  });
  $('pupil-export').addEventListener('click', () => pupilDownload(null, ''));
  $('pupil-import').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const n = pupilImport(await f.text());
    log(n < 0 ? 'Filen är inte en fil med elevprofiler' : `Importerade ${n} elevprofiler`);
    pupilRender();
  });
  $('pupil-btn').addEventListener('click', pupilPick);
  $('pupil-pick-close').addEventListener('click', () => $('pupil-pick').close());
  ui.appLevel.addEventListener('change', pupilAutosave);
  pupilRender();
}

// Profil från en färdig styrning: dess inställningar ovanpå grundvärdena
function pupilTemplate(i) {
  const a = ACCESS_PROFILES[Number(i)];
  if (!a) return {};
  const base = pupilCapture().settings;
  return { settings: { ...base, ...a.set }, icon: PUPIL_ICONS.includes(a.icon) ? a.icon : 'pointer' };
}
