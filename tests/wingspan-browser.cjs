const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    args: ['--disable-background-networking'],
  });
  try {
    const a = await browser.newPage({ viewport: { width: 1380, height: 880 } }),
      b = await browser.newPage({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      });
    const pages = [a, b];
    const errors = [];
    const shot = (p, n) =>
      process.env.SHOTS
        ? p
            .waitForTimeout(550)
            .then(() =>
              p.screenshot({ path: process.env.SHOTS + '/' + n + '.png', fullPage: true }),
            )
        : null;
    const button = (p, cmd) => p.locator('[data-a="' + cmd + '"]');
    for (const p of pages) {
      p.setDefaultTimeout(8500);
      p.on('pageerror', (e) => {
        console.log(e);
        errors.push(e.message);
      });
      p.on('response', async (r) => {
        if (r.status() >= 400) console.log(r.url(), r.status(), await r.text());
      });
      await p.route('**/*', (r) =>
        new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort(),
      );
      await p.goto('http://127.0.0.1:4178/wingspan/');
      await p.locator('#name').waitFor();
      await shot(p, 'landing' + pages.indexOf(p));
    }
    await button(a, 'settings').click();
    await shot(a, 'settings');
    assert.equal(await a.locator('input:checked').count(), 0);
    await button(a, 'save').click();
    await a.fill('#name', 'Arun');
    await a.locator('form .primary').click();
    await button(a, 'copy').waitFor();
    await shot(a, 'lobby');
    await b.goto(a.url());
    await b.fill('#name', 'Mira');
    await b.locator('form .primary').click();
    await button(a, 'start').click();
    for (const p of pages) {
      await p.locator('.starting').waitFor();
      await shot(p, 'setup' + pages.indexOf(p));
      await p.locator('[data-a^="keep:"]').first().click();
      await button(p, 'food:rodent').click();
      await p.locator('[data-a^="bonus:"]').first().click();
      await button(p, 'ready').click();
    }
    for (const p of pages) {
      await p.locator('.mat').waitFor();
      const mat = p.locator('.mat');
      assert.equal(await mat.locator('.columnCosts .eggPiece').count(), 6);
      for (const row of [0, 1, 2]) {
        const slots = mat.locator('.row' + row + ' .space');
        assert.equal(await slots.count(), 6);
        for (let k = 0; k < 6; k++) {
          const slot = slots.nth(k);
          assert.equal(
            await slot.locator('.benefit .piece').count(),
            1 + Math.floor(k / 2) + (row === 1 ? 1 : 0),
          );
          assert.equal(await slot.locator('.exchange').count(), k % 2);
        }
      }
      await shot(p, 'board' + pages.indexOf(p));
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    }
    const first = (await a.locator('.actionGrid').count()) ? a : b;
    const second = first === a ? b : a;
    await first.locator('.hand .bare').first().click();
    await shot(first, 'payment');
    await button(first, 'close').click();
    await first.locator('.mat .row2 .space:enabled').click();
    await first.locator('.tray .bare').first().click();
    await shot(first, 'drawing');
    await first.locator('dialog .primary').click();
    await second.locator('.mat .row0 .rowName:enabled').click();
    await second.locator('.face:enabled').first().click();
    await first.locator('.actionGrid').waitFor();
    await first.reload();
    await first.locator('.actionGrid').waitFor();
    assert.equal(await first.locator('.hand .bare').count(), 2);
    for (const c of await first.locator('.hand .bare').all()) {
      await c.click();
      if (await button(first, 'place').isEnabled()) {
        await button(first, 'place').click();
        await first.locator('.placed').waitFor();
        await shot(first, 'placed');
        if (await button(first, 'choose:skip').count()) await button(first, 'choose:skip').click();
        break;
      }
      await button(first, 'close').click();
    }
    await button(first, 'goals').click();
    await shot(first, 'goals');
    assert.deepEqual(errors, []);
    console.log('Two seats, setup, drawing, food and reload OK');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
