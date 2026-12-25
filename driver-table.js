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
  Sd: ["cm²","Effective piston area; use the datasheet’s Sd, not the cone’s outer diameter."],
  Re: ["Ω","DC voice-coil resistance. This is not nominal speaker impedance (for example 4 Ω or 8 Ω)."],
  Le: ["mH","Voice-coil inductance. The other T/S values don’t determine it. Enter 0 only if ignoring inductance deliberately."],
  Mmd: ["g","Moving mass without the acoustic air load. Hornresp subtracts its half-space piston air load from Mms."],
  Cms: ["m/N","Suspension compliance. To enter 0.0004 m/N, type 0.0004 or 4e-4."],
  Bl: ["T·m","Motor force factor. May be inferred from Fs, Cms, Re and Qes."],
  Rms: ["N·s/m","Mechanical damping resistance. May be inferred from Fs, Cms and Qms."],
  Fs: ["Hz","Free-air resonance frequency. Hornresp’s conversion includes the half-space radiation added mass."],
  Qes: ["","Electrical Q at Fs. If Qms and Qts are known, Qes can be derived."],
  Qms: ["","Mechanical Q at Fs. If Qes and Qts are known, Qms can be derived."],
  Qts: ["","Total Q at Fs, from electrical and mechanical damping in parallel."],
  Vas: ["L","Equivalent air volume of the suspension. Together with Sd it determines Cms."],
  Mms: ["g","Moving mass including air load. Also determined by the combination of Cms and Fs."],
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

/** Return a deterministic, validated graph of measurements/inferences, canonical units. */
export function deriveDriver(provided = {}, nativeSpecs = []) {
  const entered = {}, inferred = {}, values = {}, errors = [], info = [];
  const specs = new Map(nativeSpecs.map(s=>[s.key,s]));
  const error = (s) => { if (!errors.includes(s)) errors.push(s); };
  for (const k of KNOWN) {
    const v = provided?.[k];
    if (v === null || v === undefined || v === "") continue;
    if (!finite(v) || (POSITIVE.has(k) ? v<=0 : v<0)) {
      error(k+" must be a "+(POSITIVE.has(k)?"positive":"nonnegative")+" finite number.");
      continue;
    }
    entered[k]=v; values[k]=v;
  }
  const add = (k,x) => {
    if (!defined(values[k]) && finite(x) && (POSITIVE.has(k) ? x>0 : x>=0)) {
      if (k==="Cms") x=preparedCms(x);
      if (["Mmd","Bl","Rms","Re"].includes(k)) x=nativeRound(x,2);
      if (POSITIVE.has(k) && x<=0) return;
      inferred[k]=x; values[k]=x;
    }
  };
  function qualityProduct(v) {
    if (v.Fs && v.Cms) return OMEGA*v.Fs*v.Cms;
    if (v.Qes && v.Re && v.Bl) return v.Re/(v.Qes*v.Bl**2);
    if (v.Qms && v.Rms) return 1/(v.Qms*v.Rms);
    return undefined;
  }
  for (let i=0;i<KNOWN.length;i++) {
    const before=Object.keys(values).length;
    let v=values;
    if(v.Vas && v.Sd) add("Cms",v.Vas/(AREA_SCALE*v.Sd**2));
    if(v.Cms && v.Sd) add("Vas",AREA_SCALE*v.Sd**2*v.Cms);
    if(v.Vas && v.Cms) add("Sd",Math.sqrt(v.Vas/(AREA_SCALE*v.Cms)));

    // First prioritize the standard resonance/compliance/mass relations.
    if(v.Fs && v.Cms) add("Mms",1000/(v.Cms*(OMEGA*v.Fs)**2));
    if(v.Fs && v.Sd && v.Mmd) add("Mms",v.Mmd+pistonAirMassGrams(v.Sd,v.Fs));
    if(v.Fs && v.Mms) add("Cms",1000/(v.Mms*(OMEGA*v.Fs)**2));
    if(v.Mms && v.Cms) add("Fs",Math.sqrt(1000/(v.Mms*v.Cms))/OMEGA);
    if(v.Fs && v.Sd && v.Mms) add("Mmd",v.Mms-pistonAirMassGrams(v.Sd,v.Fs));
    if(v.Sd && v.Cms && v.Mmd && !defined(v.Fs)) add("Fs",resonance(v.Sd,v.Cms,v.Mmd));

    if(v.Qes && v.Qms) add("Qts",v.Qes*v.Qms/(v.Qes+v.Qms));
    if(v.Qts && v.Qes && v.Qes>v.Qts) add("Qms",v.Qts*v.Qes/(v.Qes-v.Qts));
    if(v.Qts && v.Qms && v.Qms>v.Qts) add("Qes",v.Qts*v.Qms/(v.Qms-v.Qts));
    if(v.Rms===0) {
      if(v.Qes) add("Qts",v.Qes);
      if(v.Qts) add("Qes",v.Qts);
    }
    const mc=qualityProduct(v);
    if(mc) {
      if(v.Fs) { add("Cms",mc/(OMEGA*v.Fs)); add("Mms",1000/(mc*OMEGA*v.Fs)); }
      if(v.Cms) add("Fs",mc/(OMEGA*v.Cms));
      if(v.Mms) { add("Fs",1000/(mc*v.Mms*OMEGA)); add("Cms",mc**2*v.Mms/1000); }
      if(v.Re && v.Bl) add("Qes",v.Re/(mc*v.Bl**2));
      if(v.Re && v.Qes) add("Bl",Math.sqrt(v.Re/(mc*v.Qes)));
      if(v.Bl && v.Qes) add("Re",v.Bl**2*mc*v.Qes);
      if(v.Rms) add("Qms",1/(mc*v.Rms));
      if(v.Qms) add("Rms",1/(mc*v.Qms));
    }
    if (Object.keys(values).length===before) break;
  }
  let v=values;
  function check(k,expected,label) {
    if (defined(v[k]) && finite(expected) && disagree(k,v[k],expected)) error(label);
  }
  if(v.Cms && v.Sd && v.Vas) check("Vas",AREA_SCALE*v.Sd**2*v.Cms,"Vas, Sd and Cms disagree.");
  if(v.Fs && v.Cms && v.Mms) check("Mms",1000/(v.Cms*(OMEGA*v.Fs)**2),"Fs, Cms and Mms disagree.");
  if(v.Sd && v.Fs && v.Mms) {
    const target=v.Mms-pistonAirMassGrams(v.Sd,v.Fs);
    if(target<=0) error("Mms is too small for the calculated piston air load. Check Mms, Sd and Fs.");
    else if(v.Mmd) check("Mmd",target,"Mms and Mmd disagree after accounting for the piston air load.");
  }
  if(v.Qes && v.Qms && v.Qts) check("Qts",v.Qes*v.Qms/(v.Qes+v.Qms),"Qes, Qms and Qts disagree.");
  if(v.Qts && v.Qes && !v.Qms && v.Rms!==0 && v.Qts>=v.Qes) {
    if(disagree("Qts",v.Qts,v.Qes)) error("Qts must be smaller than Qes when mechanical resistance is positive.");
    else info.push("Qts and Qes are too close at the entered precision to infer Qms. Enter Qms directly or more precise Q values.");
  }
  if(v.Qts && v.Qms && !v.Qes && v.Qts>=v.Qms) {
    if(disagree("Qts",v.Qts,v.Qms)) error("Qts must be smaller than Qms.");
    else info.push("Qts and Qms are too close at the entered precision to infer Qes. Enter Qes directly or more precise Q values.");
  }
  if(v.Rms===0) {
    if(v.Qms) error("Zero Rms has no finite Qms. Clear Qms or enter nonzero Rms.");
    else info.push("Qms is unlimited at zero Rms; the limiting Qts equals Qes.");
  }
  if(v.Fs && v.Cms) {
    const mc=OMEGA*v.Fs*v.Cms;
    if(v.Re && v.Bl) check("Qes",v.Re/(mc*v.Bl**2),"Electrical Q conflicts with Fs, Cms, Re and Bl.");
    if(v.Rms) check("Qms",1/(mc*v.Rms),"Mechanical Q conflicts with Fs, Cms and Rms.");
  }
  if(v.Bl && v.Re && v.Qes && v.Rms && v.Qms && !(v.Fs&&v.Cms)) {
    const lhs=v.Re/(v.Bl**2*v.Qes),rhs=1/(v.Rms*v.Qms);
    if(Math.abs(lhs-rhs)>.025*Math.max(lhs,rhs)) error("Electrical and mechanical damping imply different Fs × Cms.");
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
  return {entered,inferred,values:native,missing,errors,info};
}

function display(v,scale=1,unit="") {
  if (!finite(v)) return "";
  const value=v*scale;
  // Preserve a useful nonzero reading when the selected display unit is large.
  if (["in²","ft³"].includes(unit)&&Math.abs(value)>=.1) return value.toFixed(1);
  return String(Number(value.toPrecision(8)));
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
  select.title=title||"Convert the display and editing units without changing the driver calculation.";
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
.hr-driver-note { margin: .15rem 0 .45rem; font-size: .86rem; }
.hr-driver-grid { width:100%; border-collapse:collapse; table-layout:fixed;font-size:.875rem; }
.hr-driver-grid th,.hr-driver-grid td { padding:.12rem .2rem; text-align:left; vertical-align:middle; line-height:1.2; }
.hr-driver-grid thead th { border-bottom:1px solid var(--border,#aab3bf); }
.hr-driver-grid .hr-driver-section th { padding-top:.36rem; color: inherit; font-weight:600; }
.hr-driver-grid .hr-driver-value { color:inherit; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; }
.hr-driver-grid .hr-driver-inferred { color:var(--muted,#41576b); }
.hr-driver-grid .hr-driver-missing { color:var(--muted,#41576b); }
.hr-driver-grid label { cursor:help; }
.hr-driver-grid input { min-width:0; width:100%; box-sizing:border-box; padding:.125rem .2rem; font-size:.875rem; font-variant-numeric:tabular-nums; }
.hr-driver-line { margin:.45rem .1rem; font-size:.86rem; overflow-wrap:anywhere; }
.hr-driver-line.hr-driver-error { color:var(--error,#9c1c26); }
.hr-driver-actions { display:flex; flex-wrap:wrap; align-items:center; gap:.3rem .65rem; margin-bottom:.25rem; }

.hr-driver-tip { position:absolute; width:1px; height:1px; clip-path:inset(50%); overflow:hidden; white-space:nowrap; }
`;
  document.head.append(style);
}

/**
 * Edits are all number boxes. The Resolved column reports measured/inferred data
 * without writing inferred values into an empty (editable) measurement box.
 */
export function renderDriverTable({container,state,template,units="metric",onUnitChange=null,changed=()=>{},setStatus=()=>{}}) {
  if (!container || !state || !template) throw new TypeError("Driver table needs a container, design state and template.");
  ensureDriverStyle();
  const nativeSpecs=(template.params||[]).filter(s=>DRIVER_KEYS.includes(s.key));
  state.values ||= {};
  let source=state.driverInputs?.provided;
  if (!source || Array.isArray(source) || typeof source!=="object") {
    source=Object.fromEntries(DRIVER_KEYS.filter(k=>own(state.values,k)).map(k=>[k,state.values[k]]));
  } else source=Object.fromEntries(KNOWN.filter(k=>own(source,k)).map(k=>[k,source[k]]));
  const prefix="hr-driver-"+idInc(), malformed=new Set(), rows={};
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
  const desc=el("p","hr-driver-note","Leave unknown inputs blank. The resolved column shows values inferred from the measurements you enter.");
  panel.append(title,desc);
  const clear=el("button","hr-driver-clear","Clear driver inputs");
  clear.type="button";
  clear.title="Clear the entered driver measurements, leaving geometry and drive settings unchanged.";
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
      ". Changing frequency labels the measured value; it does not convert measurements between frequencies.";
  };
  setLeSelect();
  leReference.addEventListener("change",()=>{
    const [label,freq]=leReference.value.split("|");
    if(malformed.has("Le")||rows.Le?.input.validity?.badInput){setLeSelect();rows.Le?.input.focus();return;}
    const previous=unitFor("mH","Le")[1],nextFrequency=Number(freq)||null;
    if(!unitOptions("mH").some(o=>o.label===label)){setLeSelect();return;}
    const frequencyChanged=nextFrequency!==leFrequencyHz;
    leFrequencyHz=nextFrequency;
    selectedUnits.set("Le",label);
    applyInputUnits("Le");setLeSelect();
    if(frequencyChanged)refresh(true);
    else if(resolved)paintResolved(resolved);
    if(label!==previous)publishUnit("mH","Le",label);
  });
  actions.append(clear);
  panel.append(actions);
  const tableGroup=el("div","hr-driver-table-columns");
  panel.append(tableGroup);
  function makeTable(title){
    const table=el("table","hr-driver-grid");
    table.setAttribute("aria-label",title);
    const columns=el("colgroup");
    for(const size of ["18%","54%","28%"]) {const c=el("col");c.style.width=size;columns.append(c);}
    const thead=el("thead"), header=el("tr");
    for(const label of ["Field","Entered","Resolved"]){const th=el("th",null,label);th.scope="col";header.append(th);}
    thead.append(header);table.append(columns,thead);
    const tbody=el("tbody");table.append(tbody);tableGroup.append(table);
    return tbody;
  }
  let tbody=makeTable("Hornresp EM parameters");
  const status=el("p","hr-driver-line");
  status.id=prefix+"-status";
  status.setAttribute("aria-live","polite");
  panel.append(status);
  function addRows(keys,section) {
    const spacer=el("tr","hr-driver-section");
    const title=el("th",null,section); title.colSpan=3;
    spacer.append(title); tbody.append(spacer);
    for(const k of keys) {
      const spec=nativeSpecs.find(p=>p.key===k);
      const row=el("tr"), heading=el("th"); heading.scope="row";
      const label=el("label",null,k), input=el("input","editor-number"), hint=el("span","hr-driver-tip");
      label.htmlFor=prefix+"-"+k;
      input.id=label.htmlFor; input.type="number"; input.step="any";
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
          const label=unitSelect.value, previous=unitFor(nativeUnit,k)[1];
          if(malformed.has(k)||input.validity?.badInput){unitSelect.value=previous;input.focus();return;}
          if(!choices.some(o=>o.label===label)){unitSelect.value=previous;return;}
          selectedUnits.set(k,label);applyInputUnits(k);
          if(resolved)paintResolved(resolved);
          if(label!==previous)publishUnit(nativeUnit,k,label);
        });
      }
      entry.append(input,unitSelect??unitSuffix);
      inputCell.append(entry);
      const derivedCell=el("td","hr-driver-value");
      row.append(heading,inputCell,derivedCell); tbody.append(row);
      rows[k]={input,derivedCell,label,hint,spec,unitSuffix,unitSelect};
      applyInputUnits(k);
      input.addEventListener("input",()=>{
        const raw=input.value;
        const canonical=k==="Cms"?cmsToCanonical(raw,cmsUnit):input.valueAsNumber/rows[k].factor;
        const bad=input.validity?.badInput || (raw!=="" && !Number.isFinite(canonical));
        if (bad) malformed.add(k); else malformed.delete(k);
        if (!bad) {
          if(raw==="") delete source[k];
          else source[k]=canonical;
        }
        refresh(true);
      });
      if(k!=="Cms")input.addEventListener("blur",()=>{
        if(!malformed.has(k)) input.value=display(source[k],rows[k].factor,rows[k].unit);
      });
      if(k==="Cms") input.addEventListener("blur",()=>{
        if(input.validity?.badInput) malformed.add(k);
        else if(input.value==="" && !own(source,k)) malformed.delete(k);
        if(resolved) paintResolved({...resolved,errors:[...resolved.errors]});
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
    delete input.dataset.desktopWheelFineMinimum;
    const example=k==="Cms"?" Example: "+cmsFromCanonical(.0004,cmsUnit)+" "+cmsUnit+" = 0.0004 m/N."
      : k==="Le"?" The frequency selector records the datasheet reference; it does not convert the value.":"";
    const tip=(k==="Cms"?"Suspension compliance.":META[k][1])+(unit?" Units: "+unit+".":"")+example;
    label.textContent=k;
    label.title=tip; input.title=tip; hint.textContent=tip;
    if(spec && finite(spec.min)) input.min=k==="Cms"?cmsFromCanonical(spec.min,cmsUnit):String(spec.min*factor);
    if(spec && finite(spec.max)) input.max=k==="Cms"?cmsFromCanonical(spec.max,cmsUnit):String(spec.max*factor);
    input.value=k==="Cms"?cmsFromCanonical(source[k],cmsUnit):display(source[k],factor,unit);
  }
  addRows(DRIVER_KEYS,"Hornresp E-M");
  tbody=makeTable("Datasheet T/S and optional dimensions");
  addRows(COMMON,"Datasheet T/S");
  // The stock driver extra already contains Xmax for imported/bundled presets.
  // Use that field so editing, copying, saving and exporting retain the value.
  const xmaxRow=el("tr"),xmaxHeading=el("th"),xmaxField=el("td"),xmaxResolved=el("td","hr-driver-value");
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
  xmaxInput.title=xmaxLabel.title="One-way linear peak excursion, from the driver datasheet. Optional; not peak-to-peak or an inferred T/S parameter.";
  const xmaxDisplay=()=>display(driverXmax(state),...unitFor("mm","Xmax"));
  const paintXmax=()=>{xmaxResolved.textContent=xmaxDisplay()||"Unknown";};
  const syncXmax=()=>{
    xmaxInput.value=xmaxDisplay();
    xmaxInput.dataset.desktopWheelStep=String(.1*unitFor("mm","Xmax")[0]);
    xmaxInput.title=xmaxLabel.title+" Display unit: "+unitFor("mm","Xmax")[1]+".";
    paintXmax();
  };
  xmaxHeading.append(xmaxLabel);
  xmaxEntry.append(xmaxInput,optionalUnitControl("mm","Xmax",xmaxInput,syncXmax));
  xmaxField.append(xmaxEntry);
  xmaxRow.append(xmaxHeading,xmaxField,xmaxResolved);tbody.append(xmaxRow);
  syncXmax();
  xmaxInput.addEventListener("input",()=>{
    if(xmaxInput.validity.badInput)return;
    if(xmaxInput.value===""){setDriverXmax(state,null);xmaxInput.setCustomValidity("");}
    else if(xmaxInput.valueAsNumber>0&&Number.isFinite(xmaxInput.valueAsNumber)){setDriverXmax(state,xmaxInput.valueAsNumber/unitFor("mm","Xmax")[0]);xmaxInput.setCustomValidity("");}
    else{xmaxInput.setCustomValidity("Enter a positive value or clear the field.");return;}
    paintXmax();changed();
  });
  xmaxInput.addEventListener("blur",()=>{
    if(!xmaxInput.checkValidity()){xmaxInput.setCustomValidity("");syncXmax();}
  });
  const xmechRow=el("tr"),xmechHeading=el("th"),xmechField=el("td"),xmechResolved=el("td","hr-driver-value");
  xmechHeading.scope="row";
  const xmechLabel=el("label",null,"Xmech"),xmechInput=el("input","editor-number"),xmechEntry=el("span","hr-unit-entry hr-driver-entry");
  xmechInput.id=prefix+"-Xmech";xmechLabel.htmlFor=xmechInput.id;
  xmechInput.type="number";xmechInput.step="any";xmechInput.min="0";
  xmechLabel.title="Optional one-way mechanical travel limit, not Xmax. Enter the manufacturer's measured value; do not infer it. Reference line only, not a drive limiter. Saved in Extended projects and local presets, not native Hornresp TXT.";
  const xmechDisplay=()=>display(driverXmech(state),...unitFor("mm","Xmech"));
  const paintXmech=()=>{xmechResolved.textContent=xmechDisplay()||"Unknown";};
  const syncXmech=()=>{
    xmechInput.value=xmechDisplay();
    xmechInput.dataset.desktopWheelStep=String(.1*unitFor("mm","Xmech")[0]);
    xmechInput.title=xmechLabel.title+" Display unit: "+unitFor("mm","Xmech")[1]+".";
    paintXmech();
  };
  xmechHeading.append(xmechLabel);
  xmechEntry.append(xmechInput,optionalUnitControl("mm","Xmech",xmechInput,syncXmech));
  xmechField.append(xmechEntry);
  xmechRow.append(xmechHeading,xmechField,xmechResolved);tbody.append(xmechRow);syncXmech();
  xmechInput.addEventListener("input",()=>{
    if(xmechInput.validity.badInput)return;
    if(xmechInput.value==="")setDriverXmech(state,null);
    else if(xmechInput.valueAsNumber>0&&Number.isFinite(xmechInput.valueAsNumber))setDriverXmech(state,xmechInput.valueAsNumber/unitFor("mm","Xmech")[0]);
    else{xmechInput.setCustomValidity("Enter a positive value or clear the field.");return;}
    xmechInput.setCustomValidity("");paintXmech();changed();
  });
  xmechInput.addEventListener("blur",()=>{if(!xmechInput.checkValidity()){xmechInput.setCustomValidity("");syncXmech();}});
  const pmaxRow=el("tr"),pmaxHeading=el("th"),pmaxField=el("td"),pmaxResolved=el("td","hr-driver-value");
  pmaxHeading.scope="row";
  const pmaxLabel=el("label",null,"Pmax"),pmaxInput=el("input","editor-number"),pmaxEntry=el("span","hr-unit-entry hr-driver-entry");
  pmaxInput.id=prefix+"-Pmax";pmaxLabel.htmlFor=pmaxInput.id;
  pmaxInput.type="number";pmaxInput.step="any";pmaxInput.min="0";pmaxInput.dataset.desktopWheelStep="1";
  pmaxInput.title=pmaxLabel.title="Rated thermal electrical input power (W) per physical driver. Optional; used for the linear maximum SPL estimate, not a thermal compression model.";
  const paintPmax=()=>{pmaxResolved.textContent=display(driverPmax(state),1,"W")||"Unknown";};
  const syncPmax=()=>{pmaxInput.value=display(driverPmax(state),1,"W");paintPmax();};
  pmaxHeading.append(pmaxLabel);pmaxEntry.append(pmaxInput,el("span","hr-input-unit","W"));pmaxField.append(pmaxEntry);
  pmaxRow.append(pmaxHeading,pmaxField,pmaxResolved);tbody.append(pmaxRow);syncPmax();
  pmaxInput.addEventListener("input",()=>{
    if(pmaxInput.validity.badInput)return;
    if(pmaxInput.value==="")setDriverPmax(state,null);
    else if(pmaxInput.valueAsNumber>0&&Number.isFinite(pmaxInput.valueAsNumber))setDriverPmax(state,pmaxInput.valueAsNumber);
    else{pmaxInput.setCustomValidity("Enter a positive wattage or clear the field.");return;}
    pmaxInput.setCustomValidity("");paintPmax();changed();
  });
  pmaxInput.addEventListener("blur",()=>{if(!pmaxInput.checkValidity()){pmaxInput.setCustomValidity("");syncPmax();}});
  const dimInputs={};
  for(const [key,label,tip] of [
    ["diameter","Driver diameter","Nominal outside frame diameter, not Sd. Used only for the size model; leave blank to estimate from Sd."],
    ["depth","Mounting depth","Distance behind the mounting flange to the back of the motor. Cabinet preview only; not a solver input. Leave blank for an estimate."]
  ]){
    const row=el("tr"),heading=el("th"),field=el("td"),resolvedCell=el("td","hr-driver-value");
    heading.scope="row";
    const title=el("label",null,label),input=el("input","editor-number"),entry=el("span","hr-unit-entry hr-driver-entry");
    input.id=prefix+"-dimension-"+key;title.htmlFor=input.id;
    input.type="number";input.step="any";input.min="0";input.title=title.title=tip;
    const dimDisplay=()=>display(driverDimensions(state)[key],...unitFor("cm",key));
    const paint=()=>{resolvedCell.textContent=dimDisplay()||"Auto";};
    const sync=()=>{
      input.value=dimDisplay();
      input.dataset.desktopWheelStep=String(.1*unitFor("cm",key)[0]);
      input.title=tip+" Display unit: "+unitFor("cm",key)[1]+".";
      paint();
    };
    heading.append(title);entry.append(input,optionalUnitControl("cm",key,input,sync));field.append(entry);
    row.append(heading,field,resolvedCell);tbody.append(row);
    sync();
    input.addEventListener("input",()=>{
      if(input.validity.badInput)return;
      if(input.value==="")setDriverDimension(state,key,null);
      else if(input.valueAsNumber>0&&Number.isFinite(input.valueAsNumber))setDriverDimension(state,key,input.valueAsNumber/unitFor("cm",key)[0]);
      else{input.setCustomValidity("Enter a positive dimension or clear the field.");return;}
      input.setCustomValidity("");paint();changed();
    });
    input.addEventListener("blur",()=>{if(!input.checkValidity()){input.setCustomValidity("");sync();}});
    dimInputs[key]={input,paint};
  }
  function applyCmsUnit(unit) {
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
    for(const key of malformed) errors.push("Finish entering "+key+".");
    for(const k of KNOWN) {
      const {input,derivedCell,factor,unit}=rows[k];
      const bad=malformed.has(k) || (own(source,k) && !own(derived.entered,k)) ||
        derived.errors.some(x=>x.includes(k+" is outside the solver range"));
      if(bad) input.setAttribute("aria-invalid","true"); else input.removeAttribute("aria-invalid");
      let cls="hr-driver-value";
      if(own(derived.inferred,k)) {
        cls+=" hr-driver-inferred";
        const raw=derived.inferred[k];
        const shown=renderDisplayValue(k,raw,derived);
        const value=k==="Cms"?cmsFromCanonical(shown,cmsUnit):display(shown,factor,unit);
        derivedCell.textContent=value+" · inferred";
        derivedCell.title="Inferred from entered measurements: "+(k==="Cms"?cmsFromCanonical(raw,cmsUnit):display(raw,factor))+(unit ? " "+unit : "")+".";
      } else if(own(derived.entered,k)) {
        derivedCell.textContent=k==="Cms"?cmsFromCanonical(derived.entered[k],cmsUnit):display(derived.entered[k],factor,unit);
        derivedCell.title="Entered measurement"+(unit ? " ("+unit+")" : "")+".";
      } else if(k==="Qms" && source.Rms===0) {
        derivedCell.textContent="Unlimited";
        derivedCell.title="Zero mechanical resistance gives no finite Qms.";
      } else {
        cls+=" hr-driver-missing"; derivedCell.textContent="Unknown";
        derivedCell.title="Enter this quantity, or other independent measurements that determine it.";
      }
      derivedCell.className=cls;
    }
    status.className="hr-driver-line"+(errors.length ? " hr-driver-error" : "");
    const shownErrors=errors.map(error=>{
      const match=error.match(/^(\w+) is outside the solver range/),row=match&&rows[match[1]];
      if(!row?.spec)return error;
      const show=match[1]==="Cms"?v=>cmsFromCanonical(v,cmsUnit):v=>display(v,row.factor,row.unit);
      return match[1]+" is outside the solver range ("+show(row.spec.min)+" to "+show(row.spec.max)+" "+row.unit+").";
    });
    if(shownErrors.length) status.textContent=shownErrors.join(" ");
    else if(derived.missing.length) status.textContent="Still needed: "+derived.missing.join(", ")+". "+derived.info.join(" ");
    else status.textContent=derived.info.at(0) || "Driver is ready to calculate.";
  }
  function refresh(notify) {
    const derived=deriveDriver(source,nativeSpecs);
    derived.errors.push(...semiValidation());
    for(const k of DRIVER_KEYS) {
      if(own(derived.values,k)) state.values[k]=derived.values[k];
      else delete state.values[k];
    }
    resolved=derived;
    state.driverInputs={provided:{...source},inferred:{...derived.inferred},missing:[...derived.missing],
      ...(leFrequencyHz?{leFrequencyHz}:{}),errors:[...derived.errors,...[...malformed].map(key=>"Finish entering "+key+".")]};
    paintResolved(derived);
    if(notify) changed();
    return derived;
  }
  clear.addEventListener("click",()=>{
    source={}; malformed.clear(); leFrequencyHz=null; setLeSelect();
    setDriverXmax(state,null);xmaxInput.value="";xmaxInput.setCustomValidity("");paintXmax();
    setDriverXmech(state,null);xmechInput.value="";xmechInput.setCustomValidity("");paintXmech();
    setDriverPmax(state,null);pmaxInput.value="";pmaxInput.setCustomValidity("");paintPmax();
    for(const [key,{input,paint}] of Object.entries(dimInputs)){setDriverDimension(state,key,null);input.value="";input.setCustomValidity("");paint();}
    for(const [key,input] of semiInputs){delete extras[key]; input.value=""; if(state.hornrespDriver?.extra)delete state.hornrespDriver.extra[key];}
    if(state.hornrespDriver?.extra)state.hornrespDriver.extra.SemiInductance=0;
    semiEnabled.checked=false;semiGrid.hidden=true;
    for(const row of Object.values(rows)) row.input.value="";
    refresh(true); rows.Sd.input.focus();
  });
  // Store the five Hornresp file measurements with the driver; basic Le is independent.
  const semi=el("details","hr-driver-semi");
  const summary=el("summary",null,"Semi-inductance");
  const semiLabel=el("label",null,"Use semi-inductance ");
  const semiEnabled=el("input");semiEnabled.type="checkbox";semiLabel.prepend(semiEnabled);
  const semiNote=el("p","hr-driver-note","Enter the five advanced parameters from Hornresp. This circuit replaces the simple Re/Le voice-coil model when enabled.");
  const semiGrid=el("div","hr-driver-semi-grid");
  const extras={...(state.hornrespDriver?.extra||{})}, semiInputs=new Map();
  semiEnabled.checked=extras.SemiInductance===1;
  semi.open=semiEnabled.checked;
  semiGrid.hidden=!semiEnabled.checked;
  semi.append(summary,semiLabel,semiNote,semiGrid);
  panel.insertBefore(semi,status);
  const semiSpecs=[
    ["rePrime","Re′","Ω",false,"Series resistance of the advanced voice-coil circuit."],
    ["Leb","Leb","mH",false,"Series inductance of the advanced voice-coil circuit."],
    ["semiLe","Le","mH",true,"Inductance in the parallel branch. This is not the basic Le above."],
    ["Ke","Ke","Ω·s½",true,"Semi-inductance coefficient in the frequency-dependent branch."],
    ["Rss","Rss","Ω",true,"Resistance in the parallel branch."]
  ];
  for(const [key,name,unit,positive,help] of semiSpecs) {
    const row=el("label","hr-driver-semi-row",name);
    const field=el("span","hr-unit-entry");
    const input=el("input","editor-number");
    input.type="number";input.step="any";input.min="0";input.inputMode="decimal";
    input.title=help+" "+(positive?"Must be greater than zero.":"Use zero or a positive number.");
    input.setAttribute("aria-label",name+" ("+unit+") semi-inductance");
    input.value=finite(extras[key])?String(extras[key]):"";
    field.append(input,el("span","hr-input-unit",unit));row.append(field);semiGrid.append(row);
    semiInputs.set(key,input);
    input.addEventListener("input",()=>{
      if(finite(input.valueAsNumber)&&input.valueAsNumber>=0)extras[key]=input.valueAsNumber;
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
  semiEnabled.addEventListener("change",()=>{semiGrid.hidden=!semiEnabled.checked;saveSemi();});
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

