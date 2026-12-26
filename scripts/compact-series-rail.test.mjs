import {test} from "node:test";
import assert from "node:assert/strict";
import {directSizeLayout,seriesP2RightRailGap,pathCandidates,driverDistanceCost} from "../direct-size-model.js";
const diameter=a=>2*Math.sqrt(a/Math.PI);
const v={Vc1:110,Vc2:90,Lc1:45,Lc2:18,Ap1:250,Ap2:300,Lp1:38.4,Lp2:44.7,Sd:731.1};
const parts=v=>[1,2].flatMap(i=>[{id:"chamber"+i,label:"Chamber "+i,kind:"chamber",volume:v["Vc"+i],depth:v["Lc"+i],diam:diameter(v["Vc"+i]*1000/v["Lc"+i])},{id:"port"+i,label:"Port "+i,kind:"port",area:v["Ap"+i],depth:v["Lp"+i],diam:diameter(v["Ap"+i])}]);
const options={id:"bp6s",driverArea:v.Sd,autoLayout:true,compactCabinet:true,driverExcursionCm:3,driverDimensions:{diameter:38.1,depth:17}};
const c=(layout,id)=>layout.chambers.find(x=>x.part.id===id);
const p=(layout,id)=>layout.mounts.find(x=>x.portPart?.id===id);
const routeLength=points=>points.slice(1).reduce((n,b,i)=>n+Math.abs(b[0]-points[i][0])+Math.abs(b[1]-points[i][1]),0);
const assertPhysical=(layout,native)=>{
 assert.deepEqual(layout.notes,[]);
 assert.ok(layout.mounts.every(m=>m.apertureFits&&m.depthFits&&m.routeFits));
 for(const m of layout.mounts.filter(m=>m.portPart)){
  const idx=+m.portPart.id.slice(4);
  assert.equal(m.portPart.area,native["Ap"+idx]);assert.ok(Math.abs(routeLength(m.points)-native["Lp"+idx])<1e-6);
  assert.ok(m.mouthClearance+1e-6>=m.diam*1.5);
 }
 for(let i=1;i<=2;i++)assert.equal(c(layout,"chamber"+i).part.volume,native["Vc"+i]);
};
test("validated free side rail gap is closed by host-only compact preview shape; native dimensions and all mouth clearances stay valid",()=>{
 const input=parts(v),before=JSON.stringify(input);
 const baseline=directSizeLayout({...options,parts:input,preferDriverDistance:true});
 const optimized=directSizeLayout({...options,parts:input,preferDriverDistance:true,optimizeSeriesRail:true});
 assertPhysical(baseline,v);assertPhysical(optimized,v);
 assert.ok(seriesP2RightRailGap(baseline)>10);assert.ok(seriesP2RightRailGap(optimized)<1e-6);
 assert.ok(optimized.seriesRailOptimized);
 assert.ok(c(optimized,"chamber1").w<c(baseline,"chamber1").w);
 assert.ok(c(optimized,"chamber1").h>c(baseline,"chamber1").h);
 assert.deepEqual(c(optimized,"chamber2"),c(baseline,"chamber2"));
 assert.deepEqual(p(optimized,"port2").points,p(baseline,"port2").points);
 assert.equal(p(optimized,"port1").external,true);
 assert.equal(JSON.stringify(input),before);
});
test("stable optimized previews remain flush after a small edit, and do not optimize locked/native geometry",()=>{
 let previousLayout;
 for(const Lp2 of [44.7,44.7,44.72,44.75,44.7]){
  const next={...v,Lp2},r=directSizeLayout({...options,parts:parts(next),previousLayout,preferDriverDistance:true,optimizeSeriesRail:true});
  assertPhysical(r,next);assert.ok(seriesP2RightRailGap(r)<1e-6);
  if(previousLayout)assert.ok(Math.abs(c(r,"chamber1").w-c(previousLayout,"chamber1").w)<.2);
  previousLayout=r;
 }
 const locked=directSizeLayout({...options,parts:parts(v),autoLayout:false,optimizeSeriesRail:true});
 assert.equal(locked.seriesRailOptimized,undefined);
 const disabled=directSizeLayout({...options,parts:parts(v),optimizeSeriesRail:false});
 assert.equal(disabled.seriesRailOptimized,undefined);
});
test("small driver-distance preference chooses the farther of otherwise equal valid L paths",()=>{
 const room={x:0,y:0,w:30,h:100},driver={x0:0,x1:6,y0:72,y1:84,driverRegion:true,driverDiameter:35};
 const options={mouthClearance:1.5,bendRun:1};
 const baseline=pathCandidates([0,50],[1,0],55,5,room,[driver],null,options);
 const preferred=pathCandidates([0,50],[1,0],55,5,room,[driver],null,{...options,preferDriverDistance:true});
 assert.equal(baseline.length,preferred.length);assert.equal(baseline[0].bends,preferred[0].bends);
 assert.equal(baseline[0].points.at(-1)[1],83);assert.equal(preferred[0].points.at(-1)[1],17);
 assert.equal(baseline[0].mouthClearance,preferred[0].mouthClearance);
 assert.equal(routeLength(preferred[0].points),55);assert.ok(preferred[0].driverDistanceCost<preferred[1].driverDistanceCost);
 assert.ok(driverDistanceCost([driver],[driver],[driver])<.06);
});
