const {openTestMenu} = require('./support/visible-menu.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

test('a parked HiAce stays parked after reloading at the FIFO terminal', { timeout: 20000 }, async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage(devices['Pixel 7']);
  await page.route('https://unpkg.com/**', route => route.abort());
  await page.addInitScript(() => {
    if (!localStorage.getItem('our-slice-cafe-v1')) {
      localStorage.setItem('our-slice-cafe-v1', JSON.stringify({ scene: 'airport' }));
    }
  });
  await page.goto('http://127.0.0.1:8765/index.html?play=1');
  await openTestMenu(page,'Actions','camp');
  await page.evaluate(() => {
    const random = Math.random;
    const freeBays = [0.5, 0.6];
    Math.random = () => freeBays.length ? freeBays.shift() : random();
    const fillRect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, width, height) {
      if (this.fillStyle === '#aeb7ba' && width === 26 && height === 38) {
        window.parkingVehicle = { x: x + 13, y: y + 19 };
      }
      return fillRect.call(this, x, y, width, height);
    };
  });
  await page.locator('#parkStart77').tap();
  const canvas = page.locator('#view');
  const { width, height } = await canvas.boundingBox();
  const bay = { x: 640 * 0.545, y: 450 * 0.48 };
  await canvas.tap({ position: { x: width * bay.x / 640, y: height * bay.y / 450 } });
  await page.waitForFunction(bay => Math.hypot(window.parkingVehicle?.x - bay.x, window.parkingVehicle?.y - bay.y) < 12, bay);
  await page.locator('#explore').tap();
  await page.locator('#fifoFly77').waitFor();

  await page.reload();
  await openTestMenu(page,'Actions','camp');
  assert.ok(await page.locator('#fifoFly77').isVisible(), 'A reload should preserve access to the terminal');
  await page.locator('#fifoRoad77').tap();
  await page.reload();
  await openTestMenu(page,'Actions','camp');
  assert.ok(await page.locator('#parkStart77').isVisible(), 'Returning to the road should clear the parking state');
});
