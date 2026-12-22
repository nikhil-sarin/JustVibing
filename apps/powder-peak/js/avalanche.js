// ============================================================
// Avalanches: ride into marked avalanche terrain (or take a dare) and the slope lets go behind you.
// A front of snow chases you down a fall-line path. Outrun it, ride out of its side, or let it run out of steam.
// If it catches you: buried.
// ============================================================
const AV = { on: false, cool: 0, zones: [], escapes: 0 };

// danger zones: steep, high, wild slopes away from the trails and lifts
function findAvalancheZones() {
  const C = [];
  for (let z = -1500; z < 700; z += 40) for (let x = -1200; x <= 1200; x += 40) {
    const h = Hb(x, z), e = 12, sl = Math.hypot(Hb(x + e, z) - Hb(x - e, z), Hb(x, z + e) - Hb(x, z - e)) / (2 * e), o = cellOf(x, z);
    if (h < 380 || sl < 0.5 || sl > 1.05 || GR[o] > 0 || TID[o] >= 0 || !clearOf(x, z, 40)) continue;
    C.push({ x, z, sl, h });
  }
  C.sort((a, b) => b.sl - a.sl);
  for (const c of C) { if (AV.zones.length >= 8) break; if (AV.zones.some(q => Math.hypot(q.x - c.x, q.z - c.z) < 380)) continue; AV.zones.push({ x: c.x, z: c.z, r: 70 }); }
}
function buildAvalancheSigns() {
  const tex = signTex([{ t: "⚠ AVALANCHE" }, { t: "TERRAIN", col: "#ffd93d" }], "#b3122e");
  for (const z of AV.zones) {   // a ring of warning signs around each zone's top
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.4, x = z.x + Math.cos(a) * (z.r + 12), y0 = z.z + Math.sin(a) * (z.r + 12), g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6).translate(0, 1.3, 0), MAT.wood); g.add(post);
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); sg.position.y = 2.8; g.add(sg);
      g.position.set(x, Hg(x, y0), y0); g.rotation.y = yawOf(z.x - x, z.z - y0) + Math.PI; props.add(g); } }
}
// the path the slide takes: straight down the fall line from a point, smoothed
function fallPath(x, z) {
  const pts = []; let dx = 0, dz = 1, flat = 0;
  for (let k = 0; k < 400; k++) {
    const e = 10, gx = (Hb(x + e, z) - Hb(x - e, z)) / (2 * e), gz = (Hb(x, z + e) - Hb(x, z - e)) / (2 * e), gl = Math.hypot(gx, gz) || 1;
    dx = lerp(dx, -gx / gl, 0.25); dz = lerp(dz, -gz / gl, 0.25); const dl = Math.hypot(dx, dz); dx /= dl; dz /= dl;
    pts.push({ x, z, dx, dz, sl: gl }); x += dx * 4; z += dz * 4;
    if (gl < 0.1) { if (++flat > 20) break; } else flat = 0;
    if (Math.abs(x) > EDGE || Math.abs(z) > EDGE) break;
  }
  return { pts, len: (pts.length - 1) * 4 };
}
function pathPos(path, s, out) {   // a point on the slide path (before its start: extended straight back)
  const P0 = path.pts; if (s <= 0) { const p = P0[0]; return out.set(p.x + p.dx * s, 0, p.z + p.dz * s); }
  const f = s / 4, i = Math.min(P0.length - 2, Math.floor(f)), k = Math.min(1, f - i), a = P0[i], b = P0[i + 1] || a; return out.set(lerp(a.x, b.x, k), 0, lerp(a.z, b.z, k));
}

// ---------- the snow cloud ----------
const puffTex = canvasTex(128, 128, x => { for (let i = 0; i < 14; i++) { const px = 64 + (Math.random() - 0.5) * 50, py = 64 + (Math.random() - 0.5) * 50, r = 20 + Math.random() * 26, g = x.createRadialGradient(px, py, 0, px, py, r);
  g.addColorStop(0, "rgba(255,255,255,0.55)"); g.addColorStop(1, "rgba(235,242,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } }, false);
const puffs = [];
function puffPool() { if (puffs.length) return; for (let i = 0; i < 170; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, color: "#f4f8ff" })); s.visible = false; s.userData = { life: 0 }; scene.add(s); puffs.push(s); } }
let puffI = 0;
function puff(x, y, z, size, vx, vy, vz, life) { const s = puffs[puffI++ % puffs.length], u = s.userData; s.visible = true; s.position.set(x, y, z); s.scale.setScalar(size); u.life = u.max = life; u.v = [vx, vy, vz]; u.g = size * 0.9; s.material.rotation = Math.random() * 6; }
function updatePuffs(dt) {
  for (const s of puffs) { const u = s.userData; if (u.life <= 0) { s.visible = false; continue; } u.life -= dt; s.position.x += u.v[0] * dt; s.position.y += u.v[1] * dt; s.position.z += u.v[2] * dt; u.v[1] *= 1 - dt * 0.5;
    s.scale.setScalar(s.scale.x + u.g * dt); const t = u.life / u.max; s.material.opacity = Math.min(1, t * 2) * 0.9 * (night() ? 0.55 : 1); s.material.color.set(night() ? "#8a98c0" : "#f4f8ff"); }
}
const night = () => sky.material.uniforms.night.value > 0.5;

// ---------- rumble ----------
let rumble = null;
function rumbleSet(v) {
  const a = ac(); if (!a) return;
  if (!rumble) { const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = noise(a); s.loop = true; f.type = "lowpass"; f.frequency.value = 140; g.gain.value = 0; s.connect(f).connect(g).connect(a.destination); s.start(); rumble = { g, f }; }
  rumble.g.gain.setTargetAtTime(SET.sound ? v : 0, a.currentTime, 0.2); rumble.f.frequency.setTargetAtTime(110 + v * 160, a.currentTime, 0.2);
}

// ---------- start / run / end ----------
const _av = new THREE.Vector3();
function startAvalanche(path, riderS, opts = {}) {
  puffPool(); path.pts.forEach((p, i) => { if (p.sl === undefined) { const q = path.pts[Math.min(path.pts.length - 1, i + 3)]; p.sl = i + 3 < path.pts.length ? Math.max(0, (p.y - q.y) / 12) : 0; } });
  Object.assign(AV, { on: true, path, s: riderS - (opts.gap || 55), v: opts.v0 || 9, t: 0, hw: 26, hint: Math.max(0, Math.round(riderS / 4)), ch: !!opts.ch, done: false, lat: 0, gap: opts.gap || 55, rs: riderS });
  msg("AVALANCHE!", 2, false, true); SND.crash(); burst(2.5, 0.5, 200); shake = 1; if (navigator.vibrate) try { navigator.vibrate([200, 100, 300]); } catch {}
  $("avBar").style.display = "";
}
function avTrigger() {   // riding into avalanche terrain sets one off
  if (AV.on || AV.cool > 0 || P.ch || state !== "play") return;
  const sp = Math.hypot(P.vx, P.vz); if (sp < 8) return;
  for (const z of AV.zones) if (Math.hypot(P.x - z.x, P.z - z.z) < z.r) {
    // the slide breaks a little uphill of you and comes down your fall line
    const path = fallPath(P.x - P.vx / sp * 30, P.z - P.vz / sp * 30); if (path.len < 200) continue;
    startAvalanche(path, 30, { gap: 60 }); return; }
}
function avStep(dt) {
  if (!AV.on) { if (AV.cool > 0) AV.cool -= dt; updatePuffs(dt); return; }
  const A = AV, path = A.path; A.t += dt;
  A.hint = nearestOnTrail(path, P.x, P.z, A.hint); { const q = path.pts[A.hint]; if (Math.hypot(q.x - P.x, q.z - P.z) > 25) A.hint = nearestOnTrail(path, P.x, P.z, -1); } const np = path.pts[A.hint], rs = A.hint * 4 + ((P.x - np.x) * np.dx + (P.z - np.z) * np.dz);
  A.rs = rs; A.lat = Math.abs(-(P.x - np.x) * np.dz + (P.z - np.z) * np.dx);
  // speed: builds up fast, steeper ground is faster, and it keeps the pressure on (but never quite plays unfair)
  const fi = clamp(Math.floor(A.s / 4), 0, path.pts.length - 1), sl = path.pts[fi].sl, gap = rs - A.s;
  // it paces itself off how you're riding: hold your speed and you stay ahead; crash, brake or stall and it's on you.
  // gentle ground slows it down, and after half a minute it runs out of steam
  if (P.crash <= 0 && P.inv <= 0) A.rv = lerp(A.rv || Math.hypot(P.vx, P.vz), Math.hypot(P.vx, P.vz), 1 - Math.exp(-0.8 * dt));   // a wipeout doesn't slow the slide
  let want = Math.min((14 + 32 * clamp(sl, 0, 0.8)) * Math.min(1, 0.5 + A.t * 0.1) + (A.ch ? Math.max(0, (gap - 45) * 0.25) : 0), Math.max(14, A.rv * 0.93 + (gap - 38) * 0.12 + 2.5 * Math.sin(A.t * 0.9)));
  if (sl < 0.12 || (!A.ch && A.t > 32)) want = Math.max(0, A.v - 8);
  A.v = lerp(A.v, want, 1 - Math.exp(-1.5 * dt)); A.s += A.v * dt; A.gap = gap; A.hw = Math.min(55, 26 + A.t * 2.5);
  // the cloud
  A.pt = (A.pt || 0) + dt * 70; while (A.pt >= 1) { A.pt--; const l = (Math.random() * 2 - 1) * A.hw, p = path.pts[fi], big = Math.random() < 0.3; pathPos(path, A.s - Math.random() * 8, _av); const x = _av.x - p.dz * l, z = _av.z + p.dx * l;
    puff(x, Hg(x, z) + Math.random() * (big ? 8 : 3), z, big ? 18 + Math.random() * 12 : 8 + Math.random() * 8, p.dx * A.v * 0.7, 3 + Math.random() * (big ? 9 : 5), p.dz * A.v * 0.7, 1.4 + Math.random() * 1.2); }
  updatePuffs(dt);
  const near = clamp(1 - gap / 140, 0, 1); rumbleSet(0.15 + near * 0.6); shake = Math.max(shake, near * 0.35);
  $("avBar").innerHTML = `⚠ AVALANCHE · <b>${Math.max(0, Math.round(gap))} m</b> behind${A.lat > A.hw * 0.7 && !A.ch ? " · ride out the side!" : ""}<i><b style="width:${(1 - near) * 100}%"></b></i>`;
  $("vig").style.opacity = Math.max(+$("vig").style.opacity || 0, near);
  // outcomes
  if (P.crash <= 0 && gap <= 1.5 && A.lat < A.hw) return avEnd(false);
  if (A.ch) return;   // the challenge decides when it's over (reaching the bottom of the run)
  if (A.lat > A.hw + 6 && A.t > 2) return avEnd(true, "RODE OUT OF IT!");
  if (gap > 220) return avEnd(true, "OUTRAN IT!");
  if (A.s >= path.len - 8 || (A.v < 4 && A.t > 4)) return avEnd(true, "IT RAN OUT OF STEAM!");
}
function avEnd(escaped, why) {
  const A = AV; if (!A.on) return; A.on = false; A.cool = 60; rumbleSet(0); $("avBar").style.display = "none";
  if (escaped) { AV.escapes++; SAVE.avEsc = (SAVE.avEsc || 0) + 1; save(); P.score += 2500; SND.finish(); msg(why + " +2500", 2.2, true, true); voice(P.c, "yay"); }
  else { buried(); }
  if (A.ch && P.ch) endChallenge(escaped, escaped ? null : "BURIED!");
}
function buried() {
  // the cloud swallows you, then you dig out once it has passed
  for (let k = 0; k < 30; k++) puff(P.x + (Math.random() - 0.5) * 30, P.y + Math.random() * 5, P.z + (Math.random() - 0.5) * 30, 10 + Math.random() * 10, 0, 2, 0, 2.5);
  crash(P, "BURIED!"); P.crash = 2.8; $("whiteout").style.opacity = 1; setTimeout(() => $("whiteout").style.opacity = 0, 1400);
}
function avCancel() { if (!AV.on) return; AV.on = false; rumbleSet(0); $("avBar").style.display = "none"; }
