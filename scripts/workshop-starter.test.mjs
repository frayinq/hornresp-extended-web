import test from 'node:test';
import assert from 'node:assert/strict';
import {newEditorRecord} from '../editor.js';
import {createWorkshopStarter,createWorkshopRecords,WORKSHOP_STARTER_DRIVER,WORKSHOP_STARTER_PRESET,WORKSHOP_STARTER_NAMES} from '../workshop-starter.js';
import {BUNDLED_DRIVERS} from '../bundled-drivers.js';
import {catalog} from '../solver-catalog.js';
import {directIntent,inspectCabinet,planCabinets} from '../cabinet-contract.js';
import {internalReflex} from '../reflex-layout.js';
test('fresh workspace opens one viable metric-independent bass reflex with the generic driver',()=>{
 const before=JSON.stringify(catalog);
 const [state]=createWorkshopRecords(catalog,newEditorRecord,'metric');
 const other=createWorkshopStarter(catalog,newEditorRecord,'imperial');
 const preset=WORKSHOP_STARTER_PRESET;
 assert.ok(!BUNDLED_DRIVERS.some(x=>x.name===WORKSHOP_STARTER_DRIVER));
 assert.equal(state.id,'bass-reflex');assert.equal(createWorkshopRecords(catalog,newEditorRecord,'metric').length,1);
 assert.equal(WORKSHOP_STARTER_NAMES.length,1);
 for(const [key,value] of Object.entries({Vrc:60,Lrc:42,Ap:80,Lpt:26,...preset.values})){
   assert.equal(state.values[key],value);assert.equal(other.values[key],value);
 }
 assert.deepEqual(state.hornrespDriver,preset.hornrespDriver);assert.equal(state.nominalLoadOhms,8);
 assert.equal(JSON.stringify(catalog),before);
 const intent=directIntent('bass-reflex',state,['rearchamber']);
 const layout=internalReflex(intent,{mouthClearance:1.5,bendRun:1});
 assert.ok(layout);assert.deepEqual(inspectCabinet(intent,layout),[]);
});
