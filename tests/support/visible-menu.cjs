async function enterSolo(page) {
  const solo=page.locator('#start-solo79');
  if(await solo.isVisible())await solo.tap();
}
async function openTestMenu(page, tab, action) {
  await enterSolo(page);
  const close=page.locator('#panel #close');
  if(await close.isVisible())await close.tap();
  await page.locator('#menu').tap();
  await page.getByRole('navigation',{name:'In-game menu'}).getByRole('button',{name:tab,exact:true}).tap();
  if(action)await page.locator('[data-menu-action79="'+action+'"]').tap();
}
module.exports={enterSolo,openTestMenu};
