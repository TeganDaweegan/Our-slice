const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('function handleHousehold78(d)');
const end=html.indexOf('function saveEcon77()',start);
assert.ok(start>=0&&end>start);
function fixture(){
 const messages=[],g={day:0,elapsed:0,pump:false,seeds:{radish:1},plots:[{bedId:'bed',crop:'radish',age:4}]};
 const c={netRole:'host',netConn:{send:x=>messages.push(x)},econ77:{money:25,garden:g},gardenState78:()=>g,physicalPlots78:()=>g,buildObjects:[{id:'bed',kind:'crop-bed'}],crops78:{radish:{days:4,name:'Radish'}},panelPrices77:{wall:20},purchaseReceipts78:new Map(),harvestReceipts78:new Map(),saleReceipts78:new Map(),saveEcon77(){},sendHousehold78(){},persistTransactions78(){}};
 vm.createContext(c);vm.runInContext(html.slice(start,end),c);
 return {c,g,messages,act:d=>c.handleHousehold78({type:'household-action78',...d})};
}
test('purchase retries charge once and competing purchase cannot overspend',()=>{const {c,act,messages}=fixture();const p={action:'purchase',id:'a',kind:'panel',item:'wall'};act(p);act(p);act({...p,id:'b'});assert.equal(c.econ77.money,5);assert.deepEqual(messages.map(x=>x.ok),[true,true,false])});
test('mature crop can be harvested once, with repeat receipt',()=>{const {g,act,messages}=fixture();const p={action:'harvest',id:'a',bedId:'bed',crop:'radish'};act(p);act(p);act({...p,id:'b'});assert.equal(g.plots[0].crop,null);assert.deepEqual(messages.map(x=>x.ok),[true,true,false])});
test('timber sale retry credits once; invalid quantity rejected',()=>{const {c,act,messages}=fixture();const p={action:'sell-timber',id:'a',qty:10};act(p);act(p);act({...p,id:'b',qty:-1});assert.equal(c.econ77.money,45);assert.deepEqual(messages.map(x=>x.ok),[true,true,false])});
