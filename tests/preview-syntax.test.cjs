// Static parse checks for the isolated playable preview.
// Browser behavior is tested separately with Playwright.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'test-7-14.html'), 'utf8');
const inlineScripts = [...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)]
  .filter(match => !/\\bsrc\\s*=/.test(match[1]) && match[2].trim())
  .map(match => match[2]);

test('preview contains executable inline scripts', () => {
  assert.ok(inlineScripts.length > 0, 'expected inline JavaScript');
});

test('every inline preview script parses as JavaScript', () => {
  for (const [index, source] of inlineScripts.entries()) {
    assert.doesNotThrow(() => new vm.Script(source, { filename: 'test-7-14.html:script-' + (index + 1) }));
  }
});
