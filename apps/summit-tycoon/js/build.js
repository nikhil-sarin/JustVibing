"use strict";
// ---------- smarter building ----------
// Auto-routed trails: A* over the height grid finds a line that stays within a difficulty's pitch,
// traversing and switchbacking across steep faces where it has to. Lifts get a sensible top automatically.

const ROUTE_LIM = [0.19, 0.36, 0.58, 0.95];   // per-step pitch each difficulty aims to stay under (a little inside the rating limits)
const NB16 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].map(([i, j]) => [i, j, Math.hypot(i, j) * CS]);
let ROUTE_G = null, ROUTE_P = null, ROUTE_S = null;

function astar(a, b, lim) {
  const N = GW * GH; if (!ROUTE_G || ROUTE_G.length !== N) { ROUTE_G = new Float32Array(N); ROUTE_P = new Int32Array(N); ROUTE_S = new Uint8Array(N); }
  const g = ROUTE_G, par = ROUTE_P, st = ROUTE_S; g.fill(Infinity); st.fill(0);
  const idx = (x, y) => clamp(Math.round(y / CS), 0, GH - 1) * GW + clamp(Math.round(x / CS), 0, GW - 1);
  const s = idx(a.x, a.y), e = idx(b.x, b.y), ei = e % GW, ej = (e / GW) | 0;
  // binary heap of [f, node]
  const hf = [], hn = [];
  const push = (f, n) => { let i = hf.length; hf.push(f); hn.push(n); while (i) { const p = (i - 1) >> 1; if (hf[p] <= f) break; hf[i] = hf[p]; hn[i] = hn[p]; i = p; } hf[i] = f; hn[i] = n; };
  const pop = () => { const n = hn[0], lf = hf.pop(), ln = hn.pop(); if (hf.length) { let i = 0; const L = hf.length; for (;;) { let c = 2 * i + 1; if (c >= L) break; if (c + 1 < L && hf[c + 1] < hf[c]) c++; if (hf[c] >= lf) break; hf[i] = hf[c]; hn[i] = hn[c]; i = c; } hf[i] = lf; hn[i] = ln; } return n; };
  const hEst = n => Math.hypot(n % GW - ei, ((n / GW) | 0) - ej) * CS;
  g[s] = 0; par[s] = -1; push(hEst(s), s); let it = 0;
  while (hf.length && it++ < 600000) {
    const n = pop(); if (st[n]) continue; st[n] = 1; if (n === e) break;
    const ni = n % GW, nj = (n / GW) | 0, h0 = HG[n];
    for (const [di, dj, d] of NB16) {
      const i = ni + di, j = nj + dj; if (i < 1 || j < 1 || i >= GW - 1 || j >= GH - 1) continue;
      const m = j * GW + i; if (st[m]) continue;
      const gr = (h0 - HG[m]) / d; let c = d;
      if (gr < 0) c += d * (2.5 + 70 * -gr);                         // climbing: skiers have to skate
      else if (gr < 0.035) c += d * 0.5 * (0.035 - gr) / 0.035;       // flat: slow but fine
      if (gr > lim) c += d * (3 + 160 * (gr - lim));                   // steeper than this level allows
      const sl = Math.abs(HG[m + 1] - HG[m - 1]) + Math.abs(HG[m + GW] - HG[m - GW]); if (sl > 2.4 * CS) c += d * 30;   // cliffs
      c += d * FOR[m] * 0.35;                                            // clearing trees costs a little
      if (CLR && CLR[Math.round(j * CS / 4) * CW + Math.round(i * CS / 4)]) c -= d * 0.15;   // reuse existing corridors
      const ng = g[n] + c; if (ng < g[m]) { g[m] = ng; par[m] = n; push(ng + hEst(m), m); }
    }
  }
  if (!st[e]) return null;
  const out = []; for (let n = e; n !== -1; n = par[n]) out.push({ x: (n % GW) * CS, y: ((n / GW) | 0) * CS });
  out.reverse(); out[0] = { x: a.x, y: a.y }; out[out.length - 1] = { x: b.x, y: b.y }; return out;
}
// route from a through optional waypoints to b at a difficulty; returns raw points for addTrail/trailStats
// smoothing cuts switchback corners, so if the finished line rates harder than asked, route again more gently
function routeTrail(a, b, diff, via = []) {
  const stops = [a, ...via, b]; let lim = ROUTE_LIM[diff], best = null;
  for (let tries = 0; tries < 3; tries++) {
    let pts = [];
    for (let k = 0; k + 1 < stops.length; k++) { const seg = astar(stops[k], stops[k + 1], lim); if (!seg) return best; pts = pts.concat(k ? seg.slice(1) : seg); }
    best = pts; if (diff === 3 || trailStats(pts).diff <= diff) break; lim *= 0.78;
  }
  return best;
}

// a sensible top for a new lift: as much vertical as possible within the lift's limits
const LIFT_LEN = { carpet: 130, tbar: 600, double: 950, quad: 1400, gondola: 2300 };
function autoLiftTop(type, a) {
  let best = null, bs = -1e9;
  for (let k = 0; k < 360; k += 6) {
    const ang = k * Math.PI / 180;
    for (const f of [1, 0.8, 0.6, 0.45]) {
      const L = LIFT_LEN[type] * f, b = { x: clamp(a.x + Math.sin(ang) * L, 20, MW - 20), y: clamp(a.y - Math.cos(ang) * L, 20, MH - 20) }, s = liftStats(type, a, b);
      if (s.err) continue; const score = s.rise - Math.abs(f - 1) * 30; if (score > bs) { bs = score; best = b; } break;
    }
  }
  return best || { x: a.x, y: Math.max(20, a.y - LIFT_LEN[type] * 0.5) };
}
// a good spot for the first lift's bottom: just up the hill from the lodge
function firstLiftBottom() { const lo = lodge(); return { x: lo.x + 10, y: lo.y - 70 }; }

// ---------- undo ----------
// the most recent build can be undone for a full refund while it is still under construction (or within an hour)
function noteBuild(o) { G.undo = { id: o.id, kind: o.kind, at: G.day * 1440 + G.min }; }
function undoable() {
  const u = G.undo; if (!u) return null; const list = u.kind === "lift" ? G.lifts : u.kind === "trail" ? G.trails : G.blds, o = list.find(q => q.id === u.id);
  if (!o) return null; return o.build > 0 || G.day * 1440 + G.min - u.at < 60 ? o : null;
}
function undoLast() {
  const o = undoable(); if (!o) return false;
  for (const g of guests) if ((g.lift === o || g.trail === o || g.bld === o) && g.st !== "gone") rescue(g, "");
  const list = o.kind === "lift" ? G.lifts : o.kind === "trail" ? G.trails : G.blds; list.splice(list.indexOf(o), 1);
  spend(-(o.spent || 0), "construction"); G.undo = null; onBuilt(); return o;
}
