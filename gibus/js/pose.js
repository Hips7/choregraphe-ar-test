// Sources de poses : caméra réelle (MediaPipe, sur le téléphone) ou rejeu de gestes de test (?sim=).
// Une source fournit detect(now) → undefined (pas de nouvelle image) | null (image sans corps) | 33 × {x, y, v}.

const MP_VERSION = '0.10.21';                       // même version que la page de danse déjà validée sur le S21
const MP_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

let landmarker = null;
export async function loadLandmarker() {
  if (landmarker) return landmarker;
  const { PoseLandmarker, FilesetResolver } = await import(`${MP_BASE}/vision_bundle.mjs`);
  const fileset = await FilesetResolver.forVisionTasks(`${MP_BASE}/wasm`);
  const make = (delegate) => PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: 'VIDEO', numPoses: 1,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  try { landmarker = await make('GPU'); }
  catch (e) { console.warn('GPU refusé, passage au processeur :', e); landmarker = await make('CPU'); }
  return landmarker;
}

export class CameraSource {
  constructor(video) { this.video = video; this.stream = null; this.lastVideoTime = -1; this.facing = 'user'; this.mirror = true; this.gen = 0; }
  get size() { return { w: this.video.videoWidth || 480, h: this.video.videoHeight || 640 }; }
  isLive() { return !!this.stream && this.stream.getVideoTracks().some((t) => t.readyState === 'live'); }
  async start(facing = 'user') {
    this.stop();
    const gen = ++this.gen;
    this.facing = facing; this.mirror = facing === 'user';
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
    });
    if (gen !== this.gen) { for (const t of stream.getTracks()) t.stop(); return; }   // un démarrage plus récent a pris la place
    this.stream = stream;
    try {
      this.video.srcObject = stream;
      this.video.muted = true; this.video.playsInline = true;
      await this.video.play();
      if (!this.video.videoWidth) await new Promise((r) => this.video.addEventListener('loadeddata', r, { once: true }));
    } catch (e) { this.stop(); throw e; }
    this.lastVideoTime = -1;
  }
  stop() {
    this.gen++;
    if (this.stream) for (const t of this.stream.getTracks()) t.stop();
    this.stream = null; this.video.srcObject = null;
  }
  detect(now) {
    const v = this.video;
    if (!landmarker || v.readyState < 2 || v.currentTime === this.lastVideoTime) return undefined;
    this.lastVideoTime = v.currentTime;
    const res = landmarker.detectForVideo(v, now);
    const lm = res.landmarks && res.landmarks[0], wl = res.worldLandmarks && res.worldLandmarks[0];
    this.world = lm && wl ? wl.map((q) => ({ x: q.x, y: q.y, z: q.z })) : null;     // points en mètres (3D), pour rejouer le geste sur un avatar
    return lm ? lm.map((p) => ({ x: p.x, y: p.y, v: p.visibility ?? 1 })) : null;
  }
  onCaptureStart() {}
}

// Rejeu pour les tests automatiques : ?sim=wave,wave:out,jacks   (une entrée par prise filmée)
// Entre deux prises, le « joueur » reste debout, immobile, dans le cadre.
export class ReplaySource {
  constructor(specs, synth) {
    this.specs = specs; this.synth = synth; this.mirror = false; this.facing = 'user'; this.size = { w: 600, h: 600 };   // les gestes synthétiques sont en repère carré
    this.idle = synth.perform('still', { seed: 1, dropout: 0, outliers: 0, jitter: 0.002 });
    this.t0 = performance.now(); this.play = null; this.last = -1; this.takeNo = 0;
  }
  async start() {}
  stop() {}
  isLive() { return true; }
  out(lm) {      // les gestes de test n'ont que du 2D : on en tire des points « monde » plausibles (1,9 m de haut pour l'image entière)
    if (!lm) { this.world = null; return lm; }
    const hx = (lm[23].x + lm[24].x) / 2, hy = (lm[23].y + lm[24].y) / 2;
    this.world = lm.map((q) => ({ x: (q.x - hx) * 1.9, y: (q.y - hy) * 1.9, z: 0 }));
    return lm;
  }
  setIdle(name, skip = 0) { this.idle = this.synth.perform(name, { seed: 1, dropout: 0, outliers: 0, jitter: 0.002 }).slice(skip); }   // pose tenue entre deux prises (tests)
  onCaptureStart(now) {
    const spec = this.specs[Math.min(this.takeNo, this.specs.length - 1)] || 'wave';
    this.takeNo++;
    const [name, variant] = spec.split(':');
    const o = { seed: 10 + this.takeNo };
    if (variant === 'out') o.cy = 0.72;                 // pieds hors du cadre
    this.play = { t0: now, none: variant === 'none', frames: this.synth.perform(name, o) };
  }
  detect(now) {
    if (this.play) {
      const k = Math.floor(((now - this.play.t0) / 1000) * 30);
      if (k >= this.play.frames.length) this.play = null;
      else if (k === this.last) return undefined;
      else { this.last = k; return this.play.none ? null : this.out(this.play.frames[k].lm); }
    }
    const k = Math.floor(((now - this.t0) / 1000) * 30);
    if (k === this.last) return undefined;
    this.last = k;
    return this.out(this.idle[k % this.idle.length].lm);
  }
}
