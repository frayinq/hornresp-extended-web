const { driveInputFor, voltageFromRating, ratingFromVoltage } = await import(new URL("./amp-power.js"+new URL(import.meta.url).search,import.meta.url));
const {unitOptions,resolveUnit,normalizeUnitProfile}=await import(new URL("./unit-preferences.js"+new URL(import.meta.url).search,import.meta.url));
/** Hornresp geometry editor and draft-only New Record wizard. */
const {showSignal}=await import(new URL("./signal.js"+new URL(import.meta.url).search,import.meta.url));
const { DRIVER_KEYS, renderDriverTable } = await import(new URL("./driver-table.js"+new URL(import.meta.url).search,import.meta.url));
const diagramModule = (path) => new URL(path+new URL(import.meta.url).search,import.meta.url);
const { relativeSliderValue, fineSliderValue, sliderPosition, sliderZeroStep, heldEdgeTick, sliderLimitPosition, sliderRestPosition, sliderGesturePosition } = await import(diagramModule("./relative-slider.js"));
const [{ renderTopologyDiagram }, { getTopologyDiagram, hasThroatChamber, hasRearChamber }, { renderCabinetPreview }] = await Promise.all([
  import(diagramModule("./topology-diagram.js")),import(diagramModule("./topology-diagram-data.js")),
  import(diagramModule("./cabinet-preview.js"))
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
const paraflexWizardLabels={
  ph1:"PH1 · Paraflex closed-side feed",ph2:"PH2 · Paraflex mouth-side feed",
  ph3:"PH3 · Paraflex lower main neck",ph4:"PH4 · Paraflex upper main neck"
};
function wizardLabel(t){return wizardFamilyFor(t.id)?.label||paraflexWizardLabels[t.id]||t.label;}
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
        options.push({value:variants[0],label:preset.label,group,variants});
        variants.forEach(variant=>remaining.delete(variant));
      }else{
        options.push({value:id,label:wizardLabel(t),group});
        remaining.delete(id);
      }
    }
  }
  for(const t of remaining.values())options.push({value:t.id,label:t.label,group:"Other layouts"});
  return options;
}
const profileNames = {
  Con: "Conical (Con)", Cyl: "Cylindrical (Cyl)", Exp: "Exponential (Exp)", Par: "Parabolic (Par)",
  Bes: "Bessel (Bes)", Hyp: "Hyperbolic (Hyp)", Lec: "Le Cléac’h (Lec)",
  Obl: "Oblate spheroidal (Obl)", Rad: "Radial (Rad)", Sph:"Spherical (Sph)", Tra:"Tractrix (Tra)"
};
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
        row[key]=roundStartingDimension(row[key],unit,system,.0001,1e7);
    }
  }
  // Fresh designs use a direct horn throat; a chamber can be added explicitly.
  // Keep stock imports and previously saved records unchanged.
  if(template.family==="horn"){
    for(const key of ["Vtc","Atc","Ap1","Lp"])if(Object.hasOwn(record.values,key))record.values[key]=0;
    if(["serial","offset","stubbed"].includes(template.mode)&&Object.hasOwn(record.values,"rear_kind"))record.values.rear_kind="closed";
    if(["tapped","compound"].includes(template.mode)&&Object.hasOwn(record.values,"rear_kind"))record.values.rear_kind="none";
  }
  if(template.mode==="tapped")Object.assign(record.values,{Vtc:0,Atc:0,rear_kind:"none",Vrc:0,Lrc:0,Ap1:0,Lp:0,Ap:0,Lpt:0});
  return record;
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
// The wizard only exposes pages supported by the selected solver template.
export const wizardStages=["Placement","System type","Topology","Geometry","Throat chamber","Rear chamber","Horn treatment","Driver","Review"];
export function chamberSide(p,model){
  if(["Vtc","Atc","Ap1","Lp","throat_flare","Qp1","Kp1"].includes(p.key))return "throat";
  if(["rear_kind","Vrc","Lrc","Fr","Tal","Ap","Lpt","Qp","Kp"].includes(p.key))return "rear";
  return "other";
}
export function wizardRoute(){return [0,1,2,8];}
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
    else{restore(["Vrc","Lrc"]);if(next==="vented")restore(["Ap","Lpt"]);}
    v.rear_kind=next;return true;
  }
  return false;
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
export function wizardSetProfile(path,rows,index,profile){
  const row=rows[index];if(!row||!choices(path.profiles).some(p=>p.value===profile))return false;
  row.profile=profile;
  // The only profile that requires changing area is a cylinder. Propagate its
  // required equal area through previously connected stations, not arbitrary gaps.
  if(profile==="Cyl"){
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
export function wizardSetAllProfiles(model,state,profile){
  if(!wizardCommonProfiles(model,state).includes(profile))return false;
  for(const path of model.sections||[])for(let i=0;i<(state.sections[path.group]||[]).length;i++)
    wizardSetProfile(path,state.sections[path.group],i,profile);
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
function matches(test, value) { return Array.isArray(test) ? test.includes(value) : test === value; }
function showParam(p, values) {
  if (!p.showWhen) return true;
  if (typeof p.showWhen === "string") return Boolean(values[p.showWhen]);
  if ("key" in p.showWhen && "value" in p.showWhen) return matches(p.showWhen.value, values[p.showWhen.key]);
  return Object.entries(p.showWhen).every(([k,v]) => matches(v,values[k]));
}

export function createEditor({ container, wizard, catalog, changed = () => {}, setStatus = () => {}, openDriveLimit = () => {}, getMaximumOutputOptions = () => ({enabled:false}), onMaximumOutputChange = () => {}, getRoomProfile = () => null, onRoomResponseChange = () => {}, onRoomImport = () => {}, onUnitChange = () => {}, inspectorTabs = null, topologyCaption = null, panelTitle = null }) {
  const T = new Map((catalog?.templates || []).map((t) => [t.id,t]));
  if (!T.size) throw new Error("No Hornresp templates were supplied.");
  if (!container || !wizard) throw new Error("The record editor and wizard need a container.");
  const prefix = "hr-edit-" + (++instance);
  const dialog = wizard.tagName === "DIALOG" ? wizard : wizard.closest?.("dialog");
  let serial = 0, units = "metric", active = newEditorRecord(T.values().next().value);
  let paramGroup, selectedParam;
  let inspectorView="driver";
  const inspectorScroll={driver:0,enclosure:0,signal:0};
  const editorScroller=()=>getComputedStyle(container).overflowY==="auto"?container:container.closest(".editor-pane");
  const tapWarnings=new WeakSet();
  const sharedChamberWarnings=new WeakSet();
  const lastThroat=new WeakMap();
  const impedanceMinimums=new WeakMap();
  let updateActivePower=()=>{},updateMaximumOutputControls=()=>{},updateRoomResponseControls=()=>{};
  const wizardDrafts=new Map();
  let draft = null, family = "horn", location = 2, step = 0, opener = null, previewView = "cabinet";
  const stages = wizardStages;

  const template = (state) => T.get(state.id);
  const notify = () => changed(copy(active));
  function tipControl(parent, label, tip) {
    const row = el("div","editor-field");
    const id = prefix + "-" + (++serial);
    const title = el("label","editor-label",label);
    title.htmlFor = id;
    const hint = el("span","editor-tip",tip);
    hint.id = id + "-hint";
    row.append(title);
    const floating = tip && typeof row.showPopover === "function";
    if (floating) {
      row.addEventListener("pointerenter",e=>{ if(e.pointerType==="mouse" || e.pointerType==="pen") showTooltip(row,tip); });
      row.addEventListener("pointerleave",()=>{ if(!row.contains(document.activeElement)) dismissTooltip(row); });
      row.addEventListener("focusin",()=>showTooltip(row,tip));
      row.addEventListener("focusout",e=>{ if(!row.contains(e.relatedTarget)) dismissTooltip(row); });
    } else if (tip) row.title = tip;
    parent.append(row);
    function assign(control, first = true) {
      if (first) control.id = id;
      else control.setAttribute("aria-label",label + " slider");
      if (tip) {
        control.setAttribute("aria-describedby",hint.id);
        if (!floating) control.title = tip;
      }
    }
    return {row,id,assign,end() { if (tip) row.append(hint); }};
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
    const formatDisplay = (value) => imperialDimension ? value.toFixed(dimensionPrecision(value,1)) : fmt(value,14);
    const int = (p.type === "integer" || p.type === "int") && factor===1;
    const min = p.min == null ? undefined : Number(p.min);
    const max = p.max == null ? undefined : Number(p.max);
    const bounds = [
      min != null && ("Minimum " + fmt(f(min),6)),
      max != null && ("Maximum " + fmt(f(max),6))
    ].filter(Boolean).join("; ");
    const tip = [p.tip || ("Adjust " + p.label + "."), unit && ("Display unit: " + unit + "."), bounds && (bounds + "."),useRange && "Relative slider: left divides by three, right triples, limited by the actual field range. The thumb rests nearer a nearby physical limit. Hold at either edge to continue scaling without releasing. Hold Shift for fine adjustment."].filter(Boolean).join(" ");
    const box = tipControl(parent,p.label,tip);
    box.row.classList.add("editor-numeric-field");
    if (p.table) {box.row.classList.add("editor-numeric-table-field");box.row.firstElementChild.classList.add("editor-table-label");}
    const pair = el("div","editor-row editor-numeric-row");
    const n = el("input","editor-number");
    box.assign(n);
    n.type = "number"; n.step = int ? "1" : "any";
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
      const rounded=formatDisplay(f(raw));
      if (imperialDimension) return rounded;
      return (min!=null && Number(rounded)<f(min)) || (max!=null && Number(rounded)>f(max))
        ? String(f(raw)) : rounded;
    };
    n.value = textShown = display(exact);
    n.required = true;
    let slider=null,drag=null;
    const options={min:min==null?-Infinity:f(min),max:max==null?Infinity:f(max),integer:int,
      imperial:imperialDimension,zeroStep:sliderZeroStep(p.unit,factor,p.step)};
    function alignSlider(raw) {
      if(!slider)return;
      const limit=sliderLimitPosition(f(raw),options);
      if(limit||!drag)slider.value=String(sliderRestPosition(f(raw),options)*100);
      slider.dataset.atLimit=limit<0?"min":limit>0?"max":"";
      slider.setAttribute("aria-valuetext",display(raw)+(unit?" "+unit:"")+(limit<0?" (minimum)":limit>0?" (maximum)":""));
    }
    function restoreDragScroll(gesture){
        if(!gesture)return;
        for(const [node,top,left] of gesture.scroll){node.scrollTop=top;node.scrollLeft=left;}
        const panel=gesture.scroll.find(([node])=>node.matches("#editor,.editor-pane,.editor-step"))?.[0];
        if(panel&&slider.isConnected)panel.scrollTop+=slider.getBoundingClientRect().top-gesture.anchorTop;
      }
    function setSliderValue(x) {
      if(!Number.isFinite(x))return;
      const raw=int?Math.round(x):x===options.min?min:x===options.max?max:x/factor;
      if(!Number.isFinite(raw))return;
      const changed=!Object.is(exact,raw);
      exact=raw;n.value=textShown=display(raw);n.setCustomValidity("");
      alignSlider(raw);
      if(changed){
        const scroll=drag?.scroll;
        commit(raw);
        if(scroll)restoreDragScroll(drag);
      }
    }
    if(useRange&&(min==null||max==null||max>min)) {
      slider=el("input","editor-range editor-precise-range");
      box.assign(slider,false);slider.type="range";
      slider.min="-100";slider.max="100";slider.step="1";slider.value="0";
      slider.dataset.relativeSlider="true";
      slider.title="Left: ⅓× · Right: 3× (within limits) · Hold edge: continue · Shift: fine.";
      alignSlider(exact);
      const pixelsPerTick=4;
      const fineMode=e=>e.shiftKey?(e.ctrlKey?"extra":"fine"):"normal";
      const fineStep=mode=>mode==="extra"?.01:.1;
      const track=()=>{
        const r=slider.getBoundingClientRect();
        // Native thumb and painted track are both 1rem wide/inset in style.css.
        // Map the pointer to the actual thumb-center travel, not a 10px guess.
        const inset=Math.min(r.width/2,parseFloat(getComputedStyle(document.documentElement).fontSize)/2||8);
        return {left:r.left+inset,width:Math.max(1,r.width-2*inset),centre:r.left+r.width/2};
      };
      function showPosition(t) {slider.value=String(Math.round(Math.max(-1,Math.min(1,t))*100));}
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
        if(e.button!==0||!e.isPrimary||drag)return;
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
        const gesture=drag;stopEdge();drag=null;alignSlider(exact);restoreDragScroll(gesture);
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
        else setSliderValue(fineSliderValue(f(exact),direction,{...options,fineStep:e.shiftKey?fineStep(fineMode(e)):1}));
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
      if (n.value === textShown) return;
      const x=n.valueAsNumber;
      const raw = int ? x : x === f(min) ? min : x === f(max) ? max : x / factor;
      if (!n.checkValidity() || !Number.isFinite(raw)) { n.reportValidity(); return; }
      if ((min!=null && raw<min) || (max!=null && raw>max)) {
        n.setCustomValidity(bounds || "Enter a value in range.");
        n.reportValidity(); return;
      }
      exact = raw; textShown = n.value;
      alignSlider(raw);
      commit(raw);
    };
    n.addEventListener("change",fromNumber);
    n.addEventListener("keydown", (e)=>{ if (e.key === "Enter") { e.preventDefault(); fromNumber(); } });
    pair.append(n);
    const alternatives=unitOptions(p.unit);
    const unitSlot=alternatives.length>1?el("select","hr-input-unit hr-unit-select"):el("span","hr-input-unit",unit);
    if(alternatives.length>1){
      unitSlot.setAttribute("aria-label",p.label+" units");
      unitSlot.title="Change display units without changing the value. Set the scope in the Units menu.";
      unitSlot.dataset.unitKey=key;
      for(const choice of alternatives){
        const option=el("option",null,choice.label);option.value=choice.label;unitSlot.append(option);
      }
      unitSlot.value=unit;
      unitSlot.addEventListener("change",()=>onUnitChange(p.unit,key,unitSlot.value));
    }else if(!unit)unitSlot.setAttribute("aria-hidden","true");
    pair.append(unitSlot);
    box.row.append(pair); box.end();
    return (raw) => {
      if (raw === exact) return;
      exact=raw; n.value=textShown=display(raw); n.setCustomValidity("");
      alignSlider(raw);
    };
  }
  function field(parent,p,state,changedField,useRange) {
    const commit = (v) => { if (Object.is(state.values[p.key],v)) return; state.values[p.key]=v; changedField(p.key); };
    const val = state.values[p.key];
    if (p.portControl) {
      const box=tipControl(parent,p.label,p.tip);
      const input=el("input","editor-number");
      box.assign(input);input.type="number";input.step="any";input.min=p.portControl==="k"?"-1":"0";
      input.value=String(val??p.value);
      input.placeholder=String(p.value);
      input.dataset.desktopWheelStep=p.portControl==="k"?".001":".1";
      if(p.portControl==="k")input.dataset.desktopWheelNativeSentinel="-1";
      input.addEventListener("input",()=>input.setCustomValidity(""));
      const enter=()=>{
        if(!input.checkValidity()){input.reportValidity();return;}
        const v=input.value.trim()===""?p.value:input.valueAsNumber;
        if(!Number.isFinite(v))return;
        if(p.portControl==="k"&&v>-1&&v<0){input.setCustomValidity("Enter 0 or more, or -1 for native correction.");input.reportValidity();return;}
        commit(v);
        input.value=String(v);
      };
      input.addEventListener("change",enter);
      input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();enter();}});
      box.row.classList.add("editor-numeric-field");
      const pair=el("div","editor-row editor-numeric-row");
      const unitSlot=el("span","hr-input-unit","");unitSlot.setAttribute("aria-hidden","true");
      pair.append(input,unitSlot);box.row.append(pair);box.end();
      return;
    }
    if (p.choices) {
      const tip=p.tip || ("Choose " + p.label + ".");
      if(state===draft && p.choices.length>=2 && p.choices.length<=5)
        radioField(parent,p.label,p.choices,val,tip,commit,{focusKey:p.key});
      else selectField(parent,p.label,p.choices,val,tip,commit);
      return;
    }
    if (["boolean","bool","checkbox"].includes(p.type)) {
      const f = tipControl(parent,p.label,p.tip||("Enable or disable " + p.label + "."));
      const ctl = el("input","editor-check"); f.assign(ctl); ctl.type = "checkbox"; ctl.checked = Boolean(val);
      ctl.addEventListener("change",()=>commit(ctl.checked)); f.row.append(ctl); f.end(); return;
    }
    if (["string","text"].includes(p.type)) {
      const f = tipControl(parent,p.label,p.tip||("Enter " + p.label + "."));
      const ctl = el("input","editor-text"); f.assign(ctl); ctl.type = "text"; ctl.value = val ?? "";
      ctl.addEventListener("change",()=>commit(ctl.value)); f.row.append(ctl); f.end(); return;
    }
    numeric(parent,p,val,commit,useRange && p.slider !== false);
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
    model.sections.forEach((path)=>{
      const list = state.sections[path.group] ??= copy(path.items || []);
      if (!list.length && !path.min) return;
      const box = el("fieldset","editor-path");
      box.append(el("legend",null,path.label || path.group));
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
          constrainJunctions();onEdit();redraw();
        },false);
      } else {
        box.append(el("p","editor-muted",list.length+(list.length===1 ? " segment" : " segments")+" · fixed by this topology"));
      }
      if (!list.length||structuralOnly) return;

      const offset=path.stationOffset ?? 1;
      // Map each segment endpoint to one station. A step has distinct upstream and downstream areas.
      const start=[], end=[];
      const addNode=(label,tip,i,side)=>({label,tip,refs:[[i,side]]});
      const linked=(left,right)=> path.continuous!==false && path.linkAreas!==false &&
        (path.continuous===true || path.linkAreas===true || left.b===right.a);
      start[0]=addNode("S"+offset,"Start area at the entrance to this path.",0,"a");
      for (let i=1;i<list.length;i++) {
        const label="S"+(offset+i);
        if (linked(list[i-1],list[i])) {
          const n=addNode(label,"Shared cross-sectional area at the junction of the adjoining segments.",i-1,"b");
          n.refs.push([i,"a"]); end[i-1]=n;start[i]=n;
        } else {
          end[i-1]=addNode(label+" (upstream)","Area on the upstream side of this stepped junction.",i-1,"b");
          start[i]=addNode(label+" (downstream)","Area on the downstream side of this stepped junction.",i,"a");
        }
      }
      end[list.length-1]=addNode("S"+(offset+list.length),"Terminal cross-sectional area at the end of the path.",list.length-1,"b");
      function setArea(node,value) {
        const visit=new Set(), pending=[node];
        while (pending.length) {
          const n=pending.pop();
          if (visit.has(n)) continue;
          visit.add(n);
          for (const [i,side] of n.refs) {
            list[i][side]=value;
            if (list[i].profile==="Cyl") pending.push(side==="a" ? end[i] : start[i]);
          }
          n.sync?.(value);
        }
      }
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
      function addArea(row,n) {
        rowLabel(row,n.label,"station");
        const td=el("td","editor-geometry-area");
        const [i,side]=n.refs[0];
        const a=list[i][side];
        n.sync=numeric(td,{label:n.label+" · Area",unit:"cm2",unitKey:"geometry:"+path.group+":"+n.label+":area",min:.0001,max:1e7,table:true,
          rangeMax:Math.min(1e7,Math.max(a*3,1)),tip:n.tip},a,(v)=>{setArea(n,v);onEdit();},true);
        row.append(td);
      }
      function addStationOnly(n) {
        const row=el("tr","editor-geometry-station-only");
        addArea(row,n);
        stationBody.append(row);
      }
      for (let i=0;i<list.length;i++) {
        const segment=list[i], idx=i+offset;
        const label="L"+idx+(idx<9 ? "" : "–")+(idx+1);
        if(i>0 && start[i]!==end[i-1]) addStationOnly(end[i-1]);
        addStationOnly(start[i]);
        const row=el("tr","editor-geometry-pair");
        rowLabel(row,label,"segment");

        const lengthCell=el("td","editor-geometry-length");
        numeric(lengthCell,{label:label+" · Length",unit:"cm",unitKey:"geometry:"+path.group+":"+label+":length",min:.0001,max:1e7,table:true,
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
        flareCell.append(pBox);renderShapeParameter();
        row.append(flareCell);body.append(row);
      }
      addStationOnly(end[list.length-1]);
    });
    // The main editor has a single source for all mount taps. Keep the wizard
    // controls (and a fallback if a topology has no arrangement panel).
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
    updateActivePower=()=>{};updateMaximumOutputControls=()=>{};updateRoomResponseControls=()=>{};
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
    const wrapper=panels.enclosure;
    const signalPanel=panels.signal;
    const signalHost=el("fieldset","editor-inline-signal");
    signalHost.append(el("legend",null,"Filters and delay"));
    const signalBody=el("div","editor-inline-signal-body");
    signalHost.append(signalBody);
    function refreshSignal(){
      const signature=JSON.stringify([active.drivers?.rows?.map(r=>r.mount),active.signal]);
      if(signature===signalSignature)return;
      signalSignature=signature;
      showSignal(signalBody,{record:active,embedded:true,apply:signal=>{
        const scroller=editorScroller(),top=scroller?.scrollTop||0;
        if(signal)active.signal=copy(signal);else delete active.signal;
        renderEditor();if(scroller)scroller.scrollTop=top;notify();
      }});
    }
    for (const p of (model.params || []).filter((p)=>groupFor(p)==="radiation" && showParam(p,active.values))) {
      field(wrapper,p,active,notify,false);
    }
    let repaintGeometry=()=>{}, repaintArrangement=()=>{}, settingsHost;
    if (model.sections?.length) {
      const pane = el("details","editor-geometry"); pane.open=true;
      const controls=el("div","editor-geometry-fields");
      pane.append(el("summary",null,"Horn geometry"),controls); wrapper.append(pane);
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
        if(scroller) scroller.scrollTop=top;
      };
      repaintGeometry();
    }
    if (model.family==="direct") settingsHost=directModelSettings(wrapper,model,active) ?? settingsHost;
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
    const roomSection=el("fieldset","editor-maximum-output");
    roomSection.append(el("legend",null,"Room response"));
    const roomRow=el("label","editor-maximum-option"),roomCheck=el("input");roomCheck.type="checkbox";
    roomRow.append(roomCheck,el("span",null,"In-room response"));roomSection.append(roomRow);
    const roomHint=el("p","editor-muted");roomSection.append(roomHint);
    roomCheck.addEventListener("change",()=>onRoomResponseChange(roomCheck.checked));
    updateRoomResponseControls=()=>{
      const profile=getRoomProfile();
      roomCheck.disabled=!profile;roomCheck.checked=!!profile&&profile.enabled!==false;
      roomHint.textContent=profile?profile.name+(profile.phaseDeg?" · Magnitude and phase":" · Magnitude only (no phase or group delay)")+". Applies the same room transfer to acoustic traces within its measured range.":"Import a profile via File → Import → Room gain from REW (or Room gain profile locally).";
    };
    const roomImports=el("div","editor-actions");
    for(const [label,action] of [["Room gain profile locally","import-room-gain"],["Room gain from REW","import-rew-room-gain"]]){
      const button=el("button",null,label);button.type="button";
      button.addEventListener("click",()=>onRoomImport(action));roomImports.append(button);
    }
    roomSection.append(roomImports);
    updateRoomResponseControls();signalPanel.append(roomSection,signalHost);
    chooseInspector(inspectorView,false);
    if (!pool.length) return;
    const settings=el("fieldset","editor-parameters");
    settings.append(el("legend",null,"Additional model settings"));
    const content=el("div","editor-model-settings");
    settings.append(content);settingsHost.append(settings);
    if (model.mode==="tapped") {
      chamberControls(content,model,active,notify);
      return;
    }
    function renderSettings() {
      dismissTooltip();content.replaceChildren();
      const visible=pool.filter(p=>!p.portControl&&showParam(p,active.values));
      const visibleGroups=[...new Set(visible.map(groupFor))];
      if (!visibleGroups.length) return;
      const group=visibleGroups.includes(paramGroup)?paramGroup:visibleGroups[0];
      selectField(content,"Group",visibleGroups.map(k=>({value:k,label:groups[k]})),group,
        "Choose a group of editable settings for this topology.",k=>keepInPlace(content,()=>{
          paramGroup=k;selectedParam=null;renderSettings();
        })).dataset.settingFocus="group";
      const params=visible.filter(p=>groupFor(p)===group);
      const p=params.find(x=>x.key===selectedParam)||params[0];
      selectField(content,"Parameter",params.map(x=>({value:x.key,label:x.label})),p.key,
        "Choose which setting to show as an exact input and, where applicable, a slider.",k=>keepInPlace(content,()=>{
          selectedParam=k;renderSettings();
        })).dataset.settingFocus="parameter";
      const value=el("div");content.append(value);
      field(value,p,active,k=>keepInPlace(content,()=>{
        notify();if(dependsOn(model,k)) renderSettings();
      }),true);
      for(const [i,control] of [...value.querySelectorAll("input,select")].entries())
        control.dataset.settingFocus="value-"+i;
      const ports=pool.filter(p=>p.portControl&&showParam(p,active.values));
      if(ports.length){
        const group=el("div","editor-direct-group");
        group.append(el("h4","editor-direct-heading","Port options"));
        content.append(group);
        for(const p of ports)field(group,p,active,notify,false);
      }
    }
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
  function chamberControls(host,model,record,onEdit) {
    const v=record.values;
    const params=new Map((model.params||[]).map(p=>[p.key,p]));
    const seed=k=>{const p=params.get(k);return p&&roundStartingDimension(p.value,p.unit,units,p.min??-Infinity,p.max??Infinity);};
    const notify=()=>keepInPlace(host,onEdit);
    function changedChamber(update) {
      keepInPlace(host,()=>{update();render();onEdit();});
    }
    function render(){
      dismissTooltip();host.replaceChildren();
      const throat=Number(v.Vtc)>0||Number(v.Atc)>0;
      const rear=v.rear_kind!=="none"&&(Number(v.Vrc)>0||Number(v.Lrc)>0);
      host.append(el("p","editor-muted","Leave both off if the two sides of the driver open straight into the horn."));
      function numberRow(k) {
        const p=params.get(k);
        if(!p) return;
        const [label,tip]=tappedLabels[k]||[p.label,p.tip];
        const row=el("div");host.append(row);
        const required=["Vtc","Atc","Vrc","Lrc"].includes(k);
        // Zero chamber dimensions are set together by the connection control.
        field(row,{...p,label,tip,...(required?{min:.001}:null)},record,notify,true);
        for(const [i,input] of [...row.querySelectorAll("input")].entries())
          input.dataset.settingFocus=k+"-"+i;
      }
      const choices=[{value:false,label:"None"},{value:true,label:"Use chamber"}];
      function chamberChoice(label,value,tip,change,key){
        if(record===draft)radioField(host,label,choices,value,tip,change,{focusKey:key});
        else selectField(host,label,choices,value,tip,change).dataset.settingFocus=key;
      }
      chamberChoice("Throat chamber",throat,
        "Add a chamber between the front of the driver and the first tap.",enabled=>changedChamber(()=>{
          if(enabled) {
            const saved=lastThroat.get(record);
            v.Vtc=saved?.[0] || seed("Vtc") || 1200;
            v.Atc=saved?.[1] || seed("Atc") || 500;
          } else {
            lastThroat.set(record,[v.Vtc,v.Atc]);
            v.Vtc=v.Atc=0;
          }
        }),"throat");
      if(throat) ["Vtc","Atc","Ap1","Lp","Qp1","Kp1"].forEach(numberRow);
      chamberChoice("Rear chamber",rear,
        "Add a chamber between the rear of the driver and the second tap.",enabled=>changedChamber(()=>{
          v.rear_kind=enabled?"closed":"none";
          if(enabled) {
            if(!(v.Vrc>0)) v.Vrc=seed("Vrc") || 10;
            if(!(v.Lrc>0)) v.Lrc=seed("Lrc") || 15;
          }
        }),"rear");
      if(rear) ["Vrc","Lrc","Ap","Lpt","Qp","Kp"].forEach(numberRow);
    }
    render();
  }
  const directFieldNames={
    Vrc:"Rear chamber volume",Lrc:"Rear chamber depth",Ap:"Port area",Lpt:"Port length",
    QL:"Enclosure leakage",Fr:"Lining flow resistivity",Tal:"Lining thickness",
    Cmp:"Passive radiator compliance",Mmp:"Passive radiator moving mass",Rmp:"Passive radiator damping",
  };
  function directSpec(p) {
    const indexed=/^(Vc|Lc|Ap|Lp|Lo|Sp)(\d+)$/.exec(p.key);
    const [_,code,index]=indexed||[];
    const label=directFieldNames[p.key] || (code && {
      Vc:`Chamber ${index} volume`,Lc:`Chamber ${index} depth`,
      Ap:`Port ${index} area`,Lp:`Port ${index} length`,
      Lo:`Chamber ${index} driver offset`,Sp:`Passive radiator ${index} area`,
    }[code]);
    return label ? {...p,label:`${label} · ${p.key}`} : p;
  }
  function directModelSettings(wrapper,model,record) {
    const all=(model.params||[]).filter(p=>["chambers","geometry"].includes(groupFor(p)));
    if(!all.length) return;
    const pane=el("fieldset","editor-direct-geometry");
    pane.append(el("legend",null,"Enclosure geometry"));
    const controls=el("div","editor-direct-controls");
    pane.append(controls);wrapper.append(pane);
    function render(){
      dismissTooltip();controls.replaceChildren();
      const visible=all.filter(p=>showParam(p,record.values));
      function group(label,items) {
        if(!items.length) return;
        const block=el("div","editor-direct-group");
        block.append(el("h4","editor-direct-heading",label));
        controls.append(block);
        for(const p of items){
          const row=el("div","editor-direct-setting");block.append(row);
          field(row,directSpec(p),record,k=>keepInPlace(controls,()=>{
            notify();if(dependsOn(model,k)) render();
          }),true);
          for(const [i,n] of [...row.querySelectorAll("input,select")].entries())
            n.dataset.settingFocus=p.key+"-"+i;
        }
      }
      for(const {label,items} of directGeometryGroups(visible))group(label,items);
    }
    render();
    return pane;
  }
  function driverArrangementPanel(parent,state,onEdit,repaintGeometry) {
    const model=template(state);
    if(!arrangementAvailable(model)) return ()=>{};
    const section=el("fieldset","editor-driver-arrangement");
    section.append(el("legend",null,"Driver arrangement"));
    const controls=el("div","editor-driver-arrangement-controls");
    section.append(controls);parent.append(section);
    const tapped=isIndependentTapModel(model);
    const tapCount=()=>tapped ? (state.sections[model.sections.find(p=>p.tapPath || p.group==="main")?.group ?? "main"] || []).length : 0;
    const mounts=[
      {value:"single",label:"Single driver"},
      {value:"isobaric",label:"Ideal isobaric pair"}
    ];
    const wiringOptions=[{value:"parallel",label:"Parallel"},{value:"series",label:"Series"}];
    const pairOptions=[{value:"",label:"Same as mount wiring"},...wiringOptions];
    const setPairWiring=(row,value)=>{if(value) row.coilWiring=value;else delete row.coilWiring;};
    const setMount=(row,mount)=>{row.mount=mount;if(mount==="single") delete row.coilWiring;};
    const pairTip="Choose how the two drivers within an isobaric pair are wired. “Same as mount wiring” follows the wiring selected between mounts.";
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

      const summary=el("p","editor-driver-arrangement-summary",
        rows.length+" "+(rows.length===1?"mount":"mounts")+" · "+cones+" physical "+(cones===1?"driver":"drivers"));
      controls.append(summary);
      controls.append(el("p","editor-muted",
        "All mounts share the same T/S values below, entered for one physical driver. An ideal isobaric pair uses two matched drivers moving acoustically in phase; the coupling chamber is not modeled."));
      const setup=el("div","editor-arrangement-setup");
      controls.append(setup);
      numeric(setup,{label:"Mount count",type:"integer",min:1,
        arrangementFocus:"mount-count",tip:"Number of acoustic mounting rows. A single driver is one row; an isobaric pair is also one row but contains two drivers."},
        rows.length,(count)=>{
          if(!Number.isSafeInteger(count) || count<1) return;
          if(count<rows.length) {
            rows.length=count;
            if(state.signal) {
              for(const key of Object.keys(state.signal.mounts)) if(+key>count) delete state.signal.mounts[key];
              if(count===1)state.signal.independent=false;
              if(!state.signal.independent && !Object.keys(state.signal.mounts).length &&
                 !state.signal.system.filters.length && !state.signal.system.delayMs)delete state.signal;
            }
          }
          while(rows.length<count) {
            rows.push({mount:tapped && !config.sharedChambers ? "single" : rows[0].mount,
              ...(tapped ? {taps:[...rows[0].taps]} : {}),
              ...((!tapped || config.sharedChambers) && rows[0].coilWiring ? {coilWiring:rows[0].coilWiring} : {})});
          }
          commit();
        },false);
      if(showMountWiring) linkedControl(shortChoice(setup,"Wiring between mounts",wiringOptions,config.wiring,
        "Choose how separate mounts connect at the amplifier. Pairs set to “Same as mount wiring” also use this choice internally. This setting has no effect on a lone single driver or a lone pair with explicit pair wiring.",
        value=>{config.wiring=value;commit();}),"wiring");
      if(state.signal?.independent) setup.append(el("p","editor-muted","Signal is using one amplifier channel per mount. Shared wiring is bypassed."));

      if(!tapped) {
        linkedControl(shortChoice(setup,"Mounting type",mounts,rows[0].mount,
          "This topology places all mounts at the same location. Use single drivers throughout or ideal isobaric pairs throughout.",
          value=>{for(const row of rows) setMount(row,value);commit();}),"mount-common");
        if(rows[0].mount==="isobaric") linkedControl(shortChoice(setup,"Pair wiring",visiblePairOptions,pairValue(rows[0]),visiblePairTip,
          value=>{for(const row of rows) setPairWiring(row,value);commit();}),"pair-common");
        controls.append(el("p","editor-muted","All mounts in this topology share the existing driver location."));
        return restore();
      }

      const canShare=canShareMountChambers(config);
      const chamberOptions=[{value:"separate",label:"Separate at each mount"},{value:"shared",label:"Chambers shared across mounts"}];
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
      const body=shellTable(controls,"Individual mounts and their tap stations",[
        {key:"mount-number",label:"Mount"},{key:"mount-type",label:"Mounting"},
        {key:"tap-start",label:"First tap"},{key:"tap-end",label:"Second tap"}
      ],"editor-arrangement-table");
      for(const [i,row] of rows.entries()) {
        const tr=el("tr","editor-arrangement-mount");
        tr.dataset.mountStripe=String(i%2===1);
        const label="Mount "+(i+1);
        const cells=[el("td"),el("td"),el("td")];
        rowLabel(tr,label,"mount-number");
        linkedControl(selectField(cells[0],label+" mounting",mounts,row.mount,
          "Choose one driver or two acoustically in-phase drivers coupled as an ideal isobaric pair.",
          value=>{setMount(row,value);commit();}),"mount/"+i,true);
        linkedControl(selectField(cells[1],label+" first tap",stations(2,row.taps[1]-1),row.taps[0],
          "First internal tap for this mount. This must precede its second tap. Other mounts may share this station.",
          value=>{row.taps[0]=value;commit(i===0);}),"tap-start/"+i,true);
        linkedControl(selectField(cells[2],label+" second tap",stations(row.taps[0]+1,n),row.taps[1],
          "Second internal tap for this mount. It must be after this mount’s first tap and before the mouth.",
          value=>{row.taps[1]=value;commit(i===0);}),"tap-end/"+i,true);
        tr.append(...cells);body.append(tr);
        // Pair wiring has its own row, so every mount type and both tap fields
        // stay on the same horizontal line even in mixed arrangements.
        if(row.mount==="isobaric") {
          const pairRow=el("tr","editor-arrangement-pair-row");
          pairRow.dataset.mountStripe=tr.dataset.mountStripe;
          rowLabel(pairRow,"Pair wiring","mount-number");
          const pairCell=el("td");pairCell.colSpan=3;
          linkedControl(selectField(pairCell,label+" pair wiring",visiblePairOptions,pairValue(row),visiblePairTip,
            value=>{setPairWiring(row,value);commit();}),"pair/"+i,true);
          pairRow.append(pairCell);body.append(pairRow);
        }
      }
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
      section.append(el("legend",null,"Driver / T-S parameters"));
      const controls=el("div","editor-driver-table");
      section.append(controls);parent.append(section);
      renderDriverTable({container:controls,state,template:model,units,changed:edited,setStatus,onUnitChange});
    }
    if (arrangements) registerArrangement(driverArrangementPanel(parent,state,edited,repaintGeometry));
    const drive=driver.filter(p=>!isTS(p));
    if (drive.length) {
      const section=el("fieldset","editor-drive");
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
          button.addEventListener("click",openDriveLimit);section.append(button);
          const limits=el("fieldset","editor-maximum-output");
          limits.append(el("legend",null,"Maximum output"));
          const limitControls={};
          for(const [key,label,title] of [
            ["enabled","Apply maximum output to all graphs","Frequency-by-frequency linear prediction at the active Xmax/Pmax ceiling. Does not change Eg."],
            ["xmaxEnabled","Limit by Xmax","One-way excursion rating per physical driver."],
            ["pmaxEnabled","Limit by Pmax","Rated real electrical input power per physical driver."],
            ["voltageEnabled","Limit amplifier voltage","Maximum open-circuit RMS voltage per amplifier channel after signal filters."],
            ["portCompressionEnabled","Limit by port compression (highly experimental)","Approximate 1 dB onset using the revised STV Strouhal correlation. Editable vented and bandpass boxes only; not a nonlinear compression simulation."]
          ]){
            const row=el("label","editor-maximum-option"),check=el("input");check.type="checkbox";row.title=title;
            row.append(check,el("span",null,label));limits.append(row);limitControls[key]=check;
            check.addEventListener("change",()=>onMaximumOutputChange({...getMaximumOutputOptions(),[key]:check.checked}));
          }
          const voltageRow=el("label","editor-maximum-option"),voltageLabel=el("span",null,"Voltage ceiling"),voltageInput=el("input","editor-number"),voltageEntry=el("span","hr-unit-entry");
          voltageInput.type="number";voltageInput.step="any";voltageInput.min="0.01";voltageInput.dataset.desktopWheelStep="1";
          voltageInput.setAttribute("aria-label","Amplifier voltage ceiling (V RMS)");
          voltageInput.title="Maximum RMS amplifier voltage, per channel. Default 320 V RMS.";
          voltageEntry.append(voltageInput,el("span","hr-input-unit","V RMS"));voltageRow.append(voltageLabel,voltageEntry);limits.append(voltageRow);
          voltageInput.addEventListener("change",()=>{const v=voltageInput.valueAsNumber;if(Number.isFinite(v)&&v>0)onMaximumOutputChange({...getMaximumOutputOptions(),voltageLimit:v});else updateMaximumOutputControls();});
          const marginRow=el("label","editor-maximum-option"),marginLabel=el("span",null,"Strouhal safety margin"),marginInput=el("input","editor-number"),marginEntry=el("span","hr-unit-entry");
          marginInput.type="number";marginInput.step="any";marginInput.min="0";marginInput.dataset.desktopWheelStep="5";
          marginInput.setAttribute("aria-label","Strouhal safety margin (%)");
          marginInput.title="Additional margin on the empirical minimum Strouhal number, reducing available peak velocity. Zero uses the nominal experimental threshold.";
          marginEntry.append(marginInput,el("span","hr-input-unit","%"));marginRow.append(marginLabel,marginEntry);limits.append(marginRow);
          marginInput.addEventListener("change",()=>{const v=marginInput.valueAsNumber;if(Number.isFinite(v)&&v>=0)onMaximumOutputChange({...getMaximumOutputOptions(),portCompressionMargin:v});else updateMaximumOutputControls();});
          const portHint=el("p","editor-muted","Experimental ~1 dB onset estimate, not actual loss. Assumes equivalent round ports; short, flared, slot and bent ports may differ substantially.");
          const source=el("a",null,"STV / port optimizer");source.href="https://freespeakertools.com/port-optimizer/";source.target="_blank";source.rel="noopener noreferrer";portHint.append(" ",source);limits.append(portHint);
          const hint=el("p","editor-muted","Uses the enabled limits at each frequency. Not a fixed amplifier voltage or a nonlinear thermal model.");
          limits.append(hint);section.append(limits);
          updateMaximumOutputControls=()=>{
            const options=getMaximumOutputOptions();
            limitControls.enabled.checked=!!options.enabled;
            limitControls.voltageEnabled.checked=options.voltageEnabled!==false;
            voltageInput.value=String(options.voltageLimit??320);voltageInput.disabled=!limitControls.voltageEnabled.checked;
            limitControls.portCompressionEnabled.checked=!!options.portCompressionEnabled;
            marginInput.value=String(options.portCompressionMargin??0);marginInput.disabled=!limitControls.portCompressionEnabled.checked;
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
      const line=el("div","editor-signal-drive-row");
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
      input.dataset.desktopWheelStep=String(step);input.setAttribute("aria-label",label);
      entry.append(input,el("span","hr-input-unit",unit));parent.append(entry);inputs[key]=input;
      return input;
    };
    const v=number(row("voltage","Signal as voltage"),"voltage","Signal voltage (Eg)","V RMS",eg.min??.01,eg.step??.01);
    const powerRow=row("power","Signal as power");
    const pair=el("div","editor-signal-rating");
    const w=number(pair,"watts","Amplifier power (W)","W",0,1);
    pair.append(el("span","editor-muted","at"));
    const z=number(pair,"ohms","Amplifier rated load (Ω)","Ω",0,.1);
    powerRow.append(pair);
    const hint=el("p","editor-muted","Power is an amplifier rating into the entered resistive load (per channel). Eg = √(W × Ω). Actual driver power uses the simulated impedance; Rg and signal filters still apply.");
    block.append(hint);section.append(block);
    let shown={};
    function update() {
      setting=driveInputFor(state);
      radios.voltage.checked=setting.mode==="voltage";radios.power.checked=setting.mode==="power";
      v.disabled=setting.mode!=="voltage";w.disabled=z.disabled=setting.mode!=="power";
      const next={voltage:setting.mode==="power"?Number(state.values.Eg).toFixed(2):fmt(state.values.Eg,14),watts:fmt(ratingFromVoltage(state.values.Eg,setting.loadOhms)??0,12),ohms:fmt(setting.loadOhms,14)};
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
      input.addEventListener("input",()=>input.setCustomValidity(""));
      input.addEventListener("change",()=>commit(key));
      input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();commit(key);}});
      input.addEventListener("blur",()=>{if(!input.checkValidity()){input.setCustomValidity("");input.value=shown[key];}});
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
  function validTemplates() {
    return [...T.values()].filter(t=> {
      if (t.family !== family) return false;
      const spaces=spacesFor(t);
      return !spaces.length || spaces.some(s=>String(s.value)===String(location));
    });
  }
  function pickDraft(id) {
    const model=T.get(id);
    if (!model) return;
    if(draft?.id!==id){
      if(draft)wizardDrafts.set(canonicalWizardId(draft.id),draft);
      draft=wizardDrafts.get(canonicalWizardId(id))||newWizardRecord(model,units);
    }
    const spaces=spacesFor(template(draft));
    if (spaces.length && spaces.some(s=>String(s.value)===String(location))) draft.values.space=location;
  }
  function driverIssues(state) {
    return [...(state.driverInputs?.missing || []),...(state.driverInputs?.errors || [])];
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
        const section=el("fieldset","editor-compact-structure");section.append(el("legend",null,"Horn paths and connections"));host.append(section);
        if(model.mode==="offset")section.append(el("p","editor-muted","The driver enters an internal station; the upstream horn leg ends closed. A normal loaded horn feeds the throat instead."));
        if(model.id==="front-loaded")section.append(el("p","editor-muted","The front diaphragm face feeds the horn; the rear face is chamber-loaded."));
        if(model.id==="rear-loaded")section.append(el("p","editor-muted","The rear diaphragm face feeds the horn; the front face radiates directly into air."));
        geometry(section,draft,refreshPreview,redraw,{structuralOnly:true});
      }
      const chambers=el("fieldset","editor-compact-structure");chambers.append(el("legend",null,"Chambers"));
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
        const whole=el("fieldset","editor-compact-structure");whole.append(el("legend",null,"Horn flare"));host.append(whole);
        const overall=[{value:"mixed",label:"Mixed / individual"},...common.map(value=>({value,label:profileNames[value]||value}))];
        selectField(whole,"All segments",overall,common.includes(current)?current:"mixed","Applies the selected profile to every path. Cylindrical sections use equal start and end areas.",value=>{
          if(value==="mixed"){advancedOpen=true;redraw();return;}
          wizardSetAllProfiles(model,draft,value);redraw();
        }).dataset.editorGeometryFocus="profile/all";
        const detailed=el("details","editor-compact-advanced");detailed.open=advancedOpen;
        detailed.append(el("summary",null,"Advanced · individual segment profiles"));whole.append(detailed);
        detailed.addEventListener("toggle",()=>{advancedOpen=detailed.open;});
        for(const path of model.sections){
          const rows=draft.sections[path.group]||[];if(!rows.length)continue;
          const box=el("fieldset","editor-path");box.append(el("legend",null,path.label||path.group));detailed.append(box);
          const options=choices(path.profiles).map(p=>({...p,label:profileNames[p.value]||p.label}));
          for(const [i,row] of rows.entries())selectField(box,"Segment "+(i+1),options,row.profile,"",value=>{
            wizardSetProfile(path,rows,i,value);advancedOpen=true;redraw();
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
    summary.setAttribute("aria-label","Current horn segment counts and illustrative flare profiles, not to scale");
    for(const path of model.sections){
      const rows=state.sections[path.group]||[];if(!rows.length)continue;
      const line=el("div","editor-live-path-row");
      line.append(el("strong",null,(path.label||path.group)+" · "+rows.length));
      const strip=el("span","editor-live-profile-strip");
      for(const row of rows.slice(0,12)){
        const cell=el("span","editor-live-profile");cell.title=profileNames[row.profile]||row.profile;
        // Compact profile swatches show the selected law, not actual dimensions.
        const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
        svg.setAttribute("viewBox","0 0 32 18");svg.setAttribute("aria-hidden","true");
        const edge=document.createElementNS(ns,"path");
        edge.setAttribute("d",row.profile==="Cyl"?"M2 5H30M2 13H30":row.profile==="Exp"?"M2 7Q21 6 30 1M2 11Q21 12 30 17":row.profile==="Con"?"M2 7L30 1M2 11L30 17":"M2 7Q15 3 30 1M2 11Q15 15 30 17");
        edge.setAttribute("fill","none");edge.setAttribute("stroke","currentColor");edge.setAttribute("stroke-width","1.3");svg.append(edge);
        cell.append(svg,el("span",null,row.profile));strip.append(cell);
      }
      if(rows.length>12)strip.append(el("span","editor-muted","+"+(rows.length-12)));
      line.append(strip);summary.append(line);
    }
    pane.append(summary);
  }
  function renderWizard(focus=false) {
    const box=wizard;
    if(step===2){const available=validTemplates();if(available.length&&!available.some(t=>t.id===draft.id))pickDraft(available[0].id);}
    const model=template(draft);
    const lastFocus=!focus&&box.contains(document.activeElement) ? document.activeElement.dataset.wizardFocus : "";
    const lastScroll=focus ? 0 : (box.querySelector(".editor-step")?.scrollTop ?? 0);
    const direct=family==="direct";
    // Direct radiator templates already have editable chamber/port defaults.
    const route=wizardRoute(model,family);
    const position=route.indexOf(step);
    const review=position===route.length-1;
    dismissTooltip(); box.replaceChildren();
    box.classList.toggle("editor-topology-step",step===2);
    box.classList.toggle("editor-chamber-step",false);
    (dialog||box).classList.toggle("editor-geometry-step",step===3);
    const h=el("h2","editor-wizard-heading","New record · " + stages[step]);
    h.tabIndex=-1;
    h.id=prefix+"-wizard-title";
    (dialog||wizard).setAttribute("aria-labelledby",h.id);
    box.append(h,el("p","editor-muted","Step " + (position+1) + " of " + route.length));
    const content=el("div","editor-step"); box.append(content);
    if (step===0) {
      const map=new Map();
      for (const t of T.values()) for (const space of spacesFor(t)) map.set(Number(space.value),space);
      const real=map.size ? standardSpace.filter(x=>map.has(x.value)).map(x=>map.get(x.value)) : standardSpace;
      radiationField(content,real,location,v=>{location=v;});
    } else if (step===1) {
      const f = [...new Set([...T.values()].map(t=>t.family).filter(Boolean))];
      radioField(content,"System type",f.map(v=>({value:v,label:v==="horn" ? "Horn" : v==="direct" ? "Direct radiator" : v})),family,
        "Choose how the driver couples to the air.",v=>{family=v;},{details:{
          horn:"The driver feeds a horn or another flared acoustic path.",
          direct:"The driver uses a box, baffle or open frame without a horn."
        }});
    } else if (step===2) {
      const available=validTemplates();
      if (available.length && !available.some(t=>t.id===draft.id)) pickDraft(available[0].id);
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
          previewTitle.textContent=wizardLabel(T.get(draft.id));
          for(const [view,button] of previewButtons)button.setAttribute("aria-pressed",String(previewView===view));
          diagrams.replaceChildren();
          diagrams.dataset.count="1";
          const selected=template(draft),data=getTopologyDiagram(selected,draft),label=wizardLabel(selected);
          const pane=el("section","editor-topology-diagram-pane");
          pane.setAttribute("aria-label","Selected: "+label);
          const visual=previewView==="cabinet" ? renderCabinetPreview({...selected,label},draft) : data ? renderTopologyDiagram(data) : null;
          if(visual)pane.append(visual);else pane.append(el("p","editor-topology-note",topologyNotes[selected.id]||"No preview is available for this layout."));
          appendWizardPathSummary(pane,selected,draft);diagrams.append(pane);
        }
        const options=wizardEnclosureOptions(available,family);
        const choice=options.find(o=>o.value===draft.id||o.variants?.includes(draft.id));
        selectField(content,"Enclosure topology",options,choice?.value??draft.id,
          direct ? "Select an enclosure and use the preview to inspect its layout." :
            "Choose a horn layout, then configure its structure below.",
          id=>{
            const option=options.find(o=>o.value===id);
            // Going back keeps the exact variant rather than substituting the family default.
            pickDraft(option?.variants?.includes(draft.id)?draft.id:id);
            renderWizard();
          });
        const layout=el("div","editor-compact-layout");
        const structure=el("div","editor-compact-controls");
        layout.append(structure,previewArea);content.append(layout);
        renderWizardStructure(structure,renderDiagrams);
      }
      if (!available.length) content.append(el("p","editor-note","No supported topology matches that placement and system type. Go back to change a choice."));
    } else {
      const summary=el("dl","editor-review");
      const add=(label,v)=>{summary.append(el("dt",null,label),el("dd",null,v));};
      add("Topology",wizardLabel(model));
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
      content.append(summary);
      for (const p of (model.params || []).filter(p=>groupFor(p)==="radiation" && p.key!=="space" && showParam(p,draft.values)))
        field(content,p,draft,()=>{},false);
      const issues=driverIssues(draft);
      if (issues.length) content.append(el("p","editor-note","Check driver data after creating the record."));
      else content.append(el("p","editor-muted","Create opens this record in the editor so you can fine-tune any setting."));
    }
    const nav=el("div","editor-nav");
    const mkButton=(caption,onClick)=>{
      const b=el("button",null,caption); b.type="button"; b.addEventListener("click",onClick); nav.append(b);return b;
    };
    mkButton("Cancel",closeWizard);
    if (position>0) mkButton("Back",()=>{step=route[position-1];renderWizard(true);});
    const advance=mkButton(review ? "Create record" : "Next",()=>{
      for (const node of content.querySelectorAll("input,select")) if (!node.checkValidity()) {node.reportValidity();return;}
      if (step===2 && !validTemplates().length) return;
      if (review) {
        const id=wizardOutputId(draft);
        const next=T.has(id)?{...draft,id}:draft;
        closeWizard();load(next);return;
      }
      step=route[position+1];renderWizard(true);
    });
    if (step===2 && !validTemplates().length) advance.disabled=true;

    box.append(nav);
    if (focus) h.focus();
    else {
      content.scrollTop=lastScroll;
      if(lastFocus)[...content.querySelectorAll("[data-wizard-focus]")]
        .find(input=>input.dataset.wizardFocus===lastFocus)?.focus({preventScroll:true});
    }
  }
  function closeWizard() {
    dismissTooltip();
    (dialog||wizard).classList.remove("editor-geometry-step");
    if (dialog?.open && dialog.close) dialog.close();
    else wizard.hidden=true;
    draft=null;wizardDrafts.clear();opener?.focus?.(); opener=null;
  }
  function newRecord() {
    opener=document.activeElement;wizardDrafts.clear();
    draft=newWizardRecord(T.get(canonicalWizardId(active.id))||template(active),units); family=template(active).family;
    location=active.values.space ?? 2; step=0; previewView="cabinet";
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
    active={...copy(state),id:model.id,values:{...d.values,...copy(state.values || {})},
      sections:{...d.sections,...copy(state.sections || {})}};
    if (state.taps || d.taps) active.taps=copy(state.taps || d.taps);
    if(active.drivers && arrangementAvailable(model)) {
      const n=isIndependentTapModel(model) ? (active.sections.main || []).length : 0;
      writeArrangement(active,readArrangement(active,n),n);
    }
    paramGroup=null;selectedParam=null;
    renderEditor();notify();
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
  renderEditor();
  return {load,setUnits,newRecord,getState:()=>copy(active),setMaximumOutputOptions(){updateMaximumOutputControls();},setRoomResponseControls(){updateRoomResponseControls();},setSignal(signal){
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
