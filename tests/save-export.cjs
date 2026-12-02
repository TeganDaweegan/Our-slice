const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { chromium, devices } = require('playwright');

test('portable backup exports current progress even when autosave cannot write', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage(devices['Pixel 7']);
  await page.route('https://unpkg.com/**', route => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('our-slice-cafe-v1', JSON.stringify({ scene: 'bush', introArrived: true }));
    localStorage.setItem('our-slice-bush-v2', JSON.stringify({ inventory: { Timber: 7 } }));
    const chair = { id: 'chair-fixture', kind: 'chair', x: 900, y: 750, at: 1 };
    localStorage.setItem('our-slice-build-v1', JSON.stringify([chair]));
    localStorage.setItem('our-slice-build-history-v1', JSON.stringify({
      undo: [{ before: { ...chair, deleted: true }, after: chair }], redo: [],
    }));
    localStorage.setItem('our-slice-economy-77', JSON.stringify({ money: 42 }));
  });
  assert.equal((await page.goto('http://127.0.0.1:8765/index.html')).status(), 200);
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    window.attemptedSaveWrites = [];
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('our-slice-')) {
        window.attemptedSaveWrites.push(key);
        throw new DOMException('Simulated full storage', 'QuotaExceededError');
      }
      return write.call(this, key, value);
    };
  });

  await page.locator('#travel').tap();
  await page.locator('[data-dest="foreshore"]').tap();
  await page.locator('#inventory').filter({ hasText: 'Cuntown' }).waitFor();
  await page.locator('#backup').tap();
  await page.getByText('Backup files and transfer', { exact: true }).tap();
  const download = page.waitForEvent('download');
  await page.locator('#export-backup').tap();
  const exported = JSON.parse(await readFile(await (await download).path(), 'utf8'));

  assert.equal(exported.format, 'our-slice-backup');
  assert.equal(exported.version, 1);
  assert.equal(exported.cafe.scene, 'foreshore');
  assert.deepEqual(exported.bush.inventory, { Timber: 7 });
  assert.equal(exported.economy77.money, 42);
  assert.equal(exported.build[0].id, 'chair-fixture');
  assert.deepEqual(exported.buildHistory.undo[0].after, exported.build[0]);
  const stored = await page.evaluate(() => ({
    scene: JSON.parse(localStorage.getItem('our-slice-cafe-v1')).scene,
    attempted: window.attemptedSaveWrites,
  }));
  assert.equal(stored.scene, 'bush');
  assert.ok(stored.attempted.includes('our-slice-cafe-v1'), 'The scene autosave was actually blocked');
});
