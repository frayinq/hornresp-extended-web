const {updateLocalClearButton}=await import(new URL("./local-clear-undo.js"+new URL(import.meta.url).search,import.meta.url));
const {formatNumericField,exactNumericField,normalAdjustmentFloor,numericAdjustmentActive}=await import(new URL("./numeric-field-format.js"+new URL(import.meta.url).search,import.meta.url));
const {driverXmax,setDriverXmax,driverXmech,setDriverXmech,driverPmax,setDriverPmax,driverDimensions,setDriverDimension,hasSemiInductanceParameters}=await import(new URL("./hornresp-driver-file.js"+new URL(import.meta.url).search,import.meta.url));
const {unitOptions,resolveUnit}=await import(new URL("./unit-preferences.js"+new URL(import.meta.url).search,import.meta.url));
/**
 * Focused E-M / Thiele-Small editor. Native metric numbers are maintained in
 * state; only dimensions are converted for display. Blank means not supplied/known.
 */
export const DRIVER_KEYS = Object.freeze(["Sd","Re","Le","Mmd","Cms","Bl","Rms"]);
const COMMON = ["Fs","Qes","Qms","Qts","Vas","Mms"];
const KNOWN = [...DRIVER_KEYS, ...COMMON];
const POSITIVE = new Set(KNOWN.filter(key => key !== "Le" && key !== "Rms"));
const OMEGA = 2 * Math.PI, SPEED = 34400, DENSITY = .001205;
const AREA_SCALE = DENSITY * SPEED ** 2 / 1e6; // Vas (L) / (Sd² [cm⁴] * Cms [m/N]).
const META = {
  Sd: ["cm²","Effective piston area, not frame diameter."],
  Re: ["Ω","DC coil resistance, not nominal impedance."],
  Le: ["mH","Coil inductance. Not inferred; 0 ignores it."],
  Mmd: ["g","Moving mass excluding air load."],
  Cms: ["m/N","Suspension compliance."],
  Bl: ["T·m","Motor force factor."],
  Rms: ["N·s/m","Mechanical damping resistance."],
  Fs: ["Hz","Free-air resonance; conversion includes air load."],
  Qes: ["","Electrical Q at Fs."],
  Qms: ["","Mechanical Q at Fs."],
  Qts: ["","Total Q at Fs."],
  Vas: ["L","Equivalent air volume of suspension."],
  Mms: ["g","Moving mass including air load."],
};
const finite = (v) => typeof v === "number" && Number.isFinite(v);
const positive = (v) => finite(v) && v > 0;
const defined = (v) => v !== undefined;
const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
const idInc = (() => { let id = 0; return () => ++id; })();
const cmsUnits = new Map([["m/N",0],["mm/N",3],["µm/N",6]]);
const cmsPrefKey = "hornresp.cms-unit";
const cmsUnitEvent = "hornresp-cms-display-unit";
let sessionCmsUnit = "m/N";

function readCmsUnit() {
  try {
    const saved = globalThis.localStorage?.getItem(cmsPrefKey);
    if(cmsUnits.has(saved)) return saved;
  } catch { /* Privacy mode can block storage; retain the session preference. */ }
  return sessionCmsUnit;
}
function preferCmsUnit(unit) {
  sessionCmsUnit = unit;
  try { globalThis.localStorage?.setItem(cmsPrefKey,unit); } catch {}
}

// Shift the decimal notation itself, without multiplying a binary float.
// This makes a shown Cms value round-trip to the exact saved binary number,
// even when a native measurement has more than the UI's usual eight digits.
function shiftDecimal(value, places) {
  const m=String(value).trim().match(/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i);
  if(!m || !(m[2] || m[3])) return "";
  const sign=m[1]==="-"?"-":"";
  const frac=m[3]||"";
  const digits=m[2]+frac;
  const exponent=Number(m[4]||0);
  const first=digits.search(/[1-9]/);
  if(first<0) return sign+"0";
  const coefficient=digits.slice(first).replace(/0+$/,"");
  const pos=m[2].length+exponent+places-first;
  if(pos>21 || pos<=-6) {
    return sign+coefficient[0]+(coefficient.length>1?"."+coefficient.slice(1):"")+"e"+(pos-1);
  }
  if(pos<=0) return sign+"0."+"0".repeat(-pos)+coefficient;
  if(pos>=coefficient.length) return sign+coefficient+"0".repeat(pos-coefficient.length);
  return sign+coefficient.slice(0,pos)+"."+coefficient.slice(pos);
}
export function cmsFromCanonical(value, unit) {
  return finite(value) && cmsUnits.has(unit) ? shiftDecimal(value,cmsUnits.get(unit)) : "";
}
export function cmsToCanonical(value, unit) {
  const shifted=cmsUnits.has(unit) ? shiftDecimal(value,-cmsUnits.get(unit)) : "";
  return shifted===""?NaN:Number(shifted);
}

/** Native half-space piston added mass based on the Hornresp Struve reactance. */
export function pistonAirMassGrams(areaCm2, fsHz) {
  if (!positive(areaCm2) || !positive(fsHz)) return NaN;
  const w = OMEGA * fsHz, radius = Math.sqrt(areaCm2 / Math.PI);
  const ka = w / SPEED * radius, x = radius * (2 * w / SPEED);
  let scaled = 0, term = 1;
  if (x < 10) {
    let order = 3, total = x ** 3 / order;
    term = total;
    for (;;) {
      term = -term * x ** 2 / (order * (order + 2));
      total += term;
      order += 2;
      if (Math.abs(term) < 1e-12) break;
    }
    scaled = total * (2 / Math.PI);
  } else if (x <= 20) {
    let total = 0;
    for (let n = 1; n <= 60; n++) {
      term = (-term * x) * x / ((4 * n) * n - 1);
      total += term;
      if (Math.abs(term) < Math.abs(total) * 1e-12) break;
    }
    scaled = total * (-2 / Math.PI) * x;
  } else {
    let total = 1;
    const count = x > 50 ? 25 : Math.floor(.5 * x);
    for (let n = 1; n <= count; n++) {
      term = -term * ((4 * n) * n - 1) / (x * x);
      total += term;
      if (Math.abs(term) < Math.abs(total) * 1e-12) break;
    }
    const z = 4 / x, y = z * z;
    const p = .3989422819 + y * (.0029218256 + y * (-.000223203
      + y * (.0000580759 + y * (-.000020092 + y * .0000042414))));
    const q = z * (.0374008364 + y * (-.00063904 + y * (.0001064741
      + y * (-.0000398708 + y * (.00001622 - y * .0000036594)))));
    const angle = x - Math.PI * .75;
    const oscillation = 2 / Math.sqrt(x) * (p * Math.sin(angle) + q * Math.cos(angle));
    scaled = (oscillation + (2 / Math.PI) * (1 + total / (x * x))) * x;
  }
  const reactance = scaled / (2 * ka ** 2);
  return (areaCm2 * areaCm2 * (((DENSITY * SPEED) / areaCm2) * reactance)) / w;
}
function resonance(sd,cms,mmd) {
  let lo = 0, hi = 1/(OMEGA*Math.sqrt(cms*mmd*1e-3)), f;
  if (!positive(hi)) return NaN;
  for (let i = 0; i < 128; i++) {
    f = (hi + lo) / 2;
    if (mmd + pistonAirMassGrams(sd,f) - 1000/(cms * (OMEGA*f)**2) < 0) lo=f; else hi=f;
    if (Math.abs(hi-lo)<.0001) return f;
  }
  return NaN;
}
function nativeRound(value,digits) {
  const scale = 10**digits, x = value*scale, k=Math.floor(x), r=x-k;
  return r>.5 || (r===.5 && k%2!==0) ? (k+1)/scale : k/scale;
}
function preparedCms(value) {
  if (!positive(value)) return value;
  const [mantissa,exp] = value.toExponential(14).split("e");
  const digits = mantissa.replace(".","");
  return Number((Number(digits.slice(0,3)) + (Number(digits[3]) >= 5 ? 1 : 0)) + "e" + (Number(exp)-2));
}
const absoluteError = {Fs:.1,Qes:.004,Qms:.006,Qts:.004,Vas:.02,Mms:.1,Sd:.1,Re:.04,
  Mmd:.04,Cms:1e-8,Bl:.04,Rms:.015};
function disagree(k,a,b) {
  return Math.abs(a-b) > Math.max(absoluteError[k] || 0, Math.max(Math.abs(a),Math.abs(b))*.025);
}

// The numeric resolver and completion planner share the same ordered
// relationship definitions. The planner tracks availability, not invented
// example numbers; every suggestion still needs physically consistent data.
const relationship=(target,requires,calculate,guard={})=>({target,requires,calculate,...guard});
const driverRelations=[
  relationship("Cms",["Vas","Sd"],v=>v.Vas/(AREA_SCALE*v.Sd**2)),
  relationship("Vas",["Sd","Cms"],v=>AREA_SCALE*v.Sd**2*v.Cms),
  relationship("Sd",["Vas","Cms"],v=>Math.sqrt(v.Vas/(AREA_SCALE*v.Cms))),
  relationship("Mms",["Cms","Fs"],v=>1000/(v.Cms*(OMEGA*v.Fs)**2)),
  relationship("Mms",["Mmd","Sd","Fs"],v=>v.Mmd+pistonAirMassGrams(v.Sd,v.Fs)),
  relationship("Cms",["Mms","Fs"],v=>1000/(v.Mms*(OMEGA*v.Fs)**2)),
  relationship("Fs",["Mms","Cms"],v=>Math.sqrt(1000/(v.Mms*v.Cms))/OMEGA),
  relationship("Mmd",["Mms","Sd","Fs"],v=>v.Mms-pistonAirMassGrams(v.Sd,v.Fs)),
  relationship("Fs",["Sd","Cms","Mmd"],v=>resonance(v.Sd,v.Cms,v.Mmd)),
  relationship("Qts",["Qes","Qms"],v=>v.Qes*v.Qms/(v.Qes+v.Qms)),
  relationship("Qms",["Qts","Qes"],v=>v.Qts*v.Qes/(v.Qes-v.Qts),{greaterThan:["Qes","Qts"]}),
  relationship("Qes",["Qts","Qms"],v=>v.Qts*v.Qms/(v.Qms-v.Qts),{greaterThan:["Qms","Qts"]}),
  relationship("Qts",["Qes"],v=>v.Qes,{zero:"Rms"}),
  relationship("Qes",["Qts"],v=>v.Qts,{zero:"Rms"})
];
const qualitySources=[
  {requires:["Fs","Cms"],calculate:v=>OMEGA*v.Fs*v.Cms},
  {requires:["Qes","Re","Bl"],calculate:v=>v.Re/(v.Qes*v.Bl**2)},
  {requires:["Qms","Rms"],calculate:v=>1/(v.Qms*v.Rms)}
];
const qualityRelations=[
  relationship("Cms",["Fs"],(v,mc)=>mc/(OMEGA*v.Fs)),
  relationship("Mms",["Fs"],(v,mc)=>1000/(mc*OMEGA*v.Fs)),
  relationship("Fs",["Cms"],(v,mc)=>mc/(OMEGA*v.Cms)),
  relationship("Fs",["Mms"],(v,mc)=>1000/(mc*v.Mms*OMEGA)),
  relationship("Cms",["Mms"],(v,mc)=>mc**2*v.Mms/1000),
  relationship("Qes",["Re","Bl"],(v,mc)=>v.Re/(mc*v.Bl**2)),
  relationship("Bl",["Re","Qes"],(v,mc)=>Math.sqrt(v.Re/(mc*v.Qes))),
  relationship("Re",["Bl","Qes"],(v,mc)=>v.Bl**2*mc*v.Qes),
  relationship("Qms",["Rms"],(v,mc)=>1/(mc*v.Rms)),
  relationship("Rms",["Qms"],(v,mc)=>1/(mc*v.Qms))
];
const unmeasured=Symbol("additional positive measurement");
function positiveOrPotential(value){return value===unmeasured||positive(value);}
function requirementsMet(values,rule,potential=false){
  const available=potential?positiveOrPotential:positive;
  if(!rule.requires.every(key=>available(values[key])))return false;
  if(rule.zero&&values[rule.zero]!==0)return false;
  if(rule.greaterThan){
    const [a,b]=rule.greaterThan.map(key=>values[key]);
    if(a!==unmeasured&&b!==unmeasured&&!(a>b))return false;
  }
  return true;
}
function runDriverRelations(values,add,potential=false){
  const apply=(rule,quality=null)=>{
    if(defined(values[rule.target])||!requirementsMet(values,rule,potential))return;
    const localKeys=rule.zero?[...rule.requires,rule.zero]:rule.requires;
    const keys=quality?[...quality.keys,...localKeys]:localKeys;
    if(potential){
      // If a relationship had all actual values, the real resolver already
      // attempted it. A numerically rejected inference must not be counted.
      if(keys.some(key=>values[key]===unmeasured))add(rule.target,unmeasured,keys);
    }else add(rule.target,rule.calculate(values,quality?.value),keys);
  };
  for(const rule of driverRelations)apply(rule);
  // Match the actual resolver's quality-product priority.
  const quality=qualitySources.find(rule=>requirementsMet(values,rule,potential));
  if(quality){
    const value=potential?unmeasured:quality.calculate(values);
    if(value===unmeasured||value){
      for(const rule of qualityRelations)apply(rule,{keys:quality.requires,value});
    }
  }
}

/** Return a deterministic, validated graph of measurements/inferences, canonical units. */
export function deriveDriver(provided = {}, nativeSpecs = []) {
  const entered = {}, inferred = {}, values = {}, errors = [], info = [], conflicts = {}, dependencies = {}, blocked = new Set();
  const specs = new Map(nativeSpecs.map(s=>[s.key,s]));
  const error = (s,keys=[]) => {
    if(!errors.includes(s))errors.push(s);
    for(const key of keys){
      if(!conflicts[key])conflicts[key]=[];
      if(!conflicts[key].includes(s))conflicts[key].push(s);
    }
  };
  const outsideRange=(k,v)=>{
    const spec=specs.get(k);
    if(!spec||!(v<spec.min||v>spec.max))return false;
    error(k+" is outside the solver range ("+spec.min+" to "+spec.max+").");
    return true;
  };
  for (const k of KNOWN) {
    const v = provided?.[k];
    if (v === null || v === undefined || v === "") continue;
    if (!finite(v) || (POSITIVE.has(k) ? v<=0 : v<0)) {
      error(k+" must be a "+(POSITIVE.has(k)?"positive":"nonnegative")+" finite number.");
      blocked.add(k);continue;
    }
    entered[k]=v;
    if(outsideRange(k,v)){blocked.add(k);continue;}
    values[k]=v;
  }
  const add = (k,x,depends=[]) => {
    if (!blocked.has(k) && !defined(values[k]) && finite(x) && (POSITIVE.has(k) ? x>0 : x>=0)) {
      if (k==="Cms") x=preparedCms(x);
      if (["Mmd","Bl","Rms","Re"].includes(k)) x=nativeRound(x,2);
      if (POSITIVE.has(k) && x<=0) return;
      if(outsideRange(k,x)){blocked.add(k);return;}
      inferred[k]=x; values[k]=x;
      dependencies[k]=[...new Set(depends.flatMap(key=>[key,...(dependencies[key]||[])]))];
    }
  };
  for (let i=0;i<KNOWN.length;i++) {
    const before=Object.keys(values).length;
    runDriverRelations(values,add);
    if(Object.keys(values).length===before)break;
  }
  let v=values;
  function check(k,expected,label,keys) {
    if (defined(v[k]) && finite(expected) && disagree(k,v[k],expected)) error(label,keys);
  }
  if(v.Cms && v.Sd && v.Vas) check("Vas",AREA_SCALE*v.Sd**2*v.Cms,"Vas, Sd and Cms disagree.",["Vas","Sd","Cms"]);
  if(v.Fs && v.Cms && v.Mms) check("Mms",1000/(v.Cms*(OMEGA*v.Fs)**2),"Fs, Cms and Mms disagree.",["Fs","Cms","Mms"]);
  if(v.Sd && v.Fs && v.Mms) {
    const target=v.Mms-pistonAirMassGrams(v.Sd,v.Fs);
    if(target<=0) error("Mms is too small for the calculated piston air load. Check Mms, Sd and Fs.",["Mms","Sd","Fs"]);
    else if(v.Mmd) check("Mmd",target,"Mms and Mmd disagree after accounting for the piston air load.",["Mms","Mmd","Sd","Fs"]);
  }
  if(v.Qes && v.Qms && v.Qts) check("Qts",v.Qes*v.Qms/(v.Qes+v.Qms),"Qes, Qms and Qts disagree.",["Qes","Qms","Qts"]);
  if(v.Qts && v.Qes && !v.Qms && v.Rms!==0 && v.Qts>=v.Qes) {
    if(disagree("Qts",v.Qts,v.Qes)) error("Qts must be smaller than Qes when mechanical resistance is positive.",["Qts","Qes"]);
    else info.push("Qts and Qes are too close at the entered precision to infer Qms. Enter Qms directly or more precise Q values.");
  }
  if(v.Qts && v.Qms && !v.Qes && v.Qts>=v.Qms) {
    if(disagree("Qts",v.Qts,v.Qms)) error("Qts must be smaller than Qms.",["Qts","Qms"]);
    else info.push("Qts and Qms are too close at the entered precision to infer Qes. Enter Qes directly or more precise Q values.");
  }
  if(v.Rms===0) {
    if(v.Qms) error("Zero Rms has no finite Qms. Clear Qms or enter nonzero Rms.",["Rms","Qms"]);
    else info.push("Qms is unlimited at zero Rms; the limiting Qts equals Qes.");
  }
  if(v.Fs && v.Cms) {
    const mc=OMEGA*v.Fs*v.Cms;
    if(v.Re && v.Bl) check("Qes",v.Re/(mc*v.Bl**2),"Electrical Q conflicts with Fs, Cms, Re and Bl.",["Qes","Fs","Cms","Re","Bl"]);
    if(v.Rms) check("Qms",1/(mc*v.Rms),"Mechanical Q conflicts with Fs, Cms and Rms.",["Qms","Fs","Cms","Rms"]);
  }
  if(v.Bl && v.Re && v.Qes && v.Rms && v.Qms && !(v.Fs&&v.Cms)) {
    const lhs=v.Re/(v.Bl**2*v.Qes),rhs=1/(v.Rms*v.Qms);
    if(Math.abs(lhs-rhs)>.025*Math.max(lhs,rhs)) error("Electrical and mechanical damping imply different Fs × Cms.",["Bl","Re","Qes","Rms","Qms"]);
  }

  const native={};
  for (const k of DRIVER_KEYS) {
    if (!defined(v[k])) continue;
    const spec=specs.get(k);
    if (spec && (v[k]<spec.min || v[k]>spec.max)) {
      error(k+" is outside the solver range ("+spec.min+" to "+spec.max+").");
      continue;
    }
    native[k]= k==="Re" ? nativeRound(v[k],2) : v[k];
  }
  const missing=DRIVER_KEYS.filter(k=>!own(native,k));
  if(missing.includes("Le")) info.push("Le needs an entered value; the other fields can’t infer it.");
  if(missing.length && !errors.length) info.push("Enter more independent measurements. A blank field is only inferred when the values determine it.");
  // A calculated value is provisional when any of its contributing measurements
  // take part in a conflict. Do not suggest it as a trustworthy input.
  for(const [key,parents] of Object.entries(dependencies)){
    const messages=parents.flatMap(parent=>conflicts[parent]||[]);
    if(messages.length)conflicts[key]=[...new Set([...(conflicts[key]||[]),...messages])];
  }
  return {entered,inferred,values:native,missing,errors,info,conflicts,dependencies};
}

const allInferable=new Set([...driverRelations,...qualityRelations].map(rule=>rule.target));
const datasheetOrder=["Fs","Vas","Qes","Qms","Mms","Qts"];
function completeWith(known,additional){
  const values={...known};
  for(const key of additional)values[key]=unmeasured;
  const add=(key,value)=>{if(!defined(values[key]))values[key]=value;};
  for(let i=0;i<KNOWN.length;i++){
    const before=Object.keys(values).length;
    runDriverRelations(values,add,true);
    if(DRIVER_KEYS.every(key=>defined(values[key])))return true;
    if(Object.keys(values).length===before)break;
  }
  return DRIVER_KEYS.every(key=>defined(values[key]));
}
function firstCompletion(size,candidates,known,required,exclude=null){
  const picked=[];
  function visit(start){
    if(picked.length===size){
      if(exclude&&picked.every(key=>exclude.includes(key)))return null;
      return completeWith(known,[...required,...picked])?[...picked]:null;
    }
    const remaining=size-picked.length;
    for(let i=start;i<=candidates.length-remaining;i++){
      picked.push(candidates[i]);const match=visit(i+1);picked.pop();
      if(match)return match;
    }
    return null;
  }
  return visit(0);
}
/** Return a preferred shortest completion and at most one distinct alternative.
 * Consider alternative sets internally without exposing a combinatorial menu;
 * rank other measurement types and non-overlapping fields first.
 */
export function recommendDriverCompletion(derived){
  if(derived.errors.length)return {kind:"invalid",required:[],recommended:[]};
  if(!derived.missing.length)return {kind:"complete",required:[],recommended:[]};
  const known={...derived.entered,...derived.inferred};
  const required=derived.missing.filter(key=>!allInferable.has(key));
  const nativeCount=DRIVER_KEYS.filter(key=>own(derived.entered,key)).length;
  const preferDatasheet=nativeCount>=3;
  const nativeFirst=[...DRIVER_KEYS,...datasheetOrder],datasheetFirst=[...datasheetOrder,...DRIVER_KEYS];
  const eligible=key=>!defined(known[key])&&!required.includes(key)&&!(key==="Qms"&&known.Rms===0);
  const candidates=(preferDatasheet?datasheetFirst:nativeFirst).filter(eligible);
  function route(recommended){
    const basis=recommended.some(key=>COMMON.includes(key))?"datasheet":"native";
    const alternativeOrder=(basis==="datasheet"?nativeFirst:datasheetFirst).filter(eligible);
    // Prefer the alternative whose values differ from the first route. The
    // opposite native/datasheet order resolves ties in a practical way.
    alternativeOrder.sort((a,b)=>Number(recommended.includes(a))-Number(recommended.includes(b)));
    const alternative=recommended.length?firstCompletion(recommended.length,alternativeOrder,known,required,recommended):null;
    return {kind:"incomplete",required,recommended,basis,...(alternative?{alternative}:{})};
  }
  if(!Object.keys(known).length)return route(DRIVER_KEYS.filter(key=>!required.includes(key)));
  for(let size=0;size<=candidates.length;size++){
    const recommendation=firstCompletion(size,candidates,known,required);
    if(recommendation)return route(recommendation);
  }
  // Conservative fallback for a degenerate numerical relationship.
  return {kind:"incomplete",required,recommended:derived.missing.filter(key=>!required.includes(key)),basis:"native"};
}
export function driverCompletionText(derived){
  const route=recommendDriverCompletion(derived);
  if(route.kind!=="incomplete")return "";
  const parts=[];
  const required=route.required.filter(key=>key!=="Le");
  if(required.length)parts.push("Required: "+required.join(", ")+" (not inferable).");
  if(route.required.includes("Le"))parts.push("Le is optional; enter 0 to ignore inductance.");
  if(route.recommended.length)parts.push("Recommended next: "+route.recommended.join(", ")+".");
  if(route.alternative?.length)parts.push("Alternative: "+route.alternative.join(", ")+".");
  return parts.join("\n");
}

/** An edit that introduced relational disagreement is a likely trigger, not
 * proof that its measurement is wrong. Existing or ambiguous disagreements
 * are deliberately unattributed. */
export function identifyDriverConflictSource(previous,next,editedKeys=[],prior=null){
  const active=key=>next.conflicts?.[key]||[];
  const priorStillRelevant=prior&&own(next.entered,prior.key)&&active(prior.key).some(message=>prior.messages.includes(message));
  if(priorStillRelevant)return {key:prior.key,messages:active(prior.key)};
  const wasConsistent=previous&&!previous.errors?.length&&!Object.keys(previous.conflicts||{}).length;
  if(!wasConsistent||editedKeys.length!==1)return null;
  const key=editedKeys[0];
  if(!own(next.entered,key)||!active(key).length)return null;
  return {key,messages:active(key)};
}
const driverConflictHints=new WeakMap();
const driverClearUndo=new WeakMap();
const driverLastConflicts=new WeakMap();
/** Only new relationship disagreements pulse. Existing warnings stay still. */
export function newDriverConflictKeys(previous={},next={}){
  return Object.keys(next).filter(key=>next[key].some(message=>!(previous[key]||[]).includes(message)));
}
const driverSourceSignature=source=>JSON.stringify(Object.entries(source).sort(([a],[b])=>a.localeCompare(b)));
function display(v,scale=1,unit="",key="") {
  if(!finite(v))return "";
  return formatNumericField(v*scale,{unit,key:key?"driver:"+key:""});
}
function displayDriverValue(key,v,scale=1,unit=""){
  return display(v,scale,unit,key);
}
function driverUnitKey(key) { return "driver:"+key; }
function unitOption(select,label,value=label) {
  const option=el("option",null,label);
  option.value=value;
  select.append(option);
}
function makeUnitSelect(key,title) {
  const select=el("select","editor-select hr-unit-select hr-driver-unit-select");
  select.setAttribute("aria-label",key+" units");
  if(title)select.title=title;
  return select;
}
function renderDisplayValue(key, value, derived) {
  if(!finite(value)) return value;
  if(key==="Fs") return nativeRound(value,2);
  if(key==="Qts") {
    const [qe,qm]=["Qes","Qms"].map(k=>derived.entered[k] ?? nativeRound(derived.inferred[k],3));
    if(qe>0 && qm>0) return nativeRound(qe*qm/(qe+qm),3);
  }
  if(key==="Mms" && positive(derived.inferred.Fs) && positive(derived.entered.Mmd) && positive(derived.values.Cms)) {
    // The native T/S display recomputes the auxiliary mass from displayed Fs.
    return 1000/(derived.values.Cms*(OMEGA*nativeRound(derived.inferred.Fs,2))**2);
  }
  if(["Qes","Qms","Qts","Vas"].includes(key)) return nativeRound(value,3);
  return value;
}
function el(tag,cls,text) {
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(text!==undefined) node.textContent=text;
  return node;
}
function ensureDriverStyle() {
  if(document.getElementById("hr-driver-style")) return;
  const style=el("style");
  style.id="hr-driver-style";
  style.textContent=`
.hr-driver-panel { margin-block: .65rem; min-width: 0; }
.hr-driver-caption { margin: .2rem 0 .35rem; font-weight: 600; }
.hr-driver-note { margin: .15rem 0 .45rem; font-size:var(--hr-format-size-caption); }
.hr-driver-ts-help{margin:0 .1rem .5rem;padding:.35rem .45rem;border:1px solid var(--line);border-radius:var(--hr-control-radius,4px);color:var(--hr-format-secondary);font-size:var(--hr-format-size-label);line-height:1.35;background:var(--hr-theme-info,var(--panel))}
.hr-driver-ts-help[hidden]{display:none!important}
.hr-driver-ts-help p{margin:.15rem 0 .3rem}
.hr-driver-ts-help p:last-child{margin-bottom:.15rem}
.hr-driver-completion-guide{white-space:pre-line}
.hr-driver-completion-guide[hidden]{display:none!important}
.hr-driver-help-button{margin-inline-start:.35rem;vertical-align:middle}

.hr-driver-grid { width:100%; border-collapse:collapse; table-layout:fixed;font-size:var(--hr-format-size-body); }
.hr-driver-grid th,.hr-driver-grid td { padding:.12rem .2rem; text-align:left; vertical-align:middle; line-height:1.2; }
.hr-driver-grid thead th { border-bottom:1px solid var(--border,#aab3bf); }
.hr-driver-grid .hr-driver-field-line{
  display:flex;align-items:center;flex-wrap:wrap;gap:.2rem .45rem;min-width:0
}
.hr-driver-grid .hr-driver-state{
  flex:0 0 auto;max-width:100%;font-size:var(--hr-format-size-caption);line-height:1.2;font-weight:var(--hr-format-weight-label);
}
.hr-driver-grid .hr-driver-state[hidden]{display:none}
.hr-driver-grid input[data-driver-provenance="calculated"]::placeholder{
  opacity:1;
}
.hr-driver-grid input[data-driver-provenance="conflict"]::placeholder{
  color:var(--hr-theme-warning-ink,var(--warning,#a86c26));opacity:1;
}
.hr-driver-grid .hr-driver-state[data-state="calculated"]{
  color:var(--hr-theme-calculated-text,#2c6784);
}
.hr-driver-grid .hr-driver-state[data-state="conflict"]{
  display:inline-grid;place-items:center;width:1rem;height:1rem;box-sizing:border-box;
  border:1px solid color-mix(in srgb,var(--hr-theme-warning-ink,var(--warning,#a86c26)) 65%,var(--line));
  border-radius:50%;color:var(--hr-theme-warning-ink,var(--warning,#a86c26));
  font-size:var(--hr-format-size-caption);line-height:1;font-weight:var(--hr-format-weight-title);cursor:help;
}
@keyframes hr-driver-conflict-pulse{
  0%,100%{box-shadow:0 0 0 0 transparent}
  50%{box-shadow:0 0 0 3px color-mix(in srgb,var(--hr-theme-warning-ink,var(--warning,#a86c26)) 42%,transparent)}
}
@media(prefers-reduced-motion:no-preference){
  .hr-driver-grid .hr-driver-state[data-state="conflict"][data-conflict-pulse="true"]{
    animation:hr-driver-conflict-pulse .65s ease-in-out 2;
  }
}
.hr-driver-grid .hr-driver-state:is([data-state="conflict-source"],[data-state="invalid"]){
  color:var(--hr-theme-error,var(--error,#9c1c26));font-weight:var(--hr-format-weight-title);white-space:normal;
}
.hr-driver-grid input[aria-invalid="true"]:not([data-driver-provenance="conflict"]){
  outline:1px solid var(--hr-theme-error-border,var(--error,#9c1c26));outline-offset:-1px;
}
.hr-driver-grid input[data-driver-provenance="conflict"]{
  outline:0;border-color:var(--hr-theme-warning-edge,var(--warning,#a86c26));
}
.hr-driver-grid .hr-driver-entry:has(input[data-driver-provenance="conflict"]){
  border-color:color-mix(in srgb,var(--hr-theme-warning-edge,var(--warning,#a86c26)) 50%,var(--line-strong));
}
.hr-driver-grid label { cursor:help; }
.hr-driver-grid input { min-width:0; width:100%; box-sizing:border-box; padding:.125rem .2rem; font-size:var(--hr-format-size-body); font-variant-numeric:tabular-nums; }
.hr-driver-line { margin:.45rem .1rem; font-size:var(--hr-format-size-body); overflow-wrap:anywhere; }
.hr-driver-line.hr-driver-error { color:var(--error,#9c1c26); }
.hr-driver-actions { display:flex; flex-wrap:wrap; align-items:center; gap:.3rem .65rem; margin-bottom:.25rem; }

.hr-driver-tip { position:absolute; width:1px; height:1px; clip-path:inset(50%); overflow:hidden; white-space:nowrap; }

/* Driver inspector: readable, fixed-size controls, kept near their own
   labels. Keep the actual table semantics and one value per measurement.
   The independent wizard layout is intentionally not affected. */
html #editor .editor-driver .hr-driver-table-columns{
  display:grid;grid-template-columns:minmax(0,1fr);
  gap:.7rem;justify-items:start;max-inline-size:29rem;
}
html #editor .editor-driver .hr-driver-grid{
  display:table;table-layout:fixed;width:min(100%,26rem);
  font-size:var(--hr-format-size-label);
}
html #editor .editor-driver .hr-driver-grid colgroup{display:table-column-group}
html #editor .editor-driver .hr-driver-grid thead{display:table-header-group}
html #editor .editor-driver .hr-driver-grid tbody{display:table-row-group}
html #editor .editor-driver .hr-driver-grid tr{display:table-row;border:0}
html #editor .editor-driver .hr-driver-grid :is(th,td){
  display:table-cell;padding:.17rem .18rem;font-size:var(--hr-format-size-label);
  min-width:0;vertical-align:middle;text-align:start;
}
html #editor .editor-driver .hr-driver-grid col:nth-child(1){width:var(--hr-inspector-label-lane,6.1rem)!important}
html #editor .editor-driver .hr-driver-grid col:nth-child(2){width:auto!important}
html #editor .editor-driver .hr-driver-grid caption{
  text-align:start;font-weight:var(--hr-format-weight-title);font-size:var(--hr-format-size-caption);letter-spacing:.01em;
  padding:.18rem .18rem .28rem;color:var(--hr-format-text);
}
html #editor .editor-driver .hr-driver-grid thead th{
  color:var(--hr-format-secondary);font-size:var(--hr-format-size-label);font-weight:var(--hr-format-weight-label);
  padding-block-end:.3rem;border-bottom:1px solid var(--line);
}
html #editor .editor-driver .hr-driver-grid tbody tr:not(:last-child)>:is(th,td){
  border-bottom:1px solid color-mix(in srgb,var(--line) 58%,transparent)
}
html #editor .editor-driver .hr-driver-grid tbody th{
  font-weight:var(--hr-format-weight-label);overflow-wrap:normal;word-break:normal;
}
html #editor .editor-driver .hr-driver-entry{
  display:inline-flex;align-items:stretch;gap:0;width:max-content;
  max-width:100%;min-width:0;
  border:1px solid var(--line-strong);
  border-radius:var(--hr-control-radius,4px);
  background:var(--hr-theme-input,var(--paper));box-sizing:border-box;
}
html #editor .editor-driver .hr-driver-entry:focus-within{
  border-color:var(--accent);
}
html #editor .editor-driver .hr-driver-entry:has(input[aria-invalid=true]:not([data-driver-provenance="conflict"])){
  border-color:var(--hr-theme-error-border,var(--error));
}
html #editor .editor-driver .hr-driver-entry:has(input[data-driver-provenance="conflict"]){
  border-color:color-mix(in srgb,var(--hr-theme-warning-edge,var(--warning,#a86c26)) 50%,var(--line-strong));
}
html #editor .editor-driver input[data-driver-provenance="conflict"]{
  border-color:transparent;outline:0;
}
html #editor .editor-driver .hr-driver-grid .hr-driver-entry>input.editor-number{
  flex:0 1 var(--hr-aligned-number-width,var(--hr-format-number-width));inline-size:var(--hr-aligned-number-width,var(--hr-format-number-width));min-width:0;
  min-height:calc(var(--hr-control-height) - 2px);border:0;background:transparent;
  padding:.13rem .32rem;box-sizing:border-box;border-radius:var(--hr-control-radius);
}
html #editor .editor-driver .hr-driver-grid .hr-driver-unit-select{
  flex:0 0 auto;width:auto;min-width:0;max-width:5.8rem;min-height:var(--hr-control-height);
  border:0;border-inline-start:1px solid var(--line);border-radius:0 3px 3px 0;
  font-size:var(--hr-format-size-caption);padding:.12rem 1.35rem .12rem .3rem;
}
html #editor .editor-driver .hr-driver-entry>.hr-input-unit:not([hidden]){
  display:flex;align-items:center;white-space:nowrap;font-size:var(--hr-format-size-caption);
  padding-inline:.35rem;min-width:0;border-inline-start:1px solid var(--line);
}
html #editor .editor-driver .hr-driver-entry>.hr-input-unit[hidden]{display:none}
html #editor .editor-driver .hr-driver-note{
  margin:.12rem 0 .28rem;max-width:29rem;font-size:var(--hr-format-size-caption);color:var(--hr-format-secondary)
}
html #editor .editor-driver .hr-driver-actions{margin:0 0 .32rem}
@container hr-controls (max-width:25rem){
  html #editor .editor-driver .hr-driver-grid col:nth-child(1){width:5.1rem!important}
  html #editor .editor-driver .hr-driver-grid .hr-driver-entry>input.editor-number{
    inline-size:var(--hr-aligned-number-width,var(--hr-format-number-width));width:var(--hr-aligned-number-width,var(--hr-format-number-width));flex-basis:var(--hr-aligned-number-width,var(--hr-format-number-width))
  }
  html #editor .editor-driver .hr-driver-grid .hr-driver-unit-select{max-width:5.3rem}
}
@container hr-controls (max-width:20rem){
  html #editor .editor-driver .hr-driver-grid col:nth-child(1){width:4.4rem!important}
  html #editor .editor-driver .hr-driver-grid .hr-driver-entry>input.editor-number{
    inline-size:var(--hr-aligned-number-width,var(--hr-format-number-width));width:var(--hr-aligned-number-width,var(--hr-format-number-width));flex-basis:var(--hr-aligned-number-width,var(--hr-format-number-width))
  }
  html #editor .editor-driver .hr-driver-grid .hr-driver-unit-select{max-width:4.4rem}
}
/* The two T/S families share a row when the inspector can fit their actual
   inputs and units. Limits/dimensions and semi-inductance keep separate full
   rows, and narrow inspectors retain the existing single-column table. */
@container hr-controls (min-width:29.5rem){
  html #editor .editor-driver .hr-driver-table-columns{
    grid-template-columns:repeat(2,minmax(0,1fr));gap:.7rem;max-inline-size:none;width:100%;justify-items:stretch
  }
  html #editor .editor-driver .hr-driver-table-columns>.hr-driver-grid:nth-child(-n+2){
    width:100%;min-width:0;max-width:none
  }
  html #editor .editor-driver .hr-driver-table-columns>.hr-driver-grid:nth-child(-n+2) colgroup col:first-child{width:4.65rem!important}
  html #editor .editor-driver .hr-driver-table-columns>.hr-driver-grid:nth-child(-n+2) :is(th,td){padding-inline:.15rem}
  html #editor .editor-driver .hr-driver-table-columns>.hr-driver-grid:nth-child(-n+2) thead th{white-space:nowrap;font-size:var(--hr-format-size-caption)}
  html #editor .editor-driver .hr-driver-table-columns>.hr-driver-grid:nth-child(-n+2) .hr-driver-field-line{
    align-items:center;gap:.2rem .3rem
  }
  html #editor .editor-driver .hr-driver-table-columns>.hr-driver-grid:nth-child(n+3){grid-column:1/-1;justify-self:start}
}
/* At phone widths retain the separate unit control and all reading text. */
@container hr-controls (max-width:16rem){
  html #editor .editor-driver .hr-driver-grid col:nth-child(1){width:3.9rem!important}
  html #editor .editor-driver .hr-driver-grid .hr-driver-entry>input.editor-number{
    inline-size:var(--hr-aligned-number-width,var(--hr-format-number-width));width:var(--hr-aligned-number-width,var(--hr-format-number-width));flex-basis:var(--hr-aligned-number-width,var(--hr-format-number-width))
  }
  html #editor .editor-driver .hr-driver-grid .hr-driver-unit-select{max-width:3.6rem}
}

`;
  document.head.append(style);
}

/** Input values are supplied measurements; calculated placeholders are display
 * only. Live edits commit on pause, change, Enter or blur, never on every key. */
export function renderDriverTable({container,state,template,units="metric",onUnitChange=null,changed=()=>{},setStatus=()=>{},helpTarget=null}) {
  if (!container || !state || !template) throw new TypeError("Driver table needs a container, design state and template.");
  ensureDriverStyle();
  const nativeSpecs=(template.params||[]).filter(s=>DRIVER_KEYS.includes(s.key));
  state.values ||= {};
  let source=state.driverInputs?.provided;
  if (!source || Array.isArray(source) || typeof source!=="object") {
    source=Object.fromEntries(DRIVER_KEYS.filter(k=>own(state.values,k)).map(k=>[k,state.values[k]]));
  } else source=Object.fromEntries(KNOWN.filter(k=>own(source,k)).map(k=>[k,source[k]]));
  const prefix="hr-driver-"+idInc(), malformed=new Set(), rows={};
  const pending=new Map(), entryProblems=new Map();
  let liveTimer=null;
  const priorHint=driverConflictHints.get(state);
  let likelyConflict=priorHint?.signature===driverSourceSignature(source)?priorHint.conflict:null;
  let pulseKeys=new Set();
  function parseEntry(k){
    const {input,factor,spec}=rows[k],raw=input.value;
    const canonical=k==="Cms"?cmsToCanonical(raw,cmsUnit):input.valueAsNumber/factor;
    if(input.validity?.badInput || (raw!==""&&!finite(canonical)))return {problem:"Finish entering "+k+"."};
    if(raw==="")return {clear:true};
    if(POSITIVE.has(k)?canonical<=0:canonical<0)
      return {problem:k+" must be "+(POSITIVE.has(k)?"positive":"nonnegative")+"."};
    if(spec&&(canonical<spec.min||canonical>spec.max))
      return {problem:k+" is outside the solver range."};
    return {canonical};
  }
  function drainPending(){
    clearTimeout(liveTimer);liveTimer=null;
    const editedKeys=[];
    for(const [key,edit] of pending){
      if(edit.problem)continue;
      if(edit.clear){if(own(source,key)){delete source[key];editedKeys.push(key);}}
      else if(!Object.is(source[key],edit.canonical)){source[key]=edit.canonical;editedKeys.push(key);invalidateDriverUndo();}
    }
    pending.clear();
    return editedKeys;
  }
  function flushPending(){
    if(pending.size)refresh(true);
  }
  function queueEntry(k){
    const edit=parseEntry(k);pending.set(k,edit);
    if(edit.problem){malformed.add(k);entryProblems.set(k,edit.problem);rows[k].input.setAttribute("aria-invalid","true");}
    else{malformed.delete(k);entryProblems.delete(k);rows[k].input.removeAttribute("aria-invalid");}
    rows[k].input.dataset.driverProvenance="editing";
    clearTimeout(liveTimer);
    liveTimer=setTimeout(()=>{
      if(panel.isConnected===false){pending.clear();liveTimer=null;return;}
      flushPending();
    },220);
  }
  let cmsUnit=typeof onUnitChange==="function" || typeof units==="object"
    ? resolveUnit("m/N",units,driverUnitKey("Cms"))[1] : readCmsUnit(), resolved=null;
  const selectedUnits = new Map([["Cms",cmsUnit]]);
  const unitFor=(native,key)=>{
    const selected=selectedUnits.get(key);
    const choice=unitOptions(native).find(o=>o.label===selected);
    return choice?[choice.factor,choice.label]:resolveUnit(native,units,driverUnitKey(key));
  };
  const publishUnit=(native,key,label)=>onUnitChange?.(native,driverUnitKey(key),label);
  let leFrequencyHz=[1000,10000].includes(state.driverInputs?.leFrequencyHz)?state.driverInputs.leFrequencyHz:null;
  const panel=el("section","hr-driver-panel");
  const title=el("h3","hr-driver-caption","Driver parameters"); title.id=prefix+"-title";
  panel.setAttribute("aria-labelledby",title.id);
  const inInspector=!!container.closest?.("#editor");
  const desc=el("p","hr-driver-note","Enter known measurements. Calculated values update automatically; type to override them.");
  const help=el("div","hr-driver-ts-help");help.id=prefix+"-entry-help";help.hidden=true;
  const completionGuide=el("p","hr-driver-completion-guide");
  completionGuide.id=prefix+"-completion-guide";completionGuide.hidden=true;
  completionGuide.setAttribute("aria-live","polite");
  help.append(
    el("p",null,"Enter as many electromechanical measurements as you know, then add derived T/S values as needed. Keep this help open for live suggestions on what to enter next."),
    el("p",null,"Calculated values update automatically. Le is optional (0 if unknown). Xmax and Pmax are optional limits. Check highlighted values if measurements conflict."),
    completionGuide
  );
  const helpButton=el("button","hr-driver-help-button hr-help-button","?");
  helpButton.id=prefix+"-help-button";
  helpButton.type="button";helpButton.title="Click for help entering parameters";
  helpButton.setAttribute("aria-label","Help entering T/S parameters");
  helpButton.setAttribute("aria-controls",help.id);helpButton.setAttribute("aria-expanded","false");
  const setHelpOpen=open=>{help.hidden=!open;helpButton.setAttribute("aria-expanded",String(open));};
  let helpPhase=null;
  helpButton.addEventListener("click",()=>setHelpOpen(help.hidden));
  function updateCompletionGuide(derived,hasErrors){
    const phase=hasErrors?"invalid":derived.missing.length?"incomplete":"complete";
    if(phase!==helpPhase){
      helpPhase=phase;
      setHelpOpen(phase==="incomplete");
    }
    completionGuide.hidden=phase!=="incomplete";
    completionGuide.textContent=phase==="incomplete"?driverCompletionText(derived):"";
  }
  (helpTarget||title).append(helpButton);
  panel.append(title,desc,help);
  const clear=el("button","hr-driver-clear","Clear driver inputs");
  clear.id=prefix+"-clear";clear.type="button";
  function driverSnapshot(){
    return {provided:{...source},leFrequencyHz,
      hornrespDriver:state.hornrespDriver===undefined?undefined:structuredClone(state.hornrespDriver),
      conflict:likelyConflict?structuredClone(likelyConflict):null};
  }
  const signature=snapshot=>JSON.stringify([driverSourceSignature(snapshot.provided),snapshot.leFrequencyHz,snapshot.hornrespDriver]);
  function hasDriverData(){
    const extra=state.hornrespDriver?.extra??{},dims=driverDimensions(state);
    return Object.keys(source).length>0||leFrequencyHz!=null||
      [driverXmax(state),driverXmech(state),driverPmax(state),dims.diameter,dims.depth].some(finite)||
      ["rePrime","Leb","semiLe","Ke","Rss"].some(key=>own(extra,key))||extra.SemiInductance===1;
  }
  let clearUndo=driverClearUndo.get(state);
  if(clearUndo&&clearUndo.expected!==signature(driverSnapshot())){driverClearUndo.delete(state);clearUndo=null;}
  function invalidateDriverUndo(){
    clearUndo=null;driverClearUndo.delete(state);
  }
  function updateClearButton(){
    updateLocalClearButton(clear,{baseClass:"hr-driver-clear",clearLabel:"Clear driver inputs",
      clearTitle:"Clears driver measurements only.",undoTitle:"Restore the cleared driver measurements.",
      canClear:hasDriverData(),canUndo:!!clearUndo});
  }
  const actions=el("div","hr-driver-actions");
  const cmsSelect=makeUnitSelect("Cms");
  cmsSelect.id=prefix+"-cms-unit";
  cmsSelect.setAttribute("data-hr-cms-unit","");
  for(const unit of cmsUnits.keys())unitOption(cmsSelect,unit);
  cmsSelect.value=cmsUnit;
  const leReference=makeUnitSelect("Le");
  leReference.setAttribute("aria-label","Le units and measurement frequency");
  // The unit is a display-only conversion; the frequency is explicit
  // measurement metadata. It is never converted into a different inductance.
  for(const choice of unitOptions("mH"))for(const frequency of [null,1000,10000]){
    unitOption(leReference,choice.label+(frequency?" @"+frequency/1000+"k":""),choice.label+"|"+(frequency??""));
  }
  const setLeSelect=()=>{
    const [,label]=unitFor("mH","Le");
    leReference.value=label+"|"+(leFrequencyHz??"");
    leReference.title="Le in "+label+(leFrequencyHz?" measured at "+leFrequencyHz/1000+" kHz":" (frequency unspecified)")+
      ". Frequency is a measurement reference, not a conversion.";
  };
  setLeSelect();
  leReference.addEventListener("change",()=>{
    flushPending();
    const [label,freq]=leReference.value.split("|");
    if(malformed.has("Le")||rows.Le?.input.validity?.badInput){setLeSelect();rows.Le?.input.focus();return;}
    const previous=unitFor("mH","Le")[1],nextFrequency=Number(freq)||null;
    if(!unitOptions("mH").some(o=>o.label===label)){setLeSelect();return;}
    const frequencyChanged=nextFrequency!==leFrequencyHz;
    leFrequencyHz=nextFrequency;
    selectedUnits.set("Le",label);
    applyInputUnits("Le");setLeSelect();
    if(frequencyChanged){invalidateDriverUndo();refresh(true);}
    else if(resolved)paintResolved(resolved);
    if(label!==previous)publishUnit("mH","Le",label);
  });
  actions.append(clear);
  panel.append(actions);
  const tableGroup=el("div","hr-driver-table-columns hr-format-aligned-values");
  panel.append(tableGroup);
  function makeParameterTable(title,captionText,{host=tableGroup,showHeader=true,className=""}={}){
    const table=el("table",["hr-driver-grid",className].filter(Boolean).join(" "));
    table.setAttribute("aria-label",title);
    if(inInspector && captionText)table.append(el("caption",null,captionText));
    const columns=el("colgroup");
    for(const size of ["30%","70%"]) {const c=el("col");c.style.width=size;columns.append(c);}
    table.append(columns);
    if(showHeader){
      const thead=el("thead"),header=el("tr");
      for(const label of ["Parameter","Value"]){const th=el("th",null,label);th.scope="col";header.append(th);}
      thead.append(header);table.append(thead);
    }
    const body=el("tbody");table.append(body);host.append(table);
    return {table,body};
  }
  const makeTable=(title,captionText)=>makeParameterTable(title,captionText).body;
  let tbody=makeTable("Electromechanical driver parameters","Electromechanical");
  const status=el("p","hr-driver-line");
  status.id=prefix+"-status";
  status.setAttribute("aria-live","polite");
  panel.append(status);
  function addRows(keys) {
    for(const k of keys) {
      const spec=nativeSpecs.find(p=>p.key===k);
      const row=el("tr"), heading=el("th"); heading.scope="row";
      const label=el("label",null,k), input=el("input","editor-number"), hint=el("span","hr-driver-tip");
      label.htmlFor=prefix+"-"+k;
      input.id=label.htmlFor; input.type="number"; input.step="any";
      input.dataset.numericCommitManaged="true";
      input.inputMode=k==="Cms"?"text":"decimal";
      input.autocomplete="off";
      hint.id=input.id+"-tip";
      input.setAttribute("aria-describedby",hint.id+" "+status.id);
      heading.append(label,hint);
      const inputCell=el("td"), entry=el("span","hr-unit-entry hr-driver-entry");
      const unitSuffix=el("span","hr-input-unit");
      const nativeUnit=META[k][0], choices=unitOptions(nativeUnit);
      let unitSelect=null;
      if(k==="Cms")unitSelect=cmsSelect;
      else if(k==="Le")unitSelect=leReference;
      else if(choices.length>1){
        unitSelect=makeUnitSelect(k);
        for(const option of choices)unitOption(unitSelect,option.label);
        unitSelect.addEventListener("change",()=>{
          flushPending();
          const label=unitSelect.value, previous=unitFor(nativeUnit,k)[1];
          if(malformed.has(k)||input.validity?.badInput){unitSelect.value=previous;input.focus();return;}
          if(!choices.some(o=>o.label===label)){unitSelect.value=previous;return;}
          selectedUnits.set(k,label);applyInputUnits(k);
          if(resolved)paintResolved(resolved);
          if(label!==previous)publishUnit(nativeUnit,k,label);
        });
      }
      entry.append(input,unitSelect??unitSuffix);
      const stateLabel=el("span","hr-driver-state");
      stateLabel.id=input.id+"-state";stateLabel.hidden=true;stateLabel.setAttribute("role","note");
      stateLabel.addEventListener("animationend",()=>{delete stateLabel.dataset.conflictPulse;});
      const fieldLine=el("span","hr-driver-field-line");fieldLine.append(entry,stateLabel);
      // The status is tied to the single editable field, not a duplicate value column.
      inputCell.append(fieldLine);
      input.setAttribute("aria-describedby",hint.id+" "+stateLabel.id+" "+status.id);
      row.append(heading,inputCell);tbody.append(row);
      rows[k]={input,stateLabel,label,hint,spec,unitSuffix,unitSelect};
      applyInputUnits(k);
      input.addEventListener("input",()=>queueEntry(k));
      input.addEventListener("change",flushPending);
      input.addEventListener("keydown",event=>{if(event.key==="Enter")flushPending();});
      const reveal=(onlyShown=false)=>{
        if(malformed.has(k)||!finite(source[k]))return;
        const r=rows[k],shown=k==="Cms"?cmsFromCanonical(source[k],cmsUnit):displayDriverValue(k,source[k],r.factor,r.unit);
        const adjusted=k==="Cms"?formatNumericField(Number(shown),{key:"driver:Cms",unit:cmsUnit,min:input.min===""?undefined:Number(input.min),max:input.max===""?undefined:Number(input.max)}):shown;
        if(onlyShown&&input.value!==shown&&input.value!==adjusted)return;
        input.value=k==="Cms"?cmsFromCanonical(source[k],cmsUnit):exactNumericField(source[k]*r.factor);
      };
      input.addEventListener("focus",()=>{if(!numericAdjustmentActive())reveal();});input.addEventListener("numeric-step-start",()=>reveal(true));
      input.addEventListener("numeric-step-end",event=>{
        if(!event.detail.changed&&!finite(source[k]))return;
        flushPending();if(malformed.has(k)||input.validity?.badInput||!finite(source[k]))return;
        const r=rows[k],exact=k==="Cms"?Number(cmsFromCanonical(source[k],cmsUnit)):source[k]*r.factor;
        input.value=formatNumericField(exact,{key:"driver:"+k,unit:r.unit,min:input.min===""?undefined:Number(input.min),max:input.max===""?undefined:Number(input.max)});
      });
      input.addEventListener("blur",()=>{
        flushPending();
        if(malformed.has(k))return;
        if(k==="Cms"){
          const exact=cmsFromCanonical(source[k],cmsUnit),rounded=formatNumericField(Number(exact),{key:"driver:Cms",unit:cmsUnit});
          if(input.value!==rounded)input.value=exact;
        }else{
          const shown=displayDriverValue(k,source[k],rows[k].factor,rows[k].unit),n=Number(shown);
          input.value=shown&&((input.min!==""&&n<Number(input.min))||(input.max!==""&&n>Number(input.max)))?String(source[k]*rows[k].factor):shown;
        }
      });
    }
  }
  function applyInputUnits(k) {
    const r=rows[k];
    const [factor,unit]=k==="Cms"?[10**cmsUnits.get(cmsUnit),cmsUnit]:unitFor(META[k][0],k);
    Object.assign(r,{factor,unit});
    const {input,label,hint,spec,unitSuffix,unitSelect}=r;
    unitSuffix.textContent=unit;
    unitSuffix.hidden=!unit;
    if(unitSelect&&k!=="Le")unitSelect.value=unit;
    // A blank or exactly-zero field uses its own physical step in the selected
    // units; nonzero stepping is magnitude based in desktop-wheel.js.
    const nativeStep={Sd:1,Re:.1,Le:.1,Mmd:1,Cms:.000001,Bl:.1,Rms:.1,Fs:1,Qes:.01,Qms:.01,Qts:.01,Vas:1,Mms:1}[k];
    input.dataset.desktopWheelStep=String(nativeStep*factor);
    input.dataset.desktopWheelFloor=String(normalAdjustmentFloor({unit:META[k][0],key:"driver:"+k,step:nativeStep,factor}));
    delete input.dataset.desktopWheelFineMinimum;
    if(unit==="Hz")input.dataset.desktopWheelPolicy="frequency";else delete input.dataset.desktopWheelPolicy;
    const example=k==="Cms"&&cmsUnit!=="m/N"?" 0.0004 m/N = "+cmsFromCanonical(.0004,cmsUnit)+" "+cmsUnit+".":"";
    const tip=META[k][1]+example;
    label.textContent=k;
    label.title=tip; input.title=tip; hint.textContent=tip;
    if(spec && finite(spec.min)) input.min=k==="Cms"?cmsFromCanonical(spec.min,cmsUnit):String(spec.min*factor);
    if(spec && finite(spec.max)) input.max=k==="Cms"?cmsFromCanonical(spec.max,cmsUnit):String(spec.max*factor);
    input.value=k==="Cms"?cmsFromCanonical(source[k],cmsUnit):
      formatNumericField(finite(source[k])?source[k]*factor:NaN,{key:"driver:"+k,unit,min:spec?.min==null?undefined:spec.min*factor,max:spec?.max==null?undefined:spec.max*factor});

  }
  addRows(DRIVER_KEYS);
  tbody=makeTable(inInspector?"Derived T/S parameters":"Derived T/S and optional dimensions","Derived T/S");
  addRows(COMMON);
  if(inInspector)tbody=makeTable("Driver limits and dimensions","Limits and dimensions");
  // The stock driver extra already contains Xmax for imported/bundled presets.
  // Use that field so editing, copying, saving and exporting retain the value.
  const xmaxRow=el("tr"),xmaxHeading=el("th"),xmaxField=el("td");
  xmaxHeading.scope="row";
  const xmaxLabel=el("label",null,"Xmax"),xmaxInput=el("input","editor-number"),xmaxEntry=el("span","hr-unit-entry hr-driver-entry");
  xmaxInput.id=prefix+"-Xmax";xmaxLabel.htmlFor=xmaxInput.id;
  xmaxInput.type="number";xmaxInput.step="any";xmaxInput.min="0";
  const optionalUnitControl=(native,key,input,onDisplay)=>{
    const choices=unitOptions(native);
    if(choices.length<=1)return el("span","hr-input-unit",unitFor(native,key)[1]);
    const select=makeUnitSelect(key==="diameter"?"Driver diameter":key==="depth"?"Mounting depth":key);
    for(const option of choices)unitOption(select,option.label);
    select.value=unitFor(native,key)[1];
    select.addEventListener("change",()=>{
      const previous=unitFor(native,key)[1],label=select.value;
      if(input.validity?.badInput||!input.checkValidity()||!choices.some(o=>o.label===label)){select.value=previous;input.focus();return;}
      selectedUnits.set(key,label);onDisplay();
      if(label!==previous)publishUnit(native,key,label);
    });
    return select;
  };
  xmaxInput.title=xmaxLabel.title="One-way linear peak excursion; not peak-to-peak.";
  const xmaxDisplay=()=>display(driverXmax(state),...unitFor("mm","Xmax"),"Xmax");
  const paintXmax=()=>{xmaxInput.placeholder="";};
  const syncXmax=()=>{
    xmaxInput.value=xmaxDisplay();
    xmaxInput.dataset.desktopWheelStep=String(.1*unitFor("mm","Xmax")[0]);xmaxInput.dataset.desktopWheelFloor=String(normalAdjustmentFloor({unit:"mm",factor:unitFor("mm","Xmax")[0]}));
    xmaxInput.title=xmaxLabel.title;
    paintXmax();
  };
  xmaxHeading.append(xmaxLabel);
  xmaxEntry.append(xmaxInput,optionalUnitControl("mm","Xmax",xmaxInput,syncXmax));
  xmaxField.append(xmaxEntry);
  xmaxRow.append(xmaxHeading,xmaxField);tbody.append(xmaxRow);
  syncXmax();
  xmaxInput.addEventListener("input",()=>{
    if(xmaxInput.validity.badInput)return;
    if(xmaxInput.value===""){setDriverXmax(state,null);xmaxInput.setCustomValidity("");}
    else if(xmaxInput.valueAsNumber>0&&Number.isFinite(xmaxInput.valueAsNumber)){setDriverXmax(state,xmaxInput.valueAsNumber/unitFor("mm","Xmax")[0]);invalidateDriverUndo();xmaxInput.setCustomValidity("");}
    else{xmaxInput.setCustomValidity("Enter a positive value or clear the field.");return;}
    paintXmax();updateClearButton();changed();
  });
  xmaxInput.addEventListener("focus",()=>{if(!numericAdjustmentActive()&&finite(driverXmax(state)))xmaxInput.value=exactNumericField(driverXmax(state)*unitFor("mm","Xmax")[0]);});
  xmaxInput.addEventListener("numeric-step-start",()=>{if(finite(driverXmax(state)))xmaxInput.value=exactNumericField(driverXmax(state)*unitFor("mm","Xmax")[0]);});
  xmaxInput.addEventListener("numeric-step-end",()=>{if(!xmaxInput.validity?.badInput&&xmaxInput.checkValidity()&&finite(driverXmax(state))) syncXmax();});
  xmaxInput.addEventListener("blur",()=>{xmaxInput.setCustomValidity("");syncXmax();});
  const xmechRow=el("tr"),xmechHeading=el("th"),xmechField=el("td");
  xmechHeading.scope="row";
  const xmechLabel=el("label",null,"Xmech"),xmechInput=el("input","editor-number"),xmechEntry=el("span","hr-unit-entry hr-driver-entry");
  xmechInput.id=prefix+"-Xmech";xmechLabel.htmlFor=xmechInput.id;
  xmechInput.type="number";xmechInput.step="any";xmechInput.min="0";
  xmechLabel.title="Optional one-way mechanical travel limit, not Xmax. Enter the manufacturer's measured value; do not infer it. Reference line only, not a drive limiter. Saved in Extended projects and local presets, not native Hornresp TXT.";
  const xmechDisplay=()=>display(driverXmech(state),...unitFor("mm","Xmech"),"Xmech");
  const paintXmech=()=>{xmechInput.placeholder="";};
  const syncXmech=()=>{
    xmechInput.value=xmechDisplay();
    xmechInput.dataset.desktopWheelStep=String(.1*unitFor("mm","Xmech")[0]);xmechInput.dataset.desktopWheelFloor=String(normalAdjustmentFloor({unit:"mm",factor:unitFor("mm","Xmech")[0]}));
    xmechInput.title=xmechLabel.title+" Display unit: "+unitFor("mm","Xmech")[1]+".";
    paintXmech();
  };
  xmechHeading.append(xmechLabel);
  xmechEntry.append(xmechInput,optionalUnitControl("mm","Xmech",xmechInput,syncXmech));
  xmechField.append(xmechEntry);
  xmechRow.append(xmechHeading,xmechField);tbody.append(xmechRow);syncXmech();
  xmechInput.addEventListener("input",()=>{
    if(xmechInput.validity.badInput)return;
    if(xmechInput.value==="")setDriverXmech(state,null);
    else if(xmechInput.valueAsNumber>0&&Number.isFinite(xmechInput.valueAsNumber)){setDriverXmech(state,xmechInput.valueAsNumber/unitFor("mm","Xmech")[0]);invalidateDriverUndo();}
    else{xmechInput.setCustomValidity("Enter a positive value or clear the field.");return;}
    xmechInput.setCustomValidity("");paintXmech();updateClearButton();changed();
  });
  xmechInput.addEventListener("focus",()=>{if(!numericAdjustmentActive()&&finite(driverXmech(state)))xmechInput.value=exactNumericField(driverXmech(state)*unitFor("mm","Xmech")[0]);});
  xmechInput.addEventListener("numeric-step-start",()=>{if(finite(driverXmech(state)))xmechInput.value=exactNumericField(driverXmech(state)*unitFor("mm","Xmech")[0]);});
  xmechInput.addEventListener("numeric-step-end",()=>{if(!xmechInput.validity?.badInput&&xmechInput.checkValidity()&&finite(driverXmech(state))) syncXmech();});
  xmechInput.addEventListener("blur",()=>{xmechInput.setCustomValidity("");syncXmech();});
  const pmaxRow=el("tr"),pmaxHeading=el("th"),pmaxField=el("td");
  pmaxHeading.scope="row";
  const pmaxLabel=el("label",null,"Pmax"),pmaxInput=el("input","editor-number"),pmaxEntry=el("span","hr-unit-entry hr-driver-entry");
  pmaxInput.id=prefix+"-Pmax";pmaxLabel.htmlFor=pmaxInput.id;
  pmaxInput.type="number";pmaxInput.step="any";pmaxInput.min="0";pmaxInput.dataset.desktopWheelStep="1";pmaxInput.dataset.desktopWheelFloor="1";
  pmaxInput.title=pmaxLabel.title="Rated input power per driver for linear SPL estimates, not thermal compression.";
  const paintPmax=()=>{pmaxInput.placeholder="";};
  const syncPmax=()=>{pmaxInput.value=display(driverPmax(state),1,"W","Pmax");paintPmax();};
  pmaxHeading.append(pmaxLabel);pmaxEntry.append(pmaxInput,el("span","hr-input-unit","W"));pmaxField.append(pmaxEntry);
  pmaxRow.append(pmaxHeading,pmaxField);tbody.append(pmaxRow);syncPmax();
  pmaxInput.addEventListener("input",()=>{
    if(pmaxInput.validity.badInput)return;
    if(pmaxInput.value==="")setDriverPmax(state,null);
    else if(pmaxInput.valueAsNumber>0&&Number.isFinite(pmaxInput.valueAsNumber)){setDriverPmax(state,pmaxInput.valueAsNumber);invalidateDriverUndo();}
    else{pmaxInput.setCustomValidity("Enter a positive wattage or clear the field.");return;}
    pmaxInput.setCustomValidity("");paintPmax();updateClearButton();changed();
  });
  pmaxInput.addEventListener("focus",()=>{if(!numericAdjustmentActive()&&finite(driverPmax(state)))pmaxInput.value=exactNumericField(driverPmax(state));});
  pmaxInput.addEventListener("numeric-step-start",()=>{if(finite(driverPmax(state)))pmaxInput.value=exactNumericField(driverPmax(state));});
  pmaxInput.addEventListener("numeric-step-end",()=>{if(!pmaxInput.validity?.badInput&&pmaxInput.checkValidity()&&finite(driverPmax(state))) syncPmax();});
  pmaxInput.addEventListener("blur",()=>{pmaxInput.setCustomValidity("");syncPmax();});
  const dimInputs={};
  for(const [key,label,tip] of [
    ["diameter","Driver diameter","Outside frame diameter for the size model; blank estimates from Sd."],
    ["depth","Mounting depth","Flange to motor back. Preview only; blank estimates it."]
  ]){
    const row=el("tr"),heading=el("th"),field=el("td");
    heading.scope="row";
    const title=el("label",null,label),input=el("input","editor-number"),entry=el("span","hr-unit-entry hr-driver-entry");
    input.id=prefix+"-dimension-"+key;title.htmlFor=input.id;
    input.type="number";input.step="any";input.min="0";input.title=title.title=tip;
    const dimDisplay=()=>display(driverDimensions(state)[key],...unitFor("cm",key),key);
    const paint=()=>{input.placeholder="Auto";};
    const sync=()=>{
      input.value=dimDisplay();
      input.dataset.desktopWheelStep=String(.1*unitFor("cm",key)[0]);input.dataset.desktopWheelFloor=String(normalAdjustmentFloor({unit:"cm",factor:unitFor("cm",key)[0]}));
      input.title=tip;
      paint();
    };
    heading.append(title);entry.append(input,optionalUnitControl("cm",key,input,sync));field.append(entry);
    row.append(heading,field);tbody.append(row);
    sync();
    input.addEventListener("input",()=>{
      if(input.validity.badInput)return;
      if(input.value==="")setDriverDimension(state,key,null);
      else if(input.valueAsNumber>0&&Number.isFinite(input.valueAsNumber)){setDriverDimension(state,key,input.valueAsNumber/unitFor("cm",key)[0]);invalidateDriverUndo();}
      else{input.setCustomValidity("Enter a positive dimension or clear the field.");return;}
      input.setCustomValidity("");paint();updateClearButton();changed();
    });
    const reveal=()=>{const raw=driverDimensions(state)[key];if(finite(raw))input.value=exactNumericField(raw*unitFor("cm",key)[0]);};
      input.addEventListener("focus",()=>{if(!numericAdjustmentActive())reveal();});input.addEventListener("numeric-step-start",reveal);
    input.addEventListener("numeric-step-end",()=>{if(!input.validity?.badInput&&input.checkValidity()&&finite(driverDimensions(state)[key]))sync();});
    input.addEventListener("blur",()=>{input.setCustomValidity("");sync();});
    dimInputs[key]={input,paint,sync};
  }
  function applyCmsUnit(unit) {
    flushPending();
    if(!cmsUnits.has(unit) || malformed.has("Cms") || rows.Cms.input.validity?.badInput) {
      cmsSelect.value=cmsUnit;
      return false;
    }
    cmsUnit=unit;
    selectedUnits.set("Cms",unit);
    cmsSelect.value=unit;
    applyInputUnits("Cms");
    if(resolved) paintResolved(resolved);
    return true;
  }
  cmsSelect.addEventListener("change",()=>{
    const unit=cmsSelect.value, previous=cmsUnit;
    if(!applyCmsUnit(unit)) {
      rows.Cms.input.focus();
      return;
    }
    if(typeof onUnitChange==="function"){
      if(unit!==previous)publishUnit("m/N","Cms",unit);
      return;
    }
    preferCmsUnit(unit);
    // The editor may remain behind the wizard; keep any mounted table aligned
    // without treating this as a measurement edit or causing a recalculation.
    for(const select of document.querySelectorAll?.("select[data-hr-cms-unit]")||[]) {
      if(select!==cmsSelect) select.dispatchEvent(new CustomEvent(cmsUnitEvent,{detail:unit}));
    }
  });
  cmsSelect.addEventListener(cmsUnitEvent, event=>applyCmsUnit(event.detail));
  function paintResolved(derived) {
    const errors=[...derived.errors];
    for(const key of malformed)errors.push(entryProblems.get(key)||"Finish entering "+key+".");
    for(const k of KNOWN) {
      const {input,stateLabel,factor,unit}=rows[k];
      const bad=malformed.has(k)||(own(source,k)&&!own(derived.entered,k))||
        derived.errors.some(x=>x.includes(k+" is outside the solver range"));
      const conflict=derived.conflicts[k]?.length>0;
      if(bad||conflict)input.setAttribute("aria-invalid","true");else input.removeAttribute("aria-invalid");
      input.placeholder="";
      let provenance="unknown",marker="",markerDescription="",reason="";
      if(bad){
        provenance="invalid";marker="Check entry";
        reason=entryProblems.get(k)||"This value is outside the accepted range.";
      }else if(own(derived.inferred,k)){
        const raw=derived.inferred[k],shown=renderDisplayValue(k,raw,derived);
        input.placeholder=k==="Cms"?cmsFromCanonical(shown,cmsUnit):displayDriverValue(k,shown,factor,unit);
        if(conflict){
          provenance="conflict";marker="!";markerDescription="Calculated value affected by a conflict";
          reason=derived.conflicts[k].join(" ");
        }else{
          provenance="calculated";marker="Calculated";
          reason="Calculated from "+(derived.dependencies[k]||[]).join(", ")+". Type a measured value to override.";
        }
      }else if(own(derived.entered,k)){
        provenance=conflict?"conflict":"supplied";
        if(conflict){
          const isLikelySource=likelyConflict?.key===k;
          if(isLikelySource)provenance="conflict-source";
          marker=isLikelySource?"Likely conflict source":"!";markerDescription=isLikelySource?"Likely conflict source":"Related conflict";
          reason=(isLikelySource?"This edit introduced a disagreement in previously consistent measurements. Check it first; this does not prove which measurement is wrong. ":"")+derived.conflicts[k].join(" ");
        }
      }else if(k==="Qms"&&source.Rms===0){
        provenance="calculated";marker="Calculated";input.placeholder="Unlimited";
        reason="Zero mechanical resistance gives no finite Qms.";
      }else{
        input.placeholder="";
      }
      input.dataset.driverProvenance=provenance;
      stateLabel.dataset.state=provenance;
      stateLabel.hidden=!marker;
      stateLabel.textContent=marker;
      if(reason){
        stateLabel.setAttribute("title",(markerDescription?markerDescription+". ":"")+reason);
        stateLabel.setAttribute("aria-label",(markerDescription||marker)+". "+reason);
      }else{stateLabel.removeAttribute("title");stateLabel.removeAttribute("aria-label");}
      if(provenance!=="conflict")delete stateLabel.dataset.conflictPulse;
      else if(pulseKeys.has(k))stateLabel.dataset.conflictPulse="true";
    }
    pulseKeys.clear();
    status.className="hr-driver-line"+(errors.length ? " hr-driver-error" : "");
    const shownErrors=errors.map(error=>{
      const match=error.match(/^(\w+) is outside the solver range/),row=match&&rows[match[1]];
      if(!row?.spec)return error;
      const show=match[1]==="Cms"?v=>cmsFromCanonical(v,cmsUnit):v=>display(v,row.factor,row.unit);
      return match[1]+" is outside the solver range ("+show(row.spec.min)+" to "+show(row.spec.max)+" "+row.unit+").";
    });
    updateCompletionGuide(derived,shownErrors.length>0);
    if(shownErrors.length) status.textContent=(likelyConflict?"Check "+likelyConflict.key+" first: ":"")+shownErrors.join(" ");
    else if(derived.missing.length){
      // The collapsible help owns the route (no duplicate status text).
      const special=derived.info.filter(message=>!message.startsWith("Le needs")&&!message.startsWith("Enter more independent"));
      status.textContent=special.join(" ");
    }
    else status.textContent=derived.info.at(0) || "Driver is ready to calculate.";
  }
  function refresh(notify) {
    const editedKeys=drainPending();
    const derived=deriveDriver(source,nativeSpecs);
    derived.errors.push(...semiValidation());
    likelyConflict=identifyDriverConflictSource(resolved,derived,editedKeys,likelyConflict);
    const previousConflicts=resolved?.conflicts??driverLastConflicts.get(state)??{};
    pulseKeys=new Set(likelyConflict?[]:newDriverConflictKeys(previousConflicts,derived.conflicts));
    driverLastConflicts.set(state,derived.conflicts);
    if(likelyConflict)driverConflictHints.set(state,{signature:driverSourceSignature(source),conflict:likelyConflict});
    else driverConflictHints.delete(state);
    for(const k of DRIVER_KEYS) {
      if(own(derived.values,k)) state.values[k]=derived.values[k];
      else delete state.values[k];
    }
    resolved=derived;
    state.driverInputs={provided:{...source},inferred:{...derived.inferred},missing:[...derived.missing],
      ...(leFrequencyHz?{leFrequencyHz}:{}),errors:[...derived.errors,...[...malformed].map(key=>entryProblems.get(key)||"Finish entering "+key+".")]};
    paintResolved(derived);
    updateClearButton();
    if(notify) changed();
    return derived;
  }
  clear.addEventListener("click",()=>{
    // Capture any valid pending edit before deciding whether this action is
    // Clear or Undo. An uncommitted invalid entry never replaces the backup.
    drainPending();
    if(clearUndo&&clearUndo.expected===signature(driverSnapshot())){
      const snap=clearUndo.before;
      invalidateDriverUndo();entryProblems.clear();malformed.clear();
      source={...snap.provided};leFrequencyHz=snap.leFrequencyHz;likelyConflict=snap.conflict;
      if(snap.hornrespDriver!==undefined)state.hornrespDriver=structuredClone(snap.hornrespDriver);
      else delete state.hornrespDriver;
      for(const key of Object.keys(extras))delete extras[key];
      Object.assign(extras,state.hornrespDriver?.extra||{});
      semiEnabled.checked=extras.SemiInductance===1;semiGrid.hidden=!semiEnabled.checked;
      for(const [key,input] of semiInputs){
        input.value=formatNumericField(extras[key],{unit:semiSpecs.find(spec=>spec[0]===key)[2],key:"driver:"+key});
        input.setCustomValidity("");
      }
      setLeSelect();for(const key of KNOWN)applyInputUnits(key);
      syncXmax();syncXmech();syncPmax();for(const {sync} of Object.values(dimInputs))sync();
      refresh(true);return;
    }
    if(clearUndo)invalidateDriverUndo();
    if(!hasDriverData()){updateClearButton();return;}
    const before=driverSnapshot();
    clearTimeout(liveTimer);liveTimer=null;pending.clear();entryProblems.clear();likelyConflict=null;driverConflictHints.delete(state);source={}; malformed.clear(); leFrequencyHz=null; setLeSelect();
    setDriverXmax(state,null);xmaxInput.value="";xmaxInput.setCustomValidity("");paintXmax();
    setDriverXmech(state,null);xmechInput.value="";xmechInput.setCustomValidity("");paintXmech();
    setDriverPmax(state,null);pmaxInput.value="";pmaxInput.setCustomValidity("");paintPmax();
    for(const [key,{input,paint}] of Object.entries(dimInputs)){setDriverDimension(state,key,null);input.value="";input.setCustomValidity("");paint();}
    for(const [key,input] of semiInputs){delete extras[key]; input.value=""; if(state.hornrespDriver?.extra)delete state.hornrespDriver.extra[key];}
    if(state.hornrespDriver?.extra)state.hornrespDriver.extra.SemiInductance=0;
    semiEnabled.checked=false;semiGrid.hidden=true;
    for(const row of Object.values(rows)) row.input.value="";
    clearUndo={before,expected:signature(driverSnapshot())};
    driverClearUndo.set(state,clearUndo);
    refresh(true); rows.Sd.input.focus();
  });
  // Store the five Hornresp file measurements with the driver; basic Le is independent.
  const semi=el("fieldset","hr-driver-semi hr-format-aligned-values");
  const summary=el("legend",null,"Semi-inductance");
  const semiLabel=el("label","hr-driver-semi-switch","Use semi-inductance");
  const semiEnabled=el("input");semiEnabled.type="checkbox";semiLabel.prepend(semiEnabled);
  const semiNote=el("p","hr-driver-note","Replaces the standard Re/Le voice-coil model when enabled.");
  semi.append(summary,semiLabel,semiNote);
  // Same table construction and row/cell/field classes as the T/S values.
  // No repeated column headings are needed inside the separately labeled SLE section.
  const {table:semiGrid,body:semiBody}=makeParameterTable("Semi-inductance parameters","",{host:semi,showHeader:false,className:"hr-driver-semi-grid"});
  const extras={...(state.hornrespDriver?.extra||{})}, semiInputs=new Map();
  semiEnabled.checked=extras.SemiInductance===1;
  semiGrid.hidden=!semiEnabled.checked;
  if(inInspector)tableGroup.append(semi);else panel.insertBefore(semi,status);
  const semiSpecs=[
    ["rePrime","Re′","Ω",false,"Series resistance of the advanced voice-coil circuit."],
    ["Leb","Leb","mH",false,"Series inductance of the advanced voice-coil circuit."],
    ["semiLe","Le","mH",true,"Inductance in the parallel branch. This is not the basic Le above."],
    ["Ke","Ke","Ω·s½",true,"Semi-inductance coefficient in the frequency-dependent branch."],
    ["Rss","Rss","Ω",true,"Resistance in the parallel branch."]
  ];
  for(const [key,name,unit,positive,help] of semiSpecs) {
    const row=el("tr","hr-driver-semi-row"),heading=el("th"),label=el("label",null,name),inputCell=el("td");
    const input=el("input","editor-number");
    heading.scope="row";input.id=prefix+"-semi-"+key;label.htmlFor=input.id;heading.append(label);label.title=help;
    input.type="number";input.step="any";input.min="0";input.inputMode="decimal";
    input.dataset.desktopWheelStep=key==="Rss"?"1":key==="Ke"?".01":".1";input.dataset.desktopWheelFloor=String(normalAdjustmentFloor({unit,key:"driver:"+key,step:Number(input.dataset.desktopWheelStep)}));
    input.title=help+" "+(positive?"Must be greater than zero.":"Use zero or a positive number.");
    input.setAttribute("aria-label",name+" ("+unit+") semi-inductance");
    input.value=formatNumericField(extras[key],{unit,key:"driver:"+key});
    const reveal=()=>{if(finite(extras[key]))input.value=exactNumericField(extras[key]);};
    input.addEventListener("focus",()=>{if(!numericAdjustmentActive())reveal();});input.addEventListener("numeric-step-start",reveal);
    const restoreDisplay=()=>{if(finite(extras[key])&&input.checkValidity())input.value=formatNumericField(extras[key],{unit,key:"driver:"+key});};
    input.addEventListener("numeric-step-end",restoreDisplay);input.addEventListener("blur",restoreDisplay);
    const entry=el("span","hr-unit-entry hr-driver-entry"),fieldLine=el("span","hr-driver-field-line");
    entry.append(input,el("span","hr-input-unit",unit));fieldLine.append(entry);inputCell.append(fieldLine);
    row.append(heading,inputCell);semiBody.append(row);
    semiInputs.set(key,input);
    input.addEventListener("input",()=>{
      if(finite(input.valueAsNumber)&&input.valueAsNumber>=0){extras[key]=input.valueAsNumber;invalidateDriverUndo();}
      else delete extras[key];
      saveSemi();
    });
  }
  function saveSemi(){
    const extra={...(state.hornrespDriver?.extra||{}),SemiInductance:semiEnabled.checked?1:0};
    for(const [key] of semiSpecs){if(finite(extras[key]))extra[key]=extras[key];else delete extra[key];}
    if(semiEnabled.checked)extra.LossyLe=0;
    state.hornrespDriver={...(state.hornrespDriver||{}),extra};
    refresh(true);
  }
  semiEnabled.addEventListener("change",()=>{invalidateDriverUndo();semiGrid.hidden=!semiEnabled.checked;saveSemi();});
  function semiValidation() {
    if(!semiEnabled.checked){
      for(const input of semiInputs.values())input.removeAttribute("aria-invalid");
      return [];
    }
    const invalid=semiSpecs.filter(([key,, ,positive])=>{
      const input=semiInputs.get(key);
      const v=extras[key];
      const bad=input.validity.badInput||!finite(v)||v<0||(positive&&v===0);
      if(bad)input.setAttribute("aria-invalid","true");else input.removeAttribute("aria-invalid");
      return bad;
    });
    return !hasSemiInductanceParameters(extras)||invalid.length?["Enter valid semi-inductance values for "+invalid.map(x=>x[1]).join(", ")+"."]:[];
  }
  container.append(panel);
  refresh(false);
  return panel;
}

