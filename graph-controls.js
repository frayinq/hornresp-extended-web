/** Shared graph control primitives. View-specific data and display state
 * remain with each graph; interaction ergonomics stay consistent. */
const el=(doc,tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
export function createPlotMenu(doc,label,onAxes){
 const menu=el(doc,'details','hr-plot-menu'),trigger=el(doc,'summary','hr-plot-menu-trigger','⋯'),options=el(doc,'div','hr-plot-menu-body'),axisButton=el(doc,'button','hr-plot-menu-axes','Edit axes'),menuTraces=el(doc,'div','hr-plot-menu-curves');
 trigger.setAttribute('aria-label','Options for '+label);axisButton.type='button';axisButton.title='Y axis or shared frequency range';
 options.append(axisButton);menu.append(trigger,options);
 menu.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu.open){event.preventDefault();event.stopPropagation();menu.open=false;trigger.focus();}});
 axisButton.addEventListener('click',()=>{menu.open=false;trigger.focus();onAxes?.(trigger);});
 return {menu,trigger,options,axisButton,menuTraces};
}
export function createTraceMenuRow(doc,label,on,change){
 const row=el(doc,'label','hr-plot-menu-curve'),check=el(doc,'input');
 check.type='checkbox';check.checked=on;row.append(check,el(doc,'span','',label));check.addEventListener('change',()=>change(check.checked,check));
 return {row,check};
}
export function createTraceToggle(doc,{id,label,on,color,paletteIndex,dashed=false,dotted=false,checkbox=false,onToggle,onHighlight}){
 const button=el(doc,checkbox?'label':'button','hr-trace-toggle'+(checkbox?' hr-trace-checkbox':''));
 if(!checkbox)button.type='button';button.dataset.traceId=id;
 const check=checkbox?el(doc,'input','hr-trace-check'):null;if(check){check.type='checkbox';check.setAttribute('aria-label',label);button.append(check);}
 const swatch=el(doc,'span','hr-trace-swatch');swatch.style.color=color;if(paletteIndex!=null)swatch.setAttribute('data-trace-color',paletteIndex);else if(checkbox)swatch.style.setProperty('border-top-color',color,'important');
 swatch.classList.toggle('hr-dashed',dashed);swatch.classList.toggle('hr-dotted',dotted);swatch.setAttribute('aria-hidden','true');
 const name=el(doc,'span','hr-trace-label',label),valueNode=el(doc,'output','hr-trace-value');valueNode.setAttribute('aria-live','off');
 if(checkbox){name.style.setProperty('--hr-check-trace-color',color);if(paletteIndex!=null)name.setAttribute('data-trace-color',paletteIndex);button.append(name,valueNode);}
 else{const close=el(doc,'span','hr-trace-close');close.setAttribute('aria-hidden','true');button.append(swatch,name,valueNode,close);}
 function set(on){button.title=(on?'Hide ':'Show ')+label+' trace';if(check){check.checked=on;button.dataset.traceVisible=String(on);}else button.setAttribute('aria-pressed',String(on));if(!on)valueNode.textContent='';}
 set(on);
 button.addEventListener('pointerenter',()=>onHighlight?.(id));button.addEventListener('pointerleave',()=>onHighlight?.(null));
 const focus=check??button;focus.addEventListener('focus',()=>{if(focus.matches(':focus-visible'))onHighlight?.(id);});focus.addEventListener('blur',()=>onHighlight?.(null));
 if(check)check.addEventListener('change',()=>onToggle?.(check.checked));else button.addEventListener('click',()=>onToggle?.(button.getAttribute('aria-pressed')!=='true'));
 return {button,valueNode,set,focus};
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

const READOUT_DECIMALS=Object.freeze({'W':9,'Ω':5,'m/s':5,'mm':4,'ms':4,'%':3,'dB':2,'°':2,'deg':2,'Pa·s/m³':3});
const PREFIXABLE=Object.freeze({'W':{base:'W',factor:1},'Ω':{base:'Ω',factor:1},'m/s':{base:'m/s',factor:1},'mm':{base:'m',factor:1e-3},'ms':{base:'s',factor:1e-3},'Pa·s/m³':{base:'Pa·s/m³',factor:1}});
const prefixes={[-12]:'p',[-9]:'n',[-6]:'µ',[-3]:'m',0:'',3:'k',6:'M',9:'G',12:'T'};
const decimal=(n,d)=>n.toLocaleString('en-GB',{useGrouping:false,maximumFractionDigits:d});
export function formatGraphValue(value,unit,mode='engineering'){
 if(!Number.isFinite(value))return '—';
 const label=unit==='deg'?'°':(unit||''),sign=value<0?'-':'',a=Math.abs(value),digits=READOUT_DECIMALS[unit]??3;
 const append=(s,u)=>s+(u?' '+u:'');
 if(!a)return append('0',label);
 const p=PREFIXABLE[unit];
 if(mode==='engineering'&&p&&(a<1||a>=1000)){
   const base=a*p.factor;
   if(base<1e-12)return append((value<0?'>-':'<')+'1','p'+p.base);
   let exp=Math.max(-12,Math.min(12,3*Math.floor(Math.log10(base)/3)));
   let scaled=base/10**exp;let rounded=Number(scaled.toPrecision(3));
   if(rounded>=1000&&exp<12){exp+=3;scaled=base/10**exp;rounded=Number(scaled.toPrecision(3));}
   return append(sign+decimal(rounded,3),prefixes[exp]+p.base);
 }
 const floor=10**-digits;
 if(a<floor)return append((value<0?'>-':'<')+decimal(floor,digits),label);
 const precision=p?Math.min(digits,Math.max(0,3-Math.floor(Math.log10(a)))):digits;
 return append(decimal(value,precision),label);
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

/** Meaningful primary quantities, independent of legend or comparison order. */
const PRIMARY_TRACE={
  power:['spl'],excursion:['driver'],impedance:['impedance'],
  velocity:['throat','port1-inlet','port1-in','port-1-inlet','mouth'],
  'apparent-driver-power':['driver-watts','nominal-watts'],
  'driver-power':['electrical-watts','acoustic-watts','efficiency'],
  phase:['acoustic-phase'],'group-delay':['acoustic-group-delay'],
  'maximum-spl':['maximum-spl','maximum-spl-room','maximum-spl-xmax','maximum-spl-pmax']
};
export function primaryGraphTrace(panel,traces,index){
  const visible=traces.filter(t=>Number.isFinite(t.values?.[index]));
  if(visible.length<=1)return visible[0]??null;
  const id=t=>String(t.sourceTraceId??t.id??'');
  for(const wanted of PRIMARY_TRACE[panel]??[]){
    const found=visible.find(t=>id(t)===wanted);
    if(found)return found;
  }
  if(panel==='velocity')return visible.find(t=>/port.?1.*inlet/i.test(id(t)+' '+t.label))??visible.find(t=>/inlet|throat/i.test(id(t)+' '+t.label))??visible[0];
  if(panel==='acoustic-impedance')return visible.find(t=>/resistance$/i.test(id(t)))??visible.find(t=>/resistance/i.test(t.label))??visible[0];
  return visible[0];
}
