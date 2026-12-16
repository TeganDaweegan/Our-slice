require('./save-export.cjs');
const {test}=require('node:test');
require('./shop-exit.cjs');
const assert=require('node:assert/strict');
require('./fifo-parking.cjs');
const {chromium}=require('playwright');
const {readFile}=require('node:fs/promises');
require('./timber-sale.cjs');
test('canonical game boots and opens travel and recovery menus',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/index.html');
 await page.waitForFunction(()=>document.querySelector('#game-calendar')?.textContent.includes('Year'));
 // Phone keyboards may send lowercase even if the join field requests capitals.
 await page.locator('#menu').tap(); await page.locator('#menu-start79').tap(); await page.locator('#start-together79').tap();
 await page.locator('#join-room').tap();
 const code=page.locator('#join-code');
 await code.tap();
 const before=await page.locator('#msg').innerText();
 await code.pressSequentially('wasde1');
 assert.equal(await code.inputValue(),'wasde1');
 await code.press('ArrowLeft');
 assert.equal(await code.evaluate(input=>input.selectionStart),5);
 assert.equal(await page.locator('#msg').innerText(),before);
 await page.locator('#close').tap();
 await page.locator('#menu').click(); await page.getByRole('navigation',{name:'In-game menu'}).getByRole('button',{name:'Save',exact:true}).click();
 await page.locator('summary').filter({hasText:'Backup files and transfer'}).click();
 await page.locator('#local-recovery78').click();
 await page.locator('#close').click();
 await page.locator('#menu').click(); await page.getByRole('navigation',{name:'In-game menu'}).getByRole('button',{name:'Actions',exact:true}).click(); await page.locator('[data-menu-action79="travel"]').click();
 await page.locator('#roads').click();
 for(const id of ['dwellingup','northcliffe','airport'])assert.equal(await page.locator('[data-road="'+id+'"]').count(),1);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});

const safetyKey = 'our-slice-pre-restore-v1';
const bushKey = 'our-slice-bush-v2';
const buildKey = 'our-slice-build-v1';
const economyKey = 'our-slice-economy-77';
const oldSnapshot = JSON.stringify({ format: 'our-slice-raw-recovery', entries: {
 [bushKey]: JSON.stringify({ inventory: { Timber: 11 } }),
 [economyKey]: JSON.stringify({ money: 91 }),
}});
const chapter = { format: 'our-slice-backup', version: 1,
 bush: { inventory: { Timber: 2 } }, cafe: { scene: 'bush' }, foreshore: {},
 economy77: { money: 2 },
 build: [{ id: 'saved-chair', kind: 'chair', x: 900, y: 750, at: 1 }],
};

async function mobilePage(t, entries) {
 const browser = await chromium.launch();
 t.after(() => browser.close());
 const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
 await page.route('https://unpkg.com/**', route => route.abort());
 await page.addInitScript(entries => {
  if (sessionStorage.getItem('fixture')) return;
  for (const [key, raw] of Object.entries(entries)) localStorage.setItem(key, raw);
  sessionStorage.setItem('fixture', '1');
 }, entries);
 await page.goto('http://127.0.0.1:8765/index.html');
 return page;
}

async function onRecoveryPage(t, entries) {
 const page = await mobilePage(t, entries);
 await page.locator('#menu').click(); await page.getByRole('navigation',{name:'In-game menu'}).getByRole('button',{name:'Save',exact:true}).click();
 await page.locator('summary').filter({ hasText: 'Backup files and transfer' }).tap();
 return page;
}

test('a corrupt prior snapshot leaves other recovery choices accessible', async t => {
 const preview = 'our-slice-preview-7-7::' + bushKey;
 const raw = '{"entries":';
 const page = await onRecoveryPage(t, { [safetyKey]: raw, [preview]: '{}' });
 await page.locator('#local-recovery78').tap();
 assert.ok(await page.getByRole('heading', { name: 'Choose recovery snapshot', exact: true }).isVisible());
 assert.ok(await page.getByText('our-slice-preview-7-7::', { exact: false }).isVisible());
 assert.deepEqual(await page.evaluate(keys => keys.map(k => localStorage.getItem(k)), [safetyKey, preview]), [raw, '{}']);
});

test('a complete safety export offers its prior restore snapshot when imported', async t => {
 const page = await onRecoveryPage(t, { [safetyKey]: oldSnapshot, [economyKey]: '{"money":42}' });
 const download = page.waitForEvent('download');
 await page.locator('#export-raw78').tap();
 const buffer = await readFile(await (await download).path());
 assert.equal(JSON.parse(buffer).entries[safetyKey], oldSnapshot);
 await page.locator('#import-backup').setInputFiles({ name: 'safety.json', mimeType: 'application/json', buffer });
 await page.locator('#restore-backup').tap();
 const candidate = page.locator('#panel p').filter({ hasText: '91 Dollarydoos' });
 await candidate.waitFor({ timeout: 3000 });
 assert.ok(await candidate.getByRole('button', { name: 'Restore' }).isVisible());
 assert.equal(await page.evaluate(k => localStorage.getItem(k), safetyKey), oldSnapshot);
 page.once('dialog', dialog => dialog.accept());
 await Promise.all([page.waitForEvent('load'), candidate.getByRole('button', { name: 'Restore' }).tap()]);
 assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).money, economyKey), 91);
 assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).inventory.Timber, bushKey), 11);
});

for (const incomplete of [false, true]) {
 test(`a failed restore ${incomplete ? 'keeps the newest emergency snapshot if rollback fails' : 'keeps the previous recovery snapshot after rollback'}`, async t => {
  const gameSave = { inventory: { Timber: 7 } };
  const page = await onRecoveryPage(t, { [safetyKey]: oldSnapshot, [bushKey]: JSON.stringify(gameSave) });
  await page.evaluate(({ buildKey, bushKey, incomplete }) => {
   const write = Storage.prototype.setItem;
   let failed = false;
   Storage.prototype.setItem = function (key, value) {
    if (key === buildKey && !failed) {
     failed = true;
     throw new DOMException('Simulated quota failure', 'QuotaExceededError');
    }
    if (incomplete && failed && key === bushKey) throw new Error('Simulated rollback failure');
    return write.call(this, key, value);
   };
  }, { buildKey, bushKey, incomplete });
  await page.locator('#import-backup').setInputFiles({
   name: 'chapter.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(chapter)),
  });
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#restore-backup').tap();
  await page.locator('#msg').filter({ hasText: incomplete ? 'recovery snapshot retained' : 'previous progress retained' }).waitFor();
  const snapshot = await page.evaluate(key => localStorage.getItem(key), safetyKey);
  if (incomplete) assert.deepEqual(JSON.parse(JSON.parse(snapshot).entries[bushKey]), gameSave);
  else {
   assert.equal(snapshot, oldSnapshot);
   assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), bushKey), gameSave);
  }
 });
}

test('mobile touch throttle works across a bridge with walking buttons hidden, without changing the preference', { timeout: 20000 }, async t => {
 const settings = 'our-slice-ui-settings-v1';
 const page = await mobilePage(t, { 'our-slice-cafe-v1': '{"scene":"bush"}', [settings]: '{"showDpad":false}' });
 const throttle = page.locator('[data-key="up"]');
 assert.equal(await throttle.isVisible(), false);
 await page.evaluate(() => {
  const fillText = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
   if (text.includes('Bridge crossing')) window.qaBridgeDrawn = true;
   return fillText.call(this, text, ...args);
  };
 });
 await page.locator('#menu').click(); await page.getByRole('navigation',{name:'In-game menu'}).getByRole('button',{name:'Actions',exact:true}).click(); await page.locator('[data-menu-action79="travel"]').click();
 await page.locator('#roads').tap();
 await page.locator('[data-road="dwellingup"]').tap();
 await throttle.waitFor({ state: 'visible' });
 await throttle.scrollIntoViewIfNeeded();
 const { x, y, width, height } = await throttle.boundingBox();
 const touch = await page.context().newCDPSession(page);
 await touch.send('Input.dispatchTouchEvent', {
  type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
 });
 try {
  await page.waitForFunction(() => window.qaBridgeDrawn === true);
  await page.locator('#inventory').filter({ hasText: 'Tentington Reserve · Campsite' }).waitFor();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('our-slice-cafe-v1')).scene), 'dwellingup');
  await throttle.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).showDpad, settings), false);
 } finally {
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touch.detach();
 }
});

test('mobile tap-to-walk stops when the game loses focus', async t => {
 const browser = await chromium.launch();
 t.after(() => browser.close());
 const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
 const bushKey = 'our-slice-bush-v2';
 await page.route('https://unpkg.com/**', route => route.abort());
 await page.addInitScript(key => {
  localStorage.setItem('our-slice-cafe-v1', JSON.stringify({ scene: 'bush' }));
  localStorage.setItem(key, JSON.stringify({ player: { x: 830, y: 750 } }));
 }, bushKey);
 await page.goto('http://127.0.0.1:8765/index.html');

 const canvas = page.locator('#view');
 const box = await canvas.boundingBox();
 await canvas.tap({ position: { x: box.width * 0.81, y: box.height * 0.5 } });
 const movement = await page.evaluate(async key => {
  const nextFrame = () => new Promise(requestAnimationFrame);
  const savedPosition = () => {
   // Use the game's pagehide autosave to read its current position between frames.
   window.dispatchEvent(new Event('pagehide'));
   return JSON.parse(localStorage.getItem(key)).player;
  };
  let before = savedPosition();
  for (let frame = 0; frame < 30 && before.x <= 834; frame++) {
   await nextFrame();
   before = savedPosition();
  }
  window.dispatchEvent(new Event('blur'));
  for (let frame = 0; frame < 24; frame++) await nextFrame();
  return { before, after: savedPosition() };
 }, bushKey);

 const { before, after } = movement;
 assert.ok(before.x > 834, 'the mobile tap should start a walk');
 assert.deepEqual(after, before, 'the player should stop moving on blur');
});
