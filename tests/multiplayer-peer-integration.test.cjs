const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','test-7-14.html'),'utf8');
const start=html.indexOf('function sendProgress(){');
const end=html.indexOf('function makeBackup(){',start);
assert.ok(start>=0&&end>start);
const source=html.slice(start,end);
function peer(){
 const ctx={
  spots:[{n:'Camp'},{n:'Creek'},{n:'Lookout'}],
  discovered:new Set(),foreshoreFound:new Set(),
  jettyWalked:false,progressSentAt:Date.now(),Date,
  netConn:null,writes:0,messages:[],
  save(){ctx.writes++},cafeSave(){ctx.writes++},hud(){},
  say(s){ctx.messages.push(s)}
 };
 vm.createContext(ctx);
 vm.runInContext(source,ctx);
 return ctx;
}
test('two connected peers exchange coast and bush discoveries without losing local progress',()=>{
 const a=peer(),b=peer();
 a.netConn={open:true,send(d){b.handleProgressMessage(d)}};
 b.netConn={open:true,send(d){a.handleProgressMessage(d)}};
 a.discovered.add(1);
 a.discoverCoast('Jetty entrance');
 assert.deepEqual([...b.discovered],[1]);
 assert.deepEqual([...b.foreshoreFound],['Jetty entrance']);
 b.discovered.add(2);
 b.discoverCoast('Cuntown beach');
 assert.deepEqual([...a.discovered],[1,2]);
 assert.deepEqual([...a.foreshoreFound].sort(),['Cuntown beach','Jetty entrance']);
 assert.deepEqual([...b.discovered],[1,2]);
 assert.ok(a.writes>0, 'first peer saves received discoveries');
 assert.ok(b.writes>0, 'second peer saves received discoveries');
});
test('disconnected peer retains its local discoveries without attempting network send',()=>{
 const a=peer();
 a.discovered.add(0);
 assert.equal(a.discoverCoast('Underwater observatory'),true);
 assert.deepEqual([...a.foreshoreFound],['Underwater observatory']);
 assert.deepEqual([...a.discovered],[0]);
});

test('reconnecting after offline exploration merges discoveries in both directions',()=>{
 const a=peer(),b=peer();
 a.discovered.add(0);
 a.discoverCoast('Jetty entrance');
 b.discovered.add(2);
 b.discoverCoast('Cuntown beach');
 a.netConn={open:true,send(d){b.handleProgressMessage(d)}};
 b.netConn={open:true,send(d){a.handleProgressMessage(d)}};
 a.sendProgress();
 b.sendProgress();
 assert.deepEqual([...a.discovered].sort(),[0,2]);
 assert.deepEqual([...b.discovered].sort(),[0,2]);
 assert.deepEqual([...a.foreshoreFound].sort(),['Cuntown beach','Jetty entrance']);
 assert.deepEqual([...b.foreshoreFound].sort(),['Cuntown beach','Jetty entrance']);
 assert.ok(a.writes>0&&b.writes>0);
});
