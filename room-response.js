/** Room transfer is a presentation-only pressure correction. The physical
 * enclosure solution and its drive limits are never changed by this model. */
const {updateGroupDelay}=await import(new URL("./group-delay.js"+new URL(import.meta.url).search,import.meta.url));
const finite=Number.isFinite;
export const wrapDegrees=x=>((x+180)%360+360)%360-180;
export function unwrapDegrees(values){
  let last=null;
  return values.map(v=>{
    if(!finite(v)){last=null;return null;}
    const next=last===null?v:last+wrapDegrees(v-last);
    last=next;return next;
  });
}
export function interpolateRoomSample(freq,values,hz){
  if(!freq.length||!finite(hz)||hz<freq[0]||hz>freq.at(-1))return null;
  let lo=0,hi=freq.length-1;
  while(lo<hi){const m=(lo+hi)>>1;if(freq[m]<hz)lo=m+1;else hi=m;}
  if(freq[lo]===hz||lo===0)return finite(values[lo])?values[lo]:null;
  const a=values[lo-1],b=values[lo];
  if(!finite(a)||!finite(b))return null;
  const t=Math.log(hz/freq[lo-1])/Math.log(freq[lo]/freq[lo-1]);
  return a+t*(b-a);
}
export function validateRoomProfile(p){
  if(!p||!Array.isArray(p.freq)||!Array.isArray(p.gainDb)||p.freq.length!==p.gainDb.length||p.freq.length>10000
     ||!p.freq.every(Number.isFinite)||!p.gainDb.every(x=>x==null||finite(x)))return null;
  const records=Array.isArray(p.records)&&p.records.length>=2&&p.records.length<=10000&&
    p.records.every((r,i,a)=>Array.isArray(r)&&r.length===2&&r.every(finite)&&r[0]>0&&(!i||r[0]>a[i-1][0]))?p.records:null;
  const validGrid=p.freq.length>=2&&p.freq.every((f,i)=>f>0&&(!i||f>p.freq[i-1]));
  if(!validGrid&&!records)return null;
  const phase=validGrid&&Array.isArray(p.phaseDeg)&&p.phaseDeg.length===p.freq.length&&p.phaseDeg.every(x=>x==null||finite(x))&&p.phaseDeg.some(finite)?p.phaseDeg:null;
  return {name:String(p.name||'Room gain').slice(0,180),enabled:p.enabled!==false,freq:p.freq,gainDb:p.gainDb,...(records?{records}:{}),...(phase?{phaseDeg:phase}:{}),...(typeof p.libraryId==="string"?{libraryId:p.libraryId.slice(0,180)}:{}),...(typeof p.category==="string"?{category:p.category.slice(0,40)}:{}),...(typeof p.notes==="string"?{notes:p.notes.slice(0,2000)}:{}),...(typeof p.source==="string"?{source:p.source.slice(0,180)}:{})};
}
/** A room profile belongs to a record, not to the driver database entry. */
export function roomProfileSummary(raw){
  const p=validateRoomProfile(raw);
  return p?{loaded:true,enabled:p.enabled,name:p.name,text:"Room response "+(p.enabled?"on":"off")+" · "+p.name}
    :{loaded:false,enabled:false,name:"",text:"Room response off · No profile"};
}
export function roomResponseView(result,profile){
  if(!profile||profile.enabled===false||!result?.charts)return result;
  const charts={...result.charts},freq=result.freq??[];
  const grid=profile.records?.length?profile.records.map(r=>r[0]):profile.freq;
  const mag=profile.records?.length?profile.records.map(r=>r[1]):profile.gainDb;
  const gain=freq.map(f=>interpolateRoomSample(grid,mag,f));
  const phase=freq.map(f=>profile.phaseDeg?interpolateRoomSample(profile.freq,profile.phaseDeg,f):null);
  const shift=(v,i,offset)=>finite(v)&&finite(offset[i])?v+offset[i]:null;
  for(const panel of ['power','maximum-spl']){
    if(!Array.isArray(charts[panel]))continue;
    charts[panel]=charts[panel].filter(t=>t.id!=='room-gain').map(t=>{
      if(t.unit!=='dB')return t;
      const values=t.values.map((v,i)=>shift(v,i,gain));
      return {...t,values,...(Array.isArray(t.limitStates)?{limitStates:t.limitStates.map((state,i)=>finite(gain[i])?state:'unknown')}:{}),
        ...(Array.isArray(t.bindingConstraint)?{bindingConstraint:t.bindingConstraint.map((value,i)=>finite(gain[i])?value:null)}:{})};
    });
  }
  // Solver provides both wrapped (°) and continuous (deg) phase. Preserve
  // this distinction so display wrapping and group-delay differentiation work.
  charts.phase=(charts.phase??[]).map(t=>{
    if(!['°','deg'].includes(t.unit))return t;
    return {...t,values:t.values.map((v,i)=>{
      const corrected=shift(v,i,phase);return finite(corrected)&&t.unit==='°'?wrapDegrees(corrected):corrected;
    })};
  });
  const warnings=[...(result.warnings??[])];
  if(!gain.some(finite))warnings.push('The room profile has no usable overlap with this frequency sweep.');
  // Profile capabilities are indicated in the room library. Missing phase
  // and intentional range masking are not run-time simulation errors.
  const out={...result,charts,warnings,roomResponse:{enabled:true,name:profile.name}};
  updateGroupDelay(out);
  return out;
}
