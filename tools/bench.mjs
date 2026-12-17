import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => console.log(m.text()));
await p.goto('http://localhost:8787/join/ABCD'); await p.waitForTimeout(500);
const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +(process.env.RATE || 1) });
await p.evaluate((wh) => { window.W = wh[0]; window.H = wh[1]; }, [process.env.CW || 740, process.env.CH || 620]);
await p.evaluate(async () => {
  const m = await import('/js/swarmplay.js'); const { FX } = await import('/js/games/draw.js');
  const cv = document.createElement('canvas'); cv.width = +(window.W || 740); cv.height = +(window.H || 620); document.body.appendChild(cv); const c = cv.getContext('2d');
  const E = []; for (let i = 0; i < 48; i++) E.push(i + 1, i % 3, 100 + (i % 12) * 84, 110 + Math.floor(i / 12) * 66, 1, i % 5 === 0 ? 1 : 0);
  const B = []; for (let i = 0; i < 30; i++) B.push(100 + i * 30, 300 + (i * 37) % 500); const Q = []; for (let i = 0; i < 10; i++) Q.push(200 + i * 70, 500);
  const f = { S: [[200, 1, 0, 50, 3], [500, 1, 1, 100, 0], [800, 3, 0, 0, 0], [1000, 1, 0, 0, 0]], E, B, Q, bm: 0, cap: [] };
  const ships = ['#ff3b5c', '#2f8bff', '#3ee36e', '#ffd23f'].map((color, i) => ({ color, name: 'P' + i, me: i === 0 }));
  const run = (label, opts, fr = f) => { const fx = new FX(); if (opts.fx) for (let i = 0; i < 12; i++) { fx.burst(300 + i * 50, 400, '#fff', 20, 400); fx.pop('+80', 300 + i * 50, 400, '#ffd23f', 34); }
    const t0 = performance.now(); for (let i = 0; i < 60; i++) { if (opts.fx) fx.update(1 / 60); m.drawSwarm(c, cv.width / 2, cv.height / 2, fr, { ships, fx: opts.fx ? fx : null, t: i / 60, tags: false }); } const ms = (performance.now() - t0) / 60; console.log(label.padEnd(26), ms.toFixed(2) + ' ms/frame'); };
  run('warmup', {}); run('full (no fx)', {}); run('full + fx', { fx: 1 }); run('no enemies', {}, { ...f, E: [] }); run('no bullets', {}, { ...f, B: [], Q: [] }); run('empty', {}, { S: [], E: [], B: [], Q: [], bm: 0, cap: [] });
});
await b.close();
