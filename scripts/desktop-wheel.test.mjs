import {test} from 'node:test';
import assert from 'node:assert/strict';
import {wheelNext,wheelIncrement,accumulateWheel,numericArrowNext,enableDesktopWheel} from '../desktop-wheel.js';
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
 assert.deepEqual(accumulateWheel(0,-240),{ticks:-2,remainder:0});
 assert.deepEqual(accumulateWheel(0,3,1),{ticks:1,remainder:0});
});
test('wheel respects bounds and skips the invalid K sentinel interval',()=>{
 assert.equal(wheelNext(field(59,{max:'60'}),-1).value,60);
 assert.equal(wheelNext(field(0,{min:'0'}),1),null);
 const k={dataset:{desktopWheelNativeSentinel:'-1'},min:'-1'};
 assert.equal(wheelNext(field(-1,k),-1).value,0);
 assert.equal(wheelNext(field(0,k),1).value,-1);
});

test('wheel and arrows share frequency/dB step policies without removing legal fine precision',()=>{
 const plain=field(500,{dataset:{desktopWheelPolicy:'frequency'}}),studio=field(500,{dataset:{desktopWheelPolicy:'rew-hz'}});
 assert.equal(wheelIncrement(plain),5);assert.equal(wheelNext(plain,-1,{fine:true}).value,500.5);
 assert.equal(wheelNext(studio,-1,{fine:true}).value,501);
 assert.equal(numericArrowNext(studio,-1).value,525);assert.equal(numericArrowNext(studio,-1,{fine:true}).value,501);
 const gain=field(3,{dataset:{desktopWheelPolicy:'db'}}),offset=field(3,{dataset:{desktopWheelPolicy:'rew-db'}});
 assert.equal(wheelNext(gain,-1).value,3.5);assert.equal(wheelNext(offset,-1,{fine:true}).value,3.05);
 assert.equal(numericArrowNext(gain,-1).value,5.5);
 const physical=field(80);assert.equal(numericArrowNext(physical,-1).value,85);assert.equal(numericArrowNext(physical,-1,{fine:true}).value,80.1);
});
test('Ripple and Preserve retain 5/1 wheel, one-unit arrows and bounded integer values',()=>{
 const smart=field(95,{step:'1',min:'0',max:'100',dataset:{desktopWheelPolicy:'smart'}});
 assert.equal(wheelNext(smart,-1).value,100);assert.equal(wheelNext(smart,-1,{fine:true}).value,96);
 assert.equal(numericArrowNext(smart,-1).value,96);assert.equal(numericArrowNext(smart,-1,{fine:true}).value,96);
 assert.equal(wheelNext({...smart,valueAsNumber:100},-1),null);
 assert.equal(wheelNext({...smart,valueAsNumber:0},1),null);
});
test('discrete and measured axis steps remain on legal grids, including the half-Hz boundary',()=>{
 assert.equal(wheelNext(field(2.2,{step:'.1',min:'0',max:'2.25'}),-1),null);
 assert.equal(wheelNext(field(1.03,{step:'.05',min:'.5',max:'3'}),-1).value,1.05);
 assert.equal(wheelNext(field(1.03,{step:'.05',min:'.5',max:'3'}),1).value,1);
 const axis=field(10,{min:'3.5',max:'2000',dataset:{desktopWheelPolicy:'frequency',desktopWheelGrid:'hz-half'}});
 assert.equal(wheelNext(axis,1,{fine:true}).value,9.5);
 assert.equal(wheelNext({...axis,valueAsNumber:9.5},-1,{fine:true}).value,10);
 assert.equal(wheelNext(axis,-1,{fine:true}).value,11);
 assert.equal(wheelNext({...axis,valueAsNumber:3.5},1),null);
 const whole=field(100,{min:'10',max:'2000',dataset:{desktopWheelPolicy:'frequency',desktopWheelGrid:'hz-int'}});
 assert.equal(wheelNext(whole,-1,{fine:true}).value,101);
 assert.equal(wheelNext(field(.05,{dataset:{desktopWheelFineMinimum:'.001'}}),-1,{fine:true}).value,.051);
});
test('keyboard arrows dispatch one input/change on focused numeric fields and skip disabled/readonly or blank fields',()=>{
 const listeners=new Map(),events=[];
 const root={addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)};
 enableDesktopWheel(root);
 const input={...field(80),type:'number',matches:()=>true,dispatchEvent:e=>events.push(e.type)};
 const event={target:input,key:'ArrowUp',shiftKey:true,preventDefault(){this.prevented=true;}};
 listeners.get('keydown')(event);assert.equal(event.prevented,true);assert.equal(input.value,'80.1');assert.deepEqual(events,['numeric-step-start','input','change','numeric-step-end']);
 for(const target of [{...input,disabled:true},{...input,readOnly:true},{...input,valueAsNumber:NaN}]){
   const e={...event,target,prevented:false};listeners.get('keydown')(e);assert.equal(e.prevented,false);
 }
});

import {normalAdjustmentFloor} from '../numeric-field-format.js';
test('tiny geometry escapes immediately at a meaningful physical step; Shift retains a finer exact increment',()=>{
 const area=field(.00112,{min:'0',max:'15000',dataset:{desktopWheelFloor:String(normalAdjustmentFloor({unit:'cm2',key:'param:Ap1'}))}});
 assert.equal(wheelIncrement(area),1);
 assert.equal(wheelNext(area,-1).value,1);
 assert.equal(wheelNext(area,-1,{fine:true}).value,.10112);
 assert.equal(wheelNext(area,1).value,0);
 const factor=1/2.54**2,imperial=field(.00112*factor,{min:'0',max:String(15000*factor),dataset:{desktopWheelFloor:String(normalAdjustmentFloor({unit:'cm2',factor,key:'param:Ap1'}))}});
 assert.ok(Math.abs(wheelNext(imperial,-1).value/factor-1)<1e-12);
 const compliance=field(.00000112,{min:'0.000001',max:'.01',dataset:{desktopWheelFloor:String(normalAdjustmentFloor({unit:'m/N',key:'driver:Cms'}))}});
 assert.equal(wheelIncrement(compliance),1e-6);assert.equal(wheelNext(compliance,-1).value,.00000212);
 assert.equal(wheelNext(compliance,-1,{fine:true}).value,.00000122);
 const limited={...area,max:'.2'};assert.equal(wheelNext(limited,-1).value,.2);
});

import {dispatchNumericStep} from '../desktop-wheel.js';
import {bindNumericDisplayDraft,formatNumericField,numericAdjustmentActive,duringNumericAdjustment,setNumericFieldPrecision} from '../numeric-field-format.js';
class NumericInput extends EventTarget {
 constructor(v,{min='',max='',step='any',dataset={}}={}){super();this.type='number';this.tagName='INPUT';this.value=String(v);this.min=min;this.max=max;this.step=step;this.dataset=dataset;this.isConnected=true;this.validity={badInput:false,valid:true};}
 get valueAsNumber(){return this.value===''?NaN:Number(this.value);}
 checkValidity(){return this.validity.valid&&!this.validity.badInput;}
 closest(){return this;}
 matches(){return true;}
}
test('imperial geometry wheel steps and fine arrows format display, yet repeat from the exact value',()=>{
 const factor=1/30.48,initial=90.144*factor;
 const box=new NumericInput(initial,{min:'0',max:'20',dataset:{desktopWheelFloor:String(.1*factor)}});
 const draft=bindNumericDisplayDraft(box,{unit:'ft',key:'param:Lpt2',min:0,max:20});
 draft.paint();
 const original=draft.read();assert.equal(box.value,formatNumericField(original,{unit:'ft'}));
 let updates=0;box.addEventListener('change',()=>{updates++;assert.equal(numericAdjustmentActive(),true);});
 for(let i=0;i<8;i++){
   assert.equal(dispatchNumericStep(box,()=>wheelNext(box,-1,{base:.1})),true);
   assert.equal(box.value,formatNumericField(draft.read(),{unit:'ft'}));
 }
 for(let i=0;i<8;i++)dispatchNumericStep(box,()=>wheelNext(box,1,{base:.1}));
 assert.ok(Math.abs(draft.read()/factor-initial/factor)<1e-10);
 assert.equal(updates,16);
 dispatchNumericStep(box,()=>numericArrowNext(box,-1,{fine:true}));
 assert.equal(box.value,formatNumericField(draft.read(),{unit:'ft'}));
 assert.equal(numericAdjustmentActive(),false);
});
test('subtick/limit and blank or invalid fields do not commit accidental display values',()=>{
 const input=new NumericInput(2.95748031496063,{min:'0',max:'2.95748031496063'});
 const draft=bindNumericDisplayDraft(input,{unit:'ft',max:Number(input.max)});
 draft.paint();let edits=0;input.addEventListener('input',()=>edits++);
 const visible=input.value;
 const listeners=new Map();enableDesktopWheel({addEventListener:(k,v)=>listeners.set(k,v),removeEventListener(){}});
 const wheel=(delta)=>listeners.get('wheel')({target:input,deltaY:delta,deltaX:0,deltaMode:0,cancelable:true,preventDefault(){}});
 wheel(-30);assert.equal(input.value,visible);assert.equal(edits,0);
 wheel(-90);assert.equal(input.value,visible);assert.equal(edits,0);
 input.value='';wheel(-120);assert.equal(input.value,'');assert.equal(edits,0);
 input.value='-3';input.validity.valid=false;wheel(-120);assert.equal(input.value,'-3');assert.equal(edits,0);
});
test('Studio gain keeps exact legal 0.01-dB data even with one displayed decimal',()=>{
 setNumericFieldPrecision(1);
 try{
 const input=new NumericInput(3.18,{step:'.01',dataset:{desktopWheelPolicy:'rew-db'}});
 const draft=bindNumericDisplayDraft(input,{quantity:'gain',unit:'dB'});draft.paint();assert.equal(input.value,'3.2');
 dispatchNumericStep(input,()=>wheelNext(input,-1,{fine:true}));assert.equal(draft.read(),3.23);assert.equal(input.value,'3.2');
 dispatchNumericStep(input,()=>wheelNext(input,1,{fine:true}));assert.equal(draft.read(),3.18);
 draft.set(0);assert.equal(draft.read(),0);assert.equal(input.value,'0');
 assert.equal(duringNumericAdjustment(()=>numericAdjustmentActive()),true);assert.equal(numericAdjustmentActive(),false);
 }finally{setNumericFieldPrecision(2);}
});
