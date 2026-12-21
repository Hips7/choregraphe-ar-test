# Télécharge les emblèmes de game-icons.net (CC BY 3.0) listés dans tools/icones-table.py : fond noir retiré, un fichier par emblème dans icones/,
# puis écrit icones/index.json (famille, sous-type, mots-clés français, auteur). Usage : python tools/icones.py liste.txt   (liste.txt = chemins de l'archive GitHub game-icons/icons)
import sys, re, json, os, unicodedata, urllib.request
from concurrent.futures import ThreadPoolExecutor
exec(open(os.path.join(os.path.dirname(__file__), 'icones-table.py'), encoding='utf-8').read())
liste = open(sys.argv[1]).read().split('\n'); idx = {}
for p in liste: idx.setdefault(p.split('/')[-1][:-4], p)
sans = lambda m: ''.join(c for c in unicodedata.normalize('NFD', m.lower()) if unicodedata.category(c) != 'Mn')
dossier = os.path.join(os.path.dirname(__file__), '..', 'icones'); os.makedirs(dossier, exist_ok=True)
sortie, a_telecharger = [], {}
for f, s, mots, cands in T:
    nom = next((n for n in cands if n in idx), None)
    if not nom: continue
    a_telecharger[nom] = idx[nom]
    sortie.append({'id': nom, 'famille': f, 'sous': s, 'mots': sorted({sans(w) for w in mots.replace('-', ' ').split() if len(w) > 2 and w not in ('des','les','une','aux','sur','par')} | {sans(mots.split()[0])}), 'auteur': idx[nom].split('/')[0]})
def tel(nom):
    chemin = os.path.join(dossier, nom + '.svg')
    if os.path.exists(chemin): return
    svg = urllib.request.urlopen('https://raw.githubusercontent.com/game-icons/icons/master/' + a_telecharger[nom], timeout=30).read().decode('utf-8')
    svg = re.sub(r'<path d="M0 0h512v512H0z"[^>]*/>', '', svg)                  # fond noir
    open(chemin, 'w', encoding='utf-8').write(svg)
with ThreadPoolExecutor(8) as ex: list(ex.map(tel, a_telecharger))
auteurs = sorted({e['auteur'] for e in sortie})
json.dump({'icones': sortie, 'auteurs': auteurs, 'licence': 'CC BY 3.0 — https://game-icons.net'}, open(os.path.join(dossier, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print(len(a_telecharger), 'emblèmes,', len(sortie), 'entrées, auteurs :', ', '.join(auteurs))
