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

test('stale chapter cards cannot restore, overwrite or delete a different chapter', async t => {
 const browser = await chromium.launch();
 t.after(() => browser.close());
 const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const first = await context.newPage();
 const second = await context.newPage();
 const slotKey = 'our-slice-save-slots-v1';
 const readSlots = () => first.evaluate(key => localStorage.getItem(key), slotKey);

 for (const page of [first,second]) {
  await page.goto('http://127.0.0.1:8765/index.html');
  await page.locator('#backup').tap();
 }
 async function createChapter(name) {
  second.once('dialog', dialog => dialog.accept(name));
  await second.locator('#slot-create').tap();
  await second.getByText(name, {exact:true}).waitFor();
 }
 const original = first.locator('.story-save').filter({hasText:'Original chapter'});
 await createChapter('Original chapter');
 await first.locator('#close').tap();
 await first.locator('#backup').tap();
 await original.getByText('Original chapter', {exact:true}).waitFor();

 for (const [action,newChapter] of [
  ['Delete','New chapter'],
  ['Save our progress','Latest chapter'],
  ['Continue chapter','Final chapter']
 ]) {
  await createChapter(newChapter);
  const before = await readSlots();
  assert.equal(JSON.parse(before)[0].name, newChapter);
  let confirmation;
  first.once('dialog', dialog => {
   confirmation = dialog.message();
   return dialog.accept();
  });
  await original.getByRole('button', {name:action,exact:true}).tap();
  assert.equal(await readSlots(), before, action+' must preserve the entire chapter list');
  assert.match(confirmation, /"Original chapter"/);
  await first.getByText('Chapter list changed. Choose the chapter again.', {exact:true}).waitFor();
  await first.getByText(newChapter, {exact:true}).waitFor();
 }
 assert.equal(await first.evaluate(() => localStorage.getItem('our-slice-pre-restore-v1')), null);
 const beforeDelete = JSON.parse(await readSlots());
 first.once('dialog', dialog => dialog.accept());
 await original.getByRole('button', {name:'Delete',exact:true}).tap();
 assert.deepEqual(JSON.parse(await readSlots()), beforeDelete.filter(chapter => chapter.name !== 'Original chapter'));
});
