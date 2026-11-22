/* Kalamaraton – tilastosivusto. Ei riippuvuuksia. */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const coll = new Intl.Collator("fi");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtN = (n, d = 0) => (n == null || isNaN(n) ? "–" : n.toLocaleString("fi-FI", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const CITIES = ["Helsinki", "Kotka", "Turku", "Joensuu"];
  const CITY_COLORS = { Helsinki: "#0d6e6e", Kotka: "#e07a2f", Turku: "#5b6fb5", Joensuu: "#8a5a9e" };
  const TEAM_COLOR = "#e07a2f";
  const COMPARE_COLOR = "#3f63c9";
  const BASE_COLOR = "#0d6e6e";

  // minutes since 12:00 start -> clock / duration
  const clock = (m) => {
    if (m == null) return "–";
    const t = (Math.round(m) + 720) % 1440;
    return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.round(t % 60)).padStart(2, "0")}`;
  };
  const dur = (m) => {
    if (m == null) return "–";
    m = Math.round(m);
    const h = Math.floor(m / 60), mm = m % 60;
    return h ? `${h} h ${String(mm).padStart(2, "0")} min` : `${mm} min`;
  };
  const median = (a) => {
    if (!a.length) return null;
    const s = [...a].sort((x, y) => x - y), i = Math.floor(s.length / 2);
    return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
  };
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

  let DATA, ALL, TEAMS, FIELD; // FIELD: (city|year) -> {n, winner...}
  const state = {
    team: "", compare: "", city: "Helsinki", from: null, to: null, group: "all", rank: 999, aces: false,
    search: "", onlyTeamRows: false, page: 0, minStarts: 3, speciesCity: "Helsinki", speciesSort: "total",
    speciesSearch: "", speciesSel: "",
    sorts: {
      results: { key: "year", dir: -1 }, fastest: { key: "minutes", dir: 1 }, teamTime: { key: "avg", dir: 1 },
      leader: { key: "wins", dir: -1 }, aceTeams: { key: "count", dir: -1 }, aceSpecies: { key: "count", dir: -1 },
      years: { key: "year", dir: -1 }, teamYears: { key: "year", dir: -1 },
    },
  };

  /* ---------- data loading ---------- */
  fetch("data/kalamaraton.json")
    .then((r) => r.json())
    .then((d) => { DATA = d; init(); })
    .catch((e) => { document.body.insertAdjacentHTML("afterbegin", `<p style="padding:20px;color:#a00">Datan lataus epäonnistui: ${esc(e.message)}</p>`); });

  function init() {
    ALL = DATA.results;
    FIELD = new Map();
    for (const r of ALL) {
      const k = r.city + "|" + r.year;
      const f = FIELD.get(k) || { n: 0, best: 0, rows: [] };
      f.n++; f.best = Math.max(f.best, r.species); f.rows.push(r);
      FIELD.set(k, f);
    }
    TEAMS = [...new Set(ALL.map((r) => r.team))].sort(coll.compare);
    $("#teamList").innerHTML = TEAMS.map((t) => `<option value="${esc(t)}">`).join("");
    $("#city").innerHTML = `<option value="all">Kaikki kisapaikat</option>` + CITIES.map((c) => `<option>${c}</option>`).join("");
    $("#speciesCity").innerHTML = Object.keys(DATA.species).map((c) => `<option>${c}</option>`).join("");
    readHash();
    bind();
    renderHero();
    syncControls();
    render();
  }

  /* ---------- url state ---------- */
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1).includes("=") ? location.hash.slice(1) : "");
    if (p.has("joukkue")) state.team = matchTeam(p.get("joukkue")) || "";
    if (p.has("vertaa")) state.compare = matchTeam(p.get("vertaa")) || "";
    if (p.has("paikka")) state.city = p.get("paikka");
    if (p.has("alku")) state.from = +p.get("alku");
    if (p.has("loppu")) state.to = +p.get("loppu");
    if (p.has("lajit")) state.group = p.get("lajit");
    if (p.has("sija")) state.rank = +p.get("sija");
    if (p.has("assat")) state.aces = true;
  }
  function writeHash() {
    const p = new URLSearchParams();
    if (state.team) p.set("joukkue", state.team);
    if (state.compare) p.set("vertaa", state.compare);
    if (state.city !== "Helsinki") p.set("paikka", state.city);
    const yrs = yearsFor(state.city);
    if (state.from && state.from !== yrs[0]) p.set("alku", state.from);
    if (state.to && state.to !== yrs[yrs.length - 1]) p.set("loppu", state.to);
    if (state.group !== "all") p.set("lajit", state.group);
    if (state.rank !== 999) p.set("sija", state.rank);
    if (state.aces) p.set("assat", "1");
    const s = p.toString();
    history.replaceState(null, "", s ? "#" + s : location.pathname + location.search);
  }
  function matchTeam(v) {
    if (!v) return "";
    const k = v.trim().toLowerCase();
    return TEAMS.find((t) => t.toLowerCase() === k) || "";
  }

  /* ---------- controls ---------- */
  function yearsFor(city) {
    return [...new Set(ALL.filter((r) => city === "all" || r.city === city).map((r) => r.year))].sort((a, b) => a - b);
  }
  function syncControls() {
    const yrs = yearsFor(state.city);
    if (!state.from || state.from < yrs[0] || state.from > yrs[yrs.length - 1]) state.from = yrs[0];
    if (!state.to || state.to > yrs[yrs.length - 1] || state.to < yrs[0]) state.to = yrs[yrs.length - 1];
    if (state.from > state.to) [state.from, state.to] = [state.to, state.from];
    const opts = yrs.map((y) => `<option>${y}</option>`).join("");
    $("#yearFrom").innerHTML = opts; $("#yearTo").innerHTML = opts;
    $("#yearFrom").value = state.from; $("#yearTo").value = state.to;
    $("#city").value = state.city;
    $("#team").value = state.team; $("#compare").value = state.compare;
    $("#speciesGroup").value = state.group; $("#rankLimit").value = state.rank;
    $("#onlyAces").checked = state.aces;
    if (state.city !== "all" && DATA.species[state.city]) state.speciesCity = state.city;
    $("#speciesCity").value = state.speciesCity;
  }

  function bind() {
    const teamChange = (key) => (e) => {
      const m = matchTeam(e.target.value);
      if (m || !e.target.value) { state[key] = m; state.page = 0; render(); }
    };
    $("#team").addEventListener("change", teamChange("team"));
    $("#team").addEventListener("input", (e) => { const m = matchTeam(e.target.value); if (m && m !== state.team) { state.team = m; state.page = 0; render(); } });
    $("#compare").addEventListener("change", teamChange("compare"));
    $("#compare").addEventListener("input", (e) => { const m = matchTeam(e.target.value); if (m && m !== state.compare) { state.compare = m; render(); } });
    $("#teamClear").addEventListener("click", () => { state.team = ""; state.compare = ""; syncControls(); render(); });
    $("#city").addEventListener("change", (e) => { state.city = e.target.value; state.from = state.to = null; state.page = 0; syncControls(); render(); });
    $("#yearFrom").addEventListener("change", (e) => { state.from = +e.target.value; state.page = 0; syncControls(); render(); });
    $("#yearTo").addEventListener("change", (e) => { state.to = +e.target.value; state.page = 0; syncControls(); render(); });
    $("#speciesGroup").addEventListener("change", (e) => { state.group = e.target.value; state.page = 0; render(); });
    $("#rankLimit").addEventListener("change", (e) => { state.rank = +e.target.value; state.page = 0; render(); });
    $("#onlyAces").addEventListener("change", (e) => { state.aces = e.target.checked; state.page = 0; render(); });
    $("#reset").addEventListener("click", () => {
      Object.assign(state, { team: "", compare: "", city: "Helsinki", from: null, to: null, group: "all", rank: 999, aces: false, search: "", onlyTeamRows: false, page: 0 });
      $("#tableSearch").value = ""; $("#onlyTeamRows").checked = false;
      syncControls(); render();
    });
    $("#tableSearch").addEventListener("input", (e) => { state.search = e.target.value; state.page = 0; renderResults(); });
    $("#onlyTeamRows").addEventListener("change", (e) => { state.onlyTeamRows = e.target.checked; state.page = 0; renderResults(); });
    $("#csv").addEventListener("click", downloadCsv);
    $("#minStarts").addEventListener("change", (e) => { state.minStarts = +e.target.value; renderLeaders(); });
    $("#speciesCity").addEventListener("change", (e) => { state.speciesCity = e.target.value; state.speciesSel = ""; renderSpecies(); });
    $("#speciesSort").addEventListener("change", (e) => { state.speciesSort = e.target.value; renderSpecies(); });
    $("#speciesSearch").addEventListener("input", (e) => { state.speciesSearch = e.target.value; renderSpecies(); });

    // team links anywhere
    document.addEventListener("click", (e) => {
      const a = e.target.closest("[data-team]");
      if (!a) return;
      e.preventDefault();
      state.team = a.dataset.team; $("#team").value = state.team; state.page = 0;
      render();
      $("#joukkue").scrollIntoView({ behavior: "smooth" });
    });
    // tooltips
    const tip = $("#tooltip");
    document.addEventListener("mousemove", (e) => {
      const t = e.target.closest("[data-tip]");
      if (!t) { tip.style.opacity = 0; return; }
      tip.innerHTML = t.dataset.tip;
      const x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
      tip.style.left = x + "px"; tip.style.top = (e.clientY + 14) + "px"; tip.style.opacity = 1;
    });
    let rt, lastW = window.innerWidth;
    window.addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(() => { if (Math.abs(window.innerWidth - lastW) > 40) { lastW = window.innerWidth; render(); } }, 250);
    });
    // active tab highlight
    const links = $$(".tabs a");
    const obs = new IntersectionObserver((ents) => {
      ents.forEach((en) => { if (en.isIntersecting) links.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === "#" + en.target.id)); });
    }, { rootMargin: "-40% 0px -55% 0px" });
    $$("main section").forEach((s) => obs.observe(s));
  }

  /* ---------- filtering ---------- */
  function inScope(r) {
    return (state.city === "all" || r.city === state.city) && r.year >= state.from && r.year <= state.to;
  }
  function filtered() {
    const [gMin, gMax] = state.group === "all" ? [0, 999] : state.group.split("-").map(Number);
    return ALL.filter((r) => inScope(r) && r.species >= gMin && r.species <= gMax && r.rank <= state.rank && (!state.aces || r.aces.length));
  }
  const teamOf = (name) => ALL.filter((r) => r.team === name && inScope(r)).sort((a, b) => a.year - b.year || coll.compare(a.city, b.city));
  const rowClass = (r) => (r.team === state.team ? "hl" : r.team === state.compare ? "hl2" : "");
  const teamLink = (t) => `<a href="#joukkue" class="teamlink" data-team="${esc(t)}">${esc(t)}</a>`;
  const cityPill = (c) => (state.city === "all" ? ` <span class="pill city">${esc(c)}</span>` : "");
  const acePills = (a) => a.map((x) => `<span class="pill ace">${esc(x)}</span>`).join("");

  /* ---------- generic sortable table ---------- */
  function table(el, cols, rows, sortKey, { limit, offset = 0, rowCls } = {}) {
    const st = state.sorts[sortKey];
    const col = cols.find((c) => c.key === st.key) || cols[0];
    const val = col.sort || ((r) => r[col.key]);
    const sorted = [...rows].sort((a, b) => {
      const x = val(a), y = val(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      const c = typeof x === "string" ? coll.compare(x, y) : x - y;
      return c * st.dir || (a.year && b.year ? b.year - a.year : 0) || (a.rank ?? 0) - (b.rank ?? 0);
    });
    const shown = limit ? sorted.slice(offset, offset + limit) : sorted;
    el.innerHTML = `<thead><tr>${cols.map((c) => `<th data-k="${c.key}" class="${c.num ? "num" : ""} ${c.nosort ? "nosort" : ""}">${c.label}${c.key === st.key ? `<span class="arr">${st.dir > 0 ? "▲" : "▼"}</span>` : ""}</th>`).join("")}</tr></thead>
      <tbody>${shown.length ? shown.map((r, i) => `<tr class="${rowCls ? rowCls(r) : ""}">${cols.map((c) => `<td class="${c.num ? "num" : ""}">${c.render ? c.render(r, i + offset) : esc(r[c.key] ?? "–")}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${cols.length}" class="muted">Ei tuloksia valituilla suodattimilla.</td></tr>`}</tbody>`;
    $$("th", el).forEach((th) => th.addEventListener("click", () => {
      const k = th.dataset.k, c = cols.find((x) => x.key === k);
      if (c.nosort) return;
      if (st.key === k) st.dir *= -1; else { st.key = k; st.dir = c.defDir || (c.num ? -1 : 1); }
      table(el, cols, rows, sortKey, { limit, offset: 0, rowCls });
      if (sortKey === "results") { state.page = 0; renderResults(); }
    }));
    return sorted.length;
  }

  /* ---------- svg charts ---------- */
  function lineChart(el, series, o = {}) {
    const W = Math.max(320, el.clientWidth || 640), H = o.h || 240, m = { t: 12, r: 16, b: 28, l: o.ml || 40 };
    const pts = series.flatMap((s) => s.points);
    if (!pts.length) { el.innerHTML = `<div class="empty">Ei dataa valitulle rajaukselle.</div>`; return; }
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    let y0 = o.yMin ?? Math.min(...ys), y1 = o.yMax ?? Math.max(...ys);
    if (y0 === y1) { y0 -= 1; y1 += 1; }
    const pad = (y1 - y0) * 0.08; if (o.yMin == null) y0 -= pad; if (o.yMax == null) y1 += pad;
    const X = (v) => m.l + (x1 === x0 ? (W - m.l - m.r) / 2 : ((v - x0) / (x1 - x0)) * (W - m.l - m.r));
    const Y = (v) => o.invert ? m.t + ((v - y0) / (y1 - y0)) * (H - m.t - m.b) : H - m.b - ((v - y0) / (y1 - y0)) * (H - m.t - m.b);
    const yt = (o.ticks ? o.ticks(y0, y1) : niceTicks(y0, y1, 5)).concat(o.extraTicks || []).filter((v) => v >= y0 && v <= y1), xt = xTicks(x0, x1, W);
    const yf = o.yFmt || ((v) => fmtN(v));
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || "kaavio")}"><g class="grid">${yt.map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/>`).join("")}</g>
      <g class="axis">${yt.map((v) => `<text x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${yf(v)}</text>`).join("")}${xt.map((v) => `<text x="${X(v)}" y="${H - 8}" text-anchor="middle">${v}</text>`).join("")}</g>`;
    for (const se of series) {
      const p = [...se.points].sort((a, b) => a.x - b.x);
      if (p.length > 1 && !se.noLine) s += `<path d="${p.map((q, i) => (i ? "L" : "M") + X(q.x).toFixed(1) + "," + Y(q.y).toFixed(1)).join("")}" fill="none" stroke="${se.color}" stroke-width="${se.width || 2}" ${se.dash ? `stroke-dasharray="${se.dash}"` : ""} stroke-linejoin="round" stroke-linecap="round"/>`;
      if (se.dots !== false) s += p.map((q) => `<circle cx="${X(q.x)}" cy="${Y(q.y)}" r="${se.r || 3.5}" fill="${se.hollow ? "#fff" : se.color}" stroke="${se.color}" stroke-width="1.5" data-tip="${esc(q.tip || `${se.name}: ${yf(q.y)} (${q.x})`)}"/>`).join("");
    }
    s += `</svg>`;
    if (series.length > 1 || o.legend) s += `<div class="legend">${series.map((se) => `<span><i style="background:${se.color};${se.dash ? "opacity:.6" : ""}"></i>${esc(se.name)}</span>`).join("")}</div>`;
    el.innerHTML = s;
  }
  function niceTicks(a, b, n) {
    const span = b - a, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => span / k <= n) || 10 * mag;
    const out = [];
    for (let v = Math.ceil(a / step) * step; v <= b + 1e-9; v += step) out.push(+v.toFixed(6));
    return out;
  }
  function xTicks(a, b, W = 640) {
    const span = b - a, step = span > 16 || (W < 500 && span > 8) ? 5 : span > 8 ? 2 : 1, out = [];
    for (let v = Math.ceil(a / step) * step; v <= b; v += step) out.push(v);
    if (!out.length) out.push(a);
    return out;
  }
  function timeTicks(a, b) { // minutes, ticks on 30 / 60 min
    const step = b - a > 600 ? 180 : b - a > 300 ? 120 : b - a > 150 ? 60 : 30, out = [];
    for (let v = Math.ceil(a / step) * step; v <= b; v += step) out.push(v);
    return out;
  }

  /* ---------- render ---------- */
  function render() {
    writeHash();
    renderTeam();
    renderResults();
    renderTimes();
    renderAces();
    renderLeaders();
    renderSpecies();
    renderYears();
  }

  function renderHero() {
    const hk = ALL.filter((r) => r.city === "Helsinki");
    const yrs = new Set(hk.map((r) => r.year)).size;
    const fish = DATA.years.filter((y) => y.city === "Helsinki").reduce((s, y) => s + (y.fish || 0), 0);
    const rec = hk.reduce((a, r) => (r.species > a.species ? r : a), hk[0]);
    const fast = hk.filter((r) => r.minutes != null).reduce((a, r) => (r.minutes < a.minutes ? r : a));
    $("#heroStats").innerHTML = [
      [yrs, "kisaa Helsingissä"], [fmtN(ALL.length), "joukkuetulosta"], [fmtN(TEAMS.length), "eri joukkuetta"],
      [fmtN(fish), "ilmoitettua kalaa (Hki)"], [rec.species + " lajia", `ennätys: ${esc(rec.team)} ${rec.year}`],
      [fast.time, `nopein 10 lajia: ${esc(fast.team)} ${fast.year}`],
    ].map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join("");
  }

  /* --- team profile --- */
  function teamStats(name) {
    const rows = teamOf(name);
    if (!rows.length) return null;
    const times = rows.filter((r) => r.minutes != null);
    const fastest = times.reduce((a, r) => (!a || r.minutes < a.minutes ? r : a), null);
    const best = rows.reduce((a, r) => (r.species > a.species || (r.species === a.species && r.rank < a.rank) ? r : a));
    return {
      rows, starts: rows.length, wins: rows.filter((r) => r.rank === 1).length, podium: rows.filter((r) => r.rank <= 3).length,
      top10: rows.filter((r) => r.rank <= 10).length, bestRank: Math.min(...rows.map((r) => r.rank)), best,
      avgSpecies: avg(rows.map((r) => r.species)), fastest, medTime: median(times.map((r) => r.minutes)),
      aces: rows.flatMap((r) => r.aces.map((a) => ({ a, r }))),
      cities: [...new Set(rows.map((r) => r.city))],
    };
  }

  function renderTeam() {
    const el = $("#teamProfile");
    if (!state.team) {
      $("#teamHint").textContent = "Valitse joukkue yläpalkista tai alla olevista, niin näet sen koko kisahistorian.";
      const pop = Object.entries(ALL.filter(inScope).reduce((m, r) => ((m[r.team] = (m[r.team] || 0) + 1), m), {}))
        .sort((a, b) => b[1] - a[1]).slice(0, 18);
      el.innerHTML = `<div class="empty">Ei valittua joukkuetta. Eniten osallistumisia valitulla aikavälillä:<div class="chips" style="justify-content:center">${pop.map(([t, n]) => `<button class="chip" data-team="${esc(t)}">${esc(t)} · ${n}</button>`).join("")}</div></div>`;
      return;
    }
    const s = teamStats(state.team);
    $("#teamHint").textContent = "Lukuihin vaikuttavat kisapaikka- ja vuosisuodattimet.";
    if (!s) { el.innerHTML = `<div class="empty">Joukkueella <b>${esc(state.team)}</b> ei ole tuloksia valitulla kisapaikalla ja aikavälillä.</div>`; return; }
    const c = state.compare ? teamStats(state.compare) : null;
    const kp = (b, sp, sm, cls = "") => `<div class="kpi ${cls}"><b>${b}</b><span>${sp}</span>${sm ? `<small>${sm}</small>` : ""}</div>`;
    const cmp = (f) => (c ? `vertailu: ${f(c)}` : "");
    const yrs = s.rows.map((r) => r.year);
    el.innerHTML = `
      <div class="profile-title"><h3>${esc(state.team)}</h3><span class="muted">${s.cities.join(", ")} · ${Math.min(...yrs)}–${Math.max(...yrs)}</span>
        ${c ? `<span class="pill" style="background:#eaf1ff;color:${COMPARE_COLOR}">vs. ${esc(state.compare)}</span>` : ""}</div>
      <div class="kpis">
        ${kp(s.starts, "osallistumista", cmp((x) => x.starts))}
        ${kp(s.wins, "voittoa", cmp((x) => x.wins), s.wins ? "accent" : "")}
        ${kp(s.podium, "palkintosijaa (top 3)", cmp((x) => x.podium))}
        ${kp(s.bestRank + ".", "paras sijoitus", cmp((x) => x.bestRank + "."))}
        ${kp(s.best.species, "paras lajimäärä", `${s.best.year}${s.cities.length > 1 ? " " + s.best.city : ""}` + (c ? ` · vertailu ${c.best.species}` : ""))}
        ${kp(fmtN(s.avgSpecies, 1), "lajia keskimäärin", cmp((x) => fmtN(x.avgSpecies, 1)))}
        ${kp(s.fastest ? s.fastest.time : "–", "nopein 10 lajia", s.fastest ? `${dur(s.fastest.minutes)}, ${s.fastest.year}` : "ei merkittyjä aikoja")}
        ${kp(s.aces.length, "ässälajia", s.aces.length ? s.aces.map((x) => x.a).join(", ") : "")}
      </div>
      <div class="grid-2">
        <div class="card"><h3>Lajimäärä vuosittain</h3><div class="chart" id="tSpecies"></div></div>
        <div class="card"><h3>Sijoitus vuosittain</h3><div class="chart" id="tRank"></div></div>
      </div>
      <div class="card"><h3>Kaikki kisat</h3><div class="table-wrap short"><table class="data" id="teamYears"></table></div></div>`;

    // charts
    const winners = (cities) => cities.map((city) => ({
      name: `Voittajan lajimäärä${cities.length > 1 ? " (" + city + ")" : ""}`, color: "#b8c4c1", dash: "4 4", width: 1.5, r: 2.5,
      points: [...FIELD.entries()].filter(([k]) => k.startsWith(city + "|")).map(([k, f]) => ({ x: +k.split("|")[1], y: f.best }))
        .filter((p) => p.x >= state.from && p.x <= state.to && (Math.min(...yrs) <= p.x)),
    }));
    const teamSeries = (st, name, color) => st.cities.map((city) => ({
      name: name + (st.cities.length > 1 ? ` (${city})` : ""), color: st.cities.length > 1 && name === state.team ? CITY_COLORS[city] : color,
      points: st.rows.filter((r) => r.city === city).map((r) => ({ x: r.year, y: r.species, tip: `${esc(name)} ${r.year} ${r.city}: ${r.species} lajia, sija ${r.rank}/${FIELD.get(r.city + "|" + r.year).n}` })),
    }));
    const sp = [...winners(s.cities), ...teamSeries(s, state.team, TEAM_COLOR), ...(c ? teamSeries(c, state.compare, COMPARE_COLOR) : [])];
    lineChart($("#tSpecies"), sp, { label: "Lajimäärä vuosittain", legend: true });
    const rk = (st, name, color) => st.cities.map((city) => ({
      name: name + (st.cities.length > 1 ? ` (${city})` : ""), color: st.cities.length > 1 && name === state.team ? CITY_COLORS[city] : color,
      points: st.rows.filter((r) => r.city === city).map((r) => ({ x: r.year, y: r.rank, tip: `${esc(name)} ${r.year}: sija ${r.rank}/${FIELD.get(r.city + "|" + r.year).n}` })),
    }));
    lineChart($("#tRank"), [...rk(s, state.team, TEAM_COLOR), ...(c ? rk(c, state.compare, COMPARE_COLOR) : [])], { invert: true, yMin: 1, extraTicks: [1], ticks: (a, b) => niceTicks(a, b, 5).filter(Number.isInteger), label: "Sijoitus", legend: true, yFmt: (v) => v + "." });

    const rows = [...s.rows, ...(c ? c.rows : [])];
    table($("#teamYears"), [
      { key: "year", label: "Vuosi", num: true },
      ...(c ? [{ key: "team", label: "Joukkue", render: (r) => teamLink(r.team) }] : []),
      { key: "city", label: "Paikka" },
      { key: "rank", label: "Sija", num: true, render: (r) => `<span class="${r.rank === 1 ? "rank1" : ""}">${r.rank}.</span> <span class="muted">/ ${FIELD.get(r.city + "|" + r.year).n}</span>`, defDir: 1 },
      { key: "species", label: "Lajit", num: true },
      { key: "gap", label: "Ero voittajaan", num: true, sort: (r) => r.species - FIELD.get(r.city + "|" + r.year).best, render: (r) => { const g = r.species - FIELD.get(r.city + "|" + r.year).best; return g ? g : "–"; } },
      { key: "minutes", label: "10 lajin aika", num: true, defDir: 1, render: (r) => (r.time ? `${r.time} <span class="muted">(${dur(r.minutes)})</span>` : "–") },
      { key: "aces", label: "Ässät", sort: (r) => r.aces.length, render: (r) => acePills(r.aces) || "" },
    ], rows, "teamYears", { rowCls: rowClass });
  }

  /* --- results --- */
  function resultRows() {
    let rows = filtered();
    const q = state.search.trim().toLowerCase();
    if (q) rows = rows.filter((r) => r.team.toLowerCase().includes(q));
    if (state.onlyTeamRows && (state.team || state.compare)) rows = rows.filter((r) => r.team === state.team || r.team === state.compare);
    return rows;
  }
  const RESULT_COLS = [
    { key: "year", label: "Vuosi", num: true },
    { key: "city", label: "Paikka" },
    { key: "rank", label: "Sija", num: true, defDir: 1, render: (r) => `<span class="${r.rank === 1 ? "rank1" : ""}">${r.rank}.</span> <span class="muted">/ ${FIELD.get(r.city + "|" + r.year).n}</span>` },
    { key: "team", label: "Joukkue", render: (r) => teamLink(r.team) },
    { key: "species", label: "Lajit", num: true },
    { key: "minutes", label: "10 lajin aika", num: true, defDir: 1, render: (r) => (r.time ? `${r.time} <span class="muted">(${dur(r.minutes)})</span>` : "–") },
    { key: "aces", label: "Ässät", sort: (r) => r.aces.length, render: (r) => acePills(r.aces) },
  ];
  function renderResults() {
    const rows = resultRows(), PS = 50;
    const pages = Math.max(1, Math.ceil(rows.length / PS));
    state.page = Math.min(state.page, pages - 1);
    table($("#resultsTable"), RESULT_COLS, rows, "results", { limit: PS, offset: state.page * PS, rowCls: rowClass });
    const teams = new Set(rows.map((r) => r.team)).size;
    $("#resultCount").textContent = `${fmtN(rows.length)} tulosta, ${fmtN(teams)} joukkuetta.`;
    $("#pager").innerHTML = pages > 1 ? `<button class="ghost" ${state.page ? "" : "disabled"} data-p="-1">← Edellinen</button><span>Sivu ${state.page + 1} / ${pages}</span><button class="ghost" ${state.page < pages - 1 ? "" : "disabled"} data-p="1">Seuraava →</button>` : "";
    $$("#pager button").forEach((b) => b.addEventListener("click", () => { state.page += +b.dataset.p; renderResults(); $("#tulokset").scrollIntoView(); }));
  }
  function downloadCsv() {
    const st = state.sorts.results;
    const rows = resultRows().sort((a, b) => ((a[st.key] ?? 1e9) > (b[st.key] ?? 1e9) ? 1 : -1) * st.dir);
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = ["Vuosi;Paikka;Sija;Joukkueita;Joukkue;Lajit;10 lajin aika;Kesto (min);Ässät",
      ...rows.map((r) => [r.year, r.city, r.rank, FIELD.get(r.city + "|" + r.year).n, q(r.team), r.species, r.time || "", r.minutes ?? "", q(r.aces.join(", "))].join(";"))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = "kalamaraton-tulokset.csv"; a.click();
  }

  /* --- 10 lajin aika --- */
  function renderTimes() {
    const rows = filtered().filter((r) => r.minutes != null);
    const mins = rows.map((r) => r.minutes);
    const fast = rows.reduce((a, r) => (!a || r.minutes < a.minutes ? r : a), null);
    const team = state.team ? rows.filter((r) => r.team === state.team) : [];
    const teamBest = team.reduce((a, r) => (!a || r.minutes < a.minutes ? r : a), null);
    const under2 = rows.filter((r) => r.minutes <= 120).length;
    $("#timeKpis").innerHTML = [
      [fast ? fast.time : "–", "nopein aika", fast ? `${esc(fast.team)} ${fast.year}${cityPill(fast.city)}` : "", "accent"],
      [clock(median(mins)), "mediaaniaika", `${fmtN(rows.length)} merkittyä aikaa`],
      [fmtN(rows.length ? (under2 / rows.length) * 100 : null) + " %", "alle 2 tunnissa", `${under2} kertaa`],
      ...(state.team ? [[teamBest ? teamBest.time : "–", "valitun joukkueen paras", teamBest ? `${dur(teamBest.minutes)}, ${teamBest.year}` : "ei merkittyjä aikoja"],
        [clock(median(team.map((r) => r.minutes))), "valitun joukkueen mediaani", `${team.length} aikaa`]] : []),
    ].map(([b, s, sm, cls]) => `<div class="kpi ${cls || ""}"><b>${b}</b><span>${s}</span>${sm ? `<small>${sm}</small>` : ""}</div>`).join("");

    table($("#fastestTable"), [
      { key: "pos", label: "#", num: true, nosort: true, render: (r, i) => i + 1 },
      { key: "minutes", label: "Aika", num: true, defDir: 1, render: (r) => `<b>${r.time}</b>` },
      { key: "dur", label: "Kesto", num: true, sort: (r) => r.minutes, render: (r) => dur(r.minutes) },
      { key: "team", label: "Joukkue", render: (r) => teamLink(r.team) + cityPill(r.city) },
      { key: "year", label: "Vuosi", num: true },
      { key: "species", label: "Lajit", num: true },
      { key: "rank", label: "Sija", num: true, defDir: 1, render: (r) => r.rank + "." },
    ], rows, "fastest", { limit: 100, rowCls: rowClass });

    // histogram
    const B = 30, MAX = 24 * 60, nb = MAX / B;
    const bins = Array.from({ length: nb }, () => ({ all: 0, team: 0, cmp: 0 }));
    for (const r of rows) {
      const i = Math.min(nb - 1, Math.floor(r.minutes / B));
      bins[i].all++; if (r.team === state.team) bins[i].team++; if (r.team === state.compare) bins[i].cmp++;
    }
    let last = bins.length - 1; while (last > 8 && !bins[last].all) last--;
    const used = bins.slice(0, last + 1), W = Math.max(320, $("#timeHist").clientWidth || 640), H = 230, m = { t: 10, r: 10, b: 30, l: 34 };
    const maxC = Math.max(1, ...used.map((b) => b.all)), bw = (W - m.l - m.r) / used.length;
    const Y = (v) => H - m.b - (v / maxC) * (H - m.t - m.b);
    const yt = niceTicks(0, maxC, 4);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="10 lajin aikojen jakauma"><g class="grid">${yt.map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/>`).join("")}</g><g class="axis">${yt.map((v) => `<text x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join("")}</g>`;
    used.forEach((b, i) => {
      const x = m.l + i * bw, lbl = `${clock(i * B)}–${clock((i + 1) * B)}`;
      s += `<rect x="${x + 1}" y="${Y(b.all)}" width="${bw - 2}" height="${H - m.b - Y(b.all)}" fill="${BASE_COLOR}" opacity=".35" rx="2" data-tip="${lbl}: ${b.all} joukkuetta${b.team ? `<br>${esc(state.team)}: ${b.team}` : ""}${b.cmp ? `<br>${esc(state.compare)}: ${b.cmp}` : ""}"/>`;
      if (b.team) s += `<rect x="${x + 1}" y="${Y(b.team)}" width="${bw - 2}" height="${H - m.b - Y(b.team)}" fill="${TEAM_COLOR}" rx="2" pointer-events="none"/>`;
      if (b.cmp) s += `<rect x="${x + bw / 2}" y="${Y(b.cmp)}" width="${bw / 2 - 1}" height="${H - m.b - Y(b.cmp)}" fill="${COMPARE_COLOR}" rx="2" pointer-events="none"/>`;
      if (i % (W < 500 ? 8 : 4) === 0) s += `<text class="lbl" x="${x}" y="${H - 12}" font-size="11" fill="#7d8b88">${clock(i * B)}</text>`;
    });
    s += `</svg>`;
    if (state.team || state.compare) s += `<div class="legend"><span><i style="background:${BASE_COLOR};opacity:.35"></i>Kaikki</span>${state.team ? `<span><i style="background:${TEAM_COLOR}"></i>${esc(state.team)}</span>` : ""}${state.compare ? `<span><i style="background:${COMPARE_COLOR}"></i>${esc(state.compare)}</span>` : ""}</div>`;
    $("#timeHist").innerHTML = rows.length ? s : `<div class="empty">Ei merkittyjä aikoja.</div>`;

    // trend per year (per city if all)
    const cities = state.city === "all" ? CITIES : [state.city];
    const series = [];
    for (const city of cities) {
      const by = {};
      rows.filter((r) => r.city === city).forEach((r) => (by[r.year] = by[r.year] || []).push(r));
      const ys = Object.keys(by).map(Number);
      if (!ys.length) continue;
      const suffix = cities.length > 1 ? ` (${city})` : "";
      series.push({ name: "Vuoden nopein" + suffix, color: cities.length > 1 ? CITY_COLORS[city] : BASE_COLOR,
        points: ys.map((y) => { const f = by[y].reduce((a, r) => (r.minutes < a.minutes ? r : a)); return { x: y, y: f.minutes, tip: `${y}${suffix}: nopein ${f.time} – ${esc(f.team)}` }; }) });
      if (cities.length === 1) series.push({ name: "Mediaani", color: "#9aa8a5", dash: "4 4", width: 1.5, r: 2.5,
        points: ys.map((y) => ({ x: y, y: median(by[y].map((r) => r.minutes)), tip: `${y}: mediaani ${clock(median(by[y].map((r) => r.minutes)))} (${by[y].length} aikaa)` })) });
    }
    for (const [name, color] of [[state.team, TEAM_COLOR], [state.compare, COMPARE_COLOR]]) {
      if (!name) continue;
      const pts = rows.filter((r) => r.team === name).map((r) => ({ x: r.year, y: r.minutes, tip: `${esc(name)} ${r.year}: ${r.time} (${dur(r.minutes)})` }));
      if (pts.length) series.push({ name, color, points: pts, r: 3.5, width: 1.5 });
    }
    const allY = series.flatMap((s) => s.points.map((p) => p.y));
    const yMax = Math.min(Math.max(...allY, 120), 720);
    series.forEach((s) => s.points.forEach((p) => { if (p.y > yMax) p.y = yMax; }));
    lineChart($("#timeTrend"), series, { yMin: 0, yMax, legend: true, ml: 46, yFmt: clock, ticks: timeTicks, label: "10 lajin aika vuosittain", h: 280 });

    // team averages
    const by = {};
    rows.forEach((r) => (by[r.team] = by[r.team] || []).push(r.minutes));
    const tRows = Object.entries(by).filter(([, a]) => a.length >= 3).map(([team, a]) => ({ team, n: a.length, avg: avg(a), med: median(a), best: Math.min(...a) }));
    table($("#teamTimeTable"), [
      { key: "team", label: "Joukkue", render: (r) => teamLink(r.team) },
      { key: "n", label: "Aikoja", num: true },
      { key: "best", label: "Paras", num: true, defDir: 1, render: (r) => clock(r.best) },
      { key: "med", label: "Mediaani", num: true, defDir: 1, render: (r) => clock(r.med) },
      { key: "avg", label: "Keskiarvo", num: true, defDir: 1, render: (r) => `${clock(r.avg)} <span class="muted">(${dur(r.avg)})</span>` },
    ], tRows, "teamTime", { rowCls: rowClass });
  }

  /* --- ässät --- */
  function renderAces() {
    const rows = filtered();
    const aces = rows.flatMap((r) => r.aces.map((a) => ({ a, r })));
    const scopeYears = [...new Set(rows.map((r) => r.city + "|" + r.year))];
    // per-year list, include Helsinki aces with unknown team from yearly summary
    const yearMap = new Map();
    for (const k of scopeYears) yearMap.set(k, []);
    aces.forEach(({ a, r }) => yearMap.get(r.city + "|" + r.year).push({ a, team: r.team }));
    for (const y of DATA.years) {
      const k = y.city + "|" + y.year;
      if (!yearMap.has(k) || !y.aceSpecies) continue;
      if (state.rank !== 999 || state.group !== "all" || state.aces) continue; // only when unfiltered
      const known = yearMap.get(k).map((x) => x.a.toLowerCase());
      y.aceSpecies.forEach((sp) => { if (!known.includes(sp.toLowerCase())) yearMap.get(k).push({ a: sp, team: null }); });
    }
    const counted = DATA.years.filter((y) => (state.city === "all" || y.city === state.city) && y.year >= state.from && y.year <= state.to);
    const entries = [...yearMap.entries()].filter(([k, v]) => v.length || (k.startsWith("Helsinki") && +k.split("|")[1] >= 2015) || (!k.startsWith("Helsinki") && counted.some((y) => y.city === k.split("|")[0])))
      .sort((a, b) => +b[0].split("|")[1] - +a[0].split("|")[1] || coll.compare(a[0], b[0]));
    const relevant = entries.filter(([k, v]) => v.length || (k.startsWith("Helsinki") ? +k.split("|")[1] >= 2015 : +k.split("|")[1] >= 2016));
    $("#acesByYear").innerHTML = relevant.length ? relevant.map(([k, v]) => {
      const [city, year] = k.split("|");
      const mine = v.some((x) => x.team && (x.team === state.team || x.team === state.compare));
      return `<div class="ace-year ${mine ? "mine" : ""}"><div><b>${year}</b><span class="city-tag">${city}</span></div><div>${v.length ? v.map((x) => `<span class="ace-item"><span class="pill ace">${esc(x.a)}</span><span class="who">${x.team ? teamLink(x.team) : "joukkue ei tiedossa"}</span></span>`).join("") : `<span class="muted">Ei ässiä</span>`}</div></div>`;
    }).join("") : `<div class="empty">Ei ässiä valitulla rajauksella. Ässiä alettiin laskea Helsingissä vuonna 2015.</div>`;

    const byTeam = {};
    aces.forEach(({ a, r }) => { (byTeam[r.team] = byTeam[r.team] || []).push(`${a} ${r.year}`); });
    const tRows = Object.entries(byTeam).map(([team, l]) => ({ team, count: l.length, list: l }));
    table($("#aceTeams"), [
      { key: "team", label: "Joukkue", render: (r) => teamLink(r.team) },
      { key: "count", label: "Ässiä", num: true },
      { key: "list", label: "Lajit", nosort: true, render: (r) => r.list.map((x) => `<span class="pill ace">${esc(x)}</span>`).join("") },
    ], tRows, "aceTeams", { rowCls: rowClass });

    const bySp = {};
    [...yearMap.values()].flat().forEach((x) => { (bySp[x.a] = bySp[x.a] || []).push(x); });
    const hist = Object.fromEntries((DATA.species.Helsinki || []).map((s) => [s.name.toLowerCase(), s.aceTimes]));
    const sRows = Object.entries(bySp).map(([sp, l]) => ({ sp, count: l.length, hist: hist[sp.toLowerCase()] ?? null, teams: [...new Set(l.map((x) => x.team).filter(Boolean))] }));
    table($("#aceSpecies"), [
      { key: "sp", label: "Laji", render: (r) => `<span class="pill ace">${esc(r.sp)}</span>` },
      { key: "count", label: "Rajauksessa", num: true },
      { key: "hist", label: "Hki ässänä yht.", num: true },
      { key: "teams", label: "Joukkueet", nosort: true, render: (r) => r.teams.map(teamLink).join(", ") },
    ], sRows, "aceSpecies");

    const total = [...yearMap.values()].flat().length;
    const topSp = sRows.sort((a, b) => b.count - a.count)[0];
    const topTeam = tRows.sort((a, b) => b.count - a.count)[0];
    const mine = state.team ? aces.filter(({ r }) => r.team === state.team) : [];
    $("#aceKpis").innerHTML = [
      [total, "ässää rajauksessa", "", "accent"],
      [Object.keys(byTeam).length, "joukkuetta saanut ässän", ""],
      [topSp ? esc(topSp.sp) : "–", "yleisin ässälaji", topSp ? `${topSp.count} kertaa` : ""],
      [topTeam ? esc(topTeam.team) : "–", "eniten ässiä", topTeam ? `${topTeam.count} ässää` : ""],
      ...(state.team ? [[mine.length, `ässää: ${esc(state.team)}`, mine.map((x) => `${x.a} ${x.r.year}`).join(", ")]] : []),
    ].map(([b, s, sm, cls]) => `<div class="kpi ${cls || ""}"><b style="${String(b).length > 12 ? "font-size:17px" : ""}">${b}</b><span>${s}</span>${sm ? `<small>${sm}</small>` : ""}</div>`).join("");
  }

  /* --- leaderboard --- */
  function renderLeaders() {
    const rows = filtered();
    const by = {};
    rows.forEach((r) => (by[r.team] = by[r.team] || []).push(r));
    const L = Object.entries(by).map(([team, a]) => {
      const t = a.filter((r) => r.minutes != null).map((r) => r.minutes);
      const yrs = a.map((r) => r.year);
      return {
        team, starts: a.length, wins: a.filter((r) => r.rank === 1).length, podium: a.filter((r) => r.rank <= 3).length,
        top10: a.filter((r) => r.rank <= 10).length, bestRank: Math.min(...a.map((r) => r.rank)), bestSp: Math.max(...a.map((r) => r.species)),
        avgSp: avg(a.map((r) => r.species)), fastest: t.length ? Math.min(...t) : null, aces: a.reduce((s, r) => s + r.aces.length, 0),
        span: `${Math.min(...yrs)}–${Math.max(...yrs)}`, first: Math.min(...yrs),
      };
    }).filter((r) => r.starts >= state.minStarts);
    const maxSp = Math.max(1, ...L.map((r) => r.avgSp));
    table($("#leaderTable"), [
      { key: "team", label: "Joukkue", render: (r) => teamLink(r.team) },
      { key: "starts", label: "Kisoja", num: true },
      { key: "wins", label: "Voitot", num: true, sort: (r) => r.wins * 1e6 + r.podium * 1e3 + r.top10, render: (r) => (r.wins ? `<b>${r.wins}</b>` : 0) },
      { key: "podium", label: "Top 3", num: true },
      { key: "top10", label: "Top 10", num: true },
      { key: "bestRank", label: "Paras sija", num: true, defDir: 1, render: (r) => r.bestRank + "." },
      { key: "bestSp", label: "Paras lajimäärä", num: true },
      { key: "avgSp", label: "Lajeja ka.", num: true, render: (r) => `${fmtN(r.avgSp, 1)}<div class="bar"><i style="width:${(r.avgSp / maxSp) * 100}%"></i></div>` },
      { key: "fastest", label: "Nopein 10 lajia", num: true, defDir: 1, render: (r) => clock(r.fastest) },
      { key: "aces", label: "Ässät", num: true },
      { key: "first", label: "Vuodet", num: true, render: (r) => r.span },
    ], L, "leader", { rowCls: rowClass });
  }

  /* --- species --- */
  function renderSpecies() {
    const city = state.speciesCity, list = DATA.species[city] || [];
    const years = [...new Set(list.flatMap((s) => Object.keys(s.counts).map(Number)))].filter((y) => y >= state.from && y <= state.to || state.city !== city).sort((a, b) => a - b);
    const fieldN = (y) => FIELD.get(city + "|" + y)?.n;
    const q = state.speciesSearch.trim().toLowerCase();
    let sp = list.map((s) => ({ ...s, sub: years.reduce((t, y) => t + (s.counts[y] || 0), 0) })).filter((s) => !q || s.name.toLowerCase().includes(q));
    sp.sort(state.speciesSort === "name" ? (a, b) => coll.compare(a.name, b.name) : state.speciesSort === "rare" ? (a, b) => a.sub - b.sub : (a, b) => b.sub - a.sub);
    const heat = (v, n) => {
      if (!v) return `background:#f4f6f5;color:transparent`;
      const p = n ? Math.min(1, v / n) : 0.5;
      return `background:rgba(13,110,110,${0.12 + p * 0.85});color:${p > 0.5 ? "#fff" : "#14211f"}`;
    };
    $("#speciesHeat").innerHTML = `<thead><tr><th class="sp">Laji</th>${years.map((y) => `<th>${String(y).slice(2)}</th>`).join("")}<th>Yht.</th>${city === "Helsinki" ? "<th>Ässänä</th>" : ""}</tr></thead>
      <tbody>${sp.map((s) => `<tr><th class="sp" data-sp="${esc(s.name)}">${esc(s.name)}</th>${years.map((y) => { const v = s.counts[y], n = fieldN(y); return `<td style="${heat(v, n)}" data-tip="${esc(s.name)} ${y}: ${v || 0} joukkuetta${n ? " / " + n : ""}">${v || ""}</td>`; }).join("")}<td class="tot">${s.sub}</td>${city === "Helsinki" ? `<td class="tot">${s.aceTimes || ""}</td>` : ""}</tr>`).join("")}</tbody>`;
    $$("#speciesHeat th.sp[data-sp]").forEach((th) => th.addEventListener("click", () => { state.speciesSel = th.dataset.sp; renderSpeciesDetail(years); }));
    if (!state.speciesSel && sp.length) state.speciesSel = sp[0].name;
    renderSpeciesDetail(years);
  }
  function renderSpeciesDetail(years) {
    const city = state.speciesCity, s = (DATA.species[city] || []).find((x) => x.name === state.speciesSel);
    const el = $("#speciesDetail");
    if (!s) { el.innerHTML = ""; return; }
    const ys = years.filter((y) => FIELD.get(city + "|" + y));
    const pts = ys.map((y) => ({ x: y, y: s.counts[y] || 0, tip: `${y}: ${s.counts[y] || 0} joukkuetta sai lajin (kisassa ${FIELD.get(city + "|" + y).n} joukkuetta)` }));
    const tot = ys.map((y) => ({ x: y, y: FIELD.get(city + "|" + y).n, tip: `${y}: ${FIELD.get(city + "|" + y).n} joukkuetta kisassa` }));
    const aceYears = ALL.filter((r) => r.city === city && r.aces.some((a) => a.toLowerCase() === s.name.toLowerCase())).map((r) => `${r.year}: ${teamLink(r.team)}`);
    el.innerHTML = `<h3>${esc(s.name)} – joukkueita, jotka saivat lajin (${city})</h3><div class="chart" id="spChart"></div>
      ${aceYears.length ? `<p class="hint small">Ässänä: ${aceYears.join(" · ")}</p>` : ""}<p class="hint small">Klikkaa lajin nimeä taulukossa vaihtaaksesi lajia.</p>`;
    lineChart($("#spChart"), [{ name: "Joukkueita kisassa", color: "#b8c4c1", dash: "4 4", width: 1.5, r: 2.5, points: tot }, { name: s.name, color: BASE_COLOR, points: pts }], { yMin: 0, h: 220, legend: true, label: s.name });
  }

  /* --- years --- */
  function renderYears() {
    const cities = state.city === "all" ? CITIES : [state.city];
    const yrows = [];
    for (const [k, f] of FIELD) {
      const [city, y] = k.split("|"), year = +y;
      if (!cities.includes(city) || year < state.from || year > state.to) continue;
      const info = DATA.years.find((d) => d.city === city && d.year === year) || {};
      const win = f.rows.filter((r) => r.rank === 1);
      const times = f.rows.filter((r) => r.minutes != null);
      const fast = times.reduce((a, r) => (!a || r.minutes < a.minutes ? r : a), null);
      const team = state.team ? f.rows.find((r) => r.team === state.team) : null;
      yrows.push({ city, year, n: f.n, win, best: f.best, avgSp: avg(f.rows.map((r) => r.species)), fast, fish: info.fish, spTot: info.speciesTotal,
        aceN: info.aceSpecies ? info.aceSpecies.length : f.rows.reduce((s, r) => s + r.aces.length, 0), date: info.date, team });
    }
    lineChart($("#teamsTrend"), cities.map((c) => ({ name: c, color: CITY_COLORS[c], points: yrows.filter((r) => r.city === c).map((r) => ({ x: r.year, y: r.n, tip: `${c} ${r.year}: ${r.n} joukkuetta` })) })).filter((s) => s.points.length), { yMin: 0, label: "Joukkueita" });
    const c0 = cities.length === 1 ? cities[0] : "Helsinki";
    const yc = yrows.filter((r) => r.city === c0);
    const ser = [
      { name: `Voittaja${cities.length > 1 ? " (" + c0 + ")" : ""}`, color: BASE_COLOR, points: yc.map((r) => ({ x: r.year, y: r.best, tip: `${r.year}: voittaja ${r.best} lajia – ${r.win.map((w) => esc(w.team)).join(", ")}` })) },
      { name: "Keskiarvo", color: "#9aa8a5", dash: "4 4", width: 1.5, r: 2.5, points: yc.map((r) => ({ x: r.year, y: r.avgSp, tip: `${r.year}: keskiarvo ${fmtN(r.avgSp, 1)} lajia` })) },
    ];
    if (state.team) ser.push({ name: state.team, color: TEAM_COLOR, points: yc.filter((r) => r.team).map((r) => ({ x: r.year, y: r.team.species, tip: `${esc(state.team)} ${r.year}: ${r.team.species} lajia, sija ${r.team.rank}` })) });
    lineChart($("#speciesTrend"), ser, { legend: true, label: "Lajimäärät" });
    table($("#yearTable"), [
      { key: "year", label: "Vuosi", num: true, render: (r) => `<b>${r.year}</b>${r.date ? `<br><span class="muted">${esc(r.date)}</span>` : ""}` },
      { key: "city", label: "Paikka" },
      { key: "n", label: "Joukkueita", num: true },
      { key: "winner", label: "Voittaja", sort: (r) => r.win[0]?.team || "", render: (r) => r.win.map((w) => teamLink(w.team)).join("<br>") },
      { key: "best", label: "Voittajan lajit", num: true },
      { key: "avgSp", label: "Lajeja ka.", num: true, render: (r) => fmtN(r.avgSp, 1) },
      { key: "spTot", label: "Eri lajeja", num: true },
      { key: "fish", label: "Kaloja", num: true, render: (r) => fmtN(r.fish) },
      { key: "fastTime", label: "Nopein 10 lajia", num: true, defDir: 1, sort: (r) => r.fast?.minutes, render: (r) => (r.fast ? `${r.fast.time} <span class="muted">${esc(r.fast.team)}</span>` : "–") },
      { key: "aceN", label: "Ässiä", num: true },
      ...(state.team ? [{ key: "teamRank", label: esc(state.team), num: true, defDir: 1, sort: (r) => r.team?.rank, render: (r) => (r.team ? `${r.team.rank}. (${r.team.species} lajia)` : "–") }] : []),
    ], yrows, "years", { rowCls: (r) => (r.team ? "hl" : "") });
  }
})();
