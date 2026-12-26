/** Dimensioned but UNVERIFIED acoustic path for the supported elongated
 * two-offset BP6S topology, only after both physical fit searches fail.
 * The physical C2 line is folded as an orthogonal constant-width strip:
 * its actual P2 end meets C1's far end, both source taps share the same
 * baffle plane, and the closed tail remains the native offset length.
 * This is never a buildability claim; an estimated frame or bore may not
 * physically fit the line. No solver/record values are changed. */
const {drawDriverProfile}=await import(new URL("./schematic-driver-art.js"+new URL(import.meta.url).search,import.meta.url));
const pos=n=>Number.isFinite(n)&&n>0,eps=1e-7;
const dia=a=>2*Math.sqrt(a/Math.PI);
const length=points=>points.slice(1).reduce((sum,b,i)=>sum+Math.hypot(b[0]-points[i][0],b[1]-points[i][1]),0);
const polygonArea=points=>Math.abs(points.reduce((sum,a,i)=>{const b=points[(i+1)%points.length];return sum+a[0]*b[1]-b[0]*a[1];},0))/2;
function stripRails(points,width){
 const dirs=points.slice(1).map((b,i)=>[Math.sign(b[0]-points[i][0]),Math.sign(b[1]-points[i][1])]);
 return [-1,1].map(sign=>points.map((p,i)=>{
   const a=dirs[Math.max(0,i-1)],b=dirs[Math.min(dirs.length-1,i)],same=a[0]===b[0]&&a[1]===b[1];
   return [p[0]-sign*width/2*(a[1]+(same?0:b[1])),p[1]+sign*width/2*(a[0]+(same?0:b[0]))];
 }));
}
const footprint=(a,b,r)=>a[0]===b[0]?[a[0]-r,Math.min(a[1],b[1]),a[0]+r,Math.max(a[1],b[1])]:[Math.min(a[0],b[0]),a[1]-r,Math.max(a[0],b[0]),a[1]+r];
const overlap=(a,b)=>a[0]<b[2]-eps&&a[2]>b[0]+eps&&a[1]<b[3]-eps&&a[3]>b[1]+eps;
/** Classify real exterior air pockets using the actual mitred strip
 * polygon (not its bounding box). A trapped void, or an open rectangular
 * recess with three sides formed by the same C2 path, is waste. The
 * interval grid is derived from geometry and never changes acoustic area.
 * Its dimensions are bounded by the bounded route turn count. */
export function foldedPocketMeasure(polygon,front,width,portBox=null){
 const tol=Math.max(eps,width*1e-8),rects=[front,...(portBox&&portBox[2]-portBox[0]>tol?[portBox]:[])];
 const ordered=list=>[...list].sort((a,b)=>a-b).filter((n,i,a)=>i===0||n-a[i-1]>tol);
 const x=ordered([...polygon.map(p=>p[0]),...rects.flatMap(r=>[r[0],r[2]])]),y=ordered([...polygon.map(p=>p[1]),...rects.flatMap(r=>[r[1],r[3]])]);
 x.unshift(x[0]-width);x.push(x.at(-1)+width);y.unshift(y[0]-width);y.push(y.at(-1)+width);
 const nx=x.length-1,ny=y.length-1;
 function inStrip(px,py){
   let inside=false;
   for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
     const [ax,ay]=polygon[j],[bx,by]=polygon[i];
     if((ay>py)!==(by>py)&&px<ax+(bx-ax)*(py-ay)/(by-ay))inside=!inside;
   }
   return inside;
 }
 const cells=Array.from({length:ny},(_,j)=>Array.from({length:nx},(_,i)=>{
   const px=(x[i]+x[i+1])/2,py=(y[j]+y[j+1])/2;
   return inStrip(px,py)?2:rects.some(r=>px>r[0]&&px<r[2]&&py>r[1]&&py<r[3])?1:0;
 }));
 const bad=new Set(),visited=new Set(),idx=(i,j)=>j*nx+i;
 let closedArea=0;
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   if(cells[j][i]!==0||visited.has(idx(i,j)))continue;
   const q=[[i,j]],members=[],sides=new Set();visited.add(idx(i,j));let open=false,area=0;
   for(let k=0;k<q.length;k++){
     const [a,b]=q[k],id=idx(a,b);members.push(id);area+=(x[a+1]-x[a])*(y[b+1]-y[b]);
     if(a===0||b===0||a===nx-1||b===ny-1)open=true;
     for(const [dir,[di,dj]] of [[-1,0],[1,0],[0,-1],[0,1]].entries()){
       const u=a+di,v=b+dj;if(u<0||v<0||u>=nx||v>=ny)continue;
       if(cells[v][u]===2)sides.add(dir);
       if(cells[v][u]===0&&!visited.has(idx(u,v))){visited.add(idx(u,v));q.push([u,v]);}
     }
   }
   if(!open&&sides.size>=3){closedArea+=area;members.forEach(id=>bad.add(id));}
 }
 // Maximal empty row/column runs joined across equal adjacent runs.
 // Test entire boundary spans, so unrelated grid subdivisions do not
 // make a three-sided recess disappear or count trivial corner points.
 for(const transposed of [false,true]){
   const W=transposed?ny:nx,H=transposed?nx:ny;
   const get=(a,b)=>transposed?cells[a]?.[b]:cells[b]?.[a];
   const runs=[];
   for(let b=0;b<H;b++)for(let a=0;a<W;){
     if(get(a,b)!==0){a++;continue;}const lo=a;while(a<W&&get(a,b)===0)a++;
     const previous=runs.find(r=>r.lo===lo&&r.hi===a&&r.end===b);
     if(previous)previous.end=b+1;else runs.push({lo,hi:a,start:b,end:b+1});
   }
   for(const r of runs){
     const every=(lo,hi,fn)=>{for(let n=lo;n<hi;n++)if(!fn(n))return false;return true;};
     const sides=[every(r.start,r.end,b=>get(r.lo-1,b)===2),every(r.start,r.end,b=>get(r.hi,b)===2),every(r.lo,r.hi,a=>get(a,r.start-1)===2),every(r.lo,r.hi,a=>get(a,r.end)===2)];
     if(sides.filter(Boolean).length>=3)for(let b=r.start;b<r.end;b++)for(let a=r.lo;a<r.hi;a++)bad.add(transposed?idx(b,a):idx(a,b));
   }
 }
 const area=[...bad].reduce((sum,id)=>{const i=id%nx,j=Math.floor(id/nx);return sum+(x[i+1]-x[i])*(y[j+1]-y[j]);},0);
 return {area,closedArea,ratio:area/Math.max(width*width,eps)};
}
export function foldedSeriesReferenceGeometry({template,state,geometry,driverOuter,driverDepth}){
 if(template.id!=="bp6s"||state.drivers?.rows?.length>1||state.drivers?.rows?.[0]?.mount==="isobaric")return null;
 const values=state.values??{},farFront=Number(values.Lo1),closed=Number(values.Lo2);
 const parts=new Map(geometry.map(p=>[p.id,p])),c1=parts.get("chamber1"),c2=parts.get("chamber2"),p1=parts.get("port1"),p2=parts.get("port2");
 if(![c1,c2].every(p=>p&&pos(p.volume)&&pos(p.depth)&&pos(p.diam))||![p1,p2].every(p=>p&&pos(p.area)&&Number.isFinite(p.depth)&&p.depth>=0))return null;
 if(!pos(farFront)||!pos(closed)||farFront>=c1.depth||closed>=c2.depth||!pos(driverOuter)||!pos(driverDepth))return null;
 if(geometry.some(p=>p.kind==="port"&&p.id!=="port1"&&p.id!=="port2"))return null;
 const A1=c1.volume*1000/c1.depth,A2=c2.volume*1000/c2.depth,bore1=dia(p1.area),bore2=dia(p2.area);
 // The common out-of-plane width is an explicit illustrative section
 // assumption, large enough for the entered/estimated frame and each
 // equivalent circular bore. It does not make an undersized line fit.
 const sectionWidth=Math.max(driverOuter,bore1,bore2),h1=A1/sectionWidth,h2=A2/sectionWidth;
 const near=c2.depth-closed,frontToOutlet=c1.depth-farFront;
 const tap=[0,h2/2],end=[closed,h2/2],front=[-farFront,-h1,frontToOutlet,0];
 const candidates=[];
 const add=(route,runs,edgeAligned=false,horizontalTracks=0)=>{
   const tapIndex=route.length-2;
   if(Math.abs(length(route.slice(0,tapIndex+1))-near)>eps||Math.abs(length(route.slice(tapIndex))-closed)>eps||Math.abs(length(route)-c2.depth)>eps)return;
   const [railA,railB]=stripRails(route,h2),polygon=[...railA,...railB.slice().reverse()];
   if(Math.abs(polygonArea(polygon)*sectionWidth/1000-c2.volume)>1e-6*Math.max(1,c2.volume))return;
   const segments=route.slice(1).map((b,i)=>footprint(route[i],b,h2/2));
   for(let i=0;i<segments.length;i++)for(let j=i+2;j<segments.length;j++)if(overlap(segments[i],segments[j]))return;
   if(segments.some(s=>overlap(s,front)))return;
   const points=[...polygon,[front[0],front[1]],[front[2]+p1.depth,front[3]],[-driverOuter/2,0],[driverOuter/2,driverDepth]];
   const dx=Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0])),dy=Math.max(...points.map(p=>p[1]))-Math.min(...points.map(p=>p[1]));
   const cy=edgeAligned?-h1+bore2/2:route[0][1],portBox=[-farFront-p2.depth,cy-bore2/2,-farFront,cy+bore2/2];
   const pockets=foldedPocketMeasure(polygon,front,h2,portBox);
   candidates.push({route,tapIndex,railA,railB,polygon,runs,edgeAligned,horizontalTracks,pockets,firstTurnGap:Math.max(0,route[0][0]-route[1][0]-h2/2),score:dx*dy});
 };
 // Existing mid-entry single U remains the baseline. Do not force a
 // more ornate fold unless it materially reduces the total envelope.
 const startX=-farFront-p2.depth,mid=[startX,-h1/2],rise=tap[1]-mid[1],detour=(near+mid[0]-rise)/2;
 if(detour>=h2-eps&&rise>=h2-eps)add([mid,[mid[0]-detour,mid[1]],[mid[0]-detour,tap[1]],tap,end],1);
 // Enumerate a bounded family of odd vertical pass counts, top-left
 // entry and final run below C1. Pitch follows the actual C2 strip
 // width, not pixels: abutting runs share one wall, not a sliver.
 // The first turn can start half a bore from the entry, sharing C1's wall
 // at zero port length. Solve amplitude and first span analytically
 // against the exact native path length. No invented driver plenum.
 const pitch=h2,firstGap=h2/2;
 // The areas of the two projected sections can differ. A width
 // transition can share the upper edge (rather than necessarily its
 // centerline), provided each complete opening fits the chamber.
 // Enumerate that physical edge alignment before the centered entry.
 for(const edgeAligned of [true,false]){
 const top=-h1+(edgeAligned?h2/2:Math.max(bore2/2,h2/2)),fullRise=tap[1]-top;
 // Shorter remaining paths cannot fit three vertical passes, but a
 // bottom hairpin can use the extra length without surrounding a void:
 // down the outer C1 wall, left one track, down one width, right to tap.
 // The two horizontal tracks share a real wall. Geometry is solved from
 // the native length and bore; there is no minimum pixel gap.
 const adjacentX=startX-firstGap,bottomUpper=tap[1]-h2;
 const excess=(near+startX-2*firstGap-fullRise)/2;
 if(h1>=Math.max(bore2,h2)&&bottomUpper-top>=h2-eps&&excess>=h2-eps){
   const turnX=adjacentX-excess;
   add([[startX,top],[adjacentX,top],[adjacentX,bottomUpper],[turnX,bottomUpper],[turnX,tap[1]],tap,end],1,edgeAligned,2);
 }
 // Pack an even number of horizontal runs from the baffle
 // upward, each exactly one section width apart. The initial descent
 // shares C1's side; all subsequent turns share complete rails.
 // This is the horizontal analogue of a vertical labyrinth and
 // absorbs any remaining axial length in the common run span instead
 // of a fractional vertical step. The last shared horizontal rail
 // is the C1 baffle itself, at y=0.
 if(h1>=Math.max(bore2,h2)){
   for(let tracks=4;tracks<=Math.min(24,Math.floor(fullRise/h2));tracks+=2){
     const firstY=tap[1]-(tracks-1)*h2,span=(near+startX-2*firstGap-fullRise)/tracks;
     if(firstY-top<h2-eps||span<h2-eps)continue;
     const outerX=adjacentX-span,route=[[startX,top],[adjacentX,top],[adjacentX,firstY]];
     for(let i=0;i<tracks;i++){
       const y=route.at(-1)[1],x=i%2===0?outerX:adjacentX;
       if(i===tracks-1){route.push(tap,end);break;}
       route.push([x,y],[x,i===tracks-2?tap[1]:y+h2]);
     }
     add(route,1,edgeAligned,tracks);
   }
 }
 if(h1>=Math.max(bore2,h2)&&fullRise>h2){
  for(let runs=3;runs<=Math.min(25,Math.floor(near/pitch));runs+=2){
   // A complete return ends at C1's baffle: the lower rail of
   // its inner turn is exactly y=0, and the final track is one full
   // section width beneath it. Never truncate a turn to a fractional
   // bore and then jog sideways merely to spend the remaining length.
   // If that return cannot be afforded by the native path length,
   // consider the already enumerated full-width bottom hairpin or elbow.
   const amplitude=fullRise-pitch;
   const H=(near+startX-fullRise-(runs-1)*amplitude-2*(runs-1)*pitch)/2;
   if(amplitude<h2-eps||H<firstGap-eps)continue;
   const route=[[startX,top],[startX-H,top]];
   for(let i=0;i<runs;i++){
    const currentX=route.at(-1)[0],y=i===runs-1?tap[1]:i%2===0?top+amplitude:top;
    route.push([currentX,y]);
    if(i<runs-1)route.push([currentX-pitch,y]);
   }
   route.push(tap,end);add(route,runs,edgeAligned);
  }
 }
 }
 // Slide the same bottom hairpin entrance only when an exact
 // top-aligned entry is too long for the remaining path. The native
 // P2 plane and both source locations are unchanged. Both widths
 // still fit its complete C1 side-wall opening.
 const maxHalfShift=Math.max(bore2/2,h2/2),centeredTop=-h1+maxHalfShift;
 const shiftedTop=Math.max(centeredTop,tap[1]-(near+startX-2*firstGap-2*h2));
 const shiftedRise=tap[1]-shiftedTop,shiftedExcess=(near+startX-2*firstGap-shiftedRise)/2;
 const shiftedX=startX-firstGap,shiftedBottom=tap[1]-h2,shiftedTurn=shiftedX-shiftedExcess;
 if(shiftedTop<=-maxHalfShift+eps&&shiftedBottom-shiftedTop>=h2-eps&&shiftedExcess>=h2-eps)
   add([[startX,shiftedTop],[shiftedX,shiftedTop],[shiftedX,shiftedBottom],[shiftedTurn,shiftedBottom],[shiftedTurn,tap[1]],tap,end],1,false,2);
 // Last compact reference family: a single wall-hugging elbow with
 // entrance location solved from the remaining exact native path. Both
 // opening widths must remain within C1, and the source is never moved.
 const entry=tap[1]-(near+startX-2*firstGap),maxHalf=Math.max(bore2/2,h2/2);
 if(entry>=-h1+maxHalf-eps&&entry<=-maxHalf+eps&&tap[1]-entry>=h2-eps){
   const wallX=startX-firstGap;
   add([[startX,entry],[wallX,entry],[wallX,tap[1]],tap,end],1,false);
 }
 const clean=candidates.filter(c=>c.pockets.ratio<1e-8);
 if(!clean.length)return null;
 const baseline=clean.filter(c=>c.runs===1).sort((a,b)=>a.score-b.score)[0];
 // Prefer a genuinely shared first partition when an exact-length
 // serpentine can do it, then the smaller package/fewer turns. A port
 // of nonzero length still keeps its real separation from C1.
 const shared=clean.filter(c=>c.runs>1&&c.firstTurnGap<=eps);
 const pool=shared.length?shared:clean,topAligned=pool.filter(c=>c.edgeAligned);
 const best=(topAligned.length?topAligned:pool).sort((a,b)=>a.score-b.score||a.runs-b.runs)[0];
 const chosen=!shared.length&&!topAligned.length&&baseline&&best&&best.score>=baseline.score*.95?baseline:best;
 if(!chosen)return null;
 const {route,tapIndex,railA,railB,polygon,runs,edgeAligned,horizontalTracks,pockets}=chosen,start=route[0];
 const exterior={x:frontToOutlet,y:Math.min(-h1/2,-h1+bore1/2),r:bore1/2,length:p1.depth};
 const coupling={x:-farFront,y:edgeAligned?-h1+bore2/2:start[1],r:bore2/2,length:p2.depth};
 // An unresolved mounting conflict may be shown at its actual baffle,
 // but never let a duct cross an unrelated chamber or driver in this
 // dimensioned reference. Zero-length apertures occupy no duct volume.
 const port1Box=[exterior.x,exterior.y-exterior.r,exterior.x+exterior.length,exterior.y+exterior.r];
 const port2Box=[coupling.x-coupling.length,coupling.y-coupling.r,coupling.x,coupling.y+coupling.r];
 const driverBox=[-driverOuter/2,0,driverOuter/2,driverDepth];
 const material=[port1Box,port2Box].filter(p=>p[2]-p[0]>eps);
 if(material.some(p=>overlap(p,driverBox))||material.length>1&&overlap(port1Box,port2Box))return null;
 const componentStrips=route.slice(1).map((b,i)=>footprint(route[i],b,h2/2));
 if(exterior.length>eps&&componentStrips.some(b=>overlap(b,port1Box)))return null;
 if(coupling.length>eps&&componentStrips.some(b=>overlap(b,port2Box)))return null;
 const bounds=[...polygon,[front[0],front[1]],[front[2],front[3]],[exterior.x,exterior.y-exterior.r],[exterior.x+exterior.length,exterior.y+exterior.r],[coupling.x-coupling.length,coupling.y-coupling.r],[coupling.x,coupling.y+coupling.r],[-driverOuter/2,0],[driverOuter/2,driverDepth]];
 return {front,c1,c2,p1,p2,A1,A2,h1,h2,sectionWidth,near,closed,farFront,frontToOutlet,route,tapIndex,railA,railB,polygon,runs,edgeAligned,horizontalTracks,pockets,exterior,coupling,bounds,driverOuter,driverDepth};
}

export function drawFoldedSeriesReference(model,options){
 const {template,state,svg,lengthLabel,areaLabel,volumeLabel,componentKeys,units}=options;
 const d=foldedSeriesReferenceGeometry(options);if(!d)return false;
 const {front,c1,c2,p1,p2,A1,A2,h1,h2,sectionWidth,near,closed,farFront,frontToOutlet,route,tapIndex,railA,railB,polygon,runs,edgeAligned,horizontalTracks,exterior,coupling,bounds,driverOuter,driverDepth}=d;
 const minX=Math.min(...bounds.map(p=>p[0])),maxX=Math.max(...bounds.map(p=>p[0])),minY=Math.min(...bounds.map(p=>p[1])),maxY=Math.max(...bounds.map(p=>p[1]));
 const scale=Math.min(8,440/Math.max(eps,maxX-minX),220/Math.max(eps,maxY-minY)),H=Math.max(108,(maxY-minY)*scale+52);
 const ox=250-(maxX+minX)*scale/2,oy=H/2-(maxY+minY)*scale/2,x=v=>ox+v*scale,y=v=>oy+v*scale;
 const layer=svg("g",{"data-dimensioned-reference":"true","data-folded-series-reference":"true"});model.append(layer);
 const line=(a,b,attrs={})=>svg("line",{x1:x(a[0]),y1:y(a[1]),x2:x(b[0]),y2:y(b[1]),class:"hr-direct-wall",...attrs});
 // Merge coincident collinear runs into a single drawn partition.
 // Orthogonal turns and real shared rails are kept at physical coordinates.
 const wallGroups=[];
 const wall=(a,b)=>{
   if(length([a,b])<=eps)return;
   const axis=Math.abs(a[0]-b[0])<eps?0:1,at=a[axis],lo=Math.min(a[1-axis],b[1-axis]),hi=Math.max(a[1-axis],b[1-axis]);
   let group=wallGroups.find(g=>g.axis===axis&&Math.abs(g.at-at)<eps);
   if(!group){group={axis,at,intervals:[]};wallGroups.push(group);}
   group.intervals.push([lo,hi]);
 };
 const paintWalls=()=>{
   for(const {axis,at,intervals} of wallGroups){
    const merged=[];
    for(const [lo,hi] of intervals.sort((a,b)=>a[0]-b[0])){const last=merged.at(-1);if(last&&lo<=last[1]+eps)last[1]=Math.max(last[1],hi);else merged.push([lo,hi]);}
    for(const [lo,hi] of merged)layer.append(axis===0?line([at,lo],[at,hi]):line([lo,at],[hi,at]));
   }
 };
 const label=(key,txt,cx,cy,cls)=>layer.append(svg("text",{x:x(cx),y:y(cy),class:cls,"text-anchor":"middle","dominant-baseline":"central","data-label-for":key},txt));
 const [q1,l1]=componentKeys(c1),[q2,l2]=componentKeys(c2);
 const g1=svg("g",{"data-acoustic-component":"chamber1","data-model-volume-l":c1.volume,"data-model-depth-cm":c1.depth,"data-model-area-cm2":A1,"data-section-width-cm":sectionWidth,"data-section-height-cm":h1,"data-native-lo-cm":farFront,"data-modeled-near-depth-cm":frontToOutlet,"data-modeled-far-depth-cm":farFront,"data-shared-source-axis-cm":0});
 g1.append(svg("rect",{x:x(front[0]),y:y(front[1]),width:c1.depth*scale,height:h1*scale,class:"hr-direct-chamber"}),svg("title",{},c1.label+": "+volumeLabel(c1.volume,units,q1)+" · "+lengthLabel(c1.depth,units,l1)+" native depth; driver source "+lengthLabel(frontToOutlet,units)+" from P1, "+lengthLabel(farFront,units)+" from P2."));
 const g2=svg("g",{"data-acoustic-component":"chamber2","data-model-volume-l":c2.volume,"data-model-depth-cm":c2.depth,"data-model-area-cm2":A2,"data-section-width-cm":sectionWidth,"data-section-height-cm":h2,"data-native-lo-cm":closed,"data-modeled-near-depth-cm":near,"data-modeled-far-depth-cm":closed,"data-shared-source-axis-cm":0,"data-centerline-cm":JSON.stringify(route),"data-reference-tap-index":tapIndex,"data-reference-vertical-runs":runs,"data-reference-horizontal-tracks":horizontalTracks,"data-reference-top-aligned":String(edgeAligned),"data-reference-strip-area-cm2":polygonArea(polygon)});
 g2.append(svg("polygon",{points:polygon.map(p=>[x(p[0]),y(p[1])].join(",")).join(" "),class:"hr-direct-chamber"}),svg("title",{},c2.label+": "+volumeLabel(c2.volume,units,q2)+" net · "+lengthLabel(c2.depth,units,l2)+" centerline; "+lengthLabel(near,units)+" from P2 to driver source, "+lengthLabel(closed,units)+" from source to closed end. Folded reference only, no verified cabinet fit."));
 layer.append(g1,g2);
 // Draw both line rails and close its actual far end. The near end is
 // the coupling aperture, not a 173 cm invented extra port.
 for(const rail of [railA,railB])for(let i=1;i<rail.length;i++)wall(rail[i-1],rail[i]);
 layer.append(line(railA.at(-1),railB.at(-1),{"data-reference-closed-end":"true"}));
 // C1 underside overlaps the C2 upper rail: paint the shared baffle once.
 const left=front[0],right=front[2],top=front[1],c2Right=closed;
 wall([left,top],[right,top]);
 if(right>c2Right)wall([c2Right,0],[right,0]);
 const cutWall=(at,center,r)=>{
  const lo=Math.max(top,Math.min(0,center-r)),hi=Math.max(top,Math.min(0,center+r));
  if(lo>top+eps)wall([at,top],[at,lo]);
  if(hi<0-eps)wall([at,hi],[at,0]);
 };
 cutWall(left,coupling.y,coupling.r);cutWall(right,exterior.y,exterior.r);
 // Different projected widths meet at a real, zero-axial-length
 // transition at C2's port end. Only draw the two shoulders outside
 // the smaller clear span; never cap the open aperture. This closes
 // the visual sliver without changing either physical width or length.
 const throat=route[0],a=throat[1]-h2/2,b=throat[1]+h2/2,c=coupling.y-coupling.r,e=coupling.y+coupling.r;
 // Unmatched width is a step, not a gap or a transverse cap. In the
 // upper-edge-aligned case one shoulder vanishes entirely.
 if(Math.abs(a-c)>eps)wall([throat[0],Math.min(a,c)],[throat[0],Math.max(a,c)]);
 if(Math.abs(b-e)>eps)wall([throat[0],Math.min(b,e)],[throat[0],Math.max(b,e)]);
 paintWalls();
 const driver=svg("g",{"data-component":"driver","data-diameter-cm":driverOuter,"data-depth-cm":driverDepth,"data-acoustic-from":"chamber2","data-acoustic-to":"chamber1","data-offset-source-aligned":"true","data-unverified-mount":"true","data-reference-baffle":"true"});
 drawDriverProfile(driver,(u,v)=>[x(v*driverOuter/2),y(u*driverDepth)],svg);
 driver.append(svg("title",{},"Driver · "+lengthLabel(driverOuter,units)+" diameter · "+lengthLabel(driverDepth,units)+" mounting depth (mount/clearances not verified)."));layer.append(driver);
 for(const [p,placement,sign,from,to] of [[p1,exterior,1,"chamber1","air"],[p2,coupling,-1,"chamber2","chamber1"]]){
  const [q,l]=componentKeys(p),a=placement.x,b=a+sign*placement.length,r=placement.r,cy=placement.y;
  const node=svg("g",{"data-acoustic-component":p.id,"data-model-area-cm2":p.area,"data-model-depth-cm":p.depth,"data-equivalent-diameter-cm":2*r,"data-acoustic-from":from,"data-acoustic-to":to,"data-fold-count":"0","data-unverified-mount":"true",class:"hr-direct-mount-unfitted"});
  if(placement.length>0)node.append(line([a,cy-r],[b,cy-r]),line([a,cy+r],[b,cy+r]));
  // A zero/ultra-short coupling is an OPEN aperture, not a wall.
  // Keep its plane as nonvisual metadata; the cut wall and longitudinal
  // rails already define the exact gap, even at zero physical length.
  if(placement.length/(2*r)<.01)node.setAttribute("data-reference-aperture-plane","true");
  node.append(svg("title",{},p.label+": "+areaLabel(p.area,units,q)+" × "+lengthLabel(p.depth,units,l)+" actual physical length; aperture and clearance not verified."));layer.append(node);
  const markX=p.id==="port2"&&placement.length/(2*r)<.01?a:(a+b)/2;
  const markY=p.id==="port2"&&placement.length/(2*r)<.01?cy-r-(12/scale):cy;
  label(p.id,p.id.replace("port","P"),markX,markY,"hr-direct-port-label");
 }
 label("chamber1","C1",(front[0]+front[2])/2,-h1*.70,"hr-direct-chamber-label");
 // Prefer the closed tail only when the label clears the frame. At a
 // short tap the same anchor would print C2 directly across the cone.
 const halfLabel=14/scale,frameEdge=driverOuter/2;
 const tail=closed-frameEdge>=2*halfLabel;
 const clearSpan=route.slice(1).map(([u,v],i)=>{
   const [a,b]=route[i],vertical=u===a;
   const lo=vertical?Math.min(v,b):Math.min(u,a);
   let hi=vertical?Math.max(v,b):Math.max(u,a);
   if(!vertical&&v>=0)hi=Math.min(hi,-frameEdge);
   return {x:vertical?u:(lo+hi)/2,y:vertical?(lo+hi)/2:v,
     space:Math.min(hi-lo-h2,vertical?h2:h2*1.6)};
 }).sort((a,b)=>b.space-a.space)[0];
 label("chamber2","C2",tail?(frameEdge+closed)/2:clearSpan.x,tail?h2/2:clearSpan.y,"hr-direct-chamber-label");
 model.setAttribute("viewBox",`0 0 500 ${H}`);model.setAttribute("data-size-scale",String(scale));model.setAttribute("data-schematic-fallback","dimensioned");model.setAttribute("data-schematic-dimensioned-reference","true");model.setAttribute("data-folded-series-reference","true");
 model.setAttribute("aria-label",template.label+" dimensioned folded acoustic reference; no verified fit");
 model.append(svg("desc",{},"Both chambers retain native net volumes, axial path lengths and areas; the driver taps meet at a common reference baffle and P2 connects the actual modeled ends. C2 is an illustrative constant-section fold, not a verified duct or driver fit. No unresolved displacement is included."));
 return true;
}
