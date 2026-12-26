/** Linear output limit per frequency, at the same common drive scaling for
 * all powered cones. Xmax is one-way peak excursion in mm; Pmax is real
 * electrical terminal watts per *physical driver*, not watts at Rg, VA, or
 * nominal-load power. This is a small-signal prediction, not a thermal
 * transient, amplifier, port, passive-radiator or mechanical failure model. */
const {PORT_COMPRESSION_LIMIT_ID}=await import(new URL("./port-compression.js"+new URL(import.meta.url).search,import.meta.url));
const finite=Number.isFinite;
const positive=x=>finite(x)&&x>0;
const validTrace=(t,n)=>Array.isArray(t?.values)&&t.values.length===n;
export const MAXIMUM_SPL_PANEL="maximum-spl";
export const MAXIMUM_SPL_ID="maximum-spl";
export const XMAX_LIMIT_ID="maximum-spl-xmax";
export const PMAX_LIMIT_ID="maximum-spl-pmax";
export const VOLTAGE_LIMIT_ID="maximum-spl-voltage";
const CONSTRAINTS=[
  {key:"xmax",id:XMAX_LIMIT_ID,label:"Xmax limit"},
  {key:"pmax",id:PMAX_LIMIT_ID,label:"Pmax limit"}
];

function limitsFor(record,result){
  // The editable model has one shared set of driver parameters. All physical
  // drivers have this datasheet rating. An isobaric pair contains two such
  // drivers, each constrained individually.
  const extra=record?.hornrespDriver?.extra??{};
  const source=record?.drivers?.rows;
  const rows=Array.isArray(source)&&source.length?source:[{mount:"single"}];
  const mounts=rows.length;
  const driverCount=rows.reduce((n,r)=>n+(r.mount==="isobaric"?2:1),0);
  const n=result?.freq?.length??0;
  const power=result?.charts?.power??[];
  const excursion=result?.charts?.excursion??[];
  const single=!record?.drivers&& !record?.stockReadOnly && !record?.stockText;
  const arrangement=result?.arrangement;
  const matched=record?.drivers && arrangement?.driverCount===driverCount && arrangement?.mountCount===mounts;
  const ratings={
    xmax:positive(extra.Xmax)?extra.Xmax:null,
    pmax:positive(extra.Pmax)?extra.Pmax:null
  };
  const xcurves=rows.map((_,i)=>excursion.find(t=>t.id===(single?"driver":"driver-"+(i+1))&&t.unit==="mm"));
  let pcurves=rows.map((_,i)=>power.find(t=>t.id==="driver-watts-"+(i+1)&&t.unit==="W"));
  const total=power.find(t=>t.id==="electrical-watts"&&t.unit==="W");
  if(single&&!validTrace(pcurves[0],n))pcurves=[total];

  // Legacy worker results that do not expose per-driver power can safely
  // divide aggregate watts only in the explicitly equal-load solution.
  // Independent channels and distinct positions are NOT equal-load.
  const equalAperture=matched && !record?.signal?.independent && arrangement.wiring!=="independent" &&
    (!["th","th1"].includes(record.id)||record.drivers.sharedChambers===true);
  if(equalAperture && validTrace(total,n) && !pcurves.every(t=>validTrace(t,n))){
    pcurves=rows.map(()=>({unit:"W",values:total.values.map(w=>finite(w)?w/driverCount:null)}));
  }
  const geometryKnown=!!(single||matched);
  return {ratings,rows,driverCount,mounts,xcurves,pcurves,
    xmaxAvailable:geometryKnown&&xcurves.every(t=>validTrace(t,n)),
    pmaxAvailable:geometryKnown&&pcurves.every(t=>validTrace(t,n))};
}

/** Metadata for the graph's independent constraint toggles. A configured
 * constraint can still lack solver samples; do not conflate the two. */
export function maximumSplLimits(record,result){
  const {ratings,xmaxAvailable,pmaxAvailable,driverCount,mounts}=limitsFor(record,result);
  return {
    xmax:{value:ratings.xmax,configured:ratings.xmax!==null,available:xmaxAvailable},
    pmax:{value:ratings.pmax,configured:ratings.pmax!==null,available:pmaxAvailable},
    driverCount,mountCount:mounts
  };
}

function calculateLimit(curves,rating,spl,coefficient,available) {
  // Zero positive-magnitude excitation means the respective limit does not
  // bind, not zero SPL. Distinguish from absent, negative or invalid data.
  const values=[],limitStates=[];
  for(let i=0;i<spl.length;i++){
    const baseline=spl[i];
    if(!positive(rating)||!available||!finite(baseline)||baseline<=-990){
      values.push(null);limitStates.push("unknown");continue;
    }
    let value=Infinity,unknown=false;
    for(const trace of curves){
      const sample=trace?.values?.[i];
      if(!finite(sample)||sample<0){unknown=true;break;}
      if(sample===0)continue;
      const limit=baseline+coefficient*(Math.log10(rating)-Math.log10(sample));
      if(!finite(limit)){unknown=true;break;}
      value=Math.min(value,limit);
    }
    if(unknown){values.push(null);limitStates.push("unknown");}
    else if(value===Infinity){values.push(null);limitStates.push("unbounded");}
    else{values.push(value);limitStates.push("bounded");}
  }
  return {values,limitStates};
}

function rawMaximumSpl(record,result){
  const n=result?.freq?.length??0;
  const spl=(result?.charts?.power??[]).find(t=>t.id==="spl"&&t.unit==="dB");
  if(!n||!validTrace(spl,n)||record?.stockReadOnly||record?.stockText)return [];
  const cfg=limitsFor(record,result);
  const traces=[];
  for(const {key,id,label} of CONSTRAINTS){
    const rating=cfg.ratings[key];
    if(!positive(rating))continue;
    const values=calculateLimit(key==="xmax"?cfg.xcurves:cfg.pcurves,rating,spl.values,
      key==="xmax"?20:10,key==="xmax"?cfg.xmaxAvailable:cfg.pmaxAvailable);
    traces.push({id,label,unit:"dB",...values,limitConfigured:true,defaultVisible:true});
  }
  return traces;
}

const sourceId=t=>t.sourceTraceId??t.id;
const recordKey=t=>t.comparisonRecordId??null;
const stateAt=(trace,i)=>{
  if(finite(trace?.values?.[i]))return "bounded";
  return trace?.limitStates?.[i]==="unbounded"?"unbounded":"unknown";
};

/** Filter the raw limit curves according to the panel's independently
 * enabled limits and build the maximum (lower envelope) for each record.
 * Any explicitly enabled constraint with missing data makes the envelope
 * unknown at that sample. If a constraint is unbounded, another known
 * finite one is binding. Options left undefined default to configured
 * ratings per record. No mutation of the raw result or comparison traces. */
export function selectMaximumSplCurves(traces=[],options={}){
  const groups=new Map();
  for(const trace of traces){
    if(![XMAX_LIMIT_ID,PMAX_LIMIT_ID,VOLTAGE_LIMIT_ID,PORT_COMPRESSION_LIMIT_ID,MAXIMUM_SPL_ID].includes(sourceId(trace)))continue;
    const k=recordKey(trace);
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k).push(trace);
  }
  const out=[];
  for(const [key,group] of groups){
    const x=group.find(t=>sourceId(t)===XMAX_LIMIT_ID);
    const p=group.find(t=>sourceId(t)===PMAX_LIMIT_ID);
    const v=group.find(t=>sourceId(t)===VOLTAGE_LIMIT_ID);
    const port=group.find(t=>sourceId(t)===PORT_COMPRESSION_LIMIT_ID);
    const previous=group.find(t=>sourceId(t)===MAXIMUM_SPL_ID);
    const prototype=x??p??v??port??previous;
    const enabled={
      xmax:options.xmaxEnabled??!!x,
      pmax:options.pmaxEnabled??!!p,
      voltage:options.voltageEnabled??!!v,
      port:!!port&&(options.portCompressionEnabled??true)
    };
    const wanted=[...(enabled.xmax?[["xmax",x]]:[]),...(enabled.pmax?[["pmax",p]]:[]),...(enabled.voltage?[["voltage",v]]:[]),...(enabled.port?[["port",port]]:[])];
    if(!wanted.length||!prototype)continue;
    const n=prototype.values.length;
    const {values,limitStates,bindingConstraint}=Array.from({length:n},(_,i)=>{
      let unknown=false,minimum=Infinity,binding=null;
      for(const [kind,trace] of wanted){
        const state=stateAt(trace,i);
        if(state==="unknown"){unknown=true;break;}
        if(state==="unbounded")continue;
        const v=trace.values[i];
        if(v<minimum-1e-10){minimum=v;binding=kind;}
        else if(Math.abs(v-minimum)<1e-10){minimum=Math.min(minimum,v);binding=(binding==="xmax"&&kind==="pmax")?"both":"multiple";}
      }
      if(unknown)return [null,"unknown",null];
      if(!finite(minimum))return [null,"unbounded",null];
      return [minimum,"bounded",binding];
    }).reduce((acc,[value,state,binding])=>{
      acc.values.push(value);acc.limitStates.push(state);acc.bindingConstraint.push(binding);return acc;
    },{values:[],limitStates:[],bindingConstraint:[]});

    // Reuse the original comparison ID, label, palette etc. If the raw
    // data has no combined trace yet, match compare-curves' documented ID
    // and label shape (record name · curve).
    const envelope={...prototype,...previous};
    envelope.id=key===null?MAXIMUM_SPL_ID:previous?.id??JSON.stringify([key,MAXIMUM_SPL_PANEL,MAXIMUM_SPL_ID,0]);
    if(key===null){delete envelope.sourceTraceId;envelope.label="Maximum SPL";}
    else{
      envelope.sourceTraceId=MAXIMUM_SPL_ID;
      const name=prototype.label.replace(/ · (?:Xmax limit|Pmax limit|Amplifier voltage limit|Port compression estimate|Maximum SPL)$/, "");
      envelope.label=name+" · Maximum SPL";
      // Preserve direction-specific dashed styles on raw limits.
      envelope.comparisonTraceIndex=previous?.comparisonTraceIndex??2;
    }
    Object.assign(envelope,{unit:"dB",values,limitStates,bindingConstraint,
      defaultVisible:true,limitConfigured:true});
    // Draw raw limits first; the lower envelope overlays them.
    if(enabled.xmax&&x)out.push(x);
    if(enabled.pmax&&p)out.push(p);
    if(enabled.voltage&&v)out.push(v);
    if(enabled.port&&port)out.push(port);
    out.push(envelope);
    const gain=group.find(t=>t.roomTransfer)?.roomTransfer;
    if(gain){
      const adjusted=values.map((v,i)=>finite(v)&&finite(gain[i])?v+gain[i]:null);
      if(adjusted.some(finite)){
        const id="maximum-spl-room";
        out.push({...envelope,id:key===null?id:JSON.stringify([key,MAXIMUM_SPL_PANEL,id,0]),
          sourceTraceId:id,label:envelope.label+" + room",values:adjusted,
          limitStates:adjusted.map(v=>finite(v)?"bounded":"unknown"),
          bindingConstraint:bindingConstraint.map((v,i)=>finite(adjusted[i])?v:null),
          comparisonTraceIndex:(envelope.comparisonTraceIndex??2)+1});
      }
    }
  }
  return out;
}

export function buildMaximumSpl(record,result,options={}){
  return selectMaximumSplCurves(rawMaximumSpl(record,result),options);
}

export function updateMaximumSpl(record,result,options={}){
  if(result?.charts){
    // Keep both raw traces in the solver result even if one limit is
    // initially disabled; selection is a presentation-level operation.
    const raw=rawMaximumSpl(record,result);
    if(result.roomTransfer)for(const t of raw)t.roomTransfer=result.roomTransfer;
    const combined=selectMaximumSplCurves(raw,options).filter(t=>!raw.includes(t));
    result.charts[MAXIMUM_SPL_PANEL]=[...raw,...combined];
    result.maximumSplLimits=maximumSplLimits(record,result);
  }
  return result;
}
