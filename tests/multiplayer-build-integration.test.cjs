const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','test-7-14.html'),'utf8');
const start=html.indexOf('function sendBuildSync(');
const end=html.indexOf("const BUILD_HISTORY_KEY=",start);
assert.ok(start>=0&&end>start);
const source=html.slice(start,end);
function peer(initial=[]){
 const ctx={buildObjects:initial.map(o=>({...o})),netConn:null,netRole:'host',restoringChapter77:false,writes:0,messages:[],
 validBuild:o=>o&&typeof o.id==='string'&&Number.isFinite(o.at)&&Number.isFinite(o.x)&&Number.isFinite(o.y),
 saveBuild(){ctx.writes++},say(s){ctx.messages.push(s)}};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return ctx;
}
test('two peers merge independent placed furniture without overwriting either',()=>{
 const a=peer([{id:'chair-a',x:1,y:2,at:100}]);
 const b=peer([{id:'table-b',x:3,y:4,at:110}]);
 a.netConn={open:true,send:d=>b.handleBuildMessage(d)};
 b.netConn={open:true,send:d=>a.handleBuildMessage(d)};
 a.sendBuildSync();b.sendBuildSync();
 assert.deepEqual(a.buildObjects.map(o=>o.id).sort(),['chair-a','table-b']);
 assert.deepEqual(b.buildObjects.map(o=>o.id).sort(),['chair-a','table-b']);
 assert.ok(a.writes>0&&b.writes>0);
});
test('newer moved furniture and deletion tombstones propagate; older updates cannot revive deleted objects',()=>{
 const a=peer([{id:'bench',x:10,y:10,at:200,deleted:true}]);
 const b=peer([{id:'bench',x:5,y:5,at:100,deleted:false}]);
 b.handleBuildMessage({type:'build-sync',objects:a.buildObjects});
 assert.equal(b.buildObjects[0].deleted,true);
 assert.equal(b.buildObjects[0].at,200);
 a.handleBuildMessage({type:'build-sync',objects:[{id:'bench',x:7,y:7,at:150,deleted:false}]});
 assert.equal(a.buildObjects[0].deleted,true);
});
test('invalid incoming records are ignored without changing saved state',()=>{
 const a=peer([{id:'safe',x:1,y:1,at:100}]);
 a.handleBuildMessage({type:'build-sync',objects:[null,{id:'bad',x:'oops',y:2,at:200},{id:'safe',x:2,y:2,at:90}]});
 assert.equal(a.buildObjects.length,1);
 assert.equal(a.buildObjects[0].x,1);
 assert.equal(a.writes,0);
});

test('delta sync updates one object without losing other property records',()=>{
 const a=peer([{id:'bed',x:1,y:2,at:2},{id:'chair',x:3,y:4,at:1}]);
 const b=peer([{id:'bed',x:1,y:2,at:1},{id:'chair',x:3,y:4,at:1}]);
 let count=0;a.netConn={open:true,send:d=>{count=d.objects.length;b.handleBuildMessage(d)}};
 a.sendBuildSync([a.buildObjects[0]]);
 assert.equal(count,1);assert.equal(b.buildObjects[0].at,2);assert.equal(b.buildObjects.length,2);
 a.sendBuildSync();assert.equal(count,2);
});

test('full property accepts replacement regardless of incoming order',()=>{
 const a=peer(Array.from({length:1000},(_,i)=>({id:'item'+i,x:i,y:1,at:1})));
 a.handleBuildMessage({type:'build-sync',objects:[{id:'new',x:1,y:1,at:2},{id:'item0',x:0,y:1,at:2,deleted:true}]});
 assert.equal(a.buildObjects.filter(o=>!o.deleted).length,1000);
 assert.ok(a.buildObjects.some(o=>o.id==='new'));assert.equal(a.buildObjects[0].deleted,true);
});
test('only latest incoming revision per object is applied',()=>{
 const a=peer([{id:'chair',x:1,y:1,at:1}]);
 a.handleBuildMessage({type:'build-sync',objects:[{id:'chair',x:4,y:1,at:4},{id:'chair',x:2,y:1,at:2,deleted:true},{id:'chair',x:3,y:1,at:3}]});
 assert.equal(a.buildObjects.length,1);assert.equal(a.buildObjects[0].x,4);assert.equal(a.writes,1);
});
