import test from "node:test";
import assert from "node:assert/strict";
import * as L from "../logika.js";
import { PRIMERI, OKOLISCINE, PRAVICE, POSTA, DOGODKI, KOLEDAR, DOPISI, VIRI, najdi } from "../podatki.js";

const DATUMI = ["2026-12-22", "2027-01-05", "2027-02-28", "2027-06-30", "2027-08-31", "2027-12-31"];
const cisto = (x) => assert.doesNotMatch(String(x), /undefined|NaN|null|Infinity|\[object/);

test("vsaka pravica se izpiše brez lukenj za vse primere in datume", () => {
  const vse = Object.fromEntries([...OKOLISCINE.map(([k]) => [k, true]), ["sluzba", true], ["sp", true], ["brez", true], ["sola", true], ["pokoj", true]]);
  const profili = [...PRIMERI.map((p) => p[2]), ...PRIMERI.map((p) => ({ ...p[2], ...vse })), { ...PRIMERI[0][2], ...vse, starost: 60, neto: 0, predsolski: 2, ss: 2 }, { ...PRIMERI[4][2], dojencek: true }];
  const videne = new Set();
  for (const p of profili) for (const t of DATUMI) for (const r of najdi(p, t)) {
    videne.add(r.id);
    for (const x of [r.ime, r.z.opis, r.povzetek, r.vir.url, ...r.podrobno, ...r.koraki]) cisto(x);
    assert.ok(r.vrednost > 0 || r.z.besedilo, r.id);
    assert.ok(r.rok.datum ? L.veljaven(r.rok.datum) : r.rok.opis, r.id);
  }
  assert.deepEqual(PRAVICE.map((r) => r.id).filter((id) => !videne.has(id)), []);
});

test("sklici na dopise in vire obstajajo", () => {
  const ids = new Set(DOPISI.map((d) => d.id));
  for (const x of [...PRAVICE, ...POSTA]) { if (x.dopis) assert.ok(ids.has(x.dopis), x.dopis); assert.ok(x.vir?.url, x.id); }
  for (const d of DOGODKI) for (const k of d.koraki) { assert.ok(k.v?.url, k.ime); const r = k.k("2026-12-22"); assert.ok(r === null || L.veljaven(r)); }
  for (const [d, , , v] of KOLEDAR) assert.ok(L.veljaven(d) && v?.url);
  for (const v of Object.values(VIRI)) assert.match(v.url, /^https:\/\//);
});

test("zagotovljena vdovska po izteku roka izgine", () => {
  const p = { ...PRIMERI[3][2], vdova: true };
  assert.ok(najdi(p, "2026-12-31").some((r) => r.id === "vdovska"));
  assert.ok(!najdi(p, "2027-01-01").some((r) => r.id === "vdovska"));
});

test("zimski regres: po 18. decembru kaže zamujen rok, spomladi naslednjega", () => {
  const rok = (t) => najdi(PRIMERI[0][2], t).find((r) => r.id === "zimski-regres").rok.datum;
  assert.equal(rok("2026-12-22"), "2026-12-18");
  assert.equal(rok("2027-02-01"), "2026-12-18");
  assert.equal(rok("2027-05-01"), "2027-12-18");
});

test("prihranek zaradi olajšave ostane med davčnima stopnjama", () => {
  const o = L.olajsavaZaOtroke(2);
  const nizek = L.prihranekOlajsave(1000, o), srednji = L.prihranekOlajsave(1400, o), visok = L.prihranekOlajsave(2500, o);
  assert.ok(nizek <= o * 0.16 + 0.01 && nizek > 0);
  assert.ok(srednji > o * 0.16 && srednji < o * 0.26);
  assert.ok(visok >= o * 0.26 - 0.01);
  assert.equal(L.prihranekOlajsave(300, o), 0);
});

test("odpoved zaposlitve: vročena po 8 dneh, rok se ne premakne", () => {
  const v = L.vrocitev("obvestilo", "2026-10-01", undefined, 8);
  assert.equal(v.vroceno, "2026-10-09");
  assert.equal(L.konecRoka("2026-10-01", 30, { premik: false }), "2026-10-31");
});

test("letni dodatek po razredih", () => assert.deepEqual([710, 711, 900, 1100, 1300].map(L.letniDodatek), [470, 330, 270, 220, 160]));
