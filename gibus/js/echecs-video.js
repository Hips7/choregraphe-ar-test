// Vidéo du dernier coup fatal : l'image 3D est recopiée dans un petit canvas debout (540 × 960) avec le nom de la carte et la marque, puis filmée par le téléphone.
// Rien ne part sur Internet : le fichier reste sur le téléphone jusqu'à ce que le joueur le partage.
const L = 540, H = 960, MB = 'https://cdn.jsdelivr.net/npm/mediabunny@1/+esm';
const FORMATS = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,opus', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/mp4', 'video/webm'];

// mp4 « en morceaux » → mp4 standard avec durée (sinon WhatsApp le lit comme 1 seconde), sans recompresser
async function normaliser(blob) {
  const mb = await import(MB), input = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(blob) }), output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() });
  const conv = await mb.Conversion.init({ input, output }); if (!conv.isValid) throw new Error('conversion impossible'); await conv.execute(); const out = new Blob([output.target.buffer], { type: 'video/mp4' }); if (out.size < 2000) throw new Error('fichier vide'); return out;
}
export function makeVideo(source, bus) {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
  const c = document.createElement('canvas'); c.width = L; c.height = H; const g = c.getContext('2d', { alpha: false }); let rec = null, morceaux = [], dest = null, texte = null, tTexte = 0, prete = null;
  function commencer() {
    const flux = c.captureStream(30), type = FORMATS.find((f) => MediaRecorder.isTypeSupported(f)); if (type == null) return false;
    if (bus) { dest = bus.ac.createMediaStreamDestination(); bus.master.connect(dest); dest.stream.getAudioTracks().forEach((t) => flux.addTrack(t)); }
    morceaux = []; rec = new MediaRecorder(flux, { mimeType: type, videoBitsPerSecond: 5e6 }); rec.ondataavailable = (e) => { if (e.data.size) morceaux.push(e.data); };
    prete = new Promise((ok) => { rec.onstop = async () => { if (dest) try { bus.master.disconnect(dest); } catch (e) { /* déjà débranché */ } let b = new Blob(morceaux, { type: rec.mimeType || type }); if (/mp4/.test(b.type)) try { b = await normaliser(b); } catch (e) { console.warn('vidéo gardée brute', e); } ok(b.size > 2000 ? b : null); }; });
    rec.start(500); return true;
  }
  function image() {
    if (!rec || rec.state !== 'recording') return; const sw = source.width, sh = source.height, k = Math.max(L / sw, H / sh), w = L / k, h = H / k; g.drawImage(source, (sw - w) / 2, (sh - h) / 2, w, h, 0, 0, L, H);
    g.textAlign = 'center'; g.lineJoin = 'round';
    if (texte) { const u = Math.min(1, (performance.now() - tTexte) / 180); g.save(); g.translate(L / 2, texte.haut); g.scale(1.6 - 0.6 * u, 1.6 - 0.6 * u); g.globalAlpha = u; let t = texte.taille; do { g.font = `900 ${t}px Cinzel, Georgia, serif`; t -= 2; } while (g.measureText(texte.txt).width > L - 40 && t > 18); g.lineWidth = 9; g.strokeStyle = '#000'; g.strokeText(texte.txt, 0, 0); g.fillStyle = '#fff1c4'; g.fillText(texte.txt, 0, 0); g.restore(); }
    g.font = '900 30px Cinzel, Georgia, serif'; g.lineWidth = 6; g.strokeStyle = '#000'; g.strokeText('GIBUS', L / 2, H - 32); g.fillStyle = '#e2c27a'; g.fillText('GIBUS', L / 2, H - 32);
  }
  const titre = (txt, haut = 180, taille = 54) => { texte = txt ? { txt, haut, taille } : null; tTexte = performance.now(); };
  const arreter = () => { if (rec && rec.state !== 'inactive') rec.stop(); return prete || Promise.resolve(null); };
  return { commencer, image, titre, arreter };
}
export async function partagerVideo(blob, nom) {
  const f = new File([blob], `gibus-${nom.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.${/mp4/.test(blob.type) ? 'mp4' : 'webm'}`, { type: blob.type.split(';')[0] });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return 'partagée'; } catch (e) { if (e.name === 'AbortError') return ''; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return 'téléchargée';
}
