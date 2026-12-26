import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanSignal,activeHighpasses,primarySystemHighpass,setPrimarySystemHighpass,newSignalFilter,moveSignalFilter,markSignalFrequencyEdited,nextSignalFilterFrequency,previewFilterOrder} from '../signal.js';
import {channelPowerGain} from '../power-comparison.js';
const hp={type:'highpass',hz:100,profile:'butterworth',slope:12,enabled:true};
const lp={...hp,type:'lowpass'};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} not ${b}`);
test('typed filters cascade, preserve legacy HPF and disabled bands',()=>{
  const system=cleanSignal({system:{filters:[hp,hp,lp,{...hp,enabled:false},{type:'peaking',hz:100,db:6,q:1}],delayMs:8}},1).system;
  assert.equal(system.filters.length,5);
  close(channelPowerGain(system,100),.125*10**.6);
  close(channelPowerGain({highpass:hp},100),channelPowerGain({filters:[hp]},100));
  close(channelPowerGain({filters:[lp]},100),.5);
  assert.ok(channelPowerGain({filters:[lp]},1)>.99);
  assert.ok(channelPowerGain({filters:[hp]},1)<.001);
  assert.throws(()=>cleanSignal({system:{filters:[{...hp,type:'invalid'}]}},1));
  assert.throws(()=>cleanSignal({system:{filters:[{...hp,profile:'custom',qs:[]}]}},1));
});
test('Xmax estimator edits only primary HPF and retains the whole remaining chain',()=>{
  const chain={delayMs:1,filters:[hp,lp,{...hp,hz:40}]};
  assert.equal(primarySystemHighpass(chain).hz,100);
  setPrimarySystemHighpass(chain,{...hp,hz:80});
  assert.deepEqual(activeHighpasses(chain).map(b=>b.hz),[80,40]);
  setPrimarySystemHighpass(chain,undefined);
  assert.deepEqual(chain.filters.map(b=>b.type),['lowpass','highpass']);
});
test('shelf and notch filters have correct analog power responses',()=>{
  const shelf={type:'lowshelf',hz:100,db:6,q:Math.SQRT1_2};
  const high={...shelf,type:'highshelf'};
  const notch={type:'notch',hz:100,q:3};
  close(channelPowerGain({filters:[shelf]},100),10**.3);
  close(channelPowerGain({filters:[high]},100),10**.3);
  close(channelPowerGain({filters:[notch]},100),0);
  assert.ok(Math.abs(channelPowerGain({filters:[shelf]},.001)-10**.6)<1e-8);
  assert.ok(Math.abs(channelPowerGain({filters:[high]},1e7)-10**.6)<1e-8);
  const saved=cleanSignal({system:{filters:[shelf,high,notch]}},1);
  assert.deepEqual(saved.system.filters.map(b=>b.type),['lowshelf','highshelf','notch']);
  assert.ok(!('db' in saved.system.filters[2]));
});

test('new bass-oriented defaults are neutral and filter-specific; crossover defaults are LR24',()=>{
 const peak=newSignalFilter();
 assert.deepEqual(peak,{type:'peaking',hz:45,db:0,q:1,enabled:true});
 for(const [type,hz,params] of [
  ['highpass',30,{profile:'linkwitzRiley',slope:24}],
  ['lowpass',80,{profile:'linkwitzRiley',slope:24}],
  ['lowshelf',30,{db:0,q:.707}],
  ['highshelf',70,{db:0,q:.707}],
  ['notch',50,{q:5}]
 ]){
  const expected={type,hz,...params,enabled:true};
  assert.deepEqual(newSignalFilter(type),expected);
  assert.deepEqual(newSignalFilter(type,peak),expected);
  assert.deepEqual(cleanSignal({system:{filters:[expected]}},1).system.filters[0],expected);
 }
 assert.equal(newSignalFilter('lowpass',newSignalFilter('highpass')).hz,80);
});
test('type changes keep compatible custom values and enabled state; stored rows are not reset',()=>{
 const old={type:'peaking',hz:59,db:2,q:1.5,enabled:false};
 assert.deepEqual(newSignalFilter('lowshelf',old),{type:'lowshelf',hz:59,db:2,q:1.5,enabled:false});
 assert.deepEqual(newSignalFilter('highpass',old),{type:'highpass',hz:59,profile:'linkwitzRiley',slope:24,enabled:false});
 const custom=Object.assign(newSignalFilter('highpass'),{profile:'custom',slope:12,qs:[1.2]});
 assert.deepEqual(newSignalFilter('lowpass',custom),{...custom,type:'lowpass',hz:80});
 const loaded={type:'highpass',hz:101,profile:'butterworth',slope:18,enabled:false};
 assert.deepEqual(cleanSignal({system:{filters:[loaded]}},1).system.filters[0],loaded);
});

test('filter reorder preserves exact filter objects and stays within the selected channel',()=>{
 const peak=newSignalFilter(),hp=newSignalFilter('highpass'),lp={...newSignalFilter('lowpass'),enabled:false};
 const system={delayMs:1,filters:[peak,hp,lp]},mount={delayMs:2,filters:[newSignalFilter('notch'),newSignalFilter('lowshelf')]};
 assert.equal(moveSignalFilter(system,0,2),true);
 assert.equal(system.filters[2],peak);assert.equal(system.filters[0],hp);
 assert.deepEqual(system.filters,[hp,lp,peak]);assert.equal(system.filters[1].enabled,false);
 assert.equal(moveSignalFilter(system,2,0),true);assert.deepEqual(system.filters,[peak,hp,lp]);
 for(const [from,to] of [[0,0],[-1,1],[1,3],[1.2,0]])assert.equal(moveSignalFilter(system,from,to),false);
 assert.equal(moveSignalFilter(mount,1,0),true);
 const saved=cleanSignal({system,independent:true,mounts:{1:mount}},2);
 assert.deepEqual(saved.system.filters,[peak,hp,lp]);assert.deepEqual(saved.mounts['1'].filters,mount.filters);
 assert.equal(saved.system.delayMs,1);assert.equal(saved.mounts['1'].delayMs,2);
});

test('new rows choose rising clean frequencies per type and active route without reordering',()=>{
 const system={filters:[]},mount={filters:[]};
 for(let i=0;i<10;i++)system.filters.push(newSignalFilter('peaking',null,system.filters));
 assert.deepEqual(system.filters.map(b=>b.hz),[45,50,55,60,65,70,75,80,90,100]);
 assert.equal(newSignalFilter('peaking',null,mount.filters).hz,45);
 for(const type of ['highpass','lowpass','lowshelf','highshelf','notch']){
   const first=newSignalFilter(type,null,system.filters);system.filters.push(first);
   const second=newSignalFilter(type,null,system.filters);system.filters.push(second);
   assert.ok(second.hz>first.hz);
 }
 const order=system.filters.slice();moveSignalFilter(system,0,9);
 assert.equal(newSignalFilter('peaking',null,system.filters).hz,110);
 assert.equal(system.filters[9],order[0]);
 assert.ok(nextSignalFilterFrequency('peaking',[{type:'peaking',hz:40000}])<40000);
 const dense=[];for(let i=0;i<256;i++)dense.push(newSignalFilter('peaking',null,dense));
 assert.equal(new Set(dense.map(b=>b.hz)).size,256);assert.ok(dense.every(b=>b.hz>=1&&b.hz<=40000));
});
test('switching generated rows uses target-specific unused defaults; manual or loaded Hz stays fixed',()=>{
 const list=[newSignalFilter('peaking')];
 const auto=newSignalFilter('peaking',null,list);list.push(auto);
 assert.equal(auto.hz,50);
 const firstHP=newSignalFilter('highpass',null,list);list.push(firstHP);
 const changed=newSignalFilter('highpass',auto,list);
 assert.equal(changed.hz,35);assert.equal(changed.profile,'linkwitzRiley');
 assert.equal(newSignalFilter('lowpass',changed,list).hz,80);
 markSignalFrequencyEdited(auto); // includes intentionally retyping the same value
 assert.equal(newSignalFilter('highpass',auto,list).hz,50);
 const manual={type:'peaking',hz:45,db:0,q:1,enabled:false};
 assert.equal(newSignalFilter('lowpass',manual,list).hz,45);
 const autoEdited=newSignalFilter('peaking',null,list);autoEdited.hz=57;
 assert.equal(newSignalFilter('lowpass',autoEdited,list).hz,57);
 const saved=cleanSignal({system:{filters:[firstHP,changed]}},1);
 assert.equal(saved.system.filters[1].hz,35);assert.equal(Object.keys(saved.system.filters[1]).length,5);
 assert.equal(newSignalFilter('peaking',saved.system.filters[1],list).hz,35);
});

test('drag preview shifts the original row to every possible position without mutating the real filters',()=>{
 const filters=Array.from({length:10},(_,i)=>({type:'peaking',hz:45+i*5}));
 const before=JSON.stringify(filters);
 for(let from=0;from<filters.length;from++)for(let to=0;to<filters.length;to++){
  const indices=previewFilterOrder(filters.length,from,to),channel={filters:filters.slice()};
  moveSignalFilter(channel,from,to);
  assert.deepEqual(indices.map(i=>filters[i]),channel.filters);
  assert.equal(indices[to],from);
 }
 assert.equal(JSON.stringify(filters),before);
});
