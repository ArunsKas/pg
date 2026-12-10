# Prekių gidas

Svetainė https://prekiugidas.lt: atrinktos maisto prekių akcijos iš Lietuvos prekybos tinklų leidinių, paieška „Kur pigiausia?“ ir pirkinių sąrašas telefone.

- `index.html`, `programa.js`, `stilius.css`: svetainė (GitHub Pages iš `main`).
- `duomenys/`: akcijų sąrašai JSON formatu. Juos tikrina `tikrinti.py`.
- `akcijos/`: prekių puslapiai (pvz. `/akcijos/sviestas/`) ir `sitemap.xml`. Jie sukuriami automatiškai iš leidinių kainų istorijos, ranka nekeičiami.
- `testai/`: automatiniai testai (`npm test`), kurie paleidžiami po kiekvieno įkėlimo.

Kainos imamos iš tinklų leidinių. Parduotuvėje kaina gali šiek tiek skirtis.
