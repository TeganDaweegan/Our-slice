const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('function recoveryCandidates78('),end=html.indexOf('function chooseRecovery78(',start);
assert.ok(start>=0&&end>start);
const c={validBuild:o=>!!o&&typeof o.id==='string'};
vm.createContext(c);vm.runInContext(html.slice(start,end),c);
const plain=v=>JSON.parse(JSON.stringify(v));
test('preview recovery keeps each namespace and undo history separate',()=>{
 const p='our-slice-preview-7-7::';
 const history={undo:[{before:{id:'a'},after:{id:'a'}}],redo:[]};
 const entries={'our-slice-bush-v2':'{"marker":"main"}',[p+'our-slice-bush-v2']:'{"marker":"preview"}',[p+'our-slice-build-v1']:'[{"id":"a"}]',[p+'our-slice-build-history-v1']:JSON.stringify(history)};
 const before=JSON.stringify(entries),out=c.recoveryCandidates78(entries);
 assert.equal(out.length,2);assert.equal(out[0].data.bush.marker,'main');assert.equal(out[0].data.buildHistory,undefined);
 assert.equal(out[1].data.bush.marker,'preview');assert.deepEqual(plain(out[1].data.buildHistory),history);
 assert.equal(JSON.stringify(entries),before);
});
test('malformed preview does not hide valid main snapshot',()=>{
 const out=c.recoveryCandidates78({'our-slice-bush-v2':'{}','our-slice-preview-7-7::our-slice-bush-v2':'{}','our-slice-preview-7-7::our-slice-build-history-v1':'broken'});
 assert.equal(out.length,1);assert.equal(out[0].label,'Main game');
});
