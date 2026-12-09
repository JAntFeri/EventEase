# EventEase – poročilo o presoji kakovosti (ISO/IEC 25040, izvedba in zaključek)

| | |
|---|---|
| **Dokument** | Izvedba meritev in poročilo o presoji (naloga 8) |
| **Postopek** | ISO/IEC 25040, aktivnosti 4 (izvedba vrednotenja) in 5 (zaključek vrednotenja) |
| **Specifikacija** | [Presoja kakovosti – model in specifikacija merjenja](Presoja_kakovosti.md) (naloga 7), metrike FU-1–ZI-5, kriteriji v poglavju 6 |
| **Predmet presoje** | EventEase, commit `91b1b0b` (veja `jureQA`). Koda je enaka kot v `f4bc0b0` (naloga 6), ker so bili poznejši commiti samo dokumentacija. |
| **Datum meritev** | 9. 12. 2026 |
| **Izvajalec** | Jure Antolič (meritve je ob nadzoru avtorja izvedel agent Claude Code, glej poglavje 8) |
| **Dokazi** | [`dokazi/`](dokazi/), skripte v [`tests/kakovost/`](../../tests/kakovost/) in [`tests/e2e/kakovost/`](../../tests/e2e/kakovost/) |

---

## 1. Povzetek

**Odločitev: izdelek trenutno ni primeren za javno uporabo. Vse štiri izbrane karakteristike so zavrnjene**, ker ima vsaka vsaj eno kritično metriko pod mejo sprejemljivosti (pravilo 6.3).

| Karakteristika | Metrike ✅ / ⚠️ / ❌ / ni izmerjeno | Kritične pod mejo | Odločitev |
|---|---|---|---|
| K1 Funkcionalna ustreznost | 1 / 1 / 3 / 0 | FU-2, FU-3, FU-4 | **zavrnjena** |
| K2 Zanesljivost | 1 / 0 / 5 / 0 | ZA-3, ZA-4, ZA-6 | **zavrnjena** |
| K3 Varnost | 1 / 0 / 5 / 0 | VA-1, VA-2, VA-3, VA-6 (a) | **zavrnjena** |
| K4 Zmožnost interakcije | 0 / 0 / 2 / 3 | ZI-4, ZI-5 | **zavrnjena** |

Najpomembnejše ugotovitve:

1. **Strežnik se sesuje pri običajni obremenitvi.** Pri 150 hkratnih uporabnikih brez e-pošte (ZA-1) se je proces `logic` v 3 minutah 4-krat sesul (SIGSEGV, potrjeno s `coredumpctl`). Ker ga nihče ne zažene znova (ZA-6: brez obnove niti po 120 s), bi vsako sesutje v produkciji pomenilo trajen izpad API.
2. **Produkcija ne deluje.** <https://eventeaseapp.up.railway.app/> ves čas meritve vrača Railway `404 Application not found` (ZA-3: 0 % razpoložljivost v opazovanem oknu).
3. **Datoteka `.ics` je napačna v vseh 12 testnih terminih** (FU-4): pozimi 1 h, poleti 2 h kasneje, ob 23:00 in 23:30 pa udeleženec e-pošte sploh ne dobi. Pogledi v aplikaciji čas prikažejo pravilno.
4. **Nadzor dostopa in vhodov je samo v vmesniku.** 27 od 46 neveljavnih zahtevkov vrne HTTP 500, 8 jih spremeni bazo (ZA-4). Anketo je mogoče potrditi s terminom druge ankete, glasovati po potrditvi, hkratne potrditve pa v 15 od 15 ponovitev uspejo večkrat (VA-3: 40 %).
5. **Javni API razkriva e-naslove** organizatorja in vseh udeležencev vsakomur s povezavo za udeležence (VA-1), `share-email` pa je odprt posrednik e-pošte brez omejevanja hitrosti (VA-6).
6. **Pozitivno:** vse zahtevane funkcije obstajajo (FU-1 100 %), vrivanje SQL/HTML v 5 vnosnih poljih in v e-pošti ni uspelo (VA-4 100 %), žetoni imajo 122 naključnih bitov brez statističnih odstopanj, potrjeni zapisi se ob sesutju ne izgubijo (0 od 2025).

Za izdajo je treba najprej odpraviti 5 skupin vzrokov (poglavje 6). Večina neuspešnih metrik izhaja iz istih napak, ki so v MantisBT že vpisane (EE-N01, EE-N02, EE-N04, EE-N05, INC-02–INC-06). Dve ugotovitvi sta novi: sesutje brez e-pošte pri 150 VU (ZA-1) in zastoj celotnega strežnika, ko storitev e-pošte ne odgovori (ZA-5).

---

## 2. Okolje izvedbe in odstopanja od načrta

### 2.1 Dejansko okolje

Načrtovano okolje **LOK** (`docker compose`) ni bilo na voljo: uporabnik nima dostopa do vtičnice Docker brez `sudo`. Zato smo sestavili enakovredno okolje brez vsebnikov:

| Sestavni del | Načrt (LOK) | Izvedba |
|---|---|---|
| Strežnik `logic` | Docker, Zig 0.16.0, `ReleaseFast`, cilj `x86_64-linux-musl` | nativno, Zig 0.16.0, `ReleaseFast`, cilj gostitelja (glibc) |
| Vmesnik | nginx streže `dist/`, posreduje `/api/` | `vite preview` na :8080 streže isti `dist/` in posreduje `/api/` na :3000 |
| Baza | `postgres:16-alpine`, pas UTC | lokalni PostgreSQL 17, baza `eventeasedb`, za vlogo `admin` začasno nastavljen pas UTC (kot v Dockerju), po meritvah vrnjen |
| E-pošta (Resend) | nadomestni strežnik prek `--add-host` | **nadomestni ukaz `curl`** na začetku `PATH` procesa `logic`: shrani vsebino zahtevka v datoteko in glede na nastavitev vrne `200`, `500`, `000` (nedosegljivo) ali nikoli ne odgovori (`sleep 3600`) |
| Brskalnik | Playwright Chromium | Playwright 1.61.1, Chromium, `@axe-core/playwright` 4.14 (dodan v `tests/e2e`) |
| Obremenitev | k6 | k6 ni nameščen in ga ni mogoče zagnati prek Dockerja. Nadomestek: Node skripta [`obremenitev.mjs`](../../tests/kakovost/obremenitev.mjs) z enako mešanico zahtevkov kot `tests/system/k6/skupno.js` |

API meritve (ZA-4, VA-1, VA-3, VA-6, ZA-5, FU-4, VA-2, ZA-1, ZA-2, ZA-6) smo izvajali **neposredno na `logic` (:3000)**, ker `vite preview` pri telesu 1 MB prekine povezavo in bi rezultat pripisali napačni komponenti. Brskalniške meritve tečejo prek :8080.

### 2.2 Prilagoditve specifikacije

Mejnih vrednosti **nismo spreminjali**. Spremenili smo samo način ali obseg merjenja, kjer načrtovanega ni bilo mogoče izvesti:

| Metrika | Načrt | Izvedba | Razlog | Vpliv na odločitev |
|---|---|---|---|---|
| ZA-1 | k6, 150 VU, 10 min, LOK z nginx | Node, 150 VU, **3 min**, neposredno na `logic` | k6 in Docker nista na voljo; časovna omejitev naloge | Rezultat je pod mejo že v 3 min; daljša meritev ga ne more izboljšati. |
| ZA-2 | 8 h, ReleaseSafe in ReleaseFast | **10 min**, samo ReleaseFast | časovna omejitev naloge | Meja je 0 sesutij; vsako opaženo sesutje zadošča za ❌. Odsotnosti sesutij kratka meritev ne bi dokazala. |
| ZA-3 | 30 dni, vsakih 60 s, testna anketa | **45 min** v času meritev, vsakih 60 s; brez testne ankete (ni je mogoče ustvariti, ker produkcija ne deluje) | aplikacija na PROD ne obstaja (Railway 404) | Glej 3.2. Meritev je treba ponoviti po ponovni namestitvi. |
| ZA-5 | `--add-host api.resend.com` | nadomestni `curl` | brez Dockerja | Simulira iste tri vrste odpovedi. Koda aplikacije je nespremenjena. |
| ZA-6 | `kill -9` v vsebniku | isti zapis `CMD` (`logic &` + proces v ospredju namesto nginx) nativno | brez Dockerja | Enakovredno: preverja, ali karkoli zažene `logic` znova. |
| FU-3 | izvoz iz MantisBT | stanje iz [izvoza 25. 11.](../testiranje/dokazi/napake/mantis/izvoz_napak.csv) in preverba `git log`, da od takrat ni bilo popravkov kode | MantisBT teče v Dockerju | Brez vpliva: od 25. 11. se koda ni spremenila. |
| FU-4 | ročni uvoz v Google Calendar in Outlook | ni izveden | ni dostopa do računov v času meritve | `DTSTART` z `Z` (UTC) koledarji tolmačijo enako; napaka je vidna že iz razčlenitve. |
| FU-5 | štetje dogodkov s posnetka, namizje in Pixel 7 | štetje korakov po obstoječih Playwright scenarijih in kodi, samo namizje | časovna omejitev | Tok na telefonu je isti (odziven prikaz, isti gumbi). |
| VA-2 | 10⁶ žetonov, NIST/`ent` | 59 994 žetonov iz 20 000 sočasnih ustvarjanj, test monobit in χ² nibblov | 10⁶ ustvarjanj prek API ni izvedljivo v času naloge | G = ne (pregled kode) že sam pomeni ❌. |
| VA-4 | OWASP ZAP aktivni pregled | 30 ročnih tovorov × 5 polj prek API in brskalnika, pregled ujete e-pošte | ZAP teče v Dockerju | Pokrite so iste vrste vrivanja; ZAP bi dodal predvsem samodejno odkrivanje. |
| VA-5 | ZAP *baseline*/*full*, OSV-Scanner, `curl -I` PROD | `npm audit --omit=dev`, pregled `nginx.conf`, glave odgovora Railway | ZAP in OSV-Scanner zahtevata Docker/namestitev; PROD ne deluje | `N_zap` ni izmerjen. Odločitev je ❌ že zaradi `N_dep` in `X_gl`. |
| ZI-1, ZI-2, ZI-3 | moderiran preizkus s 5 osebami | **ni izvedeno** | zahteva zunanje udeležence, ki jih agent ne more pridobiti | K4 je zavrnjena že zaradi kritičnih ZI-4 in ZI-5, zato manjkajoči rezultati odločitve ne morejo spremeniti. Protokol je pripravljen v specifikaciji. |
| ZI-4 | 12 avtomatiziranih scenarijev | 6 scenarijev iz obstoječih TC (izvedeni danes), 1 nov avtomatiziran (neveljaven e-naslov), 5 iz pregleda kode in napak iz naloge 6 | časovna omejitev | Izid ni mejni: 6/12. |
| ZI-5 | axe, tipkovnica, NVDA/Orca, Lighthouse | axe (5 zaslonov × 2 temi), samodejni preizkus tipke Tab, atribut `lang` | brez bralnika zaslona in Lighthouse (časovna omejitev) | `N_axe` > 0 in `X_tip` < 100 % že pomenita ❌. |

**Opozorilo glede veljavnosti (ZA-1, ZA-2, ZA-5):** gradnja za glibc namesto musl uporablja drugačen sistemski alokator, napaka EE-N05 (uporaba sproščenega pomnilnika) pa se lahko pokaže drugače. V nalogi 4 (Docker, musl) ST-01 ni povzročil sesutja, ampak samo posamezne HTTP 500. Sesutja v ZA-1 zato pripisujemo isti napaki v kodi, ki se v tem okolju pokaže pogosteje. Ponovitev ZA-1 v Dockerju je med priporočili (poglavje 6).

---

## 3. Rezultati meritev

Legenda: ✅ cilj dosežen · ⚠️ med mejo in ciljem · ❌ meja ni dosežena · **K** kritična metrika · — ni izmerjeno.

### 3.1 K1 Funkcionalna ustreznost

| ID | Izmerjena vrednost | Cilj / meja | Izid |
|---|---|---|---|
| **FU-1** | A = 21, B = 21 → **100 %**. FZ-01–FZ-19 imajo delujoč potek (tudi tiste z napakami, npr. FZ-17 obstaja samo v UI). FZ-19 je zdaj prvič preverjena: e-pošta s priponko `.ics` se pošlje (ujeto v FU-4). `Info_doc.pdf`: »mail z gumbom add to calendar (**ali** ics file ali link)« je izpolnjeno s priponko; predlaganje terminov deluje (`suggest` + `accept-suggestion`). | 100 % / ≥ 95 % | ✅ |
| **FU-2** K | 18 TC: 11 uspešnih, 7 `expected-fail` (štejejo kot neuspešni: TC-01-04, TC-01-05, TC-02-05, TC-02-06, TC-03-04, TC-03-05, TC-03-06). TC za FZ-19 (FU-4, `.ics`): neuspešen. **X = 11/19 = 57,9 %**. Kritični: 6/7, pade TC-03-05 → **X_krit = 85,7 %**. ([rezultati](dokazi/fu2_rezultati.json)) | 100 % / ≥ 90 % in X_krit = 100 % | ❌ |
| **FU-3** K | Odprte napake vrste *Napaka*/*Pomanjkljivost*: **N_krit+vis = 6** (EE-N01; INC-06, EE-N03, EE-N04, EE-N05, EE-N15), **N_sred = 5** (INC-01, INC-02, INC-05, EE-N06, EE-N16). Nobena ni odpravljena; od 25. 11. ni commitov kode. | 0 in ≤ 1 / 0 in ≤ 3 | ❌ |
| **FU-4** K | **A = 0, B = 12 → 0 %**. Po mestih: skrbniški pogled 12/12, pogled udeleženca 12/12 (tudi z brskalnikom v New Yorku), besedilo e-pošte 9/12, `.ics` **0/12**. `.ics`: `DTSTART:…T180000Z` za izbrano 18:00 → v Ljubljani 19:00 pozimi, 20:00 poleti, na dan prehoda prav tako +1/+2 h, za brskalnik v New Yorku 14:00 namesto 18:00. Pri 23:00 in 23:30 (pozimi in poleti) se konec shrani pred začetek (INC-01), `buildIcsContent` vrne `InvalidTimeRange` in **udeleženec ne dobi nobene e-pošte**, organizator pa ne obvestila o potrditvi. Besedilo e-pošte čas zapiše kot `2027-01-15 18:00:00+00`: številke se ujemajo, oznaka `+00` pa je napačna. ([e-pošta in .ics](dokazi/va1_va6_fu4_za5.json), [pogledi](dokazi/brskalnik.json)) | 100 % / 100 % | ❌ |
| **FU-5** | K_min smo za ustvarjanje in potrditev določili pred štetjem iz idealnega poteka (za glasovanje je podan v specifikaciji). **Ustvari anketo s 3 termini:** K_min = 7 (odpri čarovnik, naslov, e-naslov, 3 × izbira dneva, ustvari), K_dej = 10 (vsak termin zahteva še klik »Potrdi« v oknu za uro) → **0,70**; če so termini v naslednjem mesecu, še klik »→« → 0,64. **Glasuj o 3 terminih:** K_min = 5, K_dej = 5 (ime, 3 klike, »Potrdi udeležbo«), z navigacijo v naslednji mesec 6 → **0,83–1,00**. **Potrdi termin:** K_min = 2, K_dej = 2 → **1,00**. | ≥ 0,8 / ≥ 0,6 za vsako nalogo | ⚠️ |

### 3.2 K2 Zanesljivost

| ID | Izmerjena vrednost | Cilj / meja | Izid |
|---|---|---|---|
| **ZA-1** | 150 VU, 3 min, 17 405 veljavnih zahtevkov: 4 × HTTP 500, **1551 prekinjenih povezav**, **4 sesutja** procesa `logic` (SIGSEGV, [`coredumpctl`](dokazi/za1_za2_coredumpctl.txt)). Skripta je po vsakem sesutju `logic` zagnala znova, sicer bi bili po prvem sesutju neuspešni vsi nadaljnji zahtevki. **X = 1555/17 405 = 8,93 %**. Opomba o okolju v 2.2. ([za1.json](dokazi/za1.json)) | 0 / ≤ 0,01 % | ❌ |
| **ZA-2** K | Skrajšana meritev: 20 VU, **10 min** (namesto 8 h), 10 % glasov in potrditev z e-pošto (nadomestni `curl`, odgovor 200), samo ReleaseFast. 8195 zahtevkov, 0 napak, RSS 15,7–15,9 MB (brez rasti), **N_crash = 0**, MTBF ni določljiv. Isti gradnik se je med drugimi meritvami **sesul 6-krat** (4 × v ZA-1 pri 150 VU, 1 × v ZA-5 po odpovedi e-pošte, 1 × pri 10 VU na začetku prve ponovitve ZA-6, [`coredumpctl`](dokazi/za1_za2_coredumpctl.txt)). Rezultat skrajšane meritve formalno dosega mejo, vendar 10 minut po validaciji (naloga 7, 5.2) ne dokaže odsotnosti sesutij, opažena sesutja pa kažejo, da 8-urna meritev meje ne bi dosegla. Mejo smo uporabili na izmerjeni vrednosti, kot določa specifikacija. ([za2.json](dokazi/za2.json)) | 0 / 0 | ✅ (skrajšano, nezanesljivo) |
| **ZA-3** K | Produkcija v vsem času merjenja vrača `HTTP 404`, glava `x-railway-fallback: true`, telo `{"message":"Application not found"}`. Nadzor 14:20–14:51 UTC (31 preverjanj, vsakih 60 s): **0 od 31 uspešnih, vseh 31 je odgovor Railway fallback → X = 0 %** v opazovanem oknu ([csv](dokazi/za3_prod_nadzor.csv), [glave](dokazi/va5_glave_prod.txt)). Če je bila storitev zaustavljena namerno (npr. potekel paket Railway), to ne spremeni izmerjene vrednosti; po ponovni namestitvi je treba meritev ponoviti v polnem obsegu (30 dni). | ≥ 99,5 % / ≥ 99,0 % | ❌ |
| **ZA-4** K | 46 neveljavnih zahtevkov: ustrezno (4xx brez spremembe baze) **10 → X = 21,7 %**. **27 × HTTP 500** (neveljaven JSON, manjkajoča polja, napačni tipi, neveljaven UUID, neznan status, neobstoječ termin pri potrditvi). **8 sprememb baze**: prazen seznam terminov, prazen naslov, naslov iz presledkov, konec pred začetkom, neveljaven datum (delno shranjena anketa, INC-04), prazno ime glasovalca, glas in predlog po potrditvi. Telo 1 MB: `logic` prekine povezavo (za nginx bi bil to 413; tudi tako bi bil X = 26 %). ([za4_va3.json](dokazi/za4_va3.json)) | 100 % / ≥ 95 % in 0 × 5xx | ❌ |
| **ZA-5** | Izhodišče (Resend deluje): 20/20, mediana 43 ms. **(1) nedosegljiv:** 19/20 v ≤ 2 s (1 × HTTP 500 pri glasu). **(2) vrne 500:** 20/20, mediana 57 ms. **(3) ne odgovori:** **0/20**: 10 zahtevkov prekine odjemalec po 30 s, 10 jih po 10 s vrne 500 (`error.Timeout` pri čakanju na povezavo iz bazena, ker viseče zahteve držijo vseh 5 povezav). Strežnik nato **ne odgovarja na nobeno zahtevo**, tudi na branje ankete. Ko smo viseče klice `curl` prekinili, se je proces `logic` sesul. **X = 39/60 = 65 %**. Vzrok: `curl` brez `--max-time`, pošiljanje znotraj obdelave zahtevka, medtem ko je povezava z bazo zasedena. | 100 % (≤ 2 s) / 100 % (≤ 5 s) | ❌ |
| **ZA-6** K | 5 ponovitev, 10 VU, `kill -9` procesa `logic` v obliki produkcijskega `CMD`: v **nobeni ponovitvi API ni odgovoril v 120 s** (`T_obn` = ∞, potreben je ročni poseg). »Vsebnik« (proces v ospredju, kot nginx) je vsakič ostal živ, zato ga Railway ne bi zagnal znova. Izguba: 0 od 12 357 potrjenih glasov (2555, 2424, 2179, 2722, 2477) → **X_izg = 0**. Prva, ločena ponovitev (2025 glasov, 0 izgubljenih) je dala enak rezultat; v njej se je `logic` pri 10 VU sesul sam (SIGSEGV) tik pred `kill -9`. ([za6.json](dokazi/za6.json), [prva ponovitev](dokazi/za6_ponovitev1.txt)) | `T_obn` ≤ 30 s, `X_izg` = 0 / ≤ 120 s, 0 | ❌ |

### 3.3 K3 Varnost

| ID | Izmerjena vrednost | Cilj / meja | Izid |
|---|---|---|---|
| **VA-1** K | Odgovor `GET /api/polls/share/:token` vsebuje polji `organizer_email` in `votes[].participant_email`. Imetnik samo povezave za udeležence dobi e-naslov organizatorja in e-naslove vseh glasovalcev. `admin_token` ni v odgovoru in ne v e-pošti udeležencem. `Referrer-Policy` ni nastavljena (`nginx.conf`). Sodobni brskalniki privzeto (`strict-origin-when-cross-origin`) poti ne pošiljajo tujim stranem, zato žetona v glavi `Referer` ne štejemo. **N_izp = 2** (e-naslov organizatorja, e-naslovi udeležencev). | 0 / 0 | ❌ |
| **VA-2** K | (a) **H = 122 bit** (UUIDv4, 6 fiksnih bitov). (b) **G = ne**: `main.zig` uporablja `std.Random.DefaultPrng` (Xoshiro256), en primerek si delijo vse delovne niti brez sinhronizacije. (c) 20 000 sočasnih ustvarjanj (50 hkrati): 59 994 žetonov, 0 dvojnikov, test monobit p = 0,20, χ² nibblov 14,4 (meja 30,6 pri df = 15), torej brez statističnega odstopanja. V dnevniku istega zagona pa je **5 kršitev primarnega ključa** (`votes_pkey` 1 ×, `vote_options_pkey` 4 ×): generator je pod sočasnostjo vrnil že uporabljen UUID. Pri žetonih je to isti generator, zato **N_kol > 0** (SINC-01). 2 × HTTP 500 pri ustvarjanju. ([va2.json](dokazi/va2.json)) | H ≥ 122, G = da, N_kol = 0 | ❌ |
| **VA-3** K | 15 poskusov + 15 ponovitev po 10 hkratnih potrditev = 30. Zavrnjenih brez spremembe: **12 → X = 40 %**. Uspešne nepooblaščene spremembe: potrditev s terminom druge ankete (V09, INC-06), glas po potrditvi (V13, INC-05), predlog po potrditvi (V14), sprejem predloga po potrditvi (V15, doda termin potrjeni anketi), hkratne potrditve: **v 14 od 15 ponovitev 5 × HTTP 200**, v 1 ponovitvi en sam 200 (EE-N06). Zavrnjeno pravilno: vsi poskusi z izmišljenim, spremenjenim ali `share` žetonom na skrbniških poteh, IDOR pri glasu in pri sprejemu predloga, ponovna potrditev. | 100 % / 100 % | ❌ |
| **VA-4** K | 5 polj × 30 tovorov (XSS, SQLi, CRLF, vrivanje JSON in iCalendar, Unicode, 300 znakov). **A = 5, B = 5 → 100 %**. Noben tovor ni sprožil dialoga v brskalniku (pogled udeleženca in skrbnika). Vse vrednosti so se shranile in vrnile nespremenjene (parametrizirane poizvedbe). V HTML e-pošte so `<`, `>`, `"` ubežani (`&lt;img src=x onerror…`). Prejemniki e-pošte se niso spremenili (JSON se ubeži). Samodejno preverjanje je pri treh tovorih javilo »neubežano«, a je bil zadetek lažno pozitiven, saj ostane besedilo `onerror=` tudi po ubežanju. Pregledali smo surovi HTML. Edina posebnost: bajt `\u0000` v naslovu vrne HTTP 500 (PostgreSQL zavrne niz). To je napaka odpornosti (ZA-4), ne vrivanje. | 100 % / 100 % | ✅ |
| **VA-5** | (a) `N_zap`: **ni izmerjeno** (ZAP). (b) `npm audit --omit=dev`: **5 × high**, 1 × moderate (`react-router` – večinoma SSR/RSC, ki ga aplikacija ne uporablja; `vite`, `postcss`, `nanoid`, `source-map-js` – orodja za gradnjo, ki so napačno med `dependencies`). OSV za `build.zig.zon` ni izveden. (c) `nginx.conf` nima nobene direktive `add_header`, odgovor Railway nima varnostnih glav: **X_gl = 0/5 = 0 %**. ([audit](dokazi/va5_npm_audit.json)) | 0 / 0 / 100 % · meja: N_dep = 0, X_gl ≥ 80 % | ❌ |
| **VA-6** | (a) Poskus na vseh 8 poteh: samo `POST /api/polls/share-email` brez žetona pošlje sporočilo na poljuben naslov z vsebino in povezavo napadalca → **N_rele = 1** (EE-N02). Opomba: z `POST /api/polls` (brez žetona) in nato glasom lahko napadalec pošlje obvestilo tudi na poljuben naslov organizatorja. To ne šteje kot posrednik po definiciji (potreben je veljaven žeton lastne ankete), a je dodatna pot zlorabe. (b) 25 anket in 35 e-sporočil z enega IP v < 1 min: vsi 201/200, **0 od 10 nad mejo zavrnjenih → X_429 = 0 %**. | N_rele = 0, X_429 ≥ 99 % / N_rele = 0 (K), ≥ 90 % | ❌ |

### 3.4 K4 Zmožnost interakcije

| ID | Izmerjena vrednost | Cilj / meja | Izid |
|---|---|---|---|
| **ZI-1** K | **ni izmerjeno** (uporabniški preizkus s 5 osebami, glej 2.2) | ≥ 90 % / ≥ 80 % | — |
| **ZI-2** | **ni izmerjeno** | ≥ 80 / ≥ 68 | — |
| **ZI-3** | **ni izmerjeno** | ≤ 45 s, ≤ 2 min / ≤ 90 s, ≤ 4 min | — |
| **ZI-4** K | 12 scenarijev: **A = 6 → 50 %**. Preprečeno s slovenskim sporočilom: prazen naslov (TC-01-02), brez termina (TC-01-03), prazno ime (TC-02-02), glas brez izbire (okno, `InviteView.jsx:108`), potrditev brez izbire (TC-03-02), dvojni klik na »Potrdi« (gumb onemogočen med pošiljanjem). **Ni preprečeno:** naslov iz presledkov (EE-N10), neveljaven e-naslov organizatorja (danes izmerjeno: `ni-e-naslov` je shranjen, obrazec ima `noValidate`), pretekli dan po polnoči (EE-N11), pretekla ura danes (EE-N12), termin čez polnoč (INC-01, TC-01-04 danes neuspešen), zapustitev obrazca brez opozorila (ni `beforeunload`). Nepovratna potrditev **nima koraka potrditve**. Kritični scenariji (pretekli termin, čez polnoč, dvojna potrditev): 1/3. | 100 % / ≥ 90 % in kritični 100 % | ❌ |
| **ZI-5** K | (a) axe-core, WCAG 2.1 A/AA: kršitev `color-contrast` (*serious*) na vseh 5 zaslonih v svetli temi (2, 8, 35, 35, 12 vozlišč) in na vseh 5 zaslonih v temni temi (1, 8, 34, 34, 9 vozlišč) → **N_axe = 10** (pojav pravila na zaslon in temo). (b) Tipkovnica: T1 in T2 sta izvedljiva (gumbi koledarja in »Potrdi udeležbo« so v zaporedju Tab), T3 ni: v skrbniškem pogledu fokus doseže samo gumb »Potrdi izbran termin in obvesti vse«, kartic terminov (`div.cursor-pointer`) ne (EE-N16) → **X_tip = 2/3 = 67 %**. (c) Lighthouse: ni izmerjeno. Dodatno: `<html lang="en">` pri slovenskem vmesniku. ([brskalnik.json](dokazi/brskalnik.json)) | N_axe = 0, X_tip = 100 % | ❌ |

---

## 4. Uporaba kriterijev za karakteristike (pravilo 6.3)

| Karakteristika | Kritične metrike | Nekritične metrike | Pravilo | Odločitev |
|---|---|---|---|---|
| **K1 Funkcionalna ustreznost** | FU-2 ❌, FU-3 ❌, FU-4 ❌ | FU-1 ✅, FU-5 ⚠️ | kritična ❌ → zavrnjena | **zavrnjena** |
| **K2 Zanesljivost** | ZA-2 ✅ (skrajšano), ZA-3 ❌, ZA-4 ❌, ZA-6 ❌ | ZA-1 ❌, ZA-5 ❌ | kritična ❌ → zavrnjena | **zavrnjena** |
| **K3 Varnost** | VA-1 ❌, VA-2 ❌, VA-3 ❌, VA-4 ✅, VA-6 (a) ❌ | VA-5 ❌, VA-6 (b) ❌ | kritična ❌ → zavrnjena | **zavrnjena** |
| **K4 Zmožnost interakcije** | ZI-1 —, ZI-4 ❌, ZI-5 ❌ | ZI-2 —, ZI-3 — | kritična ❌ → zavrnjena (neodvisno od ZI-1–ZI-3) | **zavrnjena** |

**Izdelek:** zavrnjene so vse štiri karakteristike, med njimi varnost in funkcionalna ustreznost, ki po pravilu 6.3 izdelek zavrneta ne glede na ostalo. **EventEase v različici `91b1b0b` ni primeren za javno uporabo.**

Kako zanesljiva je odločitev: pri vsaki karakteristiki je pod mejo več kritičnih metrik, izmerjenih z različnimi metodami. Nobena odločitev ni odvisna od ene same prilagojene meritve ali od manjkajočih ZI-1–ZI-3. Prilagoditve iz 2.2 bi lahko spremenile vrednosti ZA-1 in ZA-2, ne pa odločitve za K2 (ZA-3, ZA-4 in ZA-6 so neodvisni od okolja).

---

## 5. Primerjava s pričakovanji iz validacije (naloga 7, 5.5)

| Pričakovanje pred meritvijo | Izmerjeno |
|---|---|
| VA-1: e-naslovi v odgovoru za udeležence | potrjeno (oba tipa) |
| VA-2: nekriptografski generator | potrjeno; dodatno so dejanske kolizije UUID pod sočasnostjo |
| VA-5: ni varnostnih glav | potrjeno (0/5) |
| VA-6: ni omejevanja, EE-N02 | potrjeno |
| ZA-5: `curl` brez časovne omejitve | potrjeno in huje od pričakovanega: zastoj vsega strežnika in sesutje |
| ZA-6: ni ponovnega zagona | potrjeno |
| ZI-5: `lang="en"`, EE-N16 | potrjeno; dodatno kontrast na vseh zaslonih |
| (ni bilo pričakovano) | sesutja pri 150 VU brez e-pošte (ZA-1); produkcija ne obstaja (ZA-3); `.ics` je napačen tudi poleti za 2 h; hkratne potrditve uspejo skoraj vedno (14/15 namesto 4/15 v nalogi 6) |

Meje brez zunanjega vira (FU-5, VA-6 b, ZI-3), ki jih je specifikacija označila za preverjanje: FU-5 se z mejo 0,6/0,8 smiselno razvrsti (ustvarjanje ⚠️ zaradi dodatnega okna za uro, kar je dejanska odvečnost). Meje VA-6 b rezultat 0 % ne preizkusi, ker omejevanja sploh ni. ZI-3 ni izmerjena. Nobene meje zato ni treba popravljati.

---

## 6. Priporočila (vhod za MantisBT in prednostni vrstni red)

Po pravilu 6.2 je treba za vsako ❌ vpisati napako. Napake, ki že obstajajo, se posodobijo, nove se dodajo:

| Prednost | Ukrep | Odpravi metrike | MantisBT |
|---|---|---|---|
| 1 | Nadzornik procesa v `Dockerfile` (npr. zanka `until logic; do sleep 1; done` ali `tini` + izhod vsebnika ob padcu `logic`), da Railway vsebnik zažene znova | ZA-6, ZA-3 (delno), posledice ZA-1/ZA-2/ZA-5 | nova (*visok*) |
| 2 | Odprava EE-N05 (uporaba sproščenega pomnilnika v `getPoll`), en `Random` na nit ali `std.crypto.random` za UUID | ZA-1, ZA-2, VA-2, SINC-01 | EE-N05, nova za sesutje pri 150 VU (*kritičen*) |
| 3 | Pošiljanje e-pošte izven obdelave zahtevka (vrsta + ena nit), `curl --max-time 10` ali HTTP odjemalec iz `std`, brez skupne datoteke v `/tmp` | ZA-5, ZA-2, EE-N01, EE-N03 | nova za zastoj (*visok*), EE-N01, EE-N03 |
| 4 | `share-email` odstraniti ali zahtevati `admin_token`; `limit_req` v nginx | VA-6 | EE-N02 |
| 5 | Strežniško preverjanje vhodov in stanja: 400/404/409 namesto 500, transakcija v `createPoll`, preverjanje pripadnosti termina in stanja ankete v `finalizePoll`, `submitVote`, `suggestDate`, `acceptSuggestion`; pogojni `UPDATE … WHERE NOT is_finalized` | ZA-4, VA-3, FU-2, ZI-4 | INC-02–INC-06, EE-N06 |
| 6 | Zapis časa z odmikom ali `TZID` v `.ics`, izračun konca termina čez polnoč | FU-4, FU-2, ZI-4 | EE-N04, INC-01 |
| 7 | Odstraniti `organizer_email` in `participant_email` iz odgovora `share`; varnostne glave v `nginx.conf` | VA-1, VA-5 | nova (*visok*) |
| 8 | Dostopnost: `lang="sl"`, kartice terminov kot `<button>`, kontrast barv; korak potrditve pred zaključkom | ZI-5, ZI-4 | EE-N16, nova (*srednji*) |
| 9 | Ponovna namestitev na Railway in zagon 30-dnevnega nadzora ([`za3_nadzor.sh`](../../tests/kakovost/za3_nadzor.sh)) | ZA-3 | – |

Po popravkih je treba ponoviti celotno meritev na isti različici. Nemerjene ZI-1–ZI-3, ZAP, Lighthouse, 8-urni ZA-2 in ZA-1 v Dockerju je treba izvesti pred naslednjo odločitvijo o izdaji.

---

## 7. Ponovljivost in ravnanje s podatki

| Meritev | Ukaz (iz korena repozitorija, `S` = mapa z nadomestnim `curl`) |
|---|---|
| ZA-4, VA-3 | `BASE_URL=http://localhost:3000 node tests/kakovost/za4_va3.mjs` |
| VA-1, VA-6, FU-4, ZA-5 | `BASE_URL=http://localhost:3000 MAIL_DIR=$S/mail MODE_FILE=$S/mode node tests/kakovost/va1_va6_fu4_za5.mjs` |
| VA-2 | `BASE_URL=http://localhost:3000 N=20000 node tests/kakovost/va2.mjs` |
| ZA-1 / ZA-2 | `VU=150 DURATION_S=180 IME=za1 …` / `VU=20 DURATION_S=600 EMAIL_PCT=0.1 IME=za2 … node tests/kakovost/obremenitev.mjs` |
| ZA-6 | `START_LOGIC=… node tests/kakovost/za6.mjs` |
| ZA-3 | `tests/kakovost/za3_nadzor.sh docs/kakovost/dokazi/za3_prod_nadzor.csv <N> [share_token]` |
| FU-2 | `cd tests/e2e && npx playwright test` |
| FU-4 (pogledi), ZI-4, ZI-5, VA-4 | `cd tests/e2e && MAIL_DIR=$S/mail npx playwright test -c playwright.kakovost.config.js` |

Nadomestni `curl` (5 vrstic lupine) je opisan v 2.1. V repozitorij ga nismo dodali, ker vsebuje absolutne poti delovnega okolja.

Testni podatki so v lokalni bazi `eventeasedb` (ankete z naslovom, ki se začne s `[KAK]`). Odstranimo jih z `DELETE FROM polls WHERE title LIKE '[KAK]%';` (kaskadno). Dokazi ne vsebujejo osebnih podatkov: vsi e-naslovi so na domeni `example.com`/`example.org`.

---

## 8. Uporaba orodja Claude Code

Meritve je izvedel agent Claude Code (Claude Opus 5.5) v okolju VS Code po specifikaciji iz naloge 7. Agent je:

- pripravil nadomestno okolje (nativna gradnja, nadomestni `curl`, pas UTC) in skripte v `tests/kakovost/` in `tests/e2e/kakovost/`,
- izvedel meritve in rezultate shranil v `dokazi/`,
- napisal to poročilo.

Med izvedbo je agent popravil dve lastni napaki v merilnih skriptah, ki bi sicer popačili rezultat: (1) skrbniški pogled je odpiral brez parametra `?invite=`, zato je prvi zagon FU-4 in ZI-5 kazal »Napaka pri dostopu«. Rezultat smo zavrgli in meritev ponovili. (2) Pri VA-4 je samodejni pregled javil lažno pozitivne zadetke, ki smo jih ročno preverili na surovem HTML. (3) Prva ponovitev ZA-6 se je ustavila zaradi napačnega iskanja PID procesa (ujelo je lupino); skripto smo popravili in vseh 5 ponovitev izvedli znova.

Avtor mora pred oddajo izvesti uporabniški preizkus (ZI-1–ZI-3) ali potrditi, da ostane neizveden, in rezultate vpisati v MantisBT.
