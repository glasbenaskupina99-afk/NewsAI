// Vsa vsebina na enem mestu. Vsaka trditev ima vir; ob spremembi predpisov popravite tukaj in v logika.js (Z).
import * as L from "./logika.js";
const { Z, evri, kratko } = L;

export const PREVERJENO = "2026-12-22";

const GOV = "https://www.gov.si";
const V = {
  zimski: { ime: "gov.si: Zimski regres, obveznosti in pravice", url: GOV + "/novice/2025-12-23-zimski-regres-obveznosti-delodajalcev-in-pravice-delavcev/" },
  regres: { ime: "gov.si: Rok za izplačilo regresa 2026", url: GOV + "/novice/2026-07-01-1-julij-je-skrajni-rok-za-izplacilo-regresa-za-letni-dopust" },
  dopust: { ime: "Ministrstvo za delo: Letni dopust in regres 2026 (docx)", url: GOV + "/assets/ministrstva/MDDSZ/Delovna-razmerja/Regres-in-letni-dopust-2026.docx" },
  vdc: { ime: "gov.si: Vloge za olajšavo le še elektronsko", url: GOV + "/novice/2026-12-08-po-novem-vloge-za-olajsavo-za-vzdrzevane-druzinske-clane-le-elektronsko-nic-vec-na-papirju/" },
  donacija: { ime: "gov.si: Namenitev dela dohodnine", url: GOV + "/novice/2026-12-03-financni-petek-namenitev-dela-dohodnine/" },
  rojstvo: { ime: "gov.si: Pravice ob rojstvu otroka", url: GOV + "/teme/pravice-ob-rojstvu-otroka/" },
  rojstvoRoki: { ime: "gov.si: Knjižica o pravicah ob rojstvu (pdf)", url: GOV + "/assets/ministrstva/MDDSZ/druzina/Pravice-ob-rojstvu-otroka/Publikacija-o-pravicah-ob-rojstvu-otroka.pdf" },
  trgDela: { ime: "gov.si: Novosti zakona o urejanju trga dela", url: GOV + "/novice/2025-06-23-novosti-novele-zakona-o-urejanju-trga-dela/" },
  dodatek: { ime: "gov.si: Otroški dodatek", url: GOV + "/teme/otroski-dodatek/" },
  vrtec: { ime: "gov.si: Znižano plačilo vrtca", url: GOV + "/teme/znizano-placilo-vrtca/" },
  velika: { ime: "gov.si: Pravice velikih družin", url: GOV + "/teme/pravice-velikih-druzin/" },
  vodnik: { ime: "Vodnik po socialnih pravicah 2026 (pdf)", url: GOV + "/assets/ministrstva/MDDSZ/sociala/Vodnik-po-socialnih-pravicah_2026.pdf" },
  stipendija: { ime: "gov.si: Državna štipendija", url: GOV + "/teme/drzavna-stipendija/" },
  zois: { ime: "gov.si: Zoisova štipendija", url: GOV + "/teme/zoisova-stipendija/" },
  dsp: { ime: "gov.si: Denarna socialna pomoč", url: GOV + "/teme/denarna-socialna-pomoc/" },
  vd: { ime: "gov.si: Varstveni dodatek", url: GOV + "/teme/varstveni-dodatek/" },
  najemnina: { ime: "gov.si: Subvencija najemnine", url: GOV + "/teme/subvencija-najemnine/" },
  bpp: { ime: "e-Pravosodje: Pravna pomoč v Sloveniji", url: "https://e-justice.europa.eu/topics/taking-legal-action/legal-aid/si_sl" },
  zimskiUp: { ime: "gov.si: Pokojninska reforma, ugodnosti v letu 2026", url: GOV + "/novice/2025-11-14-pokojninska-reforma-ugodnosti-ki-bodo-zacele-veljati-ze-v-letu-2026/" },
  vdovska: { ime: "gov.si: Rok za zagotovljeno vdovsko pokojnino", url: GOV + "/novice/2024-12-13-rok-za-vlozitev-vloge-za-zagotovljeno-vdovsko-pokojnino-podaljsan-za-dve-leti/" },
  vozovnica: { ime: "gov.si: Subvencionirana vozovnica", url: GOV + "/zbirke/storitve/vloga-za-izdajo-brezplacne-vozovnice-javnega-medkrajevnega-potniskega-prometa/" },
  oskrba: { ime: "gov.si: Uveljavljanje dolgotrajne oskrbe", url: GOV + "/teme/dolgotrajna-oskrba/" },
  oskrbaDenar: { ime: "ZZZS: Denarni prejemek", url: "https://www.zzzs.si/obvezno-zavarovanje-za-dolgotrajno-oskrbo/aktivnosti-uvedbe-dolgotrajne-oskrbe/denarni-prejemek/" },
  rtv: { ime: "RTV Slovenija: RTV-prispevek", url: "https://www.rtvslo.si/rtv/rtv-prispevek" },
  zzzs: { ime: "ZZZS: Pravice iz obveznega zavarovanja (pdf)", url: "https://www.zzzs.si/fileadmin/user_upload/dokumenti/novice/2025/pravice_iz_ozz_-_januar_2025.pdf" },
  bolniska: { ime: "ZZZS: Novosti pri bolniški, 27. 5. 2026 (pdf)", url: "https://www.zzzs.si/fileadmin/user_upload/dokumenti/tiskovne_konference/2026/pr_novela_pravil_ozz_27.5.2026_koncna.pdf" },
  nusz: { ime: "FURS: Sem lastnik ali uporabnik nepremičnine", url: "https://www.fu.gov.si/zivljenjski_dogodki_prebivalci/sem_lastnik_ali_uporabnik_nepremicnine/" },
  let: { ime: "Tvoja Evropa: Pravice letalskih potnikov", url: "https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_sl.htm" },
  potrosnik: { ime: "Ministrstvo: Uveljavljanje potrošnikovih pravic (docx)", url: GOV + "/assets/ministrstva/MGTS/Dokumenti/DNT/varstvo-potrosnikov/vprasanja-varstvo-potrosnikov/Koristne-informacije-pri-uveljavljanju-potrosnikovih-pravic.docx" },
  zup: { ime: "gov.si: Novela zakona o splošnem upravnem postopku", url: GOV + "/novice/2025-10-23-novela-zakona-o-splosnem-upravnem-postopku-bo-omogocila-ucinkovitejse-in-hitrejse-upravne-postopke/" },
  zupNovo: { ime: "gov.si: Upravni postopek, vročanje od 7. 2. 2027", url: GOV + "/teme/upravni-postopek/" },
  dohodnina: { ime: "FURS: Informativni izračuni za 2025, drugi sveženj (docx)", url: GOV + "/assets/organi-v-sestavi/FURS/Novice-2026/Sporocilo-za-javnost-o-drugem-sveznju-informativnih-izracunov-dohodnine-za-leto-2025.docx" },
  napoved: { ime: "gov.si: Vložitev napovedi za odmero dohodnine", url: GOV + "/novice/2026-06-30-vlozitev-napovedi-za-odmero-dohodnine-za-leto-2025/" },
  prebivalisce: { ime: "gov.si: Prebivališče", url: GOV + "/teme/prebivalisce/" },
  pogrebnina: { ime: "gov.si: Vloga za pogrebnino in posmrtnino (pdf)", url: GOV + "/assets/ministrstva/MDDSZ/vloge/obrazci/Vloga-za-pogrebnino-in-posmrtnino.pdf" },
  zp1: { ime: "PISRS: Zakon o prekrških, 57.c in 60. člen", url: "https://pisrs.si/pregledPredpisa?id=ZAKO2537" },
  zpp: { ime: "PISRS: Zakon o pravdnem postopku", url: "https://pisrs.si/pregledPredpisa?id=ZAKO1212" },
  ziz: { ime: "PISRS: Zakon o izvršbi in zavarovanju", url: "https://pisrs.si/pregledPredpisa?id=ZAKO1008" },
  zutd: { ime: "Zavod za zaposlovanje: Denarno nadomestilo", url: "https://www.ess.gov.si/iskalci-zaposlitve/koraki-ob-izgubi-zaposlitve/denarno-nadomestilo/" },
  zutdPrijava: { ime: "Zavod za zaposlovanje: Prijava v evidenco", url: "https://www.ess.gov.si/iskalci-zaposlitve/koraki-ob-izgubi-zaposlitve/prijava-v-evidenco/" },
  fursPritozba: { ime: "FURS: Pritožba", url: "https://www.fu.gov.si/poslovni_dogodki_podjetja/pritozba/" },
  letniDodatek: { ime: "ZPIZ: Letni dodatek 2026", url: "https://www.zpiz.si/cms/?ids=content2019&inf=1199" },
  zpizVdovska: { ime: "ZPIZ: Od kdaj se pokojnina izplačuje", url: "https://www.zpiz.si/cms/?ids=content2019&inf=1208" },
};
export const VIRI = V;

// ---------- vprašalnik ----------
export const STATUSI = [["sluzba", "V službi"], ["sp", "Na svojem (s. p.)"], ["brez", "Brez službe"], ["sola", "V šoli ali na faksu"], ["pokoj", "V pokoju"]];
export const OKOLISCINE = [
  ["dojencek", "Dojenček je na poti ali mlajši od 60 dni"],
  ["skrb", "Bližnji ali jaz potrebuje vsakodnevno pomoč"],
  ["invalidnost", "Imam invalidnost"],
  ["vdova", "Zakonec mi je umrl, prejemam svojo pokojnino"],
  ["novo", "Zadnjih 5 let živim v novem stanovanju ali hiši"],
  ["let", "Let je zamujal vsaj 3 ure ali odpadel"],
  ["nakup", "Kupljena stvar ne deluje, kot bi morala"],
  ["zdravnik", "K zdravniku se vozim v drug kraj"],
];
const OSNOVA = {
  sluzba: false, sp: false, brez: false, sola: false, pokoj: false, starost: 40, odrasli: 1, zaposleni: 1,
  predsolski: 0, os: 0, ss: 0, eno: false, neto: 1500, dom: "lastno", najemnina: 0, km: 60, voznje: 2,
  dojencek: false, skrb: false, invalidnost: false, vdova: false, novo: false, let: false, nakup: false, zdravnik: false,
};
export const PRIMERI = [
  ["druzina", "Družina z dvema otrokoma", { sluzba: true, starost: 38, odrasli: 2, zaposleni: 2, predsolski: 1, os: 1, neto: 2800 }],
  ["sam", "Zaposlena, sama, v najemu", { sluzba: true, starost: 31, neto: 1250, dom: "najem", najemnina: 480 }],
  ["student", "Študentka pri starših", { sola: true, starost: 21, odrasli: 3, zaposleni: 2, os: 1, neto: 2700 }],
  ["upokojenec", "Upokojenec, živi sam", { pokoj: true, starost: 74, zaposleni: 0, neto: 690, zdravnik: true, skrb: true }],
  ["iscem", "Mama samohranilka, brez službe", { brez: true, starost: 34, zaposleni: 0, predsolski: 1, os: 1, eno: true, neto: 900, dom: "najem", najemnina: 420 }],
].map(([id, ime, p]) => [id, ime, { ...OSNOVA, ...p }]);

/** Izpeljane vrednosti, ki jih potrebuje več pravic. */
export function izpelji(p) {
  const otroci = p.predsolski + p.os + p.ss;
  const osebe = p.odrasli + otroci;
  const gospodinjstvo = { odrasli: p.odrasli, zaposleni: Math.min(p.zaposleni, p.odrasli), otroci, enostarsevska: p.eno };
  const naOsebo = p.neto / osebe;
  const dsp = Math.max(0, L.minimalniDohodek(gospodinjstvo) - p.neto);
  const cenzusVD = p.odrasli === 1 ? Z.cenzusVD : Z.cenzusVDpar;
  const najvecVD = p.odrasli === 1 ? Z.cenzusVD - Z.minDohodek : Z.cenzusVDpar - Z.minDohodekPar;
  const vd = p.pokoj && p.odrasli <= 2 && !otroci ? Math.max(0, Math.min(najvecVD, cenzusVD - p.neto)) : 0;
  return { ...p, otroci, osebe, naOsebo, gospodinjstvo, dsp, vd, cenzusVD, razred: L.razred(naOsebo) };
}

// ---------- roki ----------
const letni = (mmdd) => (t) => { const l = +t.slice(0, 4), d = `${l}-${mmdd}`; return { datum: d >= t ? d : `${l + 1}-${mmdd}` }; };
const kadarkoli = (opis) => () => ({ opis });
const mesecno = (n) => evri(n) + " na mesec";

// ---------- pravice ----------
// znesek: { letno | enkrat: število, opis }  ali  { besedilo, opis }
// gotovo: pogoj izhaja neposredno iz odgovorov; sicer "Preverite"
export const PRAVICE = [
  {
    id: "zimski-regres", ime: "Zimski regres", pogoj: (p) => p.sluzba, gotovo: true,
    znesek: () => ({ letno: Z.minPlaca / 2, opis: "polovica minimalne plače, brez davka in prispevkov" }),
    rok: (t) => {
      const l = +t.slice(0, 4), md = t.slice(5);
      if (md > "12-18") return { datum: `${l}-12-18`, opis: "Če ga še niste dobili, pošljite zahtevo." };
      if (md < "04-01") return { datum: `${l - 1}-12-18`, opis: "Če ga še niste dobili, pošljite zahtevo." };
      return { datum: `${l}-12-18` };
    },
    povzetek: "Pravica vsakega delavca od leta 2025. Izplačan mora biti v denarju.",
    podrobno: ["Če ste bili zaposleni le del leta ali delate krajši delovni čas, dobite sorazmerni del.", "Kasnejše izplačilo, najdlje do 31. marca, je mogoče le pri nelikvidnosti in če to dovoli kolektivna pogodba dejavnosti.", "Delodajalec ga ne sme pogojevati, zmanjšati ali zahtevati nazaj."],
    koraki: ["Preverite plačilno listo za november in bančni račun.", "Če ga ni, delodajalcu pošljite pisno zahtevo.", "Če ne plača, prijavite Inšpektoratu za delo."],
    vir: V.zimski, dopis: "zimski",
  },
  {
    id: "regres", ime: "Regres za letni dopust", pogoj: (p) => p.sluzba, gotovo: true,
    znesek: () => ({ letno: Z.minPlaca, opis: "najmanj toliko za polno zaposlitev v letu 2026" }), rok: letni("07-01"),
    povzetek: "Najmanj v višini minimalne plače, izplačan do 1. julija.",
    podrobno: ["Če niste bili zaposleni celo leto, vam pripada sorazmerni del.", "Do 1. novembra se lahko zamakne samo ob nelikvidnosti in če to dovoli kolektivna pogodba dejavnosti.", "Za neizplačilo je delodajalcu zagrožena globa od 3.000 do 20.000 evrov."],
    koraki: ["Preverite julijsko izplačilo.", "Če regresa ni, pošljite pisno zahtevo.", "Nato prijava Inšpektoratu za delo."],
    vir: V.regres, dopis: "regres",
  },
  {
    id: "dopust", ime: "Letni dopust z dodatnimi dnevi", pogoj: (p) => p.sluzba, gotovo: true,
    znesek: (p) => ({ besedilo: `${L.dopust({ starost: p.starost, otroci15: p.predsolski + p.os, invalidnost: p.invalidnost })} dni`, opis: "zakonski minimum pri petdnevnem tednu" }),
    rok: (t) => (t.slice(5) > "06-30" ? { datum: t.slice(0, 4) + "-12-31", opis: "Do konca leta izrabite vsaj dva tedna." } : { datum: t.slice(0, 4) + "-06-30", opis: "Do takrat izrabite lanski dopust." }),
    povzetek: "Štirje tedni so le začetek. Za vsakega otroka do 15 let dobite dan več, za starejše delavce in invalide so trije dodatni dnevi.",
    podrobno: ["Dva tedna morate izrabiti v tekočem letu, preostanek lahko v dogovoru z delodajalcem prenesete do 30. junija.", "Če dopusta zaradi bolezni ali starševskega dopusta niste mogli izrabiti, ga lahko do 31. marca leta, ki sledi letu prenosa.", "Kolektivna pogodba pogosto daje še več."],
    koraki: ["Poglejte obvestilo o odmeri dopusta.", "Primerjajte število dni z zgornjim izračunom.", "Če manjkajo dnevi za otroke, to sporočite kadrovski službi."], vir: V.dopust,
  },
  {
    id: "olajsava", ime: "Davčna olajšava za otroke", pogoj: (p) => p.otroci > 0 && (p.sluzba || p.sp), gotovo: true,
    znesek: (p) => {
      const o = L.olajsavaZaOtroke(p.otroci);
      return { letno: L.prihranekOlajsave(p.neto / Math.max(1, p.zaposleni), o), opis: `toliko manj davka, olajšava je ${evri(o)}` };
    },
    rok: letni("02-15"),
    povzetek: "Nov rok je 15. februar, prej je bil 5. februar. Vloga gre samo še prek eDavkov, papirnate ni več.",
    podrobno: ["Če jo delodajalec upošteva že vsak mesec pri plači, za letno odmero ni treba vložiti ničesar, razen če želite kaj spremeniti.", "Starša si jo lahko razdelita. V eDavkih je testni izračun, ki pokaže, komu se bolj splača.", "Če rok zamudite, jo lahko uveljavljate še v ugovoru zoper informativni izračun."],
    koraki: ["Uredite si dostop do eDavkov ali mobilne aplikacije.", "Oddajte vlogo za vzdrževane družinske člane.", "Potrdite e-naslov za eVročanje, ker bo izračun prišel tja."], vir: V.vdc,
  },
  {
    id: "donacija", ime: "1 % dohodnine društvu po vaši izbiri", pogoj: (p) => p.sluzba || p.sp || p.pokoj, gotovo: true,
    znesek: () => ({ besedilo: "1 % davka", opis: "vas ne stane nič, denar sicer ostane v proračunu" }), rok: letni("12-31"),
    povzetek: "Gasilci, šolski sklad, zavetišče ali društvo dobijo del davka, ki ste ga že plačali.",
    podrobno: ["Izberete lahko več prejemnikov, skupaj do 1 %. Šolski sklad ali sklad vrtca lahko dobi največ 0,3 %.", "Izbira velja, dokler je ne spremenite.", "Na vaše vračilo ali doplačilo dohodnine ne vpliva."],
    koraki: ["Odprite eDavke ali mobilno aplikacijo.", "Izberite prejemnika in odstotek.", "Oddajte do 31. decembra, da velja za to leto."], vir: V.donacija,
  },
  {
    id: "krajsi-cas", ime: "Krajši delovnik zaradi otroka", pogoj: (p) => p.sluzba && p.predsolski > 0,
    znesek: () => ({ besedilo: "Prispevki", opis: "država vam jih plača do polnega delovnega časa" }), rok: kadarkoli("Vloga najpozneje 30 dni po začetku krajšega dela."),
    povzetek: "Do otrokovega tretjega leta, pri dveh otrocih pa do osmega leta starosti mlajšega.",
    podrobno: ["Plačo dobite za dejansko delo, za pokojnino in druga zavarovanja pa ste zavarovani, kot da delate polno.", "Izrabita jo lahko oba starša hkrati, vendar skupaj največ za 20 ur na teden."],
    koraki: ["Dogovorite se z delodajalcem.", "Vlogo oddajte na centru za socialno delo."], vir: V.rojstvoRoki,
  },
  {
    id: "80-90-100", ime: "Delo 80/90/100 pred upokojitvijo", pogoj: (p) => p.sluzba && p.starost >= 57,
    znesek: () => ({ besedilo: "80 % dela", opis: "za 90 % plače in 100 % prispevkov" }), rok: kadarkoli("V dogovoru z delodajalcem."),
    povzetek: "Možnost od januarja 2026 za delavce, ki letos dopolnijo 58 let ali imajo 35 let pokojninske dobe.",
    podrobno: ["Potrebno je soglasje delodajalca.", "Nadur vam v tem času ne smejo odrediti."], koraki: ["Delodajalcu predlagajte aneks k pogodbi."], vir: V.trgDela,
  },
  {
    id: "otroski-dodatek", ime: "Otroški dodatek", pogoj: (p) => p.otroci > 0 && p.razred < 9, gotovo: true,
    znesek: (p) => { const m = L.otroskiDodatek(p.naOsebo, p.predsolski + p.os, p.ss, p.eno); return { letno: 12 * m, opis: `${evri(m, 2)} na mesec, ${p.razred}. dohodkovni razred` }; },
    rok: kadarkoli("Čim prej: pravica teče od meseca po oddaji vloge."),
    povzetek: "Do 1.328,28 evra neto na družinskega člana. Meja je višja, kot si večina misli.",
    podrobno: ["Dva starša z dvema otrokoma ste do dodatka upravičeni pri skupnem neto dohodku do približno 5.313 evrov na mesec.", "Za enostarševske družine je dodatek 30 % višji.", "Center upošteva obdavčljive dohodke in premoženje iz uradnih evidenc, zato se lahko dejanski razred razlikuje."],
    koraki: ["Oddajte enotno vlogo za pravice iz javnih sredstev na centru za socialno delo ali na eUpravi.", "Z isto vlogo označite še vrtec in štipendijo."], vir: V.dodatek,
  },
  {
    id: "vrtec", ime: "Nižje plačilo vrtca", pogoj: (p) => p.predsolski > 0 && (p.razred < 9 || p.predsolski > 1 || p.otroci > 2), gotovo: true,
    znesek: (p) => ({ besedilo: `${L.vrtecOdstotek(p.naOsebo)} % cene`, opis: "namesto najvišjih 77 %, če vloge ne oddate" }), rok: kadarkoli("Pred vpisom ali kadarkoli med letom."),
    povzetek: "Brez vloge vam vrtec samodejno zaračuna najvišji razred.",
    podrobno: ["Če sta v vrtcu dva otroka hkrati, je mlajši brezplačen.", "Za tretjega in vsakega naslednjega otroka iz iste družine je vrtec brezplačen, tudi če starejša ne hodita več v vrtec."],
    koraki: ["Na enotni vlogi pri centru za socialno delo označite znižano plačilo vrtca."], vir: V.vrtec,
  },
  {
    id: "velika-druzina", ime: "Dodatek za veliko družino", pogoj: (p) => p.otroci >= 3, gotovo: true,
    znesek: (p) => ({ letno: p.otroci > 3 ? Z.velika4 : Z.velika3, opis: "enkrat na leto, ne glede na dohodek" }), rok: letni("12-31"),
    povzetek: "Trije otroci ali več, do 18 let oziroma do 26 let, če se šolajo.",
    podrobno: ["Če prejemate otroški dodatek ali državno štipendijo, ga dobite samodejno.", "Če ju ne prejemate, morate prvič vložiti vlogo.", "Ob rojstvu tretjega ali četrtega otroka oddajte vlogo do konca istega leta."],
    koraki: ["Vloga na centru za socialno delo po stalnem prebivališču."], vir: V.velika,
  },
  {
    id: "velika-avto", ime: "Cenejša letna dajatev in vinjeta za kombi", pogoj: (p) => p.otroci >= 4,
    znesek: () => ({ besedilo: "50 %", opis: "nižja letna dajatev za vozilo" }), rok: kadarkoli("Ob podaljšanju registracije."),
    povzetek: "Za družine s štirimi ali več otroki do 18 let.",
    podrobno: ["Če zaradi velikosti družine vozite vozilo razreda 2B, vam povrnejo razliko do cene vinjete 2A."], koraki: ["Dajatev uredite ob registraciji.", "Povračilo za vinjeto na centru za socialno delo."], vir: V.velika,
  },
  {
    id: "pomoc-rojstvo", ime: "Pomoč ob rojstvu otroka", pogoj: (p) => p.dojencek, gotovo: true,
    znesek: () => ({ enkrat: Z.rojstvo, opis: "za vsakega novorojenčka, ne glede na dohodek" }), rok: kadarkoli("Najpozneje 60 dni po rojstvu."),
    povzetek: "Po 60 dneh pravica ugasne.", podrobno: ["Vlogo lahko oddate že 60 dni pred predvidenim porodom."], koraki: ["Označite jo na vlogi za materinski dopust ali starševski dodatek."], vir: V.rojstvoRoki,
  },
  {
    id: "ocetovski", ime: "Očetovski in starševski dopust", pogoj: (p) => p.dojencek && (p.sluzba || p.sp), gotovo: true,
    znesek: () => ({ besedilo: "75 dni", opis: "samo za očeta: 15 očetovskega in 60 neprenosljivega" }), rok: kadarkoli("15 dni do otrokovega 3. meseca, 60 dni do 8. leta."),
    povzetek: "Nadomestilo je 100 % osnove. Neizrabljenih 60 dni ne more prevzeti drugi starš.",
    podrobno: ["Vsak starš ima 160 dni starševskega dopusta, 100 jih lahko prenese na drugega.", "Najvišje nadomestilo je 2,5-kratnik povprečne plače."], koraki: ["Vlogo za očetovski dopust oddajte takoj po rojstvu, ker velja od dneva vloge."], vir: V.rojstvo,
  },
  {
    id: "starsevski-dodatek", ime: "Starševski dodatek", pogoj: (p) => p.dojencek && !p.sluzba && !p.sp,
    znesek: () => ({ letno: 12 * Z.minDohodek, opis: mesecno(Z.minDohodek) + ", 365 dni od rojstva" }), rok: kadarkoli("Najpozneje 30 dni po rojstvu, da velja od rojstva."),
    povzetek: "Za mame, ki niso zavarovane za starševsko varstvo: študentke in brezposelne.", podrobno: ["Po 77 dneh lahko pravico prevzame oče.", "V tem času ste vključeni v pokojninsko zavarovanje."], koraki: ["Vloga na centru za socialno delo ali na eUpravi."], vir: V.rojstvo,
  },
  {
    id: "prehrana", ime: "Brezplačna malica ali kosilo v šoli",
    pogoj: (p) => (p.os > 0 && p.naOsebo <= Z.prehrana.malicaOS) || (p.ss > 0 && p.naOsebo <= Z.prehrana.malicaSS), gotovo: true,
    znesek: (p) => ({ besedilo: p.os && p.naOsebo <= Z.prehrana.kosilo100 ? "Malica in kosilo" : p.os && p.naOsebo <= Z.prehrana.malicaOS ? "Malica in ½ kosila" : "Do cele malice", opis: "subvencija glede na dohodek na osebo" }),
    rok: kadarkoli("Velja z odločbo o otroškem dodatku."),
    povzetek: "Če imate odločbo o otroškem dodatku ali štipendiji, šola znižanje upošteva sama.",
    podrobno: ["Osnovna šola: brezplačna malica do 711,12 evra na osebo, brezplačno kosilo do 563,50 evra, polovično do 711,12 evra.", "Srednja šola: subvencija malice od 40 do 100 % do 858,67 evra na osebo."], koraki: ["Preverite šolsko položnico.", "Če znižanja ni, vložite vlogo na centru za socialno delo."], vir: V.vodnik,
  },
  {
    id: "stipendija", ime: "Državna štipendija", pogoj: (p) => (p.sola || p.ss > 0) && p.naOsebo <= 1328.28, gotovo: true,
    znesek: (p) => {
      const m = (p.sola ? L.stipendija(p.naOsebo, p.starost >= 18) : 0) + p.ss * L.stipendija(p.naOsebo, false);
      return { letno: 12 * m, opis: `${evri(m, 2)} na mesec, brez dodatkov` };
    },
    rok: (t) => ({ ...letni(t.slice(5) > "08-31" && t.slice(5) <= "09-30" ? "09-30" : "08-31")(t), opis: "Dijaki vlogo oddajo avgusta, študenti septembra." }),
    povzetek: "Štipendija teče od meseca po oddaji vloge, zato vsak mesec odlašanja stane.",
    podrobno: ["Dodatek za bivanje je 103,36 evra, za uspeh od 21,97 do 51,69 evra na mesec.", "Študentsko delo, ki na mesec ne presega bruto minimalne plače, se ne upošteva.", "Hkrati lahko prejemate tudi Zoisovo štipendijo."],
    koraki: ["Oddajte vlogo na centru za socialno delo ali na eUpravi.", "Za dodatek za uspeh pošljite spričevalo ali izpis ocen."], vir: V.stipendija,
  },
  {
    id: "zois", ime: "Zoisova štipendija", pogoj: (p) => p.sola || p.ss > 0,
    znesek: (p) => ({ besedilo: p.sola && p.starost >= 19 ? "180,88 €" : "155,04 €", opis: "na mesec, ne glede na dohodek" }), rok: kadarkoli("Razpis je objavljen do konca junija."),
    povzetek: "Za odličen uspeh in vsaj en izjemen dosežek: tekmovanje, raziskava, umetnost.",
    podrobno: ["Dodatek za bivanje je 103,36 evra na mesec."], koraki: ["Junija spremljajte razpis na srips-rs.si.", "Zberite dokazila o dosežkih."], vir: V.zois,
  },
  {
    id: "dsp", ime: "Denarna socialna pomoč", pogoj: (p) => p.dsp > 15 && !p.sola,
    znesek: (p) => ({ letno: 12 * p.dsp, opis: `približno ${mesecno(p.dsp)}` }), rok: kadarkoli("Kadarkoli. Velja od meseca po vlogi."),
    povzetek: "Pokrije razliko med vašim dohodkom in minimalnim dohodkom. Upravičeni ste lahko tudi, če delate.",
    podrobno: ["Center upošteva tudi prihranke in premoženje, zato je znesek okviren.", "Z vlogo lahko zaprosite tudi za plačilo zdravstvenega prispevka."], koraki: ["Oglasite se na centru za socialno delo. Pri vlogi vam morajo pomagati."], vir: V.dsp,
  },
  {
    id: "izredna", ime: "Izredna denarna pomoč", pogoj: (p) => p.naOsebo < 860,
    znesek: (p) => ({ besedilo: "do " + evri(L.minimalniDohodek(p.gospodinjstvo, false)), opis: "za kurjavo, poračun elektrike, pralni stroj" }), rok: kadarkoli("Preden nastane dolg."),
    povzetek: "Dobite jo lahko tudi, če ste nad mejo za redno socialno pomoč.",
    podrobno: ["V enem letu največ dvakratnik mesečnega zneska, ob poplavi ali drugi nesreči trikratnik.", "Za poplačilo starih dolgov se praviloma ne dodeli, zato ne čakajte."], koraki: ["Vloga na centru za socialno delo, priložite predračun ali račun."], vir: V.vodnik,
  },
  {
    id: "varstveni", ime: "Varstveni dodatek", pogoj: (p) => p.vd > 0,
    znesek: (p) => ({ letno: 12 * p.vd, opis: `približno ${mesecno(p.vd)}` }), rok: kadarkoli("Kadarkoli. Po prvi vlogi se podaljšuje samodejno."),
    povzetek: "Od januarja 2026 otroci zanj ne odgovarjajo več. Država ne preverja, ali bi vas morali preživljati.",
    podrobno: [`Meja za samsko osebo je ${evri(Z.cenzusVD, 2)}, za par upokojencev ${evri(Z.cenzusVDpar, 2)} na mesec.`, "Po novem ga lahko dobijo upokojenci tudi pred 65. letom.", "Prihranki in izročilne pogodbe lahko znesek zmanjšajo."],
    koraki: ["Vloga na centru za socialno delo.", "Hkrati uredite oprostitev RTV-prispevka."], vir: V.vd,
  },
  {
    id: "najemnina", ime: "Subvencija najemnine", pogoj: (p) => p.dom === "najem" && p.sub > 10,
    znesek: (p) => ({ letno: 12 * p.sub, opis: `do ${mesecno(p.sub)}, če je priznana cela najemnina` }), rok: kadarkoli("Kadarkoli. Velja od meseca po vlogi."),
    povzetek: "Velja tudi za tržni najem. Najemodajalca vam o tem ni treba obvestiti.",
    podrobno: ["Priznana najemnina je omejena glede na kraj in velikost stanovanja, zato bo dejanski znesek lahko nižji.", "Pokrije največ 85 % priznane najemnine."], koraki: ["Na center za socialno delo prinesite kopijo najemne pogodbe."], vir: V.najemnina,
  },
  {
    id: "bpp", ime: "Brezplačna pravna pomoč", pogoj: (p) => p.naOsebo <= 2 * Z.minDohodek,
    znesek: () => ({ besedilo: "Odvetnik", opis: "brezplačen nasvet ali zastopanje na sodišču" }), rok: kadarkoli("Pred začetkom postopka."),
    povzetek: `Če dohodek na osebo ne presega ${evri(2 * Z.minDohodek, 2)} na mesec.`,
    podrobno: ["Stanovanje, v katerem živite, se pri premoženju ne šteje."], koraki: ["Vloga na okrožnem sodišču po stalnem prebivališču."], vir: V.bpp,
  },
  {
    id: "letni-dodatek", ime: "Letni dodatek k pokojnini", pogoj: (p) => p.pokoj, gotovo: true, samodejno: true,
    znesek: (p) => ({ letno: L.letniDodatek(p.neto / p.odrasli), opis: "»regres« za upokojence, znesek iz leta 2026" }), rok: letni("06-30"),
    povzetek: "Izplačan je skupaj z junijsko pokojnino, od 160 do 470 evrov glede na njeno višino. Vloge ni.",
    podrobno: ["Kdor ima pokojnino do 710 evrov, dobi 470 evrov, nad 1.210 evrov pa 160.", "Če prejemate še tujo pokojnino, morate ZPIZ do 30. aprila sporočiti njeno višino."], koraki: ["Preverite bančni izpisek z dne 30. junija."], vir: V.letniDodatek,
  },
  {
    id: "zimski-dodatek", ime: "Zimski dodatek k pokojnini", pogoj: (p) => p.pokoj, gotovo: true, samodejno: true,
    znesek: () => ({ letno: Z.zimskiUpokojenci, opis: "bruto, izplačan skupaj z novembrsko pokojnino" }), rok: letni("11-30"),
    povzetek: "Vloge ni. Preverite le, ali je prispel.", podrobno: ["Pripada prejemnikom pokojnin in nadomestil, ki so upravičeni do letnega dodatka."], koraki: ["Preverite bančni izpisek z dne 30. novembra 2026."], vir: V.zimskiUp,
  },
  {
    id: "vdovska", ime: "Zagotovljena vdovska pokojnina", pogoj: (p) => p.vdova, velja: (t) => t <= "2026-12-31",
    znesek: () => ({ besedilo: "do " + evri(Z.zagotovljenaVdovska), opis: "lastna pokojnina in vdovski del skupaj" }), rok: () => ({ datum: "2026-12-31", opis: "Zadnji dan. Po njem pravica za obstoječe upokojence ugasne." }),
    povzetek: "Za vdove in vdovce z nizko pokojnino, ki so pogoje izpolnjevali že ob uveljavitvi zakona konec leta 2023.",
    podrobno: ["Rok je bil že enkrat podaljšan in se izteče 31. decembra 2026.", "Zneska ne ocenjujemo, ker je odvisen od obeh pokojnin."], koraki: ["Zahtevo oddajte na ZPIZ, lahko tudi prek spleta.", "Ne čakajte na vsa dokazila, najprej oddajte zahtevo."], vir: V.vdovska,
  },
  {
    id: "vozovnica", ime: "Brezplačen vlak in avtobus", pogoj: (p) => !p.sluzba && !p.sp && (p.pokoj || p.starost >= 65 || p.invalidnost), gotovo: true,
    znesek: () => ({ besedilo: "0 €", opis: "za medkrajevne in mestne vožnje po vsej državi" }), rok: kadarkoli("Kadarkoli na postaji."),
    povzetek: "Velja za vlake, medkrajevne avtobuse in mestni promet v Ljubljani, Mariboru, Kopru, Kranju, Celju in drugod.",
    podrobno: ["Kartica stane nekaj evrov, vožnje nič.", "Spremljevalec imetnika kartice ugodnosti za invalide se vozi brezplačno."], koraki: ["Z osebnim dokumentom pojdite na avtobusno ali železniško postajo.", "Vprašanja: 080 45 77."], vir: V.vozovnica,
  },
  {
    id: "oskrba", ime: "Dolgotrajna oskrba: denar ali pomoč na domu", pogoj: (p) => p.skrb,
    znesek: () => ({ besedilo: `${Z.oskrba[0]}–${Z.oskrba[4]} €`, opis: "na mesec, če izberete denarni prejemek" }), rok: kadarkoli("Čim prej, sledi obisk na domu."),
    povzetek: "Izbirate med oskrbo na domu, dnevno oskrbo, domom ali denarjem. Višina je odvisna od ene od petih kategorij.",
    podrobno: [`Denarni prejemek po kategorijah: ${Z.oskrba.join(", ")} evrov na mesec.`, "Pogoj je 24 mesecev zavarovanja v zadnjih 36 mesecih.", "Hkrati ne morete prejemati dodatka za pomoč in postrežbo, zato primerjajte zneska.", "V 4. in 5. kategoriji lahko svojec postane plačan oskrbovalec družinskega člana."],
    koraki: ["Vlogo oddajte na vstopni točki centra za socialno delo.", "Svetovalec pride na dom in oceni potrebe.", "Po odločbi izberete obliko pomoči."], vir: V.oskrbaDenar,
  },
  {
    id: "rtv", ime: "Oprostitev RTV-prispevka", pogoj: (p) => p.invalidnost || p.vd > 0 || (p.dsp > 15 && !p.sola),
    znesek: () => ({ besedilo: "Brez položnice", opis: "za prejemnike socialne pomoči ali varstvenega dodatka in invalide s 100 % okvaro" }), rok: kadarkoli("Ni samodejna, zahtevati jo morate."),
    povzetek: "Upravičeni ste šele, ko imate odločbo o socialni pomoči, varstvenem dodatku ali 100-odstotni telesni okvari.", podrobno: ["Prispevek je približno 14 evrov na mesec.", "Oproščeni so tudi gluhi in invalidi z nižjo okvaro, ki prejemajo dodatek za pomoč in postrežbo.", "Nizka pokojnina ali starost sami nista dovolj."], koraki: ["RTV Slovenija pošljite vlogo in pravnomočno odločbo.", "Po vsaki novi odločbi centra vlogo oddajte znova."], vir: V.rtv,
  },
  {
    id: "potni", ime: "Povračilo poti k zdravniku", pogoj: (p) => p.zdravnik,
    znesek: (p) => {
      const n = L.potniStroski(p.km, p.voznje);
      return n > 0 ? { enkrat: n, opis: `za ${p.voznje} ${L.oblika(p.voznje, "obisk", "obiska", "obiske", "obiskov")} v istem mesecu, ${p.km} km v eno smer` } : { besedilo: "Pod pragom", opis: `v enem mesecu morate preseči ${evri(0.03 * Z.minPlaca, 2)} stroškov` };
    },
    rok: kadarkoli("Potrdilo vzemite že ob pregledu."),
    povzetek: "ZZZS povrne kilometrino do najbližjega izvajalca, če ga v vašem kraju ni.",
    podrobno: ["Kilometer je vreden 10 % cene litra 95-oktanskega bencina. Računamo z 0,15 evra.", `Od mesečnega seštevka odštejejo ${evri(0.03 * Z.minPlaca, 2)} (3 % minimalne plače), zato obiske združite v isti mesec.`, "Pri otrocih do 15 let pripada povračilo tudi spremljevalcu, ki potuje posebej."],
    koraki: ["Od zdravnika zahtevajte »Potrdilo o upravičenosti do potnih stroškov – spremstva«.", "Oddajte ga na katerikoli enoti ZZZS."], vir: V.zzzs,
  },
  {
    id: "nusz", ime: "Pet let brez nadomestila za stavbno zemljišče", pogoj: (p) => p.novo,
    znesek: () => ({ besedilo: "5 let", opis: "brez položnice za NUSZ, znesek je odvisen od občine" }), rok: kadarkoli("Čim prej. Pet let teče od vselitve."),
    povzetek: "Za kupce novih stanovanj in graditelje družinskih hiš. Občina vas nanj redko opozori.",
    podrobno: ["Velja za novo stanovanje ali novo, dozidano oziroma nadzidano hišo.", "Pogosto obrazca ni, zadošča dopis.", "Če je stanovanje večje od 160 m², so prvi lastniki deset let oproščeni še davka od premoženja. To vlogo oddate na FURS do 31. januarja."], koraki: ["Na občino pošljite vlogo.", "Priložite pogodbo in potrdilo o prijavi prebivališča."], vir: V.nusz, dopis: "nusz",
  },
  {
    id: "let", ime: "Odškodnina za zamujen let", pogoj: (p) => p.let,
    znesek: () => ({ besedilo: "250–600 €", opis: "na potnika, glede na dolžino leta" }), rok: kadarkoli("Čim prej, najprej letalski družbi."),
    povzetek: "Če ste na cilj prišli vsaj tri ure prepozno ali je let odpadel brez pravočasnega obvestila.",
    podrobno: ["Do 1.500 km 250 evrov, znotraj EU nad 1.500 km in drugod do 3.500 km 400 evrov, daljši leti 600 evrov.", "Družba ne plača, če dokaže izredne razmere, na primer nevihto.", "Zahtevek pošljete sami. Posredniki si vzamejo delež."], koraki: ["Shranite vstopni karton in potrdilo o zamudi.", "Pošljite zahtevek družbi."], vir: V.let, dopis: "let",
  },
  {
    id: "reklamacija", ime: "Dveletno jamstvo prodajalca", pogoj: (p) => p.nakup, gotovo: true,
    znesek: () => ({ besedilo: "2 leti", opis: "popravilo, menjava ali vračilo denarja" }), rok: kadarkoli("Prodajalca obvestite v 2 mesecih, ko opazite napako."),
    povzetek: "Jamstvo prodajalca je ločeno od garancije in vam daje več. Vi izberete, na kaj se sklicujete.",
    podrobno: ["Če se napaka pokaže v 30 dneh po dobavi, lahko takoj zahtevate vračilo denarja.", "Prodajalec mora napako odpraviti v 30 dneh, ob sporu pa pisno odgovoriti v 8 dneh.", "Pri rabljenem blagu velja najmanj eno leto."], koraki: ["Napako opišite in priložite fotografije ter račun.", "Zahtevek pošljite prodajalcu, ne proizvajalcu."], vir: V.potrosnik, dopis: "reklamacija",
  },
];

/** Pravice za profil, najprej tiste z najbližjim rokom, potem po vrednosti. */
export function najdi(profil, t) {
  const p = izpelji(profil);
  p.sub = L.subvencijaNajemnine(p.neto, p.najemnina, p.gospodinjstvo);
  return PRAVICE.filter((r) => r.pogoj(p) && (!r.velja || r.velja(t))).map((r) => {
    const z = r.znesek(p), rok = r.rok(t);
    const dni = rok.datum ? L.razlika(t, rok.datum) : null;
    return { ...r, z, rok, dni, vrednost: z.letno || z.enkrat || 0, nujno: dni !== null && dni <= 60 };
  }).filter((r) => r.vrednost > 0 || r.z.besedilo).sort((a, b) => (b.nujno - a.nujno) || (a.nujno ? a.dni - b.dni : b.vrednost - a.vrednost));
}

// ---------- prejeta pošta ----------
export const POSTA = [
  { id: "upravna", ime: "Odločba urada", kdo: "upravna enota, občina, center za socialno delo", zup: true, dni: 21, dejanje: "pritožbo", rodilnik: "pritožbe", kam: "Pritožbo oddate organu, ki je odločbo izdal. O njej odloča višji organ.", dopis: "pritozba", vir: V.zup, opomba: "Splošni rok je od februarja 2026 daljši: 21 dni namesto 15. Posebni zakoni ga lahko skrajšajo." },
  { id: "davcna", ime: "Odločba FURS", kdo: "finančna uprava", zup: true, dni: 15, dejanje: "pritožbo", rodilnik: "pritožbe", kam: "Pritožbo oddate finančnemu uradu, najlažje v eDavkih.", dopis: "pritozba", vir: V.fursPritozba, opomba: "Pritožba davka praviloma ne ustavi. Znesek morate plačati, razliko dobite nazaj, če uspete." },
  { id: "informativni", ime: "Informativni izračun dohodnine", kdo: "finančna uprava, marca ali maja", odprema: true, dni: 30, dejanje: "ugovor", rodilnik: "ugovora", kam: "Ugovor oddate v eDavkih.", vir: V.dohodnina, opomba: "Če v izračunu manjka dohodek ali olajšava, morate ugovarjati. Molk pomeni, da se strinjate." },
  { id: "globa", ime: "Plačilni nalog", kdo: "policija, redarstvo, inšpekcija", zup: true, dni: 8, polovica: true, dejanje: "zahtevo za sodno varstvo", rodilnik: "zahteve", kam: "Zahtevo oddate organu, ki je nalog izdal, ne sodišču.", dopis: "sodno", vir: V.zp1, opomba: "Izbirate med dvema potema: polovična globa ali sodno varstvo. Če zahtevate sodno varstvo, polovice praviloma ne morete več plačati. Pri nalogu zaradi parkiranja se pravno sredstvo imenuje ugovor, rok je enak." },
  { id: "izvrsba", ime: "Sklep o izvršbi", kdo: "okrajno sodišče", dni: 8, dejanje: "ugovor", rodilnik: "ugovora", kam: "Ugovor oddate sodišču, ki je sklep izdalo. Biti mora obrazložen.", dopis: "izvrsba", vir: V.ziz, opomba: "Tudi če dolga ne priznavate, ne čakajte. Brez obrazloženega ugovora se rubež začne." },
  { id: "tozba", ime: "Tožba", kdo: "sodišče vam jo pošlje v odgovor", dni: 30, pocitnice: true, dejanje: "odgovor na tožbo", rodilnik: "odgovora", kam: "Odgovor oddate sodišču, ki je tožbo poslalo.", vir: V.zpp, opomba: "Če ne odgovorite, lahko sodišče odloči brez vas. Preverite pravico do brezplačne pravne pomoči." },
  { id: "sodba", ime: "Sodba", kdo: "okrajno ali okrožno sodišče", dni: 30, pocitnice: true, dejanje: "pritožbo", rodilnik: "pritožbe", kam: "Pritožbo oddate sodišču, ki je sodbo izdalo.", vir: V.zpp, opomba: "Za nekatere spore veljajo krajši roki, zato preverite pravni pouk." },
  { id: "odpoved", ime: "Odpoved službe", kdo: "delodajalec", dni: 30, premik: false, fikcija: 8, dejanje: "tožbo", rodilnik: "tožbe", kam: "Tožbo oddate delovnemu sodišču.", vir: V.zutd, opomba: "Ta rok se ne podaljša, niti zaradi sodnih počitnic. Teče od vročitve odpovedi, ne od zadnjega delovnega dne." },
];

// ---------- življenjski dogodki ----------
// kdaj(d): datum roka glede na dan dogodka
export const DOGODKI = [
  {
    id: "rojstvo", ime: "Rojstvo otroka", vprasanje: "Datum rojstva", koraki: [
      { k: (d) => d, ime: "Očetovski dopust", o: "Vlogo oddajte takoj: pravica velja od dneva vloge.", v: V.rojstvoRoki },
      { k: (d) => L.dodaj(d, 30), ime: "Starševski dodatek", o: `Če mama ni zaposlena: ${evri(Z.minDohodek, 2)} na mesec. Ob zamudi se ne prizna od rojstva.`, v: V.rojstvoRoki },
      { k: (d) => L.dodaj(d, 47), ime: "Starševski dopust", o: "Vloga najpozneje 30 dni pred koncem materinskega dopusta. Datum je okviren, računan od predvidenega poroda.", v: V.rojstvoRoki },
      { k: (d) => L.dodaj(d, 60), ime: "Pomoč ob rojstvu", o: `${evri(Z.rojstvo, 2)} za vsakega novorojenčka. Po tem dnevu ugasne.`, v: V.rojstvoRoki },
      { k: (d) => L.dodajMesece(d, 3), ime: "Očka izrabi 15 dni", o: "Očetovski dopust je treba izrabiti do otrokovega tretjega meseca.", v: V.rojstvo },
      { k: (d) => d.slice(0, 4) + "-12-31", ime: "Velika družina", o: "Če je to vaš tretji otrok ali naslednji, vložite vlogo še v letu rojstva.", v: V.velika },
      { k: (d) => +d.slice(0, 4) + 1 + "-02-15", ime: "Davčna olajšava za otroka", o: "Vloga v eDavkih za leto rojstva. Dodajte še otroški dodatek, če ga nimate.", v: V.vdc },
    ],
  },
  {
    id: "sluzba", ime: "Izguba službe", vprasanje: "Zadnji dan zaposlitve", koraki: [
      { k: (d) => L.dodaj(d, 1), ime: "Prijava na zavodu za zaposlovanje", o: "Prijavite se čim prej, po spletu, osebno ali po pošti. Hkrati oddajte vlogo za nadomestilo.", v: V.zutdPrijava },
      { k: (d) => L.dodaj(d, 30), ime: "Vloga za denarno nadomestilo", o: `V 30 dneh po koncu zaposlitve. Prve tri mesece 80 % osnove, od ${evri(0.7 * Z.minPlaca)} do ${evri(1.3 * Z.minPlaca)} bruto. Od 31. dne naprej vsak dan zamude skrajša prejemanje.`, v: V.zutd },
      { k: () => null, ime: "Tožba zoper odpoved", o: "30 dni od dneva, ko ste odpoved prejeli. Datum izračunajte zgoraj, pri prejeti pošti.", v: V.zutd },
      { k: () => null, ime: "Zadnji obračun", o: "Preverite sorazmerni regres, sorazmerni zimski regres, neizrabljen dopust in odpravnino, če gre za poslovni razlog.", v: V.zimski },
      { k: () => null, ime: "Nižji dohodek, nove pravice", o: "Centru za socialno delo sporočite spremembo: otroški dodatek, vrtec in štipendija se lahko zvišajo.", v: V.vodnik },
    ],
  },
  {
    id: "smrt", ime: "Smrt bližnjega", vprasanje: "Datum smrti", koraki: [
      { k: () => null, najprej: true, ime: "Pogreb", o: "Smrt v bolnišnici ali domu prijavi ustanova. Pogrebna služba uredi večino papirjev, zato ji izročite osebni dokument pokojnega.", v: V.pogrebnina },
      { k: (d) => L.dodajMesece(d, 12), ime: "Pogrebnina in posmrtnina", o: `Za svojce z nizkimi dohodki: do ${evri(2 * Z.minDohodek, 2)} za stroške pogreba in ${evri(Z.minDohodek, 2)} posmrtnine. Ena vloga na centru za socialno delo, v enem letu po smrti.`, v: V.pogrebnina },
      { k: (d) => L.dodajMesece(d, 6), ime: "Vdovska ali družinska pokojnina", o: "ZPIZ jo izplača največ za šest mesecev nazaj, zato zahtevo oddajte do takrat.", v: V.zpizVdovska },
      { k: () => null, ime: "Položnice in naročnine", o: "Prenesite ali odpovejte elektriko, telefon, RTV-prispevek in zavarovanja. Ne plačujte dolgov pokojnega, dokler ni jasno, ali dediščino sprejmete.", v: V.rtv },
    ],
  },
  {
    id: "selitev", ime: "Selitev", vprasanje: "Dan vselitve", koraki: [
      { k: (d) => L.dodaj(d, 8), ime: "Prijava prebivališča", o: "V osmih dneh od naselitve, na katerikoli upravni enoti ali na eUpravi.", v: V.prebivalisce },
      { k: () => null, ime: "Oprostitev nadomestila za zemljišče", o: "Če je stanovanje novo, občini pošljite vlogo za petletno oprostitev. Teče od vselitve.", v: V.nusz },
      { k: () => null, ime: "Subvencija najemnine", o: "Če ste v najemu, preverite upravičenost na centru za socialno delo.", v: V.najemnina },
      { k: () => null, ime: "Naslov za uradno pošto", o: "Uradi pišejo na prijavljeni naslov. Če ga ne posodobite, lahko rok poteče, še preden kuverto vidite.", v: V.zupNovo },
    ],
  },
  {
    id: "bolezen", ime: "Bolniška", vprasanje: "Prvi dan bolezni", koraki: [
      { k: (d) => (L.prosto(d) ? L.naDelovnik(d) : d), ime: "Sporočite zdravniku", o: "Isti dan ali najpozneje prvi naslednji delovni dan ambulante. Kdor zamudi, bolniške praviloma ne dobi za nazaj.", v: V.bolniska },
      { k: (d) => L.dodaj(d, 2), ime: "Obvestite delodajalca", o: "Najpozneje v treh dneh po začetku bolezni, sicer lahko nadomestilo zadržijo.", v: V.bolniska },
      { k: (d) => L.dodaj(d, 3), ime: "Osebni pregled", o: "Če bolezen traja, vas mora zdravnik pregledati najpozneje četrti dan.", v: V.bolniska },
      { k: (d) => L.dodaj(d, 90), ime: "Višje nadomestilo", o: "Po 90 dneh bolniške se nadomestilo zviša za deset odstotnih točk.", v: V.zzzs },
    ],
  },
];

// ---------- koledar rokov za vse ----------
export const KOLEDAR = [
  ["2026-12-31", "1 % dohodnine", "Zadnji dan, da del davka namenite društvu.", V.donacija],
  ["2026-12-31", "Vdovska pokojnina", "Zadnji dan za zagotovljeno vdovsko pokojnino.", V.vdovska],
  ["2026-12-31", "Dva tedna dopusta", "Kar je manj kot dva tedna, se ne prenese.", V.dopust],
  ["2027-02-07", "Nova uradna kuverta", "Pismo takoj v nabiralnik, vročeno po 7 dneh.", V.zupNovo],
  ["2027-02-15", "Olajšava za otroke", "Nov rok, samo še prek eDavkov.", V.vdc],
  ["2027-06-30", "Lanski dopust", "Do takrat izrabite preneseni dopust.", V.dopust],
  ["2027-06-30", "Letni dodatek", "Upokojenci ga dobijo z junijsko pokojnino.", V.letniDodatek],
  ["2027-07-01", "Regres", "Zadnji dan za izplačilo regresa.", V.regres],
  ["2027-07-31", "Napoved dohodnine", "Če do takrat niste dobili izračuna, jo oddate sami.", V.napoved],
  ["2027-08-31", "Štipendija za dijake", "Prva vloga za državno štipendijo.", V.stipendija],
  ["2027-09-30", "Štipendija za študente", "Prva vloga za državno štipendijo.", V.stipendija],
  ["2027-12-18", "Zimski regres", "Najpozneje takrat mora biti na računu.", V.zimski],
];

// ---------- dopisi ----------
const _ = (x, n = 14) => (x && String(x).trim()) || "_".repeat(n);
const D = (x) => (L.veljaven(x) ? kratko(x) : "__. __. ____");
const DELO = [["prejemnik", "Delodajalec"], ["prejemnikNaslov", "Naslov delodajalca"]];
const ORGAN = [["prejemnik", "Organ, ki je pisal"], ["prejemnikNaslov", "Naslov organa"], ["stevilka", "Številka zadeve"], ["izdano", "Datum dokumenta", "date"], ["vroceno", "Datum vročitve", "date"]];

export const DOPISI = [
  {
    id: "zimski", ime: "Zahteva za zimski regres", polja: DELO, zadeva: () => "Zahteva za izplačilo zimskega regresa",
    besedilo: (f) => `Spoštovani,

pri vas sem v delovnem razmerju. Po Zakonu o pravici do zimskega regresa ter prenovi ugotavljanja davčne osnove z upoštevanjem normiranih odhodkov (Uradni list RS, št. 91/25) mi pripada zimski regres v višini polovice minimalne plače oziroma sorazmerni del. Za leto 2026 je to ${evri(Z.minPlaca / 2, 2)}.

Rok za izplačilo je potekel 18. decembra 2026, zneska pa do danes nisem prejel/a.

Zahtevam, da mi zimski regres z zakonskimi zamudnimi obrestmi izplačate v osmih delovnih dneh od prejema te zahteve na račun, na katerega prejemam plačo. Če tega ne boste storili, bom kršitev prijavil/a Inšpektoratu RS za delo in uveljavljal/a sodno varstvo.`,
  },
  {
    id: "regres", ime: "Zahteva za regres", polja: [...DELO, ["leto", "Za leto"]], zadeva: (f) => `Zahteva za izplačilo regresa za letni dopust za leto ${_(f.leto, 4)}`,
    besedilo: (f) => `Spoštovani,

na podlagi 131. člena Zakona o delovnih razmerjih mi pripada regres za letni dopust za leto ${_(f.leto, 4)}, najmanj v višini minimalne plače oziroma sorazmerni del. Izplačan bi moral biti do 1. julija.

Regresa do danes nisem prejel/a v celoti. Zahtevam, da mi manjkajoči znesek z zakonskimi zamudnimi obrestmi izplačate v osmih delovnih dneh od prejema te zahteve.

Če kršitve ne boste odpravili, jo bom prijavil/a Inšpektoratu RS za delo in uveljavljal/a sodno varstvo.`,
  },
  {
    id: "pritozba", ime: "Pritožba zoper odločbo", polja: [...ORGAN, ["razlog", "Zakaj se ne strinjate", "textarea"]], zadeva: (f) => `Pritožba zoper odločbo št. ${_(f.stevilka)} z dne ${D(f.izdano)}`,
    besedilo: (f) => `Zoper navedeno odločbo, ki mi je bila vročena ${D(f.vroceno)}, v odprtem roku vlagam pritožbo.

Odločbo izpodbijam v celoti, ker dejansko stanje ni pravilno ali popolno ugotovljeno, ker je bil zakon napačno uporabljen in ker so bila kršena pravila postopka.

${_(f.razlog, 60)}

Predlagam, da organ odločbo nadomesti z novo, ki mojemu zahtevku ugodi, ali da jo organ druge stopnje odpravi in zadevo vrne v ponovno odločanje.

Priloge: dokazila, na katera se sklicujem.`,
  },
  {
    id: "sodno", ime: "Zahteva za sodno varstvo (globa)", polja: [...ORGAN, ["razlog", "Kaj se je v resnici zgodilo", "textarea"]], zadeva: (f) => `Zahteva za sodno varstvo zoper plačilni nalog št. ${_(f.stevilka)}`,
    besedilo: (f) => `Zoper plačilni nalog z dne ${D(f.izdano)}, ki mi je bil vročen ${D(f.vroceno)}, v zakonskem roku osmih dni vlagam zahtevo za sodno varstvo.

Očitanega prekrška nisem storil/a oziroma so okoliščine drugačne, kot jih navaja plačilni nalog:

${_(f.razlog, 60)}

Predlagam, da organ plačilni nalog odpravi in postopek ustavi, sicer pa naj zahtevo z dokazi odstopi pristojnemu sodišču.

Dokazi: moje zaslišanje, priložene fotografije in listine.`,
  },
  {
    id: "izvrsba", ime: "Ugovor zoper sklep o izvršbi", polja: [...ORGAN, ["razlog", "Zakaj dolga ne priznavate", "textarea"]], zadeva: (f) => `Ugovor zoper sklep o izvršbi, opr. št. ${_(f.stevilka)}`,
    besedilo: (f) => `Zoper sklep o izvršbi z dne ${D(f.izdano)}, ki mi je bil vročen ${D(f.vroceno)}, v roku osmih dni vlagam obrazložen ugovor.

Terjatev izpodbijam v celoti iz naslednjih razlogov:

${_(f.razlog, 60)}

Predlagam, da sodišče ugovoru ugodi, sklep o izvršbi razveljavi in postopek nadaljuje po pravilih pravdnega postopka.

Dokazi: priložena potrdila o plačilu, dopisi in moje zaslišanje.`,
  },
  {
    id: "reklamacija", ime: "Reklamacija izdelka", polja: [["prejemnik", "Prodajalec"], ["prejemnikNaslov", "Naslov prodajalca"], ["izdelek", "Izdelek"], ["kupljeno", "Datum dobave", "date"], ["razlog", "Opis napake", "textarea"], ["zahtevek", "Kaj zahtevate", ["brezplačno popravilo", "zamenjavo za nov izdelek", "sorazmerno znižanje kupnine", "vračilo celotne kupnine"]]],
    zadeva: (f) => `Obvestilo o neskladnosti blaga: ${_(f.izdelek)}`,
    besedilo: (f) => `Spoštovani,

pri vas sem kupil/a izdelek ${_(f.izdelek)}, dobavljen ${D(f.kupljeno)}. Izdelek ima naslednjo napako:

${_(f.razlog, 60)}

Na podlagi določb Zakona o varstvu potrošnikov (ZVPot-1) o jamstvu prodajalca za skladnost blaga zahtevam ${f.zahtevek || "brezplačno popravilo"}. Skladnost ste dolžni vzpostaviti v 30 dneh. Če napako izpodbijate, mi morate v osmih dneh pisno odgovoriti in odločitev obrazložiti.

Izrecno se sklicujem na jamstvo prodajalca in ne na garancijo proizvajalca. Izdelek je na voljo za pregled.

Priloge: račun, fotografije napake.`,
  },
  {
    id: "odstop", ime: "Vračilo spletnega nakupa", polja: [["prejemnik", "Spletna trgovina"], ["prejemnikNaslov", "Naslov trgovine"], ["stevilka", "Številka naročila"], ["izdelek", "Izdelek"], ["kupljeno", "Datum prevzema", "date"]], zadeva: (f) => `Odstop od pogodbe, naročilo št. ${_(f.stevilka)}`,
    besedilo: (f) => `Spoštovani,

obveščam vas, da na podlagi 134. člena Zakona o varstvu potrošnikov (ZVPot-1) v roku 14 dni brez navedbe razloga odstopam od pogodbe za izdelek ${_(f.izdelek)}, ki sem ga prevzel/a ${D(f.kupljeno)}.

Izdelek vam bom vrnil/a v 14 dneh. Prosim, da mi celotno plačilo vrnete najpozneje v 14 dneh od prejema te izjave na isti način, kot je bilo opravljeno.`,
  },
  {
    id: "let", ime: "Odškodnina za let (v angleščini)", polja: [["prejemnik", "Letalska družba"], ["stevilka", "Številka leta"], ["kupljeno", "Datum leta", "date"], ["izdelek", "Relacija (od–do)"], ["znesek", "Znesek", ["250 EUR (do 1.500 km)", "400 EUR (1.500–3.500 km)", "600 EUR (nad 3.500 km)"]]], jezik: "en", zadeva: (f) => `Claim for compensation, flight ${_(f.stevilka)}, ${D(f.kupljeno)}`,
    besedilo: (f) => `Dear Sir or Madam,

I was a passenger on flight ${_(f.stevilka)} (${_(f.izdelek)}) on ${D(f.kupljeno)}. The flight was cancelled or reached its final destination three hours or more after the scheduled arrival time.

Under Article 7 of Regulation (EC) No 261/2004 I am entitled to compensation of ${(f.znesek || "250 EUR").split(" (")[0]} per passenger. Please transfer the amount to my bank account within 14 days of receiving this letter.

If you rely on extraordinary circumstances, please provide evidence specific to this flight. If I do not receive payment, I will refer the matter to the national enforcement body.

Enclosed: booking confirmation, boarding pass.`,
  },
  {
    id: "nusz", ime: "Oprostitev NUSZ za 5 let", polja: [["prejemnik", "Občina"], ["prejemnikNaslov", "Naslov občine"], ["izdelek", "Naslov nepremičnine"], ["kupljeno", "Datum vselitve", "date"]], zadeva: () => "Vloga za petletno oprostitev plačila nadomestila za uporabo stavbnega zemljišča",
    besedilo: (f) => `Spoštovani,

na naslovu ${_(f.izdelek, 24)} sem kupil/a novo stanovanje oziroma zgradil/a družinsko hišo in se vanjo vselil/a ${D(f.kupljeno)}.

Prosim, da mi priznate petletno oprostitev plačila nadomestila za uporabo stavbnega zemljišča od dneva vselitve ter odločitev posredujete Finančni upravi RS, da jo upošteva pri odmeri.

Priloge: kupoprodajna pogodba ali uporabno dovoljenje, potrdilo o prijavi stalnega prebivališča.`,
  },
];
