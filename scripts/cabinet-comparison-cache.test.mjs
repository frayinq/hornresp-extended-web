import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCabinetComparisonCache} from '../cabinet-comparison-cache.js';
test('other record edits cannot evict a last completed exact comparison',()=>{
 const memo=createCabinetComparisonCache(),original={compact:{},free:{},checks:{}},key='record-A:full-exact-snapshot';
 memo.remember('A',key,original);
 for(let i=0;i<100;i++)memo.remember('B','record-B:'+i,{i});
 assert.equal(memo.get('A',key),original);
 assert.equal(memo.get('A',key+':changed'),null);
 assert.equal(memo.get('B','record-B:0'),null);
 assert.equal(memo.get('B','record-B:99').i,99);
});
test('changed geometry never reuses old record result; exact undo and document isolation',()=>{
 const memo=createCabinetComparisonCache(),before={before:true},after={after:true};
 memo.remember('A','A:snapshot1',before);
 memo.remember('A','A:snapshot2',after);
 assert.equal(memo.get('A','A:snapshot3'),null);
 assert.equal(memo.get('A','A:snapshot1'),before);
 assert.equal(memo.get('A','A:snapshot2'),after);
 const newWorkspace=createCabinetComparisonCache();
 assert.equal(newWorkspace.get('A','A:snapshot1'),null);
});
