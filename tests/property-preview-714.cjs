const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { mkdir, readFile } = require('node:fs/promises');
const { test, before, after } = require('node:test');

const origin = 'http://127.0.0.1:8765';
const prefix = 'our-slice-preview-7-7::';
const bush = 'our-slice-bush-v2';
const build = 'our-slice-build-v1';
const economy = 'our-slice-economy-77';
const slots = 'our-slice-save-slots-v1';
const history = 'our-slice-build-history-v1';
const previous = 'our-slice-pre-restore-77';
const cafe = 'our-slice-cafe-v1';
const shore = 'our-slice-foreshore-v1';
const start = { x: 830, y: 750 };
const progress = {
  [bush]: { player: start, inventory: { Timber: 7 }, stored: { Stone: 4 }, camp: 'tent' },
  [cafe]: { scene: 'bush', cafeGames: 2, cafeBest: 1 },
  [economy]: { money: 93, panels: { door: 2 }, toolbelt: { hammer: 145 } },
};

let browser;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
});
after(async () => browser?.close());

function scenario(name, run, fixture = {}) {
  test(name, { timeout: 30000 }, async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      // Keep offline gameplay independent of the public PeerJS CDN and signalling service.
      await context.route(url => url.origin !== origin, route => route.abort());
      await page.addInitScript(({ data, prefix }) => {
        if (sessionStorage.getItem('fixture-installed')) return;
        for (const [key, value] of Object.entries(data)) {
          localStorage.setItem(prefix + key, JSON.stringify(value));
        }
        sessionStorage.setItem('fixture-installed', 'yes');
      }, { data: { ...progress, ...fixture }, prefix });
      assert.equal((await page.goto(origin + '/test-7-14.html')).status(), 200);
      await page.locator('#view').waitFor();
      assert.match(await page.locator('#inventory').innerText(), /Backpack/);
      await run(page);
      assert.deepEqual(errors, [], 'Uncaught game exceptions');
    } catch (error) {
      await mkdir('test-results', { recursive: true });
      await page.screenshot({ path: 'test-results/' + name.replace(/[^a-z0-9]+/gi, '-') + '.png', fullPage: true }).catch(() => {});
      throw error;
    } finally {
      await context.close();
    }
  });
}

const tap = (page, selector) => page.locator(selector).tap();
const read = (page, key) => page.evaluate(key => JSON.parse(localStorage.getItem(key)), prefix + key);
const message = (page, expected) => page.waitForFunction(
  text => document.querySelector('#msg').textContent.includes(text), expected, { timeout: 5000 },
);
const savedPosition = (page, { minX, maxX }) => page.waitForFunction(
  ({ key, minX, maxX }) => {
    const { x } = JSON.parse(localStorage.getItem(key)).player;
    return x > minX && x < maxX;
  }, { key: prefix + bush, minX, maxX }, { timeout: 8000 },
);

async function tool(page, category, action) {
  // Undo/redo leave the construction panel open; close it using its own control.
  if (await page.locator('#panel').isVisible()) {
    await tap(page, '#panel #close');
    await page.locator('#panel').waitFor({ state: 'hidden' });
  }
  await tap(page, '#build');
  await page.getByText(category, { exact: true }).tap();
  await tap(page, `[data-build-action="${action}"]`);
}

async function world(page, x, y, player = start) {
  const canvas = page.locator('#view');
  const box = await canvas.boundingBox();
  const cameraX = Math.max(0, Math.min(1900 - 640, player.x - 320));
  const cameraY = Math.max(0, Math.min(1450 - 450, player.y - 225));
  await canvas.tap({ position: {
    x: (x - cameraX) * box.width / 640,
    y: (y - cameraY) * box.height / 450,
  } });
}

async function placeRoom(page) {
  await tool(page, 'Structures', 'room');
  await world(page, 900, 680);
  await message(page, 'First corner marked');
  await world(page, 1060, 820);
  await message(page, 'Room placed');
}

scenario('Furniture rotation and removal persist across reload and history', async page => {
  await tool(page, 'Utilities', 'rotate');
  await world(page, 970, 720);
  await message(page, 'Furniture rotated');
  const [rotated] = await read(page, build);
  assert.equal(rotated.rotation, 90);
  assert.equal(rotated.id, 'rotation-fixture');
  await page.reload();
  assert.deepEqual(await read(page, build), [rotated]);
  await tool(page, 'Utilities', 'remove');
  await world(page, 970, 720);
  await message(page, 'Item removed');
  assert.equal((await read(page, build))[0].deleted, true);
  await page.reload();
  await tool(page, 'Utilities', 'undo');
  const [restored] = await read(page, build);
  assert.equal(Boolean(restored.deleted), false);
  assert.equal(restored.rotation, 90);
  await page.reload();
  await tool(page, 'Utilities', 'undo');
  assert.equal((await read(page, build))[0].rotation || 0, 0);
  await page.reload();
  await tool(page, 'Utilities', 'redo');
  assert.equal((await read(page, build))[0].rotation, 90);
  await tool(page, 'Utilities', 'redo');
  await page.reload();
  assert.equal((await read(page, build))[0].deleted, true);
}, { [build]: [{ id: 'rotation-fixture', kind: 'chair', x: 970, y: 720, at: 1 }] });


scenario('Full backpack does not consume a mature crop', async page => {
  const original = (await read(page, build))[0];
  await tap(page, '#explore');
  await message(page, 'Pockets full');
  assert.deepEqual((await read(page, build))[0], original);
  assert.equal((await read(page, bush)).inventory.Carrot, undefined);
  await page.reload();
  assert.deepEqual((await read(page, build))[0], original);
  await tap(page, '#explore');
  await message(page, 'Pockets full');
  assert.deepEqual((await read(page, build))[0], original);
}, {
  [bush]: { ...progress[bush], inventory: { Timber: 1000 } },
  [build]: [{ id: 'full-pocket-crop', kind: 'crop-bed', x: 860, y: 750, crop: 'carrot', growthMs: 36000000, growthCheckedAt: 1, irrigated: false, at: 2 }],
});

scenario('Room relocation preserves openings and survives reload and history', async page => {
  await placeRoom(page);
  await tool(page, 'Structures', 'door');
  await world(page, 900, 750);
  await message(page, 'Door added');
  await tool(page, 'Structures', 'window');
  await world(page, 980, 680);
  await message(page, 'Window added');
  const [original] = await read(page, build);
  assert.equal(original.openings.length, 2);
  await tool(page, 'Utilities', 'move-room');
  await world(page, 980, 740);
  await message(page, 'Room selected');
  await world(page, 1020, 840);
  await message(page, 'Room moved');
  const [moved] = await read(page, build);
  assert.equal(moved.id, original.id);
  assert.equal(moved.x, original.x + 40);
  assert.equal(moved.y, original.y + 100);
  assert.equal(moved.w, original.w);
  assert.equal(moved.h, original.h);
  assert.deepEqual(moved.openings, original.openings);
  await page.reload();
  assert.deepEqual(await read(page, build), [moved]);
  await tool(page, 'Utilities', 'undo');
  await page.reload();
  const [undone] = await read(page, build);
  assert.equal(undone.x, original.x);
  assert.equal(undone.y, original.y);
  assert.deepEqual(undone.openings, original.openings);
  await tool(page, 'Utilities', 'redo');
  await page.reload();
  const [redone] = await read(page, build);
  assert.equal(redone.x, moved.x);
  assert.equal(redone.y, moved.y);
  assert.deepEqual(redone.openings, moved.openings);
});

scenario('Active furniture survives older deleted objects in 7.14', async page => {
  await page.reload();
  await tap(page, '#backup');
  assert.match(await page.locator('.story-note').first().innerText(), /Active property: 1 building object/);
}, { [build]: [...Array.from({length:40}, (_,i)=>({id:'old-'+i,kind:'chair',x:970,y:720,at:1,deleted:true})),{id:'active-chair',kind:'chair',x:970,y:720,at:2}] });

scenario('Plant purchased radish seed and preserve crop after reload', async page => {
 await tap(page, '#explore');
 await tap(page, '[data-plant77="radish"]');
 const planted=(await read(page,build))[0];
 assert.equal(planted.crop,'radish');
 assert.equal((await read(page,bush)).inventory['Radish seeds'],0);
 await page.reload();
 assert.equal((await read(page,build))[0].crop,'radish');
 assert.equal((await read(page,bush)).inventory['Radish seeds'],0);
}, {
 [bush]: {...progress[bush],inventory:{'Radish seeds':1}},
 [build]: [{id:'seed-bed',kind:'crop-bed',x:860,y:750,at:2}]
});
scenario('Harvest mature lettuce and retain reward after reload', async page => {
 await tap(page,'#explore');
 await message(page,'Harvested Lettuce');
 assert.equal((await read(page,bush)).inventory.Lettuce,1);
 assert.equal((await read(page,build))[0].crop,undefined);
 await page.reload();
 assert.equal((await read(page,bush)).inventory.Lettuce,1);
}, {
 [build]: [{id:'lettuce-bed',kind:'crop-bed',x:860,y:750,at:2,crop:'lettuce',growthMs:21600000}]
});


scenario('Connected irrigation grows a planted radish and preserves growth after reload', async page => {
 await tap(page, '#explore');
 await tap(page, '[data-plant77="radish"]');
 await page.waitForFunction(key => {
   const bed=JSON.parse(localStorage.getItem(key)).find(o=>o.id==='wet-bed');
   return bed.irrigated===true && bed.growthMs>0;
 }, prefix+build, {timeout:12000});
 const before=(await read(page,build)).find(o=>o.id==='wet-bed');
 await page.reload();
 const after=(await read(page,build)).find(o=>o.id==='wet-bed');
 assert.equal(after.crop,'radish');
 assert.ok(after.growthMs>=before.growthMs);
 assert.equal(after.irrigated,true);
 assert.equal((await read(page,bush)).inventory['Radish seeds'],0);
}, {
 [bush]: {...progress[bush],inventory:{'Radish seeds':1}},
 [build]: [
  {id:'wet-bed',kind:'crop-bed',x:860,y:750,at:2},
  {id:'wet-pipe',kind:'water-pipe',x:900,y:750,at:2},
  {id:'wet-pump',kind:'water-pump',x:940,y:750,at:2}
 ]
});


scenario('Disconnected irrigation pauses crop growth across reload', async page => {
 await tap(page,'#explore');
 await tap(page,'[data-plant77="radish"]');
 await page.waitForTimeout(5500);
 const before=(await read(page,build)).find(o=>o.id==='dry-bed');
 assert.equal(before.crop,'radish');
 assert.equal(before.irrigated,false);
 assert.equal(before.growthMs,0);
 await page.reload();
 await page.waitForTimeout(5500);
 const after=(await read(page,build)).find(o=>o.id==='dry-bed');
 assert.equal(after.crop,'radish');
 assert.equal(after.irrigated,false);
 assert.equal(after.growthMs,0);
 assert.equal((await read(page,bush)).inventory['Radish seeds'],0);
}, {
 [bush]: {...progress[bush],inventory:{'Radish seeds':1}},
 [build]: [
  {id:'dry-bed',kind:'crop-bed',x:860,y:750,at:2},
  {id:'dry-pipe',kind:'water-pipe',x:900,y:750,at:2},
  {id:'distant-pump',kind:'water-pump',x:1000,y:750,at:2}
 ]
});


scenario('Construct irrigation pump and pipe and retain both after reload', async page => {
 await tool(page,'Gardening','water-pump');
 await world(page,940,750);
 await message(page,'Placed Water pump');
 await tool(page,'Gardening','water-pipe');
 await world(page,900,750);
 await message(page,'Placed Irrigation pipe');
 const objects=(await read(page,build)).filter(o=>!o.deleted);
 assert.equal(objects.filter(o=>o.kind==='water-pump').length,1);
 assert.equal(objects.filter(o=>o.kind==='water-pipe').length,1);
 await page.reload();
 assert.deepEqual((await read(page,build)).filter(o=>!o.deleted),objects);
}, { [build]: [] });


scenario('Connecting a new pump resumes a previously dry planted crop', async page => {
 await tap(page,'#explore');
 await tap(page,'[data-plant77="radish"]');
 assert.equal((await read(page,build)).find(o=>o.id==='resume-bed').growthMs,0);
 await tool(page,'Gardening','water-pump');
 await world(page,940,750);
 await message(page,'Placed Water pump');
 await page.waitForFunction(key=>{
   const bed=JSON.parse(localStorage.getItem(key)).find(o=>o.id==='resume-bed');
   return bed.irrigated===true && bed.growthMs>0;
 },prefix+build,{timeout:12000});
 const before=(await read(page,build)).find(o=>o.id==='resume-bed');
 await page.reload();
 const after=(await read(page,build)).find(o=>o.id==='resume-bed');
 assert.equal(after.crop,'radish');
 assert.ok(after.growthMs>=before.growthMs);
 assert.equal((await read(page,bush)).inventory['Radish seeds'],0);
}, {
 [bush]: {...progress[bush],inventory:{'Radish seeds':1}},
 [build]: [
  {id:'resume-bed',kind:'crop-bed',x:860,y:750,at:2},
  {id:'resume-pipe',kind:'water-pipe',x:900,y:750,at:2}
 ]
});


scenario('Buy radish seeds from Bruce and retain money and seeds after reload', async page => {
 const money=(await read(page,economy)).money;
 await tap(page,'#travel');
 await tap(page,'[data-shopwalk="bunnings"]');
 await tap(page,'#explore');
 await tap(page,'#enter-shop');
 const canvas=page.locator('#view'),box=await canvas.boundingBox();
 await canvas.tap({position:{x:330*box.width/640,y:220*box.height/450}});
 await page.waitForTimeout(1800);
 await tap(page,'#explore');
 await tap(page,'[data-seed77="radish"]');
 assert.equal((await read(page,economy)).money,money-2);
 assert.equal((await read(page,bush)).inventory['Radish seeds'],1);
 await page.reload();
 assert.equal((await read(page,economy)).money,money-2);
 assert.equal((await read(page,bush)).inventory['Radish seeds'],1);
});


scenario('Bruce refuses unaffordable seeds without changing money or inventory', async page => {
 await tap(page,'#travel');
 await tap(page,'[data-shopwalk="bunnings"]');
 await tap(page,'#explore');
 await tap(page,'#enter-shop');
 const canvas=page.locator('#view'),box=await canvas.boundingBox();
 await canvas.tap({position:{x:330*box.width/640,y:220*box.height/450}});
 await page.waitForTimeout(1800);
 await tap(page,'#explore');
 await tap(page,'[data-seed77="radish"]');
 await message(page,'Not enough money');
 assert.equal((await read(page,economy)).money,1);
 assert.equal((await read(page,bush)).inventory['Radish seeds']||0,0);
 await page.reload();
 assert.equal((await read(page,economy)).money,1);
 assert.equal((await read(page,bush)).inventory['Radish seeds']||0,0);
}, { [economy]: {...progress[economy],money:1} });
