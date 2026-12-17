const {openTestMenu} = require('./support/visible-menu.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { chromium, webkit, devices } = require('playwright');

const useWebkit = process.env.OUR_SLICE_TEST_BROWSER === 'webkit';
const browserType = useWebkit ? webkit : chromium;
const device = devices[useWebkit ? 'iPhone 13' : 'Pixel 7'];
const gameUrl = 'http://127.0.0.1:8765/index.html';

test('portable backup transfers current progress to a fresh browser profile when autosave cannot write', async t => {
  const browser = await browserType.launch();
  t.after(() => browser.close());
  const page = await browser.newPage(device);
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
  assert.equal((await page.goto(gameUrl+'?play=1')).status(), 200);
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

  await openTestMenu(page,'Actions','travel');
  await page.locator('#roads').tap();
  await page.locator('[data-road="foreshore"]').tap();
  await page.keyboard.down('ArrowUp');
  try { await page.locator('#inventory').filter({ hasText: 'Cuntown' }).waitFor(); }
  finally { await page.keyboard.up('ArrowUp'); }
  await openTestMenu(page,'Save');
  await page.getByText('Backup files and transfer', { exact: true }).tap();
  const download = page.waitForEvent('download');
  await page.locator('#export-backup').tap();
  const backupFile = await (await download).path();
  const exported = JSON.parse(await readFile(backupFile, 'utf8'));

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

  const recipient = await browser.newPage(device);
  await recipient.route('https://unpkg.com/**', route => route.abort());
  await recipient.goto(gameUrl);
  await recipient.locator('#start-saved79').tap();
  await recipient.getByText('Import a backup', { exact: true }).tap();
  await recipient.locator('#import-backup').setInputFiles({
    name: 'test-backup.json',
    mimeType: 'application/json',
    buffer: await readFile(backupFile),
  });
  recipient.once('dialog', dialog => dialog.accept());
  await Promise.all([recipient.waitForEvent('load'), recipient.locator('#restore-backup').tap()]);
  const restored = await recipient.evaluate(() => {
    const read = key => JSON.parse(localStorage.getItem(key));
    return {
      scene: read('our-slice-cafe-v1').scene,
      inventory: read('our-slice-bush-v2').inventory,
      money: read('our-slice-economy-77').money,
      build: read('our-slice-build-v1'),
      history: read('our-slice-build-history-v1'),
    };
  });
  assert.deepEqual(restored, {
    scene: exported.cafe.scene,
    inventory: exported.bush.inventory,
    money: exported.economy77.money,
    build: exported.build,
    history: exported.buildHistory,
  });
});

test('creating and updating a chapter capture the current scene after a partial autosave failure', async t => {
  const browser = await browserType.launch();
  t.after(() => browser.close());
  const page = await browser.newPage(device);
  await page.route('https://unpkg.com/**', route => route.abort());
  await page.addInitScript(() => {
    if(!localStorage.getItem('our-slice-cafe-v1'))localStorage.setItem('our-slice-cafe-v1', JSON.stringify({scene:'cafe',introArrived:true}));
  });
  await page.goto(gameUrl+'?play=1');

  const createChapter = async name => {
    page.once('dialog', dialog => dialog.accept(name));
    await page.locator('#slot-create').tap();
    await page.locator('#msg').filter({ hasText: 'Chapter saved' }).waitFor();
  };

  await openTestMenu(page,'Save');
  await createChapter('Before travel');
  await page.locator('#close').tap();
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'our-slice-cafe-v1') throw new DOMException('Simulated full storage', 'QuotaExceededError');
      return write.call(this, key, value);
    };
  });

  const stage=page.locator('#view');
  const frame=await stage.boundingBox();
  await stage.tap({position:{x:frame.width * 95 / 640,y:frame.height * 382 / 450}});
  await page.locator('#inventory').filter({ hasText: 'Cuntown' }).waitFor();
  await page.getByRole('heading',{name:'Cuntown walking map'}).waitFor();
  await openTestMenu(page,'Save');
  await createChapter('At the foreshore');
  page.once('dialog', dialog => dialog.accept());
  await page.locator('[data-update="1"]').tap();
  await page.locator('#msg').filter({ hasText: 'Progress saved: Before travel' }).waitFor();

  const state = await page.evaluate(() => ({
    autosave: JSON.parse(localStorage.getItem('our-slice-cafe-v1')).scene,
    chapters: JSON.parse(localStorage.getItem('our-slice-save-slots-v1')).map(chapter => [chapter.name, chapter.data.cafe.scene]),
  }));
  assert.equal(state.autosave, 'cafe');
  assert.deepEqual(state.chapters, [
    ['At the foreshore', 'foreshore'],
    ['Before travel', 'foreshore'],
  ]);
});
