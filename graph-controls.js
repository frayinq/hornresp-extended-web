const {bindDetailsMenu}=await import(new URL("./menu-surface.js"+new URL(import.meta.url).search,import.meta.url));
const {quantityRule,graphPrecision,graphRule,graphAxisAnchor,clampGraphAxis,anchoredAxisBounds,GRAPH_STANDARD}=await import(new URL("./graph-standard.js"+new URL(import.meta.url).search,import.meta.url));
/** Shared graph control primitives. View-specific data and display state
 * remain with each graph; interaction ergonomics stay consistent. */
const el=(doc,tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
export function createPlotMenu(doc,label,onAxes){
 const menu=el(doc,'details','hr-plot-menu hr-format-panel-options'),trigger=el(doc,'summary','hr-plot-menu-trigger','⋯'),options=el(doc,'div','hr-plot-menu-body'),axisButton=el(doc,'button','hr-plot-menu-axes hr-menu-item','Edit axes'),menuTraces=el(doc,'div','hr-plot-menu-curves');
 trigger.setAttribute('aria-label','Options for '+label);axisButton.type='button';axisButton.title='Y axis or shared frequency range';
 options.append(axisButton);menu.append(trigger,options);
 const imageOptions=el(doc,'div','hr-plot-image-options');
 for(const resolution of ['1080p','4K']){const button=el(doc,'button','hr-menu-item','Download PNG ('+resolution+')');button.type='button';button.disabled=true;button.dataset.graphImageResolution=resolution;imageOptions.append(button);}
 options.append(imageOptions);
 bindDetailsMenu(menu,trigger,options);
 axisButton.addEventListener('click',()=>{menu.open=false;trigger.focus();onAxes?.(trigger);});
 return {menu,trigger,options,axisButton,menuTraces,imageOptions};
}
export function createTraceMenuRow(doc,label,on,change){
 const row=el(doc,'label','hr-plot-menu-curve'),check=el(doc,'input');
 check.type='checkbox';check.checked=on;row.append(check,el(doc,'span','',label));check.addEventListener('change',()=>change(check.checked,check));
 // Activate the entire row without letting a text click briefly take focus
 // outside the details menu before the native label activation is delivered.
 row.addEventListener('pointerdown',event=>{if(event.target!==check)event.preventDefault();});
 row.addEventListener('click',event=>{
   if(event.target===check||check.disabled)return;
   event.preventDefault();check.focus({preventScroll:true});check.click();
 });
 return {row,check};
}
export function createTraceToggle(doc,{id,label,compactLabel=null,on,color,paletteIndex,dashed=false,dotted=false,checkbox=false,disabledReason=null,onToggle,onHighlight}){
 const button=el(doc,checkbox?'label':'button','hr-trace-toggle'+(checkbox?' hr-trace-checkbox':''));
 if(!checkbox)button.type='button';button.dataset.traceId=id;
 const check=checkbox?el(doc,'input','hr-trace-check'):null;if(check){check.type='checkbox';check.setAttribute('aria-label',label);button.append(check);}
 const swatch=el(doc,'span','hr-trace-swatch');swatch.style.color=color;if(paletteIndex!=null)swatch.setAttribute('data-trace-color',paletteIndex);else if(checkbox)swatch.style.setProperty('border-top-color',color,'important');
 swatch.classList.toggle('hr-dashed',dashed);swatch.classList.toggle('hr-dotted',dotted);swatch.setAttribute('aria-hidden','true');
 const name=el(doc,'span','hr-trace-label',compactLabel?undefined:label),valueNode=el(doc,'output','hr-trace-value');valueNode.setAttribute('aria-live','off');
 if(compactLabel){
   button.dataset.compactTraceLabel='true';
   name.append(el(doc,'span','hr-trace-label-full',label),el(doc,'span','hr-trace-label-compact',compactLabel));
   name.querySelector('.hr-trace-label-compact').setAttribute('aria-hidden','true');
 }
 if(checkbox){name.style.setProperty('--hr-check-trace-color',color);if(paletteIndex!=null)name.setAttribute('data-trace-color',paletteIndex);button.append(name,valueNode);}
 else{const close=el(doc,'span','hr-trace-close');close.setAttribute('aria-hidden','true');button.append(swatch,name,valueNode,close);}
 function set(on){if(disabledReason)on=false;const hint=disabledReason??(compactLabel?label:null);if(hint)button.title=hint;else button.removeAttribute('title');if(check){check.checked=on;button.dataset.traceVisible=String(on);}else button.setAttribute('aria-pressed',String(on));if(!on)valueNode.textContent='';}
 set(on);
 if(disabledReason){button.dataset.traceUnavailable='true';if(check){check.disabled=true;check.setAttribute('aria-label',label+': '+disabledReason);}else button.disabled=true;button.append(el(doc,'span','hr-trace-zero-badge','0'));}
 button.addEventListener('pointerenter',()=>{if(!disabledReason)onHighlight?.(id);});button.addEventListener('pointerleave',()=>onHighlight?.(null));
 const focus=check??button;focus.addEventListener('focus',()=>{if(focus.matches(':focus-visible'))onHighlight?.(id);});focus.addEventListener('blur',()=>onHighlight?.(null));
 if(check)check.addEventListener('change',()=>{if(!disabledReason)onToggle?.(check.checked);});else button.addEventListener('click',()=>onToggle?.(button.getAttribute('aria-pressed')!=='true'));
 return {button,valueNode,set,focus};
}
/** Stable readout width is decided from data during redraw, never during
 * cursor motion. Include each sign/decade so changing SI prefixes fit. */
export function traceReadoutSlot(values,format,summary){
 const samples=new Map();
 for(const n of values){if(!Number.isFinite(n))continue;const key=n===0?'0':Math.sign(n)+':'+Math.floor(Math.log10(Math.abs(n)));const old=samples.get(key);if(old===undefined||Math.abs(n)>Math.abs(old))samples.set(key,n);}
 const lengths=[...samples.values(),summary].filter(Number.isFinite).map(n=>String(format(n)).length);
 return Math.max(7,...lengths)+1;
}
/** Size equal legend lanes to the actual text/value widths, reserving some
 * breathing room. The CSS limits density to at most four items per row. */
export function layoutTraceLegend(legend,{reserveHidden=false}={}){
 if(!legend?.isConnected)return;
 const doc=legend.ownerDocument,ctx=doc.createElement('canvas').getContext('2d'),win=doc.defaultView;
 if(!ctx||!win)return;
 const style=e=>win.getComputedStyle(e),px=s=>Number.parseFloat(s)||0;
 function measure(text,e){const c=style(e);ctx.font=c.font||[c.fontWeight,c.fontSize,c.fontFamily].join(' ');return ctx.measureText(text??'').width;}
 let width=100;
 for(const row of legend.querySelectorAll('.hr-trace-checkbox:not([hidden])')){
   const label=row.querySelector('.hr-trace-label'),output=row.querySelector('.hr-trace-value'),check=row.querySelector('input[type=checkbox]'),cs=style(row);
   if(!label)continue;
   const compact=row.querySelector('.hr-trace-label-compact');
   const nameWidth=measure(compact?compact.textContent:label.textContent,label);
   const visible=reserveHidden||row.dataset.traceVisible!=='false';
   const fixed=output?Number.parseFloat(output.style.getPropertyValue('--hr-trace-slot')):0;
   const valueWidth=visible&&output?Number.isFinite(fixed)?fixed*measure('0',output):measure(output.textContent,output):0;
   const checkboxWidth=check?.getBoundingClientRect().width||14,zeroBadge=row.querySelector('.hr-trace-zero-badge');
   const badge=zeroBadge?measure(zeroBadge.textContent,zeroBadge)+4:0;
   width=Math.max(width,nameWidth+valueWidth+checkboxWidth+badge+px(cs.columnGap)*(visible?2:1)+px(cs.paddingLeft)+px(cs.paddingRight)+4);
 }
 const lane=Math.ceil(width)+'px';
 if(legend.style.getPropertyValue('--hr-legend-lane')!==lane)legend.style.setProperty('--hr-legend-lane',lane);
}
/** Zoom about the pointer, preserving its relative position on the axis.
 * A log range operates in logarithmic coordinates; linear axes remain linear.
 * Shift rather than squash when hitting a permitted boundary. */
export function zoomAxisRange(lo,hi,anchor,factor,{logarithmic=false,min=-Infinity,max=Infinity}={}){
  if(![lo,hi,anchor,factor].every(Number.isFinite)||hi<=lo||factor<=0||(logarithmic&&(lo<=0||anchor<=0)))return null;
  const encode=x=>logarithmic?Math.log(x):x,decode=x=>logarithmic?Math.exp(x):x;
  const low=encode(lo),high=encode(hi);
  const boundLow=logarithmic&&!(min>0)?-Infinity:encode(min);
  const boundHigh=logarithmic&&!(max>0)?Infinity:encode(max);
  const pivot=Math.max(low,Math.min(high,encode(anchor)));
  let span=(high-low)*factor;
  const floor=logarithmic?.005:Math.max(Math.abs(pivot)*1e-10,1e-9);
  span=Math.max(floor,Math.min(span,boundHigh-boundLow));
  if(!Number.isFinite(span)||span<=0)return null;
  const fraction=(pivot-low)/(high-low);
  let a=pivot-span*fraction,b=a+span;
  if(a<boundLow){a=boundLow;b=a+span;}
  if(b>boundHigh){b=boundHigh;a=b-span;}
  const result={min:Math.max(min,decode(a)),max:Math.min(max,decode(b))};
  return Number.isFinite(result.min)&&Number.isFinite(result.max)&&result.min<result.max?result:null;
}
/** Exactly five linear Y ticks; the labels are calculated from actual bounds. */
export function fixedVerticalTicks(low,high){
 if(!Number.isFinite(low)||!Number.isFinite(high)||high<=low)return [];
 return GRAPH_STANDARD.verticalTicks.positions.map((q,i)=>i===0?low:i===GRAPH_STANDARD.verticalTicks.positions.length-1?high:q===.5&&(low===-high)?0:low+(high-low)*q);
}
/** Choose a conventional 1–2–2.5–5 step close to the desired density.
 * Automatic ranges may be rounded outwards; manual endpoints never move. */
export function standardVerticalStep(low,high,targetTicks=5){
 const span=high-low;
 if(!Number.isFinite(span)||!(span>0))return null;
 const target=span/Math.max(4,Math.min(5,targetTicks)), exponent=Math.floor(Math.log10(target)), base=10**exponent;
 if(!(base>0)||!Number.isFinite(base))return null;
 return [1,2,2.5,5,10].map(n=>n*base).filter(Number.isFinite)
  .reduce((best,step)=>Math.abs(Math.log(step/target))<Math.abs(Math.log(best/target))?step:best,base);
}
/** Grid lines remain at clean multiples rather than arbitrary quarters of
 * the range. Exact manual bounds continue to define the plotted rectangle. */
export function standardVerticalTicks(low,high,targetTicks=5,step=standardVerticalStep(low,high,targetTicks)){
 if(!Number.isFinite(low)||!Number.isFinite(high)||high<=low)return [];
 if(!(step>0)||!Number.isFinite(step))return fixedVerticalTicks(low,high);
 const first=Math.ceil(low/step-1e-10),last=Math.floor(high/step+1e-10);
 if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||last-first>100)return fixedVerticalTicks(low,high);
 const ticks=[];
 for(let i=first;i<=last;i++){
  const value=i===0?0:Number((i*step).toPrecision(15));
  // Preserve an exact boundary against harmless binary floating-point noise.
  const tick=Math.abs(value-low)<=step*1e-9?low:Math.abs(value-high)<=step*1e-9?high:value;
  if(tick>=low&&tick<=high&&!ticks.includes(tick))ticks.push(tick);
 }
 return ticks.length>=2?ticks:fixedVerticalTicks(low,high);
}
export const verticalTickStep=(ticks,low,high)=>ticks.length>1?ticks[1]-ticks[0]:(high-low)/4;

export function formatVerticalTick(value,step,{sign=false}={}){
 if(!Number.isFinite(value))return '—';if(value===0)return '0';
 const abs=Math.abs(value),leader=value<0?'-':sign?'+':'';
 let exp=0;if(abs>=1000||abs<1e-4)exp=Math.max(-12,Math.min(12,3*Math.floor(Math.log10(abs)/3)));
 const scaled=abs/10**exp,scaledStep=Math.abs(step)/10**exp;
 const stepDecimals=scaledStep>0?Array.from({length:7},(_,i)=>i).find(i=>Math.abs(scaledStep-Number(scaledStep.toFixed(i)))<=Math.max(1e-12,scaledStep*1e-10))??0:0;
 const maxDigits=Math.max(0,Math.min(12,Math.max(stepDecimals,2-Math.floor(Math.log10(scaled)),scaledStep>0?1-Math.floor(Math.log10(scaledStep)):0)));
 return leader+scaled.toLocaleString('en-GB',{useGrouping:false,maximumFractionDigits:maxDigits})+prefixes[exp];
}
export function centeredAutomaticAxis(panel,unit,axis,targetTicks=5){
 const anchor=graphAxisAnchor(panel,unit),locked=anchoredAxisBounds(panel,unit,axis.low,axis.high);
 // The SPL window is a distinct 50 dB contract, with 5 dB grid lines.
 if((panel==='power'||panel==='maximum-spl')&&unit==='dB')return {...axis,ticks:standardVerticalTicks(axis.low,axis.high,targetTicks,5)};
 // A group-delay spike must remain visible even if it exactly hits a
 // preferred bound. One extra clean interval leaves the peak uncut.
 if(panel==='group-delay'&&unit==='ms'){
  const extent=Math.max(Math.abs(axis.low),Math.abs(axis.high),1e-12);
  const step=standardVerticalStep(-extent,extent,targetTicks);
  if(step){
   let high=Number((Math.ceil(extent/step-1e-10)*step).toPrecision(15));
   if(high<=extent+step*1e-10)high=Number((high+step).toPrecision(15));
   return {low:-high,high,ticks:standardVerticalTicks(-high,high,targetTicks,step)};
  }
 }
 if(!locked||anchor==='free')return {...axis,ticks:standardVerticalTicks(axis.low,axis.high,targetTicks)};
 const extent=locked.max,bound=quantityRule(panel,unit).bounds;
 const cap=bound?Math.min(Math.abs(bound.min),Math.abs(bound.max)):Infinity;
 const isClean=GRAPH_STANDARD.wheel.preferred.some(n=>Math.abs(extent/(10**Math.floor(Math.log10(extent)))-n)<1e-10);
 const rounded=Math.min(cap,isClean?extent:nextCleanAxisValue(extent,1,{min:0,max:cap})??extent);
 // A wrapped phase axis already has meaningful quarter-turn ticks.
 if(unit==='°')return {low:-rounded,high:rounded,ticks:fixedVerticalTicks(-rounded,rounded)};
 const step=standardVerticalStep(anchor==='center'?-rounded:0,rounded,targetTicks);
 const high=step?Math.min(cap,Number((Math.ceil(rounded/step-1e-10)*step).toPrecision(15))):rounded,
  low=anchor==='center'?-high:0;
 return {low,high,ticks:standardVerticalTicks(low,high,targetTicks,step)};
}

/** Preferred numeric bounds. Step in a fixed 1-2-5-style ladder, not by
 * wheel event magnitude. Fractional infrasonic endpoints retain 0.5 Hz steps. */
export function nextCleanAxisValue(value,direction,{sub10=false,min=0,max=Infinity,wholeHz=false}={}){
 if(!(value>0)||!Number.isFinite(value)||!direction)return null;
 const dir=Math.sign(direction),epsilon=Math.abs(value)*1e-11;
 let candidate;
 if(sub10&&(value<10||value===10&&dir<0)){
   candidate=dir>0?(Math.floor(value*2+1e-10)+1)/2:(Math.ceil(value*2-1e-10)-1)/2;
 }else{
   const exponent=Math.floor(Math.log10(value));
   const sequence=[];
   for(let power=exponent-1;power<=exponent+1;power++)for(const n of GRAPH_STANDARD.wheel.preferred)sequence.push(Number((n*10**power).toPrecision(12)));
   const allowed=wholeHz?sequence.filter(v=>v<10&&sub10?Number.isInteger(v*2):Number.isInteger(v)):sequence;
   candidate=dir>0?allowed.find(v=>v>value+epsilon):allowed.findLast(v=>v<value-epsilon);
 }
 if(!Number.isFinite(candidate))return null;
 candidate=Math.max(min,Math.min(max,candidate));
 return candidate>0&&Math.abs(candidate-value)>epsilon?candidate:null;
}
export function steppedAxisRange(range,direction,{kind='x',panel='',unit='',lower=false,min=1,max=40000,halfHzBelowTen=false,measuredGrid=false}={}){
 const {min:lo,max:hi}=range??{};
 if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi<=lo||!direction)return null;
 const dir=Math.sign(direction);
 if(kind==='x'){
   if(lower){
     const value=nextCleanAxisValue(lo,-dir,{min,max:hi,sub10:halfHzBelowTen,wholeHz:measuredGrid});
     return value!==null&&value<hi?{min:value,max:hi}:null;
   }
   const value=nextCleanAxisValue(hi,dir,{min:lo,max,sub10:halfHzBelowTen,wholeHz:measuredGrid});
   return value!==null&&value>lo?{min:lo,max:value}:null;
 }
 const anchor=graphAxisAnchor(panel,unit);
 if(anchor==='zero'&&hi>0){
   const value=nextCleanAxisValue(hi,dir,{min:1e-12,max:1e15});
   return value!==null?{min:0,max:value}:null;
 }
 if(anchor==='center'){
   const extent=Math.max(Math.abs(lo),Math.abs(hi)),bound=quantityRule(panel,unit).bounds;
   const value=nextCleanAxisValue(extent,dir,{min:1e-12,max:bound?Math.min(Math.abs(bound.min),Math.abs(bound.max)):1e15});
   return value!==null?clampGraphAxis(panel,unit,-value,value):null;
 }
 const width=hi-lo,value=nextCleanAxisValue(width,dir,{min:1e-12,max:1e15});
 if(value===null)return null;const center=(lo+hi)/2;
 return {min:center-value/2,max:center+value/2};
}
/** Wheel magnitude only determines whether a physical detent occurred; steps
 * are one at a time. History remembers custom endpoints and reverses exactly. */
export function createAxisWheelController(){
 const history=new Map(),pending=new Map(),same=(a,b)=>a?.min===b?.min&&a?.max===b?.max;
 return {
  direction(key,event){
   const delta=event.deltaY||(event.shiftKey?event.deltaX:0);if(!Number.isFinite(delta)||!delta)return 0;
   const dir=Math.sign(delta);
   if(event.deltaMode||Math.abs(delta)>=GRAPH_STANDARD.wheel.trackpadThresholdPx){pending.delete(key);return dir;}
   const prior=pending.get(key),now=Number.isFinite(event.timeStamp)?event.timeStamp:Date.now();
   const value=(prior?.dir===dir&&now-prior.time<220?prior.value:0)+Math.abs(delta);
   if(value<GRAPH_STANDARD.wheel.trackpadThresholdPx){pending.set(key,{dir,value,time:now});return 0;}
   pending.delete(key);return dir;
  },
  step(key,current,direction,options){
   if(!direction)return null;if(options?.kind==='y')current=anchoredAxisBounds(options.panel,options.unit,current.min,current.max)??current;let state=history.get(key);
   if(!state||!same(state.positions.get(state.index),current)){state={positions:new Map([[0,{...current}]]),index:0};history.set(key,state);}
   const nextIndex=state.index+Math.sign(direction);
   let next=state.positions.get(nextIndex);
   if(!next){next=steppedAxisRange(current,direction,options);if(!next||same(next,current))return null;state.positions.set(nextIndex,next);}
   state.index=nextIndex;
   while(state.positions.size>GRAPH_STANDARD.wheel.historyLimit){const keys=[...state.positions.keys()];const remove=Math.abs(keys[0]-state.index)>Math.abs(keys.at(-1)-state.index)?keys[0]:keys.at(-1);state.positions.delete(remove);}
   return {...next};
  },
  clear(){history.clear();pending.clear();}
 };
}

export function axisZoomHit(point,bounds){
  if(!bounds||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return null;
  const {l,t,innerW,innerH,w,h}=bounds;
  if(point.y>=t+innerH&&point.y<=h&&point.x>=l&&point.x<=l+innerW)return 'x';
  if(point.x>=0&&point.x<l&&point.y>=0&&point.y<=t+innerH)return 'y';
  if(bounds.percentAxis&&point.x>l+innerW&&point.x<=w&&point.y>=0&&point.y<=t+innerH)return 'percent';
  return null;
}


/** Intersect a requested view with actual calculated data, snapping the
 * infrasonic display endpoints inward to half-hertz increments. */
export function calculatedFrequencyDomain(points,min,max){
 const valid=n=>Number.isFinite(n)&&n>0,first=points.find(valid),last=points.findLast(valid);
 if(!valid(first)||!valid(last))return null;
 let lo=Math.max(first,min??first),hi=Math.min(last,max??last);
 if(lo<10)lo=Math.ceil(lo*2-1e-10)/2;
 if(hi<10)hi=Math.floor(hi*2+1e-10)/2;
 return hi>lo?{lo,hi}:null;
}

const PREFIXABLE=Object.freeze({'W':{base:'W',factor:1},'Ω':{base:'Ω',factor:1},'m/s':{base:'m/s',factor:1},'mm':{base:'m',factor:1e-3},'ms':{base:'s',factor:1e-3},'Pa·s/m³':{base:'Pa·s/m³',factor:1}});
const prefixes={[-12]:'p',[-9]:'n',[-6]:'µ',[-3]:'m',0:'',3:'k',6:'M',9:'G',12:'T'};
export function compactAxisNumber(value,{sign=false}={}){
 if(!Number.isFinite(value))return '—';
 if(value===0)return '0';
 const a=Math.abs(value),leading=value<0?'-':sign?'+':'';
 if(a>=1000||a<1e-4){const exp=Math.max(-12,Math.min(12,3*Math.floor(Math.log10(a)/3)));return leading+Number((a/10**exp).toPrecision(2)).toLocaleString('en-GB',{useGrouping:false,maximumFractionDigits:12})+prefixes[exp];}
 return leading+a.toLocaleString('en-GB',{minimumSignificantDigits:2,maximumSignificantDigits:2});
}
/** Shared standard formatter for all visible graph values. */
export function formatStandardGraphValue(value,unit,{panel='',mode='engineering',precision={},range=null}={}){
 if(!Number.isFinite(value))return GRAPH_STANDARD.precision.missing;
 const rule=quantityRule(panel,unit),label=unit==='deg'?'°':unit,abs=Math.abs(value);
 const format=(n,d)=>n.toLocaleString('en-GB',{useGrouping:false,maximumFractionDigits:Math.min(12,d),minimumFractionDigits:0});
 const sign=value<0?'-':rule.positiveSign&&value>0?'+':'';
 const span=range&&Number.isFinite(range.high-range.low)?range.high-range.low:null;
 let digits=graphPrecision(precision,panel,unit);
 let threshold=rule.floor||0;
 if(span>0){const step=10**Math.floor(Math.log10(span/GRAPH_STANDARD.precision.zoomDivisor));digits=Math.min(12,Math.max(digits,-Math.floor(Math.log10(step))));if(threshold)threshold=Math.min(threshold,step);}
 const prefix=PREFIXABLE[unit];
 const explicit=precision?.graphs?.[panel]?.[panel==='rew-transfer'&&unit==='dB'?'relative-dB':unit]??precision?.global?.[panel==='rew-transfer'&&unit==='dB'?'relative-dB':unit];
 if(!threshold&&!prefix&&unit!=='dB'&&unit!=='°'&&unit!=='deg')threshold=10**-digits;
 const render=(n,leadingSign)=>{
   let v=n,u=label,d=digits;
   if(mode==='engineering'&&prefix&&(n>=1000||n<1)){
     const b=n*prefix.factor,exp=Math.max(-12,Math.min(12,3*Math.floor(Math.log10(b)/3)));
     v=b/10**exp;u=prefixes[exp]+prefix.base;d=explicit===undefined?Math.max(0,GRAPH_STANDARD.precision.engineeringSignificantDigits-1-Math.floor(Math.log10(v))):Math.min(12,Math.max(explicit,-Math.floor(Math.log10(v))+1));
   }else if(n>0)d=Math.min(12,Math.max(d,-Math.floor(Math.log10(n))));
   return leadingSign+format(v,d)+(u?' '+u:'');
 };
 if(abs===0)return '0'+(label?' '+label:'');
 if(threshold&&abs<threshold)return render(threshold,value<0?'>-':'<');
 if(abs<1e-12&&!(mode==='engineering'&&prefix))return render(1e-12,value<0?'>-':'<');
 if(mode==='engineering'&&prefix&&abs*prefix.factor<1e-12)return (value<0?'>-':'<')+'1 p'+prefix.base;
 return render(abs,sign);
}
export const formatGraphValue=(value,unit,mode='engineering')=>formatStandardGraphValue(value,unit,{mode});
export function zoomStandardVertical(lo,hi,anchor,factor,panel,unit){
 const kind=graphAxisAnchor(panel,unit);
 if(![lo,hi,anchor,factor].every(Number.isFinite)||hi<=lo||factor<=0)return null;
 if(kind==='zero'){const max=Math.max(1e-12,hi,(hi-lo))*factor;return {min:0,max:Math.max(1e-12,max)};}
 if(kind==='center'){const max=Math.max(1e-12,Math.abs(lo),Math.abs(hi))*factor;return clampGraphAxis(panel,unit,-Math.max(1e-12,max),Math.max(1e-12,max));}
 return zoomAxisRange(lo,hi,anchor,factor);
}

/** Mean displayed curve value weighted equally per octave. Missing segments
 * contribute no weight. Wrapped phase uses a circular mean. */
export function frequencyBandMean(frequencies,values,start=0,end=frequencies.length-1,{circular=false}={}){
  let weight=0,sum=0,cos=0,sin=0;
  const angle=v=>v*Math.PI/180;
  const add=(a,b,w)=>{
    weight+=w;
    if(circular){cos+=(Math.cos(angle(a))+Math.cos(angle(b)))*w/2;sin+=(Math.sin(angle(a))+Math.sin(angle(b)))*w/2;}
    else sum+=(a+b)*w/2;
  };
  const valid=[];for(let i=Math.max(0,start);i<=Math.min(end,frequencies.length-1);i++){
    const f=frequencies[i],v=values?.[i];if(!Number.isFinite(v)||!Number.isFinite(f)||f<=0)continue;valid.push(v);
    const prior=frequencies[i-1],a=values?.[i-1];
    if(i>start&&prior>0&&f>prior&&Number.isFinite(a))add(a,v,Math.log(f/prior));
  }
  if(weight===0){if(!valid.length)return null;for(const x of valid)add(x,x,1);}
  if(circular)return Math.hypot(cos,sin)<1e-9*weight?null:Math.atan2(sin,cos)*180/Math.PI;
  return sum/weight;
}

/** Offline statistics are a display policy, not a signal-spectrum estimate.
 * Each valid logarithmic interval contributes equally per octave. */
export function restingGraphSummary(panel,frequencies,values,start,end,{unit='',circular=false,domain=null}={}){
 const rule=graphRule(panel,unit),statistic=rule.idle,samples=[];
 start=Math.max(0,start);end=Math.min(frequencies.length-1,end);
 if(domain){while(start<=end&&frequencies[start]<domain.min)start++;while(end>=start&&frequencies[end]>domain.max)end--;}
 for(let i=start;i<=end;i++){
   const f=frequencies[i],v=values?.[i];if(!Number.isFinite(f)||f<=0||!Number.isFinite(v))continue;
   const previous=i>start&&Number.isFinite(values?.[i-1])&&frequencies[i-1]>0&&f>frequencies[i-1]?Math.log(f/frequencies[i-1])/2:0;
   const next=i<end&&Number.isFinite(values?.[i+1])&&frequencies[i+1]>f?Math.log(frequencies[i+1]/f)/2:0;
   samples.push({i,f,v,w:previous+next});
 }
 const no={label:'',value:null,title:'No data in displayed frequency range'};
 if(!samples.length)return no;
 const hz=f=>Math.round(f)+' Hz';
 if(statistic==='average'){
  const value=frequencyBandMean(frequencies,values,start,end,{circular});
  return Number.isFinite(value)?{label:'Avg',value,title:circular?'Circular mean of wrapped phase across the displayed band':'Average over displayed band, weighted per octave'}:no;
 }
 if(statistic==='min'||statistic==='max'||statistic==='absmax'){
   const chosen=samples.reduce((a,b)=>statistic==='min'?(b.v<a.v?b:a):statistic==='absmax'?(Math.abs(b.v)>Math.abs(a.v)?b:a):(b.v>a.v?b:a));
   const label=statistic==='min'?'Min':statistic==='absmax'?'Peak magnitude':'Max',description=statistic==='min'?'Minimum':statistic==='absmax'?'Peak magnitude, signed':'Maximum';
   return {label,value:chosen.v,title:description+' over visible band at '+hz(chosen.f),frequency:chosen.f};
 }
 if(statistic==='p95'||statistic==='median'){
  const sorted=samples.slice().sort((a,b)=>a.v-b.v),mass=sorted.reduce((a,b)=>a+b.w,0);
  const fraction=statistic==='p95'?.95:.5;let n=0;
  let chosen=sorted.at(-1);
  for(const item of sorted){n+=mass?item.w:1;if(n>=fraction*(mass||sorted.length)){chosen=item;break;}}
  return {label:statistic==='p95'?'P95':'Median',value:chosen.v,title:statistic==='p95'?'95th percentile over displayed band, weighted per octave; not a peak limit':'Median over displayed band, weighted per octave'};
 }
 return no;
}

export function zeroOnlyVelocityTraceIds(traces){
 const groups=new Map();
 for(const t of traces){const key=t.comparisonIndex??'single';let group=groups.get(key);if(!group){group=[];groups.set(key,group);}group.push(t);}
 const unavailable=new Set();
 for(const group of groups.values()){
   if(!group.some(t=>t.values?.some(v=>Number.isFinite(v)&&v!==0)))continue;
   for(const t of group)if(t.values?.length>1&&t.values.every(v=>Number.isFinite(v)&&v===0))unavailable.add(t.id);
 }
 return unavailable;
}

export function primaryGraphTrace(panel,traces,index){
  const visible=traces.filter(t=>Number.isFinite(t.values?.[index]));
  if(visible.length<=1)return visible[0]??null;
  if(panel==='power'){const combined=visible.find(t=>t.outletRole==='combined');if(combined)return combined;}
  const id=t=>String(t.sourceTraceId??t.id??'');
  for(const wanted of graphRule(panel,visible[0]?.unit).primary??[]){
    const found=visible.find(t=>id(t)===wanted);
    if(found)return found;
  }
  for(const fallback of graphRule(panel,visible[0]?.unit).fallback??[]){const pattern=new RegExp(fallback,'i');const found=visible.find(t=>pattern.test(id(t))||pattern.test(t.label));if(found)return found;}
  return visible[0];
}
