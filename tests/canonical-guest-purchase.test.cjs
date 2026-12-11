const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const html = readFileSync(join(__dirname, '../index.html'), 'utf8');
const economyKey = 'our-slice-economy-77';
const transactionsKey = 'our-slice-transactions78';
const request = { id: 'purchase-request', room: 'room', kind: 'panel', item: 'wall' };
const receipt = { type: 'purchase-result78', id: request.id, ok: true };

function sourceBetween(startText, endText) {
 const start = html.indexOf(startText);
 const end = html.indexOf(endText, start);
 assert.ok(start >= 0 && end > start);
 return html.slice(start, end);
}

function startGuest(disk, blockedKey) {
 const sent = [];
 const context = vm.createContext({
  netRole: 'guest', netRoom: request.room, netConn: { open: true, send: data => sent.push(data) },
  localStorage: {
   getItem: key => disk.get(key) ?? null,
   setItem(key, value) {
    if (key === blockedKey) throw Error('storage full');
    disk.set(key, value);
   },
  },
  panel: { style: { display: 'none' } }, say() {},
 });
 vm.runInContext([
  sourceBetween('const ECON77_KEY=', 'function retryTransactions78('),
  sourceBetween('function handleHousehold78(', 'function saveEcon77('),
  sourceBetween('function saveEcon77(', '\nfunction '),
  sourceBetween('function requestPurchase78(', '\nfunction '),
  'restoreTransactions78();',
 ].join('\n'), context);
 return { context, sent, pending: () => vm.runInContext('pendingPurchase78', context) };
}

test('guest panel purchase waits for its request to save', () => {
 const disk = new Map();
 const guest = startGuest(disk, transactionsKey);
 guest.context.requestPurchase78('panel', 'wall');
 assert.deepEqual(guest.sent, []);
 assert.equal(guest.pending(), null);
});

for (const [blockedKey, expectedCount] of [[economyKey, 2], [transactionsKey, 3]]) {
 test('guest panel purchase replays once after a failed write to ' + blockedKey, () => {
  const disk = new Map([
   [economyKey, JSON.stringify({ money: 5, panels: { wall: 2 } })],
   [transactionsKey, JSON.stringify({ purchase: request })],
  ]);
  const firstGuest = startGuest(disk, blockedKey);
  firstGuest.context.handleHousehold78(receipt);
  assert.equal(firstGuest.pending().id, request.id);
  assert.equal(vm.runInContext('econ77.panels.wall', firstGuest.context), expectedCount);
  assert.equal(JSON.parse(disk.get(economyKey)).panels.wall, expectedCount);
  assert.equal(JSON.parse(disk.get(transactionsKey)).purchase.id, request.id);

  const reloadedGuest = startGuest(disk);
  reloadedGuest.context.handleHousehold78(receipt);
  reloadedGuest.context.handleHousehold78(receipt);
  assert.equal(reloadedGuest.pending(), null);
  assert.equal(JSON.parse(disk.get(transactionsKey)).purchase, null);
  assert.equal(JSON.parse(disk.get(economyKey)).panels.wall, 3);
  assert.equal(JSON.parse(disk.get(economyKey)).money, 5);
 });
}
