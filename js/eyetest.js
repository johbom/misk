// Ögontest: mäter hur ögonstyrningen (eller vilken pekare det än är) beter sig, och föreslår inställningar.
//
// Man tittar på tre punkter, några sekunder var, utan att klicka. Appen ser bara pekarhändelser, så testet fungerar med allt som
// flyttar pekaren eller klickar: ögonstyrningsenheter, huvudmus, pekskärm och vanlig mus. Det mäter
//  - stadighet (precision): hur mycket pekaren sprider sig kring där man tittar (px, 90 % av punkterna)
//  - träffsäkerhet (noggrannhet): hur långt från punkten mitten av spridningen ligger (felvisning, px)
//  - om klick kommer in av sig själva (ögonprogram som klickar, dwell-klick), och vilka pekartyper som syns (mus, tryck, penna)
// och ger förslag på aktiveringstid, darrtolerans, spärrtid, träffzon, när rutorna ska spela (svävning eller klick), storlek och
// hur många rutor som ryms med den träffsäkerheten. Förslaget tillämpas först när man trycker på "Använd".

const eyeTest = {
  targets: [{ x: 0.2, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0.8, y: 0.5 }],
  ms: { settle: 1200, hold: 5000, pause: 500 }, // tid att hitta punkten, tid som mäts, paus mellan punkterna
  run: 0, // ökas när ett test startar eller avbryts
  data: null,
};

const etClamp = (v, a, b) => Math.min(b, Math.max(a, v));
const etRound = (v, step) => Math.round(v / step) * step;

// ---------- Mätning ----------
// samples: [{ x, y }] efter att man hunnit hitta punkten. Ger spridning och felvisning. Robust mot hopp: riktiga ögonspårare tappar
// ibland spårningen (blinkning) och pekaren kan hoppa, så mitten är medianen och spridningen är avståndet inom vilket 90 % av
// punkterna ligger (de sista 10 % räknas bort).
const etMedian = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function eyeMeasure(samples, target) {
  const n = samples.length;
  if (n < 5) return null;
  const mx = etMedian(samples.map((p) => p.x));
  const my = etMedian(samples.map((p) => p.y));
  const d = samples.map((p) => Math.hypot(p.x - mx, p.y - my)).sort((x, y) => x - y);
  return { n, prec: d[Math.min(n - 1, Math.floor(0.9 * n))], acc: Math.hypot(mx - target.x, my - target.y) };
}

// ---------- Tolkning och förslag ----------
// m: { prec, acc, clicks, types:Set, hz }, area: { w, h } = spelytans storlek. Ger { set, notes, minPad, fit, kind }.
function eyeRecommend(m, area) {
  const r = m.prec;
  const a = m.acc;
  const q = r > 45 ? 3 : r > 25 ? 2 : 1; // 1 stadig … 3 darrig
  const touchOnly = m.types.size > 0 && [...m.types].every((x) => x === 'touch');
  const click = m.clicks > 0;
  const common = {};
  if (q === 3) common.uiSize = '1.5';
  else if (q === 2) common.uiSize = '1.25';
  let kind, set;
  if (touchOnly) {
    kind = 'touch';
    set = { ...common, dwell: 0, releaseDelay: 0, lockout: 300, dwellClick: 0 };
  } else if (click) {
    kind = 'click';
    set = { ...common, playOn: 'click', playMode: 'shot', dwell: 0, releaseDelay: 0, lockout: 300, hitSlop: 0, dwellClick: 0, showPointer: 'small' };
  } else {
    kind = 'hover';
    set = {
      ...common, playOn: 'hover',
      dwell: [400, 650, 900][q - 1], releaseDelay: [200, 350, 500][q - 1], lockout: [300, 400, 500][q - 1],
      hitSlop: etClamp(etRound(Math.max(a * 0.8, r * 0.5), 5), 0, 80), dwellClick: 1200, showPointer: q > 1 ? 'large' : 'small',
    };
  }
  // Rutornas storlek: en ruta ska rymma spridningen och felvisningen åt alla håll, med lite marginal
  const minPad = Math.max(90, Math.round(2 * (r + a) + 24));
  const fit = area ? etClamp(Math.floor(area.w / minPad) * Math.floor(area.h / minPad), 1, 32) : null;
  return { kind, q, set, minPad, fit };
}

// Spelytans storlek (där rutorna ligger), annars en uppskattning efter fönstret
function eyePlayArea() {
  const el = $('pads');
  const b = el && el.offsetParent !== null ? el.getBoundingClientRect() : null;
  if (b && b.width > 100 && b.height > 100) return { w: b.width, h: b.height };
  return { w: Math.max(300, innerWidth - 48), h: Math.max(200, innerHeight - 260) };
}

// ---------- Visning ----------
const etEl = (id) => $(id);
const etPx = (v) => `${Math.round(v)} px`;

function eyeShowResult(d) {
  const res = etEl('eyetest-result');
  etEl('eyetest-stage').hidden = true;
  res.hidden = false;
  const kindText = { touch: 'Pekskärm eller ögonstyrning som trycker', click: 'Klick kommer in (musklick eller ögonprogrammets dwell-klick)', hover: 'Pekaren rör sig utan klick (svävning)' };
  if (!d.m) {
    res.innerHTML = `<h3>${t('Inga pekarrörelser märktes')}</h3>
      <p>${t('Är ögonstyrningen igång och styr den pekaren? Annars finns joystick, ansiktsstyrning och kontakt under egna flikar under Styrning.')}</p>
      <div class="face-btns"><button type="button" id="eyetest-again">${t('Testa igen')}</button><button type="button" id="eyetest-done">${t('Stäng')}</button></div>`;
  } else {
    const rec = d.rec;
    const lab = {
      playOn: ['Rutorna spelar när', (v) => t(v === 'click' ? 'Man klickar eller trycker' : 'Pekaren svävar över dem')],
      playMode: ['Spelsätt', (v) => t(v === 'shot' ? 'En ton' : v)],
      dwell: ['Aktiveringstid', (v) => (v ? `${v} ms` : t('Direkt'))],
      releaseDelay: ['Darrtolerans', (v) => (v ? `${v} ms` : t('Av'))],
      lockout: ['Spärrtid', (v) => (v ? `${v} ms` : t('Av'))],
      hitSlop: ['Träffzon', (v) => (v ? `${v} px` : t('Av'))],
      dwellClick: ['Klicka genom att titta', (v) => (v ? `${v} ms` : t('Av'))],
      showPointer: ['Synlig pekare', (v) => t({ off: 'Av', small: 'Liten', large: 'Stor', xlarge: 'Extra stor' }[v] || v)],
      uiSize: ['Storlek', (v) => t({ 1: 'Normal', 1.25: 'Stor', 1.5: 'Extra stor' }[v] || v)],
    };
    const rows = Object.entries(rec.set).filter(([k]) => lab[k]).map(([k, v]) => `<li><span>${t(lab[k][0])}</span><b>${lab[k][1](v)}</b></li>`).join('');
    const cur = Number(ui.noteCount.value) || 0;
    const showFit = rec.fit != null && rec.fit < cur;
    res.innerHTML = `
      <h3>${t('Så ser din ögonstyrning ut')}</h3>
      <ul class="et-stats">
        <li><span>${t('Stadighet (spridning)')}</span><b>${etPx(d.m.prec)}</b></li>
        <li><span>${t('Träffsäkerhet (felvisning)')}</span><b>${etPx(d.m.acc)}</b></li>
        <li><span>${t('Mätningar per sekund')}</span><b>${Math.round(d.m.hz)}</b></li>
        <li><span>${t('Klick')}</span><b>${d.m.clicks ? d.m.clicks : t('inga')}</b></li>
        <li><span>${t('Pekartyp')}</span><b>${[...d.m.types].map((x) => t({ mouse: 'mus eller ögonprogram', touch: 'tryck', pen: 'penna' }[x] || x)).join(', ') || '–'}</b></li>
      </ul>
      <p class="et-kind">${t(kindText[rec.kind])}</p>
      <h3>${t('Föreslagna inställningar')}</h3>
      <ul class="et-rec">${rows}</ul>
      <p>${t('Rutorna bör vara minst')} <b>${etPx(rec.minPad)}</b>. ${rec.fit != null ? `${t('Här ryms ungefär')} <b>${rec.fit}</b> ${t('rutor')}.` : ''}</p>
      ${showFit ? `<label class="check"><input type="checkbox" id="eyetest-fit" checked /> <span>${t('Sätt antal rutor på Toner till')} ${rec.fit} ${t('(nu')} ${cur})</span></label>` : ''}
      <div class="face-btns">
        <button type="button" id="eyetest-apply" class="primary">${t('Använd förslaget')}</button>
        <button type="button" id="eyetest-again">${t('Testa igen')}</button>
        <button type="button" id="eyetest-done">${t('Stäng')}</button>
      </div>`;
  }
  const again = $('eyetest-again'); if (again) again.onclick = eyeTestStart;
  const done = $('eyetest-done'); if (done) done.onclick = () => etEl('eyetest').close();
  const apply = $('eyetest-apply');
  if (apply) apply.onclick = () => {
    applyProfile({ name: 'Ögontest', set: d.rec.set });
    if ($('eyetest-fit')?.checked && d.rec.fit) {
      ui.noteCount.value = String(d.rec.fit);
      ui.noteCount.dispatchEvent(new Event('change'));
    }
    etEl('eyetest').close();
    syncProfiles();
  };
  (apply || again || done)?.focus?.();
}

function eyeLastText() {
  const last = eyeTest.last;
  const el = $('eyetest-last');
  if (!el) return;
  el.textContent = last ? `${t('Senaste testet')}: ${t('stadighet')} ${Math.round(last.prec)} px, ${t('träffsäkerhet')} ${Math.round(last.acc)} px` : '';
}

// ---------- Körning ----------
async function eyeTestStart() {
  const dlg = etEl('eyetest');
  const run = ++eyeTest.run;
  if (!dlg.open) dlg.showModal();
  etEl('eyetest-result').hidden = true;
  etEl('eyetest-stage').hidden = false;
  const target = etEl('eyetest-target');
  const msg = etEl('eyetest-msg');
  const stage = etEl('eyetest-stage');
  const clicks = { n: 0 };
  const types = new Set();
  let cur = null; // { samples, t0, targetPos }
  let total = 0;
  const onMove = (e) => {
    types.add(e.pointerType || 'mouse');
    if (cur && performance.now() - cur.t0 >= eyeTest.ms.settle) cur.samples.push({ x: e.clientX, y: e.clientY });
    total++;
  };
  const onDown = (e) => { if (e.target.closest('#eyetest-close')) return; clicks.n++; types.add(e.pointerType || 'mouse'); };
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerdown', onDown, true);
  const results = [];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    msg.textContent = t('Titta på punkten. Klicka inte.');
    for (let i = 0; i < eyeTest.targets.length; i++) {
      if (run !== eyeTest.run) return;
      const tp = eyeTest.targets[i];
      target.hidden = false;
      target.style.left = `${tp.x * 100}%`;
      target.style.top = `${tp.y * 100}%`;
      await wait(eyeTest.ms.pause);
      const b = target.getBoundingClientRect();
      const center = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
      msg.textContent = `${t('Titta på punkten. Klicka inte.')} (${i + 1}/${eyeTest.targets.length})`;
      cur = { samples: [], t0: performance.now(), pos: center };
      await wait(eyeTest.ms.settle + eyeTest.ms.hold);
      if (run !== eyeTest.run) return;
      (eyeTest.raw ||= []).push(cur.samples);
      results.push(eyeMeasure(cur.samples, center));
      cur.done = true;
    }
  } finally {
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerdown', onDown, true);
  }
  if (run !== eyeTest.run) return;
  target.hidden = true;
  const good = results.filter(Boolean);
  let m = null;
  if (good.length) {
    const mean = (k) => good.reduce((s, r) => s + r[k], 0) / good.length;
    const secs = (eyeTest.ms.hold * good.length) / 1000;
    m = { prec: mean('prec'), acc: mean('acc'), hz: good.reduce((s, r) => s + r.n, 0) / secs, clicks: clicks.n, types };
  } else if (types.size || clicks.n) {
    m = null;
  }
  const rec = m ? eyeRecommend(m, eyePlayArea()) : null;
  eyeTest.data = { m, rec, parts: results };
  if (m) {
    eyeTest.last = { prec: m.prec, acc: m.acc, t: Date.now() };
    try { localStorage.setItem('hoverPadsEyeTest', JSON.stringify(eyeTest.last)); } catch { /* ingen lagring */ }
    eyeLastText();
  }
  eyeShowResult(eyeTest.data);
}

function setupEyeTest() {
  if (!$('eyetest')) return;
  try { eyeTest.last = JSON.parse(localStorage.getItem('hoverPadsEyeTest') || 'null'); } catch { eyeTest.last = null; }
  if (!eyeTest.last || !Number.isFinite(eyeTest.last.prec)) eyeTest.last = null;
  eyeLastText();
  $('eyetest-start').addEventListener('click', eyeTestStart);
  $('eyetest-close').addEventListener('click', () => $('eyetest').close());
  $('eyetest').addEventListener('close', () => { eyeTest.run++; });
}
