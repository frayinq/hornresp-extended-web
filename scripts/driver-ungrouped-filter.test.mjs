import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BUNDLED_DRIVERS} from '../bundled-drivers.js';
import {enrichBundledDriver} from '../driver-library-metadata.js';
import {filterUngroupedDriverSeries,groupDriverSeries} from '../driver-series-hierarchy.js';
const rows=BUNDLED_DRIVERS.map(e=>({...enrichBundledDriver(e),builtIn:true}));
const local=(name,size='12')=>({name,builtIn:false,driver:{hornrespDriver:{libraryMetadata:{brand:'Example',model:'X',series:'X',size}}}});
test('default shows all exact measurements; hide uses entire library and counts distinct IDs',()=>{
 const a=local('a'),b=local('b'),c=local('c','15'),single={...local('single'),driver:{hornrespDriver:{libraryMetadata:{brand:'Example',model:'Solo'}}}};
 assert.equal(filterUngroupedDriverSeries(rows),rows);
 const all=[a,b,c,single];
 assert.deepEqual(filterUngroupedDriverSeries(all,all,true),[a,b,c]);
 assert.deepEqual(filterUngroupedDriverSeries([b,single],all,true),[b]);
 assert.deepEqual(filterUngroupedDriverSeries([a],[a,a],true),[]);
 // Two exact measurements at one size count as a group, as do different sizes.
 assert.deepEqual(filterUngroupedDriverSeries([a],[a,b],true),[a]);
 assert.deepEqual(filterUngroupedDriverSeries([a],[a,c],true),[a]);
});
test('bundled hides singleton series but preserves filter ordering and exact measurement selection',()=>{
 const visible=filterUngroupedDriverSeries(rows,rows,true);
 const families=groupDriverSeries(visible);
 assert.ok(families.every(group=>group.variants.length>1));
 assert.ok(visible.length<rows.length);
 const one=visible.find(e=>e.name==='Dayton UMII8-22');
 assert.ok(one);
 assert.deepEqual(filterUngroupedDriverSeries([one],rows,true),[one]);
 assert.deepEqual(filterUngroupedDriverSeries([...rows].reverse(),rows,true),[...visible].reverse());
});
test('checkbox is persistent, defaults off, and only affects Grouped view',async()=>{
 const code=await readFile(new URL('../desktop-file-actions.js',import.meta.url),'utf8');
 assert.match(code,/hideUngrouped\.checked=returnState\?\.hideUngrouped\?\?\(storedObject\(storage,STORE\.driverHideUngrouped,false\)===true\)/);
 assert.match(code,/storeObject\(storage,STORE\.driverHideUngrouped,hideUngrouped\.checked\)/);
 assert.match(code,/filterUngroupedDriverSeries\(matched,entries,grouped&&hideUngrouped\.checked\)/);
 assert.match(code,/ungroupedLabel\.hidden=!grouped/);
 assert.match(code,/else shown=next/);
});

test('grouped row badge always counts exact visible parameter sets rather than sizes or models',()=>{
 const group=groupDriverSeries(rows).find(g=>g.name==='Dayton Audio Ultimax');
 assert.equal(group.badge,'11 sets');
 assert.equal(groupDriverSeries(group.variants.slice(0,2))[0].badge,'2 sets');
 assert.equal(groupDriverSeries(group.variants.slice(0,1))[0].badge,null);
});
