/**
 * Desktop-only File menu logic. Native dialogs, clipboard and actual file I/O
 * belong to the Windows host. Small record/driver libraries stay in this profile.
 */
const {recordLibraryLink,createLocalRecordCopy}=await import(new URL("./record-library.js"+new URL(import.meta.url).search,import.meta.url));
const { BUNDLED_DRIVERS } = await import(new URL("./bundled-drivers.js"+new URL(import.meta.url).search,import.meta.url));
const {createDriverPickerList}=await import(new URL("./driver-picker-list.js"+new URL(import.meta.url).search,import.meta.url));
const { cleanHornrespDriverData, hornrespDriverDownload, prepareSelectedDriver, driverPickerLabel, driverPickerMatchesQuery } = await import(new URL("./hornresp-driver-file.js"+new URL(import.meta.url).search,import.meta.url));

const STORE = {
  records: "hornresp.desktop.saved-records.v1",
  drivers: "hornresp.desktop.driver-database.v1",
  sort: "hornresp.desktop.record-order.v1", // Legacy record preference, used for migration only.
  pickerSort: "hornresp.desktop.library-picker-sort.v1",
  driverUse: "hornresp.desktop.driver-last-use.v1"
};
const NATIVE = ["Sd", "Re", "Le", "Mmd", "Cms", "Bl", "Rms"];
const MEASURED = [...NATIVE, "Fs", "Qes", "Qms", "Qts", "Vas", "Mms"];
const CLIP_FORMAT = "hornresp-driver";
const HISTORY_LIMIT = 60;
const has = (x, k) => x != null && Object.hasOwn(x, k);
const plain = x => x != null && typeof x === "object" && !Array.isArray(x);
const copy = x => x == null ? x : JSON.parse(JSON.stringify(x));
const cleanName = x => typeof x === "string" ? x.trim().slice(0,160) : "";
const compareText = new Intl.Collator(undefined, { sensitivity:"base", numeric:true });
const timestamp = value => Number.isFinite(value) && value>0 ? value : 0;
const driverUseKey = entry => (entry.builtIn?"bundled:":"local:")+entry.name.normalize("NFC").toLocaleLowerCase("en-US");
const driverMetric = (entry, key) => timestamp(entry.driver?.provided?.[key]) || timestamp(entry.driver?.values?.[key]);
const driverSortMetrics = {area:"Sd",resistance:"Re"};
const compareName = (a,b) => compareText.compare(a.name,b.name)||compareText.compare(a.topology||"",b.topology||"");
function sortedEntries(entries,order,recency=()=>0) {
  const direction=order.reverse?-1:1;
  return [...entries].sort((a,b)=>{
    // Treat the current record as a source shortcut, not a dated database entry.
    if(Boolean(a.current)!==Boolean(b.current))return a.current?-1:1;
    if(order.mode==="recent"){
      const at=timestamp(recency(a)), bt=timestamp(recency(b));
      // Never-used entries have no date and stay after known dates either way.
      if(!at||!bt)return (at?0:1)-(bt?0:1)||compareName(a,b);
      return direction*(bt-at)||compareName(a,b);
    }
    if(order.mode==="topology")return direction*(compareText.compare(a.topology,b.topology)||compareName(a,b));
    if(Object.hasOwn(driverSortMetrics,order.mode)){
      const key=driverSortMetrics[order.mode], av=driverMetric(a,key), bv=driverMetric(b,key);
      if(!av||!bv)return (av?0:1)-(bv?0:1)||compareName(a,b);
      return direction*(av-bv)||compareName(a,b);
    }
    return direction*compareName(a,b);
  });
}
const labelFor = state => cleanName(state?.name) || cleanName(state?.label)
  || cleanName(state?.stock?.comment) || cleanName(state?.id) || "Untitled record";
const isDesign = x => plain(x) && typeof x.id === "string" && x.id.length > 0
  && plain(x.values) && plain(x.sections);
const finiteMap = (src, allowed) => Object.fromEntries(allowed
  .filter(k => has(src,k) && typeof src[k] === "number" && Number.isFinite(src[k]))
  .map(k => [k,src[k]]));
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);

function storedObject(storage, key, fallback) {
  try {
    const raw = storage?.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function storeObject(storage, key, value) {
  try {
    if (!storage) throw new Error("Storage unavailable");
    storage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error("The local record or driver library could not be saved. It may be full or disabled.");
  }
}
function readEntries(storage, key) {
  const loaded = storedObject(storage, key, []);
  return Array.isArray(loaded) ? loaded.filter(item => plain(item) && typeof item.name === "string") : [];
}
const driverNameKey=entry=>entry.name.normalize("NFC").toLocaleLowerCase("en-US");
export function removeLocalDriverEntries(entries,selected){
  return entries.filter(entry=>entry.builtIn!==true&&driverNameKey(entry)!==driverNameKey(selected));
}
function localDriverEntries(storage){
  return readEntries(storage,STORE.drivers).filter(entry=>entry.builtIn!==true);
}
/** Local records take precedence without cloning the bundled catalog into browser storage. */
export function combinedDriverEntries(builtIn, local) {
  const key = driverNameKey;
  const rows=new Map(builtIn.map(entry=>[key(entry),{...entry,builtIn:true}]));
  for(const entry of local) rows.set(key(entry),{...entry,builtIn:false});
  return [...rows.values()];
}
function availableDrivers(storage) {
  return combinedDriverEntries(BUNDLED_DRIVERS,localDriverEntries(storage))
    .filter(entry=>plain(entry.driver));
}
function defaultStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

export function driverClipboardRecord(state) {
  if (!isDesign(state)) throw new Error("Open or create an enclosure before copying a driver.");
  const values = finiteMap(state.values, NATIVE);
  const provided = plain(state.driverInputs?.provided)
    ? finiteMap(state.driverInputs.provided, MEASURED) : null;
  if (!Object.keys(provided ?? values).length) throw new Error("Enter driver measurements before copying.");
  const hornrespDriver=cleanHornrespDriverData(state.hornrespDriver);
  const leFrequencyHz=state.driverInputs?.leFrequencyHz;
  return {format:CLIP_FORMAT,version:1,values,...(provided==null ? {} : {provided}),...(hornrespDriver?{hornrespDriver}:{}),...([1000,10000].includes(leFrequencyHz)?{leFrequencyHz}:{})};
}

function checkedClipboard(record) {
  if (!plain(record) || record.format !== CLIP_FORMAT || record.version !== 1
    || !plain(record.values) || (has(record,"provided") && !plain(record.provided))) {
    throw new Error("The clipboard does not contain a Hornresp Preview driver.");
  }
  const values = finiteMap(record.values, NATIVE);
  const provided = has(record,"provided") ? finiteMap(record.provided, MEASURED) : null;
  const sane = (map) => Object.entries(map).every(([k,v]) => k === "Le" || k === "Rms" ? v >= 0 : v > 0);
  if (!Object.keys(provided ?? values).length
    || !sane(values) || (provided && !sane(provided))
    || Object.keys(values).length !== Object.keys(record.values).length
    || (provided && Object.keys(provided).length !== Object.keys(record.provided).length)) {
    throw new Error("The copied driver contains invalid or missing measurements.");
  }
  const hornrespDriver=cleanHornrespDriverData(record.hornrespDriver);
  const leFrequencyHz=record.leFrequencyHz;
  return {format:CLIP_FORMAT,version:1,values,...(provided==null ? {} : {provided}),...(hornrespDriver?{hornrespDriver}:{}),...([1000,10000].includes(leFrequencyHz)?{leFrequencyHz}:{})};
}

export function parseDriverClipboard(text) {
  if (typeof text !== "string" || text.length > 32000) throw new Error("Copy a driver first.");
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error("The clipboard does not contain a Hornresp Preview driver."); }
  return checkedClipboard(parsed);
}

export function applyDriverToRecord(state, clipboard) {
  if (!isDesign(state)||state.stockReadOnly) throw new Error("Open or create an editable enclosure before pasting a driver.");
  const driver = checkedClipboard(clipboard), next = copy(state);
  for (const key of NATIVE) delete next.values[key];
  Object.assign(next.values, driver.values);
  if(driver.hornrespDriver)next.hornrespDriver=prepareSelectedDriver(driver.hornrespDriver);
  else delete next.hornrespDriver;
  if (driver.provided) {
    // The editor recalculates inferred/missing values for this enclosure. Retain
    // only actual input measurements; geometry and generator settings stay put.
    next.driverInputs = { provided: driver.provided, inferred:{}, missing:[], errors:[] };
  } else {
    const missing = NATIVE.filter(k => !has(driver.values,k));
    if (missing.length) {
      next.driverInputs = { provided: {...driver.values}, inferred:{}, missing, errors:[] };
    } else delete next.driverInputs;
  }
  if(driver.leFrequencyHz)next.driverInputs={...(next.driverInputs??{provided:{...driver.values}}),leFrequencyHz:driver.leFrequencyHz};
  return next;
}

function editGroup(before, after) {
  if (!before || before.id !== after.id) return "";
  const touched=[];
  const scan=(a,b,base)=>{
    const keys=new Set([...Object.keys(a||{}),...Object.keys(b||{})]);
    for(const k of keys) if (!same(a?.[k],b?.[k])) touched.push(base+k);
  };
  scan(before.values, after.values, "value:");
  scan(before.driverInputs?.provided, after.driverInputs?.provided, "driver:");
  if(before.driverInputs?.leFrequencyHz!==after.driverInputs?.leFrequencyHz)touched.push("driver:LeFrequencyHz");
  scan(before.sections, after.sections, "path:");
  if (!same(before.taps,after.taps)) touched.push("taps");
  if (!same(before.signal,after.signal)) touched.push("signal");
  if (!same(before.driveLimit,after.driveLimit)) touched.push("drive-limit");
  if (!same(before.driveInput,after.driveInput)) touched.push("drive-input");
  if (before.nominalLoadOhms!==after.nominalLoadOhms) touched.push("nominal-load");
  if(before.hornrespDriver?.extra?.Xmax!==after.hornrespDriver?.extra?.Xmax)touched.push("xmax");
  if(before.hornrespDriver?.extra?.Xmech!==after.hornrespDriver?.extra?.Xmech)touched.push("xmech");
  if(before.hornrespDriver?.extra?.Pmax!==after.hornrespDriver?.extra?.Pmax)touched.push("pmax");
  if (before.drivers?.wiring!==after.drivers?.wiring) touched.push("wiring");
  scan(before.drivers?.rows,after.drivers?.rows,"mount:");
  return touched.sort().join(",");
}

function dialogShell(title,description) {
  const modal=document.createElement("dialog");
  modal.className="hr-desktop-library-dialog";
  modal.style.cssText="width:min(38rem, calc(100vw - 1.5rem)); max-height:calc(100dvh - 1.5rem); color:inherit; background:var(--paper,Canvas); padding:var(--hr-space-lg,.75rem); border:1px solid var(--line-strong,GrayText);";
  const invoker=document.activeElement;
  const titleNode=document.createElement("h2");
  titleNode.textContent=title;
  titleNode.style.margin="0 0 var(--hr-space-xs,.25rem)";
  modal.setAttribute("aria-label",title);
  modal.append(titleNode);
  if(description) {
    const p=document.createElement("p");
    p.textContent=description;
    p.style.margin="0 0 var(--hr-space-lg,.75rem)";
    modal.append(p);
  }
  const content=document.createElement("div");
  modal.append(content);
  const status=document.createElement("p");
  status.setAttribute("role","status");
  status.hidden=true;
  modal.append(status);
  const controls=document.createElement("div");
  controls.style.cssText="display:flex;flex-wrap:wrap;justify-content:flex-end;gap:var(--hr-space-sm,.375rem);margin-top:var(--hr-space-lg,.75rem)";
  modal.append(controls);
  const dismiss = ()=>modal.close();
  modal.addEventListener("close",()=>{
    modal.remove();
    if(invoker?.isConnected) invoker.focus({preventScroll:true});
  },{once:true});
  function button(text, fn, props={}) {
    const b=document.createElement("button");
    b.type="button"; b.textContent=text;
    b.addEventListener("click",()=>Promise.resolve().then(()=>fn()).catch(error=>report(error.message)));
    if(props.disabled) b.disabled=true;
    controls.append(b);
    return b;
  }
  function report(message) { status.textContent=message; status.hidden=!message; }
  function show(focus) {
    document.body.append(modal);
    modal.showModal();
    focus?.focus();
  }
  return { modal,content,report,button,show,dismiss };
}
function labeledInput(container, text, type="text") {
  const label=document.createElement("label");
  label.style.cssText="display:grid;gap:var(--hr-space-xs,.25rem);margin-bottom:var(--hr-space-md,.5rem)";
  label.append(document.createTextNode(text));
  const input=document.createElement("input");
  input.type=type; input.maxLength=160;
  input.style.cssText="min-width:0;width:100%;box-sizing:border-box";
  label.append(input); container.append(label);
  return input;
}
function selectList(container,label) {
  const wrap=document.createElement("label");
  wrap.style.cssText="display:grid;gap:var(--hr-space-xs,.25rem)";
  wrap.append(document.createTextNode(label));
  const list=document.createElement("select");
  list.size=7;
  list.setAttribute("aria-label",label);
  list.className="hr-desktop-library-list";
  list.style.cssText="width:100%;min-width:0;box-sizing:border-box;appearance:none;background-image:none;padding-inline-end:.4rem";
  wrap.append(list); container.append(wrap);
  return list;
}

function createPickerSort(container,{storage,purpose,record=false,topologies=[],refresh,report}) {
  const modes=[["name","Alphabetical"],["recent","Recent"],...(record
    ?[["topology","Topology"]]:[["area","Cone area (Sd)"],["resistance","DC resistance (Re)"]])];
  const read=()=>storedObject(storage,STORE.pickerSort,{});
  const saved=read()?.[purpose];
  const legacy=record?storedObject(storage,STORE.sort,"name"):"name";
  const valid=mode=>modes.some(([id])=>id===mode);
  let mode=valid(saved?.mode)?saved.mode:valid(legacy)?legacy:"name";
  const reverse=Object.fromEntries(modes.map(([id])=>[id,saved?.reverse?.[id]===true]));
  const filters=record?[["all","All topologies"],...topologies.map(id=>[id,id])]
    :[["all","All drivers"],["bundled","Bundled drivers"],["local","My saved drivers"],...(purpose==="export-hr-driver"?[["current","Current record"]]:[])];
  let filter=filters.some(([id])=>id===saved?.filter)?saved.filter:"all";
  const toolbar=document.createElement("div");
  toolbar.className="hr-library-sort";
  toolbar.style.cssText="display:grid;align-items:center;grid-template-columns:minmax(0,1fr) auto;gap:var(--hr-space-sm,.375rem) var(--hr-space-md,.5rem);margin-bottom:var(--hr-space-md,.5rem)";
  const label=document.createElement("label");
  label.style.cssText="display:grid;grid-template-columns:4rem minmax(0,1fr);align-items:center;gap:var(--hr-space-sm,.375rem)";
  label.append("Sort by");
  const primary=document.createElement("select");
  primary.className="hr-library-sort-mode";
  primary.setAttribute("aria-label","Sort by");
  for(const [key,text] of modes){
    const option=document.createElement("option");option.value=key;option.textContent=text;
    primary.append(option);
  }
  primary.value=mode;
  label.append(primary);
  const direction=document.createElement("button");
  direction.className="hr-library-sort-direction";
  direction.type="button";
  const filterLabel=document.createElement("label");
  filterLabel.style.cssText=label.style.cssText;
  filterLabel.append("Filter");
  const filterControl=document.createElement("select");
  filterControl.setAttribute("aria-label",record?"Filter by topology":"Filter by driver source");
  for(const [key,text] of filters){
    const option=document.createElement("option");option.value=key;option.textContent=text;
    filterControl.append(option);
  }
  filterControl.value=filter;
  filterLabel.append(filterControl);
  toolbar.append(label,direction,filterLabel);container.append(toolbar);
  const directions={
    name:["A to Z","Z to A"],
    recent:["Most recent first","Least recent first"],
    topology:["Topology A to Z","Topology Z to A"],
    area:["Smallest cone first","Largest cone first"],
    resistance:["Lowest resistance first","Highest resistance first"],
  };
  const update=()=>{
    const [forward,backward]=directions[mode], reversed=reverse[mode];
    const current=reversed?backward:forward, other=reversed?forward:backward;
    const ascending=mode==="recent"?reversed:!reversed;
    direction.textContent=(ascending?"↑ ":"↓ ")+current;
    direction.setAttribute("aria-label",current+". Switch to "+other.toLowerCase()+".");
    direction.title="Switch to "+other.toLowerCase();
  };
  function changed(){
    update();refresh();
    try {storeObject(storage,STORE.pickerSort,{...read(),[purpose]:{mode,reverse,filter}});}
    catch {report("The list changed, but the browser did not save this preference.");}
  }
  primary.addEventListener("change",()=>{mode=primary.value;changed();});
  direction.addEventListener("click",()=>{reverse[mode]=!reverse[mode];changed();});
  filterControl.addEventListener("change",()=>{filter=filterControl.value;changed();});
  update();
  return {
    control:primary,order:()=>({mode,reverse:reverse[mode]}),
    matches:entry=>filter==="all"||(record?entry.topology===filter
      :filter==="current"?entry.current===true
      :filter==="bundled"?entry.builtIn===true:entry.builtIn===false)
  };
}
function updatePickerList(list,before,next,labelOf) {
  const selected=before[list.selectedIndex];
  const index=next.indexOf(selected);
  const options=next.map((row,i)=>{
    const option=document.createElement("option");
    option.value=String(i);option.textContent=labelOf(row);
    return option;
  });
  list.replaceChildren(...options);
  list.selectedIndex=index>=0?index:next.length?0:-1;
  // Keep the actual list focus when filters or data change; only rows are rebuilt.
  return next;
}

export function createDesktopFileActions({
  getState, loadState, showEditor=()=>{}, setStatus=()=>{},
  storage=defaultStorage(), now=Date.now, onAvailability=()=>{}, getRecordMeta=()=>({}), downloadDriver=()=>{},saveCurrentCopy=null
}) {
  if (typeof getState !== "function" || typeof loadState !== "function")
    throw new TypeError("The desktop File menu requires a record editor.");
  let past=[], future=[], present=null, applying=false, observed=null;
  let lastGroup="", lastTime=0;
  let activeRecordName="";
  const replayWindow=425;
  const push=(stack, state)=>{
    stack.push(copy(state));
    if(stack.length>HISTORY_LIMIT) stack.shift();
  };
  const availability=()=>({
    canUndo:past.length>0, canRedo:future.length>0,
    hasRecord:isDesign(getState()),
    hasDriver: (()=>{try {driverClipboardRecord(getState());return true;}catch{return false;}})()
  });
  const publishAvailability=()=>onAvailability(availability());
  function resetHistory(state=null) {
    past=[]; future=[]; present=isDesign(state)?copy(state):null;
    lastGroup=""; lastTime=0; publishAvailability();
  }
  function captureHistory(){
    return {past,future,present,activeRecordName};
  }
  function restoreHistory(history){
    if(!history){resetHistory(getState());activeRecordName="";return;}
    ({past,future,present,activeRecordName}=history);
    lastGroup="";lastTime=0;publishAvailability();
  }
  function noteState(state) {
    if (!isDesign(state)) {
      if (!applying) resetHistory();
      return;
    }
    const next=copy(state);
    if(applying) {observed=next;return;}
    if(!present) {present=next;publishAvailability();return;}
    if(same(next,present)) return;
    if(next.id!==present.id) {resetHistory(next);return;}
    const group=editGroup(present,next), time=now();
    if(!group || group!==lastGroup || time-lastTime>replayWindow || future.length){
      push(past,present);
    }
    present=next; future=[];
    lastGroup=group; lastTime=time;
    publishAvailability();
  }
  async function replay(direction){
    const from=direction==="undo"?past:future, onto=direction==="undo"?future:past;
    if(!from.length) throw new Error(direction==="undo"?"Nothing to undo.":"Nothing to redo.");
    const previous=present, target=from.at(-1);
    applying=true; observed=null;
    try {
      await loadState(copy(target));
      from.pop();
      if(previous) push(onto,previous);
      present=observed || copy(target);
      lastGroup="";lastTime=0;
    } finally {
      applying=false; observed=null;publishAvailability();
    }
    setStatus(direction==="undo"?"Undid the last record edit.":"Redid the record edit.");
    return {handled:true};
  }
  async function replaceDriver(driver) {
    const before=getState();
    await loadState(applyDriverToRecord(before,driver));
    // Most editor loads callback synchronously; dedupe if that already happened.
    noteState(getState());
    setStatus("Pasted driver parameters. The enclosure geometry is unchanged.");
  }
  function remember(state,name, meta=getRecordMeta()) {
    if (!isDesign(state)) return null;
    const items=readEntries(storage,STORE.records).filter(entry=>isDesign(entry.state));
    const title=cleanName(name)||labelFor(state);
    const existing=items.findIndex(item=>item.topology===state.id && compareText.compare(item.name,title)===0);
    const entry={name:title,topology:state.id,updated:now(),state:copy(state),...(meta?{meta:copy(meta)}:{})};
    if(existing<0) {
      items.push(entry);
    } else items[existing]=entry;
    storeObject(storage,STORE.records,items);
    activeRecordName=title;
    return copy(entry);
  }
  const priorUse=storedObject(storage,STORE.driverUse,{});
  const driverUse=new Map(plain(priorUse)?Object.entries(priorUse)
    .filter(([key,value])=>key.length<=200 && timestamp(value)):[]);
  // Read the old bundled recency keys for exactly the four renamed presets.
  const renamedBundled=new Set(["Dayton MX15 D2 (Series)","Dayton UMII-8 D2 (Series)","Sundown Ev3 12 D2 (Series)","Sundown Xv3 15 D2 (Series)"]);
  const driverRecency=entry=>Math.max(timestamp(entry.updated),timestamp(driverUse.get(driverUseKey(entry))),
    entry.builtIn&&renamedBundled.has(entry.name)?timestamp(driverUse.get(driverUseKey({...entry,name:entry.name+" - [SLE]"}))):0);
  const recordRecency=entry=>Math.max(timestamp(entry.updated),timestamp(entry.lastUsed));
  function markDriverUsed(entry) {
    if(entry.current)return;
    driverUse.set(driverUseKey(entry),now());
    const bounded=[...driverUse].sort((a,b)=>b[1]-a[1]).slice(0,1024);
    try {storeObject(storage,STORE.driverUse,Object.fromEntries(bounded));}catch{}
  }
  function markRecordOpened(entry) {
    const items=readEntries(storage,STORE.records);
    const match=items.find(item=>item.topology===entry.topology && compareText.compare(item.name,entry.name)===0);
    if(!match)return;
    match.lastUsed=now();
    try {storeObject(storage,STORE.records,items);}catch{}
  }
  function ensureDialogAvailable(){
    if(typeof document==="undefined") throw new Error("The desktop WebView is not ready.");
    if(document.querySelector("dialog[open]")) throw new Error("Finish or close the open dialog first.");
  }
  function recordDialog(mode) {
    ensureDialogAvailable();
    const sortMode=mode==="sort-records";
    const searching=mode==="find-record";
    const s=dialogShell(sortMode?"Sort local records":searching?"Find a record":"Record editor",
      "This library stores records you explicitly saved in this browser. Opening a file does not create a new library copy.");
    let entries=readEntries(storage,STORE.records).filter(entry=>isDesign(entry.state));
    const search=labeledInput(s.content,"Search by record name or topology","search");
    const sorting=createPickerSort(s.content,{storage,purpose:mode,record:true,topologies:[...new Set(entries.map(entry=>entry.topology).filter(Boolean))].sort(compareText.compare),refresh,report:s.report});
    const list=selectList(s.content,"Local records");
    let currentRows=[];
    let openButton,removeButton,pending=null;
    function refresh(){
      pending=null;
      const needle=search.value.trim().toLocaleLowerCase();
      const next=sortedEntries(entries.filter(x=>
        sorting.matches(x)&&(x.name+" "+x.topology).toLocaleLowerCase().includes(needle)),sorting.order(),recordRecency);
      currentRows=updatePickerList(list,currentRows,next,item=>item.name+" · "+item.topology);
      if(openButton) openButton.disabled=!currentRows.length;
      if(removeButton) removeButton.disabled=!currentRows.length;
      s.report(currentRows.length?"":entries.length?"No matching records.":"No records in the local library yet.");
    }
    const open=async()=>{
      const selected=currentRows[list.selectedIndex];
      if(!selected)return;
      await loadState(copy(selected.state),{kind:"open-library",name:selected.name,meta:selected.meta,libraryLink:recordLibraryLink(selected)});
      markRecordOpened(selected);
      activeRecordName=selected.name;resetHistory(getState());
      s.dismiss();showEditor();setStatus("Opened "+selected.name+" from the local library.");
    };
    if(!searching&&!sortMode){
      s.button("Show current inputs",()=>{
        if(!isDesign(getState())) throw new Error("Open or create a record first.");
        s.dismiss();showEditor();
      },{disabled:!isDesign(getState())});
      s.button("Add current to library",()=>{
        const current=getState();
        if(!isDesign(current)) throw new Error("Open or create a record first.");
        s.dismiss();
        // Opening this after close avoids two focus-trapping dialogs.
        setTimeout(()=>{
          try {if(saveCurrentCopy)saveCurrentCopy({destination:"library"});else recordNameDialog(current);}
          catch(error) {setStatus(error.message,true);}
        },0);
      },{disabled:!isDesign(getState())});
      removeButton=s.button("Remove library entry",()=>{
        const selected=currentRows[list.selectedIndex];
        if(!selected)return;
        if(pending!==selected){pending=selected;s.report("Remove the local library copy of "+selected.name+"? Press Remove library entry again. The saved file is not affected.");return;}
        const next=entries.filter(item=>item!==selected);
        storeObject(storage,STORE.records,next);entries=next;pending=null;refresh();
      });
    }
    s.button("Close",()=>s.dismiss());
    openButton=s.button("Open selected",open);
    list.addEventListener("change",()=>{pending=null;});
    list.addEventListener("dblclick",()=>open().catch(error=>s.report(error.message)));
    list.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();open().catch(error=>s.report(error.message));}});
    search.addEventListener("input",refresh);
    refresh();s.show(sortMode?sorting.control:search);
  }
  function recordNameDialog(state) {
    ensureDialogAvailable();
    const s=dialogShell("Add current record","Save a copy in this app's local record library.");
    const name=labeledInput(s.content,"Record name");
    name.value=activeRecordName||labelFor(state);
    s.button("Cancel",()=>s.dismiss());
    const save=()=>{
      const title=cleanName(name.value);
      if(!title){s.report("Enter a record name.");name.focus();return;}
      createLocalRecordCopy(storage,{state,name:title,meta:getRecordMeta()},{now});s.dismiss();setStatus("Added "+title+" to the local record library.");
    };
    s.button("Add record",save);
    name.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();try{save();}catch(error){s.report(error.message);}}});
    s.show(name);name.select();
  }
  function storeDriverDialog(imported=null,{sourceFormat,warnings}={}){
    ensureDialogAvailable();
    const driver=imported||driverClipboardRecord(getState());
    const s=dialogShell(imported?"Import local driver":"Copy driver to database",imported
      ?(sourceFormat?sourceFormat+" driver. ":"")+"Save this driver to your browser’s database. Missing measurements remain unknown. Measured semi-inductance settings are enabled when available. Verify the power rating against the manufacturer before using a power limit."
      :"Save these driver parameters in this app. The enclosure is not included.");
    const name=labeledInput(s.content,"Driver name");
    name.value=driver.hornrespDriver?.name||"";
    if(imported&&Array.isArray(warnings)&&warnings.length){
      const note=document.createElement("p");note.textContent=warnings.join(" ");note.style.margin="0 0 .75rem";s.content.append(note);
    }
    s.button("Cancel",()=>s.dismiss());
    let confirmReplace="";
    const save=()=>{
      const title=cleanName(name.value);
      if(!title){s.report("Enter a driver name.");name.focus();return;}
      const entries=localDriverEntries(storage);
      const ix=entries.findIndex(x=>compareText.compare(x.name,title)===0);
      if(ix>=0 && confirmReplace!==title){
        confirmReplace=title;s.report("A driver already has this name. Press Save driver again to replace it.");return;
      }
      const row={name:title,driver,updated:now()};
      if(ix<0)entries.push(row);else entries[ix]=row;
      storeObject(storage,STORE.drivers,entries);s.dismiss();setStatus("Saved "+title+" in the local driver database.");
    };
    s.button("Save driver",save);
    name.addEventListener("input",()=>{confirmReplace="";s.report("");});
    name.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();try{save();}catch(error){s.report(error.message);}}});
    s.show(name);
  }
  function exportDriverDialog(){
    ensureDialogAvailable();
    const entries=availableDrivers(storage);
    try {
      const driver=driverClipboardRecord(getState());
      const title=driver.hornrespDriver?.name||labelFor(getState());
      hornrespDriverDownload(driver,title); // Only list a complete current driver.
      entries.unshift({name:title,driver,current:true});
    } catch {}
    if(!entries.length)throw new Error("Complete the current driver measurements or import a driver first.");
    const s=dialogShell("Export Hornresp driver","Download one driver as a stock Hornresp text file. Enclosure settings, wiring and the Le measurement frequency are not included.");
    const sorting=createPickerSort(s.content,{storage,purpose:"export-hr-driver",refresh,report:s.report});
    const list=selectList(s.content,"Driver to export");
    let shown=[],downloadButton;
    function refresh(){
      shown=updatePickerList(list,shown,sortedEntries(entries.filter(sorting.matches),sorting.order(),driverRecency),
        entry=>(entry.current?"Current record: ":"")+driverPickerLabel(entry));
      if(downloadButton)downloadButton.disabled=!shown.length;
      s.report(shown.length?"":"No drivers match this filter.");
    }
    const save=async()=>{
      const selected=shown[list.selectedIndex];
      if(!selected)return;
      await downloadDriver(hornrespDriverDownload(checkedClipboard(selected.driver),selected.name));
      markDriverUsed(selected);
      s.dismiss();
    };
    s.button("Cancel",()=>s.dismiss());
    downloadButton=s.button("Download .txt",save);
    list.addEventListener("dblclick",()=>save().catch(error=>s.report(error.message)));
    list.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();save().catch(error=>s.report(error.message));}});
    refresh();s.show(list);
  }
  function driverDatabaseDialog(){
    ensureDialogAvailable();
    if(!isDesign(getState())||getState().stockReadOnly) throw new Error("Open or create an editable enclosure before pasting a driver.");
    const s=dialogShell("Paste driver from database","Select a bundled or saved driver to replace the current record's driver parameters.");
    s.modal.classList.add("hr-driver-database-dialog");
    const search=labeledInput(s.content,"Search driver names","search");
    const sorting=createPickerSort(s.content,{storage,purpose:"paste-driver-from-db",refresh,report:s.report});
    const picker=createDriverPickerList(s.content,"Stored drivers"),list=picker.element;
    let entries=availableDrivers(storage);
    let shown=[],pending=null,pasteButton,removeButton;
    function refresh(){
      const needle=search.value.trim().toLocaleLowerCase();
      const next=sortedEntries(entries.filter(x=>sorting.matches(x)&&driverPickerMatchesQuery(x,needle)),sorting.order(),driverRecency);
      const selected=shown[picker.selectedIndex];
      shown=next;picker.setRows(shown,shown.indexOf(selected));
      pending=null;
      if(pasteButton) pasteButton.disabled=!shown.length;
      if(removeButton) removeButton.disabled=!shown.length || shown[picker.selectedIndex]?.builtIn!==false;
      s.report(shown.length?"":entries.length?"No matching drivers.":"No drivers in the local database yet.");
    }
    const paste=async()=>{
      const selected=shown[picker.selectedIndex];
      if(!selected)return;
      await replaceDriver(selected.driver);
      markDriverUsed(selected);
      // Pasting edits the current record in place; it isn't navigation.
      s.dismiss();
    };
    removeButton=s.button("Remove local driver",()=>{
      const selected=shown[picker.selectedIndex];
      if(!selected || selected.builtIn)return;
      if(pending!==selected){pending=selected;s.report("Press Remove local driver again to remove "+selected.name+".");return;}
      const next=removeLocalDriverEntries(localDriverEntries(storage),selected);
      storeObject(storage,STORE.drivers,next);entries=availableDrivers(storage);pending=null;refresh();
    });
    s.button("Cancel",()=>s.dismiss());
    pasteButton=s.button("Paste selected",paste);
    list.addEventListener("change",()=>{ pending=null; removeButton.disabled=shown[picker.selectedIndex]?.builtIn!==false; });
    list.addEventListener("dblclick",()=>paste().catch(error=>s.report(error.message)));
    list.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();paste().catch(error=>s.report(error.message));}});
    search.addEventListener("input",()=>{pending=null;refresh();});
    refresh();s.show(search);
  }
  async function handle(action,payload={}) {
    switch(action){
      case "undo": case "redo": return replay(action);
      case "copy-driver": return {text:JSON.stringify(driverClipboardRecord(getState()),null,2)};
      case "paste-driver": await replaceDriver(parseDriverClipboard(payload?.text));break;
      case "record-editor": case "find-record": case "sort-records": recordDialog(action);break;
      case "copy-driver-to-db": storeDriverDialog();break;
      case "import-hr-driver": storeDriverDialog(checkedClipboard(payload.driver),{sourceFormat:payload.sourceFormat,warnings:payload.warnings});break;
      case "export-hr-driver": exportDriverDialog();break;
      case "paste-driver-from-db": driverDatabaseDialog();break;
      default: return null;
    }
    return {handled:true};
  }
  return {handle,noteState,remember,availability,resetHistory,captureHistory,restoreHistory};
}

