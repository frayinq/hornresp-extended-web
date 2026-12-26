/** Best-effort browser-local recovery for dirty designs. Each page instance
 * owns a separate key, so two open tabs never overwrite one another's draft.
 * The recovered design is a copy, never a link to the original library entry. */
export const DRAFT_PREFIX="hornresp.preview.draft-recovery.v1:";
export const DRAFT_SESSION_KEY="hornresp.preview.draft-session-id.v1";
export const DRAFT_RETENTION_MS=7*24*60*60*1000;
export const MAX_DRAFT_SNAPSHOTS=6;
export const MAX_CLOSED_RECORD_DRAFTS=100;
export const CLOSED_RECORD_RETENTION_MS=30*24*60*60*1000;
const MAX_DRAFT_CHARS=1_200_000; // about 2.4 MB of UTF-16 browser storage
const clone=x=>x==null?x:JSON.parse(JSON.stringify(x));
const text=(value,max)=>typeof value==="string"?value.slice(0,max):"";
const validId=id=>typeof id==="string"&&/^[a-zA-Z0-9_-]{8,128}$/.test(id);
const validRecord=record=>record&&typeof record.id==="string"&&record.id&&record.values&&record.sections;
const nowValue=now=>Math.max(1,Number(now)||Date.now());
const key=id=>DRAFT_PREFIX+id;
export function newDraftId(){
  return globalThis.crypto?.randomUUID?.()||("draft-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2));
}
export function beginDraftSession(sessionStorage,id=newDraftId()){
  let previous=null;
  try{previous=sessionStorage?.getItem(DRAFT_SESSION_KEY);sessionStorage?.setItem(DRAFT_SESSION_KEY,id);}catch{}
  return {id,previous:validId(previous)&&previous!==id?previous:null};
}
export function recoverableRecords(tabs){
  return tabs.filter(t=>t&&t.kind!=="comparison"&&t.dirty===true&&validRecord(t.record))
    .slice(0,20).map(t=>({
      id:text(t.id,128),
      name:text(t.name?.trim()||t.defaultName||t.record.id,120),
      comments:text(t.comments,8000),record:clone(t.record),
      ...(t.roomGain?{roomGain:clone(t.roomGain)}:{})
    }));
}
function readSnapshot(storage,id,now){
  if(!validId(id))return null;
  try{
    const row=JSON.parse(storage.getItem(key(id))||"null");
    if(row?.id!==id||!Number.isFinite(row.updated)||row.updated<=0||
       now-row.updated>(row.kind==="closed-record"&&row.closed===true?CLOSED_RECORD_RETENTION_MS:DRAFT_RETENTION_MS)||!Array.isArray(row.records))return null;
    const records=row.records.filter(r=>r&&typeof r.id==="string"&&validRecord(r.record)).slice(0,20);
    return records.length?{id,updated:row.updated,closed:row.closed===true,records,
      ...(row.kind==="closed-record"&&row.closed===true?{kind:"closed-record"}:{})}:null;
  }catch{return null;}
}
function storedIds(storage){
  const ids=[];
  for(let i=0;i<storage.length;i++){
    const k=storage.key(i);
    if(typeof k==="string"&&k.startsWith(DRAFT_PREFIX))ids.push(k.slice(DRAFT_PREFIX.length));
  }
  return ids;
}
export function listDraftSnapshots(storage,{currentId=null,now=Date.now()}={}){
  if(!storage)throw new Error("Browser-local draft recovery storage is unavailable.");
  const timestamp=nowValue(now);
  const rows=storedIds(storage).map(id=>readSnapshot(storage,id,timestamp)).filter(row=>row&&row.id!==currentId)
    .sort((a,b)=>b.updated-a.updated);
  // Closing individual record tabs cannot use up the six browser-session slots.
  return [...rows.filter(r=>r.kind==="closed-record").slice(0,MAX_CLOSED_RECORD_DRAFTS),
    ...rows.filter(r=>r.kind!=="closed-record").slice(0,MAX_DRAFT_SNAPSHOTS)]
    .sort((a,b)=>b.updated-a.updated);

}
export function pruneDraftSnapshots(storage,{currentId=null,now=Date.now()}={}){
  if(!storage)return;
  const timestamp=nowValue(now),ids=storedIds(storage);
  const rows=ids.map(id=>({id,row:readSnapshot(storage,id,timestamp)}));
  // Remove expired/invalid own-prefix entries, never anything from the library.
  for(const {id,row} of rows)if(!row&&id!==currentId)storage.removeItem(key(id));
  const valid=rows.filter(x=>x.row).sort((a,b)=>b.row.updated-a.row.updated);
  for(const [group,limit] of [[valid.filter(x=>x.row.kind!=="closed-record"),MAX_DRAFT_SNAPSHOTS],
    [valid.filter(x=>x.row.kind==="closed-record"),MAX_CLOSED_RECORD_DRAFTS]]){
    let count=group.length;
    for(const item of group.slice().reverse()){
      if(count<=limit)break;
      if(item.id===currentId)continue;
      storage.removeItem(key(item.id));count--;
    }
  }
}
export function saveDraftSnapshot(storage,id,tabs,{now=Date.now(),closed=false,previousId=null,kind=null}={}){
  if(!storage||!validId(id))return false;
  const timestamp=nowValue(now),records=recoverableRecords(tabs);
  try{
    if(records.length){
      const row={id,updated:timestamp,closed:closed===true,records,
        ...(closed===true&&kind==="closed-record"?{kind}:{})};
      const serialized=JSON.stringify(row);
      if(serialized.length>MAX_DRAFT_CHARS)return false;
      storage.setItem(key(id),serialized);
    }else storage.removeItem(key(id));
    // A normal refresh restores the previous session. Once the new snapshot is
    // safely written, supersede only that closed instance. Never remove a
    // still-open sibling (e.g. browser Duplicate Tab with copied sessionStorage).
    if(previousId!==id&&validId(previousId)){
      const previous=readSnapshot(storage,previousId,timestamp);
      if(previous?.closed&&previous.kind!=="closed-record")storage.removeItem(key(previousId));
    }
    pruneDraftSnapshots(storage,{currentId:id,now:timestamp});
    return true;
  }catch{return false;}
}
/** Snapshot a dirty record immediately before its tab is removed. A distinct
 * ID ensures subsequent open-tab persistence cannot erase it. Return false
 * on storage failure so the caller can keep the original tab open. */
export function saveClosedRecordDraft(storage,tab,{id=newDraftId(),now=Date.now()}={}){
  if(!recoverableRecords([tab]).length||!validId(id)||!storage)return false;
  try{
    if(storage.getItem(key(id))!==null)return false;
    return saveDraftSnapshot(storage,id,[tab],{now,closed:true,kind:"closed-record"});
  }catch{return false;}
}
/** After successful explicit recovery, remove only the recovered copies from
 * a closed snapshot. An active/stale (crashed) sibling's snapshot is untouched. */
export function consumeRecoveredDrafts(storage,snapshot,recordIds,{now=Date.now()}={}){
  if(!storage||!snapshot?.closed||!validId(snapshot.id))return false;
  const current=readSnapshot(storage,snapshot.id,nowValue(now));
  if(!current?.closed||current.updated!==snapshot.updated)return false;
  const chosen=new Set(recordIds),remaining=current.records.filter(record=>!chosen.has(record.id));
  try{
    if(remaining.length)storage.setItem(key(current.id),JSON.stringify({...current,records:remaining}));
    else storage.removeItem(key(current.id));
    return true;
  }catch{return false;}
}

// Group by the viewer's local calendar rather than elapsed 24-hour buckets.
// Each row retains its exact snapshot ID and record ID; no title-based dedupe.
export function draftRecoveryGroups(snapshots,now=Date.now()){
  const localDay=t=>{const d=new Date(t);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;};
  const today=localDay(now),labels=['Today','Yesterday','Last 7 days','Older'],groups=labels.map(label=>({label,rows:[]}));
  for(const snapshot of [...snapshots].sort((a,b)=>b.updated-a.updated)){
    const age=today-localDay(snapshot.updated),index=age<=0?0:age===1?1:age<7?2:3;
    for(const item of snapshot.records)groups[index].rows.push({snapshot,item,key:JSON.stringify([snapshot.id,item.id])});
  }
  return groups.filter(g=>g.rows.length);
}
