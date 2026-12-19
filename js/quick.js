// Snabbknappar i spelraden: Formation (sidorna Toner och Ackord) och Tonart (Toner och Ackord).
// Ett tryck öppnar en liten ruta med valen. Det är samma inställningar som under Inställningar → Instrument.
// Arp- och Sekv-knapparna öppnar samma ruta med arpeggiatorns/sequencerns inställningar när de slås på
// (js/arp.js, js/seq.js): då flyttas själva inställningsrutan (#arp-set, #seq-set) dit, och tillbaka
// när rutan stängs.
// Effekter-knappen (Toner och Ackord) öppnar ljudets effekter och, under dem, Läge på rutan (var på rutan pekaren är styr ljudet).
// Tonarten gäller hela instrumentet: ackorden flyttas med till den nya tonarten (transponeras),
// oavsett vilken spelsida man byter på.

// Styrning-knappen (alla sidor): välj hur du spelar. Under en profil byter den profilens styrsätt (med profilens egna
// inställningar för det); utan profil läggs en färdig styrning ur Inställningar → Styrning → Snabbval på.
// Verktyg-menyn samlar de mindre vanliga knapparna (sequencer, Song, effektplatta, boll, läge på rutan, inspelning)
// i en ruta, så att spelraden inte blir flera rader hög. Finns det bara en verktygsknapp på sidan syns den som vanligt.

const quick = { open: '', ctlSub: '' };

function setupQuick() {
  $('quick-formation').addEventListener('click', () => toggleQuick('formation'));
  $('quick-key').addEventListener('click', () => toggleQuick('key'));
  $('quick-control').addEventListener('click', () => { quick.ctlSub = ''; toggleQuick('control'); });
  $('quick-face').addEventListener('click', () => { if (typeof face !== 'undefined') (face.on || face.busy ? faceStop() : faceStart()); });
  setupTools();
  $('fx-toggle').addEventListener('click', () => toggleQuick('fx')); // ljudets effekter (bara i den avancerade versionen)
  // Klick utanför eller Esc stänger
  document.addEventListener('pointerdown', (e) => {
    if (quick.open && !e.target.closest('#quick-pop, .quick-btn, #arp-toggle, #seq-toggle, #fxpad-toggle, #ball-toggle, #ball-layer, #seq-settings, #tools-pop')) closeQuick();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeQuick(); });
  // Vrids enheten medan rutan är öppen flyttas knapparna: rutan följer med (iPhone anger rätt storlek först en stund efter vridningen)
  let placeTimer = 0;
  const replace = () => {
    if (!quick.open) return;
    placeQuick();
    clearTimeout(placeTimer);
    placeTimer = setTimeout(() => quick.open && placeQuick(), 350);
  };
  addEventListener('resize', replace);
  addEventListener('orientationchange', replace);
  [ui.formation, ui.root, ui.scale].forEach((el) => el.addEventListener('change', syncQuick));
  syncQuick();
}

// Symbol framför en rad i snabbvalet (antal, oktav, mellanrum)
const quickRowIcon = (k) => segIconSvg(QUICK_ROW_ICONS[k]).replace('class="seg-icon"', 'class="seg-icon row-icon"');

const scaleName = () => ui.scale.selectedOptions[0]?.textContent.toLowerCase() || '';

// Knapparnas text följer inställningarna
function syncQuick() {
  const f = ui.formation.value;
  $('quick-formation').innerHTML = FORMATION_ICONS[f] || ''; // bara symbolen; namnet står i aria-label och title
  $('quick-formation').title = `Formation: ${FORMATIONS[f] || ''}`;
  $('quick-key').innerHTML = `${segIconSvg(SCALE_ICONS[ui.scale.value] || '')}<b>${NOTE_NAMES[Number(ui.root.value)]}</b><span>${scaleName()}</span>`;
  $('quick-formation').setAttribute('aria-label', `Formation: ${FORMATIONS[f] || ''}`);
  $('quick-key').setAttribute('aria-label', `Tonart: ${NOTE_NAMES[Number(ui.root.value)]} ${scaleName()}`);
  syncControlBtn();
  if (quick.open) renderQuick();
}

// ---------- Styrning ----------
const CTL_ORDER = ['mouse', 'eyes', 'switch', 'keys', 'face', 'gamepad'];
// Utan profil går styrsättet bara att räkna ut ur inställningarna (kvarlämnade ansiktskopplingar ger då "Ansikte"), så ett val i snabbrutan minns vi själva
const CTL_PICK_KEY = 'hoverPadsCtlPick';
const ctlPicked = () => { try { const v = localStorage.getItem(CTL_PICK_KEY); return CTL_ORDER.includes(v) ? v : ''; } catch { return ''; } };
const quickControlType = () => (typeof pupilCur === 'function' && pupilCur()?.control)
  || ctlPicked()
  || (typeof pupilInfer === 'function' ? pupilInfer(Object.fromEntries(pupilKeys().map((k) => [k, pupilVal(k)]))) : 'mouse');
const ctlShort = (type) => t(PUPIL_TYPE_INFO[type][1]).split(' ')[0];
const ctlProfiles = (type) => ACCESS_PROFILES.filter((p) => (type === 'switch' ? p.set.scanMode && p.set.scanMode !== 'off' : type === 'eyes' ? p.icon === 'eye' : type === 'mouse' ? p.icon === 'pointer' : false));

function syncControlBtn() {
  const b = $('quick-control');
  if (!b || typeof PUPIL_TYPE_INFO === 'undefined') return;
  const type = quickControlType();
  const info = PUPIL_TYPE_INFO[type] || PUPIL_TYPE_INFO.mouse;
  b.innerHTML = `${settingsIcon(info[0])}<span>${ctlShort(type in PUPIL_TYPE_INFO ? type : 'mouse')}</span>`;
  b.setAttribute('aria-label', `${t('Styrning')}: ${t(info[1])}`);
  syncFaceBtn(type === 'face');
}

// Ansikte-knappen syns bara när ansiktsstyrning är vald; den visar om kameran är på
function syncFaceBtn(show = quickControlType() === 'face') {
  const b = $('quick-face');
  if (!b) return;
  const on = typeof face !== 'undefined' && face.on;
  b.hidden = !show;
  b.innerHTML = `${settingsIcon('camera')}<span>${t('Ansikte')}</span>`;
  b.setAttribute('aria-pressed', String(!!on));
  b.setAttribute('aria-label', `${t('Ansikte')}: ${t(on ? 'Stäng av kameran' : 'Slå på kameran')}`);
  b.title = t(on ? 'Stäng av kameran' : 'Slå på kameran');
  b.disabled = $('face-toggle')?.disabled && !face.busy && !on;
}

function renderControlQuick(pop) {
  pop.setAttribute('aria-label', t('Styrning'));
  const prof = pupilCur();
  const cur = quickControlType();
  const sub = !prof && quick.ctlSub ? ctlProfiles(quick.ctlSub) : null;
  const typeBtns = CTL_ORDER.map((type) => `<button type="button" role="radio" aria-checked="${type === cur}" class="has-icon${
    type === cur ? ' on' : ''}" data-ctl="${type}">${settingsIcon(PUPIL_TYPE_INFO[type][0])}<span>${t(PUPIL_TYPE_INFO[type][1])}</span></button>`).join('');
  const subHtml = sub ? `<div class="quick-ctl-sub" role="group" aria-label="${t(PUPIL_TYPE_INFO[quick.ctlSub][1])}">${
    sub.map((p, i) => `<button type="button" data-ctl-prof="${ACCESS_PROFILES.indexOf(p)}"><strong>${p.name}</strong><small>${p.desc}</small></button>`).join('')}</div>` : '';
  pop.innerHTML = `<div class="quick-ctl" role="radiogroup" aria-label="${t('Styrning')}">${typeBtns}</div>${subHtml}
    <p class="hint">${prof ? `${t('Gäller')} ${esc2(prof.name)}. ${t('Varje styrsätt har sina egna inställningar i profilen.')}` : t('Färdiga styrningar. Finjustera under Inställningar → Styrning.')}</p>
    <button type="button" class="quick-more" data-ctl-more>${t('Fler inställningar …')}</button>`;
  pop.querySelectorAll('[data-ctl]').forEach((b) => b.addEventListener('click', () => pickControl(b.dataset.ctl)));
  pop.querySelectorAll('[data-ctl-prof]').forEach((b) => b.addEventListener('click', () => {
    applyProfile(ACCESS_PROFILES[Number(b.dataset.ctlProf)]);
    try { localStorage.setItem(CTL_PICK_KEY, quick.ctlSub); } catch { /* ingen lagring */ }
    syncControlBtn(); // Ansikte-knappen följer styrningen
    closeQuick();
  }));
  pop.querySelector('[data-ctl-more]').addEventListener('click', () => {
    closeQuick();
    showTab('settings'); showSettingsPanel('control');
  });
}
const esc2 = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function pickControl(type) {
  if (pupilCur()) { pupilSetControl(type); closeQuick(); syncControlBtn(); return; }
  try { localStorage.setItem(CTL_PICK_KEY, type); } catch { /* ingen lagring */ }
  syncControlBtn(); // Ansikte-knappen följer styrningen (syns bara när Ansikte är valt)
  if (type === 'keys') { ui.showKeys.checked = true; saveSettings(); refreshAccess(); log('Styrning: tangentbord'); closeQuick(); return; }
  if (type === 'face' || type === 'gamepad') { closeQuick(); showTab('settings'); showSettingsPanel('control'); showControlSub(type); return; }
  const list = ctlProfiles(type);
  if (list.length === 1) { applyProfile(list[0]); closeQuick(); return; }
  quick.ctlSub = quick.ctlSub === type ? '' : type; // flera färdiga val: visa dem
  renderQuick();
}

// ---------- Verktyg ----------
const TOOLS_SEL = '#tools-pop > button';
const toolsOpen = () => $('tools-btn').getAttribute('aria-expanded') === 'true';
function closeTools() {
  const pop = $('tools-pop');
  if (!pop.classList.contains('open')) return;
  pop.classList.remove('open');
  pop.inert = true;
  $('tools-btn').setAttribute('aria-expanded', 'false');
}
function openTools() {
  if (typeof closeQuick === 'function') closeQuick();
  allPads().forEach(release);
  const pop = $('tools-pop');
  pop.inert = false;
  pop.classList.add('open');
  $('tools-btn').setAttribute('aria-expanded', 'true');
  placeTools();
}
function placeTools() {
  const pop = $('tools-pop'), btn = $('tools-btn'), bar = $('play-bar');
  pop.style.top = `${btn.offsetTop + btn.offsetHeight + 6}px`;
  pop.style.left = `${Math.max(8, Math.min(btn.offsetLeft, bar.clientWidth - pop.offsetWidth - 8))}px`;
  pop.style.maxHeight = `${Math.max(160, innerHeight - btn.getBoundingClientRect().bottom - 16)}px`;
}

// Verktygen som syns på den här sidan (deras egna klasser avgör) – minst två: samlas i menyn, annars ligger de i raden
let toolsState = '';
function syncTools() {
  const pop = $('tools-pop'), btn = $('tools-btn');
  const tools = [...document.querySelectorAll(TOOLS_SEL)].filter((b) => getComputedStyle(b).display !== 'none');
  const menu = tools.length >= 2;
  const on = tools.filter((b) => b.getAttribute('aria-pressed') === 'true' && b.id !== 'pad-rec' && b.id !== 'xy-rec' && b.id !== 'pad-rec-del').length;
  const state = `${menu}|${on}`;
  if (state === toolsState) return;
  toolsState = state;
  pop.classList.toggle('menu', menu);
  if (!menu) { closeTools(); pop.inert = false; } else if (!pop.classList.contains('open')) pop.inert = true;
  btn.hidden = !menu;
  const c = btn.querySelector('.tools-count');
  c.hidden = !on;
  c.textContent = on;
  btn.classList.toggle('has-on', !!on);
}

function setupTools() {
  const btn = $('tools-btn'), pop = $('tools-pop');
  btn.addEventListener('click', () => (toolsOpen() ? closeTools() : openTools()));
  // Ett val i menyn gör sitt (slår på, öppnar inställningarna) och menyn stängs
  pop.addEventListener('click', (e) => { if (pop.classList.contains('menu') && e.target.closest('button')) setTimeout(closeTools, 0); });
  document.addEventListener('pointerdown', (e) => { if (toolsOpen() && !e.target.closest('#tools-pop, #tools-btn')) closeTools(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && toolsOpen()) { closeTools(); btn.focus(); } });
  addEventListener('resize', () => toolsOpen() && placeTools());
  // Följer sidan, versionen och knapparnas på/av
  let q = 0;
  const later = () => { cancelAnimationFrame(q); q = requestAnimationFrame(syncTools); };
  new MutationObserver(later).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-tab'] });
  new MutationObserver(later).observe(pop, { attributes: true, subtree: true, attributeFilter: ['hidden', 'aria-pressed', 'class'] });
  pop.inert = true;
  syncTools();
}

// Inställningsrutor som flyttas in i snabbrutan: knapp, fieldset och namn
const QUICK_SETS = {
  arp: { btn: 'arp-toggle', set: 'arp-set', name: 'Arpeggiator', close: 'Stäng arpens inställningar', title: 'Stäng (arpen fortsätter)' },
  seq: { btn: 'seq-toggle', set: 'seq-set', name: 'Stegsequencer', close: 'Stäng sequencerns inställningar', title: 'Stäng (sequencern fortsätter)' },
  fxpad: { btn: 'fxpad-toggle', set: 'fxpad-set', name: 'Effektplatta', close: 'Stäng effektplattan', title: 'Stäng (effekterna ligger kvar)' },
  fx: { btn: 'fx-toggle', set: ['pos-set', 'synth-fx'], name: 'Effekter', close: 'Stäng effekterna', title: 'Stäng' }, // (flera rutor: de flyttas in tillsammans)
  ball: { btn: 'ball-toggle', set: 'ball-set', name: 'Bollar', close: 'Stäng bollarnas inställningar', title: 'Stäng (bollarna fortsätter)' },
  xyfx: { btn: 'xy-fx-toggle', set: 'xy-fx', name: 'Effekter för XY', close: 'Stäng effekterna', title: 'Stäng' },
};
const quickBtn = (kind) => $(QUICK_SETS[kind]?.btn || `quick-${kind}`);
const quickBtns = () => document.querySelectorAll('.quick-btn, #arp-toggle, #seq-toggle, #fxpad-toggle, #ball-toggle');

function toggleQuick(kind) {
  if (quick.open === kind) { closeQuick(); return; }
  openQuick(kind);
}

function openQuick(kind) {
  if (quick.open === kind) return;
  allPads().forEach(release);
  if (typeof ballRetouch === 'function') ballRetouch(); // bollarna fortsätter spela (js/ball.js)
  closeTools();
  quick.open = kind;
  renderQuick();
  $('quick-pop').hidden = false;
  placeQuick();
  quickBtns().forEach((b) => b.setAttribute('aria-expanded', b === quickBtn(kind)));
}

function closeQuick() {
  if (!quick.open) return;
  quick.open = '';
  $('quick-pop').hidden = true;
  quickSetHome();
  quickBtns().forEach((b) => b.setAttribute('aria-expanded', 'false'));
}

// Inställningsrutorna (arp, sequencer, effekter …) tillbaka till sina platser under Inställningar → Instrument
let quickSetSpots = [];
function quickSetHome() {
  for (const spot of quickSetSpots) {
    const set = $(spot.data);
    if (set && $('quick-pop').contains(set)) spot.replaceWith(set);
  }
  quickSetSpots = [];
}

// Rutan hamnar under sin knapp, men aldrig utanför spelraden (och inte nedanför skärmen)
function placeQuick() {
  const pop = $('quick-pop');
  let btn = quickBtn(quick.open);
  if (btn.closest('#tools-pop.menu')) btn = $('tools-btn'); // verktyg i menyn: rutan hamnar under Verktyg-knappen
  const bar = $('play-bar');
  pop.style.top = `${btn.offsetTop + btn.offsetHeight + 6}px`;
  pop.style.left = `${Math.max(8, Math.min(btn.offsetLeft, bar.clientWidth - pop.offsetWidth - 8))}px`;
  pop.style.maxHeight = `${Math.max(160, innerHeight - btn.getBoundingClientRect().bottom - 16)}px`;
}

function renderQuick() {
  const pop = $('quick-pop');
  const qs = QUICK_SETS[quick.open];
  if (qs) {
    pop.setAttribute('aria-label', t(qs.name));
    const sets = [].concat(qs.set).map((id) => $(id)).filter(Boolean);
    if (pop.contains(sets[0])) return;
    quickSetHome();
    quickSetSpots = sets.map((set) => {
      const spot = document.createComment(set.id); // platshållare: rutan hittar hem igen
      set.replaceWith(spot);
      return spot;
    });
    // Stäng-knapp: lätt att träffa på mobil, där rutan täcker det mesta av spelytan
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'quick-close';
    close.setAttribute('aria-label', t(qs.close));
    close.title = t(qs.title);
    close.textContent = '✕';
    close.addEventListener('click', closeQuick);
    pop.replaceChildren(close, ...sets);
    return;
  }
  quickSetHome();
  if (quick.open === 'control') { renderControlQuick(pop); return; }
  const chordsTab = document.body.dataset.tab === 'chords';
  if (quick.open === 'formation') {
    pop.setAttribute('aria-label', 'Formation');
    pop.innerHTML = `<div class="quick-forms" role="radiogroup" aria-label="Formation">${
      Object.entries(FORMATIONS).map(([v, name]) => `<button type="button" class="formation-btn${
        ui.formation.value === v ? ' on' : ''}" role="radio" aria-checked="${ui.formation.value === v}" data-formation="${v}">${
        FORMATION_ICONS[v]}<span>${name}</span></button>`).join('')}</div>${countRow()}${gapRow()}`;
    setupGapRow(pop);
    setupChordCountRow(pop);
    pop.querySelectorAll('[data-count]').forEach((b) => b.addEventListener('click', () => {
      const el = quickCountInput();
      if (!el || el.value === b.dataset.count) return;
      el.value = b.dataset.count;
      el.dispatchEvent(new Event('change')); // sparar och bygger om rutorna
      log(`${document.body.dataset.tab === 'chords' ? 'Antal ackord' : 'Antal rutor'}: ${el.value}`);
      renderQuick();
    }));
    pop.querySelectorAll('[data-formation]').forEach((b) => b.addEventListener('click', () => {
      const v = b.dataset.formation;
      if (ui.formation.value !== v) {
        ui.formation.value = v;
        ui.formation.dispatchEvent(new Event('change')); // sparar och placerar om
        syncFormationButtons();
        log(`Formation: ${FORMATIONS[v]}`);
      }
      closeQuick();
    }));
  } else {
    pop.setAttribute('aria-label', 'Tonart');
    const root = Number(ui.root.value);
    // Ackord: bara dur och moll (ackorden följer tonarten); övriga sidor: alla skalor
    const scales = [...ui.scale.options].filter((o) => !o.hidden && (!chordsTab || o.value === 'major' || o.value === 'minor'));
    pop.innerHTML = `<div class="quick-roots" role="radiogroup" aria-label="Grundton">${
      NOTE_NAMES.map((n, r) => `<button type="button" role="radio" aria-checked="${r === root}" class="${
        r === root ? 'on' : ''}" data-root="${r}">${n}</button>`).join('')}</div>${octaveRow()}${rangeRow()}${
      scales.length ? `<div class="quick-scales" role="radiogroup" aria-label="Skala">${
        scales.map((o) => `<button type="button" role="radio" aria-checked="${o.value === ui.scale.value}" class="has-icon${
          o.value === ui.scale.value ? ' on' : ''}" data-scale="${o.value}">${segIconSvg(SCALE_ICONS[o.value] || '')}<span>${
          o.textContent}</span></button>`).join('')}</div>` : ''}${
      `<p class="hint">${document.body.dataset.tab === 'xy' && !ui.xyQuantize.checked
        ? 'Tonarten används på XY när Skala är på. Omfånget gäller alltid.'
        : `${chordsTab ? 'Ackorden' : 'Ackorden på sidan Ackord'} flyttas med till den nya tonarten.`}</p>`}`;
    pop.querySelectorAll('[data-root]').forEach((b) => b.addEventListener('click', () => setKeyRoot(Number(b.dataset.root))));
    pop.querySelectorAll('[data-octave]').forEach((b) => b.addEventListener('click', () => {
      const el = quickOctaveInput();
      if (el.value === b.dataset.octave) return;
      el.value = b.dataset.octave;
      el.dispatchEvent(new Event('change')); // sparar och stämmer om rutorna
      log(`Oktav ${el.value}`);
      renderQuick();
    }));
    pop.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => {
      if (ui.xyOctaves.value === b.dataset.range) return;
      ui.xyOctaves.value = b.dataset.range;
      ui.xyOctaves.dispatchEvent(new Event('change')); // sparar och ritar om plattan
      if (typeof syncSegment === 'function') syncSegment(ui.xyOctaves);
      log(`${t('Omfång')}: ${xyRangeText(Number(b.dataset.range))}`);
      renderQuick();
    }));
    pop.querySelectorAll('[data-scale]').forEach((b) => b.addEventListener('click', () => {
      ui.scale.value = b.dataset.scale;
      ui.scale.dispatchEvent(new Event('change'));
      log(`Tonart: ${NOTE_NAMES[Number(ui.root.value)]} ${scaleName()}`);
    }));
  }
}

// Antal rutor (Toner) eller ackord (Ackord) direkt i formationsrutan
const QUICK_COUNTS = { notes: [4, 8, 12, 16] }; // Ackord har ett skjutreglage i stället (countRow)
function quickCountInput() {
  const tab = document.body.dataset.tab;
  return tab === 'chords' ? ui.chordCount : tab === 'notes' ? ui.noteCount : null;
}

function countRow() {
  const el = quickCountInput();
  if (!el) return '';
  // Ackord: skjutreglage 2–12 (alla antal med ett drag)
  if (el === ui.chordCount) {
    const opts = [...el.options].map((o) => Number(o.value));
    return `<label class="quick-gap quick-chord-count"><span>${quickRowIcon('count')}${t('Antal ackord')}</span><input type="range" min="${
      Math.min(...opts)}" max="${Math.max(...opts)}" step="1" value="${el.value}" aria-label="${t('Antal ackord')}" /><b class="val">${el.value}</b></label>`;
  }
  const cur = Number(el.value);
  const counts = QUICK_COUNTS[document.body.dataset.tab];
  const what = document.body.dataset.tab === 'chords' ? 'Antal ackord' : 'Antal rutor';
  return `<div class="quick-octaves quick-count" role="radiogroup" aria-label="${what}"><span>${quickRowIcon('count')}${what}</span>${
    counts.map((n) => `<button type="button" role="radio" aria-checked="${n === cur}" class="${
      n === cur ? 'on' : ''}" data-count="${n}">${n}</button>`).join('')}</div>`;
}

// Mellanrum mellan rutorna: samma reglage som under Inställningar → Instrument → Formation
// (ringen har sitt eget, mellan sektorerna)
const quickGapSrc = () => (ui.formation.value === 'ring' ? ui.ringSpace : $('pad-space-slider'));
const quickGapText = () => `${ui.formation.value === 'ring' ? ui.ringSpace.value : ui.padSpace.value} %`;
function gapRow() {
  const src = quickGapSrc();
  return `<label class="quick-gap quick-space"><span>${quickRowIcon('gap')}${t('Mellanrum')}</span><input type="range" min="${src.min}" max="${src.max}" step="${
    src.step || 1}" value="${src.value}" aria-label="${t('Mellanrum')}" /><b class="val">${quickGapText()}</b></label>`;
}
function setupChordCountRow(pop) {
  const el = pop.querySelector('.quick-chord-count input');
  if (!el) return;
  const val = pop.querySelector('.quick-chord-count .val');
  el.setAttribute('aria-valuetext', `${el.value} ${t('ackord')}`);
  el.addEventListener('input', () => {
    val.textContent = el.value;
    el.setAttribute('aria-valuetext', `${el.value} ${t('ackord')}`);
    if (ui.chordCount.value === el.value) return;
    ui.chordCount.value = el.value;
    ui.chordCount.dispatchEvent(new Event('change')); // sparar och bygger om rutorna direkt
  });
  el.addEventListener('change', () => log(`Antal ackord: ${el.value}`));
  if (typeof enhanceControl === 'function') enhanceControl(el); // − / + i läget med stora knappar
}

function setupGapRow(pop) {
  const el = pop.querySelector('.quick-space input');
  if (!el) return;
  const pass = (type) => {
    const src = quickGapSrc();
    src.value = el.value;
    src.dispatchEvent(new Event(type, { bubbles: true })); // input: rita om, change: spara
    pop.querySelector('.quick-space .val').textContent = quickGapText();
    el.setAttribute('aria-valuetext', quickGapText());
  };
  el.setAttribute('aria-valuetext', quickGapText());
  el.addEventListener('input', () => pass('input'));
  el.addEventListener('change', () => pass('change'));
  if (typeof enhanceControl === 'function') enhanceControl(el); // − / + i läget med stora knappar
}

// Oktaven hör till sidan: Toner har sin egen, Ackord sin (XY har ett omfång i stället, ingen oktav)
function quickOctaveInput() {
  const tab = document.body.dataset.tab;
  return tab === 'chords' ? ui.chordOctave : tab === 'notes' ? ui.octave : null;
}

function octaveRow() {
  const el = quickOctaveInput();
  if (!el) return '';
  const cur = Number(el.value);
  const octs = [];
  // Oktav 7 och 8 är för höga för att vara med i snabbvalet (de finns kvar under Inställningar)
  for (let o = Number(el.min); o <= Math.min(6, Number(el.max)); o++) octs.push(o);
  return `<div class="quick-octaves" role="radiogroup" aria-label="Oktav"><span>${quickRowIcon('octave')}Oktav</span>${
    octs.map((o) => `<button type="button" role="radio" aria-checked="${o === cur}" class="${
      o === cur ? 'on' : ''}" data-octave="${o}">${o}</button>`).join('')}</div>`;
}

// XY: omfånget i oktaver (samma som Inställningar → Instrument → XY-platta → Omfång). Högerkanten är C7.
const xyRangeText = (n) => `C${7 - n}–C7`;
function rangeRow() {
  if (document.body.dataset.tab !== 'xy') return '';
  const cur = Number(ui.xyOctaves.value);
  return `<div class="quick-octaves quick-range" role="radiogroup" aria-label="${t('Omfång')}"><span>${quickRowIcon('range')}${t('Omfång')}</span>${
    [...ui.xyOctaves.options].map((o) => Number(o.value)).map((n) => `<button type="button" role="radio" aria-checked="${n === cur}" class="${
      n === cur ? 'on' : ''}" data-range="${n}" title="${xyRangeText(n)}">${n}</button>`).join('')}<b class="val">${xyRangeText(cur)}</b></div>`;
}

// Ny grundton (ackorden flyttas med: followKey i js/chords.js)
function setKeyRoot(r) {
  const old = Number(ui.root.value);
  if (r === old) return;
  ui.root.value = r;
  ui.root.dispatchEvent(new Event('change'));
  log(`Tonart: ${NOTE_NAMES[r]} ${scaleName()}`);
}
