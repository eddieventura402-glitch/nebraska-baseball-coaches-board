// TV lobby spacing check across games and modes. Usage: node tvlobby.mjs <outdir>
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import { installFakePeer } from './fakepeer.mjs';
const OUT = (process.argv[2] || '/tmp/tvl') + '/'; fs.mkdirSync(OUT, { recursive: true }); const BASE = 'http://localhost:8787';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
async function dev(n, w, h, m = true) { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: m, hasTouch: m }); await installFakePeer(c); const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; }
const tv = await dev('tv', 1920, 1080, false); await tv.goto(BASE + '/host.html?new=1'); await tv.waitForSelector('.code span', { timeout: 40000 });
const code = await tv.evaluate(() => window.__room.code);
for (const [i, nm] of ['Nolan', 'Mom', 'Ev', 'Dad', 'Gma'].entries()) { const p = await dev(nm, 390, 844); await p.goto(BASE + '/join/' + code); await p.waitForSelector('#name'); await p.fill('#name', nm); await p.click('[data-act="join"]'); }
await tv.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 5, null, { timeout: 60000 });
const cmd = (c) => tv.evaluate((c) => window.__room.command(c), c);
await cmd({ cmd: 'privacy', v: 'private' });
for (const [g, mode] of [['trivia'], ['swarm'], ['doodle'], ['hop'], ['rally', '1v1'], ['golf'], ['hockey', 'teams'], ['swarm', 'teams'], ['quickdraw'], ['rope'], ['balloon', 'teams']]) {
  await cmd({ cmd: 'game', game: g }); if (mode) await cmd({ cmd: 'mode', mode }); await tv.waitForTimeout(400);
  const over = await tv.evaluate(() => { const out = []; const pan = document.querySelector('.gpanel'); if (!pan) return ['no panel']; const pr = pan.getBoundingClientRect();
    for (const el of pan.querySelectorAll('.setup,.settings,.games,.roomopts,.flowpick,.gh')) { const r = el.getBoundingClientRect(); if (r.bottom > pr.bottom + 1) out.push(el.className + ' below panel by ' + Math.round(r.bottom - pr.bottom)); }
    const kids = [...pan.children].map(e => e.getBoundingClientRect()); for (let i = 1; i < kids.length; i++) if (kids[i].top < kids[i - 1].bottom - 1) out.push('child ' + i + ' overlaps previous by ' + Math.round(kids[i - 1].bottom - kids[i].top));
    for (const d of pan.querySelectorAll('.how>div')) if (d.scrollHeight > d.clientHeight + 2) out.push('how card text clipped');
    return out; });
  console.log(g, mode || '', over.length ? 'ISSUES ' + JSON.stringify(over) : 'ok');
  await tv.screenshot({ path: OUT + 'tv-' + g + (mode ? '-' + mode : '') + '.png' });
}
console.log('ERRORS', JSON.stringify(errs)); await b.close();
