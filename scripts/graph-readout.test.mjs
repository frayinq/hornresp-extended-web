import test from 'node:test';
import assert from 'node:assert/strict';
import {formatGraphValue} from '../graph-controls.js';
test('engineering and decimal readouts avoid exponent notation and graph-specific false zeroes',()=>{
 assert.equal(formatGraphValue(7.23e-6,'W'),'7.23 µW');
 assert.equal(formatGraphValue(7.23e-6,'W','decimal'),'0.00000723 W');
 assert.equal(formatGraphValue(7.23e-12,'W'),'7.23 pW');
 assert.equal(formatGraphValue(7.23e-15,'W'),'<1 pW');
 assert.equal(formatGraphValue(7.23e-15,'W','decimal'),'<0.000000001 W');
 assert.equal(formatGraphValue(0,'W'),'0 W');
 assert.equal(formatGraphValue(2.248895778,'W'),'2.249 W');
 assert.equal(formatGraphValue(0.001,'mm'),'1 µm');
 assert.equal(formatGraphValue(-0.0001,'dB'),'>-0.01 dB');
 assert.equal(formatGraphValue(42.678,'dB'),'42.68 dB');
});

test('resting graph mean weights octave spans and excludes missing segments',async()=>{
 const {frequencyBandMean}=await import('../graph-controls.js');
 assert.ok(Math.abs(frequencyBandMean([10,20,40,80],[0,10,20,30])-15)<1e-10);
 assert.ok(Math.abs(frequencyBandMean([10,20,80],[0,10,30])-15)<1e-10);
 assert.equal(frequencyBandMean([10,20,30,40],[undefined,2,2,undefined]),2);
 assert.equal(frequencyBandMean([10,20],[null,null]),null);
 assert.ok(Math.abs(Math.abs(frequencyBandMean([10,20],[179,-179],0,1,{circular:true}))-180)<1e-6);
});

test('semantic header defaults are independent of visible trace order',async()=>{
 const {primaryGraphTrace}=await import('../graph-controls.js');
 const a={id:'nominal-watts',values:[2]},b={id:'driver-watts',values:[1]};
 assert.equal(primaryGraphTrace('apparent-driver-power',[a,b],0),b);
 assert.equal(primaryGraphTrace('apparent-driver-power',[a],0),a);
 const resistance={id:'cmp-1',sourceTraceId:'acoustic-impedance:S2:resistance',values:[100]};
 const reactance={id:'cmp-2',sourceTraceId:'acoustic-impedance:S2:reactance',values:[20]};
 assert.equal(primaryGraphTrace('acoustic-impedance',[reactance,resistance],0),resistance);
 assert.equal(primaryGraphTrace('acoustic-impedance',[],0),null);
});
