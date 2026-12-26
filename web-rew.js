/** Room EQ Wizard v5.40+ local API. No files or graph data leave localhost. */
const API='http://127.0.0.1:4735';
const IMPORT='/import/frequency-response-data';
const PPO=48;
const finite=Number.isFinite;
const phaseUnit=u=>u==='°'||u==='deg';
const impedanceUnit=u=>u==='Ω'||/^ohms?$/i.test(u||'');
const splUnit=u=>u==='dB'||/^db\s*spl$/i.test(u||'');
const traceId=t=>t?.sourceTraceId??t?.id;
const likeRecord=(a,b)=>a.comparisonRecordId===b.comparisonRecordId;
const powerTrace=(charts,other)=>charts?.power?.find(t=>likeRecord(t,other)&&traceId(t)==='spl'&&splUnit(t.unit));
const dryPhase=(charts,other)=>charts?.phase?.find(t=>likeRecord(t,other)&&traceId(t)==='acoustic-phase'&&phaseUnit(t.unit));

export function rewCurves(graph){
  if(!Array.isArray(graph?.frequencies)||graph.frequencies.length<2)return [];
  const {id,charts,traces=[]}=graph;
  let options=[];
  if(id==='power'){
    options=traces.filter(t=>splUnit(t.unit)).map(m=>({m,p:graph.rewGraph&&Array.isArray(m.phaseValues)?{values:m.phaseValues}:traceId(m)==='spl'?dryPhase(charts,m):null}));
  }else if(id==='impedance'){
    options=traces.filter(t=>impedanceUnit(t.unit)).map(m=>({m,isImpedance:true}));
  }else if(id==='phase'){
    options=traces.filter(t=>phaseUnit(t.unit)).map(p=>({m:powerTrace(charts,p),p})).filter(o=>o.m);
  }
  return options.filter(c=>Array.isArray(c.m?.values)&&c.m.values.length===graph.frequencies.length);
}

export function encodeFloat32BE(values){
  const bytes=new Uint8Array(values.length*4);
  const view=new DataView(bytes.buffer);
  values.forEach((v,i)=>view.setFloat32(i*4,v,false));
  let binary='';
  for(let i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function makeRewMeasurement(frequencies,{m,p,isImpedance=false},identifier){
  const samples=[];
  const phases=p?.values;
  let prevPhase=null;
  for(let i=0;i<frequencies.length;i++){
    const hz=frequencies[i], mag=m.values[i], raw=phases?.[i];
    if(!finite(hz)||hz<=0||!finite(mag)||(isImpedance&&mag<0))continue;
    const log=Math.log2(hz);
    if(samples.length&&log<=samples.at(-1).log)continue;
    const unwrapped=finite(raw)?prevPhase===null?raw:raw+360*Math.round((prevPhase-raw)/360):null;
    prevPhase=unwrapped;
    samples.push({hz,log,mag,phase:unwrapped});
  }
  if(samples.length<2)throw new Error('Not enough valid graph points for REW.');
  const [first,last]=[samples[0],samples.at(-1)];
  const count=Math.min(3000,Math.floor((last.log-first.log)*PPO+1e-8)+1);
  if(count<2)throw new Error('The frequency span is too narrow for REW.');
  const withPhase=!!p&&samples.every(s=>s.phase!==null);
  if(p&&!withPhase&&phaseUnit(p.unit)&&p.requirePhase)throw new Error('This phase trace does not have values across the imported response.');
  const magnitudes=[], phase=[];
  for(let i=0,j=0;i<count;i++){
    const at=first.log+i/PPO;
    while(j<samples.length-2&&samples[j+1].log<at)j++;
    const low=samples[j], high=samples[j+1], w=Math.min(1,Math.max(0,(at-low.log)/(high.log-low.log)));
    magnitudes.push(low.mag+w*(high.mag-low.mag));
    if(withPhase)phase.push(low.phase+w*(high.phase-low.phase));
  }
  return {identifier,isImpedance,startFreq:first.hz,ppo:PPO,magnitude:encodeFloat32BE(magnitudes),...(withPhase?{phase:encodeFloat32BE(phase)}:{})};
}
async function readReply(res){
  const body=await res.text();
  try{return JSON.parse(body);}catch{return body.trim();}
}
export async function sendRewGraph(graph,{recordName='Hornresp simulation',fetcher=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms)),status=()=>{}}={}){
  const curves=rewCurves(graph);
  if(!curves.length)throw new Error('REW imports SPL and impedance, not this graph quantity.');
  if(curves.length>12)throw new Error('Show 12 or fewer curves before importing to REW.');
  let imported=0;
  for(const [i,curve] of curves.entries()){
    const label=graph.id==='phase'?'SPL + phase':graph.id==='impedance'?'Impedance':(curve.m.label||graph.label||'Response');
    const source=curve.m.comparisonRecordId&&curve.m.label?.includes(' · ')
      ? curve.m.label.split(' · ')[0] : recordName;
    // REW versions can truncate titles to 50 characters. Keep the receipt ID intact.
    const name=(source.slice(0,17)+' · '+label).replace(/[\r\n]/g,' ').slice(0,35);
    const id=name+' ['+Date.now().toString(36)+'-'+(i+1)+']';
    const c=graph.id==='phase'&&curve.p ? {...curve,p:{...curve.p,requirePhase:true}} : curve;
    const payload=makeRewMeasurement(graph.frequencies,c,id);
    let posted;
    try{
      posted=await fetcher(API+IMPORT,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},
        body:JSON.stringify(payload),mode:'cors',credentials:'omit',signal:AbortSignal.timeout(9500)});
    }catch{
      throw new Error('Can’t confirm REW received the curve. Open REW 5.40+, start its API in Preferences, and allow local network access if the browser asks.');
    }
    if(!posted.ok){
      const why=await readReply(posted);
      const detail=typeof why==='string'?why:why?.message;
      throw new Error('REW rejected the import ('+posted.status+').'+(detail?' '+detail.slice(0,110):''));
    }
    // 202 means queued, not imported. The API exposes the last completed identifier.
    if(posted.status===202){
      let found=false;
      for(let tries=0;tries<16&&!found;tries++){
        await sleep(220);
        try{
          const res=await fetcher(API+IMPORT,{mode:'cors',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(1500)});
          if(res.ok){
            const value=await readReply(res);
            const message=typeof value==='string'?value:value?.identifier??value?.id??value?.message;
            found=message===id || (typeof message==='string'&&message.includes(id)&&message.includes('completed, measurement UUID'));
          }
          if(!found && tries%3===2){
            const summary=await fetcher(API+'/measurements',{mode:'cors',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(1500)});
            if(summary.ok) {
              const value=await readReply(summary);
              found=!!value&&typeof value==='object'&&Object.values(value).some(m=>m?.title===id);
            }
          }
        }catch{}
      }
      if(!found)throw new Error('REW accepted the curve but hasn’t confirmed it. Check REW before sending it again.');
    }else{
      const result=await readReply(posted);
      if(result?.success===false||result?.error)throw new Error('REW could not import the curve.');
    }
    imported++;
    status('Imported '+imported+' of '+curves.length+' into REW.');
  }
  if(imported){
    try {await fetcher(API+'/application/show-main',{method:'POST',
      headers:{'Content-Type':'application/json'},body:'true',mode:'cors',credentials:'omit',signal:AbortSignal.timeout(1500)});} catch {}
  }
  return imported;
}
