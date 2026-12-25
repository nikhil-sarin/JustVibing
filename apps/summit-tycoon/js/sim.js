"use strict";
// ---------- catalogue ----------
const DIFF = [
  { n: "Easy", c: "#22a35a", sym: "●" }, { n: "Intermediate", c: "#2270e0", sym: "■" },
  { n: "Advanced", c: "#1b1d24", sym: "◆" }, { n: "Expert", c: "#1b1d24", sym: "◆◆" }];
const SKILL = ["Beginner", "Intermediate", "Advanced", "Expert"], SKC = ["#2fbf6b", "#3a86ff", "#2b2d38", "#e0365a"];
const LT = {
  carpet: { name: "Magic Carpet", icon: "🟫", cap: 600, speed: 0.8, max: 160, maxG: 0.16, cost: 60000, perM: 0, up: 160, power: 8, hrs: 0.5, wind: 99, info: "Beginner conveyor. Short, flat, cheap." },
  tbar: { name: "T-Bar", icon: "⚓", cap: 1000, speed: 3, max: 900, maxG: 0.6, cost: 140000, perM: 90, up: 450, power: 22, hrs: 1, wind: 75, info: "Surface lift. Beginners find it tricky." },
  double: { name: "Double Chair", icon: "🪑", cap: 1200, speed: 2.2, max: 1700, maxG: 1.0, cost: 420000, perM: 320, up: 900, power: 55, hrs: 2, wind: 55, info: "Classic fixed-grip chair. Slow but solid." },
  quad: { name: "Express Quad", icon: "💺", cap: 2400, speed: 5, max: 2700, maxG: 1.0, cost: 1100000, perM: 650, up: 1800, power: 120, hrs: 3, wind: 60, info: "Detachable high-speed quad." },
  gondola: { name: "Gondola", icon: "🚠", cap: 2800, speed: 6, max: 4500, maxG: 1.2, cost: 2600000, perM: 1300, up: 3200, power: 210, hrs: 5, wind: 90, info: "Enclosed cabins: fast, runs in high wind, guests love it." }
};
const BT = {
  rental: { name: "Rental Shop", icon: "🎿", size: 20, cost: 150000, up: 400, cap: 30, hrs: 1, info: "Guests without their own gear need one, or they go home." },
  school: { name: "Ski School", icon: "🎓", size: 24, cost: 200000, up: 600, cap: 80, hrs: 1, info: "First-timers take lessons: happier, safer, braver." },
  cafe: { name: "Café", icon: "☕", size: 18, cost: 220000, up: 500, cap: 40, hrs: 1.5, food: 12, joy: 0.05, wc: 1, info: "Snacks, hot drinks and toilets. Place it on the mountain." },
  restaurant: { name: "Restaurant", icon: "🍽️", size: 30, cost: 650000, up: 1300, cap: 90, hrs: 3, food: 26, joy: 0.14, wc: 1, info: "Sit-down lunch with a view. Big spend, big smiles." },
  apres: { name: "Après Bar", icon: "🍻", size: 22, cost: 300000, up: 600, cap: 80, hrs: 2, food: 18, joy: 0.08, wc: 1, info: "Live music and hot drinks. Guests stop in after their last run (best near the lodge)." },
  toilets: { name: "Toilets", icon: "🚻", size: 10, cost: 60000, up: 80, cap: 12, hrs: 0.5, wc: 1, info: "Cheap and very much appreciated." },
  aid: { name: "First Aid", icon: "⛑️", size: 14, cost: 150000, up: 350, hrs: 1, info: "Injured guests are treated kindly; safety rating up." },
  patrol: { name: "Patrol Hut", icon: "🚩", size: 14, cost: 120000, up: 500, hrs: 1, info: "Ski patrol: fewer accidents. One per ~8 km of trails." },
  garage: { name: "Groomer Garage", icon: "🚜", size: 30, cost: 400000, up: 900, hrs: 2, info: "Two snowcats that groom ~24 km of trail a night." },
  parking: { name: "Parking Lot", icon: "🅿️", size: 60, cost: 200000, up: 60, hrs: 0.5, cars: 250, info: "+250 cars. If the lots fill up, guests turn around." },
  hotel: { name: "Hotel", icon: "🏨", size: 46, cost: 2500000, up: 2400, hrs: 8, rooms: 120, wc: 1, info: "120 rooms of overnight guests. Ski-in/ski-out pays more." },
  lodge: { name: "Base Lodge", icon: "🏠", size: 44, cost: 0, up: 900, cap: 120, food: 14, joy: 0.04, wc: 1, cars: 80, hrs: 0, info: "Tickets, lockers, food. Every guest starts and ends here." }
};
const TRAIL_NAMES = ["Fox Run", "Bluebird", "Lynx", "Chamois", "Whiteout", "Corkscrew", "Sundance", "Powder Keg", "Elk Ridge", "Snowdrift", "Ptarmigan", "Avalanche Path", "Rattler", "Moonshine", "Big Sky", "Gunbarrel", "Tumbleweed", "Glacier Way", "Hare Trail", "Edelweiss", "Spruce Glade", "The Wall", "Firecracker", "Lazy River", "Golden Eagle", "Timberline", "Icicle", "Sidewinder", "Upper Crust", "Last Chance", "Marmot", "Coyote", "North Face", "Silver Fir", "Cloud Nine", "Ballroom", "Kingpin", "Meadowlark", "Thunderbolt", "Wolverine"];
const LIFT_NAMES = ["Summit", "Eagle", "Sunrise", "Ridge", "Village", "Alpine", "Glacier", "Pioneer", "Thunder", "Aspen", "Granite", "Starlight", "Kestrel", "Frontier", "Polar"];
// every guest has a personality that shapes where they ski, what they want and what they complain about
const TRAITS = {
  powder: { n: "Powder hound", i: "❄️", d: "Lives for fresh snow; shows up on powder days" },
  cruiser: { n: "Cruiser", i: "🛣️", d: "Wants wide, groomed corduroy; hates moguls and ice" },
  thrill: { n: "Thrill seeker", i: "⚡", d: "Pushes their limits on steeper trails" },
  foodie: { n: "Foodie", i: "🥐", d: "Hungry often, spends big, loves a good restaurant" },
  party: { n: "Party animal", i: "🎉", d: "The day isn't over until après" },
  budget: { n: "Bargain hunter", i: "🪙", d: "Very sensitive to prices" },
  family: { n: "Family outing", i: "👨‍👩‍👧", d: "Takes it slow, hates crowds, needs toilets" },
  early: { n: "Early bird", i: "🌅", d: "First chair, home early" },
  local: { n: "Local", i: "🏡", d: "Knows the mountain; notices everything" }
};
const NAMES = "Ava Ben Cleo Dev Ella Finn Gia Hugo Ines Jay Kira Leo Maya Nico Omar Pia Quinn Rosa Sam Tess Uma Vik Wren Xavi Yara Zed Ari Bo Cal Dana Eli Fay Gus Hana Ivo Juno Kai Lena Milo Nora Otis Pax Remy Sol Tara Ugo Vera Wes Zoe".split(" ");
const OPEN_MIN = 510, CLOSE_MIN = 960, LEAVE_MIN = 1020, WALK_R = 260;
const SEASON_DAYS = 136, MONTHS = ["Dec", "Jan", "Feb", "Mar", "Apr"], MDAYS = [31, 31, 28, 31, 30], WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WX = { sun: { i: "☀️", n: "Sunny" }, cloud: { i: "⛅", n: "Cloudy" }, snow: { i: "🌨️", n: "Snowing" }, storm: { i: "🌬️", n: "Blizzard" }, fog: { i: "🌫️", n: "Fog" }, rain: { i: "🌧️", n: "Rain" } };
const NB = 12;   // snowpack is tracked in 200 m altitude bands from 1100 m up
const bandAlt = b => 1100 + b * 200;

// ---------- state ----------
let G = null, guests = [], gid = 1;
function newGame(seed, sandbox) {
  G = {
    v: 1, seed, sandbox: !!sandbox, year: 1, day: 0, min: 420, cash: sandbox ? 1e9 : 10000000, loan: 0,
    prices: { ticket: 49, rental: 35, lesson: 65, food: 1, hotel: 190, pass: 449, parking: 0 },
    budget: { marketing: 0, maint: 1, pay: 1 }, snowOn: true,
    trails: [], lifts: [], blds: [], nid: 1, names: { t: 0, l: 0 },
    snow: new Array(NB).fill(0), wx: null, fc: [], rep: 1.5, stars: 1.5, aware: 0, passes: 0,
    hist: [], led: {}, sled: {}, day$: { in: 0, out: 0 }, today: null, goals: {}, th: {}, best: { guests: 0 },
    stat: { visits: 0, injuries: 0, runs: 0, turned: 0 }, seasonStartCash: 10000000, lastReport: null, tut: 0,
    mods: { warm: 0, snow: 1, demand: 1 }, scen: null, unl: {}
  };
  genTerrain(seed); prepTerrain();
  const base = H(BASE.x, BASE.y); for (let b = 0; b < NB; b++) G.snow[b] = bandAlt(b) < base - 150 ? 0 : 35 + b * 9;
  addBuilding("lodge", BASE.x, BASE.y, true);
  G.wx = genWeather(0, null); for (let i = 1; i <= 3; i++) G.fc.push(genWeather(i, i === 1 ? G.wx : G.fc[i - 2]));
  startDay(); rebuildNet(); repaintAll();
}
function repaintAll() { paintTerrain(snowAt); restampClearing(); paintTrees(); }
function snowAt(alt) { const f = clamp((alt - 1100) / 200, 0, NB - 1.001), b = f | 0; return lerp(G.snow[b], G.snow[b + 1], f - b); }
function restampClearing() {
  CLR.fill(0);
  for (const t of G.trails) for (let i = 0; i < t.pts.length; i += 2) stampClear(t.pts[i].x, t.pts[i].y, t.w * 0.5 + 3);
  for (const L of G.lifts) { const n = Math.ceil(L.len / 8); for (let i = 0; i <= n; i++) stampClear(lerp(L.a.x, L.b.x, i / n), lerp(L.a.y, L.b.y, i / n), 7); stampClear(L.a.x, L.a.y, 14); stampClear(L.b.x, L.b.y, 14); }
  for (const b of G.blds) stampClear(b.x, b.y, BT[b.type].size * 0.75 + 4);
}

// ---------- calendar ----------
function dateOf(day) { let d = day, m = 0; while (m < 4 && d >= MDAYS[m]) { d -= MDAYS[m]; m++; } return { m, d: d + 1 }; }
const dateStr = day => { const q = dateOf(day); return WEEK[(day + G.year * 1) % 7] + " " + q.d + " " + MONTHS[q.m]; };
const isWeekend = day => (day + G.year) % 7 >= 5;
const isHoliday = day => (day >= 19 && day <= 33) || (day >= 77 && day <= 84);
const timeStr = m => { const h = Math.floor(m / 60), mm = Math.floor(m % 60); return (h < 10 ? "0" : "") + h + ":" + (mm < 10 ? "0" : "") + mm; };

// ---------- weather ----------
function genWeather(day, prev) {
  const sd = (G ? G.day : 0) + day, seasonT = [-4, -7, -9, -8, -6, -3, 0, 3]; const f = clamp(sd / SEASON_DAYS * 7, 0, 6.999), mean = lerp(seasonT[f | 0], seasonT[(f | 0) + 1], f - (f | 0));
  const M = (G && G.mods) || { warm: 0, snow: 1 }; let temp = mean + M.warm + rnd(-6, 6); if (prev) temp = lerp(prev.temp, temp, 0.55);
  let type = "sun"; const r = Math.random(), wet = prev && (prev.type === "snow" || prev.type === "storm") ? 0.12 : 0;
  if (r < 0.07 + wet * 0.5) type = "storm"; else if (r < 0.3 + wet) type = "snow"; else if (r < 0.38 + wet) type = "fog"; else if (r < 0.62) type = "cloud";
  let precip = (type === "storm" ? rnd(25, 60) : type === "snow" ? rnd(5, 28) : 0) * M.snow;
  if (precip && temp > 1.5) type = type === "storm" ? "storm" : "rain";
  const wind = type === "storm" ? rnd(55, 95) : rnd(5, 35) + (Math.random() < 0.12 ? 30 : 0);
  return { type, temp: Math.round(temp * 10) / 10, precip: Math.round(precip), wind: Math.round(wind) };
}
const tempAt = (alt, w = G.wx) => w.temp - (alt - BASE_ALT) * 0.0065;

// ---------- building things ----------
function liftStats(type, a, b) {
  const T = LT[type], len = Math.hypot(b.x - a.x, b.y - a.y), rise = H(b.x, b.y) - H(a.x, a.y), slope = len ? rise / len : 0;
  let maxG = 0; for (let i = 1; i <= 10; i++) { const p = lerp(a.x, b.x, i / 10), q = lerp(a.y, b.y, i / 10), p0 = lerp(a.x, b.x, (i - 1) / 10), q0 = lerp(a.y, b.y, (i - 1) / 10); maxG = Math.max(maxG, (H(p, q) - H(p0, q0)) / (len / 10 || 1)); }
  const cost = T.cost + T.perM * len, err = len < 40 ? "Too short" : len > T.max ? "Too long (max " + T.max + " m)" : rise < (type === "carpet" ? 3 : 8) ? "Must go uphill" : (type === "carpet" || type === "tbar") && maxG > T.maxG ? "Too steep for a " + T.name : !inMap(b.x, b.y) ? "Off the map" : "";
  return { len, rise, slope, cost, err, ride: len / T.speed };
}
function addLift(type, a, b, free) {
  const s = liftStats(type, a, b); if (s.err) return null;
  const L = { id: G.nid++, kind: "lift", type, name: LIFT_NAMES[G.names.l++ % LIFT_NAMES.length] + " " + LT[type].name.split(" ").pop(), a: { ...a }, b: { ...b }, len: s.len, rise: s.rise,
    open: true, build: free ? 0 : LT[type].hrs, broken: 0, age: 0, queue: [], riders: [], acc: 0, rides: 0, waitSum: 0, waitN: 0, hold: false, entries: [], V: Infinity, ltb: 99, fit: [0, 0, 0, 0], spent: s.cost };
  if (!free) spend(s.cost, "construction"); G.lifts.push(L); onBuilt(); return L;
}
function trailStats(raw) {
  const pts = resample(smoothPts(resample(raw, 5), 3), 5), cum = cumLen(pts), len = cum[cum.length - 1];
  if (pts.length < 3) return { err: "Too short", pts, cum, len: 0 };
  const hs = pts.map(p => H(p.x, p.y)), drop = hs[0] - hs[hs.length - 1];
  let maxG = 0, climb = 0, cliff = 0, flat = 0;
  for (let i = 0; i + 12 < pts.length; i++) maxG = Math.max(maxG, (hs[i] - hs[i + 12]) / (cum[i + 12] - cum[i]));   // steepest sustained 60 m
  if (pts.length <= 12) maxG = drop / (len || 1);
  let lo = hs[0]; for (let i = 1; i < pts.length; i++) { lo = Math.min(lo, hs[i]); climb = Math.max(climb, hs[i] - lo); }
  let run = 0; for (let i = 0; i < pts.length; i++) { const sl = slopeAt(pts[i].x, pts[i].y); run = sl > 1.35 ? run + 1 : 0; cliff = Math.max(cliff, run); }
  for (let i = 0; i + 10 < pts.length - 24; i++) if ((hs[i] - hs[i + 10]) / (cum[i + 10] - cum[i]) < 0.03) flat++;   // the run-out at the bottom doesn't count
  const avgG = drop / (len || 1), diff = maxG < 0.26 ? 0 : maxG < 0.44 ? 1 : maxG < 0.68 ? 2 : 3;
  const trees = forestAlong(pts), cost = Math.round(len * 25 + trees * 35 + Math.max(0, maxG - 0.3) * len * 40);
  if (climb > 8) flat += climb * 6;   // small uphill bits are allowed but skiers have to skate them
  const err = len < 60 ? "Too short" : drop < 10 ? "Trails have to go downhill" : climb > 25 ? "Climbs " + Math.round(climb) + " m uphill: skiers can't do that" : cliff > 3 ? "Crosses a cliff (red on the slope map)" : "";
  return { pts, cum, len, drop, maxG, avgG, diff, trees, cost, err, flat: flat * 5, hs };
}
const buildHrs = len => Math.round((0.5 + len / 700) * 2) / 2;
function addTrail(raw, free) {
  const s = trailStats(raw); if (s.err) return null;
  const t = { id: G.nid++, kind: "trail", name: TRAIL_NAMES[G.names.t++ % TRAIL_NAMES.length], pts: s.pts, cum: s.cum, len: s.len, drop: s.drop, maxG: s.maxG, avgG: s.avgG, diff: s.diff, w: s.diff >= 2 ? 16 : 22,
    alt: s.hs.reduce((a, b) => a + b, 0) / s.hs.length, topAlt: s.hs[0], botAlt: s.hs[s.hs.length - 1], flat: s.flat,
    open: true, groomOn: s.diff <= 1, made: 0, groom: 1, moguls: 0, ice: 0, powder: 0, cannons: 0, build: free ? 0 : buildHrs(s.len), runs: 0, load: 0, exits: [], V: Infinity, ltb: 99, spent: s.cost };
  if (!free) spend(s.cost, "construction"); G.trails.push(t); onBuilt(); return t;
}
function bldOK(type, x, y) {
  const B = BT[type], r = B.size / 2; if (!inMap(x - r, y - r) || !inMap(x + r, y + r)) return "Off the map";
  let lo = 1e9, hi = -1e9; for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, 0]]) { const h = H(x + dx, y + dy); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  if (hi - lo > B.size * 0.45 + 3) return "Ground too steep";
  for (const b of G.blds) if (Math.abs(b.x - x) < (BT[b.type].size + B.size) / 2 + 2 && Math.abs(b.y - y) < (BT[b.type].size + B.size) / 2 + 2) return "Overlaps " + BT[b.type].name;
  return "";
}
function addBuilding(type, x, y, free) {
  if (!free && bldOK(type, x, y)) return null;
  const b = { id: G.nid++, kind: "bld", type, x, y, build: free ? 0 : BT[type].hrs, inside: 0, served: true, rev: 0, visits: 0, spent: BT[type].cost };
  if (!free) spend(BT[type].cost, "construction"); G.blds.push(b); onBuilt(); return b;
}
function demolish(o) {
  if (o.kind === "bld" && o.type === "lodge") return;
  const refund = Math.round((o.spent || 0) * (o.build > 0 ? 0.8 : 0.25));
  for (const g of guests) if ((g.lift === o || g.trail === o || g.bld === o) && g.st !== "gone") rescue(g, "");
  if (o.kind === "lift") G.lifts.splice(G.lifts.indexOf(o), 1); else if (o.kind === "trail") G.trails.splice(G.trails.indexOf(o), 1); else G.blds.splice(G.blds.indexOf(o), 1);
  earn(refund, "salvage"); onBuilt(); return refund;
}
function onBuilt() { rebuildNet(); if (typeof repaintTreesSoon === "function") repaintTreesSoon(); checkGoals(); }
const lodge = () => G.blds.find(b => b.type === "lodge");
const bldReady = b => b.build <= 0;
const has = type => G.blds.some(b => b.type === type && bldReady(b));
const countB = type => G.blds.filter(b => b.type === type && bldReady(b)).length;

// ---------- the network: how trails, lifts and the base connect ----------
// Each trail gets a list of exits (along it or at its end): other trails it branches into, merges with or crosses,
// lift bottoms beside it, buildings, and the base. Each lift gets the trails you can start from its top.
// Then a Bellman pass works out, for every trail and lift, the hardest trail you'd be forced to ski to get home (V)
// and how many lift rides it takes (ltb). Guests read this like a trail map: nobody sane takes a green that dead-ends into a black.
function trailOpen(t) { return t.build <= 0 && t.open && trailDepth(t) >= 20; }
function liftRunning(L) { return L.build <= 0 && L.open && !L.broken && !L.hold && G.min >= OPEN_MIN - 30 && G.min < CLOSE_MIN; }
function rebuildNet() {
  const lo = lodge();
  for (const t of G.trails) {
    t.exits = []; const end = t.len;
    for (const L of G.lifts) { const n = nearestOn(t.pts, t.cum, L.a.x, L.a.y); if (n.d < 45) t.exits.push({ s: n.s, k: "lift", o: L, x: L.a.x, y: L.a.y }); }
    for (const b of G.blds) { const B = BT[b.type], n = nearestOn(t.pts, t.cum, b.x, b.y), lim = b.type === "lodge" ? 90 : B.size / 2 + 45;
      if (n.d < lim && (b.type === "lodge" || B.food || B.wc)) t.exits.push({ s: Math.min(n.s, b.type === "lodge" ? end : n.s), k: b.type === "lodge" ? "base" : "bld", o: b, x: b.x, y: b.y }); }
    for (const u of G.trails) { if (u === t) continue;
      let run = null; const flush = () => { if (run && run.s2 < u.len - 15) t.exits.push({ s: run.s, k: "trail", o: u, s2: run.s2 }); run = null; };
      for (let i = 0; i < t.pts.length; i += 2) { const n = nearestOn(u.pts, u.cum, t.pts[i].x, t.pts[i].y);
        if (n.d < 14) { if (!run || n.d < run.d) run = { s: t.cum[i], s2: n.s, d: n.d }; } else flush(); }
      flush(); }
    t.exits.sort((a, b) => a.s - b.s);
  }
  for (const L of G.lifts) {
    L.entries = [];
    for (const t of G.trails) { const n = nearestOn(t.pts, t.cum, L.b.x, L.b.y); if (n.d < 45 && n.s < t.len - 40) L.entries.push({ k: "trail", o: t, s: n.s }); }
    for (const M of G.lifts) if (M !== L && Math.hypot(M.a.x - L.b.x, M.a.y - L.b.y) < 70) L.entries.push({ k: "lift", o: M });
    for (const b of G.blds) if ((BT[b.type].food || BT[b.type].wc) && Math.hypot(b.x - L.b.x, b.y - L.b.y) < BT[b.type].size / 2 + 60) L.entries.push({ k: "bld", o: b });
    L.nearBase = lo && Math.hypot(L.a.x - lo.x, L.a.y - lo.y) < WALK_R;
  }
  // Bellman: V = hardest trail difficulty needed to get back to base (-1 = walk), ltb = lift rides needed
  for (const t of G.trails) { t.V = Infinity; t.ltb = 99; } for (const L of G.lifts) { L.V = Infinity; L.ltb = 99; }
  for (let it = 0; it < 30; it++) {
    let ch = false;
    for (const L of G.lifts) { if (L.build > 0 || !L.open) continue; let v = Infinity, n = 99;
      for (const e of L.entries) { if (e.k === "trail" && e.o.build <= 0 && e.o.open) { v = Math.min(v, e.o.V); n = Math.min(n, e.o.ltb + 1); } if (e.k === "lift") { v = Math.min(v, e.o.V); n = Math.min(n, e.o.ltb + 1); } }
      if (v < L.V || n < L.ltb) { L.V = Math.min(L.V, v); L.ltb = Math.min(L.ltb, n); ch = true; } }
    for (const t of G.trails) { if (t.build > 0) continue; let v = Infinity, n = 99;
      for (const e of t.exits) { let ev = Infinity, en = 99;
        if (e.k === "base") { ev = -1; en = 0; } else if (e.k === "trail" && e.o.build <= 0 && e.o.open) { ev = e.o.V; en = e.o.ltb; } else if (e.k === "lift") { ev = e.o.nearBase ? -1 : e.o.V; en = e.o.nearBase ? 0 : e.o.ltb; }
        const vv = Math.max(t.diff, ev); if (vv < v) v = vv; if (en < n) n = en; }
      if (v < t.V || n < t.ltb) { t.V = Math.min(t.V, v); t.ltb = Math.min(t.ltb, n); ch = true; } }
    if (!ch) break;
  }
  // which trails can actually be reached from a finished lift
  for (const t of G.trails) t.fed = false;
  for (const L of G.lifts) if (L.build <= 0) for (const e of L.entries) if (e.k === "trail") e.o.fed = true;
  for (let it = 0; it < 10; it++) { let ch = false; for (const t of G.trails) if (t.fed && t.build <= 0) for (const e of t.exits) if (e.k === "trail" && !e.o.fed) { e.o.fed = true; ch = true; } if (!ch) break; }
  for (const L of G.lifts) for (let k = 0; k < 4; k++) { let f = 0; for (const e of L.entries) if (e.k === "trail") f = Math.max(f, prefW(k, e.o.diff) * (e.o.V <= k ? 1 : 0.02)); else if (e.k === "lift") f = Math.max(f, e.o.fit[k] * 0.8); L.fit[k] = f; }
  for (const b of G.blds) b.served = b.type === "lodge" || b.type === "parking" || b.type === "hotel" || ["garage", "patrol", "aid"].includes(b.type) ||
    G.trails.some(t => t.exits.some(e => e.o === b)) || G.lifts.some(L => L.entries.some(e => e.o === b)) || (lo && Math.hypot(b.x - lo.x, b.y - lo.y) < WALK_R + 40);
}
function prefW(skill, d) { if (d > skill + 1) return 0; if (d === skill + 1) return skill === 0 ? 0.04 : 0.14; const p = skill === 3 ? 2.6 : skill; return [1, 0.5, 0.2, 0.08][Math.min(3, Math.round(Math.abs(d - p)))]; }

// ---------- snow on a trail ----------
function natAlong(t) { return (snowAt(t.topAlt) + snowAt(t.alt) * 2 + snowAt(t.botAlt) * 2) / 5; }
function trailDepth(t) { return Math.min(snowAt(t.botAlt), natAlong(t)) + t.made; }
function trailCond(t) {   // a 0-1 quality number and the most notable condition
  const d = trailDepth(t); let q = clamp((d - 20) / 50, 0, 1) * 0.35 + 0.65; const notes = [];
  q *= 1 - t.ice * 0.4; q *= 1 - (t.diff <= 1 ? t.moguls * 0.3 : 0); q *= t.groomOn ? 0.75 + 0.25 * t.groom : 0.9;
  if (t.powder > 12) notes.push("Powder " + Math.round(t.powder) + " cm"); if (t.ice > 0.4) notes.push("Icy"); if (t.moguls > 0.4) notes.push("Moguls"); if (d < 35) notes.push("Thin cover");
  if (t.groomOn && t.groom > 0.8 && !notes.length) notes.push("Groomed");
  return { q: clamp(q, 0, 1), d, notes };
}

// ---------- money ----------
function earn(v, cat) { G.cash += v; G.led[cat] = (G.led[cat] || 0) + v; G.sled[cat] = (G.sled[cat] || 0) + v; if (cat !== "rewards" && cat !== "salvage") G.day$.in += v; }
function spend(v, cat) { if (G.sandbox && cat === "construction") v = 0; G.cash -= v; G.led[cat] = (G.led[cat] || 0) - v; G.sled[cat] = (G.sled[cat] || 0) - v; if (cat !== "construction") G.day$.out += v; }
const INCOME = ["tickets", "passes", "rentals", "lessons", "food", "hotel", "parking", "salvage", "rewards"];

// ---------- demand ----------
function terrainKm() { const km = [0, 0, 0, 0]; for (const t of G.trails) if (t.build <= 0) km[t.diff] += t.len / 1000; return km; }
function openKm() { let k = 0; for (const t of G.trails) if (t.fed && trailOpen(t) && t.V < Infinity) k += t.len / 1000; return k; }
function fairPrice() { const km = terrainKm().reduce((a, b) => a + b, 0); return Math.round(28 + G.rep * 10 + Math.min(35, km) * 0.8 + (G.lifts.some(L => L.type === "gondola" && L.build <= 0) ? 6 : 0)); }
function parkingCars() { return G.blds.reduce((a, b) => a + (bldReady(b) ? BT[b.type].cars || 0 : 0), 0); }
function hotelRooms() { return G.blds.reduce((a, b) => a + (bldReady(b) ? BT[b.type].rooms || 0 : 0), 0); }
function demand(w = G.wx, day = G.day) {
  const fair = fairPrice(), priceF = clamp(Math.exp(-1.7 * (G.prices.ticket / fair - 1)), 0.05, 2.2);
  const market = 380 + 140 * (G.year - 1) + G.aware;
  const repF = 0.2 + Math.pow(G.rep / 5, 1.5) * 3.4;
  const wF = { sun: 1.15, cloud: 1, snow: 0.95, storm: 0.45, fog: 0.8, rain: 0.35 }[w.type] * (w.temp < -16 ? 0.7 : 1) * (G.lastSnow > 15 ? 1.3 : 1);
  const dF = isHoliday(day) ? 2.1 : isWeekend(day) ? 1.7 : 1;
  const ok = openKm(), sF = Math.pow(clamp(ok / 5, 0, 1), 0.7);
  return { n: Math.round(market * repF * priceF * wF * dF * sF * ((G.mods && G.mods.demand) || 1)), fair, priceF, sF };
}

// ---------- a day ----------
function startDay() {
  const d = demand(), mood = rnd(0.88, 1.12); let n = Math.round(d.n * mood);
  const rooms = hotelRooms(), occ = rooms ? clamp(0.35 + G.rep * 0.12 + (isWeekend(G.day) || isHoliday(G.day) ? 0.25 : 0) - (G.prices.hotel - 150) / 600, 0.05, 1) : 0;
  const hotelGuests = Math.round(rooms * occ * 1.8 * (d.sF > 0 ? 1 : 0));
  const passUsers = Math.round(G.passes * (isWeekend(G.day) || isHoliday(G.day) ? 0.32 : 0.1) * Math.min(1, d.sF * 1.2));
  G.today = { planned: n, mood, hotel: hotelGuests, occ, pass: passUsers, arrived: 0, turned: 0, guests: 0, happySum: 0, happyN: 0, wait: 0, waitN: 0, inj: 0, runs: 0, sched: [] };
  const sch = G.today.sched, total = n + hotelGuests + passUsers;
  for (let i = 0; i < total; i++) { const kind = i < hotelGuests ? "hotel" : i < hotelGuests + passUsers ? "pass" : "day"; const m = kind === "hotel" ? rnd(495, 600) : 480 + Math.abs(rnd(-1, 1) + rnd(-1, 1) + rnd(-1, 1)) / 3 * 270 + rnd(0, 30); sch.push({ m: Math.min(m, 840), kind }); }
  sch.sort((a, b) => b.m - a.m); G.th = {};
  for (const L of G.lifts) { L.rides = 0; L.waitSum = 0; L.waitN = 0; L.hold = L.b && H(L.b.x, L.b.y) > 1900 ? G.wx.wind > LT[L.type].wind : G.wx.wind > LT[L.type].wind + 15; }
  for (const t of G.trails) t.runs = 0; rebuildNet();
  if (typeof onDayStart === "function") onDayStart();
}
// word gets around during the day: when new terrain opens (or the weather clears) more people head up
function topUpArrivals() {
  const T = G.today; if (G.min > 810) return; const d = demand().n, want = Math.round(d * (T.mood || 1));
  if (want <= T.planned) return;
  const extra = Math.round((want - T.planned) * clamp((840 - G.min) / 330, 0, 1)); T.planned = want;
  for (let i = 0; i < extra; i++) T.sched.push({ m: G.min + 5 + Math.abs(rnd(-1, 1) + rnd(-1, 1)) / 2 * Math.min(200, 840 - G.min), kind: "day" });
  T.sched.sort((a, b) => b.m - a.m);
}
function thought(g, key, dh) { g.happy = clamp(g.happy + dh, 0, 1); if (key) { G.th[key] = (G.th[key] || 0) + 1; g.th.unshift(key); if (g.th.length > 5) g.th.pop(); } }
function spawnGuest(kind) {
  const lo = lodge(), r = Math.random(), skill = kind === "pass" ? (r < 0.05 ? 0 : r < 0.4 ? 1 : r < 0.8 ? 2 : 3) : (r < 0.27 ? 0 : r < 0.66 ? 1 : r < 0.9 ? 2 : 3);
  const first = skill === 0 && Math.random() < 0.55;
  const tw = { powder: skill >= 2 ? (G.lastSnow > 15 ? 4 : 1) : 0.1, cruiser: skill <= 2 ? 1.2 : 0.4, thrill: skill >= 1 ? 0.8 : 0.2, foodie: 1, party: skill >= 1 ? 1 : 0.3, budget: 1, family: skill <= 1 ? 1.2 : 0.3, early: 0.6, local: kind === "pass" ? 3 : 0.2 };
  let tr = Math.random() * Object.values(tw).reduce((a, b) => a + b, 0), trait = "local"; for (const [k, v] of Object.entries(tw)) if ((tr -= v) <= 0) { trait = k; break; }
  const g = { id: gid++, name: pick(NAMES), skill, first, kind, x: lo.x + rnd(-80, 80), y: lo.y + 90 + rnd(0, 40), st: "walk", tx: lo.x + rnd(-15, 15), ty: lo.y + rnd(10, 24), ws: 1.3, goal: { k: "arrive" },
    trait, money: rnd(25, 160) * (trait === "budget" ? 0.5 : trait === "foodie" ? 1.6 : 1), gear: Math.random() > [0.9, 0.35, 0.15, 0.08][skill] || kind === "pass", happy: 0.7, energy: 1, hunger: rnd(0, 0.3), bladder: rnd(0, 0.3), cold: 0,
    brave: trait === "thrill" ? rnd(0.6, 1) : rnd(0, 1), runs: 0, vert: 0, spent: 0, th: [], lane: rnd(-1, 1), spd: rnd(0.85, 1.15) * (trait === "family" ? 0.8 : trait === "thrill" ? 1.15 : 1), wantHome: false, t: 0, arrivedAt: G.min };
  guests.push(g); G.today.arrived++; return g;
}
function arrive(g) {   // at the lodge door: tickets, gear, lessons
  const lo = lodge();
  if (!g.gear && !has("rental")) { thought(g, "No rental shop! Had to go home", -0.5); G.today.turned++; return leave(g, true); }
  if (g.kind === "day") { const fair = fairPrice(), val = fair / G.prices.ticket; earn(G.prices.ticket, "tickets"); g.spent += G.prices.ticket;
    const bv = g.trait === "budget" ? val * 0.8 : val;
    if (bv < 0.75) thought(g, "Lift tickets are too expensive", g.trait === "budget" ? -0.22 : -0.12); else if (bv > 1.25) thought(g, "Great value lift ticket", 0.06); }
  if (G.prices.parking > 0 && g.kind === "day") { earn(G.prices.parking / 2.4, "parking"); if (G.prices.parking > 15) thought(g, "Parking is a rip-off", -0.05); }
  if (!g.gear) { const b = nearestB("rental", g.x, g.y); if (b) return goBld(g, b, 12, "rent"); }
  if (g.first) { const b = nearestB("school", g.x, g.y); if (b) return goBld(g, b, 110, "lesson"); thought(g, "No ski school for my first time", -0.1); g.noLesson = true; }
  baseChoice(g);
}
function nearestB(type, x, y) { let best = null, bd = 1e9; for (const b of G.blds) if (b.type === type && bldReady(b)) { const d = Math.hypot(b.x - x, b.y - y); if (d < bd) { bd = d; best = b; } } return best; }
function goBld(g, b, mins, why) { g.st = "walk"; g.tx = b.x + rnd(-4, 4); g.ty = b.y + BT[b.type].size / 2; g.ws = 1.3; g.goal = { k: "bld", o: b, mins, why }; }
function walkTo(g, x, y, goal, ws = 1.4) { g.st = "walk"; g.tx = x; g.ty = y; g.goal = goal; g.ws = ws; }
function leave(g, turned) {
  if (g.st === "gone") return; const lo = lodge();
  if (!turned && !g.apres && G.min > 840 && G.min < 1030) { const bar = nearestB("apres", lo.x, lo.y);
    if (bar && bar.served && Math.random() < (g.trait === "party" ? 0.95 : 0.3 * g.happy + 0.1) && g.money > 10) { g.apres = true; return goBld(g, bar, Math.min(rnd(30, 80), 1045 - G.min), "apres"); } }
  if (!turned && g.trait === "party" && !g.apres && !has("apres")) thought(g, "No après scene here", -0.08);
  if (!turned && g.st !== "gone") { G.today.happySum += g.happy; G.today.happyN++; G.today.guests++; }
  walkTo(g, lo.x + rnd(-80, 80), lo.y + 130, { k: "gone" }, 1.5);
}
function rescue(g, why) {   // ski patrol scoops them up and drops them at the lodge
  if (g.lift) { const i = g.lift.riders.indexOf(g); if (i >= 0) g.lift.riders.splice(i, 1); const q = g.lift.queue.indexOf(g); if (q >= 0) g.lift.queue.splice(q, 1); }
  if (g.trail) g.trail.load = Math.max(0, g.trail.load - 1);
  if (g.bld) g.bld.inside = Math.max(0, g.bld.inside - 1);
  g.lift = g.trail = g.bld = null; const lo = lodge(); g.x = lo.x + rnd(-10, 10); g.y = lo.y + 20;
  if (why) thought(g, why, -0.3); g.wantHome = true; leave(g);
}
function needs(g) { return g.hunger > 0.6 || g.bladder > 0.75 || g.cold > 0.7 || (g.energy < 0.45 && g.hunger > 0.4); }
function bldWeight(g, b) {
  const B = BT[b.type]; if (!bldReady(b)) return 0; let w = 0;
  if (b.type === "apres") return 0;   // only after the last run
  if (B.food && (g.hunger > (g.trait === "foodie" ? 0.4 : 0.55) || g.cold > 0.65)) w += (2 + g.hunger * 3) * (g.trait === "foodie" && b.type === "restaurant" ? 2.5 : 1); if (B.wc && g.bladder > (g.trait === "family" ? 0.55 : 0.7)) w += 3;
  if (B.food && g.money < 8) w *= 0.2; if (b.inside >= (B.cap || 20)) w *= 0.3; return w;
}
function liftWeight(g, L) {
  if (!liftRunning(L)) return 0; if (L.type === "carpet" && g.skill > 0) return 0.01;
  const wait = L.queue.length / (LT[L.type].cap / 60); let w = (L.fit[g.skill] || 0.0005) / (1 + wait / 7);
  if (L.V > g.skill + (g.brave > 0.7 ? 1 : 0)) w *= 0.02;
  if (g.wantHome) w *= L.nearBase ? 0.01 : 1 / (1 + L.ltb);
  if (L.type === "gondola") w *= 1.3; if (L.type === "quad") w *= 1.15; return w;
}
function trailWeight(g, t, s2 = 0) {
  if (!trailOpen(t)) return 0; let w = prefW(g.skill, t.diff); if (g.first && !g.noLesson && t.diff === 1) w = Math.max(w, 0.05 + g.brave * 0.1);
  if (w === 0) w = 0.0004;
  const c = trailCond(t); w *= 0.5 + c.q;
  if (t.powder > 12) w *= g.trait === "powder" ? 3 : g.skill >= 2 ? 1.6 : g.skill === 0 ? 0.5 : 1;
  if (t.moguls > 0.4) w *= g.trait === "cruiser" ? 0.3 : g.skill === 3 ? 1.4 : g.skill <= 1 ? 0.5 : 1;
  if (g.trait === "cruiser" && t.groomOn && t.groom > 0.7) w *= 1.6;
  if (g.trait === "thrill") w *= 1 + t.diff * 0.35;
  if (t.V > g.skill + 1) w *= 0.01; else if (t.V > g.skill) w *= 0.25; if (t.V === Infinity) w *= 0.01;
  if (g.wantHome) w *= t.ltb === 0 ? 4 : 1 / (1 + t.ltb * 2);
  w *= 1 / (1 + t.load / Math.max(4, (t.len - s2) / 35) * (g.trait === "family" ? 2.5 : 1)); w *= 0.6 + Math.min(1, (t.len - s2) / 600);
  return w;
}
function choose(opts) { let tot = 0; for (const o of opts) tot += o.w; if (tot <= 0) return null; let r = Math.random() * tot; for (const o of opts) if ((r -= o.w) <= 0) return o; return opts[opts.length - 1]; }
function baseChoice(g) {
  const lo = lodge(); g.lift = g.trail = null;
  if (g.wantHome || G.min > CLOSE_MIN - 20 || g.energy < 0.18) return leave(g);
  if (needs(g)) { const w = bldWeight(g, lo); if (w > 0) return goBld(g, lo, rnd(20, 40), "eat"); }
  const opts = []; for (const L of G.lifts) if (L.nearBase) opts.push({ w: liftWeight(g, L), L });
  const o = choose(opts);
  if (!o || o.w < 0.01) { g.bored = (g.bored || 0) + 1; if (g.bored > 2 || !G.lifts.length) { thought(g, !G.lifts.some(L => L.nearBase) ? "No lifts near the lodge!" : G.lifts.some(L => L.nearBase && L.hold) && !G.lifts.some(L => L.nearBase && liftRunning(L)) ? "Lifts closed for wind, what a waste" : G.lifts.some(L => L.nearBase && L.broken) && !G.lifts.some(L => L.nearBase && liftRunning(L)) ? "The lift was broken down" : "Nothing here for my level", -0.25); return leave(g); }
    return goBld(g, lo, 20, "wait"); }
  walkTo(g, o.L.a.x + rnd(-6, 6), o.L.a.y + rnd(-6, 6), { k: "queue", o: o.L }, 1.3);
}
function topChoice(g, L) {   // standing at the top of a lift
  const opts = [];
  for (const e of L.entries) { if (e.k === "trail") opts.push({ w: trailWeight(g, e.o, e.s), e }); else if (e.k === "lift") opts.push({ w: liftWeight(g, e.o) * 0.7, e }); else if (e.k === "bld") opts.push({ w: bldWeight(g, e.o), e }); }
  const o = choose(opts);
  if (!o || o.w < 0.0005) {   // nothing they can ski: ride back down
    if (L.type === "carpet" || L.type === "tbar") return forceTrail(g, opts.filter(q => q.e.k === "trail")) || rescue(g, "Stranded at the top of " + L.name);
    thought(g, "Had to ride the lift back down", -0.12); g.st = "lift"; g.lift = L; g.s = L.len; g.dir = -1; L.riders.push(g); return;
  }
  takeOpt(g, o.e, L.b.x, L.b.y, { k: "top", o: L });
}
function forceTrail(g, opts) { if (!opts.length) return false; opts.sort((a, b) => a.e.o.diff - b.e.o.diff); const t = opts[0].e.o; if (!trailOpen(t) && t.build > 0) return false; startTrail(g, t, opts[0].e.s); return true; }
function takeOpt(g, e, fx, fy, resume) {
  if (e.k === "trail") startTrail(g, e.o, e.s || e.s2 || 0);
  else if (e.k === "lift") walkTo(g, e.o.a.x + rnd(-5, 5), e.o.a.y + rnd(-5, 5), { k: "queue", o: e.o }, 2);
  else if (e.k === "bld") { goBld(g, e.o, BT[e.o.type].food ? rnd(25, 45) : 6, "eat"); g.goal.resume = resume; }
  else if (e.k === "base") { const lo = lodge(); walkTo(g, lo.x + rnd(-14, 14), lo.y + rnd(14, 26), { k: "base" }, 1.6); }
}
function startTrail(g, t, s) {
  g.st = "ski"; g.trail = t; g.s = s; g.s0 = s; t.load++; g.ei = 0; while (g.ei < t.exits.length && t.exits[g.ei].s <= s + 1) g.ei++;
  const c = trailCond(t); let v = [3.2, 6, 8.5, 11][g.skill] * g.spd * clamp(0.6 + t.avgG * 1.3, 0.6, 1.3);
  if (t.diff > g.skill + 1 || (t.diff > g.skill && g.skill === 0)) { v *= 0.45; if (!g.scared) thought(g, "Ended up on " + t.name + ": way too hard for me!", -0.15); g.scared = true; }
  else if (t.diff > g.skill) { v *= 0.7; g.scared = false; if (Math.random() < 0.3) thought(g, "Pushed myself on " + t.name, g.brave > 0.6 ? 0.03 : -0.02); } else g.scared = false;
  if (t.powder > 12 && g.skill === 0) v *= 0.7; if (t.moguls > 0.4 && g.skill <= 1) v *= 0.7; if (t.ice > 0.5) v *= 0.85;
  g.v = v; g.cond = c;
}
function endSegment(g) {   // leaving a trail (switching or exiting): score the bit they skied
  const t = g.trail; if (!t) return; t.load = Math.max(0, t.load - 1);
  const frac = clamp((g.s - g.s0) / t.len, 0, 1), drop = t.drop * frac; g.vert += drop; G.stat.runs += frac; G.today.runs += frac;
  g.energy -= drop / [2800, 4200, 6000, 8000][g.skill]; t.runs += frac;
  if (t.groomOn) t.groom = Math.max(0, t.groom - frac * 0.0012 * (1 + t.diff * 0.5)); else t.moguls = Math.min(1, t.moguls + frac * 0.0008 * (t.diff + 1));
  if (t.powder > 0) t.powder = Math.max(0, t.powder - frac * 0.08);
  if (frac > 0.25) {
    const c = trailCond(t), fit = t.diff === g.skill || (g.skill === 3 && t.diff === 2) ? 1 : t.diff < g.skill ? 0.4 : -0.6;
    let dh = frac * (0.02 + 0.04 * fit + 0.04 * (c.q - 0.7));
    if (g.trait === "cruiser" && (t.moguls > 0.4 || t.ice > 0.4)) { dh -= 0.04 * frac; if (Math.random() < 0.3) thought(g, t.name + " needs grooming", 0); }
    if (g.trait === "thrill" && t.diff < g.skill && Math.random() < 0.2) thought(g, "Want something steeper", -0.02);
    if (t.powder > 12 && g.skill >= 2) { dh += (g.trait === "powder" ? 0.14 : 0.06) * frac; if (Math.random() < 0.3) thought(g, "Fresh powder on " + t.name + "!", 0); }
    if (t.ice > 0.5) { dh -= 0.04 * frac; if (Math.random() < 0.3) thought(g, t.name + " is icy", 0); }
    if (t.moguls > 0.5 && g.skill <= 1) { dh -= 0.04; if (Math.random() < 0.3) thought(g, "Too many moguls on " + t.name, 0); }
    if (t.load > t.len / 25) { dh -= 0.03; if (Math.random() < 0.25) thought(g, t.name + " is too crowded", 0); }
    if (trailDepth(t) < 30) { dh -= 0.04; if (Math.random() < 0.3) thought(g, "Hit rocks on " + t.name, 0); }
    if (t.flat > 80 && g.skill === 0) { /* beginners like flat */ } else if (t.flat > 160) { dh -= 0.02; if (Math.random() < 0.25) thought(g, "Had to skate the flats on " + t.name, 0); }
    thought(g, "", dh);
    // accidents
    const patrolF = clamp(countB("patrol") / Math.max(1, terrainKm().reduce((a, b) => a + b, 0) / 8), 0, 1);
    let p = 0.00035 * frac * (t.diff > g.skill ? 10 : 1) * (1 + t.ice * 1.5) * (g.noLesson ? 2 : 1) * (1.5 - 0.8 * patrolF) * (G.budget.pay < 1 ? 1.2 : 1);
    if (Math.random() < p) { G.stat.injuries++; G.today.inj++; return injure(g); }
  }
  g.trail = null;
}
function injure(g) {
  const aid = has("aid"); G.th["Got injured"] = (G.th["Got injured"] || 0) + 1;
  g.trail = null; g.injured = true; rescue(g, aid ? "Hurt myself, the first aid team was great" : "Got hurt and there's no first aid!");
  g.happy = Math.max(0, g.happy - (aid ? 0.05 : 0.25)); toast("🚑 " + g.name + " was injured" + (aid ? "" : " (no first aid station)"), aid ? "" : "bad");
}
function trailChoice(g, t, exits) {   // at the end of a trail
  const opts = exits.map(e => ({ e, w: e.k === "trail" ? trailWeight(g, e.o, e.s2) : e.k === "lift" ? liftWeight(g, e.o) + (g.wantHome && e.o.nearBase ? 1 : 0) : e.k === "bld" ? bldWeight(g, e.o) : e.k === "base" ? (g.wantHome || needs(g) ? 30 : 0.6) : 0 }));
  const o = choose(opts); const p = posAt(t.pts, t.cum, t.len);
  endSegment(g); if (g.st === "gone" || g.injured) return;
  if (!o) {   // dead end
    const any = opts.filter(q => q.e.k === "trail" && q.e.o.build <= 0);
    if (any.length) return startTrail(g, any.sort((a, b) => a.e.o.diff - b.e.o.diff)[0].e.o, any[0].e.s2);
    const lift = exits.find(e => e.k === "lift"); if (lift && !lift.o.broken && lift.o.build <= 0) { thought(g, lift.o.name + " was closed and I was stuck", -0.15); return walkTo(g, lift.o.a.x, lift.o.a.y, { k: "queue", o: lift.o }, 2); }
    G.th["Stranded on the mountain"] = (G.th["Stranded on the mountain"] || 0) + 1; return rescue(g, "Trail dead-ended: stranded!");
  }
  takeOpt(g, o.e, p.x, p.y, { k: "trailEnd", o: t });
}
function midExit(g, t, e) {   // passing a junction mid-trail: keep going or turn off?
  let w = 0;
  if (e.k === "trail") w = trailWeight(g, e.o, e.s2) * 0.8; else if (e.k === "lift") w = liftWeight(g, e.o) * 0.6 * (g.wantHome && !e.o.nearBase ? 0 : 1); else if (e.k === "bld") w = bldWeight(g, e.o); else if (e.k === "base") w = g.wantHome || needs(g) ? 5 : 0;
  const stay = trailWeight(g, t, g.s) || 0.0001; if (w <= 0 || Math.random() > w / (w + stay)) return;
  const p = posAt(t.pts, t.cum, g.s), s = g.s;
  endSegment(g); if (g.st === "gone" || g.injured) return;
  takeOpt(g, e, p.x, p.y, { k: "trail", o: t, s });
}

// ---------- per-tick simulation ----------
const _p = {};
function tickGuests(dt) {
  const T = G.min, late = T > CLOSE_MIN - 25;
  for (let i = 0; i < guests.length; i++) {
    const g = guests[i]; if (g.st === "gone") continue;
    const hrs = dt / 3600; g.hunger += hrs / 3.6; g.bladder += hrs / 3; g.energy -= hrs * 0.035;
    const feels = tempAt(H(g.x, g.y)) - G.wx.wind * 0.12; if (feels < -12 && g.st !== "in") g.cold += hrs * (-feels - 12) * 0.03; else g.cold = Math.max(0, g.cold - hrs * 0.5);
    if (g.hunger > 0.95 && Math.random() < dt / 1800) thought(g, "Starving: no food on this part of the mountain", -0.05);
    if (g.bladder > 1 && Math.random() < dt / 1500) thought(g, "Desperately need a toilet", -0.06);
    if (g.cold > 1 && Math.random() < dt / 1500) thought(g, "Freezing cold, need to warm up", -0.05);
    if (!g.wantHome && g.trait === "early" && G.min > 840 && Math.random() < dt / 1200) g.wantHome = true;
    if (!g.wantHome && (late || g.energy < 0.2 || g.happy < 0.12 || (G.min > 870 && Math.random() < dt / 2400))) { g.wantHome = true; if (g.happy < 0.12) thought(g, "Had enough of this place", 0); }
    if (g.st === "walk") {
      const dx = g.tx - g.x, dy = g.ty - g.y, d = Math.hypot(dx, dy), step = g.ws * dt;
      if (d > step) { g.x += dx / d * step; g.y += dy / d * step; continue; }
      g.x = g.tx; g.y = g.ty; const goal = g.goal;
      if (goal.k === "gone") { g.st = "gone"; continue; }
      if (goal.k === "arrive") { arrive(g); continue; }
      if (goal.k === "base") { baseChoice(g); continue; }
      if (goal.k === "queue") { const L = goal.o; if (!G.lifts.includes(L) || !liftRunning(L)) { if (L.nearBase || !G.lifts.includes(L)) baseChoice(g); else rescue(g, "Lift closed, had to be brought down"); continue; } g.st = "queue"; g.lift = L; g.qT = G.min; L.queue.push(g); continue; }
      if (goal.k === "bld") { const b = goal.o; if (!G.blds.includes(b)) { baseChoice(g); continue; } g.st = "in"; g.bld = b; b.inside++; b.visits++; g.t = goal.mins * 60 * (b.inside > (BT[b.type].cap || 30) ? 1.6 : 1); if (b.inside > (BT[b.type].cap || 30) * 1.2) thought(g, BT[b.type].name + " was packed", -0.04); continue; }
      if (goal.k === "resume") { resumeAt(g, goal.r); continue; }
      continue;
    }
    if (g.st === "in") { g.t -= dt; if (g.t > 0) continue; leaveBld(g); continue; }
    if (g.st === "queue") { const L = g.lift; if (!liftRunning(L) && (L.broken || L.hold || G.min >= CLOSE_MIN)) { const q = L.queue.indexOf(g); if (q >= 0) L.queue.splice(q, 1); g.lift = null;
        if (L.broken) thought(g, L.name + " broke down while I queued", -0.08); if (L.nearBase) baseChoice(g); else rescue(g, ""); }
      else if ((G.min - g.qT) > 25 && Math.random() < dt / 600) thought(g, "Endless line at " + L.name, -0.03); continue; }
    if (g.st === "lift") { const L = g.lift; if (L.broken) { g.stuck = (g.stuck || 0) + dt; if (g.stuck > 3600) { G.th["Evacuated from a broken lift"] = (G.th["Evacuated from a broken lift"] || 0) + 1; rescue(g, "Evacuated from " + L.name + "!"); } continue; }
      g.s += LT[L.type].speed * dt * (g.dir || 1); const t = g.s / L.len; g.x = lerp(L.a.x, L.b.x, t); g.y = lerp(L.a.y, L.b.y, t);
      if (g.dir === -1 && g.s <= 0) { L.riders.splice(L.riders.indexOf(g), 1); g.dir = 1; g.lift = null; g.x = L.a.x; g.y = L.a.y; if (L.nearBase) baseChoice(g); else rescue(g, ""); continue; }
      if (g.s >= L.len) { L.riders.splice(L.riders.indexOf(g), 1); g.lift = null; g.x = L.b.x; g.y = L.b.y; if (L.type === "tbar" && g.skill === 0 && Math.random() < 0.3) thought(g, "Fell off the T-bar", -0.05); topChoice(g, L); }
      continue; }
    if (g.st === "ski") { const t = g.trail; if (!G.trails.includes(t)) { rescue(g, ""); continue; }
      g.s += g.v * dt;
      while (g.st === "ski" && g.trail === t && g.ei < t.exits.length && t.exits[g.ei].s <= g.s && t.exits[g.ei].s < t.len - 25) { const e = t.exits[g.ei++]; midExit(g, t, e); }
      if (g.st !== "ski" || g.trail !== t) continue;
      if (g.s >= t.len) { trailChoice(g, t, t.exits.filter(e => e.s >= t.len - 25)); continue; }
      posAt(t.pts, t.cum, g.s, _p); const off = g.lane * t.w * 0.35 * (0.6 + 0.4 * Math.sin(g.s / (8 + g.skill * 6) + g.id)); g.x = _p.x - _p.dy * off; g.y = _p.y + _p.dx * off; continue; }
  }
}
function leaveBld(g) {
  const b = g.bld, B = BT[b.type], goal = g.goal; b.inside = Math.max(0, b.inside - 1); g.bld = null;
  if (goal.why === "rent") { earn(G.prices.rental, "rentals"); g.spent += G.prices.rental; g.gear = true; if (G.prices.rental > 50) thought(g, "Rentals cost a fortune", -0.06);
    if (g.first) { const s = nearestB("school", g.x, g.y); if (s) return goBld(g, s, 110, "lesson"); thought(g, "No ski school for my first time", -0.1); g.noLesson = true; } return baseChoice(g); }
  if (goal.why === "lesson") { earn(G.prices.lesson, "lessons"); g.spent += G.prices.lesson; g.brave = Math.min(1, g.brave + 0.35); thought(g, G.prices.lesson > 100 ? "Lesson was good but pricey" : "Loved my ski lesson!", G.prices.lesson > 100 ? 0.02 : 0.1); g.first = false; return baseChoice(g); }
  if (B.food && (g.hunger > 0.4 || g.cold > 0.5 || goal.why === "eat") && g.money > 5) {
    const price = Math.min(g.money, B.food * G.prices.food * rnd(0.7, 1.3)); earn(price, "food"); g.money -= price; g.spent += price; b.rev += price;
    g.hunger = 0; g.cold = 0; g.energy = Math.min(1, g.energy + 0.12); thought(g, G.prices.food > 1.4 ? "Food prices are outrageous" : B.joy > 0.1 ? "Amazing lunch at the " + B.name : "", (B.joy || 0) - (G.prices.food - 1) * 0.15);
  }
  if (B.wc) g.bladder = 0;
  if (goal.why === "apres") { const spend$ = Math.min(g.money, BT.apres.food * G.prices.food * rnd(0.8, 1.6) * (g.trait === "party" ? 1.8 : 1)); earn(spend$, "food"); g.money -= spend$; g.spent += spend$; b.rev += spend$;
    thought(g, g.trait === "party" ? "Best après party ever!" : "Nice drink after skiing", g.trait === "party" ? 0.15 : 0.06); return leave(g); }
  if (goal.why === "wait") return baseChoice(g);
  const r = goal.resume; if (!r) return baseChoice(g);
  if (r.k === "top") { walkTo(g, r.o.b.x + rnd(-6, 6), r.o.b.y + rnd(-6, 6), { k: "resume", r }, 1.4); return; }
  if (r.k === "trail" || r.k === "trailEnd") { const t = r.o, s = r.k === "trail" ? r.s : t.len; const p = posAt(t.pts, t.cum, s); walkTo(g, p.x, p.y, { k: "resume", r }, 1.4); return; }
  baseChoice(g);
}
function resumeAt(g, r) {
  if (r.k === "top") { if (!G.lifts.includes(r.o)) return rescue(g, ""); return topChoice(g, r.o); }
  const t = r.o; if (!G.trails.includes(t)) return rescue(g, "");
  if (r.k === "trail") return startTrail(g, t, r.s);
  g.trail = t; g.s0 = t.len; g.s = t.len; t.load++; trailChoice(g, t, t.exits.filter(e => e.s >= t.len - 25 && e.k !== "bld"));
}
function tickLifts(dt) {
  for (const L of G.lifts) {
    if (L.broken > 0) { L.broken -= dt / 3600; if (L.broken <= 0) { L.broken = 0; toast("🔧 " + L.name + " is running again"); rebuildNet(); } continue; }
    if (!liftRunning(L)) { L.acc = 0; continue; }
    L.acc += LT[L.type].cap / 3600 * dt;
    while (L.acc >= 1 && L.queue.length) { L.acc -= 1; const g = L.queue.shift(); const w = G.min - g.qT; L.waitSum += w; L.waitN++; G.today.wait += w; G.today.waitN++; L.rides++;
      if (w > 12) thought(g, "Waited " + Math.round(w) + " min for " + L.name, -Math.min(0.2, (w - 8) * 0.008)); g.st = "lift"; g.s = 0; g.dir = 1; L.riders.push(g);
      if (L.type === "gondola" && Math.random() < 0.2) thought(g, "Cosy gondola ride", 0.02); }
    if (!L.queue.length) L.acc = Math.min(L.acc, 1);
    spend(LT[L.type].power * dt / 3600, "power");
  }
}
function tick(dt) {   // dt in game seconds
  const before = G.min; G.min += dt / 60; const T = G.today;
  while (T.sched.length && T.sched[T.sched.length - 1].m <= G.min) {
    const s = T.sched.pop(); const cars = guests.filter(g => g.st !== "gone" && g.kind === "day").length / 2.4;
    if (s.kind === "day" && cars >= parkingCars()) { T.turned++; G.stat.turned++; G.th["Parking full: drove home"] = (G.th["Parking full: drove home"] || 0) + 1; continue; }
    spawnGuest(s.kind);
  }
  if (before < CLOSE_MIN && G.min >= CLOSE_MIN) { toast("🔔 Lifts closing: last chair has gone"); }
  for (const L of G.lifts) if (!L.broken && liftRunning(L) && Math.random() < dt / 3600 * breakRate(L) / 7.5) { L.broken = rnd(1, 4.5); const c = Math.round(rnd(4000, 22000) * (L.type === "gondola" ? 2 : 1)); spend(c, "repairs"); toast("⚠️ " + L.name + " broke down! (" + fmt$(c) + " repair)", "bad"); rebuildNet(); }
  let done = false;
  for (const o of G.lifts) if (o.build > 0 && (o.build -= dt / 3600) <= 0) { o.build = 0; done = true; toast("🏗️ " + o.name + " is open!", "good"); }
  for (const o of G.trails) if (o.build > 0 && (o.build -= dt / 3600) <= 0) { o.build = 0; done = true; toast("🏗️ " + o.name + " is open!", "good"); }
  for (const o of G.blds) if (o.build > 0 && (o.build -= dt / 3600) <= 0) { o.build = 0; done = true; toast("🏗️ " + BT[o.type].name + " is open!", "good"); }
  if (done) { rebuildNet(); checkGoals(); if (typeof updateHint === "function") updateHint(); }
  if (done || Math.floor(before / 60) !== Math.floor(G.min / 60)) topUpArrivals();
  tickLifts(dt); tickGuests(dt);
  if (G.min > LEAVE_MIN + 15) for (const g of guests) { if (g.st === "gone" || g.goal.k === "gone") continue;
    if (g.goal.why === "apres") { if (G.min > 1050 && g.st === "in") leaveBld(g); continue; } rescue(g, "Swept by patrol after closing"); }
  if (guests.length > 400 && Math.random() < 0.05) guests = guests.filter(g => g.st !== "gone");
}
function breakRate(L) { return (0.012 + L.age / SEASON_DAYS * 0.01) * [2.2, 1, 0.45][G.budget.maint] * (G.budget.pay < 1 ? 1.3 : 1); }

// ---------- night ----------
function endDay() {
  const T = G.today, rep = { day: G.day, date: dateStr(G.day), guests: T.guests, turned: T.turned, inj: T.inj, happy: T.happyN ? T.happySum / T.happyN : 0, wait: T.waitN ? T.wait / T.waitN : 0 };
  // running costs
  const pay = [0.85, 1, 1.25][G.budget.pay], maint = [0.7, 1, 1.4][G.budget.maint];
  let wages = 0; for (const L of G.lifts) if (L.build <= 0) wages += LT[L.type].up * pay * (0.6 + 0.4 * maint); for (const b of G.blds) if (bldReady(b)) wages += BT[b.type].up * pay;
  spend(Math.round(wages), "staff & upkeep");
  if (G.budget.marketing) { spend(G.budget.marketing, "marketing"); G.aware += G.budget.marketing / 400; }
  G.aware *= 0.985;
  if (G.loan) spend(Math.round(G.loan * 0.07 / 365), "interest");
  if (hotelRooms()) { const n = Math.round(hotelRooms() * T.occ); const ski = G.blds.some(b => b.type === "hotel" && b.served && G.trails.some(t => t.exits.some(e => e.o === b))); earn(n * G.prices.hotel * (ski ? 1.15 : 1), "hotel"); }
  // the snowpack: tonight's weather is tomorrow's forecast[0]
  const nw = G.fc.shift(); G.fc.push(genWeather(4, G.fc[G.fc.length - 1] || nw));
  const fall = nw.precip; G.lastSnow = 0;
  for (let b = 0; b < NB; b++) {
    const t = tempAt(bandAlt(b), G.wx), tn = tempAt(bandAlt(b), nw);
    if (t > 0) G.snow[b] = Math.max(0, G.snow[b] - t * (G.wx.type === "sun" ? 2.4 : 1.4));
    if (G.wx.type === "rain" && t > 0.5) G.snow[b] = Math.max(0, G.snow[b] - G.wx.precip * 0.4);
    if (fall && tn < 1) { const add = fall * (1 + b * 0.07); G.snow[b] += add; if (bandAlt(b) > 1600) G.lastSnow = Math.max(G.lastSnow, add); }
    G.snow[b] *= 0.996;
  }
  // trails: grooming, snowmaking, freeze-thaw
  let groomCap = countB("garage") * 24000; const ranked = G.trails.filter(t => t.build <= 0).sort((a, b) => b.runs - a.runs); let snowCost = 0, groomCost = 0;
  for (const t of ranked) {
    const tday = tempAt(t.alt, G.wx), tnight = tempAt(t.alt, nw) - 4;
    if (fall && tnight < 1) t.powder += fall * (1 + (t.alt - 1100) / 1500);
    if (tday > 1 && tnight < -1) t.ice = Math.min(1, t.ice + 0.3); else if (fall > 5) t.ice *= 0.3; else t.ice *= 0.85;
    if (t.cannons > 0 && G.snowOn && tnight < -3) { const n = Math.ceil(t.len / 40 * t.cannons); t.made = Math.min(150, t.made + 7 * t.cannons * clamp((-tnight - 2) / 6, 0.3, 1.2)); snowCost += n * 85; }
    if (tday > 0) t.made = Math.max(0, t.made - tday * 1.1);
    t.made = Math.max(0, t.made - t.runs * 0.004);
    if (t.groomOn && groomCap >= t.len) { groomCap -= t.len; t.groom = 1; t.moguls *= 0.2; t.ice *= 0.5; t.powder *= 0.35; groomCost += t.len * 0.35; }
    else if (!t.groomOn) { t.moguls = Math.min(1, t.moguls + t.runs / 4000); t.powder *= Math.exp(-t.runs / 300); }
    else { t.groom = Math.max(0, t.groom - 0.2); t.moguls = Math.min(1, t.moguls + t.runs / 6000); }
  }
  if (snowCost) spend(Math.round(snowCost), "snowmaking"); if (groomCost) spend(Math.round(groomCost), "grooming");
  const unGroomed = ranked.filter(t => t.groomOn && t.groom < 1).length; if (unGroomed && G.trails.length) G.th["Not enough snowcats to groom"] = (G.th["Not enough snowcats to groom"] || 0) + unGroomed;
  // construction and ageing
  for (const o of [...G.lifts, ...G.trails, ...G.blds]) if (o.build > 0) { o.build = 0; toast("🏗️ " + (o.name || BT[o.type].name) + " was finished overnight", "good"); }
  rebuildNet();
  for (const L of G.lifts) if (L.build <= 0) L.age++;
  // ratings
  rateDay(rep);
  G.hist.push({ d: G.day, y: G.year, guests: T.guests, turned: T.turned, inc: G.day$.in, exp: G.day$.out, cash: G.cash, stars: G.stars, wait: rep.wait, happy: rep.happy });
  if (G.hist.length > 400) G.hist.shift();
  G.best.guests = Math.max(G.best.guests, T.guests);
  rep.inc = G.day$.in; rep.exp = G.day$.out; rep.led = { ...G.led }; rep.th = Object.entries(G.th).sort((a, b) => b[1] - a[1]).slice(0, 6); rep.stars = G.stars; rep.snow = G.lastSnow;
  G.lastReport = rep; G.led = {}; G.day$ = { in: 0, out: 0 };
  checkGoals();
  // next day
  G.wx = nw; G.day++; G.min = 420; guests = [];
  if (G.day >= SEASON_DAYS) return endSeason();
  startDay(); paintTerrain(snowAt);
  return rep;
}
function rateDay(rep) {
  const km = terrainKm(), tot = km.reduce((a, b) => a + b, 0);
  const terrain = Math.min(1, tot / 30) * 0.65 + km.filter(k => k >= 0.8).length / 4 * 0.35;
  const lifts = clamp(1 - (rep.wait - 5) / 18, 0, 1);
  const open = G.trails.filter(t => t.build <= 0); const snow = open.length ? open.reduce((a, t) => a + (trailOpen(t) ? trailCond(t).q : 0), 0) / open.length : 0;
  const food = G.blds.filter(b => BT[b.type].food && bldReady(b) && b.served).length, svc = clamp((has("rental") + has("school") + has("aid") + Math.min(2, food) + (countB("toilets") > 0 || food > 1) + has("garage")) / 7, 0, 1);
  const safety = clamp(1 - rep.inj / Math.max(1, rep.guests) * 40, 0, 1);
  const happy = rep.guests ? rep.happy : 0.5;
  const parts = { happy, terrain, lifts, snow, svc, safety };
  const st = 5 * (0.3 * happy + 0.2 * terrain + 0.15 * lifts + 0.15 * snow + 0.12 * svc + 0.08 * safety);
  G.stars = st; if (rep.guests > 10) G.rep = lerp(G.rep, st, 0.12); else G.rep = lerp(G.rep, Math.min(G.rep, st), 0.03);
  G.parts = parts; rep.parts = parts;
}
function endSeason() {
  const inc = Object.entries(G.sled).filter(([k]) => INCOME.includes(k)).reduce((a, [, v]) => a + v, 0), exp = -Object.entries(G.sled).filter(([k]) => !INCOME.includes(k) && k !== "construction").reduce((a, [, v]) => a + v, 0);
  const days = G.hist.filter(h => h.y === G.year), visits = days.reduce((a, h) => a + h.guests, 0);
  const s = { year: G.year, inc, exp, built: -(G.sled.construction || 0), profit: inc - exp, visits, best: Math.max(0, ...days.map(h => h.guests)), stars: G.rep, sled: { ...G.sled } };
  G.seasonReport = s; if (typeof onSeasonEnd === "function") onSeasonEnd(s); if (s.profit > 2e6) G.goals.profit = G.goals.profit || "pending";
  // summer: upkeep while closed, snow melts, lifts get serviced
  const summer = G.blds.reduce((a, b) => a + BT[b.type].up * 20, 0) + G.lifts.reduce((a, L) => a + LT[L.type].up * 25, 0); spend(summer, "off-season"); s.summer = summer;
  for (const o of [...G.lifts, ...G.trails, ...G.blds]) o.build = 0;
  for (const L of G.lifts) L.age = Math.max(0, L.age - 40 * G.budget.maint);
  for (const t of G.trails) { t.made = 0; t.ice = 0; t.moguls = 0; t.powder = 0; t.groom = 1; }
  G.year++; G.day = 0; G.min = 420; G.sled = {}; G.seasonStartCash = G.cash; G.lastSnow = 0;
  for (let b = 0; b < NB; b++) G.snow[b] = bandAlt(b) < BASE_ALT - 100 ? 0 : (rnd(25, 45) + b * rnd(7, 11)) * G.mods.snow;
  G.wx = genWeather(0, null); G.fc = [genWeather(1, G.wx)]; G.fc.push(genWeather(2, G.fc[0])); G.fc.push(genWeather(3, G.fc[1]));
  sellPasses(); startDay(); paintTerrain(snowAt); checkGoals();
  return { season: s };
}
function sellPasses() {
  const fair = fairPrice() * 9, f = clamp(Math.exp(-2 * (G.prices.pass / fair - 1)), 0.05, 2), km = terrainKm().reduce((a, b) => a + b, 0);
  G.passes = Math.round((300 + 140 * (G.year - 1) + G.aware) * 0.45 * (0.2 + Math.pow(G.rep / 5, 1.5) * 3.4) * f * clamp(km / 8, 0.05, 1));
  if (G.passes) { earn(G.passes * G.prices.pass, "passes"); toast("🎟️ Sold " + G.passes + " season passes (" + fmt$(G.passes * G.prices.pass) + ")", "good"); }
}

// ---------- goals ----------
const GOALS = [
  { id: "lift", t: "Build your first lift", r: 100000, f: () => G.lifts.length > 0 },
  { id: "loop", t: "Build a trail that leads back to the lodge", r: 100000, f: () => G.trails.some(t => t.build <= 0 && t.V < Infinity && t.ltb === 0) },
  { id: "rental", t: "Open a rental shop", r: 50000, f: () => has("rental") },
  { id: "g100", t: "Welcome 100 guests in one day", r: 150000, f: () => G.best.guests >= 100 },
  { id: "food", t: "Put a café or restaurant on the mountain", r: 100000, f: () => G.blds.some(b => (b.type === "cafe" || b.type === "restaurant") && bldReady(b)) },
  { id: "all4", t: "Have trails of all four difficulties", r: 250000, f: () => terrainKm().every(k => k > 0) },
  { id: "s3", t: "Reach a ★★★ reputation", r: 400000, f: () => G.rep >= 3 },
  { id: "g500", t: "500 guests in one day", r: 400000, f: () => G.best.guests >= 500 },
  { id: "gond", t: "Build a gondola", r: 500000, f: () => G.lifts.some(L => L.type === "gondola" && L.build <= 0) },
  { id: "km25", t: "25 km of trails", r: 600000, f: () => terrainKm().reduce((a, b) => a + b, 0) >= 25 },
  { id: "profit", t: "Finish a season with $2M+ profit", r: 1000000, f: () => G.goals.profit === "pending" },
  { id: "hotel", t: "Build a ski-in/ski-out hotel", r: 500000, f: () => G.blds.some(b => b.type === "hotel" && bldReady(b) && G.trails.some(t => t.exits.some(e => e.o === b))) },
  { id: "g1500", t: "1,500 guests in one day", r: 1500000, f: () => G.best.guests >= 1500 },
  { id: "s45", t: "Reach a ★★★★½ reputation", r: 2000000, f: () => G.rep >= 4.5 },
];
function checkGoals() { for (const q of GOALS) if (G.goals[q.id] !== true && q.f()) { G.goals[q.id] = true; earn(q.r, "rewards"); toast("🏆 Goal: " + q.t + " (+" + fmt$(q.r) + ")", "good"); } }

// ---------- saving ----------
function serialize() {
  const strip = o => { const c = { ...o }; delete c.queue; delete c.riders; delete c.exits; delete c.entries; delete c.cum; c.pts && (c.pts = c.pts.map(p => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10])); return c; };
  return JSON.stringify({ ...G, today: null, trails: G.trails.map(strip), lifts: G.lifts.map(strip), blds: G.blds.map(b => ({ ...b, inside: 0 })) });
}
function deserialize(s) {
  const d = JSON.parse(s); G = d; G.mods = G.mods || { warm: 0, snow: 1, demand: 1 }; G.unl = G.unl || {}; genTerrain(G.seed); prepTerrain();
  for (const t of G.trails) { t.pts = t.pts.map(([x, y]) => ({ x, y })); t.cum = cumLen(t.pts); t.load = 0; t.exits = []; }
  for (const L of G.lifts) { L.queue = []; L.riders = []; L.entries = []; L.acc = 0; }
  guests = []; G.min = 420; startDay(); rebuildNet(); repaintAll();
}
const SAVE_KEY = "summit-tycoon-save-3d";
function save() { try { localStorage.setItem(SAVE_KEY, serialize()); } catch (e) { } }
