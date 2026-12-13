const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const html = readFileSync(join(__dirname, '../index.html'), 'utf8');

test('an edit, undo and redo advance the current synced object timestamp', () => {
 const chair = { id: 'chair', kind: 'chair', x: 870, y: 690, rotation: 0, at: 800 };
 const context = vm.createContext({
  buildObjects: [chair], Date: { now: () => 800 },
  localStorage: { getItem: () => null, setItem() {} },
  validBuild: () => true, saveBuild() {}, sendBuildSync() {}, say() {},
 });
 const start = html.indexOf('function handleBuildMessage(');
 const end = html.indexOf('let freeFurniture78=', start);
 assert.ok(start >= 0 && end > start);
 vm.runInContext(html.slice(start, end), context);

 context.handleBuildMessage({ type: 'build-sync', objects: [{ ...chair, rotation: 90, at: 1200 }] });
 const before = context.buildObjects[0];
 context.recordBuildChange(before, { ...before, rotation: 180 });
 assert.equal(context.buildObjects[0].rotation, 180);
 assert.equal(context.buildObjects[0].at, 1201);

 context.handleBuildMessage({ type: 'build-sync', objects: [{ ...chair, rotation: 180, at: 1300 }] });
 context.undoBuild();
 assert.equal(context.buildObjects[0].rotation, 90);
 assert.equal(context.buildObjects[0].at, 1301);
 context.undoBuild(true);
 assert.equal(context.buildObjects[0].rotation, 180);
 assert.equal(context.buildObjects[0].at, 1302);
});
