// Outil « gestes finaux » : logique pure (testable sous Node, sans navigateur).
//  - brasLeves : combien de bras sont levés au-dessus de la tête (0, 1 ou 2) ;
//  - ArmsDecider : 2 bras levés tenus = valider, 1 bras levé tenu = refaire ;
//  - encodeGeste / decodeGeste : un geste (clip 3D de 75 images) en une ligne de texte courte à coller dans le chat, avec contrôle d'intégrité.
import { CLIP_FPS, CLIP_SEC, NL, STRIDE } from './clip.js';

const N = CLIP_FPS * CLIP_SEC;

// ---------- bras levés ----------
// lm : 33 × {x, y, v} (image, y vers le bas). Un bras est « levé » si son poignet est au-dessus du nez.
export function brasLeves(lm) {
  if (!lm) return 0;
  const nose = lm[0]; if (!nose || (nose.v ?? nose.visibility ?? 1) < 0.5) return 0;
  return [15, 16].filter((i) => lm[i] && (lm[i].v ?? lm[i].visibility ?? 1) >= 0.35 && lm[i].y < nose.y - 0.04).length;
}

// Il faut d'abord avoir les bras baissés un moment (« armé »), puis tenir les bras levés HOLD_MS.
// À la fin : au moins BOTH_MS passées avec les 2 bras levés = valider ; sinon refaire. (Un seul faux « 2 bras » d'une image ne valide pas.)
export class ArmsDecider {
  constructor({ hold = 1500, grace = 350, bothMs = 500, quiet = 700 } = {}) { Object.assign(this, { hold, grace, bothNeeded: bothMs, quiet }); this.reset(0); }
  reset(now) { this.armed = false; this.quietFrom = now; this.t0 = null; this.seen = now; this.both = 0; this.last = now; this.n = 0; }
  // renvoie { armed, progress (0..1), n, label : 'valider' | 'refaire' | null, result : 'valider' | 'refaire' | null }
  update(now, n) {
    const dt = Math.min(120, Math.max(0, now - this.last)); this.last = now; this.n = n;
    let result = null;
    if (!this.armed) {
      if (n === 0) { if (now - this.quietFrom >= this.quiet) this.armed = true; } else this.quietFrom = now;
    } else {
      if (n > 0) {
        this.seen = now;
        if (this.t0 === null) { this.t0 = now; this.both = 0; }
        if (n === 2) this.both += dt;
      } else if (this.t0 !== null && now - this.seen > this.grace) { this.t0 = null; this.both = 0; }
      if (this.t0 !== null && now - this.t0 >= this.hold) {
        result = this.both >= this.bothNeeded ? 'valider' : 'refaire';
        this.t0 = null; this.both = 0;
      }
    }
    const holding = this.t0 !== null;
    return {
      armed: this.armed, n, result,
      progress: holding ? Math.min(1, (now - this.t0) / this.hold) : 0,
      label: holding ? (this.both >= this.bothNeeded * 0.5 || n === 2 ? 'valider' : 'refaire') : null,
    };
  }
}

// ---------- codage d'un geste en texte ----------
// On garde les 21 points que l'avatar utilise (nez, oreilles, bras, mains, hanches, jambes, pointes de pieds) ; le décodeur recopie les autres.
// Centimètres : 1re image en entiers 16 bits, ensuite écarts d'une image à l'autre en entiers 8 bits (corrigés de l'erreur déjà faite). Puis base64.
export const GARDES = [0, 7, 8, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 23, 24, 25, 26, 27, 28, 31, 32];
const NK = GARDES.length * 3;
const COPIES = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 9: 0, 10: 0, 21: 15, 22: 16, 29: 27, 30: 28 };   // point absent → point recopié
const ENTETE = 'GIBUS-GESTE-1';

function somme(bytes) { let a = 1, b = 0; for (const x of bytes) { a = (a + x) % 65521; b = (b + a) % 65521; } return ((b << 16) | a) >>> 0; }
const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (t) => { const s = atob(t); const o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; };

// clip : { n: 75, fps: 15, data: Float32Array(75*99) en mètres } → une ligne « GIBUS-GESTE-1|nom|somme|base64 »
export function encodeGeste(clip, nom) {
  if (!clip || clip.n !== N || clip.fps !== CLIP_FPS) throw new Error('geste invalide');
  const bytes = new Uint8Array(NK * 2 + (N - 1) * NK), dv = new DataView(bytes.buffer);
  const rec = new Int32Array(NK);                       // ce que le décodeur reconstruira (en cm)
  let o = 0;
  for (let f = 0; f < N; f++) for (let g = 0; g < GARDES.length; g++) for (let c = 0; c < 3; c++) {
    const k = g * 3 + c, v = Math.round(clip.data[f * STRIDE + GARDES[g] * 3 + c] * 100);
    if (f === 0) { const q = Math.max(-32000, Math.min(32000, v)); dv.setInt16(o, q, true); o += 2; rec[k] = q; }
    else { const d = Math.max(-127, Math.min(127, v - rec[k])); dv.setInt8(o, d); o += 1; rec[k] += d; }
  }
  const nomPropre = String(nom || 'geste').replace(/[|\r\n]/g, ' ').trim().slice(0, 40) || 'geste';
  return `${ENTETE}|${nomPropre}|${somme(bytes).toString(16)}|${b64(bytes)}`;
}

// ligne → { nom, clip } ou null si la ligne est abîmée (coupée, mal copiée)
export function decodeGeste(ligne) {
  try {
    const p = String(ligne).trim().split('|');
    if (p.length !== 4 || p[0] !== ENTETE) return null;
    const bytes = unb64(p[3]);
    if (bytes.length !== NK * 2 + (N - 1) * NK || somme(bytes).toString(16) !== p[2]) return null;
    const dv = new DataView(bytes.buffer), data = new Float32Array(N * STRIDE), rec = new Int32Array(NK);
    let o = 0;
    for (let f = 0; f < N; f++) {
      for (let k = 0; k < NK; k++) { if (f === 0) { rec[k] = dv.getInt16(o, true); o += 2; } else { rec[k] += dv.getInt8(o); o += 1; } }
      for (let g = 0; g < GARDES.length; g++) for (let c = 0; c < 3; c++) data[f * STRIDE + GARDES[g] * 3 + c] = rec[g * 3 + c] / 100;
      for (const [i, j] of Object.entries(COPIES)) for (let c = 0; c < 3; c++) data[f * STRIDE + i * 3 + c] = data[f * STRIDE + j * 3 + c];
    }
    return { nom: p[1], clip: { n: N, fps: CLIP_FPS, data } };
  } catch (e) { return null; }
}

// Écart maximal (m) entre deux clips, sur les points gardés : sert aux tests.
export function ecartMax(a, b) {
  let m = 0;
  for (let f = 0; f < N; f++) for (const g of GARDES) for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(a.data[f * STRIDE + g * 3 + c] - b.data[f * STRIDE + g * 3 + c]));
  return m;
}
export { NL };
