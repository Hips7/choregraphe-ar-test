// Mémoire locale (sur le téléphone seulement) : résultat figé + geste 3D, partagés par la page de capture et l'arène.
import { packClip, unpackClip } from './clip.js';

export const STORE_KEY = 'gibus.resultat-fige.v1', CLIP_KEY = 'gibus.geste-3d.v1', AVATAR_KEY = 'gibus.avatar.v1';

export function loadFrozen() {
  try {
    const f = JSON.parse(localStorage.getItem(STORE_KEY));
    const num = (x) => typeof x === 'number' && Number.isFinite(x);
    return f && num(f.power) && num(f.percent) && num(f.moves) && num(f.tries) && typeof f.at === 'string' && !Number.isNaN(Date.parse(f.at)) ? f : null;
  } catch (e) { return null; }
}
export function saveFrozen(f) { try { localStorage.setItem(STORE_KEY, JSON.stringify(f)); return true; } catch (e) { console.warn('stockage local refusé', e); return false; } }
export function loadClip() { try { return unpackClip(JSON.parse(localStorage.getItem(CLIP_KEY))); } catch (e) { return null; } }
export function saveClip(c) { try { localStorage.setItem(CLIP_KEY, JSON.stringify(packClip(c))); return true; } catch (e) { console.warn('stockage local refusé', e); return false; } }
export function clearFrozen() { try { localStorage.removeItem(STORE_KEY); localStorage.removeItem(CLIP_KEY); } catch (e) { /* rien */ } }
