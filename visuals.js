const {createCabinetComparisonCache}=await import(new URL("./cabinet-comparison-cache.js"+new URL(import.meta.url).search,import.meta.url));
const {directIntent,planCabinets}=await import(new URL("./cabinet-contract.js"+new URL(import.meta.url).search,import.meta.url));
const {DEFAULT_MODEL_FOOTPRINT,modelGridMetrics,setupModelCard}=await import(new URL("./model-card.js"+new URL(import.meta.url).search,import.meta.url));
const {GRAPH_STANDARD,traceMarkerKind}=await import(new URL("./graph-standard.js"+new URL(import.meta.url).search,import.meta.url));
const {createPlotMenu,createTraceMenuRow,createTraceToggle,traceReadoutSlot,layoutTraceLegend,zoomAxisRange,axisZoomHit,calculatedFrequencyDomain,formatStandardGraphValue,compactAxisNumber,zoomStandardVertical,fixedVerticalTicks,standardVerticalTicks,verticalTickStep,formatVerticalTick,centeredAutomaticAxis,createAxisWheelController,zeroOnlyVelocityTraceIds,restingGraphSummary,primaryGraphTrace}=await import(new URL("./graph-controls.js"+new URL(import.meta.url).search,import.meta.url));
export {zoomAxisRange,axisZoomHit,calculatedFrequencyDomain};
const {drawAcousticModel}=await import(new URL("./acoustic-model-view.js"+new URL(import.meta.url).search,import.meta.url));
const {drawStraightDirectFallback,drawDimensionedDirectReference}=await import(new URL("./straight-direct-fallback.js"+new URL(import.meta.url).search,import.meta.url));
const {drawFoldedSeriesReference}=await import(new URL("./folded-series-reference.js"+new URL(import.meta.url).search,import.meta.url));
const {getClassicTopologyDiagram}=await import(new URL("./topology-diagram-data.js"+new URL(import.meta.url).search,import.meta.url));
const {renderTopologyDiagram}=await import(new URL("./topology-diagram.js"+new URL(import.meta.url).search,import.meta.url));
const {schematicFitBadges}=await import(new URL("./fit-diagnostics.js"+new URL(import.meta.url).search,import.meta.url));
const {fitFingerprint,requestFitRecommendation,cancelFitRecommendation}=await import(new URL("./fit-recommendation-client.js"+new URL(import.meta.url).search,import.meta.url));
const {time:perfTime}=await import(new URL("./perf-debug.js"+new URL(import.meta.url).search,import.meta.url));
const {normalizePortRouting}=await import(new URL("./port-routing-preferences.js"+new URL(import.meta.url).search,import.meta.url));
const {drawResponsiveConnectedHorn}=await import(new URL("./responsive-connected-horn.js"+new URL(import.meta.url).search,import.meta.url));
const {pathScope,stationControlLabel}=await import(new URL("./model-labels.js"+new URL(import.meta.url).search,import.meta.url));
const {selectMaximumSplCurves,XMAX_LIMIT_ID,PMAX_LIMIT_ID,VOLTAGE_LIMIT_ID,MAXIMUM_SPL_ID}=await import(new URL("./maximum-spl.js"+new URL(import.meta.url).search,import.meta.url));
const {PORT_COMPRESSION_LIMIT_ID}=await import(new URL("./port-compression.js"+new URL(import.meta.url).search,import.meta.url));
const {groupDelayWithFlight}=await import(new URL("./group-delay.js"+new URL(import.meta.url).search,import.meta.url));
const {annotateStations}=await import(new URL("./station-annotations.js"+new URL(import.meta.url).search,import.meta.url));
const {drawTappedCutaway}=await import(new URL("./tapped-cutaway.js"+new URL(import.meta.url).search,import.meta.url));
const {drawConnectedHornExample}=await import(new URL("./cabinet-preview.js"+new URL(import.meta.url).search,import.meta.url));
const {drawParaflexCutaway}=await import(new URL("./paraflex-cutaway.js"+new URL(import.meta.url).search,import.meta.url));
const {drawDriverProfile}=await import(new URL("./schematic-driver-art.js"+new URL(import.meta.url).search,import.meta.url));
const {GRAPH_CATALOG,graphSettingsOrder,defaultGraphVisibility,normalizedGraphVisibility,defaultGraphOrder,normalizedGraphOrder,moveGraphOrder}=await import(new URL("./graph-catalog.js"+new URL(import.meta.url).search,import.meta.url));
const {effectiveGraphRange,graphRangeRule}=await import(new URL("./graph-range-rules.js"+new URL(import.meta.url).search,import.meta.url));
const {createGraphSettings}=await import(new URL("./graph-settings.js"+new URL(import.meta.url).search,import.meta.url));
const {createGraphRowHeightController,withGraphScrollPosition}=await import(new URL("./graph-row-heights.js"+new URL(import.meta.url).search,import.meta.url));
const {sharedTapLayout}=await import(new URL("./horn-shared-tap.js"+new URL(import.meta.url).search,import.meta.url));
const {hornLayout}=await import(new URL("./horn-size-layout.js"+new URL(import.meta.url).search,import.meta.url));
const {proposeAutoDepth}=await import(new URL("./auto-depth.js"+new URL(import.meta.url).search,import.meta.url));
const {directSizeLayout,drawDirectSizeModel}=await import(new URL("./direct-size-model.js"+new URL(import.meta.url).search,import.meta.url));
const {resolveUnit}=await import(new URL("./unit-preferences.js"+new URL(import.meta.url).search,import.meta.url));
const NS = 'http://www.w3.org/2000/svg';
const panels=GRAPH_CATALOG.map(g=>[g.id,g.label]);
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
export const axisNumberLabel=compactAxisNumber;
const hzLabel = (hz, showUnit=false) => hz >= 1000
  ? `${axisNumberLabel(hz/1000)}${showUnit?'kHz':'k'}`
  : (hz<10?String(Math.round(hz*2)/2):axisNumberLabel(hz))+(showUnit?' Hz':'');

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
    if(value<10&&Math.abs(value*2-Math.round(value*2))>1e-8)return;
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

function autoTicks(low,high,targetTicks){return standardVerticalTicks(low,high,targetTicks);}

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

/** Auto SPL scale: mean of the highest tenth of finite samples in the
 * displayed frequency band; compare uses the loudest record's primary SPL.
 * Keep the requested 50 dB window even for narrow peaks or deep nulls. */
export function splAxis(traces,start,end,panel='power') {
  const stats=statsFor(traces.filter(t=>t.unit==='dB'),start,end);
  // Maximum SPL uses the combined limiting envelope as its main response,
  // just as Power response uses SPL rather than supplementary outlet curves.
  const primaryId=panel==='maximum-spl'?MAXIMUM_SPL_ID:'spl';
  const primary=stats.find(s=>s.trace.id===primaryId);
  const comparison=stats.filter(s=>s.trace.sourceTraceId===primaryId && Number.isInteger(s.trace.comparisonIndex));
  const fallback=panel==='maximum-spl'&&stats.length?Math.max(...stats.map(s=>s.upperTenth)):stats[0]?.upperTenth;
  const anchor=comparison.length?Math.max(...comparison.map(s=>s.upperTenth)):primary?.upperTenth??fallback??15;
  const high=Math.ceil((anchor+5)/5)*5,low=high-50;
  return {low,high,ticks:standardVerticalTicks(low,high,5,5)};
}

/** Group delay displays the true largest signed magnitude in the
 * selected frequency band. Unlike SPL's deliberate top-tenth window, a
 * very narrow delay spike must remain visible on this mirrored axis. */
export function groupDelayAxis(traces,start,end){
  let extent=0;
  for(const trace of traces)for(let i=Math.max(0,start);i<=end;i++){
    const value=trace.values[i];if(isNum(value))extent=Math.max(extent,Math.abs(value));
  }
  extent=extent||1;
  return {low:-extent,high:extent,ticks:standardVerticalTicks(-extent,extent)};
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
  return {low,high,ticks:standardVerticalTicks(low,high,targetTicks)};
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
export function createPlots(container,{editAxes,initialVisibility,onVisibilityChange,initialOrder,onOrderChange,onAxesChange,onMaximumOutputChange,modelTile,settingsTrigger,getRemember,setRemember,getSyncTrace=()=>true,setSyncTrace,resetAxes,getRangeRules=()=>[],setRangeRules,getFrequencyLimits=()=>({min:10,max:40000}),getValueFormat=()=>'engineering',getGraphPrecision=()=>({}),getImageExportReady=()=>true}={}) {
  const fmt=(value,unit,panel,range)=>formatStandardGraphValue(value,unit,{panel,range,mode:getValueFormat(),precision:getGraphPrecision()});
  const grid = html('div', 'hr-plot-grid');
  const emptyGrid = html('p', 'hr-visual-empty', 'All graphs are hidden. Open Graph settings to show one.');
  emptyGrid.hidden = true;
  container.classList.add('hr-plot-dashboard');
  container.replaceChildren(grid, emptyGrid);
  let graphSettings=null;
  if(!settingsTrigger){settingsTrigger=html('button','hr-graph-settings-trigger','Graph settings');settingsTrigger.type='button';container.prepend(settingsTrigger);}
  // System Model is a sibling section, not a graph or graph-toggle target.
  const workspace=container.closest?.('.chart-workspace');
  let modelFootprint=DEFAULT_MODEL_FOOTPRINT,modelMenu=null;
  const rowHeights=createGraphRowHeightController({workspace,grid,modelTile,getFootprint:()=>modelFootprint});
  const charts = new Map();
  const visibility = new Set(normalizedGraphVisibility(initialVisibility));
  let graphOrder=normalizedGraphOrder(initialOrder);
  const muted = new Set();
  const seenTraces = new Set();
  const enabledOutlets=new Set();
  const outletKey=t=>JSON.stringify([t.comparisonRecordId??null,t.outletMode]);
  const visibilityKey=(panel,t)=>panel==='power'&&t.outletRole?'power:outlet:'+outletKey(t):panel+':'+t.id;
  const unitsByPanel = new Map();
  let result = null;
  let points = [];
  let start = 0, end = -1, cursor = -1,cursorOwner=null;
  let lo = 0, hi = 0;
  let axisConfig = {frequency:{min:null,max:null},vertical:{}};
  const axisWheel=createAxisWheelController();
  let bandRestricted=false, phaseFlight=false,delayFlight=false;
  const maxLimits={voltageEnabled:true,voltageLimit:320,portCompressionEnabled:false,portCompressionMargin:0};
  let maximumOutputEnabled=false;
  const maxModeTitle='Applies limits to all curves; Eg is unchanged.';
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
      chart.size = {w,h};
      chart.paint?.();
    }
    setCursor(cursor);
  }) : null;

  for (const [id, label] of panels) {
    const tile = html('section', 'hr-plot');
    tile.dataset.panel=id;
    tile.setAttribute('aria-label', label);
    const header = html('div', 'hr-plot-header');
    const heading = html('h3', 'hr-plot-heading', label);
    if (id==='phase') heading.title='Phase relative to amplifier input; no room correction.';
    if (id==='group-delay') heading.title='Unwrapped acoustic phase; excludes common flight time by default. Automatic bounds include the largest absolute delay in the displayed frequency band.';
    if (id==='maximum-spl') heading.title='Linear ceiling from excursion and power; no nonlinear compression.';
    if (id==='acoustic-impedance') heading.title='Pressure ÷ volume velocity at a horn station; complex acoustic ohms.';
    if (id==='driver-power') heading.title='Electrical input excludes amplifier losses; efficiency is output ÷ input.';
    if (id==='apparent-driver-power') heading.title='Apparent: nominal resistive-load watts, not VA. Driver: actual real watts delivered.';
    const readout = html('output', 'hr-plot-readout');
    readout.setAttribute('aria-live', 'off');
    const unitSelect = html('select', 'hr-plot-units editor-select hr-format-control');
    unitSelect.setAttribute('aria-label', `${label} chart quantity`);
    unitSelect.addEventListener('change', () => {
      unitsByPanel.set(id, unitSelect.value);
      redraw(id);graphSettings?.refresh();
    });
    const {menu,trigger,options,axisButton,menuTraces}=createPlotMenu(document,label,trigger=>{const chart=charts.get(id);if(typeof editAxes==='function')editAxes(id,chart?.unit,trigger);});
    axisButton.hidden=true;menu.hidden=false;
    if(id==='power')options.append(menuTraces);
    if(id==='phase'){
      const {row}=createTraceMenuRow(document,'Include 1 m flight time',phaseFlight,on=>{phaseFlight=on;redraw(id);});
      row.title='Common 1 m travel time; relative outlet delays unchanged.';
      options.append(row);
    }
    const limitControls={};
    if(id==='maximum-spl'){
      // Use the shared focus-safe menu row. A raw label text click can
      // move focus outside <details>, closing the menu before the native
      // label activation sends its change event.
      const {row:applyRow,check:applyCheck}=createTraceMenuRow(document,'Apply maximum output to all graphs',maximumOutputEnabled,on=>updateMaxMode(on));
      maxModeCheck=applyCheck;
      applyRow.title=maxModeTitle;
      options.append(applyRow);
      for(const [key,label] of [["xmaxEnabled","Apply Xmax (excursion) limit"],["pmaxEnabled","Apply Pmax (power) limit"]]){
        const {row,check}=createTraceMenuRow(document,label,maxLimits[key]??true,on=>{
          maxLimits[key]=on;updateMaxMode(maximumOutputEnabled);
        });
        row.title='Limits maximum SPL; individual curves are optional.';
        limitControls[key]=check;
        options.append(row);
      }
    }
    if(id==='group-delay'){
      const {row}=createTraceMenuRow(document,'Include 1 m flight time',delayFlight,on=>{delayFlight=on;redraw(id);});
      options.append(row);
    }
    // Trace visibility is always available in the retained checkbox legend.
    header.append(heading,readout,unitSelect,menu);
    menu.addEventListener('toggle',()=>{
      if (!menu.open) return;
      for (const c of charts.values()) if (c.menu!==menu) c.menu.open=false;
      if(modelMenu)modelMenu.open=false;
    });
    const figure = html('div', 'hr-plot-figure');
    const legend = html('div', 'hr-plot-legend hr-retained-trace-legend');
    legend.setAttribute('role', 'group');
    legend.setAttribute('aria-label', `${label} traces`);
    tile.append(header, figure, legend);
    rowHeights?.attach(tile,label);
    grid.append(tile);
    const chart = {label, tile, header, readout, unitSelect, figure, legend, traces:[], marks:[],
      menu, menuTraces, axisButton,limitControls,
      clipId:`hr-plot-clip-${++clipSerial}`,size:{...defaultChartSize}};
    charts.set(id, chart);
    observedFigures.set(figure,chart);
    sizes?.observe(figure);
  }

  function setGraphOrder(next,notify=true){
    graphOrder=normalizedGraphOrder(next);
    // Move the existing nodes, rather than recreate charts or change the
    // sibling System Model. DOM/tab order matches visual ordering.
    for(const id of graphOrder)grid.append(charts.get(id).tile);
    rowHeights?.schedule();
    graphSettings?.refresh();
    if(notify)onOrderChange?.([...graphOrder]);
  }
  function syncVisibility(notify=true){
    for (const [key, chart] of charts) {
      const on = graphAvailable(key,result)&&visibility.has(key);
      chart.tile.hidden = !on;
      if (!on) chart.menu.open=false;
    }
    updateGridCount();
    graphSettings?.refresh();
    if(notify)onVisibilityChange?.([...visibility]);
  }
  function setVisibility(id, show, notify=true) {
    if (!charts.has(id)) return;
    if (show ?? !visibility.has(id)) visibility.add(id);
    else visibility.delete(id);
    syncVisibility(notify);
    if(result&&getSyncTrace())refreshDomain(points[cursor]);
  }
  function restoreDefaults(){
    visibility.clear();
    for(const id of defaultGraphVisibility())visibility.add(id);
    syncVisibility();
    if(result&&getSyncTrace())refreshDomain(points[cursor]);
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
      const words=['one','two','three'];
      const footprint=modelGridMetrics(visibleCount,hasModel,modelFootprint,2);
      workspace.dataset.modelFootprint=modelFootprint;
      workspace.style.setProperty('--hr-model-width',String(footprint.width));
      workspace.style.setProperty('--hr-model-height',String(footprint.height));
      for(const [index,word] of words.entries())workspace.style.setProperty('--hr-tile-rows-'+word,String(modelGridMetrics(visibleCount,hasModel,modelFootprint,index+1).rows));
    }
    grid.hidden=visibleCount===0;
    emptyGrid.hidden=visibleCount!==0;
    rowHeights?.schedule();
  }
  function setModelVisible(show){
    if(modelTile)modelTile.hidden=!show;
    updateGridCount();
  }
  if(modelTile){
    modelMenu=setupModelCard(modelTile,{onFootprintChange:next=>{modelFootprint=next;updateGridCount();},onOpen:()=>{for(const c of charts.values())c.menu.open=false;}});
  }
  graphSettings=createGraphSettings({
    trigger:settingsTrigger,definitions:graphSettingsOrder(),getVisibility:()=>[...visibility],isAvailable:id=>graphAvailable(id,result),
    setVisible:setVisibility,restoreDefaults,getAxisConfig:()=>axisConfig,
    getOrder:()=>[...graphOrder],moveGraph:(id,direction)=>setGraphOrder(moveGraphOrder(graphOrder,id,direction)),
    resetOrder:()=>setGraphOrder(defaultGraphOrder()),resetRowHeights:rowHeights?()=>rowHeights.reset():undefined,
    getGraphUnit:id=>charts.get(id)?.unit,editAxes,getRemember,setRemember,getSyncTrace,setSyncTrace,resetAxes,getRangeRules,setRangeRules
  });
  setGraphOrder(graphOrder,false);
  syncVisibility(false);
  function setCursor(idx,source=null) {
    cursor = idx;cursorOwner=idx<0?null:source??cursorOwner;
    for (const [id,chart] of charts) {
      const resting=idx<0||(!getSyncTrace()&&id!==cursorOwner);
      const active = !resting&&chart.line && idx >= (chart.domainStart??start) && idx <= (chart.domainEnd??end);
      const primary=primaryGraphTrace(id,chart.marks.map(m=>m.trace),idx);
      const value=primary?.values?.[idx],frequency=active?Math.round(points[idx])+' Hz':'';
      const formatted=active&&isNum(value)?fmt(value,primary.unit,id,chart.marks.find(m=>m.trace===primary)?.axis):'';
      chart.readout.textContent=active?frequency+(formatted?' · '+formatted:''):chart.marks.length&&resting?(chart.marks.find(x=>x.summary.label)?.summary.label??''):'';
      chart.readout.title=formatted?frequency+' · '+chartTraceLabel(id,primary.label)+': '+formatted:resting&&chart.marks.length?(chart.marks.find(x=>x.summary.label)?.summary.title??''):'';
      if (chart.line) {
        chart.line.setAttribute('visibility', active ? 'visible' : 'hidden');
        if (active) {
          const x = chart.xScale(points[idx]);
          chart.line.setAttribute('x1', x);
          chart.line.setAttribute('x2', x);
        }
      }
      for (const {marker, trace, valueNode, y, axis, summary} of chart.marks) {
        const mean=summary.value;
        const n = trace.values?.[idx];
        const available = active && isNum(n);
        const show = !!marker && available && n>=axis.low && n<=axis.high;
        const binding=trace.bindingConstraint?.[idx];
        const bindingText=binding?(binding==='both'?'Xmax/Pmax':binding==='xmax'?'Xmax':binding==='pmax'?'Pmax':binding==='voltage'?'Voltage':binding==='port'?'Port compression (est.)':'Multiple limits'):'';
        valueNode.textContent = available ? fmt(n,trace.unit,id,axis) : resting&&isNum(mean)?fmt(mean,trace.unit,id,axis):'';
        valueNode.title=resting&&isNum(mean)?summary.title+': '+valueNode.textContent:valueNode.textContent+(available&&bindingText?' · '+bindingText:'');marker?.setAttribute('visibility', show ? 'visible' : 'hidden');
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

  function refreshImageExportButtons(chart=null){
    for(const item of chart?[chart]:charts.values()){
      const ready=!!item.renderForImage&&!!item.paintedAxes&&!!item.figure.querySelector('.hr-chart-svg')&&getImageExportReady();
      for(const button of item.menu.querySelectorAll('[data-graph-image-resolution]')){
        button.disabled=!ready;
        button.title=ready?'':'Wait for a complete calculation of the selected response.';
      }
    }
  }

  function redraw(id,domain={lo,hi,start,end},traceOnly=false) {
    return withGraphScrollPosition(workspace||container,()=>redrawContents(id,domain,traceOnly));
  }

  function redrawContents(id,domain,traceOnly) {
    let {lo,hi,start,end}=domain;
    const chart = charts.get(id);
    chart.line = null;
    chart.marks = [];
    chart.hoveredLegendTrace=null;chart.legendTraceNodes=[];chart.legendTraceLayer=null;
    chart.paint = null;chart.renderForImage=null;chart.paintedAxes=null;
    for(const button of chart.menu.querySelectorAll('[data-graph-image-resolution]'))button.disabled=true;
    chart.figure.replaceChildren();
    chart.legend.replaceChildren();
    // A curve checkbox does not change the plot catalog or its row size.
    if(!traceOnly)rowHeights?.schedule();
    chart.readout.textContent = '';
    const traceMenuScroll=chart.menuTraces.scrollTop;
    chart.menuTraces.replaceChildren();
    let sources=result?.charts?.[id]??[];
    if (id==='power') {
      sources=sources.filter(t=>t.unit==='dB');
      const outlets=sources.filter(t=>t.outletRole==='individual'&&t.values?.some(isNum));
      chart.menuTraces.hidden=outlets.length===0;
      if(outlets.length)chart.menuTraces.append(html('strong','hr-plot-menu-outlet-title','Individual outlets'));
      for(const trace of outlets){
        const key=outletKey(trace);
        const {row}=createTraceMenuRow(document,trace.label,enabledOutlets.has(key),on=>{
          if(on){
            enabledOutlets.add(key);
            // Enabling the outlet adds an already-visible trace to the legend.
            muted.delete(visibilityKey(id,trace));seenTraces.add(visibilityKey(id,trace));
          }else enabledOutlets.delete(key);
          redraw(id);
          const replacement=[...chart.menuTraces.children].find(n=>n.dataset.outletKey===key);
          replacement?.querySelector('input')?.focus({preventScroll:true});
        });
        row.dataset.outletKey=key;
        chart.menuTraces.append(row);
      }
      sources=sources.filter(t=>t.outletRole!=='individual'||enabledOutlets.has(outletKey(t)));
    }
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
      dB: id==='maximum-spl'?'Maximum SPL (dB)':'Power response (dB)', W: id==='apparent-driver-power'?'Driver power (W)':'Input / output power (W)',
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
    chart.zeroOnly=id==='velocity'?zeroOnlyVelocityTraceIds(chart.traces):new Set();
    // A room profile or special stock model can leave the leading/trailing
    // points undefined. Clip this tile to its actual acoustic data span;
    // do not let it invent empty frequency extensions.
    const validIndices=points.map((f,i)=>i).filter(i=>i>=start&&i<=end&&chart.traces.some(trace=>isNum(trace.values[i])));
    const extent=validIndices.length?calculatedFrequencyDomain([points[validIndices[0]],points[validIndices.at(-1)]],lo,hi):null;
    if(extent){lo=extent.lo;hi=extent.hi;start=points.findIndex(f=>f>=lo*(1-1e-12));end=points.findLastIndex(f=>f<=hi*(1+1e-12));}
    else {start=-1;end=-1;}
    chart.domainStart=start;chart.domainEnd=end;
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
      const key = visibilityKey(id,trace);
      if (!seenTraces.has(key) && trace.defaultVisible === false && trace.outletRole!=='individual') muted.add(key);
      seenTraces.add(key);
    }
    const visible = [],legendEntries=[];
    const draw = svg('svg', {class: 'hr-chart-svg', preserveAspectRatio:'none',
      tabindex:0, role:'group', 'aria-label': `${chart.label}. Use left and right arrows to read values at different frequencies.`});
    for (const [i, trace] of chart.traces.entries()) {
      const key = visibilityKey(id,trace);
      const zeroOnly=chart.zeroOnly.has(trace.id);const on = !zeroOnly&&!muted.has(key);
      const compareIndex=Number.isInteger(trace.comparisonIndex) && trace.comparisonIndex>=0 ? trace.comparisonIndex : null;
      const paletteIndex = id==="maximum-spl"&&compareIndex===null&&(trace.sourceTraceId??trace.id)===MAXIMUM_SPL_ID?7:(compareIndex ?? i) % palette.length;
      const color = palette[paletteIndex];
      const traceColor = {'data-trace-color':paletteIndex+1};
      const within=trace.unit==='%'&&dualPower?2:Number.isInteger(trace.comparisonTraceIndex)?trace.comparisonTraceIndex:0;
      const dash = id==="maximum-spl"?maximumSplDash(trace):compareIndex===null
        ? dashes[Math.floor(i / palette.length) % dashes.length] || dashes[i % dashes.length]
        : dashes[(within+compareIndex%3+Math.floor(compareIndex/palette.length))%dashes.length];
      const label=chartTraceLabel(id,trace.label);
      const component=id==='acoustic-impedance'&&compareIndex===null?/^(S\d+) (resistance|reactance)$/i.exec(label):null;
      const compactLabel=component?component[1]+' '+(component[2].toLowerCase()==='resistance'?'R':'X'):null;
      const {button,valueNode}=createTraceToggle(document,{id:trace.id,label,compactLabel,on,color,paletteIndex:traceColor['data-trace-color'],checkbox:true,disabledReason:zeroOnly?'No particle velocity in the calculated range':null,dashed:Boolean(dash)&&id!=='maximum-spl',dotted:Boolean(dash)&&id==='maximum-spl',
        onHighlight:id=>highlightLegendTrace(chart,id),onToggle:next=>{if(next)muted.delete(key);else muted.add(key);redraw(id,undefined,true);const replacement=[...chart.legend.querySelectorAll('[data-trace-id]')].find(n=>n.dataset.traceId===trace.id);(replacement?.querySelector('input')||replacement||chart.menu.querySelector('summary'))?.focus({preventScroll:true});}});
      chart.legend.append(button);
      legendEntries.push({trace,valueNode,on});
      if (on) visible.push({trace,valueNode,color,dash,traceColor});
    }

    chart.menuTraces.scrollTop=traceMenuScroll;

    // Match SVG coordinates to the real figure dimensions. A 12px label is
    // 12px in every tile, without letterboxing as the graph layout reflows.
    const liveDraw=draw;
    chart.paint = (image=null) => perfTime("graph paint",()=>{
      const exporting=!!image,draw=image?.svg??liveDraw;
      const {w,h} = image??chart.size;
      const targetTicks=Math.max(4,Math.min(5,Math.floor((h-29)/31)));
      const traces=chart.traces.filter(t=>!chart.zeroOnly.has(t.id)&&(!dualPower||t.unit==='W'));
      const percentTraces=dualPower?chart.traces.filter(t=>t.unit==='%'):[];
      const percentAxis=exporting?chart.paintedAxes?.percentAxis:percentTraces.length?applyManualAxis(centeredAutomaticAxis(id,'%',yAxis(percentTraces,targetTicks,start,end),targetTicks),effectiveGraphRange(getRangeRules(),id,'%',axisConfig.vertical[id]?.['%']),targetTicks):null;
      const baseAuto=id==='power'&&unit==='dB' ? splAxis(traces,start,end) :
        id==='maximum-spl'&&unit==='dB' ? splAxis(visible.map(item=>item.trace),start,end,id) :
        id==='phase'&&unit==='°' ? {low:-180,high:180,ticks:fixedVerticalTicks(-180,180)} :
        id==='group-delay'&&unit==='ms' ? groupDelayAxis(traces,start,end) :
        yAxis(traces,targetTicks,start,end);
      const auto=centeredAutomaticAxis(id,unit,baseAuto,targetTicks);
      const xmax=id==="excursion"&&unit==="mm"&&isNum(result?.xmaxMm)&&result.xmaxMm>0?result.xmaxMm:null;
      const xmech=id==="excursion"&&unit==="mm"&&isNum(result?.xmechMm)&&result.xmechMm>0?result.xmechMm:null;
      const axis=exporting&&chart.paintedAxes?chart.paintedAxes.axis:applyManualAxis(auto,effectiveGraphRange(getRangeRules(),id,unit,axisConfig.vertical[id]?.[unit]),targetTicks);
      const l=exporting?52:GRAPH_STANDARD.plot.leftGutterPx;
      // Linked cursors share plot gutters, including a common right gutter
      // when the selected power/efficiency graph has a second Y axis.
      const linkedDual=getSyncTrace()&&visibility.has('driver-power')&&graphAvailable('driver-power',result);
      const r=exporting?(percentAxis?52:16):(percentAxis||linkedDual?GRAPH_STANDARD.plot.dualRightGutterPx:12),t=exporting?13:11,b=exporting?29:23;
      const innerW = Math.max(1,w-l-r), innerH = Math.max(1,h-t-b);
      const y = n => t + innerH * (axis.high-n)/(axis.high-axis.low);
      const percentY=n=>t+innerH*(percentAxis.high-n)/(percentAxis.high-percentAxis.low);
      const logLo=Math.log(lo), logSpan=Math.log(hi)-logLo;
      const xScale = n => l + innerW * (Math.log(n)-logLo) / logSpan;
      if(!exporting){
        chart.xScale=xScale;chart.axisBounds={l,innerW,t,innerH,w,h,low:axis.low,high:axis.high,percentAxis};
        chart.paintedAxes={axis,percentAxis};
      }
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
      for (const tick of axis.ticks) {
        if (tick < axis.low || tick > axis.high) continue;
        const yy=y(tick);
        addGrid(l,l+innerW,yy,yy,tick===0);
        draw.append(svg('text',{x:l-5,y:yy+4,'text-anchor':'end',class:'hr-chart-label','data-y-tick':tick},formatVerticalTick(tick,verticalTickStep(axis.ticks,axis.low,axis.high),{sign:['°','deg','ms','Pa·s/m³'].includes(unit)})));
      }
      if(percentAxis){
        for(const tick of percentAxis.ticks){
          if(tick<percentAxis.low||tick>percentAxis.high)continue;
          const yy=percentY(tick);
          draw.append(svg('line',{x1:l+innerW,x2:l+innerW+4,y1:yy,y2:yy,class:'hr-chart-gridline hr-chart-major'}));
          draw.append(svg('text',{x:l+innerW+7,y:yy+4,'text-anchor':'start',class:'hr-chart-label','data-percent-tick':tick},formatVerticalTick(tick,verticalTickStep(percentAxis.ticks,percentAxis.low,percentAxis.high))));
        }
        draw.append(svg('text',{x:w-4,y:h-6,'text-anchor':'end',class:'hr-chart-label hr-axis-unit'},'%'));
      }
      // Compact axis units in opposite corners leave the whole centre to the plot.
      draw.append(svg('rect',{x:l,y:t,width:innerW,height:innerH,fill:'none',class:'hr-chart-box'}));
      const defs=svg('defs');
      const clipId=exporting?'hr-export-clip-'+(++clipSerial):chart.clipId;
      const clip=svg('clipPath',{id:clipId,clipPathUnits:'userSpaceOnUse'});
      clip.append(svg('rect',{x:l,y:t,width:innerW,height:innerH}));
      defs.append(clip);
      const clipped=svg('g',{'clip-path':`url(#${clipId})`});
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
          const band=svg("rect",{x:xScale(a),y:t,width:xScale(b)-xScale(a),height:innerH,
            class:"hr-drive-limit-band","pointer-events":"none"});
          band.append(svg("title",{},`User-selected Xmax band: ${pretty(limitBand.min)}–${pretty(limitBand.max)} Hz`));
          clipped.append(band);
        }
      }
      if(!exporting){chart.marks=[];chart.legendTraceNodes=[];}
      const traceLayer=svg('g',{class:'hr-chart-trace-layer'});
      clipped.append(traceLayer);if(!exporting)chart.legendTraceLayer=traceLayer;
      for (const {trace,valueNode,color,dash,traceColor} of visible) {
        const traceAxis=dualPower&&trace.unit==='%'?percentAxis:axis;
        const traceY=dualPower&&trace.unit==='%'?percentY:y;
        const path = [];
        let pen = false, lastPhase;
        for (let j=start;j<=end;j++) {
          const value=trace.values[j];
          if (!isNum(value)||!isNum(points[j])||points[j]<=0) { pen=false; continue; }
          const xx=xScale(points[j]), yy=traceY(value);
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
          traceLayer.append(traceNode);if(!exporting)chart.legendTraceNodes.push({traceId:trace.id,node:traceNode});
        }
        if(exporting)continue;
        const markerKind=traceMarkerKind({dash,role:trace.semanticRole});
        const marker=markerKind==='none'?null:svg('circle',{r:GRAPH_STANDARD.markers.radiusPx,fill:color,stroke:color,class:'hr-chart-dot hr-cursor-'+markerKind,'data-cursor-marker':markerKind,'data-cursor-trace':trace.id,visibility:'hidden',...traceColor});
        const summary=restingGraphSummary(id,points,trace.values,start,end,{unit:trace.unit,circular:trace.unit==='°'});
        // A fixed, data-derived readout slot is sized once on paint, not on
        // pointer motion. Include extremes and representatives of each SI decade.
        const slot=traceReadoutSlot(trace.values.slice(start,end+1),v=>fmt(v,trace.unit,id,traceAxis),summary.value);
        valueNode.style.setProperty('--hr-trace-slot',slot+'ch');
        chart.marks.push({marker,trace,valueNode,y:traceY,axis:traceAxis,summary});
      }
      if(exporting)return draw;
      // Reserve the same legend width for an unchecked curve as for a
      // checked curve. Otherwise enabling a long readout can wrap the
      // legend into extra rows and move the entire response dashboard.
      for(const {trace,valueNode,on} of legendEntries){
        if(on)continue;
        const traceAxis=dualPower&&trace.unit==='%'?percentAxis:axis;
        const summary=restingGraphSummary(id,points,trace.values,start,end,{unit:trace.unit,circular:trace.unit==='°'});
        const slot=traceReadoutSlot(trace.values.slice(start,end+1),v=>fmt(v,trace.unit,id,traceAxis),summary.value);
        valueNode.style.setProperty('--hr-trace-slot',slot+'ch');
      }
      layoutTraceLegend(chart.legend,{reserveHidden:true});
      if(onAxesChange){
        const xZone=svg('rect',{x:l,y:t+innerH,width:innerW,height:b,fill:'transparent',class:'hr-chart-axis-zoom hr-chart-axis-zoom-x','data-axis-zoom':'x',tabindex:0,role:'button','aria-label':'Edit shared frequency axis'});
        xZone.append(svg('title',{},'Wheel: shared upper frequency in clean steps. Shift-wheel: lower frequency. Double-click to edit.'));
        const yZone=svg('rect',{x:0,y:0,width:l,height:t+innerH,fill:'transparent',class:'hr-chart-axis-zoom hr-chart-axis-zoom-y','data-axis-zoom':'y',tabindex:0,role:'button','aria-label':'Edit '+chart.label+' vertical axis'});
        yZone.append(svg('title',{},'Scroll on Y-axis labels to zoom only this graph. Double-click to edit vertical limits.'));
        draw.append(xZone,yZone);
        if(percentAxis){const zone=svg('rect',{x:l+innerW,y:0,width:r,height:t+innerH,fill:'transparent',class:'hr-chart-axis-zoom hr-chart-axis-zoom-y','data-axis-zoom':'percent',tabindex:0,role:'button','aria-label':'Edit efficiency axis'});zone.append(svg('title',{},'Scroll efficiency labels to zoom the percentage axis. Double-click to edit vertical limits.'));draw.append(zone);}
      }
      chart.line=svg('line',{y1:t,y2:t+innerH,class:'hr-chart-cursor',visibility:'hidden'});
      clipped.append(chart.line,...chart.marks.map(item=>item.marker).filter(Boolean));
      highlightLegendTrace(chart,chart.hoveredLegendTrace);
    });
    chart.renderForImage=(w,h)=>chart.paintedAxes?chart.paint({w,h,svg:svg('svg',{class:'hr-chart-svg',preserveAspectRatio:'none'})}):null;

    draw.addEventListener('pointermove', event => {
      const matrix = draw.getScreenCTM();
      if (!matrix) return;
      const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
      const {l,innerW}=chart.axisBounds;
      const fraction = Math.max(0, Math.min(1, (point.x-l)/innerW));
      setCursor(nearestLog(points,start,end,Math.exp(Math.log(lo)+(Math.log(hi)-Math.log(lo))*fraction)),id);
    });
    draw.addEventListener('pointerleave',()=>setCursor(-1));
    draw.addEventListener('pointerdown', () => {
      draw.classList.add('hr-chart-pointer-focus');
      draw.focus({preventScroll:true});
    });
    draw.addEventListener('blur', () => {draw.classList.remove('hr-chart-pointer-focus');setCursor(-1);});
    const axisPoint=event=>{
      const matrix=draw.getScreenCTM();
      return matrix?new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse()):null;
    };
    const changeAxis=(event,edit=false)=>{
      if(!onAxesChange||event.ctrlKey||event.metaKey||!chart.axisBounds)return;
      const point=axisPoint(event),hit=axisZoomHit(point,chart.axisBounds);
      if(!hit)return; // Wheel over the actual plot body keeps normal page scrolling.
      event.preventDefault();
      const {l,t,innerW,innerH}=chart.axisBounds;
      const {low,high}=hit==='percent'?chart.axisBounds.percentAxis:chart.axisBounds;
      const zoomUnit=hit==='percent'?'%':unit;
      if(hit!=='x'&&graphRangeRule(getRangeRules(),id,zoomUnit))return;
      const next=structuredClone(axisConfig);
      if(edit){editAxes?.(id,zoomUnit,draw,hit==='x'?'x':'y');return;}
      else{
        const lower=hit==='x'&&event.shiftKey,key=hit==='x'?'shared-x'+(lower?'-low':'-high'):id+':'+zoomUnit;
        const direction=axisWheel.direction(key,event);
        if(!direction)return;
        if(hit==='x'){
          const range=axisWheel.step(key,{min:axisConfig.frequency.min??lo,max:axisConfig.frequency.max??hi},direction,{kind:'x',lower,...getFrequencyLimits()});
          if(!range)return;next.frequency=range;
        }else{
          const range=axisWheel.step(key,{min:low,max:high},direction,{kind:'y',panel:id,unit:zoomUnit});
          if(!range)return;(next.vertical[id]||={})[zoomUnit]=range;
        }
      }
      onAxesChange(next);
    };
    draw.addEventListener('wheel',changeAxis,{passive:false});
    draw.addEventListener('dblclick',event=>changeAxis(event,true));
    draw.addEventListener('keydown', event => {
      const axis=event.target?.dataset?.axisZoom;
      if(axis&&(event.key==='Enter'||event.key===' ')){event.preventDefault();event.stopPropagation();editAxes?.(id,axis==='percent'?'%':unit,draw,axis==='x'?'x':'y');return;}
      draw.classList.remove('hr-chart-pointer-focus');
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      event.preventDefault();
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      setCursor(event.key === 'Home' ? start : event.key === 'End' ? end :
        cursor < start ? Math.round((end + start) / 2) :
        Math.max(start, Math.min(end, cursor + delta * (event.shiftKey ? 10 : 1))),id);
      const values = chart.marks.map(({trace,axis}) => `${chartTraceLabel(id,trace.label)}: ${fmt(trace.values[cursor],trace.unit,id,axis)}`);
      chart.announcer.textContent = `${points[cursor]<10?String(Math.round(points[cursor]*2)/2):pretty(points[cursor])} Hz. ${values.join('; ')}`;
    });
    chart.announcer = html('div','hr-visual-sr');
    chart.announcer.setAttribute('role','status');
    chart.figure.append(draw, chart.announcer);
    if (!visible.length) chart.figure.append(html('span','hr-plot-notice','All traces hidden'));
    chart.paint();
    refreshImageExportButtons(chart);
    setCursor(cursor);
  }

  function refreshDomain(lastFrequency) {
    const min=axisConfig.frequency.min,max=axisConfig.frequency.max;
    bandRestricted=min!==null||max!==null;
    const valid=n=>isNum(n)&&n>0;
    const rawLo=points.find(valid), rawHi=points.findLast(valid);
    const domain=calculatedFrequencyDomain(points,min,max);
    lo=domain?.lo??NaN;hi=domain?.hi??NaN;
    const tolerance=1e-12;
    const included=n=>valid(n) && n>=lo*(1-tolerance) && n<=hi*(1+tolerance);
    start=hi>lo?points.findIndex(included):-1;
    end=start>=0?points.findLastIndex(included):-1;
    cursor=start>=0 && end>=start && lastFrequency>0 ? nearestLog(points,start,end,lastFrequency) : -1;
    for (const [id] of panels) {
      if(graphAvailable(id,result))redraw(id);
      else {const chart=charts.get(id);chart.traces=[];chart.line=null;chart.paint=null;chart.marks=[];chart.figure.replaceChildren();chart.legend.replaceChildren();chart.menuTraces.replaceChildren();}
    }
    graphSettings?.refresh();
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
        return [unit,{min:isNum(limits?.min)?limits.min:null,max:isNum(limits?.max)?limits.max:null,...(limits?.manual===true?{manual:true}:{})}];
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
    const traces=chart.traces.filter(t=>!chart.zeroOnly?.has(t.id)&&!muted.has(visibilityKey(id,t)));
    return {id,label:chart.label,unit:chart.unit,traces,frequencies:points,charts:result?.charts??null,
      visibleRange:[chart.domainStart??start,chart.domainEnd??end],renderForImage:chart.renderForImage,canEditAxes:!chart.axisButton.disabled,
      hasManualAxis:Number.isFinite(axisConfig.vertical[id]?.[chart.unit]?.min) || Number.isFinite(axisConfig.vertical[id]?.[chart.unit]?.max) || (id==='driver-power'&&Number.isFinite(axisConfig.vertical[id]?.['%']?.min))};
  }
  return {render,toggle:setVisibility,setAxes,contextFor,setModelVisible,setMaximumOutputOptions,refreshImageExportButtons,visibleGraphs:()=>[...visibility],graphOrder:()=>[...graphOrder],refreshReadouts:()=>setCursor(cursor)};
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
const previousCabinets=new Map(),previousCabinetProjections=new Map(),lastFeasibleCabinets=new Map(),comparisonCabinets=createCabinetComparisonCache();
export function renderSchematic(container, state, template, units = 'metric', {nativeCabinet=false,portRouter=null,autoLayout=false,autoDepth=false,layoutKey=null,acceptedAutoDepth=undefined,autoDepthFailure=null,compactCabinet=false,acousticView=false,routing={},fitMode="manual",onApplyRecommendation=null,showEndSections=true,compactFallback=false,freeLayout=false,optimizeSeriesRail=false,preferDriverDistance=false,preferInternalPorts=false,preferLabyrinthPorts=true,previewDepthLocks=[],compactRouting=compactCabinet}={}) {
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
    id:info.group, label:info.label || info.group, scope:pathScope(template,info.group), stationOffset:info.stationOffset??1, parts:state.sections?.[info.group] ?? info.items ?? []
  })).filter(g => g.parts.length);
  const seen = new Set(groups.map(g => g.id));
  for (const [id,parts] of Object.entries(state.sections ?? {})) {
    if (!seen.has(id) && Array.isArray(parts) && parts.length) groups.push({id,label:id,scope:pathScope(template,id),stationOffset:1,parts});
  }
  const geometry = [];
  const chamber = (id, label, vol, depth, area) => {
    if (!(vol > 0)) return;
    if (!depth && area > 0) depth = vol * 1000 / area;
    // The accurate acoustic view cannot invent a depth from volume alone.
    // The fabrication preview's historical fallback is retained unchanged.
    if (acousticView && !(depth>0)) return;
    if (!depth) depth = Math.cbrt(vol * 1000);
    if (!area) area = vol * 1000 / depth;
    geometry.push({id,label,volume:vol,depth,diam:getDiameter(area),kind:'chamber'});
  };
  const port = (id,label,area,length) => {
    if (!(area > 0) || (template.family==='horn'&&!(length>0))) return;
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
    // A hidden vent setting must not turn a sealed/lined horn chamber
    // into a physical outside port. Tapped horns use Ap/Lpt as inline ducts.
    if (template.mode==='tapped' ? rearSize>0 : (template.family==='direct'||state.values?.rear_kind==='vented'))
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
  const driverOuter=countN(state.hornrespDriver?.dimensionsCm?.diameter)||getDiameter(driverArea)*1.2;
  const driverDepth=countN(state.hornrespDriver?.dimensionsCm?.depth)||driverOuter*.45;
  freeLayout=freeLayout&&template.family==='direct';
  if(nativeCabinet&&template.family==='direct')autoLayout=false;
  const compactOptions={autoLayout,compactCabinet,compactRouting,optimizeSeriesRail,preferDriverDistance,preferInternalPorts,preferLabyrinthPorts,previewDepthLocks};
  if(freeLayout){autoLayout=false;compactCabinet=false;}
  if(acousticView&&!freeLayout){
    cancelFitRecommendation(container);
    return drawAcousticModel(container,{template,state,groups:usable,geometry,driverArea,passiveArea,baffleArea,frontDepth,rearDepth,driverOuter,driverDepth,tapLabels,getValue,units,profileRadius,svg,html,lengthLabel,areaLabel,volumeLabel,componentKeys});
  }
  const tapChoice=tapLabels.length===1?tapLabels[0].pair:state.taps??template.taps??[];
  const sharedTap=template.mode==='tapped'&&usable.length===1&&!geometry.length&&mounts.length<=1&&tapLabels[0]?.mount!=='isobaric'
    ?sharedTapLayout(usable[0].parts,{radius:profileRadius,driverDiameter:driverOuter,driverDepth,taps:tapChoice,excursionCm:getValue('xmax')/10}):null;
  const horn=sharedTap?{width:sharedTap.width,layouts:[{...sharedTap,id:usable[0].id,label:usable[0].label}]}
    :usable.length?hornLayout(usable,{radius:profileRadius,driverDiameter:driverOuter,driverDepth,taps:[]}):null;
  const widths = usable.map(g => g.parts.reduce((acc,p) => acc+countN(p.l),0));
  const maxLength = Math.max(20,frontDepth+rearDepth,(singleBox?.depth??0)+(boxPort?.depth??0),
    ...((horn?.layouts??[]).map(p=>p.bounds.maxX-p.bounds.minX+(p.sharedBaffle?0:driverDepth))),...visibleComponents.map(g=>g.depth));
  const diameters = usable.flatMap(g => g.parts.flatMap(s => [getDiameter(countN(s.a)),getDiameter(countN(s.b))]));
  const largestDiameter = Math.max(5,getDiameter(baffleArea),...diameters,...visibleComponents.map(g => g.diam),getDiameter(driverArea),getDiameter(passiveArea));
  const physicalScale = Math.min((RIGHT-M-(sharedTap?6:44))/maxLength,(horn?165:100)/Math.max(5,largestDiameter),8);
  const hScale = usable.length ? physicalScale
    : Math.min((RIGHT-M-44)/maxLength,100/Math.max(60,largestDiameter),8);
  const vScale = usable.length?hScale:Math.min(hScale,100/largestDiameter);
  const title = template.label || 'Enclosure';
  let model = svg('svg',{viewBox:`0 0 ${W} 160`,role:'img',class:'hr-schematic-svg hr-model-cutaway',
    'aria-label':`${title} acoustic schematic. ${usable.length} horn path groups and ${geometry.length} chamber or port elements.`});
  if(template.family!=='direct')model.append(svg('title',{},title+' size model'));
  let y0 = 19;
  if(usable.length)model.setAttribute('data-size-scale',String(physicalScale));
  const rows = [];
  const readouts = [];
  const addText = (x,y,text,cl='hr-schematic-text',anchor='start') =>
    model.append(svg('text',{x,y,class:cl,'text-anchor':anchor},text));
  const paths = new Map();
  const makeLine=(a,b,cls,attrs={})=>svg('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,class:cls,...attrs});
  const linePath=pts=>pts.map((p,i)=>(i?'L':'M')+p.x.toFixed(3)+','+p.y.toFixed(3)).join(' ');
  const hornTapRows=group=>{
    if(template.mode!=='tapped'||group!==usable[0])return [];
    const pair=state.taps??template.taps;
    const entries=tapLabels.length?tapLabels:[{pair,index:1,mount:'single'}];
    return entries.filter(item=>Array.isArray(item.pair)&&item.pair.length===2&&item.pair.every(n=>Number.isInteger(Number(n))&&n>=1&&n<=group.parts.length+1));
  };
  const driverTip='Driver size '+(state.hornrespDriver?.dimensionsCm?.diameter?'':'estimated from Sd: ')+lengthLabel(driverOuter,units)+' diameter; '+lengthLabel(driverDepth,units)+' mounting depth';
  function drawHornDriver(cx,cy,ports,{pair,index,mount},label,angle=0,{physical=false}={}){
    const r=driverOuter*physicalScale/2,depth=driverDepth*physicalScale;
    const a=cx-depth/2,b=cx+depth/2;
    const item=svg('g',{'data-horn-driver':index,'data-tap-front':pair?.[0]??'','data-tap-rear':pair?.[1]??'',
      'aria-label':label});
    item.append(svg('title',{},driverTip+(physical?'; rim mounted in the shared partition, both faces open into their actual horn passages.':'; unassembled acoustic connectivity only.')));
    const glyph=svg('g',{transform:'rotate('+angle+' '+cx+' '+cy+')'});
    drawDriverProfile(glyph,(u,v)=>[a+u*depth,cy+v*r],svg);
    if(physical){
      const attrs={'data-shared-baffle-mount':'true','data-front-station':String(pair?.[0]??''),'data-rear-station':String(pair?.[1]??'')};
      for(const [key,value] of Object.entries(attrs))item.setAttribute(key,value);
    }
    for(const [i,port] of (physical?[]:ports).entries()){
      const start=angle?{x:cx,y:cy+(angle===90?1:-1)*(i?depth/2:-depth/2)}:{x:i?b:a,y:cy};
      const target=Math.hypot(port.upper.x-cx,port.upper.y-cy)<Math.hypot(port.lower.x-cx,port.lower.y-cy)?port.upper:port.lower;
      const mid=cy+(target.y-cy)*.45;
      item.append(svg('path',{d:linePath([start,{x:start.x,y:mid},{x:target.x,y:mid},target]),
        class:'hr-horn-tap-route'+(i?' hr-horn-rear-route':''),'data-connected-station':String(port.station),'data-tap-side':i?'rear':'front',
        'data-connected-group':port.group}));
    }
    item.append(glyph);
    if(physical)item.setAttribute('data-illustrative-mount-fit','true');
    model.append(item);
  }
  const markerFor=(station,owners=[])=>{
    if(!station)return;
    const tip='S'+station.station+(owners.length?' · '+owners.join(', '):'');
    const marker=svg('g',{'data-driver-station':String(station.station),'data-path-group':station.group,'aria-label':tip});
    marker.append(svg('title',{},tip),makeLine(station.upper,station.lower,'hr-horn-station-plane'),
      svg('circle',{cx:station.upper.x,cy:station.upper.y,r:2.3,class:'hr-fold-aperture'}));
    model.append(marker);
  };
  const gap=14,colWidth=(RIGHT-M-gap)/2;
  const compactColumns=template.mode==='paraflex'&&horn?.layouts.every(p=>(p.bounds.maxX-p.bounds.minX)*physicalScale<=colWidth-18);
  if(horn){
    // Assumed width and detailed assembly status are provided in the model
    // note/summary, not as labels floating above the actual cabinet.
    model.append(svg('desc',{},'Assumed internal width '+lengthLabel(horn.width,units)+(sharedTap?'. Verified illustrative shared partition; clearance checked.':'. Measured paths; no verified physical fit.')));
    y0+=sharedTap?0:13;
  }
  let rowBottom=y0;
  for(const [groupIndex,group] of usable.entries()){
    const layout=horn?.layouts.find(p=>p.id===group.id);if(!layout)continue;
    const pairRows=hornTapRows(group),driverReserve=(template.mode==='tapped'&&groupIndex===0?Math.max(0,pairRows.length):template.mode==='paraflex'||template.mode==='compound'||group.id==='stub'?0:1);
    const fittedMount=layout.sharedBaffle?layout.mount:null;
    const reserve=0;
    const col=compactColumns?groupIndex%2:0;
    const localM=M+col*(colWidth+gap),localRight=compactColumns?localM+colWidth:RIGHT;
    const ox=localM-layout.bounds.minX*physicalScale,oy=y0+26+reserve-layout.bounds.minY*physicalScale;
    const T=p=>({x:ox+p.x*physicalScale,y:oy+p.y*physicalScale});

    const route=layout.route.map(T);
    const bottom=oy+layout.bounds.maxY*physicalScale;
    const layer=svg('g',{'data-path-group':group.id,'data-fold-count':layout.folds,'data-path-length-cm':layout.length,'data-assumed-width-cm':horn.width});
    for(const poly of layout.polygons){
      const part=group.parts[poly.index];
      const node=svg('path',{d:linePath(poly.outline.map(T))+' Z',class:'hr-schematic-horn hr-fold-passage hr-color-'+(poly.index%2),
        'data-horn-segment':String(poly.index+1),'data-length-cm':countN(part.l),'data-area-start-cm2':countN(part.a),'data-area-end-cm2':countN(part.b)});
      node.append(svg('title',{},'S'+(poly.index+1)+'–S'+(poly.index+2)+' '+(part.profile||'section')+': '+lengthLabel(countN(part.l),units)+', '+areaLabel(countN(part.a),units)+' to '+areaLabel(countN(part.b),units)));
      layer.append(node);
      if(layout.sharedBaffle)layer.append(svg('path',{d:linePath(poly.points.map(p=>T(p.outer))),class:'hr-fold-wall',fill:'none'}));
      else layer.append(svg('path',{d:linePath(poly.points.map(p=>T(p.upper))),class:'hr-fold-wall',fill:'none'}),
        svg('path',{d:linePath(poly.points.map(p=>T(p.lower))),class:'hr-fold-wall',fill:'none'}));
    }
    layer.append(svg('path',{d:linePath(route),class:'hr-schematic-center',fill:'none','data-centerline':JSON.stringify(layout.route)}));
    const stations=layout.stations.map(p=>({...T(p),upper:T(p.upper),lower:T(p.lower),s:p.s,station:p.station,group:group.id}));
    for(const st of stations){
      const isMount=layout.sharedBaffle&&tapChoice.includes(st.station);
      layer.append(makeLine(st.upper,st.lower,'hr-fold-station',{'data-station':st.station,'data-distance-cm':st.s,
        ...(isMount?{'stroke-opacity':0}:{})}));
    }
    const closedStart=template.mode==='tapped'||template.mode==='offset'||/^mainClosed|^loopClosed/.test(group.id)||
      (template.mode==='compound'&&getValue(group.id+'entrystation')>1);
    const isStub=group.id==='stub';
    if(closedStart)layer.append(makeLine(stations[0].upper,stations[0].lower,'hr-fold-closed',{'data-end':'closed'}));
    if(isStub)layer.append(makeLine(stations.at(-1).upper,stations.at(-1).lower,'hr-fold-closed',{'data-end':'closed'}));
    if(!isStub&&(group.id==='main'||group.id==='front'||group.id==='rear'||group.id==='mainMouth')){
      const end=stations.at(-1);layer.append(makeLine(end.upper,end.lower,'hr-fold-mouth',{'data-end':'mouth'}));
    }
    if(layout.sharedBaffle){
      const b=layout.baffle;
      const wall=(a,z)=>makeLine(T({x:a,y:b.y}),T({x:z,y:b.y}),'hr-fold-shared-baffle',{'data-shared-wall':'true'});
      layer.append(wall(b.x1,b.hole1),wall(b.hole2,b.x2));
    }
    model.append(layer);
    // Center each ID on its real cross-section plane; reserve the driver
    // silhouette so a rear tap can move along the plane rather than overlap it.
    const annotation=svg('g',{'data-station-annotations':group.id});
    const marked=stations.filter((st,i)=>stations.length<=16||i===0||i===stations.length-1||tapChoice.includes(st.station)||i%Math.ceil(stations.length/14)===0);
    const mount=layout.sharedBaffle?layout.mount:null;
    const avoid=mount?(()=>{const q=T(mount),r=driverOuter*physicalScale/2,depth=driverDepth*physicalScale;
      return [{l:q.x-r-3,r:q.x+r+3,t:q.y+(mount.angle===90?-3:-depth-3),b:q.y+(mount.angle===90?depth+3:3)}];
    })():[];
    annotateStations(annotation,marked.map(st=>({id:st.station,label:stationControlLabel(group.scope,(group.stationOffset??1)+st.station-1),outer:layout.sharedBaffle?st.upper:st.lower,inner:layout.sharedBaffle?st.lower:st.upper,
      priority:tapChoice.includes(st.station)?3:(st.station===1||st.station===stations.length)?2:1})),svg,{width:W,avoid});
    model.append(annotation);
    paths.set(group.id,{stations,top:y0,bottom,layout});
    if(fittedMount){
      const item=pairRows[0]??{pair:tapChoice,index:1,mount:'single'};
      const pos=T(fittedMount),cy=pos.y+(fittedMount.angle===90?1:-1)*driverDepth*physicalScale/2;
      drawHornDriver(pos.x,cy,[],item,'M'+item.index+' · S'+tapChoice.join(' / S'),fittedMount.angle,{physical:true});

    }else if(pairRows.length){
      // A multi-mount or out-of-range record has no one verified shared
      // partition. Show each actual selected station's connection to its
      // real driver profile instead of invisible metadata or floating dots.
      // The measured path stays separate from these illustrative connectors.
      const multiple=pairRows.length>1;
      if(multiple){
        const cy=bottom+Math.max(35,driverOuter*physicalScale/2+18),step=(RIGHT-M)/pairRows.length;
        for(const [i,item] of pairRows.entries()){
          const fronts=item.pair.map(n=>stations[n-1]).filter(Boolean),cx=M+step*(i+.5);
          if(fronts.length===2)drawHornDriver(cx,cy,fronts,item,'M'+item.index,0,{physical:false});
        }
        rowBottom=Math.max(rowBottom,cy+driverOuter*physicalScale/2+25);
      }else{
        // A valid single mount may be replaced with a connected projected
        // cutaway below; retain raw identities for unsupported tap pairs.
        for(const item of pairRows){const g=svg('g',{'data-horn-driver':item.index,'data-tap-front':item.pair[0],'data-tap-rear':item.pair[1],'data-unassembled':'true'});g.append(svg('title',{},'Actual tap selections; no shared-wall fit established.'));model.append(g);}
      }
    }else if(driverReserve&&template.mode!=='tapped'){
      const st=stations[(getValue('entrystation','offsetstation','driverstation')||1)-1]||stations[0];

    }
    readouts.push({label:group.label,measurements:[['Length',lengthLabel(layout.length,units)],['Throat',areaLabel(countN(group.parts[0]?.a),units)],['Mouth',areaLabel(countN(group.parts.at(-1)?.b),units)]]});
    rowBottom=Math.max(rowBottom,bottom+30);
    if(!compactColumns||col===1||groupIndex===usable.length-1){y0=rowBottom;rowBottom=y0;}
  }
  const station=(id,i)=>paths.get(id)?.stations[i<0?paths.get(id).stations.length+i:i];
  const connect=(a,b,label)=>{
    if(!a||!b)return;
    const route=svg('g',{'data-link-from':a.group+':'+a.station,'data-link-to':b.group+':'+b.station});
    rows.push(label);
    route.append(svg('title',{},label+' · connectivity only, no additional duct length'));model.append(route);
  };
  if(template.mode==='stubbed'){
    const n=getValue('stubstation','stubjunction')||1;
    connect(station('main',n-1),station('stub',0),'Closed stub joins S'+n);
    rows.push('Stub joins S'+n);
  }
  if(template.mode==='compound'){
    const f=station('front',(getValue('frontentrystation')||1)-1),r=station('rear',(getValue('rearentrystation')||1)-1);
    
  }
  if(template.mode==='paraflex'){
    const n=Number(template.id.slice(2))||1,left=n===1||n===3;
    connect(station('mainClosed',-1),station('mainBetween',0),'Main path continues');
    connect(station('mainBetween',-1),station('mainMouth',0),'Main path continues');
    connect(station('loopClosed',-1),station('loopMiddle',0),'Loop path continues');
    const mainFeed=left?station('mainClosed',-1):station('mainBetween',-1);
    const mainReturn=left?station('mainBetween',-1):station('mainClosed',-1);
    const loop=station('loopClosed',-1),exitIn=station('loopExit',0),exitOut=station('loopExit',-1),middleEnd=station('loopMiddle',-1);
    let f=mainFeed,r=loop;
    if(n<3){connect(middleEnd,exitIn,'Loop return H7');connect(exitOut,mainReturn,'Main return junction');}
    else if(n===3){connect(middleEnd,mainReturn,'Main return H6');connect(exitOut,mainFeed,'Driver-to-main H7');f=exitIn;}
    else{connect(middleEnd,mainReturn,'Main return H6');connect(loop,exitIn,'Loop-to-driver H7');r=exitOut;}
    
  }
  routing=normalizePortRouting(routing);
  const policyKey=routing.mouthClearance+":"+routing.bendRun+":"+String(preferLabyrinthPorts)+":"+previewDepthLocks.slice().sort().join(",");
  const cacheKey=layoutKey?layoutKey+':'+template.id+':'+(autoDepth?'auto-depth':autoLayout?'preview-fit':'fixed')+':'+(freeLayout?'free-native':compactCabinet?'compact':'free')+':'+policyKey:null;
  const previousLayout=cacheKey?previousCabinets.get(cacheKey):null;
  const installedFit=autoDepth&&template.id==='bp6s'?(acceptedAutoDepth===undefined?proposeAutoDepth(state,template,previousLayout,routing,failure=>{autoDepthFailure=failure;}):acceptedAutoDepth):null;
  const acousticOffsets=['bp4','bp6s','bp6p'].includes(template.id)?[1,2].map(i=>({
    key:'Lo'+i,offset:getValue('lo'+i),depth:getValue('lc'+i),reverse:template.id==='bp6p'&&i===2
  })):[];
  const fitPolicy=installedFit?.layout?.routing;
  const compatibleFit=installedFit&&fitPolicy?.mouthClearance===routing.mouthClearance&&fitPolicy?.bendRun===routing.bendRun;
  const legacyPhysical=l=>l&&!l.offsetProjection&&!l.notes.length&&l.mounts.every(m=>m.apertureFits&&m.depthFits&&m.routeFits);
  const directInputs={id:template.id,parts:geometry,driverArea,driverExcursionCm:getValue("xmax")/10,driverDimensions:state.hornrespDriver?.dimensionsCm,passiveArea,baffleArea,frontDepth,rearDepth,acousticOffsets,routing};
  const paired=template.family==='direct'&&!usable.length&&(compactFallback||freeLayout);
  const intent=paired?directIntent(template.id,state,nativeCabinet?geometry.filter(p=>p.kind==='chamber').map(p=>p.id):previewDepthLocks):null;
  const comparisonKey=paired&&layoutKey&&!portRouter?JSON.stringify([layoutKey,nativeCabinet,intent,directInputs,compactOptions,autoDepth,compatibleFit?installedFit.layout:null]):null;
  let comparison=comparisonKey?comparisonCabinets.get(layoutKey,comparisonKey):null;
  const makeLayout=(free,relaxed=false)=>{
    // A uniform section must admit both the frame and its axial
    // reserve. Even granting all connected duct air gives an upper bound.
    if(nativeCabinet&&!autoDepth&&intent?.single&&['bp6p','bp6s'].includes(intent.id)&&!intent.rooms.some(c=>c.offset)){
      const impossible=intent.rooms.some(c=>{
        const gross=c.volume*1000+intent.ports.filter(p=>p.ends.includes(c.id)).reduce((s,p)=>s+p.area*p.length,0);
        const section=gross/c.depth;
        const end=c.id==='chamber2'?intent.motor+intent.frame/2:intent.frame/2;
        return c.depth<Math.min(end,intent.frame)||
               section<intent.frame*Math.min(end,intent.frame);
      });
      if(impossible)return {chambers:[],mounts:[],notes:['Driver clearance exceeds this chamber section.']};
    }
    // Limit combinatorial retries on long couplings. Try the native
    // projection before giving the exterior reference planner its turn.
    const longBridge=nativeCabinet&&intent?.rooms.length===3&&intent.ports.some(p=>!p.ends.includes('air')&&
      p.length>intent.rooms.filter(c=>p.ends.includes(c.id)).reduce((sum,c)=>sum+c.depth,0));
    if(longBridge)return directSizeLayout({...directInputs,preserveChamberShape:true,firstSectionOnly:true});
    const options=free?{autoLayout:false,compactCabinet:false,compactRouting:false,preserveChamberShape:!relaxed}:compactOptions;
    const modeKey=layoutKey?layoutKey+':'+template.id+':'+(autoDepth?'auto-depth':options.autoLayout?'preview-fit':'fixed')+':'+(free?(relaxed?'free-relaxed':'free-native'):options.compactCabinet?'compact':'free')+':'+policyKey:null;
    const prior=modeKey?previousCabinets.get(modeKey):null;
    const baselineInstalled=compatibleFit&&!free?{...installedFit.layout,autoLayout:false,chambers:installedFit.layout.chambers.map(c=>({...c,part:{...c.part,enteredDepth:undefined}}))}:null;
    const compactInstalled=baselineInstalled&&(options.compactCabinet||options.preferLabyrinthPorts===false)?directSizeLayout({...directInputs,parts:geometry.map(p=>{const c=baselineInstalled.chambers.find(c=>c.part.id===p.id);return c?{...p,depth:c.part.depth,diam:getDiameter(p.volume*1000/c.part.depth)}:p;}),previousLayout:baselineInstalled.preferLabyrinthPorts===options.preferLabyrinthPorts?baselineInstalled:null,compactCabinet:options.compactCabinet,compactRouting:options.compactRouting,preferDriverDistance:options.preferDriverDistance,preferLabyrinthPorts:options.preferLabyrinthPorts}):null;
    return baselineInstalled?(compactInstalled&&!compactInstalled.notes.length?compactInstalled:baselineInstalled):directSizeLayout({...directInputs,...options,previousLayout:prior});
  };
  if(!comparison&&paired){
    comparison=planCabinets(intent,makeLayout,{live:nativeCabinet&&!autoDepth,router:portRouter,routing,labyrinth:preferLabyrinthPorts,relax:compactOptions.compactCabinet||compactOptions.autoLayout});
    if(comparisonKey)comparisonCabinets.remember(layoutKey,comparisonKey,comparison);
  }
  const directLayout=template.family==='direct'&&!usable.length?(comparison?comparison[freeLayout?'free':'compact']:makeLayout(freeLayout)):null;
  if(cacheKey&&directLayout&&(!freeLayout||comparison?.freeKind==="native")&&!directLayout.offsetProjection&&directLayout.mounts.every(m=>m.type!=="port"||m.routeFits&&m.apertureFits)){previousCabinets.set(cacheKey,directLayout);if(previousCabinets.size>100)previousCabinets.delete(previousCabinets.keys().next().value);}
  if(cacheKey&&directLayout?.offsetProjection)directLayout.offsetProjection.previousProjection=previousCabinetProjections.get(cacheKey);
  const selected=comparison?.checks[freeLayout?'free':'compact'];
  const physicallyFeasible=selected?.accepted??legacyPhysical(directLayout);
  if(cacheKey&&physicallyFeasible){
    lastFeasibleCabinets.set(cacheKey,directLayout);
    if(lastFeasibleCabinets.size>100)lastFeasibleCabinets.delete(lastFeasibleCabinets.keys().next().value);
  }
  const autoFailed=(autoDepth||state.autoDepth===true)&&template.id==='bp6s'&&!compatibleFit;
  const fallbackWanted=(compactFallback||freeLayout)&&template.family==='direct'&&!usable.length&&!physicallyFeasible;
  // A failed Compact arrangement may still fit when the entered chamber
  // proportions are preserved and the outer edges are not forced to align.
  const freeCandidate=fallbackWanted&&!freeLayout?(comparison?.free??null):null;
  const freeFallback=!!(freeCandidate&&comparison.checks.free.accepted);
  // Never display previously fitted dimensions as though they were the
  // current record when Compact cannot establish a feasible route.
  const staleLayout=!fallbackWanted&&cacheKey&&directLayout&&!physicallyFeasible?lastFeasibleCabinets.get(cacheKey):null;
  let fallbackModel=false,fallbackCaption=null,dimensionedFallback=false;
  if(fallbackWanted&&!freeFallback){
    const nativeGeometry=geometry.filter(p=>p.kind==='port'||(p.id==='rearchamber'?getValue('lrc'):getValue('lc'+p.id.slice(7)))>0);
    const referenceOptions={template,state,portRouter,geometry:nativeGeometry,driverArea,driverOuter,driverDepth,passiveArea,svg,lengthLabel,areaLabel,volumeLabel,componentKeys,units,routing};
    dimensionedFallback=drawFoldedSeriesReference(model,referenceOptions)||drawDimensionedDirectReference(model,referenceOptions);
    fallbackModel=dimensionedFallback||drawStraightDirectFallback(model,referenceOptions);
    if(!fallbackModel){
      // Offset sources, independent mounts, or unusual assemblies retain the
      // verified unfolded network, not a fabricated shared driver wall.
      const holder=html('div','');
      if(nativeGeometry.length&&nativeGeometry.length===geometry.length){
        drawAcousticModel(holder,{template,state,groups:[],geometry:nativeGeometry,driverArea,passiveArea,baffleArea,frontDepth,rearDepth,driverOuter,driverDepth,tapLabels,getValue,units,profileRadius,svg,html,lengthLabel,areaLabel,volumeLabel,componentKeys});
        const f=holder.children[0],candidate=f?.children[0];
        if(candidate?.getAttribute?.('data-network-layout')==='true'){
          model=candidate;fallbackCaption=f.children[1];fallbackModel=true;
          model.setAttribute('data-schematic-fallback','acoustic-network');
        }
      }
      if(!fallbackModel){
        const diagram=getClassicTopologyDiagram(template,state);
        if(diagram){
          const figure=renderTopologyDiagram(diagram,{classic:true});
          const candidate=figure.children[0]?.children[0];
          if(candidate){
            model=candidate;fallbackCaption=figure.children[1];fallbackModel=true;
            model.setAttribute('class',(model.getAttribute('class')||'')+' hr-schematic-svg');
            model.setAttribute('data-schematic-fallback','topology');
          }
        }
      }
      if(fallbackModel&&!dimensionedFallback){
        model.setAttribute('data-schematic-not-to-scale','true');
        model.removeAttribute?.('data-size-scale');
        model.setAttribute('aria-label',title+' schematic fallback, not to scale · no '+(freeLayout?'free':'cabinet')+' fit');
        model.append(svg('desc',{},'No verified compact fit. Acoustic junctions are shown for reference; no physical cabinet dimensions or placements are inferred.'));
      }
    }
  }
  let drawnLayout=fallbackModel?null:freeFallback?freeCandidate:staleLayout||directLayout;
  const sameScale=drawnLayout&&!staleLayout&&comparison&&comparison.checks.compact.accepted&&comparison.checks.free.accepted;
  if(sameScale){
    // A common viewport and the smaller of BOTH fit scales give equal
    // screen-space length per cm in either mode, even on a height-limited tile.
    // Preserve the original layout's physical center; do not rescale geometry.
    const pair=[comparison.compact,comparison.free];
    const scale=Math.min(...pair.map(c=>c.scale));
    // Keep the same label margins around the taller of the two drawings.
    // A long exterior duct constrains width but should not reserve empty
    // vertical space in both views.
    const H=showEndSections?272:52+Math.max(...pair.map(c=>(c.H-52)*scale/c.scale));
    const f=scale/drawnLayout.scale;
    drawnLayout={...drawnLayout,scale,H,offsetX:250+(drawnLayout.offsetX-250)*f,offsetY:H/2+(drawnLayout.offsetY-drawnLayout.H/2)*f};
  }
  let directHeight=drawnLayout && drawDirectSizeModel(model,drawnLayout,template.id,{
    lengthLabel:n=>lengthLabel(n,units),areaLabel:n=>areaLabel(n,units),volumeLabel:n=>volumeLabel(n,units),acousticOffsets,showEndSections,
    projectionCacheKey:nativeCabinet&&layoutKey&&!portRouter?{recordId:layoutKey,display:JSON.stringify([units,showEndSections])}:null
  });
  if(sameScale){
    directHeight=showEndSections?356:drawnLayout.H;model.setAttribute('data-comparison-scale','true');

  }
  if(intent){
    if(drawnLayout?.generator)model.setAttribute('data-cabinet-generator',drawnLayout.generator);
    model.setAttribute('data-driver-dimensions',intent.driverSource);
    model.setAttribute('data-placement',fallbackModel?'reference':freeFallback?'free-fallback':physicallyFeasible?'projected':'unverified');
    if(selected?.problems.length)model.setAttribute('data-placement-issues',selected.problems.join(', '));
  }
  if(drawnLayout?.seriesRailOptimized)model.setAttribute('data-series-rail-optimized','true');
  if(freeFallback){model.setAttribute('data-schematic-fallback','free-layout');model.setAttribute('aria-label',title+' verified free layout; no cabinet fit.');}
  if(freeLayout&&!fallbackModel){
    model.setAttribute('data-free-layout','true');
    if(comparison?.freeKind&&comparison.freeKind!=='native'){
      model.setAttribute('data-free-fit',comparison.freeKind);
      model.append(svg('desc',{},'Entered proportions could not accommodate all clearance constraints. Using a verified '+(comparison.freeKind==='fitted'?'fitted configuration':'alternative section at the entered axial depths')+' without changing acoustic dimensions.'));
      if(comparison.freeKind==='fitted'&&drawnLayout?.autoLayout&&sameScale)model.append(svg('text',{x:470,y:directHeight-6,class:'hr-model-fit-label','text-anchor':'end'},'Fitted proportions'));
    }
  }
  if(staleLayout){model.setAttribute('data-stale-layout','true');model.removeAttribute?.('data-size-scale');model.setAttribute('aria-label','Last feasible projected cabinet. Current dimensions do not fit.');}
  if(cacheKey&&directLayout?.offsetProjection?.projectionView){
    previousCabinetProjections.set(cacheKey,directLayout.offsetProjection.projectionView);
    if(previousCabinetProjections.size>100)previousCabinetProjections.delete(previousCabinetProjections.keys().next().value);
  }else if(cacheKey&&directLayout)previousCabinetProjections.delete(cacheKey);
  if(directHeight||fallbackModel){
    const dims=[];
    if(driverArea>0)dims.push(['Sd',areaLabel(driverArea,units,"driver:Sd")]);
    const driverMount=(drawnLayout||directLayout)?.mounts.find(m=>m.type==="driver");
    if(driverMount)dims.push(['Diameter'+(state.hornrespDriver?.dimensionsCm?.diameter?'':' (est.)'),lengthLabel(driverMount.diam,units,"driver:diameter")],
      ['Mounting depth'+(state.hornrespDriver?.dimensionsCm?.depth?'':' (est.)'),lengthLabel(driverMount.length,units,"driver:depth")]);
    if(baffleArea>0)dims.push(['Baffle',areaLabel(baffleArea,units,"param:baffle_area")]);
    if(rearDepth)dims.push(['Rear depth',lengthLabel(rearDepth,units,"param:rear_depth")]);
    if(frontDepth)dims.push(['Front depth',lengthLabel(frontDepth,units,"param:front_depth")]);
    if(dims.length)readouts.push({label:'Driver and baffle',measurements:dims});
    if(passiveArea>0)readouts.push({label:'Passive radiator',measurements:[['Area',areaLabel(passiveArea,units,"param:Sp1")]]});
    y0=directHeight||230;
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
      y0+=5;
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
        const shortName=obj.id==='frontchamber'?'Vtc':obj.id==='rearchamber'?'Vrc':obj.id==='rearport'?'P':obj.id.replace('chamber','C').replace('port','P');
        addText(x,y0+h+13,shortName,'hr-schematic-station');
        readouts.push({label:obj.label,measurements:obj.kind==='port'
          ? [['Area',areaLabel(obj.area,units,quantityKey)],['Length',lengthLabel(obj.depth,units,lengthKey)]]
          : [['Volume',volumeLabel(obj.volume,units,quantityKey)],['Depth',lengthLabel(obj.depth,units,lengthKey)]]});
        x+=reserved;rowH=Math.max(rowH,h);
        rows.push(`${obj.label}: ${detail}`);
      }
    }
    if (!directLayout) y0+=rowH+(usable.length?24:12);
  }
  if (!fallbackModel&&!rows.length && !readouts.length) {
    container.replaceChildren(html('p','hr-visual-empty','This topology has no dimensional geometry to draw yet.'));
    return;
  }
  if(!fallbackModel)model.setAttribute('viewBox',`0 0 ${W} ${Math.max(90,y0)}`);
  const figure = html('figure','hr-schematic-figure');
  // Size the viewport by topology, not by the current dimensions. A numeric
  // edit must not change the height of the diagram above all editor fields.
  const singleLayout=['sealed','bass-reflex','passive-radiator'].includes(template.id);
  const componentSlots=(template.params||[]).filter(p=>/^(Vc\d+|Vrc|Ap\d*|Apt)$/.test(p.key)).length;
  figure.dataset.modelRows=String(Math.max(1,Math.min(3,(template.sections||[]).length||(singleLayout?1:Math.ceil(componentSlots/2)))));
  const tappedIllustration=template.mode==="tapped"&&!sharedTap&&usable.length===1&&mounts.length<=1&&tapLabels[0]?.mount!=="isobaric"
    &&drawTappedCutaway(model,usable[0].parts,tapChoice,svg,{radius:profileRadius,driverDiameter:driverOuter,driverDepth,components:geometry});
  const connectedIllustration=tappedIllustration||(template.mode==="paraflex"?drawParaflexCutaway(model,template.id,groups,svg,{radius:profileRadius,driverDiameter:driverOuter,driverDepth}):!!horn&&!sharedTap&&(drawResponsiveConnectedHorn(model,template,state,groups,geometry,svg,{radius:profileRadius,driverDiameter:driverOuter,driverDepth})||drawConnectedHornExample(model,template,state)));
  if(connectedIllustration){
    model.removeAttribute("data-size-scale");
    figure.dataset.modelRows="1";
  }
  figure.append(model);
  // Normal schematic art contains control-point labels and useful dimensions,
  // not routine explanations of the model assumptions. Keep those caveats as
  // SVG descriptions; show only actionable fit and missing-measurement warnings.
  if(!fallbackModel&&drawnLayout?.chambers.length)model.append(svg('desc',{},'Ducts retain entered area and centreline length; section width and clearance are modeled assumptions. '+(drawnLayout.grossVolumeAccounted?'Placed internal port air volume is included in the gross chamber envelope; native chamber volume remains net. ':'Gross port displacement has not been validated for this view. ')+'Wall thickness and driver displacement are excluded.'));
  if(!fallbackModel&&autoDepth&&directLayout)model.append(svg('desc',{},'Auto depth uses actual modeled chamber depths; driver offsets are unchanged.'));
  if(!fallbackModel&&drawnLayout?.autoLayout)model.append(svg('desc',{},'Compact fit adjusts preview proportions only. Acoustic chamber dimensions and driver offsets are unchanged.'));
  const driverEstimated=directLayout&&(!state.hornrespDriver?.dimensionsCm?.diameter||!state.hornrespDriver?.dimensionsCm?.depth);
  let fitReason="",fitDetails=[];
  if(staleLayout||directLayout?.notes.length){
    const notes=directLayout.notes||[];
    const driverIssue=notes.some(n=>/Driver.*(clearance|mounting depth)/i.test(n)),portIssue=notes.some(n=>/port separation|separation from other ports|separated aperture/i.test(n));
    const mouthIssue=notes.some(n=>/P2 mouth clearance|forward mouth clearance/i.test(n));
    const splitIssue=notes.some(n=>/split the displayed air region|divide the displayed air|divide this 2D chamber/i.test(n));
    fitReason=splitIssue?(driverIssue?"driver clearance and divided 2D chamber":"duct divides this 2D chamber"):mouthIssue?(driverIssue?"driver and port mouth clearance":"port mouth clearance"):driverIssue&&portIssue?"driver and port separation":driverIssue?"driver clearance":portIssue?"port separation":"duct or component clearance";
    fitDetails=notes;
  }
  if(directLayout?.offsetProjection){
    fitReason=/divide.*2D chamber|divided 2D chamber/i.test(fitReason)?fitReason:directLayout.offsetProjection.zeroSource?"port mouth clearance":"driver and port clearance at these offsets";
    if(model.querySelector?.('[data-unplaced="true"]'))fitReason+="; unplaced port";
  }
  if(autoFailed){fitReason=autoDepthFailure?.reason||fitReason||"automatic depth";if(autoDepthFailure?.detail)fitDetails=[autoDepthFailure.detail,...fitDetails];}
  const fallbackActive=fallbackModel||freeFallback;
  if(fallbackActive&&!fitReason&&selected?.problems.length)fitDetails=selected.problems;
  if(fallbackActive&&!fitReason)fitReason=freeLayout?"no feasible free assembly":"no feasible cabinet assembly";
  if(!fitReason&&onApplyRecommendation)cancelFitRecommendation(container);
  if(fitReason){
    const badges=schematicFitBadges({layout:directLayout,stale:staleLayout||autoFailed,reason:fitReason,details:fitDetails});
    let text=badges.length?"No clear 2D fit.":"No clear 2D fit: "+fitReason+".";
    if(staleLayout&&autoFailed)text+=" Last layout and depths kept.";
    else if(staleLayout)text+=" Last valid layout.";
    else if(autoFailed)text+=" Last depths kept.";
    const warning=html('p','hr-schematic-fit-warning'+(fallbackActive?'':' hr-fit-overlay'+(staleLayout?' hr-stale-fit-overlay':'')),text);
    warning.setAttribute('role','status');
    warning.dataset.summary=text.replace('No clear 2D fit.','No clear 2D fit: '+fitReason+'.');
    warning.setAttribute('aria-label',[text,fitReason,...fitDetails,...(driverEstimated?["Driver size estimated; enter measured diameter and mounting depth to check fit."]:[])].join(" "));
    if(fallbackActive){
      if(intent?.driverSource.includes('estimated'))warning.append(html('span','hr-fit-driver-note',' Driver size estimated.'));
      figure.dataset.schematicFallback="true";
      const details=html('details','hr-schematic-fit-details');
      if(!freeFallback&&!dimensionedFallback)details.dataset.notToScale='true';
      const summaryText=freeFallback?'Free layout fallback · no cabinet fit':dimensionedFallback?'Dimensioned reference · no verified fit':'Not to scale · no '+(freeLayout?'free':'cabinet')+' fit';
      const summary=html('summary','',summaryText);
      summary.setAttribute('aria-label',summaryText+'. Expand for fit diagnostics and possible recommendation.');
      details.append(summary,warning);figure.append(details);
    }else figure.append(warning);
    if(badges.length){const row=html('span','hr-fit-badges');for(const badge of badges){const item=html('span','hr-fit-badge');item.dataset.severity=badge.severity;const icon=html('span','hr-fit-badge-icon','!');icon.setAttribute('aria-hidden','true');item.append(icon,html('span','hr-fit-badge-label',badge.label));row.append(item);}warning.append(row);}
    if(onApplyRecommendation&&directLayout&&template.family==='direct'){
      const options={autoLayout,compactCabinet,routing,previewDepthLocks};
      const signature=fitFingerprint(state,fitMode,options);
      const job={state:structuredClone(state),template:structuredClone(template),mode:fitMode,reason:fitReason,details:fitDetails,
        portDiagnostics:staleLayout?[]:directLayout.mounts.filter(m=>m.portPart).map(m=>({id:m.portPart.id,from:m.from,to:m.to,external:!!m.external,fits:!!(m.apertureFits&&m.depthFits&&m.routeFits)})),
        input:{id:template.id,parts:geometry,autoLayout,driverArea,driverExcursionCm:getValue("xmax")/10,driverDimensions:state.hornrespDriver?.dimensionsCm,passiveArea,baffleArea,frontDepth,rearDepth,acousticOffsets,compactCabinet,routing,previewDepthLocks}};
      const line=html('span','hr-fit-recommendation','Checking possible fit…');
      warning.append(line);
      requestFitRecommendation(container,signature,job,result=>{
        if(!warning.isConnected&&!figure.contains(warning))return;
        const r=result?.recommendation;
        if(!r){line.textContent='No single-setting fix verified.';return;}
        const display=r.kind==='volume'?volumeLabel(r.to,units,"param:"+r.key):r.kind==='length'?lengthLabel(r.to,units,"param:"+r.key):r.kind==='area'?areaLabel(r.to,units,"param:"+r.key):pretty(r.to,3);
        line.textContent='Change '+r.label+' to '+display;
        const apply=html('button','hr-fit-apply','Apply');
        apply.type='button';apply.setAttribute('aria-label','Apply verified recommendation: '+line.textContent);
        apply.addEventListener('click',()=>{apply.disabled=true;onApplyRecommendation(signature,r);});
        line.append(apply);
      });
    }
    if(staleLayout)figure.dataset.staleLayout='true';
  }else if(driverEstimated){
    const note=html('p','hr-schematic-fit-warning','Driver size estimated; enter dimensions to check fit.');
    note.setAttribute('aria-label','Driver size estimated. Enter measured diameter and mounting depth to check fit.');
    figure.append(note);
  }
  if(fallbackCaption)figure.append(fallbackCaption);
  if ((!fallbackCaption&&readouts.length) || mounts.length) {
    const caption = html('figcaption','hr-schematic-readouts');
    for (const group of readouts) {
      const panel = html('div','hr-schematic-readout');
      if (readouts.length>1) panel.append(html('p','hr-schematic-readout-path',group.label));
      const measures = html('dl','hr-schematic-measures');
      measures.dataset.measureCount=String(group.measurements.length);
      if (readouts.length>1) measures.setAttribute('aria-label',group.label);
      for (const [label,value] of group.measurements) {
        const measure = html('div','hr-schematic-measure');
        const number=html('dd','',value);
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
