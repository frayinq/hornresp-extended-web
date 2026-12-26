/** Driver families and measurement identity are presentation metadata only.
 * Never infer voice-coil or measured wiring from Re, T/S or model similarity. */
const {BUNDLED_DRIVER_METADATA}=await import(new URL("./bundled-driver-metadata.js"+new URL(import.meta.url).search,import.meta.url));
const text=(v,max=160)=>typeof v==="string"?v.replace(/[\x00-\x1f]/g," ").trim().slice(0,max):"";
const nominalSize=value=>{const v=text(typeof value==="number"?String(value):value,32).replace(/\s*(?:["″]|in(?:ch(?:es)?)?)$/i,"").trim();return /^\d+(?:\.\d+)?$/.test(v)&&Number(v)>0?String(Number(v)):v;};
const folded=v=>text(v).normalize("NFC").toLocaleLowerCase("en-US");
export function normalizeDriverLibraryMetadata(raw){
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return undefined;
  const brand=text(raw.brand),model=text(raw.model),size=nominalSize(raw.size),series=text(raw.series),revision=text(raw.revision,48),revisionOrder=Number.isSafeInteger(raw.revisionOrder)&&raw.revisionOrder>0?raw.revisionOrder:null,
    coil=text(raw.coil,48),sourceModel=text(raw.sourceModel),evidence=/^https?:\/\//.test(raw.evidence)?text(raw.evidence,600):"",preferredSource=/^https?:\/\//.test(raw.preferredSource)?text(raw.preferredSource,600):"",note=text(raw.note,400),wiring=["series","parallel","single"].includes(raw.wiring)?raw.wiring:"",alias=text(raw.alias);
  const specSources={};
  for(const key of ["Pmax","Xmax","Xmech","diameter","depth"]){
    const source=raw.specSources?.[key];
    if(source&&typeof source==="object"&&/^https?:\/\//.test(source.evidence)&&text(source.definition))specSources[key]={definition:text(source.definition,300),evidence:text(source.evidence,600),unit:text(source.unit,16)};
  }
  return brand||model||size||series||revision||coil||wiring||alias||sourceModel||evidence||preferredSource||note||Object.keys(specSources).length?{...(brand?{brand}:{}),...(model?{model}:{}),...(size?{size}:{}),...(series?{series}:{}),...(revision?{revision}:{}),...(revision&&revisionOrder?{revisionOrder}:{}),...(coil?{coil}:{}),...(wiring?{wiring}:{}),...(alias?{alias}:{}),...(sourceModel?{sourceModel}:{}),...(evidence?{evidence}:{}),...(preferredSource?{preferredSource}:{}),...(note?{note}:{}),...(Object.keys(specSources).length?{specSources}:{})}:undefined;
}
/** The details pane exposes one durable source, while every underlying
 * identity/specification source remains in the record for audit. */
export function driverPreferredSource(metadata){
  const m=normalizeDriverLibraryMetadata(metadata);
  const docs=[m?.evidence,...Object.values(m?.specSources??{}).map(spec=>spec.evidence)].filter(Boolean);
  return m?.preferredSource??docs.find(url=>/\.pdf(?:[?#]|$)/i.test(url))??docs[0]??null;
}
export const measuredWiringLabel=value=>({series:"Series",parallel:"Parallel",single:"Single coil"})[value]??"";
export function driverLibraryMetadata(entry){
  const stored=normalizeDriverLibraryMetadata(entry?.driver?.hornrespDriver?.libraryMetadata);
  if(stored)return stored;
  if(entry?.builtIn===true){
    const verified=BUNDLED_DRIVER_METADATA[entry.name];
    return normalizeDriverLibraryMetadata(verified&&{...verified,alias:entry.name});
  }
  return undefined;
}
export function enrichBundledDriver(entry,verified=BUNDLED_DRIVER_METADATA[entry.name]){
  const prior=entry.driver?.hornrespDriver||{},metadata=normalizeDriverLibraryMetadata(prior.libraryMetadata??(verified&&{...verified,alias:entry.name}));
  if(!verified&&!metadata)return entry;
  const extra={...prior.extra},dimensions={...prior.dimensionsCm},specSources={...metadata?.specSources};
  for(const [key,spec] of Object.entries(verified?.missingSpecs??{})){
    const isDimension=key==="diameter"||key==="depth",target=isDimension?dimensions:extra;
    const expected=key==="Pmax"?"W":isDimension?"cm":"mm";
    if(!["Pmax","Xmax","Xmech","diameter","depth"].includes(key)||spec?.unit!==expected||
       !Number.isFinite(spec.value)||spec.value<=0||!/^https?:\/\//.test(spec.evidence)||!text(spec.definition))continue;
    // A literal zero is retained; do not interpret it as absence.
    if(target[key]!==undefined&&target[key]!==null&&target[key]!=="")continue;
    target[key]=spec.value;specSources[key]={definition:spec.definition,evidence:spec.evidence,unit:spec.unit};
  }
  const nextMetadata=normalizeDriverLibraryMetadata({...metadata,specSources});
  return {...entry,driver:{...entry.driver,hornrespDriver:{...prior,extra,
    ...(Object.keys(dimensions).length?{dimensionsCm:dimensions}:{}),...(nextMetadata?{libraryMetadata:nextMetadata}:{})}}};
}
/** Legacy local copies can match catalog enrichment only with the original
 * exact source alias AND exactly equal measured native parameters, and no
 * contradictory structured identity. Never enrich by name resemblance alone. */
export function enrichExactLocalDriver(entry,bundledEntries){
  const aliases=new Set([entry.name,entry.driver?.hornrespDriver?.name,entry.driver?.hornrespDriver?.libraryMetadata?.alias].filter(Boolean).map(folded));
  const equalMap=(a,b)=>a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k]);
  const matched=bundledEntries.filter(candidate=>aliases.has(folded(candidate.name))&&equalMap(entry.driver?.values,candidate.driver?.values));
  if(matched.length!==1)return entry;
  const verified=BUNDLED_DRIVER_METADATA[matched[0].name];
  if(!verified)return entry;
  const existing=normalizeDriverLibraryMetadata(entry.driver?.hornrespDriver?.libraryMetadata);
  for(const key of ["brand","model","size","coil","wiring","series","revision"]){
    if(existing?.[key]&&verified[key]&&folded(existing[key])!==folded(verified[key]))return entry;
  }
  const metadata=normalizeDriverLibraryMetadata({...verified,...existing,alias:existing?.alias||entry.name});
  return enrichBundledDriver({...entry,driver:{...entry.driver,hornrespDriver:{...entry.driver.hornrespDriver,libraryMetadata:metadata}}},verified);
}
export function driverFamilyLabel(entry){
  const m=driverLibraryMetadata(entry);
  if(!m?.model)return String(entry?.name??"");
  const parts=[m.brand,m.model].filter(Boolean);
  if(m.size)parts.push(m.size+'″');
  return parts.join(" ");
}
export function driverDataSetLabel(entry){
  const m=driverLibraryMetadata(entry);
  if(!m?.model)return String(entry?.name??"");
  return [driverFamilyLabel(entry),m.coil,measuredWiringLabel(m.wiring)].filter(Boolean).join(" · ");
}
export function driverLibrarySearchText(entry){
  const m=driverLibraryMetadata(entry);
  return [entry?.name,entry?.driver?.hornrespDriver?.name,driverFamilyLabel(entry),driverDataSetLabel(entry),m?.alias,m?.brand,m?.model,m?.series,m?.revision,m?.sourceModel,m?.size,m?.coil,measuredWiringLabel(m?.wiring)].filter(Boolean).join(" ").toLocaleLowerCase();
}
export const driverDataSetKey=entry=>(entry?.builtIn?"bundled:":"local:")+folded(entry?.name);
/** Unidentified legacy entries stay independent. The exact nominal size is
 * part of the family key when supplied; different physical sizes/generations
 * do not collapse just because their brand is the same. */
export function driverFamilyKey(entry){
  const m=driverLibraryMetadata(entry);
  return m?.brand&&m?.model?JSON.stringify([folded(m.brand),folded(m.model),folded(m.size),folded(m.revision)]):"identity:"+driverDataSetKey(entry);
}
/** Determine multi-measurement families from the complete library, not
 * the filtered/search-matched rows. Each measurement stays independently selectable. */
export function multiMeasurementFamilyKeys(entries){
  const counts=new Map();
  for(const entry of entries){
    const family=driverFamilyKey(entry);
    if(!counts.has(family))counts.set(family,new Set());
    counts.get(family).add(driverDataSetKey(entry));
  }
  return new Set([...counts].filter(([,ids])=>ids.size>1).map(([family])=>family));
}
export function groupDriverEntries(entries,recency=()=>0){
  const byKey=new Map();
  for(const entry of entries){
    const key=driverFamilyKey(entry);
    if(!byKey.has(key))byKey.set(key,{key,name:driverFamilyLabel(entry),variants:[]});
    byKey.get(key).variants.push(entry);
  }
  return [...byKey.values()].map(group=>{
    const variants=group.variants;
    const preferred=variants.reduce((best,entry)=>recency(entry)>recency(best)?entry:best,variants[0]);
    return {...group,preferred,builtIn:variants.every(e=>e.builtIn===true)?true:variants.every(e=>e.builtIn===false)?false:null};
  });
}
export function uniqueDriverDataSetName(metadata,entries){
  const m=normalizeDriverLibraryMetadata(metadata);
  const base=[m?.brand,m?.model,m?.size?m.size+'″':"",m?.coil,measuredWiringLabel(m?.wiring)].filter(Boolean).join(" ").slice(0,147);
  if(!base)return "";
  const used=new Set(entries.map(e=>folded(e.name)));let name=base;
  for(let n=2;used.has(folded(name));n++)name=base+" ("+n+")";
  return name;
}
