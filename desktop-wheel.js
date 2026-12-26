const {duringNumericAdjustment}=await import(new URL("./numeric-field-format.js"+new URL(import.meta.url).search,import.meta.url));
/** Desktop mouse-wheel support. Do not change a field unless the pointer is on it. */
const driverSteps={Sd:1,Re:.1,Le:.1,Mmd:1,Bl:.1,Rms:.1,Fs:1,Qes:.01,Qms:.01,Qts:.01,Vas:1,Mms:1};
function increment(el){
  if(el.step!=='any' && Number(el.step)>0) return Number(el.step);
  const data=Number(el.dataset?.desktopWheelStep);
  if(data>0) return data;
  const key=String(el.id??'').match(/^hr-driver-.*-([A-Za-z]+)$/)?.[1];
  if(key==='Cms'){
    const suffix=el.labels?.[0]?.textContent||el.title||'';
    return suffix.includes('µm/N')||suffix.includes('um/N') ? 1 : suffix.includes('mm/N') ? .001 : .000001;
  }
  if(key && Object.hasOwn(driverSteps,key)) return driverSteps[key];
  return 1;
}
const clip=(v,a,b)=>Math.min(Math.max(v,a),b);
// One comparable step across orders of magnitude, frozen during a wheel gesture.
// Discrete controls retain their native step; zero uses the field's explicit seed.
export function rewNumericWheelStep(unit,value,fine=false){
  if(unit==='dB')return fine?.05:.5;
  if(unit==='smart')return fine?1:5;
  const hz=Math.abs(value),base=hz<200?1:hz<500?2:hz<1000?5:hz<2000?10:hz<5000?20:hz<10000?50:100;
  return fine?Math.max(1,base/10):base;
}
export function rewNumericArrowStep(unit,value,fine=false){
  return unit==='smart'?1:fine?rewNumericWheelStep(unit,value,true):5*rewNumericWheelStep(unit,value,false);
}
const fieldPolicy=el=>el.dataset?.desktopWheelPolicy;
export function wheelIncrement(el){
  const policy=fieldPolicy(el);
  if(['rew-hz','frequency','rew-db','db','smart'].includes(policy))return rewNumericWheelStep(policy==='rew-db'||policy==='db'?'dB':policy==='smart'?'smart':'Hz',el.valueAsNumber);
  if(el.step!=="any")return increment(el);
  const magnitude=Math.abs(el.valueAsNumber),floor=Number(el.dataset?.desktopWheelFloor)||0;
  if(!Number.isFinite(magnitude)||magnitude===0)return Math.max(floor,increment(el));
  return Math.max(floor,1e-12,10**(Math.floor(Math.log10(magnitude)+1e-12)-1));
}
export function accumulateWheel(previous,delta,deltaMode=0){
  const pixels=delta*(deltaMode===1?32:deltaMode===2?80:1);
  // One conventional notched mouse-wheel event is one logical step;
  // small trackpad deltas still accumulate. This is also the Studio rule.
  if(Math.abs(pixels)>=80)return {ticks:clip(Math.sign(pixels)*Math.max(1,Math.round(Math.abs(pixels)/120)),-8,8),remainder:0};
  const total=(previous&&Math.sign(previous)!==Math.sign(pixels)?0:previous)+pixels,ticks=clip(Math.trunc(total/80),-8,8);
  return {ticks,remainder:total-ticks*80};
}
const bound=(v,fallback)=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))?fallback:Number(v);
function stepGrid(el,value,direction){
  const policy=fieldPolicy(el),grid=el.dataset?.desktopWheelGrid;
  if(policy==='rew-hz'||policy==='smart'||grid==='hz-int')return {step:1,origin:0};
  if(grid==='hz-half')return {step:value<10||value===10&&direction>0?.5:1,origin:0};
  if(grid==='hz-half-only'&&(value<10||value===10&&direction>0))return {step:.5,origin:0};
  const step=el.step==='any'?0:Number(el.step);
  if(step>0)return {step,origin:bound(el.min,bound(el.getAttribute?.('value'),0))};
  return null;
}
function effectiveTick(el,base,fine,arrow){
  const policy=fieldPolicy(el);
  // Ripple and Preserve deliberately keep their existing 5/1 wheel and
  // one-unit keyboard arrows. Values are integer percentages.
  if(policy==='smart')return arrow?1:fine?1:5;
  if(policy==='rew-hz'||policy==='frequency'||policy==='rew-db'||policy==='db')return (fine?(policy==='rew-db'||policy==='db'?.05:policy==='rew-hz'?Math.max(1,base/10):base/10):base)*(arrow&&!fine?5:1);
  if(el.step!=='any')return base; // a discrete domain cannot be finer than its native legal step
  return Math.max(Number(el.dataset?.desktopWheelFineMinimum)||0,fine?base/10:base)*(arrow&&!fine?5:1);
}
function legalGridNext(current,proposed,grid,direction,lower,upper){
  const {step,origin}=grid,position=(current-origin)/step,delta=(proposed-origin)/step;
  const onGrid=Math.abs(position-Math.round(position))<=1e-8;
  let index=onGrid?Math.round(delta):direction<0?Math.ceil(position-1e-9):Math.floor(position+1e-9);
  if(Number.isFinite(lower))index=Math.max(index,Math.ceil((lower-origin)/step-1e-9));
  if(Number.isFinite(upper))index=Math.min(index,Math.floor((upper-origin)/step+1e-9));
  return origin+index*step;
}
export function wheelNext(el,direction,{fine=false,base=wheelIncrement(el),arrow=false}={}) {
  if(el.tagName==='SELECT'){
    for(let i=el.selectedIndex+direction;i>=0&&i<el.options.length;i+=direction){
      const op=el.options[i];if(!op.disabled&&!op.parentElement?.disabled&&!op.hidden)return {idx:i};
    }
    return null;
  }
  const current=el.valueAsNumber;
  if(!Number.isFinite(current)||!direction)return null;
  const lower=bound(el.dataset?.desktopWheelMin??el.min,-Infinity),upper=bound(el.dataset?.desktopWheelMax??el.max,Infinity);
  const grid=stepGrid(el,current,direction);
  const tick=Math.max(grid?.step??0,effectiveTick(el,base,fine,arrow));
  if(!(tick>0)||lower>upper)return null;
  let proposed=current-direction*tick;
  const floor=Number(el.dataset?.desktopWheelFloor)||0;
  // An ordinary first step must escape the microscopic zone at a clean,
  // useful physical magnitude. Fine movement still starts at the exact value.
  if(!fine&&!fieldPolicy(el)&&el.step==='any'&&floor>0&&Math.abs(current)<floor){
    proposed=direction<0?(current>=0?floor:0):(current<=0?-floor:0);
  }
  if(el.dataset?.desktopWheelNativeSentinel==="-1"){
    if(current===-1&&direction<0)proposed=0;
    else if(current===-1)proposed=-1;
    else if(proposed<0)proposed=current===0?-1:0;
  }else if(grid){
    proposed=legalGridNext(current,proposed,grid,direction,lower,upper);
    // Crossing above 10 Hz must also obey the whole-Hz axis grid.
    if(el.dataset?.desktopWheelGrid==='hz-half'&&proposed>=10)proposed=direction<0?Math.ceil(proposed):Math.floor(proposed);
  }
  let next=clip(Number(proposed.toPrecision(14)),lower,upper);
  if(fieldPolicy(el)==='rew-db')next=Number(next.toFixed(2));
  // Never turn blank optional values into zero, nor report a no-op.
  return Number.isFinite(next)&&next!==current?{value:next}:null;
}
export function numericArrowNext(el,direction,{fine=false}={}){return wheelNext(el,direction,{fine,arrow:true});}
// Deliver the exact adjusted number to the existing model handlers before
// returning to the field's display policy. Even a no-op/sub-tick gesture must
// end the reveal phase, otherwise raw precision is left on screen.
function numericAdjustment(target,run){
  if(target.type!=='number')return run();
  if(target.disabled||target.readOnly||(target.validity?.badInput||target.validity?.valid===false)||!Number.isFinite(target.valueAsNumber))return false;
  return duringNumericAdjustment(()=>{
    const before=target.value;
    target.dispatchEvent(new Event('numeric-step-start'));
    const revealed=target.value!==before;
    let changed=false;
    try{changed=run();return changed;}
    finally{if((changed||revealed)&&target.isConnected!==false)target.dispatchEvent(new CustomEvent('numeric-step-end',{detail:{changed,revealed}}));}
  });
}
function sendStepEvents(target){
  target.dispatchEvent(new Event('input',{bubbles:true}));
  if(target.isConnected!==false)target.dispatchEvent(new Event('change',{bubbles:true}));
}
export function dispatchNumericStep(target,step){
  return numericAdjustment(target,()=>{
    const next=typeof step==='function'?step():step;
    if(!next)return false;
    if('idx' in next)target.selectedIndex=next.idx;else target.value=String(next.value);
    sendStepEvents(target);return true;
  });
}
export function enableDesktopWheel(root=document) {
  const seen=new WeakMap();
  const callback=(event)=>{
    const el=event.target?.closest?.("select:not([multiple]), input[type='number'], input[type='range']");
    if(!el||el.tagName==='SELECT'&&el.size>1||el.disabled||el.readOnly||event.ctrlKey||event.metaKey||event.altKey) return;
    const horizontal=Math.abs(event.deltaX)>Math.abs(event.deltaY);
    const delta=horizontal && event.shiftKey ? event.deltaX : event.deltaY;
    if(!delta || (horizontal&&!event.shiftKey))return;
    const peer=el.type==="range"&&el.dataset.relativeSlider==="true"
      ? el.closest(".editor-row")?.querySelector("input[type='number']") : null;
    const target=peer&&!peer.disabled&&!peer.readOnly?peer:el;
    if(event.cancelable)event.preventDefault();
    // Do not throw away touchpad deltas or fast wheel events. Freeze the step
    // until a pause/modifier change; slider and text box share the same target.
    numericAdjustment(target,()=>{
    const now=performance.now(),fine=event.shiftKey;
    let gesture=seen.get(target);
    if(!gesture||now-gesture.time>350||gesture.fine!==fine)gesture={base:wheelIncrement(target),remainder:0,fine,time:now};
    if(gesture.remainder&&Math.sign(gesture.remainder)!==Math.sign(delta))gesture.remainder=0;
    const {ticks,remainder}=accumulateWheel(gesture.remainder,delta,event.deltaMode);
    gesture.time=now;gesture.remainder=remainder;seen.set(target,gesture);
    let changed=false;
    for(let i=0;i<Math.abs(ticks);i++){
      const step=wheelNext(target,Math.sign(ticks),{fine,base:gesture.base});
      if(!step)break;
      if('idx' in step)target.selectedIndex=step.idx;
      else target.value=String(step.value);
      changed=true;
    }
    if(changed)sendStepEvents(target);
    return changed;
    });
  };
  function keyboard(event){
    if(event.defaultPrevented||!['ArrowUp','ArrowDown'].includes(event.key)||event.ctrlKey||event.metaKey||event.altKey)return;
    const input=event.target;
    if(!input?.matches?.('input[type=number]')||input.disabled||input.readOnly||input.validity?.badInput||!Number.isFinite(input.valueAsNumber))return;
    event.preventDefault();
    dispatchNumericStep(input,()=>numericArrowNext(input,event.key==='ArrowUp'?-1:1,{fine:event.shiftKey}));
  }
  root.addEventListener('wheel',callback,{passive:false});root.addEventListener('keydown',keyboard);
  return ()=>{root.removeEventListener('wheel',callback);root.removeEventListener('keydown',keyboard);};
}
