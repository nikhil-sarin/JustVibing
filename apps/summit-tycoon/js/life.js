// ---------- life on the mountain: events with choices, an issues list, follow-cam ----------
const byId = id => G.trails.find(o => o.id === id) || G.lifts.find(o => o.id === id) || G.blds.find(o => o.id === id);
const openTrails = () => G.trails.filter(t => t.build <= 0 && t.open);
const pickOf = a => a.length ? a[Math.floor(Math.random() * a.length)] : null;
function addFx(f) { (G.fx = G.fx || []).push(f); }

// each event: when it can happen, its text, and the choices (each returns the toast to show)
const EVENTS = [
  { id: "film", w: 1, can: () => openTrails().length >= 2 && G.day < SEASON_DAYS - 3, mk: () => ({ t: pickOf(openTrails()).id }),
    title: "🎬 A film crew is in town", text: d => `A car company wants to shoot a commercial on <b>${byId(d.t).name}</b> tomorrow. They'll pay well, but the trail is closed for the day.`,
    ch: [{ l: "Accept · +$120k", f: d => { earn(120000, "events"); G.aware += 120; addFx({ k: "close", id: d.t, from: G.day + 1, until: G.day + 2 }); return "🎬 Deal done. Your mountain will be on TV"; } },
      { l: "Decline", f: () => "The crew heads to a rival resort" }] },
  { id: "school", w: 1, can: () => has("school") || G.trails.some(t => t.diff === 0 && t.build <= 0), mk: () => ({ n: 150 + Math.round(Math.random() * 150) }),
    title: "🚌 School trip request", text: d => `A local school wants to bring <b>${d.n} kids</b> tomorrow for a ski day, at half the ticket price. Busy beginner slopes, but families will hear about you.`,
    ch: [{ l: "Welcome them", f: d => { addFx({ k: "crowd", day: G.day + 1, n: d.n, half: true }); G.aware += 60; return "🚌 The kids are coming tomorrow!"; } },
      { l: "Too busy", f: () => "Maybe next year" }] },
  { id: "contest", w: 0.8, can: () => G.trails.some(t => t.diff >= 2 && t.build <= 0) && G.day < SEASON_DAYS - 4, mk: () => ({ t: pickOf(G.trails.filter(t => t.diff >= 2 && t.build <= 0)).id }),
    title: "🏆 Freeride Tour stop", text: d => `The Freeride Tour wants to hold a contest on <b>${byId(d.t).name}</b> this weekend. Hosting costs $200k, but crowds and reputation follow.`,
    ch: [{ l: "Host it · −$200k", f: d => { spend(200000, "events"); G.rep = Math.min(5, G.rep + 0.2); G.aware += 300; addFx({ k: "crowd", day: G.day + 1, n: 350 }); addFx({ k: "crowd", day: G.day + 2, n: 300 }); return "🏆 Contest booked! Expect crowds"; } },
      { l: "Pass", f: () => "The tour picks another mountain" }] },
  { id: "inspect", w: 1, can: () => G.lifts.some(L => L.build <= 0 && L.age > 10), mk: () => ({ l: pickOf(G.lifts.filter(L => L.build <= 0 && L.age > 10)).id }),
    title: "🔧 Lift inspection", text: d => { const L = byId(d.l); return `The inspector found worn parts on <b>${L.name}</b>. An overhaul costs ${fmt$(liftFix(L))} and closes it tomorrow; skipping it makes breakdowns much more likely.`; },
    ch: [{ l: "Overhaul", f: d => { const L = byId(d.l); spend(liftFix(L), "maintenance"); L.age = 0; addFx({ k: "close", id: d.l, from: G.day + 1, until: G.day + 2 }); return "🔧 " + L.name + " will be good as new"; } },
      { l: "Risk it", f: d => { const L = byId(d.l); L.age += 70; return "🤞 " + L.name + " keeps running… for now"; } }] },
  { id: "water", w: 0.7, can: () => G.snowOn && G.trails.some(t => t.cannons > 0) && G.mods.snow <= 1.2, mk: () => ({}),
    title: "💧 Dry spell", text: () => `The river authority is limiting water use. Buy emergency water rights for $150k, or snowmaking stops for a week.`,
    ch: [{ l: "Buy rights · −$150k", f: () => { spend(150000, "events"); return "💧 Snowmaking continues"; } },
      { l: "Pause snowmaking", f: () => { G.snowOn = false; addFx({ k: "snowOn", day: G.day + 7 }); return "💧 Snowmaking is off for 7 days"; } }] },
  { id: "influencer", w: 0.8, can: () => G.day > 5, mk: () => ({}),
    title: "📸 Influencer visit", text: () => `A ski influencer with 2M followers is visiting. VIP treatment costs $30k. A glowing post could be huge, but they'll post what they see (you're at ${starStr(G.stars)} today).`,
    ch: [{ l: "VIP treatment · −$30k", f: () => { spend(30000, "events"); if (G.stars >= 3.3) { G.aware += 500; G.rep = Math.min(5, G.rep + 0.12); return "📸 They loved it! Bookings are up"; } G.rep = Math.max(0, G.rep - 0.15); return "📸 “Overrated.” Ouch. Reputation dipped"; } },
      { l: "Treat them like anyone", f: () => { if (G.stars >= 3.8) { G.aware += 250; return "📸 They posted anyway: “hidden gem!”"; } return "📸 They had a normal day"; } }] },
  { id: "strike", w: 0.6, can: () => G.lifts.filter(L => L.build <= 0).length >= 2 && G.budget.pay < 2, mk: () => ({}),
    title: "✊ Lift crews want a raise", text: () => `Lift operators say wages are too low. Raise pay for two weeks, or refuse and risk a walkout.`,
    ch: [{ l: "Raise pay", f: () => { addFx({ k: "pay", day: G.day + 14, prev: G.budget.pay }); G.budget.pay = 2; return "✊ Crews are happy (staff pay raised)"; } },
      { l: "Refuse", f: () => { if (Math.random() < 0.5) { const ls = G.lifts.filter(L => L.build <= 0).sort(() => Math.random() - 0.5).slice(0, 2); ls.forEach(L => addFx({ k: "close", id: L.id, from: G.day + 1, until: G.day + 2 })); G.rep = Math.max(0, G.rep - 0.05); return "✊ Walkout! " + ls.map(L => L.name).join(" and ") + " close tomorrow"; } return "✊ They grumbled but stayed"; } }] },
  { id: "avy", w: 2, can: () => G.lastSnow > 22 && G.trails.some(t => t.diff >= 2 && t.build <= 0 && t.open), mk: () => ({}),
    title: "⚠️ Avalanche danger", text: () => `${Math.round(G.lastSnow)} cm fell overnight. Patrol rates the danger high on steep terrain. Close black and expert runs today, or keep them open for the powder crowd?`,
    ch: [{ l: "Close steep runs", f: () => { G.trails.filter(t => t.diff >= 2 && t.build <= 0 && t.open).forEach(t => { addFx({ k: "close", id: t.id, from: G.day, until: G.day + 1 }); t.open = false; }); rebuildNet(); return "⚠️ Steep runs closed. Safety first"; } },
      { l: "Keep them open", f: () => { const risk = 0.4 - Math.min(0.3, countB("patrol") * 0.12); if (Math.random() < risk) { G.rep = Math.max(0, G.rep - 0.3); spend(250000, "events"); return "🚨 A slide caught skiers. Everyone's OK, but it's in the news (−$250k)"; } G.aware += 150; return "🏂 Epic powder and no incidents. Word spreads"; } }] },
  { id: "sponsor", w: 0.7, can: () => G.day > 8, mk: () => ({ v: 200000 + Math.round(G.rep * 60000 / 10000) * 10000 }),
    title: "🥤 Sponsorship offer", text: d => `An energy drink brand offers <b>${fmt$(d.v)}</b> to cover your lifts in banners. Some guests will find it tacky.`,
    ch: [{ l: "Take the money", f: d => { earn(d.v, "events"); G.rep = Math.max(0, G.rep - 0.06); return "🥤 Banners going up"; } },
      { l: "Keep it classy", f: () => "🏔️ The mountain stays clean" }] },
  { id: "power", w: 0.8, can: () => G.fc[0] && G.fc[0].type === "storm" && G.lifts.length >= 1, mk: () => ({}),
    title: "⚡ Storm warning", text: () => `Tomorrow's blizzard could knock out the power grid. Rent backup generators for $80k?`,
    ch: [{ l: "Rent generators · −$80k", f: () => { spend(80000, "events"); return "⚡ Generators are standing by"; } },
      { l: "Take the chance", f: () => { if (Math.random() < 0.5) addFx({ k: "power", day: G.day + 1 }); return "⚡ Fingers crossed"; } }] },
];
function liftFix(L) { return Math.round((LT[L.type].cost * 0.06 + L.len * LT[L.type].perM * 0.04) / 1000) * 1000; }

// apply scheduled effects at the start of each day
function onDayStart() {
  if (!G.fx || !G.fx.length) return; const keep = [];
  for (const f of G.fx) {
    if (f.k === "close") { const o = byId(f.id); if (!o) continue; if (G.day >= f.until) { o.open = true; continue; } if (G.day >= f.from) o.open = false; keep.push(f); }
    else if (f.k === "crowd") { if (G.day < f.day) { keep.push(f); continue; } if (G.day === f.day && G.today) { const T = G.today; for (let i = 0; i < f.n; i++) T.sched.push({ m: 500 + Math.random() * 150, kind: "day" }); T.planned += f.n; T.sched.sort((a, b) => b.m - a.m); if (f.half) spend(Math.round(f.n * G.prices.ticket / 2), "discounts"); } }
    else if (f.k === "snowOn") { if (G.day >= f.day) G.snowOn = true; else keep.push(f); }
    else if (f.k === "pay") { if (G.day >= f.day) G.budget.pay = f.prev; else keep.push(f); }
    else if (f.k === "power") { if (G.day < f.day) { keep.push(f); continue; } if (G.day === f.day) { G.lifts.forEach(L => { if (L.build <= 0) L.broken = 4; }); setTimeout(() => toast("⚡ Power cut! Lifts are down until about 11:00", "bad"), 800); } }
  }
  G.fx = keep; rebuildNet();
}

// ---------- event flow ----------
function maybeEvent() {
  if (!G || G.sandbox || G.ev || G.day < 3 || (G.scen && G.scen.done)) return;
  if (G.day - (G.lastEv || 0) < 3 || Math.random() > 0.3) return;
  const pool = EVENTS.filter(e => { try { return e.can(); } catch (er) { return false; } }); if (!pool.length) return;
  let r = Math.random() * pool.reduce((a, e) => a + e.w, 0), E = pool[0]; for (const e of pool) if ((r -= e.w) <= 0) { E = e; break; }
  G.ev = { id: E.id, d: E.mk() }; G.lastEv = G.day;
  setSpeed(0); openPanel("event"); sfx("event");
}
function eventHtml() {
  if (!G.ev) return `<p class="muted">No news right now.</p><div class="btns"><button class="btn" data-p="close">Close</button></div>`;
  const E = EVENTS.find(e => e.id === G.ev.id);
  return `<div class="evcard"><h2>${E.title}</h2><p>${E.text(G.ev.d)}</p><div class="evch">` + E.ch.map((c, i) => `<button class="btn ${i === 0 ? "pri" : ""}" data-ev="${i}">${c.l}</button>`).join("") + `</div></div>`;
}
function chooseEvent(i) {
  const E = G.ev && EVENTS.find(e => e.id === G.ev.id); if (!E) return closePanel();
  let msg = ""; try { msg = E.ch[i].f(G.ev.d); } catch (e) { console.error(e); }
  G.ev = null; closePanel(); if (msg) toast(msg, /Ouch|Walkout|🚨|dipped/.test(msg) ? "bad" : "good"); updateHud(); save();
}

// ---------- issues: what needs attention, tap to fly there ----------
function issues() {
  const out = [], add = (sev, txt, x, y, o) => out.push({ sev, txt, x, y, o });
  for (const L of G.lifts) {
    if (L.build > 0) continue;
    if (L.broken) add(3, `🔧 ${L.name} is broken down`, L.a.x, L.a.y, L);
    else if (L.hold) add(2, `💨 ${L.name} is on wind hold`, L.a.x, L.a.y, L);
    else if (!L.open) add(1, `⛔ ${L.name} is closed`, L.a.x, L.a.y, L);
    const w = L.queue ? L.queue.length / (LT[L.type].cap / 60) : 0; if (w > 8 && liftRunning(L)) add(2, `⏳ ${Math.round(w)} min line at ${L.name}: add a lift or upgrade it`, L.a.x, L.a.y, L);
  }
  for (const t of G.trails) {
    if (t.build > 0) continue; const m = t.pts[t.pts.length >> 1];
    if (t.open && trailDepth(t) < 20) add(2, `🪨 ${t.name} has too little snow: turn on snowmaking`, m.x, m.y, t);
    else if (!t.fed || t.V === Infinity) add(1, `🧭 ${t.name} isn't connected to a lift and the lodge`, m.x, m.y, t);
    if (t.ice > 0.5) add(1, `🧊 ${t.name} is icy: groom it`, m.x, m.y, t);
  }
  for (const b of G.blds) if (!b.served && b.build <= 0) add(2, `🚷 ${BT[b.type].name} can't be reached by guests`, b.x, b.y, b);
  if (G.today && G.today.turned > 20) add(3, `🅿️ ${G.today.turned} guests drove home: parking is full`, BASE.x + 120, BASE.y, null);
  const th = G.th || {}, lo = BASE;
  if ((th["Starving: no food on this part of the mountain"] || 0) > 5) add(2, "🍔 Guests are starving up the mountain: build a café near lift tops", lo.x, lo.y - 600, null);
  if ((th["Desperately need a toilet"] || 0) > 5) add(2, "🚻 Guests can't find toilets", lo.x, lo.y - 300, null);
  if ((th["Freezing cold, need to warm up"] || 0) > 5) add(1, "🥶 Guests are freezing: more places to warm up", lo.x, lo.y - 400, null);
  if ((th["No ski school for my first time"] || 0) > 5 && !has("school")) add(2, "🎓 First-timers want a ski school", lo.x, lo.y, null);
  if (G.cash < 0) add(3, "🏦 You're overdrawn: borrow or cut costs in Money", null, null, null);
  return out.sort((a, b) => b.sev - a.sev);
}
function issuesHtml() {
  const is = issues();
  return `<h4>Needs attention${is.length ? " (" + is.length + ")" : ""}</h4>` + (is.length ? is.slice(0, 10).map(i => `<div class="iss sev${i.sev}">${i.txt}${i.x !== null ? `<button class="loc" data-loc="${Math.round(i.x)},${Math.round(i.y)}">📍</button>` : ""}</div>`).join("") : `<div class="muted">All good. 👌</div>`);
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-loc]"); if (!b) return;
  const [x, y] = b.dataset.loc.split(",").map(Number); closePanel(); R3.flyTo(x, y, 700);
});

// ---------- follow-cam ----------
var followG = null;
function toggleFollow(g) { followG = followG === g ? null : g; if (followG) { closeInsp(); toast("🎥 Following " + g.name + " · drag the map to stop", "", { label: "Stop", fn: () => followG = null }); R3.flyTo(g.x, g.y, 260); } }
addEventListener("pointerdown", e => { if (followG && e.target.tagName === "CANVAS") followG = null; });
function lifeFrame(dt) {
  const g = followG; if (!g) return;
  if (g.st === "gone" || !guests.includes(g)) { followG = null; toast(g.name + " went home"); return; }
  const k = 1 - Math.exp(-dt * 3); R3.C.tx += (g.x - R3.C.tx) * k; R3.C.tz += (g.y - R3.C.tz) * k;
  if (R3.C.dist > 400) R3.C.dist += (260 - R3.C.dist) * k * 0.5;
}

// chain into the UI's hooks
{ const f0 = typeof frameExtra === "function" ? frameExtra : null; frameExtra = function (dt) { if (f0) f0(dt); lifeFrame(dt); }; }
{ const a0 = typeof afterDayExtra === "function" ? afterDayExtra : null; afterDayExtra = function (r) { if (a0) a0(r); if (!r || !r.season) maybeEvent(); }; }
