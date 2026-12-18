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

Data tulee Google Sheets -taulukosta "Kalamaraton tulosdata" (julkinen linkki). GitHub Actions -työnkulku
`.github/workflows/update-data.yml` ajetaan automaattisesti kerran vuodessa 31.5. ja tarvittaessa käsin
(Actions › Päivitä tulosdata › Run workflow). Se

1. hakee välilehdet CSV:nä (`scripts/fetch_sheet.py`, välilehtien gid:t skriptissä),
2. muuntaa ne `data/kalamaraton.json`-tiedostoksi (`scripts/parse.py`),
3. keskeyttää, jos tulosrivejä katoaa (`scripts/check_data.py`), eli taulukon rakenne on muuttunut,
4. rakentaa Blogger-version `blogger/kalamaraton-blogger.html` (`scripts/build_blogger.py`),
5. committaa muutokset, jolloin GitHub Pages ja blogisivu päivittyvät.

Blogin staattinen osa (johdannon luvut ja voittajataulukko) on kiinteää HTML:ää: liitä päivitetty
`blogger/kalamaraton-blogger.html` blogisivulle HTML-näkymässä.

Paikallisesti: `python3 scripts/fetch_sheet.py && python3 scripts/parse.py data/raw/Kalamaraton_tulosdata.txt data/kalamaraton.json`.

Lähde: Kalamaraton tulosdata (Google Sheets).
