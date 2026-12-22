import * as L from "./logika.js";
import { PRIMERI, STATUSI, OKOLISCINE, POSTA, DOGODKI, KOLEDAR, DOPISI, VIRI, PREVERJENO, najdi, izpelji } from "./podatki.js";

const { evri, datum, kratko, oblika, razlika, dodaj } = L;
const $ = (id) => document.getElementById(id);
const varno = (x) => String(x ?? "").replace(/[&<>"']/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[z]);
const DANES = L.danes();
const VOKVIRU = window.self !== window.top; // v okvirju tiskanje in prenosi ne delujejo
const mirno = matchMedia("(prefers-reduced-motion: reduce)");

// ---------- stanje ----------
const KLJUC = "modra-kuverta-1";
const kopija = (o) => JSON.parse(JSON.stringify(o));
const zacetno = () => ({
  primer: PRIMERI[0][0], profil: kopija(PRIMERI[0][2]), imam: {},
  posta: { vrsta: "upravna", nacin: "obvestilo", datum: DANES, dni: 21 },
  dogodek: { id: "rojstvo", datum: DANES, opravljeno: {} },
  dopis: { id: "zimski", polja: { leto: DANES.slice(0, 4) }, spol: "" },
});
let S = zacetno();

function prevzemi(x) {
  if (!x || typeof x !== "object") return;
  const c = zacetno();
  for (const k of Object.keys(c)) if (x[k] !== undefined && typeof x[k] === typeof c[k]) S[k] = typeof c[k] === "object" ? { ...c[k], ...x[k] } : x[k];
  for (const [k, v] of Object.entries(c.profil)) if (typeof S.profil[k] !== typeof v) S.profil[k] = v;
  if (!POSTA.some((p) => p.id === S.posta.vrsta)) S.posta = c.posta;
  if (!L.veljaven(S.posta.datum)) S.posta.datum = DANES;
  if (!DOGODKI.some((d) => d.id === S.dogodek.id)) S.dogodek = c.dogodek;
  if (!L.veljaven(S.dogodek.datum)) S.dogodek.datum = DANES;
  if (!DOPISI.some((d) => d.id === S.dopis.id)) S.dopis = c.dopis;
}
function shrani() {
  try { localStorage.setItem(KLJUC, JSON.stringify({ primer: S.primer, profil: S.profil, imam: S.imam, dogodek: S.dogodek })); } catch { /* zasebno okno */ }
}

// ---------- skupni koščki ----------
const cezDni = (n) =>
  n === 0 ? "danes" : n === 1 ? "jutri" : n === -1 ? "včeraj"
    : n > 0 ? `čez ${n} ${oblika(n, "dan", "dneva", "dni", "dni")}` : `pred ${-n} ${oblika(n, "dnevom", "dnevoma", "dnevi", "dnevi")}`;
const izbira = (tip, ime, vrednost, napis, da) =>
  `<label class="izbira"><input type="${tip}" name="${ime}" value="${varno(vrednost)}"${da ? " checked" : ""}><span>${varno(napis)}</span></label>`;
const zunaj = (v) => `<a href="${varno(v.url)}" target="_blank" rel="noopener">${varno(v.ime)}</a>`;
const gKoledar = (naslov, dan, opis) => "https://calendar.google.com/calendar/render?" + new URLSearchParams({
  action: "TEMPLATE", text: naslov, dates: dan.replaceAll("-", "") + "/" + dodaj(dan, 1).replaceAll("-", ""), details: opis,
});
const vKoledar = (naslov, dan, opis, razred = "") => `<a class="${razred}" href="${varno(gKoledar(naslov, dan, opis))}" target="_blank" rel="noopener">V Google Koledar</a>`;

async function kopiraj(gumb, besedilo) {
  const prej = gumb.dataset.napis ||= gumb.textContent;
  try { await navigator.clipboard.writeText(besedilo); gumb.textContent = "Kopirano"; }
  catch { gumb.textContent = "Kopiranje ni uspelo, označite besedilo ročno"; }
  setTimeout(() => { gumb.textContent = prej; }, 2600);
}

// ---------- 1. kuverta ----------
let vsotaZdaj = 0, animacija = 0;
function stejDo(el, cilj) {
  cancelAnimationFrame(animacija);
  const od = vsotaZdaj, zac = performance.now();
  vsotaZdaj = cilj;
  if (mirno.matches || document.hidden || od === cilj) { el.textContent = evri(cilj); return; }
  const korak = (t) => {
    const d = Math.min(1, (t - zac) / 620), e = 1 - (1 - d) ** 3;
    el.textContent = evri(Math.round(od + (cilj - od) * e));
    if (d < 1) animacija = requestAnimationFrame(korak);
  };
  animacija = requestAnimationFrame(korak);
  setTimeout(() => { if (vsotaZdaj === cilj) el.textContent = evri(cilj); }, 900);
}
const znesek = (r) => (r.vrednost ? evri(r.vrednost, !r.gotovo || (r.z.letno && r.vrednost > 1000 && r.id !== "regres") ? 0 : r.vrednost % 1 ? 2 : 0) : r.z.besedilo);
const odprte = (seznam) => seznam.filter((r) => !S.imam[r.id]);
const sestej = (seznam) => Math.round(seznam.reduce((v, r) => v + r.vrednost, 0));

function narisiKuverto(seznam) {
  const p = izpelji(S.profil), ost = odprte(seznam), primer = PRIMERI.find((x) => x[0] === S.primer);
  $("pismo-uvod").textContent = ost.length ? "V naslednjih 12 mesecih vam lahko pripada" : "Vse je urejeno. Čestitamo!";
  stejDo($("pismo-vsota"), sestej(ost));
  const prvi = [...ost.filter((r) => r.nujno && r.vrednost), ...ost.filter((r) => !(r.nujno && r.vrednost)).sort((a, b) => b.vrednost - a.vrednost)].slice(0, 3);
  $("pismo-seznam").innerHTML = prvi.map((r) =>
    `<li class="${r.nujno ? "nujno" : ""}"><span>${varno(r.ime)}<small>${r.rok.datum ? (r.samodejno ? "izplačilo " : r.dni < 0 ? "rok je bil " : "rok ") + kratko(r.rok.datum) : varno(r.z.letno ? "na leto" : "")}</small></span><b>${varno(znesek(r))}</b></li>`).join("");
  const vec = ost.length - prvi.length;
  $("pismo-vec").textContent = vec > 0 ? `in še ${vec} ${oblika(vec, "pravica", "pravici", "pravice", "pravic")}` : "Poglejte podrobnosti";
  $("k-naslov").innerHTML = `${varno(primer ? primer[1] : "Vaše gospodinjstvo")}<br>${p.osebe} ${oblika(p.osebe, "oseba", "osebi", "osebe", "oseb")}, ${evri(p.neto)} neto<br>Slovenija`;
}
function zig() {
  const mesec = ["JAN", "FEB", "MAR", "APR", "MAJ", "JUN", "JUL", "AVG", "SEP", "OKT", "NOV", "DEC"][+DANES.slice(5, 7) - 1];
  $("zig").innerHTML = `<g fill="none" stroke="#13214d" stroke-width="2.4"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="29" stroke-width="1.6"/>${[24, 37, 50, 63, 76].map((y) => `<path d="M100 ${y}q11-8 22 0t22 0 22 0 22 0"/>`).join("")}</g>
  <path id="lok" d="M15 50a35 35 0 0 1 70 0" fill="none"/><path id="lok2" d="M11 50a39 39 0 0 0 78 0" fill="none"/>
  <g fill="#13214d" font-family="Archivo,sans-serif" font-weight="700" text-anchor="middle"><text font-size="9.5"><textPath href="#lok" startOffset="50%">DOBRE NOVICE</textPath></text><text font-size="9.5"><textPath href="#lok2" startOffset="50%">SLOVENIJA</textPath></text>
  <text x="50" y="48" font-size="15" font-weight="800">${+DANES.slice(8)}. ${mesec}</text><text x="50" y="62" font-size="11">${DANES.slice(0, 4)}</text></g>`;
}

// ---------- 2. vprašalnik ----------
const STEVCI = [["odrasli", "Odrasli", 1, 6], ["zaposleni", "Od tega zaposleni", 0, 6], ["predsolski", "Otroci pred šolo", 0, 6], ["os", "Osnovnošolci", 0, 6], ["ss", "Srednješolci", 0, 6]];
function narisiPrimere() {
  $("primeri-seznam").innerHTML = PRIMERI.map(([id, ime]) => izbira("radio", "primer", id, ime, S.primer === id)).join("");
}
function narisiObrazec() {
  const p = S.profil;
  $("obrazec").innerHTML = `
    <fieldset class="skupina"><legend>Kaj počnete?</legend><div class="izbire">${STATUSI.map(([k, n]) => izbira("checkbox", k, "1", n, p[k])).join("")}</div></fieldset>
    <div class="polje ozko"><label class="oznaka" for="f-starost">Koliko let imate?</label><input id="f-starost" name="starost" type="number" inputmode="numeric" min="15" max="110" value="${p.starost}"></div>
    <fieldset class="skupina"><legend>Kdo živi z vami? Štejte tudi sebe.</legend><div class="stevci">${STEVCI.map(([k, n]) => `
      <div class="stevec"><span id="s-${k}">${n}</span><div role="group" aria-labelledby="s-${k}"><button type="button" data-stevec="${k}" data-za="-1" aria-label="Manj">−</button><output id="o-${k}">${p[k]}</output><button type="button" data-stevec="${k}" data-za="1" aria-label="Več">+</button></div></div>`).join("")}</div>
      <div class="izbire" id="f-eno" style="margin-top:12px">${izbira("checkbox", "eno", "1", "Za otroke skrbim brez drugega starša", p.eno)}</div></fieldset>
    <div class="polje"><label class="oznaka" for="f-neto">Skupni neto dohodek na mesec</label><div class="enota ozko" data-e="€"><input id="f-neto" name="neto" type="number" inputmode="numeric" min="0" max="30000" step="10" value="${p.neto}"></div><p class="namig" id="f-razred"></p></div>
    <fieldset class="skupina"><legend>Kje živite?</legend><div class="izbire">${izbira("radio", "dom", "lastno", "V lastnem ali pri svojih", p.dom === "lastno")}${izbira("radio", "dom", "najem", "V najemu", p.dom === "najem")}</div>
      <div class="polje ozko" id="f-najem" style="margin-top:16px"><label class="oznaka" for="f-najemnina">Najemnina na mesec</label><div class="enota" data-e="€"><input id="f-najemnina" name="najemnina" type="number" inputmode="numeric" min="0" max="5000" step="10" value="${p.najemnina}"></div></div></fieldset>
    <fieldset class="skupina"><legend>Kaj od tega drži?</legend><div class="izbire">${OKOLISCINE.map(([k, n]) => izbira("checkbox", k, "1", n, p[k])).join("")}</div>
      <div class="dve" id="f-pot" style="margin-top:16px"><div class="polje"><label class="oznaka" for="f-km">Pot v eno smer</label><div class="enota" data-e="km"><input id="f-km" name="km" type="number" inputmode="numeric" min="1" max="400" value="${p.km}"></div></div>
      <div class="polje"><label class="oznaka" for="f-voznje">Obiskov na mesec</label><input id="f-voznje" name="voznje" type="number" inputmode="numeric" min="1" max="31" value="${p.voznje}"></div></div></fieldset>
    <a class="gumb samo-mobilno" href="#vsota" id="f-pokazi"></a>`;
  osveziObrazec();
}
function osveziObrazec() {
  const p = S.profil, i = izpelji(p);
  for (const [k, , min, max] of STEVCI) {
    $("o-" + k).textContent = p[k];
    const [manj, vec] = document.querySelectorAll(`[data-stevec="${k}"]`);
    manj.disabled = p[k] <= min; vec.disabled = p[k] >= (k === "zaposleni" ? p.odrasli : max);
  }
  $("f-eno").hidden = !(p.odrasli === 1 && i.otroci); $("f-eno").style.display = $("f-eno").hidden ? "none" : "";
  $("f-najem").hidden = p.dom !== "najem";
  $("f-pot").style.display = p.zdravnik ? "" : "none";
  $("f-razred").textContent = `${evri(i.naOsebo)} na osebo` + (i.otroci || p.sola ? (i.razred < 9 ? `, ${i.razred}. dohodkovni razred od osmih` : ", nad zgornjo mejo za otroški dodatek") : "") + ". Brez regresa, otroškega dodatka in socialnih pomoči.";
}
function prilagodi() { // odvisna polja
  const p = S.profil;
  p.zaposleni = Math.min(p.zaposleni, p.odrasli);
  if (p.odrasli !== 1 || !(p.predsolski + p.os + p.ss)) p.eno = false;
}

// ---------- seznam pravic ----------
function vrstica(r) {
  const imam = !!S.imam[r.id];
  const rok = r.rok.datum
    ? `${r.samodejno ? "Izplačilo:" : r.dni < 0 ? "Rok je bil" : "Rok:"} ${datum(r.rok.datum)}, ${cezDni(r.dni)}. ${r.rok.opis || ""}` : r.rok.opis;
  return `<li class="pravica${r.nujno ? " nujno" : ""}${imam ? " imam" : ""}" id="p-${r.id}">
    <div class="p-vrh"><h3>${varno(r.ime)}</h3><p class="p-znesek">${varno(znesek(r))}</p><p class="p-opis">${varno(r.z.opis)}</p></div>
    <p class="p-povzetek">${varno(r.povzetek)}</p>
    <p class="p-rok">${varno(rok)}</p>
    <div class="p-dno"><label><input type="checkbox" data-imam="${r.id}"${imam ? " checked" : ""}>To že imam</label>
      ${imam ? "" : `<button type="button" class="vec" aria-expanded="false" aria-controls="v-${r.id}">Pogoji in koraki</button>`}
      ${r.dopis && !imam ? `<a href="#dopisi" data-dopis="${r.dopis}">Napiši dopis</a>` : ""}
      ${r.rok.datum && r.dni >= 0 && !imam ? vKoledar(r.ime, r.rok.datum, r.povzetek + " Vir: " + r.vir.url) : ""}</div>
    <div class="podrobno" id="v-${r.id}" hidden>
      <ul>${r.podrobno.map((x) => `<li>${varno(x)}</li>`).join("")}</ul>
      <div><h4>Kako do tega</h4><ol>${r.koraki.map((x) => `<li>${varno(x)}</li>`).join("")}</ol></div>
      <p>Vir: ${zunaj(r.vir)}</p></div></li>`;
}
function razpri(gumb, da) {
  if (!gumb) return;
  gumb.setAttribute("aria-expanded", da);
  $(gumb.getAttribute("aria-controls")).hidden = !da;
}
let zadnjiSeznam = [];
function narisiSeznam(celota = true) {
  const seznam = (zadnjiSeznam = najdi(S.profil, DANES)), ost = odprte(seznam), n = ost.length;
  const preveriti = ost.filter((r) => !r.gotovo).length;
  $("vsota").innerHTML = `<strong>${evri(sestej(ost))}</strong>
    <p>${n ? `lahko dobite v naslednjih 12 mesecih, skupaj ${n} ${oblika(n, "pravica", "pravici", "pravice", "pravic")}.` : "Nič več ni odprto."} Označite, kar že imate, in ostane samo tisto, kar je treba še urediti.</p>
    <p class="namig">${S.primer ? "To je izmišljen primer. Spremenite odgovore, da bo seznam vaš." : preveriti ? `Pri ${preveriti} ${oblika(preveriti, "pravici", "pravicah", "pravicah", "pravicah")} o upravičenosti odločajo še podatki, ki jih ne sprašujemo, na primer prihranki.` : ""}</p>`;
  $("f-pokazi").textContent = `Pokaži seznam (${seznam.length})`;
  if (celota) {
    const odprti = new Set([...document.querySelectorAll(".vec[aria-expanded=true]")].map((d) => d.closest("li").id));
    const prej = new Set([...document.querySelectorAll(".pravica")].map((l) => l.id));
    $("seznam").innerHTML = seznam.map(vrstica).join("");
    for (const li of $("seznam").children) {
      if (odprti.has(li.id)) razpri(li.querySelector(".vec"), true);
      if (prej.size && !prej.has(li.id)) li.classList.add("nova");
    }
  }
  $("deli").innerHTML = `<p>Poznate koga, ki bi moral to videti? Kopirajte seznam in ga pošljite staršem, sosedi ali sodelavcem.</p><button type="button" class="gumb" id="kopiraj-seznam">Kopiraj seznam</button>`;
  narisiKuverto(seznam);
}
function besediloSeznama() {
  const ost = odprte(zadnjiSeznam);
  const vrste = ost.map((r) => `• ${r.ime}: ${znesek(r)} (${r.z.opis})${r.rok.datum ? `, rok ${kratko(r.rok.datum)}` : ""}`);
  return `Preveri, ali to že imaš. Lahko ti pripada približno ${evri(sestej(ost))} v 12 mesecih:\n\n${vrste.join("\n")}\n\nZneski so ocene. O pravici odloči pristojni organ.${VOKVIRU ? "" : "\n" + location.href.split("#")[0]}`;
}
function osveziVse() { shrani(); osveziObrazec(); narisiSeznam(); }

// ---------- 3. uradna pošta ----------
function narisiPostaObrazec() {
  const p = S.posta, v = POSTA.find((x) => x.id === p.vrsta);
  $("posta-obrazec").innerHTML = `
    <fieldset class="skupina"><legend>Kaj ste dobili?</legend><div class="izbire">${POSTA.map((x) => izbira("radio", "vrsta", x.id, x.ime, x.id === p.vrsta)).join("")}</div><p class="namig">Pošilja: ${varno(v.kdo)}.</p></fieldset>
    ${v.odprema ? "" : `<fieldset class="skupina"><legend>Kako?</legend><div class="izbire">${izbira("radio", "nacin", "obvestilo", "V nabiralniku je obvestilo", p.nacin === "obvestilo")}${izbira("radio", "nacin", "prevzeto", "Pisma sem že prevzel/a", p.nacin === "prevzeto").replace("Pisma sem", "Pismo sem")}</div></fieldset>`}
    <div class="dve"><div class="polje"><label class="oznaka" for="r-datum">${v.odprema ? "Datum odpreme" : p.nacin === "prevzeto" ? "Datum prevzema" : "Datum na obvestilu"}</label><input id="r-datum" name="datum" type="date" value="${p.datum}" min="2020-01-01" max="2099-12-31"></div>
    <div class="polje"><label class="oznaka" for="r-dni">Rok v dneh</label><input id="r-dni" name="dni" type="number" inputmode="numeric" min="1" max="120" value="${p.dni}"></div></div>
    <p class="namig" style="margin-top:-14px">Številko dni prepišite iz zadnjega odstavka pisma, z naslovom »Pravni pouk«. Če tam piše drugače, velja pismo.</p>`;
}
function izracunajRok() {
  const p = S.posta, v = POSTA.find((x) => x.id === p.vrsta);
  const nacin = v.odprema ? "prevzeto" : p.nacin;
  const vr = L.vrocitev(nacin, p.datum, v.zup, v.fikcija);
  const surov = L.konecRoka(vr.vroceno, p.dni, { premik: false, pocitnice: v.pocitnice });
  const konec = L.konecRoka(vr.vroceno, p.dni, { premik: v.premik !== false, pocitnice: v.pocitnice });
  return { p, v, ...vr, surov, konec, ostane: razlika(DANES, konec) };
}
function koledarcek(r) {
  const zac = r.p.datum < r.vroceno ? r.p.datum : r.vroceno, kon = r.konec;
  const dnevi = [], prvi = dodaj(zac, -((L.danVTednu(zac) + 6) % 7)), zadnji = dodaj(kon, (7 - L.danVTednu(kon)) % 7);
  for (let d = prvi; d <= zadnji; d = dodaj(d, 1)) dnevi.push(d);
  const celica = (d) => {
    const k = [], prost = L.prosto(d);
    let pod = +d.slice(8) === 1 || d === prvi ? L.imeMeseca(d).slice(0, 3) : "";
    if (d < zac || d > kon) k.push("zunaj");
    else if (d === kon) k.push("konec");
    else if (d === r.vroceno) k.push("vroceno");
    else if (d < r.vroceno) k.push("caka");
    else if (prost) k.push("prost");
    if (d === DANES) { k.push("danes"); pod = pod || "danes"; }
    return `<td class="${k.join(" ")}">${+d.slice(8)}${pod ? `<small>${pod}</small>` : ""}</td>`;
  };
  let v = "";
  for (let i = 0; i < dnevi.length; i += 7) v += `<tr>${dnevi.slice(i, i + 7).map(celica).join("")}</tr>`;
  return `<table class="dnevi" aria-hidden="true"><thead><tr>${["po", "to", "sr", "če", "pe", "so", "ne"].map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${v}</tbody></table>
    <p class="legenda" aria-hidden="true">${r.fikcija ? `<span><i style="background:repeating-linear-gradient(135deg,var(--celica) 0 5px,transparent 5px 8px)"></i>čaka na prevzem</span>` : ""}<span><i style="background:var(--fg)"></i>${r.v.odprema ? "odprema" : "vročeno"}</span><span><i style="background:#b5121f"></i>zadnji dan</span></p>`;
}
function narisiRok() {
  if (!L.veljaven(S.posta.datum) || !(S.posta.dni > 0)) { $("rok-izid").innerHTML = `<p class="se">Vpišite datum in število dni.</p>`; return; }
  const r = izracunajRok(), { v, p } = r, zakaj = r.surov !== r.konec ? L.prosto(r.surov) || "sodne počitnice" : null;
  const vrste = [];
  if (r.fikcija && r.novo) vrste.push([p.datum, "Kuverta je že v nabiralniku. Od 7. februarja 2027 poštar uradnih pisem ne nosi več nazaj na pošto."]);
  else if (r.fikcija) vrste.push([r.vroceno, `Do takrat lahko pismo prevzamete na pošti. Če ga ne, šteje ta dan za vročeno, tudi če je praznik ali nedelja.`]);
  else vrste.push([r.vroceno, v.odprema ? "Od tega dne štejemo rok. Datum je naveden na izračunu." : "Pismo je vročeno. Ta dan se v rok še ne šteje."]);
  vrste.push([dodaj(r.vroceno, 1), "Prvi dan roka."]);
  if (zakaj) vrste.push([r.surov, `Tu bi se rok iztekel, a je ${zakaj === "sodne počitnice" ? "čas sodnih počitnic" : zakaj}. Zato se premakne na prvi delovni dan.`]);
  else if (v.premik === false && L.prosto(r.konec)) vrste.push([r.konec, `Pozor: to je ${L.prosto(r.konec)}, rok pa se ne premakne. Oddajte prej.`]);
  if (r.fikcija && !r.novo) vrste.push(["", "Če pismo prevzamete prej, začne rok teči s prevzemom. Takrat izberite »Pismo sem že prevzel/a«."]);
  if (v.polovica) vrste.push(["", `Za polovično globo je varno plačati do ${datum(r.konec)}. Zakon dovoljuje še osem dni po pravnomočnosti, vendar preverite navodila na nalogu.`]);
  const naslov = `Zadnji dan za ${v.dejanje}`;
  $("rok-izid").innerHTML = `
    <p>${naslov}</p>
    <p class="zadnji">${L.imeDneva(r.konec)}, ${datum(r.konec)}</p>
    <p class="se">${r.ostane > 0 ? `Imate še ${r.ostane} ${oblika(r.ostane, "dan", "dneva", "dni", "dni")}.` : r.ostane === 0 ? "To je danes. Oddajte priporočeno po pošti in shranite potrdilo." : `Rok je potekel ${cezDni(r.ostane)}. Če je bil razlog za zamudo upravičen, takoj zahtevajte vrnitev v prejšnje stanje. Za to je časa zelo malo.`}</p>
    ${koledarcek(r)}
    <ul class="razlaga">${vrste.map(([d, o]) => `<li><b>${d ? kratko(d) : ""}</b><span>${varno(o)}</span></li>`).join("")}<li><b>Kam</b><span>${varno(v.kam)}</span></li><li><b>Pozor</b><span>${varno(v.opomba)}</span></li></ul>
    <div class="gumbi">${v.dopis ? `<a class="gumb" href="#dopisi" data-dopis="${v.dopis}" data-vroceno="${r.vroceno}">Napiši ${v.dejanje}</a>` : ""}
      ${r.ostane >= 0 ? vKoledar(naslov, r.konec, `${v.ime}. ${v.kam}`, "gumb svetel") : ""}
      ${r.ostane >= 0 && !VOKVIRU ? `<button type="button" class="gumb svetel" id="ics">Datoteka za koledar</button>` : ""}</div>
    <p class="vir">Vir: ${zunaj(v.vir)}</p>`;
}
function prenesiIcs() {
  const r = izracunajRok(), d = (x) => x.replaceAll("-", "");
  const vrst = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Modra kuverta//SL", "BEGIN:VEVENT", `UID:${d(r.konec)}-${r.v.id}@modra-kuverta`, `DTSTAMP:${d(DANES)}T000000Z`,
    `DTSTART;VALUE=DATE:${d(r.konec)}`, `DTEND;VALUE=DATE:${d(dodaj(r.konec, 1))}`, `SUMMARY:Zadnji dan za ${r.v.dejanje}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-P3D", `DESCRIPTION:Še tri dni za ${r.v.dejanje}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([vrst.join("\r\n")], { type: "text/calendar" }));
  a.download = "rok.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ---------- 4. dogodki ----------
function narisiDogodekIzbire() {
  $("dogodki-izbire").innerHTML = DOGODKI.map((d) => izbira("radio", "dogodek", d.id, d.ime, d.id === S.dogodek.id)).join("");
}
function narisiDogodekDatum() {
  const d = DOGODKI.find((x) => x.id === S.dogodek.id);
  $("dogodek-datum").innerHTML = `<label class="oznaka" for="d-datum">${varno(d.vprasanje)}</label><input id="d-datum" type="date" min="2020-01-01" max="2099-12-31" value="${S.dogodek.datum}">`;
}
function narisiKorake() {
  const d = DOGODKI.find((x) => x.id === S.dogodek.id), t0 = S.dogodek.datum;
  if (!L.veljaven(t0)) return;
  const vrste = d.koraki.map((k, i) => ({ ...k, i, dan: k.k(t0) }));
  const zDnem = vrste.filter((k) => k.dan).sort((a, b) => (a.dan < b.dan ? -1 : 1));
  $("dogodki-koraki").innerHTML = [...vrste.filter((k) => k.najprej), ...zDnem, ...vrste.filter((k) => !k.dan && !k.najprej)].map((k) => {
    const id = `${d.id}-${k.i}`, da = !!S.dogodek.opravljeno[id], n = k.dan ? razlika(DANES, k.dan) : null;
    return `<li class="korak${da ? " imam" : ""}"><input type="checkbox" id="k-${id}" data-korak="${id}"${da ? " checked" : ""}><div class="vsebina">
      <p class="k-datum${n !== null && n <= 14 && !da ? " nujno" : ""}">${k.dan ? `do ${datum(k.dan)}` : k.najprej ? "Najprej" : "Čim prej"}</p>
      <h3><label for="k-${id}" style="display:inline">${varno(k.ime)}</label></h3><p>${varno(k.o)}</p><p>${zunaj(k.v)}</p></div></li>`;
  }).join("");
}

// ---------- 5. dopisi ----------
const POSILJATELJ = [["ime", "Vaše ime in priimek"], ["naslov", "Vaš naslov"], ["kraj", "Kraj"]];
const dopis = () => DOPISI.find((d) => d.id === S.dopis.id);
function polje([k, napis, tip], pred = "d") {
  const v = varno(S.dopis.polja[k] || ""), id = `${pred}-${k}`;
  const vnos = Array.isArray(tip) ? `<select id="${id}" name="${k}">${tip.map((o) => `<option${o === S.dopis.polja[k] ? " selected" : ""}>${varno(o)}</option>`).join("")}</select>`
    : tip === "textarea" ? `<textarea id="${id}" name="${k}" rows="4">${v}</textarea>`
      : `<input id="${id}" name="${k}" type="${tip || "text"}" value="${v}"${tip === "date" ? ' min="2020-01-01" max="2099-12-31"' : ""}>`;
  return `<div class="polje"><label class="oznaka" for="${id}">${varno(napis)}</label>${vnos}</div>`;
}
function narisiDopisObrazec() {
  const d = dopis();
  $("dopis-obrazec").innerHTML = `<div class="polje"><label class="oznaka" for="d-izbor">Kaj potrebujete?</label><select id="d-izbor">${DOPISI.map((x) => `<option value="${x.id}"${x.id === d.id ? " selected" : ""}>${varno(x.ime)}</option>`).join("")}</select></div>
    ${d.polja.map((p) => polje(p)).join("")}
    ${POSILJATELJ.map((p) => polje(p)).join("")}
    ${/\/a\b/.test(d.besedilo({})) ? `<fieldset class="skupina"><legend>Kako naj piše o vas?</legend><div class="izbire">${izbira("radio", "spol", "a", "prejela", S.dopis.spol === "a")}${izbira("radio", "spol", "0", "prejel", S.dopis.spol === "0")}${izbira("radio", "spol", "", "prejel/a", S.dopis.spol === "")}</div></fieldset>` : ""}`;
}
function besediloDopisa() {
  const d = dopis(), f = S.dopis.polja, en = d.jezik === "en", prazno = (x, n) => (x || "").trim() || "_".repeat(n);
  let b = [
    `${prazno(f.ime, 24)}\n${prazno(f.naslov, 24)}`,
    `${prazno(f.kraj, 12)}, ${en ? kratko(DANES).replaceAll(" ", "") : datum(DANES)}`,
    `${prazno(f.prejemnik, 24)}${en ? "" : "\n" + prazno(f.prejemnikNaslov, 24)}`,
    `${en ? "Subject" : "Zadeva"}: ${d.zadeva(f)}`,
    d.besedilo(f),
    `${en ? "Yours faithfully," : "Lep pozdrav,"}\n\n\n${prazno(f.ime, 24)}`,
  ].join("\n\n");
  if (!en && S.dopis.spol) b = b.replace(/(l)\/a(?![\p{L}\d])/gu, S.dopis.spol === "a" ? "$1a" : "$1");
  return b;
}
function narisiDopis() {
  $("dopis").innerHTML = varno(besediloDopisa()).replace(/_{4,}|__\. __\. ____/g, (x) => `<span class="prazno">${x.replace(/_+/g, (y) => "_".repeat(Math.min(y.length, 26)))}</span>`);
}
function izberiDopis(id, vroceno) {
  S.dopis.id = id;
  if (vroceno) S.dopis.polja.vroceno = vroceno;
  narisiDopisObrazec(); narisiDopis();
}

// ---------- 6. koledar in noga ----------
function narisiKoledar() {
  $("znamke").innerHTML = KOLEDAR.filter(([d]) => d >= DANES).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([d, ime, opis, vir]) => {
    const n = razlika(DANES, d);
    return `<li><a class="znamka" target="_blank" rel="noopener" href="${varno(gKoledar(ime, d, opis + " Vir: " + vir.url))}"><span class="dan">${+d.slice(8)}</span><span class="mesec">${L.imeMeseca(d)} ${d.slice(0, 4)}</span><b>${varno(ime)}</b><span class="o">${varno(opis)}</span>${n <= 60 ? `<span class="cez">${varno(cezDni(n)).replace(" ", "<br>")}</span>` : ""}</a></li>`;
  }).join("");
}
function narisiNogo() {
  $("preverjeno").textContent = `(preverjeno ${datum(PREVERJENO)})`;
  $("viri-seznam").innerHTML = Object.values(VIRI).map((v) => `<li>${zunaj(v)}</li>`).join("");
}

// ---------- dogajanje ----------
const stevilo = (x, min, max) => { const n = parseFloat(String(x).replace(",", ".")); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null; };

function poslusaj() {
  $("primeri").addEventListener("change", (e) => {
    const x = PRIMERI.find((q) => q[0] === e.target.value);
    S.primer = x[0]; S.profil = kopija(x[2]); S.imam = {};
    narisiObrazec(); narisiSeznam(); shrani();
    const k = $("kuverta"); k.classList.remove("vstavi"); void k.offsetWidth; k.classList.add("vstavi");
  });
  const spremenjeno = () => {
    if (S.primer) { S.primer = ""; S.imam = {}; for (const r of document.querySelectorAll("[name=primer]")) r.checked = false; }
    prilagodi(); osveziVse();
  };
  $("obrazec").addEventListener("submit", (e) => e.preventDefault());
  $("obrazec").addEventListener("input", (e) => {
    const t = e.target, p = S.profil;
    if (t.type === "checkbox") p[t.name] = t.checked;
    else if (t.type === "radio") p[t.name] = t.value;
    else { const n = stevilo(t.value, +t.min, +t.max); if (n === null) return; p[t.name] = n; }
    spremenjeno();
  });
  $("obrazec").addEventListener("click", (e) => {
    const b = e.target.closest("[data-stevec]"); if (!b) return;
    const [, , min, max] = STEVCI.find((s) => s[0] === b.dataset.stevec);
    S.profil[b.dataset.stevec] = Math.min(max, Math.max(min, S.profil[b.dataset.stevec] + +b.dataset.za));
    spremenjeno();
  });
  $("seznam").addEventListener("change", (e) => {
    const id = e.target.dataset.imam; if (!id) return;
    if (e.target.checked) S.imam[id] = true; else delete S.imam[id];
    narisiSeznam(false);
    const star = $("p-" + id), nov = document.createElement("template");
    nov.innerHTML = vrstica(zadnjiSeznam.find((r) => r.id === id)); star.replaceWith(nov.content);
    document.querySelector(`[data-imam="${id}"]`).focus(); shrani();
  });

  $("posta-obrazec").addEventListener("submit", (e) => e.preventDefault());
  $("posta-obrazec").addEventListener("input", (e) => {
    const t = e.target, p = S.posta;
    if (t.name === "vrsta") p.dni = POSTA.find((x) => x.id === t.value).dni;
    p[t.name] = t.name === "dni" ? Math.round(stevilo(t.value, 0, 120) || 0) : t.value;
    if (t.type === "radio") { narisiPostaObrazec(); document.querySelector(`#posta-obrazec [name=${t.name}][value="${t.value}"]`).focus(); }
    narisiRok();
  });

  $("dogodki-izbire").addEventListener("change", (e) => { S.dogodek.id = e.target.value; narisiDogodekDatum(); narisiKorake(); shrani(); });
  $("dogodek-datum").addEventListener("input", (e) => { if (L.veljaven(e.target.value)) { S.dogodek.datum = e.target.value; narisiKorake(); shrani(); } });
  $("dogodki-koraki").addEventListener("change", (e) => {
    const id = e.target.dataset.korak; if (!id) return;
    if (e.target.checked) S.dogodek.opravljeno[id] = true; else delete S.dogodek.opravljeno[id];
    narisiKorake(); $("k-" + id).focus(); shrani();
  });

  $("dopis-obrazec").addEventListener("submit", (e) => e.preventDefault());
  $("dopis-obrazec").addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "d-izbor") { izberiDopis(t.value); $("d-izbor").focus(); return; }
    if (t.name === "spol") S.dopis.spol = t.value; else S.dopis.polja[t.name] = t.value;
    narisiDopis();
  });

  document.addEventListener("click", (e) => {
    const g = e.target.closest(".vec");
    if (g) razpri(g, g.getAttribute("aria-expanded") !== "true");
    const d = e.target.closest("[data-dopis]");
    if (d) izberiDopis(d.dataset.dopis, d.dataset.vroceno);
    if (e.target.id === "kopiraj-seznam") kopiraj(e.target, besediloSeznama());
    if (e.target.id === "kopiraj-dopis") kopiraj(e.target, besediloDopisa());
    if (e.target.id === "natisni") window.print();
    if (e.target.id === "ics") prenesiIcs();
    const m = $("meni");
    if (m.open && !sirok.matches && (e.target.closest(".meni a") || !e.target.closest(".meni"))) m.open = false;
  });
  $("izbrisi").addEventListener("click", () => {
    try { localStorage.removeItem(KLJUC); } catch { /* ni shrambe */ }
    S = zacetno(); narisiVse(); try { localStorage.removeItem(KLJUC); } catch { /* ni shrambe */ }
    $("izbrisi-stanje").textContent = "Odgovori so izbrisani.";
  });
  const sirok = matchMedia("(min-width: 900px)"), meni = () => { $("meni").open = sirok.matches; };
  sirok.addEventListener("change", meni); meni();
}
function narisiVse() {
  zig(); narisiPrimere(); narisiObrazec(); narisiSeznam();
  narisiPostaObrazec(); narisiRok();
  narisiDogodekIzbire(); narisiDogodekDatum(); narisiKorake();
  narisiDopisObrazec(); narisiDopis();
  $("dopis-gumbi").innerHTML = `<button type="button" class="gumb" id="kopiraj-dopis">Kopiraj dopis</button>${VOKVIRU ? "" : `<button type="button" class="gumb svetel" id="natisni">Natisni ali shrani PDF</button>`}`;
  narisiKoledar(); narisiNogo();
}
// Obrazec, višji od zaslona, se prilepi šele, ko je viden njegov spodnji rob.
function prilepi() {
  const mera = () => { for (const o of document.querySelectorAll(".obrazec")) o.style.setProperty("--lepi", Math.min(24, innerHeight - o.offsetHeight - 24) + "px"); };
  const opazuj = new ResizeObserver(mera);
  for (const o of document.querySelectorAll(".obrazec")) opazuj.observe(o);
  addEventListener("resize", mera);
}
function zazeni(prenos) {
  try { prevzemi(JSON.parse(localStorage.getItem(KLJUC))); } catch { /* ni shrambe */ }
  prevzemi(prenos);
  narisiVse(); poslusaj(); prilepi();
}
const hot = window.claude?.hot;
if (hot?.snapshot) hot.snapshot(() => S);
if (hot?.ready) hot.ready(zazeni); else zazeni();
