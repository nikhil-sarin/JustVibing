"use strict";
// ---------- canvas + camera ----------
const cv = $("map"), ctx = cv.getContext("2d");
let W = 0, Hh = 0, DPR = 1;
const cam = { x: MW / 2, y: MH * 0.62, z: 0.5 };
function resize() { DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; Hh = innerHeight; cv.width = W * DPR; cv.height = Hh * DPR; clampCam(); }
addEventListener("resize", resize);
const zMin = () => Math.max(W / MW, (Hh - 150) / MH);
function clampCam() {
  if (!isFinite(cam.z)) cam.z = 0.6; if (!isFinite(cam.x)) cam.x = MW / 2; if (!isFinite(cam.y)) cam.y = MH / 2;
  cam.z = clamp(cam.z, zMin(), 5); const hw = W / 2 / cam.z, hh = Hh / 2 / cam.z;
  const top = 70 / cam.z, bot = 80 / cam.z;   // room so the edges can be scrolled out from under the HUD and toolbar
  cam.x = clamp(cam.x, Math.min(hw, MW / 2), Math.max(MW - hw, MW / 2)); cam.y = clamp(cam.y, hh - top, MH - hh + bot);
}
const toWorld = (sx, sy) => ({ x: (sx - W / 2) / cam.z + cam.x, y: (sy - Hh / 2) / cam.z + cam.y });
const toScreen = (x, y) => ({ x: (x - cam.x) * cam.z + W / 2, y: (y - cam.y) * cam.z + Hh / 2 });
function zoomAt(sx, sy, f) { if (!isFinite(f) || f <= 0) return; const a = toWorld(sx, sy); cam.z = clamp(cam.z * f, zMin(), 5); const b = toWorld(sx, sy); cam.x += a.x - b.x; cam.y += a.y - b.y; clampCam(); }

// ---------- tools ----------
const tool = { mode: "select", type: null, pts: null, a: null, b: null, pos: null, pending: null, drawing: false };
let sel = null, speed = 1, treesDirty = false;
function repaintTreesSoon() { treesDirty = true; }
function setTool(m, type) {
  tool.mode = m; tool.type = type || null; subMini = false; tool.pts = null; tool.a = tool.b = tool.pos = null; tool.pending = null; tool.drawing = false;
  document.querySelectorAll("#tools [data-tool]").forEach(b => b.classList.toggle("on", b.dataset.tool === m));
  $("prev").classList.remove("on"); renderSub(); if (m !== "select") closeInsp(); updateHint();
}
let subMini = false;
function renderSub() {
  const s = $("sub"); s.innerHTML = ""; s.classList.toggle("on", tool.mode === "lift" || tool.mode === "bld"); s.classList.toggle("mini", subMini);
  const cat = tool.mode === "lift" ? LT : tool.mode === "bld" ? BT : null; if (!cat) return;
  if (subMini) { const T = cat[tool.type], b = document.createElement("button"); b.className = "on"; b.innerHTML = `<span class="i">${T.icon}</span><b>${T.name} ▴</b><small>tap to change</small>`; b.onclick = () => { subMini = false; renderSub(); }; s.appendChild(b); return; }
  for (const [k, T] of Object.entries(cat)) { if (k === "lodge") continue;
    const b = document.createElement("button"); b.className = (tool.type === k ? "on " : "") + (!G.sandbox && G.cash + 4e6 < T.cost ? "na" : "");
    b.innerHTML = `<span class="i">${T.icon}</span><b>${T.name}</b><small>${G.sandbox ? "free" : fmt$(T.cost) + (T.perM ? " + " + fmt$(T.perM) + "/m" : "")}</small>`;
    b.onclick = () => { tool.type = k; tool.a = tool.b = tool.pos = null; tool.pending = null; subMini = true; $("prev").classList.remove("on"); renderSub(); updateHint(); toast(T.icon + " " + T.info); };
    s.appendChild(b); }
}
document.querySelectorAll("#tools [data-tool]").forEach(b => b.onclick = () => setTool(tool.mode === b.dataset.tool && b.dataset.tool !== "select" ? "select" : b.dataset.tool, b.dataset.tool === "lift" ? "double" : b.dataset.tool === "bld" ? "rental" : null));
document.querySelectorAll("#tools [data-panel]").forEach(b => b.onclick = () => openPanel(b.dataset.panel));
document.querySelectorAll("#speed button").forEach(b => b.onclick = () => setSpeed(+b.dataset.sp));
function setSpeed(s) { speed = s; document.querySelectorAll("#speed button").forEach(b => b.classList.toggle("on", +b.dataset.sp === s)); }
$("zin").onclick = () => zoomAt(W / 2, Hh / 2, 1.4); $("zout").onclick = () => zoomAt(W / 2, Hh / 2, 1 / 1.4);

// snapping: trails start at lift tops / other trails and finish at lift bottoms / the lodge / other trails
function snapStart(p) {
  let best = null, bd = 44 / Math.max(0.6, cam.z) + 10;
  for (const L of G.lifts) { const d = Math.hypot(L.b.x - p.x, L.b.y - p.y); if (d < bd) { bd = d; best = { x: L.b.x + (p.x - L.b.x) * 0.2, y: L.b.y + (p.y - L.b.y) * 0.2 }; } }
  if (!best) for (const t of G.trails) { const n = nearestOn(t.pts, t.cum, p.x, p.y); if (n.d < 18) { best = posAt(t.pts, t.cum, n.s); best = { x: best.x, y: best.y }; } }
  return best || p;
}
function snapEnd(p) {
  let best = null, bd = 44 / Math.max(0.6, cam.z) + 10; const lo = lodge();
  for (const L of G.lifts) { const d = Math.hypot(L.a.x - p.x, L.a.y - p.y); if (d < bd) { bd = d; best = { x: L.a.x, y: L.a.y + 8 }; } }
  if (lo && Math.hypot(lo.x - p.x, lo.y - p.y) < 80) best = { x: lo.x + clamp(p.x - lo.x, -20, 20), y: lo.y - 30 };
  if (!best) for (const t of G.trails) { const n = nearestOn(t.pts, t.cum, p.x, p.y); if (n.d < 18) { const q = posAt(t.pts, t.cum, n.s); best = { x: q.x, y: q.y }; } }
  return best || p;
}

// ---------- input ----------
const ptrs = new Map(); let pinch = null, panning = null, downAt = null;
cv.addEventListener("pointerdown", e => {
  cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; tool.drawing = false; if (tool.mode === "trail" && !tool.pending) tool.pts = null; panning = null; return; }
  if (ptrs.size > 2) return;
  downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
  const w = toWorld(e.clientX, e.clientY);
  if (!subMini && (tool.mode === "lift" || tool.mode === "bld") && e.button === 0) { subMini = true; renderSub(); }
  if (e.button === 1 || e.button === 2 || tool.mode === "select") { panning = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; return; }
  if (tool.mode === "trail") { tool.pending = null; $("prev").classList.remove("on"); tool.pts = [snapStart(w)]; tool.drawing = true; }
  else if (tool.mode === "lift") { if (tool.a && !tool.b && tool.await) { tool.b = w; tool.drawing = true; } else { tool.pending = null; $("prev").classList.remove("on"); tool.a = w; tool.b = null; tool.drawing = true; tool.await = false; } }
  else if (tool.mode === "bld") { tool.pos = w; tool.drawing = true; tool.pending = null; $("prev").classList.remove("on"); }
});
cv.addEventListener("pointermove", e => {
  if (!ptrs.has(e.pointerId)) { if (tool.mode === "bld" && !tool.pending && e.pointerType === "mouse") tool.pos = toWorld(e.clientX, e.clientY); return; }
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptrs.size >= 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    zoomAt(cx, cy, Math.max(10, d) / pinch.d); cam.x -= (cx - pinch.cx) / cam.z; cam.y -= (cy - pinch.cy) / cam.z; clampCam(); pinch = { d, cx, cy }; pinch.d = Math.max(10, d); return; }
  if (panning) { cam.x = panning.cx - (e.clientX - panning.x) / cam.z; cam.y = panning.cy - (e.clientY - panning.y) / cam.z; clampCam(); return; }
  if (!tool.drawing) return; const w = toWorld(e.clientX, e.clientY);
  if (tool.mode === "trail" && tool.pts) { const l = tool.pts[tool.pts.length - 1]; if (Math.hypot(w.x - l.x, w.y - l.y) > 6) tool.pts.push(w); }
  else if (tool.mode === "lift") tool.b = w; else if (tool.mode === "bld") tool.pos = w;
});
function pointerUp(e) {
  if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId);
  if (pinch) { if (ptrs.size < 2) pinch = null; panning = null; return; }
  const moved = downAt ? Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) : 99; const w = toWorld(e.clientX, e.clientY);
  if (panning) { panning = null; if (moved < 7 && e.button === 0) clickSelect(e.clientX, e.clientY); return; }
  if (!tool.drawing) return; tool.drawing = false;
  if (tool.mode === "trail") {
    if (!tool.pts || tool.pts.length < 4) { tool.pts = null; if (moved < 7) clickSelect(e.clientX, e.clientY, true); return; }
    tool.pts[tool.pts.length - 1] = snapEnd(tool.pts[tool.pts.length - 1]); showTrailPreview();
  } else if (tool.mode === "lift") {
    if (!tool.b || Math.hypot(tool.b.x - tool.a.x, tool.b.y - tool.a.y) < 20) { tool.b = null; tool.await = true; updateHint("Now tap where the top of the lift should go"); return; }
    tool.await = false; showLiftPreview();
  } else if (tool.mode === "bld") { tool.pos = w; showBldPreview(); }
}
cv.addEventListener("pointerup", pointerUp); cv.addEventListener("pointercancel", pointerUp);
cv.addEventListener("contextmenu", e => e.preventDefault());
cv.addEventListener("wheel", e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
addEventListener("keydown", e => {
  if (e.key === " ") { setSpeed(speed ? 0 : 1); e.preventDefault(); } if (e.key === "Escape") { setTool("select"); closeInsp(); closePanel(); }
  if (e.key >= "1" && e.key <= "3") setSpeed(+e.key);
});

// ---------- previews ----------
const hrsStr = h => h <= 0 ? "done" : h < 1 ? Math.max(5, Math.round(h * 60 / 5) * 5) + " min" : (Math.round(h * 2) / 2) + " h";
function previewCard(title, rows, err, cost, onBuild) {
  if (G.sandbox) cost = 0; const p = $("prev"), afford = G.sandbox || G.cash - cost >= -4e6;
  p.innerHTML = `<h3>${title}<button class="x" data-a="cancel">✕</button></h3>` + rows.map(([a, b]) => `<div class="row"><span>${a}</span><span>${b}</span></div>`).join("") +
    (err ? `<div class="err">⛔ ${err}</div>` : !afford ? `<div class="err">Not enough money (even with your credit line)</div>` : "") +
    `<div class="btns"><button class="btn pri" data-a="build" ${err || !afford ? "disabled" : ""}>Build ${fmt$(cost)}</button><button class="btn" data-a="cancel">Cancel</button></div>` +
    (tool.mode === "trail" ? `<p class="muted">Draw again to replace this line. Difficulty comes from the steepest 60 m stretch.</p>` : tool.mode === "lift" ? `<p class="muted">Drag again to move it. Guests can walk ${WALK_R} m from the lodge to a lift.</p>` : "");
  p.classList.add("on");
  p.onclick = ev => { const a = ev.target.dataset.a; if (a === "cancel") { tool.pending = null; tool.pts = null; tool.a = tool.b = tool.pos = null; p.classList.remove("on"); } if (a === "build") { onBuild(); p.classList.remove("on"); renderSub(); updateHint(); } };
}
function showTrailPreview() {
  const s = trailStats(tool.pts); tool.pending = s; const D = DIFF[s.diff] || DIFF[0];
  previewCard("⛷️ New trail", [["Difficulty", s.err ? "–" : `<span class="tag" style="background:${D.c}">${D.sym} ${D.n}</span>`], ["Length", fmtM(s.len)], ["Vertical drop", Math.round(s.drop || 0) + " m"],
    ["Steepest pitch", Math.round((s.maxG || 0) * 100) + "%"], ["Average pitch", Math.round((s.avgG || 0) * 100) + "%"], ["Tree clearing", Math.round(s.trees || 0) > 20 ? fmtM(s.trees) : "none"], ["Build time", hrsStr(buildHrs(s.len))]],
    s.err, s.cost || 0, () => { const t = addTrail(tool.pts); tool.pts = null; tool.pending = null; if (t) { toast("⛷️ " + t.name + " under construction (" + hrsStr(t.build) + ")"); select(t); } });
}
function showLiftPreview() {
  const T = LT[tool.type], s = liftStats(tool.type, tool.a, tool.b); tool.pending = s;
  previewCard(T.icon + " " + T.name, [["Length", fmtM(s.len)], ["Vertical rise", Math.round(s.rise) + " m"], ["Capacity", T.cap.toLocaleString() + " / hour"], ["Ride time", (s.ride / 60).toFixed(1) + " min"], ["Running cost", fmt$(T.up) + "/day + power"], ["Build time", hrsStr(T.hrs)]],
    s.err, s.cost, () => { const L = addLift(tool.type, tool.a, tool.b); tool.a = tool.b = null; tool.pending = null; if (L) { toast(T.icon + " " + L.name + " under construction (" + hrsStr(L.build) + ")"); select(L); } });
}
function showBldPreview() {
  const B = BT[tool.type], err = bldOK(tool.type, tool.pos.x, tool.pos.y); tool.pending = { err };
  previewCard(B.icon + " " + B.name, [["Cost", fmt$(B.cost)], ["Upkeep", fmt$(B.up) + "/day"], ["Build time", hrsStr(B.hrs)], ["", `<span class="muted" style="font-weight:400">${B.info}</span>`]],
    err, B.cost, () => { const b = addBuilding(tool.type, tool.pos.x, tool.pos.y); tool.pos = null; tool.pending = null; if (b) { toast(B.icon + " " + B.name + " under construction"); select(b); } });
}

// ---------- selection + inspector ----------
function clickSelect(sx, sy) {
  const w = toWorld(sx, sy), r = 14 / cam.z; let best = null, bd = r;
  if (cam.z > 1.2) for (const g of guests) if (g.st !== "gone" && g.st !== "in") { const d = Math.hypot(g.x - w.x, g.y - w.y); if (d < bd * 0.6) { bd = d; best = g; } }
  if (!best) for (const b of G.blds) { const s = BT[b.type].size / 2 + 4 / cam.z; if (Math.abs(b.x - w.x) < s && Math.abs(b.y - w.y) < s) { best = b; bd = 0; } }
  if (!best) for (const L of G.lifts) { const d = segDist(w.x, w.y, L.a, L.b); if (d < bd) { bd = d; best = L; } }
  if (!best) for (const t of G.trails) { const n = nearestOn(t.pts, t.cum, w.x, w.y); if (n.d < Math.max(bd, t.w / 2)) { bd = n.d; best = t; } }
  if (best) select(best); else closeInsp();
}
function select(o) { sel = o; renderInsp(); }
function closeInsp() { sel = null; $("insp").classList.remove("on"); }
const row = (a, b) => `<div class="row"><span>${a}</span><span>${b}</span></div>`;
const bar = (v, c) => `<div class="bar"><i style="width:${Math.round(clamp(v, 0, 1) * 100)}%;background:${c || (v > 0.66 ? "var(--green)" : v > 0.33 ? "var(--gold)" : "var(--red)")}"></i></div>`;
function renderInsp() {
  const o = sel, p = $("insp"); if (!o) return closeInsp(); let h = "";
  if (o.kind === "trail") {
    if (!G.trails.includes(o)) return closeInsp(); const D = DIFF[o.diff], c = trailCond(o), open = trailOpen(o);
    h = `<h3><span class="tag" style="background:${D.c}">${D.sym}</span> ${o.name}<button class="x" data-a="close">✕</button></h3>` +
      (o.build > 0 ? `<div class="err">🚧 Under construction: ${hrsStr(o.build)} left</div>` : "") +
      row("Status", o.build > 0 ? "Building" : !o.open ? "Closed (by you)" : trailDepth(o) < 20 ? `<span class="err">Closed: not enough snow</span>` : `<span class="ok">Open</span>`) +
      row("Difficulty", D.n) + row("Length / drop", fmtM(o.len) + " / " + Math.round(o.drop) + " m") + row("Steepest pitch", Math.round(o.maxG * 100) + "%") +
      row("Snow depth", Math.round(c.d) + " cm" + (o.made ? ` (${Math.round(o.made)} made)` : "")) + row("Conditions", c.notes.join(", ") || "Packed") + row("Quality", Math.round(c.q * 100) + "%" + bar(c.q)) +
      row("Skiers now / runs today", o.load + " / " + Math.round(o.runs)) +
      row("Way home", o.V === Infinity ? `<span class="err">⚠ Dead end! No route back</span>` : o.ltb === 0 ? "Skis to the base" : o.ltb + " lift ride" + (o.ltb > 1 ? "s" : "")) +
      (o.V > o.diff && o.V < Infinity ? row("Hardest trail to get home", DIFF[o.V].n) : "") +
      row("Snowmaking", o.cannons ? Math.round(o.cannons * 100) + "% coverage (" + Math.ceil(o.len / 40 * o.cannons) + " guns)" : "none") +
      `<div class="btns"><button class="btn" data-a="toggle">${o.open ? "Close trail" : "Open trail"}</button><button class="btn" data-a="groom">${o.groomOn ? "🚜 Grooming: on" : "Grooming: off"}</button>` +
      (o.cannons < 1 ? `<button class="btn" data-a="snow">❄️ Add snowmaking ${fmt$(Math.ceil(o.len / 40 * 0.25) * 25000)}</button>` : "") +
      `<button class="btn" data-a="rename">Rename</button><button class="btn bad" data-a="demo">Demolish</button></div>`;
  } else if (o.kind === "lift") {
    if (!G.lifts.includes(o)) return closeInsp(); const T = LT[o.type], wait = o.queue.length / (T.cap / 60);
    h = `<h3>${T.icon} ${o.name}<button class="x" data-a="close">✕</button></h3>` + (o.build > 0 ? `<div class="err">🚧 Under construction: ${hrsStr(o.build)} left</div>` : "") +
      row("Status", o.build > 0 ? "Building" : o.broken ? `<span class="err">Broken down (${o.broken.toFixed(1)} h)</span>` : o.hold ? `<span class="err">Wind hold</span>` : !o.open ? "Closed (by you)" : liftRunning(o) ? `<span class="ok">Running</span>` : "Closed for the night") +
      row("Type", T.name) + row("Length / rise", fmtM(o.len) + " / " + Math.round(o.rise) + " m") + row("Capacity", T.cap.toLocaleString() + " per hour") + row("Ride time", (o.len / T.speed / 60).toFixed(1) + " min") +
      row("In line", o.queue.length + (o.queue.length ? " (≈" + Math.round(wait) + " min wait)" : "")) + row("Riding now", o.riders.length) + row("Rides today", o.rides) + row("Average wait today", o.waitN ? (o.waitSum / o.waitN).toFixed(1) + " min" : "–") +
      row("Reachable from lodge", o.nearBase ? "Yes" : "No") + row("Trails from the top", o.entries.filter(e => e.k === "trail").map(e => `<span style="color:${DIFF[e.o.diff].c}">${DIFF[e.o.diff].sym}</span>`).join(" ") || `<span class="err">none!</span>`) +
      row("Age", Math.floor(o.age) + " days") + row("Breakdown risk", (breakRate(o) * 100).toFixed(1) + "% / day") +
      `<div class="btns"><button class="btn" data-a="toggle">${o.open ? "Close lift" : "Open lift"}</button><button class="btn" data-a="rename">Rename</button><button class="btn bad" data-a="demo">Demolish</button></div>`;
  } else if (o.kind === "bld") {
    if (!G.blds.includes(o)) return closeInsp(); const B = BT[o.type];
    h = `<h3>${B.icon} ${B.name}<button class="x" data-a="close">✕</button></h3>` + (o.build > 0 ? `<div class="err">🚧 Under construction: ${hrsStr(o.build)} left</div>` : "") +
      `<p class="muted">${B.info}</p>` + (B.cap ? row("Inside now", o.inside + " / " + B.cap) : "") + row("Visits", o.visits) + (B.food ? row("Food sales", fmt$(o.rev)) : "") + row("Upkeep", fmt$(B.up) + "/day") +
      (!o.served ? `<div class="err">⚠ Not connected: put it next to a trail, lift top or the lodge so guests can reach it.</div>` : "") +
      (o.type !== "lodge" ? `<div class="btns"><button class="btn bad" data-a="demo">Demolish</button></div>` : "");
  } else if (o.st) {
    if (o.st === "gone") return closeInsp(); const where = o.st === "ski" ? "Skiing " + o.trail.name : o.st === "lift" ? "Riding " + o.lift.name : o.st === "queue" ? "In line for " + o.lift.name : o.st === "in" ? "Inside " + BT[o.bld.type].name : "Walking";
    h = `<h3><span class="tag" style="background:${SKC[o.skill]}">${SKILL[o.skill]}</span> ${o.name}<button class="x" data-a="close">✕</button></h3>` + row("Doing", where) +
      row("Personality", TRAITS[o.trait].i + " " + TRAITS[o.trait].n) + `<div class="muted" style="text-align:right">${TRAITS[o.trait].d}</div>` + row("Ticket", o.kind === "pass" ? "Season pass" : o.kind === "hotel" ? "Hotel guest" : "Day ticket") + row("Runs / vertical", Math.round(o.runs + o.vert / 300) + " / " + Math.round(o.vert) + " m") + row("Spent", fmt$(o.spent)) +
      row("Happiness", bar(o.happy)) + row("Energy", bar(o.energy)) + row("Hunger", bar(1 - o.hunger)) + row("Toilet", bar(1 - o.bladder)) + row("Warmth", bar(1 - o.cold)) +
      `<h4 style="margin:8px 0 2px">Thoughts</h4>` + (o.th.length ? o.th.map(t => `<div class="muted">“${t}”</div>`).join("") : `<div class="muted">…</div>`);
  }
  p.innerHTML = h; p.classList.add("on");
}
$("insp").onclick = e => {
  const a = e.target.dataset.a, o = sel; if (!a || !o) return;
  if (a === "close") return closeInsp();
  if (a === "toggle") { o.open = !o.open; rebuildNet(); }
  if (a === "groom") o.groomOn = !o.groomOn;
  if (a === "snow") { const c = Math.ceil(o.len / 40 * 0.25) * 25000; spend(c, "construction"); o.cannons = Math.min(1, o.cannons + 0.25); o.spent += c; toast("❄️ Snow guns installed on " + o.name); }
  if (a === "rename") { const n = prompt("Name", o.name); if (n) o.name = n.slice(0, 28); }
  if (a === "demo") { if (confirm("Demolish " + (o.name || BT[o.type].name) + "?")) { const r = demolish(o); toast("💣 Demolished" + (r ? " (+" + fmt$(r) + " salvage)" : "")); closeInsp(); return; } }
  renderInsp();
};

// ---------- panels ----------
let panelTab = null;
function openPanel(which) { panelTab = which; renderPanel(); $("panel").classList.add("on"); }
function closePanel() { panelTab = null; $("panel").classList.remove("on"); }
function slider(id, label, val, min, max, step, show) { return `<div class="slider"><label>${label}</label><input type="range" data-s="${id}" min="${min}" max="${max}" step="${step}" value="${val}"><b>${show(val)}</b></div>`; }
function seg(id, label, val, opts) { return `<div class="slider"><label>${label}</label><div class="seg">${opts.map((o, i) => `<button data-g="${id}" data-v="${i}" class="${val === i ? "on" : ""}">${o}</button>`).join("")}</div></div>`; }
function renderPanel() {
  const p = $("panel"); let h = "";
  const head = t => `<h3>${t}<button class="x" data-p="close">✕</button></h3>`;
  if (panelTab === "money") {
    const fair = fairPrice(), dm = demand(), cats = {}; for (const [k, v] of Object.entries(G.sled)) cats[k] = v;
    h = head("💰 Finance") + `<div class="grid2"><div><h4>Prices</h4>` +
      slider("ticket", "Day ticket <span class='muted'>(fair ≈ " + fmt$(fair) + ")</span>", G.prices.ticket, 10, 250, 1, v => "$" + v) +
      slider("rental", "Rental gear", G.prices.rental, 0, 120, 1, v => "$" + v) + slider("lesson", "Ski lesson", G.prices.lesson, 0, 250, 5, v => "$" + v) +
      slider("food", "Food prices", G.prices.food, 0.6, 2, 0.05, v => Math.round(v * 100) + "%") + slider("hotel", "Hotel room", G.prices.hotel, 60, 600, 10, v => "$" + v) +
      slider("pass", "Season pass <span class='muted'>(sold before each season)</span>", G.prices.pass, 99, 2000, 10, v => "$" + v) + slider("parking", "Parking per car", G.prices.parking, 0, 40, 1, v => "$" + v) +
      `<div class="muted">Expected visitors tomorrow at this price: <b>${demand(G.fc[0], G.day + 1).n}</b></div>` +
      `<h4>Policies</h4>` + seg("pay", "Staff pay", G.budget.pay, ["Low", "Fair", "Generous"]) + seg("maint", "Lift maintenance", G.budget.maint, ["Minimal", "Standard", "Premium"]) +
      slider("marketing", "Marketing per day", G.budget.marketing, 0, 20000, 500, v => fmt$(v)) +
      `<h4>Bank</h4>` + row("Loan", fmt$(G.loan) + " at 7%") + `<div class="btns"><button class="btn" data-p="borrow" ${G.loan >= 15e6 ? "disabled" : ""}>Borrow $1M</button><button class="btn" data-p="repay" ${G.loan <= 0 || G.cash < 1000000 ? "disabled" : ""}>Repay $1M</button></div><div class="muted">Credit line up to $15M; a build can also take you up to $4M overdrawn.</div>` +
      `</div><div><h4>This season</h4>` + Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([k, v]) => row(k[0].toUpperCase() + k.slice(1), `<span style="color:${v < 0 ? "var(--red)" : "var(--green)"}">${fmt$(v)}</span>`)).join("") +
      row("<b>Operating profit</b>", fmt$(Object.entries(cats).filter(([k]) => k !== "construction").reduce((a, [, v]) => a + v, 0))) +
      `<h4>Cash (last 60 days)</h4><canvas class="chart" id="chCash"></canvas><h4>Guests per day</h4><canvas class="chart" id="chGuests"></canvas></div></div>`;
  } else if (panelTab === "resort") {
    const P = G.parts || {}, rep = G.lastReport, km = terrainKm(), active = guests.filter(g => g.st !== "gone");
    const bySk = [0, 0, 0, 0]; active.forEach(g => bySk[g.skill]++);
    h = head("📊 Resort") + `<div class="grid2"><div><h4>Reputation ${starStr(G.rep)}</h4>` +
      [["Guest happiness", P.happy], ["Terrain", P.terrain], ["Lift lines", P.lifts], ["Snow conditions", P.snow], ["Services", P.svc], ["Safety", P.safety]].map(([a, v]) => row(a, v === undefined ? "–" : Math.round(v * 100) + "%" + bar(v))).join("") +
      `<p class="muted">Reputation drifts toward each day's rating. It drives how many people come and what they'll pay.</p>` +
      `<h4>Terrain</h4>` + DIFF.map((d, i) => row(`<span style="color:${d.c}">${d.sym}</span> ${d.n}`, km[i].toFixed(1) + " km")).join("") + row("Lifts", G.lifts.length + " (" + G.lifts.reduce((a, L) => a + (L.build <= 0 ? LT[L.type].cap : 0), 0).toLocaleString() + "/h)") +
      row("Parking", parkingCars() + " cars") + row("Hotel rooms", hotelRooms()) + row("Season passes", G.passes) +
      `</div><div><h4>Right now</h4>` + row("Guests on the mountain", active.length) + SKILL.map((s, i) => row(`<span style="color:${SKC[i]}">●</span> ${s}`, bySk[i])).join("") +
      `<div class="muted" style="margin:4px 0">${Object.entries(active.reduce((a, g) => (a[g.trait] = (a[g.trait] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1]).map(([k, v]) => TRAITS[k].i + " " + TRAITS[k].n + " " + v).join(" · ")}</div>` +
      row("In lift lines", active.filter(g => g.st === "queue").length) + row("Today: arrived / turned away", G.today.arrived + " / " + G.today.turned) +
      `<h4>What guests are saying today</h4>` + (Object.keys(G.th).length ? Object.entries(G.th).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => row("“" + k + "”", v)).join("") : `<div class="muted">Nothing yet.</div>`) +
      (rep ? `<h4>Yesterday (${rep.date})</h4>` + row("Guests", rep.guests) + row("Average happiness", Math.round(rep.happy * 100) + "%") + row("Average lift wait", rep.wait.toFixed(1) + " min") + row("Injuries", rep.inj) + row("Income / costs", fmt$(rep.inc) + " / " + fmt$(rep.exp)) : "") +
      `</div></div>`;
  } else if (panelTab === "ops") {
    h = head("❄️ Snow & weather") + `<div class="grid2"><div><h4>Forecast</h4>` +
      [G.wx, ...G.fc].map((w, i) => row((i === 0 ? "Today" : dateStr(G.day + i)) + " " + WX[w.type].i + " " + WX[w.type].n, Math.round(w.temp) + "°C · " + w.wind + " km/h" + (w.precip ? " · " + w.precip + (w.type === "rain" ? " mm" : " cm") : ""))).join("") +
      `<p class="muted">Temperatures are at the base (${BASE_ALT} m). It's ~6.5°C colder per 1000 m up. Chairlifts stop in high wind; gondolas keep running.</p>` +
      `<h4>Snowmaking</h4>` + seg("snowOn", "Snow guns run on cold nights", G.snowOn ? 1 : 0, ["Off", "On"]) + row("Trails with snow guns", G.trails.filter(t => t.cannons > 0).length + " / " + G.trails.length) +
      `<h4>Grooming</h4>` + row("Snowcats", countB("garage") * 2 + (countB("garage") ? "" : " (build a Groomer Garage)")) + row("Grooming capacity", fmtM(countB("garage") * 24000) + " / night") + row("Trails set to groom", fmtM(G.trails.filter(t => t.groomOn).reduce((a, t) => a + t.len, 0))) +
      `</div><div><h4>Snowpack by altitude</h4>` + G.snow.map((d, b) => ({ d, b })).filter(q => bandAlt(q.b) < 3300).reverse().map(q => row(bandAlt(q.b) + " m", Math.round(q.d) + " cm" + bar(q.d / 200, "#7fb2ff"))).join("") +
      `<h4>Trails</h4>` + G.trails.map(t => { const c = trailCond(t); return row(`<span style="color:${DIFF[t.diff].c}">${DIFF[t.diff].sym}</span> ${t.name}`, (trailOpen(t) ? "" : "⛔ ") + Math.round(c.d) + " cm · " + (c.notes[0] || "Packed")); }).join("") + `</div></div>`;
  } else if (panelTab === "goals") {
    h = head("🏆 Goals") + GOALS.map(q => row((G.goals[q.id] === true ? "✅ " : "⬜ ") + q.t, fmt$(q.r))).join("") +
      `<h4>Records</h4>` + row("Most guests in a day", G.best.guests) + row("Total runs skied", Math.round(G.stat.runs).toLocaleString()) + row("Injuries", G.stat.injuries) + row("Turned away (parking)", G.stat.turned);
  } else if (panelTab === "menu") {
    h = head("☰ Menu") + `<p><b>Season ${G.year}</b>, ${dateStr(G.day)}. Progress saves every night.</p>` +
      `<div class="btns"><button class="btn" data-p="help">How to play</button><button class="btn" data-p="save">Save now</button><button class="btn bad" data-p="new">New mountain</button></div>` +
      `<h4>How to play</h4><div class="muted" style="font-size:13px;line-height:1.5">` +
      `<p><b>1. Lifts.</b> Pick a lift type, then drag from the bottom to the top (or tap twice). Guests walk up to ${WALK_R} m from the lodge to reach a lift, so build the first one close.</p>` +
      `<p><b>2. Trails.</b> Draw a line from a lift top down the hill. End it at the lodge, at another lift's bottom, or on another trail. Difficulty is set by the steepest pitch: ● under 26%, ■ under 44%, ◆ under 68%, ◆◆ steeper.</p>` +
      `<p><b>3. Guests</b> read your trail map. Beginners only ski greens, and nobody takes a trail that strands them above their level. Check each trail's “Way home”.</p>` +
      `<p><b>4. Services.</b> Guests without gear need a Rental Shop. First-timers want a Ski School. Hungry, cold or desperate guests look for cafés and toilets next to the trails they ski.</p>` +
      `<p><b>5. Snow.</b> Low trails melt in warm spells. Snow guns make snow on cold nights; snowcats from a Groomer Garage smooth trails overnight. Ungroomed blacks grow moguls (experts love them).</p>` +
      `<p><b>6. Money.</b> Set prices in Finance. Weekends and holidays (Christmas, mid-February) are busy. Season passes sell before each new season based on your reputation.</p>` +
      `<p>Keys: space pauses, 1–3 set speed, Esc cancels.</p></div>`;
  } else if (panelTab === "report") {
    const r = G.lastReport; if (!r) return closePanel();
    h = head("📰 " + r.date) + row("Guests", r.guests + (r.turned ? " (" + r.turned + " turned away)" : "")) + row("Happiness", Math.round(r.happy * 100) + "%" + bar(r.happy)) + row("Average lift wait", r.wait.toFixed(1) + " min") + row("Injuries", r.inj) +
      row("Rating", starStr(r.stars)) + `<h4>Money</h4>` + Object.entries(r.led).sort((a, b) => b[1] - a[1]).map(([k, v]) => row(k, fmt$(v))).join("") + row("<b>Net (excl. construction)</b>", fmt$(r.inc - r.exp)) +
      `<h4>Top comments</h4>` + (r.th.length ? r.th.map(([k, v]) => row("“" + k + "”", v)).join("") : `<div class="muted">–</div>`);
  } else if (panelTab === "season") {
    const s = G.seasonReport;
    h = head("🏁 Season " + s.year + " complete!") + row("Visits", s.visits.toLocaleString()) + row("Busiest day", s.best) + row("Income", fmt$(s.inc)) + row("Operating costs", fmt$(s.exp)) + row("<b>Operating profit</b>", fmt$(s.profit)) + row("Spent on construction", fmt$(s.built)) +
      row("Off-season upkeep", fmt$(s.summer)) + row("Reputation", starStr(s.stars)) + row("Season passes sold for next season", G.passes) +
      `<p class="muted">Summer: lifts were serviced and construction finished. A new winter begins.</p><div class="btns"><button class="btn pri" data-p="close">Start season ${G.year}</button></div>`;
  }
  p.innerHTML = h; drawCharts();
}
function starStr(v) { v = clamp(v || 0, 0, 5); let s = ""; for (let i = 1; i <= 5; i++) s += v >= i - 0.25 ? "★" : v >= i - 0.75 ? "⯪" : "☆"; return `<span style="color:var(--gold)">${s}</span> ${v.toFixed(1)}`; }
$("panel").oninput = e => { const k = e.target.dataset.s; if (!k) return; const v = +e.target.value; if (k === "marketing") G.budget.marketing = v; else G.prices[k] = v; e.target.nextElementSibling.textContent = k === "food" ? Math.round(v * 100) + "%" : k === "marketing" ? fmt$(v) : "$" + v; };
$("panel").onchange = () => { if (panelTab === "money") renderPanel(); };
$("panel").onclick = e => {
  const a = e.target.dataset.p, g = e.target.dataset.g;
  if (g) { const v = +e.target.dataset.v; if (g === "snowOn") G.snowOn = !!v; else G.budget[g] = v; renderPanel(); return; }
  if (a === "close") closePanel(); if (a === "borrow") { if (G.loan < 15e6) { G.loan += 1000000; G.cash += 1000000; } renderPanel(); } if (a === "repay") { G.loan -= 1000000; G.cash -= 1000000; renderPanel(); }
  if (a === "save") { save(); toast("💾 Saved"); } if (a === "new") { if (confirm("Start over on a new mountain? Your current resort will be lost.")) { localStorage.removeItem(SAVE_KEY); startNew(); closePanel(); } }
  if (a === "help") { openPanel("menu"); }
};
function drawCharts() {
  const draw = (id, vals, col, zero) => { const c = $(id); if (!c) return; const r = c.getBoundingClientRect(); c.width = r.width * DPR; c.height = r.height * DPR; const x = c.getContext("2d"); x.scale(DPR, DPR);
    if (vals.length < 2) { x.fillStyle = "#14213d88"; x.font = "12px system-ui"; x.fillText("Not enough days yet", 10, 20); return; }
    let lo = Math.min(...vals, zero ? 0 : Infinity), hi = Math.max(...vals, 1); if (hi === lo) hi = lo + 1; const X = i => 6 + i / (vals.length - 1) * (r.width - 12), Y = v => r.height - 14 - (v - lo) / (hi - lo) * (r.height - 26);
    if (lo < 0) { x.strokeStyle = "#e0365a55"; x.beginPath(); x.moveTo(0, Y(0)); x.lineTo(r.width, Y(0)); x.stroke(); }
    x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); vals.forEach((v, i) => i ? x.lineTo(X(i), Y(v)) : x.moveTo(X(i), Y(v))); x.stroke();
    x.fillStyle = "#14213d99"; x.font = "11px system-ui"; x.fillText(id === "chCash" ? fmt$(hi) : Math.round(hi), 6, 11); x.fillText(id === "chCash" ? fmt$(lo) : Math.round(lo), 6, r.height - 3); };
  const h = G.hist.slice(-60); draw("chCash", h.map(q => q.cash), "#2563eb", false); draw("chGuests", h.map(q => q.guests), "#17a05d", true);
}

// ---------- toasts, HUD, hints ----------
function toast(msg, kind = "") { const t = document.createElement("div"); t.className = "toast card " + kind; t.textContent = msg; const box = $("toasts"); box.prepend(t); while (box.children.length > 5) box.lastChild.remove(); setTimeout(() => t.remove(), 6500); }
function updateHud() {
  $("cash").textContent = G.sandbox ? "∞" : fmt$(G.cash); $("cash").className = G.cash < 0 ? "neg" : ""; $("loanT").textContent = G.sandbox ? "sandbox: building is free" : G.loan ? "loan " + fmt$(G.loan) : "no loan";
  $("date").textContent = timeStr(G.min); $("dateS").textContent = dateStr(G.day) + " · Y" + G.year + (isHoliday(G.day) ? " 🎉" : isWeekend(G.day) ? " · weekend" : "");
  $("wx").textContent = WX[G.wx.type].i + " " + Math.round(G.wx.temp) + "°"; $("wxS").textContent = G.wx.wind + " km/h" + (G.lastSnow > 5 ? " · " + Math.round(G.lastSnow) + " cm new" : "");
  const on = guests.reduce((a, g) => a + (g.st !== "gone"), 0); $("guests").textContent = "⛷ " + on; $("guestS").textContent = G.today.arrived + " today";
  $("stars").innerHTML = starStr(G.rep).replace(/ [\d.]+$/, ""); $("starS").textContent = "reputation " + G.rep.toFixed(1);
}
function updateHint(force) {
  const h = $("hint"); if (force) { h.textContent = force; return; }
  if (tool.mode === "lift") h.textContent = tool.a && tool.await ? "Tap where the top of the lift should go" : "Drag from the bottom to the top of your " + LT[tool.type].name;
  else if (tool.mode === "trail") h.textContent = "Draw a trail downhill: start at a lift top, end at the lodge, a lift bottom or another trail";
  else if (tool.mode === "bld") h.textContent = "Tap to place the " + BT[tool.type].name;
  else if (!G.goals.lift) h.textContent = "👋 Start with a lift: tap 🚡 Lifts and drag from near the lodge up the mountain";
  else if (!G.goals.loop) h.textContent = "Now tap ⛷️ Trails and draw a run from the top of your lift back down to the lodge";
  else if (!G.goals.rental) h.textContent = "Most beginners rent their gear: build a 🎿 Rental Shop near the lodge";
  else if (G.day === 0 && G.min < 480 && speed === 0) h.textContent = "Press ▶ to open for the day";
  else h.textContent = "";
}

// ---------- drawing ----------
const flakes = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), s: rnd(0.6, 1.6) }));
let clock = 0;
function draw() {
  const z = cam.z; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = "#cfdbea"; ctx.fillRect(0, 0, W, Hh);
  ctx.setTransform(z * DPR, 0, 0, z * DPR, (W / 2 - cam.x * z) * DPR, (Hh / 2 - cam.y * z) * DPR);
  ctx.imageSmoothingEnabled = true; ctx.drawImage(terrC, 0, 0, MW, MH);
  const px = 1 / z; ctx.lineJoin = ctx.lineCap = "round";
  // trail corridors, then the trail lines over them
  for (const t of G.trails) { ctx.beginPath(); t.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    const c = trailCond(t); ctx.strokeStyle = t.build > 0 ? "rgba(230,236,246,0.8)" : c.d < 20 ? "rgba(190,175,150,0.9)" : t.groomOn && t.groom > 0.5 ? "#fbfdff" : "#eef3fb"; ctx.lineWidth = t.w; ctx.stroke(); }
  ctx.drawImage(treeC, 0, 0, MW, MH);
  for (const t of G.trails) {
    ctx.beginPath(); t.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); const open = trailOpen(t);
    if (sel === t) { ctx.strokeStyle = "rgba(255,200,0,0.55)"; ctx.lineWidth = t.w + 8 * px; ctx.stroke(); }
    ctx.strokeStyle = t.build > 0 ? "#f08a24" : DIFF[t.diff].c; ctx.globalAlpha = open || t.build > 0 ? 0.95 : 0.4; ctx.lineWidth = Math.max(2.4 * px, 2.2); ctx.setLineDash(t.build > 0 || !open ? [8 * px, 6 * px] : t.diff === 3 ? [14 * px, 4 * px] : []); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    if (t.cannons > 0 && z > 0.8) { ctx.fillStyle = "#5aa0ff"; const step = 40 / t.cannons; for (let s = 10; s < t.len; s += step) { const q = posAt(t.pts, t.cum, s); ctx.fillRect(q.x - q.dy * t.w * 0.55 - 1.2, q.y + q.dx * t.w * 0.55 - 1.2, 2.4, 2.4); } }
  }
  // buildings
  for (const b of G.blds) { const B = BT[b.type], s = B.size, h = s / 2;
    ctx.fillStyle = "rgba(20,30,60,0.25)"; ctx.fillRect(b.x - h + 3, b.y - h + 3, s, s);
    ctx.fillStyle = b.type === "parking" ? "#8a93a6" : b.build > 0 ? "#d9c7a0" : { lodge: "#8a4b2c", hotel: "#6b3c5c", restaurant: "#9c3b2a", cafe: "#a0622e", garage: "#5d6670", school: "#2f6e9c", rental: "#2b7a5c", toilets: "#56708a", aid: "#b8323c", patrol: "#b8323c" }[b.type];
    roundRect(b.x - h, b.y - h, s, s, Math.min(4, s * 0.15)); ctx.fill();
    if (b.type === "parking") { ctx.strokeStyle = "#fff8"; ctx.lineWidth = 0.6; for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(b.x - h + i * s / 8, b.y - h + 4); ctx.lineTo(b.x - h + i * s / 8, b.y - 4); ctx.moveTo(b.x - h + i * s / 8, b.y + 4); ctx.lineTo(b.x - h + i * s / 8, b.y + h - 4); ctx.stroke(); } }
    else { ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillRect(b.x - h + 2, b.y - h + 2, s - 4, s * 0.18); }
    if (sel === b) { ctx.strokeStyle = "#ffc800"; ctx.lineWidth = 3 * px; ctx.strokeRect(b.x - h - 2 * px, b.y - h - 2 * px, s + 4 * px, s + 4 * px); }
    const fs = Math.max(s * 0.55, 13 * px); ctx.font = fs + "px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(b.build > 0 ? "🚧" : B.icon, b.x, b.y + 1);
    if (!b.served && b.build <= 0) { ctx.font = 12 * px + "px system-ui"; ctx.fillText("⚠️", b.x + h, b.y - h); }
  }
  // lifts
  for (const L of G.lifts) {
    const dx = L.b.x - L.a.x, dy = L.b.y - L.a.y, len = L.len, ux = dx / len, uy = dy / len, nx = -uy, ny = ux, T = LT[L.type], surf = L.type === "carpet" || L.type === "tbar";
    if (sel === L) { ctx.strokeStyle = "rgba(255,200,0,0.6)"; ctx.lineWidth = 12 * px + 6; ctx.beginPath(); ctx.moveTo(L.a.x, L.a.y); ctx.lineTo(L.b.x, L.b.y); ctx.stroke(); }
    ctx.strokeStyle = L.build > 0 ? "#f08a24" : L.broken ? "#e0365a" : "#202634"; ctx.lineWidth = Math.max(1.4 * px, 0.6); ctx.setLineDash(L.build > 0 ? [6 * px, 5 * px] : []);
    const off = surf ? 0 : 2.2; for (const o of off ? [-off, off] : [0]) { ctx.beginPath(); ctx.moveTo(L.a.x + nx * o, L.a.y + ny * o); ctx.lineTo(L.b.x + nx * o, L.b.y + ny * o); ctx.stroke(); } ctx.setLineDash([]);
    if (!surf && z > 0.45) { ctx.fillStyle = "#202634"; const n = Math.max(1, Math.round(len / 70)); for (let i = 1; i < n; i++) { const q = i / n; ctx.fillRect(L.a.x + dx * q - 1.8, L.a.y + dy * q - 1.8, 3.6, 3.6); } }
    for (const [p, big] of [[L.a, 1], [L.b, 0.8]]) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(dy, dx)); ctx.fillStyle = L.build > 0 ? "#f0b070" : "#39404f"; const s = (L.type === "gondola" ? 13 : surf ? 6 : 9) * big; ctx.fillRect(-s * 0.7, -s / 2, s * 1.4, s); ctx.restore(); }
    if (liftRunning(L) && z > 0.6) { const sp = L.type === "gondola" ? 45 : surf ? 14 : 22, ph = (clock * T.speed) % sp; ctx.fillStyle = L.type === "gondola" ? "#e0365a" : "#202634";
      for (let s = ph; s < len; s += sp) { const q = s / len; ctx.fillRect(L.a.x + dx * q + nx * off - 1.3, L.a.y + dy * q + ny * off - 1.3, 2.6, 2.6); if (off) { const r = 1 - q; ctx.fillRect(L.a.x + dx * r - nx * off - 1.3, L.a.y + dy * r - ny * off - 1.3, 2.6, 2.6); } } }
    if (L.broken || L.hold) { ctx.font = 16 * px + "px system-ui"; ctx.textAlign = "center"; ctx.fillText(L.broken ? "🛠️" : "💨", L.a.x + dx / 2, L.a.y + dy / 2); }
  }
  // guests
  const gs = Math.max(2.2 * px, 1.6); const byC = [[], [], [], []];
  for (const g of guests) { if (g.st === "gone" || g.st === "in") continue; let x = g.x, y = g.y;
    if (g.st === "queue") { const L = g.lift, i = L.queue.indexOf(g), ux = (L.b.x - L.a.x) / L.len, uy = (L.b.y - L.a.y) / L.len; x = L.a.x - ux * (6 + Math.floor(i / 5) * 2.6) + uy * ((i % 5) - 2) * 2.6; y = L.a.y - uy * (6 + Math.floor(i / 5) * 2.6) - ux * ((i % 5) - 2) * 2.6; }
    byC[g.skill].push(x, y); }
  byC.forEach((a, k) => { ctx.fillStyle = SKC[k]; for (let i = 0; i < a.length; i += 2) ctx.fillRect(a[i] - gs / 2, a[i + 1] - gs / 2, gs, gs); });
  if (sel && sel.st && sel.st !== "gone") { ctx.strokeStyle = "#ffc800"; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.arc(sel.x, sel.y, 7 * px, 0, 7); ctx.stroke(); }
  // tool previews
  if (tool.mode === "trail" && tool.pts && tool.pts.length > 1) { const pts = tool.pending ? tool.pending.pts : tool.pts; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 20; ctx.stroke(); ctx.strokeStyle = tool.pending ? (tool.pending.err ? "#e0365a" : DIFF[tool.pending.diff].c) : "#14213d"; ctx.lineWidth = 3 * px; ctx.setLineDash([10 * px, 6 * px]); ctx.stroke(); ctx.setLineDash([]); }
  if (tool.mode === "lift" && tool.a) { const b = tool.b || tool.a; ctx.strokeStyle = tool.pending && tool.pending.err ? "#e0365a" : "#14213d"; ctx.lineWidth = 3 * px; ctx.setLineDash([10 * px, 6 * px]); ctx.beginPath(); ctx.moveTo(tool.a.x, tool.a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "#14213d"; ctx.beginPath(); ctx.arc(tool.a.x, tool.a.y, 6 * px, 0, 7); ctx.fill(); if (tool.b) { const s = liftStats(tool.type, tool.a, tool.b); drawLabel(toScreen(b.x, b.y), fmtM(s.len) + " · +" + Math.round(s.rise) + " m", s.err ? "#e0365a" : "#14213d"); } }
  if (tool.mode === "bld" && tool.pos) { const B = BT[tool.type], err = bldOK(tool.type, tool.pos.x, tool.pos.y); ctx.fillStyle = err ? "rgba(224,54,90,0.45)" : "rgba(23,160,93,0.45)"; ctx.fillRect(tool.pos.x - B.size / 2, tool.pos.y - B.size / 2, B.size, B.size); }
  if (tool.mode === "lift" || tool.mode === "trail") { ctx.fillStyle = "rgba(255,200,0,0.9)"; for (const L of G.lifts) { const p = tool.mode === "trail" ? L.b : L.a; ctx.beginPath(); ctx.arc(p.x, p.y, 5 * px, 0, 7); ctx.fill(); } }
  // labels in screen space
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (z > 0.55) { ctx.font = "700 11px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const t of G.trails) { const q = posAt(t.pts, t.cum, t.len * 0.35), s = toScreen(q.x, q.y); if (s.x < -50 || s.y < -20 || s.x > W + 50 || s.y > Hh + 20) continue; drawLabel(s, DIFF[t.diff].sym + " " + t.name, DIFF[t.diff].c); }
    for (const L of G.lifts) { const s = toScreen(lerp(L.a.x, L.b.x, 0.5), lerp(L.a.y, L.b.y, 0.5)); if (z > 0.8) drawLabel({ x: s.x, y: s.y - 14 }, L.name + (L.queue.length > 20 ? " · " + L.queue.length + " in line" : ""), "#202634"); } }
  // weather + night
  if (G.wx.type === "snow" || G.wx.type === "storm") { ctx.fillStyle = "rgba(255,255,255,0.85)"; const n = G.wx.type === "storm" ? 90 : 50; for (let i = 0; i < n; i++) { const f = flakes[i]; f.y = (f.y + 0.0016 * f.s * (G.wx.type === "storm" ? 2 : 1)) % 1; f.x = (f.x + (G.wx.type === "storm" ? 0.003 : 0.0004)) % 1; ctx.fillRect(f.x * W, f.y * Hh, 2 * f.s, 2 * f.s); } }
  if (G.wx.type === "fog" || G.wx.type === "storm") { ctx.fillStyle = "rgba(235,240,248,0.22)"; ctx.fillRect(0, 0, W, Hh); }
  const dusk = clamp((G.min - 990) / 50, 0, 1) * 0.45 + clamp((450 - G.min) / 30, 0, 1) * 0.12; if (dusk > 0) { ctx.fillStyle = `rgba(16,24,64,${dusk})`; ctx.fillRect(0, 0, W, Hh); }
}
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawLabel(s, text, col) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.font = "700 11px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = "rgba(255,255,255,0.88)"; roundRect(s.x - w / 2, s.y - 9, w, 18, 6); ctx.fill(); ctx.fillStyle = col; ctx.fillText(text, s.x, s.y + 0.5);
  ctx.setTransform(cam.z * DPR, 0, 0, cam.z * DPR, (W / 2 - cam.x * cam.z) * DPR, (Hh / 2 - cam.y * cam.z) * DPR);
}

// ---------- main loop ----------
const SPEEDS = [0, 120, 360, 1000];
let last = performance.now(), hudT = 0, inspT = 0;
function frame(now) {
  const rdt = Math.min(0.1, (now - last) / 1000); last = now; clock += rdt;
  if (G && $("menu").classList.contains("hide")) {
    let gdt = rdt * SPEEDS[speed];
    while (gdt > 0) { const d = Math.min(gdt, 20); tick(d); gdt -= d;
      const allGone = !guests.some(g => g.st !== "gone");
      if (G.min >= LEAVE_MIN + 20 && (allGone || G.min > LEAVE_MIN + 40)) { const r = endDay(); afterDay(r); break; } }
    if (treesDirty) { treesDirty = false; restampClearing(); paintTrees(); }
    hudT -= rdt; if (hudT <= 0) { hudT = 0.25; updateHud(); }
    inspT -= rdt; if (inspT <= 0) { inspT = 0.5; if (sel) renderInsp(); if (panelTab === "resort") renderPanel(); }
    draw();
  }
  requestAnimationFrame(frame);
}
function afterDay(r) {
  save();
  if (r && r.season) { setSpeed(0); openPanel("season"); return; }
  const rep = G.lastReport; if (rep) { const net = rep.inc - rep.exp; const t = document.createElement("div"); t.className = "toast card " + (net >= 0 ? "good" : "bad"); t.style.pointerEvents = "auto"; t.style.cursor = "pointer";
    t.innerHTML = `📰 <b>${rep.date}</b>: ${rep.guests} guests · ${net >= 0 ? "+" : ""}${fmt$(net)} · ${starStr(rep.stars)} <u>details</u>`; t.onclick = () => openPanel("report"); $("toasts").prepend(t); setTimeout(() => t.remove(), 9000); }
  if (G.lastSnow > 15) toast("❄️ Powder day! " + Math.round(G.lastSnow) + " cm of fresh snow overnight", "good");
  if (G.wx.type === "storm") toast("🌬️ Blizzard today: high winds may close chairlifts", "bad");
  if (G.lifts.some(L => L.hold)) toast("💨 Wind hold on " + G.lifts.filter(L => L.hold).map(L => L.name).join(", "), "bad");
  if (G.cash < -1500000) toast("🏦 You're deep in the red: borrow from the bank in Finance or cut costs", "bad");
  updateHint(); if (panelTab) renderPanel();
}
function startNew(sandbox) { const q = +new URLSearchParams(location.search).get("seed"); newGame(q || Math.floor(Math.random() * 1e6), sandbox); guests = []; sel = null; setTool("select"); setSpeed(0); fitView(); $("menu").classList.add("hide"); updateHint(); updateHud(); }
function fitView() { cam.z = Math.max(zMin(), Math.min(W / 900, Hh / 700)); cam.x = BASE.x; cam.y = BASE.y - 300 / cam.z * 0.6; clampCam(); }
$("newBtn").onclick = () => { if (localStorage.getItem(SAVE_KEY) && !confirm("Start a new mountain? Your saved resort will be replaced.")) return; startNew(false); };
$("sandBtn").onclick = () => { if (localStorage.getItem(SAVE_KEY) && !confirm("Start a new mountain? Your saved resort will be replaced.")) return; startNew(true); };
$("contBtn").onclick = () => { try { deserialize(localStorage.getItem(SAVE_KEY)); sel = null; setTool("select"); setSpeed(0); fitView(); $("menu").classList.add("hide"); updateHint(); updateHud(); } catch (e) { console.error(e); toast("Save was unreadable; starting fresh", "bad"); startNew(); } };
if (localStorage.getItem(SAVE_KEY)) $("contBtn").classList.remove("hide");
resize(); requestAnimationFrame(frame);
window.__st = { get G() { return G; }, get guests() { return guests; }, tick, endDay, addLift, addTrail, addBuilding, startNew, setSpeed, cam, rebuildNet, trailStats, liftStats };
