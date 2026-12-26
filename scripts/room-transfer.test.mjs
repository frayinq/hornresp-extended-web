import test from 'node:test';
import assert from 'node:assert/strict';
import {roomOverlay,tourX} from '../room-transfer.js';
import {updateMaximumSpl,selectMaximumSplCurves} from '../maximum-spl.js';
import {maximumOutputView} from '../maximum-output.js';
import {buildComparisonResult} from '../compare-curves.js';
const record={values:{Eg:2.83},hornrespDriver:{extra:{Xmax:10,Pmax:100}}};
function solve(profile){
 const result={freq:[20,40,60,80],charts:{
  power:[{id:"spl",label:"SPL",unit:"dB",values:[90,91,92,93]},{id:"electrical-watts",unit:"W",values:[10,10,10,10]}],
  excursion:[{id:"driver",unit:"mm",values:[1,10,1,1]}]}};
 roomOverlay(result,profile);
 return updateMaximumSpl(record,result);
}
test('no extrapolation, signed dB and zero, off matches absence',()=>{
 assert.deepEqual(solve({...tourX,enabled:false}),solve(null));
 assert.deepEqual(solve({records:[[20,4],[60,-4]]}).charts.power.at(-1).values,[94,91,88,null]);
});
test('all-graph scaling uses dry values even with room and voltage limits',()=>{
 for(const enabled of [false,true]){
  const opts={enabled,voltageEnabled:true,voltageLimit:6};
  const [dry,wet]=[null,tourX].map(p=>maximumOutputView(solve(p),opts,record).charts);
  assert.deepEqual(wet.excursion,dry.excursion);
  assert.deepEqual(wet.power.slice(0,2),dry.power);
  assert.deepEqual(wet['maximum-spl'].at(-1).values,dry['maximum-spl'].at(-1).values.map((v,i)=>v+[18,12,6,4][i]));
 }
});
test('compare record and limit changes retain only their own correction',()=>{
 const result=buildComparisonResult([{id:'a',result:solve(tourX)},{id:'b',result:solve(null)}]);
 const list=selectMaximumSplCurves(result.charts['maximum-spl'],{xmaxEnabled:false});
 const wet=list.filter(t=>t.sourceTraceId==='maximum-spl-room');
 assert.equal(wet.length,1);assert.equal(wet[0].comparisonRecordId,'a');
 assert.deepEqual(wet[0].values,[118,113,108,107]);
});
