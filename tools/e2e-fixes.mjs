// Shots for the fix pass: renamed lobby, sticky START, join gap, End game, team-grouped finals, results card, TV seats.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { installFakePeer } from './fakepeer.mjs';
const BASE = 'http://localhost:8787'; const SHOTS = '/workspace/party-game-hub-shots/all-games/fixes/'; fs.mkdirSync(SHOTS, { recursive: true });
const log = (...a) => console.log(new Date().toTimeString().slice(0, 8), ...a); const errors = [];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
async function dev(name, w, h, mobile = true) { const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile }); await installFakePeer(ctx); const p = await ctx.newPage(); p.on('pageerror', e => { errors.push(name + ': ' + e.message); log('PAGEERROR', name, e.message); }); return p; }
const shot = async (p, f) => { await p.waitForTimeout(350); await p.screenshot({ path: SHOTS + f }); log('shot', f); };
const act = (p, a, v) => p.click('[data-act="' + a + '"]' + (v != null ? '[data-v="' + v + '"]' : ''));
async function joinPhone(p, code, name, av, col) { await p.goto(BASE + '/join/' + code); await p.waitForSelector('#name'); await p.fill('#name', name); await p.locator('[data-act="avatar"]').nth(av).click(); await p.locator('[data-act="color"]').nth(col).click(); await act(p, 'join'); }
const startBox = (p) => p.evaluate(() => { const r = document.querySelector('.startbtn').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight, visible: r.top >= 0 && r.bottom <= innerHeight + 1 }; });
const bots = (host) => host.evaluate(() => { clearInterval(window.__bots); let tick = 0; window.__bots = setInterval(() => { const sim = window.__room.rt?.sim; if (!sim) return; tick++;
  if (sim.segs) { if (tick % 7) return; const b = sim.ball; for (const sg of sim.segs) sim.setInput(sg.pid, { y: b.y / sim.H + (Math.random() * 2 - 1) * 0.2 }); }
  else for (const q of sim.ps) { if (!q.alive) continue; const g = sim.gates[q.next]; const ty = g ? g.y + g.gap * 0.12 : 450; const skill = 0.2 + (sim.ps.indexOf(q) % 4) * 0.15; if (q.y > ty && q.vy > -80 && Math.random() < skill) sim.setInput(q.id, { k: Date.now() + Math.random() }); } }, 16); });
const phase = (h) => h.evaluate(() => window.__room.s.phase + ':' + (window.__room.s.play?.stage || window.__room.s.trivia?.stage || ''));

// ---- TV host room, 6 players ----
const tv = await dev('TV', 1920, 1080, false); await tv.goto(BASE + '/host.html?new=1'); await tv.waitForSelector('.code span', { timeout: 40000 });
const code = await tv.evaluate(() => window.__room.code);
const J = await dev('J', 390, 844); await J.goto(BASE + '/join/' + code); await J.waitForSelector('#name'); await shot(J, 'x01-join-390.png'); await J.setViewportSize({ width: 430, height: 932 }); await shot(J, 'x02-join-430.png');
const names = [['Nolan', 0, 1], ['Aunt Jess', 4, 4], ['Ev', 3, 2], ['Dad', 1, 0], ['Grandma', 2, 3], ['Uncle Joe', 5, 5]];
const ph = [];
for (let i = 0; i < 6; i++) { const p = i === 0 ? J : await dev('P' + i, i % 2 ? 430 : 390, i % 2 ? 932 : 844); ph.push(p); await joinPhone(p, code, ...names[i]); }
const [A, B, C] = ph;
await tv.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 6, null, { timeout: 60000 }); await A.waitForSelector('.hostbox'); await tv.waitForTimeout(600);
0 && await shot(tv, 'x03-tv-lobby-renamed-6-players.png');
log('tv seats', await tv.evaluate(() => { const pl = document.querySelector('.plist'); const pr = pl.getBoundingClientRect(); return JSON.stringify({ items: pl.children.length, clipped: [...pl.children].filter(c => c.getBoundingClientRect().bottom > pr.bottom + 1).length }); }));
await shot(A, 'x04-lobby-host-renamed-390.png'); await A.setViewportSize({ width: 430, height: 932 }); await shot(A, 'x05-lobby-host-renamed-430.png'); await A.setViewportSize({ width: 390, height: 844 });
log('START trivia 390', JSON.stringify(await startBox(A)));
await act(A, 'game', 'rally'); await A.waitForTimeout(200); await act(A, 'mode', 'teams'); await A.waitForTimeout(400);
await A.evaluate(() => document.querySelector('.ctl').scrollTo(0, 0));
log('START rally2v2 390', JSON.stringify(await startBox(A))); await shot(A, 'x06-rally-2v2-lobby-sticky-start-390.png');
await A.setViewportSize({ width: 430, height: 932 }); await A.waitForTimeout(300); log('START rally2v2 430', JSON.stringify(await startBox(A))); await shot(A, 'x07-rally-2v2-lobby-sticky-start-430.png'); await A.setViewportSize({ width: 390, height: 844 });
// rally: end early
await act(A, 'length', 'long'); await A.waitForTimeout(200); await act(A, 'start'); await tv.waitForTimeout(800); await bots(tv); await tv.waitForTimeout(9000);
await shot(A, 'x08-rally-host-end-button-390.png'); 0 && await shot(tv, 'x09-tv-rally-end-button.png');
await A.click('[data-act="endgame"]'); await A.waitForTimeout(300); await shot(A, 'x10-rally-end-confirm-390.png');
await A.click('[data-act="endgame"]'); await tv.waitForTimeout(900); log('after end rally', await phase(tv), await tv.evaluate(() => JSON.stringify({ early: window.__room.s.play.endedEarly, side: window.__room.s.play.sideScore, pts: window.__room.s.play.pts, games: window.__room.s.night.games })));
await shot(A, 'x11-rally-ended-early-final-host-390.png'); await shot(B, 'x12-rally-ended-early-final-player-430.png'); 0 && await shot(tv, 'x13-tv-rally-final-430check.png');
await act(A, 'lobby'); await A.waitForTimeout(400);
// hop 2v2 teams final grouped
await act(A, 'game', 'hop'); await A.waitForTimeout(200); await act(A, 'mode', 'teams'); await A.waitForTimeout(300); await act(A, 'start'); await tv.waitForTimeout(800); await bots(tv);

await tv.waitForFunction(() => window.__room.s.play?.stage === 'final', null, { timeout: 200000, polling: 400 }); await tv.waitForTimeout(800);
await shot(A, 'x15-hopper-2v2-final-grouped-host-390.png'); await shot(B, 'x16-hopper-2v2-final-grouped-player-430.png'); 0 && await shot(tv, 'x17-tv-hopper-2v2-final-grouped.png');
await act(A, 'lobby'); await A.waitForTimeout(400);
// hop: end early from TV
await act(A, 'mode', 'ffa'); await A.waitForTimeout(300); await act(A, 'start'); await tv.waitForTimeout(800); await bots(tv); await tv.waitForTimeout(5000);
await tv.click('.tvend'); await tv.waitForTimeout(200); 0 && await shot(tv, 'x18-tv-hopper-end-confirm.png'); await tv.click('.tvend'); await tv.waitForTimeout(900);
log('after TV end hop', await phase(tv), await tv.evaluate(() => JSON.stringify({ early: window.__room.s.play.endedEarly, ranked: window.__room.s.play.ranked, hops: window.__room.s.play.hops, pts: window.__room.s.play.pts })));
await shot(A, 'x19-hopper-ended-early-final-390.png');
await act(A, 'endnight'); await tv.waitForTimeout(1800);
await shot(A, 'x20-champion-results-390.png'); await shot(B, 'x21-champion-results-430.png'); 0 && await shot(tv, 'x22-tv-champion-results.png');
const url = await A.evaluate(() => window.__player.ui.resultsUrl); if (url) fs.writeFileSync(SHOTS + 'x23-results-graphic-9x16.png', Buffer.from(url.split(',')[1], 'base64'));
// ---- No-TV host phone ----
const H = await dev('H', 390, 844); await H.goto(BASE + '/host.html?mode=phone&new=1'); await H.waitForSelector('#name'); await H.fill('#name', 'Eddie'); await act(H, 'join'); await H.waitForSelector('.board', { timeout: 40000 });
const code2 = await H.evaluate(() => window.__room.code);
const K = await dev('K', 430, 932), M = await dev('M', 390, 844), N = await dev('N', 430, 932);
await joinPhone(K, code2, 'Ev', 3, 2); await joinPhone(M, code2, 'Nolan', 0, 1); await joinPhone(N, code2, 'Grandpa', 1, 5);
await H.waitForFunction(() => window.__room.livePlayers().length === 4, null, { timeout: 60000 }); await H.waitForTimeout(500);
await shot(H, 'x24-notv-lobby-host-renamed-390.png'); log('START notv 390', JSON.stringify(await startBox(H)));
await act(H, 'game', 'hop'); await H.waitForTimeout(300); await act(H, 'start'); await H.waitForTimeout(2500);
await shot(H, 'x25-notv-hopper-host-end-button-390.png'); await shot(K, 'x26-notv-hopper-player-no-end-430.png');
await H.click('[data-act="endgame"]'); await H.waitForTimeout(200); await shot(H, 'x27-notv-hopper-end-confirm-390.png'); await H.click('[data-act="endgame"]'); await H.waitForTimeout(900);
log('notv after end', await phase(H)); await shot(H, 'x28-notv-hopper-ended-early-final-390.png'); await shot(K, 'x29-notv-hopper-ended-early-final-430.png');
log('ERRORS', errors.length, JSON.stringify(errors.slice(0, 5))); await browser.close();
