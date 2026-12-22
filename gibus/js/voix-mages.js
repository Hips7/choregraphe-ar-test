// Les petites voix des mages : formules inventées, aiguës et rigolotes, fabriquées à l'avance (dossier voix/). Chaque mage garde sa hauteur de voix, on le reconnaît à l'oreille.
let liste = null; const lue = fetch(new URL('../voix/voix.json', import.meta.url)).then((r) => r.json()).then((j) => { liste = j; }).catch(() => { liste = {}; });
export function makeVoixMages() {
  const sons = new Map(), dernier = new Map(); let ctx = null, sortie = null, dernierCri = 0;
  const lire = (f) => { if (!sons.has(f)) sons.set(f, fetch(new URL('../voix/' + f, import.meta.url)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => null)); return sons.get(f); };
  const tire = (genre) => { const l = liste && liste[genre]; if (!l || !l.length) return null; let k = Math.floor(Math.random() * l.length); if (l.length > 1 && k === dernier.get(genre)) k = (k + 1) % l.length; dernier.set(genre, k); return l[k]; };
  return {
    // branche les voix sur le son du jeu ; genres : prêts d'avance (pas de retard au premier cri)
    async commencer(ac, vers, genres = []) { ctx = ac; sortie = ac.createGain(); sortie.gain.value = 1.15; sortie.connect(vers || ac.destination); await lue; for (const g of genres) for (const x of liste[g] || []) lire(x.f); },
    texte: (genre) => { const x = tire(genre); return x && x.t; },
    // dit une réplique au hasard ; renvoie son texte (ou null). i : numéro du mage, pour sa hauteur de voix
    dit(genre, { i = 0, camp = 0, gain = 1 } = {}) {
      const x = tire(genre); if (!x) return null; if (!ctx || !sortie) return x.t; const t = ctx.currentTime; if ((genre === 'aie' || genre === 'choisi') && t - dernierCri < 0.18) return x.t; dernierCri = t;
      lire(x.f).then((b) => { if (!b || ctx.currentTime - t > 0.5) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = (camp ? 0.88 : 1) * [1, 1.12, 0.93, 1.06][i % 4] * (0.98 + Math.random() * 0.04); g.gain.value = gain; s.connect(g).connect(sortie); s.start(); }); return x.t;
    },
  };
}
