import {test} from 'node:test';
import assert from 'node:assert/strict';
import {maximumOutputView,amplifierVoltageLimit,DEFAULT_VOLTAGE_LIMIT} from '../maximum-output.js';
import {updateMaximumSpl,VOLTAGE_LIMIT_ID} from '../maximum-spl.js';
import {updatePowerComparison} from '../power-comparison.js';
const t=(id,unit,values)=>({id,unit,label:id,values});
function example(record={id:'sealed',values:{Eg:2.83,Re:3.8,Rg:0},hornrespDriver:{extra:{Xmax:30,Pmax:2500}}}){
 const result={freq:[70,2000],charts:{power:[t('spl','dB',[90,100]),t('electrical-watts','W',[1,.0001]),t('acoustic-watts','W',[.1,.00001])],excursion:[t('driver','mm',[.2,.00001])],impedance:[t('impedance','Ω',[8,3000])]}};
 updatePowerComparison(record,result);updateMaximumSpl(record,result);return {record,result};
}
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-7, a+' vs '+b);
test('320 V ceiling prevents unrealistic nominal power and binds at extreme impedance',()=>{
 const {record,result}=example();
 const view=maximumOutputView(result,{enabled:true,voltageEnabled:true,voltageLimit:320},record);
 assert.equal(DEFAULT_VOLTAGE_LIMIT,320);
 const max=view.charts['maximum-spl'].find(t=>t.id==='maximum-spl');
 assert.equal(max.bindingConstraint[1],'voltage');
 const apparent=view.charts['apparent-driver-power'].find(t=>t.id==='nominal-watts');
 approx(apparent.values[1],320**2/4);
 approx(view.charts.power[0].values[1],100+20*Math.log10(320/2.83));
 const off=maximumOutputView(result,{enabled:false,voltageEnabled:true,voltageLimit:320},record);
 assert.deepEqual(off.charts.power,result.charts.power);
 assert.equal(off.charts['maximum-spl'].find(t=>t.id===VOLTAGE_LIMIT_ID).values[1],max.values[1]);
});
test('amplifier voltage limit uses post-EQ gain and highest independent amplifier output',()=>{
 const {record,result}=example();
 result.freq=[70,2000];
 const base=amplifierVoltageLimit(result,record,320);
 const boosted={...record,signal:{system:{filters:[{hz:70,db:6,q:1,enabled:true}]} }};
 approx(amplifierVoltageLimit(result,boosted,320).values[0],base.values[0]-6);
 const independent={...record,drivers:{rows:[{mount:'single'},{mount:'single'}]},signal:{independent:true,mounts:{2:{filters:[{hz:70,db:12,q:1,enabled:true}]}}}};
 approx(amplifierVoltageLimit(result,independent,320).values[0],base.values[0]-12);
 const noCap=maximumOutputView(result,{enabled:true,voltageEnabled:false},record);
 assert.notEqual(noCap.charts['maximum-spl'].find(t=>t.id==='maximum-spl').bindingConstraint[1],'voltage');
});
