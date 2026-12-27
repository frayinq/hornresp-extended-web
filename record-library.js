/** Browser-local enclosure copies. The link identifies a specific library
 * entry and its version, rather than silently upserting by a possibly reused
 * display name. Legacy entries without IDs acquire one on their next save. */
export const RECORD_LIBRARY_KEY="hornresp.desktop.saved-records.v1";
/** Serialize record-library read/modify/write operations across live browser
 * workspaces. The callback must perform its revision check inside the lock. */
export function withRecordLibraryWrite(action,{locks=globalThis.navigator?.locks}={}){
  return typeof locks?.request==="function"?locks.request("hornresp.preview.record-library-write",action):Promise.resolve().then(action);
}
export const AUTOSAVE_KEY="hornresp.preview.autosave.v1";
export const AUTOSAVE_INTERVALS=Object.freeze([60,120,300,600]);
const collator=new Intl.Collator(undefined,{sensitivity:"base",numeric:true});
const clone=value=>JSON.parse(JSON.stringify(value));
const title=value=>typeof value==="string"?value.trim().slice(0,120):"";
const timestamp=x=>Number.isFinite(x)&&x>0?x:0;
const isRecord=x=>x&&typeof x.id==="string"&&x.id&&x.values&&x.sections;
const idFactory=()=>globalThis.crypto?.randomUUID?.()||"record-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
const sameName=(a,b)=>typeof a==="string"&&typeof b==="string"&&collator.compare(a,b)===0;

function readLibrary(storage){
  if(!storage)throw new Error("The local record library is unavailable.");
  const raw=storage.getItem(RECORD_LIBRARY_KEY);
  if(raw==null)return [];
  let entries;
  try{entries=JSON.parse(raw);}catch{throw new Error("The local record library could not be read; existing data was not changed.");}
  if(!Array.isArray(entries))throw new Error("The local record library is not a valid list; existing data was not changed.");
  return entries;
}
function writeLibrary(storage,entries){
  try{storage.setItem(RECORD_LIBRARY_KEY,JSON.stringify(entries));}
  catch{throw new Error("Could not save the local record library. Browser storage may be full or disabled.");}
}
export function normalizeLibraryLink(raw){
  if(!raw||typeof raw!=="object"||typeof raw.name!=="string"||!raw.name||
     typeof raw.topology!=="string"||!raw.topology)return null;
  return {name:raw.name,topology:raw.topology,updated:timestamp(raw.updated),
    ...(typeof raw.id==="string"&&raw.id?{id:raw.id}:{})};
}
export const recordLibraryLink=entry=>normalizeLibraryLink({id:entry?.id,name:entry?.name,topology:entry?.topology,updated:entry?.updated});
const linkKey=link=>link.id?"id:"+link.id:"legacy:"+link.topology+":"+link.name.normalize("NFC").toLocaleLowerCase("en-US");
function validName(name){
  const cleaned=title(name);
  if(!cleaned)throw new Error("Enter a record name.");
  return cleaned;
}
function matching(entries,name,topology,except=-1){
  return entries.some((entry,index)=>index!==except&&entry&&entry.topology===topology&&sameName(entry.name,name));
}
function assertState(state){
  if(!isRecord(state))throw new Error("Open a record before saving.");
}
export function createLocalRecordCopy(storage,{state,name,meta={}},{now=Date.now,makeId=idFactory}={}){
  assertState(state);
  const entries=readLibrary(storage),clean=validName(name);
  if(matching(entries,clean,state.id))throw new Error("A record with this name and topology already exists. Choose a different name for the copy.");
  const entry={id:makeId(),name:clean,topology:state.id,updated:Math.max(1,now()),state:clone(state),meta:clone({...meta,name:clean})};
  entries.push(entry);writeLibrary(storage,entries);
  return clone(entry);
}
export function updateLinkedLocalRecord(storage,rawLink,{state,name,meta={}},{now=Date.now,makeId=idFactory}={}){
  assertState(state);
  const link=normalizeLibraryLink(rawLink),clean=validName(name);
  if(!link)throw new Error("Save As first to create a local library record.");
  const entries=readLibrary(storage);
  const matches=entries.map((entry,index)=>({entry,index})).filter(({entry})=>entry&&
    (link.id?entry.id===link.id:entry.topology===link.topology&&sameName(entry.name,link.name)));
  if(matches.length!==1)throw new Error("The linked library record is missing or ambiguous. Use Save As to keep a new copy.");
  const {entry:previous,index}=matches[0];
  if(timestamp(previous.updated)!==link.updated)throw new Error("The linked library record changed elsewhere. Use Save As to keep your separate copy.");
  if(matching(entries,clean,state.id,index))throw new Error("Another library record already uses that name and topology. Choose a different record name.");
  const entry={...previous,id:previous.id||makeId(),name:clean,topology:state.id,
    updated:Math.max(now(),timestamp(previous.updated)+1,1),state:clone(state),meta:clone({...meta,name:clean})};
  entries[index]=entry;writeLibrary(storage,entries);
  return clone(entry);
}
// Save As → Replace is an explicit target operation, never a name collision.
// Legacy links lacking an ID are conservatively matched by the old identity.
function sameLibraryEntry(a,b){
 const x=normalizeLibraryLink(a),y=normalizeLibraryLink(b);
 if(!x||!y)return false;
 if(x.id&&y.id)return x.id===y.id;
 return x.topology===y.topology&&sameName(x.name,y.name);
}
// Metadata editor resolves the exact linked identity and version, with
// no fallback to a similarly named record when an ID is present.
export function resolveLinkedLibraryEntry(entries,rawLink){
 const link=normalizeLibraryLink(rawLink);
 if(!link)throw new Error("Save the record before editing its library details.");
 const matches=entries.filter(entry=>entry&&
   (link.id?entry.id===link.id:entry.topology===link.topology&&sameName(entry.name,link.name)));
 if(matches.length!==1||!isRecord(matches[0].state))throw new Error("The linked library record is missing or ambiguous. Use Save As to keep a new copy.");
 if(timestamp(matches[0].updated)!==link.updated)throw new Error("The linked library record changed elsewhere. Reopen it or use Save As to keep your separate copy.");
 return matches[0];
}
/** Mark the exact saved entry without changing its acoustic version or
 * invalidating a linked tab. Legacy records retain their flag on later ID
 * migration because the normal save path preserves top-level metadata. */
export function setRecordFavourite(storage,rawLink,on){
 const rows=readLibrary(storage),entry=resolveLinkedLibraryEntry(rows,rawLink);
 if(on)entry.favourite=true;else delete entry.favourite;
 writeLibrary(storage,rows);
 return clone(entry);
}
export function editLinkedRecordMetadata(storage,rawLink,{name,comments},{now=Date.now,makeId=idFactory}={}){
 const entry=resolveLinkedLibraryEntry(readLibrary(storage),rawLink);
 // Only library metadata changes. Use stored geometry and room profile, not
 // the active tab's potentially dirty model; preserve all unknown metadata.
 return updateLinkedLocalRecord(storage,rawLink,{state:entry.state,name,meta:{...entry.meta,comments:String(comments??"").slice(0,8000)}},{now,makeId});
}
/** A second opening of the same saved identity must not gain a second
 * writable library link, even if the first tab refers to an earlier version. */
export function libraryRecordAlreadyOpen(tabs,link){
 return tabs.some(tab=>tab.kind!=="comparison"&&sameLibraryEntry(tab.libraryLink,link));
}
export function replacementBlockReason(link,tabs,sourceId){
 const open=tabs.filter(tab=>tab.kind!=="comparison"&&sameLibraryEntry(tab.libraryLink,link));
 if(open.some(tab=>tab.id===sourceId))return "Current record";
 if(open.length)return open.some(tab=>tab.dirty)?"Open with unsaved changes":"Open in another tab";
 return "";
}
export function localRecordReplacementChoices(storage,tabs=[],sourceId=null){
 return readLibrary(storage).filter(entry=>isRecord(entry?.state)&&recordLibraryLink(entry)).map(entry=>{
   const link=recordLibraryLink(entry);
   return {link,name:entry.name,topology:entry.topology,entry,disabledReason:replacementBlockReason(link,tabs,sourceId)};
 }).sort((a,b)=>collator.compare(a.name,b.name)||collator.compare(a.topology,b.topology));
}
export function replaceLocalRecordCopy(storage,rawLink,{state,meta={}},{tabs=[],sourceId,archive,now=Date.now,makeId=idFactory}={}){
 assertState(state);
 const link=normalizeLibraryLink(rawLink);
 if(!link)throw new Error("Select an existing library record to replace.");
 const reason=replacementBlockReason(link,tabs,sourceId);
 if(reason)throw new Error("Cannot replace this record: "+reason.toLowerCase()+".");
 const entries=readLibrary(storage);
 const matches=entries.map((entry,index)=>({entry,index})).filter(({entry})=>entry&&sameLibraryEntry(recordLibraryLink(entry),link));
 if(matches.length!==1)throw new Error("The replacement target is missing or ambiguous. Reopen Save As.");
 const {entry:previous,index}=matches[0];
 if(timestamp(previous.updated)!==link.updated)throw new Error("The replacement target changed elsewhere. Reopen Save As.");
 const name=validName(previous.name);
 if(matching(entries,name,state.id,index))throw new Error("Another library record already uses that name and topology.");
 // Never remove the previous contents unless the established recovery store
 // has accepted a separate snapshot. A failed library write leaves it intact.
 if(typeof archive!=="function"||archive(clone(previous))!==true)throw new Error("Could not retain the previous record in Recover Drafts. Nothing was replaced.");
 return updateLinkedLocalRecord(storage,link,{state,name,meta},{now,makeId});
}
export function normalizeAutosavePreference(value){
  if(value==null)return {enabled:true,seconds:120};
  const seconds=Number(value?.seconds);
  return {enabled:value?.enabled===true,seconds:AUTOSAVE_INTERVALS.includes(seconds)?seconds:60};
}
// A single dropdown encodes both the enabled state and the desired interval.
export function autosaveDropdownValue(preference){
  const {enabled,seconds}=normalizeAutosavePreference(preference);
  return enabled?String(seconds):"off";
}
export function autosavePreferenceFromDropdown(value,previous){
  const current=normalizeAutosavePreference(previous);
  if(value==="off")return {...current,enabled:false};
  const seconds=Number(value);
  return AUTOSAVE_INTERVALS.includes(seconds)?{enabled:true,seconds}:current;
}
export function autosaveTargets(tabs,preference){
  if(!normalizeAutosavePreference(preference).enabled)return [];
  const candidates=tabs.filter(tab=>tab.kind!=="comparison"&&tab.dirty&&isRecord(tab.record)&&normalizeLibraryLink(tab.libraryLink));
  const counts=new Map();
  for(const tab of candidates){const key=linkKey(tab.libraryLink);counts.set(key,(counts.get(key)||0)+1);}
  // Duplicate dirty linked tabs require a deliberate Save to choose which
  // record should win. Never overwrite one from the other silently.
  return candidates.filter(tab=>counts.get(linkKey(tab.libraryLink))===1);
}

// Timer-independent cycle logic keeps failure suppression testable without
// waiting for wall-clock intervals. save() updates the successfully linked tab.
export function runAutosaveCycle(tabs,preference,save,label=tab=>tab.name||tab.defaultName||"Record"){
  const saved=[],failures=[];
  for(const tab of autosaveTargets(tabs,preference)){
    if(tab.autosaveBlocked)continue;
    try{saved.push(save(tab).name);}
    catch(error){tab.autosaveBlocked=true;failures.push(label(tab)+": "+error.message);}
  }
  return {saved,failures};
}
export function autosaveStatusMessage({saved=[],failures=[]},time=new Date()){
  if(failures.length)return {text:"Autosave skipped "+failures.join(" "),error:true};
  if(!saved.length)return null;
  const at=time.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"});
  return {text:saved.length===1?"Autosaved at "+at:"Autosaved "+saved.length+" records at "+at,error:false};
}
