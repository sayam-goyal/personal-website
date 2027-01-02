// Optional Playwright test against the local PHP preview. No live rooms are accessed.
const { chromium, firefox, webkit } = require('playwright');
const assert = require('node:assert/strict');
const base = `http://127.0.0.1:${Number(process.env.SPLENDOR_PORT ?? 8080)}/splendor/`;
const engines = [chromium, firefox, webkit],
  names = ['Chromium', 'Firefox', 'WebKit'];
const browsers = [],
  pages = [],
  errors = [];
async function player(i) {
  const browser = await engines[i].launch(
    i === 0 && process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {},
  );
  browsers.push(browser);
  console.log(names[i], browser.version());
  const p = await browser.newPage({
    viewport: i === 0 ? { width: 1350, height: 850 } : { width: 390, height: 844 },
    isMobile: i === 2,
    hasTouch: i === 2,
    reducedMotion: 'no-preference',
  });
  pages.push(p);
  p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => {
    console.log(names[i], e.message);
    errors.push(e.message);
  });
  await p.addInitScript((compat) => {
    if (compat) {
      Element.prototype.animate = undefined;
      AbortSignal.timeout = undefined;
      Array.prototype.findLastIndex = undefined;
    }
    window.framesSeen = [];
    window.movesSeen = [];

    new MutationObserver((mutations) => {
      for (const { addedNodes } of mutations)
        for (const n of addedNodes) {
          if (n.nodeType !== 1 || !n.matches('.flying')) continue;
          const item = n.firstElementChild;
          const sample = { type: item.classList[0], frames: 0, dx: 0, dy: 0, removed: false };
          window.framesSeen.push(sample);
          let first;
          function tick() {
            if (!n.isConnected) {
              sample.removed = true;
              return;
            }
            const b = item.getBoundingClientRect(),
              opacity = Number(getComputedStyle(n).opacity);
            if (
              opacity > 0.1 &&
              b.width > 5 &&
              b.height > 5 &&
              b.bottom > 0 &&
              b.top < innerHeight
            ) {
              let x = b.left + b.width / 2,
                y = b.top + b.height / 2;
              first ||= [x, y];
              sample.frames++;
              sample.dx = Math.max(sample.dx, Math.round(Math.abs(x - first[0])));
              sample.dy = Math.max(sample.dy, Math.round(Math.abs(y - first[1])));
            }
            requestAnimationFrame(tick);
          }
          requestAnimationFrame(tick);
        }
    }).observe(document, { subtree: true, childList: true });
    document.addEventListener('animationstart', (e) => window.movesSeen.push(e.animationName));
  }, process.env.COMPAT === '1');
  await p.goto(pages[0] === p ? base : pages[0].url());
  await p.fill('#name', names[i]);
  await p.click('form button');
  await p.waitForSelector('.seat');
  return p;
}
async function check(label, type, n) {
  await Promise.all(
    pages.map((p) =>
      p.waitForFunction((n) => framesSeen.length >= n && framesSeen.every((f) => f.removed), n),
    ),
  );
  for (const [i, p] of pages.entries()) {
    const [fx, moves] = await p.evaluate(() => [framesSeen.splice(0), movesSeen.splice(0)]);
    console.log(label, names[i], fx.map((f) => f.frames + ' frames').join(', '));
    if (label === 'reserve') assert.ok(moves.includes('move-deal'), 'Missing market refill');
    assert.ok(
      fx.some((f) => f.type === type && f.frames >= 3 && f.dx + f.dy > 12),
      label + ' ' + names[i],
    );
  }
}
(async () => {
  try {
    const a = await player(0),
      b = await player(1),
      c = await player(2);
    await a.locator('.seat').nth(2).waitFor();
    await a.click('[data-action=start]');
    await Promise.all(pages.map((p) => p.waitForSelector('.board')));
    for (const x of ['ruby', 'onyx', 'diamond']) await a.click('[data-take=' + x + ']');
    await a.click('[data-action=take]');
    await check('tokens', 'travel-token', 3);
    await b.locator('.market .card').first().click();
    await b.click('[data-action=reserve]');
    await check('reserve', 'card', 2);
    await c.click('[data-tier="2"]');
    await c.click('[data-action=blind]');
    await check('blind', 'deck', 2);
    await Promise.all(pages.map((p) => p.emulateMedia({ reducedMotion: 'reduce' })));
    await a.click('[data-take=emerald]');
    await a.click('[data-take=emerald]');
    await a.click('[data-action=take]');
    await Promise.all(
      pages.map((p) =>
        p.waitForFunction(() => document.querySelector('.latest')?.textContent.includes('2×')),
      ),
    );
    await a.waitForTimeout(900);
    for (const p of pages) assert.equal(await p.evaluate(() => framesSeen.length), 0);
    for (const p of pages) {
      await p.click('[data-action=settings]');
      await p.selectOption('#motion', 'on');
      await p.click('[data-action=close]');
    }
    await b.click('[data-tier="1"]');
    await b.click('[data-action=blind]');
    await check('motion override', 'deck', 2);
    assert.deepEqual(errors, []);
    console.log('PASS reduced motion and all turns');
  } catch (e) {
    console.error(e.message);
    for (const [i, p] of pages.entries())
      console.log(
        i,
        await p.evaluate(() => [
          document.hidden,
          document.querySelector('.turn')?.textContent,
          document.querySelector('#notice')?.textContent,
          window.framesSeen,
          window.movesSeen,
        ]),
      );
    process.exitCode = 1;
  } finally {
    await Promise.all(browsers.map((b) => b.close()));
  }
})();
