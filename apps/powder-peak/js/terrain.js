// ============================================================
// Rendering the mountain: 128 m terrain chunks whose detail drops with distance (2 / 4 / 8 / 16 m),
// with skirts to hide the seams; trees and park features only close up; lifts, buildings and signs once.
// ============================================================
const CH = 128, NCH = WS / CH, LOD_STEP = [2, 4, 8, 16], LOD_D = [200, 460, 1050];
const SH = new Set(), shr = x => (SH.add(x), x);
const MAT = {
  snow: shr(snowShader(new THREE.MeshLambertMaterial({ vertexColors: true, map: snowTex }))), tree: shr(new THREE.MeshLambertMaterial({ vertexColors: true })),
  rock: shr(new THREE.MeshLambertMaterial({ color: "#7f8aa0", flatShading: true })), pole: shr(new THREE.MeshLambertMaterial({ color: "#ffffff" })), flag: shr(new THREE.MeshLambertMaterial({ color: "#ff3d6e" })),
  rail: shr(new THREE.MeshPhongMaterial({ color: "#d8e2f0", shininess: 120, specular: "#ffffff" })), railPost: shr(new THREE.MeshLambertMaterial({ color: "#ff3d6e" })),
  box: shr(new THREE.MeshPhongMaterial({ color: "#3d6bff", shininess: 60, specular: "#99aaff" })), steel: shr(new THREE.MeshLambertMaterial({ color: "#59606e" })),
  dark: shr(new THREE.MeshLambertMaterial({ color: "#2a2f3a" })), chair: shr(new THREE.MeshLambertMaterial({ color: "#30343e" })), wood: shr(new THREE.MeshLambertMaterial({ color: "#8a5a3c" })),
  roof: shr(new THREE.MeshLambertMaterial({ color: "#f4f7ff" })), win: shr(new THREE.MeshLambertMaterial({ color: "#2a3448", emissive: "#ffb85a", emissiveIntensity: 0 })),
  flake: shr(new THREE.SpriteMaterial({ map: canvasTex(128, 128, x => { x.translate(64, 64); x.strokeStyle = "#ffd93d"; x.lineCap = "round"; x.shadowColor = "#ff8a00"; x.shadowBlur = 10; x.lineWidth = 9;
    for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 50); x.moveTo(0, 30); x.lineTo(-13, 42); x.moveTo(0, 30); x.lineTo(13, 42); x.stroke(); } }, false), depthWrite: false })),
  beam: shr(new THREE.MeshBasicMaterial({ color: "#ffd93d", transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, fog: false })),
};
const TREE_GEO = shr(treeGeometry());
const TREE_LO = shr((() => {   // a cheap tree for the middle distance
  const parts = [], snow = new THREE.Color("#eef4ff"), green = new THREE.Color("#2b6046");
  const add = (g, fn) => { g = g.toNonIndexed(); const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = fn(p.getY(i)); c.set([k.r, k.g, k.b], i * 3); } g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); parts.push(g); };
  [[2.6, 4.2, 1.2], [1.8, 3.6, 3.6]].forEach(([r, h, y]) => add(new THREE.ConeGeometry(r, h, 6).translate(0, y + h / 2, 0), yy => yy > y + h * 0.45 ? snow : green));
  const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g;
})());
const GEO = { rock: shr(new THREE.DodecahedronGeometry(1.5, 0)), pole: shr(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 5).translate(0, 1.1, 0)), flag: shr(new THREE.BoxGeometry(0.03, 0.6, 0.8).translate(0, 1.85, -0.4)),
  railPost: shr(new THREE.BoxGeometry(0.14, 1, 0.14).translate(0, 0.5, 0)), ring: shr(new THREE.TorusGeometry(2.4, 0.22, 10, 32)) };
function inst(geo, mat, list, place, shadow = true) { if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length); m.castShadow = shadow; list.forEach((o, i) => { place(o, i); m.setMatrixAt(i, M4); }); m.computeBoundingSphere(); return m; }

// ---------- terrain colour ----------
const C_SNOW = new THREE.Color("#ffffff"), C_LANE = new THREE.Color("#e9f0fc"), C_KICK = new THREE.Color("#bcd8ff"), C_LIP = new THREE.Color("#ff8a3d"), C_COPE = new THREE.Color("#5f9bff");
const C_ROCK = new THREE.Color("#6d6873"), C_ROCKD = new THREE.Color("#4b4752"), C_FOREST = new THREE.Color("#3e6152");
function shade(out, x, z, ny, o, lod, near) {
  const g = GR[o] / 255, f = FOR[o] / 255;
  out.copy(C_SNOW).lerp(C_LANE, g);
  if (near) { const kf = kickAt(x, z); if (kf) { const a = (x - kf.x) * kf.dx + (z - kf.z) * kf.dz; out.copy(a > kf.L - 2.1 && a <= kf.L + 0.3 ? C_LIP : C_KICK); }
    const pp = pipeAt(x, z); if (pp && Math.abs(Math.abs(pp.c) - pp.f.L) < 0.9) out.copy(C_COPE); }
  if (ny < 0.74 && g < 0.3) out.copy(C_ROCK).lerp(C_ROCKD, vnoise(x * 0.12, z * 0.12)).lerp(C_SNOW, clamp((ny - 0.52) / 0.22, 0, 1));
  else if (lod >= 2) out.lerp(C_FOREST, f * 0.78);
  else if (lod === 1) out.lerp(C_FOREST, f * 0.3);
  const nz = 0.96 + 0.06 * vnoise(x * 0.05, z * 0.05); out.multiplyScalar(nz);
}
function terrainMesh(cx, cz, lod) {
  const step = LOD_STEP[lod], n = CH / step + 1, x0 = cx * CH - HALF, z0 = cz * CH - HALF, near = lod === 0, skirt = 4 * n - 4;
  const N = n * n + skirt, pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), uv = new Float32Array(N * 2), idx = [];
  const H = near ? hgt : (x, z) => HM[cellOf(x, z)];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + i * step, z = z0 + j * step, v = j * n + i, k = v * 3, y = H(x, z), e = near ? 0.6 : step;
    const hx = (H(x + e, z) - H(x - e, z)) / (2 * e), hz = (H(x, z + e) - H(x, z - e)) / (2 * e), nl = 1 / Math.hypot(hx, 1, hz);
    pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; nor[k] = -hx * nl; nor[k + 1] = nl; nor[k + 2] = -hz * nl; uv[v * 2] = x / 6; uv[v * 2 + 1] = z / 6;
    shade(tmpC, x, z, nl, cellOf(x, z), lod, near); col[k] = tmpC.r; col[k + 1] = tmpC.g; col[k + 2] = tmpC.b;
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  // skirts: hang a strip down from every edge so neighbouring detail levels never show a crack
  let s = n * n; const edge = [];
  for (let i = 0; i < n; i++) edge.push(i); for (let j = 1; j < n; j++) edge.push(j * n + n - 1); for (let i = n - 2; i >= 0; i--) edge.push((n - 1) * n + i); for (let j = n - 2; j > 0; j--) edge.push(j * n);
  const drop = 2 + step * 1.5;
  edge.forEach((v, q) => { const k = (s + q) * 3; pos[k] = pos[v * 3]; pos[k + 1] = pos[v * 3 + 1] - drop; pos[k + 2] = pos[v * 3 + 2]; nor.set(nor.subarray(v * 3, v * 3 + 3), k); col.set(col.subarray(v * 3, v * 3 + 3), k); uv[(s + q) * 2] = uv[v * 2]; uv[(s + q) * 2 + 1] = uv[v * 2 + 1]; });
  for (let q = 0; q < edge.length; q++) { const a = edge[q], b = edge[(q + 1) % edge.length], c = s + q, d = s + (q + 1) % edge.length; idx.push(a, b, c, b, d, c, a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(N > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1)); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, MAT.snow); m.receiveShadow = lod <= 1; return m;
}
// ---------- per-chunk detail: trees, rocks, park features ----------
function detailGroup(cx, cz, lod) {
  const g = new THREE.Group(), x0 = cx * CH - HALF, z0 = cz * CH - HALF, x1 = x0 + CH, z1 = z0 + CH, R = rng(cx * 977 + cz * 131 + 7), tl = [];
  treesIn(x0, z0, x1, z1, (i, x, z, s) => tl.push([x, z, s]));
  const tm = inst(lod === 0 ? TREE_GEO : TREE_LO, MAT.tree, tl, ([x, z, s]) => { PV.set(x, Hg(x, z) - 0.3, z); Q.setFromAxisAngle(YAX, R() * 6); SC.set(s, s * (0.9 + R() * 0.3), s); M4.compose(PV, Q, SC); }, lod === 0);
  if (tm) { if (lod === 0) tl.forEach((_, i) => tm.setColorAt(i, tmpC.setHSL(0.55, 0.15, 0.82 + R() * 0.18))); g.add(tm); }
  if (lod > 0) return g;
  const inC = (x, z) => x >= x0 && x < x1 && z >= z0 && z < z1;
  const rocks = W.obs.filter(o => o.kind === "rock" && inC(o.x, o.z));
  const rm = inst(GEO.rock, MAT.rock, rocks, o => { PV.set(o.x, Hg(o.x, o.z) + 0.3, o.z); Q.setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3)); SC.set(o.sc, o.sc * 0.75, o.sc); M4.compose(PV, Q, SC); }); if (rm) g.add(rm);
  const flags = []; for (const f of W.kicks) { const lx = f.x + f.dx * f.L, lz = f.z + f.dz * f.L; if (f.H > 2 && inC(lx, lz)) for (const sd of [-1, 1]) flags.push([lx - f.dz * sd * (f.w / 2 + 0.8), lz + f.dx * sd * (f.w / 2 + 0.8)]); }
  const fpl = ([x, z]) => { M4.makeTranslation(x, hgt(x, z), z); }; if (flags.length) g.add(inst(GEO.pole, MAT.pole, flags, fpl), inst(GEO.flag, MAT.flag, flags, fpl));
  const posts = [];
  for (const f of W.rails) { if (!inC(f.x0, f.z0)) continue;
    if (f.box) { const pos = [], idx = []; let q = 0; const rx = -f.dz * 0.7, rz = f.dx * 0.7;
      for (let a = 0; a <= f.len + 0.01; a += 2) { const x = f.x0 + f.dx * a, z = f.z0 + f.dz * a, y = hgt(x, z); pos.push(x - rx, y + f.hgt, z - rz, x + rx, y + f.hgt, z + rz, x - rx, y - 0.3, z - rz, x + rx, y - 0.3, z + rz); if (q) { const b = (q - 1) * 4, c = q * 4; idx.push(b, c, b + 1, b + 1, c, c + 1, b + 2, c + 2, b, b, c + 2, c, b + 1, c + 1, b + 3, b + 3, c + 1, c + 3); } q++; }
      const bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx); bg.computeVertexNormals(); const m = new THREE.Mesh(bg, MAT.box); m.castShadow = true; g.add(m); continue; }
    const pts = []; for (let a = 0; a <= f.len + 0.01; a += 2) { const x = f.x0 + f.dx * a, z = f.z0 + f.dz * a; pts.push(new THREE.Vector3(x, hgt(x, z) + f.hgt, z)); if (a % 6 === 0) posts.push([x, z, f.hgt]); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.1, 6), MAT.rail); tube.castShadow = true; g.add(tube); }
  const rp = inst(GEO.railPost, MAT.railPost, posts, ([x, z, h]) => { PV.set(x, hgt(x, z), z); SC.set(1, h, 1); M4.compose(PV, Q.identity(), SC); }); if (rp) g.add(rp);
  return g;
}
// ---------- the chunk manager ----------
const chunks = [];   // index cx + cz * NCH -> { lod, mesh, det, detLod }
const lodFor = d => d < LOD_D[0] ? 0 : d < LOD_D[1] ? 1 : d < LOD_D[2] ? 2 : 3;
function disposeObj(o) { if (!o) return; scene.remove(o); o.traverse(c => { if (c.isInstancedMesh) c.dispose(); if (c.geometry && !SH.has(c.geometry)) c.geometry.dispose(); if (c.material) for (const m of [].concat(c.material)) if (!SH.has(m)) { if (m.map && !SH.has(m.map)) m.map.dispose(); m.dispose(); } }); }
function updateChunks(px, pz, budgetMs = 7, all = false) {
  const t0 = performance.now(), todo = [];
  for (let cz = 0; cz < NCH; cz++) for (let cx = 0; cx < NCH; cx++) {
    const k = cx + cz * NCH, c = chunks[k] ||= { lod: -1, mesh: null, det: null, detLod: -1 };
    const mx = cx * CH - HALF + CH / 2, mz = cz * CH - HALF + CH / 2, d = Math.max(0, Math.hypot(mx - px, mz - pz) - CH * 0.5), want = lodFor(d), wantDet = want <= 1 ? want : -1;
    if (c.lod !== want || c.detLod !== wantDet) todo.push({ c, cx, cz, want, wantDet, pri: want * 10000 + d });
  }
  todo.sort((a, b) => a.pri - b.pri);
  for (const t of todo) {
    if (!all && performance.now() - t0 > budgetMs) break;
    const { c, cx, cz, want, wantDet } = t;
    if (c.lod !== want) { const m = terrainMesh(cx, cz, want); scene.add(m); disposeObj(c.mesh); c.mesh = m; c.lod = want; }
    if (c.detLod !== wantDet) { disposeObj(c.det); c.det = null; if (wantDet >= 0) { c.det = detailGroup(cx, cz, wantDet); scene.add(c.det); } c.detLod = wantDet; }
  }
  return todo.length;
}
// ---------- things built once: lifts, chairs, buildings, signs, snowflakes, challenge beacons ----------
const props = new THREE.Group(); let chairMesh = null; const chairList = [];
function chairGeometry() {
  const parts = [new THREE.BoxGeometry(1.6, 0.12, 0.6).translate(0, 0, 0), new THREE.BoxGeometry(1.6, 0.6, 0.1).translate(0, 0.3, 0.3), new THREE.BoxGeometry(0.06, 2.2, 0.06).translate(0, 1.2, 0.1), new THREE.BoxGeometry(1.6, 0.05, 0.05).translate(0, 0.45, -0.35)];
  const n = parts.reduce((a, g) => a + g.toNonIndexed().attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (let g of parts) { g = g.toNonIndexed(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); return g;
}
const CHAIR_GEO = shr(chairGeometry());
const liftPos = (l, d, side, out) => {   // a point along a lift's cable (side +1 up line, -1 down line)
  const P = l.path; d = clamp(d, 0, l.plen); let i = 1; while (i < P.length - 1 && P[i].d < d) i++; const a = P[i - 1], b = P[i], t = (d - a.d) / (b.d - a.d || 1);
  const off = side > 0 ? 0 : 4.8; return out.set(lerp(a.x, b.x, t) + l.dz * off, lerp(a.y, b.y, t), lerp(a.z, b.z, t) - l.dx * off);
};
function signTex(lines, bg = "#10224d") { return canvasTex(512, 256, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = "#ffffffcc"; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10); x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
  lines.forEach((l, i) => { x.font = `italic 900 ${i ? 46 : 60}px system-ui, sans-serif`; x.fillStyle = l.col || "#fff"; x.fillText(l.t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * 76); }); }, false); }
function buildProps() {
  scene.add(props);
  for (const l of W.lifts) {
    const yaw = Math.atan2(-l.dx, -l.dz);
    for (const [i, t] of l.towers.entries()) { const end = i === 0 || i === l.towers.length - 1, ht = t.y - t.g + 1;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, ht, 8).translate(0, ht / 2, 0), MAT.steel); pole.position.set(t.x, t.g - 0.5, t.z); pole.castShadow = true; props.add(pole);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.35, 0.35), MAT.steel); bar.position.set(t.x + l.dz * 2.4, t.y + 0.2, t.z - l.dx * 2.4); bar.rotation.y = yaw; bar.castShadow = true; props.add(bar);
      if (end) { const wheel = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.18, 6, 24).rotateX(Math.PI / 2), MAT.dark); wheel.position.set(t.x + l.dz * 2.4, t.y, t.z - l.dx * 2.4); props.add(wheel);
        const deck = new THREE.Mesh(new THREE.BoxGeometry(9, 0.4, 7), MAT.wood); deck.position.set(t.x, t.g + 0.05, t.z); deck.rotation.y = yaw; deck.receiveShadow = true; props.add(deck);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, 9), new THREE.MeshLambertMaterial({ color: l.col })); roof.position.set(t.x, t.y + 2.2, t.z); roof.rotation.y = yaw; roof.castShadow = true; props.add(roof);
        const sg = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ map: signTex([{ t: l.name }, { t: i === 0 ? "▲ ride up" : "unload", col: "#ffd93d" }], l.col), side: THREE.DoubleSide })); sg.position.set(t.x, t.y + 4.2, t.z); sg.rotation.y = yaw + (i === 0 ? Math.PI : 0); props.add(sg); } }
    for (const side of [1, -1]) { const pts = []; for (let d = 0; d <= l.plen; d += 20) pts.push(liftPos(l, d, side, new THREE.Vector3()).clone().setY(liftPos(l, d, side, V1).y + 2.2)); pts.push(liftPos(l, l.plen, side, new THREE.Vector3()).setY(liftPos(l, l.plen, side, V1).y + 2.2));
      props.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: "#2a2f3a" }))); }
    for (let d = 0; d < l.plen * 2; d += 36) chairList.push({ l, d });
  }
  chairMesh = new THREE.InstancedMesh(CHAIR_GEO, MAT.chair, chairList.length); chairMesh.castShadow = true; chairMesh.frustumCulled = false; props.add(chairMesh);
  // buildings: chalets with snowy roofs and windows that glow at night
  for (const b of W.buildings) {
    const g = new THREE.Group(), wall = new THREE.MeshLambertMaterial({ color: b.kind === "lodge" ? "#6b4630" : b.col });
    const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d).translate(0, b.h / 2, 0), wall); body.castShadow = body.receiveShadow = true; g.add(body);
    const rs = new THREE.Shape(); rs.moveTo(-b.w / 2 - 1, 0); rs.lineTo(0, b.h * 0.6); rs.lineTo(b.w / 2 + 1, 0); rs.lineTo(-b.w / 2 - 1, 0);
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: b.d + 2, bevelEnabled: false }).translate(0, b.h, -b.d / 2 - 1), MAT.roof); roof.castShadow = true; g.add(roof);
    for (let i = 0; i < Math.floor(b.w / 3.2); i++) for (const sd of [-1, 1]) { const wdw = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.4), MAT.win); wdw.position.set(-b.w / 2 + 1.8 + i * 3.2, b.h * 0.55, sd * (b.d / 2 + 0.02)); if (sd < 0) wdw.rotation.y = Math.PI; g.add(wdw); }
    if (b.name) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), new THREE.MeshBasicMaterial({ map: textTex(b.name, "#ff3d6e"), side: THREE.DoubleSide })); sg.position.set(0, b.h + 0.4, b.d / 2 + 1.3); g.add(sg); }
    g.position.set(b.x, b.y - 0.2, b.z); g.rotation.y = b.rot; props.add(g);
  }
  // trail signs at the top of every run
  for (const t of W.trails) { const p = t.pts[3], x = p.x + -p.dz * (t.W + 2), z = p.z + p.dx * (t.W + 2), D = DIFF[t.diff], g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3).translate(0, 1.5, 0), MAT.wood); g.add(post);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshBasicMaterial({ map: signTex([{ t: D.sym + " " + t.name, col: t.diff === "black" ? "#fff" : D.col }], t.diff === "black" ? "#1a1a22" : "#ffffff"), side: THREE.DoubleSide }));
    sg.position.y = 3.2; g.add(sg); g.position.set(x, Hg(x, z), z); g.rotation.y = Math.atan2(-p.dx, -p.dz) + Math.PI; props.add(g); }
  // the halfpipe gets a sign too
  { const f = W.pipe, x = f.x0 - f.dz * (f.L + 9), z = f.z0 + f.dx * (f.L + 9), sg = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ map: textTex("HALFPIPE", "#1d5fd0"), side: THREE.DoubleSide })); sg.position.set(x, Hg(x, z) + 5, z); sg.rotation.y = Math.atan2(-f.dx, -f.dz) + Math.PI; props.add(sg); }
  // snowflakes
  for (const f of W.flakes) { const s = new THREE.Sprite(MAT.flake); s.scale.set(2.2, 2.2, 1); s.position.set(f.x, f.y, f.z); s.visible = !f.got; f.mesh = s; props.add(s); }
  // challenge beacons: a column of light you can see from across the mountain
  for (const c of W.challenges) { const y = Hg(c.x, c.z), b = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 160, 10, 1, true).translate(0, 80, 0), MAT.beam.clone()); b.position.set(c.x, y, c.z); b.renderOrder = 2; c.beam = b; props.add(b); }
}
function updateChairs(dt) {
  chairList.forEach((c, i) => { c.d = (c.d + dt * 6) % (c.l.plen * 2); const up = c.d < c.l.plen, d = up ? c.d : c.l.plen * 2 - c.d; liftPos(c.l, d, up ? 1 : -1, PV); PV.y -= 0.2; Q.setFromAxisAngle(YAX, Math.atan2(-c.l.dx, -c.l.dz) + (up ? 0 : Math.PI)); M4.compose(PV, Q, SC.set(1, 1, 1)); chairMesh.setMatrixAt(i, M4); });
  chairMesh.instanceMatrix.needsUpdate = true;
}
// ---------- the trail map: hillshade, forests, runs, lifts ----------
let MAPC = null; const MAPR = { x0: -1450, x1: 1450, z0: -1900, z1: 1900 };
function buildMap() {
  const SX = 696, SZ = 912, c = document.createElement("canvas"); c.width = SX; c.height = SZ; const x = c.getContext("2d"), img = x.createImageData(SX, SZ), d = img.data, k = (MAPR.x1 - MAPR.x0) / SX;
  for (let py = 0; py < SZ; py++) for (let px = 0; px < SX; px++) {
    const wx = MAPR.x0 + px * k, wz = MAPR.z0 + py * k, o = cellOf(wx, wz), e = 14, hx = Hb(wx + e, wz) - Hb(wx - e, wz), hz = Hb(wx, wz + e) - Hb(wx, wz - e), sl = Math.hypot(hx, hz) / (2 * e);
    const sh = clamp(0.93 + (-hx * 0.7 - hz * 0.3) / (2 * e) * 0.55, 0.72, 1.06), f = FOR[o] / 255, ht = HM[o];
    let r = 240, g = 245, b = 252; if (sl > 1.15) { r = 168; g = 170; b = 182; }
    r = lerp(r, 92, f * 0.6); g = lerp(g, 128, f * 0.6); b = lerp(b, 112, f * 0.6);
    const q = (py * SX + px) * 4; d[q] = r * sh; d[q + 1] = g * sh; d[q + 2] = Math.min(255, b * sh); d[q + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const m = v => (v - MAPR.x0) / k, mz = v => (v - MAPR.z0) / k;
  for (const t of W.trails) { x.strokeStyle = t.diff === "black" ? "#15151c" : DIFF[t.diff].col; x.lineWidth = Math.max(3, t.W / k * 1.4); x.lineCap = x.lineJoin = "round"; x.globalAlpha = 0.85; x.beginPath(); t.pts.forEach((p, i) => i ? x.lineTo(m(p.x), mz(p.z)) : x.moveTo(m(p.x), mz(p.z))); x.stroke(); }
  x.globalAlpha = 1; x.setLineDash([6, 4]);
  for (const l of W.lifts) { x.strokeStyle = "#20242c"; x.lineWidth = 3; x.beginPath(); x.moveTo(m(l.a[0]), mz(l.a[1])); x.lineTo(m(l.b[0]), mz(l.b[1])); x.stroke(); }
  x.setLineDash([]); for (const b of W.buildings) { x.fillStyle = "#8a4a2e"; x.fillRect(m(b.x) - 3, mz(b.z) - 3, 6, 6); }
  x.font = "bold 14px system-ui"; x.textAlign = "center"; x.lineWidth = 4;
  W.trails.forEach((t, i) => { const p = t.pts[Math.floor(t.pts.length * (0.3 + 0.08 * (i % 4)))]; x.strokeStyle = "#fffd"; x.strokeText(t.name, m(p.x), mz(p.z)); x.fillStyle = t.diff === "black" ? "#111" : DIFF[t.diff].col; x.fillText(t.name, m(p.x), mz(p.z)); });
  MAPC = c;
}
