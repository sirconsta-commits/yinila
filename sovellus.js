{
const $ = s => document.querySelector(s), nakyma = $('#nakyma'), ikkuna = $('#ikkuna');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const lue = (k, o) => { try { return JSON.parse(localStorage.getItem(k)) ?? o; } catch { return o; } };
const talleta = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const viiva = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const I = {
  etu: viiva('M12 4a8 8 0 1 0 8 8 6 6 0 0 1-8-8z'), kortit: viiva('M8 4h10a2 2 0 0 1 2 2v11M6 7h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z'),
  omat: viiva('M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'), kiinni: viiva('M6 6l12 12M18 6L6 18'),
  vaihda: viiva('M5 9h13l-4-4M19 15H6l4 4'), roska: viiva('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'), toista: viiva('M8 5l11 7-11 7z'), tauko: viiva('M8 5v14M16 5v14'),
  eteen: viiva('M6 6l8 6-8 6zM18 6v12'), taakse: viiva('M18 6l-8 6 8 6zM6 6v12'), aani: viiva('M5 10v4h3l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6'), hiljaa: viiva('M5 10v4h3l5 4V6L8 10zM17 10l4 4M21 10l-4 4'), puhe: viiva('M4 5h16v11h-9l-4 4v-4H4zM8 9.500h8M8 12.500h5'),
  kahva: '<svg viewBox="0 0 12 24" aria-hidden="true">' + [5, 12, 19].map(y => `<circle cx="2.500" cy="${y}" r="1.700"/><circle cx="9.500" cy="${y}" r="1.700"/>`).join('') + '</svg>',
  tahti: viiva('M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.500L4 9.7 9.6 9z')
};
const min = s => (s / 60).toLocaleString('fi-FI', { maximumFractionDigits: 1 }) + ' min';
const kello = ms => { const s = Math.ceil(ms / 1000 - 1e-6); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const asentoa = n => n === 1 ? '1 asento' : n + ' asentoa';
const alueNimet = al => !al?.length ? 'Vapaa valinta' : al.includes('koko') ? 'Koko keho' : al.map(x => ALUEET[x]).filter(Boolean).join(', ');

/* ---------- Tallennus: laitteella heti, tilin tietokantaan kun se on käytettävissä ---------- */
const V = lue('yin.varasto', { tiedot: {}, kesken: {} });
// Aiempi nimiehdotus oli kirjoitettu väärin: oikaistaan se myös jo tallennetuista nimistä
const oikaise = x => { if (!/lonkkojen/i.test(x?.nimi || '')) return false; x.nimi = x.nimi.replace(/(lonkk)ojen/gi, '$1ien'); return true; };
Object.values(V.tiedot).forEach(oikaise);
let veto = null;                                                        // käynnissä oleva asennon raahaus
let kanta = null, polku = '', lahettaa = false;
function pane(id, tieto) { if (tieto) V.tiedot[id] = tieto; else delete V.tiedot[id]; V.kesken[id] = uid(); talleta('yin.varasto', V); laheta(); }
async function laheta() {
  if (!kanta || lahettaa) return; lahettaa = true;
  try {
    for (const id of Object.keys(V.kesken)) {
      const merkki = V.kesken[id], d = V.tiedot[id], doc = kanta.doc(polku + '/' + id);
      if (d) await doc.set(JSON.parse(JSON.stringify(d))); else await doc.delete();
      if (V.kesken[id] === merkki) delete V.kesken[id];
      talleta('yin.varasto', V);
    }
  } catch { setTimeout(laheta, 30000); }
  lahettaa = false;
  if (kanta && Object.keys(V.kesken).length && !laheta.uusi) { laheta.uusi = setTimeout(() => { laheta.uusi = 0; laheta(); }, 5000); }
}
async function yhdista() {
  try {
    const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]);
    const id = await user?.id?.(); if (!db || !id) return;
    polku = 'data/users/' + id; kanta = db;
    db.collection(polku).onSnapshot(s => {
      if (s.metadata?.fromCache) return;
      const uudet = {}; s.docs.forEach(d => { uudet[d.id] = JSON.parse(JSON.stringify(d.data())); });
      for (const k of Object.keys(V.kesken)) if (V.tiedot[k]) uudet[k] = V.tiedot[k]; else delete uudet[k];
      if (JSON.stringify(uudet) === JSON.stringify(V.tiedot)) return;
      V.tiedot = uudet; talleta('yin.varasto', V);
      for (const [k, d] of Object.entries(uudet)) if (oikaise(d)) pane(k, d);
      if (S.sivu !== 'ajo' && !ikkuna.open && !veto && !/INPUT|SELECT/.test(document.activeElement?.tagName)) piirra();
    }, () => {});
    laheta();
  } catch {}
}
const lajit = l => Object.entries(V.tiedot).filter(([, d]) => d?.laji === l).map(([id, d]) => ({ ...d, id }));

/* ---------- Asennot: perustietokanta + omat lisäykset ja muokkaukset ---------- */
function kaikki() {
  const m = new Map(PERUSASENNOT.map(a => [a.id, a]));
  for (const { id, a } of lajit('asento')) if (a && a.nimi && Array.isArray(a.ensi) && a.min > 0) m.set(id.slice(2), { taso: m.get(id.slice(2))?.taso || 'edistynyt', ...a, id: id.slice(2), oma: true });
  return [...m.values()];
}
const hae = id => kaikki().find(a => a.id === id);
// Pitkä nimi saa katketa vain yhdyssanan osien välistä
const tavutettu = n => esc(n).replace(/(sivu)(taivutuksella)|(loppu)(rentoutus)|(tuulen)(poistaja)|(varvas)(seisonta)|(selin)(makuulla)|(kengän)(nauhat)|(neulan)(silmä)|(etu)(roikunta)/gi, (...m) => m.slice(1, -2).filter(Boolean).join('&shy;'));
// Nimi rivittyy sanojen välistä. Vasta jos sana ei mahdu riville, se katkaistaan yhdyssanan osien välistä, ja viimeisenä keinona kirjasinta pienennetään.
function sovitaNimet() {
  const l = [...document.querySelectorAll('.kortti h3, .etupuoli h3, .takapuoli h2, .asento h3')], ahdas = h => h.scrollWidth > h.clientWidth;
  l.forEach(h => { h.style.fontSize = ''; h.classList.remove('katkeaa'); const t = h.textContent.replaceAll('\u00ad', ''); if (t !== h.textContent) h.textContent = t; });
  l.filter(ahdas).forEach(h => { h.innerHTML = tavutettu(h.textContent); });
  l.filter(ahdas).forEach(h => { const x = h.clientWidth / h.scrollWidth; h.style.fontSize = parseFloat(getComputedStyle(h).fontSize) * Math.max(.72, x * .98) + 'px'; h.classList.toggle('katkeaa', x < .72); });
}
const kuvat = () => yolla() ? 'img/yo/' : 'img/';
/* Pienille korteille on oma 600 pisteen kuva, jotta viivat pysyvät terävinä; suurissa näkymissä koko on 100vw */
const lahteet = n => `src="${kuvat()}${n}.webp" srcset="${kuvat().replace('img/', 'img/pieni/')}${n}.webp 600w, ${kuvat()}${n}.webp 1200w"`;
const kuva = (a, koko = '190px') => `<img class="kuva" ${lahteet(PERUSASENNOT.some(p => p.id === a.kuva) ? a.kuva : 'perhonen')} sizes="${koko}" alt="${esc(a.nimi)}" width="600" height="480" loading="lazy">`;
/* Päivä, yö tai puhelimen asetuksen mukaan. Valinta on omassa tallennuspaikassaan, jotta se säilyy harjoituksista riippumatta. */
const TILAT = { paiva: 'Päivä', yo: 'Yö', puhelin: 'Puhelimen mukaan' }, pimea = matchMedia('(prefers-color-scheme: dark)');
let tila = lue('yin.teema', 'paiva'); if (!TILAT[tila]) tila = 'paiva';
function yolla() { return tila === 'yo' || (tila === 'puhelin' && pimea.matches); }
function valaise() {
  const y = yolla(); document.documentElement.classList.toggle('yo', y);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', y ? '#50185d' : '#fdf6e6');
  document.querySelectorAll('img[src*="img/"]').forEach(i => { const u = i.getAttribute('src').replace(/^img\/(yo\/)?/, kuvat()); if (u === i.getAttribute('src')) return; if (i.srcset) i.srcset = i.srcset.replace(/img\/(pieni\/)?(yo\/)?/g, (_, p) => 'img/' + (p || '') + (yolla() ? 'yo/' : '')); i.setAttribute('src', u); });
  $('#kytkin')?.setAttribute('aria-checked', y);
}
pimea.addEventListener('change', valaise);
const LOOTUS = '<path d="M75 7C80 13 80 19 75 25C70 19 70 13 75 7Z" transform="rotate(-72 75 25)"/><path d="M75 7C80 13 80 19 75 25C70 19 70 13 75 7Z" transform="rotate(72 75 25)"/><path d="M75 4C81 10 81 19 75 25C69 19 69 10 75 4Z" transform="rotate(-37 75 25)"/><path d="M75 4C81 10 81 19 75 25C69 19 69 10 75 4Z" transform="rotate(37 75 25)"/><path d="M75 2C82 8 82 19 75 25C68 19 68 8 75 2Z" transform="rotate(0 75 25)"/>';
const kytkin = () => `<button class="kytkin" id="kytkin" role="switch" aria-checked="${yolla()}" aria-label="Yötila" data-t="kytkin"><i><svg viewBox="54 1 42 27" aria-hidden="true">${LOOTUS}</svg></i></button>`;
const elementit = a => a.elt || [a.el];                              // vanhoissa omissa korteissa on vain yksi
const etupuoli = (a, koko = '34vw') => `<span class="etupuoli">${kuva(a, koko)}<h3>${esc(a.nimi)}</h3></span>`;   // sama etupuoli luettelossa, suurennettuna ja harjoitusta koottaessa
const SELKA = `<span class="selka"><svg viewBox="0 0 100 126" aria-hidden="true"><circle cx="50" cy="60" r="29"/><circle cx="50" cy="60" r="24" class="ohut"/><path class="ohut" d="M50 12v12M50 96v12M12 60h5M83 60h5M23 33l4 4M77 33l-4 4M23 87l4-4M77 87l-4-4"/><g class="lootus" transform="translate(-22 41.500) scale(.96)">${LOOTUS}</g></svg></span>`;
const kestoTeksti = a => a.puolet ? `${a.min} min / puoli` : `${a.min} min`;

/* ---------- Tila ---------- */
const S = Object.assign({ sivu: 'etu', T: 45, n: 5, alueet: [], taso: 'aloittelija', el: '', vali: 'lepo', suodin: { alue: '', el: '', mer: '' }, valilehti: 'tallennetut', aani: true, puhe: true, ohjelma: null, ajo: null, loppu: null }, lue('yin.tila', {}));
if (!TASOT[S.taso]) S.taso = 'aloittelija';   // haastavuus on aina valittuna
[S.ohjelma, S.ajo, S.loppu].forEach(oikaise);
const muista = () => talleta('yin.tila', S);
// kestot = harjoituskohtaiset pidennetyt pitoajat; kortin oma suositeltu kesto ei muutu
const asennoiksi = o => (o?.idt || []).map(hae).filter(Boolean).map(a => { const m = o.kestot?.[a.id]; return m > a.min && m <= sallittu(a) ? { ...a, min: m } : a; });
const VALIT = { lepo: 'Lepohetki', liike: 'Väliliike', vuoro: '50/50' };   // vuoro: lepohetki ja väliliike vuorotellen
const rajaus = o => ({ alueet: [...(o?.alueet || [])], taso: o?.taso || '', el: o?.el || '', vali: VALIT[o?.vali] ? o.vali : 'lepo' });
const liikkeet = o => /^(liike|vuoro)$/.test(o?.vali) ? LIIKKEET : null, liike = id => LIIKKEET.find(x => x.id === id);
const liikekuva = (x, koko) => `<span class="liikekuva ${x.kuvat[1] ? 'kaksi' : ''}">${x.kuvat.map((n, i) => `<img ${lahteet(n === 'peili' ? x.kuvat[0] : n)} sizes="${koko}" alt="${i ? '' : esc(x.nimi)}" width="600" height="480" ${n === 'peili' ? 'class="peili"' : ''}>`).join('')}</span>`;
// Harjoituksen valinnat luettavana: haastavuus, elementti ja kehon alue
const kuvaus = o => [TASOT[o.taso], ELEMENTIT.includes(o.el) && 'Elementti ' + o.el, (o.alueet?.length || !(o.taso || o.el)) && alueNimet(o.alueet), { liike: 'Väliliikkeet', vuoro: 'Lepo ja liike 50/50' }[o.vali]].filter(Boolean).join(' · ');
const pidot = l => Object.fromEntries(l.map(a => [a.id, a.min]));
const ohjelma = () => asennoiksi(S.ohjelma);
// Harjoituksen toivottu pituus; tallennetulla harjoituksella päätellään todellisesta kestosta
const pituus = o => { if (o.T) return o.T; const t = Math.round(kesto(asennoiksi(o)) / 60); return KESTOT.find(k => Math.abs(k - t) <= 2) || t; };
const RENTO = { nimi: 'Loppurentoutus' };
function mene(sivu) { if (S.sivu === 'loppu' && sivu !== 'loppu') hiljenna(); S.sivu = sivu; muista(); piirra(); scrollTo(0, 0); }

/* ---------- Näkymät ---------- */
function vinkki() {
  const sek = S.T * 60, k = pituudelle(tasolle(kaikki(), S.taso), sek), [a, b] = rajat(k, Math.min(S.n, k.length)),
    ok = [1, 2, 3, 4, 5, 6, 7, 8].filter(n => { const [x, y] = rajat(k, n); return n <= k.length && sek + SIIRTYMA >= x && sek <= y; });
  if (sek >= a && sek <= b) return `${asentoa(S.n)} sopii ${S.T} minuuttiin.`.replace('asentoa sopii', 'asentoa sopii');
  if (ok.includes(S.n)) return `${asentoa(S.n)} sopii ${S.T} minuuttiin.`;   // alun siirtymä saa ylittää keston puolella minuutilla
  // Liian vähän asentoja: pienin riittävä määrä. Liikaa asentoja: suurin määrä, joka vielä mahtuu.
  const lisaa = sek > b, sopiva = lisaa ? ok.find(n => n > S.n) : ok.filter(n => n < S.n).pop(), ehdota = sopiva || (lisaa ? 8 : 1);
  const loppu = ehdota === S.n ? '' : ` <button class="linkki" id="ehdotus" data-t="maara" data-v="${ehdota}">Valitse ${sopiva ? (lisaa ? 'vähintään ' : 'enintään ') : ''}${asentoa(ehdota)}</button>`;
  return (sek > b ? `${S.n === 1 ? 'Yksi asento' : asentoa(S.n)} kestää enintään ${min(b)}.` : `${S.n === 1 ? 'Yksi asento' : asentoa(S.n)} kestää vähintään ${min(a)}.`) + loppu;
}
const pala = (t, v, teksti, on, id) => `<button class="pala" id="${id}" data-t="${t}" data-v="${v}" aria-pressed="${!!on}">${teksti}</button>`;
const KESTOT = [15, 30, 45, 60, 75, 90];
// Liu'utettava palkki: valintaa voi vetää sormella tai napauttaa suoraan
const palkki = (t, l, valittu) => { const i = l.findIndex(x => x[0] === valittu); return `<div class="jana liuku" style="--n:${l.length};--i:${Math.max(0, i)}"><i class="nuppi" aria-hidden="true"></i>${l.map(([v, teksti, nimi, id]) => `<button class="pala" id="${id}" data-t="${t}" data-v="${v}" aria-pressed="${v === valittu}" aria-label="${nimi}">${teksti}</button>`).join('')}</div>`; };
const tunnus = () => `<span>Yinilä</span><svg class="koriste" viewBox="0 0 150 28" aria-hidden="true"><path stroke="none" d="M0 24Q34 21.500 47 22.300A1.700 1.700 0 0 1 47 25.700Q34 26.500 0 24ZM150 24Q116 21.500 103 22.300A1.700 1.700 0 0 0 103 25.700Q116 26.500 150 24Z"/>${LOOTUS}</svg>`;   // nimi ja lootuskoriste kuvan päälle, sama etusivulla ja lopetusnäkymässä
const nakymat = {
  etu: () => `<div class="etu"><div class="kuvitus"><img src="${kuvat()}etusivu.webp" alt="" width="1200" height="650"><h1>${tunnus()}</h1>${kytkin()}</div>
  <div class="valinnat">
    ${S.ajo ? `<div class="huomio rivi vali"><span>Harjoitus on kesken</span><button class="linkki" data-t="takaisin-ajoon">Jatka harjoitusta</button></div>` : ''}
    <section class="osio"><fieldset><legend>Haastavuus</legend><div class="ruudut kolme">${Object.entries(TASOT).map(([k, n]) => pala('taso', k, n, S.taso === k, 'h-' + k)).join('')}</div></fieldset>
    <fieldset class="kesto"><legend>Kesto</legend><span class="oma ${KESTOT.includes(S.T) ? '' : 'on'}"><label for="oma-kesto">Oma</label><input id="oma-kesto" type="number" inputmode="numeric" min="5" max="180" value="${KESTOT.includes(S.T) ? '' : S.T}" placeholder="50" aria-label="Oma kesto minuutteina"><span>min</span></span>
      ${palkki('kesto', KESTOT.map(m => [m, m, m + ' minuuttia', 'k' + m]), S.T)}</fieldset>
    <fieldset><legend>Asentojen määrä</legend>${palkki('maara', [1, 2, 3, 4, 5, 6, 7, 8].map(n => [n, n, asentoa(n), 'n' + n]), S.n)}<p class="vinkki" id="vinkki" aria-live="polite">${vinkki()}</p></fieldset></section>
    <section class="osio"><fieldset><legend>Kehon alue</legend><div class="ruudut kolme alueet">${pala('alue', '', 'Vapaa', !S.alueet.length, 'a-vapaa')}${pala('alue', 'koko', 'Koko keho', S.alueet.includes('koko'), 'a-koko')}${['hartiat', 'rinta', 'selka', 'alaselka', 'kyljet', 'lonkat', 'koukku', 'etu', 'taka', 'jalat'].map(k => pala('alue', k, ALUEET[k].replace('nkouk', 'n&shy;kouk'), S.alueet.includes(k), 'a-' + k)).join('')}</div></fieldset></section>
    <section class="osio"><fieldset><legend>Elementti</legend><div class="ruudut kolme">${pala('elementti', '', 'Vapaa', !S.el, 'el-vapaa')}${ELEMENTIT.map(x => pala('elementti', x, x, S.el === x, 'el-' + x)).join('')}</div></fieldset>
    <fieldset><legend>Asentojen välissä</legend><div class="ruudut kolme">${Object.entries(VALIT).map(([k, n]) => pala('vali', k, n, S.vali === k, 'va-' + k)).join('')}</div></fieldset></section>
    <button class="paa" id="luo" data-t="luo">Luo harjoitus</button>
  </div></div>`,

  esi: () => {
    const l = ohjelma(); if (!l.length) { S.sivu = 'etu'; return nakymat.etu(); }
    const o = S.ohjelma, k = kesto(l), valit = liikkeet(o) ? valiliikkeet(l, LIIKKEET, o.vali === 'vuoro').map(x => x && liike(x)) : [], vali = VALIT[o.vali] ? o.vali : 'lepo', rento = vaiheet(l).find(v => v.t === 'loppu'), muita = o.el ? l.filter(a => !onElementti(a, o.el)).length : 0, ero = o.T && !o.muokattu ? Math.abs(k - o.T * 60) : 0;
    return `<div class="esi"><h1>${esc(o.nimi || 'Harjoituksesi')}</h1><p class="himmea" style="margin-top:6px">${esc(kuvaus(o))}</p>
    <div class="yhteenveto"><div><b>${min(k)}</b><span>kokonaiskesto</span></div><div><b>${l.length}</b><span>${l.length === 1 ? 'asento' : 'eri asentoa'}</span></div></div>
    ${ero > 60 ? `<p class="huomio">Toiveesi oli ${o.T} min. Lähin mahdollinen harjoitus, jossa on ${asentoa(o.n)}, kestää ${min(k)}.</p>` : ''}
    ${muita ? `<p class="huomio">${o.el}-asentoja on mukana ${l.length - muita}. Harjoitusta täydentää ${muita === 1 ? 'yksi muu asento' : muita + ' muuta asentoa'}.</p>` : ''}
    <p class="ohjerivi">${l.length > 1 ? 'Muuta järjestystä: ota kiinni asennosta ja raahaa se uuteen kohtaan.' : ''}</p>${l.length > 1 ? `<fieldset class="esivali"><legend>Asentojen välissä</legend><div class="ruudut kolme">${Object.entries(VALIT).map(([k, n]) => pala('valinvaihto', k, n, vali === k, 'ev-' + k)).join('')}</div></fieldset>` : ''}
    <ol>${l.map((a, i) => `${i ? `<li class="vali-aika ${valit[i - 1] ? 'liikkeella' : ''}">${valit[i - 1] ? liikekuva(valit[i - 1], '64px') : ''}<div><span>${valit[i - 1]?.nimi || 'Lepohetki'} 2 min</span><span>Siirtyminen seuraavaan asentoon 30&nbsp;s</span></div></li>` : '<li class="vali-aika"><span>Siirtyminen ensimmäiseen asentoon 30&nbsp;s</span></li>'}<li class="asento" data-i="${i}">${l.length > 1 ? `<button class="kahva" id="j${i}" aria-label="Siirrä ${esc(a.nimi)}, paikka ${i + 1} / ${l.length}. Käytä nuolinäppäimiä.">${I.kahva}</button>` : ''}${kuva(a)}<div><h3>${esc(a.nimi)}</h3><p class="puolet">${a.puolet ? `Oikea puoli ${a.min} min<br>Puolenvaihtolepo 1 min<br>Vasen puoli ${a.min} min` : `${a.min} min`}</p></div>
      <div class="napit"><button class="ikoni" id="v${i}" data-t="vaihda" data-v="${i}" aria-label="Vaihda ${esc(a.nimi)} toiseen">${I.vaihda}</button>${l.length > 1 ? `<button class="ikoni" id="p${i}" data-t="poista-asento" data-v="${i}" aria-label="Poista ${esc(a.nimi)}">${I.roska}</button>` : ''}</div></li>`).join('')}${rento ? `<li class="vali-aika"><span>Siirtyminen loppurentoutukseen 30&nbsp;s</span></li><li class="asento"><img class="kuva" ${lahteet('loppurentoutus')} sizes="190px" alt="" width="600" height="480"><div><h3>Loppurentoutus</h3><p class="puolet">${min(rento.s)}</p></div></li>` : ''}</ol>
    <div class="toimet"><button class="sivu" id="sekoita" data-t="sekoita">Sekoita uudelleen</button><button class="sivu" id="tallenna" data-t="tallenna">Tallenna</button></div>
    <p style="text-align:center;margin:8px 0"><button class="linkki" data-t="sivu" data-v="etu">Luo uusi harjoitus</button></p>
    <div class="pohja"><button class="paa" id="aloita" data-t="aloita">Siirry harjoitukseen</button></div></div>`;
  },

  kortit: () => {
    const f = S.suodin, l = kaikki().filter(a => (!f.alue || osuma(a, [f.alue])) && (!f.el || elementit(a).includes(f.el)) && (!f.mer || a.mer.includes(f.mer)))
      .sort((a, b) => (f.alue ? osuma(b, [f.alue]) - osuma(a, [f.alue]) : 0) || a.nimi.localeCompare(b.nimi, 'fi'));
    const val = (id, nimi, kaikkiT, v) => `<select id="s-${id}" data-suodin="${id}" aria-label="${nimi}" ${f[id] ? 'class="on"' : ''}><option value="">${f[id] ? kaikkiT : nimi}</option>${v.map(([k, n]) => `<option value="${k}" ${f[id] === k ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    return `<div class="sivunyla">${kytkin()}<button class="sivu" id="lisaa" data-t="muokkaa" data-v="">Lisää asento</button></div>
    <div class="korttiotsikko"><h1>Asentokortit</h1><span class="himmea">${l.length === 1 ? '1 kortti' : l.length + ' korttia'}</span>${f.alue || f.el || f.mer ? '<button class="linkki" id="tyhjenna" data-t="tyhjenna">Näytä kaikki</button>' : ''}</div>
    <div class="suotimet">${val('alue', 'Kehon alue', 'Kaikki alueet', Object.entries(ALUEET))}${val('el', 'Elementti', 'Kaikki elementit', ELEMENTIT.map(x => [x, x]))}${val('mer', 'Meridiaani', 'Kaikki meridiaanit', MERIDIAANIT.map(x => [x, x]))}</div>
    ${l.length ? `<div class="kuvapakka">${l.map(a => `<button class="kuvakortti" id="c-${esc(a.id)}" data-t="kortti" data-v="${esc(a.id)}">${etupuoli(a, '(min-width:640px) 200px, 34vw')}</button>`).join('')}</div>` : '<div class="tyhja"><p>Näillä valinnoilla ei löytynyt kortteja.</p></div>'}`;
  },

  omat: () => {
    const h = lajit('harjoitus').sort((a, b) => b.luotu - a.luotu), t = S.valilehti, l = t === 'tehdyt' ? lajit('tehty').sort((a, b) => b.luotu - a.luotu) : t === 'suosikit' ? h.filter(x => x.suosikki) : h;
    const tyhja = { tallennetut: 'Tallenna mieluisa harjoitus esikatselussa, niin löydät sen täältä.', suosikit: 'Merkitse tallennettu harjoitus suosikiksi tähdellä.', tehdyt: 'Loppuun tehdyt harjoitukset kertyvät tänne.' }[t];
    return `<div class="sivunyla">${kytkin()}</div><div class="esi"><h1>Omat harjoitukset</h1><div class="palat" style="margin-top:16px">${[['tallennetut', 'Tallennetut'], ['suosikit', 'Suosikit'], ['tehdyt', 'Tehdyt']].map(([k, n]) => pala('valilehti', k, n, t === k, 'v-' + k)).join('')}</div>
    ${l.length ? `<div class="lista">${l.slice(0, 60).map(x => {
      const as = asennoiksi(x), pv = new Date(x.luotu).toLocaleDateString('fi-FI', { weekday: 'long', day: 'numeric', month: 'long' });
      return `<article class="tieto"><div class="rivi vali"><h2>${esc(x.nimi || 'Harjoitus')}</h2><span class="rivi" style="gap:0">${t !== 'tehdyt' ? `<button class="ikoni" id="t-${x.id}" data-t="suosikki" data-v="${x.id}" aria-pressed="${!!x.suosikki}" aria-label="Suosikki" ${x.suosikki ? 'style="color:var(--kulta)"' : ''}>${x.suosikki ? I.tahti.replace('<svg', '<svg style="fill:currentColor"') : I.tahti}</button>` : ''}<button class="ikoni" id="r-${x.id}" data-t="poista" data-v="${x.id}" aria-label="Poista harjoitus">${I.roska}</button></span></div>
        <p class="himmea pieni">${t === 'tehdyt' ? esc(pv) + ' · ' + min(Math.round(x.sek / 30) * 30) + ' · ' + asentoa(x.tehty) : min(as.length ? kesto(as) : 0) + ' · ' + asentoa(as.length)} · ${esc(kuvaus(x))}</p>
        <div class="pinot">${as.map(a => kuva(a)).join('')}</div>${as.length ? `<button class="linkki" style="padding:0" id="o-${x.id}" data-t="avaa" data-v="${x.id}">${t === 'tehdyt' ? 'Tee uudelleen' : 'Avaa harjoitus'}</button>` : ''}</article>`; }).join('')}</div>`
      : `<div class="tyhja"><span class="kehys"><img src="${kuvat()}makaava-perhonen.webp" alt=""></span><p class="himmea">${tyhja}</p><button class="sivu" data-t="sivu" data-v="etu">Luo harjoitus</button></div>`}<p class="himmea pieni" style="text-align:center;margin-top:28px">Ääniohjauksen puhe on tuotettu tekoälyllä.</p></div>`;
  },

  ajo: () => {
    const { t, asennot } = S.ajo, v = t.v[t.k], a = asennot[v.i] || RENTO, s = t.v[t.k + 1], q = v.liike && liike(v.liike), kaynnissa = t.alku != null, alussa = !kaynnissa && !t.k && !t.ennen, tauko = v.t !== 'pito' && !q && !alussa;
    const nimi = { puoli: 'Puolenvaihtolepo', lepo: 'Lepohetki', siirtyma: a === RENTO ? 'Siirtyminen loppurentoutukseen' : v.i ? 'Siirtyminen seuraavaan asentoon' : 'Siirtyminen ensimmäiseen asentoon', loppu: 'Loppurentoutus' }[v.t];
    const seur = !s ? 'Harjoituksen päätös' : { puoli: "Puolenvaihtolepo", lepo: s.liike ? liike(s.liike)?.nimi : "Lepohetki", siirtyma: "siirtyminen, " + (asennot[s.i] || RENTO).nimi, loppu: "Loppurentoutus" }[s.t] || (s.p ? `${asennot[s.i].nimi}, ${s.p.toLowerCase()}` : asennot[s.i].nimi);
    return `<section class="ajo ${tauko ? 'tauko' : ''}">
      <div class="ylarivi"><button class="ikoni" id="aani" data-t="aani" aria-label="Äänet: ${AANET[aanitila()].toLowerCase()}. Vaihda.">${[I.puhe, I.aani, I.hiljaa][aanitila()]}</button><span class="himmea pieni">${a === RENTO ? 'Loppurentoutus' : `Asento ${v.i + 1} / ${asennot.length}`} · <span id="jaljella"></span> jäljellä</span><button class="ikoni" id="lopeta" data-t="lopeta" aria-label="Lopeta harjoitus">${I.kiinni}</button></div>
      <div class="eteneminen" aria-hidden="true">${[...new Set(t.v.map(x => x.i))].map(i => `<i style="flex:${t.v.filter(y => y.i === i).reduce((p, y) => p + y.s, 0)}"><b data-pala="${i}"></b></i>`).join('')}</div>
      <div class="keskus"><p class="sanoma" id="sanoma" aria-live="assertive">${esc(S.sanoma || '')}</p>
      ${tauko ? `<h1>${nimi}</h1>${v.t === 'siirtyma' && a !== RENTO ? `<p style="font-size:20px">${esc(a.nimi)}${a.puolet ? ', oikea puoli' : ''}</p>` : ''}<div class="kuu"><span class="aika" id="aika" role="timer"></span></div>`
      : q ? `${liikekuva(q, '(min-width:640px) 560px, 100vw')}<h1>${esc(q.nimi)}</h1><p class="vaihe">Väliliike</p><span class="aika" id="aika" role="timer"></span><p class="tiedot">${esc(q.ohje)}</p>`
      : `<span class="kehys">${kuva(a, '(min-width:640px) 560px, 100vw').replace('class="kuva"', '').replace('loading="lazy"', '')}</span><h1>${esc(a.nimi)}</h1><p class="vaihe">${v.p || nimi || 'Asennon pito'}</p><span class="aika" id="aika" role="timer"></span>
        <p class="tiedot"><b>Avaa</b> ${esc(a.ensi.map(x => ALUEET[x]).join(', '))}<br><b>Meridiaanit</b> ${esc(a.mer.join(', '))}<br><b>${elementit(a).length > 1 ? 'Elementit' : 'Elementti'}</b> ${esc(elementit(a).join(', '))}</p>`}
      <p class="seuraava himmea">Seuraavaksi: ${esc(seur)}</p></div>
      ${alussa ? `<div style="padding:6px 22px 24px;width:min(100%,460px);margin:auto"><button class="paa" id="toisto" data-t="toisto">Aloita harjoitus</button></div>`
      : `<div class="ohjaus"><button class="ikoni" id="edellinen" data-t="edellinen" aria-label="Edellinen vaihe">${I.taakse}</button><button class="iso" id="toisto" data-t="toisto" aria-label="${kaynnissa ? 'Keskeytä ajastin' : 'Jatka ajastinta'}">${kaynnissa ? I.tauko : I.toista}</button><button class="ikoni" id="seuraava" data-t="seuraava" aria-label="Seuraava vaihe">${I.eteen}</button></div>
      <div class="alin"><button class="linkki" id="lopeta2" data-t="lopeta">Lopeta</button><span class="himmea pieni" style="align-self:center">${kaynnissa ? '' : 'Keskeytetty'}</span><button class="linkki" id="ohita" data-t="ohita">${a === RENTO ? 'Ohita' : 'Ohita asento'}</button></div>`}
    </section>`;
  },

  loppu: () => { const x = S.loppu; if (!x) { S.sivu = 'etu'; return nakymat.etu(); }
    return `<div class="etu"><div class="kuvitus"><img src="${kuvat()}etusivu.webp" alt="" width="1200" height="650"><h1 aria-hidden="true">${tunnus()}</h1></div><div class="valinnat"><h1>Harjoitus on päättynyt</h1><p>Kiitä kehoasi ja anna itsellesi vielä hetki aikaa.</p>
    <dl><div><dt>Kokonaiskesto</dt><dd>${Math.floor(x.sek / 60)} min ${x.sek % 60} s</dd></div><div><dt>Asentoja</dt><dd>${x.tehty}</dd></div><div><dt>Harjoitus</dt><dd>${esc(kuvaus(x))}</dd></div></dl>
    <button class="paa" data-t="sivu" data-v="etu">Valmis</button><button class="sivu" data-t="tallenna">Tallenna harjoitus</button></div></div>`; }
};
function piirra() {
  const f = document.activeElement?.id, ajo = S.sivu === 'ajo' && S.ajo; if (S.sivu === 'ajo' && !ajo) S.sivu = 'etu';
  if (!nakymat[S.sivu]) S.sivu = 'etu';
  nakyma.innerHTML = nakymat[S.sivu](); document.body.classList.toggle('ajossa', !!ajo);
  $('#valikko').innerHTML = [['etu', 'Etusivu', I.etu], ['kortit', 'Asentokortit', I.kortit], ['omat', 'Omat harjoitukset', I.omat]].map(([k, n, i]) => `<button id="nav-${k}" data-t="sivu" data-v="${k}" ${S.sivu === k || (k === 'etu' && /esi|loppu/.test(S.sivu)) ? 'aria-current="page"' : ''}>${i}${n}</button>`).join('');
  if (f) document.getElementById(f)?.focus({ preventScroll: true });
  sovitaNimet(); if (ajo) aika();
}
let ilmoitin;
function ilmoita(teksti, kumoa) {
  const e = $('#ilmoitus'); e.innerHTML = `<span>${esc(teksti)}</span>`;
  if (kumoa) { const b = document.createElement('button'); b.textContent = 'Kumoa'; b.onclick = () => { e.className = ''; kumoa(); }; e.append(b); }
  e.className = 'nay'; clearTimeout(ilmoitin); ilmoitin = setTimeout(() => e.className = '', 6000);
}
function avaa(html) { siivoa(); ikkuna.innerHTML = `<button class="ikoni sulje" data-t="sulje" aria-label="Sulje">${I.kiinni}</button>${html}`; if (!ikkuna.open) ikkuna.showModal(); ikkuna.scrollTop = 0; sovitaNimet(); }

/* ---------- Ikkunat ---------- */
const rauhallinen = matchMedia('(prefers-reduced-motion: reduce)');
let lahto = null, purku = null, peitossa = null;                                        // lahto = luettelon kortti, josta avattu kortti nousi; purku = kesken olevan animaation lopetus
function siivoa() { if (lahto) { lahto.style.visibility = ''; lahto = null; } purku = null; ikkuna.className = ''; }
// Kortti nousee luettelosta, kääntyy paikallaan ja suurenee vasta sitten. Suljettaessa se palaa samaan paikkaan.
function korttiIkkuna(a, mista) {
  avaa(''); ikkuna.className = 'korttina';
  const rivi = (dt, dd, lisa) => `<div><dt>${dt}</dt><dd>${esc(dd)}${lisa ? `<span>${esc(lisa)}</span>` : ''}</dd></div>`;
  ikkuna.innerHTML = `<div class="lehti" id="lehti" data-t="kaanna"><div class="kaantyva kaannetty"><div class="puoli" inert>${etupuoli(a, '(min-width:640px) 400px, 92vw').replace('loading="lazy"', '')}</div>
    <div class="puoli taka"><div class="takapuoli"><svg class="merkki" viewBox="54 1 42 27" aria-hidden="true">${LOOTUS}</svg><h2>${esc(a.nimi)}</h2><dl>
    ${rivi('Kehon alue', a.ensi.map(x => ALUEET[x]).join(', '), a.toissi.length && 'Lisäksi ' + a.toissi.map(x => ALUEET[x].toLowerCase()).join(', '))}${rivi('Meridiaanit', a.mer.join(', '))}${rivi(elementit(a).length > 1 ? 'Elementit' : 'Elementti', elementit(a).join(', '))}${rivi('Kesto', a.puolet ? `${a.min}min./puoli` : `${a.min}min.`, a.puolet && `Yhteensä ${a.min * 2}min.`)}</dl>
    <button class="linkki" data-t="muokkaa" data-v="${esc(a.id)}">Muokkaa korttia</button></div></div></div></div>
    <div class="korttinapit"><button class="sivu" data-t="kaanna">Käännä kortti</button><button class="sivu" data-t="sulje" autofocus>Sulje</button></div>`;
  sovitaNimet(); if (!mista?.isConnected || rauhallinen.matches) return;
  const { L, matka, leiju } = korttiReitti(mista); lahto = mista; mista.style.visibility = 'hidden';
  L.animate([{ transform: matka }, { transform: leiju, offset: .24, easing: 'linear' }, { transform: leiju, offset: .6, easing: 'cubic-bezier(.45,.05,.2,1)' }, { transform: 'none' }], { duration: 1500, easing: 'cubic-bezier(.3,0,.3,1)' });
  L.firstElementChild.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(0deg)', offset: .18, easing: 'cubic-bezier(.5,0,.3,1)' }, { transform: 'rotateY(180deg)', offset: .66 }, { transform: 'rotateY(180deg)' }], { duration: 1500 });
}
// Reitti luettelon kortin ja suurennetun kortin välillä; leijuva kortti pidetään kokonaan näytöllä
function korttiReitti(mista) {
  const L = $('#lehti'), r = mista.firstElementChild.getBoundingClientRect(), w = L.offsetWidth, h = L.offsetHeight, X = L.offsetLeft + w / 2, Y = L.offsetTop + h / 2, s = r.width / w, t = s * 1.2, rajaa = (x, a, b) => Math.min(b, Math.max(a, x));
  const x = r.left + r.width / 2, y = r.top + r.height / 2, lx = rajaa(x, w * t / 2 + 10, innerWidth - w * t / 2 - 10), ly = rajaa(y - 18, h * t / 2 + 14, innerHeight - h * t / 2 - 14);
  return { L, matka: `translate(${x - X}px,${y - Y}px) scale(${s})`, leiju: `translate(${lx - X}px,${ly - Y}px) scale(${t})` };
}
function kaanna() {
  const k = $('.kaantyva'), taka = k.classList.toggle('kaannetty'); [...k.children].forEach((p, i) => { p.inert = taka ? !i : !!i; });
  if (!rauhallinen.matches) k.animate([{ transform: `rotateY(${taka ? 0 : 180}deg)` }, { transform: `rotateY(${taka ? 180 : 360}deg)` }], { duration: 700, easing: 'cubic-bezier(.45,.05,.25,1)' });
}
function sulje() {
  if (purku) return purku(); const koti = lahto;
  if (!ikkuna.classList.contains('korttina') || !koti?.isConnected || rauhallinen.matches) return ikkuna.close();
  const { L, matka, leiju } = korttiReitti(koti), k = L.firstElementChild, taka = k.classList.contains('kaannetty'); [L, k].forEach(e => e.getAnimations().forEach(x => x.cancel())); ikkuna.classList.add('sulkeutuu');
  L.animate([{ transform: 'none' }, { transform: leiju, offset: .55 }, { transform: matka }], { duration: 800, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' });
  if (taka) k.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(360deg)', offset: .75 }, { transform: 'rotateY(360deg)' }], { duration: 800, easing: 'ease-in-out', fill: 'forwards' });
  const t = setTimeout(() => { siivoa(); ikkuna.close(); }, 800); purku = () => { clearTimeout(t); siivoa(); ikkuna.close(); };
}
ikkuna.addEventListener('animationend', e => { if (e.target === ikkuna) peitossa?.(); });   // seuraava näkymä piirretään vasta, kun pakan tausta peittää sivun
ikkuna.addEventListener('cancel', e => { e.preventDefault(); sulje(); });
ikkuna.addEventListener('close', () => { if (ikkuna.open) return; const p = purku; if (ikkuna.classList.contains('taika')) p?.(); siivoa(); });

/* ---------- Harjoituksen kokoaminen: pakka sekoittuu, ja kortit nousevat siitä yksi kerrallaan harjoituksen runkoon ---------- */
function kokoa(l, valmis) {
  if (!l.length || rauhallinen.matches || document.hidden || !ikkuna.animate) return valmis();
  let tehty = false, loppui = false; const nayta = () => { if (!tehty) { tehty = true; peitossa = null; valmis(); } };
  avaa(''); ikkuna.className = 'taika'; peitossa = nayta;
  const W = ikkuna.clientWidth, H = ikkuna.clientHeight, n = l.length, P = 16, leve = W > 700, sar = leve ? (n <= 5 ? n : Math.ceil(n / 2)) : n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : 4, riv = Math.ceil(n / sar), rako = leve ? 18 : 10, S79 = 1 / .79;
  const pw = Math.min(118, W * .29, H * .17), ph = pw * S79, py = H - ph * .5 - 74, ylos = 58, tila = py - ph / 2 - 26 - ylos;
  const w = Math.min(150, (W - 32 - rako * (sar - 1)) / sar, (tila - rako * (riv - 1)) / riv / S79), h = w * S79, y0 = ylos + (tila - riv * h - (riv - 1) * rako) / 2;
  const paikat = l.map((_, i) => { const r = Math.floor(i / sar), m = Math.min(sar, n - r * sar), c = i % sar; return { x: W / 2 + (c - (m - 1) / 2) * (w + rako) - w / 2, y: y0 + r * (h + rako) }; });
  const mitat = (x, y, a, b) => `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${a.toFixed(1)}px;height:${b.toFixed(1)}px`;
  ikkuna.innerHTML = `<div class="hehku" style="top:${H * .44}px"></div>${Array.from({ length: 26 }, (_, i) => `<i class="kipina" style="left:${(i * 61.8 + 7) % 100}%;top:${(i * 38.2 + 11) % 100}%;animation-delay:${-(i * 1.37 % 6).toFixed(2)}s;--k:${1 + i % 3}"></i>`).join('')}
    <p class="taikasana" role="status">Harjoituksesi muodostuu</p>${paikat.map((p, i) => `<span class="paikka" style="${mitat(p.x, p.y, w, h)}">${i + 1}</span>`).join('')}
    ${Array.from({ length: P }, () => `<div class="pakkakortti" style="${mitat(W / 2 - pw / 2, H * .44 - ph / 2, pw, ph)}">${SELKA}</div>`).join('')}
    ${l.map((a, i) => `<div class="nouseva" style="${mitat(paikat[i].x, paikat[i].y, w, h)}"><div class="kaantyva"><div class="puoli">${SELKA}</div><div class="puoli taka">${etupuoli(a, '150px').replace('loading="lazy"', '')}</div></div></div>`).join('')}
    <button class="linkki ohita" data-t="sulje" autofocus>Ohita</button>`;
  sovitaNimet();
  const pehmea = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); }, valilla = (u, a, b) => pehmea((u - a) / (b - a));
  const ALKU = 350, SEK = 3300, LASKU = 600, VALI = n > 5 ? 520 : 640, NOSTO = 1250, dy = py - H * .44, Rx = Math.min(W * .34, 230), Ry = Math.min(H * .15, 130);
  // Sekoitus: kortit leviävät kehäksi, kiertävät ja kerääntyvät, ja sitten pakan puolikkaat limittyvät
  ikkuna.querySelectorAll('.pakkakortti').forEach((e, i) => {
    const kulma0 = i / P * 2 * Math.PI, N = 66, puolikas = i % 2 ? 1 : -1, ruudut = [];
    for (let j = 0; j <= N; j++) {
      const u = j / N, q = valilla(u, 0, .2) * (1 - valilla(u, .5, .7)), k = kulma0 + 2 * Math.PI * 1.5 * valilla(u, 0, .72), c = Math.cos(k), s = Math.sin(k), z = valilla(u, .7 + i * .002, .8) * (1 - valilla(u, .82 + i * .005, .9 + i * .005));
      const x = c * Rx * q + puolikas * pw * .62 * z, y = s * Ry * q - Math.abs(Math.sin(k * 2)) * 14 * q - i * .5 - 10 * z, sk = 1 + s * .16 * q;
      ruudut.push({ transform: `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${(c * 16 * q + puolikas * 7 * z).toFixed(2)}deg) rotateY(${(s * 28 * q).toFixed(2)}deg) scale(${sk.toFixed(3)})`, zIndex: Math.round(60 + s * 40 * q + i * (1 - q)) });
    }
    e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 100, fill: 'both' });
    e.animate(ruudut, { duration: SEK, delay: ALKU, fill: 'both' });
    e.animate([{ translate: '0 0' }, { translate: `0 ${dy}px` }], { duration: LASKU + 150, delay: ALKU + SEK - 150, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'both' });
  });
  const jako = ALKU + SEK + LASKU - 100;
  ikkuna.querySelectorAll('.paikka').forEach((e, i) => e.animate([{ opacity: 0, scale: '.9' }, { opacity: 1, scale: '1' }], { duration: 500, delay: jako - 450 + i * 45, easing: 'ease-out', fill: 'both' }));
  ikkuna.querySelectorAll('.nouseva').forEach((e, i) => {
    const X = W / 2 - paikat[i].x - w / 2, Y = py - paikat[i].y - h / 2, s = pw / w, aika = { duration: NOSTO, delay: jako + i * VALI, fill: 'both' }, ylh = `translate(${X}px,${Y - ph * .62}px) scale(${s * 1.12})`;
    e.animate([{ transform: `translate(${X}px,${Y - 8}px) scale(${s})`, easing: 'cubic-bezier(.3,0,.3,1)' }, { transform: ylh, offset: .34, easing: 'cubic-bezier(.45,0,.2,1)' }, { transform: 'translate(0,-7px) scale(1.05)', offset: .86, easing: 'ease-in-out' }, { transform: 'none' }], aika);
    e.animate([{ opacity: 0 }, { opacity: 1, offset: .02 }, { opacity: 1 }], aika);
    e.firstElementChild.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(0deg)', offset: .2, easing: 'cubic-bezier(.45,0,.3,1)' }, { transform: 'rotateY(180deg)', offset: .72 }, { transform: 'rotateY(180deg)' }], aika);
    e.style.zIndex = 200 + i;
  });
  const kaikki = jako + (n - 1) * VALI + NOSTO, ajat = [setTimeout(() => ikkuna.classList.add('valmis'), kaikki), setTimeout(lopeta, kaikki + 900)];
  function lopeta() {
    if (loppui) return; loppui = true; ajat.forEach(clearTimeout); nayta(); purku = null;
    if (!ikkuna.open) return; ikkuna.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-in', fill: 'forwards' }); setTimeout(() => { ikkuna.getAnimations().forEach(x => x.cancel()); if (ikkuna.classList.contains('taika')) { ikkuna.close(); siivoa(); } }, 440);
  }
  purku = lopeta;
}
let luonnos = null;
function lomake() {
  const d = luonnos, ruudut = (k, l) => `<div class="palat">${l.map(([v, n]) => `<button type="button" class="pala" id="l-${k}-${v}" data-t="lomake-valinta" data-k="${k}" data-v="${v}" aria-pressed="${[].concat(d[k]).includes(v)}">${n}</button>`).join('')}</div>`;
  const y = ikkuna.scrollTop, f = document.activeElement?.id, A = Object.entries(ALUEET);
  avaa(`<div class="sisus"><h2>${d.id ? 'Muokkaa korttia' : 'Uusi asento'}</h2>
    <label for="l-nimi">Asennon nimi<input class="kentta" id="l-nimi" maxlength="40" value="${esc(d.nimi)}" autocomplete="off"></label>
    <div class="kehys">${kuva(d, '(min-width:640px) 560px, 100vw').replace('class="kuva"', 'class="kuva" style="border:1px solid var(--hiekka);border-radius:18px"')}</div>
    <label for="l-kuva">Kuva<select id="l-kuva">${PERUSASENNOT.map(p => `<option value="${p.id}" ${d.kuva === p.id ? 'selected' : ''}>${p.nimi}</option>`).join('')}</select></label>
    <fieldset><legend>Ensisijainen alue</legend>${ruudut('ensi', A)}</fieldset><fieldset><legend>Muut alueet</legend>${ruudut('toissi', A.filter(([k]) => !d.ensi.includes(k)))}</fieldset>
    <fieldset><legend>Meridiaanit</legend>${ruudut('mer', MERIDIAANIT.map(x => [x, x]))}</fieldset><fieldset><legend>Elementit</legend>${ruudut('elt', ELEMENTIT.map(x => [x, x]))}</fieldset>
    <fieldset><legend>Haastavuus</legend><div class="palat">${Object.entries(TASOT).map(([k, n]) => pala('lomake-taso', k, n, d.taso === k, 'l-t-' + k)).join('')}</div></fieldset>
    <fieldset><legend>Kesto</legend><div class="palat">${[2, 3, 4, 5].map(m => pala('lomake-kesto', 'p' + m, `Molemmat puolet, ${m} min per puoli`, d.puolet && d.min === m, 'l-p' + m)).join('')}${[3, 4, 5, 6, 7, 8].map(m => pala('lomake-kesto', m, `Kerran, ${m} min`, !d.puolet && d.min === m, 'l-m' + m)).join('')}</div></fieldset>
    <p id="l-virhe" role="alert" style="color:#8a3560"></p><button class="paa" data-t="lomake-talleta">Tallenna kortti</button>
    ${d.id && V.tiedot['a-' + d.id] ? `<button class="linkki" data-t="lomake-poista">${PERUSASENNOT.some(p => p.id === d.id) ? 'Palauta alkuperäinen kortti' : 'Poista kortti'}</button>` : ''}</div>`);
  ikkuna.scrollTop = y; if (f) document.getElementById(f)?.focus({ preventScroll: true });
}
// Asennon vaihto: yhtä pitkät ensin, sitten muut lähimmästä alkaen. pyynto = vahvistusta odottava vaihto.
const vaihtoAsennot = i => { const o = S.ohjelma, l = ohjelma(); return pituudelle(tasolle(kaikki(), o.taso), pituus(o) * 60).filter(a => !l.some(x => x.id === a.id)).map(a => sovita(a, l[i])); };
const vaihdettu = (i, a) => ohjelma().map((x, k) => k === i ? a : x);
function vaihtoIkkuna(i) {
  const l = ohjelma(), nyt = l[i], al = S.ohjelma.alueet.filter(x => x !== 'koko'), kohde = al.length ? al : nyt.ensi, el = S.ohjelma.el;
  const ero = a => (osuus(a) - osuus(nyt)) / 60, sopii = a => el && onElementti(a, el) ? 1 : 0;
  const e = vaihtoAsennot(i).sort((a, b) => Math.abs(ero(a)) - Math.abs(ero(b)) || sopii(b) - sopii(a) || osuma(b, kohde) - osuma(a, kohde) || a.nimi.localeCompare(b.nimi, 'fi'));
  const ryhma = (otsikko, r) => r.length ? `<h3 class="ryhma">${otsikko}</h3><div class="pakka vaihdot">${r.map(a => `<button class="kortti" data-t="vaihda-tahan" data-i="${i}" data-v="${esc(a.id)}">${kuva(a)}<div><h3>${esc(a.nimi)}</h3><span class="pieni" style="color:var(--kultateksti)">${kestoTeksti(a)}</span>${ero(a) ? `<span class="pieni himmea">${Math.abs(ero(a))} min ${ero(a) > 0 ? 'pidempi' : 'lyhyempi'}</span>` : ''}</div></button>`).join('')}</div>` : '';
  avaa(`<div class="sisus"><h2 style="padding-right:50px">Vaihda ${esc(nyt.nimi)}</h2>${ryhma('Yhtä pitkät asennot', e.filter(a => !ero(a)))}${ryhma('Eripituiset asennot', e.filter(a => ero(a)))}</div>`);
}
function teeVaihto(i, id) {
  const o = S.ohjelma, uusi = vaihtoAsennot(i).find(a => a.id === id); if (!uusi) return ikkuna.close();
  o.idt = vaihdettu(i, uusi).map(a => a.id); o.kestot = { ...o.kestot, [id]: uusi.min }; o.muokattu = true; muista(); ikkuna.close(); piirra();
}
function vaihtoVahvistus(i, a, uusi, nyt) {
  const o = S.ohjelma;
  avaa(`<div class="sisus"><h2 style="padding-right:50px">Harjoitus pitenee</h2><p>${o.T ? `Toivoit ${o.T} minuutin harjoitusta.` : `Harjoitus kestää nyt ${min(nyt)}.`} Jos vaihdat asennon ${esc(ohjelma()[i].nimi)} tilalle asennon ${esc(a.nimi)}, harjoituksen kokonaiskesto on <b style="white-space:nowrap">${min(uusi)}</b>.</p>
    <button class="paa" data-t="vahvista-vaihto" data-i="${i}" data-v="${esc(a.id)}">OK, vaihda asento</button><button class="sivu" data-t="vaihda" data-v="${i}">Valitse toinen asento</button></div>`);
}
function tallennusIkkuna() {
  avaa(`<div class="sisus"><h2>Tallenna harjoitus</h2><label for="t-nimi">Nimi<input class="kentta" id="t-nimi" maxlength="50" value="${esc(S.ohjelma?.nimi || '')}" autocomplete="off"></label>
    <div class="palat">${['Aamuharjoitus', 'Iltaharjoitus', 'Lonkkien avaus', 'Koko kehon harjoitus', 'Selän ja alaselän harjoitus'].map((n, i) => `<button class="pala" id="e${i}" data-t="nimiehdotus" data-v="${n}">${n}</button>`).join('')}</div><button class="paa" data-t="tallenna-nimella">Tallenna</button></div>`);
}

/* ---------- Ääni, värinä ja näytön pitäminen päällä ---------- */
let ac, lukko, herata = 0;
function kulho(f, voima = .3, viive = 0) {
  if (!S.aani || !ac) return; const t0 = ac.currentTime + viive;
  [[1, 1, 6], [2.74, .4, 3.5], [5.2, .14, 1.8]].forEach(([k, g, d]) => { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.value = f * k; v.gain.setValueAtTime(0, t0); v.gain.linearRampToValueAtTime(voima * g, t0 + .03); v.gain.exponentialRampToValueAtTime(.0001, t0 + d); o.connect(v).connect(ac.destination); o.start(t0); o.stop(t0 + d); });
}
function herataAani() { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {} }
function merkki(v) {
  if (!v) { kulho(196, .4); kulho(196, .35, 3); kulho(196, .3, 6); } else if (v.t === 'pito') { kulho(262, .35); } else kulho(196, .35);
  try { navigator.vibrate?.(v?.t === 'pito' ? [200, 120, 200] : 350); } catch {}
}

/* ---------- Ääniohjaus: valmiiksi tehdyt lauseet tiedostossa puhe.js, sama ääni kaikissa laitteissa ja ilman nettiyhteyttä ---------- */
const AANET = ['Ääniohjaus ja äänimerkit', 'Vain äänimerkit', 'Äänet pois'], aanitila = () => !S.aani ? 2 : S.puhe ? 0 : 1;
let lause = null, puheT = 0, puheNro = 0; const puretut = {};
const puhutaan = () => !!(S.aani && S.puhe && ac && self.PUHE);
function hiljenna() { clearTimeout(puheT); puheNro++; if (lause) { try { lause.stop(); } catch {} lause = null; } }
async function puhu(teksti) {
  const p = puhutaan() && PUHE[teksti], nro = ++puheNro; if (!p) return;
  try {
    const b = puretut[teksti] ||= await ac.decodeAudioData(Uint8Array.from(atob(p[1]), c => c.charCodeAt(0)).buffer);
    if (nro !== puheNro || !puhutaan()) return; const l = lause = ac.createBufferSource(); l.buffer = b; l.connect(ac.destination); l.onended = () => { if (lause === l) lause = null; }; l.start();
  } catch {}
}
// Vaiheen alussa soi ensin äänimerkki (ei siirtymän jälkeen alkavassa pidossa), ja puhe tulee vasta sen jälkeen, jotta se ei säikäytä
const PUHEVIIVE = 3000;
function sanottava(v) {
  const a = S.ajo.asennot[v.i] || RENTO, alussa = v === S.ajo.t.v[0], toinen = v.p === 'Vasen puoli';
  if (v.liike) return 'Seuraavaksi väliliike, ' + liike(v.liike).nimi + '.';
  if (v.t === 'siirtyma' || alussa || toinen) {
    if (a === RENTO) return 'Siirrytään loppurentoutukseen.';
    const loppu = toinen ? ', vasen puoli.' : a.puolet ? ', oikea puoli.' : '.', asentoon = 'Siirrytään asentoon ' + a.nimi + loppu;
    return PUHE[asentoon] ? asentoon : (toinen ? 'Siirrytään toiselle puolelle' : 'Siirrytään seuraavaan asentoon') + loppu;   // omille korteille ei ole valmista lausetta
  }
  return v.t === 'lepo' || v.t === 'puoli' ? 'Voit nyt purkaa asennon lempeästi.' : '';
}
// Vaiheen aika lähtee vasta, kun äänimerkki ja puhe ovat ohi
function aikaKayntiin() { const t = S.ajo?.t, nyt = Date.now(); if (t && Kello.odottaa(t, nyt)) { t.alku = nyt; muista(); if (S.sivu === 'ajo') aika(); } }
function opasta(v) {
  const t = S.ajo.t; hiljenna(); if (t.v[t.k - 1]?.t === 'siirtyma') { t.opastamatta = false; return; }   // siirtymä on jo kuulutettu: pito alkaa hiljaa ja aika heti
  merkki(v); const nyt = Date.now(), teksti = puhutaan() ? sanottava(v) : '', sek = teksti && PUHE[teksti]?.[0]; t.opastamatta = false; if (!S.aani) return;
  if (t.alku != null && Kello.kulunut(t, nyt) < 2000) { t.ennen = 0; t.alku = nyt + PUHEVIIVE + (sek ? sek * 1000 + 300 : 0); }
  if (sek) puheT = setTimeout(() => puhu(teksti), PUHEVIIVE);
}
// Puolivälissä soi äänimerkki ja sen jälkeen lause. Ajastin käy koko ajan, koska asento jatkuu.
const PUOLIVALI = 'Mikäli sinulla on poski alustaa vasten, voit nyt kääntää toisen posken, sillä olemme tämän asennon puolivälissä.';
let puolivaliLoppuu = 0;
const kerrotaanPuolivali = v => PUOLIVALISSA.includes(v.liike || (v.t === 'pito' && S.ajo.asennot[v.i]?.id));
function kerroPuolivali() {
  const sek = puhutaan() ? PUHE[PUOLIVALI]?.[0] || 0 : 0, kesto = PUHEVIIVE + sek * 1000; hiljenna(); merkki({ t: 'pito' });
  if (sek) puheT = setTimeout(() => puhu(PUOLIVALI), PUHEVIIVE);
  puolivaliLoppuu = Date.now() + kesto; sano(PUOLIVALI, Math.max(kesto, 15000)); const e = $('#sanoma'); if (e) e.textContent = PUOLIVALI;
}
const puolivaliKesken = t => { if (Date.now() < puolivaliLoppuu) { t.viritetty = true; puolivaliLoppuu = 0; } };   // tauon katkaisema lause sanotaan uudelleen, kun harjoitus jatkuu
async function valvo(paalla) {
  try { if (paalla && !lukko && document.visibilityState === 'visible') { lukko = await navigator.wakeLock.request('screen'); lukko.addEventListener('release', () => lukko = null); } else if (!paalla && lukko) { await lukko.release(); lukko = null; } }
  catch { if (paalla && !herata++) ilmoita('Pidä näyttö päällä puhelimen asetuksista, jotta äänimerkit kuuluvat.'); }
}

/* ---------- Harjoituksen kulku ---------- */
let sanomaT;
function sano(t, ms = 6000) { S.sanoma = t; clearTimeout(sanomaT); sanomaT = setTimeout(() => { S.sanoma = ''; const e = $('#sanoma'); if (e) e.textContent = ''; }, ms); }
function vaiheAlkoi(ed) {
  const t = S.ajo.t, v = t.v[t.k]; sano(v.t === 'loppu' ? 'Loppurentoutus alkaa.' : v.t === 'pito' ? (ed?.t === 'puoli' ? 'Siirry toiselle puolelle.' : ed?.t === 'siirtyma' ? (v.i ? 'Aloitetaan seuraava asento.' : 'Aloitetaan ensimmäinen asento.') : '') : '');
  opasta(v);
}
// Harjoituksen lopuksi soi kolme äänimerkkiä (0, 3 ja 6 s) ja vasta niiden jälkeen tulee lopetuslause. Näyttö pidetään päällä puheen loppuun.
const LOPETUS = 'Harjoitus on päättynyt. Voit ottaa muutaman syvemmän hengityksen, liikutella sormia ja varpaita ja nousta sen jälkeen rauhallisesti omaan tahtiisi. Kiitos, kun annoit aikaa itsellesi. Nähdään seuraavassa harjoituksessa.', LOPETUSVIIVE = 9000;
function paata() {
  const { t, asennot, nimi } = S.ajo; hiljenna(); merkki(null); S.sanoma = '';
  const sek = puhutaan() && PUHE[LOPETUS]?.[0]; if (sek) { puheT = setTimeout(() => puhu(LOPETUS), LOPETUSVIIVE); setTimeout(() => { if (S.ajo?.t.alku == null) valvo(false); }, LOPETUSVIIVE + sek * 1000 + 1000); } else valvo(false);
  S.loppu = { laji: 'tehty', luotu: Date.now(), nimi: nimi || '', idt: asennot.map(a => a.id), kestot: pidot(asennot), ...rajaus(S.ajo), sek: Math.round(t.aika / 1000), tehty: t.tehdyt.length };
  if (t.tehdyt.length) pane('t-' + uid(), S.loppu);
  S.ajo = null; mene('loppu');
}
function tikitys() {
  if (!S.ajo) return; const t = S.ajo.t, ohi = Kello.paivita(t, Date.now());
  if (t.valmis) return paata();
  if (ohi.length) { vaiheAlkoi(ohi.at(-1)); muista(); if (S.sivu === 'ajo') piirra(); }
  if (kerrotaanPuolivali(t.v[t.k]) && Kello.puolivali(t, Date.now())) { kerroPuolivali(); muista(); }
  if (S.sivu === 'ajo') aika();
}
function aika() {
  const t = S.ajo?.t, e = $('#aika'); if (!t || !e) return; const kul = Kello.kulunut(t, Date.now()), teksti = kello(Math.max(0, t.v[t.k].s * 1000 - kul));
  if (e.textContent !== teksti) e.textContent = teksti;
  const jalj = t.v.slice(t.k).reduce((x, v) => x + v.s, 0) - kul / 1000, j = $('#jaljella'), jt = Math.max(1, Math.ceil(jalj / 60)) + ' min'; if (j.textContent !== jt) j.textContent = jt;
  document.querySelectorAll('[data-pala]').forEach(b => { const i = +b.dataset.pala; let koko = 0, ohi = 0; t.v.forEach((v, k) => { if (v.i === i) { koko += v.s; ohi += k < t.k ? v.s : k === t.k ? kul / 1000 : 0; } }); b.style.width = Math.min(100, ohi / koko * 100) + '%'; });
}
setInterval(tikitys, 200);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { tikitys(); if (S.ajo?.t.alku != null) { valvo(true); if (ac && ac.state !== 'running') ac.resume(); } } else muista(); });
addEventListener('pagehide', muista);

/* ---------- Toiminnot ---------- */
function luo(valta) {
  const o = S.ohjelma, asetus = valta ? { T: o.T, n: o.n, ...rajaus(o) } : { T: S.T, n: S.n, ...rajaus(S) };
  const l = muodosta(kaikki(), { ...rajaus(asetus), sek: asetus.T * 60, n: asetus.n, valta: valta || [] });
  S.ohjelma = { ...asetus, idt: l.map(a => a.id), kestot: pidot(l) };
}
function ohjaa(fn) { const t = S.ajo.t, ed = t.v[t.k]; Kello.paivita(t, Date.now()); if (!t.valmis) fn(t, Date.now()); if (t.valmis) return paata(); if (t.alku != null && t.v[t.k] !== ed) vaiheAlkoi(ed); muista(); piirra(); }
const T = {
  sivu: v => mene(v),
  kesto: v => { S.T = +v; muista(); piirra(); },
  maara: v => { S.n = +v; muista(); piirra(); },
  teema: v => { tila = TILAT[v] ? v : 'paiva'; talleta('yin.teema', tila); valaise(); },
  kytkin: () => T.teema(yolla() ? 'paiva' : 'yo'),
  alue: v => { if (!v) S.alueet = []; else if (v === 'koko') S.alueet = S.alueet.includes('koko') ? [] : ['koko']; else { const a = S.alueet.filter(x => x !== 'koko'); S.alueet = a.includes(v) ? a.filter(x => x !== v) : [...a, v]; } muista(); piirra(); },
  taso: v => { S.taso = v; muista(); piirra(); },
  vali: v => { S.vali = v; muista(); piirra(); },
  valinvaihto: v => { S.ohjelma.vali = v; muista(); piirra(); },
  elementti: v => { S.el = S.el === v ? '' : v; muista(); piirra(); },
  luo: () => { luo(); kokoa(ohjelma(), () => mene('esi')); },
  sekoita: () => { const o = S.ohjelma; if (!o.T) { o.T = pituus(o); o.n = o.idt.length; } luo(o.idt); muista(); kokoa(ohjelma(), () => { piirra(); scrollTo(0, 0); }); },
  'poista-asento': v => { const o = S.ohjelma, vanha = JSON.stringify(o), a = ohjelma()[v]; o.idt = ohjelma().map(x => x.id).filter(x => x !== a.id); o.muokattu = true; muista(); piirra(); ilmoita(a.nimi + ' poistettiin', () => { S.ohjelma = JSON.parse(vanha); muista(); piirra(); }); },
  vaihda: v => vaihtoIkkuna(+v),
  'vaihda-tahan': (v, b) => {                                          // selvästi toivottua pidempi harjoitus vaatii kuittauksen
    const i = +b.dataset.i, a = vaihtoAsennot(i).find(x => x.id === v), nyt = kesto(ohjelma()), uusi = kesto(vaihdettu(i, a));
    if (uusi > nyt && uusi > pituus(S.ohjelma) * 60 + 60) vaihtoVahvistus(i, a, uusi, nyt); else teeVaihto(i, v);
  },
  'vahvista-vaihto': (v, b) => teeVaihto(+b.dataset.i, v),
  tallenna: () => { if (S.sivu === 'loppu') S.ohjelma = { idt: S.loppu.idt, kestot: S.loppu.kestot || {}, ...rajaus(S.loppu), nimi: S.loppu.nimi }; tallennusIkkuna(); },
  nimiehdotus: v => { $('#t-nimi').value = v; },
  'tallenna-nimella': () => { const nimi = $('#t-nimi').value.trim() || 'Oma harjoitus', o = S.ohjelma; o.nimi = nimi; pane('h-' + uid(), { laji: 'harjoitus', nimi, idt: ohjelma().map(a => a.id), kestot: pidot(ohjelma()), ...rajaus(o), luotu: Date.now(), suosikki: false }); muista(); ikkuna.close(); piirra(); ilmoita('Harjoitus tallennettiin'); },
  suosikki: v => { const x = V.tiedot[v]; pane(v, { ...x, suosikki: !x.suosikki }); piirra(); },
  poista: v => { const x = V.tiedot[v]; pane(v, null); piirra(); ilmoita('Harjoitus poistettiin', () => { pane(v, x); piirra(); }); },
  avaa: v => { const x = V.tiedot[v]; S.ohjelma = { idt: x.idt, kestot: x.kestot || {}, ...rajaus(x), nimi: x.nimi }; mene('esi'); },
  valilehti: v => { S.valilehti = v; muista(); piirra(); },
  tyhjenna: () => { S.suodin = { alue: '', el: '', mer: '' }; muista(); piirra(); },
  kortti: (v, b) => korttiIkkuna(hae(v), b),
  kaanna: () => kaanna(),
  sulje: () => sulje(),
  muokkaa: v => { const a = v && hae(v); luonnos = a ? { ...JSON.parse(JSON.stringify(a)), elt: [...elementit(a)] } : { nimi: '', kuva: 'makaava-perhonen', ensi: [], toissi: [], mer: [], elt: [], taso: '', puolet: false, min: 6 }; lomake(); },
  'lomake-valinta': (v, b) => { const k = b.dataset.k, d = luonnos; d[k] = d[k].includes(v) ? d[k].filter(x => x !== v) : [...d[k], v]; d.toissi = d.toissi.filter(x => !d.ensi.includes(x)); lomake(); },
  'lomake-taso': v => { luonnos.taso = v; lomake(); },
  'lomake-kesto': v => { const p = String(v)[0] === 'p'; if (p !== luonnos.puolet) { delete luonnos.max; delete luonnos.pitka; } luonnos.puolet = p; luonnos.min = +String(v).replace('p', ''); lomake(); },
  'lomake-talleta': () => {
    const d = luonnos; d.nimi = d.nimi.trim(); const puuttuu = [!d.nimi && 'nimi', !d.ensi.length && 'ensisijainen alue', !d.mer.length && 'meridiaani', !d.elt.length && 'elementti', !TASOT[d.taso] && 'haastavuus'].filter(Boolean);
    if (puuttuu.length) { $('#l-virhe').textContent = 'Lisää vielä: ' + puuttuu.join(', ') + '.'; return; }
    const id = d.id || uid(), pohja = PERUSASENNOT.find(p => p.id === d.kuva);
    pane('a-' + id, { laji: 'asento', luotu: Date.now(), a: { nimi: d.nimi, kuva: d.kuva, ensi: d.ensi, toissi: d.toissi, mer: d.mer, el: d.elt[0], elt: d.elt, taso: d.taso, puolet: d.puolet, min: d.min, max: Math.max(d.min, d.max || (d.puolet ? d.min : PISIN)), ...(d.pitka ? { pitka: d.pitka } : {}), jarj: d.jarj ?? pohja.jarj, suku: d.suku ?? id, liike: d.liike ?? pohja.liike } });
    ikkuna.close(); piirra(); ilmoita('Kortti tallennettiin');
  },
  'lomake-poista': () => { const k = 'a-' + luonnos.id, x = V.tiedot[k]; pane(k, null); ikkuna.close(); piirra(); ilmoita('Muutos tehtiin', () => { pane(k, x); piirra(); }); },
  aloita: () => { const l = ohjelma(); S.ajo = { t: Kello.uusi(vaiheet(l, liikkeet(S.ohjelma), S.ohjelma.vali === 'vuoro')), asennot: l, ...rajaus(S.ohjelma), nimi: S.ohjelma.nimi }; S.sanoma = ''; mene('ajo'); },
  'takaisin-ajoon': () => mene('ajo'),
  toisto: () => { herataAani(); const t = S.ajo.t, nyt = Date.now(), alku = !t.k && !t.ennen && t.alku == null; if (t.alku == null) { Kello.kaynnista(t, nyt); valvo(true); if (alku || t.opastamatta) opasta(t.v[t.k]); } else { hiljenna(); Kello.pysayta(t, nyt); valvo(false); puolivaliKesken(t); } if (t.valmis) return paata(); muista(); piirra(); },
  seuraava: () => ohjaa(Kello.seuraava), edellinen: () => ohjaa(Kello.edellinen), ohita: () => ohjaa(Kello.ohita),
  aani: () => {                                                     // kolme tilaa vuorotellen: ääniohjaus ja äänimerkit, vain äänimerkit, äänet pois
    const n = (aanitila() + 1) % 3; hiljenna(); aikaKayntiin(); S.aani = n < 2; S.puhe = n !== 1; muista(); piirra(); ilmoita(AANET[n]);
    if (S.aani) { herataAani(); kulho(262, .25); if (n === 0) puheT = setTimeout(() => puhu('Ääniohjaus on päällä.'), 1500); }
  },
  lopeta: () => { hiljenna(); const t = S.ajo.t; S.jatkui = t.alku != null; Kello.pysayta(t, Date.now()); if (t.valmis) return paata(); valvo(false); puolivaliKesken(t); muista(); piirra(); avaa(`<div class="sisus"><h2 style="padding-right:50px">Lopetetaanko harjoitus?</h2><p>Ajastin on pysäytetty. Keskeytettyä harjoitusta ei lisätä tehtyihin.</p><button class="paa" data-t="jatka">Jatka harjoitusta</button><button class="sivu" data-t="lopeta-varmasti">Lopeta harjoitus</button></div>`); },
  jatka: () => { ikkuna.close(); if (S.jatkui) T.toisto(); },
  'lopeta-varmasti': () => { ikkuna.close(); S.ajo = null; mene('esi'); }
};
/* Kesto ja asentojen määrä liu'uttamalla. Pystysuora veto vierittää sivua eikä muuta valintaa. */
let liuku = null, liukui = 0;
function liuta(x) {
  const { p } = liuku, r = p.getBoundingClientRect(), b = [...p.querySelectorAll('.pala')], w = (r.width - 14) / b.length, k = Math.min(b.length - .5, Math.max(.5, (x - r.left - 7) / w)), i = Math.min(b.length - 1, Math.floor(k));
  p.style.setProperty('--i', k - .5); if (b[i].getAttribute('aria-pressed') === 'true') return;
  b.forEach((y, n) => y.setAttribute('aria-pressed', n === i)); if (b[i].dataset.t === 'kesto') { S.T = +b[i].dataset.v; $('#oma-kesto').value = ''; $('.oma').classList.remove('on'); } else S.n = +b[i].dataset.v;
  $('#vinkki').innerHTML = vinkki();
}
nakyma.addEventListener('pointerdown', e => { const p = e.target.closest('.liuku'); if (p && !e.button) liuku = { p, id: e.pointerId, x: e.clientX, veto: false }; });
addEventListener('pointermove', e => {
  if (liuku?.id !== e.pointerId) return;
  if (!liuku.veto && Math.abs(e.clientX - liuku.x) > 5) { liuku.veto = true; liuku.p.classList.add('vetaa'); document.activeElement?.blur(); try { liuku.p.setPointerCapture(e.pointerId); } catch {} }
  if (liuku.veto) liuta(e.clientX);
});
const liukuLoppui = e => {
  if (liuku?.id !== e.pointerId) return; const l = liuku;
  if (e.type === 'pointerup' && !l.veto) { liuta(e.clientX); liukui = Date.now(); } if (l.veto) liukui = Date.now();
  l.p.classList.remove('vetaa'); const i = [...l.p.querySelectorAll('.pala')].findIndex(b => b.getAttribute('aria-pressed') === 'true'); if (i >= 0) l.p.style.setProperty('--i', i); liuku = null; muista();
};
addEventListener('pointerup', liukuLoppui); addEventListener('pointercancel', liukuLoppui);
document.addEventListener('click', e => { if (liukui && Date.now() - liukui < 400 && e.target.closest('.liuku')) { liukui = 0; return; } if (e.target === ikkuna) return ikkuna.classList.contains('taika') ? 0 : sulje(); const b = e.target.closest('[data-t]'); if (b) T[b.dataset.t]?.(b.dataset.v, b); });
document.addEventListener('input', e => {
  const x = e.target;
  if (x.id === 'oma-kesto') { const m = Math.round(+x.value); if (m >= 5 && m <= 180) { S.T = m; muista(); $('#vinkki').innerHTML = vinkki(); document.querySelectorAll('.kesto .pala').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === m)); const ki = KESTOT.indexOf(m); if (ki >= 0) $('.kesto .liuku').style.setProperty('--i', ki); $('.oma').classList.toggle('on', ki < 0); } }
  if (x.id === 'l-nimi') luonnos.nimi = x.value;
});
document.addEventListener('change', e => {
  const x = e.target; if (x.dataset.suodin) { S.suodin[x.dataset.suodin] = x.value; muista(); piirra(); }
  if (x.id === 'l-kuva') { luonnos.kuva = x.value; lomake(); }
  if (x.id === 'oma-kesto' && x.value) { x.value = Math.min(180, Math.max(5, Math.round(+x.value) || 45)); S.T = +x.value; muista(); $('#vinkki').innerHTML = vinkki(); }
});
document.addEventListener('keydown', e => { if (S.sivu === 'ajo' && !ikkuna.open && e.code === 'Space' && !e.target.closest('button')) { e.preventDefault(); T.toisto(); } });

/* ---------- Asentojen järjestyksen muuttaminen raahaamalla ----------
   Kahvasta ja hiirellä raahaus alkaa heti, muualta asennosta pitämällä sormea hetki paikallaan, jotta sivun vieritys toimii. */
function jarjesta(mista, mihin) {
  const o = S.ohjelma, l = ohjelma().map(a => a.id); l.splice(mihin, 0, ...l.splice(mista, 1)); o.idt = l; muista(); piirra();
}
function nosta() {
  const v = veto; if (!v || !v.li.isConnected) { veto = null; return; }
  const ol = v.li.parentElement, r = e => { const b = e.getBoundingClientRect(); return { e, y: b.top + scrollY, h: b.height }; };
  v.asennot = [...ol.querySelectorAll('.asento[data-i]')].map(r); v.i = v.mihin = +v.li.dataset.i;
  v.valit = v.asennot.slice(1).map(a => r(a.e.previousElementSibling)); v.tartu = v.y0 + scrollY - v.asennot[v.i].y; v.paalla = true;
  ol.classList.add('raahaus'); v.li.classList.add('nostettu'); try { navigator.vibrate?.(15); } catch {}
  const vierita = () => { if (veto !== v) return; const ala = innerHeight - 170, d = v.y < 90 ? (v.y - 90) / 7 : v.y > ala ? (v.y - ala) / 7 : 0; if (d) scrollBy(0, Math.max(-16, Math.min(16, d))); raahaa(); requestAnimationFrame(vierita); };
  vierita();
}
function raahaa() {
  const v = veto, A = v.asennot, oma = A[v.i], y = v.y + scrollY - v.tartu;
  v.li.style.transform = `translateY(${y - oma.y}px) scale(1.02)`;
  let m = v.i; A.forEach((a, k) => { const c = a.y + a.h / 2; if (k > v.i && y + oma.h > c) m = Math.max(m, k); if (k < v.i && y < c) m = Math.min(m, k); });
  if (m === v.mihin) return; v.mihin = m;
  const jono = A.map((_, k) => k); jono.splice(m, 0, ...jono.splice(v.i, 1)); let p = A[0].y;
  jono.forEach((k, s) => { if (k !== v.i) A[k].e.style.transform = `translateY(${p - A[k].y}px)`; p += A[k].h; const w = v.valit[s]; if (w) { w.e.style.transform = `translateY(${p - w.y}px)`; p += w.h; } });
}
function paasta(hyvaksy) {
  const v = veto; if (!v) return; clearTimeout(v.ajastin); veto = null; if (!v.paalla) return;
  if (hyvaksy && v.mihin !== v.i) jarjesta(v.i, v.mihin); else piirra();
}
nakyma.addEventListener('pointerdown', e => {
  const li = e.target.closest('.asento[data-i]'), kahva = e.target.closest('.kahva'); if (veto || !li || e.button || !li.querySelector('.kahva') || (!kahva && e.target.closest('button'))) return;
  const heti = !!kahva || e.pointerType === 'mouse'; veto = { li, id: e.pointerId, x0: e.clientX, y0: e.clientY, y: e.clientY, heti, ajastin: heti ? 0 : setTimeout(nosta, 260) };
});
addEventListener('pointermove', e => {
  const v = veto; if (!v || e.pointerId !== v.id) return; v.y = e.clientY; if (v.paalla) return;
  const d = Math.hypot(e.clientX - v.x0, e.clientY - v.y0); if (v.heti ? d > 4 : false) nosta(); else if (!v.heti && d > 9) paasta(false);
});
addEventListener('pointerup', e => { if (veto?.id === e.pointerId) paasta(true); });
addEventListener('pointercancel', e => { if (veto?.id === e.pointerId) paasta(false); });
nakyma.addEventListener('touchmove', e => { if (veto?.paalla) e.preventDefault(); }, { passive: false });
nakyma.addEventListener('contextmenu', e => { if (e.target.closest('.asento[data-i]')) e.preventDefault(); });
nakyma.addEventListener('dragstart', e => e.preventDefault());
nakyma.addEventListener('keydown', e => {
  const k = e.target.closest('.kahva'), d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!k || !d) return; e.preventDefault();
  const i = +k.closest('.asento').dataset.i, j = i + d; if (j < 0 || j >= ohjelma().length) return; jarjesta(i, j); document.getElementById('j' + j)?.focus();
});

/* ---------- Käynnistys: keskeneräinen harjoitus palautuu oikeaan kohtaan ---------- */
S.sanoma = '';
if (S.ajo) {
  const t = S.ajo.t, k = Kello.paivita(t, Date.now());
  if (t.valmis && t.ylitys > 30 * 60000) { S.ajo = null; if (S.sivu === 'ajo') S.sivu = 'etu'; }
  else if (t.valmis) paata(); else { S.sivu = 'ajo'; if (k.length) sano(''); }
}
self.claude?.hot?.snapshot?.(() => ({ luonnos: ikkuna.open && $('#l-nimi') ? luonnos : null }));
self.claude?.hot?.ready?.(d => { if (d?.luonnos) { luonnos = d.luonnos; lomake(); } });
valaise(); piirra(); document.fonts?.ready.then(sovitaNimet); addEventListener('resize', sovitaNimet); if (S.ajo?.t.alku != null) valvo(true);
yhdista();
}
