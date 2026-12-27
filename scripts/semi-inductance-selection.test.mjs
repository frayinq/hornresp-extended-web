import test from 'node:test';
import assert from 'node:assert/strict';
import {BUNDLED_DRIVERS} from '../bundled-drivers.js';
import {combinedDriverEntries,parseDriverClipboard,applyDriverToRecord,driverClipboardRecord} from '../desktop-file-actions.js';
import {hasSemiInductanceParameters,driverPickerLabel,driverPickerMatchesQuery,prepareSelectedDriver,parseHornrespDriver,hornrespDriverDownload,cleanHornrespDriverData} from '../hornresp-driver-file.js';
const preset=BUNDLED_DRIVERS.find(d=>d.name==='Dayton MX15 D2 (Series)');
const state={id:'sealed',values:{},sections:{}};
const fresh=(flag)=>{const d=structuredClone(preset.driver); if(flag===undefined)delete d.hornrespDriver.extra.SemiInductance;else d.hornrespDriver.extra.SemiInductance=flag;return d;};
test('only complete finite circuit parameters qualify; zeros are allowed for RePrime and Leb only',()=>{
 const extra={rePrime:0,Leb:0,semiLe:1,Ke:.2,Rss:4};
 assert.equal(hasSemiInductanceParameters(extra),true);
 for(const key of Object.keys(extra)){
  for(const value of [undefined,NaN,Infinity,-1,'1',null]){
   assert.equal(hasSemiInductanceParameters({...extra,[key]:value}),false,key+': '+value);
  }
  if(!['rePrime','Leb'].includes(key))assert.equal(hasSemiInductanceParameters({...extra,[key]:0}),false,key);
 }
});
test('all actual bundled SLE drivers visibly identified; local names and false suffixes handled without edits',()=>{
 const valid=BUNDLED_DRIVERS.filter(d=>hasSemiInductanceParameters(d.driver.hornrespDriver.extra));
 assert.equal(valid.length,4);
 for(const entry of BUNDLED_DRIVERS)assert.equal(/ · SLE$/i.test(driverPickerLabel(entry)),valid.includes(entry),entry.name);
 assert.deepEqual(BUNDLED_DRIVERS.filter(d=>driverPickerMatchesQuery(d,"SLE")),valid);
 assert.ok(BUNDLED_DRIVERS.every(d=>!d.name.endsWith(" - [SLE]")&&d.driver.hornrespDriver.name===d.name));
 const hidden=valid.find(d=>d.name==='Dayton MX15 D2 (Series)');
 assert.equal(driverPickerLabel(hidden),'Dayton MX15 D2 (Series) · SLE');
 const local={name:'Private driver',driver:fresh(0)};
 const tagged={name:'Private driver - [SLE]',driver:fresh(0)};
 const wrong={name:'Invalid - [SLE]',driver:fresh(1)};delete wrong.driver.hornrespDriver.extra.Ke;
 const entries=combinedDriverEntries([], [local,tagged,wrong]);
 assert.deepEqual(entries.map(driverPickerLabel),['Private driver · SLE','Private driver - [SLE] · SLE','Invalid - [SLE]']);
 assert.deepEqual(entries.filter(x=>driverPickerMatchesQuery(x,'SLE')).map(x=>x.name),['Private driver','Private driver - [SLE]']);
 assert.deepEqual(entries.map(x=>x.name),['Private driver','Private driver - [SLE]','Invalid - [SLE]']);
});
test('selecting complete driver metadata enables actual circuit from either database or clipboard, even if disabled or flag absent',()=>{
 for(const flag of [0,1,undefined]){
  const d=fresh(flag);d.hornrespDriver.extra.LossyLe=1;
  for(const source of [d,parseDriverClipboard(JSON.stringify(d))]){
   const r=applyDriverToRecord(state,source);
   assert.equal(r.hornrespDriver.extra.SemiInductance,1);assert.equal(r.hornrespDriver.extra.LossyLe,0);
  }
  assert.equal(d.hornrespDriver.extra.SemiInductance,flag);
 }
 const invalid=fresh(1);delete invalid.hornrespDriver.extra.Ke;
 assert.equal(applyDriverToRecord(state,invalid).hornrespDriver.extra.SemiInductance,0);
});
test('native driver metadata roundtrips; actual replacement enables complete circuit, while opening saved record retains manual off',()=>{
 const d=fresh(0),txt=hornrespDriverDownload(d,'Native driver').text;
 const imported=parseHornrespDriver(txt);
 assert.equal(imported.hornrespDriver.extra.SemiInductance,0);
 const selected=applyDriverToRecord(state,imported);
 assert.equal(selected.hornrespDriver.extra.SemiInductance,1);
 // Clipboard data and general cleaner preserve a record's explicitly toggled-off setting.
 assert.equal(cleanHornrespDriverData(imported.hornrespDriver).extra.SemiInductance,0);
 assert.equal(driverClipboardRecord({...selected,hornrespDriver:imported.hornrespDriver}).hornrespDriver.extra.SemiInductance,0);
 assert.equal(prepareSelectedDriver(imported.hornrespDriver).extra.SemiInductance,1);
});
