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
export function wheelNext(el,direction,{fine=false,base=increment(el)}={}) {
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
  const tick=fine && el.step==="any" ? Math.max(base/10,Number(el.dataset.desktopWheelFineMinimum)||0) : base;
  const next=clip(Number((current-direction*tick).toPrecision(14)),lower,upper);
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
    // Spring-centred ranges represent relative offsets, not physical values.
    // Wheel edits target the linked numeric field so the thumb stays centred.
    const relative=el.type==="range"&&el.dataset.relativeSlider==="true";
    const peer=el.type==="range" && (relative||event.shiftKey)
      ? el.closest(".editor-row")?.querySelector(relative?"input[type='number']":"input[type='number'][step='any']") : null;
    const target=peer&&!peer.disabled&&!peer.readOnly?peer:el;
    const step=wheelNext(target,delta>0?1:-1,{fine:event.shiftKey,base:increment(el)});
    // Consume wheel at the end of a control too, so a fast sweep cannot scroll the wizard underneath it.
    if(event.cancelable) event.preventDefault();
    const now=performance.now(), last=seen.get(el)||0;
    if(!step || (last && now-last<70)) return;
    seen.set(el,now);
    if('idx' in step) target.selectedIndex=step.idx;
    else target.value=String(step.value);
    target.dispatchEvent(new Event('input',{bubbles:true}));
    target.dispatchEvent(new Event('change',{bubbles:true}));
  };
  root.addEventListener('wheel',callback,{passive:false});
  return ()=>root.removeEventListener('wheel',callback);
}
