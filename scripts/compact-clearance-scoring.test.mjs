import {test} from "node:test";
import assert from "node:assert/strict";
import {wallSliverCost,parallelWallGapCost,forwardClearanceCost,driverDistanceCost,pathCandidates} from "../direct-size-model.js";
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+" != "+b);
const rect=(x0,x1,y0,y1)=>({x0,x1,y0,y1});
const scaled=(o,k)=>Object.fromEntries(Object.entries(o).map(([a,b])=>[a,typeof b==="number"?b*k:b]));
const scalePoints=(ps,k)=>ps.map(p=>p.map(v=>v*k));
test("parallel rail penalty is continuous, vanishes at true wall contact, fades with adequate separation",()=>{
 const diam=10;
 assert.equal(wallSliverCost(0,diam),0);
 assert.ok(wallSliverCost(1e-10,diam)<1e-8);
 assert.ok(wallSliverCost(.1,diam)<wallSliverCost(.5,diam));
 assert.ok(wallSliverCost(.5,diam)>wallSliverCost(10,diam));
 assert.ok(wallSliverCost(10,diam)>wallSliverCost(20,diam));
 assert.ok(Math.abs(wallSliverCost(.5,diam)-wallSliverCost(.500001,diam))<1e-5);
 const room={x:0,y:0,w:100,h:50};
 const flush=parallelWallGapCost([[0,5],[60,5]],room,diam),sliver=parallelWallGapCost([[0,5.5],[60,5.5]],room,diam),adequate=parallelWallGapCost([[0,25],[60,25]],room,diam);
 assert.ok(flush<adequate&&adequate<sliver,[flush,adequate,sliver].join(", "));
 const long=parallelWallGapCost([[0,5.5],[60,5.5],[60,20]],room,diam),short=parallelWallGapCost([[0,5.5],[10,5.5],[10,20]],room,diam);
 // Isolate adjacency fraction from the unrelated vertical wall distance.
 assert.ok(long>short,[long,short].join(", "));
 for(const k of [.01,.1,10,100]){near(wallSliverCost(.5*k,diam*k),wallSliverCost(.5,diam));near(parallelWallGapCost(scalePoints([[0,5.5],[60,5.5],[60,20]],k),scaled(room,k),diam*k),long);}
});
test("forward-mouth and driver proximity scores smoothly decline in dimensionless physical clearance",()=>{
 const min=15,nearM=forwardClearanceCost(15,min),mid=forwardClearanceCost(20,min),far=forwardClearanceCost(45,min);
 assert.ok(nearM>mid&&mid>far&&far>0);
 assert.ok(Math.abs(forwardClearanceCost(20,min)-forwardClearanceCost(20.00001,min))<1e-5);
 const driver={...rect(0,10,0,10),driverRegion:true,driverDiameter:20};
 const mouth=[rect(11,12,0,1)],further=[rect(21,22,0,1)],faraway=[rect(51,52,0,1)];
 assert.ok(driverDistanceCost(mouth,mouth,[driver])>driverDistanceCost(further,further,[driver]));
 assert.ok(driverDistanceCost(further,further,[driver])>driverDistanceCost(faraway,faraway,[driver]));
 for(const k of [.01,.1,10,100]){
  near(forwardClearanceCost(20*k,min*k),mid);
  near(driverDistanceCost(mouth.map(o=>scaled(o,k)),mouth.map(o=>scaled(o,k)),[scaled(driver,k)]),driverDistanceCost(mouth,mouth,[driver]));
 }
});
test("Compact soft scores rerank only hard-valid paths; lengths, bends and physical clearances survive",()=>{
 const room={x:0,y:0,w:50,h:40},start=[0,4],axis=[1,0],length=90,r=4;
 const old=pathCandidates(start,axis,length,r,room,[],null,{compactQuality:true});
 const newer=pathCandidates(start,axis,length,r,room,[],null,{compactQuality:true,smoothClearance:true});
 const sets=p=>p.map(q=>JSON.stringify(q.points)).sort();
 assert.deepEqual(sets(newer),sets(old));
 for(const route of newer){
  near(route.length,length);assert.ok(route.mouthClearance>=1.5*2*r-1e-7);
  assert.equal(route.smoothClearance,true);assert.ok(route.wallGapCost>=0&&Number.isFinite(route.wallGapCost));
 }
 assert.ok(newer[0].bends<=old[0].bends);
 const driver={...rect(0,6,72,84),driverRegion:true,driverDiameter:35};
 const opts={smoothClearance:true,preferDriverDistance:true};
 const p=pathCandidates([0,50],[1,0],55,5,{x:0,y:0,w:30,h:100},[driver],null,opts);
 assert.equal(p[0].points.at(-1)[1],17);
 assert.ok(p.every(q=>q.mouthClearance>=15-1e-7));
});
