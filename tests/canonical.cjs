const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
test('canonical game boots and opens travel and recovery menus',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/index.html');
 await page.waitForFunction(()=>document.querySelector('#game-calendar')?.textContent.includes('Year'));
 await page.locator('#backup').click();
 await page.locator('summary').filter({hasText:'Backup files and transfer'}).click();
 await page.locator('#local-recovery78').click();
 await page.locator('#close').click();
 await page.locator('#travel').click();
 await page.locator('#roads').click();
 for(const id of ['dwellingup','northcliffe','airport'])assert.equal(await page.locator('[data-road="'+id+'"]').count(),1);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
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
