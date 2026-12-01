const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','test-7-14.html'),'utf8');
const start=html.indexOf('function cropCatalog(){'),end=html.indexOf('function fenceBlocks(',start);
assert.ok(start>=0&&end>start);
function fixture(){
 let now=1000,saves=0;
 const ctx={buildObjects:[
 {id:'pump',kind:'water-pump',x:100,y:100,at:1},
 {id:'pipe',kind:'water-pipe',x:140,y:100,at:1},
 {id:'bed',kind:'crop-bed',x:180,y:100,at:1,crop:'carrot'},
 {id:'dry',kind:'crop-bed',x:300,y:100,at:1,crop:'carrot'}
 ],restoringChapter77:false,netConn:null,netRole:null,netRoom:'ABC123',pocketSpace77:()=>1,Date:{now:()=>now},dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),saveBuild(){saves++},sendBuildSync(){}};
 vm.createContext(ctx);vm.runInContext(html.slice(start,end),ctx);
 return {ctx,tick(ms=1000){now+=ms;vm.runInContext('advanceIrrigation()',ctx)},wet(){return Array.from(vm.runInContext('irrigatedBedIds()',ctx))},get saves(){return saves}};
}
test('pump supplies connected pipes but not disconnected beds',()=>{
 const f=fixture();assert.deepEqual(f.wet(),['bed']);
 f.ctx.buildObjects[1].deleted=true;assert.deepEqual(f.wet(),[]);
});
test('growth pauses and resumes without losing accumulated progress',()=>{
 const f=fixture();f.tick();f.tick();assert.equal(f.ctx.buildObjects[2].growthMs,1000);
 f.ctx.buildObjects[1].deleted=true;f.tick();f.tick();
 assert.equal(f.ctx.buildObjects[2].growthMs,1000);
 assert.equal(f.ctx.buildObjects[2].crop,'carrot');
 f.ctx.buildObjects[1].deleted=false;f.tick();f.tick();
 assert.equal(f.ctx.buildObjects[2].growthMs,2000);
 assert.equal(f.ctx.buildObjects[3].growthMs,0);assert.ok(f.saves>0);
});
test('growth is capped and restore guard prevents writes',()=>{
 const f=fixture();f.tick();f.ctx.buildObjects[2].growthMs=35999500;f.tick();
 assert.equal(f.ctx.buildObjects[2].growthMs,36000000);
 const before=f.saves;f.ctx.restoringChapter77=true;f.tick();assert.equal(f.saves,before);
});

test('saved growth survives reload with bounded offline catch-up',()=>{
 const f=fixture();f.tick();f.tick();const saved=JSON.stringify(f.ctx.buildObjects);
 const g=fixture();g.ctx.buildObjects=JSON.parse(saved);
 g.tick(86400000);
 assert.equal(g.ctx.buildObjects[2].growthMs,6000);
 assert.equal(g.ctx.buildObjects[3].growthMs,0);
});
test('deleted pump stops supply throughout a branching network',()=>{
 const f=fixture();f.ctx.buildObjects.push({id:'branch',kind:'water-pipe',x:140,y:140,at:1},{id:'branch-bed',kind:'crop-bed',x:180,y:140,at:1});
 assert.deepEqual(f.wet().sort(),['bed','branch-bed']);
 f.ctx.buildObjects[0].deleted=true;assert.deepEqual(f.wet(),[]);
});

test('connected guest does not advance shared crop growth',()=>{
 const f=fixture();f.ctx.netConn={open:true};f.ctx.netRole='guest';f.tick();assert.equal(f.saves,0);
 f.ctx.netRole='host';f.tick();f.tick();assert.equal(f.ctx.buildObjects[2].growthMs,1000);
});

test('host accepts a harvest only once and rejects stale requests',()=>{
 const f=fixture(),sent=[];const c=f.ctx;
 c.netRole='host';c.netConn={open:true,send:d=>sent.push(d)};
 c.buildObjects[2].growthMs=36000000;
 const start=html.indexOf('const receivedCropAwards=new Set();'),end=html.indexOf('function handleBuildMessage(d){',start);
 assert.ok(start>=0&&end>start);
 vm.runInContext(html.slice(start,end),c);
 c.request={type:'crop-tend',id:'bed',expectedAt:1,planted:true};
 vm.runInContext('handleCropMessage(request);handleCropMessage(request)',c);
 assert.equal(new Set(sent.filter(d=>d.type==='crop-award').map(d=>d.token)).size,1);
 assert.ok(c.buildObjects[2].pendingCropAward);
 c.netConn=null;vm.runInContext('resendCropAwards()',c);
 c.netConn={open:true,send:d=>sent.push(d)};vm.runInContext('resendCropAwards()',c);
 assert.equal(sent.at(-1).token,'bed:1');
 vm.runInContext("handleCropMessage({type:'crop-ack',token:'bed:1'})",c);
 assert.equal(c.buildObjects[2].pendingCropAward,undefined);
 assert.equal(c.buildObjects[2].crop,undefined);
});
test('guest ignores duplicate harvest award messages within a session',()=>{
 const f=fixture(),c=f.ctx;c.netRole='guest';c.inventory={};c.save=()=>{};c.hud=()=>{};c.say=()=>{};
 const start=html.indexOf('const receivedCropAwards=new Set();'),end=html.indexOf('function handleBuildMessage(d){',start);
 vm.runInContext(html.slice(start,end),c);
 vm.runInContext("handleCropMessage({type:'crop-award',token:'bed:1'});handleCropMessage({type:'crop-award',token:'bed:1'})",c);
 assert.equal(c.inventory.Carrot,1);
});

test('full pockets and failed saves leave reward unacknowledged',()=>{
 const c=fixture().ctx;c.netRole='guest';c.inventory={};c.hud=()=>{};c.say=()=>{};const sent=[];c.netConn={open:true,send:d=>sent.push(d)};
 const start=html.indexOf('const receivedCropAwards=new Set();'),end=html.indexOf('function handleBuildMessage(d){',start);vm.runInContext(html.slice(start,end),c);
 c.pocketSpace77=()=>0;c.save=()=>true;const award="handleCropMessage({type:'crop-award',token:'bed:2'})";vm.runInContext(award,c);assert.equal(c.inventory.Carrot,undefined);
 c.pocketSpace77=()=>1;c.save=()=>false;vm.runInContext(award,c);assert.equal(c.inventory.Carrot,0);assert.equal(sent.length,0);
 c.save=()=>true;vm.runInContext(award,c);assert.equal(c.inventory.Carrot,1);assert.equal(sent[0].type,'crop-ack');
});

test('restarted guest acknowledges a previously persisted harvest without duplicating inventory',()=>{
 const c=fixture().ctx;c.netRole='guest';c.inventory={Carrot:1};c.hud=()=>{};c.say=()=>{};
 const sent=[];c.netConn={open:true,send:d=>sent.push(d)};
 c.testStorage={getItem:key=>JSON.stringify({cropAwards:['bed:1']})};
 c.save=()=>{throw Error('Duplicate must not save inventory')};
 const start=html.indexOf('const receivedCropAwards=new Set();'),end=html.indexOf('function handleBuildMessage(d){',start);
 vm.runInContext(html.slice(start,end),c);
 vm.runInContext("handleCropMessage({type:'crop-award',token:'bed:1'})",c);
 assert.equal(c.inventory.Carrot,1);assert.equal(sent[0].type,'crop-ack');
});

test('host storage failure preserves ripe crop and does not issue reward',()=>{
 const c=fixture().ctx;const sent=[];c.netRole='host';c.netConn={open:true,send:d=>sent.push(d)};
 c.buildObjects[2].growthMs=36000000;c.saveBuild=()=>false;
 const start=html.indexOf('const receivedCropAwards=new Set();'),end=html.indexOf('function handleBuildMessage(d){',start);
 vm.runInContext(html.slice(start,end),c);
 vm.runInContext("handleCropMessage({type:'crop-tend',id:'bed',expectedAt:1,planted:true})",c);
 assert.equal(c.buildObjects[2].crop,'carrot');assert.equal(c.buildObjects[2].growthMs,36000000);
 assert.equal(c.buildObjects[2].pendingCropAward,undefined);assert.equal(sent.length,0);
 c.saveBuild=()=>true;
 vm.runInContext("handleCropMessage({type:'crop-tend',id:'bed',expectedAt:1,planted:true})",c);
 assert.equal(c.buildObjects[2].crop,undefined);assert.equal(sent[0].type,'crop-award');
});

function restoreFixture(build=[],awards=[]){
 const entries=new Map([['build',JSON.stringify(build)],['our-slice-bush-v2',JSON.stringify({inventory:{Carrot:1},cropAwards:awards})]]);
 const c={restoringChapter77:false,BUILD_KEY:'build',ECON77_KEY:'economy',restoreName77:'test',Date,confirm:()=>true,location:{reload(){}},testStorage:{getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)}};
 const start=html.indexOf('function restoreSave(data){'),end=html.indexOf('function backupPanel(){',start);
 vm.createContext(c);vm.runInContext(html.slice(start,end),c);
 return {c,entries,data:{format:'our-slice-backup',version:1,bush:{inventory:{}},cafe:{},foreshore:{},build:[]}};
}
test('older chapter restores inventory but retains harvest receipt history',()=>{
 const f=restoreFixture([],['bed:1']);f.data.bush.cropAwards=['bed:2'];f.c.restoreSave(f.data);
 const saved=JSON.parse(f.entries.get('our-slice-bush-v2'));assert.deepEqual(saved.cropAwards,['bed:1','bed:2']);assert.deepEqual(saved.inventory,{});
});
test('chapter restore cannot discard an undelivered harvest',()=>{
 const f=restoreFixture([{id:'bed',pendingCropAward:{token:'bed:1',room:'ABC123'}}]);
 const before=Array.from(f.entries);assert.throws(()=>f.c.restoreSave(f.data),/awaiting delivery/);assert.deepEqual(Array.from(f.entries),before);assert.equal(f.c.restoringChapter77,false);
});

test('radish and lettuce use their own growth durations',()=>{
 const f=fixture();f.ctx.buildObjects[2].crop='radish';f.tick();f.ctx.buildObjects[2].growthMs=14399500;f.tick();assert.equal(f.ctx.buildObjects[2].growthMs,14400000);
 f.ctx.buildObjects[2].crop='lettuce';f.ctx.buildObjects[2].growthMs=21599500;f.tick();assert.equal(f.ctx.buildObjects[2].growthMs,21600000);
});

test('host accepts guest planting only once and rejects competing seeds',()=>{
 const c=fixture().ctx,sent=[];c.netRole='host';c.netConn={open:true,send:d=>sent.push(d)};delete c.buildObjects[2].crop;
 const start=html.indexOf('const receivedCropAwards=new Set();'),end=html.indexOf('function handleBuildMessage(d){',start);vm.runInContext(html.slice(start,end),c);
 c.request={type:'crop-plant',id:'bed',expectedAt:1,crop:'radish',token:'plant:1'};
 vm.runInContext('handleCropMessage(request);handleCropMessage(request);handleCropMessage({...request,token:"plant:2",crop:"lettuce"})',c);
 assert.equal(c.buildObjects[2].crop,'radish');assert.equal(c.buildObjects[2].plantReceipts.length,1);assert.deepEqual(sent.map(d=>d.accepted),[true,true,false]);
});

test('Bunnings seed purchases check money and pocket capacity',()=>{
 const c=fixture().ctx,buttons=['carrot','radish','lettuce'].map(seed77=>({dataset:{seed77}}));
 c.inventory={};c.econ77={money:10,vanTimber:0,panels:{},toolbelt:{}};c.panelPrices77={};
 c.open=()=>{};c.panel={querySelectorAll:q=>q==='[data-seed77]'?buttons:[]};c.document={getElementById:()=>({})};
 c.say=()=>{};c.hud=()=>{};c.save=()=>true;c.saveEcon77=()=>true;
 const start=html.indexOf('function bunnings77(){'),end=html.indexOf("const BUILD_KEY=",start);
 vm.runInContext(html.slice(start,end),c);c.bunnings77();
 buttons[1].onclick();assert.equal(c.inventory['Radish seeds'],1);assert.equal(c.econ77.money,8);
 c.pocketSpace77=()=>0;buttons[2].onclick();assert.equal(c.inventory['Lettuce seeds'],undefined);assert.equal(c.econ77.money,8);
 c.pocketSpace77=()=>1;c.econ77.money=1;buttons[0].onclick();assert.equal(c.inventory['Carrot seeds'],undefined);assert.equal(c.econ77.money,1);
 c.econ77.money=10;c.save=()=>false;buttons[0].onclick();assert.equal(c.inventory['Carrot seeds'],0);assert.equal(c.econ77.money,10);
 c.save=()=>true;c.saveEcon77=()=>false;buttons[0].onclick();assert.equal(c.inventory['Carrot seeds'],0);assert.equal(c.econ77.money,10);
});

test('local harvest preserves mature crop on either storage failure and retries safely',()=>{
 const c=fixture().ctx;
 Object.assign(c,{scene:'bush',buildMode:false,player:{x:180,y:100},inventory:{Carrot:2},hud(){},say(){},save:()=>false});
 c.buildObjects[2].growthMs=36000000;
 const original=JSON.stringify(c.buildObjects[2]);
 c.tendNearbyCrop();
 assert.equal(c.inventory.Carrot,2);assert.equal(JSON.stringify(c.buildObjects[2]),original);
 c.save=()=>true;c.saveBuild=()=>false;c.tendNearbyCrop();
 assert.equal(c.inventory.Carrot,2);assert.equal(JSON.stringify(c.buildObjects[2]),original);
 c.saveBuild=()=>true;c.tendNearbyCrop();
 assert.equal(c.inventory.Carrot,3);assert.equal(c.buildObjects[2].crop,undefined);
});

test('legacy carrot watering timestamp cannot bypass full growth duration',()=>{
 const c=fixture().ctx;
 Object.assign(c,{scene:'bush',buildMode:false,player:{x:180,y:100},inventory:{},hud(){},say(){},save:()=>true});
 Object.assign(c.buildObjects[2],{wateredAt:-120000,growthMs:1000});
 c.tendNearbyCrop();
 assert.equal(c.inventory.Carrot,undefined);
 assert.equal(c.buildObjects[2].crop,'carrot');
});

test('failed irrigation save rolls back growth and suppresses multiplayer sync',()=>{
 const f=fixture();f.tick();let syncs=0;
 f.ctx.sendBuildSync=()=>syncs++;
 f.ctx.saveBuild=()=>false;
 const before=f.ctx.buildObjects[2].growthMs;
 f.tick();
 assert.equal(f.ctx.buildObjects[2].growthMs,before);
 assert.equal(syncs,0);
 f.ctx.saveBuild=()=>true;f.tick();
 assert.ok(f.ctx.buildObjects[2].growthMs>before);
 assert.equal(syncs,1);
});

test('crop catalog expresses every duration in sixty-minute game days',()=>{
 const c=fixture().ctx.cropCatalog();
 for(const [name,days] of Object.entries({carrot:10,radish:4,lettuce:6})){
  assert.equal(c[name].days,days);
  assert.equal(c[name].growthMs,days*60*60*1000);
 }
});

test('failed growth save also restores timestamps of disconnected beds',()=>{
 const f=fixture();f.tick();
 const before=JSON.stringify(f.ctx.buildObjects);
 f.ctx.saveBuild=()=>false;f.tick();
 assert.equal(JSON.stringify(f.ctx.buildObjects),before);
});

test('guest sees remaining days and paused irrigation without sending premature harvest requests',()=>{
 const c=fixture().ctx,sent=[],messages=[];
 Object.assign(c,{scene:'bush',buildMode:false,player:{x:180,y:100},netRole:'guest',netConn:{open:true,send:d=>sent.push(d)},say:s=>messages.push(s)});
 Object.assign(c.buildObjects[2],{growthMs:3600000,irrigated:true});
 c.tendNearbyCrop();assert.match(messages.at(-1),/9 days remaining/);assert.equal(sent.length,0);
 c.buildObjects[2].irrigated=false;c.tendNearbyCrop();assert.match(messages.at(-1),/Growth paused/);assert.equal(sent.length,0);
 c.buildObjects[2].growthMs=36000000;c.tendNearbyCrop();assert.equal(sent[0].type,'crop-tend');
});

test('full guest backpack permits crop inspection but blocks mature harvest',()=>{
 const c=fixture().ctx,sent=[],messages=[];
 Object.assign(c,{scene:'bush',buildMode:false,player:{x:180,y:100},netRole:'guest',netConn:{open:true,send:d=>sent.push(d)},say:s=>messages.push(s),pocketSpace77:()=>0});
 Object.assign(c.buildObjects[2],{growthMs:3600000,irrigated:true});
 c.tendNearbyCrop();assert.match(messages.at(-1),/9 days remaining/);
 c.buildObjects[2].growthMs=36000000;c.tendNearbyCrop();assert.match(messages.at(-1),/Pockets full/);
 assert.equal(sent.length,0);
});

test('crop status retains remaining days when dry and uses singular day correctly',()=>{
 const c=fixture().ctx;
 assert.equal(c.cropStatus({crop:'lettuce',growthMs:14400000},false),'Lettuce — Growth paused: connect irrigation. 2 days remaining.');
 assert.equal(c.cropStatus({crop:'radish',growthMs:13000000},true),'Radish growing: 1 day remaining.');
});

test('guest reopening an empty bed retries pending planting instead of opening seed selection',()=>{
 const c=fixture().ctx,messages=[];let retries=0;
 const bed=c.buildObjects[2];delete bed.crop;
 Object.assign(c,{scene:'bush',buildMode:false,player:{x:180,y:100},netRole:'guest',netRoom:'garden',netConn:{open:true},say:s=>messages.push(s),pendingPlantRequests:new Map([['token',{id:bed.id,room:'garden'}]]),resendPlantRequests:()=>retries++,open:()=>{throw Error('unexpected seed selection')}});
 assert.equal(c.tendNearbyCrop(),true);assert.equal(retries,1);assert.match(messages.at(-1),/Planting confirmation pending/);
});

test('gate save failure rolls back without history or multiplayer broadcast',()=>{
 const c=fixture().ctx,messages=[];let history=0,sync=0;
 const gate={id:'gate',kind:'wire-gate',x:180,y:100,at:1,gateOpen:false};
 c.buildObjects.push(gate);
 Object.assign(c,{scene:'bush',buildMode:false,player:{x:180,y:100},say:s=>messages.push(s),saveBuild:()=>false,recordBuildChange:()=>history++,sendBuildSync:()=>sync++});
 assert.equal(c.toggleNearbyGate(),true);assert.equal(c.buildObjects.at(-1),gate);assert.equal(history,0);assert.equal(sync,0);
 c.saveBuild=()=>true;c.toggleNearbyGate();assert.equal(c.buildObjects.at(-1).gateOpen,true);assert.equal(history,1);assert.equal(sync,1);
});

test('construction undo preserves object and history on failed save',()=>{
 const c=fixture().ctx, before={id:'gate',kind:'wire-gate',at:1,gateOpen:false},after={...before,at:2000,gateOpen:true},change={before,after};let sync=0;
 c.buildObjects.push(after);
 Object.assign(c,{buildHistory:[change],buildRedo:[],say:()=>{},saveBuild:()=>false,saveBuildHistory:()=>{},sendBuildSync:()=>sync++});
 vm.runInContext(html.slice(html.indexOf('function undoBuild('),html.indexOf('function buildMenu()')),c);
 c.undoBuild();assert.equal(c.buildObjects.at(-1),after);assert.equal(c.buildHistory.length,1);assert.equal(c.buildRedo.length,0);assert.equal(sync,0);
 c.saveBuild=()=>true;c.undoBuild();assert.equal(c.buildObjects.at(-1).gateOpen,false);assert.ok(c.buildObjects.at(-1).at>after.at);assert.equal(c.buildRedo.length,1);assert.equal(sync,1);
 c.saveBuild=()=>false;c.undoBuild(true);assert.equal(c.buildObjects.at(-1).gateOpen,false);assert.equal(c.buildRedo.length,1);assert.equal(sync,1);
});

test('missing construction object does not consume undo history',()=>{
 const c=fixture().ctx,change={before:{id:'missing'},after:{id:'missing'}};
 Object.assign(c,{buildHistory:[change],buildRedo:[],say:()=>{},saveBuild:()=>{throw Error('unexpected save')}});
 vm.runInContext(html.slice(html.indexOf('function undoBuild('),html.indexOf('function buildMenu()')),c);
 c.undoBuild();assert.equal(c.buildHistory[0],change);assert.equal(c.buildRedo.length,0);
});

test('room opening changes roll back on failed saves and advance revision on retry',()=>{
 const c=fixture().ctx,room={id:'room',kind:'room',x:100,y:100,w:160,h:160,at:2000,openings:[]};let history=0,sync=0;
 c.buildObjects=[room];
 Object.assign(c,{buildMode:{kind:'door'},say:()=>{},saveBuild:()=>false,recordBuildChange:()=>history++,sendBuildSync:()=>sync++});
 vm.runInContext(html.slice(html.indexOf('function placeOpening('),html.indexOf('function selectRoomFinish(')),c);
 c.placeOpening(180,100,'door');assert.equal(c.buildObjects[0],room);assert.equal(history,0);assert.equal(sync,0);
 c.saveBuild=()=>true;c.placeOpening(180,100,'door');assert.equal(c.buildObjects[0].openings.length,1);assert.ok(c.buildObjects[0].at>room.at);
 const placed=c.buildObjects[0];c.saveBuild=()=>false;c.removeOpening(180,100);assert.equal(c.buildObjects[0],placed);assert.equal(history,1);assert.equal(sync,1);
 c.saveBuild=()=>true;c.removeOpening(180,100);assert.equal(c.buildObjects[0].openings.length,0);assert.equal(sync,2);
});

test('purchased panel placement restores inventory and hammer on failed construction save',()=>{
 const c=fixture().ctx;let sync=0,history=0;
 Object.assign(c,{W:1200,H:900,scene:'bush',buildMode:{kind:'panel-wall'},econ77:{panels:{wall:2},toolbelt:{hammer:5}},say:()=>{},saveEcon77:()=>true,saveBuild:()=>false,recordBuild:()=>history++,sendBuildSync:()=>sync++});
 vm.runInContext(html.slice(html.indexOf('function placeDecoration('),html.indexOf('function placeOpening(')),c);
 const count=c.buildObjects.length;c.placeDecoration(400,400);
 assert.equal(c.buildObjects.length,count);assert.equal(c.econ77.panels.wall,2);assert.equal(c.econ77.toolbelt.hammer,5);assert.equal(sync,0);assert.equal(history,0);
 c.saveBuild=()=>true;c.placeDecoration(400,400);assert.equal(c.buildObjects.length,count+1);assert.equal(c.econ77.panels.wall,1);assert.equal(c.econ77.toolbelt.hammer,4);assert.equal(sync,1);
});

test('planted beds cannot be removed or duplicated through construction tools',()=>{
 const c=fixture().ctx;let writes=0;
 Object.assign(c,{W:1200,H:900,buildMode:{action:'remove'},say:()=>{},saveBuild:()=>{writes++;return true}});
 vm.runInContext(html.slice(html.indexOf('function placeDecoration('),html.indexOf('function placeOpening(')),c);
 c.placeDecoration(180,100);assert.equal(c.buildObjects[2].deleted,undefined);
 c.buildMode={action:'copy'};c.placeDecoration(180,100);assert.equal(c.buildMode.selected,undefined);
 c.buildMode={action:'copy',selected:'bed'};c.placeDecoration(400,400);assert.equal(c.buildObjects.length,4);assert.equal(writes,0);
});

test('furniture movement and rotation preserve original object on failed saves',()=>{
 const c=fixture().ctx,item={id:'chair',kind:'chair',x:400,y:400,at:2000,rotation:0};let sync=0,history=0;
 c.buildObjects.push(item);
 Object.assign(c,{W:1200,H:900,buildMode:{action:'move',selected:'chair'},say:()=>{},saveBuild:()=>false,recordBuildChange:()=>history++,sendBuildSync:()=>sync++});
 vm.runInContext(html.slice(html.indexOf('function placeDecoration('),html.indexOf('function placeOpening(')),c);
 c.placeDecoration(480,400);assert.equal(c.buildObjects.at(-1),item);assert.equal(sync,0);
 c.buildMode={action:'rotate'};c.placeDecoration(400,400);assert.equal(c.buildObjects.at(-1),item);assert.equal(history,0);
 c.saveBuild=()=>true;c.placeDecoration(400,400);assert.equal(c.buildObjects.at(-1).rotation,90);assert.equal(sync,1);assert.equal(history,1);
});

test('furniture duplication failure leaves no extra object or history',()=>{
 const c=fixture().ctx,item={id:'chair',kind:'chair',x:400,y:400,at:2000};let sync=0,history=0;
 c.buildObjects.push(item);
 Object.assign(c,{W:1200,H:900,buildMode:{action:'copy',selected:'chair'},say:()=>{},saveBuild:()=>false,recordBuild:()=>history++,sendBuildSync:()=>sync++});
 vm.runInContext(html.slice(html.indexOf('function placeDecoration('),html.indexOf('function placeOpening(')),c);
 c.placeDecoration(480,400);assert.equal(c.buildObjects.length,5);assert.equal(c.buildObjects.at(-1),item);assert.equal(history,0);assert.equal(sync,0);
 c.saveBuild=()=>true;c.placeDecoration(480,400);assert.equal(c.buildObjects.length,6);assert.notEqual(c.buildObjects.at(-1).id,item.id);assert.equal(history,1);assert.equal(sync,1);
});

test('room relocation failure preserves room and openings',()=>{
 const c=fixture().ctx,room={id:'room',kind:'room',x:400,y:200,w:120,h:120,at:2000,openings:[{side:'top',pos:60,kind:'door'}]};let sync=0,history=0;
 c.buildObjects.push(room);
 Object.assign(c,{W:1200,H:900,buildMode:{action:'move-room',selected:'room',offset:{x:0,y:0}},say:()=>{},saveBuild:()=>false,recordBuildChange:()=>history++,sendBuildSync:()=>sync++});
 vm.runInContext(html.slice(html.indexOf('function placeDecoration('),html.indexOf('function placeOpening(')),c);
 c.placeDecoration(480,240);assert.equal(c.buildObjects.at(-1),room);assert.equal(history,0);assert.equal(sync,0);
 c.saveBuild=()=>true;c.placeDecoration(480,240);assert.equal(c.buildObjects.at(-1).x,480);assert.equal(c.buildObjects.at(-1).openings,room.openings);assert.equal(history,1);assert.equal(sync,1);
});

test('ordinary construction placement failure leaves no extra object',()=>{
 const c=fixture().ctx;let sync=0,history=0;
 Object.assign(c,{W:1200,H:900,buildMode:{kind:'chair'},buildCatalog:[{id:'chair',name:'Chair'}],say:()=>{},saveBuild:()=>false,recordBuild:()=>history++,sendBuildSync:()=>sync++});
 vm.runInContext(html.slice(html.indexOf('function placeDecoration('),html.indexOf('function placeOpening(')),c);
 c.placeDecoration(480,240);assert.equal(c.buildObjects.length,4);assert.equal(history,0);assert.equal(sync,0);
 c.saveBuild=()=>true;c.placeDecoration(480,240);assert.equal(c.buildObjects.length,5);assert.equal(history,1);assert.equal(sync,1);
});

test('construction removal failure preserves furniture and history',()=>{
 const c=fixture().ctx,item={id:'chair',kind:'chair',x:400,y:400,at:2000};let sync=0,history=0;
 c.buildObjects.push(item);
 Object.assign(c,{W:1200,H:900,buildMode:{action:'remove'},say:()=>{},saveBuild:()=>false,recordBuildChange:()=>history++,sendBuildSync:()=>sync++});
 vm.runInContext(html.slice(html.indexOf('function placeDecoration('),html.indexOf('function placeOpening(')),c);
 c.placeDecoration(400,400);assert.equal(c.buildObjects.at(-1),item);assert.equal(history,0);assert.equal(sync,0);
 c.saveBuild=()=>true;c.placeDecoration(400,400);assert.equal(c.buildObjects.at(-1).deleted,true);assert.equal(history,1);assert.equal(sync,1);
});

test('room finish selection remains available after failed save',()=>{
 const c=fixture().ctx,room={id:'room',kind:'room',x:400,y:200,w:120,h:120,at:2000,material:'old'},button={dataset:{roomFinish:'new'}};let sync=0,history=0;
 c.buildObjects.push(room);
 Object.assign(c,{buildMode:{action:'material'},ROOM_MATERIALS:{new:{label:'New'}},panel:{style:{display:'block'},querySelectorAll:()=>[button]},open:()=>{},say:()=>{},saveBuild:()=>false,recordBuildChange:()=>history++,sendBuildSync:()=>sync++});
 vm.runInContext(html.slice(html.indexOf('function selectRoomFinish('),html.indexOf('function cropCatalog()')),c);
 c.selectRoomFinish(440,240,'material');button.onclick();assert.equal(c.buildObjects.at(-1),room);assert.equal(c.panel.style.display,'block');assert.equal(sync,0);
 c.saveBuild=()=>true;button.onclick();assert.equal(c.buildObjects.at(-1).material,'new');assert.equal(c.panel.style.display,'none');assert.equal(history,1);assert.equal(sync,1);
});

test('restoration blocks construction before modifying objects',()=>{
 const c=fixture().ctx;const before=JSON.stringify(c.buildObjects);
 Object.assign(c,{restoringChapter77:true,buildMode:{action:'remove'},say:()=>{},saveBuild:()=>{throw Error('unexpected save')},sendBuildSync:()=>{throw Error('unexpected sync')}});
 vm.runInContext(html.slice(html.indexOf('function placeDecoration('),html.indexOf('function placeOpening(')),c);
 assert.equal(c.placeDecoration(180,100),true);assert.equal(JSON.stringify(c.buildObjects),before);
});

test('mature crops report harvest readiness even without irrigation',()=>{
 const c=fixture().ctx;
 for(const [id,crop] of Object.entries(c.cropCatalog())){
  assert.equal(c.cropStatus({crop:id,growthMs:crop.growthMs},false),crop.item+' ready to harvest.');
 }
 assert.equal(c.cropStatus({},false),'Empty garden bed.');
});
test('restoration blocks garden and gate interactions without saving',()=>{
 const c=fixture().ctx;let notices=[];
 Object.assign(c,{scene:'bush',buildMode:null,player:{x:180,y:100},restoringChapter77:true,say:m=>notices.push(m),saveBuild:()=>{throw Error('unexpected save')}});
 c.buildObjects.push({id:'gate',kind:'wire-gate',x:180,y:100,at:1});
 const before=JSON.stringify(c.buildObjects);
 assert.equal(c.tendNearbyCrop(),true);assert.equal(c.toggleNearbyGate(),true);
 assert.equal(JSON.stringify(c.buildObjects),before);assert.equal(notices.length,2);
});

test('moving a growing bed preserves growth and resets irrigation timing',()=>{
 const f=fixture(),c=f.ctx;f.tick();f.tick();const old=c.buildObjects[2];
 Object.assign(c,{W:1200,H:900,buildMode:{action:'move',selected:'bed'},say:()=>{},recordBuildChange:()=>{}});
 vm.runInContext(html.slice(html.indexOf('function placeDecoration('),html.indexOf('function placeOpening(')),c);
 c.placeDecoration(400,400);
 assert.equal(c.buildObjects[2].growthMs,old.growthMs);
 assert.equal(c.buildObjects[2].irrigated,false);
 f.tick();assert.equal(c.buildObjects[2].growthMs,old.growthMs);
 c.buildMode={action:'move',selected:'bed'};c.placeDecoration(180,100);
 f.tick();assert.equal(c.buildObjects[2].growthMs,old.growthMs);
 f.tick();assert.equal(c.buildObjects[2].growthMs,old.growthMs+1000);
});

test('undo and redo cannot resurrect harvested crops or overwrite planting receipts',()=>{
 const c=fixture().ctx,before={id:'bed',kind:'crop-bed',x:180,y:100,crop:'carrot',growthMs:36000000,at:1},after={...before,x:400,at:2};
 c.buildObjects[2]={id:'bed',kind:'crop-bed',x:400,y:100,at:3,plantReceipts:['latest']};
 Object.assign(c,{buildHistory:[{before,after}],buildRedo:[],say:()=>{},saveBuildHistory:()=>{}});
 vm.runInContext(html.slice(html.indexOf('function undoBuild('),html.indexOf('function buildMenu()')),c);
 for(const redo of [false,true]){c.undoBuild(redo);assert.equal(c.buildObjects[2].crop,undefined);assert.equal(c.buildObjects[2].growthMs,undefined);assert.deepEqual(c.buildObjects[2].plantReceipts,['latest']);assert.equal(c.buildObjects[2].x,redo?400:180)}
});

test('duplicated empty beds do not inherit planting receipts or irrigation timestamps',()=>{
 const c=fixture().ctx,bed={id:'empty',kind:'crop-bed',x:400,y:400,at:1,plantReceipts:['old'],growthCheckedAt:100,irrigated:true};
 c.buildObjects.push(bed);
 Object.assign(c,{W:1200,H:900,buildMode:{action:'copy',selected:'empty'},say:()=>{},recordBuild:()=>{}});
 vm.runInContext(html.slice(html.indexOf('function placeDecoration('),html.indexOf('function placeOpening(')),c);
 c.placeDecoration(480,400);
 const copy=c.buildObjects.at(-1);assert.notEqual(copy.id,bed.id);assert.equal(copy.kind,'crop-bed');
 for(const key of ['plantReceipts','growthCheckedAt','irrigated','crop','pendingCropAward'])assert.equal(copy[key],undefined);
 assert.deepEqual(bed.plantReceipts,['old']);
});

test('multiplayer accepts 1000 active objects and rolls back failed incoming saves',()=>{
 const c=fixture().ctx;c.buildObjects=[];c.validBuild=()=>true;c.say=()=>{};
 vm.runInContext(html.slice(html.indexOf('function handleBuildMessage(d){'),html.indexOf("const BUILD_HISTORY_KEY=")),c);
 const objects=Array.from({length:1001},(_,i)=>({id:'item-'+i,kind:'chair',x:100,y:100,at:1}));
 c.handleBuildMessage({type:'build-sync',objects});assert.equal(c.buildObjects.length,1000);
 c.saveBuild=()=>false;c.handleBuildMessage({type:'build-sync',objects:[{...objects[0],at:2,x:200}]});assert.equal(c.buildObjects[0].x,100);
 c.saveBuild=()=>true;c.handleBuildMessage({type:'build-sync',objects:[{...objects[0],at:2,deleted:true},objects[1000]]});
 assert.equal(c.buildObjects.filter(o=>!o.deleted).length,1000);assert.equal(c.buildObjects.length,1001);
});

test('undo at property capacity preserves history until a slot is freed',()=>{
 const c=fixture().ctx;
 c.buildObjects=Array.from({length:1000},(_,i)=>({id:'chair-'+i,kind:'chair',at:1}));
 const before={id:'removed',kind:'chair',at:1},after={...before,deleted:true,at:2},change={before,after};
 c.buildObjects.push(after);
 Object.assign(c,{buildHistory:[change],buildRedo:[],say:()=>{},saveBuildHistory:()=>{}});
 vm.runInContext(html.slice(html.indexOf('function undoBuild('),html.indexOf('function buildMenu()')),c);
 c.undoBuild();assert.equal(c.buildHistory.length,1);assert.equal(c.buildObjects.at(-1),after);
 c.buildObjects[0].deleted=true;c.undoBuild();assert.equal(c.buildHistory.length,0);assert.equal(c.buildRedo.length,1);assert.equal(c.buildObjects.filter(o=>!o.deleted).length,1000);
});

test('spatial irrigation matches brute force across a large branching property',()=>{
 const f=fixture(),c=f.ctx;
 c.buildObjects=[{id:'pump',kind:'water-pump',x:0,y:0}];
 for(let i=0;i<999;i++)c.buildObjects.push({id:'n'+i,kind:i%3===0?'crop-bed':'water-pipe',x:(i%40)*30-60,y:Math.floor(i/40)*30-60,deleted:i%17===0});
 const active=c.buildObjects.filter(o=>!o.deleted),queue=active.filter(o=>o.kind==='water-pump'),seen=new Set(queue.map(o=>o.id));
 for(let i=0;i<queue.length;i++)for(const p of active)if(p.kind==='water-pipe'&&!seen.has(p.id)&&c.dist(queue[i],p)<=44){seen.add(p.id);queue.push(p)}
 const expected=active.filter(o=>o.kind==='crop-bed'&&queue.some(p=>c.dist(p,o)<=44)).map(o=>o.id).sort();
 assert.deepEqual(f.wet().sort(),expected);
});
test('irrigation includes exact connection distance but excludes farther beds',()=>{
 const f=fixture();f.ctx.buildObjects=[{id:'p',kind:'water-pump',x:-44,y:0},{id:'a',kind:'crop-bed',x:0,y:0},{id:'b',kind:'crop-bed',x:0.01,y:0}];
 assert.deepEqual(f.wet(),['a']);
});

test('irrigation sends only changed crop records after initialization',()=>{
 const f=fixture(),c=f.ctx,sent=[];
 c.sendBuildSync=objects=>sent.push(objects.map(o=>o.id));
 f.tick();sent.length=0;f.tick();
 assert.equal(sent.length,1);assert.equal(JSON.stringify(sent[0]),'["bed"]');
 c.saveBuild=()=>false;f.tick();assert.equal(sent.length,1);
});

test('failed harvest acknowledgement save retains reward for retry',()=>{
 const c=fixture().ctx,sent=[];
 c.netRole='host';c.netConn={open:true,send:d=>sent.push(d)};
 const old={...c.buildObjects[2],crop:undefined,pendingCropAward:{token:'bed:1',room:'ABC123',item:'Carrot'}};
 c.buildObjects[2]=old;c.sendBuildSync=objects=>sent.push(objects);
 vm.runInContext(html.slice(html.indexOf('const receivedCropAwards=new Set();'),html.indexOf('function handleBuildMessage(d){')),c);
 c.saveBuild=()=>false;c.handleCropMessage({type:'crop-ack',token:'bed:1'});
 assert.equal(c.buildObjects[2],old);assert.equal(sent.length,0);
 c.saveBuild=()=>true;c.handleCropMessage({type:'crop-ack',token:'bed:1'});
 assert.equal(c.buildObjects[2].pendingCropAward,undefined);assert.equal(sent.length,1);assert.equal(sent[0].length,1);
 c.handleCropMessage({type:'crop-ack',token:'bed:1'});assert.equal(sent.length,1);
});

test('host rejects inherited crop identifiers and returns only stale bed state',()=>{
 const c=fixture().ctx,sent=[];c.netRole='host';c.netConn={open:true,send:d=>sent.push(d)};c.sendBuildSync=objects=>sent.push(objects);
 vm.runInContext(html.slice(html.indexOf('const receivedCropAwards=new Set();'),html.indexOf('function handleBuildMessage(d){')),c);
 c.handleCropMessage({type:'crop-plant',token:'invalid',crop:'constructor',id:'bed',expectedAt:1});
 assert.equal(sent.length,0);
 c.handleCropMessage({type:'crop-tend',id:'bed',expectedAt:0,planted:true});
 assert.equal(sent.length,1);assert.equal(sent[0].length,1);assert.equal(sent[0][0].id,'bed');
});

test('shared calendar rolls through hours, seasons and years deterministically',()=>{
 const c=vm.createContext({});
 vm.runInContext(html.slice(html.indexOf('function gameCalendar('),html.indexOf('function updateGameCalendar(')),c);
 const epoch=Date.UTC(2026,11,1),day=3600000;
 assert.equal(c.gameCalendar(epoch).season,'Birak');
 assert.equal(c.gameCalendar(epoch+day/2).hour,12);
 assert.equal(c.gameCalendar(epoch+day-1).minute,59);
 assert.equal(c.gameCalendar(epoch+day).seasonDay,2);
 for(const [i,season] of ['Birak','Bunuru','Djeran','Makuru','Djilba','Kambarang'].entries()){
  assert.equal(c.gameCalendar(epoch+i*15*day).season,season);
  assert.equal(c.gameCalendar(epoch+i*15*day).seasonDay,1);
 }
 assert.equal(c.gameCalendar(epoch+90*day).year,2);
 assert.equal(c.gameCalendar(epoch+90*day).season,'Birak');
 assert.equal(c.gameCalendar(epoch-1).day,1);
});

test('seasonal visuals have bounded lighting and deterministic weather',()=>{
 const c=vm.createContext({});
 for(const [start,end] of [['function seasonalPalette(','function daylightOpacity('],['function daylightOpacity(','function drawDaylight(')]]) {
 const a=html.indexOf(start),b=html.indexOf(end,a);assert.ok(a>=0&&b>a);vm.runInContext(html.slice(a,b),c);
 }
 assert.equal(c.daylightOpacity(0,0),.38);
 assert.equal(c.daylightOpacity(12,0),0);
 assert.ok(c.daylightOpacity(6,0)>0&&c.daylightOpacity(6,0)<.38);
 assert.equal(c.daylightOpacity(21,0),.38);
 const seasons=['Birak','Bunuru','Djeran','Makuru','Djilba','Kambarang'];
 const counts=seasons.map(season=>Array.from({length:101},(_,i)=>c.seasonalWeather({season,day:i+1})).filter(w=>w==='rain').length);
 assert.ok(counts[3]>counts[0]&&counts[4]>counts[1]);
 assert.equal(new Set(seasons.map(s=>c.seasonalPalette(s)[0])).size,6);
});
