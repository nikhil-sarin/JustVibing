"use strict";
// ---------- the 3D view ----------
// world (x, y) on the sim map becomes three.js (x, height, z=y); heights are relative to the base village
const R3 = (() => {
  const cv = $("map"), A0 = BASE_ALT, lin = v => Math.pow(clamp(v, 0, 1), 2.2);
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), FOGC = new THREE.Color("#c7d9f2");
  scene.fog = new THREE.Fog(FOGC, 3500, 16000);
  const camera = new THREE.PerspectiveCamera(40, 1, 3, 40000);
  const skyC = document.createElement("canvas"); skyC.width = 4; skyC.height = 256;
  const skyTex = new THREE.CanvasTexture(skyC); skyTex.colorSpace = THREE.SRGBColorSpace;
  function paintSky(day, storm) { const x = skyC.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 256), m = (a, b) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), 1 - day).getHexString();
    g.addColorStop(0, m(storm ? "#7d8ea8" : "#3b78d0", "#0b1430")); g.addColorStop(0.55, m(storm ? "#aeb9c8" : "#9cc0ec", "#1f2b52")); g.addColorStop(1, m(storm ? "#d7dde6" : "#e4edf9", "#3a4670"));
    x.fillStyle = g; x.fillRect(0, 0, 4, 256); skyTex.needsUpdate = true; }
  const hemi = new THREE.HemisphereLight(0xe2ecff, 0x7d8ca6, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.8; scene.add(sun, sun.target);
  const SUN = new THREE.Vector3(-0.75, 0.5, 0.42).normalize();   // winter sun: swings east → south → west over the day, never high
  const SUNC = new THREE.Color(), WARM = new THREE.Color("#ffad66"), NOON = new THREE.Color("#fff3df");
  function sunPos(min) { const f = clamp((min - 450) / 570, 0, 1), az = lerp(1.15, -1.15, f), el = 0.07 + 0.4 * Math.sin(Math.PI * f); SUN.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); return el; }
  // sky dome: gradient, sun disc and glow, warm horizon at the ends of the day
  const skyU = { top: { value: new THREE.Color("#2f6fd0") }, hor: { value: new THREE.Color("#dce9f8") }, sunDir: { value: SUN }, sunC: { value: new THREE.Color("#fff3df") }, glow: { value: 1 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(30000, 32, 16), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }",
    fragmentShader: "uniform vec3 top, hor, sunDir, sunC; uniform float glow; varying vec3 vD; void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.0); vec3 c = mix(hor, top, pow(h, 0.55)); float s = max(dot(d, normalize(sunDir)), 0.0);" +
      " c += sunC * (pow(s, 900.0) * 2.5 + pow(s, 40.0) * 0.35 + pow(s, 6.0) * 0.18) * glow; c = mix(c, hor * 0.92, smoothstep(0.0, -0.25, d.y)); gl_FragColor = vec4(c, 1.0);" +
      "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }));
  sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky); scene.background = null;
  // soft clouds drifting around the horizon
  const cloudTex = (() => { const c = document.createElement("canvas"); c.width = 256; c.height = 128; const x = c.getContext("2d");
    for (let i = 0; i < 22; i++) { const px = 40 + Math.random() * 176, py = 50 + Math.random() * 40, r = 18 + Math.random() * 34, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 128); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const clouds = []; for (let i = 0; i < 16; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, fog: false, depthWrite: false, transparent: true, opacity: 0.85 }));
    const a = i / 16 * Math.PI * 2 + Math.random() * 0.3, r = 15000 + Math.random() * 6000; m.userData = { a, r, y: 2600 + Math.random() * 2600, sp: (0.5 + Math.random()) * 0.004 }; const sz = 5000 + Math.random() * 5000; m.scale.set(sz, sz * 0.45, 1); m.renderOrder = 0; clouds.push(m); scene.add(m); }

  // ---------- terrain ----------
  let terr = null, SLV = null, overlay = false;
  const snowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) { const v = 200 + Math.random() * 55 | 0; x.fillStyle = `rgba(${v - 20},${v - 8},${v + 10},${0.06 + Math.random() * 0.12})`; x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
  const terrMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: snowTex });
  function gridGeo(nx, nz, x0, z0, step, hf) {
    const n = nx * nz, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, x = x0 + i * step, z = z0 + j * step; pos[k * 3] = x; pos[k * 3 + 1] = hf(x, z, k); pos[k * 3 + 2] = z; uv[k * 2] = x / 45; uv[k * 2 + 1] = z / 45; }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.set([a, c, b, b, c, d], q); q += 6; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g;
  }
  const C_SNOW = [0.97, 0.98, 1.0], C_ROCK = [0.42, 0.41, 0.45], C_GROUND = [0.47, 0.43, 0.33], C_FLOOR = [0.52, 0.6, 0.58];
  const OV = [[0.2, 0.78, 0.38], [0.2, 0.5, 1.0], [0.12, 0.12, 0.16], [0.42, 0.1, 0.32], [1.0, 0.18, 0.18]];
  function colourAt(out, k3, alt, sl, f, ov) {
    let r = C_SNOW[0], g = C_SNOW[1], b = C_SNOW[2];
    const dep = snowAt(alt), sf = clamp((dep - 4) / 26, 0, 1), rock = smooth(clamp((sl - 0.8) / 0.35, 0, 1));
    if (f > 0.1) { const m = Math.min(0.7, f * 0.9); r = lerp(r, C_FLOOR[0], m); g = lerp(g, C_FLOOR[1], m); b = lerp(b, C_FLOOR[2], m); }
    r = lerp(C_GROUND[0], r, sf); g = lerp(C_GROUND[1], g, sf); b = lerp(C_GROUND[2], b, sf);
    const rm = rock * (0.85 - 0.35 * sf); r = lerp(r, C_ROCK[0], rm); g = lerp(g, C_ROCK[1], rm); b = lerp(b, C_ROCK[2], rm);
    if (ov) { const c = OV[sl < 0.26 ? 0 : sl < 0.44 ? 1 : sl < 0.68 ? 2 : sl < 1.35 ? 3 : 4]; r = lerp(r, c[0], 0.42); g = lerp(g, c[1], 0.42); b = lerp(b, c[2], 0.42); }
    out[k3] = lin(r); out[k3 + 1] = lin(g); out[k3 + 2] = lin(b);
  }
  let outer = null;
  function buildTerrain() {
    if (terr) { scene.remove(terr, outer); terr.geometry.dispose(); outer.geometry.dispose(); }
    terr = new THREE.Mesh(gridGeo(GW, GH, 0, 0, CS, (x, z, k) => HG[k] - A0), terrMat); terr.receiveShadow = true; scene.add(terr);
    SLV = new Float32Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) SLV[j * GW + i] = slopeAt(i * CS, j * CS);
    // the mountains beyond the map, a little lower so the seam hides under the real terrain
    const st = 60, x0 = -5000, z0 = -5000, nx = Math.round((MW + 10000) / st) + 1, nz = Math.round((MH + 8500) / st) + 1;
    outer = new THREE.Mesh(gridGeo(nx, nz, x0, z0, st, (x, z) => { const inside = x > 30 && z > 30 && x < MW - 30 && z < MH - 30; return rawH(x, z) - A0 - (inside ? 40 : 1.5); }), terrMat); scene.add(outer);
    const oc = outer.geometry.attributes.color.array, op = outer.geometry.attributes.position.array;
    for (let k = 0; k < nx * nz; k++) { const x = op[k * 3], z = op[k * 3 + 2], h = op[k * 3 + 1] + A0, e = 30, sl = Math.hypot(rawH(x + e, z) - rawH(x - e, z), rawH(x, z + e) - rawH(x, z - e)) / (2 * e); colourAt(oc, k * 3, h, sl, rawForest(x, z, h) * 0.9, false); }
    outer.geometry.attributes.color.needsUpdate = true;
    snow(); genTrees(); trees();
  }
  function snow() {
    if (!terr) return; const c = terr.geometry.attributes.color.array;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = j * GW + i; colourAt(c, k * 3, HG[k], SLV[k], cleared(i * CS, j * CS) ? 0 : FOR[k], overlay); }
    terr.geometry.attributes.color.needsUpdate = true; dirty = true;
  }
  function setOverlay(on) { if (overlay === on) return; overlay = on; snow(); }

  // ---------- trees ----------
  const treeGeo = (() => {
    const parts = [[new THREE.ConeGeometry(2.7, 6.5, 6, 1, true).translate(0, 4.6, 0), [0.16, 0.33, 0.25]], [new THREE.ConeGeometry(1.9, 5, 6, 1, true).translate(0, 7.8, 0), [0.2, 0.4, 0.3]],
      [new THREE.CylinderGeometry(0.3, 0.42, 1.6, 4, 1, true).translate(0, 0.8, 0), [0.33, 0.24, 0.17]]];
    const P = [], N = [], Cc = [];
    for (const [g0, c] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; g.computeVertexNormals(); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) { const y = g.attributes.position.getY(i), top = c[0] < 0.5 && y > 9 ? 0.55 : c[0] < 0.5 && y > 6.5 ? 0.25 : 0; Cc.push(lin(lerp(c[0], 0.92, top)), lin(lerp(c[1], 0.95, top)), lin(lerp(c[2], 1, top))); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(Cc, 3)); return g; })();
  const treeFar = (() => { const g = new THREE.ConeGeometry(2.6, 10, 4, 1, true).translate(0, 5.5, 0).toNonIndexed(); g.computeVertexNormals(); const c = []; for (let i = 0; i < g.attributes.position.count; i++) { const y = g.attributes.position.getY(i); c.push(...(y > 9 ? [0.75, 0.8, 0.85] : [lin(0.17), lin(0.34), lin(0.26)])); } g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); return g; })();
  let treeLod = 0;
  const TILE = 500, treeMat = new THREE.MeshLambertMaterial({ vertexColors: true }); let tiles = [];
  function genTrees() {
    for (const t of tiles) { scene.remove(t.mesh); t.mesh.dispose(); } tiles = [];
    const nx = Math.ceil((MW + 3000) / TILE), map = new Map();
    const add = (x, z, s, inner) => { const k = Math.floor((x + 1500) / TILE) + Math.floor((z + 1500) / TILE) * nx; let t = map.get(k); if (!t) map.set(k, t = { x: [], z: [], s: [], inner }); t.x.push(x); t.z.push(z); t.s.push(s); };
    for (let z = 4; z < MH; z += 8.5) for (let x = 4; x < MW; x += 8.5) {
      const wx = x + (hash2(x, z, SEED + 3) - 0.5) * 7, wz = z + (hash2(x, z, SEED + 5) - 0.5) * 7;
      if (hash2(x, z, SEED + 9) > forestAt(wx, wz) * 0.85) continue; add(wx, wz, 0.75 + hash2(x, z, SEED + 11) * 0.6, true);
    }
    for (let z = -1400; z < MH + 400; z += 14) for (let x = -1400; x < MW + 1400; x += 14) {   // sparser woods beyond the boundary
      if (x > -10 && x < MW + 10 && z > -10 && z < MH + 10) continue; const wx = x + (hash2(x, z, SEED + 3) - 0.5) * 12, wz = z + (hash2(x, z, SEED + 5) - 0.5) * 12;
      const h = rawH(wx, wz); if (hash2(x, z, SEED + 9) > rawForest(wx, wz, h) * 0.9) continue; add(wx, wz, 1.1 + hash2(x, z, SEED + 11) * 0.7, false);
    }
    for (const t of map.values()) {
      const n = t.x.length, mesh = new THREE.InstancedMesh(treeLod ? treeFar : treeGeo, treeMat, n); mesh.castShadow = true;
      tiles.push({ mesh, x: Float32Array.from(t.x), z: Float32Array.from(t.z), s: Float32Array.from(t.s), n, inner: t.inner }); scene.add(mesh);
    }
    for (const t of tiles) if (!t.inner) placeTile(t);
  }
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), COL = new THREE.Color();
  function placeTile(T) {
    let n = 0;
    for (let i = 0; i < T.n; i++) { const x = T.x[i], z = T.z[i]; if (T.inner && cleared(x, z)) continue; const s = T.s[i];
      M4.compose(V.set(x, (T.inner ? H(x, z) : rawH(x, z) - 3) - A0 - 0.3, z), Q.setFromAxisAngle(UP, i * 2.4), SC.set(s, s * (0.9 + (i % 7) * 0.05), s)); T.mesh.setMatrixAt(n, M4);
      COL.setRGB(0.85 + (i % 5) * 0.05, 0.9 + (i % 3) * 0.05, 0.85 + (i % 4) * 0.04); T.mesh.setColorAt(n, COL); n++; }
    T.mesh.count = n; T.mesh.instanceMatrix.needsUpdate = true; if (T.mesh.instanceColor) T.mesh.instanceColor.needsUpdate = true;
    T.mesh.computeBoundingSphere(); T.mesh.computeBoundingBox && T.mesh.computeBoundingBox();
  }
  function trees() { for (const t of tiles) if (t.inner) placeTile(t); }
  // ---------- trails ----------
  const trailG = new THREE.Group(); scene.add(trailG);
  const ribMat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true, map: snowTex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
  const stripeMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10, fog: true });
  function ribbon(pts, w, lift, colAt, off = 0) {
    const n = pts.length, pos = new Float32Array(n * 6), col = new Float32Array(n * 6), uv = new Float32Array(n * 4), idx = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b.x - a.x, dz = b.y - a.y; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const nx = -dz, nz = dx, p = pts[i], c = colAt(i);
      for (let s = 0; s < 2; s++) { const o = (s ? 1 : -1) * w / 2 + off, x = p.x + nx * o, z = p.y + nz * o, k = i * 2 + s; pos[k * 3] = x; pos[k * 3 + 1] = H(x, z) - A0 + lift; pos[k * 3 + 2] = z; col.set(c, k * 3); uv[k * 2] = x / 45; uv[k * 2 + 1] = z / 45; }
      if (i) { const q = (i - 1) * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const hexLin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };   // THREE.Color hex input is already converted to linear
  let stripeW = 3;
  function buildTrails() {
    disposeGroup(trailG);
    for (const t of G.trails) {
      const c = trailCond(t), base = t.build > 0 ? [0.9, 0.8, 0.62] : c.d < 20 ? [0.72, 0.64, 0.52] : t.groomOn && t.groom > 0.5 ? [1, 1, 1] : [0.93, 0.95, 0.99];
      const bl = base.map(lin), surf = new THREE.Mesh(ribbon(t.pts, t.w, 0.35, () => bl), ribMat); surf.receiveShadow = true; trailG.add(surf);
      const open = trailOpen(t), dc = t.build > 0 ? hexLin("#f08a24") : !open ? hexLin("#9aa3b2") : hexLin(DIFF[t.diff].c), alt = hexLin(t.diff === 3 ? "#ffffff" : "#ffffff");
      const dash = t.build > 0 || !open || t.diff === 3;
      trailG.add(new THREE.Mesh(ribbon(t.pts, Math.min(stripeW, t.w * 0.9), 0.55, i => dash && Math.floor(t.cum[i] / Math.max(12, stripeW * 4)) % 2 ? (t.diff === 3 && open ? hexLin("#e03a3a") : alt) : dc), stripeMat));
      if (t.cannons > 0) { const step = 40 / t.cannons; for (let s = 10; s < t.len; s += step) { const q = posAt(t.pts, t.cum, s), x = q.x - q.dy * (t.w * 0.5 + 1.5), z = q.y + q.dx * (t.w * 0.5 + 1.5), m = new THREE.Mesh(gunGeo, gunMat); m.position.set(x, H(x, z) - A0, z); m.rotation.y = Math.atan2(q.dx, q.dy); trailG.add(m); } }
      if (sel === t) trailG.add(new THREE.Mesh(ribbon(t.pts, t.w + 6, 0.3, () => [1, 0.75, 0]), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: 0xffc400, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 })));
    }
  }
  const gunGeo = new THREE.CylinderGeometry(0.25, 0.3, 4, 5).translate(0, 2, 0), gunMat = new THREE.MeshLambertMaterial({ color: 0x4a6fa5 });

  // ---------- lifts ----------
  const liftG = new THREE.Group(); scene.add(liftG);
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x3a4050 }), steelMat = new THREE.MeshLambertMaterial({ color: 0x8d96a6 }), buildMat = new THREE.MeshLambertMaterial({ color: 0xf0a040 }), roofSnow = new THREE.MeshLambertMaterial({ color: 0xf2f6fc });
  const cableMat = new THREE.LineBasicMaterial({ color: 0x1d2230 }), cableBuild = new THREE.LineBasicMaterial({ color: 0xe08020 });
  const LP = new Map();   // lift id -> cable path for chairs and riders
  function liftPath(L) {
    const surf = L.type === "carpet" || L.type === "tbar", th = L.type === "gondola" ? 16 : L.type === "tbar" ? 5 : surf ? 0.4 : 10;
    const n = Math.max(2, Math.round(L.len / (surf ? 40 : 70))), pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(L.a.x, L.b.x, t), z = lerp(L.a.y, L.b.y, t); pts.push({ x, z, g: H(x, z) - A0, y: H(x, z) - A0 + (i === 0 || i === n ? (surf ? th : 6) : th) }); }
    if (!surf) for (let pass = 0; pass < 4; pass++) for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1];   // raise towers until the cable clears the snow
      for (let k = 1; k < 8; k++) { const t = k / 8, x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t), need = H(x, z) - A0 + 5 - lerp(a.y, b.y, t); if (need > 0) { a.y += need; b.y += need; } } }
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z));
    return { pts, cum, len: cum[cum.length - 1], surf };
  }
  function pathAt(P, f, side, out) {   // f: 0..1 along the lift; side: +1 up line, -1 down line
    const s = clamp(f, 0, 1) * P.len; let i = 1; while (i < P.cum.length - 1 && P.cum[i] < s) i++;
    const a = P.pts[i - 1], b = P.pts[i], t = (s - P.cum[i - 1]) / ((P.cum[i] - P.cum[i - 1]) || 1), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, o = P.surf ? 0 : 2.4 * side;
    out.set(lerp(a.x, b.x, t) + (-dz / l) * o, lerp(a.y, b.y, t), lerp(a.z, b.z, t) + (dx / l) * o); return out;
  }
  function buildLifts() {
    disposeGroup(liftG); LP.clear();
    for (const L of G.lifts) {
      const P = liftPath(L); LP.set(L.id, P); const ang = Math.atan2(L.b.x - L.a.x, L.b.y - L.a.y), bm = L.build > 0;
      for (let i = 1; i < P.pts.length - 1; i++) { const p = P.pts[i], h = p.y - p.g; if (P.surf && L.type === "carpet") continue;
        const tw = new THREE.Mesh(new THREE.BoxGeometry(0.9, h, 0.9).translate(0, h / 2, 0), bm ? buildMat : steelMat); tw.position.set(p.x, p.g, p.z); tw.castShadow = true; liftG.add(tw);
        if (!P.surf) { const arm = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, 0.6), bm ? buildMat : darkMat); arm.position.set(p.x, p.y + 0.3, p.z); arm.rotation.y = ang + Math.PI / 2; liftG.add(arm); } }
      if (L.type === "carpet") { liftG.add(new THREE.Mesh(ribbon(P.pts.map(p => ({ x: p.x, y: p.z })), 2.2, 0.45, () => [0.05, 0.06, 0.08]), stripeMat)); }
      else for (const side of P.surf ? [0] : [1, -1]) { const pts = []; for (let k = 0; k <= 60; k++) pts.push(pathAt(P, k / 60, side, new THREE.Vector3()).clone()); liftG.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), bm ? cableBuild : cableMat)); }
      for (const [p, end] of [[P.pts[0], 0], [P.pts[P.pts.length - 1], 1]]) {
        const s = L.type === "gondola" ? 1.5 : P.surf ? 0.6 : 1, g = new THREE.Group(); g.position.set(p.x, p.g, p.z); g.rotation.y = ang;
        const body = new THREE.Mesh(new THREE.BoxGeometry(9 * s, 5 * s, 12 * s).translate(0, 2.5 * s, 0), bm ? buildMat : new THREE.MeshLambertMaterial({ color: L.type === "gondola" ? 0xb0303a : 0x5b6474 })); body.castShadow = true; g.add(body);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(8.5 * s, 3 * s, 4).rotateY(Math.PI / 4).scale(1, 1, 1.35).translate(0, 6.5 * s, 0), roofSnow); roof.castShadow = true; g.add(roof); liftG.add(g);
      }
      if (sel === L) { const pts = [new THREE.Vector3(P.pts[0].x, P.pts[0].y + 3, P.pts[0].z), new THREE.Vector3(P.pts[P.pts.length - 1].x, P.pts[P.pts.length - 1].y + 3, P.pts[P.pts.length - 1].z)];
        const m = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xffc400, transparent: true, opacity: 0.5, depthWrite: false })); const d = pts[1].clone().sub(pts[0]);
        m.scale.y = d.length(); m.position.copy(pts[0]).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); liftG.add(m); }
    }
  }
  const chairGeo = (() => { const g = new THREE.BoxGeometry(2.6, 0.35, 1).translate(0, -2.4, 0); return g; })(), cabinGeo = new THREE.BoxGeometry(2.4, 2.6, 2.4).translate(0, -3, 0), barGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
  const chairs = new THREE.InstancedMesh(chairGeo, darkMat, 4000), cabins = new THREE.InstancedMesh(cabinGeo, new THREE.MeshLambertMaterial({ color: 0xd23b48 }), 800);
  chairs.frustumCulled = cabins.frustumCulled = false; chairs.castShadow = cabins.castShadow = true; scene.add(chairs, cabins);
  function updateChairs(clock) {
    let nc = 0, ng = 0;
    for (const L of G.lifts) { const P = LP.get(L.id); if (!P || L.build > 0 || P.surf) continue; const run = liftRunning(L), sp = L.type === "gondola" ? 45 : 22, ph = run ? (clock * LT[L.type].speed) % sp : 0;
      for (let s = ph; s < P.len; s += sp) for (const side of [1, -1]) { const f = side > 0 ? s / P.len : 1 - s / P.len; pathAt(P, f, side, V); M4.compose(V, Q.setFromAxisAngle(UP, Math.atan2(L.b.x - L.a.x, L.b.y - L.a.y)), SC.set(1, 1, 1));
        if (L.type === "gondola") { if (ng < 800) cabins.setMatrixAt(ng++, M4); } else if (nc < 4000) chairs.setMatrixAt(nc++, M4); } }
    chairs.count = nc; cabins.count = ng; chairs.instanceMatrix.needsUpdate = cabins.instanceMatrix.needsUpdate = true;
  }

  // ---------- buildings ----------
  const bldG = new THREE.Group(); scene.add(bldG);
  const WALL = { lodge: 0x7a4a2c, hotel: 0x8a5a44, restaurant: 0x8a3a2a, cafe: 0x9a6a3a, apres: 0x6a3a2a, garage: 0x6a7280, school: 0x2f6e9c, rental: 0x2b7a5c, toilets: 0x56708a, aid: 0xc0353e, patrol: 0xc0353e };
  const winTex = (() => { const c = document.createElement("canvas"); c.width = 64; c.height = 64; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 64, 64); x.fillStyle = "#ffd98a"; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) x.fillRect(4 + i * 15, 10 + j * 28, 9, 14); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const iconTex = new Map();
  function icon(e) { if (iconTex.has(e)) return iconTex.get(e); const c = document.createElement("canvas"); c.width = c.height = 96; const x = c.getContext("2d");
    x.fillStyle = "rgba(255,255,255,0.95)"; x.beginPath(); x.arc(48, 44, 38, 0, 7); x.fill(); x.beginPath(); x.moveTo(36, 78); x.lineTo(48, 94); x.lineTo(60, 78); x.fill();
    x.font = "50px system-ui, Apple Color Emoji, Segoe UI Emoji"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(e, 48, 47); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; iconTex.set(e, t); return t; }
  const carGeo = new THREE.BoxGeometry(2, 1.4, 4.4).translate(0, 0.7, 0), carColors = [0xd23b48, 0x2b6cd6, 0xeeeeee, 0x333842, 0x9aa3b2, 0x2c8a5a, 0xe0a020];
  function buildBlds() {
    disposeGroup(bldG);
    for (const b of G.blds) {
      const B = BT[b.type], s = B.size, g = new THREE.Group(), y = Math.min(...[[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([dx, dz]) => H(b.x + dx * s / 2, b.y + dz * s / 2))) - A0;
      g.position.set(b.x, y, b.y); bldG.add(g);
      if (b.type === "parking") {
        const lot = new THREE.Mesh(new THREE.BoxGeometry(s, 0.6, s * 0.7), new THREE.MeshLambertMaterial({ color: 0x6c7484 })); lot.position.y = 0.3 + (H(b.x, b.y) - A0 - y); lot.receiveShadow = true; g.add(lot);
        const cars = Math.min(40, Math.round((guests.filter(q => q.st !== "gone" && q.kind === "day").length / 2.4) / Math.max(1, countB("parking") + 1) / 6));
        for (let i = 0; i < cars; i++) { const m = new THREE.Mesh(carGeo, new THREE.MeshLambertMaterial({ color: carColors[i % carColors.length] })); m.position.set(-s / 2 + 5 + (i % 10) * 5.4, lot.position.y + 0.3, i < 10 ? -8 : i < 20 ? -2 : i < 30 ? 6 : 12); m.castShadow = true; g.add(m); }
      } else {
        const w = s, d = s * (b.type === "toilets" ? 1 : 0.75), hgt = b.type === "hotel" ? s * 0.8 : b.type === "lodge" ? s * 0.32 : s * 0.38;
        const base = Math.max(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dz]) => H(b.x + dx * s / 2, b.y + dz * s / 2))) - A0 - y;
        const wm = b.build > 0 ? buildMat : new THREE.MeshLambertMaterial({ color: WALL[b.type] || 0x777777, map: ["lodge", "hotel", "restaurant", "cafe", "apres"].includes(b.type) ? winTex : null });
        if (wm.map) { wm.map = winTex.clone(); wm.map.needsUpdate = true; wm.map.repeat.set(Math.max(1, Math.round(w / 12)), b.type === "hotel" ? 3 : 1); }
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, hgt + base, d).translate(0, (hgt + base) / 2, 0), wm); body.castShadow = true; body.receiveShadow = true; g.add(body);
        if (b.build > 0) { body.material = buildMat; body.scale.y = 0.5; }
        else { const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, s * 0.34, 4).rotateY(Math.PI / 4).scale(w / Math.max(w, d), 1, d / Math.max(w, d)).translate(0, hgt + base + s * 0.17, 0), roofSnow); roof.castShadow = true; g.add(roof); }
      }
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: icon(b.build > 0 ? "🚧" : B.icon), depthTest: false, sizeAttenuation: false, transparent: true })); sp.scale.set(0.055, 0.055, 1); sp.center.set(0.5, 0); sp.renderOrder = 10; sp.position.set(0, s * (b.type === "hotel" ? 1.3 : 0.9) + 4, 0); g.add(sp);
      if (sel === b) { const r = new THREE.Mesh(new THREE.RingGeometry(s * 0.75, s * 0.75 + 3, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc400, transparent: true, opacity: 0.8, depthWrite: false })); r.position.y = 1.5; g.add(r); }
    }
  }
  function disposeGroup(g) { for (const c of [...g.children]) { g.remove(c); c.traverse(o => { if (o.geometry && o.geometry !== chairGeo && o.geometry !== carGeo && o.geometry !== gunGeo) o.geometry.dispose(); }); } }

  // ---------- guests ----------
  // skiers and snowboarders: jacket colour per guest (instance colour), dark pants and boards baked into vertex colours
  function partsGeo(parts) {
    const P = [], Cc = [];
    for (const [g, col] of parts) { const gg = g.index ? g.toNonIndexed() : g, p = gg.attributes.position.array, c = new THREE.Color(col); for (let k = 0; k < p.length; k += 3) { P.push(p[k], p[k + 1], p[k + 2]); Cc.push(c.r, c.g, c.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(Cc, 3)); g.computeVertexNormals(); return g;
  }
  const PANTS = 0x2a2f3a, BOARD = 0x15171c;
  const skierGeo = partsGeo([[new THREE.CylinderGeometry(0.17, 0.2, 0.75, 5).translate(0.2, 0.4, 0), PANTS], [new THREE.CylinderGeometry(0.17, 0.2, 0.75, 5).translate(-0.2, 0.4, 0), PANTS],
    [new THREE.CylinderGeometry(0.36, 0.42, 0.75, 6).translate(0, 1.1, 0.08).rotateX(0.18), 0xffffff], [new THREE.IcosahedronGeometry(0.27, 0).translate(0, 1.72, 0.2), 0xffffff],
    [new THREE.BoxGeometry(0.11, 0.05, 1.9).translate(0.2, 0.03, 0.15), BOARD], [new THREE.BoxGeometry(0.11, 0.05, 1.9).translate(-0.2, 0.03, 0.15), BOARD],
    [new THREE.CylinderGeometry(0.025, 0.025, 1.2).rotateX(0.5).translate(0.5, 0.75, 0.15), BOARD], [new THREE.CylinderGeometry(0.025, 0.025, 1.2).rotateX(0.5).translate(-0.5, 0.75, 0.15), BOARD]]);
  const boarderGeo = partsGeo([[new THREE.CylinderGeometry(0.18, 0.2, 0.75, 5).translate(0, 0.42, 0.25), PANTS], [new THREE.CylinderGeometry(0.18, 0.2, 0.75, 5).translate(0, 0.42, -0.25), PANTS],
    [new THREE.CylinderGeometry(0.38, 0.44, 0.78, 6).translate(0, 1.15, 0).rotateZ(0.12), 0xffffff], [new THREE.IcosahedronGeometry(0.28, 0).translate(0.1, 1.78, 0), 0xffffff],
    [new THREE.BoxGeometry(0.42, 0.05, 1.55).translate(0, 0.03, 0), 0xffffff]]);
  const gMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  const skiMesh = new THREE.InstancedMesh(skierGeo, gMat, 4000), boardMesh = new THREE.InstancedMesh(boarderGeo, gMat, 1500);
  for (const m of [skiMesh, boardMesh]) { m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); }
  const guestMesh = skiMesh;
  const SKC3 = SKC.map(c => new THREE.Color(c)), JACKETS = ["#e63946", "#f1c40f", "#2a9df4", "#27ae60", "#ff7f11", "#9b59b6", "#ff4f9a", "#1abc9c", "#ecf0f1", "#34495e", "#c0392b", "#00b4d8"].map(c => new THREE.Color(c));
  const E3 = new THREE.Euler();
  function updateGuests() {
    let n = 0, nb = 0; const s = clamp(C.dist / 220, 1.5, 8);
    for (const g of guests) { if (g.st === "gone" || g.st === "in" || n >= 4000) continue; let x = g.x, z = g.y, y, sit = false;
      if (g.st === "queue") { const L = g.lift, i = L.queue.indexOf(g), ux = (L.b.x - L.a.x) / L.len, uy = (L.b.y - L.a.y) / L.len, r = Math.floor(i / 5), c = (i % 5) - 2; x = L.a.x - ux * (10 + r * 2.2) + uy * c * 2.2; z = L.a.y - uy * (10 + r * 2.2) - ux * c * 2.2; }
      if (g.st === "lift" && LP.get(g.lift.id)) { const P = LP.get(g.lift.id); pathAt(P, g.s / g.lift.len, (g.dir || 1) > 0 ? 1 : -1, V); x = V.x; z = V.z; y = V.y - (P.surf ? 0.2 : 3.2); sit = !P.surf; }
      else y = H(x, z) - A0 + 0.05;
      // heading follows movement; lean into turns while skiing
      const dx = x - (g._rx ?? x), dz = z - (g._rz ?? z); g._rx = x; g._rz = z;
      if (g.st === "queue" || sit) g._yaw = Math.atan2(g.lift.b.x - g.lift.a.x, g.lift.b.y - g.lift.a.y);
      else if (dx * dx + dz * dz > 0.0004) { const want = Math.atan2(dx, dz); let d = want - (g._yaw || 0); d = Math.atan2(Math.sin(d), Math.cos(d)); g._lean = clamp(d * 3, -0.45, 0.45) * (g.st === "ski" ? 1 : 0); g._yaw = (g._yaw || 0) + d * 0.35; }
      const board = g.skill >= 1 && g.id % 4 === 0 && !sit, yaw = (g._yaw || 0) + (board ? Math.PI / 2 : 0);
      E3.set(sit ? -0.5 : 0, yaw, board ? 0 : (g._lean || 0) * 0.6, "YXZ"); Q.setFromEuler(E3);
      M4.compose(V2.set(x, y, z), Q, SC.set(s, s, s)); const col = sel === g ? COL.set(0xffc400) : JACKETS[g.id % JACKETS.length];
      if (board && nb < 1500) { boardMesh.setMatrixAt(nb, M4); boardMesh.setColorAt(nb++, col); } else { skiMesh.setMatrixAt(n, M4); skiMesh.setColorAt(n++, col); } }
    skiMesh.count = n; boardMesh.count = nb;
    for (const m of [skiMesh, boardMesh]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  // ---------- previews ----------
  const prevMat = new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true }), prevLine = new THREE.Line(new THREE.BufferGeometry(), prevMat); prevLine.renderOrder = 20; prevLine.frustumCulled = false; scene.add(prevLine);
  const prevTube = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true, depthTest: false, transparent: true, opacity: 0.85 })); prevTube.renderOrder = 19; prevTube.frustumCulled = false; scene.add(prevTube);
  const prevBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0x17a05d, transparent: true, opacity: 0.45, depthWrite: false })); prevBox.visible = false; scene.add(prevBox);
  const markers = new THREE.Group(); scene.add(markers);
  const pitchCol = g => hexLin(g < 0.26 ? "#22c55e" : g < 0.44 ? "#3b82f6" : g < 0.68 ? "#111827" : g < 1.0 ? "#7e22ce" : "#ef4444");
  function setPreview(kind, data, ok) {
    prevLine.visible = prevTube.visible = prevBox.visible = false;
    if (kind === "trail" && data && data.length > 1) {   // colour every bit of the line by its local pitch so you can see why a trail rates as it does
      const pts = resample(data, 5), cum = cumLen(pts), cols = pts.map((p, i) => { let j = i; while (j < pts.length - 1 && cum[j] - cum[i] < 30) j++; let k = i; while (k > 0 && cum[i] - cum[k] < 30) k--; return pitchCol(Math.max(0, (H(pts[k].x, pts[k].y) - H(pts[j].x, pts[j].y)) / ((cum[j] - cum[k]) || 1))); });
      prevTube.geometry.dispose(); prevTube.geometry = ribbon(pts, Math.max(6, C.dist / 90), 2, i => cols[i]); prevTube.visible = true;
    }
    if (kind === "lift" && data) { const [a, b] = data, pts = [new THREE.Vector3(a.x, H(a.x, a.y) - A0 + 12, a.y), new THREE.Vector3(b.x, H(b.x, b.y) - A0 + 12, b.y)], c = ok ? [0.1, 0.12, 0.2] : [0.9, 0.15, 0.2];
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a.x, H(a.x, a.y) - A0, a.y), pts[0], pts[1], new THREE.Vector3(b.x, H(b.x, b.y) - A0, b.y)]); g.setAttribute("color", new THREE.Float32BufferAttribute([...c, ...c, ...c, ...c], 3)); prevLine.geometry.dispose(); prevLine.geometry = g; prevLine.visible = true; }
    if (kind === "bld" && data) { const s = BT[data.type].size; prevBox.scale.set(s, s * 0.5, s * 0.8); prevBox.position.set(data.x, H(data.x, data.y) - A0, data.y); prevBox.material.color.set(ok ? 0x17a05d : 0xe0365a); prevBox.visible = true; }
  }
  function setMarkers(kind) {
    disposeGroup(markers); if (!kind) return;
    for (const L of G.lifts) { const p = kind === "trail" ? L.b : L.a, sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: icon(kind === "trail" ? "⬇️" : "⬆️"), depthTest: false, sizeAttenuation: false })); sp.scale.set(0.04, 0.04, 1); sp.center.set(0.5, 0); sp.position.set(p.x, H(p.x, p.y) - A0 + 8, p.y); sp.renderOrder = 11; markers.add(sp); }
    if (kind === "trail") { const lo = lodge(), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: icon("🏁"), depthTest: false, sizeAttenuation: false })); sp.scale.set(0.04, 0.04, 1); sp.center.set(0.5, 0); sp.position.set(lo.x, H(lo.x, lo.y) - A0 + 26, lo.y - 30); sp.renderOrder = 11; markers.add(sp); }
  }

  // ---------- camera ----------
  const C = { tx: BASE.x, tz: BASE.y - 1100, dist: 3000, yaw: 0, tilt: 0 };
  const pitch = () => clamp(lerp(0.3, 0.66, smooth(clamp((C.dist - 100) / 5000, 0, 1))) + C.tilt, 0.15, 1.4);
  function updateCam() {
    C.dist = clamp(C.dist, 60, 5200); C.tx = clamp(C.tx, 0, MW); C.tz = clamp(C.tz, 0, MH);
    if (!HG) return; const ty = H(C.tx, C.tz) - A0, p = pitch();
    camera.position.set(C.tx + Math.sin(C.yaw) * Math.cos(p) * C.dist, ty + Math.sin(p) * C.dist, C.tz + Math.cos(C.yaw) * Math.cos(p) * C.dist);
    const g = (inMap(camera.position.x, camera.position.z) ? H(camera.position.x, camera.position.z) : rawH(camera.position.x, camera.position.z)) - A0 + 15; if (camera.position.y < g) camera.position.y = g;
    camera.lookAt(C.tx, ty, C.tz); camera.updateMatrixWorld();
  }
  const ray = new THREE.Raycaster(), ND = new THREE.Vector2();
  function rayFrom(sx, sy) { ND.set(sx / innerWidth * 2 - 1, -(sy / innerHeight) * 2 + 1); ray.setFromCamera(ND, camera); return ray.ray; }
  function pick(sx, sy) {   // march the ray down onto the heightfield
    const r = rayFrom(sx, sy), o = r.origin, d = r.direction; let t = 0, prev = 0;
    const above = t => { const x = o.x + d.x * t, z = o.z + d.z * t; return o.y + d.y * t - ((inMap(x, z) ? H(x, z) : rawH(x, z)) - A0); };
    for (let i = 0; i < 2000; i++) { const a = above(t); if (a <= 0) { let lo = prev, hi = t; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (above(m) > 0) lo = m; else hi = m; } const x = o.x + d.x * hi, z = o.z + d.z * hi; return { x, y: z, inMap: inMap(x, z) }; }
      prev = t; t += Math.max(1.5, a * 0.5, t * 0.006); if (t > 40000) break; }
    return null;
  }
  function planeHit(sx, sy, h) { const r = rayFrom(sx, sy); if (Math.abs(r.direction.y) < 1e-4) return null; const t = (h - r.origin.y) / r.direction.y; if (t < 0) return null; return { x: r.origin.x + r.direction.x * t, y: r.origin.z + r.direction.z * t }; }
  let grab = null;
  function panStart(sx, sy) { fly = null; const p = pick(sx, sy); grab = p ? { x: p.x, y: p.y, h: (inMap(p.x, p.y) ? H(p.x, p.y) : rawH(p.x, p.y)) - A0 } : null; }
  function panMove(sx, sy) { if (!grab) return; const p = planeHit(sx, sy, grab.h); if (!p) return; C.tx += grab.x - p.x; C.tz += grab.y - p.y; updateCam(); }
  function zoomBy(f, sx, sy) { if (!isFinite(f) || f <= 0) return; if (f !== 1) fly = null; const p = sx === undefined ? null : pick(sx, sy), d0 = C.dist; C.dist = clamp(C.dist * f, 60, 5200); const k = 1 - C.dist / d0; if (p && p.inMap) { C.tx += (p.x - C.tx) * k; C.tz += (p.y - C.tz) * k; } updateCam(); }
  function rotateBy(a) { fly = null; C.yaw += a; updateCam(); }
  function tiltBy(a) { fly = null; C.tilt = clamp(C.tilt + a, -0.3, 0.4); updateCam(); }
  function proj(x, y, h) { V.set(x, (h === undefined ? H(x, y) : h) - A0, y).project(camera); return { x: (V.x + 1) / 2 * innerWidth, y: (1 - V.y) / 2 * innerHeight, ok: V.z < 1 && V.z > -1 }; }
  // glide back to the starting view
  let fly = null;
  function flyTo(tx, tz, dist, yaw, tilt) {
    const from = { ...C }, dy = ((from.yaw - (yaw ?? from.yaw)) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;   // shortest way round
    fly = { t: 0, from: { ...from, yaw: dy }, to: { tx: clamp(tx, 0, MW), tz: clamp(tz, 0, MH), dist: clamp(dist ?? C.dist, 60, 5200), yaw: yaw ?? from.yaw, tilt: tilt ?? from.tilt } };
  }
  function goHome() { const from = { ...C }; home(); const to = { ...C }; Object.assign(C, from); flyTo(to.tx, to.tz, to.dist, 0, 0); }
  function stepFly(rdt) {
    if (!fly) return; fly.t = Math.min(1, fly.t + rdt / 0.7); const k = smooth(fly.t), f = fly.from, t = fly.to;
    C.tx = lerp(f.tx, t.tx, k); C.tz = lerp(f.tz, t.tz, k); C.dist = Math.exp(lerp(Math.log(f.dist), Math.log(t.dist), k)); C.yaw = t.yaw + lerp(f.yaw, 0, k); C.tilt = lerp(f.tilt, t.tilt, k); updateCam();
    if (fly.t >= 1) fly = null;
  }
  function home() { C.tx = BASE.x; C.tz = BASE.y - 950; C.dist = innerWidth < innerHeight ? 4200 : 3000; C.yaw = 0; C.tilt = 0; updateCam(); }
  function resize() { renderer.setPixelRatio(Math.min(innerWidth < 900 ? 1.5 : 2, devicePixelRatio || 1)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); updateCam(); }

  // ---------- frame ----------
  let carSig = 0, shadowsOn = true, dirty = true, sig = "", sigT = 0, lastStripe = 0, skyState = "";
  function signature() {
    return G.day + "|" + G.trails.map(t => t.id + (t.build > 0 ? "b" : "") + (t.open ? "o" : "") + (trailOpen(t) ? "t" : "") + (t.groomOn ? "g" : "") + t.cannons).join(",") + "|" +
      G.lifts.map(L => L.id + (L.build > 0 ? "b" : "") + (L.broken ? "x" : "")).join(",") + "|" + G.blds.map(b => b.id + (b.build > 0 ? "b" : "")).join(",") + "|" + (sel && sel.kind ? sel.kind + sel.id : "");
  }
  function render(clock, rdt) {
    stepFly(rdt);
    sigT -= rdt; if (sigT <= 0) { sigT = 0.3; const s = signature(); const cars = Math.round(guests.length / 60); if (s !== sig) { sig = s; carSig = cars; buildTrails(); buildLifts(); buildBlds(); } else if (cars !== carSig) { carSig = cars; buildBlds(); } }
    const sw = clamp(C.dist / 150, 1.1, 22); if (Math.abs(sw - stripeW) / stripeW > 0.35) { stripeW = sw; buildTrails(); }
    updateChairs(clock); updateGuests(); const sh = C.dist < 2600; if (sh !== shadowsOn) { shadowsOn = sh; for (const t of tiles) t.mesh.castShadow = sh; }
    const lod = C.dist > 1800 ? 1 : 0; if (lod !== treeLod) { treeLod = lod; for (const t of tiles) t.mesh.geometry = lod ? treeFar : treeGeo; }
    const day = clamp((G.min - 360) / 60, 0, 1) * clamp((1080 - G.min) / 80, 0, 1), storm = G.wx.type === "storm" || G.wx.type === "fog", ss = Math.round(day * 20) + (storm ? "s" : "");
    const el = sunPos(G.min), low = clamp(1 - (el - 0.07) / 0.3, 0, 1);
    if (ss + Math.round(low * 20) !== skyState) { skyState = ss + Math.round(low * 20);
      const hor = new THREE.Color(storm ? "#cfd5de" : "#d6e4f5").lerp(new THREE.Color("#f4c9a0"), storm ? 0 : low * 0.45 * day).lerp(new THREE.Color("#28345a"), 1 - day);
      skyU.hor.value.copy(hor); skyU.top.value.copy(new THREE.Color(storm ? "#7d8ea8" : "#2f6bcc").lerp(new THREE.Color("#0b1430"), 1 - day)); scene.fog.color.copy(hor);
      SUNC.copy(NOON).lerp(WARM, low * 0.8); skyU.sunC.value.copy(SUNC); skyU.glow.value = storm ? 0.05 : day; sun.color.copy(SUNC);
      hemi.color.set(storm ? 0xdfe5ee : 0xe2ecff).lerp(new THREE.Color("#ffd9b8"), low * 0.25); for (const c of clouds) { c.material.color.copy(hor).lerp(new THREE.Color("#ffffff"), 0.6 * day); c.material.opacity = storm ? 0.25 : 0.85; } }
    sky.position.copy(camera.position); for (const c of clouds) { const u = c.userData; u.a += u.sp * rdt; c.position.set(camera.position.x + Math.cos(u.a) * u.r, u.y, camera.position.z + Math.sin(u.a) * u.r); }
    scene.fog.near = C.dist + (storm ? 300 : 3000); scene.fog.far = scene.fog.near + (storm ? 4500 : 16000);
    hemi.intensity = lerp(0.25, storm ? 1.3 : 1.12, day); sun.intensity = lerp(0.05, storm ? 0.6 : 2.4, day) * (0.55 + 0.45 * clamp(el / 0.25, 0, 1));
    const ty = H(C.tx, C.tz) - A0, e = clamp(C.dist * 0.75, 150, 1800);
    sun.position.set(C.tx + SUN.x * 3000, ty + SUN.y * 3000, C.tz + SUN.z * 3000); sun.target.position.set(C.tx, ty, C.tz);
    const sc = sun.shadow.camera; if (sc.right !== e) { sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = 100; sc.far = 7000; sc.updateProjectionMatrix(); }
    renderer.render(scene, camera);
  }
  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); if (typeof toast === "function") toast("Graphics reset by the phone, reloading the view…", "bad"); });
  cv.addEventListener("webglcontextrestored", () => { buildTerrain(); sig = ""; });
  addEventListener("resize", resize);
  return { buildTerrain, snow, trees, setOverlay, setPreview, setMarkers, pick, panStart, panMove, zoomBy, rotateBy, tiltBy, proj, home, resize, render, goHome, flyTo, C, refresh: () => { sig = ""; }, get dist() { return C.dist; }, renderer, scene, camera };
})();
