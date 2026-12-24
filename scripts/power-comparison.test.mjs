import {test} from "node:test";
import assert from "node:assert/strict";
import {buildPowerComparison,updatePowerComparison,channelPowerGain,POWER_PANEL} from "../power-comparison.js";
import {buildComparisonResult} from "../compare-curves.js";
import {rangesForGraph} from "../web-axes.js";
import {ampPowerEstimate} from "../amp-power.js";
const result=()=>({freq:[10,100,1000],charts:{
  power:[{id:"spl",unit:"dB",values:[90,95,91]},{id:"electrical-watts",label:"Electrical input",unit:"W",values:[10,2,8],defaultVisible:false},{id:"acoustic-watts",label:"Acoustic output",unit:"W",values:[1,0.5,0.8],defaultVisible:false}],
  impedance:[{id:"impedance",unit:"Ω",values:[4,15,6]}]
}});
const equal=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
test("nominal reference matches amplifier readout; driver trace reuses real solver watts, not magnitude impedance",()=>{
  const record={values:{Eg:10,Re:3.8,Rg:0}},r=result(),[ref,actual]=buildPowerComparison(record,r);
  assert.equal(ref.unit,"W");assert.equal(actual.unit,"W");
  assert.deepEqual(ref.values,Array(3).fill(ampPowerEstimate(record.values,undefined,undefined,4).nominalWatts));
  assert.deepEqual(actual.values,[10,2,8]);
  assert.notEqual(actual.values[1],100/15);
  record.nominalLoadOhms=8;record.values.Rg=2;
  updatePowerComparison(record,r);
  assert.deepEqual(r.charts[POWER_PANEL][0].values,[8,8,8]);
  assert.equal(r.charts.power.length,3);
  delete record.nominalLoadOhms;updatePowerComparison(record,r);
  assert.notEqual(r.charts[POWER_PANEL][0].values[1],8);
});
test("nominal power reference includes EQ and high-pass power gain but not delay",()=>{
  const channel={delayMs:14,filters:[{hz:100,db:6,q:1,enabled:true}]};
  equal(channelPowerGain(channel,100),10**.6);
  equal(channelPowerGain({delayMs:14},100),1);
  equal(channelPowerGain({highpass:{hz:100,slope:12,profile:"butterworth"}},100),.5);
  equal(channelPowerGain({highpass:{hz:100,slope:24,profile:"linkwitzRiley"}},100),.25);
  const record={values:{Eg:10,Re:3.8,Rg:0},nominalLoadOhms:4,signal:{system:channel}};
  equal(buildPowerComparison(record,result())[0].values[1],25*10**.6);
});
test("independent amplifiers sum load watts and each local channel gain",()=>{
  const r=result();r.charts.impedance=[{id:"driver-impedance-1",values:[4,20,5]},{id:"driver-impedance-2",values:[4,20,5]}];
  const record={values:{Eg:10,Re:3.8,Rg:0},drivers:{wiring:"series",rows:[{mount:"single"},{mount:"isobaric",coilWiring:"parallel"}]},
    signal:{independent:true,system:{},mounts:{2:{filters:[{hz:100,db:-6,q:1}]}}}};
  const ref=buildPowerComparison(record,r)[0];
  equal(ref.values[1],25+50*10**(-.6));
});
test("comparison keeps both new traces and both existing I/O traces, individual axis, no invented stock reference",()=>{
  const r=result();updatePowerComparison({values:{Eg:10,Re:3.8,Rg:0}},r);
  const c=buildComparisonResult([{id:"a",name:"A",result:r},{id:"b",name:"B",result:r}]);
  assert.equal(c.charts[POWER_PANEL].length,4);
  assert.equal(c.charts["driver-power"].length,6);
  assert.deepEqual(c.charts["driver-power"].filter(t=>t.unit==="%").map(t=>t.values),[[10,25,10],[10,25,10]]);
  assert.ok(c.charts[POWER_PANEL].every(t=>t.defaultVisible));
  assert.deepEqual(rangesForGraph(POWER_PANEL,"W")[1].keys,["vertical",POWER_PANEL,"W"]);
  assert.deepEqual(buildPowerComparison({stockReadOnly:true},r).map(t=>t.id),["driver-watts"]);
});
