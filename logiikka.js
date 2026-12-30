// Puhdas logiikka: vaiheet, kestot, harjoituksen muodostus, ajastimen kello. Ei kosketa sivuun.
const PUOLILEPO = 60, LEPO = 120, SIIRTYMA = 30;
const pito = a => a.min * 60 * (a.puolet ? 2 : 1);
const taukoja = n => n * SIIRTYMA + (n - 1) * LEPO;                    // siirtymä jokaiseen asentoon, myös ensimmäiseen, ja lepo asentojen väleissä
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
// Vastaliikkeet pitävät harjoituksen tasapainossa. Avauksen jälkeen tullaan heti vastakkaiseen suuntaan:
//   lonkkien aukikierto -> sisäkierto, rinnan ja hartioiden avaus -> hartioiden vastaliike, eteentaivutus <-> taaksetaivutus.
// Lonkkia avaavia asentoja on enintään kaksi, vähintään 90 minuutin harjoituksessa kolme.
const AUKI = 1, SISAAN = 2, RINTA = 4, RINTAVASTA = 8, ETEEN = 16, TAAKSE = 32, KEVYT_ETEEN = 64;
const SUUNNAT = {
  [AUKI]: ['perhonen', 'sudenkorento', 'nukkuva-joutsen', 'kengannauha', 'nelio', 'sammakko', 'puolikas-sammakko', 'onnellinen-vauva', 'puolikas-vauva', 'makaava-perhonen', 'neulansilma', 'neulansilma-kierrolla', 'peura', 'kyykky'],
  [SISAAN]: ['suoran-jalan-kierto', 'yhden-jalan-kierto'],
  [RINTA]: ['sydamen-avaus', 'avoin-siipi', 'tuettu-kala', 'sulava-sydan'],
  [RINTAVASTA]: ['kotkan-kadet', 'hartia-avaus', 'neulansilma-kierrolla'],
  [ETEEN]: ['toukka', 'puolikas-perhonen', 'eturoikunta', 'etana'],
  [TAAKSE]: ['sfinksi', 'hylje', 'satula', 'puolikas-satula', 'tuettu-silta'],
  [KEVYT_ETEEN]: ['lapsen-asento']                                   // kelpaa taaksetaivutuksen vastaliikkeeksi, mutta ei itse vaadi vastaliikettä
};
const liput = a => {
  const l = Object.entries(SUUNNAT).reduce((x, [k, v]) => x + (v.includes(a.id) ? +k : 0), 0);
  const perus = typeof PERUSASENNOT !== 'undefined' && PERUSASENNOT.some(p => p.id === a.id);
  return l || (a.oma && !perus && a.ensi.includes('lonkat') && a.liike === 'lonkka' ? AUKI : 0);
};
const lippu = a => a.lippu ?? liput(a), on = (a, l) => (lippu(a) & l) > 0;
const avaavia = sek => sek >= 90 * 60 ? 3 : 2;
// Kuinka monta vastaliikettä valitusta joukosta puuttuu
function puuttuvat(l) {
  if (l.length < 2) return 0;
  const m = l.reduce((x, a) => x | lippu(a), 0), k = (jos, vasta) => (m & jos) && !(m & vasta) ? 1 : 0;
  return k(AUKI, SISAAN) + k(RINTA, RINTAVASTA) + k(ETEEN, TAAKSE | RINTA) + k(TAAKSE, ETEEN | KEVYT_ETEEN);
}
// Pidennysvara minuutteina yhtä pitoa kohti. Kortin oma yläraja (max) ratkaisee; molempien puolten pidossa minuutti vie kaksi.
const ylaraja = a => a.max || (a.puolet ? a.min : PISIN);
const vara = a => Math.max(0, ylaraja(a) - a.min), kerroin = a => a.puolet ? 2 : 1;
// Muutamalla asennolla on pidempi pito pitkissä harjoituksissa (pitka). Muuten kortin aika pätee.
const pituudelle = (l, sek) => l.map(a => a.pitka && sek >= a.pitka.alk * 60 ? { ...a, min: Math.max(a.min, a.pitka.min) } : a);
const sallittu = a => Math.max(ylaraja(a), a.pitka?.min || 0);     // pisin aika, joka tallennetussa harjoituksessa voi olla
// Valitsee kuhunkin väliin liikkeen sen mukaan, mitä aluetta edellinen asento availi. Sama liike ei toistu heti perään.
// vuoro = 50/50: joka toinen väli on lepohetki (null), ensimmäinen aina.
function valiliikkeet(lista, liikkeet, vuoro) {
  let edel; const kerrat = {}, tulos = [], ka = (l, k) => l.length ? l.reduce((x, y) => x + (k[y] || 0), 0) / l.length : 0;
  lista.slice(0, -1).forEach((a, i) => {
    if (vuoro && i % 2 === 0) { tulos.push(null); return; }
    // avaavan lonkka-asennon jälkeen lepuutetaan aina Palauttavassa asennossa
    if (on(a, AUKI) && liikkeet.some(q => q.id === 'palauttava')) { kerrat.palauttava = (kerrat.palauttava || 0) + 1; tulos.push(edel = 'palauttava'); return; }
    const p = q => ka(a.ensi, q.alueet) + .25 * ka(a.toissi, q.alueet) - .6 * (kerrat[q.id] || 0) - (edel === q.id ? 9 : 0);
    const paras = [...liikkeet].sort((x, y) => p(y) - p(x))[0]; kerrat[paras.id] = (kerrat[paras.id] || 0) + 1; tulos.push(edel = paras.id);
  });
  return tulos;
}
function vaiheet(lista, liikkeet, vuoro) {
  const valit = liikkeet ? valiliikkeet(lista, liikkeet, vuoro) : [];
  const v = [];
  lista.forEach((a, i) => {
    if (i) v.push({ t: 'lepo', s: LEPO, i: i - 1, ...(valit[i - 1] ? { liike: valit[i - 1] } : {}) });
    v.push({ t: 'siirtyma', s: SIIRTYMA, i });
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
  const v = taukoja(n), sum = (f, k) => kaikki.map(f).sort((a, b) => k * (a - b)).slice(0, n).reduce((a, b) => a + b, 0);
  return [kokonais(sum(osuus, 1) + v), kokonais(sum(a => osuus(a) + vara(a) * kerroin(a) * 60, -1) + v)];
}
function sopivatMaarat(kaikki, sek) {
  kaikki = pituudelle(kaikki, sek); const s = sek + SIIRTYMA;            // alun siirtymä ei muuta sitä, montako asentoa valittuun kestoon sopii
  return [1, 2, 3, 4, 5, 6, 7, 8].filter(n => { const [a, b] = rajat(kaikki, n); return n <= kaikki.length && s >= a && s <= b; });
}
// Pienempi = parempi. Kesto painaa eniten, sitten elementti ja kohdealue, sitten monipuolisuus.
function hinta(l, tavoite, alueet, taso = '', el = '', sek = 0) {
  const puuttuu = (tavoite - l.reduce((x, a) => x + osuus(a), taukoja(l.length))) / 60;
  const kevyt = l.reduce((x, a) => x + (SYVAT.includes(a.id) ? 0 : vara(a) * kerroin(a)), 0), kaikkiVara = l.reduce((x, a) => x + vara(a) * kerroin(a), 0);
  let lisa = Math.min(kaikkiVara, Math.max(0, Math.floor(puuttuu)));
  if (lisa % 2 && !l.some(a => !a.puolet && vara(a))) lisa--;
  const maara = k => l.reduce((x, a) => x + (on(a, k) ? 1 : 0), 0), auki = maara(AUKI);
  let h = Math.max(0, auki - avaavia(sek)) * 90 + puuttuvat(l) * 60 + Math.max(0, auki - 2) * 2 + Math.max(0, maara(RINTA) - 2 * maara(RINTAVASTA)) * 2;
  if (alueet.includes('lonkat') && l.length > 3) h += Math.max(0, 2 - auki) * 2;   // lonkkaharjoituksessa mielellään juuri kaksi
  // ero mitataan koko harjoituksen kestosta, koska loppurentoutus voi jäädä kokonaan pois, kun runko lyhenee minuutilla
  const ero = sek ? Math.abs(kokonais(tavoite - (puuttuu - lisa) * 60) - sek) / 60 : Math.abs(puuttuu - lisa);
  h += ero * 3 + Math.min(lisa, kevyt) * .25 + Math.max(0, lisa - kevyt) * 1.2;
  h += Math.max(0, ero - 1) * 9;     // toivottu kesto menee elementin ja tason tavoitteiden edelle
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
    const ilman = kohde.filter(k => !l.some(a => a.ensi.includes(k))).length;
    if (ilman) h += 12 + ilman * 4;                                    // jokainen valittu alue saa oman asennon, kun kesto pysyy silti parin minuutin tarkkuudella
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
function tavoiterunko(sek, n) { const v = taukoja(n); let p = v; for (let r = v; r <= Math.max(v, sek); r += 60) if (Math.abs(kokonais(r) - sek) <= Math.abs(kokonais(p) - sek)) p = r; return p; }
// Pidentää pitoja minuutti kerrallaan ylärajoihinsa, kevyimmät ja lyhimmät ensin.
// Kerran tehtävistä säästetään yksi minuutti parittoman ajan täyttämiseen.
function venyta(l, tavoite) {
  l = l.map(a => ({ ...a }));
  let puuttuu = Math.floor((tavoite - l.reduce((x, a) => x + osuus(a), taukoja(l.length))) / 60);
  while (puuttuu > 0) {
    const yks = l.reduce((x, a) => x + (a.puolet ? 0 : vara(a)), 0), pari = l.some(a => a.puolet && vara(a));
    const a = l.filter(a => vara(a) && kerroin(a) <= puuttuu && (a.puolet || !pari || puuttuu % 2 || yks > 1)).sort((x, y) => SYVAT.includes(x.id) - SYVAT.includes(y.id) || x.min - y.min)[0];
    if (!a) break; a.min++; puuttuu -= kerroin(a);
  }
  return l;
}
function muodosta(kaikki, { sek, n, alueet, taso = '', el = '', valta = [] }, rnd = Math.random) {
  kaikki = pituudelle(tasolle(kaikki, taso), sek).map(a => ({ ...a, lippu: liput(a) })); n = Math.min(n, kaikki.length, 8); const tavoite = tavoiterunko(sek, n);
  const sekoita = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  // valta = edellisen harjoituksen asennot, joita vältetään hieman jotta sekoitus tuntuu sekoitukselta
  const onni = new Map(kaikki.map(a => [a.id, rnd() * 1.6 + (valta.includes(a.id) ? .8 : 0)]));
  const arvo = l => hinta(l, tavoite, alueet, taso, el, sek) + l.reduce((x, a) => x + onni.get(a.id), 0);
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
  return jarjestys(venyta(paras, tavoite)).map(({ lippu, ...a }) => a);
}
// Paras järjestys: vastaliike heti avauksen perään, muuten asennot omilla luontevilla paikoillaan (jarj).
function jarjestys(l) {
  l = [...l].sort((a, b) => a.jarj - b.jarj);
  const n = l.length, L = l.map(lippu), taysi = (1 << n) - 1, muisti = new Map(); if (n < 2) return l;
  // ed = edellinen, se = seuraava (-1 lopussa), jaa = vielä sijoittamattomien liput seuraavan jälkeen, edv = edellistä edeltävän liput
  const jaljella = s => l.reduce((x, a, i) => s >> i & 1 ? x : x | L[i], 0);
  function paras(s, ed, eded) {
    if (s === taysi) return [siirto(L[ed], 0, 0, eded < 0 ? 0 : L[eded]), null];
    const avain = s * 81 + (ed + 1) * 9 + eded + 1; if (muisti.has(avain)) return muisti.get(avain);
    let p = [1e9, null];
    for (let i = 0; i < n; i++) if (!(s >> i & 1)) {
      let h = 0; for (let j = 0; j < i; j++) if (!(s >> j & 1)) h += 1 + (l[i].jarj - l[j].jarj) / 15;
      if (ed >= 0) h += siirto(L[ed], L[i], jaljella(s), eded < 0 ? 0 : L[eded]);
      h += paras(s | 1 << i, i, ed)[0]; if (h < p[0]) p = [h, i];
    }
    muisti.set(avain, p); return p;
  }
  const u = []; for (let s = 0, ed = -1, eded = -1; s !== taysi;) { const i = paras(s, ed, eded)[1]; u.push(l[i]); s |= 1 << i; eded = ed; ed = i; }
  return u;
}
// Hinta siitä, että asentoa ed seuraa se. jaa = kaikkien vielä tulevien liput (se mukana), eded = edeltävän liput.
function siirto(ed, se, jaa, eded = 0) {
  jaa |= se; let h = 0;
  if (ed & AUKI && !(jaa & AUKI) && !(se & SISAAN)) h += 100;
  if (ed & RINTA && !(jaa & RINTA) && !(se & RINTAVASTA)) h += 100;
  const et = ETEEN | KEVYT_ETEEN;
  if (ed & ETEEN && !(jaa & ETEEN) && !(se & (TAAKSE | RINTA))) h += eded & TAAKSE ? 4 : 100;
  if (ed & TAAKSE && !(jaa & TAAKSE) && !(se & et)) h += eded & et ? 0 : 100;
  return h;
}

// Vaihdettavan asennon pito sovitetaan mahdollisimman lähelle vanhan asennon viemää aikaa, kortin omissa rajoissa
function sovita(a, vanha) {
  const m = Math.floor((osuus(vanha) - (a.puolet ? PUOLILEPO : 0)) / 60 / kerroin(a));
  return { ...a, min: Math.max(a.min, Math.min(ylaraja(a), m)) };
}

// Aikaleimoihin perustuva kello. tila = {v, k, ennen, alku, tehty}; alku=null kun pysäytetty.
const Kello = {
  uusi: v => ({ v, k: 0, ennen: 0, alku: null, aika: 0, tehdyt: [], valmis: false }),
  // alku voi olla tulevaisuudessa: aika lähtee käyntiin vasta, kun äänimerkki ja puhe ovat päättyneet
  kulunut: (t, nyt) => t.ennen + (t.alku == null ? 0 : Math.max(0, nyt - t.alku)),
  odottaa: (t, nyt) => t.alku != null && nyt < t.alku,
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
  // Tosi kerran vaiheessa, kun puolet siitä on kulunut. Alkupuolelle palaaminen virittää sen uudelleen; selvästi myöhässä (laite ollut lepotilassa) puoliväliä ei enää kerrota.
  puolivali(t, nyt) {
    const e = Kello.kulunut(t, nyt), puoli = t.v[t.k].s * 500;
    if (e < puoli) { t.viritetty = true; return false; }
    if (!t.viritetty || t.alku == null) return false;
    t.viritetty = false; return e - puoli < Math.min(30000, puoli / 2);
  },
  merkitse(t) { const v = t.v[t.k]; if (v.loppu && !t.tehdyt.includes(v.i)) t.tehdyt.push(v.i); },
  kaynnista(t, nyt) { if (t.alku == null) t.alku = nyt; },
  pysayta(t, nyt) { Kello.paivita(t, nyt); if (t.alku != null) { t.opastamatta = Kello.odottaa(t, nyt); t.ennen = Kello.kulunut(t, nyt); t.alku = null; } },
  siirry(t, k, nyt) {                                              // käsin vaihto: laske toteutunut aika mukaan
    t.aika += Kello.kulunut(t, nyt); t.ennen = 0; if (t.alku != null) t.alku = nyt; else t.opastamatta = true;   // tauolla vaihdettu vaihe opastetaan, kun ajastin jatkuu
    if (k >= t.v.length) { t.valmis = true; t.alku = null; } else t.k = Math.max(0, k);
  },
  seuraava(t, nyt) { Kello.merkitse(t); Kello.siirry(t, t.k + 1, nyt); },
  edellinen(t, nyt) { Kello.siirry(t, t.k - 1, nyt); },
  ohita(t, nyt) { const i = t.v[t.k].i, k = t.v.findIndex((v, x) => x > t.k && v.t === 'siirtyma' && v.i > i); Kello.siirry(t, k < 0 ? t.v.length : k, nyt); }
};
if (typeof module !== 'undefined') module.exports = { liput, puuttuvat, avaavia, jarjestys, valiliikkeet, sovita, tasolle, onElementti, porras, ylaraja, pituudelle, sallittu, vaiheet, kesto, rajat, sopivatMaarat, muodosta, hinta, osuus, osuma, Kello };
