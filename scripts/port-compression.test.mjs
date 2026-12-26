import {test} from 'node:test';
import assert from 'node:assert/strict';
import {portCompressionLimit,strouhalMinimum,PORT_COMPRESSION_LIMIT_ID} from '../port-compression.js';
import {maximumOutputView} from '../maximum-output.js';
import {updateMaximumSpl} from '../maximum-spl.js';
const t=(id,unit,values)=>({id,label:id,unit,values});
const f=[30,70,2000];
const record={id:'bp6s',values:{Eg:2.83,Ap1:250,Lp1:38.4,Ap2:300,Lp2:44.7},hornrespDriver:{extra:{Xmax:30,Pmax:2500}}};
const baseline=()=>({freq:f,charts:{power:[t('spl','dB',[100,100,100]),t('electrical-watts','W',[10,10,10])],excursion:[t('driver','mm',[1,1,1])],velocity:[
 t('port_inlet-1','m/s',[.3,.382,1]),t('port_outlet-1','m/s',[.3,.481,1]),
 t('port_2_inlet','m/s',[1,1.042,1]),t('port_2_outlet','m/s',[1,.941,1])
]}});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
test('revised Strouhal correlation and peak end-velocity limit',()=>{
 const r=baseline(),lim=portCompressionLimit(r,record).trace;
 const one=2*Math.PI*70*Math.sqrt(250/Math.PI)*.01/strouhalMinimum(38.4,250);
 const two=2*Math.PI*70*Math.sqrt(300/Math.PI)*.01/strouhalMinimum(44.7,300);
 near(lim.values[1],100+20*Math.log10(Math.min(one/.481,two/1.042)));
 assert.equal(lim.limitStates[2],'unbounded');assert.equal(lim.values[2],null);
 assert.equal(strouhalMinimum(1,250),null);
 near(portCompressionLimit(r,record,25).trace.values[1],lim.values[1]-20*Math.log10(1.25));
});
test('port ceiling rescales all amplitude outputs and preserves other limits above quarter-wave',()=>{
 const r=baseline();updateMaximumSpl(record,r);const copy=structuredClone(r);
 const options={enabled:true,xmaxEnabled:false,pmaxEnabled:false,voltageEnabled:true,voltageLimit:320,portCompressionEnabled:true};
 const v=maximumOutputView(r,options,record);
 const curve=v.charts['maximum-spl'].find(t=>t.id===PORT_COMPRESSION_LIMIT_ID);
 assert.ok(curve);
 const limit=v.charts['maximum-spl'].find(t=>t.id==='maximum-spl');
 assert.equal(limit.bindingConstraint[1],'port');
 assert.equal(limit.bindingConstraint[2],'voltage');
 const scale=10**((limit.values[1]-100)/20);
 near(v.charts.velocity[2].values[1],1.042*scale);
 near(v.charts.power[1].values[1],10*scale**2);
 assert.deepEqual(r,copy);
 const off=maximumOutputView(r,{...options,portCompressionEnabled:false},record);
 assert.equal(off.charts['maximum-spl'].some(t=>t.id===PORT_COMPRESSION_LIMIT_ID),false);
});
test('zero velocities do not bind, missing data is not treated as zero, sealed and stock not limited',()=>{
 const r=baseline();r.charts.velocity.forEach(t=>t.values[0]=0);
 r.charts.velocity[2].values[1]=null;
 const lim=portCompressionLimit(r,record).trace;
 assert.deepEqual(lim.limitStates,['unbounded','unknown','unbounded']);
 assert.equal(portCompressionLimit(r,{id:'sealed',values:{}}).trace,null);
 assert.equal(portCompressionLimit(r,{...record,stockReadOnly:true}).trace,null);
});
test('ineligible port does not invalidate other enabled limits',()=>{
 const r=baseline();updateMaximumSpl(record,r);
 const v=maximumOutputView(r,{enabled:true,xmaxEnabled:false,pmaxEnabled:false,voltageEnabled:true,portCompressionEnabled:true},{...record,id:'sealed'});
 assert.equal(v.charts['maximum-spl'].find(t=>t.id==='maximum-spl').bindingConstraint[1],'voltage');
 assert.ok(v.warnings.some(w=>w.includes('vented and bandpass')));
});
