const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const html = readFileSync(join(__dirname, '../index.html'), 'utf8');
const start = html.indexOf('function roadFootprint77(');
const end = html.indexOf('function gameCalendar(', start);
const snapshot = html.slice(html.indexOf('function travelSnapshot77('), html.indexOf('function resyncTravel('));
assert.ok(start >= 0 && end > start);

function roadFrame({ width = 640, height = 450, bridge = true, lane = 0, passenger = false, connected = true, keys = {} } = {}) {
 const labels = [];
 const footprint = [];
 let transform = { x: 0, y: 0, scale: 1 };
 const ctx = {
  fillRect(x, y, w, h) {
   if (this.fillStyle === '#b9bebc') record(x, y, w, h);
  },
  fillText(text) { labels.push(text); },
  save() {},
  restore() { transform = { x: 0, y: 0, scale: 1 }; },
  translate(x, y) {
   transform.x += transform.scale * x;
   transform.y += transform.scale * y;
  },
  scale(x) { transform.scale *= x; },
 };
 function record(x, y, w, h) {
  const { x: tx, y: ty, scale } = transform;
  footprint.push({ left: tx + x * scale, right: tx + (x + w) * scale,
   top: ty + y * scale, bottom: ty + (y + h) * scale });
 }
 const roadTrip = { from: 'bush', to: 'dwellingup', route: [{ from: 'bush', to: 'dwellingup', length: 3, bridge }],
  id: 1, duration: 6600, progress: 0.5, lane, lastFrame: 0, lastSync: 0, passenger };
 const packets = [];
 const game = vm.createContext({ canvas: { width, height }, ctx, roadTrip, keys, panel: { style: { display: 'none' } },
  document: { hidden: false }, netConn: { open: connected }, sendShared: packet => packets.push(packet),
  destinationName77: id => id, tree() {}, ellipse(x, y, rx, ry) { record(x - rx, y - ry, rx * 2, ry * 2); },
  finishRoadTrip() { assert.fail('Trip ended in mid-route'); },
 });
 vm.runInContext(snapshot + html.slice(start, end), game);
 return { draw: time => game.drawRoadTrip(time), footprint, labels, packets, roadTrip };
}

test('rendered van body and wheels stay within road and bridge deck at both lane limits', () => {
 for (const [width, height] of [[320, 225], [390, 275], [640, 450]]) {
  for (const bridge of [false, true]) {
   for (const lane of [-1, 1]) {
    const frame = roadFrame({ width, height, bridge, lane });
    frame.draw(16);
    const top = height * 0.58 + (bridge ? 8 : 0);
    const bottom = height - (bridge ? 9 : 0);
    assert.equal(frame.footprint.length, 3);
    assert.equal(frame.labels.some(text => text.includes('Bridge crossing')), bridge);
    for (const part of frame.footprint) {
     assert.ok(part.top >= top - 1e-8 && part.bottom <= bottom + 1e-8);
     assert.ok(part.left >= 0 && part.right <= width);
    }
   }
  }
 }
});

test('driver stays in lane, passenger steering is ignored and a disconnected driver pauses', () => {
 const driver = roadFrame({ lane: 0.99, keys: { up: true, right: true } });
 driver.draw(120);
 assert.equal(driver.roadTrip.lane, 1);
 assert.ok(driver.roadTrip.progress > 0.5);
 assert.equal(driver.packets[0].lane, 1);
 for (const options of [{ passenger: true }, { connected: false }]) {
  const frame = roadFrame({ ...options, lane: 0.25, keys: { up: true, left: true } });
  frame.draw(120);
  assert.equal(frame.roadTrip.lane, 0.25);
  assert.equal(frame.roadTrip.progress, 0.5);
  assert.equal(frame.packets.length, 0);
 }
});
