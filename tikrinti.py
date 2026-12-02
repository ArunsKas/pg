#!/usr/bin/env python3
"""Patikrina duomenys/*.json ir atnaujina duomenys/sarasai.json.

Naudojimas:  python3 tikrinti.py

Svetainė (index.html + programa.js) pati skaito duomenis, todėl šio skripto
paleisti nebūtina. Jis tik:
  1) patikrina, ar sąrašų failuose nėra klaidų (trūkstami laukai, blogos datos);
  2) į duomenys/sarasai.json surašo visus dar galiojančius sąrašus.
sarasai.json galima keisti ir ranka: tiesiog įrašyk naujo failo vardą be .json.
"""
import json, sys
from datetime import date
from pathlib import Path

DIR = Path(__file__).resolve().parent / "duomenys"
LAUKAI = {"tinklas", "preke", "kaina", "nuo", "iki"}
TINKLAI = {"IKI", "Lidl", "Maxima", "Rimi", "Norfa", "Aibė"}

klaidos, galioja = [], []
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
    pab = d.get("galioja_iki")
    pab = date.fromisoformat(pab) if pab else (max(iki) if iki else None)
    if pab and pab >= date.today():
        galioja.append(f.stem)

if klaidos:
    sys.exit("Klaidos:\n  " + "\n  ".join(klaidos))
(DIR / "sarasai.json").write_text(json.dumps({"sarasai": galioja}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("Klaidų nėra. Rodomi sąrašai:\n  " + "\n  ".join(galioja))
