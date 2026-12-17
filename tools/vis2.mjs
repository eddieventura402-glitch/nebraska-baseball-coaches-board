// New-feature shots: vote mode, private room + PIN join, how-to, final-screen votes. Usage: node vis2.mjs <outdir>
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import { installFakePeer } from './fakepeer.mjs';
const OUT = (process.argv[2] || '/tmp/vis2') + '/'; fs.mkdirSync(OUT, { recursive: true }); const BASE = 'http://localhost:8787';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
async function dev(n, w, h, m = true) { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: m ? 2 : 1, isMobile: m, hasTouch: m }); await installFakePeer(c); const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; }
const shot = async (p, f) => { await p.waitForTimeout(500); await p.screenshot({ path: OUT + f }); console.log('shot', f); };
const act = (p, a, v) => p.click('[data-act="' + a + '"]' + (v != null ? '[data-v="' + v + '"]' : ''));
const L = await dev('land', 390, 844); await L.goto(BASE + '/'); await shot(L, 'p-landing.png');
const tv = await dev('tv', 1600, 900, false); await tv.goto(BASE + '/host.html?new=1'); await tv.waitForSelector('.code span', { timeout: 40000 });
const code = await tv.evaluate(() => window.__room.code); const ps = [];
const cols = [1, 2, 3, 4];
for (const [i, nm] of ['Nolan', 'Mom', 'Ev'].entries()) { const p = await dev(nm, i === 1 ? 430 : 390, i === 1 ? 932 : 844); await p.goto(BASE + '/join/' + code); await p.waitForSelector('#name'); await p.fill('#name', nm); await p.locator('[data-act="avatar"]').nth(i).click(); await p.locator('[data-act="color"]').nth(cols[i]).click(); await act(p, 'join'); ps.push(p); }
await tv.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 3, null, { timeout: 60000 });
const [A, B, C] = ps; await A.waitForSelector('.hostbox');
// private room: TV switches, a 4th phone is asked for the PIN
await tv.click('[data-act="privacy"][data-v="private"]'); await tv.waitForTimeout(300);
const pin = await tv.evaluate(() => window.__room.s.privacy.pin);
const D = await dev('Dad', 390, 844); await D.goto(BASE + '/join/' + code); await D.waitForSelector('#name'); await D.fill('#name', 'Dad'); await D.locator('[data-act="color"]').nth(5).click(); await act(D, 'join');
await D.waitForSelector('#pin', { timeout: 20000 }); await shot(D, 'p-pin-ask.png');
await D.fill('#pin', '0000'); await act(D, 'join'); await D.waitForSelector('.err', { timeout: 20000 }); await D.waitForTimeout(800); console.log('bad pin msg:', await D.textContent('.err'));
await D.fill('#pin', pin); await act(D, 'join'); await tv.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 4, null, { timeout: 60000 }); console.log('Dad joined with PIN');
ps.push(D);
// votes
await act(B, 'vote', 'swarm'); await act(C, 'vote', 'doodle'); await act(D, 'vote', 'swarm'); await tv.waitForTimeout(600);
console.log('game after votes:', await tv.evaluate(() => window.__room.s.game));
await shot(A, 'p-lobby-host.png'); await A.evaluate(() => document.querySelector('.ctl').scrollTo(0, 99999)); await shot(A, 'p-lobby-host-bottom.png');
await shot(B, 'p-lobby-vote-430.png'); await shot(C, 'p-lobby-vote-390.png'); await shot(tv, 'tv-lobby.png');
// how to + quick round
await tv.evaluate(() => window.__room.command({ cmd: 'start' })); await tv.waitForFunction(() => window.__room.s.phase === 'howto', null, { timeout: 10000 });
await act(B, 'gotit'); await shot(tv, 'tv-howto.png'); await shot(B, 'p-howto-ready.png'); await shot(C, 'p-howto.png');
for (const p of [A, C, D]) await act(p, 'gotit').catch(() => {});
await tv.waitForFunction(() => window.__room.s.phase === 'play', null, { timeout: 30000 }); await tv.waitForTimeout(2500);
await tv.evaluate(() => window.__room.command({ cmd: 'endGame' })); await tv.waitForFunction(() => window.__room.s.play?.stage === 'final', null, { timeout: 20000 });
await act(C, 'vote', 'hop'); await act(B, 'vote', 'hop'); await tv.waitForTimeout(500);
await shot(C, 'p-final-vote.png'); await shot(tv, 'tv-final-vote.png'); await shot(A, 'p-final-host.png');
await act(A, 'lobby'); await tv.waitForTimeout(600); console.log('next game from vote:', await tv.evaluate(() => window.__room.s.game));
console.log('ERRORS', JSON.stringify(errs)); await b.close();
