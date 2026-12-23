/** Desktop mouse-wheel support. Do not change a field unless the pointer is on it. */
const driverSteps={Sd:1,Re:.1,Le:.1,Mmd:1,Bl:.1,Rms:.1,Fs:1,Qes:.01,Qms:.01,Qts:.01,Vas:1,Mms:1};
function increment(el){
  if(el.step!=='any' && Number(el.step)>0) return Number(el.step);
  const data=Number(el.dataset.desktopWheelStep);
  if(data>0) return data;
  const key=el.id.match(/^hr-driver-.*-([A-Za-z]+)$/)?.[1];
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
export function wheelIncrement(el){
  if(el.step!=="any")return increment(el);
  const magnitude=Math.abs(el.valueAsNumber);
  if(!Number.isFinite(magnitude)||magnitude===0)return increment(el);
  return Math.max(1e-12,10**(Math.floor(Math.log10(magnitude)+1e-12)-1));
}
export function accumulateWheel(previous,delta,deltaMode=0){
  const pixels=delta*(deltaMode===1?32:deltaMode===2?80:1);
  const total=previous+pixels,ticks=clip(Math.trunc(total/80),-8,8);
  return {ticks,remainder:Math.abs(total)>=720?0:total-ticks*80};
}
export function wheelNext(el,direction,{fine=false,base=wheelIncrement(el)}={}) {
  if(el.tagName==='SELECT'){
    for(let i=el.selectedIndex+direction; i>=0 && i<el.options.length; i+=direction){
      const op=el.options[i];
      if(!op.disabled && !op.parentElement?.disabled && !op.hidden) return {idx:i};
    }
    return null;
  }
  const current=el.valueAsNumber;
  if(!Number.isFinite(current)) return null;
  const min=el.dataset.desktopWheelMin ?? el.min, max=el.dataset.desktopWheelMax ?? el.max;
  const lower=min===''?-Infinity:Number(min);
  const upper=max===''?Infinity:Number(max);
  const tick=fine && el.step==="any" ? base/10 : base;
  let proposed=current-direction*tick;
  if(el.dataset.desktopWheelNativeSentinel==="-1"){
    if(current===-1&&direction<0)proposed=0;
    else if(current===-1)proposed=-1;
    else if(proposed<0)proposed=current===0?-1:0;
  }
  const next=clip(Number(proposed.toPrecision(14)),lower,upper);
  return Number.isFinite(next)&&next!==current?{value:next}:null;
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
    if(changed){
      target.dispatchEvent(new Event('input',{bubbles:true}));
      target.dispatchEvent(new Event('change',{bubbles:true}));
    }
  };
  root.addEventListener('wheel',callback,{passive:false});
  return ()=>root.removeEventListener('wheel',callback);
}
