/* The site around the floor: the season and cycle switch, the names switch, the market
   screens, the fund's book, and the Calls, Agents, Performance and How it works pages.
   Everything comes from the static data files the exporter writes (data/site.js, then
   data/<season>/season.js and data/<season>/<date>.js); nothing is fetched from a database. */
(() => {
"use strict";
const SITE = window.SITE_DATA;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ymd = s => s.slice(0, 10).split("-").map(Number);
const sgDate = s => { if (!s) return ""; const [y, m, d] = ymd(s); return `${d} ${MON[m - 1]} ${y}`; };
const shortDate = s => { if (!s) return ""; const [, m, d] = ymd(s); return `${d} ${MON[m - 1]}`; };
const weekday = s => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(s.slice(0, 10) + "T00:00:00Z").getUTCDay()];
const stampSGT = iso => new Date(iso).toLocaleString("en-GB", {timeZone: "Asia/Singapore", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false});
const pct = (v, d = 2) => v == null ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(d) + "%";
const pctU = (v, d = 1) => v == null ? "–" : (v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(d) + "%";
const cls = v => v == null ? "flat" : v > 0.00005 ? "up" : v < -0.00005 ? "down" : "flat";
const fmt = (v, d = 2) => Number(v).toLocaleString("en-US", {minimumFractionDigits: d, maximumFractionDigits: d});
const signed = n => n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "0";
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

if (!SITE) { document.querySelector("main").insertAdjacentHTML("afterbegin", "<p style='padding:16px'>The data files are missing.</p>"); return; }

/* ---------- where we are: season, cycle, names ---------- */
const qs = new URLSearchParams(location.search);
const seasons = SITE.seasons || [];
const season = seasons.find(s => s.id === qs.get("season")) || seasons.find(s => (s.cycles || []).length) || seasons[0];
if (!season) { document.querySelector("main").insertAdjacentHTML("afterbegin", "<p style='padding:16px'>No cycles to show yet.</p>"); return; }
const date = (season.cycles || []).includes(qs.get("date")) ? qs.get("date") : (season.cycles || []).slice(-1)[0];
let namesOn = (() => { const q = qs.get("names"); if (q === "on" || q === "off") return q === "on"; try { return localStorage.getItem("ffts-names") !== "off"; } catch (e) { return true; } })();
const castOf = id => (SITE.cast || {})[id] || {id, title: id, nick: id, desk: "", role: ""};
const who = e => !e ? "" : namesOn ? (e.nick || e.title || e.name) : (e.title || e.name || e.nick);
const tag = e => namesOn && e.nick && e.title && e.nick !== e.title ? `<b>${esc(e.nick)}</b> (${esc(e.title)})` : `<b>${esc(e.title || e.nick)}</b>`;
const COMMITTEE_DESKS = new Set(["country", "sector", "strategy", "portfolio", "redteam", "committee", "risk", "control"]);
const JP_SECT = {AUTOS: "cars and parts", BANKS: "banks", CHEM: "chemicals", CONSTR: "construction", ELEC: "electronics", ENERGY: "energy", FIN: "other financials", FOODS: "food", IT: "IT and services", MACHINERY: "machinery", PHARMA: "pharma", RE: "real estate", RETAIL: "retail", STEEL: "steel and metals", TRADE: "trading houses", TRANSPORT: "transport", UTIL: "utilities"};
const CTRY = {US: "US", EA: "Eurozone", EU: "Europe", UK: "UK", JP: "Japan", CN: "China (mainland)", CNX: "China (all listings)", HK: "Hong Kong", SG: "Singapore", KR: "Korea", TW: "Taiwan", IN: "India", DE: "Germany", FR: "France", AU: "Australia", CA: "Canada", EM: "Emerging markets"};
const SECT = {UT: "utilities", CS: "staples", FN: "financials", HC: "health care", EN: "energy", CD: "discretionary", IN: "industrials", MT: "materials", IT: "tech", TC: "telecom", RE: "real estate", CM: "comm. services"};
const ASSET = {equities: "stocks", short_rates: "short rates", long_bonds: "long bonds", currency: "currency"};
function pretty(item, short) {
  if (!item) return "";
  let m;
  if ((m = item.match(/^([A-Z]{2,3})\.(equities|short_rates|long_bonds|currency)$/))) return (CTRY[m[1]] || m[1]) + " " + ASSET[m[2]];
  if ((m = item.match(/^SEC\.JP\.([A-Z]+)$/)) && JP_SECT[m[1]]) return "Japan " + JP_SECT[m[1]];
  if ((m = item.match(/^SEC\.([A-Z]{2})\.([A-Z]{2})$/))) return (m[1] === "CN" ? "China" : CTRY[m[1]] || m[1]) + " " + (SECT[m[2]] || m[2]);
  if ((m = item.match(/^BSK\.AI\.(.+)$/))) return "AI " + m[1].toLowerCase().replace(/_/g, " ");
  if (item === "FX.usd_hedge") return "USD hedge";
  if ((m = item.match(/^([^:]+):(.+)$/))) return pretty(m[2], short);
  if (FUNDS[item]) return short ? FUNDS[item].short : FUNDS[item].name;
  return item;
}
/* Funds lead with a plain name; the ticker stays beside it, small (CEO, 22 Dec 2026). */
const FUNDS = SITE.funds || {};
const tickerOf = it => { const m = String(it || "").match(/^(?:[a-z_]+:)?([A-Z][A-Z0-9]{1,4}(?:\.SI)?)$/); return m ? m[1] : null; };
function fundHtml(t, o = {}) {
  const f = FUNDS[t];
  if (!f) return `<span class="fund"><span class="fn">${esc(t)}</span></span>`;
  return `<span class="fund${o.stack ? " stack" : ""}" title="${esc(f.about)}"><span class="fn">${esc(o.short ? f.short : f.name)}</span> <span class="tkr">${esc(t)}</span></span>`;
}
const stockHtml = (t, name) => name ? `<span class="fund"><span class="fn">${esc(name)}</span> <span class="tkr">${esc(t)}</span></span>` : `<span class="fund"><span class="fn">${esc(t)}</span></span>`;
// an agent's scored item: a fund by its name, anything else in plain words
// a ranking beside the scores ("buckets:BIL", "styles:IVE") says so, so a fund listed twice reads clearly
// The label follows what is ranked, since one prefix serves several desks (bonds for the rates
// strategist, countries for the regional strategist).
const BOND_TICKERS = new Set(["AGG", "TIP", "BIL"]);
const RANK_KIND = {Countries: "country", "US sectors": "sector", "US styles": "style", Themes: "theme", Bonds: "bond-market"};
function rankKind(t, g) {
  const f = FUNDS[t] || {};
  return BOND_TICKERS.has(t) ? "bond-market" : t === "SPY" && g === "buckets" ? "country" : RANK_KIND[f.group] || (g === "styles" ? "style" : "");
}
function rankLabel(t, g) {
  if (!g || g === "items") return "";
  const kind = rankKind(t, g);
  return ` <span class="faint rk">${kind ? `in its ${kind} ranking` : "in its ranking"}</span>`;
}
const itemHtml = (it, o = {}) => {
  const t = tickerOf(it), g = (String(it || "").match(/^([a-z_]+):/) || [])[1];
  return (t && FUNDS[t] ? fundHtml(t) : esc(pretty(it))) + (o.noRank ? "" : rankLabel(t, g));
};
// the heading of an agent's ranking list: "Country ranking", "Bond-market ranking"…
const rankTitle = (item, group) => { const k = rankKind(tickerOf(item), group); return k ? k[0].toUpperCase() + k.slice(1) + " ranking" : "Ranking"; };
// a plain-text label for lists: "Chip makers (SMH)", "Adobe (ADBE)"
const nameTk = (t, names = {}) => FUNDS[t] ? `${FUNDS[t].name} (${t})` : names[t] ? `${names[t]} (${t})` : t;
// percentage points, said in plain words
const PTS = "% pts";
const PTS_TIP = "percentage points: the change in a weight, such as 10% to 11.5% = +1.5% pts";

let page = "floor", floor = null, SD = null, CY = null;
const APP = {esc, sgDate, shortDate, weekday, pct, fmt, cls, signed, who, tag, pretty, fundHtml, stockHtml, itemHtml, nameTk, PTS, fund: t => FUNDS[t] || null, rankTitle, cast: castOf, page: () => page, namesOn: () => namesOn};

function goto(params) {
  const q = new URLSearchParams(location.search);
  for (const [k, v] of Object.entries(params)) if (v == null) q.delete(k); else q.set(k, v);
  location.href = location.pathname + "?" + q.toString() + location.hash;
}

/* ---------- tabs ---------- */
const PAGES = ["floor", "calls", "agents", "performance", "how"];
const rendered = {};
const RENDER = {calls: renderCalls, agents: renderAgents, performance: renderPerformance, how: () => {}, floor: () => {}};
// "#agents/<id>" is the Agents page with that agent's profile open.
function route() {
  const [h, sub] = location.hash.slice(1).split("/");
  const next = PAGES.includes(h) ? h : "floor", was = page;
  page = next;
  for (const el of $$(".page")) el.hidden = el.dataset.page !== next;
  for (const a of $$("nav a")) a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + next);
  if (SD && !rendered[next]) { rendered[next] = true; RENDER[next](); }
  if (PAGES.includes(h) && was !== next) scrollTo({top: 0});
  if (next === "agents" && sub && SD) openProfile(decodeURIComponent(sub)); else closeProfile();
}
addEventListener("hashchange", route);
$("#scrim").addEventListener("click", () => { location.hash = "#agents"; });
let resizeT = 0;
addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (page === "performance" && SD) renderPerformance(); }, 150); });

/* ---------- data files ---------- */
function load(src) {
  return new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.appendChild(s); });
}
const v = encodeURIComponent(SITE.generated_at || "");
Promise.all([load(`data/${season.id}/season.js?v=${v}`), date ? load(`data/${season.id}/${date}.js?v=${v}`) : Promise.resolve()])
  .then(init)
  .catch(err => { console.error(err); $("main").insertAdjacentHTML("afterbegin", "<p style='padding:16px'>Some data files could not be loaded. Please try again later.</p>"); });

function init() {
  SD = (window.SEASON_DATA || {})[season.id] || {performance: null, agents: {}, scores: {}};
  CY = (window.CYCLE_DATA || {})[`${season.id}/${date}`];
  header(); seasonBar(); renderMarkets(); renderFundList();
  if (CY) {
    book();
    const agents = CY.agents.filter(a => SITE.cast[a.id]).map(a => ({...SITE.cast[a.id], ...a, name: SITE.cast[a.id].title}));
    const inCycle = new Set(agents.map(a => a.id));
    const staff = Object.values(SITE.cast).filter(c => !inCycle.has(c.id)).map(c => ({...c, name: c.title, absent: COMMITTEE_DESKS.has(c.desk)}));
    floor = window.startFloor({season, date, cycle: CY, seasonData: SD, run: {as_of: CY.as_of, stress: CY.stress, next: CY.next},
      agents, staff, book: (CY.book || {}).core || {p0: {}, targets: {}}, checks: CY.checks || {}, markets: SITE.markets}, APP);
  }
  route();
}

/* ---------- header, tape, chips, season bar ---------- */
function header() {
  const reg = (SITE.markets || {}).regime, rehearsal = season.kind === "rehearsal";
  const chips = [
    `<span class="chip"><span class="dot ${rehearsal ? "amber" : "green"}"></span><b>${esc(rehearsal ? "Rehearsal" : "Live paper")}</b></span>`,
    CY ? `<span class="chip">Cycle <b>${esc(sgDate(CY.as_of))}</b></span>` : "",
    CY ? `<span class="chip"><span class="dot ${CY.stress ? "red" : "green"}"></span>Stress mode <b>${CY.stress ? "on" : "off"}</b></span>` : "",
    reg ? `<span class="chip">Regime today <b>${esc(reg.label.replace("_", " ").toLowerCase())}</b></span>` : "",
  ];
  $("#chips").innerHTML = chips.join("");
  $("#heroText").textContent = rehearsal
    ? "A team of AI agents reads the economy, argues in writing, and builds a three-sleeve portfolio. Code checks every number they cite. Below, the fund's agents replay one of the 2026 Rehearsal's month-end cycles, using only what they recorded."
    : "A team of AI agents reads the economy, argues in writing, and builds a three-sleeve portfolio every week, on a paper account. Code checks every number they cite. Below, the agents replay a recent cycle, using only what they recorded.";
  const M = SITE.markets || {tape: []};
  const items = (M.tape || []).map(t => `<span class="tape-item"><span class="l">${esc(t.label)}</span><span class="num">${fmt(t.last, t.last < 10 ? 4 : 2)}</span><span class="num ${cls(t.d1)}">${t.d1 > 0 ? "▲" : t.d1 < 0 ? "▼" : "•"} ${pct(t.d1)}</span></span>`).join("");
  $("#tape").innerHTML = items + items;
  $("#stamp").textContent = `${season.title}. Data as of ${stampSGT(SITE.generated_at)} SGT. Prices are closing prices with dividends reinvested, in Singapore dollars.`;
  const b = $("#banner");
  const interim = season.interim && season.final ? ` These figures are interim until ${sgDate(season.final)}.` : "";
  b.innerHTML = rehearsal
    ? `<b>Rehearsal, not a track record.</b> ${esc(season.note || "")}${esc(interim)}`
    : `<b>Live, on paper.</b> ${esc(season.note || "")}`;
}
function seasonBar() {
  const box = $("#seasonbar");
  const sw = seasons.length > 1
    ? `<label class="sb"><span class="sb-l">Season</span><select id="seasonSel">${seasons.map(s => `<option value="${esc(s.id)}"${s.id === season.id ? " selected" : ""}>${esc(s.title)}</option>`).join("")}</select></label>`
    : `<span class="sb"><span class="sb-l">Season</span><b>${esc(season.title)}</b></span>`;
  const pills = (season.cycles || []).map(d => `<button class="pill" data-date="${esc(d)}" aria-pressed="${d === date}">${esc(shortDate(d))}</button>`).join("");
  box.innerHTML = `${sw}<span class="sb"><span class="sb-l">Cycle</span><span class="pills">${pills}</span></span>
    <button class="pill toggle" id="namesBtn" aria-pressed="${namesOn}" title="Show the characters' names or plain role titles">Names ${namesOn ? "on" : "off"}</button>`;
  $$("[data-date]", box).forEach(b => b.onclick = () => goto({date: b.dataset.date}));
  const sel = $("#seasonSel"); if (sel) sel.onchange = () => goto({season: sel.value, date: null});
  $("#namesBtn").onclick = () => {
    namesOn = !namesOn;
    try { localStorage.setItem("ffts-names", namesOn ? "on" : "off"); } catch (e) { /* private mode */ }
    $("#namesBtn").setAttribute("aria-pressed", namesOn); $("#namesBtn").textContent = `Names ${namesOn ? "on" : "off"}`;
    if (floor) floor.refresh();
    for (const k of Object.keys(rendered)) rendered[k] = false;
    rendered[page] = true; RENDER[page]();
  };
}

/* ---------- markets ---------- */
function spark(values, color, w = 100, h = 34, pad = 3) {
  if (!values || values.length < 2) return "";
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - pad - ((v - lo) / span) * (h - 2 * pad)]);
  const line = pts.map(p => p.map(n => n.toFixed(2)).join(",")).join(" ");
  return `<polygon points="0,${h} ${line} ${w},${h}" fill="${color}" opacity=".12"/><polyline points="${line}" fill="none" stroke="${color}" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;
}
function renderFundList() {
  const el = $("#fundList"); if (!el) return;
  const groups = SITE.fund_groups || [...new Set(Object.values(FUNDS).map(f => f.group))];
  el.innerHTML = groups.map(g => {
    const rows = Object.entries(FUNDS).filter(([, f]) => f.group === g);
    return rows.length ? `<div class="card"><h3>${esc(g)}</h3><ul class="funds">${rows.map(([t, f]) => `<li><b>${esc(f.name)}</b> <span class="tkr">${esc(t)}</span><span class="about">${esc(f.about)}</span></li>`).join("")}</ul></div>` : "";
  }).join("");
}
function renderMarkets() {
  const M = SITE.markets || {tape: [], macro: [], regime: null};
  const up = cssVar("--up"), down = cssVar("--down");
  $("#tapeCards").innerHTML = (M.tape || []).map(t => `<div class="card">
    <div class="l"><span${FUNDS[t.key] ? ` title="${esc(FUNDS[t.key].about)}"` : ""}>${esc(t.label)}${FUNDS[t.key] ? ` <span class="tkr">${esc(t.key)}</span>` : ""}</span><span class="num ${cls(t.d1)}">${pct(t.d1)}</span></div>
    <div class="v num">${fmt(t.last, t.last < 10 ? 4 : 2)}</div>
    <div class="d"><span class="num ${cls(t.m1)}">${pct(t.m1, 1)}</span> <span class="faint">1 month</span></div>
    <svg viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true">${spark(t.spark, t.m1 >= 0 ? up : down)}</svg></div>`).join("");
  $("#macro").innerHTML = (M.macro || []).map(m => {
    const d = m.value - m.prev, unit = m.unit === "%" ? "%" : m.unit === "k" ? "k" : "";
    const dd = m.unit === "%" ? d.toFixed(2) + PTS : fmt(d, m.unit === "k" ? 0 : 2);
    return `<div class="card"><div class="l"><span>${esc(m.label)}</span><span>${esc(m.as_of.slice(5))}</span></div>
      <div class="v num">${fmt(m.value, m.unit === "k" ? 0 : 2)}${unit}</div>
      <div class="d num" style="color:var(--muted)">${d > 0 ? "▲" : d < 0 ? "▼" : "•"} ${d > 0 ? "+" : ""}${dd} <span class="faint">vs prior</span></div></div>`;
  }).join("");
  const reg = M.regime;
  if (reg) {
    const col = reg.label === "RISK_OFF" ? down : reg.label === "RISK_ON" ? up : cssVar("--accent");
    $("#regLabel").textContent = reg.label.replace("_", " "); $("#regLabel").style.color = col;
    $("#regScore").textContent = `stress score ${reg.score.toFixed(2)}`;
    $("#regAsOf").textContent = reg.as_of;
    $("#regSpark").innerHTML = spark(reg.history, col, 100, 40);
    $("#regPin").style.left = `calc(${Math.max(0, Math.min(1, (reg.score + 1) / 2)) * 100}% - 2px)`;
  }
  $("#mktNote").textContent = (M.tape || []).length ? `Today's screens: the last 30 closes per line, up to ${M.tape[0].as_of}. The same numbers scroll across the LED tape on the floor.` : "";
}

/* ---------- the fund's book for the cycle ---------- */
const SLEEVE_COL = {core: "--s1", tactical: "--s3", alpha: "--s4"};
const SLEEVE_NAME = {core: "Core", tactical: "Tactical", alpha: "Alpha"};
// The split the book held (after sizing) with the CIO's target beside it when they differ:
// money the portfolio manager leaves unused in a sleeve goes to the Core.
function splitNote(B) {
  const h = B.held, t = B.split;
  if (!h || !t) return "";
  const off = ["core", "tactical", "alpha"].some(k => Math.abs((h[k] || 0) - (t[k] || 0)) >= 0.005);
  if (!off) return "";
  const f = x => ["core", "tactical", "alpha"].map(k => Math.round((x[k] || 0) * 100)).join(" / ");
  const why = B.trimmed ? "The risk check trimmed the sleeves, and what it took went to the Core." : "Room the portfolio manager left unused in a sleeve went to the Core.";
  return `<p class="faint" style="font-size:12.5px;margin:4px 0 0">Held ${f(h)}. The CIO's target was ${f(t)}. ${why}</p>`;
}
function splitBar(split) {
  if (!split) return "";
  const parts = ["core", "tactical", "alpha"].filter(k => split[k] > 0);
  return `<div class="splitbar" role="img" aria-label="${parts.map(k => `${SLEEVE_NAME[k]} ${Math.round(split[k] * 100)}%`).join(", ")}">${parts.map(k => `<i style="flex:${split[k]};background:var(${SLEEVE_COL[k]})"></i>`).join("")}</div>
    <div class="legend">${parts.map(k => `<span><i style="background:var(${SLEEVE_COL[k]})"></i>${SLEEVE_NAME[k]} <b class="num">${Math.round(split[k] * 100)}%</b></span>`).join("")}</div>`;
}
function book() {
  const B = CY.book || {}, core = B.core || {p0: {}, targets: {}};
  const names = Object.keys(core.p0).sort((x, y) => core.p0[y] - core.p0[x] || x.localeCompare(y));
  const max = Math.max(0.01, ...names.map(k => Math.max(core.p0[k] || 0, core.targets[k] || 0))) * 1.08;
  $("#bookRows").innerHTML = names.map(k => {
    const p = core.p0[k] || 0, t = core.targets[k] || 0, tilt = (t - p) * 100;
    return `<div class="brow"><span class="tk">${fundHtml(k, {short: true, stack: true})}</span><div class="bars"><div class="p0" style="left:0;width:${p / max * 100}%"></div><div class="tg" style="left:0;width:${t / max * 100}%"></div></div>
      <span class="w">${(t * 100).toFixed(1)}%</span><span class="t ${tilt > 0.05 ? "up" : tilt < -0.05 ? "down" : "flat"}" title="${PTS_TIP}">${Math.abs(tilt) < 0.05 ? "–" : (tilt > 0 ? "+" : "−") + Math.abs(tilt).toFixed(1) + PTS}</span></div>`;
  }).join("");
  const mix = B.mix ? `<p class="faint" style="margin:8px 0 0">Whole fund: stocks ${Math.round((B.mix.equities || 0) * 100)}%, bonds ${Math.round((B.mix.bonds || 0) * 100)}%, other ${Math.round((B.mix.alternatives || 0) * 100)}%.</p>` : "";
  const tac = (B.tactical || []).map(r => `<li>${fundHtml(r.ticker)}<span class="num">${(r.weight * 100).toFixed(1)}%</span></li>`).join("");
  const alp = (B.alpha || []).map(r => `<li>${stockHtml(r.ticker, r.name)}<span class="num">${(r.weight * 100).toFixed(1)}%</span></li>`).join("");
  $("#sleeveBox").innerHTML = `<div class="l"><span>How the fund is split</span><span>${B.split_change ? "changed this cycle" : ""}</span></div>${splitBar(B.held || B.split)}${splitNote(B)}${mix}
    <div class="two-lists"><div><h4>Tactical ETFs</h4>${tac ? `<ul class="tick">${tac}</ul>` : `<p class="faint">None this cycle</p>`}</div>
    <div><h4>Alpha stocks</h4>${alp ? `<ul class="tick">${alp}</ul>` : `<p class="faint">None this cycle</p>`}</div></div>
    ${B.sized === false ? `<p class="faint">The sleeves were chosen but not sized this cycle; their share sits in broad market funds.</p>` : ""}
    <p class="faint" style="font-size:12.5px;margin:10px 0 0">Reasons for every pick are on the <a href="#calls">Calls</a> page. Not a recommendation.</p>`;
  const c = CY.checks || {}, valid = CY.agents.filter(a => a.valid).length;
  const cio = CY.agents.find(a => a.id === "cio");
  const stats = [
    ["Desks", `${valid}/${CY.agents.length}`, "answers passed the checks"],
    ["CIO", cio && cio.override ? "Override" : "No override", B.split_change ? "and a new split" : "kept the desks' book"],
    ["Compliance", (c.compliance || "–").toUpperCase(), `${c.breaches ?? 0} breaches`],
    ["Beta to policy", c.beta != null ? c.beta.toFixed(2) : "–", `1.00 = moves like the policy mix${c.volatility != null ? `; swings ${(c.volatility * 100).toFixed(1)}% a year` : ""}`],
  ];
  $("#runStats").innerHTML = stats.map(([l, val, d]) => `<div class="card"><div class="l">${esc(l)}</div><div class="v num">${esc(val)}</div><div class="d faint">${esc(d)}</div></div>`).join("");
}

/* ---------- Calls ---------- */
const DESK_ORDER = [["Country desk", "country"], ["Sector desk", "sector"], ["Strategy desk", "strategy"], ["Portfolio manager", "portfolio"], ["Red team", "redteam"], ["Investment committee", "committee"], ["Risk desk", "risk"], ["Control", "control"]];
const CAUTION = `<div class="say caution"><span class="lbl">Not a recommendation</span>What the fund's agents chose for a paper book. It is not advice to buy or sell any security and says nothing reliable about future returns.</div>`;
const heldTxt = h => h && h.return != null ? `<span class="num ${cls(h.return)}">${pct(h.return, 1)}</span>` : `<span class="faint">–</span>`;
function heatColor(val, kind) {
  if (val == null) return "";
  if (kind === "rank") { const a = Math.max(12, 70 - (val - 1) * 9); return `background:color-mix(in srgb,var(--s1) ${a}%,var(--panel));${a >= 55 ? "color:#fff" : ""}`; }
  if (!val) return "background:var(--line)";
  const a = Math.abs(val) >= 2 ? 80 : 40;
  return `background:color-mix(in srgb,var(${val > 0 ? "--s1" : "--s2"}) ${a}%,var(--panel));${a >= 80 ? "color:#fff" : ""}`;
}
function heatRows(m, dates) {
  // the "in its … ranking" note only on rows that hold ranks (a desk may score a prefixed list)
  return m.items.map(it => `<tr><th scope="row">${itemHtml(it, {noRank: !Object.values(m.cells[it] || {}).some(c => c[2] === "rank")})}</th>${dates.map(d => { const c = (m.cells[it] || {})[d]; if (!c) return `<td class="empty"></td>`; const [val, conv, kind] = c; return `<td style="${heatColor(val, kind)}" title="${esc(conv || "")} conviction">${kind === "rank" ? "#" + val : signed(val)}${conv === "high" ? "<i class='hc'></i>" : ""}</td>`; }).join("")}</tr>`).join("");
}
function renderCalls() {
  const dates = season.cycles || [];
  const A = id => CY && CY.agents.find(a => a.id === id);
  const B = (CY && CY.book) || {};
  let top = "";
  if (CY) {
    const red = A("red_team"), cio = A("cio"), risk = A("risk_manager"), solo = A("solo_cio"), pmA = A("portfolio_manager");
    const card = (h, body) => `<div class="card call"><h3>${h}</h3>${body}</div>`;
    const tacRows = (B.tactical || []).map(r => `<tr><td><b>${fundHtml(r.ticker)}</b><br><span class="faint">${esc(r.kind || "")}</span></td><td class="num">${(r.weight * 100).toFixed(1)}%</td><td class="num">${r.score != null ? signed(r.score) : "–"}</td><td>${esc(r.reason || "")}</td><td class="num">${heldTxt(r.held)}</td></tr>`).join("");
    const core = B.core || {p0: {}, targets: {}, held: {}};
    const coreRows = Object.keys(core.targets || {}).sort((x, y) => core.targets[y] - core.targets[x] || x.localeCompare(y)).map(k => {
      const t = core.targets[k] || 0, p = (core.p0 || {})[k] || 0, tilt = (t - p) * 100;
      const sc = CY.agents.filter(a => (castOf(a.id) || {}).desk === "strategy").map(a => [a, (a.views || []).find(v => v.item === k && !v.group)]).filter(([, v]) => v && v.score);
      const scores = sc.length ? sc.map(([a, v]) => `${esc(who(castOf(a.id)))} <b class="num ${cls(v.score)}">${signed(v.score)}</b>`).join(", ") : `<span class="faint">all neutral</span>`;
      return `<tr><td><b>${fundHtml(k)}</b></td><td>${scores}</td><td class="num">${(p * 100).toFixed(1)}%</td><td class="num">${(t * 100).toFixed(1)}%</td><td class="num ${tilt > 0.05 ? "up" : tilt < -0.05 ? "down" : "flat"}">${Math.abs(tilt) < 0.05 ? "–" : (tilt > 0 ? "+" : "−") + Math.abs(tilt).toFixed(1) + PTS}</td><td class="num">${heldTxt((core.held || {})[k])}</td></tr>`;
    }).join("");
    const coreNote = `Broad funds held near fixed policy weights. The desks' scores tilt them a little; the CIO can override.${core.overridden ? " This cycle the CIO did." : ""} Weights are shares of the Core sleeve, which still adds up to 100%: when some funds are cut, the others rise a little to balance, even with neutral scores.`;
    const pickCards = (B.alpha || []).map(p => `<div class="pick"><div class="pick-h">${p.rank ? `<span class="chip" title="Place by the agents' final score: half the researchers' ratings, half the style experts' votes">#${p.rank}</span> ` : ""}<b class="nm">${esc(p.name || p.ticker)}</b> ${p.name ? `<span class="tkr">${esc(p.ticker)}</span>` : ""}<span class="num">${(p.weight * 100).toFixed(1)}%</span></div>
      ${p.reason ? `<p>${esc(p.reason)}</p>` : ""}
      ${(p.files || []).map(f => `<p class="th"><b>${esc(who(castOf(f.agent)))}</b>, score ${signed(f.score)}: ${esc(f.thesis)}</p>`).join("")}
      ${(p.votes || []).length ? `<p class="th">Style votes: ${p.votes.map(x => `${esc(who(castOf(x.agent)))} ${signed(x.score)}`).join(" · ")}</p>` : ""}
      <p class="th">Return while held: ${heldTxt(p.held)}${p.held && p.held.from ? ` <span class="faint">${esc(shortDate(p.held.from))} to ${esc(shortDate(p.held.to))}</span>` : ""}</p></div>`).join("");
    top = `<div class="sec-head"><div><span class="eyebrow">Cycle of ${esc(sgDate(CY.as_of))}</span><h2>What the committee decided</h2></div><p>Pick another cycle above. Each card shows an agent's own recorded words; returns are what each holding did until the next cycle, in Singapore dollars.</p></div>
    <div class="calls-grid">
      ${card("The split", splitBar(B.held || B.split) + splitNote(B) + `<p>${cio ? `${tag(castOf("cio"))} ${cio.override ? "moved one holding a little" : "kept the desks' book"}${B.split_change ? " and changed the split" : ""}.` : ""}</p>`)}
      ${red ? card(`${tag(castOf("red_team"))} attacks`, `<p><b>${itemHtml(red.target || "")} ${red.tilt_pp != null ? `${red.tilt_pp > 0 ? "+" : "−"}${Math.abs(red.tilt_pp)}${PTS}` : ""}</b>: it ${esc(red.claim || "")}${red.conviction ? `, ${esc(red.conviction)} conviction` : ""}.</p>${red.worst_scenario ? `<p class="faint">Worst case: ${esc(red.worst_scenario)}</p>` : ""}${cio && cio.red_team_reply ? `<p><b>CIO's reply:</b> ${esc(cio.red_team_reply)}</p>` : ""}`) : ""}
      ${risk ? card(`${tag(castOf("risk_manager"))}`, `<p>Call: <b>${esc((risk.call || "–").toUpperCase())}</b></p>${risk.main_risk ? `<p>${esc(risk.main_risk)}</p>` : ""}`) : ""}
      ${solo ? card(`${tag(castOf("solo_cio"))}`, `<p class="faint">Works alone on the same facts, for comparison; never moves the fund.</p>${(solo.views || []).filter(x => x.score).slice(0, 6).map(x => `<span class="chip">${esc(pretty(x.item))} <b>${signed(x.score)}</b></span>`).join(" ") || "<p>All neutral</p>"}`) : ""}
    </div>
    <div class="card" style="margin-top:12px"><h3>Core${cio ? ` · tilts approved by ${tag(castOf("cio"))}` : ""}</h3><p class="faint" style="font-size:12.5px;margin:0 0 8px">${esc(coreNote)}</p>
      ${coreRows ? `<div class="scroll"><table class="t"><thead><tr><th>Fund</th><th>Strategists' scores</th><th class="num">Policy</th><th class="num">This cycle</th><th class="num" title="${PTS_TIP}">Tilt</th><th class="num">Return held</th></tr></thead><tbody>${coreRows}</tbody></table></div>` : `<p class="faint">No Core book this cycle.</p>`}</div>
    <div class="card" style="margin-top:12px"><h3>Tactical ETFs${pmA ? ` · chosen by ${tag(castOf("portfolio_manager"))}` : ""}</h3>
      ${tacRows ? `<div class="scroll"><table class="t"><thead><tr><th>ETF</th><th class="num">Weight</th><th class="num">Desk score</th><th>Why</th><th class="num">Return held</th></tr></thead><tbody>${tacRows}</tbody></table></div>` : `<p class="faint">None this cycle.</p>`}</div>
    <div class="card" style="margin-top:12px"><h3>Alpha stocks</h3>${(B.alpha || []).some(p => p.rank) ? `<p class="faint" style="font-size:12.5px;margin:0 0 8px">In order of the agents' final score: half the researchers' ratings, half the style experts' votes. #1 is the best-rated of the names the portfolio manager could buy that cycle.</p>` : ""}${pickCards ? `<div class="picks">${pickCards}</div>` : `<p class="faint">None this cycle.</p>`}${CAUTION}</div>`;
  }
  // every desk's scores, cycle by cycle
  const S = SD.scores || {};
  const heads = dates.map(d => `<th><a href="?${new URLSearchParams({...Object.fromEntries(qs), date: d})}#calls"${d === date ? ' aria-current="true"' : ""}>${esc(shortDate(d))}</a></th>`).join("");
  let heat = "";
  for (const [title, desk] of DESK_ORDER) {
    const ids = Object.keys(S).filter(id => castOf(id).desk === desk && (S[id].items || []).length);
    if (!ids.length) continue;
    heat += `<div class="desk-group">${esc(title)}</div>`;
    for (const id of ids) {
      const rows = heatRows(S[id], dates);
      heat += `<details class="heat"${desk === "country" || desk === "sector" ? "" : " open"}><summary><span>${tag(castOf(id))}</span></summary><div class="scroll"><table class="hm"><thead><tr><th></th>${heads}</tr></thead><tbody>${rows}</tbody></table></div></details>`;
    }
  }
  $("#callsRoot").innerHTML = top + `<section><div class="sec-head"><div><span class="eyebrow">${esc(season.title)}</span><h2>Every desk's calls, cycle by cycle</h2></div>
    <p>Scores run from −2 (strongly against) to +2 (strongly for); ranks start at #1. A corner mark means high conviction.</p></div>
    <div class="heat-legend"><span>−2</span><i style="${heatColor(-2)}"></i><i style="${heatColor(-1)}"></i><i style="${heatColor(0)}"></i><i style="${heatColor(1)}"></i><i style="${heatColor(2)}"></i><span>+2</span></div>
    ${heat || `<p class="faint">No calls recorded yet.</p>`}</section>`;
}

/* ---------- Agents ---------- */
const GROUPS = [["Country desk", ["country"]], ["Sector desk", ["sector"]], ["Strategy desk", ["strategy"]], ["The committee", ["portfolio", "redteam", "committee", "risk"]], ["Control: one mind against the team", ["control"]],
  ["Research room", ["research"]], ["Stock checks", ["selection"]], ["Style desk", ["style"]], ["Outside the weekly meeting", ["news", "houses"]]];
// The committee in order of authority (CEO, 22 Dec 2026): CIO, red team, PM, risk manager.
const FIRST = ["cio", "red_team", "portfolio_manager", "risk_manager"];
const rankOf = id => { const i = FIRST.indexOf(id); return i < 0 ? FIRST.length : i; };
function gradeLine(r) {
  if (!r) return "";
  const g = [...(r.grades || [])].sort((x, y) => y.calls - x.calls)[0];
  const bits = [];
  if (r.answers) bits.push(`${r.valid}/${r.answers} answers passed`);
  if (r.files) bits.push(`files on ${r.files} companies`);
  if (g) bits.push(`hit rate ${g.hit_rate != null ? Math.round(g.hit_rate * 100) + "%" : "–"} (${g.horizon})`);
  else if (r.answers || r.files) bits.push("not graded yet");
  return bits.join(" · ");
}
// A line for a card with no record in the season, so no card is left blank.
function quietLine(c) {
  const rehearsal = season.kind === "rehearsal";
  if (c.desk === "news" || c.desk === "houses") return rehearsal ? "switched off for the rehearsal: news and outside reports would leak what came next" : "no record in this season yet";
  if (c.id === "etf_selector") return "speaks only when a fund switch is proposed; none this season";
  return "no graded calls this season yet";
}
function agentCard(ent, line, onClick) {
  const btn = document.createElement("button");
  btn.className = "desk-card";
  btn.dataset.id = ent.id;
  btn.innerHTML = `<span></span><span><span class="n">${esc(who(ent))}</span>${namesOn && ent.title && ent.title !== who(ent) ? `<br><span class="m">${esc(ent.title)}</span>` : ""}<br><span class="r">${esc(ent.role || "")}</span>${line ? `<br><span class="t">${esc(line)}</span>` : ""}</span>`;
  const pic = floor && floor.portrait(ent.id);
  if (pic) btn.firstChild.replaceWith(pic); else btn.firstChild.remove();
  btn.onclick = onClick;
  return btn;
}
function renderAgents() {
  const box = $("#agentCards"); box.innerHTML = "";
  profileOrder = [];
  const openOnFloor = id => { profileOrder.push(id); return () => { location.hash = "#agents/" + encodeURIComponent(id); }; };
  for (const [title, desks] of GROUPS) {
    const list = Object.values(SITE.cast).filter(c => desks.includes(c.desk))
      .map((c, i) => [c, i]).sort(([a, i], [b, j]) => rankOf(a.id) - rankOf(b.id) || i - j).map(([c]) => c);
    if (!list.length) continue;
    box.insertAdjacentHTML("beforeend", `<div class="desk-group">${esc(title)}</div>`);
    for (const c of list) box.appendChild(agentCard(c, gradeLine((SD.agents || {})[c.id]) || quietLine(c), openOnFloor(c.id)));
  }
  if (floor) {
    box.insertAdjacentHTML("beforeend", `<div class="desk-group">Code (not agents)</div>`);
    const BOT_ROLE = {data: "Checks the data is fresh and builds each agent its packet of facts.", validator: "Rejects any answer that cites a number it can't trace to its packet.", compliance: "Tests the proposal against the fund's fixed limits.", scorekeeper: "Grades every call once its horizon has passed."};
    for (const b of floor.bots()) box.appendChild(agentCard({...b, role: BOT_ROLE[b.bot]}, "code", openOnFloor(b.id)));
    box.insertAdjacentHTML("beforeend", `<div class="desk-group">The CEO</div>`);
    const o = floor.owner();
    box.appendChild(agentCard({...o, role: "The one person behind the fund."}, "", openOnFloor("owner")));
  }
}

/* ---------- an agent's profile, on the Agents page ---------- */
let profileOrder = [], profileId = null;
function watchOnFloor(id) {
  location.hash = "#floor";
  setTimeout(() => { floor && floor.select(id); $("#floor-sec").scrollIntoView({behavior: "smooth"}); }, 30);
}
function closeProfile() {
  const el = $("#profile");
  if (!el || el.hidden) return;
  el.hidden = true; $("#scrim").hidden = true; document.body.classList.toggle("noscroll", false);
  const card = profileId && $(`[data-id="${CSS.escape(profileId)}"]`, $("#agentCards"));
  profileId = null;
  if (card) card.focus({preventScroll: true});
}
function openProfile(id) {
  const v = floor && floor.view(id), c = castOf(id);
  if (!v && !(SITE.cast || {})[id]) { closeProfile(); return; }
  profileId = id;
  const el = $("#profile"), dates = season.cycles || [], m = (SD.scores || {})[id];
  const i = profileOrder.indexOf(id), prev = profileOrder[i - 1], next = profileOrder[i + 1];
  const heads = dates.map(d => `<th>${esc(shortDate(d))}</th>`).join("");
  const history = m && (m.items || []).length ? `<h4>Calls across the season</h4><div class="scroll"><table class="hm"><thead><tr><th></th>${heads}</tr></thead><tbody>${heatRows(m, dates)}</tbody></table></div>` : "";
  const body = v ? v.body : `<div class="say">${esc(c.role || "")}</div>`;
  const onFloor = floor && (floor.has(id) || id.startsWith("bot:"));
  el.innerHTML = `<div class="insp-head"><canvas width="16" height="16"></canvas><div><h3>${esc(v ? v.name : who(c))}</h3><p>${esc(v ? v.sub : "")}${CY ? `${v && v.sub ? " · " : ""}cycle of ${esc(sgDate(CY.as_of))}` : ""}</p></div>
      <span class="pnav"><button data-go="${esc(prev || "")}" aria-label="Previous agent"${prev ? "" : " disabled"}>‹</button><button data-go="${esc(next || "")}" aria-label="Next agent"${next ? "" : " disabled"}>›</button><button data-close aria-label="Close">×</button></span></div>
    <div class="insp-body">${body}${history}${onFloor ? `<p style="margin:16px 0 0"><button class="pill" data-floor>Watch on the floor</button></p>` : ""}</div>`;
  const pic = floor && floor.portrait(id), cv = $("canvas", el);
  if (pic) cv.replaceWith(pic); else cv.style.display = "none";
  for (const b of $$("[data-go]", el)) b.onclick = () => { if (b.dataset.go) location.replace("#agents/" + encodeURIComponent(b.dataset.go)); };
  $("[data-close]", el).onclick = () => { location.hash = "#agents"; };
  const fl = $("[data-floor]", el); if (fl) fl.onclick = () => watchOnFloor(id);
  el.hidden = false; $("#scrim").hidden = false; document.body.classList.toggle("noscroll", true);
  $(".insp-body", el).scrollTop = 0;
  $("[data-close]", el).focus({preventScroll: true});
}
addEventListener("keydown", e => {
  if (!profileId) return;
  if (e.key === "Escape") location.hash = "#agents";
  const i = profileOrder.indexOf(profileId), go = e.key === "ArrowRight" ? profileOrder[i + 1] : e.key === "ArrowLeft" ? profileOrder[i - 1] : null;
  if (go) location.replace("#agents/" + encodeURIComponent(go));
});

/* ---------- what each sleeve changed, cycle by cycle ---------- */
// A table per sleeve: a row per holding, a column per cycle, the weight in the fund; a cell
// is marked new (added), out (sold), or up/down (resized by at least 0.25 pp).
function changesHtml() {
  const H = (SD.holdings || {}).by_date || {}, dates = Object.keys(H);
  if (dates.length < 2) return "";
  const NAMES = (SD.holdings || {}).names || {};
  const sleeve = k => {
    const order = [], seen = new Set();
    for (const d of dates) for (const t of Object.keys(H[d][k] || {}).sort((x, y) => H[d][k][y] - H[d][k][x])) if (!seen.has(t)) { seen.add(t); order.push(t); }
    if (!order.length) return "";
    const moves = dates.slice(1).map((d, j) => {
      const a = H[dates[j]][k] || {}, b = H[d][k] || {};
      const add = Object.keys(b).filter(t => !(t in a)), out = Object.keys(a).filter(t => !(t in b));
      const sized = Object.keys(b).filter(t => t in a && Math.abs(b[t] - a[t]) >= 0.0025);
      return {d, add, out, sized};
    });
    const rows = order.map(t => `<tr><th scope="row"><b>${FUNDS[t] ? fundHtml(t, {stack: true}) : stockHtml(t, NAMES[t])}</b></th>${dates.map((d, j) => {
      const w = (H[d][k] || {})[t], prev = j ? (H[dates[j - 1]][k] || {})[t] : undefined;
      if (w == null) return prev != null ? `<td class="chg out" title="Sold on ${esc(sgDate(d))}">out</td>` : `<td class="chg empty"></td>`;
      const mark = j && prev == null ? "new" : j && w - prev >= 0.0025 ? "up" : j && prev - w >= 0.0025 ? "down" : "";
      const tip = mark === "new" ? "Added" : mark === "up" ? `Raised from ${(prev * 100).toFixed(1)}%` : mark === "down" ? `Cut from ${(prev * 100).toFixed(1)}%` : "";
      return `<td class="chg num ${mark}"${tip ? ` title="${tip}"` : ""}>${mark === "new" ? "+ " : ""}${(w * 100).toFixed(1)}%${mark === "up" ? " ▲" : mark === "down" ? " ▼" : ""}</td>`;
    }).join("")}</tr>`).join("");
    const lines = moves.map(m => {
      const R = (H[dates[dates.indexOf(m.d) - 1]] || {}).returns || {};
      const sold = m.out.map(t => `${esc(nameTk(t, NAMES))}${R[t] != null ? ` <span class="num ${cls(R[t])}">${pct(R[t], 1)}</span>` : ""}`).join(", ");
      const bits = [m.add.length ? `added ${esc(m.add.map(t => nameTk(t, NAMES)).join(", "))}` : "", m.out.length ? `sold ${sold}` : "", m.sized.length ? `resized ${m.sized.length}` : ""].filter(Boolean);
      return `<li><b>${esc(sgDate(m.d))}</b>: ${bits.length ? bits.join("; ") : "no change"}</li>`;
    }).join("");
    const heads = dates.map(d => `<th class="num">${esc(shortDate(d))}</th>`).join("");
    return `<div class="card" style="margin-top:12px"><div class="l"><span><i class="sw" style="background:var(${SLEEVE_COL[k]})"></i><b>${SLEEVE_NAME[k]}</b></span></div>
      <ul class="plain moves">${lines}</ul>
      <div class="scroll"><table class="t chgt"><thead><tr><th></th>${heads}</tr></thead><tbody>${rows}</tbody></table></div></div>`;
  };
  return `<section><div class="sec-head"><div><span class="eyebrow">Switches</span><h2>What changed, cycle by cycle</h2></div><p>Each sleeve's holdings at every decision. Tactical and Alpha weights are shares of the whole fund; Core weights are shares of the Core sleeve. <span class="chg new">+ green</span> was added, <span class="chg out">out</span> was sold, ▲ ▼ were resized. Beside each sale, what it returned over its last cycle in the book, in Singapore dollars. The Core holds the same funds every cycle; only their weights move.</p></div>
    ${["tactical", "alpha", "core"].map(sleeve).join("")}</section>`;
}

/* ---------- Performance ---------- */
const LINES = [["fund", "The fund", "--s1"], ["neutral", "Neutral book", "--s2"], ["sixty_forty", "60/40", "--s3"], ["sp500", "S&P 500", "--s4"]];
const LINE_NOTE = {fund: "the agents' book, all three sleeves", neutral: "same split, no views", sixty_forty: "60% US large companies, 40% US bonds, rebalanced monthly", sp500: "the 500 biggest US companies"};
let perPeriod = "start";
function lineChart(el, dates, series, opts = {}) {
  const W = Math.max(280, el.clientWidth || 600), H = opts.height || 300, padL = 44, padR = opts.endLabels === false ? 12 : Math.min(180, 24 + 7 * Math.max(...series.map(s => (s.label || "").length + 7))), padT = 12, padB = 26;
  const all = series.flatMap(s => s.values.filter(x => x != null));
  if (!all.length || dates.length < 2) { el.innerHTML = `<p class="faint">Not enough sessions yet.</p>`; return; }
  let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
  const X = i => padL + (W - padL - padR) * i / (dates.length - 1), Y = v => padT + (H - padT - padB) * (1 - (v - lo) / (hi - lo));
  const step = (() => { const r = hi - lo, c = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50]; return c.find(s => r / s <= 6) || 100; })();
  let grid = "";
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) grid += `<line x1="${padL}" x2="${W - padR}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="gl"/><text x="${padL - 6}" y="${(Y(v) + 4).toFixed(1)}" class="ax" text-anchor="end">${+v.toFixed(1)}</text>`;
  const months = []; dates.forEach((d, i) => { if (i === 0 || d.slice(5, 7) !== dates[i - 1].slice(5, 7)) months.push(i); });
  const xl = months.map(i => `<text x="${X(i).toFixed(1)}" y="${H - 8}" class="ax" text-anchor="${i === 0 ? "start" : "middle"}">${MON[+dates[i].slice(5, 7) - 1]}</text>`).join("");
  const paths = series.map(s => { let d = "", pen = false; s.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + X(i).toFixed(1) + "," + Y(v).toFixed(1); pen = true; }); return `<path d="${d}" fill="none" stroke="var(${s.color})" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`; }).join("");
  // direct labels at the line ends, nudged apart so they never collide
  let labels = "";
  if (opts.endLabels !== false) {
    const ends = series.map(s => { const i = s.values.length - 1; return {s, y: Y(s.values[i]), v: s.values[i]}; }).filter(e => e.v != null).sort((a, b) => a.y - b.y);
    for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 14) ends[k].y = ends[k - 1].y + 14;
    const over = ends.length ? Math.max(0, ends[ends.length - 1].y - (H - padB)) : 0; ends.forEach(e => e.y -= over);
    labels = ends.map(e => `<text x="${W - padR + 8}" y="${(e.y + 4).toFixed(1)}" class="dl">${esc(e.s.label)} <tspan class="num">${(e.v - 100 >= 0 ? "+" : "−") + Math.abs(e.v - 100).toFixed(1)}%</tspan></text>`).join("");
  }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(opts.label || "Chart")}">${grid}${xl}${paths}${labels}
    <line class="xh" x1="0" x2="0" y1="${padT}" y2="${H - padB}" visibility="hidden"/>${series.map((s, k) => `<circle class="hd" data-k="${k}" r="4" fill="var(${s.color})" stroke="var(--panel)" stroke-width="2" visibility="hidden"/>`).join("")}
    <rect class="hit" x="${padL}" y="${padT}" width="${W - padL - padR}" height="${H - padT - padB}" fill="transparent"/></svg><div class="tip" hidden></div>`;
  const svg = $("svg", el), tip = $(".tip", el), xh = $(".xh", el), dots = $$(".hd", el);
  const show = ev => {
    const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * W / r.width;
    const i = Math.max(0, Math.min(dates.length - 1, Math.round((x - padL) / (W - padL - padR) * (dates.length - 1))));
    xh.setAttribute("x1", X(i)); xh.setAttribute("x2", X(i)); xh.setAttribute("visibility", "visible");
    dots.forEach((d, k) => { const v = series[k].values[i]; if (v == null) { d.setAttribute("visibility", "hidden"); return; } d.setAttribute("cx", X(i)); d.setAttribute("cy", Y(v)); d.setAttribute("visibility", "visible"); });
    const rows = series.map(s => [s, s.values[i]]).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]);
    tip.innerHTML = `<b>${esc(weekday(dates[i]))} ${esc(sgDate(dates[i]))}</b>${rows.map(([s, v]) => `<div><i style="background:var(${s.color})"></i>${esc(s.label)}<span class="num">${(v - 100 >= 0 ? "+" : "−") + Math.abs(v - 100).toFixed(2)}%</span></div>`).join("")}`;
    tip.hidden = false;
    const px = X(i) / W * r.width, left = px > r.width / 2 ? px - tip.offsetWidth - 12 : px + 12;
    tip.style.left = left + "px"; tip.style.top = "8px";
  };
  const hide = () => { tip.hidden = true; xh.setAttribute("visibility", "hidden"); dots.forEach(d => d.setAttribute("visibility", "hidden")); };
  const hit = $(".hit", el);
  hit.addEventListener("mousemove", show); hit.addEventListener("mouseleave", hide);
  hit.addEventListener("touchstart", e => show(e.touches[0]), {passive: true}); hit.addEventListener("touchmove", e => show(e.touches[0]), {passive: true});
}
const legend = series => `<div class="legend chart-legend">${series.map(s => `<span><i style="background:var(${s.color})"></i>${esc(s.label)}</span>`).join("")}</div>`;
function renderPerformance() {
  const P = SD.performance, root = $("#perfRoot");
  if (!P || !(P.dates || []).length) { root.innerHTML = `<div class="card"><p class="faint" style="margin:0">The books start the first session after the first cycle. Until then there is nothing honest to chart, so this space stays empty.</p></div>`; return; }
  const per = P.periods || {}, PER = [["1w", "1 week"], ["1m", "1 month"], ["3m", "3 months"], ["ytd", "Year to date"], ["start", "Since start"]]
    .filter(([k]) => per[k] && !(k === "ytd" && per.start && per.ytd.from === per.start.from));
  if (!per[perPeriod]) perPeriod = "start";
  const cur = per[perPeriod] || {lines: {}}, fs = cur.lines.fund || {};
  const series = LINES.filter(([k]) => P.lines[k]).map(([k, label, color]) => ({key: k, label, color, values: P.lines[k]}));
  const tile = (l, v, d, c = "") => `<div class="card tile"><div class="l">${l}</div><div class="v num ${c}">${v}</div><div class="d faint">${d}</div></div>`;
  const ret = k => (cur.lines[k] || {}).return;
  const vs = ["neutral", "sixty_forty", "sp500"].filter(k => cur.lines[k]).map(k => { const d = fs.return - ret(k); const nm = LINES.find(x => x[0] === k)[1]; return `<span class="chip">vs ${esc(nm)} <b class="num ${cls(d)}">${pct(d, 1)}</b></span>`; }).join(" ");
  const rows = LINES.filter(([k]) => cur.lines[k]).map(([k, label, color]) => { const s = cur.lines[k]; return `<tr><th scope="row"><i class="sw" style="background:var(${color})"></i>${esc(label)}<br><span class="faint">${esc(LINE_NOTE[k])}</span></th><td class="num ${cls(s.return)}">${pct(s.return, 2)}</td><td class="num">${s.volatility != null ? pctU(s.volatility) : "–"}</td><td class="num">${pctU(s.max_drawdown)}</td><td class="num ${k === "fund" ? cls(s.value_added) : ""}">${k === "fund" ? pct(s.value_added, 2) : "–"}</td><td class="num">${k === "fund" && s.tracking_error != null ? pctU(s.tracking_error) : "–"}</td></tr>`; }).join("");
  const weeks = [...(P.weekly || [])].reverse().map(w => `<tr><th scope="row">${esc(sgDate(w.week_end))}</th><td class="num ${cls(w.fund)}">${pct(w.fund)}</td><td class="num ${cls(w.bench)}">${pct(w.bench)}</td><td class="num ${cls(w.value_added)}">${pct(w.value_added)}</td></tr>`).join("");
  const SS = P.sleeve_stats || {}, SH = P.sleeve_share || {}, VA = P.value_added || {}, RV = P.rivals || {};
  const yard = {
    core: [["Policy weights", "--s2", P.lines.core_policy, "core_vs_policy"]],
    tactical: [["Momentum rule", "--s2", RV.tactical_momentum, "tactical_vs_momentum"], ["Scores-only rule", "--s3", RV.tactical_rules, "tactical_vs_rules"]],
    alpha: [["Sector funds instead", null, null, "alpha_vs_sectors"], ["Screen-only picks", null, null, "alpha_vs_screen"]],
  };
  const SLV_NOTE = {core: "5 to 9 broad funds: stocks, bonds, gold, property, commodities and cash. Its yardstick is the same funds at the policy weights.", tactical: "Up to 5 sector, style, country or theme funds picked by the portfolio manager. Its yardsticks are two code-only rules.", alpha: "Up to 10 stocks, picked from the researchers' and style experts' best-rated names. Its yardsticks swap each stock for its sector fund, or take the screen's top names."};
  const sleeveCards = ["core", "tactical", "alpha"].filter(k => (P.sleeves || {})[k]).map(k => {
    const s = SS[k] || {}, ys = yard[k];
    const vaRows = ys.map(([nm, , , key]) => VA[key] != null ? `<tr><td>vs ${esc(nm)}</td><td class="num ${cls(VA[key])}">${pct(VA[key], 2)}</td></tr>` : "").join("");
    return `<div class="card sleeve"><div class="l"><span><i class="sw" style="background:var(${SLEEVE_COL[k]})"></i><b>${SLEEVE_NAME[k]}</b></span><span>${SH[k] != null ? `${Math.round(SH[k] * 100)}% of the fund on average` : ""}</span></div>
      <p class="faint" style="font-size:12.5px;margin:4px 0 8px">${esc(SLV_NOTE[k])}</p>
      <div class="mini chart" data-sleeve="${k}"></div>
      <table class="t small"><tr><td>Return</td><td class="num ${cls(s.return)}">${pct(s.return, 2)}</td></tr><tr><td>Volatility</td><td class="num">${s.volatility != null ? pctU(s.volatility) : "–"}</td></tr><tr><td>Worst drawdown</td><td class="num">${pctU(s.max_drawdown)}</td></tr>${vaRows}</table></div>`;
  }).join("");
  const AT = P.attribution || {};
  const atKeys = [["core", "Core"], ["tactical", "Tactical"], ["alpha", "Alpha"], ["other", "Split and trading"]].filter(([k]) => AT[k] != null);
  const atMax = Math.max(0.0001, ...atKeys.map(([k]) => Math.abs(AT[k])));
  const atRows = atKeys.map(([k, nm]) => { const v = AT[k], w = Math.abs(v) / atMax * 50; return `<div class="arow"><span>${esc(nm)}</span><span class="abar"><i style="left:${v >= 0 ? 50 : 50 - w}%;width:${w}%"></i></span><span class="num ${cls(v)}">${pct(v, 2)}</span></div>`; }).join("");
  const soloOK = P.lines.solo && P.lines.core;
  const interim = P.interim ? `<span class="chip"><span class="dot amber"></span>Interim to ${esc(sgDate(P.last))}; final on ${esc(sgDate(P.final))}</span>` : `<span class="chip">To ${esc(sgDate(P.last))}</span>`;
  root.innerHTML = `
  <div class="sec-head"><div><span class="eyebrow">${esc(season.title)}</span><h2>How the fund did</h2></div>
    <p>Measured every trading day from the first decision, in Singapore dollars, after simulated costs; summed up week by week. Each cycle's book is bought at the next session's open.</p></div>
  <div class="chips left">${interim}<span class="chip">${esc(String(P.dates.length))} trading days</span></div>
  <div class="tiles">${tile("Fund return", pct(fs.return, 2), PER.find(x => x[0] === perPeriod)[1], cls(fs.return))}${tile("Value added", pct(fs.value_added, 2), "fund minus the neutral book", cls(fs.value_added))}${tile("Volatility", fs.volatility != null ? pctU(fs.volatility) : "–", fs.volatility != null ? "a year" : "needs 3 months of sessions")}${tile("Worst drawdown", pctU(fs.max_drawdown), "largest fall from a high")}${tile("Tracking error", fs.tracking_error != null ? pctU(fs.tracking_error) : "–", "how far it strays from neutral, a year")}</div>
  <div class="card chart-card">
    <div class="chart-top"><div><b>Growth of 100</b> <span class="faint">since the first decision</span></div><div class="pills">${PER.map(([k, nm]) => `<button class="pill" data-per="${k}" aria-pressed="${k === perPeriod}">${esc(nm)}</button>`).join("")}</div></div>
    ${legend(series)}<div class="chart" id="mainChart"></div>
    <div class="chips left" style="margin-top:8px"><span class="faint" style="font-size:12.5px">Fund minus each yardstick, ${esc(PER.find(x => x[0] === perPeriod)[1].toLowerCase())}:</span> ${vs}</div>
  </div>
  <div class="card" style="margin-top:12px"><h3>The fund and its yardsticks · ${esc(PER.find(x => x[0] === perPeriod)[1].toLowerCase())}</h3><div class="scroll"><table class="t">
    <thead><tr><th></th><th class="num">Return</th><th class="num">Volatility</th><th class="num">Worst drawdown</th><th class="num">Value added</th><th class="num">Tracking error</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="faint" style="font-size:12.5px;margin:8px 0 0">Value added is the fund's return minus the neutral book's: what the agents' views added or cost. The neutral book holds the same split with no views: the Core at its policy weights, and the Tactical and Alpha shares in broad US, developed and emerging market funds. Volatility and tracking error are shown a year once there are three months of sessions.</p></div>
  <section><div class="sec-head"><div><span class="eyebrow">Sleeve by sleeve</span><h2>Core, Tactical and Alpha</h2></div><p>Each sleeve's holdings in the fund, priced day by day, against what a simple rule would have held instead. Before costs.</p></div>
    <div class="sleeves">${sleeveCards}</div></section>
  ${changesHtml()}
  <div class="two" style="margin-top:12px">
    <div class="card"><h3>Where the value added came from</h3><div class="attr">${atRows}</div><p class="faint" style="font-size:12.5px;margin:8px 0 0">Each sleeve's share of the fund times its return against its neutral stand-in; what is left over comes from the split and from trading costs.</p></div>
    ${soloOK ? `<div class="card"><h3>The team against one mind</h3><p class="faint" style="font-size:12.5px">The committee's Core against ${esc(who(castOf("solo_cio")))}, which scores the Core alone, and the policy weights.</p>${legend([{label: "Committee's Core", color: "--s1"}, {label: who(castOf("solo_cio")), color: "--s2"}, {label: "Policy weights", color: "--s3"}])}<div class="chart" id="soloChart"></div></div>` : `<div class="card"><h3>Week by week</h3><div class="scroll" style="max-height:320px"><table class="t"><thead><tr><th>Week ending</th><th class="num">Fund</th><th class="num">Neutral</th><th class="num">Value added</th></tr></thead><tbody>${weeks}</tbody></table></div></div>`}
  </div>
  ${soloOK ? `<div class="card" style="margin-top:12px"><h3>Week by week</h3><div class="scroll" style="max-height:320px"><table class="t"><thead><tr><th>Week ending</th><th class="num">Fund</th><th class="num">Neutral</th><th class="num">Value added</th></tr></thead><tbody>${weeks}</tbody></table></div></div>` : ""}
  <div class="card flatter" style="margin-top:12px"><h3>What could flatter these numbers</h3><ul class="plain">
    ${season.kind === "rehearsal" ? `<li><b>A rehearsal, not a record.</b> The agents re-ran past dates. They saw only what was public on each date, but the AI models behind them may have learned a little about those months.</li>
    <li><b>Few decisions.</b> Five monthly cycles are far too few to tell skill from luck.</li>` : `<li><b>Early days.</b> A few months of weekly cycles are far too few to tell skill from luck.</li>`}
    <li><b>Paper fills.</b> Books are bought at the next session's open with simulated costs; real orders can fill worse.</li>
    <li><b>One market.</b> A short window covers one kind of market; another kind could tell a different story.</li>
    <li><b>Many yardsticks.</b> With several comparisons, one of them can look good by chance.</li></ul></div>
  <details class="card" style="margin-top:12px"><summary>Every trading day as a table</summary><div class="in"><div class="scroll" style="max-height:360px"><table class="t"><thead><tr><th>Date</th>${series.map(s => `<th class="num">${esc(s.label)}</th>`).join("")}</tr></thead><tbody>${P.dates.map((d, i) => `<tr><th scope="row">${esc(sgDate(d))}</th>${series.map(s => `<td class="num">${s.values[i] != null ? s.values[i].toFixed(2) : "–"}</td>`).join("")}</tr>`).reverse().join("")}</tbody></table></div></div></details>`;
  // the main chart shows the chosen period, rebased to 100 at its start
  const from = Math.max(0, P.dates.indexOf((per[perPeriod] || {}).from) - (perPeriod === "start" ? 0 : 1));
  const cut = s => { const v = s.values.slice(from), b = v.find(x => x != null) || 100; return {...s, values: v.map(x => x == null ? null : x / b * 100)}; };
  lineChart($("#mainChart"), P.dates.slice(from), series.map(cut), {label: "The fund against the neutral book, 60/40 and the S&P 500, growth of 100", height: 320});
  for (const el of $$(".mini", root)) {
    const k = el.dataset.sleeve, s = [{label: SLEEVE_NAME[k], color: "--s1", values: P.sleeves[k]}, ...yard[k].filter(y => y[2]).map(([nm, color, vals]) => ({label: nm, color, values: vals}))];
    el.insertAdjacentHTML("beforebegin", s.length > 1 ? legend(s) : "");
    lineChart(el, P.dates, s, {height: 150, endLabels: false, label: `${SLEEVE_NAME[k]} sleeve against its yardsticks`});
  }
  if (soloOK) lineChart($("#soloChart"), P.dates, [{label: "Committee", color: "--s1", values: P.lines.core}, {label: who(castOf("solo_cio")), color: "--s2", values: P.lines.solo}, {label: "Policy", color: "--s3", values: P.lines.core_policy}].filter(s => s.values), {height: 220, label: "Committee's Core against the solo CIO and the policy weights"});
  $$("[data-per]", root).forEach(b => b.onclick = () => { perPeriod = b.dataset.per; renderPerformance(); });
}
})();
