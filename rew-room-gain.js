/** Read-only REW API integration. A and B must use the same source and
 * reference level; the difference of their SPL magnitudes is room gain. */
const {unwrapDegrees,interpolateRoomSample}=await import(new URL("./room-response.js"+new URL(import.meta.url).search,import.meta.url));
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
  if(items.length<2)throw new Error('Load or generate two measurements in REW first: an in-room response and a matching anechoic response.');
  return items;
}
export function decodeRewMagnitude(response){
  if(!response||!['SPL','dB SPL','dB'].includes(response.unit)||typeof response.magnitude!=='string'||
     !finite(response.startFreq)||response.startFreq<0)throw new Error('Select two SPL measurements, not impedance or another quantity.');
  const ppo=Number(response.ppo),step=Number(response.freqStep);
  const log=finite(ppo)&&ppo>0;
  if(log?response.startFreq<=0:!(finite(step)&&step>0))throw new Error('REW returned an invalid frequency grid.');
  let bytes;
  try{const binary=atob(response.magnitude);bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));}catch{throw new Error('REW returned invalid magnitude data.');}
  if(bytes.length%4||bytes.length<8||bytes.length/4>100000)throw new Error('REW returned an unsupported number of samples.');
  const view=new DataView(bytes.buffer);
  return Array.from({length:bytes.length/4},(_,i)=>[
    log?response.startFreq*2**(i/ppo):response.startFreq+i*step,
    view.getFloat32(i*4,false)
  ]);
}
function responsePhase(response,grid){
  if(typeof response?.phase!=='string'||!response.phase)return null;
  try{
    const bytes=Uint8Array.from(atob(response.phase),c=>c.charCodeAt(0));
    if(bytes.length!==grid.length*4)return null;
    const view=new DataView(bytes.buffer);
    return unwrapDegrees(grid.map((_,i)=>view.getFloat32(i*4,false)));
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
  const min=Math.max(10,a[0][0],b[0][0]),max=Math.min(20000,a.at(-1)[0],b.at(-1)[0]);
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
export async function importRewRoomGain(a,b,{request=rewRoomRequest,onProgress=()=>{}}={}){
  if(!uuid(a?.id)||!uuid(b?.id)||a.id===b.id)throw new Error('Choose two different measurements.');
  // UUIDs avoid shifting indexes if another measurement is created or removed.
  const items=await listRewMeasurements({request});
  const currentA=items.find(x=>x.id===a.id),currentB=items.find(x=>x.id===b.id);
  if(!currentA||!currentB)throw new Error('One of the selected measurements was removed from REW. Reconnect and select again.');
  onProgress('Reading A and B from REW…');
  const url=id=>'/measurements/'+encodeURIComponent(id)+'/frequency-response?unit=SPL&smoothing=None&ppo=96';
  const [room,anechoic]=await Promise.all([request(url(currentA.id)),request(url(currentB.id))]);
  onProgress('Calculating A/B…');
  return roomGainFromResponses(room,anechoic,{name:('REW room gain · '+currentA.title+' / '+currentB.title).slice(0,180)});
}
const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
export function showRewRoomGain(dialog,{apply,list=listRewMeasurements,extract=importRewRoomGain}){
  const invoker=document.activeElement;
  dialog.replaceChildren();
  const form=node('div',undefined,'hr-rew-room-form');
  const title=node('h2','Import room gain from REW');title.id='hr-rew-room-title';
  const intro=node('p','Select the in-room response (A) and the matching anechoic response (B). Hornresp Extended reads both directly from REW and calculates A/B as a relative room transfer (magnitude and phase when available).');
  const requirement=node('p','Required: REW must be open with its local HTTP API running. Go to Preferences → API, start the server on port 4735, then allow local network access if your browser asks.');
  const warning=node('p','Use the same source, listening position, crossover and level for both measurements. Use a matching timing reference for phase. Only overlapping frequencies are imported. Nothing is changed in REW.','editor-muted');
  const fields=node('div',undefined,'hr-highpass-fields');
  const choose=(label)=>{const row=node('label'),select=node('select');select.setAttribute('aria-label',label);select.disabled=true;row.append(node('span',label,'hr-hp-label'),select);fields.append(row);return select;};
  const room=choose('A · In-room response'),reference=choose('B · Anechoic response');
  const feedback=node('p',undefined,'editor-muted');feedback.setAttribute('role','status');
  const error=node('p',undefined,'hr-signal-error');error.setAttribute('role','alert');
  const footer=node('div',undefined,'editor-actions');
  const button=(label,run)=>{const b=node('button',label);b.type='button';b.addEventListener('click',run);footer.append(b);return b;};
  let busy=false,items=[],revision=0;
  const connect=button('Refresh measurements',()=>load());
  const cancel=button('Cancel',()=>dialog.close());
  const go=button('Import room gain',()=>run());go.disabled=true;
  function update(){room.disabled=reference.disabled=!items.length||busy;go.disabled=busy||!room.value||!reference.value||room.value===reference.value;connect.disabled=busy;}
  function fill(select,preferred){
    select.replaceChildren(new Option('Choose measurement…',''),...items.map(item=>new Option(
      item.index+': '+item.title+(finite(item.startFreq)&&finite(item.endFreq)?' · '+Math.round(item.startFreq)+'–'+Math.round(item.endFreq)+' Hz':''),item.id)));
    const matches=items.filter(x=>x.title.trim().toLowerCase()===preferred.toLowerCase());
    select.value=matches.length===1?matches[0].id:'';
  }
  room.addEventListener('change',update);reference.addEventListener('change',update);
  async function load(){
    const token=++revision;busy=true;items=[];update();feedback.textContent='Connecting to REW…';error.textContent='';
    try{
      const values=await list();
      if(token!==revision||!dialog.open)return;
      items=values;fill(room,'A');fill(reference,'B');
      feedback.textContent='Connected: '+items.length+' measurements. Confirm A and B before importing.';
    }catch(cause){if(token===revision&&dialog.open){feedback.textContent='';error.textContent=cause.message;}}
    finally{if(token===revision){busy=false;update();}}
  }
  async function run(){
    if(go.disabled)return;
    const token=++revision;busy=true;update();error.textContent='';feedback.textContent='Reading REW…';
    try{
      const profile=await extract(items.find(x=>x.id===room.value),items.find(x=>x.id===reference.value),{
        onProgress:message=>{if(token===revision&&dialog.open)feedback.textContent=message;}});
      if(token!==revision||!dialog.open)return;
      apply(profile);dialog.close();
    }catch(cause){if(token===revision&&dialog.open){feedback.textContent='';error.textContent=cause.message;}}
    finally{if(token===revision){busy=false;update();}}
  }
  form.append(title,requirement,intro,warning,fields,feedback,error,footer);dialog.append(form);
  dialog.setAttribute('aria-labelledby',title.id);
  dialog.addEventListener('close',()=>{++revision;invoker?.isConnected&&invoker.focus({preventScroll:true});},{once:true});
  dialog.showModal();load();
}
