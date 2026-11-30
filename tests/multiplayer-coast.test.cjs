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
 let sends=0;
 const ctx={foreshoreFound,sendProgress(){sends++}};
 const result=vm.runInNewContext(source+'\n[discoverCoast("Cuntown beach"),discoverCoast("Cuntown beach"),discoverCoast("Jetty entrance")]',ctx,{timeout:1000});
 assert.deepEqual(Array.from(result),[true,false,false]);
 assert.equal(sends,1);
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
