// Outil : FBX Mixamo (ex. pack Rokoko) → positions des 33 points du corps (mètres, repère du jeu : Y haut, X gauche du corps, Z devant, centré sur les hanches).
// Même format que les gestes filmés (clip.js) : le moteur n'a rien à changer. Usage : node tools/fbx-vers-points.mjs fichier.fbx sortie.json [images_par_seconde=30]
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import path from 'node:path';
const [, , src, out, fpsArg] = process.argv, fps = Number(fpsArg || 30);
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe' });
const page = await b.newPage();
await page.route('http://mocap.local/**', (r) => r.request().url().endsWith('.fbx') ? r.fulfill({ path: path.resolve(src), contentType: 'application/octet-stream' }) : r.fulfill({ contentType: 'text/html', body: `<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script><body>ok</body>` }));
await page.goto('http://mocap.local/index.html');
const res = await page.evaluate(async (fps) => {
  const THREE = await import('three'); const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
  const g = await new FBXLoader().loadAsync('http://mocap.local/x.fbx'); const clip = g.animations[0];
  const mixer = new THREE.AnimationMixer(g); mixer.clipAction(clip).play();
  const B = (n) => g.getObjectByName('mixamorig' + n), v = new THREE.Vector3();
  // point MediaPipe → os Mixamo (ou combinaison)
  const MAP = { 11: 'LeftArm', 12: 'RightArm', 13: 'LeftForeArm', 14: 'RightForeArm', 15: 'LeftHand', 16: 'RightHand', 17: 'LeftHandPinky1', 18: 'RightHandPinky1', 19: 'LeftHandIndex1', 20: 'RightHandIndex1', 21: 'LeftHandThumb1', 22: 'RightHandThumb1',
    23: 'LeftUpLeg', 24: 'RightUpLeg', 25: 'LeftLeg', 26: 'RightLeg', 27: 'LeftFoot', 28: 'RightFoot', 31: 'LeftToeBase', 32: 'RightToeBase' };
  const frames = [], n = Math.floor(clip.duration * fps);
  let scale = null, flipZ = false, flipX = false;
  for (let i = 0; i < n; i++) {
    mixer.setTime(i / fps); g.updateMatrixWorld(true);
    const P = []; for (let k = 0; k < 33; k++) P.push([0, 0, 0]);
    const pos = (name) => B(name).getWorldPosition(v).toArray();
    for (const [k, name] of Object.entries(MAP)) P[k] = pos(name);
    const head = pos('Head'), top = pos('HeadTop_End');
    if (scale === null) { scale = Math.abs(pos('Hips')[1]) > 10 ? 0.01 : 1; const lt = pos('LeftToeBase'), lf = pos('LeftFoot'); flipZ = lt[2] - lf[2] < 0; const ls = pos('LeftArm'), rs = pos('RightArm'); flipX = (flipZ ? -1 : 1) * (ls[0] - rs[0]) < 0; }
    P[0] = [head[0], head[1] + (top[1] - head[1]) * 0.35, head[2]]; P[0][2] += 0.09 / scale; P[7] = [head[0] + 0.075 / scale, head[1] + (top[1] - head[1]) * 0.3, head[2]]; P[8] = [head[0] - 0.075 / scale, P[7][1], head[2]];
    P[29] = P[27].slice(); P[30] = P[28].slice(); for (const k of [1, 2, 3, 4, 5, 6, 9, 10]) P[k] = P[0].slice();
    frames.push(P.map((p) => p.map((x) => x * scale)));
  }
  return { fps, n, flipZ, flipX, scale, frames };
}, fps);
// repère du jeu : on tourne d'un demi-tour si le personnage regarde vers -Z ; centré sur les hanches (x, z) ; pieds au sol (y)
const outF = res.frames.map((P) => {
  const Q = P.map(([x, y, z]) => [res.flipZ ? -x : x, y, res.flipZ ? -z : z]).map(([x, y, z]) => [res.flipX ? -x : x, y, z]);
  const hx = (Q[23][0] + Q[24][0]) / 2, hz = (Q[23][2] + Q[24][2]) / 2, low = Math.min(...[27, 28, 31, 32].map((k) => Q[k][1]));
  return Q.map(([x, y, z]) => [Math.round((x - hx) * 1000), Math.round((y - low) * 1000), Math.round((z - hz) * 1000)]);
});
fs.writeFileSync(out, JSON.stringify({ fps: res.fps, n: res.n, flipZ: res.flipZ, flipX: res.flipX, scale: res.scale, mm: outF }));
console.log(path.basename(src), 'images', res.n, 'échelle', res.scale, 'retourné Z/X', res.flipZ, res.flipX); await b.close();
