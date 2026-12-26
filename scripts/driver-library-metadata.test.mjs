import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeDriverLibraryMetadata,driverLibraryMetadata,driverFamilyKey,driverDataSetLabel,driverLibrarySearchText,groupDriverEntries,uniqueDriverDataSetName,enrichBundledDriver} from '../driver-library-metadata.js';
import {parseDriverClipboard,applyDriverToRecord,driverClipboardRecord,applyLibraryDriverSelection,chooseWizardDriver} from '../desktop-file-actions.js';
import {cleanHornrespDriverData,hornrespDriverDownload} from '../hornresp-driver-file.js';
import {BUNDLED_DRIVERS} from '../bundled-drivers.js';
const seed=BUNDLED_DRIVERS.find(e=>e.name==='Dayton MX15 D2 (Series)');
const fixture=(name,metadata,builtIn=false)=>({name,builtIn,driver:{...structuredClone(seed.driver),hornrespDriver:{...structuredClone(seed.driver.hornrespDriver),libraryMetadata:metadata}}});
const common={brand:'Example',model:'X v3',size:'13'};
test('family groups match exact structured brand, model and size, never infer winding or merge unknown aliases',()=>{
 const a=fixture('A',{...common,coil:'D2',wiring:'series'},true),b=fixture('B',{...common,coil:'D4',wiring:'parallel'}),c=fixture('C',{...common,size:'15'}),d=fixture('D',{...common,model:'X v4'}),u=fixture('unknown',undefined),v=fixture('other unknown',undefined);
 const all=[a,b,c,d,u,v],prior=JSON.stringify(all),groups=groupDriverEntries(all,e=>e===b?10:0);
 assert.equal(groups.length,5);assert.deepEqual(groups[0].variants,[a,b]);assert.equal(groups[0].preferred,b);assert.equal(groups[0].builtIn,null);
 assert.notEqual(driverFamilyKey(c),driverFamilyKey(a));assert.notEqual(driverFamilyKey(u),driverFamilyKey(v));
 assert.equal(driverDataSetLabel(b),'Example X v3 13″ · D4 · Parallel');
 assert.match(driverLibrarySearchText(b),/d4.*parallel/);
 assert.equal(JSON.stringify(all),prior);
});
test('local metadata permits free nominal size, immutable measurement IDs and no duplicate overwrite',()=>{
 const m=normalizeDriverLibraryMetadata({...common,coil:'D2',wiring:'series',alias:'Old raw alias'});
 const title=uniqueDriverDataSetName(m,[]);
 assert.match(title,/13″/);
 assert.equal(uniqueDriverDataSetName(m,[{name:title},{name:title+' (2)'}]),title+' (3)');
 assert.equal(normalizeDriverLibraryMetadata({wiring:'guess-from-re'}),undefined);
 assert.equal(normalizeDriverLibraryMetadata({size:13}).size,'13');
 assert.equal(normalizeDriverLibraryMetadata({model:'x',coil:'SVC'}).wiring,undefined);
});
test('clipboard, record paste and copy retain structured family metadata, without changing source T/S or enclosure',()=>{
 const e=fixture('raw old',{...common,coil:'D2',wiring:'series',alias:'raw old'});
 const clean=parseDriverClipboard(JSON.stringify(e.driver));assert.deepEqual(clean.hornrespDriver.libraryMetadata,e.driver.hornrespDriver.libraryMetadata);
 const original={id:'sealed',values:{Eg:10},sections:{}},applied=applyDriverToRecord(original,clean);
 assert.deepEqual(applied.hornrespDriver.libraryMetadata,e.driver.hornrespDriver.libraryMetadata);
 assert.equal(applied.values.Eg,10);
 assert.deepEqual(driverClipboardRecord(applied).hornrespDriver.libraryMetadata,e.driver.hornrespDriver.libraryMetadata);
 assert.ok(hornrespDriverDownload(clean,'Original alias').text);
});
test('bundle enrichment preserves existing measured values, ids and literal zero; only verified absent fields can be added',()=>{
 const original={...structuredClone(seed),driver:{...structuredClone(seed.driver),hornrespDriver:{name:'Seed',extra:{Xmax:0,Pmax:800}}}};
 const verified={...common,coil:'D2',missingSpecs:{
   Xmax:{value:25,unit:'mm',definition:'Linear excursion',evidence:'https://manufacturer.example/spec'},
   Pmax:{value:1200,unit:'W',definition:'Rated power',evidence:'https://manufacturer.example/spec'},
   depth:{value:16,unit:'cm',definition:'Physical mounting depth',evidence:'https://manufacturer.example/spec'},
   Xmech:{value:30,unit:'mm',definition:'No source',evidence:''}
 }};
 const prior=JSON.stringify(original),enriched=enrichBundledDriver(original,verified);
 assert.equal(enriched.name,original.name);assert.deepEqual(enriched.driver.values,original.driver.values);
 assert.equal(enriched.driver.hornrespDriver.extra.Xmax,0);assert.equal(enriched.driver.hornrespDriver.extra.Pmax,800);
 assert.equal(enriched.driver.hornrespDriver.extra.Xmech,undefined);
 assert.equal(enriched.driver.hornrespDriver.dimensionsCm.depth,16);
 assert.equal(enriched.driver.hornrespDriver.libraryMetadata.specSources.depth.evidence,verified.missingSpecs.depth.evidence);
 assert.equal(JSON.stringify(original),prior);
});
test('all bundled originals keep exact measurement values and existing fields under manifest enrichment',()=>{
 const before=JSON.stringify(BUNDLED_DRIVERS);
 for(const entry of BUNDLED_DRIVERS){
  const next=enrichBundledDriver(entry);
  assert.equal(next.name,entry.name);assert.deepEqual(next.driver.values,entry.driver.values);assert.deepEqual(next.driver.provided,entry.driver.provided);
  for(const [key,value] of Object.entries(entry.driver.hornrespDriver?.extra??{}))assert.equal(next.driver.hornrespDriver?.extra?.[key],value,entry.name+' '+key);
 }
 assert.equal(JSON.stringify(BUNDLED_DRIVERS),before);
});

test('audit manifest covers every original key and verified variants group without deleting any measurement',async()=>{
 const {BUNDLED_DRIVER_METADATA}=await import('../bundled-driver-metadata.js');
 assert.deepEqual(Object.keys(BUNDLED_DRIVER_METADATA).sort(),BUNDLED_DRIVERS.map(e=>e.name).sort());
 const entries=BUNDLED_DRIVERS.map(e=>({...enrichBundledDriver(e),builtIn:true}));
 const groups=groupDriverEntries(entries);
 assert.equal(groups.flatMap(g=>g.variants).length,BUNDLED_DRIVERS.length);
 const mx=groups.find(g=>g.variants.some(v=>v.name==='Dayton MX15 D2 (Series)'));
 assert.equal(mx.variants.length,3);
 assert.deepEqual(new Set(mx.variants.map(v=>v.name)),new Set(['dayton mx15','Dayton MX15 D2 (Series)','Dayton MX15-22']));
 assert.equal(driverLibraryMetadata(mx.variants.find(v=>v.name==='dayton mx15')).wiring,undefined);
 assert.equal(driverLibraryMetadata(mx.variants.find(v=>v.name==='Dayton MX15 D2 (Series)')).wiring,'series');
 for(const entry of entries){
   const m=driverLibraryMetadata(entry);
   assert.equal(m.alias,entry.name);
   if(BUNDLED_DRIVER_METADATA[entry.name].evidence){
     assert.equal(m.evidence,BUNDLED_DRIVER_METADATA[entry.name].evidence);
     assert.ok(m.sourceModel,entry.name+' model number');
   }
 }
});
test('local enrichment requires exact original alias and unchanged measurement, not a similarly named model',async()=>{
 const {enrichExactLocalDriver}=await import('../driver-library-metadata.js');
 const original={...structuredClone(seed),name:'My local MX15'};
 const enriched=enrichExactLocalDriver(original,BUNDLED_DRIVERS);
 assert.equal(enriched.name,original.name);
 assert.equal(enriched.driver.hornrespDriver.libraryMetadata.brand,'Dayton Audio');
 assert.ok(enriched.driver.hornrespDriver.dimensionsCm.diameter>0);
 const changed={...original,driver:{...original.driver,values:{...original.driver.values,Re:3.98}}};
 assert.equal(enrichExactLocalDriver(changed,BUNDLED_DRIVERS),changed);
 const renamed={...original,driver:{...original.driver,hornrespDriver:{...original.driver.hornrespDriver,name:'Different alleged MX15'}}};
 assert.equal(enrichExactLocalDriver(renamed,BUNDLED_DRIVERS),renamed);
});
