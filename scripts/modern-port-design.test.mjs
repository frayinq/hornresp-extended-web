import {test} from "node:test";
import assert from "node:assert/strict";
import {catalog} from "../solver-catalog.js";
import {newEditorRecord} from "../editor.js";
import {helmholtzReference} from "../spec-summary.js";
import {modernPortDescriptors,cleanPortDesignModes,portReference,invertPortReference,planLinkedPorts,portCalculationMode,normalizePortControlStyle,portSectionWarning} from "../modern-port-design.js";
const model=id=>catalog.templates.find(t=>t.id===id);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a),Math.abs(b)),a+" != "+b);
test("verified topology map covers supported direct ports, excludes horn ducts/passive radiators and holes",()=>{
 const supported=catalog.templates.filter(t=>modernPortDescriptors(t).length).map(t=>t.id);
 assert.deepEqual(supported.sort(),["abc","bass-reflex","bp4","bp6p","bp6s","bp8p","bp8s","bpa","bpb","bpc","dbr"]);
 assert.deepEqual(modernPortDescriptors(model("bpb")).map(p=>p.area),["Ap1","Ap3"]);
 assert.deepEqual(modernPortDescriptors(model("bp6s"))[1].volumes,["Vc1","Vc2"]);
 for(const t of catalog.templates.filter(t=>t.family==="horn"))assert.deepEqual(modernPortDescriptors(t),[]);
});
test("every applicable port uses existing nominal reference and roundtrips all three calculations",()=>{
 for(const t of catalog.templates){
  const state=newEditorRecord(t);
  for(const p of modernPortDescriptors(t)){
   const v=state.values;
   const f=portReference(p,v).frequency;
   const ref=helmholtzReference(p.volumes.map(k=>v[k]),v[p.area],v[p.length],v[p.k],34400);
   assert.ok(f>0,t.id);close(f,ref.frequency);
   for(const m of ["area","length"]){
    const solution=invertPortReference(t,p,v,m,f);
    assert.equal(solution.error,undefined,t.id+":"+m);
    close(solution.value,v[solution.key]);
   }
  }
 }
});
test("each calculated mode holds its two independent quantities on a volume edit; all coupled ports update atomically",()=>{
 const t=model("bp6s"),ports=modernPortDescriptors(t),state=newEditorRecord(t);
 const previous=structuredClone(state);
 assert.equal(portCalculationMode(state,ports[0]),"frequency");
 const simple=planLinkedPorts(t,state,{Vc1:state.values.Vc1*1.1});
 assert.equal(simple.values.Ap1,state.values.Ap1);assert.equal(simple.values.Lp1,state.values.Lp1);
 state.portDesignModes={Ap1:"area",Ap2:"length"};
 const f=ports.map(p=>portReference(p,state.values).frequency);
 // A small reduction in chamber volume leaves both calculated sizes valid.
 const planned=planLinkedPorts(t,state,{...state.values,Vc1:state.values.Vc1*.95});
 assert.equal(planned.error,undefined);
 for(let i=0;i<2;i++)close(portReference(ports[i],planned.values).frequency,f[i]);
 assert.notEqual(planned.values.Ap1,state.values.Ap1);assert.notEqual(planned.values.Lp2,state.values.Lp2);
 assert.equal(planned.values.Lp1,state.values.Lp1);assert.equal(planned.values.Ap2,state.values.Ap2);
 assert.deepEqual(state.values,previous.values);
});
test("tuning entry and independent area/length edits preserve the chosen lock",()=>{
 const t=model("bass-reflex"),state=newEditorRecord(t),p=modernPortDescriptors(t)[0];
 for(const mode of ["area","length"]){
  state.portDesignModes={Ap:mode};
  const f=portReference(p,state.values).frequency;
  const tuned=planLinkedPorts(t,state,{}, {frequencyTargets:{Ap:f*.95}});
  assert.equal(tuned.error,undefined);close(portReference(p,tuned.values).frequency,f*.95);
  const inp=mode==="area"?"Lpt":"Ap";
  const changed=planLinkedPorts(t,state,{[inp]:state.values[inp]*1.05});
  assert.equal(changed.error,undefined);close(portReference(p,changed.values).frequency,f);
  assert.equal(changed.values[inp],state.values[inp]*1.05);
  const adjustedK=planLinkedPorts(t,state,{Kp:state.values.Kp*.95});
  assert.equal(adjustedK.error,undefined);close(portReference(p,adjustedK.values).frequency,f);
 }
});
test("reject impossible dimensions without mutation, leave optional disabled and native end correction untouched",()=>{
 const t=model("bp6s"),state=newEditorRecord(t),p=modernPortDescriptors(t)[1];
 state.portDesignModes={Ap2:"length"};
 const before=JSON.stringify(state);
 const invalid=planLinkedPorts(t,state,{}, {frequencyTargets:{Ap2:1e9}});
 assert.match(invalid.error,/outside the native limits/);
 assert.equal(JSON.stringify(state),before);
 const disabled=planLinkedPorts(t,state,{Ap2:0});
 assert.equal(disabled.values.Ap2,0);assert.equal(disabled.values.Lp2,state.values.Lp2);
 const native=planLinkedPorts(t,state,{Kp2:-1});
 assert.equal(native.values.Lp2,state.values.Lp2);assert.match(portReference(p,native.values).reason,/Native end correction/);
 const classic=planLinkedPorts(t,state,{Vc1:55},{modern:false});
 assert.equal(classic.values.Lp2,state.values.Lp2);
});
test("metadata is limited to verified port IDs and modes, never changes native geometry on load/style toggle",()=>{
 const t=model("bp6s"),state=newEditorRecord(t);
 const before=JSON.stringify(state.values);
 assert.equal(normalizePortControlStyle(undefined),"hornresp");
 assert.equal(normalizePortControlStyle("modern"),"modern");
 state.portDesignModes=cleanPortDesignModes(t,{Ap1:"area",Ap2:"frequency",Ap3:"length",bogus:"area"});
 assert.deepEqual(state.portDesignModes,{Ap1:"area"});
 assert.equal(JSON.stringify(state.values),before);
 assert.match(portSectionWarning(modernPortDescriptors(t)[0],{...state.values,Ap1:1e8}),/cross-section/);
});
test("presentation switching and editable record cleaning retain only explicit calculation metadata",async()=>{
 const {readFileSync}=await import("node:fs");
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 const editor=readFileSync(new URL("../editor.js",import.meta.url),"utf8");
 const index=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 assert.match(index,/id="settings-port-control-style".*Hornresp-style.*Modern/);
 assert.match(app,/portDesignModes=cleanPortDesignModes\(template,state\.portDesignModes\)/);
 assert.match(app,/portDesignModes\?\{portDesignModes\}/);
 assert.match(app,/settings-port-control-style"\)\.addEventListener\("change",e=>\{[\s\S]*?editor\?\.refreshEnclosurePresentation\(\)/);
 assert.match(editor,/experimentalControls\(\)&&getModelPreview\(\)\?\.modernPorts===true/);
 assert.match(editor,/readOnly:calculated/);
 assert.match(editor,/const linked=planLinkedPorts\(model,active,patch,\{modern:modernPortControls\(\)\}\)/);
});

test("modern port calculation is an exclusive accessible radio on each value row, no separate dropdown",async()=>{
 const {readFile}=await import("node:fs/promises");
 const editor=await readFile(new URL("../editor.js",import.meta.url),"utf8");
 const section=editor.slice(editor.indexOf("function renderLinkedPort("),editor.indexOf("function group(label,items)",editor.indexOf("function renderLinkedPort(")));
 assert.doesNotMatch(section,/selectField\(part,"Calculate"/);
 assert.match(section,/for\(const name of \["frequency","area","length"\]\)/);
 assert.match(section,/radio\.type="radio";radio\.name=radioName;radio\.value=name;radio\.checked=calculated/);
 assert.match(section,/radio\.setAttribute\("aria-label","Calculate "\+port\.name\+" "\+label\.toLowerCase\(\)\)/);
 assert.match(section,/readOnly:calculated/);
 assert.match(section,/retainDisabledSlider:!!key/);
 assert.match(section,/},!!key\);/);
 assert.match(editor,/if\(p.autoDepth\|\|p.readOnly\)\{slider.disabled=true/);
 assert.match(section,/keepInPlace\(controls,render\);notify\(\{presentationOnly:true\}\)/);
});

test("all active modern ports accept exact zero length, preserving area, mode and finite corrected tuning",()=>{
 for(const t of catalog.templates){
  const state=newEditorRecord(t);
  for(const port of modernPortDescriptors(t)){
   const zero=planLinkedPorts(t,state,{[port.length]:0});
   assert.equal(zero.error,undefined);assert.equal(zero.values[port.length],0);assert.equal(zero.values[port.area],state.values[port.area]);
   const frequency=portReference(port,zero.values).frequency;assert.ok(frequency>0,t.id+":"+port.area);
   for(const mode of ["length","area"]){
    const inv=invertPortReference(t,port,zero.values,mode,frequency);assert.equal(inv.error,undefined);
    if(mode==="length")assert.equal(inv.value,0);else close(inv.value,zero.values[port.area]);
   }
   const areaLocked={...state,portDesignModes:{[port.area]:"area"}};
   const areaFit=planLinkedPorts(t,areaLocked,{[port.length]:0});assert.equal(areaFit.error,undefined);
   assert.equal(areaFit.values[port.length],0);assert.ok(areaFit.values[port.area]>0);
   close(portReference(port,areaFit.values).frequency,portReference(port,state.values).frequency);
   const lengthLocked={...state,portDesignModes:{[port.area]:"length"}};
   const lengthFit=planLinkedPorts(t,lengthLocked,{}, {frequencyTargets:{[port.area]:frequency}});
   assert.equal(lengthFit.error,undefined);assert.equal(lengthFit.values[port.length],0);
   assert.equal(portCalculationMode(lengthLocked,port),"length");
   assert.equal(portReference(port,{...zero.values,[port.k]:0}).frequency,undefined);
   assert.equal(helmholtzReference(port.volumes.map(k=>zero.values[k]),zero.values[port.area],0,0),null);
  }
 }
});

test('port loss options preserve both lip radii even when the estimator is off',async()=>{
 const {cleanPortLossOptions}=await import('../modern-port-design.js');
 const model={id:'bass-reflex',family:'direct',params:['Ap','Lpt','Kp','Vrc'].map(key=>({key}))};
 const off=cleanPortLossOptions(model,{Qp:{enabled:false,innerRoundoverCm:3,outerRoundoverCm:4}});
 assert.deepEqual(off.Qp,{enabled:false,lossK:1,bendRadiusCm:0,hydraulicDiameterCm:0,innerRoundoverCm:3,outerRoundoverCm:4});
 assert.deepEqual(cleanPortLossOptions(model,JSON.parse(JSON.stringify(off))),off);
 assert.equal(cleanPortLossOptions(model,{Qp:{enabled:false,innerRoundoverCm:-3,outerRoundoverCm:Infinity}}),undefined);
});
