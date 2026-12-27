const {createMenuSurface,positionMenu}=await import(new URL("./menu-surface.js"+new URL(import.meta.url).search,import.meta.url));
/** Read-only REW API integration. A and B must use the same source and
 * reference level; the difference of their SPL magnitudes is room gain. */
const {bindNumericDisplayDraft}=await import(new URL('./numeric-field-format.js'+new URL(import.meta.url).search,import.meta.url));
const {GRAPH_STANDARD,traceMarkerKind}=await import(new URL('./graph-standard.js'+new URL(import.meta.url).search,import.meta.url));
const {unwrapDegrees,wrapDegrees,interpolateRoomSample}=await import(new URL("./room-response.js"+new URL(import.meta.url).search,import.meta.url));
const {createPlotMenu,createTraceMenuRow,createTraceToggle,traceReadoutSlot,layoutTraceLegend,zoomAxisRange,axisZoomHit,frequencyBandMean,restingGraphSummary,primaryGraphTrace,formatStandardGraphValue,compactAxisNumber,zoomStandardVertical,createAxisWheelController,fixedVerticalTicks,standardVerticalTicks,verticalTickStep,formatVerticalTick}=await import(new URL("./graph-controls.js"+new URL(import.meta.url).search,import.meta.url));
const {showGraphAxes,snapMeasuredAxisFrequency}=await import(new URL("./web-axes.js"+new URL(import.meta.url).search,import.meta.url));
const {rewNumericWheelStep,rewNumericArrowStep,numericArrowNext,dispatchNumericStep}=await import(new URL('./desktop-wheel.js'+new URL(import.meta.url).search,import.meta.url));
export {rewNumericWheelStep,rewNumericArrowStep};
const API='http://127.0.0.1:4735';
const finite=Number.isFinite;
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const networkHelp='In REW, go to Preferences → API and start the local HTTP API server on port 4735. Allow local network access in your browser, then refresh measurements.';
export async function rewRoomRequest(path,{fetcher=fetch}={}){
  let response;
  try{
    response=await fetcher(API+path,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',
      headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000)});
  }catch{throw new Error('Could not reach the local REW API. '+networkHelp);}
  if(!response.ok){
    if(response.status===404)throw new Error('This measurement or API endpoint is unavailable. Refresh the list or update REW.');
    throw new Error('REW returned HTTP '+response.status+'.');
  }
  let result;
  try{result=await response.json();}catch{throw new Error('REW returned an invalid API response.');}
  if(result?.error||result?.success===false)throw new Error('REW rejected the measurement request.');
  return result;
}
export async function listRewMeasurements({request=rewRoomRequest}={}){
  const data=await request('/measurements');
  if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('REW returned an invalid measurement list.');
  const items=Object.entries(data)
    .filter(([index,m])=>/^\d+$/.test(index)&&uuid(m?.uuid)&&typeof m.title==='string')
    .sort((a,b)=>Number(a[0])-Number(b[0]))
    .map(([index,m])=>({id:m.uuid,index:Number(index),title:m.title.slice(0,120),
      ...(finite(m.startFreq)&&finite(m.endFreq)?{startFreq:m.startFreq,endFreq:m.endFreq}:{})}));
  if(!items.length)throw new Error('Load a measurement or generate a transfer function in REW first.');
  return items;
}
export function decodeRewMagnitude(response){
  if(!response||!['SPL','dB SPL','dB'].includes(response.unit)||typeof response.magnitude!=='string'||
     !finite(response.startFreq)||response.startFreq<0)throw new Error('Select two SPL measurements, not impedance or another quantity.');
  const ppo=Number(response.ppo),step=Number(response.freqStep);
  const log=finite(ppo)&&ppo>0,custom=Array.isArray(response.frequencies);
  if(!custom&&(log?response.startFreq<=0:!(finite(step)&&step>0)))throw new Error('REW returned an invalid frequency grid.');
  let bytes;
  try{const binary=atob(response.magnitude);bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));}catch{throw new Error('REW returned invalid magnitude data.');}
  if(bytes.length%4||bytes.length<8||bytes.length/4>100000)throw new Error('REW returned an unsupported number of samples.');
  const view=new DataView(bytes.buffer);
  if(custom&&(response.frequencies.length!==bytes.length/4||response.frequencies.some((f,i,a)=>!finite(f)||f<0||(i>0&&f<=a[i-1]))))throw new Error('The local measurement frequency grid is invalid.');
  return Array.from({length:bytes.length/4},(_,i)=>[
    custom?response.frequencies[i]:log?response.startFreq*2**(i/ppo):response.startFreq+i*step,
    view.getFloat32(i*4,false)
  ]);
}
const localNumber=/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE][+-]?\d+)?$/;
const localMissingPhase=/^(?:|nan|n\/a|--)$/i;
function encodeLocalFloat32(values){
  const bytes=new Uint8Array(values.length*4),view=new DataView(bytes.buffer);
  values.forEach((v,i)=>view.setFloat32(i*4,v,false));
  let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
}
export function parseLocalRoomTrace(text,filename='Measurement.txt'){
  if(typeof text!=='string'||text.includes('\0'))throw new Error(filename+': choose a plain text TXT, FRD, CSV or DAT response.');
  const rows=[];let kind='unknown',phaseRadians=false,phaseConvention=null,frequencyScale=1;
  const fail=(line,message)=>{throw new Error(filename+' · line '+line+': '+message);};
  const readNumber=token=>Number(token.replace(',','.'));
  const tokenValue=token=>token.trim().replace(/^"(.*)"$/,'$1').trim();
  const header=(line,n)=>{
    const h=line.toLowerCase();
    // Inspect data headings and explicit measurement type, not arbitrary notes.
    if(/(?:freq(?:uency)?|\bhz\b|measurement type|units?\s*[:=])/.test(h)){
      if(/\b(?:impedance|ohms?|volts?|pascal|watts?|linear magnitude)\b|[ΩΩ]/i.test(h))fail(n,'Use an acoustic magnitude in dB, not impedance or another unit.');
      if(/\b(?:spl|sound pressure level)\b/.test(h))kind='spl';
      else if(/\b(?:gain|transfer function|relative level)\b/.test(h)&&kind==='unknown')kind='relative';
      if(/\bkhz\b/.test(h))frequencyScale=1000;
    }
    if(/phase.*\b(?:rad|radians)\b/.test(h))phaseRadians=true;
    if(/\bunwrapped\b.*\bphase\b|\bphase\b.*\bunwrapped\b/.test(h))phaseConvention='unwrapped';
    else if(/\bwrapped\b.*\bphase\b|\bphase\b.*\bwrapped\b/.test(h))phaseConvention='wrapped';
  };
  for(const [i,original] of text.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){
    const n=i+1,line=original.trim();if(!line)continue;
    if(/^(?:#|\*|;|!|\/\/)/.test(line)){header(line,n);continue;}
    const content=line.replace(/\s+(?:#|!|\/\/).*$/,'').trim();
    let cells=content.includes(';')?content.split(';').map(tokenValue):content.split(/\s+/).map(tokenValue);
    if(!content.includes(';')&&content.includes(',')&&(cells.length<2||cells.slice(0,2).some(x=>!localNumber.test(x))))cells=content.split(',').map(tokenValue);
    if(!localNumber.test(cells[0]??'')){
      if(!rows.length&&(!/^[+\-\d."]/.test(content)||/^"?(?:freq(?:uency)?|hz)\b/i.test(content))){header(content,n);continue;}
      fail(n,'Expected frequency (Hz) followed by magnitude (dB), optionally phase.');
    }
    if(cells.length<2||cells.length>3||!localNumber.test(cells[1]??''))fail(n,'Expected two or three numeric columns: frequency, dB magnitude, optional phase.');
    const f=readNumber(cells[0])*frequencyScale,g=readNumber(cells[1]);
    const phaseSupplied=cells.length===3&&!localMissingPhase.test(cells[2]);
    const phase=phaseSupplied?readNumber(cells[2])*(phaseRadians?180/Math.PI:1):NaN;
    if(phaseSupplied&&!localNumber.test(cells[2]))fail(n,'Invalid phase; use degrees or leave it blank.');
    if(!finite(f)||f<0||!finite(g)||!finite(Math.fround(g))||phaseSupplied&&(!finite(phase)||!finite(Math.fround(phase))))fail(n,'Frequency, magnitude and any supplied phase must be finite.');
    if(rows.length&&f<=rows.at(-1)[0])fail(n,'Frequencies must be strictly increasing, with no duplicates.');
    rows.push([f,g,phase]);
    if(rows.length>100000)fail(n,'Maximum 100,000 measurement samples per file.');
  }
  if(rows.filter(([f])=>f>=1&&f<=20000).length<2)throw new Error(filename+': at least two usable measured points from 1 Hz to 20 kHz are required.');
  return {kind,trace:{unit:kind==='spl'?'SPL':'dB',startFreq:rows[0][0],frequencies:rows.map(r=>r[0]),magnitude:encodeLocalFloat32(rows.map(r=>r[1])),
    ...(rows.some(r=>finite(r[2]))?{phase:encodeLocalFloat32(rows.map(r=>r[2])),...(phaseConvention?{phaseConvention}:{})}:{})}};
}
export function prepareLocalRoomData(a,b=null){
  const first=parseLocalRoomTrace(a.text,a.name),second=b?parseLocalRoomTrace(b.text,b.name):null;
  if(second&&first.kind!=='unknown'&&second.kind!=='unknown'&&first.kind!==second.kind)throw new Error('A and B use different measurement quantities (absolute SPL versus relative gain). Choose comparable responses.');
  const filename=name=>String(name??'Measurement').replace(/\.(txt|frd|csv|dat)$/i,'').slice(0,120);
  return {source:'local',room:first.trace,reference:second?.trace??null,name:(filename(a.name)+(b?' / '+filename(b.name):'')).slice(0,180),
    currentA:{title:a.name},...(b?{currentB:{title:b.name}}:{})};
}
const localResponseSuffix=/\.(txt|frd|csv|dat)$/i;
const mdatSuffix=/\.mdat$/i;
export const MDAT_LOCAL_GUIDANCE='MDAT files contain REW measurement sessions. Open the MDAT in REW, then choose Import from REW.';
export function listLocalRoomFiles(files){
  const entries=[];let ignored=0,mdat=0;
  for(const file of files??[]){
    const name=String(file?.name??'');
    if(mdatSuffix.test(name)){mdat++;continue;}
    if(!localResponseSuffix.test(name)){ignored++;continue;}
    // Folder authorization exposes only user-selected relative paths. Do not
    // parse/read file contents until an individual response is selected.
    entries.push({file,path:String(file.webkitRelativePath||name)});
  }
  entries.sort((a,b)=>a.path.localeCompare(b.path,undefined,{numeric:true,sensitivity:'base'}));
  return {entries,ignored,mdat};
}
export async function readLocalRoomFiles(a,b=null){
  const read=async file=>{
    if(!file)throw new Error('Choose a measurement file.');
    if(file.size>10_000_000)throw new Error(file.name+': maximum 10 MB per file.');
    if(mdatSuffix.test(file.name))throw new Error(MDAT_LOCAL_GUIDANCE);
    if(!localResponseSuffix.test(file.name))throw new Error(file.name+': choose a TXT, FRD, CSV or DAT response.');
    const bytes=await file.arrayBuffer();let text;
    try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{text=new TextDecoder('windows-1252').decode(bytes);}
    return {name:file.webkitRelativePath||file.name,text};
  };
  return prepareLocalRoomData(await read(a),b?await read(b):null);
}
// Direct import of an already-calculated transfer: no default cutoffs,
// level match or smoothing. Retain the original measurements for Studio edit.
export function prepareDirectLocalRoomProfile(raw){
  if(raw?.source!=="local"||raw.reference)throw new Error("Choose an existing transfer function file.");
  const preview=prepareRewRoomPreview(raw),profile=preview.profile;
  const notes=formatRewProcessingNotes(raw);
  const session=createRewEditSession(raw,{lower:Math.round(profile.freq[0]),upper:Math.round(profile.freq.at(-1)),smoothing:['0','0','0']},notes);
  if(!session)throw new Error("Unable to retain the original transfer data.");
  return {profile:{...profile,notes,rewEdit:session},warnings:rewPreviewWarnings(preview,profile)};
}
export async function pickDirectLocalRoomFile(win=window,doc=document){
  if(typeof win.showOpenFilePicker==="function"){
    try{
      const [handle]=await win.showOpenFilePicker({id:"hornresp-room-responses",types:[{description:"Transfer response",accept:{"text/plain":[".txt",".frd",".csv",".dat"]}}]});
      return handle?await handle.getFile():null;
    }catch(error){if(error?.name==="AbortError")return null;if(error?.name!=="SecurityError")throw error;}
  }
  return new Promise((resolve,reject)=>{
    const input=doc.createElement("input");input.type="file";input.accept=".txt,.frd,.csv,.dat,text/plain";input.hidden=true;doc.body.append(input);
    const finish=file=>{input.remove();resolve(file??null);};
    input.addEventListener("change",()=>finish(input.files?.[0]),{once:true});input.addEventListener("cancel",()=>finish(null),{once:true});
    try{input.click();}catch(error){input.remove();reject(error);}
  });
}
export function looksLikeAbsoluteSpl(response){
  const samples=decodeRewMagnitude(response).filter(([f,g])=>f>=1&&f<=20000&&finite(g));
  return samples.length>0&&(response.unit==='SPL'||response.unit==='dB SPL'||samples.filter(([,g])=>g>60).length/samples.length>=.9);
}
function responsePhase(response,grid){
  if(typeof response?.phase!=='string'||!response.phase)return null;
  try{
    const bytes=Uint8Array.from(atob(response.phase),c=>c.charCodeAt(0));
    if(bytes.length!==grid.length*4)return null;
    const view=new DataView(bytes.buffer);
    const samples=grid.map((_,i)=>view.getFloat32(i*4,false));
    return response.phaseConvention==='unwrapped'?samples.map(v=>finite(v)?v:null):unwrapDegrees(samples);
  }catch{return null;}
}
export function roomGainFromResponses(room,anechoic,{name='REW room gain'}={}){
  // REW may return the original spacing/smoothing for generated or imported
  // curves even if the requested spacing/smoothing was different.
  if(room?.smoothing&&anechoic?.smoothing&&room.smoothing!==anechoic.smoothing)
    throw new Error('The REW measurements have different smoothing. Match their smoothing before importing.');
  const a=decodeRewMagnitude(room),b=decodeRewMagnitude(anechoic);
  if([...a,...b].some(([f])=>!finite(f)))throw new Error('REW returned an invalid frequency grid.');
  // Use the in-room grid, preserving native samples if grids already match.
  // When they differ, interpolate B only inside its actual frequency span
  // on a log-frequency axis. Never extrapolate or fill undefined samples.
  const min=Math.max(1,a.find(([f])=>f>0)?.[0]??Infinity,b.find(([f])=>f>0)?.[0]??Infinity),max=Math.min(20000,a.at(-1)[0],b.at(-1)[0]);
  const records=[];
  const phaseA=responsePhase(room,a),phaseB=responsePhase(anechoic,b),bFreq=b.map(r=>r[0]);
  const relativePhase=[];
  let j=0;
  for(const [i,[f,m]] of a.entries()){
    if(f<min||f>max)continue;
    while(j<b.length-2&&b[j+1][0]<f)j++;
    const [lo,l]=b[j],[hi,h]=b[j+1];
    const sameFreq=(x,y)=>Math.abs(x-y)<=Math.max(1e-10,y*1e-10);
    let r;
    if(sameFreq(f,lo))r=l;
    else if(sameFreq(f,hi))r=h;
    else{
      if(!finite(l)||!finite(h)||!(lo>0&&hi>lo&&f>=lo&&f<=hi))
        throw new Error('The reference response contains a gap. No room gain was imported.');
      r=l+(h-l)*Math.log(f/lo)/Math.log(hi/lo);
    }
    if(!finite(m)||!finite(r))throw new Error('A measurement contains an undefined response. No room gain was imported.');
    records.push([f,m-r]);
    const pa=phaseA?.[i],pb=phaseB?interpolateRoomSample(bFreq,phaseB,f):null;
    relativePhase.push(finite(pa)&&finite(pb)?pa-pb:null);
  }
  if(records.length<2)throw new Error('The two measurements have no usable overlapping frequency span.');
  // Cap very large curves to the maximum supported profile samples. Retain
  // both endpoints and original values (no interpolated or outside samples).
  const indices=records.length>10000?Array.from({length:10000},(_,i)=>Math.round(i*(records.length-1)/9999)):records.map((_,i)=>i);
  const samples=indices.map(i=>records[i]),phaseDeg=indices.map(i=>relativePhase[i]);
  return {name,enabled:true,freq:samples.map(r=>r[0]),gainDb:samples.map(r=>r[1]),records:samples,...(phaseDeg.some(finite)?{phaseDeg}:{})};
}
// Fetch selected measurements once, then make all preview edits locally.
export async function readRewRoomMeasurements(a,b,{request=rewRoomRequest,onProgress=()=>{}}={}){
  if(!uuid(a?.id)||(b&&(!uuid(b.id)||a.id===b.id)))throw new Error('Choose valid, different measurements.');
  const items=await listRewMeasurements({request});
  const currentA=items.find(x=>x.id===a.id),currentB=b?items.find(x=>x.id===b.id):null;
  if(!currentA||(b&&!currentB))throw new Error('A selected measurement was removed from REW. Refresh and select again.');
  onProgress('Reading measurements from REW…');
  const url=id=>'/measurements/'+encodeURIComponent(id)+'/frequency-response?unit=SPL&smoothing=None&ppo=96';
  const [room,reference]=await Promise.all([request(url(currentA.id)),currentB?request(url(currentB.id)):null]);
  const name=('REW · '+currentA.title+(currentB?' / '+currentB.title:'')).slice(0,180);
  return {room,reference,name,currentA,currentB};
}
export async function importRewRoomGain(a,b,options={}){
  if(a?.id===b?.id||!b)throw new Error('Choose two different measurements.');
  const {room,reference,currentA,currentB}=await readRewRoomMeasurements(a,b,options);
  return roomGainFromResponses(room,reference,{name:('REW room gain · '+currentA.title+' / '+currentB.title).slice(0,180)});
}
// Fractional-octave magnitude smoothing: integrate linear squared pressure
// over logarithmic frequency, using the actual sample spacing. No phase,
// frequency, or source measurement edits and no inferred samples outside data.
// Multiscale log-frequency smoothing. A fixed feature guide identifies
// coherent peaks/nulls independently of the variable ripple filter.
// It is deliberately not a claim about which features are physically real.
export const SMART_SMOOTH_DEFAULTS=Object.freeze({ripple:50,preserve:50});
// Estimate rather than guess a fixed default. A fine-scale second
// difference quantifies rapid ripple; broader local prominence protects
// stronger modal features. All tuning values stay user-adjustable.
export function estimateSmartSettings(points){
  const valid=points?.filter(([f,g])=>f>0&&finite(f)&&finite(g))??[];
  if(valid.length<4)return {...SMART_SMOOTH_DEFAULTS};
  const f=valid.map(r=>r[0]),v=valid.map(r=>r[1]),lo=Math.log2(f[0]),hi=Math.log2(f.at(-1)),count=Math.floor((hi-lo)*48)+1;
  if(count<25)return {...SMART_SMOOTH_DEFAULTS};
  const samples=Array.from({length:count},(_,i)=>interpolateRoomSample(f,v,2**(lo+i/48)));
  const fine=[],broad=[];
  for(let i=12;i<count-12;i++){
    if([samples[i],samples[i-3],samples[i+3],samples[i-12],samples[i+12]].some(x=>!finite(x)))continue;
    fine.push(Math.abs(samples[i]-(samples[i-3]+samples[i+3])/2));
    broad.push(Math.abs(samples[i]-(samples[i-12]+samples[i+12])/2));
  }
  if(fine.length<5)return {...SMART_SMOOTH_DEFAULTS};
  const q=(a,p)=>[...a].sort((x,y)=>x-y)[Math.round((a.length-1)*p)];
  const small=q(fine,.5),ripple=q(fine,.75),prominence=Math.max(0,q(broad,.95)-ripple);
  const clamp=(v,l,h)=>Math.round(Math.max(l,Math.min(h,v)));
  return {ripple:clamp(20+15*small+12*ripple,15,90),
    preserve:clamp(42+7*prominence-3*small,25,95)};
}
// Initialize once per editor curve. A manual value, or any prior initialized
// value, survives toggling smoothing modes and changing other settings.
export function initializeSmartSettings(state,points,{reset=false}={}){
  if(state.initialized&&!reset)return state;
  return {initialized:true,values:estimateSmartSettings(points)};
}
export function smartSmoothMagnitude(points,{ripple=50,preserve=50}={}){
  const clamp=v=>Math.max(0,Math.min(100,finite(v)?v:50));
  ripple=clamp(ripple);preserve=clamp(preserve);
  if(points.length<3)return points.map(r=>[...r]);
  if(points.some(([f,g],i)=>!finite(f)||!finite(g)||(i&&f<=points[i-1][0])))throw new Error('Cannot smooth an invalid response.');
  const positive=points.filter(r=>r[0]>0);if(positive.length<3)return points.map(r=>[...r]);
  const f=positive.map(r=>r[0]),v=positive.map(r=>r[1]),start=Math.log2(f[0]),end=Math.log2(f.at(-1));
  const count=Math.max(3,Math.ceil((end-start)*96)+1),step=(end-start)/(count-1);
  const grid=Array.from({length:count},(_,i)=>interpolateRoomSample(f,v,i===0?f[0]:i===count-1?f.at(-1):2**(start+i*step)));
  // Fixed-scale analysis separates coherent structure from fine detail.
  // Neither the feature guide nor its salience mask depends on either slider.
  function filtered(data,center,sigma){
    const index=(center-start)/step,support=3*sigma;
    let sw=0,sx=0,sxx=0,sy=0,sxy=0;
    for(let j=Math.max(0,Math.ceil(index-support/step));j<=Math.min(count-1,Math.floor(index+support/step));j++){
      const x=start+j*step-center,y=data[j],w=Math.exp(-.5*(x/sigma)**2);
      sw+=w;sx+=w*x;sxx+=w*x*x;sy+=w*y;sxy+=w*x*y;
    }
    const determinant=sw*sxx-sx*sx;
    return determinant>1e-12?(sy*sxx-sx*sxy)/determinant:sw?sy/sw:data[Math.max(0,Math.min(count-1,Math.round(index)))];
  }
  const guide=grid.map((_,i)=>filtered(grid,start+i*step,.032));
  const baseline=guide.map((_,i)=>filtered(guide,start+i*step,.26));
  const residual=grid.map((g,i)=>Math.abs(g-guide[i])).sort((a,b)=>a-b);
  const noise=residual[Math.floor(residual.length*.5)]||0;
  const threshold=Math.max(.9,2.5*noise),full=Math.max(3.2,threshold*2.4);
  const smoothstep=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  const salience=guide.map((g,i)=>smoothstep((Math.abs(g-baseline[i])-threshold)/(full-threshold)));
  // Feature shoulders receive protection too, smoothly tapered away from
  // prominent extrema; isolated fine residuals are never added back.
  const radius=Math.ceil(.12/step),mask=salience.map((_,i)=>{
    let m=0;for(let j=Math.max(0,i-radius);j<=Math.min(count-1,i+radius);j++){
      m=Math.max(m,salience[j]*(1-smoothstep(Math.abs(j-i)*step/.13)));
    }return m;
  });
  const sigma=.032+.24*(ripple/100)**1.35;
  return points.map(([hz,g])=>{
    if(hz<=0)return [hz,g];
    const center=Math.log2(hz),q=Math.max(0,Math.min(count-1,(center-start)/step)),i=Math.floor(q),k=Math.min(count-1,i+1);
    const amount=(mask[i]+(mask[k]-mask[i])*(q-i))*(1-(1-preserve/100)**2);
    const base=filtered(grid,center,sigma),feature=filtered(grid,center,.032);
    return [hz,base+(feature-base)*amount];
  });
}
export function smoothRewMagnitude(points,octaves=0,smart=SMART_SMOOTH_DEFAULTS){
  if(octaves==='smart')return smartSmoothMagnitude(points,smart);
  if(!octaves)return points.map(r=>[...r]);
  if(!finite(octaves)||octaves<0||octaves>1)throw new Error('Invalid smoothing width.');
  if(points.length<2||points.some(([f,g],i)=>!finite(f)||!finite(g)||(i>0&&f<=points[i-1][0])))throw new Error('Cannot smooth an invalid response.');
  const valid=points.filter(([f])=>f>0);if(valid.length<2)return points.map(r=>[...r]);
  // Shift the power reference to prevent overflow at large absolute SPL.
  const peak=valid.reduce((v,r)=>Math.max(v,r[1]),-Infinity);
  const x=valid.map(r=>Math.log2(r[0])),power=valid.map(r=>10**((r[1]-peak)/10)),sum=[0];
  for(let i=1;i<x.length;i++)sum.push(sum[i-1]+(power[i-1]+power[i])*(x[i]-x[i-1])/2);
  function area(at){
    if(at<=x[0])return 0;if(at>=x.at(-1))return sum.at(-1);
    let lo=0,hi=x.length-1;while(hi-lo>1){const mid=(hi+lo)>>1;if(x[mid]<=at)lo=mid;else hi=mid;}
    const delta=at-x[lo],q=power[lo]+(power[hi]-power[lo])*delta/(x[hi]-x[lo]);
    return sum[lo]+delta*(power[lo]+q)/2;
  }
  return points.map(([f,g])=>{
    if(f<=0)return [f,g];const center=Math.log2(f),l=Math.max(x[0],center-octaves/2),r=Math.min(x.at(-1),center+octaves/2);
    const average=(area(r)-area(l))/(r-l);return [f,average>0?peak+10*Math.log10(average):g];
  });
}
function reencodeMagnitude(response,points){
  const bytes=new Uint8Array(points.length*4),view=new DataView(bytes.buffer);
  points.forEach((r,i)=>view.setFloat32(i*4,r[1],false));
  let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return {...response,magnitude:btoa(binary),smoothing:undefined};
}
export function prepareRewRoomPreview({room,reference,name,currentA,currentB,source},{smoothA=0,smoothB=0,smoothOutput=0,smartA=SMART_SMOOTH_DEFAULTS,smartB=SMART_SMOOTH_DEFAULTS,smartOutput=SMART_SMOOTH_DEFAULTS}={}){
  const rawA=decodeRewMagnitude(room),rawB=reference?decodeRewMagnitude(reference):null;
  const a=smoothRewMagnitude(rawA,smoothA,smartA),b=rawB?smoothRewMagnitude(rawB,smoothB,smartB):null;
  const warnings=[];
  if(source==='local'&&!reference&&looksLikeAbsoluteSpl(room))warnings.push('This looks like absolute SPL rather than relative gain. Verify the file before saving.');
  const isReference=t=>/\banechoic\b|\bnear[ -]?field\b|\bnf\b/i.test(t??'');
  const isListening=t=>/\blistening[ -]?position\b|\blpos\b|\bin[ -]?room\b/i.test(t??'');
  if(reference&&isReference(currentA?.title)&&isListening(currentB?.title))warnings.push('The selected names suggest A and B may be reversed. A should be the in-room or listening-position response; B the matching reference.');
  if(reference&&room.smoothing&&reference.smoothing&&room.smoothing!==reference.smoothing)warnings.push('The original REW traces use different smoothing.');
  if(b&&(smoothA!==smoothB||(smoothA==='smart'&&JSON.stringify(smartA)!==JSON.stringify(smartB))))warnings.push('Different input smoothing may introduce artifacts in the ratio.');
  let profile;
  if(b){
    profile=roomGainFromResponses(reencodeMagnitude(room,a),reencodeMagnitude(reference,b),{name});
  }else{
    const phase=responsePhase(room,a),all=a.map((r,i)=>({r,phase:phase?.[i]})).filter(({r})=>r[0]>=1&&r[0]<=20000);
    if(all.length<2||all.some(({r})=>!r.every(finite)))throw new Error('The selected transfer function contains no usable continuous response.');
    const samples=all.length>10000?Array.from({length:10000},(_,i)=>all[Math.round(i*(all.length-1)/9999)]):all;
    profile={name,enabled:true,freq:samples.map(x=>x.r[0]),gainDb:samples.map(x=>x.r[1]),records:samples.map(x=>x.r)};
    if(samples.some(x=>finite(x.phase)))profile.phaseDeg=samples.map(x=>finite(x.phase)?x.phase:null);
  }
  // Save the actual smoothed values; the graph and file must agree.
  const unsmoothedProfile=profile;
  if(smoothOutput){const records=smoothRewMagnitude(profile.records,smoothOutput,smartOutput);profile={...profile,records,gainDb:records.map(r=>r[1])};}
  const matchProfile=b?roomGainFromResponses(reencodeMagnitude(room,a),reencodeMagnitude(reference,b),{name}):null;
  return {a,b,rawA,rawB,aPhase:responsePhase(room,a),bPhase:b?responsePhase(reference,b):null,profile,warnings,matchProfile,unsmoothedProfile};
}
// A shape-normalization suggestion, NOT an absolute acoustic calibration.
// Favor a strong, flat upper-passband overlap. Use robust statistics across
// a third octave rather than normalizing to one potentially modal sample.
export function recommendRewMatch(preview){
  if(!preview?.b||!preview.matchProfile)return null;
  const p=preview.matchProfile,min=p.freq[0],max=p.freq.at(-1),span=Math.log2(max/min);
  if(span<.5)return null;
  const grids=[preview.a,preview.b,preview.rawA??preview.a,preview.rawB??preview.b]
    .map(points=>({f:points.map(r=>r[0]),v:points.map(r=>r[1])}));
  const peaks=grids.slice(2).map(g=>g.v.reduce((peak,v,i)=>g.f[i]>=min&&g.f[i]<=max&&finite(v)?Math.max(peak,v):peak,-Infinity));
  const quantile=(v,q)=>{const a=[...v].sort((x,y)=>x-y),i=(a.length-1)*q,l=Math.floor(i);return a[l]+(a[Math.ceil(i)]-a[l])*(i-l);};
  const lowerIndex=(f,x)=>{let l=0,r=f.length;while(l<r){const m=(l+r)>>1;if(f[m]<x)l=m+1;else r=m;}return l;};
  const width=v=>quantile(v,.9)-quantile(v,.1);
  // Sample once at a common log grid. Candidates use actual sample density
  // and avoid the ends of the response as well as weak or steep reference data.
  const positions=Array.from({length:Math.floor((span-1/6)*24)+1},(_,i)=>min*2**(1/12+i/24));
  const traces=grids.map(g=>positions.map(f=>interpolateRoomSample(g.f,g.v,f)));
  const last=positions.length-1;
  const finePositions=Array.from({length:last*2+1},(_,i)=>min*2**(1/12+i/48));
  const fineTraces=grids.map(g=>finePositions.map(f=>interpolateRoomSample(g.f,g.v,f)));
  function candidate(pos,values,i,j,floors,target){
    const l=pos[i],h=pos[j],center=Math.sqrt(l*h),octaves=Math.log2(h/l);
    if(octaves<1/3-1e-8||grids.slice(0,2).some(g=>lowerIndex(g.f,h)-lowerIndex(g.f,l)<3))return null;
    const samples=values.map(v=>v.slice(i,j+1));
    if(samples.some(v=>v.some(x=>!finite(x)))||samples[2].some(v=>v<floors[0])||samples[3].some(v=>v<floors[1]))return null;
    const [av,bv]=samples,diff=av.map((v,k)=>v-bv[k]);
    const variation=width(diff),bVar=width(bv),aVar=width(av);
    if(variation>4||bVar>Math.min(14,Math.max(7,5*octaves))||aVar>Math.min(14,Math.max(9,7*octaves)))return null;
    const score=variation+.2*bVar+.1*aVar+1.5*(1-Math.log2(center/min)/span)+(l<500?.6:0);
    const offset=(diff.reduce((a,b)=>a+b,0)-(diff[0]+diff.at(-1))/2)/(diff.length-1);
    return {center,lower:l,upper:h,offset,variation,score,alignmentError:Math.abs(offset-target)};
  }
  // Coarse-to-fine: scan widest ranges first, then validate and refine a
  // few leading candidates against twice the sampling resolution. Fixed
  // neighbourhoods bound refinement cost regardless of original data size.
  for(const threshold of [200,100,min]){
    const first=positions.findIndex(f=>f>=threshold);if(first<0||last-first<8)continue;
    const bandPeaks=traces.slice(2).map(trace=>quantile(trace.slice(first).filter(finite),.95));
    const floors=bandPeaks.map((peak,i)=>Math.max(peaks[i]-30,peak-15));
    // Robust full-passband target, not the offset of the smoothest local
    // region. All frequencies have equal log-frequency weight; exclude
    // weak reference/room samples and Winsorize unusually large differences.
    const globalDiff=finePositions.flatMap((f,i)=>f>=threshold&&fineTraces.every(t=>finite(t[i]))&&fineTraces[2][i]>=floors[0]&&fineTraces[3][i]>=floors[1]?[fineTraces[0][i]-fineTraces[1][i]]:[]);
    if(globalDiff.length<8)continue;
    const qlo=quantile(globalDiff,.1),qhi=quantile(globalDiff,.9),target=globalDiff.reduce((sum,v)=>sum+Math.max(qlo,Math.min(qhi,v)),0)/globalDiff.length;
    const rank=c=>Math.max(0,c.alignmentError-.25);
    let fallback=null;
    const widths=[];for(let n=last-first;n>=8;n-=4)widths.push(n);if(widths.at(-1)!==8)widths.push(8);
    for(const n of widths){
      const best=[];
      for(let i=first;i+n<=last;i++){
        const c=candidate(positions,traces,i,i+n,floors,target);if(!c)continue;
        best.push({i,j:i+n,score:c.score,alignmentError:c.alignmentError});best.sort((a,b)=>rank(a)-rank(b)||a.score-b.score);if(best.length>3)best.pop();
      }
      if(!best.length)continue;
      let refined=null,bestLength=-1;
      for(const seed of best){
        const lowerLimit=Math.max(first*2,seed.i*2-4),upperLimit=Math.min(finePositions.length-1,seed.j*2+4);
        for(let i=lowerLimit;i<=Math.min(upperLimit-16,seed.i*2+4);i++){
          for(let j=Math.max(i+16,seed.j*2-4);j<=upperLimit;j++){
            const c=candidate(finePositions,fineTraces,i,j,floors,target);
            if(c&&(!refined||rank(c)<rank(refined)-1e-8||Math.abs(rank(c)-rank(refined))<1e-8&&(j-i>bestLength||j-i===bestLength&&c.score<refined.score))){refined=c;bestLength=j-i;}
          }
        }
      }
      if(refined){
        if(!fallback||rank(refined)<rank(fallback)-1e-8||Math.abs(rank(refined)-rank(fallback))<1e-8&&refined.upper/refined.lower>fallback.upper/fallback.lower)fallback=refined;
        if(refined.alignmentError<=.25)return refined;
      }
    }
    if(fallback)return fallback;
  }
  return null;
}
// Prefer a reliable band; fall back to an interior point only when the
// measurements do not support a broad match. No offset is applied on load.
export function recommendRewAutoMatch(preview){
  const band=recommendRewMatch(preview);
  if(band&&Math.ceil(band.lower)<Math.floor(band.upper))return {...band,method:'range'};
  if(!preview?.b||!preview.matchProfile)return null;
  const p=preview.matchProfile,lo=p.freq[0],hi=p.freq.at(-1),span=Math.log2(hi/lo);
  const af=preview.a.map(r=>r[0]),av=preview.a.map(r=>r[1]),bf=preview.b.map(r=>r[0]),bv=preview.b.map(r=>r[1]);
  const aPeak=av.reduce((v,g)=>Math.max(v,g),-Infinity),bPeak=bv.reduce((v,g)=>Math.max(v,g),-Infinity);
  let best=null;
  for(let i=1;i<p.freq.length-1;i++){
    const f=Math.round(p.freq[i]);if(f<=lo||f>=hi)continue;
    const a=interpolateRoomSample(af,av,f),b=interpolateRoomSample(bf,bv,f),offset=interpolateRoomSample(p.freq,p.gainDb,f);
    if(![a,b,offset].every(finite)||a<aPeak-35||b<bPeak-15)continue;
    const variation=Math.max(Math.abs(p.gainDb[i]-p.gainDb[i-1]),Math.abs(p.gainDb[i]-p.gainDb[i+1]));
    if(variation>6)continue;
    const score=variation+3*(1-Math.log2(f/lo)/span);
    if(!best||score<best.score)best={method:'point',center:f,offset,score};
  }
  return best;
}
// Average each response on the same logarithmic frequency interval (dB).
// Integrate piecewise-linear interpolation on the actual measurement grid,
// so unequal sample density cannot bias the reference offset.
export function matchRewRange(preview,lower,upper){
  if(!preview?.b||![lower,upper].every(finite)||lower<=0||upper<=lower)
    throw new Error('Choose a valid matching range.');
  function mean(points){
    const f=points.map(r=>r[0]),v=points.map(r=>r[1]);
    if(lower<f[0]||upper>f.at(-1))throw new Error('The matching range must be within both measurements.');
    const samples=[lower,...f.filter(hz=>hz>lower&&hz<upper),upper].map(hz=>[hz,interpolateRoomSample(f,v,hz)]);
    if(samples.some(r=>!finite(r[1])))throw new Error('The matching range contains undefined values.');
    let area=0;
    for(let i=1;i<samples.length;i++)area+=(samples[i-1][1]+samples[i][1])/2*Math.log(samples[i][0]/samples[i-1][0]);
    return area/Math.log(upper/lower);
  }
  const a=mean(preview.a),b=mean(preview.b);
  return {a,b,offset:a-b};
}
// Build each operation before touching controls. A failed combined match
// leaves both the user's existing frequency selection and level untouched.
export function planRewMatching(preview,action,{selection=null}={}){
  if(!preview?.b||!preview.matchProfile)throw new Error('Level matching requires two measurements.');
  if(!['range','level','match'].includes(action))throw new Error('Unknown matching action.');
  let selected=selection,range=null;
  if(action==='range'||action==='match'){
    const recommendation=recommendRewAutoMatch(preview);
    if(recommendation?.method!=='range'){
      throw new Error(recommendation?.method==='point'
        ?'No reliable matching range found. Try matching at '+fmt(recommendation.center)+' Hz or choose a range manually.'
        :'No reliable matching range found. Choose a frequency or range manually.');
    }
    range={method:'range',lower:Math.ceil(recommendation.lower),upper:Math.floor(recommendation.upper)};
    selected=range;
  }
  let level=null;
  if(action!=='range'){
    const full=!selected,p=preview.matchProfile;
    if(full)selected={method:'range',lower:p.freq[0],upper:p.freq.at(-1)};
    if(selected.method==='range'){
      const {lower,upper}=selected,m=matchRewRange(preview,lower,upper);
      const description=full?'Full overlap '+fmt(lower)+'–'+fmt(upper)+' Hz':'Reference mean matched across '+fmt(lower)+'–'+fmt(upper)+' Hz (A '+m.a.toFixed(2)+' dB, B '+m.b.toFixed(2)+' dB)';
      level={offset:m.offset,label:description,full};
    }else if(selected.method==='point'){
      const value=interpolateRoomSample(p.freq,p.gainDb,selected.frequency);
      if(!finite(value))throw new Error('Choose a matching frequency within the measured overlap.');
      level={offset:value,label:'Reference matched at '+fmt(selected.frequency)+' Hz',full:false};
    }else throw new Error('Choose a matching frequency or range.');
    if(!finite(level.offset))throw new Error('Unable to calculate a valid level offset.');
    level.offset=Number(level.offset.toFixed(2));
  }else{
    // Validate the rounded recommendation before offering it as a selection.
    matchRewRange(preview,range.lower,range.upper);
  }
  return {range,level};
}

export function rewPreviewWarnings(preview,adjusted,offset=0){
  const warnings=[...preview.warnings];
  const max=adjusted.gainDb.reduce((v,g)=>Math.max(v,Math.abs(g)),0);
  if(max>35)warnings.push('Large relative gain/loss (over 35 dB). Verify reference nulls, level and noise floor.');
  if(Math.abs(offset)>12)warnings.push('Reference offset exceeds 12 dB. Confirm your measurement level and distance.');
  if(preview.b&&preview.b.some((p,i,a)=>i>0&&i<a.length-1&&p[0]>=adjusted.freq[0]&&p[0]<=adjusted.freq.at(-1)&&Math.min(a[i-1][1],a[i+1][1])-p[1]>12))warnings.push('A narrow reference null may make division unreliable.');
  return warnings;
}
// Bounds are selected within measured overlap. Add interpolated boundary
// samples rather than extrapolating or changing the underlying measurement.
export function rewPreviewDisplayBounds(profile,view=null,{picking=false,allowSub10=true}={}){
  const min=snapMeasuredAxisFrequency(Math.max(allowSub10?1:10,profile.freq[0]),'min',allowSub10),max=snapMeasuredAxisFrequency(profile.freq.at(-1),'max',allowSub10);
  if(!(max>min))return null;
  if(!picking&&view){
    const from=snapMeasuredAxisFrequency(Math.max(min,view.min),'min',allowSub10),to=snapMeasuredAxisFrequency(Math.min(max,view.max),'max',allowSub10);
    if(to>from)return {min:from,max:to};
  }
  return {min,max};
}
export function adjustRewRoomProfile(profile,{lower=profile.freq[0],upper=profile.freq.at(-1),offset=0}={}){
  if(![lower,upper,offset].every(finite)||lower<profile.freq[0]||upper>profile.freq.at(-1)||lower>=upper)
    throw new Error('Choose a valid lower and upper frequency within the measured range.');
  const all=[lower,...profile.freq.filter(f=>f>lower&&f<upper),upper];
  const freq=all.length>10000?Array.from({length:10000},(_,i)=>all[Math.round(i*(all.length-1)/9999)]):all;
  const gainDb=freq.map(f=>interpolateRoomSample(profile.freq,profile.gainDb,f)-offset);
  const phaseDeg=profile.phaseDeg?freq.map(f=>interpolateRoomSample(profile.freq,profile.phaseDeg,f)):null;
  return {...profile,freq,gainDb,records:freq.map((f,i)=>[f,gainDb[i]]),...(phaseDeg?{phaseDeg}:{})};
}
const REW_IMPORT_PREFS_KEY='hornresp.rew.import-preferences.v1';
const DEFAULT_REW_IMPORT_PREFS=Object.freeze({lower:10,upper:2000,transferSmoothing:'0',matchMethod:'point'});
export function normalizeRewImportPreferences(value){
 const frequency=(v,fallback)=>v==='edge'?'edge':finite(v)&&v>=1&&v<=20000?Math.round(v):fallback;
 const mode=value?.transferSmoothing,validSmoothing=['0','smart',...[48,24,12,6,3,2,1].map(n=>String(1/n))];
 return {lower:frequency(value?.lower,10),upper:frequency(value?.upper,2000),transferSmoothing:validSmoothing.includes(mode)?mode:'0',matchMethod:value?.matchMethod==='range'?'range':'point'};
}
export function defaultRewFrequencyBounds(profile,prefs=DEFAULT_REW_IMPORT_PREFS){
 const min=Math.max(1,Math.round(profile.freq[0])),max=Math.round(profile.freq.at(-1));
 const p=normalizeRewImportPreferences(prefs);
 const lower=Math.min(Math.max(min,p.lower==='edge'?min:p.lower),Math.max(min,max-1));
 const upper=Math.min(max,Math.max(lower+1,p.upper==='edge'?max:p.upper));
 return {lower,upper};
}
export function rememberRewBound(profile,kind,value){
 const edge=kind==='lower'?Math.max(1,Math.round(profile.freq[0])):Math.round(profile.freq.at(-1));
 return value===edge?'edge':Math.round(value);
}
export function defaultRewLowerFrequency(profile){return defaultRewFrequencyBounds(profile).lower;}
export function rewFrequencyEndpointLabel(f){
 const hz=f<10&&Number.isInteger(f*2)?f:Math.round(f);return hz>=1000?String(hz/1000)+'k':String(hz);
}
// Snap committed whole-Hz values inward to actual overlap. For paired
// endpoints, keep the other field unchanged rather than invert the range.
export function resolveRewFrequencyBounds(profile,lower,upper){
 const first=profile.freq[0],last=profile.freq.at(-1);
 return {lower:lower===Math.round(first)?first:lower,upper:upper===Math.round(last)?last:upper};
}
export function clampRewFrequency(value,first,last,{role='point',peer=null,roundedEdges=false}={}){
  const min=roundedEdges?Math.max(1,Math.round(first)):Math.ceil(first),max=roundedEdges?Math.round(last):Math.floor(last);if(!finite(value)||!finite(min)||!finite(max)||min>max)return null;
  let lo=min,hi=max;
  if(finite(peer)&&peer>=min&&peer<=max){
    if(role==='lower')hi=Math.max(lo,Math.min(hi,Math.floor(peer)-1));
    if(role==='upper')lo=Math.min(hi,Math.max(lo,Math.ceil(peer)+1));
  }
  return Math.max(lo,Math.min(hi,Math.round(value)));
}
function addRewSpinControls(container,input,unit){
  const spin=node('span',undefined,'hr-rew-spin');
  function increment(dir,fine){
    if(input.disabled||input.readOnly||!finite(input.valueAsNumber))return;
    dispatchNumericStep(input,()=>numericArrowNext(input,-dir,{fine}));
  }
  for(const [dir,caption,label] of [[1,'▴','Increase'],[-1,'▾','Decrease']]){
    const btn=node('button',undefined,'hr-rew-spin-button');btn.type='button';const icon=svgNode('svg',{viewBox:'0 0 12 8',width:10,height:7,'aria-hidden':'true'});icon.append(svgNode('path',{d:dir===1?'M2 6 L6 2 L10 6':'M2 2 L6 6 L10 2',fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linecap':'round','stroke-linejoin':'round'}));btn.append(icon);btn.title=label+' (Shift for fine adjustment)';btn.setAttribute('aria-label',label+' '+input.getAttribute('aria-label'));btn.addEventListener('click',e=>increment(dir,e.shiftKey));spin.append(btn);
  }
  input.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();e.stopPropagation();increment(e.key==='ArrowUp'?1:-1,e.shiftKey);}});
  container.append(spin);
}
function enableRewNumericWheel(input,unit){
  // Register the field's established policy with the shared app dispatcher.
  // The custom Studio spinner uses exactly the same direction/step engine.
  input.dataset.desktopWheelPolicy=unit==='smart'?'smart':unit==='dB'?'rew-db':'rew-hz';
}
// Keep the original API response in its compact encoded form, not the
// display or smoothed curves. Only the library owns this editing payload.
const REW_EDIT_VERSION=1;
const copyRewTrace=r=>{
  if(!r||!['SPL','dB SPL','dB'].includes(r.unit)||!finite(r.startFreq)||typeof r.magnitude!=='string'||!r.magnitude.length||r.magnitude.length>533336)return null;
  const custom=Array.isArray(r.frequencies);
  if(custom){if(r.frequencies.length>100000||r.frequencies.length<2||r.frequencies.some((f,i,a)=>!finite(f)||f<0||(i>0&&f<=a[i-1])))return null;
    try{decodeRewMagnitude(r);}catch{return null;}}
  else if(!(Number(r.ppo)>0)&&!(Number(r.freqStep)>0))return null;
  return {unit:r.unit,startFreq:r.startFreq,magnitude:r.magnitude,...(custom?{frequencies:[...r.frequencies]}:Number(r.ppo)>0?{ppo:Number(r.ppo)}:{ppo:0,freqStep:Number(r.freqStep)}),
    ...(typeof r.phase==='string'&&r.phase.length<=533336?{phase:r.phase,...(['wrapped','unwrapped'].includes(r.phaseConvention)?{phaseConvention:r.phaseConvention}:{})}:{}),...(typeof r.smoothing==='string'?{smoothing:r.smoothing.slice(0,40)}:{})};
};
const dataName=(d,fallback)=>String(d?.title??fallback).slice(0,120);
const smoothingValue=v=>v==='smart'?'smart':finite(Number(v))&&Number(v)>=0&&Number(v)<=1?String(Number(v)):'0';
const settingsValue=v=>Math.max(0,Math.min(100,finite(Number(v))?Math.round(Number(v)):50));
const smartSettings=v=>({ripple:settingsValue(v?.ripple),preserve:settingsValue(v?.preserve)});
/** Compact, reproducible description for a saved room profile. It reflects
 * applied processing, not uncommitted match fields or graph-only view state. */
export function formatRewProcessingNotes(raw,{offset=0,matchChoice=null,smoothing=[],smart=[]}={}){
  const two=!!raw?.reference,lines=[];
  const inputName=(value,fallback)=>String(value?.title??fallback).replace(/\s+/g,' ').trim().slice(0,120);
  if(two){lines.push('A: '+inputName(raw.currentA,'In-room response'),'B: '+inputName(raw.currentB,'Reference'));}
  else lines.push('Transfer: '+inputName(raw?.currentA,'REW measurement'));
  const db=Number(offset)||0,dbLabel=(db>0?'+':'')+Number(db.toFixed(2))+' dB';
  if(two){
    let match=String(matchChoice??'');
    if(match){
      match=match.replace(/^Auto: /,'Auto · ').replace('Reference mean matched across ','Range ').replace('Reference matched at ','Frequency ').replace(/ \(A .*? dB, B .*? dB\)$/,'');
      lines.push('Level match: '+match+' · B '+dbLabel);
    }else lines.push(db===0?'Level match: None':'Level match: Manual offset · B '+dbLabel);
  }
  const smoothingLabel=(value,tuning)=>{
    if(value==='smart'){const t=smartSettings(tuning);return 'Smart (Ripple '+t.ripple+', Preserve '+t.preserve+')';}
    const n=Number(value);if(!finite(n)||n<=0)return null;
    const denominator=Math.round(1/n);return denominator===1?'1 octave':'1/'+denominator+' octave';
  };
  const modes=(two?[0,1,2]:[2]).flatMap(i=>{const name=smoothingLabel(smoothing[i],smart[i]);return name?[['A','B','Transfer'][i]+' '+name]:[];});
  lines.push('Smoothing: '+(modes.length?modes.join(' · '):'None'));
  return lines.join('\n');
}
export function createRewEditSession(raw,settings={},processingNotes=''){
  const room=copyRewTrace(raw?.room),reference=raw?.reference?copyRewTrace(raw.reference):null;
  if(!room||(raw?.reference&&!reference))return null;
  const numberOrNull=x=>x===null||x===''||!finite(Number(x))?null:Number(x);
  return {version:REW_EDIT_VERSION,raw:{room,reference,name:String(raw.name??'REW transfer function').slice(0,180),...(raw.source==='local'?{source:'local'}:{}),
    currentA:{title:dataName(raw.currentA,reference?'A · In-room response':'Saved transfer function')},
    ...(reference?{currentB:{title:dataName(raw.currentB,'B · Reference')}}:{})},
    settings:{lower:numberOrNull(settings.lower),upper:numberOrNull(settings.upper),offset:numberOrNull(settings.offset)??0,
      matchMode:settings.matchMode==='range'?'range':'point',matchFrequency:numberOrNull(settings.matchFrequency),matchLow:numberOrNull(settings.matchLow),matchHigh:numberOrNull(settings.matchHigh),
      matchChoice:typeof settings.matchChoice==='string'?settings.matchChoice.slice(0,240):null,
      ...(settings.matchSelectionExplicit&&typeof settings.matchSelectionExplicit==='object'?{matchSelectionExplicit:{point:settings.matchSelectionExplicit.point===true,range:settings.matchSelectionExplicit.range===true}}:{}),
      smoothing:[0,1,2].map(i=>smoothingValue(settings.smoothing?.[i])),smart:[0,1,2].map(i=>smartSettings(settings.smart?.[i])),smartInitialized:[0,1,2].map(i=>Boolean(settings.smartInitialized?.[i]??(settings.smoothing?.[i]==='smart'||settings.smart?.[i]?.ripple!==undefined&&settings.smart?.[i]?.ripple!==50||settings.smart?.[i]?.preserve!==undefined&&settings.smart?.[i]?.preserve!==50)))},
    processingNotes:String(processingNotes??'').slice(0,2000)};
}
export function validateRewEditSession(session){
  if(session?.version!==REW_EDIT_VERSION)return null;
  return createRewEditSession(session.raw,session.settings,session.processingNotes);
}
const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
const fmt=n=>Number(n.toPrecision(7)).toString();
const svgNode=(tag,atts={},text)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(atts))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;};
// Phase display is a view of the existing measured/unwrapped samples. It
// never creates a phase curve for magnitude-only sources or bridges gaps.
const rewPhaseInfo={
  'hr-rew-a-phase':{label:'A phase',color:'#cf7655'},
  'hr-rew-b-phase':{label:'B phase',color:'#428cc7'},
  'hr-rew-t-phase':{label:'Transfer phase',color:'#40a888'}
};
export function makeRewPhaseTrace(cls,points,phaseDeg,mode='wrapped'){
  if(!Array.isArray(phaseDeg)||phaseDeg.length!==points?.length||!phaseDeg.some(finite))return null;
  return {cls,points:points.map(([f],i)=>[f,finite(phaseDeg[i])?phaseDeg[i]:null]),phaseAxis:true,phaseMode:mode==='unwrapped'?'unwrapped':'wrapped',unit:mode==='unwrapped'?'deg':'°',dash:'5 4'};
}
export function rewPhaseDisplayValue(value,mode){return finite(value)?(mode==='wrapped'?wrapDegrees(value):value):null;}
export function rewPhasePathPoints(points,mode){
  if(mode!=='wrapped')return points.map(([f,v])=>[f,finite(v)?v:null]);
  const out=[];let previous=null;
  for(const [f,raw] of points){
    if(!finite(raw)){out.push([f,null]);previous=null;continue;}
    if(previous&&f>previous.f&&raw!==previous.raw){
      const delta=raw-previous.raw,sign=Math.sign(delta);
      if(sign<0&&wrapDegrees(previous.raw)===-180)out.push([previous.f,null],[previous.f,180]);
      // Split the line at a true wrap boundary, on the same log-frequency
      // interpolation used by the graph. Never interpolate across a gap.
      const boundary=sign>0?180+360*(Math.floor((previous.raw-180)/360)+1):180+360*(Math.ceil((previous.raw-180)/360)-1);
      const count=sign>0&&boundary<=raw?Math.floor((raw-boundary)/360)+1:sign<0&&boundary>raw?Math.ceil((boundary-raw)/360):0;
      if(count>32)out.push([f,null]);else for(let k=0;k<count;k++){
        const edge=boundary+sign*360*k,t=(edge-previous.raw)/delta;
        const cross=previous.f*(f/previous.f)**t;
        out.push([cross,sign*180],[cross,null],[cross,-sign*180]);
      }
    }
    out.push([f,wrapDegrees(raw)]);previous={f,raw};
  }
  return out;
}
export function rewPhaseAxisBounds(series,min,max,mode,manual=null){
  if(manual&&finite(manual.min)&&finite(manual.max)&&manual.max>manual.min){
    const lo=mode==='wrapped'?Math.max(-180,manual.min):manual.min,hi=mode==='wrapped'?Math.min(180,manual.max):manual.max;
    if(hi>lo)return {min:lo,max:hi};
  }
  if(mode==='wrapped')return {min:-180,max:180};
  let extent=90;
  for(const s of series){
    const f=s.points.map(p=>p[0]),v=s.points.map(p=>p[1]);
    for(const [hz,phase] of s.points)if(hz>=min&&hz<=max&&finite(phase))extent=Math.max(extent,Math.abs(phase));
    for(const hz of [min,max]){const phase=interpolateRoomSample(f,v,hz);if(finite(phase))extent=Math.max(extent,Math.abs(phase));}
  }
  extent=Math.ceil(extent/90)*90;
  return {min:-extent,max:extent};
}
export function rewGraphContextData(series,min,max,signed=false){
  const names={'hr-rew-a':'A · In-room','hr-rew-b':'B · Reference (adjusted)','hr-rew-t':'Gain / loss relative to reference','hr-rew-raw':'Before transfer smoothing'};
  const frequencies=[...new Set(series.flatMap(s=>s.points.filter(([f,v])=>f>=min&&f<=max&&finite(v)).map(([f])=>f)))].sort((a,b)=>a-b);
  const unit=signed?'dB':'dB SPL';
  const traces=series.map(s=>{
    const exact=new Map(s.points);
    const phase=Array.isArray(s.phaseDeg)?new Map(s.points.map(([f],i)=>[f,s.phaseDeg[i]])):null;
    return {id:s.cls,label:s.phaseAxis?(rewPhaseInfo[s.cls]?.label??s.cls)+' ('+s.phaseMode+')':names[s.cls]??s.cls,unit:s.phaseAxis?'°':unit,values:frequencies.map(f=>s.phaseAxis?rewPhaseDisplayValue(exact.get(f),s.phaseMode):exact.get(f)??null),...(phase?{phaseValues:frequencies.map(f=>phase.get(f)??null)}:{})};
  });
  return {frequencies,traces,unit,visibleRange:[frequencies.length?0:-1,frequencies.length-1]};
}
let rewClipSerial=0;
function drawRewPlot(host,series,options,image=null){
  const {min,max,lower,upper,signed=false,matchBand=null,matchPoint=null,picking=false,vertical=null,phaseVertical=null,muted=new Set(),highlight=null,getValueFormat=()=> 'engineering',getGraphPrecision=()=>({})}=options;
  const exporting=!!image,w=image?.w??640,h=image?.h??340,l=exporting?52:68,r=exporting?(series.some(s=>s.phaseAxis)?58:16):18,t=exporting?13:11,b=exporting?29:23,pw=w-l-r,ph=h-t-b;
  // Trace visibility affects painting only; use every available trace for
  // automatic vertical bounds so comparison scales remain stable.
  const visible=series.filter(s=>!muted.has(s.cls)),axisSeries=series.filter(s=>!s.phaseAxis),phaseSeries=series.filter(s=>s.phaseAxis);
  const phaseMode=phaseSeries[0]?.phaseMode,degreeAxis=phaseSeries.length?rewPhaseAxisBounds(phaseSeries,min,max,phaseMode,phaseVertical):null;
  // Retain the actual visible curve samples for the shared right-click menu.
  // Different REW grids retain their own samples rather than inventing values.
  if(!exporting){host.rewGraphData=()=>rewGraphContextData(visible,min,max,signed);host.rewRenderForImage=(w,h)=>drawRewPlot(host,series,{...options,highlight:null},{w,h});
    for(const button of host.closest('.hr-rew-plot')?.querySelectorAll('[data-graph-image-resolution]')??[])button.disabled=false;}

  const vals=axisSeries.flatMap(s=>s.points.filter(p=>p[0]>=min&&p[0]<=max&&finite(p[1])).map(p=>p[1]));
  if(!vals.length)for(const s of axisSeries)for(const hz of [min,max]){const v=interpolateRoomSample(s.points.map(r=>r[0]),s.points.map(r=>r[1]),hz);if(finite(v))vals.push(v);}
  if(!vals.length)vals.push(-1,1);
  let lo=Infinity,hi=-Infinity;for(const v of vals){lo=Math.min(lo,v);hi=Math.max(hi,v);}
  const stepFor=span=>{const base=10**Math.floor(Math.log10(Math.max(1e-12,span/7)));return ([1,2,2.5,5,10].find(m=>span/(base*m)<=8)||10)*base;};
  let step=stepFor(signed?Math.max(10,2*Math.max(Math.abs(lo),Math.abs(hi))):Math.max(10,hi-lo));
  if(signed){hi=Math.max(step,Math.ceil(Math.max(Math.abs(lo),Math.abs(hi))/step)*step);lo=-hi;}
  else{lo=Math.floor(lo/step)*step;hi=Math.ceil(hi/step)*step;if(hi===lo){lo-=step;hi+=step;}}
  if(vertical&&finite(vertical.min)&&finite(vertical.max)&&vertical.max>vertical.min){lo=vertical.min;hi=vertical.max;step=stepFor(hi-lo);}
  const formatValue=(v,s)=>formatStandardGraphValue(v,s?.phaseAxis?(s.unit??'°'):'dB',{panel:s?.phaseAxis?'phase':signed?'rew-transfer':'rew-overlay',mode:getValueFormat(),precision:getGraphPrecision(),range:s?.phaseAxis&&degreeAxis?{low:degreeAxis.min,high:degreeAxis.max}:{low:lo,high:hi}});if(!exporting)host.rewFormatValue=formatValue;
  const x=f=>l+Math.log(f/min)/Math.log(max/min)*pw,y=v=>t+(hi-v)/(hi-lo)*ph,phaseY=v=>t+(degreeAxis.max-v)/(degreeAxis.max-degreeAxis.min)*ph;
  const svg=svgNode('svg',{viewBox:`0 0 ${w} ${h}`,'data-hz-min':min,'data-hz-max':max,'data-left':l,'data-right':w-r,'data-top':t,'data-bottom':h-b,'data-y-min':lo,'data-y-max':hi,...(degreeAxis?{'data-phase-min':degreeAxis.min,'data-phase-max':degreeAxis.max}:{}),tabindex:0,role:'img','aria-label':(signed?'Relative transfer function in dB, zero centered':'Overlaid in-room and reference SPL measurements')+(degreeAxis?'; '+phaseMode+' phase on right degree axis':'')});
  const line=(x1,y1,x2,y2,cls)=>svg.append(svgNode('line',{x1,y1,x2,y2,class:cls}));
  const label=(x,y,txt,anchor='middle')=>svg.append(svgNode('text',{x,y,'text-anchor':anchor,class:'hr-rew-axis-label'},txt));
  svg.append(svgNode('rect',{x:l,y:t,width:pw,height:ph,class:'hr-rew-plot-bg'}));
  // Shade excluded frequency regions in the measurement overlay.
  if(matchBand&&matchBand.every(finite)){
    const start=Math.max(min,matchBand[0]),end=Math.min(max,matchBand[1]);
    if(end>start)svg.append(svgNode('rect',{x:x(start),y:t,width:x(end)-x(start),height:ph,class:'hr-rew-match-band'}));
  }
  const gainTicks=standardVerticalTicks(lo,hi,7,step);
  for(const v of gainTicks){line(l,y(v),w-r,y(v),signed&&v===0?'hr-rew-zero':'hr-rew-grid');const tick=svgNode('text',{x:l-9,y:y(v)+4,'text-anchor':'end',class:'hr-rew-axis-label','data-y-tick':v},formatVerticalTick(v,verticalTickStep(gainTicks,lo,hi),{sign:signed}));svg.append(tick);}
  const tickLabel=f=>f>=1000?Number((f/1000).toPrecision(4))+'k':String(Number(f.toPrecision(4)));
  label(l,h-b+17,rewFrequencyEndpointLabel(min));label(w-r,h-b+17,rewFrequencyEndpointLabel(max));let lastX=l;
  for(let decade=Math.floor(Math.log10(min));decade<=Math.ceil(Math.log10(max));decade++)for(const m of [1,2,3,4,5,6,7,8,9]){
    const f=m*10**decade;if(f<min||f>max)continue;const xx=x(f);
    line(xx,t,xx,h-b,[1,2,5].includes(m)?'hr-rew-grid':'hr-rew-grid-minor');
    if((max/min<10||[1,2,5].includes(m))&&xx-lastX>40&&xx<w-r-40){label(xx,h-b+17,tickLabel(f));lastX=xx;}
  }
  svg.append(svgNode('rect',{x:l,y:t,width:pw,height:ph,class:'hr-rew-plot-border'}));
  svg.append(svgNode('text',{x:3,y:h-6,class:'hr-chart-label hr-axis-unit'},signed?'dB':'dB SPL'));
  const clipId='rew-plot-clip-'+(++rewClipSerial),defs=svgNode('defs'),clip=svgNode('clipPath',{id:clipId});clip.append(svgNode('rect',{x:l,y:t,width:pw,height:ph}));defs.append(clip);svg.append(defs);
  const layer=svgNode('g',{'clip-path':'url(#'+clipId+')'});svg.append(layer);
  for(const s of visible){
    let d='',open=false;
    const frequencies=s.points.map(r=>r[0]),magnitudes=s.points.map(r=>r[1]);
    const inputPoints=[[min,interpolateRoomSample(frequencies,magnitudes,min)],...s.points.filter(p=>p[0]>min&&p[0]<max),[max,interpolateRoomSample(frequencies,magnitudes,max)]];
    const points=s.phaseAxis?rewPhasePathPoints(inputPoints,s.phaseMode):inputPoints,scale=s.phaseAxis?phaseY:y;
    for(const [f,v] of points){if(!finite(v)){open=false;continue;}d+=(open?'L':'M')+x(f).toFixed(2)+' '+scale(v).toFixed(2)+' ';open=true;}
    const traceGroup=svgNode('g',{'data-graph-trace':s.cls,opacity:highlight&&highlight!==s.cls?.25:1});
    const attrs={d,fill:'none','vector-effect':'non-scaling-stroke',...(s.dash?{'stroke-dasharray':s.dash}:{})};
    traceGroup.append(svgNode('path',{...attrs,class:'hr-rew-trace '+s.cls}));layer.append(traceGroup);
  }
  // A single neutral dimmer covers the entire excluded area, preserving
  // the originals' hue and line style. Keep boundaries and cursor readable.
  for(const [a,z] of [[min,Math.min(max,lower)],[Math.max(min,upper),max]])if(z>a)svg.append(svgNode('rect',{x:x(a),y:t,width:x(z)-x(a),height:ph,class:'hr-rew-excluded-overlay','pointer-events':'none'}));
  // Draw markers over the grid and curves; they do not affect the data range.
  for(const cutoff of [lower,upper])if(cutoff>min&&cutoff<max)line(x(cutoff),t,x(cutoff),h-b,'hr-rew-cutoff-line');
  if(matchBand&&matchBand.every(finite)&&matchBand[1]>matchBand[0])for(const f of matchBand)if(f>=min&&f<=max)line(x(f),t,x(f),h-b,'hr-rew-match-line');
  if(finite(matchPoint)&&matchPoint>=min&&matchPoint<=max)line(x(matchPoint),t,x(matchPoint),h-b,'hr-rew-match-line');
  if(degreeAxis){
    // Keep the existing plot footprint and log-frequency coordinates. A
    // separate degree scale fits at the right border; labels sit just
    // inside it rather than moving either shared X axis.
    svg.append(svgNode('line',{x1:w-r,y1:t,x2:w-r,y2:h-b,class:'hr-rew-phase-axis-rule'}));
    const degreeTicks=phaseMode==='wrapped'?fixedVerticalTicks(degreeAxis.min,degreeAxis.max):standardVerticalTicks(degreeAxis.min,degreeAxis.max,7);
    for(const v of degreeTicks){
      const yy=phaseY(v);
      svg.append(svgNode('line',{x1:w-r-4,y1:yy,x2:w-r+3,y2:yy,class:'hr-rew-phase-axis-rule'}));
      svg.append(svgNode('text',{x:exporting?w-r+7:w-r-6,y:Math.max(t+9,Math.min(h-b-3,yy+4)),'text-anchor':exporting?'start':'end',class:'hr-rew-phase-axis-label','data-axis-zoom':'phase','data-phase-tick':v},formatVerticalTick(v,verticalTickStep(degreeTicks,degreeAxis.min,degreeAxis.max),{sign:true})+'°'));
    }
    if(!exporting)svg.append(svgNode('text',{x:w-r-6,y:t+23,'text-anchor':'end',class:'hr-rew-phase-axis-label hr-rew-phase-axis-caption'},phaseMode==='wrapped'?'Wrapped phase':'Unwrapped phase'));
    if(!exporting){const phaseZone=svgNode('rect',{x:w-r+1,y:0,width:r-1,height:t+ph,fill:'transparent',class:'hr-chart-axis-zoom','data-axis-zoom':'phase',tabindex:0,role:'button','aria-label':'Edit phase axis'});svg.append(phaseZone);}
  }
  if(exporting)return svg;
  const xZone=svgNode('rect',{x:l,y:h-b,width:pw,height:b,fill:'transparent',class:'hr-chart-axis-zoom hr-chart-axis-zoom-x','data-axis-zoom':'x',tabindex:0,role:'button','aria-label':'Edit shared frequency axis'});xZone.append(svgNode('title',{},'Wheel: shared upper frequency in clean steps. Shift-wheel: lower frequency. Double-click to edit.'));
  const yZone=svgNode('rect',{x:0,y:0,width:l,height:t+ph,fill:'transparent',class:'hr-chart-axis-zoom hr-chart-axis-zoom-y','data-axis-zoom':'y',tabindex:0,role:'button','aria-label':'Edit vertical axis'});yZone.append(svgNode('title',{},'Scroll Y-axis labels to zoom this graph. Double-click to edit vertical limits.'));const unitZone=svgNode('rect',{x:0,y:h-b,width:l-24,height:b,fill:'transparent',class:'hr-chart-axis-zoom hr-chart-axis-zoom-y','data-axis-zoom':'y',role:'presentation','aria-hidden':'true'});svg.append(xZone,yZone,unitZone);
  host.replaceChildren(svg);
  const probeSeries=visible.map(s=>({cls:s.cls,f:s.points.map(p=>p[0]),v:s.points.map(p=>p[1]),phaseAxis:s.phaseAxis,phaseMode:s.phaseMode,unit:s.unit,marker:traceMarkerKind({dash:s.dash,role:s.semanticRole})}));
  const probeNames={'hr-rew-a':'A · In-room','hr-rew-b':'B · Reference','hr-rew-t':'Transfer','hr-rew-raw':'Before smoothing'};
  const averages=probeSeries.map(s=>({...s,...restingGraphSummary(s.phaseAxis?'phase':signed?'rew-transfer':'rew-overlay',s.f,s.phaseAxis?s.v.map(v=>rewPhaseDisplayValue(v,s.phaseMode)):s.v,0,s.f.length-1,{unit:s.phaseAxis?s.unit:'dB',circular:s.phaseMode==='wrapped',domain:{min,max}})})).filter(s=>finite(s.value));
  host.rewLegendLayout?.(probeSeries.map(s=>({...s,values:s.v.map(v=>s.phaseAxis?rewPhaseDisplayValue(v,s.phaseMode):v).filter((_,i)=>s.f[i]>=min&&s.f[i]<=max),summary:averages.find(a=>a.cls===s.cls)?.value})),formatValue);
  let probe=null;
  host.rewProbe={
    clear(){probe?.remove();probe=null;host.rewReadout?.(null,averages);},
    show(hz){
      probe?.remove();probe=null;if(hz<min||hz>max){this.clear();return;}
      const values=probeSeries.map(s=>{const value=interpolateRoomSample(s.f,s.v,hz);return {...s,value:s.phaseAxis?rewPhaseDisplayValue(value,s.phaseMode):value};}).filter(s=>finite(s.value));
      host.rewReadout?.(hz,values);if(!values.length)return;
      const xx=x(hz);probe=svgNode('g',{class:'hr-rew-cursor','pointer-events':'none'});
      probe.append(svgNode('line',{x1:xx,x2:xx,y1:t,y2:h-b,class:'hr-rew-cursor-line'}));
      for(const s of values.filter(v=>v.marker!=='none'&&v.value>=(v.phaseAxis?degreeAxis.min:lo)&&v.value<=(v.phaseAxis?degreeAxis.max:hi)))probe.append(svgNode('circle',{cx:xx,cy:s.phaseAxis?phaseY(s.value):y(s.value),r:GRAPH_STANDARD.markers.radiusPx,class:'hr-rew-cursor-dot '+s.cls+' hr-cursor-'+s.marker,'data-cursor-marker':s.marker,'data-cursor-trace':s.cls}));
      svg.append(probe);
    }
  };host.rewReadout?.(null,averages);
}
// Both Tune and its nested help use the same anchored, modal-bounded
// surface as the Room Profile import help. Form values remain native.
let nextStudioPopover=0;
export function bindStudioPopover(dialog,trigger,panel,{focusOnOpen=null,onClose=null}={}){
  const surface=createMenuSurface(dialog.ownerDocument,{element:panel,role:"dialog"});
  if(!panel.id)panel.id="hr-studio-popover-"+(++nextStudioPopover);
  trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-controls",panel.id);trigger.setAttribute("aria-expanded","false");
  const isOpen=()=>!panel.hidden,position=()=>({anchor:trigger,boundary:dialog,placement:"below-end"});
  const reposition=()=>{if(isOpen())positionMenu(panel,position());};
  function close(restore=false){
    if(isOpen()){onClose?.();surface.close();}
    delete panel.dataset.studioPopoverOpen;
    trigger.setAttribute("aria-expanded","false");
    if(restore&&trigger.isConnected&&!trigger.disabled)trigger.focus({preventScroll:true});
  }
  function toggle(){
    if(isOpen()){close(true);return;}
    if(trigger.disabled||trigger.hidden)return;
    surface.openAt(position());panel.dataset.studioPopoverOpen="true";
    trigger.setAttribute("aria-expanded","true");(focusOnOpen??panel).focus({preventScroll:true});
  }
  const outside=event=>{if(isOpen()&&!panel.contains(event.target)&&!trigger.contains(event.target))close();};
  const escape=event=>{if(isOpen()&&event.key==="Escape"&&!event.defaultPrevented){
    // The open nested help receives the first Escape, not its parent.
    if(panel.querySelector('[data-studio-popover-open="true"]'))return;
    event.preventDefault();event.stopPropagation();close(true);
  }};
  trigger.addEventListener("click",toggle);
  dialog.addEventListener("pointerdown",outside,true);dialog.addEventListener("focusin",outside,true);dialog.addEventListener("keydown",escape,true);
  const win=dialog.ownerDocument.defaultView;
  win.addEventListener("resize",reposition);dialog.addEventListener("scroll",reposition,true);
  dialog.addEventListener("close",()=>{
    close();dialog.removeEventListener("pointerdown",outside,true);dialog.removeEventListener("focusin",outside,true);dialog.removeEventListener("keydown",escape,true);
    dialog.removeEventListener("scroll",reposition,true);win.removeEventListener("resize",reposition);
  },{once:true});
  return {close,isOpen};
}

export function showRewRoomGain(dialog,{apply,list=listRewMeasurements,read=readRewRoomMeasurements,editSession=null,localImport=false,localMode='one',getSyncTrace=()=>true,getValueFormat=()=>'engineering',getGraphPrecision=()=>({}),getAllowSub10=()=>false}){
  const saved=validateRewEditSession(editSession),offline=!!saved,local=localImport&&!offline;
  let importPrefs=normalizeRewImportPreferences(null);
  try{importPrefs=normalizeRewImportPreferences(JSON.parse(localStorage.getItem(REW_IMPORT_PREFS_KEY)||'null'));}catch{}
  function saveImportPref(key,value){if(offline)return;importPrefs=normalizeRewImportPreferences({...importPrefs,[key]:value});try{localStorage.setItem(REW_IMPORT_PREFS_KEY,JSON.stringify(importPrefs));}catch{}}

  const invoker=document.activeElement;
  dialog.replaceChildren();
  dialog.classList.remove('hr-rew-expanded');
  dialog.classList.toggle('hr-rew-offline',offline);
  const form=node('div',undefined,'hr-rew-room-form');
  const title=node('h2','Transfer Function Studio','hr-format-title');title.id='hr-rew-room-title';
  const titleBar=node('header',undefined,'hr-rew-studio-title');const context=node('span',offline?'Editing saved profile · sources locked':local?'Local files':'REW import','hr-rew-studio-context hr-format-secondary');titleBar.append(title,context);
  const intro=node('p','Choose how to import your room transfer function.','hr-format-secondary');
  const requirement=node('p','REW must be open with its HTTP API enabled in Preferences → API (port 4735). Allow local network access if requested.','editor-muted');
  const connectionHelp=node('details',undefined,'hr-rew-connection-help');connectionHelp.append(node('summary','REW connection'),requirement);connectionHelp.hidden=offline||local;
  const route=node('div',undefined,'hr-rew-routes');route.setAttribute('role','tablist');route.setAttribute('aria-label',local?'Local file import method':'REW import method');
  const fields=node('div',undefined,'hr-rew-selection');fields.hidden=true;
  const sourceCard=node('section',undefined,'hr-rew-studio-sources'),sourceTop=node('div',undefined,'hr-rew-source-header'),sourceRow=node('div',undefined,'hr-rew-source-row'),sourceActions=node('div',undefined,'hr-rew-source-actions');
  sourceTop.append(route,connectionHelp);sourceTop.hidden=offline||local;sourceRow.append(fields,sourceActions);sourceCard.append(node('h3','Measurement sources','hr-format-section-title'),sourceTop,sourceRow,intro);
  let folderEntries=[],individualEntries=[],localEntries=[],localSerial=0;
  const folderNotice=node('p','', 'hr-rew-local-folder-notice');folderNotice.hidden=true;folderNotice.setAttribute('role','status');
  const folderPicker=node('input');folderPicker.type='file';folderPicker.setAttribute('webkitdirectory','');folderPicker.webkitdirectory=true;folderPicker.multiple=true;folderPicker.hidden=true;
  const folderButton=node('button','Choose folder…');folderButton.type='button';folderButton.hidden=!local;folderButton.addEventListener('click',()=>folderPicker.click());
  if(local){sourceActions.prepend(folderButton,folderPicker);sourceCard.append(folderNotice);}
  const choose=(label)=>{
    const row=node(local?'div':'label',undefined,local?'hr-rew-local-file-row':undefined),select=node('select');
    select.setAttribute('aria-label',label);select.disabled=true;row.append(node('span',label));
    if(!local){row.append(select);fields.append(row);return {row,select};}
    const controls=node('div',undefined,'hr-rew-local-source-controls'),file=node('input'),browse=node('button','Browse…');
    file.type='file';file.accept='.txt,.frd,.csv,.dat,text/plain';file.hidden=true;browse.type='button';browse.setAttribute('aria-label','Browse file for '+label);
    browse.addEventListener('click',()=>file.click());
    file.addEventListener('change',()=>{
      const chosen=file.files?.[0];file.value='';if(!chosen)return;
      if(mdatSuffix.test(chosen.name)){folderNotice.textContent=MDAT_LOCAL_GUIDANCE;folderNotice.hidden=false;return;}
      if(!localResponseSuffix.test(chosen.name)){error.textContent='Choose a TXT, FRD, CSV or DAT response.';return;}
      const entry={file:chosen,path:chosen.name,id:'file:'+ ++localSerial};
      individualEntries.push(entry);refreshLocalChoices();select.value=entry.id;localSelectionChanged();
    });
    controls.append(select,browse,file);row.append(controls);fields.append(row);return {row,select,browse};
  };
  const a=choose('A · In-room response'),b=choose('B · Anechoic reference');
  function localFile(select){return localEntries.find(e=>e.id===select.value)?.file;}
  function refreshLocalChoices(){
    localEntries=[...folderEntries,...individualEntries];
    const occurrences=new Map();
    const options=localEntries.map(e=>{
      const n=(occurrences.get(e.path)||0)+1;occurrences.set(e.path,n);
      return {value:e.id,label:e.path+(n>1?' ('+n+')':'')};
    });
    for(const select of [a.select,b.select]){
      const selected=select.value;
      select.replaceChildren(new Option('Choose measurement file…',''),...options.map(e=>new Option(e.label,e.value)));
      select.value=options.some(e=>e.value===selected)?selected:'';
    }
  }
  function localSelectionChanged(){
    clearPreview();error.textContent='';feedback.textContent='';update();
  }
  folderPicker.addEventListener('change',()=>{
    const files=[...(folderPicker.files??[])];folderPicker.value='';if(!files.length)return;
    const result=listLocalRoomFiles(files);
    folderEntries=result.entries.map(e=>({...e,id:'folder:'+e.path}));
    refreshLocalChoices();localSelectionChanged();
    const count=result.entries.length;
    folderNotice.hidden=false;folderNotice.textContent=(count?count+' supported response file'+(count===1?'':'s')+' found.':'No TXT, FRD, CSV or DAT response files found.')+
      (result.mdat?' '+result.mdat+' MDAT file'+(result.mdat===1?'':'s')+' skipped. '+MDAT_LOCAL_GUIDANCE:'');
    folderButton.title=folderNotice.textContent;
  });
  const workspace=node('div',undefined,'hr-rew-workspace');workspace.hidden=true;
  const measurementLane=node('section',undefined,'hr-rew-studio-lane hr-rew-measurement-lane'),transferLane=node('section',undefined,'hr-rew-studio-lane hr-rew-output-lane');
  measurementLane.setAttribute('aria-label','Measurement preparation and overlay');transferLane.setAttribute('aria-label','Transfer output and graph');
  const number=(label,unit)=>{const row=node('label'),input=node('input');input.type='number';input.step='any';input.setAttribute('aria-label',label);const wrap=node('span',undefined,'hr-rew-number'),box=node('span',undefined,'hr-rew-input-box'+(unit==='Hz'?' hr-rew-hz-box':''));box.append(input);const field={row,input};
    addRewSpinControls(box,input,unit);
    if(unit==='Hz'){const pick=node('button','Pick','hr-rew-frequency-pick');pick.type='button';pick.title='Pick on graph (drag to set a range)';pick.setAttribute('aria-label','Pick '+label+' on graph');pick.setAttribute('aria-pressed','false');field.pick=pick;pick.addEventListener('click',()=>armPick(field));box.append(pick);}
    wrap.append(box,node('span',unit,'editor-muted'));row.append(node('span',label),wrap);enableRewNumericWheel(input,unit);return field;};
  const offset=number('B level offset','dB'),low=number('Output from','Hz'),high=number('Output to','Hz');
  const matchModeRow=node('label',undefined,'hr-rew-match-mode-row'),matchMode=node('select');matchMode.setAttribute('aria-label','Level match method');
  matchMode.append(new Option('Frequency','point'),new Option('Range','range'));matchModeRow.append(node('span','Match by'),matchMode);
  const match=number('Match frequency','Hz'),matchLow=number('Match from','Hz'),matchHigh=number('Match to','Hz');matchLow.row.hidden=matchHigh.row.hidden=true;
  const autoRange=node('button','Auto-set range'),autoLevel=node('button','Auto-set level'),autoMatch=node('button','Auto-set range & level');
  for(const b of [autoRange,autoLevel,autoMatch])b.type='button';
  autoRange.title='Choose a reliable matching interval; leave B level unchanged.';
  autoLevel.title='Match B to A over the selected frequency or range, or the full usable overlap if none is selected.';
  autoMatch.title='Choose a reliable matching range, then match B to A over that range.';
  const smoothing=node('div',undefined,'hr-rew-adjustments hr-rew-smoothing');
  let frame=0;
  const smoothPick=(label)=>{
    const row=node('div',undefined,'hr-rew-smooth-control'),select=node('select');select.setAttribute('aria-label',label);
    select.append(new Option('None','0'),...[48,24,12,6,3,2,1].map(n=>new Option(n===1?'1 octave':'1/'+n+' octave',String(1/n))),new Option('Smart','smart'));
    const labelNode=node('label');const shortLabel=label==='A smoothing'?'A · In-room':label==='B smoothing'?'B · Reference':'Transfer';labelNode.append(node('span',shortLabel),select);
    const tuning=node('div',undefined,'hr-rew-smart-inline hr-rew-context-popover hr-rew-smart-tuning');tuning.setAttribute('aria-label',label+' Smart tuning');
    const tuningHeader=node('header',undefined,'hr-rew-tuning-header'),tuningActions=node('div',undefined,'hr-rew-tuning-actions'),tuningFields=node('div',undefined,'hr-rew-tuning-fields');
    tuningHeader.append(node('strong','Smart smoothing','hr-format-section-title'),tuningActions);tuning.append(tuningHeader,tuningFields);
    const entry={row,select,tuning,smart:{...SMART_SMOOTH_DEFAULTS},smartInitialized:false,inputs:[]};
    for(const [name,key,description] of [['Ripple','ripple','Ripple smoothing: narrow to broad frequency scale'],['Preserve','preserve','Feature preservation: protection for peaks and nulls']]){
      const l=node('label'),input=node('input');input.type='number';input.min='0';input.max='100';input.step='1';input.inputMode='numeric';input.value=String(entry.smart[key]);input.title=description;input.setAttribute('aria-label',label+' '+description.split(':')[0]);l.append(node('span',name),input);tuningFields.append(l);entry.inputs.push({input,key});
      enableRewNumericWheel(input,'smart');
      input.addEventListener('input',()=>{const v=input.valueAsNumber;if(!finite(v))return;const n=Math.max(0,Math.min(100,Math.round(v)));input.value=String(n);entry.smart[key]=n;entry.smartInitialized=true;if(!frame)frame=requestAnimationFrame(()=>{frame=0;rebuild();});});
    }
    const question=node('button','?','hr-format-icon-button hr-help-button hr-rew-smart-help-button');question.type='button';question.setAttribute('aria-label','About '+label+' Smart smoothing');
    const helpPanel=node('div','Ripple smooths small, rapid fluctuations. Preserve keeps broader peaks and dips. Increasing Preserve does not bring back the raw ripple. Smart smoothing changes magnitude only.','hr-rew-context-popover hr-rew-smart-help-panel');helpPanel.setAttribute('aria-label','About Smart smoothing');
    const resetSmartButton=node('button','↻','hr-rew-smart-reset');resetSmartButton.type='button';resetSmartButton.title='Recalculate Smart defaults for this curve';resetSmartButton.setAttribute('aria-label','Reset '+label+' Smart defaults');entry.resetSmartButton=resetSmartButton;
    tuningActions.append(resetSmartButton,question);tuning.append(helpPanel);
    const tune=node('button','Tune','hr-rew-smart-tune');tune.type='button';tune.title='Adjust Smart '+label.toLowerCase();tune.setAttribute('aria-label','Tune '+label);
    row.append(labelNode,tune);smoothing.append(row);dialog.append(tuning);
    let helpPopup;
    const popup=bindStudioPopover(dialog,tune,tuning,{focusOnOpen:entry.inputs[0].input,onClose:()=>helpPopup?.close()});
    helpPopup=bindStudioPopover(dialog,question,helpPanel,{focusOnOpen:helpPanel});
    entry.setSmartAvailable=available=>{if(!available)popup.close();tune.disabled=!available;tune.dataset.available=String(available);};
    entry.setSmartAvailable(false);
    let lastWheel=0;
    select.addEventListener('wheel',event=>{const delta=event.deltaY||(event.shiftKey?event.deltaX:0);if(!delta||event.ctrlKey||event.metaKey||event.altKey)return;event.preventDefault();event.stopPropagation();const now=performance.now();if(now-lastWheel<95)return;lastWheel=now;const index=Math.max(0,Math.min(select.options.length-1,select.selectedIndex+(delta<0?1:-1)));if(index!==select.selectedIndex){select.selectedIndex=index;select.dispatchEvent(new Event('change',{bubbles:true}));}},{passive:false});
    return entry;
  };
  const smoothA=smoothPick('A smoothing'),smoothB=smoothPick('B smoothing'),smoothOut=smoothPick('Transfer smoothing');
  function resetSmart(p){p.smartInitialized=false;p.smart={...SMART_SMOOTH_DEFAULTS};for(const {input,key} of p.inputs)input.value=String(p.smart[key]);}
  const assistance=node('div',undefined,'hr-rew-assistance hr-rew-assistance-visible');assistance.append(autoRange,autoLevel,autoMatch);
  offset.input.step='0.01';offset.input.value='0';offset.input.inputMode='decimal';
  const offsetDraft=bindNumericDisplayDraft(offset.input,{quantity:'gain',unit:'dB'});
  for(const field of [low,high,match,matchLow,matchHigh]){field.input.step='1';field.input.inputMode='numeric';field.input.min='1';}
  const reset=node('button','Reset adjustments');reset.type='button';reset.title='Reset smoothing, matching and saved frequency range to import defaults';
  const titleActions=node('div',undefined,'hr-rew-title-actions');titleActions.append(context,reset);titleBar.append(titleActions);reset.hidden=true;
  const card=(heading)=>{const section=node('section',undefined,'hr-rew-process-card');section.append(node('h3',heading,'hr-format-section-title'));return section;};
  const matchCard=card('Measurement preparation'),transferCard=card('Transfer output');
  matchCard.classList.add('hr-rew-measurement-processing');transferCard.classList.add('hr-rew-transfer-processing');
  const matchPair=node('div',undefined,'hr-rew-field-pair'),matchBandFields=node('div',undefined,'hr-rew-field-pair hr-rew-match-band-fields'),matchActions=node('div',undefined,'hr-rew-match-actions');
  const matchNotice=node('small',undefined,'hr-rew-match-notice');matchNotice.setAttribute('role','status');matchNotice.setAttribute('aria-live','polite');matchNotice.hidden=true;
  const sourceSmoothing=node('div',undefined,'hr-rew-adjustments hr-rew-smoothing'),outputSmoothing=node('div',undefined,'hr-rew-adjustments hr-rew-smoothing');
  sourceSmoothing.append(smoothA.row,smoothB.row);outputSmoothing.append(smoothOut.row);
  matchPair.classList.add('hr-rew-match-mode-offset');
  const matchBounds=node('div',undefined,'hr-rew-bounds-pair');
  matchLow.row.firstChild.textContent='From';matchHigh.row.firstChild.textContent='To';
  matchBounds.append(matchLow.row,matchHigh.row);matchBounds.hidden=true;
  matchPair.append(matchModeRow,offset.row);matchBandFields.append(match.row,matchBounds);matchActions.append(assistance);
  const sourcesGroup=node('section',undefined,'hr-rew-source-group'),matchGroup=node('section',undefined,'hr-rew-match-group');
  sourcesGroup.append(node('h4','Source smoothing','hr-rew-processing-label'),sourceSmoothing);
  matchGroup.append(node('h4','Level matching','hr-rew-processing-label'),matchPair,matchBandFields,matchActions,matchNotice);
  matchCard.append(sourcesGroup,matchGroup);
  const rangeFields=node('div',undefined,'hr-rew-range-fields hr-rew-bounds-pair');low.row.firstChild.textContent='From';high.row.firstChild.textContent='To';rangeFields.append(low.row,high.row);
  const outputRange=node('section',undefined,'hr-rew-output-range'),outputSmooth=node('section',undefined,'hr-rew-output-smoothing');
  outputRange.append(node('h4','Output frequency range','hr-rew-processing-label'),rangeFields);
  outputSmooth.append(node('h4','Transfer smoothing','hr-rew-processing-label'),outputSmoothing);
  transferCard.append(outputRange,outputSmooth);
  let graphX=null,graphXHome=null;const axisWheel=createAxisWheelController();
  function makePlot(heading,specs){
    const panel=node('section',undefined,'hr-rew-plot hr-plot'),legend=node('div',undefined,'hr-plot-legend hr-retained-trace-legend'),chart=node('div',undefined,'hr-rew-figure'),header=node('div',undefined,'hr-plot-header'),readout=node('output',undefined,'hr-plot-readout');
    const plot={panel,legend,chart,readout,header,heading,muted:new Set(),vertical:null,phaseVertical:null,phaseMode:'wrapped',showPhase:false,highlight:null,specs:new Map()};
    header.append(node('h3',heading,'hr-plot-heading'),readout);
    legend.setAttribute('role','group');legend.setAttribute('aria-label',heading+' traces');
    for(const [id,label,color,phaseAxis=false] of specs){
      const set=on=>{if(on)plot.muted.delete(id);else plot.muted.add(id);toggle.set(on);redraw();};
      const toggle=createTraceToggle(document,{id,label,color,on:true,dashed:phaseAxis,checkbox:true,onToggle:set,onHighlight:trace=>{plot.highlight=trace;for(const path of chart.querySelectorAll('[data-graph-trace]'))path.style.opacity=trace&&path.dataset.graphTrace!==trace?'.25':'1';}});
      if(phaseAxis)toggle.button.hidden=true;plot.specs.set(id,toggle);legend.append(toggle.button);
    }
    const menu=createPlotMenu(document,heading);menu.axisButton.hidden=true;menu.menu.hidden=false;
    const phaseCheck=createTraceMenuRow(document,'Show phase',false,on=>{plot.showPhase=on;redraw();});
    const phaseFormat=node('label',undefined,'hr-rew-phase-menu-format'),formatSelect=node('select');formatSelect.classList.add('editor-select','hr-format-control');formatSelect.setAttribute('aria-label',heading+' phase format');
    formatSelect.append(new Option('Wrapped','wrapped'),new Option('Unwrapped','unwrapped'));phaseFormat.append(node('span','Phase format'),formatSelect);
    formatSelect.addEventListener('change',()=>{plot.phaseMode=formatSelect.value;plot.phaseVertical=null;axisWheel.clear();redraw();});
    menu.options.append(phaseCheck.row,phaseFormat);header.append(menu.menu);
    plot.phaseMenu=menu.menu;plot.phaseRow=phaseCheck.row;plot.phaseFormatRow=phaseFormat;plot.phaseCheck=phaseCheck.check;plot.phaseFormat=formatSelect;
    chart.rewLegendLayout=(series,format)=>{for(const s of series){const spec=plot.specs.get(s.cls);if(spec)spec.valueNode.style.setProperty('--hr-trace-slot',traceReadoutSlot(s.values,v=>format(v,s),s.summary)+'ch');}layoutTraceLegend(legend);};
    chart.rewReadout=(hz,values)=>{
      const rows=values.map(v=>({...v,id:v.cls,values:[v.value]})),magnitudes=rows.filter(v=>!v.phaseAxis);
      const primary=primaryGraphTrace(heading==='Room transfer function'?'rew-transfer':'rew-overlay',magnitudes.length?magnitudes:rows,0),format=(v,row)=>chart.rewFormatValue?.(v,row)??'';
      readout.textContent=hz==null?(primary?.label??''):Math.round(hz)+' Hz'+(primary?' · '+format(primary.value,primary):'');
      readout.title=hz==null?(primary?.title??''):primary?plot.specs.get(primary.cls)?.button?.textContent??'':'';
      for(const [id,spec] of plot.specs){const row=values.find(x=>x.cls===id),v=row?.value;spec.valueNode.textContent=finite(v)?format(v,row):'';spec.valueNode.title=spec.valueNode.textContent;}
    };
    panel.rewGraphContext=()=>({
      ...(chart.rewGraphData?.()??{frequencies:[],traces:[],visibleRange:[-1,-1]}),
      id:'power',label:heading,rewGraph:true,recordName:'Room profile',renderForImage:chart.rewRenderForImage,canEditAxes:!!preview,hasManualAxis:!!plot.vertical||!!plot.phaseVertical,canHide:false,
      editAxes:(origin,axis)=>editPlotAxes(plot,heading,origin,axis==='x'?'x':axis==='phase'?'phase':'y'),
      resetAxis:()=>{plot.vertical=plot.phaseVertical=null;redraw();}
    });
    panel.append(header,chart,legend);return plot;
  }
  const overlay=makePlot('Measurement overlay',[['hr-rew-a','A · In-room','#cf7655'],['hr-rew-b','B · Reference (adjusted)','#428cc7'],['hr-rew-a-phase','A phase','#cf7655',true],['hr-rew-b-phase','B phase','#428cc7',true]]),transfer=makePlot('Room transfer function',[['hr-rew-t','Gain / loss relative to reference','#40a888'],['hr-rew-raw','Before transfer smoothing','#888'],['hr-rew-t-phase','Transfer phase','#40a888',true]]);
  function phaseTraces(plot,traces){
    const available=traces.filter(Boolean),ids=new Set(available.map(s=>s.cls));
    plot.phaseRow.hidden=plot.phaseFormatRow.hidden=!available.length;
    if(!available.length){plot.showPhase=false;plot.phaseVertical=null;}
    plot.phaseCheck.checked=plot.showPhase;plot.phaseFormat.value=plot.phaseMode;
    for(const [id,spec] of plot.specs)if(rewPhaseInfo[id])spec.button.hidden=!plot.showPhase||!ids.has(id);
    return plot.showPhase?available:[];
  }
  function displayBounds(profile,view=null,pickingMode=false){return rewPreviewDisplayBounds(profile,view,{picking:pickingMode,allowSub10:getAllowSub10()});}
  const ghostLegend=transfer.specs.get('hr-rew-raw');
  const matchMarkerPreference='hornresp.rew.show-match-markers-on-transfer.v1';
  let showTransferMatch=false;
  try{showTransferMatch=localStorage.getItem(matchMarkerPreference)==='true';}catch{}
  const matchMarkerControl=createTraceMenuRow(document,'Show match markers',showTransferMatch,on=>{
    showTransferMatch=on;try{localStorage.setItem(matchMarkerPreference,String(on));}catch{}redraw();
  });
  matchMarkerControl.row.classList.add('hr-rew-match-marker-toggle');transfer.header.append(matchMarkerControl.row);
  function editPlotAxes(plot,heading,trigger,axisOnly){
    if(!preview)return;
    const defaults=displayBounds(preview.profile);if(!defaults)return;
    const isPhase=axisOnly==='phase',vertical=isPhase?plot.phaseVertical:plot.vertical;
    const current={frequency:displayBounds(preview.profile,graphX)??defaults,vertical:vertical??{min:null,max:null}};
    const unit=isPhase?(plot.phaseMode==='wrapped'?'°':'deg'):'dB';
    showGraphAxes({returnFocus:trigger,allowParentDialog:true,axisOnly:isPhase?'y':axisOnly,unit,titleOverride:axisOnly==='x'?'Frequency axis':isPhase?heading+' phase axis':heading+' vertical axis',description:'Axis limits change only the graph view, not the saved transfer function.',
      rowsOverride:[{keys:['frequency'],label:'Frequency (Hz)',unit:'Hz',frequency:true},{keys:['vertical'],label:isPhase?'Phase (°)':plot===transfer?'Gain (dB)':'SPL (dB)',unit,signed:true,...(isPhase&&plot.phaseMode==='wrapped'?{min:-180,max:180}:{})}],frequencyDefault:defaults,frequencyLimits:{...defaults,measuredGrid:true,halfHzBelowTen:getAllowSub10()},getAxes:()=>current,
      applyAxes:axes=>{
        axisWheel.clear();graphXHome=null;graphX=axes.frequency.min===null||axes.frequency.min===defaults.min&&axes.frequency.max===defaults.max?null:axes.frequency;
        let next=axes.vertical.min===null?null:axes.vertical;
        if(isPhase&&next&&plot.phaseMode==='wrapped'){next={min:Math.max(-180,next.min),max:Math.min(180,next.max)};if(next.min>=next.max)next=null;}
        if(isPhase)plot.phaseVertical=next;else plot.vertical=next;redraw();
      }});
  }
  const warningBox=node('span',undefined,'hr-rew-warning-box'),warningSummary=node('button','Advisories'),warningPanel=node('div',undefined,'hr-rew-context-popover hr-rew-warning-popover'),advisory=node('p',undefined,'hr-rew-advisory');
  warningSummary.type='button';warningBox.hidden=true;warningPanel.setAttribute('role','dialog');warningPanel.setAttribute('aria-label','Processing advisories');advisory.setAttribute('role','status');
  warningPanel.append(advisory);warningBox.append(warningSummary,warningPanel);titleActions.append(warningBox);
  const warningPopup=bindStudioPopover(dialog,warningSummary,warningPanel);
  measurementLane.append(matchCard,overlay.panel);transferLane.append(transferCard,transfer.panel);workspace.append(measurementLane,transferLane);
  const frequencyFields=[low,high,match,matchLow,matchHigh];let picking=null,drag=null;
  function clampField(field){
    if(!preview||field.input.value==='')return;
    const p=preview.profile,role=[low,matchLow].includes(field)?'lower':[high,matchHigh].includes(field)?'upper':'point';
    const peer=field===low?high:field===high?low:field===matchLow?matchHigh:field===matchHigh?matchLow:null;
    const n=clampRewFrequency(field.input.valueAsNumber,p.freq[0],p.freq.at(-1),{role,peer:peer?.input.valueAsNumber??null,roundedEdges:[low,high].includes(field)});
    if(n!==null)field.input.value=String(n);
  }
  function updateFieldBounds(){
    if(!preview)return;const p=preview.profile;
    for(const field of frequencyFields){const rounded=[low,high].includes(field);field.input.min=String(rounded?Math.max(1,Math.round(p.freq[0])):Math.ceil(p.freq[0]));field.input.max=String(rounded?Math.round(p.freq.at(-1)):Math.floor(p.freq.at(-1)));}
  }
  const dirtyFrequency=new Set();
  function rememberBound(field){if(!preview||!finite(field.input.valueAsNumber)||![low,high].includes(field))return;const kind=field===low?'lower':'upper';saveImportPref(kind,rememberRewBound(preview.profile,kind,field.input.valueAsNumber));}
  for(const field of frequencyFields){
    field.input.dataset.numericCommitManaged='true';
    field.input.addEventListener('input',()=>{dirtyFrequency.add(field);markMatchSelection(field);});
    const commit=()=>{clampField(field);if(dirtyFrequency.delete(field))rememberBound(field);if(preview)redraw();};
    field.input.addEventListener('blur',commit);field.input.addEventListener('change',commit);
    field.input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();event.stopPropagation();commit();}});
  }
  function stopPick(redrawGraph=true){
    if(drag?.rect)drag.rect.remove();drag=null;picking=null;dialog.classList.remove('hr-rew-picking');
    for(const f of frequencyFields)f.pick?.setAttribute('aria-pressed','false');if(redrawGraph&&preview)redraw();
  }
  function armPick(field){
    if(!preview||busy)return;if(picking===field){stopPick();return;}
    stopPick(false);picking=field;field.pick?.setAttribute('aria-pressed','true');dialog.classList.add('hr-rew-picking');redraw();
  }
  function plotPosition(event,svg){
    const rect=svg.getBoundingClientRect(),scale=rect.width/640;if(!scale)return null;
    const l=Number(svg.dataset.left),r=Number(svg.dataset.right),t=Number(svg.dataset.top),b=Number(svg.dataset.bottom);
    const rawX=(event.clientX-rect.left)/scale,y=(event.clientY-rect.top)/scale,x=Math.max(l,Math.min(r,rawX));
    const min=Number(svg.dataset.hzMin),max=Number(svg.dataset.hzMax),hz=min*(max/min)**((x-l)/(r-l));
    return {x,rawX,y,hz,l,r,t,b,inside:rawX>=l&&rawX<=r&&y>=t&&y<=b};
  }
  function markDrag(event){
    if(!drag)return;const pos=plotPosition(event,drag.svg);if(!pos)return;
    const single=picking===match;const x=single?pos.x:Math.min(drag.start.x,pos.x),width=single?2:Math.max(2,Math.abs(pos.x-drag.start.x));
    drag.rect.setAttribute('x',x);drag.rect.setAttribute('width',width);
  }
  function finishPick(event){
    if(!drag||!picking)return;
    const pos=plotPosition(event,drag.svg);if(!pos){stopPick();return;}
    const field=picking,rangeField=field!==match,isDrag=rangeField&&Math.abs(pos.x-drag.start.x)>4;
    const measured=preview.matchProfile??preview.profile,rounded=[low,high].includes(field),lo=rounded?Math.max(1,Math.round(measured.freq[0])):Math.ceil(measured.freq[0]),hi=rounded?Math.round(measured.freq.at(-1)):Math.floor(measured.freq.at(-1));
    const round=hz=>Math.max(lo,Math.min(hi,Math.round(hz)));
    const start=round(drag.start.hz),end=round(pos.hz);
    if(isDrag){
      const pair=[low,high].includes(field)?[low,high]:[matchLow,matchHigh],from=Math.min(start,end),to=Math.max(start,end);
      if(from!==to){pair[0].input.value=String(from);pair[1].input.value=String(to);for(const f of pair){rememberBound(f);markMatchSelection(f);}}
    }else{
      // Preserve the distinction between picking a range and applying level match.
      field.input.value=String(end);clampField(field);rememberBound(field);markMatchSelection(field);
    }
    stopPick();
  }
  for(const plot of [overlay,transfer]){
    const host=plot.chart;
    const changeAxis=(event,edit=false)=>{
      if(picking||event.ctrlKey||event.metaKey||!preview)return;
      const svg=host.querySelector('svg'),pos=svg?plotPosition(event,svg):null;if(!pos)return;
      const hit=event.target?.dataset?.axisZoom??axisZoomHit({x:pos.rawX,y:pos.y},{l:pos.l,t:pos.t,innerW:pos.r-pos.l,innerH:pos.b-pos.t,w:640,h:340});if(!hit)return;
      event.preventDefault();event.stopPropagation();
      if(edit){editPlotAxes(plot,plot.heading,svg,hit==='x'?'x':hit==='phase'?'phase':'y');return;}
      else{
        const lower=hit==='x'&&event.shiftKey,key=hit==='x'?'shared-x'+(lower?'-low':'-high'):(plot===transfer?'rew-transfer':'rew-overlay')+(hit==='phase'?'-phase':'');
        const direction=axisWheel.direction(key,event);if(!direction)return;
        if(hit==='x'){
          const domain=displayBounds(preview.profile);if(!domain)return;const {min,max}=domain,current=displayBounds(preview.profile,graphX)??domain;
          if(graphX===null)graphXHome={...current};
          const range=axisWheel.step(key,current,direction,{kind:'x',lower,min,max,halfHzBelowTen:getAllowSub10(),measuredGrid:true});
          if(!range)return;
          graphX=graphXHome&&range.min===graphXHome.min&&range.max===graphXHome.max?null:range;
        }else if(hit==='phase'){
          if(!svg.dataset.phaseMin)return;const range=axisWheel.step(key,{min:Number(svg.dataset.phaseMin),max:Number(svg.dataset.phaseMax)},direction,{kind:'y',panel:'phase',unit:plot.phaseMode==='wrapped'?'°':'deg'});if(!range)return;plot.phaseVertical=range;
        }else{
          const range=axisWheel.step(key,{min:Number(svg.dataset.yMin),max:Number(svg.dataset.yMax)},direction,{kind:'y',panel:key,unit:'dB'});if(!range)return;plot.vertical=range;
        }
      }redraw();
    };
    host.addEventListener('wheel',changeAxis,{passive:false});host.addEventListener('dblclick',e=>changeAxis(e,true));
    host.addEventListener('keydown',event=>{
      const axis=event.target?.dataset?.axisZoom;if(axis&&(event.key==='Enter'||event.key===' ')){event.preventDefault();event.stopPropagation();editPlotAxes(plot,plot.heading,host.querySelector('svg'),axis);return;}
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)||!preview)return;const svg=host.querySelector('svg');if(!svg)return;
      event.preventDefault();const min=Number(svg.dataset.hzMin),max=Number(svg.dataset.hzMax),old=host.rewKeyboardHz??Math.sqrt(min*max);
      const hz=Math.max(min,Math.min(max,event.key==='Home'?min:event.key==='End'?max:old*(max/min)**(event.key==='ArrowRight'?.015:-.015)));host.rewKeyboardHz=hz;for(const other of (getSyncTrace()?[overlay.chart,transfer.chart]:[host]))other.rewProbe?.show(hz);
    });

    host.addEventListener('pointerdown',event=>{
      if(!picking||event.button!==0)return;const svg=host.querySelector('svg');if(!svg)return;
      const start=plotPosition(event,svg);if(!start?.inside)return;event.preventDefault();
      const rect=svgNode('rect',{x:start.x,y:start.t,width:2,height:start.b-start.t,class:'hr-rew-pick-preview '+([match,matchLow,matchHigh].includes(picking)?'hr-rew-pick-match':'hr-rew-pick-cutoff'),'pointer-events':'none'});
      svg.append(rect);drag={svg,start,rect};host.setPointerCapture?.(event.pointerId);
    });
    const cursor=event=>{
      markDrag(event);
      const svg=host.querySelector('svg'),pos=svg?plotPosition(event,svg):null;
      for(const other of [overlay.chart,transfer.chart]){
        if((getSyncTrace()||other===host)&&pos&&(pos.inside||drag)){
          const f=Math.max(Number(svg.dataset.hzMin),Math.min(Number(svg.dataset.hzMax),Math.round(pos.hz)));
          other.rewProbe?.show(f);
        }else other.rewProbe?.clear();
      }
    };
    host.addEventListener('pointermove',cursor);
    host.addEventListener('pointerenter',cursor);
    host.addEventListener('pointerup',event=>{if(drag){event.preventDefault();finishPick(event);}else cursor(event);});
    host.addEventListener('pointerleave',()=>{if(!drag)for(const other of [overlay.chart,transfer.chart])other.rewProbe?.clear();});
    host.addEventListener('pointercancel',()=>{for(const other of [overlay.chart,transfer.chart])other.rewProbe?.clear();stopPick();});
  }
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape'&&picking){event.preventDefault();event.stopPropagation();stopPick();}});
  const feedback=node('p',undefined,'editor-muted');feedback.setAttribute('role','status');
  const error=node('p',undefined,'hr-signal-error');error.setAttribute('role','alert');
  const footer=node('div',undefined,'editor-actions hr-rew-studio-footer'),footerActions=node('div',undefined,'hr-format-action-row hr-rew-footer-actions');
  footer.append(error,footerActions);
  const button=(host,label,run)=>{const el=node('button',label);el.type='button';el.addEventListener('click',run);host.append(el);return el;};
  let mode='',busy=false,items=[],revision=0,preview=null,adjusted=null,raw=null,matchChoice=null;
  let matchSelectionExplicit={point:false,range:false};
  const existing=button(route,local?'Upload transfer function':'Import an existing transfer function',()=>selectMode('one'));
  const calculate=button(route,local?'Calculate from two files':'Calculate from two measurements',()=>selectMode('two'));
  existing.id='hr-rew-tab-existing';calculate.id='hr-rew-tab-calculate';
  const routePanel=node('div',undefined,'hr-rew-route-panel');routePanel.id='hr-rew-route-panel';routePanel.setAttribute('role',offline||local?'region':'tabpanel');if(offline||local)routePanel.setAttribute('aria-label','Measurement sources and transfer processing');
  for(const tab of [existing,calculate]){tab.setAttribute('role','tab');tab.setAttribute('aria-selected','false');tab.setAttribute('aria-controls',routePanel.id);tab.tabIndex=-1;}
  route.addEventListener('keydown',event=>{
    if(offline||local)return;
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();const next=event.key==='Home'?existing:event.key==='End'?calculate:document.activeElement===existing?calculate:existing;next.click();next.focus();
  });
  const connect=button(sourceActions,'Refresh measurements',()=>preview?refreshPreview():load());connect.hidden=true;
  const cancel=button(footerActions,'Cancel',()=>dialog.close());
  const go=button(footerActions,'Preview',()=>run());go.hidden=true;go.disabled=true;go.classList.add('hr-rew-primary-action');
  const save=button(footerActions,offline?'Save changes':'Save to room library',()=>{
    if(!adjusted||busy)return;
    try{
      const session=createRewEditSession(raw,{lower:low.input.value,upper:high.input.value,offset:offsetDraft.read(),matchMode:matchMode.value,matchFrequency:match.input.value,matchLow:matchLow.input.value,matchHigh:matchHigh.input.value,matchChoice:matchChoice?.label,matchSelectionExplicit,smoothing:[smoothA,smoothB,smoothOut].map(p=>p.select.value),smart:[smoothA,smoothB,smoothOut].map(p=>p.smart),smartInitialized:[smoothA,smoothB,smoothOut].map(p=>p.smartInitialized)},adjusted.notes);
      if(!session)throw new Error('Unable to retain the original REW data.');
      apply({...adjusted,rewEdit:session});dialog.close();
    }catch(cause){error.textContent=cause.message;}
  });save.hidden=true;save.classList.add('hr-rew-primary-action');
  function update(){
    a.select.disabled=b.select.disabled=offline||(local?!localEntries.length:!items.length)||busy;
    go.disabled=busy||(local?!localFile(a.select)||(mode==='two'&&(!localFile(b.select)||a.select.value===b.select.value)):!a.select.value||(mode==='two'&&(!b.select.value||a.select.value===b.select.value)));
    go.hidden=offline||!!preview;
    if(local){folderButton.disabled=a.browse.disabled=b.browse.disabled=busy;}
    connect.disabled=busy;save.disabled=busy||!adjusted;
    for(const b of [autoRange,autoLevel,autoMatch])b.disabled=busy||mode!=='two'||!preview?.matchProfile;
  }
  function clearPreview(){stopPick(false);raw=preview=adjusted=matchChoice=null;matchSelectionExplicit={point:false,range:false};setMatchNotice('');go.hidden=true;workspace.hidden=true;reset.hidden=true;warningBox.hidden=true;warningPopup.close();for(const p of [smoothA,smoothB,smoothOut])p.setSmartAvailable(false);intro.hidden=offline;save.hidden=true;dialog.classList.remove('hr-rew-expanded');}
  function fill(select,preferred){
    select.replaceChildren(new Option('Choose measurement…',''),...items.map(item=>new Option(item.index+': '+item.title+(finite(item.startFreq)&&finite(item.endFreq)?' · '+Math.round(item.startFreq)+'–'+Math.round(item.endFreq)+' Hz':''),item.id)));
    const matches=items.filter(x=>x.title.trim().toLowerCase()===preferred.toLowerCase());select.value=matches.length===1?matches[0].id:'';
  }
  function selectMode(value){
    if(offline||mode===value)return;if(busy){++revision;busy=false;}mode=value;clearPreview();fields.hidden=false;connect.hidden=local;go.hidden=!local;b.row.hidden=mode==='one';
    a.row.firstChild.textContent=mode==='one'?'Transfer function':'A · In-room response';
    a.select.setAttribute('aria-label',a.row.firstChild.textContent);if(local)a.browse.setAttribute('aria-label','Browse file for '+a.row.firstChild.textContent);
    existing.setAttribute('aria-selected',String(mode==='one'));calculate.setAttribute('aria-selected',String(mode==='two'));existing.tabIndex=mode==='one'?0:-1;calculate.tabIndex=mode==='two'?0:-1;if(!local)routePanel.setAttribute('aria-labelledby',mode==='one'?existing.id:calculate.id);
    intro.textContent=mode==='one'?'Select a relative gain trace, not absolute SPL.':'Choose A and B measured with the same source and drive level.';
    if(local){intro.textContent=mode==='one'?'Upload a transfer function (TXT, FRD, CSV or DAT).':'Choose a folder or browse A and B (TXT, FRD, CSV or DAT). Use the same source and drive level.';refreshLocalChoices();error.textContent='';feedback.textContent='';update();return;}
    if(items.length){fill(a.select,mode==='one'?'':'A');fill(b.select,'B');update();}else load();
  }
  for(const el of [a.select,b.select])el.addEventListener('change',()=>{clearPreview();error.textContent='';feedback.textContent='';update();});
  async function load(){
    const token=++revision;busy=true;items=[];clearPreview();update();feedback.textContent='Connecting to REW…';error.textContent='';
    try{const values=await list();if(token!==revision||!dialog.open)return;items=values;fill(a.select,mode==='one'?'':'A');fill(b.select,'B');
      feedback.textContent=mode==='two'&&items.length<2?'Two measurements are required for this route.':'';
    }catch(cause){if(token===revision&&dialog.open){feedback.textContent='';error.textContent=cause.message;}}
    finally{if(token===revision){busy=false;update();}}
  }
  async function refreshPreview(){
    if(!preview||busy)return;
    const token=++revision,aid=a.select.value,bid=b.select.value;
    busy=true;update();feedback.textContent='Refreshing measurements from REW…';error.textContent='';
    try{
      const values=await list();if(token!==revision||!dialog.open)return;
      const selectedA=values.find(x=>x.id===aid),selectedB=mode==='two'?values.find(x=>x.id===bid):null;
      items=values;fill(a.select,'');fill(b.select,'');a.select.value=aid;b.select.value=bid;
      if(!selectedA||(mode==='two'&&!selectedB)){
        clearPreview();feedback.textContent='A selected measurement is no longer available. Choose measurements to preview.';return;
      }
      const data=await read(selectedA,selectedB,{onProgress:message=>{if(token===revision&&dialog.open)feedback.textContent=message;}});
      if(token!==revision||!dialog.open)return;
      raw=data;
      const base=prepareRewRoomPreview(data),lo=Math.max(1,Math.round(base.profile.freq[0])),hi=Math.round(base.profile.freq.at(-1));
      const oldLo=Number(low.input.value),oldHi=Number(high.input.value);
      if(graphX){graphX={min:Math.max(graphX.min,base.profile.freq[0]),max:Math.min(graphX.max,base.profile.freq.at(-1))};if(graphX.min>=graphX.max)graphX=null;}
      let nextLo=Math.max(lo,oldLo),nextHi=Math.min(hi,oldHi);
      if(!finite(nextLo)||!finite(nextHi)||nextLo>=nextHi){nextLo=lo;nextHi=hi;}
      low.input.value=String(nextLo);high.input.value=String(nextHi);
      rebuild();feedback.textContent='';
    }catch(cause){if(token===revision&&dialog.open){error.textContent=cause.message;feedback.textContent='';}}
    finally{if(token===revision){busy=false;update();}}
  }
  function redraw(){
    if(!preview)return;
    const p=preview.profile,min=p.freq[0],max=p.freq.at(-1);
    const {lower,upper}=resolveRewFrequencyBounds(p,low.input.value===''?NaN:Number(low.input.value),high.input.value===''?NaN:Number(high.input.value)),off=mode==='two'?offsetDraft.read():0;
    // Rounded UI labels are only cosmetic; initial values remain exact.
    try{
      adjusted=adjustRewRoomProfile(p,{lower,upper,offset:off});error.textContent='';

      const markerBand=preview.b&&matchMode.value==='range'&&matchSelectionExplicit.range?[Number(matchLow.input.value),Number(matchHigh.input.value)]:null,
        markerPoint=preview.b&&matchMode.value==='point'&&matchSelectionExplicit.point?Number(match.input.value):null;
      const display=displayBounds(p,graphX,!!picking);
      const options=plot=>({getValueFormat,getGraphPrecision,vertical:plot.vertical,phaseVertical:plot.phaseVertical,muted:plot.muted,highlight:plot.highlight,lower,upper,matchBand:plot===transfer&&!showTransferMatch?null:markerBand,matchPoint:plot===transfer&&!showTransferMatch?null:markerPoint});
      const aPhase=makeRewPhaseTrace('hr-rew-a-phase',preview.a,preview.aPhase,overlay.phaseMode),bPhase=makeRewPhaseTrace('hr-rew-b-phase',preview.b,preview.bPhase,overlay.phaseMode);
      const inputPhase=phaseTraces(overlay,[aPhase,bPhase]),transferPhase=phaseTraces(transfer,[makeRewPhaseTrace('hr-rew-t-phase',p.records,p.phaseDeg,transfer.phaseMode)]);
      const smartOutput=smoothOut.select.value==='smart';ghostLegend.button.hidden=!smartOutput;
      for(const f of frequencyFields)if(f.pick)f.pick.disabled=!display;
      if(display){
        const {min:displayMin,max:displayMax}=display;
        if(preview.b)drawRewPlot(overlay.chart,[{points:preview.a,phaseDeg:preview.aPhase,cls:'hr-rew-a'},{points:preview.b.map(([f,g])=>[f,g+off]),phaseDeg:preview.bPhase,cls:'hr-rew-b'},...inputPhase],{...options(overlay),min:displayMin,max:displayMax});
        const plotMin=displayMin,plotMax=displayMax;
        const rawTrace=smartOutput?adjustRewRoomProfile(preview.unsmoothedProfile,{lower:plotMin,upper:plotMax,offset:off}):null;
        const shown=adjustRewRoomProfile(p,{lower:plotMin,upper:plotMax,offset:off});
        drawRewPlot(transfer.chart,[...(rawTrace?[{points:rawTrace.records,phaseDeg:rawTrace.phaseDeg,cls:'hr-rew-raw'}]:[]),{points:shown.records,phaseDeg:shown.phaseDeg,cls:'hr-rew-t'},...transferPhase],{...options(transfer),min:plotMin,max:plotMax,signed:true,picking:!!picking});
      }else for(const plot of [overlay,transfer]){
        plot.chart.replaceChildren(node('p',!getAllowSub10()&&p.freq.at(-1)<10?'No measured span at 10 Hz or above. Enable sub-10 Hz graphs to view these samples.':'No displayable span on the current frequency grid. The measured and saved data are unchanged.','hr-rew-display-empty'));
        plot.chart.rewGraphData=()=>({frequencies:[],traces:[],visibleRange:[-1,-1]});plot.chart.rewRenderForImage=null;
        for(const button of plot.panel.querySelectorAll('[data-graph-image-resolution]'))button.disabled=true;
        plot.chart.rewProbe=null;plot.chart.rewReadout?.(null,[]);
      }

      const smoothers=[smoothA,smoothB,smoothOut];
      adjusted.notes=formatRewProcessingNotes(raw,{offset:off,matchChoice:matchChoice?.label,smoothing:smoothers.map(p=>p.select.value),smart:smoothers.map(p=>p.smart)});
      const warnings=rewPreviewWarnings(preview,adjusted,off);advisory.textContent=warnings.join('\n');warningBox.hidden=!warnings.length;if(!warnings.length)warningPopup.close();warningSummary.textContent='⚠ '+warnings.length+(warnings.length===1?' advisory':' advisories');
    }catch(cause){adjusted=null;error.textContent=cause.message;}
    update();
  }
  function setMatchNotice(text){matchNotice.textContent=text;matchNotice.hidden=!text;}
  function markMatchSelection(field){
    if(field===match)matchSelectionExplicit.point=true;
    else if(field===matchLow||field===matchHigh)matchSelectionExplicit.range=true;
    else return;
    setMatchNotice('');
  }
  function selectedMatch(){
    return matchMode.value==='range'?{method:'range',lower:matchLow.input.valueAsNumber,upper:matchHigh.input.valueAsNumber}:{method:'point',frequency:match.input.valueAsNumber};
  }
  function resetValues(){
    if(!preview)return;
    matchChoice=null;matchSelectionExplicit={point:false,range:false};setMatchNotice('');updateSuggestion(true);
    offsetDraft.set(0);const bounds=defaultRewFrequencyBounds(preview.profile,importPrefs);
    low.input.value=String(bounds.lower);high.input.value=String(bounds.upper);redraw();
  }
  function updateMatchMode(draw=true){
    const range=matchMode.value==='range';match.row.hidden=mode==='one'||range;matchLow.row.hidden=matchHigh.row.hidden=mode==='one'||!range;
    matchBounds.hidden=mode==='one'||!range;
    if(draw&&preview)redraw();
  }
  matchMode.addEventListener('change',()=>{saveImportPref('matchMethod',matchMode.value);setMatchNotice('');updateMatchMode();});
  function applyMatching(action){
    if(!preview?.matchProfile||busy)return;
    try{
      const selection=matchSelectionExplicit[matchMode.value]?selectedMatch():null;
      // All validation/calculation happens in the pure planner before any
      // field or level changes, including the combined operation.
      const plan=planRewMatching(preview,action,{selection});
      if(plan.range){
        matchMode.value='range';matchLow.input.value=String(plan.range.lower);matchHigh.input.value=String(plan.range.upper);
        matchSelectionExplicit.range=true;updateMatchMode(false);
      }
      if(plan.level){
        offsetDraft.set(plan.level.offset);
        matchChoice={label:'Auto: '+plan.level.label};
      }
      setMatchNotice(plan.level?.full?'No match selected; used the full measured overlap.':'');
      redraw();feedback.textContent='';
    }catch(cause){error.textContent=cause.message;}
  }
  autoRange.addEventListener('click',()=>applyMatching('range'));
  autoLevel.addEventListener('click',()=>applyMatching('level'));
  autoMatch.addEventListener('click',()=>applyMatching('match'));
  function updateSuggestion(setCenter=false){
    updateFieldBounds();
    if(setCenter&&preview){
      const p=preview.profile,center=Math.sqrt(p.freq[0]*p.freq.at(-1));
      match.input.value=String(Math.round(center));
      matchLow.input.value=String(Math.ceil(Math.max(p.freq[0],center*2**(-1/6))));
      matchHigh.input.value=String(Math.floor(Math.min(p.freq.at(-1),center*2**(1/6))));
    }
  }
  function rebuild(){
    if(!raw)return;
    try{const choose=p=>p.select.value==='smart'?'smart':Number(p.select.value);
      for(const p of [smoothA,smoothB,smoothOut]){p.select.classList.toggle('hr-smart-selected',p.select.value==='smart');p.setSmartAvailable(p.select.value==='smart');}
      preview=prepareRewRoomPreview(raw,{smoothA:choose(smoothA),smoothB:choose(smoothB),smoothOutput:choose(smoothOut),smartA:smoothA.smart,smartB:smoothB.smart,smartOutput:smoothOut.smart});updateSuggestion();redraw();}
    catch(cause){preview=adjusted=null;error.textContent=cause.message;update();}
  }
  function initializeSmart(p,i,reset=false){
    if(!preview)return;
    const points=i===0?preview.rawA:i===1?preview.rawB:preview.unsmoothedProfile.records;
    const values=initializeSmartSettings({initialized:p.smartInitialized,values:p.smart},points,{reset});
    p.smart=values.values;p.smartInitialized=values.initialized;
    for(const {input,key} of p.inputs)input.value=String(p.smart[key]);
  }
  for(const [i,p] of [smoothA,smoothB,smoothOut].entries()){
    p.select.addEventListener('change',()=>{if(p===smoothOut)saveImportPref('transferSmoothing',p.select.value);if(p.select.value==='smart')initializeSmart(p,i);rebuild();});
    p.resetSmartButton.addEventListener('click',()=>{initializeSmart(p,i,true);rebuild();});
  }
  function applyImportModes(){
    matchMode.value=importPrefs.matchMethod;updateMatchMode();
    smoothOut.select.value=importPrefs.transferSmoothing;
    if(smoothOut.select.value==='smart')initializeSmart(smoothOut,2);
    rebuild();
  }
  reset.addEventListener('click',()=>{for(const p of [smoothA,smoothB,smoothOut]){p.select.value='0';resetSmart(p);}if(raw)preview=prepareRewRoomPreview(raw);resetValues();applyImportModes();});offset.input.addEventListener('input',()=>{matchChoice=null;setMatchNotice('');const n=offset.input.valueAsNumber;if(finite(n)&&Number(n.toFixed(2))!==n)offsetDraft.set(Number(n.toFixed(2)),{paint:false});redraw();});
  for(const input of [low.input,high.input,match.input,matchLow.input,matchHigh.input])input.addEventListener('input',()=>{const n=input.valueAsNumber;if(finite(n)&&!Number.isInteger(n))input.value=String(Math.round(n));redraw();});
  function openPrepared(data,savedSettings=null){
    raw=data;dirtyFrequency.clear();matchMarkerControl.row.hidden=mode==='one';graphX=null;graphXHome=null;axisWheel.clear();for(const plot of [overlay,transfer]){plot.vertical=plot.phaseVertical=null;plot.showPhase=false;plot.phaseMode='wrapped';plot.phaseMenu.open=false;for(const id of plot.specs.keys())if(rewPhaseInfo[id]){plot.muted.delete(id);plot.specs.get(id).set(true);}plot.rewKeyboardHz=null;}for(const p of [smoothA,smoothB,smoothOut]){p.select.value='0';p.select.classList.remove('hr-smart-selected');resetSmart(p);p.setSmartAvailable(false);}
    preview=prepareRewRoomPreview(data);workspace.hidden=false;reset.hidden=false;intro.hidden=true;folderNotice.hidden=true;go.hidden=true;save.hidden=false;overlay.panel.hidden=mode==='one';matchCard.hidden=mode==='one';measurementLane.hidden=mode==='one';workspace.dataset.mode=mode;
    offset.row.hidden=matchModeRow.hidden=autoRange.hidden=autoLevel.hidden=autoMatch.hidden=assistance.hidden=smoothA.row.hidden=smoothB.row.hidden=mode==='one';
    matchMode.value='point';updateMatchMode();match.input.value=String(Math.round(Math.sqrt(preview.profile.freq[0]*preview.profile.freq.at(-1))));
    dialog.classList.add('hr-rew-expanded');feedback.textContent='';updateSuggestion(true);resetValues();
    if(savedSettings){
      for(const [i,p] of [smoothA,smoothB,smoothOut].entries()){
        p.select.value=savedSettings.smoothing[i];p.smart={...savedSettings.smart[i]};p.smartInitialized=Boolean(savedSettings.smartInitialized?.[i]);for(const {input,key} of p.inputs)input.value=String(p.smart[key]);
      }
      const assign=(field,value)=>{if(finite(value)){if(field===offset)offsetDraft.set(value);else field.input.value=String(value);}};
      assign(low,savedSettings.lower);assign(high,savedSettings.upper);assign(offset,savedSettings.offset);
      assign(match,savedSettings.matchFrequency);assign(matchLow,savedSettings.matchLow);assign(matchHigh,savedSettings.matchHigh);
      matchMode.value=savedSettings.matchMode;matchChoice=savedSettings.matchChoice?{label:savedSettings.matchChoice}:null;
      matchSelectionExplicit=savedSettings.matchSelectionExplicit?{...savedSettings.matchSelectionExplicit}:{point:finite(savedSettings.matchFrequency),range:finite(savedSettings.matchLow)&&finite(savedSettings.matchHigh)};
      updateMatchMode();rebuild();
    }else{applyImportModes();}
    if(data.source==='local'&&mode==='one'&&looksLikeAbsoluteSpl(data.room))feedback.textContent='Warning: this looks like absolute SPL, not relative transfer gain. Verify the source before saving.';
  }
  async function run(){
    if(go.disabled)return;
    const token=++revision;busy=true;clearPreview();update();error.textContent='';feedback.textContent=local?'Reading local files…':'Reading REW…';
    try{const data=local?await readLocalRoomFiles(localFile(a.select),mode==='two'?localFile(b.select):null):await read(items.find(x=>x.id===a.select.value),mode==='two'?items.find(x=>x.id===b.select.value):null,{onProgress:message=>{if(token===revision&&dialog.open)feedback.textContent=message;}});
      if(token!==revision||!dialog.open)return;
      openPrepared(data);
    }catch(cause){if(token===revision&&dialog.open){feedback.textContent='';error.textContent=cause.message;}}
    finally{if(token===revision){busy=false;update();}}
  }
  sourceCard.append(feedback);routePanel.append(sourceCard,workspace);form.append(titleBar,routePanel,footer);dialog.append(form);
  dialog.setAttribute('aria-labelledby',title.id);
  dialog.addEventListener('close',()=>{++revision;dialog.classList.remove('hr-rew-expanded','hr-rew-offline');invoker?.isConnected&&invoker.focus({preventScroll:true});},{once:true});
  dialog.showModal();
  if(offline){
    mode=saved.raw.reference?'two':'one';requirement.hidden=intro.hidden=true;existing.disabled=calculate.disabled=true;
    existing.setAttribute('aria-selected',String(mode==='one'));calculate.setAttribute('aria-selected',String(mode==='two'));route.setAttribute('aria-label','Saved source mode (locked)');
    fields.hidden=false;a.row.firstChild.textContent=mode==='one'?'Transfer function':'A · In-room response';a.select.setAttribute('aria-label',a.row.firstChild.textContent);
    a.select.replaceChildren(new Option(saved.raw.currentA.title,'saved-a'));if(saved.raw.currentB)b.select.replaceChildren(new Option(saved.raw.currentB.title,'saved-b'));
    b.row.hidden=mode==='one';a.select.disabled=b.select.disabled=true;connect.hidden=go.hidden=true;
    try{openPrepared(saved.raw,saved.settings);}catch(cause){error.textContent=cause.message;}
    update();
  }else selectMode(local&&localMode==='two'?'two':'one');
}
