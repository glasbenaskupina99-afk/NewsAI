# Modra kuverta

Spletna stran, ki prebivalcem Slovenije pove, kaj jim pripada, koliko in do kdaj, izračuna zadnji dan za odgovor na uradno pošto in pripravi dopis.

Statična stran brez gradnje, strežnika in zunanjih zahtevkov. Odgovori ostanejo v brskalniku, imena in naslovi iz dopisov pa se ne shranijo niti tam.

```sh
cd kuverta
python3 -m http.server 8000   # http://localhost:8000
npm test                      # preizkusi izračunov (Node 20+)
```

| Datoteka | Vsebina |
| --- | --- |
| `podatki.js` | pravice, vrste pošte, dogodki, dopisi, koledar in viri |
| `logika.js` | prazniki, roki, lestvice in zneski (`Z`), brez DOM |
| `app.js` | prikaz in stanje |
| `tests/` | preizkusi izračunov |

## Vzdrževanje

Datum zadnjega pregleda je v `podatki.js` (`PREVERJENO`) in se izpiše v nogi. Zneske in roke je treba pregledati vsaj:

- **januarja**: minimalna plača, dohodninska lestvica in olajšave, dolgotrajna oskrba;
- **marca**: osnovni znesek minimalnega dohodka, dohodkovni razredi, otroški dodatek;
- **septembra**: državne štipendije;
- ob vsaki spremembi ZUP, ZDR-1 in ZDoh-2.

Od 7. februarja 2027 velja za upravno pošto novo vročanje (7 dni namesto 15). Preklop je že vgrajen (`NOVO_VROCANJE` v `logika.js`).

## Omejitve

Zneski so ocene. Stran ni državna in ne daje pravnih nasvetov. Pri rokih vedno velja pravni pouk v prejetem pismu.

Pisavi Archivo in Courier Prime sta pod licenco SIL OFL (`fonts/`).
