import test from 'node:test';
import assert from 'node:assert/strict';
import {parseExtraLocalDriver,isExtraLocalDriver} from '../extra-local-driver-import.js';
const attrs='vendor="Example &amp; Co" model="Example 15" fs="36" re="5.5" vas="95" sd="0.083" qts="0.38" qes="0.42" qms="4" le="1.6" xmax="11" pe="650" dia="0.34" vc="2"';
test('QSpeakers project extracts driver and documented native units',()=>{
 const text='<!DOCTYPE QSpeakersProject><project><speaker '+attrs+'/><box type="sealed"/></project>';
 const r=parseExtraLocalDriver(text,'example.qsp');
 assert.equal(r.sourceFormat,'QSpeakers');assert.equal(r.hornrespDriver.name,'Example & Co Example 15');
 assert.equal(r.provided.Sd,830);assert.equal(r.provided.Vas,95);assert.equal(r.values.Le,1.6);
 assert.equal(r.hornrespDriver.extra.Xmax,11);assert.equal(r.hornrespDriver.extra.Pmax,650);
 assert.ok(r.values.Mmd>0&&r.values.Cms>0);
 assert.equal(r.hornrespDriver.dimensionsCm,undefined);
 assert.ok(r.warnings.some(s=>s.includes('not inferred as RMS')));
});
test('official QSpeakers DB DTD marker is recognized; no external resolution',()=>{
 const text="<!DOCTYPE QSpeakers PUBLIC '-//HEREWE//DTD QSpeakers 1.0 //EN' 'http://def.herewe.org/DTD/qspeakers1.dtd'>\n<!--db--><speakers><speaker "+attrs.replace('le="1.6"','le="0"')+"/></speakers>";
 assert.equal(isExtraLocalDriver(text,'driver.xml'),true);
 const r=parseExtraLocalDriver(text,'driver.xml');assert.equal(r.values.Le,undefined);
 assert.ok(r.warnings.some(s=>s.includes('left blank')));
});
test('ambiguous XML, malicious declarations, duplicate attributes and multiple drivers reject',()=>{
 assert.throws(()=>parseExtraLocalDriver('<project><speaker '+attrs+'/><speaker '+attrs+'/></project>'),/multi-driver/);
 assert.throws(()=>parseExtraLocalDriver('<!DOCTYPE project [<!ENTITY external SYSTEM "file:///tmp/x">]><project><speaker '+attrs+'/></project>'),/declarations/);
 assert.throws(()=>parseExtraLocalDriver('<project><speaker '+attrs+' fs="40"/></project>'),/duplicate/);
 assert.throws(()=>parseExtraLocalDriver('<project><speaker '+attrs.replace('fs="36"','fs="nonsense"')+'/></project>'),/Invalid QSpeakers fs/);
});
test('upstream QSpeakers DB VISATON W 200 row imports actual field names',()=>{
 // https://github.com/be1/qspeakers/blob/b0a1ee78e69f988c394b41e358eae33c801b2a77/qspeakers_db.xml
 const text='<speakers><speaker sd="0.0207" qms="3.46" pe="50" spl="88" xmax="10" vas="54" re="3.2" model="W 200 - 4 Ohm" qes="0.77" vc="1" z="4" bl="4.2" vendor="VISATON" le="0.5" fs="45" dia="0.2" qts="0.63"/></speakers>';
 const r=parseExtraLocalDriver(text,'real.xml');
 assert.equal(r.hornrespDriver.name,'VISATON W 200 - 4 Ohm');assert.equal(r.provided.Sd,207);
 assert.equal(r.values.Le,.5);assert.equal(r.hornrespDriver.extra.Xmax,10);assert.equal(r.hornrespDriver.extra.Pmax,50);
 assert.ok(r.values.Mmd>0&&r.values.Cms>0&&r.values.Rms>0);
});
const b2Mfb='Naam=B² RAGE XL12 D2\nSd=472,6=cm2\nRendement=82,2\nVermogen=3500\nFres=31\nXmax=30=mm\nQms=5,99\nQes=0,66\nVas=22,2=l\n';
const b2Amplion='//Add the following block to amplion_tsp.ini\n\n[B² RAGE XL12 D2]\nQms=5,99\nQes=0,66\nfs=31,0\nMms=376,5\nDd=245\nRe=3,8\nLe=2,1\nHc=0\nHg=0\nPe=3500\nURL=loudspeakerdatabase.com/B2/RAGE_XL12_D2\n';
const b200sim=JSON.stringify({kind:'00sim-driver',schemaVersion:1,createdWith:{app:'loudspeakerdatabase.com',appVersion:'2.0'},driver:{id:'B² RAGE XL12 D2',brand:'B²',model:'RAGE XL12 D2',params:{brand:'B²',model:'RAGE XL12 D2',comment:'https://loudspeakerdatabase.com/B2/RAGE_XL12_D2',Re:3.8,Le:0.0021000000000000003,Znom:2,Bl:20.5,Mms:.3765,Cms:7e-5,Rms:12.24,Qms:5.99,Qes:.66,Qts:.59,Sd:.04726,Xmax:.03,Dd:.245,Fs:31,Vas:.0222,Vd:.0014178,Pe:3500,numVC:2},isCustom:true,notes:'https://loudspeakerdatabase.com/B2/RAGE_XL12_D2'}});
test('actual LSDB MFB Labs sample: decimal commas, explicit metric units, missing coil data',()=>{
 const r=parseExtraLocalDriver(b2Mfb,'B2 RAGE_XL12_D2.Mfblabs');
 assert.equal(r.sourceFormat,'MFB Labs');assert.equal(r.provided.Sd,472.6);assert.equal(r.provided.Vas,22.2);
 assert.equal(r.values.Re,undefined);assert.equal(r.values.Le,undefined);assert.equal(r.values.Bl,undefined);
 assert.equal(r.hornrespDriver.extra.Xmax,30);assert.equal(r.hornrespDriver.extra.Pmax,3500);
 assert.ok(r.warnings.some(s=>s.includes('no electrical Re or Le')));
 assert.throws(()=>parseExtraLocalDriver(b2Mfb.replace('cm2','m2'),'x.mfblabs'),/Expected/);
});
test('actual LSDB Amplion sample: decimal comma, physical parameters and effective area',()=>{
 const r=parseExtraLocalDriver(b2Amplion,'B2 RAGE_XL12_D2.txt');
 assert.equal(r.sourceFormat,'Amplion');assert.equal(r.provided.Re,3.8);assert.equal(r.provided.Le,2.1);
 assert.equal(r.provided.Mms,376.5);assert.ok(Math.abs(r.provided.Sd-471.4352476)<.001);
 assert.equal(r.hornrespDriver.extra.Xmax,undefined);assert.equal(r.hornrespDriver.extra.Pmax,3500);
 assert.equal(isExtraLocalDriver('Re=4\nLe=1','native.txt'),false);
 assert.throws(()=>parseExtraLocalDriver(b2Amplion+'\n[Another]\nRe=5','x.txt'),/single/);
});
test('actual LSDB 00sim export: SI conversion and no DVC wiring inference',()=>{
 const r=parseExtraLocalDriver(b200sim,'B2 RAGE_XL12_D2.00dvr');
 assert.equal(r.sourceFormat,'00 Simulator');assert.equal(r.provided.Sd,472.6);
 assert.ok(Math.abs(r.provided.Le-2.1)<1e-9);
 assert.equal(r.provided.Mms,376.5);assert.equal(r.provided.Cms,7e-5);
 assert.equal(r.provided.Vas,22.2);assert.equal(r.provided.Re,3.8);
 assert.equal(r.hornrespDriver.extra.Xmax,30);assert.equal(r.hornrespDriver.extra.Pmax,3500);
 assert.ok(r.warnings.some(s=>s.includes('coil count 2')&&s.includes('2 Ω')));
 assert.throws(()=>parseExtraLocalDriver(b200sim.replace('"schemaVersion":1','"schemaVersion":2'),'x.00dvr'),/version 1/);
});
test('all three actual LSDB samples routed via File importer and applied without stale driver fields',async()=>{
 const {parseLocalDriver}=await import('../local-driver-import.js');
 const {applyDriverToRecord}=await import('../desktop-file-actions.js');
 const original={id:'tapped',values:{S1:2,Re:8,Le:7,Bl:19,Cms:.0003,Rms:3},sections:{main:[{a:2,b:3,l:15}]}};
 for(const [text,filename,format] of [[b2Mfb,'b2.Mfblabs','MFB Labs'],[b2Amplion,'b2.txt','Amplion'],[b200sim,'b2.00dvr','00 Simulator']]){
  const parsed=parseLocalDriver(text,filename);
  assert.equal(parsed.sourceFormat,format);
  const record=applyDriverToRecord(original,parsed);
  assert.equal(record.values.S1,2);assert.deepEqual(record.sections,original.sections);
  assert.equal(record.hornrespDriver.extra.Pmax,3500);
  if(format==='MFB Labs'){
   assert.equal(record.values.Re,undefined);assert.equal(record.values.Le,undefined);assert.equal(record.values.Bl,undefined);
   assert.equal(record.driverInputs.provided.Re,undefined);assert.equal(record.driverInputs.provided.Le,undefined);
  }else{
   assert.equal(record.values.Re,3.8);assert.ok(Math.abs(record.values.Le-2.1)<1e-9);
  }
 }
});
