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

test('maximum SPL envelope stays solid, limits dotted, including comparison trace IDs',async()=>{
  const {maximumSplDash}=await import('../visuals.js');
  assert.equal(maximumSplDash({id:'maximum-spl'}),'');
  assert.equal(maximumSplDash({id:'record-a:max-spl',sourceTraceId:'maximum-spl'}),'');
  for(const id of ['maximum-spl-xmax','maximum-spl-pmax','maximum-spl-voltage','maximum-spl-port-compression']){
    assert.equal(maximumSplDash({id}),'1 4');
    assert.equal(maximumSplDash({id:'comparison-curve',sourceTraceId:id}),'1 4');
  }
});
