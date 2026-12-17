// Sled Dash end to end with the test relay (BASE defaults to port 8806). node tools/e2e-sled.mjs [tv|notv|all]
// TV host 1920x1080 + 5 phones (390x844 / 430x932): lazy-load check, FFA with real thumb steering + keyboard, 1v1 spectator, 2v2, results.
// No-TV: host phone + 2 phones. Measures draw time, frame interval, input rate and snapshot size. Screenshots -> party-game-hub-shots/b6/
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { installFakePeer } from './fakepeer.mjs';
const BASE = process.env.BASE || 'http://localhost:8806';
const SHOTS = '/workspace/party-game-hub-shots/b6/';
const part = process.argv[2] || 'all';
fs.mkdirSync(SHOTS, { recursive: true });
const log = (...a) => console.log(new Date().toTimeString().slice(0, 8), ...a);
const errors = [], cerrors = []; const metrics = {};
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
async function dev(name, w, h, mobile = true) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  await installFakePeer(ctx);
  const p = await ctx.newPage(); p._n = name;
  p.on('pageerror', e => { errors.push(name + ': ' + e.message); log('PAGEERROR', name, e.message); });
  p.on('console', m => { if (m.type() === 'error') { cerrors.push(name + ': ' + m.text().slice(0, 200)); log('console.error', name, m.text().slice(0, 200)); } });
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
      if (el.matches('button,a,input,[data-act],[data-steer]') && (b.height < 44 || b.width < 44) && !el.matches('.mute')) out.small.push((el.className || el.tagName) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
      if (el.matches('button,[data-steer],.sledwrap') && b.bottom > H + 1) out.below.push((el.className || el.tagName) + ' bottom ' + Math.round(b.bottom));
      if ((['hidden', 'clip'].includes(cs.overflow) || cs.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 2 && !el.matches('.sledwrap,.steerpad')) out.clip.push((el.className || el.tagName) + ': ' + (el.textContent || '').trim().slice(0, 30));
    }
    return out;
  });
  const u = (a) => [...new Set(a)].slice(0, 8); const bad = r.wide.length + r.small.length + r.clip.length + r.below.length;
  log('AUDIT', label, bad ? JSON.stringify({ wide: u(r.wide), small: u(r.small), clip: u(r.clip), below: u(r.below) }) : 'clean'); return bad;
}
const act = (p, a, v) => p.click('[data-act="' + a + '"]' + (v != null ? '[data-v="' + v + '"]' : ''));
async function joinPhone(p, code, name, av, col) {
  await p.goto(BASE + '/join/' + code); await p.waitForSelector('#name');
  await p.fill('#name', name); await p.locator('[data-act="avatar"]').nth(av).click(); await p.locator('[data-act="color"]').nth(col).click();
  await act(p, 'join');
}
// host-side bots for riders not driven by a real phone
const bots = (host, human = []) => host.evaluate(({ human }) => {
  clearInterval(window.__bots);
  window.__bots = setInterval(() => {
    const sim = window.__room.rt?.sim; if (!sim || !sim.items) return; const S = { edge: 50, W: 1000, line: 260 };
    sim.ps.forEach((p, i) => { if (human.includes(p.id) || !p.alive) return; const py = sim.D + S.line + p.dy; const skill = 0.35 + (i % 4) * 0.18; let best = p.x, bv = -1e9;
      for (let cx = 90; cx <= 910; cx += 30) { let v = -Math.abs(cx - p.x) * .15; for (let k = p.next; k < sim.items.length; k++) { const it = sim.items[k]; if (it.y > py + 250 + skill * 450) break; const w = 1 - (it.y - py) / 700; const dx = Math.abs(cx - it.x);
        if ((it.k === 'tree' || it.k === 'rock') && dx < 80) v -= 900 * w; else if (it.k === 'bank' && dx < it.w / 2 + 40 && p.air <= 0) v -= 700 * w; else if ((it.k === 'ramp' || it.k === 'boost') && dx < it.w / 2) v += 120 * w * skill; else if (it.k === 'coin' && dx < 40) v += 60 * w * skill; else if (it.k === 'gate' && dx < 90) v += 120 * w * skill; }
        if (v > bv) { bv = v; best = cx; } }
      if (Math.random() < 0.35 + skill * 0.6) sim.setInput(p.id, { s: Math.max(-1, Math.min(1, (best - p.x) / 90)) }); });
  }, 33);
}, { human });
const pidOf = (p) => p.evaluate(() => window.__player.ui.you?.pid);
const waitFinal = (host, ms = 120000) => host.waitForFunction(() => window.__room.s.play?.stage === 'final', null, { timeout: ms, polling: 400 });
const waitLive = (host) => host.waitForFunction(() => window.__room.s.play?.stage === 'live', null, { timeout: 20000, polling: 100 });
const sledLoaded = (p) => p.evaluate(() => performance.getEntriesByType('resource').filter(e => /sled/.test(e.name)).map(e => e.name.split('/').pop()));
// counters: phone 'in' messages sent; host 'rt' message bytes
const countIn = (p) => p.evaluate(() => { if (window.__inCount) return; window.__inCount = []; const o = window.__fpSend; window.__fpSend = (m) => { if (m.data && m.data.startsWith('{"t":"in"')) window.__inCount.push(performance.now()); return o(m); }; });
const countRt = (p) => p.evaluate(() => { if (window.__rtBytes) return; window.__rtBytes = []; const o = window.__fpSend; window.__fpSend = (m) => { if (m.data && m.data.startsWith('{"t":"rt"')) window.__rtBytes.push(m.data.length); return o(m); }; });
const perfOn = (p) => p.evaluate(() => { window.__sledPerf = []; window.__fi = []; let l = performance.now(); const f = (t) => { window.__fi.push(t - l); l = t; if (window.__fi.length < 3000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
const stats = (a) => { if (!a.length) return 'n/a'; const s = a.slice().sort((x, y) => x - y); const avg = a.reduce((x, y) => x + y, 0) / a.length; return 'avg ' + avg.toFixed(2) + ' ms, p95 ' + s[Math.floor(s.length * .95)].toFixed(2) + ' ms (n=' + a.length + ')'; };
async function perfReport(p, label) { const r = await p.evaluate(() => ({ d: window.__sledPerf || [], f: (window.__fi || []).slice(5) })); metrics[label] = { draw: stats(r.d), frame: stats(r.f) }; log('PERF', label, 'draw', metrics[label].draw, '| frame interval', metrics[label].frame); }
// real thumb: hold the steer pad left/right side for a while, then slide
async function thumb(p, ms) {
  const box = await p.locator('[data-steer]').boundingBox(); const t0 = Date.now(); let moves = 0; const y = box.y + box.height / 2;
  await p.mouse.move(box.x + box.width / 2, y); await p.mouse.down();
  while (Date.now() - t0 < ms) { const u = 0.5 + Math.sin((Date.now() - t0) / 700) * 0.45; await p.mouse.move(box.x + u * box.width, y, { steps: 2 }); moves++; await p.waitForTimeout(40); }
  await p.mouse.up(); return moves;
}
const steerOf = (host, pid) => host.evaluate((id) => window.__room.rt?.sim.ps.find(q => q.id === id)?.steer, pid);

if (part === 'all' || part === 'tv') {
  const tv = await dev('TV', 1920, 1080, false);
  await tv.goto(BASE + '/host.html?new=1'); await tv.waitForSelector('.code span', { timeout: 40000 });
  const code = await tv.evaluate(() => window.__room.code); log('room', code);
  const A = await dev('A-390', 390, 844), B = await dev('B-430', 430, 932), C = await dev('C-390', 390, 844), D = await dev('D-390', 390, 844), E = await dev('E-430', 430, 932);
  const phones = [A, B, C, D, E]; const people = [['Nolan', 0, 1], ['Aunt Jess', 4, 4], ['Ev', 3, 2], ['Dad', 1, 0], ['Mom', 2, 5]];
  for (let i = 0; i < 5; i++) await joinPhone(phones[i], code, ...people[i]);
  await tv.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 5, null, { timeout: 60000 });
  await A.waitForSelector('.hostbox');
  await act(A, 'game', 'sled'); await act(A, 'mode', 'ffa'); await act(A, 'length', 'short'); await A.waitForTimeout(400);
  await shot(A, 'p390-lobby-host-sled.png'); await audit(A, 'lobby-390'); await shot(tv, 'tv-1920-lobby-sled.png');
  log('LAZY lobby: sled files loaded TV', JSON.stringify(await sledLoaded(tv)), 'phone A', JSON.stringify(await sledLoaded(A)));
  await countRt(tv); await countIn(A); await countIn(B);
  await act(A, 'start'); await A.waitForTimeout(1200); await shot(B, 'p430-sled-countdown.png');
  log('LAZY after start: TV', JSON.stringify(await sledLoaded(tv)), 'phone A', JSON.stringify(await sledLoaded(A)));
  await waitLive(tv); const pa = await pidOf(A), pb = await pidOf(B); await bots(tv, [pa, pb]);
  for (const p of [tv, A, B]) await perfOn(p);
  const ta = thumb(A, 7000), tb = thumb(B, 7000);
  await A.waitForTimeout(600); log('A steer while holding', await steerOf(tv, pa));
  await A.waitForTimeout(2400); await shot(A, 'p390-sled-controller.png'); await audit(A, 'ctl-390'); await shot(B, 'p430-sled-controller.png'); await audit(B, 'ctl-430');
  await shot(tv, 'tv-1920-sled-ffa.png');
  log('thumb moves', await ta, await tb);
  const ins = await A.evaluate(() => window.__inCount); const span = (ins.at(-1) - ins[0]) / 1000; let maxPerSec = 0; for (let i = 0; i < ins.length; i++) { let n = 0; for (let j = i; j < ins.length && ins[j] - ins[i] < 1000; j++) n++; maxPerSec = Math.max(maxPerSec, n); }
  metrics.input = ins.length + ' inputs in ' + span.toFixed(1) + ' s = ' + (ins.length / span).toFixed(1) + '/s avg, ' + maxPerSec + '/s max in any 1 s window'; log('INPUT', metrics.input);
  // keyboard (desktop testing)
  await A.keyboard.down('ArrowLeft'); await A.waitForTimeout(300); const kl = await steerOf(tv, pa); await A.keyboard.up('ArrowLeft'); await A.keyboard.down('d'); await A.waitForTimeout(300); const kr = await steerOf(tv, pa); await A.keyboard.up('d'); await A.waitForTimeout(300);
  log('KEYBOARD steer left', kl, 'right', kr, 'released', await steerOf(tv, pa));
  await perfReport(tv, 'TV 1920x1080'); await perfReport(A, 'phone 390 controller'); await perfReport(B, 'phone 430 controller');
  await bots(tv, []); await waitFinal(tv); await tv.waitForTimeout(800);
  const rb = await tv.evaluate(() => window.__rtBytes); metrics.snapshot = 'avg ' + (rb.reduce((a, b) => a + b, 0) / rb.length).toFixed(0) + ' bytes per rt message (5 riders, ~30/s per phone), max ' + Math.max(...rb); log('SNAP', metrics.snapshot);
  await shot(tv, 'tv-1920-sled-final.png'); await shot(A, 'p390-sled-final-host.png'); await audit(A, 'final-390'); await shot(B, 'p430-sled-final.png');
  log('ffa', await tv.evaluate(() => { const p = window.__room.s.play, n = (id) => window.__room.s.players[id].name; return p.ranked.map(id => n(id) + ':' + p.score[id] + '+' + p.pts[id]).join(' '); }));
  // 1v1 with spectators
  await act(A, 'lobby'); await A.waitForTimeout(300); await act(A, 'mode', '1v1'); await A.waitForTimeout(400);
  const duel = await tv.evaluate(() => window.__room.s.duel.slice()); log('1v1', duel.length);
  await act(A, 'start'); await waitLive(tv); await bots(tv, []); await tv.waitForTimeout(2500);
  for (const p of phones) if (!duel.includes(await pidOf(p))) { await shot(p, 'p' + p.viewportSize().width + '-sled-spectator.png'); await audit(p, 'spectator'); break; }
  await shot(tv, 'tv-1920-sled-1v1.png'); await waitFinal(tv); await tv.waitForTimeout(500);
  log('1v1 pts', await tv.evaluate(() => JSON.stringify(Object.values(window.__room.s.play.pts))));
  // 2v2
  await act(A, 'lobby'); await A.waitForTimeout(300); await act(A, 'mode', 'teams'); await A.waitForTimeout(400);
  await act(A, 'start'); await waitLive(tv); await bots(tv, []); await tv.waitForTimeout(3000); await shot(tv, 'tv-1920-sled-2v2.png');
  await shot(E, 'p430-sled-2v2-controller.png'); await audit(E, '2v2-430');
  await waitFinal(tv); await tv.waitForTimeout(600); log('teams', await tv.evaluate(() => JSON.stringify(window.__room.s.play.teams)));
  await shot(tv, 'tv-1920-sled-2v2-final.png'); await shot(C, 'p390-sled-2v2-final.png');
  await act(A, 'endnight'); await tv.waitForTimeout(1500); await shot(tv, 'tv-1920-results.png');
  log('results', await tv.evaluate(() => { const r = window.__room.results(); return JSON.stringify([r.highlights?.map(h => h.title), r.awards?.map(a => a.title)]); }));
  log('night', await tv.evaluate(() => window.__room.livePlayers().map(p => p.name + ':' + window.__room.s.night.points[p.id]).join(' ')));
}
if (part === 'all' || part === 'notv') {
  const H = await dev('Host-noTV-390', 390, 844);
  await H.goto(BASE + '/host.html?mode=phone&new=1'); await H.waitForSelector('#name');
  await H.fill('#name', 'Mom'); await H.locator('[data-act="avatar"]').nth(2).click(); await act(H, 'join');
  await H.waitForSelector('.board', { timeout: 40000 });
  const code = await H.evaluate(() => window.__room.code);
  const J = await dev('J-430', 430, 932), K = await dev('K-390', 390, 844);
  await joinPhone(J, code, 'Everett', 5, 3); await joinPhone(K, code, 'Grandpa', 1, 5);
  await H.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 3, null, { timeout: 60000 });
  const ph = await pidOf(H), pj = await pidOf(J);
  await act(H, 'game', 'sled'); await act(H, 'mode', 'ffa'); await H.waitForTimeout(300);
  await shot(H, 'p390-notv-lobby-sled.png');
  await act(H, 'start'); await waitLive(H); await bots(H, [ph, pj]); await perfOn(H); await perfOn(J);
  const t1 = thumb(H, 6000), t2 = thumb(J, 6000);
  await H.waitForTimeout(3500); await shot(H, 'p390-notv-sled.png'); await audit(H, 'notv-390'); await shot(J, 'p430-notv-sled.png'); await audit(J, 'notv-430');
  await t1; await t2;
  await H.setViewportSize({ width: 430, height: 932 }); await H.waitForTimeout(500); await shot(H, 'p430-notv-sled-host.png'); await audit(H, 'notv-host-430'); await H.setViewportSize({ width: 390, height: 844 });
  await J.setViewportSize({ width: 390, height: 844 }); await J.waitForTimeout(500); await shot(J, 'p390-notv-sled-J.png'); await J.setViewportSize({ width: 430, height: 932 });
  await perfReport(H, 'No-TV host phone 390'); await perfReport(J, 'No-TV phone 430');
  await bots(H, []); await waitFinal(H); await H.waitForTimeout(700); await shot(H, 'p390-notv-sled-final.png'); await shot(J, 'p430-notv-sled-final.png'); await audit(J, 'notv-final-430');
}
log('METRICS', JSON.stringify(metrics, null, 1));
log('PAGEERRORS', errors.length, JSON.stringify(errors.slice(0, 10)), 'CONSOLE ERRORS', cerrors.length, JSON.stringify(cerrors.slice(0, 10)));
await browser.close();
