const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

for (const failedKey of ['our-slice-economy-77', 'our-slice-bush-v2']) {
  test(`a timber sale preserves progress when writing ${failedKey} fails`, async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage(devices['Pixel 7']);
    await page.route('https://unpkg.com/**', route => route.abort());
    await page.addInitScript(() => {
      if (sessionStorage.getItem('fixture')) return;
      localStorage.setItem('our-slice-cafe-v1', JSON.stringify({ scene: 'bunnings' }));
      localStorage.setItem('our-slice-bush-v2', JSON.stringify({ inventory: { Timber: 6 } }));
      localStorage.setItem('our-slice-economy-77', JSON.stringify({ money: 25, vanTimber: 7 }));
      sessionStorage.setItem('fixture', '1');
    });

    async function reachBruce() {
      const canvas = page.locator('#view');
      const { width, height } = await canvas.boundingBox();
      await canvas.tap({ position: { x: width * 330 / 640, y: height * 240 / 450 } });
      // Interact once the walking sprite is within range of Bruce.
      await page.waitForFunction(() => window.shopPlayerY < 290);
      await page.locator('#explore').tap();
      await page.locator('#sell10').waitFor();
    }
    await page.addInitScript(() => {
      const moveTo = CanvasRenderingContext2D.prototype.moveTo;
      CanvasRenderingContext2D.prototype.moveTo = function (x, y) {
        if (this.fillStyle === '#ad5967') window.shopPlayerY = y + 12;
        return moveTo.call(this, x, y);
      };
    });
    const read = () => page.evaluate(() => {
      const bush = JSON.parse(localStorage.getItem('our-slice-bush-v2'));
      const economy = JSON.parse(localStorage.getItem('our-slice-economy-77'));
      return { pocket: bush.inventory.Timber || 0, van: economy.vanTimber, money: economy.money };
    });

    await page.goto('http://127.0.0.1:8765/index.html?play=1');
    await reachBruce();
    await page.evaluate(failedKey => {
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === failedKey) throw new DOMException('Simulated full storage', 'QuotaExceededError');
        return setItem.call(this, key, value);
      };
    }, failedKey);
    await page.locator('#sell10').tap();
    await page.locator('#msg').filter({ hasText: 'Could not save the sale' }).waitFor();
    await page.reload();
    assert.deepEqual(await read(), { pocket: 6, van: 7, money: 25 });

    await reachBruce();
    await page.locator('#sell10').tap();
    await page.reload();
    assert.deepEqual(await read(), { pocket: 0, van: 3, money: 45 });
  });
}
