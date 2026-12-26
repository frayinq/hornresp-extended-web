import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GRAPH_CATALOG,graphSettingsOrder,defaultGraphVisibility,normalizedGraphVisibility,graphAxisRanges} from '../graph-catalog.js';
import {rangesForGraph,autoGraphAxes,readGraphAxisRanges} from '../web-axes.js';
test('settings catalog lists every chart exactly once in common-to-specialist order while chart layout order remains stable',()=>{
  const order=graphSettingsOrder().map(g=>g.id);
  assert.deepEqual(order,['power','excursion','impedance','phase','velocity','driver-power','apparent-driver-power','group-delay','acoustic-impedance','maximum-spl']);
  assert.equal(new Set(order).size,GRAPH_CATALOG.length);
  assert.deepEqual(GRAPH_CATALOG.map(g=>g.id),['power','excursion','impedance','velocity','apparent-driver-power','driver-power','phase','acoustic-impedance','group-delay','maximum-spl']);
  assert.deepEqual(defaultGraphVisibility(),GRAPH_CATALOG.filter(g=>g.id!=='maximum-spl').map(g=>g.id));
});
test('saved visibility handles empty, unknown, duplicated, and unavailable graph IDs without changing existing defaults',()=>{
  assert.deepEqual(normalizedGraphVisibility([]),[]);
  assert.deepEqual(normalizedGraphVisibility(['impedance','not-a-graph','power','impedance']),['power','impedance']);
  assert.deepEqual(normalizedGraphVisibility(null),defaultGraphVisibility());
});
test('all graph axis definitions derive from the same metadata and preserve unit-specific validation/defaults',()=>{
  const rows=graphAxisRanges(),all=rangesForGraph();
  assert.equal(all.length,1+rows.length);
  for(const {id,axes} of GRAPH_CATALOG)for(const {unit} of axes){
    assert.ok(rangesForGraph(id,unit).some(row=>JSON.stringify(row.keys)===JSON.stringify(['vertical',id,unit])));
    assert.deepEqual(autoGraphAxes().vertical[id][unit],{min:null,max:null});
  }
  const powerRows=rangesForGraph('power','dB');
  const kw=readGraphAxisRanges((keys,side)=>keys[0]==='frequency'?null:side==='min'?-20:120,undefined,powerRows);
  assert.equal(kw.errors.length,0);
  assert.deepEqual(kw.axes.vertical.power.dB,{min:-20,max:120});
  const y=readGraphAxisRanges((keys,side)=>keys[0]==='frequency'?null:side==='min'?-1:2,undefined,rangesForGraph('excursion','mm'));
  assert.equal(y.errors.length,1);
});
