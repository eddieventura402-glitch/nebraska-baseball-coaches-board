import { chromium } from 'playwright-core'; import fs from 'node:fs'; import { installFakePeer } from './fakepeer.mjs';
const OUT = '/tmp/leave/'; fs.mkdirSync(OUT, { recursive: true }); const BASE = 'http://localhost:8787';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
async function dev(n, w, h, m = true) { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: m, hasTouch: m }); await installFakePeer(c); const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); p.on('dialog', d => d.accept()); return p; }
const tv = await dev('tv', 1600, 900, false); await tv.goto(BASE + '/host.html?new=1'); await tv.waitForSelector('.code span', { timeout: 40000 });
const code = await tv.evaluate(() => window.__room.code); const ps = [];
for (const nm of ['Nolan', 'Mom']) { const p = await dev(nm, 390, 844); await p.goto(BASE + '/join/' + code); await p.waitForSelector('#name'); await p.fill('#name', nm); await p.click('[data-act="join"]'); ps.push(p); }
await tv.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 2, null, { timeout: 60000 });
const [A, B] = ps; await B.waitForSelector('.sndbtn'); await B.screenshot({ path: OUT + 'p-lobby.png' });
const m0 = await B.evaluate(() => localStorage.getItem('gn-muted')); await B.click('.sndbtn'); await B.waitForTimeout(200); const m1 = await B.evaluate(() => localStorage.getItem('gn-muted'));
console.log('sound toggle', m0, '->', m1, 'button off class', await B.$eval('.sndbtn', e => e.classList.contains('off')));
await B.click('[data-act="leave"]'); await B.waitForURL(BASE + '/', { timeout: 10000 }); await tv.waitForTimeout(600);
console.log('after leave: players in room', await tv.evaluate(() => window.__room.livePlayers().length), 'B is on', B.url());
await tv.click('[data-act="closeroom"]'); await A.waitForSelector('.err', { timeout: 15000 }); console.log('A sees:', await A.textContent('.err')); await A.screenshot({ path: OUT + 'p-closed.png' });
await tv.waitForURL(BASE + '/', { timeout: 10000 }); console.log('TV went to', tv.url(), 'saved room cleared:', await tv.evaluate(() => localStorage.getItem('gn-host-v1') === null));
// No-TV host phone closes its room
const H = await dev('hostphone', 390, 844); await H.goto(BASE + '/host.html?mode=phone&new=1'); await H.waitForSelector('#name'); await H.fill('#name', 'Dad'); await H.click('[data-act="join"]'); await H.waitForSelector('[data-act="closeroom"]', { timeout: 40000 });
await H.screenshot({ path: OUT + 'p-host-notv.png' }); await H.click('[data-act="closeroom"]'); await H.waitForURL(BASE + '/', { timeout: 10000 }); console.log('No-TV host closed ->', H.url());
console.log('ERRORS', JSON.stringify(errs)); await b.close();
