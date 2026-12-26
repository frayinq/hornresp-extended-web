import test from 'node:test';
import assert from 'node:assert/strict';
import {newEditorRecord} from '../editor.js';
import {createWorkshopStarter,createWorkshopRecords,WORKSHOP_STARTER_DRIVER} from '../workshop-starter.js';
import {BUNDLED_DRIVERS} from '../bundled-drivers.js';

test('fresh Workshop starter uses series sixth-order BP6S geometry and the 4-ohm SLE driver',()=>{
  const template={id:'bp6s',family:'direct',params:[
    {key:'Vc1',unit:'L',value:26.7,group:'chambers'},
    {key:'Ap1',unit:'cm2',value:30.6,group:'chambers'},
    {key:'Vc2',unit:'L',value:32.4,group:'chambers'},
    {key:'Re',unit:'Ω',value:8,group:'driver'}
  ],sections:[]};
  const catalog={defaultId:'tapped',templates:[{id:'tapped'},template]};
  const previous=JSON.stringify(catalog);
  const basic=newEditorRecord(template,'imperial');
  const state=createWorkshopStarter(catalog,newEditorRecord,'imperial');
  const preset=BUNDLED_DRIVERS.find(x=>x.name===WORKSHOP_STARTER_DRIVER).driver;
  assert.equal(state.id,'bp6s');
  assert.equal(state.values.Vc1,125);assert.equal(state.values.Vc2,80);assert.equal(state.values.Ap1,250);
  for(const [key,value] of Object.entries(preset.values)) assert.equal(state.values[key],value);
  assert.deepEqual(state.hornrespDriver,preset.hornrespDriver);
  assert.equal(state.hornrespDriver.extra.SemiInductance,1);
  assert.equal(state.nominalLoadOhms,4);
  assert.equal(JSON.stringify(catalog),previous);
});

test("example tapped horn has a 3.3m continuous path, real tap stations, and the same SLE driver",()=>{
  const catalog={templates:[
    {id:"bp6s",family:"direct",params:[],sections:[]},
    {id:"th",family:"horn",mode:"tapped",params:[],sections:[{group:"main",items:[]}],taps:[2,4]}
  ]};
  const [bp,th]=createWorkshopRecords(catalog,newEditorRecord,"metric");
  assert.equal(bp.id,"bp6s");assert.equal(th.id,"th");
  assert.deepEqual(bp.hornrespDriver,th.hornrespDriver);
  assert.deepEqual(th.taps,[2,4]);
  const rows=th.sections.main;
  assert.equal(rows.reduce((n,r)=>n+r.l,0),330);
  assert(rows.every((r,i)=>!i||r.a===rows[i-1].b));
  assert.equal(th.values.Vtc,0);
});

import {directSizeLayout} from '../direct-size-model.js';
import {isUntouchedSeriesStarter,WORKSHOP_STARTER_NAMES} from '../workshop-starter.js';
test('starter bandpass fits in all fixed and auto geometry modes, without altering either port',()=>{
 const dia=a=>2*Math.sqrt(a/Math.PI),c=(id,v,d)=>({id,label:id,kind:'chamber',volume:v,depth:d,diam:dia(v*1000/d)}),p=(id,a,l)=>({id,label:id,kind:'port',area:a,depth:l,diam:dia(a)});
 const generation=createWorkshopStarter({templates:[{id:'bp6s',family:'direct',params:[],sections:[]}]},newEditorRecord,'metric');
 const v=generation.values,parts=[c('chamber1',v.Vc1,v.Lc1),c('chamber2',v.Vc2,v.Lc2),p('port1',v.Ap1,v.Lp1),p('port2',v.Ap2,v.Lp2)];
 for(const compactCabinet of [false,true])for(const autoLayout of [false,true]){
 const l=directSizeLayout({id:'bp6s',parts,driverArea:731.1,driverExcursionCm:3,compactCabinet,autoLayout,routing:{mouthClearance:1.5},acousticOffsets:[{key:'Lo1',offset:0,depth:v.Lc1},{key:'Lo2',offset:0,depth:v.Lc2}]});
 assert.deepEqual(l.notes,[]);assert.ok(l.mounts.every(m=>m.routeFits&&m.apertureFits&&m.depthFits));
 }
 const old={...generation,values:{...v,Vc2:50,Lc2:18}},name=WORKSHOP_STARTER_NAMES[0],meta={id:'record-1',name,defaultName:name,dirty:false};
 assert.ok(isUntouchedSeriesStarter(meta,structuredClone(old),old));
 assert.ok(!isUntouchedSeriesStarter({...meta,dirty:true},old,old));
 assert.ok(!isUntouchedSeriesStarter(meta,{...old,values:{...old.values,Vc1:126}},old));
});
