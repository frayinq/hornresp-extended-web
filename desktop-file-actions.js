const {DRIVER_SUGGESTION_FIELDS,DRIVER_PARAMETER_SOURCES,SOURCE_URL_MAX_LENGTH,sendDriverSuggestion}=await import(new URL("./driver-suggestion.js"+new URL(import.meta.url).search,import.meta.url));
const {favouritesFirst,readDriverFavourites,driverRowFavourite,driverFavouriteKey,setDriverRowFavourite,removeDriverFavourites}=await import(new URL("./library-favourites.js"+new URL(import.meta.url).search,import.meta.url));
const {formatLibraryOverview}=await import(new URL("./library-format.js"+new URL(import.meta.url).search,import.meta.url));
const {primaryCommand}=await import(new URL("./format-components.js"+new URL(import.meta.url).search,import.meta.url));
const {createLibraryEntryActions}=await import(new URL("./library-entry-actions.js"+new URL(import.meta.url).search,import.meta.url));
const {DRIVER_SORT_MODES,DRIVER_SORT_DIRECTIONS,normalizeDriverSortPreferences,sortIndividualDrivers,sortGroupedDrivers}=await import(new URL("./driver-library-sort.js"+new URL(import.meta.url).search,import.meta.url));
const {thumbnailLayoutToggle,driverThumbnail,driverThumbnailBrand,recordThumbnail}=await import(new URL("./library-thumbnails.js"+new URL(import.meta.url).search,import.meta.url));
const {createConfirmationPopover}=await import(new URL("./confirmation-popover.js"+new URL(import.meta.url).search,import.meta.url));
const {brandHierarchyKey,normalizeBrandHierarchyTemplates,brandHierarchyFor,saveBrandHierarchy}=await import(new URL("./driver-brand-hierarchy.js"+new URL(import.meta.url).search,import.meta.url));
const {groupDriverSeries,driverSeriesHierarchy,driverSeriesKey,driverSeriesSuggestion,filterUngroupedDriverSeries}=await import(new URL("./driver-series-hierarchy.js"+new URL(import.meta.url).search,import.meta.url));
const {createDriverVariantDropdown,driverVariantChoices,pluralCount}=await import(new URL("./driver-variant-dropdown.js"+new URL(import.meta.url).search,import.meta.url));
const {normalizeDriverLibraryMetadata,driverLibraryMetadata,driverPreferredSource,enrichBundledDriver,enrichExactLocalDriver,driverFamilyLabel,driverDataSetLabel,driverLibrarySearchText,driverFamilyKey,groupDriverEntries,multiMeasurementFamilyKeys,uniqueDriverDataSetName,measuredWiringLabel}=await import(new URL("./driver-library-metadata.js"+new URL(import.meta.url).search,import.meta.url));
const {deriveDriver}=await import(new URL("./driver-table.js"+new URL(import.meta.url).search,import.meta.url));
const {recordLibraryPresentation,recordLibraryMatches}=await import(new URL("./record-library-detail.js"+new URL(import.meta.url).search,import.meta.url));
const {createLibraryToolbar}=await import(new URL('./library-toolbar.js'+new URL(import.meta.url).search,import.meta.url));
const {renderDriverLibraryDetail}=await import(new URL("./driver-library-detail.js"+new URL(import.meta.url).search,import.meta.url));
/**
 * Desktop-only File menu logic. Native dialogs, clipboard and actual file I/O
 * belong to the Windows host. Small record/driver libraries stay in this profile.
 */
const {recordLibraryLink,createLocalRecordCopy,resolveLinkedLibraryEntry,withRecordLibraryWrite,setRecordFavourite}=await import(new URL("./record-library.js"+new URL(import.meta.url).search,import.meta.url));
const { BUNDLED_DRIVERS } = await import(new URL("./bundled-drivers.js"+new URL(import.meta.url).search,import.meta.url));
const {createDriverPickerList,driverPickerRow,driverPickerMatchesBadges}=await import(new URL("./driver-picker-list.js"+new URL(import.meta.url).search,import.meta.url));
const { cleanHornrespDriverData, hornrespDriverDownload, prepareSelectedDriver, driverPickerLabel, driverPickerMatchesQuery } = await import(new URL("./hornresp-driver-file.js"+new URL(import.meta.url).search,import.meta.url));

const STORE = {
  records: "hornresp.desktop.saved-records.v1",
  drivers: "hornresp.desktop.driver-database.v1",
  sort: "hornresp.desktop.record-order.v1", // Legacy record preference, used for migration only.
  pickerSort: "hornresp.desktop.library-picker-sort.v1",
  driverUse: "hornresp.desktop.driver-last-use.v1",
  driverView: "hornresp.desktop.driver-library-view.v1",
  driverHideUngrouped: "hornresp.desktop.driver-library-hide-ungrouped.v1",
  driverBrandHierarchy: "hornresp.desktop.driver-brand-hierarchy.v1",
  wizardDriver: "hornresp.desktop.last-applied-driver.v1"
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
const compareName = (a,b) => compareText.compare(a.driver?driverDataSetLabel(a):a.name,b.driver?driverDataSetLabel(b):b.name)||compareText.compare(a.name,b.name)||compareText.compare(a.topology||"",b.topology||"");
export function sortedEntries(entries,order,recency=()=>0) {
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
    if(order.mode==="topology")return direction*(compareText.compare(recordLibraryPresentation(a).topologyLabel,recordLibraryPresentation(b).topologyLabel)||compareName(a,b));
    if(order.mode==="saved"){const at=timestamp(a.updated),bt=timestamp(b.updated);if(!at||!bt)return (at?0:1)-(bt?0:1)||compareName(a,b);return direction*(at-bt)||compareName(a,b);}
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
  // The grouped library keeps even local/bundled name collisions as separate
  // measurements. The original compatibility helper remains unchanged.
  return [...BUNDLED_DRIVERS.map(entry=>({...enrichBundledDriver(entry),builtIn:true,originalDriver:entry.driver})),...localDriverEntries(storage).map(entry=>({...enrichExactLocalDriver(entry,BUNDLED_DRIVERS),builtIn:false,originalDriver:entry.driver}))]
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

// Wizard inheritance is deliberately separate from recent browsing/export history.
export const DEFAULT_WIZARD_DRIVER="Dayton MX15 D2 (Series)";
function eligibleWizardDriver(entry){
  if(!entry||!cleanName(entry.name))return null;
  try{
    const driver=checkedClipboard(entry.driver),derived=deriveDriver(driver.provided??driver.values);
    if(derived.missing.length||derived.errors.length)return null;
    // Preserve measured input provenance and exact stored model data. Populate
    // native values for draft previews even where the editor will infer them.
    return {...driver,values:derived.values,hornrespDriver:{...driver.hornrespDriver,name:entry.name}};
  }catch{return null;}
}
function wizardIdentity(entry){
  const driver=checkedClipboard(entry.originalDriver??entry.driver);
  // Metadata edits are not a replacement measurement. Old saved identities
  // remain valid when a presentation-only manifest is added.
  if(driver.hornrespDriver)delete driver.hornrespDriver.libraryMetadata;
  return {key:driverUseKey(entry),data:JSON.stringify(driver)};
}
/** Only a successful library application updates this selection. Clipboard,
 * export, import and preview paths do not call this function. */
export async function applyLibraryDriverSelection(storage,entry,apply){
  await apply(entry.driver);
  try{storeObject(storage,STORE.wizardDriver,wizardIdentity(entry));}catch{}
}
export function chooseWizardDriver(storage=defaultStorage()){
  const previous=storedObject(storage,STORE.wizardDriver,null);
  const selected=availableDrivers(storage).find(entry=>{
    if(driverUseKey(entry)!==previous?.key)return false;
    try{return wizardIdentity(entry).data===previous.data;}catch{return false;}
  });
  const inherited=eligibleWizardDriver(selected);
  if(inherited)return {name:selected.name,source:"last-applied",driver:inherited};
  // The fallback is the original bundled preset, independent of overrides
  // or removal of any similarly named user-library entry.
  const bundled=BUNDLED_DRIVERS.find(entry=>entry.name===DEFAULT_WIZARD_DRIVER);
  const driver=eligibleWizardDriver(bundled&&enrichBundledDriver(bundled));
  if(!driver)throw new Error("The bundled starter driver is unavailable.");
  return {name:bundled.name,source:"default",driver};
}
export function wizardDriverForNewRecord(storage=defaultStorage()){
  const selection=chooseWizardDriver(storage);
  return {...selection,apply:state=>applyDriverToRecord(state,selection.driver)};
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
    if(props.destructive)b.classList.add("hr-destructive-action");
    controls.append(b);
    return b;
  }
  function report(message) { status.textContent=message; status.hidden=!message; }
  function show(focus) {
    document.body.append(modal);
    modal.showModal();
    focus?.focus();
  }
  return { modal,content,titleNode,status,controls,report,button,show,dismiss };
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

function createPickerSort(container,{storage,purpose,record=false,topologies=[],refresh,report,searchControl=null,driverView=null,initialBadges=null}) {
  let modes=[["name","Alphabetical"],["recent","Recent"],...(record
    ?[["topology","Topology"],["saved","Date saved"]]:[["area","Cone area (Sd)"],["resistance","DC resistance (Re)"]])];
  const read=()=>storedObject(storage,STORE.pickerSort,{});
  const saved=read()?.[purpose];
  const driverViews=driverView?normalizeDriverSortPreferences(saved):null;
  if(driverViews)modes=DRIVER_SORT_MODES[driverView];
  const legacy=record?storedObject(storage,STORE.sort,"name"):"name";
  const valid=mode=>modes.some(([id])=>id===mode);
  let mode=driverViews?driverViews[driverView].mode:valid(saved?.mode)?saved.mode:valid(legacy)?legacy:"name";
  const reverse=driverViews?{...driverViews[driverView].reverse}:Object.fromEntries(modes.map(([id])=>[id,saved?.reverse?.[id]===true]));
  const filters=record?[["all","All topologies"],...topologies.map(id=>[id,recordLibraryPresentation({topology:id}).topologyLabel])]
    :[["all","All drivers"],["bundled","Bundled drivers"],["local","My saved drivers"],...(purpose==="export-hr-driver"?[["current","Current record"]]:[])];
  let filter=filters.some(([id])=>id===saved?.filter)?saved.filter:"all";
  if(searchControl){
    let roomFilter=["all","on","off","none"].includes(saved?.roomFilter)?saved.roomFilter:"all";
    let familySets=new Set();
    const directions={...DRIVER_SORT_DIRECTIONS,saved:["Oldest saved first","Newest saved first"],topology:["Topology A to Z","Topology Z to A"],area:["Smallest cone first","Largest cone first"],resistance:["Lowest resistance first","Highest resistance first"]};
    // Sort preferences remain independent. Existing visible badge families
    // replace only their equivalent direct filters, initially unselected.
    const toolbar=createLibraryToolbar(container,{search:searchControl,modes,mode,reverse,directions,
      filters:record?[{id:'room',label:'Room response',ariaLabel:'Filter by room response',options:[['all','All records'],['on','On'],['off','Off · profile loaded'],['none','No profile']],value:roomFilter}]:[],
      badgeFilters:record?[{id:'source',label:'Filter by topology'},{id:'profile',label:'Filter by stored room profile'}]:[
        {id:'source',label:'Filter by driver source',value:initialBadges?.source},{id:'sle',label:'Filter by semi-inductance',value:initialBadges?.sle},{id:'sets',label:'Filter multi-measurement families',value:initialBadges?.sets}
      ],
      onChange:next=>{
        mode=next.mode;Object.assign(reverse,next.reverse);if(record)roomFilter=next.filters.room;
        if(driverViews)driverViews[driverView]={mode,reverse:{...reverse}};
        refresh();
        try{storeObject(storage,STORE.pickerSort,{...read(),[purpose]:{mode,reverse,filter:'all',...(record?{roomFilter}:{}),...(driverViews?{driverViews}:{})}});}catch{report("The list changed, but the browser did not save this preference.");}
      }});
    function syncBadges(entries){
      if(record){
        const topologyIds=[...new Set(entries.map(entry=>entry.topology||entry.state?.id).filter(Boolean))].sort((a,b)=>compareText.compare(recordLibraryPresentation({topology:a}).topologyLabel,recordLibraryPresentation({topology:b}).topologyLabel));
        toolbar.setBadgeOptions('source',topologyIds.map(key=>{
          const view=recordLibraryPresentation({topology:key});
          return {key,text:view.topologyBadge,title:view.topologyLabel,className:'hr-badge hr-library-row-badge hr-topology-code',dataset:{family:view.topologyFamily}};
        }));
        toolbar.setBadgeOptions('profile',entries.some(entry=>recordLibraryPresentation(entry).room.loaded)?[{key:'profile',text:'ROOM',title:'Stored room profile (on or off)',className:'hr-badge hr-record-room-badge'}]:[]);
      }else{
        toolbar.setBadgeOptions('source',[
          ...(entries.some(entry=>entry.builtIn===true)?[{key:'bundled',text:'Bundled',title:'Bundled drivers',className:'hr-badge hr-driver-picker-source'}]:[]),
          ...(entries.some(entry=>entry.builtIn===false)?[{key:'local',text:'Local',title:'My saved drivers',className:'hr-badge hr-driver-picker-source'}]:[])
        ]);
        toolbar.setBadgeOptions('sle',entries.some(entry=>driverPickerRow(entry).sle)?[
          {key:'sle',text:'SLE',title:'Complete semi-inductance parameters',className:'hr-badge hr-driver-picker-sle'}
        ]:[]);
        familySets=multiMeasurementFamilyKeys(entries);
        toolbar.setBadgeOptions('sets',familySets.size?[
          {key:'sets',text:'Sets',title:'Models with multiple measurements',className:'hr-badge hr-library-row-badge'}
        ]:[]);
      }
    }
    return {control:toolbar.control,syncBadges,badgeSelections:()=>toolbar.state().badgeSelections,clearBadges:()=>toolbar.setBadgeSelections(),setDriverView(view){
      if(!driverViews||view===driverView)return;
      driverView=view;modes=DRIVER_SORT_MODES[view];mode=driverViews[view].mode;
      toolbar.setSortModes(modes,mode,{...driverViews[view].reverse});
    },order:()=>({mode,reverse:reverse[mode]}),matches:entry=>{
      const badge=toolbar.badgeSelection('source');
      if(record)return recordLibraryMatches(entry,"",{topology:badge,room:roomFilter,profile:toolbar.badgeSelection('profile')});
      return driverPickerMatchesBadges(entry,{source:badge,sle:toolbar.badgeSelection('sle'),sets:toolbar.badgeSelection('sets'),familySets});
    }};
  }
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
  storage=defaultStorage(), now=Date.now, onAvailability=()=>{}, getRecordMeta=()=>({}), downloadDriver=()=>{},downloadRecord=null,saveCurrentCopy=null,openImportDriver=null,getUnits=()=>"metric",readClipboard=null,writeClipboard=null,submitDriverSuggestion=null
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
  function noteState(state,{allowTopologyChange=false,forceBoundary=false}={}) {
    if (!isDesign(state)) {
      if (!applying) resetHistory();
      return;
    }
    const next=copy(state);
    if(applying) {observed=next;return;}
    if(!present) {present=next;publishAvailability();return;}
    if(same(next,present)) return;
    if(next.id!==present.id&&!allowTopologyChange) {resetHistory(next);return;}
    const group=editGroup(present,next), time=now();
    const stepModeChanged=Boolean(present.allowSteppedSegments)!==Boolean(next.allowSteppedSegments);
    const depthModeChanged=Boolean(present.autoDepth)!==Boolean(next.autoDepth);
    // A checkbox transition and its atomic native area normalization are
    // a distinct undo boundary, even immediately after editing a Step field.
    if(forceBoundary || stepModeChanged || depthModeChanged || !group || group!==lastGroup || time-lastTime>replayWindow || future.length){
      push(past,present);
    }
    present=next; future=[];
    lastGroup=forceBoundary||stepModeChanged||depthModeChanged?"":group; lastTime=time;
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
    return withRecordLibraryWrite(()=>{
    const items=readEntries(storage,STORE.records);
    const match=items.find(item=>item.topology===entry.topology && compareText.compare(item.name,entry.name)===0);
    if(!match)return;
    match.lastUsed=now();
    try {storeObject(storage,STORE.records,items);}catch{}
    });
  }
  function ensureDialogAvailable(){
    if(typeof document==="undefined") throw new Error("The desktop WebView is not ready.");
    if(document.querySelector("dialog[open]")) throw new Error("Finish or close the open dialog first.");
  }
  function recordDialog(mode,saveContext=null,editContext=null) {
    ensureDialogAvailable();
    const sortMode=mode==="sort-records";
    const saving=!!saveContext,editing=!!editContext;
    const s=dialogShell(editing?"Record library · Edit details":saving?(saveContext.initialSave?"Record library · Save record":"Record library · Save As"):"Record library");
    s.modal.classList.add("hr-driver-database-dialog","hr-room-library","hr-local-record-library");
    if(saving||editing)s.modal.classList.add("hr-record-library-save-mode");
    const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
    const header=make("header","hr-room-library-header"),imports=make("div","hr-room-library-imports");
    s.titleNode.style.margin="0";header.append(s.titleNode,imports);
    const body=s.content;body.className="hr-room-library-body";
    const browse=make("section","hr-room-library-browse"),selectedPane=make("section","hr-room-library-selected");
    body.append(browse,selectedPane);
    const detail=make("div","hr-room-profile-detail hr-record-library-detail"),management=make("div","hr-room-library-management");
    selectedPane.append(detail,management);
    const footer=make("footer","hr-room-library-footer"),record=make("div","hr-room-library-record");
    s.controls.className="editor-actions hr-room-library-actions";s.controls.removeAttribute("style");
    footer.append(record,s.status,s.controls);s.modal.replaceChildren(header,body,footer);
    record.append(make("p","editor-muted",editing?"Edit only the selected saved record’s name and description. Other changes are not saved.":saving?"Save the current record as a new entry, or explicitly replace an existing entry.":"Records explicitly saved in this browser."));
    let entries=readEntries(storage,STORE.records).filter(entry=>isDesign(entry.state));
    const editEntry=editing?resolveLinkedLibraryEntry(entries,editContext.link):null;
    const search=make("input");search.type="search";search.maxLength=160;search.placeholder="Search name, topology, driver or notes";search.setAttribute("aria-label","Search records");
    const sorting=createPickerSort(browse,{storage,purpose:"record-editor",record:true,topologies:[...new Set(entries.map(entry=>entry.topology).filter(Boolean))].sort((a,b)=>compareText.compare(recordLibraryPresentation({topology:a}).topologyLabel,recordLibraryPresentation({topology:b}).topologyLabel)),refresh,report:s.report,searchControl:search});
    const count=make("span","hr-room-library-count"),display=make("div","hr-library-layout-row");display.append(count);browse.append(display);
    const layout=thumbnailLayoutToggle(display,{storage,key:"hornresp.record-library.display.v1",onChange:refresh,dialog:s.modal});
    const picker=createDriverPickerList(browse,"Local records",{hideCaption:true,allowNone:saving,thumbnail:recordThumbnail,favouriteControl:entry=>editing||saving?null:{name:entry.name,key:JSON.stringify([entry.id??entry.name,entry.topology]),favourite:entry.favourite===true,onToggle:on=>withRecordLibraryWrite(()=>{if(!s.modal.open)return;const saved=setRecordFavourite(storage,recordLibraryLink(entry),on);if(saved.favourite===true)entry.favourite=true;else delete entry.favourite;refresh();}),onError:s.report},describeRow:entry=>{const view=recordLibraryPresentation(entry),reason=saving?saveContext.replacementReason(entry):"";return {name:entry.name,secondary:view.driverSummary+(reason?" · "+reason:""),badge:view.topologyBadge,badgeTitle:view.topologyLabel,topologyFamily:view.topologyFamily,roomBadge:view.roomBadge};}}),list=picker.element;
    list.classList.add("hr-room-library-list");
    let currentRows=[],openButton,removeButton,busy=false,updateSaveControls=()=>{},libraryActions;
    const removal=createConfirmationPopover(s.modal,{report:s.report});
    const selected=()=>currentRows[picker.selectedIndex];
    function refreshDetail(){
      const entry=selected();detail.replaceChildren();
      detail.hidden=saving&&!entry;selectedPane.dataset.saveState=saving?(entry?"replace":"new"):"";
      if(entry){
        const view=recordLibraryPresentation(entry);
        detail.append(make("h3","hr-room-profile-name",entry.name));
        const specs=make("dl","hr-room-profile-specs");
        const row=(label,value)=>specs.append(make("dt",null,label),make("dd",null,value));
        row("Topology",view.topologyLabel);
        row("Driver",view.driverSummary);
        row("Room response",view.room.loaded?(view.room.enabled?"On":"Off")+" · "+view.room.name:"Off · No profile");
        row("Saved",view.saved||"Unknown");
        if(view.lastOpened)row("Last opened",view.lastOpened);
        detail.append(specs);
        if(view.comments&&!editing)detail.append(make("span","hr-room-detail-caption","Description"),make("p","hr-room-profile-notes",view.comments));
      }else detail.append(make("p","editor-muted","Select a record to preview its details."));
      if(entry)formatLibraryOverview(detail,{kind:"record"});
      if(openButton)openButton.disabled=!entry||busy||libraryActions?.active;
      if(removeButton)removeButton.disabled=!entry||busy;
      updateSaveControls(entry);libraryActions?.sync();
    }
    function refresh(){
      removal.cancel();
      sorting.syncBadges(entries);
      const prior=editing?editEntry:selected(),next=favouritesFirst(sortedEntries(entries.filter(x=>x===editEntry||sorting.matches(x)&&recordLibraryMatches(x,search.value)),sorting.order(),recordRecency));
      currentRows=next;picker.setRows(next,next.indexOf(prior),entries.length?"No matching records":"No records yet",layout.tiles);
      count.textContent=next.length+" / "+entries.length+" records";s.report("");refreshDetail();libraryActions?.draw();
    }
    const open=async()=>{
      const entry=selected();
      if(!entry||busy||libraryActions?.active)return;
      busy=true;refreshDetail();
      try{
        const opened=await loadState(copy(entry.state),{kind:"open-library",name:entry.name,meta:entry.meta,libraryLink:recordLibraryLink(entry)});
        await markRecordOpened(entry);
        activeRecordName=opened?.name||entry.name;resetHistory(getState());
        s.dismiss();showEditor();setStatus(opened?.independentCopy?"Opened an independent unsaved copy of "+entry.name+".":"Opened "+entry.name+" from the local library.");
      }finally{busy=false;refreshDetail();}
    };
    if(editing){
      const fields=make("fieldset","hr-record-library-save-fields");
      fields.append(make("legend",null,"Record details"));
      const inputRow=(label,input)=>{const row=make("label");row.append(make("span",null,label),input);fields.append(row);return input;};
      const name=inputRow("Record name",make("input"));name.type="text";name.maxLength=120;name.required=true;name.autocomplete="off";name.value=editEntry.name;
      const description=inputRow("Description",make("textarea"));description.rows=5;description.maxLength=8000;
      description.value=typeof editEntry.meta?.comments==="string"?editEntry.meta.comments:typeof editEntry.state?.stock?.comment==="string"?editEntry.state.stock.comment:"";
      management.hidden=true;selectedPane.append(fields);
      // Keep the exact target visible and selected even if the remembered
      // library filters would normally omit it. Editing cannot switch targets.
      browse.inert=true;
      const save=()=>withRecordLibraryWrite(()=>{
        if(!s.modal.open||!editContext.stillValid()||selected()!==editEntry)throw new Error("The linked record changed. Reopen Edit.");
        if(!name.value.trim()){s.report("Enter a record name.");name.focus();return;}
        editContext.save({name:name.value.trim(),comments:description.value});s.dismiss();
      });
      s.button("Save details",save);s.button("Cancel",()=>s.dismiss());
      name.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();Promise.resolve().then(save).catch(error=>s.report(error.message));}});
      refresh();s.show(name);name.select();return;
    }
    if(saving){
      // This is the very same library browse/details panel; only its
      // action area becomes a temporary Save mode.
      const saveFields=make("fieldset","hr-record-library-save-fields");saveFields.setAttribute("aria-label","Save current record");
      const saveHeader=make("header","hr-record-save-header");saveHeader.append(make("h3","hr-format-section-title","Save current record"));saveFields.append(saveHeader);
      const inputRow=(label,input)=>{const row=make("label");row.append(make("span",null,label),input);saveFields.append(row);return input;};
      const newRecordButton=make("button","hr-format-command","Back to new record");newRecordButton.type="button";newRecordButton.hidden=true;saveFields.append(newRecordButton);
      newRecordButton.addEventListener("click",()=>{picker.clearSelection();removal.cancel();s.report("");refreshDetail();name.focus();});
      const name=inputRow("Record name",make("input"));name.type="text";name.maxLength=120;name.required=true;name.autocomplete="off";name.value=saveContext.name||"";
      const notes=inputRow("Description",make("textarea"));notes.rows=4;notes.maxLength=8000;notes.value=saveContext.comments||"";
      const reason=make("p","editor-muted hr-record-library-save-reason");reason.setAttribute("role","status");saveFields.append(reason);
      management.hidden=true;selectedPane.append(saveFields);
      let replacing=false,newName=name.value;
      const replaceMode=()=>!!selected();
      const info=()=>({name:name.value.trim(),comments:notes.value});
      const valid=()=>s.modal.open&&saveContext.stillValid();
      const check=()=>{if(!valid())throw new Error("The active record changed. Reopen Save As.");};
      const save=async()=>{
        check();
        if(replaceMode()){
          const entry=selected();if(!entry)return;
          const blocked=saveContext.replacementReason(entry);if(blocked){s.report("Cannot replace this record: "+blocked.toLowerCase()+".");return;}
          removal.open(saveButton,{text:"Replace "+entry.name+"? Its previous contents will be available in Recover Drafts.",
            stillValid:()=>valid()&&replaceMode()&&selected()===entry&&!saveContext.replacementReason(entry),
            confirm:()=>withRecordLibraryWrite(()=>{check();saveContext.replace(entry,info());s.dismiss();saveContext.afterSave?.();})});
        }else{
          if(!info().name){s.report("Enter a record name.");name.focus();return;}
          await withRecordLibraryWrite(()=>{check();saveContext.saveNew(info());s.dismiss();saveContext.afterSave?.();});
        }
      };
      const saveButton=primaryCommand(s.button("Save",save));
      const downloadButton=saveContext.download?createLibraryEntryActions({dialog:s.modal,host:saveHeader,list,getRows:()=>[],getSelected:()=>null,key:()=>"",report:s.report,download:()=>{
        check();if(replaceMode())return;
        if(!info().name){s.report("Enter a record name.");name.focus();return;}
        saveContext.download(info());s.dismiss();
      }}).downloadAction:null;
      s.button("Cancel",()=>s.dismiss());
      updateSaveControls=entry=>{
        const next=replaceMode();
        if(next&&!replacing)newName=name.value;
        else if(!next&&replacing)name.value=newName;
        if(next)name.value=entry?.name||"";
        name.readOnly=next;replacing=next;newRecordButton.hidden=!next;
        const blocked=next&&entry?saveContext.replacementReason(entry):"";
        reason.textContent=next?(!entry?"Select a record to replace.":blocked?"Cannot replace: "+blocked.toLowerCase()+".":"Replace only this selected library entry."):"";
        reason.hidden=!reason.textContent;
        saveButton.textContent=next?"Replace":"Save";
        saveButton.classList.toggle("hr-destructive-action",next);
        saveButton.disabled=next&&(!entry||!!blocked);
        if(downloadButton)downloadButton.disabled=next;
      };
      name.addEventListener("keydown",e=>{if(e.key==="Enter"&&!replaceMode()){e.preventDefault();Promise.resolve().then(save).catch(error=>s.report(error.message));}});
      list.addEventListener("change",()=>{removal.cancel();s.report("");refreshDetail();});
      search.addEventListener("input",refresh);
      refresh();s.show(name);name.select();return;
    }else{
      const addCurrent=s.button("Save current record as new",()=>{
        const current=getState();
        if(!isDesign(current)) throw new Error("Open or create a record first.");
        s.dismiss();
        // Opening this after close avoids two focus-trapping dialogs.
        setTimeout(()=>{
          try {if(saveCurrentCopy)saveCurrentCopy({destination:"library"});else recordNameDialog(current);}
          catch(error) {setStatus(error.message,true);}
        },0);
      },{disabled:!isDesign(getState())});
      record.append(addCurrent);
      libraryActions=createLibraryEntryActions({dialog:s.modal,host:management,panelHost:selectedPane,bulkHost:display,list,getRows:()=>currentRows,getSelected:selected,
        key:entry=>JSON.stringify(recordLibraryLink(entry)),canDelete:entry=>!!entry&&!busy,report:s.report,label:"records",
        onMode:()=>refresh(),
        downloadLabel:"Export saved record",canDownload:entry=>!!entry&&!busy,
        download:downloadRecord?()=>{
          const entry=selected();if(!entry||busy||libraryActions.active)return;
          // Recheck the selected saved entry's identity and revision. No open
          // record values, edits, autosave, or last-opened changes participate.
          const live=resolveLinkedLibraryEntry(readEntries(storage,STORE.records),recordLibraryLink(entry));
          const filename=downloadRecord(live);s.report("Downloaded "+filename+".");
        }:null,
        deleteEntries:targets=>withRecordLibraryWrite(()=>{
          if(!s.modal.open)throw new Error("The library was closed.");
          const raw=storage.getItem(STORE.records),items=raw==null?[]:JSON.parse(raw);
          if(!Array.isArray(items))throw new Error("The local record library could not be read.");
          const selectedItems=targets.map(entry=>{
            const live=resolveLinkedLibraryEntry(items,recordLibraryLink(entry));
            if(timestamp(live.updated)!==timestamp(entry.updated))throw new Error("A record changed elsewhere. Reopen the library.");
            return live;
          });
          const next=items.filter(item=>!selectedItems.includes(item));storeObject(storage,STORE.records,next);
          entries=next.filter(item=>isDesign(item.state));refresh();
        })});
    }
    openButton=primaryCommand(s.button("Open selected",open));
    s.button("Close",()=>s.dismiss());
    list.addEventListener("change",()=>{removal.cancel();s.report("");refreshDetail();});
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
    const save=async()=>{
      const title=cleanName(name.value);
      if(!title){s.report("Enter a record name.");name.focus();return;}
      await withRecordLibraryWrite(()=>{if(!s.modal.open)throw new Error("The record dialog was closed.");return createLocalRecordCopy(storage,{state,name:title,meta:getRecordMeta()},{now})});s.dismiss();setStatus("Added "+title+" to the local record library.");
    };
    s.button("Add record",save);
    name.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();Promise.resolve().then(save).catch(error=>s.report(error.message));}});
    s.show(name);name.select();
  }
  function storeDriverDialog(imported=null,{sourceFormat,warnings,editingEntry=null,onReturn=null}={}){
    ensureDialogAvailable();
    const driver=imported||driverClipboardRecord(getState());
    const s=dialogShell(editingEntry?"Edit driver details":imported?"Import local driver":"Save current driver as new");
    s.modal.classList.add("hr-driver-metadata-dialog");
    let savedKey=null;
    if(onReturn)s.modal.addEventListener("close",()=>setTimeout(()=>{try{onReturn(savedKey);}catch(error){setStatus(error.message,true);}},0),{once:true});
    const meta=driverLibraryMetadata(editingEntry??{driver})??{};
    const alias=meta.alias||driver.hornrespDriver?.name||editingEntry?.name||"";
    const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
    const fields=make("fieldset","hr-driver-metadata-fields");fields.append(make("legend",null,"Driver identity"));s.content.append(fields);
    const row=(label,input)=>{const host=make("label","hr-driver-metadata-row");host.append(make("span",null,label),input);fields.append(host);return input;};
    const input=(label,value,placeholder,maxLength=160)=>{
      const n=make("input");n.type="text";n.value=value||"";n.placeholder=placeholder;n.maxLength=maxLength;return row(label,n);
    };
    const brand=input("Brand",meta.brand,"Unknown");
    const model=input("Model",meta.model||alias,"Model or family name");model.required=true;
    const series=input("Series",meta.series,"Same as model");
    const revision=input("Revision",meta.revision,"Optional");
    // Suggest only exact known brand/model or manufacturer model-number
    // matching; a user's explicit entry always wins.
    let hierarchyEdited=false,autoSuggestion=null;
    for(const field of [series,revision])field.addEventListener("input",()=>{hierarchyEdited=true;});
    function suggestHierarchy(){
      if(hierarchyEdited)return;
      const suggestion=driverSeriesSuggestion(availableDrivers(storage),{brand:brand.value,model:model.value});
      if(!suggestion){
        if(autoSuggestion){
          if(series.value===autoSuggestion.series)series.value="";
          if(revision.value===autoSuggestion.revision)revision.value="";
          autoSuggestion=null;
        }
        return;
      }
      if(!series.value||autoSuggestion&&series.value===autoSuggestion.series||series.value===meta.series)series.value=suggestion.series;
      if(!revision.value||autoSuggestion&&revision.value===autoSuggestion.revision||revision.value===meta.revision)revision.value=suggestion.revision;
      autoSuggestion=suggestion;
    }
    brand.addEventListener("change",suggestHierarchy);model.addEventListener("change",suggestHierarchy);
    suggestHierarchy();
    const size=input("Nominal size (in)",meta.size,"e.g. 13",32);
    const coil=input("Nominal coil impedance",meta.coil,"e.g. D2, D4, SVC",48);
    const wiring=make("select");
    for(const [value,label] of [["","Unknown / not specified"],["series","Series"],["parallel","Parallel"],["single","Single coil"]]){
      const option=make("option",null,label);option.value=value;wiring.append(option);
    }
    wiring.value=meta.wiring||"";row("Measurement wiring",wiring);
    fields.append(make("p","editor-muted","Wiring describes the measured T/S data, not the enclosure’s wiring. Leave unknown when the source does not specify it."));
    const hierarchy=make("details","hr-driver-brand-template"),hierarchyBody=make("div","hr-driver-brand-template-fields");
    hierarchy.append(make("summary",null,"Brand hierarchy"),hierarchyBody);s.content.append(hierarchy);
    const hierarchyLabel=(title,control)=>{const line=make("label","hr-driver-metadata-row");line.append(make("span",null,title),control);hierarchyBody.append(line);return control;};
    const copyFrom=hierarchyLabel("Copy structure from",make("select"));
    const templateControls={};
    for(const [id,title] of [["seriesLabel","Series label"],["revisionLabel","Revision label"],["sizeLabel","Size label"]]){
      const control=make("input");control.type="text";control.maxLength=36;templateControls[id]=hierarchyLabel(title,control);
    }
    const order=hierarchyLabel("Hierarchy order",make("select"));
    for(const [value,label] of [["revision-size","Revision before size"],["size-revision","Size before revision"]]){
      const option=make("option",null,label);option.value=value;order.append(option);
    }
    templateControls.order=order;
    let templateDirty=false;
    const templates=()=>normalizeBrandHierarchyTemplates(storedObject(storage,STORE.driverBrandHierarchy,{}));
    const templateValue=()=>Object.fromEntries(Object.entries(templateControls).map(([id,control])=>[id,control.value]));
    function setHierarchyLabels(pattern){
      series.parentElement.firstElementChild.textContent=pattern.seriesLabel||"Series";
      revision.parentElement.firstElementChild.textContent=pattern.revisionLabel||"Revision";
    }
    function paintTemplate(pattern){for(const [id,control] of Object.entries(templateControls))control.value=pattern[id];setHierarchyLabels(pattern);}
    function refreshBrandTemplate(){
      paintTemplate(brandHierarchyFor(templates(),brand.value));templateDirty=false;
      const names=new Map();
      for(const entry of availableDrivers(storage)){
        const name=driverLibraryMetadata(entry)?.brand;if(name)names.set(brandHierarchyKey(name),name);
      }
      for(const value of Object.values(templates()))if(value.brand)names.set(brandHierarchyKey(value.brand),value.brand);
      const current=brandHierarchyKey(brand.value);
      const placeholder=make("option",null,"Select a brand");placeholder.value="";
      copyFrom.replaceChildren(placeholder,...[...names].filter(([key])=>key!==current).sort((a,b)=>compareText.compare(a[1],b[1])).map(([key,name])=>{
        const option=make("option",null,name);option.value=key;return option;
      }));
      copyFrom.value="";
    }
    brand.addEventListener("change",refreshBrandTemplate);
    copyFrom.addEventListener("change",()=>{
      if(!copyFrom.value)return;
      paintTemplate(brandHierarchyFor(templates(),copyFrom.value));templateDirty=true;
    });
    for(const control of Object.values(templateControls))control.addEventListener("input",()=>{templateDirty=true;setHierarchyLabels(templateValue());});
    function persistBrandTemplate(){
      storeObject(storage,STORE.driverBrandHierarchy,saveBrandHierarchy(templates(),brand.value,templateValue()));
      templateDirty=false;return true;
    }
    const saveTemplate=make("button",null,"Save brand hierarchy");saveTemplate.type="button";hierarchyBody.append(saveTemplate);
    saveTemplate.addEventListener("click",()=>{try{persistBrandTemplate();s.report("Brand hierarchy saved. No driver measurements changed.");}catch(error){s.report(error.message);}});
    refreshBrandTemplate();
    if(alias&&alias!==meta.model){const note=make("p","editor-muted","Original label: "+alias);s.content.append(note);}
    if(imported&&Array.isArray(warnings)&&warnings.length){
      const note=make("p","editor-muted",warnings.join(" "));s.content.append(note);
    }
    s.button("Cancel",()=>s.dismiss());
    const save=()=>{
      if(!cleanName(model.value)){s.report("Enter a model name.");model.focus();return;}
      const entries=localDriverEntries(storage);
      if(!hierarchyEdited)suggestHierarchy();
      const suggested=driverSeriesSuggestion(availableDrivers(storage),{brand:brand.value,model:model.value});
      const orderSource=suggested&&suggested.series===series.value.trim()&&suggested.revision===revision.value.trim()?suggested:
        cleanName(brand.value)===(meta.brand||"")&&cleanName(model.value)===(meta.model||"")&&meta.series===series.value.trim()&&meta.revision===revision.value.trim()?meta:null;
      const draft={brand:brand.value,model:model.value,size:size.value,coil:coil.value,wiring:wiring.value,alias,series:series.value,revision:revision.value,
        ...(orderSource?.revisionOrder?{revisionOrder:orderSource.revisionOrder}:{}),...(meta.specSources?{specSources:meta.specSources}:{})};
      const clean=normalizeDriverLibraryMetadata(draft);
      const stillSameIdentity=["brand","model","size","coil"].every(key=>(clean?.[key]||"")===(meta[key]||""));
      const metadata=normalizeDriverLibraryMetadata({...draft,...(stillSameIdentity?{sourceModel:meta.sourceModel,evidence:meta.evidence,preferredSource:meta.preferredSource,note:meta.note}:{})});
      const nextDriver={...copy(driver),hornrespDriver:{...driver.hornrespDriver,name:driver.hornrespDriver?.name||[metadata.brand,metadata.model].filter(Boolean).join(" "),libraryMetadata:metadata}};
      let savedEntry;
      if(editingEntry){
        const index=entries.findIndex(entry=>driverNameKey(entry)===driverNameKey(editingEntry));
        if(index<0)throw new Error("That local measurement was removed. Reopen the driver library.");
        // Editing identity metadata never changes the actual measurement or its ID/timestamp.
        savedEntry=entries[index]={...entries[index],driver:nextDriver};
      }else{
        // Save as new always retains independent parameter sets, including an
        // identical display model/coil/wiring with a different measurement.
        const title=uniqueDriverDataSetName(metadata,[...entries,...BUNDLED_DRIVERS]);
        savedEntry={name:title,driver:nextDriver,updated:now()};
        entries.push(savedEntry);
      }
      storeObject(storage,STORE.drivers,entries);
      savedKey=driverUseKey(savedEntry);
      if(templateDirty&&cleanName(brand.value)){try{persistBrandTemplate();}catch{setStatus("Driver saved; the optional brand hierarchy could not be saved.",true);s.dismiss();return;}}
      s.dismiss();setStatus(editingEntry?"Updated driver details.":"Saved a new driver measurement in the local driver library.");
    };
    s.button(editingEntry?"Save details":"Save driver",save);
    fields.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target?.tagName==="INPUT"){e.preventDefault();try{save();}catch(error){s.report(error.message);}}});
    s.show(model);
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
  function suggestDriverDialog(){
    if(typeof submitDriverSuggestion!=="function")return;
    const s=dialogShell("Suggest a driver","Tell us which driver you would like added to the bundled library. Your suggestion will be sent to the project team. A random browser identifier groups your suggestions under a pseudonym; no login or contact details are sent. If browser storage is unavailable, the identifier is omitted.");
    const form=document.createElement("form");s.content.append(form);
    const keyboardSubmit=document.createElement("button");keyboardSubmit.type="submit";keyboardSubmit.hidden=true;form.append(keyboardSubmit);
    const fields={};
    for(const field of DRIVER_SUGGESTION_FIELDS){
      const input=labeledInput(form,field.label);input.name=field.key;input.required=field.required;input.maxLength=field.maxLength;fields[field.key]=input;
    }
    const sourceLabel=document.createElement("label");sourceLabel.style.cssText="display:grid;gap:var(--hr-space-xs,.25rem);margin-bottom:var(--hr-space-md,.5rem)";sourceLabel.append(document.createTextNode("Parameter source"));
    fields.parameterSource=document.createElement("select");fields.parameterSource.name="parameterSource";fields.parameterSource.style.cssText="width:100%;min-width:0;box-sizing:border-box";sourceLabel.append(fields.parameterSource);form.append(sourceLabel);
    for(const item of DRIVER_PARAMETER_SOURCES){const option=document.createElement("option");option.value=item.value;option.textContent=item.label;fields.parameterSource.append(option);}
    fields.parameterSource.value="unknown";
    fields.sourceUrl=labeledInput(form,"Source URL (optional)","url");fields.sourceUrl.name="sourceUrl";fields.sourceUrl.maxLength=SOURCE_URL_MAX_LENGTH;fields.sourceUrl.placeholder="https://…";
    let pending=false,confirmed=false;
    const cancel=s.button("Cancel",()=>s.dismiss());
    const submit=primaryCommand(s.button("Submit",()=>form.requestSubmit()));
    s.status.setAttribute("aria-live","polite");
    s.modal.addEventListener("cancel",e=>{if(pending)e.preventDefault();});
    form.addEventListener("submit",async e=>{
      e.preventDefault();if(pending||confirmed||!form.reportValidity())return;
      pending=true;s.modal.setAttribute("aria-busy","true");submit.disabled=cancel.disabled=true;
      for(const input of Object.values(fields))input.disabled=true;
      s.report("Sending suggestion…");
      try{
        const result=await sendDriverSuggestion(Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.value])),submitDriverSuggestion);
        confirmed=true;s.report(result.duplicate?"This driver was already suggested within the last 24 hours. No new message was sent.":"Suggestion sent to the project team.");cancel.textContent="Close";cancel.disabled=false;
      }catch(error){s.report(error?.message||"Could not confirm submission. Please try again.");}
      finally{
        pending=false;s.modal.removeAttribute("aria-busy");cancel.disabled=false;submit.disabled=confirmed;
        if(!confirmed)for(const input of Object.values(fields))input.disabled=false;
      }
    });
    s.show(fields.brand);
  }
  function driverDatabaseDialog(initialKey=null,returnState=null){
    ensureDialogAvailable();
    const canPaste=isDesign(getState())&&!getState().stockReadOnly;
    const s=dialogShell("Driver library");
    // The room library's layout is shared here intentionally, including the
    // same browse/details proportions, toolbar, and compact action footer.
    s.modal.classList.add("hr-driver-database-dialog","hr-room-library","hr-driver-library");
    const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
    const header=make("header","hr-room-library-header"),imports=make("div","hr-room-library-imports");
    s.titleNode.style.margin="0";header.append(s.titleNode,imports);
    if(typeof submitDriverSuggestion==="function"){
      const suggest=make("button",null,"Suggest a driver");suggest.type="button";suggest.addEventListener("click",suggestDriverDialog);imports.append(suggest);
    }
    const body=s.content;body.className="hr-room-library-body";
    const browse=make("section","hr-room-library-browse"),selectedPane=make("section","hr-room-library-selected");
    body.append(browse,selectedPane);
    const detail=make("div","hr-room-profile-detail hr-driver-library-detail"),management=make("div","hr-room-library-management");
    selectedPane.append(detail,management);
    const footer=make("footer","hr-room-library-footer"),record=make("div","hr-room-library-record");
    s.controls.className="editor-actions hr-room-library-actions";s.controls.removeAttribute("style");
    footer.append(record,s.status,s.controls);s.modal.replaceChildren(header,body,footer);
    const search=make("input");search.type="search";search.maxLength=160;search.placeholder="Search brand, model or variant";search.setAttribute("aria-label","Search drivers");
    search.value=returnState?.query||"";
    let grouped=returnState?.grouped??(storedObject(storage,STORE.driverView,"grouped")!=="individual");
    const sorting=createPickerSort(browse,{storage,purpose:"paste-driver-from-db",refresh,report:s.report,searchControl:search,driverView:grouped?"grouped":"individual",initialBadges:returnState?.badges});
    const browseTools=make("div","hr-driver-view-row"),count=make("span","hr-room-library-count"),views=make("div","hr-driver-view-toggle");
    views.setAttribute("role","group");views.setAttribute("aria-label","Driver library view");browseTools.append(count,views);browse.append(browseTools);
    const ungroupedLabel=make("label","hr-driver-ungrouped-toggle"),hideUngrouped=make("input");
    hideUngrouped.type="checkbox";hideUngrouped.checked=returnState?.hideUngrouped??(storedObject(storage,STORE.driverHideUngrouped,false)===true);
    ungroupedLabel.append(hideUngrouped,make("span",null,"Hide ungrouped"));browseTools.append(ungroupedLabel);
    hideUngrouped.addEventListener("change",()=>{
      try{storeObject(storage,STORE.driverHideUngrouped,hideUngrouped.checked);}catch{}
      refresh();
    });
    const viewButtons=["Grouped","Individual"].map(label=>{
      const btn=make("button",null,label);btn.type="button";views.append(btn);
      btn.addEventListener("click",()=>{const next=label==="Grouped";if(next===grouped)return;grouped=next;sorting.setDriverView(grouped?"grouped":"individual");try{storeObject(storage,STORE.driverView,grouped?"grouped":"individual");}catch{}refresh();});
      return btn;
    });
    const display=make("div","hr-library-layout-row"),brandSelect=make("select","hr-library-thumb-brand-select");
    brandSelect.setAttribute("aria-label","Browse brand");brandSelect.title="Browse brand";
    display.append(brandSelect);browse.append(display);
    const layout=thumbnailLayoutToggle(display,{storage,key:"hornresp.driver-library.display.v1",onChange:refresh,dialog:s.modal,hideHostWhenDisabled:true});
    brandSelect.addEventListener("change",refresh);
    let returningBrand=returnState?.brand||"";
    let revealSaved=returnState?.reveal===true;
    const describeRow=row=>row.variants?{name:row.name,sle:row.variants.some(entry=>driverPickerRow(entry).sle),
      badge:row.badge,badgeTitle:row.badgeTitle,
      sourceLabel:row.builtIn===null?"Mixed":undefined,title:row.name}:{
      ...driverPickerRow(row),name:driverDataSetLabel(row),title:row.name,
      badge:shown.filter(item=>!item.variants&&driverDataSetLabel(item)===driverDataSetLabel(row)).length>1?row.name:null
    };
    const picker=createDriverPickerList(browse,"Stored drivers",{hideCaption:true,showSource:true,describeRow,thumbnail:driverThumbnail,favouriteControl:row=>({name:row.name+(row.variants?" (matching measurements)":""),key:row.variants?"group:"+row.key:driverFavouriteKey(row),favourite:driverRowFavourite(row,driverFavourites),onToggle:on=>{if(!s.modal.open)return;setDriverRowFavourite(storage,row,on);refresh();},onError:s.report})}),list=picker.element;
    list.classList.add("hr-room-library-list");
    let driverFavourites=readDriverFavourites(storage);
    let entries=availableDrivers(storage),shown=[],pasteButton,removeButton,exportButton,copyButton,editButton,busy=false,selectedVariantKey=initialKey,libraryActions,priorGroup;
    const removal=createConfirmationPopover(s.modal,{report:s.report});
    const hierarchyField=make("div","hr-driver-hierarchy-field");
    const hierarchyControls=["revision","size","leaf"].map(id=>{
      const label=make("label","hr-driver-variant-field"),caption=make("span"),control=make("select");
      label.append(caption,control);hierarchyField.append(label);label.hidden=true;
      control.addEventListener("change",()=>{
        const option=hierarchyState?.controls.find(row=>row.id===id)?.options.find(item=>item.key===control.value);
        if(option){selectedVariantKey=driverUseKey(option.preferred);removal.cancel();s.report("");updateDetail();}
      });
      return {id,label,caption,control};
    });
    let hierarchyState=null;
    const variantField=make("div","hr-driver-variant-field");
    variantField.append(make("span",null,"Measurement"));selectedPane.prepend(hierarchyField,variantField);
    const variantSelect=createDriverVariantDropdown(variantField,{onChange:key=>{selectedVariantKey=key;removal.cancel();s.report("");updateDetail();}});
    s.modal.addEventListener("close",()=>variantSelect.destroy(),{once:true});variantField.hidden=true;
    // A library child owns only its metadata/import task. Reopen the same
    // workspace with exact dataset identity, not a display name or series.
    function returnFromChild(){
      const priorKey=selected()?driverUseKey(selected()):null;
      const state={query:search.value,grouped,hideUngrouped:hideUngrouped.checked,badges:sorting.badgeSelections(),brand:brandSelect.value};
      return (savedKey=null,notice="")=>setTimeout(()=>{
        try{driverDatabaseDialog(savedKey||priorKey,{...state,reveal:!!savedKey,notice});}
        catch(error){setStatus(error.message,true);}
      },0);
    }
    function openMetadataChild(driver,options={}){
      const onReturn=returnFromChild();s.dismiss();
      setTimeout(()=>{try{storeDriverDialog(driver,{...options,onReturn});}catch(error){onReturn(null,error.message);}},0);
    }
    const activeDriver=getState()?.hornrespDriver?.name;
    record.append(make("p","editor-muted",activeDriver?"Current driver: "+activeDriver:canPaste?"Using a driver replaces the current record’s driver parameters.":"Open a record to use a saved driver."));
    const canSave=(()=>{try{driverClipboardRecord(getState());return true;}catch{return false;}})();
    if(canSave){
      const saveCopy=s.button("Save current driver as new",()=>openMetadataChild(null));record.append(saveCopy);
    }
    if(openImportDriver){
      const importBtn=s.button("Import local driver",()=>{const onReturn=returnFromChild();s.dismiss();try{return Promise.resolve(openImportDriver(onReturn)).catch(error=>onReturn(null,error.message));}catch(error){onReturn(null,error.message);}});imports.append(importBtn);
    }
    if(readClipboard){
      const importText=s.button("Import from clipboard",async()=>{
        const driver=parseDriverClipboard(await readClipboard());
        openMetadataChild(driver,{sourceFormat:"Clipboard"});
      });
      imports.append(importText);
    }
    function selected(){
      const row=shown[picker.selectedIndex];if(!row?.variants)return row;
      return row.variants.find(entry=>driverUseKey(entry)===selectedVariantKey)??row.preferred;
    }
    function downloadable(entry){if(!entry)return false;try{hornrespDriverDownload(checkedClipboard(entry.driver),entry.name);return true;}catch{return false;}}
    function updateDetail(){
      const entry=selected();
      const row=shown[picker.selectedIndex];
      hierarchyState=driverSeriesHierarchy(row?.variants??[],entry,driverRecency,{allVariants:row?.variants?entries.filter(item=>driverSeriesKey(item)===row.key):[],template:brandHierarchyFor(storedObject(storage,STORE.driverBrandHierarchy,{}),driverLibraryMetadata(entry)?.brand)});
      hierarchyField.hidden=!hierarchyState.controls.length;
      for(const {id,label,caption,control} of hierarchyControls){
        const config=hierarchyState.controls.find(item=>item.id===id);
        label.hidden=!config;
        if(!config)continue;
        caption.textContent=config.label;control.setAttribute("aria-label",config.label);
        control.replaceChildren(...config.options.map(item=>{
          const option=make("option",null,item.label);option.value=item.key;return option;
        }));control.value=config.selected;
      }
      const variants=hierarchyState.variants;
      variantField.hidden=variants.length<2;
      variantSelect.setRows(driverVariantChoices(variants,driverUseKey),entry?driverUseKey(entry):null);
      if(entry){
        const meta=driverLibraryMetadata(entry);
        // The heading carries Brand + Model, so do not repeat those fields
        // as separate rows. Size and measured coil/wiring stay explicit.
        const title=meta?.model?[meta.brand,meta.model].filter(Boolean).join(" "):driverDataSetLabel(entry);
        renderDriverLibraryDetail(detail,{...entry,name:title},getUnits());
        if(meta){
          const summary=make("dl","hr-room-profile-specs hr-driver-identity-specs");
          const size=meta.size?meta.size+"″":"Unknown",coil=meta.coil||"Unknown";
          for(const [label,value] of [["Model number",meta.sourceModel],["Nominal size / coil",size+" · "+coil],["Measurement wiring",measuredWiringLabel(meta.wiring)||"Unknown"]]){
            if(value)summary.append(make("dt",null,label),make("dd",null,value));
          }
          const alias=meta.alias||entry.name;
          if(alias&&alias!==driverDataSetLabel(entry)){
            // Preserve the source name for disambiguation without making
            // ordinary overview rows longer or pushing out the basic T/S.
            const more=detail.querySelector("details.hr-driver-library-more");
            if(more){
              const aliasInfo=make("dl","hr-room-profile-specs hr-driver-source-alias");
              aliasInfo.append(make("dt",null,"Source label"),make("dd",null,alias));more.append(aliasInfo);
            }
          }
          const source=driverPreferredSource(meta);
          if(source){
            const link=make("a",null,(meta.preferredSource===source||/\.pdf(?:[?#]|$)/i.test(source))?"Manufacturer spec sheet":"Manufacturer details");
            link.href=source;link.target="_blank";link.rel="noopener noreferrer";link.title=meta.sourceModel||"";
            const dd=make("dd");dd.append(link);summary.append(make("dt",null,"Source"),dd);
          }
          const heading=detail.querySelector(".hr-room-profile-badges");if(heading)heading.after(summary);else detail.prepend(summary);
        }
      }else detail.replaceChildren(make("p","editor-muted","Select a driver to preview its details."));
      if(entry)formatLibraryOverview(detail,{kind:"driver"});
      if(pasteButton)pasteButton.disabled=!canPaste||!entry||busy||libraryActions?.active;
      if(copyButton)copyButton.disabled=!entry||busy;
      if(removeButton)removeButton.disabled=entry?.builtIn!==false||busy;
      if(editButton){editButton.disabled=!entry||busy||libraryActions?.active;editButton.textContent=entry?.builtIn?"Save local copy":"Edit details";}
      libraryActions?.sync();
      if(exportButton){exportButton.disabled=!downloadable(entry)||busy;exportButton.title=entry&&!downloadable(entry)?"Complete the seven basic measurements to export a stock Hornresp file.":"";}
    }
    function refresh(){
      sorting.syncBadges(entries);
      const current=selected(),key=current?driverUseKey(current):selectedVariantKey;
      const matchesSearch=entry=>{const needle=search.value.trim().toLocaleLowerCase();return driverPickerMatchesQuery(entry,needle)||needle.split(/\s+/).every(word=>driverLibrarySearchText(entry).includes(word));};
      // Newly saved measurements may be blocked by the previous browse
      // criteria. Relax only the criteria that hide this exact dataset;
      // preserve the user's persisted view/order and never apply the driver.
      const saved=revealSaved?entries.find(entry=>driverUseKey(entry)===key):null;
      revealSaved=false;
      if(saved){
        if(!matchesSearch(saved))search.value="";
        if(!sorting.matches(saved))sorting.clearBadges();
        if(grouped&&hideUngrouped.checked&&!filterUngroupedDriverSeries([saved],entries,true).length)hideUngrouped.checked=false;
      }
      const matched=entries.filter(x=>sorting.matches(x)&&matchesSearch(x));
      const eligible=filterUngroupedDriverSeries(matched,entries,grouped&&hideUngrouped.checked);
      // Brand browsing exists only in thumbnail mode; list/search/sort remain
      // exactly as before. The available brand choices respect active filters.
      brandSelect.hidden=!layout.tiles;
      const priorBrand=saved&&returningBrand&&driverThumbnailBrand(saved)!==returningBrand?"":returningBrand||brandSelect.value;returningBrand="";
      const brands=[...new Set(eligible.map(driverThumbnailBrand))].sort(compareText.compare);
      const allBrands=make("option",null,"All brands");allBrands.value="";
      brandSelect.replaceChildren(allBrands,...brands.map(brand=>{const option=make("option",null,brand);option.value=brand;return option;}));
      brandSelect.value=brands.includes(priorBrand)?priorBrand:"";
      const visible=layout.tiles&&brandSelect.value?eligible.filter(entry=>driverThumbnailBrand(entry)===brandSelect.value):eligible;
      driverFavourites=readDriverFavourites(storage);
      const order=sorting.order(),next=sortIndividualDrivers(visible,order,driverRecency);
      selectedVariantKey=key;
      if(grouped){
        const families=groupDriverSeries(next,driverRecency,entries);
        shown=sortGroupedDrivers(families,order);
      }else shown=next;
      shown=favouritesFirst(shown,row=>driverRowFavourite(row,driverFavourites));
      const selectedIndex=shown.findIndex(row=>row.variants?row.variants.some(x=>driverUseKey(x)===key):driverUseKey(row)===key);
      picker.setRows(shown,selectedIndex,entries.length?"No matching drivers":"No drivers yet",layout.tiles);
      for(const [i,btn] of viewButtons.entries()){btn.setAttribute("aria-pressed",String(grouped===(!i)));btn.disabled=!!libraryActions?.active;}
      ungroupedLabel.hidden=!grouped;
      removal.cancel();count.textContent=grouped?pluralCount(shown.length,"group")+" · "+pluralCount(visible.length,"measurement"):visible.length+" / "+pluralCount(entries.length,"measurement");updateDetail();libraryActions?.draw();
      s.report("");
    }
    const paste=async()=>{
      const entry=selected();
      if(!canPaste||!entry||busy||libraryActions?.active)return;
      busy=true;updateDetail();
      try{
        await applyLibraryDriverSelection(storage,entry,replaceDriver);markDriverUsed(entry);
        // Pasting edits the current record in place; it isn't navigation.
        s.dismiss();
      }finally{busy=false;updateDetail();}
    };
    libraryActions=createLibraryEntryActions({dialog:s.modal,host:management,panelHost:selectedPane,bulkHost:browseTools,list,
      getRows:()=>shown,getSelected:selected,key:driverUseKey,canDelete:e=>e?.builtIn===false&&!busy,report:s.report,label:"measurements",canBulk:()=>shown.some(r=>(r.variants??[r]).some(e=>e.builtIn===false)),
      onMode:active=>{
        if(active){priorGroup=grouped;grouped=false;}else grouped=priorGroup??grouped;
        sorting.setDriverView(grouped?"grouped":"individual");refresh();
      },
      deleteEntries:targets=>{
        let local=localDriverEntries(storage);
        for(const target of targets){
          const current=local.find(x=>driverNameKey(x)===driverNameKey(target));
          if(!current||timestamp(current.updated)!==timestamp(target.updated))throw new Error("A driver changed elsewhere. Reopen the library.");
        }
        for(const target of targets)local=removeLocalDriverEntries(local,target);
        storeObject(storage,STORE.drivers,local);try{removeDriverFavourites(storage,targets);}catch{}entries=availableDrivers(storage);refresh();
      }});
    editButton=s.button("Edit details",()=>{
      const entry=selected();if(!entry||busy)return;
      openMetadataChild(entry.driver,entry.builtIn?{sourceFormat:"Bundled measurement"}:{editingEntry:entry});
    });management.prepend(editButton);
    exportButton=s.button("Export .txt",async()=>{
      const entry=selected();if(!entry||busy)return;
      await downloadDriver(hornrespDriverDownload(checkedClipboard(entry.driver),entry.name));markDriverUsed(entry);
      s.report("Downloaded "+entry.name+".");
    });management.prepend(exportButton);
    if(writeClipboard){
      copyButton=s.button("Copy selected",async()=>{
        const entry=selected();if(!entry||busy)return;
        await writeClipboard(JSON.stringify(checkedClipboard(entry.driver),null,2));
        s.report("Copied "+entry.name+".");
      });management.prepend(copyButton);
    }
    pasteButton=primaryCommand(s.button("Use selected",paste));
    s.button("Close",()=>s.dismiss());
    list.addEventListener("change",()=>{selectedVariantKey=null;removal.cancel();s.report("");updateDetail();});
    list.addEventListener("dblclick",()=>paste().catch(error=>s.report(error.message)));
    list.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();paste().catch(error=>s.report(error.message));}});
    search.addEventListener("input",refresh);
    refresh();if(returnState?.notice)s.report(returnState.notice);s.show(search);
  }
  async function handle(action,payload={}) {
    switch(action){
      case "undo": case "redo": return replay(action);
      case "copy-driver": return {text:JSON.stringify(driverClipboardRecord(getState()),null,2)};
      case "paste-driver": await replaceDriver(parseDriverClipboard(payload?.text));break;
      case "record-editor": case "find-record": case "sort-records": recordDialog(action);break;
      case "copy-driver-to-db": storeDriverDialog();break;
      case "import-hr-driver": storeDriverDialog(checkedClipboard(payload.driver),{sourceFormat:payload.sourceFormat,warnings:payload.warnings,onReturn:payload.onReturn});break;
      case "export-hr-driver": exportDriverDialog();break;
      case "paste-driver-from-db": driverDatabaseDialog();break;
      default: return null;
    }
    return {handled:true};
  }
  return {handle,noteState,remember,availability,resetHistory,captureHistory,restoreHistory,newRecordDriver:()=>wizardDriverForNewRecord(storage),openRecordSave:context=>recordDialog("save-record",context),openRecordEdit:context=>recordDialog("edit-record",null,context)};
}

