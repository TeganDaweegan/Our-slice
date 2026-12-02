// Read-only migration preflight. Never writes either storage namespace.
'use strict';
const assert = require('node:assert/strict');
const PREFIX = 'our-slice-preview-7-7::';
const KEYS = ['our-slice-bush-v2','our-slice-cafe-v1','our-slice-foreshore-v1','our-slice-build-v1','our-slice-build-history-v1','our-slice-economy-77','our-slice-save-slots-v1','our-slice-pre-restore-77','our-slice-restore-report-77'];
function preflight(entries, target) {
  const issues = [], candidates = {};
  for (const key of KEYS) {
    const raw = entries[PREFIX + key];
    if (raw === undefined) continue;
    if (typeof raw !== 'string') { issues.push(key + ': expected raw string'); continue; }
    let value;
    try { value = JSON.parse(raw); } catch { issues.push(key + ': invalid JSON'); continue; }
    if (key === 'our-slice-build-v1' || key === 'our-slice-save-slots-v1') {
      if (!Array.isArray(value)) { issues.push(key + ': expected array'); continue; }
      if (value.length > (key === 'our-slice-build-v1' ? 40 : 12))
        issues.push(key + ': exceeds current main retention limit');
    }
    if (Object.hasOwn(target,key) && target[key] !== raw)
      issues.push(key + ': destination differs; explicit reconciliation required');
    candidates[key] = raw;
  }
  for (const key of Object.keys(entries))
    if (key.startsWith(PREFIX) && !KEYS.includes(key.slice(PREFIX.length)))
      issues.push(key + ': unknown preview section');
  if (!Object.keys(candidates).length) issues.push('No recognised preview sections');
  return { candidates, issues, safeToConsider: issues.length === 0 };
}
const build = 'our-slice-build-v1', slots = 'our-slice-save-slots-v1';
const raw = JSON.stringify([{id:'chair'}]);
const source = Object.freeze({[PREFIX+build]:raw});
assert.deepEqual(preflight(source,Object.freeze({})),{candidates:{[build]:raw},issues:[],safeToConsider:true});
assert.equal(preflight(source,{[build]:'[]'}).safeToConsider,false);
assert.equal(preflight(source,{[build]:raw}).safeToConsider,true);
assert.equal(preflight({[PREFIX+build]:'bad'},{}).safeToConsider,false);
assert.equal(preflight({[PREFIX+build]:'{}'},{}).safeToConsider,false);
assert.equal(preflight({[PREFIX+build]:JSON.stringify(Array(41).fill({}))},{}).safeToConsider,false);
assert.equal(preflight({[PREFIX+slots]:JSON.stringify(Array(13).fill({}))},{}).safeToConsider,false);
assert.equal(preflight({[PREFIX+'future']:'{}'},{}).safeToConsider,false);
assert.equal(preflight({},{}).safeToConsider,false);
module.exports = {preflight};
