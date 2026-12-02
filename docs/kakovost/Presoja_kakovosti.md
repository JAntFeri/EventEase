# EventEase – presoja kakovosti po ISO/IEC 25040 (model kakovosti in specifikacija merjenja)

| | |
|---|---|
| **Dokument** | Model kakovosti, specifikacija merjenja in validacija metrik (naloga 7) |
| **Postopek** | ISO/IEC 25040 (proces vrednotenja kakovosti), koraki 1–3 |
| **Model kakovosti** | ISO/IEC 25010:2023 (model kakovosti izdelka) |
| **Mere** | po zgledu ISO/IEC 25023:2016 (oblika `X = A / B`) |
| **Predmet presoje** | EventEase, različica `f4bc0b0` (veja `jureQA`), produkcija na <https://eventeaseapp.up.railway.app/> |
| **Avtor** | Jure Antolič |
| **Datum** | 2. 12. 2026 |
| **Povezani dokumenti** | [Specifikacija testov](../testiranje/Specifikacija_testov.md) (zahteve FZ-01–FZ-19), [Poročilo testiranja](../testiranje/Porocilo_testiranja.md), [Sistemsko testiranje](../testiranje/Sistemsko_testiranje.md), [Poročilo avtomatizacije](../testiranje/Porocilo_avtomatizacije.md), [Upravljanje napak](../testiranje/Upravljanje_napak.md) |

**Meritev v tej nalogi ne izvajamo.** Dokument določa, *kaj* bomo merili, *kako* in *kdaj je rezultat sprejemljiv*. Rezultati prejšnjih nalog so navedeni samo kot utemeljitev izbire in mejnih vrednosti ter kot dokaz, da je metriko mogoče izmeriti.

---

## 1. Uvod in obseg

### 1.1 Postopek ISO/IEC 25040

ISO/IEC 25040 deli vrednotenje kakovosti izdelka na pet aktivnosti. Ta naloga pokriva prve tri.

| # | Aktivnost (ISO/IEC 25040) | Vsebina | V tem dokumentu |
|---|---|---|---|
| 1 | Vzpostavitev zahtev za vrednotenje | namen vrednotenja, deležniki, model kakovosti, izbor karakteristik, strogost | poglavji 2 in 3 |
| 2 | Specifikacija vrednotenja | izbor mer, kriteriji odločanja za mere, kriteriji odločanja za vrednotenje | poglavji 4 in 5 |
| 3 | Načrtovanje vrednotenja | vrstni red, orodja, okolje, odgovornosti | poglavje 6 |
| 4 | Izvedba vrednotenja | meritve, uporaba kriterijev | **ni del naloge** |
| 5 | Zaključek vrednotenja | poročilo, pregled, ravnanje s podatki | **ni del naloge** |

### 1.2 Namen vrednotenja

Odgovoriti na vprašanje: **ali je EventEase primeren za javno uporabo kot storitev brez registracije**, pri kateri organizator in udeleženci zaupajo aplikaciji svoje podatke in dogovor o terminu. Rezultat vrednotenja bo:

- odločitev *sprejeto / pogojno sprejeto / zavrnjeno* za vsako izbrano karakteristiko in za izdelek kot celoto,
- seznam metrik, ki ne dosegajo meje, kot vhod za prednostni vrstni red popravkov (dopolnitev seznama v [Upravljanju napak](../testiranje/Upravljanje_napak.md), poglavje 7).

### 1.3 Strogost vrednotenja

EventEase ni varnostno kritičen sistem (ne vpliva na zdravje, premoženje ali okolje), obdeluje pa **osebne podatke** (imena, e-naslovi) in je **javno dostopen** brez prijave. Zato izberemo **srednjo strogost**: meritve so ponovljive in avtomatizirane, kjer je to mogoče; uporabniški preizkus izvedemo z majhnim vzorcem (5 oseb); formalna certifikacija ni potrebna.

---

## 2. Predmet presoje in deležniki

### 2.1 Opis sistema

EventEase je spletna anketa za usklajevanje terminov. Organizator brez registracije ustvari anketo s termini in dobi dve povezavi: skrbniško (`admin_token`) in povezavo za udeležence (`share_token`). Udeleženci glasujejo (*da / če bo potrebno / ne*) in predlagajo nove termine. Organizator potrdi en termin, sistem pa vsem, ki so vnesli e-naslov, pošlje obvestilo s priponko `.ics`.

Arhitektura: en Docker vsebnik na Railway (nginx streže React SPA in posreduje `/api/` Zig strežniku `logic`), PostgreSQL, e-pošta prek Resend HTTP API.

Za presojo so pomembne naslednje lastnosti:

| Lastnost | Posledica za kakovost |
|---|---|
| Ni registracije, dostop samo z žetonom v URL | Vsa zaščita sloni na skrivnosti žetona in na preverjanju žetona na strežniku. |
| Javen API brez omejevanja hitrosti | Strežnik ne sme zaupati odjemalcu (vmesniku). |
| Udeleženec pride prek povezave, brez uvajanja | Vmesnik mora biti razumljiv v prvem poskusu. |
| En proces `logic` brez nadzornika (`Dockerfile`, `CMD`: `logic &` + `nginx`) | Sesutje procesa pomeni izpad API, nginx pa naprej vrača 502. |
| E-pošta prek zunanje storitve, sinhrono iz obdelave zahtevka | Odpoved zunanje storitve lahko vpliva na odziv aplikacije. |

### 2.2 Deležniki in njihove potrebe

| Deležnik | Kaj pričakuje | Vezane karakteristike |
|---|---|---|
| **Organizator** | da anketo hitro ustvari, da so glasovi pravilno prešteti, da potrjeni termin pride do vseh v pravilnem času, da tujec ne more zaključiti njegove ankete | funkcionalna ustreznost, varnost, zanesljivost |
| **Udeleženec** | da glasuje v nekaj sekundah s telefona, brez računa; da njegov e-naslov ne postane javen | zmožnost interakcije, varnost |
| **Razvijalec / skrbnik** (en študent) | da storitev teče brez nadzora, da je napake mogoče hitro najti in odpraviti | zanesljivost, vzdrževanost |
| **Mentor / ocenjevalec** | da je kakovost dokazana z merljivimi podatki | vse izbrane |

---

## 3. Model kakovosti

### 3.1 Pregled vseh karakteristik ISO/IEC 25010:2023

Pomembnost smo ocenili po dveh merilih: **posledica** slabe kakovosti za deležnike iz 2.2 in **dejansko tveganje**, ugotovljeno v prejšnjih nalogah (22 napak v MantisBT, sistemski testi).

| Karakteristika (ISO/IEC 25010:2023) | Pomembnost | Razlog |
|---|---|---|
| **Funkcionalna ustreznost** (*functional suitability*) | **visoka** | Bistvo izdelka je pravilen rezultat: prešteti glasovi, potrjen termin, pravilen čas v `.ics`. 3 od 5 napak visoke kritičnosti so funkcionalne (INC-06, EE-N04, EE-N03). |
| **Zanesljivost** (*reliability*) | **visoka** | Najresnejša znana napaka (EE-N01, *kritičen*) je sesutje strežnika, po katerem nihče ne zažene procesa znova. SINC-01: HTTP 500 tudi pri običajni obremenitvi. |
| **Varnost** (*security*) | **visoka** | Brez prijave je žeton edina zaščita. Znana je varnostna ranljivost *kritične* stopnje (EE-N02, odprt posrednik e-pošte) in napaka, ki tujcu dovoli pokvariti anketo (INC-06). Obdelujemo osebne podatke (GDPR). |
| **Zmožnost interakcije** (*interaction capability*, prej *usability*) | **visoka** | Udeleženci aplikacijo vidijo prvič in jo uporabijo enkrat; če glasovanje ni takoj jasno, se vrnejo v klepetalno skupino. Znana je ovira za dostopnost (EE-N16, *srednji*). |
| Učinkovitost delovanja (*performance efficiency*) | nizka | ST-01: p95 API 23 ms pri pričakovani konici, rezerva 60 × (ST-02). Tveganje je majhno in že dokumentirano. |
| Združljivost (*compatibility*) | srednja | Interoperabilnost `.ics` s koledarji (EE-N07) je pomembna, vendar jo delno pokrijemo s funkcionalno pravilnostjo (FU-4). Soobstoj ni relevanten. |
| Vzdrževanost (*maintainability*) | srednja | Pomembna za razvijalca (velik `routes.zig`, podvojena koda), ne pa neposredno za uporabnike. Delno jo že pokriva [Strategija testiranja](../Strategija_testiranja.md) (pokritost, mutacije). |
| Prilagodljivost (*flexibility*) | nizka | Namestitev je en Docker vsebnik; prilagodljivost okolju in razširljivost nista cilj študentskega projekta. |
| Varnost uporabe (*safety*) | nizka | Programska oprema ne more povzročiti telesne, materialne ali okoljske škode. |

### 3.2 Izbrane karakteristike in utemeljitev

Izbrali smo **štiri** karakteristike z visoko pomembnostjo. Vse štiri pokrivajo potrebe vsaj dveh deležnikov in pri vseh imamo dokaze o dejanskem tveganju.

#### K1 Funkcionalna ustreznost

*Stopnja, do katere izdelek zagotavlja funkcije, ki izpolnjujejo navedene in implicitne potrebe.*

EventEase obstaja samo zato, da skupina pride do **pravilnega skupnega termina**. Če se glas izgubi, če je potrjen termin druge ankete (INC-06) ali če `.ics` vpiše dogodek uro kasneje (EE-N04), aplikacija ni le slaba, temveč škodljiva: udeleženci pridejo ob napačnem času. Funkcionalna napaka se pri tej aplikaciji ne pokaže kot sesutje, temveč kot tiho napačen rezultat, zato jo je treba meriti izrecno.

Izbrane podkarakteristike:

| Podkarakteristika | Zakaj |
|---|---|
| **Funkcionalna popolnost** | Dokumentacija funkcionalnosti samo našteje (Specifikacija, 2.1). Preveriti je treba, ali so vse zahteve FZ-01–FZ-19 in obljube iz `Info_doc.pdf` (gumb za dodajanje v koledar) sploh izvedene. |
| **Funkcionalna pravilnost** | Glavno tveganje (glej zgoraj). |
| **Funkcionalna primernost** | Funkcije morajo omogočiti cilj brez nepotrebnih korakov (»brez registracije, brez kaosa«, README). |

#### K2 Zanesljivost

*Stopnja, do katere sistem izvaja določene funkcije pod določenimi pogoji določen čas.*

Anketa živi od nekaj dni do nekaj tednov; v tem času mora biti povezava ves čas uporabna, sicer udeleženci ne glasujejo. Arhitektura ima eno točko odpovedi (en proces `logic` brez samodejnega ponovnega zagona) in odvisnost od zunanje storitve (Resend). Znane napake EE-N01 (sesutje, *kritičen*), EE-N05 (uporaba sproščenega pomnilnika) in SINC-01 (HTTP 500 pri glasovanju) kažejo, da je tveganje realno. Skrbnik je en študent, ki storitve ne nadzoruje stalno, zato mora sistem odpovedi preživeti sam.

| Podkarakteristika | Zakaj |
|---|---|
| **Brezhibnost** (*faultlessness*, prej *maturity*) | Pogostost odpovedi pri običajni uporabi (SINC-01, EE-N01). |
| **Razpoložljivost** | Ključna za uporabnika: »povezava ne dela«. |
| **Odpornost na napake** | Neveljavni vhodi (INC-03) in odpoved e-pošte ne smejo podreti obdelave. |
| **Obnovljivost** | Po sesutju se proces danes ne zažene znova. |

#### K3 Varnost

*Stopnja, do katere izdelek ščiti informacije in podatke ter se brani pred napadi.*

Model brez prijave pomeni, da je **žeton v URL hkrati uporabniško ime in geslo**. Povezava za udeležence se deli po klepetalnicah in družbenih omrežjih (README), zato jo lahko dobi kdorkoli. Iz tega sledita dve zahtevi: (1) s povezavo za udeležence se ne sme dati narediti nič več kot glasovati, in (2) skrbniškega žetona se ne sme dati uganiti. Aplikacija hrani e-naslove (osebni podatki po GDPR). Znani sta ranljivost EE-N02 (*kritičen*) in INC-06.

| Podkarakteristika | Zakaj |
|---|---|
| **Zaupnost** | E-naslovi udeležencev in skrbniški žeton ne smejo uiti nepooblaščenim. |
| **Celovitost** | Brez skrbniškega žetona ne sme biti mogoče spremeniti ankete; vnosi ne smejo pokvariti podatkov ali drugih uporabnikov (XSS, SQLi). |
| **Odpornost** (*resistance*, nova v 2023) | Javen API brez prijave je izpostavljen zlorabi (pošiljanje neželene pošte, masovno ustvarjanje). |

Ne izberemo **avtentičnosti**, **odgovornosti** in **nezatajljivosti**: sistem namenoma nima identitete uporabnika, zato teh lastnosti ni mogoče zagotoviti brez spremembe koncepta izdelka. Avtentičnost žetona je zajeta v metriki VA-2.

#### K4 Zmožnost interakcije

*Stopnja, do katere lahko določeni uporabniki z izdelkom učinkovito in uspešno izmenjujejo informacije prek vmesnika.*

Konkurenčna prednost izdelka je preprostost. Udeleženec ne dobi navodil in ne bo prebral README; če v prvem poskusu ne razume, kako glasovati, je anketa neuspešna. Velik del uporabnikov odpre povezavo na telefonu. Organizator izvede nepovratno dejanje (potrditev), zato mora vmesnik preprečiti napake. Po Evropskem aktu o dostopnosti in WCAG mora biti storitev uporabna tudi s tipkovnico in bralnikom zaslona, česar danes ni (EE-N16).

| Podkarakteristika | Zakaj |
|---|---|
| **Prepoznavnost primernosti** in **učljivost** | Novi uporabnik mora brez pomoči opraviti nalogo. |
| **Operabilnost** | Glasovanje mora biti hitro. |
| **Zaščita pred napakami uporabnika** | Napačni vnosi (pretekli termin, prazen naslov) in nepovratna potrditev. |
| **Vključujočnost** (*inclusivity*, prej del *accessibility*) | Uporaba s tipkovnico, bralnikom zaslona, različnimi napravami. |

### 3.3 Model kakovosti EventEase (povzetek)

```
Kakovost izdelka EventEase
├── K1 Funkcionalna ustreznost
│   ├── Funkcionalna popolnost ............ FU-1
│   ├── Funkcionalna pravilnost ........... FU-2, FU-3, FU-4
│   └── Funkcionalna primernost ........... FU-5
├── K2 Zanesljivost
│   ├── Brezhibnost ....................... ZA-1, ZA-2
│   ├── Razpoložljivost ................... ZA-3
│   ├── Odpornost na napake ............... ZA-4, ZA-5
│   └── Obnovljivost ...................... ZA-6
├── K3 Varnost
│   ├── Zaupnost .......................... VA-1, VA-2
│   ├── Celovitost ........................ VA-3, VA-4
│   └── Odpornost ......................... VA-5, VA-6
└── K4 Zmožnost interakcije
    ├── Prepoznavnost primernosti, učljivost ZI-1, ZI-2
    ├── Operabilnost ...................... ZI-3
    ├── Zaščita pred napakami uporabnika .. ZI-4
    └── Vključujočnost .................... ZI-5
```

---

## 4. Specifikacija merjenja

### 4.1 Oblika specifikacije

Za vsako metriko navajamo:

- **Formula**: v obliki ISO/IEC 25023 (`X = A / B`, razpon in smer: »več je bolje« ↑ ali »manj je bolje« ↓). Kjer obstaja, je navedena sorodna mera iz ISO/IEC 25023 (npr. `FCp-1-G`).
- **Način merjenja**: orodje, okolje, postopek.
- **Kriterij odločanja**: dve mejni vrednosti.
  - **Cilj** ✅ – vrednost, ki pomeni dobro kakovost.
  - **Meja sprejemljivosti** ⚠️ – vrednost, pod katero (oz. nad katero) je rezultat **nesprejemljiv** ❌. Med mejo in ciljem je rezultat *sprejemljiv s pripombo*.
- **Kritična** (K): metrika, katere nesprejemljiv rezultat sam po sebi zavrne karakteristiko (poglavje 6.3).
- **Kdaj**: pogostost meritve.

Okolja:

| Oznaka | Okolje |
|---|---|
| **LOK** | lokalno `docker compose up --build` (kot v [Specifikaciji testov](../testiranje/Specifikacija_testov.md), 4.2); za e-pošto `DISABLE_EMAILS=false` in nadomestna storitev (glej ZA-5) |
| **CI** | GitHub Actions, `.github/workflows/ci.yml` (že vsebuje Playwright in smoke test) |
| **PROD** | <https://eventeaseapp.up.railway.app/> (samo neinvazivne meritve: razpoložljivost, glave, pasivni pregled) |

### 4.2 K1 Funkcionalna ustreznost

| ID | Podkarakteristika | Metrika in formula | Način merjenja | Cilj ✅ | Meja ⚠️ | K | Kdaj |
|---|---|---|---|---|---|---|---|
| **FU-1** | Funkcionalna popolnost | **Pokritost funkcijskih zahtev z izvedbo.** `X = A / B` ↑; A = zahteve, za katere obstaja delujoč potek v sistemu, B = vse zahteve (FZ-01–FZ-19 + 2 zahtevi iz `Info_doc.pdf`: gumb/povezava »dodaj v koledar« v e-pošti, predlaganje terminov). Sorodno: `FCp-1-G`. | Sledljivostna matrika zahteve → testni primer (TC) → rezultat. Zahteva šteje kot izvedena, če je vsaj en TC zanjo uspešen ali če je potek prikazan ročno (posnetek). Neizvedeno = ni nobenega poteka, ne glede na napake. | 100 % | ≥ 95 % (največ 1 manjkajoča neobvezna zahteva) | | pred izdajo |
| **FU-2** | Funkcionalna pravilnost | **Delež uspešnih funkcionalnih testnih primerov.** `X = A / B` ↑; A = uspešni TC (status `passed`, ne `expected-fail`), B = vsi izvedeni TC (18 iz TS-01–TS-03 + TC za FZ-19). Ločeno: `X_krit` za kritične primere (TC-02-01, TC-02-03, TC-02-04, TC-03-01, TC-03-03, TC-03-05, TC-03-07). Sorodno: `FCr-1-G`. | Playwright Test v CI (`tests/e2e/`), poročilo `rezultati.json`. Primeri z `test.fail()` (znane napake) se štejejo kot **neuspešni**. | X = 100 % | X ≥ 90 % in `X_krit` = 100 % | **K** | ob vsakem pushu (CI) |
| **FU-3** | Funkcionalna pravilnost | **Odprte funkcionalne napake po kritičnosti.** `N_krit+vis` ↓ = število odprtih napak vrste *Napaka* ali *Pomanjkljivost* s kritičnostjo *kritičen* ali *visok*; `N_sred` ↓ = enako za *srednji*. | Filter v MantisBT (projekt EventEase, stanje ≠ *razrešena/zaprta*), izvoz CSV. | `N_krit+vis` = 0, `N_sred` ≤ 1 | `N_krit+vis` = 0, `N_sred` ≤ 3 | **K** | tedensko, pred izdajo |
| **FU-4** | Funkcionalna pravilnost | **Časovna pravilnost potrjenega termina.** `X = A / B` ↑; A = testni termini, pri katerih se začetek in konec v (1) skrbniškem pogledu, (2) pogledu udeleženca, (3) e-pošti in (4) `.ics` (po uvozu v koledar v pasu Europe/Ljubljana) ujemajo z izbranim lokalnim časom; B = vsi testni termini (12: zimski in poletni čas, dan prehoda na poletni/zimski čas, 00:00, 23:00, 23:30, 29. 2., brskalnik v drugem pasu). | Avtomatiziran test (Playwright + razčlenitev `.ics` z ujemanjem `DTSTART`/`DTEND`), e-pošta ujeta v Mailpit ali v nadomestni storitvi Resend. Ročni uvoz v Google Calendar in Outlook za 2 termina. | 100 % | 100 % | **K** | pred izdajo |
| **FU-5** | Funkcionalna primernost | **Razmerje med najmanjšim potrebnim in dejanskim številom korakov.** `X = K_min / K_dej` ↑ za tri ključne naloge: ustvari anketo s 3 termini, glasuj o 3 terminih, potrdi termin. Korak = klik, tipkanje v eno polje ali prehod na nov zaslon. K_min = idealen potek, določen pred meritvijo (npr. glasovanje: ime + 3 izbire + oddaja = 5). Sorodno: `FAp-1-G`. | Analiza nalog (*cognitive walkthrough*) na podlagi posnetka zaslona s štetjem dogodkov (Playwright `page.on('click')`/vnos), na namizju in mobilnem pogledu (Pixel 7). | ≥ 0,8 za vsako nalogo | ≥ 0,6 za vsako nalogo | | pred izdajo |

### 4.3 K2 Zanesljivost

| ID | Podkarakteristika | Metrika in formula | Način merjenja | Cilj ✅ | Meja ⚠️ | K | Kdaj |
|---|---|---|---|---|---|---|---|
| **ZA-1** | Brezhibnost | **Delež odpovedi veljavnih zahtevkov pri pričakovani obremenitvi.** `X = A / B` ↓; A = veljavni zahtevki z odgovorom 5xx ali prekinjeno povezavo, B = vsi veljavni zahtevki. Sorodno: `RMa-3-G` (pogostost odpovedi). | k6 scenarij ST-01 (`tests/system/`, 150 VU, 10 min), LOK. Zahtevki so vsi veljavni (scenarij jih tako generira), zato je vsak 5xx odpoved. | 0 (0 × HTTP 500) | ≤ 0,01 % (1 na 10 000) | | pred izdajo |
| **ZA-2** | Brezhibnost | **Število sesutij procesa `logic` v testu vzdržljivosti.** `N_crash` ↓ = število sprememb PID ali izhodov procesa v 8 urah mešane obremenitve, ki vključuje **pošiljanje e-pošte** (10 % zahtevkov so glasovi z e-naslovom in potrditve), 20 VU. Dodatno: `MTBF = T / N_crash`. Sorodno: `RMa-2-G`. | k6 + nadomestna storitev Resend (ZA-5) + nadzor PID in RSS vsako minuto (`docker top`), gradnja **ReleaseSafe** in **ReleaseFast**. LOK. | 0 | 0 | **K** | pred izdajo |
| **ZA-3** | Razpoložljivost | **Razpoložljivost API v 30 dneh.** `X = T_delovanja / T_skupaj` ↑. Sistem »deluje«, če `GET /api/polls/share/<žeton testne ankete>` v 10 s vrne 200 in pravilen JSON. Preverjamo API, **ne** naslovne strani, ker nginx streže SPA tudi, ko `logic` ne teče. Sorodno: `RAv-1-G`. | Zunanji nadzor (npr. UptimeRobot ali `cron` + `curl` na ločenem strežniku) vsakih 60 s, 30 dni, PROD. Izpad = 2 zaporedni neuspešni preverjanji. Načrtovana vzdrževanja (redeploy) se štejejo kot izpad. | ≥ 99,5 % | ≥ 99,0 % | **K** | stalno, poročilo mesečno |
| **ZA-4** | Odpornost na napake | **Delež neveljavnih zahtevkov, obravnavanih brez notranje napake.** `X = A / B` ↑; A = neveljavni zahtevki z odgovorom 4xx **in** brez spremembe baze, B = vsi neveljavni zahtevki iz nabora (≥ 40: neveljaven JSON, manjkajoča polja, napačni tipi, neveljaven UUID, neznan status, termin tuje ankete, konec pred začetkom, prazen naslov, predolg niz 1 MB, glas po potrditvi). Sorodno: `RFt-1-G`. | Avtomatiziran API test (Playwright `request` ali skripta), primerjava števila vrstic v tabelah pred in po. LOK, CI. | 100 % | ≥ 95 % in 0 × 5xx | **K** | ob vsakem pushu (CI) |
| **ZA-5** | Odpornost na napake | **Delovanje ob odpovedi storitve e-pošte.** `X = A / B` ↑; A = potrditve in glasovi z e-naslovom, ki vrnejo pričakovan uspešen odgovor (2xx) v **≤ 2 s**, B = vsi taki zahtevki, ko je Resend (1) nedosegljiv, (2) vrne 500, (3) se ne odzove (časovna omejitev). | V vsebniku preusmerimo `api.resend.com` (`--add-host`) na nadomestni strežnik, ki po scenariju vrne 500 ali nikoli ne odgovori. 20 zahtevkov na scenarij. LOK. | 100 % | 100 % (čas ≤ 5 s) | | pred izdajo |
| **ZA-6** | Obnovljivost | **Čas samodejne obnove po sesutju (MTTR) in izguba podatkov.** `T_obn` ↓ = čas od `kill -9` procesa `logic` (oz. ponovnega zagona vsebnika) do prvega uspešnega odgovora API **brez človekovega posega**; `X_izg = A / B` ↓, A = potrjeni (2xx) zapisi, ki jih po obnovi ni v bazi, B = vsi potrjeni zapisi pred sesutjem. Sorodno: `RRe-1-G`. | 5 ponovitev med obremenitvijo 10 VU; nadzor kot pri ZA-3 s preverjanjem vsako sekundo. LOK (in enkrat na PROD-podobnem okolju Railway). | `T_obn` ≤ 30 s, `X_izg` = 0 | `T_obn` ≤ 120 s, `X_izg` = 0 | **K** | pred izdajo |

### 4.4 K3 Varnost

| ID | Podkarakteristika | Metrika in formula | Način merjenja | Cilj ✅ | Meja ⚠️ | K | Kdaj |
|---|---|---|---|---|---|---|---|
| **VA-1** | Zaupnost | **Izpostavljenost osebnih podatkov in skrivnosti.** `N_izp` ↓ = število različnih vrst zaupnih podatkov (e-naslov organizatorja, e-naslovi udeležencev, `admin_token`), ki jih lahko pridobi imetnik samo `share_token` (odgovori API, HTML, e-pošta udeležencu, glava `Referer` do tujih strani). Sorodno: `SCo-1-G`. | Pregled vseh odgovorov poti `/api/polls/share/...` (seznam polj JSON), samodejen test, ki v odgovoru išče `@` in žeton skrbnika; pregled glave `Referrer-Policy`. LOK, CI. | 0 | 0 | **K** | ob vsakem pushu (CI) |
| **VA-2** | Zaupnost (in avtentičnost žetona) | **Moč skrbniškega žetona.** (a) `H` ↑ = entropija žetona v bitih; (b) `G` = ali je žeton tvorjen s kriptografsko varnim generatorjem (da/ne); (c) `N_kol` ↓ = kolizije v 10⁶ ustvarjenih žetonih. | Pregled kode (`uuid.zig`, `routes.zig`, `main.zig`), statistični test (10⁶ žetonov, NIST SP 800-22 osnovni testi ali `ent`), ločeno pri sočasnem ustvarjanju iz več niti. LOK. | H ≥ 122 bit, G = da, `N_kol` = 0 | H ≥ 122 bit, G = da, `N_kol` = 0 | **K** | ob spremembi generatorja |
| **VA-3** | Celovitost | **Delež nepooblaščenih sprememb, ki jih strežnik zavrne.** `X = A / B` ↑; A = zahtevki za spremembo stanja, zavrnjeni s 4xx **brez spremembe baze**, B = vsi poskusi iz nabora (≥ 25: `share_token` na skrbniških poteh, izmišljen/spremenjen žeton, `slot_id` ali `suggestion_id` druge ankete, potrditev že potrjene ankete, glas po potrditvi, hkratne potrditve 10 ×). Sorodno: `SIn-1-G`. | Avtomatiziran API test, primerjava stanja baze; za sočasnost k6 ali `Promise.all`, 15 ponovitev. LOK, CI. | 100 % | 100 % | **K** | ob vsakem pushu (CI) |
| **VA-4** | Celovitost | **Delež vnosnih polj, odpornih na vrivanje.** `X = A / B` ↑; A = polja (naslov, opis, ime, e-pošta, predlog termina), pri katerih noben tovor iz nabora (SQLi, XSS, HTML v e-pošti, CRLF/glave v e-pošti, ≥ 30 tovorov) ne spremeni poizvedbe, ne izvede skripte v brskalniku in ne spremeni strukture e-pošte, B = vsa polja. | OWASP ZAP aktivni pregled (LOK), ročni tovori v Playwright (preverjanje `dialog` dogodkov), pregled ujete e-pošte v Mailpit/nadomestni storitvi. | 100 % | 100 % | **K** | pred izdajo |
| **VA-5** | Odpornost | **Ranljivosti iz samodejnih pregledov.** (a) `N_zap` ↓ = opozorila OWASP ZAP stopnje *High*/*Medium*; (b) `N_dep` ↓ = ranljivosti odvisnosti stopnje *high*/*critical* (`npm audit --omit=dev`, OSV-Scanner za `build.zig.zon`); (c) `X_gl = A / 5` ↑, A = prisotne varnostne glave izmed CSP, `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, `frame-ancestors`/`X-Frame-Options`, HSTS. | ZAP *baseline scan* (PROD, pasiven) in *full scan* (LOK); `npm audit` v CI; `curl -I`. | `N_zap(High)` = 0, `N_zap(Med)` = 0, `N_dep` = 0, `X_gl` = 100 % | `N_zap(High)` = 0, `N_zap(Med)` ≤ 2 z obrazložitvijo, `N_dep` = 0, `X_gl` ≥ 80 % | | tedensko (CI), pred izdajo |
| **VA-6** | Odpornost | **Odpornost proti zlorabi javnega API.** (a) `N_rele` ↓ = končne točke, ki brez veljavnega žetona sprožijo pošiljanje e-pošte poljubnemu naslovu; (b) `X_429 = A / B` ↑, A = zahtevki nad dogovorjeno mejo (npr. 20 anket ali 30 e-sporočil na IP na uro), zavrnjeni s 429, B = vsi zahtevki nad mejo. | Pregled usmerjevalnika (`main.zig`) in poskus na vsaki poti; k6 skripta z enega IP. LOK. | `N_rele` = 0, `X_429` ≥ 99 % | `N_rele` = 0, `X_429` ≥ 90 % | **K** (a) | pred izdajo |

### 4.5 K4 Zmožnost interakcije

| ID | Podkarakteristika | Metrika in formula | Način merjenja | Cilj ✅ | Meja ⚠️ | K | Kdaj |
|---|---|---|---|---|---|---|---|
| **ZI-1** | Prepoznavnost primernosti, učljivost | **Uspešnost nalog brez pomoči.** `X = A / B` ↑; A = naloge, ki jih nov uporabnik opravi pravilno brez pomoči in brez napačnega rezultata, B = vse dodeljene naloge. Naloge: T1 ustvari anketo s 3 termini in pošlji povezavo, T2 glasuj kot udeleženec, T3 sprejmi predlog in potrdi termin. Sorodno: `ULe-1-G`, `UAp`. | Moderiran uporabniški preizkus, **5 oseb**, ki aplikacije še niso videle (vsaj 2 na telefonu), metoda glasnega razmišljanja, posnetek zaslona. Izvajalec ne pomaga; po 3 min brez napredka je naloga neuspešna. | ≥ 90 % skupaj, vsaka naloga ≥ 4/5 | ≥ 80 % skupaj, vsaka naloga ≥ 3/5 | **K** | pred izdajo, po večjih spremembah vmesnika |
| **ZI-2** | Učljivost (zaznana uporabnost) | **Ocena SUS** (System Usability Scale), 0–100 ↑, povprečje udeležencev. | Slovenski prevod vprašalnika SUS (10 vprašanj), izpolnijo ga osebe iz ZI-1 takoj po preizkusu. | ≥ 80 | ≥ 68 | | skupaj z ZI-1 |
| **ZI-3** | Operabilnost | **Čas do oddaje glasu.** `T_glas` ↓ = mediana časa od odprtja povezave za udeležence do sporočila »Hvala, <ime>!« za anketo s 5 termini; dodatno `T_ust` = mediana časa ustvarjanja ankete s 3 termini. Sorodno: `UOp` (učinkovitost uporabe). | Iz posnetkov ZI-1 (časovni žigi), ločeno namizje/telefon. | `T_glas` ≤ 45 s, `T_ust` ≤ 2 min | `T_glas` ≤ 90 s, `T_ust` ≤ 4 min | | skupaj z ZI-1 |
| **ZI-4** | Zaščita pred napakami uporabnika | **Delež preprečenih ali jasno sporočenih napačnih vnosov.** `X = A / B` ↑; A = scenariji napačne uporabe, pri katerih vmesnik dejanje prepreči ali prikaže sporočilo v slovenščini, ki pove vzrok in rešitev, B = vsi scenariji (12: prazen naslov, naslov iz presledkov, neveljaven e-naslov, brez termina, pretekli dan, pretekla ura danes, termin čez polnoč, prazno ime, glas brez izbire, potrditev brez izbire, dvojni klik na »Potrdi«, zapustitev obrazca z neshranjenimi podatki). Nepovratna potrditev mora imeti korak potrditve. Sorodno: `UEp-1-G`. | Avtomatizirani scenariji Playwright (Chromium, Firefox) + ročna ocena besedila sporočil po kontrolnem seznamu (vzrok, rešitev, jezik). | 100 % | ≥ 90 % in 100 % za scenarije, ki vodijo v napačne podatke (pretekli termin, čez polnoč, dvojna potrditev) | **K** | ob vsakem pushu (avtomatski del) |
| **ZI-5** | Vključujočnost | **Skladnost z WCAG 2.1 AA.** (a) `N_axe` ↓ = kršitve stopnje *critical*/*serious*, ki jih najde axe-core na 5 zaslonih (začetna stran, čarovnik, povabilo, glasovanje, skrbniški pogled), svetla in temna tema; (b) `X_tip = A / 3` ↑, A = naloge T1–T3, opravljive **samo s tipkovnico**; (c) Lighthouse *Accessibility* (mobilno) ↑. | `@axe-core/playwright` v obstoječi zbirki e2e (CI); ročni preizkus s tipkovnico (Tab, Enter, presledek, puščice) in bralnikom zaslona NVDA/Orca za T2; Lighthouse CLI. | `N_axe` = 0, `X_tip` = 100 %, Lighthouse ≥ 95 | `N_axe` = 0, `X_tip` = 100 %, Lighthouse ≥ 90 | **K** | ob vsakem pushu (axe), pred izdajo (ročno) |

---

## 5. Validacija metrik

Za vsako metriko odgovorimo na tri vprašanja:

- **(a) Veljavnost:** ali metrika res meri izbrano podkarakteristiko, in kje so njene meje?
- **(b) Merljivost:** ali jo je na EventEase mogoče izmeriti (orodje, dostop, napor), in ali smo to preverili?
- **(c) Temelj mejne vrednosti:** od kod pride prag?

### 5.1 K1 Funkcionalna ustreznost

| ID | (a) Ali meri podkarakteristiko? | (b) Ali je merljiva na projektu? | (c) Na čem temelji meja? |
|---|---|---|---|
| **FU-1** | **Da.** Popolnost je po definiciji 25010 delež potrebnih funkcij, ki so prisotne, kar je točno `A/B`. Ločeno od pravilnosti: zahteva, ki obstaja, a deluje napačno, se tu šteje kot izvedena (napaka se pokaže v FU-2). **Meja:** rezultat je odvisen od kakovosti seznama zahtev; FZ-01–FZ-19 so obnovljene iz README in vmesnika, ne iz naročnikove specifikacije, zato lahko kakšna implicitna potreba manjka. | **Da.** Seznam zahtev in sledljivost do TC že obstajata ([Poročilo testiranja](../testiranje/Porocilo_testiranja.md), 5.2). Manjka samo ročni preizkus FZ-19 z delujočo e-pošto in preverba gumba »dodaj v koledar« iz `Info_doc.pdf`. Napor: ~1 h. | 100 % je naraven cilj za majhen nabor zahtev (21), ki jih je izdelek sam obljubil (README). Ena manjkajoča **neobvezna** zahteva (≈ 5 %) je sprejemljiva, ker ne prepreči osnovnega poteka ustvari → glasuj → potrdi. |
| **FU-2** | **Da, delno.** Uspešnost TC je posreden kazalnik pravilnosti: meri pravilnost na vzorcu vhodov, ki ga pokrivajo testi. **Meja:** ne zazna napak zunaj testnih primerov, zato jo dopolnjujeta FU-3 (vse znane napake) in FU-4 (ciljno časovno področje). Mutacijsko preverjanje iz naloge 5 (2/2 namerni napaki zaznani) kaže, da testi napake res zaznajo. | **Da, že se meri.** Zbirka Playwright teče v CI ob vsakem pushu in izdela `rezultati.json`. Treba je le dodati TC za FZ-19 in izračun `X_krit` v povzetku CI. | Kritični primeri pokrivajo izgubo ali okvaro glasov in potrditve, kar je bistvo izdelka (3.2), zato zanje ni tolerance (100 %). Za ostale (npr. sporočila, odzivne kode) dopuščamo 10 %, kar pri 19 TC pomeni največ 1 neuspešen nekritičen primer; to je skladno s pogosto prakso izhodnih kriterijev testiranja (npr. »100 % kritičnih, ≥ 90 % vseh«) iz ISO/IEC/IEEE 29119-3 predlog. |
| **FU-3** | **Da.** Odprte napake z vplivom na rezultat so neposreden dokaz nepravilnosti. Omejeno na vrsti *Napaka* in *Pomanjkljivost*, da ne mešamo varnostnih ranljivosti (VA) in napak v testih. **Meja:** šteje samo **znane** napake, zato je nizka vrednost lahko tudi posledica premalo testiranja; zato jo beremo skupaj s FU-2. | **Da.** MantisBT je nameščen, napake imajo obvezno polje *Vrsta* in *Resnost* ([Upravljanje napak](../testiranje/Upravljanje_napak.md), 4), izvoz CSV obstaja. | Pomen nivojev je definiran v 4.2 Upravljanja napak: *visok* = »izguba ali okvara podatkov, napačen termin pri udeležencih«. Izdaja s tako napako bi pomenila napačen rezultat pri uporabniku, zato 0. *Srednje* napake imajo po definiciji obvoz; do 3 jih sprejmemo, kar ustreza številu, ki ga en razvijalec odpravi v enem dvotedenskem ciklu (rok v MantisBT je 14 dni). |
| **FU-4** | **Da.** Termin je glavni izhodni podatek izdelka; metrika preverja, ali je izhod pravilen na vseh mestih, kjer ga uporabnik vidi. Ciljno izbrani robni termini (polnoč, prehod časa) so tam, kjer so bile najdene napake (INC-01, EE-N04, EE-N11). **Meja:** uvoz v koledarje testiramo samo za dva odjemalca. | **Da.** Mailpit je že v `compose.yaml`; za Resend pot uporabimo nadomestni strežnik iz ZA-5 in ujamemo vsebino. Razčlenitev `.ics` je preprosta (vrstice `DTSTART`). Časovni pas brskalnika nastavi Playwright (`timezoneId`). | Napačen čas termina je najhujša možna posledica za uporabnika (pride ob napačni uri), zato ni tolerance. Ker je B majhen (12), bi že en napačen termin pomenil sistematično napako (npr. pri vseh poletnih terminih), ne naključne. |
| **FU-5** | **Da.** Funkcionalna primernost v 25010 opisuje, ali funkcije omogočajo doseganje cilja brez nepotrebnih korakov; razmerje idealnih in dejanskih korakov to neposredno izraža. **Meja:** ne meri časa ali zadovoljstva (to je ZI-3, ZI-2); K_min je ocena raziskovalca, zato ga določimo in zabeležimo pred meritvijo. | **Da.** Štetje klikov in vnosov s Playwright je trivialno; posnetki obstajajo že iz naloge 3 (`docs/gifs/`). Napor ~2 h. | 0,8 pomeni največ 1 odvečen korak na 5 potrebnih, kar ustreza obljubi »brez kaosa«. Pod 0,6 (vsak tretji korak je odveč) bi bila preprostost, glavna prednost izdelka, izgubljena. Mejo smo določili sami, ker standard ne podaja vrednosti; pri prvi meritvi jo bomo preverili glede na rezultate ZI-1. |

### 5.2 K2 Zanesljivost

| ID | (a) Ali meri podkarakteristiko? | (b) Ali je merljiva na projektu? | (c) Na čem temelji meja? |
|---|---|---|---|
| **ZA-1** | **Da.** Brezhibnost je v 25010:2023 »stopnja, do katere sistem pri normalnem delovanju deluje brez napak«; delež odpovedi veljavnih zahtevkov pri normalni obremenitvi je njena neposredna operacionalizacija. Ker so zahtevki veljavni, je vsak 5xx napaka sistema, ne uporabnika. **Meja:** pokrije samo poti iz scenarija k6 (ne pokrije e-pošte; zato ZA-2). | **Da, že izmerjeno v nalogi 4.** Skripte k6 in [`analiza.py`](../../tests/system/analiza.py) obstajajo, z njimi smo našli SINC-01. Ponovitev traja 13 min. | Pri pričakovani konici ST-01 (~6 500 glasov v 10 min) meja 0,01 % pomeni največ ~1 izgubljen glas na konico. Za aplikacijo, katere naloga je zbiranje glasov, je vsak izgubljen glas viden uporabniku, zato je cilj 0. Prag v ST-01 (< 1 %) je bil prag zmogljivosti, za brezhibnost je prestrog le na videz: SINC-01 ima znan vzrok (nesinhroniziran generator), torej je 0 dosegljivo. |
| **ZA-2** | **Da.** Sesutje procesa je najhujša oblika odpovedi; MTBF je klasična mera brezhibnosti (`RMa-2-G`). Vključitev e-pošte je nujna, ker se EE-N01 pojavi samo takrat. **Meja:** 8 ur ne dokaže odsotnosti redkih napak; zato teste izvedemo z obema gradnjama (ReleaseSafe zazna napake pomnilnika, ki jih ReleaseFast skrije, glej EE-N05). | **Da.** EE-N01 smo že ponovili (7/8 sesutij) z enakim pristopom; nadzor PID je bil uporabljen v ST-02. Potrebna je nadomestna storitev Resend, ki ne pošilja prave pošte (ZA-5). Napor: priprava ~2 h, izvedba 8 h brez nadzora. | Ker `Dockerfile` procesa po sesutju ne zažene znova, vsako sesutje pomeni popoln izpad API do ročnega posega. Pri takšni posledici je edina sprejemljiva vrednost 0. |
| **ZA-3** | **Da.** Razpoložljivost je delež časa, ko je sistem dosegljiv in deluje (`RAv-1-G`). Preverjamo API z branjem prave ankete, ker bi preverjanje naslovne strani dalo lažno pozitiven rezultat (nginx deluje tudi brez `logic`). **Meja:** meri iz ene lokacije; izpad omrežja nadzornika bi se štel kot izpad sistema (zato 2 zaporedni preverjanji). | **Da.** Storitev je javna, testno anketo ustvarimo enkrat. Brezplačni nadzorniki (UptimeRobot: 5-min interval, ali lastni `cron`) zadoščajo. Edina omejitev: meritev traja 30 dni, zato jo je treba začeti pred ostalimi. | 99,5 % ≈ 3,6 h izpada na mesec. Railway za brezplačni/hobby paket ne daje SLA; ena instanca brez redundance in nekaj redeployev na mesec (vsak ~1–2 min) realno dosežeta 99,5–99,9 %. Ta raven je običajna za nekritične spletne storitve (npr. »dve devetki in pol«). Spodnja meja 99,0 % (~7 h/mesec) je točka, kjer bi udeleženec z veliko verjetnostjo naletel na izpad med enotedensko anketo. |
| **ZA-4** | **Da.** Odpornost na napake pomeni delovanje kljub napakam okolja ali vhoda; pravilna zavrnitev z 4xx in nespremenjena baza dokazujeta, da napačen vhod ni povzročil odpovedi ali okvare. **Meja:** nabor vhodov je končen; ne nadomesti fuzzinga. | **Da.** Del primerov že obstaja (TC-01-05, TC-02-05, INC-03), ogrodje za API teste v Playwright je pripravljeno. Štetje vrstic v bazi je en SQL. Napor ~3 h za razširitev nabora. | HTTP semantika (RFC 9110): napaka odjemalca je 4xx, 5xx pomeni napako strežnika. Javni API brez prijave mora biti odporen na **vsak** vhod, zato je cilj 100 %; 95 % s pogojem »nobenega 5xx« dopušča le napačno izbrano kodo 4xx (npr. 400 namesto 422). |
| **ZA-5** | **Da.** Odpornost na napake vključuje odpoved odvisnih komponent. E-pošta je v CLAUDE.md opisana kot »napake se zabeležijo in nikoli ne podrejo zahtevka«; metrika preveri, ali to drži tudi pri časovni omejitvi. **Meja:** simuliramo samo tri vrste odpovedi. | **Da.** URL Resend je v kodi fiksen, a `docker run --add-host api.resend.com:<IP>` ga preusmeri brez spremembe kode. Pri pregledu merljivosti smo opazili, da klic `curl` nima časovne omejitve (`--max-time`), zato pričakujemo, da bo scenarij (3) razkril težavo. | 2 s je meja, ki jo uporabnik še zaznava kot »takojšen« odziv po klasični Nielsenovi lestvici odzivnih časov (0,1 s / 1 s / 10 s), z rezervo. Normalen odziv je ~25 ms (ST-01). 5 s je zgornja meja, pri kateri uporabnik še ne ponovi klika (dvojna potrditev, EE-N06). |
| **ZA-6** | **Da.** Obnovljivost je zmožnost povrnitve delovanja in podatkov po odpovedi; MTTR in izguba podatkov sta njeni standardni meri (`RRe-1-G`, popolnost obnovljenih podatkov). Zahteva »brez človekovega posega« je bistvena, ker skrbnik ni stalno prisoten. **Meja:** ne pokrije obnove baze iz varnostne kopije (izven obsega, upravlja Railway). | **Da.** `kill -9` v vsebniku in `docker restart` sta enostavna. Pregled kode (`Dockerfile`, `CMD`) kaže, da se `logic` danes **ne zažene znova**, nginx pa ostane živ, zato vsebnik ne izstopi in Railway ga ne zažene znova. Metrika bo to pokazala kot neskončen `T_obn`. | 30 s: zagon `logic` z migracijami traja nekaj sekund, nadzornik (npr. zanka v `CMD`, `supervisord` ali ločen proces) ga zažene takoj. 120 s je čas, v katerem Railway ob izhodu vsebnika zažene novega (če se odpoved prenese na vsebnik). Izguba potrjenih podatkov ni sprejemljiva, ker PostgreSQL potrdi zapis šele po `COMMIT`; ST-02 (K5) je to že pokazal. |

### 5.3 K3 Varnost

| ID | (a) Ali meri podkarakteristiko? | (b) Ali je merljiva na projektu? | (c) Na čem temelji meja? |
|---|---|---|---|
| **VA-1** | **Da.** Zaupnost pomeni, da so podatki dostopni samo pooblaščenim. Imetnik `share_token` je v modelu brez prijave »kdorkoli, ki je dobil povezavo« in ni pooblaščen za e-naslove drugih ali za skrbniški žeton. **Meja:** ne zajame uhajanja prek strežniških dnevnikov ali Railway. | **Da.** Odgovori API so JSON, pregled polj je avtomatiziran. Pri preverjanju merljivosti smo v `routes.zig` (`getPoll`) opazili, da odgovor poti za udeležence vsebuje `organizer_email` in `participant_email` vseh glasovalcev, nginx pa ne nastavi `Referrer-Policy`, zato žeton v URL lahko uide prek glave `Referer`. Metrika torej pri prvi meritvi verjetno ne bo izpolnjena. | GDPR, načelo najmanjšega obsega podatkov (čl. 5(1)(c)) in celovitosti ter zaupnosti (čl. 5(1)(f)): e-naslovov udeležencev ni treba razkriti drugim udeležencem, zato ni dopustno nobeno uhajanje. OWASP ASVS v4 (V8 Data Protection, V3.5 žetoni ne smejo uhajati v URL/Referer). |
| **VA-2** | **Da.** Žeton je edini mehanizem dostopa; če ga je mogoče uganiti ali napovedati, zaupnost in celovitost ne obstajata. Entropija meri težavnost ugibanja, CSPRNG pa napovedljivost. **Meja:** statistični testi ne dokažejo kriptografske varnosti, zato je odločilen pregled kode (G). | **Da.** Pregled kode je takojšen: `main.zig` uporablja `std.Random.DefaultPrng` (Xoshiro256), ki je sicer zasejan iz `io.random`, a **ni kriptografsko varen** (stanje je mogoče izračunati iz nekaj izhodov) in si ga delijo niti (SINC-01). Kolizijski test je skripta s 10⁶ klici `POST /api/polls` ali enotski test `uuid.zig`. | UUIDv4 ima 122 naključnih bitov (RFC 9562), kar je več kot zahtevanih ≥ 64 bitov za identifikator seje (OWASP Session Management Cheat Sheet, ASVS V3.2.2). RFC 9562 (poglavje 6.9 *Unguessability* in *Security Considerations*) za UUID, ki morajo biti neuganljivi, priporoča CSPRNG (SHOULD); ker je pri nas UUID varnostna poverilnica, to priporočilo štejemo kot zahtevo. Ker je žeton dejansko geslo, ni razloga za razliko med ciljem in mejo. |
| **VA-3** | **Da.** Celovitost je zaščita pred nepooblaščeno spremembo podatkov. Nabor ciljno vsebuje napade na nadzor dostopa (OWASP Top 10 2021 A01 *Broken Access Control*), vključno z IDOR (`slot_id` tuje ankete, INC-06) in tekmami (EE-N06). **Meja:** sočasne napake so verjetnostne; 15 ponovitev ne dokaže odsotnosti, a je enako število kot pri odkritju EE-N06 (4/15). | **Da.** TC-03-05, TC-03-07 in skripta EE-N06 že obstajajo; dodati je treba sistematični nabor po vseh 5 poteh, ki spreminjajo stanje. | Vsaka uspešna nepooblaščena sprememba lahko trajno pokvari anketo (potrditev je nepovratna), zato 100 % brez tolerance. Skladno z ASVS V4 (*Access Control*): »nadzor dostopa se izvaja na strežniku in odpove varno«. |
| **VA-4** | **Da.** Vrivanje je najpogostejši način, kako vnos uporabnika pokvari podatke ali vpliva na druge uporabnike (OWASP Top 10 A03 *Injection*). E-pošta je vključena, ker vsebuje vnose organizatorja in se pošilja v imenu EventEase. **Meja:** ZAP in nabor tovorov ne najdeta vseh vrst; React privzeto ubeži izpis, zato je tveganje XSS predvsem v HTML e-pošti. | **Da.** Poizvedbe so parametrizirane (`$1`), ubežanje HTML e-pošte ima enotske teste ([Strategija testiranja](../Strategija_testiranja.md), `email_content.zig`). ZAP teče v Dockerju (`zaproxy/zap-stable`). Napor ~3 h. | Uspešno vrivanje je po definiciji ranljivost; ASVS V5 (*Validation, Sanitization and Encoding*) ne dopušča izjem. |
| **VA-5** | **Da, kot širok zaslon.** Samodejni pregledi merijo izpostavljenost znanim vrstam napadov in ranljivim komponentam, kar je del odpornosti. **Meja:** ZAP daje lažno pozitivne zadetke (zato »z obrazložitvijo«); `build.zig.zon` odvisnosti (httpz, pg.zig) imajo malo podatkov o ranljivostih, zato je pokritost backenda slabša. | **Da.** Vsa orodja so brezplačna in tečejo brez prijave; pasivni ZAP na PROD ne obremeni storitve. Pregled `nginx.conf` kaže, da trenutno ni nobene varnostne glave (`add_header` ni uporabljen), zato bo `X_gl` = 0 %. | 0 *High* je splošna praksa varnostnih vrat v CI (npr. ZAP *baseline* privzeto ne uspe pri FAIL pravilih). Glave izhajajo iz OWASP Secure Headers Project; 4 od 5 (80 %) dopušča odsotnost HSTS, ki ga lahko nastavi Railway pred aplikacijo. |
| **VA-6** | **Da.** Odpornost (*resistance*) v 25010:2023 pomeni ohranjanje delovanja ob zlonamernem napadu. Odprt posrednik e-pošte (EE-N02) in neomejeno ustvarjanje sta najlažja zloraba sistema brez prijave in škodita ugledu domene pošiljatelja. **Meja:** omejevanje po IP ne ustavi porazdeljenega napada. | **Da.** Usmerjevalnik ima 8 poti (`main.zig`, vrstice 47–54); pot `/api/polls/share-email` je brez žetona. Omejevanja ni v nginx (`limit_req`) ne v Zig, zato je `X_429` danes 0 %. Merjenje je skripta k6. | (a) Posrednik e-pošte je *kritična* ranljivost (MantisBT EE-N02) in krši pravila Resend o zlorabi, zato 0. (b) Konkretno mejo (20 anket/30 e-sporočil na uro) smo določili iz pričakovane uporabe: organizator v eni uri ne ustvari več kot nekaj anket; 99 % zavrnitev nad mejo dopušča netočnost drsnega okna. |

### 5.4 K4 Zmožnost interakcije

| ID | (a) Ali meri podkarakteristiko? | (b) Ali je merljiva na projektu? | (c) Na čem temelji meja? |
|---|---|---|---|
| **ZI-1** | **Da.** Učljivost in prepoznavnost primernosti se v 25010 nanašata na to, ali uporabnik prepozna, da izdelek ustreza njegovi nalogi, in se ga nauči uporabljati; uspešnost nalog **novih** uporabnikov **brez pomoči** to neposredno meri (ISO 9241-11: uspešnost). **Meja:** 5 oseb ne da statistično zanesljivega deleža (interval zaupanja je širok), zato je metrika predvsem diagnostična. | **Da.** Potrebnih je 5 prostovoljcev (sošolci, družina) in ~30 min na osebo; aplikacija je javno dostopna. Posnetek zaslona telefona omogoča sistem. | Nielsen in Landauer (1993): 5 uporabnikov najde ~85 % težav uporabnosti. Sauro (MeasuringU) navaja povprečno uspešnost nalog ~78 %; za tri preproste naloge izdelka, ki obljublja preprostost, zato zahtevamo nad povprečjem: 80 % meja, 90 % cilj. |
| **ZI-2** | **Da, kot zaznana uporabnost.** SUS je standardiziran in veljaven vprašalnik zaznane uporabnosti; dopolnjuje ZI-1 z vidika zadovoljstva. **Meja:** meri celoten vtis, ne posamezne podkarakteristike; pri 5 osebah je grob. | **Da.** Vprašalnik ima 10 vprašanj, izpolni se v 2 min; izračun je enostaven. | Bangor, Kortum, Miller (2008) in Sauro (2011): povprečna ocena SUS je **68**, ocena ≥ 80 ustreza »dobro/odlično« in zgornjim ~10 % izdelkov. |
| **ZI-3** | **Da.** Operabilnost pomeni, da je izdelek enostaven za upravljanje; čas opravila je standardna mera učinkovitosti (ISO 9241-11). **Meja:** čas vključuje branje in razmislek o terminih, ki ni odvisen od vmesnika; zato uporabimo mediano in fiksno anketo s 5 termini. | **Da.** Časovni žigi iz posnetkov ZI-1, brez dodatnega napora. | Glasovanje je ena odločitev o 5 terminih + ime: ocena po modelu KLM (*Keystroke-Level Model*) je ~20–30 s za izkušenega uporabnika; nov uporabnik porabi približno 1,5–2 ×, kar da 45 s. Zgornja meja 90 s je točka, kjer naloga preneha biti »hitra« v primerjavi z odgovorom v klepetalni skupini, ki ga izdelek nadomešča. |
| **ZI-4** | **Da.** Zaščita pred napakami uporabnika (25010) pomeni, da sistem prepreči napačno uporabo ali omogoči popravek. Scenariji so izbrani iz dejanskih najdenih napak (EE-N10–EE-N12, INC-01, EE-N06) in pravil iz vmesnika (FZ-02, FZ-03, FZ-13). Kontrolni seznam besedila preverja, ali je sporočilo res v pomoč (ne le, ali obstaja). **Meja:** samo predvideni scenariji. | **Da.** Del scenarijev že obstaja v Playwright (TC-01-02, TC-01-03, TC-03-02 in posnetki E1–E4 iz naloge 6). Dodati je treba 6 scenarijev. | Nielsenova hevristika št. 5 (*error prevention*) in ISO 9241-110 (*user error tolerance*). Scenariji, ki vodijo v napačne podatke pri drugih (pretekli ali napačen termin, dvojna potrditev), morajo biti 100 %, ker je posledica podobna funkcionalni napaki; pri kozmetičnih (npr. opozorilo ob zapustitvi obrazca) dopuščamo 1 od 12. |
| **ZI-5** | **Da.** Vključujočnost v 25010:2023 pomeni uporabnost za ljudi z različnimi zmožnostmi; WCAG 2.1 AA je uveljavljena operacionalizacija. Samodejni pregled (axe) najde ~30–40 % kršitev WCAG, zato je dodan ročni preizkus s tipkovnico in bralnikom zaslona. **Meja:** Lighthouse je delno podvojen z axe (uporablja isti pogon), zato ni kritičen sam po sebi. | **Da.** `@axe-core/playwright` se doda kot razvojna odvisnost v `tests/e2e/` in teče v obstoječem CI. Pri pregledu smo opazili, da ima `index.html` `lang="en"` kljub slovenskemu vmesniku (axe pravilo `html-lang-valid` ga ne zazna, ročni preizkus z bralnikom pa ga) in da so kartice terminov `<div onClick>` (EE-N16), zato `X_tip` danes ni 100 %. | WCAG 2.1 stopnje AA zahtevata EN 301 549 in Evropski akt o dostopnosti (velja za nove storitve od 28. 6. 2025); v Sloveniji ZDSMA za javni sektor. Uporaba s tipkovnico (WCAG 2.1.1) je stopnja A, zato ni tolerance. Lighthouse ≥ 90 je meja, ki jo Google označi kot »dobro« (zelena). |

### 5.5 Ugotovitve validacije

1. **Vse metrike so merljive** z orodji, ki so že v projektu (Playwright, k6, MantisBT, CI) ali so brezplačna (ZAP, axe, UptimeRobot). Najdaljša je ZA-3 (30 dni), zato jo začnemo prvo.
2. **Pri preverjanju merljivosti smo opazili** pomanjkljivosti, zaradi katerih bodo nekatere metrike ob prvi meritvi najverjetneje pod mejo: VA-1 (e-naslovi v odgovoru za udeležence), VA-2 (nekriptografski generator), VA-5 (ni varnostnih glav), VA-6 (ni omejevanja hitrosti, EE-N02), ZA-5 (`curl` brez časovne omejitve), ZA-6 (ni ponovnega zagona), ZI-5 (`lang="en"`, EE-N16). To ni meritev, ampak potrditev, da metrike lahko zaznajo dejanske težave.
3. **Meje brez zunanjega vira** (FU-5, VA-6 b, ZI-3) smo določili sami iz pričakovane uporabe. Pri prvi izvedbi jih je treba preveriti; če se izkažejo za nerealne, jih popravimo **pred** uporabo kriterijev, ne po njej.
4. **Metrike, ki se dopolnjujejo** (FU-2 + FU-3 + FU-4; ZI-1 + ZI-2 + ZI-3), so namenoma izbrane tako, da omejitev ene pokrije druga.

---

## 6. Načrt vrednotenja in kriteriji odločanja

### 6.1 Vrstni red in odgovornosti

V ekipi je en član (Jure Antolič), ki je izvajalec vseh meritev. Uporabniški preizkus (ZI-1–ZI-3) izvede z zunanjimi udeleženci.

| Faza | Metrike | Okolje | Trajanje |
|---|---|---|---|
| 0. Priprava | testna anketa na PROD, nadomestna storitev Resend, nabori vhodov (ZA-4, VA-3, VA-4), `@axe-core/playwright` | LOK | 1 dan |
| 1. Zagon dolgotrajne meritve | ZA-3 (začne teči 30 dni) | PROD | 30 dni (vzporedno) |
| 2. Samodejne meritve v CI | FU-2, ZA-4, VA-1, VA-3, ZI-4 (avt.), ZI-5 (axe), VA-5 (`npm audit`) | CI | ob vsakem pushu |
| 3. Pregledi | FU-1, FU-3, VA-2, VA-5 (ZAP, glave), VA-6 (a) | LOK, PROD | 1 dan |
| 4. Dinamični testi | ZA-1, ZA-2, ZA-5, ZA-6, FU-4, VA-4, VA-6 (b) | LOK | 2 dni (ZA-2 čez noč) |
| 5. Uporabniški preizkus | ZI-1, ZI-2, ZI-3, FU-5, ZI-5 (ročno) | PROD | 1 dan |
| 6. Uporaba kriterijev in poročilo | vse | – | 1 dan (naloga 4 in 5 ISO/IEC 25040) |

Vse meritve se izvedejo na **isti različici** (oznaka commita v poročilu), razen ZA-3, ki meri produkcijo, kakršna je.

### 6.2 Kriteriji odločanja za metriko

| Rezultat | Pomen |
|---|---|
| ✅ dosežen cilj | kakovost je dobra |
| ⚠️ med mejo in ciljem | sprejemljivo s pripombo; vpiše se izboljšava v MantisBT (resnost *nizek*) |
| ❌ meja ni dosežena | nesprejemljivo; vpiše se napaka v MantisBT (resnost vsaj *srednji*, za kritične metrike vsaj *visok*) |

### 6.3 Kriteriji odločanja za karakteristiko in izdelek

**Karakteristika** je:

- **sprejeta**, če so vse kritične (K) metrike vsaj ⚠️ in je ≥ 75 % vseh njenih metrik vsaj ⚠️;
- **pogojno sprejeta**, če so vse kritične metrike vsaj ⚠️, nekritičnih pa je ❌ več kot 25 %;
- **zavrnjena**, če je katera koli kritična metrika ❌.

**Izdelek** je primeren za javno uporabo, če so **vse štiri karakteristike sprejete** ali največ ena **pogojno sprejeta**. Če je zavrnjena **varnost** ali **funkcionalna ustreznost**, je izdelek zavrnjen ne glede na ostalo (napačen ali ukraden rezultat je hujši kot nedostopen).

Kriteriji so določeni **pred** meritvijo, da jih rezultati ne morejo vplivati.

### 6.4 Uporaba orodij in podatkov

Surovi rezultati (JSON k6, poročila Playwright in ZAP, izvoz MantisBT, odgovori SUS, posnetki) se shranijo v `docs/kakovost/dokazi/` po vzoru prejšnjih nalog. Posnetki uporabniškega preizkusa vsebujejo obraze ali glasove udeležencev le, če ti v to pisno privolijo; sicer se shranijo samo časovni žigi in zapiski.

---

## 7. Viri

- ISO/IEC 25010:2023 *Systems and software engineering – Systems and software Quality Requirements and Evaluation (SQuaRE) – Product quality model*.
- ISO/IEC 25040:2024 (prej 2011) *SQuaRE – Quality evaluation framework*.
- ISO/IEC 25023:2016 *SQuaRE – Measurement of system and software product quality*.
- ISO 9241-11:2018 (uporabnost: uspešnost, učinkovitost, zadovoljstvo) in ISO 9241-110:2020 (načela interakcije).
- ISO/IEC/IEEE 29119-3:2021 (testna dokumentacija).
- W3C, *Web Content Accessibility Guidelines (WCAG) 2.1*; ETSI EN 301 549; Direktiva (EU) 2019/882 (Evropski akt o dostopnosti).
- OWASP Application Security Verification Standard 4.0.3; OWASP Top 10 2021; OWASP Secure Headers Project; OWASP Session Management Cheat Sheet.
- RFC 9562 (UUID), RFC 9110 (HTTP semantika), RFC 5545 (iCalendar).
- Uredba (EU) 2016/679 (GDPR), člen 5.
- J. Brooke, *SUS: A quick and dirty usability scale*, 1996; A. Bangor, P. Kortum, J. Miller, *An Empirical Evaluation of the System Usability Scale*, 2008; J. Sauro, *A Practical Guide to the System Usability Scale*, 2011.
- J. Nielsen, T. K. Landauer, *A mathematical model of the finding of usability problems*, 1993; J. Nielsen, *10 Usability Heuristics*; J. Nielsen, *Response Times: The 3 Important Limits*.
- S. K. Card, T. P. Moran, A. Newell, *The Psychology of Human-Computer Interaction* (KLM), 1983.

---

## 8. Uporaba orodja Claude Code

Dokument je nastal v pogovoru z agentom Claude Code (Claude Opus 5.5) v okolju VS Code. Celoten pogovor je v [Pogovor_z_agentom.md](Pogovor_z_agentom.md).

| Korak | Kdo |
|---|---|
| Izbira karakteristik, formata, vira pogovora in navezave na obstoječe artefakte | agent je predlagal možnosti, odločil je avtor (vprašanja v pogovoru) |
| Načrt dokumenta | agent je predlagal, avtor je potrdil |
| Pregled obstoječih poročil in kode (`routes.zig`, `main.zig`, `Dockerfile`, `nginx.conf`) za utemeljitev in preverjanje merljivosti | agent |
| Besedilo modela, specifikacije in validacije | agent; avtor pregleda pred oddajo |

Agent meritev ni izvajal. Opažanja v 5.5 izhajajo iz branja kode, ne iz zagona sistema.
