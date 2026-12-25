// Énergie : effets « spectaculaires » du plateau (esprit animal, éclairs, planches ParticleFX, griffures dans la pierre). Complète echecs-fx.js.
import * as THREE from 'three';
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x) => Math.max(0, Math.min(1, x)), ss = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const V = 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', FIN = '\n#include <colorspace_fragment>\n}';
const BRUIT = `float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); } float fb(vec2 p) { return 0.55 * n2(p) + 0.3 * n2(p * 2.1) + 0.15 * n2(p * 4.3); }\n`;
const PLANCHES = { explosion: [8, 5, 40, 0.97], choc: [5, 5, 21, 1.27], foudre: [6, 4, 22, 1.13], chakra: [7, 7, 48, 0.92, 'aura-bleue'], saut: [6, 5, 28, 0.74], elan: [5, 5, 21, 2.08] };

export function makeEnergie(scene, cam) {
  const carre = new THREE.PlaneGeometry(1, 1), lect = new THREE.TextureLoader(), tx = new Map(), vifs = [];
  const tex = (f) => { if (!tx.has(f)) tx.set(f, lect.load(new URL('../fx/' + f + '.webp', import.meta.url).href)); return tx.get(f); };
  Object.entries(PLANCHES).forEach(([k, p]) => tex(p[4] || k)); tex('esprit-tigre');
  const mat = (frag, uniforms, add = true) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 u;\n' + frag + FIN, uniforms, transparent: true, depthWrite: false, depthTest: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });
  function ajoute(m, dur, delai, suit) { m.visible = false; m.frustumCulled = false; scene.add(m); const p = { m, dur, age: -delai, suit }; vifs.push(p); return p; }
  // planche animée, teintée : couleur dans les tons moyens, blanc au cœur
  function planche(nom, x, y, z, t, { col = 0xffffff, dur = 0.7, delai = 0, ordre = 46, rot = 0, force = 1.3, boucle = 0, suit = null, sol = false, fond = false } = {}) {
    const [c, r, n, a, f] = PLANCHES[nom], U = { m: { value: tex(f || nom) }, c: { value: new THREE.Color(col) }, o: { value: new THREE.Vector4() }, k: { value: force } };
    const m = new THREE.Mesh(carre, mat('uniform sampler2D m; uniform vec3 c; uniform vec4 o; uniform float k; void main() { vec4 t = texture2D(m, o.xy + u * o.zw); vec2 b = smoothstep(0.5, 0.36, abs(u - 0.5)); t.rgb = max(vec3(0.0), t.rgb - 0.05) * b.x * b.y; float l = max(t.r, max(t.g, t.b)); gl_FragColor = vec4(mix(c * l, vec3(1.0), smoothstep(0.75, 1.0, min(t.r, min(t.g, t.b)))) * k * t.a, 1.0);', U)); m.renderOrder = ordre; m.material.depthTest = fond;
    ajoute(m, dur, delai, (p, u) => { const i = Math.min(n - 1, Math.floor((boucle ? (p.age * boucle) % 1 : u) * n)); U.o.value.set((i % c) / c, 1 - (Math.floor(i / c) + 1) / r, 1 / c, 1 / r); if (boucle) U.k.value = force * Math.min(1, p.age * 6, (dur - p.age) * 4); m.position.set(x, y, z); m.scale.set(t * a, t, 1); if (sol) m.rotation.set(-Math.PI / 2, 0, rot); else { m.quaternion.copy(cam().quaternion); m.rotateZ(rot); } if (suit) suit(m, u, p); });
  }
  const halo = (x, y, z, t, col, dur = 0.4, delai = 0, force = 1, sol = false) => { const U = { c: { value: new THREE.Color(col) }, k: { value: 0 } }, m = new THREE.Mesh(carre, mat('uniform vec3 c; uniform float k; void main() { float d = length(u - 0.5) * 2.0, g = pow(max(0.0, 1.0 - d), 2.2); gl_FragColor = vec4((c * g + vec3(pow(g, 4.0))) * k, 1.0);', U)); m.renderOrder = 24; ajoute(m, dur, delai, (p, u) => { U.k.value = force * Math.min(1, p.age * 20) * (1 - u) ** 1.5; m.position.set(x, y, z); m.scale.setScalar(t * (0.8 + 0.3 * u)); if (sol) m.rotation.x = -Math.PI / 2; else m.quaternion.copy(cam().quaternion); }); };

  // éclair : ligne brisée par milieux déplacés, retracée 22 fois par seconde ; cœur blanc, halo coloré, branches
  const N = 33, d1 = new THREE.Vector3(), d2 = new THREE.Vector3(), nn = new THREE.Vector3(), dc = new THREE.Vector3();
  function brise(A, B, amp) { const q = Array(N); q[0] = A.clone(); q[N - 1] = B.clone(); const L = A.distanceTo(B); for (let pas = N - 1, a = amp * L; pas > 1; pas /= 2, a *= 0.55) for (let i = pas / 2; i < N; i += pas) q[i] = q[i - pas / 2].clone().add(q[i + pas / 2]).multiplyScalar(0.5).add(new THREE.Vector3(rnd(-a, a), rnd(-a, a), rnd(-a, a) * 0.8)); return q; }
  function eclair(a, b, { larg = 0.5, col = 0x8a5cff, dur = 0.5, delai = 0, amp = 0.13, branches = 3, ordre = 47, sol = false, rythme = 22 } = {}) {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), uv = new Float32Array(N * 4), ix = []; for (let i = 0; i < N; i++) { uv.set([i / (N - 1), 0, i / (N - 1), 1], i * 4); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } } g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
    const U = { c: { value: new THREE.Color(col) }, k: { value: 1 } }, m = new THREE.Mesh(g, mat('uniform vec3 c; uniform float k; void main() { float d = abs(u.y - 0.5) * 2.0, h = pow(max(0.0, 1.0 - d), 2.6), w = smoothstep(0.2, 0.09, d); gl_FragColor = vec4((c * h * 1.5 + vec3(1.0, 0.97, 1.0) * w) * k, 1.0);', U)); m.renderOrder = ordre;
    const A = new THREE.Vector3(a.x, a.y, a.z), B = new THREE.Vector3(b.x, b.y, b.z); let pro = 0, q = null;
    ajoute(m, dur, delai, (p, u) => {
      if (p.age >= pro) { pro = p.age + 1 / rythme; q = brise(A, B, amp); if (sol) q.forEach((v) => { v.y = Math.max(0.12, v.y); }); if (branches && p.age < dur - 0.08) for (let i = 0; i < branches; i++) { const s = q[Math.floor(rnd(4, N - 5))], t = s.clone().add(new THREE.Vector3(rnd(-1, 1), sol ? rnd(-0.1, 0.5) : rnd(-1, 0.1), rnd(-0.9, 0.9)).multiplyScalar(larg * 2.4)); eclair(s, t, { larg: larg * 0.42, col, dur: 1 / rythme + 0.03, amp: 0.2, branches: 0, ordre: ordre - 1, rythme: 1 }); } }
      cam().getWorldDirection(dc); for (let i = 0; i < N; i++) { d1.copy(q[Math.min(N - 1, i + 1)]).sub(q[Math.max(0, i - 1)]); nn.crossVectors(d1, dc).normalize(); const l = (larg / 2) * (branches ? 1 : 1 - 0.8 * (i / N)); d2.copy(q[i]); pos.set([d2.x - nn.x * l, d2.y - nn.y * l, d2.z - nn.z * l, d2.x + nn.x * l, d2.y + nn.y * l, d2.z + nn.z * l], i * 6); } g.attributes.position.needsUpdate = true;
      U.k.value = (u > 0.75 ? (1 - u) * 4 : 1) * rnd(0.75, 1.1);
    });
  }

  // esprit animal : l'illustration surgit du sol dans des flammes, puis se consume
  function esprit(nom, dur, suit, { col = 0x37b8ff, delai = 0, ordre = 30 } = {}) {
    const U = { m: { value: tex(nom) }, c: { value: new THREE.Color(col) }, t: { value: 0 }, a: { value: 0 }, f: { value: 0 }, e: { value: 0 } };
    const m = new THREE.Mesh(carre, mat(BRUIT + `uniform sampler2D m; uniform vec3 c; uniform float t, a, f, e; void main() { vec2 q = u; float n = fb(vec2(u.x * 5.0, u.y * 4.0 - t * 2.4)); q.x += (n - 0.5) * 0.05 * (1.0 - smoothstep(0.0, 0.5, u.y)) ; vec4 s = texture2D(m, q);
      float bas = smoothstep(0.14, 0.5, u.y + (n - 0.5) * 0.35), sort = smoothstep(0.0, 0.12, a * 1.3 - (u.y * 0.55 + n * 0.55)), brule = smoothstep(f - 0.02, f + 0.1, n + 0.08); float al = s.a * bas * sort * (f > 0.0 ? brule : 1.0);
      float bord = clamp((1.0 - abs(al * 2.0 - 1.0)) * s.a, 0.0, 1.0); vec3 k = s.rgb * 1.15 + c * bord * 1.6 + c * 0.35 * (1.0 - smoothstep(0.0, 0.45, u.y)); k = mix(k, vec3(0.85, 0.97, 1.0), e); if (al < 0.01) discard; gl_FragColor = vec4(pow(k, vec3(2.2)), al);`, U, false)); m.renderOrder = ordre; m.material.depthTest = true;
    ajoute(m, dur, delai, (p, u) => { U.t.value = p.age; m.quaternion.copy(cam().quaternion); suit(m, p.age, U, u); });
  }
  // trois griffures qui ouvrent la pierre : lave au fond, bord sombre ; e = éclat (1 au coup, puis braises)
  function griffures(x, z, t, { rot = 0, dur = 1.4, delai = 0, col = 0xff7a1a, sol = true, y = 0.05 } = {}) {
    const U = { c: { value: new THREE.Color(col) }, p: { value: 0 }, e: { value: 1 }, o: { value: 1 }, s: { value: rnd(0, 9) } }, m = new THREE.Mesh(carre, mat(BRUIT + `uniform vec3 c; uniform float p, e, o, s; void main() { vec2 q = u - 0.5; float d = 9.0, larg = 0.0; for (int i = 0; i < 4; i++) { float k = float(i) - 1.5, L = 0.47 - abs(k) * 0.05, y = q.y + k * 0.035; float cx = k * 0.2 + 0.16 * (y + 0.1) * (y + 0.1) * 4.0 + (n2(vec2(q.y * 16.0, k * 7.0 + s)) - 0.5) * 0.035; float w = 0.052 * pow(max(0.0, 1.0 - pow(abs(y) / L, 2.0)), 0.8) * step(0.5 - p, q.y + 0.02); float v = abs(q.x - cx) / max(w, 0.0001); if (w > 0.002 && v < d) d = v; }
      ${sol ? 'float a = 1.0 - smoothstep(0.85, 1.05, d); if (a < 0.02) discard; vec3 k = mix(vec3(1.0, 0.95, 0.75), c, smoothstep(0.0, 0.45, d)); k = mix(k, c * 0.35, smoothstep(0.3, 0.6, d)); k = mix(vec3(0.05, 0.02, 0.06), k, clamp(e * 1.5 - smoothstep(0.35, 0.8, d), 0.0, 1.0)); gl_FragColor = vec4(k, a * o);' : 'float g = exp(-d * d * 0.8) + 0.25 * exp(-d * 0.5); gl_FragColor = vec4((c * g * 1.6 + vec3(1.0) * smoothstep(0.7, 0.3, d)) * e * step(d, 8.0) * smoothstep(0.5, 0.38, abs(q.x)) * smoothstep(0.5, 0.42, abs(q.y)) * smoothstep(0.0, 0.16, q.y + 0.02 - (0.5 - p)), 1.0);'}`, U, !sol));
    if (sol) { m.material.depthTest = true; m.material.polygonOffset = true; m.material.polygonOffsetFactor = -4; } m.renderOrder = sol ? 5 : 48;
    ajoute(m, dur, delai, (p, u) => { U.p.value = ss(p.age / 0.09) * 1.05; U.e.value = sol ? Math.max(0.0, 1 - u * 0.9) : (1 - u) ** 1.4; U.o.value = 1 - ss((u - 0.75) * 4); m.position.set(x, y, z); m.scale.set(t, t * (sol ? 1.15 : 1), 1); if (sol) m.rotation.set(-Math.PI / 2, 0, rot); else { m.quaternion.copy(cam().quaternion); m.rotateZ(rot); } });
  }
  // braises : points lumineux qui montent en tournoyant
  function braises(x, y, z, n, vit, col, { dur = 0.9, delai = 0, t = 0.16, g = 3, haut = 1 } = {}) {
    const p0 = new Float32Array(n * 3), v = [], geo = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = vit * rnd(0.2, 1); v.push([Math.cos(a) * s, rnd(0.3, 1.5) * vit * haut, Math.sin(a) * s, rnd(0.5, 1)]); } geo.setAttribute('position', new THREE.BufferAttribute(p0, 3)); geo.setAttribute('w', new THREE.BufferAttribute(new Float32Array(v.map((q) => q[3])), 1));
    const U = { c: { value: new THREE.Color(col) }, k: { value: 1 }, t: { value: t * 1100 } }, m = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float w; uniform float t, k; varying float f; void main() { vec4 q = modelViewMatrix * vec4(position, 1.0); f = w; gl_Position = projectionMatrix * q; gl_PointSize = t * w * (0.4 + 0.6 * k) / -q.z; }', fragmentShader: 'uniform vec3 c; uniform float k; void main() { float d = length(gl_PointCoord - 0.5) * 2.0, g = pow(max(0.0, 1.0 - d), 2.0); gl_FragColor = vec4((c * g * 1.6 + vec3(smoothstep(0.45, 0.1, d))) * k, 1.0);' + FIN })); m.renderOrder = 45;
    ajoute(m, dur, delai, (p, u) => { const a = p.age; for (let i = 0; i < n; i++) p0.set([x + v[i][0] * a * (1 - 0.35 * u), Math.max(0.05, y + v[i][1] * a - g * a * a / 2), z + v[i][2] * a * (1 - 0.35 * u)], i * 3); geo.attributes.position.needsUpdate = true; U.k.value = 1 - u * u; });
  }
  function maj(dt) { for (let i = 0; i < vifs.length; i++) { const p = vifs[i]; p.age += dt; if (p.age < 0) continue; const u = p.age / p.dur; if (u >= 1) { p.fini = true; continue; } p.m.visible = true; p.suit(p, u); } for (let i = vifs.length - 1; i >= 0; i--) if (vifs[i].fini) { const [p] = vifs.splice(i, 1); scene.remove(p.m); if (p.garde) continue; p.m.material.dispose(); if (p.m.geometry !== carre) p.m.geometry.dispose(); } }
  // prépare tous les effets sous le plateau pendant l'écran d'attente : le premier pouvoir part sans à-coup. Ces matières restent en mémoire, sinon elles seraient recompilées à chaque fois
  function prechauffe() {
    const n = vifs.length, B = { x: 0, y: -60, z: 0 }, H = { x: 1, y: -58, z: 0 };
    for (const k of Object.keys(PLANCHES)) planche(k, 0, -60, 0, 1, { dur: 0.3 }); halo(0, -60, 0, 1, 0xffffff, 0.3); eclair(B, H, { dur: 0.3, branches: 0 }); griffures(0, 0, 1, { y: -60, dur: 0.3 }); griffures(0, 0, 1, { y: -60, dur: 0.3, sol: false }); braises(0, -60, 0, 2, 0.1, 0xffffff, { dur: 0.3 }); esprit('esprit-tigre', 0.3, (m) => { m.position.set(0, -60, 0); });
    for (let i = n; i < vifs.length; i++) vifs[i].garde = true;
  }
  const pretes = () => Promise.all([...tx.values()].map((t) => (t.image && t.image.complete ? null : new Promise((r) => { const f = Date.now() + 8000, v = () => (t.image && t.image.complete) || Date.now() > f ? r() : setTimeout(v, 60); v(); }))));
  const vide = () => { vifs.forEach((p) => { p.age = p.dur; p.fini = true; }); maj(0); };
  return { maj, vide, prechauffe, pretes, planche, halo, eclair, esprit, griffures, braises, rnd };
}
