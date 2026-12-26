import {test} from 'node:test';
import assert from 'node:assert/strict';
import {directSizeLayout,footprintDistance,pathCandidates} from '../direct-size-model.js';
import {proposeAutoDepth} from '../auto-depth.js';
const dia=a=>2*Math.sqrt(a/Math.PI);
const chamber=(i,v,l)=>({id:'chamber'+i,kind:'chamber',volume:v,depth:l,diam:dia(v*1000/l),label:'C'+i});
const port=(i,a,l)=>({id:'port'+i,kind:'port',area:a,depth:l,diam:dia(a),label:'P'+i});
const model=(id,v,routing)=>directSizeLayout({id,routing,parts:[chamber(1,v,45),chamber(2,v,45),chamber(3,v,45),port(1,100,30),port(2,100,30),port(3,100,30)],driverArea:350,driverDimensions:{diameter:26,depth:14}});
const clip=(b,c)=>{const p={x0:Math.max(b.x0,c.x),x1:Math.min(b.x1,c.x+c.w),y0:Math.max(b.y0,c.y),y1:Math.min(b.y1,c.y+c.h)};return p.x1-p.x0>1e-8&&p.y1-p.y0>1e-8?p:null;};
const footprints=(p,c)=>{const boxes=(p.boxes??[]).map(b=>clip(b,c)).filter(Boolean);if([p.from,p.to].includes(c.part.id)){const r=p.diam/2,b=p.axis==='x'?{x0:p.at,x1:p.at,y0:p.center-r,y1:p.center+r}:{x0:p.center-r,x1:p.center+r,y0:p.at,y1:p.at};if(b.x0>=c.x-1e-8&&b.x1<=c.x+c.w+1e-8&&b.y0>=c.y-1e-8&&b.y1<=c.y+c.h+1e-8)boxes.push(b);}return boxes;};
const gap=(a,b)=>Math.min(...a.flatMap(x=>b.map(y=>footprintDistance(x,y))));
function check(layout){
 const ports=layout.mounts.filter(m=>m.type==='port'&&m.routeFits&&m.apertureFits&&m.depthFits);
 for(const [i,a] of ports.entries())for(const b of ports.slice(i+1))for(const c of layout.chambers){
   const u=footprints(a,c),v=footprints(b,c);if(u.length&&v.length)assert.ok(gap(u,v)>=layout.portGap-1e-7,`${c.part.id}: ${a.portPart.id}/${b.portPart.id} gap ${gap(u,v)} vs ${layout.portGap}`);
 }
 for(const p of ports)if(p.points)assert.ok(Math.abs(p.points.slice(1).reduce((n,q,i)=>n+Math.abs(q[0]-p.points[i][0])+Math.abs(q[1]-p.points[i][1]),0)-p.length)<1e-7);
}
test('shared chambers reserve half real frame diameter between different port bodies and openings',()=>{
 for(const id of ['bp6s','bp6p','bpa','bp8p','bp8s','bpb','bpc','dbr','abc'])for(const v of [40,80,110,160]){const l=model(id,v);assert.equal(l.portGap,13);check(l);}
 const cramped=model('bp6s',40);assert.ok(cramped.notes.length&&cramped.mounts.some(p=>p.type==='port'&&!p.routeFits));
});
test('separate chambers may share a real partition without an artificial inter-port gap',()=>{
 const l=directSizeLayout({id:'bp6p',routing:{mouthClearance:.75},parts:[chamber(1,80,45),chamber(2,80,45),port(1,30,39),port(2,30,39)],driverArea:350,driverDimensions:{diameter:26,depth:14}});assert.ok(!l.notes.length);check(l);
 const a=l.mounts.find(m=>m.portPart?.id==='port1'),b=l.mounts.find(m=>m.portPart?.id==='port2');
 assert.ok(a.routeFits&&b.routeFits&&!a.external&&!b.external);assert.equal(gap(a.boxes,b.boxes),12);assert.ok(gap(a.boxes,b.boxes)<l.portGap,'internal ports can be close across a solid partition');
});
test('Auto Depth can adapt actual depths to wider port separation, preserving all other input values',()=>{
 const r={id:'bp6s',values:{Vc1:110,Vc2:90,Lc1:45,Lc2:18,Ap1:250,Ap2:300,Lp1:38.4,Lp2:44.7,Sd:731.1,Xmax:30,Lo1:0,Lo2:0}},old=structuredClone(r);
 const proposal=proposeAutoDepth(r,{params:[]});assert.ok(proposal);assert.deepEqual(r,old);assert.equal(proposal.layout.portGap,proposal.layout.mounts[0].diam/2);check(proposal.layout);
});
test('half-diameter clearance uses Euclidean corner distance, not enlarged square bounds; own labyrinth folds unchanged',()=>{
 assert.equal(footprintDistance({x0:0,x1:3,y0:0,y1:4},{x0:6,x1:7,y0:8,y1:9}),5);
 const p=pathCandidates([0,5],[1,0],200,5,{x:0,y:0,w:60,h:80})[0];assert.ok(p.bends>=4);
});
