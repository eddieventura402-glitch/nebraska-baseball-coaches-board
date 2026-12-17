// Times how long the No-TV host page takes to come back after a reload (iOS often reloads a tab you return to).
import { chromium } from 'playwright-core';
import { installFakePeer } from './fakepeer.mjs';
const BASE = 'http://localhost:8787';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await installFakePeer(c);
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(BASE + '/host.html?mode=phone&new=1'); await p.waitForSelector('#name'); await p.fill('#name', 'Eddie');
await p.locator('[data-act="avatar"]').first().click(); await p.click('[data-act="join"]').catch(() => {});
await p.waitForFunction(() => window.__room?.code, null, { timeout: 20000 }); const code = await p.evaluate(() => window.__room.code);
const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await installFakePeer(c2); const ph = await c2.newPage(); await ph.goto(BASE + '/join/' + code); await ph.waitForSelector('#name'); await ph.fill('#name', 'Kid'); await ph.locator('[data-act="avatar"]').nth(1).click(); await ph.click('[data-act="join"]');
await p.waitForFunction(() => window.__room.livePlayers().filter(q => q.connected).length === 2, null, { timeout: 20000 });
for (const how of (process.argv[2] || 'reload,hide').split(',')) {
  const t0 = Date.now();
  if (how === 'reload') { await p.reload(); }
  else { await p.evaluate(() => { window.__room && window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(300); await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); }
  let shown = 0; await p.waitForFunction(() => document.querySelector('#app')?.children.length > 0 && !document.querySelector('.tvboot'), null, { timeout: 60000 }).then(() => shown = Date.now() - t0).catch(() => shown = -1);
  await p.waitForFunction((code) => window.__room?.code === code, code, { timeout: 60000 }).catch(() => {});
  const ok = await ph.waitForFunction(() => document.querySelector('.statusdot.ok, .conn.ok') || window.__player?.ui?.status === 'connected', null, { timeout: 60000 }).then(() => Date.now() - t0).catch(() => -1);
  console.log(how, '| screen back', shown + 'ms', '| same code', (await p.evaluate(() => window.__room?.code)) === code, '| kid reconnected', ok + 'ms');
}
console.log('ERRORS', JSON.stringify(errs)); await b.close();
