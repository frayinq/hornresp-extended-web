/** Display preferences are never solver inputs. Multipliers convert canonical values to the chosen units. */
const inch=2.54, cubicInch=inch**3, litrePerFoot=28.316846592;
const tidy=s=>String(s??"").toLowerCase().replace(/[\s^]/g,"").replaceAll("²","2").replaceAll("³","3").replaceAll("μ","µ");
function definition(nativeUnit){
  const u=tidy(nativeUnit);
  if(["cm2","sqcm"].includes(u))return {metric:"cm²",imperial:"in²",options:[["cm²",1],["mm²",100],["in²",1/inch**2]]};
  if(u==="cm"||u==="mm"){
    const scale=u==="mm"?.1:1;
    return {metric:u,imperial:"in",options:[["mm",10*scale],["cm",scale],["in",scale/inch],["ft",scale/(inch*12)]]};
  }
  if(["l","litres","liters","litre","liter","dm3","cm3","cc"].includes(u)){
    const scale=["cm3","cc"].includes(u)?.001:1;
    return {metric:"L",imperial:"ft³",options:[["L",scale],["cm³",scale*1000],["in³",scale*1000/cubicInch],["ft³",scale/litrePerFoot]]};
  }
  if(u==="g")return {metric:"g",imperial:"oz",options:[["g",1],["kg",.001],["oz",1/28.349523125],["lb",1/453.59237]]};
  if(u==="m/n")return {metric:"m/N",imperial:"m/N",options:[["m/N",1],["mm/N",1000],["µm/N",1000000]]};
  if(u==="mh")return {metric:"mH",imperial:"mH",options:[["mH",1]]};
  if(u==="hz")return {metric:"Hz",imperial:"Hz",options:[["Hz",1]]};
  if(u==="pa·s/m2")return {metric:"Pa·s/m²",imperial:"Pa·s/m²",options:[["Pa·s/m²",1],["kPa·s/m²",.001]]};
  return {metric:nativeUnit??"",imperial:nativeUnit??"",options:[[nativeUnit??"",1]]};
}
export function unitOptions(nativeUnit){return definition(nativeUnit).options.map(([label,factor])=>({label,factor}));}
// Xmax is separate from cabinet/driver dimensions. A field-specific override
// can be layered over a shared family preference.
function measurementFamily(nativeUnit){
  const u=tidy(nativeUnit);
  if(["cm2","sqcm"].includes(u))return "area";
  if(u==="cm")return "length";
  if(u==="mm")return "excursion";
  if(["l","litres","liters","litre","liter","dm3","cm3","cc"].includes(u))return "volume";
  if(u==="g")return "mass";
  if(u==="m/n")return "compliance";
  if(u==="pa·s/m2")return "resistivity";
  return null;
}
const familyNative={area:"cm²",length:"cm",excursion:"mm",volume:"L",mass:"g",compliance:"m/N",resistivity:"Pa·s/m²"};
function legacyFamily(key,label){
  if(key.startsWith("unit:"))return key.slice(5);
  if(key==="driver:Xmax"||key==="driver:Xmech")return "excursion";
  if(["cm²","mm²","in²","ft²"].includes(label))return "area";
  if(["mm","cm","in","ft"].includes(label))return "length";
  if(["L","cm³","in³","ft³"].includes(label))return "volume";
  if(["g","kg","oz","lb"].includes(label))return "mass";
  if(["m/N","mm/N","µm/N"].includes(label))return "compliance";
  if(["Pa·s/m²","kPa·s/m²"].includes(label))return "resistivity";
  return null;
}
export function normalizeUnitProfile(raw){
  if(typeof raw==="string")return {base:raw==="imperial"?"imperial":"metric",overrides:{}};
  const base=raw?.base==="imperial"?"imperial":"metric",overrides={};
  // v2 stored per-field overrides. Use the last selected valid unit from each
  // family, so migration keeps the user's choices rather than resetting them.
  if(raw?.overrides&&typeof raw.overrides==="object"&&!Array.isArray(raw.overrides)){
    for(const [key,value] of Object.entries(raw.overrides)){
      if(key.length>180||typeof value!=="string"||value.length>30)continue;
      const field=key.match(/^field-unit:([^:]+):(.+)$/);
      const family=field?field[1]:legacyFamily(key,value);
      if(!family||!Object.hasOwn(familyNative,family))continue;
      const def=definition(familyNative[family]);
      if(!def.options.some(([label])=>label===value))continue;
      const group="unit:"+family;
      if(field){overrides[key]=value;continue;}
      if(value===def[base])delete overrides[group];
      else overrides[group]=value;
    }
  }
  return {base,overrides};
}
export function resolveUnit(nativeUnit,prefs,key){
  const def=definition(nativeUnit),{base,overrides}=normalizeUnitProfile(prefs);
  const family=measurementFamily(nativeUnit);
  const requested=family?(overrides["field-unit:"+family+":"+key]??overrides["unit:"+family]??def[base]):def[base];
  const found=def.options.find(([label])=>label===requested)??def.options.find(([label])=>label===def[base]);
  return found?[found[1],found[0]]:[1,nativeUnit??""];
}
export function setUnitOverride(nativeUnit,prefs,key,label,scope="linked"){
  const next=normalizeUnitProfile(prefs),family=measurementFamily(nativeUnit);
  if(!family||!unitOptions(nativeUnit).some(o=>o.label===label))return next;
  const group="unit:"+family,fieldPrefix="field-unit:"+family+":";
  if(scope==="individual"&&key){
    const fieldKey=fieldPrefix+key;
    const inherited=next.overrides[group]??definition(nativeUnit)[next.base];
    if(label===inherited)delete next.overrides[fieldKey];
    else next.overrides[fieldKey]=label;
  }else{
    for(const k of Object.keys(next.overrides))if(k.startsWith(fieldPrefix))delete next.overrides[k];
    if(label===definition(nativeUnit)[next.base])delete next.overrides[group];
    else next.overrides[group]=label;
  }
  return next;
}
export function unitPreview(prefs){
  const p=normalizeUnitProfile(prefs);
  return ["L","cm²","cm"].map(native=>{
    const label=resolveUnit(native,p)[1],prefix="field-unit:"+measurementFamily(native)+":";
    return Object.entries(p.overrides).some(([k,v])=>k.startsWith(prefix)&&v!==label)?label+"*":label;
  }).join(" / ");
}
export function presetName(prefs){
  const p=normalizeUnitProfile(prefs);
  return Object.keys(p.overrides).length?"custom":p.base;
}
/** Preserve the last custom selection when temporarily applying a standard preset. */
export function normalizeUnitSettings(raw){
  if(typeof raw==="string")return {active:normalizeUnitProfile(raw),savedCustom:null,scope:"linked"};
  const active=normalizeUnitProfile(raw?.active??raw);
  const savedCustom=raw?.savedCustom?normalizeUnitProfile(raw.savedCustom):presetName(active)==="custom"?active:null;
  return {active,savedCustom,scope:raw?.scope==="individual"?"individual":"linked"};
}
export function applyUnitPreset(settings,preset){
  const next=normalizeUnitSettings(settings);
  if(presetName(next.active)==="custom")next.savedCustom=next.active;
  if(preset==="custom"&&next.savedCustom)next.active=normalizeUnitProfile(next.savedCustom);
  else if(["metric","imperial"].includes(preset))next.active=normalizeUnitProfile(preset);
  return next;
}
export function changeUnitSetting(settings,nativeUnit,key,label){
  const next=normalizeUnitSettings(settings);
  next.active=setUnitOverride(nativeUnit,next.active,key,label,next.scope);
  if(presetName(next.active)==="custom")next.savedCustom=next.active;
  return next;
}

// Switching scope changes future edits, never silently resets the displayed units.
export function changeUnitScope(settings,scope){
  const next=normalizeUnitSettings(settings);
  next.scope=scope==="individual"?"individual":"linked";
  return next;
}
