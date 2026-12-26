import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openWorkspace, listStoredWorkspaces, WORKSPACE_ID_KEY, WORKSPACE_PREFIX, SESSION_RECORD_KEY, SESSION_VIEW_KEY} from '../workspace-storage.js';
class Storage {
  data=new Map(); fail=false;
  get length(){return this.data.size}
  key(i){return [...this.data.keys()][i]??null}
  getItem(k){return this.data.get(k)??null}
  setItem(k,v){if(this.fail)throw new Error('quota');this.data.set(k,String(v))}
  removeItem(k){this.data.delete(k)}
  copy(){const s=new Storage();s.data=new Map(this.data);return s}
}
class Locks {
  held=new Set(); waiting=new Map();
  async query(){return {held:[...this.held].map(name=>({name}))}}
  request(name,options,fn){
    if(typeof options==='function'){fn=options;options={}}
    if(this.held.has(name)){
      if(options.ifAvailable)return Promise.resolve(fn(null));
      return new Promise(resolve=>{const queue=this.waiting.get(name)??[];queue.push(()=>resolve(this.request(name,options,fn)));this.waiting.set(name,queue)})
    }
    this.held.add(name);
    return Promise.resolve().then(()=>fn({name})).finally(()=>{
      this.held.delete(name);const next=this.waiting.get(name)?.shift();if(next)next();
    })
  }
}
let next=0,timestamp=100;
const payload=(id,name)=>({workspaceId:id,workspaceStamp:++timestamp,records:[{id:'record-1',name,record:{id:'bp6s',values:{Eg:2},sections:[]}}],activeId:'record-1',tabComparison:{enabled:true,initialized:true,selectedIds:['record-1']},graphAxes:{frequency:{min:20,max:200}}});
const pause=()=>new Promise(resolve=>setImmediate(resolve));
const open=(storage,session,locks)=>openWorkspace({storage,session,locks,newId:()=> 'workspace-'+(++next),now:()=>++timestamp});
test('fresh open, real reload, simultaneous separate tab and browser duplicate retain exact independent state',async()=>{
 const storage=new Storage(),sessionA=new Storage(),locks=new Locks();
 const a=await open(storage,sessionA,locks);const p=payload(a.id,'A');assert(a.save(p));sessionA.setItem(SESSION_RECORD_KEY,JSON.stringify(p));a.saveView({inspector:'driver',graphs:130});sessionA.setItem(SESSION_VIEW_KEY,JSON.stringify({graphs:130}));
 const b=await open(storage,new Storage(),locks);assert.notEqual(b.id,a.id);assert.equal(b.source,null);assert(b.save(payload(b.id,'B')));
 const copy=await open(storage,sessionA.copy(),locks);assert(copy.discardCopiedSession);assert.notEqual(copy.id,a.id);assert.equal(copy.source,null);
 copy.close();b.close();a.close();await pause();
 const reload=await open(storage,sessionA,locks);assert.equal(reload.id,a.id);assert.deepEqual(reload.source,p);assert.equal(reload.view.graphs,130);
 reload.close();await pause();
 const another=await open(storage,new Storage(),locks);assert.equal(another.id,b.id);assert.equal(another.source.records[0].name,'B');another.close();
});
test('simultaneous fresh tabs cannot claim the same most recent inactive workspace',async()=>{
 const storage=new Storage(),locks=new Locks(),old=await open(storage,new Storage(),locks);old.save(payload(old.id,'Previously saved'));old.close();await pause();
 const [a,b]=await Promise.all([open(storage,new Storage(),locks),open(storage,new Storage(),locks)]);
 assert.equal(a.id,old.id);assert.notEqual(b.id,old.id);assert.equal(b.source,null);a.close();b.close();
});
test('stale session data never replaces newer durable records; storage failure preserves last good snapshot',async()=>{
 const storage=new Storage(),session=new Storage(),locks=new Locks(),a=await open(storage,session,locks);
 const old=payload(a.id,'Old'),latest=payload(a.id,'Latest');session.setItem(SESSION_RECORD_KEY,JSON.stringify(old));a.save(latest);
 storage.fail=true;assert.equal(a.save(payload(a.id,'Would exceed quota')),false);storage.fail=false;
 a.close();await pause();const reload=await open(storage,session,locks);assert.equal(reload.source.records[0].name,'Latest');
 assert.equal(listStoredWorkspaces(storage).length,1);reload.close();
});
test('switching preserves both snapshots; active targets cannot be selected; race restores the current workspace',async()=>{
 const storage=new Storage(),locks=new Locks(),session=new Storage(),a=await open(storage,session,locks),b=await open(storage,new Storage(),locks);
 const pa=payload(a.id,'A'),pb=payload(b.id,'B');a.save(pa);b.save(pb);session.setItem(SESSION_RECORD_KEY,JSON.stringify(pa));
 assert.equal(await a.prepareSwitch(b.id),false);assert((await a.list()).find(r=>r.id===b.id).active);
 b.close();await pause();assert(await a.prepareSwitch(b.id));
 a.close();await pause();const switched=await open(storage,session,locks);
 assert(switched.switched);assert.equal(switched.id,b.id);assert.equal(switched.source.records[0].name,'B');assert.equal(listStoredWorkspaces(storage).length,2);
 assert(await switched.prepareSwitch(a.id));
 // Another tab claims A between click and reload.
 const aSession=new Storage();aSession.setItem(WORKSPACE_ID_KEY,a.id);const rival=await open(storage,aSession,locks);
 switched.close();await pause();
 const stayed=await open(storage,session,locks);assert(stayed.switchBlocked);assert.equal(stayed.id,b.id);assert.equal(stayed.source.records[0].name,'B');
 rival.close();stayed.close();
});
test('legacy session data migrates intact, unsupported locking never writes a competing durable snapshot',async()=>{
 const storage=new Storage(),session=new Storage();const p={records:[{id:'record-1',name:'Legacy'}],activeId:'record-1'};session.setItem(SESSION_RECORD_KEY,JSON.stringify(p));
 const unsupported=await open(storage,session,null);assert.deepEqual(unsupported.source,p);assert.equal(unsupported.exclusive,false);assert.equal(unsupported.save(p),false);assert.equal(storage.length,0);
 const migrated=await open(storage,session,new Locks());assert.deepEqual(migrated.source,p);assert(migrated.save(p));assert(storage.getItem(WORKSPACE_PREFIX+migrated.id));migrated.close();
});
test('background autosave does not outrank a more recently used workspace',async()=>{
 const storage=new Storage(),locks=new Locks(),a=await open(storage,new Storage(),locks),b=await open(storage,new Storage(),locks);
 a.save({...payload(a.id,'A'),workspaceLastActive:1});b.save({...payload(b.id,'B'),workspaceLastActive:2});
 a.save({...payload(a.id,'A background autosave'),workspaceLastActive:1});a.close();b.close();await pause();
 const fresh=await open(storage,new Storage(),locks);assert.equal(fresh.id,b.id);fresh.close();
});
test('serialized simultaneous linked-library writes cannot both overwrite the same revision',async()=>{
 const {withRecordLibraryWrite,createLocalRecordCopy,updateLinkedLocalRecord,recordLibraryLink}=await import('../record-library.js');
 const storage=new Storage(),locks=new Locks(),state={id:'bp6s',values:{Eg:1},sections:{}};
 const entry=createLocalRecordCopy(storage,{state,name:'Shared'},{now:()=>1});
 const link=recordLibraryLink(entry);
 const writes=await Promise.allSettled([2,3].map(Eg=>withRecordLibraryWrite(()=>updateLinkedLocalRecord(storage,link,{state:{...state,values:{Eg}},name:'Shared'},{now:()=>2}),{locks})));
 assert.equal(writes.filter(r=>r.status==='fulfilled').length,1);
 assert.match(writes.find(r=>r.status==='rejected').reason.message,/changed elsewhere/);
});
test('workspace names are stable across record switches and reload, and resetting restores unique automatic number',async()=>{
 const storage=new Storage(),session=new Storage(),locks=new Locks(),a=await open(storage,session,locks);
 a.save(payload(a.id,'A'));const b=await open(storage,new Storage(),locks);b.save(payload(b.id,'B'));
 assert.equal((await a.list()).find(x=>x.current).title,'Workspace 1');
 assert.equal((await b.list()).find(x=>x.current).title,'Workspace 2');
 assert.equal(await a.rename(b.id,'Active peer'),true);
 assert.equal((await b.list()).find(x=>x.current).title,'Active peer');
 assert.equal(await a.prepareSwitch(b.id),false);
 assert.equal(await a.rename(a.id,'My hybrid tests'),true);
 a.save(payload(a.id,'A different record'));
 assert.equal((await a.list()).find(x=>x.current).title,'My hybrid tests');
 a.close();await pause();const again=await open(storage,session,locks);
 assert.equal((await again.list()).find(x=>x.current).title,'My hybrid tests');
 assert.equal(await again.rename(again.id,''),true);
 assert.equal((await again.list()).find(x=>x.current).title,'Workspace 1');
 again.close();b.close();
});

test('cross-workspace rename changes only label metadata, even during active peer saves, and preserves locks and other names',async()=>{
 const storage=new Storage(),locks=new Locks(),sa=new Storage(),sb=new Storage(),a=await open(storage,sa,locks),b=await open(storage,sb,locks);
 const pa=payload(a.id,'A record'),pb=payload(b.id,'B record');a.save(pa);b.save(pb);a.saveView({inspector:'driver'});b.saveView({inspector:'enclosure'});
 const aBefore=storage.getItem(WORKSPACE_PREFIX+a.id),bBefore=storage.getItem(WORKSPACE_PREFIX+b.id);
 const results=await Promise.all([a.rename(b.id,'Peer B'),b.rename(a.id,'Peer A')]);assert.deepEqual(results,[true,true]);
 assert.equal(storage.getItem(WORKSPACE_PREFIX+a.id),aBefore);assert.equal(storage.getItem(WORKSPACE_PREFIX+b.id),bBefore);
 assert.equal(await a.prepareSwitch(b.id),false);assert.equal(await b.prepareSwitch(a.id),false);
 assert.equal((await a.list()).find(r=>r.current).title,'Peer A');assert.equal((await b.list()).find(r=>r.current).title,'Peer B');
 b.save({...pb,workspaceStamp:++timestamp});assert.equal((await a.list()).find(r=>r.id===b.id).title,'Peer B');
 b.close();await pause();assert.equal(await a.rename(b.id,'Inactive B'),true);
 const reload=await open(storage,sb,locks);assert.equal(reload.id,b.id);assert.equal((await reload.list()).find(r=>r.current).title,'Inactive B');assert.equal(reload.source.records[0].name,'B record');
 assert.equal(await a.rename('invalid-workspace','No such entry'),false);assert.equal(await a.rename(b.id,'x'.repeat(81)),false);
 reload.close();a.close();
});
