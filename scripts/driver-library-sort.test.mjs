import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {groupDriverSeries,filterUngroupedDriverSeries} from '../driver-series-hierarchy.js';
import {DRIVER_SORT_MODES,DRIVER_SORT_DIRECTIONS,normalizeDriverSortPreferences,sortGroupedDrivers,sortIndividualDrivers} from '../driver-library-sort.js';
const row=(name,series,{size='12',sd,re=0,used=0,builtIn=false}={})=>({name,builtIn,used,driver:{values:{Sd:sd,Re:re},hornrespDriver:{libraryMetadata:{brand:'Example',model:series,series,size}}}});
const a=row('A1','Alpha',{used:1,sd:20,re:4}),a2=row('A2','Alpha',{used:100,sd:200,re:1}),a3=row('A3','Alpha',{used:3,sd:100,re:4});
const b=row('B1','Beta',{used:10,sd:1,re:8}),b2=row('B2','Beta',{used:20,sd:6,re:2}),c=row('C1','Gamma');
const all=[a,a2,a3,b,b2,c],recency=e=>e.used;
test('grouped set count uses full distinct series membership, not only matching variants, sizes or repeated ids',()=>{
 const groups=groupDriverSeries([a,b,b2,c],recency,[...all,a2]);
 assert.deepEqual(groups.map(g=>[g.totalSets,g.matchingSets,g.badge]),[[3,1,'3 sets'],[2,2,'2 sets'],[1,1,null]]);
 assert.equal(groups[0].badgeTitle,'3 sets in library · 1 matching');
 assert.deepEqual(groups[0].variants,[a]);
 assert.equal(groups[0].preferred,a);
 const labels=groups=>groups.map(g=>g.name);
 assert.deepEqual(labels(sortGroupedDrivers(groups,{mode:'sets',reverse:true})),['Example Alpha','Example Beta','Example Gamma']);
 assert.deepEqual(labels(sortGroupedDrivers(groups,{mode:'sets',reverse:false})),['Example Gamma','Example Beta','Example Alpha']);
 assert.deepEqual(filterUngroupedDriverSeries([a,b,c],all,true),[a,b]);
});
test('grouped recent ranks latest actual use for whole family and does not select invisible variant',()=>{
 const groups=groupDriverSeries([b,a,c],recency,all);
 assert.deepEqual(sortGroupedDrivers(groups,{mode:'recent',reverse:false}).map(g=>g.preferred.name),['A1','B1','C1']);
 assert.deepEqual(sortGroupedDrivers(groups,{mode:'recent',reverse:true}).map(g=>g.preferred.name),['B1','A1','C1']);
 assert.deepEqual(sortGroupedDrivers(groups,{mode:'name',reverse:true}).map(g=>g.preferred.name),['C1','B1','A1']);
});
test('individual sorts exact native measurements with missing data last in either direction',()=>{
 assert.deepEqual(sortIndividualDrivers(all,{mode:'area',reverse:false}).map(e=>e.name),['B1','B2','A1','A3','A2','C1']);
 assert.deepEqual(sortIndividualDrivers(all,{mode:'resistance',reverse:true}).map(e=>e.name),['B1','A1','A3','B2','A2','C1']);
 assert.deepEqual(sortIndividualDrivers(all,{mode:'recent',reverse:false},recency).map(e=>e.name),['A2','B2','B1','A3','A1','C1']);
});
test('sort preferences migrate compatible choices and keep each view independent',()=>{
 const modes=Object.fromEntries(Object.entries(DRIVER_SORT_MODES).map(([view,rows])=>[view,rows.map(r=>r[0])]));
 assert.deepEqual(modes,{grouped:['name','recent','sets'],individual:['name','recent','area','resistance']});
 const legacy=normalizeDriverSortPreferences({mode:'area',reverse:{name:true,area:true}});
 assert.equal(legacy.grouped.mode,'name');assert.equal(legacy.grouped.reverse.name,true);assert.equal(legacy.grouped.reverse.sets,true);
 assert.equal(legacy.individual.mode,'area');assert.equal(legacy.individual.reverse.area,true);
 const saved=normalizeDriverSortPreferences({driverViews:{grouped:{mode:'sets',reverse:{sets:false}},individual:{mode:'resistance',reverse:{resistance:true}}}});
 assert.equal(saved.grouped.mode,'sets');assert.equal(saved.grouped.reverse.sets,false);assert.equal(saved.individual.mode,'resistance');assert.equal(saved.individual.reverse.resistance,true);
 assert.deepEqual(DRIVER_SORT_DIRECTIONS.sets,['Fewest sets first','Most sets first']);
});
test('driver picker sorts and uses full family count in grouped view without changing selection and thumbnail integration',async()=>{
 const code=await readFile(new URL('../desktop-file-actions.js',import.meta.url),'utf8');
 assert.match(code,/sorting.setDriverView\(grouped\?"grouped":"individual"\)/);
 assert.match(code,/groupDriverSeries\(next,driverRecency,entries\)/);
 assert.match(code,/shown=sortGroupedDrivers\(families,order\)/);
 assert.match(code,/row.variants.some\(x=>driverUseKey\(x\)===key\)/);
 assert.match(code,/badge:row.badge,badgeTitle:row.badgeTitle/);
});
