const {normalizeBrandHierarchy}=await import(new URL("./driver-brand-hierarchy.js"+new URL(import.meta.url).search,import.meta.url));
/** Grouped-view-only presentation: exact physical model/size leaves and
 * individual measurement IDs are never coalesced. */
const {driverLibraryMetadata,driverFamilyKey,driverDataSetKey,groupDriverEntries}=await import(new URL("./driver-library-metadata.js"+new URL(import.meta.url).search,import.meta.url));
const collator=new Intl.Collator(undefined,{sensitivity:"base",numeric:true});
const fold=v=>String(v??"").trim().normalize("NFC").toLocaleLowerCase("en-US");
const recent=(entries,recency)=>entries.reduce((best,entry)=>recency(entry)>recency(best)?entry:best,entries[0]);

export function driverSeriesKey(entry){
  const m=driverLibraryMetadata(entry);
  return m?.brand&&m?.model?JSON.stringify([fold(m.brand),fold(m.series||m.model)]):"identity:"+driverDataSetKey(entry);
}
export function driverSeriesLabel(entry){
  const m=driverLibraryMetadata(entry);
  return m?.model?[m.brand,m.series||m.model].filter(Boolean).join(" "):String(entry?.name??"");
}
/** Hide only genuinely single-entry series, using the entire library so
 * that a search or source filter cannot turn a grouped series into a singleton. */
export function filterUngroupedDriverSeries(matched,allEntries=matched,hideUngrouped=false){
  if(!hideUngrouped)return matched;
  const series=new Map();
  for(const entry of allEntries){
    const key=driverSeriesKey(entry);
    if(!series.has(key))series.set(key,new Set());
    series.get(key).add(driverDataSetKey(entry));
  }
  return matched.filter(entry=>series.get(driverSeriesKey(entry))?.size>1);
}
export function groupDriverSeries(entries,recency=()=>0,allEntries=entries){
  const totals=new Map();
  for(const entry of allEntries){
    const key=driverSeriesKey(entry);
    if(!totals.has(key))totals.set(key,{ids:new Set(),latestUse:0});
    const total=totals.get(key),used=recency(entry);
    total.ids.add(driverDataSetKey(entry));
    if(Number.isFinite(used))total.latestUse=Math.max(total.latestUse,used);
  }
  const groups=new Map();
  for(const entry of entries){
    const key=driverSeriesKey(entry);
    if(!groups.has(key))groups.set(key,{key,name:driverSeriesLabel(entry),variants:[]});
    groups.get(key).variants.push(entry);
  }
  return [...groups.values()].map(group=>{
    const variants=group.variants;
    const matchingSets=new Set(variants.map(driverDataSetKey)).size,total=totals.get(group.key);
    const totalSets=Math.max(matchingSets,total?.ids.size??0),latestUse=total?.latestUse??0;
    const badge=totalSets>1?totalSets+" sets":null;
    const badgeTitle=badge?(matchingSets===totalSets?badge+" in library":badge+" in library · "+matchingSets+" matching"):"";
    return {...group,preferred:recent(variants,recency),badge,badgeTitle,totalSets,matchingSets,latestUse,
      builtIn:variants.every(e=>e.builtIn===true)?true:variants.every(e=>e.builtIn===false)?false:null};
  });
}
const revLabel=entry=>driverLibraryMetadata(entry)?.revision||"Revision not specified";
const sizeLabel=entry=>driverLibraryMetadata(entry)?.size?driverLibraryMetadata(entry).size+"″":"Size not specified";
/** Exact verified brand/model or part-number matches suggest grouping.
 * Multiple conflicting hierarchy definitions are deliberately left unresolved. */
export function driverSeriesSuggestion(entries,{brand,model}){
  if(!fold(brand)||!fold(model))return null;
  const matches=entries.map(driverLibraryMetadata).filter(m=>m?.brand&&m.model&&fold(m.brand)===fold(brand)&&[m.model,m.sourceModel].some(name=>fold(name)===fold(model)));
  if(!matches.length)return null;
  const keys=new Set(matches.map(m=>JSON.stringify([fold(m.series||m.model),fold(m.revision)])));
  if(keys.size!==1)return null;
  const m=matches[0],orders=new Set(matches.map(x=>x.revisionOrder).filter(Boolean));
  return {series:m.series||m.model,revision:m.revision||"",...(orders.size===1?{revisionOrder:[...orders][0]}:{})};
}
function newestKnownRevision(entries){
  const versions=new Map();
  for(const entry of entries){
    const m=driverLibraryMetadata(entry),key=fold(m?.revision);
    if(!versions.has(key))versions.set(key,{known:new Set(),missing:false});
    if(m?.revisionOrder)versions.get(key).known.add(m.revisionOrder);else versions.get(key).missing=true;
  }
  if(versions.size<2)return null;
  const ranked=[...versions].filter(([key,v])=>key&&v.known.size===1).map(([key,v])=>({key,rank:[...v.known][0]}));
  if(ranked.length<2)return null;
  ranked.sort((a,b)=>b.rank-a.rank);
  if(ranked[0].rank===ranked[1].rank)return null;
  return {key:ranked[0].key,label:ranked.length===versions.size?"Latest in library":"Latest known"};
}
const leafChoiceName=(leaves,sizeName)=>new Set(leaves.map(l=>sizeLabel(l.preferred))).size===leaves.length?sizeName:"Model / "+sizeName.toLocaleLowerCase();
function decorateLeafChoices(leaves,{withRevision=false,latest=null,sizeFirst=false,onlyRevision=false}={}){
  const options=leaves.map(leaf=>{
    const m=driverLibraryMetadata(leaf.preferred),parts=onlyRevision?[revLabel(leaf.preferred)]:withRevision?
      sizeFirst?[sizeLabel(leaf.preferred),revLabel(leaf.preferred)]:[revLabel(leaf.preferred),sizeLabel(leaf.preferred)]:[sizeLabel(leaf.preferred)];
    const base=parts.join(" · ");
    return {key:leaf.key,label:base,preferred:leaf.preferred,model:m?.model,sourceModel:m?.sourceModel,latest:(withRevision||onlyRevision)&&latest?.key===fold(m?.revision)?latest.label:null};
  });
  // Exact physical leaves may share a size with a different model. Display
  // the actual known model to distinguish them, never silently collapse.
  const counts=new Map();
  for(const option of options)counts.set(option.label,(counts.get(option.label)||0)+1);
  for(const option of options){
    if(counts.get(option.label)>1)option.label+=" · "+(option.sourceModel||option.model||option.preferred.name);
    if(option.latest)option.label+=" · "+option.latest;
  }
  return options.sort((a,b)=>collator.compare(a.label,b.label)||collator.compare(a.key,b.key));
}
/** Sparse series use a one-step leaf chooser. Larger series expose each
 * meaningful revision and size branch; singleton steps never appear. */
export function driverSeriesHierarchy(variants,selection,recency=()=>0,{allVariants=variants,template=null}={}){
  if(!variants.length)return {controls:[],leaf:null,selected:null,variants:[]};
  const selected=variants.includes(selection)?selection:recent(variants,recency);
  const leaves=groupDriverEntries(variants,recency),leaf=leaves.find(l=>l.key===driverFamilyKey(selected));
  const controls=[],latest=newestKnownRevision(allVariants),pattern=normalizeBrandHierarchy(template),sizeFirst=pattern.order==="size-revision";
  if(leaves.length<=3){
    if(leaves.length>1){
      const withRevision=leaves.some(l=>driverLibraryMetadata(l.preferred)?.revision);
      controls.push({id:"leaf",label:withRevision?(sizeFirst?pattern.sizeLabel+" / "+pattern.revisionLabel.toLowerCase():pattern.revisionLabel+" / "+pattern.sizeLabel.toLowerCase()):leafChoiceName(leaves,pattern.sizeLabel),
        selected:leaf.key,options:decorateLeafChoices(leaves,{withRevision,latest,sizeFirst})});
    }
  }else if(sizeFirst){
    const sizeGroups=new Map();
    for(const item of leaves){
      const key=fold(driverLibraryMetadata(item.preferred)?.size);
      if(!sizeGroups.has(key))sizeGroups.set(key,{key,label:sizeLabel(item.preferred),leaves:[]});
      sizeGroups.get(key).leaves.push(item);
    }
    const sizeKey=fold(driverLibraryMetadata(selected)?.size),branch=sizeGroups.get(sizeKey);
    if(sizeGroups.size>1)controls.push({id:"size",label:pattern.sizeLabel,selected:sizeKey,
      options:[...sizeGroups.values()].map(group=>({key:group.key,label:group.label,preferred:recent(group.leaves.flatMap(l=>l.variants),recency)}))
        .sort((a,b)=>collator.compare(a.label,b.label))});
    if(branch.leaves.length>1){
      const distinctRevisions=new Set(branch.leaves.map(l=>fold(driverLibraryMetadata(l.preferred)?.revision))).size>1;
      controls.push({id:"leaf",label:distinctRevisions?pattern.revisionLabel:"Model",selected:leaf.key,
        options:decorateLeafChoices(branch.leaves,{onlyRevision:distinctRevisions,latest})});
    }
  }else{
    const revisionGroups=new Map();
    for(const item of leaves){
      const key=fold(driverLibraryMetadata(item.preferred)?.revision);
      if(!revisionGroups.has(key))revisionGroups.set(key,{key,label:revLabel(item.preferred),leaves:[]});
      revisionGroups.get(key).leaves.push(item);
    }
    const revisionKey=fold(driverLibraryMetadata(selected)?.revision);
    const branch=revisionGroups.get(revisionKey);
    if(revisionGroups.size>1)controls.push({id:"revision",label:pattern.revisionLabel,selected:revisionKey,
      options:[...revisionGroups.values()].map(group=>({key:group.key,label:group.label+(latest?.key===group.key?" · "+latest.label:""),
        preferred:recent(group.leaves.flatMap(l=>l.variants),recency)}))
        .sort((a,b)=>collator.compare(a.label,b.label))});
    if(branch.leaves.length>1)controls.push({id:"leaf",label:leafChoiceName(branch.leaves,pattern.sizeLabel),selected:leaf.key,
      options:decorateLeafChoices(branch.leaves)});
  }
  return {controls,leaf,selected,variants:leaf.variants};
}
