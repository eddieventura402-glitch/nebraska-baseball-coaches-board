// Tiny synth sound effects (no audio files). Muted when the player turns sound off.
import { store } from './store.js';
let ac = null;
const ctx = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (ac.state === 'suspended') ac.resume(); return ac; };
function tone(f, d = 0.08, type = 'square', vol = 0.06, slide = 0) {
  if (!store.get().sound) return; const a = ctx(); if (!a) return; const t = a.currentTime;
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + 0.02);
}
function noise(d = 0.15, vol = 0.08) {
  if (!store.get().sound) return; const a = ctx(); if (!a) return; const n = a.createBuffer(1, Math.floor(a.sampleRate * d), a.sampleRate); const ch = n.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length); const s = a.createBufferSource(), g = a.createGain(); g.gain.value = vol; s.buffer = n; s.connect(g).connect(a.destination); s.start();
}
export const sfx = {
  unlock: () => ctx(),
  tap: () => tone(660, 0.04, 'square', 0.03),
  eat: () => { tone(520, 0.05, 'square', 0.05); setTimeout(() => tone(780, 0.06, 'square', 0.05), 50); },
  hit: () => tone(300, 0.05, 'triangle', 0.08),
  brick: () => tone(880 + Math.random() * 200, 0.05, 'square', 0.04),
  merge: (n = 1) => tone(330 * Math.pow(1.12, Math.min(12, n)), 0.09, 'triangle', 0.07),
  crack: () => { noise(0.08, 0.2); tone(180, 0.12, 'sawtooth', 0.06, -100); },
  whiff: () => tone(200, 0.15, 'sine', 0.05, -120),
  cheer: () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'triangle', 0.06), i * 70)); },
  over: () => { [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.07), i * 120)); },
  badge: () => { [784, 988, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.1, 'square', 0.05), i * 80)); },
  boom: () => noise(0.3, 0.25),
};
