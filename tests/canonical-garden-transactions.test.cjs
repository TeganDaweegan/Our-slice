const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('function handleHousehold78('),end=html.indexOf('function saveEcon77(',start);
assert.ok(start>=0&&end>start);
function setup(){
 const bed={bedId:'bed',crop:null,age:0};
 const g={plots:[bed],seeds:{carrot:2}};
 const sent=[];
 const c={netRole:'host',netRoom:'room',netConn:{send:x=>sent.push(x)},physicalPlots78:()=>g,buildObjects:[{id:'bed',kind:'crop-bed'}],crops78:{carrot:{name:'Carrot',days:10}},econ77:{money:10},plantReceipts78:new Map(),seedReceipts78:new Map(),saveEcon77:()=>true,persistTransactions78(){},sendHousehold78(){},say(){}};
 vm.createContext(c);vm.runInContext(html.slice(start,end),c);
 return {c,g,bed,sent};
}
for(const action of ['plant','seed']){
 const request={type:'household-action78',action,id:'request',bedId:'bed',crop:'carrot'};
 test(action+' replay applies only once',()=>{
  const {c,g,bed,sent}=setup();
  c.handleHousehold78(request);c.handleHousehold78(request);
  assert.equal(g.seeds.carrot,action==='plant'?1:3);
  assert.equal(c.econ77.money,action==='plant'?10:8);
  assert.equal(bed.crop,action==='plant'?'carrot':null);
  assert.equal(sent.length,2);assert.ok(sent.every(r=>r.ok));
 });
 test(action+' rolls back failed save and can retry',()=>{
  const {c,g,bed,sent}=setup();c.saveEcon77=()=>false;
  c.handleHousehold78(request);
  assert.equal(g.seeds.carrot,2);assert.equal(c.econ77.money,10);assert.equal(bed.crop,null);assert.equal(sent.length,0);
  c.saveEcon77=()=>true;c.handleHousehold78(request);
  assert.equal(sent.length,1);assert.equal(sent[0].ok,true);
 });
 test(action+' rejects invalid crop',()=>{
  const {c,g,sent}=setup();c.handleHousehold78({...request,crop:'invalid'});
  assert.equal(sent[0].ok,false);assert.equal(g.seeds.carrot,2);assert.equal(c.econ77.money,10);
 });
}
