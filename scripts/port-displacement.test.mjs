import {test} from 'node:test';import assert from 'node:assert/strict';
import {chamberPortDisplacement,segmentLengthInChamber} from '../port-displacement.js';
import {directSizeLayout} from '../direct-size-model.js';import {proposeAutoDepth} from '../auto-depth.js';
const dia=a=>2*Math.sqrt(a/Math.PI),c=(id,v,d)=>({id,label:id,kind:'chamber',volume:v,depth:d,diam:dia(v*1000/d)}),p=(id,a,l)=>({id,label:id,kind:'port',area:a,depth:l,diam:dia(a)}),close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const gross=c=>{const h=c.rotated?c.w:c.h,d=c.part.depth;return c.part.sectionWidth?h*d*c.part.sectionWidth/1000:Math.PI*(h/2)**2*d/1000};
const check=(l,parts)=>{assert.ok(l&&!l.offsetProjection);assert.equal(l.grossVolumeAccounted,true);const actual=chamberPortDisplacement(l);for(const c of l.chambers){const q=parts.find(p=>p.id===c.part.id);close(c.part.volume,q.volume);close(c.part.depth,q.depth);close(c.part.portDisplacement,actual.volumes[c.part.id]);close(c.part.grossVolume,q.volume+actual.volumes[c.part.id]);close(gross(c),c.part.grossVolume);}};
test('split centreline displacement is apportioned exactly, exterior and invalid not counted',()=>{
 const a={part:{id:'chamber1'},x:0,y:0,w:50,h:40},b={part:{id:'chamber2'},x:-40,y:0,w:40,h:40};
 const m={type:'port',routeFits:true,apertureFits:true,depthFits:true,from:'chamber2',to:'chamber1',portPart:p('port2',100,60),points:[[-20,10],[0,10],[30,10],[30,20]]};
 const out={...m,external:true,portPart:p('port1',100,10),points:[[50,20],[60,20]],from:'chamber1',to:'air'};const bad={...m,routeFits:false,portPart:p('port3',100,60)};
 const result=chamberPortDisplacement({chambers:[a,b],mounts:[m,out,bad]});assert.deepEqual(result.volumes,{chamber1:4,chamber2:2});assert.equal(result.ports.port2.chamber1.length,40);assert.equal(result.ports.port2.chamber2.length,20);assert.equal(result.ports.port1,undefined);assert.equal(result.ports.port3,undefined);
 assert.equal(segmentLengthInChamber([0,0],[40,0],a),0);
});
test('fixed chamber gross envelope expands by full internal port air while native volume and depth stay unchanged',()=>{
 const parts=[c('rearchamber',70,50),p('rearport',100,20)],input={id:'bass-reflex',parts,driverArea:200,driverDimensions:{diameter:21,depth:10}},original=JSON.stringify(parts);
 const l=directSizeLayout(input);check(l,parts);assert.equal(JSON.stringify(parts),original);close(l.chambers[0].part.grossVolume,72);close(l.chambers[0].part.portDisplacement,2);
 const longer=[c('rearchamber',70,50),p('rearport',100,45)];const n=directSizeLayout({...input,parts:longer,previousLayout:l});check(n,longer);assert.ok(n.chambers[0].part.grossVolume>=70);
});
test('BP6S screenshot preserves net V/L, accounts split port and prefers valid inside P1',()=>{
 const parts=[c('chamber1',218,98.68155),c('chamber2',140,63.37347),p('port1',250,38.4),p('port2',135,132)],input={id:'bp6s',parts,driverArea:731.1};const l=directSizeLayout(input);check(l,parts);
 const p2=l.mounts.find(m=>m.portPart?.id==='port2'),p1=l.mounts.find(m=>m.portPart?.id==='port1');assert.ok(p1.routeFits&&!p1.external);assert.ok(p2.routeFits);close(Object.values(l.portDisplacement.port2).reduce((sum,p)=>sum+p.displacement,0),135*132/1000);close(l.portDisplacement.port1.chamber1.displacement,250*38.4/1000);
});
test('Auto depth only installs converged gross shared-section fit; no acoustic volume/port change',()=>{
 const record={id:'bp6s',values:{Vc1:218,Vc2:140,Lc1:98.68155,Lc2:63.37347,Ap1:250,Ap2:135,Lp1:38.4,Lp2:132,Sd:731.1,Xmax:30,Lo1:0,Lo2:0}},before=structuredClone(record),p=proposeAutoDepth(record,{params:[]});assert.ok(p);assert.deepEqual(record,before);
 for(const c of p.layout.chambers){const i=c.part.id.slice(-1);close(c.part.volume,record.values['Vc'+i]);close(gross(c),c.part.grossVolume);close(c.part.depth,p.depths['Lc'+i]);}
 const chambers=p.layout.chambers;close(chambers[0].part.grossVolume/chambers[0].part.depth,chambers[1].part.grossVolume/chambers[1].part.depth);
 Object.assign(record.values,p.depths);const next=proposeAutoDepth(record,{params:[]},p.layout);assert.ok(next);assert.deepEqual(next.depths,p.depths);
});
test('folded internal P1 consumes modeled gross volume without reducing its 200 L net chamber',()=>{
 const parts=[c('chamber1',200,80),c('chamber2',200,80),p('port1',128,200),p('port2',45,25)],l=directSizeLayout({id:'bp6s',parts,driverArea:220,driverDimensions:{diameter:21,depth:10}});
 check(l,parts);const port=l.mounts.find(m=>m.portPart?.id==='port1'),front=l.chambers.find(c=>c.part.id==='chamber1');assert.ok(port.routeFits&&!port.external&&port.bends>=4);close(l.portDisplacement.port1.chamber1.length,200);close(l.portDisplacement.port1.chamber1.displacement,25.6);assert.ok(front.part.grossVolume>=225.6-1e-7);close(front.part.volume,200);close(front.part.depth,80);
});

test('starter BP6S uses straight right-wall exterior P1 and excludes its air from gross C1',()=>{
 const parts=[c('chamber1',125,45),c('chamber2',50,18),p('port1',250,38.4),p('port2',300,44.7)],l=directSizeLayout({id:'bp6s',parts,driverArea:731.1});check(l,parts);const p1=l.mounts.find(m=>m.portPart?.id==='port1');assert.ok(p1.external&&p1.routeFits);assert.equal(p1.axis,'x');assert.equal(p1.sign,-1);assert.equal(p1.bends,0);assert.equal(p1.points.length,2);close(p1.externalExtent,38.4);assert.equal(l.portDisplacement.port1,undefined);
});
