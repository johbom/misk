// Snabbknappar i spelraden: Formation (sidorna Toner och Ackord) och Tonart (Toner och Ackord).
// Ett tryck öppnar en liten ruta med valen. Det är samma inställningar som under Inställningar → Instrument.
// Arp- och Sekv-knapparna öppnar samma ruta med arpeggiatorns/sequencerns inställningar när de slås på
// (js/arp.js, js/seq.js): då flyttas själva inställningsrutan (#arp-set, #seq-set) dit, och tillbaka
// när rutan stängs.
// Effekter-knappen (Toner och Ackord) öppnar ljudets effekter och, under dem, Läge på rutan (var på rutan pekaren är styr ljudet).
// Tonarten gäller hela instrumentet: ackorden flyttas med till den nya tonarten (transponeras),
// oavsett vilken spelsida man byter på.

const quick = { open: '' };

function setupQuick() {
  $('quick-formation').addEventListener('click', () => toggleQuick('formation'));
  $('quick-key').addEventListener('click', () => toggleQuick('key'));
  $('fx-toggle').addEventListener('click', () => toggleQuick('fx')); // ljudets effekter (bara i den avancerade versionen)
  // Klick utanför eller Esc stänger
  document.addEventListener('pointerdown', (e) => {
    if (quick.open && !e.target.closest('#quick-pop, .quick-btn, #arp-toggle, #seq-toggle, #fxpad-toggle, #ball-toggle, #ball-layer, #seq-settings')) closeQuick();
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
  $('quick-formation').innerHTML = `${FORMATION_ICONS[f] || ''}<span>${FORMATIONS[f] || ''}</span>`;
  $('quick-key').innerHTML = `${segIconSvg(SCALE_ICONS[ui.scale.value] || '')}<b>${NOTE_NAMES[Number(ui.root.value)]}</b><span>${scaleName()}</span>`;
  $('quick-formation').setAttribute('aria-label', `Formation: ${FORMATIONS[f] || ''}`);
  $('quick-key').setAttribute('aria-label', `Tonart: ${NOTE_NAMES[Number(ui.root.value)]} ${scaleName()}`);
  if (quick.open) renderQuick();
}

// Inställningsrutor som flyttas in i snabbrutan: knapp, fieldset och namn
const QUICK_SETS = {
  arp: { btn: 'arp-toggle', set: 'arp-set', name: 'Arpeggiator', close: 'Stäng arpens inställningar', title: 'Stäng (arpen fortsätter)' },
  seq: { btn: 'seq-toggle', set: 'seq-set', name: 'Stegsequencer', close: 'Stäng sequencerns inställningar', title: 'Stäng (sequencern fortsätter)' },
  fxpad: { btn: 'fxpad-toggle', set: 'fxpad-set', name: 'Effektplatta', close: 'Stäng effektplattan', title: 'Stäng (effekterna ligger kvar)' },
  fx: { btn: 'fx-toggle', set: ['synth-fx', 'pos-set'], name: 'Effekter', close: 'Stäng effekterna', title: 'Stäng' }, // (flera rutor: de flyttas in tillsammans)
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
  const btn = quickBtn(quick.open);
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
    const scales = chordsTab ? [] : [...ui.scale.options].filter((o) => !o.hidden);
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
