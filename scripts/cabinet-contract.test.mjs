import test from 'node:test';
import assert from 'node:assert/strict';
import {directIntent,inspectCabinet,planCabinets} from '../cabinet-contract.js';
import {internalReflex} from '../reflex-layout.js';
import {directSizeLayout} from '../direct-size-model.js';
const routing={mouthClearance:1.5,bendRun:1};
const fixture=(s=1,Lpt=200)=>directIntent('bass-reflex',{
 values:{Sd:350*s*s,Vrc:150*s**3,Lrc:60*s,Ap:80*s*s,Lpt:Lpt*s}
},['rearchamber']);
test('intent owns its data and distinguishes entered dimensions from estimates',()=>{
 const state={values:{Vc1:90,Vc2:40,Ap2:300,Lp2:0,Sd:350},hornrespDriver:{dimensionsCm:{depth:16}}};
 const spec=directIntent('bp6s',state);
 state.values.Vc1=95;
 assert.equal(spec.rooms[0].volume,90);
 assert.equal(spec.driverSource,'estimated/entered');
 assert.deepEqual(spec.ports[0].ends,['chamber1','chamber2']);
 assert.throws(()=>spec.ports[0].ends.pop());
});
test('dimensionless reflex construction preserves internal air and geometry under scaling and small edits',()=>{
 const pattern=l=>l.mounts[1].points.map((p,i,ps)=>i?p.map((x,j)=>Math.sign(x-ps[i-1][j])):[]);
 const base=internalReflex(fixture(),routing);
 for(const factor of [.1,.75,1,1.25,10])for(const length of [199.99,200,200.01]){
  const spec=fixture(factor,length),l=internalReflex(spec,routing);
  assert.deepEqual(inspectCabinet(spec,l),[]);
  assert.deepEqual(pattern(l),pattern(base));
  assert.ok(Math.abs(l.chambers[0].part.grossVolume/factor**3-150-length*.08)<1e-6);
 }
 assert.equal(internalReflex(fixture(),routing,false),null);
 assert.equal(internalReflex(fixture(),{...routing,bendRun:2}),null);
});
test('passing placement flags cannot override geometry violations',()=>{
 const intent=fixture();
 for(const [code,edit] of [
  ['net volume',l=>l.chambers[0].part.grossVolume++],
  ['section volume',l=>l.chambers[0].part.sectionWidth++],
  ['port identity',l=>l.mounts[1].to='chamber3'],
  ['route length or mount',l=>l.mounts[1].points.at(-1)[0]++],
  ['closed opening',l=>l.boards.push({axis:'x',at:60,lo:0,hi:5})],
  ['motor',l=>l.mounts[0].sign=-1],
  ['blocked exit',l=>l.routing.mouthClearance=99],
  ['port set',l=>l.mounts.pop()]
 ]){
  const l=internalReflex(intent,{...routing});edit(l);
  assert.ok(inspectCabinet(intent,l).includes(code),code);
 }
});
test('Free keeps an available native assembly while Compact folds an external duct',()=>{
 const spec=fixture(),diam=a=>2*Math.sqrt(a/Math.PI);
 const layout=directSizeLayout({id:spec.id,driverArea:350,preserveChamberShape:true,parts:[
  {...spec.rooms[0],kind:'chamber',label:'C1',diam:diam(2500)},
  {...spec.ports[0],depth:200,kind:'port',label:'P1',diam:diam(80)}
 ]});
 const result=planCabinets(spec,()=>layout,{routing});
 assert.equal(result.free,layout);
 assert.equal(result.freeKind,'native');
 assert.equal(result.compact.generator,'internal-reflex');
 assert.ok(result.checks.compact.accepted&&result.checks.free.accepted);
});
test('an impossible motor does not inherit a prior successful fit',()=>{
 const spec=fixture(),l=internalReflex(spec,routing);
 const changed={...spec,motor:61};
 const result=planCabinets(changed,()=>l,{routing});
 assert.ok(!result.checks.compact.accepted&&!result.checks.free.accepted);
});
