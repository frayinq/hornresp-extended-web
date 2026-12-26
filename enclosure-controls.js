/** Presentation-only enclosure control taxonomy. Nothing here changes
 * solver keys, record values, units, or the native supported domain. */
const specialist=new Set([
  "QL","Fr","Tal","horn_filling","fill_fr","fill_tal",
  "Qp","Kp","Qp1","Kp1","Qp2","Kp2","Qp3","Kp3","throat_flare"
]);
const captions={
  rear_kind:"Type",baffle_area:"Area",front_depth:"Front depth",rear_depth:"Rear depth",
  horn_filling:"Stuffing",fill_fr:"Fr",fill_tal:"Tal",
  throat_flare:"Flare","Added Mass":"Added mass"
};
export function isAdvancedEnclosureParam(p){
  return specialist.has(p?.key)||!!p?.portControl;
}
export function enclosureControlSpec(p,{tip,groupLabel}={}){
  const label=captions[p.key]??p.key??p.label;
  return {...p,label,accessibleLabel:[label,p.label!==label?p.label:groupLabel].filter(Boolean).join(" · "),tip:tip??p.tip};
}
export function isAdvancedSettingActive(p,values={}){
  if(!isAdvancedEnclosureParam(p))return false;
  const k=p.key,v=values[k];
  if(v===undefined)return false;
  if(k==="Fr"||k==="Tal")return values.rear_kind==="lined";
  if(k==="horn_filling")return v!=="none";
  if(k==="fill_fr"||k==="fill_tal")return values.horn_filling!=="none"&&!!values.horn_filling;
  return !Object.is(v,p.value);
}
/** Optional geometry currently in use remains easy to see in Basic;
 * other specialist inputs retain configured values unchanged and are
 * discoverable in Advanced. Required Bes/Hyp parameters are segment
 * controls outside this catalog-based classifier and always rendered. */
export function enclosureControlShown(p,values,advanced=false){
  if(advanced||!isAdvancedEnclosureParam(p))return true;
  return (p.key==="throat_flare"||p.key==="horn_filling")
    &&isAdvancedSettingActive(p,values);
}
export function enclosureSpecialistSummary(params,values,isApplicable=()=>true){
  const fields=params.filter(p=>isAdvancedEnclosureParam(p)&&isApplicable(p));
  const hidden=fields.filter(p=>!enclosureControlShown(p,values,false));
  return {available:fields.length,hidden:hidden.length,active:hidden.filter(p=>isAdvancedSettingActive(p,values)).length};
}

/** Native paired horn chambers display dimensions only once their acoustic
 * connection/duct is enabled; do not count inactive imported values as active. */
export function pairedHornControlApplicable(model,values,p){
  const k=p.key,throat=Number(values.Vtc)>0||Number(values.Atc)>0;
  const rear=(model.params??[]).some(x=>x.key==="rear_kind")&&values.rear_kind!=="none";
  if(["Ap1","Lp","Qp1","Kp1","throat_flare"].includes(k))return throat&&(Number(values.Ap1)>0||Number(values.Lp)>0);
  if(["Ap","Lpt","Qp","Kp"].includes(k))return rear&&(values.rear_kind==="vented"||(model.mode==="tapped"&&(Number(values.Ap)>0||Number(values.Lpt)>0)));
  if(k==="Fr"||k==="Tal")return rear&&values.rear_kind==="lined";
  return true;
}

// Keep an active 0π visible; otherwise it is an Advanced-only choice.
export function radiationOptionVisible(value,current,advanced){return Number(value)!==0||!!advanced||Number(current)===0;}
