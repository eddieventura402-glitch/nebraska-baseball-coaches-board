import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1500, height: 1300 } }); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://localhost:8787/join/ABCD'); await p.waitForTimeout(400);
await p.evaluate(async () => {
  const { drawGolf } = await import('/js/games/b4draw.js'); const { HOLES } = await import('/js/games/golf.js'); await new Promise(r => setTimeout(r, 900));
  document.body.innerHTML = '<div id="g" style="display:grid;grid-template-columns:repeat(9,160px);gap:6px;background:#0a0620;padding:6px"></div>'; const g = document.getElementById('g');
  HOLES.forEach((h, i) => { const wrap = document.createElement('div'); wrap.style.cssText = 'color:#fff;font:12px sans-serif;text-align:center'; const cv = document.createElement('canvas'); cv.width = 160; cv.height = 250; wrap.appendChild(cv); wrap.append(i + ' ' + h.name + ' (' + h.tier[0] + ', par ' + h.par + ')'); g.appendChild(wrap);
    drawGolf(cv.getContext('2d'), 160, 250, i, { t: 0.6, b: [[h.tee[0], h.tee[1], 0, 0]] }, [{ id: 'a', name: 'A', color: '#ffd23f', me: true }], { pad: 4 }); });
});
await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/holes.png', fullPage: true }); await b.close();
