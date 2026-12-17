import { chromium } from 'playwright-core'; import { installFakePeer } from './fakepeer.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); await installFakePeer(c); const S = await c.newPage(); S.on('pageerror', e => errs.push(e.message));
await S.goto('http://localhost:8787/host.html?mode=phone&new=1&solo=1'); await S.waitForSelector('#name'); await S.fill('#name', 'Eddie'); await S.click('[data-act="join"]'); await S.waitForSelector('.htabs');
await S.click('[data-act="game"][data-v="papertoss"]'); await S.click('[data-act="start"]'); await S.waitForFunction(() => ['howto', 'play'].includes(window.__room.s.phase));
await S.evaluate(() => window.__room.command({ cmd: 'skipIntro' })); await S.waitForFunction(() => window.__room.rt?.sim?.ph === 'toss', null, { timeout: 20000 });
const evs = []; await S.exposeFunction('__log', (e) => evs.push(e)); await S.evaluate(() => { const sim = window.__room.rt.sim; const push = sim.events.push.bind(sim.events); sim.events.push = (e) => { if (e.e === 'toss') window.__log({ pw: e.pw, res: e.res, can: e.can[1] }); return push(e); }; });
const bb = await S.locator('[data-pad]').boundingBox(); const x = bb.x + bb.width / 2, y = bb.y + bb.height - 30;
// gentle flick: 90 px over ~300 ms; medium: 160 px over ~120 ms; hard: 220 px over ~50 ms
for (const [name, dist, steps, wait] of [['gentle', 90, 10, 30], ['medium', 160, 6, 18], ['hard', 220, 3, 12]]) {
  await S.mouse.move(x, y); await S.mouse.down(); for (let i = 1; i <= steps; i++) { await S.mouse.move(x, y - dist * i / steps); await S.waitForTimeout(wait); } await S.mouse.up();
  await S.waitForTimeout(2300); if (name === 'medium') await S.screenshot({ path: '/tmp/lob/pow.png' }); console.log(name, JSON.stringify(evs.at(-1)), '| meter:', await S.textContent('[data-pow] span'));
}
console.log('ERRORS', JSON.stringify(errs)); await b.close();
