// Son de la révélation : synthèse en couches (rien à télécharger, aucune licence). Les mêmes fonctions servent sur le téléphone (AudioContext)
// et pour le rendu hors-ligne de contrôle (OfflineAudioContext) : on peut donc écouter / mesurer le résultat sans téléphone.
// Chaîne : sons -> (sec + écho de salle) -> compresseur -> limiteur -> sortie. Un « groupe » regroupe des sons qu'on peut couper d'un coup (bouton Passer).

const rnd = (a, b) => a + Math.random() * (b - a);

export function makeBus(ac) {
  const master = ac.createGain(); master.gain.value = 0.85;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.25;
  const lim = ac.createDynamicsCompressor();
  lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
  master.connect(comp); comp.connect(lim); lim.connect(ac.destination);
  // 3 s de bruit blanc réutilisé par tous les souffles
  const nb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // réponse impulsionnelle d'une grande salle (bruit qui s'éteint, de plus en plus sourd)
  const n = Math.floor(ac.sampleRate * 2.2), ir = ac.createBuffer(2, n, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const x = ir.getChannelData(ch); let lp = 0;
    for (let i = 0; i < n; i++) { const u = i / n, k = 0.55 - 0.5 * u; lp += k * ((Math.random() * 2 - 1) - lp); x[i] = lp * Math.pow(1 - u, 2.6) * Math.min(1, i / (ac.sampleRate * 0.01)) * 2.2; }
  }
  return { ac, master, noise: nb, ir };
}

export function makeGroup(bus, wet = 0.5) {
  const { ac } = bus;
  const mix = ac.createGain(), dry = ac.createGain(), send = ac.createGain(), conv = ac.createConvolver(), wetOut = ac.createGain();
  conv.buffer = bus.ir; wetOut.gain.value = wet;
  dry.connect(mix); send.connect(conv); conv.connect(wetOut); wetOut.connect(mix); mix.connect(bus.master);
  return { dry, send, mix, kill(t = ac.currentTime) { mix.gain.cancelScheduledValues(t); mix.gain.setTargetAtTime(0, t, 0.03); } };
}

const noiseSrc = (bus, g, t, dur) => { const s = bus.ac.createBufferSource(); s.buffer = bus.noise; s.loop = true; s.start(t, Math.random() * 2, dur + 0.1); s.stop(t + dur + 0.1); return s; };
// branche un nœud sur le groupe : sec + une part envoyée à l'écho
function plug(bus, g, node, send = 0.25) { node.connect(g.dry); if (send > 0) { const s = bus.ac.createGain(); s.gain.value = send; node.connect(s); s.connect(g.send); } }
function adsr(p, t, pts) {           // pts : [[secondes après t, valeur, 'e'|'l'], …]
  p.setValueAtTime(pts[0][1], t);
  for (let i = 1; i < pts.length; i++) { const [dt, v, k] = pts[i]; if (k === 'e') p.exponentialRampToValueAtTime(Math.max(v, 0.0001), t + dt); else p.linearRampToValueAtTime(v, t + dt); }
}
function osc(bus, type, f0, t, dur) { const o = bus.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.start(t); o.stop(t + dur + 0.05); return o; }
function filt(bus, type, f, q = 1) { const b = bus.ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
function gain(bus, v = 1) { const g = bus.ac.createGain(); g.gain.value = v; return g; }
function softClip(bus, amount = 3) { const w = bus.ac.createWaveShaper(), n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * amount) / Math.tanh(amount); } w.curve = c; w.oversample = '2x'; return w; }

// cloche / cristal : fondamentale + partiels qui s'éteignent à des vitesses différentes
function bell(bus, g, t, f, vol, dur) {
  [[1, 1, 1], [2.01, 0.5, 0.6], [3.0, 0.32, 0.42], [4.2, 0.18, 0.28], [5.4, 0.08, 0.2]].forEach(([m, a, d]) => {
    const o = osc(bus, 'sine', f * m, t, dur), v = gain(bus, 0);
    adsr(v.gain, t, [[0, 0.0001], [0.004, vol * a, 'l'], [dur * d, 0.0001, 'e']]);
    o.connect(v); plug(bus, g, v, 0.5);
  });
}
// (les haut-parleurs de téléphone ne reproduisent presque rien sous 150 Hz : on sature un peu pour créer des harmoniques audibles)
function kick(bus, g, t, vol, f0 = 220, f1 = 75, len = 0.22) {
  const o = osc(bus, 'sine', f0, t, len), v = gain(bus, 0);
  o.frequency.exponentialRampToValueAtTime(f1, t + 0.1);
  adsr(v.gain, t, [[0, 0.0001], [0.004, vol, 'l'], [len, 0.0001, 'e']]);
  o.connect(softClip(bus, 3)).connect(v); plug(bus, g, v, 0.1);
}

// ---------- montée : 7,1 s du bouton « Révéler » jusqu'au choc ----------
export function charge(bus, g, t0, inten = 1, D = 7.1) {
  const ac = bus.ac;
  // ambiance d'arène : grondement grave + murmure de foule
  { const o = osc(bus, 'sine', 55, t0, D), v = gain(bus, 0); adsr(v.gain, t0, [[0, 0.0001], [1.2, 0.03, 'l'], [D - 0.05, 0.05, 'l'], [D, 0.0001, 'e']]); o.connect(v); plug(bus, g, v, 0.1); }
  { const s = noiseSrc(bus, g, t0, D), f = filt(bus, 'bandpass', 520, 0.7), v = gain(bus, 0); adsr(v.gain, t0, [[0, 0.0001], [1.0, 0.022, 'l'], [D - 0.2, 0.04, 'l'], [D, 0.0001, 'e']]); s.connect(f); f.connect(v); plug(bus, g, v, 0.3); }
  // tension : deux dents de scie légèrement désaccordées qui montent en hauteur, filtre qui s'ouvre
  for (const det of [-9, 9]) {
    const t1 = t0 + 1.2, dur = D - 1.2, o = osc(bus, 'sawtooth', 80, t1, dur), f = filt(bus, 'lowpass', 300, 2), v = gain(bus, 0);
    o.detune.value = det; o.frequency.exponentialRampToValueAtTime(500 + 170 * inten, t1 + dur - 0.02);
    f.frequency.setValueAtTime(300, t1); f.frequency.exponentialRampToValueAtTime(4200, t1 + dur - 0.02);
    adsr(v.gain, t1, [[0, 0.0001], [dur * 0.5, 0.015, 'e'], [dur - 0.05, 0.085, 'e'], [dur, 0.0001, 'e']]);
    o.connect(f); f.connect(v); plug(bus, g, v, 0.2);
  }
  // cœur qui s'accélère
  { let s = t0 + 2.0, iv = 0.95; const end = t0 + D - 0.12; while (s < end) { const p = (s - t0 - 2) / (D - 2.1); kick(bus, g, s, 0.13 + 0.33 * p); kick(bus, g, s + 0.17 * Math.min(1, iv / 0.6), 0.06 + 0.16 * p, 200, 90, 0.16); s += iv; iv = Math.max(0.2, iv * 0.92); } }
  // souffle qui monte dans la dernière seconde
  { const t1 = t0 + D - 1.0, s = noiseSrc(bus, g, t1, 1.0), f = filt(bus, 'bandpass', 300, 0.9), v = gain(bus, 0); f.frequency.exponentialRampToValueAtTime(8000, t1 + 0.97); adsr(v.gain, t1, [[0, 0.0001], [0.95, 0.34, 'e'], [1.0, 0.0001, 'e']]); s.connect(f); f.connect(v); plug(bus, g, v, 0.2); }
  // grave qui gonfle
  { const t1 = t0 + D - 1.3, o = osc(bus, 'sine', 60, t1, 1.3), v = gain(bus, 0); o.frequency.exponentialRampToValueAtTime(150, t1 + 1.25); adsr(v.gain, t1, [[0, 0.0001], [1.2, 0.3, 'l'], [1.3, 0.0001, 'e']]); o.connect(softClip(bus, 3)).connect(v); plug(bus, g, v, 0.1); }
  // crépitements électriques : de plus en plus serrés
  { const n = 14 + inten * 8; for (let i = 0; i < n; i++) { const u = Math.pow(Math.random(), 0.7), tt = t0 + 5.3 + u * (D - 5.35), s = noiseSrc(bus, g, tt, 0.08), f = filt(bus, 'highpass', rnd(2200, 5200), 1.5), v = gain(bus, 0); adsr(v.gain, tt, [[0, 0.0001], [0.003, rnd(0.05, 0.16) * (0.5 + u), 'l'], [rnd(0.02, 0.07), 0.0001, 'e']]); s.connect(f); f.connect(v); plug(bus, g, v, 0.35); } }
}

// ---------- le choc, la foule, le carillon de la rareté ----------
// le tir : souffle qui part (de l'aigu vers le grave, comme un rayon qui s'éloigne) + bourdon électrique du rayon pendant ~1 s
export function fire(bus, g, t, inten = 1) {
  const L = 0.5 + 0.12 * inten;
  { const s = noiseSrc(bus, g, t, 0.6), f = filt(bus, 'bandpass', 3500, 1.2), v = gain(bus, 0); f.frequency.exponentialRampToValueAtTime(500, t + 0.45); adsr(v.gain, t, [[0, 0.0001], [0.02, 0.9 * L, 'l'], [0.5, 0.0001, 'e']]); s.connect(f); f.connect(v); plug(bus, g, v, 0.35); }
  [0, 7].forEach((d) => { const o = osc(bus, 'sawtooth', 110, t, 1.4), f = filt(bus, 'lowpass', 2400, 2), v = gain(bus, 0); o.detune.value = d * 10; o.frequency.linearRampToValueAtTime(140, t + 1.2); f.frequency.exponentialRampToValueAtTime(700, t + 1.2); adsr(v.gain, t, [[0, 0.0001], [0.04, 0.22 * L, 'l'], [0.9, 0.18 * L, 'l'], [1.3, 0.0001, 'e']]); o.connect(softClip(bus, 2)).connect(f); f.connect(v); plug(bus, g, v, 0.3); });
  { const o = osc(bus, 'square', 1800, t, 0.25), v = gain(bus, 0); o.frequency.exponentialRampToValueAtTime(300, t + 0.2); adsr(v.gain, t, [[0, 0.0001], [0.005, 0.12 * L, 'l'], [0.22, 0.0001, 'e']]); o.connect(v); plug(bus, g, v, 0.3); }
}
export function impact(bus, g, t, inten = 1) {
  const L = 0.55 + 0.15 * inten;                          // plus c'est rare, plus c'est fort
  // 1. coup grave : sinus qui plonge, saturé (pour qu'on l'entende aussi sur un petit haut-parleur) + « claque » dans le médium
  { const o = osc(bus, 'sine', 150, t, 1.5), v = gain(bus, 0); o.frequency.exponentialRampToValueAtTime(30, t + 0.9); adsr(v.gain, t, [[0, 0.0001], [0.004, 0.8 * L, 'l'], [1.3, 0.0001, 'e']]); o.connect(softClip(bus, 4)).connect(v); plug(bus, g, v, 0.12); }
  { const o = osc(bus, 'sine', 420, t, 0.4), v = gain(bus, 0); o.frequency.exponentialRampToValueAtTime(75, t + 0.22); adsr(v.gain, t, [[0, 0.0001], [0.003, 0.7 * L, 'l'], [0.35, 0.0001, 'e']]); o.connect(softClip(bus, 3)).connect(v); plug(bus, g, v, 0.15); }
  // 2. impact sec : souffle bref qui s'assombrit
  { const s = noiseSrc(bus, g, t, 0.3), f = filt(bus, 'lowpass', 6000, 0.7), v = gain(bus, 0); f.frequency.exponentialRampToValueAtTime(120, t + 0.25); adsr(v.gain, t, [[0, 0.0001], [0.002, 0.8 * L, 'l'], [0.28, 0.0001, 'e']]); s.connect(f); f.connect(v); plug(bus, g, v, 0.25); }
  // 3. explosion qui s'étale dans la salle
  { const s = noiseSrc(bus, g, t, 2.2), f = filt(bus, 'lowpass', 5000, 0.6), v = gain(bus, 0); f.frequency.exponentialRampToValueAtTime(180, t + 2.0); adsr(v.gain, t, [[0, 0.0001], [0.01, 0.5 * L, 'l'], [2.0, 0.0001, 'e']]); s.connect(f); f.connect(v); plug(bus, g, v, 0.7); }
  // 4. zap d'énergie : une dent de scie qui tombe très vite
  { const o = osc(bus, 'sawtooth', 2600, t, 0.4), f = filt(bus, 'highpass', 400, 0.7), v = gain(bus, 0); o.frequency.exponentialRampToValueAtTime(70, t + 0.3); adsr(v.gain, t, [[0, 0.0001], [0.003, 0.2 * L, 'l'], [0.32, 0.0001, 'e']]); o.connect(f); f.connect(v); plug(bus, g, v, 0.4); }
  // 5. tintement métallique (partiels non harmoniques)
  [1, 2.76, 5.4].forEach((m, i) => { const o = osc(bus, 'sine', 330 * m, t, 2), v = gain(bus, 0); adsr(v.gain, t, [[0, 0.0001], [0.003, 0.09 / (i + 1) * L, 'l'], [1.8 / (i + 1), 0.0001, 'e']]); o.connect(v); plug(bus, g, v, 0.6); });
  // 6. la foule : grondement + applaudissements
  { const s = noiseSrc(bus, g, t, 3), f = filt(bus, 'bandpass', 850, 0.55), v = gain(bus, 0); adsr(v.gain, t, [[0, 0.0001], [0.4, (0.1 + 0.05 * inten) * 1, 'l'], [1.4, (0.08 + 0.04 * inten), 'l'], [2.9, 0.0001, 'e']]); s.connect(f); f.connect(v); plug(bus, g, v, 0.5); }
  { const n = 35 + inten * 18; for (let i = 0; i < n; i++) { const tt = t + rnd(0.25, 2.4), s = noiseSrc(bus, g, tt, 0.05), f = filt(bus, 'bandpass', rnd(1400, 3200), 1.2), v = gain(bus, 0); adsr(v.gain, tt, [[0, 0.0001], [0.002, rnd(0.04, 0.11), 'l'], [rnd(0.015, 0.035), 0.0001, 'e']]); s.connect(f); f.connect(v); plug(bus, g, v, 0.3); } }
}

// ---------- la carte se retourne : souffle, tic-tac du compteur, puis carillon de la rareté ----------
export function reveal(bus, g, t, inten = 1, count = 1.3) {
  // souffle de la carte
  { const s = noiseSrc(bus, g, t, 0.7), f = filt(bus, 'bandpass', 500, 1.0), v = gain(bus, 0); f.frequency.exponentialRampToValueAtTime(3500, t + 0.35); f.frequency.exponentialRampToValueAtTime(900, t + 0.7); adsr(v.gain, t, [[0, 0.0001], [0.3, 0.2, 'l'], [0.7, 0.0001, 'e']]); s.connect(f); f.connect(v); plug(bus, g, v, 0.3); }
  // le compteur : des petits tics qui montent en hauteur et s'accélèrent
  const n = 16; for (let k = 0; k < n; k++) { const tt = t + 0.12 + Math.pow(k / n, 0.85) * count, o = osc(bus, 'triangle', 700 + k * 55, tt, 0.05), v = gain(bus, 0); adsr(v.gain, tt, [[0, 0.0001], [0.003, 0.07, 'l'], [0.045, 0.0001, 'e']]); o.connect(v); plug(bus, g, v, 0.15); }
  const T = t + 0.12 + count;                       // le chiffre est arrivé
  const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, E6 = 1318.5, G6 = 1568;
  const arp = [[392, 587.3], [C5, E5, G5], [C5, E5, G5, C6], [C5, E5, G5, C6, E6, G6]][Math.min(3, inten - 1)];
  arp.forEach((f, i) => bell(bus, g, T + i * (0.11 - 0.012 * inten), f, 0.12 + 0.02 * inten, 1.6 + 0.4 * inten));
  if (inten >= 3) {                                 // accord large (épique, légendaire)
    const notes = inten >= 4 ? [65.4, 98, 130.8, 164.8, 196] : [130.8, 196, 261.6];
    notes.forEach((f) => { for (const det of [-8, 8]) { const o = osc(bus, 'sawtooth', f, T, 3), fl = filt(bus, 'lowpass', 900 + 200 * inten, 0.8), v = gain(bus, 0); o.detune.value = det; adsr(v.gain, T, [[0, 0.0001], [0.15, 0.028, 'l'], [2.2, 0.018, 'l'], [3.0, 0.0001, 'e']]); o.connect(fl); fl.connect(v); plug(bus, g, v, 0.5); } });
    kick(bus, g, T, 0.35, 90, 38, 0.5);
  }
  if (inten >= 4) for (let i = 0; i < 26; i++) { const tt = T + 0.1 + rnd(0, 1.6), o = osc(bus, 'sine', rnd(2800, 6500), tt, 0.5), v = gain(bus, 0); adsr(v.gain, tt, [[0, 0.0001], [0.003, rnd(0.015, 0.05), 'l'], [rnd(0.15, 0.5), 0.0001, 'e']]); o.connect(v); plug(bus, g, v, 0.6); }   // étincelles
}

// tout le spectacle d'un coup (pour le rendu hors-ligne de contrôle) ; sur le téléphone, charge / impact / reveal sont appelés séparément
export function scheduleShow(bus, t0, inten = 1, { D = 7.1, hit = 0.35, flip = 1.25, count = 1.3 } = {}) {
  const g = makeGroup(bus, 0.55);
  charge(bus, g, t0, inten, D); fire(bus, g, t0 + D, inten); impact(bus, g, t0 + D + hit, inten); reveal(bus, g, t0 + D + flip, inten, count);
  return g;
}
