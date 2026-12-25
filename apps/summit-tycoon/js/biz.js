// ---------- business: a rival resort competing for skiers, and village land you can sell ----------
const RIVALS = ["Silverhorn", "Bear Basin", "Cold Creek", "Glacier Peak", "Ptarmigan Bowl", "Iron Ridge"];
BT.chalet = { name: "Chalet Plot", icon: "🏡", size: 34, cost: -600000, up: 0, hrs: 6, info: "Sell land to a developer: $600k now and +$1.5k/day in property tax; the owners and renters ski here every day. Up to 4 plots, within 400 m of the lodge." };
const CHALET_MAX = 4, CHALET_R = 400;
INCOME.push("events", "property");

function ensureRival() {
  if (!G || G.sandbox || G.rival) return;
  const base = G.scen ? { first: 2.0, shoe: 2.4, family: 2.6, thin: 2.2, steep: 2.8, grand: 2.6 }[G.scen.id] || 2.4 : 2.4;
  G.rival = { name: RIVALS[G.seed % RIVALS.length], rep: base, base, price: 54, pricePlus: 0, push: 0, news: [], lastNews: 0 };
}
// share of the regional market: equal footing = 1.0; ranges about 0.55–1.45
function rivalFactor() {
  const R = G && G.rival; if (!R) return 1;
  const x = (G.rep - R.rep) * 1.25 + ((R.price + R.pricePlus) - G.prices.ticket) / 22 - R.push * 0.6;
  return 0.55 + 0.9 / (1 + Math.exp(-x));
}
function rivalDay() {
  const R = G.rival; if (!R) return;
  const target = Math.min(4.6, R.base + 0.5 * (G.year - 1) + G.day / SEASON_DAYS * 0.5);
  R.rep = clamp(R.rep + (target - R.rep) * 0.03 + rnd(-0.03, 0.03), 0.8, 4.9);
  if (R.pricePlus < 0) R.pricePlus = Math.min(0, R.pricePlus + 1); R.push = Math.max(0, R.push - 0.15);
  if (G.day - R.lastNews < 9 || Math.random() > 0.18) return;
  R.lastNews = G.day; const N = [
    [1, () => { R.rep += 0.18; return "opened a new high-speed six-pack"; }],
    [1, () => { R.pricePlus = -12; return "slashed day tickets to $" + (R.price - 12) + " for a week"; }],
    [0.7, () => { R.rep -= 0.25; return "had a chairlift evacuation in the news"; }],
    [1, () => { R.push = 1; return "launched a big TV ad campaign"; }],
    [0.8, () => { R.rep += 0.1; return "got a huge dump of snow"; }],
    [0.6, () => { R.rep -= 0.15; return "is struggling with icy slopes"; }],
  ];
  let r = Math.random() * N.reduce((a, n) => a + n[0], 0), f = N[0][1]; for (const n of N) if ((r -= n[0]) <= 0) { f = n[1]; break; }
  const msg = R.name + " " + f(); R.news.unshift(dateStr(G.day) + ": " + msg); R.news.length = Math.min(R.news.length, 5);
  setTimeout(() => toast("🏔️ Rival: " + msg, "", { label: "Compare", fn: () => openPanel("resort") }), 1500);
}
function rivalHtml() {
  const R = G.rival; if (!R) return "";
  const f = rivalFactor(), share = Math.round((f - 0.55) / 0.9 * 100), you = Math.round(G.rep * 10) / 10;
  return `<h4>Competition</h4><div class="rival"><div class="rv"><small>You</small><b>${starStr(G.rep)}</b><span>$${G.prices.ticket}</span></div><div class="vs">vs</div><div class="rv"><small>${R.name}</small><b>${starStr(R.rep)}</b><span>$${R.price + R.pricePlus}</span></div></div>` +
    `<div class="slider"><div class="l"><span>Your share of local skiers</span><b>${share}%</b></div><div class="pbar2"><i style="width:${share}%"></i></div></div>` +
    `<div class="muted">${share >= 50 ? "You're winning the valley." : you < R.rep ? "They have the better name: improve your rating, or undercut their price." : "Their price is drawing skiers away."}` + (R.push > 0.2 ? " Their ad campaign is pulling people in." : "") + `</div>` +
    (R.news.length ? `<div class="muted" style="margin-top:6px">📰 ${R.news[0]}</div>` : "");
}

// chalets: residents show up every day and pay property tax
function chaletGuests() {
  const n = G.blds.filter(b => b.type === "chalet" && bldReady(b)).length; if (!n || !G.today) return;
  const T = G.today, k = Math.round(n * (isWeekend(G.day) || isHoliday(G.day) ? 70 : 35) * (openKm() > 1 ? 1 : 0));
  for (let i = 0; i < k; i++) T.sched.push({ m: 500 + Math.random() * 120, kind: "pass" }); T.planned += k; T.sched.sort((a, b) => b.m - a.m);
  earn(n * 1500, "property");
}
function chaletReason(x, y) {
  if (G.blds.filter(b => b.type === "chalet").length >= CHALET_MAX) return "All " + CHALET_MAX + " plots are sold";
  const lo = G.blds[0]; if (Math.hypot(x - lo.x, y - lo.y) > CHALET_R) return "Too far from the village (keep within 400 m of the lodge)";
  return "";
}
{ const ok0 = bldOK; bldOK = function (type, x, y) { return ok0(type, x, y) || (type === "chalet" ? chaletReason(x, y) : ""); }; }

// chain into hooks
{ const d0 = demand; demand = function (w, day) { const r = d0(w, day); r.n = Math.round(r.n * rivalFactor()); return r; }; }
{ const s0 = typeof onDayStart === "function" ? onDayStart : null; onDayStart = function () { if (s0) s0(); ensureRival(); chaletGuests(); }; }
{ const a0 = typeof afterDayExtra === "function" ? afterDayExtra : null; afterDayExtra = function (r) { if (a0) a0(r); if (G.rival) rivalDay(); }; }
{ const i0 = typeof issuesHtml === "function" ? issuesHtml : null; issuesHtml = function () { return (i0 ? i0() : "") + rivalHtml(); }; }
