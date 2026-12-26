import assert from "node:assert/strict";
import {test} from "node:test";
import {editorUnits,newEditorRecord} from "../editor.js";

const template={id:"sh1",mode:"stubbed",params:[
  {key:"Vtc",unit:"cm3",value:1200,group:"chambers",min:0,max:100000},
  {key:"Vrc",unit:"L",value:27.5,group:"chambers",min:0,max:2000},
  {key:"Lrc",unit:"cm",value:17.142857142857,group:"chambers"},
  {key:"Ap",unit:"cm2",value:0,group:"chambers"},
  {key:"Sd",unit:"cm2",value:343.45,group:"driver"},
  {key:"Cms",unit:"m/N",value:.000413,group:"driver"},
  {key:"stub_station",unit:"station",value:1,group:"geometry"}
],sections:[{group:"stub",items:[
  {a:100,b:433.113883008419,l:10,profile:"Con"},
  {a:433.113883008419,b:1000,l:10,profile:"Con"}
]}]};
const approx=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,`${actual} ≈ ${expected}`);
test("new metric records round derived defaults without splitting a shared station or changing the catalog",()=>{
  const before=JSON.stringify(template),record=newEditorRecord(template,"metric");
  const [a,b]=record.sections.stub;
  assert.equal(a.b,433);
  assert.equal(a.b,b.a);
  assert.equal(record.values.Lrc,17.1);
  assert.equal(record.values.Vtc,1200);
  assert.equal(record.values.Vrc,27.5);
  assert.equal(record.values.Sd,343.45);
  assert.equal(record.values.Cms,.000413);
  assert.equal(record.values.stub_station,1);
  assert.equal(record.values.Ap,0);
  assert.equal(JSON.stringify(template),before);
});
test("imperial fresh dimensions use one decimal, except tiny nonzero volumes",()=>{
  const record=newEditorRecord(template,"imperial"),[a,b]=record.sections.stub;
  approx(a.b*editorUnits("cm2","imperial")[0],67.1);
  assert.equal(a.b,b.a);
  approx(record.values.Vtc*editorUnits("cm3","imperial")[0],.04);
  approx(record.values.Vrc*editorUnits("L","imperial")[0],1);
  assert.equal(record.values.Sd,343.45);
  assert.equal(record.values.Ap,0);
  const tapped=newEditorRecord({...template,mode:"tapped"},"imperial");
  assert.equal(tapped.values.Vtc,0);
  assert.equal(tapped.values.Vrc,0);
  assert.equal(tapped.values.rear_kind,"none");
});

test("fresh horn templates prefer direct throats and topology-appropriate rear chambers",()=>{
 const model={...template,family:"horn",params:[...template.params,{key:"Atc",value:500,unit:"cm2"},{key:"rear_kind",value:"lined",choices:["closed","lined","none"]}]};
 for(const mode of ["serial","offset","stubbed","compound"]){
  const d=newEditorRecord({...model,mode});assert.equal(d.values.Vtc,0);assert.equal(d.values.Atc,0);
  assert.equal(d.values.rear_kind,mode==="compound"?"none":"closed");
 }
});

test("new wizard uses the requested horn counts and taps without mutating existing defaults",async()=>{
  const {newWizardRecord,wizardOutputId}=await import("../editor.js");
  const {catalog}=await import("../solver-catalog.js");
  const before=JSON.stringify(catalog);
  const targets={"th":{main:5},"th1":{main:5},"front-loaded":{main:3},"rear-loaded":{main:3},
    "sh1":{main:3},"sh2":{main:3},"sh3":{main:3},"sh4":{main:3},
    "ch":{front:3,rear:3},"ch1":{front:3,rear:3},"ch2":{front:3,rear:3},"ch3":{front:3,rear:3}};
  for(const system of ["metric","imperial"])for(const t of catalog.templates){
    const previous=newEditorRecord(t,system),draft=newWizardRecord(t,system);
    const target=targets[t.id];
    if(!target){assert.deepEqual(draft,previous,t.id);continue;}
    for(const [group,rows] of Object.entries(draft.sections)){
      if(!target[group]){assert.deepEqual(rows,previous.sections[group],t.id);continue;}
      assert.equal(rows.length,target[group],t.id);
      const prior=previous.sections[group];
      assert.equal(rows[0].a,prior[0].a,t.id);
      assert.equal(rows.at(-1).b,prior.at(-1).b,t.id);
      assert.ok(rows.every((r,i)=>r.a>0&&r.b>0&&r.l>0&&r.profile===prior[0].profile&&(!i||rows[i-1].b===r.a)),t.id);
      assert.ok(Math.abs(rows.reduce((n,r)=>n+r.l,0)-prior.reduce((n,r)=>n+r.l,0))<2,t.id);
    }
    if(t.mode==="tapped"){assert.deepEqual(draft.taps,[2,4]);assert.equal(wizardOutputId(draft),"th");}
  }
  assert.equal(JSON.stringify(catalog),before);
});
