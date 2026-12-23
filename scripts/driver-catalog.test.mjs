import test from 'node:test';
import assert from 'node:assert/strict';
import { BUNDLED_DRIVERS } from '../bundled-drivers.js';
import { combinedDriverEntries, removeLocalDriverEntries, parseDriverClipboard, applyDriverToRecord } from '../desktop-file-actions.js';
import { parseHornrespDriver, hornrespDriverDownload } from '../hornresp-driver-file.js';
test('all bundled presets validate and stock driver exports retain their values',()=>{
  assert.equal(BUNDLED_DRIVERS.length,95);
  assert.equal(new Set(BUNDLED_DRIVERS.map(x=>x.name.toLowerCase())).size,95);
  for(const {driver,name} of BUNDLED_DRIVERS){
    const parsed=parseDriverClipboard(JSON.stringify(driver));
    assert.deepEqual(parsed.values,driver.values,name);
    const stock=hornrespDriverDownload({values:parsed.values,hornrespDriver:parsed.hornrespDriver},name);
    assert.deepEqual(parseHornrespDriver(stock.text),driver,name);
  }
});
test('saved drivers override a matching bundled name; removing override restores bundled version',()=>{
  const bundled={name:'Test amp driver',driver:{Re:4}};
  const custom={name:'TEST AMP DRIVER',driver:{Re:8}};
  const customOnly={name:'Only mine',driver:{Re:6}};
  assert.deepEqual(combinedDriverEntries([bundled],[custom,customOnly]),[
    {...custom,builtIn:false},{...customOnly,builtIn:false}
  ]);
  assert.deepEqual(combinedDriverEntries([bundled],[customOnly]),[
    {...bundled,builtIn:true},{...customOnly,builtIn:false}
  ]);
});
test('a bundled SLE preset can be pasted without replacing enclosure geometry',()=>{
  const {driver}=BUNDLED_DRIVERS.find(x=>x.name==='Dayton UMII-8 D2 (Series) - [SLE]');
  const sections={main:[{a:2,b:3,l:15}]};
  const r=applyDriverToRecord({id:'tapped',values:{S1:2,Re:8},sections},driver);
  assert.equal(r.values.Re,4.04);
  assert.equal(r.values.S1,2);
  assert.deepEqual(r.sections,sections);
  assert.equal(r.hornrespDriver.extra.SemiInductance,1);
});

test('removing a local driver saves only local entries and reveals factory originals',()=>{
  const bundled=[{name:'Factory',driver:{values:{Sd:600}}},{name:'Other',driver:{values:{Sd:400}}}];
  const local=[{name:'factory',driver:{values:{Sd:800}}},{name:'Custom',driver:{values:{Sd:500}}}];
  const selected=combinedDriverEntries(bundled,local).find(r=>r.name==='factory');
  const remaining=removeLocalDriverEntries([...local,{...bundled[1],builtIn:true}],selected);
  assert.deepEqual(remaining,local.slice(1));
  const merged=combinedDriverEntries(bundled,remaining);
  assert.equal(merged.find(r=>r.name==='Factory').builtIn,true);
  assert.equal(merged.find(r=>r.name==='Other').builtIn,true);
  assert.equal(merged.find(r=>r.name==='Custom').builtIn,false);
});

test('calculation-only imported records cannot silently accept a driver paste',()=>{
  assert.throws(()=>applyDriverToRecord({id:'stock',values:{},sections:{},stockReadOnly:true},BUNDLED_DRIVERS[0].driver),/editable enclosure/);
});
