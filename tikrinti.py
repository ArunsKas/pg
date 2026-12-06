#!/usr/bin/env python3
"""Patikrina duomenys/*.json ir atnaujina duomenys/sarasai.json.

Naudojimas:  python3 tikrinti.py

Svetainė (index.html + programa.js) pati skaito duomenis, todėl šio skripto
paleisti nebūtina. Jis tik:
  1) patikrina, ar sąrašų failuose nėra klaidų (trūkstami laukai, blogos datos);
  2) į duomenys/sarasai.json surašo visus dar galiojančius sąrašus.
sarasai.json galima keisti ir ranka: tiesiog įrašyk naujo failo vardą be .json.
"""
import json, re, sys
from datetime import date
from pathlib import Path

DIR = Path(__file__).resolve().parent / "duomenys"
LAUKAI = {"tinklas", "preke", "kaina", "nuo", "iki"}
TINKLAI = {"IKI", "Lidl", "Maxima", "Rimi", "Norfa", "Aibė"}
# Prekių grupės (svetainės /grupes/ juosta) ir pagrindinės rūšys („Ką perki dažnai“)
GRUPES = {"pienas": "Pienas, kiaušiniai", "mesa": "Mėsa, žuvis", "vaisiai": "Vaisiai, daržovės", "bakaleja": "Bakalėja",
          "gerimai": "Kava, gėrimai", "saldyti": "Šaldyti", "namams": "Namams ir kita"}
RUSYS = {"pienas", "kiaušiniai", "sviestas", "varškė", "grietinė", "sūris", "duona", "vištiena", "kiauliena",
         "malta mėsa", "bulvės", "bananai", "kava", "cukrus", "miltai"}
# Jei pavadinime yra toks žodis, bet rūšis neįrašyta, įspėjame (galbūt pamiršta)
RUSIES_ZODZIAI = {"pienas": "pienas", "pieno": "pienas", "kiaušiniai": "kiaušiniai", "kiaušinių": "kiaušiniai",
                  "sviestas": "sviestas", "sviesto": "sviestas", "varškė": "varškė", "varškės": "varškė", "grietinė": "grietinė",
                  "sūris": "sūris", "sūrio": "sūris", "duona": "duona", "batonas": "duona", "vištiena": "vištiena",
                  "vištienos": "vištiena", "viščiukų": "vištiena", "viščiukas": "vištiena", "kiauliena": "kiauliena",
                  "bulvės": "bulvės", "bananai": "bananai", "kava": "kava", "kavos": "kava", "cukrus": "cukrus", "miltai": "miltai"}
NE_RUSIS = {"saldžiosios"}  # „saldžiosios bulvės“ nėra bulvės

klaidos, galioja, ispejimai = [], [], []
matyta = {}
rodomi = []
RIBA = 100  # Aruno sprendimas 2026-12-06: ne daugiau 100 aktualių akcijų vienu metu
for f in sorted(DIR.glob("*.json")):
    if f.name == "sarasai.json":
        continue
    try:
        d = json.loads(f.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        klaidos.append(f"{f.name}: neteisingas JSON ({e})")
        continue
    for k in ("data", "zyme", "antraste", "aprasas", "saltinis", "prekes"):
        if k not in d:
            klaidos.append(f"{f.name}: trūksta lauko „{k}“")
    # Aprašas rodomas visą savaitę, todėl jame neturi būti „šiandien“, „rytoj“, „galioja iki pirmadienio“:
    # galiojimą svetainė parašo pati.
    if re.search(r"\b(šiandien|rytoj|galioja iki)\b", d.get("aprasas", ""), re.I):
        ispejimai.append(f"{f.name}: aprašas mini dieną („šiandien“, „rytoj“, „galioja iki“). Svetainė galiojimą rodo pati, geriau parašyti be jo")
    if "rodyti_iki" in d:
        try:
            date.fromisoformat(d["rodyti_iki"])
        except ValueError:
            klaidos.append(f"{f.name}: „rodyti_iki“ turi būti YYYY-MM-DD")
    iki = []
    for i, p in enumerate(d.get("prekes", []), 1):
        truksta = LAUKAI - p.keys()
        if truksta:
            klaidos.append(f"{f.name}: {i}. prekei trūksta {', '.join(sorted(truksta))}")
            continue
        if p["tinklas"] not in TINKLAI:
            klaidos.append(f"{f.name}: {p['preke']}: nežinomas tinklas „{p['tinklas']}“")
        try:
            a, b = date.fromisoformat(p["nuo"]), date.fromisoformat(p["iki"])
            if a > b:
                klaidos.append(f"{f.name}: {p['preke']}: „nuo“ vėliau nei „iki“")
            iki.append(b)
        except ValueError:
            klaidos.append(f"{f.name}: {p['preke']}: data turi būti YYYY-MM-DD")
        g, r = p.get("grupe"), p.get("rusis")
        if g is None:
            ispejimai.append(f"{f.name}: {p['preke']}: neįrašyta grupė ({', '.join(GRUPES)})")
        elif g not in GRUPES:
            klaidos.append(f"{f.name}: {p['preke']}: nežinoma grupė „{g}“ (galimos: {', '.join(GRUPES)})")
        if r is not None and r not in RUSYS:
            klaidos.append(f"{f.name}: {p['preke']}: nežinoma rūšis „{r}“ (galimos: {', '.join(sorted(RUSYS))})")
        if r is None:
            zodziai = set(re.findall(r"\w+", (p["preke"] + " " + p.get("trumpai", "")).lower()))
            rr = next((RUSIES_ZODZIAI[z] for z in zodziai if z in RUSIES_ZODZIAI), None)
            if rr and not zodziai & NE_RUSIS:
                ispejimai.append(f"{f.name}: {p['preke']}: gal rūšis „{rr}“? (jei ne – nieko daryti nereikia)")
        if re.fullmatch(r"\d+(,\d+)? €", p["kaina"]) and not p.get("vieneto_kaina") and not p.get("kiekis"):
            ispejimai.append(f"{f.name}: {p['preke']}: nėra kiekio, kainos už kg/l svetainė neapskaičiuos")
        # ta pati akcija keliuose sąrašuose turi būti užrašyta vienodai
        k = (p["tinklas"], p["kaina"], p["iki"])
        vardas = " ".join(p["preke"].lower().split())
        bendri = lambda a, b: {w for w in re.findall(r"\w{4,}", a)} & {w for w in re.findall(r"\w{4,}", b)}
        if k in matyta and matyta[k][1] != f.name and matyta[k][0] != vardas and bendri(vardas, matyta[k][0]):
            ispejimai.append(f"{f.name}: „{p['preke']}“ ir {matyta[k][1]}: „{matyta[k][2]}“ – gal ta pati akcija? Užrašyk vienodai")
        matyta.setdefault(k, (vardas, f.name, p["preke"]))
    rodomi.append((d, f.name))
    pab = d.get("galioja_iki")
    pab = date.fromisoformat(pab) if pab else (max(iki) if iki else None)
    if pab and pab >= date.today():
        galioja.append(f.stem)

# Kiek skirtingų akcijų rodoma kiekvieną artimiausią dieną (kaip svetainėje: rodyti_iki, „Dienos akcijos“ tik savo dieną)
from datetime import timedelta
def rodyti_iki(d):
    if d.get("rodyti_iki"):
        return d["rodyti_iki"]
    if d.get("zyme") == "Dienos akcijos":
        return d.get("data", "")
    return d.get("galioja_iki") or max((p.get("iki", "") for p in d.get("prekes", [])), default="")
for n in range(15):
    diena = (date.today() + timedelta(days=n)).isoformat()
    akc = {(p.get("tinklas"), " ".join(p.get("preke", "").lower().split()), p.get("kaina"))
           for d, _ in rodomi if rodyti_iki(d) >= diena
           for p in d.get("prekes", []) if p.get("nuo", "") <= diena <= p.get("iki", "")}
    if len(akc) > RIBA:
        ispejimai.append(f"{diena}: rodoma {len(akc)} akcijų, daugiau nei {RIBA}. Palik naudingiausias")
        break

if ispejimai:
    print("Įspėjimai (galima skelbti, bet verta patikrinti):\n  " + "\n  ".join(ispejimai))
if klaidos:
    sys.exit("Klaidos:\n  " + "\n  ".join(klaidos))
(DIR / "sarasai.json").write_text(json.dumps({"sarasai": galioja}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("Klaidų nėra. Rodomi sąrašai:\n  " + "\n  ".join(galioja))
