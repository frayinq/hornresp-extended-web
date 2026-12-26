import test from 'node:test';
import assert from 'node:assert/strict';
import {voltageFromRating,ratingFromVoltage,driveInputFor,cleanDriveInput} from '../amp-power.js';
import {buildPowerComparison} from '../power-comparison.js';
test('rated amplifier power converts to RMS voltage independent of driver impedance',()=>{
  const eg=voltageFromRating(2100,4);
  assert.ok(Math.abs(eg-Math.sqrt(8400))<1e-12);
  assert.ok(Math.abs(ratingFromVoltage(eg,4)-2100)<1e-9);
  assert.ok(Math.abs(voltageFromRating(ratingFromVoltage(eg,4),8)-Math.sqrt(16800))<1e-12);
  for(const [w,z] of [[0,4],[-1,4],[2100,0],[Infinity,4],[2100,NaN],[1e-12,4]])assert.equal(voltageFromRating(w,z),null);
});
test('old records retain their voltage and default rating load; new records retain mode and reference',()=>{
  assert.deepEqual(driveInputFor({values:{Eg:2.83}}),{mode:'voltage',loadOhms:4});
  assert.deepEqual(driveInputFor({nominalLoadOhms:8}),{mode:'voltage',loadOhms:8});
  assert.deepEqual(cleanDriveInput({mode:'power',loadOhms:4,unknown:3}),{mode:'power',loadOhms:4});
  assert.equal(cleanDriveInput({mode:'power',loadOhms:0}),null);
  assert.equal(cleanDriveInput({mode:'unknown',loadOhms:4}),null);
});
test('explicit rating reference does not replace real simulated driver watts',()=>{
  const record={values:{Eg:voltageFromRating(2100,4),Re:8,Rg:0},driveInput:{mode:'power',loadOhms:4}};
  const result={freq:[20,100],charts:{power:[{id:'electrical-watts',unit:'W',values:[80,900]}],impedance:[{id:'impedance',values:[10,50]}]}};
  const [ref,actual]=buildPowerComparison(record,result);
  assert.ok(ref.values.every(w=>Math.abs(w-2100)<1e-9));
  assert.deepEqual(actual.values,[80,900]);
});
