import {test} from 'node:test';import assert from 'node:assert/strict';
import {compactResidualQuality,pathCandidates,directSizeLayout} from '../direct-size-model.js';
const lengthOf=ps=>ps.slice(1).reduce((s,b,i)=>s+Math.abs(b[0]-ps[i][0])+Math.abs(b[1]-ps[i][1]),0),close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test('Compact ranks already valid labyrinths by tight shape and clean residual rectangle, without generating new candidates',()=>{
 const room={x:0,y:0,w:50,h:40},r=4,l=90,free=pathCandidates([0,r],[1,0],l,r,room),compact=pathCandidates([0,r],[1,0],l,r,room,[],null,{compactQuality:true});
 const pointSet=routes=>routes.map(q=>JSON.stringify(q.points)).sort();assert.deepEqual(pointSet(free),pointSet(compact),'candidate generation identical');
 assert.deepEqual(free[0].points,[[0,4],[46,4],[46,36],[34,36]]);assert.equal(free[0].bends,2);assert.equal(compact[0].bends,2);
 const a=compactResidualQuality(free[0].boxes,room,r*2,l),b=compact[0].compactQuality;assert.ok(b.density>a.density);assert.ok(b.rectangle>a.rectangle+.3);assert.ok(b.penalty<a.penalty-.2);
 for(const route of [free[0],compact[0]]){close(lengthOf(route.points),l);assert.ok(route.mouthClearance>=1.5*2*r-1e-7);}
});
test('Compact bass reflex keeps a genuinely tighter U-fold at identical physical chamber, volume and clearance',()=>{
 const dia=a=>2*Math.sqrt(a/Math.PI),parts=[{id:'rearchamber',label:'C1',kind:'chamber',volume:60,depth:40,diam:dia(1500)},{id:'rearport',label:'P1',kind:'port',area:50,depth:70,diam:dia(50)}],input={id:'bass-reflex',parts,driverArea:100,driverDimensions:{diameter:13,depth:5}};
 const free=directSizeLayout(input),compact=directSizeLayout({...input,compactCabinet:true});const a=free.mounts.find(m=>m.type==='port'),b=compact.mounts.find(m=>m.type==='port');
 assert.ok(a.routeFits&&b.routeFits&&!a.external&&!b.external);assert.equal(a.bends,2);assert.equal(b.bends,2);assert.equal(a.compactQuality,undefined);assert.ok(b.compactQuality);
 const qa=compactResidualQuality(a.boxes,free.chambers[0],a.diam,a.length);assert.ok(b.compactQuality.penalty<qa.penalty-.35);assert.ok(b.compactQuality.density>.75&&b.compactQuality.rectangle>.85);
 for(const l of [free,compact]){const room=l.chambers[0],p=l.mounts.find(m=>m.type==='port');close(room.part.volume,60);close(room.part.grossVolume,63.5);close(room.part.depth,40);close(lengthOf(p.points),70);assert.ok(p.mouthClearance>=1.5*p.diam-1e-7);}
 close(compact.chambers[0].h,Math.sqrt(63.5*1000/40/Math.PI)*2);
 const repeat=directSizeLayout({...input,compactCabinet:true,previousLayout:compact});assert.deepEqual(repeat.mounts.find(m=>m.type==='port').points,b.points);
});
