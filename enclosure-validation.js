// Geometry controls should advertise the actual solver domain. Native box
// ports are active members of the selected topology, not optional horn ducts.
export function enclosureInputSpec(model,state,p){
  const k=p.key,v=state.values;
  if(model.family==="direct"){
    const optionalSecondPort=k==="Ap2"&&(model.id==="bp6s"||(model.id==="bp6p"&&v.radiation==="front"));
    const required=(model.mode==="stock-box"&&/^(?:Ap\d+|Ap|Vrc|Lrc)$/.test(k))||
      (model.mode==="sealed"&&["Vrc","Lrc","Tal"].includes(k));
    if(required&&!optionalSecondPort&&p.min===0)p={...p,min:.0001};
    if(optionalSecondPort)p={...p,tip:p.tip+" Set to zero only if you intentionally want the native BP4 response with the second port closed."};
  }
  return p;
}
export function enclosureValueProblem(model,state,p,value){
  const k=p.key,v={...state.values,[k]:value};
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
