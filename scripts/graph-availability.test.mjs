import test from 'node:test';
import assert from 'node:assert/strict';
import {graphAvailable} from '../visuals.js';
const id='acoustic-impedance';
const result=values=>({freq:[20,40],charts:{[id]:values.map(v=>({values:v}))}});
test('only offer acoustical impedance when there are valid modeled station samples',()=>{
  assert.equal(graphAvailable(id,null),false);
  assert.equal(graphAvailable(id,{freq:[20,40],charts:{}}),false);
  assert.equal(graphAvailable(id,result([])),false);
  assert.equal(graphAvailable(id,result([[null,null],[NaN,Infinity],[20]])),false);
  assert.equal(graphAvailable(id,result([[null,null],[0,-10]])),true);
  assert.equal(graphAvailable(id,result([[null,5]])),true);
  assert.equal(graphAvailable('maximum-spl',null),true);
  assert.equal(graphAvailable('power',null),true);
});

