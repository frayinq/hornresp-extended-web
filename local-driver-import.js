/** Local text driver interchange only. No network, scraping, or guessed units.
 * Sources: Speakerbench SBD file docs https://speakerbench.com/doc/file_docs.html
 * SpeakerSim Driver.java + GUI unit conversions:
 * https://github.com/LightBit/SpeakerSim/blob/master/src/SpeakerSim/Driver.java
 * https://github.com/LightBit/SpeakerSim/blob/master/src/SpeakerSim/GUI/DriverWindow.java
 * WinISD SI example: https://github.com/MWisBest/WinISDDrivers/blob/master/Tang%20Band%20W6-2253S.wdr
 * Basta SI keys/section layout: https://github.com/TomMunoz3772/electroacPy/blob/main/electroacPy/general/lp_loaders.py
 */
const {parseHornrespDriver}=await import(new URL('./hornresp-driver-file.js'+new URL(import.meta.url).search,import.meta.url));
const {deriveDriver}=await import(new URL('./driver-table.js'+new URL(import.meta.url).search,import.meta.url));
const {EXTRA_DRIVER_EXTENSIONS,isExtraLocalDriver,parseExtraLocalDriver}=await import(new URL('./extra-local-driver-import.js'+new URL(import.meta.url).search,import.meta.url));
export const SUPPORTED_DRIVER_EXTENSIONS=Object.freeze([...new Set(['.txt','.wdr','.json','.sdrv','.bastaelement',...EXTRA_DRIVER_EXTENSIONS])]);
const native=['Sd','Bl','Cms','Rms','Mmd','Le','Re'];
const pos=n=>Number.isFinite(n)&&n>0;
const nameStr=s=>typeof s==='string'?s.replace(/[\x00-\x1f]/g,' ').trim().slice(0,160):'';
const pathBase=f=>nameStr(String(f??'').split(/[\\/]/).at(-1).replace(/\.[^.]+$/,''));
const strictNumber=/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i;
function numeric(raw){
  if(typeof raw==='number')return Number.isFinite(raw)?raw:NaN;
  if(typeof raw!=='string'||!strictNumber.test(raw.trim()))return NaN;
  return Number(raw.trim().replace(',','.'));
}
function ini(text,mode){
  const fields={};let active=mode==='basta';
  for(const line of text.split(/\r\n|\n|\r/)){
    const row=line.trim();if(!row||row.startsWith(';')||row.startsWith('#'))continue;
    if(/^\[.*\]$/.test(row)){
      const section=row.slice(1,-1).toLowerCase();
      if(mode==='basta')active=section==='speaker'||section==='element';
      if(mode==='winisd')active=section==='driver';
      continue;
    }
    if(!active)continue;
    const match=row.match(/^([\w]+)\s*=\s*(.*?)$/);
    if(!match)continue;
    const key=match[1].toLowerCase();
    if(Object.hasOwn(fields,key)&&fields[key]!==match[2])throw new Error('Duplicate conflicting driver field '+match[1]+'.');
    fields[key]=match[2];
  }
  return fields;
}
function json(text){
  let v;try{v=JSON.parse(text);}catch{throw new Error('This driver JSON file is malformed.');}
  if(!v||typeof v!=='object'||Array.isArray(v))throw new Error('Choose a single driver JSON file, not an array or a project.');
  return v;
}
function convert(source,mapping,warnings,zeroKeys=[]){
  const output={};
  for(const [sourceKey,key,factor] of mapping){
    const raw=source[sourceKey];
    if(raw===undefined||raw===null||String(raw).trim()==='')continue;
    const n=numeric(raw);
    if(!Number.isFinite(n)||n<0){warnings.push('Ignored invalid '+sourceKey+'.');continue;}
    if(n===0&&!zeroKeys.includes(sourceKey))continue;
    const v=n*factor;
    if(Number.isFinite(v))output[key]=v;
  }
  return output;
}
/** Prefer independent physical parameters where available so redundant rounded
 * datasheet Q, Fs and Vas do not accidentally become mutually inconsistent entered inputs.
 * Keep dependent values for fallback only; derive Mmd from Mms through the existing resolver. */
function independent(source){
  const p={};
  const add=k=>{if(Object.hasOwn(source,k))p[k]=source[k];};
  for(const k of ['Sd','Re','Le','Bl','Cms','Rms','Mmd','Mms'])add(k);
  if(!('Sd' in p)||!('Cms' in p))add('Vas');
  if(!('Cms' in p)||(!('Mmd' in p)&&!('Mms' in p)))add('Fs');
  if(!('Bl' in p)||!('Re' in p)||(!('Cms' in p)&&(!('Mms' in p)&&!('Mmd' in p))))add('Qes');
  if(!('Rms' in p)||(!('Cms' in p)&&(!('Mms' in p)&&!('Mmd' in p))))add('Qms');
  if((!('Qes' in p)&&!('Bl' in p))||(!('Qms' in p)&&!('Rms' in p)))add('Qts');
  // If an insufficient partial subset remains, retry dependent fields without making up any values.
  let first=deriveDriver(p);
  if(first.missing.some(k=>k!=='Le')){
    for(const k of ['Fs','Vas','Qes','Qms','Qts'])if(!Object.hasOwn(p,k))add(k);
  }
  return p;
}
function record(name,source,extra,sourceFormat,warnings,extraFields={}){
  const provided=independent(source);
  if(!Object.keys(provided).length||!Object.keys(provided).some(k=>['Re','Sd','Fs','Bl','Cms','Mms','Mmd'].includes(k)))throw new Error('No recognized T/S measurements in this '+sourceFormat+' driver.');
  const derived=deriveDriver(provided);
  const values=Object.fromEntries(native.filter(k=>Number.isFinite(derived.values[k])).map(k=>[k,derived.values[k]]));
  if(derived.missing.length)warnings.push('Missing '+derived.missing.join(', ')+'. Supply these measurements in the driver editor.');
  if(derived.errors.length)warnings.push(...derived.errors);
  return {format:'hornresp-driver',version:1,values,provided,hornrespDriver:{name,extra,...(extraFields.libraryMetadata?{libraryMetadata:extraFields.libraryMetadata}:{})},sourceFormat,warnings:[...new Set(warnings)],...Object.fromEntries(Object.entries(extraFields).filter(([key])=>key!=="libraryMetadata"))};
}
const si=[['Sd','Sd',1e4],['Bl','Bl',1],['Cms','Cms',1],['Rms','Rms',1],['Mms','Mms',1e3],['Mmd','Mmd',1e3],['Le','Le',1e3],['Re','Re',1],['Fs','Fs',1],['Qes','Qes',1],['Qms','Qms',1],['Qts','Qts',1],['Vas','Vas',1e3]];
function winisd(text,file){
  if(!/^\s*\[Driver\]/im.test(text))throw new Error('Expected WinISD [Driver] section.');
  const s=ini(text,'winisd'),w=[];
  const source=convert(s,si.map(([f,k,m])=>[f.toLowerCase(),k,m]),w);
  const extra=convert(s,[['xmax','Xmax',1e3],['pe','Pmax',1]],w);
  if(pos(numeric(s.kle))||pos(numeric(s.fle)))w.push('WinISD frequency-dependent inductance was not imported; basic Le only.');
  if(numeric(s.le)===0)w.push('WinISD Le=0 may mean unknown; left blank.');
  return record(nameStr([s.brand||s.manufacturer,s.model].filter(Boolean).join(' '))||pathBase(file),source,extra,'WinISD',w,{libraryMetadata:{brand:nameStr(s.brand||s.manufacturer),model:nameStr(s.model)}});
}
function speakerSim(text,file){
  const s=json(text),w=[];
  if(typeof s.Name!=='string'||!Object.hasOwn(s,'Re')||(!Object.hasOwn(s,'Sd')&&!Object.hasOwn(s,'Vas')))throw new Error('Expected a SpeakerSim driver (.sdrv), not a project.');
  const source=convert(s,si,w),extra=convert(s,[['Xmax','Xmax',1e3],['Pe','Pmax',1]],w);
  if(s.FRDS||s.FRD||s.ZMA||s.PowerFilter)w.push('SpeakerSim response files, filter and wiring settings were not imported; T/S data only.');
  if(numeric(s.Le)===0)w.push('SpeakerSim Le=0 may mean unknown; left blank.');
  return record(nameStr(s.Name)||pathBase(file),source,extra,'SpeakerSim',w,{leFrequencyHz:1000});
}
function speakerbench(text,file){
  const s=json(text),w=[];
  if(!nameStr(s.brand)||!nameStr(s.model)||!Object.hasOwn(s,'sd')||!Object.hasOwn(s,'re'))throw new Error('Expected a Speakerbench SBD datasheet JSON (brand, model, sd, re), not ADV/Z/TUNE/PLT data.');
  const mapping=[['sd','Sd',1],['bl','Bl',1],['re','Re',1],['l3','Le',1],['xmax','Xmax',1],['cms','Cms',1e-3],['mms','Mms',1],['rms','Rms',1],['fs','Fs',1],['qes','Qes',1],['qms','Qms',1],['qts','Qts',1],['vas','Vas',1]];
  let fields=mapping.filter(([,k])=>k!=='Xmax');
  if(s.comments==='ts1')fields=fields.filter(([,k])=>!['Cms','Mms','Rms'].includes(k));
  if(s.comments==='ts2')fields=fields.filter(([,k])=>!['Fs','Qes','Qms','Qts','Vas'].includes(k));
  const source=convert(s,fields,w,['l3']);
  const extra=convert(s,[['xmax','Xmax',1]],w);
  if(!['ts1','ts2'].includes(s.comments))w.push('Speakerbench advanced impedance and suspension model is not transferable; using conventional T/S equivalent and classical l3 inductance.');
  if(Object.hasOwn(s,'le')&&!Object.hasOwn(s,'l3'))w.push('Speakerbench advanced le is not the classical voice-coil inductance; supply l3 instead.');
  return record(nameStr((s.brand+' '+s.model).replaceAll('_',' '))||pathBase(file),source,extra,'Speakerbench',w,{libraryMetadata:{brand:nameStr(s.brand),model:nameStr(s.model)}});
}
function basta(text,file){
  const s=ini(text,'basta'),w=[];
  if(!Object.hasOwn(s,'ss')||!Object.hasOwn(s,'re'))throw new Error('Expected Basta! element data with ss (effective area) and Re.');
  const source=convert(s,[['ss','Sd',1e4],['cms','Cms',1],['mms','Mms',1e3],['bl','Bl',1],['qts','Qts',1],['re','Re',1],['rms','Rms',1],['qes','Qes',1],['le','Le',1e3],['fs','Fs',1],['vas','Vas',1e3]],w);
  // Verified against an actual Loudspeaker Database Basta! export: dmax in m, pmax in W.
  const extra=convert(s,[['dmax','Xmax',1e3],['pmax','Pmax',1]],w);
  if(extra.Pmax!==undefined)w.push('Basta! Pmax is preserved as reported; confirm the source power-rating convention before using as a continuous-power limit.');
  if(Object.hasOwn(s,'leloss'))w.push('Basta! lossy inductance parameter LeLoss is not transferred; basic Le only.');
  if(extra.Xmax===undefined||extra.Pmax===undefined)w.push('Basta! import has no usable Xmax or Pmax value; check missing driver limits.');
  return record(nameStr(s.name)||pathBase(file),source,extra,'Basta!',w);
}
export function parseLocalDriver(text,filename=''){
  if(typeof text!=='string'||text.length>10_000_000)throw new Error('Choose a local driver text file under 10 MB.');
  const content=text.replace(/^\uFEFF/,'');
  const extension=String(filename).match(/\.[^.]+$/)?.[0]?.toLowerCase();
  if(isExtraLocalDriver(content,filename))return parseExtraLocalDriver(content,filename);
  switch(extension){
    case '.wdr':return winisd(content,filename);
    case '.sdrv':return speakerSim(content,filename);
    case '.json':return speakerbench(content,filename);
    case '.bastaelement':return basta(content,filename);
    case '.txt':{const result=parseHornrespDriver(content);return {...result,sourceFormat:'Hornresp',warnings:[]};}
    default:throw new Error('Unsupported driver file. Choose '+SUPPORTED_DRIVER_EXTENSIONS.join(', ')+'.');
  }
}
