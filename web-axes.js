const {GRAPH_STANDARD}=await import(new URL("./graph-standard.js"+new URL(import.meta.url).search,import.meta.url));
const {graphAxisRanges}=await import(new URL("./graph-catalog.js"+new URL(import.meta.url).search,import.meta.url));
/**
 * Settings › Graph Axes — only the confirmed pair values leave this dialog.
 * Values are in the displayed graph's actual units; null/null means automatic.
 */
export const GRAPH_AXES_LIMITS=Object.freeze({min:1,max:40000});
export const DEFAULT_FREQUENCY_BAND=Object.freeze({min:GRAPH_STANDARD.plot.defaultMinHz,max:GRAPH_STANDARD.plot.defaultMaxHz});
export function mainGraphFrequencyLimits(sub10=false){return {min:sub10?1:10,max:40000,halfHzBelowTen:!!sub10};}
export function normalizeMainGraphBand(value,sub10=false){
 const limits=mainGraphFrequencyLimits(sub10);
 const snap=n=>Math.min(limits.max,Math.max(limits.min,sub10&&n<10?Math.round(n*2)/2:n));
 if(!Number.isFinite(value?.min)||!Number.isFinite(value?.max))return {...DEFAULT_FREQUENCY_BAND};
 const min=snap(value.min),max=snap(value.max);
 return min<max?{min,max}:{...DEFAULT_FREQUENCY_BAND};
}

const RANGES=Object.freeze([
  {keys:["frequency"],label:"Frequency (Hz)",name:"Frequency",unit:"Hz",frequency:true},
  ...graphAxisRanges()
]);
const sides=["min","max"];
const clean = value => typeof value==="number" && Number.isFinite(value) ? value : null;
/** Axis editor text follows the plot's 2-significant-figure convention,
 * without thousands separators because the field is a numeric input. */
export function axisBoundDisplay(value){
  if(!Number.isFinite(value))return "";
  if(value===0)return "0";
  if(Math.abs(value)<1e-4||Math.abs(value)>=1e6)return value.toExponential(1);
  return value.toLocaleString("en-GB",{minimumSignificantDigits:2,maximumSignificantDigits:2,useGrouping:false});
}
export function createAxisBoundDraft(stored){
  let raw=clean(stored);
  return {
    read:()=>raw,
    display:()=>raw==null||raw===""?"":axisBoundDisplay(Number(raw)),
    edit:(value,badInput=false)=>{raw=badInput?Number.NaN:value;},
    reset:()=>{raw=null;}
  };
}
function put(out,keys,value){
  let base=out;
  for(const key of keys.slice(0,-1))base=base[key] ||= {};
  base[keys.at(-1)]=value;
}
const at=(obj,keys)=>keys.reduce((val,key)=>val?.[key],obj);

export function autoGraphAxes(){
  const axes={};
  for(const r of RANGES)put(axes,r.keys,r.frequency?{...DEFAULT_FREQUENCY_BAND}:{min:null,max:null});
  return axes;
}

export function rangesForGraph(panel,unit) {
  if (!panel) return RANGES;
  const matches=RANGES.filter(r=>r.keys[1]===panel);
  if(panel==="driver-power")return [RANGES[0],...matches];
  const row=matches.find(r=>r.unit===unit)??matches[0];
  return row?[RANGES[0],row]:RANGES;
}

// Opt-in exact grid for measured Studio axes: never display or commit
// rounded values outside the available frequency domain.
export function snapMeasuredAxisFrequency(value,side,halfHzBelowTen=false){
  if(!Number.isFinite(value))return value;
  const step=halfHzBelowTen&&value<10?.5:1,scaled=value/step;
  return (side==='min'?Math.ceil(scaled-1e-9):Math.floor(scaled+1e-9))*step;
}
export function readGraphAxisRanges(read,frequencyLimits=GRAPH_AXES_LIMITS,rows=RANGES,base={},frequencyDefault=DEFAULT_FREQUENCY_BAND){
  const axes=structuredClone(base);
  for(const r of rows)put(axes,r.keys,r.frequency?{...frequencyDefault}:{min:null,max:null});
  const errors=[];
  const parse=(s)=>{
    if(s==null || (typeof s==="string" && !s.trim()))return null;
    const v=typeof s==="string" ? Number(s) : s;
    return typeof v==="number" ? v : Number.NaN;
  };
  for(const row of rows){
    const a=read(row.keys,"min"),b=read(row.keys,"max");
    let min=parse(a), max=parse(b);
    if(row.frequency&&frequencyLimits?.measuredGrid){if(Number.isFinite(min))min=snapMeasuredAxisFrequency(min,'min',frequencyLimits.halfHzBelowTen);if(Number.isFinite(max))max=snapMeasuredAxisFrequency(max,'max',frequencyLimits.halfHzBelowTen);}
    else if(row.frequency&&frequencyLimits?.halfHzBelowTen){if(Number.isFinite(min)&&min<10)min=Math.round(min*2)/2;if(Number.isFinite(max)&&max<10)max=Math.round(max*2)/2;}
    const invalid=(message,side="min")=>errors.push({keys:row.keys,side,message});
    if(min!=null&&!Number.isFinite(min)){invalid("Enter a valid "+row.label+" minimum.");continue;}
    if(max!=null&&!Number.isFinite(max)){invalid("Enter a valid "+row.label+" maximum.","max");continue;}
    if(min==null && max==null)continue;
    if(min==null || max==null){
      invalid("For "+row.label+", enter both limits or leave both blank.",min==null?"min":"max");
      continue;
    }
    if(row.frequency){
      const lo=frequencyLimits?.min ?? GRAPH_AXES_LIMITS.min;
      const hi=frequencyLimits?.max ?? GRAPH_AXES_LIMITS.max;
      if(min<=0 || min<lo || min>hi || max<=0 || max<lo || max>hi){
        invalid("Frequency limits must be between "+lo+" and "+hi+" Hz.",min<=0||min<lo||min>hi?"min":"max");
        continue;
      }
    } else if(!row.signed && (min<0 || max<0)){
      invalid(row.label+" limits cannot be negative.",min<0?"min":"max");
      continue;
    }
    if(Number.isFinite(row.min)){min=Math.max(row.min,min);max=Math.max(row.min,max);}
    if(Number.isFinite(row.max)){min=Math.min(row.max,min);max=Math.min(row.max,max);}
    if(min>=max){
      invalid(row.label+" maximum must be greater than the minimum.","max");
      continue;
    }
    put(axes,row.keys,{min,max});
  }
  return {axes,errors};
}

const el=(doc,tag,className,body)=>{
  const n=doc.createElement(tag);
  if(className)n.className=className;
  if(body!=null)n.textContent=body;
  return n;
};
let serial=0;

/**
 * Open the browser's modal Settings › Graph Axes editor. The callback can be
 * synchronous or async. Throw from applyAxes to keep the draft open with feedback.
 */
export function showGraphAxes({
  getAxes=autoGraphAxes,
  applyAxes,
  setStatus=()=>{},
  frequencyLimits=GRAPH_AXES_LIMITS,
  panel,unit,returnFocus,axisOnly=null,rowsOverride=null,frequencyDefault=DEFAULT_FREQUENCY_BAND,allowParentDialog=false,description=null,titleOverride=null,
  document:doc=globalThis.document
}={}){
  if(typeof applyAxes!=="function")throw new TypeError("Graph Axes requires an apply handler.");
  if(!doc?.body)throw new Error("The graph settings aren't available yet.");
  const existing=doc.querySelector("dialog[open].hr-axis-dialog");
  if(existing){existing.querySelector("input")?.focus();return existing;}
  if(!allowParentDialog&&doc.querySelector("dialog[open]"))throw new Error("Finish or close the current dialog before changing the graph axes.");
  const previous=returnFocus||doc.activeElement;
  const initial=getAxes()||autoGraphAxes();
  const allRows=rowsOverride??rangesForGraph(panel,unit);
  const rows=axisOnly==='x'?allRows.filter(r=>r.frequency):axisOnly==='vertical'?allRows.filter(r=>!r.frequency):axisOnly==='y'?allRows.filter(r=>!r.frequency&&(allRows.length<=2||r.unit===unit||r.unit==='deg'&&unit==='°')):allRows;
  if(!rows.length)throw new Error('No matching axis is available.');
  const scope=rows===RANGES?null:rows.length===1?rows[0]:rows[1];
  const prefix="hr-axis-"+(++serial);
  const dialog=el(doc,"dialog","hr-axis-dialog");
  const form=el(doc,"form","hr-axis-form");
  form.noValidate=true;
  dialog.append(form);
  const title=el(doc,"h2","hr-axis-title",titleOverride??(scope?scope.label+(rows.length===1?" axis":" axes"):"Graph axes"));
  title.id=prefix+"-title";
  form.append(title);
  dialog.setAttribute("aria-labelledby",title.id);
  const intro=el(doc,"p","hr-axis-description",
    description??"The frequency range is shared by all graphs. Leave both frequency limits blank for 10 Hz–2 kHz, or both vertical limits blank for Auto.");
  intro.id=prefix+"-intro";
  const autoNote=el(doc,"p","hr-axis-auto-explainer",
    "Auto SPL starts at 50 dB, with the top 10 dB above the average of the loudest 10% of in-band SPL points. All auto Y axes expand to include peaks and dips of visible curves.");
  autoNote.id=prefix+"-spl";
  const hasSPL=rows.some(r=>r.isSPL);
  dialog.setAttribute("aria-describedby",hasSPL?intro.id+" "+autoNote.id:intro.id);
  form.append(intro);
  if(hasSPL)form.append(autoNote);
  const table=el(doc,"div","hr-axis-grid");
  const top=el(doc,"div","hr-axis-row hr-axis-head");
  for(const h of ["Axis","Minimum","Maximum"])top.append(el(doc,"span","",h));
  top.setAttribute("aria-hidden","true");
  table.append(top);
  const inputs=new Map();
  const drafts=new WeakMap();
  function idFor(keys){return keys.join("|");}
  for(const [i,row] of rows.entries()){
    const line=el(doc,"div","hr-axis-row");
    line.setAttribute("role","group");line.setAttribute("aria-label",row.label);
    line.append(el(doc,"span","hr-axis-row-name",row.label.replace(/ \([^()]+\)$/,"")));
    const pair={};
    const initialPair=at(initial,row.keys);
    for(const side of sides){
      const label=el(doc,"label","hr-axis-field");
      const id=prefix+"-"+i+"-"+side;
      const labelName=el(doc,"span","hr-axis-sr",row.label+" "+(side==="min"?"minimum":"maximum"));
      label.htmlFor=id;
      const input=el(doc,"input","hr-axis-bound");
      input.id=id;input.type="number";input.step="any";input.inputMode="decimal";
      input.placeholder=row.frequency?String(frequencyDefault[side]):"Auto";input.autocomplete="off";
      input.title=row.frequency?"Leave both frequency fields blank to reset the display range.":"Leave both "+row.label+" fields blank to use Auto.";
      input.setAttribute("aria-describedby",row.isSPL?intro.id+" "+autoNote.id:intro.id);
      if(row.frequency){
        input.dataset.desktopWheelPolicy='frequency';
        if(frequencyLimits?.measuredGrid)input.dataset.desktopWheelGrid=frequencyLimits.halfHzBelowTen?'hz-half':'hz-int';
        else if(frequencyLimits?.halfHzBelowTen)input.dataset.desktopWheelGrid='hz-half-only';
        input.min=String(frequencyLimits?.min ?? GRAPH_AXES_LIMITS.min);
        input.max=String(frequencyLimits?.max ?? GRAPH_AXES_LIMITS.max);
      } else if(!row.signed)input.min="0";
      if(!row.frequency&&row.unit==="dB")input.dataset.desktopWheelPolicy="db";
      if(Number.isFinite(row.min))input.min=String(row.min);if(Number.isFinite(row.max))input.max=String(row.max);
      const draft=createAxisBoundDraft(initialPair?.[side]);
      drafts.set(input,draft);
      const displayBound=()=>{if(row.frequency&&frequencyLimits?.measuredGrid){const value=draft.read();return value==null||value===''?'':Number.isFinite(Number(value))?String(Number(value)):'';}const rounded=draft.display(),n=Number(rounded);
        return rounded&&((input.min!==""&&n<Number(input.min))||(input.max!==""&&n>Number(input.max)))?String(draft.read()):rounded;};
      input.value=displayBound();
      input.title+=row.frequency&&frequencyLimits?.measuredGrid?' Frequency limits use whole Hz, or half-Hz below 10 Hz when enabled.':' Display rounded to 2 significant figures; exact limits are retained until edited.';
      // Keep displayed summaries concise, but reveal the actual value while
      // editing so a finer wheel/arrow change starts from the stored limit.
      const revealExact=()=>{const v=draft.read();if(v!==null&&v!==''&&Number.isFinite(Number(v)))input.value=String(Number(v));};
      input.addEventListener("focus",revealExact);input.addEventListener("numeric-step-start",revealExact);
      input.addEventListener("numeric-step-end",()=>{if(!input.validity?.badInput&&Number.isFinite(Number(draft.read())))input.value=displayBound();});
      input.addEventListener("input",()=>{draft.edit(input.value,input.validity?.badInput);clearErrors();});
      input.addEventListener("blur",()=>{
        if(!input.validity?.badInput&&Number.isFinite(Number(draft.read()))){if(draft.read()!==null&&draft.read()!==""&&(Number.isFinite(row.min)||Number.isFinite(row.max)))draft.edit(Math.max(row.min??-Infinity,Math.min(row.max??Infinity,Number(draft.read()))));if(row.frequency&&frequencyLimits?.measuredGrid&&draft.read()!==null&&draft.read()!=="")draft.edit(snapMeasuredAxisFrequency(Number(draft.read()),side,frequencyLimits.halfHzBelowTen));else if(row.frequency&&frequencyLimits?.halfHzBelowTen&&draft.read()!==null&&draft.read()!==""&&Number(draft.read())<10)draft.edit(Math.round(Number(draft.read())*2)/2);input.value=displayBound();}
      });
      pair[side]=input;
      const suffix=el(doc,"span","hr-input-unit",row.unit==="deg"?"°":row.unit);
      suffix.setAttribute("aria-hidden","true");
      label.append(labelName,input,suffix);line.append(label);
    }
    inputs.set(idFor(row.keys),pair);table.append(line);
  }
  form.append(table);
  const inlineError=el(doc,"p","hr-axis-error");
  inlineError.id=prefix+"-error";
  inlineError.setAttribute("role","alert");inlineError.hidden=true;
  form.append(inlineError);
  function clearErrors(){
    inlineError.textContent="";inlineError.hidden=true;
    for(const pair of inputs.values())for(const side of sides){
      const i=pair[side];
      i.removeAttribute("aria-invalid");i.removeAttribute("aria-errormessage");
    }
  }
  function showErrors(errors){
    clearErrors();
    inlineError.textContent=errors.map(error=>error.message).join(" ");inlineError.hidden=false;
    for(const error of errors){
      const pair=inputs.get(idFor(error.keys));
      if(!pair)continue;
      pair[error.side].setAttribute("aria-invalid","true");
      pair[error.side].setAttribute("aria-errormessage",inlineError.id);
    }
    inputs.get(idFor(errors[0].keys))?.[errors[0].side]?.focus();
  }
  const controls=el(doc,"div","hr-axis-controls");
  function button(action,text){const b=el(doc,"button","hr-axis-button",text);b.type=action;controls.append(b);return b;}
  const reset=button("button",scope?"Reset these axes":"Reset to defaults"), cancel=button("button","Cancel"), apply=button("submit","Apply");
  reset.classList.add("hr-axis-reset");
  apply.classList.add("hr-axis-apply");
  form.append(controls);
  let waiting=false;
  reset.addEventListener("click",()=>{
    if(waiting)return;
    for(const pair of inputs.values())for(const i of Object.values(pair)){drafts.get(i).reset();i.value="";}
    clearErrors();
    (inputs.get("frequency")??inputs.values().next().value)?.min.focus();
  });
  cancel.addEventListener("click",()=>{if(!waiting)dialog.close("cancel");});
  dialog.addEventListener("cancel",e=>{if(waiting)e.preventDefault();});
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    if(waiting)return;
    const {axes,errors}=readGraphAxisRanges((keys,side)=>{
      const i=inputs.get(idFor(keys))[side];
      return i.validity?.badInput ? Number.NaN : drafts.get(i).read();
    },frequencyLimits,rows,initial,frequencyDefault);
    if(errors.length){showErrors(errors);return;}
    clearErrors();
    waiting=true;apply.disabled=cancel.disabled=reset.disabled=true;
    try {
      await applyAxes(axes);
      dialog.close("apply");
      setStatus("Graph axes updated.");
    } catch(error) {
      inlineError.textContent=error?.message || "Couldn't apply graph axes.";
      inlineError.hidden=false;
    } finally {
      waiting=false;apply.disabled=cancel.disabled=reset.disabled=false;
    }
  });
  dialog.addEventListener("close",()=>{
    dialog.remove();
    if(previous?.isConnected)previous.focus({preventScroll:true});
  },{once:true});
  doc.body.append(dialog);
  dialog.showModal();
  (inputs.get("frequency")??inputs.values().next().value)?.min.focus();
  return dialog;
}

