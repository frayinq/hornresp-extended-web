import {test} from 'node:test';
import assert from 'node:assert/strict';
import {relativeSliderValue as value,fineSliderValue as fine,sliderPosition,sliderZeroStep,heldEdgeTick,heldEdgeIncrement,sliderLimitPosition,sliderRestPosition,sliderGesturePosition} from '../relative-slider.js';
test('spring-centred slider endpoints divide by three or triple the gesture baseline without rounding the endpoints',()=>{
  for(const start of [200,331,.125,7,-3,1234.56]){
    assert.equal(value(start,-1),Number((start/3).toPrecision(14)));
    assert.equal(value(start,1),Number((start*3).toPrecision(14)));
    assert.equal(value(start,0),start);
  }
  assert.equal(value(value(200,1),1),1800);
  assert.ok(Math.abs(value(value(200,-1),1)-200)<1e-10);
  assert.equal(value(200,.5),346);
  assert.equal(value(200,-.5),115);
});
test('physical bounds, integer and zero cases are handled without invalid values',()=>{
  assert.equal(value(150,1,{max:170}),170);
  assert.equal(value(10,-1,{min:7}),7);
  assert.equal(value(3,-1,{integer:true}),1);
  assert.equal(value(0,1,{min:0,zeroStep:.1}),.1);
  assert.equal(value(0,-1,{min:0,zeroStep:.1}),0);
  assert.equal(value(0,-1,{min:-10,zeroStep:1}),-1);
  assert.ok(Math.abs(value(.005,-1)-.005/3)<1e-14);
  assert.equal(value(10,.5,{imperial:true}),17.3);
});
test('live fine adjustment and pointer mapping preserve precision and clamp the ends',()=>{
  assert.equal(fine(200,1),200.1);
  assert.equal(fine(200,1,{fineStep:.01}),200.01);
  assert.equal(fine(.1,-2,{min:0}),0);
  assert.equal(sliderPosition(100,100,100),-1);
  assert.equal(sliderPosition(150,100,100),0);
  assert.equal(sliderPosition(200,100,100),1);
  assert.equal(sliderPosition(400,100,100),1);
});

test('a zero geometry slider starts at 50 cm, 100 cm² or 50 L even in imperial display',()=>{
  for(const [unit,factor,expected] of [["cm",1,50],["cm2",1,100],["L",1,50],["cm3",.001,50],["cm",1/2.54,50/2.54],["cm2",1/2.54**2,100/2.54**2],["L",1/28.316846592,50/28.316846592]]){
    const step=sliderZeroStep(unit,factor,.1);
    assert.ok(Math.abs(step-expected)<1e-12);
    const initial=value(0,1,{min:0,zeroStep:step});
    assert.ok(Math.abs(initial-expected)<1e-12);
    assert.equal(value(0,-1,{min:0,zeroStep:step}),0);
    assert.ok(Math.abs(value(initial,1)-3*expected)<1e-10);
  }
  assert.equal(value(0,1,{min:0,max:3,zeroStep:sliderZeroStep("cm")}),3);
  assert.equal(sliderZeroStep("",1,.01),.01);
});

test('edge holds add consistent deltas without snapping fractional values',()=>{
  let v=247.43;assert.equal(heldEdgeIncrement(v),10);
  v=heldEdgeTick(v,1);assert.equal(v,257.43);
  v=heldEdgeTick(v,1);assert.equal(v,267.43);
  assert.equal(heldEdgeTick(v,-1),257.43);
  assert.equal(heldEdgeIncrement(410),20);
  assert.equal(heldEdgeIncrement(.247),.01);
  assert.equal(heldEdgeTick(.247,-1),.237);
  assert.equal(heldEdgeTick(247.43,1,{max:250}),250);
  assert.equal(heldEdgeTick(10,-1,{min:9.8}),9.8);
  assert.equal(heldEdgeTick(0,-1,{min:0}),0);
  assert.equal(heldEdgeTick(2,1,{integer:true}),3);
});

test('thumb rests at a real bound and moves immediately inward on next drag',()=>{
  assert.equal(sliderLimitPosition(100,{min:0,max:100}),1);
  assert.equal(sliderLimitPosition(0,{min:0,max:100}),-1);
  assert.equal(sliderLimitPosition(42,{min:0,max:100}),0);
  assert.equal(sliderLimitPosition(42,{}),0);
  assert.deepEqual(sliderGesturePosition(1,-1),{visual:0,relative:-.5});
  assert.deepEqual(sliderGesturePosition(-1,1),{visual:0,relative:.5});
  assert.deepEqual(sliderGesturePosition(1,.5),{visual:1,relative:0});
  assert.deepEqual(sliderGesturePosition(0,.5),{visual:.5,relative:.5});
});

test('nearby physical bounds occupy the full half-track rather than clamping early',()=>{
  const min=0,max=2000/28.316846592,base=41.6,options={min,max,imperial:true};
  let previous=base;
  for(let i=1;i<100;i++){
    const v=value(base,i/100,options);
    assert.ok(v>=previous && v<max, 'no premature upper limit at '+i+'%');
    previous=v;
  }
  assert.equal(value(base,1,options),max);
  assert.ok(Math.abs(value(base,.5,options)-Math.sqrt(base*max))<.1);
  previous=10;
  for(let i=1;i<100;i++){
    const v=value(10,-i/100,{min:7,max:100});
    assert.ok(v<=previous && v>7,'no premature lower limit at '+i+'%');
    previous=v;
  }
  assert.equal(value(10,-1,{min:7,max:100}),7);
  assert.equal(value(0,.5,{min:0,max:3,zeroStep:50,imperial:true}),1.5);
  assert.ok(value(3,.99,{integer:true,min:0,max:5})<5);
  assert.equal(value(3,1,{integer:true,min:0,max:5}),5);
  assert.ok(value(5,-.99,{integer:true,min:3,max:10})>3);
  assert.equal(value(5,-1,{integer:true,min:3,max:10}),3);
});

test('resting thumb indicates remaining distance near either limit',()=>{
  const opts={min:0,max:2000/28.316846592,imperial:true};
  assert.equal(sliderRestPosition(20,opts),0);
  const rest=sliderRestPosition(41.6,opts);
  assert.ok(rest>.4&&rest<.6);
  assert.ok(sliderRestPosition(65,opts)>rest);
  assert.equal(sliderRestPosition(opts.max,opts),1);
  assert.equal(sliderRestPosition(30,{min:10,max:1000}),0);
  assert.ok(sliderRestPosition(11,{min:10,max:1000})<-.8);
  assert.equal(sliderRestPosition(10,{min:10,max:1000}),-1);
  assert.ok(sliderRestPosition(95,{min:90,max:100})>0);
  assert.equal(sliderRestPosition(100,{min:90,max:100}),1);
  assert.ok(sliderRestPosition(.001,{min:0,max:100,zeroStep:1})<-.8);
  assert.equal(value(.001,-1,{min:0,max:100,zeroStep:1}),0);
  const halfway=sliderGesturePosition(rest,(1-rest)*.5);
  assert.ok(value(41.6,halfway.relative,opts)<opts.max);
  assert.equal(value(41.6,sliderGesturePosition(rest,1-rest).relative,opts),opts.max);
});

import {normalAdjustmentFloor} from '../numeric-field-format.js';
test('tiny area slider immediately moves on a useful scale, keeps fine mode and respects physical bounds',()=>{
 const opts={min:0,max:15000,normalStep:normalAdjustmentFloor({unit:'cm2',key:'param:Ap1'}),zeroStep:sliderZeroStep('cm2')};
 assert.equal(value(.00112,1,opts),100);
 assert.ok(value(.00112,.01,opts)>1);
 assert.equal(fine(.00112,1,{...opts,fineStep:opts.normalStep/10}),.10112);
 assert.equal(heldEdgeIncrement(.00112,opts),1);
 assert.equal(heldEdgeTick(.00112,1,opts),1.00112);
 assert.equal(value(.00112,1,{...opts,max:2}),2);
 const factor=1/2.54**2,imperial={min:0,max:15000*factor,normalStep:normalAdjustmentFloor({unit:'cm2',factor}),zeroStep:sliderZeroStep('cm2',factor),imperial:true};
 assert.ok(Math.abs(value(.00112*factor,1,imperial)/factor-100)<1e-10);
 const cms={min:1e-6,max:.01,normalStep:normalAdjustmentFloor({unit:'m/N',key:'driver:Cms'}),zeroStep:sliderZeroStep('m/N',1,1e-6)};
 assert.ok(value(1.12e-6,1,cms)<=1e-5);
 assert.equal(heldEdgeIncrement(1.12e-6,cms),1e-6);
});
