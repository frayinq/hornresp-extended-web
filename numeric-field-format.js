/** Display-only numeric input standards. Keys/quantities override unit defaults.
 * Canonical values are never rounded here. A caller converts units before
 * formatting and keeps the raw value for validation, edits and solving. */
const style=(decimals,significant=5)=>Object.freeze({decimals,significant});
export const NUMERIC_FIELD_QUANTITIES=Object.freeze({
  integer:style(0,16),q:style(3,8),aspectRatio:style(2,6),
  powerRating:style(0,16),voltage:style(2,7),resistance:style(2,6),
  frequency:style(1,7),gain:style(2,6),delay:style(2,7),
  default:style(3,6)
});
export const NUMERIC_FIELD_UNITS=Object.freeze({
  'cm²':style(1,7),'mm²':style(0,9),'in²':style(2,6),'ft²':style(3,6),
  'cm':style(2,6),'mm':style(2,7),'in':style(2,6),'ft':style(3,6),
  'L':style(2,7),'cm³':style(0,9),'in³':style(1,7),'ft³':style(3,6),
  'g':style(2,7),'kg':style(3,6),'oz':style(2,6),'lb':style(3,6),
  'Ω':NUMERIC_FIELD_QUANTITIES.resistance,'V':NUMERIC_FIELD_QUANTITIES.voltage,
  'V RMS':NUMERIC_FIELD_QUANTITIES.voltage,'W':NUMERIC_FIELD_QUANTITIES.powerRating,
  'Hz':NUMERIC_FIELD_QUANTITIES.frequency,'dB':NUMERIC_FIELD_QUANTITIES.gain,
  'ms':NUMERIC_FIELD_QUANTITIES.delay,'mH':style(3,6),'T·m':style(2,6),
  'N·s/m':style(3,6),'m/N':style(9,5),'mm/N':style(5,6),'µm/N':style(2,6),
  'Ω·s½':style(3,6),'%':style(2,6),'Pa·s/m²':style(0,9),'kPa·s/m²':style(3,6)
});
export function numericFieldPolicy({key='',unit='',quantity='',integer=false}={}){
  if(integer)return NUMERIC_FIELD_QUANTITIES.integer;
  if(Object.hasOwn(NUMERIC_FIELD_QUANTITIES,quantity))return NUMERIC_FIELD_QUANTITIES[quantity];
  if(/^driver:Q(?:es|ms|ts)$/.test(key)||/^signal:(?:q|stage-q)/.test(key)||/(?:^|:)Q(?:p|l)\d*$/i.test(key))return NUMERIC_FIELD_QUANTITIES.q;
  if(/^chamber-ratio:/.test(key))return NUMERIC_FIELD_QUANTITIES.aspectRatio;
  if(key==='drive:watts'||key==='driver:Pmax')return NUMERIC_FIELD_QUANTITIES.powerRating;
  return NUMERIC_FIELD_UNITS[unit]??NUMERIC_FIELD_QUANTITIES.default;
}
/** User-facing ordinary display precision. Exact model values remain separate
 * and every tiny nonzero value keeps enough places to be readable. */
export const DEFAULT_INPUT_DECIMALS=2;
let inputDecimals=DEFAULT_INPUT_DECIMALS;
export function normalizeInputPrecision(value){
  if(value==='auto')return 'auto';
  return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=6?value:DEFAULT_INPUT_DECIMALS;
}
export function setNumericFieldPrecision(value){inputDecimals=normalizeInputPrecision(value);return inputDecimals;}
// Minimum useful NORMAL movement in native physical units. Convert once to
// displayed units; the unit selection never makes a small quantity suddenly
// microscopic or huge. Compliance and other inherently small T/S quantities
// intentionally use their own scale instead of the enclosure geometry floor.
export function normalAdjustmentFloor({unit='',key='',step=0,factor=1,integer=false}={}){
  if(integer)return 1;
  const u=String(unit).toLowerCase().replace(/[\s^]/g,'').replaceAll('²','2').replaceAll('³','3').replaceAll('μ','µ');
  const units={
    cm2:1,sqcm:1,mm2:100,cm:.1,mm:.1,
    l:1,litre:1,litres:1,liter:1,liters:1,dm3:1,cm3:1000,cc:1000,
    g:.1,kg:.0001,'m/n':.000001,'mm/n':.001,'µm/n':1,
    'ω':.01,mh:.001,tm:.01,'t·m':.01,'n·s/m':.01,'ω·s½':.01,
    hz:1,db:.5,v:.01,vrms:.01,w:1,'%':.1,ms:.1,'pa·s/m2':10,'kpa·s/m2':.01
  };
  let floor=units[u];
  // Throat chamber Vtc is commonly only a fraction of a litre. Its native
  // 10 cm³ schema step is appropriate even when displayed in litres.
  if(/(?:^|:)Vtc$/i.test(key)&&['cm3','cc'].includes(u))floor=10;
  if(/(?:^|:)(?:q(?:es|ms|ts|p\d*|l\d*)?|stage-q)$/i.test(key)||key.startsWith('chamber-ratio:'))floor=.01;
  if(!(floor>0))floor=Number(step)>0?Number(step):0;
  return floor*(Number(factor)>0?Number(factor):1);
}
// Exact JS-decimal serialization without scientific notation for editable fields.
export function exactNumericField(value){
  if(typeof value!=='number'||!Number.isFinite(value))return '';
  const str=String(value);
  const m=str.match(/^(-?)(\d+)(?:\.(\d+))?e([+-]?\d+)$/i);
  if(!m)return str;
  const [,sign,whole,fraction='',exp]=m, digits=whole+fraction, point=whole.length+Number(exp);
  if(point<=0)return sign+'0.'+'0'.repeat(-point)+digits;
  if(point>=digits.length)return sign+digits+'0'.repeat(point-digits.length);
  return sign+digits.slice(0,point)+'.'+digits.slice(point);
}
export function formatNumericField(value,metadata={}){
  if(typeof value!=='number'||!Number.isFinite(value))return '';
  const policy=numericFieldPolicy(metadata);
  const isQ=policy===NUMERIC_FIELD_QUANTITIES.q;
  if(value===0)return isQ?'0.000':'0';
  const magnitude=Math.floor(Math.log10(Math.abs(value)));
  // Retain normal integer digits; reduce only the meaningless fractional tail.
  // Extend precision for tiny nonzero physical values, never misrepresent as 0.
  const adaptive=Math.max(0,policy.significant-1-magnitude);
  const cap=normalizeInputPrecision(metadata.precision??inputDecimals);
  // Quantities whose normal display genuinely requires more precision (e.g.
  // a mounting depth converted to feet, or electrical compliance) retain
  // their established unit resolution at the ordinary default.
  const sensitiveUnit=Object.hasOwn(NUMERIC_FIELD_UNITS,metadata.unit??'')
    && NUMERIC_FIELD_UNITS[metadata.unit]===policy && policy.decimals>DEFAULT_INPUT_DECIMALS;
  const ordinaryCap=cap==='auto'||cap===DEFAULT_INPUT_DECIMALS&&sensitiveUnit?policy.decimals:cap;
  // Q uses a fixed three-decimal display independent of the general cap.
  // Keep extra digits for exceptionally small values/physical limits.
  let decimals=isQ?3:Math.max(0,Math.min(policy.decimals,ordinaryCap,adaptive));
  if(Math.abs(value)<10**(-decimals))decimals=Math.min(100,Math.max(decimals,-magnitude+1));
  const rounded=Number(value.toFixed(decimals));
  let text=isQ&&rounded!==0?value.toFixed(decimals):exactNumericField(rounded===0?value:rounded);
  if((Number.isFinite(metadata.min)&&Number(text)<metadata.min)||(Number.isFinite(metadata.max)&&Number(text)>metadata.max))
    text=exactNumericField(value);
  return text;
}


// Programmatic adjustment is distinct from focus/manual editing. Renderers may
// restore focus synchronously while committing; they must not expose the raw
// number merely because a wheel step or slider adjustment rebuilt a field.
let adjustmentDepth=0;
export function duringNumericAdjustment(run){
  adjustmentDepth++;
  try{return run();}finally{adjustmentDepth--;}
}
export const numericAdjustmentActive=()=>adjustmentDepth>0;

// A local draft control with no external model yet may use this same display
// policy. Its reader retains the raw value after paint, and explicit writes
// cannot accidentally reuse a previously rounded draft.
export function bindNumericDisplayDraft(input,metadata={}){
  let exact=input.valueAsNumber,shown=input.value;
  function read(){return input.value===shown?exact:input.valueAsNumber;}
  function set(value,{paint=true}={}){
    exact=value;input.value=shown=paint?formatNumericField(value,metadata):exactNumericField(value);
  }
  function reveal(){if(input.value===shown&&Number.isFinite(exact))set(exact,{paint:false});}
  function paint(){const raw=read();if(!input.validity?.badInput&&input.checkValidity()&&Number.isFinite(raw))set(raw);}
  input.addEventListener("input",()=>{exact=input.valueAsNumber;shown=input.value;});
  input.addEventListener("focus",()=>{if(!numericAdjustmentActive())reveal();});
  input.addEventListener("numeric-step-start",reveal);
  input.addEventListener("numeric-step-end",paint);
  return {read,set,paint};
}
