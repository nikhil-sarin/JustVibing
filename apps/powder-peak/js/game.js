// ============================================================
// Powder Peak: riding the open mountain. World-space physics (x, z, yaw), tricks, rails, the halfpipe,
// chairlifts, challenge riders, snowflakes, the map, the day/night cycle and the save.
// ============================================================
const G = 9.8, DRAG = 0.0042, FRIC = 0.35, GRIP = 7, TURN = 2.3;
const SPIN = 7.5, FLIP = 6.2, BOOST_ACC = 8, BOOST_USE = 0.3, TRICKY_T = 12;
const BOARDS = [{ id: "classic", name: "Classic", need: 0 }, { id: "flames", name: "Flames", need: 3 }, { id: "zebra", name: "Zebra", need: 6 }, { id: "galaxy", name: "Galaxy", need: 9 }, { id: "rainbow", name: "Rainbow", need: 13 }, { id: "gold", name: "Gold", need: 18 }];
const SAVE = Object.assign({ done: {}, flakes: [], st: ["village:a"], tod: 10, pos: null, best: 0 }, store.get("pp-save", {}));
const save = () => store.set("pp-save", SAVE);
const totalStars = () => Object.keys(SAVE.done).length + Math.floor(SAVE.flakes.length / 4);
const myBoard = () => { const b = BOARDS.find(b => b.id === SET.board); return b && b.id !== "classic" && totalStars() >= b.need ? b.id : null; };
const GSTY = { "50-50": [0, 0], Boardslide: [Math.PI / 2, 0], Lipslide: [-Math.PI / 2, 0], Nosegrind: [0, 0.3], Tailslide: [Math.PI / 2, -0.3] }, GORDER = Object.keys(GSTY);
const toward = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);
const yawOf = (vx, vz) => Math.atan2(-vx, -vz);   // the yaw that faces along (vx, vz)
const fallYaw = (x, z) => { const e = 3; return yawOf(-(Hg(x + e, z) - Hg(x - e, z)), -(Hg(x, z + e) - Hg(x, z - e))); };

let P = null, state = "loading", clock = 0, tScale = 1, shake = 0, tdt = 0;
function newRider(c, ai) {
  return { c, ai, x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, yaw: Math.PI, airYaw: 0, air: false, airT: 0, spin: 0, flip: 0, spinV: 0, flipV: 0, spinVis: 0, crouch: 0, lean: 0, grab: false, grabDir: "none", grabV: 0, grabs: {}, assist: 0,
    crash: 0, inv: 0, grind: null, grindT: 0, boost: 0.35, boosting: false, charge: 0, t: Math.random() * 9, uber: 0, uberV: 0, uberAmt: 0, hist: [], histT: 0, m: makeRider(c, { player: !ai }) };
}
function resetStats(p) { Object.assign(p, { score: 0, combo: 0, comboT: 0, tricky: 0, perfects: 0, ubers: 0, best: null, recent: [], unique: new Set(), maxCombo: 0, press: null }); }
function input() {
  const k = keys, s = (k.right ? 1 : 0) - (k.left ? 1 : 0) + stick.x, v = (k.down ? 1 : 0) - (k.up ? 1 : 0) + stick.y;
  return { steer: clamp(s, -1, 1), vert: clamp(v, -1, 1), jump: k.jump || btn.jump, boost: k.boost || btn.boost, grab: k.grab || btn.grab, autoTuck: stick.used && !k.up && !k.down };
}
function timeToLand(r) { let x = r.x, z = r.z, y = r.y, vy = r.vy; for (let t = 0; t < 5; t += 0.04) { x += r.vx * 0.04; z += r.vz * 0.04; vy -= G * 0.04; y += vy * 0.04; if (y <= hgt(x, z)) return t; } return 5; }
const EDGE = HALF - 60;

// ---------- solid things ----------
function hitTest(r) {   // returns { nx, nz, d, name } for the first thing we're inside, or null
  let hit = null; const x = r.x, z = r.z, gy = Hg(x, z);
  treesIn(x - 3, z - 3, x + 3, z + 3, (i, tx, tz, s) => { if (hit) return; const dx = x - tx, dz = z - tz, d = Math.hypot(dx, dz), rad = 0.45 * s + 0.35; if (d < rad && r.y - gy < 7 * s) hit = { nx: dx / (d || 1), nz: dz / (d || 1), d: rad - d, name: "TIMBER!" }; });
  if (hit) return hit;
  for (let ix = Math.floor(x / 32) - 1; ix <= Math.floor(x / 32) + 1; ix++) for (let iz = Math.floor(z / 32) - 1; iz <= Math.floor(z / 32) + 1; iz++) { const b = OB.get(fkey(ix, iz)); if (b) for (const o of b) {
    const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), rad = o.r * (o.sc || 1) + 0.4; if (d < rad && r.y - Hg(o.x, o.z) < o.h * (o.sc || 1)) return { nx: dx / (d || 1), nz: dz / (d || 1), d: rad - d, name: o.kind === "rock" ? "ROCKED!" : o.kind === "building" ? "BONK!" : "CLANG!" }; } }
  return null;
}
function collide(r) {
  if (r.inv > 0 && !r.air) { const h = hitTest(r); if (h) { r.x += h.nx * h.d; r.z += h.nz * h.d; } return; }
  const h = hitTest(r); if (!h) return;
  const vn = r.vx * h.nx + r.vz * h.nz, sp = Math.hypot(r.vx, r.vz);
  if (sp > 9 && vn < -4) { crash(r, h.name); return; }
  r.x += h.nx * h.d; r.z += h.nz * h.d; if (vn < 0) { r.vx -= vn * h.nx * 1.3; r.vz -= vn * h.nz * 1.3; }
}

// ---------- the physics step ----------
function step(r, inp, dt) {
  r.t += dt; if (r.inv > 0) r.inv -= dt;
  if (r.crash > 0) {
    r.crash -= dt; const k = Math.max(0, 1 - 3 * dt); r.vx *= k; r.vz *= k; r.x += r.vx * dt; r.z += r.vz * dt; r.y = hgt(r.x, r.z); r.vy = 0;
    if (Math.hypot(r.vx, r.vz) > 2 && Math.random() < 0.6) spray(V2.set(r.x, r.y, r.z), 0, 1.5, 0, 2);
    if (r.crash <= 0) respawn(r); return;
  }
  if (r.grind) return grindStep(r, inp, dt);
  if (r.air) {
    r.airT += dt; r.vy -= G * dt; r.vx *= 1 - 0.015 * dt; r.vz *= 1 - 0.015 * dt; r.boosting = false;
    r.x += r.vx * dt; r.z += r.vz * dt; r.y += r.vy * dt;
    if (Math.abs(r.x) > EDGE || Math.abs(r.z) > EDGE) { r.x = clamp(r.x, -EDGE, EDGE); r.z = clamp(r.z, -EDGE, EDGE); r.vx *= 0.3; r.vz *= 0.3; }
    if (Math.abs(inp.steer) < 0.2) r.lockS = false; if (Math.abs(inp.vert) < 0.2) r.lockV = false;
    const ws = r.lockS ? 0 : -inp.steer * SPIN, wf = r.lockV || Math.abs(inp.vert) < 0.35 ? 0 : inp.vert * FLIP;
    if (ws) r.spinV = lerp(r.spinV, ws, 1 - Math.exp(-14 * dt)); else { const to = Math.round(r.spin / Math.PI) * Math.PI; r.spinV = lerp(r.spinV, clamp((to - r.spin) * 6, -SPIN, SPIN), 1 - Math.exp(-12 * dt)); }
    if (wf) r.flipV = lerp(r.flipV, wf, 1 - Math.exp(-14 * dt)); else { const to = Math.round(r.flip / (2 * Math.PI)) * 2 * Math.PI; r.flipV = lerp(r.flipV, clamp((to - r.flip) * 5, -FLIP, FLIP), 1 - Math.exp(-12 * dt)); }
    r.spin += r.spinV * dt; r.flip += r.flipV * dt;
    if (timeToLand(r) < 0.35) { const sTo = Math.round(r.spin / Math.PI) * Math.PI, fTo = Math.round(r.flip / (2 * Math.PI)) * 2 * Math.PI, k = 1 - Math.exp(-10 * dt);
      if (!ws && Math.abs(sTo - r.spin) < 1.25) { r.assist += Math.abs(sTo - r.spin) * k; r.spin = lerp(r.spin, sTo, k); r.spinV *= 0.8; }
      if (!wf && Math.abs(fTo - r.flip) < 1.4) { r.assist += Math.abs(fTo - r.flip) * k; r.flip = lerp(r.flip, fTo, k); r.flipV *= 0.8; } }
    const gd = Math.abs(inp.steer) > Math.abs(inp.vert) ? (inp.steer < -0.3 ? "left" : inp.steer > 0.3 ? "right" : "none") : (inp.vert < -0.3 ? "up" : inp.vert > 0.3 ? "down" : "none");
    if (inp.grab && !r.grab) { r.grab = true; r.grabDir = gd; } else if (!inp.grab) r.grab = false; else if (gd !== "none" && gd !== r.grabDir) r.grabDir = gd;
    if (r.grab) { const n = GRAB[r.grabDir]; r.grabs[n] = (r.grabs[n] || 0) + dt; }
    if (!inp.boost) r.lockB = false;
    const uOn = r.tricky > 0 && inp.boost && !r.lockB && r.airT > 0.12, uTo = Math.round(r.uber / (2 * Math.PI)) * 2 * Math.PI;
    r.uberHeld = uOn; if (uOn) r.grab = false;
    r.uberV = uOn ? lerp(r.uberV, 13, 1 - Math.exp(-6 * dt)) : lerp(r.uberV, clamp((uTo - r.uber) * 8, -13, 13), 1 - Math.exp(-14 * dt));
    r.uber += r.uberV * dt; r.uberAmt = toward(r.uberAmt, uOn || Math.abs(uTo - r.uber) > 0.4 ? 1 : 0, dt * 5);
    railCatch(r);
    r.grabV = lerp(r.grabV, r.grab ? 1 : 0, 1 - Math.exp(-16 * dt));
    r.crouch = lerp(r.crouch, 0.3, 1 - Math.exp(-8 * dt));
    if (r.y - Hg(r.x, r.z) < 8) collide(r);
    const ng = hgt(r.x, r.z); if (r.y <= ng && !r.grind && r.crash <= 0) land(r, ng);
    return;
  }
  // ---- on the snow ----
  const e = 0.4, gx = (hgt(r.x + e, r.z) - hgt(r.x - e, r.z)) / (2 * e), gz = (hgt(r.x, r.z + e) - hgt(r.x, r.z - e)) / (2 * e), kk = 1 / (1 + gx * gx + gz * gz);
  let ax = -G * gx * kk, az = -G * gz * kk;
  const sp0 = Math.hypot(r.vx, r.vz), slope = Math.hypot(gx, gz);
  r.yaw -= inp.steer * TURN * (sp0 < 4 ? 1.3 : 1) * dt;
  if (Math.abs(inp.steer) < 0.1 && slope > 0.06 && sp0 > 2) r.yaw += wrapPi(yawOf(-gx, -gz) - r.yaw) * 0.35 * dt;   // drift toward the fall line
  const pp = pipeAt(r.x, r.z);
  if (pp) { const py = yawOf(pp.f.dx, pp.f.dz), d = wrapPi(r.yaw - py); if (Math.abs(d) > 0.85) r.yaw = py + Math.sign(d) * 0.85; }
  r.lean = lerp(r.lean, inp.steer, 1 - Math.exp(-8 * dt));
  const bx = -Math.sin(r.yaw), bz = -Math.cos(r.yaw), rx = -bz, rz = bx;
  let along = r.vx * bx + r.vz * bz, perp = r.vx * rx + r.vz * rz;
  if (along < -1.5) { r.yaw = wrapPi(r.yaw + Math.PI); r.spinVis = wrapPi(r.spinVis - Math.PI); return; }   // rolling backwards: ride it out switch
  const skid = Math.abs(perp); perp *= Math.exp(-GRIP * dt); r.vx = along * bx + perp * rx; r.vz = along * bz + perp * rz;
  const tuck = inp.vert < -0.3 || (inp.autoTuck && inp.vert < 0.3), brake = inp.vert > 0.3, sp = Math.hypot(r.vx, r.vz);
  let push = tuck ? 1.3 : 0;
  if (tuck && sp < 5 && slope < 0.12) { push = 3.2; r.skate = (r.skate || 0) + dt; } else r.skate = 0;   // skating across the flats
  r.boosting = inp.boost && (r.boost > 0 || r.tricky > 0);
  if (r.boosting) { push += BOOST_ACC; if (!r.tricky) r.boost = Math.max(0, r.boost - BOOST_USE * dt); if (!r.wasBoost) SND.boost(); }
  r.wasBoost = r.boosting;
  if (inp.grab && sp > 4) { if (!r.press) { r.press = inp.vert < -0.3 ? "Nose Press" : "Tail Press"; r.pressT = 0; } r.pressT += dt; } else if (r.press) endPress(r);
  ax += bx * push; az += bz * push;
  const fr = FRIC + (brake ? 7 : 0) + (r.press ? 0.6 : 0) + DRAG * (tuck ? 0.6 : 1) * sp * sp + skid * 0.25 + (sp > 28 ? 0.05 * (sp - 28) * (sp - 28) : 0);
  if (sp > 0.05) { ax -= fr * r.vx / sp; az -= fr * r.vz / sp; }
  r.vx += ax * dt; r.vz += az * dt;
  if (sp < 0.3 && (brake || slope < FRIC / G)) { const s2 = Math.hypot(r.vx, r.vz); if (s2 < 0.35 && push === 0) { r.vx = r.vz = 0; } }
  let nx = r.x + r.vx * dt, nz = r.z + r.vz * dt;
  if (Math.abs(nx) > EDGE) { nx = clamp(nx, -EDGE, EDGE); r.vx = 0; } if (Math.abs(nz) > EDGE) { nz = clamp(nz, -EDGE, EDGE); r.vz = 0; }
  const ng = hgt(nx, nz), ball = r.y + r.vy * dt - 0.5 * G * dt * dt;
  if (inp.jump) r.charge = Math.min(1, r.charge + dt * 1.8); else if (r.charge > 0) { r.vy += 5 + 4 * r.charge; r.charge = 0; r.x = nx; r.z = nz; r.y = Math.max(ng, r.y) + 0.02; takeoff(r); SND.jump(); return; }
  r.crouch = lerp(r.crouch, Math.max(r.charge * 0.9, tuck ? 0.5 : 0.15, brake ? 0.35 : 0, Math.abs(r.lean) * 0.3), 1 - Math.exp(-10 * dt));
  // the halfpipe lip always pops you straight up
  const np = pipeAt(nx, nz); if (np) { const vc = -r.vx * np.f.dz + r.vz * np.f.dx; if (Math.abs(np.c) >= np.f.L - 0.1 && vc * np.c > 0) { r.x = nx; r.z = nz; r.y = ng + 0.05; r.vy = Math.max(r.vy, 1); takeoff(r); return; } }
  // leave the ground off a lip (still climbing) or over a crest
  if (ball > ng + (r.vy > 2 ? 0.01 : 0.12)) { r.kick = kickAt(r.x, r.z); r.x = nx; r.z = nz; r.y = ball; r.vy -= G * dt; takeoff(r); }
  else { r.vy = (ng - r.y) / dt; r.y = ng; r.x = nx; r.z = nz; }
  collide(r);
  if (sp > 5 && Math.random() < 0.5 + skid * 0.2) { const hard = Math.abs(r.lean) > 0.35 || brake, out = hard ? 4 + sp * 0.12 : 1, side = -Math.sign(r.lean || 1);
    spray(V2.set(r.x, r.y, r.z), rx * side * out - bx * sp * 0.25, hard ? 2.5 : 1, rz * side * out - bz * sp * 0.25, hard ? 3 : 1, hard ? 2.5 : 1.2); }
  // remember where we've safely been, to put us back after a wipeout
  r.histT -= dt; if (r.histT <= 0 && !r.press) { r.histT = 0.25; r.hist.push([r.x, r.z, r.yaw, sp]); if (r.hist.length > 12) r.hist.shift(); }
}
function endPress(r) { if (r.pressT >= 0.4) award(r.press + " " + r.pressT.toFixed(1) + "s", Math.round(60 + r.pressT * 260)); r.press = null; }
function takeoff(r) {
  if (r.press) endPress(r);
  const pp = pipeAt(r.x, r.z);
  if (pp && Math.abs(pp.c) > pp.f.L - PX * 0.6 && r.vy > 0) { const f = pp.f, va = r.vx * f.dx + r.vz * f.dz, vc = -r.vx * f.dz + r.vz * f.dx; r.vy = clamp(Math.abs(vc) * 1.4 + 2, 6, 12.5); const nc = -Math.sign(pp.c) * 1.3; r.vx = va * f.dx - nc * f.dz; r.vz = va * f.dz + nc * f.dx; r.kick = null; }
  Object.assign(r, { air: true, airT: 0, spin: 0, flip: 0, spinV: 0, flipV: 0, grabs: {}, grab: false, spinVis: 0, assist: 0, uber: 0, uberV: 0, uberAmt: 0, uberHeld: false, airYaw: r.yaw });
  const i = input(); r.lockS = Math.abs(i.steer) >= 0.2; r.lockV = Math.abs(i.vert) >= 0.2; r.lockB = i.boost; r.takeVy = r.vy;
}
function land(r, gy) {
  // how hard we hit depends on the slope: landing on a steep downslope is soft, and keeps the speed
  const e = 0.5, gx = (hgt(r.x + e, r.z) - hgt(r.x - e, r.z)) / (2 * e), gz = (hgt(r.x, r.z + e) - hgt(r.x, r.z - e)) / (2 * e), nl = 1 / Math.hypot(gx, 1, gz), nx = -gx * nl, ny = nl, nz = -gz * nl;
  const vn = r.vx * nx + r.vy * ny + r.vz * nz, impact = -vn; if (vn < 0) { r.vx -= vn * nx * 0.5; r.vz -= vn * nz * 0.5; }
  r.air = false; r.y = gy; r.vy = 0;
  const yr = Math.abs(wrapPi(r.spin)), yo = Math.min(yr, Math.PI - yr), po = Math.abs(wrapPi(r.flip));
  if (Math.hypot(r.vx, r.vz) > 1) r.yaw = yawOf(r.vx, r.vz);
  r.spinVis = wrapPi(r.spin); if (Math.abs(r.spinVis) > Math.PI / 2) r.spinVis -= Math.sign(r.spinVis) * Math.PI;
  if (r.uberHeld || r.uberAmt > 0.5) { crash(r, "LOST THE BOARD!"); return; }
  if (r.airT < 0.3 && Math.abs(r.spin) < 1 && Math.abs(r.flip) < 1) { r.spin = r.flip = 0; return; }
  if (yo > 1.3 || po > 1.45 || r.grabV > 0.6) { crash(r, r.grabV > 0.6 ? "STILL GRABBING!" : "WIPEOUT!"); return; }
  if (impact > 19) { crash(r, "CRATERED!"); return; }
  const t = scoreTrick(r), perfect = t && r.assist < 0.25 && yo < 0.25 && po < 0.3, ub = Math.round(Math.abs(r.uber) / (2 * Math.PI));
  const stat = { halves: Math.round(Math.abs(r.spin) / Math.PI), flips: Math.round(Math.abs(r.flip) / (2 * Math.PI)), air: r.airT };
  r.spin = r.flip = r.uber = r.uberAmt = 0; SND.land(impact > 10); shake = Math.min(1, impact / 18);
  spray(V2.set(r.x, r.y, r.z), 0, 3, 0, 14 + Math.min(30, impact * 1.5), 5);
  if (t) { if (perfect) { t.pts = Math.round(t.pts * 1.25); P.perfects++; } award(t.name, t.pts, perfect); }
  if (ub) { msg("UBER!", 1.3, false, true); P.ubers++; voice(r.c, "yay"); } else if (perfect && r.c.kind === "cat" && Math.random() < 0.35) voice(r.c, "yay");
  chLanded(stat, r.kick); r.kick = null;
}
function crash(r, why) {
  Object.assign(r, { crash: 1.6, air: false, grind: null, combo: 0, comboT: 0, grab: false, grabV: 0, uber: 0, uberV: 0, uberAmt: 0, uberHeld: false, press: null }); r.y = hgt(r.x, r.z); shake = 1; P.combo = 0; P.comboT = 0;
  SND.crash(); voice(r.c, "crash"); msg(why, 1.3, true); spray(V2.set(r.x, r.y, r.z), 0, 3, 0, 40, 6); if (navigator.vibrate) try { navigator.vibrate(120); } catch {}
}
function respawn(r) {   // dig out where you landed: step clear of whatever you hit, then point down the hill
  r.hist.length = 0; r.y = hgt(r.x, r.z);
  for (let k = 0; k < 12; k++) { const h = hitTest(r); if (!h) break; r.x += h.nx * (h.d + 0.6); r.z += h.nz * (h.d + 0.6); r.y = hgt(r.x, r.z); }
  Object.assign(r, { air: false, spin: 0, flip: 0, spinV: 0, flipV: 0, spinVis: 0, vy: 0, inv: 1.6, crouch: 0, yaw: fallYaw(r.x, r.z) });
  const sp = Math.min(6, Math.hypot(r.vx, r.vz)); r.vx = -Math.sin(r.yaw) * sp; r.vz = -Math.cos(r.yaw) * sp; r.y = hgt(r.x, r.z);
}
function railCatch(r) {
  if (r.vy > 0) return; const fs = featsAt(r.x, r.z); if (!fs) return;
  for (const f of fs) { if (f.type !== "rail") continue; const rx = r.x - f.x0, rz = r.z - f.z0, a = rx * f.dx + rz * f.dz, c = -rx * f.dz + rz * f.dx;
    if (a < 0.3 || a > f.len - 0.3 || Math.abs(c) > (f.box ? 1.3 : 1)) continue;
    const px = f.x0 + f.dx * a, pz = f.z0 + f.dz * a, ry = hgt(px, pz) + f.hgt;
    if (r.y <= ry + 0.4 && r.y >= ry - 0.6) {
      const t = r.airT > 0.3 ? scoreTrick(r) : null; if (t) award(t.name + " to rail", t.pts);
      const i = input(), st = Math.abs(i.steer) > 0.4 ? (i.steer > 0 ? "Boardslide" : "Lipslide") : i.vert < -0.4 ? "Nosegrind" : i.vert > 0.4 ? "Tailslide" : "50-50", dir = r.vx * f.dx + r.vz * f.dz >= 0 ? 1 : -1;
      Object.assign(r, { gStyle: st, gStyles: [st], gGrab: i.grab, bal: 0, gSeed: Math.random() * 9, gDrift: (Math.random() < 0.5 ? -1 : 1) * (0.22 + Math.random() * 0.16), grind: f, gA: a, gDir: dir, gV: Math.max(5, Math.abs(r.vx * f.dx + r.vz * f.dz)), grindT: 0, air: false,
        x: px, z: pz, y: ry, yaw: yawOf(f.dx * dir, f.dz * dir), grab: false, grabV: 0, spin: 0, flip: 0, spinV: 0, flipV: 0, spinVis: 0, uber: 0, uberV: 0, uberAmt: 0, uberHeld: false });
      SND.land(); return; } }
}
function grindStep(r, inp, dt) {
  const f = r.grind, d = r.gDir, hx = (a) => hgt(f.x0 + f.dx * a, f.z0 + f.dz * a), gs = (hx(r.gA + 0.4 * d) - hx(r.gA - 0.4 * d)) / 0.8;
  r.gV += (-G * gs / (1 + gs * gs) - 0.1) * dt; r.gV = Math.max(r.gV, 5); r.grindT += dt; r.gA += r.gV * d * dt;
  const ny = hx(r.gA) + f.hgt; r.vy = (ny - r.y) / dt; r.y = ny; r.x = f.x0 + f.dx * r.gA; r.z = f.z0 + f.dz * r.gA; r.vx = f.dx * d * r.gV; r.vz = f.dz * d * r.gV;
  r.crouch = lerp(r.crouch, 0.4, 0.2); r.spinVis = lerp(r.spinVis, GSTY[r.gStyle][0], 1 - Math.exp(-14 * dt));
  r.bal += ((r.grindT > 0.6 ? r.bal * 0.8 + r.gDrift + 0.12 * Math.sin(r.t * 3 + r.gSeed) : 0) + inp.steer * 1.8) * dt; r.lean = r.bal * 0.9;
  if (inp.grab && !r.gGrab) { r.gStyle = GORDER[(GORDER.indexOf(r.gStyle) + 1) % GORDER.length]; r.gStyles.push(r.gStyle); SND.trick(0); } r.gGrab = inp.grab;
  if (Math.abs(r.bal) > 1) { const sd = Math.sign(r.bal); r.grind = null; r.charge = 0; r.x += -f.dz * sd * 1.3; r.z += f.dx * sd * 1.3; r.vx += -f.dz * sd * 3; r.vz += f.dx * sd * 3; r.vy = 0; r.y += 0.05; takeoff(r); P.combo = 0; P.comboT = 0; msg("BAILED!", 1, true); SND.land(); return; }
  if (Math.random() < 0.8) spray(V2.set(r.x, r.y, r.z), (Math.random() - 0.5) * 3, 2, 3, 2, 1.5); if (Math.random() < dt * 16) SND.grind();
  const off = r.gA <= 0 || r.gA >= f.len, pop = !inp.jump && r.charge > 0; if (inp.jump) r.charge = Math.min(1, r.charge + dt * 1.8);
  if (off || pop) { award(r.gStyles.join(" to ") + " " + r.grindT.toFixed(1) + "s", Math.round(r.grindT * 340 + (r.gStyles.length - 1) * 250)); r.grind = null; r.vy = Math.max(r.vy, 0) + (pop ? 4.5 + 3 * r.charge : 2); r.charge = 0; r.y += 0.05; const sv = r.spinVis; takeoff(r); r.spin = sv; }
}

// ============================================================
// chairlifts
// ============================================================
let liftChair = null;
function nearStation() { if (!P || P.air || P.crash > 0) return null; for (const l of W.lifts) if (Math.hypot(P.x - l.a[0], P.z - l.a[1]) < 14 && Math.hypot(P.vx, P.vz) < 9) return l; return null; }
function boardLift(l) {
  if (P.press) endPress(P); state = "lift"; P.lift = { l, d: 0 }; P.vx = P.vz = P.vy = 0; P.grind = null; P.air = false; P.boosting = false; P.charge = 0;
  if (!liftChair) { liftChair = new THREE.Mesh(CHAIR_GEO, MAT.chair); liftChair.castShadow = true; scene.add(liftChair); } liftChair.visible = true;
  msg(l.name, 1.6, true, true); SND.ring(); camInit = true; $("skip").style.display = "";
}
function liftStep(dt) {
  const L = P.lift, l = L.l, sp = l.plen / 20; L.d = Math.min(l.plen, L.d + sp * dt);
  liftPos(l, L.d, 1, PV); liftChair.position.set(PV.x, PV.y - 0.2, PV.z); liftChair.rotation.set(0, yawOf(l.dx, l.dz) + Math.PI, 0);
  P.x = PV.x; P.z = PV.z; P.y = PV.y - 0.95; P.yaw = yawOf(-l.dx, -l.dz); P.crouch = 0.85; P.lean = 0; P.vx = l.dx * sp * 0.01; P.vz = l.dz * sp * 0.01;
  if (L.d >= l.plen) leaveLift(l);
}
function leaveLift(l) {
  const x = l.b[0] + l.dx * 14, z = l.b[1] + l.dz * 14; P.x = x; P.z = z; P.y = hgt(x, z); P.yaw = fallYaw(x, z); P.vx = P.vz = 0; P.lift = null; P.hist.length = 0; P.inv = 1;
  liftChair.visible = false; state = "play"; $("skip").style.display = "none"; camInit = true; discover(l.id + ":b"); msg("TOP OF " + l.name.toUpperCase(), 1.6, true); save();
}

// ============================================================
// discoveries: lift stations, snowflakes
// ============================================================
function discover(key) { if (SAVE.st.includes(key)) return; SAVE.st.push(key); save(); }
function worldChecks() {
  for (const s of W.stations) if (Math.hypot(P.x - s.x, P.z - s.z) < 40) { const k = s.lift.id + ":" + s.end; if (!SAVE.st.includes(k)) { discover(k); msg("FOUND: " + s.name, 1.4, true, true); } }
  for (const f of W.flakes) { if (f.got || Math.abs(f.x - P.x) > 4 || Math.abs(f.z - P.z) > 4) continue;
    if (Math.hypot(f.x - P.x, f.z - P.z, f.y - P.y - 0.8) < 2.8) { f.got = true; f.mesh.visible = false; SAVE.flakes.push(f.id); save(); P.score += 1000; SND.ring(); tone(1568, 0.4, "triangle", 0.08, 0, 0.1);
      msg(`SNOWFLAKE ${SAVE.flakes.length}/${W.flakes.length}`, 1.6, true, true); if (SAVE.flakes.length % 4 === 0) setTimeout(() => msg("+1 ★", 1.2, false, true), 1200); } }
  const o = cellOf(P.x, P.z), tid = TID[o] >= 0 && GR[o] > 0 ? TID[o] : -1;
  if (tid !== P.trailId) { P.trailId = tid; if (tid >= 0 && !P.ch) { const t = W.trails[tid]; msg(DIFF[t.diff].sym + " " + t.name, 1.1, true); } }
}

// ============================================================
// challenges: race a rival, slalom the gates, score in a zone, land a trick
// ============================================================
const npcs = [];
function makeNPCs() {
  for (const c of W.challenges) { const ch = ROSTER.find(r => r.id === c.rival); const r = { c: ch, m: makeRider(ch, {}), crouch: 0.1, lean: 0, air: false, grabV: 0, grabDir: "none", t: Math.random() * 9, uber: 0, uberAmt: 0, grind: null, press: null, spinVis: 0 };
    r.m.root.position.set(c.x, Hg(c.x, c.z), c.z); c.npc = r; npcs.push(r); }
}
function nearNPC() { if (!P || P.air || P.crash > 0 || P.ch) return null; for (const c of W.challenges) if (Math.hypot(P.x - c.x, P.z - c.z) < 9 && Math.hypot(P.vx, P.vz) < 11) return c; return null; }
const CH_TXT = {
  race: c => `${c.npc.c.name} bets you can't beat them to the bottom of <b>${c.trail.name}</b>. Stay on the trail and get there first.`,
  gates: c => `Ride through all ${c.gates} gates down <b>${c.trail.name}</b> and beat the clock. Each missed gate costs 3 seconds.`,
  tricks: c => `${c.npc.c.name} wants to see style: score <b>${c.target.toLocaleString()}</b> points on your way down <b>${c.trail.name}</b>.`,
  avalanche: c => `${c.npc.c.name} knows the slope above <b>${c.trail.name}</b> is loaded. Drop in, kick it off, and stay ahead of the slide all the way to the bottom. If it catches you, you're buried.`,
  air: c => `${c.npc.c.name} dares you: <b>${c.title.replace(/^Land /, "land ")}</b>. You have two minutes.`,
};
function talk(c) {
  state = "talk"; $("pad").classList.remove("on"); const done = SAVE.done[c.id];
  $("talkIcon").src = ICONS[c.npc.c.id]; $("talkName").textContent = c.npc.c.name; $("talkTitle").textContent = (done ? "★ " : "☆ ") + c.title;
  $("talkTxt").innerHTML = CH_TXT[c.kind](c) + (done ? `<br><span style="color:#7dffb0">You've done this one. Ride it again for fun?</span>` : "");
  $("talkGo").onclick = () => { hide("talk"); startChallenge(c); }; $("talkNo").onclick = () => { hide("talk"); state = "play"; $("pad").classList.add("on"); };
  $("talk").classList.add("show");
}
const hide = id => $(id).classList.remove("show");
let rival = null, gateObjs = [];
function startChallenge(c) {
  const t = c.trail, p = t.pts[6], q = t.pts[10];
  P.x = p.x; P.z = p.z; P.y = hgt(p.x, p.z); P.yaw = yawOf(q.x - p.x, q.z - p.z); P.vx = P.vz = P.vy = 0; P.air = false; P.grind = null; P.crash = 0; P.hist.length = 0;
  P.ch = { c, t: 0, idx: 6, pen: 0, gate: 0, score0: P.score, off: 0, count: 3.2 }; resetCombo();
  if (c.kind === "race") { if (!rival) rival = { m: makeRider(c.npc.c, {}), crouch: 0.4, lean: 0, air: false, grabV: 0, grabDir: "none", t: 0, uber: 0, uberAmt: 0, grind: null, press: null, spinVis: 0 };
    else if (rival.c !== c.npc.c) { scene.remove(rival.m.root, rival.m.sh); if (rival.m.tag) scene.remove(rival.m.tag); rival.m = makeRider(c.npc.c, {}); }
    rival.c = c.npc.c; rival.s = 6 * 4; rival.v = 0; rival.off = t.W * 0.35 * (Math.random() < 0.5 ? -1 : 1); rival.m.root.visible = true; rival.done = false; }
  if (c.kind === "gates") makeGates(c);
  if (c.kind === "tricks" || c.kind === "air") P.ch.limit = c.kind === "air" ? 120 : 0;
  c.npc.m.root.visible = false; state = "play"; $("pad").classList.add("on"); camInit = true; $("chHud").style.display = "";
}
function resetCombo() { P.combo = 0; P.comboT = 0; }
function makeGates(c) {
  clearGates(); const t = c.trail, n = c.gates, R = rng(c.id * 31 + 5); c.gl = [];
  for (let k = 0; k < n; k++) { const s = 60 + (t.len - 120) * (k + 0.5) / n, i = Math.round(s / 4), p = t.pts[i], side = k % 2 ? 1 : -1, off = side * t.W * (0.2 + R() * 0.25), rx = -p.dz, rz = p.dx, cx = p.x + rx * off, cz = p.z + rz * off;
    const col = side > 0 ? MAT.flag : new THREE.MeshLambertMaterial({ color: "#2f7fff" }), g = new THREE.Group();
    for (const sd of [-1, 1]) { const x = cx + rx * sd * 4, z = cz + rz * sd * 4, pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6).translate(0, 1.3, 0), col); pole.position.set(x, hgt(x, z), z); g.add(pole); }
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.9), new THREE.MeshLambertMaterial({ color: side > 0 ? "#ff3d6e" : "#2f7fff", side: THREE.DoubleSide, transparent: true, opacity: 0.85 })); ban.position.set(cx, hgt(cx, cz) + 2.3, cz); ban.rotation.y = yawOf(p.dx, p.dz); g.add(ban);
    scene.add(g); gateObjs.push(g); c.gl.push({ i, x: cx, z: cz, rx, rz, g, ban, ok: null }); }
}
function clearGates() { for (const g of gateObjs) disposeObj(g); gateObjs = []; }
function endChallenge(win, why) {
  const ch = P.ch, c = ch.c; P.ch = null; clearGates(); avCancel(); if (rival) rival.m.root.visible = false; c.npc.m.root.visible = true; $("chHud").style.display = "none";
  if (win) { const first = !SAVE.done[c.id]; SAVE.done[c.id] = true; save(); SND.finish(); msg(first ? "CHALLENGE COMPLETE! +1 ★" : "CHALLENGE COMPLETE!", 2.4, true, true); voice(P.c, "yay"); c.beam.material.color.set("#7dffb0"); c.beam.material.opacity = 0.12; }
  else { msg(why || "CHALLENGE FAILED", 2, true); SND.crash(); }
}
function chLanded(stat, kick) {
  const ch = P.ch; if (!ch || ch.count > 0) return; const c = ch.c;
  if (c.kind === "air" && c.test(stat, kick)) endChallenge(true);
}
function progressOn(t, x, z, hint) { const i = nearestOnTrail(t, x, z, hint), p = t.pts[i]; return { i, d: Math.hypot(p.x - x, p.z - z), p }; }
function chStep(dt) {
  const ch = P.ch, c = ch.c, t = c.trail;
  if (ch.count > 0) { const b = Math.ceil(ch.count); ch.count -= tdt; const n = Math.ceil(ch.count); if (n !== b && n > 0) { SND.beep(); msg(n + "", 0.9, false, true); } if (ch.count <= 0) { SND.go(); msg("GO!", 0.8, false, true); if (c.kind === "avalanche") setTimeout(() => { if (P.ch === ch) startAvalanche(t, ch.idx * 4, { gap: 45, ch: true }); }, 1200); } P.vx = P.vz = 0; return; }
  ch.t += dt; const pr = progressOn(t, P.x, P.z, ch.idx); ch.idx = pr.i;
  if (pr.d > t.W + 60) { ch.off += dt; if (ch.off > 6) return endChallenge(false, "OFF COURSE!"); } else ch.off = 0;
  const atEnd = ch.idx >= t.pts.length - 4;
  if (c.kind === "race") {
    rivalStep(dt);
    if (atEnd) return endChallenge(!rival.done, rival.done ? `${rival.c.name} WINS!` : null);
    if (rival.done && !ch.lost) { ch.lost = true; return endChallenge(false, `${rival.c.name} WINS!`); }
  }
  if (c.kind === "gates") { const gl = c.gl;
    while (ch.gate < gl.length && ch.idx >= gl[ch.gate].i) { const g = gl[ch.gate], lat = (P.x - g.x) * g.rx + (P.z - g.z) * g.rz; g.ok = Math.abs(lat) < 4.6;
      g.ban.material.color.set(g.ok ? "#7dffb0" : "#555"); if (g.ok) SND.ring(); else { ch.pen += 3; msg("MISSED +3s", 0.8, true); } ch.gate++; }
    ch.par = Math.round(t.len / 12.5); if (atEnd) { const tot = ch.t + ch.pen; return endChallenge(tot <= ch.par, `TOO SLOW: ${fmtT(tot)} / ${fmtT(ch.par)}`); } }
  if (c.kind === "tricks") { if (P.score - ch.score0 >= c.target) return endChallenge(true); if (atEnd) return endChallenge(false, "NOT ENOUGH POINTS"); }
  if (c.kind === "air" && (ch.t > ch.limit)) return endChallenge(false, "OUT OF TIME");
  if (c.kind === "avalanche" && atEnd && AV.on) return avEnd(true, "SURVIVED THE SLIDE!");
}
function rivalStep(dt) {
  const ch = P.ch, c = ch.c, t = c.trail, r = rival; if (r.done) return;
  const i = clamp(Math.floor(r.s / 4), 0, t.pts.length - 2), a = t.pts[i], b = t.pts[i + 1], sl = (a.y - b.y) / 4, pIdx = ch.idx * 4;
  const rb = clamp((pIdx - r.s) / 60, -2.5, 2);   // a little rubber band, so it's always a race
  r.v = Math.max(3, r.v + (G * sl / Math.sqrt(1 + sl * sl) + 0.8 + c.skill + rb - FRIC - DRAG * 0.6 * r.v * r.v) * dt);
  r.s += r.v * dt; if (r.s >= t.len - 12) { r.done = true; r.s = t.len - 12; }
  const k = r.s / 4 - i, x = lerp(a.x, b.x, k), z = lerp(a.z, b.z, k), off = r.off * Math.sin(r.s * 0.02 + 1), px = x + -a.dz * off, pz = z + a.dx * off;
  r.t += dt; r.lean = Math.cos(r.s * 0.02 + 1) * 0.5; r.m.root.position.set(px, hgt(px, pz), pz); r.m.root.rotation.set(0, yawOf(a.dx, a.dz), -0.4 * r.lean, "YXZ"); poseRider(r, dt);
  r.m.sh.position.set(px, hgt(px, pz) + 0.05, pz);
  if (Math.random() < 0.4) spray(V2.set(px, hgt(px, pz), pz), a.dz * 2, 1, -a.dx * 2, 1, 1.2);
}

// ============================================================
// time of day: sky, sun, lights
// ============================================================
const DAYP = THEMES_P();
function THEMES_P() { const c = s => new THREE.Color(s); return {
  day: { top: c("#1652c4"), mid: c("#5aa6f2"), hor: c("#d8ecff"), glow: c("#ffdb99"), sunC: c("#fff2de"), sunI: 2.7, sky: c("#e4eeff"), gnd: c("#8aa0c4"), hemi: 1.6 },
  dusk: { top: c("#24195e"), mid: c("#b8507a"), hor: c("#ffc196"), glow: c("#ffcf70"), sunC: c("#ffb27a"), sunI: 2.0, sky: c("#f2e2ff"), gnd: c("#6a5aa8"), hemi: 1.2 },
  night: { top: c("#02040f"), mid: c("#0a1430"), hor: c("#1a2748"), glow: c("#8fa6e0"), sunC: c("#9db6ff"), sunI: 0.55, sky: c("#4a5e9a"), gnd: c("#141a33"), hemi: 0.6 } }; }
let TOD = SAVE.tod || 10; const lamps = [];
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
function mixP(k, a, b, t) { return _c1.copy(DAYP[a][k]).lerp(DAYP[b][k], t); }
function applyTOD() {
  const ang = (TOD - 6) / 12 * Math.PI, el = Math.sin(ang), night = clamp((0.08 - el) / 0.22, 0, 1), dusk = clamp(1 - Math.abs(el - 0.06) / 0.3, 0, 1) * (1 - night);
  const U = sky.material.uniforms, set = (k, out) => { out.copy(DAYP.day[k]).lerp(DAYP.dusk[k], dusk).lerp(DAYP.night[k], night); return out; };
  set("top", U.top.value); set("mid", U.mid.value); set("hor", U.hor.value); set("glow", U.glow.value); scene.fog.color.copy(U.hor.value);
  set("sunC", sun.color); set("sky", hemi.color); set("gnd", hemi.groundColor); hemi.intensity = lerp(lerp(1.6, 1.2, dusk), 0.6, night);
  if (night < 0.5) SUN_DIR.set(-Math.cos(ang) * 0.75, Math.max(0.08, el), 0.55).normalize(); else SUN_DIR.set(0.35, 0.6, -0.55).normalize();   // the moon takes over
  sun.intensity = lerp(lerp(2.7, 1.8, dusk), 0.5, night) * (night > 0.3 && night < 0.7 ? Math.abs(night - 0.5) * 5 * 0.6 + 0.4 : 1);
  U.night.value = night; U.cloud.value = 0.55 * (1 - night * 0.92);
  RIMC.copy(hemi.color).lerp(U.glow.value, 0.3);
  MAT.win.emissiveIntensity = night * 1.8 + dusk * 0.5;
  for (const m of backdrop.children) m.material.color.setRGB(1, 1, 1).lerp(_c2.set("#202b55"), night * 0.85).lerp(_c2.set("#ffb89a"), dusk * 0.25);
  for (const l of lamps) l.visible = night + dusk > 0.35;
  renderer.toneMappingExposure = lerp(1, 1.25, night);
  return { night, dusk };
}
function buildBackdrop() { const th = { hor: "#d8ecff", rock: "#6f86ad", sun: [-0.42, 0.62, 0.66] }; backdrop.add(range(5200, 340, 500, 2300, 13, 0.62, th), range(4300, 280, 150, 1500, 3, 0.42, th)); }
function buildLamps() {
  const glow = new THREE.SpriteMaterial({ map: dotTex, color: "#ffc070", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const add = (x, z, h = 4) => { const y = Hg(x, z), post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, h).translate(0, h / 2, 0), MAT.dark); post.position.set(x, y, z); props.add(post); const s = new THREE.Sprite(glow); s.scale.set(3.5, 3.5, 1); s.position.set(x, y + h + 0.2, z); props.add(s); lamps.push(s); };
  for (const b of W.buildings) { add(b.x + b.r + 2, b.z + 3); }
  for (const l of W.lifts) for (const e of [l.a, l.b]) add(e[0] - l.dz * 7, e[1] + l.dx * 7, 5);
  for (const t of W.trails) for (let s = 40; s < t.len; s += 160) { const p = trailPoint(t, s); add(p.x - p.dz * (t.W + 3), p.z + p.dx * (t.W + 3), 5); }
}
