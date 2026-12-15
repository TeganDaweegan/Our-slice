const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const source = readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
function fixture() {
  const messages=[], peers=[], timers=new Map(), dialogs=[];
  let next=0;
  class Peer {
    handlers={};
    constructor(){peers.push(this)}
    on(name, fn){this.handlers[name]=fn}
    emit(name, value){this.handlers[name]?.(value)}
    destroy(){this.closed=true}
  }
  const ctx = vm.createContext({ Peer, window:{Peer}, setTimeout(fn){const id=++next;timers.set(id,fn);return id},clearTimeout(id){timers.delete(id)},
    messages, dialogs, roadTrip:null, leaveWorldClock77(){}, panel:{style:{}},
    document:{getElementById(){return {}}}, open(_,html){dialogs.push(html)}
  });
  function load(start,end){const a=source.indexOf(start), b=source.indexOf(end,a);assert.ok(a>=0&&b>a);vm.runInContext(source.slice(a,b),ctx)}
  load('const NET_PREFIX=', 'const netButton=');
  vm.runInContext('const netStatus={set textContent(s){messages.push(s)}};let flyPartner77;',ctx);
  load('function netSay(', 'function pendingTransactionsPanel78(');
  load('function netCreate(', 'function netJoin(');
  return {ctx,messages,peers,timers,dialogs,start(){ctx.netCreate()},expire(){assert.equal(timers.size,1);[...timers.values()][0]()}};
}
test('a stalled room start times out and a fresh attempt can create a room',()=>{
 const f=fixture();f.start();f.expire();
 assert.match(f.messages.at(-1), /no reply.*Try Create room again/);
 assert.equal(f.peers[0].closed,true);
 assert.equal(f.timers.size,0);
 f.start();f.peers[0].emit('open');assert.equal(f.dialogs.length,0);
 f.peers[1].emit('open');
 assert.match(f.messages.at(-1), /WAITING · code [A-Z0-9]{6}/);
 assert.equal(f.dialogs.length,1);assert.equal(f.timers.size,0);
});
test('startup error cancels only the current attempt and preserves its error message',()=>{
 const f=fixture();f.start();f.start();
 f.peers[0].emit('error',{type:'stale'});assert.match(f.messages.at(-1), /creating room/);
 f.peers[1].emit('error',{type:'network'});assert.match(f.messages.at(-1), /room error: network/);
 assert.equal(f.timers.size,0);assert.equal(f.peers[1].closed,true);
});
test('signalling errors after opening do not tear down an established room',()=>{
 const f=fixture();f.start();f.peers[0].emit('open');f.peers[0].emit('error',{type:'network'});
 assert.equal(f.peers[0].closed,undefined);assert.equal(f.timers.size,0);
});

test('the playtest serves its pinned multiplayer client with the game',()=>{
 const file = require('node:path').join(__dirname, '../vendor/peerjs-1.5.5.min.js');
 const { createHash } = require('node:crypto');
 assert.match(source, /<script src="\.\/vendor\/peerjs-1\.5\.5\.min\.js" defer><\/script>/);
 assert.doesNotMatch(source, /<script[^>]+unpkg[^>]+peerjs/);
 assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), '7604d8c31bec4f134b0d15c2d80b1d095ea18af005354f439f14291fcd7b4168');
});
