// Startguide: frågar steg för steg om det viktigaste (vad man spelar, tonart, ackordmall,
// spelsätt, formation och ljud) och ställer sedan in allt på en gång.
// Ackordmallarna räknas ut från tonarten med funktionsanalys:
// T = tonika, S = subdominant, D = dominant, p/P = parallell (dur: mollparallellerna Tp Sp Dp).

// Funktion -> [halvtoner från tonartens grundton, ackordtyp]
const FUNC_MAJOR = {
  T: [0, ''], S: [5, ''], D: [7, ''],
  Tp: [9, 'm'], Sp: [2, 'm'], Dp: [4, 'm'],
  D7: [7, '7'], DD: [2, ''], T7: [0, '7'], S7: [5, '7'],
  Tmaj7: [0, 'maj7'], Sp7: [2, 'm7'], Tp7: [9, 'm7'],
};
// Moll: små bokstäver för mollackord, dominanten är dur (harmonisk moll), parallellerna är dur
const FUNC_MINOR = {
  t: [0, 'm'], s: [5, 'm'], D: [7, ''], d: [7, 'm'],
  tP: [3, ''], sP: [8, ''], dP: [10, ''], D7: [7, '7'],
};

const PROGRESSIONS = {
  major: [
    { name: 'Grundackorden', funcs: ['T', 'S', 'D'], desc: 'Tonika, subdominant och dominant – grunden i nästan all musik.' },
    { name: 'Pop', funcs: ['T', 'D', 'Tp', 'S'], desc: 'Den vanligaste poplåten: grundackorden och mollparallellen.' },
    { name: '50-tal', funcs: ['T', 'Tp', 'S', 'D'], desc: 'Doo-wop och ballader. Tonikan går till sin mollparallell.' },
    { name: 'Visa', funcs: ['T', 'S', 'D7', 'Tp'], desc: 'Snälla visackord med dominantseptima som leder hem.' },
    { name: 'Alla sex', funcs: ['T', 'Sp', 'Dp', 'S', 'D', 'Tp'], desc: 'Hela tonarten: grundackorden och alla tre mollparallellerna.' },
    { name: 'Jazz II–V–I', funcs: ['Sp7', 'D7', 'Tmaj7', 'Tp7'], desc: 'Subdominantparallell, dominant och tonika med septimor.' },
    { name: 'Blues', funcs: ['T7', 'S7', 'D7'], desc: 'Tre septimackord för tolvtaktsblues.' },
    { name: 'Hela tonarten', funcs: ['T', 'S', 'D', 'Tp', 'Sp', 'Dp', 'D7', 'DD'], desc: 'Åtta rutor: grundackord, mollparalleller, D7 och dubbeldominanten.' },
  ],
  minor: [
    { name: 'Grundackorden', funcs: ['t', 's', 'D'], desc: 'Moll-tonika, moll-subdominant och dur-dominant.' },
    { name: 'Moll-pop', funcs: ['t', 'sP', 'tP', 'dP'], desc: 'Vemodig pop med durparallellerna.' },
    { name: 'Andalusisk', funcs: ['t', 'dP', 'sP', 'D'], desc: 'Nedåtgående flamencokadens.' },
    { name: 'Ballad', funcs: ['t', 'sP', 's', 'D'], desc: 'Tonika, parallell, subdominant och en dominant som drar hem.' },
    { name: 'Alla sex', funcs: ['t', 's', 'D', 'tP', 'sP', 'dP'], desc: 'Hela molltonarten: grundackorden och alla tre parallellerna.' },
    { name: 'Hela tonarten', funcs: ['t', 's', 'D', 'tP', 'sP', 'dP', 'D7', 'd'], desc: 'Åtta rutor: grundackord, paralleller, D7 och moll-dominanten.' },
  ],
};
const KEEP_CHORDS = -1; // "Egen ackordrunda": ställs in ackord för ackord i guiden

// Ackordets funktion i tonarten (t.ex. "Tp"), eller tomt om det inte är ett av mallarnas ackord
function funcOf(c, mode, root) {
  const hit = Object.entries(funcTable(mode)).find(([, [off, type]]) => (root + off) % 12 === c.root && type === c.type);
  return hit ? hit[0] : '';
}
const customChords = (d) => d.custom.slice(0, d.customCount);

const WIZ_NOTE_COUNTS = [5, 7, 8, 12, 16, 24];
const WIZ_SCALES = { major: 'Dur', minor: 'Moll', pentatonic: 'Pentatonisk', blues: 'Blues', chromatic: 'Kromatisk' };
const WIZ_TABS = { notes: 'Toner', chords: 'Ackord', xy: 'XY' };
// XY: reverbens nivåer i guiden (reglaget under Inställningar är steglöst)
const WIZ_REVERBS = [[0, 'Torr'], [0.2, 'Lite'], [0.35, 'Mellan'], [0.6, 'Mycket']];
// XY:s högerkant är C7; omfånget räknas nedåt därifrån
const xyRangeName = (n) => `C${7 - n}–C7`;

const progMode = (scale) => (scale === 'minor' || scale === 'blues' ? 'minor' : 'major');
const funcTable = (mode) => (mode === 'minor' ? FUNC_MINOR : FUNC_MAJOR);
// Funktionsnamnet med upphöjd siffra/tillägg, t.ex. D⁷
// På engelska: romerska siffror (I, IV, V, vi …) i stället för funktionsbeteckningar
const FUNC_ROMAN = {
  T: 'I', S: 'IV', D: 'V', Tp: 'vi', Sp: 'ii', Dp: 'iii', D7: 'V7', DD: 'V/V', T7: 'I7', S7: 'IV7',
  Tmaj7: 'Imaj7', Sp7: 'ii7', Tp7: 'vi7', t: 'i', s: 'iv', d: 'v', tP: 'III', sP: 'VI', dP: 'VII',
};
const funcLabel = (f) => (EN_MODE ? FUNC_ROMAN[f] || f : f).replace(/^([A-Za-z/]+?)(maj7|7)$/, '$1<sup>$2</sup>');

function progChords(prog, mode, root) {
  const table = funcTable(mode);
  return prog.funcs.map((f) => ({ root: (root + table[f][0]) % 12, type: table[f][1] }));
}

// Mallen fyller de första rutorna; resten fylls med andra ackord i tonarten (om man ökar antalet senare)
function progFill(prog, mode, root) {
  const used = progChords(prog, mode, root);
  const all = progChords(PROGRESSIONS[mode].at(-1), mode, root);
  const key = (c) => `${c.root}${c.type}`;
  const rest = all.filter((c) => !used.some((u) => key(u) === key(c)));
  while (used.length + rest.length < MAX_CHORDS) rest.push(...all);
  return [...used, ...rest].slice(0, MAX_CHORDS);
}

const wiz = {
  el: null,
  step: 0,
  draft: null,
  orig: null, // ljudet innan guiden (återställs om man avbryter)
  fromStart: false,
  stops: [],
};

// Stegen beror på vad man valt att spela. XY glider steglöst i tonhöjd och har egen klang:
// där frågas inte om tonart, spelsätt, formation eller MIDI, utan om klang, omfång och reverb.
function wizSteps() {
  const t = wiz.draft.tab;
  if (t === 'xy') return ['tab', 'control', 'sound', 'xyfeel'];
  return ['tab', 'control', 'key', ...(t === 'chords' ? ['prog'] : []), 'mode', 'formation', 'sound'];
}

function openWizard(fromStart = false) {
  allPads().forEach(release);
  if (!audioCtx) {
    try { initAudio(); } catch {}
  }
  const last = localStorage.getItem('hoverPadsPlayTab') || 'notes';
  const scale = ui.scale.value in WIZ_SCALES ? ui.scale.value : 'major';
  wiz.draft = {
    tab: last in WIZ_TABS ? last : 'notes',
    root: Number(ui.root.value),
    scale,
    noteCount: Number(ui.noteCount.value),
    prog: 1, // Pop / Moll-pop
    // Egen ackordrunda: utgår från de ackord man har nu
    custom: chords.map((c) => ({ root: Number(c.root), type: c.type })),
    customCount: Number(ui.chordCount.value),
    chordOctave: Number(ui.chordOctave.value), // ackordens oktav (väljs med tonarten)
    playMode: ui.playMode.value,
    arpOn: ui.arpOn.checked,
    formation: ui.formation.value,
    sound: QUICK_NAMES.includes(synthPreset) ? synthPreset : null,
    drumKit: drumKitOn() ? ui.drumKit.value : '',
    xySound: xySoundKey(), // aldrig tom, även om inställningen var okänd
    xyOctaves: Number(ui.xyOctaves.value),
    xyReverb: WIZ_REVERBS.reduce((a, b) =>
      (Math.abs(b[0] - Number(ui.xyReverb.value)) < Math.abs(a[0] - Number(ui.xyReverb.value)) ? b : a))[0],
    outAudio: ui.outAudio.checked,
    outMidi: ui.outMidi.checked,
    control: 'keep', // styrning: keep, p<profil>, keys, face eller gamepad
  };
  wiz.orig = { params: { ...synthParams }, preset: synthPreset, lib: { ...synthLib }, xySound: xySoundKey() };
  wiz.step = 0;
  wiz.fromStart = fromStart;
  renderWizard();
  wiz.el.showModal();
}

function wizStopPreview() {
  wiz.stops.forEach((s) => s());
  wiz.stops = [];
}

// Spelar en följd ackord (listor med toner), ett i taget
function wizPlay(seq, dur = 0.6) {
  if (!engine || !audioCtx) return;
  wakeAudio();
  wizStopPreview();
  const t0 = audioCtx.currentTime + 0.05;
  seq.forEach((notes, i) => {
    notes.forEach((n) => {
      const stop = engine.noteOn(n, 0.45, t0 + i * dur);
      stop(t0 + (i + 0.92) * dur);
      wiz.stops.push(() => stop());
    });
  });
  setTimeout(() => { wiz.stops = []; }, (seq.length * dur + 0.5) * 1000);
}

// Ackordens toner i guidens oktav (som på rutorna: oktav 4 = C4)
const wizChordNotes = (c) => {
  const base = 12 * ((wiz.draft?.chordOctave ?? 3) + 1) + c.root;
  return [base - 12, ...CHORD_INTERVALS[c.type].map((i) => base + i)].map(clampNote);
};

function wizPreviewSound() {
  const d = wiz.draft;
  const mode = progMode(d.scale);
  if (d.tab === 'chords' && d.prog !== KEEP_CHORDS) {
    wizPlay(progChords(PROGRESSIONS[mode][d.prog], mode, d.root).slice(0, 2).map(wizChordNotes), 0.7);
  } else if (d.tab === 'chords') {
    wizPlay(customChords(d).slice(0, 2).map(wizChordNotes), 0.7);
  } else {
    // En kort skalslinga i tonarten
    const sc = SCALES[d.scale];
    const notes = [0, 2, 4, 7].map((k) => 60 + d.root + 12 * Math.floor(k / sc.length) + sc[k % sc.length]);
    wizPlay([...notes.map((n) => [n]), [notes[0], notes[2]]], 0.22);
  }
}

// Trumset: en kort takt (bastrumma, hihat, virvel …)
function wizPreviewDrums(kit) {
  if (!audioCtx) return;
  wakeAudio();
  const t0 = audioCtx.currentTime + 0.05;
  const step = 0.16;
  [0, 2, 1, 2, 0, 0, 1, 3].forEach((i, k) => drumHit(drumPiece(kit, i), t0 + k * step));
}

// XY: en kort glidning med vald klang, nerifrån och upp på ytan (filtret öppnas)
function wizPreviewXY() {
  if (!audioCtx) return;
  wakeAudio();
  wizStopPreview();
  const t = audioCtx.currentTime + 0.05;
  const v = xyMakeVoice(220, 0.3, t);
  v.oscs.forEach((o) => o.frequency.exponentialRampToValueAtTime(440, t + 0.9));
  if (v.fmMod) v.fmMod.frequency.exponentialRampToValueAtTime(440 * v.fm.ratio, t + 0.9); // FM följer tonen
  xyVoiceEnd(v, t + 1.2);
  wiz.stops.push(() => xyVoiceEnd(v));
  setTimeout(() => { wiz.stops = []; }, 1700);
}

// Ett ackord i en mall: färgen på rutan, namnet och funktionen
const wizChordCell = (c, k, f) => `<span class="wiz-chord"><i style="background:${chords[k].color || '#3a3f55'}"></i><b>${
  chordName({ root: c.root, type: c.type, bass: BASS_ROOT })}</b><em>${f ? funcLabel(f) : '&nbsp;'}</em></span>`;

// Egen ackordrunda: antal och grundton + typ för varje ackord
function wizCustomEditor(d, mode) {
  const slots = customChords(d).map((c, k) => {
    const f = funcOf(c, mode, d.root);
    return `<div class="wiz-slot" style="--cr:${chords[k].color || 'var(--border)'}">
      <span class="wiz-slot-num">${k + 1}</span>
      <select data-slot="${k}" data-field="root" data-no-stepper aria-label="Grundton, ackord ${k + 1}">${
        CHORD_ROOTS.map((n, r) => `<option value="${r}"${r === c.root ? ' selected' : ''}>${n}</option>`).join('')}</select>
      <select data-slot="${k}" data-field="type" data-no-stepper aria-label="Typ, ackord ${k + 1}">${
        CHORD_TYPES.map(([suf, name]) => `<option value="${suf}"${suf === c.type ? ' selected' : ''}>${name}</option>`).join('')}</select>
      <em class="wiz-slot-func" title="Funktion i tonarten">${f ? funcLabel(f) : ''}</em>
    </div>`;
  }).join('');
  return `<div class="wiz-custom" role="group" aria-label="Egen ackordrunda">
    <div class="wiz-custom-top">
      <span>Antal ackord</span>
      <button type="button" class="wiz-step" data-act="cnt-" aria-label="Färre ackord"${d.customCount <= 2 ? ' disabled' : ''}>−</button>
      <output>${d.customCount}</output>
      <button type="button" class="wiz-step" data-act="cnt+" aria-label="Fler ackord"${d.customCount >= MAX_CHORDS ? ' disabled' : ''}>+</button>
      <button type="button" class="wiz-listen" data-act="listenCustom">▶ Lyssna</button>
    </div>
    <div class="wiz-slots">${slots}</div>
  </div>`;
}

// ---------- Symboler i guiden ----------
// Rubriker, skalor, trumset, ljudgrupper och reverb får en symbol (samma stil som under Inställningar)
const wizIcon = (inner) => segIconSvg(inner);
const tabIconInner = (tab) => document.querySelector(`#tabs [data-tab="${tab}"] svg`)?.innerHTML || '';
const reverbIcon = (n) => '<circle cx="5" cy="12" r="2.4" fill="currentColor" stroke="none"/>'
  + [5, 9, 13].slice(0, n).map((r) => `<path d="M${5 + r * 0.6} ${12 - r * 0.8}a${r} ${r} 0 0 1 0 ${r * 1.6}"/>`).join('');
const WIZ_HEAD_ICONS = {
  root: '<path d="M3 17.5h18"/><ellipse cx="10.5" cy="17.5" rx="3.6" ry="2.6" transform="rotate(-22 10.5 17.5)" fill="currentColor" stroke="none"/><path d="M13.8 16.5V4"/>',
  scale: scaleStairs([0, 2, 4, 5, 7, 9, 11], 1.7),
  count: QUICK_ROW_ICONS.count,
  octave: QUICK_ROW_ICONS.octave,
  reverb: reverbIcon(3),
  kit: DRUM_ICONS.snare,
  fx: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 16l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  custom: '<path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z"/><path d="M14 6.5l3.5 3.5"/>',
};
const DRUM_MACHINE = '<rect x="2.5" y="4.5" width="19" height="15" rx="2"/><circle cx="6.5" cy="8.5" r="1.3"/><circle cx="10.5" cy="8.5" r="1.3"/>'
  + [5, 9, 13, 17].map((x) => `<rect x="${x}" y="13" width="2.6" height="3" rx=".5" fill="currentColor" stroke="none"/>`).join('');
const WIZ_KIT_ICONS = {
  acoustic: DRUM_ICONS.snare,
  e808: DRUM_MACHINE,
  e909: DRUM_MACHINE,
  lofi: '<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><circle cx="8.5" cy="11" r="2"/><circle cx="15.5" cy="11" r="2"/><path d="M8.5 13h7M6.5 18.5l1.5-3h8l1.5 3"/>',
  latin: DRUM_ICONS.congaMid,
  disco: '<path d="M12 1.5v3.5"/><circle cx="12" cy="13" r="7.5"/><path d="M4.5 13h15M12 5.5v15M6 9h12M6 17h12"/>',
  dub: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><circle cx="12" cy="8" r="2.2"/><circle cx="12" cy="15.5" r="3.6"/>',
  cartoon: '<circle cx="12" cy="4.5" r="2.5"/><path d="M12 7v1.5l-4.5 1.6 9 2.2-9 2.2 9 2.2-4.5 1.6v2.2M7 21.5h10"/>',
  scifi: '<circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="10" ry="3.5" transform="rotate(-20 12 12)"/>', // planet med ring
  game: '<path d="M8 4h2v2H8zM14 4h2v2h-2zM6 6h12v2H6zM4 8h16v6H4zM4 14h2v4H4zM18 14h2v4h-2zM8 16h3v2H8zM13 16h3v2h-3z" fill="currentColor" stroke="none"/>', // pixelmonster
  daily: '<path d="M5 19c0-9 5-14 14-14 0 9-5 14-14 14z"/><path d="M5 19l9-9"/>', // blad
};
const WIZ_ENGINE_ICONS = {
  Oscillatorer: WAVE_ICONS.sine,
  'Sträng': '<path d="M3 5.5h18M3 9.5h18M3 18.5h18"/><path d="M3 14c6 0 6-2.5 9-2.5s3 2.5 9 2.5"/>',
  Resonans: '<rect x="3" y="5" width="3.2" height="14" rx="1"/><rect x="8" y="6.5" width="3.2" height="11" rx="1"/><rect x="13" y="8" width="3.2" height="8" rx="1"/><rect x="18" y="9.5" width="3" height="5" rx="1"/>',
  FM: '<path d="M2 12c2.5-8 7.5-8 10 0s7.5 8 10 0"/><path d="M2 12c1.2-4 3.8-4 5 0s3.8 4 5 0 3.8-4 5 0 3.8 4 5 0" opacity=".5"/>',
  Wavetable: '<path d="M2 7.5c2.5-4 7.5-4 10 0s7.5 4 10 0"/><path d="M2 14l5-4 5 4 5-4 5 4" opacity=".7"/><path d="M2 20.5v-4h5v4h5v-4h5v4h5" opacity=".45"/>',
  'Röst': '<circle cx="9" cy="8" r="4"/><path d="M3 21c0-4 2.7-6.5 6-6.5s6 2.5 6 6.5"/><path d="M16.5 6a4 4 0 0 1 0 5M19 4a7.5 7.5 0 0 1 0 9"/>',
  'Blås': '<path d="M2.5 17.5 20 9.5l1.2 2.7L3.7 20.2z"/><path d="M8 16.2h0M11.5 14.6h0M15 13h0" stroke-width="2.6"/>',
  'Granulär': [[5, 8, 1.5], [10, 5, 1], [15, 7, 2], [19, 11, 1.2], [8, 13, 2.2], [13.5, 12.5, 1], [17, 16.5, 1.6], [6, 18, 1], [11, 18.5, 1.4]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`).join(''),
};
const wizHead = (tag, icon, text, cls = '') => `<${tag}${cls ? ` class="${cls}"` : ''}>${icon ? wizIcon(icon) : ''}${text}</${tag}>`;

// Knapp i en valgrupp
function wizOption(key, value, inner, on, extra = '', tip = '') {
  return `<button type="button" class="wiz-opt ${extra}"${tip ? ` title="${tip}"` : ''} role="radio" aria-checked="${on}" data-key="${key}" data-value="${value}">${inner}</button>`;
}

function renderWizard() {
  const d = wiz.draft;
  const steps = wizSteps();
  const step = steps[wiz.step];
  const body = $('wiz-body');
  const mode = progMode(d.scale);
  let title = '';
  let html = '';

  if (step === 'tab') {
    title = 'Vad vill du spela?';
    html = `<div class="wiz-grid wiz-big" role="radiogroup" aria-label="Spela">${
      Object.entries(WIZ_TABS).map(([t, name]) => {
        const icon = document.querySelector(`#tabs button[data-tab="${t}"] svg`).outerHTML;
        const sub = { notes: 'En ton per ruta', chords: 'Ett ackord per ruta', xy: 'Glid fritt i tonhöjd' }[t];
        return wizOption('tab', t, `${icon}<b>${name}</b><small>${sub}</small>`, d.tab === t);
      }).join('')}</div>`;
  } else if (step === 'control') {
    // Hur man styr: en färdig profil (samma som Inställningar → Styrning → Snabbval), eller ansikte/joystick (öppnas efteråt)
    title = 'Hur vill du styra?';
    const prof = ACCESS_PROFILES.map((p, i) => [`p${i}`, p.icon, p.name, p.desc, p.icon === 'eye']);
    const opts = [['keep', 'pointer', 'Behåll som det är', 'Ändra ingenting av styrningen nu.']]
      .concat(prof.filter((o) => !o[4]))
      .concat([['keys', 'keyboard', 'Tangentbord', 'Spela med tangenterna på datorn. Ställs in efter guiden.'],
        ['face', 'face', 'Ansikte', 'Kameran läser huvud och mun. Ställs in efter guiden.'],
        ['gamepad', 'gamepad', 'Joystick', 'Spelkontroll eller huvudspårning som joystick. Ställs in efter guiden.']])
      .concat(prof.filter((o) => o[4])); // ögonstyrningarna sist
    html = `<p class="wiz-hint">Du kan ändra allt senare under Inställningar → Styrning.</p>
      <div class="wiz-sounds wiz-controls" role="radiogroup" aria-label="Styrning">${
  opts.map(([v, icon, name, desc]) => wizOption('control', v, `${settingsIcon(icon)}<b>${name}</b>`, d.control === v, 'wiz-ctl', desc)).join('')}</div>`;
  } else if (step === 'key') {
    title = 'Vilken tonart?';
    const scales = d.tab === 'chords' ? { major: 'Dur', minor: 'Moll' }
      : Object.fromEntries(Object.entries(WIZ_SCALES).filter(([k]) => !(simpleApp() && EXTRA_SCALES.includes(k))));
    if (!(d.scale in scales)) d.scale = 'major';
    html = `${wizHead('h4', WIZ_HEAD_ICONS.root, 'Grundton')}<div class="wiz-keys" role="radiogroup" aria-label="Grundton">${
      CHORD_ROOTS.map((n, r) => wizOption('root', r, n, d.root === r)).join('')}</div>
      ${wizHead('h4', WIZ_HEAD_ICONS.scale, d.tab === 'chords' ? 'Dur eller moll' : 'Skala')}
      <div class="wiz-row" role="radiogroup" aria-label="Skala">${
      Object.entries(scales).map(([s, name]) => wizOption('scale', s, `${wizIcon(SCALE_ICONS[s])}<span>${name}</span>`, d.scale === s, 'wiz-wave')).join('')}</div>`;
    if (d.tab === 'chords') {
      // Oktaven för ackorden (samma val som Oktav i tonartsrutan; 7 finns bara under Inställningar)
      const octs = [1, 2, 3, 4, 5, 6];
      if (!octs.includes(d.chordOctave)) octs.push(d.chordOctave);
      html += `${wizHead('h4', WIZ_HEAD_ICONS.octave, 'Oktav')}<div class="wiz-row" role="radiogroup" aria-label="Oktav">${
        octs.map((o) => wizOption('chordOctave', o, o, d.chordOctave === o)).join('')}</div>`;
    }
    if (d.tab === 'notes') {
      html += `${wizHead('h4', WIZ_HEAD_ICONS.count, 'Antal rutor')}<div class="wiz-row" role="radiogroup" aria-label="Antal rutor">${
        WIZ_NOTE_COUNTS.map((n) => wizOption('noteCount', n, n, d.noteCount === n)).join('')}</div>`;
    }
    html += `<p class="wiz-now">Tonart: <b>${CHORD_ROOTS[d.root]} ${WIZ_SCALES[d.scale].toLowerCase()}</b>
      <button type="button" class="wiz-listen" data-act="listen">▶ Lyssna</button></p>`;
  } else if (step === 'prog') {
    title = `Ackordmall i ${CHORD_ROOTS[d.root]} ${mode === 'minor' ? 'moll' : 'dur'}`;
    const list = PROGRESSIONS[mode];
    if (d.prog >= list.length) d.prog = 1;
    html = `<p class="wiz-hint">T = tonika, S = subdominant, D = dominant, p = parallell${
      mode === 'minor' ? '. Små bokstäver är mollackord.' : ' (mollparallellerna).'} Tryck för att lyssna.</p>
      <div class="wiz-progs" role="radiogroup" aria-label="Ackordmall">
      ${wizOption('prog', KEEP_CHORDS, `<span class="wiz-prog-head"><b>${wizIcon(WIZ_HEAD_ICONS.custom)}Egen ackordrunda</b><small>${d.customCount} ackord</small></span>
        <span class="wiz-chords">${customChords(d).map((c, k) => wizChordCell(c, k, funcOf(c, mode, d.root))).join('')}</span>
        <small class="wiz-desc">${d.prog === KEEP_CHORDS ? 'Ställ in varje ackord här under.' : 'Välj för att ställa in egna ackord, ett i taget.'}</small>`,
        d.prog === KEEP_CHORDS, 'wiz-prog')}
      ${d.prog === KEEP_CHORDS ? wizCustomEditor(d, mode) : ''}
      ${list.map((p, i) => {
        const cs = progChords(p, mode, d.root);
        const cells = cs.map((c, k) => wizChordCell(c, k, p.funcs[k])).join('');
        return wizOption('prog', i, `<span class="wiz-prog-head"><b>${p.name}</b><small>${cs.length} ackord</small></span>
          <span class="wiz-chords">${cells}</span><small class="wiz-desc">${p.desc}</small>`, d.prog === i, 'wiz-prog');
      }).join('')}
      </div>`;
  } else if (step === 'mode') {
    title = 'Hur ska tonerna låta när du spelar?';
    html = `<div class="wiz-grid" role="radiogroup" aria-label="Spelsätt">${
      Object.entries(PLAY_MODES).map(([v, m]) =>
        wizOption('playMode', v, `${m.icon}<b>${m.name}</b><small>${m.desc}</small>`, d.playMode === v)).join('')}</div>
      <button type="button" class="wiz-toggle" role="switch" aria-checked="${d.arpOn}" data-act="arp">
        ${$('arp-toggle').querySelector('svg')?.outerHTML || ''}<span><b>Arpeggiator</b><small>Tonerna spelas en i taget, i takt.</small></span><i class="wiz-switch"></i>
      </button>`;
  } else if (step === 'formation') {
    title = 'Hur ska rutorna ligga?';
    html = `<div class="wiz-grid wiz-forms" role="radiogroup" aria-label="Formation">${
      Object.entries(FORMATIONS).map(([v, name]) =>
        wizOption('formation', v, `${FORMATION_ICONS[v]}<b>${name}</b>`, d.formation === v)).join('')}</div>`;
    if (d.formation === 'strings' && d.tab === 'chords') {
      html += '<p class="wiz-hint">Strängar: dra över ackordet som på en harpa.</p>';
    }
  } else if (step === 'sound') {
    if (d.tab === 'xy') {
      title = 'Vilken klang på XY-plattan?';
      html = `<p class="wiz-hint">På XY glider tonhöjden steglöst från vänster till höger, och uppåt blir ljudet ljusare. Tryck för att lyssna.</p>
        <div class="wiz-row wiz-wrap" role="radiogroup" aria-label="Klang">${
        [...ui.xySound.options].filter((o) => o.value !== 'rec').map((o) => wizOption('xySound', o.value,
          `${WAVE_ICONS?.[o.value] ? segIconSvg(WAVE_ICONS[o.value]) : ''}${o.textContent}`, d.xySound === o.value, 'wiz-wave')).join('')}</div>`;
    } else {
      title = 'Vilket ljud?';
      const kits = (fx) => Object.entries(DRUM_KITS).filter(([, k]) => !!k.fx === fx)
        .map(([id, k]) => wizOption('drumKit', id, `${wizIcon(WIZ_KIT_ICONS[id] || DRUM_ICONS.snare)}<span>${k.name}</span>`, d.drumKit === id)).join('');
      const drums = d.tab === 'notes' ? `${wizHead('h4', WIZ_HEAD_ICONS.kit, 'Trumset')}<p class="wiz-hint">Varje ruta blir en trumma.</p>
        <div class="wiz-sounds wiz-kits" role="radiogroup" aria-label="Trumset">${kits(false)}</div>
        ${wizHead('h4', WIZ_HEAD_ICONS.fx, 'Ljudeffekter')}<p class="wiz-hint">Varje ruta blir en ljudeffekt: sirén, lufthorn, laser, boing …</p>
        <div class="wiz-sounds wiz-kits" role="radiogroup" aria-label="Ljudeffekter">${kits(true)}</div>
        ${wizHead('h4', tabIconInner('notes'), 'Toner')}` : '';
      const cur = d.sound === null && !d.drumKit ? `<p class="wiz-hint">Nu: ${$('sound-now-name')?.textContent || 'eget ljud'}. Välj ett nytt eller gå vidare för att behålla det.</p>` : '';
      html = `${drums}${cur}${QUICK_SOUNDS.filter(([g]) => g !== 'Vocoder').map(([engineName, names]) => `${wizHead('h5', WIZ_ENGINE_ICONS[engineName], engineName, 'wiz-engine')}
        <div class="wiz-sounds" role="radiogroup" aria-label="Ljud: ${engineName}">${
        names.map((n) => wizOption('sound', n, n, !d.drumKit && d.sound === n)).join('')}</div>`).join('')}
        <p class="wiz-hint">Tryck för att lyssna. Alla 565 ljud finns under Inställningar → Ljud.</p>`;
    }
  } else if (step === 'xyfeel') {
    title = 'Omfång och reverb';
    html = `${wizHead('h4', WIZ_HEAD_ICONS.octave, 'Omfång i oktaver')}<p class="wiz-hint">Hur många oktaver plattan räcker över. Färre oktaver gör det lättare att träffa rätt ton.</p>
      <div class="wiz-octs" role="radiogroup" aria-label="Omfång i oktaver">${
      [1, 2, 3, 4, 5].map((n) => wizOption('xyOctaves', n,
        `<b>${n}</b><small>${xyRangeName(n)}</small>`, d.xyOctaves === n)).join('')}</div>
      ${wizHead('h4', WIZ_HEAD_ICONS.reverb, 'Reverb')}
      <div class="wiz-row" role="radiogroup" aria-label="Reverb">${
      WIZ_REVERBS.map(([v, name], i) => wizOption('xyReverb', v, `${wizIcon(reverbIcon(i))}<span>${name}</span>`, d.xyReverb === v, 'wiz-wave')).join('')}</div>
      <button type="button" class="wiz-toggle" role="switch" aria-checked="${d.arpOn}" data-act="arp">
        ${$('arp-toggle').querySelector('svg')?.outerHTML || ''}<span><b>Arpeggiator</b><small>Fingrarnas toner spelas en i taget, i takt.</small></span><i class="wiz-switch"></i>
      </button>`;
  }

  $('wiz-title').textContent = title;
  $('wiz-progress').innerHTML = steps.map((_, i) =>
    `<i class="${i < wiz.step ? 'past' : i === wiz.step ? 'now' : ''}"></i>`).join('');
  $('wiz-progress').setAttribute('aria-label', `Steg ${wiz.step + 1} av ${steps.length}`);
  $('wiz-count').textContent = `Steg ${wiz.step + 1} av ${steps.length}`;
  body.innerHTML = html;
  body.dataset.step = step;
  $('wiz-back').disabled = wiz.step === 0;
  $('wiz-next').textContent = wiz.step === steps.length - 1 ? 'Börja spela' : 'Nästa →'; // sista steget startar
}

function wizChoose(key, raw) {
  const d = wiz.draft;
  const num = ['root', 'noteCount', 'prog', 'xyOctaves', 'xyReverb', 'chordOctave'].includes(key);
  d[key] = num ? Number(raw) : raw;
  if (key === 'tab' && raw === 'chords' && !(d.scale in { major: 1, minor: 1 })) d.scale = progMode(d.scale);
  if (key === 'scale') d.prog = 1;
  if (key === 'sound') {
    d.drumKit = '';
    synthLib = { name: '', edited: false };
    applySynth(presetParams(raw), raw);
  }
  renderWizard();
  // Fokus kvar på det valda (tangentbord och kontakt)
  $('wiz-body').querySelector(`.wiz-opt[data-key="${key}"][data-value="${CSS.escape(String(d[key]))}"]`)?.focus();
  if (key === 'root' || key === 'scale' || key === 'chordOctave') wizPreviewSound();
  if (key === 'prog') {
    const mode = progMode(d.scale);
    wizPlay((d.prog === KEEP_CHORDS ? customChords(d) : progChords(PROGRESSIONS[mode][d.prog], mode, d.root))
      .map(wizChordNotes));
  }
  if (key === 'sound') wizPreviewSound();
  if (key === 'drumKit') wizPreviewDrums(raw);
  if (key === 'xySound') {
    ui.xySound.value = raw; // provlyssning; sparas först när guiden är klar
    wizPreviewXY();
  }
}

function wizAct(act) {
  const d = wiz.draft;
  if (act === 'listen') { wizPreviewSound(); return; }
  if (act === 'listenCustom') { wizPlay(customChords(d).map(wizChordNotes)); return; }
  if (act === 'cnt-') d.customCount = Math.max(2, d.customCount - 1);
  if (act === 'cnt+') d.customCount = Math.min(MAX_CHORDS, d.customCount + 1);
  if (act === 'arp') d.arpOn = !d.arpOn;
  renderWizard();
  const again = $('wiz-body').querySelector(`[data-act="${act}"]`);
  (again && !again.disabled ? again : $('wiz-body').querySelector('.wiz-custom-top [data-act]:not(:disabled)'))?.focus();
}

// Egen ackordrunda: ett ackord ändrades
function wizSlotChange(sel) {
  const d = wiz.draft;
  const k = Number(sel.dataset.slot);
  const c = d.custom[k];
  if (sel.dataset.field === 'root') c.root = Number(sel.value);
  else c.type = sel.value;
  d.prog = KEEP_CHORDS;
  renderWizard();
  $('wiz-body').querySelector(`select[data-slot="${k}"][data-field="${sel.dataset.field}"]`)?.focus();
  wizPlay([wizChordNotes(c)], 0.9);
}

// Ställer in allt på en gång (samma väg som när ett sparat preset laddas)
function finishWizard() {
  const d = wiz.draft;
  wizStopPreview();
  const data = snapshot();
  if (d.tab === 'xy') {
    // XY: bara det XY använder (tonart, spelsätt, formation och utgångar lämnas orörda)
    Object.assign(data.settings, {
      arpOn: d.arpOn, xySound: d.xySound, xyOctaves: String(d.xyOctaves), xyReverb: String(d.xyReverb),
    });
  } else {
    Object.assign(data.settings, {
      root: String(d.root), scale: d.scale, playMode: d.playMode, arpOn: d.arpOn,
      outAudio: d.outAudio, outMidi: d.outMidi,
    });
  }
  if (d.tab === 'notes') {
    data.settings.noteCount = String(d.noteCount);
    data.settings.notesKind = d.drumKit ? (DRUM_KITS[d.drumKit]?.fx ? 'fx' : 'drums') : 'tones';
    if (d.drumKit) data.settings.drumKit = d.drumKit;
  }
  if (d.tab !== 'xy') data.settings.formation = d.formation;
  // Ny tonart för Toner: ackorden på Ackord följer med (som när tonarten byts på andra sätt)
  if (d.tab === 'notes') data.chords = rekeyChords(chords, keyState.root, keyState.scale, Number(d.root), d.scale);
  if (d.tab === 'chords') data.settings.chordOctave = String(d.chordOctave);
  if (d.tab === 'chords' && d.prog === KEEP_CHORDS) {
    data.settings.chordCount = String(d.customCount);
    data.chords = chords.map((old, i) => {
      const c = { ...old, ...d.custom[i] };
      if (c.root !== Number(old.root)) c.bass = BASS_ROOT; // ny grundton: ingen gammal snedstrecksbas
      if (!voicingAllowed(c.voicing, c)) c.voicing = 'root';
      return c;
    });
  } else if (d.tab === 'chords') {
    const mode = progMode(d.scale);
    const prog = PROGRESSIONS[mode][d.prog];
    data.settings.chordCount = String(prog.funcs.length);
    data.chords = progFill(prog, mode, d.root).map((c, i) => ({
      ...chords[i], root: c.root, type: c.type, voicing: 'root', shift: 0, bass: BASS_ROOT,
    }));
  }
  applySnapshot(data);
  // Styrning: en färdig profil tillämpas, ansikte och joystick öppnas under Inställningar när guiden stängts
  if (/^p\d+$/.test(d.control) && ACCESS_PROFILES[Number(d.control.slice(1))]) applyProfile(ACCESS_PROFILES[Number(d.control.slice(1))]);
  if (d.control === 'keys') { ui.showKeys.checked = true; saveSettings(); refreshAccess(); } // tangenternas bokstäver syns på rutorna
  // XY:s stödlinjer följer med direkt (reverben sköter applySnapshot)
  ui.xyOctaves.dispatchEvent(new Event('change'));
  // Det är inte längre det sparade presetet
  localStorage.removeItem(pupilKey(USER_PRESET_ACTIVE_KEY));
  renderUserPresets();
  closeWizard(true);
  if (wiz.fromStart) startApp(d.tab);
  else showTab(d.tab);
  if (d.control === 'face' || d.control === 'gamepad' || d.control === 'keys') { showTab('settings'); showSettingsPanel('control'); showControlSub(d.control); }
  log(d.tab === 'xy' ? 'Guiden klar: XY'
    : `Guiden klar: ${CHORD_ROOTS[d.root]} ${WIZ_SCALES[d.scale].toLowerCase()}, ${WIZ_TABS[d.tab]}`);
}

const WIZ_AUTO_NEXT = ['tab', 'control'];
function wizNext() {
  if (wiz.step < wizSteps().length - 1) { wiz.step++; renderWizard(); $('wiz-next').focus(); }
  else finishWizard();
}

function setupWizard() {
  wiz.el = $('wizard');
  $('wizard-btn').addEventListener('click', () => openWizard(false));
  $('start-wizard').addEventListener('click', () => openWizard(true));
  $('wiz-body').addEventListener('click', (e) => {
    const opt = e.target.closest('.wiz-opt');
    if (opt) {
      wizChoose(opt.dataset.key, opt.dataset.value);
      // Toner/Ackord/XY och styrning stegar vidare direkt; tonart, oktav m.m. gör det inte
      if (WIZ_AUTO_NEXT.includes(opt.dataset.key)) wizNext();
      return;
    }
    const act = e.target.closest('[data-act]');
    if (act) wizAct(act.dataset.act);
  });
  $('wiz-body').addEventListener('change', (e) => {
    if (e.target.matches('select[data-slot]')) wizSlotChange(e.target);
  });
  $('wiz-back').addEventListener('click', () => {
    if (wiz.step > 0) { wiz.step--; renderWizard(); }
  });
  $('wiz-next').addEventListener('click', wizNext);
  $('wiz-cancel').addEventListener('click', () => closeWizard(false));
  // Esc
  wiz.el.addEventListener('cancel', (e) => { e.preventDefault(); closeWizard(false); });
}

// Avbruten: ljudet man provlyssnade på återställs
function closeWizard(finished) {
  wizStopPreview();
  if (!finished) {
    synthLib = { ...wiz.orig.lib };
    ui.xySound.value = wiz.orig.xySound;
    applySynth(wiz.orig.params, wiz.orig.preset);
  }
  wiz.el.close();
}
