# Numérote les fichiers pour que le téléphone prenne toujours la dernière version (GitHub Pages garde les fichiers 10 minutes).
# Usage : python -I tools/versionner.py [numéro]   (à lancer avant chaque mise en ligne ; sans argument, le numéro est la date et l'heure)
# Dans chaque page html qui charge un module de départ (<script type="module" src="js/...">) : (1) « import map » qui ajoute ?v=NUMÉRO à chaque module
# js/*.js importé par un autre module ; (2) ?v=NUMÉRO sur le script de départ et sur les feuilles de style css/*.css. Les pages 3D (THREE_PAGES) reçoivent
# aussi les bibliothèques three.js et three-vrm.
import re, sys, glob, os, time
ver = sys.argv[1] if len(sys.argv) > 1 else time.strftime('%Y%m%d-%H%M')
mods = sorted(os.path.basename(f) for f in glob.glob('js/*.js'))
CDN = {'three': 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js', 'three/addons/': 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/',
       '@pixiv/three-vrm': 'https://cdn.jsdelivr.net/npm/@pixiv/three-vrm@3.6.1/lib/three-vrm.module.min.js'}
THREE_PAGES = {'index.html', 'avatar.html', 'captation-crop.html', 'captation-test.html', 'naturel-compare.html', 'mocap-test.html', 'pouvoir.html', 'echecs.html', 'gestes-finaux.html', 'gestes-finaux-apercu.html', 'jambes-test.html'}
n = 0
for page in sorted(glob.glob('*.html')):
    s = open(page, encoding='utf-8').read()
    if not re.search(r'<script type="module" src="js/', s): continue
    entries = [f'  "./js/{m}": "./js/{m}?v={ver}"' for m in mods]
    if page in THREE_PAGES: entries = [f'  "{k}": "{v}"' for k, v in CDN.items()] + entries
    block = '<script type="importmap">\n{ "imports": {\n' + ',\n'.join(entries) + '\n} }\n</script>'
    if '<script type="importmap">' in s: s = re.sub(r'<script type="importmap">.*?</script>', lambda m: block, s, flags=re.S)
    else: s = re.sub(r'(<script type="module")', lambda m: block + '\n' + m.group(1), s, count=1)
    s = re.sub(r'(<script type="module" src="js/[a-z0-9-]+\.js)(\?v=[^"]*)?"', lambda m: f'{m.group(1)}?v={ver}"', s)
    s = re.sub(r'(<link rel="stylesheet" href="css/[a-z0-9-]+\.css)(\?v=[^"]*)?"', lambda m: f'{m.group(1)}?v={ver}"', s)
    open(page, 'w', encoding='utf-8').write(s); n += 1
print('version', ver, len(mods), 'modules,', n, 'pages')
