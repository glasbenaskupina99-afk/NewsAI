import test from "node:test";
import assert from "node:assert/strict";
import * as L from "../logika.js";

const blizu = (a, b, t = 0.02) => assert.ok(Math.abs(a - b) <= t, `${a} ≉ ${b}`);

test("velika noč in prosti dnevi", () => {
  assert.equal(L.velikaNoc(2026), "2026-04-05");
  assert.equal(L.velikaNoc(2027), "2027-03-28");
  assert.equal(L.velikaNoc(2028), "2028-04-16");
  assert.equal(L.prosto("2027-03-29"), "velikonočni ponedeljek");
  assert.equal(L.prosto("2026-12-22"), null);
  assert.equal(L.prosto("2027-02-08"), "Prešernov dan");
  assert.equal(L.imeDneva("2026-12-22"), "torek");
});

test("rok, ki se izteče na praznik ali vikend, gre na prvi delovnik", () => {
  assert.equal(L.naDelovnik("2026-12-25"), "2026-12-28"); // petek, sobota, nedelja → ponedeljek
  assert.equal(L.naDelovnik("2027-01-01"), "2027-01-04"); // petek, sobota, nedelja
  assert.equal(L.konecRoka("2026-12-10", 15), "2026-12-28");
  assert.equal(L.konecRoka("2026-12-10", 15, { premik: false }), "2026-12-25");
});

test("prehod na poletni čas ne premakne roka", () => {
  assert.equal(L.dodaj("2027-03-27", 2), "2027-03-29");
  assert.equal(L.razlika("2027-03-01", "2027-04-01"), 31);
});

test("vročitev: 15 dni do 6. 2. 2027, potem 7 dni", () => {
  assert.equal(L.vrocitev("obvestilo", "2026-12-10", true).vroceno, "2026-12-25"); // fikcija tudi na praznik
  assert.equal(L.vrocitev("obvestilo", "2027-02-06", true).vroceno, "2027-02-21");
  assert.equal(L.vrocitev("obvestilo", "2027-02-07", true).vroceno, "2027-02-14");
  assert.equal(L.vrocitev("obvestilo", "2027-02-10", false).vroceno, "2027-02-25"); // sodišče
  assert.equal(L.vrocitev("prevzeto", "2026-12-10", true).vroceno, "2026-12-10");
});

test("sodni roki med počitnicami ne tečejo", () => {
  assert.equal(L.konecRoka("2026-07-10", 30, { pocitnice: true }), "2026-09-10");
  assert.equal(L.konecRoka("2026-07-20", 30, { pocitnice: true }), "2026-09-14");
  assert.equal(L.konecRoka("2026-05-04", 30, { pocitnice: true }), "2026-06-03");
});

test("meseci", () => {
  assert.equal(L.dodajMesece("2026-11-30", 3), "2027-02-28");
  assert.equal(L.dodajMesece("2026-12-22", 6), "2027-06-22");
});

test("cenzusi se ujemajo s primeri na gov.si", () => {
  const g = (odrasli, zaposleni, otroci, enostarsevska = false) => L.minimalniDohodek({ odrasli, zaposleni, otroci, enostarsevska });
  blizu(g(1, 0, 0), 507.43); blizu(g(2, 0, 2), 1395.43); blizu(g(2, 1, 2), 1654.22);
  blizu(g(2, 2, 2), 1786.15); blizu(g(1, 1, 1, true), 1156.94); blizu(g(2, 0, 0), 796.67);
});

test("otroški dodatek po razredih", () => {
  assert.equal(L.razred(241.49), 1); assert.equal(L.razred(241.5), 2);
  assert.equal(L.razred(1328.28), 8); assert.equal(L.razred(1328.29), 9);
  blizu(L.otroskiDodatek(700, 2, 0, false), 62.06 + 72.42);
  blizu(L.otroskiDodatek(1000, 1, 1, false), 37.25 + 39.32); // srednješolec je prvi
  blizu(L.otroskiDodatek(200, 1, 0, true), 147.69 * 1.3);
  assert.equal(L.otroskiDodatek(1400, 3, 0, false), 0);
});

test("štipendija, vrtec, olajšava", () => {
  assert.equal(L.stipendija(650, true), 148.58);
  assert.equal(L.stipendija(650, false), 74.29);
  assert.equal(L.stipendija(1400, true), 0);
  assert.equal(L.vrtecOdstotek(700), 35); assert.equal(L.vrtecOdstotek(5000), 77); assert.equal(L.vrtecOdstotek(100), 0);
  blizu(L.olajsavaZaOtroke(2), 6252.6); blizu(L.olajsavaZaOtroke(4), 2995.83 + 3256.77 + 5432.02 + 7607.27);
});

test("subvencija najemnine: največ 85 % najemnine in nikoli negativna", () => {
  const sam = { odrasli: 1, zaposleni: 0, otroci: 0, enostarsevska: false };
  blizu(L.subvencijaNajemnine(600, 400, sam), 340);
  blizu(L.subvencijaNajemnine(1000, 400, sam), 507.43 + 400 - 700);
  assert.equal(L.subvencijaNajemnine(3000, 400, sam), 0);
});

test("potni stroški, dopust, množina", () => {
  blizu(L.potniStroski(150, 2), 600 * 0.15 - 44.4564);
  assert.equal(L.potniStroski(20, 1), 0);
  assert.equal(L.dopust({ starost: 56, otroci15: 1, invalidnost: false }), 24);
  assert.equal(L.oblika(1, "a", "b", "c", "d") + L.oblika(2, "a", "b", "c", "d") + L.oblika(4, "a", "b", "c", "d") + L.oblika(11, "a", "b", "c", "d") + L.oblika(101, "a", "b", "c", "d"), "abcda");
});
