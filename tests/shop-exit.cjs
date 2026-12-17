const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

test('reloading in Bunnings preserves the shop exit location', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage(devices['Pixel 7']);
  await page.route('https://unpkg.com/**', route => route.abort());
  await page.addInitScript(() => {
    if(sessionStorage.getItem('shop-fixture'))return;
    sessionStorage.setItem('shop-fixture','1');
    localStorage.setItem('our-slice-cafe-v1',JSON.stringify({scene:'foreshore',introArrived:true}));
    localStorage.setItem('our-slice-foreshore-v1',JSON.stringify({foreshore:{x:345,y:405}}));
  });
  await page.goto('http://127.0.0.1:8765/index.html?play=1');
  await page.locator('#explore').tap();
  await page.locator('#enter-shop').tap();
  await page.reload();
  assert.equal(await page.locator('#inventory').innerText(), 'Bunnings');

  const canvas = page.locator('#view');
  const { width, height } = await canvas.boundingBox();
  await canvas.tap({ position: { x: width * 95 / 640, y: height * 404 / 450 } });
  await page.locator('#msg').filter({ hasText: 'Back on Cuntown main street' }).waitFor();
  await page.getByRole('heading',{name:'Cuntown walking map'}).waitFor();
  const outside = await page.evaluate(() => JSON.parse(localStorage.getItem('our-slice-foreshore-v1')).foreshore);
  assert.deepEqual(outside, { x: 345, y: 405 });
});
