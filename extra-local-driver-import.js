/** Validated local QSpeakers driver/project XML interchange. No network.
 * Source: https://github.com/be1/qspeakers/blob/master/speaker.h (units),
 * https://github.com/be1/qspeakers/blob/master/speaker.cpp (serialization),
 * https://github.com/be1/qspeakers/blob/master/importexport.cpp (project root).
 * Only one driver per import. No enclosure import and no XML entity resolution.
 */
const {deriveDriver}=await import(new URL('./driver-table.js'+new URL(import.meta.url).search,import.meta.url));
export const EXTRA_DRIVER_EXTENSIONS=Object.freeze(['.qsp','.xml','.mfblabs','.00dvr','.txt']);
const finiteNumber=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
function decodeXml(text){
  return text.replace(/&([^;]+);/g,(_,key)=>{
    const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
    if(Object.hasOwn(named,key))return named[key];
    if(/^#(?:\d+|x[0-9a-f]+)$/i.test(key)){
      const n=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
      if(n<=0x10ffff&&n>0&&!(n>=0xd800&&n<=0xdfff))return String.fromCodePoint(n);
    }
    throw new Error('Unsupported XML entity in QSpeakers data.');
  });
}
function qspeakersAttributes(text){
  // Allow only the known external DTD marker; never load it or process an
  // internal subset. QSpeakers uses the C locale and XML attributes.
  text=text.replace(/^\uFEFF/,'').replace(/<!--[^]*?-->/g,'').replace(/^\s*<\?xml[^?]*\?>/i,'');
  text=text.replace(/^\s*<!DOCTYPE\s+(?:QSpeakersProject|QSpeakers)(?:\s+PUBLIC\s+(['"])[^'"]*\1\s+(['"])[^'"]*\2)?\s*>/i,'');
  if(/<!DOCTYPE|<!ENTITY|<\?/.test(text))throw new Error('Unsupported XML declarations.');
  const root=text.match(/^\s*<(speakers|project)(?:\s[^>]*)?>[^]*<\/\1>\s*$/);
  if(!root)throw new Error('Expected a QSpeakers project or speaker library XML.');
  const speakers=[...text.matchAll(/<speaker\b((?:[^"'<>]|"[^"]*"|'[^']*')*)\/\s*>/g)];
  if(speakers.length!==1)throw new Error(speakers.length?'Choose one QSpeakers driver, not a multi-driver file.':'No QSpeakers speaker found.');
  const attrs=Object.create(null);
  let rest=speakers[0][1];
  while(rest.trim()){
    const attr=rest.match(/^\s+([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/);
    if(!attr||Object.hasOwn(attrs,attr[1]))throw new Error('Malformed or duplicate QSpeakers speaker attribute.');
    attrs[attr[1]]=decodeXml(attr[2]??attr[3]);rest=rest.slice(attr[0].length);
  }
  return attrs;
}
function detectExtraFormat(text,filename=''){
  if(/\.mfblabs$/i.test(filename)||/^\s*Naam\s*=/im.test(text)&&/^\s*Fres\s*=/im.test(text)&&/^\s*Vermogen\s*=/im.test(text))return 'MFB Labs';
  if(/\.00dvr$/i.test(filename)||/"kind"\s*:\s*"00sim-driver"/.test(text))return '00 Simulator';
  if(/^\s*\/\/Add the following block to amplion_tsp\.ini/im.test(text)||/^\s*\[[^\]\r\n]+\]\s*$/m.test(text)&&/^\s*Dd\s*=/im.test(text)&&/^\s*Hc\s*=/im.test(text)&&/^\s*Hg\s*=/im.test(text))return 'Amplion';
  if (/\.(?:qsp)$/i.test(filename)||typeof text==='string'&&/^\s*(?:<\?xml|<!--|<!DOCTYPE\s+QSpeakers|<(?:speakers|project)\b)/i.test(text)&&/<speaker\b/.test(text))return 'QSpeakers';
  return null;
}
export function isExtraLocalDriver(text,filename=''){return !!detectExtraFormat(typeof text==='string'?text:'',filename);}
export function parseExtraLocalDriver(text,filename=''){
  if(typeof text!=='string'||text.length>10_000_000)throw new Error('Choose a local driver file up to 10 MB.');
  text=text.replace(/^\uFEFF/,'');
  const source=detectExtraFormat(text,filename);
  if(source==='Amplion'||source==='MFB Labs')return parseLegacyText(text,filename,source);
  if(source==='00 Simulator')return parse00Driver(text,filename);
  if(source!=='QSpeakers')throw new Error('Unknown supplementary driver format or unsupported XML declarations.');
  const a=qspeakersAttributes(text.trim()),warnings=[];
  const raw=(k)=>{
    if(a[k]===undefined||a[k]==='')return undefined;
    if(!finiteNumber.test(a[k]))throw new Error('Invalid QSpeakers '+k+' value.');
    const n=Number(a[k]);
    if(!Number.isFinite(n)||n<0)throw new Error('Invalid QSpeakers '+k+' value.');
    return n>0?n:undefined; // Source uses zero as absent/unavailable.
  };
  const name=([a.vendor,a.model].filter(Boolean).join(' ')||String(filename).split(/[\\/]/).at(-1).replace(/\.[^.]*$/,'')||'QSpeakers driver').replace(/[\x00-\x1f]/g,' ').trim().slice(0,160);
  const provided={};
  for(const [key,field,factor] of [['sd','Sd',1e4],['vas','Vas',1],['re','Re',1],['fs','Fs',1],['le','Le',1],['bl','Bl',1],['qms','Qms',1]]){
    const n=raw(key);if(n!==undefined)provided[field]=n*factor;
  }
  const qes=raw('qes'),qts=raw('qts');
  if(qes!==undefined){
    // Use a measured BL when possible. Retain Qes for determining missing
    // parameters if the independent values cannot determine it.
    if(!('Bl'in provided)||!('Re'in provided)||!('Sd'in provided)||!('Vas'in provided)||!('Fs'in provided))provided.Qes=qes;
  }
  if(qts!==undefined&&(!('Qms'in provided)||(!('Bl'in provided)&&!('Qes'in provided))))provided.Qts=qts;
  if(!['Sd','Re','Fs','Vas','Bl'].some(k=>Object.hasOwn(provided,k)))throw new Error('No recognized T/S measurements in the QSpeakers record.');
  const derived=deriveDriver(provided);
  if(a.le==='0')warnings.push('Le was zero/unavailable in QSpeakers; left blank rather than guessing an ideal coil.');
  if(derived.missing.length)warnings.push('Missing '+derived.missing.join(', ')+'. Supply these in the driver editor.');
  warnings.push(...derived.errors);
  if(qes!==undefined&&!Object.hasOwn(provided,'Qes')&&derived.inferred.Qes>0&&Math.abs(qes-derived.inferred.Qes)>.025*Math.max(qes,derived.inferred.Qes))warnings.push('Source Qes differs from the value derived using the imported BL and other physical fields.');
  if(qts!==undefined&&!Object.hasOwn(provided,'Qts')&&derived.inferred.Qts>0&&Math.abs(qts-derived.inferred.Qts)>.025*Math.max(qts,derived.inferred.Qts))warnings.push('Source Qts differs from the derived value.');
  const extra={},xmax=raw('xmax'),pe=raw('pe');
  if(xmax!==undefined)extra.Xmax=xmax;
  if(pe!==undefined){extra.Pmax=pe;warnings.push('QSpeakers Pe is maximum normal-use power; rating convention not inferred as RMS.');}
  if(raw('vc')>1)warnings.push('Voice-coil count is present in source; confirm the imported electrical measurement wiring.');
  if(raw('dia')!==undefined)warnings.push('QSpeakers cutout diameter is not the frame diameter; it was not used as cabinet dimensions.');
  return {format:'hornresp-driver',version:1,values:derived.values,provided,hornrespDriver:{name,extra,libraryMetadata:{brand:a.vendor,model:a.model}},sourceFormat:'QSpeakers',warnings:[...new Set(warnings)]};
}


/** LSDB single-driver exports validated against Aaron's supplied samples.
 * Metric scales: 00dvr is SI; Amplion uses g, mm, mH; MFB declares cm2/mm/L.
 * Power ratings retain the reported value, never infer RMS vs peak.
 */
function readDecimal(value,label,zero=false){
  if(value===undefined|| value===null||value==='')return undefined;
  const str=String(value).trim().replace(',','.');
  if(!finiteNumber.test(str))throw new Error('Invalid '+label+' value.');
  const n=Number(str);
  if(!Number.isFinite(n)||n<0)throw new Error('Invalid '+label+' value.');
  return n>0||zero?n:undefined;
}
function cleanName(value,filename,source){
  return (String(value||'').trim()||String(filename).split(/[\\/]/).at(-1).replace(/\.[^.]*$/,'')||source+' driver').replace(/[\x00-\x1f]/g,' ').trim().slice(0,160);
}
function finish(source,name,provided,extra,warnings,libraryMetadata){
  if(!['Sd','Re','Fs','Vas','Bl'].some(k=>Object.hasOwn(provided,k)))throw new Error('No recognized T/S data in '+source+' driver.');
  const d=deriveDriver(provided);
  if(d.missing.length)warnings.push('Missing '+d.missing.join(', ')+'. Supply these in the driver editor.');
  warnings.push(...d.errors);
  if(extra.Pmax!==undefined)warnings.push('Power rating imported as reported; confirm whether continuous/RMS or peak.');
  return {format:'hornresp-driver',version:1,values:d.values,provided,hornrespDriver:{name,extra,...(libraryMetadata?{libraryMetadata}:{})},sourceFormat:source,warnings:[...new Set(warnings)]};
}
function parseLegacyText(text,filename,source){
  const isMfb=source==='MFB Labs',a=Object.create(null),warnings=[],provided={},extra={};
  let heading='';
  for(const line of text.split(/\r?\n/)){
    const str=line.trim(); if(!str||/^(?:\/\/|;|#)/.test(str))continue;
    const section=str.match(/^\[([^\]]+)\]$/);
    if(section){if(heading||isMfb)throw new Error('Choose a single '+source+' driver.');heading=section[1];continue;}
    const m=str.match(/^([A-Za-z][A-Za-z0-9_ ]*)\s*=\s*(.+)$/);
    if(!m)throw new Error('Malformed '+source+' driver line: '+str.slice(0,80));
    const k=m[1].trim().toLowerCase();
    if(Object.hasOwn(a,k))throw new Error('Duplicate '+source+' driver field: '+k);
    a[k]=m[2].trim();
  }
  if(isMfb&&!a.naam||!isMfb&&!heading)throw new Error('Missing '+source+' driver name.');
  const raw=(k,unit,zero=false)=>{
    if(a[k]===undefined)return undefined;
    let str=a[k];
    if(unit){const m=str.match(/^([^=]+)=(.+)$/);if(!m||m[2].trim().toLowerCase().replace('²','2')!==unit)throw new Error('Expected '+source+' '+k+' in '+unit+'.');str=m[1];}
    return readDecimal(str,source+' '+k,zero);
  };
  const set=(k,field,unit,factor=1,zero=false)=>{const n=raw(k,unit,zero);if(n!==undefined)provided[field]=n*factor;};
  if(isMfb){
    set('sd','Sd','cm2');set('fres','Fs');set('qms','Qms');set('qes','Qes');set('vas','Vas','l');
    const x=raw('xmax','mm'),p=raw('vermogen');if(x!==undefined)extra.Xmax=x;if(p!==undefined)extra.Pmax=p;
    if(a.rendement!==undefined)warnings.push('Rendement sensitivity/efficiency entry is not a native T/S parameter and was not used.');
    warnings.push('MFB Labs export has no electrical Re or Le; enter the actual coil resistance and inductance before simulation.');
  }else{
    for(const [key,field] of [['qms','Qms'],['qes','Qes'],['fs','Fs'],['mms','Mms'],['re','Re'],['le','Le']])set(key,field);
    const d=raw('dd');if(d!==undefined){provided.Sd=Math.PI*(d/20)**2;warnings.push('Sd calculated from Amplion effective piston diameter Dd, not cabinet frame diameter.');}
    const p=raw('pe');if(p!==undefined)extra.Pmax=p;
    const hc=raw('hc'),hg=raw('hg');
    if(hc!==undefined||hg!==undefined)warnings.push('Amplion Hc/Hg geometry not used to estimate Xmax; enter the actual measured Xmax.');
    if(a.le==='0'||a.le==='0,0')warnings.push('Le zero/unavailable left blank rather than assuming an ideal coil.');
  }
  return finish(source,cleanName(isMfb?a.naam:heading,filename,source),provided,extra,warnings);
}
function parse00Driver(text,filename){
  let o;try{o=JSON.parse(text);}catch{throw new Error('Invalid 00 Simulator driver JSON.');}
  if(o?.kind!=='00sim-driver'||o.schemaVersion!==1||!o.driver||typeof o.driver!=='object'||Array.isArray(o.driver)||!o.driver.params||typeof o.driver.params!=='object'||Array.isArray(o.driver.params))throw new Error('Expected a version 1 00 Simulator single-driver file, not a project.');
  const a=o.driver.params,provided={},extra={},warnings=[];
  for(const [key,factor] of [['Re',1],['Le',1e3],['Bl',1],['Mms',1e3],['Cms',1],['Rms',1],['Qms',1],['Qes',1],['Qts',1],['Sd',1e4],['Fs',1],['Vas',1e3]]){
    const n=readDecimal(a[key],'00 Simulator '+key);if(n!==undefined)provided[key]=n*factor;
  }
  for(const [key,field,factor] of [['Xmax','Xmax',1e3],['Pe','Pmax',1]]){
    const n=readDecimal(a[key],'00 Simulator '+key);if(n!==undefined)extra[field]=n*factor;
  }
  if(!provided.Sd&&readDecimal(a.Dd,'00 Simulator Dd')!==undefined){
    provided.Sd=Math.PI*(Number(a.Dd)*50)**2;
    warnings.push('Sd calculated from effective piston diameter Dd.');
  }
  if(a.Le===0)warnings.push('Le zero/unavailable left blank rather than assuming an ideal coil.');
  if(a.numVC!==undefined||a.Znom!==undefined)warnings.push('Source coil count '+(a.numVC??'unknown')+'; nominal impedance '+(a.Znom??'unknown')+' Ω. Imported Re as stated; confirm wiring, which is not inferred.');
  return finish('00 Simulator',cleanName([o.driver.brand||a.brand,o.driver.model||a.model].filter(Boolean).join(' ')||o.driver.id,filename,'00 Simulator'),provided,extra,warnings,{brand:o.driver.brand||a.brand,model:o.driver.model||a.model});
}
