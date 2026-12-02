const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','test-7-14.html'),'utf8');
const a=html.indexOf('function handleProgressMessage(');
const b=html.indexOf('function makeBackup()',a);
assert.ok(a>=0&&b>a);
const source=html.slice(a,b);
test('multiplayer sync accepts numeric bush landmark IDs and coast labels',()=>{
 const discovered=new Set([0]),foreshoreFound=new Set();
 let saves=0,coastSaves=0;
 const ctx={
  spots:[{},{},{}],discovered,foreshoreFound,jettyWalked:false,
  progressSentAt:Date.now(),Date,netConn:null,
  save(){saves++},cafeSave(){coastSaves++},hud(){},say(){},sendProgress(){}
 };
 vm.runInNewContext(source+'\nhandleProgressMessage({type:"progress-discoveries",discovered:[1,2,"2",-1,99,1,1.5],foreshoreFound:["Jetty",42],jettyWalked:true})',ctx,{timeout:1000});
 assert.deepEqual([...discovered],[0,1,2]);
 assert.deepEqual([...foreshoreFound],['Jetty']);
 assert.equal(ctx.jettyWalked,true);
 assert.equal(saves,1);
 assert.equal(coastSaves,1);
});
test('replayed discoveries do not cause redundant writes',()=>{
 const discovered=new Set([0]),foreshoreFound=new Set(['Jetty']);
 let saves=0;
 const ctx={
  spots:[{}],discovered,foreshoreFound,jettyWalked:true,
  progressSentAt:Date.now(),Date,
  save(){saves++},cafeSave(){saves++},hud(){},say(){},sendProgress(){}
 };
 vm.runInNewContext(source+'\nhandleProgressMessage({type:"progress-discoveries",discovered:[0],foreshoreFound:["Jetty"],jettyWalked:true})',ctx,{timeout:1000});
 assert.equal(saves,0);
});
