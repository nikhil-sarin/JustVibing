// ============================================================
// Powder Peak: the frame loop, camera, HUD, map, menus and start-up.
// ============================================================
function placeRider(r, dt) {
  const m = r.m; m.root.position.set(r.x, r.y, r.z);
  if (r.crash > 0) m.root.rotation.set(r.t * 9, r.yaw + r.t * 5, r.t * 7, "YXZ");
  else if (r.air) m.root.rotation.set(r.flip, r.airYaw + r.spin, 0, "YXZ");
  else if (state === "lift") m.root.rotation.set(0, r.yaw, 0, "YXZ");
  else {
    if (!r.grind) r.spinVis *= Math.exp(-10 * dt);
    const e = 0.5, s = Math.sin(r.yaw), c = Math.cos(r.yaw), fx = -s, fz = -c;   // slope along and across the board
    const ga = (hgt(r.x + fx * e, r.z + fz * e) - hgt(r.x - fx * e, r.z - fz * e)) / (2 * e), gc = (hgt(r.x + fz * -e, r.z - fx * -e) - hgt(r.x - fz * -e, r.z + fx * -e)) / (2 * e);
    m.root.rotation.set(Math.atan(ga), r.yaw + r.spinVis, -Math.atan(gc) - 0.4 * r.lean, "YXZ");
  }
  m.root.visible = r.inv <= 0 || Math.floor(r.inv * 10) % 2 === 0;
  poseRider(r, dt);
  const gy = hgt(r.x, r.z), above = r.y - gy; m.sh.position.set(r.x, gy + 0.05, r.z); m.sh.visible = state !== "lift"; m.sh.scale.setScalar(clamp(1 - above * 0.05, 0.4, 1)); m.sh.material.opacity = clamp(0.25 - above * 0.015, 0.06, 0.25);
}
let camInit = true, camYaw = 0, camSide = 0; const camPos = new THREE.Vector3(), camOff = new THREE.Vector3(), look = new THREE.Vector3(), fwd = new THREE.Vector3(), rgt = new THREE.Vector3(), pos = new THREE.Vector3();
function updateCamera(rdt) {
  const r = P, sp = Math.hypot(r.vx, r.vz); pos.set(r.x, r.y, r.z);
  if (state === "lift") {   // ride up: watch from behind and off to the side, the mountain ahead
    const l = r.lift.l; fwd.set(l.dx, 0, l.dz); rgt.set(-l.dz, 0, l.dx);
    const tgt = V1.copy(pos).addScaledVector(fwd, -9).addScaledVector(rgt, 5); tgt.y += 3;
    camPos.copy(tgt); camera.position.copy(camPos); look.copy(pos).addScaledVector(fwd, 14); look.y += 2; camera.lookAt(look); camInit = false;
    camera.fov = lerp(camera.fov, 62, 1 - Math.exp(-3 * rdt)); camera.updateProjectionMatrix();
  } else {
    const wantYaw = sp > 2.5 ? yawOf(r.vx, r.vz) : r.yaw;
    camYaw = camInit ? wantYaw : camYaw + wrapPi(wantYaw - camYaw) * (1 - Math.exp(-(r.air ? 1.6 : sp > 2.5 ? 4.5 : 2.5) * rdt));
    fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw)); rgt.set(-fwd.z, 0, fwd.x);
    const bigAir = r.air && r.airT > 0.45; camSide = lerp(camSide, bigAir ? 1 : 0, 1 - Math.exp(-(bigAir ? 1.6 : 4) * rdt));
    const dist = 4.6 + sp * 0.025 + (r.boosting ? 0.7 : 0) + camSide * 1.2, hC = 1.7 + sp * 0.01 + camSide * 0.8;
    const target = V1.copy(pos).addScaledVector(fwd, -dist).addScaledVector(rgt, camSide * 3); target.y = Math.max(pos.y + hC, hgt(target.x, target.z) + 1.3);
    target.sub(pos);
    if (camInit) camOff.copy(target); else { const kx = 1 - Math.exp(-8 * rdt); camOff.x = lerp(camOff.x, target.x, kx); camOff.z = lerp(camOff.z, target.z, kx); camOff.y = lerp(camOff.y, target.y, 1 - Math.exp(-(r.air ? 4 : 10) * rdt)); }
    camPos.copy(pos).add(camOff); camera.position.copy(camPos);
    shake = Math.max(0, shake - rdt * 2.5); const rum = (!r.air ? clamp((sp - 18) / 30, 0, 1) * 0.035 : 0) + shake * 0.25;
    if (rum) camera.position.add(V2.set((Math.random() - 0.5) * rum, (Math.random() - 0.5) * rum, (Math.random() - 0.5) * rum));
    look.copy(pos).addScaledVector(fwd, 8 - camSide * 6); look.y = pos.y + 0.9; camera.lookAt(look); camInit = false;
    const fov = 64 + Math.min(22, sp * 0.5) + (r.boosting ? 7 : 0); camera.fov = lerp(camera.fov, fov, 1 - Math.exp(-3 * rdt)); camera.updateProjectionMatrix();
  }
  backdrop.position.set(camera.position.x, 0, camera.position.z); sky.position.copy(camera.position);
  const sc = V1.copy(pos).addScaledVector(fwd, 14); sun.target.position.copy(sc); sun.position.copy(sc).addScaledVector(SUN_DIR, 150);
}

// ---------- carve tracks in the snow behind you ----------
function updateTrail(r) {
  const on = !r.air && !r.grind && r.crash <= 0 && state === "play", y = hgt(r.x, r.z) + 0.04;
  if (!trailLast || Math.hypot(r.x - trailLast[0], r.z - trailLast[1]) > 0.7) {
    const w = 0.16 + Math.abs(r.lean) * 0.1, c = Math.cos(r.yaw), s = Math.sin(r.yaw);
    trailPts.push(on ? [r.x + c * w, y, r.z - s * w, r.x - c * w, y, r.z + s * w] : null); if (trailPts.length > TN) trailPts.shift(); trailLast = [r.x, r.z];
    let n = 0; for (let i = 0; i < trailPts.length; i++) { const q = trailPts[i]; if (q) tPos.set(q, i * 6); if (i && q && trailPts[i - 1]) { const a = (i - 1) * 2; tIdx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], n); n += 6; } }
    tGeo.attributes.position.needsUpdate = true; tGeo.index.needsUpdate = true; tGeo.setDrawRange(0, n); }
}
// ---------- the rear-view mirror when something's chasing you ----------
const rearCam = new THREE.PerspectiveCamera(58, 16 / 9, 0.5, 3000);
function renderRear() {
  if (!AV.on || state !== "play") { $("rear").style.display = "none"; return; }
  const el = $("rear"); el.style.display = "block"; const b = el.getBoundingClientRect(), A = AV;
  pathPos(A.path, A.s, _av); _av.y = Hg(_av.x, _av.z) + 6;
  const dx = _av.x - P.x, dz = _av.z - P.z, d = Math.hypot(dx, dz) || 1; rearCam.position.set(P.x - dx / d * 3, P.y + 3, P.z - dz / d * 3); rearCam.lookAt(_av.x, Math.max(_av.y, P.y + 1), _av.z);
  rearCam.aspect = b.width / b.height; rearCam.updateProjectionMatrix();
  const top = innerHeight - b.bottom; renderer.setScissorTest(true); renderer.setScissor(b.left, top, b.width, b.height); renderer.setViewport(b.left, top, b.width, b.height);
  P.m.root.visible = false; renderer.render(scene, rearCam); P.m.root.visible = true;
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
}
// ---------- HUD ----------
let promptFor = null;
const clockStr = () => { const h = Math.floor(TOD), m = Math.floor((TOD - h) * 60); return `${h}:${String(m).padStart(2, "0")}`; };
function hud(dt) {
  const sp = Math.hypot(P.vx, P.vz) * 3.6;
  $("spd").innerHTML = `${Math.round(sp)}<small> km/h</small>`; $("score").textContent = P.score.toLocaleString() + " pts";
  $("stars").textContent = `★ ${Object.keys(SAVE.done).length}/${W.challenges.length}  ❄ ${SAVE.flakes.length}/${W.flakes.length}`;
  const o = cellOf(P.x, P.z), tid = TID[o] >= 0 && GR[o] > 0 ? TID[o] : -1, here = state === "lift" ? "🚡 " + P.lift.l.name : tid >= 0 ? DIFF[W.trails[tid].diff].sym + " " + W.trails[tid].name : P.y > 700 ? "Backcountry" : P.z > 1300 ? "Village" : "Off piste";
  $("where").innerHTML = `${here}<br><small>${clockStr()} · ${Math.round(P.y)} m</small>`;
  // combo, boost, balance
  const cb = $("combo"); if (P.comboT > 0 && P.combo > 0) { cb.style.opacity = 1; cb.querySelector("span").textContent = "x" + (1 + Math.min(8, P.combo) * 0.5); cb.querySelector("b").style.width = (P.comboT / COMBO_T * 100) + "%"; } else cb.style.opacity = 0;
  $("boostFill").style.width = (P.tricky > 0 ? P.tricky / TRICKY_T : P.boost) * 100 + "%"; $("boostWrap").classList.toggle("tricky", P.tricky > 0); $("boostLbl").textContent = P.tricky > 0 ? "TRICKY!" : "BOOST";
  $("bal").style.display = P.grind ? "block" : "none"; if (P.grind) $("bal").querySelector("i").style.left = (50 + clamp(P.bal, -1, 1) * 50) + "%";
  // the action prompt: ride a lift, talk to a rider
  let pr = null; if (state === "play" && !P.ch) { const l = nearStation(); if (l) pr = { t: "🚡 Ride " + l.name, f: () => boardLift(l) }; else { const c = nearNPC(); if (c) pr = { t: `💬 ${c.npc.c.name}: ${c.title}`, f: () => talk(c) }; } }
  promptFor = pr; $("act").style.display = pr ? "" : "none"; if (pr) $("act").textContent = pr.t + (isTouch ? "" : "  [F]");
  // challenge HUD
  if (P.ch) { const ch = P.ch, c = ch.c; let s = `<b>${c.title}</b><br>`;
    if (c.kind === "race") { const me = ch.idx * 4, them = rival.s; s += `${fmtT(ch.t)} · ${me >= them ? "🥇 leading" : "🥈 " + Math.round(them - me) + " m behind"} · ${Math.max(0, Math.round(c.trail.len - me))} m to go`; }
    if (c.kind === "gates") s += `${fmtT(ch.t + ch.pen)} / ${fmtT(ch.par || Math.round(c.trail.len / 12.5))} · gate ${Math.min(ch.gate + 1, c.gates)}/${c.gates}`;
    if (c.kind === "tricks") s += `${(P.score - ch.score0).toLocaleString()} / ${c.target.toLocaleString()} pts · ${Math.max(0, Math.round(c.trail.len - ch.idx * 4))} m to go`;
    if (c.kind === "air") s += `${Math.max(0, Math.ceil(ch.limit - ch.t))} s left`;
    $("chHud").innerHTML = s; } $("chHud").style.display = P.ch && !AV.on ? "" : "none";
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $("msg").style.opacity = 0; }
  if (trickT > 0) { trickT -= dt; if (trickT <= 0) $("trick").style.opacity = 0; }
  drawCompass();
}
function drawCompass() {   // a tiny map in the corner
  const c = $("mini"), x = c.getContext("2d"), S = c.width, R = 260, k = S / (2 * R); if (!MAPC) return;
  x.save(); x.clearRect(0, 0, S, S); x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); x.clip();
  x.translate(S / 2, S / 2); x.rotate(camYaw); x.scale(k, k); x.translate(-P.x, -P.z);
  const ms = MAPC.width / (MAPR.x1 - MAPR.x0); x.fillStyle = "#dfe8f5"; x.fillRect(P.x - R * 1.5, P.z - R * 1.5, R * 3, R * 3); x.drawImage(MAPC, (P.x - R * 1.5 - MAPR.x0) * ms, (P.z - R * 1.5 - MAPR.z0) * ms, R * 3 * ms, R * 3 * ms, P.x - R * 1.5, P.z - R * 1.5, R * 3, R * 3);
  for (const z of AV.zones) { x.fillStyle = "#e0193d44"; x.strokeStyle = "#e0193d"; x.lineWidth = 4; x.beginPath(); x.arc(z.x, z.z, z.r, 0, 7); x.fill(); x.stroke(); }
  if (AV.on) { pathPos(AV.path, AV.s, _av); const p = AV.path.pts[clamp(Math.floor(AV.s / 4), 0, AV.path.pts.length - 1)]; x.strokeStyle = "#ffffff"; x.lineWidth = 14; x.beginPath(); x.moveTo(_av.x - p.dz * AV.hw, _av.z + p.dx * AV.hw); x.lineTo(_av.x + p.dz * AV.hw, _av.z - p.dx * AV.hw); x.stroke(); }
  for (const ch of W.challenges) { x.fillStyle = SAVE.done[ch.id] ? "#7dffb0" : "#ffd93d"; x.beginPath(); x.arc(ch.x, ch.z, 9, 0, 7); x.fill(); x.strokeStyle = "#000a"; x.lineWidth = 3; x.stroke(); }
  if (P.ch && P.ch.c.kind === "race" && rival) { const t = P.ch.c.trail, p = trailPoint(t, rival.s); x.fillStyle = rival.c.jacket; x.beginPath(); x.arc(p.x, p.z, 8, 0, 7); x.fill(); }
  x.restore(); x.save(); x.translate(S / 2, S / 2); x.fillStyle = "#ff3d6e"; x.strokeStyle = "#fff"; x.lineWidth = 2; x.beginPath(); const a = camYaw - P.yaw; x.rotate(a); x.moveTo(0, -9); x.lineTo(6, 7); x.lineTo(-6, 7); x.closePath(); x.fill(); x.stroke(); x.restore();
  x.strokeStyle = "#ffffffaa"; x.lineWidth = 3; x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 2, 0, 7); x.stroke();
}

// ---------- the big map, with fast travel ----------
function openMap() {
  if (state !== "play") return; state = "map"; $("pad").classList.remove("on"); $("map").classList.add("show"); drawMap();
}
function closeMap() { hide("map"); state = "play"; $("pad").classList.add("on"); }
let mapSpots = [];
function drawMap() {
  const c = $("mapC"), asp = (MAPR.x1 - MAPR.x0) / (MAPR.z1 - MAPR.z0), land = innerWidth > innerHeight, Hh = Math.min(innerHeight - (land ? 48 : 170), (innerWidth - (land ? 260 : 44)) / asp, 1000), dpr = Math.min(2, devicePixelRatio || 1);
  c.height = Hh * dpr; c.width = Hh * asp * dpr; c.style.height = Hh + "px"; c.style.width = Hh * asp + "px";
  const x = c.getContext("2d"), k = c.width / (MAPR.x1 - MAPR.x0), m = v => (v - MAPR.x0) * k, mz = v => (v - MAPR.z0) * k; x.drawImage(MAPC, 0, 0, c.width, c.height); mapSpots = [];
  const dot = (px, pz, r, fill, txt) => { x.fillStyle = fill; x.beginPath(); x.arc(m(px), mz(pz), r, 0, 7); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 2; x.stroke(); if (txt) { x.fillStyle = "#000"; x.font = `bold ${r * 1.3}px system-ui`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(txt, m(px), mz(pz) + 1); } };
  const sc = c.height / 900;
  for (const s of W.stations) { const known = SAVE.st.includes(s.lift.id + ":" + s.end); dot(s.x, s.z, 11 * sc, known ? s.lift.col : "#888c", known ? "" : "?"); if (known) mapSpots.push({ x: m(s.x) / c.width, y: mz(s.z) / c.height, s }); }
  for (const z of AV.zones) dot(z.x, z.z, 9 * sc, "#e0193d", "!");
  for (const ch of W.challenges) dot(ch.x, ch.z, 9 * sc, SAVE.done[ch.id] ? "#7dffb0" : "#ffd93d", "★");
  for (const f of W.flakes) if (f.got) dot(f.x, f.z, 4 * sc, "#48dbfb");
  x.save(); x.translate(m(P.x), mz(P.z)); x.rotate(-P.yaw); x.fillStyle = "#ff3d6e"; x.strokeStyle = "#fff"; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -16 * sc); x.lineTo(11 * sc, 12 * sc); x.lineTo(-11 * sc, 12 * sc); x.closePath(); x.fill(); x.stroke(); x.restore();
  $("mapInfo").innerHTML = `<b>TRAIL MAP</b><br>★ ${Object.keys(SAVE.done).length}/${W.challenges.length} challenges<br>❄ ${SAVE.flakes.length}/${W.flakes.length} snowflakes<br>🚡 ${SAVE.st.length}/${W.stations.length} lift stations<br><br><small>Tap a coloured lift station to travel there. Grey ones are still to be found. Gold stars are riders with challenges. Red ! marks avalanche terrain.</small><br><br>`;
}
$("mapC").addEventListener("pointerdown", e => { const b = e.target.getBoundingClientRect(), u = (e.clientX - b.left) / b.width, v = (e.clientY - b.top) / b.height;
  let best = null, bd = 0.05; for (const sp of mapSpots) { const d = Math.hypot(sp.x - u, sp.y - v); if (d < bd) { bd = d; best = sp; } }
  if (best) { closeMap(); travel(best.s); } });
function travel(s) {
  const l = s.lift, out = s.end === "a" ? -1 : 1, x = s.x + l.dx * out * (s.end === "a" ? 12 : 14) - l.dz * (s.end === "a" ? 8 : 0), z = s.z + l.dz * out * (s.end === "a" ? 12 : 14) + l.dx * (s.end === "a" ? 8 : 0);
  if (P.ch) endChallenge(false, "CHALLENGE ABANDONED"); avCancel();
  Object.assign(P, { x, z, y: hgt(x, z), vx: 0, vz: 0, vy: 0, air: false, grind: null, crash: 0, inv: 1, yaw: s.end === "a" ? yawOf(l.dx, l.dz) : fallYaw(x, z) }); P.hist.length = 0;
  camInit = true; updateChunks(P.x, P.z, 0, true); msg(s.name, 1.4, true, true);
}

// ---------- per frame ----------
let saveT = 0;
function update(rdt) {
  const want = state === "play" && P.air && P.airT > 0.35 && (P.takeVy > 4 || P.airT > 0.9) && timeToLand(P) > 0.7 ? 0.62 : 1;
  tScale = lerp(tScale, want, 1 - Math.exp(-(want < tScale ? 5 : 12) * rdt)); const dt = rdt * tScale; tdt = rdt; clock += dt; TIME.value = clock;
  if (SET.tod === "cycle") TOD = (TOD + rdt * 24 / (20 * 60)) % 24; else TOD = SET.tod === "night" ? 22 : SET.tod === "dusk" ? 17.6 : 11;
  const inp = input();
  if (keys.act && !actHeld) doAct(); actHeld = keys.act;
  if (state === "play") {
    const h = dt / 2; for (let i = 0; i < 2; i++) step(P, P.ch && P.ch.count > 0 ? { steer: 0, vert: 0, jump: false, boost: false, grab: false } : inp, h);
    worldChecks(); if (P.ch) chStep(dt); avTrigger();
    if (P.comboT > 0 && !P.air && !P.grind && !P.press) P.comboT -= dt;
    if (P.tricky > 0) { P.tricky -= dt; if (P.tricky <= 0) { P.tricky = 0; P.boost = 0.3; } }
  } else if (state === "lift") liftStep(rdt);
  if (state === "play") avStep(dt); placeRider(P, dt); updateTrail(P); updateCamera(rdt); updateParticles(dt); updateFlakes(dt); updateChairs(dt);
  updateChunks(P.x, P.z);
  for (const f of W.flakes) if (!f.got && Math.abs(f.x - P.x) < 200 && Math.abs(f.z - P.z) < 200) { f.mesh.position.y = f.y + Math.sin(clock * 2.5 + f.id) * 0.25; f.mesh.material.rotation = clock; }
  for (const n of npcs) { const d = Math.hypot(n.m.root.position.x - P.x, n.m.root.position.z - P.z), vis = d < 220 && !(P.ch && P.ch.c.npc === n); n.m.root.visible = vis; n.m.sh.visible = vis;
    if (vis) { n.t += dt; n.m.root.rotation.y = yawOf(P.x - n.m.root.position.x, P.z - n.m.root.position.z); n.crouch = 0.1 + Math.sin(n.t * 2) * 0.04; poseRider(n, dt); n.m.sh.position.copy(n.m.root.position).y += 0.05; } }
  for (const c of W.challenges) c.beam.visible = !P.ch && Math.hypot(c.x - P.x, c.z - P.z) > 45;
  const kmh = Math.hypot(P.vx, P.vz) * 3.6; hud(rdt); windSet(kmh, P.air); drawFx(state === "play" ? kmh : 0, P.boosting, P.tricky > 0, rdt);
  $("vig").style.opacity = P.boosting || P.tricky > 0 ? 1 : 0; $("vig").classList.toggle("tricky", P.tricky > 0);
  applyTOD();
  saveT -= rdt; if (saveT <= 0 && state === "play" && !P.air && !P.ch && P.crash <= 0) { saveT = 5; SAVE.pos = [Math.round(P.x), Math.round(P.z)]; SAVE.tod = TOD; if (P.score > SAVE.best) SAVE.best = P.score; save(); }
}
let actHeld = false;
function doAct() { if (state === "lift") { P.lift.d = P.lift.l.plen; return; } if (promptFor) promptFor.f(); }
$("act").addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); ac(); doAct(); });
$("skip").addEventListener("pointerdown", e => { e.preventDefault(); if (state === "lift") P.lift.d = P.lift.l.plen; });
$("mapBtn").addEventListener("pointerdown", e => { e.preventDefault(); openMap(); });
$("mapClose").onclick = closeMap;
addEventListener("keydown", e => { if (e.code === "KeyM") { if (state === "play") openMap(); else if (state === "map") closeMap(); } });

// ---------- menus ----------
function hideOverlays() { for (const id of ["menu", "pause", "talk", "map"]) hide(id); }
function pauseGame() { state = "paused:" + state; $("pause").classList.add("show"); $("pad").classList.remove("on"); fxc.clearRect(0, 0, fx.width, fx.height); }
function resume() { if (!state.startsWith("paused")) return; state = state.slice(7); hide("pause"); $("pad").classList.add("on"); }
function toMenu() { if (P.ch) endChallenge(false, " "); state = "menu"; hideOverlays(); renderMenu(); $("menu").classList.add("show"); $("pad").classList.remove("on"); }
function spawnAtStart(fresh) {
  const base = W.lifts[0], p = !fresh && SAVE.pos ? SAVE.pos : [base.a[0] - 30, base.a[1] + 26];
  Object.assign(P, { x: p[0], z: p[1], vx: 0, vz: 0, vy: 0, air: false, grind: null, crash: 0, inv: 1 }); P.y = hgt(P.x, P.z);
  P.yaw = fresh || !SAVE.pos ? yawOf(base.a[0] - P.x, base.a[1] - P.z) : fallYaw(P.x, P.z); P.hist.length = 0;
  if (hitTest(P)) Object.assign(P, { x: base.a[0] - 30, z: base.a[1] + 26, y: hgt(base.a[0] - 30, base.a[1] + 26) });
}
function play() {
  if (P.c !== CHAR() || P.boardId !== myBoard()) { scene.remove(P.m.root, P.m.sh); const old = P; P = Object.assign(newRider(CHAR(), false), { x: old.x, z: old.z, y: old.y, yaw: old.yaw }); P.boardId = myBoard(); resetStats(P); }
  hideOverlays(); state = "play"; $("pad").classList.add("on"); camInit = true; windStart(); musicStart(); updateChunks(P.x, P.z, 0, true);
  if (!SAVE.seenHelp) { SAVE.seenHelp = true; save(); setTimeout(() => msg("Ride to the lift, or explore. Press M for the map.", 4, true), 600); }
}
function renderMenu() {
  const ch = $("chars"); ch.replaceChildren();
  ROSTER.forEach(c => { const b = document.createElement("button"); b.className = "b" + (c.id === CHAR().id ? " on" : ""); b.innerHTML = `<img src="${ICONS[c.id]}" alt="">${c.name}<small>${c.blurb}</small>`;
    b.onclick = () => { SET.char = c.id; saveSet(); renderMenu(); }; ch.append(b); });
  const ts = totalStars(), bd = $("boards"); bd.replaceChildren(); $("starTot").textContent = `· ★ ${ts}`;
  BOARDS.forEach(b => { const btn = document.createElement("button"), lock = ts < b.need; btn.className = "b" + ((myBoard() || "classic") === b.id ? " on" : ""); btn.disabled = lock;
    btn.innerHTML = `<img src="${boardPreview(b.id)}" alt="">${lock ? "🔒 ★ " + b.need : b.name}`; btn.onclick = () => { SET.board = b.id; saveSet(); renderMenu(); }; bd.append(btn); });
  const opt = (el, key, list) => { const r = $(el); r.replaceChildren(); for (const [v, l] of list) { const b = document.createElement("button"); b.className = "b" + (SET[key] === v ? " on" : ""); b.textContent = l; b.onclick = () => { SET[key] = v; saveSet(); applyQuality(); renderMenu(); }; r.append(b); } };
  opt("qualBtns", "qual", [["fast", "Graphics: Fast"], ["high", "Graphics: Sharp"]]); opt("soundBtns", "sound", [[true, "Sound on"], [false, "Sound off"]]); opt("musicBtns", "music", [[true, "Music on"], [false, "Music off"]]);
  opt("todBtns", "tod", [["cycle", "🕓 Day/night cycle"], ["day", "☀️ Always day"], ["dusk", "🌇 Sunset"], ["night", "🌙 Night"]]);
  const done = Object.keys(SAVE.done).length;
  $("progTxt").innerHTML = `★ ${done}/${W.challenges.length} challenges · ❄ ${SAVE.flakes.length}/${W.flakes.length} snowflakes· 🚡 ${SAVE.st.length}/${W.stations.length} lift stations found${SAVE.avEsc ? ` · ⚠ ${SAVE.avEsc} avalanches escaped` : ""}${SAVE.best ? ` · best session ${SAVE.best.toLocaleString()} pts` : ""}`;
  $("startBtn").textContent = SAVE.pos ? "KEEP RIDING" : "DROP IN";
  $("helpTxt").innerHTML = (isTouch
    ? "<b>Left side</b>: drag to steer (you tuck for speed automatically), pull down to brake. Push up on the flats to skate. <b>JUMP</b>: hold to crouch, release to pop. In the air drag left/right to <b>spin</b> and up/down to <b>flip</b>; hold <b>GRAB</b> and let go before you land. "
    : "<b>← →</b> steer · <b>↑</b> tuck (skate on the flats) · <b>↓</b> brake · <b>Space</b> hold to crouch, release to pop · <b>Shift</b> boost · <b>F</b> ride a lift or talk · <b>M</b> map. In the air: <b>← →</b> spin, <b>↑ ↓</b> flip, hold <b>E</b> to grab and let go before you land. ")
    + "The whole mountain is yours. Ride the <b>chairlifts</b> to reach new runs; find each lift station to unlock fast travel from the map. Riders waiting at the top of runs (look for the gold beams of light) set <b>challenges</b>: races, slaloms, trick contests and dares. Forty golden <b>snowflakes</b> are hidden in forests, the backcountry, off big jumps and beside the trails; every four earn a star. Stars unlock boards. Red-signed <b>avalanche terrain</b> up high will let go behind you: tuck and outrun it, or cut hard out the side of the slide. The <b>Park</b> has a jump line, a rail garden, a halfpipe and the Big One.";
}
function applyQuality() { const hi = SET.qual === "high", st = hi ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; if (renderer.shadowMap.type !== st) { renderer.shadowMap.type = st; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
  renderer.setPixelRatio(hi ? Math.min(2, devicePixelRatio || 1) : Math.min(1.25, devicePixelRatio || 1)); sun.shadow.mapSize.set(hi ? 2048 : 1024, hi ? 2048 : 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  resize(); }
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); const d = Math.min(1.5, devicePixelRatio || 1); fx.width = innerWidth * d; fx.height = innerHeight * d; if (state === "map") drawMap(); }
addEventListener("resize", resize);
$("startBtn").onclick = () => { ac(); play(); };
$("resetBtn").onclick = () => { if (!confirm("Forget all challenges, snowflakes and lift stations?")) return; store.set("pp-save", {}); location.reload(); };
$("resumeBtn").onclick = resume; $("quitBtn").onclick = toMenu;
$("homeBtn").onclick = () => { hide("pause"); state = "play"; travel(W.stations[0]); $("pad").classList.add("on"); };
$("pauseBtn").addEventListener("pointerdown", e => { e.preventDefault(); if (state === "play" || state === "lift") pauseGame(); });

// ---------- start-up ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state === "menu") { clock += dt; const a = clock * 0.05, R = 60; camera.position.set(P.x + Math.sin(a) * R, P.y + 22, P.z + Math.cos(a) * R); camera.lookAt(P.x, P.y + 2, P.z); placeRider(P, dt); updateChairs(dt); updateChunks(P.x, P.z); backdrop.position.set(camera.position.x, 0, camera.position.z); sky.position.copy(camera.position); applyTOD(); }
  else if (state === "play" || state === "lift") update(dt);
  musicTick(); sky.material.uniforms.time.value += dt;
  renderer.render(scene, camera); renderRear(); requestAnimationFrame(frame);
}
async function boot() {
  resize(); applyQuality();
  await genWorld((f, label) => { $("loadBar").style.width = (f * 100) + "%"; $("loadTxt").textContent = label + "…"; });
  findAvalancheZones(); buildProps(); buildMap(); buildBackdrop(); buildLamps(); buildAvalancheSigns(); makeNPCs();
  for (const f of W.flakes) if (SAVE.flakes.includes(f.id)) { f.got = true; f.mesh.visible = false; }
  for (const c of W.challenges) if (SAVE.done[c.id]) { c.beam.material.color.set("#7dffb0"); c.beam.material.opacity = 0.12; }
  makeIcons(); P = newRider(CHAR(), false); P.boardId = myBoard(); resetStats(P); spawnAtStart(false);
  $("loadTxt").textContent = "Building the view…"; await new Promise(r => setTimeout(r, 0));
  updateChunks(P.x, P.z, 0, true); applyTOD();
  $("loading").style.display = "none"; state = "menu"; renderMenu(); $("menu").classList.add("show");
  requestAnimationFrame(frame);
}
boot();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
window.__scene = scene; window.__pp = { AV, startAvalanche, fallPath, get state() { return state; }, get P() { return P; }, W, keys, hgt, Hg, update, play, travel, boardLift, startChallenge, SAVE, SET, camera, get TOD() { return TOD; }, set TOD(v) { TOD = v; }, updateChunks, openMap, setState: s => { state = s; } };
