// Geometry controls should advertise the actual solver domain. Native box
// ports are active members of the selected topology, not optional horn ducts.
// This is an editor constraint, not a new acoustic solver limit. Existing
// records (including imported sub-litre and disabled zero chambers) retain
// their exact volumes until the user explicitly edits the volume itself.
export function chamberEditorMinimum(model,state,p){
  const k=p.key,v=state.values;
  if(k==="Vtc"&&p.unit==="cm3")
    return Number(v.Vtc)>0||Number(v.Atc)>0?1000:undefined;
  if(k==="Vrc"&&p.unit==="L")
    return model.family==="horn"&&v.rear_kind==="none"?undefined:1;
  if(/^Vc[1-3]$/.test(k)&&p.unit==="L")return 1;
  return undefined;
}
/** Ordinary positive acoustic geometry edits have a 1 cm/1 cm² floor.
 * Disabled horn chambers are still paired zeros, the optional BP6 port can
 * still be closed with area zero, and port length/outlet spacing are unchanged.
 * Solver/catalog and existing imported values are deliberately untouched. */
export function enclosureGeometryMinimum(model,state,p){
  const k=p.key,v=state.values;
  if(p.unit==="cm"){
    if(k==="Lrc"&&model.family==="horn"&&v.rear_kind==="none")return null;
    if(k==="Lrc"||/^Lc[1-3]$/.test(k)||k==="front_depth"||k==="rear_depth")
      return {minimum:1};
    return null;
  }
  if(p.unit!=="cm2")return null;
  if(k==="Atc")return Number(v.Vtc)>0||Number(v.Atc)>0?{minimum:1}:null;
  if(k==="baffle_area")return {minimum:1,replaceMinimum:true}; // actual physical area is still constrained by Sd
  if(!/^Ap(?:[1-3])?$/.test(k))return null;
  if(model.family==="horn"){
    const active=k==="Ap1"?Number(v.Ap1)>0||Number(v.Lp)>0:
      k==="Ap"?v.rear_kind==="vented"||Number(v.Ap)>0||Number(v.Lpt)>0:false;
    return active?{minimum:1}:null;
  }
  if(model.family==="direct"){
    const allowZero=k==="Ap2"&&(model.id==="bp6s"||(model.id==="bp6p"&&v.radiation==="front"));
    return {minimum:1,allowZero};
  }
  return null;
}
export const positiveGeometryValue=(value,positiveMinimum)=>Number.isFinite(positiveMinimum)&&value>0&&value<positiveMinimum?positiveMinimum:value;
export function enclosureInputSpec(model,state,p){
  const k=p.key,v=state.values;
  if(model.family==="direct"){
    const optionalSecondPort=k==="Ap2"&&(model.id==="bp6s"||(model.id==="bp6p"&&v.radiation==="front"));
    const required=(model.mode==="stock-box"&&/^(?:Ap\d+|Ap|Vrc|Lrc)$/.test(k))||
      (model.mode==="sealed"&&["Vrc","Lrc","Tal"].includes(k));
    if(required&&!optionalSecondPort&&p.min===0)p={...p,min:.0001};
    if(optionalSecondPort)p={...p,tip:p.tip+" Set to zero only if you intentionally want the native BP4 response with the second port closed."};
  }
  const minimum=chamberEditorMinimum(model,state,p);
  if(minimum!=null)p={...p,min:Math.max(p.min??0,minimum)};
  const geometry=enclosureGeometryMinimum(model,state,p);
  if(geometry)p=geometry.allowZero?{...p,positiveMin:geometry.minimum}:
    {...p,min:geometry.replaceMinimum?geometry.minimum:Math.max(p.min??0,geometry.minimum)};
  return p;
}
export function enclosureValueProblem(model,state,p,value){
  const k=p.key,v={...state.values,[k]:value};
  const volumeMin=chamberEditorMinimum(model,state,p);
  if(volumeMin!=null&&value<volumeMin)return "Enabled chamber volume must be at least 1 L.";
  const geometry=enclosureGeometryMinimum(model,state,p);
  if(geometry&&value<geometry.minimum&&!(geometry.allowZero&&value===0))
    return (p.unit==="cm2"?"Enclosure area must be at least 1 cm².":"Enabled chamber/frame depth must be at least 1 cm.")+(geometry.allowZero?" Enter exactly 0 only to close the optional port.":"");
  if(/^L[co][12]$/.test(k)){
    const n=k.slice(2);
    if(v["Lo"+n]>v["Lc"+n])return "Driver offset Lo"+n+" must not exceed chamber depth Lc"+n+".";
  }
  if(k==="baffle_area"&&(model.id==="flat_baffle"?value<=v.Sd:value<v.Sd))
    return "Baffle area must "+(model.id==="flat_baffle"?"exceed":"be at least")+" the effective driver area Sd.";
  if(v.rear_kind==="lined"&&["Tal","Vrc","Lrc"].includes(k)){
    const radius=Math.sqrt(1000*v.Vrc/v.Lrc/Math.PI);
    if(v.Tal>=v.Lrc||v.Tal>=radius)return "Rear chamber lining must leave open air space. Reduce the lining thickness or enlarge the chamber.";
  }
  return "";
}
export function enclosureParamVisible(model,state,p){
  const k=p.key,v=state.values;
  if(["Lp2","Qp2","Kp2"].includes(k)&&["bp6s","bp6p"].includes(model.id)&&v.Ap2===0)return false;
  return showParam(p,v);
}
function matches(test, value) { return Array.isArray(test) ? test.includes(value) : test === value; }
export function showParam(p, values) {
  if (!p.showWhen) return true;
  if (typeof p.showWhen === "string") return Boolean(values[p.showWhen]);
  if ("key" in p.showWhen && "value" in p.showWhen) return matches(p.showWhen.value, values[p.showWhen.key]);
  return Object.entries(p.showWhen).every(([k,v]) => matches(v,values[k]));
}
