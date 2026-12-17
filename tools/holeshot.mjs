// Draw chosen holes to PNGs using the real course drawing (TV view).
import { chromium } from 'playwright-core';
const names = process.argv.slice(2); const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 620, height: 1020 } }); await p.goto('http://localhost:8787/'); 
for (const n of names) {
  const png = await p.evaluate(async (name) => { const { HOLES, spinBlades } = await import('/js/games/golf.js'); const h = HOLES.find(x => x.name === name);
    const c = document.createElement('canvas'); c.width = 600; c.height = 1000; const g = c.getContext('2d');
    g.fillStyle = '#1a0f3d'; g.fillRect(0, 0, 600, 1000); g.fillStyle = '#3ee36e'; g.beginPath(); h.outline.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill();
    g.fillStyle = 'rgba(255,255,255,.12)'; for (const [x0, y0, x1, y1] of (h.slope || [])) g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = '#2f8bff'; for (const [x0, y0, x1, y1] of (h.water || [])) g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = '#f4c27a'; for (const [x, y, r] of (h.sand || [])) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineCap = 'round'; for (const [a, b2, c2, d] of (h.walls || [])) { g.beginPath(); g.moveTo(a, b2); g.lineTo(c2, d); g.stroke(); }
    g.fillStyle = '#ff4f9a'; for (const [x, y, r] of (h.bumpers || [])) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.strokeStyle = '#ffd23f'; g.lineWidth = 10; for (const sp of (h.spin || [])) for (const [a, b2, c2, d] of spinBlades(sp, 0.3)) { g.beginPath(); g.moveTo(a, b2); g.lineTo(c2, d); g.stroke(); }
    g.lineWidth = 4; for (const [ix, iy, ox, oy] of (h.portal || [])) { g.strokeStyle = '#7a5cff'; g.beginPath(); g.arc(ix, iy, 20, 0, 7); g.stroke(); g.strokeStyle = '#55e6ff'; g.beginPath(); g.arc(ox, oy, 20, 0, 7); g.stroke(); g.setLineDash([8, 8]); g.beginPath(); g.moveTo(ix, iy); g.lineTo(ox, oy); g.stroke(); g.setLineDash([]); }
    g.fillStyle = '#000'; g.beginPath(); g.arc(h.cup[0], h.cup[1], 17, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(h.tee[0], h.tee[1], 11, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '28px sans-serif'; g.fillText(name + ' · par ' + h.par, 20, 45); return c.toDataURL(); }, n);
  (await import('node:fs')).writeFileSync('/tmp/holes-' + n.replace(/\W/g, '') + '.png', Buffer.from(png.split(',')[1], 'base64'));
}
await b.close();
