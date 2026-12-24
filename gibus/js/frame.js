// Cadre virtuel vert/rouge : le corps entier doit être visible et à l'intérieur du cadre.
// Module pur, testé sous Node.

export const MARGIN = 0.04;         // le cadre vert est inscrit à 4 % des bords de l'image
export const MIN_VISIBILITY = 0.5;
export const VERT_APRES = 5;        // images consécutives correctes avant de passer au vert
export const ROUGE_APRES = 3;       // images consécutives mauvaises avant de repasser au rouge

// points exigés (indices MediaPipe Pose) et leur nom pour le message d'aide
const REQUIRED = [
  [0, 'tête'], [11, 'épaule gauche'], [12, 'épaule droite'], [13, 'coude gauche'], [14, 'coude droit'],
  [15, 'main gauche'], [16, 'main droite'], [23, 'hanche gauche'], [24, 'hanche droite'],
  [25, 'genou gauche'], [26, 'genou droit'], [27, 'pied gauche'], [28, 'pied droit'],
];

// lm : null ou 33 × {x, y, v}. Renvoie { ok, missing: [noms des points hors cadre ou cachés] }.
export function bodyInFrame(lm) {
  if (!lm) return { ok: false, missing: ['personne détectée'] };
  const missing = [];
  for (const [i, name] of REQUIRED) {
    const p = lm[i];
    const inside = p && p.x >= MARGIN && p.x <= 1 - MARGIN && p.y >= MARGIN && p.y <= 1 - MARGIN;
    if (!inside || (p.v ?? 1) < MIN_VISIBILITY) missing.push(name);
  }
  return { ok: missing.length === 0, missing };
}

// Anti-clignotement : le cadre change de couleur seulement après plusieurs images identiques.
export class FrameGate {
  constructor() { this.green = false; this.good = 0; this.bad = 0; }
  update(ok) {
    if (ok) { this.good++; this.bad = 0; if (!this.green && this.good >= VERT_APRES) this.green = true; }
    else { this.bad++; this.good = 0; if (this.green && this.bad >= ROUGE_APRES) this.green = false; }
    return this.green;
  }
  reset() { this.green = false; this.good = 0; this.bad = 0; }
}

// Pendant la prise, on est plus souple : les mains, coudes et genoux peuvent sortir. Il faut garder la tête, le buste et les pieds
// dans l'image (sans marge). Le buste doit être vraiment vu ; la tête et les pieds peuvent être cachés un instant (demi-tour, accroupi).
const SUIVI = [0, 11, 12, 23, 24, 27, 28], BUSTE = [11, 12, 23, 24];
export function corpsSuivi(lm) {
  return !!lm && SUIVI.every((i) => lm[i] && lm[i].x >= 0 && lm[i].x <= 1 && lm[i].y >= 0 && lm[i].y <= 1) && BUSTE.every((i) => (lm[i].v ?? 1) >= MIN_VISIBILITY);
}

// Part des images d'une prise où le corps est bien suivi (images sans corps comprises).
export function inFrameRatio(frames) {
  if (!frames.length) return 0;
  return frames.filter((f) => f && f.lm && corpsSuivi(f.lm)).length / frames.length;
}
