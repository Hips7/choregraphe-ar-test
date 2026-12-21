// Réglage d'une carte après la capture du geste : attaque ou défense, répartition par zone (tranches de 10 %), style, nom. Puis la carte est figée.
import { loadFrozen, loadClip, clearFrozen } from './store.js';
import { makePower } from './pouvoir.js';
import { makeJeu } from './jeu.js';
import { ZONES, PAS, REPARTITION_DEFAUT, repartitionValide, pointsParZone } from './regles.js';
import { analyser, FAMILLE_NOM } from './mots.js';
import { lierPages, aller, $, el, carteElement, confirmer, toast, virgule } from './ui.js';

lierPages();
const index = await (await fetch(new URL('../icones/index.json', import.meta.url))).json();   // emblèmes et mots-clés
const frozen = loadFrozen(), clip = loadClip();
if (!frozen || !clip) { $('vide').hidden = false; }
else {
  const jeu = makeJeu();
  const power = makePower(frozen, frozen.seed);
  const E = { genre: 'attaque', defense: 'parade', repartition: { ...REPARTITION_DEFAUT }, nom: '' };
  const mot = () => E.nom.trim() || power.name, motInfo = () => analyser(mot(), index);
  const carte = () => { const m = motInfo(); return ({ id: 'apercu', nom: mot(), mot: mot(), icone: m.icone, famille: m.famille, sous: m.sous, ...(m.elem ? { elem: m.elem } : {}), couleurs: m.couleurs, genre: E.genre, ...(E.genre === 'defense' ? { defense: E.defense } : {}), points: power.power, repartition: E.repartition, style: m.style, moves: frozen.moves }); };
  const total = () => ZONES.reduce((s, z) => s + E.repartition[z.id], 0);

  $('page').hidden = false;
  $('geste').append(...[[Math.round(power.power), 'points de force'], [Math.round(frozen.percent) + ' %', 'de ressemblance'], [virgule(Math.round(frozen.moves * 10) / 10), 'mouvements comptés']]
    .map(([v, l]) => el('div', { class: 'grow' }, el('div', { style: 'font:900 1.6rem var(--sans)' }, v), el('div', { class: 'mut small' }, l))));

  function dessine() {
    $('apercu').replaceChildren(carteElement(carte(), { zones: true }));
    document.querySelectorAll('#genre button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.genre === E.genre)));
    $('defense').hidden = E.genre !== 'defense';
    document.querySelectorAll('#defense button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.defense === E.defense)));
    $('genreAide').textContent = E.genre === 'attaque' ? 'Une attaque blesse l\'adversaire : sa force par zone, moins la défense qu\'il y oppose.'
      : E.defense === 'parade' ? 'Parade : retire sa force, zone par zone, aux attaques. Si elle est plus forte, la moitié du surplus revient à l\'attaquant, et une partie de l\'énergie bloquée renforce ta prochaine attaque.'
        : 'Esquive : tout ou rien. Si ta force dépasse celle de l\'attaque, tu évites tout ; sinon tu prends tout.';
    const pz = pointsParZone({ points: power.power, repartition: E.repartition });
    $('zones').replaceChildren(...ZONES.map((z) => {
      const v = E.repartition[z.id], reste = 100 - total(), val = Math.round(pz[z.id]);
      return el('div', { class: 'zone' },
        el('div', { class: 'nom' }, z.nom, el('small', {}, '× ' + virgule(z.mult))),
        el('div', { class: 'bar' }, el('i', { style: `width:${v}%` })),
        el('div', { class: 'step' },
          el('button', { class: 'btn', 'aria-label': 'Moins de ' + z.nom, disabled: v <= 0, onclick: () => { E.repartition[z.id] -= PAS; dessine(); } }, '−'),
          el('output', {}, v + ' %'),
          el('button', { class: 'btn', 'aria-label': 'Plus de ' + z.nom, disabled: reste <= 0, onclick: () => { E.repartition[z.id] += PAS; dessine(); } }, '+')),
        el('div', { class: 'dg' }, E.genre === 'attaque' ? `${val} points, soit jusqu'à ${Math.round(val * z.mult)} de dégâts` : E.defense === 'esquive' ? `${val} points comptés dans l'esquive` : `${val} points : retire jusqu'à ${val} à une attaque`));
    }));
    const r = 100 - total();
    $('reste').className = 'reste ' + (r === 0 ? 'ok' : 'ko'); $('reste').textContent = r === 0 ? 'Répartition complète : 100 %' : r > 0 ? `Il reste ${r} % à répartir` : `${-r} % de trop`;
    $('figer').disabled = !repartitionValide(E.repartition);
  }
  document.querySelectorAll('#genre button').forEach((b) => b.addEventListener('click', () => { E.genre = b.dataset.genre; dessine(); }));
  document.querySelectorAll('#defense button').forEach((b) => b.addEventListener('click', () => { E.defense = b.dataset.defense; dessine(); }));
  const infoMot = () => { const m = motInfo(), e = index.icones.find((x) => x.id === m.icone); $('motInfo').textContent = (m.trouve ? '' : 'Mot inconnu : une image est tirée au hasard à partir de lui. ') + `Famille : ${FAMILLE_NOM[m.famille]}${m.elem ? ' · élément ' + m.elem : ''}.`; };
  $('nom').addEventListener('input', (e) => { E.nom = e.target.value; $('apercu').replaceChildren(carteElement(carte(), { zones: true })); infoMot(); });
  $('figer').addEventListener('click', async () => {
    if (!repartitionValide(E.repartition)) return;
    const ok = await confirmer({ titre: 'Figer cette carte ?', texte: `${carte().nom} · ${E.genre === 'attaque' ? 'attaque' : E.defense} · ${Math.round(power.power)} points. Elle ne pourra plus être modifiée.`, oui: 'Figer', non: 'Revenir' });
    if (!ok || $('figer').disabled) return;
    $('figer').disabled = true;                                                       // un seul appui : jamais deux cartes
    const c = jeu.creerCarte({ ...carte(), clip, moves: frozen.moves, pourcent: frozen.percent });
    if (!c) { $('figer').disabled = false; toast('La mémoire du téléphone est pleine : libère de la place (ou supprime une carte) puis recommence.', 5000); return; }
    clearFrozen();
    aller('pouvoir.html?carte=' + encodeURIComponent(c.id));
  });
  dessine(); infoMot();
}
