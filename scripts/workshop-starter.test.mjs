import test from 'node:test';
import assert from 'node:assert/strict';
import {newEditorRecord} from '../editor.js';
import {createWorkshopStarter,WORKSHOP_STARTER_DRIVER} from '../workshop-starter.js';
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
  for(const key of ['Vc1','Vc2','Ap1']) assert.equal(state.values[key],basic.values[key]);
  for(const [key,value] of Object.entries(preset.values)) assert.equal(state.values[key],value);
  assert.deepEqual(state.hornrespDriver,preset.hornrespDriver);
  assert.equal(state.hornrespDriver.extra.SemiInductance,1);
  assert.equal(state.nominalLoadOhms,4);
  assert.equal(JSON.stringify(catalog),previous);
});
