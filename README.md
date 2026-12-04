# Prekių gidas: pirkinių sąrašų svetainė

**Veikia:** https://prekiugidas.lt (repozitorija https://github.com/ArunsKas/pg, GitHub Pages iš `main` šakos, domenas per iv.lt DNS).

Svetainėje duomenys atskirti nuo išvaizdos. Puslapis (`index.html`, `programa.js`, `stilius.css`) nesikeičia: atidarytas telefone jis pats nuskaito JSON duomenų failus ir iš jų sudėlioja sąrašus. Išėjus naujam leidiniui keičiami tik duomenys.

## Kas čia yra

| Failas | Kam skirtas | Keisti išėjus leidiniui? |
|---|---|---|
| `duomenys/sarasai.json` | Kurie sąrašai rodomi (failų vardai be `.json`) | Taip |
| `duomenys/AAAA-MM-DD-pavadinimas.json` | Vienas sąrašas su prekėmis | Taip, naujiems sąrašams |
| `index.html`, `programa.js`, `stilius.css` | Išvaizda ir veikimas | Ne |
| `404.html` | Gražūs adresai, pvz. prekiugidas.lt/visos/ | Ne |
| `tikrinti.py` | Patikrina duomenis ir atnaujina `sarasai.json` (nebūtina) | Ne |
| `logo.png`, `favicon.png`, `apple-touch-icon.png`, `og.png`, `CNAME` | Logotipas, ikonėlės, Facebook paveikslėlis, domenas | Ne |

## Adresai

- `prekiugidas.lt` — pradžia: visų dar galiojančių sąrašų kortelės.
- `prekiugidas.lt/?s=2026-12-01-kur-pigiausia` (arba `prekiugidas.lt/2026-12-01-kur-pigiausia/`) — vienas sąrašas. Šią nuorodą galima dėti į Facebook įrašą.
- `prekiugidas.lt/?s=visos` (arba `prekiugidas.lt/visos/`) — visų galiojančių sąrašų prekės kartu, be pasikartojimų.

Varnelės bendros visiems sąrašams ir saugomos lankytojo telefone.

## Kaip atnaujinti, kai išeina naujas leidinys

Duomenys atnaujinami ne pagal savaitės dieną, o kai tik kuris nors tinklas išleidžia naują akcijų leidinį (pvz. Maxima ir Rimi antradienį, IKI ir Lidl pirmadienį, savaitgalio ar vienos dienos leidiniai). Kiekvienas naujas leidinys = naujas ar atnaujintas sąrašo failas.

1. Kiekvienam naujam sąrašui sukurk `duomenys/AAAA-MM-DD-pavadinimas.json` (nukopijuok panašų seną). Laukai:
   - `data`, `zyme` (pvz. „Dienos akcijos“, „Palyginimas“, „Tinklų TOP“), `antraste`, `aprasas`, `saltinis`, `prekes`;
   - nebūtinas `galioja_iki`: iki kada sąrašas rodomas (kitaip imama vėliausia prekės data);
   - prekės privalomi laukai: `tinklas` (IKI, Lidl, Maxima, Rimi, Norfa, Aibė), `preke`, `kaina`, `nuo`, `iki` (datos `2026-12-06`);
   - prekės nebūtini laukai: `trumpai` (trumpas pavadinimas Keep sąrašui), `kiekis`, `sena_kaina`, `vieneto_kaina`, `kortele`, `pastaba`.
2. Įrašyk naujo failo vardą į `duomenys/sarasai.json`. Arba paleisk `python3 tikrinti.py`: jis patikrins klaidas ir pats surašys visus dar galiojančius sąrašus.
3. Įkelk pakeistus `duomenys/` failus į GitHub (Claude tai daro pats). Po 1–2 min. prekiugidas.lt rodo naujus sąrašus.

Pasibaigusios prekės ir sąrašai pasislepia patys pagal šiandienos datą, todėl tarp leidinių nieko keisti nereikia.

### Tinklų spalvos (fiksuotos, nekeisti)

| Tinklas | Ženklas |
|---|---|
| IKI | 🟡 |
| Maxima | 🔴 |
| Lidl | 🔵 |
| Rimi | 🟠 |
| Norfa | 🟢 |
| Aibė | 🟤 |

Keep sąrašo formatas: `🟡 ▬▬ IKI ▬▬`, po juo prekės `🟡 Kopūstai 0,29 €/kg · tik ketv.`

## Pirmas kartas: GitHub Pages

1. Prisijunk prie https://github.com (jei paskyros nėra, susikurk nemokamą).
2. Viršuje dešinėje **+** → **New repository**.
   - Repository name: `pg` (sukurta: https://github.com/ArunsKas/pg)
   - Pasirink **Public** (nemokamas GitHub Pages veikia tik su vieša repozitorija)
   - Spausk **Create repository**.
3. Atsidaryk https://github.com/ArunsKas/pg/upload (arba repozitorijoje **Add file** → **Upload files**).
4. Išarchyvuok `svetaine_prekiugidas.zip` ir nutempk į langą visą jo turinį (failus ir aplanką `duomenys`, ne patį zip). Apačioje spausk **Commit changes**. Vėliau, išėjus leidiniui, įkeliami tik `duomenys/` failai.
5. Repozitorijoje eik į **Settings** → kairėje **Pages**.
   - Source: **Deploy from a branch**
   - Branch: **main**, aplankas **/ (root)** → **Save**.
6. Po 1–2 min. viršuje atsiras adresas, pvz. `https://arunskas.github.io/pg/`. Atsidaryk jį telefone ir patikrink.

## Domeno prijungimas

Pavyzdžiui naudoju `prekiugidas.lt`; pakeisk savo domenu.

### GitHub pusėje
1. **Settings** → **Pages** → **Custom domain**: įrašyk `prekiugidas.lt` → **Save**. GitHub pats sukurs `CNAME` failą.
2. Kai DNS įsigalios (paprastai per valandą, kartais iki paros), toje pačioje vietoje pažymėk **Enforce HTTPS**.
3. Rekomenduoju dar patvirtinti domeną: paskyros **Settings** (ne repozitorijos) → **Pages** → **Add a domain**. GitHub duos vieną TXT įrašą, kurį įdėsi pas registratorių. Tai apsaugo, kad niekas kitas negalėtų prisijungti tavo domeno.

### Registratoriaus DNS nustatymuose
Ištrink esamus `A` ir `AAAA` įrašus pagrindiniam domenui (`@`), jei jie rodo į registratoriaus „parkavimo“ puslapį, ir sukurk šiuos:

| Tipas | Vardas (Host) | Reikšmė |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| AAAA | @ | 2606:50c0:8000::153 |
| AAAA | @ | 2606:50c0:8001::153 |
| AAAA | @ | 2606:50c0:8002::153 |
| AAAA | @ | 2606:50c0:8003::153 |
| CNAME | www | arunskas.github.io |
| TXT | _github-pages-challenge-ArunsKas | 319fdab39a30110d704dfebd643c22 |

TXT įrašas reikalingas tik domeno patvirtinimui GitHub'e. Jei iv.lt vardo lauke automatiškai prideda `.prekiugidas.lt`, įvesk tik `_github-pages-challenge-ArunsKas`. Kai kurie registratoriai vietoj `@` nori palikti lauką tuščią. AAAA įrašai nebūtini, bet su jais svetainė veiks ir IPv6 tinkluose.

`CNAME` failas (`prekiugidas.lt`) jau yra šiame aplanke, todėl įkėlus failus GitHub domeną atpažins pats.

### iv.lt (Interneto vizija) valdymo skyde
1. Prisijunk prie iv.lt klientų srities ir atidaryk savo domeną.
2. Rask DNS įrašų (DNS zonos) redagavimą. Jei ten parašyta, kad domenas naudoja kitus vardų serverius (ne iv.lt), įrašus reikia kurti ten, kur jie nurodyti.
3. Pagrindiniam domenui (`@` arba tuščias vardo laukas) ištrink esamus A ir AAAA įrašus, kurie rodo į iv.lt serverį ar „parkavimo“ puslapį. MX įrašų (paštas) neliesk.
4. Sukurk 4 A ir 4 AAAA įrašus iš lentelės aukščiau. TTL palik numatytą.
5. `www` sukurk CNAME įrašą, kurio reikšmė `arunskas.github.io`. Jei `www` jau turi A įrašą, pirma jį ištrink, nes tas pats vardas negali turėti ir A, ir CNAME.
6. Jei verifikuoji domeną (žr. GitHub pusės 3 žingsnį), sukurk TXT įrašą iš lentelės (vardas `_github-pages-challenge-ArunsKas`, reikšmė `319fdab39a30110d704dfebd643c22`). Tada GitHub'e spausk **Verify**.
7. Išsaugok. Patikrinti, ar įsigaliojo, gali https://dnschecker.org (įvesk domeną, tipas A, turi rodyti 185.199.x.153).

Jei domenui iv.lt pas tave veikia ir talpinimas (hostingas) su svetaine, perjungus A įrašus ta svetainė nustos rodytis tuo adresu.

## Nauja versija (bandymui): prekiugidas.lt/nauja/

Aplanke `nauja/` yra nauja svetainės versija: rinkinio prekes galima braukti (į dešinę – į savo sąrašą, į kairę – nedomina), įrašyti savo prekes, grąžinti paslėptas. Ji naudoja tuos pačius `duomenys/*.json`, todėl atnaujinant duomenis nieko papildomai daryti nereikia. Lankytojo pasirinkimai saugomi tik jo naršyklėje (raktas `pg2`). Senos varnelės (`pg-pazymeta`) vieną kartą perkeliamos į naują sąrašą.

Adresai: `/nauja/` (rinkiniai), `/nauja/#s-<sąrašas>` arba `/nauja/?s=<sąrašas>`, `/nauja/#mano`, `/nauja/#paslepta`.

## Automatiniai testai

Po kiekvieno įkėlimo į GitHub testai pasileidžia patys (skirtukas **Actions** → „Testai“). Jei kas nors sugenda, ten matysis raudonas kryželis ir klaidos aprašymas.

Išdėstymo patikra (`testai/isdestymas.js`, `testai/isdestymo-patikra.js`): visi puslapiai (/, /nauja/, /eiga/) tikrinami 320, 360, 390 ir 414 px pločio ekrane. Testas nepraeina, jei tekstas ar mygtukas išlenda iš savo rėmelio ar už ekrano, arba užlipa ant kito teksto.

Paleisti savo kompiuteryje: `npm install`, `npx playwright install chromium`, tada `npm test`.

Testai tikrina: ar duomenų failai teisingi; ar abu puslapiai (/ ir /nauja/) atsidaro telefono ekrane be klaidų; braukimą pirštu ir jo spalvas (dešinėn žalia, kairėn raudona); paiešką ir pigiausios prekės vietą; „Baigiasi šiandien“; mano sąrašą, savus įrašus ir Keep tekstą; trumpą ir seną sąrašo nuorodą; paslėptų prekių grąžinimą; senų varnelių perkėlimą; ar niekas neišlenda už siauro telefono ekrano.

Pakeitus `stilius.css` ar `programa.js`, `index.html` faile padidink versiją `?v=...`, kad telefonai iškart gautų naują failą.

## Maketas /grupes/ (prekių grupės ir „Ką perki dažnai“)

Bandomoji versija adresu prekiugidas.lt/grupes/ (/nauja/ nekeičiama). Prekėms sąrašų failuose įrašomi laukai:

- `grupe` (būtina naujiems sąrašams): `pienas`, `mesa`, `vaisiai`, `bakaleja`, `gerimai`, `saldyti`, `namams`.
- `rusis` (tik pagrindinėms prekėms): pienas, kiaušiniai, sviestas, varškė, grietinė, sūris, duona, vištiena, kiauliena, malta mėsa, bulvės, bananai, kava, cukrus, miltai.
- `palyginimas` (nebūtina): kai tos pačios rūšies prekės nepalyginamos, pvz. vištiena `filė` / `su kaulu` / `šlaunelės`, kava `pupelės` / `malta` / `kapsulės`.

`python3 tikrinti.py` praneša apie nežinomas reikšmes (klaida) ir apie pamirštą grupę, galimą rūšį ar tą pačią akciją, užrašytą skirtingai (įspėjimas).

## /bandymas/ viršus ir apačia

Viršus (balta juosta) yra `bandymas/index.html`: logotipas, po juo šiandienos data, apačioje trys žingsniai (Ieškau, Planuoju, Perku). `programa.js` tik pažymi, kuris žingsnis aktyvus (`steps(n)`). Apačia (`footer.site`) taip pat yra `index.html` ir rodoma visuose puslapiuose: vienas sakinys, Instagram ir Facebook nuorodos, pastaba apie kainas. Viršus neprilipdytas: slenka kartu su puslapiu. Logotipas yra tik viršuje, šalia jo nieko nededame.
