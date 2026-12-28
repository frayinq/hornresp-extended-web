/** Project the small-signal solve to its linear Xmax/Pmax ceiling at each
 * frequency. Never alter Eg, signal settings, the reference solve, or ratings.
 * The ceiling is not a fixed amplifier voltage or a nonlinear prediction. */
const {selectMaximumSplCurves,MAXIMUM_SPL_ID,VOLTAGE_LIMIT_ID}=await import(new URL("./maximum-spl.js"+new URL(import.meta.url).search,import.meta.url));
const {channelPowerGain}=await import(new URL("./power-comparison.js"+new URL(import.meta.url).search,import.meta.url));
const {portCompressionLimit,PORT_COMPRESSION_LIMIT_ID}=await import(new URL("./port-compression.js"+new URL(import.meta.url).search,import.meta.url));
const finite=Number.isFinite;
export const DEFAULT_VOLTAGE_LIMIT=320;
const amplitudePanels=new Set(["power","excursion","velocity","driver-power","apparent-driver-power"]);
/** Per-amplifier open-circuit RMS voltage at the solved drive, after signal
 * processing. For separate amp channels a common scale must satisfy each one. */
export function amplifierVoltageLimit(result,record,limit=DEFAULT_VOLTAGE_LIMIT){
  const input=record?.values?.Eg;
  if(!finite(input)||input<=0||record?.stockReadOnly||record?.stockText||!finite(limit)||limit<=0)return null;
  const baseline=result.charts.power?.find(t=>t.id==="spl"&&t.unit==="dB");
  const signal=record.signal,rows=record.drivers?.rows??[], independent=signal?.independent&&rows.length>1;
  const values=[],limitStates=[];
  for(const [i,hz] of (result.freq??[]).entries()){
    const spl=baseline?.values?.[i];
    const system=channelPowerGain(signal?.system,hz);
    const local=independent?Math.max(...rows.map((_,n)=>channelPowerGain(signal?.mounts?.[n+1],hz))):channelPowerGain(signal?.mounts?.[1],hz);
    const scale=result.portLossMaximum?.driveScale?.[i]??1;
    const v=input*Math.sqrt(system*local)*scale;
    const out=finite(spl)&&spl>-990&&finite(v)&&v>0?spl+20*Math.log10(limit/v):null;
    values.push(finite(out)?out:null);
    limitStates.push(finite(out)?"bounded":v===0?"unbounded":"unknown");
  }
  return {id:VOLTAGE_LIMIT_ID,label:"Amplifier voltage limit",unit:"dB",values,limitStates,limitConfigured:true,defaultVisible:true};
}
export function maximumOutputView(result,options={},record){
  if(!result?.charts||(!options.enabled&&options.voltageEnabled===undefined&&!options.portCompressionEnabled))return result;
  const f=result.freq??[], raw=(result.charts["maximum-spl"]??[]).filter(t=>t.id!==VOLTAGE_LIMIT_ID&&t.id!==PORT_COMPRESSION_LIMIT_ID);
  if(options.voltageEnabled){
    const v=amplifierVoltageLimit(result,record,options.voltageLimit??DEFAULT_VOLTAGE_LIMIT);
    if(v)raw.push(v);
  }
  const port=options.portCompressionEnabled?portCompressionLimit(result,record,options.portCompressionMargin??0):null;
  if(port?.trace)raw.push(port.trace);
  const limitCurves=selectMaximumSplCurves(raw,options);
  const ceiling=limitCurves.find(t=>t.id===MAXIMUM_SPL_ID);
  const maxPanel=[...raw.filter(t=>![MAXIMUM_SPL_ID,"maximum-spl-room"].includes(t.id)),
    ...limitCurves.filter(t=>[MAXIMUM_SPL_ID,"maximum-spl-room"].includes(t.id))];
  if(result.portLossMaximum&&options.enabled){
    const baseline=result.charts.power?.find(t=>t.id==="spl"&&t.unit==="dB");
    const drive=result.portLossMaximum.driveScale;
    const solved={id:MAXIMUM_SPL_ID,label:"Maximum SPL",unit:"dB",defaultVisible:true,limitConfigured:true,
      values:f.map((_,i)=>finite(drive[i])&&finite(baseline?.values?.[i])?baseline.values[i]:null),
      limitStates:f.map((_,i)=>finite(drive[i])&&finite(baseline?.values?.[i])?"bounded":"unknown"),
      bindingConstraint:result.portLossMaximum.bindings};
    const valid=solved.values.filter(finite).length;
    return {...result,charts:{...result.charts,"maximum-spl":[...maxPanel.filter(t=>t.id!==MAXIMUM_SPL_ID),solved]},
      maximumOutput:{enabled:true,valid,samples:f.length}};
  }
  if(!options.enabled)return {...result,charts:{...result.charts,"maximum-spl":maxPanel}};
  const baseline=result.charts.power?.find(t=>t.id==="spl"&&t.unit==="dB");
  const delta=f.map((_,i)=>{
    const a=baseline?.values?.[i], b=ceiling?.values?.[i];
    if(!finite(a)||a<=-990||!finite(b))return null;
    const d=b-a,scale=10**(d/20);
    return finite(d)&&finite(scale)&&scale>0?d:null;
  });
  const charts={...result.charts};
  for(const [panel,traces] of Object.entries(charts)){
    if(!amplitudePanels.has(panel)||!Array.isArray(traces))continue;
    charts[panel]=traces.map(t=>{
      if(!["dB","W","mm","m/s","V","A","Pa"].includes(t.unit))return t;
      return {...t,values:t.values.map((v,i)=>{
        const d=delta[i];if(!finite(v)||!finite(d))return null;
        const out=t.unit==="dB"?v+d:v*10**(d/(t.unit==="W"?10:20));
        return finite(out)?out:null;
      })};
    });
  }
  // Keep the original separate limits so the panel controls can be toggled;
  // the envelope is updated using the selected native-frequency limits.
  charts["maximum-spl"]=maxPanel;
  const valid=delta.filter(finite).length;
  const warnings=[...(result.warnings??[]),...(port?.warnings??[])];
  if(!valid)warnings.push("Maximum output mode: no valid enabled limit. Enter driver ratings or enable a supported constraint.");
  else if(valid<f.length)warnings.push("Maximum output mode: some frequency samples have no finite limit; amplitude-dependent curves are omitted there.");
  return {...result,charts,warnings,maximumOutput:{enabled:true,valid,samples:f.length}};
}
