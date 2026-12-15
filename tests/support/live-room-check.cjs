const { test } = require('node:test');
const { chromium, devices } = require('playwright');
const path = require('node:path');

// One opt-in run on a named QA branch. No production pages, users, saves,
// signalling overrides, screenshots, or traces containing connection details.
test('live PeerJS smoke: create, join, and rejoin from two synthetic phone profiles', { timeout: 100000 }, async t => {
  const origin = 'http://127.0.0.1:8765';
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const pages = [];
  let stage = 'load';
  try {
    for (const device of ['Pixel 7', 'iPhone 13']) {
      const context = await browser.newContext(devices[device]);
      await context.addInitScript({ path: path.resolve(__dirname, 'rtc-stage-probe.js') });
      const page = await context.newPage();
      pages.push(page);
      page.setDefaultTimeout(20000);
      await page.goto(origin + '/index.html');
      await page.locator('#view').waitFor();
    }
    const [host, guest] = pages;
    const multiplayer = page => page.getByRole('button', { name: 'Multiplayer', exact: true }).tap();
    const join = async code => {
      await multiplayer(guest);
      await guest.locator('#join-room').tap();
      await guest.locator('#join-code').fill(code);
      await guest.locator('#connect-room').tap();
    };
    const paired = () => Promise.all([
      host.locator('div:has(+ #stage)').filter({ hasText: 'CONNECTED · Tegan' }).waitFor(),
      guest.locator('div:has(+ #stage)').filter({ hasText: 'CONNECTED · Kieran' }).waitFor(),
    ]);
    stage = 'room registration';
    await multiplayer(host);
    await host.locator('#create-room').tap();
    await host.locator('#room-close-panel').waitFor();
    const code = await host.locator('#panel b').innerText();
    if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error('Invalid room code shape');
    await host.locator('#room-close-panel').tap();
    stage = 'first data channel';
    await join(code);
    await paired();
    stage = 'guest reload and rejoin';
    await guest.reload();
    await join(code);
    await paired();
    t.diagnostic('Room registered, both profiles joined, guest rejoined after reload. Same runner, not separate physical networks.');
  } catch {
    for (const [i, page] of pages.entries()) {
      const states = await page.evaluate(() => globalThis.ourSliceRtcStages?.() ?? []).catch(() => []);
      t.diagnostic((i ? 'Guest' : 'Host') + ' RTC states: ' + (states.join(' | ') || '(none)'));
    }
    // Playwright's original error can contain UI text such as a room code.
    throw new Error('Live PeerJS smoke did not complete at: ' + stage);
  }
});
