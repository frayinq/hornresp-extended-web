import {test} from "node:test";
import assert from "node:assert/strict";
import {sharedRouteWallQuality,sharedCabinetWallQuality} from "../shared-wall-quality.js";
import {pathCandidates,directSizeLayout} from "../direct-size-model.js";
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const length=p=>p.slice(1).reduce((s,b,i)=>s+Math.hypot(b[0]-p[i][0],b[1]-p[i][1]),0);
test("contact is physical wall length, unions overlapping rails, excludes aperture and tiny gaps",()=>{
 const room={x:0,y:0,w:55,h:40};
 const long=sharedRouteWallQuality([[0,6],[49,6],[49,34],[32.5,34]],6,room);
 near(long.total,117.5);near(long.ductRailShared,0);
 const parallel=sharedRouteWallQuality([[0,2],[20,2],[20,6],[8,6]],2,{x:0,y:0,w:30,h:30});
 assert.ok(parallel.ductRailShared>0);
 const gap=sharedRouteWallQuality([[0,2],[20,2],[20,6.001],[8,6.001]],2,{x:0,y:0,w:30,h:30});
 near(gap.ductRailShared,0);
 for(const s of [.01,.1,10,100]){
  const p=[[0,6],[49,6],[49,34],[32.5,34]].map(q=>q.map(n=>n*s)),q=sharedRouteWallQuality(p,6*s,{x:0,y:0,w:55*s,h:40*s});
  near(q.total/s,long.total);near(q.fraction,long.fraction);
 }
});
test("shared chamber partitions count only solid span, duplicate board/rail intervals counted once",()=>{
 const chambers=[{x:0,y:0,w:10,h:10,part:{depth:10,diam:10}},{x:10,y:0,w:10,h:10,part:{depth:10,diam:10}}];
 const boards=[{axis:"x",at:10,lo:0,hi:4},{axis:"x",at:10,lo:6,hi:10},{axis:"x",at:10,lo:6,hi:10},{axis:"y",at:0,lo:0,hi:20}];
 const p={type:"port",length:8,diam:2,points:[[0,1],[8,1]],routeFits:true,apertureFits:true,depthFits:true};
 const q=sharedCabinetWallQuality({chambers,boards,mounts:[p]});
 near(q.chamberShared,8);near(q.ductWallShared,8);near(q.total,16);
 const noFit=sharedCabinetWallQuality({chambers,boards,mounts:[{...p,routeFits:false}]});near(noFit.total,8);
 const distant=sharedCabinetWallQuality({chambers:[chambers[0],{...chambers[1],x:10.001}],boards,mounts:[]});near(distant.total,0);
});
test("Compact chooses materially more actual shared wall length at identical native bore/length and valid clearance",()=>{
 const room={x:0,y:0,w:55,h:40},start=[0,6],d=[1,0],L=93.5,options={smoothClearance:true,compactQuality:true};
 const routes=pathCandidates(start,d,L,6,room,[],null,options),best=routes[0],baseline=[[0,6],[49,6],[49,23.8],[22.3,23.8]];
 const base=sharedRouteWallQuality(baseline,6,room);
 assert.deepEqual(best.points,[[0,6],[49,6],[49,34],[32.5,34]]);
 near(best.sharedWallQuality.total,117.5);assert.ok(best.sharedWallQuality.total>base.total+30);
 near(length(best.points),L);assert.ok(best.mouthClearance>=18);
 const free=pathCandidates(start,d,L,6,room,[],null,{compactQuality:false,smoothClearance:false});
 assert.ok(free.every(r=>r.sharedWallQuality===undefined));
 assert.deepEqual(routes.map(r=>JSON.stringify(r.points)).sort(),free.map(r=>JSON.stringify(r.points)).sort());
});


test("Prefer labyrinth ports controls only same-duct shared partitions, without removing valid candidate routes",()=>{
 const room={x:0,y:0,w:50,h:40},L=85,r=4,opts={compactQuality:true,smoothClearance:true};
 const on=pathCandidates([0,r],[1,0],L,r,room,[],null,{...opts,preferLabyrinthPorts:true}),off=pathCandidates([0,r],[1,0],L,r,room,[],null,{...opts,preferLabyrinthPorts:false});
 const set=a=>a.map(p=>JSON.stringify(p.points)).sort();
 assert.deepEqual(set(on),set(off));assert.equal(on[0].bends,2);assert.equal(off[0].bends,2);
 assert.ok(on[0].sharedWallQuality.selfShared>20);near(off[0].sharedWallQuality.selfShared,0);
 assert.ok(off[0].sharedWallQuality.generalTotal>0);assert.ok(on[0].sharedWallQuality.generalTotal>0);
 for(const p of [on[0],off[0]]){near(length(p.points),L);assert.ok(p.mouthClearance>=1.5*2*r);}
 const free=pathCandidates([0,r],[1,0],L,r,room,[],null,{preferLabyrinthPorts:true});
 const freeOff=pathCandidates([0,r],[1,0],L,r,room,[],null,{preferLabyrinthPorts:false});
 assert.deepEqual(free,freeOff);
});
