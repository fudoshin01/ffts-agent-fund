/* The trading floor: a pixel replay of one weekly cycle of the fund.
   pages.js calls startFloor(F, APP) once the cycle's data file has loaded. Every view, score
   and sentence an agent says comes from the fund's records; walking, coffee and the skyline
   are decoration. */
window.startFloor = function startFloor(F, APP) {
"use strict";
const $ = (s, el = document) => el.querySelector(s);
const {esc, sgDate, shortDate, weekday, pct, fmt, signed, who, tag} = APP;
// funds by their plain names (pages.js holds the list); the floor's tight spots use the short form
const fundHtml = APP.fundHtml || (t => esc(t)), stockHtml = APP.stockHtml || ((t, n) => esc(n || t));
const itemHtml = APP.itemHtml || (it => esc(pretty(it))), PTS = APP.PTS || " pp";
const fundOf = t => (APP.fund ? APP.fund(t) : null);
const fundName = t => (fundOf(t) || {}).name || t, fundShort = t => (fundOf(t) || {}).short || t;
const M = F.markets || {tape: [], macro: [], regime: null};
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const REHEARSAL = F.season.kind === "rehearsal";
const BK = F.cycle.book || {};
const TAC = BK.tactical || [], PICKS = BK.alpha || [];
const SPLIT = BK.split || null;
const SD = F.seasonData || {agents: {}};
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
function pmLine() { return `${plural(TAC.length, "ETF")}, ${plural(PICKS.length, "stock")}`; }
const HELD = BK.held || null;
const heldOff = () => HELD && SPLIT && ["core", "tactical", "alpha"].some(k => Math.abs((HELD[k] || 0) - (SPLIT[k] || 0)) >= 0.005);
const heldText = () => HELD ? `Core ${Math.round(HELD.core * 100)}%, Tactical ${Math.round(HELD.tactical * 100)}%, Alpha ${Math.round(HELD.alpha * 100)}%` : "";
const splitText = () => SPLIT ? `Core ${Math.round(SPLIT.core * 100)}%, Tactical ${Math.round(SPLIT.tactical * 100)}%, Alpha ${Math.round(SPLIT.alpha * 100)}%` : "";

/* ---------- names ---------- */
const JP_SECT = {AUTOS: "cars and parts", BANKS: "banks", CHEM: "chemicals", CONSTR: "construction", ELEC: "electronics", ENERGY: "energy", FIN: "other financials", FOODS: "food", IT: "IT and services", MACHINERY: "machinery", PHARMA: "pharma", RE: "real estate", RETAIL: "retail", STEEL: "steel and metals", TRADE: "trading houses", TRANSPORT: "transport", UTIL: "utilities"};
const CTRY = {US: "US", EA: "Eurozone", EU: "Europe", UK: "UK", JP: "Japan", CN: "China (mainland)", CNX: "China (all listings)", HK: "Hong Kong", SG: "Singapore", KR: "Korea", TW: "Taiwan", IN: "India", DE: "Germany", FR: "France", AU: "Australia", CA: "Canada", EM: "Emerging markets"};
const SECT = {UT:"utilities",CS:"staples",FN:"financials",HC:"health care",EN:"energy",CD:"discretionary",IN:"industrials",MT:"materials",IT:"tech",TC:"telecom",RE:"real estate",CM:"comm. services"};
const ASSET = {equities:"stocks",short_rates:"short rates",long_bonds:"long bonds",currency:"currency"};
function pretty(item, short) {
  if (!item) return "";
  let m;
  if ((m = item.match(/^([A-Z]{2,3})\.(equities|short_rates|long_bonds|currency)$/))) return (CTRY[m[1]] || m[1]) + " " + ASSET[m[2]];
  if ((m = item.match(/^SEC\.JP\.([A-Z]+)$/)) && JP_SECT[m[1]]) return "Japan " + JP_SECT[m[1]];
  if ((m = item.match(/^SEC\.([A-Z]{2})\.([A-Z]{2})$/))) return (m[1] === "CN" ? "China" : CTRY[m[1]] || m[1]) + " " + (SECT[m[2]] || m[2]);
  if ((m = item.match(/^BSK\.AI\.(.+)$/))) return "AI " + m[1].toLowerCase().replace(/_/g, " ");
  if (item === "FX.usd_hedge") return "USD hedge";
  if ((m = item.match(/^([^:]+):(.+)$/))) return pretty(m[2], short);
  const f = fundOf(item);
  if (f) return short ? f.short : f.name;
  return item;
}
const CONV = {high: 3, medium: 2, low: 1};
function topView(a, plain) {
  const minus = plain ? "-" : "−";
  if (a.id === "portfolio_manager") return pmLine();
  if (a.call) return "Call: " + a.call.toUpperCase();
  if (a.claim) { const b = `${pretty(a.target, plain)} ${a.tilt_pp > 0 ? "+" : minus}${Math.abs(a.tilt_pp)}${plain ? " pts" : PTS}`; return plain ? `${b} ${a.claim}` : (a.claim === "holds" ? "Concedes: " : "Challenges: ") + `the ${b} bet ${a.claim}`; }
  const v = a.views || [];
  if (!v.length) return a.override ? "Override: " + (a.override.sleeve || "one sleeve") : "No override";
  if (v[0].score == null) { const r = v.find(x => x.rank === 1) || v[0]; return "Top: " + pretty(r.item, plain); }
  const best = [...v].sort((x, y) => Math.abs(y.score) - Math.abs(x.score) || CONV[y.conviction] - CONV[x.conviction])[0];
  if (!best.score) return "All neutral";
  return pretty(best.item, plain) + " " + (best.score > 0 ? "+" : minus) + Math.abs(best.score);
}

/* =================================================================
   Pixel floor
   ================================================================= */
const W = 480, H = 378;
const cv = $("#floorCanvas"), C = cv.getContext("2d");
let g = C;
let GHOST = null;
const R = (x, y, w, h, c) => { g.fillStyle = GHOST || c; g.fillRect(Math.round(x), Math.round(y), w, h); };
function T(s, x, y, c, align = "left") { g.font = "8px Silkscreen"; g.fillStyle = c; g.textAlign = align; g.textBaseline = "top"; g.fillText(s, Math.round(x), Math.round(y)); }
const tw = s => { g.font = "8px Silkscreen"; return Math.ceil(g.measureText(s).width); };
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let s = seed || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, v + amt));
  return "#" + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, "0")).join("");
}

/* ----- looks ----- */
const SKIN = ["#f6d5b8", "#eab894", "#d29a72", "#b07650", "#8a5636", "#f1c7a3", "#c58c64"];
const HAIR = ["#22160f", "#3d2516", "#6b4226", "#b98a4e", "#141414", "#8f8f96", "#a8432a", "#e6dcc4", "#2d2440"];
const STYLES = ["short", "side", "long", "bun", "spiky", "bald", "bob", "pony", "curly"];
const OUTFIT = {
  country:   {top: "#2f9e8f", kind: "shirt"},
  strategy:  {top: "#5b4fc4", kind: "blazer", tie: "#f0c24b"},
  sector:    {top: "#c2477a", kind: "sweater"},
  committee: {top: "#272a36", kind: "blazer", tie: "#d94848"},
  risk:      {top: "#c98a1c", kind: "vest"},
  owner:     {top: "#3a6ea5", kind: "hoodie"},
  redteam:   {top: "#a83232", kind: "blazer", tie: "#17171c"},
  houses:    {top: "#3d7a5a", kind: "blazer", tie: "#e9edf6"},
  news:      {top: "#d9822b", kind: "hoodie"},
  research:  {top: "#4a7fb5", kind: "sweater"},
  selection: {top: "#3d8a9a", kind: "sweater"},
  style:     {top: "#8a5cc2", kind: "shirt"},
  portfolio: {top: "#1f7a8c", kind: "blazer", tie: "#ffc857"},
  control:   {top: "#4b5568", kind: "vest"},
};
const PERSONA = {
  country_us: {skin: "#f1c7a3", hair: "#6b4226", style: "short", glasses: false, beard: false},
  country_europe: {skin: "#f6d5b8", hair: "#b98a4e", style: "long", glasses: true, beard: false},
  country_japan: {skin: "#eab894", hair: "#141414", style: "side", glasses: true, beard: false},
  country_china_hk: {skin: "#f1c7a3", hair: "#141414", style: "bob", glasses: false, beard: false},
  country_singapore: {skin: "#d29a72", hair: "#22160f", style: "short", glasses: false, beard: false},
  country_korea_taiwan: {skin: "#eab894", hair: "#22160f", style: "long", glasses: false, beard: false},
  macro_strategist: {skin: "#f6d5b8", hair: "#8f8f96", style: "bald", glasses: false, beard: true},
  rates_credit_strategist: {skin: "#f1c7a3", hair: "#c9c3b6", style: "side", glasses: false, beard: false},
  fx_strategist: {skin: "#f6d5b8", hair: "#8f8f96", style: "bald", glasses: true, beard: false},
  regional_equity_strategist: {skin: "#f1c7a3", hair: "#e6dcc4", style: "bald", glasses: false, beard: false},
  us_sector_style_analyst: {skin: "#f6d5b8", hair: "#e6dcc4", style: "short", glasses: true, beard: false},
  china_hk_sector_analyst: {skin: "#eab894", hair: "#141414", style: "side", glasses: true, beard: false},
  ai_themes_analyst: {skin: "#f6d5b8", hair: "#b98a4e", style: "bob", glasses: false, beard: false},
  cio: {skin: "#f1c7a3", hair: "#c9c3b6", style: "short", glasses: false, beard: false},
  risk_manager: {skin: "#c58c64", hair: "#141414", style: "short", glasses: false, beard: true},
  owner: {skin: "#eab894", hair: "#141414", style: "side", glasses: true, beard: false},
  news_scout: {skin: "#f1c7a3", hair: "#6b4226", style: "spiky", glasses: false, beard: false},
  red_team: {skin: "#f6d5b8", hair: "#a8432a", style: "long", glasses: false, beard: false},
  meta_cio: {skin: "#d29a72", hair: "#22160f", style: "bun", glasses: true, beard: false},
  technology: {skin: "#eab894", hair: "#141414", style: "short", glasses: true, beard: false},
  communications_internet: {skin: "#c58c64", hair: "#2d2440", style: "spiky", glasses: false, beard: false},
  financials: {skin: "#f1c7a3", hair: "#b98a4e", style: "bob", glasses: true, beard: false},
  healthcare_staples: {skin: "#f6d5b8", hair: "#8f8f96", style: "side", glasses: false, beard: true},
  consumer_discretionary: {skin: "#eab894", hair: "#a8432a", style: "pony", glasses: false, beard: false},
  industrials_energy_materials: {skin: "#b07650", hair: "#141414", style: "short", glasses: false, beard: true},
  real_estate_utilities: {skin: "#f1c7a3", hair: "#3d2516", style: "side", glasses: true, beard: false},
  asia: {skin: "#eab894", hair: "#141414", style: "short", glasses: false, beard: false},
  forensic: {skin: "#f1c7a3", hair: "#3d2516", style: "bob", glasses: true, beard: false},
  shortside: {skin: "#eab894", hair: "#22160f", style: "long", glasses: false, beard: false},
  etf_selector: {skin: "#d29a72", hair: "#141414", style: "short", glasses: true, beard: false},
  style_value: {skin: "#f6d5b8", hair: "#b98a4e", style: "bun", glasses: false, beard: false},
  style_contrarian: {skin: "#c58c64", hair: "#a8432a", style: "pony", glasses: false, beard: false},
  style_trend: {skin: "#eab894", hair: "#22160f", style: "spiky", glasses: false, beard: false},
  style_defensive: {skin: "#f1c7a3", hair: "#8f8f96", style: "bald", glasses: true, beard: true},
  portfolio_manager: {skin: "#f6d5b8", hair: "#8f8f96", style: "side", glasses: true, beard: false},
  japan_sector_analyst: {skin: "#eab894", hair: "#22160f", style: "pony", glasses: false, beard: false},
  solo_cio: {skin: "#d29a72", hair: "#e6dcc4", style: "curly", glasses: true, beard: true},
};
function looks(id, desk) {
  const r = rng(hash(id)), pick = a => a[Math.floor(r() * a.length)];
  const o = OUTFIT[desk] || OUTFIT.country;
  return {skin: pick(SKIN), hair: pick(HAIR), style: pick(STYLES), glasses: r() < 0.32, beard: r() < 0.2,
    pants: pick(["#26314b", "#3a3b45", "#6b5a40", "#1f2a3a", "#4b3a5c"]), shoe: "#17171c", ...o, ...(PERSONA[id] || {})};
}

/* ----- sprites ----- */
function drawPerson(L, x, y, st = {}) {
  const ox = Math.round(x) - 5, oy = Math.round(y) - 20 - (st.bob ? 1 : 0);
  const P = (c, r, w, h, col) => R(ox + c, oy + r, w, h, col);
  const hair = L.hair, skin = L.skin;
  if (L.style === "long") P(1, 2, 8, 10, hair);
  if (L.style === "bob") P(1, 2, 8, 7, hair);
  if (L.style === "pony") P(8, 4, 2, 6, hair);
  // legs
  P(2, 15, 6, 1, L.pants);
  const lL = st.frame === 1 ? 3 : 4, rL = st.frame === 2 ? 3 : 4;
  P(2, 16, 2, lL - 1, L.pants); P(6, 16, 2, rL - 1, L.pants);
  P(2, 15 + lL, 2, 1, L.shoe); P(6, 15 + rL, 2, 1, L.shoe);
  // torso
  const top = L.top, white = "#eef0f4";
  if (L.kind === "blazer") { P(2, 10, 6, 5, top); P(4, 10, 2, 4, white); P(4, 10, 1, 4, L.tie); P(5, 10, 1, 1, L.tie); }
  else if (L.kind === "vest") { P(2, 10, 6, 5, white); P(2, 11, 2, 4, top); P(6, 11, 2, 4, top); }
  else if (L.kind === "hoodie") { P(2, 10, 6, 5, top); P(3, 10, 4, 1, shade(top, -30)); P(4, 11, 1, 2, "#dfe6f0"); P(5, 11, 1, 2, "#dfe6f0"); }
  else if (L.kind === "sweater") { P(2, 10, 6, 5, top); P(3, 10, 4, 1, white); P(2, 14, 6, 1, shade(top, -25)); }
  else { P(2, 10, 6, 5, top); P(4, 10, 2, 1, white); P(4, 12, 1, 1, shade(top, -35)); }
  const sl = L.kind === "vest" ? white : top;
  if (st.typing) { const t = st.typing; P(1, 10, 1, 3, sl); P(8, 10, 1, 3, sl); P(2, 12 + (t & 1), 1, 1, skin); P(7, 13 - (t & 1), 1, 1, skin); }
  else { P(1, 10, 1, 4, sl); P(8, 10, 1, 4, sl); P(1, 14, 1, 1, skin); P(8, 14, 1, 1, skin); }
  if (st.carry === "paper") { P(7, 11, 3, 4, "#f4f1e6"); P(8, 12, 1, 1, "#9aa"); P(8, 13, 1, 1, "#9aa"); }
  if (st.carry === "cup") { P(8, 12, 2, 3, "#f4f1e6"); P(8, 12, 2, 1, "#6b3f22"); }
  if (st.back) { P(2, 10, 6, 5, L.kind === "vest" ? white : top); }
  // head
  P(4, 9, 2, 1, shade(skin, -18));
  P(2, 2, 6, 7, skin);
  P(1, 5, 1, 2, skin); P(8, 5, 1, 2, skin);
  switch (L.style) {
    case "short": P(2, 1, 6, 2, hair); P(2, 3, 1, 1, hair); P(7, 3, 1, 1, hair); break;
    case "side": P(2, 1, 6, 2, hair); P(2, 3, 3, 1, hair); P(2, 4, 1, 1, hair); break;
    case "long": P(2, 1, 6, 2, hair); P(2, 3, 1, 4, hair); P(7, 3, 1, 4, hair); break;
    case "bob": P(2, 1, 6, 2, hair); P(2, 3, 2, 1, hair); P(7, 3, 1, 2, hair); break;
    case "bun": P(2, 1, 6, 2, hair); P(4, -1, 2, 2, hair); P(2, 3, 1, 1, hair); P(7, 3, 1, 1, hair); break;
    case "spiky": P(2, 1, 6, 2, hair); P(2, 0, 1, 1, hair); P(4, 0, 1, 1, hair); P(6, 0, 1, 1, hair); P(3, -1, 1, 1, hair); P(5, -1, 1, 1, hair); P(7, 0, 1, 1, hair); break;
    case "bald": P(2, 4, 1, 2, hair); P(7, 4, 1, 2, hair); P(4, 2, 2, 1, shade(skin, 22)); break;
    case "pony": P(2, 1, 6, 2, hair); P(2, 3, 1, 1, hair); P(7, 3, 1, 2, hair); break;
    case "curly": P(1, 1, 8, 2, hair); P(2, 0, 2, 1, hair); P(5, 0, 2, 1, hair); P(1, 3, 1, 2, hair); P(8, 3, 1, 2, hair); P(3, 3, 1, 1, hair); P(6, 3, 1, 1, hair); break;
  }
  if (st.back) { if (L.style === "bald") P(2, 4, 6, 3, hair); else P(2, 1, 6, 7, hair); P(1, 5, 1, 2, skin); P(8, 5, 1, 2, skin); return; }
  // face
  const eye = "#1b1b22";
  if (L.glasses) { P(2, 5, 6, 1, "#2b2b35"); P(3, 5, 1, 1, st.blink ? "#2b2b35" : "#a9d6ff"); P(6, 5, 1, 1, st.blink ? "#2b2b35" : "#a9d6ff"); }
  else if (st.blink) { P(3, 5, 1, 1, shade(skin, -40)); P(6, 5, 1, 1, shade(skin, -40)); }
  else { P(3, 5, 1, 1, eye); P(6, 5, 1, 1, eye); }
  P(2, 6, 1, 1, "#f3a3a0"); P(7, 6, 1, 1, "#f3a3a0");
  if (L.beard) P(2, 7, 6, 2, hair);
  P(4, 7, 2, st.talk ? 2 : 1, st.talk ? "#6b2a26" : shade(skin, -55));
}
const BOT = {data: {led: "#57f2a1", panel: "#1f6b4f"}, validator: {led: "#ffc857", panel: "#7a5a12"},
  compliance: {led: "#5ad1ff", panel: "#1d5875"}, scorekeeper: {led: "#c29bff", panel: "#4b347a"}};
function drawBot(kind, x, y, st = {}) {
  const ox = Math.round(x) - 6, oy = Math.round(y) - 18, b = BOT[kind];
  const P = (c, r, w, h, col) => R(ox + c, oy + r, w, h, col);
  P(5, 0, 2, 3, "#7c8597"); P(5, -1, 2, 1, st.led ? b.led : "#3a3f4c");
  P(1, 3, 10, 7, "#b3bccd"); P(2, 4, 8, 5, "#0f1d1a");
  if (st.blink) { P(3, 6, 2, 1, shade(b.led, -80)); P(7, 6, 2, 1, shade(b.led, -80)); }
  else { P(3, 5, 2, 2, b.led); P(7, 5, 2, 2, b.led); }
  if (st.talk) P(5, 8, 2, 1, b.led);
  P(0, 5, 1, 3, "#7c8597"); P(11, 5, 1, 3, "#7c8597");
  P(3, 10, 6, 1, "#7c8597");
  P(1, 11, 10, 5, "#99a3b6"); P(4, 12, 4, 2, b.panel); P(2, 12, 1, 3, "#7c8597"); P(9, 12, 1, 3, "#7c8597");
  P(2, 16, 3, 2, "#2e323d"); P(7, 16, 3, 2, "#2e323d");
}


/* ----- layout ----- */
// The CIO's seat: a desk and a computer in a small glass office (CEO, 22 Dec 2026).
const CIO_SEAT = [44, 267];
const ZONES = [
  {id: "pantry", x: 6, y: 64, w: 88, h: 70, label: "Pantry", rug: "#33403a", tiles: "#3a4842"},
  {id: "country", x: 98, y: 64, w: 224, h: 70, label: "Country desk", rug: "#1f3a3e"},
  {id: "validator", x: 326, y: 64, w: 66, h: 70, label: "Validator", rug: "#3a3322"},
  {id: "data", x: 396, y: 64, w: 78, h: 70, label: "Data desk", rug: "#22304a"},
  {id: "ic", x: 6, y: 222, w: 88, h: 64, label: "CIO office", rug: "#3a2a2a", glass: true, doorX: CIO_SEAT[0]},
  {id: "owner", x: 6, y: 150, w: 88, h: 64, label: "CEO office", rug: "#203550", glass: true},
  {id: "strategy", x: 98, y: 150, w: 152, h: 64, label: "Strategy desk", rug: "#2d2a4a"},
  {id: "sector", x: 254, y: 150, w: 120, h: 64, label: "Sector desk", rug: "#3e2537"},
  {id: "risk", x: 378, y: 150, w: 96, h: 64, label: "Risk desk", rug: "#3d3320"},
  // the three key appointments in glass offices of their own, doors onto the bottom aisle
  {id: "office:red_team", x: 98, y: 222, w: 50, h: 64, label: "", rug: "#3e2a2a", glass: true, doorX: 123},
  {id: "office:portfolio_manager", x: 152, y: 222, w: 42, h: 64, label: "", rug: "#2a3a3a", glass: true, doorX: 173},
  {id: "office:solo_cio", x: 198, y: 222, w: 42, h: 64, label: "", rug: "#33304a", glass: true, doorX: 219},
  {id: "style", x: 244, y: 222, w: 110, h: 64, label: "Style desk", rug: "#352a45"},
  {id: "newsroom", x: 358, y: 222, w: 58, h: 64, label: "News", rug: "#262c3d"},
  {id: "board", x: 420, y: 222, w: 54, h: 64, label: "", rug: "#2a2640"},
  {id: "pantry2", x: 6, y: 294, w: 88, h: 80, label: "Pantry", rug: "#33403a", tiles: "#3a4842"},
  {id: "research", x: 98, y: 294, w: 232, h: 80, label: "Research room", rug: "#2c3a35"},
  {id: "meeting", x: 334, y: 294, w: 140, h: 80, label: "", rug: "#2a2f4a", glass: true, door: "top"},
];
const AISLES = [142, 219, 290];
// Row C seats (between the CIO's office and the scoreboard): the red team, the portfolio
// manager and the solo CIO (a control) each in a glass office smaller than the CIO's, the
// style desk, then the newsroom (the news scout and the house-views desk) by the scoreboard.
// The research room's long table: five seats facing us, five with their backs to us, and Asia at the right-hand end.
const ROWC = {red_team: 123, portfolio_manager: 173, solo_cio: 219, style_value: 258, style_contrarian: 284, style_trend: 310, style_defensive: 336, news_scout: 371, meta_cio: 397};
const TABLE = {x: 168, w: 140, seats: [182, 210, 238, 266, 294], end: [316, 352]};
const POD = {
  technology: [182, 340], communications_internet: [210, 340], financials: [238, 340], healthcare_staples: [266, 340], consumer_discretionary: [294, 340],
  industrials_energy_materials: [182, 366, 1], real_estate_utilities: [210, 366, 1], forensic: [238, 366, 1], shortside: [266, 366, 1], etf_selector: [294, 366, 1],
  asia: TABLE.end,
};
// The meeting room: a screen on the wall, one table, three seats facing us (T), three with
// their backs to us (B), and one at each end (E). Who sits where when the committee meets.
const MEET = {
  table: {x: 368, w: 72},
  top: [380, 404, 428], ends: [356, 452],
  seats: {owner: [356, 352, "E"], cio: [452, 352, "E"], macro_strategist: [380, 340, "T"], risk_manager: [404, 340, "T"], red_team: [428, 340, "T"],
    rates_credit_strategist: [380, 366, "B"], regional_equity_strategist: [404, 366, "B"], portfolio_manager: [428, 366, "B"]},
};
const SEATS = {
  country: i => [116 + i * 36, 120], strategy: i => [116 + i * 36, 204], sector: i => [266 + i * 30, 204],
};
const people = [], bots = {};
const deskOrder = {country: ["country_us", "country_europe", "country_japan", "country_china_hk", "country_singapore", "country_korea_taiwan"],
  strategy: ["macro_strategist", "rates_credit_strategist", "fx_strategist", "regional_equity_strategist"],
  sector: ["us_sector_style_analyst", "china_hk_sector_analyst", "japan_sector_analyst", "ai_themes_analyst"]};
function homeOf(a) {
  if (deskOrder[a.desk]) { const i = deskOrder[a.desk].indexOf(a.id); if (i >= 0) return SEATS[a.desk](i); }
  if (a.id === "cio") return CIO_SEAT.slice();
  if (a.id === "risk_manager") return [396, 204];
  if (a.id in ROWC) return [ROWC[a.id], 267];
  if (a.id in POD) return POD[a.id].slice(0, 2);
  return [60, 204];
}
for (const a of F.agents) {
  const [hx, hy] = homeOf(a);
  people.push({...a, kind: "agent", L: looks(a.id, a.desk), hx, hy, x: hx, y: hy, path: [], seated: true, hasDesk: a.id in ROWC});
}
// Agents with their own schedule (the stock pipeline, house views, the news scout), and any
// committee seat with no answer on this date, sit at their desks and don't join the replay.
for (const a of F.staff) {
  const [hx, hy] = homeOf(a);
  people.push({...a, kind: "staff", L: looks(a.id, a.desk), hx, hy, x: hx, y: hy, path: [], seated: true, hasDesk: !(a.id in POD), seatBack: !!(POD[a.id] || [])[2], back: !!(POD[a.id] || [])[2]});
}
const SIGNS = {red_team: "Red team", portfolio_manager: "PM", solo_cio: "Solo"};
const owner = {id: "owner", nick: "Fudoshin-san", title: "CEO", label: "CEO", name: "CEO", desk: "owner", kind: "owner", L: looks("owner", "owner"), hx: 50, hy: 204, x: 50, y: 204, path: [], seated: true};
people.push(owner);
const botDefs = [["data", 456, 120, "Data desk", "Amazing Grace"], ["validator", 359, 122, "Validator", "Code Breaker"], ["compliance", 448, 204, "Compliance", "Three Laws"], ["scorekeeper", 445, 275, "Scorekeeper", "Johnny Minimax"]];
for (const [k, x, y, name, nick] of botDefs) bots[k] = {id: "bot:" + k, kind: "bot", bot: k, name, title: name, nick, label: name, x, y, hx: x, hy: y, path: []};
const byId = id => people.find(p => p.id === id) || Object.values(bots).find(b => b.id === id);
// Seats reserved for agents not built yet: {x, y, sign or key, name, text, desk?, back?}.
const FUTURE = [];
const futures = FUTURE.map(f => ({...f, kind: "future", id: "future:" + (f.sign || f.key), nick: f.name, title: f.name, label: f.sign || f.key, hx: f.x, hy: f.y, L: looks("future:" + (f.sign || f.key), "research")}));

/* ----- scene state ----- */
let clock = 0, speed = 2, playing = true, tick = 0, lamp = false;
const papers = [], bubbles = new Map();
let selected = null, hover = null;

function say(ent, text, dur = 2.4, row = 0) { bubbles.set(ent, {text, until: clock + dur, row}); }
function throwPaper(x0, y0, x1, y1, dur = 1.1, onLand) { papers.push({x0, y0, x1, y1, t0: clock, dur, onLand}); }
function walkTo(p, x, y, onArrive) {
  const aisle = AISLES.reduce((b, a) => Math.abs(a - (p.y + y) / 2) < Math.abs(b - (p.y + y) / 2) ? a : b);
  p.path = Math.abs(p.y - y) < 4 && Math.abs(p.x - x) < 40 ? [[x, y]] : [[p.x, aisle], [x, aisle], [x, y]];
  p.seated = false; p.onArrive = onArrive || null;
}
function walkPath(p, pts, onArrive) { p.path = pts.map(q => [...q]); p.seated = false; p.onArrive = onArrive || null; }
function goHome(p, then) { walkTo(p, p.hx, p.hy, () => { p.seated = true; p.carry = null; p.back = !!p.seatBack; then && then(); }); }
// To the meeting room: out of the office or desk to an aisle, along it to the corridor at
// x 416, down to the bottom aisle, in through the door, round the table to the seat.
function meetRoute(p, [sx, sy, side]) {
  const r = p.id === "owner" ? [[46, 208], [46, 219], [416, 219], [416, 290]]
    : p.hy <= 219 ? [[p.hx, 219], [416, 219], [416, 290]] : [[p.hx, 290]];
  r.push([461, 290], [461, 310]);
  if (side === "B") r.push([468, 362], [sx, 362], [sx, sy]); else r.push([sx, 320], [sx, sy]);
  return r;
}


/* ----- script ----- */
const stageAgents = d => F.agents.filter(a => d.includes(a.desk)).map(a => byId(a.id));
const S1 = stageAgents(["country", "sector"]), S2 = stageAgents(["strategy"]);
const cio = byId("cio"), riskP = byId("risk_manager"), red = byId("red_team"), pm = byId("portfolio_manager"), solo = byId("solo_cio");
const STAGES = [
  {name: "Morning check", tag: "check", dur: 8},
  {name: "Packets", tag: "packets", dur: 4},
  {name: "Country and sector desks", tag: "desks", dur: 15},
  {name: "Strategy desk", tag: "strategy", dur: 13},
  pm && {name: "Portfolio manager", tag: "PM", dur: 12},
  red && {name: "Red team", tag: "red team", dur: 11},
  {name: "Investment committee", tag: "CIO", dur: 22},
  {name: "Risk and compliance", tag: "risk", dur: 9},
  {name: "Committee meeting", tag: "meeting", dur: 28},
  {name: "After hours", tag: "after", dur: 15},
].filter(Boolean);
let t = 0; for (const s of STAGES) { s.t0 = t; t += s.dur; }
const TOTAL = t;
let script = [], fired = 0;
const ev = (at, fn) => script.push({at, fn});
const logs = [];
function log(text, kind = "") { logs.unshift({time: STAGES[curStage()].tag, text, kind}); if (logs.length > 60) logs.pop(); if (!selected) renderInspector(); }
const DAY = `${weekday(F.run.as_of)} ${sgDate(F.run.as_of)}`;

function buildScript() {
  script = [];
  const at = n => (STAGES.find(s => s.name === n) || {}).t0;
  const [s0, s1, s2, s3, sP, sR, s4, s5, s6, s7] = ["Morning check", "Packets", "Country and sector desks", "Strategy desk", "Portfolio manager", "Red team", "Investment committee", "Risk and compliance", "Committee meeting", "After hours"].map(at);
  const D = bots.data, V = bots.validator, K = bots.compliance;
  const dataTag = tag(D);
  ev(s0 + 0.2, () => { lamp = !!F.run.stress; log(REHEARSAL ? `Rehearsal cycle as of the close on ${esc(DAY)}. The desks see only what was public by then.` : `Weekly cycle as of the close on ${esc(DAY)}.`, "sys"); });
  const morning = [["Prices fresh", "prices and total returns checked up to the close."], ["FX fresh", "exchange rates to the Singapore dollar checked."], ["Macro fresh", "the latest official economic releases loaded, each with the date it became public."],
    [F.run.stress ? "Stress mode ON" : "Stress mode off", F.run.stress ? "markets are under stress: the stress rules apply this cycle." : "no market stress: normal rules apply."]];
  morning.forEach(([bubble, line], i) => ev(s0 + 1 + i * 1.6, () => { say(D, bubble, 2.2); log(`${dataTag}: ${esc(line)}`, bubble === "Stress mode ON" ? "warn" : "ok"); }));
  // packets
  ev(s1 + 0.1, () => log(`The data desk builds ${S1.length} packets of facts, each fact with the date it became known.`));
  S1.forEach((p, i) => ev(s1 + 0.2 + i * 0.25, () => throwPaper(D.x + 8, D.y - 22, p.hx, p.hy - 14, 1.2)));
  // stage 1: think, speak, validate
  S1.forEach((p, i) => ev(s2 + 0.2 + i * 0.1, () => { p.thinking = true; say(p, "…", 4.2, i % 2); }));
  ev(s2 + 0.4, () => log(`${S1.length} country and sector desks read their packets.`, "sys"));
  S1.forEach((p, i) => ev(s2 + 5 + i * 0.75, () => { p.thinking = false; say(p, topView(p, true), 2.6, i % 2); log(`${tag(p)}: ${esc(topView(p))}`); }));
  S1.forEach((p, i) => ev(s2 + 12.4 + i * 0.12, () => throwPaper(p.hx, p.hy - 14, V.x, V.y - 20, 0.9)));
  ev(s2 + 14, () => { const ok = S1.filter(p => p.valid).length; say(V, `${ok}/${S1.length} valid`, 2.2); log(`${tag(V)}: ${ok} of ${S1.length} answers valid; every number they cite traced to its packet.`, "ok"); });
  // stage 2: country views flow to strategists; the solo CIO works alone on the same facts
  ev(s3 + 0.1, () => log("Country views flow to the strategy desk."));
  S1.filter(p => p.desk === "country").forEach((p, i) => ev(s3 + 0.2 + i * 0.2, () => { const q = S2[i % Math.max(1, S2.length)]; if (q) throwPaper(p.hx, p.hy - 14, q.hx, q.hy - 14, 1.3); }));
  S2.forEach((p, i) => ev(s3 + 1.8 + i * 0.1, () => { p.thinking = true; say(p, "…", 4.5, i % 2); }));
  S2.forEach((p, i) => ev(s3 + 6.6 + i * 1, () => { p.thinking = false; say(p, topView(p, true), 2.8, i % 2); log(`${tag(p)}: ${esc(topView(p))}`); }));
  if (solo) {
    ev(s3 + 1.2, () => { throwPaper(D.x + 8, D.y - 22, solo.hx, solo.hy - 14, 1.4); });
    ev(s3 + 2.8, () => { solo.thinking = true; say(solo, "…", 5); });
    ev(s3 + 8.4, () => { solo.thinking = false; say(solo, topView(solo, true), 2.6, 1); log(`${tag(solo)} works alone on the same facts and scores the whole Core by itself, for comparison: ${esc(topView(solo))}. Its book never becomes the fund.`, "sys"); });
  }
  S2.forEach((p, i) => ev(s3 + 11 + i * 0.12, () => throwPaper(p.hx, p.hy - 14, V.x, V.y - 20, 1.1)));
  ev(s3 + 12.4, () => { const ok = S2.filter(p => p.valid).length; say(V, `${ok}/${S2.length} valid`, 2); log(`${tag(V)}: ${ok} of ${S2.length} strategy answers valid.`, "ok"); });
  // the portfolio manager: picks and sizes Tactical and Alpha from the desks' best-rated candidates
  if (pm) {
    const feeders = [...stageAgents(["sector"]), byId("regional_equity_strategist")].filter(Boolean);
    const room = ["technology", "financials", "consumer_discretionary", "style_value", "style_trend"].map(byId).filter(Boolean);
    ev(sP + 0.1, () => { log(`Sector and regional views, the research room's company files and the style experts' votes go to ${tag(pm)}.`, "sys"); feeders.forEach(p => throwPaper(p.hx, p.hy - 14, pm.hx, pm.hy - 14, 1.3)); });
    room.forEach((p, i) => ev(sP + 0.8 + i * 0.3, () => throwPaper(p.hx, p.hy - 14, pm.hx, pm.hy - 14, 1.2)));
    ev(sP + 2.4, () => { pm.thinking = true; say(pm, "…", 4.4); });
    ev(sP + 7, () => {
      pm.thinking = false; say(pm, pmLine(), 2.8);
      const tac = TAC.slice(0, 3).map(r => `${fundName(r.ticker)} ${(r.weight * 100).toFixed(1)}%`).join(", ");
      log(`${tag(pm)}: Tactical ${esc(tac || "empty")}${TAC.length > 3 ? " …" : ""}; Alpha ${esc(plural(PICKS.length, "stock"))}.`);
      if (pm.main_risk) log(`${tag(pm)}, main risk: ${esc(pm.main_risk)}`, "warn");
    });
    ev(sP + 9, () => throwPaper(pm.hx, pm.hy - 14, V.x, V.y - 20, 1.1));
    ev(sP + 10.2, () => { say(V, pm.valid ? "1/1 valid" : "rejected", 1.8); log(`${tag(V)}: the portfolio manager's answer is ${pm.valid ? "valid" : "rejected"}.`, pm.valid ? "ok" : "warn"); });
  }
  // red team: code picks the biggest bet, the red team argues against it, the CIO must answer
  if (red) {
    const bet = red.target ? `${pretty(red.target)} ${red.tilt_pp > 0 ? "+" : "−"}${Math.abs(red.tilt_pp)}${PTS}` : "the biggest bet";
    ev(sR + 0.1, () => { log(`Code picks the committee's biggest bet for the red team to attack: ${esc(bet)}.`, "sys"); S2.forEach(p => throwPaper(p.hx, p.hy - 14, red.hx, red.hy - 14, 1.3)); });
    ev(sR + 1.6, () => { red.thinking = true; say(red, "…", 4); });
    ev(sR + 5.8, () => { red.thinking = false; say(red, topView(red, true), 2.8); log(`${tag(red)}: ${esc(topView(red))}${red.conviction ? `, ${esc(red.conviction)} conviction` : ""}.`); });
    ev(sR + 7.4, () => throwPaper(red.hx, red.hy - 14, V.x, V.y - 20, 1.1));
    ev(sR + 8.6, () => { say(V, red.valid ? "1/1 valid" : "rejected", 1.8); log(`${tag(V)}: the red team's answer is ${red.valid ? "valid" : "rejected"}.`, red.valid ? "ok" : "warn"); });
    ev(sR + 9.4, () => { throwPaper(red.hx, red.hy - 14, CIO_SEAT[0], 249, 1.2); log("The red team's case goes to the CIO, who must answer it in writing."); });
  }
  // the investment committee: the CIO weighs the desks' validated views
  if (cio) {
    ev(s4 + 0.1, () => { log("The CIO reads the desks' validated views and the portfolio manager's picks.", "sys"); [...S2, pm].filter(Boolean).forEach(p => throwPaper(p.hx, p.hy - 14, CIO_SEAT[0], 249, 1.3)); });
    ev(s4 + 1.4, () => walkPath(cio, [[CIO_SEAT[0], 290], [96, 290], [96, 142], [438, 142], [438, 124]], () => { say(cio, "A few follow-up facts?", 2.2); say(D, "Here you go", 1.6); log(`${tag(cio)} asks the data desk for follow-up facts.`); }));
    ev(s4 + 8.2, () => { cio.carry = "paper"; walkPath(cio, [[438, 142], [96, 142], [96, 290], [CIO_SEAT[0], 290], CIO_SEAT.slice()], () => { cio.carry = null; cio.seated = true; }); });
    ev(s4 + 14.4, () => { cio.thinking = true; say(cio, "Weighing it up…", 3); });
    ev(s4 + 18, () => {
      cio.thinking = false;
      say(cio, cio.override ? "Moving one holding" : BK.split_change ? "New split" : "Keeping the book", 2.6);
      log(`${tag(cio)}: ${cio.override ? "moves one holding a little." : "keeps the desks' book, no override."}${BK.split_change ? " Changes the split between the sleeves." : ""}`);
      if (cio.main_risk) log(`${tag(cio)}, main risk: ${esc(cio.main_risk)}`, "warn");
    });
    if (cio.red_team_reply) ev(s4 + 20.4, () => { const r = cio.red_team_reply.split(/(?<=\.)\s/)[0]; say(cio, "Re: red team", 1.8); log(`${tag(cio)} answers the red team: ${esc(r)}`); });
  }
  // risk and compliance
  ev(s5 + 0.2, () => throwPaper(CIO_SEAT[0], 249, riskP ? riskP.hx : 396, (riskP ? riskP.hy : 204) - 14, 1.2));
  if (riskP) {
    ev(s5 + 1.4, () => { riskP.thinking = true; say(riskP, "…", 3); });
    ev(s5 + 4.4, () => { riskP.thinking = false; say(riskP, topView(riskP, true), 2.6); log(`${tag(riskP)}: call ${esc((riskP.call || "").toUpperCase())}. ${esc(riskP.main_risk || "")}`); });
  }
  ev(s5 + 6.4, () => { const c = F.checks || {}; say(K, `${(c.compliance || "?").toUpperCase()} beta ${c.beta ?? "?"}`, 2.4); log(`${tag(K)}: ${esc(c.compliance || "?")}, ${c.breaches ?? 0} breaches, beta to the policy ${c.beta ?? "?"} (1 = moves like the policy mix).`, c.compliance === "pass" ? "ok" : "warn"); });
  // the committee meets: the CEO, the CIO, the PM, risk, the red team and three strategists walk
  // to the meeting room. Each says only its own recorded call; nobody argues on their behalf.
  const attendees = Object.keys(MEET.seats).map(id => [byId(id), MEET.seats[id]]).filter(([p]) => p);
  const routes = new Map();
  ev(s6 + 0.2, () => { log(`The committee meets: ${cio ? tag(cio) + " brings the proposal to " : "the proposal goes to "}${tag(owner)} in the meeting room.`, "sys"); if (cio) cio.carry = "paper"; });
  attendees.forEach(([p, seat], i) => ev(s6 + 0.4 + i * 0.35, () => {
    const r = meetRoute(p, seat); routes.set(p, r);
    walkPath(p, r, () => { p.back = seat[2] === "B"; p.carry = null; });
  }));
  ev(s6 + 10.5, () => { meetingOn = true; log("On the screen: the split, the Core tilts against the policy, and the two sleeves.", "sys"); });
  if (cio) ev(s6 + 11.2, () => { say(cio, SPLIT ? `Split ${Math.round(SPLIT.core * 100)}/${Math.round(SPLIT.tactical * 100)}/${Math.round(SPLIT.alpha * 100)}` : "The proposal", 2.6); log(`${tag(cio)} proposes the book: ${esc(splitText() || "the Core only")}.`); if (heldOff()) log(`After sizing the book holds ${esc(heldText())}: money left unused in a sleeve goes to the Core.`, "sys"); });
  if (pm) ev(s6 + 13.6, () => say(pm, pmLine(), 2.2));
  [red, riskP, byId("macro_strategist")].filter(p => p && MEET.seats[p.id]).forEach((p, i) => ev(s6 + 16 + i * 2.2, () => say(p, topView(p, true), 2.2)));
  ev(s6 + 22.6, () => {
    say(owner, REHEARSAL ? "Noted" : "Reviewing…", 2.6);
    log(REHEARSAL ? "Rehearsal: the book goes on paper and is marked every day from the next session's open. Nothing is traded." : `The proposal goes to ${tag(owner)} for approval. Nothing trades without a manual yes, and only on a paper account.`, "ok");
  });
  attendees.forEach(([p], i) => ev(s6 + 25.2 + i * 0.3, () => {
    const r = routes.get(p) || meetRoute(p, MEET.seats[p.id]);
    walkPath(p, [...r].reverse().slice(1).concat([[p.hx, p.hy]]), () => { p.seated = true; p.back = !!p.seatBack; });
  }));
  // after hours (decoration)
  ev(s7 + 0.2, () => { lamp = false; meetingOn = false; say(owner, "Good work, team", 2.4); log(F.run.next ? `Cycle done. Next cycle: ${esc(sgDate(F.run.next))}.` : "Cycle done.", "sys"); });
  const BREAK = [
    {at: [52, 88], bar: true, say: "What a view"}, {at: [68, 88], bar: true, say: "Is that the Flyer?"}, {at: [84, 88], bar: true, say: "MBS looks great"},
    {at: [62, 120], say: "Kopi, please"}, {at: [78, 120], say: "Teh tarik for me"},
  ];
  [0, 2, 4, 6, 8].map(k => S1[k]).filter(Boolean).forEach((p, i) => {
    const b = BREAK[i]; if (!b) return;
    const route = b.bar ? [[p.x, 142], [44, 142], [44, 90], b.at] : [[p.x, 142], [b.at[0], 142], b.at];
    ev(s7 + 1.2 + i * 0.6, () => walkPath(p, route, () => { p.back = !!b.bar; if (!b.bar) p.carry = "cup"; say(p, b.say, 2.4, i % 2); }));
  });
  ev(s7 + 2, () => log("Coffee break in the pantry, with a view of Marina Bay.", "sys"));
  [["technology", [26, 362], "Kopi-O kosong"], ["financials", [48, 362], "Teh C siew dai"]].forEach(([id, at, line], i) => {
    const p = byId(id); if (!p) return;
    ev(s7 + 2.4 + i * 0.7, () => walkPath(p, [[p.hx, 320], [166, 320], [166, 290], [at[0], 290], at], () => { p.carry = "cup"; say(p, line, 2.4, i % 2); }));
    ev(s7 + 11 + i * 0.5, () => walkPath(p, [[at[0], 290], [166, 290], [166, 320], [p.hx, 320], [p.hx, p.hy]], () => { p.carry = null; p.seated = true; p.back = !!p.seatBack; }));
  });
  script.sort((a, b) => a.at - b.at);
}

function curStage() { let i = 0; for (let k = 0; k < STAGES.length; k++) if (clock >= STAGES[k].t0) i = k; return i; }
function reset() {
  clock = 0; fired = 0; papers.length = 0; bubbles.clear(); lamp = false; meetingOn = false;
  for (const p of [...people, ...Object.values(bots)]) { p.x = p.hx; p.y = p.hy; p.path = []; p.seated = true; p.carry = null; p.thinking = false; p.onArrive = null; p.back = !!p.seatBack; }
  buildScript();
}

/* ----- background (static, cached) ----- */
const bg = document.createElement("canvas"); bg.width = W; bg.height = H;
function sky(hour) {
  if (hour >= 7 && hour < 17) return ["#7fb6e6", "#b9daf2", false];
  if (hour >= 17 && hour < 19.5) return ["#e98a5e", "#f6c27a", true];
  if (hour >= 5.5 && hour < 7) return ["#6d6fae", "#f2a77b", true];
  return ["#0c1433", "#1d2a57", true];
}
function drawBackground() {
  g = bg.getContext("2d");
  // floor
  R(0, 58, W, H - 58, "#2a3248");
  for (let y = 58; y < H; y += 8) for (let x = (y / 8) % 2 ? 0 : 8; x < W; x += 16) R(x, y, 8, 8, "#283046");
  // wall
  R(0, 0, W, 50, "#1d2236"); R(0, 0, W, 2, "#161a2a");
  // windows with skyline
  const now = new Date(), qh = new URLSearchParams(location.search).get("hour");
  const hour = qh !== null && !isNaN(+qh) ? +qh % 24 : (now.getUTCHours() + 8 + now.getUTCMinutes() / 60) % 24;
  const [top, bot, lit] = sky(hour);
  // Singapore skyline across three panes: Flyer and Supertrees, Marina Bay Sands, Esplanade and Merlion
  const X0 = 6, Y0 = 5, WW = 140, WH = 38, base = Y0 + WH - 5;
  R(X0 - 2, Y0 - 2, WW + 4, WH + 4, "#11141f");
  for (let k = 0; k < WH; k++) { g.fillStyle = k / WH < .6 ? top : bot; g.fillRect(X0, Y0 + k, WW, 1); }
  const K = lit
    ? {far: "#1a2242", sil: "#141b33", mbs: "#1f2a50", deck: "#2e3b70", win: "#ffd479", ring: "#7fd4ff", spoke: "#3d6f99", tree: "#d16bf0", trunk: "#4a3d72", dome: "#3b3550", spike: "#d8c27a", water: "#0d1a3a", glint: "#ffd479", stone: "#e9edf6", spray: "#9fd3ff", pool: "#7fd4ff"}
    : {far: "#9db5cd", sil: "#5d7593", mbs: "#6f87a3", deck: "#8da3bd", win: "#c9dcef", ring: "#f4f7fb", spoke: "#c7d3e0", tree: "#4f8f4a", trunk: "#6b7f8c", dome: "#b9a57a", spike: "#8e7c52", water: "#4f86b8", glint: "#9cc9ec", stone: "#f4f6f8", spray: "#ffffff", pool: "#bfe3ff"};
  const r = rng(77);
  for (let x = X0; x < X0 + WW;) { const w = 3 + Math.floor(r() * 5), h = 4 + Math.floor(r() * 9); R(x, base - h, w, h, K.far); x += w + Math.floor(r() * 2); }
  // CBD towers behind the Esplanade
  [[126, 22, 6], [133, 28, 5], [139, 18, 6]].forEach(([x, h, w]) => {
    R(x, base - h, w, h, K.sil);
    if (lit) for (let yy = base - h + 2; yy < base - 1; yy += 3) for (let xx = x + 1; xx < x + w - 1; xx += 2) if (r() < .45) R(xx, yy, 1, 1, K.win);
  });
  // Singapore Flyer
  const fx = 22, fy = Y0 + 14, rad = 11;
  for (let k = 0; k < base - fy; k++) { R(fx - 1 - Math.floor(k / 3), fy + k, 1, 1, K.sil); R(fx + 1 + Math.floor(k / 3), fy + k, 1, 1, K.sil); }
  for (let a = 0; a < 8; a++) { const t = a / 8 * Math.PI * 2; for (let k = 2; k < rad; k += 2) R(fx + Math.cos(t) * k, fy + Math.sin(t) * k, 1, 1, K.spoke); }
  for (let a = 0; a < 72; a++) { const t = a / 72 * Math.PI * 2; R(fx + Math.cos(t) * rad, fy + Math.sin(t) * rad, 1, 1, K.ring); }
  for (let a = 0; a < 14; a++) { const t = a / 14 * Math.PI * 2; R(fx + Math.cos(t) * rad - 1, fy + Math.sin(t) * rad, 2, 2, K.ring); }
  R(fx - 1, fy - 1, 3, 3, K.ring);
  R(fx - 9, base - 2, 19, 2, K.sil);
  // Supertrees
  [[36, 10], [41, 16], [46, 12]].forEach(([x, h]) => {
    R(x, base - h, 1, h, K.trunk); R(x - 1, base - h + 2, 3, 1, K.trunk);
    R(x - 2, base - h, 5, 1, K.tree); R(x - 3, base - h - 1, 7, 1, K.tree);
  });
  // Marina Bay Sands: three towers and the SkyPark
  [61, 70, 79].forEach(x => {
    R(x, base - 24, 5, 24, K.mbs); R(x + 4, base - 24, 1, 24, shade(K.mbs, lit ? 18 : -18));
    if (lit) for (let yy = base - 22; yy < base - 1; yy += 2) for (let xx = x + 1; xx < x + 4; xx += 2) if (r() < .5) R(xx, yy, 1, 1, K.win);
  });
  R(58, base - 26, 30, 2, K.deck); R(87, base - 27, 6, 2, K.deck); R(62, base - 27, 18, 1, K.pool);
  // Esplanade domes
  const dome = (cx, w, h) => {
    for (let dx = -w; dx <= w; dx++) {
      const hh = Math.round(h * Math.sqrt(1 - (dx * dx) / (w * w)));
      R(cx + dx, base - hh, 1, hh, K.dome);
      for (let yy = base - hh + 1; yy < base - 1; yy += 2) if ((dx + yy) % 2 === 0) R(cx + dx, yy, 1, 1, K.spike);
    }
  };
  dome(110, 7, 9); dome(121, 5, 7);
  // Merlion on its pier, spouting into the bay
  R(136, base - 1, 7, 1, K.stone); R(139, base - 6, 3, 5, K.stone); R(138, base - 9, 4, 3, K.stone); R(141, base - 7, 2, 2, K.stone);
  for (let k = 1; k < 9; k++) R(138 - k, base - 8 + Math.max(0, Math.floor((k - 3) * (k - 3) / 4)) - (k < 3 ? 1 : 0), 1, 1, K.spray);
  // the bay
  R(X0, base, WW, Y0 + WH - base, K.water);
  for (let x = X0; x < X0 + WW; x += 3) if (r() < .5) R(x, base + 1 + Math.floor(r() * 3), 2, 1, K.glint);
  if (lit) [61, 70, 79].forEach(x => { R(x + 1, base + 1, 3, 1, K.win); R(x + 2, base + 3, 1, 1, K.win); });
  // window mullions
  R(50, Y0, 4, WH, "#11141f"); R(98, Y0, 4, WH, "#11141f");
  // big screen frame (content drawn live)
  R(156, 3, 168, 43, "#0b0d14");
  // poster
  R(424, 8, 48, 30, "#ffc857"); R(426, 10, 44, 26, "#1d2236");
  T("FFTS", 448, 13, "#ffc857", "center"); T("AGENT", 448, 21, "#e9edf6", "center"); T("FUND", 448, 28, "#e9edf6", "center");
  // trim + LED strip background
  R(0, 50, W, 9, "#07080c"); R(0, 58, W, 1, "#3a4260");
  // zones
  for (const z of ZONES) {
    if (z.rug) { R(z.x, z.y, z.w, z.h, z.rug); R(z.x, z.y, z.w, 1, shade(z.rug, 18)); }
    if (z.tiles) for (let ty = z.y + 1; ty < z.y + z.h; ty += 6) for (let tx = z.x + ((ty - z.y) / 6 % 2 ? 6 : 0); tx < z.x + z.w; tx += 12) R(tx, ty, Math.min(6, z.x + z.w - tx), Math.min(6, z.y + z.h - ty), z.tiles);
    if (z.glass) { R(z.x, z.y, z.w, 1, "#9fc3e6"); R(z.x, z.y, 1, z.h, "#9fc3e6"); R(z.x + z.w - 1, z.y, 1, z.h, "#9fc3e6"); R(z.x, z.y + z.h - 1, z.w, 1, "#9fc3e6"); const dx = z.doorX != null ? z.doorX - 9 : z.door === "top" ? z.x + z.w - 22 : z.x + 30; if (z.door === "top") R(dx, z.y, 18, 1, z.rug); else R(dx, z.y + z.h - 1, z.doorX != null ? 18 : 22, 1, z.rug); }
    if (z.label) { const w = tw(z.label.toUpperCase()) + 8; R(z.x + 3, z.y + 3, w, 11, "#0e1220"); T(z.label.toUpperCase(), z.x + 7, z.y + 5, "#c9d1e4"); }
  }
  // data desk racks
  for (let i = 0; i < 2; i++) { const rx = 400 + i * 18, ry = 80; R(rx, ry, 14, 40, "#141824"); R(rx + 1, ry + 1, 12, 38, "#1e2433"); for (let k = 0; k < 6; k++) R(rx + 2, ry + 3 + k * 6, 10, 4, "#2a3245"); }
  // validator kiosk
  R(346, 122, 26, 6, "#565f78"); R(348, 128, 22, 4, "#3e465c");
  // pantry, under the skyline windows: a window bar with stools, a kitchenette, a sofa
  R(44, 72, 48, 4, "#b07a4a"); R(44, 76, 48, 2, "#6e4529"); R(46, 72, 44, 1, "#d39a64");
  for (const sx of [52, 68, 84]) { R(sx - 3, 86, 7, 2, "#c9ced8"); R(sx - 1, 88, 2, 5, "#7d88a6"); R(sx - 2, 93, 5, 1, "#7d88a6"); }
  R(8, 82, 12, 24, "#dfe4ee"); R(8, 93, 12, 1, "#aab2c4"); R(18, 85, 1, 5, "#7d88a6"); R(18, 96, 1, 7, "#7d88a6");
  R(22, 98, 18, 8, "#6b7286"); R(22, 96, 18, 2, "#cfd5e2");
  R(23, 87, 8, 9, "#1d2130"); R(25, 89, 4, 2, "#ff6b4a"); R(26, 93, 2, 3, "#c9ced8");
  R(33, 92, 3, 4, "#e9edf6"); R(37, 92, 2, 4, "#ffc857");
  R(47, 108, 4, 13, "#9a4440"); R(87, 108, 4, 13, "#9a4440"); R(51, 108, 36, 6, "#b5524e"); R(51, 114, 36, 6, "#d0625d"); R(51, 120, 36, 1, "#7a3532");
  R(58, 124, 22, 4, "#a0693f"); R(60, 128, 18, 1, "#6e4529"); R(62, 122, 3, 2, "#e9edf6"); R(73, 122, 3, 2, "#ffc857");
  // second pantry, under the CIO room: a vending machine, a water cooler, a round table
  R(72, 302, 16, 30, "#3a4a6a"); R(74, 305, 12, 18, "#9fd3ff"); for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) R(75 + j * 6, 306 + k * 6, 4, 4, ["#ff6b4a", "#ffc857", "#3fd18b"][(k + j) % 3]); R(74, 325, 12, 3, "#1d2130");
  R(58, 318, 8, 14, "#dfe4ee"); R(59, 312, 6, 6, "#7fc4f0"); R(61, 324, 1, 2, "#7d88a6");
  R(22, 344, 30, 5, "#a0693f"); R(22, 349, 30, 1, "#6e4529"); R(35, 350, 4, 8, "#6e4529"); R(30, 358, 14, 1, "#4f321d");
  R(30, 342, 3, 2, "#e9edf6"); R(42, 342, 3, 2, "#ffc857");
  // research room: the Alpha picks whiteboard on the left wall
  R(104, 310, 56, 30, "#c9ced8"); R(106, 312, 52, 26, "#f7f8fb"); T("ALPHA", 132, 312, "#4a7fb5", "center");
  R(112, 340, 2, 8, "#7d88a6"); R(150, 340, 2, 8, "#7d88a6");
  // meeting room: the wall screen's frame (its content is drawn live)
  R(362, 297, 84, 22, "#0b0d14");

  const plant = (x, y) => { R(x - 3, y, 7, 6, "#b4643c"); R(x - 4, y - 7, 9, 7, "#3f8f4f"); R(x - 2, y - 10, 5, 4, "#4fae60"); R(x - 1, y - 6, 1, 3, "#2c6b3a"); };
  plant(318, 140); plant(8, 140); plant(14, 126); plant(42, 126); plant(86, 362); plant(14, 318); plant(344, 318); plant(464, 318);
  // scoreboard
  R(421, 235, 50, 22, "#e9edf6"); R(423, 237, 46, 18, "#f7f8fb"); T("SCORES", 446, 238, "#5b4fc4", "center");
  g = C;
}

/* ----- per-frame drawing ----- */
function drawDesk(x, y, on, seed) {
  R(x - 6, y - 17, 12, 10, "#2c3040"); // chair back
  return () => {
    R(x - 12, y - 6, 30, 3, "#a87148"); R(x - 12, y - 3, 30, 5, "#7d5232"); R(x - 11, y + 2, 2, 3, "#4f321d"); R(x + 15, y + 2, 2, 3, "#4f321d");
    R(x + 6, y - 18, 12, 10, "#0f1118"); R(x + 7, y - 17, 10, 8, on ? "#0d1f2a" : "#151a24"); R(x + 11, y - 8, 2, 2, "#0f1118");
    if (on) for (let i = 0; i < 4; i++) { const h = 1 + ((seed + i * 7 + (tick >> 3)) % 5), up = ((seed >> i) + (tick >> 4)) & 1; R(x + 8 + i * 2, y - 11 - h, 1, h, up ? "#3fd18b" : "#ff6b6b"); }
    R(x - 5, y - 6, 8, 1, "#2a2d38");
    R(x - 10, y - 8, 3, 2, "#e9edf6");
  };
}
function drawWallScreen() {
  R(158, 5, 164, 39, "#08131d");
  const reg = M.regime;
  T("MARKET REGIME", 162, 7, "#5f7a99");
  if (reg) {
    const col = reg.label === "RISK_OFF" ? "#ff6b6b" : reg.label === "RISK_ON" ? "#3fd18b" : "#ffc857";
    T(reg.label.replace("_", " "), 162, 16, col); T(reg.score.toFixed(2), 250, 16, "#c9d1e4", "right");
    const h = reg.history, lo = Math.min(...h), hi = Math.max(...h);
    for (let i = 1; i < h.length; i++) {
      const x0 = 258 + (i - 1) * 60 / (h.length - 1), y0 = 26 - (h[i - 1] - lo) / (hi - lo || 1) * 18;
      const y1 = 26 - (h[i] - lo) / (hi - lo || 1) * 18;
      R(x0, Math.min(y0, y1), 2, Math.abs(y1 - y0) + 1, col);
    }
  }
  const macro = M.macro.filter(m => m.unit !== "k").slice(0, 4);
  const phase = Math.floor(tick / 240) % Math.max(1, Math.ceil(macro.length / 2));
  macro.slice(phase * 2, phase * 2 + 2).forEach((m, i) => {
    const d = m.value - m.prev, col = d > 0 ? "#3fd18b" : d < 0 ? "#ff6b6b" : "#93a0bd";
    T(m.label.toUpperCase(), 162 + i * 80, 29, "#5f7a99");
    T(fmt(m.value, 2) + (m.unit === "%" ? "%" : ""), 162 + i * 80, 36, col);
  });
}
let ledText = "", ledW = 0;
function buildLed() {
  ledText = M.tape.map(t => `${t.label.toUpperCase()} ${fmt(t.last, t.last < 10 ? 4 : 2)} ${t.d1 >= 0 ? "+" : "-"}${Math.abs(t.d1 * 100).toFixed(2)}%`).join("   •   ") + "   •   ";
  ledW = tw(ledText);
}
function drawLed() {
  R(0, 50, W, 8, "#07080c");
  if (!ledW) return;
  const off = -((tick * 0.5) % ledW);
  g.save(); g.beginPath(); g.rect(0, 50, W, 8); g.clip();
  for (let base = off; base < W; base += ledW) {
    let x = base;
    for (const t of M.tape) {
      const s = `${t.label.toUpperCase()} ${fmt(t.last, t.last < 10 ? 4 : 2)} `, d = `${t.d1 >= 0 ? "+" : "-"}${Math.abs(t.d1 * 100).toFixed(2)}%   •   `;
      T(s, x, 50, "#ffc857"); x += tw(s); T(d, x, 50, t.d1 >= 0 ? "#3fd18b" : "#ff6b6b"); x += tw(d);
    }
  }
  g.restore();
}
// The research room's whiteboard cycles through the Alpha stocks the fund holds this cycle.
const BOARD = {kind: "board", id: "board:picks", x: 132, y: 348, nick: "Alpha picks", title: "Alpha picks", name: "Alpha picks"};
function drawScreenBoard() {
  if (!PICKS.length) { T("NONE", 132, 324, "#8b92a8", "center"); return; }
  const k = Math.floor(tick / 240) % Math.ceil(PICKS.length / 2);
  PICKS.slice(k * 2, k * 2 + 2).forEach((p, i) => T(p.ticker.replace(/\.(HK|SI)$/, ""), 132, 321 + i * 8, i ? "#4a5578" : "#1d2233", "center"));
  if (hover === BOARD || selected === BOARD) { R(103, 309, 58, 1, "#ffc857"); R(103, 340, 58, 1, "#ffc857"); R(103, 309, 1, 32, "#ffc857"); R(160, 309, 1, 32, "#ffc857"); }
}
let meetingOn = false;
const TILTS = Object.keys(F.book.targets || {}).map(k => [k, ((F.book.targets[k] || 0) - (F.book.p0[k] || 0)) * 100]).filter(t => Math.abs(t[1]) >= 0.05).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
const SLIDES = [
  SPLIT && [heldOff() ? "TARGET" : "SPLIT", `${Math.round(SPLIT.core * 100)}/${Math.round(SPLIT.tactical * 100)}/${Math.round(SPLIT.alpha * 100)}`, "#e9edf6"],
  heldOff() && ["HELD", `${Math.round(HELD.core * 100)}/${Math.round(HELD.tactical * 100)}/${Math.round(HELD.alpha * 100)}`, "#e9edf6"],
  ...(TILTS.length ? TILTS.slice(0, 3).map(([k, v]) => [fundShort(k).length <= 13 ? fundShort(k).toUpperCase() : k, `TILT ${v > 0 ? "+" : "-"}${Math.abs(v).toFixed(1)} PTS`, v > 0 ? "#3fd18b" : "#ff6b6b"]) : [["CORE TILT", "NONE", "#93a0bd"]]),
  ["TACTICAL", plural(TAC.length, "ETF").toUpperCase(), "#ffc857"],
  ["ALPHA", plural(PICKS.length, "STOCK").toUpperCase(), "#ffc857"],
].filter(Boolean);
function drawMeetingScreen() {
  if (!meetingOn) { R(364, 299, 80, 18, "#141a2a"); T("MEETING ROOM", 404, 304, "#4a5578", "center"); return; }
  R(364, 299, 80, 18, "#08131d");
  const [head, line, col] = SLIDES[Math.floor(tick / 110) % SLIDES.length];
  T(head, 404, 299, "#5f7a99", "center"); T(line, 404, 308, col, "center");
}
// The scoreboard: how many desks have a graded record this season.
const GRADED = Object.values(SD.agents || {}).filter(a => (a.grades || []).length).length;
function drawScoreboard() { R(424, 246, 44, 8, "#f7f8fb"); T(GRADED ? `${GRADED} GRADED` : "PENDING", 446, 247, "#8b92a8", "center"); }
const DATE_TAG = (() => { const [dd, mm] = shortDate(F.run.as_of).toUpperCase().split(" "); return `${dd} ${mm}`; })();
function drawClockLamp() {
  R(332, 8, 40, 22, "#0b0d14"); R(334, 10, 36, 18, "#141a2a");
  const s = tw(DATE_TAG) <= 34 ? DATE_TAG : DATE_TAG.split(" ")[0];
  T(s, 352, 14, "#ffc857", "center");
  T(weekday(F.run.as_of).toUpperCase(), 352, 32, "#5f6b88", "center");
  const on = lamp && (tick >> 4) % 2 === 0;
  R(384, 14, 12, 10, on ? "#ff4d4d" : "#4a2020"); R(382, 24, 16, 3, "#2b2f3d");
  if (on) { g.fillStyle = "rgba(255,77,77,.18)"; g.fillRect(376, 6, 28, 26); }
  T("STRESS", 390, 32, lamp ? "#ff6b6b" : "#5f6b88", "center");
  // data rack LEDs
  for (let i = 0; i < 2; i++) for (let k = 0; k < 6; k++) { const on2 = ((hash("r" + i + k) + (tick >> 2)) % 7) < 3; R(400 + i * 18 + 9, 84 + k * 6, 2, 1, on2 ? "#57f2a1" : "#1d3b30"); }
}
function drawBubble(ent, b) {
  const text = b.text === "…" ? ".".repeat(1 + ((tick >> 4) % 3)) : b.text;
  const w = Math.max(14, tw(text) + 8), h = 12;
  const head = ent.kind === "bot" ? ent.y - 20 : ent.y - 21;
  let x = Math.round(ent.x - w / 2), y = Math.round(head - 14 - (b.row ? 11 : 0));
  x = Math.max(2, Math.min(W - w - 2, x)); y = Math.max(60, y);
  const border = ent.kind === "bot" ? BOT[ent.bot].led : "#2b2f3d";
  R(x, y, w, h, border); R(x + 1, y + 1, w - 2, h - 2, "#fbfaf5");
  R(Math.round(ent.x) - 1, y + h, 3, 1, border); R(Math.round(ent.x), y + h + 1, 1, 1 + (b.row ? 10 : 0), border);
  T(text, x + 4, y + 2, "#1d2233");
}
function step(dt) {
  clock += dt;
  while (fired < script.length && script[fired].at <= clock) script[fired++].fn();
  for (const [e, b] of bubbles) if (b.until < clock) bubbles.delete(e);
  for (const p of [...people, ...Object.values(bots)]) {
    if (!p.path.length) continue;
    const [tx, ty] = p.path[0], dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), v = 62 * dt;
    if (d <= v) { p.x = tx; p.y = ty; p.path.shift(); if (!p.path.length && p.onArrive) { const f = p.onArrive; p.onArrive = null; f(); } }
    else { p.x += dx / d * v; p.y += dy / d * v; }
  }
  for (let i = papers.length - 1; i >= 0; i--) { const pp = papers[i]; if (clock - pp.t0 > pp.dur) { papers.splice(i, 1); pp.onLand && pp.onLand(); } }
  if (clock >= TOTAL) reset();
}
function render() {
  g = C;
  C.drawImage(bg, 0, 0);
  drawWallScreen(); drawLed(); drawClockLamp(); drawScreenBoard(); drawMeetingScreen(); drawScoreboard();
  const items = [];
  const deskFor = p => p.kind !== "bot" && (deskOrder[p.desk] || p.hasDesk || p.id === "risk_manager" || p.id === "owner" || p.id === "cio");
  for (const p of people) if (deskFor(p)) {
    const atDesk = p.seated && !p.path.length;
    const front = drawDesk(p.hx, p.hy, atDesk && (p.thinking || p.id === "owner" || (tick >> 6) % 3 !== 0), hash(p.id) & 63);
    items.push({y: p.hy + 0.5, f: front});
  }
  // the research room's long table: chairs behind the far-side seats and Asia's, then the
  // table with a laptop per seat, then the chairs of the near-side seats (backs to us)
  {
    const {x: tx, w: twd, seats, end} = TABLE;
    for (const x of seats) R(x - 6, 323, 12, 10, "#2c3040");
    R(end[0] - 6, end[1] - 17, 12, 10, "#2c3040");
    items.push({y: 340.5, f: () => {
      R(tx, 335, twd, 13, "#a87148"); R(tx, 335, twd, 1, "#c48a5c"); R(tx, 348, twd, 3, "#7d5232");
      R(tx + 2, 351, 2, 3, "#4f321d"); R(tx + twd - 4, 351, 2, 3, "#4f321d");
      for (const x of seats) {
        R(x - 4, 334, 9, 5, "#9aa3b5"); R(x, 336, 1, 1, "#e9edf6");
        R(x - 4, 341, 9, 6, "#0f1118"); R(x - 3, 342, 7, 4, "#0d1f2a");
        for (let i = 0; i < 3; i++) { const h = 1 + ((hash("p" + x) + i * 5 + (tick >> 4)) % 3); R(x - 2 + i * 2, 346 - h, 1, h, (i + (tick >> 5)) & 1 ? "#3fd18b" : "#ff6b6b"); }
      }
      R(tx + twd - 10, 338, 7, 6, "#0f1118"); R(tx + twd - 9, 339, 5, 4, "#0d1f2a");
    }});
    for (const x of seats) items.push({y: 366.6, f: () => { R(x - 5, 358, 10, 5, "#2c3040"); R(x - 5, 363, 10, 1, "#1d2130"); }});
  }
  // the meeting room's table: chairs behind the far side and at both ends, the table, then the
  // chairs of the near side (backs to us)
  {
    const {x: mx, w: mw} = MEET.table;
    for (const x of MEET.top) R(x - 6, 323, 12, 10, "#3a3f55");
    for (const x of MEET.ends) R(x - 6, 335, 12, 10, "#3a3f55");
    items.push({y: 340.5, f: () => {
      R(mx + 4, 334, mw - 8, 1, "#e0c08a"); R(mx + 1, 335, mw - 2, 2, "#c8a16a"); R(mx, 337, mw, 9, "#c8a16a"); R(mx + 1, 346, mw - 2, 2, "#c8a16a"); R(mx + 4, 348, mw - 8, 3, "#8f6a3e"); R(mx + 1, 348, 3, 1, "#8f6a3e"); R(mx + mw - 4, 348, 3, 1, "#8f6a3e");
      R(mx + 6, 351, 2, 3, "#5b3a22"); R(mx + mw - 8, 351, 2, 3, "#5b3a22");
      if (meetingOn) for (const x of MEET.top) { R(x - 3, 338, 6, 4, "#f4f1e6"); R(x - 2, 339, 4, 1, "#9aa3b5"); }
      R(mx + mw / 2 - 3, 342, 6, 2, "#2b2f3d");
    }});
    for (const x of MEET.top) items.push({y: 366.6, f: () => { R(x - 5, 358, 10, 5, "#3a3f55"); R(x - 5, 363, 10, 1, "#1d2130"); }});
  }
  // compliance + data bot desks
  for (const k of ["compliance", "data"]) { const b = bots[k]; items.push({y: b.hy + 0.5, f: () => { R(b.hx - 12, b.hy - 6, 26, 3, "#8a8f9e"); R(b.hx - 12, b.hy - 3, 26, 5, "#5b6070"); }}); }
  for (const p of people) {
    const moving = p.path.length > 0, blink = ((tick + (hash(p.id) & 255)) % 220) < 6;
    const st = {frame: moving ? 1 + ((tick >> 3) & 1) : 0, bob: moving && (tick >> 3) & 1, typing: p.thinking && !moving ? 1 + ((tick >> 2) & 1) : 0, talk: bubbles.has(p) && (tick >> 3) & 1, blink, carry: p.carry, back: p.back && !moving};
    items.push({y: p.y, f: () => drawPerson(p.L, p.x, p.y, st), p});
  }
  for (const f of futures) {
    if (f.desk) items.push({y: f.hy + 0.5, f: drawDesk(f.hx, f.hy, false, 0)});
    items.push({y: f.y, f: () => { GHOST = f === hover || f === selected ? "#5d6f9c" : "#3f4c6e"; drawPerson(f.L, f.x, f.y, {back: f.back}); GHOST = null; }, p: f});
  }
  for (const b of Object.values(bots)) {
    const st = {led: (tick >> 4) % 2 === 0, talk: bubbles.has(b) && (tick >> 3) & 1, blink: ((tick + (hash(b.id) & 255)) % 260) < 6};
    items.push({y: b.y, f: () => drawBot(b.bot, b.x, b.y, st), p: b});
  }
  items.sort((a, b) => a.y - b.y).forEach(it => it.f());
  // open seat signs
  const sign = (x, text, col) => { const s = text.toUpperCase(), w = tw(s) + 6; R(x - w / 2, 225, w, 10, "#0e1220"); T(s, x - w / 2 + 3, 226, col); };
  for (const f of futures) if (f.sign) sign(f.x, f.sign, "#7d88a6");
  for (const p of people) if (SIGNS[p.id]) sign(p.hx, SIGNS[p.id], "#c9d1e4");
  const si = curStage();
  if (STAGES[si].name === "After hours") { const a = Math.min(0.45, (clock - STAGES[si].t0) / 3 * 0.45); g.fillStyle = `rgba(4,6,16,${a})`; g.fillRect(0, 59, W, H - 59); }
  // papers
  for (const pp of papers) {
    const f = Math.min(1, (clock - pp.t0) / pp.dur), x = pp.x0 + (pp.x1 - pp.x0) * f, y = pp.y0 + (pp.y1 - pp.y0) * f - Math.sin(f * Math.PI) * 22;
    R(x - 2, y - 2, 5, 4, "#f4f1e6"); R(x - 1, y - 1, 3, 1, "#9aa3b5");
  }
  // selection marker + hover name
  for (const ent of [selected, hover]) {
    if (!ent) continue;
    const top = ent.kind === "board" ? 310 : ent.y - (ent.kind === "bot" ? 22 : 24);
    if (ent === selected) { const by = top - 4 + ((tick >> 4) & 1); R(ent.x - 2, by, 5, 1, "#ffc857"); R(ent.x - 1, by + 1, 3, 1, "#ffc857"); R(ent.x, by + 2, 1, 1, "#ffc857"); }
    if (!bubbles.has(ent)) { const s = (ent.kind === "future" ? ent.label : who(ent)).toUpperCase(), w = tw(s) + 6; R(ent.x - w / 2, ent.y + 2, w, 10, "#0e1220"); T(s, ent.x - w / 2 + 3, ent.y + 3, "#ffc857"); }
  }
  for (const [e, b] of bubbles) drawBubble(e, b);
  if (!playing) { R(0, 59, W, 11, "rgba(0,0,0,.55)"); T("PAUSED", W / 2, 61, "#ffc857", "center"); }
}


/* ----- HUD ----- */
$("#pips").innerHTML = STAGES.map(s => `<span class="pip" title="${esc(s.name)}"></span>`).join("");
let lastStage = -1;
function hud() {
  const si = curStage();
  if (si !== lastStage) {
    lastStage = si; $("#stageName").textContent = STAGES[si].name;
    [...$("#pips").children].forEach((p, i) => p.className = "pip" + (i < si ? " done" : i === si ? " on" : ""));
  }
}
$("#clock").textContent = sgDate(F.run.as_of);
$("#play").onclick = () => { playing = !playing; $("#play").textContent = playing ? "❚❚" : "▶"; $("#play").setAttribute("aria-label", playing ? "Pause" : "Play"); };
$("#restart").onclick = () => { logs.length = 0; reset(); if (!selected) renderInspector(); };
document.querySelectorAll("[data-speed]").forEach(b => b.onclick = () => { speed = +b.dataset.speed; document.querySelectorAll("[data-speed]").forEach(x => x.setAttribute("aria-pressed", x === b)); });

/* ----- picking ----- */
function pick(ev) {
  const r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) * W / r.width, y = (ev.clientY - r.top) * H / r.height;
  if (PICKS.length && x > 103 && x < 161 && y > 309 && y < 341) return BOARD;
  let best = null, bd = 1e9;
  for (const e of [...people, ...Object.values(bots), ...futures]) {
    if (x > e.x - 8 && x < e.x + 8 && y > e.y - 24 && y < e.y + 3) { const d = Math.abs(e.y - 10 - y); if (d < bd) { bd = d; best = e; } }
  }
  return best;
}
cv.addEventListener("mousemove", e => { hover = pick(e); cv.style.cursor = hover ? "pointer" : "default"; });
cv.addEventListener("mouseleave", () => hover = null);
cv.addEventListener("click", e => select(pick(e)));

/* ----- portraits ----- */
function portrait(ent, canvas) {
  const pc = canvas.getContext("2d"); pc.clearRect(0, 0, canvas.width, canvas.height);
  const prev = g; g = pc;
  if (ent.kind === "board") { R(1, 3, 14, 10, "#c9ced8"); R(2, 4, 12, 8, "#f7f8fb"); [10, 8, 6].forEach((w, k) => R(3, 5 + k * 2, w, 1, k ? "#9aa3b5" : "#3fd18b")); R(4, 13, 1, 2, "#7d88a6"); R(11, 13, 1, 2, "#7d88a6"); }
  else if (ent.kind === "bot") drawBot(ent.bot, 8, 21, {led: true});
  else { GHOST = ent.kind === "future" ? "#5d6f9c" : null; drawPerson(ent.L, 8, 22, {}); GHOST = null; }
  g = prev;
}
function mkPortrait(ent) { const c = document.createElement("canvas"); c.width = 16; c.height = 16; portrait(ent, c); return c; }


/* ----- inspector ----- */
const BOT_TEXT = {
  data: "Code, not an AI. It checks that prices and economic data are fresh, pins the date every agent sees, and builds each agent its packet of facts.",
  validator: "Code. Every number an agent cites must match a fact in its packet; an answer that fails is rejected and asked again.",
  compliance: "Code. It tests the proposal against fixed limits: how far the fund may stray from its policy, by region, currency and risk.",
  scorekeeper: "Code. It grades every call once its horizon has passed and keeps each desk's report card.",
};
const DATA_KINDS = ["Closing prices and total returns of listed funds and stocks", "Exchange rates to the Singapore dollar", "Official economic statistics, each with the date it was published", "Companies' filings and reported results", "News headlines and official releases"];
const CAUTION = `<div class="say caution"><span class="lbl">Not a recommendation</span>What the fund's agents chose for a paper book. It is not advice to buy or sell any security and says nothing reliable about future returns.</div>`;
const heldHtml = h => h && h.return != null ? `<span class="num ${h.return > 0 ? "up" : h.return < 0 ? "down" : "flat"}">${pct(h.return, 1)}</span> <span class="faint">held ${esc(shortDate(h.from))} to ${esc(shortDate(h.to))}</span>` : `<span class="faint">not priced yet</span>`;
function viewsHtml(a) {
  const v = a.views || [];
  if (!v.length) return "";
  // Some desks score a few funds and rank a wider list: a ranked item has no score, so it is
  // listed by its place, never drawn as a score of 0.
  const scored = v.filter(x => x.score != null), ranked = v.filter(x => x.score == null).sort((x, y) => (x.rank ?? 99) - (y.rank ?? 99));
  const rankTitle = APP.rankTitle || (() => "Ranking");
  const rankHtml = ranked.length ? `<h4>${esc(rankTitle(ranked[0].item, ranked[0].group))}</h4><ol class="ranks">${ranked.map(x => `<li>${itemHtml(x.item, {noRank: true})}<span class="conv ${esc(x.conviction)}" title="${esc(x.conviction)} conviction"></span></li>`).join("")}</ol>` : "";
  if (!scored.length) return rankHtml;
  const up = cssVar("--s1"), down = cssVar("--s2");
  return `<h4>Scores (−2 to +2)</h4><div class="views">${scored.map(x => {
    const s = x.score || 0, w = Math.abs(s) / 2 * 50;
    return `<div class="vrow" title="${esc(x.risk || "")}"><span class="it">${itemHtml(x.item)}<span class="conv ${esc(x.conviction)}" title="${esc(x.conviction)} conviction"></span></span>
      <span class="scale"><i style="left:${s >= 0 ? 50 : 50 - w}%;width:${w}%;background:${s >= 0 ? up : down}"></i></span><span class="sc">${signed(s)}</span></div>`;
  }).join("")}</div><p class="faint" style="font-size:12px;margin:8px 0 0">Dot: <span class="conv low"></span> low <span class="conv medium"></span> medium <span class="conv high"></span> high conviction. Hover a row for the risk it named.</p>${rankHtml}`;
}
function memoHtml(a) {
  if (!a.memo) return "";
  const paras = a.memo.split(/\n{2,}/).map(p => `<p>${esc(p)}</p>`).join("");
  return `<details open><summary>What it was thinking</summary><div class="in">${paras}</div></details>`;
}
function marketsHtml(a) {
  if (!(a.markets || []).length) return "";
  return `<h4>Market calls</h4><table class="ev mk">${a.markets.map(m => `<tr><td><b>${esc(m.market)}</b></td><td>valuation ${esc(m.valuation || "–")}<br>earnings ${esc(m.earnings || "–")}</td><td>${esc(m.catalyst || "")}${m.catalyst_date ? ` <span class="faint">${esc(shortDate(m.catalyst_date))}</span>` : ""}</td></tr>`).join("")}</table>`;
}
function tacticalHtml() {
  if (!TAC.length) return `<p class="faint">No Tactical ETFs this cycle.</p>`;
  return `<ol class="stocks">${TAC.map(r => `<li><span class="tk">${fundHtml(r.ticker)}</span> <span class="num">${(r.weight * 100).toFixed(1)}%</span><span class="mk">${esc(r.kind || "")}</span>${r.reason ? `<p class="th">${esc(r.reason)}</p>` : ""}<p class="th">${heldHtml(r.held)}</p></li>`).join("")}</ol>`;
}
function picksHtml(full) {
  if (!PICKS.length) return `<p class="faint">No Alpha stocks this cycle.</p>`;
  return `<ol class="stocks">${PICKS.map(p => `<li><span class="tk">${stockHtml(p.ticker, p.name)}</span> <span class="num">${(p.weight * 100).toFixed(1)}%</span>${p.reason ? `<p class="th">${esc(p.reason)}</p>` : ""}
    ${full ? (p.files || []).map(f => `<p class="th"><b>${esc(who(APP.cast(f.agent)))}</b>, score ${signed(f.score)}: ${esc(f.thesis)}</p>`).join("") : ""}
    ${full && (p.votes || []).length ? `<p class="th">Style votes: ${p.votes.map(v => `${esc(who(APP.cast(v.agent)))} ${signed(v.score)}`).join(" · ")}</p>` : ""}
    <p class="th">${heldHtml(p.held)}</p></li>`).join("")}</ol>`;
}
function reportCard(id) {
  const r = (SD.agents || {})[id];
  if (!r) return "";
  const rows = [];
  if (r.answers) rows.push(`<dt>Answers</dt><dd>${r.valid} of ${r.answers} passed the checks</dd>`);
  if (r.files) rows.push(`<dt>Company files</dt><dd>${r.files} companies</dd>`);
  const grades = (r.grades || []).map(g => `<tr><td>${esc(g.horizon)}</td><td>${g.hit_rate != null ? Math.round(g.hit_rate * 100) + "%" : "–"}</td><td>${g.rank_ic != null ? signed(+g.rank_ic.toFixed(2)) : "–"}</td><td>${g.calls}</td></tr>`).join("");
  return `<h4>Report card · ${esc(F.season.title)}</h4>${rows.length ? `<dl class="kv">${rows.join("")}</dl>` : ""}
    ${grades ? `<table class="ev grades"><tr><td class="faint">horizon</td><td class="faint">hit rate</td><td class="faint">rank IC</td><td class="faint">calls</td></tr>${grades}</table><p class="faint" style="font-size:12px;margin:6px 0 0">Hit rate: share of calls that pointed the right way. Rank IC: how well its order matched what happened next, from −1 to +1; around 0 means no skill.</p>`
      : `<p class="faint" style="margin:0">Not graded yet: a call is graded once its horizon has passed.</p>`}`;
}
function renderInspector() {
  const box = $("#inspector");
  if (!selected) {
    box.innerHTML = `<div class="insp-head"><div><h3>Floor log</h3><p>${esc(STAGES[curStage()].name)} · ${esc(F.season.title)}, cycle of ${esc(sgDate(F.run.as_of))}</p></div></div>
      <div class="insp-body"><ul class="log">${logs.map((l, i) => `<li class="${l.kind}${i === 0 ? " fresh" : ""}"><time>${esc(l.time)}</time><span>${l.text}</span></li>`).join("") || `<li class="sys"><time></time><span>Waiting for the cycle to start…</span></li>`}</ul></div>`;
    return;
  }
  const {sub, body} = entityView(selected);
  const e = selected;
  box.innerHTML = `<div class="insp-head"><canvas width="16" height="16"></canvas><div><h3>${esc(who(e))}</h3><p>${esc(sub)}</p></div><button aria-label="Back to the floor log">×</button></div><div class="insp-body">${body}</div>`;
  portrait(e, $("canvas", box));
  $("button", box).onclick = () => select(null);
}
// What the inspector (and the Agents page's profile) says about one person, bot or board.
function entityView(e) {
  let body = "", sub = "";
  const role = e.role ? `<div class="say">${esc(e.role)}</div>` : "";
  if (e.kind === "future") {
    sub = "not built yet";
    body = `<div class="say">${esc(e.text)}</div><p class="faint" style="margin:0">The floor only shows agents that exist in the fund's records, so this seat stays empty until the agent is built and has run.</p>`;
  } else if (e.kind === "bot") {
    sub = `${e.name} · code, not an agent`;
    body = `<div class="say">${esc(BOT_TEXT[e.bot])}</div>`;
    if (e.bot === "data") body += `<h4>What it reads</h4><ul class="plain">${DATA_KINDS.map(d => `<li>${esc(d)}</li>`).join("")}</ul>`;
    if (e.bot === "validator") body += `<h4>This cycle</h4><table class="ev">${F.agents.map(a => `<tr><td>${esc(who(a))}</td><td class="${a.valid ? "up" : "down"}">${a.valid ? "valid" : "rejected"}</td></tr>`).join("")}</table>`;
    if (e.bot === "compliance") { const c = F.checks || {}; body += `<dl class="kv"><dt>Result</dt><dd>${esc((c.compliance || "–").toUpperCase())}</dd><dt>Breaches</dt><dd>${c.breaches ?? 0}</dd><dt title="1 = moves like the policy mix">Beta to the policy</dt><dd class="num">${c.beta ?? "–"} <span class="faint">(1 = moves like the policy mix)</span></dd><dt>Volatility</dt><dd class="num">${c.volatility != null ? (c.volatility * 100).toFixed(1) + "% a year" : "–"}</dd></dl>`; }
    if (e.bot === "scorekeeper") {
      const rows = Object.entries(SD.agents || {}).filter(([, r]) => (r.grades || []).length).map(([id, r]) => {
        const g = [...r.grades].sort((x, y) => y.calls - x.calls)[0];
        return `<tr><td>${esc(who(APP.cast(id)))}</td><td>${g.hit_rate != null ? Math.round(g.hit_rate * 100) + "%" : "–"}</td><td>${esc(g.horizon)}</td></tr>`;
      }).join("");
      body += rows ? `<h4>Hit rates this season</h4><table class="ev">${rows}</table><p class="faint" style="font-size:12px">Open the Agents page for every desk's full report card.</p>` : `<p class="faint">No calls graded yet this season.</p>`;
    }
  } else if (e.kind === "board") {
    sub = `The Alpha sleeve · cycle of ${sgDate(F.run.as_of)}`;
    body = `<p class="faint" style="margin:0 0 12px">The stocks ${esc(pm ? who(pm) : "the portfolio manager")} put in the Alpha sleeve, with the researchers' files and the style experts' votes behind each one.</p>${picksHtml(true)}${CAUTION}`;
  } else if (e.kind === "staff") {
    sub = APP.namesOn() ? e.title : "";
    body = role + (e.absent ? `<p class="faint" style="margin:0">No answer from this seat was recorded for this cycle.</p>`
      : `<p class="faint" style="margin:0">Works on its own schedule, outside the weekly meeting, so it doesn't speak in this replay.</p>`);
    const mine = PICKS.filter(p => (p.files || []).some(f => f.agent === e.id) || (p.votes || []).some(v => v.agent === e.id));
    if (mine.length) body += `<h4>Its say on this cycle's Alpha stocks</h4><ol class="stocks">${mine.map(p => {
      const f = (p.files || []).find(x => x.agent === e.id), v = (p.votes || []).find(x => x.agent === e.id);
      return `<li><span class="tk">${stockHtml(p.ticker, p.name)}</span>${f ? `<p class="th">Score ${signed(f.score)}: ${esc(f.thesis)}</p>` : ""}${v ? `<p class="th">Vote ${signed(v.score)}, ${esc(v.conviction || "")} conviction</p>` : ""}</li>`;
    }).join("")}</ol>${CAUTION}`;
    body += reportCard(e.id);
  } else if (e.kind === "owner") {
    sub = "CEO · human";
    body = `<div class="say">The one person behind the fund. ${REHEARSAL ? "In the rehearsal nothing was sent for approval: the books are paper and nothing is traded." : "Every proposal lands on this desk; nothing is traded without a manual yes, and only on a paper account."}</div>`;
  } else {
    const a = e;
    sub = APP.namesOn() ? a.title : "";
    body = `${role}<div class="say"><span class="lbl">Headline</span>${esc(topView(a))}</div>`;
    if (a.id === "portfolio_manager") body += `<h4>Tactical ETFs</h4>${tacticalHtml()}<h4>Alpha stocks</h4>${picksHtml(false)}${CAUTION}`;
    if (a.id === "cio" && SPLIT) body += `<div class="say"><span class="lbl">The split</span>${esc(splitText())}${BK.split_change ? " (changed this cycle)" : ""}${heldOff() ? `. Held after sizing: ${esc(heldText())}` : ""}</div>`;
    if (a.red_team_reply) body += `<div class="say"><span class="lbl">Reply to the red team</span>${esc(a.red_team_reply)}</div>`;
    if (a.worst_scenario) body += `<div class="say caution"><span class="lbl">Worst case it sees</span>${esc(a.worst_scenario)}</div>`;
    body += `<dl class="kv"><dt>Validator</dt><dd class="${a.valid ? "up" : "down"}">${a.valid ? "valid" : "rejected"}</dd>
      ${a.conviction ? `<dt>Conviction</dt><dd>${esc(a.conviction)}</dd>` : ""}
      ${a.changed ? `<dt>Since last cycle</dt><dd>${esc(a.changed)}</dd>` : ""}</dl>
      ${a.main_risk ? `<div class="say"><span class="lbl">Main risk</span>${esc(a.main_risk)}</div>` : ""}
      ${marketsHtml(a)}${viewsHtml(a)}${memoHtml(a)}${reportCard(a.id)}`;
  }
  return {sub, body};
}
function select(ent) { selected = ent; renderInspector(); }


/* ----- brand mark ----- */
(function mark() { const c = $("#mark"), p = c.getContext("2d"), prev = g; g = p; drawPerson(cio ? cio.L : looks("cio", "committee"), 7, 21, {}); g = prev; })();

/* ----- the log panel matches the floor's height (canvas + controls) ----- */
(function matchHeights() {
  const stageEl = document.querySelector(".stage"), insp = $("#inspector");
  const fit = () => insp.style.setProperty("--stage-h", stageEl.offsetHeight + "px");
  if (window.ResizeObserver) new ResizeObserver(fit).observe(stageEl);
  addEventListener("resize", fit);
  fit();
})();

/* ----- loop ----- */
let last = performance.now();
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (APP.page() === "floor" && !document.hidden) {
    if (playing) { step(dt * speed * 0.5); tick++; }
    render(); hud();
  }
  requestAnimationFrame(frame);
}
(document.fonts ? document.fonts.load("8px Silkscreen") : Promise.resolve()).catch(() => {}).then(() => {
  g = C; C.imageSmoothingEnabled = false;
  drawBackground(); buildLed(); reset(); renderInspector();
  if (reduced) { speed = 1; }
  requestAnimationFrame(frame);
});

// What pages.js may ask of the floor.
const everyone = () => [...people, ...Object.values(bots)];
return {
  select(id) { const e = id === BOARD.id ? BOARD : byId(id); if (e) select(e); },
  refresh() { logs.length = 0; reset(); renderInspector(); },
  portrait(id) { const e = id === BOARD.id ? BOARD : byId(id); return e ? mkPortrait(e) : null; },
  // the inspector's content for one id, for the Agents page's profile panel
  view(id) { const e = id === BOARD.id ? BOARD : byId(id); return e ? {...entityView(e), name: who(e)} : null; },
  bots: () => Object.values(bots), owner: () => owner, has: id => !!byId(id), everyone,
};
};
