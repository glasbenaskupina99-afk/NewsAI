// Čiste funkcije brez DOM: datumi, prazniki, roki in izračuni.
// Datumi so nizi "LLLL-MM-DD", računamo pa v UTC dnevih, da prestavitev ure ne premakne roka.

const DAN = 864e5;
const v = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const iz = (t) => new Date(t).toISOString().slice(0, 10);

export const dodaj = (s, n) => iz(v(s) + n * DAN);
export const razlika = (a, b) => Math.round((v(b) - v(a)) / DAN);
export const danVTednu = (s) => new Date(v(s)).getUTCDay();
export const veljaven = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && iz(v(s)) === s && +s.slice(0, 4) > 1999 && +s.slice(0, 4) < 2100;

export function dodajMesece(s, n) {
  const [y, m, d] = s.split("-").map(Number);
  const zadnji = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return iz(Date.UTC(y, m - 1 + n, Math.min(d, zadnji)));
}

export function danes() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const DNEVI = ["nedelja", "ponedeljek", "torek", "sreda", "četrtek", "petek", "sobota"];
const DNEVI_T = ["nedeljo", "ponedeljek", "torek", "sredo", "četrtek", "petek", "soboto"];
const MESECI = ["januar", "februar", "marec", "april", "maj", "junij", "julij", "avgust", "september", "oktober", "november", "december"];
const MESECI_R = ["januarja", "februarja", "marca", "aprila", "maja", "junija", "julija", "avgusta", "septembra", "oktobra", "novembra", "decembra"];

export const imeDneva = (s) => DNEVI[danVTednu(s)];
export const vDan = (s) => DNEVI_T[danVTednu(s)];
export const imeMeseca = (s) => MESECI[+s.slice(5, 7) - 1];
export const datum = (s, leto = true) => `${+s.slice(8)}.\u00a0${MESECI_R[+s.slice(5, 7) - 1]}${leto ? " " + s.slice(0, 4) : ""}`;
export const kratko = (s) => `${+s.slice(8)}.\u00a0${+s.slice(5, 7)}.\u00a0${s.slice(0, 4)}`;

export const evri = (n, dec = 0) =>
  n.toLocaleString("sl-SI", { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: "always" }) + "\u00a0€";

/** Slovenska množina: oblika(n, "pravica", "pravici", "pravice", "pravic") */
export function oblika(n, ena, dve, tri, pet) {
  const m = Math.abs(n) % 100;
  return m === 1 ? ena : m === 2 ? dve : m === 3 || m === 4 ? tri : pet;
}

// ---------- prazniki in dela prosti dnevi ----------
export function velikaNoc(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mesec = Math.floor((h + l - 7 * m + 114) / 31), dan = ((h + l - 7 * m + 114) % 31) + 1;
  return iz(Date.UTC(y, mesec - 1, dan));
}

const STALNI = {
  "01-01": "novo leto", "01-02": "novo leto", "02-08": "Prešernov dan",
  "04-27": "dan upora proti okupatorju", "05-01": "praznik dela", "05-02": "praznik dela",
  "06-25": "dan državnosti", "08-15": "Marijino vnebovzetje", "10-31": "dan reformacije",
  "11-01": "dan spomina na mrtve", "12-25": "božič", "12-26": "dan samostojnosti in enotnosti",
};

/** Zakaj se na ta dan uradno ne dela ("sobota", ime praznika) ali null, če je delovni dan. */
export function prosto(s) {
  if (STALNI[s.slice(5)]) return STALNI[s.slice(5)];
  if (s === dodaj(velikaNoc(+s.slice(0, 4)), 1)) return "velikonočni ponedeljek";
  const d = danVTednu(s);
  return d === 0 ? "nedelja" : d === 6 ? "sobota" : null;
}

/** Če se rok izteče na dela prost dan, se premakne na prvi naslednji delovni dan. */
export function naDelovnik(s) {
  while (prosto(s)) s = dodaj(s, 1);
  return s;
}

// ---------- vročitev in roki ----------
export const NOVO_VROCANJE = "2027-02-07"; // začetek uporabe spremenjenega 87. člena ZUP

/**
 * Kdaj se pošiljka šteje za vročeno.
 * nacin: "prevzeto" (podpisal/a) ali "obvestilo" (v nabiralniku je obvestilo ali kuverta)
 * Fikcija vročitve nastopi tudi na dela prost dan, zato je ne premikamo.
 */
export function vrocitev(nacin, dan, poZup, dni) {
  if (nacin === "prevzeto") return { vroceno: dan, fikcija: false, novo: false };
  if (dni) return { vroceno: dodaj(dan, dni), fikcija: true, novo: false }; // posebno pravilo, npr. odpoved zaposlitve
  const novo = poZup && dan >= NOVO_VROCANJE;
  return { vroceno: dodaj(dan, novo ? 7 : 15), fikcija: true, novo };
}

// Sodni procesni roki med 15. julijem in 15. avgustom ne tečejo.
const vPocitnicah = (s) => s.slice(5) >= "07-15" && s.slice(5) <= "08-15";

/** Zadnji dan roka. Dan vročitve se ne šteje. */
export function konecRoka(vroceno, dni, { premik = true, pocitnice = false } = {}) {
  let s = vroceno;
  for (let n = dni; n > 0;) { s = dodaj(s, 1); if (!pocitnice || !vPocitnicah(s)) n--; }
  if (premik) while (prosto(s) || (pocitnice && vPocitnicah(s))) s = dodaj(s, 1);
  return s;
}

// ---------- zneski (viri so navedeni pri pravicah v podatki.js) ----------
export const Z = {
  minPlaca: 1481.88,
  minDohodek: 507.43,
  cenzusVD: 745.92, cenzusVDpar: 1162.01, minDohodekPar: 796.67,
  velika3: 510.35, velika4: 620.16,
  rojstvo: 441.60,
  zimskiUpokojenci: 170,
  zagotovljenaVdovska: 826.15,
  prehrana: { kosilo100: 563.50, malicaOS: 711.12, malicaSS: 858.67 },
  olajsaveOtroci: [2995.83, 3256.77, 5432.02], olajsavaNaslednji: 2175.25,
  oskrba: [91, 184, 275, 367, 504],
};
export const RAZREDI = [241.49, 402.50, 483.01, 563.50, 711.12, 858.67, 1100.20, 1328.28];
const DODATEK = [
  [147.69, 162.45, 177.24], [126.26, 139.58, 152.82], [96.24, 107.56, 118.85], [75.91, 86.61, 97.51],
  [62.06, 72.42, 82.72], [39.32, 49.21, 59.05], [29.52, 39.32, 49.21], [25.70, 35.53, 45.35],
];
const DODATEK_SS = { 6: [37.25, 47.07, 64.14], 7: [29.57, 39.41, 51.53] };
const VRTEC = [0, 10, 20, 30, 35, 43, 53, 66, 77];
const STIPENDIJA = [
  [402.50, 141.15, 282.29], [483.01, 118.88, 237.74], [563.50, 96.57, 193.16], [711.12, 74.29, 148.58],
  [858.67, 52.08, 104.01], [1100.20, 39.17, 78.35], [1328.28, 34.10, 68.20],
];

/** Dohodkovni razred 1–8, 9 = nad zgornjo mejo. */
export const razred = (naOsebo) => { const i = RAZREDI.findIndex((m) => naOsebo <= m); return i < 0 ? 9 : i + 1; };
export const vrtecOdstotek = (naOsebo) => VRTEC[razred(naOsebo) - 1];

/** Mesečni otroški dodatek za vse otroke; srednješolci so (kot najstarejši) prvi po vrsti. */
export function otroskiDodatek(naOsebo, mlajsi, srednjesolci, enostarsevska) {
  const r = razred(naOsebo);
  if (r === 9) return 0;
  let vsota = 0;
  for (let i = 0; i < mlajsi + srednjesolci; i++) {
    const vrsta = i < srednjesolci && DODATEK_SS[r - 1] ? DODATEK_SS[r - 1] : DODATEK[r - 1];
    vsota += vrsta[Math.min(i, 2)];
  }
  return vsota * (enostarsevska ? 1.3 : 1);
}

export function stipendija(naOsebo, polnoleten) {
  const v = STIPENDIJA.find(([m]) => naOsebo <= m);
  return v ? v[polnoleten ? 2 : 1] : 0;
}

/** Minimalni dohodek gospodinjstva; z dodatkom za delovno aktivnost, če je to zahtevano. */
export function minimalniDohodek({ odrasli, zaposleni, otroci, enostarsevska }, zAktivnostjo = true) {
  let u = 0;
  for (let i = 0; i < odrasli; i++) {
    const dela = zAktivnostjo && i < zaposleni;
    u += i === 0 ? (dela ? 1.51 : 1) : (dela ? 0.83 : 0.57);
  }
  return (u + otroci * (0.59 + (enostarsevska ? 0.18 : 0))) * Z.minDohodek;
}

/** Najvišja možna subvencija najemnine, če bi bila priznana celotna najemnina. */
export function subvencijaNajemnine(neto, najemnina, gospodinjstvo) {
  const cenzus = minimalniDohodek(gospodinjstvo, false) + 0.3 * neto + najemnina;
  return Math.max(0, Math.min(0.85 * najemnina, cenzus - neto));
}

export function olajsavaZaOtroke(n) {
  let vsota = 0;
  for (let i = 0; i < n; i++) vsota += Z.olajsaveOtroci[i] ?? Z.olajsaveOtroci[2] + (i - 2) * Z.olajsavaNaslednji;
  return vsota;
}

/** Povračilo ZZZS v enem mesecu: kilometrina brez lastnega deleža (3 % minimalne plače). */
export const potniStroski = (kmVEnoSmer, voznje, cenaKm = 0.15) =>
  Math.max(0, 2 * kmVEnoSmer * voznje * cenaKm - 0.03 * Z.minPlaca);

/** Zakonski dodatni dnevi dopusta nad štirimi tedni. */
export const dopust = ({ starost, otroci15, invalidnost }) =>
  20 + (starost >= 55 ? 3 : 0) + (starost < 18 ? 7 : 0) + otroci15 + (invalidnost ? 3 : 0);

// Dohodninska lestvica 2026 in splošna olajšava (letni zneski).
const LESTVICA = [[9721.43, 0.16], [28592.44, 0.26], [Infinity, 0.33]];
const SPLOSNA = 5551.93;
export function dohodnina(osnova) {
  let davek = 0, od = 0;
  for (const [do_, st] of LESTVICA) { if (osnova <= od) break; davek += (Math.min(osnova, do_) - od) * st; od = do_; }
  return davek;
}
/** Koliko manj davka na leto prinese dodatna olajšava pri danem mesečnem neto dohodku ene osebe. */
export function prihranekOlajsave(netoMesecno, olajsava) {
  const neto = 12 * netoMesecno;
  let a = neto, b = 2 * neto + 1; // osnova pred davkom, ki da ta neto
  for (let i = 0; i < 60; i++) { const s = (a + b) / 2; if (s - dohodnina(s - SPLOSNA) < neto) a = s; else b = s; }
  return dohodnina(a - SPLOSNA) - dohodnina(a - SPLOSNA - olajsava);
}

/** Letni dodatek upokojencem 2026 glede na višino pokojnine (ZPIZ). */
export const letniDodatek = (pokojnina) => (pokojnina <= 710 ? 470 : pokojnina <= 850 ? 330 : pokojnina <= 1010 ? 270 : pokojnina <= 1210 ? 220 : 160);
