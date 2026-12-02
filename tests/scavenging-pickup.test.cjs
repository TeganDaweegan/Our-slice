const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','test-7-14.html'),'utf8');
const a=html.indexOf('function explore(){'),b=html.indexOf('function journal(){',a);
assert.ok(a>=0&&b>a);
const source=html.slice(a,b);
function run(space){
 const inventory={},taken=new Set(),messages=[];
 let saves=0;
 const ctx={
  isAwayCamp77:()=>false,toggleNearbyGate:()=>false,tendNearbyCrop:()=>false,
  scene:'bush',shops:{},player:{x:500,y:500},
  finds:[{x:510,y:500,item:'Gumnuts',qty:4,n:'Gumnuts'}],
  spots:[],taken,discovered:new Set(),inventory,
  dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
  pocketSpace77:()=>space,
  hud(){},save(){saves++},say(s){messages.push(s)},
  hiAce77(){},showRoadExit(){},foreshoreInteract(){},talkMaddie(){},setScene(){},
 };
 vm.runInNewContext(source+'\nexplore()',ctx,{timeout:1000});
 return {inventory,taken,messages,saves};
}
test('full scavenging pickup consumes item and saves progress',()=>{
 const r=run(4);
 assert.equal(r.inventory.Gumnuts,4);
 assert.equal(r.taken.has(0),true);
 assert.equal(r.saves,1);
});
test('insufficient pocket space leaves entire pickup available',()=>{
 const r=run(2);
 assert.equal(r.inventory.Gumnuts,undefined);
 assert.equal(r.taken.size,0);
 assert.match(r.messages.join(' '),/Not enough pocket space/);
});

test('new bush landmark is shared once, repeated interaction does not resend',()=>{
 const discovered=new Set();
 let sends=0,saves=0;
 const ctx={
  isAwayCamp77:()=>false,toggleNearbyGate:()=>false,tendNearbyCrop:()=>false,
  scene:'bush',shops:{},player:{x:500,y:500},finds:[],
  spots:[{x:510,y:500,n:'Granite',desc:'Lookout'}],
  taken:new Set(),discovered,inventory:{},
  dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
  sendProgress(){sends++},hud(){},save(){saves++},say(){},
  hiAce77(){},showRoadExit(){},foreshoreInteract(){},talkMaddie(){},setScene(){}
 };
 vm.runInNewContext(source+'\nexplore();explore()',ctx,{timeout:1000});
 assert.deepEqual([...discovered],[0]);
 assert.equal(sends,1);
 assert.equal(saves,2);
});
