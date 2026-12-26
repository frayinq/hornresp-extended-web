const rev = new URL(import.meta.url).searchParams.get("v") || "";
const moduleUrl = (path) => './' + path + '?v=' + encodeURIComponent(rev);
// Start the Python worker while the independent interface modules load. The
// worker begins fetching the solver and runtime on warmup, not on first solve.
let worker,workerFailure=null,sequence=0;
const pending=new Map();
function failWorker(error){
  workerFailure=error instanceof Error?error:new Error(String(error||'Browser solver could not start.'));
  for(const p of pending.values())p.reject(workerFailure);
  pending.clear();
}
try{
  worker=new Worker(moduleUrl('solver-worker.js'));
  worker.onmessage=({data})=>{
    const request=pending.get(data.id);
    if(!request)return;
    pending.delete(data.id);
    data.error?request.reject(new Error(data.error)):request.resolve(data.result);
  };
  worker.onerror=error=>failWorker(error.message||'Browser solver could not start.');
  worker.postMessage({kind:'warmup'});
}catch(error){failWorker(error);}
const catalogPromise=import(moduleUrl('solver-catalog.js')).catch(()=>null).then(async snapshot=>{
  const usable=snapshot?.catalog?.schemaVersion===1&&Array.isArray(snapshot.catalog.templates)&&snapshot.catalog.templates.length;
  const result=await workerCall('catalog',usable?{bundleSha256:snapshot.bundleSha256}:undefined);
  return result?.snapshotVerified&&usable?snapshot.catalog:result;
});
catalogPromise.catch(()=>{});
const editorModules=Promise.all([
  import(moduleUrl('editor.js')),import(moduleUrl('visuals.js')),import(moduleUrl('record-tabs.js')),
  import(moduleUrl('record-compare.js')),import(moduleUrl('compare-curves.js')),
  import(moduleUrl('topology-diagram-data.js')),import(moduleUrl('topology-diagram.js'))
]);
// Observe an early failure until initialize installs its normal error handler.
editorModules.catch(()=>{});
const [
  {normalizeUnitSettings,applyUnitPreset,changeUnitSetting,changeUnitScope,presetName,unitPreview},
  {cleanDriverArrangement},{createThemeSettings},{createWebMenu},{createDesktopFileActions},
  {cleanHornrespDriverData,driverXmax,driverXmech},{createWebContextMenu},
  {parseLocalDriver,SUPPORTED_DRIVER_EXTENSIONS},{duplicateRecordSnapshot},
  {createWorkshopRecords,WORKSHOP_STARTER_NAMES},{rewCurves,sendRewGraph},
  {showRewRoomGain},{validateRoomProfile:validateProfile,roomResponseView},
  {curveFiles,allResponseCsv,allResponseFiles,zipResponseFiles},
  {cleanDriveLimit,limitingDrive,showXmaxDrive},{cleanDriveInput},{updatePowerComparison},
  {updateGroupDelay},{updateMaximumSpl},{maximumOutputView,DEFAULT_VOLTAGE_LIMIT},
  {createSpecSummaryDialog},{beginDraftSession,listDraftSnapshots,saveDraftSnapshot,saveClosedRecordDraft,consumeRecoveredDrafts},
  {AUTOSAVE_KEY,normalizeAutosavePreference,autosaveDropdownValue,autosavePreferenceFromDropdown,normalizeLibraryLink,recordLibraryLink,createLocalRecordCopy,updateLinkedLocalRecord,runAutosaveCycle,autosaveStatusMessage},
  {enableDesktopWheel},{cleanSignal,showSignal},{showGraphAxes,DEFAULT_FREQUENCY_BAND},{createShortcutSettings}
]=await Promise.all([
  import(moduleUrl('unit-preferences.js')),import(moduleUrl('driver-arrangement.js')),
  import(moduleUrl('web-theme.js')),import(moduleUrl('web-menu.js')),import(moduleUrl('desktop-file-actions.js')),
  import(moduleUrl('hornresp-driver-file.js')),import(moduleUrl('web-context-menu.js')),
  import(moduleUrl('local-driver-import.js')),import(moduleUrl('record-tabs.js')),
  import(moduleUrl('workshop-starter.js')),import(moduleUrl('web-rew.js')),
  import(moduleUrl('rew-room-gain.js')),import(moduleUrl('room-response.js')),
  import(moduleUrl('response-export.js')),import(moduleUrl('xmax-drive.js')),
  import(moduleUrl('amp-power.js')),import(moduleUrl('power-comparison.js')),
  import(moduleUrl('group-delay.js')),import(moduleUrl('maximum-spl.js')),import(moduleUrl('maximum-output.js')),
  import(moduleUrl('spec-summary.js')),import(moduleUrl('draft-recovery.js')),import(moduleUrl('record-library.js')),
  import(moduleUrl('desktop-wheel.js')),import(moduleUrl('signal.js')),import(moduleUrl('web-axes.js')),import(moduleUrl('web-shortcuts.js'))
]);
let maximumOutputOptions={enabled:false,voltageEnabled:true,voltageLimit:DEFAULT_VOLTAGE_LIMIT,portCompressionEnabled:false,portCompressionMargin:0};
const $ = (id) => document.getElementById(id);
const unitsKey = 'hornresp.preview.units.v1';
const unitSettingsKey='hornresp.preview.units.v2';
const graphVisibilityKey="hornresp.preview.visible-graphs.v1";
const rememberGraphVisibilityKey="hornresp.preview.remember-graphs.v1";
const modelViewKey = 'hornresp.preview.system-view.v1';
const modelAutoFitKey = 'hornresp.preview.experimental-auto-fit.v1';
const layoutPriorityKey = 'hornresp.preview.layout-priority.v1';
let editor, plots, renderSchematic, getTopologyDiagram, getClassicTopologyDiagram, renderTopologyDiagram, displayedTopology, catalog, current, timer;
let requested, calculating = false, stateRevision = 0, initializing=true;
let roomGain=null, fileActions, webMenu, loadingRecord=false, newPending=false, recordTabUI;
let compareUI,buildComparisonResult,compareVersion=0,inlineCompareTimer;
const inlineCompare={id:'tab-strip-compare',enabled:false,initialized:false,selectedIds:[],hasPlot:false};
const inFlightRecordSolves=new WeakMap();
const tabs=[];
let activeTabId=null, tabSerial=0, persistTimer, pickerTabId=null;
const sessionKey='hornresp.preview.open-records.v1';
const maxTabs=20;
const maxImportBytes=10_000_000;
const starterName=WORKSHOP_STARTER_NAMES[0];
let refreshVersion='', polling=false, pickerAction='';
const themeKey='hornresp.preview.theme.v1';
const axesKey='hornresp.preview.axes.v1';
const draftKey='hornresp.preview.resume-after-update.v3';
let draftSession;
try{draftSession=beginDraftSession(sessionStorage);}catch{draftSession=beginDraftSession(null);}
let supersededDraftId=null,lastDraftPersistOk=true,draftWarningShown=false;
const saveLocal = (name, value) => { try { localStorage.setItem(name,value); } catch {} };
const getLocal = (name) => { try { return localStorage.getItem(name); } catch { return null; } };
let autosavePreference=normalizeAutosavePreference(),autosaveTimer=null,saveAsTabId=null;
try{autosavePreference=normalizeAutosavePreference(JSON.parse(getLocal(AUTOSAVE_KEY)||"null"));}catch{}
function refreshAutosaveControls({persist=true}={}){
  $("autosave-interval").value=autosaveDropdownValue(autosavePreference);
  if(persist)saveLocal(AUTOSAVE_KEY,JSON.stringify(autosavePreference));
  clearInterval(autosaveTimer);autosaveTimer=null;
  if(autosavePreference.enabled)autosaveTimer=setInterval(runAutosave,autosavePreference.seconds*1000);
}
function saveLinkedTab(tab){
  const name=tab.name.trim()||tab.libraryLink?.name||tab.defaultName||"Untitled record";
  const saved=updateLinkedLocalRecord(localStorage,tab.libraryLink,{state:tab.record,name,meta:{...recordMeta(tab),roomGain:tab.roomGain}});
  tab.libraryLink=recordLibraryLink(saved);tab.dirty=false;delete tab.autosaveBlocked;
  return saved;
}
function finishLibrarySave(){
  renderRecordTabs();persistRecords();
}
function runAutosave(){
  if(!fileActions||document.querySelector("dialog[open]"))return;
  const result=runAutosaveCycle(tabs,autosavePreference,saveLinkedTab,visibleTabName);
  if(result.saved.length)finishLibrarySave();
  else if(result.failures.length)persistRecords();
  const message=autosaveStatusMessage(result);
  if(message)status(message.text,message.error);
}
function manualSave(){
  ensureCurrent();
  const tab=activeTab();
  if(!tab.libraryLink){openSaveAs({initialSave:true});return;}
  checkpointTab();
  const saved=saveLinkedTab(tab);
  finishLibrarySave();status("Saved "+saved.name+" to the local record library.");
}
function openSaveAs({destination="library",initialSave=false}={}){
  ensureCurrent();
  const tab=activeTab();saveAsTabId=tab.id;
  const dlg=$("web-save-as"),name=$("save-as-name");
  $("save-as-title").textContent=initialSave?"Save record":"Save As";
  $("save-as-description").textContent=initialSave?"Create the first saved copy of this record in your browser's local record library.":"Create a separate copy of this record. The original is not overwritten.";
  name.value=(!initialSave&&tab.libraryLink?visibleTabName(tab).slice(0,113)+" copy":visibleTabName(tab)).slice(0,120);
  $("save-as-notes").value=tab.comments||"";
  $("save-as-destination").hidden=initialSave;
  document.querySelector('#web-save-as input[name="save-destination"][value="'+(initialSave?"library":destination)+'"]').checked=true;
  $("save-as-submit").textContent=initialSave?"Save record":"Save copy";
  $("save-as-error").textContent="";
  dlg.showModal();name.focus();name.select();
}
$("autosave-interval").addEventListener("change",()=>{
  autosavePreference=autosavePreferenceFromDropdown($("autosave-interval").value,autosavePreference);
  refreshAutosaveControls();
});
window.addEventListener("storage",event=>{
  if(event.key!==AUTOSAVE_KEY)return;
  try{autosavePreference=normalizeAutosavePreference(JSON.parse(event.newValue||"null"));refreshAutosaveControls({persist:false});}catch{}
});
$("save-as-cancel").addEventListener("click",()=>$("web-save-as").close());
$("save-as-form").addEventListener("submit",event=>{
  event.preventDefault();
  const tab=activeTab(),dlg=$("web-save-as");
  if(!tab||tab.id!==saveAsTabId||!current){$("save-as-error").textContent="The active record changed. Reopen Save As.";return;}
  const name=$("save-as-name").value.trim(),comments=$("save-as-notes").value;
  if(!name){$("save-as-error").textContent="Enter a record name.";$("save-as-name").focus();return;}
  const destination=document.querySelector('#web-save-as input[name="save-destination"]:checked')?.value;
  try{
    if(destination==="computer"){
      const filename=download(projectPayload({name,comments}));
      dlg.close();status("Downloaded "+filename+". The local library record is unchanged.");return;
    }
    checkpointTab();
    const saved=createLocalRecordCopy(localStorage,{state:tab.record,name,meta:{name,comments,roomGain:tab.roomGain}});
    tab.name=saved.name;tab.comments=comments;tab.libraryLink=recordLibraryLink(saved);tab.dirty=false;delete tab.autosaveBlocked;
    finishLibrarySave();dlg.close();status("Saved "+saved.name+" as a new local-library record.");
  }catch(error){$("save-as-error").textContent=error.message;}
});
refreshAutosaveControls({persist:false});
let unitSettings=normalizeUnitSettings(getLocal(unitsKey)==="imperial"?"imperial":"metric");
try{const saved=getLocal(unitSettingsKey);if(saved)unitSettings=normalizeUnitSettings(JSON.parse(saved));}catch{}
function updateUnitPresetLabels(){
  const select=$("units"),custom=select.querySelector('option[value="custom"]');
  select.querySelector('option[value="metric"]').textContent="Metric · "+unitPreview("metric");
  select.querySelector('option[value="imperial"]').textContent="Imperial · "+unitPreview("imperial");
  if(custom){
    const profile=presetName(unitSettings.active)==="custom"?unitSettings.active:unitSettings.savedCustom;
    custom.disabled=!profile;
    custom.textContent=profile?"Custom · "+unitPreview(profile):"Custom";
  }
  select.value=presetName(unitSettings.active);
  const panel=$("settings-unit-preset");
  if(panel){
    for(const opt of select.options){const target=panel.querySelector('option[value="'+opt.value+'"]');if(target){target.textContent=opt.textContent;target.disabled=opt.disabled;}}
    panel.value=select.value;
    $("settings-unit-scope").value=unitSettings.scope;
  }
}
function applyUnitsToUI(){
  updateUnitPresetLabels();
  saveLocal(unitSettingsKey,JSON.stringify(unitSettings));
  editor?.setUnits(unitSettings.active);
  updateSchematic();
}
function changeDisplayUnit(nativeUnit,key,label){
  unitSettings=changeUnitSetting(unitSettings,nativeUnit,key,label);
  applyUnitsToUI();
}
function normalizeAxes(a) {
  const out={frequency:{...DEFAULT_FREQUENCY_BAND},vertical:{}};
  const f=a?.frequency;
  if(Number.isFinite(f?.min)&&Number.isFinite(f?.max)&&f.min>=1&&f.max<=40000&&f.min<f.max)
    out.frequency={min:f.min,max:f.max};
  const allowed={power:['dB'],excursion:['mm'],impedance:['Ω'],velocity:['m/s'],'driver-power':['W','%'],'apparent-driver-power':['W'],phase:['°','deg'],'group-delay':['ms'],'maximum-spl':['dB'],'acoustic-impedance':['Pa·s/m³']};
  for(const [panel,units] of Object.entries(allowed))for(const unit of units){
    const r=a?.vertical?.[panel]?.[unit] ?? (panel==="driver-power"&&unit==="W" ? a?.vertical?.power?.W : null);
    if(Number.isFinite(r?.min)&&Number.isFinite(r?.max)&&r.min<r.max&&(['dB','°','deg','ms','Pa·s/m³'].includes(unit)||r.min>=0))
      (out.vertical[panel] ||= {})[unit]={min:r.min,max:r.max};
  }
  return out;
}
let modelView = getLocal(modelViewKey)==='geometry'?'geometry':'topology';
let modelAutoFit = getLocal(modelAutoFitKey)!=='false';
let layoutPriority = getLocal(layoutPriorityKey)==='graphs'?'graphs':'controls';

function applyLayoutPriority(value){
  layoutPriority=value==='graphs'?'graphs':'controls';
  $('workspace').dataset.layoutPriority=layoutPriority;
  saveLocal(layoutPriorityKey,layoutPriority);
}
applyLayoutPriority(layoutPriority);
let rememberGraphVisibility=getLocal(rememberGraphVisibilityKey)==="true";
function readGraphVisibility(){
  if(!rememberGraphVisibility)return null;
  try{const saved=JSON.parse(getLocal(graphVisibilityKey));return Array.isArray(saved)?saved:null;}catch{return null;}
}
function storeGraphVisibility(ids){if(rememberGraphVisibility)saveLocal(graphVisibilityKey,JSON.stringify(ids));}

let graphAxes = normalizeAxes();
try { graphAxes=normalizeAxes(JSON.parse(getLocal(axesKey)||'null')); } catch {}
function applyGraphAxes(next) {
  const previous=graphAxes.frequency;
  graphAxes=normalizeAxes(next);
  saveLocal(axesKey,JSON.stringify(graphAxes));
  plots?.setAxes(graphAxes);
  if(previous.min!==graphAxes.frequency.min||previous.max!==graphAxes.frequency.max) {
    if(activeTab()?.kind==='comparison')runComparison(activeTab());
    else if(current){queueSimulation();if(inlineGraphs())scheduleInlineComparison();}
  }
}
const chooseTemplate = (state) => catalog.templates.find(t => t.id === state?.id);
let footerStatusTimer;
const status = (message, error=false, {persistent=false}={}) => {
  const footer=$('status');
  clearTimeout(footerStatusTimer);
  footer.textContent=message;
  footer.dataset.error=String(error);
  if(message&&!persistent)footerStatusTimer=setTimeout(()=>{
    footer.textContent='';
    delete footer.dataset.error;
  },error?12000:6000);
};
function workerCall(kind, payload) {
  return new Promise((resolve,reject) => {
    if(workerFailure||!worker){reject(workerFailure??new Error('Browser solver could not start.'));return;}
    const id = ++sequence;
    pending.set(id,{resolve,reject});
    try{worker.postMessage({kind,id,payload});}catch(error){pending.delete(id);reject(error);}
  });
}
function cleanState(state) {
  if(!state || typeof state !== 'object' || !chooseTemplate(state)) throw new Error('Unsupported or missing enclosure template.');
  if(state.stockReadOnly===true && typeof state.stockText==='string' && state.stockText.length<=maxImportBytes) {
    if(state.drivers!==undefined||state.signal!=null) throw new Error('Driver arrangements and Signal settings require an editable record.');
    return {id:state.id,values:{},sections:{},stockReadOnly:true,stockText:state.stockText};
  }
  const template=chooseTemplate(state), values={}, sections={};
  const driveInput=cleanDriveInput(state.driveInput);
  const nominalLoadOhms=Number.isFinite(state.nominalLoadOhms)&&state.nominalLoadOhms>=.0001?state.nominalLoadOhms:null;
  if(typeof state.values!=='object' || !state.values || typeof state.sections!=='object' || !state.sections)
    throw new Error('The record is missing its parameters or geometry.');
  for(const p of template.params || []) {
    const v = Object.hasOwn(state.values,p.key) ? state.values[p.key] : (p.nativeValue??p.value);
    if(!["number","string","boolean"].includes(typeof v) || (typeof v==='number' && !Number.isFinite(v)))
      throw new Error('Invalid value for '+p.label+'.');
    if(p.choices && !p.choices.some(o => (typeof o==='object'?o.value:o)===v))
      throw new Error('Invalid selection for '+p.label+'.');
    values[p.key]=v;
  }
  for(const g of template.sections || []) {
    const rows=state.sections[g.group] || g.items;
    if(!Array.isArray(rows) || rows.length>1024) throw new Error('Invalid segment list.');
    sections[g.group]=rows.map(row => {
      if(!row || !['a','b','l'].every(k=>typeof row[k]==='number' && Number.isFinite(row[k]))
          || typeof row.profile!=='string' || (row.param!=null && !Number.isFinite(row.param)))
        throw new Error('The record has invalid segment dimensions.');
      return {a:row.a,b:row.b,l:row.l,profile:row.profile,...(row.param!=null?{param:row.param}:{})};
    });
  }
  const arrangement=cleanDriverArrangement(state.drivers,{
    taps:state.taps ?? template.taps,tapped:template.mode==='tapped',
    segmentCount:(sections[template.sections?.[0]?.group] ?? []).length
  });
  const {taps,drivers}=arrangement;
  if(taps!=null && (!Array.isArray(taps) || taps.length!==2 || !taps.every(Number.isInteger)))
    throw new Error('Invalid tap stations.');
  const driverInputs=state.driverInputs;
  let driverData;
  if(driverInputs && typeof driverInputs==='object'){
    const copyFinite=(x)=>Object.fromEntries(Object.entries(x||{}).filter(([k,v])=>/^[a-z][a-z0-9]*$/i.test(k)&&typeof v==='number'&&Number.isFinite(v)));
    const copyLabels=(x)=>Array.isArray(x)?x.filter(v=>typeof v==='string').map(v=>v.slice(0,200)).slice(0,30):[];
    driverData={provided:copyFinite(driverInputs.provided),inferred:copyFinite(driverInputs.inferred),
      missing:copyLabels(driverInputs.missing),errors:copyLabels(driverInputs.errors),
      ...([1000,10000].includes(driverInputs.leFrequencyHz)?{leFrequencyHz:driverInputs.leFrequencyHz}:{})};
  }
  const signal=cleanSignal(state.signal,drivers?.rows.length??1);
  const hornrespDriver=cleanHornrespDriverData(state.hornrespDriver);
  const driveLimit=cleanDriveLimit(state.driveLimit,drivers?.rows.length??1);
  return {id:template.id,values,sections,...(driveLimit?{driveLimit}:{}),...(signal?{signal}:{}),...(nominalLoadOhms!==null?{nominalLoadOhms}:{}),...(driveInput?{driveInput}:{}),...(taps?{taps:[...taps]}:{}),...(drivers?{drivers}:{}),...(driverData?{driverInputs:driverData}:{}),...(hornrespDriver?{hornrespDriver}:{})};
}
const openSpecSummary=createSpecSummaryDialog({
  snapshot:()=>({
    record:current,template:chooseTemplate(current),prefs:unitSettings.active,
    name:visibleTabName(activeTab()),notes:activeTab()?.comments,
    modelNotes:modelView==='geometry'
      ?[...$('schematic').querySelectorAll('.hr-schematic-model-note,.hr-schematic-fit-warning')].map(n=>n.textContent)
      :[...$('schematic-topology').querySelectorAll('.hr-topology-description,.hr-topology-note')].map(n=>n.textContent),
    estimatedDimensions:modelView==='geometry'?[...$('schematic').querySelectorAll('.hr-schematic-measure')].filter(n=>n.querySelector('dt')?.textContent.includes('(est.)')).map(n=>[n.querySelector('dt').textContent,n.querySelector('dd').textContent]):[]
  }),
  diagramSource:()=>document.querySelector(modelView==='topology'?'#schematic-topology svg':'#schematic svg')
});
$('spec-summary-button').addEventListener('click',openSpecSummary);
function updateSchematic() {
  if(!current || current.stockReadOnly || !renderSchematic) return;
  const template=chooseTemplate(current);
  const data=modelView==='topology'?getClassicTopologyDiagram(template,current):getTopologyDiagram(template,current);
  const showTopology=modelView==='topology'&&!!data;
  $('model-topology').disabled=!data;
  $('model-topology').setAttribute('aria-pressed',String(showTopology));
  $('model-geometry').setAttribute('aria-pressed',String(!showTopology));
  $('model-auto-fit').hidden=showTopology||template.id!=='bp6s';
  $('model-auto-fit').setAttribute('aria-pressed',String(modelAutoFit));
  $('schematic').hidden=showTopology;
  const reference=$('schematic-topology');
  reference.hidden=!showTopology;
  if(showTopology){
    if(data!==displayedTopology){
      reference.replaceChildren(renderTopologyDiagram(data,{classic:true}));
      displayedTopology=data;

    }
  }else{
    renderSchematic($('schematic'),current,template,unitSettings.active,{autoLayout:modelAutoFit});

  }
}
function syncMenu() {
  const availability=fileActions?.availability?.()||{};
  webMenu?.update({...availability,hasRecord:!!current,hasEditableRecord:!!current&&!current.stockReadOnly,dark:document.documentElement.dataset.theme==='dark'});
}
const activeTab=()=>tabs.find(t=>t.id===activeTabId);
const recordMeta=(value={})=>({
  name:typeof value?.name==="string"?value.name.slice(0,120):"",
  comments:typeof value?.comments==="string"?value.comments.slice(0,8000):""
});
const visibleTabName=t=>t?.name.trim()||t?.defaultName||"Untitled record";
function renderRecordTabs(){
  recordTabUI?.render({tabs:tabs.map(({id,name,comments,dirty,defaultName,kind})=>({id,name,comments,dirty,defaultName,kind})),activeId:activeTabId,
    compareEnabled:inlineCompare.enabled,compareIds:inlineCompare.selectedIds});
}
function persistRecords({closing=false}={}) {
  if(persistTimer) clearTimeout(persistTimer);
  const records=tabs.map(({id,record,roomGain,name,comments,dirty,defaultName,scrollTop,kind,selectedIds,libraryLink,autosaveBlocked})=>
    kind==='comparison'?{id,kind,name,defaultName,selectedIds}:
      {id,record,roomGain,name,comments,dirty,defaultName,scrollTop,libraryLink,autosaveBlocked});
  let sessionSaved=false;
  try{
    sessionStorage.setItem(sessionKey,JSON.stringify({records,activeId:activeTabId,tabComparison:{enabled:inlineCompare.enabled,initialized:inlineCompare.initialized,selectedIds:inlineCompare.selectedIds}}));
    sessionSaved=true;
  }catch{}
  try{lastDraftPersistOk=saveDraftSnapshot(localStorage,draftSession.id,records,{closed:closing,previousId:supersededDraftId});}
  catch{lastDraftPersistOk=false;}
  if(lastDraftPersistOk){supersededDraftId=null;draftWarningShown=false;}
  else if(records.some(r=>r.dirty)&&!draftWarningShown&&!closing){
    draftWarningShown=true;status("Browser draft recovery storage is unavailable or full. Use File → Save As to preserve your work.",true);
  }
  return sessionSaved;
}
function openDraftRecovery(){
  const dlg=$("web-recover-drafts"),select=$("recover-draft-session"),list=$("recover-draft-records"),recover=$("recover-draft-submit"),error=$("recover-draft-error");
  let snapshots=[];
  error.textContent="";
  try{snapshots=listDraftSnapshots(localStorage,{currentId:draftSession.id});}
  catch(cause){error.textContent=cause.message;}
  select.replaceChildren(...snapshots.map(snapshot=>{
    const option=document.createElement("option");option.value=snapshot.id;
    const date=new Date(snapshot.updated).toLocaleString();
    option.textContent=snapshot.kind==="closed-record"
      ?date+" · Closed record · "+snapshot.records[0].name
      :date+" · "+(snapshot.closed?"Closed browser session":"Recent snapshot")+" · "+snapshot.records.length+" unsaved "+(snapshot.records.length===1?"record":"records");
    return option;
  }));
  if(snapshots.length)select.selectedIndex=0;
  const stateFor=id=>snapshots.find(snapshot=>snapshot.id===id);
  function paint(){
    const snapshot=stateFor(select.value);list.replaceChildren();
    if(!snapshot){const p=document.createElement("p");p.textContent="No recent closed records or recoverable browser-session drafts.";list.append(p);recover.disabled=true;return;}
    for(const item of snapshot.records){
      const label=document.createElement("label");label.className="hr-recover-record";
      const checkbox=document.createElement("input");checkbox.type="checkbox";checkbox.value=item.id;checkbox.checked=true;
      const text=document.createElement("span");text.textContent=item.name+" · "+item.record.id;
      label.append(checkbox,text);list.append(label);
      checkbox.addEventListener("change",()=>{recover.disabled=!list.querySelector("input:checked");});
    }
    recover.disabled=false;
  }
  select.onchange=paint;
  recover.onclick=()=>{
    const snapshot=stateFor(select.value),selected=new Set([...list.querySelectorAll("input:checked")].map(input=>input.value));
    if(!snapshot||!selected.size)return;
    const chosen=snapshot.records.filter(item=>selected.has(item.id));
    error.textContent="";
    try{
      if(tabs.length+chosen.length>maxTabs)throw new Error("Close some current records or select fewer drafts; the editor supports "+maxTabs+" open tabs.");
      // Validate all chosen designs before opening any, so a bad old record
      // cannot cause a partial restore or replace an existing open design.
      const cleaned=chosen.map(item=>({item,record:cleanState(item.record),gain:validateProfile(item.roomGain)}));
      for(const {item,record,gain} of cleaned){
        const root=(item.name||record.id).slice(0,105)+" (recovered)";
        let name=root;
        for(let n=2;tabs.some(t=>visibleTabName(t)===name);n++)name=root+" "+n;
        addRecordTab(record,{name,defaultName:name,comments:item.comments||"",roomGain:gain,dirty:true,libraryLink:null});
      }
      const kept=persistRecords()&&lastDraftPersistOk;
      if(kept&&snapshot.closed)consumeRecoveredDrafts(localStorage,snapshot,selected);
      dlg.close();status("Opened "+chosen.length+" recovered "+(chosen.length===1?"draft":"drafts")+". Existing records and the library were not changed.");
    }catch(cause){error.textContent=cause.message;}
  };
  paint();dlg.showModal();
}
function schedulePersist(){
  if(persistTimer) clearTimeout(persistTimer);
  persistTimer=setTimeout(persistRecords,220);
}
function editorScroller(){
  const target=$('editor');
  return getComputedStyle(target).overflowY==='auto'?target:target.closest('.editor-pane');
}
function checkpointTab(){
  const t=activeTab();
  if(!t || !current || t.kind==='comparison') return;
  t.record=current;t.roomGain=roomGain;t.history=fileActions?.captureHistory();
  t.scrollTop=editorScroller()?.scrollTop||0;
}
function ensureTabSpace(){
  if(tabs.length>=maxTabs) throw new Error("There are 20 open tabs. Close a tab before opening another.");
}
function nextTab(state,{name='',comments='',roomGain:gain=null,dirty=false,defaultName,libraryLink}={}){
  ensureTabSpace();
  const model=chooseTemplate(state);
  if(!model) throw new Error("Unsupported or missing enclosure template.");
  const first=defaultName||model.label||"Untitled record";
  let label=first;
  for(let n=2;tabs.some(t=>visibleTabName(t)===label);n++) label=first+" ("+n+")";
  return {id:"record-"+(++tabSerial),record:state,roomGain:gain,...recordMeta({name,comments}),
    dirty,defaultName:label,scrollTop:0,libraryLink:normalizeLibraryLink(libraryLink)};
}
function addRecordTab(state, options={}){
  const tab=nextTab(cleanState(state),options);
  tabs.push(tab);
  selectRecordTab(tab.id);
  return tab;
}
function duplicateRecordTab(id=activeTabId){
  ensureTabSpace();
  checkpointTab();
  const source=tabs.find(t=>t.id===id);
  const {record,options}=duplicateRecordSnapshot(source,tabs.map(visibleTabName));
  const copy=nextTab(cleanState(record),options);
  tabs.splice(tabs.indexOf(source)+1,0,copy);
  selectRecordTab(copy.id);
  status('Duplicated '+visibleTabName(source)+'.');
  return copy;
}
const normalTabs=()=>tabs.filter(t=>t.kind!=='comparison');
function selectionFor(ids){
  const live=new Set(normalTabs().map(t=>t.id));
  return [...new Set(Array.isArray(ids)?ids:[])].filter(id=>live.has(id));
}
function inlineGraphs(){return inlineCompare.enabled && !!activeTab() && activeTab().kind!=='comparison';}
function scheduleInlineComparison(delay=0){
  clearTimeout(inlineCompareTimer);
  if(!inlineGraphs())return;
  // Invalidate running graph work immediately, not when the replacement timer fires.
  ++compareVersion;
  if(delay)inlineCompareTimer=setTimeout(()=>runComparison(inlineCompare),delay);
  else runComparison(inlineCompare);
}
function setInlineCompare(enabled){
  if(enabled===inlineCompare.enabled)return;
  if(enabled&&!normalTabs().length){status('Open a record to compare.');return;}
  const tab=activeTab();
  if(enabled&&!inlineCompare.initialized){
    inlineCompare.initialized=true;
    inlineCompare.selectedIds=[(tab?.kind==='comparison'?normalTabs()[0]:tab)?.id].filter(Boolean);
  }
  inlineCompare.enabled=enabled;inlineCompare.hasPlot=false;
  renderRecordTabs();schedulePersist();
  // Old saved compare tabs remain independent views. An active normal tab's
  // editor, file history and scroll never change when Compare is toggled.
  if(!tab||tab.kind==='comparison')return;
  if(enabled){scheduleInlineComparison();}
  else {
    ++compareVersion;clearTimeout(inlineCompareTimer);
    if(tab.cached?.key===bandKey()){stopWaiting();showResult(tab.cached.result);}
    else {plots.render(null,'Calculating this record…');queueSimulation();}
  }
}
function selectInlineRecord(id,include){
  if(!inlineCompare.enabled || !normalTabs().some(t=>t.id===id))return;
  inlineCompare.selectedIds=selectionFor(include?[...inlineCompare.selectedIds,id]:inlineCompare.selectedIds.filter(value=>value!==id));
  renderRecordTabs();schedulePersist();scheduleInlineComparison();
}
function changeComparison(ids){
  const tab=activeTab();
  if(tab?.kind!=='comparison')return;
  tab.selectedIds=selectionFor(ids);schedulePersist();
  runComparison(tab);
}
function updateComparePanel(tab,message='',error=false){
  compareUI?.render({
    records:normalTabs().map(t=>({id:t.id,name:visibleTabName(t),colorIndex:tab.selectedIds.indexOf(t.id)})),
    selectedIds:tab.selectedIds,status:message,error
  });
}
function rememberResult(tab,result,key){
  tab.cached={key,result,at:Date.now()};
  // At most four record responses are cached. A comparison itself is not saved as a record.
  normalTabs().filter(t=>t.cached).sort((a,b)=>b.cached.at-a.cached.at).slice(4).forEach(t=>{t.cached=null;});
}
// The regular editor, legacy comparisons and tab-strip compare share the same
// worker request when the band and record generation have not changed.
async function solveRecord(tab,key,band){
  if(tab.cached?.key===key)return tab.cached.result;
  const generation=tab.generation||0, requestKey=JSON.stringify([key,generation]);
  let requests=inFlightRecordSolves.get(tab);
  if(!requests){requests=new Map();inFlightRecordSolves.set(tab,requests);}
  if(requests.has(requestKey))return requests.get(requestKey);
  const record=tab.record;
  const promise=(async()=>{
    if(record.driverInputs?.missing?.length||record.driverInputs?.errors?.length)
      throw new Error('Check its driver parameters.');
    const result=await workerCall('solve',{...record,displayBand:band});
    if(result?.error)throw new Error(result.error);
    if(!Array.isArray(result?.freq)||!result.freq.length||!result.charts)
      throw new Error('No response was returned.');
    updatePowerComparison(tab.record,result);
    updateGroupDelay(result);
    updateMaximumSpl(tab.record,result);
    const xmax=driverXmax(record);if(xmax!==undefined)result.xmaxMm=xmax;
    const xmech=driverXmech(record);if(xmech!==undefined)result.xmechMm=xmech;
    if(record.driveLimit&&record.driveLimit.rangeEnabled!==false)result.driveLimit={min:record.driveLimit.min,max:record.driveLimit.max};
    if(tabs.includes(tab)&&(tab.generation||0)===generation&&key===bandKey())rememberResult(tab,result,key);
    return result;
  })();
  requests.set(requestKey,promise);
  try{return await promise;}finally{if(requests.get(requestKey)===promise)requests.delete(requestKey);}
}
async function runComparison(tab){
  const version=++compareVersion, key=bandKey(), band=graphAxes.frequency.min===null?null:{...graphAxes.frequency};
  const inline=tab===inlineCompare;
  const valid=()=>version===compareVersion&&(inline?inlineGraphs():activeTabId===tab.id);
  const update=(message,error=false)=>{if(!inline)updateComparePanel(tab,message,error);};
  const minimum=inline?1:2;
  tab.selectedIds=selectionFor(tab.selectedIds);
  const selected=tab.selectedIds.map(id=>tabs.find(t=>t.id===id));
  $('welcome').hidden=true;$('warnings').hidden=true;
  if(selected.length<minimum){
    const message=inline?'Check a record tab to show its curves.':
      normalTabs().length<2?'Open another record to compare.':'Select at least two records to compare.';
    if(inline)inlineCompare.hasPlot=false;
    showCalculating(false);update(message);plots.render(null,message);status(message);
    return;
  }
  const results=[],failures=[];
  const signature=JSON.stringify([key,maximumOutputOptions,selected.map(t=>[t.id,t.generation||0,visibleTabName(t)])]);
  if(tab.comparisonResult?.signature===signature){
    const {out,count,singleLabel}=tab.comparisonResult;
    showComparison(tab,out,count,[],singleLabel);
    return;
  }
  update('Preparing '+selected.length+' records…');
  const keepPlot=inline&&inlineCompare.hasPlot;
  if(!keepPlot)plots.render(null,'Calculating the selected records…');
  showCalculating(true);status(keepPlot?'Updating comparison…':'Calculating comparison…',false,{persistent:true});
  try{
    for(const [i,t] of selected.entries()){
      if(!valid())return;
      const label=visibleTabName(t);
      try{
        const result=await solveRecord(t,key,band);
        if(!valid())return;
        results.push({id:tab.id+':'+t.id,name:label,result:roomResponseView(maximumOutputView(result,maximumOutputOptions,t.record),t.roomGain),colorIndex:i});
      }catch(e){failures.push(label+': '+(e.message||'Calculation failed.'));}
    }
    if(!valid())return;
    if(results.length<minimum)throw new Error(failures.join(' ')||'The selection needs a valid response.');
    // With one pick, show the unmodified, native solver curves (including
    // visibility defaults). A multi-pick comparison still names every trace.
    const singleLabel=inline&&selected.length===1?results[0].name:null;
    const out=singleLabel?results[0].result:buildComparisonResult(results);
    if(!out?.freq?.length) throw new Error('The selected records have no frequency samples in this range.');
    if(!failures.length){
      for(const other of [...tabs,inlineCompare]) if(other!==tab)other.comparisonResult=null;
      tab.comparisonResult={signature,out,count:results.length,singleLabel};
    }
    showComparison(tab,out,results.length,failures,singleLabel);
  }catch(e){
    if(!valid())return;
    if(inline)inlineCompare.hasPlot=false;
    plots.render(null,'Change the selected records or graph frequency range.');
    const message=e.message||'Comparison unavailable.';
    update(message,true);status(inline?message:'Comparison needs attention.',true);
  }finally{if(valid())showCalculating(false);}
}
function showComparison(tab,out,count,failures=[],singleLabel=null){
  const inline=tab===inlineCompare;
  if(inline)inlineCompare.hasPlot=true;
  plots.render(out);
  if(!inline)updateComparePanel(tab,failures.length?failures.join(' '):'Comparing '+count+' records.',!!failures.length);
  $('warnings').textContent=[...(out.warnings||[]),...(inline?failures:[])].join(' ');
  $('warnings').hidden=!$('warnings').textContent;
  const summary=singleLabel?'Showing '+singleLabel:'Comparing '+count+(count===1?' valid record':' records');
  showCalculating(false);status(summary+(maximumOutputOptions.enabled?' · Maximum output mode':'')+' · '+out.freq.length+' frequencies');
}
function selectRecordTab(id){
  const tab=tabs.find(t=>t.id===id);
  if(!tab||activeTabId===id) return;
  checkpointTab();
  ++compareVersion;clearTimeout(inlineCompareTimer);
  activeTabId=id;
  if(tab.kind==='comparison'){
    inlineCompare.hasPlot=false;stopWaiting();current=null;roomGain=null;
    $('workspace').hidden=false;$('record-compare').hidden=false;
    plots?.setModelVisible(false);$('parameter-pane').hidden=true;$('inspector-tabs').hidden=true;$('inspector-topology-caption').hidden=true;
    $('clear-room-gain').hidden=true;fileActions?.resetHistory(null);
    renderRecordTabs();syncMenu();schedulePersist();runComparison(tab);
    return;
  }
  $('record-compare').hidden=true;
  roomGain=tab.roomGain;
  // Never leave the previous record's curves/model under the newly selected tab.
  if(!inlineGraphs()&&(!tab.cached||tab.cached.key!==bandKey())) plots.render(null,'Calculating this record…');
  $('schematic').replaceChildren();
  activate(tab.record,{restore:tab.history});
  $('clear-room-gain').hidden=!roomGain;
  const pane=editorScroller();
  if(pane) pane.scrollTop=tab.scrollTop||0;
  renderRecordTabs();schedulePersist();scheduleInlineComparison();
}
function closeRecordTab(id){
  const i=tabs.findIndex(t=>t.id===id);
  if(i<0) return;
  const tab=tabs[i];
  let archived=false;
  if(tab.dirty&&tab.kind!=="comparison"){
    if(tab.id===activeTabId)checkpointTab();
    try{archived=saveClosedRecordDraft(localStorage,tab);}catch{}
    if(!archived){
      status('Could not retain "'+visibleTabName(tab)+'" as a draft. The tab is still open; use File → Save As to preserve it.',true);
      return;
    }
  }
  tabs.splice(i,1);
  inlineCompare.selectedIds=selectionFor(inlineCompare.selectedIds);
  for(const t of tabs) if(t.kind==='comparison')t.selectedIds=selectionFor(t.selectedIds);
  if(id===activeTabId){
    ++compareVersion;
    activeTabId=null;current=null;roomGain=null;
    const next=tabs[Math.min(i,tabs.length-1)];
    if(next)selectRecordTab(next.id);
    else {
      stopWaiting();clearTimeout(inlineCompareTimer);inlineCompare.enabled=false;inlineCompare.hasPlot=false;plots.render(null);$('workspace').hidden=true;
      $('clear-room-gain').hidden=true;fileActions?.resetHistory(null);
      syncMenu();status('No record open. Use + to create one, or File → Open.');
    }
  }else if(activeTab()?.kind==='comparison')runComparison(activeTab());
  else scheduleInlineComparison();
  renderRecordTabs();persistRecords();
  if(archived)status('Closed '+visibleTabName(tab)+'. Unsaved changes are available in File → Recover Drafts.');
}
function editRecordInfo(id,patch){
  const tab=tabs.find(t=>t.id===id);
  if(!tab || tab.kind==='comparison') return;
  const meta=recordMeta({...tab,...patch});
  if(meta.name===tab.name&&meta.comments===tab.comments)return;
  const renamed=meta.name!==tab.name;
  Object.assign(tab,meta,{dirty:true});renderRecordTabs();schedulePersist();
  if(renamed&&inlineCompare.selectedIds.includes(id))scheduleInlineComparison(120);
}
const bandKey=()=>JSON.stringify(graphAxes.frequency);
function stopWaiting(){
  stateRevision++;
  if(timer) clearTimeout(timer);
  requested=null;
  showCalculating(false);
}
function showResult(result){
  const impedance=(result.charts.impedance||[]).find(trace=>trace.id==='impedance');
  const minimum=(impedance?.values||[]).reduce((min,v)=>Number.isFinite(v)&&v>0?Math.min(min,v):min,Infinity);
  if(!current?.stockReadOnly)editor?.setImpedanceMinimum(minimum);
  if(inlineGraphs())return;
  const shown=roomResponseView(maximumOutputView(result,maximumOutputOptions,current),roomGain);
  plots.render(shown);
  $('welcome').hidden=true;
  const warnings=[...(shown.warnings||[])];
  if(current?.stockReadOnly) warnings.unshift('Stock Hornresp record is open for calculation only; this layout is not editable in the wizard.');
  $('warnings').textContent=warnings.join(' ');
  $('warnings').hidden=!$('warnings').textContent;
  status('Ready'+(roomGain&&roomGain.enabled!==false?' · In room':'')+(maximumOutputOptions.enabled?' · Maximum output mode':'')+' · '+result.freq.length+' frequencies');
}
function changeMaximumOutput(options){
  maximumOutputOptions={...options};
  plots?.setMaximumOutputOptions(maximumOutputOptions);
  editor?.setMaximumOutputOptions();
  const tab=activeTab();
  if(!tab)return;
  if(tab.kind==='comparison'){runComparison(tab);return;}
  if(inlineGraphs()){scheduleInlineComparison(0);return;}
  if(tab.cached?.key===bandKey())showResult(tab.cached.result);
  else queueSimulation();
}
function changed(state,{estimateOnly=false}={}) {
  const next=structuredClone(state);
  const template=chooseTemplate(next);
  if(!template) return;
  if(estimateOnly){
    current=next;
    const tab=activeTab();
    if(tab){
      tab.record=current;tab.dirty=true;
      // A nominal load override only changes the reference. Use the existing
      // response without running the Python solver again when it is available.
      if(tab.cached?.key===bandKey()){
        updatePowerComparison(current,tab.cached.result);
        tab.generation=(tab.generation||0)+1;
        showResult(tab.cached.result);
        if(inlineGraphs())scheduleInlineComparison(100);
      }
    }
    fileActions?.noteState(current);
    renderRecordTabs();schedulePersist();
    return;
  }
  const created=newPending && !loadingRecord;
  if(created){
    newPending=false;
    checkpointTab();
    const tab=nextTab(next,{dirty:true});
    tabs.push(tab);++compareVersion;activeTabId=tab.id;roomGain=null;
    $('record-compare').hidden=true;
    $('clear-room-gain').hidden=true;
    if(!inlineGraphs())plots.render(null,'Calculating this record…');
  }
  current=next;
  const tab=activeTab();
  if(tab){
    tab.record=current;
    if(!loadingRecord){tab.dirty=true;tab.cached=null;tab.generation=(tab.generation||0)+1;}
  }
  if(created)fileActions?.restoreHistory(null);
  else if(!loadingRecord)fileActions?.noteState(current);
  syncMenu();
  $('workspace').hidden=false;
  plots?.setModelVisible(!current.stockReadOnly);
  $('parameter-pane').hidden=!!current.stockReadOnly;
  $('inspector-tabs').hidden=!!current.stockReadOnly;
  $('inspector-topology-caption').hidden=!!current.stockReadOnly;
  updateSchematic();
  if(loadingRecord && tab?.cached?.key===bandKey()){
    stopWaiting();showResult(tab.cached.result);
  }else queueSimulation();
  renderRecordTabs();schedulePersist();
  if(created)scheduleInlineComparison();
}
function showCalculating(active) {
  $('calculation-indicator').dataset.active=String(active);
}
function queueSimulation() {
  if (!current) return;
  const inline=inlineGraphs(),tab=activeTab();
  if(inline&&inlineCompare.selectedIds.includes(tab?.id))scheduleInlineComparison(170);
  if(timer) clearTimeout(timer);
  const revision=++stateRevision;
  const missing=current.driverInputs?.missing || [];
  const errors=current.driverInputs?.errors || [];
  if(missing.length || errors.length) {
    requested=null;
    if(!current.stockReadOnly)editor?.setImpedanceMinimum(null);
    if(inline)return;
    showCalculating(false);
    $('welcome').hidden=false;
    $('welcome').dataset.error='true';
    $('welcome').textContent=errors.length ? errors[0] : 'More driver values needed: '+missing.join(', ')+'.';
    $('warnings').hidden=true;
    plots.render(null,'Response paused until the driver inputs can be solved.');
    status('Check the driver table.',true);
    return;
  }
  requested={tab,revision,key:bandKey(),band:graphAxes.frequency.min===null?null:{...graphAxes.frequency}};
  if(!inline){showCalculating(true);status('Calculating…',false,{persistent:true});}
  timer=setTimeout(runLatest,initializing?0:175);
}
async function runLatest() {
  if(calculating || !requested) return;
  const request=requested;
  requested=null;
  calculating=true;
  try {
    if(!request.tab)return;
    const result=await solveRecord(request.tab,request.key,request.band);
    if(request.revision!==stateRevision||activeTab()!==request.tab)return;
    showResult(result);
  } catch (error) {
    if (request.revision!==stateRevision) return;
    if(!current?.stockReadOnly)editor?.setImpedanceMinimum(null);
    if(inlineGraphs())return;
    $('welcome').hidden=false;
    $('welcome').textContent=String(error.message || error);
    $('welcome').dataset.error='true';
    $('warnings').hidden=true;
    plots.render(null);
    status('Check enclosure settings.',true);
  } finally {
    calculating=false;
    if(requested) runLatest();
    else if(activeTab()?.kind!=='comparison'&&!inlineGraphs())showCalculating(false);
  }
}
function setTheme(value,{persist=true}={}) {
  const theme = value==='light'?'light':'dark';
  document.documentElement.dataset.theme=theme;
  if(persist)saveLocal(themeKey,theme);
  themeSettings?.apply();
  syncMenu();
  if($('settings-appearance'))$('settings-appearance').value=theme;
  return {theme};
}
function activate(state,{restore,edit=false}={}) {
  const next=cleanState(state);
  loadingRecord=true;
  try{
    if(next.stockReadOnly)changed(next);
    else editor.load(next);
  }finally{loadingRecord=false;}
  if(edit){
    const t=activeTab();
    if(t){t.dirty=true;t.cached=null;t.generation=(t.generation||0)+1;}
    renderRecordTabs();schedulePersist();
  }else fileActions?.restoreHistory(restore);
  syncMenu();
}
const exchange = async(kind,payload) => {
  const result=await workerCall('exchange',{kind,payload});
  if(!result?.ok) throw new Error(result?.error || 'This exchange format is not available.');
  return result;
};
function setProfile(profile,id=activeTabId) {
  const tab=tabs.find(t=>t.id===id);
  if(!tab)return;
  tab.roomGain=validateProfile(profile);tab.dirty=true;tab.generation=(tab.generation||0)+1;
  if(id===activeTabId){
    roomGain=tab.roomGain;
    $('clear-room-gain').hidden=!roomGain;
    editor?.setRoomResponseControls();
    if(inlineGraphs())scheduleInlineComparison(0);
    else if(tab.cached?.key===bandKey())showResult(tab.cached.result);
    else queueSimulation();
  }else if(inlineCompare.selectedIds.includes(id))scheduleInlineComparison(100);
  renderRecordTabs();schedulePersist();
}
function changeRoomResponse(enabled){
  if(!roomGain)return;
  setProfile({...roomGain,enabled:!!enabled});
}
function startNewRecord(){
  ensureTabSpace();
  newPending=true;
  editor.newRecord();
  return {};
}
function showEditorInputs() {
  ensureCurrent();
  if(current.stockReadOnly)return;
  const target=$('editor'), pane=editorScroller();
  // On desktop the document is intentionally not a user-scrollable surface.
  // scrollIntoView without a container restriction also scrolls that surface
  // despite overflow:hidden, making the main toolbar unreachable by wheel.
  if(pane && getComputedStyle(pane).overflowY==='auto'){
    if(pane===target)pane.scrollTop=0;
    else pane.scrollTop+=target.getBoundingClientRect().top-pane.getBoundingClientRect().top;
  }else target.scrollIntoView({block:'start'});
}
function ensureCurrent() {
  if(!current)throw new Error('Create or open a record first.');
}
function projectPayload(copyInfo=null) {
  ensureCurrent();
  const tab=activeTab(),info=recordMeta(copyInfo||tab);
  const hasHP=current.signal?.system?.highpass||Object.values(current.signal?.mounts||{}).some(c=>c.highpass);
  const hasPortOptions=chooseTemplate(current)?.params?.some(p=>p.portControl&&current.values[p.key]!==p.nativeValue);
  const version=hasPortOptions?6:current.driveLimit||hasHP?5:current.signal?4:current.drivers?.sharedChambers||current.drivers?.rows.some(r=>r.coilWiring)?3:current.drivers?2:1;
  return {text:JSON.stringify({format:'hornresp-gui',version,record:current,
    ...(info.name||info.comments?{info}:{}),...(roomGain?{roomGain}:{})},null,2)+'\n',
    suggestedName:(copyInfo?copyInfo.name:visibleTabName(tab)).replace(/\.hrgui\.json$/i,'')+'.hrgui.json'};
}
async function handleSharedAction(action,payload={}) {
  if(action==='set-theme')return setTheme(payload.theme);
  if(action==='new-record')return startNewRecord();
  if(action==='open-project'){
    const data=JSON.parse(String(payload.text||'').replace(/^\uFEFF/,''));
    if(data.format!=='hornresp-gui'||![1,2,3,4,5,6].includes(data.version))throw new Error('Choose a Hornresp Extended .hrgui.json project.');
    const defaultName=String(payload.name||'').replace(/\.hrgui\.json$/i,'').slice(0,120)||undefined;
    addRecordTab(data.record,{...recordMeta(data.info),defaultName,roomGain:validateProfile(data.roomGain)});
    return {};
  }
  if(action==='project-saved'){
    const tab=activeTab();if(tab)tab.dirty=false;
    renderRecordTabs();persistRecords();
    return {};
  }
  if(action==='collect-project')return projectPayload();
  if(action==='import-hr-record'){
    ensureTabSpace();
    const result=await exchange('import-stock',{text:payload.text,filename:payload.name});
    addRecordTab(result.state,{name:String(result.name||payload.name||'').replace(/\.(txt|hr)$/i,''),dirty:true});
    return {warnings:result.warnings||[]};
  }
  if(action==='import-room-gain'){
    const result=await exchange('import-room-gain',{text:payload.text,filename:payload.name});
    if(!validateProfile(result.profile))throw new Error('The room-gain profile contains no usable data.');
    if(!tabs.some(t=>t.id===payload.tabId))throw new Error('The destination record was closed before this profile finished loading.');
    setProfile(result.profile,payload.tabId);
    return {warnings:result.warnings||[]};
  }
  if(action==='clear-room-gain'){setProfile(null);return {};}
  if(action==='export-hr-record'||action==='export-akabak'){
    ensureCurrent();
    if(current.signal)throw new Error('This export does not preserve Signal settings. Use File → Save As, or clear Signal first.');
    if(current.drivers && action==='export-akabak')
      throw new Error('AkAbak export does not support this driver arrangement. Use File → Save As to keep the full project.');
    if(current.driverInputs?.missing?.length||current.driverInputs?.errors?.length)
      throw new Error('Complete the driver parameters before exporting.');
    return await exchange(action==='export-hr-record'?'export-stock':'export-akabak',{state:current,filename:visibleTabName(activeTab())});
  }
  const result=await fileActions?.handle(action,payload);
  if(result!=null){syncMenu();return result;}
  if(action==='record-editor'){
    showEditorInputs();return {};
  }
  throw new Error('This menu action is unavailable.');
}
const importActions=new Set(['open-project','import-hr-record','import-room-gain','import-hr-driver']);
function pickFile(action) {
  const input=$('web-file-input');
  pickerAction=action;pickerTabId=activeTabId;
  input.accept={'open-project':'.hrgui.json,.json,application/json',
    'import-hr-record':'.txt,.hr,text/plain','import-hr-driver':SUPPORTED_DRIVER_EXTENSIONS.join(','), 'import-room-gain':'.txt,.csv,.frd,.dat,text/plain'}[action];
  input.value='';
  input.click();
}
const rememberedImportPickers={
  'import-hr-record':{id:'hornresp-records',description:'Hornresp records',extensions:['.txt','.hr']},
  'import-hr-driver':{id:'hornresp-drivers',description:'Driver parameter files',extensions:SUPPORTED_DRIVER_EXTENSIONS},
};
async function openImportPicker(action) {
  const spec=rememberedImportPickers[action];
  if(!spec||typeof window.showOpenFilePicker!=='function')return pickFile(action);
  const tabId=activeTabId;
  pickerAction=action;
  let handle, fallback=false;
  try{
    [handle]=await window.showOpenFilePicker({id:spec.id,types:[
      {description:spec.description,accept:{'text/plain':spec.extensions}}
    ]});
  }catch(error){
    if(error?.name==='AbortError')return;
    if(error?.name==='SecurityError')fallback=true;
    else throw error;
  }finally{
    pickerAction='';
  }
  if(fallback)return pickFile(action);
  if(handle)await loadSelectedFile(await handle.getFile(),action,tabId);
}
async function loadSelectedFile(file,action,tabId) {
  if(!file||!importActions.has(action)) return;
  if(file.size>maxImportBytes)throw new Error('This file exceeds the 10 MB import limit.');
  const bytes=await file.arrayBuffer();
  let text;
  const head=new Uint8Array(bytes,0,Math.min(bytes.byteLength,2));
  try {
    const encoding=action==='import-hr-driver' && head[0]===0xff && head[1]===0xfe ? 'utf-16le'
      : action==='import-hr-driver' && head[0]===0xfe && head[1]===0xff ? 'utf-16be' : 'utf-8';
    text=new TextDecoder(encoding,{fatal:true}).decode(bytes);
  }
  catch { text=new TextDecoder('windows-1252').decode(bytes); }
  if(text.includes('\0'))throw new Error('Choose a supported text file, not a binary database.');
  if(action==='import-hr-driver'){
    const driver=parseLocalDriver(text,file.name);
    await handleSharedAction(action,{driver,sourceFormat:driver.sourceFormat,warnings:driver.warnings});
    return;
  }
  const result=await handleSharedAction(action,{text,name:file.name,tabId});
  const message=action==='import-room-gain'?'Room gain imported.':action==='import-hr-record'?'Hornresp record imported.':'Project opened.';
  status(result?.warnings?.length ? result.warnings.join(' ') : message);
}
function encodeExport(text,encoding) {
  if(encoding!=='windows-1252')return text;
  const special=[..."€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ"];
  return Uint8Array.from([...text],c=>{
    const n=c.codePointAt(0);
    if(n<0x80||(n>=0xA0&&n<=0xFF))return n;
    const i=special.indexOf(c);
    if(i!==-1)return i+0x80;
    throw new Error('This file contains characters that stock Hornresp cannot store. Use a name with Windows-1252 characters.');
  });
}
function download(result) {
  if(typeof result?.text!=='string'&&!(result?.bytes instanceof Uint8Array))throw new Error('The export returned no file.');
  const name=String(result.suggestedName||'enclosure.txt').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-');
  const blob=new Blob([result.bytes??encodeExport(result.text,result.encoding)],{type:'application/octet-stream'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  return name;
}
function openXmaxDrive() {
  ensureCurrent();
  if(current.stockReadOnly)throw new Error("An editable record is required.");
  const tab=activeTab(),record=structuredClone(current),generation=tab.generation||0;
  const count=record.drivers?.rows.length??1;
  const valid=()=>activeTab()===tab&&(tab.generation||0)===generation;
  showXmaxDrive($("web-xmax"),{record,
    estimate:async(settings,highpass)=>{
      if(!valid())throw new Error("The active record changed; reopen the drive tool.");
      if(record.driverInputs?.missing?.length||record.driverInputs?.errors?.length)throw new Error("Check the driver parameters first.");
      const raw=structuredClone(record.signal??{system:{delayMs:0,filters:[]},independent:false,mounts:{}});
      if(highpass)raw.system.highpass=highpass;else delete raw.system.highpass;
      const signal=cleanSignal(raw,count);
      const input={...record,values:{...record.values,Eg:1},signal};
      const inBand=await workerCall("solve",{...input,displayBand:{min:settings.min,max:settings.max}});
      const {limit}=limitingDrive(inBand,settings,count);
      let outside=null,outsideError=false;
      if(settings.min>1||settings.max<40000){
        try {
          const broad=await workerCall("solve",{...input,displayBand:{min:1,max:40000}});
          outside=limitingDrive(broad,settings,count,{outside:true});
        }catch{outsideError=true;}
      }
      if(!valid())throw new Error("The active record changed; reopen the drive tool.");
      return {limit,outside,outsideError,settings,signal,independent:!!signal?.independent};
    },
    apply:result=>{
      if(!valid())throw new Error("The active record changed; reopen the drive tool.");
      editor.setDriveLimit(result.settings,Number(result.limit.voltage.toFixed(2)),result.signal);
    },
    clear:()=>{if(valid())editor.setDriveLimit(undefined);}
  });
}
function responseExportName(){
  const selected=inlineGraphs()?selectionFor(inlineCompare.selectedIds):[];
  return selected.length>1||activeTab()?.kind==='comparison'?'Record comparison':visibleTabName(selected.length===1?tabs.find(t=>t.id===selected[0]):activeTab());
}
function requireResponseReady(){
  if($('calculation-indicator').dataset.active==='true')throw new Error('Wait for the calculation to finish before exporting.');
}
async function browserRun(action,payload={}) {
  if(action==='export-response-csv'||action==='export-response-zip'){
    requireResponseReady();
    const graph=plots?.contextFor('power'),name=responseExportName();
    const file=action==='export-response-csv'?allResponseCsv(graph,{name}):allResponseFiles(graph,{name});
    status('Downloaded '+download(file)+'.');return;
  }
  if(action==="xmax-drive"){openXmaxDrive();return;}
  if(action==='signal'){
    ensureCurrent();
    if(current.stockReadOnly)throw new Error('Signal settings require an editable record.');
    const id=activeTabId;
    showSignal($('web-signal'),{record:current,apply:signal=>{
      if(id!==activeTabId)throw new Error('The active record changed. Reopen Signal to edit it.');
      editor.setSignal(signal);
    }});
    return;
  }
  if(action==='compare-records'){setInlineCompare(true);return;}
  if(action==='graph-axes'){
    showGraphAxes({getAxes:()=>graphAxes,applyAxes:applyGraphAxes,setStatus:status});return;
  }
  if(action==='theme'){themeSettings.open();return;}

  if(action==='set-theme'||action==='toggle-theme'){
    return setTheme(payload.theme || (document.documentElement.dataset.theme==='dark'?'light':'dark'));
  }
  if(action==='shortcuts'){shortcutSettings.open();return;}
  if(action==='about'){$('web-credits').showModal();return;}
  if(action==='new-record') return startNewRecord();
  if(action==='duplicate-record') return duplicateRecordTab(payload.recordId??activeTabId);
  if(action==='recover-drafts')return openDraftRecovery();
  if(action==='import-rew-room-gain'){
    ensureCurrent();
    const id=activeTabId;
    showRewRoomGain($('web-rew-room-gain'),{apply:profile=>{
      if(!tabs.some(t=>t.id===id))throw new Error('The destination record was closed before the import.');
      if(!validateProfile(profile))throw new Error('REW returned no usable room gain.');
      setProfile(profile,id);status('Imported '+profile.name+'.');
    }});return;
  }
  if(importActions.has(action))return openImportPicker(action);
  if(action==='save-project')return manualSave();
  if(action==='collect-project')return openSaveAs();
  if(action==='export-hr-record'||action==='export-akabak'){
    const data=await handleSharedAction(action);
    const name=download(data);
    status('Downloaded '+name+'.'+(data.warnings?.length?' '+data.warnings.join(' '):''));return;
  }
  if(action==='copy-driver'){
    const data=await handleSharedAction(action);
    if(!navigator.clipboard)throw new Error('This browser does not expose the clipboard here.');
    await navigator.clipboard.writeText(data.text);status('Driver parameters copied.');return;
  }
  if(action==='paste-driver'){
    if(!navigator.clipboard)throw new Error('This browser does not expose the clipboard here.');
    const text=await navigator.clipboard.readText();await handleSharedAction(action,{text});return;
  }
  await handleSharedAction(action,payload);
}
const updateHistoryKey='hornresp.preview.update-history.v1';
function readUpdateHistory(){
  try {const h=JSON.parse(sessionStorage.getItem(updateHistoryKey)||'{}');
    return {current:typeof h.current==='string'?h.current:'',
      offered:typeof h.offered==='string'?h.offered:'',
      old:Array.isArray(h.old)?h.old.filter(v=>/^[a-f0-9]{16}$/.test(v)).slice(-40):[]};
  } catch {return {current:'',offered:'',old:[]};}
}
const updateHistory=readUpdateHistory();
function saveUpdateHistory(){
  try{sessionStorage.setItem(updateHistoryKey,JSON.stringify(updateHistory));}catch{}
}
function noteLoadedPreview(){
  if(!rev||!previewBanner())return;
  if(updateHistory.current&&updateHistory.current!==rev&&updateHistory.offered===rev){
    updateHistory.old=[...new Set([...updateHistory.old,updateHistory.current])].slice(-40);
  }
  if(!updateHistory.old.includes(rev))updateHistory.current=rev;
  if(updateHistory.offered===rev)updateHistory.offered='';
  saveUpdateHistory();
}
function hidePreviewUpdate(){
  previewBanner()?.querySelector('.hr-preview-notice')?.remove();
  refreshVersion='';
}
const previewBanner=()=>[...document.querySelectorAll('[role="note"]')].find(e=>
  /^Branch preview: [a-z0-9-]+ · [a-f0-9]{7}$/.test(e.textContent.trim()) ||
  e.classList.contains('hr-preview-banner'));
function showPreviewUpdate(next) {
  const match=previewBanner();
  if(!match)return;
  if(match.querySelector('.hr-preview-notice'))return;
  const branch=match.textContent.match(/^Branch preview: ([a-z0-9-]+)/)?.[1]||'branch';
  match.classList.add('hr-preview-banner');
  const notice=document.createElement('span');
  notice.className='hr-preview-notice';
  const label=document.createElement('strong');
  label.setAttribute('role','status');
  label.textContent='New '+branch[0].toUpperCase()+branch.slice(1)+' update available';
  const refresh=document.createElement('button');
  refresh.type='button';refresh.textContent='Refresh';
  refresh.addEventListener('click',()=>{
    if(!recordTabUI){status('Wait for the workspace to finish loading, then refresh.',true);return;}
    checkpointTab();
    if(!persistRecords()){status('Save your records before refreshing.',true);return;}
    const url=new URL('index.html',location.href);
    url.search=location.search;url.hash=location.hash;
    url.searchParams.set('preview',refreshVersion||next);
    url.searchParams.set('t',Date.now());
    location.replace(url);
  });
  notice.append(label,refresh);match.prepend(notice);
}
// A stale CDN response can advertise an older deployment. Require the
// current manifest and the actual HTML to agree, and remember revisions
// this tab has already successfully superseded.
async function checkForUpdate() {
  if(polling||document.hidden||!rev||!previewBanner())return;
  polling=true;
  try {
    const stamp=Date.now();
    const url=new URL('index.html',location.href);
    url.searchParams.set('check',stamp);
    const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(8000)});
    if(!response.ok)return;
    const source=await response.text();
    const next=source.match(/src="app\.js\?v=([a-f0-9]{16})"/)?.[1];
    if(!next)return;
    if(next===rev||updateHistory.old.includes(next)){hidePreviewUpdate();return;}
    if(refreshVersion===next)return;
    const manifestUrl=new URL('build-info.json',location.href);
    manifestUrl.searchParams.set('check',stamp);
    const manifest=await fetch(manifestUrl,{cache:'no-store',signal:AbortSignal.timeout(8000)});
    if(!manifest.ok)return;
    const metadata=await manifest.json();
    if(typeof metadata.commit!=='string'||metadata.commit.slice(0,16)!==next){
      if(metadata.commit?.slice?.(0,16)===rev)hidePreviewUpdate();
      return;
    }
    refreshVersion=next;
    updateHistory.offered=next;saveUpdateHistory();
    showPreviewUpdate(next);
  } catch{} finally {polling=false;}
}
// The response area scrolls independently on desktop; compact layouts
// scroll the document instead. Only offer the shortcut when it can help.
const responseScrollPane=$('response-controls').closest('.chart-workspace');
const jumpToTop=$('jump-system-model');
function updateJumpToTop(){
  jumpToTop.hidden=!(responseScrollPane.scrollTop>8 || window.scrollY>8);
}
responseScrollPane.addEventListener('scroll',updateJumpToTop,{passive:true});
window.addEventListener('scroll',updateJumpToTop,{passive:true});
window.addEventListener('resize',updateJumpToTop,{passive:true});
jumpToTop.addEventListener('click',()=>{
  responseScrollPane.scrollTo({top:0,behavior:'auto'});
  if(window.scrollY>8)window.scrollTo({top:0,behavior:'auto'});
  updateJumpToTop();
});
updateJumpToTop();
$('model-auto-fit').addEventListener('click',()=>{modelAutoFit=!modelAutoFit;saveLocal(modelAutoFitKey,String(modelAutoFit));updateSchematic();});
for(const view of ['geometry','topology']){
  $('model-'+view).addEventListener('click',()=>{
    if(modelView===view)return;
    modelView=view;
    $('settings-model-view').value=view;
    saveLocal(modelViewKey,view);
    updateSchematic();
  });
}
updateUnitPresetLabels();
$('units').addEventListener('change',()=>{
  unitSettings=applyUnitPreset(unitSettings,$('units').value);
  applyUnitsToUI();
});
$('web-file-input').addEventListener('change',event=>{
  const file=event.currentTarget.files[0], action=pickerAction, id=pickerTabId;
  pickerAction='';pickerTabId=null;
  loadSelectedFile(file,action,id).catch(error=>status(error?.message||String(error),true));
});
$('web-file-input').addEventListener('cancel',()=>{pickerAction='';pickerTabId=null;});
$('clear-room-gain')?.addEventListener('click',()=>setProfile(null));
$('wizard').addEventListener('close',()=>{newPending=false;});
document.addEventListener('visibilitychange',checkForUpdate);
addEventListener('pagehide',()=>{if(recordTabUI){
  const input=document.activeElement;
  if(input&&input.matches?.('#editor input,#editor select,#record-info input,#record-info textarea'))input.blur();
  checkpointTab();persistRecords({closing:true});
}});
setInterval(checkForUpdate,20000);
noteLoadedPreview();
checkForUpdate();
enableDesktopWheel();
// Compress just a nearly fitting inspector, never clip a genuinely long form.
const editorViewport=$('editor');
let compactFrame=0;
function scheduleInspectorFit(){
  if(compactFrame)return;
  compactFrame=requestAnimationFrame(()=>{
    compactFrame=0;
    editorViewport.removeAttribute('data-near-fit');
    if(!matchMedia('(min-width:1001px) and (min-height:650px)').matches||!editorViewport.clientHeight)return;
    const extra=editorViewport.scrollHeight-editorViewport.clientHeight;
    if(extra>0&&extra<=Math.min(96,editorViewport.clientHeight*.13))editorViewport.dataset.nearFit='true';
  });
}
new MutationObserver(scheduleInspectorFit).observe(editorViewport,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
if(typeof ResizeObserver==='function')new ResizeObserver(scheduleInspectorFit).observe(editorViewport);
addEventListener('resize',scheduleInspectorFit);
const shortcutSettings=createShortcutSettings(document);
let sendingRew=false;
createWebContextMenu({
  run:browserRun,setStatus:status,
  workspaceState:()=>({ready:!!recordTabUI,hasRecord:!!current,...fileActions?.availability?.()}),
  describeGraph:panel=>plots?.contextFor(panel.dataset.panel),
  canSendToRew:(_panel,graph)=>rewCurves(graph).length>0,
  canExportCurve:graph=>{try{return curveFiles(graph).length>0;}catch{return false;}},
  exportCurve:graph=>{
    requireResponseReady();const name=responseExportName(),files=curveFiles(graph,{name});
    if(!files.length)throw new Error('No compatible response curves available.');
    status('Downloaded '+download(files.length===1?files[0]:zipResponseFiles(files,name+' - '+graph.id))+'.');
  },
  sendToRew:async(_panel,graph)=>{
    if(sendingRew)throw new Error('A REW import is already in progress.');
    const only=inlineGraphs() ? selectionFor(inlineCompare.selectedIds) : [];
    const tab=only.length===1 ? tabs.find(t=>t.id===only[0]) : activeTab();
    sendingRew=true;
    status('Sending the calculated response to REW…',false,{persistent:true});
    try {await sendRewGraph(graph,{recordName:tab?visibleTabName(tab):'Hornresp simulation',status});}
    finally {sendingRew=false;}
  },
  downloadGraphCsv:(graph,csv)=>{
    requireResponseReady();
    status('Downloaded '+download({suggestedName:responseExportName()+' - '+graph.label+'.csv',text:csv})+'.');
  },
  editGraphAxes:(_panel,graph,returnFocus)=>{if(graph?.canEditAxes)showGraphAxes({
    getAxes:()=>graphAxes,applyAxes:applyGraphAxes,setStatus:status,panel:graph.id,unit:graph.unit,returnFocus
  });},
  resetGraphAxis:(_panel,graph)=>{
    if(!graph?.hasManualAxis)return;
    const next=normalizeAxes(graphAxes);
    delete next.vertical[graph.id]?.[graph.unit];
    applyGraphAxes(next);status('Vertical axis reset.');
  },
  hideGraph:panel=>{
    if(panel.isConnected&&!panel.hidden)plots?.toggle(panel.dataset.panel);
  }
});
const themeSettings=createThemeSettings({getTheme:()=>document.documentElement.dataset.theme,setAppearance:(mode,persist)=>setTheme(mode,{persist}),setStatus:status});
setTheme(getLocal(themeKey));
requestAnimationFrame(()=>themeSettings.resume());
// Settings use the same apply paths as the existing header and graph controls.
const settingsDialog=$("app-settings");
function openAppSettings(){
  if(settingsDialog.open)return;
  updateUnitPresetLabels();
  $("settings-appearance").value=document.documentElement.dataset.theme;
  $("settings-model-view").value=modelView;
  $("settings-layout-priority").value=layoutPriority;
  $("settings-remember-graphs").checked=rememberGraphVisibility;
  settingsDialog.showModal();
}
$("open-app-settings").addEventListener("click",openAppSettings);
$("settings-unit-preset").addEventListener("change",e=>{
  unitSettings=applyUnitPreset(unitSettings,e.target.value);applyUnitsToUI();
});
$("settings-unit-scope").addEventListener("change",e=>{
  unitSettings=changeUnitScope(unitSettings,e.target.value);applyUnitsToUI();
});
$("settings-appearance").addEventListener("change",e=>setTheme(e.target.value));
$("settings-layout-priority").addEventListener("change",e=>applyLayoutPriority(e.target.value));
$("settings-model-view").addEventListener("change",e=>{
  modelView=e.target.value==="topology"?"topology":"geometry";saveLocal(modelViewKey,modelView);updateSchematic();
});
$("settings-remember-graphs").addEventListener("change",e=>{
  rememberGraphVisibility=e.target.checked;saveLocal(rememberGraphVisibilityKey,String(rememberGraphVisibility));
  if(rememberGraphVisibility)storeGraphVisibility(plots?.visibleGraphs?.()??[]);
  else saveLocal(graphVisibilityKey,"null");
});
for(const b of settingsDialog.querySelectorAll("[data-settings-action]"))b.addEventListener("click",async()=>{
  // Advanced editors are non-nested dialogs; return to Settings after closing.
  settingsDialog.close();
  try{
    await browserRun(b.dataset.settingsAction);
    const child=document.querySelector("dialog[open]");
    if(child)child.addEventListener("close",()=>requestAnimationFrame(openAppSettings),{once:true});
    else openAppSettings();
  }catch(error){status(error.message,true);openAppSettings();}
});

async function initialize() {
  try {
    const [ui,visuals,tabViews,compareView,compareCurves,topologies,topologyRenderer]=await editorModules;
    getTopologyDiagram=topologies.getTopologyDiagram;
    getClassicTopologyDiagram=topologies.getClassicTopologyDiagram;
    renderTopologyDiagram=topologyRenderer.renderTopologyDiagram;
    buildComparisonResult=compareCurves.buildComparisonResult;
    plots=visuals.createPlots($('plots'),{
      modelTile:$('system-model-pane'),controlsHost:$('graph-visibility-controls'),
      initialVisibility:readGraphVisibility(),onVisibilityChange:storeGraphVisibility,onAxesChange:applyGraphAxes,onMaximumOutputChange:changeMaximumOutput,
      editAxes:(panel,unit,returnFocus)=>showGraphAxes({
        getAxes:()=>graphAxes,applyAxes:applyGraphAxes,setStatus:status,panel,unit,returnFocus
      })
    });
    plots.setAxes(graphAxes);
    renderSchematic=visuals.renderSchematic;
    catalog=await catalogPromise;
    if(!Array.isArray(catalog?.templates)||!catalog.templates.length) throw new Error(catalog?.error||'No enclosure templates are available.');
    editor=ui.createEditor({container:$('editor'),wizard:$('wizard'),inspectorTabs:$('inspector-tabs'),topologyCaption:$('inspector-topology-caption'),panelTitle:$('inspector-panel-title'),catalog,changed,setStatus:status,onUnitChange:changeDisplayUnit,getMaximumOutputOptions:()=>maximumOutputOptions,onMaximumOutputChange:changeMaximumOutput,getRoomProfile:()=>roomGain,onRoomResponseChange:changeRoomResponse,onRoomImport:action=>browserRun(action).catch(error=>status(error.message,true)),openDriveLimit:()=>{try{openXmaxDrive();}catch(e){status(e.message,true);}}});
    editor.setUnits(unitSettings.active);
    compareUI=compareView.createRecordCompare({host:$('record-compare'),onSelection:changeComparison});
    recordTabUI=tabViews.createRecordTabs({
      tabsHost:$('record-tabs'),infoHost:$('record-info'),compareHost:$('record-compare'),
      onSelect:selectRecordTab,onClose:closeRecordTab,onMeta:editRecordInfo,
      onCompareMode:setInlineCompare,onCompareRecord:selectInlineRecord,
      onNew:()=>{try{startNewRecord();}catch(e){status(e.message,true);}}
    });
    $('record-tabs').hidden=false;
    fileActions=createDesktopFileActions({
      getState:()=>current,
      getRecordMeta:()=>({...recordMeta(activeTab()),roomGain}),
      loadState:(state,meta)=>{
        if(meta?.kind==='open-library'){
          addRecordTab(state,{...recordMeta(meta.meta),name:meta.meta?.name||meta.name,defaultName:String(meta.name||'').slice(0,120)||undefined,
            roomGain:validateProfile(meta.meta?.roomGain),libraryLink:meta.libraryLink});
          return;
        }
        const t=activeTab();if(t)t.cached=null;
        const pane=editorScroller(), top=pane?.scrollTop;
        const page=document.scrollingElement, pageTop=page?.scrollTop;
        activate(state,{edit:true});
        if(pane) pane.scrollTop=top;
        if(page) page.scrollTop=pageTop;
      },
      showEditor:showEditorInputs,saveCurrentCopy:openSaveAs,
      downloadDriver:data=>status('Downloaded '+download(data)+'.'),
      setStatus:status,onAvailability:()=>syncMenu()
    });
    webMenu=createWebMenu($('web-app-menu'),{run:browserRun,setStatus:status,shortcuts:shortcutSettings});
    const initial=catalog.templates.find(t=>t.id===catalog.defaultId)
      || catalog.templates.find(t=>t.taps) || catalog.templates[0];
    const starters=createWorkshopRecords(catalog,ui.newEditorRecord,unitSettings.active).map(cleanState);
    const starter=starters[0];
    const legacyStarters=["metric","imperial"].map(system=>cleanState(ui.newEditorRecord(initial,system)));
    // Only replace the untouched automatically-created placeholder from a
    // previous build. Never overwrite a saved or edited user design.
    const isOriginalStarter=(r,record)=>r.id==='record-1'&&!r.comments&&!r.dirty&&!r.libraryLink
      &&(!r.name||["Default Tapped Horn",initial.label].includes(r.name))
      &&["Default Tapped Horn",initial.label].includes(r.defaultName)
      &&record.id===initial.id&&!record.drivers&&!record.stockReadOnly&&!record.hornrespDriver&&!record.signal
      &&!record.driveLimit&&!record.nominalLoadOhms&&!record.driveInput&&!r.roomGain
      &&legacyStarters.some(originalStarter=>
        JSON.stringify(record.sections)===JSON.stringify(originalStarter.sections)
        &&JSON.stringify(record.taps)===JSON.stringify(originalStarter.taps)
        &&Object.entries(originalStarter.values).every(([key,value])=>typeof value==='number'
          ?Math.abs(record.values[key]-value)<=Math.max(Math.abs(value),.00001)*1e-8
          :record.values[key]===value));
    let restored=false;
    try{
      const saved=JSON.parse(sessionStorage.getItem(sessionKey)||'null');
      if(Array.isArray(saved?.records)){
        for(const r of saved.records.slice(0,maxTabs)){
          if(!r||typeof r.id!=='string'||tabs.some(t=>t.id===r.id))continue;
          if(r.kind==='comparison'){
            const name=recordMeta(r).name||'Compare';
            const numeric=/^record-(\d+)$/.exec(r.id);
            if(numeric)tabSerial=Math.max(tabSerial,Number(numeric[1]));
            tabs.push({id:r.id,kind:r.kind,name,defaultName:name,selectedIds:Array.isArray(r.selectedIds)?r.selectedIds:[]});
            continue;
          }
          try{
            const candidate=cleanState(r.record),useNewStarter=isOriginalStarter(r,candidate);
            const record=useNewStarter?starter:candidate;
            const t=nextTab(record,{...recordMeta(r),roomGain:validateProfile(r.roomGain),dirty:r.dirty===true,
              defaultName:typeof r.defaultName==='string'?r.defaultName.slice(0,150):undefined,libraryLink:useNewStarter?null:r.libraryLink});
            t.id=r.id;
            if(t.libraryLink&&t.dirty&&r.autosaveBlocked===true)t.autosaveBlocked=true;
            if(typeof r.defaultName==='string'&&r.defaultName.trim())t.defaultName=r.defaultName.slice(0,150);
            if(useNewStarter){t.name=starterName;t.defaultName=starterName;}
            t.scrollTop=Number.isFinite(r.scrollTop)?Math.max(0,r.scrollTop):0;
            const numeric=/^record-(\d+)$/.exec(r.id);
            if(numeric)tabSerial=Math.max(tabSerial,Number(numeric[1]));
            tabs.push(t);
          }catch{}
        }
        restored=tabs.length>0||saved.records.length===0;
        const compare=saved.tabComparison;
        if(compare&&typeof compare==='object'){
          inlineCompare.enabled=compare.enabled===true&&normalTabs().length>0;
          inlineCompare.initialized=compare.initialized===true;
          inlineCompare.selectedIds=selectionFor(compare.selectedIds);
        }
        if(tabs.length) selectRecordTab(tabs.find(t=>t.id===saved.activeId)?.id||tabs[0].id);
      }
    }catch{}
    if(!restored) {
      try{
        const old=JSON.parse(sessionStorage.getItem(draftKey)||'null');
        sessionStorage.removeItem(draftKey);
        if(old?.next===rev && new URL(location.href).searchParams.get('preview')===rev) {
          addRecordTab(old.record,{name:String(old.name||'').replace(/\.hrgui\.json$/i,''),
            roomGain:validateProfile(old.roomGain),dirty:!!old.dirty});
          restored=true;
        }
      }catch{}
    }
    if(restored)supersededDraftId=draftSession.previous;
    if(!restored){
      const first=addRecordTab(starter,{name:starterName,defaultName:starterName});
      addRecordTab(starters[1],{name:WORKSHOP_STARTER_NAMES[1],defaultName:WORKSHOP_STARTER_NAMES[1]});
      selectRecordTab(first.id);
    }
    if(!current && !activeTab())status('No record open. Use + to create one, or File → Open.');
    renderRecordTabs();syncMenu();
    const here=new URL(location.href);
    if(/^[0-9a-f]{16}$/.test(here.searchParams.get('preview')||'')){
      here.searchParams.delete('preview');
      if(/^\d+$/.test(here.searchParams.get('t')||''))here.searchParams.delete('t');
      if(here.pathname.endsWith('/index.html'))here.pathname=here.pathname.slice(0,-10);
      history.replaceState(history.state,'',here);
    }
  } catch (error) {
    const message=error.message||'Browser solver could not start.';
    $('welcome').textContent=message;
    $('welcome').dataset.error='true';
    status('App could not start: '+message,true,{persistent:true});
  }finally{initializing=false;}
}
initialize();
