const {cleanDriveInput,ratingFromVoltage}=await import('./amp-power.js'+new URL(import.meta.url).search);
const {resolveUnit}=await import('./unit-preferences.js'+new URL(import.meta.url).search);
const units=(n,native,prefs,key)=>{
  const [factor,label]=resolveUnit(native,prefs,key);
  return Number((n*factor).toPrecision(6)).toLocaleString('en-US',{maximumFractionDigits:8})+(label?' '+label:'');
};
const profileNames={Con:'Conical',Exp:'Exponential',Cyl:'Cylindrical',Par:'Parabolic',Hyp:'Hypex',Bes:'Bessel'};
const sentence=s=>String(s??'').trim();
const visible=(p,v)=> !p.showWhen || (typeof p.showWhen==='string'?Boolean(v[p.showWhen]):Object.entries('key' in p.showWhen?{[p.showWhen.key]:p.showWhen.value}:p.showWhen).every(([k,val])=>Array.isArray(val)?val.includes(v[k]):v[k]===val));
export function enclosureSummary({record,template,prefs,name,notes,modelNotes=[],estimatedDimensions=[]}){
  if(!record||record.stockReadOnly||!template)return null;
  const v=record.values||{},params=new Map((template.params||[]).map(p=>[p.key,p]));
  const groups=[];
  function fmt(key){const p=params.get(key);return p&&visible(p,v)&&Number.isFinite(v[key])?units(v[key],p.unit,prefs,'param:'+key):null;}
  function choice(key){const p=params.get(key);return p&&visible(p,v)?(p.choices?.find(c=>typeof c==='object'&&c.value===v[key])?.label??(v[key]==null?null:String(v[key]))):null;}
  const positive=k=>visible(params.get(k)||{},v)&&Number.isFinite(v[k])&&v[k]>0;
  const add=(title,rows)=>{const valid=rows.filter(([,value])=>value!=null&&value!=='');if(valid.length)groups.push({title,rows:valid});};
  const rows=record.drivers?.rows||[{mount:'single',taps:record.taps??template.taps}];
  const count=rows.reduce((n,r)=>n+(r.mount==='isobaric'?2:1),0);
  const arrangement=count+' '+(count===1?'driver':'drivers')+(rows.some(r=>r.mount==='isobaric')?' · '+rows.length+' mounts (isobaric pairs where selected)':'')+(rows.length>1?' · '+(record.drivers?.wiring||'parallel')+' mounts':'')+(record.drivers?.sharedChambers?' · shared chambers':'');
  const driveInput=cleanDriveInput(record.driveInput);
  if(driveInput?.mode==="power")add('Amplifier rating', [['Rated power',units(ratingFromVoltage(v.Eg,driveInput.loadOhms)??0,'W',prefs,null)+' at '+driveInput.loadOhms+' Ω'],['Drive voltage (Eg)',fmt('Eg')]]);
  add('Driver', [['Model',sentence(record.hornrespDriver?.name)||'Unnamed / native parameters'],['Arrangement',arrangement],
    ['Nominal reference load',driveInput?.mode!=='power'&&record.nominalLoadOhms>0?record.nominalLoadOhms+' Ω':null],
    ['Effective cone area (Sd)',fmt('Sd')],['Driver diameter',record.hornrespDriver?.dimensionsCm?.diameter?units(record.hornrespDriver.dimensionsCm.diameter,'cm',prefs,'driver:diameter'):null],
    ['Mounting depth',record.hornrespDriver?.dimensionsCm?.depth?units(record.hornrespDriver.dimensionsCm.depth,'cm',prefs,'driver:depth'):null]]);
  const chamberRows=[],portRows=[];
  const chamber=(label,volume,depth,area)=>{
    if(!positive(volume))return;
    chamberRows.push([label,[fmt(volume),positive(depth)?fmt(depth)+' deep':null,positive(area)?fmt(area)+' section':null].filter(Boolean).join(' · ')]);
  };
  chamber('Throat chamber','Vtc',null,'Atc');
  if(v.rear_kind!=='none')chamber('Rear chamber','Vrc','Lrc');
  for(let i=1;i<=9;i++)chamber('Chamber '+i,'Vc'+i,'Lc'+i);
  const port=(label,area,length)=>{
    if(positive(area)&&positive(length))portRows.push([label,fmt(area)+' × '+fmt(length)+' long']);
  };
  if(v.rear_kind!=='none'&&(template.mode!=='tapped'||positive('Vrc')))port(template.mode==='tapped'?'Rear tap duct':'Rear port','Ap','Lpt');
  for(let i=1;i<=9;i++){
    const duct=i===1&&params.has('Lp')&&!params.has('Lp1');
    if(duct&&!positive('Vtc'))continue;
    port(duct?'Throat duct':'Port '+i,'Ap'+i,duct?'Lp':'Lp'+i);
  }
  if(template.family==='direct'&&rows.length===1&&rows[0].mount==='single'&&chamberRows.length>1){
    const total=[1,2,3,4,5,6,7,8,9].reduce((n,i)=>n+(positive('Vc'+i)?v['Vc'+i]:0),0);
    if(total>0)chamberRows.push(['Sum of entered chamber volumes',units(total,'L',prefs,null)+' (not gross cabinet volume)']);
  }
  add('Acoustic chamber inputs',chamberRows);
  add('Acoustic port / duct inputs',portRows);
  add('Other enclosure inputs',[['Rear chamber type',choice('rear_kind')],['Acoustic lining depth',positive('Tal')?fmt('Tal'):null],['Baffle area',positive('baffle_area')?fmt('baffle_area'):null],
    ['Front frame depth',positive('front_depth')?fmt('front_depth'):null],['Rear frame depth',positive('rear_depth')?fmt('rear_depth'):null],
    ['Passive radiator area',positive('Sp1')?fmt('Sp1'):null],['Passive added mass',fmt('Added Mass')],
    ...[1,2,3].map(i=>['Chamber '+i+' driver offset',positive('Lo'+i)?fmt('Lo'+i):null])]);
  for(const path of template.sections||[]){
    const segments=record.sections?.[path.group]??path.items??[],offset=path.stationOffset??1;
    if(!segments.length)continue;
    const u=segments.map((s,i)=>{
      const at=offset+i,idx='L'+at+(at<9?'':'–')+(at+1);
      const linked=i>0&&path.continuous!==false&&path.linkAreas!==false&&(path.continuous===true||path.linkAreas===true||segments[i-1].b===s.a);
      const steppedStart=i>0&&!linked,steppedEnd=i<segments.length-1&&path.continuous!==true&&path.linkAreas!==true&&(path.continuous===false||path.linkAreas===false||s.b!==segments[i+1].a);
      const a='S'+at+(steppedStart?' (downstream)':''),b='S'+(at+1)+(steppedEnd?' (upstream)':'');
      const key=(a)=>'geometry:'+path.group+':'+a+':area';
      const shape=profileNames[s.profile]||s.profile;
      return [idx,units(s.l,'cm',prefs,'geometry:'+path.group+':'+idx+':length')+' · '+shape+(s.param!=null?' ('+s.param+')':'')+' · '+units(s.a,'cm2',prefs,key(a))+' → '+units(s.b,'cm2',prefs,key(b))];
    });
    add((path.label||path.group)+' · '+segments.length+' segments',[['Unfolded path length',units(segments.reduce((n,s)=>n+s.l,0),'cm',prefs,null)],...u]);
  }
  add('Connections',[
    ...rows.map((r,i)=>['Mount '+(i+1),[r.mount==='isobaric'?'Isobaric · '+(r.coilWiring||record.drivers?.wiring||'parallel')+' coil wiring':null,
      template.mode==='tapped'&&r.taps?.length?r.taps.map(s=>'S'+s).join(' → '):null].filter(Boolean).join(' · ')]),
    ...['entry_station','stub_station','front_entry_station','rear_entry_station'].map(k=>[(params.get(k)?.label||k),positive(k)?'S'+v[k]:null])
  ]);
  add('Estimated physical dimensions',estimatedDimensions);
  add('Model illustration assumptions',modelNotes.map((note,i)=>['Illustration '+(i+1),note]));
  add('Simulation setup',[['Radiation space',choice('space')],['Radiation',choice('radiation')],['Spacing',positive('spacing')?fmt('spacing'):null],['Drive voltage',fmt('Eg')],['Series resistance',fmt('Rg')]]);
  return {name:sentence(name)||template.label||template.id,topology:template.label||template.id,groups,notes:sentence(notes)};
}

export function summaryText(summary,includeNotes=false){
  return [summary.name,summary.topology,...summary.groups.flatMap(g=>['',g.title,...g.rows.map(([k,v])=>k+': '+v)]),
    ...(includeNotes&&summary.notes?['','Record notes',summary.notes]:[]),'','Acoustic model inputs · not construction dimensions or a build plan.'].join('\n');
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
export function paintSummary(summary,diagram,includeNotes,canvas=document.createElement('canvas')){
  const W=1000,pad=40,cW=W-pad*2,ctx=canvas.getContext('2d');
  const ops=[];let y=40;
  function text(s,size,weight,color,x=pad,width=cW,line=size*1.35){
    const font=weight+' '+size+'px system-ui, sans-serif';ctx.font=font;
    for(const l of wrap(ctx,s,width)){const yy=y;ops.push(c=>{c.font=font;c.fillStyle=color;c.fillText(l,x,yy+size);});y+=line;}
  }
  const rect=(x,yy,w,h,color)=>ops.push(c=>{c.fillStyle=color;c.fillRect(x,yy,w,h);});
  const ink='#17212b',muted='#526375',accent='#3a6588';
  text('HORNRESP EXTENDED  /  ENCLOSURE SUMMARY',15,700,accent);y+=10;
  text(summary.name,33,700,ink);text(summary.topology,22,500,muted);y+=16;
  if(diagram){const h=Math.min(280,(cW-42)/diagram.ratio),w=h*diagram.ratio,yy=y;
    rect(pad,yy,cW,h+20,diagram.dark?'#20242a':'#f4f6f8');
    ops.push(c=>c.drawImage(diagram.img,(W-w)/2,yy+10,w,h));y+=h+30;
    text('Model diagram · illustrative, not a construction drawing',15,500,muted);y+=8;
  }
  // Keep share images readable and bounded even for pathological thousands of
  // segments; Copy Text always returns the complete input list.
  let shown=0,omitted=0;
  for(const group of summary.groups){
    const rows=group.rows.filter(()=>{if(shown>=90){omitted++;return false;}shown++;return true;});
    if(!rows.length)continue;
    rect(pad,y,cW,1,'#d4dde5');y+=10;text(group.title.toUpperCase(),16,700,accent);y+=6;
    for(const [key,value] of rows){
      const start=y,split=265;
      text(key,16,600,muted,pad,split-15);
      const keyEnd=y;y=start;text(value,18,500,ink,pad+split,cW-split);y=Math.max(y,keyEnd)+7;
    }y+=8;
  }
  if(omitted)text(omitted+' further rows omitted from image. Copy Text includes the full list.',17,600,accent);
  if(includeNotes&&summary.notes){const note=summary.notes.slice(0,600);text('RECORD NOTES',16,700,accent);text(note+(note.length<summary.notes.length?' … (abridged; full notes in Copy Text)':''),17,400,ink);y+=9;}
  text('Acoustic model inputs · not construction dimensions or a build plan.',16,500,muted);
  canvas.width=W;canvas.height=Math.ceil(y+pad);
  ctx.fillStyle='#fff';ctx.fillRect(0,0,W,canvas.height);ctx.textBaseline='alphabetic';ops.forEach(op=>op(ctx));return canvas;
}
function pngBlob(canvas){return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Image generation failed.')),'image/png'));}
export function createSpecSummaryDialog({snapshot,diagramSource}){
  const dlg=document.createElement('dialog');dlg.id='spec-summary-dialog';dlg.setAttribute('aria-labelledby','spec-summary-title');
  dlg.innerHTML='<header><h2 id="spec-summary-title">Enclosure summary</h2><p>Review or share a snapshot of the active acoustic model.</p></header><div class="spec-summary-preview"></div><label class="spec-summary-notes"><input type="checkbox"> Include record notes</label><p class="spec-summary-status" role="status" aria-live="polite"></p><div class="editor-actions spec-summary-actions"><form method="dialog"><button>Close</button></form><button type="button" data-action="text">Copy text</button><button type="button" data-action="download">Download PNG</button><button type="button" data-action="copy">Copy image</button></div>';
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
    try{diagram=await loadDiagram(diagramSource());if(diagram)diagram.dark=document.documentElement.dataset.theme==='dark';}catch{}
    if(dlg.open)await update();
  };
}
