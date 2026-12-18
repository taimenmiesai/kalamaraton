"""Rakentaa Blogger-version (yksi HTML-pala): tyylit rajattu #kmr-lohkoon, app.js ja data ladataan GitHub Pagesista,
staattinen johdanto + voittajataulukko hakukoneita varten. Aja: python3 scripts/build_blogger.py"""
import json, re, sys, html, collections

import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else ROOT
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, "blogger", "kalamaraton-blogger.html")
DATA_URL = "https://taimenmiesai.github.io/kalamaraton/data/kalamaraton.json"

css = open(f"{SRC}/styles.css", encoding="utf-8").read()
js = open(f"{SRC}/app.js", encoding="utf-8").read()
page = open(f"{SRC}/index.html", encoding="utf-8").read()
data = json.load(open(f"{SRC}/data/kalamaraton.json", encoding="utf-8"))

# ---------- CSS: scope everything under #kmr ----------
css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)

def scope_sel(sel):
    sel = sel.strip()
    special = {":root": "#kmr", "body": "#kmr", "*": "#kmr *", "main": "#kmr .kmr-main"}
    if sel in special:
        return special[sel]
    sel = sel.replace(".hero h1", ".hero .kmr-h1")
    return "#kmr " + sel

def scope_block(text):
    out, i = [], 0
    while i < len(text):
        j = text.find("{", i)
        if j < 0:
            break
        head = text[i:j].strip()
        if head.startswith("@media"):
            depth, k = 1, j + 1
            while depth:
                depth += {"{": 1, "}": -1}.get(text[k], 0)
                k += 1
            out.append(head + "{" + scope_block(text[j + 1:k - 1]) + "}")
            i = k
        else:
            k = text.find("}", j)
            body = " ".join(text[j + 1:k].split())
            sels = ",".join(scope_sel(s) for s in head.split(","))
            out.append(f"{sels}{{{body}}}")
            i = k + 1
    return "\n".join(out)

scoped = scope_block(css)
# Blogger-specific adjustments
scoped = scoped.replace("minmax(380px, 1fr)", "minmax(300px, 1fr)")
scoped = scoped.replace("#kmr .filters{position: sticky; top: 0; z-index: 20;", "#kmr .filters{position: static; z-index: 20;")
scoped = scoped.replace("#kmr .tabs{position: sticky; top: 0;}", "#kmr .tabs{position: static;}")
assert "position: static; z-index: 20" in scoped

reset = """#kmr{line-height:1.5;text-align:left;margin:0 0 20px;padding:12px;border-radius:16px}
#kmr h2,#kmr h3,#kmr p,#kmr .kmr-h1{font-family:inherit;text-transform:none;font-style:normal;color:inherit;border:0;padding:0;background:none}
#kmr h2{color:var(--ink)}#kmr h2::before,#kmr h2::after,#kmr h3::before,#kmr h3::after{content:none;display:none}
#kmr table{margin:0;border:0;width:auto}#kmr td,#kmr th{border:0;background:none;color:inherit}
#kmr label{margin:0;font-family:inherit}#kmr input,#kmr select,#kmr button{text-transform:none;letter-spacing:normal;box-shadow:none}
#kmr .wrap{max-width:none;padding:0}
#kmr .hero{border-radius:14px;padding:32px 24px 26px}
#kmr .filters{border-radius:0 0 12px 12px;padding:0 14px}
#kmr .kmr-main{padding-top:18px}
#kmr .kmr-h1{font-size:clamp(30px,5vw,46px);font-weight:700;margin:0;letter-spacing:-.02em;line-height:1.05;color:#fff}
#kmr .kmr-intro{margin:0 0 18px}#kmr .kmr-intro p{margin:0 0 10px;font-size:16px}
#kmr .kmr-static{margin-top:8px}
#kmr .kmr-static table.data th{cursor:default}
#kmr .kmr-wgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:0 16px}@media (max-width:520px){#kmr .kmr-wgrid{grid-template-columns:1fr}}"""

CLEAN = """#kmr{font-family:inherit;font-size:15px;background:none;padding:0;border-radius:0;--line:#e3e6e4}
#kmr .hero{background:none;color:var(--ink);padding:0 0 22px;border-radius:0;border-bottom:1px solid var(--line)}
#kmr .eyebrow{color:var(--muted);letter-spacing:.08em;font-size:12px}
#kmr .kmr-h1,#kmr .hero .kmr-h1{font-size:30px;color:var(--ink);font-weight:700;letter-spacing:0}
#kmr .hero .kmr-h1 span{color:inherit;font-weight:700}
#kmr .lede{color:var(--ink-2);font-size:15px;margin:10px 0 18px}
#kmr .hero-stats{gap:14px 0}
#kmr .hero-stats div{background:none;border:0;border-left:2px solid var(--line);border-radius:0;padding:2px 18px 2px 12px;min-width:0}
#kmr .hero-stats b{color:var(--ink);font-size:20px}
#kmr .hero-stats span{color:var(--ink-2);font-size:12px}
#kmr .filters{background:none;backdrop-filter:none;box-shadow:none;border-radius:0;border-bottom:1px solid var(--line);padding:18px 0 6px}
#kmr .filter-grid{gap:16px 22px;padding:0 0 10px}
#kmr .f{gap:6px;font-size:12px}
#kmr .f-check{padding-bottom:10px}
#kmr input,#kmr select,#kmr button{font-size:13px}
#kmr input[type=search],#kmr input:not([type]),#kmr select,#kmr button.ghost{border-radius:3px;border-color:#cfd5d2}
#kmr .tabs{gap:6px 18px;flex-wrap:wrap;padding:12px 0 8px;overflow:visible}
#kmr .tabs a{padding:4px 0;border-radius:0;font-size:13px;border-bottom:2px solid transparent}
#kmr .tabs a:hover,#kmr .tabs a.active{background:none;color:var(--accent);border-bottom-color:var(--accent)}
#kmr .kmr-main{padding-top:6px;padding-bottom:0}
#kmr .panel{background:none;box-shadow:none;border-radius:0;padding:30px 0;margin:0;border-bottom:1px solid var(--line)}
#kmr .panel-head{margin-bottom:14px}
#kmr .panel-head h2{font-size:21px}
#kmr h3{font-size:14px;margin:0 0 12px}
#kmr .hint{font-size:13px}
#kmr .inline-controls{gap:14px 18px;margin-bottom:14px}
#kmr .grid-2{display:block}
#kmr .card{border:0;border-radius:0;padding:0;margin-top:28px}
#kmr .kpis{gap:14px;margin:10px 0 6px}
#kmr .kpi{background:none;border-radius:0;border-left:3px solid var(--line);padding:4px 12px}
#kmr .kpi.accent{background:none;border-left-color:var(--accent)}
#kmr .kpi b{font-size:20px}
#kmr .table-wrap{border-radius:0}
#kmr table.data{font-size:13px}
#kmr table.data th{font-size:11px;background:#f5f6f5}
#kmr table.data td{padding:8px 10px}
#kmr .pill{background:none;padding:0;border-radius:0;margin:0 10px 0 0;font-size:12px}
#kmr .pill.ace{background:none;color:#a24d12}
#kmr .pill.city{background:none;color:var(--ink-2)}
#kmr .chip{border-radius:3px}
#kmr .ace-year.mine{border-radius:0}
#kmr .ace-years{gap:10px}
#kmr .empty{border-radius:0}
#kmr .tooltip{border-radius:3px}
#kmr .bar,#kmr .bar i{border-radius:0}
#kmr .kmr-intro p{font-size:15px}
#kmr .kmr-static{margin-top:0}
#kmr .foot{padding:18px 0}
#kmr .ace-item{gap:6px;margin:2px 18px 2px 0}"""

_c = scoped + "\n" + reset + "\n" + CLEAN
_c = re.sub(r"\s*([{};,>])\s*", r"\1", _c); _c = re.sub(r":\s+", ":", _c); _c = _c.replace(";}", "}")

def merge_css(c):
    """Yhdistää saman valitsimen säännöt (myöhempi voittaa), jotta ylikirjoitetut koristetyylit
    eivät jää koodiin. Jokainen valitsin tulostetaan ensimmäisen esiintymänsä kohdalle."""
    rules, order = {}, []
    def walk(text, media):
        i = 0
        while True:
            j = text.find("{", i)
            if j < 0:
                return
            head = text[i:j].strip()
            if head.startswith("@media"):
                d, k = 1, j + 1
                while d:
                    d += {"{": 1, "}": -1}.get(text[k], 0); k += 1
                walk(text[j + 1:k - 1], head); i = k; continue
            k = text.find("}", j)
            decls = [x for x in text[j + 1:k].split(";") if x.strip()]
            for sel in head.split(","):
                key = (media, sel.strip())
                d = rules.setdefault(key, {})
                for x in decls:
                    prop, _, val = x.partition(":")
                    d.pop(prop.strip(), None); d[prop.strip()] = val.strip()
                if key not in order: order.append(key)
            i = k + 1
    walk(c, None)
    # ryhmittele peräkkäiset saman median säännöt
    out, cur_media, buf = [], None, []
    def flush():
        if buf:
            body = "".join(buf)
            out.append(f"{cur_media}{{{body}}}" if cur_media else body)
    for key in order:
        media, sel = key
        if media != cur_media:
            flush(); buf.clear(); cur_media = media
        decl = ";".join(f"{k}:{v}" for k, v in rules[key].items())
        buf.append(f"{sel}{{{decl}}}")
    flush()
    return "".join(out)

_c = merge_css(_c)
# poista muuttujat, joita mikään ei enää käytä
for _v in set(re.findall(r"(--[\w-]+):", _c)):
    if f"var({_v})" not in _c and f"var({_v})" not in js:
        _c = re.sub(re.escape(_v) + r":[^;}]*;?", "", _c)
style = "<style>" + _c + "</style>"

# ---------- HTML body ----------
body = page.split("<body>", 1)[1].split('<script src="app.js"></script>', 1)[0].strip()
body = body.replace('<header class="hero">', '<div class="hero">').replace("</header>", "</div>")
body = body.replace('<main class="wrap">', '<main class="wrap kmr-main">')
body = body.replace('<footer class="foot">', '<div class="foot">').replace("</footer>", "</div>")
body = body.replace("<h1>", '<div class="kmr-h1">').replace("</h1>", "</div>")
assert "<header" not in body and "<h1" not in body
_yrs = sorted({r["year"] for r in data["results"]})
body = body.replace("2001–2026", f"{_yrs[0]}–{_yrs[-1]}")

# ---------- static, indexable content from the data ----------
R = data["results"]
teams = len({r["team"] for r in R})
best = max(R, key=lambda r: r["species"])
fast = min((r for r in R if r["minutes"] is not None), key=lambda r: r["minutes"])
hki_years = sorted({r["year"] for r in R if r["city"] == "Helsinki"})
e = html.escape

intro = f"""<div class="kmr-intro">
<p><strong>Kalamaraton</strong> on 24 tunnin lajikalastuskilpailu, jossa joukkueet yrittävät saada vuorokauden aikana mahdollisimman monta eri kalalajia. Tälle sivulle on koottu kisan kaikki tulokset vuosilta {hki_years[0]}–{hki_years[-1]}: Helsingin {len(hki_years)} kisaa sekä Kotkan, Turun ja Joensuun osakilpailut. Mukana on yhteensä {len(R):,} tulosriviä ja {teams} joukkuetta.</p>
<p>Valitse joukkue, niin näet sen koko kisahistorian, sijoitukset, lajimäärät, 10 lajin saantiajat ja ässälajit. Voit myös verrata kahta joukkuetta ja suodattaa tuloksia kisapaikan, vuosien, lajimäärän ja sijoituksen mukaan. Kaikkien aikojen ennätys on {best['species']} lajia ({e(best['team'])}, {best['city']} {best['year']}), ja nopeimmin kymmenen lajia on saanut {e(fast['team'])} ({fast['city']} {fast['year']}, {fast['minutes']} minuutissa).</p>
</div>""".replace(f"{len(R):,}", f"{len(R):,}".replace(",", " "))

def winners_table(city, with_time):
    rows = sorted((r for r in R if r["city"] == city and r["rank"] == 1), key=lambda r: -r["year"])
    th = "<tr><th>Vuosi</th><th>Voittaja</th><th class=\"num\">Lajeja</th>" + ("<th class=\"num\">10 lajia</th>" if with_time else "") + "</tr>"
    trs = "".join(
        f"<tr><td>{r['year']}</td><td>{e(r['team'])}</td><td class=\"num\">{r['species']}</td>"
        + (f"<td class=\"num\">{r['time'] or '–'}</td>" if with_time else "") + "</tr>"
        for r in rows)
    return f'<div class="table-wrap"><table class="data"><thead>{th}</thead><tbody>{trs}</tbody></table></div>'

others = "".join(f"<h3 class=\"mt\">{c}</h3>{winners_table(c, False)}" for c in ["Kotka", "Turku", "Joensuu"])
static = f"""<section class="panel kmr-static" id="voittajat">
<div class="panel-head"><h2>Kalamaratonin voittajat vuosittain</h2>
<p class="hint">Voittajajoukkue ja sen lajimäärä jokaisesta kisasta. Sarake ”10 lajia” on kellonaika, jolloin voittaja sai kymmenennen lajinsa (kisa alkaa klo 12).</p></div>
<div class="kmr-wgrid"><div class="card"><h3>Helsinki</h3>{winners_table("Helsinki", True)}</div>
<div class="card">{others.replace('<h3 class="mt">', '<h3>', 1)}</div></div>
</section>"""
body = body.replace('  <div class="foot">', static + '\n  <div class="foot">', 1)
assert 'id="voittajat"' in body

# ---------- JS ----------
js2 = js.replace('fetch("data/kalamaraton.json")', f'fetch("{DATA_URL}")')
js2 = js2.replace('document.body.insertAdjacentHTML("afterbegin"', 'document.getElementById("kmr").insertAdjacentHTML("afterbegin"')
js2 = js2.replace('$$("main section")', '$$("#kmr .kmr-main section")')
for needle in (DATA_URL, 'getElementById("kmr")', '#kmr .kmr-main section'):
    assert needle in js2, needle
assert "</script" not in js2

shim = """(function(f){window.fetch=function(u,o){if(u==="data/kalamaraton.json")u="%s";return f.call(this,u,o);};})(window.fetch);""" % DATA_URL
out = f"""<!-- Kalamaraton-tilastot (lähde: github.com/taimenmiesai/kalamaraton). Toiminnallisuus ja data ladataan GitHub Pagesista. Muokkaa vain HTML-näkymässä. -->
{style}
<div id="kmr">
{intro}
{body}
</div>
<script>{shim}</script>
<script src="https://taimenmiesai.github.io/kalamaraton/app.js"></script>
"""
open(OUT, "w", encoding="utf-8").write(out)
print(len(out), "bytes")
