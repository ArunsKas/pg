#!/usr/bin/env python3
"""Sugeneruoja index.html iš savaitės duomenų failo.

Naudojimas:
    python3 build.py                         # paima naujausią duomenys/*.json
    python3 build.py duomenys/2026-12-03.json

Svetainės adresas imamas iš CNAME failo (pvz. prekiugidas.lt).
"""
import json, re, sys, html
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LAUKAI = {"tinklas", "preke", "kaina", "nuo", "iki"}
TINKLAI = {"IKI", "Lidl", "Maxima", "Rimi", "Norfa", "Aibė"}


def tikrinti(d, failas):
    klaidos = []
    for k in ("data", "antraste", "aprasas", "saltinis", "prekes"):
        if k not in d:
            klaidos.append(f"trūksta lauko „{k}“")
    for i, p in enumerate(d.get("prekes", []), 1):
        truksta = LAUKAI - p.keys()
        if truksta:
            klaidos.append(f"{i}. prekei trūksta: {', '.join(sorted(truksta))}")
            continue
        if p["tinklas"] not in TINKLAI:
            klaidos.append(f"{i}. {p['preke']}: nežinomas tinklas „{p['tinklas']}“")
        try:
            a, b = date.fromisoformat(p["nuo"]), date.fromisoformat(p["iki"])
            if a > b:
                klaidos.append(f"{i}. {p['preke']}: „nuo“ vėliau nei „iki“")
        except ValueError:
            klaidos.append(f"{i}. {p['preke']}: data turi būti YYYY-MM-DD")
    if klaidos:
        sys.exit(f"{failas}:\n  " + "\n  ".join(klaidos))


def main():
    if len(sys.argv) > 1:
        failas = Path(sys.argv[1])
    else:
        failai = sorted((ROOT / "duomenys").glob("*.json"))
        if not failai:
            sys.exit("Nerasta duomenys/*.json")
        failas = failai[-1]
    d = json.loads(failas.read_text(encoding="utf-8"))
    tikrinti(d, failas)

    cname = ROOT / "CNAME"
    svetaine = "https://" + cname.read_text().strip() if cname.exists() else ""

    t = (ROOT / "sablonas.html").read_text(encoding="utf-8")
    t = t.replace("{{ANTRASTE}}", html.escape(d["antraste"]))
    t = t.replace("{{APRASAS}}", html.escape(d["aprasas"]))
    t = t.replace("{{SVETAINE}}", svetaine)
    duom = json.dumps(d, ensure_ascii=False).replace("</", "<\\/")
    t = re.sub(r"/\*DUOMENYS\*/.*?/\*PABAIGA\*/", lambda m: duom, t, count=1)
    (ROOT / "index.html").write_text(t, encoding="utf-8")
    print(f"index.html atnaujintas iš {failas.name}: {len(d['prekes'])} prekės")


if __name__ == "__main__":
    main()
