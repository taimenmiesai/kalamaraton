"""Vertaa uutta dataa vanhaan ja pysäyttää päivityksen, jos tulosrivejä katoaa
(merkki siitä, että taulukon rakenne on muuttunut ja parse.py pitää päivittää).

Aja: python3 scripts/check_data.py VANHA.json UUSI.json
"""
import json, sys
from collections import Counter

old = json.load(open(sys.argv[1], encoding="utf-8"))
new = json.load(open(sys.argv[2], encoding="utf-8"))
key = lambda d: Counter((r["city"], r["year"]) for r in d["results"])
ko, kn = key(old), key(new)
lost = {k: (v, kn.get(k, 0)) for k, v in ko.items() if kn.get(k, 0) < v}
if lost:
    sys.exit("Tulosrivejä katosi, päivitys keskeytetty: " + ", ".join(f"{c} {y}: {a} -> {b}" for (c, y), (a, b) in sorted(lost.items())))
added = sorted(k for k in kn if k not in ko)
print("ok;", len(new["results"]) - len(old["results"]), "uutta riviä; uudet kisat:", added or "ei")
