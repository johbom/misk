// Byst: en stiliserad skulptur som följer ansiktet (js/face.js ger värdena). Ligger på spelsidan, antingen som bakgrund
// eller infälld bild, och kan ligga ovanpå kamerabilden eller stå ensam (kameran används ändå för att läsa ansiktet).
// Lätt av design: en enda liten canvas med vektorformer, inga bilder och ingen extra modell. Den ritas bara när ett nytt
// värde kommit (högst ~30 gånger i sekunden, samma takt som spårningen), bara på spelsidorna och bara när bysten är vald.
// Undantag: robotens antenn är en fjäder som svänger efter huvudets rörelser och ritas om (rAF) tills den lugnat sig.
// Värdena är de normaliserade (−1…+1 / 0…1) som kopplingarna använder, så kalibreringen, omfånget och dödzonen gäller.
const FACE_MASK = { cv: null, cx: null, key: '', v: {}, t: 0, ant: null, raf: 0 };
const FM_KEYS = ['yaw', 'pitch', 'roll', 'blinkL', 'blinkR', 'mouthOpen', 'smile', 'mouthWidth', 'tongueOut',
  'browL', 'browR', 'gazeX', 'gazeY', 'wide', 'squint', 'smileL', 'smileR', 'frown', 'pucker', 'cheek', 'sneer'];
const FM_GOLD = '#c9a24b';

function faceMaskMode() { return ui.faceMask ? ui.faceMask.value : 'off'; }

// Färgen i en lista; ett gammalt eller ogiltigt sparat värde ger listans förval
const fmPick = (sel) => sel.value || sel.querySelector('[selected]')?.value || sel.options[0].value;

// Ljusare/mörkare variant av en färg (#rrggbb), amt −1…+1
function fmRgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function fmShade(hex, amt) {
  const f = (v) => Math.round(Math.max(0, Math.min(255, amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  const [r, g, b] = fmRgb(hex);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
// Lysfärg för robotens ögon och antenn: mörka färger lyfts så att de lyser
function fmGlow(hex) { const [r, g, b] = fmRgb(hex); return fmShade(hex, (0.3 * r + 0.59 * g + 0.11 * b) < 140 ? 0.55 : 0.1); }

// Fjädern i robotens antenn: spetsen hänger efter huvudets rörelse (massa på en fjäder, svagt dämpad)
function fmAntenna(base, rest, now) {
  let a = FACE_MASK.ant;
  if (!a) a = FACE_MASK.ant = { x: rest[0], y: rest[1], vx: 0, vy: 0, t: now };
  const dt = Math.min(0.05, Math.max(0, (now - a.t) / 1000)); a.t = now;
  const k = 220, c = 7.5; // styvhet och dämpning (ger några tydliga svängningar)
  for (let n = Math.ceil(dt / 0.008), h = dt / (n || 1), i = 0; i < n; i++) {
    a.vx += (k * (rest[0] - a.x) - c * a.vx) * h; a.vy += (k * (rest[1] - a.y) - c * a.vy) * h;
    a.x += a.vx * h; a.y += a.vy * h;
  }
  a.dx = Math.max(-34, Math.min(34, a.x - rest[0])); a.dy = Math.max(-34, Math.min(34, a.y - rest[1]));
  a.live = Math.abs(a.dx) + Math.abs(a.dy) > 0.25 || Math.abs(a.vx) + Math.abs(a.vy) > 1.5;
  return a;
}

function faceMaskDraw(v) {
  if (faceMaskMode() === 'off' || !isPlayTab()) return;
  const m = FACE_MASK;
  m.v = {}; for (const k of FM_KEYS) m.v[k] = Math.round(((v && v[k]) || 0) * 50) / 50; // under 2 % ritas inte om
  faceMaskRender();
}

function faceMaskRender() {
  const m = FACE_MASK;
  m.raf = 0;
  if (faceMaskMode() === 'off' || !isPlayTab()) return;
  const g = m.v;
  const skin = fmPick(ui.faceSkin), hair = fmPick(ui.faceHair), shirt = fmPick(ui.faceShirt);
  let fig = ui.faceFigure.value; if (!['lion', 'fox', 'robot'].includes(fig)) fig = 'human';
  const now = performance.now();
  const yaw = g.yaw || 0, pitch = g.pitch || 0, roll = g.roll || 0;
  const hx = 160 + yaw * 26, hy = 150 - pitch * 12, rot = roll * 0.38;
  let ant = null;
  if (fig === 'robot') { // fjäderns fäste (huvudets topp) och vilopunkt, i bildens koordinater
    const bx = hx + 100 * Math.sin(rot), by = hy - 100 * Math.cos(rot), L = 46;
    ant = fmAntenna([bx, by], [bx + L * Math.sin(rot), by - L * Math.cos(rot)], now);
    ant.bx = bx; ant.by = by; ant.rx = bx + L * Math.sin(rot); ant.ry = by - L * Math.cos(rot);
  } else FACE_MASK.ant = null;
  const key = FM_KEYS.map((k) => g[k]).join() + skin + hair + shirt + fig + (ant ? `${Math.round(ant.dx * 4)},${Math.round(ant.dy * 4)}` : '');
  const settled = !ant || !ant.live;
  if (key === m.key && settled) return;
  m.key = key;
  if (!m.cv) {
    m.cv = $('face-mask');
    if (!m.cv) return;
    m.cx = m.cv.getContext('2d');
  }
  fmPaint(m.cx, g, { skin, hair, shirt, fig, ant, hx, hy, rot });
  if (ant && ant.live) m.raf = requestAnimationFrame(faceMaskRender); // fjädern svänger vidare tills den lugnat sig
}

function fmPaint(c, g, o) {
  const { skin, hair, shirt, fig, ant, hx, hy, rot } = o;
  const yaw = g.yaw || 0, pitch = g.pitch || 0, open = g.mouthOpen || 0;
  const robot = fig === 'robot', cat = fig === 'lion', fox = fig === 'fox'; // (cat = lejon)
  const hairLen = ui.faceHairLen.value || 'long';
  const gold = FM_GOLD, line = fmShade(skin, -0.55);
  c.setTransform(1.5, 0, 0, 1.5, 0, 0); // ritytan är 320×360, canvasen 480×540 (skarpt på retina)
  c.translate(160, 360); c.scale(0.9, 0.9); c.translate(-160, -360); // lite luft upptill: öron och antenn får plats
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 480, 540); c.restore();
  c.lineCap = 'round'; c.lineJoin = 'round';
  const lg = (x0, y0, x1, y1, ...stops) => { const gr = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, col]) => gr.addColorStop(p, col)); return gr; };

  // ---------- Axlar och hals (står stilla) ----------
  if (robot) {
    // hals: kromringar
    c.fillStyle = lg(138, 0, 182, 0, [0, fmShade(skin, -0.4)], [.45, fmShade(skin, 0.4)], [1, fmShade(skin, -0.45)]);
    c.fillRect(140, 196, 40, 76);
    c.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 206; y < 262; y += 11) c.fillRect(140, y, 40, 2.5);
    // skal
    c.fillStyle = lg(0, 250, 0, 360, [0, fmShade(shirt, 0.18)], [1, fmShade(shirt, -0.45)]);
    c.beginPath(); c.moveTo(0, 360); c.lineTo(0, 330); c.quadraticCurveTo(10, 276, 112, 258); c.lineTo(208, 258); c.quadraticCurveTo(310, 276, 320, 330); c.lineTo(320, 360); c.closePath(); c.fill();
    c.strokeStyle = gold; c.lineWidth = 1.6; c.beginPath(); c.moveTo(112, 258); c.quadraticCurveTo(160, 276, 208, 258); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 2; c.beginPath(); c.moveTo(30, 318); c.quadraticCurveTo(40, 284, 110, 270); c.stroke();
    const gl = fmGlow(hair); c.fillStyle = gl; c.shadowColor = gl; c.shadowBlur = 12; c.beginPath(); c.arc(160, 304, 7, 0, 7); c.fill(); c.shadowBlur = 0;
    c.strokeStyle = gold; c.lineWidth = 1.4; c.beginPath(); c.arc(160, 304, 13, 0, 7); c.stroke();
  } else {
    // hals med skuggning
    c.fillStyle = lg(136, 0, 184, 0, [0, fmShade(skin, -0.15)], [.4, skin], [1, fmShade(skin, -0.38)]);
    c.beginPath(); c.moveTo(138, 190); c.lineTo(182, 190); c.lineTo(188, 268); c.lineTo(132, 268); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(160, 214, 34, 18, 0, 0, 7); c.fill(); // skugga under hakan
    // klädsel: stramt skuldrat plagg med djup V-ringning och guldkant
    c.fillStyle = lg(0, 250, 0, 360, [0, fmShade(shirt, 0.2)], [1, fmShade(shirt, -0.35)]);
    c.beginPath(); c.moveTo(0, 360); c.lineTo(4, 322); c.quadraticCurveTo(12, 270, 112, 254); c.lineTo(160, 318); c.lineTo(208, 254); c.quadraticCurveTo(308, 270, 316, 322); c.lineTo(320, 360); c.closePath(); c.fill();
    c.fillStyle = lg(112, 0, 208, 0, [0, fmShade(skin, -0.2)], [.5, skin], [1, fmShade(skin, -0.3)]); // bröstet i V:et
    c.beginPath(); c.moveTo(112, 254); c.lineTo(160, 318); c.lineTo(208, 254); c.quadraticCurveTo(160, 276, 112, 254); c.closePath(); c.fill();
    c.strokeStyle = gold; c.lineWidth = 1.8; c.beginPath(); c.moveTo(112, 254); c.lineTo(160, 318); c.lineTo(208, 254); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(60, 360); c.quadraticCurveTo(70, 296, 118, 270); c.moveTo(260, 360); c.quadraticCurveTo(250, 296, 202, 270); c.stroke();
  }

  // ---------- Antennen (robot): fjäder bakom huvudet ----------
  if (ant) {
    const gl = fmGlow(hair), px = ant.rx + ant.dx, py = ant.ry + ant.dy;
    const cx = ant.bx + (ant.rx - ant.bx) * 0.5 + ant.dx * 0.15, cy = ant.by + (ant.ry - ant.by) * 0.5 + ant.dy * 0.15;
    const at = (t) => [(1 - t) * (1 - t) * ant.bx + 2 * (1 - t) * t * cx + t * t * px, (1 - t) * (1 - t) * (ant.by + 4) + 2 * (1 - t) * t * cy + t * t * py];
    c.strokeStyle = fmShade(skin, -0.25); c.lineWidth = 3.2; c.beginPath(); c.moveTo(...at(0)); for (let t = 0.05; t <= 1.001; t += 0.05) c.lineTo(...at(t)); c.stroke();
    c.strokeStyle = fmShade(skin, 0.5); c.lineWidth = 2; // spiralen längst ned: en riktig fjäder
    for (let i = 0; i < 7; i++) { const t = 0.03 + i * 0.055, [x, y] = at(t), [x2, y2] = at(t + 0.03); c.beginPath(); c.moveTo(x - 6, y + 1.5); c.lineTo(x2 + 6, y2 - 1.5); c.stroke(); }
    c.fillStyle = gl; c.shadowColor = gl; c.shadowBlur = 16; c.beginPath(); c.arc(px, py, 8, 0, 7); c.fill(); c.shadowBlur = 0;
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(px - 2.5, py - 2.5, 2.2, 0, 7); c.fill();
  }

  // ---------- Huvudet: lutar (roll), flyttar sig lite (vrid, nick); dragen glider åt sidan ----------
  c.save();
  c.translate(hx, hy);
  c.rotate(rot);
  const puff = 1 + (g.cheek || 0) * 0.07;
  const shade = (x0, y0, x1, y1) => lg(x0, y0, x1, y1, [0, fmShade(skin, 0.24)], [.5, skin], [1, fmShade(skin, -0.34)]);
  const hairG = lg(-70, -100, 70, 20, [0, fmShade(hair, 0.35)], [.45, hair], [1, fmShade(hair, -0.4)]);
  const sheen = (d) => { c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 2; c.stroke(d); };

  if (robot) {
    // kantigt retrohuvud i krom med nitar, öronskålar och en glimt på sidan
    c.fillStyle = lg(-74, 0, 74, 0, [0, fmShade(skin, -0.35)], [.22, fmShade(skin, 0.5)], [.55, skin], [1, fmShade(skin, -0.5)]);
    c.strokeStyle = fmShade(skin, -0.6); c.lineWidth = 2;
    c.beginPath(); c.roundRect(-72, -84, 144, 172, 38); c.fill(); c.stroke();
    for (const s of [-1, 1]) {
      c.fillStyle = fmShade(skin, -0.3); c.strokeStyle = gold; c.lineWidth = 1.4; c.beginPath(); c.ellipse(s * 77, 14, 9, 24, 0, 0, 7); c.fill(); c.stroke();
      c.fillStyle = gold; c.beginPath(); c.arc(s * 77, 14, 3, 0, 7); c.fill();
      c.fillStyle = 'rgba(0,0,0,.35)'; for (const y of [-60, 66]) { c.beginPath(); c.arc(s * 58, y, 3, 0, 7); c.fill(); } // nitar
    }
    c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-60, -58); c.quadraticCurveTo(0, -66, 60, -58); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-52, -70); c.quadraticCurveTo(-62, -30, -60, 20); c.stroke();
  } else if (cat) {
    // lejon: bred ansiktsform, små runda öron och en kort, tät man som bara ramar in ansiktet
    const tuft = (ang, len, w) => {
      const x0 = Math.cos(ang) * 74, y0 = Math.sin(ang) * 90 + 6, nx = Math.cos(ang), ny = Math.sin(ang), px = -ny, py = nx;
      c.beginPath(); c.moveTo(x0 - px * w, y0 - py * w);
      c.quadraticCurveTo(x0 + nx * len * 0.55 - px * w * 0.8 + px * 5, y0 + ny * len * 0.55 - py * w * 0.8 + py * 5, x0 + nx * len, y0 + ny * len);
      c.quadraticCurveTo(x0 + nx * len * 0.5 + px * w * 0.8 + px * 5, y0 + ny * len * 0.5 + py * w * 0.8 + py * 5, x0 + px * w, y0 + py * w); c.closePath(); c.fill();
    };
    c.fillStyle = fmShade(hair, -0.3); for (let a = 2.1, i = 0; a < 7.3; a += 0.27, i++) tuft(a, 24 + (i % 2) * 6, 12);
    c.fillStyle = hairG; for (let a = 2.24, i = 0; a < 7.2; a += 0.27, i++) tuft(a, 15 + (i % 3) * 4, 11);
    for (const s of [-1, 1]) { c.fillStyle = shade(-s * 20, -110, s * 40, -60); c.strokeStyle = line; c.lineWidth = 1.5; c.beginPath(); c.arc(s * 50, -88, 16, 0, 7); c.fill(); c.stroke(); c.fillStyle = fmShade(hair, -0.15); c.beginPath(); c.arc(s * 50, -87, 8, 0, 7); c.fill(); }
    c.fillStyle = shade(-60, -90, 60, 90); c.strokeStyle = line; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(0, -90); c.bezierCurveTo(54 * puff, -90, 76 * puff, -40, 72 * puff, 10); c.bezierCurveTo(68 * puff, 56, 42, 94, 0, 98); c.bezierCurveTo(-42, 94, -68 * puff, 56, -72 * puff, 10); c.bezierCurveTo(-76 * puff, -40, -54 * puff, -90, 0, -90); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(0,0,0,.07)'; c.beginPath(); c.moveTo(-70, -22); c.quadraticCurveTo(0, -34, 70, -22); c.lineTo(70, -8); c.quadraticCurveTo(0, -20, -70, -8); c.closePath(); c.fill(); // tung pannrygg
    const mg = lg(0, 30, 0, 90, [0, fmShade(skin, 0.5)], [1, fmShade(skin, 0.25)]);
    c.fillStyle = mg; c.beginPath(); c.ellipse(-17, 58, 22, 22, 0, 0, 7); c.ellipse(17, 58, 22, 22, 0, 0, 7); c.fill(); // morrhårskuddar
    c.fillStyle = 'rgba(0,0,0,.22)'; for (const s of [-1, 1]) for (const [dx, dy] of [[14, 50], [24, 56], [16, 62]]) { c.beginPath(); c.arc(s * dx, dy, 1.4, 0, 7); c.fill(); }
  } else if (fox) {
    for (const s of [-1, 1]) { // stora, spetsiga öron med mörka toppar
      c.fillStyle = shade(-s * 30, -120, s * 60, -30); c.strokeStyle = line; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(s * 70, -26); c.bezierCurveTo(s * 86, -80, s * 74, -122, s * 64, -150); c.bezierCurveTo(s * 40, -128, s * 18, -108, s * 6, -84); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = fmShade(hair, -0.1); c.beginPath(); c.moveTo(s * 77, -66); c.bezierCurveTo(s * 74, -100, s * 70, -126, s * 64, -150); c.bezierCurveTo(s * 54, -138, s * 44, -126, s * 38, -112); c.bezierCurveTo(s * 56, -104, s * 68, -88, s * 77, -66); c.fill();
      c.fillStyle = fmShade(skin, 0.7); c.beginPath(); c.moveTo(s * 58, -42); c.bezierCurveTo(s * 62, -70, s * 56, -88, s * 48, -100); c.bezierCurveTo(s * 34, -88, s * 24, -76, s * 16, -66); c.closePath(); c.fill();
    }
    c.fillStyle = shade(-60, -90, 60, 90); c.strokeStyle = line; c.lineWidth = 1.6; // ansikte: brett upptill, smalt nedtill
    c.beginPath(); c.moveTo(0, -86); c.bezierCurveTo(54 * puff, -86, 84 * puff, -40, 80 * puff, 2); c.bezierCurveTo(76 * puff, 34, 34, 76, 0, 108); c.bezierCurveTo(-34, 76, -76 * puff, 34, -80 * puff, 2); c.bezierCurveTo(-84 * puff, -40, -54 * puff, -86, 0, -86); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = fmShade(skin, 0.78); // ljus mask över nos och kinder
    c.beginPath(); c.moveTo(0, 12); c.bezierCurveTo(22, 16, 56, 6, 79, 0); c.bezierCurveTo(74, 34, 36, 74, 0, 108); c.bezierCurveTo(-36, 74, -74, 34, -79, 0); c.bezierCurveTo(-56, 6, -22, 16, 0, 12); c.closePath(); c.fill();
    c.fillStyle = fmShade(hair, -0.1); c.beginPath(); c.moveTo(-6, -84); c.quadraticCurveTo(0, -50, 0, 6); c.quadraticCurveTo(0, -50, 6, -84); c.closePath(); c.fill(); // mörk pannlinje
  } else {
    // människa: hår bakom (längd väljs), skulpterat ansikte, svept lugg framför
    const back = {
      long: () => { c.moveTo(-60, -60); c.bezierCurveTo(-96, -40, -92, 60, -84, 130); c.quadraticCurveTo(-60, 150, -34, 132); c.lineTo(-40, 20); c.lineTo(46, 20); c.lineTo(52, 118); c.quadraticCurveTo(76, 126, 80, 104); c.bezierCurveTo(88, 40, 84, -40, 56, -62); },
      mid: () => { c.moveTo(-60, -60); c.bezierCurveTo(-96, -40, -92, 34, -86, 96); c.quadraticCurveTo(-60, 112, -34, 98); c.lineTo(-40, 20); c.lineTo(46, 20); c.lineTo(50, 90); c.quadraticCurveTo(76, 100, 82, 80); c.bezierCurveTo(88, 30, 84, -40, 56, -62); },
      bob: () => { c.moveTo(-60, -60); c.bezierCurveTo(-92, -40, -90, 10, -80, 64); c.quadraticCurveTo(-58, 80, -36, 62); c.lineTo(-40, 20); c.lineTo(46, 20); c.lineTo(42, 60); c.quadraticCurveTo(64, 80, 80, 62); c.bezierCurveTo(90, 10, 84, -40, 56, -62); },
    }[hairLen];
    if (back) { c.fillStyle = hairG; c.beginPath(); back(); c.closePath(); c.fill(); }
    else { // kort: öronen syns
      c.fillStyle = skin; c.strokeStyle = line; c.lineWidth = 1.4;
      for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 62, 6, 9, 17, s * 0.1, 0, 7); c.fill(); c.stroke(); c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.ellipse(s * 62, 7, 4, 10, 0, 0, 7); c.fill(); c.fillStyle = skin; }
    }
    c.fillStyle = shade(-60, -90, 60, 90); c.strokeStyle = line; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, -98); c.bezierCurveTo(48 * puff, -98, 66 * puff, -52, 62 * puff, -8); c.bezierCurveTo(58 * puff, 40, 36, 86, 0, 102); c.bezierCurveTo(-36, 86, -58 * puff, 40, -62 * puff, -8); c.bezierCurveTo(-66 * puff, -52, -48 * puff, -98, 0, -98); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(0,0,0,.09)'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 58, 6); c.bezierCurveTo(s * 50, 34, s * 34, 62, s * 12, 84); c.bezierCurveTo(s * 34, 58, s * 46, 36, s * 46, 16); c.closePath(); c.fill(); } // käklinjens skugga
  }

  const fx = yaw * 22, fy = -pitch * 8;     // ansiktsdragens förskjutning
  const sq = 1 - Math.abs(yaw) * 0.12;       // lite smalare när huvudet är vridet
  const lipRose = 'rgba(150,56,72,.78)';
  const ink = robot ? fmGlow(hair) : '#1c1418';

  // ---------- Ögon ----------
  const eyeY = robot ? -14 : fox ? 2 : cat ? -2 : -6;
  const eye = (x, blink) => {
    const s = Math.sign(x), ex = x * sq + fx, ey = eyeY + fy;
    const op = Math.max(0, (1 - blink) * (1 + (g.wide || 0) * 0.35) * (1 - (g.squint || 0) * 0.45));
    const gx = (g.gazeX || 0) * 6 + yaw * 4, gy = -(g.gazeY || 0) * 3.5 + pitch * -2;
    const w = robot ? 20 : cat || fox ? 19 : 17;
    if (robot) { // stora kupolögon: glas med lysande iris, och ett metallock som sänks vid blink och kisning
      const R = 22, gl = fmGlow(hair), cl = Math.max(0, Math.min(1, 1 - op)), big = 1 + (g.wide || 0) * 0.3;
      c.fillStyle = '#0b0e13'; c.strokeStyle = gold; c.lineWidth = 3; c.beginPath(); c.arc(ex, ey, R + 3, 0, 7); c.fill(); c.stroke();
      c.save(); c.beginPath(); c.arc(ex, ey, R, 0, 7); c.clip();
      const px = ex + gx * 1.7, py = ey + gy * 1.7;
      const rg = c.createRadialGradient(px, py, 1, px, py, 12 * big); rg.addColorStop(0, '#fff'); rg.addColorStop(.35, gl); rg.addColorStop(1, fmShade(hair, -0.5));
      c.fillStyle = rg; c.shadowColor = gl; c.shadowBlur = 12; c.beginPath(); c.arc(px, py, 11 * big, 0, 7); c.fill(); c.shadowBlur = 0;
      c.fillStyle = '#05070a'; c.beginPath(); c.arc(px, py, 4.5, 0, 7); c.fill();
      c.fillStyle = lg(0, ey - R, 0, ey + R, [0, fmShade(skin, 0.4)], [1, fmShade(skin, -0.3)]); c.fillRect(ex - R, ey - R - 1, R * 2, cl * (R * 2 + 2) + 1); // locket
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(ex - R, ey - R + cl * (R * 2), R * 2, 2);
      c.restore();
      c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(ex - 8, ey - 9, 5, 2.6, -0.6, 0, 7); c.fill(); // glans i glaset
      return;
    }
    const tilt = cat || fox ? -3.5 : -1.2; // yttre hörnet något högre
    const ix = ex - s * w * 0.92, ox = ex + s * w * 0.92, iy = ey + 2, oy = ey + tilt;
    const almond = () => { c.beginPath(); c.moveTo(ix, iy); c.quadraticCurveTo(ex, ey - 13 * op - 1, ox, oy); c.quadraticCurveTo(ex, ey + 8 * op + 1, ix, iy); c.closePath(); };
    if (op < 0.14) { // slutet öga: en mjuk lins med fransar
      c.strokeStyle = ink; c.lineWidth = 2.6; c.beginPath(); c.moveTo(ix, iy); c.quadraticCurveTo(ex, ey + 6, ox, oy); c.stroke();
    } else {
      c.save(); almond(); c.clip();
      c.fillStyle = '#efeae2'; c.fillRect(ex - 24, ey - 20, 48, 40);
      const px = ex + gx, py = ey + gy - 1, ir = cat || fox ? '#c8962e' : '#6e4e2e';
      const rg = c.createRadialGradient(px, py, 1, px, py, 10); rg.addColorStop(0, fmShade(ir, 0.25)); rg.addColorStop(.75, ir); rg.addColorStop(1, fmShade(ir, -0.6));
      c.fillStyle = rg; c.beginPath(); c.arc(px, py, 9.5, 0, 7); c.fill();
      c.fillStyle = '#0c0a0c'; c.beginPath(); c.ellipse(px, py, cat || fox ? 2.2 : 4.2, cat || fox ? 8.5 : 4.2, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(px - 3, py - 3.5, 1.7, 0, 7); c.fill();
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(ex - 24, ey - 20, 48, 9 + 6 * (1 - op)); // lockets skugga
      c.restore();
      c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(ix + s * 3, iy + 1); c.quadraticCurveTo(ex, ey + 8 * op + 1, ox, oy + 1); c.stroke(); // underlock
      c.strokeStyle = ink; c.lineWidth = 3; c.beginPath(); c.moveTo(ix, iy); c.quadraticCurveTo(ex, ey - 13 * op - 1, ox, oy); c.stroke(); // övre lock
    }
    // ögonlinjens vinge
    c.strokeStyle = ink; c.lineWidth = 2.4; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + s * (cat ? 8 : 6), oy - (cat ? 1.5 : 3.5)); c.stroke();
  };
  eye(-30, g.blinkL || 0); eye(30, g.blinkR || 0);

  // ---------- Ögonbryn: avsmalnande bågar, upp/ned per öga; sänkta bryn lutar inåt ----------
  const brow = (x, val) => {
    const s = Math.sign(x), ex = x * sq + fx;
    const lift = -val * 11 - (g.wide || 0) * 3, tilt = val < 0 ? -val * 6 : 0;
    const by = eyeY - (robot ? 34 : 24) + fy + lift, inx = ex - s * 19, outx = ex + s * 19;
    const col = robot ? fmGlow(hair) : fmShade(hair, cat || fox ? 0.1 : -0.15);
    if (robot) { c.shadowColor = col; c.shadowBlur = 8; c.strokeStyle = col; c.lineWidth = 4.5; c.beginPath(); c.moveTo(inx, by + tilt); c.quadraticCurveTo(ex, by - 6 - Math.max(0, val) * 4, outx, by - 1); c.stroke(); c.shadowBlur = 0; return; }
    c.fillStyle = col;
    c.beginPath(); c.moveTo(inx, by + 1 + tilt);
    c.bezierCurveTo(ex - s * 6, by - 7 - Math.max(0, val) * 3, ex + s * 8, by - 9 - Math.max(0, val) * 3, outx, by + 3);
    c.bezierCurveTo(ex + s * 8, by - 3, ex - s * 6, by - 2, inx, by + 1 + tilt); c.fill();
  };
  brow(-30, g.browL || 0); brow(30, g.browR || 0);

  // ---------- Näsa ----------
  const nx = fx * 0.95, ny = (robot ? 26 : fox ? 68 : cat ? 38 : 28) + fy - (g.sneer || 0) * 3;
  if (robot) { // knappnäsa och kinder som lyser när roboten ler
    c.fillStyle = lg(0, ny - 6, 0, ny + 6, [0, fmShade(gold, 0.4)], [1, fmShade(gold, -0.3)]); c.beginPath(); c.arc(nx, ny, 6, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1; c.stroke();
    const gl = fmGlow(hair), glow = Math.min(1, 0.12 + ((g.smileL || 0) + (g.smileR || 0)) * 0.55 + (g.cheek || 0));
    c.fillStyle = gl; c.globalAlpha = glow; c.shadowColor = gl; c.shadowBlur = 14 * glow;
    for (const x of [-52, 52]) { c.beginPath(); c.ellipse(x * sq + fx * 0.6, 34 + fy, 8, 5.5, 0, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.shadowBlur = 0;
  }
  else if (cat) { c.fillStyle = '#2a1b1e'; c.beginPath(); c.moveTo(nx - 14, ny - 6); c.quadraticCurveTo(nx, ny - 12, nx + 14, ny - 6); c.quadraticCurveTo(nx + 10, ny + 8, nx, ny + 12); c.quadraticCurveTo(nx - 10, ny + 8, nx - 14, ny - 6); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(nx - 4, ny - 5, 4, 1.8, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(nx, ny - 14); c.lineTo(nx, ny - 40); c.stroke(); }
  else if (fox) { c.fillStyle = '#17110f'; c.beginPath(); c.moveTo(nx - 11, ny - 2); c.quadraticCurveTo(nx, ny - 8, nx + 11, ny - 2); c.quadraticCurveTo(nx + 8, ny + 10, nx, ny + 13); c.quadraticCurveTo(nx - 8, ny + 10, nx - 11, ny - 2); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(nx - 3, ny - 2, 3.5, 1.6, 0, 0, 7); c.fill(); }
  else if (!robot) {
    c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 3; c.beginPath(); c.moveTo(nx - 6 + yaw * 3, -6 + fy); c.bezierCurveTo(nx - 10, 12, nx - 12, 22, nx - 10, ny); c.stroke(); // nässkugga
    c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 2; c.beginPath(); c.moveTo(nx - 11, ny + 1); c.quadraticCurveTo(nx, ny + 8, nx + 11, ny + 1); c.stroke(); // näsvingar
    c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.ellipse(nx + 1, ny - 3, 4, 7, 0, 0, 7); c.fill();
  }

  // ---------- Mun ----------
  // bredd (smal–bred), leende var för sig på sidorna, sur mun, rund/puckel mun och öppen (underläppen nedåt)
  const sm = ((g.smileL || 0) + (g.smileR || 0)) / 2, pk = g.pucker || 0, fr = g.frown || 0;
  const mw = (fox ? 16 : 22 + (g.mouthWidth || 0) * 11 + sm * 9) * (1 - pk * 0.5);
  const mx = fx * 0.9, my = (robot ? 62 : fox ? 88 : cat ? 68 : 56) + fy;
  const upL = (g.smileL || 0) * 11 - fr * 6, upR = (g.smileR || 0) * 11 - fr * 6, dn = open * 26 + pk * 8;
  const yL = my - upL, yR = my - upR, cT = my + 4 - pk * 3 - (upL + upR) * 0.12, cB = cT + 2 + dn * 2;
  const mT = (yL + yR) / 4 + cT / 2, mB = (yL + yR) / 4 + cB / 2; // överkantens och underkantens mittpunkt
  const top = (move) => { if (move) c.moveTo(mx - mw, yL); c.quadraticCurveTo(mx, cT, mx + mw, yR); };
  const bot = (move) => { if (move) c.moveTo(mx - mw, yL); c.quadraticCurveTo(mx, cB, mx + mw, yR); };
  if (robot) { // gallermun: svart panel med lysande tänder, och en tunga som kan sticka ut
    const gl = fmGlow(hair), cR = cT + 2 * (8 + dn), mid = (yL + yR) / 4 + cR / 2;
    const panel = () => { c.beginPath(); c.moveTo(mx - mw - 4, yL - 3); c.quadraticCurveTo(mx, cT - 6, mx + mw + 4, yR - 3); c.lineTo(mx + mw + 4, yR + 5); c.quadraticCurveTo(mx, cR + 6, mx - mw - 4, yL + 5); c.closePath(); };
    c.fillStyle = '#080a0e'; c.strokeStyle = gold; c.lineWidth = 1.6; panel(); c.fill(); c.stroke();
    c.save(); panel(); c.clip(); c.fillStyle = gl; c.shadowColor = gl; c.shadowBlur = 6;
    const n = 7; for (let i = 0; i < n; i++) { const x = mx - mw + 3 + i * ((mw * 2 - 6) / (n - 1)); c.fillRect(x - 1.6, my - 14, 3.2, 40 + dn); }
    c.restore(); c.shadowBlur = 0;
    if ((g.tongueOut || 0) > 0.25) { const tg = g.tongueOut; c.fillStyle = lg(0, mid, 0, mid + 30, [0, '#ee7a92'], [1, '#c23d5a']); c.strokeStyle = 'rgba(80,10,30,.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(mx - 10, mid + 4); c.quadraticCurveTo(mx - 12, mid + 8 + tg * 22, mx, mid + 10 + tg * 24); c.quadraticCurveTo(mx + 12, mid + 8 + tg * 22, mx + 10, mid + 4); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(mx, mid + 6); c.lineTo(mx, mid + 6 + tg * 14); c.stroke(); }
  } else {
    const hole = dn > 3;
    const cavity = () => { c.beginPath(); top(true); c.quadraticCurveTo(mx, cB, mx - mw, yL); c.closePath(); };
    if (hole) { // munhålan med tänder och tunga
      c.fillStyle = '#2a0c12'; cavity(); c.fill();
      c.save(); cavity(); c.clip();
      if (!cat && !fox && open > 0.15) { c.fillStyle = '#f1ece4'; c.fillRect(mx - mw, mT - 3, mw * 2, 4 + Math.min(8, dn * 0.4)); }
      if (fox || cat) { c.fillStyle = '#f1ece4'; for (const d of [-0.6, 0.6]) { c.beginPath(); c.moveTo(mx + d * mw - 3, mT - 2); c.lineTo(mx + d * mw + 3, mT - 2); c.lineTo(mx + d * mw, mT + 4 + Math.min(6, dn * 0.3)); c.fill(); } }
      if ((g.tongueOut || 0) > 0.25) { const tg = g.tongueOut; c.fillStyle = lg(0, mT, 0, mB + 20, [0, '#d56a7c'], [1, '#a5384f']); c.beginPath(); c.ellipse(mx, mB + 2 + tg * 6, 10, 8 + tg * 12, 0, 0, 7); c.fill(); }
      c.restore();
    }
    if (!(fox || cat)) {
      // överläpp (amorbåge) och fylligare underläpp
      c.fillStyle = 'rgba(146,54,70,.9)';
      c.beginPath(); c.moveTo(mx - mw, yL); c.bezierCurveTo(mx - mw * 0.55, yL - 8, mx - 4, mT - 9, mx, mT - 4); c.bezierCurveTo(mx + 4, mT - 9, mx + mw * 0.55, yR - 8, mx + mw, yR); c.quadraticCurveTo(mx, cT, mx - mw, yL); c.closePath(); c.fill();
      c.fillStyle = 'rgba(178,78,94,.92)';
      c.beginPath(); c.moveTo(mx - mw, yL); c.quadraticCurveTo(mx, cB, mx + mw, yR); c.quadraticCurveTo(mx, cB + 16, mx - mw, yL); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(mx, mB + 5, mw * 0.38, 1.7, 0, 0, 7); c.fill(); // glans
      c.strokeStyle = 'rgba(70,20,30,.55)'; c.lineWidth = 1.2; c.beginPath(); top(true); c.stroke(); // läpparnas linje
    } else {
      c.strokeStyle = 'rgba(40,22,26,.85)'; c.lineWidth = 2;
      c.beginPath(); top(true); c.stroke(); if (hole) { c.beginPath(); bot(true); c.stroke(); }
      c.beginPath(); c.moveTo(mx, ny + (fox ? 13 : 8)); c.lineTo(mx, mT - 1); c.stroke();
    }
  }

  // ---------- Hår framför (människa): svept lugg med glans ----------
  if (!robot && !cat && !fox) {
    c.fillStyle = hairG;
    const lift = -pitch * 4;
    c.beginPath();
    if (hairLen === 'short') { // kort: tätt mot skallen, med en liten kam upptill
      c.moveTo(-63, -14); c.bezierCurveTo(-82, -92, -34, -122, 14, -116); c.bezierCurveTo(60, -112, 82, -60, 63, -10);
      c.bezierCurveTo(60, -40, 46, -58, 22, -66 + lift); c.bezierCurveTo(0, -70, -22, -76, -38, -88); c.bezierCurveTo(-52, -70, -60, -42, -63, -14);
    } else {
      c.moveTo(-64, -22); c.bezierCurveTo(-86, -98, -24, -128, 22, -112); c.bezierCurveTo(70, -98, 84, -52, 66, 4);
      c.bezierCurveTo(64, -28, 50, -52, 24, -62 + lift); c.bezierCurveTo(4, -68, -16, -76, -30, -92); c.bezierCurveTo(-48, -78, -60, -52, -64, -22);
    }
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(-44, -100); c.bezierCurveTo(-10, -118, 34, -108, 56, -80); c.stroke();
    c.beginPath(); c.moveTo(-18, -92); c.bezierCurveTo(10, -92, 38, -80, 52, -52); c.stroke();
  }
  c.restore();
}

// Viloläge (inget ansikte i bild eller figuren/färgerna ändrade): ritas om från noll
function faceMaskIdle() { FACE_MASK.key = ''; faceMaskDraw(null); }
