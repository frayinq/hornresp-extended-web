/** Consistent commits for bounded numeric text boxes. Never clamp while a
 * number is being typed, invent a missing bound, or turn blank/Auto into 0. */
const presentNumber=v=>v==null||String(v).trim()===''?null:Number.isFinite(Number(v))?Number(v):null;
export function nearestNumericBound(value,{min,max,step='any',base=null,sentinel=null}={}){
  if(!Number.isFinite(value))return value;
  const lo=presentNumber(min),hi=presentNumber(max);
  if(lo!==null&&hi!==null&&lo>hi)return value;
  let next=value;
  if(lo!==null&&next<lo)next=lo;
  if(hi!==null&&next>hi)next=hi;
  // Native K has one special negative state and non-negative corrections.
  if(String(sentinel)==='-1'&&next>-1&&next<0)next=next<-.5?-1:0;
  // Only snap an out-of-bound entry to the valid end of a discrete step grid.
  // Do not round arbitrary in-range decimal entries or other special values.
  const delta=presentNumber(step);
  if(next!==value&&delta!==null&&delta>0&&!(String(sentinel)==='-1'&&next===-1)){
    const origin=lo??presentNumber(base)??0;
    if(hi!==null&&next===hi)next=origin+Math.floor((hi-origin)/delta+1e-10)*delta;
    if(lo!==null&&next<lo)next=lo;
    if(hi!==null&&next>hi)next=hi;
    next=Number(next.toPrecision(14));
  }
  return next;
}
export function commitNumericElement(input,trigger='change'){
  if(!input?.matches?.('input[type=number]')||input.disabled||input.readOnly||input.dataset?.numericCommitManaged==='true'||input.validity?.badInput||input.value.trim()==='')return false;
  const value=input.valueAsNumber;
  const next=nearestNumericBound(value,{min:input.dataset?.desktopWheelMin??input.min,max:input.dataset?.desktopWheelMax??input.max,step:input.step,base:input.getAttribute?.('value'),sentinel:input.dataset?.desktopWheelNativeSentinel});
  if(!Number.isFinite(next)||next===value)return false;
  input.value=String(next);input.setCustomValidity?.('');
  // Let the field's own model/draft/validation pipeline receive the corrected
  // value. A bubbling change is needed for commit-on-change controls when
  // the commit was initiated from Enter or blur.
  input.dispatchEvent(new Event('input',{bubbles:true}));
  if(trigger!=='change'&&input.isConnected!==false)input.dispatchEvent(new Event('change',{bubbles:true}));
  return true;
}
const editable='textarea,select,input:not([type=button]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]):not([type=submit]):not([type=reset]),[contenteditable=true]';
function fieldIdentity(el){return el?.id||el?.dataset?.editorGeometryFocus||el?.dataset?.editorArrangementFocus||el?.dataset?.settingFocus||el?.dataset?.wizardFocus||null;}
export function enableNumericCommit(root=document){
  const events=['change','blur','keydown'];
  const commit=event=>{if(event.type==='keydown'&&event.key!=='Enter')return;commitNumericElement(event.target,event.type);};
  for(const name of events)root.addEventListener(name,commit,true);
  function clickAway(event){
    if(event.button!==0)return;
    const focused=root.activeElement,target=event.target;
    if(!focused?.matches?.(editable)||!target||focused===target||focused.contains?.(target)||target.closest?.('label')?.control===focused)return;
    const identity=fieldIdentity(focused);
    const finish=()=>{const active=root.activeElement;
      // A reactive render may replace the input with the same logical field.
      // Do not steal focus from whichever new field the person actually clicked.
      if(active===focused||(identity&&active?.matches?.(editable)&&fieldIdentity(active)===identity))active.blur?.();
    };
    const view=root.defaultView;
    if(view?.requestAnimationFrame)view.requestAnimationFrame(finish);else queueMicrotask(finish);
  }
  root.addEventListener('pointerdown',clickAway,true);
  return ()=>{for(const name of events)root.removeEventListener(name,commit,true);root.removeEventListener('pointerdown',clickAway,true);};
}
