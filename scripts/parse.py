"""Parse the Kalamaraton spreadsheet export into data/kalamaraton.json."""
import csv, io, json, re, sys
from collections import Counter, defaultdict

src, out = sys.argv[1], sys.argv[2]
text = open(src, encoding="utf-8").read()

# split into sheets
sheets = {}
for part in re.split(r"^## Sheet name: ", text, flags=re.M)[1:]:
    name, _, body = part.partition("\n")
    sheets[name.strip()] = list(csv.reader(io.StringIO(body)))

TIME_RE = re.compile(r"^(\d{1,2})[:.](\d{2})$")
YEAR_RE = re.compile(r"(?:KALAMARATON\s+)?((?:19|20)\d{2})\b")


def cell(row, i):
    return row[i].strip() if i < len(row) else ""


def to_minutes(t):
    """Clock time of 10th species -> minutes elapsed since 12:00 start."""
    m = TIME_RE.match(t or "")
    if not m:
        return None
    h, mi = int(m.group(1)), int(m.group(2))
    total = h * 60 + mi
    if total <= 12 * 60:  # before/at noon -> next day morning
        total += 24 * 60
    return total - 12 * 60


def norm_key(name):
    k = name.lower().replace("-", " ").replace("_", " ").replace("’", "'")
    k = re.sub(r"\s+", " ", k).strip()
    return k


def parse_results(rows, city, year_row_idx, data_start):
    yr = rows[year_row_idx]
    starts = []
    for ci, c in enumerate(yr):
        m = YEAR_RE.fullmatch(c.strip()) if c.strip() else None
        if m:
            starts.append((ci, int(m.group(1))))
    results = []
    for bi, (col, year) in enumerate(starts):
        end = starts[bi + 1][0] if bi + 1 < len(starts) else col + 8
        for row in rows[data_start:]:
            rank = cell(row, col)
            team = cell(row, col + 1)
            if not rank.isdigit() or not team:
                continue
            rest = [cell(row, i) for i in range(col + 2, end)]
            rest = [r for r in rest if r]
            species = None
            clock = None
            aces = []
            for r in rest:
                if species is None and r.isdigit():
                    species = int(r)
                elif clock is None and (TIME_RE.match(r) or r in ("–", "-", "0")):
                    clock = r.replace(".", ":") if TIME_RE.match(r) else None
                else:
                    aces += [a.strip().capitalize() for a in re.split(r"[,\n]", r) if a.strip()]
            if species is None:
                continue
            if clock and len(clock.split(":")[0]) == 1:
                clock = "0" + clock
            results.append({
                "city": city, "year": year, "rank": int(rank), "team": team,
                "species": species, "time": clock, "minutes": to_minutes(clock),
                "aces": aces,
            })
    return results


def find_row(rows, pred):
    for i, r in enumerate(rows):
        if pred(r):
            return i
    raise ValueError("row not found")


results = []
# Helsinki
h = sheets["Helsinki: tulokset"]
yi = find_row(h, lambda r: any("KALAMARATON 2026" in c for c in r))
results += parse_results(h, "Helsinki", yi, yi + 3)
# Kotka
k = sheets["Kotka"]
results += parse_results(k, "Kotka", find_row(k, lambda r: "2011" in r), find_row(k, lambda r: "2011" in r) + 1)
t = sheets["Turku"]
yi = find_row(t, lambda r: "2014" in r)
results += parse_results(t, "Turku", yi, yi + 1)
j = sheets["Joensuu"]
yi = find_row(j, lambda r: "2012" in r)
results += parse_results(j, "Joensuu", yi, yi + 1)

# unify team display names across spelling variants
variants = defaultdict(Counter)
for r in results:
    variants[norm_key(r["team"])][r["team"]] += 1
display = {k: c.most_common(1)[0][0] for k, c in variants.items()}
for r in results:
    r["team"] = display[norm_key(r["team"])]

# ---- species tables
def parse_species_helsinki():
    rows = sheets["Helsinki: lajit"]
    hi = find_row(rows, lambda r: cell(r, 1) == "Kisavuosi")
    years = []
    for c in rows[hi][2:]:
        if c.strip().isdigit() and len(c.strip()) == 4:
            years.append(int(c))
        else:
            break
    tot_col = 2 + len(years)
    summary = {}
    species = []
    for r in rows[hi + 1:]:
        name = cell(r, 1)
        if not name:
            if species:
                break
            continue
        counts = {}
        for i, y in enumerate(years):
            v = cell(r, 2 + i).strip("()")
            if v.isdigit():
                counts[y] = int(v)
        if name in ("Lajeja yhteensä", "Kaloja yhteensä", "Ässiä", "Joukkueita"):
            summary[name] = counts
            continue
        clean = re.sub(r"[¹²³⁴⁵]+", "", name).strip()
        ace = cell(r, tot_col + 1)
        species.append({"name": clean, "counts": counts,
                        "total": sum(counts.values()),
                        "aceTimes": int(ace) if ace.isdigit() else 0})
    return years, summary, species


def parse_species_simple(sheet, city):
    rows = sheets[sheet]
    hi = find_row(rows, lambda r: cell(r, 0) == "Yhteismäärä")
    names = [c.strip() for c in rows[hi][1:] if c.strip()]
    out = defaultdict(dict)
    for r in rows[hi + 1:]:
        y = cell(r, 0)
        if y.isdigit() and len(y) == 4:
            for i, n in enumerate(names):
                v = cell(r, 1 + i)
                if v.isdigit():
                    out[n][int(y)] = int(v)
    return [{"name": n, "counts": out[n], "total": sum(out[n].values()), "aceTimes": None}
            for n in names]


years, summary, species_h = parse_species_helsinki()

# yearly summary for Helsinki from kooste (teams, fish, species, aces)
kooste = sheets["Helsinki: kooste"]
title_row = kooste[0]
date_row = kooste[1]
dates = {}
for ci, c in enumerate(title_row):
    m = YEAR_RE.fullmatch(c.strip())
    if m:
        dates[int(m.group(1))] = cell(date_row, ci)

SPECIES_FIX = {"Putkisierraintokko": "Putkisieraintokko"}
for r in results:
    r["aces"] = [SPECIES_FIX.get(a, a) for a in r["aces"]]

# per-year ace species list (Helsinki) from kooste "Eri lajeja: / Ässiä:" rows
year_aces = {}
lab = find_row(kooste, lambda r: "Eri lajeja:" in [c.strip() for c in r])
val = kooste[lab + 1]
year_cols = sorted(((ci, int(YEAR_RE.fullmatch(c.strip()).group(1)))
                    for ci, c in enumerate(title_row) if YEAR_RE.fullmatch(c.strip())))
for ci, y in year_cols:
    v = cell(val, ci + 1)
    if v and not v.lower().startswith(("ei ", "ässiä ei")):
        year_aces[y] = [a.strip().capitalize() for a in re.split(r"[,\n]", v) if a.strip()]
    elif v.lower().startswith("ei ässiä"):
        year_aces[y] = []

year_info = defaultdict(dict)
for r in results:
    yi_ = year_info[(r["city"], r["year"])]
    yi_["teams"] = yi_.get("teams", 0) + 1
for y in years:
    d = year_info[("Helsinki", y)]
    d["date"] = dates.get(y, "")
    d["fish"] = summary.get("Kaloja yhteensä", {}).get(y)
    d["speciesTotal"] = summary.get("Lajeja yhteensä", {}).get(y)
    if y in year_aces:
        d["aceSpecies"] = year_aces[y]

data = {
    "results": results,
    "years": [{"city": c, "year": y, **v} for (c, y), v in sorted(year_info.items())],
    "species": {
        "Helsinki": species_h,
        "Kotka": parse_species_simple("Kotka lajit", "Kotka"),
        "Turku": parse_species_simple("Turku lajit", "Turku"),
    },
    "notes": [
        "Ässiä alettiin laskea Helsingissä vuodesta 2015 eteenpäin.",
        "Kalamaratonia ei järjestetty vuosina 2020 ja 2021 koronaviruspandemian takia.",
        "Ensimmäisenä vuonna hyväksyttiin alamittaiset harjukset ja taimenet.",
        "Vuosien 2007–2009 jälkeen siloneuloja ei enää hyväksytty lajipisteiksi.",
    ],
}
json.dump(data, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

# report
c = Counter((r["city"], r["year"]) for r in results)
for k in sorted(c):
    print(k, c[k])
print("results", len(results), "teams", len(set(r["team"] for r in results)))
print("aces", sum(len(r["aces"]) for r in results))
