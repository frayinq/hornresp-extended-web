import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../solver-catalog.js';
import {newEditorRecord,wizardSetChamber,setHornDuct,editorUnits} from '../editor.js';
import {enclosureInputSpec,enclosureValueProblem,positiveGeometryValue} from '../enclosure-validation.js';
test('ordinary editable chamber depths and enclosure areas get physical minimums, not new maxima',()=>{
 for(const model of catalog.templates){
  const state=newEditorRecord(model);
  if(model.family==='horn'){
   wizardSetChamber(model,state,'throat',true);
   wizardSetChamber(model,state,'rear','closed');
   setHornDuct(model,state,'throat',true);
   setHornDuct(model,state,'rear',true);
  }
  for(const p of model.params){
   const spec=enclosureInputSpec(model,state,p);
   assert.equal(spec.max,p.max,model.id+' '+p.key);
   if(p.unit==='cm'&&(/^(?:Lc[1-3]|Lrc|front_depth|rear_depth)$/.test(p.key))){
    if(model.family==='horn'&&p.key==='Lrc'&&state.values.rear_kind==='none')continue;
    assert.equal(spec.min,1,model.id+' '+p.key);
    assert.match(enclosureValueProblem(model,state,p,.5),/at least 1 cm/);
   }
   if(p.key==='spacing'||/^Lp(?:[1-3]|t)?$/.test(p.key)||/^Lo[1-3]$/.test(p.key)||['Sd','Sp1'].includes(p.key)){
    assert.equal(spec.min,p.min,model.id+' '+p.key+' unchanged');
    assert.equal(spec.positiveMin,undefined);
   }
   if(/^(?:Atc|Ap[1-3]?|baffle_area)$/.test(p.key)&&state.values[p.key]>0){
    if(spec.positiveMin===undefined)assert.equal(spec.min,1,model.id+' '+p.key);
    else assert.equal(spec.positiveMin,1);
    assert.match(enclosureValueProblem(model,state,p,.5),/at least 1 cm²/);
   }
  }
 }
});
test('closed optional BP6 port keeps exact zero, while positive edits are bounded at 1 cm²',()=>{
 const model=catalog.templates.find(t=>t.id==='bp6s'),state=newEditorRecord(model),p=model.params.find(p=>p.key==='Ap2');
 const spec=enclosureInputSpec(model,state,p);
 assert.equal(spec.min,0);assert.equal(spec.positiveMin,1);
 assert.equal(positiveGeometryValue(0,spec.positiveMin),0);
 assert.equal(positiveGeometryValue(.5,spec.positiveMin),1);
 assert.equal(positiveGeometryValue(1.5,spec.positiveMin),1.5);
 assert.equal(enclosureValueProblem(model,state,p,0),'');
 assert.match(enclosureValueProblem(model,state,p,.5),/at least 1 cm²/);
 state.values.Ap2=0;assert.equal(enclosureInputSpec(model,state,p).min,0);
});
test('legacy sub-floor and off horn geometry remains unmodified by editor bounds',()=>{
 const model=catalog.templates.find(t=>t.id==='th'),state=newEditorRecord(model),area=model.params.find(p=>p.key==='Atc');
 assert.equal(enclosureInputSpec(model,state,area).min,0);
 wizardSetChamber(model,state,'throat',true);state.values.Atc=.25;
 const original=structuredClone(state);
 assert.equal(enclosureInputSpec(model,state,area).min,1);
 assert.deepEqual(state,original);
 wizardSetChamber(model,state,'throat',false);
 assert.equal(state.values.Atc,0);
 const baffle=catalog.templates.find(t=>t.id==='flat_baffle'),b=newEditorRecord(baffle),p=baffle.params.find(p=>p.key==='baffle_area');
 assert.equal(enclosureInputSpec(baffle,b,p).min,1);
 assert.match(enclosureValueProblem(baffle,b,p,1),/driver area Sd/);
 b.values.Sd=.5;assert.equal(enclosureValueProblem(baffle,b,p,1),'');
 for(const native of ['cm2','cm']){
  const factor=editorUnits(native,'imperial')[0];assert.equal((1*factor)/factor,1);
 }
});
