import {test} from "node:test";
import assert from "node:assert/strict";
import {directSizeLayout,internalPreferenceBudget} from "../direct-size-model.js";
const d=a=>2*Math.sqrt(a/Math.PI),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+" != "+b);
const port=(l,id)=>l.mounts.find(m=>m.portPart?.id===id);
const external=l=>l.mounts.filter(m=>m.type==="port"&&m.external).length;
const routeLength=p=>p.points.slice(1).reduce((n,b,i)=>n+Math.abs(b[0]-p.points[i][0])+Math.abs(b[1]-p.points[i][1]),0);
const valid=l=>assert.ok(!l.notes.length&&l.mounts.every(m=>m.apertureFits&&m.depthFits&&m.routeFits));
const boxInput={id:"bass-reflex",parts:[{id:"rearchamber",kind:"chamber",label:"C1",volume:25,depth:25,diam:d(1000)},{id:"rearport",kind:"port",label:"P1",area:75,depth:45,diam:d(75)}],driverArea:100,driverDimensions:{diameter:13,depth:5},compactCabinet:true};
test("bounded internal preference installs a real internal BR duct and exact duct displacement",()=>{
 const original=JSON.stringify(boxInput),base=directSizeLayout(boxInput),preferred=directSizeLayout({...boxInput,preferInternalPorts:true});
 valid(base);valid(preferred);assert.equal(external(base),1);assert.equal(external(preferred),0);
 const p=port(preferred,"rearport"),c=preferred.chambers[0];
 near(routeLength(p),45);near(p.diam,d(75));assert.ok(p.mouthClearance>=1.5*p.diam-1e-6);
 near(c.part.volume,25);near(c.part.depth,25);near(c.part.grossVolume,28.375);near(c.part.portDisplacement,3.375);
 near(c.part.depth*c.part.sectionHeight*c.part.sectionWidth/1000,c.part.grossVolume);
 assert.ok(c.h<=87.5&&c.w<=25.001);
 assert.equal(JSON.stringify(boxInput),original);
 const restored=directSizeLayout({...boxInput,preferInternalPorts:true,previousLayout:preferred});valid(restored);assert.equal(external(restored),0);
 near(restored.chambers[0].part.grossVolume,28.375);
});
test("internal priority is disabled for Free or locked model inputs and does not fabricate a fit",()=>{
 const free=directSizeLayout({...boxInput,compactCabinet:false,preserveChamberShape:true});
 const requested=directSizeLayout({...boxInput,compactCabinet:false,preserveChamberShape:true,preferInternalPorts:true});
 assert.deepEqual(requested,free);
 const impossible={...boxInput,parts:boxInput.parts.map(p=>p.kind==="port"?{...p,depth:180}:p)};
 const baseline=directSizeLayout(impossible),preferred=directSizeLayout({...impossible,preferInternalPorts:true});
 assert.equal(external(preferred),external(baseline));
 assert.ok(preferred.notes.length>=baseline.notes.length||preferred.mounts.every(m=>m.apertureFits&&m.routeFits&&m.depthFits));
 near(preferred.chambers[0].part.volume,25);
});
test("BP6S external fallback retains checked geometry and exact volume if no bounded internal package qualifies",()=>{
 const v=[110,90],l=[45,18],a=[250,300],p=[38.4,44.7],parts=[1,2].flatMap((i,j)=>[{id:"chamber"+i,kind:"chamber",label:"C"+i,volume:v[j],depth:l[j],diam:d(v[j]*1000/l[j])},{id:"port"+i,kind:"port",label:"P"+i,area:a[j],depth:p[j],diam:d(a[j])}]);
 const input={id:"bp6s",parts,driverArea:731.1,driverDimensions:{diameter:38.1,depth:17},driverExcursionCm:3,autoLayout:true,compactCabinet:true,preferDriverDistance:true};
 const base=directSizeLayout(input),preferred=directSizeLayout({...input,preferInternalPorts:true});
 valid(base);valid(preferred);assert.ok(external(preferred)<=external(base));
 for(const c of preferred.chambers){const index=+c.part.id.slice(-1)-1;near(c.part.volume,v[index]);near(c.part.grossVolume,c.part.volume+c.part.portDisplacement);near(c.part.depth*c.part.sectionHeight*c.part.sectionWidth/1000,c.part.grossVolume);}
 for(const m of preferred.mounts.filter(m=>m.portPart)){const index=+m.portPart.id.slice(-1)-1;near(routeLength(m),p[index]);near(m.diam,d(a[index]));assert.ok(m.mouthClearance>=1.5*m.diam-1e-6);}
});

test("geometry and optional search budget are independent of simulated CPU speed",t=>{
 const opts={...boxInput,preferInternalPorts:true};
 const fast=directSizeLayout(opts);
 let fake=0;t.mock.method(performance,"now",()=>fake+=10000);
 const slow=directSizeLayout(opts);
 assert.deepEqual(slow,fast);assert.equal(external(slow),0);
 assert.equal(internalPreferenceBudget(opts),4);
 const long={...opts,parts:opts.parts.map(p=>p.kind==="port"?{...p,depth:180}:p)};
 assert.equal(internalPreferenceBudget(long),0);
 const paired={...opts,parts:[...opts.parts,{id:"port2",kind:"port",area:100,depth:20}]};
 assert.equal(internalPreferenceBudget(paired),0,"long first duct makes optional Cartesian search too expensive");
 const shortPaired={...paired,parts:paired.parts.map(p=>p.id==="rearport"?{...p,depth:20}:p)};
 assert.equal(internalPreferenceBudget(shortPaired),1);
 assert.equal(internalPreferenceBudget({...shortPaired,parts:[...shortPaired.parts,{id:"port3",kind:"port",area:100,depth:20}]}),0);
});

test("Compact routing optimization works independently of cabinet edge alignment",()=>{
 const l=directSizeLayout({...boxInput,compactCabinet:false,compactRouting:true,preferInternalPorts:true});
 valid(l);assert.equal(l.compactCabinet,undefined);assert.equal(external(l),0);near(l.chambers[0].part.grossVolume,28.375);
});
