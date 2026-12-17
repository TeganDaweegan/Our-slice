const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const html=readFileSync(join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('const NORTH_W79='),end=html.indexOf('function northFound77',start);
assert.ok(start>=0&&end>start);
const names=['Marri gumnut','Karri leaf','Banksia cone','Granite pebble','Fallen twig','Paperbark fragment'];
const map=new Function('northItems77',html.slice(start,end)+';return {w:NORTH_W79,h:NORTH_H79,northTargets77,northView79,northFindNear79};')(names);
test('Fiddlepeen spans nearly four screens with a bounded camera',()=>{
 assert.ok(map.w*map.h>3.5*640*450);
 assert.deepEqual(map.northView79({x:.02,y:.02},640,450),{x:0,y:0});
 assert.deepEqual(map.northView79({x:.98,y:.98},640,450),{x:600,y:450});
});
test('six reachable finds are spread out, repeatable for a day and rearranged the next',()=>{
 const day=map.northTargets77(1),tomorrow=map.northTargets77(2);
 assert.deepEqual(day,map.northTargets77(1));
 assert.notDeepEqual(day,tomorrow);
 assert.deepEqual(day.map(t=>t.name),names);
 for(const d of [1,2,17,100,366])for(const [i,a] of map.northTargets77(d).entries()){
  assert.ok(a.x>map.w*.04&&a.x<map.w*.96&&a.y>map.h*.09&&a.y<map.h*.95);
  for(const b of map.northTargets77(d).slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>100);
 }
});
test('the Karri leaf cannot be collected from camp, but is reachable from the first view',()=>{
 const targets=map.northTargets77(1),camp={x:.5,y:.65},leaf=targets[1];
 assert.equal(map.northFindNear79(camp,[],targets),undefined);
 const view=map.northView79(camp,640,450);
 assert.ok(leaf.x-view.x>=0&&leaf.x-view.x<=640&&leaf.y-view.y>=0&&leaf.y-view.y<=450);
 const approach={x:leaf.x/map.w,y:leaf.y/map.h};
 assert.equal(map.northFindNear79(approach,[],targets).name,'Karri leaf');
 assert.equal(map.northFindNear79(approach,['Karri leaf'],targets),undefined);
});
