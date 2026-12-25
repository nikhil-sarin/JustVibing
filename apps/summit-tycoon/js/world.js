"use strict";
// ---------- helpers ----------
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = t => t * t * (3 - 2 * t);
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const fmt$ = v => (v < 0 ? "-$" : "$") + (Math.abs(v) >= 1e6 ? (Math.abs(v) / 1e6).toFixed(2) + "M" : Math.abs(v) >= 1e4 ? Math.round(Math.abs(v) / 1e3) + "k" : Math.round(Math.abs(v)).toLocaleString());
const fmtM = m => m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.round(m) + " m";

// ---------- the mountain ----------
// 2.4 km x 1.8 km of terrain; north (y = 0) is the summit ridge, south is the valley floor where the base village sits
// 4 km x 3 km of terrain on a 10 m grid
const MW = 4000, MH = 3000, CS = 10, GW = MW / CS + 1, GH = MH / CS + 1;
const BASE_ALT = 1150, BASE = { x: 2000, y: 2850 };
let SEED = 1, HG = null, FOR = null;
function hash2(i, j, s) { let h = (i * 374761393 + j * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  return lerp(lerp(hash2(i, j, s), hash2(i + 1, j, s), u), lerp(hash2(i, j + 1, s), hash2(i + 1, j + 1, s), u), v);
}
function fbm(x, y, s, o = 5) { let a = 0, amp = 0.5, f = 1, n = 0; for (let k = 0; k < o; k++) { a += amp * vnoise(x * f, y * f, s + k * 17); n += amp; amp *= 0.5; f *= 2.03; } return a / n; }

// the raw height formula works anywhere, so the same mountains carry on past the edge of the buildable map
let NS = 0;
function rawH(x, y) {
  const s = NS, n = y / MH, t = clamp((0.88 - n) / 0.84, 0, 1.25), prof = Math.pow(t, 1.6);   // gentle at the bottom, steeper up top
  const r = fbm(x / 1100, y / 1100, s, 4), g = Math.abs(fbm(x / 520 + fbm(x / 900, y / 900, s + 60, 2) * 1.5, y / 1000, s + 50, 4) - 0.5) * 2, wob = fbm(x / 1500, 3.3, s + 90, 3);
  let h = BASE_ALT + prof * 1050 * (0.7 + 0.6 * r) * (0.8 + 0.4 * wob);
  h -= Math.pow(1 - g, 3) * 95 * smooth(Math.min(1, t));          // gullies running down the fall line
  h += (fbm(x / 170, y / 170, s + 130, 3) - 0.5) * 40 * t * t;     // rolls, knolls and the odd cliff band up high
  h += (fbm(x / 420, y / 420, s + 170, 3) - 0.5) * 18;             // the valley floor isn't quite flat
  const dv = Math.hypot((x - BASE.x) / 300, (y - BASE.y) / 110); if (dv < 1) h = lerp(BASE_ALT + 2, h, smooth(dv));   // a flat spot for the village
  return h;
}
function rawForest(x, y, alt) {
  const s = NS, tl = BASE_ALT + 700 + (fbm(x / 500, y / 500, s + 210, 3) - 0.5) * 260;
  let d = smooth(clamp((fbm(x / 300, y / 300, s + 250, 4) - 0.46) / 0.16, 0, 1)) * clamp((tl - alt) / 140, 0, 1);
  return d * clamp((Math.hypot(x - BASE.x, (y - BASE.y) * 1.4) - 260) / 160, 0, 1);
}
function genTerrain(seed) {
  SEED = seed; NS = (seed * 7919) % 100000; HG = new Float32Array(GW * GH); FOR = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) HG[j * GW + i] = rawH(i * CS, j * CS);
  const tmp = HG.slice();
  for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const k = j * GW + i; HG[k] = (tmp[k] * 4 + tmp[k - 1] + tmp[k + 1] + tmp[k - GW] + tmp[k + GW]) / 8; }
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = i * CS, y = j * CS, k = j * GW + i; let d = rawForest(x, y, HG[k]); if (slopeAt(x, y) > 0.95) d *= 0.3; FOR[k] = d; }
}
function H(x, y) {
  const fx = clamp(x / CS, 0, GW - 1.001), fy = clamp(y / CS, 0, GH - 1.001), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * GW + i;
  return lerp(lerp(HG[k], HG[k + 1], u), lerp(HG[k + GW], HG[k + GW + 1], u), v);
}
function slopeAt(x, y) { const e = 6; return Math.hypot(H(x + e, y) - H(x - e, y), H(x, y + e) - H(x, y - e)) / (2 * e); }
function forestAt(x, y) {
  const fx = clamp(x / CS, 0, GW - 1.001), fy = clamp(y / CS, 0, GH - 1.001), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * GW + i;
  return lerp(lerp(FOR[k], FOR[k + 1], u), lerp(FOR[k + GW], FOR[k + GW + 1], u), v);
}
const inMap = (x, y) => x >= 0 && y >= 0 && x <= MW && y <= MH;

// ---------- polylines ----------
function resample(pts, step = 5) {
  if (pts.length < 2) return pts.slice();
  const out = [{ x: pts[0].x, y: pts[0].y }]; let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    let ax = pts[i - 1].x, ay = pts[i - 1].y; const bx = pts[i].x, by = pts[i].y; let seg = Math.hypot(bx - ax, by - ay);
    while (acc + seg >= step) { const t = (step - acc) / seg; ax += (bx - ax) * t; ay += (by - ay) * t; out.push({ x: ax, y: ay }); seg = Math.hypot(bx - ax, by - ay); acc = 0; }
    acc += seg;
  }
  const L = pts[pts.length - 1], o = out[out.length - 1]; if (Math.hypot(L.x - o.x, L.y - o.y) > step * 0.3) out.push({ x: L.x, y: L.y });
  return out;
}
function smoothPts(pts, n = 2) { let p = pts; for (let k = 0; k < n; k++) p = p.map((q, i) => i === 0 || i === p.length - 1 ? q : { x: (p[i - 1].x + q.x * 2 + p[i + 1].x) / 4, y: (p[i - 1].y + q.y * 2 + p[i + 1].y) / 4 }); return p; }
function cumLen(pts) { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)); return c; }
function nearestOn(pts, cum, x, y) {
  let best = { d: 1e9, s: 0, i: 0 };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / L2, 0, 1);
    const d = Math.hypot(a.x + dx * t - x, a.y + dy * t - y); if (d < best.d) best = { d, s: cum[i - 1] + t * (cum[i] - cum[i - 1]), i };
  }
  return best;
}
function posAt(pts, cum, s, out = {}) {
  let lo = 0, hi = cum.length - 1; s = clamp(s, 0, cum[hi]);
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const t = (s - cum[lo]) / ((cum[hi] - cum[lo]) || 1), a = pts[lo], b = pts[hi];
  out.x = a.x + (b.x - a.x) * t; out.y = a.y + (b.y - a.y) * t; out.dx = (b.x - a.x) / ((cum[hi] - cum[lo]) || 1); out.dy = (b.y - a.y) / ((cum[hi] - cum[lo]) || 1); return out;
}
function segDist(px, py, a, b) { const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1, t = clamp(((px - a.x) * dx + (py - a.y) * dy) / L2, 0, 1); return Math.hypot(a.x + dx * t - px, a.y + dy * t - py); }

// ---------- tree clearing ----------
// a 4 m mask of everything cut out of the forest by trails, lift lines and buildings
const CW = MW / 4, CHh = MH / 4; let CLR = null;
function prepTerrain() { CLR = new Uint8Array(CW * CHh); }
function paintTerrain() { if (typeof R3 !== "undefined") R3.snow(); }
function paintTrees() { if (typeof R3 !== "undefined") R3.trees(); }
function stampClear(x, y, r) { const r4 = Math.ceil(r / 4); const ci = Math.round(x / 4), cj = Math.round(y / 4); for (let j = cj - r4; j <= cj + r4; j++) for (let i = ci - r4; i <= ci + r4; i++) if (i >= 0 && j >= 0 && i < CW && j < CHh && (i - ci) ** 2 + (j - cj) ** 2 <= r4 * r4) CLR[j * CW + i] = 1; }
const cleared = (x, y) => { const i = Math.round(x / 4), j = Math.round(y / 4); return i >= 0 && j >= 0 && i < CW && j < CHh && CLR[j * CW + i] === 1; };
// how much forest a path cuts through (for clearing costs)
function forestAlong(pts) { let f = 0; for (let i = 0; i < pts.length; i += 2) if (!cleared(pts[i].x, pts[i].y)) f += forestAt(pts[i].x, pts[i].y); return f * 2 * 5; }
