/** A resistive nominal-load reference is NOT AC apparent power (VA).
 * Both traces are watts delivered to the load, not watts lost in Rg.
 * Real driver watts come directly from the complex solver, never V²/|Z|.
 */
const {ampPowerEstimate,estimateNominal,resistiveWatts,cleanDriveInput}=await import(new URL("./amp-power.js"+new URL(import.meta.url).search,import.meta.url));
const {highpassStages}=await import(new URL("./highpass.js"+new URL(import.meta.url).search,import.meta.url));
export const POWER_PANEL="apparent-driver-power";
const finite=Number.isFinite;
const minimum=trace=>(trace?.values??[]).reduce((n,v)=>finite(v)&&v>0?Math.min(n,v):n,Infinity);
export function channelPowerGain(channel,f){
  // Same continuous-time constant-Q PEQ and high-pass transfer as
  // hornresp_signal.py. Delays have unity power gain.
  let gain=1;
  for(const band of channel?.filters??[]){
    if(band.enabled===false)continue;
    if(band.type==='highpass'||band.type==='lowpass'){
      const {first,qs}=highpassStages(band),x=f/band.hz,high=band.type==='highpass';
      gain*=((high?x*x:1)/(1+x*x))**first;
      for(const q of qs)gain*=(high?x**4:1)/((1-x*x)**2+(x/q)**2);
      continue;
    }
    const x=f/band.hz,k=x/band.q,r=1-x*x;
    if(band.type==='notch'){gain*=r*r/(r*r+k*k);continue;}
    if(band.db===0)continue;
    const a=10**(band.db/40);
    if(band.type==='lowshelf'||band.type==='highshelf'){
      const low=(a-x*x)**2+a*k*k,high=(1-a*x*x)**2+a*k*k;
      gain*=a*a*(band.type==='lowshelf'?low/high:high/low);
    }else gain*=(r*r+(k*a)**2)/(r*r+(k/a)**2);
  }
  if(channel?.highpass){
    const hp=channel.highpass,{first,qs}=highpassStages(hp),x=f/hp.hz;
    gain*=(x*x/(1+x*x))**first;
    for(const q of qs)gain*=x**4/((1-x*x)**2+(x/q)**2);
  }
  return gain;
}
export function buildPowerComparison(record,result){
  const freq=result?.freq??[],power=result?.charts?.power??[];
  const actual=power.find(t=>t.id==="electrical-watts"&&t.unit==="W"&&t.values?.length===freq.length);
  if(!actual)return [];
  const driver={...actual,id:"driver-watts",label:"Driver power (real W)",defaultVisible:true};
  const v=record?.values??{},signal=record?.signal;
  // Read-only stock imports may include arbitrary native filter/drive modes
  // or compound driver counts. Don't invent a nominal-load reference.
  if(!finite(v.Eg)||!finite(v.Re)||record?.stockReadOnly)return [driver];
  const impedances=result.charts.impedance??[];
  const rating=cleanDriveInput(record.driveInput);
  const ratedLoad=rating?.mode==="power"?rating.loadOhms:null;
  let ref;
  if(signal?.independent&&record.drivers?.rows?.length>1){
    // The source voltage/Rg is per channel, so reference power is the sum
    // for each channel, with series/parallel isobaric coil loads local to it.
    const rows=record.drivers.rows.map((m,i)=>{
      const nominal=estimateNominal(v.Re,minimum(impedances.find(t=>t.id==="driver-impedance-"+(i+1))));
      const factor=m.mount==="isobaric"?((m.coilWiring??record.drivers.wiring)==="series"?2:.5):1;
      return {watts:resistiveWatts(v.Eg,ratedLoad??nominal*factor,v.Rg??0),channel:signal.mounts?.[i+1]};
    });
    if(rows.every(r=>finite(r.watts)))ref=freq.map(f=>channelPowerGain(signal.system,f)*rows.reduce((sum,r)=>sum+r.watts*channelPowerGain(r.channel,f),0));
  }else{
    const estimate=ampPowerEstimate(v,record.drivers,ratedLoad??record.nominalLoadOhms,minimum(impedances.find(t=>t.id==="impedance")));
    if(finite(estimate.nominalWatts))ref=freq.map(f=>estimate.nominalWatts*channelPowerGain(signal?.system,f)*channelPowerGain(signal?.mounts?.[1],f));
  }
  const drive=result.portLossMaximum?.driveScale;
  return ref?[{id:"nominal-watts",label:"Apparent (nominal load)",unit:"W",values:ref.map((x,i)=>finite(x)&&(!drive||finite(drive[i]))?x*(drive?drive[i]**2:1):null),defaultVisible:true},driver]:[driver];
}
/** The actual transducer-terminal input watts and total radiated acoustic watts,
 * with efficiency derived at native frequency samples. Zero drive is undefined. */
export function buildInputOutputPower(result){
  const f=result?.freq??[], existing=result?.charts?.["driver-power"]??[], power=result?.charts?.power??[];
  const byId=new Map(power.filter(t=>["electrical-watts","acoustic-watts"].includes(t.id)&&t.unit==="W").map(t=>[t.id,t]));
  for(const t of existing)if(["electrical-watts","acoustic-watts"].includes(t.id)&&t.unit==="W")byId.set(t.id,t);
  const watts=["electrical-watts","acoustic-watts"].map(id=>byId.get(id)).filter(t=>t?.values?.length===f.length)
    .map(t=>({...t,defaultVisible:true,label:t.id==="electrical-watts"?"Electrical input (all drivers)":"Acoustic output"}));
  const input=watts.find(t=>t.id==="electrical-watts"), output=watts.find(t=>t.id==="acoustic-watts");
  if(!input||!output)return watts;
  const values=input.values.map((w,i)=>{
    const out=output.values[i], pct=100*out/w;
    return finite(w)&&w>0&&finite(out)&&out>=0&&finite(pct)?pct:null;
  });
  return [...watts,{id:"efficiency",label:"Efficiency",unit:"%",values,defaultVisible:true}];
}
export function updatePowerComparison(record,result){
  if(result?.charts){result.charts[POWER_PANEL]=buildPowerComparison(record,result);result.charts["driver-power"]=buildInputOutputPower(result);}
  return result;
}
