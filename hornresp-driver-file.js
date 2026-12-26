const {normalizeDriverLibraryMetadata}=await import(new URL("./driver-library-metadata.js"+new URL(import.meta.url).search,import.meta.url));
/** Stock Hornresp driver text, distinct from a stock enclosure record. */
const BASIC = ["Sd","Bl","Cms","Rms","Mmd","Le","Re"];
// The later Le and Rms are not the basic inductance and suspension damping.
const EXTRA = [
  ["Pmax","Pmax"],["Xmax","Xmax"],["Re'","rePrime"],["Leb","Leb"],["Le","semiLe"],["Ke","Ke"],
  ["Rss","Rss"],["Rms","dampingRms"],["Ams","Ams"],["LossyLe","LossyLe"],
  ["SemiInductance","SemiInductance"],["Damping","Damping"]
];
const FLAG = new Set(["LossyLe","SemiInductance","Damping"]);
const nonnegative = new Set(["Le","Rms"]);
const number = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i;
const basicLabels = new Map(BASIC.map(key=>[key.toLowerCase(),key]));
const extraLabels = new Map(EXTRA.map(([label,key])=>[label.toLowerCase(),key]));
const nameText = name => typeof name==="string" ? name.replace(/[\x00-\x1f]/g," ").trim().slice(0,160) : "";

export function cleanHornrespDriverData(data) {
  if(!data || typeof data!=="object" || Array.isArray(data))return undefined;
  const extra={};
  for(const [,key] of EXTRA){
    const value=data.extra?.[key];
    if(Number.isFinite(value)&&value>=0&&(!FLAG.has(key)||value===0||value===1))extra[key]=value;
  }
  // Xmech is Extended metadata, not a field in native Hornresp driver TXT.
  if(Number.isFinite(data.extra?.Xmech)&&data.extra.Xmech>0)extra.Xmech=data.extra.Xmech;
  const name=nameText(data.name);
  const dimensionsCm={};
  for(const k of ["diameter","depth"]){
    const v=data.dimensionsCm?.[k];
    if(Number.isFinite(v)&&v>0)dimensionsCm[k]=v;
  }
  const libraryMetadata=normalizeDriverLibraryMetadata(data.libraryMetadata);
  return name||Object.keys(extra).length||Object.keys(dimensionsCm).length||libraryMetadata
    ? {name,extra,...(Object.keys(dimensionsCm).length?{dimensionsCm}:{}),...(libraryMetadata?{libraryMetadata}:{})} : undefined;
}

/** Availability is determined by the five measured circuit values, not the
 * stored checkbox flag or a name suffix. Zero is allowed only for Re′ / Leb. */
export function hasSemiInductanceParameters(extra) {
  return ["rePrime","Leb","semiLe","Ke","Rss"].every(key=>{
    const v=extra?.[key];
    return Number.isFinite(v)&&(key==="rePrime"||key==="Leb"?v>=0:v>0);
  });
}

/** A replacement driver is a new selection. Default to its complete advanced
 * circuit, independent of the source file's enabled flag. Do not call this
 * during ordinary record loading/rendering, which preserves the user toggle. */
export function prepareSelectedDriver(data) {
  const next=cleanHornrespDriverData(data);
  if(!next)return undefined;
  if(hasSemiInductanceParameters(next.extra)){
    next.extra.SemiInductance=1;next.extra.LossyLe=0;
  }else if(next.extra.SemiInductance===1)next.extra.SemiInductance=0;
  return next;
}

/** Show the stored display name honestly. SLE availability is separate metadata. */
export function driverPickerDisplayName(entry) {
  return String(entry?.name??"");
}
export function driverPickerLabel(entry) {
  return driverPickerDisplayName(entry)+(hasSemiInductanceParameters(entry?.driver?.hornrespDriver?.extra)?" · SLE":"");
}
export function driverPickerMatchesQuery(entry,query) {
  const needle=String(query??"").trim().toLocaleLowerCase();
  if(needle==="sle"||needle==="[sle]")return hasSemiInductanceParameters(entry?.driver?.hornrespDriver?.extra);
  return driverPickerLabel(entry).toLocaleLowerCase().includes(needle);
}

/** Xmax is optional one-way peak displacement (mm), not a T/S inference. */
export function driverXmax(state) {
  const n=state?.hornrespDriver?.extra?.Xmax;
  return Number.isFinite(n)&&n>0?n:undefined;
}
export function setDriverXmax(state,value) {
  const data=cleanHornrespDriverData(state.hornrespDriver)??{name:"",extra:{}};
  if(value==null||value==="")delete data.extra.Xmax;
  else if(Number.isFinite(value)&&value>0)data.extra.Xmax=value;
  else throw new Error("Xmax must be a positive one-way excursion in mm.");
  const next=cleanHornrespDriverData(data);
  if(next)state.hornrespDriver=next;else delete state.hornrespDriver;
  return state;
}
/** Optional measured one-way mechanical travel limit (mm). Never infer it from Xmax. */
export function driverXmech(state){
  const n=state?.hornrespDriver?.extra?.Xmech;
  return Number.isFinite(n)&&n>0?n:undefined;
}
export function setDriverXmech(state,value){
  const data=cleanHornrespDriverData(state.hornrespDriver)??{name:"",extra:{}};
  if(value==null||value==="")delete data.extra.Xmech;
  else if(Number.isFinite(value)&&value>0)data.extra.Xmech=value;
  else throw new Error("Xmech must be a positive one-way mechanical excursion in mm.");
  const next=cleanHornrespDriverData(data);
  if(next)state.hornrespDriver=next;else delete state.hornrespDriver;
  return state;
}
/** Optional thermal/rated real electrical input watts per physical driver. */
export function driverPmax(state){
  const n=state?.hornrespDriver?.extra?.Pmax;
  return Number.isFinite(n)&&n>0?n:undefined;
}
export function setDriverPmax(state,value){
  const data=cleanHornrespDriverData(state.hornrespDriver)??{name:"",extra:{}};
  if(value==null||value==="")delete data.extra.Pmax;
  else if(Number.isFinite(value)&&value>0)data.extra.Pmax=value;
  else throw new Error("Pmax must be a positive wattage per physical driver.");
  const next=cleanHornrespDriverData(data);
  if(next)state.hornrespDriver=next;else delete state.hornrespDriver;
  return state;
}
// Cabinet-only values, intentionally NOT exported as nonstandard Hornresp TXT fields.
export function driverDimensions(state){
  return cleanHornrespDriverData(state?.hornrespDriver)?.dimensionsCm??{};
}
export function setDriverDimension(state,key,value){
  if(!["diameter","depth"].includes(key))throw new Error("Unknown driver dimension.");
  const data=cleanHornrespDriverData(state.hornrespDriver)??{name:"",extra:{}};
  data.dimensionsCm??={};
  if(value==null||value==="")delete data.dimensionsCm[key];
  else if(Number.isFinite(value)&&value>0)data.dimensionsCm[key]=value;
  else throw new Error("Enter a positive driver dimension.");
  const next=cleanHornrespDriverData(data);
  if(next)state.hornrespDriver=next;else delete state.hornrespDriver;
}
export function parseHornrespDriver(text) {
  if(typeof text!=="string") throw new Error("Choose a Hornresp driver text file.");
  const lines=text.replace(/^\uFEFF/,"").split(/\r\n|\n|\r/).map(s=>s.trim()).filter(Boolean);
  const name=nameText(lines.shift());
  const values={}, extra={};
  if(!name||name.includes("\0"))throw new Error("This Hornresp driver file has no name.");
  for(const row of lines){
    const field=row.match(/^([a-z][a-z0-9]*['’]?)\s*=\s*(.*?)$/i);
    if(!field)throw new Error("Choose a Hornresp driver text file, not an enclosure record.");
    const label=field[1].replace("’","'").toLowerCase(), raw=field[2];
    const basic=basicLabels.get(label);
    const isBasic=basic && !Object.hasOwn(values,basic);
    const key=isBasic?basic:extraLabels.get(label);
    const dest=isBasic?values:extra;
    if(!key || Object.hasOwn(dest,key))throw new Error("Unexpected or repeated Hornresp driver field: "+field[1]+".");
    const value=number.test(raw)?Number(raw.replace(",",".")):NaN;
    if(!Number.isFinite(value)||value<0||(isBasic&&!nonnegative.has(key)&&value===0)||
      (FLAG.has(key)&&value!==0&&value!==1))throw new Error("Invalid value for "+field[1]+".");
    dest[key]=value;
  }
  const missing=BASIC.filter(key=>!Object.hasOwn(values,key));
  if(missing.length)throw new Error("This Hornresp driver file is missing "+missing.join(", ")+".");
  return {format:"hornresp-driver",version:1,values,hornrespDriver:{name,extra}};
}

export function hornrespDriverDownload(record, fallbackName) {
  const data=cleanHornrespDriverData(record?.hornrespDriver);
  const name=nameText(fallbackName)||data?.name||"Hornresp driver";
  const values=record?.values||{};
  if(BASIC.some(key=>!Number.isFinite(values[key])||values[key]<0||(!nonnegative.has(key)&&values[key]===0)))
    throw new Error("Complete the seven basic driver measurements before exporting.");
  const format=n=>String(n).replace("e","E");
  const lines=[name,"",...BASIC.map(key=>key+" = "+format(values[key]))];
  for(const [label,key] of EXTRA){
    lines.push(label+" = "+format(data?.extra[key]??(key==="rePrime"?values.Re:0)));
  }
  return {text:lines.join("\r\n")+"\r\n",suggestedName:name+".txt",encoding:"windows-1252"};
}
