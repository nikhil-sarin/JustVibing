// Shared engine bits carried over from Powder Rush: helpers, riders, boards, audio, sky, textures, rider rig, particles, trick scoring.

const $ = id => document.getElementById(id);
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const wrapPi = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SET = Object.assign({ qual: "fast", sound: true, music: true, char: "rio", board: "classic", tod: "cycle" }, store.get("pp-settings", {})), saveSet = () => store.set("pp-settings", SET);
const CHAR = () => ROSTER.find(c => c.id === SET.char) || ROSTER[0];
const isTouch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window; if (isTouch) document.body.classList.add("touch");

let AC = null, noiseBuf = null, wind = null;
function ac() { if (!SET.sound) return null; if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (AC.state === "suspended") AC.resume(); return AC; }
function noise(a) { if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noiseBuf; }
function tone(f, dur, type = "sine", vol = 0.12, slide = 0, delay = 0) { const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + delay; o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur); }
function burst(dur, vol, lp = 1200, delay = 0) { const a = ac(); if (!a) return; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + delay; s.buffer = noise(a); f.type = "lowpass"; f.frequency.value = lp; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + dur); }
const SND = {
  beep: () => tone(660, 0.15, "square", 0.08), go: () => tone(1320, 0.45, "square", 0.08),
  land: hard => burst(0.2, hard ? 0.5 : 0.3, 500), crash: () => { burst(0.6, 0.5, 900); tone(300, 0.4, "sawtooth", 0.08, -200); },
  trick: n => { for (let i = 0; i < Math.min(5, n + 1); i++) tone(660 * Math.pow(1.26, i), 0.16, "triangle", 0.08, 0, i * 0.06); },
  perfect: () => { tone(1046, 0.12, "triangle", 0.09); tone(1568, 0.25, "triangle", 0.09, 0, 0.08); },
  ring: () => { tone(1318, 0.2, "sine", 0.1); tone(1760, 0.3, "sine", 0.08, 0, 0.06); },
  boost: () => { burst(0.5, 0.3, 3500); tone(180, 0.4, "sawtooth", 0.05, 600); }, jump: () => tone(280, 0.1, "sine", 0.08, 220),
  grind: () => tone(1700 + Math.random() * 300, 0.05, "square", 0.022),
  tricky: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, "square", 0.07, 0, i * 0.08)),
  finish: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, "triangle", 0.1, 0, i * 0.12)),
};
// ---------- music: a little 126 bpm loop, with an arpeggio on top while you're TRICKY ----------
let mus = null;
const NOTE = n => 55 * Math.pow(2, n / 12), PROG = [[12, 0], [8, 1], [15, 1], [10, 1]];   // Am F C G (semitones above A1, major?)
function musicStart() { const a = ac(); if (!a || mus) return; const g = a.createGain(); g.gain.value = 0; g.connect(a.destination); mus = { g, next: a.currentTime + 0.1, step: 0 }; }
function musicTick() {
  if (!mus || !AC) return; const on = SET.music && SET.sound && (state === "play" || state === "lift");
  mus.g.gain.setTargetAtTime(on ? 0.3 : 0, AC.currentTime, 0.25);
  if (mus.next < AC.currentTime) mus.next = AC.currentTime + 0.05;
  if (!on) return;
  while (mus.next < AC.currentTime + 0.15) { playStep(mus.step, mus.next); mus.next += 60 / 126 / 4; mus.step++; }
}
function playStep(n, t) {
  const a = AC, out = mus.g, s = n % 16, [root, maj] = PROG[(n >> 4) % 4], tr = P && P.tricky > 0;
  const env = (node, v, d) => { const g = a.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); node.connect(g).connect(out); };
  const osc = (type, f, v, d, filt) => { const o = a.createOscillator(); o.type = type; o.frequency.value = f; let node = o; if (filt) { const fl = a.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = filt; fl.Q.value = 5; o.connect(fl); node = fl; } env(node, v, d); o.start(t); o.stop(t + d + 0.02); };
  if (s % 4 === 0) { const o = a.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); env(o, 0.9, 0.28); o.start(t); o.stop(t + 0.3); }
  if (state === "count") return;
  const nz = (hp, v, d) => { const b = a.createBufferSource(), f = a.createBiquadFilter(); b.buffer = noise(a); f.type = "highpass"; f.frequency.value = hp; b.connect(f); env(f, v, d); b.start(t, Math.random()); b.stop(t + d + 0.02); };
  if (s === 4 || s === 12) nz(1200, 0.32, 0.14);
  if (s % 4 === 2) nz(7000, 0.1, 0.06); else if (tr || s % 2) nz(8000, 0.045, 0.03);
  if ([0, 3, 6, 8, 10, 11, 14].includes(s)) osc("sawtooth", NOTE(root - 12 + (s === 6 || s === 14 ? 12 : 0)), 0.22, 0.17, tr ? 1500 : 700);
  if (s === 0) for (const iv of [0, maj ? 4 : 3, 7]) osc("triangle", NOTE(root + 12 + iv), 0.035, 1.8);
  if (tr) osc("square", NOTE(root + 12 + [0, maj ? 4 : 3, 7, 12][s % 4] + (s >= 8 ? 12 : 0)), 0.045, 0.11, 3000);
}
// ---------- character voices ----------
function voice(c, what) {
  const a = ac(); if (!a || !c) return; const t = a.currentTime;
  if (c.kind === "cat") {   // meow: a sawtooth through a sweeping formant filter
    const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(), p = what === "crash" ? 1.3 : 1;
    o.type = "sawtooth"; o.frequency.setValueAtTime(380 * p, t); o.frequency.linearRampToValueAtTime(640 * p, t + 0.16); o.frequency.linearRampToValueAtTime(330 * p, t + 0.5);
    f.type = "bandpass"; f.Q.value = 3; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1700, t + 0.18); f.frequency.linearRampToValueAtTime(800, t + 0.5);
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.28, t + 0.05); g.gain.setValueAtTime(0.28, t + 0.3); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    o.connect(f).connect(g).connect(a.destination); o.start(t); o.stop(t + 0.6);
  } else if (c.kind === "penguin") { tone(1100, 0.09, "square", 0.05, 500); tone(1250, 0.09, "square", 0.05, 600, 0.12); }
  else if (c.kind === "panda") tone(170, 0.3, "sawtooth", 0.08, -70);
  else tone(what === "crash" ? 320 : 480, 0.22, "triangle", 0.07, what === "crash" ? -160 : 320);
}
function windStart() { const a = ac(); if (!a || wind) return; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = noise(a); s.loop = true; f.type = "bandpass"; f.Q.value = 0.6; f.frequency.value = 400; g.gain.value = 0; s.connect(f).connect(g).connect(a.destination); s.start(); wind = { f, g }; }
function windSet(kmh, air) { if (!wind || !AC) return; const t = AC.currentTime; wind.g.gain.setTargetAtTime(SET.sound && state === "play" ? Math.min(0.28, kmh / 520) * (air ? 1.5 : 1) : 0, t, 0.1); wind.f.frequency.setTargetAtTime(250 + kmh * 9, t, 0.1); }


// riders you can pick; the ones you don't pick are your rivals. `uber` names their signature UBER trick.
const ROSTER = [
  { id: "rio", name: "Rio", kind: "human", blurb: "All-rounder", jacket: "#ff3d6e", pants: "#1b2550", board: "#ffd93d", board2: "#1b2550", helm: "#ffffff", uber: "Board Twirl" },
  { id: "tabby", name: "Tabby", kind: "cat", blurb: "Nine lives", jacket: "#e8963a", pants: "#e8963a", scarf: "#17c3b2", board: "#7dffb0", board2: "#1b2550", helm: "#17c3b2", uber: "Nine Lives" },
  { id: "bao", name: "Bao", kind: "panda", blurb: "Big and chill", jacket: "#f4f4f0", pants: "#1e1e22", board: "#5fbf4a", board2: "#f4f4f0", helm: "#ff3d3d", uber: "Bamboo Copter" },
  { id: "pip", name: "Pip", kind: "penguin", blurb: "Born on ice", jacket: "#1e2330", pants: "#1e2330", board: "#48dbfb", board2: "#ff8a1a", helm: "#ff8a1a", uber: "Ice Cyclone" },
  { id: "mac", name: "Mac", kind: "human", blurb: "Speed demon", jacket: "#2fb8ff", pants: "#20304a", board: "#ff7a1a", board2: "#ffffff", helm: "#1d2b53", uber: "Whirlybird" },
  { id: "elise", name: "Elise", kind: "human", blurb: "Style queen", jacket: "#b45cff", pants: "#2e1f4a", board: "#17c3b2", board2: "#ffd93d", helm: "#ffffff", uber: "Pirouette" },
  { id: "zoe", name: "Zoe", kind: "human", blurb: "Fearless", jacket: "#ffb020", pants: "#232323", board: "#3d6bff", board2: "#ff3d6e", helm: "#ff3d6e", uber: "Tornado" },
];

const GRAB = { none: "Method", left: "Indy", right: "Melon", up: "Nosegrab", down: "Tailgrab" };

function drawBoard(id, x, w, h, c) {   // a vertical canvas: w across the board, h along it
  if (id === "flames") { x.fillStyle = "#16161f"; x.fillRect(0, 0, w, h);
    ["#ff3d1a", "#ff9a1a", "#ffe14d"].forEach((col, k) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 8; i++) { const tip = h * (0.22 + 0.13 * k + 0.12 * Math.abs(Math.sin(i * 1.7 + k))); x.lineTo(i / 8 * w, i % 2 ? tip : tip + h * 0.16); } x.lineTo(w, h); x.fill(); }); }
  else if (id === "zebra") { x.fillStyle = "#f4f4f0"; x.fillRect(0, 0, w, h); x.fillStyle = "#151515"; for (let y = 4; y < h; y += 21) { x.beginPath(); x.moveTo(0, y); x.quadraticCurveTo(w * 0.5, y + 12 * Math.sin(y), w, y + 6); x.lineTo(w, y + 13); x.quadraticCurveTo(w * 0.5, y + 4 + 9 * Math.cos(y), 0, y + 9); x.fill(); } }
  else if (id === "galaxy") { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#1a0b3d"); g.addColorStop(0.5, "#5a1f8a"); g.addColorStop(1, "#0b1f4d"); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { const cx = Math.random() * w, cy = Math.random() * h, rg = x.createRadialGradient(cx, cy, 0, cx, cy, 30); rg.addColorStop(0, `hsla(${280 + Math.random() * 80},90%,70%,0.5)`); rg.addColorStop(1, "transparent"); x.fillStyle = rg; x.fillRect(0, 0, w, h); }
    x.fillStyle = "#fff"; for (let i = 0; i < 120; i++) { const sz = Math.random() < 0.9 ? 1 : 2; x.fillRect(Math.random() * w, Math.random() * h, sz, sz); } }
  else if (id === "rainbow") { for (let i = 0; i < 12; i++) { x.fillStyle = `hsl(${i * 30},90%,58%)`; x.fillRect(0, i * h / 12, w, h / 12 + 1); } }
  else if (id === "gold") { const g = x.createLinearGradient(0, 0, w, 0); [["#9a6814", 0], ["#ffe27a", 0.3], ["#c8901f", 0.55], ["#fff3b0", 0.75], ["#a8741a", 1]].forEach(([c2, o]) => g.addColorStop(o, c2)); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = "#8a5a10"; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 11 : 26; x.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } x.fill(); }
  else { x.fillStyle = c.board; x.fillRect(0, 0, w, h); x.fillStyle = c.board2; x.fillRect(0, h * 0.45, w, h * 0.1); }
}
const boardCache = {};
function boardTex(id) { if (!boardCache[id]) { const t = canvasTex(64, 256, (x, w, h) => drawBoard(id, x, w, h, ROSTER[0]), false); t.repeat.set(1 / 0.3, 1 / 1.54); t.offset.set(0.5, 0.5); boardCache[id] = t; } return boardCache[id]; }
function boardPreview(id) { const v = document.createElement("canvas"); v.width = 64; v.height = 256; drawBoard(id, v.getContext("2d"), 64, 256, CHAR()); const k = document.createElement("canvas"); k.width = 256; k.height = 64; const x = k.getContext("2d"); x.translate(256, 0); x.rotate(Math.PI / 2); x.drawImage(v, 0, 0); return k.toDataURL(); }

const cv = $("cv"), fx = $("fx"), fxc = fx.getContext("2d");
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.3, 6000);
const HORIZON = "#d8ecff";
scene.fog = new THREE.Fog(HORIZON, 500, 5200);
const SUN_DIR = new THREE.Vector3(-0.42, 0.62, 0.66).normalize();
const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color("#1652c4") }, mid: { value: new THREE.Color("#5aa6f2") }, hor: { value: new THREE.Color(HORIZON) }, glow: { value: new THREE.Color("#ffdb99") }, sun: { value: SUN_DIR }, time: { value: 0 }, cloud: { value: 0.55 }, night: { value: 0 } },
  vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }",
  fragmentShader: `uniform vec3 top, mid, hor, glow, sun; uniform float time, cloud, night; varying vec3 vD;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * vn(p); p = p * 2.03 + 1.7; a *= 0.5; } return v; }
    void main() {
      vec3 d = normalize(vD); float y = clamp(d.y, 0.0, 1.0); vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, y)); c = mix(c, top, smoothstep(0.18, 0.9, y));
      float s = max(dot(d, sun), 0.0); c += glow * (pow(s, 18.0) * 0.4 + pow(s, 4.0) * 0.12);
      if (d.y > 0.0) {
        vec2 uv = d.xz / (d.y + 0.15) * 1.3 + vec2(time * 0.006, time * 0.002);
        float f = fbm(uv), cl = smoothstep(0.52, 0.8, f) * smoothstep(0.0, 0.1, d.y) * cloud;
        float lit = 0.78 + 0.22 * smoothstep(0.55, 0.9, fbm(uv + sun.xz * 0.08));
        vec3 cc = mix(vec3(1.0), hor, 0.3) * lit + glow * (pow(s, 5.0) * 0.8 + 0.08);
        c = mix(c, cc, cl);
      }
      c += vec3(1.0, 0.97, 0.9) * smoothstep(0.9993, 0.9997, s);
      if (night > 0.0 && d.y > 0.0) { vec3 q = floor(d * 380.0); float h = fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453); c += vec3(0.95, 0.97, 1.0) * step(0.9978, h) * night * smoothstep(0.02, 0.25, d.y); }
      gl_FragColor = vec4(c, 1.0); }` }));
sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);
const hemi = new THREE.HemisphereLight(0xe4eeff, 0x8aa0c4, 1.6); scene.add(hemi);
const RIMC = new THREE.Color("#a8c4ff"), CLOUD = { day: 0.55, morning: 0.7, alpine: 0.35, sunset: 0.85 };
const sun = new THREE.DirectionalLight(0xfff2de, 2.7); sun.castShadow = true; scene.add(sun, sun.target);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 5, far: 320 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;


const backdrop = new THREE.Group(); scene.add(backdrop);

function range(R, n, hmin, hmax, seed, haze, th) {
  const r = rng(seed), ph = [r() * 9, r() * 9, r() * 9, r() * 9], pos = [], col = [], idx = [], hz = new THREE.Color(th.hor);
  const rock = new THREE.Color(th.rock).lerp(hz, haze), snow = new THREE.Color("#ffffff").lerp(hz, haze * 0.55), base = new THREE.Color(th.rock).lerp(new THREE.Color("#ffffff"), 0.5).lerp(hz, Math.min(1, haze + 0.3));
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2;
    const f = Math.max(0, 0.55 * Math.sin(a * 3 + ph[0]) + 0.3 * Math.sin(a * 7 + ph[1]) + 0.22 * Math.abs(Math.sin(a * 17 + ph[2])) + 0.12 * Math.abs(Math.sin(a * 41 + ph[3])) + 0.07 * Math.abs(Math.sin(a * 97 + ph[1])) + 0.25);
    const h = hmin + (hmax - hmin) * f / (1 + 0.4 * f) * 1.3, sl = h - (h - hmin) * 0.42 - 8, x = Math.sin(a) * R, z = Math.cos(a) * R;
    const lit = 0.74 + 0.42 * Math.max(0, -Math.sin(a) * th.sun[0] - Math.cos(a) * th.sun[2]) + 0.14 * (r() - 0.5), rl = Math.min(1.15, lit), sk = Math.min(1.12, 0.9 + 0.25 * lit) ;
    pos.push(x, -600, z, x, sl + (r() - 0.5) * 14, z, x, h, z); col.push(base.r, base.g, base.b, rock.r * rl, rock.g * rl, rock.b * rl, Math.min(1, snow.r * sk), Math.min(1, snow.g * sk), Math.min(1, snow.b * sk));
    if (i < n) { const k = i * 3; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); m.renderOrder = -1; m.frustumCulled = false; return m;
}

// ---------- procedural textures ----------
function canvasTex(w, h, draw, repeat = true) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); return t; }
const snowTex = canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) if (i % 2) { x.fillStyle = "rgba(150,175,215,0.10)"; x.fillRect((i + 0.5) * w / 16 - w / 64, 0, w / 32, h); }   // corduroy grooming lines
  for (let i = 0; i < 9000; i++) { const v = 170 + Math.random() * 60 | 0; x.fillStyle = `rgba(${v - 30},${v - 10},${v + 25},${0.05 + Math.random() * 0.12})`; const s = Math.random() < 0.85 ? 1.5 : 3; x.fillRect(Math.random() * w, Math.random() * h, s, s); }
  for (let i = 0; i < 60; i++) { const px = Math.random() * w, py = Math.random() * h, g = x.createRadialGradient(0, 0, 0, 0, 0, 30); x.save(); x.translate(px, py); x.scale(2.5, 1); g.addColorStop(0, "rgba(140,165,210,0.09)"); g.addColorStop(1, "rgba(140,165,210,0)"); x.fillStyle = g; x.fillRect(-30, -30, 60, 60); x.restore(); }
});
const netTex = canvasTex(64, 32, (x, w, h) => { x.strokeStyle = "#ff6a1a"; x.lineWidth = 3; for (let i = -h; i < w + h; i += 10) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.stroke(); x.beginPath(); x.moveTo(i + h, 0); x.lineTo(i, h); x.stroke(); } x.fillStyle = "#ff6a1a"; x.fillRect(0, 0, w, 4); x.fillRect(0, h - 3, w, 3); });
function textTex(text, bg, fg = "#fff", w = 1024, h = 160) { return canvasTex(w, h, x => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = "#ffffff33"; x.fillRect(0, 0, w, 12); x.fillRect(0, h - 12, w, 12); x.fillStyle = fg; x.font = `italic 900 ${h * 0.62}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, w / 2, h / 2 + 4); }, false); }
const tabbyTex = canvasTex(128, 128, (x, w, h) => {   // ginger tabby fur: wavy darker stripes on orange
  x.fillStyle = "#e8963a"; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 6000; i++) { x.fillStyle = Math.random() < 0.5 ? "rgba(255,200,130,0.25)" : "rgba(160,80,20,0.18)"; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
  x.fillStyle = "#a9561c"; for (let k = 0; k < 6; k++) { const y0 = k * h / 6 + 6; x.beginPath(); x.moveTo(0, y0); for (let i = 0; i <= w; i += 8) x.lineTo(i, y0 + 3 * Math.sin(i * 0.15 + k)); for (let i = w; i >= 0; i -= 8) x.lineTo(i, y0 + 8 + 4 * Math.sin(i * 0.11 + k * 2)); x.fill(); }
});
const dotTex = canvasTex(32, 32, x => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, "#fff"); g.addColorStop(0.4, "rgba(255,255,255,0.7)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }, false);


const letterTex = {};
const tmpC = new THREE.Color(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), PV = new THREE.Vector3(), SC = new THREE.Vector3(), YAX = new THREE.Vector3(0, 1, 0);

function treeGeometry() {   // three snow-laden tiers + trunk, merged into one geometry with vertex colours
  const parts = [], green = new THREE.Color("#2f6b4a"), dark = new THREE.Color("#22523a"), snow = new THREE.Color("#f2f7ff"), bark = new THREE.Color("#5a3a22");
  const add = (geo, colFn) => { geo = geo.toNonIndexed(); const p = geo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = colFn(p.getY(i)); c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; } geo.setAttribute("color", new THREE.BufferAttribute(c, 3)); parts.push(geo); };
  add(new THREE.CylinderGeometry(0.25, 0.35, 1.8, 6).translate(0, 0.9, 0), () => bark);
  const jit = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), hsh = Math.sin(Math.round(x * 50) * 12.9 + Math.round(y * 50) * 78.2 + Math.round(z * 50) * 37.7) * 43758.5, f = 1 + 0.22 * (hsh - Math.floor(hsh) - 0.5); p.setXYZ(i, x * f, y + (f - 1) * 0.6, z * f); } g.computeVertexNormals(); return g; };
  [[2.8, 3.0, 1.9], [2.3, 2.8, 3.3], [1.75, 2.5, 4.7], [1.1, 2.2, 6.0]].forEach(([r, h, y], i) => add(jit(new THREE.ConeGeometry(r, h, 9, 2).translate(0, y + h / 2 - 0.2, 0)), yy => (yy > y + h * 0.38 ? snow : i % 2 ? green : dark)));
  const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g;
}
const vhash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, a = xf * xf * (3 - 2 * xf), b = yf * yf * (3 - 2 * yf); return lerp(lerp(vhash(xi, yi), vhash(xi + 1, yi), a), lerp(vhash(xi, yi + 1), vhash(xi + 1, yi + 1), a), b); }
const TIME = { value: 0 };
function snowShader(mat) {   // cool blue shade, glinting sparkles in the sun, a little sheen at grazing angles
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWPos;").replace("#include <project_vertex>", "#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWPos;").replace("#include <opaque_fragment>", `{
      float lum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
      outgoingLight = mix(outgoingLight * vec3(0.76, 0.87, 1.12), outgoingLight, smoothstep(0.3, 0.85, lum));
      vec3 vd = normalize(vViewPosition); float dist = length(vViewPosition);
      vec3 cell = floor(vWPos * 6.0); float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      float tw = fract(h * 17.3 + dot(vd, vec3(4.1, 6.3, 3.7)) * 1.6);
      float sp = step(0.972, h) * smoothstep(0.78, 1.0, tw) * (1.0 - smoothstep(6.0, 38.0, dist)) * smoothstep(0.55, 0.9, lum);
      outgoingLight += vec3(1.0, 0.98, 0.94) * sp * 1.6;
      outgoingLight += vec3(0.07, 0.09, 0.13) * pow(1.0 - abs(dot(normal, vd)), 4.0); }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => "snow"; return mat;
}
function rimShader(mat) {   // riders get a soft sky-coloured rim so they pop off the snow
  mat.onBeforeCompile = sh => { sh.uniforms.rimC = { value: RIMC };
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 rimC;").replace("#include <opaque_fragment>", "{ vec3 vd = normalize(vViewPosition); outgoingLight += rimC * pow(1.0 - max(dot(normal, vd), 0.0), 3.0) * 0.5; }\n#include <opaque_fragment>"); };
  mat.customProgramCacheKey = () => "rim"; return mat;
}

// ============================================================
// riders: model + rig (two-bone IK legs and arms, so grabs actually reach the board)
// ============================================================
const UP = new THREE.Vector3(0, 1, 0), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
function seg(mesh, a, b) { V1.subVectors(b, a); const L = V1.length() || 1e-4; mesh.position.copy(a).addScaledVector(V1, 0.5); mesh.quaternion.setFromUnitVectors(UP, V1.multiplyScalar(1 / L)); mesh.scale.set(1, L, 1); }
function ik(a, t, l1, l2, hint, out) {
  V2.subVectors(t, a); let d = V2.length(); d = clamp(d, 0.05, l1 + l2 - 0.002); V2.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  V3.copy(hint).addScaledVector(V2, -hint.dot(V2)).normalize(); return out.copy(a).addScaledVector(V2, x).addScaledVector(V3, h);
}
function makeRider(c, opt = {}) {
  const L = col => rimShader(new THREE.MeshLambertMaterial({ color: col })), k = c.kind || "human", parent = opt.parent || scene;
  const fur = k === "cat" ? rimShader(new THREE.MeshLambertMaterial({ map: tabbyTex })) : null;
  const jacket = fur || L(c.jacket), pants = fur || L(c.pants), dark = L("#20242c");
  const arm = k === "panda" || k === "penguin" ? pants : jacket, bootM = k === "penguin" ? L("#ff8a1a") : dark, gloveM = k === "cat" ? L("#fff4e6") : k === "human" ? dark : pants;
  const root = new THREE.Group(), board = new THREE.Group(); root.add(board);
  const sh = new THREE.Shape(); sh.moveTo(0.15, -0.62); sh.lineTo(0.15, 0.62); sh.absarc(0, 0.62, 0.15, 0, Math.PI, false); sh.lineTo(-0.15, -0.62); sh.absarc(0, -0.62, 0.15, Math.PI, Math.PI * 2, false);
  const deckGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 1, curveSegments: 6 }).rotateX(Math.PI / 2).translate(0, 0.075, 0);
  const bt = opt.player && myBoard() ? boardTex(myBoard()) : null;
  board.add(new THREE.Mesh(deckGeo, [bt ? rimShader(new THREE.MeshLambertMaterial({ map: bt })) : L(c.board), L(c.board2)]));
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.006, 0.16), L(c.board2)); stripe.position.set(0, 0.088, 0); if (!bt) board.add(stripe);
  for (const z of [-0.27, 0.27]) { const bnd = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.16), dark); bnd.position.set(0, 0.12, z); board.add(bnd); }
  const cap = (r, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, 1, 4, 12).scale(1, 1 / (1 + 2 * r), 1), m);
  const P = { root, board, thigh: [cap(0.085, pants), cap(0.085, pants)], shin: [cap(0.075, pants), cap(0.075, pants)], boot: [new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.17), bootM), new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.17), bootM)],
    torso: cap(k === "panda" || k === "penguin" ? 0.2 : 0.17, jacket), upper: [cap(0.065, arm), cap(0.065, arm)], fore: [cap(0.058, arm), cap(0.058, arm)], glove: [new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), gloveM), new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), gloveM)], head: new THREE.Group() };
  buildHead(P.head, c, k, L, dark, fur);
  if (k === "penguin") { const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), L("#f6f6f2")); belly.scale.set(0.17, 0.42, 0.16); belly.position.set(0.07, 0, 0); P.torso.add(belly); }
  if (k === "cat") { P.tail = Array.from({ length: 7 }, (_, i) => cap(0.045 - i * 0.0045, fur)); P.tail.forEach(m => root.add(m)); }
  for (const k of ["thigh", "shin", "boot", "upper", "fore", "glove"]) P[k].forEach(m => root.add(m)); root.add(P.torso, P.head);
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  P.sh = new THREE.Mesh(new THREE.CircleGeometry(0.85, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#2a3a66", transparent: true, opacity: 0.25, depthWrite: false })); P.sh.renderOrder = 1;
  parent.add(root); if (!opt.portrait) scene.add(P.sh);
  P.hands = [new THREE.Vector3(0.2, 0.9, -0.45), new THREE.Vector3(0, 0.85, 0.4)];
  P.pose = { crouch: 0, lift: 0, tx: 0, tz: 0, arch: 0 };
  if (!opt.player && !opt.portrait) { const t = canvasTex(256, 64, x => { x.font = "italic 900 40px system-ui"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineWidth = 8; x.strokeStyle = "#0a1a40cc"; x.strokeText(c.name, 128, 34); x.fillStyle = c.jacket; x.fillText(c.name, 128, 34); }, false);
    P.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true })); P.tag.scale.set(1.8, 0.45, 1); scene.add(P.tag); }
  return P;
}
// heads: the face looks along local +x
function buildHead(h, c, k, L, dark, fur) {
  const S = r => new THREE.SphereGeometry(r, 14, 10);
  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); h.add(m); return m; };
  const white = L("#fff4e6"), black = L("#1e1e22");
  if (k === "human") {
    add(S(0.15), L("#f2c9a0"), 0, 0, 0);
    add(new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), L(c.helm), 0, 0.02, 0);
    add(new THREE.BoxGeometry(0.06, 0.08, 0.25), dark, 0.125, 0.035, 0);
    add(new THREE.BoxGeometry(0.02, 0.062, 0.215), new THREE.MeshPhongMaterial({ color: "#ff7a2e", emissive: "#6a1e8a", specular: "#ffffff", shininess: 90 }), 0.157, 0.035, 0);
    add(S(0.022), L("#e8b48c"), 0.15, -0.035, 0);
    add(new THREE.TorusGeometry(0.04, 0.008, 4, 10, Math.PI), L("#8a3a2a"), 0.142, -0.07, 0).rotation.set(0, Math.PI / 2, Math.PI);
    add(new THREE.TorusGeometry(0.158, 0.018, 4, 16), dark, 0, 0.03, 0).rotation.x = Math.PI / 2;
  } else if (k === "cat") {
    const pink = L("#ff9aa8");
    add(S(0.16), fur, 0, 0, 0, 1, 0.92, 1.05);
    add(S(0.07), white, 0.12, -0.055, 0, 0.8, 0.62, 1.25);
    add(S(0.022), pink, 0.183, -0.03, 0, 1, 0.8, 1.2);
    for (const sd of [-1, 1]) {
      add(S(0.03), L("#22301c"), 0.128, 0.03, sd * 0.062, 0.6, 1.15, 1);
      add(S(0.009), white, 0.146, 0.043, sd * 0.056);
      add(new THREE.ConeGeometry(0.065, 0.12, 4), fur, -0.01, 0.15, sd * 0.085).rotation.x = sd * 0.35;
      add(new THREE.ConeGeometry(0.038, 0.08, 4), pink, 0.014, 0.142, sd * 0.083).rotation.x = sd * 0.35;
      for (let i = -1; i <= 1; i++) { const w = add(new THREE.BoxGeometry(0.004, 0.004, 0.13), L("#ffffff"), 0.165, -0.045 + i * 0.014, sd * 0.1); w.rotation.x = -sd * i * 0.18; w.rotation.y = sd * 0.25; }
    }
    const gog = add(new THREE.BoxGeometry(0.06, 0.055, 0.2), new THREE.MeshLambertMaterial({ color: c.helm, emissive: "#0a4a44" }), 0.1, 0.115, 0); gog.rotation.z = 0.6;   // goggles pushed up on the forehead
    add(new THREE.TorusGeometry(0.148, 0.014, 4, 16), dark, 0, 0.09, 0).rotation.set(Math.PI / 2, 0.45, 0);
    add(new THREE.TorusGeometry(0.12, 0.04, 6, 16), L(c.scarf), 0, -0.16, 0).rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.05, 0.16, 0.07), L(c.scarf), -0.11, -0.22, 0.06).rotation.z = 0.5;
  } else if (k === "panda") {
    const hat = L(c.helm);
    add(S(0.17), white, 0, 0, 0, 1, 0.95, 1.05);
    for (const sd of [-1, 1]) {
      add(S(0.055), black, -0.02, 0.13, sd * 0.13);
      add(S(0.05), black, 0.13, 0.02, sd * 0.065, 0.5, 0.9, 0.75).rotation.x = sd * 0.4;
      add(S(0.016), white, 0.158, 0.03, sd * 0.06); add(S(0.008), black, 0.172, 0.03, sd * 0.06);
    }
    add(S(0.07), white, 0.125, -0.06, 0, 0.75, 0.6, 1.1); add(S(0.024), black, 0.185, -0.04, 0, 1, 0.7, 1.3);
    add(new THREE.SphereGeometry(0.178, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hat, -0.01, 0.04, 0);
    add(new THREE.TorusGeometry(0.172, 0.028, 6, 18), hat, -0.01, 0.045, 0).rotation.x = Math.PI / 2;
    add(S(0.045), white, -0.01, 0.23, 0);
  } else {   // penguin
    const orange = L("#ff8a1a");
    add(S(0.16), black, 0, 0, 0);
    for (const sd of [-1, 1]) { add(S(0.075), white, 0.1, 0, sd * 0.05, 0.6, 1, 0.8); add(S(0.02), black, 0.15, 0.025, sd * 0.05); add(S(0.007), white, 0.166, 0.032, sd * 0.046); }
    add(new THREE.ConeGeometry(0.04, 0.12, 8), orange, 0.2, -0.035, 0).rotation.z = -Math.PI / 2;
    add(new THREE.TorusGeometry(0.157, 0.025, 6, 18), L(c.helm), 0, 0.07, 0).rotation.x = Math.PI / 2;
  }
}
const TP = Array.from({ length: 9 }, () => new THREE.Vector3());
const FOOT = [new THREE.Vector3(0, 0.13, -0.27), new THREE.Vector3(0, 0.13, 0.27)], KNEE_HINT = new THREE.Vector3(1, 0.2, 0), ELB_HINT = new THREE.Vector3(-0.3, -1, 0);
const GRAB_AT = { left: [0.15, 0.09, 0.02], right: [-0.15, 0.09, -0.04], up: [0, 0.09, -0.7], down: [0, 0.09, 0.7], none: [-0.15, 0.09, -0.12] };
const _f = new THREE.Vector3(), _h = new THREE.Vector3(), _k = new THREE.Vector3(), _sh = new THREE.Vector3(), _e = new THREE.Vector3(), _t = new THREE.Vector3(), _pel = new THREE.Vector3(), _ch = new THREE.Vector3();
function poseRider(r, dt) {
  const m = r.m, p = m.pose, k = 1 - Math.exp(-12 * dt), gv = r.grabV, grabbing = r.air && r.grabV > 0.05, dir = r.grabDir;
  // whole-body targets: grabs tuck the knees, pull the board up and tweak it
  let crouch = r.crouch, lift = 0, tx = 0, tz = 0, arch = 0;
  if (grabbing) { crouch = lerp(crouch, 0.85, gv); lift = 0.34 * gv; if (dir === "none") { tz = -0.55; arch = 0.35; } else if (dir === "up") tx = 0.45; else if (dir === "down") tx = -0.4; else if (dir === "left") tz = 0.25; else tz = -0.3; tx *= gv; tz *= gv; arch *= gv; }
  else if (r.air) { crouch = Math.max(crouch, 0.35); lift = 0.1; }
  else if (r.press) { crouch = 0.45; tx = r.press === "Nose Press" ? 0.3 : -0.3; }
  else if (r.grind && GSTY[r.gStyle]) tx = GSTY[r.gStyle][1];
  p.crouch = lerp(p.crouch, crouch, k); p.lift = lerp(p.lift, lift, k); p.tx = lerp(p.tx, tx, k); p.tz = lerp(p.tz, tz, k); p.arch = lerp(p.arch, arch, k);
  m.board.position.set(0, p.lift, 0); m.board.rotation.set(p.tx, 0, p.tz); m.board.updateMatrix();
  const hipY = 0.9 - 0.42 * p.crouch;
  _pel.set(-0.05 - 0.05 * p.crouch - 0.12 * p.arch, hipY, 0);
  for (let i = 0; i < 2; i++) { _f.copy(FOOT[i]).applyMatrix4(m.board.matrix); _h.copy(_pel); _h.z += i ? 0.12 : -0.12;
    ik(_h, _f, 0.47, 0.47, KNEE_HINT, _k); seg(m.thigh[i], _h, _k); seg(m.shin[i], _k, _f);
    m.boot[i].position.copy(_f); m.boot[i].quaternion.copy(m.board.quaternion); }
  // UBER: the board leaves the feet and twirls underneath
  const ua = r.uberAmt || 0; if (ua > 0.01) { m.board.rotation.y = r.uber; m.board.position.y = p.lift - 0.5 * ua; }
  if (m.tail) { TP[0].set(_pel.x - 0.14, hipY - 0.04, 0); const up = (r.air ? 0.55 : 0.15) + 0.2 * p.crouch;
    for (let i = 0; i < m.tail.length; i++) { const a = up + i * 0.2; TP[i + 1].set(-Math.cos(a), Math.sin(a), 0.4 * Math.sin(r.t * 4.5 - i * 0.7)).normalize().multiplyScalar(0.085).add(TP[i]); seg(m.tail[i], TP[i], TP[i + 1]); } }
  const lean = r.air ? 0 : r.lean;
  _ch.set(_pel.x + 0.06 + 0.24 * p.crouch - 0.2 * p.arch, hipY + 0.5 - 0.1 * p.crouch, -0.04 * lean); seg(m.torso, _pel, _ch);
  m.head.position.set(_ch.x + 0.05, _ch.y + 0.24, _ch.z); m.head.rotation.set(0, 1.05 - 0.2 * lean, 0.15 * p.crouch);
  // hands: arms out for balance, or one hand on the board when grabbing (the other thrown up for style)
  const reach = dir === "left" || dir === "down" ? 1 : 0;
  for (let i = 0; i < 2; i++) { const sd = i ? 1 : -1; _sh.set(_ch.x - 0.02, _ch.y - 0.04, sd * 0.21);
    if (r.air) _t.set(_ch.x + 0.18, _ch.y + 0.1 + 0.1 * Math.sin(r.t * 3 + i), sd * 0.62);
    else _t.set(_ch.x + (i ? 0.02 : 0.22) + 0.1 * lean * sd, _ch.y - 0.42 + 0.05 * Math.sin(r.t * 2.2 + i * 2), sd * (0.42 + 0.06 * Math.abs(lean)));
    if (grabbing) { if (i === reach) { _e.fromArray(GRAB_AT[dir] || GRAB_AT.none).applyMatrix4(m.board.matrix); _t.lerp(_e, gv); } else _t.lerp(V2.set(_ch.x + 0.1, _ch.y + 0.45, sd * 0.55), gv * 0.9); }
    if (ua > 0.05) _t.lerp(V2.set(_ch.x + 0.05, _ch.y + 0.5, sd * 0.45), ua);
    m.hands[i].lerp(_t, Math.min(1, k * 1.6));
    ik(_sh, m.hands[i], 0.3, 0.3, ELB_HINT, _e); seg(m.upper[i], _sh, _e); seg(m.fore[i], _e, m.hands[i]); m.glove[i].position.copy(m.hands[i]); }
}


// ---------- spray, falling snow, board trail, speed lines ----------
const NP = 700, pPos = new Float32Array(NP * 3).fill(-1e5), pVel = new Float32Array(NP * 3), pLife = new Float32Array(NP); let pNext = 0;
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
const sprayPts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.75, map: dotTex, transparent: true, depthWrite: false, color: "#ffffff", opacity: 0.95 })); sprayPts.frustumCulled = false; scene.add(sprayPts);
function spray(p, vx, vy, vz, n, spread = 2.5) { for (let i = 0; i < n; i++) { const k = pNext * 3; pLife[pNext] = 0.45 + Math.random() * 0.5; pNext = (pNext + 1) % NP; pPos[k] = p.x + (Math.random() - 0.5) * 0.5; pPos[k + 1] = p.y + 0.1; pPos[k + 2] = p.z + (Math.random() - 0.5) * 0.5; pVel[k] = vx + (Math.random() - 0.5) * spread; pVel[k + 1] = vy + Math.random() * spread; pVel[k + 2] = vz + (Math.random() - 0.5) * spread; } }
function updateParticles(dt) { const d = 1 - 1.5 * dt; for (let i = 0; i < NP; i++) { if (pLife[i] <= 0) continue; pLife[i] -= dt; const k = i * 3; if (pLife[i] <= 0) { pPos[k + 1] = -1e5; continue; } pVel[k + 1] -= 7 * dt; pVel[k] *= d; pVel[k + 2] *= d; pPos[k] += pVel[k] * dt; pPos[k + 1] += pVel[k + 1] * dt; pPos[k + 2] += pVel[k + 2] * dt; } pGeo.attributes.position.needsUpdate = true; }
const NF = 800, fPos = new Float32Array(NF * 3), fGeo = new THREE.BufferGeometry(); for (let i = 0; i < NF * 3; i++) fPos[i] = (Math.random() - 0.5) * 120; fGeo.setAttribute("position", new THREE.BufferAttribute(fPos, 3));
const flakes = new THREE.Points(fGeo, new THREE.PointsMaterial({ size: 0.2, map: dotTex, transparent: true, depthWrite: false, color: "#ffffff", opacity: 0.9 })); flakes.frustumCulled = false; scene.add(flakes);
function updateFlakes(dt) { for (let i = 0; i < NF; i++) { const k = i * 3; fPos[k + 1] -= (2 + (i % 5) * 0.5) * dt; fPos[k] += Math.sin(clock + i) * 0.6 * dt; if (fPos[k + 1] < -40) fPos[k + 1] += 80; } fGeo.attributes.position.needsUpdate = true; flakes.position.copy(camera.position); }
const TN = 260, tPos = new Float32Array(TN * 2 * 3), tIdx = new Uint16Array((TN - 1) * 6), tGeo = new THREE.BufferGeometry();
tGeo.setAttribute("position", new THREE.BufferAttribute(tPos, 3)); tGeo.setIndex(new THREE.BufferAttribute(tIdx, 1));
const trail = new THREE.Mesh(tGeo, new THREE.MeshBasicMaterial({ color: "#8aa6d6", transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide })); trail.frustumCulled = false; trail.renderOrder = 1; scene.add(trail);
let trailPts = [], trailLast = null;

const streaks = [];
function drawFx(kmh, boosting, tricky, dt) {
  const W = fx.width, H = fx.height; fxc.clearRect(0, 0, W, H);
  const amt = clamp((kmh - 70) / 70, 0, 1) + (boosting ? 0.6 : 0); if (amt <= 0 || state !== "play") { streaks.length = 0; return; }
  const n = Math.round(amt * (boosting ? 40 : 24)); while (streaks.length < n) streaks.push({ a: Math.random() * Math.PI * 2, r: 0.3 + Math.random() * 0.3, v: 1.6 + Math.random() * 1.6, l: 0.06 + Math.random() * 0.12 });
  streaks.length = Math.min(streaks.length, n);
  const cxp = W / 2, cyp = H * 0.48, D = Math.hypot(W, H) / 2; fxc.lineCap = "round";
  for (const s of streaks) { s.r += s.v * dt * (1 + amt); if (s.r > 1.1) { s.r = 0.32 + Math.random() * 0.15; s.a = Math.random() * Math.PI * 2; }
    const c = Math.cos(s.a), sn = Math.sin(s.a);
    fxc.strokeStyle = tricky ? `hsla(${(s.a * 60 + clock * 300) % 360},100%,75%,${0.35 * Math.min(1, amt)})` : boosting ? `rgba(160,220,255,${0.4 * Math.min(1, amt)})` : `rgba(255,255,255,${0.28 * Math.min(1, amt)})`;
    fxc.lineWidth = (boosting ? 3 : 2) * (s.r + 0.2) * (W / 1200 + 0.5); fxc.beginPath(); fxc.moveTo(cxp + c * s.r * D, cyp + sn * s.r * D * 0.8); fxc.lineTo(cxp + c * (s.r + s.l) * D, cyp + sn * (s.r + s.l) * D * 0.8); fxc.stroke(); }
}


function scoreTrick(r) {
  const halves = Math.round(Math.abs(r.spin) / Math.PI), flips = Math.round(Math.abs(r.flip) / (2 * Math.PI)), parts = [];
  let pts = Math.round(r.airT * 60);
  const ubers = Math.round(Math.abs(r.uber || 0) / (2 * Math.PI)); if (ubers) { parts.push("UBER " + r.c.uber + (ubers > 1 ? " x" + ubers : "")); pts += 900 * ubers; }
  let ng = 0; for (const [n, t] of Object.entries(r.grabs).filter(([, t]) => t > 0.15).sort((a, b) => b[1] - a[1])) { parts.push(n); pts += Math.round(150 + t * 300) + (ng++ ? 200 : 0); }
  const deg = halves * 180, mult = flips > 2 ? "Triple " : flips > 1 ? "Double " : "";
  if (flips && halves) { parts.push(mult + (r.flip > 0 ? "Rodeo " : "Misty ") + deg); pts += halves * 130 + flips * 520 + halves * flips * 90; }
  else if (flips) { parts.push(mult + (r.flip > 0 ? "Backflip" : "Frontflip")); pts += flips * 520; }
  else if (halves) { parts.push((r.spin > 0 ? "Backside " : "Frontside ") + deg); pts += halves * 130; }
  if (!parts.length) return r.airT > 1.2 ? { name: "Big Air", pts } : null;
  return { name: parts.join(" "), pts };
}
const COMBO_T = 2.5;
function award(name, pts, perfect) {
  const p = P, key = name.replace(/ [\d.]+s$/, "").replace(/ to rail$/, "");
  if (p.comboT > 0) p.combo++; else p.combo = 0; p.comboT = COMBO_T; p.maxCombo = Math.max(p.maxCombo, p.combo);
  // the same trick again is worth less; mix it up
  const rep = p.recent.filter(k => k === key).length, fresh = !p.unique.has(key), rf = [1, 0.7, 0.45, 0.25][Math.min(3, rep)];
  p.recent.push(key); if (p.recent.length > 8) p.recent.shift(); p.unique.add(key);
  const cm = 1 + Math.min(8, p.combo) * 0.5, total = Math.round(pts * rf * cm * (p.tricky > 0 ? 2 : 1)); p.score += total;
  const tb = 0; if (p.onAward) p.onAward(name, total);
  if (!p.best || total > p.best.pts) p.best = { name, pts: total };
  if (!p.tricky) { p.boost = Math.min(1, p.boost + total / 2000); if (p.boost >= 1) goTricky(); }
  trickShow(name, total, [perfect ? "PERFECT!" : "", rep ? `REPEAT −${Math.round((1 - rf) * 100)}%` : fresh && p.unique.size > 1 ? "NEW TRICK!" : "", p.combo ? `COMBO x${cm}` : "", p.tricky > 0 ? "TRICKY x2" : "", tb ? `+${tb.toFixed(1)}s` : ""].filter(Boolean).join(" · "));
  if (perfect) SND.perfect(); SND.trick(p.combo);
}
function goTricky() { P.tricky = TRICKY_T; msg("IT'S TRICKY!", 1.8, true, true); SND.tricky(); voice(P.c, "yay"); }

let msgT = 0, trickT = 0;
function msg(t, s = 1.2, small, gold) { const m = $("msg"); m.textContent = t; m.className = (small ? "small " : "") + (gold ? "gold" : ""); void m.offsetWidth; m.classList.add("pop"); m.style.opacity = 1; msgT = s; }
function trickShow(name, pts, extra) { const e = $("trick"); if (!name) { e.innerHTML = ""; trickT = 0; return; } e.innerHTML = `<div class="n">${name}</div><div class="p">+${pts.toLocaleString()}</div>${extra ? `<div class="c">${extra}</div>` : ""}`; e.classList.remove("pop"); void e.offsetWidth; e.classList.add("pop"); e.style.opacity = 1; trickT = 2.2; }
const fmtT = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

const keys = { left: false, right: false, up: false, down: false, jump: false, boost: false, grab: false, act: false }, btn = { jump: false, boost: false, grab: false }, stick = { x: 0, y: 0, id: null, ox: 0, oy: 0, used: false };
const KEYMAP = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", Space: "jump", ShiftLeft: "boost", ShiftRight: "boost", KeyB: "boost", KeyE: "grab", KeyK: "grab", KeyJ: "grab", KeyF: "act", Enter: "act", KeyL: "act" };
addEventListener("keydown", e => { const k = KEYMAP[e.code]; if (k) { keys[k] = true; e.preventDefault(); ac(); } if ((e.code === "Escape" || e.code === "KeyP") && (state === "play" || state === "lift")) pauseGame(); else if ((e.code === "Escape" || e.code === "KeyP") && state.startsWith("paused")) resume(); });
addEventListener("keyup", e => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
addEventListener("blur", () => { for (const k in keys) keys[k] = false; });
document.addEventListener("visibilitychange", () => { if (document.hidden && (state === "play" || state === "lift")) pauseGame(); });
{ const z = $("stickZone"), base = $("stickBase"), knob = $("stickKnob"), R = 55;
  z.addEventListener("pointerdown", e => { stick.id = e.pointerId; stick.used = true; z.setPointerCapture(e.pointerId); stick.ox = e.clientX; stick.oy = e.clientY; base.style.left = e.clientX + "px"; base.style.top = e.clientY + "px"; base.style.display = "block"; knob.style.transform = ""; ac(); e.preventDefault(); });
  z.addEventListener("pointermove", e => { if (e.pointerId !== stick.id) return; let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; } stick.x = dx / R; stick.y = dy / R; if (Math.abs(stick.x) < 0.12) stick.x = 0; if (Math.abs(stick.y) < 0.2) stick.y = 0; knob.style.transform = `translate(${dx}px,${dy}px)`; });
  const end = e => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; base.style.display = "none"; };
  z.addEventListener("pointerup", end); z.addEventListener("pointercancel", end);
  for (const [id, k] of [["bJump", "jump"], ["bBoost", "boost"], ["bGrab", "grab"]]) { const el = $(id);
    el.addEventListener("pointerdown", e => { stick.used = true; el.setPointerCapture(e.pointerId); btn[k] = true; el.classList.add("down"); ac(); e.preventDefault(); });
    const up = () => { btn[k] = false; el.classList.remove("down"); }; el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); } }


const ICONS = {};
function makeIcons() {
  const ps = new THREE.Scene(), pc = new THREE.PerspectiveCamera(30, 1, 0.05, 10), W = cv.width, H = cv.height, S = Math.min(W, H);
  ps.add(new THREE.HemisphereLight(0xffffff, 0x8899bb, 1.7)); const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(2, 3, 2); ps.add(dl);
  const hp = new THREE.Vector3(), fd = new THREE.Vector3(), sd = new THREE.Vector3();
  for (const c of ROSTER) {
    const m = makeRider(c, { parent: ps, portrait: true });
    poseRider({ m, crouch: 0.05, lean: 0, air: false, grabV: 0, grabDir: "none", t: 1.4, uber: 0, uberAmt: 0 }, 1); m.root.updateMatrixWorld(true);
    m.head.getWorldPosition(hp); m.head.localToWorld(fd.set(1, 0, 0)).sub(hp).normalize(); sd.crossVectors(fd, UP);
    pc.aspect = W / H; pc.updateProjectionMatrix(); pc.position.copy(hp).addScaledVector(fd, 1.0).addScaledVector(sd, 0.32); pc.position.y += 0.1; pc.lookAt(hp.x, hp.y - 0.07, hp.z);
    ps.background = new THREE.Color(c.jacket).lerp(new THREE.Color("#0a1a40"), 0.5);
    renderer.render(ps, pc);
    const k = document.createElement("canvas"); k.width = k.height = 128; k.getContext("2d").drawImage(cv, (W - S) / 2, (H - S) / 2, S, S, 0, 0, 128, 128);
    ICONS[c.id] = k.toDataURL(); ps.remove(m.root);
  }
}
