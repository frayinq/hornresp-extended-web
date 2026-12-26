import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GRAPH_CATALOG,graphSettingsOrder,defaultGraphVisibility,normalizedGraphVisibility,graphAxisRanges,defaultGraphOrder,normalizedGraphOrder,moveGraphOrder} from '../graph-catalog.js';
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

test('saved graph order preserves hidden IDs, removes unknowns and duplicates, and appends new graph IDs',()=>{
  const defaults=defaultGraphOrder();
  assert.deepEqual(normalizedGraphOrder(null),defaults);
  const order=normalizedGraphOrder(['maximum-spl','velocity','unknown','maximum-spl']);
  assert.deepEqual(order,['maximum-spl','velocity',...defaults.filter(id=>id!=='maximum-spl'&&id!=='velocity')]);
  assert.deepEqual(normalizedGraphOrder(JSON.parse(JSON.stringify(order))),order);
  assert.deepEqual(moveGraphOrder(order,'maximum-spl',-1),order);
  const moved=moveGraphOrder(order,'maximum-spl',1);
  assert.deepEqual(moved.slice(0,2),['velocity','maximum-spl']);
  assert.deepEqual(moveGraphOrder(moved,'maximum-spl',-1),order);
  assert.deepEqual(moveGraphOrder(order,'unknown',1),order);
  assert.deepEqual(normalizedGraphVisibility(['velocity']),['velocity']);
});
test('moving across several graph rows inserts rather than swapping endpoints',()=>{
  const order=defaultGraphOrder(),id=order[0];
  const changed=moveGraphOrder(order,id,3);
  assert.deepEqual(changed.slice(0,4),[...order.slice(1,4),id]);
  assert.deepEqual(moveGraphOrder(changed,id,-3),order);
  assert.deepEqual(moveGraphOrder(order,id,999),order);
});

test('persistent range rule remains separate from temporary auto and explicit axis ranges',async()=>{
 const {validateGraphRangeRule,normalizeGraphRangeRules,effectiveGraphRange}=await import('../graph-range-rules.js');
 const rule=validateGraphRangeRule('excursion','mm',0,25);
 assert.deepEqual(rule,{graph:'excursion',unit:'mm',min:0,max:25});
 assert.equal(validateGraphRangeRule('excursion','mm',-1,25),null);
 assert.equal(validateGraphRangeRule('excursion','mm',25,25),null);
 assert.equal(validateGraphRangeRule('excursion','W',0,25),null);
 const persisted=normalizeGraphRangeRules(JSON.parse(JSON.stringify([rule])));
 assert.deepEqual(effectiveGraphRange(persisted,'excursion','mm',undefined),{min:0,max:25,manual:true});
 assert.deepEqual(effectiveGraphRange(persisted,'excursion','mm',{min:0,max:50}),{min:0,max:25,manual:true});
 assert.equal(effectiveGraphRange([],'excursion','mm',undefined),undefined);
});
