/** Physical acceptance boundary for the experimental direct views.
 * Input is the acoustic record, never a previous drawing. Dimensions in cm,
 * areas cm², volumes L. No SVG, search scores or mutable editor references. */
const {wallPorts}=await import(new URL("./wall-port.js"+new URL(import.meta.url).search,import.meta.url));
const {straightSeries}=await import(new URL("./series-layout.js"+new URL(import.meta.url).search,import.meta.url));
const {internalReflex}=await import(new URL("./reflex-layout.js"+new URL(import.meta.url).search,import.meta.url));
const {portCavities}=await import(new URL("./enclosure-port-topology.js"+new URL(import.meta.url).search,import.meta.url));
const diameter=a=>2*Math.sqrt(a/Math.PI);
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(a),Math.abs(b));
const positive=n=>Number.isFinite(n)&&n>0;
const sameSet=(a,b)=>a.length===b.length&&new Set(a).size===a.length&&b.every(x=>a.includes(x));
const frozen=items=>Object.freeze(items.map(x=>Object.freeze(x)));
export function directIntent(id,state,locks=[]){
 const v=state.values, dims=state.hornrespDriver?.dimensionsCm??{}, rows=state.drivers?.rows??[];
 const frame=positive(dims.diameter)?dims.diameter:1.2*diameter(v.Sd);
 const motor=positive(dims.depth)?dims.depth:.45*frame;
 const rooms=[],ports=[];
 for(const [i,key,length] of [[0,'Vrc','Lrc'],[1,'Vc1','Lc1'],[2,'Vc2','Lc2'],[3,'Vc3','Lc3']]){
  const room=i?'chamber'+i:'rearchamber';
  if(v[key]>0)rooms.push({id:room,volume:v[key],depth:v[length],locked:locks.includes(room),offset:v['Lo'+i]||0});
  const area=v[i?'Ap'+i:'Ap'];
  if(area>0){
   const ends=i?(portCavities[id]?.[i-1]??[]).map(n=>'chamber'+n):['rearchamber'];
   if(ends.length===1)ends.push('air');
   ports.push({id:i?'port'+i:'rearport',area,length:v[i?'Lp'+i:'Lpt'],ends:Object.freeze(ends)});
  }
 }
 const rear=rooms.some(c=>c.id==='rearchamber');
 const ends=rear?['rearchamber','air']:['dbr','abc'].includes(id)?['chamber1','air']:['chamber2','chamber1'];
 return Object.freeze({id,rooms:frozen(rooms),ports:frozen(ports),frame,motor,ends:Object.freeze(ends),
   driverSource:[dims.diameter,dims.depth].map(n=>positive(n)?'entered':'estimated').join('/'),
   single:rows.length<=1&&rows[0]?.mount!=='isobaric',passive:id==='passive-radiator'?v.Sp1:0});
}
const box=c=>[c.x,c.y,c.x+c.w,c.y+c.h];
const hit=(a,b)=>[0,1].every(i=>Math.min(a[i+2],b[i+2])-Math.max(a[i],b[i])>1e-7);
const contains=(a,b)=>[0,1].every(i=>a[i]<=b[i]+1e-7&&b[i+2]<=a[i+2]+1e-7);
const span=(a,b,i)=>Math.max(0,Math.min(a[i+2],b[i+2])-Math.max(a[i],b[i]));
const strip=(a,b,r)=>a[0]===b[0]?[a[0]-r,Math.min(a[1],b[1]),a[0]+r,Math.max(a[1],b[1])]:
 [Math.min(a[0],b[0]),a[1]-r,Math.max(a[0],b[0]),a[1]+r];
const at=(m,d=0)=>m.axis==='x'?[m.at+m.sign*d,m.center]:[m.center,m.at+m.sign*d];
const onFace=(room,m)=>{
 const b=box(room),n=m.axis==='x'?0:1,t=1-n,r=m.diam/2;
 return (close(b[n],m.at)||close(b[n+2],m.at))&&m.center-r>=b[t]-1e-7&&m.center+r<=b[t+2]+1e-7;
};
// Check final coordinates after all routing, dimension adjustments and reuse.
// A failed projection says nothing about the validity of the acoustic record.
export function inspectCabinet(intent,l){
 if(!l||l.offsetProjection)return ['no assembly'];
 const issues=new Set(),fail=code=>issues.add(code);
 if(l.notes.length||l.mounts.some(m=>!m.routeFits||!m.depthFits||!m.apertureFits))fail('placement');
 if(!intent.rooms.length)return intent.ports.length?['missing chamber']:[...issues]; // open frames retain legacy handling
 if(!intent.single)fail('multiple sources');
 const rooms=new Map(l.chambers.map(c=>[c.part.id,c])), ducts=l.mounts.filter(m=>m.type==='port');
 const drivers=l.mounts.filter(m=>m.type==='driver'),driver=drivers[0];
 if(!sameSet(l.chambers.map(c=>c.part.id),intent.rooms.map(c=>c.id)))fail('chamber set');
 if(!sameSet(ducts.map(m=>m.portPart?.id),intent.ports.map(p=>p.id)))fail('port set');
 if(drivers.length!==1||!close(driver.diam,intent.frame)||!close(driver.length,intent.motor)||
    driver.from!==intent.ends[0]||driver.to!==intent.ends[1])fail('driver');
 const passive=l.mounts.filter(m=>m.type==='passive-radiator');
 if(passive.length!==(intent.passive?1:0)||passive.some(m=>!close(m.diam,diameter(intent.passive))))fail('passive radiator');
 if(issues.size)return [...issues];
 const displaced=new Map(intent.rooms.map(c=>[c.id,0])),solids=[],exits=[];
 const hasTap=intent.rooms.some(c=>c.offset>0);
 for(const [i,c] of l.chambers.entries()){
  if(![c.w,c.h].every(positive)||!box(c).every(Number.isFinite))fail('dimensions');
  if(l.chambers.slice(i+1).some(d=>hit(box(c),box(d))))fail('chamber overlap');
 }
 for(const m of l.mounts){
  if(!['x','y'].includes(m.axis)||Math.abs(m.sign)!==1||!Number.isFinite(m.center)||!positive(m.diam))fail('mount');
  for(const id of [m.from,m.to].filter(x=>x!=='air')){
   const room=rooms.get(id);
   if(!room||!onFace(room,m)||(room.part.sectionWidth??room.part.diam)<m.diam-1e-7)fail('opening');
  }
  // Even a zero-length connection needs a full cut through the board.
  if(l.boards.some(w=>w.axis===m.axis&&close(w.at,m.at)&&w.hi>m.center-m.diam/2+1e-7&&w.lo<m.center+m.diam/2-1e-7))fail('closed opening');
 }
 const motor=strip(at(driver),at(driver,intent.motor),intent.frame/2);
 if(!rooms.has(driver.from))return ['missing driver host'];
 if(!contains(box(rooms.get(driver.from)),motor))fail('motor');
 const reserve=strip(at(driver,-intent.frame/2),at(driver,intent.motor+intent.frame/2),intent.frame/2);
 if(!contains(box(rooms.get(driver.from)),strip(at(driver),at(driver,intent.motor+intent.frame/2),intent.frame/2)))fail('motor clearance');
 if(rooms.has(driver.to)&&!contains(box(rooms.get(driver.to)),strip(at(driver),at(driver,-intent.frame/2),intent.frame/2)))fail('cone clearance');
 solids.push(motor);
 for(const m of ducts){
  const p=intent.ports.find(q=>q.id===m.portPart.id);
  if(!p||!sameSet([m.from,m.to],p.ends)||!close(m.length,p.length)||!close(m.diam,diameter(p.area))||!close(m.portPart.area,p.area)){fail('port identity');continue;}
  const r=m.diam/2,points=m.points??[],origin=at(m),runs=[];
  let length=0,mounted=p.length===0;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],axis=a[0]===b[0]?1:0,run=strip(a,b,r);
   if(a[1-axis]!==b[1-axis]||![...a,...b].every(Number.isFinite)){fail('route');continue;}
   const distance=Math.abs(a[axis]-b[axis]);
   length+=distance;
   if(axis===(m.axis==='x'?0:1)&&close(a[1-axis],origin[1-axis])&&origin[axis]>=run[axis]-1e-7&&origin[axis]<=run[axis+2]+1e-7)mounted=true;
   let inside=0;
   for(const [id,c] of rooms){
    const rect=box(c);
    if(!hit(rect,run))continue;
    if(m.external||!p.ends.includes(id)||!close(span(rect,run,1-axis),m.diam)){fail('duct crossing');continue;}
    const d=span(rect,run,axis);
    displaced.set(id,displaced.get(id)+p.area*d/1000);inside+=d;
   }
   if(!m.external&&!close(inside,distance))fail('uncontained duct');
   if(runs.slice(0,-1).some(q=>hit(q,run)))fail('self intersection');
   runs.push(run);
  }
  for(let i=1;i+1<points.length;i++){
   const [x,y]=points[i],a=points[i-1],b=points[i+1];
   // A crossing of the partition may be recorded as two collinear
   // lengths so the volumes can be attributed separately.
   if(a[0]===b[0]||a[1]===b[1]){
    if((x-a[0])*(b[0]-x)+(y-a[1])*(b[1]-y)<=0)fail('reversed duct');
    continue;
   }
   const corner=[x-r,y-r,x+r,y+r];
   if(solids.some(s=>hit(s,corner))||[...rooms].some(([id,c])=>hit(box(c),corner)&&(m.external||!p.ends.includes(id))))fail('bend occupancy');
   if(!m.external&&![...rooms.values()].some(c=>contains(box(c),corner)))fail('bend clearance');
   runs.push(corner);
  }
  if(!mounted||!close(length,p.length))fail('route length or mount');
  if(m.external&&!p.ends.includes('air'))fail('external coupling');
  if(runs.some(run=>hit(reserve,run)||solids.some(s=>hit(s,run))))fail('occupied duct');
  solids.push(...runs);
  // Extend full bore past each terminal, including the opposite side of
  // an aperture. An exit into ambient air cannot terminate in a third room.
  const clearance=l.routing.mouthClearance*m.diam;
  for(const side of [0,1]){
   const a=points.length?points.at(side?-1:0):origin;
   const b=points.length>1?points.at(side?-2:1):at(m,side?-1:1);
   const corridor=strip(a,a.map((x,i)=>x+Math.sign(x-b[i])*clearance),r);
   const host=[...rooms].find(([,c])=>contains(box(c),corridor))?.[0]??'air';
   if(host==='air'&&l.chambers.some(c=>hit(box(c),corridor)))fail('blocked exit');
   exits.push({host,corridor});
  }
  if(!sameSet(exits.slice(-2).map(x=>x.host),p.ends))fail('exit connection');
 }
 if(exits.some(e=>solids.some(s=>hit(e.corridor,s))))fail('exit occupancy');
 for(const source of intent.rooms){
  const c=rooms.get(source.id),p=c.part,gross=source.volume+displaced.get(source.id);
  if(!close(source.volume,p.volume)||!close(gross,p.grossVolume??p.volume))fail('net volume');
  const section=p.sectionWidth!=null?c.w*c.h*p.sectionWidth:p.depth*Math.PI*(p.diam/2)**2;
  if(!close(section/1000,gross)||!close(c.rotated?c.w:c.h,p.sectionHeight??p.diam))fail('section volume');
  if(!close(c.rotated?c.h:c.w,p.depth)||!close(source.depth,p.enteredDepth??p.depth)||
     ((hasTap||source.locked)&&!close(source.depth,p.depth)))fail('source depth');
  if(hasTap){
   const near=intent.id==='bp6p'&&source.id==='chamber2'?source.offset:source.depth-source.offset;
   const actual=c.offsetFirstEnd==='low'?driver.center-c.x:c.x+c.w-driver.center;
   if(!l.offsetAssembly||c.rotated||driver.axis!=='y'||!close(actual,near))fail('tap position');
  }
 }
 return [...issues];
}

// Search is replaceable. Neither search history nor a mode switch may certify
// a candidate. Free can reuse a fitted section only after native attempts.
export function planCabinets(intent,generate,{relax=true,routing,labyrinth=true,live=false,router=null}={}){
 const check=layout=>{
  const problems=inspectCabinet(intent,layout);
  return {layout,problems,accepted:!problems.length};
 };
 if(live&&routing){
  const straight=straightSeries(intent,routing);
  const candidates=straight?[straight]:wallPorts(intent,routing,{labyrinth,router});
  if(intent.id==='bass-reflex'&&!candidates.length){
   const folded=internalReflex(intent,routing,labyrinth);
   if(folded)candidates.push(folded);
  }
  const compact=candidates.map(check).find(c=>c.accepted);
  if(compact){
   const exterior=wallPorts(intent,routing,{external:true}).map(check).find(c=>c.accepted);
   const free=exterior??compact;
   return {compact:compact.layout,free:free.layout,freeKind:exterior?'native':'relaxed',checks:{compact,free}};
  }
 }
 let compact=check(generate(false));
 const native=check(generate(true));
 if(routing&&intent.id==='bass-reflex'&&(!compact.accepted||compact.layout.mounts.some(m=>m.external))){
  const alternative=check(internalReflex(intent,routing,labyrinth));
  if(alternative.accepted)compact=alternative;
 }
 let free=native,freeKind='native';
 if(!native.accepted){
  const unchanged=compact.accepted&&compact.layout.chambers.every(c=>close(c.part.depth,intent.rooms.find(p=>p.id===c.part.id)?.depth));
  if(!unchanged&&(relax||compact.accepted)){
   const alternate=check(generate(true,true));
   if(alternate.accepted){free=alternate;freeKind='relaxed';}
  }
  if(!free.accepted&&compact.accepted){free=compact;freeKind=unchanged?'relaxed':'fitted';}
 }
 return {compact:compact.layout,free:free.layout,freeKind,checks:{compact,free}};
}
