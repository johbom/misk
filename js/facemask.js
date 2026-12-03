// Byst: en ritad figur som följer ansiktet (js/face.js ger värdena). Ligger på spelsidan, antingen som bakgrund eller
// infälld bild, och kan ligga ovanpå kamerabilden eller stå ensam (kameran används ändå för att läsa ansiktet).
// Lätt av design: en enda liten canvas (320×360) med enkla former, inga bilder och ingen extra modell. Den ritas bara
// när ett nytt värde kommit (högst ~30 gånger i sekunden, samma takt som spårningen), bara på spelsidorna och bara när
// bysten är vald. Rörelserna kommer från samma normaliserade värden (−1…+1 / 0…1) som kopplingarna använder, så
// kalibreringen, omfånget och dödzonen gäller också här.
const FACE_MASK = { cv: null, cx: null, key: '' };

function faceMaskMode() { return ui.faceMask ? ui.faceMask.value : 'off'; }

function faceMaskDraw(v) {
  const m = FACE_MASK;
  if (faceMaskMode() === 'off' || !isPlayTab()) return;
  v = v || {};
  const g = (k) => Math.round((v[k] || 0) * 50) / 50; // 2 % steg: ritar inte om för bruset
  const yaw = g('yaw'), pitch = g('pitch'), roll = g('roll'), bl = g('blinkL'), br = g('blinkR');
  const open = g('mouthOpen'), smile = g('smile'), wid = g('mouthWidth'), tongue = g('tongueOut');
  const key = [yaw, pitch, roll, bl, br, open, smile, wid, tongue].join();
  const skin = ui.faceSkin.value, hair = ui.faceHair.value, shirt = ui.faceShirt.value;
  const key2 = key + skin + hair + shirt;
  if (key2 === m.key) return;
  m.key = key2;
  if (!m.cv) {
    m.cv = $('face-mask');
    if (!m.cv) return;
    m.cx = m.cv.getContext('2d');
  }
  const c = m.cx;
  c.clearRect(0, 0, 320, 360);
  c.lineCap = 'round'; c.lineJoin = 'round';

  // Axlar och hals står stilla
  c.fillStyle = shirt;
  c.beginPath(); c.moveTo(10, 360); c.quadraticCurveTo(20, 268, 120, 252); c.lineTo(200, 252); c.quadraticCurveTo(300, 268, 310, 360); c.closePath(); c.fill();
  c.fillStyle = skin;
  c.fillRect(135, 205, 50, 60);
  c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(135, 205, 50, 14);

  // Huvudet: lutar (roll), flyttar sig lite (vrid, nick) och ansiktsdragen glider åt sidan så det ser ut att vridas
  c.save();
  c.translate(160 + yaw * 26, 150 - pitch * 12);
  c.rotate(roll * 0.38);
  c.fillStyle = skin;
  c.beginPath(); c.ellipse(-79, 8, 10, 18, 0, 0, 7); c.ellipse(79, 8, 10, 18, 0, 0, 7); c.fill(); // öron
  c.beginPath(); c.ellipse(0, 0, 76, 92, 0, 0, 7); c.fill(); // ansikte
  c.fillStyle = hair;
  c.beginPath(); c.ellipse(0, -30, 80, 66, 0, Math.PI, 0); c.quadraticCurveTo(48, -52 - pitch * 6, 0, -48); c.quadraticCurveTo(-48, -52 - pitch * 6, -80, -30); c.fill(); // hår

  const fx = yaw * 22, fy = -pitch * 8; // ansiktsdragens förskjutning
  const sq = 1 - Math.abs(yaw) * 0.12;  // lite smalare när huvudet är vridet
  const eye = (x, close) => {
    const ex = x * sq + fx, ey = -6 + fy, h = 12 * (1 - close);
    c.fillStyle = '#fff'; c.strokeStyle = '#222'; c.lineWidth = 3;
    if (h < 1.5) { c.beginPath(); c.moveTo(ex - 14, ey); c.lineTo(ex + 14, ey); c.stroke(); return; }
    c.beginPath(); c.ellipse(ex, ey, 14, h, 0, 0, 7); c.fill();
    c.fillStyle = '#222'; c.beginPath(); c.ellipse(ex + yaw * 5, ey + pitch * -3, 6, Math.min(6, h), 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(ex - 16, ey - h - 8); c.lineTo(ex + 16, ey - h - 8 - pitch * 2); c.stroke(); // ögonbryn
  };
  eye(-32, bl); // (vänster öga på skärmen = vänster öga hos den som tittar i bilden)
  eye(32, br);

  // Mun: bredd (smal–bred), le (mungiporna uppåt) och öppen (underläppen nedåt)
  const mw = 24 + wid * 12 + smile * 10, mx = fx * 0.9, my = 48 + fy;
  const up = smile * 14, dn = open * 30;
  c.strokeStyle = '#7a2c2c'; c.lineWidth = 4;
  c.fillStyle = '#5a1a22';
  c.beginPath();
  c.moveTo(mx - mw, my - up);
  c.quadraticCurveTo(mx, my + 6 - up * 0.4, mx + mw, my - up);
  c.quadraticCurveTo(mx, my + 8 + dn + smile * 6, mx - mw, my - up);
  c.closePath();
  if (open > 0.06) c.fill();
  c.stroke();
  if (tongue > 0.25) { c.fillStyle = '#e0607a'; c.beginPath(); c.ellipse(mx, my + dn * 0.6 + 10 + tongue * 8, 11, 8 + tongue * 10, 0, 0, 7); c.fill(); }
  c.restore();
}

// Visas bara på spelsidorna och när den är vald (js/face.js faceApplyView sätter klasserna). Utan ansikte i bild
// ritas figuren i viloläge.
function faceMaskIdle() { FACE_MASK.key = ''; faceMaskDraw({}); }
