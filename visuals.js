const {selectMaximumSplCurves,MAXIMUM_SPL_ID,XMAX_LIMIT_ID,PMAX_LIMIT_ID,VOLTAGE_LIMIT_ID}=await import(new URL("./maximum-spl.js"+new URL(import.meta.url).search,import.meta.url));
const {PORT_COMPRESSION_LIMIT_ID}=await import(new URL("./port-compression.js"+new URL(import.meta.url).search,import.meta.url));
const {groupDelayWithFlight}=await import(new URL("./group-delay.js"+new URL(import.meta.url).search,import.meta.url));
const {directSizeLayout,drawDirectSizeModel}=await import(new URL("./direct-size-model.js"+new URL(import.meta.url).search,import.meta.url));
const {resolveUnit}=await import(new URL("./unit-preferences.js"+new URL(import.meta.url).search,import.meta.url));
const NS = 'http://www.w3.org/2000/svg';
const panels = [
  ['power', 'Power response'],
  ['excursion', 'Excursion'],
  ['impedance', 'Impedance'],
  ['velocity', 'Particle velocity'],
  ['apparent-driver-power', 'Apparent vs driver power'],
  ['driver-power', 'Input / output power & efficiency'],
  ['phase', 'Acoustic phase'],
  ['acoustic-impedance', 'Acoustical impedance'],
  ['group-delay', 'Group delay'],
  ['maximum-spl', 'Maximum SPL']
];
const palette = ['#00729b', '#aa4b19', '#6b4f9a', '#237449', '#9a3659', '#826200', '#315db1', '#a32930'];
const dashes = ['', '7 3', '2 3', '8 3 2 3', '10 3', '3 2'];
// For this panel the combined lower envelope is always the primary curve.
export function maximumSplDash(trace){
  return (trace?.sourceTraceId??trace?.id)===MAXIMUM_SPL_ID?'':'1 4';
}

const wrapPhase = degree => ((degree + 180) % 360 + 360) % 360 - 180;
const defaultChartSize = {w: 500, h: 225};
let clipSerial = 0;
const svg = (tag, attrs = {}, content = '') => {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (content !== '') node.textContent = content;
  return node;
};
const html = (tag, cls, content) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (content !== undefined) node.textContent = content;
  return node;
};
const isNum = n => typeof n === 'number' && Number.isFinite(n);
// Acoustic station impedance only exists for topologies with a complex station
// response. Availability must not overwrite a user's saved plot preference.
export function graphAvailable(id, result) {
  if(id!=='acoustic-impedance')return true;
  const count=Array.isArray(result?.freq)?result.freq.length:0;
  const traces=result?.charts?.[id];
  return count>0&&Array.isArray(traces)&&traces.some(t=>Array.isArray(t.values)&&t.values.length===count&&t.values.some(isNum));
}

const pretty = (value, max = 3) => !isNum(value) ? '—' :
  (Math.abs(value) > 0 && (Math.abs(value) < 10 ** -max || Math.abs(value) >= 1e6)
    ? value.toExponential(2) : value.toLocaleString('en-GB', {maximumFractionDigits: max}));
// Axis labels are presentation only; keep the exact coordinates and solve range.
export function axisNumberLabel(value){
  if(!isNum(value))return '—';
  if(value===0)return '0';
  if(Math.abs(value)<1e-4||Math.abs(value)>=1e6)return value.toExponential(1);
  return value.toLocaleString('en-GB',{minimumSignificantDigits:2,maximumSignificantDigits:2});
}
const hzLabel = (hz, showUnit=false) => hz >= 1000
  ? `${axisNumberLabel(hz/1000)}${showUnit?'kHz':'k'}`
  : axisNumberLabel(hz)+(showUnit?' Hz':'');
const fmt = (value, unit) => `${pretty(value)}${unit ? ' ' + (unit==='deg'?'°':unit) : ''}`;
const nearestLog = (points, start, end, target) => {
  let l = start, r = end;
  while (l < r) {
    const mid = Math.floor((l + r) / 2);
    if (points[mid] < target) l = mid + 1;
    else r = mid;
  }
  if (l > start && Math.log(target / points[l - 1]) < Math.log(points[l] / target)) l--;
  return l;
};
/** A physical logarithmic frequency grid: every 1–9 subdivision per decade.
 * Bounds are exact, including user-selected non-decade limits. Label density
 * adapts independently from tick density, so the grid never appears linear. */
export function frequencyTicks(lo,hi){
  if(!Number.isFinite(lo)||!Number.isFinite(hi)||lo<=0||hi<=lo)return [];
  const logLo=Math.log(lo),span=Math.log(hi)-logLo;
  const items=[];
  const add=(value,tier,bound=null)=>{
    const found=items.find(v=>Math.abs(v.value-value)<=value*1e-10);
    if(found){if(bound){found.value=value;found.bound=bound;found.position=bound==='min'?0:1;}return;}
    items.push({value,tier,bound,position:Math.max(0,Math.min(1,(Math.log(value)-logLo)/span))});
  };
  for(let i=Math.floor(Math.log10(lo));i<=Math.floor(Math.log10(hi));i++){
    const decade=10**i;
    for(let j=1;j<=9;j++){
      const value=j*decade;
      if(value>=lo*(1-1e-10)&&value<=hi*(1+1e-10))add(value,j===1?'decade':j===2||j===5?'intermediate':'minor');
    }
  }
  add(lo,'bound','min');add(hi,'bound','max');
  return items.sort((a,b)=>a.value-b.value);
}
export function frequencyTickLayout(lo,hi,width){
  const ticks=frequencyTicks(lo,hi).map(t=>({...t,x:t.position*width}));
  if(!ticks.length)return ticks;
  const logLo=Math.log(lo),span=Math.log(hi)-logLo;
  const addFine=(value,tier)=>{
    if(value<=lo||value>=hi||ticks.some(t=>Math.abs(t.value-value)<value*1e-10))return;
    const position=(Math.log(value)-logLo)/span;
    ticks.push({value,tier,bound:null,position,x:position*width});
  };
  // Open fractional subdivisions as the frequency window narrows. The
  // limiting pixel spacing is measured at the denser end of each decade,
  // and points outside the user's exact limits are never generated.
  for(let i=Math.floor(Math.log10(lo));i<=Math.floor(Math.log10(hi));i++){
    const decade=10**i,lower=Math.max(lo,decade),upper=Math.min(hi,decade*10);
    for(let power=1;power<=6;power++)for(const [mult,tier] of [[5,'half'],[1,'fine']]){
      const step=decade*mult*10**-power;
      if(width*Math.log1p(step/upper)/span<10||Math.floor((upper-lower)/step)>300)continue;
      for(let j=Math.ceil(lower/step);j*step<upper*(1+1e-12);j++)addFine(j*step,tier);
    }
  }
  ticks.sort((a,b)=>a.value-b.value);
  const visible=[];
  for(const tick of ticks.filter(t=>t.bound||t.tier==='decade'||t.tier==='intermediate')){
    tick.visible=true;visible.push(tick.x);
  }
  // Minor lines enter when there's enough space and remain gray. On wide
  // or zoomed plots they become fully visible as the spacing increases.
  for(const tier of ['minor','half','fine'])for(const tick of ticks.filter(t=>!t.bound&&t.tier===tier)){
    const nearest=Math.min(...visible.map(x=>Math.abs(x-tick.x)));
    tick.visible=nearest>=9;
    if(tick.visible){tick.promoted=nearest>=35;visible.push(tick.x);}
  }
  // Label intervals use approximate width for our 12px tabular font; exact
  // boundary labels reserve their space first, then decades, 2/5 and minors.
  const occupied=[],labelled=new Set();
  const mark=(tick,label,anchor)=>{
    const rounded=hzLabel(tick.value,true);
    if(!tick.bound&&labelled.has(rounded))return;
    const size=label.length*7;
    const left=tick.x-(anchor==='end'?size:anchor==='middle'?size/2:0);
    const right=left+size;
    if(!tick.bound&&(left<0||right>width||occupied.some(([a,b])=>a-5<right&&b+5>left)))return;
    tick.label=label;tick.anchor=anchor;tick.labelRange=[left,right];occupied.push([left,right]);labelled.add(rounded);
  };
  for(const tick of ticks.filter(t=>t.bound))
    mark(tick,hzLabel(tick.value,tick.bound==='max'||tick.value>=1000),tick.bound==='min'?'start':'end');
  for(const tier of ['decade','intermediate','minor','half','fine'])for(const tick of ticks.filter(t=>t.visible&&!t.bound&&t.tier===tier)){
    const label=hzLabel(tick.value);
    mark(tick,label,'middle');
  }
  return ticks;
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
  if(point.x>=0&&point.x<l&&point.y>=t&&point.y<=t+innerH)return 'y';
  if(bounds.percentAxis&&point.x>l+innerW&&point.x<=w&&point.y>=t&&point.y<=t+innerH)return 'percent';
  return null;
}

function niceStep(span, n) {
  const target=span/n;
  const base=10**Math.floor(Math.log10(target));
  return ([1,2,2.5,5,10].find(i=>i>=target/base)??10)*base;
}
function sampleStats(trace, start, end) {
  const values=[];
  for (let i=start;i<=end;i++) {
    const value=trace.values[i];
    if (isNum(value)) values.push(value);
  }
  if (!values.length) return null;
  values.sort((a,b)=>b-a);
  const count=Math.ceil(values.length/10);
  let upperTenth=0;
  for (let i=0;i<count;i++) upperTenth+=(values[i]-upperTenth)/(i+1);
  return {trace, min:values.at(-1), max:values[0], upperTenth};
}
const statsFor=(traces,start,end)=>traces.map(trace=>sampleStats(trace,start,end)).filter(Boolean);

function autoTicks(low,high,targetTicks,step=niceStep(high-low,targetTicks)) {
  if (!(step>0) || !isNum(step)) return [low,high];
  const first=Math.ceil(low/step), last=Math.floor(high/step);
  if (last<=first) return [low,high];
  // Label round values inside the plot without letting tick rounding add
  // needless whitespace or force a resize to change the axis bounds.
  return Array.from({length:Math.min(12,last-first+1)},(_,i)=>(first+i)*step);
}

export function yAxis(traces, targetTicks, start, end) {
  const stats=statsFor(traces,start,end);
  if (!stats.length) return {low:0,high:1,ticks:[0,.25,.5,.75,1]};
  const min=Math.min(...stats.map(s=>s.min)), max=Math.max(...stats.map(s=>s.max));
  const anchor=Math.max(...stats.map(s=>s.upperTenth));
  if (min===0 && max===0) return {low:0,high:1,ticks:[0,.25,.5,.75,1]};
  // Scale on the upper tenth in the displayed linear units, not in dB.
  // Narrow positive traces (notably impedance) needn't start at zero.
  const span=Math.max(anchor-min,Math.abs(anchor)*.05,(max-min)*.05);
  const low=min>=0 ? (min<.15*anchor?0:Math.max(0,min-.06*span)) : min-.06*span;
  const high=Math.max(anchor+.10*span,max+.03*span);
  return {low,high,ticks:autoTicks(low,high,targetTicks)};
}

export function dbAxis(traces, targetTicks, start, end) {
  const stats=statsFor(traces,start,end);
  const primary=stats.find(s=>s.trace.id==='spl');
  const comparison=stats.filter(s=>s.trace.sourceTraceId==='spl' && Number.isInteger(s.trace.comparisonIndex));
  const anchor=(comparison.length?Math.max(...comparison.map(s=>s.upperTenth)) :
    (primary??stats[0])?.upperTenth ?? 15)+10;
  const peak=Math.max(...stats.map(s=>s.max)), quiet=Math.min(...stats.map(s=>s.min));
  // Preserve the 50 dB baseline. Widen only as needed for peaks, dips
  // and overlays rather than silently clipping enabled curves.
  const high=peak>anchor?peak+1:anchor;
  const low=quiet<anchor-50?quiet-1:anchor-50;
  const step=Math.max(targetTicks<4?25:targetTicks<8?10:5,niceStep(high-low,targetTicks));
  return {low,high,ticks:autoTicks(low,high,targetTicks,step)};
}

function applyManualAxis(automatic, limits, targetTicks) {
  const min=isNum(limits?.min)?limits.min:null, max=isNum(limits?.max)?limits.max:null;
  if ((min===null&&max===null)||(min!==null&&max!==null&&min>=max)) return automatic;
  const span=automatic.high-automatic.low;
  let low=min??automatic.low, high=max??automatic.high;
  if (low>=high) {
    if (min!==null) high=low+span;
    else low=high-span;
  }
  if (!isNum(high-low) || !(high>low)) return automatic;
  const step=niceStep(high-low,targetTicks);
  const ticks=[low];
  const margin=(high-low)*.095;
  if (isNum(step)&&step>0) {
    for (let i=Math.ceil(low/step), count=0;i*step<high && count<14;i++,count++) {
      const tick=i*step;
      if (tick>low+margin && tick<high-margin) ticks.push(tick);
    }
  }
  ticks.push(high);
  return {low,high,ticks};
}

/** The secondary percentage axis must keep every visible efficiency sample in
 * view, including when a previously saved zoom is too narrow for a new record.
 * Leave the independent wattage axis and underlying percentage data unchanged. */
export function efficiencyAxis(traces,targetTicks,start,end,limits){
  const automatic=yAxis(traces,targetTicks,start,end);
  const manual=applyManualAxis(automatic,limits,targetTicks);
  const stats=statsFor(traces,start,end);
  if(!stats.length)return manual;
  const min=Math.min(...stats.map(s=>s.min)),max=Math.max(...stats.map(s=>s.max));
  if(manual.low<=min && manual.high>=max)return manual;
  const low=manual.low>min ? automatic.low : manual.low;
  const high=manual.high<max ? automatic.high : manual.high;
  return {low,high,ticks:autoTicks(low,high,targetTicks)};
}

function chartTraceLabel(panel, label) {
  if (panel!=='velocity') return label;
  return label.replace(/\s*\(\s*downstream of (?:the )?tap\s*\)/gi,'')
    .replace(/\s*(?:[·–—,:-]\s*)?downstream of (?:the )?tap\b/gi,'').trim() || label;
}
export function createPlots(container,{editAxes,initialVisibility,onVisibilityChange,onAxesChange,onMaximumOutputChange,modelTile,controlsHost}={}) {
  const toolbar = html('div', 'hr-plot-toolbar');
  toolbar.append(html('span', 'hr-plot-toolbar-label', 'Visible plots'));
  toolbar.setAttribute('role', 'group');
  toolbar.setAttribute('aria-label', 'Visible graphs');
  const grid = html('div', 'hr-plot-grid');
  const emptyGrid = html('p', 'hr-visual-empty', 'All graphs are hidden. Select a graph above to show it.');
  emptyGrid.hidden = true;
  container.classList.add('hr-plot-dashboard');
  container.replaceChildren(grid, emptyGrid);
  if(controlsHost)controlsHost.replaceChildren(toolbar);
  else container.prepend(toolbar);
  // System Model is a sibling section, not a graph or graph-toggle target.
  const workspace=container.closest?.('.chart-workspace');
  const charts = new Map();
  const visibility = new Set(panels.map(([id]) => id).filter(id=>Array.isArray(initialVisibility)?initialVisibility.includes(id):id!=='maximum-spl'));
  const muted = new Set();
  const seenTraces = new Set();
  const unitsByPanel = new Map();
  let result = null;
  let points = [];
  let start = 0, end = -1, cursor = -1;
  let lo = 0, hi = 0;
  let axisConfig = {frequency:{min:null,max:null},vertical:{}};
  let bandRestricted=false, phaseFlight=false,delayFlight=false;
  const maxLimits={voltageEnabled:true,voltageLimit:320,portCompressionEnabled:false,portCompressionMargin:0};
  let maximumOutputEnabled=false;
  const maxModeTitle='Apply the enabled Xmax/Pmax constraints to SPL, excursion, velocity and watts at every frequency. Eg itself stays unchanged.';
  let maxModeCheck=null;
  function setMaximumOutputOptions(options={}){
    maximumOutputEnabled=!!options.enabled;
    for(const key of ['xmaxEnabled','pmaxEnabled','voltageEnabled','portCompressionEnabled']){
      if(options[key]===undefined)delete maxLimits[key];else maxLimits[key]=!!options[key];
    }
    if(Number.isFinite(options.voltageLimit)&&options.voltageLimit>0)maxLimits.voltageLimit=options.voltageLimit;
    if(Number.isFinite(options.portCompressionMargin)&&options.portCompressionMargin>=0)maxLimits.portCompressionMargin=options.portCompressionMargin;
    if(maxModeCheck)maxModeCheck.checked=maximumOutputEnabled;
  }
  function updateMaxMode(enabled){
    setMaximumOutputOptions({enabled,...maxLimits});
    onMaximumOutputChange?.({enabled,...maxLimits});
  }
  let getMessage = () => 'Run a simulation to see this graph.';

  const observedFigures = new Map();
  const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => {
    for (const {target, contentRect} of entries) {
      const chart = observedFigures.get(target);
      const w = Math.round(contentRect.width), h = Math.round(contentRect.height);
      if (!chart || !w || !h || (w === chart.size.w && h === chart.size.h)) continue;
      if (chart.tile.dataset.panel==='velocity' && chart.menu.open) sizeVelocityMenu(chart.tile,chart.header);
      chart.size = {w,h};
      chart.paint?.();
    }
    setCursor(cursor);
  }) : null;

  function sizeVelocityMenu(tile,header) {
    tile.style.setProperty('--hr-velocity-menu-top',`${header.offsetHeight}px`);
  }
  for (const [id, label] of panels) {
    const toggle = html('button', 'hr-plot-toggle', label);
    toggle.type = 'button';
    toggle.title = `Show or hide the ${label.toLowerCase()} graph`;
    toggle.setAttribute('aria-pressed', 'true');
    toggle.addEventListener('click', () => setVisibility(id));
    toolbar.append(toggle);
    const tile = html('section', 'hr-plot');
    tile.dataset.panel=id;
    tile.setAttribute('aria-label', label);
    const header = html('div', 'hr-plot-header');
    const heading = html('h3', 'hr-plot-heading', label);
    if (id==='phase') heading.title='Phase relative to amplifier input for the selected Hornresp acoustic output, without room correction.';
    if (id==='group-delay') heading.title='Group delay from the unwrapped acoustic phase, excluding common flight time by default.';
    if (id==='maximum-spl') heading.title='Linear SPL ceiling from one-way excursion and rated thermal electrical power. Does not predict nonlinear compression.';
    if (id==='acoustic-impedance') heading.title='Complex acoustic pressure / volume velocity at a modeled horn station; real resistance and imaginary reactance in SI acoustic ohms.';
    if (id==='driver-power') heading.title='Electrical input watts (excluding amplifier resistance losses), acoustic output watts, and their ratio in percent';
    if (id==='apparent-driver-power') heading.title='Apparent: watts into a resistive nominal load before frequency-dependent impedance, including Signal filters and Rg. Not apparent electrical power (VA). Driver power: real electrical watts delivered to all drivers, from complex voltage and current. Read-only records may lack the reference.';
    const readout = html('output', 'hr-plot-readout');
    readout.setAttribute('aria-live', 'off');
    const unitSelect = html('select', 'hr-plot-units');
    unitSelect.setAttribute('aria-label', `${label} chart quantity`);
    unitSelect.title = 'Select the quantity and units for this graph';
    unitSelect.addEventListener('change', () => {
      unitsByPanel.set(id, unitSelect.value);
      redraw(id);
    });
    const menu=html('details','hr-plot-menu');
    const trigger=html('summary','hr-plot-menu-trigger','⋯');
    trigger.setAttribute('aria-label','Options for '+label);
    trigger.title='Graph options';
    const options=html('div','hr-plot-menu-body');
    const axisButton=html('button','hr-plot-menu-axes','Edit axes');
    axisButton.type='button';
    axisButton.title='Change this graph’s vertical axis or the shared frequency range';
    const menuTraces=html('div','hr-plot-menu-curves');
    options.append(axisButton);
    if(id==='phase'){
      const row=html('label','hr-plot-menu-curve');
      const flight=html('input','');flight.type='checkbox';
      row.title='Add a common 1 m time of flight. Relative outlet path delays are unchanged.';
      row.append(flight,html('span','','Include 1 m flight time'));
      flight.addEventListener('change',()=>{phaseFlight=flight.checked;redraw(id);});
      options.append(row);
    }
    const limitControls={};
    if(id==='maximum-spl'){
      const applyRow=html('label','hr-plot-menu-curve');
      maxModeCheck=html('input','');maxModeCheck.type='checkbox';
      applyRow.title=maxModeTitle;
      applyRow.append(maxModeCheck,html('span','','Apply maximum output to all graphs'));
      maxModeCheck.addEventListener('change',()=>updateMaxMode(maxModeCheck.checked));
      options.append(applyRow);
      for(const [key,label] of [["xmaxEnabled","Apply Xmax (excursion) limit"],["pmaxEnabled","Apply Pmax (power) limit"]]){
        const row=html('label','hr-plot-menu-curve'),check=html('input','');check.type='checkbox';
        row.title='Apply this constraint to the maximum SPL envelope; display individual curves using the trace checkboxes below.';
        row.append(check,html('span','',label));limitControls[key]=check;
        check.addEventListener('change',()=>{maxLimits[key]=check.checked;updateMaxMode(maximumOutputEnabled);});
        options.append(row);
      }
    }
    if(id==='group-delay'){
      const row=html('label','hr-plot-menu-curve'), flight=html('input','');flight.type='checkbox';
      row.title='Include common 1 m travel time for the selected output.';
      row.append(flight,html('span','','Include 1 m flight time'));
      flight.addEventListener('change',()=>{delayFlight=flight.checked;redraw(id);});
      options.append(row);
    }
    options.append(menuTraces);
    menu.append(trigger,options);
    header.append(heading, readout, unitSelect, menu);
    menu.addEventListener('keydown',event=>{
      if (event.key==='Escape' && menu.open) {
        event.preventDefault();
        event.stopPropagation();
        menu.open=false;
        trigger.focus();
      }
    });
    menu.addEventListener('toggle',()=>{
      if (!menu.open) return;
      if (id==='velocity') sizeVelocityMenu(tile,header);
      for (const c of charts.values()) if (c.menu!==menu) c.menu.open=false;
    });
    const figure = html('div', 'hr-plot-figure');
    const legend = html('div', 'hr-plot-legend');
    legend.setAttribute('role', 'group');
    legend.setAttribute('aria-label', `${label} traces`);
    tile.append(header, figure, legend);
    grid.append(tile);
    const chart = {label, toggle, tile, header, readout, unitSelect, figure, legend, traces:[], marks:[],
      menu, menuTraces, axisButton,limitControls,
      clipId:`hr-plot-clip-${++clipSerial}`,size:{...defaultChartSize}};
    axisButton.addEventListener('click',()=>{
      menu.open=false;
      trigger.focus();
      if (typeof editAxes==='function') editAxes(id,chart.unit,trigger);
    });
    charts.set(id, chart);
    observedFigures.set(figure,chart);
    sizes?.observe(figure);
  }

  function syncVisibility(){
    for (const [key, chart] of charts) {
      const available=graphAvailable(key,result);
      const on=available&&visibility.has(key);
      chart.toggle.hidden=!available;
      chart.toggle.setAttribute('aria-pressed', String(on));
      chart.tile.hidden = !on;
      if (!on) chart.menu.open=false;
    }
    updateGridCount();
  }
  function setVisibility(id, show, notify=true) {
    if (!charts.has(id)||!graphAvailable(id,result)) return;
    if (show ?? !visibility.has(id)) visibility.add(id);
    else visibility.delete(id);
    syncVisibility();
    if(notify)onVisibilityChange?.([...visibility]);
  }
  function updateGridCount(){
    const hasModel=!!modelTile&&!modelTile.hidden;
    const visibleCount=[...visibility].filter(id=>graphAvailable(id,result)).length;
    const count=visibleCount+Number(hasModel);
    grid.dataset.count=String(count);
    grid.dataset.modelVisible=String(hasModel);
    if(workspace){
      workspace.dataset.itemCount=String(count);
      workspace.dataset.modelVisible=String(hasModel);
      workspace.dataset.denseTiles=String(count>=6);
      workspace.dataset.manyTiles=String(count>=9);
      workspace.style.setProperty('--hr-tile-rows-two',String(Math.max(1,Math.ceil(count/2))));
      workspace.style.setProperty('--hr-tile-rows-three',String(Math.max(1,Math.ceil(count/3))));
    }
    grid.hidden=visibleCount===0;
    emptyGrid.hidden=visibleCount!==0;
  }
  function setModelVisible(show){
    if(modelTile)modelTile.hidden=!show;
    updateGridCount();
  }
  setVisibility('driver-power',visibility.has('driver-power'),false);
  container.addEventListener('focusout',event=>{
    for (const {menu} of charts.values()) if(menu.open && event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open=false;
  });
  document.addEventListener?.('pointerdown',event=>{
    for (const {menu} of charts.values()) if(menu.open && !menu.contains(event.target)) menu.open=false;
  });

  function setCursor(idx) {
    cursor = idx;
    for (const chart of charts.values()) {
      const active = chart.line && idx >= start && idx <= end;
      const spl=chart.cursorSpl?.values?.[idx];
      chart.readout.textContent = active ? `${pretty(points[idx],2)} Hz${isNum(spl)?' · '+fmt(spl,'dB'):''}` : '';
      if (chart.line) {
        chart.line.setAttribute('visibility', active ? 'visible' : 'hidden');
        if (active) {
          const x = chart.xScale(points[idx]);
          chart.line.setAttribute('x1', x);
          chart.line.setAttribute('x2', x);
        }
      }
      for (const {marker, trace, valueNode, y, axis} of chart.marks) {
        const n = trace.values?.[idx];
        const available = active && isNum(n);
        const show = available && n>=axis.low && n<=axis.high;
        const binding=trace.bindingConstraint?.[idx];
        valueNode.textContent = available ? fmt(n, trace.unit)+(binding?' · '+(binding==='both'?'Xmax/Pmax':binding==='xmax'?'Xmax':binding==='pmax'?'Pmax':binding==='voltage'?'Voltage':binding==='port'?'Port compression (est.)':'Multiple limits'):'') : '';
        marker.setAttribute('visibility', show ? 'visible' : 'hidden');
        if (show) {
          marker.setAttribute('cx', chart.xScale(points[idx]));
          marker.setAttribute('cy', y(n));
        }
      }
    }
  }

  // A transient legend hover is presentation-only: never change the trace
  // visibility, curve data, cursor readout or the original draw order.
  function highlightLegendTrace(chart,traceId){
    chart.hoveredLegendTrace=traceId;
    const items=chart.legendTraceNodes??[];
    const selected=items.find(item=>item.traceId===traceId);
    for(const item of items){
      item.node.classList.toggle('hr-legend-trace-dimmed',!!selected&&item!==selected);
      item.node.classList.toggle('hr-legend-trace-emphasized',item===selected);
    }
    const layer=chart.legendTraceLayer;
    if(layer){
      for(const item of items)layer.append(item.node);
      if(selected)layer.append(selected.node);
    }
  }

  function redraw(id) {
    const chart = charts.get(id);
    chart.line = null;
    chart.marks = [];
    chart.hoveredLegendTrace=null;chart.legendTraceNodes=[];chart.legendTraceLayer=null;
    chart.paint = null;
    chart.figure.replaceChildren();
    chart.legend.replaceChildren();
    chart.readout.textContent = '';
    chart.cursorSpl=null;
    const traceMenuScroll=chart.menuTraces.scrollTop;
    chart.menuTraces.replaceChildren();
    let sources=result?.charts?.[id]??[];
    if (id==='power') sources=sources.filter(t=>t.unit==='dB');
    if (id==='phase' && phaseFlight) sources=sources.map(t=>{
      const speed=isNum(t.phaseSpeed)&&t.phaseSpeed>0?t.phaseSpeed:344;
      return {...t,values:t.values.map((v,i)=>{
        if(!isNum(v))return null;
        const phase=v-360*points[i]/speed;
        return t.unit==='°'?wrapPhase(phase):phase;
      })};
    });
    if(id==='group-delay' && delayFlight) sources=sources.map(t=>groupDelayWithFlight(t));
    if(id==='maximum-spl'){
      for(const [key,traceId] of [["xmaxEnabled",XMAX_LIMIT_ID],["pmaxEnabled",PMAX_LIMIT_ID]]){
        const exists=sources.some(t=>(t.sourceTraceId??t.id)===traceId);
        chart.limitControls[key].disabled=!exists;
        chart.limitControls[key].checked=exists&&(maxLimits[key]??true);
      }
      if(maximumOutputEnabled&&result?.maximumOutput?.enabled){
        sources=sources.filter(t=>{
          const key=t.sourceTraceId??t.id;
          return key===XMAX_LIMIT_ID?maxLimits.xmaxEnabled!==false:key===PMAX_LIMIT_ID?maxLimits.pmaxEnabled!==false:key===VOLTAGE_LIMIT_ID?maxLimits.voltageEnabled!==false:key===PORT_COMPRESSION_LIMIT_ID?!!maxLimits.portCompressionEnabled:true;
        });
      }else sources=selectMaximumSplCurves(sources,maxLimits);
    }
    if (id==='driver-power') {
      const byId=new Map((result?.charts?.power??[])
        .filter(t=>['electrical-watts','acoustic-watts'].includes(t.id)).map(t=>[t.id,t]));
      for (const trace of sources) byId.set(trace.id,trace);
      sources=[...byId.values()].sort((a,b)=>Number(b.id==='electrical-watts')-Number(a.id==='electrical-watts'))
        .map(t=>({...t,defaultVisible:true,label:t.id==='electrical-watts'?'Electrical input (all drivers)':
          t.id==='acoustic-watts'?'Acoustic output':t.label}));
    }
    const available = sources.filter(t =>
      Array.isArray(t.values) && t.values.length === points.length &&
      t.values.some(isNum));
    const units = [...new Set(available.map(t => t.unit ?? ''))];
    let unit = unitsByPanel.get(id);
    if (!units.includes(unit)) unit = units[0] ?? '';
    const dualPower=id==='driver-power';
    if(dualPower)unit='W';
    chart.unitSelect.hidden = dualPower || units.length < 2;
    chart.unitSelect.replaceChildren();
    const quantityNames = {
      dB: id==='maximum-spl'?'Maximum SPL (dB)':'Power response (dB)', W: id==='apparent-driver-power'?'Apparent vs driver power (W)':'Input / output power (W)',
      '°': 'Wrapped (°)', 'deg': 'Unwrapped (°)', 'm/s': 'Peak velocity (m/s)',
      mm: 'Peak excursion (mm)', 'Ω': 'Impedance magnitude (Ω)', ms:'Group delay (ms)', 'Pa·s/m³':'Acoustical impedance (Pa·s/m³)'
    };
    for (const name of units) {
      const option = html('option', '', quantityNames[name] ?? (name || 'Unspecified units'));
      option.value = name;
      chart.unitSelect.append(option);
    }
    chart.unitSelect.value = unit;
    chart.unit=unit;
    chart.axisButton.disabled=!unit || typeof editAxes!=='function';
    chart.traces = available.filter(t => dualPower ? ['W','%'].includes(t.unit) : (t.unit ?? '') === unit);
    const bandContainsSamples=start>=0 && end>=start;
    const bandContainsValues=chart.traces.some(trace=>{
      for (let i=start;bandContainsSamples&&i<=end;i++) if (isNum(trace.values[i])) return true;
      return false;
    });
    if (!chart.traces.length || !bandContainsValues) {
      const fallback = !result ? getMessage() :
        bandRestricted && chart.traces.length && !bandContainsValues ? 'No data in the selected frequency band.' :
        id === 'maximum-spl' ? 'Enter positive Xmax and/or Pmax in the driver parameters, then enable a supported limit in graph options.' :
        id === 'acoustic-impedance' ? 'No complex acoustic station response is available for this model.' :
        id === 'velocity' ? 'No velocity stations are available for this model.' :
        'This simulation did not return this graph.';
      chart.figure.append(html('p', 'hr-visual-empty', fallback));
      return;
    }
    for (const trace of chart.traces) {
      const key = `${id}:${trace.id}`;
      if (!seenTraces.has(key) && trace.defaultVisible === false) muted.add(key);
      seenTraces.add(key);
    }
    if (id==='power' && unit==='dB') {
      chart.cursorSpl=chart.traces.find(t=>t.id==='spl' && !muted.has(`${id}:${t.id}`));
    }
    const visible = [];
    const draw = svg('svg', {class: 'hr-chart-svg', preserveAspectRatio:'none',
      tabindex:0, role:'group', 'aria-label': `${chart.label}. Use left and right arrows to read values at different frequencies.`});
    for (const [i, trace] of chart.traces.entries()) {
      const key = `${id}:${trace.id}`;
      const on = !muted.has(key);
      const compareIndex=Number.isInteger(trace.comparisonIndex) && trace.comparisonIndex>=0 ? trace.comparisonIndex : null;
      const paletteIndex = id==="maximum-spl"&&compareIndex===null&&(trace.sourceTraceId??trace.id)===MAXIMUM_SPL_ID?7:(compareIndex ?? i) % palette.length;
      const color = palette[paletteIndex];
      const traceColor = {'data-trace-color':paletteIndex+1};
      const within=trace.unit==='%'&&dualPower?2:Number.isInteger(trace.comparisonTraceIndex)?trace.comparisonTraceIndex:0;
      const dash = id==="maximum-spl"?maximumSplDash(trace):compareIndex===null
        ? dashes[Math.floor(i / palette.length) % dashes.length] || dashes[i % dashes.length]
        : dashes[(within+compareIndex%3+Math.floor(compareIndex/palette.length))%dashes.length];
      const button = html('button', 'hr-trace-toggle');
      button.type = 'button';
      button.dataset.traceId=trace.id;
      const label=chartTraceLabel(id,trace.label);
      button.title = `${on ? 'Hide' : 'Show'} ${label} trace`;
      button.setAttribute('aria-pressed', String(on));
      const swatch = html('span', 'hr-trace-swatch');
      swatch.style.color = color;
      swatch.setAttribute('data-trace-color',traceColor['data-trace-color']);
      swatch.classList.toggle('hr-dashed', Boolean(dash)&&id!=='maximum-spl');
      swatch.classList.toggle('hr-dotted', Boolean(dash)&&id==='maximum-spl');
      swatch.setAttribute('aria-hidden','true');
      const traceLabel = html('span', 'hr-trace-label', label);
      const valueNode = html('output','hr-trace-value');
      valueNode.setAttribute('aria-live','off');
      const close=html('span','hr-trace-close');
      close.setAttribute('aria-hidden','true');
      button.append(swatch, traceLabel, valueNode,close);
      button.addEventListener('pointerenter',()=>highlightLegendTrace(chart,trace.id));
      button.addEventListener('pointerleave',()=>highlightLegendTrace(chart,null));
      button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))highlightLegendTrace(chart,trace.id);});
      button.addEventListener('blur',()=>highlightLegendTrace(chart,null));
      button.addEventListener('click', () => {
        if (on) muted.add(key); else muted.delete(key);
        redraw(id);
        const replacement=[...chart.legend.querySelectorAll('button')].find(n=>n.dataset.traceId===trace.id);
        (replacement||chart.menu.querySelector('summary'))?.focus({preventScroll:true});
      });
      if (on) chart.legend.append(button);
      const row=html('label','hr-plot-menu-curve');
      const check=html('input','');
      check.type='checkbox';
      check.checked=on;
      row.append(check,html('span','',label));
      check.addEventListener('change',()=>{
        if (check.checked) muted.delete(key); else muted.add(key);
        redraw(id);
        chart.menuTraces.querySelectorAll('input')[i]?.focus({preventScroll:true});
      });
      chart.menuTraces.append(row);
      if (on) visible.push({trace,valueNode,color,dash,traceColor});
    }

    chart.menuTraces.scrollTop=traceMenuScroll;

    // Match SVG coordinates to the real figure dimensions. A 12px label is
    // 12px in every tile, without letterboxing as the graph layout reflows.
    chart.paint = () => {
      const {w,h} = chart.size;
      const targetTicks=Math.max(3,Math.min(10,Math.floor((h-29)/31)));
      const traces=visible.map(item=>item.trace).filter(t=>!dualPower||t.unit==='W');
      const percentTraces=dualPower?visible.map(item=>item.trace).filter(t=>t.unit==='%'):[];
      const percentAxis=percentTraces.length?efficiencyAxis(percentTraces,targetTicks,start,end,axisConfig.vertical[id]?.['%']):null;
      const auto=['power','maximum-spl'].includes(id)&&unit==='dB' ? dbAxis(traces,targetTicks,start,end) :
        id==='phase'&&unit==='°' ? {low:-180,high:180,ticks:targetTicks<5?[-180,0,180]:[-180,-90,0,90,180]} :
        yAxis(traces,targetTicks,start,end);
      const xmax=id==="excursion"&&unit==="mm"&&isNum(result?.xmaxMm)&&result.xmaxMm>0?result.xmaxMm:null;
      const xmech=id==="excursion"&&unit==="mm"&&isNum(result?.xmechMm)&&result.xmechMm>0?result.xmechMm:null;
      const axis=applyManualAxis(auto,axisConfig.vertical[id]?.[unit],targetTicks);
      const l = Math.max(34,Math.min(78,Math.max(...axis.ticks.map(n=>axisNumberLabel(n).length))*6 + 12));
      const r = percentAxis ? Math.max(39,Math.min(78,Math.max(...percentAxis.ticks.map(n=>axisNumberLabel(n).length))*6+13)) : 12, t = 11, b = 23;
      const innerW = Math.max(1,w-l-r), innerH = Math.max(1,h-t-b);
      const y = n => t + innerH * (axis.high-n)/(axis.high-axis.low);
      const percentY=n=>t+innerH*(percentAxis.high-n)/(percentAxis.high-percentAxis.low);
      const logLo=Math.log(lo), logSpan=Math.log(hi)-logLo;
      chart.xScale = n => l + innerW * (Math.log(n)-logLo) / logSpan;
      chart.axisBounds = {l,innerW,t,innerH,w,h,low:axis.low,high:axis.high,percentAxis};
      draw.setAttribute('viewBox',`0 0 ${w} ${h}`);
      draw.setAttribute('data-x-min',lo);
      draw.setAttribute('data-x-max',hi);
      draw.setAttribute('data-y-min',axis.low);
      draw.setAttribute('data-y-max',axis.high);
      if(percentAxis){draw.setAttribute('data-percent-min',percentAxis.low);draw.setAttribute('data-percent-max',percentAxis.high);}else{draw.removeAttribute('data-percent-min');draw.removeAttribute('data-percent-max');}
      draw.replaceChildren(svg('title',{},`${chart.label}${unit?' ('+unit+')':''}`));
      const addGrid = (x1,x2,y1,y2,major=false) => draw.append(
        svg('line',{x1,x2,y1,y2,class:major?'hr-chart-gridline hr-chart-major':'hr-chart-gridline'}));
      const tickRows=frequencyTickLayout(lo,hi,innerW);
      for(const tick of tickRows){
        if(!tick.visible)continue;
        const xx=l+tick.x,major=tick.tier==='decade'||!!tick.bound;
        draw.append(svg('line',{x1:xx,x2:xx,y1:t,y2:t+innerH,
          class:'hr-chart-gridline hr-chart-log-'+tick.tier+(major?' hr-chart-major':'')+(tick.promoted?' hr-chart-log-promoted':''),
          'data-frequency-tick':tick.value,'data-frequency-tier':tick.tier}));
        if(tick.label)draw.append(svg('text',{x:xx,y:h-6,'text-anchor':tick.anchor,class:'hr-chart-label','data-frequency-label':tick.value},tick.label));
      }
      // Preserve the existing major Y-axis tick spacing. When the user
      // specifies a vertical zoom range, show gray half-lines only where a
      // half-step still has room. Default auto-axis density is unchanged.
      const manualY=axisConfig.vertical[id]?.[unit];
      if(Number.isFinite(manualY?.min)||Number.isFinite(manualY?.max))
        for(let i=1;i<axis.ticks.length;i++){
          const a=axis.ticks[i-1],b=axis.ticks[i],mid=(a+b)/2;
          if(mid>axis.low&&mid<axis.high&&Math.abs(y(a)-y(b))>=30){
            const yy=y(mid);draw.append(svg('line',{x1:l,x2:l+innerW,y1:yy,y2:yy,class:'hr-chart-gridline hr-chart-log-half','data-y-half-tick':mid}));
          }
        }
      for (const tick of axis.ticks) {
        if (tick < axis.low || tick > axis.high) continue;
        const yy=y(tick);
        addGrid(l,l+innerW,yy,yy,tick===0);
        draw.append(svg('text',{x:l-5,y:yy+4,'text-anchor':'end',class:'hr-chart-label','data-y-tick':tick},axisNumberLabel(tick)));
      }
      if(percentAxis){
        for(const tick of percentAxis.ticks){
          if(tick<percentAxis.low||tick>percentAxis.high)continue;
          const yy=percentY(tick);
          draw.append(svg('line',{x1:l+innerW,x2:l+innerW+4,y1:yy,y2:yy,class:'hr-chart-gridline hr-chart-major'}));
          draw.append(svg('text',{x:l+innerW+7,y:yy+4,'text-anchor':'start',class:'hr-chart-label','data-percent-tick':tick},axisNumberLabel(tick)));
        }
        draw.append(svg('text',{x:w-4,y:h-6,'text-anchor':'end',class:'hr-chart-label hr-axis-unit'},'%'));
      }
      // Compact axis units in opposite corners leave the whole centre to the plot.
      draw.append(svg('rect',{x:l,y:t,width:innerW,height:innerH,fill:'none',class:'hr-chart-box'}));
      const defs=svg('defs');
      const clip=svg('clipPath',{id:chart.clipId,clipPathUnits:'userSpaceOnUse'});
      clip.append(svg('rect',{x:l,y:t,width:innerW,height:innerH}));
      defs.append(clip);
      const clipped=svg('g',{'clip-path':`url(#${chart.clipId})`});
      draw.append(defs,clipped);
      if (unit) draw.append(svg('text',{x:3,y:h-6,class:'hr-chart-label hr-axis-unit'},unit==='deg'?'°':unit==='Pa·s/m³'?'Pa·s/m³':unit));
      if(xmax!==null&&xmax>=axis.low&&xmax<=axis.high){
        const yy=y(xmax),line=svg("line",{x1:l,x2:l+innerW,y1:yy,y2:yy,class:"hr-chart-xmax", "pointer-events":"none"});
        line.append(svg("title",{},`Xmax: ${pretty(xmax)} mm peak, per cone`));
        clipped.append(line);
        clipped.append(svg("text",{x:l+innerW-5,y:yy>t+15?yy-4:yy+13,"text-anchor":"end",class:"hr-chart-xmax-label","pointer-events":"none"},`Xmax ${pretty(xmax)} mm`));
      }

      if(xmech!==null&&xmech>=axis.low&&xmech<=axis.high){
        const yy=y(xmech),line=svg("line",{x1:l,x2:l+innerW,y1:yy,y2:yy,class:"hr-chart-xmech","pointer-events":"none"});
        line.append(svg("title",{},`Xmech: ${pretty(xmech)} mm one-way mechanical limit`));
        clipped.append(line);
        clipped.append(svg("text",{x:l+5,y:yy>t+15?yy-4:yy+13,"text-anchor":"start",class:"hr-chart-xmech-label","pointer-events":"none"},`Xmech ${pretty(xmech)} mm`));
      }
      const limitBand=result?.driveLimit;
      if(limitBand&&Number.isFinite(limitBand.min)&&Number.isFinite(limitBand.max)){
        const a=Math.max(lo,limitBand.min),b=Math.min(hi,limitBand.max);
        if(b>a){
          const band=svg("rect",{x:chart.xScale(a),y:t,width:chart.xScale(b)-chart.xScale(a),height:innerH,
            class:"hr-drive-limit-band","pointer-events":"none"});
          band.append(svg("title",{},`User-selected Xmax band: ${pretty(limitBand.min)}–${pretty(limitBand.max)} Hz`));
          clipped.append(band);
        }
      }
      chart.marks = [];
      chart.legendTraceNodes=[];
      const traceLayer=svg('g',{class:'hr-chart-trace-layer'});
      clipped.append(traceLayer);chart.legendTraceLayer=traceLayer;
      for (const {trace,valueNode,color,dash,traceColor} of visible) {
        const traceAxis=dualPower&&trace.unit==='%'?percentAxis:axis;
        const traceY=dualPower&&trace.unit==='%'?percentY:y;
        const path = [];
        let pen = false, lastPhase;
        for (let j=start;j<=end;j++) {
          const value=trace.values[j];
          if (!isNum(value)||!isNum(points[j])||points[j]<=0) { pen=false; continue; }
          const xx=chart.xScale(points[j]), yy=traceY(value);
          if (!isNum(xx)||!isNum(yy)) { pen=false; continue; }
          if(id==='phase' && unit==='°' && pen && Math.abs(value-lastPhase)>180)pen=false;
          path.push((pen?'L':'M')+`${xx.toFixed(2)},${yy.toFixed(2)}`);
          lastPhase=value;
          pen=true;
        }
        let traceNode;
        if (path.length===1) {
          const [cx,cy]=path[0].slice(1).split(',');
          traceNode=svg('circle',{cx,cy,r:2.6,fill:color,class:'hr-chart-dot',...traceColor});
        } else if (path.length) {
          traceNode=svg('path',{d:path.join(' '),fill:'none',stroke:color,'stroke-width':1.6,
            'stroke-dasharray':dash,...(id==='maximum-spl'&&dash?{'stroke-linecap':'round'}:{}),'vector-effect':'non-scaling-stroke',...traceColor});
        }
        if(traceNode){
          traceNode.setAttribute('data-legend-trace',trace.id);
          traceLayer.append(traceNode);chart.legendTraceNodes.push({traceId:trace.id,node:traceNode});
        }
        chart.marks.push({marker:svg('circle',{r:3.3,fill:color,class:'hr-chart-dot',visibility:'hidden',...traceColor}),
          trace,valueNode,y:traceY,axis:traceAxis});
      }
      if(onAxesChange){
        const xZone=svg('rect',{x:l,y:t+innerH,width:innerW,height:b,fill:'transparent',class:'hr-chart-axis-zoom hr-chart-axis-zoom-x','data-axis-zoom':'x'});
        xZone.append(svg('title',{},'Scroll on frequency labels to zoom all graphs. Double-click to reset to 10 Hz–2 kHz.'));
        const yZone=svg('rect',{x:0,y:t,width:l,height:innerH,fill:'transparent',class:'hr-chart-axis-zoom hr-chart-axis-zoom-y','data-axis-zoom':'y'});
        yZone.append(svg('title',{},'Scroll on Y-axis labels to zoom only this graph. Double-click to restore Auto.'));
        draw.append(xZone,yZone);
        if(percentAxis){const zone=svg('rect',{x:l+innerW,y:t,width:r,height:innerH,fill:'transparent',class:'hr-chart-axis-zoom hr-chart-axis-zoom-y','data-axis-zoom':'percent'});zone.append(svg('title',{},'Scroll efficiency labels to adjust percentage-axis range; visible curves stay in view. Double-click to restore Auto.'));draw.append(zone);}
      }
      chart.line=svg('line',{y1:t,y2:t+innerH,class:'hr-chart-cursor',visibility:'hidden'});
      clipped.append(chart.line,...chart.marks.map(item=>item.marker));
      highlightLegendTrace(chart,chart.hoveredLegendTrace);
    };
    draw.addEventListener('pointermove', event => {
      const matrix = draw.getScreenCTM();
      if (!matrix) return;
      const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
      const {l,innerW}=chart.axisBounds;
      const fraction = Math.max(0, Math.min(1, (point.x-l)/innerW));
      setCursor(nearestLog(points,start,end,Math.exp(Math.log(lo)+(Math.log(hi)-Math.log(lo))*fraction)));
    });
    draw.addEventListener('pointerdown', () => {
      draw.classList.add('hr-chart-pointer-focus');
      draw.focus({preventScroll:true});
    });
    draw.addEventListener('blur', () => draw.classList.remove('hr-chart-pointer-focus'));
    const axisPoint=event=>{
      const matrix=draw.getScreenCTM();
      return matrix?new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse()):null;
    };
    const changeAxis=(event,reset=false)=>{
      if(!onAxesChange||event.ctrlKey||event.metaKey||!chart.axisBounds)return;
      const point=axisPoint(event),hit=axisZoomHit(point,chart.axisBounds);
      if(!hit)return; // Wheel over the actual plot body keeps normal page scrolling.
      event.preventDefault();
      const {l,t,innerW,innerH}=chart.axisBounds;
      const {low,high}=hit==='percent'?chart.axisBounds.percentAxis:chart.axisBounds;
      const zoomUnit=hit==='percent'?'%':unit;
      const next=structuredClone(axisConfig);
      if(reset){
        if(hit==='x')next.frequency={min:10,max:2000};
        else if(next.vertical[id])delete next.vertical[id][zoomUnit];
      }else{
        const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?chart.size.h:1);
        if(!delta)return;
        const factor=Math.exp(Math.max(-1.3,Math.min(1.3,delta*.002)));
        if(hit==='x'){
          const anchor=Math.exp(Math.log(lo)+(Math.log(hi)-Math.log(lo))*(point.x-l)/innerW);
          const range=zoomAxisRange(lo,hi,anchor,factor,{logarithmic:true,min:1,max:40000});
          if(!range)return;
          next.frequency=range;
        }else{
          const anchor=high-(high-low)*(point.y-t)/innerH;
          const signed=['dB','°','deg','ms','Pa·s/m³'].includes(zoomUnit);
          const range=zoomAxisRange(low,high,anchor,factor,{min:signed?-Infinity:0});
          if(!range)return;
          (next.vertical[id]||={})[zoomUnit]=range;
        }
      }
      onAxesChange(next);
    };
    draw.addEventListener('wheel',changeAxis,{passive:false});
    draw.addEventListener('dblclick',event=>changeAxis(event,true));
    draw.addEventListener('keydown', event => {
      draw.classList.remove('hr-chart-pointer-focus');
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      event.preventDefault();
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      setCursor(event.key === 'Home' ? start : event.key === 'End' ? end :
        cursor < start ? Math.round((end + start) / 2) :
        Math.max(start, Math.min(end, cursor + delta * (event.shiftKey ? 10 : 1))));
      const values = chart.marks.map(({trace}) => `${chartTraceLabel(id,trace.label)}: ${fmt(trace.values[cursor],trace.unit)}`);
      chart.announcer.textContent = `${pretty(points[cursor])} Hz. ${values.join('; ')}`;
    });
    chart.announcer = html('div','hr-visual-sr');
    chart.announcer.setAttribute('role','status');
    chart.figure.append(draw, chart.announcer);
    if (!visible.length) chart.figure.append(html('span','hr-plot-notice','All traces hidden'));
    chart.paint();
    setCursor(cursor);
  }

  function refreshDomain(lastFrequency) {
    const min=axisConfig.frequency.min,max=axisConfig.frequency.max;
    bandRestricted=min!==null||max!==null;
    const valid=n=>isNum(n)&&n>0;
    const rawLo=points.find(valid), rawHi=points.findLast(valid);
    lo=min??rawLo;
    hi=max??rawHi;
    if (!bandRestricted && rawLo!==undefined && rawLo===rawHi) {
      lo=rawLo/1.1;
      hi=rawHi*1.1;
    }
    const tolerance=1e-12;
    const included=n=>valid(n) && n>=lo*(1-tolerance) && n<=hi*(1+tolerance);
    start=hi>lo?points.findIndex(included):-1;
    end=start>=0?points.findLastIndex(included):-1;
    cursor=start>=0 && end>=start && lastFrequency>0 ? nearestLog(points,start,end,lastFrequency) : -1;
    for (const [id] of panels) {
      if(graphAvailable(id,result))redraw(id);
      else {const chart=charts.get(id);chart.traces=[];chart.line=null;chart.paint=null;chart.marks=[];chart.figure.replaceChildren();chart.legend.replaceChildren();chart.menuTraces.replaceChildren();}
    }
  }

  function render(next, message) {
    const lastFrequency=points[cursor];
    result=next;
    getMessage=()=>message||'Run a simulation to see this graph.';
    points=Array.isArray(next?.freq)?next.freq:[];
    syncVisibility();
    refreshDomain(lastFrequency);
  }

  function setAxes(next={}) {
    const positive=n=>isNum(n)&&n>0?n:null;
    let min=positive(next?.frequency?.min), max=positive(next?.frequency?.max);
    if (min!==null && max!==null && min>=max) {min=null;max=null;}
    const vertical={};
    for (const [panel] of panels) {
      vertical[panel]=Object.fromEntries(Object.entries(next?.vertical?.[panel]??{}).map(([unit,limits])=>{
        return [unit,{min:isNum(limits?.min)?limits.min:null,max:isNum(limits?.max)?limits.max:null}];
      }));
    }
    axisConfig={frequency:{min,max},vertical};
    refreshDomain(points[cursor]);
  }
  render(null);
  // The context menu/export uses chart data, not interpolated SVG coordinates.
  function contextFor(id) {
    const chart=charts.get(id);
    if(!chart||!graphAvailable(id,result))return null;
    const traces=chart.traces.filter(t=>!muted.has(id+':'+t.id));
    return {id,label:chart.label,unit:chart.unit,traces,frequencies:points,charts:result?.charts??null,
      visibleRange:[start,end],canEditAxes:!chart.axisButton.disabled,
      hasManualAxis:Number.isFinite(axisConfig.vertical[id]?.[chart.unit]?.min) || Number.isFinite(axisConfig.vertical[id]?.[chart.unit]?.max) || (id==='driver-power'&&Number.isFinite(axisConfig.vertical[id]?.['%']?.min))};
  }
  return {render,toggle:setVisibility,setAxes,contextFor,setModelVisible,setMaximumOutputOptions,visibleGraphs:()=>[...visibility]};
}

const countN = value => Math.max(0, Number(value) || 0);
const getDiameter = area => 2 * Math.sqrt(Math.max(0, area) / Math.PI);
function displayedMeasure(value,native,units,key){
  const [factor,label]=resolveUnit(native,units,key);
  const n=value*factor;
  const display=["in","in²","in³","ft","ft²","ft³"].includes(label)&&Math.abs(n)>=.1?n.toFixed(1):pretty(n,2);
  return display+" "+label;
}
function lengthLabel(length,units,key){return displayedMeasure(length,"cm",units,key);}
function areaLabel(area,units,key){return displayedMeasure(area,"cm²",units,key);}
function volumeLabel(volume,units,key){return displayedMeasure(volume,"L",units,key);}
function componentKeys(obj) {
  if(obj.id==="frontchamber")return ["param:Vtc",null];
  if(obj.id==="rearchamber")return ["param:Vrc","param:Lrc"];
  if(obj.id==="rearport")return ["param:Ap","param:Lpt"];
  const n=obj.id.match(/^(chamber|port)(\d+)$/);
  if(!n)return [null,null];
  return n[1]==="chamber"?["param:Vc"+n[2],"param:Lc"+n[2]]:["param:Ap"+n[2],obj.label==="Throat duct"?"param:Lp":"param:Lp"+n[2]];
}
export function profileRadius(section, t) {
  const a = countN(section.a), b = countN(section.b);
  switch (String(section.profile || '').toLowerCase()) {
    case 'con': case 'conical':
      return (1-t)*getDiameter(a)/2 + t*getDiameter(b)/2;
    case 'exp': case 'exponential':
      return a > 0 && b > 0 ? getDiameter(a * (b/a)**t)/2 : getDiameter(a * (1-t) + b*t)/2;
    case 'cyl': case 'cylindrical':
      return getDiameter(a)/2;
    case 'bes': case 'bessel': {
      const m=Number(section.param??1),r=getDiameter(a)/2;
      if(m===0)return r;
      if(m===99999&&a>0&&b>0)return getDiameter(a*(b/a)**t)/2;
      if(a>0&&b>0&&Number.isFinite(m)){
        const radius=r*(1+t*((b/a)**(1/m)-1))**(m/2);
        if(Number.isFinite(radius))return radius;
      }
      break;
    }
    case 'hyp': case 'hypex': {
      const T=Number(section.param??1),r1=getDiameter(a)/2,r2=getDiameter(b)/2;
      if(T===99999.99)return (1-t)*r1+t*r2;
      if(a>0&&b>0&&Number.isFinite(T)&&T>=0){
        const ratio=r2/r1;
        const rate=Math.log((ratio+Math.sqrt(ratio**2-(1+T)*(1-T)))/(1+T));
        const radius=Math.abs(r1/2*((T+1)*Math.exp(t*rate)+(1-T)*Math.exp(-t*rate)));
        if(Number.isFinite(radius))return radius;
      }
      break;
    }
    case 'par': case 'parabolic':
      return getDiameter(a * (1-t) + b*t)/2;
    default: break;
  }
  return getDiameter(a * (1-t) + b*t)/2;
}

/** Draw a physical scale diagram from the current canonical input, not from output curves. */
export function renderSchematic(container, state, template, units = 'metric', {autoLayout=false}={}) {
  container.classList.add('hr-system-schematic');
  if (!state || !template) {
    container.replaceChildren(html('p','hr-visual-empty','Select an enclosure to see its schematic.'));
    return;
  }
  const values = {};
  const meta = {};
  for (const p of template.params ?? []) {
    const key = String(p.key).replace(/[^a-z0-9]/gi,'').toLowerCase();
    values[key] = state.values?.[p.key] ?? p.value;
    meta[key] = p;
  }
  for (const [k,v] of Object.entries(state.values ?? {})) values[k.replace(/[^a-z0-9]/gi,'').toLowerCase()] = v;
  const getValue = (...names) => {
    for (const name of names) if (values[name] !== undefined) return countN(values[name]);
    return 0;
  };
  const groups = (template.sections ?? []).map(info => ({
    id:info.group, label:info.label || info.group, parts:state.sections?.[info.group] ?? info.items ?? []
  })).filter(g => g.parts.length);
  const seen = new Set(groups.map(g => g.id));
  for (const [id,parts] of Object.entries(state.sections ?? {})) {
    if (!seen.has(id) && Array.isArray(parts) && parts.length) groups.push({id,label:id,parts});
  }
  const geometry = [];
  const chamber = (id, label, vol, depth, area) => {
    if (!(vol > 0)) return;
    if (!depth && area > 0) depth = vol * 1000 / area;
    if (!depth) depth = Math.cbrt(vol * 1000);
    if (!area) area = vol * 1000 / depth;
    geometry.push({id,label,volume:vol,depth,diam:getDiameter(area),kind:'chamber'});
  };
  const port = (id,label,area,length) => {
    if (!(area > 0)) return;
    geometry.push({id,label,area,depth:length,diam:getDiameter(area),kind:'port'});
  };
  const throatV = getValue('vtc','frontvolumecm3','throatvolumecm3','frontvolume');
  const throatKey = ['vtc','frontvolumecm3','throatvolumecm3','frontvolume'].find(k => values[k] !== undefined);
  const throatUnit = String(meta[throatKey]?.unit || 'cm3').toLowerCase();
  chamber('frontchamber','Throat chamber', /^l(?:itre|iter)?s?$/.test(throatUnit) ? throatV : throatV/1000,
    getValue('throatchamberdepthcm'),getValue('atc','frontareacm2','throatareacm2'));
  if (state.values?.rear_kind!=='none') {
    const rearSize=getValue('vrc','rearvolumelitres','rearvolume');
    chamber('rearchamber','Rear chamber',rearSize,getValue('lrc','reardepthcm'));
    if (template.mode!=='tapped' || rearSize>0)
      port('rearport',template.mode==='tapped'?'Rear tap duct':'Rear port',getValue('ap','rearportareacm2'),getValue('lpt','rearportlengthcm'));
  }
  for (let i=1;i<=9;i++) {
    chamber(`chamber${i}`,`Chamber ${i}`,getValue(`vc${i}`),getValue(`lc${i}`));
    if (template.mode==='tapped' && i===1 && !throatV) continue;
    const tappedDuct = i===1 && getValue('lp')>0 && getValue('lp1')===0;
    port(`port${i}`,tappedDuct?'Throat duct':`Port ${i}`,getValue(`ap${i}`),tappedDuct ? getValue('lp') : getValue(`lp${i}`));
  }
  const driverArea = getValue('sd','sdcm2','driverareacm2');
  const arrangement=state.drivers;
  const mounts=arrangement?.rows ?? [];
  const coneCount=mounts.reduce((count,d)=>count+(d.mount==='isobaric'?2:1),0);
  const tapLabels=mounts.map((d,i)=>{
    const pair=d.taps ?? state.taps ?? template.taps;
    return {mount:d.mount,index:i+1,pair:template.mode==='tapped'?pair:null,coilWiring:d.coilWiring??arrangement.wiring};
  });
  const passiveArea = template.id==='passive-radiator' ? getValue('sp1') : 0;
  const baffleArea = getValue('bafflearea','baffleareacm2');
  const frontDepth = getValue('frontdepth','frontdepthcm');
  const rearDepth = getValue('reardepth','reardepthcm');
  const usable = groups.filter(g => g.parts.some(s => countN(s.l)>0 && (countN(s.a)>0 || countN(s.b)>0)));
  const W = 500, M = 23, RIGHT = W - M;
  // Include all acoustic components when setting one shared physical scale.
  // A horn's true path is unfolded; a packed cabinet needs additional
  // bend/width/cabinet constraints which the acoustic record does not encode.
  const visibleComponents = geometry;
  // Single box views place the driver on the chamber wall instead of drawing
  // independent symbols. Multi-chamber views show measured parts separately.
  const singleBox = ['sealed','bass-reflex','passive-radiator'].includes(template.id)
    ? visibleComponents.find(g=>g.id==='rearchamber') : null;
  const boxPort = singleBox ? visibleComponents.find(g=>g.id==='rearport') : null;
  const widths = usable.map(g => g.parts.reduce((acc,p) => acc+countN(p.l),0));
  const maxLength = Math.max(20,frontDepth+rearDepth,(singleBox?.depth??0)+(boxPort?.depth??0),
    ...widths,...visibleComponents.map(g=>g.depth));
  const diameters = usable.flatMap(g => g.parts.flatMap(s => [getDiameter(countN(s.a)),getDiameter(countN(s.b))]));
  const largestDiameter = Math.max(5,getDiameter(baffleArea),...diameters,...visibleComponents.map(g => g.diam),getDiameter(driverArea),getDiameter(passiveArea));
  const physicalScale = Math.min((RIGHT-M-44)/maxLength,100/Math.max(5,largestDiameter),8);
  const hScale = usable.length ? physicalScale
    : Math.min((RIGHT-M-44)/maxLength,100/Math.max(60,largestDiameter),8);
  const vScale = usable.length?hScale:Math.min(hScale,100/largestDiameter);
  const title = template.label || 'Enclosure';
  const model = svg('svg',{viewBox:`0 0 ${W} 160`,role:'img',class:'hr-schematic-svg',
    'aria-label':`${title} acoustic schematic. ${usable.length} horn path groups and ${geometry.length} chamber or port elements.`});
  model.append(svg('title',{},title+' size model'));
  let y0 = 19;
  if(usable.length)model.setAttribute('data-size-scale',String(physicalScale));
  const rows = [];
  const readouts = [];
  const addText = (x,y,text,cl='hr-schematic-text',anchor='start') =>
    model.append(svg('text',{x,y,class:cl,'text-anchor':anchor},text));
  const grouping = group => (group.id + ' ' + group.label).toLowerCase();
  const rearGroup = g => /rear|back horn/.test(grouping(g));
  const paths = new Map();
  function hShape(x,y,dir,count,section) {
    const upper=[],lower=[];
    for (let i=0;i<=count;i++) {
      const t=i/count, xx=x+dir*countN(section.l)*hScale*t;
      const r=profileRadius(section,t)*vScale;
      upper.push(`${xx.toFixed(2)},${(y-r).toFixed(2)}`);
      lower.unshift(`${xx.toFixed(2)},${(y+r).toFixed(2)}`);
    }
    return `M${upper.join(' L')} L${lower.join(' L')} Z`;
  }
  const driverOuter=countN(state.hornrespDriver?.dimensionsCm?.diameter)||getDiameter(driverArea)*1.2;
  const driverDepth=countN(state.hornrespDriver?.dimensionsCm?.depth)||driverOuter*.45;
  const driverTip='Driver size '+(state.hornrespDriver?.dimensionsCm?.diameter?'':'estimated from Sd: ')+lengthLabel(driverOuter,units)+' diameter; '+lengthLabel(driverDepth,units)+' mounting depth';
  const hornTapRows=group=>{
    if(template.mode!=='tapped'||group!==usable[0])return [];
    const pair=state.taps??template.taps;
    const entries=tapLabels.length?tapLabels:[{pair,index:1,mount:'single'}];
    return entries.filter(item=>Array.isArray(item.pair)&&item.pair.length===2&&item.pair.every(n=>Number.isInteger(Number(n))&&n>=1&&n<=group.parts.length+1));
  };
  function drawTapDriver(cx,cy,frontX,backX,frontY,backY,{pair,index,mount}){
    const r=driverOuter*physicalScale/2,depth=driverDepth*physicalScale;
    const a=cx-depth/2,b=cx+depth/2;
    const item=svg('g',{'data-horn-driver':index,'data-tap-front':pair[0],'data-tap-rear':pair[1],
      'aria-label':'Mount '+index+' · taps S'+pair[0]+' and S'+pair[1]+' (illustrative routing)'});
    item.append(svg('title',{},driverTip+'; physical locations on the unfolded horn are accurate. Driver placement and connection paths are illustrative.'));
    const routeY=cy+r+7;
    item.append(svg('path',{d:`M${a},${cy} H${Math.min(a-4,frontX)} V${routeY} H${frontX} V${frontY}`,
      class:'hr-horn-tap-route','data-connected-station':String(pair[0]),'data-tap-side':'front'}),
      svg('path',{d:`M${b},${cy} H${Math.max(b+4,backX)} V${routeY+5} H${backX} V${backY}`,
      class:'hr-horn-tap-route hr-horn-rear-route','data-connected-station':String(pair[1]),'data-tap-side':'rear'}));
    const poly=(points,cls)=>svg('polygon',{points:points.map(([u,v])=>[a+u*depth,cy+v*r].join(',')).join(' '),class:cls});
    item.append(poly([[0,-1],[.18,-.68],[.68,-.35],[1,-.35],[1,.35],[.68,.35],[.18,.68],[0,1],[0,.88],[.60,.18],[.60,-.18],[0,-.88]],'hr-direct-driver-basket'),
      poly([[0,-.84],[.48,-.23],[.48,.23],[0,.84],[.1,.84],[.57,.23],[.57,-.23],[.1,-.84]],'hr-direct-cone'),
      poly([[.68,-.43],[1,-.43],[1,.43],[.68,.43]],'hr-direct-motor'),
      svg('line',{x1:a,x2:a,y1:cy-r,y2:cy-r*.86,class:'hr-direct-driver-rim'}),
      svg('line',{x1:a,x2:a,y1:cy+r*.86,y2:cy+r,class:'hr-direct-driver-rim'}));
    item.append(svg('text',{x:cx,y:cy-r-5,class:'hr-schematic-station','text-anchor':'middle'},'M'+index+(mount==='isobaric'?' · pair':'')+' · S'+pair[0]+' / S'+pair[1]));
    model.append(item);
  }
  const colGap=16,colWidth=(RIGHT-M-colGap)/2;
  const compactColumns=template.mode==='paraflex'&&usable.length>=3&&widths.every(w=>w*hScale<=colWidth-15);
  let rowBottom=y0;
  for (const [groupIndex, group] of usable.entries()) {
    const col=compactColumns?groupIndex%2:0;
    const localM=M+col*(colWidth+colGap),localRight=compactColumns?localM+colWidth:RIGHT;
    const diam=Math.max(1,...group.parts.flatMap(s=>[getDiameter(countN(s.a)),getDiameter(countN(s.b))]));
    const pairRows=hornTapRows(group);
    const tapHeight=Math.max(28,driverOuter*physicalScale+26);
    const tapReserve=pairRows.length?tapHeight*pairRows.length+26:0;
    const cy=y0+30+tapReserve+diam*vScale/2;
    const dir=rearGroup(group) ? -1 : 1;
    let x=dir===1 ? localM : localRight;
    const positions=[x];
    addText(localM,y0+10,compactColumns?group.label.replace(' path',''):group.label+' · unfolded');
    if(pairRows.length)addText(localRight,y0+10,'Tap routes illustrative','hr-schematic-station','end');
    const flowLine=svg('line',{x1:x,y1:cy,x2:x+dir*widths[groupIndex]*hScale,y2:cy,class:'hr-schematic-center'});
    for (const [i,part] of group.parts.entries()) {
      if (countN(part.l)>0) {
        const node=svg('path',{d:hShape(x,cy,dir,24,part),class:`hr-schematic-horn hr-color-${i%2}`,'data-horn-segment':String(i+1),'data-length-cm':countN(part.l),'data-area-start-cm2':countN(part.a),'data-area-end-cm2':countN(part.b)});
        node.append(svg('title',{},`S${i+1}–S${i+2} ${part.profile||'section'}: ${lengthLabel(countN(part.l),units)}, ${areaLabel(countN(part.a),units)} to ${areaLabel(countN(part.b),units)}`));
        model.append(node);
      }
      x+=dir*countN(part.l)*hScale;
      positions.push(x);
    }
    model.append(flowLine);
    for (const [i,pos] of positions.entries()) {
      const step = Math.max(1,Math.ceil(positions.length/16));
      const nonOverlapping = i===0 || i===positions.length-1 ||
        ((Math.abs(pos-positions[0])>19) && (Math.abs(pos-positions.at(-1))>19) &&
          i%step===0 && Math.abs(pos-positions[Math.max(0,i-step)])>25);
      if (nonOverlapping) addText(pos,cy+diam*vScale/2+16,template.mode==='paraflex'?String(i+1):`S${i+1}`,'hr-schematic-station','middle');
    }
    const taps = groupIndex===0 ? (state.taps ?? template.taps ?? []) : [];
    const sideEntry = rearGroup(group) ? getValue('rearentrystation') :
      /front/.test(grouping(group)) ? getValue('frontentrystation') : 0;
    const stations = new Map();
    function mark(station, owner) {
      if (!Number.isInteger(Number(station)) || !isNum(positions[station-1])) return;
      if (!stations.has(station)) stations.set(station,[]);
      if (owner) stations.get(station).push(owner);
    }
    if (groupIndex===0 && taps.length && mounts.length) {
      for (const {pair,index,mount} of tapLabels) {
        pair?.forEach(n=>mark(n,`Mount ${index}${mount==='isobaric'?' (isobaric)':''}`));
      }
    } else if (taps.length) taps.forEach(n=>mark(n));
    else if (template.mode!=='paraflex'&&(groupIndex===0 || rearGroup(group)))
      mark(sideEntry || getValue('entrystation','offsetstation','driverstation') || 1);
    const stationRadius=station=>{
      const before=group.parts[station-2],after=group.parts[station-1];
      return Math.max(before?profileRadius(before,1):0,after?profileRadius(after,0):0)*physicalScale;
    };
    for (const [station,owners] of stations) {
      const pos=positions[station-1],r=stationRadius(station);
      const tip=owners.length?`S${station} · ${owners.join(', ')}`:`S${station}`;
      const marker=svg('g',{'data-driver-station':String(station),'aria-label':tip});
      marker.append(svg('title',{},tip),
        svg('line',{x1:pos,x2:pos,y1:cy-r,y2:cy+r,class:'hr-horn-station-plane'}),
        svg('line',{x1:pos-3,x2:pos+3,y1:cy-r,y2:cy-r,class:'hr-horn-tap-aperture'}));
      if(!pairRows.length)marker.append(svg('text',{x:pos,y:cy-r-4,class:'hr-schematic-station','text-anchor':'middle'},'Feed S'+station));
      model.append(marker);
    }
    for(const [i,entry] of pairRows.entries()){
      const [a,b]=entry.pair.map(n=>positions[n-1]);
      const frontY=cy-stationRadius(entry.pair[0]),backY=cy-stationRadius(entry.pair[1]);
      const cx=Math.min(RIGHT-driverDepth*physicalScale/2,Math.max(M+driverDepth*physicalScale/2,(a+b)/2));
      drawTapDriver(cx,y0+36+driverOuter*physicalScale/2+i*tapHeight,a,b,frontY,backY,entry);
    }
    readouts.push({
      label:group.label,
      measurements:[
        ['Length',lengthLabel(widths[groupIndex],units)],
        ['Throat',areaLabel(countN(group.parts[0]?.a),units)],
        ['Mouth',areaLabel(countN(group.parts.at(-1)?.b),units)]
      ]
    });
    paths.set(group.id,{positions,cy,top:y0+12,bottom:cy+diam*vScale/2});
    rowBottom=Math.max(rowBottom,cy+diam*vScale/2+29);
    if(!compactColumns||col===1||groupIndex===usable.length-1){y0=rowBottom;rowBottom=y0;}
  }
  const stub = usable.find(g=>/stub/.test(grouping(g)));
  const stubStation=getValue('stubstation','stubjunction');
  if (stub && stubStation>0 && usable[0]!==stub) {
    const main=paths.get(usable[0].id), branch=paths.get(stub.id);
    const at=main?.positions[stubStation-1];
    if (isNum(at) && branch) {
      const x=branch.positions[0], y=branch.cy, elbow=branch.top-6;
      model.append(svg('path',{d:`M${at},${main.cy} V${elbow} H${x} V${y}`,class:'hr-schematic-connector',fill:'none'}));
      rows.push(`Stub joins S${stubStation}`);
    }
  }
  const directLayout=template.family==='direct'&&!usable.length?directSizeLayout({
    id:template.id,parts:geometry,autoLayout,driverArea,driverDimensions:state.hornrespDriver?.dimensionsCm,passiveArea,baffleArea,frontDepth,rearDepth
  }):null;
  if(directLayout && drawDirectSizeModel(model,directLayout,template.id,{
    lengthLabel:n=>lengthLabel(n,units),areaLabel:n=>areaLabel(n,units),volumeLabel:n=>volumeLabel(n,units)
  })){
    const dims=[];
    if(driverArea>0)dims.push(['Sd',areaLabel(driverArea,units,"driver:Sd")]);
    const driverMount=directLayout.mounts.find(m=>m.type==="driver");
    if(driverMount)dims.push(['Diameter'+(state.hornrespDriver?.dimensionsCm?.diameter?'':' (est.)'),lengthLabel(driverMount.diam,units,"driver:diameter")],
      ['Mounting depth'+(state.hornrespDriver?.dimensionsCm?.depth?'':' (est.)'),lengthLabel(driverMount.length,units,"driver:depth")]);
    if(baffleArea>0)dims.push(['Baffle',areaLabel(baffleArea,units,"param:baffle_area")]);
    if(rearDepth)dims.push(['Rear depth',lengthLabel(rearDepth,units,"param:rear_depth")]);
    if(frontDepth)dims.push(['Front depth',lengthLabel(frontDepth,units,"param:front_depth")]);
    if(dims.length)readouts.push({label:'Driver and baffle',measurements:dims});
    if(passiveArea>0)readouts.push({label:'Passive radiator',measurements:[['Area',areaLabel(passiveArea,units,"param:Sp1")]]});
    y0=directLayout.H;
  } else if (!usable.length && (driverArea>0 || baffleArea>0 || singleBox)) {
    const baffleHalf=getDiameter(baffleArea)*vScale/2;
    const chamberHalf=(singleBox?.diam??0)*vScale/2;
    const driverHalf=Math.max(5,getDiameter(driverArea)*vScale/2);
    const passiveHalf=Math.max(4,getDiameter(passiveArea)*vScale/2);
    const yHalf=Math.max(20,baffleHalf,chamberHalf,driverHalf,passiveArea>0?passiveHalf:0);
    const cy=y0+yHalf;
    const left=rearDepth*hScale, right=frontDepth*hScale;
    const chamberWidth=singleBox?Math.max(3,singleBox.depth*hScale):0;
    const portWidth=boxPort?Math.max(3,boxPort.depth*hScale):0;
    const driverX=singleBox?(W-chamberWidth-portWidth)/2:(W-left-right)/2+left;
    const face=(x,y,h,id)=>{
      const lip=Math.min(9,h*.45), neck=lip*.48;
      model.append(svg('path',{d:`M${x-lip},${y-h*.46} H${x-neck} L${x},${y-h} V${y+h} L${x-neck},${y+h*.46} H${x-lip} Z`,
        class:'hr-schematic-driver','data-component':id}));
    };
    const wall=(x1,y1,x2,y2)=>model.append(svg('line',{x1,y1,x2,y2,class:'hr-schematic-baffle'}));
    if(singleBox){
      model.append(svg('rect',{x:driverX,y:cy-chamberHalf,width:chamberWidth,height:chamberHalf*2,
        class:'hr-schematic-chamber','data-component':singleBox.id}));
      const end=driverX+chamberWidth;
      if(boxPort){
        const ph=boxPort.diam*vScale/2;
        model.append(svg('rect',{x:end,y:cy-ph,width:portWidth,height:ph*2,rx:1,
          class:'hr-schematic-port','data-component':boxPort.id}));
      }
      if(passiveArea>0){
        face(end,cy,passiveHalf,'passive-radiator');
        readouts.push({label:'Passive radiator',measurements:[['Area',areaLabel(passiveArea,units,"param:Sp1")]]});
      }
    } else if(baffleArea>0 || template.id==='infinite_baffle'){
      const half=baffleArea>0?Math.max(4,baffleHalf):31;
      if(half>driverHalf){
        wall(driverX,cy-half,driverX,cy-driverHalf);
        wall(driverX,cy+driverHalf,driverX,cy+half);
      }
      if(left||right) for(const yy of [cy-half,cy+half])wall(driverX-left,yy,driverX+right,yy);
    }
    const dims=[];
    if(driverArea>0){face(driverX,cy,driverHalf,'driver');dims.push(['Sd',areaLabel(driverArea,units,"driver:Sd")]);}
    if(baffleArea>0)dims.push(['Baffle',areaLabel(baffleArea,units,"param:baffle_area")]);
    if(rearDepth)dims.push(['Rear depth',lengthLabel(rearDepth,units,"param:rear_depth")]);
    if(frontDepth)dims.push(['Front depth',lengthLabel(frontDepth,units,"param:front_depth")]);
    if(dims.length)readouts.unshift({label:'Driver and baffle',measurements:dims});
    y0=cy+yHalf+12;
  }
  if (geometry.length) {
    // On horn records, additional chambers and ducts are dimensioned on the
    // same scale in a separate measured-parts row: the solver specifies their
    // geometry and acoustic connection, not a unique cabinet packing.
    if (!directLayout && !usable.length && !singleBox && driverArea>0) y0+=9;
    let x=M,rowH=0;
    if(usable.length){
      addText(M,y0+11,'Measured chamber / duct sections · layout not specified','hr-schematic-station');
      y0+=21;
    }
    for (const obj of geometry) {
      const effectiveWidth=usable.length?Math.max(0,obj.depth*hScale):Math.max(4,obj.depth*hScale);
      const reserved=Math.max(48,effectiveWidth+16);
      if (!directLayout && x+effectiveWidth>RIGHT && x!==M) { y0+=rowH+26;x=M;rowH=0; }
      const h=usable.length?obj.diam*vScale:Math.max(4,obj.diam*vScale);
      const [quantityKey,lengthKey]=componentKeys(obj);
      const detail=obj.kind==='port' ? `${areaLabel(obj.area,units,quantityKey)} × ${lengthLabel(obj.depth,units,lengthKey)}` :
        `${volumeLabel(obj.volume,units,quantityKey)} · ${lengthLabel(obj.depth,units,lengthKey)} deep`;
      if (!usable.length) {
        if(!singleBox&&!directLayout){
          const box=svg('rect',{x,y:y0,width:effectiveWidth,height:h,rx:obj.kind==='port'?3:0,
            class:`hr-schematic-${obj.kind}`,'data-component':obj.id});
          box.append(svg('title',{},`${obj.label}: ${detail}`));
          model.append(box);
          x+=reserved;
          rowH=Math.max(rowH,h);
        }
        readouts.push({label:obj.label,measurements:obj.kind==='port'
          ? [['Area',areaLabel(obj.area,units,quantityKey)],['Length',lengthLabel(obj.depth,units,lengthKey)]]
          : [['Volume',volumeLabel(obj.volume,units,quantityKey)],['Depth',lengthLabel(obj.depth,units,lengthKey)]]});
      }else {
        const box=svg('rect',{x,y:y0,width:effectiveWidth,height:h,
          class:`hr-schematic-${obj.kind}`,'data-component':obj.id,'data-depth-cm':obj.depth,'data-diameter-cm':obj.diam});
        box.append(svg('title',{},obj.label+': '+detail));model.append(box);
        addText(x,y0+h+13,obj.label,'hr-schematic-station');
        readouts.push({label:obj.label,measurements:obj.kind==='port'
          ? [['Area',areaLabel(obj.area,units,quantityKey)],['Length',lengthLabel(obj.depth,units,lengthKey)]]
          : [['Volume',volumeLabel(obj.volume,units,quantityKey)],['Depth',lengthLabel(obj.depth,units,lengthKey)]]});
        x+=reserved;rowH=Math.max(rowH,h);
        rows.push(`${obj.label}: ${detail}`);
      }
    }
    if (!directLayout) y0+=rowH+(usable.length?24:12);
  }
  if (!rows.length && !readouts.length) {
    container.replaceChildren(html('p','hr-visual-empty','This topology has no dimensional geometry to draw yet.'));
    return;
  }
  model.setAttribute('viewBox',`0 0 ${W} ${Math.max(90,y0)}`);
  const figure = html('figure','hr-schematic-figure');
  // Size the viewport by topology, not by the current dimensions. A numeric
  // edit must not change the height of the diagram above all editor fields.
  const singleLayout=['sealed','bass-reflex','passive-radiator'].includes(template.id);
  const componentSlots=(template.params||[]).filter(p=>/^(Vc\d+|Vrc|Ap\d*|Apt)$/.test(p.key)).length;
  figure.dataset.modelRows=String(Math.max(1,Math.min(3,(template.sections||[]).length||(singleLayout?1:Math.ceil(componentSlots/2)))));
  figure.append(model);
  if(directLayout&&template.id==='bp6s')figure.append(html('p','hr-schematic-model-note','Series bandpass: P2 joins C2 and C1; P1 alone vents C1 to outside air. Ducts use the entered area and centreline length; mitred bends and minimum half-bore mouth clearance are layout assumptions.'));
  if(directLayout?.autoLayout)figure.append(html('p','hr-schematic-model-note','Auto layout: preview-only chamber depths and driver placement. Modeled chamber depths and driver offsets remain unchanged. '+directLayout.chambers.map(c=>c.part.label+' '+lengthLabel(c.part.depth,units)+' deep').join(' · ')+'.'));
  if(directLayout?.assumedWidth!==null&&directLayout?.assumedWidth!==undefined)
    figure.append(html('p','hr-schematic-model-note','Rectangular chamber sections · assumed internal width '+lengthLabel(directLayout.assumedWidth,units)+(directLayout.autoLayout?'. Volumes are unchanged.':'. Volumes and depths are unchanged.')));
  if(directLayout&&directLayout.assumedWidth===null&&directLayout.chambers.length)
    figure.append(html('p','hr-schematic-model-note','Equivalent circular chamber sections · illustrative cabinet placement.'));
  if(directLayout&&(!state.hornrespDriver?.dimensionsCm?.diameter||!state.hornrespDriver?.dimensionsCm?.depth))figure.append(html('p','hr-schematic-fit-warning','Driver size estimated; enter measured diameter and mounting depth to check fit. Cabinet thickness and displacement are excluded.'));
  if(directLayout?.notes.length)figure.append(html('p','hr-schematic-fit-warning','Illustrative layout needs a different partition or duct route: '+directLayout.notes.join(' ')));
  if(usable.length)figure.append(html('p','hr-schematic-model-note',template.mode==='paraflex'
    ?'One physical scale. Section-local station numbers; use System Topology for the actual Paraflex connections. Cabinet folding is not specified.'
    :'One physical scale for the unfolded horn and measured sections. Driver/tap routing and cabinet folding are not construction geometry.'));
  if (readouts.length || mounts.length) {
    const caption = html('figcaption','hr-schematic-readouts');
    for (const group of readouts) {
      const panel = html('div','hr-schematic-readout');
      if (readouts.length>1) panel.append(html('p','hr-schematic-readout-path',group.label));
      const measures = html('dl','hr-schematic-measures');
      measures.dataset.measureCount=String(group.measurements.length);
      if (readouts.length>1) measures.setAttribute('aria-label',group.label);
      for (const [label,value] of group.measurements) {
        const measure = html('div','hr-schematic-measure');
        const number=html('dd','',value);number.title=value;
        measure.append(html('dt','',label),number);
        measures.append(measure);
      }
      panel.append(measures);
      caption.append(panel);
    }
    if (mounts.length) {
      const info=html('div','hr-schematic-drivers');
      info.append(html('p','hr-schematic-readout-path',
        `${coneCount} ${coneCount===1?'driver':'drivers'} · ${arrangement.wiring==='series'?'Series':'Parallel'} mounts${arrangement.sharedChambers?' · Shared chambers':''}`));
      const list=html('ul','hr-schematic-driver-taps');
      list.setAttribute('aria-label','Driver mounts in the acoustic model');
      for (const {mount,index,pair,coilWiring} of tapLabels) {
        list.append(html('li','',`M${index}: ${pair?pair.map(n=>'S'+n).join(' / ')+' · ':''}${mount==='isobaric'?'Isobaric pair, '+coilWiring+' coils':'Single'}`));
      }
      info.append(list);
      caption.append(info);
    }
    figure.append(caption);
  }
  if (rows.length) {
    const summary = html('ul','hr-visual-sr');
    summary.setAttribute('aria-label','System model component dimensions');
    for (const row of rows) summary.append(html('li','',row));
    container.replaceChildren(figure,summary);
  } else {
    container.replaceChildren(figure);
  }
}
