// Byst: en stiliserad figur som följer ansiktet (js/face.js ger värdena). Ligger på spelsidan, antingen som bakgrund
// eller infälld bild, och kan ligga ovanpå kamerabilden eller stå ensam (kameran används ändå för att läsa ansiktet).
// Lätt av design: en enda liten canvas med vektorformer, inga bilder och ingen extra modell. Den ritas bara när ett nytt
// värde kommit (högst ~30 gånger i sekunden, samma takt som spårningen), bara på spelsidorna och bara när bysten är vald.
// Undantag: robotens huvud (som Eve i Wall-E) svävar på en fjäder: det hänger efter, studsar lite och lugnar sig, och
// ritas då om (rAF) tills det stannat.
// Värdena är de normaliserade (−1…+1 / 0…1) som kopplingarna använder, så kalibreringen, omfånget och dödzonen gäller.
const FACE_MASK = { cv: null, cx: null, key: '', v: {}, ant: null, raf: 0 };
const FM_KEYS = ['yaw', 'pitch', 'roll', 'blinkL', 'blinkR', 'mouthOpen', 'smile', 'mouthWidth', 'tongueOut',
  'browL', 'browR', 'gazeX', 'gazeY', 'wide', 'squint', 'smileL', 'smileR', 'frown', 'pucker', 'cheek', 'sneer'];
const FM_GOLD = '#c9a24b';
const FM_FIGS = ['human', 'lion', 'fox', 'robot', 'sloth'];

function faceMaskMode() { return ui.faceMask ? ui.faceMask.value : 'off'; }

// Färgen i en lista; ett gammalt eller ogiltigt sparat värde ger listans förval
const fmPick = (sel) => sel.value || sel.querySelector('[selected]')?.value || sel.options[0].value;

// Ljusare/mörkare variant av en färg (#rrggbb), amt −1…+1
function fmRgb(hex) { if (hex[0] === 'r') return hex.match(/\d+/g).slice(0, 3).map(Number); const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function fmShade(hex, amt) {
  const f = (v) => Math.round(Math.max(0, Math.min(255, amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  const [r, g, b] = fmRgb(hex);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
// Lysfärg för robotens ögon: mörka färger lyfts så att de lyser
function fmMix(a, b, t) { const A = fmRgb(a), B = fmRgb(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')'; }
function fmGlow(hex) { const [r, g, b] = fmRgb(hex); return fmShade(hex, (0.3 * r + 0.59 * g + 0.11 * b) < 140 ? 0.55 : 0.1); }

// Fjädern under robothuvudet: huvudet är en massa på en fjäder som följer målpunkten (svagt dämpad, ger några studsar)
function fmSpring(rest, now) {
  let a = FACE_MASK.ant;
  if (!a) a = FACE_MASK.ant = { x: rest[0], y: rest[1], vx: 0, vy: 0, t: now };
  const dt = Math.min(0.05, Math.max(0, (now - a.t) / 1000)); a.t = now;
  const k = 190, c = 8; // styvhet och dämpning
  for (let n = Math.ceil(dt / 0.008), h = dt / (n || 1), i = 0; i < n; i++) {
    a.vx += (k * (rest[0] - a.x) - c * a.vx) * h; a.vy += (k * (rest[1] - a.y) - c * a.vy) * h;
    a.x += a.vx * h; a.y += a.vy * h;
  }
  a.dx = Math.max(-30, Math.min(30, a.x - rest[0])); a.dy = Math.max(-30, Math.min(30, a.y - rest[1]));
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
  let skin = fmPick(ui.faceSkin), hair = fmPick(ui.faceHair), shirt = fmPick(ui.faceShirt); const chr = ui.faceChar.value;
  let fig = ui.faceFigure.value; if (!FM_FIGS.includes(fig)) fig = 'human';
  if (fig === 'human' && chr === 'gips') { hair = fmShade(skin, -0.07); shirt = fmShade(skin, -0.12); } // marmor: hela bysten får hudtonens färg
  const yaw = g.yaw || 0, pitch = g.pitch || 0, roll = g.roll || 0;
  let hx = 160 + yaw * 26, hy = 150 - pitch * 12;
  const rot = roll * 0.38;
  let ant = null;
  if (fig === 'robot') { ant = fmSpring([hx, hy], performance.now()); hx += ant.dx; hy += ant.dy; } else m.ant = null;
  const key = FM_KEYS.map((k) => g[k]).join() + skin + hair + shirt + fig + chr + (ant ? `${Math.round(ant.dx * 4)},${Math.round(ant.dy * 4)}` : '');
  if (key === m.key && (!ant || !ant.live)) return;
  m.key = key;
  if (!m.cv) {
    m.cv = $('face-mask');
    if (!m.cv) return;
    m.cx = m.cv.getContext('2d');
  }
  fmPaint(m.cx, g, { skin, hair, shirt, fig, chr, hx, hy, rot });
  if (ant && ant.live) m.raf = requestAnimationFrame(faceMaskRender); // huvudet svävar vidare tills det lugnat sig
}

// Människans karaktärer: frisyr (bak/fram), skägg, mustasch, glasögon, käkens bredd, brynens tjocklek och ögonfärg
const FM_CHARS = {
  elegant: { back: 'long', front: 'locks', jaw: 0.95, iris: '#4f7fa6' },
  page: { back: 'bob', front: 'blunt', jaw: 0.95, iris: '#4a3526' },
  gent: { nolash: true, ears: true, front: 'short', beard: true, must: true, jaw: 1.2, bw: 1.6, iris: '#5a7a52' },
  prof: { nolash: true, front: 'back', must: true, glasses: true, jaw: 1.05, bw: 1.7, sideHair: true, iris: '#6b8caa' },
  gips: { ears: true, front: 'curls', plaster: true, jaw: 1.0, bw: 1.0, iris: '#d8d2c4' }, // klassisk gipsbyst: matt vit, tomma ögon, lockigt hår
};

function fmPaint(c, g, o) {
  const { skin, hair, shirt, fig, hx, hy, rot } = o;
  const yaw = g.yaw || 0, pitch = g.pitch || 0, open = g.mouthOpen || 0;
  const robot = fig === 'robot', cat = fig === 'lion', fox = fig === 'fox', sloth = fig === 'sloth'; // (cat = lejon)
  const hum = fig === 'human';
  const CH = FM_CHARS[o.chr] || FM_CHARS.elegant, jw = CH.jaw || 1;
  const gold = FM_GOLD, line = fmShade(skin, -0.55);
  const glow = fmGlow(hair);
  c.setTransform(1.5, 0, 0, 1.5, 0, 0); // ritytan är 320×360, canvasen 480×540 (skarpt på retina)
  c.translate(160, 360); c.scale(0.9, 0.9); c.translate(-160, -360); // lite luft upptill: öron och mane får plats
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 480, 540); c.restore();
  c.lineCap = 'round'; c.lineJoin = 'round';
  const lg = (x0, y0, x1, y1, ...stops) => { const gr = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, col]) => gr.addColorStop(p, col)); return gr; };
  const fur = hair, dark = fmShade(hair, -0.5); // sengångare: päls (Hår) och mörka ögonfläckar

  // ---------- Axlar, kropp och hals (står stilla) ----------
  if (robot) { // Eve: vit äggkropp som svävar under huvudet, med en mörk led och en lysande ring
    c.fillStyle = '#10141a'; c.fillRect(146, 210, 28, 50);
    c.strokeStyle = glow; c.lineWidth = 2.6; c.shadowColor = glow; c.shadowBlur = 12; c.beginPath(); c.ellipse(160, 248, 30, 7, 0, 0, 7); c.stroke(); c.shadowBlur = 0;
    const rg = c.createRadialGradient(124, 292, 8, 160, 340, 130); rg.addColorStop(0, fmShade(skin, 0.5)); rg.addColorStop(.5, skin); rg.addColorStop(1, fmShade(skin, -0.32));
    c.fillStyle = rg; c.strokeStyle = fmShade(skin, -0.4); c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(160, 352, 116, 104, 0, 0, 7); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 2; c.beginPath(); c.ellipse(160, 352, 100, 90, 0, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(108, 292, 22, 8, -0.7, 0, 7); c.fill();
  } else if (sloth) { // rund päls: kräm i magen och två armar som böjer sig in mot mitten
    const bg = c.createRadialGradient(140, 290, 10, 160, 340, 170); bg.addColorStop(0, fmShade(fur, 0.2)); bg.addColorStop(1, fmShade(fur, -0.3));
    c.fillStyle = bg; c.beginPath(); c.ellipse(160, 336, 150, 108, 0, 0, 7); c.fill();
    const bl = c.createRadialGradient(160, 300, 6, 160, 330, 74); bl.addColorStop(0, fmShade(skin, 0.25)); bl.addColorStop(1, fmShade(skin, -0.12));
    c.fillStyle = bl; c.beginPath(); c.ellipse(160, 326, 66, 76, 0, 0, 7); c.fill();
    for (const s of [-1, 1]) { // armar
      c.strokeStyle = fmShade(fur, -0.4); c.lineWidth = 36; c.beginPath(); c.moveTo(160 + s * 100, 268); c.quadraticCurveTo(160 + s * 106, 350, 160 + s * 12, 364); c.stroke();
      c.strokeStyle = fmShade(fur, -0.05); c.lineWidth = 30; c.beginPath(); c.moveTo(160 + s * 100, 268); c.quadraticCurveTo(160 + s * 106, 350, 160 + s * 12, 364); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(160 + s * (112 + i * 3), 290 + i * 14); c.quadraticCurveTo(160 + s * (118 + i * 3), 336, 160 + s * (60 - i * 4), 358 + i * 2); c.stroke(); }
    }
  } else {
    // hals med mjuk skuggning
    c.fillStyle = lg(136, 0, 184, 0, [0, fmShade(skin, -0.08)], [.4, skin], [1, fmShade(skin, -0.22)]);
    c.beginPath(); c.moveTo(138, 190); c.lineTo(182, 190); c.lineTo(188, 268); c.lineTo(132, 268); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.ellipse(160, 214, 34, 18, 0, 0, 7); c.fill(); // skugga under hakan
    // klädsel: V-ringad topp med guldkant
    c.fillStyle = lg(0, 250, 0, 360, [0, fmShade(shirt, 0.15)], [1, fmShade(shirt, -0.3)]);
    c.beginPath(); c.moveTo(0, 360); c.lineTo(4, 322); c.quadraticCurveTo(12, 270, 112, 254); c.lineTo(160, 318); c.lineTo(208, 254); c.quadraticCurveTo(308, 270, 316, 322); c.lineTo(320, 360); c.closePath(); c.fill();
    c.fillStyle = lg(112, 0, 208, 0, [0, fmShade(skin, -0.1)], [.5, skin], [1, fmShade(skin, -0.2)]); // bröstet i V:et
    c.beginPath(); c.moveTo(112, 254); c.lineTo(160, 318); c.lineTo(208, 254); c.quadraticCurveTo(160, 276, 112, 254); c.closePath(); c.fill();
    c.strokeStyle = gold; c.lineWidth = 1.6; c.beginPath(); c.moveTo(112, 254); c.lineTo(160, 318); c.lineTo(208, 254); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(60, 360); c.quadraticCurveTo(70, 296, 118, 270); c.moveTo(260, 360); c.quadraticCurveTo(250, 296, 202, 270); c.stroke();
  }

  // ---------- Huvudet: lutar (roll), flyttar sig lite (vrid, nick); dragen glider åt sidan ----------
  c.save();
  c.translate(hx, hy);
  c.rotate(rot);
  const puff = 1 + (g.cheek || 0) * 0.07;
  const shade = (x0, y0, x1, y1) => lg(x0, y0, x1, y1, [0, fmShade(skin, hum ? 0.12 : 0.24)], [.55, skin], [1, fmShade(skin, hum ? -0.15 : -0.34)]);
  const hairG = lg(-70, -100, 70, 20, [0, fmShade(hair, 0.3)], [.45, hair], [1, fmShade(hair, -0.35)]);

  if (robot) { // Eve: slät, blank äggformad skal med en svart ansiktsplatta
    const sg = c.createRadialGradient(-28, -36, 6, 0, 4, 96); sg.addColorStop(0, '#ffffff'); sg.addColorStop(.35, fmShade(skin, 0.2)); sg.addColorStop(.7, skin); sg.addColorStop(1, fmShade(skin, -0.3));
    c.fillStyle = sg; c.strokeStyle = fmShade(skin, -0.45); c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(0, -70); c.bezierCurveTo(52, -70, 82, -38, 80, 6); c.bezierCurveTo(78, 48, 44, 72, 0, 72); c.bezierCurveTo(-44, 72, -78, 48, -80, 6); c.bezierCurveTo(-82, -38, -52, -70, 0, -70); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(-36, -46, 22, 8, -0.55, 0, 7); c.fill(); // glans
    c.fillStyle = lg(-50, -30, 50, 38, [0, '#1d2a38'], [.5, '#080c11'], [1, '#03050a']); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 2; // ansiktsplatta
    c.beginPath(); c.moveTo(0, -36); c.bezierCurveTo(46, -36, 68, -20, 66, 6); c.bezierCurveTo(64, 32, 38, 44, 0, 44); c.bezierCurveTo(-38, 44, -64, 32, -66, 6); c.bezierCurveTo(-68, -20, -46, -36, 0, -36); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.moveTo(-52, -20); c.bezierCurveTo(-30, -34, 10, -34, 28, -30); c.bezierCurveTo(0, -22, -30, -8, -56, 4); c.closePath(); c.fill();
  } else if (sloth) { // sengångare: runt huvud med päls, ljus mask och mörka ögonfläckar
    const hg = c.createRadialGradient(-24, -40, 8, 0, 6, 100); hg.addColorStop(0, fmShade(fur, 0.25)); hg.addColorStop(.6, fur); hg.addColorStop(1, fmShade(fur, -0.32));
    c.fillStyle = hg; c.strokeStyle = fmShade(fur, -0.5); c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(0, 4, 84 * puff, 76, 0, 0, 7); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 1.4; for (let i = 0; i < 16; i++) { const a = 3.5 + i * 0.16, x = Math.cos(a) * 78, y = Math.sin(a) * 70 + 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x * 0.88, y * 0.88 + 2); c.stroke(); } // pälsstrån i hjässan
    const mg = c.createRadialGradient(0, 10, 6, 0, 20, 84); mg.addColorStop(0, fmShade(skin, 0.3)); mg.addColorStop(.7, skin); mg.addColorStop(1, fmShade(skin, -0.2));
    c.fillStyle = mg; c.beginPath(); c.moveTo(0, -44); c.bezierCurveTo(-14, -66, -52, -66, -66, -30); c.bezierCurveTo(-80, 6, -72, 50, -40, 70); c.bezierCurveTo(-22, 80, 22, 80, 40, 70); c.bezierCurveTo(72, 50, 80, 6, 66, -30); c.bezierCurveTo(52, -66, 14, -66, 0, -44); c.closePath(); c.fill();
  } else if (cat) {
    // lejon: bred ansiktsform, små runda öron och en kort, tät man som bara ramar in ansiktet
    const tuft = (ang, len, w) => {
      const x0 = Math.cos(ang) * 74, y0 = Math.sin(ang) * 90 + 6, nx = Math.cos(ang), ny = Math.sin(ang), px = -ny, py = nx;
      c.beginPath(); c.moveTo(x0 - px * w, y0 - py * w);
      c.quadraticCurveTo(x0 + nx * len * 0.55 - px * w * 0.8 + px * 5, y0 + ny * len * 0.55 - py * w * 0.8 + py * 5, x0 + nx * len, y0 + ny * len);
      c.quadraticCurveTo(x0 + nx * len * 0.5 + px * w * 0.8 + px * 5, y0 + ny * len * 0.5 + py * w * 0.8 + py * 5, x0 + px * w, y0 + py * w); c.closePath(); c.fill();
    };
    c.fillStyle = fmShade(hair, -0.55); for (let a = 2.05, i = 0; a < 7.35; a += 0.23, i++) tuft(a, 30 + (i % 3) * 8, 10);
    c.fillStyle = fmShade(hair, -0.2); for (let a = 2.22, i = 0; a < 7.2; a += 0.25, i++) tuft(a, 15 + (i % 3) * 5, 9);
    for (const s of [-1, 1]) { c.fillStyle = shade(-s * 20, -110, s * 40, -60); c.strokeStyle = line; c.lineWidth = 1.5; c.beginPath(); c.arc(s * 50, -88, 16, 0, 7); c.fill(); c.stroke(); c.fillStyle = fmShade(hair, -0.15); c.beginPath(); c.arc(s * 50, -87, 8, 0, 7); c.fill(); }
    c.fillStyle = shade(-60, -90, 60, 90); c.strokeStyle = line; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(0, -90); c.bezierCurveTo(54 * puff, -90, 76 * puff, -40, 72 * puff, 10); c.bezierCurveTo(68 * puff, 56, 42, 94, 0, 98); c.bezierCurveTo(-42, 94, -68 * puff, 56, -72 * puff, 10); c.bezierCurveTo(-76 * puff, -40, -54 * puff, -90, 0, -90); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(0,0,0,.07)'; c.beginPath(); c.moveTo(-70, -22); c.quadraticCurveTo(0, -34, 70, -22); c.lineTo(70, -8); c.quadraticCurveTo(0, -20, -70, -8); c.closePath(); c.fill(); // tung pannrygg
    c.fillStyle = lg(0, 30, 0, 90, [0, fmShade(skin, 0.5)], [1, fmShade(skin, 0.25)]);
    c.beginPath(); c.ellipse(-17, 58, 22, 22, 0, 0, 7); c.ellipse(17, 58, 22, 22, 0, 0, 7); c.fill(); // morrhårskuddar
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
    // människa: bakhår, öron, mjukt ansikte och skägg (framhåret ritas sist)
    const back = {
      long: () => { // vågigt, långt hår som böjer sig utåt i spetsarna
        c.moveTo(-58, -64); c.bezierCurveTo(-104, -40, -92, 14, -96, 52); c.bezierCurveTo(-100, 84, -88, 104, -82, 122); c.bezierCurveTo(-72, 142, -48, 138, -28, 122);
        c.lineTo(-27, 30); c.lineTo(27, 30); c.lineTo(28, 122); c.bezierCurveTo(48, 138, 72, 142, 82, 122); c.bezierCurveTo(88, 104, 100, 84, 96, 52); c.bezierCurveTo(92, 14, 104, -40, 58, -64);
      },
      bob: () => { c.moveTo(-60, -60); c.bezierCurveTo(-92, -40, -90, 10, -80, 64); c.quadraticCurveTo(-58, 80, -36, 62); c.lineTo(-40, 20); c.lineTo(46, 20); c.lineTo(42, 60); c.quadraticCurveTo(64, 80, 80, 62); c.bezierCurveTo(90, 10, 84, -40, 56, -62); },
    }[CH.back];
    if (back) {
      c.fillStyle = hairG; c.beginPath(); back(); c.closePath(); c.fill();
      if (CH.back === 'long') { c.strokeStyle = fmShade(hair, -0.3); c.lineWidth = 2.4; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 64, 120, 13, s < 0 ? 0.6 : 2.5, s < 0 ? 5.2 : 7.1); c.stroke(); c.beginPath(); c.arc(s * 64, 120, 6, 0, 4.6); c.stroke(); } } // lockar i spetsarna
    }
    if (CH.ears) {
      c.fillStyle = skin; c.strokeStyle = line; c.lineWidth = 1.4;
      for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 64, 6, 9, 17, s * 0.1, 0, 7); c.fill(); c.stroke(); c.fillStyle = 'rgba(0,0,0,.1)'; c.beginPath(); c.ellipse(s * 64, 7, 4, 10, 0, 0, 7); c.fill(); c.fillStyle = skin; }
    }
    c.fillStyle = shade(-60, -90, 60, 90); c.strokeStyle = line; c.lineWidth = 1.3;
    const facePath = () => { c.beginPath(); c.moveTo(0, -98); c.bezierCurveTo(54 * puff, -98, 70 * puff, -52, 65 * puff, -8); c.bezierCurveTo(60 * puff, 40, 36 * jw, 86, 0, 100); c.bezierCurveTo(-36 * jw, 86, -60 * puff, 40, -65 * puff, -8); c.bezierCurveTo(-70 * puff, -52, -54 * puff, -98, 0, -98); c.closePath(); };
    facePath(); c.fill();
    if (hum) { // mjuka, lagda skuggor och ljus i stället för platt färg
      c.save(); facePath(); c.clip();
      const blob = (x, y, rx, ry, col, a) => { const gr = c.createRadialGradient(x, y, 0, x, y, rx); gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); c.save(); c.translate(0, y); c.scale(1, ry / rx); c.translate(0, -y); c.fillStyle = gr; c.fillRect(x - rx, y - rx, rx * 2, rx * 2); c.restore(); };
      blob(0, -62, 50, 26, 'rgba(255,248,236,A)', 0.42);          // ljus panna
      blob(-4, 4, 20, 36, 'rgba(255,244,230,A)', 0.2);            // näsrygg
      for (const sd of [-1, 1]) { blob(sd * 62, 10, 22, 70, 'rgba(120,60,40,A)', 0.2); blob(sd * 40, 36, 18, 12, 'rgba(240,120,110,A)', CH.beard || CH.plaster ? 0 : 0.34); }
      blob(0, 104, 60, 24, 'rgba(110,56,40,A)', 0.3);             // skugga under hakan
      blob(0, 78, 18, 10, 'rgba(255,244,230,A)', 0.18);           // hakans ljus
      c.restore();
    }
    c.strokeStyle = line; c.lineWidth = 1.3; facePath(); c.stroke();
    if (CH.beard) { // helskägg längs käken
      c.fillStyle = lg(-60, 0, 60, 100, [0, fmShade(hair, 0.15)], [1, fmShade(hair, -0.3)]);
      c.beginPath(); c.moveTo(-65 * puff, -8); c.bezierCurveTo(-60 * puff, 40, -36 * jw, 86, 0, 100); c.bezierCurveTo(36 * jw, 86, 60 * puff, 40, 65 * puff, -8);
      c.bezierCurveTo(62, 6, 50, 22, 32, 30); c.quadraticCurveTo(0, 20, -32, 30); c.bezierCurveTo(-50, 22, -62, 6, -65 * puff, -8); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1.4; for (const x of [-30, -10, 12, 32]) { c.beginPath(); c.moveTo(x, 40); c.quadraticCurveTo(x * 0.9, 70, x * 0.6, 92); c.stroke(); }
    }
  }

  const fx = yaw * 22, fy = -pitch * 8;     // ansiktsdragens förskjutning
  const sq = 1 - Math.abs(yaw) * 0.12;       // lite smalare när huvudet är vridet
  const ink = '#1c1418';
  const eyeY = robot ? 2 : sloth ? 4 : fox ? 2 : cat ? -2 : -4;

  // Rodnad på kinderna (människan)
  if (hum && !CH.beard && !CH.plaster) { c.fillStyle = 'rgba(238,110,116,.1)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 44 * sq + fx * 0.6, 32 + fy, 11 * puff, 6.5, 0, 0, 7); c.fill(); } }
  if (hum && !CH.beard && !CH.plaster && CH.front !== 'back') { c.fillStyle = 'rgba(150,84,60,.35)'; for (const s of [-1, 1]) for (const [dx, dy] of [[-8, 0], [0, -3], [8, 1], [-3, 4], [4, 5]]) { c.beginPath(); c.arc(s * 40 * sq + fx * 0.6 + dx * s, 24 + fy + dy, 0.9, 0, 7); c.fill(); } } // fräknar

  // ---------- Ögon ----------
  const eye = (x, blink) => {
    const s = Math.sign(x), ex = x * sq + fx, ey = eyeY + fy;
    const op = Math.max(0, (1 - blink) * (1 + (g.wide || 0) * 0.35) * (1 - (g.squint || 0) * 0.45)) * (cat ? 0.8 : 1); // lejonet ser alltid ögonen smala
    const gx = (g.gazeX || 0) * 6 + yaw * 4, gy = -(g.gazeY || 0) * 3.5 + pitch * -2;
    const sm = ((g.smileL || 0) + (g.smileR || 0)) / 2;
    if (robot) { // Eve: lysande blå ovaler på den svarta plattan. Brynen och leendet visas som ögonlockets form: arg (snett ner mot mitten), ledsen (tvärtom), glad (båge)
      const W = 17 * (1 + (g.wide || 0) * 0.15), Hh = 13 * (1 + (g.wide || 0) * 0.3) * Math.min(1.3, op);
      const px = ex * 0.95 + fx * 0.3 + gx * 1.4, py = ey + gy * 1.5;
      const brow = ((g.browL || 0) + (g.browR || 0)) / 2, angry = Math.max(0, -brow), sad = Math.max(g.frown || 0, 0) * 0.8 + Math.max(0, brow) * Math.max(g.frown || 0, 0), e = Math.max(-0.8, Math.min(1, angry - sad));
      c.save(); c.beginPath(); c.moveTo(0, -34); c.bezierCurveTo(44, -34, 64, -19, 62, 6); c.bezierCurveTo(60, 30, 36, 41, 0, 41); c.bezierCurveTo(-36, 41, -60, 30, -62, 6); c.bezierCurveTo(-64, -19, -44, -34, 0, -34); c.closePath(); c.clip(); // bara på plattan
      c.fillStyle = glow; c.strokeStyle = glow; c.shadowColor = glow; c.shadowBlur = 16;
      if (sm > 0.55 && (g.wide || 0) < 0.4) { c.lineWidth = 6; c.beginPath(); c.moveTo(px - W + 2, py + 6); c.quadraticCurveTo(px, py - 14, px + W - 2, py + 6); c.stroke(); }
      else if (Hh < 2.5) { c.beginPath(); c.roundRect(px - W, py - 1.4, W * 2, 2.8, 1.4); c.fill(); }
      else {
        c.save(); c.beginPath(); c.moveTo(px - s * (W + 4), py - Hh + e * Hh * 1.15); c.lineTo(px + s * (W + 4), py - Hh - e * Hh * 0.4 - 2); c.lineTo(px + s * (W + 4), py + Hh + 4); c.lineTo(px - s * (W + 4), py + Hh + 4); c.closePath(); c.clip();
        c.beginPath(); c.ellipse(px, py, W, Hh, 0, 0, 7); c.fill(); c.restore();
      }
      c.restore(); c.shadowBlur = 0;
      return;
    }
    if (sloth) { // blanka, svarta pärlögon med glimt (ögat plattas till vid blink)
      const px = ex + gx * 0.5, py = ey + gy * 0.5, r = 10.5;
      if (op < 0.14) { c.strokeStyle = '#120a07'; c.lineWidth = 3; c.beginPath(); c.moveTo(px - 10, py); c.quadraticCurveTo(px, py + 5, px + 10, py); c.stroke(); return; }
      c.fillStyle = '#0c0706'; c.beginPath(); c.ellipse(px, py, r, r * Math.min(1.15, op), 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.92)'; c.beginPath(); c.ellipse(px - 3.6, py - 4 * Math.min(1, op), 3, 2.6, -0.5, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(px + 3.6, py + 3.4 * Math.min(1, op), 1.4, 0, 7); c.fill();
      return;
    }
    const w = cat ? 22 : fox ? 19 : 19.5, big = hum ? 17 : 13;
    const tilt = cat ? -6.5 : fox ? -3.5 : hum ? -1.5 : -1.2; // yttre hörnet något högre
    const ix = ex - s * w * 0.92, ox = ex + s * w * 0.92, iy = ey + 2, oy = ey + tilt;
    const almond = () => { c.beginPath(); c.moveTo(ix, iy); c.quadraticCurveTo(ex, ey - big * op - 1, ox, oy); c.quadraticCurveTo(ex, ey + 10 * op + 1, ix, iy); c.closePath(); };
    if (CH.plaster) { // gips: släta, tomma ögon (ett upphöjt ögonlock utan iris)
      const al = () => { c.beginPath(); c.moveTo(ix, iy); c.quadraticCurveTo(ex, ey - 14 * Math.max(op, 0.05) - 1, ox, oy); c.quadraticCurveTo(ex, ey + 10 * Math.max(op, 0.05) + 1, ix, iy); c.closePath(); };
      al(); c.fillStyle = fmShade(skin, 0.25); c.fill(); c.strokeStyle = 'rgba(70,60,50,.6)'; c.lineWidth = 1.8; c.stroke();
      c.save(); al(); c.clip(); c.fillStyle = 'rgba(80,70,60,.16)'; c.fillRect(ex - 26, ey - 22, 52, 14 + 8 * (1 - op)); c.restore();
      c.strokeStyle = 'rgba(70,60,50,.4)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(ix + s * 3, iy - 6); c.quadraticCurveTo(ex, ey - 24 * Math.max(op, 0.2), ox, oy - 4); c.stroke();
      return;
    }
    if (hum) { // mjuk ögonskugga och ögonlocksveck
      const lg2 = c.createRadialGradient(ex, ey - 8, 2, ex, ey - 8, 26); lg2.addColorStop(0, 'rgba(140,80,80,.3)'); lg2.addColorStop(1, 'rgba(140,80,80,0)');
      c.fillStyle = lg2; c.beginPath(); c.ellipse(ex, ey - 8, 26, 17, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(110,60,56,.5)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(ix + s * 3, iy - 6); c.quadraticCurveTo(ex, ey - big * op - 9, ox, oy - 4); c.stroke();
    }
    if (op < 0.14) { // slutet öga: en mjuk lins med fransar
      c.strokeStyle = ink; c.lineWidth = 2.8; c.beginPath(); c.moveTo(ix, iy); c.quadraticCurveTo(ex, ey + 7, ox, oy); c.stroke();
      if (hum && !CH.nolash) { c.lineWidth = 1.6; for (const d of [0.2, 0.55, 0.9]) { const lx = ix + (ox - ix) * d, ly = iy + (oy - iy) * d + 5.5 * Math.sin(Math.PI * d); c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + s * 1.5, ly + 4.5); c.stroke(); } }
    } else {
      c.save(); almond(); c.clip();
      c.fillStyle = '#f7f4ef'; c.fillRect(ex - 26, ey - 22, 52, 44);
      const px = ex + gx, py = ey + gy - 1, ir = cat ? '#f0b922' : fox ? '#c8962e' : CH.iris, R = hum ? 11.5 : 9.5;
      const rg = c.createRadialGradient(px, py, 1, px, py, R); rg.addColorStop(0, fmShade(ir, 0.3)); rg.addColorStop(.7, ir); rg.addColorStop(1, fmShade(ir, -0.55));
      c.fillStyle = rg; c.beginPath(); c.arc(px, py, R, 0, 7); c.fill();
      c.fillStyle = '#0c0a0c'; c.beginPath(); c.ellipse(px, py, cat || fox ? 2.2 : 4.8, cat || fox ? 8.5 : 4.8, 0, 0, 7); c.fill();
      if (hum) { c.strokeStyle = fmShade(ir, -0.6); c.lineWidth = 1.3; c.beginPath(); c.arc(px, py, R - 0.6, 0, 7); c.stroke(); c.strokeStyle = fmShade(ir, 0.45); c.globalAlpha = 0.5; c.lineWidth = 0.9; for (let a = 0; a < 6.28; a += 0.7) { c.beginPath(); c.moveTo(px + Math.cos(a) * 5.4, py + Math.sin(a) * 5.4); c.lineTo(px + Math.cos(a) * 9.5, py + Math.sin(a) * 9.5); c.stroke(); } c.globalAlpha = 1; c.fillStyle = '#0c0a0c'; c.beginPath(); c.arc(px, py, 4.8, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.92)'; c.beginPath(); c.arc(px - 3.6, py - 4, hum ? 2.6 : 1.7, 0, 7); c.fill();
      if (hum) { c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(px + 3.4, py + 3.6, 1.3, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(ex - 26, ey - 22, 52, 10 + 6 * (1 - op)); // lockets skugga
      c.restore();
      c.strokeStyle = ink; c.lineWidth = hum ? 3.4 : 3; c.beginPath(); c.moveTo(ix, iy); c.quadraticCurveTo(ex, ey - big * op - 1, ox, oy); c.stroke(); // övre lock
      if (hum && !CH.nolash) { c.lineWidth = 1.8; for (const d of [0.55, 0.78, 0.96]) { const t = d, lx = (1 - t) * (1 - t) * ix + 2 * (1 - t) * t * ex + t * t * ox, ly = (1 - t) * (1 - t) * iy + 2 * (1 - t) * t * (ey - big * op - 1) + t * t * oy; c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + s * 3.5, ly - 4.5); c.stroke(); } } // fransar
    }
    if (!CH.nolash) { c.strokeStyle = ink; c.lineWidth = 2.4; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + s * (cat ? 8 : 6), oy - (cat ? 1.5 : 3.5)); c.stroke(); } // ögonlinjens vinge
  };
  if (sloth) { // mörka ögonfläckar: droppformade, snett utåt och ned (lutar med brynen)
    for (const s of [-1, 1]) {
      const bv = s < 0 ? (g.browL || 0) : (g.browR || 0), tl = -bv * 5;
      c.fillStyle = dark; c.shadowColor = dark; c.shadowBlur = 5;
      c.beginPath(); c.moveTo(s * 9, 4 + fy + tl); c.bezierCurveTo(s * 22, -18 + fy + tl, s * 52, -16 + fy, s * 64, 4 + fy); c.bezierCurveTo(s * 68, 22 + fy, s * 56, 38 + fy, s * 46, 34 + fy); c.bezierCurveTo(s * 32, 26 + fy, s * 16, 20 + fy, s * 9, 12 + fy); c.closePath(); c.fill();
      c.shadowBlur = 0;
    }
  }
  if (cat) { c.fillStyle = 'rgba(25,8,8,.4)'; for (const x of [-30, 30]) { c.beginPath(); c.ellipse(x * sq + fx, eyeY + fy - 1, 27, 15, x < 0 ? 0.18 : -0.18, 0, 7); c.fill(); } } // mörka ögonhålor
  eye(sloth ? -30 : hum ? -31 : -30, g.blinkL || 0); eye(sloth ? 30 : hum ? 31 : 30, g.blinkR || 0);
  if (cat) { // ärr över högra ögat
    const X = 30 * sq + fx, Y = eyeY + fy;
    for (const [col, w, o] of [['rgba(120,32,36,.8)', 2.4, 0], ['rgba(255,214,204,.3)', 1, 1.8]]) { c.strokeStyle = col; c.lineWidth = w; for (const i of [-1, 0, 1]) { c.beginPath(); c.moveTo(X + 13 + i * 5 + o, Y - 30); c.quadraticCurveTo(X + 4 + i * 5 + o, Y - 2, X - 5 + i * 5 + o, Y + 28); c.stroke(); } }
  }

  // ---------- Ögonbryn: bågar, upp/ned per öga; sänkta bryn lutar inåt. (Roboten visar dem i ögonlockets form.) ----------
  const brow = (x, val) => {
    if (robot) return;
    if (cat) val = Math.max(-1, val - 0.6); // lejonet gläntar alltid: bryn nedåtlutande mot nosen
    const s = Math.sign(x), ex = x * sq + fx;
    const lift = -val * 11 - (g.wide || 0) * 3, tilt = val < 0 ? -val * 6 : 0;
    const by = eyeY - (sloth ? 24 : 25) + fy + lift, inx = ex - s * 19, outx = ex + s * 19;
    const col = sloth ? fmShade(fur, -0.55) : fmShade(hair, cat ? -0.4 : fox ? 0.1 : -0.15);
    if (sloth) { c.strokeStyle = col; c.globalAlpha = 0.55; c.lineWidth = 3; c.beginPath(); c.moveTo(inx, by + 2 + tilt); c.quadraticCurveTo(ex, by - 4 - Math.max(0, val) * 3, outx, by + 3); c.stroke(); c.globalAlpha = 1; return; }
    c.fillStyle = col;
    c.beginPath(); c.moveTo(inx, by + 1 + tilt);
    c.bezierCurveTo(ex - s * 6, by - 7 - Math.max(0, val) * 3, ex + s * 8, by - 9 - Math.max(0, val) * 3, outx, by + 3);
    const k = ((CH.bw || 1) - 1) * 3.5 + (cat ? 2 : 0) - (hum ? 1.6 : 0); // tjockare eller tunnare bryn
    c.bezierCurveTo(ex + s * 8, by - 3 + k, ex - s * 6, by - 2 + k, inx, by + 1 + tilt + k * 0.6); c.fill();
  };
  brow(-31, g.browL || 0); brow(31, g.browR || 0);
  if (CH.glasses && hum) { // runda glasögon i guld
    const gy = eyeY + fy;
    c.strokeStyle = gold; c.lineWidth = 2.4; c.fillStyle = 'rgba(190,210,230,.13)';
    for (const x of [-31, 31]) { c.beginPath(); c.arc(x * sq + fx, gy, 19, 0, 7); c.fill(); c.stroke(); }
    c.beginPath(); c.moveTo(-31 * sq + fx + 19, gy - 2); c.quadraticCurveTo(fx, gy - 9, 31 * sq + fx - 19, gy - 2); c.moveTo(-31 * sq + fx - 19, gy - 2); c.lineTo(-62, gy - 4); c.moveTo(31 * sq + fx + 19, gy - 2); c.lineTo(62, gy - 4); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.6; for (const x of [-31, 31]) { c.beginPath(); c.arc(x * sq + fx, gy, 14, 3.6, 4.5); c.stroke(); }
  }

  // ---------- Näsa ----------
  const nx = fx * 0.95, ny = (sloth ? 27 : fox ? 68 : cat ? 38 : 26) + fy - (g.sneer || 0) * 3;
  if (cat) {
    c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1.8; for (const [dy, w] of [[-30, 9], [-24, 12], [-18, 9]]) { c.beginPath(); c.moveTo(nx - w, ny + dy + 2); c.lineTo(nx, ny + dy); c.lineTo(nx + w, ny + dy + 2); c.stroke(); } // rynkor: morrar
    c.fillStyle = '#2a1b1e'; c.beginPath(); c.moveTo(nx - 14, ny - 6); c.quadraticCurveTo(nx, ny - 12, nx + 14, ny - 6); c.quadraticCurveTo(nx + 10, ny + 8, nx, ny + 12); c.quadraticCurveTo(nx - 10, ny + 8, nx - 14, ny - 6); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(nx - 4, ny - 5, 4, 1.8, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(nx, ny - 14); c.lineTo(nx, ny - 40); c.stroke();
  } else if (fox) { c.fillStyle = '#17110f'; c.beginPath(); c.moveTo(nx - 11, ny - 2); c.quadraticCurveTo(nx, ny - 8, nx + 11, ny - 2); c.quadraticCurveTo(nx + 8, ny + 10, nx, ny + 13); c.quadraticCurveTo(nx - 8, ny + 10, nx - 11, ny - 2); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(nx - 3, ny - 2, 3.5, 1.6, 0, 0, 7); c.fill(); }
  else if (sloth) { c.fillStyle = '#0c0706'; c.beginPath(); c.ellipse(nx, ny, 13, 9, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(nx - 4, ny - 3.5, 4.5, 2.2, -0.2, 0, 7); c.fill(); }
  else if (hum) { // liten, enkel näsa: en mjuk båge och två nostrar
    if (CH.stud) { c.fillStyle = gold; c.beginPath(); c.arc(nx + 10, ny + 1, 2.2, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(150,84,60,.16)'; c.beginPath(); c.ellipse(nx + 3, ny + 4, 9, 6, 0, 0, 7); c.fill(); // nässkugga
    c.fillStyle = 'rgba(255,246,232,.5)'; c.beginPath(); c.ellipse(nx - 1, ny - 1.5, 3.4, 2.4, 0, 0, 7); c.fill(); // glans på nästippen
    c.strokeStyle = 'rgba(150,84,72,.5)'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(nx - 7, ny + 2); c.quadraticCurveTo(nx - 6, ny + 6, nx - 2, ny + 6); c.moveTo(nx + 7, ny + 2); c.quadraticCurveTo(nx + 6, ny + 6, nx + 2, ny + 6); c.stroke();
    c.fillStyle = 'rgba(150,84,72,.45)'; for (const d of [-3.4, 3.4]) { c.beginPath(); c.ellipse(nx + d, ny + 3.2, 1.3, 1, 0, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(150,84,72,.22)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(nx - 3, ny - 14); c.quadraticCurveTo(nx - 5, ny - 4, nx - 5, ny); c.stroke();
  }

  // ---------- Mun ----------
  // bredd (smal–bred), leende var för sig på sidorna, sur mun, rund/puckel mun och öppen (underläppen nedåt)
  const sm = ((g.smileL || 0) + (g.smileR || 0)) / 2, pk = g.pucker || 0, fr = g.frown || 0;
  const mw = (sloth ? 27 + (g.mouthWidth || 0) * 8 + sm * 6 : fox ? 16 : (hum ? 19 : 22) + (g.mouthWidth || 0) * 11 + sm * 9) * (1 - pk * 0.5);
  const mx = fx * 0.9, my = (sloth ? 50 : fox ? 88 : cat ? 68 : 55) + fy;
  const base = sloth ? 7 : 0; // sengångarens mun ler alltid lite
  const upL = (g.smileL || 0) * 11 - fr * 6 + base, upR = (g.smileR || 0) * 11 - fr * 6 + base, dn = open * 26 + pk * 8;
  const yL = my - upL, yR = my - upR, cT = my + 4 - pk * 3 - (upL + upR) * 0.12, cB = cT + 2 + dn * 2;
  const mT = (yL + yR) / 4 + cT / 2, mB = (yL + yR) / 4 + cB / 2; // överkantens och underkantens mittpunkt
  const top = (move) => { if (move) c.moveTo(mx - mw, yL); c.quadraticCurveTo(mx, cT, mx + mw, yR); };
  const bot = (move) => { if (move) c.moveTo(mx - mw, yL); c.quadraticCurveTo(mx, cB, mx + mw, yR); };
  if (robot) { // Eve har ingen mun. Ett litet ljus på plattan visar att munnen öppnas
    if (open > 0.1 || pk > 0.3) { c.fillStyle = glow; c.shadowColor = glow; c.shadowBlur = 10; c.globalAlpha = Math.min(1, 0.4 + open); c.beginPath(); c.ellipse(fx * 0.9, 28 + fy, 6 + open * 5, 1.8 + open * 6, 0, 0, 7); c.fill(); c.globalAlpha = 1; c.shadowBlur = 0; }
  } else {
    if (CH.beard && hum) { c.fillStyle = skin; c.beginPath(); c.ellipse(mx, my + 3, 25, 10, 0, 0, 7); c.fill(); } // läpparna syns i skägget
    if (CH.must && hum) { c.fillStyle = fmShade(hair, -0.15); for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(mx, my - 10); c.bezierCurveTo(mx + sd * 8, my - 19, mx + sd * 26, my - 16, mx + sd * 33, my - 2); c.bezierCurveTo(mx + sd * 24, my - 8, mx + sd * 10, my - 6, mx, my - 5); c.closePath(); c.fill(); } }
    const hole = dn > 3;
    const cavity = () => { c.beginPath(); top(true); c.quadraticCurveTo(mx, cB, mx - mw, yL); c.closePath(); };
    if (hole) { // munhålan med tänder och tunga
      c.fillStyle = sloth ? '#3a1510' : '#2a0c12'; cavity(); c.fill();
      c.save(); cavity(); c.clip();
      if (hum && open > 0.15) { c.fillStyle = '#f7f3ec'; c.fillRect(mx - mw, mT - 3, mw * 2, 4 + Math.min(8, dn * 0.4)); }
      if (fox || cat) { c.fillStyle = '#f1ece4'; for (const d of [-0.6, 0.6]) { c.beginPath(); c.moveTo(mx + d * mw - 3, mT - 2); c.lineTo(mx + d * mw + 3, mT - 2); c.lineTo(mx + d * mw, mT + 4 + Math.min(6, dn * 0.3)); c.fill(); } }
      if ((g.tongueOut || 0) > 0.25) { const tg = g.tongueOut; c.fillStyle = lg(0, mT, 0, mB + 20, [0, '#e0707f'], [1, '#b8415a']); c.beginPath(); c.ellipse(mx, mB + 2 + tg * 6, 10, 8 + tg * 12, 0, 0, 7); c.fill(); }
      c.restore();
    }
    if (hum) {
      // överläpp (amorbåge) och fylligare underläpp, mjuka korallfärger
      c.fillStyle = CH.plaster ? fmShade(skin, -0.14) : fmMix(skin, '#b84a58', 0.5);
      c.beginPath(); c.moveTo(mx - mw, yL); c.bezierCurveTo(mx - mw * 0.55, yL - 8, mx - 4, mT - 9, mx, mT - 4); c.bezierCurveTo(mx + 4, mT - 9, mx + mw * 0.55, yR - 8, mx + mw, yR); c.quadraticCurveTo(mx, cT, mx - mw, yL); c.closePath(); c.fill();
      c.fillStyle = CH.plaster ? fmShade(skin, -0.08) : fmMix(skin, '#d8707e', 0.55);
      c.beginPath(); c.moveTo(mx - mw, yL); c.quadraticCurveTo(mx, cB, mx + mw, yR); c.quadraticCurveTo(mx, cB + 16, mx - mw, yL); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,.38)'; c.beginPath(); c.ellipse(mx, mB + 5, mw * 0.3, 1.9, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(120,60,50,.12)'; c.beginPath(); c.ellipse(mx, mB + 15, mw * 0.4, 3, 0, 0, 7); c.fill(); // glans + hakskugga
      c.strokeStyle = 'rgba(120,40,52,.45)'; c.lineWidth = 1.1; c.beginPath(); top(true); c.stroke(); // läpparnas linje
    } else {
      c.strokeStyle = sloth ? '#1c0e0a' : 'rgba(40,22,26,.85)'; c.lineWidth = sloth ? 3.4 : 2;
      c.beginPath(); top(true); c.stroke(); if (hole) { c.beginPath(); bot(true); c.stroke(); }
      if (sloth) { c.lineWidth = 2.6; for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(mx + sd * mw, sd < 0 ? yL : yR); c.lineTo(mx + sd * (mw + 3), (sd < 0 ? yL : yR) - 3); c.stroke(); } } // små smilgropar
      else { c.beginPath(); c.moveTo(mx, ny + (fox ? 13 : 8)); c.lineTo(mx, mT - 1); c.stroke(); }
      if (cat) { // lejonets hörntänder syns alltid under överläppen och blir större när munnen öppnas
        const fl = 8 + Math.min(10, dn * 0.5);
        const yAt = (t) => (1 - t) * (1 - t) * yL + 2 * (1 - t) * t * cT + t * t * yR;
        c.fillStyle = '#f4efe6'; c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1;
        for (const d of [-0.62, 0.62]) { const x = mx + d * mw, y = yAt((1 + d) / 2); c.beginPath(); c.moveTo(x - 4.5, y - 1); c.lineTo(x + 4.5, y - 1); c.lineTo(x, y + fl); c.closePath(); c.fill(); c.stroke(); }
        if (hole) for (const d of [-0.5, 0.5]) { const x = mx + d * mw, t = (1 + d) / 2, y = (1 - t) * (1 - t) * yL + 2 * (1 - t) * t * cB + t * t * yR; c.beginPath(); c.moveTo(x - 3.5, y + 1); c.lineTo(x + 3.5, y + 1); c.lineTo(x, y - 7); c.closePath(); c.fill(); c.stroke(); }
      }
    }
  }

  // ---------- Hår framför (människa): frisyren beror på karaktären ----------
  if (hum) {
    const lift = -pitch * 4, fr2 = CH.front;
    c.fillStyle = hairG; c.beginPath();
    if (fr2 === 'locks') { // mittbena: två stora lockar som ramar in ansiktet
      for (const s of [-1, 1]) { c.moveTo(0, -100); c.bezierCurveTo(s * 54, -106, s * 88, -62, s * 84, -6); c.lineTo(s * 76, 60); c.lineTo(s * 62, 52); c.bezierCurveTo(s * 66, 14, s * 64, -12, s * 58, -30); c.bezierCurveTo(s * 48, -62, s * 22, -84, 0, -92); c.closePath(); }
    } else if (fr2 === 'short') { // kort, tätt mot skallen
      c.moveTo(-63, -14); c.bezierCurveTo(-82, -92, -34, -122, 14, -116); c.bezierCurveTo(60, -112, 82, -60, 63, -10);
      c.bezierCurveTo(60, -40, 46, -58, 22, -66 + lift); c.bezierCurveTo(0, -70, -22, -76, -38, -88); c.bezierCurveTo(-52, -70, -60, -42, -63, -14);
    } else if (fr2 === 'blunt') { // rak lugg
      c.moveTo(-66, -14); c.bezierCurveTo(-90, -100, -24, -128, 22, -114); c.bezierCurveTo(74, -100, 88, -50, 66, -12);
      c.bezierCurveTo(66, -30, 62, -40, 52, -43 + lift); c.quadraticCurveTo(0, -34 + lift, -52, -43 + lift); c.bezierCurveTo(-62, -40, -66, -30, -66, -14);
    } else if (fr2 === 'back') { // bakåtstruket, högt hårfäste
      c.moveTo(-60, -26); c.bezierCurveTo(-74, -98, -20, -120, 24, -113); c.bezierCurveTo(68, -106, 84, -60, 62, -22);
      c.bezierCurveTo(58, -46, 44, -74, 14, -84 + lift); c.bezierCurveTo(-10, -92, -36, -84, -50, -64); c.bezierCurveTo(-56, -52, -58, -40, -60, -26);
    } else if (fr2 === 'curls') { // antik lockfrisyr: rader av små lockar runt pannan
      const bump = (x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); };
      for (let i = 0; i < 9; i++) { const a = Math.PI * (1.08 + i * 0.105), x = Math.cos(a) * 66, y = -6 + Math.sin(a) * 100; bump(x, y, 15); }
      for (let i = 0; i < 8; i++) { const a = Math.PI * (1.12 + i * 0.105), x = Math.cos(a) * 52, y = -8 + Math.sin(a) * 84; bump(x, y + 6, 13); }
      c.moveTo(-60, -20); c.bezierCurveTo(-70, -80, -20, -102, 0, -100); c.bezierCurveTo(24, -102, 70, -80, 60, -20); c.bezierCurveTo(46, -52, 24, -64, 0, -64 + lift); c.bezierCurveTo(-24, -64, -46, -52, -60, -20);
    } else if (fr2 === 'mohawk') { // rakade sidor och en tupp
      c.moveTo(-14, -96); c.lineTo(-22, -132); c.lineTo(-9, -112); c.lineTo(-8, -150); c.lineTo(3, -113); c.lineTo(10, -152); c.lineTo(15, -110); c.lineTo(27, -134); c.lineTo(19, -92); c.closePath(); c.fill();
      c.fillStyle = hair; c.globalAlpha = 0.5; c.beginPath(); c.moveTo(-62, -22); c.bezierCurveTo(-64, -84, -30, -102, 0, -102); c.bezierCurveTo(30, -102, 64, -84, 62, -22); c.bezierCurveTo(48, -58, -48, -58, -62, -22); c.closePath(); c.fill(); c.globalAlpha = 1; // stubb
      c.fillStyle = hairG; c.beginPath(); c.moveTo(-18, -100); c.bezierCurveTo(-8, -112, 10, -112, 20, -100); c.bezierCurveTo(14, -78, 8, -66, 0, -62 + lift); c.bezierCurveTo(-8, -66, -14, -78, -18, -100);
    } else { // svept lugg
      c.moveTo(-64, -22); c.bezierCurveTo(-86, -98, -24, -128, 22, -112); c.bezierCurveTo(70, -98, 84, -52, 66, 4);
      c.bezierCurveTo(64, -28, 50, -52, 24, -62 + lift); c.bezierCurveTo(4, -68, -16, -76, -30, -92); c.bezierCurveTo(-48, -78, -60, -52, -64, -22);
    }
    c.closePath(); c.fill();
    if (CH.sideHair) { c.beginPath(); for (const s of [-1, 1]) { c.moveTo(s * 60, -30); c.bezierCurveTo(s * 68, -10, s * 68, 6, s * 62, 18); c.bezierCurveTo(s * 58, 4, s * 56, -14, s * 54, -30); } c.fill(); } // hår över öronen
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2;
    if (fr2 === 'locks') { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 20, -94); c.bezierCurveTo(s * 56, -92, s * 80, -56, s * 76, -6); c.stroke(); c.beginPath(); c.moveTo(s * 70, 0); c.quadraticCurveTo(s * 72, 28, s * 68, 48); c.stroke(); } }
    else if (fr2 === 'back') { for (const d of [0, 12, 24]) { c.beginPath(); c.moveTo(-34 + d, -88 + d * 0.3); c.bezierCurveTo(-20 + d, -108 + d * 0.2, 10 + d, -108, 34 + d * 0.6, -96 + d * 0.5); c.stroke(); } }
    else if (fr2 === 'curls') { c.strokeStyle = 'rgba(90,80,66,.4)'; c.lineWidth = 1.3; for (let i = 0; i < 9; i++) { const a = Math.PI * (1.08 + i * 0.105), x = Math.cos(a) * 66, y = -6 + Math.sin(a) * 100; c.beginPath(); c.arc(x, y, 9, 0.5 + i, 3.6 + i); c.stroke(); } }
    else if (fr2 === 'mohawk') { c.beginPath(); c.moveTo(-4, -140); c.lineTo(-2, -104); c.moveTo(10, -144); c.lineTo(8, -104); c.stroke(); }
    else { c.beginPath(); c.moveTo(-44, -100); c.bezierCurveTo(-10, -118, 34, -108, 56, -80); c.stroke(); c.beginPath(); c.moveTo(-18, -92); c.bezierCurveTo(10, -92, 38, -80, 52, -52); c.stroke(); }
    if (fr2 !== 'mohawk' && fr2 !== 'curls') { c.strokeStyle = fmShade(hair, -0.35); c.globalAlpha = 0.5; c.lineWidth = 1.1; for (let i = 0; i < 9; i++) { const x0 = -50 + i * 12; c.beginPath(); c.moveTo(x0, -98 + Math.abs(x0) * 0.1); c.quadraticCurveTo(x0 + 6 + i, -86, x0 + 2 + (i - 4) * 3, -62 + lift); c.stroke(); } c.globalAlpha = 1; }
    if (CH.plaster) { c.strokeStyle = 'rgba(70,60,50,.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(34, -52); c.lineTo(38, -40); c.lineTo(33, -30); c.lineTo(37, -18); c.stroke(); c.beginPath(); c.moveTo(-8, 84); c.lineTo(-4, 92); c.lineTo(-9, 98); c.stroke(); } // sprickor
    if (CH.hoop) { c.strokeStyle = gold; c.lineWidth = 2; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 65, 26, 7, 0, 7); c.stroke(); } }
  }
  c.restore();
}

// Viloläge (inget ansikte i bild eller figuren/färgerna ändrade): ritas om från noll
function faceMaskIdle() { FACE_MASK.key = ''; faceMaskDraw(null); }
