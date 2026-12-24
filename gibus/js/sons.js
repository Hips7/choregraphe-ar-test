// Sons d'échantillons (Freesound, licence CC0 : aucun crédit à afficher), choisis selon la force de la carte.
// Rien ne quitte le téléphone : les fichiers sont servis avec la page (dossier sons/), décodés une fois, puis programmés sur l'horloge audio.

export const NIVEAUX = 10;
export const niveauDe = (points) => Math.max(1, Math.min(NIVEAUX, Math.ceil((Number.isFinite(points) ? points : 0) / 60)));   // 0-60 : 1 … 540-600 : 10

// couleurs de la force : bleu (faible) → rouge sang (maximum). Pas d'orange (réservé).
export const COULEURS_NIVEAU = ['#3a6bff', '#4aa0ff', '#3fd8ff', '#3fe08a', '#ffe14a', '#ffd24a', '#ff6a6a', '#ff2a2a', '#c4161c', '#8a0010'];

const pad = (n) => String(n).padStart(2, '0');

export function makeSons(ac, base = './sons/') {
  let cat = null;
  const pret = new Map();                       // fichier -> AudioBuffer
  const attente = new Map();                    // fichier -> promesse
  async function charge(f) {
    if (pret.has(f)) return pret.get(f);
    if (!attente.has(f)) attente.set(f, fetch(base + f).then((r) => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); }).then((b) => ac.decodeAudioData(b)).then((buf) => { pret.set(f, buf); return buf; }).catch(() => null));
    return attente.get(f);
  }
  const auHasard = (l) => l[Math.floor(Math.random() * l.length)];
  // musiques ('m') : longues et lourdes, une seule est jouée → une seule est chargée, tirée au sort à chaque partie
  let musique = null;
  const aCharger = (code) => { const l = banque(code); if (code !== 'm' || !l.length) return l; musique = musique || auHasard(l); return [musique]; };
  const banque = (code) => (cat && cat[code] ? cat[code] : []);
  // à appeler dès qu'on connaît le niveau : charge les sons dont ce pouvoir aura besoin (quelques centaines de Ko)
  async function prepare(niveau) {
    try { cat = cat || await (await fetch(base + 'catalogue.json')).json(); } catch (e) { cat = {}; return; }
    const lourd = 'n' + pad(niveau), leger = 'n' + pad(Math.max(1, niveau - 2)), moyen = 'n' + pad(Math.max(1, niveau - 1));
    const codes = new Set([lourd, leger, moyen, 'n' + pad(Math.max(1, niveau - 3)), 'p1', 'p4', 'm', 'cmg', 'cms', 'cfs', 'r']);
    await Promise.all([...codes].flatMap((c) => aCharger(c).map((x) => charge(x.f))));
  }
  // banques demandées par leur nom (échecs magiques : sorts, souffles, cris…)
  async function prepareCodes(codes) {
    try { cat = cat || await (await fetch(base + 'catalogue.json')).json(); } catch (e) { cat = {}; return; }
    await Promise.all(codes.flatMap((c) => aCharger(c).map((x) => charge(x.f))));
  }
  // un son au hasard dans la banque ; si elle est vide (ex. n04), on prend le niveau voisin le plus proche
  const tire = (code) => {
    const m = /^([np])(\d+)$/.exec(code), base = m ? +m[2] : 0;
    for (let d = 0; d < NIVEAUX; d++) for (const c of d ? [base - d, base + d] : [base]) {
      const k = m ? (m[1] === 'n' ? 'n' + pad(c) : 'p' + c) : code, l = banque(k).map((x) => pret.get(x.f)).filter(Boolean);
      if (l.length) return auHasard(l);
      if (!m) return null;
    }
    return null;
  };
  function joue(bus, g, t, buf, { gain = 1, rate = 1, coupe = 0 } = {}) {
    if (!buf) return null;
    const s = bus.ac.createBufferSource(), v = bus.ac.createGain();
    s.buffer = buf; s.playbackRate.value = rate; v.gain.value = gain;
    const t1 = Math.max(t, bus.ac.currentTime);
    if (coupe > 0 && buf.duration / rate > coupe) { v.gain.setValueAtTime(gain, t1 + coupe * 0.55); v.gain.linearRampToValueAtTime(0.0001, t1 + coupe); }   // coups de la rafale : on coupe la queue pour ne pas faire de bouillie
    s.connect(v); v.connect(g.dry); v.connect(g.send);
    s.start(Math.max(t, bus.ac.currentTime)); return s;
  }
  return { prepare, prepareCodes, tire, joue, get pret() { return !!cat; }, duree: (b) => (b ? b.duration : 0) };
}
