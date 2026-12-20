// Voix du narrateur, la même partout (prise de pouvoir, découverte de la carte) : voix française du téléphone, grave et posée.
const MASCULIN = /thomas|paul|male|homme|henri|claude|antoine|nicolas|google fran/i, FEMININ = /amelie|marie|female|femme|audrey|julie|hortense|denise/i;
export function voixNarrateur() {
  const fr = speechSynthesis.getVoices().filter((x) => /^fr/i.test(x.lang));
  return fr.find((x) => MASCULIN.test(x.name) && !FEMININ.test(x.name)) || fr[0] || null;
}
if (typeof speechSynthesis !== 'undefined') try { speechSynthesis.getVoices(); } catch (e) { /* rien */ }   // Chrome charge la liste des voix en différé : on la demande tôt
export function parler(texte) {
  if (typeof speechSynthesis === 'undefined') return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texte); u.lang = 'fr-FR'; u.rate = 0.82; u.pitch = 0.55;   // voix grave de narrateur : hauteur et débit abaissés
    const v = voixNarrateur(); if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) { /* la voix est un bonus */ }
}
