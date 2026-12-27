import test from 'node:test';
import assert from 'node:assert/strict';
import {GROUP_DELAY_PANEL,groupDelayMs,updateGroupDelay,groupDelayWithFlight} from '../group-delay.js';
import {buildComparisonResult} from '../compare-curves.js';
const near=(actual,expected,tolerance=1e-9)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} != ${expected}`);
const curve=(freq,ms,offset=0)=>freq.map(f=>offset-360*(ms/1000)*f);
test('constant acoustic delay preserves sign, offset invariance and endpoints on nonuniform grid',()=>{
  const freq=[10,10.08,12.5,21,147,2000];
  for(const delay of [0,8.5,-2])groupDelayMs(freq,curve(freq,delay,1080)).forEach(x=>near(x,delay));
});
test('quadratic phase has exact derivative even on irregular frequency intervals',()=>{
  const freq=[10,20,23,77,80,125,251], p=freq.map(f=>-.001*f*f-6*f+120);
  groupDelayMs(freq,p).forEach((x,i)=>near(x,1000/360*(.002*freq[i]+6)));
});
test('masked and isolated phase samples do not bridge gaps; two-point stretches use secants',()=>{
  const freq=[10,20,40,80,100,120,160,240,320,360];
  const phase=[null, ...curve(freq.slice(1,3),4), null, 13, null,...curve(freq.slice(6,9),-1,5500),null];
  const values=groupDelayMs(freq,phase);
  assert.equal(values[0],null);assert.equal(values[3],null);assert.equal(values[4],null);
  assert.equal(values[5],null);assert.equal(values[9],null);
  [1,2].forEach(i=>near(values[i],4));
  [6,7,8].forEach(i=>near(values[i],-1));
});
test('invalid or repeated frequency never yields infinite derivative',()=>{
  const output=groupDelayMs([10,10,20,NaN,40],[-10,-10,-20,5,-40]);
  assert.equal(output[0],null);assert.equal(output[3],null);assert.equal(output[4],null);
  near(output[1],1000/360);near(output[2],1000/360);
});
test('update derives only from native unwrapped phase, does not invent a graph from wrapped/missing phase',()=>{
  const freq=[20,30,100,200];
  const raw=curve(freq,6),wrapped=raw.map(v=>(v+180)%360-180);
  const result={freq,charts:{phase:[{id:'acoustic-phase',label:'Selected output',unit:'°',values:wrapped},
    {id:'acoustic-phase-unwrapped',label:'Combined · front-axis reference',unit:'deg',values:raw,phaseSpeed:340}]}};
  assert.equal(updateGroupDelay(result),result);
  const [trace]=result.charts[GROUP_DELAY_PANEL];
  assert.equal(trace.id,'acoustic-group-delay');assert.equal(trace.unit,'ms');assert.equal(trace.label,'Combined · front-axis reference');
  trace.values.forEach(v=>near(v,6));assert.equal(trace.phaseSpeed,340);
  groupDelayWithFlight(trace).values.forEach(v=>near(v,6+1000/340));
  updateGroupDelay(result);assert.equal(result.charts[GROUP_DELAY_PANEL].length,1);
  assert.deepEqual(updateGroupDelay({freq,charts:{phase:[result.charts.phase[0]]}}).charts[GROUP_DELAY_PANEL],[]);
});
test('comparison interpolates the already calculated delay, not wrapped phase, preserving unavailable band',()=>{
  const record=(freq,ms)=>updateGroupDelay({freq,charts:{phase:[{id:'acoustic-phase-unwrapped',label:'Selected output',unit:'deg',values:curve(freq,ms)}]}});
  const combined=buildComparisonResult([{id:'a',name:'A',result:record([20,40,80],4)},{id:'b',name:'B',result:record([30,90],8)}]);
  const traces=combined.charts[GROUP_DELAY_PANEL];assert.equal(traces.length,2);
  assert.deepEqual(combined.freq,[20,30,40,80,90]);
  assert.equal(traces[0].values.at(-1),null);assert.equal(traces[1].values[0],null);
  traces[0].values.slice(0,-1).forEach(v=>near(v,4));traces[1].values.slice(1).forEach(v=>near(v,8));
});


test('group delay auto-axis includes the largest absolute visible finite sample even for isolated sharp peaks',async()=>{
 const {groupDelayAxis}=await import('../visuals.js');
 const {centeredAutomaticAxis}=await import('../graph-controls.js');
 const values=[900,100,...Array(18).fill(5),-140,...Array(18).fill(-3),null,NaN,Infinity,-800];
 const axis=groupDelayAxis([{values}],1,values.length-2);
 assert.equal(axis.high,140);assert.equal(axis.low,-140);
 const rounded=centeredAutomaticAxis('group-delay','ms',axis);
 assert.ok(rounded.high>140);assert.equal(rounded.low,-rounded.high);assert.ok(rounded.ticks.includes(0));
 const exact=centeredAutomaticAxis('group-delay','ms',groupDelayAxis([{values:[-100,1,1]}],0,2));
 assert.ok(exact.high>100);assert.equal(exact.low,-exact.high);
 assert.equal(groupDelayAxis([{values:[0,0,null]}],0,2).high,1);
 assert.equal(groupDelayAxis([{values:[2,3]}],0,1).low,-3);
 assert.equal(groupDelayAxis([{values:[-2,-3]}],0,1).high,3);
});
test('adding comparison frequencies cannot hide a native positive or negative group delay peak',async()=>{
 const {groupDelayAxis}=await import('../visuals.js');
 const aFreq=Array.from({length:20},(_,i)=>20+i*10),aValues=aFreq.map((_,i)=>i===18?100:i===17?-120:10);
 const item=(id,freq,values)=>({id,result:{freq,charts:{'group-delay':[{id:'acoustic-group-delay',unit:'ms',values}]}}});
 const a=item('a',aFreq,aValues);
 const b=freq=>item('b',freq,freq.map(()=>1));
 const same=buildComparisonResult([a,b(aFreq)]),different=buildComparisonResult([a,b([...aFreq,...Array.from({length:100},(_,i)=>20+(i+1)/100)])]);
 const scale=r=>groupDelayAxis(r.charts['group-delay'],0,r.freq.length-1);
 assert.equal(scale(same).high,120);assert.deepEqual(scale(different),scale(same));
 const flight=groupDelayWithFlight(different.charts['group-delay'][0]);
 near(groupDelayAxis([flight],0,different.freq.length-1).high,120-1000/344);
});
