import test from 'node:test';
import assert from 'node:assert/strict';
import {buildComparisonResult} from '../compare-curves.js';
const traces=[{id:'spl',unit:'dB',values:[80,90]},{id:'acoustic-watts',unit:'W',values:[1,4],defaultVisible:false},{id:'electrical-watts',unit:'W',values:[10,40],defaultVisible:false}];
test('compare shows input and output power for every record',()=>{
  const items=[{id:'a',name:'A',result:{freq:[20,40],charts:{power:traces}}},{id:'b',name:'B',result:{freq:[20,80],charts:{power:traces}}}];
  const result=buildComparisonResult(items),watts=result.charts['driver-power'].filter(t=>t.unit==='W');
  assert.equal(result.charts['driver-power'].filter(t=>t.unit==='%').length,2);
  assert.deepEqual(result.freq,[20,40,80]);
  assert.equal(watts.length,4);
  assert.deepEqual(watts.map(t=>t.sourceTraceId).sort(),['acoustic-watts','acoustic-watts','electrical-watts','electrical-watts']);
  assert.ok(watts.every(t=>t.defaultVisible&&t.unit==='W'));
  assert.equal(new Set(watts.map(t=>t.label)).size,4);
  assert.deepEqual(watts.find(t=>t.comparisonRecordId==='a'&&t.sourceTraceId==='acoustic-watts').values,[1,4,null]);
  assert.ok(Math.abs(watts.find(t=>t.comparisonRecordId==='b'&&t.sourceTraceId==='acoustic-watts').values[1]-2.5)<1e-12);
});
test('existing dedicated watt curves are not duplicated',()=>{
  const result=buildComparisonResult([{id:'a',result:{freq:[20,40],charts:{power:traces,'driver-power':[{...traces[2],values:[9,18]}]}}}]);
  const watts=result.charts['driver-power'].filter(t=>t.unit==='W');
  assert.equal(watts.length,2);
  assert.deepEqual(watts.find(t=>t.sourceTraceId==='electrical-watts').values,[9,18]);
});
