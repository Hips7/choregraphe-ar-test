# Allège un fichier VRM (GLB) : réduit les textures (taille max en pixels) et les réencode, sans toucher au reste.
# Usage : python -I tools/alleger-vrm.py entree.vrm sortie.vrm [taille_max=1024]
import io, json, struct, sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
MAX = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
b = open(src, 'rb').read()
jl = struct.unpack('<I', b[12:16])[0]
j = json.loads(b[20:20 + jl])
o = 20 + jl
bl = struct.unpack('<I', b[o:o + 4])[0]
binc = b[o + 8:o + 8 + bl]
assert len(j['buffers']) == 1

views = [binc[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in j['bufferViews']]
for img in j.get('images', []):
    if 'bufferView' not in img: continue
    k = img['bufferView']; im = Image.open(io.BytesIO(views[k])); im.load()
    if max(im.size) > MAX: im.thumbnail((MAX, MAX), Image.LANCZOS)
    out = io.BytesIO()
    if im.mode in ('RGBA', 'LA', 'P') and im.convert('RGBA').getextrema()[3][0] < 255:
        im.convert('RGBA').save(out, 'PNG', optimize=True); img['mimeType'] = 'image/png'
    else:
        im.convert('RGB').save(out, 'JPEG', quality=88); img['mimeType'] = 'image/jpeg'
    views[k] = out.getvalue()

# expressions du visage (« morph targets ») : inutiles ici et lourdes -> on les retire (option --sans-expressions)
if '--sans-expressions' in sys.argv:
    tacc = set()
    for m in j['meshes']:
        for pr in m['primitives']:
            for t in pr.pop('targets', []): tacc.update(t.values())
        m.pop('weights', None); (m.get('extras') or {}).pop('targetNames', None)
    used = set()
    for m in j['meshes']:
        for pr in m['primitives']:
            used.update(pr['attributes'].values());
            if 'indices' in pr: used.add(pr['indices'])
    for sk in j.get('skins', []):
        if 'inverseBindMatrices' in sk: used.add(sk['inverseBindMatrices'])
    keepv = {j['accessors'][a]['bufferView'] for a in used if 'bufferView' in j['accessors'][a]} | {i['bufferView'] for i in j.get('images', []) if 'bufferView' in i}
    for a in tacc - used:
        bv = j['accessors'][a].get('bufferView')
        if bv is not None and bv not in keepv: views[bv] = b''
    vrm = j.get('extensions', {}).get('VRM', {})
    for g in vrm.get('blendShapeMaster', {}).get('blendShapeGroups', []): g['binds'] = []
nb = bytearray()
for v, data in zip(j['bufferViews'], views):
    while len(nb) % 4: nb.append(0)
    v['byteOffset'] = len(nb); v['byteLength'] = len(data); nb += data
while len(nb) % 4: nb.append(0)
j['buffers'][0]['byteLength'] = len(nb)
js = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
while len(js) % 4: js += b' '
total = 12 + 8 + len(js) + 8 + len(nb)
with open(dst, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, total))
    f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack('<II', len(nb), 0x004E4942)); f.write(nb)
print(dst, round(len(b) / 1e6, 1), '->', round(total / 1e6, 1), 'Mo')
