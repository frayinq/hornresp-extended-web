import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nearestNumericBound,commitNumericElement,enableNumericCommit} from '../numeric-commit.js';
test('out-of-range numbers clamp to existing bounds in display units; no invented limits',()=>{
 assert.equal(nearestNumericBound(48000,{min:10,max:24000}),24000);
 assert.equal(nearestNumericBound(-50,{min:10,max:24000}),10);
 assert.equal(nearestNumericBound(48000,{min:0}),48000);
 assert.equal(nearestNumericBound(-20,{max:0}),-20);
 assert.equal(nearestNumericBound(0,{min:0}),0);
 assert.equal(nearestNumericBound(5,{min:'',max:''}),5);
 assert.equal(nearestNumericBound(1.23456,{min:0,max:2,step:.1}),1.23456);
 assert.equal(nearestNumericBound(50,{min:0,max:2.25,step:.1}),2.2);
});
test('native port correction sentinel stays valid and forbidden gap snaps to nearest valid choice',()=>{
 assert.equal(nearestNumericBound(-10,{min:-1,sentinel:'-1'}),-1);
 assert.equal(nearestNumericBound(-.8,{min:-1,sentinel:'-1'}),-1);
 assert.equal(nearestNumericBound(-.2,{min:-1,sentinel:'-1'}),0);
 assert.equal(nearestNumericBound(-1,{min:-1,sentinel:'-1'}),-1);
});
function input(value,options={}){
 const events=[];return {value,min:'10',max:'24000',step:'any',dataset:{},matches:()=>true,validity:{},isConnected:true,get valueAsNumber(){return this.value===''?NaN:Number(this.value)},dispatchEvent:e=>events.push(e.type),events,...options};
}
test('commit uses dynamic unit-converted limits and feeds normal model events, preserving blanks/read-only',()=>{
 const a=input('48000');assert.ok(commitNumericElement(a,'keydown'));assert.equal(a.value,'24000');assert.deepEqual(a.events,['input','change']);
 const b=input('1',{dataset:{desktopWheelMin:'2.54',desktopWheelMax:'10'}});assert.ok(commitNumericElement(b,'change'));assert.equal(b.value,'2.54');assert.deepEqual(b.events,['input']);
 for(const x of [input(''),input('48000',{readOnly:true}),input('48000',{dataset:{numericCommitManaged:'true'}})])assert.equal(commitNumericElement(x,'blur'),false);
});
test('click-away clears old field but not a newly focused field or its own label',async()=>{
 const listeners={};let blurred=0,other=0;
 const old={id:'field',matches:()=>true,contains:()=>false,blur:()=>blurred++};
 const newField={id:'other',matches:()=>true,blur:()=>other++};
 const root={activeElement:old,addEventListener:(key,fn)=>listeners[key]=fn,removeEventListener:()=>{}};
 enableNumericCommit(root);
 listeners.pointerdown({button:0,target:{closest:()=>null}});await Promise.resolve();assert.equal(blurred,1);
 listeners.pointerdown({button:0,target:{closest:()=>null}});root.activeElement=newField;await Promise.resolve();assert.equal(other,0);
 root.activeElement=old;listeners.pointerdown({button:0,target:{closest:()=>({control:old})}});await Promise.resolve();assert.equal(blurred,1);
});
