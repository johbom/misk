// FaceControl – läser huvudpose + ansiktsuttryck från kameran (MediaPipe Face Landmarker)
// och ger normaliserade styrparametrar. Allt körs lokalt i webbläsaren.
import { FaceLandmarker, FilesetResolver } from "./vendor/vision_bundle.mjs";

// ---------- One Euro-filter: jämnar ut brus men behåller snabba rörelser ----------
class OneEuro {
  constructor(minCutoff = 1.2, beta = 0.02, dCutoff = 1) {
    Object.assign(this, { minCutoff, beta, dCutoff });
    this.x = null; this.dx = 0; this.t = null;
  }
  static alpha(cutoff, dt) { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); }
  filter(v, t) {
    if (this.x === null) { this.x = v; this.t = t; return v; }
    const dt = Math.max((t - this.t) / 1000, 1e-3); this.t = t;
    const dx = (v - this.x) / dt;
    this.dx += OneEuro.alpha(this.dCutoff, dt) * (dx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += OneEuro.alpha(cutoff, dt) * (v - this.x);
    return this.x;
  }
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));

// Rå parametrar vi följer. Pose i grader, övriga 0..1 (mungipsbredd är en kvot).
// Fler uttryck (bryn, blick, ögon, mun, kinder): kalibreras och mäts som de andra. Bryn och blick går åt två håll (−1…+1),
// övriga 0…1. Används av kopplingarna (js/face.js) och bysten (js/facemask.js).
const EXTRA_BI = ["browL", "browR", "gazeX", "gazeY"];
const EXTRA_EXPR = ["wide", "squint", "smileL", "smileR", "frown", "pucker", "cheek", "sneer"];
const RAW_KEYS = ["yaw", "pitch", "roll", "blinkL", "blinkR", "mouthOpen", "mouthWidth", "smile", "tongueOut", ...EXTRA_BI, ...EXTRA_EXPR];

export class FaceControl {
  constructor(opts = {}) {
    this.opts = {
      assetBase: new URL("./vendor/", import.meta.url).href,
      // Vinkelutslag (grader) som motsvarar 1.0 efter kalibrering
      range: { yaw: 30, pitch: 20, roll: 25 },
      // Hur mycket uttryck över neutralt som motsvarar 1.0 (blendshape-enheter)
      expressionRange: { blinkL: 0.6, blinkR: 0.6, mouthOpen: 0.5, smile: 0.5, tongueOut: 1, mouthWidth: 0.1,
        browL: 0.5, browR: 0.5, gazeX: 0.4, gazeY: 0.4, wide: 0.5, squint: 0.5, smileL: 0.5, smileR: 0.5, frown: 0.4, pucker: 0.6, cheek: 0.5, sneer: 0.4 },
      // Dödzon (andel av utslaget): små rörelser kring neutralläget räknas som stillastående
      dead: { yaw: 0.05, pitch: 0.05, roll: 0.05, browL: 0.05, browR: 0.05, gazeX: 0.05, gazeY: 0.05 },
      // Tecken per pose-axel – justera om en riktning känns åt fel håll
      sign: { yaw: -1, pitch: -1, roll: 1 }, // (testat: utan vändning blev vridning och nick spegelvända)
      // Trösklar (på/av med hysteres) för digitala tillstånd
      thresholds: { blinkL: [0.6, 0.4], blinkR: [0.6, 0.4], mouthOpen: [0.35, 0.2], smile: [0.5, 0.3], tongueOut: [0.5, 0.3],
        wide: [0.5, 0.3], squint: [0.5, 0.3], smileL: [0.5, 0.3], smileR: [0.5, 0.3], frown: [0.5, 0.3], pucker: [0.5, 0.3], cheek: [0.5, 0.3], sneer: [0.5, 0.3] },
      tongueScale: 0.06, // hur mycket rödare (R−G)/summa ska vara än hakans hud för att tungan räknas som fullt ute
      minInterval: 30, // ms mellan två spårningar (cirka 30 bilder i sekunden som mest)
      searchInterval: 100, // ms mellan två försök när inget ansikte syns
      busyFactor: 0, // 0 = av. T.ex. 1.25: spårningen tar högst 80 % av huvudtråden (kan sänka bildfrekvensen på en långsam enhet)
      filter: { minCutoff: 1.2, beta: 0.02 },
      channel: null, // BroadcastChannel-namn (av i Hover Pads)
      ...opts,
    };
    this.listeners = new Set();
    this.neutral = Object.fromEntries(RAW_KEYS.map((k) => [k, 0]));
    this.neutral.mouthWidth = 0; // sätts vid kalibrering; 0 = ej kalibrerad
    this.filters = Object.fromEntries(RAW_KEYS.map((k) => [k, new OneEuro(this.opts.filter.minCutoff, this.opts.filter.beta)]));
    this.state = {};
    this.calib = null;
    this.running = false;
    this._gen = 0; // räknas upp av stop(): avbryter en start som väntar
    this.last = null;
    this.bc = null;
    this.active = true; // spårar kameran just nu? (js/face.js slår av det när ingen koppling eller vy behöver det)
    this.tongueOn = true; // mäta tungan i bilden? (kostar en bildläsning per bild; av när ingen använder den)
    if (this.opts.channel) { try { this.bc = new BroadcastChannel(this.opts.channel); } catch { /* ingen */ } }
  }

  async init() {
    const fileset = await FilesetResolver.forVisionTasks(this.opts.assetBase);
    const make = (delegate) => FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: this.opts.assetBase + "face_landmarker.task", delegate },
      runningMode: "VIDEO",
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    });
    // Grafikkortet först (snabbast och snålast); går det inte (äldre enhet, drivrutin) tar processorn över
    try { this.landmarker = await make("GPU"); this.delegate = "GPU"; } catch { this.landmarker = await make("CPU"); this.delegate = "CPU"; }
  }

  async start(video) {
    this.video = video;
    const gen = ++this._gen; // stop() under väntan (t.ex. behörighetsfrågan) gör att den här starten avbryts
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
      audio: false,
    });
    if (gen !== this._gen) { stream.getTracks().forEach((t) => t.stop()); throw new Error("Kameran stängdes innan den hann starta."); }
    this.stream = stream;
    // Försvinner kameran (urdragen, åtkomsten återkallad) ska appen få veta det
    stream.getVideoTracks().forEach((tr) => tr.addEventListener("ended", () => {
      if (this.stream === stream && this.running) { this.stop(); this.onEnded?.(); }
    }));
    video.srcObject = stream;
    try { await video.play(); } catch (e) { if (gen === this._gen) this.stop(); throw e; }
    if (gen !== this._gen) throw new Error("Kameran stängdes innan den hann starta.");
    this.running = true;
    this._loop();
  }

  stop() {
    this._gen++;
    this.running = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  onUpdate(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  // Samla ~2 s med neutralt ansikte (blicka rakt fram, mun stängd, slappt ansikte)
  calibrate(ms = 2000) {
    return new Promise((resolve) => { this.calib = { until: performance.now() + ms, sum: {}, n: 0, resolve }; });
  }

  _loop() {
    if (!this.running) return;
    // En väntande bildåterkallelse från en tidigare körning får inte starta en andra loop
    const gen = this._gen;
    if (this._loopGen === gen && this._loopLive) return;
    this._loopGen = gen; this._loopLive = true;
    this._tick(gen);
  }

  _tick(gen) {
    if (!this.running || gen !== this._gen) { if (gen === this._loopGen) this._loopLive = false; return; }
    const v = this.video;
    const now = performance.now();
    // Spårningen är det som kostar processorkraft. Den hoppas över när ingen behöver den (active = false, se js/face.js
    // faceUpdateTracking) och begränsas till cirka 30 bilder i sekunden, även om kameran levererar fler. Rörelserna jämnas
    // ändå ut av filtret, så det märks inte.
    // Syns inget ansikte finns inget att styra med: leta lugnare (cirka 10 gånger i sekunden) tills det syns igen
    let gap = this.last && this.last.tracking === false ? this.opts.searchInterval : this.opts.minInterval;
    // Valfritt skydd för långsamma enheter (busyFactor > 0): spårningen väntar minst busyFactor × så länge som en bild tog, så att
    // den inte tar all tid på huvudtråden. Av som standard, eftersom det kan sänka bildfrekvensen på en enhet som inte hinner med.
    if (this.opts.busyFactor) gap = Math.max(gap, (this._cost || 0) * this.opts.busyFactor);
    if (this.active && v.readyState >= 2 && v.currentTime !== this._lastTime && now - (this._lastDetect || 0) >= gap) {
      this._lastTime = v.currentTime;
      this._lastDetect = now;
      try {
        const res = this.landmarker.detectForVideo(v, now);
        this._handle(res, now);
      } catch (e) {
        // Ett enstaka fel ska inte döda loopen; många i rad stänger kameran och meddelar appen
        this._errs = (this._errs || 0) + 1;
        if (this._errs >= 30) { this.stop(); this.onEnded?.(e); return; }
        this.last = { t: now, tracking: false };
      }
      if (this.last && this.last.tracking !== undefined && this._errs && this.last.tracking) this._errs = 0;
      // Hur länge bilden tog (jämnas ut). Begränsad uppåt, så att den första bilden (modellen värms upp) eller ett enstaka hack
      // inte får spårningen att stanna i flera sekunder.
      const cost = Math.min(performance.now() - now, 120);
      this._cost = this._cost ? this._cost * 0.7 + cost * 0.3 : cost;
      this.frames = (this.frames || 0) + 1;
    }
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => this._tick(gen));
    else requestAnimationFrame(() => this._tick(gen));
  }

  _extractRaw(res) {
    const lm = res.faceLandmarks?.[0];
    const bs = res.faceBlendshapes?.[0]?.categories;
    const mat = res.facialTransformationMatrixes?.[0]?.data;
    if (!lm || !bs || !mat) return null;
    const b = {}; for (const c of bs) b[c.categoryName] = c.score;

    // Rotationsmatris (kolumnvis 4x4), normalisera kolumner om skala ingår
    const col = (i) => { const x = mat[i * 4], y = mat[i * 4 + 1], z = mat[i * 4 + 2]; const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
    const [c0, c1, c2] = [col(0), col(1), col(2)];
    const R = [[c0[0], c1[0], c2[0]], [c0[1], c1[1], c2[1]], [c0[2], c1[2], c2[2]]];
    const deg = 180 / Math.PI;
    const pitch = Math.asin(clamp(-R[1][2], -1, 1)) * deg; // nick (upp/ned)
    const yaw = Math.atan2(R[0][2], R[2][2]) * deg;        // vrid (vänster/höger)
    const roll = Math.atan2(R[1][0], R[1][1]) * deg;       // lutning (öra mot axel)

    // Mungipsbredd: avstånd mungipa–mungipa delat med avstånd mellan ögonens yttre hörn
    // (skalinvariant, oberoende av avstånd till kameran)
    const mouthWidth = dist(lm[61], lm[291]) / (dist(lm[33], lm[263]) || 1);

    const q = (k) => b[k] ?? 0, avg = (a, c) => (q(a) + q(c)) / 2;
    // Bryn: upp (ytterkant eller innerkant) minus ner. Blick: plus = åt höger i den spegelvända bilden, och uppåt.
    const extra = {
      browL: clamp(Math.max(q("browOuterUpLeft"), q("browInnerUp") * 0.9) - q("browDownLeft"), -1, 1),
      browR: clamp(Math.max(q("browOuterUpRight"), q("browInnerUp") * 0.9) - q("browDownRight"), -1, 1),
      gazeX: (q("eyeLookInLeft") + q("eyeLookOutRight") - q("eyeLookOutLeft") - q("eyeLookInRight")) / 2,
      gazeY: avg("eyeLookUpLeft", "eyeLookUpRight") - avg("eyeLookDownLeft", "eyeLookDownRight"),
      wide: avg("eyeWideLeft", "eyeWideRight"), squint: avg("eyeSquintLeft", "eyeSquintRight"),
      smileL: q("mouthSmileLeft"), smileR: q("mouthSmileRight"), frown: avg("mouthFrownLeft", "mouthFrownRight"),
      pucker: Math.max(q("mouthPucker"), q("mouthFunnel") * 0.8), cheek: q("cheekPuff"), sneer: avg("noseSneerLeft", "noseSneerRight"),
    };
    const s = this.opts.sign;
    return {
      ...extra,
      yaw: yaw * s.yaw, pitch: pitch * s.pitch, roll: roll * s.roll,
      blinkL: b.eyeBlinkLeft ?? 0, blinkR: b.eyeBlinkRight ?? 0,
      mouthOpen: b.jawOpen ?? 0,
      smile: ((b.mouthSmileLeft ?? 0) + (b.mouthSmileRight ?? 0)) / 2,
      // MediaPipes modell har ingen tungparameter (kategorin tongueOut finns inte), så tungan hittas i bilden:
      // färgen på hakan under underläppen blir rödare när tungan sticker ut (se _tongue)
      tongueOut: this.tongueOn ? Math.max(b.tongueOut ?? 0, this._tongue(lm, b.jawOpen ?? 0)) : (b.tongueOut ?? 0),
      mouthWidth,
    };
  }

  // Tunga ut, ur bilden. Mäter hur röd en liten yta strax under underläppen är jämfört med hakans hud
  // (en långsam baslinje som uppdateras när munnen är stängd). Bara när munnen är öppen. Ger 0…1.
  _tongue(lm, jaw) {
    const src = this.video;
    const vw = src && (src.videoWidth || src.width), vh = src && (src.videoHeight || src.height);
    if (!vw || !vh) return 0;
    if (!this._tc) { this._tc = document.createElement("canvas"); this._tc.width = 16; this._tc.height = 8; this._tx = this._tc.getContext("2d", { willReadFrequently: true }); }
    const w = Math.abs(lm[291].x - lm[61].x);          // mungipsbredd (andel av bildens bredd)
    const wy = w * vw / vh;                              // samma sträcka mätt i bildens höjd
    const cx = (lm[61].x + lm[291].x) / 2;
    const sx = (cx - 0.3 * w) * vw, sw = 0.6 * w * vw;
    const sy = (lm[17].y + 0.05 * wy) * vh, sh = 0.3 * wy * vh;
    if (sw < 2 || sh < 2 || sx < 0 || sy < 0 || sx + sw > vw || sy + sh > vh) return 0;
    this._tx.drawImage(src, sx, sy, sw, sh, 0, 0, 16, 8);
    const d = this._tx.getImageData(0, 0, 16, 8).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const m = (r - g) / (r + g + b + 1);                 // rödhet, oberoende av ljusstyrka
    this.tongueMetric = m;
    if (this.tongueBase == null) this.tongueBase = m;
    if (jaw < 0.12) this.tongueBase += 0.04 * (m - this.tongueBase); // baslinje: hakans hud när munnen är stängd
    const gate = clamp((jaw - 0.04) / 0.08, 0, 1);       // tungan kan bara vara ute när munnen är öppen
    return clamp((m - this.tongueBase) / this.opts.tongueScale, 0, 1) * gate;
  }

  _handle(res, t) {
    const raw = this._extractRaw(res);
    if (!raw) {
      this.last = { t, tracking: false };
      this._emit(this.last);
      return;
    }
    // Filtrera
    const f = {}; for (const k of RAW_KEYS) f[k] = this.filters[k].filter(raw[k], t);

    // Kalibrering
    if (this.calib) {
      for (const k of RAW_KEYS) this.calib.sum[k] = (this.calib.sum[k] || 0) + raw[k];
      this.calib.n++;
      if (t >= this.calib.until && this.calib.n > 5) {
        for (const k of RAW_KEYS) this.neutral[k] = this.calib.sum[k] / this.calib.n;
        this.calibrated = true;
        this.calib.resolve({ ...this.neutral });
        this.calib = null;
      }
    }

    const r = this.opts.range, er = this.opts.expressionRange, n = this.neutral;
    const dz = (v, d) => (Math.abs(v) <= d ? 0 : Math.sign(v) * (Math.abs(v) - d) / (1 - d));
    const pose = (k) => dz(clamp((f[k] - n[k]) / r[k], -1, 1), this.opts.dead[k] || 0);
    const expr = (k) => clamp((f[k] - n[k]) / er[k], 0, 1);
    // Mungipsbredd: -1 (smal/pucklad) .. +1 (bred)
    // (utan kalibrering finns ingen neutral bredd att jämföra med: 0)
    const width = this.calibrated ? clamp((f.mouthWidth - n.mouthWidth) / er.mouthWidth, -1, 1) : 0;

    const values = {
      yaw: pose("yaw"), pitch: pose("pitch"), roll: pose("roll"),
      blinkL: expr("blinkL"), blinkR: expr("blinkR"),
      mouthOpen: expr("mouthOpen"), smile: expr("smile"), tongueOut: expr("tongueOut"),
      mouthWidth: width,
    };
    for (const k of EXTRA_BI) values[k] = dz(clamp((f[k] - n[k]) / er[k], -1, 1), this.opts.dead[k] || 0);
    for (const k of EXTRA_EXPR) values[k] = expr(k);
    // Raw blendshapes behöver ej neutral-subtraheras om ej kalibrerad -> använd direkt
    if (!this.calibrated) for (const k of ["blinkL", "blinkR", "mouthOpen", "smile", "tongueOut"]) values[k] = clamp(f[k] / er[k], 0, 1);

    // Digitala tillstånd med hysteres
    const th = this.opts.thresholds;
    for (const k of Object.keys(th)) {
      const [on, off] = th[k];
      const was = !!this.state[k];
      this.state[k] = was ? values[k] > off : values[k] > on;
    }

    this.last = {
      t, tracking: true, calibrated: !!this.calibrated,
      values, // alla -1..1 (pose, mouthWidth) eller 0..1 (övriga)
      degrees: { yaw: f.yaw - n.yaw, pitch: f.pitch - n.pitch, roll: f.roll - n.roll },
      rel: Object.fromEntries(RAW_KEYS.map((k) => [k, f[k] - n[k]])), // avvikelse från neutralläget (grader eller uttrycksenheter), för att mäta omfånget
      state: { ...this.state }, // true/false: blinkL, blinkR, mouthOpen, smile, tongueOut
    };
    this._emit(this.last);
  }

  // Neutralläget (kalibreringen) kan sparas och läsas in igen
  getNeutral() { return { ...this.neutral }; }
  setNeutral(n) {
    for (const k of RAW_KEYS) if (Number.isFinite(n?.[k])) this.neutral[k] = n[k];
    this.calibrated = true;
  }

  _emit(p) {
    for (const fn of this.listeners) fn(p);
    this.bc?.postMessage(p);
  }
}
