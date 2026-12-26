/** Unassembled, dimensioned reference for a failed direct cabinet fit.
 * Geometry is a symbolic side view, deliberately not a cut plan or scale
 * drawing. Native volume, depth, port area and length are available in
 * component tooltips in the selected units. The verified topology alone determines connections. */
const {drawDriverProfile}=await import(new URL("./schematic-driver-art.js"+new URL(import.meta.url).search,import.meta.url));
const {portCavities}=await import(new URL("./enclosure-port-topology.js"+new URL(import.meta.url).search,import.meta.url));
const {normalizePortRouting}=await import(new URL("./port-routing-preferences.js"+new URL(import.meta.url).search,import.meta.url));
const {referencePortCandidates,roomFootprint,overlaps}=await import(new URL("./reference-port-placement.js"+new URL(import.meta.url).search,import.meta.url));
const positive=v=>Number.isFinite(v)&&v>0;
const oneBox=new Set(["sealed","bass-reflex","passive-radiator"]);
const twoBox=new Set(["bp4","bp6s","bp6p","bpa","dbr","abc"]);
const threeBox=new Set(["bp8s","bp8p","bpb","bpc"]);
const ductLength=n=>Math.min(68,Math.max(32,18+Math.sqrt(Math.max(0,n))*5));
export function drawStraightDirectFallback(model,{template,state,geometry,driverArea,driverOuter,driverDepth,passiveArea,svg,lengthLabel,areaLabel,volumeLabel,componentKeys,units}){
 const id=template.id,values=state.values||{};
 // A common baffle would misrepresent nonzero native source offsets or an
 // independent multi-mount arrangement. Let the acoustic network show them.
 if([1,2].some(i=>Number(values["Lo"+i])>0)||state.drivers?.rows?.length>1||state.drivers?.rows?.[0]?.mount==="isobaric")return false;
 if(!oneBox.has(id)&&!twoBox.has(id)&&!threeBox.has(id))return false;
 if(!positive(driverArea)||!positive(driverOuter)||!positive(driverDepth))return false;
 const partById=new Map(geometry.map(p=>[p.id,p]));
 const count=oneBox.has(id)?1:twoBox.has(id)?2:3;
 const chambers=oneBox.has(id)?["rearchamber"]:Array.from({length:count},(_,i)=>"chamber"+(i+1));
 if(chambers.some(key=>{
  const p=partById.get(key),depth=key==="rearchamber"?values.Lrc:values["Lc"+key.slice(7)];
  return !p||!positive(p.volume)||!positive(depth)||!positive(p.diam);
 }))return false;
 const ports=oneBox.has(id)?(id==="bass-reflex"?[{key:"rearport",from:"rearchamber",to:"air"}]:[]):
  (portCavities[id]||[]).flatMap((a,i)=>a.length?[{key:"port"+(i+1),from:"chamber"+a[0],to:a.length===2?"chamber"+a[1]:"air"}]:[]);
 // Do not omit an active unexpected port from a reference drawing.
 if(geometry.some(p=>p.kind==="port"&&!ports.some(q=>q.key===p.id)))return false;
 const active=ports.filter(p=>partById.has(p.key));
 if(active.some(p=>!positive(partById.get(p.key).area)||!Number.isFinite(partById.get(p.key).depth)||partById.get(p.key).depth<0))return false;
 const positions=new Map(),maxDiam=Math.max(...chambers.map(k=>partById.get(k).diam));
 // Use bounded relative proportions for legibility. A minimum annotation
 // area is intentional, and the explicit no-scale flag rules out measuring
 // this drawing as a cabinet. Unlike equal rectangles, volume/depth edits
 // change the reference silhouette when physical routing is unavailable.
 const band=(keys,start,total)=>{
  const min=keys.length===3?76:85,sum=keys.reduce((n,k)=>n+partById.get(k).depth,0);
  let x=start;
  return keys.map(k=>{
   const part=partById.get(k),w=min+(total-min*keys.length)*part.depth/sum,h=100+32*part.diam/maxDiam;
   const box=[k,x,99-h/2,w,h];x+=w;return box;
  });
 };
 const boxes=oneBox.has(id)?[["rearchamber",150,33,210,132]]:
  id==="bp8p"?(()=>{
   const a=partById.get("chamber1"),b=partById.get("chamber2"),m=Math.max(a.depth,b.depth);
   const wa=100+45*a.depth/m,wb=100+45*b.depth/m,ha=70+34*a.diam/(a.diam+b.diam),hb=174-ha;
   return [["chamber1",240-wa,24,wa,ha],["chamber2",240-wb,24+ha,wb,hb],["chamber3",240,24,145,174]];
  })():
  count===3?band(["chamber2","chamber1","chamber3"],82,336):
  band(id==="dbr"||id==="abc"?["chamber1","chamber2"]:["chamber2","chamber1"],120,260);
 const layer=svg("g",{"data-straight-reference":"true"});
 model.append(layer);
 const put=(...n)=>layer.append(...n);
 const text=(x,y,value,cls="hr-schematic-station")=>put(svg("text",{x,y,class:cls,"text-anchor":"middle"},value));
 const wall=(x1,y1,x2,y2)=>put(svg("line",{x1,y1,x2,y2,class:"hr-direct-wall"}));
 for(const [key,x,y,w,h] of boxes){
  positions.set(key,{x,y,w,h});
  const part=partById.get(key),[q,l]=componentKeys(part);
  const g=svg("g",{"data-acoustic-component":key,"data-model-volume-l":part.volume,"data-model-depth-cm":part.depth,"data-model-area-cm2":part.volume*1000/part.depth,"data-equivalent-diameter-cm":part.diam});
  g.append(svg("rect",{x,y,width:w,height:h,class:"hr-schematic-chamber"}));
  g.append(svg("title",{},part.label+": "+volumeLabel(part.volume,units,q)+" net · "+lengthLabel(part.depth,units,l)+" native depth"));
  put(g);
  const label=key==="rearchamber"?"C1":key.replace("chamber","C");
  put(svg("text",{x:x+w/2,y:y+h/2-22,class:"hr-direct-chamber-label","text-anchor":"middle","dominant-baseline":"central","data-label-for":key},label));
 }
 // Driver is mounted in the shared boundary, opening front into C1. The
 // chamber/driver proportions are schematic; measured dimensions remain metadata.
 const driver=(x,y,axis,sign,from,to)=>{
  const r=19,depth=32;
  put(svg("rect",{x:axis==="x"?x-3:x-r,y:axis==="x"?y-r:y-3,width:axis==="x"?6:r*2,height:axis==="x"?r*2:6,class:"hr-direct-chamber"}));
  const g=svg("g",{"data-component":"driver","data-driver-area-cm2":driverArea,"data-diameter-cm":driverOuter,"data-depth-cm":driverDepth,"data-acoustic-from":from,"data-acoustic-to":to,"data-shared-baffle-mount":String(from!=="air"&&to!=="air")});
  drawDriverProfile(g,(u,v)=>axis==="x"?[x+sign*u*depth,y+v*r]:[x+v*r,y+sign*u*depth],svg);
  g.append(svg("title",{},"Driver · "+lengthLabel(driverOuter,units)+" diameter · "+lengthLabel(driverDepth,units)+" mounting depth (illustrative mounting only)"));put(g);
 };
 if(oneBox.has(id))driver(150,102,"x",1,"rearchamber","air");
 else if(id==="dbr"||id==="abc")driver(120,98,"x",1,"chamber1","air");
 else if(id==="bp8p"){
  const a=positions.get("chamber1"),b=positions.get("chamber2");
  driver(Math.max(a.x,b.x)+32,b.y,"y",1,"chamber2","chamber1");
 }else driver(positions.get("chamber1").x,92,"x",-1,"chamber2","chamber1");
 const port=(p,x,y,axis,sign=1)=>{
  const part=partById.get(p.key),[q,l]=componentKeys(part),outside=p.to==="air";
  const length=outside?ductLength(part.depth):Math.min(48,ductLength(part.depth)),r=7;
  const a=outside?0:-length/2,b=outside?sign*length:length/2;
  const g=svg("g",{"data-acoustic-component":p.key,"data-model-area-cm2":part.area,"data-model-depth-cm":part.depth,"data-equivalent-diameter-cm":part.diam,"data-acoustic-from":p.from,"data-acoustic-to":p.to,"data-fold-count":"0"});
  const x0=axis==="x"?x+Math.min(a,b):x-r,y0=axis==="x"?y-r:y+Math.min(a,b),w=axis==="x"?Math.abs(b-a):r*2,h=axis==="x"?r*2:Math.abs(b-a);
  // A continuous unfilled mouth is left at each end; no extra bend or
  // acoustic path is introduced by the reference view.
  const opening=axis==="x"?{x:x-2,y:y-r,width:4,height:r*2}:{x:x-r,y:y-2,width:r*2,height:4};
  g.append(svg("rect",{...opening,class:"hr-direct-port-air"}),svg("rect",{x:x0,y:y0,width:w,height:h,class:"hr-direct-port-air"}));
  const line=(x1,y1,x2,y2)=>svg("line",{x1,y1,x2,y2,class:"hr-direct-wall"});
  g.append(axis==="x"?line(x0,y0,x0+w,y0):line(x0,y0,x0,y0+h),axis==="x"?line(x0,y0+h,x0+w,y0+h):line(x0+w,y0,x0+w,y0+h));
  g.append(svg("title",{},part.label+": "+areaLabel(part.area,units,q)+" · "+lengthLabel(part.depth,units,l)+" physical length; schematic, not to scale"));put(g);
  // Numeric readouts are labels, not dimensions invented by the reference projection.
  const cx=x0+w/2,cy=y0+h/2;
  put(svg("text",{x:cx,y:cy,class:"hr-direct-port-label","text-anchor":"middle","dominant-baseline":"central","data-label-for":p.key,style:"--port-label-size:11px"},p.key==="rearport"?"P1":p.key.replace("port","P")));
 };
 for(const p of active){
  const from=positions.get(p.from),to=positions.get(p.to),n=Number(p.key.slice(4));
  if(!from)return false;
  if(to){
   if(id==="bp8p")port(p,240,from.y+from.h*.65,"x");
   else{
    const wallX=Math.max(from.x,to.x),y=from.x===to.x?120:(id==="dbr"||id==="abc"?110: n===1&&count===3?96:Math.min(from.y+from.h,to.y+to.h)-12);
    port(p,wallX,y,"x");
   }
  }else{
   let sign=1,x=from.x+from.w,y=110;
   if(oneBox.has(id)){x=360;y=105;}
   else if(id==="abc"&&n===1){sign=-1;x=from.x;y=146;}
   else if(from.x===Math.min(...boxes.map(b=>b[1]))&&id!=="bp8p"){sign=-1;x=from.x;y=108;}
   else if(id==="bp8p"){x=385;y=109;}
   port(p,x,y,"x",sign);
  }
 }
 if(id==="passive-radiator"&&positive(passiveArea)){
  put(svg("rect",{x:357,y:84,width:6,height:36,class:"hr-direct-chamber"}));
  wall(360,84,360,120);put(svg("line",{x1:353,y1:86,x2:353,y2:118,class:"hr-direct-driver-rim","data-passive-radiator":"true","data-passive-area-cm2":passiveArea}));
  text(379,136,"PR","hr-direct-port-label");
 }
 model.setAttribute("viewBox","0 0 500 230");
 model.setAttribute("data-schematic-fallback","straight");
 model.setAttribute("data-schematic-not-to-scale","true");
 model.setAttribute("aria-label",template.label+" schematic fallback, native dimensions in component details, not to scale, no compact fit");
 model.append(svg("desc",{},"Acoustic connectivity only. Native net volumes, depths, port areas and physical lengths are available in component details; symbolic drawing widths do not claim a feasible cabinet or a dimensional scale. No folds or added acoustic lengths."));
 return true;
}

/** A dimensioned, explicitly UNFITTED native reference. The 13 supported
 * direct box families have known source/port incidence and a natural
 * assembled projection. Every native net chamber, frame and straight duct
 * retains its physical size; unresolved placements remain dashed outlines.
 * Internal duct/driver displacement is not added to an unverified net box.
 * Nonzero offsets, independent mounts and missing dimensions must fall back
 * to the topology/network reference rather than invent physical positions. */
export function drawDimensionedDirectReference(model,{template,state,geometry,driverArea,driverOuter,driverDepth,passiveArea,svg,lengthLabel,areaLabel,volumeLabel,componentKeys,units,routing={},portRouter=null}){
 const id=template.id,values=state.values||{};
 if(!oneBox.has(id)&&!twoBox.has(id)&&!threeBox.has(id))return false;
 if([1,2].some(i=>Number(values["Lo"+i])>0)||state.drivers?.rows?.length>1||state.drivers?.rows?.[0]?.mount==="isobaric")return false;
 if(!positive(driverArea)||!positive(driverOuter)||!positive(driverDepth))return false;
 const parts=new Map(geometry.map(p=>[p.id,p])),count=oneBox.has(id)?1:twoBox.has(id)?2:3;
 const keys=count===1?["rearchamber"]:Array.from({length:count},(_,i)=>"chamber"+(i+1));
 if(keys.some(key=>{const p=parts.get(key),native=key==="rearchamber"?values.Lrc:values["Lc"+key.slice(7)];return !p||!positive(native)||!positive(p.volume)||!positive(p.depth)||!positive(p.diam);}))return false;
 const incidence=count===1?(id==="bass-reflex"?[{key:"rearport",from:"rearchamber",to:"air"}]:[]):(portCavities[id]??[]).flatMap((a,i)=>a.length?[{key:"port"+(i+1),from:"chamber"+a[0],to:a.length===2?"chamber"+a[1]:"air"}]:[]);
 if(geometry.some(p=>p.kind==="port"&&!incidence.some(q=>q.key===p.id)))return false;
 if(incidence.some(q=>{const p=parts.get(q.key);return p&&(!positive(p.area)||!positive(p.diam)||!Number.isFinite(p.depth)||p.depth<0);}))return false;
 const rooms=new Map(),ports=[],boards=[];
 const room=(key,x,y)=>{const part=parts.get(key),r={key,part,x,y,w:part.depth,h:part.diam};rooms.set(key,r);return r};
 const C=(i,x,y)=>room("chamber"+i,x,y),height=i=>parts.get("chamber"+i).diam,depth=i=>parts.get("chamber"+i).depth;
 const single=count===1,reflex=id==="dbr"||id==="abc";
 let driver,passive;
 // Known orthogonal projection: explicit natural axial depth along X,
 // equivalent circular section projected on Y; not an invented rectangular
 // fabrication dimension. For 8th order, stacked C1/C2 share a horizontal
 // source baffle, exactly as in the existing direct topology renderer.
 if(single){
  const c=room("rearchamber",0,-parts.get("rearchamber").diam/2);
  driver={axis:"x",at:0,center:0,sign:1,from:c.key,to:"air"};
  if(id==="passive-radiator"&&positive(passiveArea))passive={axis:"x",at:c.w,center:0,r:Math.sqrt(passiveArea/Math.PI)};
 }else if(count===2&&reflex){
  const a=C(1,0,-height(1)/2),b=C(2,a.w,-height(2)/2);
  driver={axis:"x",at:0,center:0,sign:1,from:a.key,to:"air"};
 }else if(count===2){
  const a=C(1,0,-height(1)/2),b=C(2,-depth(2),-height(2)/2);
  driver={axis:"x",at:0,center:0,sign:-1,from:b.key,to:a.key};
 }else{
  const a=C(1,-depth(1),-height(1)),b=C(2,-depth(2),0);
  C(3,0,id==="bp8p"?-height(3)/2:-height(3));
  // Locate the projected source in the actual overlapping partition only.
  const lo=Math.max(a.x,b.x),hi=Math.min(a.x+a.w,b.x+b.w);
  // A shared baffle also carries P2 on series eighth-order systems.
  // Reserve its complete opening before centering the driver.
  const bore=id==="bp8s"?(parts.get("port2")?.diam??0):0;
  const reserve=hi-lo>=bore+driverOuter?bore:0;
  driver={axis:"y",at:0,center:(lo+reserve+hi)/2,sign:1,from:b.key,to:a.key};
 }
 const wall=(r,side)=>side==="left"?["x",r.x,r.y,r.y+r.h,-1]:
  side==="right"?["x",r.x+r.w,r.y,r.y+r.h,1]:
  side==="top"?["y",r.y,r.x,r.x+r.w,-1]:["y",r.y+r.h,r.x,r.x+r.w,1];
 // Physical projection is only useful if unrelated components do
 // not overlap. Driver mounting plane must fit both actual room walls,
 // motor body must fit its host section; clearance/displacement remain
 // unverified. If these native sizes conflict, use symbolic reference.
 const footprint=(m,diam,length)=>{const r=diam/2,end=m.at+m.sign*length;return m.axis==="x"?[[Math.min(m.at,end),m.center-r],[Math.max(m.at,end),m.center+r]]:[[m.center-r,Math.min(m.at,end)],[m.center+r,Math.max(m.at,end)]]};
 const fbox=(m,diam,length)=>{const [[x0,y0],[x1,y1]]=footprint(m,diam,length);return {x0,y0,x1,y1}};
 const inside=(a,b)=>a.x0>=b.x0-1e-7&&a.x1<=b.x1+1e-7&&a.y0>=b.y0-1e-7&&a.y1<=b.y1+1e-7;
 const available=[...rooms.values()],driverBody=fbox(driver,driverOuter,driverDepth),driverPlane=fbox(driver,driverOuter,0);
 if(!inside(driverBody,roomFootprint(rooms.get(driver.from)))||driver.to!=="air"&&!inside(driverPlane,roomFootprint(rooms.get(driver.to))))return false;
 if(available.some(r=>r.key!==driver.from&&overlaps(driverBody,roomFootprint(r))))return false;
 if(passive&&!inside(fbox({...passive,sign:1},2*passive.r,0),roomFootprint(available[0])))return false;
 const initialMouths=[{...driver,r:driverOuter/2},...(passive?[passive]:[])];
 const active=incidence.filter(q=>parts.has(q.key));
 // Try finite placement sequences; early ports do not permanently
 // monopolize space if a later port can fit via an alternate candidate.
 // Candidate budget fixed, not elapsed time, so output is repeatable.
 let budget=160;
 const routeAll=(index,selected,obstacles,mouths)=>{
   if(index===active.length)return selected;
   if(--budget<0)return null;
   const q=active[index],part=parts.get(q.key),from=rooms.get(q.from),to=rooms.get(q.to);
   if(!from||q.to!=="air"&&!to)return null;
   const choices=referencePortCandidates({rooms:available,from,to,diam:part.diam,depth:part.depth,obstacles,occupiedMouths:mouths,bridge:portRouter?.bridge,...normalizePortRouting(routing)});
   for(const route of choices.slice(0,24)){
     const next=routeAll(index+1,[...selected,{...q,part,...route}],obstacles.concat(route.bodies,route.clearanceBoxes),mouths.concat(route.ends));
     if(next)return next;
   }
   return null;
 };
 const planned=routeAll(0,[],[driverBody],initialMouths);
 if(!planned)return false;ports.push(...planned);
 // Include full native component/route extents on one physical scale.
 const points=[];
 for(const r of available)points.push([r.x,r.y],[r.x+r.w,r.y+r.h]);
 points.push(...footprint(driver,driverOuter,driverDepth));
 for(const p of ports)for(const rail of p.rails)points.push(...rail);
 if(passive)points.push(...footprint({...passive,sign:1},passive.r*2,0));
 const minX=Math.min(...points.map(p=>p[0])),maxX=Math.max(...points.map(p=>p[0])),minY=Math.min(...points.map(p=>p[1])),maxY=Math.max(...points.map(p=>p[1]));
 const scale=Math.min(8,440/Math.max(1e-9,maxX-minX),220/Math.max(1e-9,maxY-minY)),H=Math.max(108,(maxY-minY)*scale+52);
 const ox=250-(maxX+minX)*scale/2,oy=H/2-(maxY+minY)*scale/2,x=v=>ox+v*scale,y=v=>oy+v*scale;
 const layer=svg("g",{"data-dimensioned-reference":"true"});model.append(layer);
 const line=(x1,y1,x2,y2,attrs={})=>svg("line",{x1:x(x1),y1:y(y1),x2:x(x2),y2:y(y2),class:"hr-direct-wall",...attrs});
 const label=(key,txt,cx,cy,cls)=>layer.append(svg("text",{x:x(cx),y:y(cy),class:cls,"text-anchor":"middle","dominant-baseline":"central","data-label-for":key},txt));
 for(const r of rooms.values()){
  const p=r.part,[q,l]=componentKeys(p),g=svg("g",{"data-acoustic-component":p.id,"data-model-volume-l":p.volume,"data-model-depth-cm":p.depth,"data-equivalent-diameter-cm":p.diam});
  g.append(svg("rect",{x:x(r.x),y:y(r.y),width:r.w*scale,height:r.h*scale,class:"hr-direct-chamber"}),
    svg("title",{},p.label+": "+volumeLabel(p.volume,units,q)+" native net · "+lengthLabel(p.depth,units,l)+" depth; unresolved duct air not added"));
  layer.append(g);
  for(const side of ["left","right","top","bottom"]){const [axis,at,lo,hi]=wall(r,side);boards.push({axis,at,lo,hi});}
  label(p.id,p.id==="rearchamber"?"C1":p.id.replace("chamber","C"),r.x+r.w/2,r.y+r.h*.28,"hr-direct-chamber-label");
 }
 // Union coincident wall intervals: a genuine shared baffle is drawn once.
 // Actual apertures cut open the shared wall only where placement passed the geometric check.
 const groups=new Map();
 for(const b of boards){const k=b.axis+":"+b.at;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(b);}
 for(const bs of groups.values()){
  const {axis,at}=bs[0],merged=[];
  for(const {lo,hi} of bs.sort((a,b)=>a.lo-b.lo)){const end=merged.at(-1);if(end&&lo<=end[1]+1e-8)end[1]=Math.max(end[1],hi);else merged.push([lo,hi]);}
  const cuts=[...initialMouths,...ports.flatMap(p=>p.ends)].filter(m=>m.axis===axis&&Math.abs(m.at-at)<1e-7).map(m=>[m.center-m.r,m.center+m.r]);
  for(const [lo,hi] of merged){
   let fragments=[[lo,hi]];
   for(const [a,b] of cuts)fragments=fragments.flatMap(([l,h])=>b<=l||a>=h?[[l,h]]:[[l,Math.max(l,a)],[Math.min(h,b),h]].filter(([x,y])=>y-x>1e-7));
   for(const [l,h] of fragments)layer.append(axis==="x"?line(at,l,at,h):line(l,at,h,at));
  }
 }
 const dg=svg("g",{"data-component":"driver","data-diameter-cm":driverOuter,"data-depth-cm":driverDepth,"data-acoustic-from":driver.from,"data-acoustic-to":driver.to,"data-unverified-mount":"true","data-reference-baffle":String(driver.to!=="air")});
 drawDriverProfile(dg,(u,v)=>driver.axis==="x"?[x(driver.at+driver.sign*u*driverDepth),y(driver.center+v*driverOuter/2)]:[x(driver.center+v*driverOuter/2),y(driver.at+driver.sign*u*driverDepth)],svg);
 dg.append(svg("title",{},"Driver · "+lengthLabel(driverOuter,units)+" diameter · "+lengthLabel(driverDepth,units)+" mounting depth (mount/clearances not verified)"));layer.append(dg);
 for(const p of ports){
  const [q,l]=componentKeys(p.part),g=svg("g",{"data-acoustic-component":p.key,"data-model-area-cm2":p.part.area,"data-model-depth-cm":p.part.depth,"data-equivalent-diameter-cm":p.part.diam,"data-acoustic-from":p.from,"data-acoustic-to":p.to,"data-fold-count":p.bends,"data-reference-centerline-cm":JSON.stringify(p.points),"data-reference-exterior":String(p.external),"data-unverified-mount":"true",class:"hr-direct-mount-unfitted"});
  for(const rail of p.rails)for(let i=1;i<rail.length;i++)g.append(line(...rail[i-1],...rail[i]));
  g.append(svg("title",{},p.part.label+": "+areaLabel(p.part.area,units,q)+" × "+lengthLabel(p.part.depth,units,l)+" full reference length; position and clearance not verified"));
  layer.append(g);
  // Position the short label on the actual middle of its acoustic path.
  let remaining=p.part.depth/2,mid=p.points[0];
  for(let i=1;i<p.points.length;i++){const a=p.points[i-1],b=p.points[i],span=Math.abs(b[0]-a[0])+Math.abs(b[1]-a[1]);if(remaining<=span){mid=[a[0]+(b[0]-a[0])*remaining/span,a[1]+(b[1]-a[1])*remaining/span];break;}remaining-=span;}
  label(p.key,p.key==="rearport"?"P1":p.key.replace("port","P"),mid[0],mid[1],"hr-direct-port-label");
 }
 if(passive){
  const pg=svg("g",{"data-component":"passive-radiator","data-passive-area-cm2":passiveArea,"data-diameter-cm":2*passive.r,"data-unverified-mount":"true",class:"hr-direct-mount-unfitted"});
  pg.append(line(passive.at,passive.center-passive.r,passive.at,passive.center+passive.r),svg("title",{},"Passive radiator · "+areaLabel(passiveArea,units,"param:Sp1")+" equivalent area; mount not verified"));layer.append(pg);
  label("passive-radiator","PR",passive.at,passive.center,"hr-direct-port-label");
 }

 model.setAttribute("viewBox",`0 0 500 ${H}`);model.setAttribute("data-size-scale",String(scale));model.setAttribute("data-schematic-fallback","dimensioned");model.setAttribute("data-schematic-dimensioned-reference","true");
 model.setAttribute("aria-label",template.label+" dimensioned reference; no verified fit");
 model.append(svg("desc",{},"Physical component dimensions are drawn to one scale. Cabinet chambers are native net reference sections; dashed ducts are collision-checked references, not verified placements, and driver and internal duct displacement are not included. Not a fabrication plan."));
 return true;
}
