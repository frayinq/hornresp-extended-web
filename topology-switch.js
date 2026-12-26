/** Explicit in-place topology conversion. Native defaults own newly required
 * fields; only acoustically compatible quantities cross the boundary. */
const {arrangementAvailable,readArrangement,writeArrangement,fittedTapPair}=await import(new URL("./driver-arrangement-ui.js"+new URL(import.meta.url).search,import.meta.url));
const {portCavities}=await import(new URL("./enclosure-port-topology.js"+new URL(import.meta.url).search,import.meta.url));
const {normalizeSteppedSegments}=await import(new URL("./horn-area-links.js"+new URL(import.meta.url).search,import.meta.url));
const copy=v=>structuredClone(v);
const own=(o,k)=>Object.hasOwn(o??{},k);
const positive=v=>Number.isFinite(v)&&v>0;
const pairPositive=(v,a,b)=>positive(v[a])&&positive(v[b]);
const choices=p=>p?.choices?.map(c=>typeof c==="object"?c.value:c);
const accepts=(p,v)=>p&&(choices(p)?choices(p).includes(v):
  typeof v==="number"?Number.isFinite(v)&&(p.min==null||v>=p.min)&&(p.max==null||v<=p.max):typeof v==="boolean"||typeof v==="string");
const connections=new Set(["entry_station","stub_station","front_entry_station","rear_entry_station"]);
const sameList=(a,b)=>a?.length>0&&JSON.stringify(a)===JSON.stringify(b);
const rearKind=(t,v)=>t.id==="bass-reflex"?"vented":t.id==="passive-radiator"?"passive":
 (t.mode==="serial-rear"||t.mode==="paraflex")?"none":
 v.rear_kind??(pairPositive(v,"Vrc","Lrc")?"closed":"none");
const mountCount=s=>s.drivers?.rows?.length??1;

export function convertTopology(source,from,to,fresh) {
  if(!source||source.stockReadOnly||!from||!to||!fresh||fresh.id!==to.id)throw new Error("Choose an editable enclosure model.");
  if(from.id===to.id)return {record:copy(source),warnings:[]};
  const next=copy(fresh),src=source.values||{},dst=next.values;
  const oldParams=new Map((from.params||[]).map(p=>[p.key,p])),newParams=new Map((to.params||[]).map(p=>[p.key,p]));
  const warnings=[];
  // Nothing not in the destination schema is sent into Hornresp's typed ABI.
  for(const key of Object.keys(dst))if(!newParams.has(key))delete dst[key];
  function carry(key,{driver=false}={}){
    const p=newParams.get(key),q=oldParams.get(key);
    if(!p||!q||p.unit!==q.unit||!own(src,key))return false;
    if(!driver&&!accepts(p,src[key]))return false;
    dst[key]=src[key];return true;
  }
  function transferPair(a,b,allowZero=false){
    const valid=pairPositive(src,a,b)||(allowZero&&src[a]===0&&src[b]===0);
    if(valid&&[a,b].every(k=>oldParams.has(k)&&accepts(newParams.get(k),src[k]))){carry(a);carry(b);return true;}
    return false;
  }
  // Driver T/S measurements, drive and nominal wiring are record-level.
  for(const [key,p] of newParams)if(p.group==="driver")carry(key,{driver:true});
  for(const key of ["driverInputs","hornrespDriver"])if(own(source,key))next[key]=copy(source[key]);
  carry("space");carry("radiation");carry("spacing");
  if(own(src,"space")&&src.space!==dst.space)warnings.push("Radiation space reset to a supported placement.");

  // Same physical horn paths may retain actual areas and lengths, but an
  // unsupported profile becomes conical rather than silently losing geometry.
  const oldPaths=new Map((from.sections||[]).map(p=>[p.group,p]));
  for(const p of to.sections||[]){
    const rows=source.sections?.[p.group];
    const required=Math.max(p.min??1,...[...newParams].filter(([k])=>connections.has(k)&&(
      p.group==="main"&&!k.startsWith("front_")&&!k.startsWith("rear_")||
      p.group==="front"&&k.startsWith("front_")||p.group==="rear"&&k.startsWith("rear_")))
      .map(([k])=>Number(dst[k])-(k==="stub_station"?1:0)));
    if(!oldPaths.has(p.group)||!Array.isArray(rows)||rows.length<required||rows.length>(p.max??1024)||
        rows.some(s=>![s.a,s.b,s.l].every(v=>positive(v)&&v>=.0001&&v<=1e7)))continue;
    next.sections[p.group]=rows.map(row=>{
      const r=copy(row);
      if(!p.profiles.includes(r.profile)){
        r.profile=p.profiles.includes("Con")?"Con":p.profiles[0];
        if(!warnings.includes("Unsupported flare types replaced; retained segment dimensions."))warnings.push("Unsupported flare types replaced; retained segment dimensions.");
      }
      const meta=p.paramProfiles?.[r.profile];
      if(!meta)delete r.param;
      else if(!Number.isFinite(r.param)||r.param<meta.min||r.param>meta.max)r.param=meta.value;
      if(r.profile==="Cyl"&&r.a!==r.b)r.profile=p.profiles.includes("Con")?"Con":r.profile;
      return r;
    });
  }
  // Each native preset owns the new entry station, rather than carrying a
  // numerically identical key whose backing variant would become misleading.
  for(const k of connections){
    if(!newParams.has(k))continue;
    const group=k.startsWith("front_")?"front":k.startsWith("rear_")?"rear":"main";
    const count=next.sections[group]?.length??0,low=k==="stub_station"?1:2,high=count+(k==="stub_station"?1:0);
    dst[k]=Math.max(low,Math.min(high,Math.round(dst[k]??low)));
  }

  // Chamber / frame dimensions that carry the same physical meaning.
  if(from.family==="direct"&&to.family==="direct"){
    for(let n=1;n<=9;n++)if(transferPair("Vc"+n,"Lc"+n)){
      carry("Lo"+n);
      if(positive(dst["Lo"+n])&&dst["Lo"+n]>dst["Lc"+n])dst["Lo"+n]=Math.min(dst["Lc"+n],Math.max(0,fresh.values["Lo"+n]??0));
    }
    carry("QL");
  }
  for(const key of ["baffle_area","front_depth","rear_depth"])carry(key);
  transferPair("Vtc","Atc",true);
  const oldRear=rearKind(from,src);
  const rearOptions=choices(newParams.get("rear_kind"));
  if(rearOptions){
    if(rearOptions.includes(oldRear)&&!(to.id==="front-loaded"&&oldRear==="none"))dst.rear_kind=oldRear;
    else if(oldRear!=="none"&&rearOptions.includes("closed")&&pairPositive(src,"Vrc","Lrc")){
      dst.rear_kind="closed";warnings.push("Incompatible rear termination changed to sealed.");
    }
  }
  const targetRear=rearKind(to,dst);
  if(oldRear!=="none"&&targetRear!=="none")transferPair("Vrc","Lrc");
  if(oldRear==="lined"&&targetRear==="lined"){carry("Fr");carry("Tal");}
  if(oldRear==="vented"&&targetRear==="vented"&&transferPair("Ap","Lpt")){carry("Qp");carry("Kp");}
  // Passive radiator and numbered ports are only carried when the acoustic
  // connection still represents the very same chamber(s) and outlet.
  if(from.id==="passive-radiator"&&to.id==="passive-radiator")
    for(const key of ["Sp1","Mmp","Cmp","Rmp","Added Mass"])carry(key);
  for(let n=1;n<=9;n++)if(sameList(portCavities[from.id]?.[n-1],portCavities[to.id]?.[n-1])&&
      transferPair("Ap"+n,"Lp"+n)){carry("Qp"+n);carry("Kp"+n);}
  if(from.mode===to.mode&&["tapped","serial-rear"].includes(to.mode)){
    if(transferPair("Ap1","Lp",true)){carry("Qp1");carry("Kp1");carry("throat_flare");}
    if(to.mode==="tapped"&&transferPair("Ap","Lpt",true)){carry("Qp");carry("Kp");}
  }
  if(to.mode==="serial"&&from.mode==="serial"&&dst.space!==0&&
      next.sections.main?.every(x=>["Con","Exp","Par"].includes(x.profile))){
    for(const key of ["horn_filling","fill_fr","fill_tal"])carry(key);
  }
  if(to.mode==="serial"&&dst.rear_kind!=="vented"&&own(dst,"radiation"))dst.radiation="front";
  if(to.mode==="serial"&&dst.rear_kind==="vented"&&!pairPositive(dst,"Ap","Lpt")){
    dst.rear_kind="closed";if(own(dst,"radiation"))dst.radiation="front";
    warnings.push("Rear port is unavailable; retained the enclosed rear chamber.");
  }
  // A partly transferred chamber/duct pair is invalid, so use complete
  // native defaults, not one mixed old/new dimension.
  for(const [a,b] of [["Vtc","Atc"],["Vrc","Lrc"],["Ap1","Lp"]]){
    if(own(dst,a)&&own(dst,b)&&positive(dst[a])!==positive(dst[b])){
      dst[a]=fresh.values[a];dst[b]=fresh.values[b];
    }
  }
  // Driver mount count and wiring are independent of geometry except mixed
  // tapped mount types, which cannot be represented by a co-located topology.
  const tapped=to.mode==="tapped",fromTapped=from.mode==="tapped";
  const sourceCount=mountCount(source);
  const oldArrangement=readArrangement(source,fromTapped?(source.sections?.main?.length??0):0);
  let config=copy(oldArrangement),retainedArrangement=true;
  if(!arrangementAvailable(to)){
    config={wiring:"parallel",rows:[{mount:"single"}]};
    retainedArrangement=sourceCount===1&&oldArrangement.rows[0].mount==="single";
    if(!retainedArrangement)warnings.push("This model has no multiple-mount arrangement; kept one driver.");
  }else if(!tapped){
    const lead=config.rows[0];
    const type=r=>[r.mount,r.mount==="isobaric"?(r.coilWiring||config.wiring):null].join("/");
    if(config.rows.some(r=>type(r)!==type(lead))){
      config.rows=[lead];retainedArrangement=false;
      warnings.push("Mixed tapped mounts cannot share this model; kept Mount 1 and its wiring.");
    }
    delete config.sharedChambers;
    config.rows.forEach(r=>delete r.taps);
  }
  if(tapped){
    const n=next.sections.main?.length??0;
    const pair=fromTapped?source.taps:to.id==="th1"?[2,3]:next.taps;
    next.taps=fittedTapPair(pair,n);
    config.rows.forEach(r=>{
      const previous=r.taps,planned=fittedTapPair(fromTapped?previous||pair:pair,n);
      if(previous&&previous.some((v,i)=>v!==planned[i])&&!warnings.includes("Tap positions fitted to the new path."))warnings.push("Tap positions fitted to the new path.");
      r.taps=planned;
    });
  }else delete next.taps;
  if(arrangementAvailable(to))writeArrangement(next,config,tapped?(next.sections.main?.length??0):0);
  const n=mountCount(next);
  if(retainedArrangement&&own(source,"nominalLoadOhms"))next.nominalLoadOhms=source.nominalLoadOhms;
  if(source.signal){
    const signal=copy(source.signal);
    signal.mounts=Object.fromEntries(Object.entries(signal.mounts||{}).filter(([key])=>Number(key)<=n));
    if(n===1)signal.independent=false;
    next.signal=signal;
  }
  if(source.driveLimit){
    const limit=copy(source.driveLimit);
    limit.overrides=Object.fromEntries(Object.entries(limit.overrides||{}).filter(([key])=>Number(key)<=n));
    next.driveLimit=limit;
    warnings.push("Drive target retained; recalculate Xmax limit for the new enclosure.");
  }
  if(source.allowSteppedSegments===true)next.allowSteppedSegments=true;
  normalizeSteppedSegments(to,next);
  return {record:next,warnings};
}
