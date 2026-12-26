import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formatNumericField,exactNumericField,numericFieldPolicy,NUMERIC_FIELD_QUANTITIES} from '../numeric-field-format.js';
test('quantity rules override generic units and avoid spurious precision',()=>{
  assert.equal(formatNumericField(1.234567,{key:'chamber-ratio:Vrc',unit:''}),'1.23');
  assert.equal(formatNumericField(1000.0000000000002,{key:'drive:watts'}),'1000');
  assert.equal(formatNumericField(2.834568,{quantity:'voltage'}),'2.83');
  assert.equal(formatNumericField(.707106781,{key:'driver:Qts'}),'.707'.replace(/^\./,'0.'));
  assert.equal(formatNumericField(.707106781,{key:'signal:q'}),'0.707');
  assert.equal(formatNumericField(500.1234,{unit:'cm²'}),'500.1');
  assert.equal(formatNumericField(5.1234567,{unit:'in'}),'5.12');
  assert.equal(formatNumericField(12,{unit:'Ω'}),'12');
  assert.equal(formatNumericField(4.5678,{unit:'Ω'}),'4.57');
  assert.equal(numericFieldPolicy({integer:true}),NUMERIC_FIELD_QUANTITIES.integer);
});
test('tiny values stay nonzero, bounds stay valid, and no scientific notation in fields',()=>{
  assert.equal(formatNumericField(.000000127,{unit:'L'}),'0.00000013');
  assert.equal(formatNumericField(1e-9,{unit:'mH'}),'0.000000001');
  assert.equal(formatNumericField(.0149,{unit:'V',max:.0149}),'0.01');
  assert.equal(formatNumericField(.0149,{unit:'V',min:.0149}),'0.0149');
  assert.equal(formatNumericField(0,{unit:'W'}),'0');
  assert.equal(formatNumericField(NaN,{unit:'W'}),'');
  assert.equal(formatNumericField(null,{unit:'W'}),'');
  for(const v of [1e-12,1e21,-1.23e-9,.0003123456789012345]){
    assert.equal(Number(exactNumericField(v)),v);
    assert.doesNotMatch(exactNumericField(v),/e/i);
  }
});

import {setNumericFieldPrecision,normalizeInputPrecision,normalAdjustmentFloor} from '../numeric-field-format.js';
test('ordinary displayed precision is configurable without mutating raw values or suppressing tiny numbers',()=>{
 const raw=12.3456789;
 assert.equal(formatNumericField(raw,{unit:'L'}),'12.35');
 assert.equal(formatNumericField(.00112,{unit:'cm²'}),'0.0011');
 assert.equal(formatNumericField(.707106781,{quantity:'q'}),'0.707');
 assert.equal(formatNumericField(15/30.48,{key:'driver:depth',unit:'ft'}),'0.492');
 assert.equal(formatNumericField(.492123,{quantity:'q'}),'0.492');
 assert.equal(formatNumericField(1.2345,{unit:'mH'}),'1.234');
 assert.equal(formatNumericField(.000312345678,{unit:'m/N'}),'0.00031235');
 assert.equal(setNumericFieldPrecision(1),1);assert.equal(formatNumericField(raw,{unit:'L'}),'12.3');
 assert.equal(formatNumericField(.7,{key:'driver:Qes'}),'0.700');
 assert.equal(formatNumericField(5,{key:'driver:Qms'}),'5.000');
 assert.equal(formatNumericField(.8,{quantity:'q'}),'0.800');
 assert.equal(formatNumericField(10,{key:'param:Qp1'}),'10.000');
 assert.equal(formatNumericField(.00012,{quantity:'q'}),'0.00012');
 assert.equal(formatNumericField(.7,{quantity:'q',precision:0}),'0.700');
 assert.equal(formatNumericField(.00000112,{unit:'m/N'}),'0.0000011');
 assert.equal(setNumericFieldPrecision('auto'),'auto');
 assert.equal(formatNumericField(1.234567,{quantity:'q'}),'1.235');
 assert.equal(normalizeInputPrecision(undefined),2);assert.equal(exactNumericField(raw),'12.3456789');
 setNumericFieldPrecision(2);
});
test('geometry and intrinsically small T/S movement floors convert the canonical field family correctly',()=>{
 assert.equal(normalAdjustmentFloor({unit:'cm2',key:'param:Ap1'}),1);
 assert.equal(normalAdjustmentFloor({unit:'L',key:'param:Vc1'}),1);
 assert.equal(normalAdjustmentFloor({unit:'cm3',key:'param:Vtc',factor:.001}),.01);
 assert.equal(normalAdjustmentFloor({unit:'m/N',key:'driver:Cms',factor:1e6}),1);
 assert.equal(normalAdjustmentFloor({unit:'Ω',key:'driver:Re'}),.01);
 assert.equal(normalAdjustmentFloor({unit:'',key:'driver:Qes'}),.01);
});
