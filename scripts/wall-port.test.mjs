import test from 'node:test';
import assert from 'node:assert/strict';
import {directIntent,inspectCabinet,planCabinets} from '../cabinet-contract.js';
import {wallPorts} from '../wall-port.js';
import {straightSeries} from '../series-layout.js';
const routing={mouthClearance:1.5,bendRun:1};
const fixture=(Lpt,Lrc=40,Vrc=60,s=1)=>directIntent('bass-reflex',{values:{Sd:350*s*s,Vrc:Vrc*s**3,Lrc:Lrc*s,Ap:80*s*s,Lpt:Lpt*s}},['rearchamber']);
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-6);
test('continuous edits switch once, keep the inlet face and share both walls at the elbow',()=>{
 for(const [start,D,V] of [[22,40,60],[43,60,150]])for(const s of [.5,1,2]){
  let turns=0;
  for(let i=0;i<=80;i++){
   const L=start+i/4,spec=fixture(L,D,V,s);
   const plan=planCabinets(spec,()=>{throw Error('unexpected slow path')},{routing,live:true});
   assert.ok(plan.checks.compact.accepted&&plan.checks.free.accepted);
   const [c]=plan.compact.chambers,m=plan.compact.mounts[1],r=m.diam/2;
   assert.ok(m.bends>=turns&&m.bends<=1);
   turns=m.bends;
   assert.equal(m.axis,'y');
   eq(m.center+r,c.w);
   if(turns){eq(m.points[1][1],r);eq(m.points.at(-1)[1],r);}
   eq(c.part.depth,D*s);eq(c.part.grossVolume,(V+.08*L)*s**3);
   eq(plan.free.chambers[0].part.grossVolume,V*s**3);
  }
  assert.equal(turns,1);
 }
});
test('missing, diagonal and short router proposals cannot be installed',()=>{
 for(const router of [()=>null,()=>[[0,0],[1,1]],pts=>pts.map(([x,y])=>[x,y+1])])
  assert.equal(wallPorts(fixture(38),routing,{router}).length,0);
});
test('two straight ducts can share a baffle without changing either source depth',()=>{
 const values={Vc1:90,Lc1:45,Ap1:120,Lp1:20,Vc2:70,Lc2:38,Ap2:90,Lp2:23,Sd:350};
 const intent=directIntent('bp6s',{values},['chamber1','chamber2']);
 const l=straightSeries(intent,routing);
 assert.deepEqual(inspectCabinet(intent,l),[]);
 eq(l.chambers.reduce((sum,c)=>sum+c.part.grossVolume,0),160+2.4+2.07);
 assert.equal(straightSeries(directIntent('bp6s',{values:{...values,Lo2:1}}),routing),null);
 assert.equal(straightSeries(directIntent('bp6s',{values:{...values,Lp2:0}}),routing),null);
});
