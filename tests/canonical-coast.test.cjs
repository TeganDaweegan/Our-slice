const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('function discoverCoast('),end=html.indexOf('function makeBackup(',start);
assert.ok(start>=0&&end>start);
function setup(){
 let saves=0,sends=0;
 const c={foreshoreFound:new Set(),discovered:new Set(),jettyWalked:false,progressSentAt:Date.now(),cafeSave(){saves++},sendProgress(){sends++},save(){},hud(){},say(){}};
 vm.createContext(c);vm.runInContext(html.slice(start,end),c);
 return {c,counts:()=>[saves,sends]};
}
test('new discovery saves and sends once',()=>{
 const {c,counts}=setup();
 assert.equal(c.discoverCoast('Jetty entrance'),true);
 assert.equal(c.discoverCoast('Jetty entrance'),false);
 assert.deepEqual(counts(),[1,1]);
});
test('walking completion syncs even if jetty end was already discovered',()=>{
 const {c,counts}=setup();
 c.discoverCoast('Jetty end');
 assert.equal(c.discoverCoast('Jetty end',true),true);
 assert.equal(c.jettyWalked,true);
 assert.equal(c.discoverCoast('Jetty end',true),false);
 assert.deepEqual(counts(),[2,2]);
});
test('incoming discovery merges without immediate echo',()=>{
 const {c,counts}=setup();
 const msg={type:'progress-discoveries',discovered:[],foreshoreFound:['Jetty end'],jettyWalked:true};
 assert.equal(c.handleProgressMessage(msg),true);
 assert.equal(c.handleProgressMessage(msg),true);
 assert.equal(c.foreshoreFound.has('Jetty end'),true);
 assert.equal(c.jettyWalked,true);
 assert.deepEqual(counts(),[1,0]);
});
