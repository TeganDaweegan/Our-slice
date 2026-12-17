async function enterSolo(page) {
  if(await page.locator('body.entry79').count()){
    await page.locator('#start-saved79').tap();
    await Promise.all([page.waitForURL(/play=1/),page.locator('[data-open-world79=""]').tap()]);
  }
}
async function openTestMenu(page, tab, action) {
  await enterSolo(page);
  const close=page.locator('#panel #close');
  if(await close.isVisible())await close.tap();
  await page.locator('#menu').tap();
  await page.getByRole('tablist',{name:'In-game menu'}).getByRole('tab',{name:tab,exact:true}).tap();
  if(action)await page.locator('[data-menu-action79="'+action+'"]').tap();
}
module.exports={enterSolo,openTestMenu};
