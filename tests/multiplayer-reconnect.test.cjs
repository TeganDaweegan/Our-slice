const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','test-7-14.html'),'utf8');
const start=html.indexOf('function netAttach(c){');
const end=html.indexOf('function netCreate(){',start);
assert.ok(start>=0&&end>start);
const code=html.slice(start,end);
function harness(){
 const ctx={netConn:null,netRole:'host',netRoom:'ABC123',netRemote:{scene:'bush'},panel:{style:{display:'block'}},calls:[],
 netSay(s){ctx.calls.push(s)},netSend(){},sendProgress(){},sendBuildSync(){},sharedGame:null,
 handleBuildMessage(){return false},handleProgressMessage(){return false},handleTravelMessage(){return false},handleSharedMessage(){return false}};
 vm.createContext(ctx);vm.runInContext(code,ctx);
 const connection=()=>{const handlers={};return {on(k,fn){handlers[k]=fn},emit(k,...args){handlers[k]?.(...args)}}};
 return {ctx,connection};
}
test('old peer close cannot disconnect replacement peer',()=>{
 const {ctx,connection}=harness(),old=connection(),replacement=connection();
 ctx.netAttach(old);ctx.netAttach(replacement);
 old.emit('close');
 assert.equal(ctx.netConn,replacement);
 assert.equal(ctx.netRemote.scene,'bush');
 replacement.emit('close');
 assert.equal(ctx.netConn,null);
 assert.equal(ctx.netRemote,null);
});
test('stale peer error is ignored while current peer error is reported',()=>{
 const {ctx,connection}=harness(),old=connection(),replacement=connection();
 ctx.netAttach(old);ctx.netAttach(replacement);
 const count=ctx.calls.length;
 old.emit('error',{type:'network'});
 assert.equal(ctx.calls.length,count);
 replacement.emit('error',{type:'network'});
 assert.match(ctx.calls.at(-1),/connection error: network/);
});
