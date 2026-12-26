import {test} from 'node:test';import assert from 'node:assert/strict';import {projectedAirRegions} from '../projected-air-regions.js';import {pathCandidates,directSizeLayout} from '../direct-size-model.js';
const room={x:0,y:0,w:40,h:40},rect=(x0,x1,y0,y1)=>({x0,x1,y0,y1}),close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`),lengthOf=ps=>ps.slice(1).reduce((n,b,i)=>n+Math.abs(b[0]-ps[i][0])+Math.abs(b[1]-ps[i][1]),0);
test('wall-to-wall cut truly separates two positive 2D regions; side wall hugging and tiny positive channel stay connected',()=>{
 const split=projectedAirRegions(room,[rect(18,22,0,40)],4);assert.equal(split.connected,false);assert.equal(split.substantiveSplit,true);assert.deepEqual(split.areas,[720,720]);
 const flush=projectedAirRegions(room,[rect(0,4,0,40)],4);assert.equal(flush.connected,true);assert.equal(flush.narrowArea,0);
 const gap=projectedAirRegions(room,[rect(18,22,0,39.999)],4);assert.equal(gap.connected,true);close(gap.freeArea,1440.004);assert.ok(gap.pocketPenalty>0);
 const ignored=projectedAirRegions(room,[{...rect(18,22,0,40),airOnly:true},rect(20,20,0,40)],4);assert.equal(ignored.connected,true);close(ignored.freeArea,1600);
});
test('multiple real duct boxes and a corner-touch closure are detected without counting shared solids twice',()=>{
 const joined=projectedAirRegions(room,[rect(18,22,0,22),rect(18,22,18,40)],4);assert.equal(joined.regions,2);close(joined.freeArea,1440);
 const near=projectedAirRegions(room,[rect(18,22,0,19),rect(18,22,20,40)],4);assert.equal(near.regions,1);assert.ok(near.pocketPenalty>0);
 const pocket=projectedAirRegions(room,[rect(0,5,8,12),rect(5,9,8,26),rect(0,9,22,26)],4);assert.equal(pocket.regions,2);assert.ok(pocket.areas.at(-1)>0);
});
test('existing legal route search rejects transverse wall-to-wall L, retains connected alternatives and exact length',()=>{
 const r=4,room={x:0,y:0,w:50,h:40},start=[0,20],l=52;let rejected=0;const routes=pathCandidates(start,[1,0],l,r,room,[],null,{onDisconnected:()=>{rejected++;}});
 assert.ok(rejected>0,'actual candidate search detects a split');assert.ok(routes.length,'existing alternate fits');
 for(const q of routes){assert.equal(q.airRegions.substantiveSplit,false);close(lengthOf(q.points),l);assert.ok(q.mouthClearance>=12-1e-7);assert.equal(projectedAirRegions(room,q.boxes,8).substantiveSplit,false);}
 assert.ok(!routes.some(q=>JSON.stringify(q.points)===JSON.stringify([[0,20],[46,20],[46,26]])));
});
test('narrow connected pocket is scored softly, not rejected; a wall-flush layout incurs no pocket penalty',()=>{
 const narrow=projectedAirRegions(room,[rect(1,5,0,35)],4),flush=projectedAirRegions(room,[rect(0,4,0,35)],4);
 assert.ok(narrow.connected&&flush.connected);close(narrow.narrowArea,35);assert.ok(narrow.pocketPenalty>flush.pocketPenalty);assert.equal(flush.pocketPenalty,0);
});

test('a mathematically isolated tiny sliver is recorded and penalized but not a substantive second chamber',()=>{
 const pocket=projectedAirRegions(room,[rect(0,40,.2,4.2)],4);assert.equal(pocket.connected,false);assert.equal(pocket.regions,2);assert.equal(pocket.substantiveSplit,false);close(pocket.isolatedArea,8);assert.ok(pocket.pocketPenalty>0);
});

test('BP6S exact ratio screenshot long P2 can resize preview gross layout 140→146→140 without native changes',async()=>{
 const {directSizeLayout}=await import('../direct-size-model.js');
 const dia=a=>2*Math.sqrt(a/Math.PI),depth=(v,ar)=>Math.cbrt(4*v*1000*ar*ar/Math.PI);
 const chamber=(i,v,ar)=>({id:'chamber'+i,label:'C'+i,kind:'chamber',volume:v,depth:depth(v,ar),diam:dia(v*1000/depth(v,ar))});
 const port=(i,a,l)=>({id:'port'+i,label:'P'+i,kind:'port',area:a,depth:l,diam:dia(a)});
 const chambers=[chamber(1,125,.75667381421372),chamber(2,90,.30266952568549)],snapshot=structuredClone(chambers);
 let prior;
 for(const length of [140,146,140]){
   const parts=[...chambers,port(1,250,38.4),port(2,181,length)];
   const l=directSizeLayout({id:'bp6s',parts,driverArea:731.1,autoLayout:true,routing:{mouthClearance:1.5},previousLayout:prior});
   assert.deepEqual(l.notes,[]);assert.ok(l.grossVolumeAccounted);assert.deepEqual(chambers,snapshot);
   const p=l.mounts.find(m=>m.portPart?.id==='port2');
   assert.ok(p.routeFits&&p.apertureFits&&p.depthFits);
   assert.ok(p.mouthClearanceFrom>=1.5*p.diam&&p.mouthClearanceTo>=1.5*p.diam);
   const actualLength=p.points.slice(1).reduce((n,x,i)=>n+Math.hypot(x[0]-p.points[i][0],x[1]-p.points[i][1]),0);
   assert.ok(Math.abs(actualLength-length)<1e-6);
   for(const c of l.chambers){const native=chambers.find(x=>x.id===c.part.id);assert.equal(c.part.volume,native.volume);assert.equal(c.part.enteredDepth,native.depth);assert.ok(Math.abs(c.part.depth*c.part.sectionWidth*c.part.sectionHeight/1000-c.part.grossVolume)<1e-6);}
   for(const air of Object.values(l.projectedAirAudit)){assert.equal(air.regions,1);assert.equal(air.substantiveSplit,false);}
   prior=l;
 }
});
