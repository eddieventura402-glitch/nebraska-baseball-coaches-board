// Real-time games end to end with the test relay: TV host + 5 phones (Neon Rally 1v1 + rotation, 2v2; Glow Hopper FFA + 2v2) and No-TV (4 phones).
// Human players use real touch input (pointer drags / taps on the phone page); the rest are host-side bots.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { installFakePeer } from './fakepeer.mjs';
const BASE = process.env.BASE || 'http://localhost:8787';
const SHOTS = '/workspace/party-game-hub-shots/m2b/';
const part = process.argv[2] || 'all';
fs.mkdirSync(SHOTS, { recursive: true });
const log = (...a) => console.log(new Date().toTimeString().slice(0, 8), ...a);
const errors = [];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
async function dev(name, w, h, mobile = true) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  await installFakePeer(ctx);
  const p = await ctx.newPage(); p._n = name;
  p.on('pageerror', e => { errors.push(name + ': ' + e.message); log('PAGEERROR', name, e.message); });
  p.on('console', m => { if (m.type() === 'error') log('console.error', name, m.text().slice(0, 200)); });
  return p;
}
const shot = async (p, file) => { await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + file }); log('shot', file); };
async function audit(p, label) {
  const r = await p.evaluate(() => {
    const W = innerWidth, H = innerHeight; const out = { wide: [], small: [], clip: [], below: [] };
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('.hidden')) continue;
      const b = el.getBoundingClientRect(); if (!b.width || !b.height) continue;
      if (el.closest('.bg') || el.closest('svg') || el.classList.contains('toast')) continue;
      if (b.right > W + 1 || b.left < -1) out.wide.push((el.className || el.tagName) + ' ' + Math.round(b.left) + '-' + Math.round(b.right));
      if (el.matches('button,a,input,[data-act],[data-drag],[data-tap],[data-pan]') && (b.height < 44 || b.width < 44) && !el.matches('.mute')) out.small.push((el.className || el.tagName) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height) + ' ' + (el.textContent || '').trim().slice(0, 18));
      if (el.matches('button,[data-tap],.courtwrap,.startbtn') && b.bottom > H + 1) out.below.push((el.className || el.tagName) + ' bottom ' + Math.round(b.bottom));
      if ((['hidden', 'clip'].includes(cs.overflow) || cs.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 2 && !el.matches('.ctl,.courtwrap,.hopwrap,.tappad')) out.clip.push((el.className || el.tagName) + ': ' + (el.textContent || '').trim().slice(0, 30));
    }
    return out;
  });
  const u = (a) => [...new Set(a)].slice(0, 8);
  log('AUDIT', label, JSON.stringify({ wide: u(r.wide), small: u(r.small), clip: u(r.clip), below: u(r.below) }));
}
const act = (p, a, v) => p.click('[data-act="' + a + '"]' + (v != null ? '[data-v="' + v + '"]' : ''));
async function joinPhone(p, code, name, av, col) {
  await p.goto(BASE + '/join/' + code); await p.waitForSelector('#name');
  await p.fill('#name', name); await p.locator('[data-act="avatar"]').nth(av).click(); await p.locator('[data-act="color"]').nth(col).click();
  await act(p, 'join');
}
const bots = (host, human = []) => host.evaluate(({ human }) => {
  clearInterval(window.__bots); let tick = 0;
  window.__bots = setInterval(() => {
    const sim = window.__room.rt?.sim; if (!sim) return; tick++;
    if (sim.segs) { const b = sim.ball; if (tick % 7) return; for (const sg of sim.segs) if (!human.includes(sg.pid)) sim.setInput(sg.pid, { y: b.y / sim.H + (Math.random() * 2 - 1) * 0.16, k: Math.random() < .05 ? Date.now() + Math.random() : 0 }); }
    else for (const q of sim.ps) { if (human.includes(q.id) || !q.alive) continue; const g = sim.gates[q.next]; const ty = g ? g.y + g.gap * 0.12 : 450; const skill = 0.25 + (sim.ps.indexOf(q) % 4) * 0.18; if (q.y > ty && q.vy > -80 && Math.random() < skill) sim.setInput(q.id, { k: Date.now() + Math.random() }); }
  }, 16);
}, { human });
const pidOf = (p) => p.evaluate(() => window.__player.ui.you?.pid);
const waitFinal = (host, ms = 300000) => host.waitForFunction(() => window.__room.s.play?.stage === 'final', null, { timeout: ms, polling: 400 });
const waitLive = (host) => host.waitForFunction(() => window.__room.s.play?.stage === 'live', null, { timeout: 20000, polling: 100 });
// real thumb on the phone court: follow the ball across the court for ms
async function humanRally(p, host, pid, ms) {
  const box = await p.locator('.courtwrap').boundingBox(); const t0 = Date.now(); let n = 0;
  await p.mouse.move(box.x + box.width / 2, box.y + box.height * .8); await p.mouse.down();
  while (Date.now() - t0 < ms) {
    const s = await host.evaluate((id) => { const sim = window.__room.rt?.sim; if (!sim) return null; const sg = sim.segs.find(x => x.pid === id); return { y: sim.ball.y / sim.H, side: sg.side }; }, pid); if (!s) break;
    const u = s.side === 'L' ? s.y : 1 - s.y; await p.mouse.move(box.x + 8 + u * (box.width - 16), box.y + box.height * .8, { steps: 2 }); n++; await p.waitForTimeout(40);
  }
  await p.mouse.up(); return n;
}
// real taps on the phone: hop when you're below the next gap's centre
async function humanHop(p, host, pid, ms, sel = '[data-tap]') {
  const box = await p.locator(sel).last().boundingBox(); const t0 = Date.now(); let taps = 0;
  while (Date.now() - t0 < ms) {
    const s = await host.evaluate((id) => { const sim = window.__room.rt?.sim; if (!sim) return null; const q = sim.ps.find(x => x.id === id); const g = sim.gates[q.next]; return { alive: q.alive, live: sim.stage === 'live', y: q.y, vy: q.vy, ty: g ? g.y + g.gap * 0.1 : 450 }; }, pid);
    if (!s || !s.alive) break; if (s.live && s.y > s.ty && s.vy > -60) { await p.mouse.click(box.x + box.width * (.3 + Math.random() * .4), box.y + box.height * (.3 + Math.random() * .4)); taps++; }
    await p.waitForTimeout(30);
  }
  return taps;
}

if (part === 'all' || part === 'tv') {
  const tv = await dev('TV', 1920, 1080, false);
  await tv.goto(BASE + '/host.html?new=1'); await tv.waitForSelector('.code span', { timeout: 40000 });
  const code = await tv.evaluate(() => window.__room.code); log('room', code);
  const A = await dev('A-390', 390, 844), B = await dev('B-430', 430, 932), C = await dev('C-390', 390, 844), D = await dev('D-390', 390, 844), E = await dev('E-430', 430, 932);
  const phones = [A, B, C, D, E]; const people = [['Nolan', 0, 1], ['Aunt Jess', 4, 4], ['Ev', 3, 2], ['Dad', 1, 0], ['Mom', 2, 5]];
  for (let i = 0; i < 5; i++) await joinPhone(phones[i], code, ...people[i]);
  await tv.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 5, null, { timeout: 60000 });
  await A.waitForSelector('.hostbox');
  await shot(A, 'p390-lobby-host.png'); await audit(A, 'lobby-390');
  // ---- Neon Rally 1v1 (TV mode) ----
  await act(A, 'game', 'rally'); await act(A, 'length', 'short'); await A.waitForTimeout(300);
  await shot(tv, 'tv-lobby-rally-1v1.png');
  await act(A, 'start'); await waitLive(tv);
  const pa = await pidOf(A), pb = await pidOf(B); await bots(tv, [pa, pb]);
  const before = await tv.evaluate((id) => window.__room.rt.sim.segs.find(s => s.pid === id).c, pa);
  const [na, nb] = await Promise.all([humanRally(A, tv, pa, 5000), humanRally(B, tv, pb, 5000)]);
  log('rally human moves', na, nb, 'A paddle moved', before.toFixed(2), '->', (await tv.evaluate((id) => window.__room.rt.sim.segs.find(s => s.pid === id).c, pa)).toFixed(2), 'returns', JSON.stringify(await tv.evaluate(() => window.__room.rt?.sim.returns)));
  // flick up on A's court = smash armed
  const cb = await A.locator('.courtwrap').boundingBox(); await A.mouse.move(cb.x + cb.width / 2, cb.y + cb.height * .85); await A.mouse.down(); await A.mouse.move(cb.x + cb.width / 2, cb.y + cb.height * .55, { steps: 3 }); await A.mouse.up();
  log('A smash armed', await tv.evaluate((id) => { const s = window.__room.rt?.sim.segs.find(x => x.pid === id); return s ? (window.__room.rt.sim.t - s.smashT).toFixed(2) + 's ago' : 'n/a'; }, pa));
  const keepA = humanRally(A, tv, pa, 2500);
  await A.waitForTimeout(900); await shot(A, 'p390-rally-tvmode-controller.png'); await audit(A, 'rally-ctl-390'); await keepA;
  await shot(B, 'p430-rally-tvmode-controller.png'); await audit(B, 'rally-ctl-430');
  await A.setViewportSize({ width: 430, height: 932 }); await A.waitForTimeout(400); await shot(A, 'p430-rally-tvmode-controller-A.png'); await A.setViewportSize({ width: 390, height: 844 });
  await B.setViewportSize({ width: 390, height: 844 }); await B.waitForTimeout(400); await shot(B, 'p390-rally-tvmode-controller-B.png'); await B.setViewportSize({ width: 430, height: 932 });
  await shot(C, 'p390-rally-spectator.png'); await audit(C, 'spectator-390');
  await shot(tv, 'tv-rally-1v1.png');
  await bots(tv, []); await waitFinal(tv); await tv.waitForTimeout(700);
  await shot(tv, 'tv-rally-final.png'); await shot(A, 'p390-rally-final-host.png'); await audit(A, 'final-390');
  log('rally1', await tv.evaluate(() => { const p = window.__room.s.play, n = (id) => window.__room.s.players[id].name; return p.sideScore.L + '-' + p.sideScore.R + ' golden=' + p.golden + ' next=' + (p.next || []).map(n).join('/'); }));
  await act(A, 'again'); await waitLive(tv); await bots(tv, []);
  log('match2 players', await tv.evaluate(() => window.__room.s.play.players.map(id => window.__room.s.players[id].name).join('/')));
  await waitFinal(tv); log('rally2', await tv.evaluate(() => { const p = window.__room.s.play; return p.sideScore.L + '-' + p.sideScore.R + ' golden=' + p.golden; }));
  // ---- Neon Rally 2v2 ----
  await act(A, 'lobby'); await A.waitForTimeout(300); await act(A, 'mode', 'teams'); await A.waitForTimeout(500);
  log('2v2 lineup', await tv.evaluate(() => window.__room.s.duel.map(id => window.__room.s.players[id].name + ':' + window.__room.s.players[id].team).join(' ')));
  await shot(A, 'p390-lobby-host-rally-2v2.png'); await audit(A, 'lobby-2v2-390');
  log('START visible without scrolling (390x844):', await A.evaluate(() => { const b = document.querySelector('[data-act="start"]')?.getBoundingClientRect(); return b ? Math.round(b.bottom) + ' <= ' + innerHeight + ' ' + (b.bottom <= innerHeight) : 'no start'; }));
  // tap a sitting player to swap in
  const sits = A.locator('.tboard.rl .chip.sits').first(); if (await sits.count()) { await sits.click(); await A.waitForTimeout(300); log('after tap-swap', await tv.evaluate(() => window.__room.s.duel.map(id => window.__room.s.players[id].name).join('/'))); }
  await shot(tv, 'tv-lobby-rally-2v2.png');
  await act(A, 'start'); await waitLive(tv); await bots(tv, []); await tv.waitForTimeout(2500);
  await shot(tv, 'tv-rally-2v2.png');
  for (const p of phones) if (await p.$('.stage.rally:not(.spec)')) { await shot(p, 'p' + p.viewportSize().width + '-rally-2v2-controller-' + p._n + '.png'); await audit(p, 'rally-2v2-' + p._n); break; }
  await waitFinal(tv); await tv.waitForTimeout(500);
  // ---- Glow Hopper FFA (5) ----
  await act(A, 'lobby'); await A.waitForTimeout(300); await act(A, 'game', 'hop'); await act(A, 'mode', 'ffa'); await A.waitForTimeout(400);
  await shot(A, 'p390-lobby-host-hop.png'); await audit(A, 'lobby-hop-390'); await shot(tv, 'tv-lobby-hop.png');
  await act(A, 'start'); await A.waitForTimeout(1200); await shot(B, 'p430-hop-countdown.png');
  await waitLive(tv); await bots(tv, [pa, pb]);
  const hopA = humanHop(A, tv, pa, 9000), hopB = humanHop(B, tv, pb, 9000);
  await A.waitForTimeout(2500); await shot(A, 'p390-hop-tvmode-pad.png'); await audit(A, 'hop-pad-390'); await shot(B, 'p430-hop-tvmode-pad.png'); await audit(B, 'hop-pad-430');
  await shot(tv, 'tv-hop-5players.png');
  log('human taps', await hopA, await hopB, 'scores', JSON.stringify(await tv.evaluate(() => window.__room.s.play.hops)));
  await bots(tv, []); await tv.waitForTimeout(1500); await shot(tv, 'tv-hop-5players-later.png');
  await A.waitForFunction(() => !!document.querySelector('.tappad.dead'), null, { timeout: 60000 }).catch(() => {}); await shot(A, 'p390-hop-tvmode-out.png');
  await waitFinal(tv); await tv.waitForTimeout(600); await shot(tv, 'tv-hop-final.png'); await shot(B, 'p430-hop-final.png');
  // ---- Glow Hopper 2v2 ----
  await act(A, 'lobby'); await A.waitForTimeout(300); await act(A, 'mode', 'teams'); await A.waitForTimeout(300);
  await act(A, 'start'); await waitLive(tv); await bots(tv, []); await tv.waitForTimeout(3500); await shot(tv, 'tv-hop-teams.png');
  await waitFinal(tv); await tv.waitForTimeout(500); log('hop teams', await tv.evaluate(() => JSON.stringify(window.__room.s.play.teams)));
  await act(A, 'endnight'); await tv.waitForTimeout(1500); await shot(tv, 'tv-results.png'); await shot(A, 'p390-results.png');
  log('results', await tv.evaluate(() => { const r = window.__room.results(); return JSON.stringify([r.highlights?.map(h => h.title), r.awards?.map(a => a.title)]); }));
}
if (part === 'all' || part === 'notv') {
  const H = await dev('Host-noTV-390', 390, 844);
  await H.goto(BASE + '/host.html?mode=phone&new=1'); await H.waitForSelector('#name');
  await H.fill('#name', 'Mom'); await H.locator('[data-act="avatar"]').nth(2).click(); await act(H, 'join');
  await H.waitForSelector('.board', { timeout: 40000 });
  const code = await H.evaluate(() => window.__room.code);
  const J = await dev('J-430', 430, 932), K = await dev('K-390', 390, 844), M = await dev('M-430', 430, 932);
  await joinPhone(J, code, 'Everett', 5, 3); await joinPhone(K, code, 'Grandpa', 1, 5); await joinPhone(M, code, 'Nolan', 0, 1);
  await H.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 4, null, { timeout: 60000 });
  const ph = await pidOf(H), pj = await pidOf(J), pk = await pidOf(K);
  // Rally 1v1: Mom vs Everett, others watch
  await act(H, 'game', 'rally'); await act(H, 'length', 'short'); await H.waitForTimeout(300);
  log('notv lineup', await H.evaluate(() => window.__room.s.duel.map(id => window.__room.s.players[id].name).join('/')));
  await act(H, 'start'); await waitLive(H); await bots(H, [ph, pj]);
  const r1 = humanRally(H, H, ph, 4000), r2 = humanRally(J, H, pj, 4000);
  await H.waitForTimeout(2500); await shot(H, 'p390-notv-rally-portrait.png'); await audit(H, 'notv-rally-390'); await shot(J, 'p430-notv-rally-portrait.png'); await audit(J, 'notv-rally-430');
  await shot(K, 'p390-notv-rally-spectator.png'); await r1; await r2;
  await bots(H, []); await waitFinal(H); await H.waitForTimeout(500); await shot(H, 'p390-notv-rally-final.png');
  // Rally 2v2 in No-TV
  await act(H, 'lobby'); await act(H, 'mode', 'teams'); await H.waitForTimeout(400); await act(H, 'start'); await waitLive(H); await bots(H, []); await H.waitForTimeout(2500);
  for (const p of [H, J, K, M]) await shot(p, 'p' + p.viewportSize().width + '-notv-rally-2v2-' + p._n + '.png');
  await waitFinal(H); await H.waitForTimeout(400);
  // Glow Hopper FFA (4) in No-TV
  await act(H, 'lobby'); await act(H, 'game', 'hop'); await act(H, 'mode', 'ffa'); await H.waitForTimeout(300);
  await act(H, 'start'); await waitLive(H); await bots(H, [ph, pj]);
  const h1 = humanHop(H, H, ph, 9000), h2 = humanHop(J, H, pj, 9000);
  await H.waitForTimeout(3000); await shot(H, 'p390-notv-hop-midflight.png'); await audit(H, 'notv-hop-390'); await shot(J, 'p430-notv-hop-midflight.png'); await audit(J, 'notv-hop-430');
  await H.setViewportSize({ width: 430, height: 932 }); await H.waitForTimeout(400); await shot(H, 'p430-notv-hop-midflight-host.png'); await H.setViewportSize({ width: 390, height: 844 });
  await J.setViewportSize({ width: 390, height: 844 }); await J.waitForTimeout(400); await shot(J, 'p390-notv-hop-midflight-J.png'); await J.setViewportSize({ width: 430, height: 932 });
  log('notv human taps', await h1, await h2);
  await bots(H, []); await waitFinal(H); await H.waitForTimeout(600); await shot(J, 'p430-notv-hop-final.png');
}
log('ERRORS', errors.length, JSON.stringify(errors.slice(0, 10)));
await browser.close();
