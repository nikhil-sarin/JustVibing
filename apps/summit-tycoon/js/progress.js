// ---------- progression: scenarios with medals, tech unlocks ----------
const MEDAL_KEY = "summit-tycoon-medals";
const MEDAL = ["🥉", "🥈", "🥇"], MEDAL_N = ["Bronze", "Silver", "Gold"];

function seasonProfit() {
  let inc = 0, exp = 0; for (const [k, v] of Object.entries(G.sled)) { if (INCOME.includes(k)) inc += v; else if (k !== "construction") exp -= v; }
  return inc - exp;
}
function seasonVisits() { return G.hist.filter(h => h.y === G.year).reduce((a, h) => a + h.guests, 0); }

// things a scenario can ask for; `f` reads the live value, `best` keeps the high-water mark
const METRIC = {
  guests: { n: "Guests in one day", f: () => G.best.guests, show: v => Math.round(v).toLocaleString() },
  stars: { n: "Reputation", f: () => G.rep, show: v => "★ " + v.toFixed(1) },
  profit: { n: "Operating profit in a season", f: seasonProfit, show: v => fmt$(v) },
  visits: { n: "Visits in a season", f: seasonVisits, show: v => Math.round(v).toLocaleString() },
  km: { n: "Km of trails", f: () => terrainKm().reduce((a, b) => a + b, 0), show: v => v.toFixed(1) + " km" },
  green: { n: "Km of green trails", f: () => terrainKm()[0], show: v => v.toFixed(1) + " km" },
  hard: { n: "Km of black & expert trails", f: () => terrainKm()[2] + terrainKm()[3], show: v => v.toFixed(1) + " km" },
};

const SCENARIOS = [
  { id: "first", n: "First Tracks", i: "🌱", seed: 3, cash: 10e6, seasons: 1,
    d: "A friendly mountain and a healthy budget. Learn the ropes and open your first resort.",
    obj: [["guests", [400, 1200, 2400]], ["stars", [3.2, 4.0, 4.6]]] },
  { id: "shoe", n: "Shoestring", i: "🪙", seed: 77, cash: 3.5e6, seasons: 1,
    d: "The bank lent you just enough for a couple of lifts. Build cheap, price smart, make it pay.",
    obj: [["profit", [1.5e6, 6e6, 15e6]], ["guests", [400, 1000, 2000]]] },
  { id: "family", n: "Family Hill", i: "🧸", seed: 512, cash: 7e6, seasons: 1, demand: 1.1,
    d: "Parents want gentle slopes, ski school and hot chocolate. Lots of first-timers this year.",
    obj: [["green", [3, 6, 10]], ["visits", [25000, 80000, 200000]], ["stars", [3.4, 4.1, 4.6]]] },
  { id: "thin", n: "Thin Snow", i: "🌡️", seed: 901, cash: 9e6, seasons: 1, warm: 3, snow: 0.45,
    d: "A warm, dry winter. Natural snow will be patchy, so snowmaking and high terrain are your lifeline.",
    obj: [["km", [6, 14, 24]], ["stars", [3, 3.8, 4.5]], ["visits", [20000, 70000, 150000]]] },
  { id: "steep", n: "Steep & Deep", i: "⛰️", seed: 2024, cash: 12e6, seasons: 1, snow: 1.5,
    d: "Huge snowfall and serious terrain. Thrill-seekers will come, if you build for them.",
    obj: [["hard", [3, 8, 14]], ["guests", [600, 1500, 2600]], ["stars", [3.4, 4.1, 4.7]]] },
  { id: "grand", n: "Grand Resort", i: "🏨", seed: 31337, cash: 10e6, seasons: 3,
    d: "Three winters to grow a destination resort with hotels, gondolas and a five-star name.",
    obj: [["guests", [1800, 3000, 4200]], ["stars", [4.2, 4.6, 4.85]], ["profit", [6e6, 15e6, 30e6]]] },
];
const scenById = id => SCENARIOS.find(s => s.id === id);

function loadMedals() { try { return JSON.parse(localStorage.getItem(MEDAL_KEY)) || {}; } catch (e) { return {}; } }
function saveMedal(id, m) { const all = loadMedals(); if ((all[id] ?? -1) < m) { all[id] = m; try { localStorage.setItem(MEDAL_KEY, JSON.stringify(all)); } catch (e) { } } }
function scenUnlocked(i) { return i === 0 || (loadMedals()[SCENARIOS[i - 1].id] ?? -1) >= 0; }

function applyScenario(id) {
  const S = scenById(id); if (!S) return;
  G.scen = { id, best: {}, medal: -1, done: false, endDay: S.seasons * SEASON_DAYS };
  G.cash = G.seasonStartCash = S.cash; G.mods = { warm: S.warm || 0, snow: S.snow || 1, demand: S.demand || 1 };
  for (let b = 0; b < NB; b++) G.snow[b] *= G.mods.snow;
  G.wx = genWeather(0, null); G.fc = []; for (let i = 1; i <= 3; i++) G.fc.push(genWeather(i, i === 1 ? G.wx : G.fc[i - 2]));
  startDay(); repaintAll();
}

// days played in this scenario, and how many are left before the deadline
function scenDay() { return (G.year - 1) * SEASON_DAYS + G.day; }
function scenTier(S, k, v) { const th = S.obj[k][1]; let t = -1; for (let i = 0; i < 3; i++) if (v >= th[i]) t = i; return t; }
function scenValue(k) { const S = scenById(G.scen.id), m = S.obj[k][0]; return Math.max(G.scen.best[m] || 0, METRIC[m].f()); }

function checkScenario() {
  if (!G || !G.scen || G.scen.done) return;
  const S = scenById(G.scen.id); if (!S) return;
  let tier = 2;
  S.obj.forEach(([m], k) => { const v = METRIC[m].f(); if (v > (G.scen.best[m] || 0)) G.scen.best[m] = v; tier = Math.min(tier, scenTier(S, k, scenValue(k))); });
  if (tier > G.scen.medal) {
    G.scen.medal = tier; saveMedal(S.id, tier);
    toast(`${MEDAL[tier]} ${MEDAL_N[tier]} medal: ${S.n}!` + (tier < 2 ? " Keep going for " + MEDAL_N[tier + 1].toLowerCase() + "." : ""), "good");
    sfx("medal");
  }
  if (scenDay() >= G.scen.endDay) { G.scen.done = true; setSpeed(0); openPanel("goals"); toast(`🏁 ${S.n} is over: ` + (G.scen.medal >= 0 ? MEDAL[G.scen.medal] + " " + MEDAL_N[G.scen.medal] : "no medal this time"), G.scen.medal >= 0 ? "good" : "bad"); }
}
function onSeasonEnd(s) { if (G.scen) { const b = G.scen.best; b.profit = Math.max(b.profit || 0, s.profit); b.visits = Math.max(b.visits || 0, s.visits); } }

// ---------- tech unlocks: bigger lifts and buildings open up as the resort grows ----------
const UNLOCKS = {
  "lift:quad": { stars: 2.4, guests: 250 },
  "lift:gondola": { stars: 3.1, guests: 600 },
  "bld:restaurant": { stars: 2.0, guests: 120 },
  "bld:hotel": { stars: 3.0, guests: 500 },
  "trail:3": { stars: 2.2, guests: 150 },
};
const UNL_NAME = { "lift:quad": "💺 Express Quad", "lift:gondola": "🚠 Gondola", "bld:restaurant": "🍽️ Restaurant", "bld:hotel": "🏨 Hotel", "trail:3": "◆◆ Expert trails" };
function unlockReason(kind, type) {
  const u = UNLOCKS[kind + ":" + type]; if (!u || G.sandbox || G.unl[kind + ":" + type]) return "";
  if (G.rep >= u.stars || G.best.guests >= u.guests) return "";
  return `★${u.stars.toFixed(1)} or ${u.guests} guests/day`;
}
function checkUnlocks() {
  if (!G || G.sandbox) return;
  const fresh = Object.keys(UNLOCKS).filter(k => !G.unl[k] && (G.rep >= UNLOCKS[k].stars || G.best.guests >= UNLOCKS[k].guests)); if (!fresh.length) return;
  fresh.forEach(k => G.unl[k] = true); sfx("unlock");
  toast("🔓 Unlocked: " + fresh.map(k => UNL_NAME[k]).join(", "), "good", { label: "Build", fn: () => { const [kind] = fresh[0].split(":"); openBuild(kind === "bld" ? "bld" : kind); } });
}
// anything already in the resort counts as unlocked (old saves, scenario starts)
function seedUnlocks() { if (G.sandbox) return; for (const [k, u] of Object.entries(UNLOCKS)) if (G.rep >= u.stars || G.best.guests >= u.guests) G.unl[k] = true; for (const L of G.lifts) G.unl["lift:" + L.type] = true; for (const b of G.blds) G.unl["bld:" + b.type] = true; for (const t of G.trails) if (t.diff === 3) G.unl["trail:3"] = true; }

// ---------- UI hooks ----------
function scenCard() {
  const S = scenById(G.scen.id), left = Math.max(0, G.scen.endDay - scenDay());
  let h = `<div class="scen"><div class="scen-h"><span class="si">${S.i}</span><div><b>${S.n}</b><small>${G.scen.done ? "Finished" : left + " days left" + (S.seasons > 1 ? " · season " + G.year + " of " + S.seasons : "")}</small></div>` +
    `<span class="medal">${G.scen.medal >= 0 ? MEDAL[G.scen.medal] : "–"}</span></div><p class="muted">${S.d}</p>`;
  S.obj.forEach(([m, th], k) => {
    const v = scenValue(k), t = scenTier(S, k, v), top = th[2] * 1.08, pct = clamp(v / top * 100, 0, 100);
    h += `<div class="obj"><div class="l"><span>${METRIC[m].n}</span><b>${METRIC[m].show(v)}</b></div><div class="pbar"><i style="width:${pct}%"></i>` +
      th.map((x, i) => `<span class="tick ${t >= i ? "hit" : ""}" style="left:${x / top * 100}%" title="${MEDAL_N[i]}">${MEDAL[i]}</span>`).join("") + `</div>` +
      `<small class="muted">${th.map((x, i) => MEDAL[i] + " " + METRIC[m].show(x)).join(" · ")}</small></div>`;
  });
  if (G.scen.done) h += `<div class="btns"><button class="btn" data-p="title">Back to scenarios</button><button class="btn pri" data-p="close">Keep playing</button></div>`;
  return h + `</div>`;
}
function goalsHtml() {
  let h = G.scen ? scenCard() : "";
  const locks = Object.keys(UNLOCKS).filter(k => !G.sandbox && !G.unl[k]);
  if (locks.length) h += `<h4>Coming up</h4>` + locks.map(k => { const u = UNLOCKS[k]; return `<div class="kvrow"><span>🔒 ${UNL_NAME[k]}</span><b>★${u.stars.toFixed(1)} or ${u.guests}/day</b></div>`; }).join("");
  return h;
}
function panelAction(a) { if (a === "title") { save(); closePanel(); showTitle(); return true; } return false; }

function renderTitle() {
  const medals = loadMedals(), box = $("scenList"); if (!box) return;
  box.innerHTML = SCENARIOS.map((S, i) => {
    const open = scenUnlocked(i), m = medals[S.id] ?? -1;
    return `<button class="scard ${open ? "" : "lock"}" data-scen="${S.id}"><span class="si">${open ? S.i : "🔒"}</span><span class="st"><b>${S.n}</b><small>${open ? S.d : "Win a medal in " + SCENARIOS[i - 1].n + " to unlock"}</small></span><span class="sm">${m >= 0 ? MEDAL[m] : ""}</span></button>`;
  }).join("");
}
document.addEventListener("click", e => {
  const c = e.target.closest && e.target.closest("[data-scen]"); if (!c) return;
  const i = SCENARIOS.findIndex(S => S.id === c.dataset.scen);
  if (!scenUnlocked(i)) { toast("🔒 Win a medal in " + SCENARIOS[i - 1].n + " first", "bad"); return; }
  if (confirmReplace()) { startNew(false, SCENARIOS[i].seed, SCENARIOS[i].id); toast(SCENARIOS[i].i + " " + SCENARIOS[i].n + ": check 🏆 Goals for your targets", "good", { label: "Goals", fn: () => openPanel("goals") }); }
});

let progT = 0;
function frameExtra(dt) { progT += dt; if (progT > 1.5 && gameOn) { progT = 0; checkUnlocks(); checkScenario(); } }
function hudExtra() { if (G && G.scen) $("starS").textContent = (G.scen.medal >= 0 ? MEDAL[G.scen.medal] + " " : "🎯 ") + (G.scen.done ? "done" : Math.max(0, G.scen.endDay - scenDay()) + "d left"); }
