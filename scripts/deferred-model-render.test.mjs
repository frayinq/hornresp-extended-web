import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createDeferredModelRender} from '../deferred-model-render.js';
function harness(){
 let busy=false,n=0,frames=new Map(),tasks=new Map();const run=m=>{const jobs=[...m.values()];m.clear();jobs.forEach(fn=>fn());};
 const queue=createDeferredModelRender({isResponseBusy:()=>busy,requestFrame:fn=>(frames.set(++n,fn),n),cancelFrame:id=>frames.delete(id),queueTask:fn=>(tasks.set(++n,fn),n),cancelTask:id=>tasks.delete(id)});
 return {queue,frame:()=>run(frames),task:()=>run(tasks),busy:v=>busy=v,pending:()=>[frames.size,tasks.size]};
}
test('busy graph defers model until settled and two frames plus a task',()=>{
 const h=harness(),calls=[];h.busy(true);h.queue.request(()=>calls.push('model'));assert.deepEqual(h.pending(),[0,0]);h.frame();h.task();assert.deepEqual(calls,[]);
 h.busy(false);h.queue.wake();h.frame();h.task();assert.deepEqual(calls,[]);h.frame();assert.deepEqual(calls,[]);h.task();assert.deepEqual(calls,['model']);h.queue.wake();h.frame();h.frame();h.task();assert.deepEqual(calls,['model']);
});
test('last request wins and cancellation clears pending callback',()=>{
 const h=harness(),calls=[];h.queue.request(()=>calls.push(1));h.frame();h.queue.request(()=>calls.push(2));h.frame();h.frame();h.task();assert.deepEqual(calls,[2]);h.queue.request(()=>calls.push(3));h.frame();h.frame();h.queue.cancel();h.task();assert.deepEqual(calls,[2]);
});
test('new calculation begun during frame wait interrupts render until next settle',()=>{
 const h=harness(),calls=[];h.queue.request(()=>calls.push(1));h.frame();h.busy(true);h.frame();h.task();assert.deepEqual(calls,[]);h.busy(false);h.queue.wake();h.frame();h.frame();h.busy(true);h.task();assert.deepEqual(calls,[]);h.busy(false);h.queue.wake();h.frame();h.frame();h.task();assert.deepEqual(calls,[1]);
});
test('app defers only Experimental, cancels on tab changes, releases on response completion',async()=>{
 const source=await readFile(new URL('../app.js',import.meta.url),'utf8');assert.match(source,/if\(modelView!=="geometry"\)\{\s*cancelDeferredModel\(\);return perfTime\("schematic",updateSchematicImpl\)/);assert.match(source,/cancelDeferredModel\(\);\s*activeTabId=id/);assert.match(source,/if\(!active\)deferredModel\.wake\(\)/);assert.match(source,/activeTab\(\)\?\.id!==recordId/);assert.match(source,/Preparing experimental model/);
});
