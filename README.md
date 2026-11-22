# Kalamaraton – tulokset ja tilastot

Selainpohjainen tilastosivusto Kalamaratonin tuloksille (Helsinki 2001–2026 sekä Kotka, Turku ja Joensuu).

## Ominaisuudet

- **Joukkueprofiili**: valitse joukkue ja näe osallistumiset, voitot, palkintosijat, lajimäärät, sijoitukset, 10 lajin ajat ja ässät. Vertailu toiseen joukkueeseen.
- **Suodattimet**: kisapaikka, vuosiväli, lajimääräryhmä (alle 20 / 20–23 / 24–26 / 27–29 / 30+), sijoitusraja (voittajat, top 3/5/10), vain ässän saaneet. Valinnat tallentuvat osoitteeseen, joten näkymän voi jakaa linkkinä.
- **Tulokset**: lajiteltava ja haettava taulukko, CSV-lataus.
- **10 lajin saantiaika**: nopeimmat ajat, aikojen jakauma, vuoden nopein ja mediaani, joukkueiden keskiarvot.
- **Ässälajit**: ässät vuosittain, eniten ässiä saaneet joukkueet ja yleisimmät ässälajit.
- **Kaikkien aikojen tilastot**, **lajien lämpökartta** ja **vuosikooste**.

## Käyttö

Sivu on staattinen (`index.html`, `app.js`, `styles.css`, `data/kalamaraton.json`), joten sen voi julkaista GitHub Pagesissa sellaisenaan.
Paikallisesti: `python3 -m http.server` ja avaa http://localhost:8000.

## Datan päivitys

1. Vie Google Sheets -taulukko "Kalamaraton tulosdata" tekstimuotoon (samaan muotoon kuin `data/raw/Kalamaraton_tulosdata.txt`, jossa jokainen välilehti alkaa rivillä `## Sheet name: …`).
2. Aja `python3 scripts/parse.py data/raw/Kalamaraton_tulosdata.txt data/kalamaraton.json`.

Lähde: Kalamaraton tulosdata (Google Sheets).
