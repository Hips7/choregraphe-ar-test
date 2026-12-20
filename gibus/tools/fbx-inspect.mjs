// Outil de test : liste les prises et les os d'un FBX Mixamo (lu dans Chromium avec le FBXLoader de three.js). Usage : node tools/fbx-inspect.mjs fichier.fbx
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import path from 'node:path';
const file = path.resolve(process.argv[2]);
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe' });
const page = await b.newPage();
await page.route('http://mocap.local/**', (r) => r.request().url().endsWith('.fbx') ? r.fulfill({ path: file, contentType: 'application/octet-stream' }) : r.fulfill({ contentType: 'text/html', body: `<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script><body>ok</body>` }));
await page.goto('http://mocap.local/index.html');
const r = await page.evaluate(async () => {
  const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
  const g = await new FBXLoader().loadAsync('http://mocap.local/x.fbx'); const bones = []; g.traverse((o) => o.isBone && bones.push(o.name));
  return { clips: g.animations.map((a) => ({ name: a.name, dur: +a.duration.toFixed(2), tracks: a.tracks.length })), nb: bones.length, bones: bones.slice(0, 70) };
});
console.log(JSON.stringify(r)); await b.close();
