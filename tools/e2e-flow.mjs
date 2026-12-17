// Game flow: mode picker, Game Night of 3 (hop, rally, hop) with between-game leaderboard, champion screen; then Single game.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { installFakePeer } from './fakepeer.mjs';
const BASE = 'http://localhost:8787'; const SHOTS = '/workspace/party-game-hub-shots/all-games/flow/'; fs.mkdirSync(SHOTS, { recursive: true });
const log = (...a) => console.log(new Date().toTimeString().slice(0, 8), ...a); const errors = [];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
async function dev(name, w, h, mobile = true) { const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile }); await installFakePeer(ctx); const p = await ctx.newPage(); p.on('pageerror', e => { errors.push(name + ': ' + e.message); log('PAGEERROR', name, e.message); }); return p; }
const shot = async (p, f) => { await p.waitForTimeout(300); await p.screenshot({ path: SHOTS + f }); log('shot', f); };
const act = (p, a, v) => p.click('[data-act="' + a + '"]' + (v != null ? '[data-v="' + v + '"]' : ''));
async function joinPhone(p, code, name, av, col) { await p.goto(BASE + '/join/' + code); await p.waitForSelector('#name'); await p.fill('#name', name); await p.locator('[data-act="avatar"]').nth(av).click(); await p.locator('[data-act="color"]').nth(col).click(); await act(p, 'join'); }
const bots = (host) => host.evaluate(() => { clearInterval(window.__bots); let tick = 0; window.__bots = setInterval(() => { const sim = window.__room.rt?.sim; if (!sim) return; tick++;
  if (sim.segs) { if (tick % 7) return; const b = sim.ball; for (const sg of sim.segs) sim.setInput(sg.pid, { y: b.y / sim.H + (Math.random() * 2 - 1) * 0.2 }); }
  else for (const q of sim.ps) { if (!q.alive) continue; const g = sim.gates[q.next]; const ty = g ? g.y + g.gap * 0.12 : 450; const skill = 0.2 + (sim.ps.indexOf(q) % 4) * 0.15; if (q.y > ty && q.vy > -80 && Math.random() < skill) sim.setInput(q.id, { k: Date.now() + Math.random() }); } }, 16); });
const waitFinal = (h) => h.waitForFunction(() => window.__room.s.play?.stage === 'final' || window.__room.s.trivia?.stage === 'final', null, { timeout: 240000, polling: 400 });
const tv = await dev('TV', 1920, 1080, false); await tv.goto(BASE + '/host.html?new=1'); await tv.waitForSelector('.code span', { timeout: 40000 });
const code = await tv.evaluate(() => window.__room.code);
const A = await dev('A', 390, 844), B = await dev('B', 430, 932), C = await dev('C', 390, 844), D = await dev('D', 430, 932);
const ppl = [['Nolan', 0, 1], ['Aunt Jess', 4, 4], ['Ev', 3, 2], ['Dad', 1, 0]]; const ph = [A, B, C, D];
for (let i = 0; i < 4; i++) await joinPhone(ph[i], code, ...ppl[i]);
await tv.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 4, null, { timeout: 60000 }); await A.waitForSelector('.hostbox');
await act(A, 'flow', 'night'); await act(A, 'nightlen', 3); await A.waitForTimeout(300);
await shot(A, 'f01-mode-picker-gamenight-390.png'); await A.setViewportSize({ width: 430, height: 932 }); await shot(A, 'f02-mode-picker-gamenight-430.png'); await A.setViewportSize({ width: 390, height: 844 });
await act(A, 'flow', 'single'); await A.waitForTimeout(300); await shot(A, 'f03-mode-picker-single-390.png'); await act(A, 'flow', 'night'); await A.waitForTimeout(200);
await shot(tv, 'f04-tv-lobby-mode-picker.png');
const games = [['hop', 'ffa'], ['rally', '1v1'], ['hop', 'teams']];
for (let g = 0; g < games.length; g++) {
  await act(A, 'game', games[g][0]); await A.waitForTimeout(200); await act(A, 'mode', games[g][1]).catch(() => {}); if (games[g][0] === 'rally') await act(A, 'length', 'short'); await A.waitForTimeout(300);
  await act(A, 'start'); await tv.waitForTimeout(800); await bots(tv); await waitFinal(tv); await tv.waitForTimeout(900);
  log('after game', g + 1, await tv.evaluate(() => JSON.stringify(Object.fromEntries(window.__room.livePlayers().map(p => [p.name, window.__room.s.night.points[p.id]])))), 'last', await tv.evaluate(() => JSON.stringify(window.__room.s.night.last)));
  if (g < 2) { await shot(A, 'f' + (5 + g * 3) + '-between-games-host-390-after-game' + (g + 1) + '.png'); await shot(B, 'f' + (6 + g * 3) + '-between-games-player-430-after-game' + (g + 1) + '.png'); await shot(tv, 'f' + (7 + g * 3) + '-tv-between-games-after-game' + (g + 1) + '.png'); await act(A, 'lobby'); await A.waitForTimeout(400); }
}
await shot(A, 'f11-last-game-done-host-390.png'); await shot(tv, 'f12-tv-last-game-done.png');
await act(A, 'endnight'); await tv.waitForTimeout(1800);
await shot(A, 'f13-champion-host-390.png'); await shot(B, 'f14-champion-player-430.png'); await shot(C, 'f15-champion-player-390.png'); await shot(tv, 'f16-tv-champion.png');
log('ERRORS', errors.length, JSON.stringify(errors.slice(0, 5))); await browser.close();
