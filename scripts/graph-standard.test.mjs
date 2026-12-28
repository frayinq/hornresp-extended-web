import test from 'node:test';
import assert from 'node:assert/strict';
import {GRAPH_STANDARD,graphQuantity,quantityRule,graphAxisAnchor,normalizePrecision,graphPrecision} from '../graph-standard.js';
import {GRAPH_CATALOG} from '../graph-catalog.js';
import {formatStandardGraphValue,zoomStandardVertical} from '../graph-controls.js';
import {readFile} from 'node:fs/promises';
test('all simulator and REW graph quantities have a rule; signed and nonnegative axes retain their natural anchor',()=>{
 const graphs=[...GRAPH_CATALOG,{id:'rew-overlay',axes:[{unit:'dB'}]},{id:'rew-transfer',axes:[{unit:'dB'}]}];
 for(const graph of graphs)for(const {unit} of graph.axes){
  assert.ok(GRAPH_STANDARD.graphs[graph.id],graph.id+' needs a declarative graph policy');const q=graphQuantity(graph.id,unit);assert.ok(Object.hasOwn(GRAPH_STANDARD.quantities,q),graph.id+' '+unit);
  const opt={panel:graph.id};const positive=formatStandardGraphValue(3.25,unit,opt),negative=formatStandardGraphValue(-3.25,unit,opt);
  assert.equal(positive.startsWith('+'),quantityRule(graph.id,unit).positiveSign);
  assert.ok(negative.startsWith('-'));assert.ok(!positive.includes('e+'));
  assert.equal(formatStandardGraphValue(null,unit,opt),'—');
  const zoom=zoomStandardVertical(-4,8,3,.5,graph.id,unit);
  if(graphAxisAnchor(graph.id,unit)==='zero')assert.equal(zoom.min,0);
  if(graphAxisAnchor(graph.id,unit)==='center')assert.equal(zoom.min,-zoom.max);
 }
});
test('precision preferences retain valid global/per-graph overrides only and use the contract defaults',()=>{
 const prefs=normalizePrecision({global:{'dB':1,'W':4,'made up':3},graphs:{power:{'dB':3,'W':99}}});
 assert.equal(graphPrecision(prefs,'power','dB'),3);assert.equal(graphPrecision(prefs,'rew-overlay','dB'),1);assert.equal(graphPrecision(prefs,'driver-power','W'),4);assert.equal(graphPrecision(prefs,'rew-transfer','dB'),2);assert.deepEqual(prefs.graphs.power,{'dB':3});
});
test('runtime consumers use a single formatter; the reference page imports the same contract',async()=>{
 const [plots,rew,doc,index]=await Promise.all(['visuals.js','rew-room-gain.js','graph-standard.html','index.html'].map(f=>readFile(new URL('../'+f,import.meta.url),'utf8')));
 assert.match(plots,/formatStandardGraphValue/);assert.match(rew,/formatStandardGraphValue/);
 assert.doesNotMatch(rew,/s\.value\.toFixed\(2\)|id==='hr-rew-t'&&v>0/);
 assert.doesNotMatch(rew,/hr-rew-cursor-box/);assert.match(rew,/hr-rew-cursor-dot/);
 assert.match(doc,/from '\.\/graph-standard.js'/);assert.doesNotMatch(index,/href="graph-standard.html"/);
});

test('semantic idle summaries and engineering precision',async()=>{
 const {restingGraphSummary,formatStandardGraphValue}=await import('../graph-controls.js');
 const x=[10,20,40],y=[1,4,2];assert.equal(restingGraphSummary('excursion',x,y,0,2).value,4);assert.equal(restingGraphSummary('velocity',x,y,0,2).label,'Max');
 assert.equal(restingGraphSummary('power',x,y,0,2).label,'Max');assert.equal(restingGraphSummary('impedance',x,y,0,2).value,1);assert.equal(restingGraphSummary('driver-power',x,y,0,2).label,'Max');
 assert.equal(formatStandardGraphValue(.36057,'mm'),'361 µm');
 assert.equal(formatStandardGraphValue(4.256,'Ω'),'4.26 Ω');
 assert.equal(formatStandardGraphValue(95.07,'dB'),'95.1 dB');
});

test('wrapped phase clamps to ±180 and SPL zoom preserves the selected axis anchor',async()=>{
 const {zoomStandardVertical}=await import('../graph-controls.js');
 const {readGraphAxisRanges,rangesForGraph}=await import('../web-axes.js');
 assert.deepEqual(zoomStandardVertical(-180,180,0,2,'phase','°'),{min:-180,max:180});
 assert.deepEqual(zoomStandardVertical(-180,180,0,2,'phase','deg'),{min:-360,max:360});
 assert.deepEqual(zoomStandardVertical(35,120,80,.5,'power','dB'),{min:57.5,max:100});
 const row=rangesForGraph('phase','°').find(x=>!x.frequency);
 const r=readGraphAxisRanges((keys,side)=>side==='min'?-300:400,undefined,[row]);assert.deepEqual(r.axes.vertical.phase['°'],{min:-180,max:180});
});

test('cursor markers follow stroke semantics rather than local slope',async()=>{
 const {traceMarkerKind}=await import('../graph-standard.js');
 assert.equal(traceMarkerKind({dash:''}),'filled');assert.equal(traceMarkerKind({dash:'7 3'}),'hollow');
 assert.equal(traceMarkerKind({dotted:true}),'hollow');
 assert.equal(traceMarkerKind({dash:'7 3',role:'reference-limit'}),'none');
 assert.equal(traceMarkerKind({role:'response',values:[1,1,1]}),'filled');
});

test('axis wheel steps use clean reversible bounds, exact custom origins and separate axes',async()=>{
 const {createAxisWheelController,steppedAxisRange}=await import('../graph-controls.js');
 const c=createAxisWheelController(),x={kind:'x',min:10,max:40000};let r={min:10,max:2000};
 for (const max of [2500,3000,4000,3000,2500,2000]) {const dir=max>r.max?1:-1;r=c.step('x',r,dir,x);assert.deepEqual(r,{min:10,max});}
 r={min:10,max:2137};const next=c.step('x',r,1,x);assert.equal(next.max,2500);assert.deepEqual(c.step('x',next,-1,x),r);
 assert.deepEqual(steppedAxisRange({min:2.5,max:500},1,{kind:'x',lower:true,min:1,max:40000,halfHzBelowTen:true}),{min:2,max:500});
 assert.deepEqual(steppedAxisRange({min:-150,max:150},1,{kind:'y',panel:'phase',unit:'°'}),{min:-180,max:180});
 assert.equal(steppedAxisRange({min:-180,max:180},1,{kind:'y',panel:'phase',unit:'°'}),null);
 assert.deepEqual(steppedAxisRange({min:50,max:100},1,{kind:'y',panel:'power',unit:'dB'}),{min:45,max:105});
 assert.equal(c.direction('test',{deltaY:100,deltaMode:0}),1);
 assert.equal(c.direction('test',{deltaY:-8,deltaMode:0,timeStamp:1}),0);
 assert.equal(c.direction('test',{deltaY:-32,deltaMode:0,timeStamp:2}),-1);
});

test('idle statistics are semantic and zero-only station rows do not hide near-zero or zero-drive traces',async()=>{
 const {restingGraphSummary,zeroOnlyVelocityTraceIds}=await import('../graph-controls.js');
 const f=[10,20,40],v=[-10,5,3];assert.equal(restingGraphSummary('acoustic-impedance',f,v,0,2).value,-10);assert.equal(restingGraphSummary('group-delay',f,v,0,2).value,5);
 assert.equal(restingGraphSummary('phase',f,[179,-179,179],0,2,{circular:true}).label,'Avg');
 assert.deepEqual([...zeroOnlyVelocityTraceIds([{id:'S1',values:[0,0,0]},{id:'S2',values:[0,3,0]},{id:'S3',values:[0,1e-14,0]},{id:'S4',values:[0,null,0]}])],['S1']);
 assert.deepEqual([...zeroOnlyVelocityTraceIds([{id:'S1',values:[0,0]},{id:'S2',values:[0,0]}])],[]);
});

test('legacy fixed tick helper remains exact and automatic scales use clean tick multiples',async()=>{
 const {fixedVerticalTicks,standardVerticalTicks,formatVerticalTick,centeredAutomaticAxis}=await import('../graph-controls.js');
 assert.deepEqual(fixedVerticalTicks(-130,130),[-130,-65,0,65,130]);
 assert.deepEqual(fixedVerticalTicks(0,250),[0,62.5,125,187.5,250]);
 assert.deepEqual(fixedVerticalTicks(80,100),[80,85,90,95,100]);
 assert.equal(formatVerticalTick(62.5,62.5,{sign:true}),'+62.5');
 assert.equal(formatVerticalTick(125,62.5,{sign:true}),'+125');assert.equal(formatVerticalTick(31.25,31.25),'31.25');assert.equal(formatVerticalTick(1.875,.625),'1.875');
 assert.deepEqual(centeredAutomaticAxis('group-delay','ms',{low:-30,high:130,ticks:[]}).ticks,[-150,-100,-50,0,50,100,150]);
 assert.deepEqual(centeredAutomaticAxis('driver-power','%',{low:0,high:2.3,ticks:[]}),{low:0,high:2.5,ticks:[0,.5,1,1.5,2,2.5]});
 assert.deepEqual(standardVerticalTicks(.12,2.37,5),[.5,1,1.5,2]); // manual range remains exact
 assert.deepEqual(standardVerticalTicks(-1.25,1.25,5),[-1,-.5,0,.5,1]);
 assert.deepEqual(centeredAutomaticAxis('phase','°',{low:-180,high:180,ticks:[]}).ticks,[-180,-90,0,90,180]);
 assert.deepEqual(centeredAutomaticAxis('power','dB',{low:60,high:110,ticks:[]}).ticks,[60,65,70,75,80,85,90,95,100,105,110]);
});

test('peak magnitude is signed and stable legend slots include the longest sign/scale representative',async()=>{
 const {restingGraphSummary,traceReadoutSlot}=await import('../graph-controls.js');
 const summary=restingGraphSummary('acoustic-impedance',[10,20,40],[100,-400,300],0,2,{unit:'Pa·s/m³'});
 assert.equal(summary.label,'Peak magnitude');
 assert.equal(summary.value,-400);
 const format=x=>String(x)+' W';
 assert.equal(traceReadoutSlot([1,10,-1000,0.001],format,-1000),Math.max(7,format(-1000).length,format(.001).length)+1);
});

test('numeric input precision is retained by the existing named-display precision record independently of graph precision',()=>{
 const prefs=normalizePrecision({inputDecimals:2,global:{dB:1}});
 assert.equal(prefs.inputDecimals,2);assert.equal(graphPrecision(prefs,'power','dB'),1);
 assert.equal(normalizePrecision({inputDecimals:'auto'}).inputDecimals,'auto');
 assert.equal(normalizePrecision({inputDecimals:99}).inputDecimals,undefined);
});

test('taller graphs retain consistent readable interval counts',async()=>{
 const {centeredAutomaticAxis}=await import('../graph-controls.js');
 const axis=(panel,unit,high)=>centeredAutomaticAxis(panel,unit,{low:0,high,ticks:[]},8);
 assert.deepEqual(axis('velocity','m/s',2).ticks,[0,.5,1,1.5,2]);
 assert.deepEqual(axis('apparent-driver-power','W',2.5).ticks,[0,.5,1,1.5,2,2.5]);
});
