"use strict";
// ---------- helpers ----------
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = t => t * t * (3 - 2 * t);
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const fmt$ = v => (v < 0 ? "-$" : "$") + (Math.abs(v) >= 1e6 ? (Math.abs(v) / 1e6).toFixed(2) + "M" : Math.abs(v) >= 1e4 ? Math.round(Math.abs(v) / 1e3) + "k" : Math.round(Math.abs(v)).toLocaleString());
const fmtM = m => m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.round(m) + " m";

// ---------- the mountain ----------
// 2.4 km x 1.8 km of terrain; north (y = 0) is the summit ridge, south is the valley floor where the base village sits
const MW = 2400, MH = 1800, CS = 12, GW = MW / CS + 1, GH = MH / CS + 1, TS = 2, TW = MW / TS, TH = MH / TS;
const BASE_ALT = 1150, BASE = { x: 1200, y: 1655 };
let SEED = 1, HG = null, FOR = null;
function hash2(i, j, s) { let h = (i * 374761393 + j * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  return lerp(lerp(hash2(i, j, s), hash2(i + 1, j, s), u), lerp(hash2(i, j + 1, s), hash2(i + 1, j + 1, s), u), v);
}
function fbm(x, y, s, o = 5) { let a = 0, amp = 0.5, f = 1, n = 0; for (let k = 0; k < o; k++) { a += amp * vnoise(x * f, y * f, s + k * 17); n += amp; amp *= 0.5; f *= 2.03; } return a / n; }

function genTerrain(seed) {
  SEED = seed; HG = new Float32Array(GW * GH); FOR = new Float32Array(GW * GH);
  const s = (seed * 7919) % 100000;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = i * CS, y = j * CS, n = y / MH, t = clamp((0.88 - n) / 0.84, 0, 1), prof = Math.pow(t, 1.6);   // gentle at the bottom, steeper up top
    const r = fbm(x / 850, y / 850, s, 4), g = Math.abs(fbm(x / 420 + fbm(x / 700, y / 700, s + 60, 2) * 1.5, y / 820, s + 50, 4) - 0.5) * 2, wob = fbm(x / 1100, 3.3, s + 90, 3);
    let h = BASE_ALT + prof * 640 * (0.7 + 0.6 * r) * (0.8 + 0.4 * wob);
    h -= Math.pow(1 - g, 3) * 75 * smooth(t);                       // gullies running down the fall line
    h += (fbm(x / 150, y / 150, s + 130, 3) - 0.5) * 36 * t * t;      // rolls, knolls and the odd cliff band up high
    h += (fbm(x / 420, y / 420, s + 170, 3) - 0.5) * 18;              // the valley floor isn't quite flat
    const dv = Math.hypot((x - BASE.x) / 300, (y - BASE.y) / 160); if (dv < 1) h = lerp(BASE_ALT + 2, h, smooth(dv));   // a flat spot for the village
    HG[j * GW + i] = h;
  }
  const tmp = HG.slice();
  for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const k = j * GW + i; HG[k] = (tmp[k] * 4 + tmp[k - 1] + tmp[k + 1] + tmp[k - GW] + tmp[k + GW]) / 8; }
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = i * CS, y = j * CS, k = j * GW + i, alt = HG[k], tl = BASE_ALT + 560 + (fbm(x / 500, y / 500, s + 210, 3) - 0.5) * 220;
    let d = smooth(clamp((fbm(x / 260, y / 260, s + 250, 4) - 0.46) / 0.16, 0, 1)) * clamp((tl - alt) / 140, 0, 1);
    d *= clamp((Math.hypot(x - BASE.x, (y - BASE.y) * 1.4) - 230) / 160, 0, 1);
    if (slopeAt(x, y) > 0.95) d *= 0.3;
    FOR[k] = d;
  }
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

// ---------- painting the map ----------
// per-pixel shading is worked out once; the snow colouring is repainted each night as the snowpack changes
const terrC = document.createElement("canvas"), treeC = document.createElement("canvas");
terrC.width = treeC.width = TW; terrC.height = treeC.height = TH;
let PX_ALT, PX_SH, PX_SL, PX_CT, CLR;   // CLR: 4 m clearing mask (trails, lifts and buildings cut the trees)
const CW = MW / 4, CHh = MH / 4;
function prepTerrain() {
  PX_ALT = new Float32Array(TW * TH); PX_SH = new Float32Array(TW * TH); PX_SL = new Float32Array(TW * TH); PX_CT = new Uint8Array(TW * TH); CLR = new Uint8Array(CW * CHh);
  // low winter sun from the south-west (the mountain faces south); relief exaggerated so ridges and gullies read
  const ll = Math.hypot(0.55, 0.45, 0.7), lx = -0.55 / ll, ly = 0.45 / ll, lz = 0.7 / ll, ex = 1.8;
  for (let py = 0; py < TH; py++) for (let px = 0; px < TW; px++) {
    const x = px * TS + 1, y = py * TS + 1, k = py * TW + px, h = H(x, y), hx = (H(x + 3, y) - H(x - 3, y)) / 6, hy = (H(x, y + 3) - H(x, y - 3)) / 6, nl = 1 / Math.hypot(hx * ex, hy * ex, 1);
    const grain = (hash2(px, py, 77) - 0.5) * 0.05;
    PX_ALT[k] = h; PX_SL[k] = Math.hypot(hx, hy); PX_SH[k] = Math.max(0, (-hx * ex * lx - hy * ex * ly + lz) * nl) / lz * 0.92 + grain;
  }
  for (let py = 0; py < TH - 1; py++) for (let px = 0; px < TW - 1; px++) {
    const k = py * TW + px, a = PX_ALT[k], c = Math.floor(a / 50);
    if (c !== Math.floor(PX_ALT[k + 1] / 50) || c !== Math.floor(PX_ALT[k + TW] / 50)) PX_CT[k] = Math.floor(Math.max(a, PX_ALT[k + 1], PX_ALT[k + TW]) / 50) % 5 === 0 ? 2 : 1;
  }
}
function paintTerrain(snowAt) {
  const x = terrC.getContext("2d"), img = x.createImageData(TW, TH), d = img.data, lut = new Float32Array(400);
  for (let a = 0; a < 400; a++) lut[a] = snowAt(1000 + a * 8);
  for (let k = 0; k < TW * TH; k++) {
    const alt = PX_ALT[k], sh = PX_SH[k], sl = PX_SL[k], dep = lut[clamp(((alt - 1000) / 8) | 0, 0, 399)];
    let sf = clamp((dep - 4) / 26, 0, 1); const rock = smooth(clamp((sl - 0.85) / 0.3, 0, 1)); sf *= 1 - rock * 0.7;
    const t = clamp((sh - 0.45) / 0.75, 0, 1.25);
    // snow: blue in the shade, warm white in the sun
    let r = lerp(132, 250, Math.min(1, t)) + (t > 1 ? (t - 1) * 20 : 0), g = lerp(156, 250, Math.min(1, t)), b = lerp(204, 254, Math.min(1, t)) - (t > 1 ? (t - 1) * 30 : 0);
    // bare ground: dead grass low down, scree and rock up high
    const gr = lerp(108, 122, rock) * (0.55 + 0.5 * t), gg = lerp(112, 118, rock) * (0.55 + 0.5 * t), gb = lerp(80, 122, rock) * (0.55 + 0.5 * t);
    r = lerp(gr, r, sf); g = lerp(gg, g, sf); b = lerp(gb, b, sf);
    const c = PX_CT[k] === 2 ? 0.84 : PX_CT[k] === 1 ? 0.93 : 1;
    d[k * 4] = r * c; d[k * 4 + 1] = g * c; d[k * 4 + 2] = b * c; d[k * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
}
function stampClear(x, y, r) { const r4 = Math.ceil(r / 4); const ci = Math.round(x / 4), cj = Math.round(y / 4); for (let j = cj - r4; j <= cj + r4; j++) for (let i = ci - r4; i <= ci + r4; i++) if (i >= 0 && j >= 0 && i < CW && j < CHh && (i - ci) ** 2 + (j - cj) ** 2 <= r4 * r4) CLR[j * CW + i] = 1; }
const cleared = (x, y) => { const i = Math.round(x / 4), j = Math.round(y / 4); return i >= 0 && j >= 0 && i < CW && j < CHh && CLR[j * CW + i] === 1; };
const treeSpr = (() => { const c = document.createElement("canvas"); c.width = c.height = 12; const x = c.getContext("2d");
  x.fillStyle = "rgba(40,60,90,0.28)"; x.beginPath(); x.ellipse(7.5, 7.5, 4, 3, 0, 0, 7); x.fill();
  x.fillStyle = "#24503f"; x.beginPath(); x.arc(5.5, 5.5, 3.6, 0, 7); x.fill();
  x.fillStyle = "#3c7058"; x.beginPath(); x.arc(4.8, 4.6, 2.2, 0, 7); x.fill();
  x.fillStyle = "rgba(240,246,255,0.85)"; x.beginPath(); x.arc(4.3, 4.1, 1.1, 0, 7); x.fill(); return c; })();
function paintTrees() {
  const x = treeC.getContext("2d"); x.clearRect(0, 0, TW, TH);
  for (let y = 3; y < MH; y += 6) for (let xx = 3; xx < MW; xx += 6) {
    const h1 = hash2(xx, y, SEED + 3), h2 = hash2(xx, y, SEED + 5), wx = xx + (h1 - 0.5) * 5, wy = y + (h2 - 0.5) * 5;
    if (hash2(xx, y, SEED + 9) > forestAt(wx, wy) * 0.8 || cleared(wx, wy)) continue;
    const s = 0.32 + hash2(xx, y, SEED + 11) * 0.16; x.drawImage(treeSpr, wx / TS - 5.5 * s, wy / TS - 5.5 * s, 12 * s, 12 * s);
  }
}
// how much forest a path cuts through (for clearing costs)
function forestAlong(pts) { let f = 0; for (let i = 0; i < pts.length; i += 2) if (!cleared(pts[i].x, pts[i].y)) f += forestAt(pts[i].x, pts[i].y); return f * 2 * 5; }
