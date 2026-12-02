const {test}=require('node:test');
const assert=require('node:assert/strict');
require('./fifo-parking.cjs');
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
