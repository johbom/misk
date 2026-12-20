// Profiler: en lärare sparar hur man spelar – styrsätt (ögon, kontakt, ansikte, joystick …),
// hur stora rutorna är, vilka knappar som syns – och profilens egna presets hör till profilen.
//  - Profilens inställningar (PUPIL_KEYS) sparas i profilen, inte i presetsen: ett preset är bara musik.
//  - Profil/preset och Song (mönster och låtar) är en egen lista per profil (localStorage-nyckel med profilens id som ändelse).
//  - Utan vald profil fungerar allt som förut (de gamla nycklarna).
// Lagring: hoverPadsProfiles = { v: 1, list: [...] }, vald profil: hoverPadsActiveProfile.

const PUPIL_STORE = 'hoverPadsProfiles';
const PUPIL_ACTIVE = 'hoverPadsActiveProfile';
const PUPIL_AUTO = 'hoverPadsProfileAuto'; // '0' = ändringar sparas inte av sig själva
const PUPIL_COLORS = ['#e4572e', '#f2a541', '#e9d758', '#59c36a', '#2cb1bc', '#4a8fe7', '#8b6fe0', '#d96bb8'];
// Egen symbol: en emoji som ersätter den ritade ikonen (sparas som p.emoji; tom = den ritade ikonen gäller)
const PUPIL_EMOJI = ['😀','😎','🥳','🤩','😺','🐶','🐼','🦊','🦁','🐸','🦄','🐢','🦋','🐝','🌈','⭐','🌙','☀️','🔥','🌸','🌳','🍎','🍕','🚀','🚗','🚲','⚽','🎸','🥁','🎹','🎧','🎨','👑','💎','❤️','👾'];
const pupilEmojiClean = (v) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (!s || s.length > 16) return '';
  const g = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].length : [...s].length;
  return g === 1 && /[^\p{L}\p{N}\s]/u.test(s) ? s : '';
};
const PUPIL_ICONS = ['pointer', 'eye', 'switch', 'face', 'gamepad', 'keyboard', 'sound', 'notes', 'sun', 'target'];

// Det som hör till profilen (hur man spelar och ser appen), inte till ett preset
const PUPIL_KEYS = ['playOn', 'dwell', 'releaseDelay', 'lockout', 'hitSlop', 'showPointer', 'dwellClick', 'uiSize', 'steppers',
  'appTheme', 'highContrast', 'reduceMotion', 'scanMode', 'scanSpeed', 'switch1Key', 'switch2Key', 'noteKeys', 'chordKeys', 'showKeys',
  'lockSound', 'lockPresets', 'shortcutKeys', 'faceMap', 'faceShow', 'faceMask', 'faceFigure', 'faceChar', 'faceSkin', 'faceHair', 'faceShirt', 'faceOpacity', 'faceHud', 'faceHidePads',
  'btnShowFxpad', 'btnShowSong', 'btnShowSeq', 'btnShowFx', 'btnShowArp', 'btnShowBall', 'btnShowPos', 'markHide', 'faceRange', 'faceDead',
  'gpDead', 'keepAwake', 'gpDevice', 'playMode', 'padSpace', 'vibrato', 'noteLength'];
const pupilKeys = () => PUPIL_KEYS.filter((k) => SAVED.includes(k) && ui[k]);

// Styrsätt: ett preset bär vilket styrsätt som gäller, och inställningarna för varje styrsätt ligger i profilen
// (så de gäller likadant i alla preset). Varje styrsätt har några inställningsgrupper.
const PUPIL_GROUPS = {
  pointer: ['playOn', 'dwell', 'releaseDelay', 'lockout', 'hitSlop', 'showPointer', 'dwellClick'],
  switch: ['scanMode', 'scanSpeed', 'switch1Key', 'switch2Key'],
  keys: ['noteKeys', 'chordKeys', 'showKeys', 'shortcutKeys'],
  face: ['faceMap', 'faceShow', 'faceMask', 'faceFigure', 'faceChar', 'faceSkin', 'faceHair', 'faceShirt', 'faceOpacity', 'faceHud', 'faceHidePads', 'faceRange', 'faceDead'],
  pad: ['faceMap', 'gpDead', 'gpDevice'],
};
const PUPIL_TYPES = { mouse: ['pointer'], eyes: ['pointer'], switch: ['switch'], keys: ['keys'], face: ['face'], gamepad: ['pad'] };
const PUPIL_TYPE_INFO = { mouse: ['pointer', 'Mus eller touch'], eyes: ['eye', 'Ögon'], switch: ['switch', 'Kontakt'], keys: ['keyboard', 'Tangentbord'], face: ['face', 'Ansikte'], gamepad: ['gamepad', 'Joystick'] };
const PUPIL_GROUP_KEYS = new Set(Object.values(PUPIL_GROUPS).flat());
const pupilTypeKeys = (type) => [...new Set((PUPIL_TYPES[type] || []).flatMap((g) => PUPIL_GROUPS[g]))].filter((k) => SAVED.includes(k) && ui[k]);
const pupilCommonKeys = () => pupilKeys().filter((k) => !PUPIL_GROUP_KEYS.has(k));

// Grundvärdena som sidan har när inget är ändrat (för det som hör till ett annat styrsätt än det som gäller)
const PUPIL_DEFAULTS = (() => {
  const d = {};
  for (const k of PUPIL_KEYS) {
    const el = ui[k];
    if (!el || !SAVED.includes(k)) continue;
    if (el.type === 'checkbox') d[k] = el.defaultChecked;
    else if (el.tagName === 'SELECT') d[k] = ([...el.options].find((o) => o.defaultSelected) || el.options[0])?.value ?? '';
    else d[k] = el.defaultValue !== '' ? el.defaultValue : el.value;
  }
  return d;
})();

// Vilket styrsätt som verkar gälla av inställningarna (för profiler som sparades innan styrsätten fanns)
function pupilInfer(s) {
  const g = (k) => (s && k in s ? s[k] : PUPIL_DEFAULTS[k]);
  if (g('scanMode') && g('scanMode') !== 'off') return 'switch';
  let rows = [];
  try { rows = JSON.parse(g('faceMap') || '[]'); } catch { /* skadat */ }
  if (Array.isArray(rows) && rows.some((r) => r && typeof FACE_SRC !== 'undefined' && faceFamily(r.src) === 'face')) return 'face';
  if (Array.isArray(rows) && rows.some((r) => r && typeof FACE_SRC !== 'undefined' && faceFamily(r.src) === 'gamepad')) return 'gamepad';
  if (g('playOn') === 'click' || [g('dwell'), g('releaseDelay'), g('lockout'), g('hitSlop'), g('dwellClick')].some((v) => Number(v) > 0)) return 'eyes';
  return 'mouse';
}
// Grundinställningar för ett styrsätt som inte ställts in än: de färdiga profilerna under Styrning → Snabbval
function pupilTypeDefaults(type) {
  const q = { mouse: 'Standard', eyes: 'Ögon – spela', switch: 'Kontakt' }[type];
  const a = typeof ACCESS_PROFILES !== 'undefined' && ACCESS_PROFILES.find((x) => x.name === q);
  const out = {};
  for (const k of pupilTypeKeys(type)) out[k] = a && k in a.set ? a.set[k] : PUPIL_DEFAULTS[k];
  if (type === 'keys' && 'showKeys' in out) out.showKeys = true;
  return out;
}

let pupilApplying = false; // true medan en profils inställningar läggs på (då släpps de igenom)
let pupilTimer = 0;

function pupilStore() {
  try {
    const d = JSON.parse(localStorage.getItem(PUPIL_STORE));
    return d && Array.isArray(d.list) ? d.list.filter((p) => p && p.id && typeof p.name === 'string').map(pupilMigrate) : [];
  } catch { return []; }
}
// Profiler från innan styrsätten fanns har alla inställningar i en lista: dela upp dem
function pupilMigrate(p) {
  if (p.controls && typeof p.controls === 'object' && PUPIL_TYPES[p.control]) return p;
  const s = p.settings || {};
  const type = PUPIL_TYPES[p.control] ? p.control : pupilInfer(s);
  const common = {}; const grp = {};
  for (const [k, v] of Object.entries(s)) (PUPIL_GROUP_KEYS.has(k) ? grp : common)[k] = v;
  return { ...p, settings: common, controls: { ...(p.controls || {}), [type]: grp }, control: type };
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
const pupilVal = (k) => (ui[k].type === 'checkbox' ? ui[k].checked : ui[k].value);
function pupilCapture(prev = null) {
  const settings = {};
  for (const k of pupilCommonKeys()) settings[k] = pupilVal(k);
  const cur = prev && PUPIL_TYPES[prev.control] ? prev.control : pupilInfer(Object.fromEntries(pupilKeys().map((k) => [k, pupilVal(k)])));
  const controls = { ...(prev?.controls || {}) };
  controls[cur] = Object.fromEntries(pupilTypeKeys(cur).map((k) => [k, pupilVal(k)])); // bara det som gäller nu
  return { settings, controls, control: cur, level: ui.appLevel.value };
}

// Sparar det som är inställt nu i den valda profilen (om den ska följa med ändringar)
function pupilFlush(force = false) {
  clearTimeout(pupilTimer);
  pupilTimer = 0;
  const list = pupilStore();
  const p = list.find((q) => q.id === pupilId());
  if (!p || !(force || pupilAuto())) return;
  Object.assign(p, pupilCapture(p));
  pupilSave(list);
}
function pupilAutosave() {
  if (pupilApplying || !pupilId() || !pupilAuto()) return;
  clearTimeout(pupilTimer);
  pupilTimer = setTimeout(pupilFlush, 400);
}

// Inställningarna som gäller för profilen med dess styrsätt: det gemensamma, det som hör till styrsättet, och grundvärden för resten
function pupilSettingsFor(p) {
  const type = PUPIL_TYPES[p.control] ? p.control : 'mouse';
  const out = {};
  for (const k of PUPIL_GROUP_KEYS) if (k in PUPIL_DEFAULTS) out[k] = PUPIL_DEFAULTS[k]; // grundvärden för alla grupper (t.ex. kontakten av)
  Object.assign(out, pupilTypeDefaults(type), (p.controls || {})[type] || {}, p.settings || {});
  return out;
}

// Lägger profilens inställningar på appen
function pupilApply(p) {
  const d = snapshot(); // allt som är inställt nu (med styrningen, eftersom pupilApplying släpper igenom den)
  Object.assign(d.settings, pupilSettingsFor(p));
  pupilApplying = true;
  try {
    applySnapshot(d);
    if ((p.level === 'simple' || p.level === 'advanced') && ui.appLevel.value !== p.level) {
      ui.appLevel.value = p.level;
      ui.appLevel.dispatchEvent(new Event('change'));
    }
  } finally { pupilApplying = false; }
}

// Kameran följer styrsättet: av om det saknas ansiktskopplingar, på om det finns (ett klick har just gjorts)
function pupilCamera() {
  const wantFace = faceRows().some((r) => faceFamily(r.src) === 'face');
  if (!wantFace && face.on) faceStop();
  else if (wantFace && !face.on && !face.busy && !$('face-toggle').disabled) faceStart();
}

// Byter styrsätt för den valda profilen (ett preset kan ha ett annat än det som gäller nu)
function pupilSetControl(type) {
  const cur = pupilCur();
  if (!cur || !PUPIL_TYPES[type] || cur.control === type) return false;
  pupilFlush(); // det gamla styrsättets inställningar sparas först
  const list = pupilStore();
  const p = list.find((q) => q.id === cur.id);
  p.control = type;
  pupilSave(list);
  pupilApply(p);
  pupilCamera();
  pupilRender();
  log(`Styrsätt: ${PUPIL_TYPE_INFO[type][1]}`);
  return true;
}
// En färdig styrning (Snabbval) har lagts på: styrsättet blir det som den hör till
function pupilQuickProfile(a) {
  const p = pupilCur();
  if (!p) return;
  const type = a.set && a.set.scanMode && a.set.scanMode !== 'off' ? 'switch' : a.icon === 'eye' ? 'eyes' : 'mouse';
  const list = pupilStore();
  const q = list.find((x) => x.id === p.id);
  if (q.control !== type) { pupilFlush(); q.control = type; pupilSave(list); }
  pupilAutosave();
  pupilRender();
}

// Byter profil (id = '' är ingen profil): spara den förra, lägg på den nya, hämta dess presets och kameran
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
  if (face.on) faceStop(); // (och startas om nedan om profilen har ansiktskopplingar: varje profil har egen kalibrering)
  const presets = loadUserPresets();
  const act = localStorage.getItem(pupilKey(USER_PRESET_ACTIVE_KEY));
  if (presets.some((x) => x.name === act)) loadUserPreset(act);
  else {
    renderUserPresets();
    if (wantFace && !face.on && !face.busy && !$('face-toggle').disabled) faceStart();
  }
  if (typeof songStop === 'function' && song.data) { // profilens egna låtar (Song)
    songStop();
    song.data = songLoad();
    song.pen = { drums: null, chords: null };
    song.edit = { kind: 'drums', id: null, brush: 0 };
    if (songOpen()) songRender();
    songSync();
  }
  pupilRender();
  if (typeof buildStartPresets === 'function') buildStartPresets();
  log(p ? `Profil: ${p.name}` : 'Ingen profil vald');
}

// ---------- Skapa, ändra, kopiera, ta bort ----------
function pupilCreate(name, opts = {}) {
  const list = pupilStore();
  const base = { name: name.trim().slice(0, 40) || 'Profil', color: PUPIL_COLORS[list.length % PUPIL_COLORS.length],
    icon: 'pointer', emoji: '', note: '', created: new Date().toISOString(), used: '', ...pupilCapture(), ...opts };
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
  try { // rutornas ljud i profilens presets
    for (const x of JSON.parse(pre || '[]')) micLoad(padSetKey(x.name, id)).then((v) => v && micSave(padSetKey(x.name, p.id), v));
  } catch { /* inga presets */ }
  const cal = localStorage.getItem(`${FACE_CAL_KEY}:${id}`);
  if (cal) localStorage.setItem(`${FACE_CAL_KEY}:${p.id}`, cal);
  return p;
}
function pupilRemove(id) {
  if (id === pupilId()) pupilSwitch('');
  pupilSave(pupilStore().filter((p) => p.id !== id));
  try { for (const x of JSON.parse(localStorage.getItem(`${USER_PRESETS_KEY}:${id}`) || '[]')) padSetDelete(x.name, id); } catch { /* inga presets */ }
  localStorage.removeItem(`${USER_PRESETS_KEY}:${id}`);
  localStorage.removeItem(`${USER_PRESET_ACTIVE_KEY}:${id}`);
  localStorage.removeItem(`${SONG_KEY}:${id}`);
  localStorage.removeItem(`${FACE_CAL_KEY}:${id}`);
}

// ---------- Fil: exportera och importera (med profilernas presets) ----------
async function pupilExportData(ids) {
  if (pupilId()) pupilFlush();
  const profiles = [];
  for (const p of pupilStore().filter((q) => !ids || ids.includes(q.id))) {
    let presets = [];
    try { presets = JSON.parse(localStorage.getItem(`${USER_PRESETS_KEY}:${p.id}`)) || []; } catch {}
    if (Array.isArray(presets)) { // med rutornas ljud
      const out = [];
      for (const x of presets) { const samples = await padSetPack(x.name, p.id); out.push(samples ? { ...x, samples } : x); }
      presets = out;
    }
    let song = null;
    try { song = JSON.parse(localStorage.getItem(`${SONG_KEY}:${p.id}`)); } catch {}
    profiles.push({ ...p, presets: Array.isArray(presets) ? presets : [], song });
  }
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
  const control = PUPIL_TYPES[raw.control] ? raw.control : null;
  const controls = {};
  if (pupilIsObj(raw.controls)) {
    for (const t of Object.keys(PUPIL_TYPES)) {
      if (!pupilIsObj(raw.controls[t])) continue;
      controls[t] = {};
      for (const k of pupilTypeKeys(t)) {
        const v = raw.controls[t][k];
        if (typeof v === 'boolean' || (typeof v === 'string' && v.length < 20000)) controls[t][k] = v;
      }
    }
  }
  const presets = (Array.isArray(raw.presets) ? raw.presets : [])
    .filter((x) => pupilIsObj(x) && typeof x.name === 'string' && x.name && pupilIsObj(x.data))
    .slice(0, 200).map((x) => ({ name: x.name.slice(0, 40), saved: typeof x.saved === 'string' ? x.saved : '', data: x.data, samples: x.samples }));
  return {
    name: raw.name.trim().slice(0, 40) || 'Profil',
    color: PUPIL_COLORS.includes(raw.color) ? raw.color : PUPIL_COLORS[0],
    icon: PUPIL_ICONS.includes(raw.icon) ? raw.icon : 'pointer',
    emoji: pupilEmojiClean(raw.emoji),
    note: typeof raw.note === 'string' ? raw.note.slice(0, 300) : '',
    level: raw.level === 'advanced' ? 'advanced' : 'simple',
    settings, controls, control, presets,
    song: pupilIsObj(raw.song) && Array.isArray(raw.song.patterns) ? raw.song : null, // (songLoad rensar innehållet vid inläsning)
  };
}
async function pupilImport(text) {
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
    for (const x of presets) { // rutornas ljud ur filen
      const { samples } = x;
      delete x.samples;
      const idx = samples ? await padSetUnpack(x.name, p.id, samples) : [];
      if (idx.length) x.data.padSamples = idx;
      else delete x.data.padSamples; // utan ljud i filen behåller presetet rutornas nuvarande
    }
    if (presets.length) localStorage.setItem(`${USER_PRESETS_KEY}:${p.id}`, JSON.stringify(presets));
    if (sg) localStorage.setItem(`${SONG_KEY}:${p.id}`, JSON.stringify(sg));
    n++;
  }
  pupilSave(list);
  return n;
}

// ---------- Gränssnitt ----------
const pupilIcon = (p) => `<span class="pupil-sym" style="--c:${p.color}">${pupilEmojiClean(p.emoji) ? `<span class="pupil-emoji" aria-hidden="true">${esc(p.emoji)}</span>` : settingsIcon(p.icon)}</span>`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pupilWhen = (iso) => (iso ? new Date(iso).toLocaleDateString(document.documentElement.lang === 'en' ? 'en-GB' : 'sv-SE') : '');

function pupilRender() {
  if (typeof syncControlBtn === 'function') syncControlBtn();
  const list = pupilStore();
  const cur = pupilId();
  // Raden i Profil/preset
  const box = $('pupil-list');
  if (box) {
    box.innerHTML = '';
    if (!list.length) box.innerHTML = '<p class="up-empty">Inga profiler än. Ställ in hur man spelar (Styrning och Visning) och tryck Spara profil.</p>';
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
  // Rubriken på Profil/preset visar vems de är
  const h = $('up-owner');
  if (h) {
    const c = pupilCur();
    h.hidden = !list.length && !c;
    h.classList.toggle('none', !c);
    h.innerHTML = c
      ? `${pupilIcon(c)}<span>${esc(t('Presets för'))} <b translate="no">${esc(c.name)}</b>. ${esc(t('Presets och Song-låtar hör bara till den här profilen och syns inte hos andra profiler.'))}</span>`
      : `<span>${esc(t('Ingen profil vald: presetsen här hör inte till någon profil.'))}</span>`;
  }
  const sp = $('start-presets-title');
  if (sp) {
    const c = pupilCur();
    sp.textContent = c ? `${t('Presets för')} ${c.name}` : t('Sparade presets');
    sp.setAttribute('translate', c ? 'no' : 'yes');
  }
  const sb = $('up-save-open');
  if (sb) { const c = pupilCur(); sb.textContent = c ? `${t('Spara för')} ${c.name} …` : t('Spara nuvarande inställningar …'); sb.setAttribute('translate', c ? 'no' : 'yes'); }
  if ($('pupil-auto')) $('pupil-auto').checked = pupilAuto();
  // Styrsätt för den valda profilen
  const ct = $('pupil-control');
  if (ct) {
    const c = pupilCur();
    ct.hidden = !c;
    const bx = $('pupil-control-btns');
    bx.innerHTML = '';
    if (c) {
      for (const [type, [icon, name]] of Object.entries(PUPIL_TYPE_INFO)) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pupil-type';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(c.control === type));
        b.classList.toggle('on', c.control === type);
        b.innerHTML = `${settingsIcon(icon)}<span>${esc(t(name))}</span>`;
        b.addEventListener('click', () => pupilSetControl(type));
        bx.append(b);
      }
    }
  }
  // Chippen i sidhuvudet
  const chip = $('pupil-btn');
  if (chip) {
    const c = pupilCur();
    chip.hidden = !list.length;
    chip.innerHTML = c ? `${pupilIcon(c)}<span translate="no">${esc(c.name)}</span>` : `<span>${esc(t('Ingen profil'))}</span>`;
    chip.title = t('Byt profil');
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

async function pupilDownload(ids, name) {
  const blob = new Blob([JSON.stringify(await pupilExportData(ids), null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `hover-pads-${(name || 'profiler').replace(/[^\p{L}\p{N}]+/gu, '-')}.json`;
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
  let icon = p.icon, color = p.color, emoji = pupilEmojiClean(p.emoji);
  const own = $('pupil-edit-emoji');
  own.value = emoji && !PUPIL_EMOJI.includes(emoji) ? emoji : '';
  const draw = () => {
    $('pupil-edit-icons').innerHTML = PUPIL_ICONS.map((i) => `<button type="button" class="pupil-opt${!emoji && i === icon ? ' on' : ''}" data-i="${i}" aria-pressed="${!emoji && i === icon}" aria-label="${i}">${settingsIcon(i)}</button>`).join('');
    $('pupil-edit-emojis').innerHTML = PUPIL_EMOJI.map((e) => `<button type="button" class="pupil-opt pupil-em${e === emoji ? ' on' : ''}" data-e="${e}" aria-pressed="${e === emoji}">${e}</button>`).join('');
    $('pupil-edit-colors').innerHTML = PUPIL_COLORS.map((c) => `<button type="button" class="pupil-opt pupil-col${c === color ? ' on' : ''}" data-c="${c}" aria-pressed="${c === color}" aria-label="${c}" style="--c:${c}"></button>`).join('');
  };
  draw();
  dlg.onclick = (e) => {
    const b = e.target.closest('.pupil-opt');
    if (!b) return;
    if (b.dataset.e) { emoji = b.dataset.e; own.value = ''; } else if (b.dataset.i) { icon = b.dataset.i; emoji = ''; own.value = ''; } else color = b.dataset.c;
    draw();
  };
  own.oninput = () => { emoji = pupilEmojiClean(own.value); draw(); };
  $('pupil-edit-form').onsubmit = (e) => {
    e.preventDefault();
    const list = pupilStore();
    const name = $('pupil-edit-name').value.trim().slice(0, 40);
    if (!name) return;
    const others = list.filter((q) => q.id !== id);
    pupilUpdate(id, { name: pupilUniqueName(name, others), icon, emoji, color, note: $('pupil-edit-note').value.trim().slice(0, 300) });
    dlg.close();
    pupilRender();
  };
  $('pupil-edit-cancel').onclick = () => dlg.close();
  dlg.showModal();
  $('pupil-edit-name').focus();
}

// Byte av profil från sidhuvudet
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
    b.innerHTML = p ? `${pupilIcon(p)}<span translate="no">${esc(p.name)}</span>` : `<span>${esc(t('Ingen profil'))}</span>`;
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
    const n = await pupilImport(await f.text());
    log(n < 0 ? 'Filen är inte en fil med profiler' : `Importerade ${n} profiler`);
    pupilRender();
  });
  $('pupil-btn').addEventListener('click', pupilPick);
  $('pupil-pick-close').addEventListener('click', () => $('pupil-pick').close());
  ui.appLevel.addEventListener('change', pupilAutosave);
  pupilRender();
}

// Profil från en färdig styrning: dess inställningar ovanpå grundvärdena, och styrsättet den hör till
function pupilTemplate(i) {
  const a = ACCESS_PROFILES[Number(i)];
  if (!a) return {};
  const cur = pupilCapture();
  const type = a.set && a.set.scanMode && a.set.scanMode !== 'off' ? 'switch' : a.icon === 'eye' ? 'eyes' : 'mouse';
  const settings = { ...cur.settings };
  for (const k of pupilCommonKeys()) if (k in a.set) settings[k] = a.set[k];
  const grp = pupilTypeDefaults(type);
  for (const k of pupilTypeKeys(type)) if (k in a.set) grp[k] = a.set[k];
  return { settings, controls: { [type]: grp }, control: type, icon: PUPIL_ICONS.includes(a.icon) ? a.icon : 'pointer' };
}
