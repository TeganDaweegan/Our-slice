const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'test-7-14.html'), 'utf8');
const start = html.indexOf('function restoreSave(data){');
const end = html.indexOf('\nfunction backupPanel()', start);
assert.ok(start >= 0 && end > start, 'restore function exists');
const restoreSource = html.slice(start, end);

const original = () => ({
  'our-slice-build-v1': JSON.stringify([{id:'house',kind:'room'}]),
  'our-slice-build-history-v1': JSON.stringify({undo:[{id:'before'}],redo:[]}),
  'our-slice-bush-v2': '{"x":12}',
  'our-slice-cafe-v1': '{"visited":true}',
  'our-slice-foreshore-v1': '{"visited":true}',
  'our-slice-economy-77': '{"money":754}'
});
const chapter = () => ({
  format:'our-slice-backup',version:1,
  bush:{x:50},cafe:{visited:true},foreshore:{visited:true},
  build:[{id:'house',kind:'room'}],buildHistory:{undo:[],redo:[]},
  economy77:{money:754}
});

function simulate(data, initial=original(), accept=true) {
  const store = new Map(Object.entries(initial));
  let writes=0, reloads=0, confirmations=0;
  const storage={
    getItem(key){return store.has(key)?store.get(key):null},
    setItem(key,value){writes++;store.set(key,String(value))}
  };
  const ctx={
    testStorage:storage,BUILD_KEY:'our-slice-build-v1',ECON77_KEY:'our-slice-economy-77',
    restoreName77:'Test chapter',restoringChapter77:false,
    confirm(){confirmations++;return accept},
    location:{reload(){reloads++}}
  };
  vm.runInNewContext(restoreSource+'\nrestoreSave(input)',{...ctx,input:data},{timeout:1000});
  return {store,writes,reloads,confirmations};
}

test('invalid chapter building records do not mutate existing storage',()=>{
  const bad=chapter();bad.build=[null];
  assert.throws(()=>simulate(bad),/Invalid save/);
});

test('invalid undo history does not mutate existing storage',()=>{
  const bad=chapter();bad.buildHistory={undo:null,redo:[]};
  assert.throws(()=>simulate(bad),/Invalid save/);
});

test('missing building snapshot cannot overwrite an existing house',()=>{
  const bad=chapter();delete bad.build;
  assert.throws(()=>simulate(bad),/older chapter has no building snapshot/);
});

test('rejected empty-property chapter leaves existing house intact',()=>{
  const before=original();const bad=chapter();bad.build=[];
  const result=simulate(bad,before,false);
  assert.equal(result.writes,0);
  assert.equal(result.reloads,0);
  assert.equal(result.confirmations,1);
  assert.equal(result.store.get('our-slice-build-v1'),before['our-slice-build-v1']);
});

test('valid chapter writes pre-restore snapshot before replacing progress',()=>{
  const before=original();
  const result=simulate(chapter(),before);
  assert.equal(result.reloads,1);
  const saved=JSON.parse(result.store.get('our-slice-pre-restore-77'));
  assert.equal(saved.entries['our-slice-build-v1'],before['our-slice-build-v1']);
  assert.equal(saved.entries['our-slice-economy-77'],before['our-slice-economy-77']);
  assert.equal(JSON.parse(result.store.get('our-slice-build-v1'))[0].id,'house');
});

test('corrupted current building JSON cannot be overwritten by a valid chapter',()=>{
  const before=original();before['our-slice-build-v1']='{damaged';
  const store=new Map(Object.entries(before));
  let writes=0;
  const ctx={
    testStorage:{getItem(k){return store.has(k)?store.get(k):null},setItem(){writes++}},
    BUILD_KEY:'our-slice-build-v1',ECON77_KEY:'our-slice-economy-77',
    restoreName77:'Test',restoringChapter77:false,
    confirm(){throw Error('should not confirm')},location:{reload(){throw Error('should not reload')}},
    input:chapter()
  };
  assert.throws(()=>vm.runInNewContext(restoreSource+'\nrestoreSave(input)',ctx,{timeout:1000}),/Current building data could not be read/);
  assert.equal(writes,0);
  assert.equal(store.get('our-slice-build-v1'),'{damaged');
  assert.equal(ctx.restoringChapter77,false);
});

test('legacy chapter without building snapshot preserves deleted records and undo history',()=>{
  const before=original();
  before['our-slice-build-v1']=JSON.stringify([{id:'old-room',deleted:true}]);
  const old=chapter();delete old.build;delete old.buildHistory;
  const result=simulate(old,before);
  assert.equal(result.reloads,1);
  assert.equal(result.store.get('our-slice-build-v1'),before['our-slice-build-v1']);
  assert.equal(result.store.get('our-slice-build-history-v1'),before['our-slice-build-history-v1']);
});

test('failure to write pre-restore safety copy aborts before chapter changes',()=>{
  const before=original();
  const store=new Map(Object.entries(before));
  const writes=[];
  const ctx={
    testStorage:{
      getItem(k){return store.has(k)?store.get(k):null},
      setItem(k,v){writes.push(k);if(k==='our-slice-pre-restore-77')throw Error('Storage quota exceeded');store.set(k,String(v))}
    },
    BUILD_KEY:'our-slice-build-v1',ECON77_KEY:'our-slice-economy-77',
    restoreName77:'Test',restoringChapter77:false,confirm(){return true},
    location:{reload(){throw Error('must not reload')}},
    input:chapter()
  };
  assert.throws(()=>vm.runInNewContext(restoreSource+'\nrestoreSave(input)',ctx,{timeout:1000}),/Could not save the pre-restore safety copy/);
  assert.deepEqual(writes,['our-slice-pre-restore-77']);
  assert.deepEqual(Object.fromEntries(store),before);
  assert.equal(ctx.restoringChapter77,false);
});

test('failed chapter write restores original storage without reloading',()=>{
  const before=original(),store=new Map(Object.entries(before));
  let failed=false,reloads=0;
  const ctx={
    testStorage:{
      getItem(k){return store.has(k)?store.get(k):null},
      setItem(k,v){if(k==='our-slice-cafe-v1'&&!failed){failed=true;throw Error('temporary write failure')}store.set(k,String(v))},
      removeItem(k){store.delete(k)}
    },
    BUILD_KEY:'our-slice-build-v1',ECON77_KEY:'our-slice-economy-77',
    restoreName77:'Test',restoringChapter77:false,confirm(){return true},
    location:{reload(){reloads++}},input:chapter()
  };
  assert.throws(()=>vm.runInNewContext(restoreSource+'\nrestoreSave(input)',ctx,{timeout:1000}),/Previous chapter data was restored/);
  assert.deepEqual(Object.fromEntries([...store].filter(([k])=>k!=='our-slice-pre-restore-77')),before);
  assert.ok(store.has('our-slice-pre-restore-77'));
  assert.equal(reloads,0);
  assert.equal(ctx.restoringChapter77,false);
});

test('rollback failure warns of incomplete recovery and does not reload',()=>{
  const before=original(),store=new Map(Object.entries(before));
  let writeFailed=false,reloads=0;
  const ctx={
    testStorage:{
      getItem(k){return store.has(k)?store.get(k):null},
      setItem(k,v){
        if(k==='our-slice-cafe-v1'&&!writeFailed){writeFailed=true;throw Error('write failed')}
        if(writeFailed&&k==='our-slice-bush-v2')throw Error('rollback failed');
        store.set(k,String(v))
      },
      removeItem(k){store.delete(k)}
    },
    BUILD_KEY:'our-slice-build-v1',ECON77_KEY:'our-slice-economy-77',
    restoreName77:'Test',restoringChapter77:false,confirm(){return true},
    location:{reload(){reloads++}},input:chapter()
  };
  assert.throws(()=>vm.runInNewContext(restoreSource+'\nrestoreSave(input)',ctx,{timeout:1000}),/automatic rollback was incomplete/);
  assert.equal(reloads,0);
  assert.equal(ctx.restoringChapter77,false);
  assert.ok(store.has('our-slice-pre-restore-77'),'safety snapshot survives');
  assert.notEqual(store.get('our-slice-bush-v2'),before['our-slice-bush-v2'],'partial state is not falsely reported as recovered');
});

test('snapshot that cannot be read back prevents any chapter overwrite',()=>{
  const before=original(),store=new Map(Object.entries(before));
  const writes=[];
  const ctx={
    testStorage:{
      getItem(k){if(k==='our-slice-pre-restore-77')return null;return store.has(k)?store.get(k):null},
      setItem(k,v){writes.push(k);store.set(k,String(v))},
      removeItem(k){store.delete(k)}
    },
    BUILD_KEY:'our-slice-build-v1',ECON77_KEY:'our-slice-economy-77',
    restoreName77:'Test',restoringChapter77:false,confirm(){return true},
    location:{reload(){throw Error('must not reload')}},input:chapter()
  };
  assert.throws(()=>vm.runInNewContext(restoreSource+'\nrestoreSave(input)',ctx,{timeout:1000}),/Could not save the pre-restore safety copy/);
  assert.deepEqual(writes,['our-slice-pre-restore-77']);
  for(const [key,value] of Object.entries(before))assert.equal(store.get(key),value);
  assert.equal(ctx.restoringChapter77,false);
});
