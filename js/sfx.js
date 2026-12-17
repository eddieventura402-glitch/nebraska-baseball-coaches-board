// Tiny synthesized sound effects (Web Audio). No audio files, nothing downloaded.
let ctx = null, master = null;
let muted = localStorage.getItem('gn-muted') === '1';
function ensure() {
  if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// Audio can only start after a tap (iOS rule): unlock on the first touch/click.
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => ensure(), { once: true, passive: true }));
function tone(freq, dur, { type = 'square', vol = .5, at = 0, slide = 0 } = {}) {
  const c = ensure(); if (!c || muted) return;
  const t0 = c.currentTime + at; const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .008); g.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + .02);
}
function noise(dur, { vol = .3, at = 0, freq = 1200, q = 0.8, sweep = 0, type = 'bandpass' } = {}) {
  const c = ensure(); if (!c || muted) return;
  const t0 = c.currentTime + at; const len = Math.ceil(c.sampleRate * dur); const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf; const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(60, freq + sweep), t0 + dur);
  const g = c.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
  src.connect(f); f.connect(g); g.connect(master); src.start(t0); src.stop(t0 + dur + .02);
}
let lastHit = 0;
export const sfx = {
  // Neon Rally (all synthesized: no files)
  bounce(n = 0) { const now = performance.now(); if (now - lastHit < 40) return; lastHit = now; const f = 330 * Math.pow(2, Math.min(n, 24) / 24); tone(f, .07, { type: 'square', vol: .2 }); tone(f * 2, .05, { type: 'triangle', vol: .12, at: .01 }); },
  wall() { tone(180, .05, { type: 'triangle', vol: .18 }); },
  smash() { tone(880, .18, { type: 'sawtooth', vol: .16, slide: -600 }); noise(.18, { vol: .25, freq: 3000, sweep: -2400 }); },
  goal() { noise(.6, { vol: .35, freq: 900, q: .5, sweep: 1600 }); [392, 494, 587, 784].forEach((f, i) => tone(f, .22, { vol: .18, at: .05 + i * .06 })); },
  beep(hi = false) { tone(hi ? 1046 : 523, hi ? .35 : .14, { type: 'square', vol: .2 }); },
  // Glow Hopper
  hop() { tone(520, .09, { type: 'triangle', vol: .22, slide: 380 }); },
  gate() { tone(988, .06, { type: 'square', vol: .12 }); tone(1318, .08, { type: 'square', vol: .1, at: .05 }); },
  close() { tone(1568, .07, { type: 'triangle', vol: .18 }); tone(2093, .1, { type: 'triangle', vol: .14, at: .06 }); },
  crash() { noise(.35, { vol: .35, freq: 700, q: .7, sweep: -600 }); tone(300, .3, { type: 'sawtooth', vol: .14, slide: -220 }); },

  // Star Swarm
  pew() { const now = performance.now(); if (now - lastHit < 70) return; lastHit = now; tone(1400, .07, { type: 'square', vol: .06, slide: -900 }); },
  zap(big = false) { tone(big ? 220 : 420, big ? .22 : .12, { type: 'square', vol: big ? .18 : .12, slide: big ? -160 : -300 }); noise(big ? .3 : .15, { vol: big ? .3 : .16, freq: big ? 1400 : 2600, sweep: -1200 }); },
  ding() { tone(1760, .05, { type: 'triangle', vol: .14 }); },
  boom() { noise(.7, { vol: .45, freq: 500, q: .6, sweep: -420, type: 'lowpass' }); tone(140, .5, { type: 'sawtooth', vol: .18, slide: -90 }); },
  beam() { tone(180, 1.6, { type: 'sine', vol: .14, slide: 260 }); tone(270, 1.6, { type: 'sine', vol: .08, slide: 390 }); },
  power() { [523, 784, 1047, 1568].forEach((f, i) => tone(f, .1, { type: 'square', vol: .14, at: i * .045 })); },
  rescue() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, .16, { vol: .2, at: i * .08 })); },

  tap() { tone(660, .06, { type: 'triangle', vol: .35 }); },
  join() { tone(523, .09, { vol: .25 }); tone(784, .12, { vol: .25, at: .08 }); },
  tick() { tone(1200, .03, { type: 'triangle', vol: .18 }); },
  lock() { tone(440, .07, { type: 'triangle', vol: .3 }); tone(660, .09, { type: 'triangle', vol: .3, at: .06 }); },
  correct() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .14, { vol: .22, at: i * .07 })); },
  wrong() { tone(220, .28, { type: 'sawtooth', vol: .18, slide: -90 }); },
  whoosh() { tone(300, .25, { type: 'triangle', vol: .2, slide: 500 }); },
  fanfare() { [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i === 5 ? .5 : .14, { vol: .22, at: i * .12 })); },
  get muted() { return muted; },
  toggle() { muted = !muted; localStorage.setItem('gn-muted', muted ? '1' : '0'); return muted; },
};
