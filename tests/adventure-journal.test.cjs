const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','test-7-14.html'),'utf8');
const a=html.indexOf('function journal(){'),b=html.indexOf('function nearVan()',a);
assert.ok(a>=0&&b>a);
const source=html.slice(a,b);
const fishingSpecies=['Australian herring','Yellowfin whiting','Southern garfish','Silver trevally'];

test('journal displays all regions without changing saved data',()=>{
 let output='',writes=0;
 const ctx={
  fishingSpecies,
  player:{x:0,y:0},
  scene:'bush',finds:[{n:'Fallen branch'},{n:'Old tin'}],taken:new Set([0]),spots:[{n:'Campervan'},{n:'Secret clearing'}],discovered:new Set([0]),
  foreshoreFound:new Set(['Jetty']),fishCaught:{'Australian herring':2},jettyWalked:true,trainRides:3,
  buildObjects:[{id:1},{id:2,deleted:true}],cafeGames:4,cafeBest:2,
  escapeHtml:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;'),
  open:(title,body)=>{output=title+' '+body},
  panel:{querySelectorAll(){return []}},
  testStorage:{setItem(){writes++}}
 };
 vm.runInNewContext(source+'\njournal()',ctx,{timeout:1000});
 for(const expected of ['Bush property','Goose Café','Busselton coast','Campervan','Undiscovered location','Jetty','Australian herring ×2','Train rides: 3','Placed building objects: 1','1 bush landmarks still to discover.','Bush finds · 1 of 2 collected','1 finds still to collect.'])assert.ok(output.includes(expected),expected);
 assert.equal(writes,0);
});
test('journal escapes discovered names and fish labels',()=>{
 let output='';
 const ctx={
  fishingSpecies,
  player:{x:0,y:0},
  finds:[{n:'Fallen branch'},{n:'Old tin'}],taken:new Set([0]),spots:[{n:'<img>'}],discovered:new Set([0]),foreshoreFound:new Set(['<script>']),
  fishCaught:{'<fish>':1,'Australian herring':1},jettyWalked:false,trainRides:0,
  buildObjects:[],cafeGames:0,cafeBest:0,
  escapeHtml:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;'),
  open:(title,body)=>{output=body},panel:{querySelectorAll(){return []}}
 };
 vm.runInNewContext(source+'\njournal()',ctx,{timeout:1000});
 assert.ok(output.includes('&lt;img>'));
 assert.ok(output.includes('&lt;script>'));
 assert.ok(output.includes('Australian herring'));
 assert.ok(!output.includes('<fish>'));
 assert.ok(!output.includes('<script>'));
});

test('completed bush exploration shows a completion message',()=>{
 let output='';
 const ctx={
  fishingSpecies,
  player:{x:0,y:0},
  finds:[{n:'Fallen branch'},{n:'Old tin'}],taken:new Set([0]),spots:[{n:'Campervan'}],discovered:new Set([0]),foreshoreFound:new Set(),
  fishCaught:{},jettyWalked:false,trainRides:0,buildObjects:[],
  cafeGames:0,cafeBest:0,escapeHtml:String,
  open:(title,body)=>{output=body},panel:{querySelectorAll(){return []}}
 };
 vm.runInNewContext(source+'\njournal()',ctx,{timeout:1000});
 assert.ok(output.includes('1 of 1 landmarks'));
 assert.ok(output.includes('All bush landmarks discovered.'));
});

test('discovered landmark has a visit action; undiscovered landmark does not',()=>{
 let output='',buttons=[];
 const ctx={
  fishingSpecies,
  player:{x:0,y:0},
  finds:[{n:'Fallen branch'},{n:'Old tin'}],taken:new Set([0]),spots:[{n:'Campervan',x:660,y:590},{n:'Hidden',x:900,y:900}],
  discovered:new Set([0]),foreshoreFound:new Set(),fishCaught:{},
  jettyWalked:false,trainRides:0,buildObjects:[],cafeGames:0,cafeBest:0,
  escapeHtml:String,open:(title,body)=>{output=body},
  panel:{querySelectorAll(){return buttons}}
 };
 vm.runInNewContext(source+'\njournal()',ctx,{timeout:1000});
 assert.equal((output.match(/data-journal-visit=/g)||[]).length,1);
 assert.ok(output.includes('data-journal-visit="0"'));
 assert.ok(!output.includes('data-journal-visit="1"'));
});

test('visit action moves player and Aggie to a discovered landmark',()=>{
 let output='',message='',hudCalls=0;
 const button={dataset:{journalVisit:'0'},onclick:null};
 const panel={style:{display:'block'},querySelectorAll(){return [button]}};
 const player={x:0,y:0},dog={x:0,y:0};
 const ctx={
  fishingSpecies,
  player:{x:0,y:0},
  finds:[{n:'Fallen branch'},{n:'Old tin'}],taken:new Set([0]),spots:[{n:'Campervan',x:660,y:590}],discovered:new Set([0]),
  foreshoreFound:new Set(),fishCaught:{},jettyWalked:false,trainRides:0,
  buildObjects:[],cafeGames:0,cafeBest:0,escapeHtml:String,
  open:(title,body)=>{output=body},panel,player,dog,scene:'cafe',
  hud(){hudCalls++},say(s){message=s},setScene(v){ctx.scene=v;panel.style.display='none'},save(){ctx.saved=true}
 };
 vm.runInNewContext(source+'\njournal()',ctx,{timeout:1000});
 assert.equal(typeof button.onclick,'function');
 button.onclick();
 assert.equal(ctx.scene,'bush');
 assert.equal(player.x,615);
 assert.equal(player.y,545);
 assert.equal(dog.x,639);
 assert.equal(dog.y,560);
 assert.equal(panel.style.display,'none');
 assert.equal(hudCalls,1);
 assert.equal(ctx.saved,true);
 assert.equal(message,'Visiting Campervan.');
});

test('invalid landmark coordinates cannot trigger travel or saving',()=>{
 const button={dataset:{journalVisit:'0'},onclick:null};
 let transitions=0,saves=0;
 const ctx={
  fishingSpecies,
  player:{x:0,y:0},
  finds:[{n:'Fallen branch'},{n:'Old tin'}],taken:new Set([0]),spots:[{n:'Invalid',x:NaN,y:590}],discovered:new Set([0]),
  foreshoreFound:new Set(),fishCaught:{},jettyWalked:false,trainRides:0,
  buildObjects:[],cafeGames:0,cafeBest:0,escapeHtml:String,
  open(){},panel:{querySelectorAll(){return [button]}},
  setScene(){transitions++},save(){saves++},player:{x:10,y:10},dog:{x:20,y:20},
  hud(){},say(){}
 };
 vm.runInNewContext(source+'\njournal()',ctx,{timeout:1000});
 button.onclick();
 assert.equal(transitions,0);
 assert.equal(saves,0);
 assert.equal(ctx.player.x,10);
 assert.equal(ctx.dog.x,20);
});

test('journal shows completed scavenging and hides names of uncollected finds',()=>{
 let output='';
 const ctx={
  fishingSpecies,
  player:{x:0,y:0},
  finds:[{n:'Fallen branch'},{n:'Secret tin'}],taken:new Set([0,1]),
  spots:[],discovered:new Set(),foreshoreFound:new Set(),fishCaught:{},
  jettyWalked:false,trainRides:0,buildObjects:[],cafeGames:0,cafeBest:0,
  escapeHtml:String,open:(title,body)=>{output=body},
  panel:{querySelectorAll(){return []}}
 };
 vm.runInNewContext(source+'\njournal()',ctx,{timeout:1000});
 assert.ok(output.includes('Bush finds · 2 of 2 collected'));
 assert.ok(output.includes('All bush finds collected.'));
 ctx.taken=new Set([0]);
 vm.runInNewContext(source+'\njournal()',ctx,{timeout:1000});
 assert.ok(output.includes('Undiscovered find'));
 assert.ok(!output.includes('Secret tin'));
});

test('scavenger clue points toward the nearest landmark without revealing item name',()=>{
 let output='';
 const ctx={
  fishingSpecies,
  player:{x:0,y:0},
  spots:[{n:'Campervan',x:100,y:100},{n:'Granite lookout',x:900,y:900}],
  discovered:new Set(),finds:[{n:'Hidden bottle',x:890,y:910}],
  taken:new Set(),foreshoreFound:new Set(),fishCaught:{},
  jettyWalked:false,trainRides:0,buildObjects:[],cafeGames:0,cafeBest:0,
  escapeHtml:String,open:(title,body)=>{output=body},
  panel:{querySelectorAll(){return []}}
 };
 vm.runInNewContext(source+'\njournal()',ctx,{timeout:1000});
 assert.ok(output.includes('Try searching around Granite lookout.'));
 assert.ok(!output.includes('Hidden bottle'));
 ctx.taken.add(0);
 vm.runInNewContext(source+'\njournal()',ctx,{timeout:1000});
 assert.ok(output.includes('You have collected everything currently hidden on the bush block.'));
});

test('scavenger clue follows the closest uncollected item as player moves',()=>{
 let output='';
 const ctx={
  fishingSpecies,
  player:{x:100,y:100},spots:[{n:'Campervan',x:100,y:100},{n:'Granite lookout',x:900,y:900}],
  finds:[{n:'Branch',x:120,y:110},{n:'Bottle',x:890,y:910}],
  taken:new Set(),discovered:new Set(),foreshoreFound:new Set(),fishCaught:{},
  jettyWalked:false,trainRides:0,buildObjects:[],cafeGames:0,cafeBest:0,
  escapeHtml:String,open:(title,body)=>{output=body},
  panel:{querySelectorAll(){return []}}
 };
 vm.runInNewContext(source+'\njournal()',ctx,{timeout:1000});
 assert.ok(output.includes('Try searching around Campervan.'));
 ctx.player={x:900,y:900};
 vm.runInNewContext(source+'\njournal()',ctx,{timeout:1000});
 assert.ok(output.includes('Try searching around Granite lookout.'));
});
