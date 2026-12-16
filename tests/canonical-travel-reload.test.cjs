const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const html = readFileSync(join(__dirname, '../index.html'), 'utf8');
const begin = html.indexOf('const TRAVEL_SESSION_KEY77=');
const end = html.indexOf('function showRoadExit(', begin);
assert.ok(begin > 0 && end > begin);

function tab(store = new Map(), settings = {}) {
  const sent = [], buttons = {}, arrivals = [], cleared = [];
  const keys = { up: true, down: false, left: false, right: false };
  const game = vm.createContext({
    netRoom: 'ABC234', netRole: 'guest', scene: 'bush', roadTrip: null, sharedTrip: null,
    travelArrival: null, restoringChapter: false, tripFrom: null, vanDrive: { active: false },
    foreshore: {}, player: {}, panel: { style: {} }, performance: { now: () => 0 },
    sessionStorage: {
      getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value),
      removeItem: key => store.delete(key),
    },
    keys,
    document: {
      getElementById: id => buttons[id] ||= {},
      querySelectorAll: selector => selector === '.dpad .pressed' ? [{classList:{remove: name => cleared.push(name)}}] : [],
    },
    open() {}, say() {}, cancelTouchMovement() {}, applyUiSettings() {}, destinationName77: x => x,
    sendShared: message => sent.push(message),
    setScene: dest => { game.scene = dest; arrivals.push(dest); },
    ...settings,
  });
  vm.runInContext(html.slice(begin, end), game);
  return { game, sent, buttons, arrivals, keys, cleared };
}

const invite = { id: 123, type: 'travel-invite', from: 'bush', to: 'foreshore' };
const progress = { ...invite, type: 'travel-progress', lane: 0.5, progress: 0.4 };
function accept(passenger, request = invite) {
  passenger.game.handleTravelMessage(request);
  passenger.buttons['accept-shared-trip'].onclick();
}
test('accepted passenger resumes from authoritative progress without a departure packet, including after reload', () => {
  const storage = new Map();
  const first = tab(storage);
  accept(first);
  first.game.handleTravelMessage(progress);
  assert.equal(first.game.roadTrip.progress, 0.4);
  assert.equal(first.game.roadTrip.passenger, true);
  const reloaded = tab(storage);
  reloaded.game.resyncTravel();
  assert.equal(reloaded.sent.at(-1).type, 'travel-accept');
  reloaded.game.handleTravelMessage({ ...progress, progress: 0.8 });
  assert.equal(reloaded.game.roadTrip.progress, 0.8);
  assert.equal(reloaded.game.roadTrip.lane, 0.5);
  reloaded.game.handleTravelMessage({ ...progress, progress: 1 });
  assert.deepEqual(reloaded.arrivals, ['foreshore']);
  assert.equal(reloaded.sent.at(-1).type, 'travel-arrived');
});

test('arrival replay after passenger reload acknowledges without teleporting twice', () => {
  const storage = new Map();
  const first = tab(storage);
  accept(first);
  first.game.handleTravelMessage({ ...progress, progress: 1 });
  assert.deepEqual(first.arrivals, ['foreshore']);
  const reloaded = tab(storage, { scene: 'cafe' });
  reloaded.game.handleTravelMessage({ ...progress, progress: 1 });
  assert.deepEqual(reloaded.arrivals, []);
  assert.equal(reloaded.game.scene, 'cafe');
  assert.equal(reloaded.sent.at(-1).type, 'travel-arrived');
});

test('an unaccepted, mismatched, moved-away, or different-room snapshot cannot start a passenger trip', () => {
  const store = new Map();
  const first = tab(store);
  first.game.handleTravelMessage(invite);
  first.game.handleTravelMessage(progress);
  assert.equal(first.game.roadTrip, null);
  first.buttons['accept-shared-trip'].onclick();
  for (const [override, packet] of [
    [{}, { ...progress, to: 'airport' }], [{}, { ...progress, id: 999 }],
    [{}, { ...progress, progress: Infinity }], [{}, { ...progress, from: 'northcliffe' }],
    [{ netRoom: 'OTHER1' }, progress], [{ netRole: 'host' }, progress],
    [{ scene: 'cafe' }, progress], [{ restoringChapter: true }, progress],
  ]) {
    const other = tab(store, override);
    other.game.handleTravelMessage(packet);
    assert.equal(other.game.roadTrip, null);
  }
});

test('a reconnected driver resends route and progress, then resends arrival until confirmed', () => {
  const driver = tab(new Map(), {
    netRole: 'host',
    sharedTrip: { ...invite, initiator: true, expires: Date.now() + 60000 },
  });
  driver.game.handleTravelMessage({ type: 'travel-accept', id: invite.id });
  assert.equal(driver.sent.at(-2).type, 'travel-go');
  assert.equal(driver.game.roadTrip.passenger, false);
  driver.game.roadTrip.progress = 0.5;
  driver.game.resyncTravel();
  assert.equal(driver.sent.at(-1).progress, 0.5);
  assert.equal(driver.sent.at(-1).from, 'bush');
  assert.equal(driver.sent.at(-1).to, 'foreshore');
  driver.game.finishRoadTrip();
  assert.deepEqual(driver.keys, { up: false, down: false, left: false, right: false });
  assert.deepEqual(driver.cleared, ['pressed']);
  driver.game.resyncTravel();
  assert.equal(driver.sent.at(-1).progress, 1);
  driver.game.handleTravelMessage({ type: 'travel-arrived', id: invite.id });
  const count = driver.sent.length;
  driver.game.resyncTravel();
  assert.equal(driver.sent.length, count);
});
