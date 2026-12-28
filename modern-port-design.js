/** Presentation-only linked port editor. Uses the same nominal low-frequency
 * compliance and explicit total K end mass as hornresp_port_options.py.
 * Native physical area, length and volume remain the only acoustic inputs. */
const url=path=>new URL(path+new URL(import.meta.url).search,import.meta.url);
const {portCavities}=await import(url("./enclosure-port-topology.js"));
const {helmholtzReference}=await import(url("./spec-summary.js"));
const {enclosureInputSpec}=await import(url("./enclosure-validation.js"));
const positive=x=>Number.isFinite(x)&&x>0;
const nonnegative=x=>Number.isFinite(x)&&x>=0;
const modes=new Set(["frequency","area","length"]);
export const normalizePortControlStyle=value=>value==="modern"?"modern":"hornresp";
export function modernPortDescriptors(model){
 if(model?.family!=="direct")return [];
 const keys=new Set((model.params||[]).map(p=>p.key));
 const rows=model.id==="bass-reflex"?[{area:"Ap",length:"Lpt",k:"Kp",volumes:["Vrc"],name:"Port"}]:
   (portCavities[model.id]||[]).flatMap((cells,i)=>cells.length?[{
    area:"Ap"+(i+1),length:"Lp"+(i+1),k:"Kp"+(i+1),
    volumes:cells.map(n=>"Vc"+n),name:"Port "+(i+1)
   }]:[]);
 return rows.filter(p=>[p.area,p.length,p.k,...p.volumes].every(k=>keys.has(k)));
}
export function cleanPortDesignModes(model,input){
 if(!input||typeof input!=="object"||Array.isArray(input))return undefined;
 const out={};
 for(const port of modernPortDescriptors(model)){
  const mode=input[port.area];
  if(modes.has(mode)&&mode!=="frequency")out[port.area]=mode;
 }
 return Object.keys(out).length?out:undefined;
}
export const portCalculationMode=(state,port)=>modes.has(state?.portDesignModes?.[port.area])?state.portDesignModes[port.area]:"frequency";
export function portReference(port,values){
 if(!positive(values[port.area]))return {reason:"Port is disabled or has no positive area."};
 if(!nonnegative(values[port.length]))return {reason:"Physical port length must be nonnegative."};
 if(!port.volumes.every(k=>positive(values[k])))return {reason:"Each connected chamber needs positive net volume."};
 if(!Number.isFinite(values[port.k])||values[port.k]<0)return {reason:"Native end correction: set an explicit K under Advanced to use linked values."};
 const ref=helmholtzReference(port.volumes.map(k=>values[k]),values[port.area],values[port.length],values[port.k],34400);
 return positive(ref?.frequency)?{frequency:ref.frequency}:{reason:"The current geometry has no finite nominal tuning reference."};
}
function withinNative(model,state,key,value){
 const spec=model.params.find(p=>p.key===key);
 if(!spec||!Number.isFinite(value)||value<0||(!/^Lp(?:t|\d+)$/.test(key)&&value===0))return false;
 const {min,max,positiveMin}=enclosureInputSpec(model,state,spec);
 return (min==null||value>=min)&&(max==null||value<=max)&&(positiveMin==null||value===0||value>=positiveMin);
}
export function invertPortReference(model,port,values,mode,frequency){
 const area=values[port.area],length=values[port.length],k=values[port.k],volumes=port.volumes.map(key=>values[key]);
 if(!volumes.every(positive)||!positive(frequency)||!Number.isFinite(k)||k<0)return {error:"Enter positive net volume and tuning with an explicit K."};
 const volume=1000/volumes.reduce((sum,v)=>sum+1/v,0);
 const q=volume*(2*Math.PI*frequency/34400)**2;
 const b=2*k/Math.sqrt(Math.PI);
 let key,value;
 if(mode==="length"){
  if(!positive(area))return {error:"Enter a positive port area."};
  key=port.length;
  const effective=area/q,added=b*Math.sqrt(area);
  value=effective-added;
  // Round only floating-point cancellation at the exact zero-length
  // boundary, never a genuinely negative requested physical length.
  if(Math.abs(value)<=Number.EPSILON*8*Math.max(effective,added))value=0;
 }else if(mode==="area"){
  if(!nonnegative(length))return {error:"Enter a nonnegative physical port length."};
  key=port.area;
  const root=(q*b+Math.sqrt((q*b)**2+4*q*length))/2;
  value=root**2;
 }else return {error:"Choose area or length as the calculated value."};
 if((mode==="length"&&value===0&&k===0)||!withinNative(model,{values},key,value))return {error:port.name+": requested tuning needs a "+(mode==="area"?"port area":"physical port length")+" outside the native limits. Change tuning or the other dimension."};
 return {key,value};
}
/** Derive only in response to a relevant, explicit edit, never on load,
 * presentation switch or lock-mode selection. Other ports stay untouched. */
export function planLinkedPorts(model,state,patch,{frequencyTargets={},modern=true}={}){
 const values={...state.values,...patch};
 if(!modern)return {values};
 for(const port of modernPortDescriptors(model)){
  const mode=portCalculationMode(state,port);
  if(mode==="frequency")continue;
  const hasTarget=Object.hasOwn(frequencyTargets,port.area);
  const calculated=mode==="area"?port.area:port.length;
  const changed=[port.area,port.length,port.k,...port.volumes].some(k=>Object.hasOwn(patch,k)&&!Object.is(state.values[k],values[k]));
  if(!hasTarget&&!changed)continue;
  // Native-compatible deactivation/unsupported settings remain editable.
  if(!hasTarget&&Object.hasOwn(patch,calculated)&&!Object.is(state.values[calculated],values[calculated]))continue;
  const before=portReference(port,state.values);
  if(!positive(before.frequency))continue;
  // Setting an optional port to zero or selecting native K explicitly
  // disables this presentation instead of silently reopening the port.
  if(!hasTarget&&(values[port.area]===0||values[port.k]===-1))continue;
  const requested=hasTarget?frequencyTargets[port.area]:before.frequency;
  const result=invertPortReference(model,port,values,mode,requested);
  if(result.error)return {error:result.error};
  values[result.key]=result.value;
 }
 return {values};
}
export function portSectionWarning(port,values){
 for(const key of port.volumes){
  const depth=key==="Vrc"?values.Lrc:values["Lc"+key.slice(2)];
  if(positive(depth)&&positive(values[key])&&values[port.area]>1000*values[key]/depth)
   return "Port area exceeds a connected chamber’s equivalent cross-section. Check the physical layout.";
 }
 return "";
}

// Per-port opt-in estimates are record settings, independent of display mode.
export function cleanPortLossOptions(model,input){
 if(!input||typeof input!=="object"||Array.isArray(input))return undefined;
 const out={};
 for(const p of modernPortDescriptors(model)){
  const key=p.k.replace(/^K/,"Q"),entry=input[key];
  if(!entry||typeof entry!=="object")continue;
  const lossK=Number.isFinite(entry.lossK)&&entry.lossK>=0&&entry.lossK<=100?entry.lossK:1;
  const bendRadiusCm=Number.isFinite(entry.bendRadiusCm)&&entry.bendRadiusCm>=0&&entry.bendRadiusCm<=10000?entry.bendRadiusCm:0;
  const hydraulicDiameterCm=Number.isFinite(entry.hydraulicDiameterCm)&&entry.hydraulicDiameterCm>=0&&entry.hydraulicDiameterCm<=10000?entry.hydraulicDiameterCm:0;
  const innerRoundoverCm=Number.isFinite(entry.innerRoundoverCm)&&entry.innerRoundoverCm>=0&&entry.innerRoundoverCm<=10000?entry.innerRoundoverCm:0;
  const outerRoundoverCm=Number.isFinite(entry.outerRoundoverCm)&&entry.outerRoundoverCm>=0&&entry.outerRoundoverCm<=10000?entry.outerRoundoverCm:0;
  if(entry.enabled===true||lossK!==1||bendRadiusCm||hydraulicDiameterCm||innerRoundoverCm||outerRoundoverCm)out[key]={enabled:entry.enabled===true,lossK,bendRadiusCm,hydraulicDiameterCm,innerRoundoverCm,outerRoundoverCm};
 }
 return Object.keys(out).length?out:undefined;
}
