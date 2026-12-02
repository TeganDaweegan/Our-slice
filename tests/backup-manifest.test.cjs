// Run: node --test tests/backup-manifest.test.cjs
// Isolated contract tests for the manifest expression embedded in test-7-14.html.
// These do not replace end-to-end browser testing.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'test-7-14.html'), 'utf8');
const start = html.indexOf('const parseExportArray=key=>');
const end = html.indexOf('const blob=new Blob(', start);
assert.ok(start >= 0 && end > start, 'backup manifest source is present');
const manifestSource = html.slice(start, end);
const prefix = 'our-slice-preview-7-7::';

function getManifest(entries) {
  // Convert the VM result into host-realm objects before strict assertions.
  const result = vm.runInNewContext(
    'const entries = input; ' + manifestSource + '\nJSON.stringify(manifest)',
    { input: entries }, { timeout: 1000 }
  );
  return JSON.parse(result);
}

test('missing build and chapter keys are flagged rather than treated as empty', () => {
  const result = getManifest({});
  assert.equal(result.hasBuild, false);
  assert.equal(result.hasChapters, false);
  assert.equal(result.activeBuildCount, null);
  assert.equal(result.chapterCount, null);
  assert.deepEqual(result.unreadableSections, ['our-slice-build-v1', 'our-slice-save-slots-v1']);
});

test('valid empty arrays are not flagged as unreadable', () => {
  const result = getManifest({
    [prefix + 'our-slice-build-v1']: '[]',
    [prefix + 'our-slice-save-slots-v1']: '[]'
  });
  assert.equal(result.activeBuildCount, 0);
  assert.equal(result.chapterCount, 0);
  assert.deepEqual(result.unreadableSections, []);
});

test('counts only active buildings and existing chapter slots', () => {
  const result = getManifest({
    [prefix + 'our-slice-build-v1']: JSON.stringify([{id:1},{id:2,deleted:true},{id:3}]),
    [prefix + 'our-slice-save-slots-v1']: JSON.stringify([{name:'First'},{name:'Second'}])
  });
  assert.equal(result.hasBuild, true);
  assert.equal(result.activeBuildCount, 2);
  assert.equal(result.hasChapters, true);
  assert.equal(result.chapterCount, 2);
  assert.equal(result.keyCount, 2);
});

test('invalid JSON and non-array data are flagged without changing entries', () => {
  const entries = {
    [prefix + 'our-slice-build-v1']: '{bad',
    [prefix + 'our-slice-save-slots-v1']: '{}'
  };
  const original = JSON.stringify(entries);
  const result = getManifest(entries);
  assert.deepEqual(result.unreadableSections, ['our-slice-build-v1', 'our-slice-save-slots-v1']);
  assert.equal(JSON.stringify(entries), original);
});

test('deleted-only building records do not count as active buildings', () => {
  const result = getManifest({
    [prefix + 'our-slice-build-v1']: JSON.stringify([{id:1,deleted:true},{id:2,deleted:true}]),
    [prefix + 'our-slice-save-slots-v1']: '[]'
  });
  assert.equal(result.hasBuild, false);
  assert.equal(result.activeBuildCount, 0);
  assert.equal(result.hasChapters, false);
  assert.deepEqual(result.unreadableSections, []);
});

test('null and whitespace-only saved sections are not mistaken for valid empty arrays', () => {
  const result = getManifest({
    [prefix + 'our-slice-build-v1']: 'null',
    [prefix + 'our-slice-save-slots-v1']: '  '
  });
  assert.equal(result.activeBuildCount, null);
  assert.equal(result.chapterCount, null);
  assert.deepEqual(result.unreadableSections, ['our-slice-build-v1', 'our-slice-save-slots-v1']);
});
