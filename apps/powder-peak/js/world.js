// ============================================================
// Powder Peak: the mountain. One big seeded heightfield (4 m grid, bicubic between samples) with
// groomed trails carved down it, chairlifts, a terrain park with a halfpipe, a village, forests and secrets.
// World axes: -z is up the mountain (north), +z down to the village (south).
// ============================================================
const WS = 4096, HALF = WS / 2, CELL = 4, GN = WS / CELL + 1, SEED = 7771;
const HM = new Float32Array(GN * GN);   // ground height
const GR = new Uint8Array(GN * GN);     // how groomed (0-255): trails
const TID = new Int8Array(GN * GN).fill(-1);   // which trail a cell belongs to
const FOR = new Uint8Array(GN * GN);    // forest density, for tinting far terrain
const gi = (i, j) => j * GN + i;
const smooth01 = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), sstep = (a, b, x) => smooth01((x - a) / (b - a));

// ---------- noise ----------
function perlin(seed) {
  const R = rng(seed), p = new Uint8Array(512), perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = R() * (i + 1) | 0; [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const GXs = [1, -1, 1, -1, 1.41, -1.41, 0, 0], GYs = [1, 1, -1, -1, 0, 0, 1.41, -1.41];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const g = (h, dx, dy) => GXs[h & 7] * dx + GYs[h & 7] * dy;
    const aa = p[p[X] + Y], ab = p[p[X] + Y + 1], ba = p[p[X + 1] + Y], bb = p[p[X + 1] + Y + 1];
    const x1 = g(aa, xf, yf) + (g(ba, xf - 1, yf) - g(aa, xf, yf)) * u, x2 = g(ab, xf, yf - 1) + (g(bb, xf - 1, yf - 1) - g(ab, xf, yf - 1)) * u;
    return (x1 + (x2 - x1) * v) * 0.7;
  };
}
const PN = perlin(SEED), PN2 = perlin(SEED + 1), PN3 = perlin(SEED + 2);
const fbm = (n, x, y, o = 4) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += a * n(x * f, y * f); f *= 2.03; a *= 0.5; } return v; };
const ridged = (n, x, y, o = 4) => { let v = 0, a = 0.5, f = 1, w = 1; for (let i = 0; i < o; i++) { let r = 1 - Math.abs(n(x * f, y * f)); r *= r * w; w = clamp(r * 1.6, 0, 1); v += a * r; f *= 2.1; a *= 0.5; } return v; };
const gauss = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * r * r));

// ---------- the raw mountain ----------
function rawH(x, z) {
  const t = clamp((z + 1750) / 3450, 0, 1), up = 1 - t, ax = Math.abs(x);
  let h = 1000 * Math.pow(up, 1.25);
  if (z < -1750) h += (-1750 - z) * 0.9;                     // the face behind the summit
  if (z > 1820) h += (z - 1820) * 0.7;                       // the valley closes in past the village
  if (ax > 1250) h += Math.pow((ax - 1250) / 100, 1.6) * 30; // side walls keep you in the bowl
  h += 300 * gauss(x, z, 60, -1720, 240) + 200 * gauss(x, z, -880, -1560, 220) + 180 * gauss(x, z, 920, -1500, 240);   // three peaks
  const vil = sstep(1250, 1560, z) * (1 - sstep(450, 900, ax)), wild = 1 - vil;   // flatten the village
  h += wild * (ridged(PN, x / 430, z / 980, 4) - 0.45) * 150 * (0.3 + up);         // ridges and gullies down the fall line
  h += wild * fbm(PN2, x / 190, z / 190, 4) * 34 * (0.35 + up);
  h += fbm(PN3, x / 46, z / 46, 3) * (2 + 3 * wild);
  return h;
}
// bicubic (Catmull-Rom) sample of the height grid: smooth slopes for the physics
function Hg(x, z) {
  let fx = (x + HALF) / CELL, fz = (z + HALF) / CELL;
  fx = clamp(fx, 1, GN - 2.001); fz = clamp(fz, 1, GN - 2.001);
  const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j;
  const wx0 = ((-tx + 2) * tx - 1) * tx / 2, wx1 = ((3 * tx - 5) * tx * tx + 2) / 2, wx2 = ((-3 * tx + 4) * tx + 1) * tx / 2, wx3 = (tx - 1) * tx * tx / 2;
  const wz0 = ((-tz + 2) * tz - 1) * tz / 2, wz1 = ((3 * tz - 5) * tz * tz + 2) / 2, wz2 = ((-3 * tz + 4) * tz + 1) * tz / 2, wz3 = (tz - 1) * tz * tz / 2;
  let y = 0; const ws = [wz0, wz1, wz2, wz3];
  for (let k = 0; k < 4; k++) { const o = (j - 1 + k) * GN + i - 1; y += ws[k] * (wx0 * HM[o] + wx1 * HM[o + 1] + wx2 * HM[o + 2] + wx3 * HM[o + 3]); }
  return y;
}
function Hb(x, z) {   // bilinear (cheap, for generation)
  let fx = clamp((x + HALF) / CELL, 0, GN - 1.001), fz = clamp((z + HALF) / CELL, 0, GN - 1.001); const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, o = j * GN + i;
  return (HM[o] * (1 - tx) + HM[o + 1] * tx) * (1 - tz) + (HM[o + GN] * (1 - tx) + HM[o + GN + 1] * tx) * tz;
}
const cellOf = (x, z) => gi(clamp(Math.round((x + HALF) / CELL), 0, GN - 1), clamp(Math.round((z + HALF) / CELL), 0, GN - 1));
const groomAt = (x, z) => GR[cellOf(x, z)] / 255;

// ---------- lifts and trails ----------
const LIFTS = [
  { id: "village", name: "Village Express", a: [40, 1470], b: [-110, 330], col: "#1d5fd0" },
  { id: "summit", name: "Summit Chair", a: [-190, 250], b: [10, -1420], col: "#ff3d6e" },
  { id: "west", name: "West Bowl Lift", a: [-1010, 960], b: [-890, -880], col: "#b45cff" },
  { id: "park", name: "Park Lift", a: [840, 1330], b: [760, 140], col: "#17c3b2" },
];
const DIFF = { green: { sym: "●", col: "#2fbf5a", W: 22 }, blue: { sym: "■", col: "#2f7fff", W: 18 }, black: { sym: "◆", col: "#1a1a22", W: 14 }, park: { sym: "★", col: "#ff7a1a", W: 26 } };
const TRAIL_DEFS = [
  { name: "Lazy Daisy", diff: "green", from: "village:b", to: [-260, 1450], wT: 1, wD: 0.4, wM: 1.1, fq: 0.025, seed: 1 },
  { name: "Avalanche Alley", diff: "blue", from: [-40, 350], to: [380, 1430], wT: 0.8, wD: 0.9, wM: -0.7, fq: 0.05, seed: 2 },
  { name: "Summit Run", diff: "blue", from: "summit:b", to: "summit:a", wT: 1, wD: 0.8, wM: 0.6, fq: 0.03, seed: 3 },
  { name: "The Couloir", diff: "black", from: [-90, -1400], to: [-520, 240], wT: 0.7, wD: 1.6, wM: 0.25, fq: 0.08, seed: 4 },
  { name: "Ridge Line", diff: "blue", from: [-50, -1440], to: "west:b", wT: 1.6, wD: 0.35, wM: 0.2, fq: 0.03, seed: 5 },
  { name: "West Bowl", diff: "black", from: "west:b", to: "west:a", wT: 0.7, wD: 1.3, wM: 0.5, fq: 0.06, seed: 6 },
  { name: "Back Road", diff: "green", from: "west:a", to: [-60, 1500], wT: 1.6, wD: 0.3, wM: 0.2, fq: 0.03, seed: 7 },
  { name: "Eastern Glide", diff: "blue", from: [80, -1395], to: "park:b", wT: 1.3, wD: 0.6, wM: 0.4, fq: 0.035, seed: 8 },
  { name: "Park Run", diff: "park", from: "park:b", to: "park:a", wT: 2.2, wD: 0.25, wM: 0, fq: 0, seed: 9 },
  { name: "Home Stretch", diff: "green", from: "park:a", to: [90, 1520], wT: 1.6, wD: 0.3, wM: 0.15, fq: 0.03, seed: 10 },
];
const W = { lifts: LIFTS, trails: [], kicks: [], rails: [], pipes: [], obs: [], flakes: [], challenges: [], buildings: [], signs: [], stations: [], ready: false };
const pt = spec => { if (Array.isArray(spec)) return spec; const [id, e] = spec.split(":"), l = LIFTS.find(l => l.id === id); return e === "a" ? l.a : l.b; };

function trailPath(d) {   // walk downhill from A, pulled toward B, wandering a little
  const [ax, az] = pt(d.from), [bx, bz] = pt(d.to), R = rng(d.seed * 97), ph = R() * 9;
  const out = [[ax, az]]; let x = ax, z = az, dx = bx - ax, dz = bz - az; { const l = Math.hypot(dx, dz); dx /= l; dz /= l; }
  for (let k = 0; k < 3000; k++) {
    const tx = bx - x, tz = bz - z, td = Math.hypot(tx, tz); if (td < 14) break;
    const e = 8, gx = (Hb(x + e, z) - Hb(x - e, z)) / (2 * e), gz = (Hb(x, z + e) - Hb(x, z - e)) / (2 * e), gl = Math.hypot(gx, gz) || 1;
    const wT = d.wT * (1 + 260 / (td + 40)), wig = Math.sin(k * d.fq * 6 + ph) * d.wM;
    let nx = -gx / gl * d.wD + tx / td * wT + (-tz / td) * wig, nz = -gz / gl * d.wD + tz / td * wT + (tx / td) * wig; const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl;
    dx = lerp(dx, nx, 0.2); dz = lerp(dz, nz, 0.2); const dl = Math.hypot(dx, dz); dx /= dl; dz /= dl;
    x += dx * 6; z += dz * 6; out.push([x, z]);
  }
  out.push([bx, bz]);
  for (let pass = 0; pass < 4; pass++) for (let i = 1; i < out.length - 1; i++) out[i] = [(out[i - 1][0] + out[i][0] * 2 + out[i + 1][0]) / 4, (out[i - 1][1] + out[i][1] * 2 + out[i + 1][1]) / 4];
  // resample every 4 m
  const res = [out[0]]; let carry = 0;
  for (let i = 1; i < out.length; i++) { const [x0, z0] = out[i - 1], [x1, z1] = out[i], L = Math.hypot(x1 - x0, z1 - z0); let s = 4 - carry; while (s <= L) { res.push([x0 + (x1 - x0) * s / L, z0 + (z1 - z0) * s / L]); s += 4; } carry = L - (s - 4); }
  return res;
}
function carveTrails() {
  const SW = new Float32Array(GN * GN), SY = new Float32Array(GN * GN), ED = new Float32Array(GN * GN).fill(1e9), TI = new Int8Array(GN * GN).fill(-1);
  TRAIL_DEFS.forEach((d, ti) => {
    const P = trailPath(d), Wd = DIFF[d.diff].W, n = P.length;
    // the centreline height: the ground, smoothed hard, and never climbing
    let y = P.map(([x, z]) => Hb(x, z));
    for (let pass = 0; pass < 3; pass++) { const y2 = y.slice(); for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = -12; k <= 12; k++) { const j = clamp(i + k, 0, n - 1); s += y[j]; c++; } y2[i] = s / c; } y = y2; }
    y[0] = Hb(P[0][0], P[0][1]); for (let i = 1; i < n; i++) y[i] = Math.min(y[i], y[i - 1] - 0.12);
    const pts = P.map(([x, z], i) => { const a = P[Math.max(0, i - 2)], b = P[Math.min(n - 1, i + 2)], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x, z, y: y[i], dx: (b[0] - a[0]) / dl, dz: (b[1] - a[1]) / dl, s: i * 4 }; });
    W.trails.push({ id: ti, name: d.name, diff: d.diff, W: Wd, pts, len: (n - 1) * 4 });
    const RR = Math.ceil((Wd + 46) / CELL);
    for (const p of pts) { const ci = Math.round((p.x + HALF) / CELL), cj = Math.round((p.z + HALF) / CELL);
      for (let j = Math.max(0, cj - RR); j <= Math.min(GN - 1, cj + RR); j++) for (let i = Math.max(0, ci - RR); i <= Math.min(GN - 1, ci + RR); i++) {
        const x = i * CELL - HALF, z = j * CELL - HALF, dd = Math.hypot(x - p.x, z - p.z); if (dd > Wd + 46) continue;
        const o = j * GN + i, k = Math.exp(-((dd / 10) ** 2)) + 1e-7; SW[o] += k; SY[o] += k * p.y;
        if (dd - Wd < ED[o]) { ED[o] = dd - Wd; TI[o] = ti; } } }
  });
  for (let o = 0; o < GN * GN; o++) { const e = ED[o]; if (e > 46) continue; const yc = SY[o] / SW[o], h = HM[o], B = clamp(10 + 0.9 * Math.abs(h - yc), 10, 46);
    const w = e <= 0 ? 1 : 1 - smooth01(e / B); HM[o] = lerp(h, yc, w); GR[o] = e <= 0 ? 255 : e < 3 ? Math.round(255 * (1 - e / 3)) : 0; if (e < 6) TID[o] = TI[o]; }
}
function flattenPad(x, z, r, h) {   // lift stations, buildings
  const R = Math.ceil((r + 24) / CELL), ci = Math.round((x + HALF) / CELL), cj = Math.round((z + HALF) / CELL);
  for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) { if (i < 0 || j < 0 || i >= GN || j >= GN) continue; const d = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z), w = 1 - sstep(r, r + 24, d); HM[j * GN + i] = lerp(HM[j * GN + i], h, w); }
}

// ---------- features: kickers, rails, the halfpipe, and their spatial buckets ----------
const FB = new Map(), fkey = (ix, iz) => (ix + 80) * 256 + iz + 80;
function bucketAdd(f, x0, z0, x1, z1) { for (let ix = Math.floor(Math.min(x0, x1) / 32); ix <= Math.floor(Math.max(x0, x1) / 32); ix++) for (let iz = Math.floor(Math.min(z0, z1) / 32); iz <= Math.floor(Math.max(z0, z1) / 32); iz++) { const k = fkey(ix, iz); if (!FB.has(k)) FB.set(k, []); FB.get(k).push(f); } }
function addKick(x, z, dx, dz, L, H, w, o = {}) {
  const f = { type: "kick", x, z, dx, dz, L, H, w, tl: 0, ld: 0, ...o }; if (f.table) { f.tl = 5 + H * 1.6; f.ld = 9 + H * 3.2; } f.end = L + f.tl + f.ld; W.kicks.push(f);
  const ex = x + dx * f.end, ez = z + dz * f.end, pw = w / 2 + 3; bucketAdd(f, Math.min(x, ex) - pw, Math.min(z, ez) - pw, Math.max(x, ex) + pw, Math.max(z, ez) + pw); return f;
}
function addRail(x0, z0, x1, z1, o = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0), f = { type: "rail", x0, z0, x1, z1, dx: (x1 - x0) / L, dz: (z1 - z0) / L, len: L, hgt: 0.85, ...o }; W.rails.push(f);
  bucketAdd(f, Math.min(x0, x1) - 2, Math.min(z0, z1) - 2, Math.max(x0, x1) + 2, Math.max(z0, z1) + 2); return f;
}
const PR = 8, PX = PR * Math.sin(1.257), PH = PR * (1 - Math.cos(1.257));   // halfpipe wall: radius, width, lip height
const pipeW = (a, L) => { const d = a - (L - PX); return d <= 0 ? 0 : d >= PX ? PH : PR - Math.sqrt(PR * PR - d * d); };
function addPipe(x0, z0, x1, z1, L) {
  const len = Math.hypot(x1 - x0, z1 - z0), f = { type: "pipe", x0, z0, x1, z1, dx: (x1 - x0) / len, dz: (z1 - z0) / len, len, L }; W.pipes.push(f);
  bucketAdd(f, Math.min(x0, x1) - L - 14, Math.min(z0, z1) - L - 14, Math.max(x0, x1) + L + 14, Math.max(z0, z1) + L + 14); return f;
}
function kickH(f, x, z) {   // a curved ramp; park jumps add a flat table and a landing
  const rx = x - f.x, rz = z - f.z, a = rx * f.dx + rz * f.dz; if (a < 0 || a > f.end) return 0; const c = Math.abs(-rx * f.dz + rz * f.dx) - f.w / 2; if (c >= 3) return 0;
  const t = a / f.L, h = t <= 1 ? f.H * t * t : a <= f.L + f.tl ? f.H : f.H * (1 - smooth01((a - f.L - f.tl) / f.ld)); return h * (c <= 0 ? 1 : 1 - c / 3);
}
function pipeLocal(f, x, z) { const rx = x - f.x0, rz = z - f.z0; return { a: rx * f.dx + rz * f.dz, c: -rx * f.dz + rz * f.dx }; }
const featsAt = (x, z) => FB.get(fkey(Math.floor(x / 32), Math.floor(z / 32)));
// the height the rider actually rides on
function hgt(x, z) {
  let y = Hg(x, z); const fs = featsAt(x, z);
  y += 0.32 * (1 - 0.7 * GR[cellOf(x, z)] / 255) * Math.sin(x * 0.05 + z * 0.031) * Math.sin(z * 0.047 - x * 0.023);
  if (fs) for (const f of fs) {
    if (f.type === "kick") y += kickH(f, x, z);
    else if (f.type === "pipe") { const { a, c } = pipeLocal(f, x, z), ac = Math.abs(c); if (a < -2 || a > f.len + 2 || ac > f.L + 12) continue;
      const m = (ac < f.L + 3 ? 1 : 1 - sstep(f.L + 3, f.L + 12, ac)) * sstep(-2, 16, a) * sstep(-2, 16, f.len - a);
      const base = Hg(f.x0 + f.dx * a, f.z0 + f.dz * a); y = lerp(y, base + (ac <= f.L ? pipeW(ac, f.L) : PH), m); }
  }
  return y;
}
function kickAt(x, z) { const fs = featsAt(x, z); if (fs) for (const f of fs) if (f.type === "kick" && kickH(f, x, z) > 0.04) return f; return null; }
function pipeAt(x, z) { const fs = featsAt(x, z); if (fs) for (const f of fs) if (f.type === "pipe") { const { a, c } = pipeLocal(f, x, z); if (a > 14 && a < f.len - 14 && Math.abs(c) < f.L + 4) return { f, a, c }; } return null; }
function apex(x, z, dx, dz, v, vy) {   // fly a test rider off a lip: where's the top of the arc?
  let y = hgt(x, z), best = { x, z, y: y + 1 };
  for (let t = 0; t < 6; t += 0.02) { x += dx * v * 0.02; z += dz * v * 0.02; vy -= 9.8 * 0.02; y += vy * 0.02; if (y + 0.8 > best.y) best = { x, z, y: y + 0.8 }; if (y < hgt(x, z)) break; }
  return best;
}
const trailPoint = (t, s) => t.pts[clamp(Math.round(s / 4), 0, t.pts.length - 1)];
function nearestOnTrail(t, x, z, hint = -1) {   // index of the closest centreline point (searches near a hint if given)
  let best = 0, bd = 1e18; const a = hint < 0 ? 0 : Math.max(0, hint - 30), b = hint < 0 ? t.pts.length : Math.min(t.pts.length, hint + 30);
  for (let i = a; i < b; i++) { const p = t.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i; } } return best;
}

// ---------- trees: a jittered grid, bucketed for collisions and chunk building ----------
let TREES = null;   // { x, z, s: Float32Array, start: Int32Array (per 32 m bucket), idx: Int32Array }
const TBN = WS / 32, tbk = (x, z) => clamp(Math.floor((x + HALF) / 32), 0, TBN - 1) + clamp(Math.floor((z + HALF) / 32), 0, TBN - 1) * TBN;
function forestDensity(x, z, h) {
  const f = fbm(PN2, x / 360 + 40, z / 360, 3) * 1.6 + 0.42 + 0.25 * fbm(PN3, x / 90, z / 90, 2);
  return clamp(f, 0, 1) * clamp((720 - h) / 160, 0, 1);
}
function clearOf(x, z, r) {   // nothing built here?
  for (const l of LIFTS) { const vx = l.b[0] - l.a[0], vz = l.b[1] - l.a[1], L2 = vx * vx + vz * vz, t = clamp(((x - l.a[0]) * vx + (z - l.a[1]) * vz) / L2, -0.03, 1.03); if (Math.hypot(x - l.a[0] - vx * t, z - l.a[1] - vz * t) < r + 9) return false; }
  for (const b of W.buildings) if (Math.hypot(x - b.x, z - b.z) < b.r + r + 4) return false;
  return true;
}
function plantTrees() {
  const R = rng(SEED + 11), xs = [], zs = [], ss = [], SP = 7;
  for (let z = -HALF + 6; z < HALF - 6; z += SP) for (let x = -HALF + 6; x < HALF - 6; x += SP) {
    const px = x + (R() - 0.5) * SP * 0.9, pz = z + (R() - 0.5) * SP * 0.9, o = cellOf(px, pz), h = HM[o];
    if (GR[o] > 0 || TID[o] >= 0) continue; if (pz > 1240 + R() * 80 && Math.abs(px) < 640 + R() * 80) continue; const d = forestDensity(px, pz, h);
    if (R() > d * 0.85) continue;
    const e = 4, sl = Math.hypot(Hb(px + e, pz) - Hb(px - e, pz), Hb(px, pz + e) - Hb(px, pz - e)) / (2 * e); if (sl > 1.1) continue;
    if (!clearOf(px, pz, 1)) continue;
    xs.push(px); zs.push(pz); ss.push(0.75 + R() * 0.8);
  }
  const n = xs.length, X = new Float32Array(xs), Z = new Float32Array(zs), S = new Float32Array(ss), cnt = new Int32Array(TBN * TBN + 1);
  for (let i = 0; i < n; i++) cnt[tbk(X[i], Z[i]) + 1]++;
  for (let i = 1; i <= TBN * TBN; i++) cnt[i] += cnt[i - 1];
  const fill = cnt.slice(), idx = new Int32Array(n); for (let i = 0; i < n; i++) idx[fill[tbk(X[i], Z[i])]++] = i;
  TREES = { x: X, z: Z, s: S, start: cnt, idx, n };
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const o = j * GN + i; if (GR[o] === 0) FOR[o] = Math.round(255 * forestDensity(i * CELL - HALF, j * CELL - HALF, HM[o])); }
}
function treesIn(x0, z0, x1, z1, cb) {   // every tree in a box
  for (let bz = clamp(Math.floor((z0 + HALF) / 32), 0, TBN - 1); bz <= clamp(Math.floor((z1 + HALF) / 32), 0, TBN - 1); bz++)
    for (let bx = clamp(Math.floor((x0 + HALF) / 32), 0, TBN - 1); bx <= clamp(Math.floor((x1 + HALF) / 32), 0, TBN - 1); bx++) {
      const k = bx + bz * TBN; for (let q = TREES.start[k]; q < TREES.start[k + 1]; q++) { const i = TREES.idx[q], x = TREES.x[i], z = TREES.z[i]; if (x >= x0 && x < x1 && z >= z0 && z < z1) cb(i, x, z, TREES.s[i]); } }
}
// other solid things (lift towers, buildings, boulders) in 32 m buckets
const OB = new Map();
function addObs(o) { const k = fkey(Math.floor(o.x / 32), Math.floor(o.z / 32)); if (!OB.has(k)) OB.set(k, []); OB.get(k).push(o); W.obs.push(o); }

// ---------- build it all ----------
async function genWorld(progress) {
  const tick = (f, label) => { progress(f, label); return new Promise(r => setTimeout(r, 0)); };
  for (let j = 0; j < GN; j++) { const z = j * CELL - HALF; for (let i = 0; i < GN; i++) HM[j * GN + i] = rawH(i * CELL - HALF, z); if (j % 128 === 0) await tick(0.05 + 0.45 * j / GN, "Raising the mountain"); }
  // lift stations get flat pads
  for (const l of LIFTS) for (const e of ["a", "b"]) { const [x, z] = l[e]; flattenPad(x, z, 18, Hb(x, z)); }
  await tick(0.55, "Grooming the trails");
  carveTrails();
  for (const l of LIFTS) for (const e of ["a", "b"]) { const [x, z] = l[e]; flattenPad(x, z, 14, Hb(x, z)); }
  await tick(0.65, "Building the village");
  buildVillage(); buildLifts(); buildPark(); buildHits();
  await tick(0.75, "Planting forests");
  plantTrees(); scatterRocks();
  await tick(0.9, "Hiding snowflakes");
  hideFlakes(); makeChallenges();
  W.ready = true; await tick(1, "Ready");
}
function buildVillage() {
  const R = rng(SEED + 5), spots = [];
  W.buildings.push({ x: -95, z: 1585, r: 16, kind: "lodge", w: 26, d: 18, h: 9, rot: 0.1, name: "PEAK LODGE" });
  W.buildings.push({ x: -150, z: 420, r: 12, kind: "lodge", w: 20, d: 14, h: 7, rot: -0.3, name: "MIDWAY CAFE" });
  for (let k = 0; k < 40 && spots.length < 14; k++) { const x = (R() - 0.5) * 760, z = 1560 + R() * 230; if (W.buildings.some(b => Math.hypot(b.x - x, b.z - z) < b.r + 16)) continue; if (groomAt(x, z) > 0 || !clearOf(x, z, 8)) continue; spots.push(1);
    W.buildings.push({ x, z, r: 8, kind: "chalet", w: 9 + R() * 5, d: 8 + R() * 4, h: 5 + R() * 2, rot: (R() - 0.5) * 0.6, col: ["#a8553a", "#7a4a2e", "#c26a3f", "#8a5a3c"][R() * 4 | 0] }); }
  for (const b of W.buildings) { flattenPad(b.x, b.z, b.r * 0.9, Hb(b.x, b.z)); b.y = Hb(b.x, b.z); addObs({ x: b.x, z: b.z, r: b.r * 0.75, h: b.h + 4, kind: "building" }); }
}
function buildLifts() {
  for (const l of LIFTS) {
    const [ax, az] = l.a, [bx, bz] = l.b, L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, n = Math.max(2, Math.round(L / 110));
    l.dx = dx; l.dz = dz; l.len = L; l.towers = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, g = Hb(x, z); l.towers.push({ x, z, g, y: g + (i === 0 || i === n ? 7 : 12) }); if (i > 0 && i < n) addObs({ x, z, r: 0.9, h: 14, kind: "tower" }); }
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < n; i++) { const A = l.towers[i], B = l.towers[i + 1]; let need = 0;
      for (let k = 1; k < 24; k++) { const t = k / 24, x = lerp(A.x, B.x, t), z = lerp(A.z, B.z, t), cy = lerp(A.y, B.y, t) - 2.5 - 0.6 * Math.sin(t * Math.PI); need = Math.max(need, Hb(x, z) + 4 - cy); }
      if (need > 0) { A.y += need; B.y += need; } }
    // the chair path (cable on the uphill side) with cumulative lengths
    l.path = l.towers.map(t => ({ x: t.x - dz * 2.4, z: t.z + dx * 2.4, y: t.y - 0.3 })); let acc = 0; l.path.forEach((p, i) => { if (i) acc += Math.hypot(p.x - l.path[i - 1].x, p.y - l.path[i - 1].y, p.z - l.path[i - 1].z); p.d = acc; }); l.plen = acc;
    W.stations.push({ lift: l, end: "a", x: ax, z: az, name: l.name + " (bottom)" }, { lift: l, end: "b", x: bx, z: bz, name: l.name + " (top)" });
    addObs({ x: ax - dx * 3, z: az - dz * 3, r: 1.2, h: 9, kind: "tower" }); addObs({ x: bx + dx * 3, z: bz + dz * 3, r: 1.2, h: 9, kind: "tower" });
  }
}
const trailNamed = n => W.trails.find(t => t.name === n);
function buildPark() {
  const t = trailNamed("Park Run"), R = rng(SEED + 9), n = t.pts.length, P = s => t.pts[clamp(Math.round(s / 4), 0, n - 1)];
  W.park = t;
  const sec = t.len / 4;   // jump line, rail garden, halfpipe, the big one
  // jump line: three lanes of tabletops, small / medium / large
  for (let s = 70; s < sec * 1.25; s += 62) { const p = P(s), rx = -p.dz, rz = p.dx;
    [[-9, 2.4], [0, 3.6], [9, 4.8]].forEach(([o, H]) => { const k = addKick(p.x + rx * o, p.z + rz * o, p.dx, p.dz, 10 + H * 2, H + R() * 0.4, 7, { table: true }); if (H > 3) W.ringSpots = (W.ringSpots || []).concat([k]); }); }
  // rail garden
  for (let s = sec * 1.3; s < sec * 2.1; s += 44) { const a = P(s), b = P(s + 30); for (const [o, box] of [[-10, false], [-3, true], [5, false], [12, false]]) { if (R() < 0.25) continue; const rx = -a.dz, rz = a.dx; addRail(a.x + rx * o, a.z + rz * o, b.x + rx * o, b.z + rz * o, box ? { box: true, hgt: 0.5 } : {}); } }
  // the halfpipe: a straight run between two centreline points
  const a = P(sec * 2.2), b = P(sec * 3.25); W.pipe = addPipe(a.x, a.z, b.x, b.z, 16);
  // the big one
  { const p = P(sec * 3.45); W.bigKick = addKick(p.x, p.z, p.dx, p.dz, 26, 6.5, 22, { mega: true, table: true }); }
}
function buildHits() {   // natural kickers and the odd rail down the other trails
  const R = rng(SEED + 21);
  for (const t of W.trails) { if (t.diff === "park") continue;
    for (let s = 120 + R() * 100; s < t.len - 120; s += 150 + R() * 160) { const p = trailPoint(t, s), rx = -p.dz, rz = p.dx, o = (R() - 0.5) * (t.W - 6) * 1.4;
      if (R() < 0.72) addKick(p.x + rx * o, p.z + rz * o, p.dx, p.dz, 12 + R() * 8, 2.2 + R() * (t.diff === "black" ? 3 : 2), 6 + R() * 5);
      else { const b = trailPoint(t, s + 34); addRail(p.x + rx * o, p.z + rz * o, b.x + rx * o, b.z + rz * o); } } }
}
function scatterRocks() {
  const R = rng(SEED + 31);
  for (let k = 0; k < 900; k++) { const x = (R() - 0.5) * 3600, z = -1500 + R() * 3000, o = cellOf(x, z); if (GR[o] > 0 || TID[o] >= 0 || !clearOf(x, z, 3)) continue; if (FOR[o] < 60 && R() < 0.5) continue; addObs({ x, z, r: 1.3, h: 1.6, kind: "rock", sc: 0.7 + R() * 0.9 }); }
}
function hideFlakes() {   // 40 snowflakes: over park kickers, deep in the trees, on the ridges, off the cliffs
  const R = rng(SEED + 41), F = W.flakes, ok = (x, z) => F.every(f => Math.hypot(f.x - x, f.z - z) > 90);
  for (const k of (W.ringSpots || []).filter((_, i) => i % 4 === 1).slice(0, 4)) { const lip = { x: k.x + k.dx * (k.L - 0.05), z: k.z + k.dz * (k.L - 0.05) }; const a = apex(lip.x, lip.z, k.dx, k.dz, 20, 20 * (2 * k.H / k.L) - 5); F.push({ x: a.x, z: a.z, y: a.y + 0.2, where: "park air" }); }
  for (let tries = 0; F.length < 40 && tries < 20000; tries++) {
    const x = (R() - 0.5) * 3300, z = -1450 + R() * 2900; if (!ok(x, z)) continue; const o = cellOf(x, z), kind = F.length % 3;
    if (kind === 0 && !(FOR[o] > 150 && GR[o] === 0)) continue;                              // deep in a forest
    if (kind === 1 && !(TID[o] < 0 && HM[o] > 420)) continue;                                 // somewhere wild up high
    if (kind === 2 && !(GR[o] > 0 && R() < 0.3)) continue;                                    // just off a trail
    if (!clearOf(x, z, 2)) continue;
    let tooClose = false; treesIn(x - 3, z - 3, x + 3, z + 3, () => { tooClose = true; }); if (tooClose) continue;
    F.push({ x, z, y: Hb(x, z) + 1.3, where: ["forest", "backcountry", "trailside"][kind] });
  }
  F.forEach((f, i) => { f.id = i; f.got = false; });
}
// challenge riders wait at the top of their run
function makeChallenges() {
  const C = W.challenges, add = (kind, trail, rival, opts) => { const t = trailNamed(trail), p = t.pts[4]; C.push({ id: C.length, kind, trail: t, rival, x: p.x + -p.dz * (t.W - 4), z: p.z + p.dx * (t.W - 4), ...opts }); };
  add("race", "Lazy Daisy", "bao", { title: "Race Bao down Lazy Daisy", skill: -0.6 });
  add("gates", "Avalanche Alley", "pip", { title: "Slalom down Avalanche Alley", gates: 16 });
  add("race", "Summit Run", "mac", { title: "Race Mac down Summit Run", skill: 0.4 });
  add("race", "The Couloir", "zoe", { title: "Race Zoe down The Couloir", skill: 1.1 });
  add("tricks", "Park Run", "elise", { title: "Score 15,000 in the park", target: 15000 });
  add("air", "Park Run", "tabby", { title: "Land a 720 in the park", test: s => s.halves >= 4 });
  add("gates", "Ridge Line", "rio", { title: "Slalom along Ridge Line", gates: 18 });
  add("race", "West Bowl", "bao", { title: "Race Bao down West Bowl", skill: 1.4 });
  add("tricks", "Eastern Glide", "pip", { title: "Score 8,000 down Eastern Glide", target: 8000 });
  add("air", "Park Run", "zoe", { title: "Land a flip off the Big One", test: (s, k) => s.flips >= 1 && k === W.bigKick });
  add("gates", "Back Road", "elise", { title: "Slalom down Back Road", gates: 14 });
  add("tricks", "Home Stretch", "mac", { title: "Score 5,000 down Home Stretch", target: 5000 });
  add("avalanche", "The Couloir", "pip", { title: "Outrun an avalanche down The Couloir" });
  add("avalanche", "West Bowl", "tabby", { title: "Outrun an avalanche down West Bowl" });
}
