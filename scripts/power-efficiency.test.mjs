import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildInputOutputPower,updatePowerComparison} from '../power-comparison.js';
import {buildComparisonResult} from '../compare-curves.js';
import {graphCsv} from '../web-context-menu.js';
import {efficiencyAxis,yAxis} from '../visuals.js';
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

test('percentage axis expands past stale manual bounds while preserving independent wattage axis',()=>{
 const percent=[{id:'a',unit:'%',values:[0.1,1,8,36,null,0.02]},{id:'b',unit:'%',values:[0.05,0.3,65,9,12,0.01]}];
 const watts=[{unit:'W',values:[2,5,200,150,2,0]}];
 const before=yAxis(watts,5,0,5);
 const axis=efficiencyAxis(percent,5,0,5,{min:1,max:5});
 assert.ok(axis.low<=0.01 && axis.high>65);
 assert.deepEqual(yAxis(watts,5,0,5),before);
 assert.deepEqual(efficiencyAxis(percent,5,0,5,{min:0,max:100}).high,100);
 const selectedBand=efficiencyAxis(percent,5,0,1,{min:0,max:0.2});
 assert.ok(selectedBand.high>=1&&selectedBand.high<65);
});
