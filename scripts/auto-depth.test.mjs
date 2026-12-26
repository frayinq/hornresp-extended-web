import {test} from 'node:test';
import assert from 'node:assert/strict';
import {proposeAutoDepth} from '../auto-depth.js';
const record=(extra={})=>({id:'bp6s',values:{Vc1:125,Vc2:50,Lc1:45,Lc2:18,Ap1:250,Ap2:300,Lp1:38.4,Lp2:44.7,Sd:731.1,Xmax:30,Lo1:0,Lo2:0,...extra}});
const template={params:[{key:'Lc1',min:.01,max:500},{key:'Lc2',min:.01,max:500}]};
test('auto depth proposes deterministic actual Lc values with input volume, port geometry and offsets untouched',()=>{
  for(const v of [[125,80],[110,90],[200,125]]){
    const r=record({Vc1:v[0],Vc2:v[1],Lo1:0,Lo2:0});const original=structuredClone(r);const p=proposeAutoDepth(r,template);
    assert.ok(p);assert.deepEqual(r,original);assert.notDeepEqual(p.depths,{Lc1:45,Lc2:18});
    assert.equal(p.layout.notes.length,0);assert.ok(p.layout.mounts.every(m=>m.apertureFits&&m.depthFits&&m.routeFits));
    assert.ok(p.depths.Lc1>0&&p.depths.Lc2>0);const [a,b]=[1,2].map(i=>p.layout.chambers.find(c=>c.part.id==='chamber'+i));assert.ok(Math.abs(p.depths.Lc1/p.depths.Lc2-a.part.grossVolume/b.part.grossVolume)<1e-10);
    Object.assign(r.values,p.depths);assert.deepEqual(proposeAutoDepth(r,template).depths,p.depths);
    const driver=p.layout.mounts.find(m=>m.type==='driver');assert.ok(driver.clearance.front>=driver.diam/2&&driver.clearance.rear===driver.diam/2);
    assert.ok(p.depths.Lc2>=driver.length+driver.clearance.rear);
    for(const [i,port] of p.layout.mounts.filter(m=>m.type==='port').entries())assert.ok(port.points.length>=2);
  }
});
test('impossible fits, driver offsets and native bounds reject without mutating the previous real depths',()=>{
  for(const r of [record(),record({Vc1:10,Vc2:10}),record({Lo1:2,Lo2:1}),record({Lo1:600}),record({Lo2:600}),record({Lp1:0})]){
    const old=structuredClone(r);assert.equal(proposeAutoDepth(r,template),null);assert.deepEqual(r,old);
  }
  const r=record();assert.equal(proposeAutoDepth(r,{params:[{key:'Lc1',min:1,max:1},{key:'Lc2',min:1,max:1}]}),null);
  assert.equal(proposeAutoDepth({...r,id:'th'},template),null);
});

 test('Auto Depth with feasible nonzero offsets preserves actual Lo and installs only source-aligned fit',()=>{
  const r=record({Vc1:200,Vc2:200,Lc1:80,Lc2:80,Ap1:45,Ap2:45,Lp1:25,Lp2:25,Sd:220,Lo1:20,Lo2:20});r.hornrespDriver={dimensionsCm:{diameter:21,depth:10}};
  const snapshot=structuredClone(r),p=proposeAutoDepth(r,template);assert.ok(p);assert.deepEqual(r,snapshot);assert.ok(p.layout.offsetAssembly);assert.ok(p.layout.mounts.every(m=>m.apertureFits&&m.depthFits&&m.routeFits));assert.equal(p.layout.mounts.find(m=>m.type==='driver').center,0);
  Object.assign(r.values,p.depths);const q=proposeAutoDepth(r,template);assert.ok(q);assert.deepEqual(q.depths,p.depths);assert.equal(r.values.Lo1,20);assert.equal(r.values.Lo2,20);
 });

test('Auto depth failure reports common tested driver rear constraint; strict exact screenshot reroutes both P2 mouths',()=>{
 let diagnostic;const starter=record();const original=structuredClone(starter);assert.equal(proposeAutoDepth(starter,template,null,undefined,d=>diagnostic=d),null);assert.deepEqual(starter,original);assert.equal(diagnostic.reason,'C2 driver rear clearance');assert.match(diagnostic.detail,/Largest C2 depth among tested shared sections/);
 const r=record({Vc1:218,Vc2:140,Lc1:98.68155,Lc2:63.37347,Ap1:250,Ap2:135,Lp1:38.4,Lp2:132});
 const old=proposeAutoDepth(r,template,null,{mouthClearance:.75}),strict=proposeAutoDepth(r,template);assert.ok(old&&strict);
 const p2=x=>x.layout.mounts.find(m=>m.portPart?.id==='port2');assert.ok(p2(old).mouthClearanceFrom>=p2(old).diam*.75-1e-7);assert.ok(p2(old).mouthClearanceTo>=p2(old).diam*.75-1e-7);
 assert.ok(p2(strict).mouthClearanceFrom>=p2(strict).diam*1.5-1e-7);assert.ok(p2(strict).mouthClearanceTo>=p2(strict).diam*1.5-1e-7);
 const c1=strict.layout.chambers.find(c=>c.part.id==='chamber1'),c2=strict.layout.chambers.find(c=>c.part.id==='chamber2');assert.equal(c1.part.volume,r.values.Vc1);assert.equal(c2.part.volume,r.values.Vc2);assert.ok(Math.abs(strict.depths.Lc1/strict.depths.Lc2-c1.part.grossVolume/c2.part.grossVolume)<1e-7);
});
