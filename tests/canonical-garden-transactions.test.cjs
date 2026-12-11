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

test('guest planting saves its request before sending and can retry a failed write', () => {
 const {c, g, bed, sent: events} = setup();
 const plantButton = { dataset: { plant: '0:carrot' } };
 g.day = 0;
 let storageFull = true;
 Object.assign(c, {
  scene: 'bush', netRole: 'guest', netConn: { open: true, send: message => events.push(message) },
  pendingSeed78: null, pendingPlant78: null, pendingPurchase78: null, pendingHarvest78: null, pendingSale78: null,
  purchaseReceipts78: new Map(), harvestReceipts78: new Map(), saleReceipts78: new Map(),
  localStorage: { setItem(key, value) {
   assert.equal(key, 'our-slice-transactions78');
   if (storageFull) throw Error('storage full');
   events.push({ saved: JSON.parse(value).plant });
  } },
  irrigationNetwork78: () => ({}), plotWater78: () => false, open() {},
  panel: { querySelectorAll: selector => selector === '[data-plant]' ? [plantButton] : [] },
  document: { getElementById: () => ({}) },
 });
 const persist = html.indexOf('function persistTransactions78(');
 const menu = html.indexOf('function gardenMenu78(');
 assert.ok(persist >= 0 && menu > persist);
 vm.runInContext(html.slice(persist, html.indexOf('\nfunction ', persist)) + '\n' +
  html.slice(menu, html.indexOf('\nfunction ', menu)) + '\ngardenMenu78();', c);

 plantButton.onclick();
 assert.deepEqual(events, []);
 assert.equal(c.pendingPlant78, null);
 assert.equal(bed.crop, null);

 storageFull = false;
 plantButton.onclick();
 assert.equal(events.length, 2);
 const [{ saved }, request] = events;
 assert.ok(saved.id);
 assert.equal(saved.room, 'room');
 assert.equal(saved.bedId, bed.bedId);
 assert.equal(saved.crop, 'carrot');
 assert.equal(request.id, saved.id);
 assert.equal(request.action, 'plant');
});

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

test('guest seed purchase saves its pending request before sending and can retry a failed write', () => {
 const events = [];
 const seedButton = { dataset: { seed: 'carrot' } };
 let storageFull = true;
 const context = vm.createContext({
  netRole: 'guest', netRoom: 'room',
  netConn: { open: true, send: message => events.push({ sent: message }) },
  pendingSeed78: null, pendingPlant78: null, pendingPurchase78: null, pendingHarvest78: null, pendingSale78: null,
  seedReceipts78: new Map(), plantReceipts78: new Map(), purchaseReceipts78: new Map(),
  harvestReceipts78: new Map(), saleReceipts78: new Map(),
  localStorage: { setItem(key, value) {
   assert.equal(key, 'our-slice-transactions78');
   if (storageFull) throw Error('storage full');
   events.push({ saved: JSON.parse(value).seed });
  } },
  econ77: { money: 25 }, crops78: { carrot: { name: 'Carrot', days: 10 } },
  gardenState78: () => ({ seeds: {} }), open() {}, bunnings77() {}, say() {},
  panel: { querySelectorAll: () => [seedButton] }, document: { getElementById: () => ({}) },
 });
 const persist = html.indexOf('function persistTransactions78(');
 const shop = html.indexOf('function seedShop78(');
 assert.ok(persist >= 0 && shop > persist);
 vm.runInContext(html.slice(persist, html.indexOf('\nfunction ', persist)) + '\n' +
  html.slice(shop, html.indexOf('\nfunction ', shop)) + '\nseedShop78();', context);

 seedButton.onclick();
 assert.deepEqual(events, []);
 assert.equal(context.pendingSeed78, null);

 storageFull = false;
 seedButton.onclick();
 assert.equal(events.length, 2);
 const [{ saved }, { sent }] = events;
 assert.ok(saved.id);
 assert.equal(saved.room, 'room');
 assert.equal(saved.crop, 'carrot');
 assert.equal(sent.id, saved.id);
 assert.equal(sent.action, 'seed');
});
