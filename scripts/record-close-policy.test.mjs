import {test} from "node:test";
import assert from "node:assert/strict";
import {hasUnsavedRecords,saveRecordThenClose,discardRecordThenClose,createWorkspaceLeaveGuard} from "../record-close-policy.js";

const record=(id,dirty=true,linked=false)=>({id,dirty,record:{id:"sealed",values:{Vc1:30},sections:{}},...(linked?{libraryLink:{id:"saved-"+id,name:id,topology:"sealed",updated:1}}:{})});
test("Save on close operates on exact record only and closes after successful linked save",()=>{
 const active=record("active"),target=record("inactive",true,true),tabs=[active,target];
 const closeClean=tab=>{assert.equal(tab.dirty,false);tabs.splice(tabs.indexOf(tab),1);};
 const calls=[];
 const actions={checkpoint:r=>calls.push(["checkpoint",r.id]),saveLinked:r=>{calls.push(["save",r.id]);r.dirty=false;},closeClean,openFirstSave:()=>assert.fail("linked record must save directly")};
 saveRecordThenClose(target,actions);
 assert.deepEqual(calls,[["checkpoint","inactive"],["save","inactive"]]);assert.deepEqual(tabs,[active]);assert.equal(active.dirty,true);
 const failure=record("stale",true,true);tabs.push(failure);
 assert.throws(()=>saveRecordThenClose(failure,{...actions,saveLinked(){throw Error("stale link");}}),/stale link/);
 assert.ok(tabs.includes(failure));assert.equal(failure.dirty,true);
 const noSave=record("failed",true,true);tabs.push(noSave);
 assert.throws(()=>saveRecordThenClose(noSave,{...actions,saveLinked(){}}),/not saved/);
 assert.ok(tabs.includes(noSave));
});
test("unlinked Save opens first-save flow; cancel does not close; callback after actual save closes",()=>{
 const target=record("copy"),tabs=[target];let complete;
 const actions={checkpoint(){},saveLinked(){assert.fail("unlinked copy")},openFirstSave:(r,afterSave)=>{assert.equal(r,target);complete=afterSave;},closeClean:r=>tabs.splice(tabs.indexOf(r),1)};
 saveRecordThenClose(target,actions);
 assert.equal(tabs.length,1);assert.equal(target.dirty,true);
 // Cancellation never invokes the completion callback. Even if called too
 // soon, it must not close the still-dirty record.
 complete();assert.equal(tabs.length,1);
 target.libraryLink={id:"new"};target.dirty=false;complete();assert.equal(tabs.length,0);
});
test("Discard retains Recover Drafts first and failure leaves dirty work open",()=>{
 const target=record("copy"),tabs=[target],snapshots=[];
 const actions={checkpoint(){},archive:r=>{snapshots.push(structuredClone(r));return true;},closeClean:r=>tabs.splice(tabs.indexOf(r),1),closeArchived:r=>tabs.splice(tabs.indexOf(r),1)};
 assert.throws(()=>discardRecordThenClose(target,{...actions,archive:()=>false}),/Recover Drafts/);
 assert.equal(tabs.length,1);assert.equal(target.dirty,true);
 discardRecordThenClose(target,actions);assert.equal(tabs.length,0);assert.deepEqual(snapshots,[target]);
 const clean=record("clean",false,true);tabs.push(clean);discardRecordThenClose(clean,actions);assert.equal(tabs.length,0);assert.equal(snapshots.length,1);
});
test("browser close persists dirty recoverable work without prompt, warns only if persistence fails",()=>{
 const handlers=new Map(),win={addEventListener:(k,f)=>handlers.set(k,f),removeEventListener:(k,f)=>{assert.equal(handlers.get(k),f);handlers.delete(k);}};
 const clean=record("clean",false,true),dirty=record("dirty"),tabs=[clean],calls=[];
 let durable=true;
 const guard=createWorkspaceLeaveGuard(win,{hasUnsaved:()=>hasUnsavedRecords(tabs),persist:()=>{calls.push("persist");return durable;}});
 guard.update();assert.equal(guard.listening,false);assert.equal(handlers.size,0);
 tabs.push(dirty);guard.update();assert.equal(guard.listening,true);
 const event={returnValue:null,preventDefault(){this.prevented=true;}};
 handlers.get("beforeunload")(event);assert.deepEqual(calls,["persist"]);assert.equal(event.prevented,undefined);assert.equal(event.returnValue,null);
 durable=false;handlers.get("beforeunload")(event);assert.equal(event.prevented,true);assert.equal(event.returnValue,"");
 dirty.dirty=false;guard.update();assert.equal(guard.listening,false);assert.equal(handlers.size,0);
 assert.equal(hasUnsavedRecords([{kind:"comparison",dirty:true}]),false);
});
