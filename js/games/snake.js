// Snake Bite: classic snake. Swipe, arrow keys / WASD, or tap the side you want to turn toward.
// Speeds up as you grow; a golden apple shows up now and then for 50 points (grab it before it fades).
const COLS = 20, ROWS = 28, CELL = 30, OX = 0, OY = 30;
export default {
  size: [600, 900],
  howto: ['<b>Swipe</b>, use the <b>arrow keys</b>, or <b>tap</b> where you want to go', 'Eat apples to grow: <b>10</b> points each', '<b>Golden apples</b> are worth 50, but they fade fast', 'Don\'t hit the walls or your own tail'],
  badges: [
    { id: 'ten', name: 'Snack Time', desc: 'Eat 10 apples in one game', test: (s) => s.apples >= 10 },
    { id: 'thirty', name: 'Long Boi', desc: 'Eat 30 apples in one game', test: (s) => s.apples >= 30 },
    { id: 'sixty', name: 'Anaconda', desc: 'Eat 60 apples in one game', test: (s) => s.apples >= 60 },
    { id: 'gold', name: 'Gold Digger', desc: 'Eat 3 golden apples in one game', test: (s) => s.golden >= 3 },
  ],
  create(api) {
    let snake = [{ x: 10, y: 20 }, { x: 10, y: 21 }, { x: 10, y: 22 }], dir = { x: 0, y: -1 }, queue = [], acc = 0, apples = 0, golden = 0, dead = false, deadT = 0;
    let food = null, gold = null, goldT = 0, pulse = 0, popups = [];
    const free = () => { for (let k = 0; k < 500; k++) { const p = { x: Math.floor(api.rnd() * COLS), y: Math.floor(api.rnd() * ROWS) }; if (!snake.some(s => s.x === p.x && s.y === p.y) && !(food && food.x === p.x && food.y === p.y)) return p; } return { x: 0, y: 0 }; };
    food = free();
    const speed = () => Math.min(16, 7 + apples * 0.22);
    function turn(d) { const last = queue.length ? queue[queue.length - 1] : dir; if (d.x === -last.x && d.y === -last.y) return; if (d.x === last.x && d.y === last.y) return; if (queue.length < 3) queue.push(d); }
    const D = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
    function step() {
      if (queue.length) dir = queue.shift();
      const h = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (h.x < 0 || h.y < 0 || h.x >= COLS || h.y >= ROWS || snake.slice(0, -1).some(s => s.x === h.x && s.y === h.y)) { dead = true; api.sfx.hit(); api.vibrate(120); return; }
      snake.unshift(h);
      if (h.x === food.x && h.y === food.y) { apples++; api.addScore(10); api.sfx.eat(); popups.push({ x: h.x, y: h.y, t: 0, txt: '+10' }); food = free(); if (!gold && apples % 7 === 0) { gold = free(); goldT = 6; } }
      else if (gold && h.x === gold.x && h.y === gold.y) { golden++; api.addScore(50); api.sfx.cheer(); popups.push({ x: h.x, y: h.y, t: 0, txt: '+50', g: true }); gold = null; snake.push({ ...snake[snake.length - 1] }); }
      else snake.pop();
      api.hud(apples + (apples === 1 ? ' apple' : ' apples') + (golden ? ' · ' + golden + ' golden' : ''));
    }
    return {
      input(e) {
        if (e.type === 'swipe') turn(D[e.dir]);
        else if (e.type === 'key' && e.down && D[e.key]) turn(D[e.key]);
        else if (e.type === 'down') { // tap: turn toward the tap, across the current direction
          const hx = OX + (snake[0].x + 0.5) * CELL, hy = OY + (snake[0].y + 0.5) * CELL; const cur = queue.length ? queue[queue.length - 1] : dir;
          if (cur.x !== 0) turn(e.y < hy ? D.up : D.down); else turn(e.x < hx ? D.left : D.right);
        }
      },
      update(dt) {
        pulse += dt; for (const p of popups) p.t += dt; popups = popups.filter(p => p.t < 0.8);
        if (dead) { deadT += dt; if (deadT > 0.7) api.over({ apples, golden, length: snake.length }); return; }
        if (gold) { goldT -= dt; if (goldT <= 0) gold = null; }
        acc += dt * speed(); while (acc >= 1 && !dead) { acc -= 1; step(); }
      },
      draw(g, t) {
        g.fillStyle = '#0c1a24'; g.fillRect(0, 0, 600, 900);
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { g.fillStyle = (x + y) % 2 ? '#112634' : '#0f2230'; g.fillRect(OX + x * CELL, OY + y * CELL, CELL, CELL); }
        g.strokeStyle = 'rgba(46,230,200,.35)'; g.lineWidth = 3; g.strokeRect(OX + 1.5, OY + 1.5, COLS * CELL - 3, ROWS * CELL - 3);
        const ap = (p, c, r) => { const cx = OX + (p.x + 0.5) * CELL, cy = OY + (p.y + 0.5) * CELL; g.fillStyle = c; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(cx - r * 0.35, cy - r * 0.35, r * 0.3, 0, 7); g.fill(); g.strokeStyle = '#3d8f2f'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + 3, cy - r - 6); g.stroke(); };
        ap(food, '#ff4f5e', 11 + Math.sin(pulse * 6) * 1.2);
        if (gold) { g.globalAlpha = goldT < 2 ? 0.4 + 0.6 * Math.abs(Math.sin(t * 10)) : 1; ap(gold, '#ffd23f', 12 + Math.sin(pulse * 8) * 1.5); g.globalAlpha = 1; }
        const col = api.skin();
        snake.forEach((s, i) => { const k = 1 - i / (snake.length + 6) * 0.5; g.fillStyle = col; g.globalAlpha = dead ? 0.5 + 0.5 * Math.sin(t * 20) : 0.55 + 0.45 * k;
          const pad = i === 0 ? 1 : 3; g.beginPath(); g.roundRect ? g.roundRect(OX + s.x * CELL + pad, OY + s.y * CELL + pad, CELL - pad * 2, CELL - pad * 2, 8) : g.rect(OX + s.x * CELL + pad, OY + s.y * CELL + pad, CELL - pad * 2, CELL - pad * 2); g.fill(); });
        g.globalAlpha = 1;
        const h = snake[0], hx = OX + (h.x + 0.5) * CELL, hy = OY + (h.y + 0.5) * CELL; const ex = dir.y !== 0 ? 6 : 0, ey = dir.x !== 0 ? 6 : 0;
        g.fillStyle = '#10122b'; for (const s of [-1, 1]) { g.beginPath(); g.arc(hx + ex * s + dir.x * 5, hy + ey * s + dir.y * 5, 3.4, 0, 7); g.fill(); }
        g.textAlign = 'center'; g.font = '26px "Lilita One"'; for (const p of popups) { g.globalAlpha = 1 - p.t / 0.8; g.fillStyle = p.g ? '#ffd23f' : '#fff'; g.fillText(p.txt, OX + (p.x + 0.5) * CELL, OY + p.y * CELL - p.t * 40); } g.globalAlpha = 1;
      },
    };
  },
};
