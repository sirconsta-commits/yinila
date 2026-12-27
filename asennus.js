// Tallentaa sovelluksen laitteeseen, jotta se toimii myös ilman nettiyhteyttä, ja ottaa uuden version käyttöön itsestään.
if ('serviceWorker' in navigator) {
  const vanha = navigator.serviceWorker.controller; let uusi = false, koskettu = 0, rekisteri;
  // Uutta versiota ei vaihdeta harjoituksen, lopetuspuheen tai avoimen ikkunan aikana eikä silloin, kun sovellusta juuri käytetään
  const kesken = () => document.querySelector('.eteneminen, #nakyma dl') || document.getElementById('ikkuna').open || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName);
  const vaihda = () => { if (uusi && !kesken() && Date.now() - koskettu > 4000) { uusi = false; location.reload(); } };
  for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove']) addEventListener(e, () => { koskettu = Date.now(); }, { passive: true });
  navigator.serviceWorker.addEventListener('controllerchange', () => { uusi = !!vanha; vaihda(); });
  setInterval(vaihda, 2000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { koskettu = 0; vaihda(); rekisteri?.update().catch(() => {}); } });
  setInterval(() => { if (!kesken()) rekisteri?.update().catch(() => {}); }, 30 * 60000);
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { rekisteri = r; }).catch(() => {});
}
