import test from 'node:test';import assert from 'node:assert/strict';
import {applyFlareRange,planFlareRange,rangeArea,flareRangeBounds,flareRangeProfiles} from '../horn-flare-range.js';
const row=(a,b,l,profile='Con')=>({a,b,l,profile});
const path=(group,rows)=>({group,items:rows,profiles:['Con','Exp','Par','Cyl','Hyp','Bes','Rad','Tra'],paramProfiles:{Hyp:{min:0,max:10,value:1},Bes:{min:-10,max:10,value:1}}});
function fixture(){
 const sections={main:[row(50,100,20),row(100,300,10),row(300,400,30),row(400,500,20)],stub:[row(40,80,20)]};
 return [{id:'od',mode:'stubbed',family:'horn',sections:Object.entries(sections).map(([g,r])=>path(g,r))},{sections,taps:[2,4],values:{stub_station:3}}];
}
test('range uses cumulative lengths and exact native stations, leaves other sections and taps unchanged',()=>{
 for(const profile of ['Con','Exp','Par','Bes','Hyp']){
  const [model,state]=fixture(),before=structuredClone(state);
  const result=applyFlareRange(model,state,{group:'main',start:1,end:3,profile,param:1.5});
  assert.equal(result.error,undefined);assert.ok(result.changed);
  const m=state.sections.main;assert.deepEqual(m[0],before.sections.main[0]);assert.deepEqual(m[3],before.sections.main[3]);
  assert.deepEqual(state.sections.stub,before.sections.stub);assert.deepEqual(state.taps,before.taps);assert.deepEqual(state.values,before.values);
  assert.equal(m[1].a,100);assert.equal(m[2].b,400);assert.equal(m[1].b,m[2].a);assert.equal(m[1].b,rangeArea(profile,100,400,.25,1.5));
  assert.deepEqual(m.map(r=>r.l),[20,10,30,20]);
  // Every segment's own native law reconstructs the same global progression.
  for(const [j,r] of m.slice(1,3).entries())for(const f of [.15,.5,.9]){
   const expected=rangeArea(profile,100,400,(j===0?f*10:10+f*30)/40,1.5);
   assert.ok(Math.abs(rangeArea(profile,r.a,r.b,f,r.param)-expected)<1e-7,profile);
  }
 }
});
test('single segment S3–S4 apply does not touch endpoints or adjacent rows',()=>{
 const [model,state]=fixture(),before=structuredClone(state);
 assert.ok(applyFlareRange(model,state,{group:'main',start:2,end:3,profile:'Exp'}).changed);
 assert.deepEqual(state.sections.main.map(r=>[r.a,r.b,r.l]),before.sections.main.map(r=>[r.a,r.b,r.l]));
 assert.equal(state.sections.main[2].profile,'Exp');
});
test('stepped joins within range are intentionally reconciled, outside unequal areas preserved',()=>{
 const [model,state]=fixture();state.allowSteppedSegments=true;state.sections.main[1].a=120;state.sections.main[2].a=320;state.sections.main[3].a=420;
 const result=applyFlareRange(model,state,{group:'main',start:1,end:3,profile:'Exp'});
 assert.ok(result.changed);const m=state.sections.main;assert.equal(m[0].b,100);assert.equal(m[1].a,120);assert.equal(m[1].b,m[2].a);assert.equal(m[2].b,400);assert.equal(m[3].a,420);
});
test('cylinder mismatch and unsupported shape reject atomically; whole true free end can be edited',()=>{
 const [model,state]=fixture(),before=structuredClone(state);
 for(const options of [{profile:'Cyl'},{profile:'Tra'},{profile:'Bes',param:-.5},{profile:'Hyp',param:-1},{profile:'Exp',startArea:99}]){
  assert.ok(applyFlareRange(model,state,{group:'main',start:1,end:3,...options}).error);
  assert.deepEqual(state,before);
 }
 assert.ok(!flareRangeProfiles(model.sections[0]).includes('Rad'));
 assert.ok(applyFlareRange(model,state,{group:'main',start:0,end:4,profile:'Cyl',startArea:200,endArea:200}).changed);
 assert.ok(state.sections.main.every(r=>r.a===200&&r.b===200&&r.profile==='Cyl'));
});
test('paraflex serial group boundaries remain exact and cannot resize linked neighbors',()=>{
 const rows={mainClosed:[row(50,100,20)],mainBetween:[row(100,200,10),row(200,300,30)],mainMouth:[row(300,500,20)]};
 const model={id:'ph1',mode:'paraflex',family:'horn',sections:Object.entries(rows).map(([g,r])=>path(g,r))},state={sections:rows};const before=structuredClone(state);
 const bounds=flareRangeBounds(model,state,'mainBetween',0,2);assert.equal(bounds.editStart,false);assert.equal(bounds.editEnd,false);
 assert.ok(planFlareRange(model,state,{group:'mainBetween',start:0,end:2,profile:'Par',startArea:200}).error);
 assert.deepEqual(state,before);
 assert.ok(applyFlareRange(model,state,{group:'mainBetween',start:0,end:2,profile:'Par'}).changed);
 assert.deepEqual(state.sections.mainClosed,before.sections.mainClosed);assert.deepEqual(state.sections.mainMouth,before.sections.mainMouth);
 assert.equal(state.sections.mainBetween[0].a,100);assert.equal(state.sections.mainBetween[1].b,300);
});
test('full path length explicitly rescales existing segment proportions, subrange length edits reject',()=>{
 const [model,state]=fixture(),before=structuredClone(state);
 assert.ok(applyFlareRange(model,state,{group:'main',start:1,end:3,profile:'Con',totalLength:100}).error);
 assert.deepEqual(state,before);
 assert.ok(applyFlareRange(model,state,{group:'main',start:0,end:4,profile:'Con',totalLength:160}).changed);
 assert.deepEqual(state.sections.main.map(r=>r.l),[40,20,60,40]);assert.deepEqual(state.sections.stub,before.sections.stub);
});
