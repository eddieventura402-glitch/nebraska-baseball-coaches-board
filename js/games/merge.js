// Merge Up: 4x4 sliding number puzzle. Swipe or arrow keys; equal tiles merge and add their value to your score.
// Game over when no move is left. Undo once per game.
export default {
  size: [600, 900],
  howto: ['<b>Swipe</b> or use the <b>arrow keys</b> to slide every tile', 'Two tiles with the same number <b>merge</b> into one', 'Each merge adds its value to your score', 'Make <b>2048</b>, then keep going. No moves left = game over'],
  badges: [
    { id: 't256', name: 'Getting Somewhere', desc: 'Make a 256 tile', test: (s) => s.top >= 256 },
    { id: 't512', name: 'Halfway There', desc: 'Make a 512 tile', test: (s) => s.top >= 512 },
    { id: 't1024', name: 'Big Brain', desc: 'Make a 1024 tile', test: (s) => s.top >= 1024 },
    { id: 't2048', name: '2048!', desc: 'Make the 2048 tile', test: (s) => s.top >= 2048 },
  ],
  create(api) {
    const N = 4, S = 540, GAP = 14, CS = (S - GAP * (N + 1)) / N, X0 = 30, Y0 = 220;
    let cells = Array.from({ length: N * N }, () => null), idn = 1, top = 2, anim = 0, over = false, overT = 0, undo = null, undoUsed = false, won = false, bannerT = 0;
    const COL = { 2: '#f5efe0', 4: '#f1e4c3', 8: '#ffb24f', 16: '#ff8a1f', 32: '#ff6a4f', 64: '#ff4f5e', 128: '#ffd23f', 256: '#ffc81f', 512: '#ffbd00', 1024: '#2ee6c8', 2048: '#9b7bff' };
    const add = () => { const free = cells.map((c, i) => c ? -1 : i).filter(i => i >= 0); if (!free.length) return; const i = free[Math.floor(api.rnd() * free.length)]; cells[i] = { id: idn++, v: api.rnd() < 0.9 ? 2 : 4, from: i, born: 1 }; };
    add(); add();
    function canMove() { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const v = cells[r * N + c]?.v; if (!v) return true; if (c < N - 1 && cells[r * N + c + 1]?.v === v) return true; if (r < N - 1 && cells[(r + 1) * N + c]?.v === v) return true; } return false; }
    function move(dir) {
      if (over || anim > 0.05) return;
      const snap = cells.map(c => c && { ...c }); const sc0 = api.score();
      const lines = []; for (let k = 0; k < N; k++) { const l = []; for (let j = 0; j < N; j++) { const [r, c] = dir === 'left' ? [k, j] : dir === 'right' ? [k, N - 1 - j] : dir === 'up' ? [j, k] : [N - 1 - j, k]; l.push(r * N + c); } lines.push(l); }
      let moved = false, gained = 0, best = 0; const next = Array(N * N).fill(null);
      for (const l of lines) {
        const tiles = l.map(i => cells[i] && { ...cells[i], from: i }).filter(Boolean); let o = 0;
        for (let i = 0; i < tiles.length; i++) {
          const t = tiles[i]; const dest = l[o];
          if (i + 1 < tiles.length && tiles[i + 1].v === t.v) { const v = t.v * 2; next[dest] = { id: idn++, v, from: t.from, from2: tiles[i + 1].from, merged: 1 }; gained += v; best = Math.max(best, v); i++; }
          else next[dest] = { ...t, merged: 0, born: 0 };
          if (next[dest].from !== dest || next[dest].from2 != null) moved = true; o++;
        }
      }
      if (!moved) return;
      undo = { cells: snap, score: sc0 }; cells = next; anim = 1; if (gained) { api.addScore(gained); api.sfx.merge(Math.log2(best)); } else api.sfx.tap();
      if (best > top) { top = best; if (top >= 2048 && !won) { won = true; bannerT = 2.5; api.sfx.cheer(); } }
      add(); if (!canMove()) { over = true; }
    }
    api.hud('Best tile: 2');
    return {
      input(e) {
        if (e.type === 'swipe') move(e.dir); else if (e.type === 'key' && e.down && e.key !== 'action') move(e.key);
        else if (e.type === 'down' && e.y > 790 && e.y < 860 && Math.abs(e.x - 300) < 120 && undo && !undoUsed && !over) { cells = undo.cells; api.setScore(undo.score); undoUsed = true; undo = null; api.sfx.whiff(); }
      },
      update(dt) { anim = Math.max(0, anim - dt * 7); bannerT = Math.max(0, bannerT - dt); api.hud('Best tile: ' + top); if (over) { overT += dt; if (overT > 1.1) api.over({ top }); } },
      draw(g, t) {
        g.fillStyle = '#17143a'; g.fillRect(0, 0, 600, 900);
        g.textAlign = 'center'; g.fillStyle = '#ffd23f'; g.font = '64px "Lilita One"'; g.fillText('MERGE UP', 300, 120); g.fillStyle = '#b9bde8'; g.font = '700 20px Nunito'; g.fillText('Join the numbers to get to 2048', 300, 160);
        g.fillStyle = '#2b2560'; g.beginPath(); g.roundRect ? g.roundRect(X0, Y0, S, S, 22) : g.rect(X0, Y0, S, S); g.fill();
        const pos = (i) => [X0 + GAP + (i % N) * (CS + GAP), Y0 + GAP + Math.floor(i / N) * (CS + GAP)];
        for (let i = 0; i < N * N; i++) { const [x, y] = pos(i); g.fillStyle = '#3a3378'; g.beginPath(); g.roundRect ? g.roundRect(x, y, CS, CS, 14) : g.rect(x, y, CS, CS); g.fill(); }
        const k = 1 - anim; const ease = 1 - Math.pow(1 - k, 3);
        cells.forEach((c, i) => { if (!c) return; const [tx, ty] = pos(i); const [fx, fy] = pos(c.from); let x = fx + (tx - fx) * ease, y = fy + (ty - fy) * ease;
          let sc = 1; if (c.born && anim > 0) sc = k < 0.5 ? 0 : (k - 0.5) * 2; if (c.merged && anim > 0) sc = 1 + Math.sin(k * Math.PI) * 0.15;
          const s = CS * sc, ox = (CS - s) / 2; g.fillStyle = COL[c.v] || '#ff4f9a'; g.beginPath(); g.roundRect ? g.roundRect(x + ox, y + ox, s, s, 14) : g.rect(x + ox, y + ox, s, s); g.fill();
          if (sc > 0.3) { g.fillStyle = c.v <= 4 ? '#3a2f22' : c.v >= 1024 ? '#10122b' : '#fff'; const fs = c.v < 100 ? 54 : c.v < 1000 ? 46 : 36; g.font = Math.round(fs * sc) + 'px "Lilita One"'; g.fillText(c.v, x + CS / 2, y + CS / 2 + fs * 0.35 * sc); } });
        if (!undoUsed && undo && !over) { g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.roundRect ? g.roundRect(180, 790, 240, 64, 18) : g.rect(180, 790, 240, 64); g.fill(); g.fillStyle = '#fff'; g.font = '26px "Lilita One"'; g.fillText('↶ Undo (1 left)', 300, 832); }
        if (bannerT > 0) { g.globalAlpha = Math.min(1, bannerT); g.fillStyle = '#9b7bff'; g.font = '72px "Lilita One"'; g.fillText('2048!', 300, 500); g.globalAlpha = 1; }
        if (over) { g.fillStyle = 'rgba(10,10,30,.55)'; g.fillRect(X0, Y0, S, S); g.fillStyle = '#fff'; g.font = '48px "Lilita One"'; g.fillText('No moves left', 300, Y0 + S / 2 + 16); }
      },
    };
  },
};
