const {cleanDriveInput,ratingFromVoltage}=await import('./amp-power.js'+new URL(import.meta.url).search);
const {resolveUnit}=await import('./unit-preferences.js'+new URL(import.meta.url).search);
const units=(n,native,prefs,key)=>{
  const [factor,label]=resolveUnit(native,prefs,key);
  return Number((n*factor).toPrecision(6)).toLocaleString('en-US',{maximumFractionDigits:8})+(label?' '+label:'');
};
const sentence=s=>String(s??'').trim();
const visible=(p,v)=> !p.showWhen || (typeof p.showWhen==='string'?Boolean(v[p.showWhen]):Object.entries('key' in p.showWhen?{[p.showWhen.key]:p.showWhen.value}:p.showWhen).every(([k,val])=>Array.isArray(val)?val.includes(v[k]):v[k]===val));
const finite=Number.isFinite;
const spaces={0:'Infinite horn (0π)',0.5:'Corner (0.5π)',1:'Quarter space (π)',2:'Half space (2π)',4:'Free field (4π)'};

export function summaryResponse(result){
  const freq=result?.freq;
  if(!Array.isArray(freq)||freq.length<2||freq.some((f,i)=>!finite(f)||f<=0||(i&&f<=freq[i-1])))return null;
  const usable=t=>t?.unit==='dB'&&Array.isArray(t.values)&&t.values.length===freq.length&&t.values.filter(v=>finite(v)&&v>-990).length>=2;
  // Consume an existing selected envelope, never calculate one or choose a raw
  // constraint trace here. The unmerged maximum-output module may supply it.
  const maximum=(result.charts?.['maximum-spl']||[]).find(t=>t.id==='maximum-spl'&&usable(t));
  const normal=(result.charts?.power||[]).find(t=>t.id==='spl'&&usable(t));
  const trace=maximum||normal;
  if(!trace)return null;
  return {title:maximum?'Maximum SPL · selected modeled limits':'SPL response · current drive',maximum:!!maximum,freq:[...freq],values:trace.values.map(v=>finite(v)&&v>-990?v:null)};
}

/** Existing Experimental cutaway has scaled rectangular chamber sections.
 * Read only a fitted, current illustration. This is its internal side-view
 * envelope, not a prediction of outer dimensions or wall thickness. */
export function illustratedChamberEnvelope(svg,prefs){
  if(!svg||svg.getAttribute?.('data-stale-layout')==='true'||svg.querySelector('.hr-direct-mount-unfitted'))return [];
  const chambers=[...svg.querySelectorAll('rect.hr-direct-chamber')];
  if(!chambers.length)return [];
  const boxes=chambers.map(n=>{
    const num=k=>Number(n.getAttribute(k));
    const depth=num('data-depth-cm'),h=num('data-section-height-cm'),w=num('width'),height=num('height');
    const rotated=n.getAttribute('data-rotated')==='true';
    const scale=w/(rotated?h:depth),scaleY=height/(rotated?depth:h);
    return {x:num('x'),y:num('y'),w,height,scale,scaleY};
  });
  if(boxes.some(b=>![b.x,b.y,b.w,b.height,b.scale,b.scaleY].every(finite)||b.scale<=0||b.scaleY<=0||Math.abs(b.scale/b.scaleY-1)>.0001))return [];
  const scale=boxes[0].scale;
  if(boxes.some(b=>Math.abs(b.scale/scale-1)>.0001))return [];
  const spanX=(Math.max(...boxes.map(b=>b.x+b.w))-Math.min(...boxes.map(b=>b.x)))/scale;
  const spanY=(Math.max(...boxes.map(b=>b.y+b.height))-Math.min(...boxes.map(b=>b.y)))/scale;
  const length=n=>units(Number(n.toPrecision(3)),'cm',prefs,null);
  const rows=[['Illustrated chamber envelope',length(spanX)+' × '+length(spanY)+' (internal side view, est.)']];
  if(svg.getAttribute?.('data-gross-volume-accounted')==='true'){
    for(const n of chambers){const gross=Number(n.getAttribute('data-gross-volume-litres')),displacement=Number(n.getAttribute('data-port-displacement-litres'));
      if(!pos(gross)||!pos(displacement))continue;
      const id=n.getAttribute('data-component'),label=id==='rearchamber'?'Rear chamber':id.replace('chamber','C');
      rows.push([label+' gross (port air incl.)',units(gross,'L',prefs,null)+' · port air '+units(displacement,'L',prefs,null)]);
    }
  }
  return rows;
}
const pos=x=>finite(x)&&x>0;
const hz=x=>pos(x)?Number(x.toPrecision(3)).toLocaleString('en-US',{maximumFractionDigits:3})+' Hz':null;
const {portCavities}=await import(new URL('./enclosure-port-topology.js'+new URL(import.meta.url).search,import.meta.url));
export function quarterWaveHz(lengthCm,speedCm=34400){return pos(lengthCm)&&pos(speedCm)?speedCm/(4*lengthCm):null;}
export function helmholtzReference(volumesLitres,areaCm2,lengthCm,k,speedCm=34400){
  if(!volumesLitres.length||!volumesLitres.every(pos)||!pos(areaCm2)||!finite(lengthCm)||lengthCm<0||!pos(speedCm))return null;
  // Internal ports couple two compliant cavities; isolated differential-mode
  // reference uses their series equivalent compliance, not the system modes.
  const volume=1000/volumesLitres.reduce((sum,v)=>sum+1/v,0);
  const explicit=finite(k)&&k>=0;
  const effectiveLength=lengthCm+(explicit?k*2*Math.sqrt(areaCm2/Math.PI):0);
  if(!pos(effectiveLength))return null;
  return {frequency:speedCm/(2*Math.PI)*Math.sqrt(areaCm2/(volume*effectiveLength)),explicit,effectiveLength};
}
function soundSpeed(result){
  const trace=result?.charts?.phase?.find(t=>pos(t.phaseSpeed));
  return trace?trace.phaseSpeed*100:34400; // shipped Hornresp default: 34400 cm/s
}
const sectionLength=segments=>segments?.length&&segments.every(s=>pos(s.l))?segments.reduce((sum,s)=>sum+s.l,0):null;
export function designContext({record,template,prefs,result}){
  const v=record.values||{},params=new Map((template.params||[]).map(p=>[p.key,p]));
  const active=k=>params.has(k)&&visible(params.get(k),v)&&pos(v[k]);
  const c=soundSpeed(result),rows=[];
  const length=l=>units(Number(l.toPrecision(4)),'cm',prefs,null);
  const pathMap=new Map((template.sections||[]).map(p=>[p.group,{label:p.label||p.group,segments:record.sections?.[p.group]??p.items??[]}]));
  const path=(label,segments)=>{const l=sectionLength(segments);if(l)rows.push([label,length(l)+' · ¼λ reference '+hz(quarterWaveHz(l,c))]);};
  if(template.mode==='paraflex'){
    const collect=keys=>keys.every(k=>sectionLength(pathMap.get(k)?.segments))?keys.flatMap(k=>pathMap.get(k).segments):[];
    path('Main path',collect(['mainClosed','mainBetween','mainMouth']));
    const ph12=['ph1','ph2'].includes(template.id);
    path(ph12?'Loop path':'Closed-side loop path',collect(ph12?['loopClosed','loopMiddle','loopExit']:['loopClosed','loopMiddle']));
    if(!ph12)path('Separate exit / connector',pathMap.get('loopExit')?.segments);
  }else{
    for(const p of pathMap.values())path(p.label,p.segments);
  }
  if(template.mode==='tapped'){
    const seg=pathMap.get('main')?.segments||[];
    if(sectionLength(seg)){
      const mounts=record.drivers?.rows??[{taps:record.taps??template.taps}];
      const seen=new Set();
      for(const mount of mounts){
        const taps=mount.taps;
        if(!Array.isArray(taps)||taps.length!==2||!taps.every(Number.isInteger)||taps[0]<1||taps[1]>seg.length+1||taps[0]>=taps[1])continue;
        const [a,b]=taps,key=a+':'+b;
        if(seen.has(key))continue;seen.add(key);
        const interval=sectionLength(seg.slice(a-1,b-1));
        const front=sectionLength(seg.slice(a-1)),rear=sectionLength(seg.slice(b-1));
        if(interval)rows.push(['Tap interval S'+a+'–S'+b,length(interval)+' · ¼λ reference '+hz(quarterWaveHz(interval,c))]);
        if(front&&rear)rows.push(['Tap-to-mouth lengths','S'+a+': '+length(front)+' · S'+b+': '+length(rear)]);
      }
    }
  }
  if(pathMap.size===1&&pathMap.has('main')){
    const seg=pathMap.get('main').segments,a=seg[0]?.a,b=seg.at(-1)?.b;
    if(pos(a)&&pos(b))rows.push(['Throat → mouth',units(a,'cm2',prefs,null)+' → '+units(b,'cm2',prefs,null)+' · '+Number((b/a).toPrecision(3))+'×']);
  }
  const port=(label,volumeKeys,a,l,k)=>{
    if(!volumeKeys.every(active)||!active(a)||!params.has(l)||!visible(params.get(l),v)||!finite(v[l])||v[l]<0)return;
    const est=helmholtzReference(volumeKeys.map(key=>v[key]),v[a],v[l],v[k],c);
    if(!est)return;
    rows.push([label,hz(est.frequency)+' · '+(volumeKeys.length===2?'isolated coupled-cavity reference; ':'nominal Helmholtz; ')+(est.explicit?'selected K correction':'physical length, native correction omitted')]);
  };
  if(template.id==='bass-reflex'||v.rear_kind==='vented')port('Rear port estimate',['Vrc'],'Ap','Lpt','Kp');
  for(const [i,chambers] of (portCavities[template.id]||[]).entries()){
    if(!chambers.length)continue;
    const n=i+1,label='Port '+n+' · C'+chambers.join(' ↔ C')+(chambers.length===1?' → outside':'');
    port(label,chambers.map(n=>'Vc'+n),'Ap'+n,'Lp'+n,'Kp'+n);
  }
  if(template.id==='sealed'){
    const ts={...record.driverInputs?.inferred,...record.driverInputs?.provided};
    const mounts=record.drivers?.rows;
    if(active('Vrc')&&pos(ts.Fs)&&pos(ts.Vas)&&(!mounts||mounts.length===1&&mounts[0].mount==='single'))
      rows.push(['Closed-box resonance estimate',hz(ts.Fs*Math.sqrt(1+ts.Vas/v.Vrc))+' · ideal lumped single driver']);
    else rows.push(['Acoustic alignment','Sealed chamber · no vent tuning']);
  }
  return {rows,speed:c,hasReference:rows.some(([k,v])=>v.includes('¼λ')||v.includes('Helmholtz')||v.includes('coupled-cavity'))};
}
export function enclosureSummary({record,template,prefs,name,notes,result,maximumLimits=[],estimatedDimensions=[],modelWarning=''}){
  if(!record||record.stockReadOnly||!template)return null;
  const v=record.values||{},params=new Map((template.params||[]).map(p=>[p.key,p]));
  const groups=[];
  function fmt(key){const p=params.get(key);return p&&visible(p,v)&&finite(v[key])?units(v[key],p.unit,prefs,'param:'+key):null;}
  const positive=k=>params.has(k)&&visible(params.get(k),v)&&finite(v[k])&&v[k]>0;
  const add=(title,rows)=>{const valid=rows.filter(([,value])=>value!=null&&value!=='');if(valid.length)groups.push({title,rows:valid});};
  const driveInput=cleanDriveInput(record.driveInput);
  if(driveInput?.mode==="power")add('Amplifier rating', [['Rated power',units(ratingFromVoltage(v.Eg,driveInput.loadOhms)??0,'W',prefs,null)+' at '+driveInput.loadOhms+' Ω'],['Drive voltage (Eg)',fmt('Eg')]]);
  const chamberRows=[],volumes=[];
  const chamber=(label,key)=>{if(positive(key)){chamberRows.push([label,fmt(key)]);volumes.push(params.get(key)?.unit==='cm3'?v[key]/1000:v[key]);}};
  chamber('Throat chamber','Vtc');
  if(v.rear_kind!=='none')chamber('Rear chamber','Vrc');
  for(let i=1;i<=9;i++)chamber('Chamber '+i,'Vc'+i);
  if(volumes.length>1)chamberRows.push(['Total entered chamber volume',units(volumes.reduce((a,b)=>a+b,0),'L',prefs,null)]);
  add('Enclosure size',[...chamberRows,...estimatedDimensions]);
  const context=designContext({record,template,prefs,result});
  add('Acoustic design references',context.rows);
  const response=summaryResponse(result);
  const limit=record.driveLimit;
  const hp=[record.signal?.system?.highpass,...(record.signal?.system?.filters??[]).filter(b=>b.type==='highpass'&&b.enabled!==false)].filter(Boolean);
  const output=params.get('radiation')?.choices?.find(c=>c.value===v.radiation)?.label;
  let peak=null;
  if(response)response.values.forEach((value,i)=>{if(finite(value)&&(!peak||value>peak.value))peak={value,hz:response.freq[i]};});
  add('Response conditions',[
    ['Radiation space',spaces[v.space]??(finite(v.space)?v.space+'π':null)],
    ['Radiation output',output],
    ['Drive voltage',!response?.maximum&&finite(v.Eg)?fmt('Eg'):null],
    ['Peak in displayed sweep',peak?Number(peak.value.toFixed(1))+' dB at '+hz(peak.hz)+' (sampled, not tuning)':null],
    ...(response?.maximum?maximumLimits:[
      ['Applied Xmax target',finite(limit?.xmax)&&limit.xmax>0?limit.xmax+' mm'+(Object.keys(limit.overrides||{}).length?' (mount overrides selected)':''):null],
      ['Xmax calculation range',limit?.rangeEnabled!==false&&finite(limit?.min)&&finite(limit?.max)?limit.min+'–'+limit.max+' Hz':null],
    ]),
    ['System high-pass',hp.length?hp.map(b=>b.hz+' Hz · '+b.slope+' dB/oct').join('; '):null]
  ]);
  return {name:sentence(name)||template.label||template.id,topology:template.label||template.id,groups,response,notes:sentence(notes),hasReference:context.hasReference,speed:context.speed,modelWarning:sentence(modelWarning)};
}
const disclaimer='Entered acoustic volumes and unfolded paths are not gross cabinet dimensions. Illustration is not a construction drawing.';
const referenceNote=summary=>'Quarter-wave values (c/4L) and nominal port references use '+Number((summary.speed/100).toPrecision(4))+' m/s. These are estimates, not solved tuning or SPL peaks; coupling, flares and radiation shift the actual response.';
export function summaryText(summary,includeNotes=false){
  return [summary.name,summary.topology,...summary.groups.flatMap(g=>['',g.title,...g.rows.map(([k,v])=>k+': '+v)]),
    ...(summary.modelWarning?['',summary.modelWarning]:[]),
    ...(summary.response?['',summary.response.title+' · '+units(summary.response.freq[0],'Hz','metric',null)+'–'+units(summary.response.freq.at(-1),'Hz','metric',null)]:[]),
    ...(includeNotes&&summary.notes?['','Record notes',summary.notes]:[]),'',...(summary.hasReference?[referenceNote(summary)]:[]),disclaimer].join('\n');
}
function diagramCopy(source){
  if(!source)return null;
  const copied=source.cloneNode(true);
  const src=[source,...source.querySelectorAll('*')],dest=[copied,...copied.querySelectorAll('*')];
  const props=['fill','fill-opacity','stroke','stroke-width','stroke-opacity','stroke-linecap','stroke-linejoin','stroke-dasharray','font-family','font-size','font-weight','text-anchor','opacity','visibility','display','paint-order','color'];
  src.forEach((node,i)=>{
    const style=getComputedStyle(node);
    for(const prop of props){const value=style.getPropertyValue(prop);if(value)dest[i].style.setProperty(prop,value);}
  });
  let box=source.viewBox.baseVal;
  try{const b=source.getBBox();if(b.width>0&&b.height>0)box={x:b.x-10,y:b.y-10,width:b.width+20,height:b.height+20};}catch{}
  copied.setAttribute('viewBox',[box.x,box.y,box.width,box.height].join(' '));
  const ratio=box.width>0&&box.height>0?box.width/box.height:0;
  if(!ratio||ratio>12||ratio<.3)return null;
  copied.setAttribute('width',String(box.width));copied.setAttribute('height',String(box.height));
  copied.setAttribute('xmlns','http://www.w3.org/2000/svg');
  copied.style.removeProperty('display');
  return {svg:new XMLSerializer().serializeToString(copied),ratio};
}
async function loadDiagram(source){
  const info=diagramCopy(source);if(!info)return null;
  const url=URL.createObjectURL(new Blob([info.svg],{type:'image/svg+xml;charset=utf-8'}));
  try{const img=new Image();img.src=url;await img.decode();return {...info,img};}catch{return null;}finally{URL.revokeObjectURL(url);}
}
function wrap(ctx,text,width){
  const out=[];
  for(const paragraph of String(text).split('\n')){
    let line='';
    for(const word of paragraph.split(/\s+/)){
      if(line&&ctx.measureText(line+' '+word).width>width){out.push(line);line='';}
      if(ctx.measureText(word).width>width){for(const c of word){if(ctx.measureText(line+c).width>width){out.push(line);line='';}line+=c;}}
      else line+=(line?' ':'')+word;
    }out.push(line);
  }return out;
}
export function summaryPalette(root=document.documentElement){
  const fallback={paper:'#fff',panel:'#f7f9fb',ink:'#17212b',muted:'#526375',accent:'#3a6588',line:'#d4dde5'};
  const probe=root.ownerDocument.createElement('span');probe.hidden=true;root.append(probe);
  try{
    return Object.fromEntries(Object.entries(fallback).map(([key,value])=>{
      probe.style.color='var(--'+key+', '+value+')';
      return [key,getComputedStyle(probe).color||value];
    }));
  }finally{probe.remove();}
}
export function paintSummary(summary,diagram,includeNotes,canvas=document.createElement('canvas'),palette=summaryPalette()){
  const W=1000,pad=40,cW=W-pad*2,ctx=canvas.getContext('2d');
  const ops=[];let y=40;
  function text(s,size,weight,color,x=pad,width=cW,line=size*1.35){
    const font=weight+' '+size+'px system-ui, sans-serif';ctx.font=font;
    for(const l of wrap(ctx,s,width)){const yy=y;ops.push(c=>{c.font=font;c.fillStyle=color;c.fillText(l,x,yy+size);});y+=line;}
  }
  const rect=(x,yy,w,h,color)=>ops.push(c=>{c.fillStyle=color;c.fillRect(x,yy,w,h);});
  const {paper,panel,ink,muted,accent,line}=palette;
  text('Hornresp Extended  /  Enclosure summary',15,650,muted);y+=12;
  text(summary.name,35,700,ink);if(summary.topology!==summary.name)text(summary.topology,20,600,accent);y+=14;
  rect(pad,y,cW,1,line);y+=20;
  if(diagram){const h=Math.min(225,(cW-42)/diagram.ratio),w=h*diagram.ratio,yy=y;
    rect(pad,yy,cW,h+58,panel);
    y+=12;text('System Model',19,650,ink,pad+16,cW-32);
    ops.push(c=>c.drawImage(diagram.img,(W-w)/2,yy+44,w,h));y=yy+h+68;
  }
  if(summary.modelWarning){text(summary.modelWarning,15,500,muted);y+=12;}
  // The response is drawn from active-record samples, not a potentially
  // compared graph or a screenshot that may show old data.
  if(summary.response){
    const {freq,values,title}=summary.response;
    const graphStart=y,graphIndex=ops.length;
    y+=13;text(title+' (dB)',21,650,ink,pad+16,cW-32);y+=5;
    const left=pad+64,top=y+8,width=cW-88,height=200;
    const fMin=Math.log10(freq[0]),fMax=Math.log10(freq.at(-1));
    const available=values.filter(finite);
    let min=Math.floor(Math.min(...available)/10)*10,max=Math.ceil(Math.max(...available)/10)*10;
    if(max-min<20){min-=10;max+=10;}
    const step=Math.max(10,Math.ceil((max-min)/50)*10);
    const X=f=>left+width*(Math.log10(f)-fMin)/(fMax-fMin);
    const Y=v=>top+height*(max-v)/(max-min);
    ops.push(c=>{
      c.fillStyle=panel;c.fillRect(left,top,width,height);
      c.lineWidth=1;c.font='14px system-ui';c.fillStyle=muted;
      for(let v=Math.ceil(min/step)*step;v<=max;v+=step){
        const yy=Y(v);c.strokeStyle=line;c.beginPath();c.moveTo(left,yy);c.lineTo(left+width,yy);c.stroke();c.fillText(String(v),left-42,yy+5);
      }
      const ticks=[];
      for(let e=Math.floor(fMin);e<=Math.ceil(fMax);e++)for(const m of [1,2,5]){
        const f=m*10**e;if(f>=freq[0]&&f<=freq.at(-1))ticks.push(f);
      }
      let last=-Infinity;
      for(const f of ticks){const xx=X(f);c.strokeStyle=line;c.beginPath();c.moveTo(xx,top);c.lineTo(xx,top+height);c.stroke();if(xx-last>46){c.fillText(f>=1000?f/1000+'k':String(f),xx-10,top+height+18);last=xx;}}
      c.fillText('Hz',left+width+5,top+height+18);
      c.strokeStyle=accent;c.lineWidth=2.7;c.beginPath();let drawing=false;
      values.forEach((v,i)=>{if(!finite(v)){drawing=false;return;}const x=X(freq[i]),yy=Y(v);if(drawing)c.lineTo(x,yy);else c.moveTo(x,yy);drawing=true;});c.stroke();
    });
    y+=height+42;
    const graphHeight=y-graphStart;
    ops.splice(graphIndex,0,c=>{c.fillStyle=panel;c.fillRect(pad,graphStart,cW,graphHeight);});
    y+=14;
  }else{text('Response unavailable for this record.',17,500,muted);y+=10;}
  // Keep share images readable and bounded even for pathological thousands of
  // segments; Copy Text always returns the complete input list.
  let shown=0,omitted=0;
  for(const group of summary.groups){
    const rows=group.rows.filter(()=>{if(shown>=90){omitted++;return false;}shown++;return true;});
    if(!rows.length)continue;
    const cardStart=y,cardIndex=ops.length,inset=18,split=300;
    y+=13;text(group.title,20,650,ink,pad+inset,cW-inset*2);y+=12;
    for(let i=0;i<rows.length;i++){
      const [key,value]=rows[i],start=y;
      text(key,16,550,muted,pad+inset,split-inset-20);
      const keyEnd=y;y=start;text(value,18,500,ink,pad+split,cW-split-inset);
      y=Math.max(y,keyEnd)+10;
      if(i<rows.length-1){rect(pad+inset,y,cW-inset*2,1,line);y+=10;}
    }
    y+=3;const cardHeight=y-cardStart;
    ops.splice(cardIndex,0,c=>{c.fillStyle=panel;c.fillRect(pad,cardStart,cW,cardHeight);});
    y+=12;
  }
  if(omitted)text(omitted+' further rows omitted from image. Copy Text includes the full list.',17,600,accent);
  if(includeNotes&&summary.notes){const note=summary.notes.slice(0,600);text('Record notes',20,650,ink);text(note+(note.length<summary.notes.length?' … (abridged; full notes in Copy Text)':''),17,400,ink);y+=9;}
  if(summary.hasReference){text(referenceNote(summary),16,500,muted);y+=5;}
  text(disclaimer,16,500,muted);
  canvas.width=W;canvas.height=Math.ceil(y+pad);
  ctx.fillStyle=paper;ctx.fillRect(0,0,W,canvas.height);ctx.textBaseline='alphabetic';ops.forEach(op=>op(ctx));return canvas;
}
function pngBlob(canvas){return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Image generation failed.')),'image/png'));}
export function createSpecSummaryDialog({snapshot,diagramSource}){
  const dlg=document.createElement('dialog');dlg.id='spec-summary-dialog';dlg.setAttribute('aria-labelledby','spec-summary-title');
  dlg.innerHTML='<header class="spec-summary-header"><div><h2 id="spec-summary-title">Enclosure summary</h2><p class="hr-format-secondary">Share the modeled enclosure and response.</p></div><form method="dialog"><button type="submit" class="hr-format-command">Close</button></form></header><div class="spec-summary-layout"><section class="spec-summary-preview-section hr-format-group" aria-label="Preview"><h3 class="hr-format-section-title">Preview</h3><div class="spec-summary-preview"></div></section><aside class="spec-summary-export hr-format-group"><h3 class="hr-format-section-title">Export</h3><label class="spec-summary-notes"><input type="checkbox"> Include record notes</label><div class="spec-summary-actions"><button class="hr-format-command" type="button" data-action="copy" data-format-action="primary">Copy image</button><button class="hr-format-command" type="button" data-action="download">Download PNG</button><button class="hr-format-command" type="button" data-action="text">Copy text</button></div><p class="spec-summary-status" role="status" aria-live="polite"></p></aside></div>';
  document.body.append(dlg);
  const preview=dlg.querySelector('.spec-summary-preview'),check=dlg.querySelector('input'),msg=dlg.querySelector('.spec-summary-status'),buttons=Array.from(dlg.querySelectorAll('[data-action]'));
  let summary,diagram,canvas,blob,version=0;
  function enable(value){buttons.forEach(b=>b.disabled=!value);}
  async function update(){const token=++version;enable(false);blob=null;msg.textContent='Preparing image…';
    try{canvas=paintSummary(summary,diagram,check.checked);canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Enclosure summary image preview');preview.replaceChildren(canvas);const png=await pngBlob(canvas);if(token!==version)return;blob=png;enable(true);msg.textContent='';}
    catch(error){if(token===version)msg.textContent=error.message;}
  }
  check.addEventListener('change',update);
  buttons.forEach(b=>b.addEventListener('click',async()=>{
    if(!blob)return;
    try{
      if(b.dataset.action==='text'){await navigator.clipboard.writeText(summaryText(summary,check.checked));msg.textContent='Summary text copied.';}
      if(b.dataset.action==='copy'){if(!navigator.clipboard?.write||!window.ClipboardItem)throw new Error('Image clipboard is unavailable. Use Download PNG.');await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);msg.textContent='Image copied to clipboard.';}
      if(b.dataset.action==='download'){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(summary.name.replace(/[^a-z0-9_-]+/gi,'-').replace(/^-|-$/g,'')||'enclosure')+'-summary.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);msg.textContent='PNG downloaded.';}
    } catch(error){msg.textContent=b.dataset.action==='copy'?'Could not copy image. Use Download PNG.':error.message;}
  }));
  return async function open(){
    summary=enclosureSummary(snapshot());if(!summary)return;
    check.checked=false;check.disabled=!summary.notes;diagram=null;dlg.showModal();enable(false);msg.textContent='Preparing image…';
    try{diagram=await loadDiagram(diagramSource());}catch{}
    if(dlg.open)await update();
  };
}
