// Glow Hopper: everyone flies at once through the same seeded course of neon gates. Tap to hop. Crash = out.
// Highest score (gates cleared) wins; ties broken by who stayed up longer. Pure simulation, runs on the host.
export const HOP = {
  H: 900, x0: 380, r: 24, grav: 2250, hop: -700, maxFall: 1050,
  speed0: 300, speedMax: 460, speedRamp: 2.0,          // px/s gained per second alive (shared scroll)
  gateW: 96, gap0: 340, gapMin: 220, gapShrink: 4,     // gap shrinks per gate
  space0: 560, spaceMin: 430, spaceShrink: 4, first: 1150, maxShift: 300,
  countdown: 3, maxTime: 300, dropAfter: 3,
};
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Deterministic course: phones build the same gates from the seed, so only the scroll position is sent.
export function course(seed, n = 400) {
  const H = HOP, r = rng(seed), gates = []; let x = H.first, prev = H.H / 2;
  for (let i = 0; i < n; i++) {
    const gap = Math.max(H.gapMin, H.gap0 - i * H.gapShrink); const lo = 90 + gap / 2, hi = H.H - 90 - gap / 2;
    let y = lo + r() * (hi - lo); const shift = Math.min(H.maxShift, 160 + i * 6); y = Math.max(prev - shift, Math.min(prev + shift, y));
    gates.push({ i, x, y: Math.round(y), gap }); prev = y; x += Math.max(H.spaceMin, H.space0 - i * H.spaceShrink);
  }
  return gates;
}
export class HopSim {
  constructor({ players, mode, seed }) {
    this.mode = mode; this.seed = seed ?? Math.floor(Math.random() * 1e9); this.gates = course(this.seed);
    this.ps = players.map((p, i) => ({ id: p.id, team: p.team || null, y: HOP.H / 2, vy: 0, alive: true, score: 0, next: 0, deadT: null, lastK: null, ack: 0, away: 0, flaps: 0, close: 0 }));
    this.players = this.ps.map(p => p.id); this.stage = 'countdown'; this.clock = HOP.countdown; this.t = 0; this.tl = 0; this.X = 0; this.speed = HOP.speed0; this.events = [];
    this.snapEvery = 1 / 30;
  }
  layout() { return { seed: this.seed, H: HOP.H, x0: HOP.x0 }; }
  setInput(pid, m) {
    const p = this.ps.find(x => x.id === pid); if (!p || !m || !m.k || m.k === p.lastK) return; p.lastK = m.k; p.ack = m.k;
    if (this.stage !== 'live' || !p.alive) return; p.vy = HOP.hop; p.flaps++; this.events.push({ e: 'hop', pid });
  }
  setConnected(map) { this._conn = map; }
  step(dt) {
    if (this.stage === 'final') return; this.t += dt; const H = HOP;
    if (this.stage === 'countdown') { this.clock -= dt; for (const p of this.ps) p.y = H.H / 2 + Math.sin(this.t * 3 + this.ps.indexOf(p)) * 14; if (this.clock <= 0) { this.stage = 'live'; this.clock = 0; this.events.push({ e: 'go' }); for (const p of this.ps) { p.y = H.H / 2; p.vy = H.hop * 0.8; } } return; }
    this.tl += dt; this.speed = Math.min(H.speedMax, H.speed0 + this.tl * H.speedRamp); this.X += this.speed * dt;
    const px = this.X + H.x0;
    for (const p of this.ps) {
      if (!p.alive) continue;
      if (this._conn && this._conn[p.id] === false) { p.away += dt; if (p.away > H.dropAfter) this._die(p, 'away'); } else p.away = 0;
      p.vy = Math.min(H.maxFall, p.vy + H.grav * dt); p.y += p.vy * dt;
      if (p.y < H.r) { p.y = H.r; p.vy = Math.max(0, p.vy); }
      if (p.y > H.H - H.r) { p.y = H.H - H.r; this._die(p, 'floor'); continue; }
      for (let i = p.next; i < p.next + 2 && i < this.gates.length; i++) {
        const g = this.gates[i]; const gl = g.x - H.gateW / 2, gr = g.x + H.gateW / 2; const top = g.y - g.gap / 2, bot = g.y + g.gap / 2;
        const cx = Math.max(gl, Math.min(gr, px));
        if (Math.abs(px - cx) < H.r) { // overlapping the gate's columns horizontally: test against both posts
          const hitTop = p.y - top < H.r && (p.y < top || Math.hypot(px - cx, p.y - top) < H.r || (px >= gl && px <= gr && p.y - H.r < top));
          const hitBot = bot - p.y < H.r && (p.y > bot || Math.hypot(px - cx, p.y - bot) < H.r || (px >= gl && px <= gr && p.y + H.r > bot));
          if (hitTop || hitBot) { this._die(p, 'gate'); break; }
        }
      }
      if (!p.alive) continue;
      const g = this.gates[p.next]; if (g && px - H.r > g.x + H.gateW / 2) { p.score++; p.next++; const m = Math.min(p.y - (g.y - g.gap / 2), (g.y + g.gap / 2) - p.y); if (m < H.r + 14) p.close++; this.events.push({ e: 'gate', pid: p.id, n: p.score, close: m < H.r + 14 }); }
    }
    if (this.ps.every(p => !p.alive) || this.tl > H.maxTime) this._end();
  }
  _die(p, why) { p.alive = false; p.deadT = this.tl; p.vy = 0; this.events.push({ e: 'crash', pid: p.id, why, x: this.X + HOP.x0, y: p.y, n: p.score }); if (this.ps.filter(q => q.alive).length === 1 && this.ps.length > 1) this.events.push({ e: 'last', pid: this.ps.find(q => q.alive).id }); }
  _end() { if (this.stage === 'final') return; for (const p of this.ps) if (p.alive) { p.alive = false; p.deadT = this.tl; } this.stage = 'final'; this.events.push({ e: 'end' }); }
  ranking() { return this.ps.slice().sort((a, b) => (b.score - a.score) || (b.deadT - a.deadT)).map(p => ({ id: p.id, key: p.score * 1e6 + Math.round((p.deadT || 0) * 100) })); }
  summary() { return { stage: this.stage, clock: Math.ceil(this.clock), alive: Object.fromEntries(this.ps.map(p => [p.id, p.alive])), hops: Object.fromEntries(this.ps.map(p => [p.id, p.score])), best: Math.max(0, ...this.ps.map(p => p.score)) }; }
  snap() { return { X: Math.round(this.X * 10) / 10, s: Math.round(this.speed), tl: Math.round(this.tl * 100) / 100, p: this.ps.map(p => [Math.round(p.y * 10) / 10, Math.round(p.vy), p.alive ? 1 : 0, p.score, p.ack || 0]) }; }
}
