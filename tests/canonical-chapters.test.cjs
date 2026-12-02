const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('function recoveryChapters78('),end=html.indexOf('function chooseRecovery78(',start);
assert.ok(start>=0&&end>start);
const chapter={name:'Camping',date:'2026-12-02',data:{format:'our-slice-backup',version:1,bush:{},cafe:{},foreshore:{}}};
function setup(initial=[]){
 const store=new Map([['slots',JSON.stringify(initial)],['active','unchanged']]);
 const c={SLOT_KEY:'slots',validBuild:o=>!!o?.id,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}};
 vm.createContext(c);vm.runInContext(html.slice(start,end),c);return {c,store};
}
test('chapter-only preview backup is discoverable',()=>{
 const {c}=setup();
 const rows=c.recoveryChapters78({'our-slice-preview-7-7::our-slice-save-slots-v1':JSON.stringify([chapter,{data:{}}])});
 assert.equal(rows.length,1);assert.equal(rows[0].name,'Camping');
});
test('copy preserves existing chapters and active progress, rejects duplicate',()=>{
 const existing={...chapter,name:'Existing'};
 const {c,store}=setup([existing]);
 assert.equal(c.importRecoveryChapter78(chapter),true);
 assert.equal(c.importRecoveryChapter78(chapter),false);
 assert.deepEqual(JSON.parse(store.get('slots')),[existing,chapter]);
 assert.equal(store.get('active'),'unchanged');
});
test('full chapter list is never truncated',()=>{
 const {c,store}=setup(Array.from({length:12},(_,i)=>({...chapter,name:String(i)})));
 const before=store.get('slots');
 assert.throws(()=>c.importRecoveryChapter78(chapter),/full/);
 assert.equal(store.get('slots'),before);
});
