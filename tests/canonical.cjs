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
 // Phone keyboards may send lowercase even if the join field requests capitals.
 await page.getByRole('button', { name: 'Multiplayer', exact: true }).tap();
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
