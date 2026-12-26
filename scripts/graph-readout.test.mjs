import test from 'node:test';
import assert from 'node:assert/strict';
import {formatGraphValue} from '../graph-controls.js';
test('engineering and decimal readouts honor standard display floor and zoom',async()=>{
 const {formatStandardGraphValue:f,zoomStandardVertical:z,compactAxisNumber}=await import('../graph-controls.js');
 assert.equal(f(7.23e-6,'W'),'<1 mW');
 assert.equal(f(7.23e-6,'W',{mode:'decimal'}),'<0.001 W');
 assert.equal(f(7.23e-6,'W',{range:{low:0,high:0.0001}}),'7.23 µW');
 assert.equal(f(7.23e-6,'W',{mode:'decimal',range:{low:0,high:0.0001}}),'0.000007 W');
 assert.equal(f(0,'W'),'0 W');
 assert.equal(f(2.248895778,'W'),'2.249 W');
 assert.equal(f(0.001,'mm'),'1 µm');
 assert.equal(f(42.678,'dB'),'42.7 dB');
 assert.equal(f(3.18,'dB',{panel:'rew-transfer'}),'+3.18 dB');
 assert.equal(f(3.25,'dB',{panel:'rew-transfer'}),'+3.25 dB');
 assert.equal(f(-3.25,'dB',{panel:'rew-transfer'}),'-3.25 dB');
 assert.equal(f(3.25,'dB',{panel:'rew-overlay'}),'3.3 dB');
 assert.equal(f(1.2345,'Ω',{panel:'impedance',precision:{global:{'Ω':1}}}),'1.2 Ω');
 assert.equal(f(1.2345,'Ω',{panel:'impedance',precision:{global:{'Ω':1},graphs:{impedance:{'Ω':3}}}}),'1.235 Ω');
 assert.equal(f(.0005,'%'),'<0.001 %');
 assert.equal(f(.0005,'%',{range:{low:0,high:.001}}),'0.0005 %');
 assert.deepEqual(z(.25,1,0.5,.5,'excursion','mm'),{min:0,max:.5});
 assert.deepEqual(z(-5,10,3,2,'group-delay','ms'),{min:-20,max:20});
 assert.deepEqual(z(-5,10,3,2,'rew-transfer','dB'),{min:-20,max:20});
 assert.equal(compactAxisNumber(.0000001),'100n');
 assert.equal(compactAxisNumber(600000),'600k');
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
