// ---------- procedural audio: mountain wind, crowd murmur, UI sounds (no audio files) ----------
var soundOn = localStorage.getItem("summit-tycoon-sound") !== "0";
let AC = null, master = null, windG = null, windF = null, crowdG = null, noiseBuf = null, sndT = 0, lastSfx = {};

function audioInit() {
  if (AC) { if (AC.state === "suspended") AC.resume(); return; }
  const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
  AC = new Ctx(); master = AC.createGain(); master.gain.value = soundOn ? 0.7 : 0;
  const comp = AC.createDynamicsCompressor(); master.connect(comp); comp.connect(AC.destination);
  // a few seconds of brown-ish noise, looped, feeds the wind and the crowd
  noiseBuf = AC.createBuffer(1, AC.sampleRate * 3, AC.sampleRate); const d = noiseBuf.getChannelData(0); let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
  const src = (rate = 1) => { const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate; s.start(); return s; };
  windF = AC.createBiquadFilter(); windF.type = "lowpass"; windF.frequency.value = 500; windF.Q.value = 0.7; windG = AC.createGain(); windG.gain.value = 0;
  src().connect(windF); windF.connect(windG); windG.connect(master);
  const cf = AC.createBiquadFilter(); cf.type = "bandpass"; cf.frequency.value = 900; cf.Q.value = 0.8; crowdG = AC.createGain(); crowdG.gain.value = 0;
  src(2.6).connect(cf); cf.connect(crowdG); crowdG.connect(master);
}
addEventListener("pointerdown", audioInit, { passive: true }); addEventListener("keydown", audioInit);

function toggleSound() { soundOn = !soundOn; localStorage.setItem("summit-tycoon-sound", soundOn ? "1" : "0"); audioInit(); if (master) master.gain.setTargetAtTime(soundOn ? 0.7 : 0, AC.currentTime, 0.05); }

// one enveloped oscillator note
function note(f, t, dur, type = "sine", vol = 0.15, f2) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function thud(t, vol = 0.35) {
  note(140, t, 0.22, "sine", vol, 50);
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf; f.type = "lowpass"; f.frequency.value = 1400;
  g.gain.setValueAtTime(vol * 0.8, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + 0.15);
}
const SFX = {
  build: t => { thud(t); thud(t + 0.13, 0.25); note(784, t + 0.28, 0.35, "triangle", 0.08); note(1046, t + 0.36, 0.45, "triangle", 0.07); },
  good: t => { note(660, t, 0.18, "triangle", 0.07); note(880, t + 0.09, 0.3, "triangle", 0.07); },
  bad: t => { note(392, t, 0.16, "square", 0.035); note(294, t + 0.12, 0.28, "square", 0.035); },
  note: t => note(740, t, 0.12, "sine", 0.05),
  medal: t => { [523, 659, 784, 1046, 1318].forEach((f, i) => note(f, t + i * 0.09, 0.6, "triangle", 0.09)); note(2093, t + 0.5, 0.8, "sine", 0.03); },
  unlock: t => { note(587, t, 0.25, "triangle", 0.08); note(880, t + 0.12, 0.5, "triangle", 0.08); },
  event: t => { note(880, t, 1.1, "sine", 0.1); note(1320, t + 0.01, 0.8, "sine", 0.04); note(660, t + 0.25, 1.0, "sine", 0.06); },
  day: t => { note(523, t, 0.5, "sine", 0.05); note(784, t + 0.15, 0.7, "sine", 0.045); },
  click: t => note(1800, t, 0.03, "square", 0.015),
};
sfx = function (name) {
  if (!AC || !soundOn || !SFX[name]) return; const now = AC.currentTime;
  if (now - (lastSfx[name] || 0) < 0.12) return; lastSfx[name] = now; try { SFX[name](now + 0.01); } catch (e) { }
};
document.addEventListener("click", e => { if (e.target.closest && e.target.closest("button")) sfx("click"); });
{ const t0 = toast; toast = function (msg, kind, ...a) { if (!/^(🏆|🥉|🥈|🥇|🔓)/.test(msg)) sfx(kind === "bad" ? "bad" : kind === "good" ? "good" : "note"); return t0(msg, kind, ...a); }; }
{ const c0 = checkGoals; checkGoals = function () { const n = Object.values(G.goals).filter(v => v === true).length; c0(); if (Object.values(G.goals).filter(v => v === true).length > n) sfx("medal"); }; }

// ambience follows the weather, the zoom and the crowd under the camera
function soundFrame(dt) {
  if (!AC || !soundOn || !G) return; sndT -= dt; if (sndT > 0) return; sndT = 0.25;
  const t = AC.currentTime, w = G.wx || { wind: 10, type: "sun" }, storm = w.type === "storm", close = clamp(1 - R3.C.dist / 3000, 0, 1);
  const gust = 0.75 + 0.25 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1);
  windG.gain.setTargetAtTime((0.05 + clamp(w.wind / 90, 0, 1) * 0.35 + (storm ? 0.25 : 0)) * gust, t, 0.6);
  windF.frequency.setTargetAtTime(300 + w.wind * 9 * gust + (storm ? 600 : 0), t, 0.6);
  let near = 0; if (R3.C.dist < 900 && gameOn) for (const g of guests) if (g.st !== "gone" && Math.abs(g.x - R3.C.tx) < 160 && Math.abs(g.y - R3.C.tz) < 160) near++;
  crowdG.gain.setTargetAtTime(Math.min(0.12, near * 0.004) * close, t, 0.5);
}
{ const f0 = typeof frameExtra === "function" ? frameExtra : null; frameExtra = function (dt) { if (f0) f0(dt); soundFrame(dt); }; }
