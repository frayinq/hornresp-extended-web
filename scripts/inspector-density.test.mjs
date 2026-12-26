import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldCompactInspector} from '../inspector-density.js';
const settings={desktop:true,experimental:true,enclosure:true,clientHeight:686};
test('Experimental enclosure retains stable density across Basic, Advanced, ratio and responsive near-fit transitions',()=>{
 for(const scrollHeight of [600,686,710,770,1087])assert.equal(shouldCompactInspector({...settings,scrollHeight}),false);
 for(const clientHeight of [650,900,1200])assert.equal(shouldCompactInspector({...settings,clientHeight,scrollHeight:clientHeight+20}),false);
});
test('Classic enclosure and other inspector tabs retain the former near-fit behavior; mobile never compacts',()=>{
 for(const [experimental,enclosure] of [[false,true],[false,false],[true,false]]){
  const base={...settings,experimental,enclosure};
  assert.equal(shouldCompactInspector({...base,scrollHeight:710}),true);
  assert.equal(shouldCompactInspector({...base,scrollHeight:686}),false);
  assert.equal(shouldCompactInspector({...base,scrollHeight:1087}),false);
  assert.equal(shouldCompactInspector({...base,desktop:false,scrollHeight:710}),false);
 }
});
