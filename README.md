# Prekių gidas: pirkinių sąrašo svetainė

Vieno puslapio svetainė telefonui. Ją rodo GitHub Pages, o kas savaitę keičiasi tik vienas duomenų failas.

**Veikia nuo 2026-12-02:** https://prekiugidas.lt (repozitorija https://github.com/ArunsKas/pg, Pages iš `main` šakos, domenas per iv.lt DNS).

## Kas čia yra

| Failas | Kam skirtas |
|---|---|
| `duomenys/AAAA-MM-DD.json` | Savaitės prekės. Tik šį failą reikia kurti kas savaitę |
| `build.py` | Iš naujausio duomenų failo sugeneruoja `index.html` ir patikrina klaidas |
| `sablonas.html` | Puslapio išvaizda ir veikimas (keisti nereikia) |
| `index.html` | Sugeneruotas puslapis, jį ir rodo GitHub Pages |
| `logo.png`, `favicon.png`, `apple-touch-icon.png`, `og.png` | Logotipas, ikonėlės ir paveikslėlis, kurį Facebook rodo prie nuorodos |
| `CNAME` | Tavo domenas (sukursime prijungiant domeną) |

## Kaip atnaujinti kas savaitę

1. Nukopijuok praėjusios savaitės failą, pvz. `duomenys/2026-12-03.json` → `duomenys/2026-12-10.json`.
2. Pakeisk `data`, `antraste`, `aprasas` ir prekių sąrašą. Prekės laukai:
   - privalomi: `tinklas` (IKI, Lidl, Maxima, Rimi, Norfa, Aibė), `preke`, `kaina`, `nuo`, `iki` (datos formatu `2026-12-06`);
   - nebūtini: `trumpai` (trumpas pavadinimas Keep sąrašui, pvz. „Varškė Žemaitijos 1 kg“), `kiekis`, `sena_kaina`, `vieneto_kaina`, `kortele`, `pastaba`.
3. Paleisk `python3 build.py`. Jei kažko trūksta, skriptas pasakys, kuriai prekei.
4. Claude gali įkelti pats (repozitorija prijungta prie projekto). Rankiniu būdu: įkelk į https://github.com/ArunsKas/pg/upload du failus: naują `duomenys/AAAA-MM-DD.json` (į aplanką `duomenys`) ir `index.html`. Spausk **Commit changes**. Po 1–2 min. prekiugidas.lt atsinaujina (jei telefone matai seną, perkrauk puslapį).

### Tinklų spalvos Keep sąraše (fiksuotos, nekeisti)

| Tinklas | Ženklas |
|---|---|
| IKI | 🟡 |
| Maxima | 🔴 |
| Lidl | 🔵 |
| Rimi | 🟠 |
| Norfa | 🟢 |
| Aibė | 🟤 |

Puslapis pats paslepia pasibaigusias akcijas ir pagal šiandienos datą rašo „Tik šiandien“, „Paskutinė diena šiandien“ ar „Tik rytoj“, todėl per savaitę jo liesti nereikia.

## Pirmas kartas: GitHub Pages

1. Prisijunk prie https://github.com (jei paskyros nėra, susikurk nemokamą).
2. Viršuje dešinėje **+** → **New repository**.
   - Repository name: `pg` (sukurta: https://github.com/ArunsKas/pg)
   - Pasirink **Public** (nemokamas GitHub Pages veikia tik su vieša repozitorija)
   - Spausk **Create repository**.
3. Atsidaryk https://github.com/ArunsKas/pg/upload (arba repozitorijoje **Add file** → **Upload files**).
4. Išarchyvuok `svetaine_prekiugidas.zip` ir nutempk į langą visą jo turinį (failus ir aplanką `duomenys`, ne patį zip). Apačioje spausk **Commit changes**. Kas savaitę įkeli taip pat: naują `duomenys/...json` ir `index.html`.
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
