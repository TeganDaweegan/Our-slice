const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const start = html.indexOf('function exportAllProgress78(){');
const end = html.indexOf('function restoreSave(',start);
assert.ok(start >= 0 && end > start);
function run(seed) {
 const store = new Map(Object.entries(seed));
 let payload, clicks=0, removed=0, revoked=0;
 const anchor={click(){clicks++},remove(){removed++}};
 const context={localStorage:{get length(){return store.size},key(i){return [...store.keys()][i]},getItem(k){return store.get(k)??null}},
 Blob:class {constructor(parts){payload=JSON.parse(parts.join(''))}},
 URL:{createObjectURL(){return 'blob:test'},revokeObjectURL(){revoked++}},
 document:{createElement(){return anchor},body:{appendChild(){}}},
 setTimeout(fn){fn()}};
 vm.runInNewContext(html.slice(start,end)+'\nexportAllProgress78();',context);
 assert.deepEqual(Object.fromEntries(store),seed);
 assert.equal(clicks,1);assert.equal(removed,1);assert.equal(revoked,1);
 return payload;
}
test('exports every game namespace without modifying storage',()=>{
 const seed={'our-slice-build-v1':'[{"id":1},{"id":2,"deleted":true}]','our-slice-preview-7-7::our-slice-build-v1':'[{},{}]','our-slice-save-slots-v1':'[{}]','our-slice-preview-7-7::our-slice-restore-report-77':'{}','unrelated':'secret'};
 const p=run(seed);
 assert.equal(p.format,'our-slice-raw-recovery');
 assert.equal(p.manifest.keyCount,4);
 assert.deepEqual(p.manifest.keys,Object.keys(p.entries).sort());
 assert.equal(p.entries.unrelated,undefined);
 assert.deepEqual(p.manifest.sections.map(s=>s.count),[1,2,1]);
 assert.deepEqual(p.manifest.unreadableSections,[]);
});
test('malformed arrays remain recoverable and are flagged',()=>{
 const seed={'our-slice-build-v1':'broken','our-slice-save-slots-v1':'{}'};
 const p=run(seed);
 assert.deepEqual(p.entries,seed);
 assert.deepEqual(p.manifest.unreadableSections,Object.keys(seed));
 assert.ok(p.manifest.sections.every(s=>s.count===null));
});
test('empty storage produces a valid empty recovery export',()=>{
 const p=run({});
 assert.deepEqual(p.entries,{});
 assert.deepEqual(p.manifest,{keyCount:0,keys:[],sections:[],unreadableSections:[]});
});
