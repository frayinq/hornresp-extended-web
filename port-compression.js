/** Experimental port compression onset estimate. STV's published measured
 * Strouhal correlation and the revised coefficient set used by the Optimal
 * Port Designer: https://www.diyaudio.com/community/threads/investigating-port-resonance-absorbers-and-port-geometries.388264/page-49
 * https://freespeakertools.com/port-optimizer/
 *
 * This is an approximately 1 dB onset criterion for optimized round flares,
 * applied as a rough equal-area proxy to the solver's constant-area ducts.
 * It is not a predicted loss curve, a CFD model, or proof of safe operation.
 * Use peak (not RMS or peak-to-peak) particle velocity at both ends; the
 * worst end binds. No implicit area or length correction is added.
 */
export const PORT_COMPRESSION_LIMIT_ID="maximum-spl-port-compression";
const finite=Number.isFinite, positive=x=>finite(x)&&x>0;
const boxes=new Set(["bp4","bp6s","bp6p","bp8s","bp8p","bpa","bpb","bpc","dbr","abc","bass-reflex"]);
export function strouhalMinimum(lengthCm,areaCm2){
  if(!positive(lengthCm)||!positive(areaCm2))return null;
  const diameter=2*Math.sqrt(areaCm2/Math.PI);
  const ratio=lengthCm/diameter;
  if(ratio<=.3)return null; // outside even the mathematical correlation domain
  return 7/(ratio-.3)**3+.3;
}
export function portCompressionLimit(result,record,margin=0){
  const warnings=[],freq=result?.freq??[],velocity=result?.charts?.velocity??[];
  const baseline=result?.charts?.power?.find(t=>t.id==="spl"&&t.unit==="dB");
  if(!baseline||record?.stockReadOnly||record?.stockText||!boxes.has(record?.id)){
    return {trace:null,warnings:record?.stockReadOnly||record?.stockText?
      ["Experimental port limit not applied to a read-only stock record."]:
      ["Experimental port limit is available for editable vented and bandpass boxes only."]};
  }
  const values=record.values??{};
  const configured=record.id==="bass-reflex"?
    [{label:"Rear port",area:values.Ap,length:values.Lpt,ids:["rear-port_inlet","rear-port_outlet","port_inlet","port_outlet"]}]:
    [1,2,3].filter(i=>positive(values["Ap"+i])).map(i=>({
      label:"Port "+i,area:values["Ap"+i],length:values["Lp"+i],
      ids:["port_inlet-"+i,"port_outlet-"+i,"port_"+i+"_inlet","port_"+i+"_outlet"]}));
  const ports=[];
  for(const port of configured){
    if(!positive(port.area))continue;
    const traces=velocity.filter(t=>port.ids.includes(t.id)&&t.unit==="m/s"&&t.values?.length===freq.length);
    // A visible inlet and outlet are required. Missing data cannot be
    // silently treated as zero speed.
    if(traces.length<2){warnings.push(port.label+": experimental port limit unavailable (missing inlet/outlet velocity).");continue;}
    const minimum=strouhalMinimum(port.length,port.area);
    if(!positive(minimum)){warnings.push(port.label+": experimental port limit unavailable (port too short for correlation).");continue;}
    const radius=Math.sqrt(port.area/Math.PI)*.01;
    const ratio=port.length/(2*radius*100);
    if(ratio<2.5)warnings.push(port.label+": short-port estimate has especially low confidence (L/D < 2.5).");
    ports.push({...port,traces,radius,minimum:minimum*(1+Math.max(0,finite(margin)?margin:0)/100)});
  }
  if(!ports.length)return {trace:null,warnings:[...warnings,"No supported port velocity/geometry pair for the experimental limit."]};
  const samples=[],limitStates=[];
  for(let i=0;i<freq.length;i++){
    const f=freq[i],spl=baseline.values[i];let best=Infinity,unknown=false;
    if(!positive(f)||!finite(spl)||spl<=-990){samples.push(null);limitStates.push("unknown");continue;}
    for(const port of ports){
      // Empirical low-frequency flow criterion, not a distributed duct
      // resonance model. No extrapolation beyond the quarter-wave region.
      if(f>=343/(4*port.length*.01))continue;
      const speeds=port.traces.map(t=>t.values[i]);
      if(speeds.some(v=>!finite(v)||v<0)){unknown=true;break;}
      const speed=Math.max(...speeds);
      if(speed===0)continue;
      const cap=2*Math.PI*f*port.radius/port.minimum;
      const limit=spl+20*Math.log10(cap/speed);
      if(!finite(limit)){unknown=true;break;}
      best=Math.min(best,limit);
    }
    samples.push(!unknown&&finite(best)?best:null);
    limitStates.push(unknown?"unknown":finite(best)?"bounded":"unbounded");
  }
  warnings.push("Highly experimental port limit: approximate 1 dB onset using STV's revised Strouhal correlation, equivalent round area and worst port end. Includes internal ports as an unvalidated proxy. Not modeled above each port's quarter-wave frequency; no nonlinear loss or tuning shift is predicted.");
  return {trace:{id:PORT_COMPRESSION_LIMIT_ID,label:"Port compression estimate",unit:"dB",values:samples,limitStates,limitConfigured:true,defaultVisible:true},warnings};
}
