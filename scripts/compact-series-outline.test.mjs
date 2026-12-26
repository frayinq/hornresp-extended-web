import {test} from "node:test";
import assert from "node:assert/strict";
import {directSizeLayout,seriesP2BottomSliver} from "../direct-size-model.js";
const diameter=a=>2*Math.sqrt(a/Math.PI),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+" != "+b);
const vol=[88,80],ar=[.76,.65],depth=vol.map((v,i)=>Math.cbrt(4*v*1000/Math.PI*ar[i]**2)),area=[250,300],length=[38.4,44.7];
const parts=vol.flatMap((v,i)=>[{id:"chamber"+(i+1),kind:"chamber",label:"C"+(i+1),volume:v,depth:depth[i],diam:diameter(v*1000/depth[i])},{id:"port"+(i+1),kind:"port",label:"P"+(i+1),area:area[i],depth:length[i],diam:diameter(area[i])}]);
const options={id:"bp6s",parts,driverArea:731.1,autoLayout:false,compactCabinet:true,compactRouting:true,preferDriverDistance:true};
const c=(l,id)=>l.chambers.find(c=>c.part.id===id);
const p=(l,id)=>l.mounts.find(m=>m.portPart?.id===id);
const lengthOf=points=>points.slice(1).reduce((n,b,i)=>n+Math.hypot(b[0]-points[i][0],b[1]-points[i][1]),0);
test("Align edges resolves the reproduced BP6S overall cabinet step without changing native AR, depth or net volume",()=>{
 const before=JSON.stringify(options),l=directSizeLayout(options);
 assert.deepEqual(l.notes,[]);assert.ok(l.mounts.every(m=>m.apertureFits&&m.depthFits&&m.routeFits));
 assert.ok(l.seriesBottomSliverOptimized);
 const a=c(l,"chamber1"),b=c(l,"chamber2");
 near(a.y,b.y);near(a.h,b.h);near(a.y+a.h,b.y+b.h);near(seriesP2BottomSliver(l),0);
 near(a.x,b.x+b.w);
 for(const room of [a,b]){
  const i=+room.part.id.slice(-1)-1;
  near(room.part.volume,vol[i]);near(room.part.depth,depth[i]);
  near(room.part.depth/diameter(vol[i]*1000/room.part.depth),ar[i]);
  near(room.part.depth*room.part.sectionHeight*room.part.sectionWidth/1000,room.part.grossVolume);
 }
 near(a.part.grossVolume+b.part.grossVolume,vol[0]+vol[1]+area[1]*length[1]/1000);
 for(const [i,m] of [p(l,"port1"),p(l,"port2")].entries()){
  near(lengthOf(m.points),length[i]);near(m.portPart.area,area[i]);assert.ok(m.mouthClearance>=m.diam*1.5-1e-6);
 }
 assert.equal(p(l,"port1").external,true);assert.equal(JSON.stringify(options),before);
 let prior=l;
 for(let i=0;i<2;i++){
  const next=directSizeLayout({...options,previousLayout:prior});
  assert.deepEqual(next.notes,[]);
  for(const id of ["chamber1","chamber2"]){const x=c(next,id),y=c(l,id);for(const k of ["x","y","w","h"])near(x[k],y[k]);}
  for(const id of ["port1","port2"]){const x=p(next,id).points,y=p(l,id).points;assert.equal(x.length,y.length);x.forEach((v,i)=>{near(v[0],y[i][0]);near(v[1],y[i][1]);});}
  prior=next;
 }
});
test("the optional rectangle refinement never runs with edge alignment disabled",()=>{
 const l=directSizeLayout({...options,compactCabinet:false});
 assert.equal(l.seriesBottomSliverOptimized,undefined);
 assert.deepEqual(l.notes,[]);for(const room of l.chambers){const i=+room.part.id.slice(-1)-1;near(room.part.depth,depth[i]);near(room.part.volume,vol[i]);}
});
