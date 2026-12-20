// Réglage d'une carte après la capture du geste : attaque ou défense, répartition par zone (tranches de 10 %), style, nom. Puis la carte est figée.
import { loadFrozen, loadClip, clearFrozen } from './store.js';
import { makePower } from './pouvoir.js';
import { makeJeu, STYLES_IDS } from './jeu.js';
import { ZONES, PAS, REPARTITION_DEFAUT, repartitionValide, pointsParZone } from './regles.js';
import { STYLES } from './styles.js';
import { lierPages, aller, $, el, carteElement, confirmer, toast, virgule } from './ui.js';

lierPages();
const frozen = loadFrozen(), clip = loadClip();
if (!frozen || !clip) { $('vide').hidden = false; }
else {
  const jeu = makeJeu();
  const power = makePower(frozen, frozen.seed);
  const E = { genre: 'attaque', repartition: { ...REPARTITION_DEFAUT }, style: STYLES_IDS[(frozen.seed >>> 0) % STYLES_IDS.length], nom: '', nomPerso: false };
  const nomDuStyle = () => STYLES[E.style].nom || power.name;
  E.nom = nomDuStyle();
  const carte = () => ({ id: 'apercu', nom: E.nom.trim() || nomDuStyle(), genre: E.genre, points: power.power, repartition: E.repartition, style: E.style, moves: frozen.moves });
  const total = () => ZONES.reduce((s, z) => s + E.repartition[z.id], 0);

  $('page').hidden = false;
  $('geste').append(...[[Math.round(power.power), 'points de force'], [Math.round(frozen.percent) + ' %', 'de ressemblance'], [virgule(Math.round(frozen.moves * 10) / 10), 'mouvements comptés']]
    .map(([v, l]) => el('div', { class: 'grow' }, el('div', { style: 'font:900 1.6rem var(--sans)' }, v), el('div', { class: 'mut small' }, l))));

  function dessine() {
    $('apercu').replaceChildren(carteElement(carte(), { zones: true }));
    document.querySelectorAll('#genre button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.genre === E.genre)));
    $('genreAide').textContent = E.genre === 'attaque' ? 'Une attaque blesse l\'adversaire : sa force par zone, moins la défense qu\'il y oppose.' : 'Une défense bloque : elle retire sa force, zone par zone, aux attaques qui la frappent.';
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
        el('div', { class: 'dg' }, E.genre === 'attaque' ? `${val} points, soit jusqu'à ${Math.round(val * z.mult)} de dégâts` : `${val} points : retire jusqu'à ${val} à une attaque`));
    }));
    const r = 100 - total();
    $('reste').className = 'reste ' + (r === 0 ? 'ok' : 'ko'); $('reste').textContent = r === 0 ? 'Répartition complète : 100 %' : r > 0 ? `Il reste ${r} % à répartir` : `${-r} % de trop`;
    $('figer').disabled = !repartitionValide(E.repartition);
    document.querySelectorAll('#styles button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.style === E.style)));
  }
  document.querySelectorAll('#genre button').forEach((b) => b.addEventListener('click', () => { E.genre = b.dataset.genre; dessine(); }));
  $('styles').append(...STYLES_IDS.map((id) => el('button', { class: 'btn', 'data-style': id, 'aria-pressed': 'false', 'aria-label': 'Style ' + STYLES[id].label, style: `background-image:url(fx/${STYLES[id].image})`, onclick: () => { E.style = id; if (!E.nomPerso) { E.nom = nomDuStyle(); $('nom').value = E.nom; } dessine(); } }, el('span', {}, STYLES[id].label))));
  $('nom').value = E.nom;
  $('nom').addEventListener('input', (e) => { E.nom = e.target.value; E.nomPerso = true; $('apercu').replaceChildren(carteElement(carte(), { zones: true })); });
  $('figer').addEventListener('click', async () => {
    if (!repartitionValide(E.repartition)) return;
    const ok = await confirmer({ titre: 'Figer cette carte ?', texte: `${carte().nom} · ${E.genre === 'attaque' ? 'attaque' : 'défense'} · ${Math.round(power.power)} points. Elle ne pourra plus être modifiée.`, oui: 'Figer', non: 'Revenir' });
    if (!ok) return;
    const c = jeu.creerCarte({ ...carte(), clip, moves: frozen.moves, pourcent: frozen.percent });
    if (!c) { toast('La mémoire du téléphone est pleine : libère de la place (ou supprime une carte) puis recommence.', 5000); return; }
    clearFrozen();
    aller('pouvoir.html?carte=' + encodeURIComponent(c.id));
  });
  dessine();
}
