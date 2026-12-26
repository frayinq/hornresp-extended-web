import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizePortRouting,restorePortRouting,DEFAULT_PORT_ROUTING} from '../port-routing-preferences.js';
import {pathCandidates,externalPortRoute,directSizeLayout,forwardMouthClearance,cabinetEnvelopeWaste,betterExternalRoute} from '../direct-size-model.js';
const dia=a=>2*Math.sqrt(a/Math.PI),depth=(v,ar)=>Math.cbrt(4*v*1000*ar*ar/Math.PI);
const c=(id,v,ar)=>({id,label:id,kind:'chamber',volume:v,depth:depth(v,ar),diam:dia(v*1000/depth(v,ar))}),p=(id,a,l)=>({id,label:id,kind:'port',area:a,depth:l,diam:dia(a)});
const lengthOf=ps=>ps.slice(1).reduce((sum,b,i)=>sum+Math.abs(b[0]-ps[i][0])+Math.abs(b[1]-ps[i][1]),0);
const steps=ps=>ps.slice(1).map((b,i)=>Math.abs(b[0]-ps[i][0])+Math.abs(b[1]-ps[i][1]));
const close=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b);
test('Experimental port routing defaults to 1.5 diameters; configurable override and input bounds',()=>{
 assert.deepEqual(normalizePortRouting(),{mouthClearance:1.5,bendRun:1});assert.deepEqual(DEFAULT_PORT_ROUTING,normalizePortRouting(null));
 assert.deepEqual(normalizePortRouting({mouthClearance:1.5,bendRun:1.8}),{mouthClearance:1.5,bendRun:1.8});
 assert.deepEqual(normalizePortRouting({mouthClearance:-50,bendRun:0}),{mouthClearance:.5,bendRun:1});
 assert.deepEqual(normalizePortRouting({mouthClearance:'bad',bendRun:null}),{mouthClearance:1.5,bendRun:1});
});
test('113L, AR.75, 128cm² fixture validates configurable forward clearance and bend spacing',()=>{
 const d=dia(128),r=d/2,room={x:0,y:0,w:depth(113,.75),h:60};
 const ordinary=pathCandidates([0,r],[1,0],30,r,room,[],null,{mouthClearance:.75})[0];assert.equal(ordinary.bends,0);
 const stricter=pathCandidates([0,r],[1,0],30,r,room,[],null,{mouthClearance:1.5});assert.ok(stricter.length&&!stricter.some(q=>q.bends===0));
 for(const f of [.75,1.5])for(const l of [30,42,44,55,60,69,111,140,200]){
   const routes=pathCandidates([0,r],[1,0],l,r,room,[],null,{mouthClearance:f,bendRun:1.2});
   for(const q of routes){close(lengthOf(q.points),l);assert.ok(q.mouthClearance>=f*d-1e-7);
     assert.ok(steps(q.points).slice(1,-1).every(run=>run>=1.2*d-1e-7));}
 }
});
test('outside corner route stays fully out of native chamber, inside lateral wall span and full length',()=>{
 const d=dia(128),source={x:0,y:0,w:40,h:50},routing={mouthClearance:.75,bendRun:1};
 for(const l of [69,111,160]){
  const q=externalPortRoute({axis:'y',at:50,lo:0,hi:40,sign:-1,diam:d,length:l,source,routing});
  assert.ok(q&&q.external);assert.equal(q.back,0);assert.equal(q.forward,l);close(lengthOf(q.points),l);
  assert.ok(q.center===d/2||Math.abs(q.center-(40-d/2))<1e-7);
  for(const b of q.boxes)assert.ok(b.y0>=50-1e-7&&b.x0>=-1e-7&&b.x1<=40+1e-7);
  assert.ok(q.mouthClearanceFrom>=d*.75-1e-7&&q.mouthClearanceTo>=d*.75-1e-7);
  assert.equal(q.bends,0);assert.equal(q.points.length,2);close(q.externalExtent,l);
 }
 assert.equal(externalPortRoute({axis:'y',at:50,lo:0,hi:10,sign:-1,diam:d,length:69,source,routing}),null);
});
test('same-bore shared-wall labyrinth preserves non-overlapping antiparallel passages',()=>{
 const room={x:0,y:0,w:60,h:80},d=10,q=pathCandidates([0,5],[1,0],200,d/2,room)[0];
 assert.ok(q&&q.bends>=4);assert.ok(q.parallelContact>0,'actual adjacent parallel runs share a partition');
 close(lengthOf(q.points),200);assert.ok(steps(q.points).slice(1,-1).every(l=>l>=d-1e-7));
 const first=q.boxes.slice(0,q.points.length-1);
 for(const [i,a] of first.entries())for(const b of first.slice(i+2))assert.ok(Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)<=1e-7||Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)<=1e-7);
});
test('user BP6S volume sweeps retain native inputs and independently verify both P2 terminal clearances',()=>{
 for(const compactCabinet of [false,true])for(const factor of [.75,1.5]){
  let previousLayout=null,checked=0;
  for(const V2 of [102,95,85,75,65,55,42,30,20,10,1,.01,10,30,55,75,102]){
   const parts=[c('chamber1',66.3,.75),c('chamber2',V2,.3),p('port1',128,69),p('port2',300,44.7)],snapshot=JSON.stringify(parts);
   const l=directSizeLayout({id:'bp6s',parts,driverArea:220,driverDimensions:{diameter:21,depth:10},compactCabinet,acousticOffsets:[{key:'Lo1',offset:0},{key:'Lo2',offset:0}],routing:{mouthClearance:factor},previousLayout});
   assert.equal(JSON.stringify(parts),snapshot);
   for(const room of l.chambers){const original=parts.find(p=>p.id===room.part.id);close(room.part.volume,original.volume);close(room.part.depth,original.depth);}
   for(const m of l.mounts.filter(m=>m.type==='port'&&m.apertureFits&&m.routeFits&&m.points)){
    close(lengthOf(m.points),m.length);if(m.portPart.id==='port2'){assert.ok(m.mouthClearanceFrom>=factor*m.diam-1e-7);assert.ok(m.mouthClearanceTo>=factor*m.diam-1e-7);checked++;}
    if(m.external){assert.equal(m.back,0);assert.equal(m.forward,m.length);assert.equal(m.bends,0);assert.equal(m.points.length,2);}
   }
   if(!l.offsetProjection&&l.mounts.filter(m=>m.type==='port').every(m=>m.routeFits&&m.apertureFits))previousLayout=l;
  }
  assert.ok(checked>0,'native route with both terminal clearances exists');
 }
});

test('migrate retired stored .75 default once, preserving other preferences and explicit newer .75',()=>{
 assert.deepEqual(restorePortRouting(null,{mouthClearance:.75,bendRun:1.3}),{mouthClearance:1.5,bendRun:1.3});
 assert.deepEqual(restorePortRouting(null,{mouthClearance:2.25,bendRun:1.3}),{mouthClearance:2.25,bendRun:1.3});
 assert.deepEqual(restorePortRouting({mouthClearance:.75,bendRun:1.3},{mouthClearance:1.5}),{mouthClearance:.75,bendRun:1.3});
});
test('default BP6S C1 sweep cannot label a short C2 terminal as fitted at 1.5 bore diameters',()=>{
 let prior=null;for(const compactCabinet of [false,true])for(const v of [140,130,125,120,110,90,60,42,20,1]){
  const V2=50,L2=18,L1=45*Math.cbrt(v/125),parts=[{id:'chamber1',label:'Chamber 1',kind:'chamber',volume:v,depth:L1,diam:dia(v*1000/L1)},{id:'chamber2',label:'Chamber 2',kind:'chamber',volume:V2,depth:L2,diam:dia(V2*1000/L2)},p('port1',250,38.4),p('port2',300,44.7)];
  const layout=directSizeLayout({id:'bp6s',parts,driverArea:731.1,driverDimensions:{},compactCabinet,previousLayout:prior});
  assert.equal(layout.routing.mouthClearance,1.5);for(const cm of layout.chambers){const source=parts.find(p=>p.id===cm.part.id);close(cm.part.depth,source.depth);close(cm.part.volume,source.volume);}
  const p2=layout.mounts.find(m=>m.portPart?.id==='port2');if(p2?.routeFits){assert.ok(p2.mouthClearanceFrom>=p2.diam*1.5-1e-7);assert.ok(p2.mouthClearanceTo>=p2.diam*1.5-1e-7);}
  else assert.ok(layout.notes.length,'invalid rear port receives genuine warning');
 }
});

test('external side preferred over any vertical candidate, and full straight body/outlet must clear obstacles',()=>{
 const d=10,source={x:0,y:0,w:40,h:50},routing={mouthClearance:1.5};
 const side=externalPortRoute({axis:'x',at:40,lo:0,hi:50,sign:-1,diam:d,length:120,source,routing}),vertical=externalPortRoute({axis:'y',at:50,lo:0,hi:40,sign:-1,diam:d,length:120,source,routing});
 assert.ok(side&&vertical);assert.equal(side.bends,0);assert.ok(betterExternalRoute({...side,score:999},vertical));assert.ok(!betterExternalRoute({...vertical,score:0},side));
 const bodyBlocked={x0:55,x1:65,y0:0,y1:50},outletBlocked={x0:165,x1:175,y0:0,y1:50};
 for(const b of [bodyBlocked,outletBlocked])assert.equal(externalPortRoute({axis:'x',at:40,lo:0,hi:50,sign:-1,diam:d,length:120,source,routing,blocked:[b]}),null);
 // Both corners blocked but side center available; only then use middle.
 const q=externalPortRoute({axis:'x',at:40,lo:0,hi:50,sign:-1,diam:d,length:120,source,routing,blocked:[{x0:45,x1:80,y0:0,y1:12},{x0:45,x1:80,y0:38,y1:50}]});assert.ok(q);assert.ok(q.center>17&&q.center<33);assert.equal(q.points.length,2);
});
