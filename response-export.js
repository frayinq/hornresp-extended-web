/** File exports preserve the solved frequency samples, not interpolated graph pixels. */
const finite=Number.isFinite;
const cleanName=s=>String(s||'Response').replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').trim().slice(0,100)||'Response';
const sourceId=t=>t.sourceTraceId??t.id;
const sameRecord=(a,b)=>a.comparisonRecordId===b.comparisonRecordId;
const csv=s=>'"'+String(s).replaceAll('"','""').replace(/^\s*[=+@-]/,x=>"'"+x)+'"';
const spl=t=>t.unit==='dB'||/^db\s*spl$/i.test(t.unit||'');
const imp=t=>t.unit==='Ω'||/^ohms?$/i.test(t.unit||'');
const fmt=n=>String(Number(n.toPrecision(10)));
function frequencies(graph){
  const f=graph?.frequencies;
  if(!Array.isArray(f)||f.length<2)throw new Error('Calculate a response before exporting.');
  return f;
}
function phaseFor(graph,t){
  if(Array.isArray(t.phaseValues))return t.phaseValues;
  if(!spl(t)||sourceId(t)!=='spl')return null;
  return graph.charts?.phase?.find(p=>sameRecord(t,p)&&sourceId(p)==='acoustic-phase'&&p.unit==='°')?.values??null;
}
export function curveFiles(graph,{name='Hornresp response',all=false}={}){
  const f=frequencies(graph), extension=graph.id==='impedance'?'zma':graph.id==='power'?'frd':null;
  if(!extension)return [];
  const traces=(all?graph.charts?.[graph.id]:graph.traces)??[];
  const used=new Set(), out=[];
  for(const t of traces.filter(extension==='zma'?imp:spl)){
    if(!Array.isArray(t.values)||t.values.length!==f.length)continue;
    const phases=phaseFor(graph,t);
    const withPhase=Array.isArray(phases)&&phases.length===f.length&&phases.some(finite);
    // ZMA represents complex impedance, never substitute zero electrical phase.
    if(extension==='zma'&&!withPhase)continue;
    const points=[];
    for(let i=0;i<f.length;i++){
      const hz=f[i],v=t.values[i],p=phases?.[i];
      if(!finite(hz)||hz<=0||!finite(v)||(extension==='zma'&&v<0)||(withPhase&&!finite(p)))continue;
      points.push([hz,v,...(withPhase?[p]:[])]);
    }
    if(points.length<2)continue;
    const base=cleanName(name+' - '+(t.label||graph.label||extension));
    let filename=base+'.'+extension;
    for(let n=2;used.has(filename);n++)filename=base+' ('+n+').'+extension;
    used.add(filename);
    const header='* Hornresp Extended: '+String(t.label||'Response').replace(/[\r\n]/g,' ')+'\r\n* Frequency (Hz) '+(extension==='zma'?'Impedance (ohms)':'SPL (dB)')+(withPhase?' Phase (degrees)':' — magnitude only; phase unavailable');
    out.push({suggestedName:filename,text:header+'\r\n'+points.map(row=>row.map(fmt).join(' ')).join('\r\n')+'\r\n'});
  }
  return out;
}
export function allResponseCsv(graph,{name='Hornresp response'}={}){
  const f=frequencies(graph), columns=[];
  for(const [panel,traces] of Object.entries(graph.charts??{})){
    for(const t of traces??[]){
      if(!Array.isArray(t.values)||t.values.length!==f.length||!t.values.some(finite))continue;
      columns.push({label:panel+' · '+(t.label||t.id)+' ('+t.unit+')',values:t.values});
      if(imp(t)&&Array.isArray(t.phaseValues)&&t.phaseValues.length===f.length)
        columns.push({label:panel+' · '+(t.label||t.id)+' phase (deg)',values:t.phaseValues});
    }
  }
  if(!columns.length)throw new Error('No calculated response data is available.');
  const rows=[['Frequency (Hz)',...columns.map(c=>csv(c.label))].join(',')];
  f.forEach((hz,i)=>{if(finite(hz)&&hz>0)rows.push([fmt(hz),...columns.map(c=>finite(c.values[i])?fmt(c.values[i]):'')].join(','));});
  return {suggestedName:cleanName(name)+' - all response data.csv',text:rows.join('\r\n')+'\r\n'};
}
// Minimal uncompressed ZIP writer. One click downloads multiple curves without browser multi-download prompts.
const encoder=new TextEncoder();
function crc32(bytes){let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^(0xedb88320&-(crc&1));}return (crc^0xffffffff)>>>0;}
function block(size,write){const b=new Uint8Array(size);const v=new DataView(b.buffer);write((o,x)=>v.setUint16(o,x,true),(o,x)=>v.setUint32(o,x,true));return b;}
export function zipResponseFiles(files,name){
  const parts=[],central=[];let offset=0,dirSize=0;
  for(const file of files){
    const filename=encoder.encode(file.suggestedName),data=encoder.encode(file.text),crc=crc32(data);
    const local=block(30,(u16,u32)=>{u32(0,0x04034b50);u16(4,20);u16(6,0x800);u16(12,33);u32(14,crc);u32(18,data.length);u32(22,data.length);u16(26,filename.length);});
    const entry=block(46,(u16,u32)=>{u32(0,0x02014b50);u16(4,20);u16(6,20);u16(8,0x800);u16(14,33);u32(16,crc);u32(20,data.length);u32(24,data.length);u16(28,filename.length);u32(42,offset);});
    parts.push(local,filename,data);central.push(entry,filename);offset+=local.length+filename.length+data.length;dirSize+=entry.length+filename.length;
  }
  const end=block(22,(u16,u32)=>{u32(0,0x06054b50);u16(8,files.length);u16(10,files.length);u32(12,dirSize);u32(16,offset);});
  const bytes=new Uint8Array(offset+dirSize+end.length);let at=0;
  for(const part of [...parts,...central,end]){bytes.set(part,at);at+=part.length;}
  return {suggestedName:cleanName(name)+'.zip',bytes};
}
export function allResponseFiles(graph,{name='Hornresp response'}={}){
  const csv=allResponseCsv(graph,{name}), files=[csv,...curveFiles({...graph,id:'power'},{name,all:true}),...curveFiles({...graph,id:'impedance'},{name,all:true})];
  return zipResponseFiles(files,name+' - response files');
}
