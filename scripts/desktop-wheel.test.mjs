import {test} from 'node:test';
import assert from 'node:assert/strict';
import {wheelNext,wheelIncrement,accumulateWheel} from '../desktop-wheel.js';
const field=(v,opts={})=>({valueAsNumber:v,step:'any',dataset:{},min:'',max:'',id:'',...opts});
test('adaptive scroll has the same scale rule for different values; Shift is ten times finer',()=>{
 for(const [v,step] of [[80,1],[800,10],[8,.1],[.8,.01],[.08,.001],[1000,100]]){
  const f=field(v);assert.ok(Math.abs(wheelIncrement(f)-step)<1e-10);
  assert.ok(Math.abs(wheelNext(f,-1).value-(v+step))<1e-9);
  assert.ok(Math.abs(wheelNext(f,-1,{fine:true}).value-(v+step/10))<1e-9);
 }
 assert.equal(wheelNext(field(3,{step:'1'}),-1,{fine:true}).value,4);
 assert.equal(wheelNext(field(0,{dataset:{desktopWheelStep:'.1'}}),-1).value,.1);
});
test('trackpad deltas accumulate and fast wheels are not discarded',()=>{
 let a=accumulateWheel(0,30);assert.deepEqual(a,{ticks:0,remainder:30});
 a=accumulateWheel(a.remainder,50);assert.deepEqual(a,{ticks:1,remainder:0});
 assert.deepEqual(accumulateWheel(0,-240),{ticks:-3,remainder:0});
 assert.deepEqual(accumulateWheel(0,3,1),{ticks:1,remainder:16});
});
test('wheel respects bounds and skips the invalid K sentinel interval',()=>{
 assert.equal(wheelNext(field(59,{max:'60'}),-1).value,60);
 assert.equal(wheelNext(field(0,{min:'0'}),1),null);
 const k={dataset:{desktopWheelNativeSentinel:'-1'},min:'-1'};
 assert.equal(wheelNext(field(-1,k),-1).value,0);
 assert.equal(wheelNext(field(0,k),1).value,-1);
});
