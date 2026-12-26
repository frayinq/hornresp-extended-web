import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pathCandidates,directSizeLayout} from '../direct-size-model.js';
const room={x:0,y:0,w:60,h:80},radius=5;
const lengthOf=ps=>ps.slice(1).reduce((l,b,i)=>l+Math.abs(b[0]-ps[i][0])+Math.abs(b[1]-ps[i][1]),0);
const hit=(a,b)=>Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)>1e-8&&Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)>1e-8;
function check(route,length,room){
  assert.ok(route);assert.ok(Math.abs(lengthOf(route.points)-length)<1e-7);
  for(const box of [...route.boxes,route.mouth])assert.ok(box.x0>=room.x-1e-8&&box.x1<=room.x+room.w+1e-8&&box.y0>=room.y-1e-8&&box.y1<=room.y+room.h+1e-8);
  const runs=route.boxes.slice(0,route.points.length-1);
  for(const [i,a] of runs.entries())for(const b of runs.slice(i+2))assert.ok(!hit(a,b),'nonadjacent runs overlap');
}
test('simple L follows the outer walls, longer labyrinth uses repeated parallel runs without shortening its port',()=>{
  const l=pathCandidates([0,5.2],[1,0],70,radius,room)[0];check(l,70,room);assert.equal(l.bends,1);assert.ok(Math.abs(l.points[1][0]-(room.w-radius))<.2);
  for(const [length,shape] of [[200,room],[300,{...room,w:65}]]){const p=pathCandidates([0,5],[1,0],length,radius,shape)[0];check(p,length,shape);assert.ok(p.bends>=4&&p.bends<=12);assert.ok(p.points[1][0]>p.points[3][0]);assert.ok(p.points[5][0]>p.points[3][0]);assert.equal(p.airRegions.substantiveSplit,false);}
  // The old 300 cm route in a 60×80 plane isolated a 232 cm² pocket.
  // A 65 cm-wide projection has a clean full-length alternative; never
  // pretend the disconnected arrangement in the narrower plane is valid.
  assert.equal(pathCandidates([0,5],[1,0],300,radius,room).length,0);
  assert.equal(pathCandidates([0,5],[1,0],1000,radius,room).length,0);
});
test('mouth and driver exclusion remain empty, not merely the visual duct centerline',()=>{
  const blocked={x0:40,x1:60,y0:0,y1:30};
  const candidates=pathCandidates([0,5.2],[1,0],70,radius,room,[blocked]);assert.ok(candidates.length);
  for(const p of candidates)for(const box of [...p.boxes,p.mouth])assert.ok(!hit(box,blocked));
});
test('long bass-reflex port is fitted using real dimensions or flagged if impossible',()=>{
  const r={id:'bass-reflex',driverArea:350,parts:[{id:'rearchamber',label:'Rear chamber',kind:'chamber',volume:150,depth:60,diam:2*Math.sqrt(2500/Math.PI)},{id:'rearport',label:'Port',kind:'port',area:80,depth:250,diam:2*Math.sqrt(80/Math.PI)}]};
  const l=directSizeLayout(r),p=l.mounts.find(m=>m.type==='port');assert.ok(p.routeFits&&p.points);assert.ok(p.external);assert.equal(p.axis,"x");assert.equal(p.bends,0);assert.equal(p.points.length,2);assert.ok(Math.abs(lengthOf(p.points)-250)<1e-7);
  assert.equal(l.chambers[0].part.volume,150);assert.equal(l.chambers[0].part.depth,60);
  const external=directSizeLayout({...r,parts:[r.parts[0],{...r.parts[1],depth:500}]});const ep=external.mounts.find(m=>m.type==='port');assert.ok(ep.routeFits||external.notes.length);if(ep.routeFits){assert.ok(Math.abs(lengthOf(ep.points)-500)<1e-7);if(ep.external){assert.equal(ep.back,0);assert.equal(ep.bends,0);assert.equal(ep.points.length,2);}}
  const impossible=directSizeLayout({...r,parts:[r.parts[0],{...r.parts[1],area:15000,diam:2*Math.sqrt(15000/Math.PI)}]});assert.ok(impossible.notes.length&&impossible.mounts.some(m=>m.type==='port'&&!m.routeFits));
});
