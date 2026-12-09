// Flikar, formationer och mellanrum.

// ---------- Flikar ----------
function showTab(tab) {
  closeChordPicker();
  if (typeof closeQuick === 'function') closeQuick();
  resetHover();
  allPads().forEach(release);
  arpReset();
  // (stegsequencerns slingor fortsätter: man ska kunna spela till dem på en annan sida)
  // Inspelning pågår eller inspelningsläget är på: avsluta när man lämnar sidan
  if (typeof micActive === 'function' && micActive()) micStop();
  if (tab !== 'notes' && typeof padRec !== 'undefined' && padRec.on) padRecSetMode(false);
  document.body.dataset.tab = tab;
  if (tab === 'notes' || tab === 'chords') useSoundSlot(tab); // var sitt ljud (js/sound.js)
  syncSoundSelect(); // trumseten finns i listan Ljud bara på sidan Toner
  if (tab === 'settings') {
    setLocked(false);
    // Tangenterna under Hjälpmedel → Tangentbord visas för sidan man senast spelade på
    if (typeof renderPadKeys === 'function' && ui.keyPage.value !== soundSlot) {
      ui.keyPage.value = soundSlot;
      syncSegments();
      renderPadKeys();
    }
  }
  document.querySelectorAll('#tabs button[data-tab]').forEach((b) =>
    b.classList.toggle('on', b.dataset.tab === tab)
  );
  localStorage.setItem('hoverPadsTab', tab);
  if (tab !== 'settings') localStorage.setItem('hoverPadsPlayTab', tab); // senaste spelsidan
  if (tab === 'notes' || tab === 'chords') localStorage.setItem('hoverPadsPadsTab', tab); // senaste av Toner och Ackord (för att prova i Inställningar)
  layoutPads();
  xyShow(tab === 'xy');
  renderSeq(); // Toner och Ackord har var sitt mönster
  if (typeof gpSyncMark === 'function') gpSyncMark(); // joystickens markering
  if (typeof faceTryHint === 'function') faceTryHint(); // Ansikte: vilken sida rutorna spelar på när man provar i Inställningar
}

// ---------- Om-rutan ----------
function setupAbout() {
  const dlg = $('about');
  $('about-btn').addEventListener('click', () => {
    allPads().forEach(release);
    dlg.showModal();
  });
  // Klick utanför rutan stänger den
  dlg.addEventListener('click', (e) => {
    const r = dlg.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) dlg.close();
  });
  $('about-erase').addEventListener('click', () => resetApp(true));
  $('app-erase').addEventListener('click', () => resetApp(true));
  $('app-reset').addEventListener('click', () => resetApp(false));
}

// Återställ appen (Inställningar, längst ned) och Radera sparade uppgifter (Om, och Inställningar).
//  all = false: inställningarna tillbaka som vid första besöket (Enkel version), men Mina presets,
//    inspelningarna och rutornas ljudfiler, och språket, finns kvar.
//  all = true: allt appen sparat raderas (inställningar, presets, ackord, flikar, språk, inspelningar).
// Cachen med appens filer får ligga kvar, så att appen fortfarande fungerar utan internet.
const RESET_KEEP = ['hoverPadsUserPresets', 'hoverPadsLang', 'hoverPadsProfiles'];
// (elevprofilernas presets finns kvar, men ingen profil är vald efter Återställ)
const keepOnReset = (k) => RESET_KEEP.includes(k) || k.startsWith('hoverPadsUserPresets:') || k.startsWith('hoverPadsSong:') || k.startsWith('hoverPadsFaceCal:');
async function resetApp(all) {
  const ok = await askConfirm(t(all
    ? 'Radera alla inställningar, presets, egna ackord och inspelningar på den här enheten? Det går inte att ångra.'
    : 'Återställa alla inställningar till som när appen öppnades första gången? Mina presets och inspelningarna finns kvar.'),
  t(all ? 'Radera allt' : 'Återställ'));
  if (!ok) return;
  if (micActive()) micStop();
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('hoverPads') || k === 'midiOut')
      .filter((k) => all || !keepOnReset(k))
      .forEach((k) => localStorage.removeItem(k));
    // (presets finns kvar, så appen ser inte ut som ny: välj den enkla versionen som vid första besöket)
    if (!all) localStorage.setItem('hoverPadsLevel', 'simple');
  } catch { /* ingen lagring */ }
  if (all) await micEraseAll(); // inspelningarna och rutornas ljudfiler (js/micrec.js)
  location.replace(`${location.pathname}?lang=${LANG}`); // behåll språket som visas nu
}

// ---------- Underflikar i Inställningar ----------
function showSettingsPanel(panel) {
  if (['access', 'keys'].includes(panel)) panel = 'control'; // gamla flikar (Tillgänglighet och Alt. styrning är nu Styrning och Visning)
  if (['notes', 'chords', 'surfaces'].includes(panel)) panel = 'play'; // gamla flikar (Spelytor ligger nu under Instrument)
  if (![...document.querySelectorAll('#settings .panel')].some((p) => p.dataset.panel === panel)) panel = 'play'; // (ingen väljare: ett skadat värde kan inte krascha)
  if (panel === 'io' && simpleApp()) panel = 'play'; // Ut, MIDI & OSC finns inte i den enkla versionen
  document.querySelectorAll('#settings-nav button').forEach((b) =>
    b.classList.toggle('on', b.dataset.panel === panel));
  document.querySelectorAll('#settings .panel').forEach((p) =>
    p.classList.toggle('on', p.dataset.panel === panel));
  localStorage.setItem('hoverPadsSettingsTab', panel);
}

// Styrning: en undermeny (Snabbval, Blick & mus, Kontakt, Tangentbord, Joystick, Ansikte) visar en sak i taget
const CONTROL_SUBS = ['quick', 'mouse', 'switch', 'keys', 'gamepad', 'face', 'links'];
function showControlSub(sub) {
  if (!CONTROL_SUBS.includes(sub)) sub = 'quick';
  document.querySelectorAll('#control-nav button').forEach((b) => {
    b.classList.toggle('on', b.dataset.sub === sub);
    b.setAttribute('aria-selected', b.dataset.sub === sub);
  });
  // Kopplingarna visas direkt under Ansikte och Joystick (där man behöver dem) och i sin egen flik
  const links = document.getElementById('links-set');
  const host = document.querySelector(`#settings .control-sub[data-sub="${sub === 'face' || sub === 'gamepad' ? sub : 'links'}"]`);
  if (links && host && links.parentNode !== host) host.appendChild(links);
  document.querySelectorAll('#settings .control-sub').forEach((s) => { s.hidden = s.dataset.sub !== sub; });
  try { localStorage.setItem('hoverPadsControlSub', sub); } catch { /* ingen lagring */ }
}
function setupControlNav() {
  document.querySelectorAll('#control-nav button').forEach((b) => b.addEventListener('click', () => showControlSub(b.dataset.sub)));
  showControlSub(localStorage.getItem('hoverPadsControlSub') || 'quick');
}

// ---------- Formation (layout.js räknar ut positionerna) ----------
// Rutnätet med mellanrummet gap (px): antal kolumner och rutornas bredd.
function gridFit(container, n, gap) {
  const cs = getComputedStyle(container);
  const W = container.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  if (FIXED_SCREEN) {
    // Fast skärm: välj det kolumnantal som ger störst rutor på den yta som finns
    const H = container.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    let best = 1;
    let bestSide = 0;
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      const side = Math.min((W - (cols - 1) * gap) / cols, (H - (rows - 1) * gap) / rows);
      if (side > bestSide + 0.5) { bestSide = side; best = cols; }
    }
    return { cols: best, size: Math.max(0, bestSide) };
  }
  const wanted = n <= 4 ? n : n <= 8 ? Math.ceil(n / 2) : n <= 16 ? 4 : n <= 24 ? 6 : 8;
  // Men aldrig så många att rutorna blir smalare än ca 60 px med valt mellanrum
  const cols = Math.max(1, Math.min(wanted, Math.floor((W + gap) / (60 + gap))));
  return { cols, size: Math.max(0, (W - (cols - 1) * gap) / cols) };
}

// Mellanrummet anges i procent av rutornas storlek. Rutorna krymper när mellanrummet växer,
// så rätt mellanrum i px (gap = andel × storlek) letas fram med halvering.
function solveGap(sizeFor, max) {
  const share = Number(ui.padSpace.value) / 100;
  if (!(share > 0)) return 0;
  let lo = 0;
  let hi = max;
  for (let k = 0; k < 24; k++) {
    const mid = (lo + hi) / 2;
    if (share * sizeFor(mid) > mid) lo = mid; else hi = mid;
  }
  return lo;
}

// Knappar med en liten bild per formation; valet sparas i det dolda fältet #formation.
function buildFormationButtons() {
  const box = $('formation-buttons');
  const valid = ui.formation.value in FORMATIONS;
  if (!valid) ui.formation.value = 'grid';
  Object.entries(FORMATIONS).forEach(([value, text]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'formation-btn';
    b.dataset.value = value;
    b.setAttribute('role', 'radio');
    b.innerHTML = `${FORMATION_ICONS[value]}<span>${text}</span>`;
    b.addEventListener('click', () => {
      if (ui.formation.value === value) return;
      ui.formation.value = value;
      ui.formation.dispatchEvent(new Event('change')); // sparar och placerar om
      syncFormationButtons();
    });
    box.append(b);
  });
  syncFormationButtons();
}

// Knappar med symbol per spelsätt; värdet ligger i den dolda listan #play-mode.
function buildPlayModeButtons() {
  const box = $('play-mode-buttons');
  Object.entries(PLAY_MODES).forEach(([value, m]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'formation-btn mode-btn';
    b.dataset.value = value;
    b.setAttribute('role', 'radio');
    b.title = m.desc;
    b.innerHTML = `${m.icon}<span>${m.name}</span>`;
    b.addEventListener('click', () => {
      if (ui.playMode.value === value) return;
      ui.playMode.value = value;
      ui.playMode.dispatchEvent(new Event('input')); // tillgänglighet m.m.
      ui.playMode.dispatchEvent(new Event('change')); // sparar
    });
    box.append(b);
  });
  syncPlayModeButtons();
}

// Anropas också när spelsättet ändras på annat sätt (profiler, presets, uppstart)
function syncPlayModeButtons() {
  if (!(ui.playMode.value in PLAY_MODES)) ui.playMode.value = 'hold';
  document.querySelectorAll('#play-mode-buttons .mode-btn').forEach((b) => {
    const on = b.dataset.value === ui.playMode.value;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on);
  });
  $('play-mode-desc').textContent = PLAY_MODES[ui.playMode.value].desc;
}

function syncFormationButtons() {
  document.querySelectorAll('#formation-buttons .formation-btn').forEach((b) => {
    const on = b.dataset.value === ui.formation.value;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on);
  });
}

function formationOpts() {
  return {
    stringLength: Number(ui.stringLength.value) / 100,
    ringSpace: Number(ui.ringSpace.value) / 100,
    ringHole: Number(ui.ringHole.value) / 100,
    hexOrder: ui.hexOrder.value,
    stringDir: ui.stringDir.value,
  };
}

// Visar värdena bredvid reglagen och placerar om
function applyFormationOpts() {
  $('string-length-value').textContent = `${ui.stringLength.value} %`;
  $('ring-gap-value').textContent = `${ui.ringSpace.value} %`;
  $('ring-hole-value').textContent = `${ui.ringHole.value} %`;
  layoutPads();
}

function layoutPads() {
  const f = ui.formation.value;
  document.body.dataset.formation = f; // styr vilka formationsreglage som syns
  syncScan(); // stegningen följer flik och antal rutor
  ui.pads.dataset.formation = f;
  ui.chordPads.dataset.formation = f;

  const tab = document.body.dataset.tab;
  const container = tab === 'notes' ? ui.pads : tab === 'chords' ? ui.chordPads : null;
  if (!container) return; // fliken Inställningar: inget att placera
  const pads = container === ui.pads ? notePads : chordPads;
  ui.pads.dataset.dir = ui.chordPads.dataset.dir = ui.stringDir.value; // strängarnas riktning (CSS)
  if (!pads.length) return; // vid uppstart finns inga rutor än
  pads.forEach((p) => {
    p.el.removeAttribute('style');
    if (p.chord) paintChordPad(p); // färgen ligger också i style
  });

  if (f === 'grid') {
    container.style.height = '';
    const n = pads.length;
    const gap = solveGap((g) => gridFit(container, n, g).size, container.clientWidth);
    container.style.setProperty('--pad-gap', `${gap.toFixed(1)}px`);
    container.style.gridTemplateColumns = `repeat(${gridFit(container, n, gap).cols}, 1fr)`;
    return;
  }

  let height;
  if (FIXED_SCREEN) {
    // Fast skärm: ytan får den höjd som blir över (CSS flex), ingen scroll
    container.style.height = '';
    height = container.clientHeight;
  } else {
    // Fyll höjden ner till sidfoten
    const top = container.getBoundingClientRect().top + window.scrollY;
    const footer = document.querySelector('footer').offsetHeight;
    height = Math.max(360, window.innerHeight - top - footer - 8);
    container.style.height = `${height}px`;
  }
  container.style.gridTemplateColumns = '';

  const cs = getComputedStyle(container);
  const left = parseFloat(cs.paddingLeft);
  const topPad = parseFloat(cs.paddingTop);
  const W = container.clientWidth - left - parseFloat(cs.paddingRight);
  const H = height - topPad - parseFloat(cs.paddingBottom);
  const opts = formationOpts();
  const layout = (g) => LAYOUTS[f](pads.length, W, H, g, opts);
  // Rutans storlek = den kortaste sidan (bollens diameter, strängens bredd)
  const gap = f === 'ring' ? 0 : solveGap((g) => { const r = layout(g)[0]; return Math.min(r.w, r.h); }, Math.max(W, H));
  const rects = layout(gap);
  pads.forEach((p, i) => {
    const r = rects[i];
    Object.assign(p.el.style, {
      left: `${left + r.x}px`,
      top: `${topPad + r.y}px`,
      width: `${r.w}px`,
      height: `${r.h}px`,
      fontSize: `${Math.max(11, r.font)}px`,
    });
    // Trumnamn ("Bastrumma") är längre än tonnamn ("C4"): krymp texten tills namnet ryms
    if (p.drum) {
      let fs = Math.max(11, r.font);
      while (fs > 10 && p.el.scrollWidth > p.el.clientWidth) {
        fs *= 0.9;
        p.el.style.fontSize = `${fs}px`;
      }
    }
    if (r.clip) {
      // Formen (t.ex. en ringsektor) – klippningen styr också var man träffar rutan
      p.el.style.clipPath = r.clip;
      p.el.style.webkitClipPath = r.clip;
    }
    if (r.label) {
      // Flytta texten till punkten label genom att lägga padding på rätt sidor
      const { x, y } = r.label;
      p.el.style.padding = `${Math.max(0, 2 * y - r.h)}px ${Math.max(0, r.w - 2 * x)}px `
        + `${Math.max(0, r.h - 2 * y)}px ${Math.max(0, 2 * x - r.w)}px`;
    }
  });
  // Viloplatsen i mitten av ringen markeras med en svag cirkel
  if (rects.hole) {
    container.style.setProperty('--hole-x', `${left + rects.hole.x}px`);
    container.style.setProperty('--hole-y', `${topPad + rects.hole.y}px`);
    container.style.setProperty('--hole-r', `${rects.hole.r}px`);
  }
}

// Tomrum mellan rutorna – där kan musen röra sig utan att något spelas.
// Reglaget är logaritmiskt: läge 0 = inget mellanrum, 1–100 = 1–300 % (varje steg lika stor ökning i procent).
const GAP_MAX = 300;
function gapFromSlider(p) {
  if (p <= 0) return 0;
  const v = Math.pow(GAP_MAX, (p - 1) / 99);
  const r = v < 20 ? 1 : v < 100 ? 5 : 10; // jämna tal
  return Math.min(GAP_MAX, Math.max(1, Math.round(v / r) * r));
}
const sliderFromGap = (v) => (v <= 0 ? 0 : Math.round(1 + (99 * Math.log(Math.max(1, v))) / Math.log(GAP_MAX)));

function setupGapSlider() {
  const slider = $('pad-space-slider');
  const set = (type) => {
    const v = gapFromSlider(Number(slider.value));
    if (type === 'input' && String(v) === ui.padSpace.value) return;
    ui.padSpace.value = v;
    ui.padSpace.dispatchEvent(new Event(type, { bubbles: true })); // input: rita om, change: spara
  };
  slider.addEventListener('input', () => set('input'));
  slider.addEventListener('change', () => set('change'));
}

function applyGap() {
  const v = Number(ui.padSpace.value);
  const slider = $('pad-space-slider');
  if (gapFromSlider(Number(slider.value)) !== v) slider.value = sliderFromGap(v);
  slider.setAttribute('aria-valuetext', `${v} %`);
  $('gap-value').textContent = `${v} %`;
  layoutPads();
}

// ---------- Enkel eller avancerad version ----------
// Enkel: ingen stegsequencer (knappen, raden och inställningarna) och ingen MIDI-status uppe till höger.
// Allt annat är som vanligt. Valet sparas för sig (inte i Mina presets): det gäller appen, inte ljudet.
const APP_LEVEL_DESC = {
  simple: 'Utan stegsequencer, MIDI och OSC, Skruva själv, Läge på rutan och de finaste reglagen. Passar när man bara vill spela.',
  advanced: 'Allt: stegsequencer, MIDI och OSC, Skruva själv och alla inställningar.',
};
const simpleApp = () => ui.appLevel.value === 'simple';
let appLevelReady = false; // (refreshAccess anropar applyAppLevel redan innan det sparade valet lästs in)

function applyAppLevel() {
  if (!appLevelReady) return;
  const simple = simpleApp();
  document.body.dataset.level = simple ? 'simple' : 'advanced';
  $('app-level-desc').textContent = t(APP_LEVEL_DESC[simple ? 'simple' : 'advanced']);
  // Sequencern stängs av (och slingorna stoppas) i den enkla versionen, även efter ett laddat preset
  if (simple && ui.seqOn.checked) {
    ui.seqOn.checked = false;
    ui.seqOn.dispatchEvent(new Event('change'));
    if (quick.open === 'seq') closeQuick();
  }
  // Effektplattan och line-in finns bara i den avancerade versionen (ljudet går då förbi plattan)
  if (typeof fxPadSync === 'function') {
    if (simple && ui.lineIn.checked) { ui.lineIn.checked = false; ui.lineIn.dispatchEvent(new Event('change')); }
    if (simple && quick.open === 'fxpad') closeQuick();
    fxPadSync();
  }
  // Fler skalor och arpeggiomönster finns bara i den avancerade versionen (enkel: Dur, Moll, Pentatonisk; Upp, Ner, Strum).
  // Ett val som göms byts mot det första.
  for (const sel of [ui.scale, ui.arpPattern]) {
    [...sel.options].forEach((o, i) => {
      if (!('adv' in o.dataset)) return;
      o.hidden = simple;
      o.disabled = simple;
      const b = sel.segBox?.children[i];
      if (b) b.hidden = simple;
    });
    if (simple && sel.selectedOptions[0] && 'adv' in sel.selectedOptions[0].dataset) {
      sel.value = sel.options[0].value;
      sel.dispatchEvent(new Event('change'));
      if (sel.segBox) syncSegment(sel);
    }
  }
  if (typeof ballSync === 'function') ballSync(); // bollen finns bara i den avancerade versionen (js/ball.js)
  if (!simple) return;
  if (quick.open === 'fx' || quick.open === 'ball') closeQuick(); // Effekter-knappen finns bara i den avancerade versionen
  // Spela in (Toner och XY) finns bara i den avancerade versionen: pågående inspelning och inspelningsläget avslutas
  if (typeof padRec !== 'undefined' && (padRec.on || padRec.pad)) { if (padRec.pad) micStop(); padRecSetMode(false); }
  if (typeof xyRecording === 'function' && xyRecording()) xyRecStop();
  // Klangen Inspelning på XY (inspelningens vågform) finns inte heller: tillbaka till Sinus
  if (ui.xySound.value === 'rec') {
    ui.xySound.value = 'sine';
    ui.xySound.dispatchEvent(new Event('change'));
    if (ui.xySound.segBox) syncSegment(ui.xySound);
  }
  if (typeof songOff === 'function') songOff(); // Song finns bara i den avancerade versionen
  // Slumpad voicing visas inte i den enkla versionen och slås av
  if (ui.chordRandom.checked) {
    ui.chordRandom.checked = false;
    ui.chordRandom.dispatchEvent(new Event('change'));
  }
  // Voicing-läget för ackorden visas inte i den enkla versionen
  if (ui.chordAdvanced.checked) {
    ui.chordAdvanced.checked = false;
    ui.chordAdvanced.dispatchEvent(new Event('change'));
  }
  // Utgångarna går inte att nå i den enkla versionen, så ljudet måste vara på
  if (!ui.outAudio.checked) {
    ui.outAudio.checked = true;
    ui.outAudio.dispatchEvent(new Event('change'));
  }
  if (document.querySelector('#settings-nav button.on')?.dataset.panel === 'io') showSettingsPanel('play');
}

// Vilka knappar som syns i spelraden (Inställningar → Visning → Knappar på spelytan)
const PLAY_BUTTONS = { fxpad: 'btnShowFxpad', song: 'btnShowSong', seq: 'btnShowSeq', fx: 'btnShowFx', arp: 'btnShowArp', ball: 'btnShowBall', pos: 'btnShowPos' };
function syncPlayButtons() {
  for (const [name, key] of Object.entries(PLAY_BUTTONS)) {
    document.body.classList.toggle(`hide-b-${name}`, !ui[key].checked);
    if (!ui[key].checked && typeof quick !== 'undefined' && quick.open === name) closeQuick();
  }
}

function setupAppLevel() {
  const saved = localStorage.getItem('hoverPadsLevel');
  if (saved === 'simple' || saved === 'advanced') ui.appLevel.value = saved;
  else {
    // Första gången: Enkel. Den som använt appen innan valet sparades behåller Avancerad, som förut.
    ui.appLevel.value = FIRST_VISIT ? 'simple' : 'advanced';
    try { localStorage.setItem('hoverPadsLevel', ui.appLevel.value); } catch {}
  }
  segmentSelect(ui.appLevel, 'seg-level', {
    simple: '<rect x="5" y="5" width="14" height="14" rx="3.5"/>',
    advanced: document.querySelector('#tabs [data-tab="settings"] svg')?.innerHTML || '',
  });
  appLevelReady = true;
  Object.values(PLAY_BUTTONS).forEach((k) => ui[k].addEventListener('change', syncPlayButtons));
  syncPlayButtons();
  ui.appLevel.addEventListener('change', () => {
    localStorage.setItem('hoverPadsLevel', ui.appLevel.value);
    applyAppLevel();
    log(t(simpleApp() ? 'Enkel version' : 'Avancerad version'));
  });
  applyAppLevel();
}
