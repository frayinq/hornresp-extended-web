const {normalizePortRouting}=await import(new URL("./port-routing-preferences.js"+new URL(import.meta.url).search,import.meta.url));
const {drawDriverProfile}=await import(new URL('./schematic-driver-art.js'+new URL(import.meta.url).search,import.meta.url));
// Connected acoustic projection used only when full-dimension shared-wall
// placement fails. Each modeled source divides its own distributed axial
// depth exactly in metadata; geometry provides space for the one real driver
// and distinct open duct mouths without pretending this is a buildable fit.
const positive=n=>Math.max(0,Number(n)||0);
const dia=a=>2*Math.sqrt(positive(a)/Math.PI);
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const rect=(x0,x1,y0,y1)=>({x0,x1,y0,y1});
const length=ps=>ps.slice(1).reduce((s,p,i)=>s+Math.abs(p[0]-ps[i][0])+Math.abs(p[1]-ps[i][1]),0);
const segmentBox=(a,b,r)=>a[0]===b[0]?rect(a[0]-r,a[0]+r,Math.min(a[1],b[1]),Math.max(a[1],b[1])):rect(Math.min(a[0],b[0]),Math.max(a[0],b[0]),a[1]-r,a[1]+r);
// One render-ready projection per record in this browser workspace. The
// projection contains static SVG only, never callbacks, diagnostics or
// recommendations. Exact geometry/policy/display matches reuse it; changes
// rerun the original route search. Other workspaces have their own module.
const projectionCache=new Map();
const MAX_PROJECTION_RECORDS=24;
function projectionFingerprint(data,displayKey){
  const {id,chambers,offsets,parts,driverArea,driverDimensions,routing,externalPorts,compactCabinet,zeroSource}=data;
  return JSON.stringify([id,chambers,offsets,parts,driverArea,driverDimensions,normalizePortRouting(routing),externalPorts,!!compactCabinet,!!zeroSource,displayKey]);
}
function applyProjection(model,group,data,policy,H){
  const zero=!!data.zeroSource;
  model.replaceChildren(group);model.setAttribute('aria-label','Offset bandpass connected acoustic assembly; no verified full-size 2D fit.');
  model.setAttribute('viewBox',`0 0 500 ${H}`);model.setAttribute(zero?'data-connected-projection':'data-offset-assembly',zero?'true':'projected');
  if(data.compactCabinet)model.setAttribute('data-compact-cabinet','true');
  model.setAttribute('data-illustrative','true');model.setAttribute('data-mouth-clearance-multiple',String(policy.mouthClearance));
  model.setAttribute('data-minimum-bend-run-multiple',String(policy.bendRun));model.removeAttribute?.('data-size-scale');
  return H;
}
export function drawOffsetBandpassProjection(model,data,options){
  const {projectionCacheKey}=options;
  if(!projectionCacheKey?.recordId)return renderOffsetBandpassProjection(model,data,options);
  const id=projectionCacheKey.recordId,key=projectionFingerprint(data,projectionCacheKey.display);
  const saved=projectionCache.get(id);
  if(saved?.key===key){
    projectionCache.delete(id);projectionCache.set(id,saved);
    data.projectionView=structuredClone(saved.view);
    return applyProjection(model,saved.group.cloneNode(true),data,normalizePortRouting(data.routing),saved.height);
  }
  const height=renderOffsetBandpassProjection(model,data,options),group=model.firstElementChild??model.children?.[0];
  if(height&&group?.cloneNode&&data.projectionView){
    projectionCache.delete(id);projectionCache.set(id,{key,height,group:group.cloneNode(true),view:structuredClone(data.projectionView)});
    if(projectionCache.size>MAX_PROJECTION_RECORDS)projectionCache.delete(projectionCache.keys().next().value);
  }
  return height;
}
function renderOffsetBandpassProjection(model,data,{svg,lengthLabel,areaLabel,volumeLabel,routeCandidates,outsideCandidate},expansion=0,reusePrevious=true){
 const {id,chambers,offsets,parts,driverArea,driverDimensions}=data,policy=normalizePortRouting(data.routing);
 if(!chambers.every(Boolean))return false;
 const D=positive(driverDimensions.diameter)||dia(driverArea)*1.2,depth=positive(driverDimensions.depth)||D*.45;
 const port1=parts.find(p=>p.id==='port1'),port2=parts.find(p=>p.id==='port2');
 // One common projection scale for all duct lengths and bores; never
 // truncate a requested aperture or silently shorten a duct to fit.
 const ductScale=1.2;
 const pWidth=p=>p?ductScale*dia(p.area):0;
 const pLength=p=>p?ductScale*positive(p.depth):0;
 const bore1=pWidth(port1),bore2=pWidth(port2),r=clamp(D*.65,13,30),motor=clamp(depth*1.25,12,44),gap=r;
 const near=[chambers[0].depth-offsets[0],id==='bp6p'?offsets[1]:chambers[1].depth-offsets[1]];
 const far=chambers.map((c,i)=>Math.max(0,c.depth-near[i]));
 // C1 first end on right, C2 first end on left for series, right for
 // parallel/closed. Both relative source stations share the same x = 0.
 const firstLow=[false,id==='bp6s'];
 const minSide=r+Math.max(bore1,bore2)+gap+5+expansion/2;
 const projected=(l)=>minSide+95*positive(l)/(positive(l)+50);
 let room=chambers.map((c,i)=>{
   const left=firstLow[i]?near[i]:far[i],right=firstLow[i]?far[i]:near[i];
   const w0=projected(left),w1=projected(right),area=c.volume*1000/c.depth;
   const routeRoom=expansion?expansion+Math.max(bore1,bore2):0;
   // Clearance sets a lower bound, not a constant silhouette. Every
   // entered area/volume still affects the room's visible transverse span.
   const areaResponse=32*Math.sqrt(area)/(Math.sqrt(area)+32);
   const h=Math.max(i?motor+gap*1.6:gap*2+15,35,Math.max(bore1,bore2)*2+12,routeRoom)+areaResponse;
   return {part:c,x:-w0,y:i?0:-h,w:w0+w1,h,firstLow:firstLow[i],near:near[i],far:far[i]};
 });
 // At zero Lo retain the original vertical shared diaphragm mount. A
 // failed physical port fit gets a coherent connected projection rather
 // than a dashed duct ending against a wall. Only display dimensions are
 // chosen for legibility; modeled volumes and depth remain metadata.
 const zero=!!data.zeroSource;
 if(zero){const responses=chambers.map(c=>32*Math.sqrt(c.volume*1000/c.depth)/(Math.sqrt(c.volume*1000/c.depth)+32)),h=Math.max(2*r+2*gap+bore2+24,2*bore1+gap+19,expansion+bore1+19)+(responses[0]+responses[1])*.5;
   const w1=Math.max(projected(chambers[0].depth),bore1*2+gap+bore2+18)+responses[0]*.55+projected(chambers[0].depth)*.14,w2=Math.max(projected(chambers[1].depth),motor+gap+14,expansion+bore2+14)+responses[1]*.55+projected(chambers[1].depth)*.14;
   room=[{...room[0],x:0,y:-h/2,w:w1,h},{...room[1],x:-w2,y:-h/2,w:w2,h}];
 }
 const previous=data.previousProjection;
 const geometryKey=JSON.stringify([id,zero,chambers.map(c=>[c.id,c.volume,c.depth]),offsets,D,depth]);
 // Keep the same projection silhouette on duct-only changes, including
 // shrinking a previously expanded projection. A new physical room is
 // allocated only when the full requested duct cannot fit this view.
 const canReuse=reusePrevious&&expansion===0&&previous?.geometryKey===geometryKey&&previous.room?.length===room.length;
 if(canReuse)room=room.map((c,i)=>({...c,...previous.room[i]}));
 const [c1,c2]=room,sharedLeft=Math.max(c1.x,c2.x),sharedRight=Math.min(c1.x+c1.w,c2.x+c2.w),driverY=zero?c1.y+r+gap+9:0;
 const group=svg('g',{[zero?'data-connected-projection':'data-offset-assembly']:zero?'true':'projected','data-illustrative':'true'});
 const add=(tag,a,t)=>{const n=svg(tag,a,t);group.append(n);return n;};
 const wall=(a,b,attrs={})=>add('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],class:'hr-direct-wall',...attrs});
 const text=(x,y,label,attrs={})=>add('text',{x,y,class:'hr-direct-chamber-label','text-anchor':'middle','dominant-baseline':'central',...attrs},label);
 const mounts=[],boards=[];
 for(const c of room){
   const cc=add('rect',{x:c.x,y:c.y,width:c.w,height:c.h,class:'hr-direct-chamber','data-component':c.part.id,'data-volume-litres':c.part.volume,'data-depth-cm':c.part.depth,'data-modeled-near-depth-cm':c.near,'data-modeled-far-depth-cm':c.far,'data-native-first-end':c.firstLow?'low':'high','data-shared-source-axis-cm':0});
   cc.setAttribute('aria-label',c.part.label+': '+volumeLabel(c.part.volume)+' · '+lengthLabel(c.part.depth)+' modeled depth; native source '+lengthLabel(c.near)+' from first end.');
   boards.push({axis:'x',at:c.x,lo:c.y,hi:c.y+c.h},{axis:'x',at:c.x+c.w,lo:c.y,hi:c.y+c.h},{axis:'y',at:c.y,lo:c.x,hi:c.x+c.w},{axis:'y',at:c.y+c.h,lo:c.x,hi:c.x+c.w});
 }
 // Source is aligned at the shared partition, not a disconnected marker.
 const dm=svg('g',{'data-component':'driver','data-mounted-from':'chamber2','data-mounted-to':'chamber1','data-offset-source-aligned':'true','data-wall-axis':zero?'x':'y','data-wall-at':0,'data-wall-center':driverY,'data-diameter-cm':D,'data-depth-cm':depth,'data-aperture-fits':'false','data-depth-fits':'false','data-route-fits':'false',class:'hr-direct-mount-projected','data-illustrative':'true'});
 drawDriverProfile(dm,(u,v)=>zero?[-u*motor,driverY+v*r]:[v*r,u*motor],svg);dm.setAttribute('aria-label','Actual common diaphragm source; '+lengthLabel(D)+' frame, '+lengthLabel(depth)+' motor depth. No verified full-size aperture at these offsets.');
 // Projected exclusion corridors are not claimed as a measured fit. Keep
 // the driver and ducts visually separated even if entered dimensions are
 // too small for the physical candidate above.
 const driverBox=zero?rect(-motor-gap,gap,driverY-r-gap,driverY+r+gap):rect(-r-gap,r+gap,-gap,motor+gap);
 const portObstacles=[],unplaced=[],placed={};
 const occupiedBy=q=>[...q.boxes.map(b=>({...b,minGap:gap})),...(q.mouth?[{...q.mouth,airOnly:true}]:[]),...(q.clear?[{...q.clear,airOnly:true}]:[])];
 const choose=(p,room,other,options,allRoutes=false)=>{
   if(!p)return allRoutes?[]:null;const bore=pWidth(p),rr=bore/2,wanted=pLength(p);const candidates=[],blocked=[driverBox,...portObstacles];
   const entryClear=o=>{if(!other)return true;const {start,dir}=o,clearance=segmentBox(start,[start[0]-dir[0]*rr*2*policy.mouthClearance,start[1]-dir[1]*rr*2*policy.mouthClearance],rr);
     return clearance.x0>=other.x-1e-6&&clearance.x1<=other.x+other.w+1e-6&&clearance.y0>=other.y-1e-6&&clearance.y1<=other.y+other.h+1e-6&&!blocked.some(b=>!b.airOnly&&b.x0<clearance.x1-1e-6&&b.x1>clearance.x0+1e-6&&b.y0<clearance.y1-1e-6&&b.y1>clearance.y0+1e-6);};
   const hint=canReuse?previous.ports?.[p.id]:null;
   const signature=q=>q?.points?.slice(1).map((b,i)=>[Math.sign(b[0]-q.points[i][0]),Math.sign(b[1]-q.points[i][1])].join(',')).join(';');
   // Preserve exact mounting location/other duct if still possible. A
   // different orientation may win if materially fewer bends are needed.
   const priorOptions=hint&&hint.room===room.part.id&&options.some(o=>o.axis===hint.o.axis&&o.dir[0]===hint.o.dir[0]&&o.dir[1]===hint.o.dir[1]&&(o.axis==='x'?o.start[0]===hint.o.start[0]:o.start[1]===hint.o.start[1]))?[hint.o]:[];
   for(const o of [...priorOptions,...options]){const start=o.start,dir=o.dir;if(!entryClear(o))continue;
     let all;
     if(wanted===0){
       const mouth=segmentBox(start,[start[0]+dir[0]*bore*policy.mouthClearance,start[1]+dir[1]*bore*policy.mouthClearance],rr);
       const fits=mouth.x0>=room.x-1e-6&&mouth.x1<=room.x+room.w+1e-6&&mouth.y0>=room.y-1e-6&&mouth.y1<=room.y+room.h+1e-6&&!blocked.some(b=>!b.airOnly&&b.x0<mouth.x1-1e-6&&b.x1>mouth.x0+1e-6&&b.y0<mouth.y1-1e-6&&b.y1>mouth.y0+1e-6);
       all=fits?[{points:[start,start],length:0,boxes:[],mouth,bends:0,contact:0,perimeter:0}]:[];
     }else all=routeCandidates?.(start,dir,wanted,rr,room,blocked,hint?.length>0?hint:null,{...policy,compactQuality:!!data.compactCabinet})||[];
     for(const q of all){
       const moved=hint?Math.hypot(start[0]-hint.points[0][0],start[1]-hint.points[0][1]):0;
       const identical=hint&&hint.bore===bore&&hint.length===wanted;
       const continuity=hint?(signature(q)!==signature(hint)?(identical?4:.45):0)+(moved>1e-7?(identical?2:.10):0)+(hint.room!==room.part.id?.15:0):0;
       candidates.push({...q,o,bore,room:room.part.id,clear:other?segmentBox(start,[start[0]-dir[0]*bore*policy.mouthClearance,start[1]-dir[1]*bore*policy.mouthClearance],rr):null,score:q.bends+(q.compactQuality?.penalty!==undefined ? .85*q.compactQuality.penalty+.1*(1-(q.contact??0))+.015*Math.min(5,q.perimeter??0)+.12*(1-(q.parallelContact??0)):.3*(1-(q.contact??0))+.05*(q.perimeter??0)+(q.bends>=2?.35*(1-(q.parallelContact??0)):0))+.14*Math.max(0,2-(q.mouthClearanceRatio??2))+continuity});
     }
   }
   const ranked=candidates.sort((a,b)=>a.score-b.score);
   return allRoutes?ranked:ranked[0]??null;
 };
 const drawPort=(p,q,from,to)=>{
   if(!q){unplaced.push({p,from,to});return;}const rr=q.bore/2,ps=q.points,at=q.o.axis==='x'?q.o.start[0]:q.o.start[1],center=q.o.axis==='x'?q.o.start[1]:q.o.start[0];
   const node=svg('g',{'data-component':p.id,'data-mounted-from':from,'data-mounted-to':to,'data-actual-area-cm2':p.area,'data-depth-cm':p.depth,'data-projected-centerline':JSON.stringify(ps),'data-projected-mouth-clearance-ratio':q.mouthClearanceRatio??1,'data-route-fits':'false','data-aperture-fits':'false','data-depth-fits':'false',class:'hr-direct-mount-projected','data-wall-axis':q.o.axis,'data-wall-at':at,'data-wall-center':center,'data-diameter-cm':p.diam,'data-projected-bore':q.bore,'data-projected-length':length(ps),'data-projected-parallel-contact':q.parallelContact??0,'data-mouth-clearance-multiple':policy.mouthClearance,...(q.external?{'data-external-port':'true','data-projected-external-outward':q.externalExtent}:{})});
   node.setAttribute('aria-label',p.label+': '+areaLabel(p.area)+' · '+lengthLabel(p.depth)+' entered centreline. Connected acoustic projection, not a verified route.');
   const path=ps.map((x,i)=>(i?'L':'M')+x.join(',')).join(' ');
   if(q.length===0)node.append(svg('line',{x1:q.o.axis==='x'?at:center-rr,y1:q.o.axis==='x'?center-rr:at,x2:q.o.axis==='x'?at:center+rr,y2:q.o.axis==='x'?center+rr:at,class:'hr-direct-duct-air','stroke-width':1.5,'data-ideal-aperture':'true'}));
   else node.append(svg('path',{d:path,class:'hr-direct-duct-air',fill:'none','stroke-width':q.bore,'stroke-linejoin':'miter','stroke-linecap':'butt'}));
   // One continuous rail per side; shared cabinet wall remains the actual
   // boundary, not a duplicate board. Coincident edges paint once visually.
   const dirs=ps.slice(1).map((v,i)=>[Math.sign(v[0]-ps[i][0]),Math.sign(v[1]-ps[i][1])]);
   let contact=0;const paintedRails=new Map();
   for(const sign of [-1,1]){const rail=ps.map((v,i)=>{const a=dirs[Math.max(0,i-1)],b=dirs[Math.min(dirs.length-1,i)],same=a[0]===b[0]&&a[1]===b[1];return [v[0]+sign*rr*(-a[1]-(same?0:b[1])),v[1]+sign*rr*(a[0]+(same?0:b[0]))];});
    for(let i=1;i<rail.length;i++){const a=rail[i-1],b=rail[i],axis=Math.abs(a[0]-b[0])<1e-6?'x':'y',at=axis==='x'?a[0]:a[1],p=axis==='x'?1:0,lo=Math.min(a[p],b[p]),hi=Math.max(a[p],b[p]);let spans=[[lo,hi]];
      for(const w of boards.filter(w=>w.axis===axis&&Math.abs(w.at-at)<1e-6)){const before=spans.reduce((n,[l,h])=>n+h-l,0);spans=spans.flatMap(([l,h])=>w.hi<=l||w.lo>=h?[[l,h]]:[[l,Math.min(h,w.lo)],[Math.max(l,w.hi),h]].filter(([u,v])=>v-u>1e-6));contact+=before-spans.reduce((n,[l,h])=>n+h-l,0);}
      const railKey=axis+":"+Math.round(at*1e6),prior=paintedRails.get(railKey)||[];
      for(const [l0,h0] of prior)spans=spans.flatMap(([l,h])=>h0<=l+1e-6||l0>=h-1e-6?[[l,h]]:[[l,Math.min(h,l0)],[Math.max(l,h0),h]].filter(([u,v])=>v-u>1e-6));
      for(const [l,h] of spans)node.append(svg('line',{x1:axis==='x'?at:l,y1:axis==='x'?l:at,x2:axis==='x'?at:h,y2:axis==='x'?h:at,class:'hr-direct-wall','data-duct-rail':'true'}));
      paintedRails.set(railKey,[...prior,...spans]);
    }}
   node.setAttribute('data-projected-shared-wall-contact',String(contact));
   group.append(node);placed[p.id]=q;mounts.push({axis:q.o.axis,at,center,radius:rr});portObstacles.push(...occupiedBy(q));
   const mid=ps.slice(1).map((b,i)=>({a:ps[i],b,l:Math.abs(b[0]-ps[i][0])+Math.abs(b[1]-ps[i][1])})).sort((a,b)=>b.l-a.l)[0];if(mid)text((mid.a[0]+mid.b[0])/2,(mid.a[1]+mid.b[1])/2,p.id.replace('port','P'),{class:'hr-direct-port-label','data-label-for':p.id});
 };
 const sideOptions=(c,p,preferred)=>{const rr=pWidth(p)/2,opts=[];for(const side of preferred){if(side==='top'||side==='bottom'){const y=side==='top'?c.y:c.y+c.h,dir=[0,side==='top'?1:-1];for(const x of [c.x+c.w-rr,c.x+rr,c.x+c.w/2])opts.push({start:[x,y],dir,axis:'y'});}else{const x=side==='left'?c.x:c.x+c.w,dir=[side==='left'?1:-1,0];for(const y of [c.y+rr,c.y+c.h-rr,c.y+c.h/2])opts.push({start:[x,y],dir,axis:'x'});}}return opts;};
 const exteriorP1=all=>{
   if(!port1)return null;
   function outside(){
     if(!outsideCandidate)return null;
     const bore=pWidth(port1),wanted=pLength(port1),room={...c1,part:{...c1.part,sectionWidth:undefined}},occupied=[driverBox,...portObstacles],blocked=[rect(c2.x,c2.x+c2.w,c2.y,c2.y+c2.h),...occupied];
     const walls=zero?[["y",c1.y,c1.x,c1.x+c1.w,1],["x",c1.x+c1.w,c1.y,c1.y+c1.h,-1],["y",c1.y+c1.h,c1.x,c1.x+c1.w,-1]]:[["y",c1.y,c1.x,c1.x+c1.w,1],["x",c1.x+c1.w,c1.y,c1.y+c1.h,-1],["x",c1.x,c1.y,c1.y+c1.h,1]];
     const prior=canReuse?previous.ports?.port1:null;
     let best=null;
     for(const [axis,at,lo,hi,sign] of walls){
       const q=outsideCandidate({axis,at,lo,hi,sign,diam:bore,length:wanted,source:room,blocked,sourceBlocked:occupied,routing:policy,hint:prior});
       if(q&&(!best||q.axis==='x'&&best.axis!=='x'||q.axis===best.axis&&q.score<best.score)){const start=axis==="x"?[at,q.center]:[q.center,at];best={...q,o:{axis,start,dir:axis==="x"?[-sign,0]:[0,-sign]},bore,room:c1.part.id};}
     }
     return best;
   }
   if(data.externalPorts?.includes("port1")){const q=outside();if(q)return q;}
   const opts=sideOptions(c1,port1,['top','right']),right=zero?[opts[0],...opts.filter(o=>o.start[0]>c1.x+c1.w/2)]:opts.filter(o=>o.start[0]>0);
   return choose(port1,c1,null,right,all)||choose(port1,c1,null,opts,all)||outside();
 };
 if(id==='bp6s'&&port2){
   const rr=bore2/2;
   let options;
   if(zero){const y=c2.y+c2.h-rr;options=[[c1,c2,[{start:[0,y],dir:[1,0],axis:'x'}]],[c2,c1,[{start:[0,y],dir:[-1,0],axis:'x'}]]];}
   else{
     const centers=[sharedLeft+rr,sharedRight-rr,sharedLeft+(sharedRight-sharedLeft)*.2,sharedRight-(sharedRight-sharedLeft)*.2].filter(x=>Math.abs(x)>r+gap+rr);
     options=[[c1,c2,centers.map(x=>({start:[x,0],dir:[0,-1],axis:'y'}))],[c2,c1,centers.map(x=>({start:[x,0],dir:[0,1],axis:'y'}))]];
   }
   const candidates=options.flatMap(([a,b,os])=>choose(port2,a,b,os,true)).sort((a,b)=>a.score-b.score);
   // Search the best complete pair before altering the cabinet. A locally
   // cleaner P2 is not valid if it blocks the other unchanged duct.
   let best=null;
   for(const a of candidates){
     if(best&&a.score>best.score+1e-8)break;
     const n=portObstacles.length;portObstacles.push(...occupiedBy(a));
     const b=exteriorP1(false);portObstacles.length=n;
     if(!port1||b){const score=a.score+(b?.score??0);if(!best||score<best.score)best={a,b,score};}
   }
   drawPort(port2,best?.a??candidates[0],'chamber2','chamber1');
   if(port1)drawPort(port1,best?.b??exteriorP1(false),'chamber1','air');
 }else if(port1)drawPort(port1,exteriorP1(false),'chamber1','air');
 if(id==='bp6p'&&port2){const opts=sideOptions(c2,port2,['bottom','left','right']),left=opts.filter(o=>o.start[0]<0);drawPort(port2,choose(port2,c2,null,left)||choose(port2,c2,null,opts),'chamber2','air');}
 // The roomy projection never pretends to establish a cabinet fit.
 // Try the original chamber silhouette first for every length change.
 // Only enlarge when a full-length, full-bore connected duct has no route.
 if(unplaced.length&&canReuse)return renderOffsetBandpassProjection(model,data,{svg,lengthLabel,areaLabel,volumeLabel,routeCandidates,outsideCandidate},0,false);
 if(unplaced.length&&expansion===0){
   const extra=Math.max(20,...unplaced.map(({p})=>pLength(p)+pWidth(p)*policy.mouthClearance));
   return renderOffsetBandpassProjection(model,data,{svg,lengthLabel,areaLabel,volumeLabel,routeCandidates,outsideCandidate},extra);
 }
 if(unplaced.length&&expansion<2*Math.max(pLength(port1)+bore1,pLength(port2)+bore2,20))
   return renderOffsetBandpassProjection(model,data,{svg,lengthLabel,areaLabel,volumeLabel,routeCandidates,outsideCandidate},Math.max(expansion*2,2*Math.max(pLength(port1)+bore1,pLength(port2)+bore2,20)));
 group.append(dm);mounts.push({axis:zero?'x':'y',at:0,center:driverY,radius:r});
 // Union coincident shared walls and cut each real opening. The frame is
 // centered at the exact common source, not separate Lo witness strips.
 const runs=new Map();for(const b of boards){const key=b.axis+':'+b.at;if(!runs.has(key))runs.set(key,[]);runs.get(key).push(b);}
 for(const ws of runs.values()){const {axis,at}=ws[0],merged=[];for(const b of ws.sort((a,b)=>a.lo-b.lo)){const last=merged.at(-1);if(last&&b.lo<=last[1])last[1]=Math.max(last[1],b.hi);else merged.push([b.lo,b.hi]);}const openings=mounts.filter(m=>m.axis===axis&&Math.abs(m.at-at)<1e-6).map(m=>[m.center-m.radius,m.center+m.radius]).sort((a,b)=>a[0]-b[0]);for(const [lo,hi] of merged){let p=lo;const rail=(a,b)=>axis==='x'?wall([at,a],[at,b]):wall([a,at],[b,at]);for(const [l,h] of openings){if(h<=p||l>=hi)continue;if(l>p)rail(p,l);p=Math.max(p,h);}if(p<hi)rail(p,hi);}}
 for(const [i,c] of room.entries()){const left=c.x,right=c.x+c.w,y=c.y+c.h/2;const options=[(left+right)/2,left+(right-left)*.25,right-(right-left)*.25].map(x=>[x,y]);const free=options.find(([x,y])=>![driverBox,...portObstacles].some(b=>x>=b.x0-8&&x<=b.x1+8&&y>=b.y0-7&&y<=b.y1+7))||[c.x+c.w/2,c.y+c.h*(i?.75:.25)];text(...free,'C'+(i+1),{'data-label-for':c.part.id});}
 const ext=Object.values(placed).filter(p=>p.external).flatMap(p=>p.boxes??[]);
 const minX=Math.min(c1.x,c2.x,...ext.map(b=>b.x0)),minY=Math.min(c1.y,c2.y,...ext.map(b=>b.y0));
 let maxX=Math.max(c1.x+c1.w,c2.x+c2.w,...ext.map(b=>b.x1)),maxY=Math.max(c1.y+c1.h,c2.y+c2.h,...ext.map(b=>b.y1));
 for(const {p,from,to} of unplaced){
   const bore=pWidth(p),l=pLength(p),x=minX,y=maxY+12+bore/2;
   const node=add('g',{'data-component':p.id,'data-mounted-from':from,'data-mounted-to':to,'data-actual-area-cm2':p.area,'data-depth-cm':p.depth,'data-diameter-cm':p.diam,'data-projected-bore':bore,'data-projected-length':l,'data-route-fits':'false','data-aperture-fits':'false','data-depth-fits':'false','data-unplaced':'true',class:'hr-direct-mount-unfitted'});
   node.setAttribute('aria-label',p.label+': '+areaLabel(p.area)+' × '+lengthLabel(p.depth)+'; unplaced duct, no validated opening.');node.append(svg('rect',{x,y:y-bore/2,width:l,height:bore,class:'hr-direct-port-air'}));
   for(const q of [y-bore/2,y+bore/2])node.append(svg('line',{x1:x,y1:q,x2:x+l,y2:q,class:'hr-direct-wall'}));
   text(x+l/2,y,p.id.replace('port','P'),{class:'hr-direct-port-label','data-label-for':p.id});
   maxX=Math.max(maxX,x+l);maxY=y+bore/2;
 }
 const high=maxY-minY,H=Math.max(210,high+42),width=500,span=maxX-minX;
 const scale=Math.min(1.35,440/span,(H-34)/high);group.setAttribute('transform',`translate(${(width-span*scale)/2-minX*scale} ${(H-high*scale)/2-minY*scale}) scale(${scale})`);
 data.projectionView={geometryKey,room:room.map(({x,y,w,h})=>({x,y,w,h})),ports:placed};
 return applyProjection(model,group,data,policy,H);
}
