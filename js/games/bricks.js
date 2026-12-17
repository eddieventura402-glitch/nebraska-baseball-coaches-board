// Brick Smash: drag (or arrow keys) to move the paddle, bounce the ball, clear every brick. 3 lives.
// Each level adds rows and speed; some bricks take 2 hits; power-ups: wide paddle, multi-ball, slow ball.
export default {
  size: [600, 900],
  howto: ['<b>Drag</b> anywhere (or use <b>arrow keys</b>) to move the paddle', 'Where the ball hits the paddle sets its angle', 'Catch falling power-ups: <b>wide</b>, <b>multi-ball</b>, <b>slow</b>', 'Clear all bricks to reach the next level. You have <b>3 lives</b>'],
  badges: [
    { id: 'l2', name: 'Wrecking Ball', desc: 'Clear level 1', test: (s) => s.level >= 2 },
    { id: 'l4', name: 'Demolition Crew', desc: 'Reach level 4', test: (s) => s.level >= 4 },
    { id: 'k5', name: 'Brick Layer... Remover', desc: 'Score 5,000 in one game', test: (s, sc) => sc >= 5000 },
    { id: 'multi', name: 'Juggler', desc: 'Have 3 balls in play at once', test: (s) => s.maxBalls >= 3 },
  ],
  create(api) {
    const W = 600, H = 900, PY = 830; let pw = 110, px = 300, target = 300, keys = { left: 0, right: 0 };
    let level = 1, lives = 3, balls = [], bricks = [], drops = [], parts = [], wideT = 0, slowT = 0, maxBalls = 1, waitLaunch = true, overT = -1, shake = 0;
    const COLORS = ['#ff4f5e', '#ff8a1f', '#ffd23f', '#2ee6c8', '#4f9bff', '#9b7bff', '#ff4f9a'];
    function build() {
      bricks = []; const rows = Math.min(9, 4 + level), cols = 8, bw = 64, bh = 26, gx = (W - cols * (bw + 6) + 6) / 2;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { if (level >= 3 && (r + c + level) % 7 === 0) continue;
        bricks.push({ x: gx + c * (bw + 6), y: 110 + r * (bh + 6), w: bw, h: bh, hp: level >= 2 && r < Math.min(3, level - 1) ? 2 : 1, c: COLORS[r % COLORS.length] }); }
      resetBall();
    }
    const baseSpeed = () => 430 + level * 35;
    function resetBall() { balls = [{ x: px, y: PY - 20, vx: 0, vy: 0 }]; waitLaunch = true; }
    function launch() { if (!waitLaunch) return; waitLaunch = false; const a = -Math.PI / 2 + (api.rnd() - 0.5) * 0.6; const s = baseSpeed(); balls[0].vx = Math.cos(a) * s; balls[0].vy = Math.sin(a) * s; api.sfx.tap(); }
    function burst(x, y, c) { for (let i = 0; i < 10; i++) { const a = api.rnd() * 7; parts.push({ x, y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160 - 60, t: 0, c }); } }
    build(); api.hud('Level 1 · ♥♥♥');
    const hud = () => api.hud('Level ' + level + ' · ' + '♥'.repeat(Math.max(0, lives)));
    return {
      input(e) {
        if (e.type === 'down' || (e.type === 'move' && e.pressed)) { target = e.x; if (e.type === 'down') launch(); }
        else if (e.type === 'move' && !('ontouchstart' in window)) target = e.x; // mouse: follow without pressing
        else if (e.type === 'key') { if (e.key === 'left' || e.key === 'right') keys[e.key] = e.down ? 1 : 0; if (e.key === 'action' || e.key === 'up') launch(); }
      },
      update(dt) {
        if (overT >= 0) { overT += dt; if (overT > 0.8) api.over({ level, maxBalls }); return; }
        wideT = Math.max(0, wideT - dt); slowT = Math.max(0, slowT - dt); shake = Math.max(0, shake - dt * 3);
        pw += ((wideT > 0 ? 170 : 110) - pw) * Math.min(1, dt * 8);
        if (keys.left || keys.right) target = px + (keys.right - keys.left) * 900 * dt;
        px += (Math.max(pw / 2, Math.min(W - pw / 2, target)) - px) * Math.min(1, dt * 18);
        for (const p of parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; } parts = parts.filter(p => p.t < 0.6);
        for (const d of drops) d.y += 220 * dt;
        drops = drops.filter(d => { if (d.y > PY - 12 && d.y < PY + 16 && Math.abs(d.x - px) < pw / 2 + 14) { api.sfx.cheer(); api.addScore(50);
            if (d.k === 'wide') wideT = 12; else if (d.k === 'slow') slowT = 8; else { const b = balls[0] || { x: px, y: PY - 20, vx: 0, vy: -baseSpeed() }; for (const a of [-0.5, 0.5]) { const s = Math.hypot(b.vx, b.vy) || baseSpeed(); balls.push({ x: b.x, y: b.y, vx: Math.sin(a) * s, vy: -Math.cos(a) * s }); } maxBalls = Math.max(maxBalls, balls.length); }
            return false; } return d.y < H + 20; });
        if (waitLaunch) { balls[0].x = px; balls[0].y = PY - 20; return; }
        const sk = slowT > 0 ? 0.65 : 1;
        for (const b of balls) {
          const steps = 3; for (let s = 0; s < steps; s++) {
            b.x += b.vx * dt * sk / steps; b.y += b.vy * dt * sk / steps;
            if (b.x < 10) { b.x = 10; b.vx = Math.abs(b.vx); api.sfx.hit(); } if (b.x > W - 10) { b.x = W - 10; b.vx = -Math.abs(b.vx); api.sfx.hit(); }
            if (b.y < 10) { b.y = 10; b.vy = Math.abs(b.vy); api.sfx.hit(); }
            if (b.vy > 0 && b.y > PY - 10 && b.y < PY + 12 && Math.abs(b.x - px) < pw / 2 + 8) { const k = (b.x - px) / (pw / 2); const sp = Math.min(baseSpeed() * 1.5, Math.hypot(b.vx, b.vy) * 1.01); const a = k * 1.05; b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp; b.y = PY - 10; api.sfx.hit(); }
            for (const br of bricks) { if (br.hp <= 0) continue; if (b.x > br.x - 9 && b.x < br.x + br.w + 9 && b.y > br.y - 9 && b.y < br.y + br.h + 9) {
                const ox = Math.min(b.x - (br.x - 9), br.x + br.w + 9 - b.x), oy = Math.min(b.y - (br.y - 9), br.y + br.h + 9 - b.y); if (ox < oy) b.vx = -b.vx; else b.vy = -b.vy;
                br.hp--; api.sfx.brick(); if (br.hp <= 0) { api.addScore(10 * level); burst(br.x + br.w / 2, br.y + br.h / 2, br.c); shake = 0.3; if (api.rnd() < 0.12) drops.push({ x: br.x + br.w / 2, y: br.y, k: ['wide', 'multi', 'slow'][Math.floor(api.rnd() * 3)] }); }
                else api.addScore(5); break; } }
          }
        }
        balls = balls.filter(b => b.y < H + 20);
        if (!balls.length) { lives--; api.sfx.over(); api.vibrate(100); hud(); if (lives <= 0) { overT = 0; return; } resetBall(); }
        if (bricks.every(b => b.hp <= 0)) { level++; api.addScore(250); api.sfx.cheer(); hud(); build(); }
      },
      draw(g, t) {
        const sx = shake ? (api.rnd() - 0.5) * 6 * shake : 0; g.save(); g.translate(sx, 0);
        const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#24124a'); bg.addColorStop(1, '#0c0e24'); g.fillStyle = bg; g.fillRect(-10, 0, W + 20, H);
        g.fillStyle = 'rgba(255,255,255,.04)'; for (let i = 0; i < 30; i++) g.fillRect((i * 97) % W, (i * 53) % H, 2, 2);
        for (const br of bricks) { if (br.hp <= 0) continue; g.fillStyle = br.c; g.globalAlpha = br.hp > 1 ? 1 : 0.92; g.beginPath(); g.roundRect ? g.roundRect(br.x, br.y, br.w, br.h, 6) : g.rect(br.x, br.y, br.w, br.h); g.fill();
          g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(br.x + 4, br.y + 4, br.w - 8, 4); if (br.hp > 1) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(br.x + 3, br.y + 3, br.w - 6, br.h - 6); } }
        g.globalAlpha = 1;
        for (const p of parts) { g.globalAlpha = 1 - p.t / 0.6; g.fillStyle = p.c; g.fillRect(p.x - 3, p.y - 3, 6, 6); } g.globalAlpha = 1;
        for (const d of drops) { g.fillStyle = d.k === 'wide' ? '#2ee6c8' : d.k === 'multi' ? '#ff4f9a' : '#4f9bff'; g.beginPath(); g.arc(d.x, d.y, 14, 0, 7); g.fill(); g.fillStyle = '#10122b'; g.font = '16px "Lilita One"'; g.textAlign = 'center'; g.fillText(d.k === 'wide' ? 'W' : d.k === 'multi' ? 'M' : 'S', d.x, d.y + 6); }
        g.fillStyle = api.skin(); g.beginPath(); g.roundRect ? g.roundRect(px - pw / 2, PY, pw, 16, 8) : g.rect(px - pw / 2, PY, pw, 16); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(px - pw / 2 + 8, PY + 3, pw - 16, 3);
        for (const b of balls) { g.fillStyle = slowT > 0 ? '#9fd0ff' : '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 12; g.beginPath(); g.arc(b.x, b.y, 9, 0, 7); g.fill(); g.shadowBlur = 0; }
        if (waitLaunch && overT < 0) { g.fillStyle = 'rgba(255,255,255,' + (0.6 + 0.4 * Math.sin(t * 5)) + ')'; g.font = '24px "Lilita One"'; g.textAlign = 'center'; g.fillText(api.demo ? '' : 'Tap to launch', W / 2, PY - 60); }
        g.restore();
      },
    };
  },
};
