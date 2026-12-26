import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeBrandHierarchyTemplates,saveBrandHierarchy,copyBrandHierarchy,brandHierarchyFor,DEFAULT_BRAND_HIERARCHY} from '../driver-brand-hierarchy.js';
import {driverSeriesHierarchy} from '../driver-series-hierarchy.js';
const fixture=(name,size,revision,revisionOrder)=>({name,builtIn:false,driver:{hornrespDriver:{libraryMetadata:{brand:'Example',model:'X '+revision,series:'X',size,revision,revisionOrder}}}});
test('custom brand hierarchy copy carries labels and order only, never product names, values or measurement entries',()=>{
 const raw={Example:{brand:'Example',seriesLabel:'Family',revisionLabel:'Generation',sizeLabel:'Diameter',order:'size-revision',products:['phantom'],driver:{values:{Sd:800}},revision:'V3'}};
 const safe=normalizeBrandHierarchyTemplates(raw);
 const copy=copyBrandHierarchy(safe,'EXAMPLE','New Brand');
 assert.deepEqual(brandHierarchyFor(copy,'new brand'),{seriesLabel:'Family',revisionLabel:'Generation',sizeLabel:'Diameter',order:'size-revision'});
 assert.deepEqual(brandHierarchyFor(copy,'Example'),brandHierarchyFor(safe,'Example'));
 assert.deepEqual(Object.keys(copy['new brand']).sort(),['brand','order','revisionLabel','seriesLabel','sizeLabel'].sort());
 assert.deepEqual(brandHierarchyFor(copy,'Unknown'),DEFAULT_BRAND_HIERARCHY);
 assert.equal(saveBrandHierarchy(copy,'Example',{order:'unsupported'}).example.order,'revision-size');
 assert.throws(()=>saveBrandHierarchy(copy,'',{}),/brand/);
});
test('brand pattern reverses only meaningful navigation levels and keeps sparse series flattened',()=>{
 const rows=[fixture('A','12','V1',1),fixture('B','15','V1',1),fixture('C','12','V2',2),fixture('D','15','V2',2),fixture('E','18','V2',2)];
 const template={seriesLabel:'Family',revisionLabel:'Generation',sizeLabel:'Diameter',order:'size-revision'};
 const plan=driverSeriesHierarchy(rows,rows[2],()=>0,{template});
 assert.deepEqual(plan.controls.map(c=>[c.id,c.label]),[['size','Diameter'],['leaf','Generation']]);
 assert.equal(plan.controls[0].selected,'12');assert.ok(plan.controls[1].options.some(o=>o.label==='V2 · Latest in library'));
 const singleton=driverSeriesHierarchy(rows,rows[4],()=>0,{template});
 assert.deepEqual(singleton.controls.map(c=>c.id),['size']);
 const sparse=driverSeriesHierarchy([rows[0],rows[3]],rows[3],()=>0,{template});
 assert.equal(sparse.controls.length,1);assert.equal(sparse.controls[0].label,'Diameter / generation');
 assert.ok(sparse.controls[0].options.some(o=>o.label==='15″ · V2 · Latest in library'));
});
