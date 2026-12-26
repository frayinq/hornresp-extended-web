import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseWizardDriver,wizardDriverForNewRecord,applyLibraryDriverSelection,DEFAULT_WIZARD_DRIVER} from '../desktop-file-actions.js';
import {BUNDLED_DRIVERS} from '../bundled-drivers.js';
import {deriveDriver} from '../driver-table.js';
import {hasSemiInductanceParameters,driverXmax,driverPmax} from '../hornresp-driver-file.js';
import {newWizardRecord} from '../editor.js';
import {catalog} from '../solver-catalog.js';

const key='hornresp.desktop.driver-database.v1';
const memory=(data={})=>{
 const map=new Map(Object.entries(data));
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),snapshot:()=>Object.fromEntries(map)};
};
const mx=BUNDLED_DRIVERS.find(x=>x.name===DEFAULT_WIZARD_DRIVER);
const user={name:'My saved sub',driver:structuredClone(mx.driver),builtIn:false};
test('default is a dedicated bundled complete driver with measured limits and usable SLE, not a generic made-up model',()=>{
 const fallback=chooseWizardDriver(memory());
 assert.equal(fallback.source,'default');assert.equal(fallback.name,mx.name);
 const derived=deriveDriver(fallback.driver.values);
 assert.deepEqual(derived.errors,[]);assert.deepEqual(derived.missing,[]);
 assert.equal(driverXmax(fallback.driver),19);assert.equal(driverPmax(fallback.driver),800);
 assert.ok(hasSemiInductanceParameters(fallback.driver.hornrespDriver.extra));
 // A later audited catalog may supply a missing real manufacturer dimension;
 // every added physical dimension requires an explicit source and definition.
 for(const [key,value] of Object.entries(fallback.driver.hornrespDriver.dimensionsCm??{})){
   assert.ok(value>0);
   const source=fallback.driver.hornrespDriver.libraryMetadata?.specSources?.[key];
   assert.match(source?.evidence??'',/^https:\/\//);assert.ok(source?.definition);
 }
});
test('mere library presence and recency never inherit; successful application persists and failure does not overwrite',async()=>{
 const storage=memory({[key]:JSON.stringify([user]),'hornresp.desktop.driver-last-use.v1':JSON.stringify({'local:my saved sub':Date.now()})});
 assert.equal(chooseWizardDriver(storage).source,'default');
 await assert.rejects(applyLibraryDriverSelection(storage,user,async()=>{throw Error('load failed')}),/load failed/);
 assert.equal(chooseWizardDriver(storage).source,'default');
 let used;await applyLibraryDriverSelection(storage,user,async driver=>{used=driver});
 assert.deepEqual(used,user.driver);
 const reload=memory(storage.snapshot()),inherited=chooseWizardDriver(reload);
 assert.equal(inherited.source,'last-applied');assert.equal(inherited.name,user.name);
 assert.equal(inherited.driver.hornrespDriver.name,user.name);
 const another={...mx,builtIn:true};await assert.rejects(applyLibraryDriverSelection(reload,another,async()=>{throw Error('load failed')}),/load failed/);
 assert.equal(chooseWizardDriver(reload).name,user.name);
});
test('deleted, changed, invalid or missing selections fall back to the untouched bundled preset',async()=>{
 const storage=memory({[key]:JSON.stringify([user])});
 await applyLibraryDriverSelection(storage,user,async()=>{});
 storage.setItem(key,JSON.stringify([{...user,driver:{...user.driver,values:{...user.driver.values,Bl:13}}}]));
 assert.equal(chooseWizardDriver(storage).name,DEFAULT_WIZARD_DRIVER);
 const partial={name:'Partial driver',builtIn:false,driver:{format:'hornresp-driver',version:1,values:{Sd:200}}};
 storage.setItem(key,JSON.stringify([partial]));await applyLibraryDriverSelection(storage,partial,async()=>{});
 assert.equal(chooseWizardDriver(storage).source,'default');
 storage.setItem(key,JSON.stringify([]));assert.equal(chooseWizardDriver(storage).name,DEFAULT_WIZARD_DRIVER);
});
test('only new wizard drafts are changed; topology, chamber, tap and metric/imperial geometry remain unchanged',()=>{
 const selection=wizardDriverForNewRecord(memory());
 for(const template of catalog.templates)for(const units of ['metric','imperial']){
  const fresh=newWizardRecord(template,units),baseline=structuredClone(fresh),next=selection.apply(fresh);
  assert.equal(next.id,baseline.id);assert.deepEqual(next.sections,baseline.sections);assert.deepEqual(next.taps,baseline.taps);
  for(const [k,v] of Object.entries(baseline.values))if(!Object.hasOwn(selection.driver.values,k))assert.equal(next.values[k],v);
  assert.deepEqual(fresh,baseline);assert.equal(next.hornrespDriver.name,mx.name);assert.equal(next.hornrespDriver.extra.SemiInductance,1);
 }
});
