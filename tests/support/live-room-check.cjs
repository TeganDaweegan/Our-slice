const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium, webkit, devices } = require('playwright');
const path = require('node:path');

// One opt-in run on a named QA branch. No production pages, users, saves,
// signalling overrides, screenshots, or traces containing connection details.
async function withThrottle(page, operation) {
  const button = page.locator('[data-key=up]');
  await button.scrollIntoViewIfNeeded();
  const box = await button.boundingBox();
  if (!box) throw new Error('Touch throttle missing');
  const touch = await page.context().newCDPSession(page);
  try {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    await operation();
  } finally {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {});
    await touch.detach();
  }
}

const webKitGuest = process.env.OUR_SLICE_LIVE_WEBKIT_GUEST === '1';
const browserLabel = webKitGuest ? 'Chromium host / WebKit guest' : 'two Chromium profiles';

test('live PeerJS smoke: join, drive, rejoin mid-drive and retain both arrivals (' + browserLabel + ')', { timeout: 140000 }, async t => {
  const origin = 'http://127.0.0.1:8765';
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const guestBrowser = webKitGuest ? await webkit.launch() : browser;
  if (webKitGuest) t.after(() => guestBrowser.close());
  const pages = [];
  let stage = 'load';
  try {
    const saveKey = 'our-slice-cafe-v1';
    for (const device of ['Pixel 7', 'iPhone 13']) {
      const engine = device === 'iPhone 13' ? guestBrowser : browser;
      const context = await engine.newContext(devices[device]);
      await context.addInitScript({ path: path.resolve(__dirname, 'rtc-stage-probe.js') });
      await context.addInitScript(() => {
        globalThis.qaCoastSaves = 0;
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          const result = setItem.call(this, key, value);
          if (this === localStorage && key === 'our-slice-foreshore-v1') globalThis.qaCoastSaves++;
          return result;
        };
        const fillText = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (label, ...args) {
          const progress = /^Up\/down drive · left\/right steer · (\d+)% travelled$/.exec(label);
          if (progress) globalThis.qaTripPercent = Number(progress[1]);
          return fillText.call(this, label, ...args);
        };
      });
      await context.addInitScript(key => {
        if (sessionStorage.getItem('live-room-fixture')) return;
        localStorage.setItem(key, JSON.stringify({ scene: 'bush' }));
        localStorage.setItem('our-slice-bush-v2', JSON.stringify({ player: { x: 690, y: 640 } }));
        sessionStorage.setItem('live-room-fixture', '1');
      }, saveKey);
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
    stage = 'shared departure and throttle';
    await host.locator('#travel').tap();
    await host.locator('#roads').tap();
    await host.locator('[data-road="foreshore"]').tap();
    await guest.locator('#accept-shared-trip').tap();
    const passenger = () => guest.locator('#msg').filter({ hasText: 'Passenger' }).waitFor();
    await passenger();
    await withThrottle(host, () => host.waitForFunction(() => globalThis.qaTripPercent >= 16));
    stage = 'guest reload and rejoin during the drive';
    await guest.reload();
    await host.locator('div:has(+ #stage)').filter({ hasText: 'other player disconnected' }).waitFor();
    assert.equal(await guest.evaluate(key => JSON.parse(localStorage.getItem(key)).scene, saveKey), 'bush');
    await join(code);
    await paired();
    await passenger();
    stage = 'finish driving and save both arrivals';
    await withThrottle(host, () => Promise.all([host, guest].map(page => page.waitForFunction(key =>
      JSON.parse(localStorage.getItem(key)).scene === 'foreshore', saveKey))));
    const savedPosition = page => page.evaluate(() => {
      const p = JSON.parse(localStorage.getItem('our-slice-foreshore-v1'))?.foreshore;
      return Number.isFinite(p?.x) && Number.isFinite(p?.y) ? { x: p.x, y: p.y } : null;
    });
    for (const [role, page] of [['host', host], ['guest', guest]]) {
      stage = role + ' HUD before reload';
      const coast = page.locator('#inventory').filter({ hasText: 'Cuntown · Jetty' });
      await coast.waitFor({ state: 'attached' });

      // A held throttle can carry movement into the next frame. Wait for the
      // next regular save after releasing it, then compare that exact position.
      stage = role + ' save with touch released';
      const saveCount = await page.evaluate(() => globalThis.qaCoastSaves);
      await page.waitForFunction(count => globalThis.qaCoastSaves > count, saveCount, { timeout: 8000 });
      const before = await savedPosition(page);
      t.diagnostic(role + ' arrival position before reload: ' + JSON.stringify(before));
      assert.ok(before && Math.hypot(before.x - 350, before.y - 720) < 50);

      stage = role + ' destination restored after reload';
      await page.reload();
      await coast.waitFor({ state: 'attached' });
      stage = role + ' saved position restored after reload';
      const after = await savedPosition(page);
      t.diagnostic(role + ' restored position: ' + JSON.stringify(after));
      // The last rendering frame or pagehide save can apply a tiny remainder
      // of eased movement. A hundredth of a map unit is well below one pixel.
      assert.ok(after && Math.hypot(after.x - before.x, after.y - before.y) <= 0.01,
        role + ' did not restore its saved arrival position');
    }
    t.diagnostic('Both profiles joined, resumed the shared HiAce trip after passenger reload, and restored their saved arrivals. Same runner, not separate physical networks.');
  } catch {
    for (const [i, page] of pages.entries()) {
      const states = await page.evaluate(() => globalThis.ourSliceRtcStages?.() ?? []).catch(() => []);
      t.diagnostic((i ? 'Guest' : 'Host') + ' RTC states: ' + (states.join(' | ') || '(none)'));
    }
    // Playwright's original error can contain UI text such as a room code.
    throw new Error('Live PeerJS smoke did not complete at: ' + stage);
  }
});
