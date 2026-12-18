const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium, webkit, devices } = require('playwright');
const path = require('node:path');

// One opt-in run on a named QA branch. No production pages, users, saves,
// production signalling overrides, screenshots, or traces containing connection details.
async function withThrottle(page, operation) {
  if (webKitHost) {
    // CDP touch injection is Chromium-only. Use the game's real keyboard
    // control for the WebKit host; menu interactions still use touch.
    await page.locator('[data-key=up]').waitFor();
    await page.keyboard.down('ArrowUp');
    try {
      await operation();
    } finally {
      await page.keyboard.up('ArrowUp').catch(() => {});
    }
    return;
  }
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

const splitFlightProbe = process.env.OUR_SLICE_LIVE_SPLIT_FLIGHT === '1';
const forcedRelay = process.env.OUR_SLICE_QA_LOCAL_RELAY === '1';
const relayTransport = process.env.OUR_SLICE_QA_TURN_TCP === '1' ? 'tcp' : 'udp';
const localRoomProbe = forcedRelay || splitFlightProbe || process.env.OUR_SLICE_LOCAL_ROOM === '1';
const flyingRole = process.env.OUR_SLICE_SPLIT_FLIGHT_HOST === '1' ? 'host' : 'guest';
const replaceGuestMidDrive = process.env.OUR_SLICE_LIVE_GUEST_REPLACEMENT === '1';
const replaceHostMidDrive = process.env.OUR_SLICE_LIVE_HOST_REPLACEMENT === '1';
const stallFirstJoin = process.env.OUR_SLICE_LIVE_STALL_FIRST_JOIN === '1';
const webKitGuest = process.env.OUR_SLICE_LIVE_WEBKIT_GUEST === '1';
const webKitHost = process.env.OUR_SLICE_LIVE_WEBKIT_HOST === '1';
const browserLabel = webKitHost && webKitGuest ? 'two WebKit profiles'
  : webKitHost ? 'WebKit host / Chromium guest'
  : webKitGuest ? 'Chromium host / WebKit guest' : 'two Chromium profiles';

test((splitFlightProbe ? 'live co-op: one companion during an independent FIFO flight' : replaceHostMidDrive ? 'live PeerJS smoke: replace host tab mid-drive and retain both arrivals' : 'live PeerJS smoke: join, drive, rejoin mid-drive and retain both arrivals') + ' (' + browserLabel + '; ' + (forcedRelay ? 'loopback relay ' + relayTransport : localRoomProbe ? 'local service' : 'public signalling') + ')', { timeout: 140000 }, async t => {
  const origin = 'http://127.0.0.1:8765';
  const fixtureUrl = origin + '/index.html?play=1';
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const webKitBrowser = (webKitHost || webKitGuest) ? await webkit.launch() : null;
  if (webKitBrowser) t.after(() => webKitBrowser.close());
  const pages = [];
  let stage = 'load';
  try {
    let localSignalPort;
    if (localRoomProbe) {
      stage = 'start isolated room service';
      const { spawn } = require('node:child_process');
      const { once } = require('node:events');
      const server = spawn(process.execPath, ['-e', `
        require('peer').PeerServer({ host: '127.0.0.1', port: 0 }, server => {
          console.log(server.address().port);
        });
      `], { stdio: ['ignore', 'pipe', 'ignore'] });
      t.after(() => server.kill());
      const startup = AbortSignal.timeout(8000);
      const [line] = await once(server.stdout, 'data', { signal: startup });
      localSignalPort = Number(String(line).trim());
      assert.ok(Number.isInteger(localSignalPort) && localSignalPort > 0 && localSignalPort < 65536);
    }
    let iceConfig = { iceServers: [] };
    if (forcedRelay) {
      stage = 'start loopback-only relay fixture';
      const { spawn } = require('node:child_process');
      const { randomBytes } = require('node:crypto');
      const { createConnection } = require('node:net');
      const { setTimeout: delay } = require('node:timers/promises');
      const credential = randomBytes(20).toString('hex');
      const relay = spawn('turnserver', ['-n', '--no-cli', '--no-tls', '--no-dtls',
        '--listening-ip=127.0.0.1', '--relay-ip=127.0.0.1', '--listening-port=43478',
        '--min-port=49160', '--max-port=49200', '--realm=our-slice.test',
        '--lt-cred-mech', '--user=qa:' + credential, '--allow-loopback-peers',
        '--pidfile=/tmp/our-slice-qa-turn.pid'], { stdio: 'ignore' });
      let failed = false;
      relay.once('error', () => { failed = true; });
      relay.once('exit', () => { failed = true; });
      t.after(() => relay.kill());
      const reachable = () => new Promise(resolve => {
        const socket = createConnection(43478, '127.0.0.1');
        const finish = ok => { socket.destroy(); resolve(ok); };
        socket.once('error', () => finish(false));
        socket.once('connect', () => finish(true));
        socket.setTimeout(250, () => finish(false));
      });
      let ready = false;
      for (let attempt = 0; attempt < 20 && !failed && !ready; attempt++) {
        ready = await reachable();
        if (!ready) await delay(150);
      }
      assert.ok(ready && !failed, 'Loopback relay did not start');
      iceConfig = { iceTransportPolicy: 'relay', iceServers: [
        { urls: 'turn:127.0.0.1:43478?transport=' + relayTransport, username: 'qa', credential },
      ] };
    }
    const saveKey = 'our-slice-cafe-v1';
    for (const [role, useWebKit] of [['host', webKitHost], ['guest', webKitGuest]]) {
      const engine = useWebKit ? webKitBrowser : browser;
      const device = useWebKit || (!replaceHostMidDrive && !replaceGuestMidDrive && !webKitHost && role === 'guest') ? 'iPhone 13' : 'Pixel 7';
      const context = await engine.newContext(devices[device]);
      await context.addInitScript({ path: path.resolve(__dirname, 'rtc-stage-probe.js') });
      await context.addInitScript(() => {
        const fillText = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (label, ...args) {
          const progress = /^Up\/down drive · left\/right steer · (\d+)% travelled$/.exec(label);
          if (progress) globalThis.qaTripPercent = Number(progress[1]);
          return fillText.call(this, label, ...args);
        };
      });
      await context.addInitScript(({ key, startAtAirport, role }) => {
        if (localStorage.getItem(key)) return;
        localStorage.setItem(key, JSON.stringify(startAtAirport ? { scene: 'airport', parked77: true } : { scene: 'bush' }));
        localStorage.setItem('our-slice-bush-v2', JSON.stringify({ player: { x: 690, y: 640 }, inventory: role==='host'?{Timber:9}:{Stone:4} }));
      }, { key: saveKey, role, startAtAirport: splitFlightProbe && role === flyingRole });
      if (splitFlightProbe) await context.addInitScript(() => {
        const ellipse = CanvasRenderingContext2D.prototype.ellipse;
        CanvasRenderingContext2D.prototype.ellipse = function (...args) {
          const [,,rx,ry] = args;
          const marker = rx === 16 && ry === 9 && this.fillStyle === '#352b2b' ? 'bush'
            : rx === 8 && ry === 5 && this.fillStyle === '#343238' ? 'away' : null;
          if (marker) {
            const calls = (globalThis.qaAggieDraws ??= { bush: 0, away: 0 });
            calls[marker]++;
          }
          return ellipse.apply(this, args);
        };
      });
      if (localSignalPort) await context.route('**/vendor/peerjs-1.5.5.min.js', async route => {
        const response = await route.fetch();
        const source = await response.text();
        await route.fulfill({ contentType: 'text/javascript', body: source + `
          ;(() => {
            const Original = window.Peer;
            window.Peer = class extends Original {
              constructor(id) {
                const options = { host: '127.0.0.1', port: ${localSignalPort}, secure: false, config: ${JSON.stringify(iceConfig)} };
                if (id) super(id, options); else super(options);
              }
            };
          })();
        ` });
      });
      stage = role + ' synthetic save opens';
      const page = await context.newPage();
      pages.push(page);
      page.setDefaultTimeout(20000);
      const response = await page.goto(fixtureUrl);
      assert.ok(response?.ok(), 'QA fixture HTTP response failed');
      await page.locator('#view').waitFor();
      assert.ok(await page.evaluate(key => !!localStorage.getItem(key), saveKey), 'QA fixture save missing');
    }
    let [host, guest] = pages;
    const multiplayer = async page => { await page.locator('#menu').tap(); await page.locator('#menu-start79').tap(); await page.locator('#start-together79').tap(); };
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
    const noteSelectedPath = async label => {
      for (const [i, page] of pages.entries()) {
        const pair = await page.evaluate(() => globalThis.ourSliceRtcSelectedPath?.() ?? null).catch(() => null);
        const safe = typeof pair === 'string' && /^(host|srflx|prflx|relay|unknown)\/(host|srflx|prflx|relay|unknown)$/.test(pair);
        t.diagnostic(label + ' ' + (i ? 'guest' : 'host') + ' path: ' + (safe ? pair : 'unavailable'));
        if (forcedRelay) {
          const isWebKit = i ? webKitGuest : webKitHost;
          // WebKit may omit the stats; the Chromium endpoint still verifies
          // both candidates are relays, not merely that a relay was offered.
          if (safe || !isWebKit) assert.ok(safe && pair === 'relay/relay',
            'Both selected candidates must be relays');
        }
      }
    };
    const createRoom = async () => {
      await multiplayer(host);
      await host.locator('#create-room').tap();
      await host.locator('#room-close-panel').waitFor();
      await host.locator('#panel').filter({ hasText: 'On the other phone' }).waitFor();
      const code = await host.locator('#panel b').innerText();
      if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error('Invalid room code shape');
      await host.locator('#room-close-panel').tap();
      return code;
    };
    stage = 'room registration';
    const code = await createRoom();
    if (stallFirstJoin) {
      stage = 'arm one stalled first guest connection';
      await guest.evaluate(() => {
        const rtc = RTCPeerConnection.prototype;
        const createOffer = rtc.createOffer;
        rtc.createOffer = function () {
          rtc.createOffer = createOffer;
          globalThis.qaStalledFirstOffer = true;
          return new Promise(() => {});
        };
      });
      await join(code);
      stage = 'duplicate tap must not restart a pending join';
      await guest.waitForFunction(() => globalThis.qaStalledFirstOffer === true);
      await guest.locator('#connect-room').tap();
      stage = 'automatic same-room retry after the first offer stalls';
      await paired();
      assert.ok(await guest.evaluate(() => globalThis.qaStalledFirstOffer === true));
      assert.ok(await guest.locator('#join-code').inputValue() === code);
      t.diagnostic('A stalled first offer was retired and the same room connected without another tap.');
    } else {
      stage = 'first data channel';
      await join(code);
      await paired();
    }
    if (splitFlightProbe) {
      const flyer = flyingRole === 'host' ? host : guest;
      const staying = flyingRole === 'host' ? guest : host;
      const savedScene = page => page.evaluate(() =>
        JSON.parse(localStorage.getItem('our-slice-cafe-v1') || '{}').scene);
      const waitForSavedScene = (page, destination) => page.waitForFunction(to =>
        JSON.parse(localStorage.getItem('our-slice-cafe-v1') || '{}').scene === to, destination);
      async function isRendered(page, marker) {
        return page.evaluate(async key => {
          const before = globalThis.qaAggieDraws?.[key] ?? 0;
          for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
          return (globalThis.qaAggieDraws?.[key] ?? 0) > before;
        }, marker);
      }
      stage = 'both players begin in their own saved scenes';
      await waitForSavedScene(staying, 'bush');
      await waitForSavedScene(flyer, 'airport');
      assert.ok(await isRendered(staying, 'bush'), 'Aggie missing at the bush before any flight');
      stage = 'flyer opens airport travel menu';
      await flyer.locator('#explore').tap();
      await flyer.locator('#fifoFly77').tap();
      stage = 'flyer boards flight to mining camp';
      await flyer.locator('#boardFlight77').tap();
      await waitForSavedScene(flyer, 'mining');
      assert.equal(await savedScene(staying), 'bush');
      await paired();
      stage = 'observe current animal render at both destinations';
      const [bushAggie, mineAggie] = await Promise.all([isRendered(staying, 'bush'), isRendered(flyer, 'away')]);
      t.diagnostic('Flyer role: ' + flyingRole + '. Before reload, Aggie rendered at the mine: ' + mineAggie + '; at the bush: ' + bushAggie + '.');

      stage = 'guest reloads their own location and rejoins the same room';
      await guest.reload();
      await waitForSavedScene(guest, flyingRole === 'guest' ? 'mining' : 'bush');
      assert.equal(await savedScene(host), flyingRole === 'host' ? 'mining' : 'bush');
      await host.locator('div:has(+ #stage)').filter({ hasText: 'other player disconnected' }).waitFor();
      stage = 'remaining player preserves companion state while the guest is away';
      if (flyingRole === 'guest') {
        assert.equal(await isRendered(host, 'bush'), false, 'Aggie duplicated while the flying guest reloaded');
      } else {
        assert.equal(await isRendered(host, 'away'), true, 'Aggie vanished from the room host during guest reload');
      }
      await join(code);
      await paired();
      const [bushAfter, mineAfter] = await Promise.all([isRendered(staying, 'bush'), isRendered(flyer, 'away')]);
      t.diagnostic('After reload and rejoin, Aggie rendered at the mine: ' + mineAfter + '; at the bush: ' + bushAfter + '.');

      stage = 'flyer returns to airport independently';
      await flyer.locator('#explore').tap();
      await flyer.locator('#fifoReturn77').tap();
      await waitForSavedScene(flyer, 'airport');
      assert.equal(await savedScene(staying), 'bush');
      await paired();
      t.diagnostic('The flyer boarded and returned without changing the other player’s scene.');
      stage = 'return clears the previous flight-only suppression';
      await staying.waitForFunction(() => (globalThis.qaAggieDraws?.bush ?? 0) > 0);
      assert.ok(await isRendered(staying, 'bush'), 'Aggie remained suppressed at the bush after the flight ended');
      stage = 'Aggie renders only with the boarding player before and after reconnect';
      assert.ok(mineAggie && !bushAggie && mineAfter && !bushAfter);
      return;
    }
    await noteSelectedPath('Initial room');
    stage = 'open the Actions tab and shared departure map';
    await host.locator('#menu').tap();
    await host.getByRole('tablist',{name:'In-game menu'}).getByRole('tab',{name:'Actions',exact:true}).tap();
    await host.locator('[data-menu-action79="travel"]').tap();
    await host.locator('#roads').tap();
    stage = 'invite and accept shared departure';
    await host.locator('[data-road="foreshore"]').tap();
    await guest.locator('#accept-shared-trip').tap();
    const passenger = () => guest.locator('#msg').filter({ hasText: 'Passenger' }).waitFor();
    await passenger();
    stage = 'drive far enough to save a checkpoint';
    await withThrottle(host, () => host.waitForFunction(() => globalThis.qaTripPercent >= 16));
    if (replaceHostMidDrive) {
      stage = 'close the host tab and leave the passenger waiting';
      const context = host.context();
      await Promise.all([host.close(), guest.locator('div:has(+ #stage)')
        .filter({ hasText: 'Waiting for Tegan to return' }).waitFor()]);
      assert.equal(await guest.evaluate(key => JSON.parse(localStorage.getItem(key)).scene, saveKey), 'bush');
      stage = 'open a replacement host tab and resume the same room';
      host = await context.newPage();
      pages[0] = host;
      host.setDefaultTimeout(20000);
      await host.goto(fixtureUrl);
      await host.getByRole('button', { name: 'Resume room', exact: true }).tap();
      await paired();
      stage = 'verify driving progress was restored before touching the throttle';
      await host.waitForFunction(() => globalThis.qaTripPercent >= 15 && globalThis.qaTripPercent < 100);
      await passenger();
    }
    if (replaceGuestMidDrive) {
      stage = 'close the passenger tab during the drive';
      const context = guest.context();
      await Promise.all([guest.close(),host.locator('div:has(+ #stage)').filter({hasText:'other player disconnected'}).waitFor()]);
      stage = 'open a replacement passenger tab and rejoin the room';
      guest = await context.newPage();
      pages[1] = guest;
      guest.setDefaultTimeout(20000);
      await guest.goto(fixtureUrl);
      assert.equal(await guest.evaluate(() => sessionStorage.getItem('our-slice-travel-session-v1')),null);
      assert.equal(await guest.evaluate(key => JSON.parse(localStorage.getItem(key)).scene, saveKey), 'bush');
      await join(code);
      await paired();
      await passenger();
    } else if (!replaceHostMidDrive) {
      stage = 'guest reload and rejoin during the drive';
      await guest.reload();
      await host.locator('div:has(+ #stage)').filter({ hasText: 'other player disconnected' }).waitFor();
      assert.equal(await guest.evaluate(key => JSON.parse(localStorage.getItem(key)).scene, saveKey), 'bush');
      await join(code);
      await paired();
      await passenger();
    }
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

      // Read the final persisted position after the game's pagehide save, not
      // an earlier autosave while the released throttle is still decelerating.
      stage = role + ' arm final save observation';
      const before = await savedPosition(page);
      assert.ok(before && Math.hypot(before.x - 350, before.y - 720) < 50);
      await page.evaluate(() => {
        sessionStorage.removeItem('live-room-final-foreshore');
        addEventListener('pagehide', () => {
          const last = localStorage.getItem('our-slice-foreshore-v1');
          if (last) sessionStorage.setItem('live-room-final-foreshore', last);
        }, { once: true });
      });

      stage = role + ' destination restored after reload';
      await page.reload();
      await coast.waitFor({ state: 'attached' });
      stage = role + ' saved position restored after reload';
      const finalSave = await page.evaluate(() => {
        const p = JSON.parse(sessionStorage.getItem('live-room-final-foreshore'))?.foreshore;
        return Number.isFinite(p?.x) && Number.isFinite(p?.y) ? { x: p.x, y: p.y } : null;
      });
      const after = await savedPosition(page);
      if(replaceGuestMidDrive){
        const inventory=await page.evaluate(()=>JSON.parse(localStorage.getItem('our-slice-bush-v2'))?.inventory);
        assert.equal(inventory[role==='host'?'Timber':'Stone'],role==='host'?9:4);
        assert.equal(inventory[role==='host'?'Stone':'Timber']??0,0);
      }
      t.diagnostic(role + ' last saved position before navigation: ' + JSON.stringify(finalSave));
      t.diagnostic(role + ' restored position: ' + JSON.stringify(after));
      assert.ok(finalSave && Math.hypot(finalSave.x - 350, finalSave.y - 720) < 50,
        role + ' did not save an arrival position before navigation');
      assert.ok(after && Math.hypot(after.x - finalSave.x, after.y - finalSave.y) <= 0.01,
        role + ' did not restore its final saved arrival position');
    }
    stage = 'new session: register a fresh room after both players reload';
    const restored = await Promise.all([host, guest].map(savedPosition));
    const nextCode = await createRoom();
    assert.ok(nextCode !== code, 'The new session unexpectedly reused the room');
    stage = 'new session: pair both players using their existing saves';
    await join(nextCode);
    await paired();
    await noteSelectedPath('Fresh room');
    stage = 'new session: both players remain at their saved destination';
    for (const [i, page] of pages.entries()) {
      await page.locator('#inventory').filter({ hasText: 'Cuntown · Jetty' }).waitFor({ state: 'attached' });
      assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key))?.scene, saveKey), 'foreshore');
      const after = await savedPosition(page);
      const before = restored[i];
      assert.ok(after && before && Math.hypot(after.x - before.x, after.y - before.y) <= 0.01,
        'Joining a fresh room did not preserve the saved arrival');
    }
    t.diagnostic('Both profiles resumed the drive, restored their arrivals, and successfully paired in a fresh session at the saved destination. Same runner, not separate physical networks.');
  } catch {
    for (const [i, page] of pages.entries()) {
      const states = await page.evaluate(() => globalThis.ourSliceRtcStages?.() ?? []).catch(() => []);
      t.diagnostic((i ? 'Guest' : 'Host') + ' RTC states: ' + (states.join(' | ') || '(none)'));
    }
    // Playwright's original error can contain UI text such as a room code.
    throw new Error('Live PeerJS smoke did not complete at: ' + stage);
  }
});
