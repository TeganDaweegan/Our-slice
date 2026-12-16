const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const html = readFileSync(join(__dirname, '../index.html'), 'utf8');
const pocketsKey = 'our-slice-bush-v2';
const transactionsKey = 'our-slice-transactions78';
const pending = { id: 'harvest-request', room: 'room', crop: 'carrot', bedId: 'bed' };
const receipt = { type: 'harvest-result78', id: pending.id, ok: true, crop: 'carrot' };

function sourceBetween(startText, endText) {
 const start = html.indexOf(startText);
 const end = html.indexOf(endText, start);
 assert.ok(start >= 0 && end > start);
 return html.slice(start, end);
}

function startGuest(disk, blockedKey) {
 const context = vm.createContext({
  netRole: 'guest', netRoom: pending.room, restoringChapter: false,
  inventory: {}, discovered: new Set(), awayCamp77: {}, vanReceipts78: new Map(),
  stored: {}, camp: 'none', player: {}, northProgress77: {}, oreDay77: {}, pendingVan78: null,
  pendingSeed78: null, pendingPlant78: null, pendingPurchase78: null, pendingHarvest78: null, pendingSale78: null,
  seedReceipts78: new Map(), plantReceipts78: new Map(), purchaseReceipts78: new Map(),
  harvestReceipts78: new Map(), saleReceipts78: new Map(), econ77: {}, crops78: { carrot: { name: 'Carrot' } },
  localStorage: {
   getItem: key => disk.get(key) ?? null,
   setItem(key, value) {
    if (key === blockedKey) throw Error('storage full');
    disk.set(key, value);
   },
  },
  savedMarks:0, say() {}, hud() {}, markSaved79(){ context.savedMarks++; },
 });
 vm.runInContext([
  sourceBetween('let lastHarvestClaim78=null;', 'let progressSentAt=0;'),
  sourceBetween('function persistTransactions78(', 'function retryTransactions78('),
  sourceBetween('function handleHousehold78(', 'function saveEcon77('),
  'restoreTransactions78();',
 ].join('\n'), context);
 return context;
}

for (const [blockedKey, expectedCount] of [[pocketsKey, 3], [transactionsKey, 4]]) {
 test('guest harvest replays once after a failed write to ' + blockedKey, () => {
  const disk = new Map([
   [pocketsKey, JSON.stringify({ inventory: { Carrot: 3, Timber: 7 } })],
   [transactionsKey, JSON.stringify({ harvest: pending })],
  ]);
  const firstGuest = startGuest(disk, blockedKey);
  firstGuest.handleHousehold78(receipt);
  assert.equal(firstGuest.inventory.Carrot, expectedCount);
  assert.equal(firstGuest.savedMarks,blockedKey===pocketsKey?0:1);
  assert.equal(firstGuest.pendingHarvest78.id, pending.id);
  assert.equal(JSON.parse(disk.get(transactionsKey)).harvest.id, pending.id);

  const reloadedGuest = startGuest(disk);
  reloadedGuest.handleHousehold78(receipt);
  reloadedGuest.handleHousehold78(receipt);
  assert.equal(reloadedGuest.pendingHarvest78, null);
  assert.equal(JSON.parse(disk.get(transactionsKey)).harvest, null);
  assert.deepEqual(JSON.parse(disk.get(pocketsKey)).inventory, { Carrot: 4, Timber: 7 });
 });
}
