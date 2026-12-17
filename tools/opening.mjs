import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
for (const [name, w, h, m, url] of [['phone', 390, 844, true, '/'], ['tv', 1600, 900, false, '/host.html?new=1']]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: m ? 2 : 1, isMobile: m }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8787' + url, { waitUntil: 'commit' }); const t0 = Date.now();
  for (const at of [350, 900, 1600, 2300, 3300]) { await p.waitForTimeout(Math.max(0, at - (Date.now() - t0))); await p.screenshot({ path: '/tmp/open/' + name + '-' + at + '.png' }); }
  console.log(name, 'overlay gone:', await p.evaluate(() => !document.querySelector('.gnintro')), '| page visible:', await p.evaluate(() => !document.documentElement.classList.contains('gn-intro-on')));
  // second visit in the same tab: no intro
  await p.reload(); await p.waitForTimeout(300); console.log(name, 'reload shows intro again:', await p.evaluate(() => !!document.querySelector('.gnintro')));
}
console.log('ERRORS', JSON.stringify(errs)); await b.close();
