const {fitFingerprint,cancelFitRecommendation}=await import(new URL("./fit-recommendation-client.js"+new URL(import.meta.url).search,import.meta.url));
const {time:perfTime}=await import(new URL("./perf-debug.js"+new URL(import.meta.url).search,import.meta.url));
const rev = new URL(import.meta.url).searchParams.get("v") || "";
const moduleUrl = (path) => './' + path + '?v=' + encodeURIComponent(rev);
const {LIBRARY_THUMBNAILS_KEY,LIBRARY_THUMBNAILS_CHANGE}=await import(moduleUrl('library-thumbnails.js'));
const {createConfirmationPopover}=await import(moduleUrl('confirmation-popover.js'));
const {hasUnsavedRecords,saveRecordThenClose,discardRecordThenClose,createWorkspaceLeaveGuard}=await import(moduleUrl('record-close-policy.js'));
const {openRoomLibrary,saveImportedRoomProfile,saveRoomProfile,ROOM_LIBRARY_KEY}=await import(moduleUrl('room-library.js'));
const {GRAPH_CATALOG}=await import(moduleUrl('graph-catalog.js'));
const {graphImageResponseKey,isGraphImageResponseReady}=await import(moduleUrl('graph-image-export.js'));
const {createDeferredModelRender}=await import(moduleUrl('deferred-model-render.js'));
const {auditInspectorFormat}=await import(moduleUrl("format-audit.js"));
const {RANGE_RULES_KEY,normalizeGraphRangeRules}=await import(moduleUrl('graph-range-rules.js'));
const {GRAPH_STANDARD,normalizePrecision,graphQuantity,clampGraphAxis,anchoredAxisBounds}=await import(moduleUrl('graph-standard.js'));
const {setNumericFieldPrecision,normalizeInputPrecision}=await import(moduleUrl('numeric-field-format.js'));
const {stockExportVariant}=await import(moduleUrl('stock-export-variant.js'));
const {createProjectFile,createSavedRecordFile,readProjectFile,legacyExportWarnings}=await import(moduleUrl('project-file.js'));
const {shouldCompactInspector}=await import(moduleUrl('inspector-density.js'));
const {normalizePortRouting,restorePortRouting}=await import(moduleUrl('port-routing-preferences.js'));
const {allowSteppedSegments}=await import(moduleUrl('horn-area-links.js'));
const {normalizePortControlStyle,cleanPortDesignModes,cleanPortLossOptions}=await import(moduleUrl('modern-port-design.js'));
const {cleanChamberDepthModes,chamberModeKeys,previewLockedChambers}=await import(moduleUrl('chamber-depth-mode.js'));
const {WORKSPACE_VIEW_IDLE_MS,resolveWorkspaceView}=await import(moduleUrl('workspace-view-state.js'));
const {openWorkspace,WORKSPACE_LABEL_KEY,workspaceTitle}=await import(moduleUrl('workspace-storage.js'));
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
  {normalizeUnitSettings,applyUnitPreset,changeUnitSetting,changeUnitScope,presetName,unitPreview,unitOptions,resolveUnit,setUnitOverride},
  {cleanDriverArrangement},{createThemeSettings},{createWebMenu},{createDesktopFileActions},
  {cleanHornrespDriverData,driverXmax,driverXmech},{createWebContextMenu},
  {parseLocalDriver,SUPPORTED_DRIVER_EXTENSIONS},{duplicateRecordSnapshot},
  {createWorkshopRecords,WORKSHOP_STARTER_NAMES,isUntouchedSeriesStarter},{rewCurves,sendRewGraph},
  {showRewRoomGain,pickDirectLocalRoomFile,readLocalRoomFiles,prepareDirectLocalRoomProfile},{validateRoomProfile:validateProfile,roomResponseView,roomProfileSummary},
  {curveFiles,allResponseCsv,allResponseFiles,zipResponseFiles},
  {cleanDriveLimit,limitingDrive,showXmaxDrive},{cleanDriveInput},{updatePowerComparison},
  {updateGroupDelay},{updateMaximumSpl},{maximumOutputView,DEFAULT_VOLTAGE_LIMIT},
  {createSpecSummaryDialog,illustratedChamberEnvelope},{beginDraftSession,listDraftSnapshots,saveDraftSnapshot,saveClosedRecordDraft,consumeRecoveredDrafts,draftRecoveryGroups},
  {withRecordLibraryWrite,AUTOSAVE_KEY,normalizeAutosavePreference,autosaveDropdownValue,autosavePreferenceFromDropdown,normalizeLibraryLink,recordLibraryLink,createLocalRecordCopy,updateLinkedLocalRecord,replacementBlockReason,replaceLocalRecordCopy,editLinkedRecordMetadata,libraryRecordAlreadyOpen,runAutosaveCycle,autosaveStatusMessage},
  {enableDesktopWheel},{cleanSignal,showSignal,setPrimarySystemHighpass,activeHighpasses},{showGraphAxes,DEFAULT_FREQUENCY_BAND,mainGraphFrequencyLimits,normalizeMainGraphBand},{createShortcutSettings}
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
const graphOrderKey="hornresp.preview.graph-order.v1";
const rememberGraphVisibilityKey="hornresp.preview.remember-graphs.v1";
const modelViewKey = 'hornresp.preview.system-view.v1';
const advancedEnclosureKey = 'hornresp.preview.advanced-enclosure.v1';
const portControlStyleKey = 'hornresp.preview.port-control-style.v1';
const chamberRatioKey = 'hornresp.preview.chamber-ratio.v1';
const compactCabinetKey = 'hornresp.preview.compact-cabinet.v1';
const preferLabyrinthPortsKey = 'hornresp.preview.prefer-labyrinth-ports.v1';
const portRoutingKey = 'hornresp.preview.port-routing.v2';
const legacyPortRoutingKey = 'hornresp.preview.port-routing.v1';
let editor, plots, renderSchematic, getTopologyDiagram, getClassicTopologyDiagram, renderTopologyDiagram, displayedTopology, catalog, current, timer;
let requested, calculating = false, stateRevision = 0, initializing=true;
let roomGain=null, fileActions, webMenu, loadingRecord=false, newPending=false, recordTabUI;
let compareUI,buildComparisonResult,compareVersion=0,inlineCompareTimer;
let paintedGraphImageResponseKey=null;
const inlineCompare={id:'tab-strip-compare',enabled:false,initialized:false,selectedIds:[],hasPlot:false};
const inFlightRecordSolves=new WeakMap();
const tabs=[];
let activeTabId=null, tabSerial=0, persistTimer, pickerTabId=null;
const sessionKey='hornresp.preview.open-records.v1';
const maxTabs=20;
const maxImportBytes=10_000_000;
const starterName=WORKSHOP_STARTER_NAMES[0];
let refreshVersion='', polling=false, pickerAction='', pickerDriverReturn=null;
const themeKey='hornresp.preview.theme.v1';
const axesKey='hornresp.preview.axes.v1';
const draftKey='hornresp.preview.resume-after-update.v3';
const safeBrowserStorage=key=>{try{return window[key];}catch{return null;}};
const workspaceSession=await openWorkspace({storage:safeBrowserStorage('localStorage'),session:safeBrowserStorage('sessionStorage'),locks:navigator.locks});
let lastWorkspacePersistOk=false,workspaceWarningShown=false;
let draftSession;
try{draftSession=beginDraftSession(sessionStorage);}catch{draftSession=beginDraftSession(null);}
let supersededDraftId=null,lastDraftPersistOk=true,draftWarningShown=false;
const saveLocal = (name, value) => { try { localStorage.setItem(name,value); } catch {} };
const getLocal = (name) => { try { return localStorage.getItem(name); } catch { return null; } };
function refreshWorkspaceName(){let label;try{label=JSON.parse(getLocal(WORKSPACE_LABEL_KEY)||"{}").labels?.[workspaceSession.id];}catch{}$("current-workspace-name").textContent=workspaceTitle(label);}
refreshWorkspaceName();
$("open-workspace-switcher").addEventListener("click",openWorkspaceSwitcher);
window.addEventListener("storage",event=>{if(event.key===WORKSPACE_LABEL_KEY)refreshWorkspaceName();});

let autosavePreference=normalizeAutosavePreference(),autosaveTimer=null,closePrompt=null;
const workspaceLeaveGuard=createWorkspaceLeaveGuard(window,{
  hasUnsaved:()=>hasUnsavedRecords(tabs),
  persist:()=>{flushRecordWorkspace();persistRecords();return lastWorkspacePersistOk||lastDraftPersistOk;}
});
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
let autosavePending=false;
async function runAutosave(){
  if(!workspaceSession.exclusive||autosavePending||!fileActions||closePrompt?.isOpen||document.querySelector("dialog[open]"))return;
  autosavePending=true;
  try{
    await withRecordLibraryWrite(()=>{
      if(!autosavePreference.enabled||closePrompt?.isOpen||document.querySelector("dialog[open]"))return;
      const result=runAutosaveCycle(tabs,autosavePreference,saveLinkedTab,visibleTabName);
      if(result.saved.length)finishLibrarySave();
      else if(result.failures.length)persistRecords();
      const message=autosaveStatusMessage(result);
      if(message)status(message.text,message.error);
    });
  }catch(error){status(error.message||"Autosave could not access the record library.",true);}
  finally{autosavePending=false;}
}
async function manualSave(){
  ensureCurrent();
  const tab=activeTab();
  if(!tab.libraryLink){openSaveAs({initialSave:true});return;}
  await withRecordLibraryWrite(()=>{
    if(activeTab()!==tab)throw new Error("The active record changed. Save again from its tab.");
    flushRecordWorkspace();
    const saved=saveLinkedTab(tab);
    finishLibrarySave();status("Saved "+saved.name+" to the local record library.");
  });
}
function openSaveAs({destination="library",initialSave=false,sourceTab=null,afterSave=null}={}){
  if(!sourceTab)ensureCurrent();
  const tab=sourceTab||activeTab();
  const stillValid=()=>tabs.includes(tab)&&tab.kind!=="comparison"&&!!tab.record&&(!!sourceTab||activeTab()===tab&&!!current);
  const ensureSource=()=>{if(!stillValid())throw new Error("The source record changed. Reopen Save As.");if(activeTab()===tab)checkpointTab();};
  const finish=(saved,comments,replaced=false)=>{
    tab.name=saved.name;tab.comments=comments;tab.libraryLink=recordLibraryLink(saved);tab.dirty=false;delete tab.autosaveBlocked;
    finishLibrarySave();
    status(replaced?"Replaced "+saved.name+". Previous contents are available in File → Recover Drafts.":"Saved "+saved.name+" as a new local-library record.");
  };
  fileActions.openRecordSave({
    initialSave,destination,stillValid,afterSave,
    name:(!initialSave&&tab.libraryLink?visibleTabName(tab).slice(0,113)+" copy":visibleTabName(tab)).slice(0,120),
    comments:tab.comments||"",
    replacementReason:entry=>replacementBlockReason(recordLibraryLink(entry),tabs,tab.id),
    saveNew:({name,comments})=>{
      ensureSource();
      finish(createLocalRecordCopy(localStorage,{state:tab.record,name,meta:{name,comments,roomGain:tab.roomGain}}),comments);
    },
    replace:(entry,{comments})=>{
      ensureSource();
      const saved=replaceLocalRecordCopy(localStorage,recordLibraryLink(entry),{state:tab.record,meta:{name:entry.name,comments,roomGain:tab.roomGain}},{
        tabs,sourceId:tab.id,archive:previous=>saveClosedRecordDraft(localStorage,{
          id:"overwritten-library-record",name:previous.name,comments:previous.meta?.comments||"",record:previous.state,roomGain:previous.meta?.roomGain,dirty:true
        })
      });
      finish(saved,comments,true);
    },
    download:initialSave?null:({name,comments})=>{
      ensureSource();const filename=download(projectPayload({name,comments}));
      status("Downloaded "+filename+". The local library record is unchanged.");
    }
  });
}
$("autosave-interval").addEventListener("change",()=>{
  autosavePreference=autosavePreferenceFromDropdown($("autosave-interval").value,autosavePreference);
  refreshAutosaveControls();
});
window.addEventListener("storage",event=>{
  if(event.key!==AUTOSAVE_KEY)return;
  try{autosavePreference=normalizeAutosavePreference(JSON.parse(event.newValue||"null"));refreshAutosaveControls({persist:false});}catch{}
});
refreshAutosaveControls({persist:false});
let unitSettings=normalizeUnitSettings(getLocal(unitsKey)==="imperial"?"imperial":"metric");
try{const saved=getLocal(unitSettingsKey);if(saved)unitSettings=normalizeUnitSettings(JSON.parse(saved));}catch{}
function updateUnitPresetLabels(){
  const select=$("settings-unit-preset"),custom=select.querySelector('option[value="custom"]');
  select.querySelector('option[value="metric"]').textContent="Metric · "+unitPreview("metric");
  select.querySelector('option[value="imperial"]').textContent="Imperial · "+unitPreview("imperial");
  if(custom){
    const profile=presetName(unitSettings.active)==="custom"?unitSettings.active:unitSettings.savedCustom;
    custom.disabled=!profile;
    custom.textContent=profile?"Custom · "+unitPreview(profile):"Custom";
  }
  for(const control of [select]){if(!control)continue;for(const opt of [...control.options])if(opt.value.startsWith('named:'))opt.remove();for(const name of Object.keys(displayPresets)){const opt=document.createElement('option');opt.value='named:'+name;opt.textContent=name;control.append(opt);}}
  select.value=selectedDisplayPreset?'named:'+selectedDisplayPreset:presetName(unitSettings.active);
  $("settings-unit-scope").value=unitSettings.scope;
}
function applyUnitsToUI(){
  updateUnitPresetLabels();
  saveLocal(unitSettingsKey,JSON.stringify(unitSettings));
  editor?.setUnits(unitSettings.active);
  updateSchematic();
}
function changeDisplayUnit(nativeUnit,key,label){
  unitSettings=changeUnitSetting(unitSettings,nativeUnit,key,label);detachDisplayPreset();
  applyUnitsToUI();
}
const sub10Key='hornresp.preview.allow-sub10.v1';
let sub10Enabled=getLocal(sub10Key)==='true';
const syncTraceKey='hornresp.preview.sync-trace.v1';let syncTraceEnabled=getLocal(syncTraceKey)!=='false';
const valueFormatKey='hornresp.preview.graph-value-format.v1';let graphValueFormat=getLocal(valueFormatKey)==='decimal'?'decimal':'engineering';
const precisionKey='hornresp.preview.graph-precision.v1',displayPresetsKey='hornresp.preview.display-presets.v1';
let graphPrecisionSettings=normalizePrecision({}),displayPresets={},selectedDisplayPreset=null;
try{graphPrecisionSettings=normalizePrecision(JSON.parse(getLocal(precisionKey)||'{}'));}catch{}
setNumericFieldPrecision(graphPrecisionSettings.inputDecimals);
try{const data=JSON.parse(getLocal(displayPresetsKey)||'{}');for(const [name,val] of Object.entries(data.presets??{}))if(name.length<=60&&val&&typeof val==='object')displayPresets[name]={units:normalizeUnitSettings(val.units),format:val.format==='decimal'?'decimal':'engineering',precision:normalizePrecision(val.precision)};if(Object.hasOwn(displayPresets,data.selected))selectedDisplayPreset=data.selected;}catch{}
function persistDisplay(){saveLocal(precisionKey,JSON.stringify(graphPrecisionSettings));saveLocal(valueFormatKey,graphValueFormat);saveLocal(displayPresetsKey,JSON.stringify({presets:displayPresets,selected:selectedDisplayPreset}));}
function detachDisplayPreset(){selectedDisplayPreset=null;persistDisplay();}
function chooseDisplayPreset(value){
 const previousInputPrecision=normalizeInputPrecision(graphPrecisionSettings.inputDecimals),previousUnits=JSON.stringify(unitSettings.active);
 if(value.startsWith('named:')){const name=value.slice(6),p=displayPresets[name];if(!p)return;selectedDisplayPreset=name;unitSettings=normalizeUnitSettings(p.units);graphValueFormat=p.format;graphPrecisionSettings=normalizePrecision(p.precision);}
 else{selectedDisplayPreset=null;unitSettings=applyUnitPreset(unitSettings,value);}
 setNumericFieldPrecision(graphPrecisionSettings.inputDecimals);persistDisplay();applyUnitsToUI();if(previousInputPrecision!==normalizeInputPrecision(graphPrecisionSettings.inputDecimals)&&previousUnits===JSON.stringify(unitSettings.active))editor?.refreshEnclosurePresentation();refreshDisplayControls();plots?.refreshReadouts();
}
const unitFamilies=[['cm','Length'],['cm²','Area'],['L','Volume'],['mm','Excursion'],['g','Mass'],['m/N','Compliance'],['Pa·s/m²','Flow resistivity']];
const precisionGraphs=[...GRAPH_CATALOG,{id:'rew-overlay',label:'Measurement overlay',axes:[{unit:'dB'}]},{id:'rew-transfer',label:'Room transfer function',axes:[{unit:'dB'}]}];
function setOptions(select,entries,value){select.replaceChildren(...entries.map(([v,label])=>{const o=document.createElement('option');o.value=v;o.textContent=label;return o;}));if(entries.some(([v])=>String(v)===String(value)))select.value=value;}
function refreshDisplayControls(){
 const fam=$('settings-unit-family'),q=$('settings-precision-quantity'),g=$('settings-precision-graph'),ax=$('settings-precision-axis');
 setOptions(fam,unitFamilies,fam.value);setOptions($('settings-unit-family-value'),unitOptions(fam.value).map(o=>[o.label,o.label]),resolveUnit(fam.value,unitSettings.active)[1]);
 setOptions(q,Object.keys(GRAPH_STANDARD.quantities).map(u=>[u,u==='relative-dB'?'Relative gain (dB)':u==='dB'?'SPL (dB)':u]),q.value);
 const digitLabel=n=>n+" decimal "+(n===1?"place":"places");
 const digits=[['','Default'],...Array.from({length:7},(_,i)=>[String(i),digitLabel(i)])];
 setOptions($('settings-precision-global'),digits,graphPrecisionSettings.global[q.value]??'');
 $('settings-precision-global').options[0].textContent='Default · '+GRAPH_STANDARD.quantities[q.value].decimals;
 setOptions(g,precisionGraphs.map(x=>[x.id,x.label]),g.value);
 setOptions(ax,precisionGraphs.find(x=>x.id===g.value).axes.map(a=>[graphQuantity(g.value,a.unit),a.label??a.unit]),ax.value);
 setOptions($('settings-precision-local'),digits,graphPrecisionSettings.graphs[g.value]?.[ax.value]??'');
 $('settings-precision-local').options[0].textContent='Global · '+(graphPrecisionSettings.global[ax.value]??GRAPH_STANDARD.quantities[ax.value].decimals);
 $('settings-graph-value-format').value=graphValueFormat;
 $('settings-input-precision').value=String(normalizeInputPrecision(graphPrecisionSettings.inputDecimals));
 $('settings-preset-delete').disabled=!selectedDisplayPreset;
 if(selectedDisplayPreset)$('settings-preset-name').value=selectedDisplayPreset;
}
function changePrecision(scope,value){const q=$('settings-precision-quantity').value,g=$('settings-precision-graph').value,ax=$('settings-precision-axis').value,slot=scope==='global'?graphPrecisionSettings.global:(graphPrecisionSettings.graphs[g]??={}),key=scope==='global'?q:ax;if(value==='')delete slot[key];else slot[key]=Number(value);graphPrecisionSettings=normalizePrecision(graphPrecisionSettings);detachDisplayPreset();updateUnitPresetLabels();refreshDisplayControls();plots?.refreshReadouts();}

function normalizeAxes(a) {
  const out={frequency:normalizeMainGraphBand(a?.frequency,sub10Enabled),vertical:{}};

  for(const {id:panel,axes} of GRAPH_CATALOG)for(const {unit,signed} of axes){
    const r=a?.vertical?.[panel]?.[unit] ?? (panel==="driver-power"&&unit==="W" ? a?.vertical?.power?.W : null);
    const safe=(r?.manual===true?clampGraphAxis:anchoredAxisBounds)(panel,unit,r?.min,r?.max);if(safe&&(signed||safe.min>=0))
      (out.vertical[panel] ||= {})[unit]={...safe,...(r?.manual===true?{manual:true}:{})};
  }
  return out;
}
let modelView = getLocal(modelViewKey)==='geometry'?'geometry':'topology';
let advancedEnclosure = getLocal(advancedEnclosureKey)==='true';
let portControlStyle=normalizePortControlStyle(getLocal(portControlStyleKey));
const chamberRatio=getLocal(chamberRatioKey)==='true';
let experimentalView=getLocal('hornresp.preview.experimental-view.v1')==='acoustic'?'acoustic':'compact';
let compactCabinet=getLocal(compactCabinetKey)==='true';
let preferLabyrinthPorts=getLocal(preferLabyrinthPortsKey)!=='false';
let portRouting=normalizePortRouting();try{portRouting=restorePortRouting(JSON.parse(getLocal(portRoutingKey)||'null'),JSON.parse(getLocal(legacyPortRoutingKey)||'null'));saveLocal(portRoutingKey,JSON.stringify(portRouting));}catch{}
function updateExperimentalPreferences(){
  const enabled=modelView==="geometry";
  const tab=$("settings-tab-experimental");if(tab)tab.hidden=false;
  const toggle=$("settings-model-view");
  if(toggle){toggle.value=modelView;toggle.setAttribute("aria-pressed",String(enabled));toggle.textContent=enabled?"On":"Off";}
  for(const node of document.querySelectorAll("[data-experimental-preference]"))node.hidden=!enabled;
  for(const node of document.querySelectorAll("[data-compact-preference]"))node.hidden=!enabled||experimentalView==="acoustic";
  $("settings-library-thumbnails").checked=getLocal(LIBRARY_THUMBNAILS_KEY)==="true";
  $("settings-advanced-enclosure").checked=advancedEnclosure;
  $("settings-port-control-style").value=portControlStyle;
  $("settings-compact-cabinet").checked=compactCabinet;
  $("model-prefer-labyrinth-ports").setAttribute("aria-checked",String(preferLabyrinthPorts));
  $("settings-port-mouth-clearance").value=String(portRouting.mouthClearance);
  $("settings-port-bend-run").value=String(portRouting.bendRun);
}
function applyModelPresentation(view){
  const next=view==="geometry"?"geometry":"topology";
  const changedView=modelView!==next;
  modelView=next;saveLocal(modelViewKey,next);
  $("settings-model-view").value=next;
  updateExperimentalPreferences();
  if(changedView)editor?.refreshEnclosurePresentation();
  updateSchematic();
}
function applyCompactCabinet(value){
  compactCabinet=!!value;saveLocal(compactCabinetKey,String(compactCabinet));
  $("settings-compact-cabinet").checked=compactCabinet;updateSchematic();
}
function applyPortRouting(key,value){
  portRouting=normalizePortRouting({...portRouting,[key]:value});saveLocal(portRoutingKey,JSON.stringify(portRouting));
  updateExperimentalPreferences();
  if(current?.autoDepth===true&&modelView==="geometry")editor?.refreshAutoDepthPolicy();else updateSchematic();
}
function applyAdvancedEnclosure(value){
  advancedEnclosure=!!value;
  saveLocal(advancedEnclosureKey,String(advancedEnclosure));
  $("settings-advanced-enclosure").checked=advancedEnclosure;
  editor?.setAdvancedEnclosure(advancedEnclosure);
}
// The unified parameter and graph panels are independently scrollable.
// Use one stable responsive workspace, rather than older priority modes.
$('workspace').dataset.layoutPriority="controls";
let rememberGraphVisibility=getLocal(rememberGraphVisibilityKey)!=="false";
function readGraphVisibility(){
  if(!rememberGraphVisibility)return null;
  try{const saved=JSON.parse(getLocal(graphVisibilityKey));return Array.isArray(saved)?saved:null;}catch{return null;}
}
function readGraphOrder(){
  try{return JSON.parse(getLocal(graphOrderKey)||'null');}catch{return null;}
}
function storeGraphOrder(ids){saveLocal(graphOrderKey,JSON.stringify(ids));}
function storeGraphVisibility(ids){if(rememberGraphVisibility)saveLocal(graphVisibilityKey,JSON.stringify(ids));}
function setRememberGraphs(value){
  rememberGraphVisibility=!!value;saveLocal(rememberGraphVisibilityKey,String(rememberGraphVisibility));
  $('settings-remember-graphs').checked=rememberGraphVisibility;
  if(rememberGraphVisibility)storeGraphVisibility(plots?.visibleGraphs?.()??[]);
  else saveLocal(graphVisibilityKey,"null");
}

let graphRangeRules=[];
try{graphRangeRules=normalizeGraphRangeRules(JSON.parse(getLocal(RANGE_RULES_KEY)||"[]"));}catch{}
function updateGraphRangeRules(next){graphRangeRules=normalizeGraphRangeRules(next);saveLocal(RANGE_RULES_KEY,JSON.stringify(graphRangeRules));plots?.setAxes(graphAxes);}
let graphAxes = normalizeAxes();
try { graphAxes=normalizeAxes(workspaceSession.source?.graphAxes??(workspaceSession.restored?JSON.parse(getLocal(axesKey)||'null'):null)); } catch {}
function applyManualGraphAxes(next){
 const explicit=structuredClone(next);
 for(const [panel,units] of Object.entries(explicit.vertical??{}))for(const [unit,r] of Object.entries(units)){const past=graphAxes.vertical?.[panel]?.[unit];if(Number.isFinite(r?.min)&&Number.isFinite(r?.max)&&(r.min!==past?.min||r.max!==past?.max||past?.manual))r.manual=true;}
 applyGraphAxes(explicit);
}
function applyGraphAxes(next) {
  const previous=graphAxes.frequency;
  graphAxes=normalizeAxes(next);
  if(!initializing)schedulePersist();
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
  const chamberDepthModes=cleanChamberDepthModes(template,state.chamberDepthModes,chamberRatio);
  const portDesignModes=cleanPortDesignModes(template,state.portDesignModes);
  const portLossEstimate=cleanPortLossOptions(template,state.portLossEstimate);
  return {id:template.id,values,sections,...(chamberDepthModes?{chamberDepthModes}:{}),...(portDesignModes?{portDesignModes}:{}),...(portLossEstimate?{portLossEstimate}:{}),...(allowSteppedSegments(template,{sections,allowSteppedSegments:state.allowSteppedSegments})?{allowSteppedSegments:true}:{}),...(template.id==="bp6s"&&state.autoDepth===true?{autoDepth:true}:{}),...(driveLimit?{driveLimit}:{}),...(signal?{signal}:{}),...(nominalLoadOhms!==null?{nominalLoadOhms}:{}),...(driveInput?{driveInput}:{}),...(taps?{taps:[...taps]}:{}),...(drivers?{drivers}:{}),...(driverData?{driverInputs:driverData}:{}),...(hornrespDriver?{hornrespDriver}:{})};
}
const openSpecSummary=createSpecSummaryDialog({
  snapshot:()=>({
    record:current,template:chooseTemplate(current),prefs:unitSettings.active,
    name:visibleTabName(activeTab()),notes:activeTab()?.comments,
    // The current normal record is never represented by stale or comparison
    // traces. Cache is cleared synchronously on parameter changes.
    result:activeTab()?.cached?.key===bandKey()?activeTab().cached.result:null,
    estimatedDimensions:modelView==='geometry'&&experimentalView!=='acoustic'?illustratedChamberEnvelope(document.querySelector('#schematic svg'),unitSettings.active):[],
    modelWarning:modelView==='geometry'?[...document.querySelectorAll('#schematic .hr-schematic-fit-warning,#schematic .hr-schematic-model-note')].map(n=>n.dataset?.summary||n.textContent).find(s=>/No clear 2D fit|No feasible 2D fit|No verified physical assembly|no verified physical/i.test(s))||'':''
  }),
  diagramSource:()=>document.querySelector(modelView==='topology'?'#schematic-topology svg':'#schematic svg')
});
$('spec-summary-button').addEventListener('click',openSpecSummary);
const deferredModel=createDeferredModelRender({isResponseBusy:()=>$('calculation-indicator').dataset.active==='true'});
function cancelDeferredModel(){
  deferredModel.cancel();$('schematic').removeAttribute('aria-busy');
  cancelFitRecommendation($('schematic'));
}
function updateSchematic(){
  if(!current||current.stockReadOnly||!renderSchematic){cancelDeferredModel();return;}
  if(modelView!=="geometry"){
    cancelDeferredModel();return perfTime("schematic",updateSchematicImpl);
  }
  // Do not display the previous enclosure while the current one is waiting.
  const schematic=$('schematic'),recordId=activeTab()?.id;
  cancelFitRecommendation(schematic);
  schematic.hidden=false;$('schematic-topology').hidden=true;
  $('model-topology').setAttribute('aria-pressed','false');$('model-geometry').setAttribute('aria-pressed','true');
  $('experimental-views').hidden=false;$('model-reference-warning').hidden=false;
  $('model-prefer-labyrinth-ports').hidden=experimentalView==='acoustic';
  $('model-prefer-labyrinth-ports').setAttribute('aria-checked',String(preferLabyrinthPorts));
  $('model-compact').setAttribute('aria-pressed',String(experimentalView==='compact'));
  $('model-acoustic').setAttribute('aria-pressed',String(experimentalView==='acoustic'));
  schematic.setAttribute('aria-busy','true');
  const placeholder=document.createElement('p');placeholder.className='hr-visual-empty';placeholder.textContent='Preparing experimental model…';
  schematic.replaceChildren(placeholder);
  deferredModel.request(()=>{
    if(!current||current.stockReadOnly||modelView!=="geometry"||activeTab()?.id!==recordId){schematic.removeAttribute('aria-busy');return;}
    try{perfTime("schematic",updateSchematicImpl);}
    catch(error){placeholder.textContent='Experimental model could not be displayed.';schematic.replaceChildren(placeholder);console.warn('Experimental model rendering failed:',error);}
    finally{schematic.removeAttribute('aria-busy');}
  });
}
function updateSchematicImpl() {
  if(!current || current.stockReadOnly || !renderSchematic) return;
  const template=chooseTemplate(current);
  const data=modelView==='topology'?getClassicTopologyDiagram(template,current):getTopologyDiagram(template,current);
  const showTopology=modelView==='topology'&&!!data;
  $('model-topology').disabled=!data;
  $('model-topology').setAttribute('aria-pressed',String(showTopology));
  $('model-geometry').setAttribute('aria-pressed',String(!showTopology));
  $('experimental-views').hidden=showTopology;
  const modelWarning=$('model-reference-warning');
  modelWarning.hidden=modelView!=='geometry';
  if(modelWarning.hidden)modelWarning.open=false;
  $('model-prefer-labyrinth-ports').hidden=showTopology||experimentalView==='acoustic';
  $('model-prefer-labyrinth-ports').setAttribute('aria-checked',String(preferLabyrinthPorts));
  $('model-compact').setAttribute('aria-pressed',String(experimentalView==='compact'));
  $('model-acoustic').setAttribute('aria-pressed',String(experimentalView==='acoustic'));
  $('schematic').hidden=showTopology;
  const reference=$('schematic-topology');
  reference.hidden=!showTopology;
  if(showTopology){
    cancelFitRecommendation($('schematic'));
    if(data!==displayedTopology){
      reference.replaceChildren(renderTopologyDiagram(data,{classic:true}));
      displayedTopology=data;

    }
  }else{
    const previewDepthLocks=previewLockedChambers(current,template,chamberRatio);
    const canFitPreview=!current.autoDepth&&previewDepthLocks.length<Math.max(1,chamberModeKeys(template).length);
    const fitOptions={nativeCabinet:true,acousticView:experimentalView==="acoustic"&&template.family!=="direct",freeLayout:experimentalView==="acoustic"&&template.family==="direct",compactFallback:experimentalView==="compact",optimizeSeriesRail:canFitPreview,preferDriverDistance:true,preferInternalPorts:canFitPreview,preferLabyrinthPorts,compactRouting:true,autoLayout:canFitPreview,previewDepthLocks,compactCabinet:modelView==="geometry"&&compactCabinet,routing:portRouting};
    const fitMode=current.autoDepth?"auto":previewDepthLocks.length?"mixed":"manual";
    const recordId=activeTab()?.id;
    renderSchematic($('schematic'),current,template,unitSettings.active,{...fitOptions,showEndSections:false,autoDepth:!!current.autoDepth,layoutKey:recordId,acceptedAutoDepth:activeTab()?.autoDepthFit,autoDepthFailure:activeTab()?.autoDepthFailure,fitMode,
      onApplyRecommendation:modelView==="geometry"&&experimentalView!=="acoustic"?(signature,recommendation)=>{
        const nowLocks=previewLockedChambers(current,template,chamberRatio);
        const nowOptions={autoLayout:false,previewDepthLocks:nowLocks,compactCabinet:modelView==="geometry"&&compactCabinet,routing:portRouting};
        const nowMode=current.autoDepth?"auto":nowLocks.length?"mixed":"manual";
        if(activeTab()?.id!==recordId||fitFingerprint(current,nowMode,nowOptions)!==signature){status("Fit recommendation expired; checking current geometry.",true);updateSchematic();return;}
        if(!editor?.applyFitRecommendation(recommendation.values)){status("Fit recommendation no longer applies.",true);updateSchematic();return;}
        status("Applied verified fit recommendation. Undo restores the previous settings.");
      }:null});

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
  workspaceLeaveGuard.update();
  const badge=$("active-room-profile"),tab=activeTab();
  if(badge){
    const state=roomProfileSummary(tab?.roomGain);
    badge.hidden=!tab||tab.kind==="comparison"||inlineCompare.enabled||!state.loaded;
    badge.dataset.enabled=String(state.enabled);badge.textContent=state.text;badge.title=state.text;
  }
}
function persistRecords({closing=false}={}) {
  if(persistTimer) clearTimeout(persistTimer);
  const records=tabs.map(({id,record,roomGain,name,comments,dirty,defaultName,scrollTop,kind,selectedIds,libraryLink,autosaveBlocked})=>
    kind==='comparison'?{id,kind,name,defaultName,selectedIds}:
      {id,record,roomGain,name,comments,dirty,defaultName,scrollTop,libraryLink,autosaveBlocked});
  const payload={workspaceId:workspaceSession.id,workspaceStamp:Date.now(),workspaceLastActive:viewLastActive,records,activeId:activeTabId,tabComparison:{enabled:inlineCompare.enabled,initialized:inlineCompare.initialized,selectedIds:inlineCompare.selectedIds},graphAxes};
  let sessionSaved=false;
  try{
    sessionStorage.setItem(sessionKey,JSON.stringify(payload));
    sessionSaved=true;
  }catch{}
  lastWorkspacePersistOk=workspaceSession.save(payload);
  if(lastWorkspacePersistOk)workspaceWarningShown=false;
  else if(!workspaceWarningShown&&!closing){workspaceWarningShown=true;status("Could not save the full browser workspace. Current tab and draft recovery are retained where available.",true);}
  try{lastDraftPersistOk=saveDraftSnapshot(localStorage,draftSession.id,records,{closed:closing,previousId:supersededDraftId});}
  catch{lastDraftPersistOk=false;}
  if(lastDraftPersistOk){supersededDraftId=null;draftWarningShown=false;}
  else if(!lastWorkspacePersistOk&&records.some(r=>r.dirty)&&!draftWarningShown&&!closing){
    draftWarningShown=true;status("Browser draft recovery storage is unavailable or full. Use File → Save As to preserve your work.",true);
  }
  return sessionSaved||lastWorkspacePersistOk;
}

async function openWorkspaceSwitcher(){
  const dialog=document.createElement('dialog');
  dialog.className='hr-workspace-switcher';
  dialog.setAttribute('aria-label','Workspaces');
  const header=document.createElement('header');header.className='hr-room-library-header';
  const heading=document.createElement('h2');heading.textContent='Workspaces';header.append(heading);
  const list=document.createElement('div');list.className='hr-workspace-switch-list';
  const message=document.createElement('p');message.setAttribute('role','status');message.className='editor-muted';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Close';
  cancel.addEventListener('click',()=>dialog.close());
  const footer=document.createElement('footer');footer.className='hr-room-library-footer';const actions=document.createElement('div');actions.className='editor-actions hr-room-library-actions';actions.append(cancel);footer.append(message,actions);
  dialog.append(header,list,footer);
  const onWorkspaceLabelChange=event=>{if(event.key===WORKSPACE_LABEL_KEY&&dialog.open&&!list.querySelector('.hr-workspace-rename'))refresh();};
  window.addEventListener('storage',onWorkspaceLabelChange);
  dialog.addEventListener('close',()=>{window.removeEventListener('storage',onWorkspaceLabelChange);dialog.remove();},{once:true});
  document.body.append(dialog);
  dialog.showModal();
  async function refresh(){
    const saved=await workspaceSession.list();
    if(!dialog.open)return;
    list.replaceChildren();
    if(!workspaceSession.exclusive){message.textContent='Workspace switching is unavailable in this browser. Your current records and draft recovery still work.';return;}
    const rows=saved.some(row=>row.current)?[...saved.filter(row=>row.current),...saved.filter(row=>!row.current)]:[{id:workspaceSession.id,current:true,payload:{records:tabs,activeId:activeTabId}},...saved];
    for(const row of rows){
      const chosen=row.payload.records.find(record=>record.id===row.payload.activeId);
      const activeName=chosen?.name?.trim()||chosen?.defaultName||'No active record';
      const name=row.title||'Current workspace';
      const button=document.createElement(row.current||row.active?'div':'button');if(button.tagName==='BUTTON')button.type='button';button.className='hr-workspace-switch-row';button.dataset.workspaceState=row.current?'current':row.active?'active':'available';
      const title=document.createElement('span');title.textContent=name;
      const count=row.payload.records.length;
      const detail=document.createElement('small');detail.textContent=[count+' '+(count===1?'record':'records'),activeName].filter(Boolean).join(' · ');
      const meta=document.createElement('span');meta.className='hr-workspace-switch-heading';meta.append(title);
      if(row.current)button.setAttribute('aria-current','true');
      else if(row.active){const badge=document.createElement('span');badge.className='hr-badge';badge.textContent='Active in another tab';meta.append(badge);}
      button.append(meta,detail);
      if(!row.current&&!row.active)button.addEventListener('click',async()=>{
        button.disabled=true;flushRecordWorkspace();captureWorkspaceView();persistRecords();
        if(!lastWorkspacePersistOk){message.textContent='Could not save this workspace. Save your records before switching.';button.disabled=false;return;}
        if(!await workspaceSession.prepareSwitch(row.id)){message.textContent='That workspace is no longer available for switching.';refresh();return;}
        location.reload();
      });
      const line=document.createElement('div');line.className='hr-workspace-switch-line';line.append(button);
      const rename=document.createElement('button');rename.type='button';rename.textContent='Rename';rename.setAttribute('aria-label','Rename '+name);
      rename.addEventListener('click',()=>{
        const edit=document.createElement('div');edit.className='hr-workspace-rename';
        const input=document.createElement('input');input.type='text';input.maxLength=80;input.setAttribute('aria-label','Workspace name');input.value=row.customName||'';input.placeholder=name;
        const save=document.createElement('button');save.type='button';save.textContent='Save';
        const abort=document.createElement('button');abort.type='button';abort.textContent='Cancel';
        const finish=async()=>{if(save.disabled)return;save.disabled=abort.disabled=true;if(await workspaceSession.rename(row.id,input.value)){refreshWorkspaceName();await refresh();message.textContent='Workspace name saved.';}else{message.textContent='Could not rename this workspace.';save.disabled=abort.disabled=false;}};
        save.addEventListener('click',finish);abort.addEventListener('click',()=>refresh());input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();finish();}});
        edit.append(input,save,abort);line.replaceChildren(edit);input.focus();input.select();
      });line.append(rename);list.append(line);
    }
  }
  // Save the current list/view first, so the row reflects the visible workspace.
  flushRecordWorkspace();captureWorkspaceView();persistRecords();
  await refresh();
}

function openDraftRecovery(){
  const dlg=$("web-recover-drafts"),list=$("recover-draft-records"),recover=$("recover-draft-submit"),error=$("recover-draft-error"),count=$("recover-draft-count");
  let snapshots=[];error.textContent="";
  try{snapshots=listDraftSnapshots(localStorage,{currentId:draftSession.id});}
  catch(cause){error.textContent=cause.message;}
  const groups=draftRecoveryGroups(snapshots),rows=groups.flatMap(g=>g.rows),selected=new Set();
  const make=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text)n.textContent=text;return n;};
  function update(){
    count.textContent=selected.size+" selected";
    recover.disabled=!selected.size;
    recover.textContent=selected.size?"Recover "+selected.size+" "+(selected.size===1?"draft":"drafts"):"Recover selected drafts";
  }
  list.replaceChildren();
  if(!rows.length)list.append(make("p","hr-recover-empty","No recent closed records or recoverable browser-session drafts."));
  for(const group of groups){
    const section=make("section","hr-recover-group"),header=make("h3","hr-recover-group-title",group.label);
    section.append(header);
    for(const {snapshot,item,key} of group.rows){
      const label=make("label","hr-recover-record"),checkbox=make("input");checkbox.type="checkbox";checkbox.value=key;
      const text=make("span","hr-recover-row-text"),title=make("span","hr-recover-record-name",item.name||item.record.id);
      const date=new Date(snapshot.updated),source=snapshot.kind==="closed-record"?"Closed record":snapshot.closed?"Closed session":"Browser snapshot";
      const detail=make("span","hr-recover-record-detail",[item.record.id.toUpperCase(),source,date.toLocaleString([], {month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})].join(" · "));
      text.append(title,detail);label.append(checkbox,text);section.append(label);
      checkbox.addEventListener("change",()=>{if(checkbox.checked)selected.add(key);else selected.delete(key);update();});
    }
    list.append(section);
  }
  recover.onclick=()=>{
    const chosen=rows.filter(row=>selected.has(row.key));
    if(!chosen.length)return;
    error.textContent="";
    try{
      if(tabs.length+chosen.length>maxTabs)throw new Error("Close some current records or select fewer drafts; the editor supports "+maxTabs+" open tabs.");
      const cleaned=chosen.map(({snapshot,item})=>({snapshot,item,record:cleanState(item.record),gain:validateProfile(item.roomGain)}));
      for(const {item,record,gain} of cleaned){
        const root=(item.name||record.id).slice(0,105)+" (recovered)";
        let name=root;for(let n=2;tabs.some(t=>visibleTabName(t)===name);n++)name=root+" "+n;
        addRecordTab(record,{name,defaultName:name,comments:item.comments||"",roomGain:gain,dirty:true,libraryLink:null});
      }
      // Consume only the chosen records from closed snapshots, after verified
      // persistence of all recovered copies. Other sessions/drafts stay intact.
      const kept=persistRecords()&&(lastWorkspacePersistOk||lastDraftPersistOk);
      if(kept)for(const snapshot of snapshots.filter(s=>s.closed)){
        const ids=new Set(chosen.filter(r=>r.snapshot.id===snapshot.id).map(r=>r.item.id));
        if(ids.size)consumeRecoveredDrafts(localStorage,snapshot,ids);
      }
      dlg.close();status("Opened "+chosen.length+" recovered "+(chosen.length===1?"draft":"drafts")+". Existing records and the library were not changed.");
    }catch(cause){error.textContent=cause.message;}
  };
  update();dlg.showModal();
}
function schedulePersist(){
  if(persistTimer) clearTimeout(persistTimer);
  persistTimer=setTimeout(persistRecords,220);
}
function editorScroller(){
  const target=$('editor');
  return getComputedStyle(target).overflowY==='auto'?target:target.closest('.editor-pane');
}
function flushRecordWorkspace(){
  const input=document.activeElement;
  if(input&&input.matches?.('#editor input,#editor select,.hr-record-tab-rename'))input.blur();
  checkpointTab();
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
function currentGraphImageResponseKey(){
  const tab=activeTab();
  if(!tab)return null;
  const comparison=inlineGraphs()?inlineCompare:tab.kind==='comparison'?tab:null;
  const records=comparison
    ?selectionFor(comparison.selectedIds).map(id=>tabs.find(t=>t.id===id)).map(t=>[t.id,t.generation||0,visibleTabName(t)])
    :[[tab.id,tab.generation||0]];
  return graphImageResponseKey({viewId:comparison?.id??tab.id,comparisonVersion:comparison?compareVersion:null,
    records,bandKey:bandKey(),maximumOutputOptions});
}
function graphImageResponseReady(){
  return isGraphImageResponseReady(paintedGraphImageResponseKey,currentGraphImageResponseKey(),$('calculation-indicator').dataset.active==='true');
}

function scheduleInlineComparison(delay=0){
  clearTimeout(inlineCompareTimer);
  if(!inlineGraphs())return;
  // Invalidate running graph work immediately, not when the replacement timer fires.
  ++compareVersion;
  if(delay){showCalculating(true);inlineCompareTimer=setTimeout(()=>runComparison(inlineCompare),delay);}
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
    const result=await workerCall('solve',{...record,displayBand:band,...(Object.values(record.portLossEstimate??{}).some(x=>x.enabled)&&maximumOutputOptions.enabled?{_portLossMaximumOptions:{...maximumOutputOptions}}:{})});
    if(result?.error)throw new Error(result.error);
    if(!Array.isArray(result?.freq)||!result.freq.length||!result.charts)
      throw new Error('No response was returned.');
    updatePowerComparison(tab.record,result);
    updateGroupDelay(result);
    updateMaximumSpl(tab.record,result);
    const xmax=driverXmax(record);if(xmax!==undefined)result.xmaxMm=xmax;
    const xmech=driverXmech(record);if(xmech!==undefined)result.xmechMm=xmech;
    if(record.driveLimit&&record.driveLimit.rangeEnabled!==false)result.driveLimit={min:record.driveLimit.min,max:record.driveLimit.max};
    if(tabs.includes(tab)&&(tab.generation||0)===generation&&key===bandKey()){rememberResult(tab,result,key);if(activeTab()===tab)editor?.setPortLossResults(result.portLossEstimates);}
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
  const imageKey=currentGraphImageResponseKey();
  if(tab.comparisonResult?.signature===signature){
    const {out,count,singleLabel}=tab.comparisonResult;
    showComparison(tab,out,count,[],singleLabel,imageKey);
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
    showComparison(tab,out,results.length,failures,singleLabel,imageKey);
  }catch(e){
    if(!valid())return;
    if(inline)inlineCompare.hasPlot=false;
    plots.render(null,'Change the selected records or graph frequency range.');
    const message=e.message||'Comparison unavailable.';
    update(message,true);status(inline?message:'Comparison needs attention.',true);
  }finally{if(valid())showCalculating(false);}
}
function showComparison(tab,out,count,failures=[],singleLabel=null,imageKey=null){
  const inline=tab===inlineCompare;
  if(inline)inlineCompare.hasPlot=true;
  paintedGraphImageResponseKey=null;
  plots.render(out);restorePendingGraphView(true);
  paintedGraphImageResponseKey=failures.length?null:imageKey;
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
  cancelDeferredModel();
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
  $('clear-room-gain').hidden=true;
  const pane=editorScroller();
  if(pane) pane.scrollTop=tab.scrollTop||0;
  renderRecordTabs();schedulePersist();scheduleInlineComparison();
}
function closeRecordTab(id,anchor){
  const tab=tabs.find(t=>t.id===id);if(!tab)return;
  if(tab.id===activeTabId)flushRecordWorkspace();
  if(!hasUnsavedRecords([tab]))return finishCloseRecordTab(tab);
  const trigger=anchor||recordTabUI?.closeAnchor(id);
  if(!trigger||!closePrompt){status("Could not open the record close confirmation.",true);return;}
  const stillValid=()=>tabs.includes(tab)&&tab.kind!=="comparison";
  const checkpoint=record=>{if(activeTab()===record)checkpointTab();};
  const closeClean=record=>{if(tabs.includes(record)&&!record.dirty)finishCloseRecordTab(record);};
  closePrompt.open(trigger,{
    text:"Save changes to "+visibleTabName(tab)+" before closing?",
    confirmLabel:"Save",destructiveConfirm:false,stillValid,
    confirm:()=>withRecordLibraryWrite(()=>{if(!stillValid())return;return saveRecordThenClose(tab,{
      checkpoint,saveLinked:record=>{const saved=saveLinkedTab(record);finishLibrarySave();status("Saved "+saved.name+" to the local record library.");},
      openFirstSave:(record,afterSave)=>openSaveAs({initialSave:true,sourceTab:record,afterSave}),
      closeClean
    });}),
    discard:()=>discardRecordThenClose(tab,{
      checkpoint,archive:record=>saveClosedRecordDraft(localStorage,record),
      closeClean,closeArchived:record=>finishCloseRecordTab(record,true)
    })
  });
}
function finishCloseRecordTab(tab,archived=false){
  const id=tab.id,i=tabs.findIndex(t=>t===tab);
  if(i<0)return;
  if(hasUnsavedRecords([tab])&&!archived)throw new Error("Unsaved work must be saved or discarded before closing.");
  tabs.splice(i,1);
  inlineCompare.selectedIds=selectionFor(inlineCompare.selectedIds);
  for(const t of tabs) if(t.kind==='comparison')t.selectedIds=selectionFor(t.selectedIds);
  if(id===activeTabId){
    ++compareVersion;
    cancelDeferredModel();activeTabId=null;current=null;roomGain=null;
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
function editRecordLibraryDetails(id){
  const tab=tabs.find(t=>t.id===id);
  if(!tab||tab.kind==="comparison")return;
  const link=normalizeLibraryLink(tab.libraryLink);
  if(!link){
    if(activeTab()!==tab)selectRecordTab(tab.id);
    openSaveAs({initialSave:true});return;
  }
  // Other open copies with the same library link must remain independent.
  // Block rather than silently overwrite their metadata or invalidate autosave.
  const otherTabs=()=>tabs.filter(t=>t!==tab);
  const blocked=()=>replacementBlockReason(link,otherTabs(),tab.id);
  if(blocked())throw new Error("Close the other open copy of this record before editing its saved details.");
  const stillValid=()=>tabs.includes(tab)&&JSON.stringify(normalizeLibraryLink(tab.libraryLink))===JSON.stringify(link)&&!blocked();
  fileActions.openRecordEdit({
    link,stillValid,
    save:({name,comments})=>{
      if(!stillValid())throw new Error("The linked record or open tabs changed. Reopen Edit.");
      const saved=editLinkedRecordMetadata(localStorage,link,{name,comments});
      tab.name=saved.name;tab.comments=saved.meta.comments;tab.libraryLink=recordLibraryLink(saved);
      delete tab.autosaveBlocked;
      // Preserve dirty geometry and history. Only explicit metadata changed.
      finishLibrarySave();
      if(inlineCompare.selectedIds.includes(id))scheduleInlineComparison(120);
      status("Updated "+saved.name+" in the record library."+(tab.dirty?" Other unsaved changes were not saved.":""));
    }
  });
}
const bandKey=()=>JSON.stringify([graphAxes.frequency,
  maximumOutputOptions.enabled&&normalTabs().some(t=>Object.values(t.record?.portLossEstimate??{}).some(x=>x.enabled))?maximumOutputOptions:null]);
function stopWaiting(){
  stateRevision++;
  if(timer) clearTimeout(timer);
  requested=null;
  showCalculating(false);
}
function showResult(result){
  const impedance=(result.charts.impedance||[]).find(trace=>trace.id==='impedance');
  const minimum=(impedance?.values||[]).reduce((min,v)=>Number.isFinite(v)&&v>0?Math.min(min,v):min,Infinity);
  if(!current?.stockReadOnly){editor?.setImpedanceMinimum(minimum);editor?.setPortLossResults(result.portLossEstimates);}
  if(inlineGraphs())return;
  const shown=roomResponseView(maximumOutputView(result,maximumOutputOptions,current),roomGain);
  const imageKey=currentGraphImageResponseKey();
  paintedGraphImageResponseKey=null;
  plots.render(shown);restorePendingGraphView(true);
  paintedGraphImageResponseKey=imageKey;
  plots.refreshImageExportButtons();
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
function changed(state,options){return perfTime("record edit",()=>changedImpl(state,options));}
function changedImpl(state,{estimateOnly=false,autoDepthFit=null,autoDepthFailure=null,topologyChange=false,fitRecommendation=false,presentationOnly=false}={}) {
  const next=structuredClone(state);
  const template=chooseTemplate(next);
  if(!template) return;
  if(presentationOnly){
    current=next;const tab=activeTab();
    if(tab){tab.record=current;tab.dirty=true;}
    fileActions?.noteState(current);syncMenu();updateSchematic();renderRecordTabs();schedulePersist();
    return;
  }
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
    tab.record=current;tab.autoDepthFit=autoDepthFit;tab.autoDepthFailure=autoDepthFailure;
    if(!loadingRecord){tab.dirty=true;tab.cached=null;tab.generation=(tab.generation||0)+1;}
  }
  if(created)fileActions?.restoreHistory(null);
  else if(!loadingRecord)fileActions?.noteState(current,{allowTopologyChange:topologyChange,forceBoundary:fitRecommendation});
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
  plots?.refreshImageExportButtons();
  if(!active)deferredModel.wake();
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
    status(String(error.message || error).replace(/^ValueError:\s*/,''),true);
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
    $('clear-room-gain').hidden=true;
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
  try{editor.newRecord();}catch(error){newPending=false;throw error;}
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
  return createProjectFile({record:current,template:chooseTemplate(current),info,roomGain,
    name:copyInfo?copyInfo.name:visibleTabName(tab)});
}
async function handleSharedAction(action,payload={}) {
  if(action==='set-theme')return setTheme(payload.theme);
  if(action==='new-record')return startNewRecord();
  if(action==='open-project'){
    const data=readProjectFile(payload.text);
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
    const saved=saveImportedRoomProfile(result.profile,localStorage,{source:"Local file"});
    setProfile(saved,payload.tabId);
    return {warnings:result.warnings||[]};
  }
  if(action==='clear-room-gain'){setProfile(null);return {};}
  if(action==='export-hr-record'||action==='export-akabak'){
    ensureCurrent();
    if(current.signal)throw new Error('This export does not preserve Signal settings. Export the current record in Extended format, or clear Signal first.');
    if(current.drivers && action==='export-akabak')
      throw new Error('AkAbak export does not support this driver arrangement. Export the current record in Extended format to keep the full project.');
    if(current.driverInputs?.missing?.length||current.driverInputs?.errors?.length)
      throw new Error('Complete the driver parameters before exporting.');
    const tab=activeTab(),record=current,name=visibleTabName(tab),isStock=action==='export-hr-record';
    const warnings=legacyExportWarnings({record,roomGain,comments:tab?.comments,format:isStock?'stock':'akabak'});
    // AkAbak 2.1 text is ASCII; keep the original download filename, but
    // normalize a non-ASCII comment/header rather than corrupting its format.
    const nativeName=isStock?name:name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e]/g,'?');
    if(!isStock&&nativeName!==name)warnings.push('The AkAbak script header uses an ASCII version of the record name.');
    const result=await exchange(isStock?'export-stock':'export-akabak',{state:isStock?stockExportVariant(record):record,filename:name,name:nativeName});
    return {...result,warnings:[...(result.warnings||[]),...warnings]};
  }
  const result=await fileActions?.handle(action,payload);
  if(result!=null){syncMenu();return result;}
  if(action==='record-editor'){
    showEditorInputs();return {};
  }
  throw new Error('This menu action is unavailable.');
}
const importActions=new Set(['open-project','import-hr-record','import-hr-driver']);
function pickFile(action,onReturn=null) {
  const input=$('web-file-input');
  pickerAction=action;pickerTabId=activeTabId;pickerDriverReturn=onReturn;
  input.accept={'open-project':'.hrgui.json,.json,application/json',
    'import-hr-record':'.txt,.hr,text/plain','import-hr-driver':SUPPORTED_DRIVER_EXTENSIONS.join(','), 'import-room-gain':'.txt,.csv,.frd,.dat,text/plain'}[action];
  input.value='';
  input.click();
}
const rememberedImportPickers={
  'import-hr-record':{id:'hornresp-records',description:'Hornresp records',extensions:['.txt','.hr']},
  'import-hr-driver':{id:'hornresp-drivers',description:'Driver parameter files',extensions:SUPPORTED_DRIVER_EXTENSIONS},
};
async function openImportPicker(action,onReturn=null) {
  const spec=rememberedImportPickers[action];
  if(!spec||typeof window.showOpenFilePicker!=='function')return pickFile(action,onReturn);
  const tabId=activeTabId;
  pickerAction=action;
  let handle, fallback=false;
  try{
    [handle]=await window.showOpenFilePicker({id:spec.id,types:[
      {description:spec.description,accept:{'text/plain':spec.extensions}}
    ]});
  }catch(error){
    if(error?.name==='AbortError'){onReturn?.();return;}
    if(error?.name==='SecurityError')fallback=true;
    else throw error;
  }finally{
    pickerAction='';
  }
  if(fallback)return pickFile(action,onReturn);
  if(handle)await loadSelectedFile(await handle.getFile(),action,tabId,onReturn);else onReturn?.();
}
async function loadSelectedFile(file,action,tabId,onReturn=null) {
  if(!file||!importActions.has(action)){onReturn?.();return;}
  if(file.size>maxImportBytes)throw new Error('This file exceeds the 10 MB import limit.');
  const bytes=await file.arrayBuffer();
  let text;
  const head=new Uint8Array(bytes,0,Math.min(bytes.byteLength,2));
  try {
    const encoding=head[0]===0xff && head[1]===0xfe ? 'utf-16le'
      : head[0]===0xfe && head[1]===0xff ? 'utf-16be' : 'utf-8';
    text=new TextDecoder(encoding,{fatal:true}).decode(bytes);
  }
  catch { text=new TextDecoder('windows-1252').decode(bytes); }
  if(text.includes('\0'))throw new Error('Choose a supported text file, not a binary file.');
  if(action==='import-hr-driver'){
    const driver=parseLocalDriver(text,file.name);
    await handleSharedAction(action,{driver,sourceFormat:driver.sourceFormat,warnings:driver.warnings,onReturn});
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
      setPrimarySystemHighpass(raw.system,highpass);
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
    const id=activeTabId,signalRecord=editor.getRecordIdentity();
    const isCurrent=()=>id===activeTabId&&signalRecord===editor.getRecordIdentity();
    showSignal($('web-signal'),{record:current,undoOwner:signalRecord,isCurrent,getCurrentSignal:()=>current.signal,apply:signal=>{
      if(!isCurrent())throw new Error('The active record changed. Reopen Signal to edit it.');
      editor.setSignal(signal);
    }});
    return;
  }
  if(action==='compare-records'){setInlineCompare(true);return;}
  if(action==='graph-axes'){
    showGraphAxes({getAxes:()=>graphAxes,applyAxes:applyManualGraphAxes,setStatus:status,frequencyLimits:mainGraphFrequencyLimits(sub10Enabled)});return;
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
  if(action==='switch-workspace')return openWorkspaceSwitcher();
  if(action==='room-library'){
    const id=activeTab()?.kind==="comparison"?null:activeTab()?.id??null;
    const open=(selectedId=null,editDetailsDraft=null,notice="",returnState=null)=>{
      const t=tabs.find(t=>t.id===id);if(id&&!t)throw new Error('The destination record was closed.');
      openRoomLibrary({profile:t?.roomGain??null,storage:localStorage,selectedId,editDetailsDraft,notice,returnState,onLibraryChange:()=>editor?.setRoomResponseControls(),
        apply:t?profile=>{if(!tabs.some(t=>t.id===id))throw new Error('The destination record was closed.');setProfile(profile,id);}:null,
        detach:t?()=>setProfile(null,id):null,
        importLocal:async(localMode,priorSelection,browseState)=>{
          if(localMode==='one'){
            let importedId=null,notice="";
            try{
              const file=await pickDirectLocalRoomFile();
              if(file){
                const result=prepareDirectLocalRoomProfile(await readLocalRoomFiles(file));
                const saved=saveRoomProfile(result.profile,localStorage,{source:"Local file",category:"other"});importedId=saved.id;editor?.setRoomResponseControls();
                notice=result.warnings.join(" ");
                status("Imported "+saved.name+" into the room profile library.");
              }
            }catch(error){notice=error.message;}
            if(!id||tabs.some(t=>t.id===id))open(importedId??priorSelection,null,notice,{...browseState,reveal:!!importedId});
            return;
          }
          const dlg=$('web-rew-room-gain');let importedId=null;
          dlg.addEventListener('close',()=>{if(!id||tabs.some(t=>t.id===id))open(importedId??priorSelection,null,"",{...browseState,reveal:!!importedId});},{once:true});
          showRewRoomGain(dlg,{localImport:true,localMode,getSyncTrace:()=>syncTraceEnabled,getValueFormat:()=>graphValueFormat,getGraphPrecision:()=>graphPrecisionSettings,getAllowSub10:()=>sub10Enabled,apply:profile=>{
            if(!validateProfile(profile))throw new Error('The local files contain no usable room response.');
            const saved=saveRoomProfile(profile,localStorage,{source:"Local file",category:"other"});importedId=saved.id;editor?.setRoomResponseControls();
            status('Imported '+saved.name+' into the room profile library.');
          }});
        },
        editRew:(entry,draft=null,browseState)=>{
          const details=draft??{name:entry.name,category:entry.category,notes:entry.notes};
          const dlg=$('web-rew-room-gain');let savedId=null;
          dlg.addEventListener('close',()=>{if(!id||tabs.some(t=>t.id===id))open(savedId??entry.id,savedId?null:draft,"",{...browseState,reveal:!!savedId});},{once:true});
          showRewRoomGain(dlg,{editSession:entry.rewEdit,getSyncTrace:()=>syncTraceEnabled,getValueFormat:()=>graphValueFormat,getGraphPrecision:()=>graphPrecisionSettings,getAllowSub10:()=>sub10Enabled,apply:profile=>{
            if(!validateProfile(profile))throw new Error('The edited transfer function is invalid.');
            const notes=details.notes===entry.notes&&entry.notes===entry.rewEdit.processingNotes?(profile.notes??''):details.notes;
            const updated=saveRoomProfile(profile,localStorage,{id:entry.id,name:details.name,category:details.category,notes,source:entry.source});savedId=updated.id;editor?.setRoomResponseControls();
          }});
        },
        importRew:(priorSelection,browseState)=>{
          const dlg=$('web-rew-room-gain');let importedId=null;
          dlg.addEventListener('close',()=>{if(!id||tabs.some(t=>t.id===id))open(importedId??priorSelection,null,"",{...browseState,reveal:!!importedId});},{once:true});
          showRewRoomGain(dlg,{getSyncTrace:()=>syncTraceEnabled,getValueFormat:()=>graphValueFormat,getGraphPrecision:()=>graphPrecisionSettings,getAllowSub10:()=>sub10Enabled,apply:profile=>{
            if(!validateProfile(profile))throw new Error('REW returned no usable room gain.');
            const saved=saveRoomProfile(profile,localStorage,{source:"REW",category:"other"});importedId=saved.id;editor?.setRoomResponseControls();
            status('Imported '+saved.name+' into the room profile library.');
          }});
        }
      });
    };
    open();return;
  }
  if(importActions.has(action))return openImportPicker(action);
  if(action==='save-project')return manualSave();
  if(action==='collect-project')return openSaveAs();
  if(action==='export-current-record'){
    ensureCurrent();
    flushRecordWorkspace();
    const tab=activeTab();
    const name=download(projectPayload({name:visibleTabName(tab),comments:tab.comments}));
    status('Downloaded '+name+'. The local library is unchanged.');return;
  }
  if(action==='export-hr-record'||action==='export-akabak'){
    const data=await handleSharedAction(action);
    const name=download(data);
    status('Downloaded '+name+'.'+(data.warnings?.length?' '+data.warnings.join(' '):''),false,{persistent:!!data.warnings?.length});return;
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
  e.dataset.previewBranch || /^Branch preview: [a-z0-9-]+ · [a-f0-9]{7}$/.test(e.textContent.trim()) ||
  e.classList.contains('hr-preview-banner'));
function showPreviewUpdate(next) {
  const match=previewBanner();
  if(!match)return;
  if(match.querySelector('.hr-preview-notice'))return;
  const branch=match.dataset.previewBranch||match.textContent.match(/^Branch preview: ([a-z0-9-]+)/)?.[1]||'branch';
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
const responseScrollPane=$('response-scroll-pane');
const jumpToTop=$('jump-system-model');
const responseNavigation=$('response-navigation');
const responseHeader=$('response-controls');
const independentResponseScroll=()=>matchMedia('(min-width:1001px) and (min-height:650px)').matches;
// A tab's working view is deliberately not a preference or record edit.
const viewSessionKey='hornresp.preview.workspace-view.v1';
let priorView=workspaceSession.view;try{if(!priorView&&!workspaceSession.switched)priorView=JSON.parse(sessionStorage.getItem(viewSessionKey)||'null');}catch{}
let viewLastActive=Date.now(),viewTimer=null,hiddenSince=null,pendingGraphView=null;
function captureWorkspaceView(){
  if(initializing||!activeTabId)return;
  const inspector=current&&!current.stockReadOnly?editor?.getInspectorView?.():null;
  const value={
    activeId:activeTabId,lastActive:viewLastActive,inspector,
    graphs:pendingGraphView?.id===activeTabId?pendingGraphView.graphs:responseScrollPane.scrollTop,
    page:pendingGraphView?.id===activeTabId?pendingGraphView.page:window.scrollY
  };
  try{sessionStorage.setItem(viewSessionKey,JSON.stringify(value));}catch{}
  workspaceSession.saveView(value);
}
function scheduleWorkspaceView(event){
  if(initializing||document.hidden)return;
  if(event?.isTrusted&&event.type!=='scroll')pendingGraphView=null;
  viewLastActive=Date.now();
  clearTimeout(viewTimer);viewTimer=setTimeout(captureWorkspaceView,150);
}
function restorePendingGraphView(final=false){
  if(!pendingGraphView)return;
  requestAnimationFrame(()=>{
    const state=pendingGraphView;if(!state||state.id!==activeTabId){pendingGraphView=null;return;}
    responseScrollPane.scrollTop=state.graphs;
    if(state.page)window.scrollTo({top:state.page,behavior:'instant'});
    if(final||(responseScrollPane.scrollTop>=state.graphs-1&&window.scrollY>=state.page-1)){pendingGraphView=null;captureWorkspaceView();}
  });
}
function restoreWorkspaceView(state){
  if(current&&!current.stockReadOnly)editor?.restoreInspectorView?.(state.inspector);
  pendingGraphView={id:activeTabId,graphs:state.graphs,page:state.page};
  if(!state.page)window.scrollTo({top:0,behavior:'instant'});
  restorePendingGraphView(false);
}
function restoreInitialWorkspaceView(){
  const navigation=performance.getEntriesByType('navigation')[0];
  const versionRefresh=new URL(location.href).searchParams.has('preview');
  const state=resolveWorkspaceView(priorView,{activeId:activeTabId,reload:navigation?.type==='reload'||versionRefresh||workspaceSession.switched,discarded:document.wasDiscarded});
  restoreWorkspaceView(state);priorView=null;
}
for(const event of ['pointerdown','keydown','wheel','input'])document.addEventListener(event,scheduleWorkspaceView,{passive:true,capture:true});
document.addEventListener('scroll',scheduleWorkspaceView,{passive:true,capture:true});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){hiddenSince=Date.now();captureWorkspaceView();return;}
  const stale=hiddenSince!==null&&Date.now()-hiddenSince>WORKSPACE_VIEW_IDLE_MS;
  hiddenSince=null;viewLastActive=Date.now();
  // Never interrupt a dialog or an active edit on a tab brought forward.
  if(stale&&!initializing&&!document.querySelector('dialog[open]')&&!document.activeElement?.matches('input,textarea,select,[contenteditable]'))
    restoreWorkspaceView(resolveWorkspaceView(null,{activeId:activeTabId}));
  scheduleWorkspaceView();
});
window.addEventListener('pagehide',captureWorkspaceView);

function updateJumpToTop(){
  const rect=responseScrollPane.getBoundingClientRect();
  const pageScrolled=!independentResponseScroll()&&rect.top<0&&rect.bottom>0;
  responseNavigation.hidden=!(responseScrollPane.scrollTop>8||pageScrolled);
}
responseScrollPane.addEventListener('scroll',updateJumpToTop,{passive:true});
window.addEventListener('scroll',updateJumpToTop,{passive:true});
window.addEventListener('resize',updateJumpToTop,{passive:true});
jumpToTop.addEventListener('click',()=>{
  if(independentResponseScroll())responseScrollPane.scrollTo({top:0,behavior:'auto'});
  else responseHeader.scrollIntoView({block:'start',behavior:'auto'});
  responseScrollPane.focus({preventScroll:true});
  updateJumpToTop();
});
updateJumpToTop();
$('model-prefer-labyrinth-ports').addEventListener('click',e=>{
  // A real button receives focus directly: no label/checkbox handoff
  // can close the focus-dismissed System Model menu before activation.
  preferLabyrinthPorts=!preferLabyrinthPorts;
  e.currentTarget.setAttribute('aria-checked',String(preferLabyrinthPorts));
  saveLocal(preferLabyrinthPortsKey,String(preferLabyrinthPorts));updateSchematic();
});
for(const [id,view] of [['model-compact','compact'],['model-acoustic','acoustic']]){
  $(id).addEventListener('click',()=>{
    if(experimentalView===view)return;
    experimentalView=view;saveLocal('hornresp.preview.experimental-view.v1',view);
    updateExperimentalPreferences();updateSchematic();
  });
}
for(const view of ['geometry','topology']){
  $('model-'+view).addEventListener('click',()=>{
    if(modelView===view)return;
    applyModelPresentation(view);
  });
}
updateUnitPresetLabels();
$('web-file-input').addEventListener('change',event=>{
  const file=event.currentTarget.files[0], action=pickerAction, id=pickerTabId,onReturn=pickerDriverReturn;
  pickerAction='';pickerTabId=null;pickerDriverReturn=null;
  loadSelectedFile(file,action,id,onReturn).catch(error=>{if(onReturn)onReturn(null,error?.message||String(error));else status(error?.message||String(error),true);});
});
$('web-file-input').addEventListener('cancel',()=>{const onReturn=pickerDriverReturn;pickerAction='';pickerTabId=null;pickerDriverReturn=null;onReturn?.();});
$('clear-room-gain')?.addEventListener('click',()=>setProfile(null));
$('wizard').addEventListener('close',()=>{newPending=false;});
document.addEventListener('visibilitychange',checkForUpdate);
addEventListener('pagehide',()=>{if(recordTabUI){
  flushRecordWorkspace();persistRecords({closing:true});
}workspaceSession.close();});
// A cached document released its ownership on pagehide. Re-enter through
// startup before permitting edits, rather than writing through a stale claim.
addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
setInterval(checkForUpdate,20000);
noteLoadedPreview();
checkForUpdate();
enableDesktopWheel();
const {enableNumericCommit}=await import(moduleUrl("numeric-commit.js"));
enableNumericCommit();
// Compress just a nearly fitting inspector, never clip a genuinely long form.
const editorViewport=$('editor');
let compactFrame=0;
function scheduleInspectorFit(){
  if(compactFrame)return;
  compactFrame=requestAnimationFrame(()=>{
    compactFrame=0;
    editorViewport.removeAttribute('data-near-fit');
    const enclosure=!!editorViewport.querySelector('.editor-inspector-panel[id$="-inspector-enclosure"]:not([hidden])');
    if(shouldCompactInspector({desktop:matchMedia('(min-width:1001px) and (min-height:650px)').matches,
      experimental:modelView==='geometry',enclosure,clientHeight:editorViewport.clientHeight,
      scrollHeight:editorViewport.scrollHeight}))editorViewport.dataset.nearFit='true';
  });
}
new MutationObserver(scheduleInspectorFit).observe(editorViewport,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
if(typeof ResizeObserver==='function')new ResizeObserver(scheduleInspectorFit).observe(editorViewport);
addEventListener('resize',scheduleInspectorFit);
const shortcutSettings=createShortcutSettings(document);
let sendingRew=false;
createWebContextMenu({
  selectRecordTab:id=>recordTabUI?.selectTab(id),renameRecordTab:id=>recordTabUI?.renameTab(id),editRecordTab:editRecordLibraryDetails,
  run:browserRun,setStatus:status,
  workspaceState:()=>({ready:!!recordTabUI,hasRecord:!!current,...fileActions?.availability?.()}),
  describeGraph:panel=>{
    const graph=plots?.contextFor(panel.dataset.panel);if(!graph)return graph;
    const selected=inlineGraphs()?selectionFor(inlineCompare.selectedIds):[];
    const tab=selected.length===1?tabs.find(t=>t.id===selected[0]):activeTab();
    return {...graph,recordName:responseExportName(),recordNotes:selected.length>1||tab?.kind==='comparison'?'':tab?.comments??''};
  },
  canExportGraphImage:(_panel,graph)=>graph.rewGraph||graphImageResponseReady(),
  canSendToRew:(_panel,graph)=>rewCurves(graph).length>0,
  canExportCurve:graph=>{try{return curveFiles(graph).length>0;}catch{return false;}},
  exportCurve:graph=>{
    if(!graph.rewGraph)requireResponseReady();const name=graph.rewGraph?'Room profile':responseExportName(),files=curveFiles(graph,{name});
    if(!files.length)throw new Error('No compatible response curves available.');
    status('Downloaded '+download(files.length===1?files[0]:zipResponseFiles(files,name+' - '+graph.id))+'.');
  },
  sendToRew:async(_panel,graph)=>{
    if(sendingRew)throw new Error('A REW import is already in progress.');
    const only=inlineGraphs() ? selectionFor(inlineCompare.selectedIds) : [];
    const tab=only.length===1 ? tabs.find(t=>t.id===only[0]) : activeTab();
    sendingRew=true;
    status('Sending the calculated response to REW…',false,{persistent:true});
    try {await sendRewGraph(graph,{recordName:graph.rewGraph?'Room profile':tab?visibleTabName(tab):'Hornresp simulation',status});}
    finally {sendingRew=false;}
  },
  downloadGraphCsv:(graph,csv)=>{
    if(!graph.rewGraph)requireResponseReady();
    status('Downloaded '+download({suggestedName:(graph.rewGraph?'Room profile':responseExportName())+' - '+graph.label+'.csv',text:csv})+'.');
  },
  editGraphAxes:(_panel,graph,returnFocus,axis)=>{if(graph?.canEditAxes)showGraphAxes({
    getAxes:()=>graphAxes,applyAxes:applyManualGraphAxes,setStatus:status,panel:graph.id,unit:graph.unit,returnFocus,axisOnly:axis==='x'?'x':"vertical",frequencyLimits:mainGraphFrequencyLimits(sub10Enabled)
  });},
  resetSharedFrequency:()=>{const next=normalizeAxes(graphAxes);next.frequency={...DEFAULT_FREQUENCY_BAND};applyGraphAxes(next);status('Shared frequency range reset.');},
  resetGraphAxis:(_panel,graph)=>{
    if(!graph?.canEditAxes)return;
    const next=normalizeAxes(graphAxes);
    delete next.vertical[graph.id];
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
let settingsCategory='appearance';
function selectSettingsTab(which,focus=false){
 const tab=$('settings-tab-'+which);if(!tab||tab.hidden)which='appearance';
 settingsCategory=which;
 for(const button of settingsDialog.querySelectorAll('[role="tab"]')){const selected=button.id==='settings-tab-'+which;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;const panel=$(button.getAttribute('aria-controls'));panel.hidden=!selected;}
 settingsDialog.querySelector('.hr-settings-panels').scrollTop=0;
 if(focus)$('settings-tab-'+which).focus();
}
const settingsTabList=settingsDialog.querySelector('.hr-settings-tabs');
for(const button of settingsTabList.querySelectorAll('[role="tab"]'))button.addEventListener('click',()=>selectSettingsTab(button.id.replace('settings-tab-',''),true));
settingsTabList.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const visible=[...settingsTabList.querySelectorAll('[role="tab"]:not([hidden])')];const i=visible.indexOf(document.activeElement);if(i<0)return;e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?visible.length-1:(i+(e.key==='ArrowRight'?1:-1)+visible.length)%visible.length;selectSettingsTab(visible[n].id.replace('settings-tab-',''),true);});
function openAppSettings(){
  if(settingsDialog.open)return;
  updateUnitPresetLabels();
  $("settings-appearance").value=document.documentElement.dataset.theme;
  $("settings-model-view").value=modelView;
  updateExperimentalPreferences();
  $("settings-remember-graphs").checked=rememberGraphVisibility;
  $("settings-sub10").checked=sub10Enabled;
  refreshDisplayControls();
  selectSettingsTab(settingsCategory);settingsDialog.showModal();
}
$("open-app-settings").addEventListener("click",openAppSettings);
$("settings-unit-preset").addEventListener("change",e=>{
  chooseDisplayPreset(e.target.value);
});
$("settings-unit-scope").addEventListener("change",e=>{
  unitSettings=changeUnitScope(unitSettings,e.target.value);detachDisplayPreset();applyUnitsToUI();
});
$("settings-appearance").addEventListener("change",e=>setTheme(e.target.value));
$("settings-model-view").addEventListener("click",()=>applyModelPresentation(modelView==="geometry"?"topology":"geometry"));
$("settings-library-thumbnails").addEventListener("change",e=>{
  saveLocal(LIBRARY_THUMBNAILS_KEY,String(e.target.checked));
  e.target.checked=getLocal(LIBRARY_THUMBNAILS_KEY)==="true";
  window.dispatchEvent(new Event(LIBRARY_THUMBNAILS_CHANGE));
});
window.addEventListener("storage",e=>{
  if(e.key===ROOM_LIBRARY_KEY||e.key===null)editor?.setRoomResponseControls();
  if(e.key===LIBRARY_THUMBNAILS_KEY||e.key===null)$("settings-library-thumbnails").checked=getLocal(LIBRARY_THUMBNAILS_KEY)==="true";
});
$("settings-compact-cabinet").addEventListener("change",e=>applyCompactCabinet(e.target.checked));
$("settings-port-mouth-clearance").addEventListener("change",e=>applyPortRouting("mouthClearance",e.target.value));
$("settings-port-bend-run").addEventListener("change",e=>applyPortRouting("bendRun",e.target.value));
$("settings-advanced-enclosure").addEventListener("change",e=>applyAdvancedEnclosure(e.target.checked));
$("settings-port-control-style").addEventListener("change",e=>{
  portControlStyle=normalizePortControlStyle(e.target.value);
  saveLocal(portControlStyleKey,portControlStyle);
  editor?.refreshEnclosurePresentation();
});
$("settings-remember-graphs").addEventListener("change",e=>setRememberGraphs(e.target.checked));
$("settings-graph-value-format").addEventListener("change",e=>{graphValueFormat=e.target.value==='decimal'?'decimal':'engineering';detachDisplayPreset();updateUnitPresetLabels();plots?.refreshReadouts();});
for(const id of ['settings-unit-family','settings-precision-quantity','settings-precision-graph','settings-precision-axis'])$(id).addEventListener('change',refreshDisplayControls);
$('settings-unit-family-value').addEventListener('change',e=>{unitSettings=normalizeUnitSettings({...unitSettings,active:setUnitOverride($('settings-unit-family').value,unitSettings.active,null,e.target.value,'linked')});detachDisplayPreset();applyUnitsToUI();refreshDisplayControls();});
$('settings-input-precision').addEventListener('change',e=>{
 graphPrecisionSettings.inputDecimals=e.target.value==='auto'?'auto':Number(e.target.value);
 graphPrecisionSettings=normalizePrecision(graphPrecisionSettings);setNumericFieldPrecision(graphPrecisionSettings.inputDecimals);
 detachDisplayPreset();updateUnitPresetLabels();editor?.refreshEnclosurePresentation();refreshDisplayControls();
});
$('settings-precision-global').addEventListener('change',e=>changePrecision('global',e.target.value));
$('settings-precision-local').addEventListener('change',e=>changePrecision('local',e.target.value));
$('settings-preset-save').addEventListener('click',()=>{const name=$('settings-preset-name').value.trim();if(!name)return;if(['__proto__','constructor','prototype'].includes(name))return;displayPresets[name]={units:structuredClone(unitSettings),format:graphValueFormat,precision:structuredClone(graphPrecisionSettings)};selectedDisplayPreset=name;persistDisplay();updateUnitPresetLabels();refreshDisplayControls();});
$('settings-preset-delete').addEventListener('click',()=>{if(!selectedDisplayPreset)return;delete displayPresets[selectedDisplayPreset];selectedDisplayPreset=null;persistDisplay();updateUnitPresetLabels();refreshDisplayControls();});
$("settings-sub10").addEventListener("change",e=>{sub10Enabled=!!e.target.checked;saveLocal(sub10Key,String(sub10Enabled));applyGraphAxes(graphAxes);status(sub10Enabled?'Sub-10 Hz graph ranges enabled.':'Graph frequency minimum is 10 Hz.');});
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
      modelTile:$('system-model-pane'),settingsTrigger:$('open-graph-settings'),
      getImageExportReady:graphImageResponseReady,
      getRemember:()=>rememberGraphVisibility,setRemember:setRememberGraphs,getSyncTrace:()=>syncTraceEnabled,setSyncTrace:on=>{syncTraceEnabled=!!on;saveLocal(syncTraceKey,String(syncTraceEnabled));plots?.setAxes(graphAxes);},resetAxes:()=>applyGraphAxes({}),getRangeRules:()=>graphRangeRules,setRangeRules:updateGraphRangeRules,getFrequencyLimits:()=>mainGraphFrequencyLimits(sub10Enabled),getValueFormat:()=>graphValueFormat,getGraphPrecision:()=>graphPrecisionSettings,
      initialVisibility:readGraphVisibility(),onVisibilityChange:storeGraphVisibility,initialOrder:readGraphOrder(),onOrderChange:storeGraphOrder,onAxesChange:applyGraphAxes,onMaximumOutputChange:changeMaximumOutput,
      editAxes:(panel,unit,returnFocus,axisOnly=null)=>showGraphAxes({
        getAxes:()=>graphAxes,applyAxes:applyManualGraphAxes,setStatus:status,panel,unit,returnFocus,axisOnly,frequencyLimits:mainGraphFrequencyLimits(sub10Enabled)
      })
    });
    plots.setAxes(graphAxes);
    renderSchematic=visuals.renderSchematic;
    catalog=await catalogPromise;
    if(!Array.isArray(catalog?.templates)||!catalog.templates.length) throw new Error(catalog?.error||'No enclosure templates are available.');
    editor=ui.createEditor({container:$('editor'),wizard:$('wizard'),inspectorTabs:$('inspector-tabs'),topologyCaption:$('inspector-topology-caption'),panelTitle:$('inspector-panel-title'),catalog,changed,setStatus:status,getInitialWizardDriver:()=>fileActions?.newRecordDriver(),onUnitChange:changeDisplayUnit,advancedEnclosureInitial:advancedEnclosure,onAdvancedEnclosureChange:applyAdvancedEnclosure,chamberRatioInitial:chamberRatio,getModelPreview:()=>({experimental:modelView==="geometry",modernPorts:portControlStyle==="modern",acousticView:experimentalView==="acoustic",autoLayout:true,compactRouting:true,preferLabyrinthPorts,compactCabinet:modelView==="geometry"&&compactCabinet,routing:portRouting}),getRoomProfile:()=>roomGain,onRoomResponseChange:changeRoomResponse,onRoomImport:action=>browserRun(action).catch(error=>status(error.message,true)),getMaximumOutputOptions:()=>maximumOutputOptions,onMaximumOutputChange:changeMaximumOutput,openDriveLimit:()=>{try{openXmaxDrive();}catch(e){status(e.message,true);}}});
    editor.setUnits(unitSettings.active);
    compareUI=compareView.createRecordCompare({host:$('record-compare'),onSelection:changeComparison});
    recordTabUI=tabViews.createRecordTabs({
      tabsHost:$('record-tabs'),recordHost:$('workspace'),compareHost:$('record-compare'),
      onSelect:selectRecordTab,onClose:closeRecordTab,onMeta:editRecordInfo,
      onCompareMode:setInlineCompare,onCompareRecord:selectInlineRecord,
      onNew:()=>{try{startNewRecord();}catch(e){status(e.message,true);}},
      onOpenSaved:()=>browserRun("record-editor").catch(error=>status(error.message,true))
    });
    $('record-tabs').hidden=false;
    closePrompt=createConfirmationPopover($('record-tabs'),{report:message=>status(message,true)});
    const {createDriverSuggestionSubmitter}=await import(new URL("./driver-suggestion.js"+new URL(import.meta.url).search,import.meta.url));
    fileActions=createDesktopFileActions({
      submitDriverSuggestion:createDriverSuggestionSubmitter(),
      getState:()=>current,
      getRecordMeta:()=>({...recordMeta(activeTab()),roomGain}),
      loadState:(state,meta)=>{
        if(meta?.kind==='open-library'){
          const options={...recordMeta(meta.meta),name:meta.meta?.name||meta.name,defaultName:String(meta.name||'').slice(0,120)||undefined,
            roomGain:validateProfile(meta.meta?.roomGain),libraryLink:meta.libraryLink};
          if(libraryRecordAlreadyOpen(tabs,meta.libraryLink)){
            // Reopen the actual saved snapshot, never copy a dirty open tab.
            const copy=duplicateRecordSnapshot({record:state,...options},tabs.map(visibleTabName));
            const opened=addRecordTab(copy.record,copy.options);
            return {independentCopy:true,name:visibleTabName(opened)};
          }
          const opened=addRecordTab(state,options);
          return {name:visibleTabName(opened)};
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
      downloadRecord:entry=>download(createSavedRecordFile(entry,chooseTemplate(entry.state))),
      readClipboard:async()=>{if(!navigator.clipboard)throw new Error('This browser does not expose the clipboard here.');return navigator.clipboard.readText();},
      writeClipboard:async text=>{if(!navigator.clipboard)throw new Error('This browser does not expose the clipboard here.');await navigator.clipboard.writeText(text);},
      openImportDriver:onReturn=>openImportPicker("import-hr-driver",onReturn),getUnits:()=>unitSettings.active,
      setStatus:status,onAvailability:()=>syncMenu()
    });
    webMenu=createWebMenu($('web-app-menu'),{run:browserRun,setStatus:status,shortcuts:shortcutSettings});
    const initial=catalog.templates.find(t=>t.id===catalog.defaultId)
      || catalog.templates.find(t=>t.taps) || catalog.templates[0];
    const starters=createWorkshopRecords(catalog,ui.newEditorRecord,unitSettings.active).map(cleanState);
    const starter=starters[0];
    const oldSeriesStarter=cleanState({...starter,values:{...starter.values,Vc2:50,Lc2:18}});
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
      const saved=workspaceSession.source??JSON.parse(sessionStorage.getItem(sessionKey)||'null');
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
            const candidate=cleanState(r.record),useNewStarter=isOriginalStarter(r,candidate)||isUntouchedSeriesStarter(r,candidate,oldSeriesStarter);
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
    if(!restored&&!workspaceSession.discardCopiedSession) {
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
    if(restored&&!workspaceSession.switched)supersededDraftId=draftSession.previous;
    if(!restored){
      // Create the two starter tabs without activating either prematurely.
      // Only the selected starter needs a schematic/solver request at launch.
      const first=nextTab(cleanState(starter),{name:starterName,defaultName:starterName});
      tabs.push(first);
      tabs.push(nextTab(cleanState(starters[1]),{name:WORKSHOP_STARTER_NAMES[1],defaultName:WORKSHOP_STARTER_NAMES[1]}));
      selectRecordTab(first.id);
    }
    if(!current && !activeTab())status('No record open. Use + to create one, or File → Open.');
    renderRecordTabs();syncMenu();restoreInitialWorkspaceView();
    if(workspaceSession.switchBlocked)status('That workspace is active elsewhere. Your current workspace was kept.',true);
    schedulePersist();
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

if(new URLSearchParams(location.search).has("format-audit")){
 const auditButton=document.createElement("button");auditButton.type="button";auditButton.textContent="Check format";auditButton.id="format-audit-button";
 const report=document.createElement("output");report.id="format-audit-report";report.hidden=true;
 auditButton.addEventListener("click",()=>{const result=auditInspectorFormat($("editor"));report.hidden=false;report.textContent=JSON.stringify(result);});
 document.querySelector(".hr-app-chrome .toolbar")?.append(auditButton,report);
}
