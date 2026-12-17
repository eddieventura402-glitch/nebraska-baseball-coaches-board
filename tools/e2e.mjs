// Real multi-device test: TV host + phones in separate browser contexts, talking over PeerJS/WebRTC.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { installFakePeer } from './fakepeer.mjs';
const FAKE = process.env.REAL_PEER !== '1';
const BASE = process.env.BASE || 'http://localhost:8787';
const SHOTS = '/workspace/party-game-hub-shots/all-games/raw-trivia/';
const part = process.argv[2] || 'all';
fs.mkdirSync(SHOTS, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const errors = [];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-features=WebRtcHideLocalIpsWithMdns', '--autoplay-policy=no-user-gesture-required'] });
async function dev(name, w, h, mobile = true) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, acceptDownloads: true });
  if (FAKE) await installFakePeer(ctx);
  const p = await ctx.newPage(); p._n = name;
  p.on('pageerror', e => { errors.push(name + ': ' + e.message); log('PAGEERROR', name, e.message); });
  p.on('console', m => { if (m.type() === 'error') log('console.error', name, m.text().slice(0, 200)); });
  return p;
}
const shot = async (p, file) => { await p.waitForTimeout(350); await p.screenshot({ path: SHOTS + file }); log('shot', file); };
async function audit(p, label) {
  // overflow + tap targets on the visible screen
  const r = await p.evaluate(() => {
    const W = innerWidth; const out = { wide: [], small: [], clip: [] };
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('.hidden')) continue;
      const b = el.getBoundingClientRect(); if (!b.width || !b.height) continue;
      if (el.closest('.bg') || el.closest('svg') || el.classList.contains('ghost') || el.classList.contains('toast')) continue;
      if (b.right > W + 1 || b.left < -1) out.wide.push((el.className || el.tagName) + ' ' + Math.round(b.left) + '-' + Math.round(b.right));
      if (el.matches('button,a,input,[data-act],[data-drag]') && !el.closest('.codebox') && (b.height < 44 || b.width < 44) && !el.matches('.mute')) out.small.push((el.className || el.tagName) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height) + ' ' + (el.textContent || '').trim().slice(0, 18));
      if (['hidden', 'clip'].includes(cs.overflow) || cs.textOverflow === 'ellipsis') { if (el.scrollWidth > el.clientWidth + 2 && !el.matches('.ctl')) out.clip.push((el.className || el.tagName) + ': ' + (el.textContent || '').trim().slice(0, 30)); }
    }
    const ctl = document.querySelector('.ctl'); out.scroll = ctl ? ctl.scrollHeight > ctl.clientHeight + 2 : false;
    return out;
  });
  const uniq = (a) => [...new Set(a)].slice(0, 8);
  log('AUDIT', label, JSON.stringify({ wide: uniq(r.wide), small: uniq(r.small), clip: uniq(r.clip), scrolls: r.scroll }));
  return r;
}
const act = (p, a, v) => p.click('[data-act="' + a + '"]' + (v != null ? '[data-v="' + v + '"]' : ''));
async function joinPhone(p, { code, viaLink, name, level, avatarIdx, colorIdx }) {
  await p.goto(BASE + (viaLink ? '/join/' + code : '/join/'));
  await p.waitForSelector('#name');
  if (!viaLink) { await p.click('.codebox'); await p.keyboard.type(code.toLowerCase(), { delay: 40 }); }
  await p.fill('#name', name);
  await p.locator('[data-act="avatar"]').nth(avatarIdx).click();
  await p.locator('[data-act="color"]').nth(colorIdx).click();
}
async function waitStage(p, fn, arg, timeout = 40000) { await p.waitForFunction(fn, arg, { timeout, polling: 150 }); }
const stageOf = (p) => p.evaluate(() => { const u = window.__player?.ui; return u?.st ? (u.st.phase + ':' + (u.st.trivia?.stage || '') + ':' + (u.st.trivia?.index ?? '')) : 'none'; });

if (part === 'all' || part === 'tv') {
  const tv = await dev('TV', 1920, 1080, false);
  await tv.goto(BASE + '/host.html?new=1');
  await tv.waitForSelector('.code span', { timeout: 40000 });
  const code = await tv.evaluate(() => window.__room.code);
  log('room', code);
  const A = await dev('A-easy-390', 390, 844), B = await dev('B-hard-430', 430, 932), C = await dev('C-medium-390', 390, 844), D = await dev('D-hard-390', 390, 844);
  // join by typed code (A) and by link (B, C, D)
  await A.goto(BASE + '/join/'); await A.waitForSelector('#name'); await shot(A, 'phone-390-join.png'); await audit(A, 'join390');
  await joinPhone(A, { code, viaLink: false, name: 'Nolan', level: 'easy', avatarIdx: 0, colorIdx: 1 });
  await shot(A, 'phone-390-join-filled.png');
  await act(A, 'join');
  await B.goto(BASE + '/join/' + code); await B.waitForSelector('#name'); await shot(B, 'phone-430-join-link.png'); await audit(B, 'join430');
  await joinPhone(B, { code, viaLink: true, name: 'Aunt Jess', level: 'hard', avatarIdx: 4, colorIdx: 4 }); await act(B, 'join');
  await joinPhone(C, { code, viaLink: true, name: 'Ev', level: 'x', avatarIdx: 3, colorIdx: 2 }); await act(C, 'join');
  await joinPhone(D, { code, viaLink: true, name: 'Dad', level: 'hard', avatarIdx: 1, colorIdx: 0 }); await act(D, 'join');
  await tv.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 4, null, { timeout: 60000 });
  log('4 phones connected', await tv.evaluate(() => window.__room.livePlayers().map(p => p.name + (p.host ? '*' : '') + ':' + p.level).join(', ')));
  await A.waitForSelector('.hostbox');
  await shot(A, 'phone-390-lobby-host.png'); await audit(A, 'lobby390-host');
  await act(C, 'ready'); await B.waitForTimeout(400);
  await shot(B, 'phone-430-lobby.png'); await audit(B, 'lobby430');
  await B.setViewportSize({ width: 390, height: 844 }); await shot(B, 'phone-390-lobby.png'); await B.setViewportSize({ width: 430, height: 932 });
  await A.setViewportSize({ width: 430, height: 932 }); await shot(A, 'phone-430-lobby-host.png'); await audit(A, 'lobby430-host'); await A.setViewportSize({ width: 390, height: 844 });
  await shot(tv, 'tv-1920-lobby-ffa.png');
  // modes live on Racing / Neon Rally now (Family Trivia has none)
  log('trivia mode picker shown on host phone:', await A.$$eval('[data-act="mode"]', b => b.length));
  await act(A, 'game', 'hop'); await A.waitForTimeout(300);
  // 1v1
  await act(A, 'mode', '1v1'); await A.waitForTimeout(500);
  log('1v1 duel', await tv.evaluate(() => window.__room.s.duel.length), 'canStart', await tv.evaluate(() => window.__room.canStart()));
  await shot(tv, 'tv-1920-lobby-1v1.png');
  // 2v2 teams: shuffle from host phone, then drag on TV and on host phone
  await act(A, 'mode', 'teams'); await A.waitForTimeout(400);
  await act(A, 'shuffle'); await A.waitForTimeout(500);
  const t0 = await tv.evaluate(() => window.__room.livePlayers().map(p => p.name + ':' + p.team).join(', ')); log('after shuffle', t0);
  // TV mouse drag: first red chip -> blue column
  const chip = tv.locator('.tcol.red [data-drag]').first(); const name0 = await chip.textContent();
  const cb = await chip.boundingBox(); const blue = await tv.locator('.tcol.blue').boundingBox();
  await tv.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await tv.mouse.down(); await tv.mouse.move(cb.x + 40, cb.y + 20, { steps: 4 });
  await tv.mouse.move(blue.x + blue.width / 2, blue.y + blue.height - 30, { steps: 8 }); await tv.mouse.up(); await tv.waitForTimeout(400);
  log('TV drag', name0, '->', await tv.evaluate((n) => window.__room.livePlayers().find(p => p.name === n.trim())?.team, name0));
  // phone drag back (touch-like pointer events via mouse on mobile context)
  const pchip = A.locator('.tcol.blue [data-drag]').first(); const pn = await pchip.textContent();
  const pb = await pchip.boundingBox(); const red = await A.locator('.tcol.red').boundingBox();
  await A.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2); await A.mouse.down(); await A.mouse.move(pb.x + 20, pb.y + 10, { steps: 3 });
  await A.mouse.move(red.x + red.width / 2, red.y + red.height / 2, { steps: 8 }); await A.mouse.up(); await A.waitForTimeout(400);
  log('phone drag', pn, '->', await tv.evaluate((n) => window.__room.livePlayers().find(p => p.name === n.trim())?.team, pn));
  // player picks own team on B
  const bTeam = await tv.evaluate(() => window.__room.livePlayers().find(p => p.name === 'Aunt Jess').team);
  await act(B, 'team', bTeam === 'red' ? 'blue' : 'red'); await B.waitForTimeout(400);
  log('B self-switch', bTeam, '->', await tv.evaluate(() => window.__room.livePlayers().find(p => p.name === 'Aunt Jess').team));
  await shot(B, 'phone-430-teams.png'); await audit(B, 'teams430');
  await B.setViewportSize({ width: 390, height: 844 }); await shot(B, 'phone-390-teams.png'); await B.setViewportSize({ width: 430, height: 932 });
  await shot(A, 'phone-390-lobby-host-teams.png');
  await shot(tv, 'tv-1920-lobby-teams.png');
  // reconnect: reload C in lobby
  await C.reload(); await C.waitForFunction(() => window.__player?.ui?.screen === 'room' && window.__player.ui.status === 'connected', null, { timeout: 40000 });
  log('C reload rejoined as same player:', await tv.evaluate(() => window.__room.livePlayers().length === 4 && window.__room.livePlayers().every(p => p.connected)));
  // settings and start (5 questions: Q4 is a race round)
  await act(A, 'game', 'trivia'); await A.waitForTimeout(300); await act(A, 'difficulty', 'easy'); await A.waitForTimeout(200);
  await shot(A, 'phone-390-lobby-host-trivia.png'); await audit(A, 'lobby390-trivia');
  await A.setViewportSize({ width: 430, height: 932 }); await shot(A, 'phone-430-lobby-host-trivia.png'); await audit(A, 'lobby430-trivia'); await A.setViewportSize({ width: 390, height: 844 });
  await shot(tv, 'tv-1920-lobby-trivia.png');
  await act(A, 'qcount', 5); await act(A, 'timer', 15); await A.waitForTimeout(300);
  await act(A, 'start');
  const phones = [A, B, C, D]; const shotsDone = new Set(); let tvQ = false, tvR = false, tvRace = false, tvStand = false;
  const deadline = Date.now() + 240000;
  while (Date.now() < deadline) {
    const st = await tv.evaluate(() => { const t = window.__room.s.trivia; return t ? { stage: t.stage, index: t.index, race: t.current?.race } : { stage: window.__room.s.phase }; });
    if (st.stage === 'final' || st.stage === 'results') break;
    if (st.stage === 'question') {
      await A.waitForSelector('[data-act="answer"]', { timeout: 5000 }).catch(() => {});
      if (st.index === 0 && !shotsDone.has('q0')) {
        shotsDone.add('q0');
        await shot(A, 'phone-390-trivia-easy.png'); await audit(A, 'easy390');
        await A.setViewportSize({ width: 430, height: 932 }); await shot(A, 'phone-430-trivia-easy.png'); await audit(A, 'easy430'); await A.setViewportSize({ width: 390, height: 844 });
        await shot(B, 'phone-430-trivia-hard.png'); await audit(B, 'hard430');
        await B.setViewportSize({ width: 390, height: 844 }); await shot(B, 'phone-390-trivia-hard.png'); await audit(B, 'hard390'); await B.setViewportSize({ width: 430, height: 932 });
        await shot(C, 'phone-390-trivia-medium.png');
      }
      if (!tvQ) { tvQ = true; await shot(tv, 'tv-1920-trivia-question.png'); }
      if (st.race && !tvRace) { tvRace = true; await shot(tv, 'tv-1920-trivia-race.png'); await A.waitForTimeout(300); await shot(A, 'phone-390-trivia-race.png'); }
      // answer: A right, B right, C wrong-ish (random), D right after delay
      for (const p of phones) {
        const has = await p.$('[data-act="answer"]'); if (!has) continue;
        const correctIdx = await tv.evaluate((nm) => { const r = window.__room; const p = r.livePlayers().find(x => x.name === nm); return r.questionFor(p.id)?.correct; }, await p.evaluate(() => window.__player.ui.profile.name));
        const pick = p === C ? (st.index % 2 ? correctIdx : (correctIdx + 1) % 4) : correctIdx;
        await p.click('[data-act="answer"][data-v="' + pick + '"]').catch(() => {});
        if (st.index === 0 && p === A) { await A.waitForTimeout(200); await shot(A, 'phone-390-trivia-easy-locked.png'); }
      }
      await tv.waitForFunction((i) => { const t = window.__room.s.trivia; return !t || t.index !== i || t.stage !== 'question'; }, st.index, { timeout: 30000 });
      continue;
    }
    if (st.stage === 'reveal') {
      if (!tvR) { tvR = true; await A.waitForTimeout(500); await shot(tv, 'tv-1920-trivia-reveal.png'); await shot(A, 'phone-390-trivia-easy-reveal.png'); await shot(C, 'phone-390-trivia-medium-reveal.png'); await audit(A, 'reveal390'); }
    }
    if (st.stage === 'standings' && !tvStand) { tvStand = true; await tv.waitForTimeout(300); await shot(tv, 'tv-1920-trivia-standings.png'); await shot(B, 'phone-430-standings.png'); }
    await tv.waitForTimeout(250);
  }
  await A.waitForSelector('[data-act="endnight"]', { timeout: 20000 });
  await tv.waitForTimeout(500);
  await shot(tv, 'tv-1920-trivia-final.png'); await shot(A, 'phone-390-trivia-final-host.png'); await audit(A, 'final390'); await shot(B, 'phone-430-trivia-final.png');
  log('final scores', await tv.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(window.__room.s.trivia.score).map(([k, v]) => [window.__room.s.players[k].name, v])))), 'teams', await tv.evaluate(() => JSON.stringify(window.__room.s.trivia.teams)));
  await act(A, 'endnight');
  await B.waitForSelector('.rimg img[src^="data:"]', { timeout: 20000 }); await A.waitForSelector('.rimg img[src^="data:"]', { timeout: 20000 });
  await shot(B, 'phone-430-results.png'); await audit(B, 'results430'); await shot(A, 'phone-390-results.png'); await audit(A, 'results390');
  await tv.waitForSelector('#resimg[src^="data:"]', { timeout: 20000 }); await shot(tv, 'tv-1920-results.png');
  // Save Image (headless has no share sheet -> download)
  const [dl] = await Promise.all([B.waitForEvent('download', { timeout: 15000 }), act(B, 'save')]);
  await dl.saveAs(SHOTS + 'results-saved-from-phone.png'); log('saved image', dl.suggestedFilename());
  const dim = await B.evaluate(async () => { const img = new Image(); img.src = document.querySelector('.rimg img').src; await img.decode(); return img.naturalWidth + 'x' + img.naturalHeight; }); log('results image size', dim);
  // keep playing -> back to lobby, night totals kept
  await act(A, 'lobby'); await A.waitForTimeout(600); log('after keep playing phase', await tv.evaluate(() => window.__room.s.phase + ' games=' + window.__room.s.night.games));
  for (const p of [tv, A, B, C, D]) await p.context().close();
}

if (part === 'all' || part === 'notv') {
  const H = await dev('Host-noTV-390', 390, 844);
  await H.goto(BASE + '/host.html?mode=phone&new=1'); await H.waitForSelector('#name');
  await shot(H, 'phone-390-notv-create.png'); await audit(H, 'notv-create');
  await H.fill('#name', 'Mom'); await H.locator('[data-act="avatar"]').nth(2).click();
  await act(H, 'join');
  await H.waitForSelector('.board', { timeout: 40000 });
  const code = await H.evaluate(() => window.__room.code); log('noTV room', code);
  const J = await dev('J-easy-430', 430, 932), K = await dev('K-medium-390', 390, 844);
  await joinPhone(J, { code, viaLink: true, name: 'Everett', level: 'easy', avatarIdx: 5, colorIdx: 3 }); await act(J, 'join');
  await joinPhone(K, { code, viaLink: true, name: 'Grandpa', level: 'x', avatarIdx: 1, colorIdx: 5 }); await act(K, 'join');
  await H.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 3, null, { timeout: 60000 });
  await H.waitForTimeout(500);
  await shot(H, 'phone-390-notv-lobby.png'); await audit(H, 'notv-lobby390');
  await H.setViewportSize({ width: 430, height: 932 }); await shot(H, 'phone-430-notv-lobby.png'); await audit(H, 'notv-lobby430'); await H.setViewportSize({ width: 390, height: 844 });
  await act(H, 'qcount', 5); await act(H, 'start');
  await H.waitForSelector('[data-act="answer"]', { timeout: 30000 });
  await shot(H, 'phone-390-notv-trivia.png'); await audit(H, 'notv-trivia390');
  await H.setViewportSize({ width: 430, height: 932 }); await shot(H, 'phone-430-notv-trivia.png'); await audit(H, 'notv-trivia430'); await H.setViewportSize({ width: 390, height: 844 });
  await J.waitForSelector('[data-act="answer"]'); await shot(J, 'phone-430-notv-joiner-easy.png');
  // host phone refresh mid-game: room resumes
  await H.reload(); await H.waitForFunction(() => window.__player?.ui?.screen === 'room', null, { timeout: 60000 });
  await H.waitForFunction(() => window.__room && window.__room.livePlayers().filter(p => p.connected).length === 3, null, { timeout: 60000 }).catch(() => {});
  log('noTV host refresh: phase', await H.evaluate(() => window.__room.s.phase + ' connected=' + window.__room.livePlayers().filter(p => p.connected).length));
  // finish the game fast
  const dl2 = Date.now() + 200000;
  while (Date.now() < dl2) {
    const st = await H.evaluate(() => window.__room.s.trivia?.stage || window.__room.s.phase);
    if (st === 'final') break;
    for (const p of [H, J, K]) { const b = await p.$('[data-act="answer"]:not([disabled])'); if (b) await b.click().catch(() => {}); }
    await H.waitForTimeout(400);
  }
  await H.waitForSelector('[data-act="endnight"]', { timeout: 30000 }); await shot(H, 'phone-390-notv-final.png');
  await act(H, 'endnight'); await H.waitForSelector('.rimg img[src^="data:"]', { timeout: 20000 });
  await shot(H, 'phone-390-notv-results.png'); await audit(H, 'notv-results');
  await H.setViewportSize({ width: 430, height: 932 }); await shot(H, 'phone-430-notv-results.png'); 
}
log('PAGE ERRORS', errors.length, errors.slice(0, 5));
await browser.close();
