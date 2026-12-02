const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('let parkingRace77=null;'),end=html.indexOf('function openFifo77()',start);
assert.ok(start>=0&&end>start);
function setup(){
 let opened=0;const c={awayPosition77:{airport:{x:.145,y:.48}},parked77:false,cafeSave:()=>{},say:()=>{},openFifo77:()=>opened++};
 vm.createContext(c);vm.runInContext(html.slice(start,end),c);
 return {c,run:s=>vm.runInContext(s,c),opened:()=>opened};
}
test('parking race starts with two free bays',()=>{
 const {run}=setup();assert.equal(run('newParkingRace77(0).bays.filter(v=>!v).length'),2);
});
test('NPC arrival preserves available spaces',()=>{
 const {run}=setup();run('parkingRace77=newParkingRace77(0);parkingTick77(9000)');
 assert.equal(run('parkingRace77.bays.filter(v=>!v).length'),2);
});
test('occupied bay cannot be parked in',()=>{
 const {run,c}=setup();run('parkingRace77=newParkingRace77();awayPosition77.airport.x=.145+parkingRace77.bays.findIndex(Boolean)*.1;parkingInteract77()');
 assert.equal(c.parked77,false);
});
test('free bay allows boarding',()=>{
 const {run,c,opened}=setup();run('parkingRace77=newParkingRace77();awayPosition77.airport.x=.145+parkingRace77.bays.findIndex(v=>!v)*.1;parkingInteract77()');
 assert.equal(c.parked77,true);assert.equal(opened(),1);
});
