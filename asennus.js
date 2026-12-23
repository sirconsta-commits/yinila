// Tallentaa sovelluksen puhelimeen, jotta se toimii myös ilman nettiyhteyttä.
if ('serviceWorker' in navigator) {
  const vanha = navigator.serviceWorker.controller; let uusi = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { uusi = !!vanha; });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      // Uusi versio otetaan käyttöön vasta, kun harjoitus tai lomake ei ole auki
      const kesken = document.querySelector('.eteneminen') || document.getElementById('ikkuna').open;
      if (uusi && !kesken) location.reload(); else r.update().catch(() => {});
    });
  }).catch(() => {});
}
