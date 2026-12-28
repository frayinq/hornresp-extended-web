const {joinedValueField,experimentalWarning}=await import(new URL("./format-components.js"+new URL(import.meta.url).search,import.meta.url));
const {formatNumericField,exactNumericField,normalAdjustmentFloor,duringNumericAdjustment,numericAdjustmentActive}=await import(new URL("./numeric-field-format.js"+new URL(import.meta.url).search,import.meta.url));
const {roomCategory,appliedRoomProfileState,readRoomProfiles}=await import(new URL("./room-library.js"+new URL(import.meta.url).search,import.meta.url));
const {enclosureInputSpec,enclosureValueProblem,enclosureParamVisible,showParam,positiveGeometryValue}=await import(new URL("./enclosure-validation.js"+new URL(import.meta.url).search,import.meta.url));
export {enclosureInputSpec,enclosureValueProblem,enclosureParamVisible};
const {createLatestSliderCommit}=await import(new URL("./latest-slider-commit.js"+new URL(import.meta.url).search,import.meta.url));
const {time:perfTime}=await import(new URL("./perf-debug.js"+new URL(import.meta.url).search,import.meta.url));
const {chamberModeKeys,cleanChamberDepthModes,chamberDepthMode,chamberRatioLocked,setChamberDepthMode}=await import(new URL("./chamber-depth-mode.js"+new URL(import.meta.url).search,import.meta.url));
const {modernPortDescriptors,cleanPortDesignModes,cleanPortLossOptions,portCalculationMode,portReference,planLinkedPorts,portSectionWarning}=await import(new URL("./modern-port-design.js"+new URL(import.meta.url).search,import.meta.url));
const {conciseParameterHint,serialAreaHint,bindParameterHint}=await import(new URL("./parameter-hints.js"+new URL(import.meta.url).search,import.meta.url));
const {flareRangeProfiles,flareRangeBounds,applyFlareRange}=await import(new URL("./horn-flare-range.js"+new URL(import.meta.url).search,import.meta.url));
const {createClassicAreaModel}=await import(new URL("./classic-area-controls.js"+new URL(import.meta.url).search,import.meta.url));
const {chamberVolumeKey,chamberDimensionKey,nativeChamberSize,chamberRatioBounds,chamberRatioEdit,chamberVolumeResize}=await import(new URL("./chamber-aspect-ratio.js"+new URL(import.meta.url).search,import.meta.url));
const {isAdvancedEnclosureParam,enclosureControlSpec,enclosureControlShown,enclosureSpecialistSummary,pairedHornControlApplicable,radiationOptionVisible}=await import(new URL("./enclosure-controls.js"+new URL(import.meta.url).search,import.meta.url));
const {normalizeSteppedSegments,allowSteppedSegments,supportsSteppedSegments,setAllowSteppedSegments,createHornAreaModel}=await import(new URL("./horn-area-links.js"+new URL(import.meta.url).search,import.meta.url));
const {pathHeading,pathScope}=await import(new URL("./model-labels.js"+new URL(import.meta.url).search,import.meta.url));
const {convertTopology}=await import(new URL("./topology-switch.js"+new URL(import.meta.url).search,import.meta.url));
const {createTopologyDropdown,SEGMENTED_LAYOUT_LABEL}=await import(new URL("./topology-tree.js"+new URL(import.meta.url).search,import.meta.url));
const {normalizePortRouting,LEGACY_PORT_ROUTING}=await import(new URL("./port-routing-preferences.js"+new URL(import.meta.url).search,import.meta.url));
const {proposeAutoDepth}=await import(new URL("./auto-depth.js"+new URL(import.meta.url).search,import.meta.url));
const { driveInputFor, voltageFromRating, ratingFromVoltage } = await import(new URL("./amp-power.js"+new URL(import.meta.url).search,import.meta.url));
const {unitOptions,resolveUnit,normalizeUnitProfile}=await import(new URL("./unit-preferences.js"+new URL(import.meta.url).search,import.meta.url));
/** Hornresp geometry editor and draft-only New Record wizard. */
const {showSignal}=await import(new URL("./signal.js"+new URL(import.meta.url).search,import.meta.url));
const { DRIVER_KEYS, renderDriverTable } = await import(new URL("./driver-table.js"+new URL(import.meta.url).search,import.meta.url));
const diagramModule = (path) => new URL(path+new URL(import.meta.url).search,import.meta.url);
const { relativeSliderValue, fineSliderValue, sliderPosition, sliderZeroStep, heldEdgeTick, sliderLimitPosition, sliderRestPosition, sliderGesturePosition } = await import(diagramModule("./relative-slider.js"));
const [{ renderTopologyDiagram }, { getTopologyDiagram, hasThroatChamber, hasRearChamber }, { renderWizardCabinetPreview }] = await Promise.all([
  import(diagramModule("./topology-diagram.js")),import(diagramModule("./topology-diagram-data.js")),
  import(diagramModule("./wizard-cabinet-preview.js"))
]);
const { arrangementAvailable, isIndependentTapModel, readArrangement,
  writeArrangement, writeLeadTapPair, physicalDriverCount, canShareMountChambers } = await import(new URL("./driver-arrangement-ui.js"+new URL(import.meta.url).search,import.meta.url));
const isTS = (p) => groupFor(p) === "driver" && DRIVER_KEYS.includes(p.key);
const connectionKeys = new Set(["stub_station","entry_station","front_entry_station","rear_entry_station"]);
const isConnection = (p) => connectionKeys.has(p.key);
const NS = { area: 1 / (2.54 ** 2), length: 1 / 2.54, volume: 1 / 28.316846592 };
const groups = { radiation: "Placement and output", geometry: "Geometry options",
  chambers: "Chambers and ports", driver: "Driver and drive", general: "Other settings" };
let instance = 0;
const copy = (v) => JSON.parse(JSON.stringify(v));
const owns = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
let popup, popupAnchor;
function positionTooltip() {
  if (!popupAnchor?.isConnected) { dismissTooltip(); return; }
  const r = popupAnchor.getBoundingClientRect(), w = popup.offsetWidth, h = popup.offsetHeight;
  if (r.bottom <= 0 || r.top >= innerHeight) { dismissTooltip(); return; }
  popup.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + "px";
  popup.style.top = Math.max(8, Math.min(r.bottom + 6 + h <= innerHeight - 8 ? r.bottom + 6 : r.top - h - 6, innerHeight - h - 8)) + "px";
}
function showTooltip(anchor, tip) {
  if (!popup) {
    const node = document.createElement("div");
    if (typeof node.showPopover !== "function") return;
    popup = node;
    popup.setAttribute("popover","manual");
    popup.setAttribute("aria-hidden","true");
    popup.className="editor-floating-tip";
    document.body.append(popup);
    window.addEventListener("resize",positionTooltip);
    window.addEventListener("scroll",()=>dismissTooltip(),true);
    document.addEventListener("keydown",e=>{
      if(e.key==="Escape" && popup.matches(":popover-open")) {
        dismissTooltip();
        e.preventDefault();
        e.stopPropagation();
      }
    },true);
  }
  popupAnchor=anchor;
  popup.textContent=tip;
  if (!popup.matches(":popover-open")) popup.showPopover();
  positionTooltip();
}
function dismissTooltip(anchor) {
  if (anchor && anchor!==popupAnchor) return;
  popupAnchor=null;
  if (popup?.matches(":popover-open")) popup.hidePopover();
}
const topologyNotes={
  th:"Stock TH puts the taps at S2/S3 with three segments and S2/S4 with four. Here you set both tap positions directly.",
  th1:"Stock TH1 keeps S2/S3 on a four-segment horn. Here identical taps and geometry give the same result as TH.",
  ch:"Compound horn: the front and rear of the driver feed separate horn paths, both from the start of their path.",
  ch1:"Front driver entry is inside the horn; rear entry is at the start. Stock CH1 uses 2–3 front sections and one rear section.",
  ch2:"Front entry is offset and rear entry is at the start, like CH1. Stock CH2 uses two sections per side; this editor allows longer paths for both.",
  ch3:"Both driver entries are inside their respective horn paths, not at the start. Stock CH3 uses two sections per side."
};

const el = (tag, cls, caption) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (caption != null) n.textContent = caption;
  return n;
};
const standardSpace = [
  { value: 0, label: "Infinite horn (0π)" }, { value: 0.5, label: "Corner (0.5π)" },
  { value: 1, label: "Quarter space (π)" }, { value: 2, label: "Half space (2π)" },
  { value: 4, label: "Free field (4π)" }
];
const radiationSteps={
  0.5:["½π","Corner","Floor and two walls"],
  1:["π","Quarter space","Floor and one wall"],
  2:["2π","Half space","One boundary, like a floor"],
  4:["4π","Free field","No nearby boundaries"],
};
// Presentation order only. The available-template list still owns the current
// draft, placement filtering and the existing first-supported fallback.
const enclosureGroups={
  horn:[
    ["Horn layouts",["front-loaded","rear-loaded","th","th1","od","od1","od2","sh1","sh2","sh3","sh4","ch","ch1","ch2","ch3"]],
    ["Transmission lines",["transmission-line","mass-loaded-transmission-line"]],
    ["Paraflex horns",["ph1","ph2","ph3","ph4"]]
  ],
  direct:[
    ["Sealed, ported and passive radiator boxes",["sealed","bass-reflex","passive-radiator"]],
    ["4th-order bandpass",["bp4"]],
    ["6th-order bandpass",["bp6s","bp6p"]],
    ["8th-order bandpass",["bp8s","bp8p"]],
    ["Other bandpass layouts",["bpa","bpb","bpc"]],
    ["Multi-chamber vented boxes",["dbr","abc"]],
    ["Open drivers, baffles and frames",["unbaffled","infinite_baffle","flat_baffle","h_frame","u_frame"]]
  ]
};
// Wizard aliases only. Existing imports, records and physical solver models
// retain their exact IDs; new records select an appropriate backing ID from geometry.
const wizardFamilies=[
  {label:"Tapped horn",ids:["th","th1"]},
  {label:"Offset-driver horn",ids:["od","od1","od2"]},
  {label:"Stubbed horn",ids:["sh1","sh2","sh3","sh4"]},
  {label:"Compound horn",ids:["ch","ch1","ch2","ch3"]},
];
const wizardFamilyFor=id=>wizardFamilies.find(x=>x.ids.includes(id));
// UI vocabulary is independent of native solver IDs. H/D are internal
// family keys for grouping and badge color, never visible label prefixes.
const topologyDisplay={
  "front-loaded":["FLH","Front-loaded horn","H"],"rear-loaded":["RLH","Rear-loaded horn","H"],
  th:["TH","Tapped horn","H"],th1:["TH","Tapped horn","H"],
  "transmission-line":["TL","Transmission line","H"],"mass-loaded-transmission-line":["MLTL","Mass-loaded transmission line","H"],
  od:["ODH","Offset-driver horn","H"],od1:["ODH","Offset-driver horn","H"],od2:["ODH","Offset-driver horn","H"],
  sh1:["STH","Stubbed horn","H"],sh2:["STH","Stubbed horn","H"],sh3:["STH","Stubbed horn","H"],sh4:["STH","Stubbed horn","H"],
  ch:["CH","Compound horn · throat entries","H"],ch1:["CHF","Compound horn · front offset","H"],ch2:["CHF","Compound horn · front offset","H"],
  ch3:["CHB","Compound horn · both offset","H"],
  ph1:["PHC","Paraflex · closed-side feed","H"],ph2:["PHM","Paraflex · mouth-side feed","H"],
  ph3:["PHL","Paraflex · lower main neck","H"],ph4:["PHU","Paraflex · upper main neck","H"],
  sealed:["SB","Sealed box","D"],"bass-reflex":["BR","Bass reflex","D"],"passive-radiator":["PR","Passive radiator","D"],
  bp4:["BP4","4th-order bandpass","D"],bp6s:["BP6S","6th-order series bandpass","D"],bp6p:["BP6P","6th-order parallel bandpass","D"],
  bp8s:["BP8S","8th-order series bandpass","D"],bp8p:["BP8P","8th-order parallel bandpass","D"],
  bpa:["BPA","Type A bandpass · cross-ported","D"],bpb:["BPB","Type B bandpass · sealed rear, series front chambers","D"],bpc:["BPC","Type C bandpass · vented rear, series front chambers","D"],
  dbr:["DBR","Double bass reflex","D"],abc:["ABC","Aperiodic bi-chamber","D"],
  unbaffled:["UD","Unbaffled driver","D"],infinite_baffle:["IB","Infinite baffle","D"],flat_baffle:["FB","Finite flat baffle","D"],
  h_frame:["HF","H-frame","D"],u_frame:["UF","U-frame","D"]
};
function displayTopology(t,{wizard=false}={}){
  const entry=topologyDisplay[t.id];
  if(!entry)return {label:t.label};
  let [code,name,marker]=entry;
  if(wizard&&wizardFamilyFor(t.id)?.label==="Compound horn"){code="CH";name="Compound horn";}
  const priorBandpassNames={bpa:["BPCX","Cross-coupled bandpass"],bpb:["BPSR","Series bandpass sealed rear"],bpc:["BPVR","Series bandpass vented rear"]};
  return {code,name,marker,label:code+" · "+name,...(priorBandpassNames[t.id]?{searchTerms:priorBandpassNames[t.id]}:{})};
}
function wizardLabel(t){return displayTopology(t,{wizard:true}).label;}
// Use the same code badge that the topology tree and wizard choices use,
// without rendering the internal family marker as literal H/D text.
function appendTopologyBadgeLabel(parent,option){
  if(option.code){
    const badge=el("span","hr-badge hr-topology-code",option.code);
    badge.dataset.family=option.marker;
    parent.append(badge);
  }
  parent.append(el("span","hr-topology-name",option.name||option.label));
}
function canonicalWizardId(id){return wizardFamilyFor(id)?.ids[0]??id;}
// 1 is the throat; 2…count are real internal stations. The current compound
// solver has no rear-only path; never route one to a close-but-wrong model.
export function compoundWizardRoute(state,front,rear){
  const a=state.sections.front?.length||0,b=state.sections.rear?.length||0;
  if(!Number.isInteger(front)||front<1||front>a||!Number.isInteger(rear)||rear<1||rear>b||
      (front===1&&rear>1))return null;
  return rear>1?"ch3":front===1?"ch":a===2&&b===2?"ch2":"ch1";
}
// Preserve native exports for stock-representable geometry, without exposing a
// second topology selector. Outside stock limits the real extended fields still
// drive the same extended solver, and Save As (Preview JSON) retains them.
export function wizardOutputId(state){
  const key=canonicalWizardId(state.id), n=state.sections.main?.length??0;
  if(key==="th")return n===4&&state.taps?.[0]===2&&state.taps[1]===3?"th1":"th";
  if(key==="od")return ({2:"od",3:"od1",4:"od2"})[state.values.entry_station]||"od";
  if(key==="sh1")return [1,2,3,4].includes(state.values.stub_station)?"sh"+state.values.stub_station:"sh1";
  if(key==="ch")return compoundWizardRoute(state,state.values.front_entry_station??1,state.values.rear_entry_station??1)??state.id;
  return state.id;
}
export function wizardEnclosureOptions(templates,family){
  const remaining=new Map(templates.map(t=>[t.id,t]));
  const options=[];
  for(const [group,ids] of (Object.hasOwn(enclosureGroups,family)?enclosureGroups[family]:[])){
    for(const id of ids){
      const t=remaining.get(id);
      if(!t) continue;
      const preset=family==="horn"?wizardFamilyFor(id):null;
      if(preset){
        const variants=preset.ids.filter(member=>templates.some(t=>t.id===member));
        options.push({value:variants[0],...displayTopology(t,{wizard:true}),group,variants});
        variants.forEach(variant=>remaining.delete(variant));
      }else{
        options.push({value:id,...displayTopology(t,{wizard:true}),group});
        remaining.delete(id);
      }
    }
  }
  for(const t of remaining.values())options.push({value:t.id,label:t.label,group:"Other layouts"});
  return options;
}
// All choices remain visible on the combined creation page. Placement
// controls availability, not whether a whole family disappears.
export function wizardAvailableTemplates(templates,location){
  return templates.filter(t=>{
    const space=t.params?.find(p=>p.key==="space"),allowed=choices(space?.choices);
    return !allowed.length||allowed.some(s=>String(s.value)===String(location));
  });
}
export function wizardChoiceGroups(templates,location){
  const available=new Set(wizardAvailableTemplates(templates,location).map(t=>t.id));
  return ["direct","horn"].map(family=>({
    family,label:family==="direct"?"Direct radiators":SEGMENTED_LAYOUT_LABEL,
    options:wizardEnclosureOptions(templates.filter(t=>t.family===family),family).map(option=>{
      const allowed=(option.variants||[option.value]).filter(id=>available.has(id));
      return {...option,allowed,disabled:!allowed.length};
    })
  }));
}
// Only presets with identical extended geometry controls/solver output share
// a visible choice. Compound routing stays explicit here: unlike the wizard,
// the existing editor offers separate throat/front-offset/both-offset schemas.
const editorAliases=[["th","th1"],["od","od1","od2"],["sh1","sh2","sh3","sh4"],["ch1","ch2"]];
export function editorTopologyOptions(templates){
  const remaining=new Map(templates.map(t=>[t.id,t])),options=[];
  for(const family of ["horn","direct"])for(const [group,ids] of enclosureGroups[family]){
    for(const id of ids){
      const t=remaining.get(id);if(!t)continue;
      const variants=editorAliases.find(row=>row.includes(id))?.filter(member=>remaining.has(member))||[id];
      options.push({value:variants[0],...displayTopology(t),group,variants});
      for(const variant of variants)remaining.delete(variant);
    }
  }
  for(const t of remaining.values())options.push({value:t.id,...displayTopology(t),group:"Other layouts",variants:[t.id]});
  return options;
}
export function editorTopologyOptionValue(templates,id){
  return editorTopologyOptions(templates).find(x=>x.variants.includes(id))?.value??id;
}
const profileNames = {
  Con: "Conical", Cyl: "Cylindrical", Exp: "Exponential", Par: "Parabolic",
  Bes: "Bessel", Hyp: "Hyperbolic", Lec: "Le Cléac’h",
  Obl: "Oblate spheroidal", Rad: "Radial", Sph:"Spherical", Tra:"Tractrix"
};
// Preserve the physical ordering of consecutive runs; never aggregate a
// nonconsecutive repeat or truncate a long path in the preview description.
export function wizardPathDescription(rows=[]){
  const runs=[];
  for(const row of rows){
    const profile=String(row?.profile??"Unknown");
    const prior=runs.at(-1);
    if(prior?.profile===profile)prior.count++;
    else runs.push({profile,count:1});
  }
  const name=profile=>{
    const full=profileNames[profile]??profile;
    return profile==="Lec"?full:profileNames[profile]?full.toLowerCase():full;
  };
  return runs.map(({profile,count})=>count+" "+name(profile)+(runs.length===1?" segment"+(count===1?"":"s"):"")).join(" · ");
}
const choices = (a) => (a || []).map((x) => Array.isArray(x) ? {value:x[0],label:x[1]} :
  (typeof x === "object" && x !== null) ? x : {value:x,label:String(x)});
const fmt = (v, sig = 9) => Number.isFinite(Number(v)) ? String(Number(Number(v).toPrecision(sig))) : "";
/** Convert only display units; all state remains in the schema's original units. */
export function editorUnits(unit,system,key) {return resolveUnit(unit,system,key);}
const defaults = (t) => {
  const p = Object.fromEntries((t.params || []).map(({key,value}) => [key,value]));
  const s = Object.fromEntries((t.sections || []).map(({group,items}) => [group,copy(items || [])]));
  return { id:t.id, values:p, sections:s, ...(t.taps ? {taps:[...t.taps]} : {}),
    ...(t.entries ? {entries:copy(t.entries)} : {}) };
};
// Round fresh enclosure dimensions in the chosen display units, then convert
// once to native metric. Never quantize values while loading or switching units.
const dimensionUnits=new Set(["cm²","mm²","in²","ft²","cm","mm","in","ft","L","cm³","in³","ft³"]);
function dimensionPrecision(value, standard) {
  // A small positive chamber/duct must never be presented or initialized as zero.
  const size=Math.abs(value);
  return size>0&&size<10**(-standard)
    ? Math.max(standard,Math.min(12,Math.ceil(-Math.log10(size)))) : standard;
}
function roundStartingDimension(value, unit, system, min=-Infinity, max=Infinity,key) {
  const [factor,label]=editorUnits(unit,system,key);
  if(typeof value!=="number"||!Number.isFinite(value)||!dimensionUnits.has(label)||value===0) return value;
  const display=value*factor;
  const precision=dimensionPrecision(display,label==="cm²"?0:1);
  const rounded=Number(display.toFixed(precision));
  const native=Number((rounded/factor).toPrecision(14));
  return native!==0&&native>=min&&native<=max ? native : value;
}
// Fresh records use direct taps. Loading a record still uses its saved chamber data.
export function newEditorRecord(template, system="metric") {
  const record=defaults(template);
  for(const p of template.params||[]){
    if(p.group==="driver"||p.choices)continue;
    record.values[p.key]=roundStartingDimension(record.values[p.key],p.unit,system,p.min??-Infinity,p.max??Infinity,"param:"+p.key);
  }
  for(const rows of Object.values(record.sections)){
    for(const row of rows){
      for(const [key,unit] of [["a","cm2"],["b","cm2"],["l","cm"]])
        row[key]=roundStartingDimension(row[key],unit,system,key==="l"?.0001:1,1e7);
    }
  }
  // Fresh designs use a direct horn throat; a chamber can be added explicitly.
  // Keep stock imports and previously saved records unchanged.
  if(template.family==="horn"){
    for(const key of ["Vtc","Atc","Ap1","Lp"])if(Object.hasOwn(record.values,key))record.values[key]=0;
    if(["serial","offset","stubbed"].includes(template.mode)&&Object.hasOwn(record.values,"rear_kind"))record.values.rear_kind="closed";
    if(["tapped","compound"].includes(template.mode)&&Object.hasOwn(record.values,"rear_kind"))record.values.rear_kind="none";
  }
  const outputs=template.params?.find(p=>p.key==="radiation")?.choices??[];
  if(outputs.some(c=>c.value==="combined")&&!(template.mode==="serial"&&record.values.rear_kind!=="vented")&&!(template.id==="bp6p"&&record.values.Ap2===0))record.values.radiation="combined";
  if(template.mode==="tapped")Object.assign(record.values,{Vtc:0,Atc:0,rear_kind:"none",Vrc:0,Lrc:0,Ap1:0,Lp:0,Ap:0,Lpt:0});
  return normalizeSteppedSegments(template,record);
}
// These presets belong to the New Record wizard, not the solver catalog or
// existing records. Sample the original continuous taper at equally spaced
// stations, preserving its total length, terminal areas and flare family.
function wizardPresetSegments(rows,count) {
  if(rows.length===count)return rows;
  const length=rows.reduce((total,row)=>total+row.l,0);
  const areaAt=position=>{
    if(position<=0)return rows[0].a;
    if(position>=length)return rows.at(-1).b;
    let start=0;
    for(const row of rows){
      if(position<=start+row.l){
        const t=(position-start)/row.l;
        if(row.profile==="Bes"&&row.param!==0){
          return row.a*(1+t*((row.b/row.a)**(1/row.param)-1))**row.param;
        }
        // The conical catalog paths interpolate radius, not cross-sectional area.
        return (Math.sqrt(row.a)+t*(Math.sqrt(row.b)-Math.sqrt(row.a)))**2;
      }
      start+=row.l;
    }
    return rows.at(-1).b;
  };
  const areas=Array.from({length:count+1},(_,i)=>areaAt(length*i/count));
  const {profile,param}=rows[0];
  return Array.from({length:count},(_,i)=>({a:areas[i],b:areas[i+1],l:length/count,profile,...(param==null?{}:{param})}));
}
export function newWizardRecord(template,system="metric") {
  const counts=({
    th:{main:5},"front-loaded":{main:3},"rear-loaded":{main:3},
    sh1:{main:3},ch:{front:3,rear:3}
  })[canonicalWizardId(template.id)];
  if(!counts)return newEditorRecord(template,system);
  const sections=(template.sections||[]).map(path=>{
    const count=counts[path.group];
    const rows=path.items||[];
    if(!count||!rows.length)return path;
    return {...path,items:wizardPresetSegments(rows,count)};
  });
  const preset={...template,sections,...(canonicalWizardId(template.id)==="th"?{taps:[2,4]}:{})};
  return newEditorRecord(preset,system);
}
function groupFor(p) {
  if (p.group && owns(groups, p.group)) return p.group;
  if (["space","radiation"].includes(p.key)) return "radiation";
  if (/^(?:vc|lc|ap|lp|ql|lo|vtc|atc|vrc|lrc|fr|tal|lining|fill|stuff|port|chamber|vent)/i.test(p.key)) return "chambers";
  if (/^(?:nd|sd|bl|cms|eg|rg|re|le|rms|mmd|mms|xmax|drive|voltage)/i.test(p.key)) return "driver";
  return "general";
}
// Review is reserved for existing meaningful warnings, not routine choices.
export const wizardStages=["Placement","System type","Configuration","Geometry","Throat chamber","Rear chamber","Horn treatment","Driver","Review"];
export function chamberSide(p,model){
  if(["Vtc","Atc","Ap1","Lp","throat_flare","Qp1","Kp1"].includes(p.key))return "throat";
  if(["rear_kind","Vrc","Lrc","Fr","Tal","Ap","Lpt","Qp","Kp"].includes(p.key))return "rear";
  return "other";
}
export function wizardReviewWarnings(state,{tapAdjusted=false,sharedChambersAdjusted=false,fitWarning=""}={}){
  const warnings=[];
  const issues=[...(state?.driverInputs?.missing||[]),...(state?.driverInputs?.errors||[])];
  if(issues.length)warnings.push("Check driver data after creating the record.");
  if(tapAdjusted)warnings.push("One or more taps moved to remain inside the shorter horn.");
  if(sharedChambersAdjusted)warnings.push("Mount chambers changed from shared to separate to support the selected taps.");
  if(/^No clear 2D fit[.:]/.test(fitWarning))warnings.push(fitWarning);
  return warnings;
}
export function wizardRoute(warnings=[]){return warnings.length?[2,8]:[2];}
export function wizardRearOptions(model){
  let options=choices((model.params||[]).find(p=>p.key==="rear_kind")?.choices);
  if(model.family==="horn"||model.mode==="tapped")options=options.map(o=>({...o,label:o.value==="none"?"None":o.value==="closed"?"Use chamber":o.label}));
  return model.id==="front-loaded"?options.filter(o=>o.value!=="none"):options;
}
export function wizardSetChamber(model,state,side,next,units="metric",memory={}){
  const v=state.values,params=model.params||[];
  const spec=key=>params.find(p=>p.key===key);
  const seeded=key=>{
    const p=spec(key),fallback={Vtc:1200,Atc:500,Vrc:10,Lrc:15,Ap:100,Lpt:10}[key];
    return p&&roundStartingDimension(Number(p.value)>0?p.value:fallback,p.unit,units,p.min??-Infinity,p.max??Infinity);
  };
  const remember=keys=>{for(const k of keys)if(Number(v[k])>0)memory[k]=v[k];};
  const restore=keys=>{for(const k of keys)if(spec(k)&&!(Number(v[k])>0))v[k]=memory[k]||seeded(k);};
  if(side==="throat"&&spec("Vtc")&&spec("Atc")){
    if(next)restore(["Vtc","Atc"]);else{remember(["Vtc","Atc"]);v.Vtc=v.Atc=0;}
    return true;
  }
  if(side==="rear"&&wizardRearOptions(model).some(o=>o.value===next)){
    if(next==="none")remember(["Vrc","Lrc","Ap","Lpt"]);
    else{restore(["Vrc","Lrc"]);if(next==="vented")restore(["Ap","Lpt"]);if(next==="lined")restore(["Tal"]);}
    v.rear_kind=next;return true;
  }
  return false;
}

// The solver accepts optional chamber/duct dimensions as pairs. The editor
// exposes a deliberate enable/disable control, rather than letting a slider
// leave one member of the pair at zero. Positive user edits remain independent.
export function setHornDuct(model,state,side,enabled,units="metric",memory={}) {
  const v=state.values,pair=side==="throat"?["Ap1","Lp"]:["Ap","Lpt"];
  const specs=pair.map(key=>model.params.find(p=>p.key===key));
  if(specs.some(p=>!p))return false;
  if(enabled && !(side==="throat"?v.Vtc>0&&v.Atc>0:v.rear_kind!=="none"&&v.Vrc>0&&v.Lrc>0))return false;
  if(!enabled){
    pair.forEach(k=>{if(v[k]>0)memory[k]=v[k];v[k]=0;});
    return true;
  }
  const area=side==="throat"?v.Atc:1000*v.Vrc/v.Lrc;
  const fallback=[area,10];
  for(const [i,k] of pair.entries()){
    if(v[k]>0)continue;
    const p=specs[i],value=memory[k]||p.value||fallback[i];
    // The seed is only used when explicitly enabling a previously absent duct.
    // Preserve actual entered dimensions and cap the seed to the template's range.
    v[k]=roundStartingDimension(Math.min(p.max??Infinity,value),p.unit,units,p.min??0,p.max??Infinity);
  }
  return true;
}
const hornChamberFields=new Set(["Vtc","Atc","Ap1","Lp","Qp1","Kp1","throat_flare",
  "rear_kind","Vrc","Lrc","Fr","Tal","Ap","Lpt","Qp","Kp"]);
export function usesPairedHornChambers(model){
  return model.family==="horn"&&model.params.some(p=>p.key==="Vtc")&&model.params.some(p=>p.key==="Atc");
}
export function supportsHornStuffing(model,state){
  return model.mode==="serial"&&state.values.space!==0&&
    (state.sections.main||[]).every(row=>["Con","Exp","Par"].includes(row.profile));
}
// Only apply a common profile when supported by every populated path.
export function wizardCommonProfiles(model,state){
  const paths=(model.sections||[]).filter(p=>state.sections[p.group]?.length);
  if(!paths.length)return [];
  return choices(paths[0].profiles).map(p=>p.value).filter(v=>paths.every(p=>choices(p.profiles).some(c=>c.value===v)));
}
export function wizardCurrentProfile(model,state){
  const profiles=new Set((model.sections||[]).flatMap(p=>(state.sections[p.group]||[]).map(row=>row.profile)));
  return profiles.size===1?[...profiles][0]:"mixed";
}
export function wizardSetProfile(path,rows,index,profile,model=null,state=null){
  const row=rows[index];if(!row||!choices(path.profiles).some(p=>p.value===profile))return false;
  const linkedModel=model&&state?createHornAreaModel(model,state):null;
  row.profile=profile;
  // The only profile that requires changing area is a cylinder. Propagate its
  // required equal area through previously connected stations, not arbitrary gaps.
  if(profile==="Cyl"&&linkedModel)linkedModel.set(linkedModel.get(path.group,index,"a"),row.a);
  else if(profile==="Cyl"){
    const area=row.a;
    for(let i=index;i<rows.length;i++){
      const cur=rows[i],next=rows[i+1];
      if(cur.profile!=="Cyl")break;
      const linked=next&&path.continuous!==false&&path.linkAreas!==false&&
        (path.continuous===true||path.linkAreas===true||cur.b===next.a);
      cur.b=area;
      if(!linked)break;
      next.a=area;
    }
  }
  const info=path.paramProfiles??path.profileParams??path.param;
  const param=Array.isArray(info)?(info.includes(profile)?{value:.5}:null):info?.[profile];
  if(param){if(row.param==null)row.param=param.value??.5;}else delete row.param;
  return true;
}
export function wizardSetAllProfiles(model,state,profile,experimental=true){
  if(!wizardCommonProfiles(model,state).includes(profile))return false;
  for(const path of model.sections||[])for(let i=0;i<(state.sections[path.group]||[]).length;i++)
    wizardSetProfile(path,state.sections[path.group],i,profile,experimental?model:null,experimental?state:null);
  return true;
}
// Keep each numbered cavity or duct together; use the native numbering even
// when an intermediate port is absent (for example BPB has ports 1 and 3).
export function directGeometryGroups(params) {
  const blocks=new Map();
  const add=(key,label,p)=>{if(!blocks.has(key))blocks.set(key,{key,label,items:[]});blocks.get(key).items.push(p);};
  for(const p of params) {
    let m=/^(?:Vc|Lc|Lo)(\d+)$/.exec(p.key);
    if(m){add("chamber-"+m[1],"Chamber "+m[1],p);continue;}
    if(["Vrc","Lrc","rear_kind","Fr","Tal"].includes(p.key)){add("chamber-rear","Rear chamber",p);continue;}
    m=/^(?:Ap|Lp|Qp|Kp)(\d+)$/.exec(p.key);
    if(m){add("port-"+m[1],"Port "+m[1],p);continue;}
    if(p.portControl||["Ap","Lpt","Apt"].includes(p.key)){add("port-rear","Port",p);continue;}
    if(/^(?:Sp\d+|Cmp|Mmp|Rmp|Added Mass)$/.test(p.key)){add("passive","Passive radiator",p);continue;}
    if(groupFor(p)==="geometry"){add("frame","Baffle and frame",p);continue;}
    add("details","Enclosure details",p);
  }
  const rank=key=>{
    if(key.startsWith("chamber-"))return 10+(Number(key.slice(8))||0);
    if(key.startsWith("port-"))return 30+(Number(key.slice(5))||0);
    return {passive:50,frame:60,details:70}[key]??80;
  };
  return [...blocks.values()].sort((a,b)=>rank(a.key)-rank(b.key));
}
export function createEditor({ container, wizard, catalog, changed = () => {}, setStatus = () => {}, openDriveLimit = () => {}, getMaximumOutputOptions = () => ({enabled:false}), onMaximumOutputChange = () => {}, getRoomProfile = () => null, onRoomResponseChange = () => {}, onRoomImport = () => {}, onUnitChange = () => {}, getModelPreview = () => ({}), advancedEnclosureInitial = false, onAdvancedEnclosureChange = () => {}, chamberRatioInitial = false, onChamberRatioChange = () => {}, inspectorTabs = null, topologyCaption = null, panelTitle = null, getInitialWizardDriver = () => null }) {
  const T = new Map((catalog?.templates || []).map((t) => [t.id,t]));
  if (!T.size) throw new Error("No Hornresp templates were supplied.");
  if (!container || !wizard) throw new Error("The record editor and wizard need a container.");
  const prefix = "hr-edit-" + (++instance);
  const dialog = wizard.tagName === "DIALOG" ? wizard : wizard.closest?.("dialog");
  let serial = 0, units = "metric", active = newEditorRecord(T.values().next().value);
  let paramGroup, selectedParam, topologySwitchWarnings=[];
  let advancedEnclosure=!!advancedEnclosureInitial, refreshAdvancedSummary=()=>{};
  let chamberRatio=!!chamberRatioInitial;
  const experimentalControls=()=>getModelPreview()?.experimental===true;
  const modernPortControls=()=>experimentalControls()&&getModelPreview()?.modernPorts===true;
  const ratioLocked=(record,key)=>experimentalControls()&&record===active&&chamberModeKeys(template(record)).includes(key)&&chamberRatioLocked(record,key,chamberRatio&&template(record).family==="direct");
  const ratioControls=new Map();
  let inspectorView="driver",chooseInspectorView=()=>{};
  const inspectorScroll={driver:0,enclosure:0,signal:0};
  const editorScroller=()=>getComputedStyle(container).overflowY==="auto"?container:container.closest(".editor-pane");
  const tapWarnings=new WeakSet();
  const sharedChamberWarnings=new WeakSet();
  const impedanceMinimums=new WeakMap();
  let updateActivePower=()=>{},updateMaximumOutputControls=()=>{},updateRoomResponseControls=()=>{},updatePortLossControls=()=>{},portLossResults=null;
  const wizardDrafts=new Map();
  let wizardDriver=null;
  const makeWizardDraft=model=>{const fresh=newWizardRecord(model,units);return wizardDriver?wizardDriver.apply(fresh):fresh;};
  let draft = null, location = 2, step = 2, opener = null, previewView = "cabinet";
  const stages = wizardStages;

  const template = (state) => T.get(state.id);
  let autoDepthStatus=null,autoDepthKey=null,autoDepthResult=null,autoDepthLastFit=null,autoDepthFailure=null;
  const depthControls=new Map();
  function reconcileAutoDepth(){return perfTime("auto depth",reconcileAutoDepthImpl);}
  function reconcileAutoDepthImpl(){
    if(active.id!=="bp6s"||!active.autoDepth)return;
    const preview=getModelPreview(),routing=preview?.experimental?normalizePortRouting(preview.routing):LEGACY_PORT_ROUTING;
    const v=active.values,key=JSON.stringify([["Vc1","Vc2","Ap1","Ap2","Lp1","Lp2","Sd","Xmax","Lo1","Lo2"].map(k=>v[k]),active.hornrespDriver?.dimensionsCm,routing]);
    if(key!==autoDepthKey){autoDepthKey=key;autoDepthFailure=null;autoDepthResult=proposeAutoDepth(active,template(active),autoDepthLastFit,routing,failure=>{autoDepthFailure=failure;});if(autoDepthResult)autoDepthLastFit=autoDepthResult.layout;}
    if(autoDepthResult){
      Object.assign(v,autoDepthResult.depths);
      for(const [k,control] of depthControls)control(v[k]);
    }
    if(autoDepthStatus){
      autoDepthStatus.textContent=autoDepthResult?"Calculated depth":experimentalControls()?"":"No clear fit; keeping last depths.";
      autoDepthStatus.hidden=!autoDepthResult&&experimentalControls();
      autoDepthStatus.dataset.error=String(!autoDepthResult);
    }
  }
  const notify = (options={}) => {if(!options.presentationOnly){portLossResults=null;updatePortLossControls();}reconcileAutoDepth();refreshRatioControls();refreshAdvancedSummary();changed(copy(active),{autoDepthFit:active.autoDepth?autoDepthResult:null,autoDepthFailure:active.autoDepth?autoDepthFailure:null,...(options?.topologyChange===true?{topologyChange:true}:{}),...(options?.fitRecommendation===true?{fitRecommendation:true}:{}),...(options?.presentationOnly===true?{presentationOnly:true}:{})});};
  function tipControl(parent, label, tip) {
    tip=conciseParameterHint(label,tip);
    const row = el("div","editor-field");
    const id = prefix + "-" + (++serial);
    const title = el("label","editor-label");
    title.htmlFor = id;
    // A grid can stretch the label across an entire lane. Only its inline
    // text, rather than the stretched label or row, is a hover target.
    const titleText=el("span",null,label);title.append(titleText);
    const hint = el("span","editor-tip",tip);
    hint.id = id + "-hint";
    row.append(title);
    const floating = typeof row.showPopover === "function";
    const bind=(target,controlTip=tip)=>{
      bindParameterHint(target,controlTip,floating?{show:showTooltip,dismiss:dismissTooltip}:{});
    };
    bind(titleText);
    parent.append(row);
    function assign(control, first = true, controlTip=tip) {
      if (first) control.id = id;
      else control.setAttribute("aria-label",label + " slider");
      if(tip)control.setAttribute("aria-describedby",hint.id);
      bind(control,controlTip);
    }
    return {row,id,assign,bind,end() { if (tip) row.append(hint); }};
  }
  function selectField(parent, label, items, current, tip, choose) {
    const field = tipControl(parent,label,tip);
    const s = el("select","editor-select");
    field.assign(s);
    const options = choices(items);
    const groups = new Map();
    for (const [i,item] of options.entries()) {
      const o = el("option",null,item.label ?? String(item.value));
      o.value = String(i);
      let destination=s;
      if(item.group){
        if(!groups.has(item.group)){
          const group=el("optgroup");group.label=item.group;
          s.append(group);groups.set(item.group,group);
        }
        destination=groups.get(item.group);
      }
      destination.append(o);
    }
    const currentIndex = options.findIndex((item)=>item.value === current || String(item.value) === String(current));
    if (currentIndex >= 0) s.value = String(currentIndex);
    else if (options.length) {
      const missing = el("option",null,current == null ? "Choose…" : String(current));
      missing.value = "-1"; missing.disabled = true; s.prepend(missing); s.value = "-1";
    }
    if (!options.length) s.disabled = true;
    s.addEventListener("change",()=> { const x = options[Number(s.value)]; if (x) choose(x.value); });
    field.row.append(s); field.end(); return s;
  }
  function radioField(parent,label,items,current,tip,choose,{focusKey="",details={}}={}) {
    const group=el("fieldset","editor-choice-set");
    const name=prefix+"-choice-"+(++serial);
    group.append(el("legend",null,label));
    if(tip){
      const hint=el("p","editor-choice-hint",tip);
      hint.id=name+"-hint";
      group.setAttribute("aria-describedby",hint.id);
      group.append(hint);
    }
    const grid=el("div","editor-choice-grid");
    group.append(grid);
    for(const [i,item] of choices(items).entries()){
      const card=el("label","editor-choice-card");
      const input=el("input","editor-choice-radio");
      input.type="radio";input.name=name;input.value=String(item.value);
      input.checked=Object.is(item.value,current)||String(item.value)===String(current);
      if(focusKey){
        input.dataset.settingFocus=focusKey+"-"+i;
        input.dataset.wizardFocus=focusKey+"-"+i;
      }
      input.addEventListener("change",()=>{if(input.checked)choose(item.value);});
      const caption=el("span","editor-choice-caption");
      const title=el("span","editor-choice-title",item.label??String(item.value));
      title.id=name+"-title-"+i;
      input.setAttribute("aria-labelledby",title.id);
      caption.append(title);
      if(Object.hasOwn(details,item.value)){
        const detail=el("span","editor-choice-detail",details[item.value]);
        detail.id=name+"-detail-"+i;
        input.setAttribute("aria-describedby",detail.id);
        caption.append(detail);
      }
      card.append(input,caption);grid.append(card);
    }
    parent.append(group);
    return group;
  }
  // Keep all five locations in fixed positions. The catalog remains the
  // authority on which load conditions the selected enclosure can solve.
  function compactRadiationField(parent,p,current,choose){
    const field=tipControl(parent,p.label||"Radiation space",p.tip||"Choose the radiation space.");
    const allowed=choices(p.choices).filter(a=>radiationOptionVisible(a.value,current,advancedEnclosure)).sort((a,b)=>Number(a.value)-Number(b.value));
    const items=standardSpace.filter(a=>radiationOptionVisible(a.value,current,advancedEnclosure)).map(item=>({...item,allowed:allowed.find(a=>Number(a.value)===item.value)}));
    const slider=el("input","hr-radiation-range"),track=el("div","hr-radiation-track");
    field.assign(slider);slider.type="range";slider.min="0";slider.max=String(allowed.length-1);slider.step="1";
    slider.value=String(Math.max(0,allowed.findIndex(x=>String(x.value)===String(current))));slider.setAttribute("aria-label","Radiation space");
    const labels=el("div","hr-radiation-labels");labels.style.setProperty("--radiation-count",String(items.length));
    for(const item of items){
      const value=Number(item.value),label=el("span","hr-radiation-segment",value===0?"0π":radiationSteps[value]?.[0]??String(item.label));
      label.title=item.allowed?item.label:"Not available for this enclosure type";
      label.classList.toggle("is-unavailable",!item.allowed);label.setAttribute("aria-hidden","true");
      if(!item.allowed&&value===0){
        const explanation="0π is an infinite horn continuation, supported only by the front-loaded horn.";
        if(typeof label.showPopover==="function")label.removeAttribute("title");else label.title=explanation;
        label.addEventListener("pointerenter",event=>{if(event.pointerType==="mouse"||event.pointerType==="pen")showTooltip(label,explanation);});
        label.addEventListener("pointerleave",()=>dismissTooltip(label));
      }
      labels.append(label);
    }
    function sync(){
      const choice=allowed[Number(slider.value)];
      for(const [n,l] of [...labels.children].entries())l.classList.toggle("is-selected",items[n].value===Number(choice?.value));
      slider.setAttribute("aria-valuetext",String(choice?.label??''));
    }
    function pick(event){
      const rect=labels.getBoundingClientRect(),slot=Math.max(0,Math.min(items.length-1,Math.floor((event.clientX-rect.left)/rect.width*items.length)));
      const item=items[slot];if(!item?.allowed)return false;
      slider.value=String(allowed.indexOf(item.allowed));sync();return true;
    }
    let drag=null;
    track.addEventListener("pointerdown",event=>{
      if(event.button!==0)return;
      const old=slider.value;if(!pick(event))return;
      event.preventDefault();slider.focus({preventScroll:true});drag={pointer:event.pointerId,old};track.setPointerCapture?.(event.pointerId);
    });
    track.addEventListener("pointermove",event=>{if(drag?.pointer===event.pointerId)pick(event);});
    track.addEventListener("pointerup",event=>{if(drag?.pointer!==event.pointerId)return;pick(event);const old=drag.old;drag=null;if(old!==slider.value)slider.dispatchEvent(new Event("change",{bubbles:true}));});
    track.addEventListener("pointercancel",event=>{if(drag?.pointer===event.pointerId){slider.value=drag.old;drag=null;sync();}});
    slider.addEventListener("input",sync);slider.addEventListener("change",()=>{sync();const choice=allowed[Number(slider.value)];if(choice)choose(choice.value);});
    track.append(labels,slider);field.row.append(track);field.end();sync();
  }
  function radiationField(parent,items,current,choose) {
    const field=el("fieldset","editor-choice-set editor-angular-set");
    const id=prefix+"-radiation-"+(++serial);
    field.append(el("legend",null,"Radiation space (Ang)"));
    const hint=el("p","editor-choice-hint","How much open air the enclosure radiates into. 0π represents an infinite horn; each finite step doubles the solid angle.");
    hint.id=id+"-hint";field.setAttribute("aria-describedby",hint.id);field.append(hint);
    const ends=el("div","editor-angular-ends");
    ends.append(el("span",null,"More boundaries"),el("span",null,"More open"));
    ends.setAttribute("aria-hidden","true");
    const track=el("div","editor-angular-steps");
    track.style.setProperty("--angular-count",items.length);
    if(items.length)field.append(ends,track);
    for(const item of [...items].sort((a,b)=>a.value-b.value)){
      const special=item.value===0;
      const [angle,label,detail]=special?["0π","Infinite horn","Special case: no finite mouth."]:radiationSteps[item.value];
      const option=el("label","editor-angular-option");
      const input=el("input","editor-choice-radio");
      input.type="radio";input.name=id;input.value=String(item.value);
      input.dataset.wizardFocus="radiation/"+item.value;
      input.checked=String(item.value)===String(current);
      input.setAttribute("aria-label",item.label);
      input.addEventListener("change",()=>{if(input.checked)choose(item.value);});
      const caption=el("span","editor-angular-caption");
      const amount=el("strong","editor-angular-angle",angle);
      amount.setAttribute("aria-hidden","true");
      const explanation=el("small",null,detail);
      explanation.id=id+"-detail-"+input.value;input.setAttribute("aria-describedby",explanation.id);
      caption.append(amount,el("span",null,label),explanation);
      option.append(input,caption);
      track.append(option);
    }
    parent.append(field);
  }
  function numeric(parent, p, value, commit, useRange) {
    const key=p.unitKey??(p.key?"param:"+p.key:"field:"+p.label);
    const [factor, displayUnit] = editorUnits(p.unit,units,key);
    const unit = /^(n\/?a|unitless|none|1|—|-)$/i.test(displayUnit) ? "" : displayUnit;
    const f = (n) => Number(n) * factor;
    const imperialDimension = ["in","in²","in³","ft","ft²","ft³","oz","lb"].includes(unit);
    const int = (p.type === "integer" || p.type === "int") && factor===1;
    const min = p.min == null ? undefined : Number(p.min);
    const max = p.max == null ? undefined : Number(p.max);
    const bounds = [
      min != null && ("Minimum " + fmt(f(min),6)),
      p.positiveMin!=null && ("Positive minimum " + fmt(f(p.positiveMin),6)),
      max != null && ("Maximum " + fmt(f(max),6))
    ].filter(Boolean).join("; ");
    // Units and bounds remain in the field itself and validation. The
    // generic slider controls are documented in Keyboard shortcuts.
    const tip=(p.tip||"")+(p.positiveMin!=null?" Enter zero only for the closed port, otherwise at least "+fmt(f(p.positiveMin),6)+" "+unit+".":"");
    const box = tipControl(parent,p.label,tip);
    box.row.classList.add("editor-numeric-field");
    if(p.advancedOnly)box.row.dataset.advancedOnly="true";
    if (p.table) {box.row.classList.add("editor-numeric-table-field");box.row.firstElementChild.classList.add("editor-table-label");}
    const pair = el("div","editor-row editor-numeric-row");
    const n = el("input","editor-number");
    box.assign(n,true,p.autoDepth?"Calculated by Auto depth; turn it off to edit.":undefined);
    if(p.accessibleLabel)n.setAttribute("aria-label",p.accessibleLabel);
    n.type = "number"; n.step = int ? "1" : "any";
    if(unit==="Hz")n.dataset.desktopWheelPolicy="frequency";else if(unit==="dB")n.dataset.desktopWheelPolicy="db";
    const normalStep=normalAdjustmentFloor({unit:p.unit,key,step:p.step,factor,integer:int});
    if(normalStep>0)n.dataset.desktopWheelFloor=String(normalStep);
    if (imperialDimension) {
      n.dataset.desktopWheelStep="0.1";
      if (min!=null) n.dataset.desktopWheelMin=String(f(min));
      if (max!=null) n.dataset.desktopWheelMax=String(f(max));
    } else if (Number(p.step)>0) n.dataset.desktopWheelStep=String(Number(p.step)*factor);
    if (p.geometryFocus) n.dataset.editorGeometryFocus = p.geometryFocus;
    if (p.arrangementFocus) n.dataset.editorArrangementFocus = p.arrangementFocus;
    if (!imperialDimension && min != null) n.min = String(f(min));
    if (!imperialDimension && max != null) n.max = String(f(max));
    let exact = Number(value ?? p.value ?? 0);
    let textShown;
    // Avoid a formatted number just outside its min or max by roundoff.
    const display = (raw) => {
      return formatNumericField(f(raw),{key,unit,integer:int,min:min==null?undefined:f(min),max:max==null?undefined:f(max)});
    };
    n.value = textShown = display(exact);
    n.required = true;
    if(p.autoDepth||p.readOnly){n.readOnly=true;n.dataset.valueState="calculated";if(p.autoDepth)n.dataset.autoDepth="true";}
    let slider=null,drag=null;
    const options={min:min==null?-Infinity:f(min),max:max==null?Infinity:f(max),integer:int,
      imperial:imperialDimension,zeroStep:sliderZeroStep(p.unit,factor,p.step),normalStep};
    function alignSlider(raw) {
      if(!slider)return;
      const limit=sliderLimitPosition(f(raw),options);
      if(limit||!drag)slider.value=String(sliderRestPosition(f(raw),options)*100);
      slider.style.setProperty("--hr-slider-rest",((sliderRestPosition(f(raw),options)+1)*50)+"%");
      slider.style.setProperty("--hr-slider-position",((Number(slider.value)+100)/2)+"%");
      slider.dataset.atLimit=limit<0?"min":limit>0?"max":"";
      slider.setAttribute("aria-valuetext",display(raw)+(unit?" "+unit:"")+(limit<0?" (minimum)":limit>0?" (maximum)":""));
    }
    function restoreDragScroll(gesture){
        if(!gesture)return;
        for(const [node,top,left] of gesture.scroll){node.scrollTop=top;node.scrollLeft=left;}
        const panel=gesture.scroll.find(([node])=>node.matches("#editor,.editor-pane,.editor-step"))?.[0];
        if(panel&&slider.isConnected)panel.scrollTop+=slider.getBoundingClientRect().top-gesture.anchorTop;
      }
    // Direct Experimental layouts are route searches, sometimes hundreds of
    // milliseconds each. Never queue a full search per pointermove.
    const commitDuringGesture=createLatestSliderCommit(raw=>{
      if(!slider?.isConnected)return;
      const gesture=drag;duringNumericAdjustment(()=>commit(raw));
      if(gesture&&drag===gesture)restoreDragScroll(gesture);
    });
    const deferGestureCommit=()=>experimentalControls()&&!draft&&template(active)?.family==="direct";
    function setSliderValue(x) {
      if(p.readOnly||p.autoDepth||!Number.isFinite(x))return;
      const raw=positiveGeometryValue(int?Math.round(x):x===options.min?min:x===options.max?max:x/factor,p.positiveMin);
      if(!Number.isFinite(raw))return;
      const problem=p.validate?.(raw);
      if(problem){alignSlider(exact);setStatus(problem);return;}
      const changed=!Object.is(exact,raw);
      exact=raw;n.value=textShown=display(raw);n.setCustomValidity("");
      alignSlider(raw);
      if(changed){
        if(drag&&deferGestureCommit())commitDuringGesture.schedule(raw);
        else{
          const scroll=drag?.scroll;
          duringNumericAdjustment(()=>commit(raw));
          if(scroll)restoreDragScroll(drag);
        }
      }
    }
    if(useRange&&(!p.readOnly||p.retainDisabledSlider)&&(min==null||max==null||max>min)) {
      slider=el("input","editor-range editor-precise-range");
      box.assign(slider,false);slider.type="range";
      slider.min="-100";slider.max="100";slider.step="1";slider.value="0";
      slider.dataset.relativeSlider="true";
      if(p.autoDepth||p.readOnly){slider.disabled=true;if(p.autoDepth)slider.dataset.autoDepth="true";}
      slider.setAttribute("aria-description","Left: reduce; right: increase, with a useful starting scale near zero. Hold edge to continue; Shift for fine adjustment.");
      alignSlider(exact);
      const pixelsPerTick=4;
      const fineMode=e=>e.shiftKey?(e.ctrlKey?"extra":"fine"):"normal";
      const fineStep=mode=>(normalStep>0?normalStep:1)/(mode==="extra"?100:10);
      const track=()=>{
        const r=slider.getBoundingClientRect();
        // Native thumb and painted track are both 1rem wide/inset in style.css.
        // Map the pointer to the actual thumb-center travel, not a 10px guess.
        const inset=Math.min(r.width/2,parseFloat(getComputedStyle(document.documentElement).fontSize)/2||8);
        return {left:r.left+inset,width:Math.max(1,r.width-2*inset),centre:r.left+r.width/2};
      };
      function showPosition(t) {slider.value=String(Math.round(Math.max(-1,Math.min(1,t))*100));slider.style.setProperty("--hr-slider-position",((Number(slider.value)+100)/2)+"%");}
      let edgeTimer=null;
      function stopEdge() {
        if(edgeTimer!==null){clearInterval(edgeTimer);edgeTimer=null;}
        if(drag)drag.edge=0;
      }
      function updateEdge(t) {
        if(!drag)return;
        const edge=Math.abs(t)>=.999?Math.sign(t):0;
        if(drag.edge===edge)return;
        stopEdge();
        if(!edge||sliderLimitPosition(f(exact),options)===edge)return;
        const gesture=drag,started=performance.now();
        gesture.edge=edge;
        edgeTimer=setInterval(()=>{
          if(drag!==gesture||gesture.mode!=="normal"){stopEdge();return;}
          if(!slider.isConnected||document.hidden){cancelGesture();return;}
          const elapsed=performance.now()-started;
          if(elapsed<=250)return;
          const next=heldEdgeTick(f(exact),edge,options);
          setSliderValue(next);
          // Keep the thumb pinned. Rebase the direct portion at the edge, so
          // reversing or moving inward continues from the held value.
          gesture.base=f(exact)/3**edge;
          const limit=sliderLimitPosition(f(exact),options);
          if(limit===edge){gesture.base=f(exact);gesture.rest=limit;gesture.origin=gesture.lastX;stopEdge();}
        },90);
      }
      function move(e) {
        if(drag?.id!==e.pointerId)return;
        const mode=fineMode(e);
        if(drag.mode!==mode){
          stopEdge();drag.mode=mode;drag.origin=drag.lastX;drag.base=f(exact);drag.rest=sliderRestPosition(f(exact),options);drag.position=0;
        }
        drag.lastX=e.clientX;
        const d=drag;
        if(mode==="normal"){
          const {width}=track();
          const {visual,relative:t}=sliderGesturePosition(d.rest,2*(e.clientX-d.origin)/width);
          showPosition(visual);
          setSliderValue(relativeSliderValue(d.base,t,options));
          const limit=sliderLimitPosition(f(exact),options);
          if(limit&&limit!==d.rest){d.rest=limit;d.origin=e.clientX;d.base=f(exact);d.position=0;stopEdge();}
          else{d.position=t;updateEdge(t);}
        }else{
          const dx=e.clientX-d.origin,ticks=Math.trunc(dx/pixelsPerTick);
          showPosition(d.rest+2*dx/track().width);
          setSliderValue(fineSliderValue(d.base,ticks,{...options,fineStep:fineStep(mode)}));
        }
      }
      slider.addEventListener("pointerdown",e=>{
        if(slider.disabled||e.button!==0||!e.isPrimary||drag)return;
        e.preventDefault();
        const {centre,left,width}=track(),mode=fineMode(e);
        const rest=sliderRestPosition(f(exact),options),restX=centre+rest*width/2;
        const scroll=[];
        for(let node=slider.parentElement;node;node=node.parentElement){
          if(node.scrollHeight>node.clientHeight||node.scrollWidth>node.clientWidth)scroll.push([node,node.scrollTop,node.scrollLeft]);
        }
        drag={id:e.pointerId,origin:mode==="normal"?restX:e.clientX,lastX:e.clientX,base:f(exact),mode,rest,position:0,scroll,anchorTop:slider.getBoundingClientRect().top};
        slider.focus({preventScroll:true});slider.setPointerCapture(e.pointerId);
        if(mode==="normal"){
          const {visual,relative:t}=sliderGesturePosition(rest,sliderPosition(e.clientX,left,width)-rest);
          // Native input thumbs have a finite width: pressing the resting
          // thumb must not change any value before dragging.
          if(Math.abs(e.clientX-restX)>5){showPosition(visual);setSliderValue(relativeSliderValue(drag.base,t,options));
            const limit=sliderLimitPosition(f(exact),options);
            if(limit&&limit!==rest){drag.rest=limit;drag.origin=e.clientX;drag.base=f(exact);drag.position=0;}
            else{drag.position=t;updateEdge(t);}}
        }else if(Math.abs(e.clientX-restX)>5){
          setSliderValue(fineSliderValue(drag.base,Math.sign(e.clientX-restX),{...options,fineStep:fineStep(mode)}));
          drag.base=f(exact);
        }
      });
      slider.addEventListener("pointermove",move);
      function finish(e){
        if(drag?.id!==e.pointerId)return;
        if(e.type==="pointerup"&&Math.abs(e.clientX-drag.lastX)>=.5)move(e);
        const gesture=drag;stopEdge();drag=null;commitDuringGesture.flush();alignSlider(exact);restoreDragScroll(gesture);
        window.removeEventListener("keydown",stopEdgeOnModifier);
        window.removeEventListener("blur",cancelGesture);
      }
      function stopEdgeOnModifier(e){if(e.key==="Shift"||e.key==="Control")stopEdge();}
      function cancelGesture(){if(drag)finish({pointerId:drag.id,type:"pointercancel"});}
      slider.addEventListener("pointerdown",()=>{if(drag){window.addEventListener("keydown",stopEdgeOnModifier);window.addEventListener("blur",cancelGesture);}});
      slider.addEventListener("pointerup",finish);
      slider.addEventListener("pointercancel",finish);
      slider.addEventListener("lostpointercapture",finish);
      // Keyboard and assistive technology can adjust the same value without
      // leaving the thumb off centre except at a physical bound.
      slider.addEventListener("keydown",e=>{
        if(!["ArrowLeft","ArrowDown","ArrowRight","ArrowUp","Home","End","PageUp","PageDown"].includes(e.key))return;
        e.preventDefault();
        const direction=["ArrowLeft","ArrowDown","Home","PageDown"].includes(e.key)?-1:1;
        if(["Home","End","PageUp","PageDown"].includes(e.key)&&!e.shiftKey)
          setSliderValue(relativeSliderValue(f(exact),direction*(["Home","End"].includes(e.key)?1:.1),options));
        else setSliderValue(fineSliderValue(f(exact),direction,{...options,fineStep:e.shiftKey?fineStep(fineMode(e)):(normalStep||1)}));
        alignSlider(exact);
      });
      slider.addEventListener("input",()=>{
        if(drag)return;
        const rest=sliderRestPosition(f(exact),options);
        const {relative}=sliderGesturePosition(rest,slider.valueAsNumber/100-rest);
        setSliderValue(relativeSliderValue(f(exact),relative,options));
        alignSlider(exact);
      });
      pair.classList.add("editor-row-with-slider");
      pair.append(slider);
    }
    n.addEventListener("input",()=>n.setCustomValidity(""));
    const fromNumber = () => {
      if(p.autoDepth||p.readOnly)return;
      if (n.value === textShown) return;
      const x=n.valueAsNumber;
      const entered = int ? x : x === f(min) ? min : x === f(max) ? max : x / factor;
      const raw=positiveGeometryValue(entered,p.positiveMin);
      if (!n.checkValidity() || !Number.isFinite(raw)) { n.reportValidity(); return; }
      if ((min!=null && raw<min) || (max!=null && raw>max)) {
        n.setCustomValidity(bounds || "Enter a value in range.");
        n.reportValidity(); return;
      }
      const problem=p.validate?.(raw);
      if(problem){n.setCustomValidity(problem);n.reportValidity();return;}
      exact = raw; textShown = n.value=raw===entered?n.value:display(raw);
      alignSlider(raw);
      commit(raw);
    };
    const reveal=()=>{if(n.value===textShown&&!p.autoDepth)n.value=textShown=exactNumericField(f(exact));};
    n.addEventListener("focus",()=>{if(!numericAdjustmentActive())reveal();});n.addEventListener("numeric-step-start",reveal);
    const restoreDisplay=()=>{if(n.value===textShown&&!n.validity?.badInput&&n.checkValidity())n.value=textShown=display(exact);};
    n.addEventListener("numeric-step-end",restoreDisplay);n.addEventListener("blur",restoreDisplay);
    n.addEventListener("change",fromNumber);
    n.addEventListener("keydown", (e)=>{ if (e.key === "Enter") { e.preventDefault(); fromNumber(); } });
    pair.append(n);
    const alternatives=unitOptions(p.unit);
    const unitSlot=alternatives.length>1?el("select","hr-input-unit hr-unit-select"):el("span","hr-input-unit",unit);
    if(alternatives.length>1){
      unitSlot.setAttribute("aria-label",p.label+" units");
      unitSlot.dataset.unitKey=key;
      for(const choice of alternatives){
        const option=el("option",null,choice.label);option.value=choice.label;unitSlot.append(option);
      }
      unitSlot.value=unit;
      unitSlot.addEventListener("change",()=>onUnitChange(p.unit,key,unitSlot.value));
    }else if(!unit)unitSlot.setAttribute("aria-hidden","true");
    if(unit||alternatives.length>1){box.bind(unitSlot);if(tip&&alternatives.length>1)unitSlot.setAttribute("aria-describedby",box.id+"-hint");}
    pair.append(unitSlot);
    // Inspector and wizard share the joined value/unit component.
    if(!unit&&alternatives.length<=1)unitSlot.hidden=true;
    const entry=joinedValueField(document,n,unitSlot,{className:"hr-parameter-entry"});pair.prepend(entry);
    // Enclosure controls lead with the exact value and its units,
    // followed by the range adjustment, in both visual and keyboard order.
    if(slider&&(p.valueFirst||parent.closest(".editor-inspector-panel[id$='-inspector-enclosure']")))pair.append(slider);
    box.row.append(pair); box.end();
    return (raw) => {
      if (raw === exact) return;
      exact=raw; n.value=textShown=display(raw); n.setCustomValidity("");
      alignSlider(raw);
    };
  }
  function field(parent,p,state,changedField,useRange) {
    if(state===active&&experimentalControls()&&advancedEnclosure&&!enclosureControlShown(p,state.values,false))p={...p,advancedOnly:true};
    const dimension=chamberDimensionKey(p.key),model=dimension&&state===active?template(state):null;
    const nativeDimension=model?.params.find(q=>q.key===dimension);
    const holdRatio=!!nativeDimension&&ratioLocked(state,dimension);
    const geometryBefore=holdRatio?nativeChamberSize(dimension,state.values):null;
    // A partially imported zero optional chamber receives the same native
    // seed as explicitly enabling it; only this selected dimension is used.
    function volumePlan(v){
      const dimensionSpec=enclosureInputSpec(model,state,nativeDimension);
      let fallback=null;
      if(!nativeChamberSize(dimension,state.values)){
        const scratch={...state,values:{...state.values}};
        if(dimension==="Atc")wizardSetChamber(model,scratch,"throat",true,units);
        else if(dimension==="Lrc"&&model.params.some(q=>q.key==="rear_kind"))wizardSetChamber(model,scratch,"rear",scratch.values.rear_kind==="none"?"closed":scratch.values.rear_kind,units);
        for(const key of [p.key,dimension]){
          const spec=model.params.find(q=>q.key===key);
          if(!(scratch.values[key]>0)&&Number(spec?.value)>0)scratch.values[key]=spec.value;
        }
        fallback=scratch.values;
      }
      const spec=usesPairedHornChambers(model)?{...dimensionSpec,min:Math.max(dimensionSpec.min??0,.001)}:dimensionSpec;
      return chamberVolumeResize(p.key,state.values,v,spec,next=>{
        const shadow={...state,values:next};
        return enclosureValueProblem(model,shadow,p,v)||enclosureValueProblem(model,shadow,nativeDimension,next[dimension]);
      },fallback);
    }
    const nativeValidate=p.validate;
    const linked=state===active&&modernPortControls()&&template(state)?.family==="direct";
    function editPlan(v){
      const base=holdRatio?volumePlan(v):{values:{[p.key]:v}};
      if(base.error)return base;
      if(linked)return planLinkedPorts(template(state),state,base.values);
      return base;
    }
    if(holdRatio||linked)p={...p,...(holdRatio?{tip:(p.tip||"")+" Changing volume preserves the chamber aspect ratio."}:{}),validate:v=>(holdRatio?"":nativeValidate?.(v))||editPlan(v).error||""};
    const commit = (v) => {
      if(Object.is(state.values[p.key],v))return;
      if(holdRatio||linked){
        const result=editPlan(v);
        if(result.error){setStatus(result.error,true);return;}
        Object.assign(state.values,result.values);
      }else state.values[p.key]=v;
      changedField(p.key);
      if(holdRatio&&!geometryBefore&&nativeChamberSize(dimension,state.values)){
        const scroller=editorScroller(),top=scroller?.scrollTop;
        renderEditor();if(scroller)scroller.scrollTop=top;
      }
    };
    const val = state.values[p.key];
    if (p.portControl) {
      const box=tipControl(parent,p.label,p.tip);
      if(p.advancedOnly)box.row.dataset.advancedOnly="true";
      const input=el("input","editor-number");
      box.assign(input);if(p.accessibleLabel)input.setAttribute("aria-label",p.accessibleLabel);input.type="number";input.step="any";input.min=p.portControl==="k"?"-1":"0";
      const formatPort=v=>formatNumericField(Number(v),{key:"port:"+p.key,unit:p.unit});
      let exactPort=Number(val??p.value),shownPort=formatPort(exactPort);
      input.value=shownPort;
      input.placeholder=formatPort(p.value);
      input.dataset.desktopWheelStep=p.portControl==="k"?".001":".1";
      if(p.portControl==="k")input.dataset.desktopWheelNativeSentinel="-1";
      input.addEventListener("input",()=>input.setCustomValidity(""));
      const enter=()=>{
        if(input.value===shownPort)return;
        if(!input.checkValidity()){input.reportValidity();return;}
        const v=input.value.trim()===""?p.value:input.valueAsNumber;
        if(!Number.isFinite(v))return;
        if(p.portControl==="k"&&v>-1&&v<0){input.setCustomValidity("Enter 0 or more, or -1 for native correction.");input.reportValidity();return;}
        const problem=p.validate?.(v);
        if(problem){input.setCustomValidity(problem);input.reportValidity();return;}
        commit(v);
        exactPort=v;input.value=shownPort=formatPort(v);
      };
      const reveal=()=>{if(input.value===shownPort)input.value=shownPort=exactNumericField(exactPort);};
      input.addEventListener("focus",()=>{if(!numericAdjustmentActive())reveal();});input.addEventListener("numeric-step-start",reveal);
      const restoreDisplay=()=>{if(input.value===shownPort&&!input.validity?.badInput&&input.checkValidity())input.value=shownPort=formatPort(exactPort);};
      input.addEventListener("numeric-step-end",restoreDisplay);input.addEventListener("blur",restoreDisplay);
      input.addEventListener("change",enter);
      input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();enter();}});
      box.row.classList.add("editor-numeric-field");
      const pair=el("div","editor-row editor-numeric-row");
      const unitSlot=el("span","hr-input-unit","");unitSlot.setAttribute("aria-hidden","true");
      const entry=el("span","hr-unit-entry hr-parameter-entry");unitSlot.hidden=true;
      entry.append(input,unitSlot);pair.append(entry);
      box.row.append(pair);box.end();
      return;
    }
    if (p.choices) {
      if(p.key==="space"&&state!==draft){compactRadiationField(parent,p,val,commit);return;}
      const tip=p.tip || ("Choose " + p.label + ".");
      if(state===draft && p.choices.length>=2 && p.choices.length<=5)
        radioField(parent,p.label,p.choices,val,tip,commit,{focusKey:p.key});
      else {const select=selectField(parent,p.label,p.choices,val,tip,commit);if(p.accessibleLabel)select.setAttribute("aria-label",p.accessibleLabel);if(p.advancedOnly){const row=select.closest(".editor-field");row?.setAttribute("data-advanced-only","true");row?.setAttribute("title","Advanced option");}}
      return;
    }
    if (["boolean","bool","checkbox"].includes(p.type)) {
      const f = tipControl(parent,p.label,p.tip||("Enable or disable " + p.label + "."));
      const ctl = el("input","editor-check"); f.assign(ctl); if(p.advancedOnly)f.row.dataset.advancedOnly="true"; ctl.type = "checkbox"; ctl.checked = Boolean(val);
      ctl.addEventListener("change",()=>commit(ctl.checked)); f.row.append(ctl); f.end(); return;
    }
    if (["string","text"].includes(p.type)) {
      const f = tipControl(parent,p.label,p.tip||("Enter " + p.label + "."));
      const ctl = el("input","editor-text"); f.assign(ctl); ctl.type = "text"; ctl.value = val ?? "";
      ctl.addEventListener("change",()=>commit(ctl.value)); f.row.append(ctl); f.end(); return;
    }
    return numeric(parent,p,val,commit,useRange && p.slider !== false);
  }
  function refreshRatioControls(){
    for(const [key,control] of ratioControls){
      if(!control.holder.isConnected){ratioControls.delete(key);continue;}
      const g=nativeChamberSize(key,control.record.values);
      if(!g)continue;
      if(g.volume!==control.volume)control.draw();
      else control.sync?.(g.ratio);
      control.nativeSync?.(g.dimension);
    }
  }
  function chamberDimensionSelector(holder,key,model,record,isAuto=false){
    if(!experimentalControls()||record!==active||!chamberModeKeys(model).includes(key))return;
    const row=holder.querySelector(".editor-numeric-field"),label=row?.querySelector(".editor-label");
    if(!label)return;
    const number=row.querySelector("input[type=number]");
    if(number&&!number.hasAttribute("aria-label"))number.setAttribute("aria-label",label.textContent+" · "+key);
    const select=el("select","editor-select editor-chamber-dimension-mode");
    select.dataset.settingFocus=key+"-mode";
    select.setAttribute("aria-label","Chamber dimension mode · "+key);
    const nativeName=key==="Atc"?"Area":"Depth",ratioAvailable=!!nativeChamberSize(key,record.values);
    for(const [value,text] of [["manual",nativeName],["ratio","Aspect ratio"]]){
      const option=el("option",null,text);option.value=value;option.disabled=value==="ratio"&&!ratioAvailable;select.append(option);
    }
    select.value=isAuto||!ratioAvailable?"manual":chamberDepthMode(record,key,chamberRatio&&model.family==="direct");
    if(isAuto){select.options[0].textContent=nativeName+" · Auto";select.disabled=true;select.title="Auto depth calculates both chambers; the saved local mode returns when it is off.";}
    else select.title="Experimental feature: choose native "+nativeName.toLowerCase()+" or aspect ratio for this chamber.";
    select.addEventListener("change",()=>{
      if(!setChamberDepthMode(record,model,key,select.value,chamberRatio))return;
      const scroller=editorScroller(),top=scroller?.scrollTop;
      renderEditor();if(scroller)scroller.scrollTop=top;
      container.querySelector('[data-setting-focus="'+key+'-mode"]')?.focus({preventScroll:true});
      notify({presentationOnly:true});
    });
    label.replaceWith(select);
  }
  function chamberRatioField(parent,p,model,record,onChange,isAuto=false){
    const key=p.key;
    if(!ratioLocked(record,key)||!chamberVolumeKey(key)||!nativeChamberSize(key,record.values)||!chamberRatioBounds(key,record.values,enclosureInputSpec(model,record,p)))return false;
    const holder=el("div","editor-chamber-ratio");parent.append(holder);
    const control={holder,record,volume:null,sync:null,draw:null,nativeSync:null};
    function edit(ratio){
      const spec=enclosureInputSpec(model,record,p);
      return chamberRatioEdit(key,record.values,ratio,spec,value=>enclosureValueProblem(model,record,p,value));
    }
    control.draw=()=>{
      const g=nativeChamberSize(key,record.values),spec=enclosureInputSpec(model,record,p),bounds=chamberRatioBounds(key,record.values,spec);
      if(!g||!bounds)return;
      holder.replaceChildren();control.volume=g.volume;
      const label="Aspect ratio";
      const tip=isAuto?"Auto depth owns this dimension. Turn it off to lock the chamber aspect ratio.":"Acoustic depth divided by equivalent circular diameter (1 means equal). Changing aspect ratio keeps "+g.volumeKey+" unchanged; changing volume preserves the aspect ratio. Native "+key+" stays available in Advanced.";
      control.sync=numeric(holder,{label,accessibleLabel:"Chamber aspect ratio · "+key,unit:"n/a",unitKey:"chamber-ratio:"+key,min:bounds.min,max:bounds.max,step:.01,tip,
        ...(isAuto?{autoDepth:true}:{}),validate:r=>edit(r).error??""},g.ratio,r=>{
          const result=edit(r);
          if(result.error){setStatus(result.error);return;}
          if(Object.is(record.values[key],result.value))return;
          record.values[key]=result.value;onChange(key);
        },true);
      holder.querySelector('input[type=number]').dataset.settingFocus=key+"-ratio";
      chamberDimensionSelector(holder,key,model,record,isAuto);
    };
    control.draw();
    ratioControls.set(key,control);
    return control;
  }
  function shellTable(parent,title,columns,kind) {
    const table=el("table","editor-grid "+kind);
    if (title) table.append(el("caption","editor-grid-caption",title));
    else table.setAttribute("aria-label",parent.getAttribute("aria-label") || "Segment geometry");
    const widths=el("colgroup");
    for (const column of columns) widths.append(el("col","editor-geometry-col-"+column.key));
    table.append(widths);
    const heading=el("thead");
    const tr=el("tr");
    for (const column of columns) {
      const th=el("th","editor-geometry-head-"+column.key,column.label);
      th.scope="col"; tr.append(th);
    }
    heading.append(tr);
    const body=el("tbody");
    table.append(heading,body);
    parent.append(table);
    return body;
  }
  function rowLabel(row,label,kind) {
    const th=el("th","editor-grid-row-label editor-geometry-"+kind,label);
    th.scope="row"; row.append(th);
  }
  function geometry(parent,state,onEdit,redraw,{structuralOnly=false}={}) {
    const model = template(state);
    if (!model.sections?.length) {
      parent.append(el("p","editor-muted","This topology does not use adjustable horn segments.")); return;
    }
    for(const path of model.sections)state.sections[path.group]??=copy(path.items||[]);
    const experimental=experimentalControls();
    const areaModel=experimental?createHornAreaModel(model,state):createClassicAreaModel(model,state);
    if(experimental&&!structuralOnly&&supportsSteppedSegments(model)&&(advancedEnclosure||allowSteppedSegments(model,state))){
      const label=el("label","editor-stepped-segments"),toggle=el("input"),caption=el("span",null,"Allow stepped segments");
      toggle.type="checkbox";toggle.checked=allowSteppedSegments(model,state);toggle.dataset.editorGeometryFocus="stepped-segments";
      label.append(toggle,caption);if(!allowSteppedSegments(model,state)&&advancedEnclosure)label.dataset.advancedOnly="true";const tip="Off smooths stepped junctions using their nearest neighboring stations.";
      for(const target of [toggle,caption])bindParameterHint(target,tip,typeof target.showPopover==="function"?{show:showTooltip,dismiss:dismissTooltip}:{});
      toggle.addEventListener("change",()=>{
        if(!setAllowSteppedSegments(model,state,toggle.checked))return;
        onEdit();redraw();
      });
      parent.append(label);
    }
    let flareRangePanel=null;
    if(experimental&&!structuralOnly&&advancedEnclosure&&model.sections.some(p=>state.sections[p.group]?.length&&flareRangeProfiles(p).length)){
      const range=el("details","editor-compact-structure");range.dataset.advancedOnly="true";
      range.append(el("summary",null,"Flare range"));
      const panel=el("div","editor-flare-range");range.append(panel);flareRangePanel=range;
      const pathOptions=model.sections.filter(p=>state.sections[p.group]?.length&&flareRangeProfiles(p).length);
      let group=pathOptions[0].group,start=0,end=state.sections[group].length,profile="Con",param,startArea,endArea,totalLength;
      const show=()=>{
        panel.replaceChildren();
        const path=pathOptions.find(p=>p.group===group),rows=state.sections[group],offset=path.stationOffset??1;
        const info=flareRangeBounds(model,state,group,start,end);
        if(pathOptions.length>1)selectField(panel,"Path",pathOptions.map(p=>({value:p.group,label:pathHeading(model,p.group,p.label||p.group)})),group,"Only this path changes; no separate branch is edited.",v=>{
          group=v;start=0;end=state.sections[group].length;startArea=endArea=param=totalLength=undefined;show();
        });
        const stations=(first,last)=>Array.from({length:last-first+1},(_,i)=>({value:i+first,label:"S"+(offset+first+i)}));
        selectField(panel,"From",stations(0,rows.length-1),start,"First station within the selected path.",v=>{
          start=v;if(end<=start)end=start+1;startArea=endArea=totalLength=undefined;show();
        });
        selectField(panel,"To",stations(start+1,rows.length),end,"Last station; outside segments remain unchanged.",v=>{end=v;startArea=endArea=totalLength=undefined;show();});
        const profiles=flareRangeProfiles(path);
        if(!profiles.includes(profile))profile=profiles[0];
        selectField(panel,"Flare",profiles.map(value=>({value,label:profileNames[value]||value})),profile,"Uses one native flare law across the selected lengths, joining any steps inside this range. Other shapes remain individually editable.",v=>{profile=v;param=undefined;show();});
        // Only a truly free whole-path end can be resized by this operation.
        // Shared stations keep their existing values, including stepped anchors.
        if(start===0&&end===rows.length){
          if(info.editStart)numeric(panel,{label:"S"+offset+" area",unit:"cm2",min:1,max:1e7},startArea??info.startArea,v=>{startArea=v;},false);
          if(info.editEnd)numeric(panel,{label:"S"+(offset+end)+" area",unit:"cm2",min:1,max:1e7},endArea??info.endArea,v=>{endArea=v;},false);
          numeric(panel,{label:"Total length",unit:"cm",min:.0001,max:1e7,tip:"Changes all lengths proportionally within this full path."},totalLength??info.length,v=>{totalLength=v;},false);
        }
        const p=profileParam(path,profile);
        if(p)numeric(panel,{...p,label:p.label||"Flare parameter"},param??p.value??1,v=>{param=v;},false);
        const apply=el("button",null,"Apply flare");
        apply.type="button";apply.addEventListener("click",()=>{
          const result=applyFlareRange(model,state,{group,start,end,profile,param,startArea,endArea,totalLength});
          if(result.error){setStatus(result.error);return;}
          if(result.changed){onEdit();redraw();}
        });
        panel.append(apply);
      };
      show();
    }
    model.sections.forEach((path)=>{
      const list = state.sections[path.group];
      if (!list.length && !path.min) return;
      const box = el("fieldset","editor-path");
      box.append(el("legend",null,pathHeading(model,path.group,path.label || path.group)));
      parent.append(box);
      const min=Number(path.min ?? list.length), max=path.max == null ? undefined : Number(path.max);
      function constrainJunctions() {
        if (state.taps && list.length>=3 && (path.tapPath || path.group==="main" || model.sections.length===1)) {
          const before=JSON.stringify(Array.isArray(state.drivers?.rows) ? state.drivers.rows.map(row=>row.taps) : [state.taps]);
          const after=writeArrangement(state,readArrangement(state,list.length),list.length);
          if (before!==JSON.stringify(after.rows.map(row=>row.taps))) tapWarnings.add(state);
        }
        const upper = path.group==="main" ? {entry_station:list.length,stub_station:list.length+1} :
          ["front","rear"].includes(path.group) ? {[path.group+"_entry_station"]:list.length} : {};
        for (const [k,n] of Object.entries(upper)) if (state.values[k]>n) state.values[k]=n;
      }
      if (max!==min) {
        numeric(box,{label:"Segments",type:"int",value:list.length,min,max,geometryFocus:"count/"+path.group,
          tip:"Number of physical segments in this path. A driver or branch must connect at an existing junction."},
        list.length,(count)=>{
          if (!Number.isSafeInteger(count) || count < min || (max != null && count > max)) return;
          if (count > 4096) { setStatus("Enter 4,096 segments or fewer in one path."); redraw(); return; }
          if (count < list.length) list.length=count;
          const ps=choices(path.profiles);
          while (list.length<count) {
            const last=list.at(-1);
            const a=last?.b ?? 200;
            const profile=(structuralOnly?last?.profile:null) ?? ps.find((q)=>q.value==="Cyl")?.value ?? last?.profile ?? ps[0]?.value ?? "Con";
            const info=profileParam(path,profile);
            list.push({a,b:a,l:last?.l ?? 30,profile,...(info ? {param:info.value ?? .5} : {})});
          }
          constrainJunctions();normalizeSteppedSegments(model,state);onEdit();redraw();
        },false);
      } else {
        box.append(el("p","editor-muted",list.length+(list.length===1 ? " segment" : " segments")+" · fixed by this topology"));
      }
      if (!list.length||structuralOnly) return;

      const offset=path.stationOffset ?? 1;
      // Share one area control across genuine serial junctions. Independent
      // paths and stepped endpoints are never merged just because areas match.
      const start=list.map((x,i)=>areaModel.get(path.group,i,"a")),end=list.map((x,i)=>areaModel.get(path.group,i,"b"));
      function referenceLabel(r){
        const p=model.sections.find(x=>x.group===r.group);
        const number=(p.stationOffset??1)+r.index+(r.side==="b"?1:0);
        const scope=pathScope(model,r.group);
        return (scope?scope+":":"")+"S"+number;
      }
      function controlLabel(node){
        if(!experimental)return {label:node.label,tip:node.tip};
        const r=node.refs[0],number=offset+r.index+(r.side==="b"?1:0);
        const partner=areaModel.partnerFor(node);
        if(partner)return {label:"S"+number,tip:serialAreaHint(referenceLabel(r),referenceLabel(partner),areaModel.steps)};
        return {label:"S"+number,tip:r.side==="a"?"Start area of this path.":"Terminal cross-sectional area of this path."};
      }
      function setArea(node,value){areaModel.set(node,value);}
      const tableBox=el("div","editor-geometry-scroll");
      tableBox.dataset.editorGeometryPath=path.group;
      tableBox.tabIndex=0;
      tableBox.setAttribute("role","region");
      tableBox.setAttribute("aria-label",(path.label || path.group)+" segment geometry");
      box.append(tableBox);
      const groups=el("div","editor-path-groups");
      tableBox.append(groups);
      const stationGroup=el("div","editor-path-group");
      const segmentGroup=el("div","editor-path-group");
      groups.append(stationGroup,segmentGroup);
      const stationBody=shellTable(stationGroup,"Cross-sectional areas",[
        {key:"station",label:"Station"},{key:"area",label:"Area"}
      ],"editor-geometry-grid editor-connected-grid editor-area-grid");
      const body=shellTable(segmentGroup,"Segment lengths",[
        {key:"segment",label:"Segment"},{key:"length",label:"Length"},{key:"flare",label:"Flare profile"}
      ],"editor-geometry-grid editor-connected-grid editor-length-grid");
      function addArea(row,{node:n,partner,step:downstream}) {
        const {label,tip}=controlLabel(n);
        rowLabel(row,label,"station");
        const td=el("td","editor-geometry-area");
        const a=areaModel.area(n);
        const r=n.refs[0],stepped=!!downstream;
        const fields=stepped?el("div","editor-area-with-step"):td;
        if(stepped)td.append(fields);
        n.sync=numeric(fields,{label:label+" · Area",unit:"cm2",unitKey:"geometry:"+path.group+":"+label+":area",min:1,max:1e7,table:true,valueFirst:state===active,
          rangeMax:Math.min(1e7,Math.max(a*3,1)),tip},a,(v)=>{setArea(n,v);onEdit();},true);
        if(stepped){
          const step=el("div","editor-area-step");
          step.append(el("span","editor-area-step-label","Step"));fields.append(step);
          downstream.sync=numeric(step,{label:label+" · Step",unit:"cm2",unitKey:"geometry:"+partner.group+":"+referenceLabel(partner)+":step",min:1,max:1e7,table:true,
            tip:"Area at "+referenceLabel(partner)+"."},
            areaModel.area(downstream),(v)=>{setArea(downstream,v);onEdit();},false);
        }
        row.append(td);
      }
      for(const station of areaModel.rowsFor(path.group)){
        const row=el("tr","editor-geometry-station-only");
        addArea(row,station);stationBody.append(row);
      }
      for (let i=0;i<list.length;i++) {
        const segment=list[i], idx=i+offset;
        const label="L"+idx+(idx<9 ? "" : "–")+(idx+1);
        const row=el("tr","editor-geometry-pair");
        rowLabel(row,label,"segment");

        const lengthCell=el("td","editor-geometry-length");
        numeric(lengthCell,{label:label+" · Length",unit:"cm",unitKey:"geometry:"+path.group+":"+label+":length",min:.0001,max:1e7,table:true,valueFirst:state===active,
          rangeMax:Math.min(1e7,Math.max(segment.l*3,1)),tip:"Length along the acoustic path between the two stations."},
          segment.l,(n)=>{segment.l=n;onEdit();},true);
        row.append(lengthCell);
        const flareCell=el("td","editor-geometry-flare");
        const ps=choices(path.profiles);
        const available=(ps.length ? ps : choices([segment.profile])).map((p)=>({...p,label:profileNames[p.value] ?? p.label}));
        const pBox=el("div","editor-flare-parameter");
        function renderShapeParameter() {
          pBox.replaceChildren();
          const p=profileParam(path,segment.profile) || (segment.param == null ? null :
            {label:"Flare parameter",min:0,tip:"Shape parameter used by this flare."});
          if (p) numeric(pBox,{...p,label:p.label || "Flare parameter"},
            segment.param ?? p.value ?? .5,(v)=>{segment.param=v;onEdit();},true);
        }
        const selector=selectField(flareCell,label+" · Flare",available,segment.profile,
          "Expansion law used inside "+label+". A cylinder uses the same area at both stations.",(p)=>{
            segment.profile=p;
            if (p==="Cyl") setArea(start[i],segment.a);
            const shape=profileParam(path,p);
            if (shape && segment.param==null) segment.param=shape.value ?? .5;
            if (!shape) delete segment.param;
            renderShapeParameter();onEdit();
          });
        selector.parentElement.firstElementChild.classList.add("editor-table-label");
        if(state===active)selector.parentElement.firstElementChild.textContent="Flare";
          if(state===active)selector.setAttribute("aria-label",label+" · Flare");
        flareCell.append(pBox);renderShapeParameter();
        row.append(flareCell);body.append(row);
      }
    });
    // The main editor has a single source for all mount taps. Keep the wizard
    // controls (and a fallback if a topology has no arrangement panel).
    if(flareRangePanel)parent.append(flareRangePanel);
    if (state.taps && (structuralOnly || !arrangementAvailable(model))) {
      const p=model.sections.find((p)=>p.tapPath) ?? model.sections.find((p)=>p.group==="main") ?? model.sections[0];
      const n=(state.sections[p.group] || []).length;
      const b=el("fieldset","editor-path");b.append(el("legend",null,"Driver taps"));parent.append(b);
      const stations=(lo,hi)=>Array.from({length:Math.max(0,hi-lo+1)},(_,i)=>({value:lo+i,label:"S"+(lo+i)}));
      const editTap=(index,value)=>{
        const pair=[...state.taps];pair[index]=value;
        const wasShared=state.drivers?.sharedChambers===true;
        const next=writeLeadTapPair(state,pair,n);
        if(wasShared && !next.sharedChambers) sharedChamberWarnings.add(state);
        tapWarnings.delete(state);onEdit();redraw();
      };
      selectField(b,"First tap",stations(2,state.taps[1]-1),state.taps[0],
        "First acoustic connection for mount 1. Choose an internal station before the second tap.",(s)=>editTap(0,s))
        .dataset.editorGeometryFocus="tap/first";
      selectField(b,"Second tap",stations(state.taps[0]+1,n),state.taps[1],
        "Second acoustic connection for mount 1. It must follow the first tap and be before the mouth.",(s)=>editTap(1,s))
        .dataset.editorGeometryFocus="tap/second";
      if(structuralOnly && arrangementAvailable(model)) b.append(el("p","editor-muted","Edit individual mounts after creating the record."));
      if(tapWarnings.has(state)) b.append(el("p","editor-driver-adjustment","One or more taps moved to remain inside the shorter horn."));
    }
    // The draft may move between behind-the-scenes compound models. Entry
    // changes never replace section arrays, chamber values or driver inputs.
    if(state===draft && model.mode==="compound"){
      const front=state.values.front_entry_station??1;
      const rear=state.values.rear_entry_station??1;
      const stationChoices=(side,start)=>Array.from(
        {length:Math.max(0,(state.sections[side]?.length||0)-start+1)},(_,i)=>{
          const n=i+start;
          return {value:n,label:n===1?"S1 · Throat":"S"+n+" · Between segments "+(n-1)+" and "+n};
        });
      const apply=(f,r)=>{
        const id=compoundWizardRoute(state,f,r);
        if(!id||!T.has(id))return;
        state.id=id;
        if(f>1)state.values.front_entry_station=f;else delete state.values.front_entry_station;
        if(r>1)state.values.rear_entry_station=r;else delete state.values.rear_entry_station;
        onEdit();redraw();
      };
      selectField(parent,"Front driver connection",stationChoices("front",rear>1?2:1),front,
        rear>1?"Move the rear connection to its throat before choosing the front throat.":"Choose the throat or an existing internal junction.",
        value=>apply(value,rear)).dataset.editorGeometryFocus="compound/front";
      selectField(parent,"Rear driver connection",front>1?stationChoices("rear",1):[{value:1,label:"S1 · Throat"}],rear,
        front>1?"Choose the throat or an existing internal junction.":"Rear offset requires a front offset.",
        value=>apply(front,value)).dataset.editorGeometryFocus="compound/rear";
      if(front===1)parent.append(el("p","editor-muted","Rear offset requires a front offset."));
      return;
    }
    for(const p of model.params || []) {
      if(!isConnection(p)) continue;
      const isStub=p.key==="stub_station";
      const side=p.key.startsWith("front_") ? "front" : p.key.startsWith("rear_") ? "rear" : "main";
      const count=(state.sections[side] || []).length;
      const first=isStub ? 1 : 2, last=isStub ? count+1 : count;
      const pathName=side==="main" ? "main horn" : side+" horn";
      const list=Array.from({length:Math.max(0,last-first+1)},(_,i)=>{
        const n=i+first;
        const where=n===1 ? "start of "+pathName : n===count+1 ? "mouth of "+pathName :
          "between segments "+(n-1)+" and "+n;
        return {value:n,label:"S"+n+" · "+where};
      });
      const label=isStub ? "Stub connection" : (side==="main" ? "Driver connection" : side[0].toUpperCase()+side.slice(1)+" driver connection");
      selectField(parent,label,list,state.values[p.key],
        isStub ? "Where the closed side branch joins the main horn. Only junctions in the current geometry are listed." :
          "Where this side of the driver connects between two sections of the horn.",value=>{
          state.values[p.key]=value;onEdit();
        });
    }
  }
  function profileParam(path, profile) {
    const meta = path.paramProfiles ?? path.profileParams ?? path.param;
    if (Array.isArray(meta)) return meta.includes(profile) ? {label:"Flare parameter",value:.5,min:0} : null;
    return meta?.[profile] ?? null;
  }
  function renderEditor() {
    ratioControls.clear();
    updateActivePower=()=>{};updateMaximumOutputControls=()=>{};updateRoomResponseControls=()=>{};updatePortLossControls=()=>{};
    depthControls.clear();autoDepthStatus=null;
    const model = template(active);
    dismissTooltip(); container.replaceChildren();
    if(topologyCaption){topologyCaption.textContent=model.label;topologyCaption.hidden=false;}
    else {const header = el("div","editor-header");header.append(el("h3","editor-record-name",model.label));container.append(header);}
    const tabs=el("div","editor-inspector-tabs");
    tabs.setAttribute("role","tablist");
    tabs.setAttribute("aria-label","Record parameter views");
    const views=[["driver","Driver"],["enclosure","Enclosure"],["signal","Signal & Power"]];
    const panels={},buttons={};
    if(inspectorTabs){inspectorTabs.replaceChildren(tabs);inspectorTabs.hidden=false;}
    else container.append(tabs);
    for(const [key,label] of views){
      const button=el("button","editor-inspector-tab",label);button.type="button";
      button.id=prefix+"-inspector-tab-"+key;
      button.setAttribute("role","tab");
      const panel=el("div","editor-form editor-inspector-panel");
      panel.id=prefix+"-inspector-"+key;
      panel.setAttribute("role","tabpanel");
      panel.setAttribute("aria-labelledby",button.id);
      button.setAttribute("aria-controls",panel.id);
      buttons[key]=button;panels[key]=panel;tabs.append(button);container.append(panel);
      button.addEventListener("click",()=>chooseInspector(key,true));
      button.addEventListener("keydown",e=>{
        const i=views.findIndex(([k])=>k===key);
        const index=e.key==="ArrowLeft"?(i+views.length-1)%views.length:e.key==="ArrowRight"?(i+1)%views.length:e.key==="Home"?0:e.key==="End"?views.length-1:-1;
        if(index<0)return;e.preventDefault();chooseInspector(views[index][0],true);buttons[views[index][0]].focus({preventScroll:true});
      });
    }
    let signalSignature="";
    function chooseInspector(key,restore){
      if(restore){inspectorScroll[inspectorView]=editorScroller()?.scrollTop||0;}
      inspectorView=key;
      if(panelTitle)panelTitle.textContent={driver:"Driver parameters",enclosure:"Enclosure parameters",signal:"Signal and power"}[key];
      for(const [k] of views){
        panels[k].hidden=k!==key;
        buttons[k].setAttribute("aria-selected",String(k===key));
        buttons[k].tabIndex=k===key?0:-1;
      }
      dismissTooltip();
      if(key==="signal")refreshSignal();
      if(restore){const scroller=editorScroller();if(scroller)scroller.scrollTop=inspectorScroll[key]||0;}
    }
    const wrapper=panels.enclosure;wrapper.classList.add("hr-format-aligned-values");
    const availableTopologies=[...T.values()];
    const shownTopology=editorTopologyOptionValue(availableTopologies,active.id);
    const configuration=el("fieldset","hr-format-group editor-enclosure-configuration");configuration.append(el("legend",null,"Configuration"));wrapper.append(configuration);
    const topologyPair=el("div","editor-enclosure-topology-row"),spaceHost=el("div","editor-enclosure-space");configuration.append(topologyPair);
    const topologyField=tipControl(topologyPair,"Enclosure type","");
    const topologyDropdown=createTopologyDropdown({options:editorTopologyOptions(availableTopologies),current:shownTopology,assign:topologyField.assign,choose:id=>{
        if(id===shownTopology)return;
        const target=T.get(id);if(!target)return;
        const previous=active,previousWarnings=topologySwitchWarnings;
        try{
          const {record,warnings}=convertTopology(active,template(active),target,newEditorRecord(target,units));
          // Existing tab metadata and per-record history are retained by
          // changed(), exactly like another field edit.
          active=record;
          const localModes=cleanChamberDepthModes(target,previous.chamberDepthModes,chamberRatio);
          if(localModes)active.chamberDepthModes=localModes;else delete active.chamberDepthModes;
          topologySwitchWarnings=warnings;paramGroup=null;selectedParam=null;
          autoDepthKey=null;autoDepthResult=null;autoDepthLastFit=null;autoDepthFailure=null;depthControls.clear();autoDepthStatus=null;
          inspectorScroll.enclosure=0;
          reconcileAutoDepth();renderEditor();notify({topologyChange:true});
          const scroller=editorScroller();if(scroller)scroller.scrollTop=0;
          container.querySelector("[data-topology-switch]")?.focus({preventScroll:true});dismissTooltip();
          setStatus("Changed to "+target.label+". "+(warnings.length?warnings.join(" ")+" ":"")+"Undo restores the previous enclosure.");
        }catch(error){
          active=previous;topologySwitchWarnings=previousWarnings;renderEditor();setStatus(error.message||"Could not switch enclosure.",true);
        }
      }});
    topologyDropdown.dataset.topologySwitch="true";topologyField.row.append(topologyDropdown);topologyField.end();topologyPair.append(spaceHost);
    if(topologySwitchWarnings.length){const warning=el("p","editor-muted",topologySwitchWarnings.join(" "));warning.setAttribute("role","status");configuration.append(warning);}
    if(modernPortControls()&&!modernPortDescriptors(model).length)
      configuration.append(el("p","editor-muted","Linked port controls are unavailable for this topology; native geometry remains editable."));
    refreshAdvancedSummary=()=>{};
    const enclosureParams=(model.params||[]).filter(p=>["chambers","geometry"].includes(groupFor(p)));
    const zeroSpaceSupported=choices(model.params?.find(p=>p.key==="space")?.choices??[]).some(a=>Number(a.value)===0);
    if(zeroSpaceSupported||experimentalControls()&&(enclosureParams.some(isAdvancedEnclosureParam)||model.sections?.length)){
      const bar=el("div","editor-advanced-enclosure");
      const label=el("label",null,"Advanced"),toggle=el("input");
      toggle.type="checkbox";toggle.id="enclosure-advanced-toggle";toggle.checked=advancedEnclosure;label.prepend(toggle);
      const summary=el("small","editor-muted");summary.id="enclosure-advanced-summary";toggle.setAttribute("aria-describedby",summary.id);
      bar.append(label,summary);configuration.append(bar);
      refreshAdvancedSummary=()=>{
        const details=enclosureSpecialistSummary(enclosureParams,active.values,p=>model.family==="direct"?enclosureParamVisible(model,active,p):showParam(p,active.values)&&(!usesPairedHornChambers(model)||pairedHornControlApplicable(model,active.values,p)));
        const count=(experimentalControls()?details.active:0)+(Number(active.values.space)===0?1:0);
        summary.textContent=advancedEnclosure?"Marked edge: Advanced-only field":count?count+" active advanced "+(count===1?"setting":"settings"):"";
        summary.hidden=!summary.textContent;
      };
      refreshAdvancedSummary();
      toggle.addEventListener("change",()=>{
        setAdvancedEnclosure(toggle.checked,{restoreInlineFocus:true});
        onAdvancedEnclosureChange(advancedEnclosure);
      });
    }

    const signalPanel=panels.signal;
    signalPanel.classList.add("editor-signal-panel");
    const signalHost=el("fieldset","editor-inline-signal");
    signalHost.append(el("legend",null,"Filters and delay"));
    const signalBody=el("div","editor-inline-signal-body");
    signalHost.append(signalBody);
    function refreshSignal(){
      const signature=JSON.stringify([active.drivers?.rows?.map(r=>r.mount),active.signal]);
      if(signature===signalSignature)return;
      signalSignature=signature;
      const signalRecord=active;
      showSignal(signalBody,{record:signalRecord,embedded:true,
        isCurrent:()=>active===signalRecord,getCurrentSignal:()=>active.signal,apply:signal=>{
        if(JSON.stringify(signal)===JSON.stringify(active.signal))return;
        if(signal)active.signal=copy(signal);else delete active.signal;
        // Keep live filter inputs mounted; the existing solver queue debounces
        // recomputation, while the valid state is saved immediately.
        signalSignature=JSON.stringify([active.drivers?.rows?.map(r=>r.mount),active.signal]);
        notify();
      }});
    }
    let repaintOtherSettings=()=>{},refreshDirectSettings=()=>{};
    const radiationHost=el("fieldset","editor-radiation-controls");wrapper.append(radiationHost);
    function repaintRadiation(){
      radiationHost.replaceChildren(el("legend",null,"Radiation and outlets"));spaceHost.replaceChildren();
      for (let p of (model.params || []).filter(p=>groupFor(p)==="radiation"&&(
        p.key==="spacing"?showParam({...p,showWhen:Object.fromEntries(Object.entries(p.showWhen??{}).filter(([key])=>key!=="radiation"))},active.values):showParam(p,active.values)))){
        if(p.key==="radiation")p={...p,label:"Reference output",tip:"Reference for phase, acoustic watts and maximum output. Power response uses its own outlet trace visibility."};
        if(model.id==="bp6p"&&active.values.Ap2===0&&["radiation","spacing"].includes(p.key))continue;
        const host=p.key==="space"?spaceHost:radiationHost;
        if(p.key==="space")p={...p,label:"Radiation space"};
        const hadZero=p.key==="space"&&Number(active.values.space)===0;
        field(host,p,active,k=>{notify();if(dependsOn(model,k)||k==="space"&&!advancedEnclosure&&hadZero!==(Number(active.values.space)===0))keepInPlace(host,repaintRadiation);refreshDirectSettings();repaintOtherSettings();},false);
      }
      radiationHost.hidden=radiationHost.children.length===1;
    }
    repaintRadiation();
    let repaintGeometry=()=>{}, repaintArrangement=()=>{}, repaintTappedSettings=()=>{}, settingsHost;
    if (model.sections?.length) {
      const pane = el(experimentalControls()?"fieldset":"details","editor-geometry"); if(!experimentalControls())pane.open=true;
      const controls=el("div","editor-geometry-fields");
      pane.append(el(experimentalControls()?"legend":"summary",null,"Geometry"),controls); wrapper.append(pane);
      settingsHost=pane;
      repaintGeometry=()=>{
        const focus=document.activeElement;
        const key=controls.contains(focus) ? focus.dataset?.editorGeometryFocus : "";
        const scroller=editorScroller();
        const top=scroller?.scrollTop ?? 0;
        const pathScroll=new Map([...controls.querySelectorAll(".editor-geometry-scroll")].map(node=>
          [node.dataset.editorGeometryPath,node.scrollLeft]));
        dismissTooltip();controls.replaceChildren();
        geometry(controls,active,notify,()=>{repaintGeometry();repaintArrangement();});
        if(key) [...controls.querySelectorAll("[data-editor-geometry-focus]")].find(node=>node.dataset.editorGeometryFocus===key)?.focus({preventScroll:true});
        for(const node of controls.querySelectorAll(".editor-geometry-scroll")) node.scrollLeft=pathScroll.get(node.dataset.editorGeometryPath)||0;
        repaintTappedSettings();repaintOtherSettings();
        if(scroller) scroller.scrollTop=top;
      };
      repaintGeometry();
    }
    if (model.family==="direct") settingsHost=directModelSettings(wrapper,model,active,{onDomainChange:repaintRadiation,registerRefresh:fn=>{refreshDirectSettings=fn;}}) ?? settingsHost;
    const pool=(model.params || []).filter(p=>{
      const group=groupFor(p);
      return !["radiation","driver"].includes(group) && !isConnection(p) &&
        !(model.family==="direct" && ["chambers","geometry"].includes(group));
    });
    if (pool.length && !settingsHost) {
      settingsHost=el("fieldset","editor-direct-geometry");
      settingsHost.append(el("legend",null,model.family==="direct"?"Enclosure geometry":"Horn geometry"));
      wrapper.append(settingsHost);
    }
    driverPanel(panels.driver,active,notify,{driveParent:signalPanel,repaintGeometry,registerArrangement:fn=>{repaintArrangement=fn;}});
    const roomSection=el("fieldset","hr-room-response");
    roomSection.append(el("legend",null,"Room response"));
    const roomRow=el("label","editor-maximum-option"),roomCheck=el("input");roomCheck.type="checkbox";
    roomRow.append(roomCheck,el("span",null,"In-room response"));
    const roomCurrent=el("div","hr-room-current"),roomName=el("span","hr-room-current-name"),roomMeta=el("small","editor-muted");
    const roomHeader=el("div","editor-room-header");roomHeader.append(roomCurrent); 
    const roomProfile=el("div","editor-room-profile");roomProfile.append(roomHeader,roomMeta);roomSection.append(roomRow,roomProfile);
    roomCheck.addEventListener("change",()=>onRoomResponseChange(roomCheck.checked));
    const libraryButton=el("button",null,"Choose profile…");libraryButton.type="button";libraryButton.title="Open the room profile library";libraryButton.setAttribute("aria-label","Room profile library");
    libraryButton.addEventListener("click",()=>onRoomImport("room-library"));
    const roomUpdate=el("button","hr-room-update-cue");roomUpdate.type="button";roomUpdate.hidden=true;roomUpdate.setAttribute("aria-label","Review updated room profile");roomUpdate.title="Profile updated in library. Review the updated profile.";roomUpdate.addEventListener("click",()=>onRoomImport("room-library"));const roomActions=el("div","hr-room-profile-actions");roomActions.append(libraryButton,roomUpdate);
    updateRoomResponseControls=()=>{
      const profile=getRoomProfile();
      roomCheck.disabled=!profile;roomCheck.checked=!!profile&&profile.enabled!==false;
      roomProfile.dataset.enabled=String(roomCheck.checked);
      roomName.textContent=profile?.name||"No profile selected";libraryButton.textContent=profile?"Change profile…":"Choose profile…";
      roomCurrent.replaceChildren(roomName);roomUpdate.hidden=true;
      if(profile?.category){const category=roomCategory(profile.category),badge=el("span","hr-badge hr-room-category",category.badge);badge.dataset.category=category.id;badge.title=category.label;roomCurrent.append(badge);}
      if(profile?.libraryId){
        const libraryState=appliedRoomProfileState(profile,readRoomProfiles(localStorage));
        if(libraryState==="updated")roomUpdate.hidden=false;
        if(libraryState==="missing"){
          const update=el("span","hr-room-library-update","Library entry removed");
          update.title="The response still uses its saved copy.";roomCurrent.append(update);
        }
      }
      if(profile){
        const freq=profile.records?.length?profile.records.map(r=>r[0]):profile.freq;
        roomMeta.textContent=Math.round(freq[0])+"–"+Math.round(freq.at(-1))+" Hz · "+(profile.phaseDeg?"Magnitude & phase":"Magnitude only");
      }else roomMeta.textContent="";
    };
    roomHeader.append(roomActions);
    updateRoomResponseControls();
    // Processing follows drive; output ceilings and room presentation remain distinct.
    signalPanel.insertBefore(signalHost,signalPanel.querySelector(":scope > .editor-maximum-output"));
    signalPanel.append(roomSection);
    chooseInspectorView=chooseInspector;chooseInspector(inspectorView,false);
    if (!pool.length) return;
    const paired=usesPairedHornChambers(model);
    const settings=el("fieldset","editor-parameters");
    settings.append(el("legend",null,experimentalControls()?(paired?"Chambers and ports":"Model options"):"Additional model settings"));
    const content=el("div","editor-model-settings");
    settings.append(content);wrapper.append(settings);
    const other=paired?pool.filter(p=>!hornChamberFields.has(p.key)):pool;
    const chamberContent=paired?el("div","editor-enclosure-groups"):null,otherContent=el("div","editor-enclosure-groups");
    if(chamberContent){content.append(chamberContent);repaintTappedSettings=chamberControls(chamberContent,model,active,notify,{onTapChange:repaintArrangement,onChamberChange:()=>{repaintRadiation();repaintOtherSettings();}});}
    content.append(otherContent);
    function renderSettings() {
      dismissTooltip();otherContent.replaceChildren();
      if(!experimentalControls()){
        otherContent.hidden=false;
      const visible=other.filter(p=>!p.portControl&&showParam(p,active.values));
      const visibleGroups=[...new Set(visible.map(groupFor))];
      if (!visibleGroups.length) return;
      const group=visibleGroups.includes(paramGroup)?paramGroup:visibleGroups[0];
      selectField(otherContent,"Group",visibleGroups.map(k=>({value:k,label:groups[k]})),group,
        "Choose a group of editable settings for this topology.",k=>keepInPlace(otherContent,()=>{
          paramGroup=k;selectedParam=null;renderSettings();
        })).dataset.settingFocus="group";
      const params=visible.filter(p=>groupFor(p)===group);
      let p=params.find(x=>x.key===selectedParam)||params[0];
      selectField(otherContent,"Parameter",params.map(x=>({value:x.key,label:x.label})),p.key,
        "Choose which setting to show as an exact input and, where applicable, a slider.",k=>keepInPlace(otherContent,()=>{
          selectedParam=k;renderSettings();
        })).dataset.settingFocus="parameter";
      const value=el("div");otherContent.append(value);
      if(p.key==="horn_filling"&&!supportsHornStuffing(model,active)){
        if(active.values.horn_filling==="none"){
          value.append(el("p","editor-muted","Horn stuffing requires finite Conical, Exponential or Parabolic sections."));
          return;
        }
        p={...p,choices:p.choices.filter(c=>c.value==="none")};
      }
      field(value,p,active,k=>keepInPlace(otherContent,()=>{
        notify();if(dependsOn(model,k)) renderSettings();
      }),true);
      for(const [i,control] of [...value.querySelectorAll("input,select")].entries())
        control.dataset.settingFocus="value-"+i;
      const ports=other.filter(p=>p.portControl&&showParam(p,active.values));
      if(ports.length){
        const group=el("div","editor-direct-group"+(experimentalControls()?" editor-compact-fields":""));
        group.append(el("h4","editor-direct-heading","Port options"));
        otherContent.append(group);
        for(const p of ports)field(group,p,active,notify,false);
      }
        return;
      }
      const visible=other.filter(p=>showParam(p,active.values)&&enclosureControlShown(p,active.values,advancedEnclosure));
      otherContent.hidden=!visible.length;
      settings.hidden=!chamberContent&&!visible.length;
      for(let p of visible){
        if(p.key==="horn_filling"&&!supportsHornStuffing(model,active)){
          if(active.values.horn_filling==="none")continue;
          p={...p,choices:p.choices.filter(c=>c.value==="none")};
        }
        const row=el("div","editor-direct-setting");otherContent.append(row);
        const spec=enclosureControlSpec(p);
        const change=k=>keepInPlace(otherContent,()=>{
          notify();if(dependsOn(model,k)||isAdvancedEnclosureParam(p))renderSettings();
        });
        const ratio=chamberRatioField(row,spec,model,active,change);
        if(!ratio||advancedEnclosure){
          const sync=field(row,ratio?{...spec,advancedOnly:true}:spec,active,change,true);
          if(ratio)ratio.nativeSync=sync;else chamberDimensionSelector(row,p.key,model,active);
        }
        for(const [i,control] of [...row.querySelectorAll("input,select")].entries())
          control.dataset.settingFocus ||= p.key+"-"+i;
      }
    }
    repaintOtherSettings=()=>keepInPlace(otherContent,renderSettings);
    renderSettings();
  }
  function keepInPlace(anchor, action) {
    const scrollers=[];
    for(let e=anchor;e;e=e.parentElement) {
      if(e.matches("#editor,.editor-pane,.editor-step")) scrollers.push([e,e.scrollTop]);
    }
    const fixed=scrollers.find(([e])=>/(auto|scroll)/.test(getComputedStyle(e).overflowY))?.[0]
      || document.scrollingElement;
    const top=anchor.getBoundingClientRect().top;
    const key=anchor.contains(document.activeElement)?document.activeElement.dataset.settingFocus:null;
    const page=document.scrollingElement;
    const pageY=page.scrollTop;
    action();
    for(const [e,y] of scrollers) e.scrollTop=y;
    page.scrollTop=pageY;
    if (key) {
      const control=[...anchor.querySelectorAll("[data-setting-focus]")].find(n=>n.dataset.settingFocus===key);
      if(control && control!==document.activeElement) control.focus({preventScroll:true});
    }
    if(fixed) fixed.scrollTop+=anchor.getBoundingClientRect().top-top;
  }
  const tappedLabels={
    Vtc:["Throat chamber volume (Vtc)","Volume between the front of the driver and the first tap."],
    Atc:["Throat chamber area (Atc)","Cross-sectional area of the chamber feeding the first tap."],
    Ap1:["Front duct area (Ap1)","Cross-sectional area of the optional internal duct into the first tap. Set area and length to zero for no duct."],
    Lp:["Front duct length (Lp)","Physical length of the internal duct into the first tap. Set area and length to zero for no duct."],
    Vrc:["Rear chamber volume (Vrc)","Volume between the rear of the driver and the second tap."],
    Lrc:["Rear chamber depth (Lrc)","Depth of the chamber feeding the second tap."],
    Ap:["Rear duct area (Ap)","Cross-sectional area of the optional internal duct into the second tap. This does not vent to the room."],
    Lpt:["Rear duct length (Lpt)","Physical length of the internal duct into the second tap. Set area and length to zero for no duct."]
  };
  function chamberControls(host,model,record,onEdit,{onTapChange=()=>{},onChamberChange=()=>{}}={}) {
    const v=record.values;
    const params=new Map((model.params||[]).map(p=>[p.key,p]));
    const tapped=model.mode==="tapped",mem=chamberMemory(record);
    const notify=()=>keepInPlace(host,onEdit);
    function changedChamber(update) {
      keepInPlace(host,()=>{update();render();onEdit();onChamberChange();});
    }
    function render(){
      dismissTooltip();host.replaceChildren();
      const throat=Number(v.Vtc)>0||Number(v.Atc)>0;
      const rear=params.has("rear_kind")&&v.rear_kind!=="none";
      if(tapped)host.append(el("p","editor-muted","Leave both chambers off if the two sides of the driver open straight into the horn."));
      const inInspector=record!==draft;
      function section(label){
        if(!inInspector)return host;
        const block=el("div","editor-direct-group editor-compact-fields");
        block.append(el("h4","editor-direct-heading",label));host.append(block);return block;
      }
      const tapChoices=inInspector&&tapped&&(record.sections.main?.length||0)>=3?section("Driver taps"):host;
      const throatGroup=section("C1 · Throat chamber");
      const rearGroup=params.has("rear_kind")?section("C2 · Rear chamber"):host;
      function numberRow(k,parent=host) {
        const p=params.get(k);
        if(!p || (experimentalControls()&&record!==draft&&!enclosureControlShown(p,v,advancedEnclosure))) return;
        const commonLabels={Vtc:"Throat chamber volume (Vtc)",Atc:"Throat chamber area (Atc)",Vrc:"Rear chamber volume (Vrc)",Lrc:"Rear chamber depth (Lrc)",Ap1:"Throat adapter area (Ap1)",Lp:"Throat adapter length (Lp)",Ap:"Rear port area (Ap)",Lpt:"Rear port length (Lpt)"};
        const [label,tip]=(tapped&&tappedLabels[k])||[commonLabels[k]||p.label,p.tip];
        const row=el("div");parent.append(row);
        const required=["Vtc","Atc","Vrc","Lrc","Ap1","Lp","Ap","Lpt","Tal"].includes(k);
        // Zero chamber dimensions are set together by the connection control.
        const spec=record===draft||!experimentalControls()?{...p,label,tip}:enclosureControlSpec({...p,label},{tip});
        const nativeSpec=enclosureInputSpec(model,record,{...spec,...(required?{min:.001}:null),validate:value=>enclosureValueProblem(model,record,p,value)});
        const ratio=chamberRatioField(row,nativeSpec,model,record,notify);
        if(!ratio||advancedEnclosure){
          const sync=field(row,ratio?{...nativeSpec,advancedOnly:true}:nativeSpec,record,notify,true);
          if(ratio)ratio.nativeSync=sync;else chamberDimensionSelector(row,k,model,record);
        }
        for(const [i,input] of [...row.querySelectorAll("input,select")].entries())
          input.dataset.settingFocus ||= k+"-"+i;
      }
      const switchOptions=[{value:false,label:"None"},{value:true,label:"Use chamber"}];
      function chamberChoice(parent,label,options,value,tip,change,key){
        if(record===draft)radioField(parent,label,options,value,tip,change,{focusKey:key});
        else selectField(parent,label,options,value,tip,change).dataset.settingFocus=key;
      }
      chamberChoice(throatGroup,inInspector?"Type":"Throat chamber",switchOptions,throat,
        tapped?"Add a chamber between the front of the driver and the first tap.":"Enable the throat chamber with positive volume and cross-sectional area.",
        enabled=>changedChamber(()=>wizardSetChamber(model,record,"throat",enabled,units,mem)),"throat");
      if(params.has("rear_kind")){
        const options=wizardRearOptions(model);
        chamberChoice(rearGroup,inInspector?"Type":"Rear chamber",options,v.rear_kind,
          tapped?"Add a chamber between the rear of the driver and the second tap.":"Select the rear chamber termination; dimensions start at the native preset.",
          value=>changedChamber(()=>wizardSetChamber(model,record,"rear",value,units,mem)),"rear");
      }
      if(record!==draft&&tapped){
        const n=record.sections.main?.length||0;
        if(n>=3){
          // Enclosure is the editor for the lead pair; driver arrangement
          // only edits the independent tap locations of additional mounts.
          const pair=readArrangement(record,n).rows[0].taps;
          const stations=(lo,hi)=>Array.from({length:Math.max(0,hi-lo+1)},(_,i)=>({value:lo+i,label:"S"+(lo+i)}));
          function editTap(index,value){
            keepInPlace(host,()=>{
              const nextPair=[...pair];nextPair[index]=value;
              const wasShared=record.drivers?.sharedChambers===true;
              const next=writeLeadTapPair(record,nextPair,n);
              if(wasShared&&!next.sharedChambers)sharedChamberWarnings.add(record);
              tapWarnings.delete(record);render();onEdit();onTapChange();
            });
          }
          selectField(tapChoices,"First tap",stations(2,pair[1]-1),pair[0],
            "First internal station of the lead driver mount (Mount 1).",
            value=>editTap(0,value)).dataset.settingFocus="enclosure-tap-first";
          selectField(tapChoices,"Second tap",stations(pair[0]+1,n),pair[1],
            "Second internal station of the lead driver mount (Mount 1), before the mouth.",
            value=>editTap(1,value)).dataset.settingFocus="enclosure-tap-second";
        }
        if(tapWarnings.has(record)){
          const note=el("p","editor-driver-adjustment","One or more taps moved to remain inside the shorter horn.");
          note.setAttribute("role","status");host.append(note);
        }
        if(sharedChamberWarnings.has(record)){
          const note=el("p","editor-driver-adjustment","Mount chambers switched to separate because the mounts no longer match in tap stations, mounting type or pair wiring.");
          note.setAttribute("role","status");host.append(note);
        }
      }
      function duct(side,label,keys,parent=host){
        if(!params.has(keys[0])||!params.has(keys[1]))return;
        const enabled=keys.slice(0,2).some(k=>v[k]>0);
        selectField(parent,label,[{value:false,label:"None"},{value:true,label:"Enabled"}],enabled,
          "Both dimensions are required. Restores previous values or uses the native preset.",
          next=>changedChamber(()=>setHornDuct(model,record,side,next,units,mem))).dataset.settingFocus=side+"-duct";
        if(enabled)keys.forEach(k=>numberRow(k,parent));
      }
      if(throat){
        ["Vtc","Atc"].forEach(k=>numberRow(k,throatGroup));
        if(params.has("Ap1")&&params.has("Lp"))duct("throat",tapped?"Front duct":"Throat adapter",["Ap1","Lp","throat_flare","Qp1","Kp1"],section("P1 · Throat duct"));
      }
      if(rear){
        ["Vrc","Lrc"].forEach(k=>numberRow(k,rearGroup));
        if(v.rear_kind==="lined")["Fr","Tal"].forEach(k=>numberRow(k,rearGroup));
        if(v.rear_kind==="vented"){const port=section("P2 · Rear port");["Ap","Lpt","Qp","Kp"].forEach(k=>numberRow(k,port));}
        if(tapped)duct("rear","Rear duct",["Ap","Lpt","Qp","Kp"],section("P2 · Rear duct"));
      }
    }
    render();
    return ()=>keepInPlace(host,render);
  }
  const directFieldNames={
    Vrc:"Rear chamber volume",Lrc:"Rear chamber depth",Ap:"Port area",Lpt:"Port length",
    QL:"Enclosure leakage",Fr:"Lining flow resistivity",Tal:"Lining thickness",
    Cmp:"Passive radiator compliance",Mmp:"Passive radiator moving mass",Rmp:"Passive radiator damping",
  };
  function classicDirectSpec(p) {
    const indexed=/^(Vc|Lc|Ap|Lp|Lo|Sp)(\d+)$/.exec(p.key);
    const [_,code,index]=indexed||[];
    const label=directFieldNames[p.key] || (code && {
      Vc:`Chamber ${index} volume`,Lc:`Chamber ${index} depth`,
      Ap:`Port ${index} area`,Lp:`Port ${index} length`,
      Lo:`Chamber ${index} driver offset`,Sp:`Passive radiator ${index} area`,
    }[code]);
    return label ? {...p,label:`${label} · ${p.key}`} : p;
  }
  function directSpec(p,groupLabel) {
    return experimentalControls()?enclosureControlSpec(p,{groupLabel}):classicDirectSpec(p);
  }
  function directModelSettings(wrapper,model,record,{onDomainChange=()=>{},registerRefresh=()=>{}}={}) {
    const all=(model.params||[]).filter(p=>["chambers","geometry"].includes(groupFor(p)));
    if(!all.length) return;
    const pane=el("fieldset","editor-direct-geometry");
    pane.append(el("legend",null,"Geometry"));
    if(model.id==="bp6s"&&record===active){
      const auto=el("div","editor-auto-depth");
      const label=el("label",null,"Auto depth"),toggle=el("input");toggle.type="checkbox";toggle.id="auto-depth-toggle";toggle.checked=!!record.autoDepth;label.prepend(toggle);
      autoDepthStatus=el("small",null,record.autoDepth?"Calculating depths…":"Automatically adjust modeled chamber depths for physical layout.");
      autoDepthStatus.id="auto-depth-status";toggle.setAttribute("aria-describedby",autoDepthStatus.id);
      auto.append(label,autoDepthStatus);pane.append(auto);
      toggle.addEventListener("change",()=>{if(toggle.checked)active.autoDepth=true;else delete active.autoDepth;autoDepthKey=null;autoDepthResult=null;autoDepthLastFit=null;autoDepthFailure=null;const scroller=editorScroller(),top=scroller?.scrollTop;reconcileAutoDepth();renderEditor();if(scroller)scroller.scrollTop=top;notify();});
    }
    const controls=el("div","editor-direct-controls");
    pane.append(controls);wrapper.append(pane);
    function renderPortLossEstimator(){
      if(record!==active)return;
      const available=modernPortDescriptors(model).flatMap(p=>{
        const key=p.k.replace(/^K/,"Q"),spec=model.params.find(q=>q.key===key);
        return spec&&Number(record.values[p.area])>0&&Number(record.values[p.length])>0&&enclosureParamVisible(model,record,spec)?[{...p,key,spec}]:[];
      });
      if(!available.length){updatePortLossControls=()=>{};return;}
      const section=el("fieldset","editor-port-loss-estimate hr-format-group");
      section.append(el("legend",null,"Port loss Q · Experimental"));controls.append(section);
      const readouts=[];
      const fmt=(v,digits=2)=>Number(v.toPrecision(5)).toLocaleString("en-GB",{maximumFractionDigits:digits});
      for(const port of available){
        const options=record.portLossEstimate?.[port.key]??{enabled:false,lossK:1};
        const row=el("label","editor-maximum-option"),check=el("input"),caption=el("span",null,available.length===1?"Estimate port loss Q (highly experimental)":"Estimate "+port.name.toLowerCase()+" loss Q (highly experimental)");
        check.type="checkbox";check.checked=options.enabled;check.setAttribute("aria-label",caption.textContent);
        row.append(check,caption);section.append(row);
        const host=el("div","editor-port-loss-fields");host.hidden=!check.checked;section.append(host);
        function setOptions(patch){
          const settings={...record.portLossEstimate,[port.key]:{...(record.portLossEstimate?.[port.key]??{enabled:false,lossK:1}),...patch}};
          const clean=cleanPortLossOptions(model,settings);
          if(clean)record.portLossEstimate=clean;else delete record.portLossEstimate;
          notify();
        }
        check.addEventListener("change",()=>{host.hidden=!check.checked;setOptions({enabled:check.checked});});
        const base=el("small","editor-muted","Low-level "+port.key+": "+record.values[port.key]+" (editable under Advanced).");host.append(base);
        numeric(host,{label:"Flow-loss K",accessibleLabel:port.name+" flow-loss K",unit:"n/a",min:0,max:100,step:.05,tip:"Sharp-ended reference quadratic loss coefficient. Roundover correction scales this value; 1 is uncalibrated. Not geometric end correction Kp."},options.lossK,v=>setOptions({lossK:v}),false);
        numeric(host,{label:"Bend radius",accessibleLabel:port.name+" bend radius",unit:"cm",min:0,max:10000,step:.1,tip:"One approximate 90° bend: centreline radius. Zero means no bend. Uses physical port length including the bend."},options.bendRadiusCm??0,v=>setOptions({bendRadiusCm:v}),false);
        numeric(host,{label:"Hydraulic diameter",accessibleLabel:port.name+" hydraulic diameter",unit:"cm",min:0,max:10000,step:.1,tip:"Zero uses equal-area circular diameter. For a rectangular slot use 4 × area / wetted perimeter."},options.hydraulicDiameterCm??0,v=>setOptions({hydraulicDiameterCm:v}),false);
        numeric(host,{label:"Inner roundover radius",accessibleLabel:port.name+" inner roundover radius",unit:"cm",min:0,max:10000,step:.1,tip:"Chamber-side lip blend radius, not bend radius. Zero is sharp. Uses radius / hydraulic diameter."},options.innerRoundoverCm??0,v=>setOptions({innerRoundoverCm:v}),false);
        numeric(host,{label:"Outer roundover radius",accessibleLabel:port.name+" outer roundover radius",unit:"cm",min:0,max:10000,step:.1,tip:"Other port-end lip blend radius (may be another chamber). Zero is sharp. Both ends act as entrances on alternate half cycles."},options.outerRoundoverCm??0,v=>setOptions({outerRoundoverCm:v}),false);
        const output=el("p","editor-port-loss-result");output.setAttribute("role","status");host.append(output);
        readouts.push(()=>{
          base.textContent="Low-level "+port.key+": "+record.values[port.key]+" (editable under Advanced).";
          const result=portLossResults?.[port.key];
          output.textContent=!check.checked?"":result?.error?"Manual Qp used: "+result.error:result&&Number.isFinite(result.q)?"Estimated Qp: "+(result.q===0?"0 (lossless)":fmt(result.q))+" @ "+fmt(result.frequencyHz)+" Hz · "+(Number.isFinite(result.qMin)&&Number.isFinite(result.qMax)?"range "+fmt(result.qMin)+"–"+fmt(result.qMax)+" · ":"")+"peak "+fmt(result.peakVelocity)+" m/s · added resistance "+fmt(result.lossResistance,1)+" Pa·s/m³"+(Number.isFinite(result.reynolds)?" · Re "+fmt(result.reynolds,0):"")+(Number.isFinite(result.strouhal)?" · St "+fmt(result.strouhal):"")+(Number.isFinite(result.frictionK)?" · wall K "+fmt(result.frictionK,3):"")+(Number.isFinite(result.bendK)?" · bend K "+fmt(result.bendK,3):"")+(Number.isFinite(result.endK)?" · effective end K "+fmt(result.endK,3):"")+(Number.isFinite(result.innerRoundoverRatio)&&Number.isFinite(result.outerRoundoverRatio)?" · inner/outer r/Dₕ "+fmt(100*result.innerRoundoverRatio,1)+"% / "+fmt(100*result.outerRoundoverRatio,1)+"%":"")+(result.stvRisk?" · STV onset risk (round proxy)":"")+".":"Calculating estimate…";
        });
      }
      const note=el("small","editor-muted","Iterates loss at each frequency and drive. Uses excess wall friction, one approximate 90° bend, and bidirectional rounded-inlet losses (Salvatti et al., JAES 2002, Fig. 27). Lip radii affect losses, not tuning or Kp. Larger radii than 20% of hydraulic diameter receive no extra benefit in this approximation; full flares and slot lip geometry are not modeled. Added loss fades near quarter-wave. Switching off restores manual Qp. K is uncalibrated.");
      section.append(note);
      updatePortLossControls=()=>{for(const refresh of readouts)refresh();};updatePortLossControls();
    }
    function render(){
      dismissTooltip();controls.replaceChildren();
      const visible=all.filter(p=>enclosureParamVisible(model,record,p)&&(!experimentalControls()||record===draft||enclosureControlShown(p,record.values,advancedEnclosure)));
      const ports=record===active&&modernPortControls()?modernPortDescriptors(model):[];
      const portSync=new Map();
      function change(k){
        keepInPlace(controls,()=>{
          if(k==="rear_kind"&&record.values[k]==="lined")wizardSetChamber(model,record,"rear","lined",units,chamberMemory(record));
          notify();
          if(k==="Ap2"&&model.id==="bp6p")onDomainChange();
          const nowVisible=all.filter(p=>enclosureParamVisible(model,record,p)&&(!experimentalControls()||record===draft||enclosureControlShown(p,record.values,advancedEnclosure)));
          if(dependsOn(model,k)||nowVisible.length!==visible.length||nowVisible.some((p,i)=>p!==visible[i])||
            ports.some(p=>!!portReference(p,record.values).frequency!==portSync.has(p.area))){render();return;}
          for(const sync of portSync.values())sync();
        });
      }
      function renderLinkedPort(host,port){
        const first=portReference(port,record.values);
        if(!first.frequency){host.append(el("p","editor-muted hr-modern-port-note",first.reason));return false;}
        const mode=portCalculationMode(record,port);
        const part=el("div","hr-modern-port");part.dataset.portArea=port.area;host.append(part);
        // One mutually exclusive calculated field per port; the choice
        // lives alongside the three value rows rather than taking another
        // inspector line. Mode changes are metadata-only.
        part.setAttribute("role","group");part.setAttribute("aria-label",port.name+" calculated field");
        const radioName=prefix+"-port-calculate-"+port.area;
        function chooseCalculated(next){
          if(next===mode)return;
          const modes={...record.portDesignModes,[port.area]:next};
          const safe=cleanPortDesignModes(model,modes);
          if(safe)record.portDesignModes=safe;else delete record.portDesignModes;
          keepInPlace(controls,render);notify({presentationOnly:true});
        }
        const coupled=ports.filter(p=>record.values[p.area]>0).length>1;
        if(!coupled){
          const note=el("p","editor-muted hr-modern-port-note","Nominal tuning reference with explicit K.");
          part.append(note);
        }
        const warning=el("p","editor-muted hr-modern-port-warning");warning.setAttribute("role","status");part.append(warning);
        const controlsByMode={};
        for(const name of ["frequency","area","length"]){
          const key=name==="area"?port.area:name==="length"?port.length:null;
          const parameter=key?enclosureInputSpec(model,record,all.find(p=>p.key===key)):{unit:"Hz",min:.000001};
          const label=name==="frequency"?"Tuning":name==="area"?"Area":"Length";
          const calculated=name===mode;
          const spec={...parameter,label,accessibleLabel:port.name+" "+label+(calculated?", calculated":""),unitKey:key?"param:"+key:"modern-port:"+port.area+":frequency",readOnly:calculated,retainDisabledSlider:!!key,
            tip:calculated?"Calculated from the other two inputs and connected net chamber volume.":name==="frequency"?"Nominal tuning reference, not a prediction of the complete response.":name==="length"?"Physical port length before end correction.":"Physical port cross-sectional area."};
          function getValue(){return key?record.values[key]:portReference(port,record.values).frequency;}
          const plan=value=>planLinkedPorts(model,record,key?{[key]:value}:{},{frequencyTargets:key?{}:{[port.area]:value}});
          spec.validate=value=>key?enclosureValueProblem(model,record,parameter,value)||plan(value).error||"":plan(value).error||"";
          const holder=el("div","editor-direct-setting");part.append(holder);
          controlsByMode[name]=numeric(holder,spec,getValue(),value=>{
            const result=plan(value);if(result.error){setStatus(result.error,true);return;}
            Object.assign(record.values,result.values);
            change(key||port.area);
          },!!key);
          for(const [i,n] of [...holder.querySelectorAll("input,select")].entries())n.dataset.settingFocus=port.area+"-"+name+"-"+i;
          const nativeLabel=holder.querySelector(".editor-numeric-field>.editor-label");
          const choice=el("label","hr-modern-port-choice"),radio=el("input","hr-modern-port-calculate");
          radio.type="radio";radio.name=radioName;radio.value=name;radio.checked=calculated;
          radio.dataset.settingFocus=port.area+"-calculate-"+name;
          radio.setAttribute("aria-label","Calculate "+port.name+" "+label.toLowerCase());
          choice.title="Select "+label.toLowerCase()+" to calculate it from the other two fields.";
          choice.append(radio,el("span",null,label));nativeLabel.replaceWith(choice);
          radio.addEventListener("change",()=>{if(radio.checked)chooseCalculated(name);});
          if(name==="frequency"&&coupled){
            holder.classList.add("hr-port-nominal-warning");
            const note=experimentalWarning(document,{label:"About this experimental tuning control",text:"Nominal tuning only. This estimate does not account for coupling between ports."});
            const row=el("span","hr-port-choice-line");choice.replaceWith(row);row.append(choice,note);
          }
        }
        function sync(){
          controlsByMode.frequency(portReference(port,record.values).frequency);
          controlsByMode.area(record.values[port.area]);controlsByMode.length(record.values[port.length]);
          warning.textContent=portSectionWarning(port,record.values);warning.hidden=!warning.textContent;
        }
        portSync.set(port.area,sync);sync();return true;
      }
      function group(label,items) {
        if(!items.length) return;
        const block=el("div","editor-direct-group"+(experimentalControls()?" editor-compact-fields":""));
        block.append(el("h4","editor-direct-heading",experimentalControls()?label.replace(/^Chamber (\d+)$/,"C$1 · Chamber $1").replace(/^Port (\d+)$/,"P$1 · Port $1").replace(/^Rear chamber$/,"C1 · Rear chamber").replace(/^Port$/,"P1 · Port").replace(/^Passive radiator$/,"PR · Passive radiator"):label));
        controls.append(block);
        const port=ports.find(p=>items.some(q=>q.key===p.area));
        const modern=port&&renderLinkedPort(block,port);
        for(const p of items){
          if(modern&&[port.area,port.length].includes(p.key))continue;
          const row=el("div","editor-direct-setting");block.append(row);
          const isAuto=record===active&&model.id==="bp6s"&&record.autoDepth&&/^Lc[12]$/.test(p.key);
          const spec={...(record===draft?enclosureInputSpec(model,record,p):directSpec(enclosureInputSpec(model,record,p),label)),validate:value=>enclosureValueProblem(model,record,p,value)};
          const ratio=chamberRatioField(row,spec,model,record,change,isAuto);
          const fieldSpec={...spec,...(isAuto?{label:spec.label+" · Auto",autoDepth:true}:{}),...(ratio?{advancedOnly:true}:{})};
          const sync=!ratio||advancedEnclosure?field(row,fieldSpec,record,change,true):null;
          if(ratio)ratio.nativeSync=sync;else chamberDimensionSelector(row,p.key,model,record,isAuto);
          if(isAuto&&sync)depthControls.set(p.key,sync);
          for(const [i,n] of [...row.querySelectorAll("input,select")].entries())
            n.dataset.settingFocus ||= p.key+"-"+i;
        }
      }
      for(const {label,items} of directGeometryGroups(visible))group(label,items);
      renderPortLossEstimator();
    }
    render();registerRefresh(()=>keepInPlace(controls,render));
    return pane;
  }
  function driverArrangementPanel(parent,state,onEdit,repaintGeometry) {
    const model=template(state);
    if(!arrangementAvailable(model)) return ()=>{};
    const section=el("fieldset","editor-driver-arrangement hr-format-aligned-values");
    section.append(el("legend",null,"Driver arrangement"));
    const controls=el("div","editor-driver-arrangement-controls");
    section.append(controls);parent.append(section);
    const tapped=isIndependentTapModel(model);
    const tapCount=()=>tapped ? (state.sections[model.sections.find(p=>p.tapPath || p.group==="main")?.group ?? "main"] || []).length : 0;
    const mounts=[
      {value:"single",label:"Single driver"},
      {value:"isobaric",label:"Isobaric pair"}
    ];
    const wiringOptions=[{value:"parallel",label:"Parallel"},{value:"series",label:"Series"}];
    const pairOptions=[{value:"",label:"Same as mounts"},...wiringOptions];
    const setPairWiring=(row,value)=>{if(value) row.coilWiring=value;else delete row.coilWiring;};
    const setMount=(row,mount)=>{row.mount=mount;if(mount==="single") delete row.coilWiring;};
    const pairTip="“Same as mounts” uses the wiring between mounts.";
    const stations=(lo,hi)=>Array.from({length:Math.max(0,hi-lo+1)},(_,i)=>({value:lo+i,label:"S"+(lo+i)}));

    const shortChoice=state===draft ? radioField : selectField;
    function linkedControl(node,key,brief=false) {
      if(node.matches("fieldset")){
        for(const [i,input] of [...node.querySelectorAll("input")].entries())input.dataset.editorArrangementFocus=key+"-"+i;
      } else node.dataset.editorArrangementFocus=key;
      if(brief) node.parentElement.firstElementChild.classList.add("editor-table-label");
      return node;
    }
    function render() {
      const focus=document.activeElement;
      const key=controls.contains(focus) ? focus.dataset?.editorArrangementFocus : "";
      const scroller=controls.closest(".editor-step")||editorScroller();
      const scrollTop=scroller?.scrollTop ?? 0;
      dismissTooltip();controls.replaceChildren();
      const n=tapCount(), config=readArrangement(state,n);
      const rows=config.rows;
      const cones=physicalDriverCount(config);
      const showMountWiring=rows.length>1 && !state.signal?.independent;
      const visiblePairOptions=showMountWiring ? pairOptions : wiringOptions;
      const pairValue=row=>row.coilWiring||(showMountWiring?"":config.wiring);
      const visiblePairTip=showMountWiring ? pairTip : "Choose how the two drivers within this isobaric pair are wired.";
      const commit=(repaint=false)=>{
        const next=writeArrangement(state,config,n);
        if(config.sharedChambers && !next.sharedChambers) sharedChamberWarnings.add(state);
        if(repaint) {
          tapWarnings.delete(state);
          repaintGeometry();
        }
        onEdit();render();
      };

      const mountTip="One driver or an ideal isobaric pair of matched drivers in acoustic phase. The coupling chamber is not modeled.";
      function appendArrangementSummary(){
        if(cones>1)controls.append(el("p","editor-driver-arrangement-summary",cones+" physical drivers · T/S values are per driver"));
      }
      const setup=el("div","editor-arrangement-setup");
      controls.append(setup);
      numeric(setup,{label:"Mount count",type:"integer",min:1,
        arrangementFocus:"mount-count",tip:"One mount may hold one driver or an isobaric pair."},
        rows.length,(count)=>{
          if(!Number.isSafeInteger(count) || count<1) return;
          if(count<rows.length) {
            rows.length=count;
            if(state.signal) {
              for(const key of Object.keys(state.signal.mounts)) if(+key>count) delete state.signal.mounts[key];
              if(count===1)state.signal.independent=false;
              if(!state.signal.independent && !Object.keys(state.signal.mounts).length &&
                 !state.signal.system.filters.length && !state.signal.system.highpass && !state.signal.system.delayMs)delete state.signal;
            }
          }
          while(rows.length<count) {
            rows.push({mount:tapped && !config.sharedChambers ? "single" : rows[0].mount,
              ...(tapped ? {taps:[...rows[0].taps]} : {}),
              ...((!tapped || config.sharedChambers) && rows[0].coilWiring ? {coilWiring:rows[0].coilWiring} : {})});
          }
          commit();
        },false);
      if(showMountWiring) linkedControl(shortChoice(setup,"Mount wiring",wiringOptions,config.wiring,
        "Choose how separate mounts connect at the amplifier. Pairs set to “Same as mounts” also use this choice.",
        value=>{config.wiring=value;commit();}),"wiring");
      if(state.signal?.independent) setup.append(el("p","editor-muted","Separate amplifier channels bypass shared wiring."));

      if(!tapped || (rows.length===1 && state!==draft)) {
        // For a lone tapped mount, the same simple rows avoid a redundant
        // single-entry mounting table. Tap stations still belong to Enclosure.
        linkedControl(shortChoice(setup,"Mounting type",mounts,rows[0].mount,
          mountTip+(!tapped&&rows.length>1?" All mounts share one driver location and mounting type.":""),
          value=>{for(const row of rows) setMount(row,value);commit();}),"mount-common");
        if(rows[0].mount==="isobaric") linkedControl(shortChoice(setup,"Pair wiring",visiblePairOptions,pairValue(rows[0]),visiblePairTip,
          value=>{for(const row of rows) setPairWiring(row,value);commit();}),"pair-common");
        appendArrangementSummary();
        if(tapped) {
          controls.append(el("p","editor-muted","Tap stations: Enclosure → Additional model settings."));
          if(tapWarnings.has(state))controls.append(el("p","editor-driver-adjustment","One or more taps moved to remain inside the shorter horn."));
        } else if(rows.length>1)controls.append(el("p","editor-muted","All mounts share one driver location."));
        return restore();
      }

      const canShare=canShareMountChambers(config);
      const chamberOptions=[{value:"separate",label:"Separate"},{value:"shared",label:"Shared"}];
      if(rows.length>1 && canShare) linkedControl(shortChoice(setup,"Mount chambers",chamberOptions,config.sharedChambers ? "shared" : "separate",
        "Share one set of chambers across mounts only when their tap stations, mounting types and effective pair wiring match. Otherwise each mount uses its own set.",
        value=>{
          if(value==="shared" && canShare) config.sharedChambers=true;
          else delete config.sharedChambers;
          sharedChamberWarnings.delete(state);commit();
        }),"mount-chambers");
      if(rows.length>1 && sharedChamberWarnings.has(state)) {
        const note=el("p","editor-driver-adjustment","Mount chambers switched to separate because the mounts no longer match in tap stations, mounting type or pair wiring.");
        note.setAttribute("role","status");controls.append(note);
      }
      const multiple=rows.length>1;
      const body=shellTable(controls,multiple?"Mounts and tap stations":"Mounting",[
        {key:"mount-number",label:"Mount"},{key:"mount-type",label:"Mounting"},
        ...(multiple?[{key:"tap-start",label:"First tap"},{key:"tap-end",label:"Second tap"}]:[])
      ],"editor-arrangement-table");
      for(const [i,row] of rows.entries()) {
        const tr=el("tr","editor-arrangement-mount");
        tr.dataset.mountStripe=String(i%2===1);
        const label="Mount "+(i+1);
        const cells=[el("td"),el("td"),el("td")];
        rowLabel(tr,label,"mount-number");
        linkedControl(selectField(cells[0],label+" mounting",mounts,row.mount,
          mountTip,
          value=>{setMount(row,value);commit();}),"mount/"+i,true);
        if(multiple && i===0) {
          // A read-only station reference makes the additional mount rows easy
          // to compare without duplicating the lead's Enclosure controls.
          for(const [j,cell] of cells.slice(1).entries()) {
            cell.textContent="S"+row.taps[j];
            cell.title="Mount 1 tap · change in Enclosure → Additional model settings";
          }
        } else if(multiple) {
          linkedControl(selectField(cells[1],label+" first tap",stations(2,row.taps[1]-1),row.taps[0],
            "First internal tap for this mount. This must precede its second tap. Other mounts may share this station.",
            value=>{row.taps[0]=value;commit();}),"tap-start/"+i,true);
          linkedControl(selectField(cells[2],label+" second tap",stations(row.taps[0]+1,n),row.taps[1],
            "Second internal tap for this mount. It must be after this mount’s first tap and before the mouth.",
            value=>{row.taps[1]=value;commit();}),"tap-end/"+i,true);
        }
        tr.append(...(multiple?cells:cells.slice(0,1)));body.append(tr);
        // Pair wiring has its own row, so every mount type and both tap fields
        // stay on the same horizontal line even in mixed arrangements.
        if(row.mount==="isobaric") {
          const pairRow=el("tr","editor-arrangement-pair-row");
          pairRow.dataset.mountStripe=tr.dataset.mountStripe;
          rowLabel(pairRow,"Pair wiring","mount-number");
          const pairCell=el("td");pairCell.colSpan=multiple?3:1;
          linkedControl(selectField(pairCell,label+" pair wiring",visiblePairOptions,pairValue(row),visiblePairTip,
            value=>{setPairWiring(row,value);commit();}),"pair/"+i,true);
          pairRow.append(pairCell);body.append(pairRow);
        }
      }
      appendArrangementSummary();
      controls.append(el("p","editor-muted",multiple?"Mount 1 tap stations: Enclosure → Additional model settings.":"Tap stations: Enclosure → Additional model settings."));
      if(tapWarnings.has(state)) controls.append(el("p","editor-driver-adjustment","One or more taps moved to remain inside the shorter horn."));
      restore();

      function restore() {
        if(key) [...controls.querySelectorAll("[data-editor-arrangement-focus]")].find(node=>node.dataset.editorArrangementFocus===key)?.focus({preventScroll:true});
        if(scroller) scroller.scrollTop=scrollTop;
      }
    }
    render();
    return render;
  }
  function driverPanel(parent,state,onEdit,{driveParent=parent,repaintGeometry=()=>{},registerArrangement=()=>{}}={}) {
    const model=template(state);
    const driver=(model.params || []).filter(p=>groupFor(p)==="driver" && showParam(p,state.values));
    const arrangements=arrangementAvailable(model);
    let updatePower=()=>{};
    const edited=()=>{updatePower();onEdit();};
    if (!driver.length) {
      if(arrangements) registerArrangement(driverArrangementPanel(parent,state,edited,repaintGeometry));
      return arrangements;
    }
    if (driver.some(isTS)) {
      const section=el("fieldset","editor-driver");
      const legend=el("legend",null,"T/S parameters");
      section.append(legend);
      const controls=el("div","editor-driver-table");
      section.append(controls);parent.append(section);
      renderDriverTable({container:controls,state,template:model,units,changed:edited,setStatus,onUnitChange,helpTarget:legend});
    }
    if (arrangements) registerArrangement(driverArrangementPanel(parent,state,edited,repaintGeometry));
    const drive=driver.filter(p=>!isTS(p));
    if (drive.length) {
      const section=el("fieldset","editor-drive hr-format-aligned-values");
      section.append(el("legend",null,"Amplifier and drive"));
      driveParent.append(section);
      const eg=drive.find(p=>p.key==="Eg");
      if(eg)updatePower=driveInputControls(section,state,edited,eg);
      for (const p of drive) if(p.key!=="Eg")field(section,p,state,edited,false);
      if (eg) {
        if(state===active){
          updateActivePower=updatePower;
          const button=el("button","editor-drive-limit-button","Set drive level to Xmax…");
          button.type="button";
          button.addEventListener("click",openDriveLimit);
          const driveActions=el("div","editor-signal-drive-actions");driveActions.append(button);section.append(driveActions);
          const limits=el("fieldset","editor-maximum-output hr-format-aligned-values");
          limits.append(el("legend",null,"Maximum output"));
          const limitControls={},limitRows={};
          for(const [key,label,title] of [
            ["enabled","Apply maximum output to all graphs","Predicts maximum output at each frequency using the enabled limits. Your drive voltage (Eg) stays unchanged."],
            ["xmaxEnabled","Limit by Xmax","One-way excursion rating per physical driver."],
            ["pmaxEnabled","Limit by Pmax","Rated real electrical input power per physical driver."],
            ["voltageEnabled","Limit by amplifier voltage","Maximum open-circuit RMS voltage per amplifier channel after signal filters."],
            ["portCompressionEnabled","Limit by port compression (highly experimental)","Approximate 1 dB onset using the revised STV Strouhal correlation. Editable vented and bandpass boxes only; not a nonlinear compression simulation."]
          ]){
            const row=el("label","editor-maximum-option"),check=el("input");check.type="checkbox";
            const caption=el("span",null,label);
            for(const target of [check,caption])bindParameterHint(target,title,typeof target.showPopover==="function"?{show:showTooltip,dismiss:dismissTooltip}:{});
            row.append(check,caption);
            const host=el("div","editor-limit-row");host.dataset.limit=key;host.append(row);limits.append(host);
            limitControls[key]=check;limitRows[key]=host;
            check.addEventListener("change",()=>onMaximumOutputChange({...getMaximumOutputOptions(),[key]:check.checked}));
          }
          const voltageInput=el("input","editor-number"),voltageEntry=el("span","hr-unit-entry editor-limit-value");
          voltageInput.type="number";voltageInput.step="any";voltageInput.min="0.01";voltageInput.dataset.desktopWheelStep="1";voltageInput.dataset.desktopWheelFloor=String(normalAdjustmentFloor({unit:"V",step:1}));
          voltageInput.setAttribute("aria-label","Amplifier voltage ceiling (V RMS)");
          voltageInput.title="Maximum RMS amplifier voltage, per channel. Default 320 V RMS.";
          voltageEntry.append(voltageInput,el("span","hr-input-unit","V RMS"));limitRows.voltageEnabled.append(voltageEntry);
          voltageInput.addEventListener("change",()=>{const v=voltageInput.valueAsNumber;if(Number.isFinite(v)&&v>0)onMaximumOutputChange({...getMaximumOutputOptions(),voltageLimit:v});else updateMaximumOutputControls();});
          const revealVoltage=()=>{const v=getMaximumOutputOptions().voltageLimit??320;if(voltageInput.value===formatNumericField(v,{quantity:"voltage",min:.01}))voltageInput.value=exactNumericField(v);};
          voltageInput.addEventListener("numeric-step-start",revealVoltage);
          voltageInput.addEventListener("focus",()=>{if(!numericAdjustmentActive())revealVoltage();});
          voltageInput.addEventListener("numeric-step-end",()=>{if(voltageInput.checkValidity())voltageInput.value=formatNumericField(getMaximumOutputOptions().voltageLimit??320,{quantity:"voltage",min:.01});});
          const marginInput=el("input","editor-number"),marginEntry=el("span","hr-unit-entry editor-limit-value");
          marginInput.type="number";marginInput.step="any";marginInput.min="0";marginInput.dataset.desktopWheelStep="5";marginInput.dataset.desktopWheelFloor=String(normalAdjustmentFloor({unit:"%",step:5}));
          marginInput.setAttribute("aria-label","Strouhal safety margin (%)");
          marginInput.title="Additional margin on the empirical minimum Strouhal number, reducing available peak velocity. Zero uses the nominal experimental threshold.";
          const marginCaption=el("span","editor-strouhal-label","Strouhal safety margin");
          const marginValue=el("span","hr-unit-entry editor-strouhal-value");marginValue.append(marginInput,el("span","hr-input-unit","%"));
          marginEntry.classList.add("editor-strouhal-entry");marginEntry.append(marginCaption,marginValue);limitRows.portCompressionEnabled.append(marginEntry);
          marginInput.addEventListener("change",()=>{const v=marginInput.valueAsNumber;if(Number.isFinite(v)&&v>=0)onMaximumOutputChange({...getMaximumOutputOptions(),portCompressionMargin:v});else updateMaximumOutputControls();});
          const revealMargin=()=>{const v=getMaximumOutputOptions().portCompressionMargin??0;if(marginInput.value===formatNumericField(v,{unit:"%",min:0}))marginInput.value=exactNumericField(v);};
          marginInput.addEventListener("numeric-step-start",revealMargin);
          marginInput.addEventListener("focus",()=>{if(!numericAdjustmentActive())revealMargin();});
          marginInput.addEventListener("numeric-step-end",()=>{if(marginInput.checkValidity())marginInput.value=formatNumericField(getMaximumOutputOptions().portCompressionMargin??0,{unit:"%",min:0});});
          const portHint=el("p","editor-muted","Experimental ~1 dB onset estimate, not actual loss. Assumes equivalent round ports; short, flared, slot and bent ports may differ substantially.");
          const source=el("a",null,"STV / port optimizer");source.href="https://freespeakertools.com/port-optimizer/";source.target="_blank";source.rel="noopener noreferrer";portHint.append(" ",source);limits.append(portHint);
          // Keep each input with its enabling checkbox, not below unrelated limits.
          driveParent.append(limits);
          updateMaximumOutputControls=()=>{
            const options=getMaximumOutputOptions();
            limitControls.enabled.checked=!!options.enabled;
            limitControls.voltageEnabled.checked=options.voltageEnabled!==false;
            voltageInput.value=formatNumericField(options.voltageLimit??320,{quantity:"voltage",min:.01});voltageInput.disabled=!limitControls.voltageEnabled.checked;voltageEntry.hidden=voltageInput.disabled;
            limitControls.portCompressionEnabled.checked=!!options.portCompressionEnabled;
            marginInput.value=formatNumericField(options.portCompressionMargin??0,{unit:"%",min:0});marginInput.disabled=!limitControls.portCompressionEnabled.checked;marginEntry.hidden=marginInput.disabled;
            portHint.hidden=!limitControls.portCompressionEnabled.checked;
            for(const [key,rating] of [["xmaxEnabled","Xmax"],["pmaxEnabled","Pmax"]]){
              const value=state.hornrespDriver?.extra?.[rating];
              const available=Number.isFinite(value)&&value>0;
              limitControls[key].disabled=!available;
              limitControls[key].checked=available&&(options[key]??true);
            }
          };
          updateMaximumOutputControls();
        }
      }
    }
    return true;
  }
  function driveInputControls(section,state,onEdit,eg) {
    const block=el("div","editor-signal-drive");
    const group=prefix+"-signal-drive-"+(++serial);
    const radios={},inputs={};
    let setting=driveInputFor(state);
    const row=(mode,label)=>{
      const line=el("div","editor-signal-drive-row");line.dataset.driveMode=mode;
      const choice=el("label","editor-signal-drive-choice");
      const radio=el("input");radio.type="radio";radio.name=group;radio.value=mode;
      choice.append(radio,el("span",null,label));
      line.append(choice);block.append(line);radios[mode]=radio;
      radio.addEventListener("change",()=>{
        if(!radio.checked)return;
        setting={...setting,mode};state.driveInput={...setting};
        update();onEdit();
      });
      return line;
    };
    const number=(parent,key,label,unit,min,step)=>{
      const entry=el("span","hr-unit-entry");
      const input=el("input","editor-number");
      input.type="number";input.step="any";input.required=true;input.min=String(min);
      input.dataset.desktopWheelStep=String(step);input.dataset.desktopWheelFloor=String(normalAdjustmentFloor({unit,step,key}));input.setAttribute("aria-label",label);
      entry.append(input,el("span","hr-input-unit",unit));parent.append(entry);inputs[key]=input;
      return input;
    };
    const v=number(row("voltage","Voltage"),"voltage","Signal voltage (Eg)","V RMS",eg.min??.01,eg.step??.01);
    const powerRow=row("power","Power rating");
    const pair=el("div","editor-signal-rating hr-format-independent-values");
    const w=number(pair,"watts","Amplifier power (W)","W",0,1);
    pair.append(el("span","editor-muted","at"));
    const z=number(pair,"ohms","Amplifier rated load (Ω)","Ω",0,.1);
    powerRow.append(pair);
    const hint=el("p","editor-muted editor-drive-hint","Rating is per amplifier channel: Eg = √(W × Ω).");
    hint.title="Power is an amplifier rating into the entered resistive load (per channel). Actual driver power uses simulated impedance; Rg and signal filters still apply.";
    block.append(hint);section.append(block);
    let shown={};
    function update() {
      setting=driveInputFor(state);
      radios.voltage.checked=setting.mode==="voltage";radios.power.checked=setting.mode==="power";
      for(const line of block.querySelectorAll("[data-drive-mode]"))line.dataset.active=String(line.dataset.driveMode===setting.mode);
      v.disabled=setting.mode!=="voltage";w.disabled=z.disabled=setting.mode!=="power";
      const next={
        voltage:formatNumericField(state.values.Eg,{key:"drive:voltage",quantity:"voltage",min:eg.min??.01}),
        watts:formatNumericField(ratingFromVoltage(state.values.Eg,setting.loadOhms)??0,{key:"drive:watts"}),
        ohms:formatNumericField(setting.loadOhms,{key:"drive:load",quantity:"resistance"})
      };
      for(const [key,input] of Object.entries(inputs)){
        // Solver completion or another driver edit must not erase uncommitted typing.
        if(document.activeElement!==input||input.value===shown[key]||input.disabled){
          input.value=next[key];input.setCustomValidity("");
        }
        shown[key]=next[key];
      }
    }
    function commit(key) {
      const input=inputs[key];
      if(input.disabled||input.value===shown[key])return;
      const val=input.valueAsNumber;
      if(!input.checkValidity()||!Number.isFinite(val)||val<=0){
        input.setCustomValidity("Enter a positive finite value.");input.reportValidity();return;
      }
      if(key==="voltage"){
        state.values.Eg=val;
      }else{
        const load=key==="ohms"?val:setting.loadOhms;
        const watts=key==="watts"?val:ratingFromVoltage(state.values.Eg,setting.loadOhms);
        const voltage=voltageFromRating(watts,load);
        if(voltage===null){input.setCustomValidity("Enter a rating that produces at least 0.01 V RMS.");input.reportValidity();return;}
        state.values.Eg=voltage;setting={mode:"power",loadOhms:load};state.driveInput={...setting};
      }
      shown[key]=input.value;update();onEdit();
    }
    for(const [key,input] of Object.entries(inputs)){
      const reveal=()=>{
        if(input.disabled||input.value!==shown[key])return;
        const raw=key==="voltage"?state.values.Eg:key==="watts"?ratingFromVoltage(state.values.Eg,setting.loadOhms):setting.loadOhms;
        if(Number.isFinite(raw))input.value=shown[key]=exactNumericField(raw);
      };
      input.addEventListener("focus",()=>{if(!numericAdjustmentActive())reveal();});input.addEventListener("numeric-step-start",reveal);
      input.addEventListener("numeric-step-end",()=>{if(input.value===shown[key]&&input.checkValidity())update();});
      input.addEventListener("input",()=>input.setCustomValidity(""));
      input.addEventListener("change",()=>commit(key));
      input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();commit(key);}});
      input.addEventListener("blur",()=>{if(!input.checkValidity()){input.setCustomValidity("");input.value=shown[key];}else if(input.value===shown[key])update();});
    }
    update();return update;
  }
  function dependsOn(model,key) {
    return (model.params || []).some(({showWhen}) =>
      showWhen === key || showWhen?.key === key || (showWhen && typeof showWhen === "object" && owns(showWhen,key)));
  }
  function spacesFor(t) {
    const p=(t.params || []).find((p)=>p.key==="space");
    return p ? choices(p.choices) : [];
  }
  function validTemplates() {return wizardAvailableTemplates([...T.values()],location);}
  function pickDraft(id) {
    const model=T.get(id);
    if (!model) return;
    if(draft?.id!==id){
      if(draft)wizardDrafts.set(canonicalWizardId(draft.id),draft);
      const remembered=wizardDrafts.get(canonicalWizardId(id));
      draft=remembered&&validTemplates().some(t=>t.id===remembered.id)?remembered:makeWizardDraft(model);
    }
    const spaces=spacesFor(template(draft));
    if (spaces.length && spaces.some(s=>String(s.value)===String(location))) draft.values.space=location;
  }
  const draftChamberMemory=new WeakMap();
  function chamberMemory(record){
    if(!draftChamberMemory.has(record))draftChamberMemory.set(record,{});
    return draftChamberMemory.get(record);
  }
  function renderWizardStructure(host,refreshPreview){
    let advancedOpen=false;
    const redraw=()=>{
      const focused=document.activeElement;
      const key=host.contains(focused)?focused.dataset.editorGeometryFocus||focused.dataset.settingFocus:"";
      dismissTooltip();host.replaceChildren();
      const model=template(draft),v=draft.values,mem=chamberMemory(draft);
      const params=model.params||[];
      if(model.sections?.length){
        const section=el("fieldset","editor-compact-structure hr-format-aligned-values");section.append(el("legend",null,"Horn paths and connections"));host.append(section);
        if(model.mode==="offset")section.append(el("p","editor-muted","The driver enters an internal station; the upstream horn leg ends closed. A normal loaded horn feeds the throat instead."));
        if(model.id==="front-loaded")section.append(el("p","editor-muted","The front diaphragm face feeds the horn; the rear face is chamber-loaded."));
        if(model.id==="rear-loaded")section.append(el("p","editor-muted","The rear diaphragm face feeds the horn; the front face radiates directly into air."));
        geometry(section,draft,refreshPreview,redraw,{structuralOnly:true});
      }
      const chambers=el("fieldset","editor-compact-structure hr-format-aligned-values");chambers.append(el("legend",null,"Chambers"));
      if(params.some(p=>p.key==="Vtc")&&params.some(p=>p.key==="Atc")){
        radioField(chambers,"Throat chamber",[{value:false,label:"None"},{value:true,label:"Use chamber"}],hasThroatChamber(model,draft),"",on=>{
          wizardSetChamber(model,draft,"throat",on,units,mem);redraw();
        },{focusKey:"throat"});
      }
      const rear=params.find(p=>p.key==="rear_kind");
      if(rear){
        const options=wizardRearOptions(model);
        radioField(chambers,"Rear chamber",options,v.rear_kind,model.id==="front-loaded"?"The rear face must be enclosed in this layout. Use Rear-loaded horn for direct radiation from the opposite face.":"",next=>{
          wizardSetChamber(model,draft,"rear",next,units,mem);redraw();
        },{focusKey:"rear"});
      }
      if(chambers.children.length>1)host.append(chambers);
      if(model.sections?.length){
        const common=wizardCommonProfiles(model,draft),current=wizardCurrentProfile(model,draft);
        const whole=el("fieldset","editor-compact-structure hr-format-aligned-values");whole.append(el("legend",null,"Horn flare"));host.append(whole);
        const overall=[{value:"mixed",label:"Mixed / individual"},...common.map(value=>({value,label:profileNames[value]||value}))];
        selectField(whole,"All segments",overall,common.includes(current)?current:"mixed","Applies the selected profile to every path. Cylindrical sections use equal start and end areas.",value=>{
          if(value==="mixed"){advancedOpen=true;redraw();return;}
          wizardSetAllProfiles(model,draft,value,experimentalControls());redraw();
        }).dataset.editorGeometryFocus="profile/all";
        const detailed=el("details","editor-compact-advanced");detailed.open=advancedOpen;
        detailed.append(el("summary",null,"Advanced · individual segment profiles"));whole.append(detailed);
        detailed.addEventListener("toggle",()=>{advancedOpen=detailed.open;});
        for(const path of model.sections){
          const rows=draft.sections[path.group]||[];if(!rows.length)continue;
          const box=el("fieldset","editor-path");box.append(el("legend",null,path.label||path.group));detailed.append(box);
          const options=choices(path.profiles).map(p=>({...p,label:profileNames[p.value]||p.label}));
          for(const [i,row] of rows.entries())selectField(box,"Segment "+(i+1),options,row.profile,"",value=>{
            wizardSetProfile(path,rows,i,value,experimentalControls()?model:null,experimentalControls()?draft:null);advancedOpen=true;redraw();
          }).dataset.editorGeometryFocus="profile/"+path.group+"/"+i;
        }
      }
      host.append(el("p","editor-muted","Dimensions, filling, driver data and amplifier settings are edited after creating the record."));
      if(key)[...host.querySelectorAll("[data-editor-geometry-focus],[data-setting-focus]")].find(n=>(n.dataset.editorGeometryFocus||n.dataset.settingFocus)===key)?.focus({preventScroll:true});
      refreshPreview();
    };
    redraw();
  }
  function appendWizardPathSummary(pane,model,state){
    if(!model.sections?.length)return;
    const summary=el("div","editor-live-path-summary");
    summary.setAttribute("aria-label","Horn path segment profiles in physical order");
    for(const path of model.sections){
      const rows=state.sections[path.group]||[];if(!rows.length)continue;
      const line=el("div","editor-live-path-row");
      line.append(el("strong",null,path.label||path.group),el("span","editor-live-path-description",wizardPathDescription(rows)));
      summary.append(line);
    }
    pane.append(summary);
  }
  function renderWizard(focus=false) {
    const box=wizard;
    const available=validTemplates();
    if(step===2&&available.length){
      const compatible=available.some(t=>t.id===draft.id);
      pickDraft(compatible?draft.id:(available.find(t=>t.family===template(draft)?.family)||available[0]).id);
    }
    const model=template(draft);
    const lastFocus=!focus&&box.contains(document.activeElement) ? document.activeElement.dataset.wizardFocus : "";
    const lastScroll=focus ? 0 : (box.querySelector(".editor-step")?.scrollTop ?? 0);
    const listScroll=new Map([...box.querySelectorAll("[data-wizard-family-list]")].map(n=>[n.dataset.wizardFamilyList,n.scrollTop]));
    const configScroll=box.querySelector(".editor-wizard-combined-details")?.scrollTop??0;
    const review=step===8;
    let fitWarning="", refreshReview=()=>{};
    const warnings=()=>wizardReviewWarnings(draft,{
      tapAdjusted:tapWarnings.has(draft),sharedChambersAdjusted:sharedChamberWarnings.has(draft),fitWarning
    });
    // Use the same cabinet preview's actual fit warning regardless of the
    // selected view; generic draft estimates do not require review.
    function cabinetVisual(){
      const selected=template(draft), label=wizardLabel(selected);
      const visual=renderWizardCabinetPreview({...selected,label},draft,units,getModelPreview());
      const warning=visual?.querySelector(".hr-schematic-fit-warning");
      fitWarning=warning?.dataset.summary||warning?.textContent||"";
      return visual;
    }
    dismissTooltip(); box.replaceChildren();
    box.classList.toggle("editor-topology-step",step===2);
    box.classList.toggle("editor-wizard-combined",step===2);
    box.classList.toggle("editor-chamber-step",false);
    (dialog||box).classList.toggle("editor-geometry-step",false);
    const h=el("h2","editor-wizard-heading","New record · " + stages[step]);
    h.tabIndex=-1;h.id=prefix+"-wizard-title";
    (dialog||wizard).setAttribute("aria-labelledby",h.id);
    const heading=el("header","editor-wizard-header");
    const progress=el("span","editor-wizard-progress");
    heading.append(h,progress);box.append(heading);
    box.dataset.wizardStage=String(step);
    const content=el("div","editor-step"); box.append(content);
    if (step===2) {
      const map=new Map();
      for (const t of T.values()) for (const space of spacesFor(t)) map.set(Number(space.value),space);
      const real=map.size ? standardSpace.filter(x=>map.has(x.value)).map(x=>map.get(x.value)) : standardSpace;
      radiationField(content,real,location,v=>{location=v;renderWizard();});
      const combined=el("div","editor-wizard-combined-main");content.append(combined);
      const families=el("div","editor-wizard-family-grid");families.setAttribute("role","radiogroup");families.setAttribute("aria-label","Enclosure topology");combined.append(families);
      const choiceName=prefix+"-wizard-topology-"+(++serial);
      for(const group of wizardChoiceGroups([...T.values()],location)){
        const section=el("section","editor-wizard-family");const title=el("h3","editor-wizard-family-heading",group.label);
        title.id=prefix+"-wizard-family-"+group.family;section.setAttribute("aria-labelledby",title.id);
        section.append(title);
        const list=el("div","editor-wizard-family-options");list.dataset.wizardFamilyList=group.family;section.append(list);families.append(section);
        let previousGroup=null;
        for(const option of group.options){
          if(option.group!==previousGroup){list.append(el("h4","editor-wizard-family-subgroup",option.group));previousGroup=option.group;}
          const label=el("label","editor-wizard-topology-choice");
          const input=el("input","editor-choice-radio");input.type="radio";input.name=choiceName;input.value=option.value;
          input.checked=(option.variants||[option.value]).includes(draft.id)&&!option.disabled;
          input.disabled=option.disabled;input.dataset.wizardFocus="topology/"+option.value;
          input.setAttribute("aria-label",[option.code,option.name].filter(Boolean).join(" ")||option.label);
          if(option.disabled)label.title="Not available for this radiation space.";
          input.addEventListener("change",()=>{
            if(!input.checked||option.disabled)return;
            const id=option.allowed.includes(draft.id)?draft.id:option.allowed[0];
            if(id){pickDraft(id);renderWizard();}
          });
          label.append(input);
          appendTopologyBadgeLabel(label,option);list.append(label);
        }
      }
      if (available.length) {
        const previewArea=el("section","editor-preview-section");
        const previewHeader=el("header","editor-preview-header");
        const previewTitle=el("h3","editor-topology-diagram-title");
        previewTitle.id=prefix+"-enclosure-preview-title";
        previewArea.setAttribute("aria-labelledby",previewTitle.id);
        const diagrams=el("div","editor-topology-diagrams");
        const previewTabs=el("div","editor-preview-views");
        previewTabs.setAttribute("role","group");
        previewTabs.setAttribute("aria-label","Enclosure preview view");
        const previewButtons=new Map();
        for(const [view,label] of [["cabinet","Cabinet preview"],["topology","System topology"]]){
          const button=el("button",null,label);
          button.type="button";
          button.addEventListener("click",()=>{if(previewView!==view){previewView=view;renderDiagrams();}});
          previewButtons.set(view,button);previewTabs.append(button);
        }
        previewHeader.append(previewTitle,previewTabs);
        previewArea.append(previewHeader,diagrams);
        function renderDiagrams() {
          previewTitle.replaceChildren();
          appendTopologyBadgeLabel(previewTitle,displayTopology(T.get(draft.id),{wizard:true}));
          for(const [view,button] of previewButtons)button.setAttribute("aria-pressed",String(previewView===view));
          diagrams.replaceChildren();
          diagrams.dataset.count="1";
          const selected=template(draft),data=getTopologyDiagram(selected,draft),label=wizardLabel(selected);
          const pane=el("section","editor-topology-diagram-pane");
          pane.setAttribute("aria-label","Selected: "+label);
          const cabinet=cabinetVisual();
          const visual=previewView==="cabinet" ? cabinet : data ? renderTopologyDiagram(data) : null;
          if(visual)pane.append(visual);else pane.append(el("p","editor-topology-note",topologyNotes[selected.id]||"No preview is available for this layout."));
          appendWizardPathSummary(pane,selected,draft);diagrams.append(pane);
          refreshReview();
        }
        const layout=el("div","editor-compact-layout editor-wizard-combined-details");
        const structure=el("div","editor-compact-controls");
        layout.append(previewArea,structure);combined.append(layout);
        renderWizardStructure(structure,renderDiagrams);
      }
      if (!available.length) content.append(el("p","editor-note","No supported topology matches that placement."));
    } else {
      const summary=el("dl","editor-review");
      const add=(label,v)=>{summary.append(el("dt",null,label),el("dd",null,v));};
      const topologyValue=el("dd","editor-wizard-topology-label");
      appendTopologyBadgeLabel(topologyValue,displayTopology(model,{wizard:true}));
      summary.append(el("dt",null,"Topology"),topologyValue);
      if(wizardDriver)add("Driver",wizardDriver.name+(wizardDriver.source==="last-applied"?" · Last used from library":" · Default"));
      if(model.mode==="compound"){
        const station=side=>{const n=draft.values[side+"_entry_station"]??1;return n===1?"S1 · Throat":"S"+n;};
        add("Front driver connection",station("front"));add("Rear driver connection",station("rear"));
      }
      add("Placement",spacesFor(model).find(s=>String(s.value)===String(draft.values.space))?.label ??
        standardSpace.find(s=>String(s.value)===String(location))?.label ?? String(location));
      for (const p of model.sections || []) {
        const len=(draft.sections[p.group] || []).length;
        add(p.label || p.group,len + (len===1 ? " segment" : " segments"));
      }
      if((model.params||[]).some(p=>p.key==="Vtc")) add("Throat chamber",hasThroatChamber(model,draft)?"Enabled":"None");
      if((model.params||[]).some(p=>p.key==="rear_kind")) add("Rear chamber",hasRearChamber(model,draft)?(draft.values.rear_kind==="vented"?"Vented":draft.values.rear_kind==="lined"?"Lined":"Enabled"):"None");
      if(draft.values.horn_filling) add("Horn stuffing",draft.values.horn_filling==="all"?"Enabled":"None");
      if (draft.drivers) {
        const config=readArrangement(draft,isIndependentTapModel(model) ? (draft.sections.main || []).length : 0);
        add("Driver arrangement",config.rows.length+" "+(config.rows.length===1 ? "mount" : "mounts")+" · "+physicalDriverCount(config)+" physical drivers");
        if(config.rows.length>1) {
          if(!draft.signal?.independent) add("Wiring between mounts",config.wiring==="series" ? "Series" : "Parallel");
          if(isIndependentTapModel(model)) add("Mount chambers",config.sharedChambers ? "Shared across mounts" : "Separate at each mount");
        }
        for(const [i,row] of config.rows.entries()) {
          const label=row.mount==="isobaric" ? "Ideal isobaric pair" : "Single driver";
          const wiring=row.mount==="isobaric" ? " · "+(row.coilWiring||config.wiring)+" pair wiring"+(row.coilWiring || config.rows.length===1 || draft.signal?.independent ? "" : " (follows mount wiring)") : "";
          add("Mount "+(i+1),label+(row.taps ? " at "+row.taps.map(s=>"S"+s).join(" and ") : "")+wiring);
        }
      } else if (draft.taps) add("Taps",draft.taps.map(s=>"S"+s).join(" and "));
      const reviewSection=el("fieldset","editor-wizard-review-section hr-format-aligned-values");
      reviewSection.append(el("legend",null,"Record summary"),summary);content.append(reviewSection);
      cabinetVisual();
      for(const warning of warnings())content.append(el("p","editor-note",warning));
    }
    const nav=el("div","editor-nav");
    const mkButton=(caption,onClick)=>{
      const b=el("button",null,caption); b.type="button"; b.addEventListener("click",onClick); nav.append(b);return b;
    };
    mkButton("Cancel",closeWizard).classList.add("editor-wizard-cancel");
    if (review) mkButton("Back",()=>{step=2;renderWizard(true);}).classList.add("editor-wizard-back");
    const advance=mkButton("Create record",()=>{
      for (const node of content.querySelectorAll("input,select")) if (!node.checkValidity()) {node.reportValidity();return;}
      if (step===2 && !validTemplates().length) return;
      if (review||wizardRoute(warnings()).length===1) {
        const id=wizardOutputId(draft);
        const next=T.has(id)?{...draft,id}:draft;
        closeWizard();load(next);return;
      }
      step=8;renderWizard(true);
    });
    advance.classList.add("editor-wizard-primary");
    refreshReview=()=>{
      const route=wizardRoute(warnings());
      const needsReview=review||route.length>1;
      progress.hidden=!needsReview;
      progress.textContent=needsReview?"Step "+(review?2:1)+" of 2":"";
      advance.textContent=!review&&needsReview?"Review":"Create record";
    };
    refreshReview();
    if (step===2 && !validTemplates().length) advance.disabled=true;

    box.append(nav);
    if(step===2){
      for(const list of content.querySelectorAll("[data-wizard-family-list]")){
        const saved=listScroll.get(list.dataset.wizardFamilyList);
        if(saved!==undefined)list.scrollTop=saved;
        else{
          const selected=list.querySelector("input:checked")?.closest("label");
          if(selected){const r=selected.getBoundingClientRect(),p=list.getBoundingClientRect();if(r.bottom>p.bottom)list.scrollTop=r.bottom-p.bottom;}
        }
      }
      const details=content.querySelector(".editor-wizard-combined-details");if(details&&!focus)details.scrollTop=configScroll;
    }
    if (focus) h.focus();
    else {
      content.scrollTop=lastScroll;
      if(lastFocus)[...content.querySelectorAll("[data-wizard-focus]")]
        .find(input=>input.dataset.wizardFocus===lastFocus&&!input.disabled)?.focus({preventScroll:true});
    }
  }
  function closeWizard() {
    dismissTooltip();
    (dialog||wizard).classList.remove("editor-geometry-step");
    if (dialog?.open && dialog.close) dialog.close();
    else wizard.hidden=true;
    draft=null;wizardDriver=null;wizardDrafts.clear();opener?.focus?.(); opener=null;
  }
  function newRecord() {
    opener=document.activeElement;wizardDrafts.clear();
    wizardDriver=getInitialWizardDriver();
    draft=makeWizardDraft(T.get(canonicalWizardId(active.id))||template(active));
    location=active.values.space ?? 2; step=2; previewView="cabinet";
    wizard.hidden=false;
    if (dialog?.showModal && !dialog.open) dialog.showModal();
    renderWizard(true);
  }
  dialog?.addEventListener("cancel",(e)=>{e.preventDefault();closeWizard();});
  function load(state) {
    const model=T.get(state?.id);
    if (!model) throw new Error("This Hornresp topology is not available in the editor.");
    const d=defaults(model);
    for(const p of model.params||[])if(p.portControl)d.values[p.key]=p.nativeValue;
    portLossResults=null;
    active={...copy(state),id:model.id,values:{...d.values,...copy(state.values || {})},
      sections:{...d.sections,...copy(state.sections || {})}};
    const localModes=cleanChamberDepthModes(model,active.chamberDepthModes,chamberRatio);
    if(localModes)active.chamberDepthModes=localModes;else delete active.chamberDepthModes;
    const portModes=cleanPortDesignModes(model,active.portDesignModes);
    if(portModes)active.portDesignModes=portModes;else delete active.portDesignModes;
    const lossOptions=cleanPortLossOptions(model,active.portLossEstimate);if(lossOptions)active.portLossEstimate=lossOptions;else delete active.portLossEstimate;
    normalizeSteppedSegments(model,active);
    if (state.taps || d.taps) active.taps=copy(state.taps || d.taps);
    if(active.drivers && arrangementAvailable(model)) {
      const n=isIndependentTapModel(model) ? (active.sections.main || []).length : 0;
      writeArrangement(active,readArrangement(active,n),n);
    }
    paramGroup=null;selectedParam=null;topologySwitchWarnings=[];autoDepthKey=null;autoDepthResult=null;autoDepthLastFit=null;autoDepthFailure=null;depthControls.clear();autoDepthStatus=null;
    reconcileAutoDepth();renderEditor();notify();
  }
  function setUnits(value) {
    const next=normalizeUnitProfile(value);
    if (JSON.stringify(normalizeUnitProfile(units))===JSON.stringify(next)) return;
    const scroller=editorScroller(), top=scroller?.scrollTop;
    const focused=document.activeElement?.dataset?.unitKey;
    units=next;renderEditor();if (draft) renderWizard();
    if(scroller)scroller.scrollTop=top;
    if(focused){
      const host=draft?wizard:container;
      [...host.querySelectorAll("[data-unit-key]")].find(e=>e.dataset.unitKey===focused)?.focus({preventScroll:true});
    }
  }
  function refreshEnclosurePresentation(focus=null) {
    const scroller=editorScroller(),top=scroller?.scrollTop;
    renderEditor();if(draft)renderWizard();
    if(scroller)scroller.scrollTop=top;
    if(focus)container.querySelector(focus)?.focus({preventScroll:true});
  }
  function setAdvancedEnclosure(value,{restoreInlineFocus=false}={}) {
    const next=!!value;if(next===advancedEnclosure)return;
    advancedEnclosure=next;
    refreshEnclosurePresentation(restoreInlineFocus?"#enclosure-advanced-toggle":null);
  }
  function setChamberRatio(value,{restoreInlineFocus=false}={}) {
    const next=!!value;if(next===chamberRatio)return;
    chamberRatio=next;
    if(experimentalControls())refreshEnclosurePresentation();
  }
  renderEditor();
  return {load,setUnits,setAdvancedEnclosure,setChamberRatio,refreshEnclosurePresentation,
    getInspectorView(){return {view:inspectorView,scroll:{...inspectorScroll,[inspectorView]:editorScroller()?.scrollTop||0}};},
    restoreInspectorView(state){
      for(const key of Object.keys(inspectorScroll))inspectorScroll[key]=Math.max(0,Number(state?.scroll?.[key])||0);
      const view=["driver","enclosure","signal"].includes(state?.view)?state.view:"driver";
      chooseInspectorView(view,false);
      const scroller=editorScroller();if(scroller)scroller.scrollTop=inspectorScroll[view];
    },
    refreshAutoDepthPolicy(){if(active.autoDepth)notify();},
    applyFitRecommendation(patch){
      const model=template(active), shadow={...active,values:{...active.values,...patch}};
      for(const [key,value] of Object.entries(patch)){
        const param=model.params.find(p=>p.key===key);
        if(!param||!enclosureParamVisible(model,shadow,param)||!Number.isFinite(value)||value<=0)return false;
        const bounds=enclosureInputSpec(model,shadow,param);
        if(value<(bounds.min??-Infinity)||value>(bounds.max??Infinity)||enclosureValueProblem(model,shadow,param,value))return false;
      }
      const linked=planLinkedPorts(model,active,patch,{modern:modernPortControls()});
      if(linked.error){setStatus(linked.error,true);return false;}
      Object.assign(active.values,linked.values);
      autoDepthKey=autoDepthResult=autoDepthLastFit=autoDepthFailure=null;
      reconcileAutoDepth();refreshEnclosurePresentation();notify({fitRecommendation:true});
      return true;
    },setPortLossResults(value){portLossResults=value??null;updatePortLossControls();},setRoomResponseControls(){updateRoomResponseControls();},newRecord,getState:()=>copy(active),getRecordIdentity:()=>active,setMaximumOutputOptions(){updateMaximumOutputControls();},setSignal(signal){
    if(JSON.stringify(signal)===JSON.stringify(active.signal))return;
    const scroller=editorScroller(), top=scroller?.scrollTop;
    if(signal)active.signal=copy(signal);else delete active.signal;
    renderEditor();
    if(scroller)scroller.scrollTop=top;
    notify();
  },setDriveLimit(settings,voltage,signal){
    const scroller=editorScroller(),top=scroller?.scrollTop;
    if(settings)active.driveLimit=copy(settings);else delete active.driveLimit;
    if(Number.isFinite(voltage)&&voltage>0){
      active.values.Eg=voltage;
      if(signal)active.signal=copy(signal);else delete active.signal;
    }
    renderEditor();
    if(scroller)scroller.scrollTop=top;
    notify();
  },setImpedanceMinimum(value){
    if(Number.isFinite(value)&&value>0) impedanceMinimums.set(active,value);
    else impedanceMinimums.delete(active);
    updateActivePower();updateMaximumOutputControls();
  }};
}
