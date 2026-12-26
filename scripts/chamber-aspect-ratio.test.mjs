import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chamberVolumeKey,nativeChamberSize,chamberDimensionFromRatio,chamberRatioBounds,chamberRatioEdit} from '../chamber-aspect-ratio.js';
import {createClassicAreaModel} from '../classic-area-controls.js';
import {createHornAreaModel} from '../horn-area-links.js';
import {createDesktopFileActions} from '../desktop-file-actions.js';
const approx=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<=eps*Math.max(1,Math.abs(a),Math.abs(b)),a+' != '+b);
test('depth/diameter ratio is exact for all native chamber pairs including throat area',()=>{
 const values={Vc1:125,Lc1:47.81,Vc2:50,Lc2:18.2,Vc3:120,Lc3:61,Vrc:27.5,Lrc:20.6,Vtc:1200,Atc:500,driverDepth:20};
 const before=structuredClone(values);
 for(const key of ['Lc1','Lc2','Lc3','Lrc','Atc']){
  const g=nativeChamberSize(key,values);
  approx(g.depth*g.area,g.volume);approx(g.ratio,g.depth/g.diameter);
  approx(chamberDimensionFromRatio(key,values,g.ratio),values[key]);
  assert.equal(chamberRatioEdit(key,values,g.ratio,{min:.001,max:15000}).value,values[key]);
  const target=g.ratio*1.5,next=chamberRatioEdit(key,values,target,{min:.001,max:15000});
  assert.ok(!next.error,key);const changed={...values,[key]:next.value},h=nativeChamberSize(key,changed);
  approx(h.ratio,target);assert.equal(h.volume,g.volume);assert.equal(changed[g.volumeKey],values[g.volumeKey]);
 }
 assert.deepEqual(values,before);assert.equal(chamberVolumeKey('driverDepth'),null);assert.equal(chamberVolumeKey('Lp1'),null);
 assert.equal(nativeChamberSize('Atc',{Vtc:0,Atc:0}),null);
});
test('ratio slider range and edits preserve offset and lining restrictions',()=>{
 const v={Vc1:80,Lc1:30,Lo1:15};const bounds=chamberRatioBounds('Lc1',v,{min:.01,max:500});
 assert.equal(bounds.nativeMin,15);approx(chamberRatioEdit('Lc1',v,bounds.min,{min:.01,max:500}).value,15);
 assert.match(chamberRatioEdit('Lc1',v,bounds.min/2,{min:.01,max:500}).error,/outside/);
 const lined={Vrc:10,Lrc:15,rear_kind:'lined',Tal:4};const b=chamberRatioBounds('Lrc',lined,{min:.001,max:500});
 assert.ok(b.nativeMin>4);assert.ok(b.nativeMax<10000/(Math.PI*16));
 const required=chamberRatioEdit('Lrc',lined,1,{min:.001,max:500},()=> 'Native validator rejection');
 assert.equal(required.error,'Native validator rejection');
 const throat={Vtc:1200,Atc:500},r=chamberRatioBounds('Atc',throat,{min:.001,max:15000});
 approx(chamberRatioEdit('Atc',throat,r.min,{min:.001,max:15000}).value,15000);
 approx(chamberRatioEdit('Atc',throat,r.max,{min:.001,max:15000}).value,.001);
});
test('Classic controls use local legacy shared endpoints, distinct stepped rows and no cross-path merges',()=>{
 const model={family:'horn',mode:'paraflex',topology:'PH1',sections:[{group:'mainClosed',items:[{},{}]},{group:'mainBetween',items:[{}]},{group:'mainMouth',items:[{}]}]};
 const state={allowSteppedSegments:true,sections:{mainClosed:[{a:20,b:30,profile:'Con'},{a:31,b:40,profile:'Con'}],mainBetween:[{a:40,b:60,profile:'Con'}],mainMouth:[{a:60,b:90,profile:'Con'}]}};
 const old=structuredClone(state),classic=createClassicAreaModel(model,state),experimental=createHornAreaModel(model,state);
 assert.deepEqual(state,old);
 assert.deepEqual(classic.rowsFor('mainClosed').map(n=>n.node.label),['S1','S2 (upstream)','S2 (downstream)','S3']);
 assert.equal(classic.rowsFor('mainBetween').length,2);assert.equal(experimental.steps,true);
 assert.notEqual(classic.get('mainClosed',1,'b'),classic.get('mainBetween',0,'a'));
 classic.set(classic.get('mainClosed',1,'b'),45);
 assert.equal(state.sections.mainClosed[1].b,45);assert.equal(state.sections.mainBetween[0].a,40);assert.equal(state.allowSteppedSegments,true);
});
test('ratio edit undo and redo restore exact native dimensions; ratio itself is never stored',async()=>{
 let record={id:'bp6s',sections:{},values:{Vc1:125,Lc1:45,Vc2:50,Lc2:28}};
 const initial=structuredClone(record);
 const history=createDesktopFileActions({getState:()=>record,loadState:s=>{record=s;history.noteState(s);},storage:{getItem:()=>null,setItem(){}}});
 history.resetHistory(record);
 const g=nativeChamberSize('Lc1',record.values);
 const result=chamberRatioEdit('Lc1',record.values,g.ratio*1.2,{min:.01,max:500});
 record.values.Lc1=result.value;history.noteState(record);const changed=structuredClone(record);
 assert.equal(changed.values.Vc1,initial.values.Vc1);
 assert.deepEqual(Object.keys(changed.values),Object.keys(initial.values));
 await history.handle('undo');assert.deepEqual(record,initial);
 await history.handle('redo');assert.deepEqual(record,changed);
});
test('locked volume changes preserve aspect ratio and scale each physical dimension, not other chamber fields',async()=>{
 const {chamberVolumeResize}=await import('../chamber-aspect-ratio.js');
 const values={Vc1:125,Lc1:45,Vc2:50,Lc2:18,Vc3:120,Lc3:60,Vrc:27.5,Lrc:20,Vtc:1200,Atc:500,Lo1:2,Ap1:75};
 for(const key of ['Lc1','Lc2','Lc3','Lrc','Atc']){
  const old=nativeChamberSize(key,values),target=values[old.volumeKey]*8;
  const plan=chamberVolumeResize(old.volumeKey,values,target,{min:.001,max:15000});
  assert.ok(!plan.error,plan.error);assert.deepEqual(Object.keys(plan.values),[old.volumeKey,key]);
  const next={...values,...plan.values},now=nativeChamberSize(key,next);
  approx(now.ratio,old.ratio);approx(now.depth,2*old.depth);approx(now.diameter,2*old.diameter);approx(now.area,4*old.area);
  approx(next[key],values[key]*(key==='Atc'?4:2));assert.equal(next[old.volumeKey],target);
  assert.deepEqual(chamberVolumeResize(old.volumeKey,values,values[old.volumeKey],{}).values,{[old.volumeKey]:values[old.volumeKey],[key]:values[key]});
 }
});
test('volume resize rejects native offset, lining, zero, bounds and invalid seed without mutation',async()=>{
 const {chamberVolumeResize}=await import('../chamber-aspect-ratio.js');
 const v={Vc1:80,Lc1:30,Lo1:15,Vrc:10,Lrc:15,rear_kind:'lined',Tal:4,Vtc:0,Atc:0};const old=structuredClone(v);
 const spec={min:.001,max:500};
 assert.match(chamberVolumeResize('Vc1',v,1,spec).error,/limits/);
 assert.match(chamberVolumeResize('Vrc',v,.001,spec).error,/limits/);
 assert.match(chamberVolumeResize('Vc1',v,0,spec).error,/positive/);
 assert.match(chamberVolumeResize('Vtc',v,1800,spec).error,/Enable/);
 assert.match(chamberVolumeResize('Vc1',v,100,spec,()=> 'specific native rejection').error,/specific native/);
 const seeded={Vtc:1200,Atc:500},plan=chamberVolumeResize('Vtc',v,2400,{min:.001,max:15000},()=>'',seeded);
 assert.ok(!plan.error);approx(nativeChamberSize('Atc',{...v,...plan.values}).ratio,nativeChamberSize('Atc',seeded).ratio);
 assert.deepEqual(v,old);
});
test('locked volume and native dimension edit undo as one transaction',async()=>{
 const {chamberVolumeResize}=await import('../chamber-aspect-ratio.js');
 let record={id:'bp6s',sections:{},values:{Vc1:125,Lc1:45,Vc2:50,Lc2:18}};
 const initial=structuredClone(record);
 const history=createDesktopFileActions({getState:()=>record,loadState:s=>{record=s;history.noteState(s);},storage:{getItem:()=>null,setItem(){}}});
 history.resetHistory(record);
 Object.assign(record.values,chamberVolumeResize('Vc1',record.values,250,{min:.001,max:500}).values);
 history.noteState(record);const edit=structuredClone(record);
 await history.handle('undo');assert.deepEqual(record,initial);await history.handle('redo');assert.deepEqual(record,edit);
});
