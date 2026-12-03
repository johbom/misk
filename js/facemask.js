// Byst: en ritad figur som följer ansiktet (js/face.js ger värdena). Ligger på spelsidan, antingen som bakgrund eller
// infälld bild, och kan ligga ovanpå kamerabilden eller stå ensam (kameran används ändå för att läsa ansiktet).
// Lätt av design: en enda liten canvas med enkla former, inga bilder och ingen extra modell. Den ritas bara när ett
// nytt värde kommit (högst ~30 gånger i sekunden, samma takt som spårningen), bara på spelsidorna och bara när
// bysten är vald. Rörelserna kommer från samma normaliserade värden (−1…+1 / 0…1) som kopplingarna använder, så
// kalibreringen, omfånget och dödzonen gäller också här. Dessutom (js/face/engine.js, `extra`, råa värden som jämnas
// ut här): ögonbryn var för sig, blick, uppspärrade/hopknipna ögon, leende på varje sida, sur mun, puckel/rund mun och
// uppblåsta kinder.
const FACE_MASK = { cv: null, cx: null, key: '', s: {} };
const FM_KEYS = ['yaw', 'pitch', 'roll', 'blinkL', 'blinkR', 'mouthOpen', 'smile', 'mouthWidth', 'tongueOut',
  'browL', 'browR', 'gazeX', 'gazeY', 'wide', 'squint', 'smileL', 'smileR', 'frown', 'pucker', 'cheek', 'sneer'];

function faceMaskMode() { return ui.faceMask ? ui.faceMask.value : 'off'; }

// Ljusare/mörkare variant av en färg (#rrggbb), amt −1…+1
function fmShade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(Math.max(0, Math.min(255, amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function faceMaskDraw(v, ex) {
  const m = FACE_MASK;
  if (faceMaskMode() === 'off' || !isPlayTab()) return;
  // Jämna ut: huvudets rörelser är redan filtrerade, de råa uttrycken jämnas här (och brus under 2 % ignoreras)
  const S = m.s, tgt = { ...(v || {}), ...(ex || {}) };
  for (const k of FM_KEYS) {
    const raw = tgt[k] || 0;
    S[k] = !ex || S[k] == null || (v && k in v) ? raw : S[k] + (raw - S[k]) * 0.6; // (huvudet är redan filtrerat)
  }
  const g = {}; for (const k of FM_KEYS) g[k] = Math.round(S[k] * 50) / 50;
  const skin = ui.faceSkin.value, hair = ui.faceHair.value, shirt = ui.faceShirt.value, fig = ui.faceFigure.value;
  const key = FM_KEYS.map((k) => g[k]).join() + skin + hair + shirt + fig;
  if (key === m.key) return;
  m.key = key;
  if (!m.cv) {
    m.cv = $('face-mask');
    if (!m.cv) return;
    m.cx = m.cv.getContext('2d');
  }
  const c = m.cx;
  c.setTransform(1.5, 0, 0, 1.5, 0, 0); // ritytan är 320×360, canvasen 480×540 (skarpt på retina)
  c.clearRect(0, 0, 320, 360);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const dark = fmShade(skin, -0.45), line = fmShade(skin, -0.6);
  const open = g.mouthOpen, yaw = g.yaw, pitch = g.pitch;

  // ---------- Kropp och hals (står stilla) ----------
  if (fig === 'robot') {
    let gr = c.createLinearGradient(0, 255, 0, 360); gr.addColorStop(0, fmShade(shirt, 0.15)); gr.addColorStop(1, fmShade(shirt, -0.3));
    c.fillStyle = gr; c.beginPath(); c.roundRect(34, 262, 252, 130, 26); c.fill();
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(46, 270, 228, 4);
    gr = c.createLinearGradient(140, 0, 180, 0); gr.addColorStop(0, '#6c747e'); gr.addColorStop(.5, '#c4cad2'); gr.addColorStop(1, '#6c747e');
    c.fillStyle = gr; c.fillRect(140, 200, 40, 70);
    c.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 210; y < 262; y += 10) c.fillRect(140, y, 40, 3);
    c.fillStyle = hair; c.shadowColor = hair; c.shadowBlur = 10; c.beginPath(); c.arc(160, 310, 14, 0, 7); c.fill(); c.shadowBlur = 0; // lysande bröstlampa
    c.fillStyle = 'rgba(0,0,0,.35)'; for (const [x, y] of [[50, 280], [270, 280]]) { c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); }
  } else {
    const furBody = fig === 'human' ? shirt : shirt; // djuren bär också tröja
    let gr = c.createLinearGradient(0, 250, 0, 360); gr.addColorStop(0, fmShade(furBody, 0.12)); gr.addColorStop(1, fmShade(furBody, -0.25));
    c.fillStyle = skin; c.fillRect(135, 195, 50, 70); // hals
    c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.ellipse(160, 212, 40, 22, 0, 0, 7); c.fill(); // skugga under hakan
    c.fillStyle = gr;
    c.beginPath(); c.moveTo(8, 360); c.quadraticCurveTo(14, 270, 118, 250); c.quadraticCurveTo(160, 292, 202, 250); c.quadraticCurveTo(306, 270, 312, 360); c.closePath(); c.fill();
    c.strokeStyle = fmShade(furBody, -0.4); c.lineWidth = 3; c.beginPath(); c.moveTo(118, 250); c.quadraticCurveTo(160, 292, 202, 250); c.stroke(); // halsringning
  }

  // ---------- Huvudet: lutar (roll), flyttar sig lite (vrid, nick); dragen glider åt sidan ----------
  c.save();
  c.translate(160 + yaw * 26, 150 - pitch * 12);
  c.rotate(g.roll * 0.38);
  const puff = 1 + g.cheek * 0.1;
  const face = (rx, ry, cy = 0) => { // huvudform med skuggning och kontur
    const gr = c.createRadialGradient(-rx * .3, cy - ry * .4, rx * .15, 0, cy, rx * 1.15);
    gr.addColorStop(0, fmShade(skin, 0.22)); gr.addColorStop(.6, skin); gr.addColorStop(1, fmShade(skin, -0.22));
    c.fillStyle = gr; c.strokeStyle = line; c.lineWidth = 3;
    c.beginPath(); c.ellipse(0, cy, rx * puff, ry, 0, 0, 7); c.fill(); c.stroke();
  };
  const earIn = fmShade(skin, -0.2);
  if (fig === 'cat') {
    for (const s of [-1, 1]) {
      c.fillStyle = skin; c.strokeStyle = line; c.lineWidth = 3;
      c.beginPath(); c.moveTo(s * 72, -34); c.quadraticCurveTo(s * 74, -104, s * 58, -132); c.quadraticCurveTo(s * 30, -112, s * 10, -82); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = hair; c.beginPath(); c.moveTo(s * 60, -52); c.quadraticCurveTo(s * 62, -96, s * 55, -112); c.quadraticCurveTo(s * 38, -98, s * 26, -78); c.closePath(); c.fill();
    }
    face(84, 80, 4);
    c.fillStyle = fmShade(hair, -0.15); c.globalAlpha = .7;
    for (const s of [-1, 0, 1]) { c.beginPath(); c.moveTo(s * 20 - 6, -74); c.quadraticCurveTo(s * 20, -50, s * 20 + 6, -74); c.fill(); }
    c.globalAlpha = 1;
    c.fillStyle = fmShade(skin, 0.5); c.beginPath(); c.ellipse(0, 44, 38, 26, 0, 0, 7); c.fill(); // ljus nosparti
  } else if (fig === 'bear') {
    for (const s of [-1, 1]) {
      c.fillStyle = skin; c.strokeStyle = line; c.lineWidth = 3; c.beginPath(); c.arc(s * 62, -66, 28, 0, 7); c.fill(); c.stroke();
      c.fillStyle = hair; c.beginPath(); c.arc(s * 62, -64, 15, 0, 7); c.fill();
    }
    face(84, 82, 4);
    const mg = c.createRadialGradient(0, 36, 4, 0, 40, 44); mg.addColorStop(0, fmShade(skin, 0.55)); mg.addColorStop(1, fmShade(skin, 0.3));
    c.fillStyle = mg; c.beginPath(); c.ellipse(0, 42, 38, 30, 0, 0, 7); c.fill(); // mule
  } else if (fig === 'robot') {
    c.strokeStyle = '#8a929c'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, -88); c.lineTo(g.roll * -6, -128); c.stroke();
    c.fillStyle = hair; c.shadowColor = hair; c.shadowBlur = 12; c.beginPath(); c.arc(g.roll * -6, -134, 11, 0, 7); c.fill(); c.shadowBlur = 0;
    c.fillStyle = '#8a929c'; c.beginPath(); c.roundRect(-92, -14, 18, 44, 6); c.roundRect(74, -14, 18, 44, 6); c.fill();
    const gr = c.createLinearGradient(-78, -88, 78, 90); gr.addColorStop(0, fmShade(skin, 0.3)); gr.addColorStop(.5, skin); gr.addColorStop(1, fmShade(skin, -0.3));
    c.fillStyle = gr; c.strokeStyle = line; c.lineWidth = 3; c.beginPath(); c.roundRect(-80, -90, 160, 180, 30); c.fill(); c.stroke();
    c.fillStyle = '#12161c'; c.beginPath(); c.roundRect(-64, -54, 128, 124, 20); c.fill(); // skärm
    c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.roundRect(-60, -50, 120, 30, 14); c.fill();
  } else {
    // människa: öron, ansikte, hår bakom och lugg framför
    c.fillStyle = skin; c.strokeStyle = line; c.lineWidth = 3;
    c.beginPath(); c.ellipse(-77, 10, 10, 18, 0, 0, 7); c.ellipse(77, 10, 10, 18, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = earIn; c.beginPath(); c.ellipse(-77, 11, 4, 9, 0, 0, 7); c.ellipse(77, 11, 4, 9, 0, 0, 7); c.fill();
    face(76, 92);
    const hg = c.createLinearGradient(-70, -100, 70, 0); hg.addColorStop(0, fmShade(hair, .25)); hg.addColorStop(1, fmShade(hair, -.25));
    c.fillStyle = hg;
    c.beginPath(); c.moveTo(-82, -6); c.quadraticCurveTo(-96, -90, -30, -104); c.quadraticCurveTo(40, -118, 82, -60); c.quadraticCurveTo(88, -30, 80, -6);
    c.quadraticCurveTo(70, -44, 44, -56 - pitch * 5); c.quadraticCurveTo(-4, -34, -34, -62); c.quadraticCurveTo(-62, -52, -82, -6); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-50, -84); c.quadraticCurveTo(-10, -100, 30, -88); c.stroke();
  }

  const fx = yaw * 22, fy = -pitch * 8;     // ansiktsdragens förskjutning
  const sq = 1 - Math.abs(yaw) * 0.12;       // lite smalare när huvudet är vridet
  const robot = fig === 'robot';
  const ink = robot ? hair : '#241810';

  // Kinder (rodnad)
  if (!robot) { c.fillStyle = 'rgba(235,100,110,.22)'; c.beginPath(); c.ellipse(-48 * sq + fx, 30 + fy, 15 * puff, 9, 0, 0, 7); c.ellipse(48 * sq + fx, 30 + fy, 15 * puff, 9, 0, 0, 7); c.fill(); }

  // ---------- Ögon och bryn ----------
  const eye = (x, blink, brow) => {
    const ex = x * sq + fx, ey = -8 + fy + (fig === 'cat' ? 4 : 0);
    const op = Math.max(0, (1 - blink) * (1 + g.wide * 0.3) * (1 - g.squint * 0.4)); // hur öppet, 0…1,3
    const gx = (g.gazeX * 6 + yaw * 4), gy = -g.gazeY * 4 + pitch * -2;
    const rx = robot ? 16 : fig === 'bear' ? 8 : 15, ry = (robot ? 14 : fig === 'bear' ? 8 : 12) * op;
    if (robot) {
      c.fillStyle = hair; c.shadowColor = hair; c.shadowBlur = 10;
      if (ry < 1.5) c.fillRect(ex - rx, ey - 1.5, rx * 2, 3); else { c.beginPath(); c.roundRect(ex - rx + gx * .4, ey - ry + gy * .6, rx * 2, ry * 2, 5); c.fill(); }
      c.shadowBlur = 0;
    } else if (ry < 1.6) {
      c.strokeStyle = ink; c.lineWidth = 3.5; c.beginPath(); c.moveTo(ex - rx, ey); c.quadraticCurveTo(ex, ey + 4, ex + rx, ey); c.stroke();
      if (fig === 'human') { c.lineWidth = 2; for (const d of [-1, 0, 1]) { c.beginPath(); c.moveTo(ex + d * 9, ey + 2); c.lineTo(ex + d * 11, ey + 7); c.stroke(); } } // fransar
    } else {
      c.save(); c.beginPath(); c.ellipse(ex, ey, rx, ry, 0, 0, 7); c.clip();
      c.fillStyle = fig === 'bear' ? '#1a1410' : '#fbfbf8'; c.fillRect(ex - rx, ey - ry, rx * 2, ry * 2);
      if (fig !== 'bear') {
        const ir = fig === 'cat' ? '#8bc34a' : '#5b7fa8', px = ex + gx, py = ey + gy;
        c.fillStyle = ir; c.beginPath(); c.ellipse(px, py, 8, 9.5, 0, 0, 7); c.fill();
        c.fillStyle = '#111'; c.beginPath(); c.ellipse(px, py, fig === 'cat' ? 2.6 : 4.2, fig === 'cat' ? 9 : 4.2, 0, 0, 7); c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(ex + gx - 3, ey + gy - 3.5, 2.2, 0, 7); c.fill(); // glimt
      c.restore();
      c.strokeStyle = ink; c.lineWidth = 3; c.beginPath(); c.ellipse(ex, ey, rx, ry, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); // övre ögonlock
    }
    // Ögonbryn: upp/ned per öga; sänkta bryn lutar inåt (arg), höjda bågar (förvånad)
    if (brow == null) return;
    const lift = -brow * 12 - g.wide * 3, tilt = brow < 0 ? -brow * 7 : 0, s = Math.sign(x);
    const by = ey - (robot ? 26 : 22) + lift;
    c.strokeStyle = robot ? hair : fig === 'human' ? fmShade(hair, -.2) : fmShade(skin, -.45);
    if (robot) { c.shadowColor = hair; c.shadowBlur = 8; }
    c.lineWidth = robot ? 5 : fig === 'human' ? 5 : 4;
    const inner = -s; // riktning mot ansiktets mitt
    c.beginPath(); c.moveTo(ex + 17 * inner, by + tilt); c.quadraticCurveTo(ex, by - 4 - Math.max(0, brow) * 4, ex - 17 * inner, by);
    c.stroke(); c.shadowBlur = 0;
  };
  // (vänster öga på skärmen = vänster öga hos den som tittar i bilden)
  eye(-32, g.blinkL, g.browL); eye(32, g.blinkR, g.browR);

  // ---------- Näsa ----------
  const nx = fx * 0.95, ny = 22 + fy - g.sneer * 3;
  if (fig === 'cat') { c.fillStyle = '#e0607a'; c.beginPath(); c.moveTo(nx - 9, ny); c.quadraticCurveTo(nx, ny - 3, nx + 9, ny); c.lineTo(nx, ny + 9); c.closePath(); c.fill(); }
  else if (fig === 'bear') { c.fillStyle = '#1c1410'; c.beginPath(); c.ellipse(nx, ny + 3, 12, 8, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(nx - 3, ny, 4, 2, 0, 0, 7); c.fill(); }
  else if (!robot) { c.strokeStyle = fmShade(skin, -0.35); c.lineWidth = 3; c.beginPath(); c.moveTo(nx - 3 + yaw * 3, ny - 14); c.quadraticCurveTo(nx - 8, ny + 6, nx, ny + 8); c.quadraticCurveTo(nx + 6, ny + 9, nx + 8, ny + 4); c.stroke(); }

  // ---------- Mun ----------
  // bredd (smal–bred), leende var för sig på sidorna, sur mun, rund/puckel mun och öppen (underläppen nedåt)
  const sm = (g.smileL + g.smileR) / 2;
  const mw = (22 + g.mouthWidth * 12 + sm * 10) * (1 - g.pucker * 0.55);
  const mx = fx * 0.9, my = (robot ? 44 : fig === 'cat' || fig === 'bear' ? 56 : 52) + fy;
  const upL = g.smileL * 14 - g.frown * 8, upR = g.smileR * 14 - g.frown * 8;
  const dn = open * 30 + g.pucker * 10;
  const mouth = () => {
    c.beginPath(); c.moveTo(mx - mw, my - upL);
    c.quadraticCurveTo(mx, my + 5 - (upL + upR) * 0.2 - g.pucker * 6, mx + mw, my - upR);
    c.quadraticCurveTo(mx, my + 8 + dn + sm * 6, mx - mw, my - upL); c.closePath();
  };
  if (robot) {
    c.strokeStyle = hair; c.lineWidth = 5; c.shadowColor = hair; c.shadowBlur = 8;
    if (dn > 4) { c.fillStyle = fmShade(hair, -0.6); mouth(); c.fill(); }
    mouth(); c.stroke(); c.shadowBlur = 0;
  } else {
    if (open > 0.05 || g.pucker > 0.2) {
      c.fillStyle = '#4a141c'; mouth(); c.fill();
      if (fig === 'human' && open > 0.2) { c.save(); mouth(); c.clip(); c.fillStyle = '#fbfbf8'; c.fillRect(mx - mw, my - 8, mw * 2, 8 + Math.min(8, dn * 0.3)); c.restore(); } // tänder
    }
    if (g.tongueOut > 0.25) { c.save(); c.beginPath(); c.rect(0, my - 40, 320, 400); c.clip();
      const tg = c.createLinearGradient(0, my, 0, my + dn + 30); tg.addColorStop(0, '#f07a8e'); tg.addColorStop(1, '#d24b66');
      c.fillStyle = tg; c.beginPath(); c.ellipse(mx, my + dn * 0.55 + 12 + g.tongueOut * 8, 11, 8 + g.tongueOut * 12, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(120,20,40,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(mx, my + dn * 0.55 + 8); c.lineTo(mx, my + dn * 0.55 + 14 + g.tongueOut * 12); c.stroke(); c.restore(); }
    c.strokeStyle = fig === 'human' ? '#8a3a40' : fmShade(skin, -0.6); c.lineWidth = 3.5; mouth(); c.stroke();
  }
  c.restore();
}

// Viloläge (inget ansikte i bild eller figuren/färgerna ändrade): ritar om från noll
function faceMaskIdle() { FACE_MASK.key = ''; FACE_MASK.s = {}; faceMaskDraw(null, null); }
