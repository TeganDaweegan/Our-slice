const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const html = readFileSync(join(__dirname, '../index.html'), 'utf8');
const start = html.indexOf('function arriveAtIntroHome77(');
const end = html.indexOf('function cafeSaveData(', start);
assert.ok(start > 0 && end > start);
function tab(overrides = {}) {
 const transitions = [], packets = [], messages = [], maps = [];
 let saves = 0;
 const game = vm.createContext({
  scene: 'cafe', introArrived: false, roadTrip: null, restoringChapter: false,
  introArrivalRoom77: '', netRoom: 'ABCD12', netConn: {open: true},
  player: {}, dog: {}, foreshore: {},
  setScene(to) { game.scene = to; transitions.push(to); },
  townWalkingMap77(){ maps.push(game.scene); },
  save() { saves++; }, say(text) { messages.push(text); }, sendShared(packet) { packets.push(packet); },
  ...overrides,
 });
 vm.runInContext(html.slice(start, end), game);
 return { game, transitions, packets, messages, maps, saves: () => saves };
}

test('paired first departure moves both players, saves once each, and does not echo', () => {
 const first = tab(), second = tab();
 first.game.exitCafe();
 assert.deepEqual(first.transitions, ['bush']);
 assert.equal(first.game.introArrivalRoom77, 'ABCD12');
 assert.equal(first.packets.length, 1);
 second.game.handleIntroHome77(first.packets[0]);
 second.game.handleIntroHome77(first.packets[0]);
 assert.deepEqual(second.transitions, ['bush']);
 assert.equal(second.packets.length, 0);
 assert.equal(second.saves(), 1);
 assert.ok(second.messages[0].startsWith('Aggie:'));
 assert.equal(second.game.introArrived, true);
});

test('replayed intro never moves an existing save, an independent traveller, or a restoring player', () => {
 for (const overrides of [{ introArrived: true }, { scene: 'airport' }, { restoringChapter: true }, { roadTrip: {} }]) {
  const t = tab(overrides);
  assert.equal(t.game.handleIntroHome77({ type: 'intro-home77' }), true);
  assert.deepEqual(t.transitions, []);
 }
});

test('solo first arrival is unchanged and a later café exit still goes to the foreshore', () => {
 const t = tab({ netConn: null });
 t.game.exitCafe();
 t.game.scene = 'cafe';
 t.game.exitCafe();
 assert.deepEqual(t.transitions, ['bush', 'foreshore']);
 assert.deepEqual(t.maps, ['foreshore']);
 assert.deepEqual(t.game.foreshore, {x:225,y:320});
 assert.equal(t.packets.length, 0);
 assert.equal(t.saves(), 1);
});
