const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFile, mkdir } = require('node:fs/promises');
const { chromium, devices } = require('playwright');

const origin = 'http://127.0.0.1:8765';
const peerScript = origin + '/vendor/peerjs-1.5.5.min.js';
const bush = 'our-slice-bush-v2';
const cafe = 'our-slice-cafe-v1';
const slots = 'our-slice-save-slots-v1';
const economy = 'our-slice-economy-77';
const legacy = 'our-slice-preview-7-7::';
const build = 'our-slice-build-v1';
const player = { x: 690, y: 640 };
let browser, freezeGuestBrowser, signalling, port;

before(async () => {
  signalling = spawn(process.execPath, ['-e', `
    require('peer').PeerServer({ host: '127.0.0.1', port: 0 }, server => {
      console.log(server.address().port);
    });
  `], { stdio: ['ignore', 'pipe', 'inherit'] });
  const startup = AbortSignal.timeout(5000);
  port = Number((await Promise.race([
    once(signalling.stdout, 'data', { signal: startup }).then(([line]) => String(line).trim()),
    once(signalling, 'exit', { signal: startup }).then(([code]) => {
      throw new Error('Local PeerServer exited during startup: ' + code);
    }),
  ])));
  assert.ok(Number.isInteger(port) && port > 0);
  browser = await chromium.launch();
});
after(async () => {
  try { await Promise.all([browser?.close(),freezeGuestBrowser?.close()]); } finally { signalling?.kill(); }
});

async function pageFor(t, device, data = {}, engine = browser, title = false) {
  const context = await engine.newContext(devices[device]);
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => {
    try {
      if (errors.length) t.diagnostic(errors.join('\n'));
      // Preserve screenshots when the test runner reports a failure.
      if (t.signal.aborted || errors.length) {
        await mkdir('test-results', { recursive: true });
        await page.screenshot({ path: 'test-results/canonical-' + device.replaceAll(' ', '-') + '.png' }).catch(() => {});
      }
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
  await context.route(peerScript, async route => {
    const source = await readFile(require('node:path').join(__dirname, '../vendor/peerjs-1.5.5.min.js'), 'utf8');
    await route.fulfill({ contentType: 'text/javascript', body: source + `
      ;(() => {
        const Original = window.Peer;
        window.qaMessages = [];
        window.qaIncomingTravel = [];
        window.Peer = class extends Original {
          constructor(id) {
            const options = { host: '127.0.0.1', port: ${port}, secure: false, config: { iceServers: [] } };
            if (id) super(id, options); else super(options);
            this.on('connection', c => this.observe(c));
          }
          connect(...args) {
            if (window.qaStallJoinCount > 0) {
              window.qaStallJoinCount--;
              window.qaStalledJoin = { open: false, on() {}, close() { this.closed = true; } };
              return window.qaStalledJoin;
            }
            return this.observe(super.connect(...args));
          }
          observe(connection) {
            window.qaConnection = connection;
            const on = connection.on.bind(connection);
            connection.on = (event, listener) => event === 'data' ? on(event, data => {
              if (data?.type === 'travel-progress') window.qaIncomingTravel.push(data);
              if (data?.type !== 'position' || !window.qaIgnoreIncomingPositions) listener(data);
            }) : on(event, listener);
            const send = connection.send.bind(connection);
            connection.send = data => {
              if (data.type === 'position') window.qaPosition = data;
              else window.qaMessages.push(data);
              if (window.qaDisconnectOn === data.type) {
                window.qaDisconnectOn = null;
                connection.close();
                return;
              }
              if (window.qaDrop === data.type) {
                window.qaDrop = null;
                return;
              }
              return send(data);
            };
            return connection;
          }
        };
      })();
    ` });
  });
  await page.addInitScript(entries => {
    if (sessionStorage.getItem('fixture')) return;
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, JSON.stringify(value));
    sessionStorage.setItem('fixture', '1');
  }, title ? data : { [cafe]: { scene: 'bush' }, [bush]: { player }, ...data });
  assert.equal((await page.goto(origin + '/index.html' + (title ? '' : '?play=1'))).status(), 200);
  await page.locator(title ? '#start-new79' : '#view').waitFor();
  return page;
}

const tap = async (page, selector) => {
  if (['#travel','#camp','#build','#storage'].includes(selector)) {
    await openPause79(page,'Actions');
    return page.locator('[data-menu-action79="'+selector.slice(1)+'"]').tap();
  }
  if(selector==='#backup') return openPause79(page,'Save');
  return page.locator(selector).tap();
};
async function openPause79(page,tab){
  await page.locator('#menu').tap();
  await page.getByRole('tablist',{name:'In-game menu'}).getByRole('tab',{name:tab,exact:true}).tap();
}
async function playTogether79(page){
  await page.locator('#menu').tap();
  await page.locator('#menu-start79').tap();
  await page.locator('#start-together79').tap();
}
const read = (page, key) => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
const contains = (page, selector, text) => page.locator(selector).filter({ hasText: text }).waitFor();
const status = (page, text) => contains(page, 'div:has(+ #stage)', text);

async function pair(t, hostData, guestData, guestBrowser) {
  const host = await pageFor(t, 'Pixel 7', hostData);
  const guest = await pageFor(t, 'iPhone 13', guestData, guestBrowser);
  return connectPair(host, guest);
}
async function connectPair(host,guest) {
  for (const page of [host, guest]) await playTogether79(page);
  await tap(host, '#create-room');
  await host.locator('#room-close-panel').waitFor();
  const code = await host.locator('#panel b').innerText();
  await tap(guest, '#join-room');
  await guest.locator('#join-code').fill(code);
  await tap(guest, '#connect-room');
  await Promise.all([status(host, 'CONNECTED · Tegan'), status(guest, 'CONNECTED · Kieran')]);
  return { host, guest, code };
}

test('touch guest retries a stalled join in place with the same room code', { timeout: 42000 }, async t => {
  const host = await pageFor(t, 'Pixel 7');
  const guest = await pageFor(t, 'iPhone 13');
  for (const page of [host, guest]) await playTogether79(page);
  await tap(host, '#create-room');
  await host.locator('#room-close-panel').waitFor();
  const code = await host.locator('#panel b').innerText();
  await tap(guest, '#join-room');
  await guest.locator('#join-code').fill(code);
  await guest.evaluate(() => { window.qaStallJoinCount = 2; });
  await tap(guest, '#connect-room');
  await contains(guest, '#room-feedback', 'connecting to Tegan');
  const recovery = guest.locator('#room-feedback');
  await recovery.filter({ hasText: 'Your code is still entered' }).waitFor({ timeout: 23000 });
  assert.match(await recovery.innerText(), /Join as Kieran/);
  assert.ok(await guest.evaluate(() => window.qaStalledJoin?.closed), 'The first join should be closed');
  assert.ok(await guest.locator('#join-code').inputValue() === code, 'The entered code should remain in the dialog');
  assert.ok(await guest.locator('#connect-room').isVisible());
  await tap(guest, '#connect-room');
  await Promise.all([status(host, 'CONNECTED · Tegan'), status(guest, 'CONNECTED · Kieran')]);
  assert.equal(await guest.locator('#join-code').isVisible(), false);
});

test('touch guest can correct a mistyped room code without asking the host to start over', { timeout: 30000 }, async t => {
  const host = await pageFor(t, 'Pixel 7');
  const guest = await pageFor(t, 'iPhone 13');
  for (const page of [host, guest]) await playTogether79(page);
  await tap(host, '#create-room');
  await host.locator('#room-close-panel').waitFor();
  const code = await host.locator('#panel b').innerText();
  const wrongCode = code.slice(0, -1) + (code.endsWith('A') ? 'B' : 'A');
  await tap(guest, '#join-room');
  const input = guest.getByRole('textbox', { name: 'Room code' });
  assert.equal(await input.getAttribute('enterkeyhint'), 'go');
  let navigations = 0;
  guest.on('framenavigated', frame => { if (frame === guest.mainFrame()) navigations++; });
  await input.fill(wrongCode);
  await tap(guest, '#connect-room');
  // A nonexistent destination is reported after the room service expires
  // the offer. Keep the exact error assertion; allow headroom for CI timing.
  await guest.locator('#room-feedback').filter({ hasText: 'Room not found' }).waitFor({ timeout: 12000 });
  assert.ok(await input.inputValue() === wrongCode, 'The incorrect code should remain editable');
  assert.equal(await host.locator('#panel b').innerText(), code, 'The host should keep the same room');
  await input.fill(code.toLowerCase());
  await input.press('Enter');
  await Promise.all([status(host, 'CONNECTED · Tegan'), status(guest, 'CONNECTED · Kieran')]);
  assert.equal(await input.isVisible(), false);
  assert.equal(navigations, 0, 'Neither touch nor keyboard submission should navigate away');
});

test('the host can copy only the visible room code or read it if clipboard access is blocked', { timeout: 20000 }, async t => {
  const host = await pageFor(t, 'Pixel 7');
  await host.evaluate(() => {
    window.qaCopied = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async value => {
        if (window.qaBlockClipboard) throw new Error('test permission refusal');
        window.qaCopied = value;
      },
    } });
  });
  await playTogether79(host);
  await tap(host, '#create-room');
  await host.locator('#room-close-panel').waitFor();
  const code = await host.locator('#panel b').innerText();
  assert.equal(await host.evaluate(() => window.qaCopied), null);
  await host.getByRole('button', { name: 'Copy room code' }).tap();
  await contains(host, '#copy-room-status', 'Room code copied.');
  assert.ok(await host.evaluate(() => window.qaCopied) === code, 'The clipboard should contain only the code');
  await host.evaluate(() => { window.qaBlockClipboard = true; });
  await host.getByRole('button', { name: 'Copy room code' }).tap();
  await contains(host, '#copy-room-status', 'Could not copy');
  assert.ok(await host.locator('#panel b').innerText() === code, 'Manual copying must remain possible');
});

test('shared van transfer retries after a dropped receipt without moving timber twice', { timeout: 35000 }, async t => {
  const { host, guest } = await pair(t,
    { [bush]: { player, stored: { Timber: 5 } } },
    { [bush]: { player, inventory: { Timber: 3 } } },
  );
  await tap(guest, '#storage');
  await guest.getByText('Timber ×5', { exact: false }).waitFor();
  await host.evaluate(() => { window.qaDrop = 'van-result78'; });
  await guest.getByRole('button', { name: 'Store stack', exact: true }).tap();
  await guest.getByText('Timber ×8', { exact: false }).waitFor();
  const pending = (await read(guest, bush)).vanTransfer.pending;
  assert.ok(pending.id);
  await host.evaluate(() => window.qaConnection.close());
  await status(guest, 'other player disconnected');
  await status(guest, 'CONNECTED · Kieran');
  await guest.waitForFunction(key => JSON.parse(localStorage.getItem(key)).vanTransfer.pending === null, bush);
  assert.equal((await read(host, bush)).stored.Timber, 8);
  assert.equal((await read(guest, bush)).stored.Timber, 8);
  assert.equal((await read(guest, bush)).inventory.Timber, 0);
});

test('shared purchase updates both balances and charges the household once', { timeout: 35000 }, async t => {
  const { host, guest } = await pair(t,
    { [economy]: { money: 25 } },
    { [cafe]: { scene: 'bunnings' } },
  );
  const canvas = guest.locator('#view');
  const { width, height } = await canvas.boundingBox();
  await canvas.tap({ position: { x: width * 330 / 640, y: height * 240 / 450 } });
  // Walk closer to Bruce, then interact.
  await guest.waitForFunction(() => window.qaPosition?.y < 290);
  await tap(guest, '#explore');
  await tap(guest, '[data-buy77="wall"]');
  await contains(guest, '#msg', 'Purchase completed');
  await guest.waitForFunction(key => JSON.parse(localStorage.getItem(key)).money === 5, economy);
  assert.equal((await read(host, economy)).money, 5);
  assert.equal((await read(guest, economy)).panels.wall, 1);
  await tap(guest, '[data-buy77="wall"]');
  await contains(guest, '#msg', 'Purchase declined');
  assert.equal((await read(host, economy)).money, 5);
  assert.equal((await read(guest, economy)).panels.wall, 1);
});

async function holdDirection(page, direction) {
  const button = page.locator(`[data-key="${direction}"]`);
  await button.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await button.boundingBox();
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
  });
  return async () => {
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
  };
}

test('shared mobile road trip pauses on disconnect and delivers both players after reconnect', { timeout: 35000 }, async t => {
  const { host, guest } = await pair(t);
  await tap(host, '#travel');
  await tap(host, '#roads');
  await tap(host, '[data-road="foreshore"]');
  await tap(guest, '#accept-shared-trip');
  await contains(guest, '#msg', 'Passenger');
  const releasePassenger = await holdDirection(guest, 'up');
  await host.waitForFunction(() => window.qaMessages.filter(m => m.type === 'travel-progress').length >= 3);
  await releasePassenger();
  assert.equal(await host.evaluate(() => Math.max(...window.qaMessages
    .filter(m => m.type === 'travel-progress').map(m => m.progress))), 0);
  const releaseSteering = await holdDirection(host, 'right');
  await host.waitForFunction(() => window.qaMessages.some(m => m.type === 'travel-progress' && m.lane === 1));
  await releaseSteering();
  const releaseDriver = await holdDirection(host, 'up');
  await host.waitForFunction(() => window.qaMessages.some(m => m.type === 'travel-progress' && m.progress > 0.2));
  const sentAtDisconnect = await host.evaluate(() => {
    const sent = window.qaMessages.length;
    window.qaConnection.close();
    return sent;
  });
  await status(host, 'other player disconnected');
  assert.equal((await read(host, cafe)).scene, 'bush');
  assert.equal((await read(guest, cafe)).scene, 'bush');
  await status(host, 'CONNECTED · Tegan');
  await releaseDriver();
  const replay = await host.evaluate(index => window.qaMessages.slice(index).find(m => m.type === 'travel-progress'), sentAtDisconnect);
  assert.ok(replay.progress > 0.2 && replay.progress < 0.4, 'Offline time must not advance the trip');
  assert.equal(replay.lane, 1);
  const resume = await holdDirection(host, 'up');
  await Promise.all([host, guest].map(page => page.waitForFunction(key =>
    JSON.parse(localStorage.getItem(key)).scene === 'foreshore', cafe)));
  await resume();
  await guest.waitForFunction(() => window.qaMessages.some(m => m.type === 'travel-arrived'));
});

test('shared mobile departure survives the connection dropping before the passenger gets the start packet', { timeout: 35000 }, async t => {
  const { host, guest } = await pair(t);
  await tap(host, '#travel');
  await tap(host, '#roads');
  await tap(host, '[data-road="foreshore"]');
  await host.evaluate(() => { window.qaDisconnectOn = 'travel-go'; });
  await tap(guest, '#accept-shared-trip');
  await status(host, 'other player disconnected');
  await status(host, 'CONNECTED · Tegan');
  await contains(guest, '#msg', 'Passenger');
  const drive = await holdDirection(host, 'up');
  try {
    await Promise.all([host, guest].map(page => page.waitForFunction(key =>
      JSON.parse(localStorage.getItem(key)).scene === 'foreshore', cafe)));
  } finally { await drive(); }
});

test('shared mobile passenger can reload the tab and rejoin the same trip in the same room', { timeout: 35000 }, async t => {
  const { host, guest, code } = await pair(t);
  await tap(host, '#travel');
  await tap(host, '#roads');
  await tap(host, '[data-road="foreshore"]');
  await tap(guest, '#accept-shared-trip');
  await contains(guest, '#msg', 'Passenger');
  const drive = await holdDirection(host, 'up');
  try {
    await host.waitForFunction(() => window.qaMessages.some(m => m.type === 'travel-progress' && m.progress > 0.15));
  } finally { await drive(); }
  await guest.reload();
  await status(host, 'other player disconnected');
  assert.equal((await read(guest, cafe)).scene, 'bush');
  await playTogether79(guest);
  await tap(guest, '#join-room');
  await guest.locator('#join-code').fill(code);
  await tap(guest, '#connect-room');
  await status(guest, 'CONNECTED · Kieran');
  await contains(guest, '#msg', 'Passenger');
  const resume = await holdDirection(host, 'up');
  try {
    await Promise.all([host, guest].map(page => page.waitForFunction(key =>
      JSON.parse(localStorage.getItem(key)).scene === 'foreshore', cafe)));
  } finally { await resume(); }
  await guest.waitForFunction(() => window.qaMessages.some(m => m.type === 'travel-arrived'));
});

test('passenger can open a replacement tab and rejoin the existing drive', { timeout: 43000 }, async t => {
  const { host, guest, code } = await pair(t,{[bush]:{player,inventory:{Timber:9}}},{[bush]:{player,inventory:{Stone:4}}});
  await tap(host, '#travel');
  await tap(host, '#roads');
  await tap(host, '[data-road="foreshore"]');
  await tap(guest, '#accept-shared-trip');
  await contains(guest, '#msg', 'Passenger');
  const drive = await holdDirection(host, 'up');
  try {
    await host.waitForFunction(() => window.qaMessages.some(m => m.type === 'travel-progress' && m.progress > 0.15));
  } finally { await drive(); }
  const context=guest.context(),url=guest.url();
  await Promise.all([guest.close(),status(host,'other player disconnected')]);
  const replacement=await context.newPage();
  replacement.setDefaultTimeout(8000);
  await replacement.goto(url);
  assert.equal(await replacement.evaluate(()=>sessionStorage.getItem('our-slice-host-resume78')),null);
  assert.equal((await read(replacement, cafe)).scene, 'bush');
  await playTogether79(replacement);
  await tap(replacement, '#join-room');
  await replacement.locator('#join-code').fill(code);
  await tap(replacement, '#connect-room');
  await status(replacement, 'CONNECTED · Kieran');
  await contains(replacement, '#msg', 'Passenger');
  const resume = await holdDirection(host, 'up');
  try {
    await Promise.all([host, replacement].map(page => page.waitForFunction(key =>
      JSON.parse(localStorage.getItem(key)).scene === 'foreshore', cafe)));
  } finally { await resume(); }
  await replacement.waitForFunction(() => window.qaMessages.some(m => m.type === 'travel-arrived'));
  assert.equal((await read(replacement,bush)).inventory.Stone,4);
  assert.equal((await read(host,bush)).inventory.Timber,9);
  assert.ok((await replacement.locator('div:has(+ #stage)').innerText()).includes(code));
});


for(const [kind,mutate] of [
  ['different room',r=>({...r,room:r.room==='QA0001'?'QA0002':'QA0001'})],
  ['different saved game',r=>({...r,world:'different-save'})],
  ['expired receipt',r=>({...r,at:Date.now()-31*60*1000})]
]){
  test(`replacement passenger does not board using a receipt for: ${kind}`,{timeout:38000},async t=>{
    const {host,guest,code}=await pair(t,{[bush]:{player,inventory:{Timber:9}}},{[bush]:{player,inventory:{Stone:4}}});
    await tap(host,'#travel');
    await tap(host,'#roads');
    await tap(host,'[data-road="foreshore"]');
    await tap(guest,'#accept-shared-trip');
    await contains(guest,'#msg','Passenger');
    const key='slice-passenger-hint80:original',url=guest.url(),context=guest.context();
    const accepted=await read(guest,key);
    assert.equal(accepted.room,code);
    await guest.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),{key,value:mutate(accepted)});
    await Promise.all([guest.close(),status(host,'other player disconnected')]);
    const replacement=await context.newPage();
    replacement.setDefaultTimeout(8000);
    await replacement.goto(url);
    await playTogether79(replacement);
    await tap(replacement,'#join-room');
    await replacement.locator('#join-code').fill(code);
    await tap(replacement,'#connect-room');
    await status(replacement,'CONNECTED · Kieran');
    const finish=await holdDirection(host,'up');
    try{
      await replacement.waitForFunction(()=>window.qaIncomingTravel.some(m=>m.progress===1),null,{timeout:13000});
    }finally{await finish();}
    assert.equal((await read(host,cafe)).scene,'foreshore');
    assert.equal((await read(replacement,cafe)).scene,'bush');
    assert.equal((await read(replacement,bush)).inventory.Stone,4);
    assert.doesNotMatch(await replacement.locator('#msg').innerText(),/Passenger/);
    if(kind==='expired receipt')assert.equal(await read(replacement,key),null);
  });
}

test('host can resume the same room after reload and the guest keeps their player', { timeout: 35000 }, async t => {
  const { host, guest, code } = await pair(t);
  // The same saved location is shown when the host reopens. Recovery never imports a save.
  await Promise.all([host.reload(), status(guest, 'other player disconnected')]);
  await status(host, 'Multiplayer: offline');
  assert.equal((await read(host, cafe)).scene, 'bush');
  // Reset the guest page so its background auto-retry cannot race this manual test.
  await guest.reload();
  await playTogether79(host);
  await tap(host, '#resume-host-room');
  await status(host, 'WAITING');
  assert.ok(await host.locator('#panel b').innerText() === code, 'Host must resume the existing room');
  await playTogether79(guest);
  await tap(guest, '#join-room');
  await guest.locator('#join-code').fill(code);
  await tap(guest, '#connect-room');
  await Promise.all([status(host, 'CONNECTED · Tegan'), status(guest, 'CONNECTED · Kieran')]);
  await guest.waitForFunction(() => window.qaPosition?.role === 'guest');
  await host.waitForFunction(() => window.qaPosition?.role === 'host');
  await playTogether79(host);
  await tap(host, '#leave-room');
  await host.reload();
  await playTogether79(host);
  assert.equal(await host.locator('#resume-host-room').count(), 0);
});

test('an intentional host disconnect stays offline after reload and preserves the local game', { timeout: 30000 }, async t => {
  const {host,guest}=await pair(t);
  const before=await read(host,cafe);
  const checkpointKey='slice-drive-hint80:original';
  await tap(host,'#travel');
  await tap(host,'#roads');
  await tap(host,'[data-road="foreshore"]');
  await tap(guest,'#accept-shared-trip');
  await contains(guest,'#msg','Passenger');
  assert.ok(await read(host,checkpointKey),'shared driving has created a checkpoint');
  await playTogether79(host);
  await Promise.all([tap(host,'#leave-room'),status(guest,'Waiting for Tegan to return')]);
  await status(host,'offline');
  assert.equal(await read(host,checkpointKey),null,'Disconnect clears the checkpoint from the active drive');
  await host.reload();
  await status(host,'offline');
  assert.equal(await read(host,checkpointKey),null,'reopening does not recreate the discarded checkpoint');
  await playTogether79(host);
  await host.locator('#create-room').waitFor({state:'visible'});
  assert.equal(await host.locator('#resume-host-room').count(),0,'Disconnect must not offer to reopen the old room');
  assert.equal((await read(host,cafe)).scene,before.scene);
  assert.equal((await read(guest,cafe)).scene,'bush');
});

test('untouched guest reconnects after a long host absence and keeps their arrival and visible role', { timeout: 60000 }, async t => {
  const roles = () => {
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (label, ...args) {
      return fillText.apply(this, [label, ...args]);
    };
  };
  const { host, guest, code } = await pair(t);
  await host.addInitScript(roles);
  await guest.evaluate(roles);
  await tap(host, '#travel'); await tap(host, '#roads'); await tap(host, '[data-road="foreshore"]');
  await tap(guest, '#accept-shared-trip');
  await contains(guest, '#msg', 'Passenger');
  const drive = await holdDirection(host, 'up');
  try {
    await Promise.all([host,guest].map(page=>page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).scene==='foreshore',cafe)));
    // Keep the old drive input down after arriving. It must not turn into walking.
    await new Promise(resolve=>setTimeout(resolve,180));
  } finally { await drive(); }
  const shore = 'our-slice-foreshore-v1';
  const arrivals = await Promise.all([read(host,shore),read(guest,shore)]);
  for(const arrival of arrivals)assert.deepEqual(arrival.foreshore,{x:350,y:720});
  await Promise.all([host.reload(),status(guest,'other player disconnected')]);
  await status(guest,'Waiting for Tegan to return');
  // Leave the guest alone beyond a one-shot retry, while the host is offline.
  await new Promise(resolve=>setTimeout(resolve,15000));
  await playTogether79(host);
  await tap(host,'#resume-host-room');
  await Promise.all([host.locator('div:has(+ #stage)').filter({hasText:'CONNECTED · Tegan'}).waitFor({timeout:14000}),
    guest.locator('div:has(+ #stage)').filter({hasText:'CONNECTED · Kieran'}).waitFor({timeout:14000})]);
  await Promise.all([[host,'Tegan'],[guest,'Kieran']].map(([page,name])=>page.waitForFunction(n=>document.getElementById('active-character79')?.textContent==='Playing as '+n,name)));
  assert.ok((await guest.locator('div:has(+ #stage)').innerText()).includes(code));
  assert.deepEqual(await Promise.all([read(host,shore),read(guest,shore)]),arrivals);
});

test('guest waits while the host stops executing and both recover when it resumes', { timeout: 45000 }, async t => {
  // Keep the guest independent of the suspended host renderer.
  freezeGuestBrowser = await chromium.launch();
  const { host, guest, code } = await pair(t, undefined, undefined, freezeGuestBrowser);
  const instrument = async page => page.evaluate(() => {
    window.qaOutboundPositions = 0;
    const send=window.qaConnection.send.bind(window.qaConnection);
    window.qaConnection.send=function(data){
      if(data?.type==='position')window.qaOutboundPositions++;
      return send(data);
    };
    const fillText=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(label,...args){
      return fillText.call(this,label,...args);
    };
  });
  await Promise.all([instrument(host),instrument(guest)]);
  await host.waitForFunction(()=>window.qaOutboundPositions>2);
  await guest.waitForFunction(()=>document.getElementById('active-character79')?.textContent==='Playing as Kieran');
  const cdp=await host.context().newCDPSession(host);
  let paused=false;
  try {
    await cdp.send('Debugger.enable');
    const pauseEvent=once(cdp,'Debugger.paused',{signal:AbortSignal.timeout(5000)}).then(()=>{paused=true;});
    await Promise.all([pauseEvent,cdp.send('Debugger.pause')]);
    const waiting=guest.locator('div:has(+ #stage)').filter({hasText:'Waiting for Tegan to return'});
    await waiting.waitFor({timeout:18000});
    await guest.waitForFunction(()=>document.getElementById('active-character79')?.textContent==='Playing as Kieran');
    assert.ok((await waiting.innerText()).includes(code));
    assert.ok(await guest.evaluate(()=>window.qaConnection.open),'A paused host should not be mistaken for a closed transport');
  } finally {
    try { if (paused) await cdp.send('Debugger.resume'); }
    finally { await cdp.detach(); }
  }
  await Promise.all([status(host,'CONNECTED · Tegan'),status(guest,'CONNECTED · Kieran')]);
  await host.waitForFunction(()=>document.getElementById('active-character79')?.textContent==='Playing as Tegan');
  assert.equal((await read(host,cafe)).scene,'bush');
  assert.equal((await read(guest,cafe)).scene,'bush');
});

test('suspending the driver mid-trip preserves the route and both saved arrivals', { timeout: 50000 }, async t => {
  freezeGuestBrowser ??= await chromium.launch();
  const { host, guest } = await pair(t, undefined, undefined, freezeGuestBrowser);
  await tap(host, '#travel');
  await tap(host, '#roads');
  await tap(host, '[data-road="foreshore"]');
  await tap(guest, '#accept-shared-trip');
  await contains(guest, '#msg', 'Passenger');

  const steer = await holdDirection(host, 'right');
  try {
    await host.waitForFunction(() => window.qaMessages.some(m => m.type==='travel-progress' && m.lane===1));
  } finally { await steer(); }
  const drive = await holdDirection(host, 'up');
  try {
    await host.waitForFunction(() => window.qaMessages.some(m => m.type==='travel-progress' && m.progress>0.2));
  } finally { await drive(); }
  const progress = () => host.evaluate(() => window.qaMessages.filter(m=>m.type==='travel-progress').at(-1));
  await host.waitForFunction(() => window.qaMessages.filter(m=>m.type==='travel-progress').at(-1)?.lane===1);
  const beforePause = await progress();
  assert.ok(beforePause.progress>0.2 && beforePause.progress<0.7);
  const cdp = await host.context().newCDPSession(host);
  let paused=false;
  try {
    await cdp.send('Debugger.enable');
    await Promise.all([
      once(cdp,'Debugger.paused',{signal:AbortSignal.timeout(5000)}).then(()=>{paused=true;}),
      cdp.send('Debugger.pause')
    ]);
    await guest.locator('div:has(+ #stage)').filter({hasText:'Waiting for Tegan to return'}).waitFor({timeout:18000});
    assert.equal((await read(guest,cafe)).scene,'bush','Guest must not arrive alone while the driver is suspended');
  } finally {
    try { if(paused)await cdp.send('Debugger.resume'); }
    finally { await cdp.detach(); }
  }
  await Promise.all([status(host,'CONNECTED · Tegan'),status(guest,'CONNECTED · Kieran')]);
  assert.equal((await read(host,cafe)).scene,'bush');
  const afterPause=await progress();
  assert.equal(afterPause.lane,beforePause.lane);
  assert.ok(Math.abs(afterPause.progress-beforePause.progress)<0.03,'Time suspended must not advance the van');
  const resume = await holdDirection(host, 'up');
  try {
    await Promise.all([host,guest].map(page=>page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).scene==='foreshore',cafe)));
  } finally { await resume(); }
  const shore='our-slice-foreshore-v1';
  for(const page of [host,guest])assert.deepEqual((await read(page,shore)).foreshore,{x:350,y:720});
});

test('a silent host shows waiting on the guest without changing player or room', { timeout: 22000 }, async t => {
  const { host, guest, code } = await pair(t);
  await guest.evaluate(() => {
    window.qaIgnoreIncomingPositions = true;
    const now = Date.now.bind(Date);
    Date.now = () => now() + 13000;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await status(guest, 'Waiting for Tegan to return');
  assert.ok(await guest.evaluate(() => window.qaConnection.open), 'Silence is not proof of a closed connection');
  await guest.evaluate(() => { window.qaIgnoreIncomingPositions = false; });
  await Promise.all([status(guest, 'CONNECTED · Kieran'), status(host, 'CONNECTED · Tegan')]);
  await guest.waitForFunction(() => window.qaPosition?.role === 'guest');
  assert.ok((await guest.locator('div:has(+ #stage)').innerText()).includes(code));
});

test('paired first café exit brings both players home once, with the intro saved across reload', { timeout: 30000 }, async t => {
  const initial = { [cafe]: { scene: 'cafe', introArrived: false } };
  const { host, guest } = await pair(t, initial, initial);
  const stage = host.locator('#view');
  const box = await stage.boundingBox();
  await stage.tap({ position: { x: box.width * 90 / 640, y: box.height * 382 / 450 } });
  for (const page of [host, guest]) {
    await contains(page, '#msg', 'Aggie: About fucking time.');
    assert.equal((await read(page, cafe)).scene, 'bush');
    assert.equal((await read(page, cafe)).introArrived, true);
  }
  await host.evaluate(() => window.qaConnection.send({ type: 'intro-home77' }));
  await guest.reload();
  assert.equal((await read(guest, cafe)).scene, 'bush');
  assert.equal((await read(guest, cafe)).introArrived, true);
  assert.ok(!(await guest.locator('#msg').innerText()).includes('Aggie: About fucking time.'));
});

const chapter = {
  name: 'Historical chapter', date: '2026-11-20',
  data: { format: 'our-slice-backup', version: 1, bush: { player, inventory: { Timber: 2 } },
    cafe: { scene: 'bush' }, foreshore: {}, economy77: { money: 23 },
    build: [{ id: 'legacy-chair', kind: 'chair', x: 900, y: 750, at: 1 }] },
};

test('local recovery copies a historical chapter and restores it without rewriting preview saves', async t => {
  const page = await pageFor(t, 'iPhone 13', {
    [economy]: { money: 90 }, [legacy + slots]: [chapter],
  });
  await tap(page, '#backup');
  await page.getByText('Backup files and transfer', { exact: true }).tap();
  await tap(page, '#local-recovery78');
  page.once('dialog', dialog => dialog.accept());
  await tap(page, '[data-chapter78="0"]');
  await contains(page, '#msg', 'Chapter copied');
  assert.equal((await read(page, economy)).money, 90);
  assert.deepEqual(await read(page, legacy + slots), [chapter]);
  await tap(page, '#close');
  await tap(page, '#backup');
  page.once('dialog', dialog => dialog.accept());
  await Promise.all([page.waitForEvent('load'), tap(page, '[data-load="0"]')]);
  assert.equal((await read(page, economy)).money, 23);
  assert.deepEqual(await read(page, build), chapter.data.build);
  assert.deepEqual((await read(page, bush)).inventory, chapter.data.bush.inventory);
  assert.deepEqual(await read(page, legacy + slots), [chapter]);
  assert.equal(JSON.parse((await read(page, 'our-slice-pre-restore-v1')).entries[economy]).money, 90);
});

test('creating a chapter at capacity preserves every existing chapter', async t => {
  const chapters = Array.from({ length: 12 }, (_, i) => ({ ...chapter, name: 'Chapter ' + (i + 1) }));
  const page = await pageFor(t, 'Pixel 7', { [slots]: chapters });
  const onDialog = dialog => dialog.accept('Extra chapter');
  page.on('dialog', onDialog);
  await tap(page, '#backup');
  await tap(page, '#slot-create');
  page.off('dialog', onDialog);
  assert.deepEqual(await read(page, slots), chapters);
  await contains(page, '#msg', 'No chapters were removed');
});

test('creating a chapter below capacity keeps the original chapter', async t => {
  const page = await pageFor(t, 'iPhone 13', { [slots]: [chapter] });
  await tap(page, '#backup');
  page.once('dialog', dialog => dialog.accept('New chapter'));
  await tap(page, '#slot-create');
  await contains(page, '#msg', 'Chapter saved');
  const [newChapter, original] = await read(page, slots);
  assert.equal(newChapter.name, 'New chapter');
  assert.deepEqual(original, chapter);
});

test('creating a chapter leaves an unreadable legacy chapter list intact', async t => {
  const page = await pageFor(t, 'Pixel 7');
  const unreadable = '[{"name":"Truncated chapter"';
  await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key: slots, raw: unreadable });
  const onDialog = dialog => dialog.accept('New chapter');
  page.on('dialog', onDialog);
  await tap(page, '#backup');
  await tap(page, '#slot-create');
  page.off('dialog', onDialog);
  assert.equal(await page.evaluate(key => localStorage.getItem(key), slots), unreadable);
  await contains(page, '#msg', 'Existing chapter list is invalid');
});

test('camp sleep advances both players to the same next morning and survives reload', { timeout: 35000 }, async t => {
  const worldClockMs77 = 900000;
  const { host, guest } = await pair(t,
    { [bush]: { player, camp: 'van' }, [cafe]: { scene: 'bush', worldClockMs77 } },
    { [cafe]: { scene: 'bush', worldClockMs77 } },
  );
  await Promise.all([host, guest].map(page => contains(page, '#game-calendar', 'Birak · Day 1/15')));
  await tap(host, '#camp');
  await host.getByRole('button', { name: 'Sleep until morning' }).tap();
  await Promise.all([host, guest].map(page => contains(page, '#game-calendar', 'Birak · Day 2/15')));
  assert.ok((await read(host, cafe)).worldClockMs77 >= 4500000);
  await host.reload();
  await contains(host, '#game-calendar', 'Birak · Day 2/15');
});

test('phone visibility changes save and pause the calendar without counting time away', { timeout: 22000 }, async t => {
  const page = await pageFor(t, 'Pixel 7', { [cafe]: { scene: 'bush', worldClockMs77: 900000 } });
  await contains(page, '#game-calendar', '06:01');
  await page.evaluate(() => {
    // Exercise the real listener and animation loop without depending on OS focus.
    let hidden = false;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    window.qaVisibility = value => {
      hidden = value;
      document.dispatchEvent(new Event('visibilitychange'));
    };
    window.qaVisibility(true);
  });
  const checkpoint = (await read(page, cafe)).worldClockMs77;
  assert.ok(checkpoint >= 902500, 'Hiding writes the active time to the save');
  await page.evaluate(async () => {
    await new Promise(resolve => setTimeout(resolve, 2600));
    window.qaVisibility(true);
  });
  assert.equal((await read(page, cafe)).worldClockMs77, checkpoint);
  await contains(page, '#game-calendar', '06:01');
  await page.evaluate(() => window.qaVisibility(false));
  await contains(page, '#game-calendar', '06:02');
  await page.evaluate(() => window.qaVisibility(true));
  assert.ok((await read(page, cafe)).worldClockMs77 >= 905000);

  // The wall clock can jump while the phone's game page is unloaded.
  await page.addInitScript(() => {
    const now = Date.now.bind(Date);
    Date.now = () => now() + 12 * 3600000;
  });
  await page.reload();
  await contains(page, '#game-calendar', '06:02');
});

test('a guest backup restores the co-op day and personal checklist in a fresh profile', { timeout: 35000 }, async t => {
  const checklist = { day: 8, found: ['Karri leaf'] };
  const { guest } = await pair(t,
    { [cafe]: { scene: 'bush', worldClockMs77: 26100000 } },
    { [cafe]: { scene: 'bush', worldClockMs77: 900000 }, [bush]: { player, northSearch: checklist } },
  );
  await contains(guest, '#game-calendar', 'Birak · Day 8/15');
  await tap(guest, '#backup');
  guest.once('dialog', dialog => dialog.accept('Shared day'));
  await tap(guest, '#slot-create');
  await contains(guest, '#msg', 'Chapter saved');
  const [chapter] = await read(guest, slots);
  assert.equal(Math.floor(chapter.data.cafe.worldClockMs77 / 3600000) + 1, 8);
  assert.deepEqual(chapter.data.bush.northSearch, checklist);
  assert.equal(Math.floor((await read(guest, cafe)).worldClockMs77 / 3600000) + 1, 1, 'guest autosave still retains its independent day');
  await guest.getByText('Backup files and transfer', { exact: true }).tap();
  const downloaded = guest.waitForEvent('download');
  await tap(guest, '#export-backup');
  const buffer = await readFile(await (await downloaded).path());
  const data = JSON.parse(buffer);
  assert.equal(Math.floor(data.cafe.worldClockMs77 / 3600000) + 1, 8);
  assert.deepEqual(data.bush.northSearch, checklist);

  const recipient = await pageFor(t, 'iPhone 13');
  await recipient.addInitScript(() => {
    const now = Date.now.bind(Date);
    Date.now = () => now() + 8 * 3600000;
  });
  await tap(recipient, '#backup');
  await recipient.getByText('Backup files and transfer', { exact: true }).tap();
  await recipient.locator('#import-backup').setInputFiles({ name: 'shared-day.json', mimeType: 'application/json', buffer });
  recipient.once('dialog', dialog => dialog.accept());
  await Promise.all([recipient.waitForEvent('load'), tap(recipient, '#restore-backup')]);
  await contains(recipient, '#game-calendar', 'Birak · Day 8/15');
  assert.deepEqual((await read(recipient, bush)).northSearch, checklist);
});

// Keep ordinary regression runs deterministic; only the dedicated QA branch or
// a deliberate local invocation exercises the real public signalling service.
if (process.env.GITHUB_REF === 'refs/heads/integration/christmas-live-room-dec15' ||
    process.env.OUR_SLICE_LIVE_ROOM_SMOKE === '1') {
  require('./support/live-room-check.cjs');
}

test('the full-length jetty has both the observatory and a return train from normal arrival', { timeout: 25000 }, async t => {
  const coastKey = 'our-slice-foreshore-v1';
  const page = await pageFor(t, 'Pixel 7', {
    [cafe]: { scene: 'foreshore' },
    [coastKey]: { foreshore: { x: 720, y: 450 } },
  });
  await tap(page, '#explore');
  await tap(page, '[data-train="morning"]');
  assert.deepEqual((await read(page, coastKey)).foreshore, { x: 4247, y: 450 });
  await tap(page, '#explore');
  await page.getByRole('button', { name: 'Visit observatory' }).waitFor();
  await page.getByRole('button', { name: 'Train back to shore' }).waitFor();
  await tap(page, '#observatory');
  await page.getByRole('heading', { name: 'Underwater observatory' }).waitFor();
  await tap(page, '#close');
  await tap(page, '#explore');
  await tap(page, '#trainback');
  const back = await read(page, coastKey);
  assert.deepEqual(back.foreshore, { x: 720, y: 450 });
  assert.equal(back.trainRides, 2);
  await page.reload();
  await page.locator('#view').waitFor();
  await tap(page, '#explore');
  await page.getByRole('heading', { name: 'Jetty train station' }).waitFor();
});

test('approved campsite names appear without changing route or saved scene IDs', { timeout: 20000 }, async t => {
  const home = await pageFor(t, 'Pixel 7');
  await tap(home, '#travel');
  await tap(home, '#roads');
  assert.equal(await home.locator('[data-road="dwellingup"]').innerText(), 'Tentington Reserve');
  assert.equal(await home.locator('[data-road="northcliffe"]').innerText(), 'Fiddlepeen Glen');

  const away = await pageFor(t, 'Pixel 7', { [cafe]: { scene: 'northcliffe' } });
  await tap(away, '#explore');
  await away.getByRole('heading', { name: 'Fiddlepeen Glen campsite' }).waitFor();
  await tap(away, '#northStart77');
  await away.getByRole('heading', { name: 'Fiddlepeen Glen daily search' }).waitFor();
  assert.equal((await read(away, cafe)).scene, 'northcliffe');
});


test('tapping the parked HiAce in Fiddlepeen opens the map without moving the player', { timeout: 14000 }, async t => {
  const page=await pageFor(t,'Pixel 7',{[cafe]:{scene:'northcliffe',worldClockMs77:1000}});
  await page.setViewportSize({width:320,height:525});
  await contains(page,'#msg','Tap the HiAce');
  const view=page.locator('#view'),size=await view.boundingBox();
  const inScene=page.locator('#stage');
  await inScene.locator('#game-calendar time').waitFor();
  assert.ok(await inScene.getByRole('list',{name:'Pockets'}).isVisible());
  assert.equal(await page.locator('#axe-tool79').isVisible(),false,'the axe is not usable at Fiddlepeen');
  await view.tap({position:{x:277/640*size.width,y:189/450*size.height}});
  await page.getByRole('heading',{name:'World map',exact:true}).waitFor();
  await page.getByRole('button',{name:'Our Slice',exact:true}).waitFor();
  assert.equal((await read(page,cafe)).scene,'northcliffe');
  await tap(page,'#close');
  await tap(page,'#explore');
  await page.getByRole('button',{name:'Drive the HiAce',exact:true}).tap();
  await page.getByRole('heading',{name:'World map',exact:true}).waitFor();
});


test('Fiddlepeen Glen search needs a walk to a visible Karri leaf', {timeout:24000}, async t=>{
 const page=await pageFor(t,'Pixel 7',{[cafe]:{scene:'northcliffe',worldClockMs77:1000}});
 await tap(page,'#explore');await tap(page,'#northStart77');await tap(page,'#northGo77');
 await tap(page,'#explore');
 await page.getByRole('heading',{name:'Fiddlepeen Glen daily search'}).waitFor();
 await tap(page,'#northGo77');
 const stage=page.locator('#view'),rect=await stage.boundingBox();
 await stage.tap({position:{x:rect.width*.8591,y:rect.height*.9465}});
 await page.waitForFunction(()=>document.querySelector('#panel')?.style.display==='none');
 await page.waitForTimeout(2400);
 await tap(page,'#explore');
 await contains(page,'#msg','Found Karri leaf! 1/6');
 assert.deepEqual((await read(page,bush)).northSearch,{day:1,found:['Karri leaf']});
 assert.equal((await read(page,cafe)).scene,'northcliffe');
});

test('a world map pin picks a road without teleporting either player', { timeout: 25000 }, async t => {
  const { host, guest } = await pair(t, { [bush]: { player: { x: 120, y: 640 } } });
  await tap(host, '#explore');
  await host.getByRole('heading', { name: 'World map' }).waitFor();
  const map = host.getByRole('group', { name: 'Road destinations' });
  assert.equal(await map.getByRole('button', { name: 'Our Slice', exact: true }).getAttribute('aria-current'), 'location');
  assert.equal(await map.getByRole('button', { name: 'Our Slice', exact: true }).isEnabled(), false);
  assert.equal(await map.getByRole('button', { name: 'Fiddlepeen Glen' }).isEnabled(), true);
  await map.getByRole('button', { name: 'Cuntown', exact: true }).tap();
  await guest.locator('#accept-shared-trip').waitFor();
  assert.equal((await read(host, cafe)).scene, 'bush');
  assert.equal((await read(guest, cafe)).scene, 'bush');
  await tap(guest, '#accept-shared-trip');
  await contains(guest, '#msg', 'Passenger');
  assert.equal((await read(host, cafe)).scene, 'bush');
  const drive = await holdDirection(host, 'up');
  try {
    await Promise.all([host, guest].map(page => page.waitForFunction(key =>
      JSON.parse(localStorage.getItem(key)).scene === 'foreshore', cafe)));
  } finally { await drive(); }
});


test('a town map pin guides a real walk without moving the player on selection', { timeout: 18000 }, async t => {
  const whereKey = 'our-slice-foreshore-v1';
  const location = { x: 345, y: 434 };
  const page = await pageFor(t, 'Pixel 7', { [cafe]: { scene: 'foreshore' }, [whereKey]: { foreshore: location } });
  await tap(page, '#travel');
  const map = page.getByRole('group', { name: 'Walking destinations' });
  await map.getByRole('button', { name: 'Bunnings', exact: true }).tap();
  await contains(page, '#msg', 'Walk to Bunnings');
  assert.deepEqual((await read(page, whereKey)).foreshore, location);
  const walk = await holdDirection(page, 'up');
  try { await contains(page, '#msg', 'Arrived on foot at Bunnings'); }
  finally { await walk(); }
  const saved = (await read(page, whereKey)).foreshore;
  assert.ok(saved.y < location.y && Math.abs(saved.x - location.x) < 2);
  assert.equal((await read(page, cafe)).scene, 'foreshore');
});


test('Camp points a town player to the real home pin without moving them', { timeout: 20000 }, async t => {
  const page = await pageFor(t, 'Pixel 7', { [cafe]: { scene: 'foreshore' } });
  await tap(page, '#camp');
  await contains(page, '#msg', 'Our Slice on the world map (Menu, then Actions, then Map).');
  await page.getByRole('button', { name: 'Map', exact: true }).tap();
  await page.getByRole('heading', { name: 'Cuntown walking map', exact: true }).waitFor();
  await page.getByRole('button', { name: 'World map', exact: true }).tap();
  const world = page.getByRole('group', { name: 'Road destinations' });
  assert.equal(await world.getByRole('button', { name: 'Our Slice', exact: true }).isEnabled(), true);
  assert.equal((await read(page, cafe)).scene, 'foreshore');
});


test('both maps fit a narrow phone without overlapping or clipping their buttons', { timeout: 20000 }, async t => {
  const assertMapFits = async page => {
    const fit = await page.locator('.world-map77').evaluate(map => {
      const frame = map.getBoundingClientRect();
      const problems = [];
      const pins = [...map.querySelectorAll('button')].map(el => ({el, box: el.getBoundingClientRect()}));
      for (let i = 0; i < pins.length; i++) {
        const {el, box} = pins[i];
        if (box.width < 44 || box.height < 44) problems.push('small: ' + el.textContent);
        if (box.left < frame.left || box.right > frame.right || box.top < frame.top || box.bottom > frame.bottom ||
            el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) problems.push('clipped: ' + el.textContent);
        for (const other of pins.slice(i + 1)) {
          if (box.left < other.box.right && box.right > other.box.left && box.top < other.box.bottom && box.bottom > other.box.top) {
            problems.push('overlap: ' + el.textContent + ' / ' + other.el.textContent);
          }
        }
      }
      return { count: pins.length, problems };
    });
    assert.deepEqual(fit, { count: 5, problems: [] });
  };
  const road = await pageFor(t, 'Pixel 7');
  await road.setViewportSize({ width: 320, height: 568 });
  await tap(road, '#travel');
  await tap(road, '#roads');
  await assertMapFits(road);
  const town = await pageFor(t, 'Pixel 7', { [cafe]: { scene: 'foreshore' } });
  await town.setViewportSize({ width: 320, height: 568 });
  await tap(town, '#travel');
  await assertMapFits(town);
});


test('the plain link starts on a title screen without creating a save', { timeout: 25000 }, async t => {
  const page = await pageFor(t, 'Pixel 7', {}, browser, true);
  await page.getByRole('heading', { name: 'Start Menu', exact: true }).waitFor();
  for (const id of ['view','menu','quick-pockets79','close']) assert.equal(await page.locator('#'+id).isVisible(),false,id);
  await tap(page,'#start-saved79');
  await page.getByText('No saved games on this device yet.',{exact:true}).waitFor();
  await tap(page,'#start-back79');await tap(page,'#start-settings79');
  await page.locator('#name-guest79').fill('Captain Kieran');
  await page.getByRole('button',{name:'Save character names'}).tap();
  await tap(page,'#settings-back');
  await page.reload();
  await page.getByRole('heading', { name: 'Start Menu', exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).sort()), ['our-slice-character-names79']);
  await tap(page,'#start-new79');
  await page.getByRole('radio',{name:'Captain Kieran'}).check();
  await page.locator('#new-world-name79').fill('First phone game');
  await Promise.all([page.waitForURL(/world=[a-f0-9]{32}/),page.getByRole('button',{name:'Start Game',exact:true}).tap()]);
  await page.locator('#view').waitFor();
  const id=new URL(page.url()).searchParams.get('world');
  assert.equal((await read(page,'slice-world79:'+id+':'+cafe)).scene,'cafe');
  assert.equal(await read(page,cafe),null);
});

test('the plain link waits before opening an existing game', { timeout: 20000 }, async t => {
  const existing = { scene: 'foreshore', worldClockMs77: 1234 };
  const page = await pageFor(t, 'Pixel 7', { [cafe]: existing }, browser, true);
  await page.getByRole('heading', { name: 'Start Menu', exact:true }).waitFor();
  assert.equal(await page.locator('#view').isVisible(),false);
  await page.reload();
  await page.getByRole('heading', { name: 'Start Menu', exact:true }).waitFor();
  assert.deepEqual(await read(page,cafe),existing);
  await tap(page,'#start-saved79');
  await Promise.all([page.waitForURL(/play=1/),tap(page,'[data-open-world79=""]')]);
  await page.locator('#view').waitFor();
  assert.equal((await read(page,cafe)).scene,'foreshore');
});


test('start menu opens separate saved games and keeps the original progress', { timeout: 30000 }, async t => {
  const legacyChapter = {name:'Existing chapter',date:'2026-12-15T08:30:00Z',data:{}};
  const page = await pageFor(t,'Pixel 7',{[bush]:{player,inventory:{Timber:7}},[slots]:[legacyChapter]});
  await page.addInitScript(() => {
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(label,...args){
      return fill.apply(this,[label,...args]);
    };
  });
  await tap(page,'#menu'); await tap(page,'#menu-start79'); await tap(page,'#start-settings79');
  await page.locator('#name-guest79').fill('Captain Kieran');
  await page.getByRole('button',{name:'Save character names'}).tap();
  await contains(page,'#name-feedback79','Character names saved');
  await tap(page,'#settings-back'); await tap(page,'#start-saved79');
  await page.getByText('Existing chapter',{exact:true}).waitFor();
  await tap(page,'#start-back79'); await tap(page,'#start-new79');
  await page.getByRole('radio',{name:'Captain Kieran'}).check();
  await page.locator('#new-world-name79').fill('Coast holiday');
  await Promise.all([page.waitForURL(/world=[a-f0-9]{32}/),page.getByRole('button',{name:'Start Game',exact:true}).tap()]);
  await page.waitForFunction(()=>document.getElementById('active-character79')?.textContent==='Playing as Captain Kieran');
  const id = new URL(page.url()).searchParams.get('world');
  const old = await read(page,bush);
  assert.equal(old.inventory.Timber,7);
  assert.deepEqual(await read(page,slots),[legacyChapter]);
  const cafeSave = await read(page,'slice-world79:'+id+':'+cafe);
  assert.equal(cafeSave.scene,'cafe');
  await tap(page,'#menu'); await tap(page,'#menu-start79'); await tap(page,'#start-saved79');
  await page.getByText('Coast holiday',{exact:true}).waitFor();
  await Promise.all([page.waitForURL(url=>!url.searchParams.has('world')),tap(page,'[data-open-world79=""]')]);
  assert.equal((await read(page,bush)).inventory.Timber,7);
});


test('the in-game folder keeps all five tabs in one row at 320 px', { timeout: 25000 }, async t => {
  const page=await pageFor(t,'Pixel 7',{[bush]:{player,inventory:{Timber:7}}});
  await page.setViewportSize({width:320,height:568});
  await tap(page,'#menu');
  const tabs=page.getByRole('tablist',{name:'In-game menu'});
  const entries=tabs.getByRole('tab');
  assert.deepEqual(await entries.allTextContents(),['Pockets','Journal','Settings','Save','Actions']);
  const fits=await tabs.evaluate(bar=>{
    const boxes=[...bar.children].map(el=>({x:el.getBoundingClientRect(),fits:el.scrollWidth<=el.clientWidth+1}));
    const frame=bar.getBoundingClientRect();
    return boxes.every(({x,fits},i)=>fits&&x.height>=44&&x.left>=frame.left&&x.right<=frame.right&&Math.abs(x.top-boxes[0].x.top)<=1&&(!i||x.left>=boxes[i-1].x.right));
  });
  assert.equal(fits,true,'the five tabs must be full-size and must not overlap or wrap');
  for(const [label,heading] of [['Journal','Our Slice · Adventure Journal'],['Settings','Settings'],['Save','Save Game'],['Actions','Actions'],['Pockets','Pockets']]){
    await tabs.getByRole('tab',{name:label,exact:true}).tap();
    assert.equal(await tabs.getByRole('tab',{selected:true}).innerText(),label);
    await page.getByRole('tabpanel',{name:label,exact:true}).getByRole('heading',{name:heading,exact:true}).waitFor();
    assert.equal(await page.getByRole('tabpanel').count(),1);
  }
  await tabs.getByRole('tab',{name:'Settings'}).tap();
  await tabs.getByRole('tab',{name:'Settings'}).press('ArrowRight');
  assert.equal(await tabs.getByRole('tab',{selected:true}).innerText(),'Save');
  await tap(page,'#save-now79');await contains(page,'#save-now-status79','Saved on this device');
  await page.evaluate(()=>document.querySelector('#panel').scrollTop=500);
  const top = await tabs.boundingBox(), frame = await page.locator('#panel').boundingBox();
  assert.ok(top&&frame&&top.y>=frame.y&&top.y+top.height<frame.y+110,'folder tabs stay at the top');
  await tap(page,'#close');
  assert.equal(await tabs.isVisible(),false);
});


test('all six seasons show a distinct symbol with in-game time and date', { timeout: 35000 }, async t => {
  const seasons=[
    ['Birak','Warm and drying'],['Bunuru','Hot coast and fishing'],['Djeran','Cool dewy mornings'],
    ['Makuru','Cold and wet'],['Djilba','New growth and blooms'],['Kambarang','Wildflowers and longer dry spells']
  ];
  const shapes=[];
  for(const [i,[name,cue]] of seasons.entries()){
    const elapsed=(i*15+2)*3600000+8*150000;
    const page=await pageFor(t,'Pixel 7',{[cafe]:{scene:'bush',worldClockMs77:elapsed}});
    await page.setViewportSize({width:320,height:500});
    const clock=page.locator('#game-calendar');
    await clock.getByText(name,{exact:true}).waitFor();
    assert.match(await clock.innerText(),/Day 3\/15 · Year 1/);
    assert.match(await clock.locator('time').innerText(),/^08:\d{2}$/);
    const symbol=clock.getByRole('img',{name:cue,exact:true});
    await symbol.waitFor();
    shapes.push(await symbol.innerHTML());
    if(i===0){
      const box=await clock.boundingBox(),stage=await page.locator('#stage').boundingBox();
      assert.ok(box&&stage&&box.y>=stage.y&&box.y+box.height<=stage.y+stage.height&&box.x>=stage.x&&box.x+box.width<=stage.x+stage.width,'the clock stays inside the scene');
      await openPause79(page,'Journal');
      await page.getByText('Season symbols',{exact:true}).tap();
      await page.getByRole('link',{name:'Read the Nyoongar calendar'}).waitFor();
    }
  }
  assert.equal(new Set(shapes).size,6);
});


test('ten round pocket slots curve along the bottom of a small phone', { timeout: 22000 }, async t => {
  const page=await pageFor(t,'Pixel 7',{[bush]:{player,inventory:{Timber:7,Stone:2,Metal:14,Gumnuts:1}}});
  await page.setViewportSize({width:320,height:568});
  const dock=page.getByRole('list',{name:'Pockets'});
  assert.equal(await page.locator('#inventory').isVisible(),false,'do not duplicate the pocket bar with backpack text');
  const geometry=await dock.evaluate(dock=>{
    const frame=dock.getBoundingClientRect();
    const slots=[...dock.querySelectorAll('li')].map(el=>el.getBoundingClientRect());
    const x=slots.map(b=>b.x),y=slots.map(b=>b.y+b.height);
    const within=slots.every(b=>b.x>=frame.x&&b.y>=frame.y&&b.right<=frame.right&&b.bottom<=frame.bottom&&Math.abs(b.width-b.height)<1);
    return {within,curve:y[0]<y[1]&&y[1]<y[4]&&y[4]===y[5]&&y[5]>y[8]&&y[8]>y[9],count:slots.length,row:x.every((v,i)=>!i||v>x[i-1]),bottom:frame.bottom<=document.querySelector('#stage').getBoundingClientRect().bottom&&frame.top>=document.querySelector('#stage').getBoundingClientRect().top&&frame.right<=document.getElementById('axe-tool79').getBoundingClientRect().left};
  });
  assert.deepEqual(geometry,{within:true,curve:true,count:10,row:true,bottom:true});
  assert.equal(await dock.locator('.slot-empty79').count(),6);
  assert.equal(await dock.locator('.slot-empty79:visible').count(),0);
  assert.equal(await dock.locator('.slot-filled79:visible').count(),4);
  await tap(page,'#menu');
  assert.equal(await page.locator('[data-pocket-slot79="5"]').isVisible(),true);
  await tap(page,'#close');
  assert.deepEqual(await dock.locator('.slot-filled79').evaluateAll(nodes=>nodes.map(n=>[n.title,n.querySelector('.slot-count79').textContent])),[['Timber ×7','7'],['Stone ×2','2'],['Metal ×14','14'],['Gumnuts ×1','1']]);
  await tap(page,'#menu');
  await page.getByRole('button',{name:'Move Metal up'}).tap();
  await tap(page,'#close');
  assert.deepEqual(await dock.locator('.slot-filled79').evaluateAll(nodes=>nodes.map(n=>n.title)),['Timber ×7','Metal ×14','Stone ×2','Gumnuts ×1']);
  await page.reload();
  assert.deepEqual(await dock.locator('.slot-filled79').evaluateAll(nodes=>nodes.map(n=>n.title)),['Timber ×7','Metal ×14','Stone ×2','Gumnuts ×1']);
});


test('the pocket file keeps twenty reserve slots off the visible strip', { timeout: 24000 }, async t => {
  const inventory={Timber:7,Stone:2,Metal:501,Gumnuts:7,Carrot:3,Tin:4,Radish:9,Lettuce:6,Bottle:2};
  const page=await pageFor(t,'Pixel 7',{[bush]:{player,inventory}});
  const dock=page.getByRole('list',{name:'Pockets'});
  const titles=()=>dock.locator('.slot-filled79').evaluateAll(nodes=>nodes.map(n=>n.title));
  await dock.waitFor();
  assert.equal(await dock.locator('li:not(.pocket-sr79)').count(),10);
  assert.equal((await titles()).includes('Lettuce ×6'),false);
  await tap(page,'#menu');
  const visible=page.getByRole('region',{name:'Visible pocket slots'});
  const hidden=page.getByRole('region',{name:'Tucked-away pocket slots'});
  assert.equal(await visible.locator('[data-pocket-slot79]').count(),10);
  assert.equal(await hidden.locator('[data-pocket-slot79]').count(),20);
  await hidden.getByRole('button',{name:'Swap with slot 10: Lettuce',exact:true}).tap();
  await contains(page,'#pocket-move-status79','Moved to slot 10');
  assert.equal(await visible.locator('[data-pocket-slot79="10"] strong').innerText(),'Lettuce');
  await visible.getByRole('button',{name:'Tuck away: Timber',exact:true}).tap();
  assert.equal(await visible.locator('[data-pocket-slot79="1"]').innerText(),'1\nEmpty');
  await tap(page,'#close');
  assert.equal((await titles()).includes('Timber ×7'),false);
  assert.equal((await titles()).includes('Lettuce ×6'),true);
  await page.reload();
  await dock.waitFor();
  assert.equal((await titles()).includes('Timber ×7'),false);
  assert.equal((await titles()).includes('Lettuce ×6'),true);
  assert.deepEqual((await read(page,bush)).inventory,inventory);
});

test('pockets accept more than ten stacks and stop at thirty', { timeout: 22000 }, async t => {
  for(const [before,accepted] of [[2800,true],[3000,false]]){
    const page=await pageFor(t,'Pixel 7',{[bush]:{player:{x:690,y:800},inventory:{Stone:before}},[economy]:{toolbelt:{axe:5}}});
    await page.getByRole('button',{name:'Axe',exact:true}).tap();
    const stage=page.locator('#view'),size=await stage.boundingBox();
    await stage.tap({position:{x:size.width*350/640,y:size.height*275/450}});
    await contains(page,'#msg',accepted?'Chopped the log':'Not enough pocket space');
    assert.equal((await read(page,bush)).inventory.Timber??0,accepted?5:0);
    assert.equal((await read(page,economy)).toolbelt.axe,accepted?4:5);
  }
});


test('selecting the axe chops only an in-range log and saves timber and wear once', { timeout: 22000 }, async t => {
  const page=await pageFor(t,'Pixel 7',{[bush]:{player:{x:690,y:800}},[economy]:{toolbelt:{axe:3}}});
  const axe=page.getByRole('button',{name:'Axe',exact:true});
  const stage=page.locator('#view');
  const target=async (x,y)=>{
    const surface=await stage.boundingBox();
    await stage.tap({position:{x:surface.width*x/640,y:surface.height*y/450}});
  };
  await tap(page,'#explore');
  await contains(page,'#msg','Tap the axe icon');
  assert.equal((await read(page,bush)).inventory?.Timber??0,0);
  await axe.tap();
  assert.equal(await axe.getAttribute('aria-pressed'),'true');
  await target(375,115); // Fallen branch, not one of the marked logs.
  await contains(page,'#msg','Nothing choppable there');
  assert.equal((await read(page,economy)).toolbelt.axe,3);
  await target(350,275); // Fallen log at (720, 850) in the bush.
  await contains(page,'#msg','Chopped the log. Timber ×5');
  assert.equal((await read(page,bush)).inventory.Timber,5);
  assert.equal((await read(page,economy)).toolbelt.axe,2);
  await target(350,275);
  await contains(page,'#msg','Nothing choppable there');
  assert.equal((await read(page,bush)).inventory.Timber,5);
  assert.equal((await read(page,economy)).toolbelt.axe,2);
  await axe.tap();
  assert.equal(await axe.getAttribute('aria-pressed'),'false');
  await page.reload();
  await axe.waitFor();
  assert.equal((await read(page,bush)).inventory.Timber,5);
  assert.ok((await read(page,bush)).taken.includes(6));
  assert.equal((await read(page,economy)).toolbelt.axe,2);
});


test('the play screen shows pockets while menus and co-op have their own places', { timeout: 25000 }, async t => {
  const page=await pageFor(t,'Pixel 7',{[bush]:{player,inventory:{Timber:7,Stone:2}}});
  await page.getByRole('list',{name:'Pockets'}).locator('[title="Timber ×7"]').waitFor();
  for(const id of ['travel','backup','journal','camp','storage','build']) assert.equal(await page.locator('#'+id).isVisible(),false);
  assert.equal(await page.getByRole('button',{name:'Multiplayer',exact:true}).count(),0);
  await tap(page,'#menu');
  await page.getByRole('button',{name:'Move Stone up'}).tap();
  assert.deepEqual(await page.locator('#quick-pockets79 .slot-filled79').evaluateAll(nodes=>nodes.map(n=>n.title)),['Stone ×2','Timber ×7']);
  await page.reload();
  assert.deepEqual(await page.locator('#quick-pockets79 .slot-filled79').evaluateAll(nodes=>nodes.map(n=>n.title)),['Stone ×2','Timber ×7']);
  await openPause79(page,'Save');
  await tap(page,'#save-now79');await contains(page,'#save-now-status79','Saved on this device');
  assert.ok(await page.evaluate(()=>Number.isFinite(Date.parse(localStorage.getItem('our-slice-original-last-save79')))));
  await tap(page,'#menu-start79');await tap(page,'#start-together79');
  await page.getByRole('button',{name:'Create room · Tegan'}).waitFor();
});


test('Kieran keeps his own avatar after driving to Fiddlepeen Glen and reopening', { timeout: 45000 }, async t => {
  const page=await pageFor(t,'Pixel 7',{},browser,true);
  await page.addInitScript(()=>{
    const rect=CanvasRenderingContext2D.prototype.fillRect;
    const text=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){
      if(this.fillStyle==='#3d6665'&&x===-9&&y===-35&&w===18&&h===24)window.qaAwayKieran=true;
      if(this.fillStyle==='#8baa9a'&&y>400&&w>60&&h>10)window.qaCabDashboard=true;
      return rect.call(this,x,y,w,h);
    };
    CanvasRenderingContext2D.prototype.fillText=function(label,...args){
      if(typeof label==='string'&&label.includes('Bridge crossing'))window.qaCabBridge=true;
      return text.call(this,label,...args);
    };
  });
  await tap(page,'#start-new79');await page.getByRole('radio',{name:'Kieran',exact:true}).check();
  await page.locator('#new-world-name79').fill('Kieran road check');
  await Promise.all([page.waitForURL(/world=[a-f0-9]{32}/),page.getByRole('button',{name:'Start Game',exact:true}).tap()]);
  const world=new URL(page.url()).searchParams.get('world'), key='slice-world79:'+world+':'+cafe;
  await page.waitForFunction(()=>document.getElementById('active-character79')?.textContent==='Playing as Kieran');
  const view=page.locator('#view'),size=await view.boundingBox();
  await view.tap({position:{x:size.width*95/640,y:size.height*389/450}});
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.scene==='bush',key);
  await tap(page,'#travel');await tap(page,'#roads');
  await page.getByRole('button',{name:'Fiddlepeen Glen',exact:true}).tap();
  const drive=await holdDirection(page,'up');
  try{await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.scene==='northcliffe',key,{timeout:24000});}
  finally{await drive();}
  await page.waitForFunction(()=>document.getElementById('active-character79')?.textContent==='Playing as Kieran'&&window.qaAwayKieran,{},{timeout:2500});
  assert.deepEqual(await page.evaluate(()=>[window.qaCabDashboard,window.qaCabBridge]),[true,true]);
  await page.reload();
  await page.waitForFunction(()=>document.getElementById('active-character79')?.textContent==='Playing as Kieran'&&window.qaAwayKieran,{},{timeout:2500});
  assert.equal((await read(page,key)).scene,'northcliffe');
});


test('a named game resumes the same co-op room without altering the original game', { timeout: 40000 }, async t => {
  const initial = { [cafe]: { scene:'cafe',introArrived:false } };
  const host=await pageFor(t,'Pixel 7',{...initial,[bush]:{player,inventory:{Timber:9}}});
  const guest=await pageFor(t,'iPhone 13',initial);
  await tap(host,'#menu');await tap(host,'#menu-start79');await tap(host,'#start-new79');
  await host.getByRole('radio',{name:'Tegan',exact:true}).check();
  await host.locator('#new-world-name79').fill('Joint rehearsal');
  await Promise.all([host.waitForURL(/world=[a-f0-9]{32}/),host.getByRole('button',{name:'Start Game',exact:true}).tap()]);
  const world=new URL(host.url()).searchParams.get('world');
  for(const p of [host,guest])await playTogether79(p);
  await tap(host,'#create-room');await host.locator('#room-close-panel').waitFor();
  const code=await host.locator('#panel b').innerText();
  await tap(guest,'#join-room');await guest.locator('#join-code').fill(code);await tap(guest,'#connect-room');
  await Promise.all([status(host,'CONNECTED · Tegan'),status(guest,'CONNECTED · Kieran')]);
  const stage=host.locator('#view');const size=await stage.boundingBox();
  await stage.tap({position:{x:size.width*90/640,y:size.height*382/450}});
  await Promise.all([contains(host,'#msg','Aggie: About fucking time.'),contains(guest,'#msg','Aggie: About fucking time.')]);
  assert.equal((await read(host,'slice-world79:'+world+':'+cafe)).scene,'bush');
  assert.equal((await read(host,cafe)).scene,'cafe');
  assert.equal((await read(host,bush)).inventory.Timber,9);
  assert.equal((await read(guest,cafe)).scene,'bush');

  // The actual phone rehearsal uses disposable named games. Reopening the room
  // must also keep the host in that world's storage, not the original save.
  await Promise.all([host.reload(),status(guest,'Waiting for Tegan to return')]);
  assert.equal(new URL(host.url()).searchParams.get('world'),world);
  await host.getByRole('button',{name:'Resume room',exact:true}).tap();
  await host.locator('#resume-inline79').waitFor({state:'hidden'});
  await Promise.all([status(host,'CONNECTED · Tegan'),status(guest,'CONNECTED · Kieran')]);
  assert.ok((await guest.locator('div:has(+ #stage)').innerText()).includes(code),'Guest must recover the original room');
  assert.equal((await read(host,'slice-world79:'+world+':'+cafe)).scene,'bush');
  assert.equal((await read(host,cafe)).scene,'cafe');
  assert.equal((await read(host,bush)).inventory.Timber,9);
  assert.equal((await read(guest,cafe)).scene,'bush');
});


test('a waiting co-op host cannot restore a chapter until explicitly disconnected', { timeout: 30000 }, async t => {
  const snapshot = 'our-slice-pre-restore-v1';
  const page = await pageFor(t, 'Pixel 7', { [economy]: { money: 90 }, [slots]: [chapter] });
  const savedGames = async () => {
    await tap(page, '#menu');
    await tap(page, '#menu-start79');
    await tap(page, '#start-saved79');
  };
  await playTogether79(page);
  await tap(page, '#create-room');
  await tap(page, '#room-close-panel');
  await savedGames();
  page.once('dialog', dialog => dialog.accept());
  await tap(page, '[data-start-chapter79="0"]');
  await contains(page, '[data-world-feedback79]', 'Disconnect multiplayer before restoring a chapter.');
  assert.equal((await read(page, economy)).money, 90);
  assert.equal(await read(page, snapshot), null);
  await tap(page, '#close');
  await playTogether79(page);
  await tap(page, '#leave-room');
  await savedGames();
  page.once('dialog', dialog => dialog.accept());
  await Promise.all([page.waitForEvent('load'), tap(page, '[data-start-chapter79="0"]')]);
  assert.equal((await read(page, economy)).money, 23);
  assert.equal(JSON.parse((await read(page, snapshot)).entries[economy]).money, 90);
});


test('a guest with an unfinished join cannot replace their current progress with a chapter', { timeout: 22000 }, async t => {
  const snapshot = 'our-slice-pre-restore-v1';
  const guest = await pageFor(t, 'iPhone 13', { [economy]: { money: 90 }, [slots]: [chapter] });
  await playTogether79(guest);
  await tap(guest, '#join-room');
  await guest.locator('#join-code').fill('ABC123');
  await guest.evaluate(() => { window.qaStallJoinCount = 2; });
  await tap(guest, '#connect-room');
  await contains(guest, '#room-feedback', 'connecting to Tegan');
  await tap(guest, '#close');
  await tap(guest, '#menu');
  await tap(guest, '#menu-start79');
  await tap(guest, '#start-saved79');
  guest.once('dialog', dialog => dialog.accept());
  await tap(guest, '[data-start-chapter79="0"]');
  await contains(guest, '[data-world-feedback79]', 'Disconnect multiplayer before restoring a chapter.');
  assert.equal((await read(guest, economy)).money, 90);
  assert.equal(await read(guest, snapshot), null);
  await tap(guest, '#close');
  await playTogether79(guest);
  await tap(guest, '#leave-room');
  assert.ok(await guest.evaluate(() => window.qaStalledJoin?.closed));
});

test('two narrow screens retain their own in-scene pockets after resuming the same room', { timeout: 45000 }, async t => {
  const {host,guest,code}=await pair(t,
    {[bush]:{player,inventory:{Timber:3}}},
    {[bush]:{player,inventory:{Stone:2}}});
  await host.setViewportSize({width:320,height:380});
  await guest.setViewportSize({width:375,height:420});
  async function expectHud(page, title) {
    const closeRoom=page.locator('#room-close-panel');
    if (await closeRoom.isVisible()) await closeRoom.tap();
    await page.locator('#panel').waitFor({state:'hidden'});
    const dock=page.getByRole('list',{name:'Pockets'});
    await dock.locator('.slot-filled79:visible').waitFor();
    assert.deepEqual(await dock.locator('.slot-filled79:visible').evaluateAll(nodes=>nodes.map(n=>n.title)),[title]);
    const inside=await page.evaluate(()=>{
      const field=document.querySelector('#view').getBoundingClientRect();
      return ['#quick-pockets79 .slot-filled79','#game-calendar'].map(sel=>{
        const r=document.querySelector(sel).getBoundingClientRect();
        return r.width>0&&r.height>0&&r.left>=field.left-1&&r.right<=field.right+1&&r.top>=field.top-1&&r.bottom<=field.bottom+1;
      });
    });
    assert.deepEqual(inside,[true,true],'filled pocket and calendar must be within the playing picture');
  }
  await Promise.all([expectHud(host,'Timber ×3'),expectHud(guest,'Stone ×2')]);
  await Promise.all([host.reload(),status(guest,'Waiting for Tegan to return')]);
  await playTogether79(host);
  await tap(host,'#resume-host-room');
  await Promise.all([status(host,'CONNECTED · Tegan'),status(guest,'CONNECTED · Kieran')]);
  assert.ok((await guest.locator('div:has(+ #stage)').innerText()).includes(code),'guest returns to the same room');
  await Promise.all([expectHud(host,'Timber ×3'),expectHud(guest,'Stone ×2')]);
});

test('parked HiAce at Fiddlepeen starts a shared drive only after the other player accepts', { timeout: 43000 }, async t => {
  const inGlen = {[cafe]:{scene:'northcliffe',worldClockMs77:1000}};
  const {host,guest}=await pair(t,inGlen,inGlen);
  const oldClose=host.locator('#room-close-panel');
  if(await oldClose.isVisible()) await oldClose.tap();
  const vanView=host.locator('#view');
  const size=await vanView.boundingBox();
  await vanView.tap({position:{x:277/640*size.width,y:189/450*size.height}});
  await host.getByRole('heading',{name:'World map',exact:true}).waitFor();
  await host.getByRole('button',{name:'Our Slice',exact:true}).tap();
  await guest.locator('#accept-shared-trip').waitFor();
  for(const page of [host,guest]) assert.equal((await read(page,cafe)).scene,'northcliffe');
  await tap(guest,'#accept-shared-trip');
  await contains(guest,'#msg','Passenger');
  const drive=await holdDirection(host,'up');
  try {
    await Promise.all([host,guest].map(page=>page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).scene==='bush',cafe,{timeout:19000})));
  } finally {await drive();}
  for(const page of [host,guest]) {
    await page.reload();
    await page.locator('#view').waitFor();
    assert.equal((await read(page,cafe)).scene,'bush','the arrival survives reopening on either device');
  }
});

test('the Resume room shortcut does not appear at the title, in another save, or for an expired room', {timeout:25000}, async t=>{
  const id='a'.repeat(32), other='b'.repeat(32);
  const library=[id,other].map((id,i)=>({id,name:'Rehearsal '+i,role:'host',date:'2026-12-17T10:00:00Z'}));
  const page=await pageFor(t,'Pixel 7',{'our-slice-game-library79':library},browser,true);
  const shortcut=page.locator('#resume-inline79');
  const write=async (id,receipt)=>page.evaluate(({id,receipt})=>{
    const key=(id?'slice-world79:'+id+':':'')+'our-slice-host-resume78';
    sessionStorage.setItem(key,JSON.stringify({...receipt,at:Date.now()-(receipt.age||0)}));
  },{id,receipt});
  await write(null,{code:'QA1234',world:null});
  await page.reload();
  await page.getByRole('button',{name:'New Game',exact:true}).waitFor();
  await shortcut.waitFor({state:'hidden'});
  await write(id,{code:'QA1234',world:id});
  await page.goto(origin+'/index.html?world='+other);
  await page.locator('#view').waitFor();
  await shortcut.waitFor({state:'hidden'});
  await write(other,{code:'QA1234',world:id});
  await page.reload();
  await shortcut.waitFor({state:'hidden'});
  await page.goto(origin+'/index.html?world='+id);
  await shortcut.waitFor({state:'visible'});
  await write(id,{code:'QA1234',world:id,age:31*60*1000});
  await page.reload();
  await shortcut.waitFor({state:'hidden'});
});

test('a replacement tab in the same browser can resume a closed host tab without restoring a backup', {timeout:42000}, async t=>{
  const {host,guest,code}=await pair(t,{[bush]:{player,inventory:{Timber:9}}});
  const context=host.context(),url=host.url();
  await Promise.all([host.close(),status(guest,'Waiting for Tegan to return')]);
  const replacement=await context.newPage();
  replacement.setDefaultTimeout(8000);
  await replacement.goto(url);
  assert.equal(await replacement.evaluate(()=>sessionStorage.getItem('our-slice-host-resume78')),null,'a replacement tab starts with no room receipt in session storage');
  await replacement.getByRole('button',{name:'Resume room',exact:true}).tap();
  await Promise.all([status(replacement,'CONNECTED · Tegan'),status(guest,'CONNECTED · Kieran')]);
  assert.ok((await guest.locator('div:has(+ #stage)').innerText()).includes(code),'guest remains in the original room');
  assert.equal((await read(replacement,bush)).inventory.Timber,9);
});

test('a replacement host tab resumes an interrupted drive and both arrivals stay saved', {timeout:52000}, async t=>{
  const {host,guest,code}=await pair(t,{[bush]:{player,inventory:{Timber:9}}},{[bush]:{player,inventory:{Stone:4}}});
  await tap(host,'#travel');
  await tap(host,'#roads');
  await tap(host,'[data-road="foreshore"]');
  await tap(guest,'#accept-shared-trip');
  await contains(guest,'#msg','Passenger');
  const drive=await holdDirection(host,'up');
  try {
    await host.waitForFunction(()=>window.qaMessages.some(m=>m.type==='travel-progress'&&m.progress>=.3&&m.progress<.8));
  } finally {await drive();}
  const checkpointKey='slice-drive-hint80:original';
  const readCheckpoint=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),checkpointKey);
  await host.waitForFunction(key=>JSON.parse(localStorage.getItem(key))?.progress>=.25,checkpointKey);
  const saved=await readCheckpoint(host);
  assert.equal(saved.room,code);
  assert.equal(saved.world,null);
  assert.equal(saved.from,'bush');
  assert.equal(saved.to,'foreshore');
  assert.equal(await readCheckpoint(guest),null,'passenger does not inherit the host checkpoint');
  const context=host.context(),url=host.url();
  await Promise.all([host.close(),status(guest,'Waiting for Tegan to return')]);
  assert.equal((await read(guest,cafe)).scene,'bush','passenger cannot arrive without the driver');
  const replacement=await context.newPage();
  replacement.setDefaultTimeout(9000);
  await replacement.goto(url);
  await replacement.getByRole('button',{name:'Resume room',exact:true}).tap();
  await Promise.all([status(replacement,'CONNECTED · Tegan'),status(guest,'CONNECTED · Kieran')]);
  assert.ok((await guest.locator('div:has(+ #stage)').innerText()).includes(code));
  const recovered=await replacement.evaluate(()=>window.qaMessages.find(m=>m.type==='travel-progress'&&m.progress>=.25&&m.progress<1));
  assert.ok(recovered,'the replacement driver should send the saved mid-trip progress');
  assert.equal(recovered.id,saved.id,'same accepted drive, not a new trip');
  assert.ok(recovered.progress>=saved.progress,'recovery does not jump back before the latest checkpoint');
  const finish=await holdDirection(replacement,'up');
  try {
    await Promise.all([replacement,guest].map(page=>page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).scene==='foreshore',cafe,{timeout:13000})));
  } finally {await finish();}
  assert.equal(await readCheckpoint(replacement),null,'arrival clears the host checkpoint');
  for(const [page,item,count] of [[replacement,'Timber',9],[guest,'Stone',4]]){
    await page.reload();
    await page.locator('#view').waitFor();
    assert.equal((await read(page,cafe)).scene,'foreshore');
    assert.equal((await read(page,bush)).inventory[item],count);
  }
});


test('a fresh room receipt cannot resume an expired drive checkpoint', {timeout:44000}, async t=>{
  const {host,guest}=await pair(t,{[bush]:{player,inventory:{Timber:9}}});
  const checkpointKey='slice-drive-hint80:original';
  await tap(host,'#travel');
  await tap(host,'#roads');
  await tap(host,'[data-road="foreshore"]');
  await tap(guest,'#accept-shared-trip');
  await contains(guest,'#msg','Passenger');
  const checkpoint=await read(host,checkpointKey);
  assert.ok(checkpoint,'control drive wrote a checkpoint');
  const context=host.context(),url=host.url();
  await Promise.all([host.close(),status(guest,'Waiting for Tegan to return')]);
  const replacement=await context.newPage();
  replacement.setDefaultTimeout(9000);
  await replacement.goto(url);
  await replacement.evaluate(key=>{
    const live=JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key,JSON.stringify({...live,at:Date.now()-31*60*1000}));
  },checkpointKey);
  await replacement.getByRole('button',{name:'Resume room',exact:true}).tap();
  await Promise.all([status(replacement,'CONNECTED · Tegan'),status(guest,'CONNECTED · Kieran')]);
  assert.equal(await read(replacement,checkpointKey),null,'the old drive checkpoint is removed');
  assert.equal(await replacement.locator('#stage').evaluate(el=>el.classList.contains('road-hud79')),false,'the host reopens at the origin, not on the road');
  assert.equal(await replacement.evaluate(id=>window.qaMessages.some(m=>m.type==='travel-progress'&&m.id===id),checkpoint.id),false);
  assert.equal((await read(replacement,cafe)).scene,'bush');
  assert.equal((await read(guest,cafe)).scene,'bush');
  assert.equal((await read(replacement,bush)).inventory.Timber,9);
});


test('named rehearsal saves recover the drive without changing an alternate game or the original', {timeout:60000}, async t=>{
  const hostWorld='c'.repeat(32), guestWorld='d'.repeat(32), other='e'.repeat(32);
  const scoped=(id,key)=>'slice-world79:'+id+':'+key;
  const original={scene:'cafe',worldClockMs77:1234};
  const alternate={scene:'northcliffe',worldClockMs77:5678};
  const library=(id,role)=>({id,name:'Two-phone rehearsal',role,date:'2026-12-18T02:00:00Z'});
  const host=await pageFor(t,'Pixel 7',{
    [cafe]:original,
    'our-slice-game-library79':[library(hostWorld,'host'),{...library(other,'host'),name:'Other game'}],
    [scoped(hostWorld,cafe)]:{scene:'bush'}, [scoped(hostWorld,bush)]:{player,inventory:{Timber:9}},
    [scoped(other,cafe)]:alternate, [scoped(other,bush)]:{player,inventory:{Metal:12}}
  },browser,true);
  const guest=await pageFor(t,'iPhone 13',{
    [cafe]:original,
    'our-slice-game-library79':[library(guestWorld,'guest')],
    [scoped(guestWorld,cafe)]:{scene:'bush'}, [scoped(guestWorld,bush)]:{player,inventory:{Stone:4}}
  },browser,true);
  await Promise.all([host.goto(origin+'/index.html?world='+hostWorld),guest.goto(origin+'/index.html?world='+guestWorld)]);
  await connectPair(host,guest);
  await tap(host,'#travel');
  await tap(host,'#roads');
  await tap(host,'[data-road="foreshore"]');
  await tap(guest,'#accept-shared-trip');
  await contains(guest,'#msg','Passenger');
  const drive=await holdDirection(host,'up');
  try{await host.waitForFunction(()=>window.qaMessages.some(m=>m.type==='travel-progress'&&m.progress>=.3&&m.progress<.8));}
  finally{await drive();}
  const checkpointKey='slice-drive-hint80:'+hostWorld;
  const checkpoint=await read(host,checkpointKey);
  assert.equal(checkpoint?.world,hostWorld);
  assert.equal(await read(host,'slice-drive-hint80:original'),null);
  const context=host.context();
  await Promise.all([host.close(),status(guest,'Waiting for Tegan to return')]);
  const replacement=await context.newPage();
  replacement.setDefaultTimeout(9000);
  await replacement.goto(origin+'/index.html?world='+other);
  await replacement.locator('#view').waitFor();
  assert.equal(await replacement.locator('#resume-inline79').isVisible(),false,'the alternate game cannot resume the rehearsal room');
  assert.equal((await read(replacement,scoped(other,cafe))).scene,alternate.scene);
  assert.equal((await read(replacement,scoped(other,bush))).inventory.Metal,12);
  await replacement.goto(origin+'/index.html?world='+hostWorld);
  await replacement.getByRole('button',{name:'Resume room',exact:true}).tap();
  await Promise.all([status(replacement,'CONNECTED · Tegan'),status(guest,'CONNECTED · Kieran')]);
  await replacement.waitForFunction(id=>window.qaMessages.some(m=>m.type==='travel-progress'&&m.id===id&&m.progress>=.25&&m.progress<1),checkpoint.id);
  const finish=await holdDirection(replacement,'up');
  try{
    await Promise.all([[replacement,hostWorld],[guest,guestWorld]].map(([page,id])=>page.waitForFunction(key=>JSON.parse(localStorage.getItem(key))?.scene==='foreshore',scoped(id,cafe),{timeout:13000})));
  }finally{await finish();}
  for(const [page,id,item,count] of [[replacement,hostWorld,'Timber',9],[guest,guestWorld,'Stone',4]]){
    await page.reload();
    await page.locator('#view').waitFor();
    assert.equal((await read(page,scoped(id,cafe))).scene,'foreshore');
    assert.equal((await read(page,scoped(id,bush))).inventory[item],count);
    assert.deepEqual(await read(page,cafe),original);
  }
  assert.equal((await read(replacement,scoped(other,cafe))).scene,alternate.scene);
  assert.equal((await read(replacement,scoped(other,bush))).inventory.Metal,12);
  assert.equal(await read(replacement,checkpointKey),null);
});


test('portable and complete safety backups do not include active room or either player’s drive receipts', {timeout:45000}, async t=>{
  const {host,guest,code}=await pair(t,{[bush]:{player,inventory:{Timber:9}}},{[bush]:{player,inventory:{Stone:4}}});
  await tap(host,'#travel');
  await tap(host,'#roads');
  await tap(host,'[data-road="foreshore"]');
  await tap(guest,'#accept-shared-trip');
  await contains(guest,'#msg','Passenger');
  const checkpointKey='slice-drive-hint80:original',roomKey='slice-room-hint79:original';
  assert.equal((await read(host,checkpointKey))?.room,code);
  assert.equal((await read(host,roomKey))?.code,code);
  await tap(host,'#backup');
  await host.getByText('Backup files and transfer',{exact:true}).tap();
  const take=async selector=>{
    const download=host.waitForEvent('download');
    await tap(host,selector);
    return JSON.parse(await readFile(await (await download).path(),'utf8'));
  };
  const portable=await take('#export-backup');
  assert.equal(portable.cafe.scene,'bush','an unfinished drive must not export a destination');
  assert.equal(portable.bush.inventory.Timber,9);
  const complete=await take('#export-raw78');
  assert.equal(JSON.parse(complete.entries[bush]).inventory.Timber,9);
  assert.equal(Object.prototype.hasOwnProperty.call(complete.entries,checkpointKey),false);
  assert.equal(Object.prototype.hasOwnProperty.call(complete.entries,roomKey),false);
  for(const exportData of [portable,complete]){
    const serialised=JSON.stringify(exportData);
    assert.equal(serialised.includes(checkpointKey)||serialised.includes(roomKey),false);
    assert.equal(serialised.includes(JSON.stringify(code)),false,'a shared backup must not disclose the live room code');
  }
  assert.equal((await read(host,checkpointKey))?.room,code,'export leaves existing recovery available');
  const passengerKey='slice-passenger-hint80:original';
  const acceptance=await read(guest,passengerKey);
  assert.equal(acceptance?.room,code);
  assert.equal(acceptance?.role,'guest');
  assert.equal(await read(host,passengerKey),null);
  await tap(guest,'#backup');
  await guest.getByText('Backup files and transfer',{exact:true}).tap();
  for(const selector of ['#export-backup','#export-raw78']){
    const download=guest.waitForEvent('download');
    await tap(guest,selector);
    const raw=await readFile(await (await download).path(),'utf8');
    assert.equal(raw.includes(passengerKey)||raw.includes(checkpointKey)||raw.includes(roomKey),false);
    assert.equal(raw.includes(JSON.stringify(code)),false,'passenger backup never includes the room code');
    const parsed=JSON.parse(raw), saved=parsed.entries?JSON.parse(parsed.entries[bush]):parsed.bush;
    assert.equal(saved.inventory.Stone,4);
  }
  assert.deepEqual(await read(guest,passengerKey),acceptance,'backups leave the passenger receipt untouched');
});
