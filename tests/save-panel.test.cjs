const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'test-7-14.html'), 'utf8');
const start = html.indexOf('function backupPanel(){');
const end = html.indexOf('\nfunction ', start + 1);
assert.ok(start >= 0, 'save panel exists');
const source = html.slice(start, end < 0 ? undefined : end);

test('locate action is gated by active buildings, not deleted records', () => {
  assert.match(source, /const activeBuilds=buildObjects\.filter\(o=>!o\.deleted\)/);
  assert.match(source, /\$\{activeBuilds\.length\?'<button id="locate-build77">/);
  assert.doesNotMatch(source, /\$\{buildObjects\.length\?'<button id="locate-build77">/);
});

test('chapter previews count active building objects only', () => {
  assert.match(source, /a\.data\.build\.filter\(o=>o&&!o\.deleted\)\.length\+' active building objects'/);
});

test('building menu provides an explicit full-backup reminder', () => {
  const start = html.indexOf('function buildMenu(){');
  const end = html.indexOf('\nfunction ', start + 1);
  assert.ok(start >= 0, 'build menu exists');
  const menu = html.slice(start, end < 0 ? undefined : end);
  assert.match(menu, /Save Game → Export ALL chapters and building history before major changes/);
});

test('complete recovery archives are clearly distinguished from importable chapter backups', () => {
  assert.match(source, /complete recovery archive preserves every chapter and building history/);
  assert.match(source, /cannot be imported with the chapter importer below/);
  assert.match(source, /data&&data\.format==='our-slice-raw-recovery'/);
  assert.match(source, /Nothing has been changed\. Use a chapter backup/);
});

test('chapter importer validates backup format before asking to replace progress', () => {
  const invalidCheck = source.indexOf("data.format!=='our-slice-backup'");
  const confirmIndex = source.indexOf("if(!confirm('Bring back this backup?");
  assert.ok(invalidCheck >= 0, 'importer rejects incompatible backup formats');
  assert.ok(confirmIndex > invalidCheck, 'validation precedes destructive confirmation');
  assert.match(source, /This is not a compatible chapter backup\. Nothing has been changed/);
});

test('restore rejects malformed building and economy sections before setting restore state', () => {
  const start = html.indexOf('function restoreSave(data){');
  const end = html.indexOf('\nfunction backupPanel()', start);
  assert.ok(start >= 0 && end > start);
  const restore = html.slice(start, end);
  assert.match(restore, /'build' in data&&\(!Array\.isArray\(data\.build\)/);
  assert.match(restore, /'economy77' in data&&/);
  assert.ok(restore.indexOf("throw Error('Invalid save:") < restore.indexOf('restoringChapter77=true'));
});

test('legacy chapter without building snapshot cannot erase active buildings', () => {
  const start = html.indexOf('function restoreSave(data){');
  const end = html.indexOf('\nfunction backupPanel()', start);
  const restore = html.slice(start, end);
  assert.match(restore, /existingBuild\.some\(o=>!o\.deleted\)&&!Array\.isArray\(data\.build\)/);
  assert.match(restore, /This older chapter has no building snapshot\. Your existing buildings were not changed/);
  assert.ok(restore.indexOf('This older chapter has no building snapshot') < restore.indexOf("testStorage.setItem('our-slice-pre-restore-77'"));
});

test('restore refuses to overwrite malformed current building data', () => {
  const start = html.indexOf('function restoreSave(data){');
  const end = html.indexOf('\nfunction backupPanel()', start);
  const restore = html.slice(start, end);
  assert.match(restore, /try\{existingBuild=JSON\.parse\(testStorage\.getItem\(BUILD_KEY\)\|\|'\[\]'\)\}/);
  assert.match(restore, /if\(!Array\.isArray\(existingBuild\)\|\|existingBuild\.some/);
  assert.match(restore, /Current building data could not be read\. No progress was changed/);
  assert.ok(restore.indexOf('Current building data could not be read') < restore.indexOf("testStorage.setItem('our-slice-pre-restore-77'"));
});

test('legacy chapter without a building snapshot preserves stored buildings and undo history', () => {
  const start = html.indexOf('function restoreSave(data){');
  const end = html.indexOf('\nfunction backupPanel()', start);
  const restore = html.slice(start, end);
  assert.match(restore, /if\(Array\.isArray\(data\.build\)\)\{testStorage\.setItem\(BUILD_KEY,JSON\.stringify\(data\.build\)\)/);
  assert.doesNotMatch(restore, /testStorage\.setItem\(BUILD_KEY,JSON\.stringify\(Array\.isArray\(data\.build\)\?data\.build:\[\]\)\)/);
  const block = restore.slice(restore.indexOf('if(Array.isArray(data.build)){'), restore.indexOf(';if(data.economy77)'));
  assert.match(block, /testStorage\.setItem\('our-slice-build-history-v1'/);
});

test('restore validates individual building records in both incoming and current data', () => {
  const start = html.indexOf('function restoreSave(data){');
  const end = html.indexOf('\nfunction backupPanel()', start);
  const restore = html.slice(start, end);
  assert.match(restore, /data\.build\.some\(o=>!o\|\|typeof o!=='object'\|\|Array\.isArray\(o\)\)/);
  assert.match(restore, /existingBuild\.some\(o=>!o\|\|typeof o!=='object'\|\|Array\.isArray\(o\)\)/);
  assert.ok(restore.indexOf('data.build.some(o=>!o') < restore.indexOf('restoringChapter77=true'));
  assert.ok(restore.indexOf('existingBuild.some(o=>!o') < restore.indexOf("testStorage.setItem('our-slice-pre-restore-77'"));
});

test('malformed imported undo history is rejected rather than silently replaced', () => {
  const start = html.indexOf('function restoreSave(data){');
  const end = html.indexOf('\nfunction backupPanel()', start);
  const restore = html.slice(start, end);
  assert.match(restore, /'buildHistory' in data&&/);
  assert.match(restore, /!Array\.isArray\(data\.buildHistory\.undo\)/);
  assert.match(restore, /!Array\.isArray\(data\.buildHistory\.redo\)/);
  assert.ok(restore.indexOf("'buildHistory' in data") < restore.indexOf('restoringChapter77=true'));
  assert.match(restore, /JSON\.stringify\(data\.buildHistory\|\|\{undo:\[\],redo:\[\]\}\)/);
});

test('chapter load displays the actual restore failure reason',()=>{
  assert.match(source, /Could not open this chapter: /);
  assert.match(source, /e&&e\.message\?e\.message:'unknown restore error'/);
});

test('chapter deletion reports storage errors instead of silently failing',()=>{
  const deletion=source.slice(source.indexOf("panel.querySelectorAll('[data-delete]')"),source.indexOf("document.getElementById('export-backup')"));
  assert.match(deletion, /try\{testStorage\.setItem\(SLOT_KEY,JSON\.stringify\(a\)\)/);
  assert.match(deletion, /catch\(e\)\{say\('Could not delete this chapter/);
});
