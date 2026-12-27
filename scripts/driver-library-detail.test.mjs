import test from 'node:test';
import assert from 'node:assert/strict';
import {BUNDLED_DRIVERS} from '../bundled-drivers.js';
import {driverLibraryDetails} from '../driver-library-detail.js';
const field=(rows,key)=>rows.find(r=>r.key===key);
test('selected bundled driver summaries use native driver inferences without changing the source',()=>{
  const driver=BUNDLED_DRIVERS.find(x=>x.name==="Dayton MX15 D2 (Series)");
  const before=JSON.stringify(driver),summary=driverLibraryDetails({...driver,builtIn:true});
  assert.equal(summary.source,"Bundled driver");assert.equal(summary.name,driver.name);assert.equal(summary.sle,true);
  for(const key of ['Fs','Qts','Vas'])assert.equal(field(summary.primary,key).inferred,true);
  assert.match(field(summary.primary,'Sd').text,/cm²$/);
  assert.match(field(summary.primary,'Xmax').text,/mm$/);
  assert.ok(summary.remaining.some(x=>x.key==='Bl'));
  assert.equal(JSON.stringify(driver),before);
});
test('local supplied measurements, unknown optional ratings and display units are honest',()=>{
  const entry={name:'Local sample',builtIn:false,driver:{values:{Sd:123,Re:4},provided:{Qts:.123456,Sd:100,Re:4,Le:0},hornrespDriver:{extra:{Xmax:0,Pmax:300},dimensionsCm:{diameter:25.4}},leFrequencyHz:1000}};
  const d=driverLibraryDetails(entry,'imperial');
  assert.equal(d.source,"My saved drivers");
  assert.equal(field(d.primary,'Qts').text,"0.123");
  assert.equal(field(d.primary,'Qts').inferred,false);
  assert.equal(field(d.primary,'Xmax').text,"Not supplied");
  assert.equal(field(d.primary,'Pmax').text,"300 W");
  assert.match(field(d.primary,'Sd').text,/in²$/);
  assert.equal(field(d.remaining,'diameter').text,"10 in");
  assert.equal(field(d.remaining,'Le').text,"0 mH @ 1 kHz");
  assert.equal(driverLibraryDetails(null),null);
});

test("legacy model flags and damping fields stay out of the driver UI without discarding source metadata",()=>{
  const entry={name:"Native example",driver:{hornrespDriver:{extra:{LossyLe:1,SemiInductance:0,Damping:1,dampingRms:1,Ams:0.5,rePrime:2,Leb:0.1,semiLe:1,Ke:0.3,Rss:5}}}};
  const before=JSON.stringify(entry),summary=driverLibraryDetails(entry);
  assert.equal(summary.sle,true);
  assert.equal(field(summary.advanced,"LossyLe"),undefined);
  assert.equal(field(summary.advanced,"Damping"),undefined);
  assert.equal(field(summary.advanced,"dampingRms"),undefined);
  assert.equal(field(summary.advanced,"Ams"),undefined);
  assert.ok(field(summary.advanced,"rePrime"));
  assert.equal(JSON.stringify(entry),before);
});
