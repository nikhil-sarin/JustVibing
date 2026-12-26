"use strict";
// ---------- screen, overlay canvas, picking ----------
const ov = $("ov"), ctx = ov.getContext("2d"), cv = $("map");
let W = 0, Hh = 0, DPR = 1;
function resize() { DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; Hh = innerHeight; ov.width = W * DPR; ov.height = Hh * DPR; R3.resize(); }
addEventListener("resize", resize);
const toWorld = (sx, sy) => { const p = R3.pick(sx, sy); return p && p.inMap ? { x: p.x, y: p.y } : null; };
const toScreen = (x, y, h) => R3.proj(x, y, h);
const isTouch = matchMedia("(pointer: coarse)").matches;
let sel = null, speed = 0, lastSpeed = 1, treesDirty = false, slopeView = false;
function repaintTreesSoon() { treesDirty = true; }
const hrsStr = h => h <= 0 ? "done" : h < 1 ? Math.max(5, Math.round(h * 60 / 5) * 5) + " min" : (Math.round(h * 2) / 2) + " h";
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// ---------- speed ----------
const SPEEDS = [0, 120, 360, 1000];
function setSpeed(s) {
  speed = s; if (s) lastSpeed = s;
  $("pauseBtn").classList.toggle("paused", s === 0); $("pauseBtn").textContent = s === 0 ? "▶" : "❚❚";
  $("ffBtn").textContent = "▶".repeat(lastSpeed) + " " + lastSpeed + "×"; $("ffBtn").classList.toggle("on", s > 0); updateHint();
}
$("pauseBtn").onclick = () => setSpeed(speed ? 0 : lastSpeed);
$("ffBtn").onclick = () => setSpeed(speed ? speed % 3 + 1 : lastSpeed);

// ---------- side controls ----------
$("homeBtn").onclick = () => R3.goHome();
$("compass").onclick = () => R3.flyTo(R3.C.tx, R3.C.tz, R3.C.dist, 0, 0);
$("zin").onclick = () => R3.zoomBy(1 / 1.5, W / 2, Hh / 2); $("zout").onclick = () => R3.zoomBy(1.5, W / 2, Hh / 2);
$("slopeBtn").onclick = () => { slopeView = !slopeView; $("slopeBtn").classList.toggle("on", slopeView); R3.setOverlay(slopeView || BM.kind === "trail"); toast(slopeView ? "📐 Slope map: green easy · blue intermediate · black advanced · purple expert · red cliff" : "📐 Slope map off"); };
$("menuBtn").onclick = () => openPanel("menu");
$("stat").onclick = () => openPanel("resort");
document.querySelectorAll("#dock [data-panel]").forEach(b => b.onclick = () => panelTab === b.dataset.panel ? closePanel() : openPanel(b.dataset.panel));
$("buildBtn").onclick = () => $("sheet").classList.contains("on") ? closeBuild() : openBuild();

// ---------- build catalogue ----------
let btab = "lift";
const LIFT_BLURB = { carpet: "A conveyor for first-timers on a gentle slope", tbar: "Cheap drag lift for short, gentle hills", double: "Classic chairlift: steady and affordable", quad: "Fast detachable chair, big capacity", gondola: "Long, fast, keeps running in wind" };
const TRAIL_CARDS = [
  { t: 0, i: "●", n: "Green run", d: "Auto-routed so it stays gentle, even on steep ground (it will wind back and forth)" },
  { t: 1, i: "■", n: "Blue run", d: "Auto-routed intermediate cruiser" },
  { t: 2, i: "◆", n: "Black run", d: "Auto-routed, steep and direct" },
  { t: 3, i: "◆◆", n: "Expert line", d: "Straight down the steepest ground" },
  { t: "draw", i: "✏️", n: "Draw it yourself", d: "Freehand: draw the line with your finger" }];
function openBuild(tab) {
  closeInsp(); closePanel(); if (tab) btab = tab; else if (G.lifts.length && !G.trails.length) btab = "trail";
  renderCards(); $("sheet").classList.add("on"); $("buildBtn").classList.add("on");
}
function closeBuild() { $("sheet").classList.remove("on"); $("buildBtn").classList.remove("on"); }
function renderCards() {
  document.querySelectorAll("#btabs button").forEach(b => b.classList.toggle("on", b.dataset.t === btab));
  const price = c => G.sandbox ? "free" : c < 0 ? "+" + fmt$(-c) : fmt$(c), poor = c => !G.sandbox && G.cash + 4e6 < c;
  let h = "";
  if (btab === "lift") for (const [k, T] of Object.entries(LT)) { const lk = locked("lift", k);
    h += `<button class="card2 ${lk ? "lock" : poor(T.cost) ? "poor" : ""}" data-k="lift" data-ty="${k}"><span class="i">${T.icon}</span><b>${T.name}</b><small>${LIFT_BLURB[k]}</small><small>${T.cap.toLocaleString()}/h · up to ${fmtM(T.max)}</small><span class="pr">${lk ? "🔒 " + lk : "from " + price(T.cost + T.perM * Math.min(T.max, LIFT_LEN[k]))}</span></button>`; }
  else if (btab === "trail") for (const c of TRAIL_CARDS) { const D = DIFF[c.t] || null, lk = c.t === 3 ? locked("trail", 3) : "";
    h += `<button class="card2 ${lk ? "lock" : ""}" data-k="trail" data-ty="${c.t}"><span class="i" style="color:${D ? D.c : "#fff"};${c.t === 2 || c.t === 3 ? "text-shadow:0 0 1px #fff,0 0 3px #fff" : ""}">${c.i}</span><b>${c.n}</b><small>${c.d}</small><span class="pr">${lk ? "🔒 " + lk : "≈ $25k per km"}</span></button>`; }
  else for (const [k, B] of Object.entries(BT)) { if (k === "lodge") continue; const lk = locked("bld", k);
    h += `<button class="card2 ${lk ? "lock" : poor(B.cost) ? "poor" : ""}" data-k="bld" data-ty="${k}"><span class="i">${B.icon}</span><b>${B.name}</b><small>${B.info.split(/[.:]/)[0]}</small><span class="pr">${lk ? "🔒 " + lk : price(B.cost)}</span></button>`; }
  $("bcards").innerHTML = h;
}
$("btabs").onclick = e => { const t = e.target.closest("button"); if (t) { btab = t.dataset.t; renderCards(); } };
$("sheet").onclick = e => {
  if (e.target.dataset.a === "close") return closeBuild();
  const c = e.target.closest(".card2"); if (!c) return; const k = c.dataset.k, ty = c.dataset.ty;
  const lk = locked(k, k === "trail" ? +ty : ty); if (lk) { toast("🔒 " + lk, "bad"); return; }
  closeBuild(); startBuild(k, k === "trail" ? (ty === "draw" ? "draw" : +ty) : ty);
};
// progression hook (filled in by the progression system)
function locked(kind, type) { return typeof unlockReason === "function" ? unlockReason(kind, type) : ""; }

// ---------- build mode ----------
// Everything is placed with big draggable handles; one finger always pans, so nothing gets built by accident.
let BM = { kind: null };
const centerGround = () => toWorld(W / 2, Hh * 0.46) || { x: R3.C.tx, y: R3.C.tz };
function startBuild(kind, type, opts = {}) {
  closeInsp(); endBuild(true);
  BM = { kind, type, a: null, b: null, via: [], diff: 1, draw: false, pts: null, stats: null, busy: false, edit: opts.edit || null, pos: null, token: 0 };
  $("dock").classList.add("hide"); $("bbar").classList.remove("hide"); document.body.classList.add("building");
  R3.setOverlay(kind === "trail" || slopeView); R3.setMarkers(kind === "trail" || kind === "lift" ? kind : null);
  if (kind === "lift") {
    BM.a = opts.a || (G.lifts.length ? centerGround() : firstLiftBottom()); BM.b = opts.b || autoLiftTop(type, BM.a); frameAB();
  } else if (kind === "trail") {
    BM.draw = type === "draw"; BM.diff = BM.draw ? 1 : type;
    if (!BM.draw) { BM.a = opts.a || defaultTrailStart(); BM.b = opts.b || defaultTrailEnd(BM.a); frameAB(); reroute(); }
  } else { $("cross").classList.remove("hide"); BM.pos = centerGround(); if (!opts.keepView && R3.dist > 1500) R3.flyTo(R3.C.tx, R3.C.tz, 1100); }
  renderHandles(); renderBar(); updatePreview(); updateHint();
}
function endBuild(silent) {
  BM = { kind: null }; document.body.classList.remove("building"); $("bbar").classList.add("hide"); $("dock").classList.remove("hide"); $("cross").classList.add("hide"); $("handles").innerHTML = "";
  R3.setPreview(null); R3.setOverlay(slopeView); R3.setMarkers(null); if (!silent) updateHint();
}
// frame both ends, nudged so they sit in the clear space above the build bar
function frameAB() {
  const len = Math.hypot(BM.b.x - BM.a.x, BM.b.y - BM.a.y), land = innerWidth > innerHeight, yaw = R3.C.yaw, push = len * (land ? 0.32 : 0.22) + 120;
  R3.flyTo((BM.a.x + BM.b.x) / 2 + Math.sin(yaw) * push, (BM.a.y + BM.b.y) / 2 + Math.cos(yaw) * push, clamp(len * (land ? 2.1 : 1.9) + 400, 600, 4800));
}
function defaultTrailStart() {
  const c = centerGround(); let best = null, bs = 1e18;
  for (const L of G.lifts) { const n = L.entries ? L.entries.filter(e => e.k === "trail").length : 0, s = n * 1e7 + Math.hypot(L.b.x - c.x, L.b.y - c.y); if (s < bs) { bs = s; best = L; } }
  return best ? { x: best.b.x, y: best.b.y } : c;
}
function defaultTrailEnd(a) { const lo = lodge(); return { x: lo.x + clamp(a.x - lo.x, -25, 25), y: lo.y - 34 }; }
// snapping handles to the things trails connect to
const snapR = () => clamp(R3.dist / 18, 35, 140);
function snapStart(p) {
  let best = null, bd = snapR();
  for (const L of G.lifts) { const d = Math.hypot(L.b.x - p.x, L.b.y - p.y); if (d < bd) { bd = d; best = { x: L.b.x, y: L.b.y }; } }
  if (!best) for (const t of G.trails) { if (BM.edit === t) continue; const n = nearestOn(t.pts, t.cum, p.x, p.y); if (n.d < snapR() * 0.6) { const q = posAt(t.pts, t.cum, n.s); best = { x: q.x, y: q.y }; } }
  return best || p;
}
function snapEnd(p) {
  let best = null, bd = snapR(); const lo = lodge();
  for (const L of G.lifts) { const d = Math.hypot(L.a.x - p.x, L.a.y - p.y); if (d < bd) { bd = d; best = { x: L.a.x, y: L.a.y + 10 }; } }
  if (lo && Math.hypot(lo.x - p.x, lo.y - p.y) < 50 + snapR()) best = { x: lo.x + clamp(p.x - lo.x, -25, 25), y: lo.y - 34 };
  if (!best) for (const t of G.trails) { if (BM.edit === t) continue; const n = nearestOn(t.pts, t.cum, p.x, p.y); if (n.d < snapR() * 0.6) { const q = posAt(t.pts, t.cum, n.s); best = { x: q.x, y: q.y }; } }
  return best || p;
}
function reroute() {
  if (BM.kind !== "trail" || BM.draw || !BM.a || !BM.b) return;
  const tok = ++BM.token; BM.busy = true; renderBar();
  setTimeout(() => { if (tok !== BM.token || BM.kind !== "trail") return;
    const pts = routeTrail(BM.a, BM.b, BM.diff, BM.via); BM.pts = pts; BM.stats = pts ? trailStats(pts) : { err: "No route found: try moving the ends" };
    if (pts && BM.stats.err) BM.stats.err += " – try another difficulty or move the ends";
    BM.busy = false; updatePreview(); renderBar(); }, 40);
}
function curStats() {
  if (BM.kind === "lift") return liftStats(BM.type, BM.a, BM.b);
  if (BM.kind === "trail") return BM.stats;
  if (BM.kind === "bld") return BM.pos ? { err: bldOK(BM.type, BM.pos.x, BM.pos.y), cost: BT[BM.type].cost } : { err: "Point at the mountain" };
}
function costOf(s) {
  let c = s ? s.cost || 0 : 0; if (G.sandbox) return 0;
  if (BM.edit) c = Math.max(0, c - Math.round((BM.edit.spent || 0) * (BM.edit.build > 0 ? 0.8 : 0.25)));   // trade-in for the old one
  return c;
}
function renderBar() {
  if (!BM.kind) return; const s = curStats(), pills = [], chips = []; let title = "";
  if (BM.kind === "lift") { const T = LT[BM.type]; title = T.icon + " " + (BM.edit ? (BM.edit.type === BM.type ? "Move " : "Upgrade ") + BM.edit.name : T.name);
    pills.push(fmtM(s.len), "+" + Math.round(s.rise) + " m", T.cap.toLocaleString() + "/h", (s.ride / 60).toFixed(1) + " min ride", "🚧 " + hrsStr(T.hrs));
    for (const k of Object.keys(LT)) if (!locked("lift", k)) chips.push(`<button data-ty="${k}" class="${k === BM.type ? "on" : ""}">${LT[k].icon} ${LT[k].name.split(" ").pop()}</button>`);
  } else if (BM.kind === "trail") { title = "⛷️ " + (BM.edit ? "Reroute " + BM.edit.name : BM.draw ? "Draw a trail" : "New trail");
    if (BM.busy) pills.push('<span class="busy"></span> planning route…');
    else if (s && s.len) { const D = DIFF[s.diff]; pills.push(`<span style="color:${D.c === "#111827" ? "#fff" : D.c}">${D.sym}</span> ${D.n}`, fmtM(s.len), "↓ " + Math.round(s.drop) + " m", "steepest " + Math.round(s.maxG * 100) + "%", "🚧 " + hrsStr(buildHrs(s.len))); if (s.trees > 40) pills.push("🌲 " + fmtM(s.trees) + " cleared"); }
    else if (BM.draw) pills.push("Draw downhill from a lift top ⬇️ to the lodge 🏁 or a lift bottom");
    DIFF.forEach((D, i) => { if (!locked("trail", i)) chips.push(`<button data-df="${i}" class="${!BM.draw && BM.diff === i ? "on" : ""}"><span style="color:${D.c};${i >= 2 ? "text-shadow:0 0 2px #fff" : ""}">${D.sym}</span> ${D.n.split(" ")[0]}</button>`); });
    chips.push(`<button data-df="draw" class="${BM.draw ? "on" : ""}">✏️ Draw</button>`);
    if (!BM.draw && BM.via.length) chips.push(`<button data-df="clear">✕ waypoints</button>`);
  } else { const B = BT[BM.type]; title = B.icon + " " + B.name; pills.push(BM.type === "chalet" ? "+$1.5k/day tax" : fmt$(B.up) + "/day upkeep", "🚧 " + hrsStr(B.hrs)); }
  const cost = costOf(s), err = s && s.err, afford = G.sandbox || G.cash - cost >= -4e6, ok = !err && afford && !BM.busy && (BM.kind !== "trail" || BM.pts || (BM.draw && BM.stats));
  $("bbar").innerHTML = `<div class="t"><b>${title}</b><button class="x" data-a="cancel">✕</button></div>` +
    `<div class="stats">${pills.map(p => `<span class="pill">${p}</span>`).join("")}${err ? `<span class="pill e">⛔ ${esc(err)}</span>` : !afford ? `<span class="pill e">Not enough money (even with credit)</span>` : ""}</div>` +
    (chips.length ? `<div class="chips">${chips.join("")}</div>` : "") +
    `<div class="acts"><button class="big" data-a="cancel">Cancel</button><button class="big go" data-a="build" ${ok ? "" : "disabled"}>${BM.edit ? "Rebuild" : cost < 0 ? "Sell" : "Build"} ${cost ? (cost < 0 ? "+" + fmt$(-cost) : fmt$(cost)) : G.sandbox ? "(free)" : ""}</button></div>`;
}
$("bbar").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.a === "cancel") return endBuild();
  if (b.dataset.a === "build") return doBuild();
  if (b.dataset.ty) { BM.type = b.dataset.ty; const s = liftStats(BM.type, BM.a, BM.b); if (s.err && /long|steep/i.test(s.err)) BM.b = autoLiftTop(BM.type, BM.a); renderBar(); updatePreview(); renderHandles(); }
  if (b.dataset.df) { const v = b.dataset.df;
    if (v === "clear") { BM.via = []; renderHandles(); reroute(); return; }
    if (v === "draw") { BM.draw = true; BM.pts = null; BM.stats = null; BM.via = []; renderHandles(); updatePreview(); renderBar(); updateHint(); return; }
    BM.diff = +v; if (BM.draw) { BM.draw = false; if (!BM.a) { BM.a = defaultTrailStart(); BM.b = defaultTrailEnd(BM.a); } } renderHandles(); reroute(); updateHint(); }
};
function doBuild() {
  const s = curStats(); if (!s || s.err) return; let o = null; const old = BM.edit;
  if (old) demolish(old);
  if (BM.kind === "lift") { o = addLift(BM.type, BM.a, BM.b); }
  else if (BM.kind === "trail") { o = addTrail(BM.pts); if (o && old) { o.name = old.name; o.groomOn = old.groomOn; } }
  else { o = addBuilding(BM.type, BM.pos.x, BM.pos.y); }
  if (!o) { toast("Couldn't build that here", "bad"); return; }
  if (old && o.kind === "lift") o.name = old.name;
  noteBuild(o); const kind = BM.kind, name = o.name || BT[o.type].name; endBuild();
  sfx("build");
  if (kind === "lift" && !old) toast(`🚧 ${name}: open in ${hrsStr(o.build)}`, "good", { label: "⛷️ Add a trail", fn: () => startBuild("trail", 0, { a: { x: o.b.x, y: o.b.y } }) }, { label: "Undo", fn: doUndo });
  else toast(`🚧 ${name}: open in ${hrsStr(o.build)}`, "good", { label: "Undo", fn: doUndo });
  updateHint();
}
function doUndo() { const o = undoLast(); if (o) { toast("↩️ Undone: " + (o.name || BT[o.type].name) + " (refunded)"); closeInsp(); } else toast("Too late to undo", "bad"); }
function updatePreview() {
  if (BM.kind === "trail") R3.setPreview("trail", BM.pts || drawPts);
  else if (BM.kind === "lift") R3.setPreview("lift", [BM.a, BM.b], !liftStats(BM.type, BM.a, BM.b).err);
  else if (BM.kind === "bld" && BM.pos) R3.setPreview("bld", { type: BM.type, x: BM.pos.x, y: BM.pos.y }, !bldOK(BM.type, BM.pos.x, BM.pos.y));
  else R3.setPreview(null);
}

// ---------- handles ----------
function handleList() {
  const L = [];
  if (BM.kind === "lift") { L.push({ k: "a", c: "a", t: "▲", lab: "Bottom" }, { k: "b", c: "b", t: "▲", lab: "Top" }); }
  if (BM.kind === "trail" && !BM.draw && BM.a) { L.push({ k: "a", c: "a", t: "▼", lab: "Start" }, { k: "b", c: "b", t: "🏁", lab: "Finish" }); BM.via.forEach((v, i) => L.push({ k: "v" + i, c: "v", t: i + 1 })); }
  return L;
}
function renderHandles() {
  $("handles").innerHTML = handleList().map(h => `<div class="hd ${h.c}" data-k="${h.k}">${h.t}${h.lab ? `<i>${h.lab}</i>` : ""}</div>`).join(""); placeHandles();
}
const hpos = k => k[0] === "v" ? BM.via[+k.slice(1)] : BM[k];
function placeHandles() {
  for (const el of $("handles").children) { const p = hpos(el.dataset.k); if (!p) continue; const s = toScreen(p.x, p.y, H(p.x, p.y) + 2);
    el.style.display = s.ok ? "" : "none"; el.style.left = s.x + "px"; el.style.top = s.y + "px"; }
}
let hdrag = null;
$("handles").addEventListener("pointerdown", e => {
  const el = e.target.closest(".hd"); if (!el) return; e.stopPropagation(); el.setPointerCapture(e.pointerId);
  hdrag = { el, k: el.dataset.k, x0: e.clientX, y0: e.clientY, moved: false, off: e.pointerType === "touch" ? 30 : 0 }; el.classList.add("drag");
});
$("handles").addEventListener("pointermove", e => {
  if (!hdrag) return; if (Math.hypot(e.clientX - hdrag.x0, e.clientY - hdrag.y0) > 6) hdrag.moved = true; if (!hdrag.moved) return;
  const w = toWorld(e.clientX, e.clientY - hdrag.off); if (!w) return; const p = hpos(hdrag.k); p.x = w.x; p.y = w.y; placeHandles();
  if (BM.kind === "lift") { renderBarSoon(); updatePreview(); }
});
function handleUp() {
  if (!hdrag) return; const { k, moved, el } = hdrag; hdrag = null; el.classList.remove("drag");
  if (!moved) { if (k[0] === "v") { BM.via.splice(+k.slice(1), 1); renderHandles(); reroute(); } return; }
  if (BM.kind === "trail") { if (k === "a") BM.a = snapStart(BM.a); if (k === "b") BM.b = snapEnd(BM.b); placeHandles(); reroute(); }
  else renderBar();
}
$("handles").addEventListener("pointerup", handleUp); $("handles").addEventListener("pointercancel", handleUp);
let barT = 0; function renderBarSoon() { const n = performance.now(); if (n - barT > 80) { barT = n; renderBar(); } }

// ---------- map input ----------
// one finger: pan (or draw in freehand mode) · tap: select / add waypoint / move a lift end / aim a building
// two fingers: pan, pinch to zoom, twist to rotate · mouse: right-drag rotates and tilts, wheel zooms
const ptrs = new Map(); let pinch = null, panning = false, rotating = null, downAt = null, drawPts = null;
function twoInfo() { const [a, b] = [...ptrs.values()]; return { d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, ang: Math.atan2(b.y - a.y, b.x - a.x) }; }
cv.addEventListener("pointerdown", e => {
  cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if ($("sheet").classList.contains("on")) closeBuild();
  if (ptrs.size === 2) { pinch = twoInfo(); R3.panStart(pinch.cx, pinch.cy); panning = false; if (drawPts) { drawPts = null; updatePreview(); } return; }
  if (ptrs.size > 2) return;
  downAt = { x: e.clientX, y: e.clientY };
  if (e.button === 2 || e.button === 1) { rotating = { x: e.clientX, y: e.clientY }; return; }
  if (BM.kind === "trail" && BM.draw) { const w = toWorld(e.clientX, e.clientY); if (w) { drawPts = [snapStart(w)]; BM.stats = null; BM.pts = null; return; } }
  panning = true; R3.panStart(e.clientX, e.clientY);
});
cv.addEventListener("pointermove", e => {
  if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptrs.size >= 2) { const n = twoInfo(); R3.panMove(n.cx, n.cy); R3.zoomBy(pinch.d / n.d); let da = n.ang - pinch.ang; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; if (Math.abs(da) < 0.5) R3.rotateBy(-da); pinch = n; R3.panStart(n.cx, n.cy); return; }
  if (rotating) { R3.rotateBy(-(e.clientX - rotating.x) * 0.006); R3.tiltBy((e.clientY - rotating.y) * 0.003); rotating = { x: e.clientX, y: e.clientY }; return; }
  if (drawPts) { const w = toWorld(e.clientX, e.clientY); if (!w) return; const l = drawPts[drawPts.length - 1]; if (Math.hypot(w.x - l.x, w.y - l.y) > Math.max(5, R3.dist / 160)) { drawPts.push(w); updatePreview(); } return; }
  if (panning) R3.panMove(e.clientX, e.clientY);
});
function pointerUp(e) {
  if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId);
  if (pinch) { if (ptrs.size < 2) pinch = null; panning = false; if (ptrs.size === 1) { const [q] = [...ptrs.values()]; panning = true; R3.panStart(q.x, q.y); } return; }
  if (rotating) { rotating = null; return; }
  const moved = downAt ? Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) : 99;
  if (drawPts) { const pts = drawPts; drawPts = null;
    if (pts.length < 3) { updatePreview(); return; }
    pts[pts.length - 1] = snapEnd(pts[pts.length - 1]); BM.pts = pts; BM.stats = trailStats(pts); BM.a = null; updatePreview(); renderBar(); return; }
  panning = false; if (moved > 8) return;
  tap(e.clientX, e.clientY);
}
cv.addEventListener("pointerup", pointerUp); cv.addEventListener("pointercancel", pointerUp);
cv.addEventListener("contextmenu", e => e.preventDefault());
cv.addEventListener("wheel", e => { e.preventDefault(); R3.zoomBy(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
function tap(sx, sy) {
  const w = toWorld(sx, sy);
  if (BM.kind === "trail" && !BM.draw) { if (!w || !BM.pts) return;   // add a waypoint the route must pass through, in order along the current line
    const s = trailStats(BM.pts), n = nearestOn(s.pts, s.cum, w.x, w.y), order = BM.via.map(v => nearestOn(s.pts, s.cum, v.x, v.y).s); let i = 0; while (i < order.length && order[i] < n.s) i++;
    BM.via.splice(i, 0, w); renderHandles(); reroute(); return; }
  if (BM.kind === "lift") { if (!w) return; const da = Math.hypot(w.x - BM.a.x, w.y - BM.a.y), db = Math.hypot(w.x - BM.b.x, w.y - BM.b.y); BM[da < db ? "a" : "b"] = w; placeHandles(); renderBar(); updatePreview(); return; }
  if (BM.kind === "bld") { if (w) R3.flyTo(w.x, w.y); return; }
  clickSelect(sx, sy);
}
addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT") return;
  if (e.key === " ") { setSpeed(speed ? 0 : lastSpeed); e.preventDefault(); }
  if (e.key === "Escape") { if (BM.kind) endBuild(); else { closeInsp(); if (!$("panel").classList.contains("must")) closePanel(); closeBuild(); } }
  if (e.key === "Enter" && BM.kind) doBuild();
  if (e.key >= "1" && e.key <= "3") setSpeed(+e.key); if (e.key === "h") R3.goHome(); if (e.key === "q") R3.rotateBy(-0.3); if (e.key === "e") R3.rotateBy(0.3);
  if (e.key === "b") openBuild(); if ((e.ctrlKey || e.metaKey) && e.key === "z") doUndo();
});

// ---------- selection + inspector ----------
function clickSelect(sx, sy) {
  let best = null, bd = isTouch ? 34 : 24;
  const near = (x, y, h) => { const p = toScreen(x, y, h); return p.ok ? Math.hypot(p.x - sx, p.y - sy) : 1e9; };
  if (R3.dist < 900) for (const g of guests) if (g.st !== "gone" && g.st !== "in" && g.st !== "lift") { const d = near(g.x, g.y); if (d < bd * 0.6) { bd = d; best = g; } }
  if (!best) for (const b of G.blds) { const d = Math.min(near(b.x, b.y), near(b.x, b.y, H(b.x, b.y) + BT[b.type].size * 0.6)); if (d < Math.max(bd, 44)) { bd = d; best = b; } }
  if (!best) for (const L of G.lifts) for (let k = 0; k <= 20; k++) { const x = lerp(L.a.x, L.b.x, k / 20), y = lerp(L.a.y, L.b.y, k / 20), d = near(x, y, H(x, y) + 8); if (d < bd) { bd = d; best = L; } }
  if (!best) for (const t of G.trails) for (let i = 0; i < t.pts.length; i += 3) { const d = near(t.pts[i].x, t.pts[i].y); if (d < bd) { bd = d; best = t; } }
  if (best) select(best); else closeInsp();
}
let inspMore = false;
function select(o) { if (sel !== o) inspMore = false; sel = o; closeBuild(); renderInsp(); R3.refresh(); if (typeof onSelect === "function") onSelect(o); }
function closeInsp() { if (sel) R3.refresh(); sel = null; $("insp").classList.remove("on"); if (typeof onSelect === "function") onSelect(null); }
const row = (a, b) => `<div class="row"><span>${a}</span><span>${b}</span></div>`;
const bar = (v, c) => `<div class="bar"><i style="width:${Math.round(clamp(v, 0, 1) * 100)}%;background:${c || (v > 0.66 ? "var(--green)" : v > 0.33 ? "var(--gold)" : "var(--red)")}"></i></div>`;
const kv = items => `<div class="kv">${items.map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join("")}</div>`;
const stat = (t, c) => `<span class="status ${c || ""}">${t}</span>`;
function renderInsp() {
  const o = sel, p = $("insp"); if (!o) return closeInsp(); let head = "", body = "", more = "";
  if (o.kind === "trail") {
    if (!G.trails.includes(o)) return closeInsp(); const D = DIFF[o.diff], c = trailCond(o);
    const st = o.build > 0 ? stat("🚧 " + hrsStr(o.build), "y") : !o.open ? stat("Closed", "r") : trailDepth(o) < 20 ? stat("No snow", "r") : stat("Open", "g");
    head = `<span class="tag" style="background:${D.c};${o.diff === 2 ? "box-shadow:0 0 0 1px #fff4" : ""}">${D.sym}</span><span class="nm">${esc(o.name)}</span>${st}`;
    body = kv([["Length", fmtM(o.len)], ["Snow", Math.round(c.d) + " cm"], ["Quality", Math.round(c.q * 100) + "%"]]) +
      (o.V === Infinity && o.build <= 0 ? `<div class="err">⚠ Dead end: no way back to the base from here</div>` : "") +
      `<div class="btns"><button class="btn" data-a="toggle">${o.open ? "⛔ Close" : "✅ Open"}</button><button class="btn" data-a="groom">${o.groomOn ? "🚜 Grooming on" : "🚜 Grooming off"}</button>` +
      (o.cannons < 1 ? `<button class="btn" data-a="snow">❄️ Snow guns ${fmt$(Math.ceil(o.len / 40 * 0.25) * 25000)}</button>` : "") +
      `<button class="btn" data-a="reroute">🧭 Reroute</button></div>`;
    more = row("Difficulty", D.n) + row("Vertical drop", Math.round(o.drop) + " m") + row("Steepest pitch", Math.round(o.maxG * 100) + "%") + row("Conditions", c.notes.join(", ") || "Packed") +
      row("Skiers now / runs today", o.load + " / " + Math.round(o.runs)) + row("Way home", o.V === Infinity ? `<span class="err">None!</span>` : o.ltb === 0 ? "Skis to the base" : o.ltb + " lift ride" + (o.ltb > 1 ? "s" : "")) +
      (o.V > o.diff && o.V < Infinity ? row("Hardest trail to get home", DIFF[o.V].n) : "") + row("Snowmaking", o.cannons ? Math.round(o.cannons * 100) + "% coverage" : "none") +
      `<div class="btns"><button class="btn" data-a="rename">✏️ Rename</button><button class="btn bad" data-a="demo">💣 Demolish</button></div>`;
  } else if (o.kind === "lift") {
    if (!G.lifts.includes(o)) return closeInsp(); const T = LT[o.type], wait = o.queue.length / (T.cap / 60);
    const st = o.build > 0 ? stat("🚧 " + hrsStr(o.build), "y") : o.broken ? stat("Broken", "r") : o.hold ? stat("Wind hold", "r") : !o.open ? stat("Closed", "r") : liftRunning(o) ? stat("Running", "g") : stat("Night");
    head = `<span>${T.icon}</span><span class="nm">${esc(o.name)}</span>${st}`;
    const tr = o.entries.filter(e => e.k === "trail");
    body = kv([["In line", o.queue.length + (o.queue.length ? " · " + Math.round(wait) + "m" : "")], ["Rides today", o.rides], ["Capacity", (T.cap / 1000).toFixed(1) + "k/h"]]) +
      (o.build <= 0 && !tr.length ? `<div class="err">⚠ No trail from the top yet</div>` : "") + (o.build <= 0 && !o.nearBase && o.V === Infinity ? `<div class="warn">Guests can't reach this lift yet</div>` : "") +
      `<div class="btns"><button class="btn pri" data-a="addtrail">⛷️ Add trail</button><button class="btn" data-a="toggle">${o.open ? "⛔ Close" : "✅ Open"}</button><button class="btn" data-a="move">↔️ Move</button><button class="btn" data-a="upgrade">⬆️ Change type</button></div>`;
    more = row("Type", T.name) + row("Length / rise", fmtM(o.len) + " / " + Math.round(o.rise) + " m") + row("Ride time", (o.len / T.speed / 60).toFixed(1) + " min") + row("Riding now", o.riders.length) +
      row("Average wait today", o.waitN ? (o.waitSum / o.waitN).toFixed(1) + " min" : "–") + row("Trails from the top", tr.map(e => `<span style="color:${DIFF[e.o.diff].c}">${DIFF[e.o.diff].sym}</span>`).join(" ") || "none") +
      row("Age", Math.floor(o.age) + " days") + row("Breakdown risk", (breakRate(o) * 100).toFixed(1) + "% / day") +
      `<div class="btns"><button class="btn" data-a="rename">✏️ Rename</button><button class="btn bad" data-a="demo">💣 Demolish</button></div>`;
  } else if (o.kind === "bld") {
    if (!G.blds.includes(o)) return closeInsp(); const B = BT[o.type];
    head = `<span>${B.icon}</span><span class="nm">${B.name}</span>${o.build > 0 ? stat("🚧 " + hrsStr(o.build), "y") : !o.served ? stat("Unreachable", "r") : stat("Open", "g")}`;
    body = `<div class="muted" style="margin-bottom:8px">${B.info}</div>` + kv([["Inside", B.cap ? o.inside + "/" + B.cap : "–"], ["Visits", o.visits], [B.food ? "Food sales" : "Upkeep", B.food ? fmt$(o.rev) : fmt$(B.up) + "/d"]]) +
      (!o.served ? `<div class="err">⚠ Guests can't get here: put it next to a trail, a lift top or the lodge.</div>` : "") +
      (o.type !== "lodge" ? `<div class="btns"><button class="btn bad" data-a="demo">💣 Demolish</button></div>` : "");
  } else if (o.st) {
    if (o.st === "gone") return closeInsp(); const where = o.st === "ski" ? "Skiing " + o.trail.name : o.st === "lift" ? "Riding " + o.lift.name : o.st === "queue" ? "In line for " + o.lift.name : o.st === "in" ? "Inside the " + BT[o.bld.type].name : "Walking";
    head = `<span class="tag" style="background:${SKC[o.skill]}">${SKILL[o.skill]}</span><span class="nm">${esc(o.name)}</span>${stat(Math.round(o.happy * 100) + "% happy", o.happy > 0.66 ? "g" : o.happy > 0.33 ? "y" : "r")}`;
    body = `<div class="muted">${where} · ${TRAITS[o.trait].i} ${TRAITS[o.trait].n}</div>` + (o.th.length ? `<div class="think">💭 “${esc(o.th[o.th.length - 1])}”</div>` : "") +
      `<div class="btns"><button class="btn pri" data-a="follow">${typeof followG !== "undefined" && followG === o ? "🎥 Stop following" : "🎥 Follow"}</button></div>`;
    more = row("Personality", TRAITS[o.trait].d) + row("Ticket", o.kind === "pass" ? "Season pass" : o.kind === "hotel" ? "Hotel guest" : "Day ticket") + row("Runs / vertical", Math.round(o.runs) + " / " + Math.round(o.vert) + " m") + row("Spent", fmt$(o.spent)) +
      row("Energy", bar(o.energy)) + row("Hunger", bar(1 - o.hunger)) + row("Toilet", bar(1 - o.bladder)) + row("Warmth", bar(1 - o.cold)) +
      `<h4>Thoughts</h4>` + (o.th.length ? o.th.slice().reverse().map(t => `<div class="think">“${esc(t)}”</div>`).join("") : `<div class="muted">…</div>`);
  }
  const html = `<div class="grab"></div><div class="shead"><h3>${head}</h3><button class="x" data-a="close">✕</button></div><div class="sbody">${body}` +
    (more ? (inspMore ? more + `<button class="more" data-a="more">Less ▴</button>` : `<button class="more" data-a="more">More details ▾</button>`) : "") + `</div>`;
  if (html !== p._html) { const sb = p.querySelector(".sbody"), sc = sb ? sb.scrollTop : 0; p.innerHTML = html; p._html = html; const nb = p.querySelector(".sbody"); if (nb) nb.scrollTop = sc; }
  p.classList.add("on");
}
// don't swap the inspector's contents while a finger is on it (that would swallow the tap)
let inspHold = false;
$("insp").addEventListener("pointerdown", () => inspHold = true); addEventListener("pointerup", () => setTimeout(() => inspHold = false, 60)); addEventListener("pointercancel", () => inspHold = false);
$("insp").onclick = e => {
  const b = e.target.closest("[data-a]"), o = sel; if (!b || !o) return; const a = b.dataset.a;
  if (a === "close") return closeInsp();
  if (a === "more") inspMore = !inspMore;
  if (a === "toggle") { o.open = !o.open; rebuildNet(); }
  if (a === "groom") o.groomOn = !o.groomOn;
  if (a === "snow") { const c = Math.ceil(o.len / 40 * 0.25) * 25000; spend(c, "construction"); o.cannons = Math.min(1, o.cannons + 0.25); o.spent += c; toast("❄️ Snow guns installed on " + o.name); }
  if (a === "rename") { const n = prompt("Name", o.name); if (n) o.name = n.slice(0, 28); }
  if (a === "demo") { if (confirm("Demolish " + (o.name || BT[o.type].name) + "?")) { const r = demolish(o); toast("💣 Demolished" + (r ? " (+" + fmt$(r) + " salvage)" : "")); closeInsp(); return; } }
  if (a === "reroute") return startBuild("trail", o.diff, { edit: o, a: { ...o.pts[0] }, b: { ...o.pts[o.pts.length - 1] } });
  if (a === "addtrail") return startBuild("trail", 0, { a: { x: o.b.x, y: o.b.y } });
  if (a === "move" || a === "upgrade") { startBuild("lift", o.type, { edit: o, a: { ...o.a }, b: { ...o.b } }); if (a === "upgrade") toast("Pick a lift type in the bar below"); return; }
  if (a === "follow" && typeof toggleFollow === "function") toggleFollow(o);
  renderInsp();
};

// ---------- panels ----------
let panelTab = null;
const PTABS = [["money", "💰 Money"], ["resort", "📊 Resort"], ["ops", "❄️ Snow"], ["goals", "🏆 Goals"], ["menu", "☰ Menu"]];
function openPanel(which) { closeBuild(); panelTab = which; $("panel").classList.toggle("fit", which === "event" || which === "season"); $("panel").classList.toggle("must", which === "event" || which === "season"); renderPanel(); $("panel").classList.add("on"); document.body.classList.add("paneled"); document.querySelectorAll("#dock [data-panel]").forEach(b => b.classList.toggle("on", b.dataset.panel === which)); }
$("pclose").onclick = () => closePanel();
// swipe the panel header down to dismiss it
{ let y0 = null; $("phead").addEventListener("touchstart", e => { y0 = e.touches[0].clientY; }, { passive: true }); $("phead").addEventListener("touchend", e => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 60 && !$("panel").classList.contains("must")) closePanel(); y0 = null; }, { passive: true }); }
function closePanel() { document.body.classList.remove("paneled"); panelTab = null; $("panel").classList.remove("on"); document.querySelectorAll("#dock [data-panel]").forEach(b => b.classList.remove("on")); }
function slider(id, label, val, min, max, step, show) { return `<div class="slider"><div class="l"><span>${label}</span><b>${show(val)}</b></div><input type="range" data-s="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`; }
function seg(id, label, val, opts) { return `<div class="slider"><div class="l"><span>${label}</span></div><div class="seg">${opts.map((o, i) => `<button data-g="${id}" data-v="${i}" class="${val === i ? "on" : ""}">${o}</button>`).join("")}</div></div>`; }
const SHOW = { food: v => Math.round(v * 100) + "%", marketing: v => fmt$(v) };
function renderPanel() {
  const special = panelTab === "report" || panelTab === "season" || panelTab === "event";
  const TITLES = { report: "📰 Daily report", season: "🏁 Season over", event: "📣 News" };
  $("ptabs").innerHTML = `<h3 class="ptitle">${TITLES[panelTab] || (PTABS.find(t => t[0] === panelTab) || [0, ""])[1]}</h3>`;
  let h = "";
  if (panelTab === "money") {
    const fair = fairPrice(), cats = { ...G.sled };
    h = `<div class="grid2"><div><h4>Prices</h4>` +
      slider("ticket", "Day ticket <span class='muted'>(fair ≈ " + fmt$(fair) + ")</span>", G.prices.ticket, 10, 250, 1, v => "$" + v) +
      slider("rental", "Rental gear", G.prices.rental, 0, 120, 1, v => "$" + v) + slider("lesson", "Ski lesson", G.prices.lesson, 0, 250, 5, v => "$" + v) +
      slider("food", "Food prices", G.prices.food, 0.6, 2, 0.05, SHOW.food) + slider("hotel", "Hotel room", G.prices.hotel, 60, 600, 10, v => "$" + v) +
      slider("pass", "Season pass", G.prices.pass, 99, 2000, 10, v => "$" + v) + slider("parking", "Parking per car", G.prices.parking, 0, 40, 1, v => "$" + v) +
      `<div class="muted" style="margin-top:6px">Expected visitors tomorrow: <b>${demand(G.fc[0], G.day + 1).n}</b></div>` +
      `<h4>Policies</h4>` + seg("pay", "Staff pay", G.budget.pay, ["Low", "Fair", "Generous"]) + seg("maint", "Lift maintenance", G.budget.maint, ["Minimal", "Standard", "Premium"]) +
      slider("marketing", "Marketing per day", G.budget.marketing, 0, 20000, 500, SHOW.marketing) +
      `<h4>Bank</h4>` + row("Loan", fmt$(G.loan) + " at 7%") + `<div class="btns"><button class="btn" data-p="borrow" ${G.loan >= 15e6 ? "disabled" : ""}>Borrow $1M</button><button class="btn" data-p="repay" ${G.loan <= 0 || G.cash < 1000000 ? "disabled" : ""}>Repay $1M</button></div><div class="muted">Credit line up to $15M; a build can also take you up to $4M overdrawn.</div>` +
      (typeof moneyExtra === "function" ? moneyExtra() : "") +
      `</div><div><h4>This season</h4>` + Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([k, v]) => row(k[0].toUpperCase() + k.slice(1), `<span style="color:${v < 0 ? "var(--red)" : "var(--green)"}">${fmt$(v)}</span>`)).join("") +
      row("<b>Operating profit</b>", fmt$(Object.entries(cats).filter(([k]) => k !== "construction").reduce((a, [, v]) => a + v, 0))) +
      `<h4>Cash (last 60 days)</h4><canvas class="chart" id="chCash"></canvas><h4>Guests per day</h4><canvas class="chart" id="chGuests"></canvas></div></div>`;
  } else if (panelTab === "resort") {
    const P = G.parts || {}, rep = G.lastReport, km = terrainKm(), active = guests.filter(g => g.st !== "gone");
    const bySk = [0, 0, 0, 0]; active.forEach(g => bySk[g.skill]++);
    h = `<div class="grid2"><div>` + (typeof issuesHtml === "function" ? issuesHtml() : "") + `<h4>Reputation ${starStr(G.rep)}</h4>` +
      [["Guest happiness", P.happy], ["Terrain", P.terrain], ["Lift lines", P.lifts], ["Snow conditions", P.snow], ["Services", P.svc], ["Safety", P.safety]].map(([a, v]) => row(a, v === undefined ? "–" : Math.round(v * 100) + "%" + bar(v))).join("") +
      `<h4>Terrain</h4>` + DIFF.map((d, i) => row(`<span style="color:${d.c};${i >= 2 ? "text-shadow:0 0 2px #fff" : ""}">${d.sym}</span> ${d.n}`, km[i].toFixed(1) + " km")).join("") + row("Lifts", G.lifts.length + " (" + G.lifts.reduce((a, L) => a + (L.build <= 0 ? LT[L.type].cap : 0), 0).toLocaleString() + "/h)") +
      row("Parking", parkingCars() + " cars") + row("Hotel rooms", hotelRooms()) + row("Season passes", G.passes) +
      `</div><div><h4>Right now</h4>` + row("Guests on the mountain", active.length) + SKILL.map((s, i) => row(`<span style="color:${SKC[i]}">●</span> ${s}`, bySk[i])).join("") +
      row("In lift lines", active.filter(g => g.st === "queue").length) + row("Today: arrived / turned away", G.today.arrived + " / " + G.today.turned) +
      `<h4>What guests are saying</h4>` + (Object.keys(G.th).length ? Object.entries(G.th).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => row("“" + k + "”", v)).join("") : `<div class="muted">Nothing yet.</div>`) +
      (rep ? `<h4>Yesterday (${rep.date})</h4>` + row("Guests", rep.guests) + row("Average happiness", Math.round(rep.happy * 100) + "%") + row("Average lift wait", rep.wait.toFixed(1) + " min") + row("Injuries", rep.inj) + row("Income / costs", fmt$(rep.inc) + " / " + fmt$(rep.exp)) : "") + `</div></div>`;
  } else if (panelTab === "ops") {
    h = `<div class="grid2"><div><h4>Forecast</h4>` +
      [G.wx, ...G.fc].map((w, i) => row((i === 0 ? "Today" : dateStr(G.day + i)) + " " + WX[w.type].i + " " + WX[w.type].n, Math.round(w.temp) + "° · " + w.wind + " km/h" + (w.precip ? " · " + w.precip + (w.type === "rain" ? " mm" : " cm") : ""))).join("") +
      `<p class="muted">Temperatures are at the base (${BASE_ALT} m); about 6.5° colder per 1000 m up. Chairlifts stop in high wind; gondolas keep running.</p>` +
      `<h4>Snowmaking</h4>` + seg("snowOn", "Snow guns run on cold nights", G.snowOn ? 1 : 0, ["Off", "On"]) + row("Trails with snow guns", G.trails.filter(t => t.cannons > 0).length + " / " + G.trails.length) +
      `<h4>Grooming</h4>` + row("Snowcats", countB("garage") * 2 + (countB("garage") ? "" : " (build a Groomer Garage)")) + row("Grooming capacity", fmtM(countB("garage") * 24000) + " / night") + row("Trails set to groom", fmtM(G.trails.filter(t => t.groomOn).reduce((a, t) => a + t.len, 0))) +
      `</div><div><h4>Snowpack by altitude</h4>` + G.snow.map((d, b) => ({ d, b })).filter(q => bandAlt(q.b) < 2700).reverse().map(q => row(bandAlt(q.b) + " m", Math.round(q.d) + " cm" + bar(q.d / 200, "#7fb2ff"))).join("") +
      `<h4>Trails</h4>` + G.trails.map(t => { const c = trailCond(t); return row(`<span style="color:${DIFF[t.diff].c}">${DIFF[t.diff].sym}</span> ${esc(t.name)}`, (trailOpen(t) ? "" : "⛔ ") + Math.round(c.d) + " cm · " + (c.notes[0] || "Packed")); }).join("") + `</div></div>`;
  } else if (panelTab === "goals") {
    h = (typeof goalsHtml === "function" ? goalsHtml() : "") + `<h4>Milestones</h4>` + GOALS.map(q => row((G.goals[q.id] === true ? "✅ " : "⬜ ") + q.t, fmt$(q.r))).join("") +
      `<h4>Records</h4>` + row("Most guests in a day", G.best.guests) + row("Total runs skied", Math.round(G.stat.runs).toLocaleString()) + row("Injuries", G.stat.injuries) + row("Turned away (parking)", G.stat.turned);
  } else if (panelTab === "menu") {
    h = `<p><b>Season ${G.year}</b>, ${dateStr(G.day)}. Progress saves every night.</p>` +
      `<div class="btns"><button class="btn" data-p="save">💾 Save now</button><button class="btn" data-p="sound">${typeof soundOn !== "undefined" && soundOn ? "🔊 Sound on" : "🔈 Sound off"}</button><button class="btn bad" data-p="new">Quit to title</button></div>` +
      `<h4>How to play</h4><div class="muted" style="font-size:13.5px;line-height:1.55">` +
      `<p><b>1. Build a lift.</b> Tap 🏗️ Build → Lifts and pick one. It appears with green (bottom) and red (top) handles: drag them, or tap the map to move the nearer end. Tap ✓ Build.</p>` +
      `<p><b>2. Add a trail.</b> Pick a Green, Blue or Black run: the game finds a line at that difficulty from a lift top to the lodge. Drag the ▼ start and 🏁 finish, tap the map to add waypoints it must pass through, or switch difficulty in the bar. ✏️ Draw lets you draw it by hand.</p>` +
      `<p><b>3. Guests</b> read your trail map. Beginners only ski greens, and nobody takes a trail that strands them above their level. Check each trail's “Way home”.</p>` +
      `<p><b>4. Services.</b> Rental shops and ski schools bring in beginners; cafés and toilets near trails keep everyone happy.</p>` +
      `<p><b>5. Snow.</b> Low trails melt in warm spells. Snow guns make snow on cold nights; snowcats from a Groomer Garage smooth trails overnight.</p>` +
      `<p><b>6. Money.</b> Set prices in Money. Weekends and holidays are busy. Season passes sell before each new season based on your reputation.</p>` +
      `<p><b>7. Competition.</b> A rival resort across the valley fights you for skiers. Beat their rating or their price to win a bigger share (📊 Resort shows the battle).</p>` +
      `<p><b>8. Decisions.</b> News arrives as cards: film crews, contests, storms, avalanche danger. Every choice has a trade-off.</p>` +
      `<p><b>9. Growth.</b> Express quads, gondolas, restaurants, hotels and expert terrain unlock as your rating and crowds grow. Sell 🏡 chalet plots near the village for quick cash and loyal locals.</p>` +
      `<p><b>10. Scenarios.</b> Each has bronze, silver and gold targets and a deadline. Win a medal to unlock the next one.</p>` +
      `<p><b>View.</b> Drag to pan, pinch to zoom, twist two fingers to rotate. 🏠 flies home, 🧭 faces north, 📐 shows slope steepness. Undo is offered right after each build.</p></div>`;
  } else if (panelTab === "report") {
    const r = G.lastReport; if (!r) return closePanel();
    h = `<h3>📰 ${r.date}</h3>` + kv([["Guests", r.guests], ["Happiness", Math.round(r.happy * 100) + "%"], ["Net", fmt$(r.inc - r.exp)]]) + row("Average lift wait", r.wait.toFixed(1) + " min") + row("Injuries", r.inj) + row("Turned away", r.turned || 0) +
      row("Rating", starStr(r.stars)) + `<h4>Money</h4>` + Object.entries(r.led).sort((a, b) => b[1] - a[1]).map(([k, v]) => row(k, fmt$(v))).join("") +
      `<h4>Top comments</h4>` + (r.th.length ? r.th.map(([k, v]) => row("“" + k + "”", v)).join("") : `<div class="muted">–</div>`);
  } else if (panelTab === "season") {
    const s = G.seasonReport;
    h = `<h3>🏁 Season ${s.year} complete!</h3>` + kv([["Visits", s.visits.toLocaleString()], ["Profit", fmt$(s.profit)], ["Rating", s.stars.toFixed(1) + "★"]]) + row("Busiest day", s.best) + row("Income", fmt$(s.inc)) + row("Operating costs", fmt$(s.exp)) + row("Spent on construction", fmt$(s.built)) +
      row("Off-season upkeep", fmt$(s.summer)) + row("Season passes sold for next season", G.passes) +
      `<p class="muted">Summer: lifts were serviced and construction finished. A new winter begins.</p><div class="btns"><button class="btn pri" data-p="close">Start season ${G.year}</button></div>`;
  } else if (panelTab === "event" && typeof eventHtml === "function") h = eventHtml();
  $("pbody").innerHTML = h; drawCharts();
}
function starStr(v) { v = clamp(v || 0, 0, 5); let s = ""; for (let i = 1; i <= 5; i++) s += v >= i - 0.25 ? "★" : v >= i - 0.75 ? "⯪" : "☆"; return `<span style="color:var(--gold)">${s}</span> ${v.toFixed(1)}`; }
$("pbody").oninput = e => { const k = e.target.dataset.s; if (!k) return; const v = +e.target.value; if (k === "marketing") G.budget.marketing = v; else G.prices[k] = v; e.target.previousElementSibling.querySelector("b").textContent = (SHOW[k] || (v => "$" + v))(v); };
$("pbody").onchange = () => { if (panelTab === "money") renderPanel(); };
$("panel").onclick = e => {
  const t = e.target.closest("[data-tab]"); if (t) return openPanel(t.dataset.tab);
  const el = e.target.closest("[data-p],[data-g],[data-ev]"); if (!el) return; const a = el.dataset.p, g = el.dataset.g;
  if (el.dataset.ev !== undefined && typeof chooseEvent === "function") return chooseEvent(+el.dataset.ev);
  if (g) { const v = +el.dataset.v; if (g === "snowOn") G.snowOn = !!v; else G.budget[g] = v; renderPanel(); return; }
  if (a === "close") closePanel(); if (a === "borrow") { if (G.loan < 15e6) { G.loan += 1000000; G.cash += 1000000; } renderPanel(); } if (a === "repay") { G.loan -= 1000000; G.cash -= 1000000; renderPanel(); }
  if (a === "save") { save(); toast("💾 Saved"); } if (a === "new") { save(); closePanel(); showTitle(); }
  if (a === "sound" && typeof toggleSound === "function") { toggleSound(); renderPanel(); }
  if (a && typeof panelAction === "function") panelAction(a, el);
};
function drawCharts() {
  const draw = (id, vals, col, zero) => { const c = $(id); if (!c) return; const r = c.getBoundingClientRect(); c.width = r.width * DPR; c.height = r.height * DPR; const x = c.getContext("2d"); x.scale(DPR, DPR);
    if (vals.length < 2) { x.fillStyle = "#fff8"; x.font = "12px system-ui"; x.fillText("Not enough days yet", 10, 20); return; }
    let lo = Math.min(...vals, zero ? 0 : Infinity), hi = Math.max(...vals, 1); if (hi === lo) hi = lo + 1; const X = i => 6 + i / (vals.length - 1) * (r.width - 12), Y = v => r.height - 14 - (v - lo) / (hi - lo) * (r.height - 26);
    if (lo < 0) { x.strokeStyle = "#ff547066"; x.beginPath(); x.moveTo(0, Y(0)); x.lineTo(r.width, Y(0)); x.stroke(); }
    x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); vals.forEach((v, i) => i ? x.lineTo(X(i), Y(v)) : x.moveTo(X(i), Y(v))); x.stroke();
    x.fillStyle = "#fffa"; x.font = "11px system-ui"; x.fillText(id === "chCash" ? fmt$(hi) : Math.round(hi), 6, 11); x.fillText(id === "chCash" ? fmt$(lo) : Math.round(lo), 6, r.height - 3); };
  const h = G.hist.slice(-60); draw("chCash", h.map(q => q.cash), "#5ec8ff", false); draw("chGuests", h.map(q => q.guests), "#2fd17a", true);
}

// ---------- toasts, HUD, hints ----------
function toast(msg, kind = "", ...actions) {
  const t = document.createElement("div"); t.className = "toast glass " + kind; const sp = document.createElement("span"); sp.textContent = msg; t.append(sp);
  for (const a of actions) { const b = document.createElement("button"); b.className = "tb"; b.textContent = a.label; b.onclick = ev => { ev.stopPropagation(); t.remove(); a.fn(); }; t.append(b); }
  const box = $("toasts"); placeToasts(); box.prepend(t); const cap = Math.min(innerWidth, innerHeight) < 500 ? 2 : 4; while (box.children.length > cap) { const plain = [...box.children].reverse().find(c => !c.querySelector('.tb')); (plain || box.lastChild).remove(); }
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 300); }, actions.length ? 12000 : 4500);
  if (kind && typeof sfx === "function") sfx(kind === "good" ? "good" : "bad");
}
function updateHud() {
  $("cash").textContent = G.sandbox ? "∞" : fmt$(G.cash); $("cash").className = G.cash < 0 ? "neg" : ""; $("loanT").textContent = G.sandbox ? "sandbox" : G.loan ? "loan " + fmt$(G.loan) : "cash";
  $("date").textContent = timeStr(G.min); $("dateS").textContent = dateStr(G.day).replace(/^\w+ /, "") + (isHoliday(G.day) ? " 🎉" : isWeekend(G.day) ? " wknd" : "");
  $("wx").textContent = WX[G.wx.type].i + " " + Math.round(G.wx.temp) + "°"; $("wxS").textContent = "💨 " + G.wx.wind;
  const on = guests.reduce((a, g) => a + (g.st !== "gone"), 0); $("guests").textContent = "⛷ " + on; $("guestS").textContent = G.today.arrived + " today";
  $("stars").innerHTML = `<span style="color:var(--gold)">★</span> ${G.rep.toFixed(1)}`; $("starS").textContent = "rating";
  if (typeof hudExtra === "function") hudExtra();
}
function updateHint(force) {
  const h = $("hint"); let t = "";
  if (force) t = force;
  else if (BM.kind === "lift") t = "Drag the green <b>bottom</b> and red <b>top</b> handles, or tap the map to move the nearer end";
  else if (BM.kind === "trail") t = BM.draw ? "Draw with one finger, downhill from a lift top to the lodge or a lift bottom" : "Drag <b>▼ start</b> / <b>🏁 finish</b> · tap the map to add a waypoint";
  else if (BM.kind === "bld") t = "Move the map to aim the circle, then tap <b>Build</b>";
  else if (typeof tutorialHint === "function") t = tutorialHint() || "";
  if (!t && !BM.kind) {
    if (!G.lifts.length) t = "👋 Tap <b>🏗️ Build</b> and pick a lift to get started";
    else if (!G.goals.loop) t = "Now add a trail: <b>🏗️ Build → Trails → Green run</b>";
    else if (!G.goals.rental) t = "Beginners need gear: build a <b>🎿 Rental Shop</b> by the lodge";
    else if (speed === 0) t = "Tap <b>▶</b> (top right) to open the resort";
  }
  h.innerHTML = t; placeToasts();
}
function placeToasts() { const h = $("hint"), top = h.innerHTML ? h.getBoundingClientRect().bottom + 8 : parseFloat(getComputedStyle(h).top) || 62; $("toasts").style.top = top + "px"; }

// ---------- overlay: names, warnings, weather ----------
const flakes = Array.from({ length: 120 }, () => ({ x: Math.random(), y: Math.random(), s: rnd(0.6, 1.8) }));
let clock = 0;
function drawOverlay() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, Hh);
  if (R3.dist < 3200) {
    for (const t of G.trails) { if (BM.edit === t) continue; const q = posAt(t.pts, t.cum, t.len * 0.3), s = toScreen(q.x, q.y, H(q.x, q.y) + 6); if (!s.ok || s.x < -60 || s.y < -20 || s.x > W + 60 || s.y > Hh + 20) continue;
      drawLabel(s, DIFF[t.diff].sym + " " + t.name + (t.build > 0 ? " 🚧 " + hrsStr(t.build) : !trailOpen(t) ? " ⛔" : ""), t.build > 0 ? "#ffb066" : t.diff === 2 ? "#ffffff" : DIFF[t.diff].c); }
    for (const L of G.lifts) { const mx = lerp(L.a.x, L.b.x, 0.5), my = lerp(L.a.y, L.b.y, 0.5), s = toScreen(mx, my, H(mx, my) + 30); if (!s.ok) continue;
      drawLabel(s, (L.broken ? "🛠️ " : L.hold ? "💨 " : "") + L.name + (L.build > 0 ? " 🚧 " + hrsStr(L.build) : L.queue.length > 15 ? " · " + L.queue.length + " in line" : ""), L.broken ? "#ff7a90" : L.build > 0 ? "#ffb066" : "#ffffff"); }
  }
  if (drawPts && drawPts.length > 2) { const l = drawPts[drawPts.length - 1], p = toScreen(l.x, l.y, H(l.x, l.y) + 15); const s = trailStats(drawPts); if (p.ok && s.len > 30) drawLabel(p, fmtM(s.len) + (s.err ? " · " + s.err : " · " + DIFF[s.diff].n), s.err ? "#ff7a90" : "#fff"); }
  if (G.wx.type === "snow" || G.wx.type === "storm") { ctx.fillStyle = "rgba(255,255,255,0.85)"; const n = G.wx.type === "storm" ? 120 : 60; for (let i = 0; i < n; i++) { const f = flakes[i]; f.y = (f.y + 0.0016 * f.s * (G.wx.type === "storm" ? 2 : 1)) % 1; f.x = (f.x + (G.wx.type === "storm" ? 0.003 : 0.0004)) % 1; ctx.fillRect(f.x * W, f.y * Hh, 2 * f.s, 2 * f.s); } }
}
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawLabel(s, text, col) {
  ctx.font = "700 11.5px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const w = ctx.measureText(text).width + 14;
  ctx.fillStyle = "rgba(14,20,36,0.78)"; roundRect(s.x - w / 2, s.y - 10, w, 20, 8); ctx.fill(); ctx.fillStyle = col; ctx.fillText(text, s.x, s.y + 0.5);
}

// ---------- main loop ----------
let last = performance.now(), hudT = 0, inspT = 0, aimT = 0;
function frame(now) {
  const rdt = Math.min(0.1, (now - last) / 1000); last = now; clock += rdt;
  if (G && (gameOn || titleCam)) {
    if (gameOn) {
      let gdt = rdt * SPEEDS[speed];
      while (gdt > 0) { const d = Math.min(gdt, 20); tick(d); gdt -= d;
        const allGone = !guests.some(g => g.st !== "gone");
        if (G.min >= LEAVE_MIN + 20 && (allGone || G.min > LEAVE_MIN + 40)) { const r = endDay(); afterDay(r); break; } }
      if (treesDirty) { treesDirty = false; restampClearing(); R3.trees(); R3.snow(); }
      hudT -= rdt; if (hudT <= 0) { hudT = 0.25; updateHud(); }
      inspT -= rdt; if (inspT <= 0) { inspT = 0.5; if (sel && !inspHold) renderInsp(); if (panelTab === "resort" && !inspHold) renderPanel(); }
      if (BM.kind === "bld") { aimT -= rdt; if (aimT <= 0) { aimT = 0.08; const w = centerGround(); if (!BM.pos || Math.hypot(w.x - BM.pos.x, w.y - BM.pos.y) > 0.5) { BM.pos = w; updatePreview(); renderBarSoon(); } } }
    }
    if (titleCam) R3.rotateBy(rdt * 0.04);
    if (typeof frameExtra === "function") frameExtra(rdt);
    R3.render(clock, rdt); if (gameOn) { drawOverlay(); placeHandles(); }
    $("compass").firstChild.style.transform = `rotate(${R3.C.yaw}rad)`;
  }
  requestAnimationFrame(frame);
}
function afterDay(r) {
  save(); sfx("day");
  if (r && r.season) { setSpeed(0); openPanel("season"); return; }
  const rep = G.lastReport; if (rep) { const net = rep.inc - rep.exp; toast(`📰 ${rep.date}: ${rep.guests} guests · ${net >= 0 ? "+" : ""}${fmt$(net)}`, net >= 0 ? "good" : "bad", { label: "Report", fn: () => openPanel("report") }); }
  if (G.lastSnow > 15) toast("❄️ Powder day! " + Math.round(G.lastSnow) + " cm of fresh snow overnight", "good");
  if (G.wx.type === "storm") toast("🌬️ Blizzard today: high winds may close chairlifts", "bad");
  if (G.lifts.some(L => L.hold)) toast("💨 Wind hold on " + G.lifts.filter(L => L.hold).map(L => L.name).join(", "), "bad");
  if (G.cash < -1500000) toast("🏦 Deep in the red: borrow in Money or cut costs", "bad");
  if (typeof afterDayExtra === "function") afterDayExtra(r);
  updateHint(); if (panelTab) renderPanel();
}

// ---------- title + starting games ----------
let gameOn = false, titleCam = false;
function enterGame() { if (typeof seedUnlocks === "function") seedUnlocks(); gameOn = true; titleCam = false; sel = null; endBuild(true); setSpeed(0); R3.home(); $("menu").classList.add("hide"); ["hud", "dock", "side"].forEach(id => $(id).classList.remove("hide")); updateHint(); updateHud(); }
function showTitle() {
  gameOn = false; endBuild(true); closeInsp(); closePanel(); closeBuild(); $("hint").innerHTML = ""; ["hud", "dock", "side"].forEach(id => $(id).classList.add("hide"));
  $("menu").classList.remove("hide"); const s = localStorage.getItem(SAVE_KEY); $("contBtn").classList.toggle("hide", !s);
  if (!G) { newGame(4242, false); guests = []; R3.buildTerrain(); R3.home(); R3.C.dist = 3800; }
  titleCam = true; if (typeof renderTitle === "function") renderTitle();
}
function startNew(sandbox, seed, scen) {
  const q = +new URLSearchParams(location.search).get("seed"); newGame(seed || q || Math.floor(Math.random() * 1e6), sandbox);
  if (scen && typeof applyScenario === "function") applyScenario(scen);
  guests = []; R3.buildTerrain(); R3.refresh(); enterGame();
}
function confirmReplace() { return !localStorage.getItem(SAVE_KEY) || confirm("Start a new resort? Your saved one will be replaced."); }
$("newBtn").onclick = () => { if (confirmReplace()) startNew(false); };
$("sandBtn").onclick = () => { if (confirmReplace()) startNew(true); };
$("contBtn").onclick = () => { try { deserialize(localStorage.getItem(SAVE_KEY)); R3.buildTerrain(); R3.refresh(); enterGame(); } catch (e) { console.error(e); toast("Save was unreadable; starting fresh", "bad"); startNew(false); } };
// audio hook (the sound module replaces this)
function sfx() {}
resize(); showTitle(); requestAnimationFrame(frame);
window.__st = { get G() { return G; }, get guests() { return guests; }, tick, endDay, addLift, addTrail, addBuilding, startNew, setSpeed, R3, rebuildNet, trailStats, liftStats, routeTrail, startBuild, get BM() { return BM; } };
