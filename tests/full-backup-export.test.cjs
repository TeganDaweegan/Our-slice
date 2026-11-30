// Isolated export contract tests; run with node --test tests/full-backup-export.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'test-7-14.html'), 'utf8');
const start = html.indexOf('function exportAllProgress78(){');
const end = html.indexOf('\nfunction restoreSave(', start);
assert.ok(start !== -1 && end > start, 'full recovery export function exists');
const source = html.slice(start, end);
const prefix = 'our-slice-preview-7-7::';

function runExport(values) {
  const original = new Map(Object.entries(values));
  let blob;
  let downloaded;
  const element = { click() { downloaded = { href: this.href, download: this.download }; }, remove() {} };
  const context = {
    testStorage: { getItem(key) { return original.has(key) ? original.get(key) : null; } },
    Blob: class { constructor(parts, options) { blob = { parts, options }; } },
    URL: { createObjectURL() { return 'blob:synthetic'; }, revokeObjectURL() {} },
    document: { createElement() { return element; }, body: { appendChild() {} } },
    setTimeout() {}
  };
  vm.runInNewContext(source + '\nexportAllProgress78()', context, { timeout: 1000 });
  assert.ok(blob && downloaded, 'export triggers a download');
  return { data: JSON.parse(blob.parts.join('')), downloaded, original };
}

test('exports chapters, economy, buildings, history and restore diagnostics without mutation', () => {
  const values = {
    'our-slice-build-v1': '[{"id":"room-1"}]',
    'our-slice-build-history-v1': '{"undo":[1],"redo":[]}',
    'our-slice-save-slots-v1': '[{"name":"Chapter 1"}]',
    'our-slice-economy-77': '{"money":754}',
    'our-slice-pre-restore-77': '{"date":"example"}',
    'our-slice-restore-report-77': '{"expectedBuild":1}',
    'our-slice-bush-v2': '{"x":4}'
  };
  const result = runExport(values);
  assert.equal(result.data.format, 'our-slice-raw-recovery');
  for (const [key, value] of Object.entries(values)) {
    assert.equal(result.data.entries[prefix + key], value);
    assert.equal(result.original.get(key), value);
  }
  assert.equal(result.data.manifest.keyCount, Object.keys(values).length);
  assert.equal(result.data.manifest.activeBuildCount, 1);
  assert.equal(result.data.manifest.chapterCount, 1);
  assert.match(result.downloaded.download, /^our-slice-complete-safety-backup-\d{4}-\d{2}-\d{2}\.json$/);
});

test('does not fabricate missing sections or overwrite existing storage', () => {
  const result = runExport({});
  assert.deepEqual(Object.keys(result.data.entries), []);
  assert.equal(result.data.manifest.activeBuildCount, null);
  assert.equal(result.data.manifest.chapterCount, null);
  assert.deepEqual(result.data.manifest.unreadableSections, ['our-slice-build-v1', 'our-slice-save-slots-v1']);
  assert.equal(result.original.size, 0);
});

test('preserves deleted object history while reporting only active buildings', () => {
  const objects = [{id:'room-a',deleted:true},{id:'chair-b',deleted:false}];
  const result = runExport({
    'our-slice-build-v1': JSON.stringify(objects),
    'our-slice-save-slots-v1': '[]'
  });
  assert.deepEqual(JSON.parse(result.data.entries[prefix + 'our-slice-build-v1']), objects);
  assert.equal(result.data.manifest.activeBuildCount, 1);
  assert.equal(result.data.manifest.chapterCount, 0);
});

test('exports damaged sections unchanged and flags them in the manifest', () => {
  const result = runExport({
    'our-slice-build-v1': '{truncated',
    'our-slice-save-slots-v1': 'null',
    'our-slice-economy-77': '{"money":754}'
  });
  assert.equal(result.data.entries[prefix + 'our-slice-build-v1'], '{truncated');
  assert.equal(result.data.entries[prefix + 'our-slice-save-slots-v1'], 'null');
  assert.equal(result.data.entries[prefix + 'our-slice-economy-77'], '{"money":754}');
  assert.equal(result.data.manifest.activeBuildCount, null);
  assert.equal(result.data.manifest.chapterCount, null);
  assert.deepEqual(result.data.manifest.unreadableSections, ['our-slice-build-v1','our-slice-save-slots-v1']);
});
