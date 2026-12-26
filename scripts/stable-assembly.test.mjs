import {test} from 'node:test';import assert from 'node:assert/strict';
import {directSizeLayout} from '../direct-size-model.js';import {proposeAutoDepth} from '../auto-depth.js';
const dia=a=>2*Math.sqrt(a/Math.PI),c=(i,v,l)=>({id:'chamber'+i,volume:v,depth:l,diam:dia(v*1000/l),kind:'chamber',label:'C'+i}),p=(i,a,l)=>({id:'port'+i,area:a,depth:l,diam:dia(a),kind:'port',label:'P'+i});
const steps=m=>m.points?.slice(1).map((v,i)=>[Math.sign(v[0]-m.points[i][0]),Math.sign(v[1]-m.points[i][1])].join(',')).join(';');const routeSig=l=>l.mounts.filter(m=>m.type==='port').map(m=>[m.portPart.id,m.axis,m.sign,steps(m)]);
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function rectangle(l){const [a,b,c]=l.chambers;assert.ok(l.rectangularShared);approx(a.x,b.x);approx(a.w,b.w);approx(c.x,a.x+a.w);approx(c.y,a.y);approx(c.h,a.h+b.h);for(const q of l.chambers)approx(q.part.depth*q.part.sectionHeight*q.part.sectionWidth/1000,q.part.grossVolume??q.part.volume);assert.ok(l.mounts.filter(m=>m.type==='port').every(m=>m.routeFits&&m.apertureFits));}
test('exact visible BP8P video dimensions preserve rectangular side view and actual native depths/volumes across small and large changes',()=>{
 let previous=null,first=null;for(const [v2,l3,l1] of [[85,57,32],[84,57,32],[85,58,32.3],[76,85,32],[76,101,32]]){const parts=[c(1,89,80),c(2,v2,21.6),c(3,127,l3),p(1,44.77,l1),p(2,155.87,31),p(3,150,45)];const layout=directSizeLayout({id:'bp8p',parts,driverArea:350,previousLayout:previous});rectangle(layout);for(const ch of layout.chambers){const src=parts.find(p=>p.id===ch.part.id);assert.equal(src.depth,ch.part.depth);assert.equal(src.volume,ch.part.volume);}if(!first)first=layout;else if(l3<=58)assert.deepEqual(routeSig(layout),routeSig(first));previous=layout;}
});
test('actual Auto Depth fitting can reuse accepted cross section after edit and on reload; other input values stay unchanged',()=>{
 const r={id:'bp6s',values:{Vc1:110,Vc2:90,Lc1:45,Lc2:18,Ap1:250,Ap2:300,Lp1:38.4,Lp2:44.7,Sd:731.1,Xmax:30,Lo1:0,Lo2:0}};const a=proposeAutoDepth(r,{params:[]});assert.ok(a);Object.assign(r.values,a.depths);r.values.Vc1*=1.01;const b=proposeAutoDepth(r,{params:[]},a.layout);assert.ok(b);const oldPorts=a.layout.mounts.filter(m=>m.type==='port'),newPorts=b.layout.mounts.filter(m=>m.type==='port');
 // A genuinely newly feasible internal outlet may replace an exterior run;
 // otherwise the accepted folding pattern stays stable.
 if(JSON.stringify(routeSig(a.layout))!==JSON.stringify(routeSig(b.layout))){
   assert.equal(oldPorts.find(m=>m.portPart.id==='port1').external,true);
   assert.ok(!newPorts.find(m=>m.portPart.id==='port1').external);
   assert.ok(newPorts.find(m=>m.portPart.id==='port2').bends<oldPorts.find(m=>m.portPart.id==='port2').bends);
 }
 assert.ok(b.layout.mounts.every(m=>m.routeFits&&m.apertureFits&&m.depthFits));Object.assign(r.values,b.depths);const reload=proposeAutoDepth(r,{params:[]});assert.ok(reload);approx(reload.depths.Lc1,r.values.Lc1);approx(reload.depths.Lc2,r.values.Lc2);
});
