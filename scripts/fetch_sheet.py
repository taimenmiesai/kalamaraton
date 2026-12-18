"""Hakee Kalamaraton tulosdata -taulukon välilehdet Google Sheetsistä (julkinen linkki)
ja kirjoittaa ne parse.py:n ymmärtämään muotoon (data/raw/Kalamaraton_tulosdata.txt).

Aja: python3 scripts/fetch_sheet.py
"""
import os, sys, urllib.request

SHEET_ID = "1SLX9ba1ti0YuP460rlg1cKgnxESt0w3cgZ4yJi9C01A"
# Välilehdet, joita parse.py käyttää (nimi -> gid)
TABS = {
    "Helsinki: kooste": 47650054,
    "Helsinki: tulokset": 860139250,
    "Helsinki: lajit": 1411306240,
    "Kotka": 707768753,
    "Turku": 1062668658,
    "Kotka lajit": 1869434982,
    "Turku lajit": 1341937910,
    "Joensuu": 182521818,
}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "data", "raw", "Kalamaraton_tulosdata.txt")

parts = []
for name, gid in TABS.items():
    url = f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/export?format=csv&gid={gid}"
    with urllib.request.urlopen(url, timeout=60) as r:
        body = r.read().decode("utf-8")
    if body.lstrip().startswith("<"):
        sys.exit(f"Välilehti {name!r}: odotettiin CSV:tä, saatiin HTML (onko taulukko yhä jaettu linkillä?)")
    parts.append(f"## Sheet name: {name}\n{body.rstrip()}\n")
    print(f"{name}: {body.count(chr(10)) + 1} riviä")

open(OUT, "w", encoding="utf-8").write("\n".join(parts))
print("kirjoitettu", OUT)
