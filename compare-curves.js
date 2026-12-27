const {buildInputOutputPower}=await import(new URL("./power-comparison.js"+new URL(import.meta.url).search,import.meta.url));
// Comparison uses the sorted union of positive sample frequencies. Interpolation
// is linear on the chart's log-frequency axis, and never fills missing samples.
const finite=n=>typeof n==='number' && Number.isFinite(n);
const validHz=n=>finite(n) && n>0;
const labelFor=(value,fallback)=>typeof value==='string'&&value.trim()?value.trim():fallback;

function sampleGrid(freq) {
  const sorted=freq.map((hz,i)=>({hz,i})).filter(p=>validHz(p.hz))
    .sort((a,b)=>a.hz-b.hz || a.i-b.i);
  return sorted.filter((sample,i)=>!i || sample.hz!==sorted[i-1].hz)
    .map(sample=>({...sample,log:Math.log(sample.hz)}));
}
const wrapAngle=value=>((value+180)%360+360)%360-180;
function interpolate(grid, source, target, wrapped=false) {
  let i=0;
  return target.map(hz=>{
    while (i<grid.length && grid[i].hz<hz) i++;
    const at=grid[i];
    if (at?.hz===hz) return finite(source[at.i])?source[at.i]:null;
    if (!at || !i) return null;
    const prev=grid[i-1], a=source[prev.i], b=source[at.i];
    if (!finite(a)||!finite(b)) return null;
    const ratio=(Math.log(hz)-prev.log)/(at.log-prev.log);
    const value=wrapped?wrapAngle(a+ratio*wrapAngle(b-a)):(1-ratio)*a+ratio*b;
    return finite(value)?value:null;
  });
}

/** Combine solver outputs without mutating input records or inventing data. */
export function buildComparisonResult(items) {
  const records=[];
  const seen=new Set(), usedNames=new Set();
  for (const [ordinal,item] of (items??[]).entries()) {
    if (!Array.isArray(item?.result?.freq)) continue;
    const id=String(item.id??'record-'+ordinal);
    if (seen.has(id)) continue;
    const grid=sampleGrid(item.result.freq);
    if (!grid.length) continue;
    seen.add(id);
    const base=labelFor(item.name,'Record '+(ordinal+1));
    let name=base;
    for (let i=2;usedNames.has(name);i++) name=base+' ('+i+')';
    usedNames.add(name);
    const requested=item.colorIndex??item.comparisonIndex;
    const index=Number.isInteger(requested)&&requested>=0?requested:ordinal;
    records.push({id,name,grid,result:item.result,index});
  }
  const freq=[...new Set(records.flatMap(r=>r.grid.map(sample=>sample.hz)))].sort((a,b)=>a-b);
  const charts=Object.create(null), warnings=[];
  for (const {id,name,grid,result,index} of records) {
    const sourceCharts={...result.charts};
    const power=buildInputOutputPower(result);
    if(power.length)sourceCharts['driver-power']=power;
    for (const [panel,curves] of Object.entries(sourceCharts)) {
      if (!Array.isArray(curves)) continue;
      const occurrences=new Map(), unitCounts=new Map();
      const watts=curves.filter(t=>t?.unit==='W' && Array.isArray(t.values) && t.values.some(finite));
      const showWatts=panel==='power' && watts.length && watts.every(t=>t.defaultVisible===false)
        ? watts.find(t=>t.id==='acoustic-watts')??watts[0] : null;
      for (const trace of curves) {
        if (!Array.isArray(trace?.values)||trace.values.length!==result.freq.length) continue;
        const values=interpolate(grid,trace.values,freq,panel==='phase'&&trace.unit==='°');
        if (!values.some(finite) && !(panel==="maximum-spl"&&trace.limitConfigured)) continue;
        // Unknown/unbounded states remain distinct at exact native frequencies.
        const limitStates=panel==='maximum-spl'&&Array.isArray(trace.limitStates)?freq.map((hz,i)=>{
          if(finite(values[i]))return "bounded";
          const native=grid.find(g=>g.hz===hz);
          return native&&trace.limitStates[native.i]==="unbounded"?"unbounded":"unknown";
        }):null;
        const unit=typeof trace.unit==='string'?trace.unit:'';
        const label=labelFor(trace.label,'Curve');
        const sourceId=String(trace.id??label);
        const occurrence=occurrences.get(sourceId)??0;
        occurrences.set(sourceId,occurrence+1);
        const secondary=unitCounts.get(unit)??0;
        unitCounts.set(unit,secondary+1);
        (charts[panel]??=[]).push({
          id:JSON.stringify([id,panel,sourceId,occurrence]),
          label:name+' · '+label,
          unit,values,...(limitStates?{limitStates,limitConfigured:trace.limitConfigured}:{}),
          ...(Array.isArray(trace.bindingConstraint)?{bindingConstraint:freq.map(hz=>{const native=grid.find(g=>g.hz===hz);return native?trace.bindingConstraint[native.i]:null;})}:{}),...(Array.isArray(trace.phaseValues)?{phaseValues:interpolate(grid,trace.phaseValues,freq,true)}:{}),...(['phase','group-delay'].includes(panel)?{phaseSpeed:trace.phaseSpeed}:{}),...(panel==='group-delay'?{nativeGroupDelay:grid.map(({hz,i})=>[hz,trace.values[i]])}:{}),defaultVisible:trace===showWatts||trace.defaultVisible!==false,
          ...(trace.roomTransfer?{roomTransfer:interpolate(grid,trace.roomTransfer,freq,false)}:{}),
          ...(trace.outletRole?{outletRole:trace.outletRole,outletMode:trace.outletMode}:{}),
          comparisonIndex:index,comparisonTraceIndex:secondary,
          comparisonRecordId:id,sourceTraceId:sourceId
        });
      }
    }
    if (Array.isArray(result.warnings)) {
      const clean=new Set(result.warnings.filter(w=>typeof w==='string'&&w.trim()).map(w=>w.trim()));
      for (const warning of clean) warnings.push(name+' · '+warning);
    }
  }
  return {freq,charts:{...charts},warnings,...(records.some(r=>r.result.maximumOutput?.enabled)?{maximumOutput:{enabled:true}}:{})};
}
