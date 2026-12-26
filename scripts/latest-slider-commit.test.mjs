import {test} from 'node:test';import assert from 'node:assert/strict';
import {createLatestSliderCommit} from '../latest-slider-commit.js';
function fake(){
 let tasks=new Map(),serial=0,now=0,seen=[];
 const commit=createLatestSliderCommit(v=>seen.push(v),{delay:140,setTimer(fn,ms){tasks.set(++serial,{fn,at:now+ms});return serial},clearTimer(id){tasks.delete(id)}});
 const tick=ms=>{now+=ms;for(const [id,t] of tasks){if(t.at<=now){tasks.delete(id);t.fn();}}};
 return {commit,tick,seen};
}
test('rapid pointer burst keeps only newest value, final pointerup flushes exactly once',()=>{
 const {commit,tick,seen}=fake();for(let i=0;i<20;i++){commit.schedule(i);tick(16);}
 assert.deepEqual(seen,[]);assert.equal(commit.flush(),true);assert.deepEqual(seen,[19]);tick(500);assert.equal(commit.flush(),false);assert.deepEqual(seen,[19]);
});
test('quiet gesture commits a live update, final input is not lost or duplicated',()=>{
 const {commit,tick,seen}=fake();commit.schedule(1);tick(140);assert.deepEqual(seen,[1]);commit.schedule(2);tick(20);commit.schedule(3);commit.flush();tick(140);assert.deepEqual(seen,[1,3]);
});
test('cancel discards pending stale operation',()=>{const {commit,tick,seen}=fake();commit.schedule(7);commit.cancel();tick(200);assert.deepEqual(seen,[]);});
