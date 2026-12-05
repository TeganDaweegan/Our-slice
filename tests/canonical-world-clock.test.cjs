const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const html = readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const start = html.indexOf('const WORLD_DAY_MS77=');
const end = html.indexOf('function arriveAtIntroHome77(', start);
const begin = html.indexOf('function isWorldClock77(');
const finish = html.indexOf('const nativeWildlife', begin);
assert.ok(start > 0 && end > start && begin > end && finish > begin);
const day = 3600000;
function makeTab({saved={}, role=null, connected=false, readonly=false, now=Date.UTC(2026,11,1)}={}) {
 const messages=[], events=[];
 let disk = saved;
 const ctx=vm.createContext({
  netRole:role, netConn:{open:connected}, restoringChapter:false, document:{hidden:false},
  panel:{style:{}}, say:message=>messages.push(message), sendShared:event=>events.push(event),
  cafeSaveData:()=>({...disk,worldClockMs77:Math.round(run('worldClockMs77'))}),
  localStorage:{setItem(key,data){assert.equal(key,'our-slice-cafe-v1');if(readonly)throw Error('full');disk=JSON.parse(data)}},
  saved, now,
 });
 const run=code=>vm.runInContext(code,ctx);
 run(html.slice(start,end)+html.slice(begin,finish)+'; worldClockMs77=initialWorldClock77(saved,now);');
 return {run,ctx,messages,events,save:()=>disk,calendar:()=>run('gameCalendar()')};
}
test('clock advances with active frames and pauses through hidden and suspended time',()=>{
 const t=makeTab();
 assert.equal(t.calendar().hour,6);
 t.run('tickWorldClock77(100); tickWorldClock77(600); tickWorldClock77(1000,true); tickWorldClock77(28801000); tickWorldClock77(28801500);');
 assert.equal(t.run('worldClockMs77'),day/4+1000);
 t.run('tickWorldClock77(90000000);');
 assert.equal(t.run('worldClockMs77'),day/4+1000);
});
test('legacy save retains its current day once, upgraded save does not tick while closed',()=>{
 const t=makeTab({saved:{scene:'northcliffe'},now:Date.UTC(2026,11,1,8)});
 assert.equal(t.calendar().day,9);
 t.run('saveWorldClock77()');
 const reopened=makeTab({saved:t.save(),now:Date.UTC(2026,11,1,16)});
 assert.equal(reopened.calendar().day,9);
 assert.equal(reopened.save().scene,'northcliffe');
});
test('sleep advances just one day to dawn, saves it, and rolls back if storage fails',()=>{
 const t=makeTab({saved:{worldClockMs77:14.8*day}});
 assert.equal(t.run('sleepWorldClock77()'),true);
 assert.equal(t.calendar().day,16);
 assert.equal(t.calendar().hour,6);
 assert.equal(t.calendar().season,'Bunuru');
 assert.equal(t.save().worldClockMs77,15.25*day);
 const blocked=makeTab({saved:{worldClockMs77:day},readonly:true});
 assert.equal(blocked.run('sleepWorldClock77()'),false);
 assert.equal(blocked.calendar().day,2);
 assert.match(blocked.messages[0],/Could not save/);
});
test('guest follows the host, rejects stale clock packets, and cannot double-advance the room',()=>{
 const host=makeTab({role:'host',connected:true,saved:{worldClockMs77:95*day}});
 const guest=makeTab({role:'guest',connected:true});
 host.run('sendWorldClock77(); sleepWorldClock77()');
 for(const packet of [...host.events,host.events[0]]) {
  guest.ctx.incoming=packet;
  assert.equal(guest.run('handleWorldClock77(incoming)'),true);
 }
 assert.equal(guest.calendar().day,host.calendar().day);
 assert.equal(guest.calendar().year,2);
 assert.equal(guest.run('sleepWorldClock77()'),false);
 assert.equal(guest.events.length,0);
 guest.run('leaveWorldClock77();netConn.open=false;');
 assert.equal(guest.calendar().day,host.calendar().day);
 assert.equal(guest.save().worldClockMs77,96.25*day);
});
test('a locally more advanced guest save is not rewound on disconnect',()=>{
 const guest=makeTab({role:'guest',connected:true,saved:{worldClockMs77:10*day}});
 assert.equal(guest.run("handleWorldClock77({type:'world-clock77',elapsed:3600000})"),true);
 assert.equal(guest.calendar().day,2);
 guest.run('leaveWorldClock77();netConn.open=false;');
 assert.equal(guest.calendar().day,11);
});

test('a guest chapter or portable backup records the shared day alongside personal progress',()=>{
 const t=makeTab({role:'guest',connected:true,saved:{worldClockMs77:day/4}});
 const saveStart=html.indexOf('function currentSaveData(');
 const saveEnd=html.indexOf('function makeBackup(',saveStart);
 assert.ok(saveStart>0&&saveEnd>saveStart);
 t.ctx.bushSaveData=()=>({northSearch:{day:8,found:['Karri leaf']}});
 Object.assign(t.ctx,{foreshoreSaveData:()=>({}),buildObjects:[],buildHistory:[],buildRedo:[],econ77:{},hostReceiptsSaveData78:()=>({})});
 t.ctx.cafeSaveData=clock=>({worldClockMs77:Math.round(clock??t.run('worldClockMs77'))});
 t.run(html.slice(saveStart,saveEnd));
 t.run("handleWorldClock77({type:'world-clock77',elapsed:26100000})");
 const backup=t.run('currentSaveData()');
 const restored=makeTab({saved:backup.cafe,now:Date.UTC(2026,11,2,8)});
 assert.equal(restored.calendar().day,backup.bush.northSearch.day);
 assert.equal(t.run('worldClockMs77'),day/4,'capturing a backup does not alter the independent calendar');
});
