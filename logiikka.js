// Puhdas logiikka: vaiheet, kestot, harjoituksen muodostus, ajastimen kello. Ei kosketa sivuun.
const PUOLILEPO = 60, LEPO = 120, SIIRTYMA = 30;
const pito = a => a.min * 60 * (a.puolet ? 2 : 1);
const osuus = a => pito(a) + (a.puolet ? PUOLILEPO : 0);           // asennon viemä aika puolenvaihtolepoineen
// Loppurentoutus asentojen ja taukojen yhteiskeston (runko) mukaan: alle 30 min ei lainkaan,
// 90 min harjoituksessa 10 min, muuten noin 8 % kokonaiskestosta puolen minuutin tarkkuudella.
function loppurentoutus(runko) {
  const r = runko + SIIRTYMA, arvio = r / .92, l = Math.round(arvio * .08 / 30) * 30;
  if (arvio < 1800) return 0;
  return r + 600 >= 88 * 60 ? Math.max(600, l) : l;
}
const kokonais = runko => { const l = loppurentoutus(runko); return runko + (l ? SIIRTYMA + l : 0); };
const PITKAN_HINTA = .5;
const PISIN = 8, SYVAT = ['satula', 'hylje', 'etana', 'sammakko', 'sulava-sydan'];   // syviä pitoja pidennetään viimeisenä
// Pidennysvara minuutteina yhtä pitoa kohti. Kortin oma yläraja (max) ratkaisee; molempien puolten pidossa minuutti vie kaksi.
const ylaraja = a => a.max || (a.puolet ? a.min : PISIN);
const vara = a => Math.max(0, ylaraja(a) - a.min), kerroin = a => a.puolet ? 2 : 1;
// Muutamalla asennolla on pidempi pito pitkissä harjoituksissa (pitka). Muuten kortin aika pätee.
const pituudelle = (l, sek) => l.map(a => a.pitka && sek >= a.pitka.alk * 60 ? { ...a, min: Math.max(a.min, a.pitka.min) } : a);
const sallittu = a => Math.max(ylaraja(a), a.pitka?.min || 0);     // pisin aika, joka tallennetussa harjoituksessa voi olla
// Valitsee kuhunkin väliin liikkeen sen mukaan, mitä aluetta edellinen asento availi. Sama liike ei toistu heti perään.
function valiliikkeet(lista, liikkeet) {
  const kerrat = {}, tulos = [], ka = (l, k) => l.length ? l.reduce((x, y) => x + (k[y] || 0), 0) / l.length : 0;
  lista.slice(0, -1).forEach(a => {
    const p = q => ka(a.ensi, q.alueet) + .25 * ka(a.toissi, q.alueet) - .6 * (kerrat[q.id] || 0) - (tulos.at(-1) === q.id ? 9 : 0);
    const paras = [...liikkeet].sort((x, y) => p(y) - p(x))[0]; kerrat[paras.id] = (kerrat[paras.id] || 0) + 1; tulos.push(paras.id);
  });
  return tulos;
}
function vaiheet(lista, liikkeet) {
  const valit = liikkeet ? valiliikkeet(lista, liikkeet) : [];
  const v = [];
  lista.forEach((a, i) => {
    if (i) v.push({ t: 'lepo', s: LEPO, i: i - 1, ...(valit[i - 1] ? { liike: valit[i - 1] } : {}) }, { t: 'siirtyma', s: SIIRTYMA, i });
    if (a.puolet) v.push({ t: 'pito', s: a.min * 60, i, p: 'Oikea puoli' }, { t: 'puoli', s: PUOLILEPO, i }, { t: 'pito', s: a.min * 60, i, p: 'Vasen puoli', loppu: 1 });
    else v.push({ t: 'pito', s: a.min * 60, i, loppu: 1 });
  });
  const l = loppurentoutus(v.reduce((x, y) => x + y.s, 0));
  if (l) v.push({ t: 'siirtyma', s: SIIRTYMA, i: lista.length }, { t: 'loppu', s: l, i: lista.length });
  return v;
}
const kesto = lista => vaiheet(lista).reduce((x, v) => x + v.s, 0);
const osuma = (a, al) => a.ensi.some(x => al.includes(x)) ? 2 : a.toissi.some(x => al.includes(x)) ? 1 : 0;

// Taso: aloittelija saa vain helpot asennot, edistynyt myös omansa ja kokenut kaikki. Tyhjä taso = ei rajausta.
const TASOJARJESTYS = ['aloittelija', 'edistynyt', 'kokenut'], porras = a => Math.max(0, TASOJARJESTYS.indexOf(a.taso));
const tasolle = (l, taso) => taso ? l.filter(a => porras(a) <= TASOJARJESTYS.indexOf(taso)) : l;
const onElementti = (a, el) => (a.elt || [a.el]).includes(el);

// Lyhin ja pisin mahdollinen harjoitus n asennolla, kun pitoja pidennetään ylärajoihinsa
function rajat(kaikki, n) {
  const v = (n - 1) * (LEPO + SIIRTYMA), sum = (f, k) => kaikki.map(f).sort((a, b) => k * (a - b)).slice(0, n).reduce((a, b) => a + b, 0);
  return [kokonais(sum(osuus, 1) + v), kokonais(sum(a => osuus(a) + vara(a) * kerroin(a) * 60, -1) + v)];
}
function sopivatMaarat(kaikki, sek) {
  kaikki = pituudelle(kaikki, sek);
  return [1, 2, 3, 4, 5, 6, 7, 8].filter(n => { const [a, b] = rajat(kaikki, n); return n <= kaikki.length && sek >= a && sek <= b; });
}
// Pienempi = parempi. Kesto painaa eniten, sitten elementti ja kohdealue, sitten monipuolisuus.
function hinta(l, tavoite, alueet, taso = '', el = '') {
  const puuttuu = (tavoite - l.reduce((x, a) => x + osuus(a), (l.length - 1) * (LEPO + SIIRTYMA))) / 60;
  const kevyt = l.reduce((x, a) => x + (SYVAT.includes(a.id) ? 0 : vara(a) * kerroin(a)), 0), kaikkiVara = l.reduce((x, a) => x + vara(a) * kerroin(a), 0);
  let lisa = Math.min(kaikkiVara, Math.max(0, Math.floor(puuttuu)));
  if (lisa % 2 && !l.some(a => !a.puolet && vara(a))) lisa--;
  let h = Math.abs(puuttuu - lisa) * 3 + Math.min(lisa, kevyt) * .25 + Math.max(0, lisa - kevyt) * 1.2;
  if (taso || el) h += Math.max(0, Math.abs(puuttuu - lisa) - 1) * 9;     // toivottu kesto menee elementin ja tason tavoitteiden edelle
  if (el) l.forEach(a => h += onElementti(a, el) ? (a.el === el ? 0 : .5) : 6);   // muu elementti kelpaa vain, kun aika ei muuten täyty
  const oma = TASOJARJESTYS.indexOf(taso);
  if (oma > 0) {                                                       // mukana aina oman tason asento ja noin puolet aloittelijan asentoja vaativampia
    if (!l.some(a => porras(a) === oma)) h += 40;
    h += Math.max(0, Math.ceil(l.length / 2) - l.filter(a => porras(a) > 0).length) * 2;
  }
  const kohde = alueet.filter(x => x !== 'koko'), laske = k => new Set(l.map(k)).size;
  h += (l.length - laske(a => a.suku)) * 4;
  h += l.filter(a => osuus(a) > 600).length * PITKAN_HINTA;            // yli 10 minuutin asento täyttäisi muuten lähes jokaisen pitkän harjoituksen
  if (kohde.length) {
    l.forEach(a => h += [5.5, 1.2, 0][osuma(a, kohde)]);
    kohde.forEach(k => { if (!l.some(a => a.ensi.includes(k))) h += 1.5; });
    h += (l.length - laske(a => a.liike)) * .15;
  } else {
    const w = alueet.includes('koko') ? 1 : .4;
    h += (l.length - new Set(l.flatMap(a => a.ensi)).size) * w * 1.2;
    if (!el) h += Math.max(0, Math.min(5, l.length) - laske(a => a.el)) * w * .7;
    h += Math.max(0, Math.min(5, l.length) - laske(a => a.liike)) * w * .7;
  }
  return h;
}
// Runko, jolla kokonaiskesto osuu lähimmäksi toivetta
function tavoiterunko(sek, n) { const v = (n - 1) * (LEPO + SIIRTYMA); let p = v; for (let r = v; r <= Math.max(v, sek); r += 60) if (Math.abs(kokonais(r) - sek) <= Math.abs(kokonais(p) - sek)) p = r; return p; }
// Pidentää pitoja minuutti kerrallaan ylärajoihinsa, kevyimmät ja lyhimmät ensin.
// Kerran tehtävistä säästetään yksi minuutti parittoman ajan täyttämiseen.
function venyta(l, tavoite) {
  l = l.map(a => ({ ...a }));
  let puuttuu = Math.floor((tavoite - l.reduce((x, a) => x + osuus(a), (l.length - 1) * (LEPO + SIIRTYMA))) / 60);
  while (puuttuu > 0) {
    const yks = l.reduce((x, a) => x + (a.puolet ? 0 : vara(a)), 0), pari = l.some(a => a.puolet && vara(a));
    const a = l.filter(a => vara(a) && kerroin(a) <= puuttuu && (a.puolet || !pari || puuttuu % 2 || yks > 1)).sort((x, y) => SYVAT.includes(x.id) - SYVAT.includes(y.id) || x.min - y.min)[0];
    if (!a) break; a.min++; puuttuu -= kerroin(a);
  }
  return l;
}
function muodosta(kaikki, { sek, n, alueet, taso = '', el = '', valta = [] }, rnd = Math.random) {
  kaikki = pituudelle(tasolle(kaikki, taso), sek); n = Math.min(n, kaikki.length, 8); const tavoite = tavoiterunko(sek, n);
  const sekoita = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  // valta = edellisen harjoituksen asennot, joita vältetään hieman jotta sekoitus tuntuu sekoitukselta
  const onni = new Map(kaikki.map(a => [a.id, rnd() * 1.6 + (valta.includes(a.id) ? .8 : 0)]));
  const arvo = l => hinta(l, tavoite, alueet, taso, el) + l.reduce((x, a) => x + onni.get(a.id), 0);
  let paras = null, ph = 1e9;
  for (let k = 0; k < 14; k++) {
    const pakka = sekoita(kaikki); let l = pakka.slice(0, n), muut = pakka.slice(n), h = arvo(l), jatka = true;
    while (jatka) {
      jatka = false;
      for (let i = 0; i < l.length; i++) for (let j = 0; j < muut.length; j++) {
        const u = [...l]; u[i] = muut[j]; const uh = arvo(u);
        if (uh < h - 1e-9) { [l[i], muut[j]] = [muut[j], l[i]]; h = uh; jatka = true; }
      }
    }
    h += rnd() * 1.2;                                              // vaihtelua yhtä hyvien välille
    if (h < ph) { ph = h; paras = l; }
  }
  return venyta(paras, tavoite).sort((a, b) => a.jarj - b.jarj);
}

// Vaihdettavan asennon pito sovitetaan mahdollisimman lähelle vanhan asennon viemää aikaa, kortin omissa rajoissa
function sovita(a, vanha) {
  const m = Math.floor((osuus(vanha) - (a.puolet ? PUOLILEPO : 0)) / 60 / kerroin(a));
  return { ...a, min: Math.max(a.min, Math.min(ylaraja(a), m)) };
}

// Aikaleimoihin perustuva kello. tila = {v, k, ennen, alku, tehty}; alku=null kun pysäytetty.
const Kello = {
  uusi: v => ({ v, k: 0, ennen: 0, alku: null, aika: 0, tehdyt: [], valmis: false }),
  kulunut: (t, nyt) => t.ennen + (t.alku == null ? 0 : nyt - t.alku),
  // Kuluttaa kuluneen ajan vaiheisiin; palauttaa ylitettyjen vaiheiden listan.
  paivita(t, nyt) {
    const ohi = [];
    if (t.valmis || t.alku == null) return ohi;
    let e = Kello.kulunut(t, nyt);
    while (!t.valmis && e >= t.v[t.k].s * 1000) {
      e -= t.v[t.k].s * 1000; t.aika += t.v[t.k].s * 1000;
      ohi.push(t.v[t.k]); Kello.merkitse(t);
      if (t.k === t.v.length - 1) { t.valmis = true; t.ylitys = e; } else t.k++;
    }
    if (ohi.length) { t.ennen = t.valmis ? 0 : e; t.alku = t.valmis ? null : nyt; }
    return ohi;
  },
  merkitse(t) { const v = t.v[t.k]; if (v.loppu && !t.tehdyt.includes(v.i)) t.tehdyt.push(v.i); },
  kaynnista(t, nyt) { if (t.alku == null) t.alku = nyt; },
  pysayta(t, nyt) { Kello.paivita(t, nyt); if (t.alku != null) { t.ennen += nyt - t.alku; t.alku = null; } },
  siirry(t, k, nyt) {                                              // käsin vaihto: laske toteutunut aika mukaan
    t.aika += Kello.kulunut(t, nyt); t.ennen = 0; if (t.alku != null) t.alku = nyt;
    if (k >= t.v.length) { t.valmis = true; t.alku = null; } else t.k = Math.max(0, k);
  },
  seuraava(t, nyt) { Kello.merkitse(t); Kello.siirry(t, t.k + 1, nyt); },
  edellinen(t, nyt) { Kello.siirry(t, t.k - 1, nyt); },
  ohita(t, nyt) { const i = t.v[t.k].i, k = t.v.findIndex((v, x) => x > t.k && v.t === 'siirtyma' && v.i > i); Kello.siirry(t, k < 0 ? t.v.length : k, nyt); }
};
if (typeof module !== 'undefined') module.exports = { valiliikkeet, sovita, tasolle, onElementti, porras, ylaraja, pituudelle, sallittu, vaiheet, kesto, rajat, sopivatMaarat, muodosta, hinta, osuus, osuma, Kello };
