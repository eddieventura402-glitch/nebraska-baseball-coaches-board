// Star Swarm: everyone flies a ship along the bottom and blasts waves of swooping alien bugs together.
// Original game for GAME NIGHT (arcade space-shooter style; original names and art). Pure simulation, runs on the host.
// Phones steer (thumb slide sets the ship's x); ships fire on their own. Kills fill a BOOST meter for rapid fire.
// Boss bugs can dive and catch a ship in a tractor beam; shooting that boss frees the pilot (+rescue bonus).
// Getting hit costs your streak and 2.5 s, never your game. Most points when the clock runs out wins.
export const SW = {
  W: 1200, H: 1000, shipY: 925, shipR: 24, shipSpeed: 1500,
  fire: 0.3, fireBoost: 0.09, bulletV: 1300, maxShots: 4, boostTime: 4.5, boostPerKill: 0.12,
  enemyR: 27, eBulletV: 560, maxEBullets: 18, lives: 2, formFire: 2.4,
  respawn: 2.5, shield: 2, countdown: 3, waveBreak: 2.2, catchHold: 14,
  lengths: { short: 60, normal: 90, long: 120 },
  pts: { bee: [50, 100], fly: [80, 160], boss: [150, 400] }, rescue: 500,
};
const KIND = ['bee', 'fly', 'boss'];
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (u) => u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u);
const bez = (a, c, b, u) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * c + u * u * b;

export class SwarmSim {
  constructor({ players, mode, length = 'normal', seed }) {
    this.mode = mode === 'teams' ? 'teams' : 'ffa'; this.r = rng(seed ?? Math.floor(Math.random() * 1e9));
    const n = players.length;
    this.ps = players.map((p, i) => { const x = Math.round(SW.W * (i + 1) / (n + 1)); return { id: p.id, team: p.team || null, x, tx: x, st: 'ok', t: 0, shield: 0, fireT: i * 0.04, score: 0, kills: 0, streak: 0, best: 0, boost: 0, boostT: 0, hits: 0, rescues: 0, caughtBy: null, bk: 0, lives: SW.lives }; });
    this.players = this.ps.map(p => p.id); this.time = SW.lengths[length] || SW.lengths.normal;
    this.stage = 'countdown'; this.clock = SW.countdown; this.t = 0; this.wave = 0; this.waveT = 0; this.events = []; this.snapEvery = 1 / 20;
    this.en = []; this.shots = []; this.eShots = []; this.nid = 1; this.diveT = 2; this.beam = null; this.killsTotal = 0; this.conn = {}; this.fireT = 2;
  }
  layout() { return { W: SW.W, H: SW.H, shipY: SW.shipY, time: this.time }; }
  setConnected(m) { this.conn = m || {}; }
  setInput(pid, m) {
    const p = this.ps.find(x => x.id === pid); if (!p || !m) return;
    if (typeof m.x === 'number' && isFinite(m.x)) p.tx = clamp(m.x, SW.shipR, SW.W - SW.shipR);
    if (m.bk && m.bk !== p.bk) { p.bk = m.bk; if (this.stage === 'live' && p.st === 'ok' && p.boost >= 1) { p.boost = 0; p.boostT = SW.boostTime; this.events.push({ e: 'boost', pid }); } }
  }
  // ---------- waves ----------
  _wave() {
    this.wave++; const w = this.wave; const rows = [['boss', Math.min(4, 1 + Math.ceil(w / 2))], ['fly', Math.min(10, 6 + w)], ['fly', w >= 3 ? Math.min(10, 4 + w) : 0], ['bee', Math.min(12, 8 + w)], ['bee', Math.min(12, 6 + w)]];
    let gi = 0;
    rows.forEach(([k, n], ri) => {
      for (let c = 0; c < n; c++) {
        const side = (gi + c) % 2 ? 1 : -1; const delay = 0.5 + ri * 0.55 + c * 0.11;
        const e = { id: this.nid++, k, hp: k === 'boss' ? 2 : 1, row: ri, col: c, n, x: side < 0 ? -60 : SW.W + 60, y: 260 + this.r() * 120, st: 'wait', u: 0, delay, side, cap: null };
        this.en.push(e);
      }
      gi += n;
    });
    this.diveT = 3; this.events.push({ e: 'wave', n: w });
  }
  _slot(e) { const sp = e.k === 'boss' ? 120 : 84; const sway = Math.sin(this.t * 0.9) * 46; return [SW.W / 2 + (e.col - (e.n - 1) / 2) * sp + sway, 110 + e.row * 66]; }
  _speedK() { return 1.1 + Math.min(1.0, (this.wave - 1) * 0.16); }
  _startDive(e, beam) {
    const live = this.ps.filter(p => p.st === 'ok'); const tgt = live.length ? live[Math.floor(this.r() * live.length)] : null;
    e.st = beam ? 'beamIn' : 'dive'; e.u = 0; e.x0 = e.x; e.y0 = e.y; e.tx = tgt ? tgt.x : SW.W * this.r(); e.dir = this.r() < 0.5 ? -1 : 1; e.fired = 0;
    e.dur = (beam ? 1.6 : 2.7) / this._speedK();
  }
  _fireAt(e) {
    if (this.eShots.length >= SW.maxEBullets) return; const live = this.ps.filter(p => p.st === 'ok'); if (!live.length) return;
    const tgt = live.reduce((a, b) => Math.abs(b.x - e.x) < Math.abs(a.x - e.x) ? b : a); const dx = tgt.x - e.x + (this.r() - 0.5) * 120, dy = SW.shipY - e.y; const d = Math.hypot(dx, dy) || 1;
    const v = SW.eBulletV * (0.9 + 0.1 * this._speedK()); this.eShots.push({ x: e.x, y: e.y + 20, vx: dx / d * v, vy: dy / d * v });
  }
  // ---------- step ----------
  step(dt) {
    if (this.stage === 'final') return; this.t += dt;
    if (this.stage === 'countdown') { this.clock -= dt; this._ships(dt, false); if (this.clock <= 0) { this.stage = 'live'; this.clock = this.time; this.events.push({ e: 'go' }); this._wave(); } return; }
    this.clock -= dt; if (this.clock <= 0) return this._end();
    this._ships(dt, true); this._enemies(dt); this._bullets(dt);
    if (!this.en.length) { this.waveT += dt; if (this.waveT > SW.waveBreak) { this.waveT = 0; this._wave(); } }
  }
  _ships(dt, live) {
    for (const p of this.ps) {
      const away = this.conn[p.id] === false;
      if (p.st === 'out') continue;
      if (p.st === 'dead') { p.t -= dt; if (p.t <= 0) { p.st = 'ok'; p.shield = SW.shield; this.events.push({ e: 'spawn', pid: p.id }); } continue; }
      if (p.st === 'caught') { p.t -= dt; const b = this.en.find(e => e.id === p.caughtBy); if (b) p.x = b.x; if (p.t <= 0 || !b) { this._free(p, null); if (p.t <= 0) { p.lives--; this.events.push({ e: 'boom', pid: p.id, x: Math.round(p.x), y: SW.shipY, lives: p.lives }); if (p.lives <= 0) { p.st = 'out'; this.events.push({ e: 'out', pid: p.id }); if (this.ps.every(q => q.st === 'out')) this._end(); } } } continue; }
      const d = p.tx - p.x; const m = SW.shipSpeed * dt; p.x += Math.abs(d) <= m ? d : Math.sign(d) * m;
      p.shield = Math.max(0, p.shield - dt); p.boostT = Math.max(0, p.boostT - dt);
      if (!live || away) continue;
      p.fireT -= dt;
      if (p.fireT <= 0) {
        const boost = p.boostT > 0; const mine = this.shots.filter(s => s.pid === p.id).length;
        if (boost || mine < SW.maxShots) {
          p.fireT = boost ? SW.fireBoost : SW.fire;
          if (boost) { this.shots.push({ x: p.x - 12, y: SW.shipY - 30, pid: p.id }, { x: p.x + 12, y: SW.shipY - 30, pid: p.id }); }
          else this.shots.push({ x: p.x, y: SW.shipY - 30, pid: p.id });
        } else p.fireT = 0.05;
      }
    }
  }
  _enemies(dt) {
    const K = this._speedK();
    this.diveT -= dt;
    const inForm = this.en.filter(e => e.st === 'form');
    if (this.diveT <= 0 && inForm.length) {
      this.diveT = Math.max(0.55, 2.0 - this.wave * 0.22) * (0.7 + this.r() * 0.6);
      const nDive = this.wave >= 4 && this.r() < 0.4 ? 3 : this.wave >= 2 && this.r() < 0.4 ? 2 : 1;
      for (let i = 0; i < nDive; i++) {
        const pool = this.en.filter(e => e.st === 'form'); if (!pool.length) break;
        const bosses = pool.filter(e => e.k === 'boss' && !e.cap);
        const canBeam = !this.beam && bosses.length && this.ps.some(p => p.st === 'ok') && this.r() < 0.35;
        if (canBeam) this._startDive(bosses[Math.floor(this.r() * bosses.length)], true);
        else this._startDive(pool[Math.floor(this.r() * pool.length)], false);
      }
    }
    this.fireT -= dt; // bugs in formation take potshots too
    if (this.fireT <= 0) { this.fireT = Math.max(0.9, SW.formFire - this.wave * 0.15) * (0.6 + this.r() * 0.8); const f = this.en.filter(e => e.st === 'form'); if (f.length) this._fireAt(f[Math.floor(this.r() * f.length)]); }
    for (const e of this.en) {
      if (e.st === 'wait') { e.delay -= dt; if (e.delay <= 0) { e.st = 'enter'; e.u = 0; e.x0 = e.x; e.y0 = e.y; } continue; }
      if (e.st === 'enter') {
        e.u += dt / 1.9 * K; const [sx, sy] = this._slot(e); const u = Math.min(1, e.u);
        e.x = bez(e.x0, SW.W / 2 + e.side * 260, sx, u); e.y = bez(e.y0, 640, sy, u);
        if (e.u >= 1) e.st = 'form'; continue;
      }
      if (e.st === 'form') { const [sx, sy] = this._slot(e); e.x += (sx - e.x) * Math.min(1, dt * 8); e.y += (sy - e.y) * Math.min(1, dt * 8); continue; }
      if (e.st === 'dive') {
        e.u += dt / e.dur; const u = e.u;
        e.x = e.x0 + (e.tx - e.x0) * ease(u * 1.15) + Math.sin(u * Math.PI * 2) * 150 * e.dir; e.y = e.y0 + (SW.H + 90 - e.y0) * u + Math.sin(u * Math.PI) * -60;
        if (e.fired < (this.wave >= 4 ? 3 : 2) && u > 0.18 + e.fired * 0.22) { e.fired++; this._fireAt(e); }
        if (e.y > SW.H + 60) { e.st = 'back'; e.x = clamp(e.x, 40, SW.W - 40); e.y = -50; e.u = 0; e.x0 = e.x; e.y0 = e.y; }
        continue;
      }
      if (e.st === 'beamIn') {
        e.u += dt / e.dur; const u = Math.min(1, e.u); e.x = e.x0 + (e.tx - e.x0) * ease(u); e.y = e.y0 + (560 - e.y0) * ease(u);
        if (e.u >= 1) { e.st = 'beam'; e.u = 0; this.beam = { id: e.id, t: 0 }; this.events.push({ e: 'beam', x: e.x }); }
        continue;
      }
      if (e.st === 'beam') {
        e.u += dt; const b = this.beam;
        if (b && b.id === e.id) {
          b.t = e.u;
          if (e.u > 0.5 && e.u < 2.6 && !e.cap) {
            const victim = this.ps.find(p => p.st === 'ok' && p.shield <= 0 && Math.abs(p.x - e.x) < 70);
            if (victim) { e.cap = victim.id; victim.st = 'caught'; victim.caughtBy = e.id; victim.t = SW.catchHold; victim.streak = 0; this.events.push({ e: 'caught', pid: victim.id, x: e.x }); e.u = Math.max(e.u, 2.2); }
          }
        }
        if (e.u > 2.8) { if (this.beam?.id === e.id) this.beam = null; e.st = 'rise'; e.u = 0; e.x0 = e.x; e.y0 = e.y; }
        continue;
      }
      if (e.st === 'rise' || e.st === 'back') {
        e.u += dt / (e.st === 'rise' ? 1.3 : 1.5); const [sx, sy] = this._slot(e); const u = ease(e.u);
        e.x = e.x0 + (sx - e.x0) * u; e.y = e.y0 + (sy - e.y0) * u; if (e.u >= 1) e.st = 'form';
      }
    }
  }
  _bullets(dt) {
    const R2 = (SW.enemyR + 6) ** 2;
    for (const s of this.shots) {
      s.y -= SW.bulletV * dt; if (s.y < -30) { s.dead = true; continue; }
      for (const e of this.en) {
        if (e.dead || e.st === 'wait') continue; const dx = e.x - s.x, dy = e.y - s.y; if (dx * dx + dy * dy > R2) continue;
        s.dead = true; e.hp--; const p = this.ps.find(q => q.id === s.pid);
        if (e.hp > 0) { this.events.push({ e: 'ding', x: e.x, y: e.y, pid: s.pid }); break; }
        this._kill(e, p); break;
      }
    }
    this.shots = this.shots.filter(s => !s.dead); this.en = this.en.filter(e => !e.dead);
    for (const b of this.eShots) {
      b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > SW.H + 30 || b.x < -30 || b.x > SW.W + 30) { b.dead = true; continue; }
      for (const p of this.ps) { if (p.st !== 'ok' || p.shield > 0) continue; if (Math.abs(b.y - SW.shipY) < 26 && Math.abs(b.x - p.x) < SW.shipR) { b.dead = true; this._hit(p); break; } }
    }
    this.eShots = this.eShots.filter(b => !b.dead);
    for (const e of this.en) {
      if (e.st !== 'dive' && e.st !== 'beam' && e.st !== 'beamIn') continue; if (Math.abs(e.y - SW.shipY) > 44) continue;
      for (const p of this.ps) { if (p.st !== 'ok' || p.shield > 0) continue; if (Math.abs(e.x - p.x) < SW.shipR + SW.enemyR - 8) { this._hit(p); if (e.st === 'dive') { e.dead = true; this.events.push({ e: 'pop', x: e.x, y: e.y, k: e.k }); } break; } }
    }
    this.en = this.en.filter(e => !e.dead);
  }
  _kill(e, p) {
    e.dead = true; this.killsTotal++; const moving = e.st !== 'form' && e.st !== 'enter';
    let pts = SW.pts[e.k][moving ? 1 : 0];
    if (p) { p.kills++; p.streak++; p.best = Math.max(p.best, p.streak); const mult = p.streak >= 20 ? 2 : p.streak >= 10 ? 1.5 : 1; pts = Math.round(pts * mult / 10) * 10; p.score += pts; if (p.boostT <= 0) p.boost = Math.min(1, p.boost + SW.boostPerKill); }
    this.events.push({ e: 'kill', x: Math.round(e.x), y: Math.round(e.y), k: e.k, pid: p?.id, pts, big: e.k === 'boss' || moving });
    if (e.cap) { const c = this.ps.find(q => q.id === e.cap); if (c && c.st === 'caught' && c.caughtBy === e.id) this._free(c, p); }
    if (this.beam?.id === e.id) this.beam = null;
  }
  _free(c, by) {
    const b = this.en.find(e => e.id === c.caughtBy); if (b) b.cap = null;
    c.st = 'ok'; c.caughtBy = null; c.shield = SW.shield; c.y = SW.shipY;
    if (by && by.id !== c.id) { by.score += SW.rescue; by.rescues++; this.events.push({ e: 'rescue', pid: by.id, who: c.id, x: c.x }); }
    else this.events.push({ e: 'spawn', pid: c.id });
  }
  _hit(p) { p.lives--; p.streak = 0; p.hits++; p.boostT = 0; this.events.push({ e: 'boom', pid: p.id, x: Math.round(p.x), y: SW.shipY, lives: p.lives });
    if (p.lives <= 0) { p.st = 'out'; this.events.push({ e: 'out', pid: p.id }); if (this.ps.every(q => q.st === 'out')) this._end(); } else { p.st = 'dead'; p.t = SW.respawn; } }
  _end() { if (this.stage === 'final') return; this.stage = 'final'; this.clock = 0; this.events.push({ e: 'end' }); }
  // ---------- results ----------
  ranking() { return this.ps.slice().sort((a, b) => (b.score - a.score) || (b.kills - a.kills)).map(p => ({ id: p.id, key: p.score })); }
  summary() {
    const final = this.stage === 'final';
    return { stage: this.stage, clock: Math.max(0, Math.ceil(this.clock)), wave: this.wave, score: Object.fromEntries(this.ps.map(p => [p.id, p.score])), lives: Object.fromEntries(this.ps.map(p => [p.id, Math.max(0, p.lives)])),
      teamScore: this.mode === 'teams' ? { red: this.ps.filter(p => p.team === 'red').reduce((a, p) => a + p.score, 0), blue: this.ps.filter(p => p.team === 'blue').reduce((a, p) => a + p.score, 0) } : null,
      detail: final ? Object.fromEntries(this.ps.map(p => [p.id, p.score.toLocaleString('en-US') + ' pts · ' + p.kills + ' blasted' + (p.rescues ? ' · ' + p.rescues + ' rescued' : '')])) : null,
      sub: final ? 'Reached wave ' + Math.max(1, this.wave) + ' · ' + this.killsTotal + ' bugs blasted' : null, again: 'Play again' };
  }
  // compact snapshot: ships [x, state(0 dead,1 ok,2 caught,3 shielded), boosting, boost%, streak], enemies [id, kind, x, y, hp, moving], shots [x,y], enemy shots [x,y]
  snap() {
    const S = this.ps.map(p => [Math.round(p.x), p.st === 'dead' || p.st === 'out' ? 0 : p.st === 'caught' ? 2 : p.shield > 0 ? 3 : 1, p.boostT > 0 ? 1 : 0, Math.round(p.boost * 100), p.streak, Math.max(0, p.lives)]);
    const E = []; for (const e of this.en) if (e.st !== 'wait') E.push(e.id, KIND.indexOf(e.k), Math.round(e.x), Math.round(e.y), e.hp, e.st === 'form' ? 0 : 1);
    const B = []; for (const s of this.shots) B.push(Math.round(s.x), Math.round(s.y));
    const Q = []; for (const b of this.eShots) Q.push(Math.round(b.x), Math.round(b.y));
    return { c: Math.max(0, Math.round(this.clock * 10) / 10), w: this.wave, S, E, B, Q, bm: this.beam ? [this.beam.id, Math.round(this.beam.t * 100) / 100] : 0, cap: this.ps.filter(p => p.st === 'caught').map(p => [this.ps.indexOf(p), p.caughtBy]) };
  }
  addNightStats(st) {
    const s = st.swarm ||= { kills: {}, rescues: {}, best: null, streak: null };
    for (const p of this.ps) { s.kills[p.id] = (s.kills[p.id] || 0) + p.kills; s.rescues[p.id] = (s.rescues[p.id] || 0) + p.rescues; if (p.score > 0 && (!s.best || p.score > s.best.n)) s.best = { pid: p.id, n: p.score }; if (p.best >= 5 && (!s.streak || p.best > s.streak.n)) s.streak = { pid: p.id, n: p.best }; }
  }
}
export function swarmResults(stats, players, pub, top) {
  const s = stats.swarm, hl = [], awards = []; if (!s) return { hl, awards };
  if (s.best && players[s.best.pid]) hl.push({ key: 'swarm', game: 'swarm', title: 'TOP STAR SWARM SCORE', value: s.best.n.toLocaleString('en-US') + ' points', who: players[s.best.pid].name, detail: 'Star Swarm · one round' });
  const k = top(s.kills); if (k) awards.push({ key: 'sniper', game: 'swarm', title: 'Bug Blaster', who: pub(players[k.id]), detail: k.v + ' bugs blasted' });
  const r = top(s.rescues); if (r) awards.push({ key: 'wall', game: 'swarm', title: 'Space Hero', who: pub(players[r.id]), detail: r.v + (r.v === 1 ? ' rescue' : ' rescues') });
  if (s.streak && players[s.streak.pid]) awards.push({ key: 'streak', game: 'swarm', title: 'Hot Blaster', who: pub(players[s.streak.pid]), detail: s.streak.n + ' in a row' });
  return { hl, awards };
}
