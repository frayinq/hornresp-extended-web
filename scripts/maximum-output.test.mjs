import {test} from 'node:test';
import assert from 'node:assert/strict';
import {maximumOutputView} from '../maximum-output.js';
import {updateMaximumSpl} from '../maximum-spl.js';
import {updatePowerComparison} from '../power-comparison.js';
import {buildComparisonResult} from '../compare-curves.js';
const trace=(id,unit,values)=>({id,label:id,unit,values});
const record={id:'sealed',values:{Eg:2.83,Re:4,Rg:0},hornrespDriver:{extra:{Xmax:10,Pmax:100}}};
const r=()=>({freq:[20,40,80],charts:{
 power:[trace('spl','dB',[90,90,-990]),trace('electrical-watts','W',[10,1,0]),trace('acoustic-watts','W',[1,.1,0]),trace('room-gain','dB',[93,92,-987])],
 excursion:[trace('driver','mm',[1,10,0])],velocity:[trace('port','m/s',[2,3,0])],impedance:[trace('impedance','Ω',[4,8,12])],phase:[trace('acoustic-phase','°',[10,20,30])],
 'group-delay':[trace('acoustic-group-delay','ms',[1,1,1])],'acoustic-impedance':[trace('S2','Pa·s/m³',[100,200,300])]
}});
function native(){const s=r();updatePowerComparison(record,s);updateMaximumSpl(record,s);return s}
function approx(a,b){assert.ok(Math.abs(a-b)<1e-8, a+' != '+b)}
test('maximum output applies the lower per-frequency constraint to dependent quantities and does not mutate reference',()=>{
 const s=native(),before=JSON.stringify(s),g=maximumOutputView(s,{enabled:true});
 assert.equal(JSON.stringify(s),before); assert.equal(maximumOutputView(s,{enabled:false}),s);
 approx(g.charts.power[0].values[0],100);approx(g.charts.power[1].values[0],100);
 approx(g.charts.excursion[0].values[0],Math.sqrt(10));approx(g.charts.velocity[0].values[0],2*Math.sqrt(10));approx(g.charts.power[3].values[0],103);
 approx(g.charts.excursion[0].values[1],10);approx(g.charts.power[1].values[1],1);
 assert.equal(g.charts.power[0].values[2],null);
 for(const id of ['impedance','phase','group-delay','acoustic-impedance'])assert.deepEqual(g.charts[id],s.charts[id]);
 assert.deepEqual(g.charts['driver-power'].find(t=>t.unit==='%').values,s.charts['driver-power'].find(t=>t.unit==='%').values);
 assert.deepEqual(g.charts['maximum-spl'].find(t=>t.id==='maximum-spl').values,g.charts.power[0].values);
});
test('Xmax only, Pmax only, both disabled and absent limits reflect the chosen constraints',()=>{
 const s=native(),x=maximumOutputView(s,{enabled:true,xmaxEnabled:true,pmaxEnabled:false}),p=maximumOutputView(s,{enabled:true,xmaxEnabled:false,pmaxEnabled:true});
 approx(x.charts.excursion[0].values[0],10);
 approx(p.charts.power[1].values[1],100);
 const none=maximumOutputView(s,{enabled:true,xmaxEnabled:false,pmaxEnabled:false});
 assert.equal(none.maximumOutput.valid,0);assert.ok(none.charts.power[0].values.every(v=>v===null));assert.ok(none.warnings.some(w=>w.includes('no valid enabled')));
 const s2=r();updateMaximumSpl({...record,hornrespDriver:{extra:{Xmax:10}}},s2);
 assert.equal(maximumOutputView(s2,{enabled:true,xmaxEnabled:true,pmaxEnabled:true}).maximumOutput.valid,0);
});
test('comparison preserves each record’s native maximum mode, SPL and binding at native points',()=>{
 const s=native(),g=maximumOutputView(s,{enabled:true});
 const c=buildComparisonResult([{id:'a',name:'A',result:g},{id:'b',name:'B',result:g}]);
 assert.equal(c.maximumOutput.enabled,true);
 assert.deepEqual(c.charts.power.find(t=>t.sourceTraceId==='spl').values,g.charts.power[0].values);
 assert.deepEqual(c.charts['maximum-spl'].find(t=>t.sourceTraceId==='maximum-spl').bindingConstraint.slice(0,2),['pmax','xmax']);
});
