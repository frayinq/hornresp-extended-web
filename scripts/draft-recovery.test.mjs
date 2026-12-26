import {test} from "node:test";
import assert from "node:assert/strict";
import {DRAFT_PREFIX,DRAFT_SESSION_KEY,DRAFT_RETENTION_MS,MAX_DRAFT_SNAPSHOTS,MAX_CLOSED_RECORD_DRAFTS,CLOSED_RECORD_RETENTION_MS,beginDraftSession,recoverableRecords,listDraftSnapshots,saveDraftSnapshot,saveClosedRecordDraft,pruneDraftSnapshots,consumeRecoveredDrafts} from "../draft-recovery.js";
const libraryKey="hornresp.desktop.saved-records.v1";
const memory=()=>{
 const data=new Map();
 return {get length(){return data.size;},key:i=>[...data.keys()][i]??null,
  getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
};
const tab=(id,dirty=true)=>({id,dirty,record:{id:"th",values:{Sd:731.1},sections:{main:[]}},
 name:"Name "+id,comments:"Notes "+id,libraryLink:{id:"linked-library",name:"Name "+id,topology:"th",updated:10},roomGain:{freq:[20],db:[0]}});
const at=1000000000;
test("Only dirty design records enter recovery, without any library identity",()=>{
 const result=recoverableRecords([tab("a"),tab("b",false),{...tab("c"),kind:"comparison"}]);
 assert.equal(result.length,1);
 assert.equal(result[0].name,"Name a");assert.equal(result[0].comments,"Notes a");
 assert.equal(result[0].libraryLink,undefined);assert.deepEqual(result[0].roomGain,{freq:[20],db:[0]});
});
test("Each page gets a fresh ID even on a copied browser-tab session; previous ID is only a candidate",()=>{
 const storage=memory();
 assert.deepEqual(beginDraftSession(storage,"page-id-001"),{id:"page-id-001",previous:null});
 assert.deepEqual(beginDraftSession(storage,"page-id-002"),{id:"page-id-002",previous:"page-id-001"});
 assert.equal(storage.getItem(DRAFT_SESSION_KEY),"page-id-002");
});
test("Closed tab drafts survive a new browser session without modifying other drafts or the local record library",()=>{
 const local=memory();
 local.setItem(libraryKey,'[{"name":"Saved untouched"}]');
 assert.equal(saveDraftSnapshot(local,"page-id-001",[tab("a"),tab("b",false)],{now:at,closed:true}),true);
 assert.equal(saveDraftSnapshot(local,"page-id-002",[tab("c")],{now:at+1}),true);
 const rows=listDraftSnapshots(local,{currentId:"page-id-002",now:at+2});
 assert.equal(rows.length,1);assert.equal(rows[0].closed,true);
 assert.equal(rows[0].records[0].name,"Name a");
 assert.equal(local.getItem(libraryKey),'[{"name":"Saved untouched"}]');
 assert.ok(local.getItem(DRAFT_PREFIX+"page-id-002"));
});
test("Normal refresh supersedes its own closed snapshot but never removes a live sibling",()=>{
 const local=memory();
 saveDraftSnapshot(local,"page-id-001",[tab("a")],{now:at,closed:true});
 saveDraftSnapshot(local,"page-id-002",[tab("a")],{now:at+1,previousId:"page-id-001"});
 assert.equal(local.getItem(DRAFT_PREFIX+"page-id-001"),null);
 saveDraftSnapshot(local,"page-id-003",[tab("b")],{now:at+2,previousId:"page-id-002"});
 assert.ok(local.getItem(DRAFT_PREFIX+"page-id-002"));
 assert.ok(local.getItem(DRAFT_PREFIX+"page-id-003"));
});
test("Saving/discarding removes a page's own draft, never another live page's snapshot",()=>{
 const local=memory();
 saveDraftSnapshot(local,"page-id-001",[tab("a")],{now:at});
 saveDraftSnapshot(local,"page-id-002",[tab("b")],{now:at+1});
 saveDraftSnapshot(local,"page-id-001",[tab("a",false)],{now:at+2});
 assert.equal(local.getItem(DRAFT_PREFIX+"page-id-001"),null);
 assert.ok(local.getItem(DRAFT_PREFIX+"page-id-002"));
});
test("Recover consumes only explicitly selected records from an unchanged closed snapshot",()=>{
 const local=memory();
 saveDraftSnapshot(local,"page-id-001",[tab("a"),tab("b")],{now:at,closed:true});
 let snapshot=listDraftSnapshots(local,{now:at+1})[0];
 assert.equal(consumeRecoveredDrafts(local,snapshot,new Set(["a"]),{now:at+1}),true);
 snapshot=listDraftSnapshots(local,{now:at+1})[0];
 assert.deepEqual(snapshot.records.map(record=>record.id),["b"]);
 assert.equal(consumeRecoveredDrafts(local,snapshot,["b"],{now:at+1}),true);
 assert.equal(local.getItem(DRAFT_PREFIX+"page-id-001"),null);
 saveDraftSnapshot(local,"page-id-002",[tab("c")],{now:at+2});
 assert.equal(consumeRecoveredDrafts(local,listDraftSnapshots(local,{now:at+3})[0],["c"],{now:at+3}),false);
 assert.ok(local.getItem(DRAFT_PREFIX+"page-id-002"));
});
test("Recovery retention is bounded by age and recent snapshot count",()=>{
 const local=memory();
 for(let i=0;i<MAX_DRAFT_SNAPSHOTS+2;i++)saveDraftSnapshot(local,"page-id-"+String(i).padStart(3,"0"),[tab("r"+i)],{now:at+i,closed:true});
 assert.equal(listDraftSnapshots(local,{now:at+100}).length,MAX_DRAFT_SNAPSHOTS);
 assert.equal(local.getItem(DRAFT_PREFIX+"page-id-000"),null);
 pruneDraftSnapshots(local,{now:at+DRAFT_RETENTION_MS+100});
 assert.equal(local.length,0);
});

test("Closing a dirty record immediately archives an independent copy, even after subsequent session persistence",()=>{
 const local=memory();local.setItem(libraryKey,'[{"name":"Saved untouched"}]');
 saveDraftSnapshot(local,"page-id-001",[tab("a"),tab("b")],{now:at});
 assert.equal(saveClosedRecordDraft(local,tab("a"),{id:"closed-id-001",now:at+1}),true);
 saveDraftSnapshot(local,"page-id-001",[tab("b")],{now:at+2});
 const [closed]=listDraftSnapshots(local,{currentId:"page-id-001",now:at+3});
 assert.equal(closed.kind,"closed-record");assert.equal(closed.closed,true);
 assert.equal(closed.records[0].name,"Name a");assert.equal(closed.records[0].comments,"Notes a");
 assert.equal(closed.records[0].libraryLink,undefined);
 assert.deepEqual(closed.records[0].roomGain,{freq:[20],db:[0]});
 saveDraftSnapshot(local,"page-id-001",[],{now:at+4});
 assert.equal(listDraftSnapshots(local,{now:at+5})[0].id,"closed-id-001");
 assert.equal(local.getItem(libraryKey),'[{"name":"Saved untouched"}]');
 assert.equal(consumeRecoveredDrafts(local,closed,["a"],{now:at+6}),true);
 assert.equal(listDraftSnapshots(local,{now:at+6}).length,0);
});
test("Saved clean records and comparison tabs are not archived; storage errors do not report success",()=>{
 const local=memory();
 assert.equal(saveClosedRecordDraft(local,tab("saved",false),{id:"closed-id-002",now:at}),false);
 assert.equal(saveClosedRecordDraft(local,{...tab("comparison"),kind:"comparison"},{id:"closed-id-003",now:at}),false);
 assert.equal(saveClosedRecordDraft({...memory(),setItem(){throw new Error("Quota exceeded");}},tab("a"),{id:"closed-id-004",now:at}),false);
 assert.equal(local.length,0);
});
test("Closed-record retention has its own 100 entries without evicting existing draft sessions",()=>{
 const local=memory();
 for(let i=0;i<MAX_DRAFT_SNAPSHOTS;i++)saveDraftSnapshot(local,"page-id-"+String(i).padStart(3,"0"),[tab("r"+i)],{now:at+i,closed:true});
 for(let i=0;i<MAX_CLOSED_RECORD_DRAFTS+2;i++)assert.equal(saveClosedRecordDraft(local,tab("r"+i),{id:"closed-id-"+String(i).padStart(3,"0"),now:at+100+i}),true);
 const rows=listDraftSnapshots(local,{now:at+200});
 assert.equal(rows.filter(x=>x.kind==="closed-record").length,MAX_CLOSED_RECORD_DRAFTS);
 assert.equal(rows.filter(x=>x.kind!=="closed-record").length,MAX_DRAFT_SNAPSHOTS);
 assert.equal(local.getItem(DRAFT_PREFIX+"closed-id-000"),null);
 assert.ok(local.getItem(DRAFT_PREFIX+"page-id-000"));
 pruneDraftSnapshots(local,{now:at+DRAFT_RETENTION_MS+200});
 assert.equal(local.length,MAX_CLOSED_RECORD_DRAFTS);
 pruneDraftSnapshots(local,{now:at+CLOSED_RECORD_RETENTION_MS+1000});
 assert.equal(local.length,0);
});

test("Closed records survive the thirty-day boundary, then expire",()=>{
 const local=memory();
 assert.equal(saveClosedRecordDraft(local,tab("closed"),{id:"closed-id-001",now:at}),true);
 assert.equal(listDraftSnapshots(local,{now:at+CLOSED_RECORD_RETENTION_MS}).length,1);
 assert.equal(listDraftSnapshots(local,{now:at+CLOSED_RECORD_RETENTION_MS+1}).length,0);
});

test('recovery groups by local days across multiple snapshots, keeping exact individual record identity',async()=>{
  const {draftRecoveryGroups}=await import('../draft-recovery.js');
  const today=new Date(2026,11,25,14).getTime(),at=(day,hour)=>new Date(2026,11,day,hour).getTime(),r={id:'same-id',name:'Identical title',record:{id:'sealed',values:{},sections:{}}};
  const groups=draftRecoveryGroups([
    {id:'before',updated:at(15,19),records:[r],closed:true},
    {id:'today1',updated:at(25,12),records:[r],closed:true,kind:'closed-record'},
    {id:'yesterday',updated:at(24,23),records:[r],closed:true},
    {id:'week',updated:at(20,19),records:[r],closed:true},
    {id:'today2',updated:at(25,10),records:[r,{...r,id:'other'}],closed:false}
  ],today);
  assert.deepEqual(groups.map(g=>g.label),['Today','Yesterday','Last 7 days','Older']);
  assert.deepEqual(groups.map(g=>g.rows.length),[3,1,1,1]);
  assert.equal(new Set(groups.flatMap(g=>g.rows.map(r=>r.key))).size,6);
  assert.equal(groups[0].rows[0].snapshot.id,'today1');
});
