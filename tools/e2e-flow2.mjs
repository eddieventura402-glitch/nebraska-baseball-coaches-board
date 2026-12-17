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
const ph = []; const ppl = [['Nolan', 0, 1], ['Aunt Jess', 4, 4], ['Ev', 3, 2], ['Dad', 1, 0], ['Grandma', 2, 3]];
for (let i = 0; i < 5; i++) { const p = await dev('P' + i, i % 2 ? 430 : 390, i % 2 ? 932 : 844); ph.push(p); await joinPhone(p, code, ...ppl[i]); }
const A = ph[0]; await tv.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 5, null, { timeout: 60000 }); await A.waitForSelector('.hostbox');
await act(A, 'flow', 'night'); await A.waitForTimeout(300); 
await act(A, 'game', 'rally'); await A.waitForTimeout(200); await act(A, 'mode', 'teams'); await A.waitForTimeout(400);
const fold = await A.evaluate(() => { const b = document.querySelector('[data-act="start"]'); const r = b.getBoundingClientRect(); return { bottom: Math.round(r.bottom), vh: innerHeight, h: Math.round(r.height) }; }); log('START', JSON.stringify(fold));
await A.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await shot(A, '16-rally-lobby-host-2v2-390.png'); await A.evaluate(() => window.scrollTo(0, 0));
await A.setViewportSize({width:430,height:932}); await A.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await shot(A, '16b-rally-lobby-host-2v2-430.png');
await act(A, 'game', 'hop'); await A.waitForTimeout(200); await act(A, 'mode', 'ffa'); await A.waitForTimeout(300); await act(A, 'start'); await tv.waitForTimeout(800); await bots(tv); await tv.waitForTimeout(6500);

log('ERRORS', errors.length, JSON.stringify(errors.slice(0, 5))); await browser.close();
