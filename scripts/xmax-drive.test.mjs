import assert from "node:assert/strict";
import {test} from "node:test";
import {cleanHighpass,highpassStages} from "../highpass.js";
import {cleanSignal} from "../signal.js";
import {cleanDriveLimit,limitingDrive} from "../xmax-drive.js";
test("high-pass alignments produce the appropriate pole counts and stage Qs",()=>{
  const bw=highpassStages({profile:"butterworth",hz:30,slope:24});
  assert.equal(bw.first,0);assert.equal(bw.qs.length,2);
  assert.ok(Math.abs(bw.qs[0]-1.306563)<1e-6);
  assert.ok(Math.abs(bw.qs[1]-.541196)<1e-6);
  const lr=highpassStages({profile:"linkwitzRiley",hz:30,slope:24});
  assert.ok(lr.qs.every(q=>Math.abs(q-Math.SQRT1_2)<1e-12));
  const lr12=highpassStages({profile:"linkwitzRiley",hz:30,slope:12});
  assert.deepEqual(lr12,{first:2,qs:[]});
  assert.deepEqual(highpassStages({profile:"custom",hz:30,slope:18,qs:[1.5]}),{first:1,qs:[1.5]});
  assert.throws(()=>cleanHighpass({profile:"linkwitzRiley",hz:30,slope:18}));
  assert.throws(()=>cleanHighpass({profile:"custom",hz:30,slope:24,qs:[.7]}));
  const active={profile:"butterworth",hz:20,slope:24};
  assert.deepEqual(cleanSignal({system:{highpass:active}},1).system.highpass,active);
});
const result={freq:[10,20,30,50,100],charts:{excursion:[
  {id:"driver-1",label:"Driver 1",unit:"mm",values:[5,1,2,1,.5]},
  {id:"driver-2",label:"Driver 2",unit:"mm",values:[6,1,1,3,.5]},
  {id:"passive_radiator",label:"Passive radiator",unit:"mm",values:[100,100,100,100,100]},
],power:[{id:"electrical-watts",values:[1,1,2,3,1]}]}};
test("Xmax drive uses user band, all powered cones and actual watts",()=>{
  const settings=cleanDriveLimit({min:20,max:50,xmax:12,overrides:{1:10}},2);
  const {limit}=limitingDrive(result,settings,2);
  assert.equal(limit.voltage,4);
  assert.equal(limit.hz,50);
  assert.equal(limit.mount,2);
  assert.equal(limit.watts,48);
  const outside=limitingDrive(result,settings,2,{outside:true}).limit;
  assert.equal(outside.voltage,2);
  assert.equal(outside.hz,10);
});
test("Xmax refuses a guessed or incomplete band and missing driver data",()=>{
  assert.throws(()=>cleanDriveLimit({xmax:10},1));
  assert.throws(()=>limitingDrive(result,{min:1,max:50,xmax:10},2));
  assert.throws(()=>limitingDrive(result,{min:20,max:50,xmax:10},3));
  const broken=structuredClone(result);broken.charts.excursion[0].values[2]=null;
  assert.throws(()=>limitingDrive(broken,{min:20,max:50,xmax:10},2));
});
test("filter-only mode checks the entire supported sweep without a user band",()=>{
  const config=cleanDriveLimit({rangeEnabled:false,min:1,max:40000,xmax:12},1);
  assert.equal(config.rangeEnabled,false);
  assert.deepEqual([config.min,config.max],[1,40000]);
  const full={freq:[1,20,100,40000],charts:{excursion:[{id:"driver",label:"Driver",unit:"mm",values:[.05,2,1,.01]}]}};
  assert.equal(limitingDrive(full,config,1).limit.voltage,6);
  assert.equal(limitingDrive(full,config,1).limit.hz,20);
  assert.equal(limitingDrive(full,config,1,{outside:true}).limit,null);
});
