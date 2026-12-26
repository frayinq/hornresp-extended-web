/** Durable browser workspaces. The browser's exclusive lock is owned by the
 * document, so suspension does not expire its claim and a crashed document
 * cannot strand a lease. All claims are serialized by a short startup lock. */
export const WORKSPACE_SWITCH_KEY='hornresp.preview.workspace-switch.v1';
export const WORKSPACE_ID_KEY='hornresp.preview.workspace-id.v1';
export const WORKSPACE_PREFIX='hornresp.preview.workspace.v1:';
export const WORKSPACE_VIEW_PREFIX='hornresp.preview.workspace-view-record.v1:';
export const WORKSPACE_LOCK_PREFIX='hornresp.preview.workspace-owner:';
const STARTUP_LOCK='hornresp.preview.workspace-startup';
export const WORKSPACE_LABEL_KEY='hornresp.preview.workspace-labels.v1';
export const SESSION_RECORD_KEY='hornresp.preview.open-records.v1';
export const SESSION_VIEW_KEY='hornresp.preview.workspace-view.v1';
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(id);
const makeId=()=>globalThis.crypto?.randomUUID?.()??('workspace-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
const read=(storage,key)=>{try{return JSON.parse(storage?.getItem(key)||'null');}catch{return null;}};
const raw=(storage,key)=>{try{return storage?.getItem(key)??null;}catch{return null;}};
const write=(storage,key,value)=>{try{if(!storage)return false;storage.setItem(key,JSON.stringify(value));return true;}catch{return false;}};
const set=(storage,key,value)=>{try{if(!storage)return false;storage.setItem(key,value);return true;}catch{return false;}};
const remove=(storage,key)=>{try{storage?.removeItem(key);}catch{}};
const validPayload=value=>Array.isArray(value?.records);
function readWorkspace(storage,id){
  if(!validId(id))return null;
  const value=read(storage,WORKSPACE_PREFIX+id);
  if(value?.id!==id||!Number.isFinite(value.updated)||!validPayload(value.payload))return null;
  const view=read(storage,WORKSPACE_VIEW_PREFIX+id);
  return {...value,view:view?.value??null,lastActive:Math.max(Number(value.payload.workspaceLastActive)||0,Number(view?.value?.lastActive)||0)||value.updated};
}
export function listStoredWorkspaces(storage){
  const rows=[];
  try{for(let i=0;i<storage.length;i++){
    const key=storage.key(i);
    if(typeof key!=='string'||!key.startsWith(WORKSPACE_PREFIX))continue;
    const row=readWorkspace(storage,key.slice(WORKSPACE_PREFIX.length));
    if(row)rows.push(row);
  }}catch{}
  return rows.sort((a,b)=>b.lastActive-a.lastActive||b.updated-a.updated||a.id.localeCompare(b.id));
}
// Names live separately from autosaved geometry, so another workspace's
// normal autosave never overwrites a name. Call under the startup lock.
function ensureWorkspaceLabels(storage,currentId){
 const saved=read(storage,WORKSPACE_LABEL_KEY),labels={...(saved?.labels??{})};let next=Math.max(1,Number(saved?.next)||1,...Object.values(labels).map(x=>(Number(x?.number)||0)+1));
 const ids=listStoredWorkspaces(storage).reverse().map(row=>row.id);
 if(validId(currentId)&&!ids.includes(currentId))ids.push(currentId);
 let changed=false;
 for(const id of ids)if(!labels[id]?.number){labels[id]={number:next++,name:""};changed=true;}
 const value={labels,next};if(changed&&!write(storage,WORKSPACE_LABEL_KEY,value))return null;
 return value;
}
export function workspaceTitle(row){
 return row?.name?.trim()||(row?.number?"Workspace "+row.number:"Workspace");
}
async function activeWorkspaces(locks){
  const {held=[]}=await locks.query();
  return new Set(held.map(lock=>lock.name).filter(name=>name.startsWith(WORKSPACE_LOCK_PREFIX)).map(name=>name.slice(WORKSPACE_LOCK_PREFIX.length)));
}
function acquireWorkspace(locks,id){
  return new Promise((resolve,reject)=>{
    let release;
    const held=new Promise(done=>{release=done});
    locks.request(WORKSPACE_LOCK_PREFIX+id,{ifAvailable:true},lock=>{
      if(!lock){resolve(null);return;}
      resolve(release);return held;
    }).catch(reject);
  });
}
export async function openWorkspace({storage,session,locks,now=Date.now,newId=makeId}={}){
  const previous=raw(session,WORKSPACE_ID_KEY),priorRecords=read(session,SESSION_RECORD_KEY),priorView=read(session,SESSION_VIEW_KEY);
  const requested=raw(session,WORKSPACE_SWITCH_KEY);remove(session,WORKSPACE_SWITCH_KEY);
  let id,release=null,source=null,view=null,restored=false,switched=false,switchBlocked=false,discardCopiedSession=false,exclusive=false,closed=false;
  const hasLocks=typeof locks?.request==='function'&&typeof locks?.query==='function';
  if(hasLocks)try{
    await locks.request(STARTUP_LOCK,async()=>{
      const active=await activeWorkspaces(locks);
      // A reload keeps its own ID even while another workspace is active.
      // A Duplicate Tab copies sessionStorage but cannot acquire that ID.
      if(validId(requested)&&requested!==previous){
        const target=readWorkspace(storage,requested);
        if(target&&!active.has(requested)){
          release=await acquireWorkspace(locks,requested);
          if(release){id=requested;source=target.payload;view=target.view;restored=true;switched=true;}
        }
        if(!id)switchBlocked=true;
      }
      if(!id&&validId(previous)){
        release=await acquireWorkspace(locks,previous);
        if(release){
          id=previous;const saved=readWorkspace(storage,id);
          const candidate=validPayload(priorRecords)&&(!priorRecords.workspaceId||priorRecords.workspaceId===id)?priorRecords:null;
          source=candidate&&(!saved||Number(candidate.workspaceStamp||0)>=Number(saved.payload.workspaceStamp||saved.updated))?candidate:saved?.payload??null;
          view=priorView&&(!saved?.view||Number(priorView.lastActive||0)>=Number(saved.view.lastActive||0))?priorView:saved?.view??null;restored=!!source;
        }
        else discardCopiedSession=true;
      } else if(!id&&validPayload(priorRecords)){
        // Legacy session: keep exact existing records, never overwrite an old draft.
        source=priorRecords;view=priorView;restored=true;
      } else if(!id&&!active.size){
        // Fresh browser tab only resumes when no Workshop document is active.
        const recent=listStoredWorkspaces(storage)[0];
        if(recent){release=await acquireWorkspace(locks,recent.id);if(release){id=recent.id;source=recent.payload;view=recent.view;restored=true;}}
      }
      if(!id){
        do{id=newId();release=await acquireWorkspace(locks,id);}while(!release);
      }
      ensureWorkspaceLabels(storage,id);
      exclusive=true;
    });
  }catch{
    release?.();release=null;id=null;exclusive=false;source=null;view=null;restored=false;
  }
  if(!exclusive){
    // Unsupported API/storage: never adopt another durable workspace without
    // an atomic claim. A unique document ID protects all previous snapshots.
    id=newId();source=validPayload(priorRecords)?priorRecords:null;view=priorView;restored=!!source;
  }
  if(discardCopiedSession){
    source=null;view=null;restored=false;
    remove(session,SESSION_RECORD_KEY);remove(session,SESSION_VIEW_KEY);
  }
  set(session,WORKSPACE_ID_KEY,id);
  // Keep compatibility with existing session restoration and draft code.
  if(switched)remove(session,SESSION_RECORD_KEY);
  if(source)write(session,SESSION_RECORD_KEY,source);
  if(switched)remove(session,SESSION_VIEW_KEY);
  if(view)write(session,SESSION_VIEW_KEY,view);
  return {
    id,exclusive,restored,switched,switchBlocked,discardCopiedSession,source,view,
    save(payload){
      if(closed||!exclusive||!validPayload(payload))return false;
      return write(storage,WORKSPACE_PREFIX+id,{id,updated:now(),payload});
    },
    saveView(value){
      if(closed||!exclusive)return false;
      return write(storage,WORKSPACE_VIEW_PREFIX+id,{updated:now(),value});
    },
    async list(){
      let active;
      try{active=exclusive?await activeWorkspaces(locks):new Set();}catch{active=new Set();}
      const labels=read(storage,WORKSPACE_LABEL_KEY)?.labels??{};
      return listStoredWorkspaces(storage).map(row=>({...row,customName:labels[row.id]?.name??"",title:workspaceTitle(labels[row.id]),active:active.has(row.id),current:row.id===id}));
    },
    async rename(targetId,name){
      if(closed||!exclusive||!validId(targetId)||typeof name!=="string"||name.trim().length>80)return false;
      try{return await locks.request(STARTUP_LOCK,async()=>{
        // Workspace names are separately persisted under this shared lock.
        // Renaming an active peer changes only its metadata, never its
        // document-owned record/view snapshot or exclusive switching lock.
        if(targetId!==id&&!readWorkspace(storage,targetId))return false;
        const value=ensureWorkspaceLabels(storage,id);if(!value?.labels[targetId])return false;
        value.labels[targetId]={...value.labels[targetId],name:name.trim()};
        return write(storage,WORKSPACE_LABEL_KEY,value);
      });}catch{return false;}
    },
    async prepareSwitch(targetId){
      if(closed||!exclusive||!validId(targetId)||targetId===id||!readWorkspace(storage,targetId))return false;
      try{
        const active=await activeWorkspaces(locks);
        if(active.has(targetId))return false;
        // Startup rechecks atomically. If the target becomes active before
        // reload, the current workspace is restored instead.
        return set(session,WORKSPACE_SWITCH_KEY,targetId);
      }catch{return false;}
    },
    close(){if(closed)return;closed=true;release?.();}
  };
}
