import test from 'node:test';
import assert from 'node:assert/strict';
import {zoomAxisRange,axisZoomHit} from '../visuals.js';
import {axisBoundDisplay,createAxisBoundDraft,readGraphAxisRanges,rangesForGraph} from '../web-axes.js';
test('log axis wheel zoom preserves pointer ratio and hard frequency limits',()=>{
 const start={min:10,max:2000},anchor=100;
 const inner=zoomAxisRange(start.min,start.max,anchor,.7,{logarithmic:true,min:1,max:40000});
 assert.ok(inner.min>10&&inner.max<2000);
 const ratio=(a,b)=>(Math.log(anchor)-Math.log(a))/(Math.log(b)-Math.log(a));
 assert.ok(Math.abs(ratio(inner.min,inner.max)-ratio(start.min,start.max))<1e-12);
 const outer=zoomAxisRange(1,40000,50,10,{logarithmic:true,min:1,max:40000});
 assert.ok(Math.abs(outer.min-1)<1e-12&&Math.abs(outer.max-40000)<1e-8);
 const lower=zoomAxisRange(1,20,2,2,{logarithmic:true,min:1,max:40000});
 assert.equal(lower.min,1);assert.ok(lower.max>20);
});
test('linear zoom supports signed and unsigned ranges and clamps nonnegative graphs',()=>{
 const signed=zoomAxisRange(-180,180,0,.5,{});
 assert.deepEqual(signed,{min:-90,max:90});
 const pos=zoomAxisRange(0,10,0,2,{min:0});assert.deepEqual(pos,{min:0,max:20});
 assert.equal(zoomAxisRange(0,1,0,0),null);
});
test('only axis gutters select zoom; plot interior stays scrollable',()=>{
 const b={l:40,t:10,innerW:300,innerH:150,w:352,h:182};
 assert.equal(axisZoomHit({x:120,y:170},b),'x');assert.equal(axisZoomHit({x:15,y:70},b),'y');
 assert.equal(axisZoomHit({x:120,y:70},b),null);assert.equal(axisZoomHit({x:15,y:175},b),null);
});

test('axis editor uses 2sf but preserves exact untouched and explicitly edited bounds',()=>{
 const min=createAxisBoundDraft(1120.1432435),max=createAxisBoundDraft(2345.6789123);
 assert.equal(min.display(),'1100');assert.equal(max.display(),'2300');
 assert.equal(axisBoundDisplay(-12.3456),'-12');assert.equal(axisBoundDisplay(.012346),'0.012');
 assert.equal(axisBoundDisplay(1.235),'1.2');assert.equal(axisBoundDisplay(null),'');
 const rows=rangesForGraph('velocity','m/s'),veloMin=createAxisBoundDraft(0),veloMax=createAxisBoundDraft(1.23456);
 const draft=(keys,side)=>keys[0]==='frequency'?(side==='min'?min:max):(side==='min'?veloMin:veloMax);
 let r=readGraphAxisRanges((keys,side)=>draft(keys,side).read(),undefined,rows);
 assert.deepEqual(r.errors,[]);assert.deepEqual(r.axes.frequency,{min:1120.1432435,max:2345.6789123});assert.equal(r.axes.vertical.velocity['m/s'].max,1.23456);
 veloMax.edit('3.456789');assert.equal(veloMax.display(),'3.5');assert.equal(veloMax.read(),'3.456789');
 r=readGraphAxisRanges((keys,side)=>draft(keys,side).read(),undefined,rows);assert.equal(r.axes.vertical.velocity['m/s'].max,3.456789);
 veloMax.reset();veloMin.reset();r=readGraphAxisRanges((keys,side)=>draft(keys,side).read(),undefined,rows);assert.deepEqual(r.axes.vertical.velocity['m/s'],{min:null,max:null});
 min.edit('',true);r=readGraphAxisRanges((keys,side)=>draft(keys,side).read(),undefined,rows);assert.ok(r.errors.length);
});
