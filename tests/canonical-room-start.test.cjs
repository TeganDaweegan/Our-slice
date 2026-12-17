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
    connect(id){const handlers={};return this.connection={id, on(n,fn){handlers[n]=fn},emit(n){handlers[n]?.()},close(){this.closed=true}}}
  }
  const ctx = vm.createContext({ Peer, window:{Peer}, setTimeout(fn){const id=++next;timers.set(id,fn);return id},clearTimeout(id){timers.delete(id)},
    messages, dialogs, roadTrip:null, leaveWorldClock77(){}, panel:{style:{}},
    document:{getElementById(){return {}}}, open(_,html){dialogs.push(html)}
  });
  function load(start,end){const a=source.indexOf(start), b=source.indexOf(end,a);assert.ok(a>=0&&b>a);vm.runInContext(source.slice(a,b),ctx)}
  load('const NET_PREFIX=', 'const netButton=');
  vm.runInContext('const netStatus={set textContent(s){messages.push(s)}};let flyPartner77;',ctx);
  load('function netSay(', 'function pendingTransactionsPanel78(');
  load('function netCreate(', 'function netPosition(');
  vm.runInContext('function netAttach(c){netConn=c;netSay("connecting to Tegan…")}',ctx);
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

test('a stalled first join closes the attempt and permits a fresh retry with the same code',()=>{
 const f=fixture();f.ctx.netJoin('abc123');f.peers[0].emit('open');
 assert.match(f.messages.at(-1), /connecting to Tegan/);
 const first=f.peers[0].connection;
 f.expire();
 assert.match(f.messages.at(-1),/Trying the same room again/);
 assert.ok(first.closed);
 assert.equal(f.peers[0].connection.id,first.id);
 f.expire();
 const recovery = f.messages.at(-1);
 assert.match(recovery, /Could not connect/);
 assert.match(recovery, /Join as Kieran/);
 assert.match(recovery, /Your code is still entered/);
 assert.equal(f.peers[0].closed,true);
 assert.equal(f.peers[0].connection.closed,true);
 f.ctx.netJoin('abc123');f.peers[1].emit('open');
 assert.equal(f.peers[1].connection.id,f.peers[0].connection.id);
 f.peers[0].emit('error',{type:'network'});f.peers[0].connection.emit('open');
 assert.equal(f.timers.size,1);
 f.peers[1].connection.emit('open');
 assert.equal(f.timers.size,0);
 assert.equal(f.peers[1].closed,undefined);
});

test('missing rooms end the pending join with useful feedback; opened peers stay intact',()=>{
 const f=fixture();f.ctx.netJoin('abc123');f.peers[0].emit('open');
 f.peers[0].emit('error',{type:'peer-unavailable'});
 assert.match(f.messages.at(-1), /Room not found.*Check the code/);
 assert.equal(f.timers.size,0);
 f.ctx.netJoin('abc123');f.peers[1].emit('open');f.peers[1].connection.emit('open');
 f.peers[1].emit('error',{type:'network'});
 assert.equal(f.peers[1].closed,undefined);
});

test('repeated taps on the same room keep the original pending peer and timeout',()=>{
 const f=fixture();
 f.ctx.netJoin('abc123');
 const [timer]=f.timers.keys();
 f.ctx.netJoin(' ABC123 ');
 assert.equal(f.peers.length,1);
 assert.equal(f.timers.has(timer),true);
 f.peers[0].emit('open');
 const [linkTimer]=f.timers.keys();
 f.ctx.netJoin('abc123');
 assert.equal(f.peers.length,1);
 assert.equal(f.peers[0].connection.closed,undefined);
 assert.equal(f.timers.size,1);
 assert.equal(f.timers.has(linkTimer),true);
 // Correcting a different room code still starts a new attempt.
 f.ctx.netJoin('def456');
 assert.equal(f.peers.length,2);
 assert.equal(f.peers[0].closed,true);
 assert.equal(f.timers.has(linkTimer),false);
});

test('manual retry after guest recovery expires names the current Start Menu path',()=>{
 const start=source.indexOf('function queueGuestRecovery78('),end=source.indexOf('function netAttach(',start);
 assert.ok(start>=0&&end>start);
 const messages=[],peer={};
 let cleaned=0;
 const context=vm.createContext({netPeer:peer,netRoom:'QA0001',
  guestRecovery78:{peer,room:'QA0001',timer:null,until:0},
  cancelGuestRecovery78(){cleaned++},netSay(text){messages.push(text)},
  setTimeout(){assert.fail('Expired guest recovery should not retry automatically')}
 });
 vm.runInContext(source.slice(start,end)+';queueGuestRecovery78();',context);
 assert.equal(cleaned,1);
 assert.match(messages.at(-1),/Menu, Start Menu, Play together, then Join room · Kieran/);
 assert.match(messages.at(-1),/same code/);
 assert.doesNotMatch(messages.at(-1),/Open Multiplayer/);
});
