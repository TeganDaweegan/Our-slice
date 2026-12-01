const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','test-7-14.html'),'utf8');
const a=html.indexOf('function discoverCoast('),b=html.indexOf('function handleProgressMessage(',a);
assert.ok(a>=0&&b>a);
const source=html.slice(a,b);
test('new coast discoveries are shared once',()=>{
 const foreshoreFound=new Set(['Jetty entrance']);
 let sends=0,saves=0;
 const ctx={foreshoreFound,sendProgress(){sends++},cafeSave(){saves++}};
 const result=vm.runInNewContext(source+'\n[discoverCoast("Cuntown beach"),discoverCoast("Cuntown beach"),discoverCoast("Jetty entrance")]',ctx,{timeout:1000});
 assert.deepEqual(Array.from(result),[true,false,false]);
 assert.equal(sends,1);
 assert.equal(saves,1);
 assert.deepEqual([...foreshoreFound],['Jetty entrance','Cuntown beach']);
});
test('foreshore interaction uses shared discovery helper',()=>{
 const start=html.indexOf('function foreshoreInteract(){');
 const end=html.indexOf('function sendProgress(){',start);
 assert.ok(start>=0&&end>start);
 const body=html.slice(start,end);
 assert.match(body,/discoverCoast\('Underwater observatory'\)/);
 assert.match(body,/discoverCoast\('Jetty train'\)/);
 assert.match(body,/discoverCoast\('Cuntown beach'\)/);
 assert.match(body,/discoverCoast\('Goose Café'\)/);
});

test('walking across jetty shares entrance, end, and completed walk without frame spam',()=>{
 const marker="if(foreshore.x>JETTY_END-200&&foreshore.x<JETTY_END+50)";
 const start=html.indexOf(marker);
 const end=html.indexOf("if(!roadTrip",start);
 assert.ok(start>=0&&end>start);
 const snippet=html.slice(start,end).trim().replace(/}\s*$/, '');
 const found=new Set();
 let sends=0;
 const ctx={
  foreshore:{x:750},JETTY_END:2100,jettyWalked:false,
  discoverCoast(name){if(found.has(name))return false;found.add(name);sends++;return true},
  sendProgress(){sends++},cafeSave(){}
 };
 vm.runInNewContext(snippet,ctx,{timeout:1000});
 vm.runInNewContext(snippet,ctx,{timeout:1000});
 assert.deepEqual([...found],['Jetty entrance']);
 assert.equal(sends,1);
 ctx.foreshore.x=2010;
 vm.runInNewContext(snippet,ctx,{timeout:1000});
 vm.runInNewContext(snippet,ctx,{timeout:1000});
 assert.deepEqual([...found],['Jetty entrance','Jetty end']);
 assert.equal(ctx.jettyWalked,true);
 assert.equal(sends,3);
});
