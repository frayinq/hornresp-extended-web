import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildInputOutputPower,updatePowerComparison} from '../power-comparison.js';
import {buildComparisonResult} from '../compare-curves.js';
import {graphCsv} from '../web-context-menu.js';
import {rangesForGraph} from '../web-axes.js';
const result=()=>({freq:[20,40,80,160,320,640],charts:{power:[
 {id:'electrical-watts',unit:'W',values:[10,0,2,5,-1,null]},
 {id:'acoustic-watts',unit:'W',values:[1,0,0,2,-.2,0]}
]}});
test('efficiency uses real input and acoustic watts, masks undefined values',()=>{
 const r=result(),out=buildInputOutputPower(r);assert.equal(out.length,3);
 assert.deepEqual(out[2].values,[10,null,0,40,null,null]);assert.equal(out[2].unit,'%');
 updatePowerComparison({},r);assert.deepEqual(r.charts['driver-power'][2].values,out[2].values);
 const c=buildComparisonResult([{name:'A',id:'a',result:r}]);
 assert.deepEqual(c.charts['driver-power'].find(t=>t.unit==='%').values,out[2].values);
 assert.deepEqual(result().charts.power.length,2);
});
test('mixed unit graph export labels each trace correctly',()=>{
 const r=result(),ts=buildInputOutputPower(r);
 const csv=graphCsv({frequencies:r.freq,traces:ts,visibleRange:[0,5],unit:'W'});
 assert.match(csv,/Efficiency \(%\)/);assert.match(csv,/Acoustic output \(W\)/);
 assert.equal(rangesForGraph('driver-power','W').length,3);
});
