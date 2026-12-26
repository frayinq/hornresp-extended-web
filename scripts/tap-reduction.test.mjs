import test from 'node:test';
import assert from 'node:assert/strict';
import {fittedTapPair,readArrangement,writeArrangement,writeLeadTapPair} from '../driver-arrangement-ui.js';
test('all valid tapped horn reductions keep the nearest ordered pair, preserving unaffected stations',()=>{
 for(let count=3;count<=30;count++)for(let a=2;a<count;a++)for(let b=a+1;b<=count;b++)for(let shorter=3;shorter<=count;shorter++){
   const [x,y]=fittedTapPair([a,b],shorter);
   assert.ok(x>=2&&x<y&&y<=shorter);
   assert.equal(y,Math.min(b,shorter));
   assert.equal(x,Math.min(a,y-1));
 }
});
test('system pair and every mount clamp after segment reduction, then edits remain linked',()=>{
 const state={id:"th",taps:[3,7],drivers:{wiring:"series",rows:[{mount:"single",taps:[3,7]},{mount:"isobaric",coilWiring:"parallel",taps:[2,5]}]}};
 const reduced=writeArrangement(state,readArrangement(state,4),4);
 assert.deepEqual(state.taps,[3,4]);assert.deepEqual(reduced.rows.map(r=>r.taps),[[3,4],[2,4]]);
 const lead=writeLeadTapPair(state,[2,4],4);
 assert.deepEqual(state.taps,[2,4]);assert.deepEqual(state.drivers.rows[0].taps,lead.rows[0].taps);
 assert.deepEqual(state.drivers.rows[1].taps,[2,4]);
 const driver=readArrangement(state,4);driver.rows[0].taps=[2,3];writeArrangement(state,driver,4);
 assert.deepEqual(state.taps,[2,3]);assert.deepEqual(readArrangement(state,4).rows[0].taps,[2,3]);
 const more=writeArrangement(state,readArrangement(state,3),3);
 assert.deepEqual(more.rows.map(r=>r.taps),[[2,3],[2,3]]);
});
