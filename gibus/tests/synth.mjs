// Générateur de gestes synthétiques : squelette 2D au format MediaPipe (33 points, x/y normalisés, y vers le bas).
// Sert uniquement aux tests : il simule un humain qui refait « presque pareil » (retard, vitesse, amplitude, tremblement, trous).

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
const D = Math.PI / 180;
const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
// interpolation douce entre points clés [[t, valeur], ...]
function keys(k, t) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i][0]) { const [t0, v0] = k[i - 1], [t1, v1] = k[i]; return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0)); }
  }
  return k[k.length - 1][1];
}

// Angles : 0 = membre pendant vers le bas, 90° = vers l'extérieur à l'horizontale, 180° = vers le haut.
const REST = { lUp: 8, lFo: 6, rUp: 8, rFo: 6, lTh: 3, lSh: 0, rTh: 3, rSh: 0, drop: 0 };
export const GESTURES = {
  // bras droit levé qui salue : avant-bras qui oscille
  wave: (t) => ({ rUp: 100, rFo: 100 + 38 * Math.sin(2 * Math.PI * 0.8 * t), rUpOff: 0 }),
  // jumping jacks : les 2 bras montent/descendent, jambes qui s'écartent
  jacks: (t) => { const u = 0.5 - 0.5 * Math.cos(2 * Math.PI * 0.6 * t); return { lUp: 10 + 150 * u, lFo: 10 + 150 * u, rUp: 10 + 150 * u, rFo: 10 + 150 * u, lTh: 4 + 18 * u, rTh: 4 + 18 * u }; },
  // lever le bras gauche, le baisser, puis le droit
  raiseLR: (t) => { const l = keys([[0, 0], [0.6, 0], [1.6, 1], [2.2, 1], [2.8, 0], [5, 0]], t), r = keys([[0, 0], [2.8, 0], [3.6, 1], [4.1, 1], [4.8, 0], [5, 0]], t); return { lUp: 8 + 150 * l, lFo: 6 + 160 * l, rUp: 8 + 150 * r, rFo: 6 + 160 * r }; },
  // moulinet du bras droit (rotation continue dans le plan de l'image, 1 tour toutes les 2 s)
  circles: Object.assign((t) => ({ rUp: 180 * t, rFo: 180 * t + 25 }), { rotating: true }),
  // 2 squats
  squat: (t) => { const u = 0.5 - 0.5 * Math.cos(2 * Math.PI * 0.4 * t); return { drop: 0.14 * u, lTh: 3 + 40 * u, rTh: 3 + 40 * u, lSh: -40 * u, rSh: -40 * u, lUp: 8 + 70 * u, rUp: 8 + 70 * u, lFo: 6 + 80 * u, rFo: 6 + 80 * u }; },
  // les deux bras levés et tenus
  oneUp: () => ({ rUp: 173, rFo: 176 }),   // une seule main levée, immobile
  holdUp: (t) => { const u = keys([[0, 0], [0.8, 0], [1.6, 1], [5, 1]], t); return { lUp: 8 + 165 * u, lFo: 6 + 170 * u, rUp: 8 + 165 * u, rFo: 6 + 170 * u }; },
  // balayage horizontal des deux bras
  sweep: (t) => ({ lUp: 90, rUp: 90, lFo: 90 + 45 * Math.sin(2 * Math.PI * 0.5 * t), rFo: 90 + 45 * Math.sin(2 * Math.PI * 0.5 * t + Math.PI) }),
  // genou levé + bras gauche qui monte (asymétrique)
  stork: (t) => { const u = keys([[0, 0], [1, 1], [3, 1], [4, 0], [5, 0]], t); return { lTh: 3 + 70 * u, lSh: -60 * u, lUp: 8 + 120 * u, lFo: 6 + 130 * u }; },
  // sauts sur place : tout le corps monte et descend, bras le long du corps
  hop: (t) => ({ drop: -0.13 * Math.abs(Math.sin(2 * Math.PI * 0.7 * t)) }),
  // 8 mouvements tous différents : un membre à la fois (bras droit, bras gauche, jambes, saut-flexion, coude)
  combo: (t) => {
    const r1 = keys([[0, 0], [0.2, 0], [0.65, 1], [1.4, 1], [1.85, 2], [5, 2]], t);
    const l1 = keys([[0, 0], [0.8, 0], [1.25, 1], [2.0, 1], [2.45, 2], [5, 2]], t);
    const rl = keys([[0, 0], [2.6, 0], [3.05, 1], [5, 1]], t), ll = keys([[0, 0], [3.2, 0], [3.65, 1], [5, 1]], t);
    const dr = keys([[0, 0], [3.8, 0], [4.2, 1], [5, 1]], t), el = keys([[0, 0], [4.3, 0], [4.75, 1], [5, 1]], t);
    const arm = (u) => (u <= 1 ? 8 + 82 * u : 90 + 80 * (u - 1));
    return { rUp: arm(r1), rFo: arm(r1) - 170 * 0 - 110 * el, lUp: arm(l1), lFo: arm(l1), rTh: 3 + 67 * rl, lTh: 3 + 67 * ll, drop: 0.14 * dr };
  },
  // quasi immobile (légers tremblements)
  still: (t) => ({ lUp: 8 + 1.5 * Math.sin(t * 2), rUp: 8 + 1.5 * Math.sin(t * 1.7) }),
};
export const GESTURE_NAMES = Object.keys(GESTURES);

function pose(angles, body) {
  const a = { ...REST, ...angles };
  const { cx, cy, T } = body; // T = longueur du buste (mi-épaules → mi-hanches)
  const hip = { x: cx, y: cy + a.drop * (T / 0.25) };
  const sm = { x: hip.x, y: hip.y - T };
  const at = (p, ang, len, side) => ({ x: p.x + side * Math.sin(ang * D) * len, y: p.y + Math.cos(ang * D) * len });
  const P = {};
  const sw = 0.4 * T, hw = 0.25 * T;
  for (const [side, s] of [['l', 1], ['r', -1]]) {
    const sh = { x: sm.x + s * sw, y: sm.y };
    const el = at(sh, a[side + 'Up'], 0.6 * T, s);
    const wr = at(el, a[side + 'Fo'], 0.5 * T, s);
    const hp = { x: hip.x + s * hw, y: hip.y };
    const kn = at(hp, a[side + 'Th'], 0.8 * T, s);
    const an = at(kn, a[side + 'Sh'], 0.8 * T, s);
    Object.assign(P, { [side + 'S']: sh, [side + 'E']: el, [side + 'W']: wr, [side + 'H']: hp, [side + 'K']: kn, [side + 'A']: an });
  }
  const nose = { x: sm.x, y: sm.y - 0.45 * T };
  const lm = new Array(33);
  const put = (i, p, dx = 0, dy = 0) => { lm[i] = { x: p.x + dx * T, y: p.y + dy * T, z: 0, v: 0.98 }; };
  put(0, nose);
  for (const i of [1, 2, 3]) put(i, nose, -0.06, -0.04); for (const i of [4, 5, 6]) put(i, nose, 0.06, -0.04);
  put(7, nose, -0.12); put(8, nose, 0.12); put(9, nose, -0.04, 0.08); put(10, nose, 0.04, 0.08);
  put(11, P.lS); put(12, P.rS); put(13, P.lE); put(14, P.rE); put(15, P.lW); put(16, P.rW);
  for (const i of [17, 19, 21]) put(i, P.lW, 0.03, 0.05); for (const i of [18, 20, 22]) put(i, P.rW, -0.03, 0.05);
  put(23, P.lH); put(24, P.rH); put(25, P.lK); put(26, P.rK); put(27, P.lA); put(28, P.rA);
  put(29, P.lA, 0, 0.05); put(30, P.rA, 0, 0.05); put(31, P.lA, 0.05, 0.08); put(32, P.rA, -0.05, 0.08);
  return lm;
}

// Une « exécution » par un humain : réf = gestes parfaits ; opts = imperfections.
export function perform(gestureName, o = {}) {
  const { seed = 1, fps = 30, dur = 5, jitter = 0.004, shift = 0, speed = 1, amp = 0.08, wobbleDeg = 4, scale = 1, cx = 0.5, cy = 0.5, dropout = 0.03, outliers = 0.01, mirror = false, warp = 0.06, ampScale = 1 } = o;
  const r = rng(seed * 7919 + 13);
  const g = GESTURES[gestureName];
  const T = 0.25 * scale;
  const chan = ['lUp', 'lFo', 'rUp', 'rFo', 'lTh', 'lSh', 'rTh', 'rSh'];
  const ch = {}; for (const c of chan) ch[c] = { gain: 1 + (r() * 2 - 1) * amp, A: wobbleDeg * (0.5 + r()), f: 0.3 + 0.5 * r(), ph: 2 * Math.PI * r() };
  const wph = 2 * Math.PI * r();
  const frames = [];
  const t0 = -0.5 * (1 / fps) * r();
  for (let k = 0; k < fps * dur; k++) {
    const t = k / fps + t0 + (r() - 0.5) * 0.004;
    if (r() < dropout) { frames.push(null); continue; }
    const tau = Math.max(0, (t - shift) * speed + warp * Math.sin(2 * Math.PI * 0.35 * t + wph));
    const base0 = g(Math.min(tau, dur));
    const base = { ...base0 };
    if (ampScale !== 1) for (const k of Object.keys(base)) if (k in REST) base[k] = REST[k] + (base[k] - REST[k]) * ampScale;
    const ang = { ...base };
    for (const c of chan) {
      const v = (base[c] ?? REST[c]);
      ang[c] = (g.rotating ? v : v * ch[c].gain) + ch[c].A * Math.sin(2 * Math.PI * ch[c].f * t + ch[c].ph);
    }
    let lm = pose(ang, { cx: cx + 0.01 * Math.sin(t), cy: cy, T });
    if (mirror) {
      // geste exécuté du côté opposé du corps (gauche ↔ droite)
      const m = lm.map((p) => ({ ...p, x: 2 * cx - p.x }));
      const swap = [[1, 4], [2, 5], [3, 6], [7, 8], [9, 10], [11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32]];
      for (const [a, b] of swap) [m[a], m[b]] = [m[b], m[a]];
      lm = m;
    }
    lm = lm.map((p) => ({ x: p.x + gauss(r) * jitter * scale / scale, y: p.y + gauss(r) * jitter, z: 0, v: p.v }));
    if (r() < outliers) { const i = 11 + Math.floor(r() * 18); lm[i].x += (r() - 0.5) * 0.15; lm[i].y += (r() - 0.5) * 0.15; }
    frames.push({ t: Math.max(0, t), lm });
  }
  return frames.map((f, k) => f || { t: k / fps, lm: null });
}
