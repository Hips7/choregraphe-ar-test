// Outil de contrôle sonore (pas un test) : rend la bande-son de la révélation hors-ligne (mêmes fonctions que sur le téléphone), la mesure et l'écrit en .wav.
// Prérequis : python -m http.server 8123 depuis le dossier parent de gibus/.   Usage : node tests/audio.mjs <1..4> <fichier.wav>
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const inten = Number(process.argv[2] || 4), outFile = process.argv[3] || process.env.TEMP + '/gibus-son.wav';
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await b.newContext()).newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto('http://localhost:8123/gibus/index.html');
const r = await page.evaluate(async (inten) => {
  const { makeBus, scheduleShow } = await import('/gibus/js/son.js');
  const SR = 44100, SEC = 11.6, ac = new OfflineAudioContext(2, SR * SEC, SR);
  const bus = makeBus(ac); scheduleShow(bus, 0.05, inten, { D: 6.267, hit: 0.69, flip: 1.59 });   // mêmes instants que arene.js (T_IMPACT, TRAVEL, T_FLIP)
  const buf = await ac.startRendering();
  const L = buf.getChannelData(0), R = buf.getChannelData(1), pcm = new Int16Array(L.length * 2);
  let peak = 0; const rms = [];
  for (let i = 0; i < L.length; i++) { pcm[2 * i] = Math.max(-32768, Math.min(32767, L[i] * 32767)); pcm[2 * i + 1] = Math.max(-32768, Math.min(32767, R[i] * 32767)); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  for (let s = 0; s < SEC; s += 0.5) { let a = 0; const i0 = Math.floor(s * SR), i1 = Math.floor((s + 0.5) * SR); for (let i = i0; i < i1; i++) a += L[i] * L[i]; rms.push(+(20 * Math.log10(Math.sqrt(a / (i1 - i0)) + 1e-9)).toFixed(1)); }
  let bin = ''; const u8 = new Uint8Array(pcm.buffer); for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return { peak, rms, b64: btoa(bin) };
}, inten);
const pcm = Buffer.from(r.b64, 'base64'), hdr = Buffer.alloc(44);
hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + pcm.length, 4); hdr.write('WAVEfmt ', 8); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22);
hdr.writeUInt32LE(44100, 24); hdr.writeUInt32LE(44100 * 4, 28); hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34); hdr.write('data', 36); hdr.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(outFile, Buffer.concat([hdr, pcm]));
console.log('crête', r.peak.toFixed(3), '| niveau (dB) par demi-seconde :', r.rms.join(' '));
await b.close();
