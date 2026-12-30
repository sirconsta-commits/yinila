// Asentotietokanta. Kestot minuutteina: puolet=true -> min on aika per puoli.
// jarj = luonteva paikka harjoituksessa (pieni = alkuun), suku = läheiset muunnelmat, liike = liikesuunta.
const ALUEET = {
  lonkat: 'Lantio', alaselka: 'Alaselkä', selka: 'Selkä', hartiat: 'Hartiat',
  rinta: 'Rintakehä', kyljet: 'Kyljet', taka: 'Takareidet', koukku: 'Lonkankoukistajat', etu: 'Etureidet', jalat: 'Nilkat'
};
const ELEMENTIT = ['Puu', 'Tuli', 'Maa', 'Metalli', 'Vesi'];
const MERIDIAANIT = ['Maksa', 'Sappirakko', 'Sydän', 'Ohutsuoli', 'Perna', 'Mahalaukku', 'Keuhkot', 'Paksusuoli', 'Munuaiset', 'Virtsarakko'];
// Käyttäjän valitsemat asennot ja väliliike, joissa kerrotaan puoliväli posken kääntämistä varten
const PUOLIVALISSA = ['sammakko', 'lapsen-asento', 'sulava-sydan', 'sateenkaari', 'heijaus'];
// Haastavuus: käyttäjän hyväksymä jako. Listoilla mainitsemattomat sopivat aloittelijalle.
const TASOT = { aloittelija: 'Aloittelija', edistynyt: 'Edistynyt', kokenut: 'Kokenut' };
const VAATIVAT = {
  edistynyt: ['nelio', 'peura', 'puolikas-satula', 'sateenkaari', 'hartia-avaus', 'neulansilma-kierrolla', 'kyykky', 'eturoikunta', 'nukkuva-joutsen', 'sammakko', 'hylje', 'suoran-jalan-kierto'],
  kokenut: ['lohikaarme', 'kengannauha', 'satula', 'etana']
};
const PERUSASENNOT = [
  // Tunnukset pysyvät samoina, vaikka nimi vaihtuu: tallennetut harjoitukset viittaavat niihin.
  // id, nimi, ensisijaiset, toissijaiset, meridiaanit, elementit (pääelementti ensin), puolet, min, jarj, suku, liike, max (pisin pito harjoituksessa), pitka (alk = harjoituksen pituus minuutteina, josta alkaen pito on min)
  ['perhonen', 'Perhonen', 'lonkat', 'alaselka selka', 'Sappirakko Maksa Virtsarakko', 'Puu', 0, 6, 10, 'perhonen', 'eteen', 6],
  ['puolikas-perhonen', 'Puolikas perhonen', 'taka', 'alaselka lonkat selka', 'Virtsarakko Munuaiset Maksa', 'Vesi', 1, 4, 14, 'puoliperhonen', 'eteen', 4],
  ['sudenkorento', 'Sudenkorento', 'lonkat taka', 'alaselka', 'Maksa Munuaiset Virtsarakko', 'Puu', 0, 5, 22, 'sudenkorento', 'eteen', 5],
  ['toukka', 'Toukka', 'taka selka', 'alaselka', 'Virtsarakko', 'Vesi', 0, 7, 18, 'toukka', 'eteen'],
  ['lohikaarme', 'Lohikäärme', 'koukku', 'etu lonkat jalat', 'Mahalaukku Perna Maksa Munuaiset', 'Maa', 1, 3, 40, 'lohikaarme', 'lonkka'],
  ['nukkuva-joutsen', 'Nukkuva joutsen', 'lonkat', 'alaselka', 'Sappirakko Maksa', 'Puu', 1, 3, 46, 'joutsen', 'eteen'],
  ['kengannauha', 'Kengännauhat', 'lonkat', 'alaselka', 'Sappirakko Maksa', 'Puu', 1, 3, 26, 'kengannauha', 'eteen'],
  ['nelio', 'Neliö', 'lonkat', 'alaselka', 'Sappirakko Maksa', 'Puu', 1, 3, 28, 'kengannauha', 'eteen'],
  ['sammakko', 'Sammakko', 'lonkat', 'rinta alaselka', 'Maksa Perna Munuaiset', 'Puu', 0, 4, 48, 'sammakko', 'lonkka', 4],
  ['lapsen-asento', 'Lapsen asento', 'selka alaselka', 'jalat lonkat', 'Mahalaukku Perna Virtsarakko', 'Maa', 0, 5, 8, 'lapsi', 'eteen', 5],
  ['avoin-siipi', 'Kaatunut puu', 'hartiat rinta', 'selka', 'Keuhkot Paksusuoli Sydän', 'Metalli', 1, 3, 64, 'siipi', 'kierto'],
  ['sfinksi', 'Sfinksi', 'alaselka', 'selka rinta', 'Virtsarakko Munuaiset Mahalaukku', 'Vesi', 0, 3, 56, 'sfinksi', 'taakse', 3],
  ['hylje', 'Hylje', 'alaselka selka', 'rinta', 'Virtsarakko Munuaiset Mahalaukku', 'Vesi', 0, 3, 58, 'sfinksi', 'taakse', 3],
  ['satula', 'Satula', 'etu koukku jalat', 'alaselka', 'Mahalaukku Perna', 'Maa', 0, 3, 62, 'satula', 'taakse', 3],
  ['puolikas-satula', 'Puolikas satula', 'etu koukku jalat', 'alaselka', 'Mahalaukku Perna', 'Maa', 1, 3, 60, 'satula', 'taakse'],
  ['sulava-sydan', 'Sulava sydän', 'hartiat rinta', 'selka', 'Sydän Keuhkot Virtsarakko', 'Tuli', 0, 4, 54, 'sulava', 'taakse', 4],
  ['neulanpujotus', 'Sulava sydän kierrolla', 'hartiat', 'selka rinta kyljet', 'Ohutsuoli Sydän Keuhkot', 'Tuli', 1, 3, 52, 'pujotus', 'kierto'],
  ['banaani', 'Banaani', 'kyljet rinta', 'selka lonkat', 'Sappirakko Keuhkot Sydän', 'Puu', 1, 4, 84, 'banaani', 'sivu', 4],
  ['banaani-bolsteri', 'Banaani bolsterilla', 'kyljet rinta', 'selka lonkat', 'Sappirakko Keuhkot Sydän', 'Puu', 1, 3, 85, 'banaani', 'sivu'],
  ['makaava-kierto', 'Kierto selinmakuulla', 'selka', 'alaselka rinta kyljet lonkat', 'Keuhkot Sappirakko Virtsarakko', 'Metalli', 1, 4, 92, 'kierto', 'kierto', 4],
  ['meritahti', 'Meritähti', 'rinta hartiat', 'lonkat kyljet', 'Sydän Keuhkot Maksa', 'Tuli Metalli Puu', 0, 5, 9, 'meritahti', 'lepo'],
  ['kissan-hanta', 'Kissan häntä', 'etu koukku', 'alaselka selka', 'Mahalaukku Perna Virtsarakko', 'Maa', 1, 3, 82, 'hanta', 'kierto'],
  ['onnellinen-vauva', 'Onnellinen vauva', 'lonkat', 'alaselka taka', 'Munuaiset Virtsarakko Maksa', 'Vesi', 0, 5, 78, 'vauva', 'lonkka'],
  ['makaava-perhonen', 'Lepäävä perhonen', 'lonkat', 'rinta', 'Maksa Perna Munuaiset', 'Puu', 0, 6, 90, 'perhonen', 'lepo', 6, { alk: 90, min: 8 }],
  ['neulansilma', 'Neulansilmä', 'lonkat', 'alaselka', 'Sappirakko Maksa', 'Puu', 1, 4, 76, 'neulansilma', 'lonkka', 4],
  ['peura', 'Peura', 'lonkat', 'selka kyljet', 'Sappirakko Maksa', 'Puu', 1, 3, 24, 'peura', 'kierto'],
  ['etana', 'Etana', 'selka hartiat', 'alaselka taka', 'Virtsarakko Munuaiset', 'Vesi', 0, 3, 70, 'etana', 'eteen', 3],
  ['tuettu-silta', 'Tuettu silta', 'alaselka koukku', 'rinta', 'Munuaiset Virtsarakko Mahalaukku', 'Vesi', 0, 5, 74, 'silta', 'taakse', 5],
  ['jalat-seinalla', 'Vesiputous', 'taka', 'alaselka', 'Virtsarakko Munuaiset', 'Vesi', 0, 5, 96, 'seina', 'lepo', 5],
  ['tuettu-kala', 'Jumalatar', 'rinta', 'hartiat selka', 'Keuhkot Sydän Paksusuoli', 'Metalli', 0, 7, 80, 'kala', 'taakse'],
  ['neulansilma-kierrolla', 'Neulansilmä kierrolla', 'lonkat selka', 'rinta kyljet hartiat', 'Sappirakko Maksa Virtsarakko Keuhkot', 'Puu Vesi Metalli', 1, 4, 86, 'neulansilma', 'kierto', 4],
  ['sydamen-avaus', 'Sydämen avaus', 'rinta', 'selka hartiat', 'Sydän Keuhkot Mahalaukku Perna', 'Tuli Maa Metalli', 0, 6, 72, 'kala', 'taakse', 6],
  ['sateenkaari', 'Sateenkaari', 'kyljet selka', 'rinta lonkat alaselka', 'Sappirakko Virtsarakko Perna', 'Puu Vesi Maa', 1, 4, 66, 'sateenkaari', 'sivu', 4, { alk: 60, min: 5 }],
  ['puolikas-perhonen-sivu', 'Puolikas perhonen sivutaivutuksella', 'kyljet taka', 'rinta lonkat selka', 'Sappirakko Maksa Virtsarakko Perna', 'Puu Vesi Maa', 1, 3, 16, 'puoliperhonen', 'sivu', 4],
  ['kotkan-kadet', 'Kotkan kädet', 'hartiat', 'selka', 'Sydän Ohutsuoli Keuhkot Paksusuoli', 'Tuli Metalli', 1, 2, 6, 'kotka', 'hartiat', 2],
  ['hartia-avaus', 'Hartia-avaus', 'hartiat', 'selka', 'Sydän Ohutsuoli Keuhkot Paksusuoli', 'Tuli Metalli', 1, 3, 53, 'hartia-avaus', 'hartiat', 3],
  ['tuulenpoistaja', 'Tuulenpoistaja', 'alaselka lonkat', 'koukku', 'Mahalaukku Perna Paksusuoli Virtsarakko', 'Maa Metalli Vesi', 1, 3, 75, 'tuulenpoistaja', 'lonkka', 3],
  ['kyykky', 'Kyykky', 'lonkat jalat', 'alaselka', 'Munuaiset Virtsarakko Maksa', 'Vesi Puu', 0, 4, 32, 'kyykky', 'lonkka', 4],
  ['yhden-jalan-kierto', 'Yhden jalan kierto selin', 'selka lonkat', 'kyljet alaselka', 'Virtsarakko Munuaiset Mahalaukku Perna Keuhkot', 'Vesi Maa Metalli', 1, 3, 93, 'kierto', 'kierto', 5],
  ['eturoikunta', 'Eturoikunta', 'taka selka', 'alaselka', 'Virtsarakko Munuaiset', 'Vesi', 0, 4, 34, 'eturoikunta', 'eteen', 4],
  ['suoran-jalan-kierto', 'Suoran jalan kierto selin', 'selka taka', 'kyljet lonkat alaselka', 'Sappirakko Virtsarakko Keuhkot', 'Puu Vesi Metalli', 1, 3, 88, 'suora-kierto', 'kierto'],
  ['puolikas-vauva', 'Puolikas onnellinen vauva', 'lonkat', 'alaselka taka', 'Munuaiset Virtsarakko Maksa', 'Vesi', 1, 3, 73, 'puolikas-vauva', 'lonkka'],
  ['varvasseisonta', 'Varvasseisonta', 'jalat', '', 'Munuaiset Virtsarakko', 'Vesi', 0, 3, 7, 'varvasseisonta', 'jalat', 3],
  ['puolikas-sammakko', 'Puolikas sammakko', 'lonkat', 'alaselka', 'Maksa Perna Munuaiset', 'Puu', 1, 4, 50, 'sammakko', 'lonkka', 4]
].map(r => ({ id: r[0], nimi: r[1], kuva: r[0], ensi: r[2].split(' '), toissi: r[3].split(' ').filter(Boolean), mer: r[4].split(' '),
  el: r[5].split(' ')[0], elt: r[5].split(' '), puolet: !!r[6], min: r[7], jarj: r[8], suku: r[9], liike: r[10], taso: Object.keys(VAATIVAT).find(t => VAATIVAT[t].includes(r[0])) || 'aloittelija', max: r[11] || (r[6] ? r[7] : 8), ...(r[12] ? { pitka: r[12] } : {}) }));
// Väliliikkeet lepohetken tilalle. alueet = kuinka hyvin liike sopii juuri avatun alueen jälkeen (0-3).
// kuvat: kaksi kuvaa vuorottelee; 'peili' näyttää saman kuvan myös toisin päin.
const LIIKKEET = [
  { id: 'kissa-lehma', nimi: 'Kissa-lehmä', ohje: 'Pyöristä ja notkista selkää vuorotellen hengityksen tahdissa.', kuvat: ['kissa', 'lehma'], alueet: { selka: 3, hartiat: 3, rinta: 2.5, kyljet: 2, alaselka: 1.5 } },
  { id: 'tuulilasinpyyhkijat', nimi: 'Tuulilasinpyyhkijät', ohje: 'Laske polvia rauhallisesti vuorotellen kummallekin puolelle.', kuvat: ['tuulilasinpyyhkijat', 'peili'], alueet: { lonkat: 3, etu: 3, koukku: 3, kyljet: 3, alaselka: 1.5, selka: 1, jalat: 1 } },
  { id: 'lonkkien-availu', nimi: 'Lonkkien availu istuen', ohje: 'Pidä jalat suorina. Vie isovarpaat ensin yhteen ja käännä ne sitten osoittamaan sivuille.', kuvat: ['lonkkien-availu', 'lonkkien-availu-auki'], alueet: { lonkat: 3, taka: 2, jalat: 2, etu: 1.5, koukku: 1.5 } },
  { id: 'heijaus', nimi: 'Heijaus vatsamakuulla', ohje: 'Keinuta lantiota pehmeästi puolelta toiselle.', kuvat: ['heijaus'], alueet: { alaselka: 3, rinta: 2, etu: 2, koukku: 2, selka: 1.5, jalat: 1 } },
  { id: 'palauttava', nimi: 'Palauttava asento', ohje: 'Anna polvien nojata toisiinsa ja alaselän levätä alustaa vasten.', kuvat: ['palauttava'], alueet: { taka: 3, jalat: 3, alaselka: 2.5, rinta: 2, hartiat: 1.5, selka: 1.5, lonkat: 1 } }
];
