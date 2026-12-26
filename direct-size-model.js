const {sharedRouteWallQuality,sharedCabinetWallQuality}=await import(new URL("./shared-wall-quality.js"+new URL(import.meta.url).search,import.meta.url));
const {projectedAirRegions}=await import(new URL("./projected-air-regions.js"+new URL(import.meta.url).search,import.meta.url));
const {time:perfTime}=await import(new URL("./perf-debug.js"+new URL(import.meta.url).search,import.meta.url));
const {chamberPortDisplacement}=await import(new URL("./port-displacement.js"+new URL(import.meta.url).search,import.meta.url));
const {normalizePortRouting}=await import(new URL("./port-routing-preferences.js"+new URL(import.meta.url).search,import.meta.url));
const {drawOffsetBandpassProjection}=await import(new URL("./offset-bandpass-projection.js"+new URL(import.meta.url).search,import.meta.url));
const {drawDriverProfile}=await import(new URL("./schematic-driver-art.js"+new URL(import.meta.url).search,import.meta.url));
/** Direct-radiator cabinet cross-section. Internal chamber depth and equivalent
 * circular cross-section diameter, port bore/length and driver dimensions are
 * all on ONE physical scale. Cabinet layout and wall thickness are illustrative.
 * No acoustic geometry or solver parameters are changed by this renderer. */
const diameter=a=>2*Math.sqrt(Math.max(0,Number(a)||0)/Math.PI);
const pos=n=>Number.isFinite(n)&&n>0;
const NS="http://www.w3.org/2000/svg";
const svg=(tag,attrs={},text)=>{
  const n=document.createElementNS(NS,tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
  if(text!==undefined)n.textContent=text;
  return n;
};
const FRAMES=new Set(["unbaffled","infinite_baffle","flat_baffle","h_frame","u_frame"]);
const BOXES=new Set(["sealed","bass-reflex","passive-radiator"]);
const eps=1e-8;
const overlap=(a,b,c,d)=>[Math.max(a,c),Math.min(b,d)];
const key=(axis,coord)=>axis+":"+coord;
// Candidate paths use actual centre-line lengths and equivalent circular
// bores. An orthogonal bend is a square mitred approximation, not a build plan.
const rect=(x0,x1,y0,y1)=>({x0,x1,y0,y1});
const airZone=b=>({...b,airOnly:true});
const hits=(a,b,margin=0)=>a.x0<b.x1+margin-eps&&a.x1>b.x0-margin+eps&&a.y0<b.y1+margin-eps&&a.y1>b.y0-margin+eps;
// Edge-to-edge Euclidean separation (not centreline or inflated-square
// distance). Clip port obstacles to the *same* acoustic chamber, so real
// intervening partitions don't create a fictitious shared air corridor.
export const footprintDistance=(a,b)=>Math.hypot(Math.max(0,a.x0-b.x1,b.x0-a.x1),Math.max(0,a.y0-b.y1,b.y0-a.y1));
const clipBox=(b,c)=>{const a=rect(Math.max(b.x0,c.x),Math.min(b.x1,c.x+c.w),Math.max(b.y0,c.y),Math.min(b.y1,c.y+c.h));return a.x1-a.x0>eps&&a.y1-a.y0>eps?{...b,...a}:null;};
const aperturePlane=(axis,at,center,r)=>axis==="x"?rect(at,at,center-r,center+r):rect(center-r,center+r,at,at);
const collides=(a,b)=>hits(a,b,.15)||(b.minGap>0&&footprintDistance(a,b)<b.minGap-eps);
const inside=(b,c)=>b.x0>=c.x-eps&&b.x1<=c.x+c.w+eps&&b.y0>=c.y-eps&&b.y1<=c.y+c.h+eps;
const segmentBox=(a,b,r)=>a[0]===b[0]?rect(a[0]-r,a[0]+r,Math.min(a[1],b[1]),Math.max(a[1],b[1])):rect(Math.min(a[0],b[0]),Math.max(a[0],b[0]),a[1]-r,a[1]+r);
const addPoint=(p,d,l)=>[p[0]+d[0]*l,p[1]+d[1]*l];
const cw=d=>[-d[1],d[0]], ccw=d=>[d[1],-d[0]];
const runLength=points=>points.slice(1).reduce((n,p,i)=>n+Math.abs(p[0]-points[i][0])+Math.abs(p[1]-points[i][1]),0);
// Fraction of a routed path hugging the room's outer perimeter. Prefer a
// simpler route first; wall-hugging ties avoid arbitrary floating elbows.
const perimeterCost=(points,room,r)=>points.slice(1).reduce((cost,b,i)=>{
  const a=points[i],horizontal=a[1]===b[1];
  const gap=horizontal?Math.min(a[1]-room.y-r,room.y+room.h-a[1]-r):Math.min(a[0]-room.x-r,room.x+room.w-a[0]-r);
  return cost+Math.max(0,gap)*(Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]));
},0)/Math.max(eps,runLength(points)*Math.max(1,r));
// The perimeter tie-break applies to straight ducts too. A zero-bend
// floating strip must not beat a validated zero-bend shared-wall route.
const sharedContact=(points,room,r)=>points.slice(1).reduce((n,b,i)=>{const a=points[i],horizontal=a[1]===b[1],gap=horizontal?Math.min(a[1]-room.y-r,room.y+room.h-a[1]-r):Math.min(a[0]-room.x-r,room.x+room.w-a[0]-r);return n+(Math.abs(gap)<1e-6?Math.abs(b[0]-a[0])+Math.abs(b[1]-a[1]):0);},0)/Math.max(eps,runLength(points));
// All legs contribute contact, including those after a turn. A straight
// duct remains preferred, then maximize actual wall-shared length and
// minimize unsupported board length. Tiny differences never justify an
// additional bend or an invalid clearance.
// Shared parallel rails matter when a route requires consecutive turns.
// Straight and simple L routes retain priority, while a proper labyrinth
// beats a floating zigzag of the same complexity.
// Compact labyrinth quality measures the envelope of the already validated
// duct and the largest rectangular remainder outside that
// envelope. Both are cheap O(legs) estimates; no further search or new fit
// constraint, and no penalty for legitimate simple straight/L routes.
export function compactResidualQuality(boxes,room,diam,length){
 if(!boxes?.length||!pos(room?.w)||!pos(room?.h))return null;
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
 for(const b of boxes){x0=Math.min(x0,b.x0);x1=Math.max(x1,b.x1);y0=Math.min(y0,b.y0);y1=Math.max(y1,b.y1);}
 const bboxArea=(x1-x0)*(y1-y0),area=Math.max(eps,diam*length),density=Math.min(1,area/Math.max(eps,bboxArea));
 const lx=Math.max(0,x0-room.x),rx=Math.max(0,room.x+room.w-x1),ty=Math.max(0,y0-room.y),by=Math.max(0,room.y+room.h-y1);
 const largest=Math.max(lx*room.h,rx*room.h,ty*room.w,by*room.w),remaining=Math.max(eps,room.w*room.h-area),rectangle=Math.min(1,largest/remaining);
 return {density,rectangle,penalty:.58*(1-density)+.42*(1-rectangle)};
}
// Extra distance from the projected cone/motor and its clearance envelope.
// This is deliberately a small nonnegative score among valid candidates;
// all existing collision, forward-clearance and length checks run first.
export function driverDistanceCost(openings,body,obstacles){
 const drivers=obstacles.filter(o=>o.driverRegion&&pos(o.driverDiameter));
 if(!drivers.length)return 0;
 const near=parts=>parts.length?Math.max(0,...parts.flatMap(p=>drivers.map(d=>{const ratio=footprintDistance(p,d)/(d.driverDiameter/2);return 1/(1+ratio*ratio);}))):0;
 return .04*near(openings)+.018*near(body);
}
const mouthPlane=(p,d,r)=>d[0]!==0?rect(p[0],p[0],p[1]-r,p[1]+r):rect(p[0]-r,p[0]+r,p[1],p[1]);
// The soft preference is dimensionless. A true validated shared wall is
// ideal; a very narrow, nonzero parallel air sliver costs more, and ample
// separation gradually stops costing anything. Both rail lengths count.
// This never moves a validated route or changes a required clearance.
export function wallSliverCost(gap,diam){
 if(!pos(diam)||!Number.isFinite(gap))return 0;
 const x=Math.max(0,gap)/diam;
 return x/(x+.015)/(1+(x/.30)**2);
}
export function parallelWallGapCost(points,room,diam){
 if(!pos(diam))return 0;
 const r=diam/2,total=runLength(points);if(total<=eps)return 0;
 let score=0;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],horizontal=a[1]===b[1],length=Math.abs(b[0]-a[0])+Math.abs(b[1]-a[1]);
  const gaps=horizontal?[a[1]-room.y-r,room.y+room.h-a[1]-r]:[a[0]-room.x-r,room.x+room.w-a[0]-r];
  // Both parallel sides, never the facing open mouth. A floating route
  // with adequate air on both sides is preferable to a long thin sliver.
  score+=length*(wallSliverCost(gaps[0],diam)+wallSliverCost(gaps[1],diam));
 }
 return .30*score/total;
}
export function forwardClearanceCost(clearance,required){
 if(!pos(required)||!Number.isFinite(clearance))return 0;
 const spare=Math.max(0,clearance/required-1);
 return .42/(1+4*spare*spare);
}
const continuityWallCost=(preferred,center,diam)=>.45*(1-Math.exp(-Math.abs(center-preferred)/diam));
const labyrinthContact=p=>p.sharedWallQuality?.selfFraction!==undefined?Math.min(1,4*p.sharedWallQuality.selfFraction):(p.parallelContact??0);
const pathRank=p=>p.bends+(p.smoothClearance
 ? (p.compactQuality?.penalty!==undefined?.85*p.compactQuality.penalty+(p.preferLabyrinthPorts===false?0:.12*(1-labyrinthContact(p))):p.bends>=2&&p.preferLabyrinthPorts!==false?.35*(1-labyrinthContact(p)):0)+(p.wallGapCost??0)+forwardClearanceCost(p.mouthClearance,p.minimumMouthClearance)
 : (p.compactQuality?.penalty!==undefined ? .85*p.compactQuality.penalty+.1*(1-(p.contact??0))+.015*Math.min(5,p.perimeter??0)+.12*(1-(p.parallelContact??0)):.3*(1-(p.contact??0))+.04*Math.min(5,p.perimeter??0)+(p.bends>=2?.35*(1-(p.parallelContact??0)):0))+.14*Math.max(0,2-(p.mouthClearanceRatio??2))+.28*Math.max(0,1-((p.mouthClearance??Infinity)-(p.minimumMouthClearance??0))/Math.max(1,(p.minimumMouthClearance??1))))
 +(p.wallDrift??0)+(p.airRegions?.pocketPenalty??0)+(p.driverDistanceCost??0)+(p.sharedWallQuality?.fraction!==undefined?.32*(1-(p.preferLabyrinthPorts===false?(p.sharedWallQuality.generalFraction??p.sharedWallQuality.fraction):p.sharedWallQuality.fraction)):0);

function parallelContact(points,r){
 const steps=points.slice(1).map((b,i)=>({a:points[i],b}));
 let total=0;
 for(let i=0;i<steps.length;i++)for(let j=i+2;j<steps.length;j++){
  const a=steps[i],b=steps[j],horizontal=a.a[1]===a.b[1];
  if(horizontal!==(b.a[1]===b.b[1]))continue;
  const axis=horizontal?0:1,t=1-axis;
  if(Math.sign(a.b[axis]-a.a[axis])===Math.sign(b.b[axis]-b.a[axis])||Math.abs(Math.abs(a.a[t]-b.a[t])-2*r)>1e-6)continue;
  total+=Math.max(0,Math.min(Math.max(a.a[axis],a.b[axis]),Math.max(b.a[axis],b.b[axis]))-Math.max(Math.min(a.a[axis],a.b[axis]),Math.min(b.a[axis],b.b[axis])));
 }
 return Math.min(1,total*2/Math.max(eps,runLength(points)));
}
function routeSteps(points=[]){const out=[];for(let i=1;i<points.length;i++){
  const dx=points[i][0]-points[i-1][0],dy=points[i][1]-points[i-1][1],dir=[Math.sign(dx),Math.sign(dy)],len=Math.abs(dx)+Math.abs(dy);
  if(len<=eps)continue;if(out.length&&out.at(-1).dir[0]===dir[0]&&out.at(-1).dir[1]===dir[1])out.at(-1).len+=len;else out.push({dir,len});}return out;}
const routeSignature=p=>routeSteps(p?.points).map(s=>s.dir.join(',')).join(';');
function stableRank(route,hint){if(!hint?.points)return pathRank(route);
 const newStart=route.points?.[0],oldStart=hint.points[0],bodyMoved=newStart&&oldStart?Math.hypot(newStart[0]-oldStart[0],newStart[1]-oldStart[1]):0;
 const holdBody=hint.keepBody&&bodyMoved>eps?2+Math.min(2,bodyMoved/Math.max(1,hint.diam??1)):0;
 // Route continuity is a preference, not a permanent lock: a genuinely
 // simpler arrangement may win, but tiny clearance/contact differences
 // do not flip the selected wall or bend direction.
 if(routeSignature(route)!==routeSignature(hint))return pathRank(route)+(hint.keepBody?4:(route.bends<hint.bends?.45:1.05))+holdBody;
 const old=routeSteps(hint.points),now=routeSteps(route.points),a=runLength(hint.points),b=runLength(route.points);
 return pathRank(route)+holdBody+old.reduce((n,s,i)=>n+Math.abs(s.len/a-now[i].len/b),0)*.2;}
function smallChange(input,prior){if(!prior)return false;const old=new Map([...prior.chambers.map(c=>[c.part.id,c.part]),...prior.mounts.filter(m=>m.portPart).map(m=>[m.portPart.id,m.portPart])]);return input.parts.every(p=>{const q=old.get(p.id);return q&&['volume','area','depth'].every(k=>!pos(p[k])||!pos(q[k])||Math.abs(p[k]/q[k]-1)<=.12);});}
// Close perimeter-adjacent lanes onto the actual shared cabinet wall.
// Keep non-perimeter lanes unchanged; never move a chosen route after its
// length, bore and clearance have been validated.
const laneCenters=(lo,hi,r,preferred)=>{
  const a=lo+r,b=hi-r,span=b-a;if(span<0)return [];
  const snap=c=>c-a<r*.25?a:b-c<r*.25?b:c;
  return [...new Set([Math.min(b,Math.max(a,preferred)),...([0,1,.18,.82,.35,.65,.5].map(t=>a+t*span))].map(snap))];
};
// A cone-side air corridor and a motor outlet corridor of half the frame
// diameter; actual excursion may require more. The mounting flange and its
// baffle are the necessary boundary at the diaphragm plane, not obstacles.
const driverClearance=(d,xmax=0)=>({front:Math.max(d/2,xmax),rear:d/2});
const towardWall=(p,d,room)=>d[0]>0?room.x+room.w-p[0]:d[0]<0?p[0]-room.x:d[1]>0?room.y+room.h-p[1]:p[1]-room.y;
// Actual directional forward air room from the inside mouth plane. The
// illustrative routing constraint uses a configurable multiple of equivalent bore,
// not an acoustic end-correction prescription. A side wall beside the duct
// is fine; the facing wall or a solid obstruction ahead is not.
export function forwardMouthClearance(p,d,r,room,blocked=[]){
  let limit=towardWall(p,d,room);const horizontal=d[0]!==0,sign=horizontal?d[0]:d[1],axis=horizontal?0:1,other=1-axis;
  for(const o of blocked){if(o.airOnly)continue;const lo=horizontal?o.y0:o.x0,hi=horizontal?o.y1:o.x1;
    if(hi<=p[other]-r+eps||lo>=p[other]+r-eps)continue;
    const near=horizontal?o.x0:o.y0,far=horizontal?o.x1:o.y1,a=(near-p[axis])*sign,b=(far-p[axis])*sign;
    if(Math.max(a,b)<=eps)continue;limit=Math.min(limit,Math.max(0,Math.min(a,b)));
  }
  return Math.max(0,limit);
}
export function pathCandidates(start,direction,length,r,room,blocked=[],hint=null,routing={}){
  const policy=normalizePortRouting(routing),mouthRoom=2*r*policy.mouthClearance,minimumRun=2*r*policy.bendRun;
  const all=[],seen=new Set();
  const make=(dirs,lengths)=>{
    if(lengths.some((l,i)=>l<(dirs.length===1?eps:(i===0||i===dirs.length-1?r:minimumRun))-eps))return;
    const points=[start];dirs.forEach((d,i)=>points.push(addPoint(points.at(-1),d,lengths[i])));
    const sig=points.map(p=>p.map(v=>Math.round(v*1e6)).join(",")).join(";");if(seen.has(sig))return;seen.add(sig);
    const boxes=points.slice(1).map((b,i)=>segmentBox(points[i],b,r));
    for(const [x,y] of points.slice(1,-1))boxes.push(rect(x-r,x+r,y-r,y+r));
    // A mouth must not discharge directly against a wall or another body.
    const last=points.at(-1),terminal=dirs.at(-1),mouth=segmentBox(last,addPoint(last,terminal,mouthRoom),r);
    if(!boxes.every(b=>inside(b,room)&&blocked.every(o=>!collides(b,o))))return;
    // Air corridors can overlap one another: neither adds physical material.
    // The actual mouth plane and every solid rail are still excluded by the
    // full driver clearance region, as is a duct body by another mouth zone.
    if(!inside(mouth,room)||blocked.some(o=>!o.airOnly&&hits(mouth,o,.15)))return;
    if(boxes.slice(0,dirs.length).some((b,i)=>boxes.slice(i+2,dirs.length).some(c=>hits(b,c,0))))return;
    // The outlet mouth must not face back into an earlier parallel run.
    if(boxes.slice(0,Math.max(0,dirs.length-1)).filter((_,i)=>i<dirs.length-2).some(b=>hits(b,mouth,0)))return;
    const ahead=forwardMouthClearance(last,terminal,r,room,[...blocked,...boxes.slice(0,Math.max(0,dirs.length-2))]);
    if(ahead<mouthRoom-eps)return;
    const actual=runLength(points);if(Math.abs(actual-length)>1e-6)return;
    const compactQuality=routing?.compactQuality&&dirs.length>=3?compactResidualQuality(boxes,room,2*r,actual):null;
    // Other duct bodies may contribute to the projected partition, but
    // driver bounding rectangles and air-only clearances are not acoustic
    // material. Check connectedness only after exact route checks pass.
    const otherDucts=blocked.filter(o=>!o.airOnly&&o.minGap>0);
    const airRegions=projectedAirRegions(room,[...boxes,...otherDucts],2*r);
    if(airRegions.substantiveSplit){routing?.onDisconnected?.({room:room.part?.id,regions:airRegions.regions});return;}
    const driverCost=routing.preferDriverDistance?driverDistanceCost([mouthPlane(start,dirs[0],r),mouthPlane(last,terminal,r)],boxes,blocked):0;
    all.push({points,boxes,mouth,bends:dirs.length-1,length:actual,airRegions,...(routing.smoothClearance?{smoothClearance:true,wallGapCost:parallelWallGapCost(points,room,2*r),sharedWallQuality:sharedRouteWallQuality(points,r,room),preferLabyrinthPorts:routing.preferLabyrinthPorts!==false}:{}),...(driverCost?{driverDistanceCost:driverCost}:{}),...(compactQuality?{compactQuality}:{}),mouthClearance:ahead,mouthClearanceRatio:ahead/(2*r),perimeter:perimeterCost(points,room,r),contact:sharedContact(points,room,r),parallelContact:parallelContact(points,r),minimumMouthClearance:mouthRoom,minBendRun:minimumRun});
  };
  // Refit the previous direction sequence to the new exact centreline; it
  // still has to pass the same collision, clearance and room checks.
  const old=routeSteps(hint?.points);if(old.length&&old[0].dir[0]===direction[0]&&old[0].dir[1]===direction[1]){
    const prevLength=old.reduce((n,o)=>n+o.len,0),dirs=old.map(o=>o.dir);make(dirs,old.map(o=>length*o.len/prevLength));
    let p=start,remain=length;const lengths=[];for(let i=0;i<dirs.length-1;i++){const want=old[i].len/prevLength*length,edge=towardWall(p,dirs[i],room)-r,l=Math.abs(edge-want)<Math.max(r,old[i].len*.12)?edge:want;lengths.push(l);remain-=l;p=addPoint(p,dirs[i],l);}make(dirs,[...lengths,remain]);
  }
  make([direction],[length]);
  for(const turn of [cw,ccw]){
    const d2=turn(direction);
    const atWall=towardWall(start,direction,room)-r;
    for(const f of new Set([.25,.33,.4,.5,.6,.67,.75,atWall/length])){
      make([direction,d2],[length*f,length*(1-f)]);
      const mid=addPoint(start,direction,length*f),remain=length*(1-f),wall2=(towardWall(mid,d2,room)-r)/remain;
      for(const g of new Set([minimumRun/remain,2*r/remain,.25,.4,.5,.6,.75,wall2]))for(const d3 of [cw(d2),ccw(d2)])make([direction,d2,d3],[length*f,remain*g,remain*(1-g)]);
    }
  }
  // A conventional alternating labyrinth is considered before a floating
  // U/zigzag is chosen. At default bend spacing, adjacent parallel runs
  // are exactly one bore apart and share one real partition. Hard overlap,
  // the outlet corridor, driver and other port clearances are still checked.
  // No arbitrary extra turns when a straight or simple L is available.
  if(!all.some(p=>p.bends<=1)&&length>minimumRun)for(const turn of [cw,ccw])for(const pitch of new Set([minimumRun,Math.max(minimumRun,2*r+.4)])){
    const side=turn(direction);
    // Find the next clear turn along this lane, including the nearest
    // obstacle rather than forcing a turn at a wall behind an obstacle.
    const travel=(p,d)=>{
      let max=towardWall(p,d,room)-r;
      const axis=d[0]===0?1:0,t=1-axis,sign=d[axis];
      for(const o of blocked){
        const gap=Math.max(.15,o.minGap??0),low=axis===0?o.y0:o.x0,high=axis===0?o.y1:o.x1;
        if(high+gap<=p[t]-r+eps||low-gap>=p[t]+r-eps)continue;
        const lo=axis===0?o.x0:o.y0,hi=axis===0?o.x1:o.y1;
        const near=(sign>0?lo-p[axis]:p[axis]-hi)-gap-r;
        const far=sign>0?hi-p[axis]:p[axis]-lo;
        if(far<=eps)continue;max=Math.min(max,near);
      }
      return max;
    };
    for(const firstFactor of [1,.8]){
      let dirs=[],lengths=[],p=start,rem=length,d=direction;
      for(let run=0;run<7;run++){
        const wall=travel(p,d),max=run===0?wall*firstFactor:wall;
        // Try the actual remaining exact length at every reachable run,
        // whether before a wall/obstacle or after several folds.
        if(rem<=max+r+eps){make([...dirs,d],[...lengths,rem]);}
        if(max<(run===0?r:minimumRun)-eps||rem<=max+pitch+r-eps)break;
        dirs.push(d);lengths.push(max);p=addPoint(p,d,max);rem-=max;
        if(towardWall(p,side,room)<pitch+r-eps)break;
        dirs.push(side);lengths.push(pitch);p=addPoint(p,side,pitch);rem-=pitch;
        d=[-d[0],-d[1]];
      }
    }
  }
  return all.sort((a,b)=>stableRank(a,hint)-stableRank(b,hint));
}

// Whole exterior ports are straight only. Keep the requested area and
// complete physical length, prefer a corner of the wall, and independently
// validate the chamber-side inlet and unobstructed exterior outlet.
export function externalPortRoute({axis,at,lo,hi,sign,diam,length,source,blocked=[],sourceBlocked=[],routing={},hint=null,memo=null}){
 const policy=normalizePortRouting(routing),r=diam/2,minimum=diam*policy.mouthClearance,span=hi-lo;
 if(length<=eps||span<diam-eps||source?.part?.sectionWidth&&source.part.sectionWidth<diam-eps)return null;
 const dir=axis==="x"?[-sign,0]:[0,-sign],insideDir=[-dir[0],-dir[1]],near=lo+r,far=hi-r;
 const sameWall=hint?.external&&hint.axis===axis&&hint.sign===sign;
 const preferred=sameWall?Math.max(near,Math.min(far,hint.externalCenter??hint.center??(lo+hi)/2)):(lo+hi)/2;
 const centers=[...new Set([near,far,...laneCenters(lo,hi,r,preferred)])];
 const outerLength=length+minimum+diam;
 const room=axis==="x"?{x:sign>0?at-outerLength:at,y:lo,w:outerLength,h:span}:{x:lo,y:sign>0?at-outerLength:at,w:span,h:outerLength};
 // Retain the full outside obstacles incl. clearance margin; do not clip
 // away a near-boundary object that still violates Euclidean separation.
 const actualBlocked=blocked;
 const clearCenters=centers.filter(center=>{
  const start=axis==="x"?[at,center]:[center,at],clear=segmentBox(start,addPoint(start,insideDir,minimum),r);
  return inside(clear,source)&&!sourceBlocked.some(b=>!b.airOnly&&hits(clear,b,.15)||b.minGap>0&&collides(aperturePlane(axis,at,center,r),b))&&forwardMouthClearance(start,insideDir,r,source,sourceBlocked)>=minimum-eps;
 });
 if(!clearCenters.length)return null;
 const memoKey=memo&&JSON.stringify([axis,at,lo,hi,sign,diam,length,policy,clearCenters,actualBlocked,sameWall?preferred:null,!!routing.smoothClearance,...(routing.smoothClearance?[source,sourceBlocked]:[]),...(routing.preferDriverDistance?[sourceBlocked.filter(b=>b.driverRegion)]:[])]);
 const withCurrentMouth=q=>{
  if(!q)return null;
  const start=axis==="x"?[at,q.center]:[q.center,at],insideClear=forwardMouthClearance(start,insideDir,r,source,sourceBlocked),mouthClearance=Math.min(q.outsideMouthClearance,insideClear);
  return {...q,mouthClearance,mouthClearanceRatio:mouthClearance/diam,mouthClearanceFrom:insideClear,mouthClearanceTo:q.outsideMouthClearance};
 };
 if(memoKey&&memo.has(memoKey))return withCurrentMouth(memo.get(memoKey));
 let best=null;
 for(const center of clearCenters){
   const start=axis==="x"?[at,center]:[center,at],end=addPoint(start,dir,length),points=[start,end],body=segmentBox(start,end,r),mouth=segmentBox(end,addPoint(end,dir,minimum),r);
   if(!inside(body,room)||!inside(mouth,room)||actualBlocked.some(b=>collides(body,b)||!b.airOnly&&hits(mouth,b,.15)))continue;
   const outsideMouthClearance=forwardMouthClearance(end,dir,r,room,actualBlocked);if(outsideMouthClearance<minimum-eps)continue;
   const clear=segmentBox(start,addPoint(start,insideDir,minimum),r),cornerDistance=Math.min(Math.abs(center-near),Math.abs(center-far));
   const driverCost=routing.preferDriverDistance?driverDistanceCost([mouthPlane(start,insideDir,r)],[],sourceBlocked):0;
   const sourceClear=forwardMouthClearance(start,insideDir,r,source,sourceBlocked),rel=cornerDistance/diam;
   const score=(routing.smoothClearance?length/diam+.25*rel/(1+rel)+forwardClearanceCost(Math.min(sourceClear,outsideMouthClearance),minimum):length/Math.max(diam,1)+Math.min(1.5,cornerDistance/Math.max(diam,1)))+(hint?.external&&!sameWall?.6:0)+(sameWall?.1*Math.abs(center-preferred)/(routing.smoothClearance?diam:Math.max(diam,1)):0)+driverCost;
   const q={points,boxes:[body],mouth,bends:0,length,perimeter:perimeterCost(points,room,r),contact:sharedContact(points,room,r),parallelContact:0,minimumMouthClearance:minimum,minBendRun:diam*policy.bendRun,axis,at,center,sign,back:0,forward:length,clear,external:true,externalExtent:length,outsideMouthClearance,score,...(routing.smoothClearance?{smoothClearance:true,wallGapCost:0}:{}),...(driverCost?{driverDistanceCost:driverCost}:{})};
   if(!best||q.score<best.score-eps)best=q;
 }
 if(memoKey)memo.set(memoKey,best);return withCurrentMouth(best);
}
// A horizontal exit is a hard visual preference, not a soft score: only
// consider upward/downward straight pipes if neither side is physically clear.
export const betterExternalRoute=(candidate,best)=>!!candidate&&(!best||(candidate.axis==="x"&&best.axis!=="x")||(candidate.axis===best.axis&&candidate.score<best.score));
// Rectangular projected case: each cavity keeps modeled volume and depth.
// Width out of the drawing plane may vary; no unused width counts as air.
const MULTI_TWO=new Set(["bp4","bp6s","bp6p","bpa","dbr","abc"]),MULTI_THREE=new Set(["bp8s","bp8p","bpb","bpc"]);
function projectedRectCandidates(input,chambers,driverDiameter,largestPort){
 const a=chambers.find(c=>c.id==="chamber1"),b=chambers.find(c=>c.id==="chamber2"),c=chambers.find(c=>c.id==="chamber3");if(!a||!b||![a,b,...(c?[c]:[])].every(p=>pos(p.depth)&&pos(p.volume)))return [];
 const area=p=>p.volume*1000/p.depth,prior=input.previousLayout,old=id=>prior?.chambers?.find(q=>q.part.id===id),out=[];
 const add=(heights,rotate)=>{const parts=input.parts.map(p=>heights[p.id]?{...p,sectionHeight:heights[p.id],sectionWidth:area(p)/heights[p.id]}:p),sizes=parts.filter(p=>heights[p.id]);if(!sizes.every(p=>pos(p.sectionWidth)&&pos(p.sectionHeight)))return;out.push({parts,rotate,assumedWidth:Math.max(...sizes.map(p=>p.sectionWidth)),rectangularShared:true});};
 if(MULTI_TWO.has(input.id)&&!c){const mid=Math.sqrt((area(a)+area(b))/2),min=driverDiameter+largestPort+.4;for(const h of new Set([...(prior?.rectangularShared&&old(a.id)?[old(a.id).h]:[]),mid,mid*.8,mid*1.25,min,driverDiameter,Math.max(mid,min)*1.2]))if(pos(h))add({[a.id]:h,[b.id]:h},{[a.id]:false,[b.id]:false});
   if(input.compactCabinet){
     // A whole chamber can be rotated, never stretched. Its entered Lc
     // becomes the common outer height; the other section uses that
     // height with its exact area/volume. This often aligns an otherwise
     // T-shaped cabinet while still allowing measured duct searches.
     for(const [rotated,straight] of [[a,b],[b,a]]){
       const h=rotated.depth,side=Math.sqrt(area(rotated));
       for(const w of new Set([side,side*.8,side*1.25,area(rotated)/Math.max(driverDiameter,largestPort,1),min]))if(pos(w))add({[rotated.id]:w,[straight.id]:h},{[rotated.id]:true,[straight.id]:false});
     }
     if(Math.abs(a.depth-b.depth)<eps)for(const f of [.8,1,1.2])add({[a.id]:Math.sqrt(area(a))*f,[b.id]:Math.sqrt(area(b))*f},{[a.id]:true,[b.id]:true});
   }
 }
 else if(MULTI_THREE.has(input.id)&&c){const orientation=(topRotated)=>{const fixed=topRotated?a:b,other=topRotated?b:a,sharedWidth=other.depth,fixedWidth=area(fixed)/sharedWidth,base=area(other)/fixedWidth,priorHeight=prior?.rectangularShared&&old(fixed.id)?.rotated===true&&old(other.id)?.rotated===false?old(other.id).h:null;
 for(const h of new Set([priorHeight,base,base*.82,base*1.22,Math.sqrt(area(other)),Math.max(largestPort,driverDiameter*.5),Math.max(base,largestPort)*1.4]))if(pos(h)){const topH=topRotated?a.depth:h,bottomH=topRotated?h:b.depth;add({[a.id]:topRotated?sharedWidth:topH,[b.id]:topRotated?bottomH:sharedWidth,[c.id]:topH+bottomH},{[a.id]:topRotated,[b.id]:!topRotated,[c.id]:false});}};
 if(prior?.rectangularShared&&old(a.id)?.rotated){orientation(true);orientation(false);}else{orientation(false);orientation(true);}
 for(const w of new Set([prior?.rectangularShared&&old(a.id)?.rotated&&old(b.id)?.rotated?old(a.id).w:null,Math.max(driverDiameter,Math.sqrt((area(a)+area(b))/2)),Math.max(driverDiameter,a.depth),Math.max(driverDiameter,b.depth)]))if(pos(w))add({[a.id]:w,[b.id]:w,[c.id]:a.depth+b.depth},{[a.id]:true,[b.id]:true,[c.id]:false});if(Math.abs(a.depth-b.depth)<eps){const h=Math.sqrt((area(a)+area(b))/2);add({[a.id]:h,[b.id]:h,[c.id]:2*h},{[a.id]:false,[b.id]:false,[c.id]:false});}}
 return out;
}
// Compact mode is an optional ranking preference, not a geometric rewrite.
// Compute actual uncovered area inside the projected cabinet envelope. All
// model chamber depths and volumes remain unchanged; empty area is never
// counted as acoustic air and no candidate gains credit by losing clearance.
function envelopeBoxes(layout){
 const cs=layout?.chambers??[];
 return [...cs.map(c=>rect(c.x,c.x+c.w,c.y,c.y+c.h)),...(layout?.mounts??[]).filter(m=>m.external&&m.routeFits).flatMap(m=>m.boxes??[])];
}
function envelopeBounds(boxes){return {l:Math.min(...boxes.map(b=>b.x0)),r:Math.max(...boxes.map(b=>b.x1)),t:Math.min(...boxes.map(b=>b.y0)),b:Math.max(...boxes.map(b=>b.y1))};}
function unionArea(boxes){
 const xs=[...new Set(boxes.flatMap(b=>[b.x0,b.x1]))].sort((a,b)=>a-b);let area=0;
 for(let i=1;i<xs.length;i++){
  const spans=boxes.filter(b=>b.x0<xs[i]&&b.x1>xs[i-1]).map(b=>[b.y0,b.y1]).sort((a,b)=>a[0]-b[0]);let covered=0,lo,hi;
  for(const [a,b] of spans){if(lo===undefined){lo=a;hi=b;}else if(a<=hi)hi=Math.max(hi,b);else{covered+=hi-lo;lo=a;hi=b;}}
  if(lo!==undefined)covered+=hi-lo;area+=(xs[i]-xs[i-1])*covered;
 }
 return area;
}
export function cabinetEnvelopeWaste(layout){
 const boxes=envelopeBoxes(layout);if(boxes.length<2)return 0;
 const {l,r,t,b}=envelopeBounds(boxes),envelope=(r-l)*(b-t);
 return envelope>eps?Math.max(0,1-unionArea(boxes)/envelope):0;
}
const externalCount=layout=>layout?.mounts?.filter(m=>m.type==="port"&&m.external&&m.routeFits).length??0;
const fullyFitted=l=>l&&!l.notes.length&&l.mounts.every(m=>m.apertureFits&&m.depthFits&&m.routeFits);
function reasonablePackage(candidate,baseline){
 const size=l=>{const {l:left,r,t,b}=envelopeBounds(envelopeBoxes(l));const w=r-left,h=b-t;return {area:w*h,major:Math.max(w,h),aspect:Math.max(w,h)/Math.max(eps,Math.min(w,h))};};
 const a=size(candidate),b=size(baseline);
 return a.area<=b.area*1.35+eps&&a.major<=b.major*1.25+eps&&a.aspect<=Math.max(3.5,b.aspect*1.25)+eps;
}
// Additional fit attempts are determined by geometry, not machine speed.
 // The existing baseline search is unchanged. A long, narrow duct or
 // multi-port route has a much larger bend/clearance search space, so limit
 // the OPTIONAL shape refinement accordingly; never truncate hard checks.
export function internalPreferenceBudget(input){
 const ducts=input.parts.filter(p=>p.kind==="port"&&pos(p.area)&&pos(p.depth));
 if(!ducts.length||ducts.length>2)return 0;
 const runs=ducts.map(p=>p.depth/diameter(p.area));
 const net=input.parts.filter(p=>p.kind==="chamber"&&pos(p.volume)).reduce((n,p)=>n+p.volume,0);
 const ductVolume=ducts.reduce((n,p)=>n+p.area*p.depth/1000,0);
 if(!pos(net)||ductVolume/net>.30)return 0;
 if(ducts.length===1)return runs[0]<=6?4:0;
 // Series coupling searches combinations of both routes. Only one
 // additional section is affordable for ordinary short paired ducts.
 return Math.max(...runs)<=3&&runs.reduce((n,r)=>n+r,0)<=5.5?1:0;
}
function spendInternalSearch(input){
 const budget=input.internalSearchBudget;
 if(!budget||budget.remaining<=0)return false;
 budget.remaining--;return true;
}
const compactRank=layout=>{
 const boxes=envelopeBoxes(layout),bounds=boxes.length?envelopeBounds(boxes):null;
 const aspect=bounds?Math.abs(Math.log(Math.max(eps,bounds.r-bounds.l)/Math.max(eps,bounds.b-bounds.t))):0;
 return 12*cabinetEnvelopeWaste(layout)+.12*layout.mounts.filter(m=>m.type==="port").reduce((sum,m)=>sum+(m.points?pathRank(m):0),0)+.08*aspect-.8*(layout.preferLabyrinthPorts===false?sharedCabinetWallQuality(layout).generalFraction:sharedCabinetWallQuality(layout).fraction);
};
// A lower P2 rail that is already flush to the adjacent chamber may
// expose a thin strip of its slightly taller gross host. This is physical
// geometry, not a stroke artifact. Align the host and companion projected
// edges by changing only the out-of-plane rectangular section assumption.
// Do not hide a real gap or move either chamber's acoustic parameters.
export function seriesP2BottomSliver(layout){
 const host=layout?.chambers?.find(c=>c.part.id==="chamber1"),other=layout?.chambers?.find(c=>c.part.id==="chamber2"),port=layout?.mounts?.find(m=>m.portPart?.id==="port2");
 if(!host||!other||host.rotated||other.rotated||!port?.routeFits||port.external||!port.points||!port.boxes?.length)return null;
 const bottom=Math.max(...port.boxes.map(b=>b.y1)),hostBottom=host.y+host.h,otherBottom=other.y+other.h;
 // Only the parallel rail adjacent to the joined lower cabinet wall;
 // never the forward clearance in front of an open duct mouth.
 const horizontal=port.points.slice(1).some((b,i)=>Math.abs(b[1]-port.points[i][1])<eps&&Math.abs(b[0]-port.points[i][0])>eps&&Math.abs(b[1]+port.diam/2-bottom)<eps);
 if(!horizontal||Math.abs(bottom-otherBottom)>1e-6*port.diam)return null;
 return Math.max(0,hostBottom-bottom);
}
function improveSeriesBottomSliver(input,layout){
 if(input.id!=="bp6s"||!input.compactCabinet||input.autoLayout||input.depthBounds||layout.offsetAssembly||!fullyFitted(layout))return layout;
 const gap=seriesP2BottomSliver(layout),host=layout.chambers.find(c=>c.part.id==="chamber1"),other=layout.chambers.find(c=>c.part.id==="chamber2");
 const oldP2=layout.mounts.find(m=>m.portPart?.id==="port2"),oldP1=layout.mounts.find(m=>m.portPart?.id==="port1");
 if(!host||!other||!oldP1?.external||!oldP2||!pos(gap)||gap/oldP2.diam>0.25||gap/oldP2.diam<1e-6||host.h<=other.h)return layout;
 // Align the complete projected cabinet top and bottom, not merely
 // the duct-side edge. Keep axial depths and net/gross cross-section area.
 const height=other.h,width=host.part.volume*1000/(host.part.depth*height);
 if(!pos(width)||width>1.15*(host.part.sectionWidth??host.part.diam))return layout;
 const parts=input.parts.map(p=>p.id==="chamber1"?{...host.part,sectionHeight:height,sectionWidth:width}:p.id==="chamber2"?{...other.part}:p);
 const candidate=layoutCandidate({...input,parts,previousLayout:layout},{rotate:{chamber1:false,chamber2:false},assumedWidth:Math.max(width,other.part.sectionWidth??0),rectangularShared:true,alignY:{chamber1:other.y,chamber2:other.y}});
 if(!fullyFitted(candidate))return layout;
 const p2=candidate.mounts.find(m=>m.portPart?.id==="port2"),p1=candidate.mounts.find(m=>m.portPart?.id==="port1"),next=seriesP2BottomSliver(candidate);
 if(next==null||next/oldP2.diam>1e-6||!p2||!p1?.external||p2.bends>oldP2.bends||p1.bends!==oldP1.bends||p1.axis!==oldP1.axis||p1.sign!==oldP1.sign)return layout;
 return {...candidate,seriesBottomSliverOptimized:true};
}
// Compact-only: extend the companion chamber's projected height alongside
// the outer duct envelope, preserving its exact native axial depth and
// cross-sectional area via the complementary out-of-plane width. Recheck
// every mount and port; an unrealizable shape is never installed.
function finishCompact(input,layout){
 if(!layout||!input.compactCabinet)return layout;
 let best=improveSeriesBottomSliver(input,layout);
 layout=best;
 const external=layout.mounts.find(m=>m.external&&m.routeFits&&m.from==="chamber1"&&m.axis==="y");
 const c1=layout.chambers.find(c=>c.part.id==="chamber1"),c2=layout.chambers.find(c=>c.part.id==="chamber2");
 if(external&&c1&&c2&&layout.chambers.length===2&&["bp4","bp6s","bp6p","bpa"].includes(input.id)&&!layout.offsetAssembly&&!input.autoLayout){
   const box=[rect(c1.x,c1.x+c1.w,c1.y,c1.y+c1.h),...external.boxes],{t,b}=envelopeBounds(box),height=b-t;
   if(height>eps&&Math.abs(c2.h-height)+Math.abs(c2.y-t)>1e-6){
     const parts=input.parts.map(p=>p.id==="chamber2"?{...p,sectionHeight:height,sectionWidth:(p.volume*1000/p.depth)/height}:p.id==="chamber1"?{...p,...(pos(c1.part.sectionHeight)?{sectionHeight:c1.part.sectionHeight}:{}),...(pos(c1.part.sectionWidth)?{sectionWidth:c1.part.sectionWidth}:{})}:p);
     const candidate=layoutCandidate({...input,parts,previousLayout:layout},{rotate:{chamber1:c1.rotated,chamber2:false},assumedWidth:layout.assumedWidth,alignY:{chamber1:c1.y,chamber2:t}});
     if(candidate&&candidate.notes.length<=layout.notes.length&&candidate.mounts.filter(m=>m.type==="port").every(m=>m.apertureFits&&m.depthFits&&m.routeFits)
       &&candidate.mounts.some(m=>m.external&&m.from==="chamber1")&&compactRank(candidate)<compactRank(best)-.03)best=candidate;
   }
 }
 return {...best,compactCabinet:true};
}
// Measure a side rail parallel to the terminal leg, never its open mouth.
export function seriesP2RightRailGap(layout){
 const host=layout?.chambers?.find(c=>c.part.id==="chamber1"),port=layout?.mounts?.find(m=>m.portPart?.id==="port2");
 if(!host||host.rotated||!port?.routeFits||!port.points||port.points.length<3)return null;
 const a=port.points.at(-2),b=port.points.at(-1),r=port.diam/2;
 if(Math.abs(a[0]-b[0])>eps||Math.abs(a[1]-b[1])<eps||a[0]<host.x+host.w/2||a[0]-r<host.x-eps)return null;
 return Math.max(0,host.x+host.w-a[0]-r);
}
// Preview-only: when explicitly enabled, fit the host's axial silhouette to
// the parallel P2 rail and preserve net/gross volume by expanding its height.
// Never change a native record or any explicitly locked depth/ratio.
function improveSeriesP2Rail(input,layout){
 const gap=seriesP2RightRailGap(layout),host=layout.chambers.find(c=>c.part.id==="chamber1"),other=layout.chambers.find(c=>c.part.id==="chamber2");
 const oldP2=layout.mounts.find(m=>m.portPart?.id==="port2"),oldP1=layout.mounts.find(m=>m.portPart?.id==="port1");
 // A bounded preview-shape refinement, not a clearance constraint. Use the
 // same bore-relative scale regardless of cabinet or port size.
 if(!input.optimizeSeriesRail||input.previewDepthLocks?.includes("chamber1")||input.depthBounds||!input.autoLayout||!host||!other||!pos(gap)||!pos(oldP2?.diam)||gap/oldP2.diam<.025||gap>host.w*.4||layout.notes.length)return layout;
 const oldWidth=host.part.sectionWidth;
 if(!pos(oldWidth)||!pos(host.part.volume)||host.rotated||other.rotated||!oldP1||!oldP2)return layout;
 const target=host.w-gap;
 let best=layout,bestGap=gap;
 for(const depth of [target,target+.25*gap,target+.5*gap]){
  const height=host.part.volume*1000/(depth*oldWidth);
  if(!pos(depth)||!pos(height)||height>host.h*1.55||depth<host.w*.6)continue;
  const parts=input.parts.map(p=>p.id==="chamber1"?{...host.part,depth,sectionHeight:height,sectionWidth:oldWidth}:p.id==="chamber2"?{...other.part}:p);
  for(const y of [other.y+other.h-height,-height/2,other.y]){
   const candidate=layoutCandidate({...input,parts,previousLayout:null},{rotate:{chamber1:false,chamber2:false},assumedWidth:Math.max(oldWidth,other.part.sectionWidth??0),alignY:{chamber2:other.y,chamber1:y}});
   if(!candidate||candidate.notes.length||candidate.mounts.some(m=>!m.apertureFits||!m.routeFits||!m.depthFits))continue;
   const p2=candidate.mounts.find(m=>m.portPart?.id==="port2"),p1=candidate.mounts.find(m=>m.portPart?.id==="port1"),nextGap=seriesP2RightRailGap(candidate);
   if(nextGap==null||!p1||!p2||p2.bends>oldP2.bends||p1.bends>oldP1.bends||!!p1.external!==!!oldP1.external||p1.axis!==oldP1.axis)continue;
   if(nextGap>=bestGap-Math.max(.01*oldP2.diam,.1*gap))continue;
   best={...candidate,autoLayout:true,seriesRailOptimized:true};bestGap=nextGap;
   if(bestGap/oldP2.diam<1e-6)return best;
  }
 }
 return best;
}
const OFFSET_MODELS=new Set(['bp4','bp6s','bp6p']);
function offsetParts(input){
  const chambers=[1,2].map(i=>input.parts.find(p=>p.id==='chamber'+i));
  const offsets=[1,2].map(i=>Math.max(0,Number(input.acousticOffsets?.find(o=>o.key==='Lo'+i)?.offset)||0));
  return {chambers,offsets};
}
// A physically dimensioned shared partition candidate. The source position
// along each chamber's real axial length is exact; translating the two
// rectangular sections aligns both source planes at one shared driver.
function offsetAssemblyLayout(input){
  const {chambers,offsets}=offsetParts(input);if(!chambers.every(Boolean))return null;
  const d=pos(input.driverDimensions?.diameter)?input.driverDimensions.diameter:diameter(input.driverArea)*1.2;
  // A full circular frame in a rectangular side wall requires at least half
  // its diameter on both axial sides. No rotation can erase this limit.
  if(offsets.some(o=>o<d/2-eps))return null;
  if(input.id==="bp6s"&&!input.depthBounds){
    const motor=pos(input.driverDimensions?.depth)?input.driverDimensions.depth:d*.45;
    // Any side-mounted circular frame needs at least its diameter as
    // out-of-plane width and motor+rear clearance as in-plane height.
    // Even granting ALL possible duct displacement to C2 is an upper
    // bound, not a guessed smaller enclosure or relaxed constraint.
    const allDuctAir=input.parts.filter(p=>p.kind==="port"&&pos(p.area)&&pos(p.depth)).reduce((n,p)=>n+p.area*p.depth/1000,0);
    const rearAreaUpper=(chambers[1].volume+allDuctAir)*1000/chambers[1].depth;
    if(rearAreaUpper<d*(motor+d/2)-eps)return null;
  }
  const largest=Math.max(0,...input.parts.filter(p=>p.kind==='port').map(p=>p.diam||0));
  const square=Math.sqrt(chambers.reduce((a,p)=>a+p.volume*1000/p.depth,0)/chambers.length);
  const baseWidths=[d,d*1.12,d*1.3,d*1.6,d*2,Math.max(d,largest)];
  const widths=input.depthBounds?baseWidths:[Math.max(d,largest,square),Math.max(d,largest,square*.82),Math.max(d,largest,square*1.18),...baseWidths];
  const layouts=[];
  const attempt=(parts,width,auto=false)=>{
    const cs=parts.filter(p=>/^chamber[12]$/.test(p.id));
    if(cs.length!==2||cs.some((c,i)=>c.depth-offsets[i]<d/2-eps||c.depth<offsets[i]))return null;
    const prior=input.previousLayout?.offsetAssembly?input.previousLayout.chambers.map(c=>c.offsetFirstEnd==='low'):null;
    const orientations=[...(prior?[prior]:[]),[false,true],[false,false],[true,true],[true,false]],seen=new Set();let best=null,bestScore=Infinity;
    for(const firstLow of orientations){if(seen.has(firstLow.join(',')))continue;seen.add(firstLow.join(','));
      for(const portBias of [0,.2,.5,.8,1]){
        const candidate=layoutCandidate({...input,parts},{assumedWidth:width,offsetAssembly:{offsets,firstLow,portBias}});
        if(!candidate)continue;
        const m=candidate.mounts.find(m=>m.type==='driver');if(!m||Math.abs(m.center)>1e-6||!m.apertureFits||!m.routeFits||!m.depthFits)continue;
        if(candidate.mounts.filter(m=>m.type==='port').length!==parts.filter(p=>p.kind==='port'&&pos(p.area)).length)continue;
        if(candidate.notes.length||candidate.mounts.some(m=>!m.apertureFits||!m.depthFits||!m.routeFits))continue;
        candidate.offsetAssembly=true;candidate.autoLayout=auto;candidate.rectangularShared=false;candidate.compactCabinet=!!input.compactCabinet;
        const score=candidate.mounts.filter(m=>m.type==='port').reduce((sum,m)=>sum+(m.points?pathRank(m):0),0)+(prior&&firstLow.some((v,i)=>v!==prior[i])?.04:0)+(input.compactCabinet?compactRank(candidate):0);
        if(score<bestScore){best=candidate;bestScore=score;}
      }
    }
    return best;
  };
  if(input.preserveChamberShape){
    const parts=input.parts.map(p=>{
      if(!chambers.includes(p))return p;
      const height=p.sectionHeight??p.diam;
      return {...p,sectionHeight:height,sectionWidth:p.volume*1000/(p.depth*height)};
    });
    return attempt(parts,Math.max(...parts.filter(p=>/^chamber[12]$/.test(p.id)).map(p=>p.sectionWidth)));
  }
  for(const width of new Set([...(input.previousLayout?.offsetAssembly&&pos(input.previousLayout.assumedWidth)?[input.previousLayout.assumedWidth]:[]),...widths])){
    if(input.autoLayout&&input.depthBounds){
      const h0=Math.max(d+largest+.4,largest*2+.4);
      for(const f of [1,1.15,1.35,1.6,2]){
        const height=h0*f,parts=input.parts.map(p=>chambers.includes(p)?{...p,enteredDepth:p.depth,depth:p.volume*1000/(width*height),sectionWidth:width,sectionHeight:height}:p);
        if(parts.some(p=>input.depthBounds[p.id]&&(p.depth<input.depthBounds[p.id].min-eps||p.depth>input.depthBounds[p.id].max+eps)))continue;
        const fit=attempt(parts,width,true);if(fit)return fit;
      }
    }else{
      const parts=input.parts.map(p=>chambers.includes(p)?{...p,sectionWidth:width,sectionHeight:p.volume*1000/p.depth/width}:p);
      const fit=attempt(parts,width);if(fit)return fit;
    }
  }
  return null;
}
function connectedZeroPortFallback(input,layout){
 if(!layout||layout.mounts.some(m=>m.external&&m.routeFits)||input.id!=='bp6s'||input.autoLayout||input.depthBounds||input.acousticOffsets?.some(o=>Number(o.offset)>0)||!layout.mounts.some(m=>m.type==='port'&&(!m.routeFits||!m.apertureFits||!m.depthFits)))return layout;
 const {chambers,offsets}=offsetParts(input);if(!chambers.every(Boolean))return layout;
 return {...layout,offsetProjection:{id:input.id,chambers,offsets,parts:input.parts,driverArea:input.driverArea,driverDimensions:input.driverDimensions??{},routing:input.routing,externalPorts:layout.mounts.filter(m=>m.portPart&&m.to==="air"&&(m.external||!m.routeFits)).map(m=>m.portPart.id),compactCabinet:!!input.compactCabinet,zeroSource:true},notes:[...(layout.notes.some(n=>/split the displayed air region|divide the displayed air/i.test(n))?['No connected 2D chamber route; projected duct footprints divide the displayed air region.']:[]),'Port clearance: no full-size 2D duct routing found with unobstructed forward mouth clearance.']};
}
// Account for the actual placed duct air before committing a size model.
// Search using gross volume, never overwrite native net Vc. All centreline
// routes, lengths and clearance checks are the same search as before.
export function directSizeLayout(input){return perfTime("routing",()=>directSizeLayoutImpl(input.preferInternalPorts&&(input.compactCabinet||input.compactRouting)&&!input.depthBounds&&!input.preserveChamberShape?{...input,internalSearchBudget:{remaining:internalPreferenceBudget(input)}}:{...input,preferInternalPorts:false}));}
function directSizeLayoutImpl(input){
  const native=new Map(input.parts.filter(p=>(p.kind==='chamber'||p.id==='rearchamber'||/^chamber\d+$/.test(p.id))&&pos(p.volume)&&pos(p.depth)).map(p=>[p.id,p.volume]));
  if(!native.size||!input.parts.some(p=>p.kind==='port'&&pos(p.area)&&pos(p.depth)))return searchDirectSizeLayout(input);
  const previousGross=input.previousLayout?{...input.previousLayout,chambers:input.previousLayout.chambers.map(c=>({...c,part:{...c.part,volume:c.part.grossVolume??c.part.volume}}))}:null;
  const grossInput=(map,prior)=>({...input,parts:input.parts.map(p=>{
    if(!native.has(p.id))return p;
    const volume=native.get(p.id)+(map[p.id]??0);
    // The Free side-view retains the native equivalent section height and
    // depth. Internal duct displacement expands only the third dimension.
    const section=input.preserveChamberShape&&pos(p.diam)?{sectionHeight:p.diam,sectionWidth:volume*1000/(p.depth*p.diam)}:{};
    return {...p,volume,diam:diameter(volume*1000/p.depth),...section};
  }),previousLayout:prior,reportFitFailure:undefined});
  const decorate=(layout,accounting,correctWidth=false)=>{
    if(!layout||layout.offsetProjection)return layout;
    const chambers=layout.chambers.map(c=>{
      const net=native.get(c.part.id),displacement=accounting.volumes[c.part.id]??0,gross=net+displacement;
      const height=c.rotated?c.w:c.h,existingWidth=c.part.sectionWidth??(c.part.diam);
      const sectionWidth=correctWidth?gross*1000/(c.part.depth*height):existingWidth;
      return {...c,part:{...c.part,volume:net,grossVolume:gross,portDisplacement:displacement,...(correctWidth?{sectionWidth,sectionHeight:height}:{} )}};
    });
    return {...layout,chambers,portDisplacement:accounting.ports,grossVolumeAccounted:true,grossWidthCorrected:correctWidth,...(correctWidth?{assumedWidth:Math.max(...chambers.map(c=>c.part.sectionWidth))}:{})};
  };
  let estimate=Object.fromEntries([...native].map(([id])=>[id,input.previousLayout?.chambers?.find(c=>c.part.id===id)?.part.portDisplacement??0])),prior=previousGross,last=null,lastDiagnostic=null;
  const physicallyUsable=l=>l&&!l.offsetProjection&&l.mounts.every(m=>m.type!=='port'||m.routeFits&&m.apertureFits&&m.depthFits);
  const nativeAuto=!!input.depthBounds,commonSection=input.autoLayout&&input.id==='bp6s'&&!input.acousticOffsets?.some(o=>Number(o.offset)>0);
  const grossSeed=i=>{const p1=input.parts.find(p=>p.id==='port1'),p2=input.parts.find(p=>p.id==='port2');if(!p1||!p2)return null;const v1=p1.area*p1.depth/1000,v2=p2.area*p2.depth/1000;return i===0?{chamber1:v1*.5+v2*.85,chamber2:v2*.15}:{chamber1:v1+v2*.65,chamber2:v2*.35};};
  const requiredCrossWidth=(l,c)=>Math.max(0,...l.mounts.filter(m=>m.apertureFits&&m.routeFits&&(m.from===c.part.id||m.to===c.part.id)).map(m=>m.diam));
  // Three re-routes is bounded; reuse current placement while gross section
  // adjusts. In manually entered depth modes a precise final out-of-plane
  // width correction is exact and cannot change 2D acoustic connectivity.
  for(let iteration=0;iteration<(nativeAuto||commonSection?5:3);iteration++){
    let diagnostic;
    const candidate=searchDirectSizeLayout({...grossInput(estimate,prior),reportFitFailure:d=>diagnostic=d});
    if(!candidate){
      lastDiagnostic=diagnostic??lastDiagnostic;
      // A seed with real possible internal duct volume may create a fit
      // that was impossible in the bare net chamber, especially Auto Depth.
      if(nativeAuto&&input.id==='bp6s'&&!last&&(iteration===0&&!Object.values(estimate).some(v=>v>eps)||iteration===1)){
        const p1=input.parts.find(p=>p.id==='port1'),p2=input.parts.find(p=>p.id==='port2');
        const v1=p1.area*p1.depth/1000,v2=p2.area*p2.depth/1000;
        estimate=iteration===0?{chamber1:v1+v2*.5,chamber2:v2*.5}:{chamber1:v1,chamber2:v2};prior=null;continue;
      }
      break;
    }
    if(candidate.offsetProjection){if(!last){
      // An unfitted schematic represents the current native record, not
      // a previous/guessed gross volume for a route that was not installed.
      const restore=p=>({...p,volume:native.get(p.id)??p.volume});
      return {...candidate,chambers:candidate.chambers.map(c=>({...c,part:restore(c.part)})),offsetProjection:{...candidate.offsetProjection,chambers:candidate.offsetProjection.chambers.map(restore),parts:input.parts}};
    }break;}
    const actual=chamberPortDisplacement(candidate),maxError=Math.max(0,...Object.keys(estimate).map(id=>Math.abs((actual.volumes[id]??0)-estimate[id])));
    // A rejected long inter-chamber duct contributes zero *placed* air,
    // but may become feasible in the larger gross envelope it requires.
    // Explore at most two physically plausible seed allocations; never
    // install the guessed volumes, only a checked real route's actual air.
    const driverMount=candidate.mounts.find(m=>m.type==='driver');
    if(input.id==='bp6s'&&!nativeAuto&&!physicallyUsable(candidate)&&iteration<2&&(commonSection||driverMount?.apertureFits&&driverMount?.depthFits&&driverMount?.routeFits)){
      const seed=grossSeed(iteration);if(seed){if(!last)last={candidate,actual,estimate};estimate=seed;prior=null;continue;}
    }
    const correctedWidths=candidate.chambers.map(c=>{const height=c.rotated?c.w:c.h;return (native.get(c.part.id)+(actual.volumes[c.part.id]??0))*1000/(c.part.depth*height);});
    // Out-of-plane width is independent of checked in-plane paths. The
    // corrected rectangle must still admit every complete circular
    // opening/driver, never reduce a chamber below its largest aperture.
    const widthClear=candidate.chambers.every((c,i)=>{
      return correctedWidths[i]>=requiredCrossWidth(candidate,c)-1e-6;
    });
    if(maxError<1e-7)return decorate(candidate,actual,false);
    const complex=candidate.mounts.some(m=>m.type==='port'&&m.routeFits&&(m.bends??0)>=3);
    const smallGrossChange=previousGross&&maxError/Math.max(1,...native.values())<.025;
    // Preserve a verified complicated labyrinth rather than doing a second
    // expensive search solely to enlarge the physical box. Its exact gross
    // width remains visible in the shared-scale end view. The same small
    // adjustment avoids jumps during consecutive edits to a valid route.
    if(!nativeAuto&&(iteration>0||!commonSection&&(complex||smallGrossChange))&&widthClear&&physicallyUsable(candidate)&&(!commonSection||!candidate.notes.length))return decorate(candidate,actual,true);
    if(!last||physicallyUsable(candidate))last={candidate,actual,estimate};
    if(iteration===0&&!physicallyUsable(candidate)&&!Object.values(actual.volumes).some(v=>v>eps))return decorate(candidate,actual,false);
    prior=candidate;estimate=actual.volumes;
  }
  if(nativeAuto){input.reportFitFailure?.(lastDiagnostic??{reason:'Port displacement and cabinet fit',detail:'No converged clear shared cabinet found after adding the internal port air volume.'});return null;}
  if(last){
    // Retain the natural physical chamber and render only known placement.
    // A final accurate out-of-plane gross dimension is possible whenever it
    // does not reduce the actual tested width. Otherwise mark this preview
    // as non-fitting instead of silently losing acoustic net volume.
    const {candidate,actual}=last;
    const widthsOK=candidate.chambers.every(c=>{const h=c.rotated?c.w:c.h,w=(native.get(c.part.id)+(actual.volumes[c.part.id]??0))*1000/(c.part.depth*h);return w>=requiredCrossWidth(candidate,c)-1e-6;});
    if(widthsOK)return decorate(candidate,actual,true);
    const result=decorate(candidate,actual,true);result.notes=[...result.notes,'Port displacement: no converged clear gross-volume arrangement.'];result.grossVolumeAccounted=false;return result;
  }
  const fallback=searchDirectSizeLayout({...input,previousLayout:null});return fallback;
}
function searchDirectSizeLayout(input){
  input={...input,routing:normalizePortRouting(input.routing),externalMemo:input.externalMemo??new Map()};
  const nonzeroOffset=OFFSET_MODELS.has(input.id)&&!!input.acousticOffsets?.some(o=>Number(o.offset)>0);
  // A shared SIDE-wall source and a zero-offset END-wall source use
  // different orientation/route hints. Do not rank the previous route
  // across this topology transition just because the numeric parts match.
  if(input.previousLayout&&!!input.previousLayout.offsetAssembly!==nonzeroOffset)
    input={...input,previousLayout:null};
  if(nonzeroOffset){
    const fit=offsetAssemblyLayout(input);if(fit)return fit;
    if(input.depthBounds){
      const {offsets}=offsetParts(input),driverD=pos(input.driverDimensions?.diameter)?input.driverDimensions.diameter:diameter(input.driverArea)*1.2;
      const tight=offsets.some(o=>o<driverD/2-eps);
      input.reportFitFailure?.({reason:tight?'Driver offset clearance':'Driver and port routing at the entered offsets',detail:tight?'A driver offset leaves less than half the frame diameter before the axial end.':'No candidate shared baffle met all driver, port and mouth clearances at these offsets.'});
      return null; // explicitly opted-in Auto Depth may not install an invalid fit
    }
    const {chambers,offsets}=offsetParts(input);
    if(!chambers.every(Boolean))return null;
    // The connected projection renders independently of a physical cabinet
    // layout. A second exhaustive fit of unrelated zero-offset geometry
    // cannot improve this projection, and may block the input thread.
    const driverDimensions=input.driverDimensions??{};
    const d=pos(driverDimensions.diameter)?driverDimensions.diameter:diameter(input.driverArea)*1.2;
    const depth=pos(driverDimensions.depth)?driverDimensions.depth:d*.45;
    return {chambers:chambers.map(part=>({part})),mounts:[{type:'driver',diam:d,length:depth,routeFits:false,apertureFits:false,depthFits:false}],
      autoLayout:false,offsetProjection:{id:input.id,chambers,offsets,parts:input.parts,driverArea:input.driverArea,driverDimensions,routing:input.routing,compactCabinet:!!input.compactCabinet},notes:['Driver/port clearance: no full-size 2D shared-baffle assembly found at the entered acoustic offset positions.']};
  }
  if(input.id==="bp6s"&&input.autoLayout){
    const chambers=input.parts.filter(p=>p.kind==="chamber"||/^chamber\d+$/.test(p.id));
    const d=pos(input.driverDimensions?.diameter)?input.driverDimensions.diameter:diameter(input.driverArea)*1.2;
    const largestPort=Math.max(0,...input.parts.filter(p=>p.kind==="port"||/port/.test(p.id)).map(p=>p.diam||0));
    if(chambers.length===2&&chambers.every(p=>pos(p.volume))){
      // Both chambers share the same rectangular cross-section. Select a
      // compact candidate, then derive each preview depth from V / (W × H).
      // No solver parameter (including driver offsets) is mutated.
      const w0=Math.max(d,largestPort,1),h0=Math.max(d+largestPort+.4,largestPort*2+.4,1);
      const candidates=[];let externalFit=null;
      const choices=[],old=input.previousLayout?.chambers?.[0]?.part;
      if(old&&pos(old.sectionWidth)&&pos(old.sectionHeight)&&input.previousLayout.chambers.every(c=>Math.abs(c.part.sectionWidth-old.sectionWidth)<eps&&Math.abs(c.part.sectionHeight-old.sectionHeight)<eps))choices.push([old.sectionWidth,old.sectionHeight]);
      const enteredAreas=chambers.map(p=>p.volume*1000/p.depth);
      const locked=chambers.filter(p=>input.previewDepthLocks?.includes(p.id)),lockedAreas=locked.map(p=>p.volume*1000/p.depth);
      const commonLocked=lockedAreas.length>0&&lockedAreas.every(a=>Math.abs(a-lockedAreas[0])<=1e-8*Math.max(a,lockedAreas[0]));
      if(locked.length&&!commonLocked)choices.length=0;
      if(commonLocked)for(const wf of [1,1.03,1.15,1.3,1.5,1.85]){const width=w0*wf;choices.push([width,lockedAreas[0]/width]);}
      if(input.depthBounds&&enteredAreas.every(pos)&&Math.abs(enteredAreas[0]-enteredAreas[1])<1e-6*Math.max(...enteredAreas))for(const wf of [1,1.03,1.15,1.3,1.5,1.85]){const width=w0*wf;choices.push([width,enteredAreas[0]/width]);}
      if(!locked.length)for(const wf of [1,1.03,1.15,1.3,1.5,1.85])for(const hf of [1,1.1,1.25,1.5,1.8])choices.push([w0*wf,h0*hf]);
      for(const [width,height] of choices){
        if(locked.some(p=>Math.abs(width*height-p.volume*1000/p.depth)>1e-8*Math.max(1,width*height)))continue;
        const parts=input.parts.map(p=>chambers.includes(p)?{...p,enteredDepth:p.depth,depth:locked.includes(p)?p.depth:p.volume*1000/(width*height),sectionWidth:width,sectionHeight:height}:p);
        if(input.depthBounds&&parts.some(p=>{const b=input.depthBounds[p.id];return b&&(p.depth<b.min-eps||p.depth>b.max+eps);}))continue;
        const candidate=layoutCandidate({...input,parts},{assumedWidth:width});
        if(candidate){candidate.autoLayout=true;candidates.push(candidate);}
        if(candidate&&!candidate.notes.length&&candidate.mounts.every(m=>m.apertureFits&&m.depthFits&&m.routeFits)){
          if(!input.preferInternalPorts||input.depthBounds)return improveSeriesP2Rail(input,candidate);
          if(!externalCount(candidate)&&(!externalFit||reasonablePackage(candidate,externalFit)))return improveSeriesP2Rail(input,candidate);
          if(!externalFit&&externalCount(candidate))externalFit=candidate;
        }
        if(externalFit&&!spendInternalSearch(input))return improveSeriesP2Rail(input,externalFit);
      }
      if(externalFit)return improveSeriesP2Rail(input,externalFit);
      if(candidates.length&&!locked.length){
        candidates.sort((a,b)=>a.mounts.filter(m=>!m.apertureFits||!m.routeFits||!m.depthFits).length-b.mounts.filter(m=>!m.apertureFits||!m.routeFits||!m.depthFits).length||a.notes.length-b.notes.length);
        if(input.depthBounds){
          const rearNeeds=l=>{const c=l.chambers.find(c=>c.part.id==='chamber2'),m=l.mounts.find(m=>m.type==='driver');return c&&m&&m.clearance?{available:c.w,required:m.length+m.clearance.rear}:null;};
          const rear=candidates.map(rearNeeds),rearLimited=rear.every(r=>r&&r.available<r.required-eps);
          const frontLimited=candidates.every(l=>{const c=l.chambers.find(c=>c.part.id==='chamber1'),m=l.mounts.find(m=>m.type==='driver');return c&&m?.clearance&&c.w<m.clearance.front-eps;});
          const mouthLimited=candidates.every(l=>l.notes.some(n=>/P2 mouth clearance/i.test(n)));
          const splitLimited=candidates.every(l=>l.notes.some(n=>/split the displayed air region|divide the displayed air/i.test(n)));
          const best=candidates[0],driver=best.mounts.find(m=>m.type==='driver'),blocked=best.mounts.filter(m=>m.type==='port'&&(!m.apertureFits||!m.routeFits||!m.depthFits)).map(m=>m.portPart?.id?.replace('port','P')).filter(Boolean);
          const reason=rearLimited?'C2 driver rear clearance':frontLimited?'C1 driver front clearance':mouthLimited?'P2 mouth clearance':splitLimited?'Disconnected 2D chamber':blocked.length?(driver&&(!driver.apertureFits||!driver.depthFits||!driver.routeFits)?'Driver and ':'')+blocked.join('/')+' routing clearance':'Driver mounting clearance';
          const detail=rearLimited?`Largest C2 depth among tested shared sections: ${Math.max(...rear.map(r=>r.available)).toFixed(2)} cm; driver motor plus rear clearance needs ${Math.min(...rear.map(r=>r.required)).toFixed(2)} cm.`:'Closest tested shared cabinet: '+best.notes.join(' ');
          input.reportFitFailure?.({reason,detail,candidates:candidates.length});return null;
        }
        return connectedZeroPortFallback(input,candidates[0]);
      }
    }
    if(input.depthBounds){input.reportFitFailure?.({reason:'Chamber depth limits',detail:'No tested shared cabinet meets the allowed native chamber depth bounds.'});return null;}
  }
  if(input.preserveChamberShape){
    // Free layout is not the compact search with rectangular ranking turned
    // down. Do not generate shared-height/common-width candidates at all.
    const rotate=Object.fromEntries(input.parts.filter(p=>p.kind==="chamber").map(p=>[p.id,false]));
    const first=layoutCandidate(input,{rotate});
    const valid=l=>l&&!l.notes.length&&l.mounts.every(m=>m.apertureFits&&m.depthFits&&m.routeFits);
    if(valid(first)||!first||input.firstSectionOnly||input.id==="bp6s")return first;
    let best=first;
    for(const index of [0,1])for(const rank of [1,2,3]){
      const candidate=layoutCandidate(input,{rotate,routeVariant:{index,rank}});
      if(valid(candidate))return candidate;
      if(candidate&&candidate.notes.length<best.notes.length)best=candidate;
    }
    return best;
  }
  const prior=input.previousLayout;let stableExternal=null;
  if(prior&&!prior.offsetAssembly&&!prior.autoLayout&&!prior.offsetProjection&&prior.chambers?.length
      &&prior.chambers.every(c=>input.parts.some(p=>p.id===c.part.id))){
    const old=new Map(prior.chambers.map(c=>[c.part.id,c]));
    const same=prior.chambers.every(c=>input.parts.some(p=>p.id===c.part.id&&p.volume===c.part.volume&&p.depth===c.part.depth));
    const small=prior.chambers.every(c=>input.parts.some(p=>p.id===c.part.id&&Math.abs(p.volume/c.part.volume-1)<.22&&Math.abs(p.depth/c.part.depth-1)<.22));
    if(same||small&&!MULTI_THREE.has(input.id)){
      const parts=input.parts.map(p=>{
        const c=old.get(p.id);if(!c)return p;
        const areaFactor=(p.volume/p.depth)/(c.part.volume/c.part.depth),f=Math.sqrt(areaFactor);
        if(input.compactCabinet&&prior.rectangularShared&&pos(c.part.sectionHeight))return {...p,sectionHeight:c.part.sectionHeight,sectionWidth:(p.volume*1000/p.depth)/c.part.sectionHeight};
        return {...p,...(pos(c.part.sectionWidth)?{sectionWidth:c.part.sectionWidth*f}:{}),...(pos(c.part.sectionHeight)?{sectionHeight:c.part.sectionHeight*f}:{})};
      });
      const rotate=Object.fromEntries(prior.chambers.map(c=>[c.part.id,c.rotated]));
      const fixed=layoutCandidate({...input,parts},{rotate,assumedWidth:prior.assumedWidth,rectangularShared:(same||input.compactCabinet)&&prior.rectangularShared});
      const valid=fixed&&fixed.mounts.filter(m=>m.type==="port").every(m=>m.apertureFits&&m.depthFits&&m.routeFits)&&fixed.notes.every(n=>/Driver/i.test(n))&&fixed.notes.length<=prior.notes.length;
      const compactStable=!input.compactCabinet||cabinetEnvelopeWaste(fixed??prior)<=cabinetEnvelopeWaste(prior)+(small?.16:.06);
      if(valid&&compactStable&&(!same||fixed.chambers.every(c=>{const a=old.get(c.part.id);return a&&[c.x,c.y,c.w,c.h].every((v,i)=>Math.abs(v-[a.x,a.y,a.w,a.h][i])<eps);}))){
        if(!input.preferInternalPorts||!externalCount(fixed)||!fullyFitted(fixed)||input.internalSearchBudget.remaining<=0)return input.compactCabinet?finishCompact(input,fixed):fixed;
        stableExternal=fixed;
      }
    }
  }
  const first=stableExternal??layoutCandidate(input,{});
  if(!first || !first.chambers.length) return first;
  const chamberParts=input.parts.filter(p=>p.kind==="chamber" || p.id==="rearchamber" || /^chamber\d+$/.test(p.id));
  const diameterDriver=pos(input.driverDimensions?.diameter)?input.driverDimensions.diameter:diameter(input.driverArea)*1.2;
  const largestPort=Math.max(0,...input.parts.filter(p=>p.kind==="port"||/port/.test(p.id)).map(p=>p.diam||0),diameter(input.passiveArea));
  const rear=chamberParts.find(p=>p.id==="chamber2"),motor=pos(input.driverDimensions?.depth)?input.driverDimensions.depth:diameterDriver*.45;
  // At zero offset, if axial C2 depth is too short for motor+clearance
  // and also narrower than the full frame, neither 90° orientation can
  // make the driver fit the assumed two-chamber side plane. Do not burn
  // another exhaustive routing search solely to remove this real warning.
  const driverUnavoidable=!input.autoLayout&&["bp4","bp6s","bp6p","bpa"].includes(input.id)&&rear&&rear.depth<motor+diameterDriver/2-eps&&rear.depth<diameterDriver-eps;
  const minWidth=Math.max(diameterDriver,largestPort,1);
  let best=first;
  const retries=[];
  const verticalExterior=l=>l.mounts.filter(m=>m.external&&m.routeFits&&m.axis==='y').length;
  let referenceExternal=fullyFitted(first)&&externalCount(first)?first:null;
  const internalRank=l=>{if(!input.preferInternalPorts||!fullyFitted(l))return 0;if(externalCount(l)){if(!referenceExternal)referenceExternal=l;return externalCount(l)*10000;}return referenceExternal&&!reasonablePackage(l,referenceExternal)?100000:0;};
  const score=l=>l.notes.length*1e6+l.mounts.filter(m=>!m.apertureFits).length*1e7+l.mounts.filter(m=>!m.depthFits||!m.routeFits).length*1e5+verticalExterior(l)*1000+internalRank(l)+(input.compactCabinet?compactRank(l):(l.rectangularShared?0:.1));
  const projected=projectedRectCandidates(input,chamberParts,diameterDriver,largestPort);
  const projectedRetries=[];
  const validPorts=l=>l.mounts.filter(m=>m.type==="port").every(m=>m.routeFits&&m.apertureFits&&m.depthFits);
  for(const opt of projected){
    const cand=layoutCandidate({...input,parts:opt.parts},opt);
    if(cand&&score(cand)<score(best))best=cand;
    if(!input.compactCabinet&&cand&&validPorts(cand)&&!verticalExterior(cand)&&cand.notes.every(n=>/Driver/i.test(n))&&(!input.preferInternalPorts||!externalCount(cand)))return cand;
    if(input.compactCabinet&&driverUnavoidable&&cand&&validPorts(cand)&&cand.notes.every(n=>/Driver/i.test(n))&&!verticalExterior(cand)&&cabinetEnvelopeWaste(cand)<=.28)return finishCompact(input,cand);
    if(cand&&cand.mounts.filter(m=>m.type==="port").length>1&&!validPorts(cand))projectedRetries.push({opt,score:score(cand)});
  }
  // A preferred wall route may block a second port in a shared chamber.
  // Try other valid first routes before giving up the rectangular projection.
  // Clearance and true duct dimensions remain hard constraints.
  if(input.id!=="bp6s")for(const {opt} of projectedRetries.sort((a,b)=>a.score-b.score).slice(0,3)){
    for(const index of [0,1])for(const rank of [1,2,3,4,5]){
      const cand=layoutCandidate({...input,parts:opt.parts},{...opt,routeVariant:{index,rank}});
      if(cand&&score(cand)<score(best))best=cand;
      if(!input.compactCabinet&&cand&&validPorts(cand)&&!verticalExterior(cand)&&cand.notes.every(n=>/Driver/i.test(n))&&(!input.preferInternalPorts||!externalCount(cand)))return cand;
    }
  }
  const compactReady=(input.compactCabinet||input.compactRouting)&&!verticalExterior(best)&&((!best.notes.length&&best.mounts.every(m=>m.apertureFits&&m.depthFits&&m.routeFits))||(driverUnavoidable&&validPorts(best)&&best.notes.every(n=>/Driver/i.test(n))));
  const canRefine=l=>input.preferInternalPorts&&externalCount(l)>0&&fullyFitted(l);
  let externalBaseline=compactReady&&canRefine(best)?best:null;
  if(compactReady&&!externalBaseline)return finishCompact(input,best);
  // Acoustic depth and area do not uniquely specify a cabinet cross-section.
  // Try alternative rectangular sections only when the equivalent round
  // sections cannot accommodate the mounts. A common assumed internal width
  // preserves every chamber volume (height = V / depth / width).
  const squareWidth=chamberParts.length?Math.sqrt(chamberParts.reduce((sum,p)=>sum+p.volume*1000/p.depth,0)/chamberParts.length):minWidth;
  const widths=[...(input.previousLayout?.assumedWidth&&!input.previousLayout.rectangularShared?[input.previousLayout.assumedWidth]:[]),Math.max(minWidth,squareWidth),minWidth,minWidth*1.1,minWidth*1.25,minWidth*1.5,minWidth*2,Math.max(minWidth,...chamberParts.map(p=>p.diam)),null];
  for(const width of new Set(widths)){
    const parts=width===null?input.parts:input.parts.map(p=>chamberParts.includes(p)?{
      ...p,sectionWidth:width,sectionHeight:(p.volume*1000/p.depth)/width
    }:p);
    // Rotate complete sections rather than stretching them; retain original
    // depth, volume and area in each model, regardless of drawing placement.
    const masks=Array.from({length:input.id==="bp6s"?1:2**Math.min(chamberParts.length,3)},(_,i)=>i);if(input.previousLayout){const oldMask=chamberParts.reduce((n,p,i)=>n+(input.previousLayout.chambers.find(c=>c.part.id===p.id)?.rotated?2**i:0),0);if(masks.includes(oldMask))masks.unshift(masks.splice(masks.indexOf(oldMask),1)[0]);}for(const mask of masks){
      if(externalBaseline&&!spendInternalSearch(input))return finishCompact(input,externalBaseline);
      const rotate=Object.fromEntries(chamberParts.map((p,i)=>[p.id,!!(mask&(1<<i))]));
      const cand=layoutCandidate({...input,parts},{rotate,assumedWidth:width});
      if(cand&&cand.mounts.filter(m=>m.type==="port").length>1&&cand.mounts.some(m=>m.type==="port"&&!m.routeFits))retries.push({parts,rotate,width,score:score(cand)});
      if(cand&&(score(cand)<score(best)||(score(cand)===score(best)&&best.assumedWidth===null&&cand.assumedWidth!==null)))best=cand;
      if(!input.compactCabinet&&cand&&!cand.notes.length&&!verticalExterior(cand)&&(!input.preferInternalPorts||!externalCount(cand)))return cand;
      if(externalBaseline&&externalCount(best)<externalCount(externalBaseline)&&fullyFitted(best)&&reasonablePackage(best,externalBaseline))return finishCompact(input,best);
    }
    if(!externalBaseline&&(input.compactCabinet||input.compactRouting)&&!best.notes.length&&!verticalExterior(best)&&cabinetEnvelopeWaste(best)<1e-6){
      if(canRefine(best))externalBaseline=best;else return finishCompact(input,best);
    }
  }
  if(externalBaseline)return finishCompact(input,externalBaseline);
  // When a greedy choice blocks a later port, try a few alternative earlier
  // route placements in the best physical section candidates. Don't change
  // actual lengths, bores, volumes or depths to make a visual route fit.
  if(input.id!=="bp6s"&&best.mounts.some(m=>m.type==="port"&&!m.routeFits))for(const c of retries.sort((a,b)=>a.score-b.score).slice(0,3))for(const variant of [{index:0,rank:1},{index:0,rank:2},{index:1,rank:1}]){
    const cand=layoutCandidate({...input,parts:c.parts},{rotate:c.rotate,assumedWidth:c.width,routeVariant:variant});
    if(cand&&score(cand)<score(best))best=cand;
    if(!input.compactCabinet&&cand&&!cand.notes.length&&!verticalExterior(cand)&&(!input.preferInternalPorts||!externalCount(cand)))return cand;
  }
  return connectedZeroPortFallback(input,finishCompact(input,externalBaseline&&externalCount(best)>=externalCount(externalBaseline)?externalBaseline:best));
}
function layoutCandidate({id,parts,driverArea,driverDimensions={},driverExcursionCm=0,passiveArea=0,baffleArea=0,frontDepth=0,rearDepth=0,previousLayout=null,routing=normalizePortRouting(),externalMemo=new Map(),compactCabinet=false,compactRouting=compactCabinet,preferDriverDistance=false,preferInternalPorts=false,preferLabyrinthPorts=true},{rotate={},assumedWidth=null,routeVariant=null,rectangularShared=false,offsetAssembly=null,alignY={}}={}){
  const d=pos(driverDimensions.diameter)?driverDimensions.diameter:diameter(driverArea)*1.2;
  const depth=pos(driverDimensions.depth)?driverDimensions.depth:d*.45;
  let disconnectedCandidates=0;
  const projectedAirFailures={};
  const rejectProjected=(id,issue)=>{disconnectedCandidates++;if(id){const entry=projectedAirFailures[id]??={count:0,rooms:[]};entry.count++;if(issue.room&&!entry.rooms.includes(issue.room))entry.rooms.push(issue.room);}};
  const routePolicy={...routing,compactQuality:!!compactRouting,smoothClearance:!!compactRouting,preferDriverDistance,preferLabyrinthPorts};
  const auditPolicy=id=>({...routePolicy,onDisconnected:issue=>rejectProjected(id,issue)});
  const p=new Map(parts.map(o=>[o.id,o])), chambers=[], mounts=[], walls=[], notes=[];
  const sectionHeight=p=>p?.sectionHeight??p?.diam??0;
  const shape=(p,rotated)=>({w:rotated?sectionHeight(p):p.depth,h:rotated?p.depth:sectionHeight(p)});
  const isRotated=(p,fallback=false)=>rotate[p?.id]??fallback;
  const C=(i,x,y,rotated=false)=>{
    const part=p.get(i===0?"rearchamber":"chamber"+i);
    if(!part)return null;
    const r={part,x,y,...shape(part,rotated),rotated};
    chambers.push(r);
    walls.push({axis:"x",at:x,lo:y,hi:y+r.h},{axis:"x",at:x+r.w,lo:y,hi:y+r.h},
      {axis:"y",at:y,lo:x,hi:x+r.w},{axis:"y",at:y+r.h,lo:x,hi:x+r.w});
    return r;
  };
  const part=i=>p.get(i===0?"rearchamber":"chamber"+i);
  const vent=i=>p.get(i===0?"rearport":"port"+i);
  const mountBoxes=m=>{
    if(m.boxes)return [...m.boxes,...(m.mouth?[airZone(m.mouth)]:[]),...(m.clear?[airZone(m.clear)]:[])];
    const b=m.back+(m.clearance?.rear??0),f=m.forward+(m.clearance?.front??0);
    const a=Math.min(m.at+m.sign*b,m.at-m.sign*f),z=Math.max(m.at+m.sign*b,m.at-m.sign*f),l=m.center-m.diam/2,h=m.center+m.diam/2;
    const envelope=m.axis==="x"?rect(a,z,l,h):rect(l,h,a,z);
    if(!m.clearance)return [envelope,...(m.mouth?[airZone(m.mouth)]:[]),...(m.clear?[airZone(m.clear)]:[])];
    const u=Math.min(m.at+m.sign*m.back,m.at-m.sign*m.forward),v=Math.max(m.at+m.sign*m.back,m.at-m.sign*m.forward);
    return [m.axis==="x"?rect(u,v,l,h):rect(l,h,u,v),airZone(envelope)];
  };
  const portGap=d/2;
  const sameChambers=!!previousLayout?.chambers?.length&&previousLayout.chambers.every(c=>parts.some(p=>p.id===c.part.id&&p.volume===c.part.volume&&p.depth===c.part.depth
    &&(p.sectionWidth??p.diam)===(c.part.sectionWidth??c.part.diam)&&(p.sectionHeight??p.diam)===(c.part.sectionHeight??c.part.diam)));
  const keepRoute=sameChambers||smallChange({parts},previousLayout);
  const hints=new Map((previousLayout?.mounts??[]).filter(m=>m.portPart&&m.routeFits&&m.apertureFits).map(m=>{
    const current=parts.find(p=>p.id===m.portPart.id);
    return [m.portPart.id,{...m,keepBody:sameChambers&&current?.area===m.portPart.area&&current?.depth===m.portPart.depth}];
  }));
  const obstaclesIn=(room,items=mounts)=>{
    if(!room)return [];
    const out=[];
    for(const m of items){
      const isPort=m.type==="port";
      for(const body of mountBoxes(m)){
        const clipped=clipBox(body,room);
        if(clipped)out.push(isPort&&!body.airOnly?{...clipped,minGap:portGap}:preferDriverDistance&&m.type==="driver"?{...clipped,driverRegion:true,driverDiameter:m.diam}:clipped);
      }
      // A port's shared-baffle opening exists on both connected chambers even
      // when its tube is entirely on just one side of that wall.
      if(isPort&&(room.part.id===m.from||room.part.id===m.to)){
        const plane=aperturePlane(m.axis,m.at,m.center,m.diam/2);
        if(inside(plane,room))out.push({...plane,minGap:portGap});
      }
    }
    return out;
  };
  function lanePreference(lo,hi,r,axis,preferred,hint){
    if(!keepRoute||hint?.axis!==axis)return {center:preferred,flush:false};
    const oldRooms=previousLayout?.chambers?.filter(c=>c.part.id===hint.from||c.part.id===hint.to)||[];
    if(!oldRooms.length)return {center:hint.center,flush:false};
    const tangentStart=c=>axis==="x"?c.y:c.x,tangentSize=c=>axis==="x"?c.h:c.w;
    const a=Math.max(...oldRooms.map(tangentStart))+hint.diam/2,b=Math.min(...oldRooms.map(c=>tangentStart(c)+tangentSize(c)))-hint.diam/2;
    if(Math.abs(hint.center-a)<1e-6)return {center:lo+r,flush:true};
    if(Math.abs(hint.center-b)<1e-6)return {center:hi-r,flush:true};
    const fraction=b>a+eps?Math.max(0,Math.min(1,(hint.center-a)/(b-a))):.5;
    return {center:lo+r+fraction*Math.max(0,hi-lo-2*r),flush:false};
  }
  const tryDuct=(axis,at,lo,hi,diam,length,sign,from,to,preferred,hint,portId)=>{
    if(!from||length<=eps)return null;
    const r=diam/2,span=hi-lo-diam;if(span<0 || [from,to].some(c=>c?.part.sectionWidth && c.part.sectionWidth<diam-eps))return null;
    const preference=lanePreference(lo,hi,r,axis,preferred,hint),centers=laneCenters(lo,hi,r,preference.center);
    const candidates=[];
    for(const center of new Set(centers)){
      const start=axis==="x"?[at,center]:[center,at],source=axis==="x"?[sign,0]:[0,sign];
      if(mounts.some(m=>m.apertureFits&&m.axis===axis&&Math.abs(m.at-at)<eps&&Math.abs(center-m.center)<r+m.diam/2+(m.type==="port"&&(m.from===from.part.id||m.to===from.part.id||to&&(m.from===to.part.id||m.to===to.part.id))?portGap:.15)-eps))continue;
      for(const [room,other,dir,backwards] of [[from,to,source,false],...(to?[[to,from,source.map(x=>-x),true]]:[])]){
        const clear=other?segmentBox(start,addPoint(start,dir,-2*r*routing.mouthClearance),r):null;
        const occupied=obstaclesIn(room),otherOccupied=obstaclesIn(other);
        if(clear&&(!inside(clear,other)||otherOccupied.some(b=>!b.airOnly&&hits(clear,b,.15))||otherOccupied.some(b=>b.minGap>0&&collides(aperturePlane(axis,at,center,r),b))))continue;
        for(const route of pathCandidates(start,dir,length,r,room,occupied,keepRoute?hint:null,auditPolicy(portId))){const otherClear=other?forwardMouthClearance(start,[-dir[0],-dir[1]],r,other,otherOccupied):Infinity;if(otherClear<2*r*routing.mouthClearance-eps)continue;const mouthClearance=Math.min(route.mouthClearance,otherClear);const otherCost=preferDriverDistance&&other?driverDistanceCost([mouthPlane(start,dir,r)],[],otherOccupied):0;candidates.push({...route,...(otherCost?{driverDistanceCost:(route.driverDistanceCost??0)+otherCost}:{}),center,clear,wallDrift:preference.flush?(routePolicy.smoothClearance?continuityWallCost(preference.center,center,diam):Math.abs(center-preference.center)>eps?.45:0):0,mouthClearance,mouthClearanceRatio:mouthClearance/(2*r),mouthClearanceFrom:backwards?otherClear:route.mouthClearance,mouthClearanceTo:backwards?route.mouthClearance:otherClear,back:backwards?0:length,forward:backwards?length:0});}
      }
    }
    const rankHint=keepRoute?hint:null,target=preference.center;
    const ranked=candidates.sort((a,b)=>stableRank(a,rankHint)-stableRank(b,rankHint)||Math.abs(a.center-target)-Math.abs(b.center-target));
    if(!routeVariant||routeVariant.index!==mounts.filter(m=>m.type==="port").length)return ranked[0]??null;
    const unique=[...new Map(ranked.map(c=>[JSON.stringify(c.points.map(p=>p.map(n=>Math.round(n*1e6)))),c])).values()];
    return unique[Math.min(routeVariant.rank,unique.length-1)]??null;
  };
  const attach=(type,axis,at,lo,hi,diam,length,sign,from,to,portPart=null,side=.5)=>{
    if(!pos(diam))return;
    const span=Math.max(0,hi-lo);
    if(type==="port"&&length>eps){
      const rejectedBefore=disconnectedCandidates,route=tryDuct(axis,at,lo,hi,diam,length,sign,from,to,lo+span*side,hints.get(portPart?.id),portPart?.id);
      if(!route&&disconnectedCandidates>rejectedBefore)notes.push((portPart?.label??"Port")+": no connected 2D chamber route found; some candidate duct footprints split the displayed air region.");
      if(route){mounts.push({type,axis,at,diam,length,sign,from:from.part.id,to:to?.part.id??"air",portPart,apertureFits:true,depthFits:true,routeFits:true,...route});return true;}
    }
    const extent=r=>r?(axis==="x"?r.w:r.h):0;
    let back=length, forward=0, depthFits=true;
    if(type==="port"){
      // Straight duct crosses its mounting plane. Keep as much as possible
      // within its source chamber; use destination room for an internal duct.
      back=Math.min(length,extent(from)*.9);
      forward=length-back;
      if(to&&forward>extent(to)*.9+eps){depthFits=false;notes.push(portPart.label+": straight duct needs folding or repositioning.");}
    }else if(from&&length>extent(from)+eps){depthFits=false;notes.push("Driver mounting depth exceeds the chamber depth in this layout.");}
    const preferred=lo+span*side;
    const normalSpan=(p,b=p.back,f=p.forward)=>[Math.min(p.at+p.sign*b,p.at-p.sign*f),Math.max(p.at+p.sign*b,p.at-p.sign*f)];
    const tangentialSpan=m=>[m.center-m.diam/2,m.center+m.diam/2];
    const freeIntervals=(blocked)=>{
      const free=[[lo,hi]];
      for(const [a,b] of blocked)for(let i=free.length-1;i>=0;i--){
        const [l,r]=free[i];if(b<=l||a>=r)continue;
        free.splice(i,1,...[[l,Math.min(a,r)],[Math.max(b,l),r]].filter(([u,v])=>v>u));
      }
      const slots=free.filter(([a,b])=>b-a>=diam-eps).map(([a,b])=>Math.min(b-diam/2,Math.max(a+diam/2,preferred)));
      return slots.sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred));
    };
    const wallConflicts=mounts.filter(m=>m.apertureFits&&(m.type!=="port"||m.routeFits&&m.depthFits)&&m.axis===axis&&Math.abs(m.at-at)<eps)
      .map(m=>[m.center-m.diam/2-1,m.center+m.diam/2+1]);
    const wallSlots=freeIntervals(wallConflicts);
    const apertureFits=!!wallSlots.length && [from,to].every(r=>!r?.part?.sectionWidth||r.part.sectionWidth>=diam-eps);
    if(!apertureFits)notes.push((portPart?.label||type)+": no full opening fits the assumed shared wall.");
    // Clearance applies to the whole duct or driver footprint, not just its
    // openings. Opposite-wall ports may extend toward one another, even when
    // their mounting apertures are non-overlapping. Relocate the later mount
    // to another clear interval instead of drawing two intersecting ducts.
    const [na,nb]=normalSpan({at,sign,back,forward});
    const routeConflicts=[...wallConflicts];
    for(const m of mounts.filter(m=>m.apertureFits&&m.depthFits&&m.routeFits)){
      const n=m.axis===axis?normalSpan(m):tangentialSpan(m);
      if(Math.min(nb,n[1])-Math.max(na,n[0])<=eps)continue;
      const t=m.axis===axis?tangentialSpan(m):normalSpan(m);
      routeConflicts.push([t[0]-1,t[1]+1]);
    }
    const clearSlots=freeIntervals(routeConflicts);
    let routeFits=apertureFits&&!!clearSlots.length;
    if(type==="port"&&length>eps){routeFits=false;notes.push(portPart.label+(mounts.some(m=>m.type==="port")?": no clear duct fits this section with half-frame-diameter separation from other ports.":": no clear straight or labyrinth duct fits this assumed section."));}
    let center=clearSlots[0]??wallSlots[0]??preferred;
    let idealMouth=null;
    if(type==="port"&&length<=eps&&from){
      const r=diam/2,required=diam*routing.mouthClearance,candidates=laneCenters(lo,hi,r,preferred);
      const fromOccupied=obstaclesIn(from),toOccupied=obstaclesIn(to),occupied=[...fromOccupied,...toOccupied];
      for(const c of candidates){
        const start=axis==="x"?[at,c]:[c,at],d=axis==="x"?[sign,0]:[0,sign];
        if(occupied.some(b=>collides(aperturePlane(axis,at,c,r),b)))continue;
        const a=forwardMouthClearance(start,d,r,from,fromOccupied),b=to?forwardMouthClearance(start,[-d[0],-d[1]],r,to,toOccupied):Infinity;
        if(Math.min(a,b)<required-eps)continue;
        center=c;idealMouth={mouthClearance:Math.min(a,b),mouthClearanceRatio:Math.min(a,b)/diam,minimumMouthClearance:required,mouthClearanceFrom:a,mouthClearanceTo:b,mouth:segmentBox(start,addPoint(start,d,required),r),...(to?{clear:segmentBox(start,addPoint(start,d,-required),r)}:{})};break;
      }
      if(!idealMouth){routeFits=false;notes.push(portPart.label+": no separated aperture with the requested forward mouth clearance fits the assumed section.");}else routeFits=apertureFits;
    }
    if(apertureFits&&!routeFits)notes.push((portPart?.label||type)+": overlaps another component in this section; needs repositioning or a different cut plane.");
    const clearance=type==="driver"?driverClearance(diam,driverExcursionCm):null;
    if(clearance&&((from&&length+clearance.rear>extent(from)+eps)||(to&&clearance.front>extent(to)+eps))){depthFits=false;notes.push("Driver clearance needs at least half its frame diameter in front of the baffle and behind the motor; this assumed chamber depth does not fit.");}
    mounts.push({type,axis,at,center,diam,length,sign,from:from?.part?.id??"air",to:to?.part?.id??"air",portPart,back,forward,apertureFits,depthFits,routeFits,...(idealMouth??{}),...(clearance?{clearance}:{})});return routeFits;
  };
  // axis describes which coordinate is constant. sign points INTO the source
  // chamber, where the driver motor or majority of the duct is situated.
  const boundary=(r,side)=>side==="left"?["x",r.x,r.y,r.y+r.h,1]:
    side==="right"?["x",r.x+r.w,r.y,r.y+r.h,-1]:
    side==="top"?["y",r.y,r.x,r.x+r.w,1]:["y",r.y+r.h,r.x,r.x+r.w,-1];
  const mount=(type,r,side,other,di,len,portPart,preferred)=>{
    if(!r)return;
    const [axis,at,l,h,sign]=boundary(r,side);
    const [lo,hi]=other?overlap(l,h,axis==="x"?other.y:other.x,axis==="x"?other.y+other.h:other.x+other.w):[l,h];
    return attach(type,axis,at,lo,hi,di,len,sign,r,other,portPart,preferred);
  };
  const driver=(r,side,other,preferred)=>mount("driver",r,side,other,d,depth,null,preferred);
  const exteriorWall=(r,choice)=>{const [axis,at,lo,hi,sign]=boundary(r,choice);return !chambers.some(c=>c!==r&&((axis==="x"&&Math.abs((sign>0?c.x+c.w:c.x)-at)<eps&&Math.min(hi,c.y+c.h)-Math.max(lo,c.y)>eps)||(axis==="y"&&Math.abs((sign>0?c.y+c.h:c.y)-at)<eps&&Math.min(hi,c.x+c.w)-Math.max(lo,c.x)>eps)));};
  const outsideRoute=(r,choices,v,items=mounts)=>{
    const hint=keepRoute?hints.get(v.id):null;
    const blocked=[...chambers.filter(c=>c!==r).map(c=>rect(c.x,c.x+c.w,c.y,c.y+c.h)),...items.flatMap(m=>mountBoxes(m).map(b=>m.type==="port"&&!b.airOnly?{...b,minGap:portGap}:b))];
    let best=null;
    for(const side of choices){
      if(!exteriorWall(r,side))continue;
      const [axis,at,lo,hi,sign]=boundary(r,side);
      const stableHint=hint?.external&&hint.axis===axis&&hint.sign===sign?{...hint,externalCenter:lanePreference(lo,hi,v.diam/2,axis,(lo+hi)/2,hint).center}:hint;
      const candidate=externalPortRoute({axis,at,lo,hi,sign,diam:v.diam,length:v.depth,source:r,blocked,sourceBlocked:obstaclesIn(r,items),routing:routePolicy,hint:stableHint,memo:externalMemo});
      if(betterExternalRoute(candidate,best))best=candidate;
    }
    return best;
  };
  const placedExterior=(route,v,r)=>({type:"port",diam:v.diam,length:v.depth,from:r.part.id,to:"air",portPart:v,apertureFits:true,depthFits:true,routeFits:true,...route});
  const port=(i,r,side,other=null,preferred)=>{const v=vent(i);if(!v||!r)return;if(other){mount("port",r,side,other,v.diam,v.depth,v,preferred);return;}const start=mounts.length,noted=notes.length,hint=hints.get(v.id),lastSide=keepRoute&&hint?.to==="air"?(hint.axis==="x"?(hint.sign>0?"left":"right"):(hint.sign>0?"top":"bottom")):null;
    const choices=[...new Set([...(lastSide?[lastSide]:[]),side,"right","bottom","top","left"])].filter(choice=>exteriorWall(r,choice));
    let fallback=null,fallbackNotes=null,best=null,bestRank=Infinity,bestNotes=[];
    for(const choice of choices){
      mount("port",r,choice,null,v.diam,v.depth,v,preferred);
      const candidate=mounts.splice(start),why=notes.splice(noted),m=candidate[0];
      if(!fallback){fallback=candidate;fallbackNotes=why;}
      if(m?.routeFits&&m.apertureFits&&m.depthFits){
        // Consider all valid exterior apertures. Previous route continuity
        // wins small edits; otherwise fewer bends and real perimeter contact
        // can beat a preferred but floating original aperture.
        const rank=(m.points?stableRank(m,keepRoute?hint:null):0)+(choice===side?0:.005);
        if(rank<bestRank){best=candidate;bestRank=rank;bestNotes=why;}

      }
    }
    if(best&&!preferInternalPorts&&keepRoute&&hint?.external&&best[0]?.mouthClearance<(routing.mouthClearance+.35)*v.diam){
      const external=outsideRoute(r,choices,v);
      if(external){mounts.push(placedExterior(external,v,r));return;}
    }
    if(best){mounts.push(...best);notes.push(...bestNotes);}
    else{
      const external=outsideRoute(r,choices,v);
      if(external){mounts.push(placedExterior(external,v,r));return;}
      if(fallback){for(const m of fallback){if(m.type==="port"){m.back=0;m.forward=m.length;m.routeFits=false;}}mounts.push(...fallback);notes.push(...fallbackNotes);}
      else{mount("port",r,side,null,v.diam,v.depth,v,preferred);if(mounts[start]){mounts[start].routeFits=false;mounts[start].apertureFits=false;}notes.push(v.label+": no exterior wall available in this assumed section.");if(mounts[start]){mounts[start].back=0;mounts[start].forward=mounts[start].length;}}
    }
  };
  // Both BP6S ports must have a plausible open-ended duct inside the
  // cabinet. A folded P2 starts at the partition (rear mouth into C2),
  // and ends inside C1; P1 starts at an exterior opening and ends inside C1.
  const seriesDucts=(c1,c2)=>{
    const v2=vent(2),v1=vent(1),dm=mounts.find(m=>m.type==="driver");
    if(!v1||!v2||!dm||!dm.apertureFits)return false;
    // Reserve a modest illustrative region in front of the cone and behind
    // the motor, in addition to the measured/estimated mounting envelope.
    const {front:frontClear,rear:rearClear}=driverClearance(dm.diam,driverExcursionCm);
    const driverBoxes=mountBoxes(dm).map(b=>preferDriverDistance?{...b,driverRegion:true,driverDiameter:dm.diam}:b),driverBox=driverBoxes.at(-1);
    dm.clearance={front:frontClear,rear:rearClear};
    if(dm.at-dm.length-rearClear<c2.x-eps||dm.at+frontClear>c1.x+c1.w+eps){
      dm.depthFits=false;notes.push("Driver clearance needs at least half its frame diameter in front of the baffle and behind the motor; this assumed chamber depth does not fit.");
    }
    const wallsFor=(room,side,other,v)=>{
      const [axis,at,a,b,sign]=boundary(room,side),[lo,hi]=other?overlap(a,b,axis==="x"?other.y:other.x,axis==="x"?other.y+other.h:other.x+other.w):[a,b];
      const r=v.diam/2,span=hi-lo-2*r;if(span<0)return [];
      const hint=keepRoute?hints.get(v.id):null,preference=lanePreference(lo,hi,r,axis,lo+(hi-lo)*.5,hint);
      return laneCenters(lo,hi,r,preference.center).map(center=>{
        // Exterior P1 should not float from the middle of a wall if a
        // comparable route starts at a shared corner or hugs a side wall.
        // Rank only feasible candidates; continuity still breaks near ties.
        const cornerDistance=Math.max(0,Math.min(center-(lo+r),hi-r-center));
        const cornerRatio=cornerDistance/v.diam;
        const cornerPenalty=other?0:compactRouting?.25*cornerRatio/(1+cornerRatio):Math.min(1.35,cornerRatio*.8);
        return {axis,at,sign,center,wallDrift:(preference.flush?(compactRouting?continuityWallCost(preference.center,center,v.diam):Math.abs(center-preference.center)>eps?.45:0):0)+cornerPenalty};
      });
    };
    const routes=(room,side,other,v,items=mounts)=>wallsFor(room,side,other,v).flatMap(w=>{
      const r=v.diam/2,start=w.axis==="x"?[w.at,w.center]:[w.center,w.at];
      const d=w.axis==="x"?[w.sign,0]:[0,w.sign];
      const clear=other?segmentBox(start,addPoint(start,d,-2*r*routing.mouthClearance),r):null;
      const blocked=obstaclesIn(room,items),otherBlocked=obstaclesIn(other,items);
      if(clear&&(!inside(clear,other)||otherBlocked.some(b=>!b.airOnly&&hits(clear,b,.15))||otherBlocked.some(b=>b.minGap>0&&collides(aperturePlane(w.axis,w.at,w.center,r),b))))return [];
      const otherClear=other?forwardMouthClearance(start,[-d[0],-d[1]],r,other,otherBlocked):Infinity;if(otherClear<2*r*routing.mouthClearance-eps)return [];
      return pathCandidates(start,d,v.depth,r,room,blocked,keepRoute?hints.get(v.id):null,auditPolicy(v.id)).map(p=>{const mouthClearance=Math.min(p.mouthClearance,otherClear);const otherCost=preferDriverDistance&&other?driverDistanceCost([mouthPlane(start,d,r)],[],otherBlocked):0;return {...p,...(otherCost?{driverDistanceCost:(p.driverDistanceCost??0)+otherCost}:{}),w,clear,wallDrift:w.wallDrift,mouthClearance,mouthClearanceRatio:mouthClearance/(2*r),mouthClearanceFrom:v.id==="port1"?p.mouthClearance:w.sign===-1?p.mouthClearance:otherClear,mouthClearanceTo:v.id==="port1"?otherClear:w.sign===-1?otherClear:p.mouthClearance};});
    });
    const p2=[...routes(c2,"right",c1,v2),...routes(c1,"left",c2,v2)];
    // When both straight mouths can be accommodated, allow one duct to
    // straddle its partition, then bend once or twice inside the front box.
    {
      const r=v2.diam/2;
      for(const w of wallsFor(c1,"left",c2,v2)){
        const start=[w.at,w.center],d=[1,0];
        // The rear segment can be longer than one bore radius only up to
        // the actual rear mouth clearance. Old 40/50% guesses overshot
        // this bound for long P2 and discarded the only useful split.
        const rearCapacity=Math.min(v2.depth-r,forwardMouthClearance(start,[-d[0],-d[1]],r,c2,driverBoxes)-v2.diam*routing.mouthClearance);
        if(rearCapacity<=eps)continue;
        const oldRoute=keepRoute?hints.get(v2.id):null,oldBack=oldRoute?.back;
        const shifted=pos(oldBack)&&pos(oldRoute.length)?oldBack+v2.depth-oldRoute.length:null;
        const splits=[...new Set([...(pos(shifted)?[Math.min(shifted,rearCapacity)]:[]),...(pos(oldBack)?[Math.min(oldBack,rearCapacity)]:[]),Math.min(r,rearCapacity),rearCapacity*.5,rearCapacity*.75,rearCapacity].filter(x=>x>eps&&x<v2.depth-eps))];
        for(const back of splits){
          if(back<=eps||back>=v2.depth-r+eps)continue;
          const rear=addPoint(start,d,-back),b=segmentBox(rear,start,r),clear=segmentBox(rear,addPoint(rear,d,-2*r*routing.mouthClearance),r);
          if(![b,clear].every(box=>inside(box,c2)&&!hits(box,driverBox,.15)))continue;
          const rearClearance=forwardMouthClearance(rear,[-d[0],-d[1]],r,c2,driverBoxes);if(rearClearance<2*r*routing.mouthClearance-eps)continue;
          const rearAir=projectedAirRegions(c2,[b],v2.diam);if(rearAir.substantiveSplit){rejectProjected(v2.id,{room:c2.part.id,regions:rearAir.regions});continue;}
          // A split P2 prior path begins in C2; give the front-only points
          // to the existing retiming candidate so length can move across
          // the partition without gratuitously redrawing the front fold.
          const frontHint=oldRoute?.points?.length>=3&&oldRoute.back>eps&&Math.abs(oldRoute.points[1][0]-w.at)<1e-6?{...oldRoute,points:oldRoute.points.slice(1),length:oldRoute.length-oldRoute.back}:null;
          for(const a of pathCandidates(start,d,v2.depth-back,r,c1,driverBoxes,frontHint,auditPolicy(v2.id))){const mouthClearance=Math.min(a.mouthClearance,rearClearance);const rearCost=preferDriverDistance?driverDistanceCost([mouthPlane(rear,d,r)],[b],driverBoxes):0;p2.push({...a,...(rearCost?{driverDistanceCost:(a.driverDistanceCost??0)+rearCost}:{}),points:[rear,...a.points],boxes:[b,...a.boxes],...(a.smoothClearance?{wallGapCost:(a.wallGapCost*(v2.depth-back)+parallelWallGapCost([rear,start],c2,v2.diam)*back)/v2.depth,sharedWallQuality:{fraction:((a.sharedWallQuality?.fraction??0)*(v2.depth-back)+sharedRouteWallQuality([rear,start],r,c2).fraction*back)/v2.depth,generalFraction:((a.sharedWallQuality?.generalFraction??0)*(v2.depth-back)+sharedRouteWallQuality([rear,start],r,c2).generalFraction*back)/v2.depth,selfFraction:(a.sharedWallQuality?.selfFraction??0)*(v2.depth-back)/v2.depth}}:{}),clear,w,back,wallDrift:w.wallDrift,mouthClearance,mouthClearanceRatio:mouthClearance/(2*r),mouthClearanceFrom:rearClearance,mouthClearanceTo:a.mouthClearance});}
        }
      }
    }
    let best=null;
    const hint1=keepRoute?hints.get(v1.id):null,hint2=keepRoute?hints.get(v2.id):null;
    // P1 route cost is nonnegative, so P2's cost is a lower bound on
    // the entire pair. Search the cheapest P2 first and skip pairs that
    // mathematically cannot improve the best verified fit. This avoids
    // an expensive Cartesian route ranking on every slider input.
    const rankedP2=p2.map((a,index)=>({a,index,lower:stableRank(a,hint2)+(a.w.sign===-1?0:.01)}))
      .sort((x,y)=>x.lower-y.lower||x.index-y.index);
    for(const {a,lower,index} of rankedP2){
      if(best&&lower>best.score+eps)break;
      for(const [sideIndex,side] of ["right","top","bottom"].entries()){
        const partial=lower+(side==="right"?0:.005);
        if(best&&partial>best.score+eps)continue;
        const internal={type:"port",axis:a.w.axis,at:a.w.at,center:a.w.center,diam:v2.diam,from:c2.part.id,to:c1.part.id,boxes:a.boxes,mouth:a.mouth,clear:a.clear};
        const options=routes(c1,side,null,v1,[dm,internal]);
        const b=options.sort((x,y)=>stableRank(x,hint1)-stableRank(y,hint1))[0];
        if(!b)continue;
        const score=partial+stableRank(b,hint1);
        // Keep original traversal tie ordering even after ranked search.
        if(!best||score<best.score||(score===best.score&&(index<best.index||index===best.index&&sideIndex<best.sideIndex)))best={a,b,score,index,sideIndex};
      }
    }
    const preferPreviousExternal=best&&!preferInternalPorts&&keepRoute&&hint1?.external&&best.b.mouthClearance<(routing.mouthClearance+.35)*v1.diam;
    if(!best||preferPreviousExternal){
      // Keep a valid internal P2 and test an entire external P1 before
      // changing any chamber dimensions. Search both route sides above.
      let extBest=null;
      for(const {a,lower:rank} of rankedP2){
        if(extBest?.b.axis==="x"&&rank>extBest.score+eps)break;
        const internal={type:"port",axis:a.w.axis,at:a.w.at,center:a.w.center,diam:v2.diam,from:c2.part.id,to:c1.part.id,boxes:a.boxes,mouth:a.mouth,clear:a.clear};
        const b=outsideRoute(c1,["right","top","bottom"],v1,[dm,internal]);
        if(!b)continue;const score=rank+b.score;
        if(!extBest||b.axis==="x"&&extBest.b.axis!=="x"||b.axis===extBest.b.axis&&score<extBest.score)extBest={a,b,score};
        // P2 is ranked in order. An available side exit wins over a vertical
        // outlet even if a later P2 candidate opens up that wall.
        if(extBest?.b.axis==="x")break;
      }
      // Do not move a clean, valid internal route outside. Preserve an
      // existing clear exterior only around marginal internal-fit edits.
      if(extBest&&(!best||preferPreviousExternal))best={...extBest,external:true};
    }
    if(!best){if(disconnectedCandidates)notes.push("P2/P1: no connected 2D chamber route found; candidate ducts split the displayed air region.");return false;}
    const mountRoute=(route,v,from,to)=>{
      const {axis,at,center,sign}=route.w;
      mounts.push({type:"port",axis,at,center,diam:v.diam,length:v.depth,contact:route.contact,parallelContact:route.parallelContact,perimeter:route.perimeter,compactQuality:route.compactQuality,...(route.smoothClearance?{smoothClearance:true,wallGapCost:route.wallGapCost,sharedWallQuality:route.sharedWallQuality,preferLabyrinthPorts:route.preferLabyrinthPorts}:{}),...(route.driverDistanceCost?{driverDistanceCost:route.driverDistanceCost}:{}),airRegions:route.airRegions,minimumMouthClearance:route.minimumMouthClearance,minBendRun:route.minBendRun,mouthClearanceFrom:route.mouthClearanceFrom,mouthClearanceTo:route.mouthClearanceTo,mouthClearance:route.mouthClearance,mouthClearanceRatio:route.mouthClearanceRatio,sign:to==="air"?sign:-1,
        from,to,portPart:v,back:route.back??(to==="air"||sign===-1?v.depth:0),forward:route.back===undefined?(to==="air"||sign===-1?0:v.depth):v.depth-route.back,
        apertureFits:true,depthFits:true,routeFits:true,points:route.points,boxes:route.boxes,bends:route.bends,mouth:route.mouth,clear:route.clear});
    };
    mountRoute(best.a,v2,"chamber2","chamber1");
    if(best.external)mounts.push(placedExterior(best.b,v1,c1));else mountRoute(best.b,v1,"chamber1","air");return true;
  };
  if(BOXES.has(id)){
    const a=part(0),rot=isRotated(a);const c=a?C(0,0,-shape(a,rot).h/2,rot):null;
    if(c){
      driver(c,"left");port(0,c,"right");
      if(id==="passive-radiator")mount("passive-radiator",c,"right",null,diameter(passiveArea),0,null,.5);
    }
  }else if(FRAMES.has(id)){
    const h=id==="infinite_baffle"?Math.max(d*2,60):Math.max(d,diameter(baffleArea));
    const l=-rearDepth,r=frontDepth;
    if(id!=="unbaffled")walls.push({axis:"x",at:0,lo:-h/2,hi:h/2});
    if(frontDepth||rearDepth)walls.push({axis:"y",at:-h/2,lo:l,hi:r},{axis:"y",at:h/2,lo:l,hi:r});
    attach("driver","x",0,-h/2,h/2,d,depth,-1,null,null);
  }else if(["bp8s","bp8p","bpb","bpc"].includes(id)){
    // Upper and lower chambers meet on a common horizontal driver baffle.
    // The third chamber spans the upper outlet (and lower outlet for BP8P).
    const a=part(1),b=part(2),c=part(3);
    if(a&&b&&c){
      // If a shallow acoustic chamber cannot accept the driver on its
      // depth-facing wall, turn that chamber 90 degrees rather than drawing a
      // driver sticking out of the wall. Its entered dimensions stay exact.
      const required=d+(id==="bp8s"?(vent(2)?.diam??0)+1:0);
      const rotateA=isRotated(a,a.depth<required&&sectionHeight(a)>a.depth);
      const rotateB=isRotated(b,b.depth<required&&sectionHeight(b)>b.depth);
      const rotateC=isRotated(c),sa=shape(a,rotateA),sb=shape(b,rotateB),sc=shape(c,rotateC);
      const c1=C(1,-sa.w,-sa.h,rotateA);
      const c2=C(2,-sb.w,0,rotateB);
      const both=id==="bp8p";
      const c3=C(3,0,rectangularShared?-sa.h:both?-sc.h/2:Math.min(-sc.h,-c1.h/2),rotateC);
      driver(c2,"top",c1,.28);
      if(id==="bp8s")port(2,c2,"top",c1,.8);
      port(1,c1,"right",c3);
      if(both)port(2,c2,"right",c3);
      if(id==="bpc")port(2,c2,"right");
      port(3,c3,"right");
    }
  }else if(offsetAssembly&&OFFSET_MODELS.has(id)){
    const a=part(1),b=part(2),{offsets,firstLow,portBias}=offsetAssembly;
    if(!a||!b)return null;
    const near=[1-offsets[0]/a.depth,id==='bp6p'?offsets[1]/b.depth:1-offsets[1]/b.depth];
    const source=[firstLow[0]?near[0]*a.depth:(1-near[0])*a.depth,firstLow[1]?near[1]*b.depth:(1-near[1])*b.depth];
    const c1=C(1,-source[0],-sectionHeight(a),false),c2=C(2,-source[1],0,false);
    const lo=Math.max(c1.x,c2.x),hi=Math.min(c1.x+c1.w,c2.x+c2.w);
    if(lo>-d/2+eps||hi<d/2-eps)return null;
    driver(c2,'top',c1,-lo/(hi-lo));
    const dm=mounts.find(m=>m.type==='driver');if(!dm||Math.abs(dm.center)>eps||!dm.apertureFits||!dm.depthFits||!dm.routeFits)return null;
    c1.offsetNearCm=near[0]*a.depth;c2.offsetNearCm=near[1]*b.depth;
    c1.offsetFirstEnd=firstLow[0]?'low':'high';c2.offsetFirstEnd=firstLow[1]?'low':'high';
    if(id==='bp6s'){
      const left1=firstLow[0]?c1.x+c1.w:c1.x,left2=firstLow[1]?c2.x:c2.x+c2.w;
      const target=Math.min(hi,Math.max(lo,(left1+left2)/2)),bias=(target-lo)/(hi-lo);
      port(2,c2,'top',c1,(bias+portBias)/2);
    }
    // External mouths are at the actual modeled first/last end when the
    // straight/folded route fits. No relocation of the source to make room.
    port(1,c1,firstLow[0]?'left':'right');
    if(id==='bp6p')port(2,c2,firstLow[1]?'right':'left');
  }else if(["bp4","bp6p","bp6s","bpa","dbr","abc"].includes(id)){
    const a=part(1),b=part(2);
    if(a&&b){
      if(id==="dbr"||id==="abc"){
        const ra=isRotated(a),rb=isRotated(b),sa=shape(a,ra),sb=shape(b,rb);
        const c1=C(1,0,-sa.h/2,ra),c2=C(2,sa.w,-sb.h/2,rb);
        driver(c1,"left",null,.35);
        port(id==="abc"?3:1,c1,"right",c2);
        if(id==="abc")port(1,c1,"bottom",null,.6);
        port(2,c2,"right");
      }else{
        const ra=isRotated(a),rb=isRotated(b),sa=shape(a,ra),sb=shape(b,rb);
        const c2=C(2,-sb.w,alignY.chamber2??-sb.h/2,rb),c1=C(1,0,alignY.chamber1??-sa.h/2,ra);
        // Motor in Chamber 2, cone firing into Chamber 1.
        driver(c2,"right",c1,id==="bp6s"||id==="bpa"?.3:.5);
        if(id==="bp6s"){
          if(!seriesDucts(c1,c2)){
            // Preserve the natural modeled chamber. A rear mouth on this
            // partition cannot meet the requested clearance if its entire
            // chamber is shorter than the aperture itself and the clear run.
            // Do not let the invalid fallback masquerade as a folded cavity.
            const p2=vent(2),required=p2?.diam*routing.mouthClearance;
            if(p2&&c2.w<Math.min(required,p2.diam)-eps)notes.push(`P2 mouth clearance: C2's available depth ${c2.w.toFixed(2)} cm is less than the requested ${required.toFixed(2)} cm forward clearance; no full-bore turn fits this axial section.`);
            port(2,c2,"right",c1,.82);port(1,c1,"right");
            for(const m of mounts.filter(m=>m.type==="port"&&!m.external))m.routeFits=false;
            notes.push("No clear series duct arrangement with half-frame-diameter port separation found in this assumed section; dashed ducts are not a valid cabinet route.");
          }
        }else{
          if(id==="bpa")port(3,c2,"right",c1,.82);
          port(1,c1,"right");
        }
        if(id==="bp6p"||id==="bpa")port(2,c2,"left");
      }
    }
  }else return null;
  // Independently audit all installed internal ducts together in their host
  // chamber. P2 split placements and multiple ports must not create an
  // isolated positive-area pocket in the actual displayed cut plane. This
  // is a projection constraint, not proof of a blocked 3D acoustic cavity.
  const projectedAirAudit={};
  for(const room of chambers){
    const ducts=mounts.filter(m=>m.type==="port"&&m.routeFits&&m.apertureFits&&m.depthFits&&!m.external&&m.boxes?.length&&(m.from===room.part.id||m.to===room.part.id));
    if(!ducts.length)continue;
    const audit=projectedAirRegions(room,ducts.flatMap(m=>m.boxes),Math.min(...ducts.map(m=>m.diam)));projectedAirAudit[room.part.id]=audit;
    if(audit.substantiveSplit){for(const m of ducts)m.routeFits=false;notes.push(`${room.part.label}: no connected 2D chamber route; projected internal ducts divide the displayed air into ${audit.regions} regions.`);}
  }
  // Union coincident wall intervals and remove the physical aperture for each
  // attached driver/dia/vent. A shared partition is drawn only once.
  const runs=new Map();
  for(const w of walls){
    const k=key(w.axis,w.at);if(!runs.has(k))runs.set(k,[]);runs.get(k).push(w);
  }
  const boards=[];
  for(const ws of runs.values()){
    const {axis,at}=ws[0],merged=[];
    for(const {lo,hi} of ws.sort((a,b)=>a.lo-b.lo)){
      if(merged.length&&lo<=merged.at(-1)[1]+eps)merged.at(-1)[1]=Math.max(hi,merged.at(-1)[1]);
      else merged.push([lo,hi]);
    }
    const holes=mounts.filter(m=>m.apertureFits&&(m.type!=="port"||m.routeFits&&m.depthFits)&&m.axis===axis&&Math.abs(m.at-at)<eps).map(m=>[m.center-m.diam/2,m.center+m.diam/2]).sort((a,b)=>a[0]-b[0]);
    for(const [lo,hi] of merged){
      let start=lo;
      for(const [a,b] of holes){if(b<=start||a>=hi)continue;if(a>start)boards.push({axis,at,lo:start,hi:a});start=Math.max(start,b);}
      if(start<hi)boards.push({axis,at,lo:start,hi});
    }
  }
  const points=[];
  const pt=(axis,at,u,v)=>axis==="x"?[at+u,v]:[v,at+u];
  for(const c of chambers)points.push([c.x,c.y],[c.x+c.w,c.y+c.h]);
  for(const w of boards)points.push(pt(w.axis,w.at,0,w.lo),pt(w.axis,w.at,0,w.hi));
  for(const m of mounts){
    if(m.points){for(const b of m.boxes)points.push([b.x0,b.y0],[b.x1,b.y1]);continue;}
    for(const u of [m.sign*m.back,-m.sign*m.forward])for(const v of [m.center-m.diam/2,m.center+m.diam/2])points.push(pt(m.axis,m.at,u,v));
  }
  if(!points.length)points.push([0,0],[1,1]);
  const minX=Math.min(...points.map(p=>p[0])),maxX=Math.max(...points.map(p=>p[0]));
  const minY=Math.min(...points.map(p=>p[1])),maxY=Math.max(...points.map(p=>p[1]));
  const W=500,scale=Math.min(8,440/Math.max(1,maxX-minX),220/Math.max(1,maxY-minY));
  const H=Math.max(108,(maxY-minY)*scale+52);
  return {mode:"cabinet",W,H,scale,chambers,mounts,boards,portGap,routing,rectangularShared,preferLabyrinthPorts,variableSectionWidths:rectangularShared&&new Set(chambers.map(c=>Math.round(c.part.sectionWidth*1e6))).size>1,notes:[...new Set(notes)],assumedWidth,
    projectedAirAudit,projectedAirFailures,offsetX:(W-(maxX-minX)*scale)/2-minX*scale,offsetY:(H-(maxY-minY)*scale)/2-minY*scale};
}

export function drawDirectSizeModel(model,layout,id,{lengthLabel,areaLabel,volumeLabel,acousticOffsets=[],showEndSections=true,projectionCacheKey=null}){
  if(!layout)return false;
  if(layout.offsetProjection)return drawOffsetBandpassProjection(model,layout.offsetProjection,{lengthLabel,areaLabel,volumeLabel,svg,routeCandidates:pathCandidates,outsideCandidate:externalPortRoute,projectionCacheKey});
  const {W,H,scale:s,offsetX:ox,offsetY:oy}=layout;
  const x=v=>ox+v*s,y=v=>oy+v*s;
  const paint=(tag,attrs,text)=>{const n=svg(tag,attrs,text);model.append(n);return n;};
  const title=(node,t)=>node.append(svg("title",{},t));
  // The native dimensions are already in the editor. Preserve an accessible
  // description without a hover box covering the schematic.
  const describe=(node,t)=>node.setAttribute("aria-label",t);
  const point=(m,u,v)=>m.axis==="x"?[x(m.at+m.sign*u),y(m.center+v)]:[x(m.center+v),y(m.at+m.sign*u)];
  const line=(a,b,cls,attrs={})=>paint("line",{x1:a[0],y1:a[1],x2:b[0],y2:b[1],class:cls,...attrs});
  const pendingPortLabels=[],portLabelBoxes=[];
  const portName=m=>m.portPart.id==="rearport"?"P1":m.portPart.id.replace("port","P");
  function labelPort(m,segments){
    const span=m.diam*s,txt=portName(m),font=Math.min(13,Math.max(9,span-3));

    const lengths=segments.map(([a,b])=>Math.hypot(b[0]-a[0],b[1]-a[1]));
    const halfway=lengths.reduce((a,b)=>a+b,0)/2;
    let traveled=0;
    const candidates=segments.map(([a,b],i)=>{
      const horizontal=Math.abs(b[0]-a[0])>=Math.abs(b[1]-a[1]),len=lengths[i];
      const clearance=horizontal?(font*(txt.length*.59)+6)/2:(font+2)/2;
      const lo=Math.min(len/2,clearance),along=Math.max(lo,Math.min(len-lo,halfway-traveled)),t=len>0?along/len:.5;
      const p={x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,width:horizontal?len:span,height:horizontal?span:len,len,distance:Math.abs(traveled+along-halfway)};
      traveled+=len;return p;
    }).filter(p=>p.width>=font*(txt.length*.59)+6&&p.height>=font+2).sort((a,b)=>a.distance-b.distance||b.len-a.len);
    if(!candidates.length){
      let travelled=0,mid=null;
      for(const [i,[a,b]] of segments.entries()){const len=lengths[i];if(travelled+len>=halfway&&!mid){const t=len?(halfway-travelled)/len:0;mid={x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t};}travelled+=len;}
      if(mid)pendingPortLabels.push({m,mid,txt,font:Math.max(9,font)});
      return;
    }
    const p=candidates[0];portLabelBoxes.push({x0:p.x-font*.38*txt.length-2,x1:p.x+font*.38*txt.length+2,y0:p.y-font*.65,y1:p.y+font*.65});
    paint("text",{x:p.x,y:p.y,class:"hr-direct-port-label","text-anchor":"middle","dominant-baseline":"central","data-label-for":m.portPart.id,"data-label-placement":p.distance<1e-6?"center":"nearest-segment",style:"--port-label-size:"+font+"px"},txt);
  }

  for(const c of layout.chambers){
    const {part:p}=c;
    const node=paint("rect",{x:x(c.x),y:y(c.y),width:c.w*s,height:c.h*s,class:"hr-direct-chamber",
      "data-component":p.id,"data-depth-cm":p.depth,"data-diameter-cm":p.diam,
      "data-section-height-cm":p.sectionHeight??p.diam,"data-section-width-cm":p.sectionWidth??p.diam,
      "data-volume-litres":p.volume,...(layout.projectedAirAudit?.[p.id]?{"data-projected-air-regions":layout.projectedAirAudit[p.id].regions,"data-projected-narrow-air-area-cm2":layout.projectedAirAudit[p.id].narrowArea,"data-projected-isolated-air-area-cm2":layout.projectedAirAudit[p.id].isolatedArea,"data-projected-substantive-split":layout.projectedAirAudit[p.id].substantiveSplit}:{}),...(pos(p.grossVolume)?{"data-gross-volume-litres":p.grossVolume,"data-port-displacement-litres":p.portDisplacement,"data-net-equivalent-diameter-cm":diameter(p.volume*1000/p.depth)}:{}),...(layout.offsetAssembly?{"data-modeled-near-depth-cm":c.offsetNearCm,"data-native-first-end":c.offsetFirstEnd,"data-shared-source-axis-cm":0}:{}),...(p.enteredDepth?{"data-entered-depth-cm":p.enteredDepth}:{}),"data-rotated":c.rotated?"true":"false"});
    describe(node,p.label+": "+volumeLabel(p.volume)+" · "+lengthLabel(p.depth)+" deep · cross-section "+lengthLabel(p.sectionWidth??p.diam)+" × "+lengthLabel(p.sectionHeight??p.diam)+(p.enteredDepth?" (auto preview only; modeled "+lengthLabel(p.enteredDepth)+")":""));
  }
  for(const m of layout.mounts){
    const r=m.diam/2,meta={"data-component":m.portPart?.id??m.type,"data-diameter-cm":m.diam,"data-depth-cm":m.length,
      "data-mounted-from":m.from,"data-mounted-to":m.to,...(m.type==="port"?{"data-port-separation-cm":layout.portGap,...(layout.grossVolumeAccounted?{"data-chamber-displacement":JSON.stringify(layout.portDisplacement?.[m.portPart?.id]??{})}:{}),...(pos(m.mouthClearance)?{"data-forward-mouth-clearance-cm":m.mouthClearance,"data-mouth-clearance-ratio":m.mouthClearanceRatio,...(pos(m.minimumMouthClearance)?{"data-mouth-clearance-required-cm":m.minimumMouthClearance}:{}),...(Number.isFinite(m.mouthClearanceFrom)?{"data-mouth-clearance-from-cm":m.mouthClearanceFrom}:{}),...(Number.isFinite(m.mouthClearanceTo)?{"data-mouth-clearance-to-cm":m.mouthClearanceTo}:{})}:{})}:{}),"data-wall-axis":m.axis,"data-wall-at":m.at,"data-wall-center":m.center,
      "data-aperture-fits":String(m.apertureFits),"data-depth-fits":String(m.depthFits),"data-route-fits":String(m.routeFits),
      "data-port-back-cm":m.back,...(m.external?{"data-external-port":"true","data-external-outward-cm":m.externalExtent}:{}),"data-port-forward-cm":m.forward,"data-mount-direction":m.sign,...(m.clearance?{"data-front-clearance-cm":m.clearance.front,"data-rear-clearance-cm":m.clearance.rear}:{}),...(m.points?{"data-centerline-cm":JSON.stringify(m.points),"data-bends":m.bends,...(m.compactQuality?{"data-compact-residual-penalty":m.compactQuality.penalty,"data-compact-duct-density":m.compactQuality.density,"data-compact-free-rectangle":m.compactQuality.rectangle}:{}),"data-footprint-cm":JSON.stringify(m.boxes)}:{}),
      class:(!m.apertureFits||!m.depthFits||!m.routeFits)?"hr-direct-mount-unfitted":""};
    const g=paint("g",meta);
    const add=(tag,attrs)=>{const n=svg(tag,attrs);g.append(n);return n;};
    const shape=(points,cls)=>add("polygon",{points:points.map(([u,v])=>point(m,u,v).join(",")).join(" "),class:cls});
    const rail=(a,b,cls)=>{const p=point(m,...a),q=point(m,...b);add("line",{x1:p[0],y1:p[1],x2:q[0],y2:q[1],class:cls});};
    if(m.type==="port"&&m.points){
      // Draw the actual mitred duct as a filled path with the two rails;
      // butt ends deliberately leave both mouths open.
      const path=m.points.map(([a,b],i)=>(i?"L":"M")+x(a)+","+y(b)).join(" ");
      if(!m.routeFits||!m.apertureFits||!m.depthFits)g.setAttribute("data-unfitted-duct-outline","true");
      add("path",{d:path,class:"hr-direct-duct-air",fill:"none","stroke-width":m.diam*s,"stroke-linejoin":"miter","stroke-linecap":"butt"});
      let shared=0;const paintedRails=new Map();
      const dirs=m.points.slice(1).map((p,i)=>[Math.sign(p[0]-m.points[i][0]),Math.sign(p[1]-m.points[i][1])]);
      for(const sign of [-1,1]){
        const railPoints=m.points.map((p,i)=>{
          const prev=dirs[Math.max(0,i-1)],next=dirs[Math.min(dirs.length-1,i)];
          const a=cw(prev),b=cw(next),same=prev[0]===next[0]&&prev[1]===next[1];
          return [p[0]+sign*r*(same?a[0]:a[0]+b[0]),p[1]+sign*r*(same?a[1]:a[1]+b[1])];
        });
        for(let i=1;i<railPoints.length;i++){
          const a=railPoints[i-1],b=railPoints[i];
          const axis=Math.abs(a[0]-b[0])<eps?"x":"y",at=axis==="x"?a[0]:a[1];
          const t=axis==="x"?1:0,lo=Math.min(a[t],b[t]),hi=Math.max(a[t],b[t]);
          if(hi-lo<eps)continue;
          let intervals=[[lo,hi]];
          for(const w of layout.boards.filter(w=>w.axis===axis&&Math.abs(w.at-at)<eps)){
            const before=intervals.reduce((n,[l,h])=>n+h-l,0);
            intervals=intervals.flatMap(([l,h])=>w.hi<=l+eps||w.lo>=h-eps?[[l,h]]:[[l,Math.min(h,w.lo)],[Math.max(l,w.hi),h]].filter(([u,v])=>v-u>eps));
            if(intervals.reduce((n,[l,h])=>n+h-l,0)<before-eps)shared++;
          }
          const railKey=axis+":"+Math.round(at*1e6),prior=paintedRails.get(railKey)||[];
          for(const [l0,h0] of prior)intervals=intervals.flatMap(([l,h])=>h0<=l+eps||l0>=h-eps?[[l,h]]:[[l,Math.min(h,l0)],[Math.max(l,h0),h]].filter(([u,v])=>v-u>eps));
          for(const [l,h] of intervals)add("line",{x1:x(axis==="x"?at:l),y1:y(axis==="x"?l:at),x2:x(axis==="x"?at:h),y2:y(axis==="x"?h:at),class:"hr-direct-wall","data-duct-rail":"true"});
          paintedRails.set(railKey,[...prior,...intervals]);
        }
      }
      g.setAttribute("data-shared-wall-rails",String(shared));
      labelPort(m,m.points.slice(1).map((p,i)=>[[x(m.points[i][0]),y(m.points[i][1])],[x(p[0]),y(p[1])]]));
      describe(g,m.portPart.label+": "+areaLabel(m.portPart.area)+" × "+lengthLabel(m.length)+" centreline, "+m.bends+" bends");
    }else if(m.type==="port"){
      const a=-m.forward,b=m.back;
      if(!m.routeFits||!m.apertureFits||!m.depthFits)g.setAttribute("data-unfitted-duct-outline","true");
      shape([[a,-r],[b,-r],[b,r],[a,r]],"hr-direct-port-air");
      rail([a,-r],[b,-r],"hr-direct-wall");rail([a,r],[b,r],"hr-direct-wall");
      describe(g,m.portPart.label+": "+areaLabel(m.portPart.area)+" × "+lengthLabel(m.length));
      labelPort(m,[[point(m,a,0),point(m,b,0)]]);
    }else if(m.type==="driver"){
      const l=m.length;
      // Technical cutaway uses exactly the same mounting plane, diameter
      // and depth as the physical solver; no art-driven geometry changes.
      drawDriverProfile(g,(u,v)=>point(m,u*l,v*r),svg);
      describe(g,"Driver · nominal diameter "+lengthLabel(m.diam)+" · mounting depth "+lengthLabel(m.length));
    }else{
      rail([0,-r],[0,r],"hr-direct-driver-rim");
      describe(g,"Passive radiator · "+lengthLabel(m.diam)+" equivalent diameter");

    }
  }
  // Draw cabinet boards above duct fills. Coincident rails were omitted,
  // so a perimeter port actually uses the board rather than a second wall.
  for(const w of layout.boards){
    const a=w.axis==="x"?[x(w.at),y(w.lo)]:[x(w.lo),y(w.at)],b=w.axis==="x"?[x(w.at),y(w.hi)]:[x(w.hi),y(w.at)];
    line(a,b,"hr-direct-wall",{"data-wall-axis":w.axis,"data-wall-at":w.at,"data-wall-lo":w.lo,"data-wall-hi":w.hi});
  }
  // Paint labels into actual clear air pockets; use a small external label
  // only if a physically cramped chamber leaves no unobstructed air.
  const occupied=[];
  for(const m of layout.mounts){
    if(m.points&&m.boxes){
      for(const b of m.boxes)occupied.push({x0:x(b.x0),x1:x(b.x1),y0:y(b.y0),y1:y(b.y1)});
    }else{
      const a=m.type==="driver"?0:-m.forward,b=m.type==="driver"?m.length:m.back,r=m.diam/2;
      const ps=[point(m,a,-r),point(m,a,r),point(m,b,-r),point(m,b,r)];
      occupied.push({x0:Math.min(...ps.map(p=>p[0])),x1:Math.max(...ps.map(p=>p[0])),y0:Math.min(...ps.map(p=>p[1])),y1:Math.max(...ps.map(p=>p[1]))});
    }
  }
  const chamberRects=layout.chambers.map(c=>({x0:x(c.x),x1:x(c.x+c.w),y0:y(c.y),y1:y(c.y+c.h)}));
  const overlaps=(a,b)=>a.x0<b.x1&&a.x1>b.x0&&a.y0<b.y1&&a.y1>b.y0;
  // At a very narrow port, retain its identity with a nearby label and a
  // single leader only if it cannot fit inside its own duct. Avoid all
  // driver/duct footprints and reserve the label before chamber placement.
  for(const item of pendingPortLabels){
    const {m,mid,txt,font}=item,hw=font*.38*txt.length+2,hh=font*.6+2;
    const bbox=(px,py)=>({px,py,x0:px-hw,x1:px+hw,y0:py-hh,y1:py+hh});
    let found=null;
    for(const radius of [Math.max(12,m.diam*s*.5+9),20,28,36,45,55]){
      for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0],[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]]){
        const b=bbox(mid.x+dx*radius,mid.y+dy*radius);
        if(b.x0<3||b.x1>W-3||b.y0<3||b.y1>H-3||[...occupied,...portLabelBoxes].some(a=>overlaps(a,b)))continue;
        found=b;break;
      }if(found)break;
    }
    if(!found)continue;
    const dx=found.px-mid.x,dy=found.py-mid.y,d=Math.max(1,Math.hypot(dx,dy)),gap=Math.abs(dx/d)*hw+Math.abs(dy/d)*hh;
    line([mid.x,mid.y],[found.px-dx/d*gap,found.py-dy/d*gap],"hr-direct-label-leader");
    paint("text",{x:found.px,y:found.py,class:"hr-direct-port-label hr-direct-external-label","text-anchor":"middle","dominant-baseline":"central","data-label-for":m.portPart.id,"data-label-placement":"leader",style:"--port-label-size:"+font+"px"},txt);
    portLabelBoxes.push(found);
  }
  occupied.push(...portLabelBoxes);
  // Candidate largest unoccupied rectangle inside the chamber. Enumerate
  // possible x spans from the chamber/obstacle edges, then subtract the
  // vertical intervals occupied by every structure intersecting that span.
  const freeAirCenter=(box,blocked,hw,hh)=>{
    const clips=blocked.map(a=>({x0:Math.max(a.x0,box.x0),x1:Math.min(a.x1,box.x1),y0:Math.max(a.y0,box.y0),y1:Math.min(a.y1,box.y1)})).filter(a=>a.x1>a.x0&&a.y1>a.y0);
    const xs=[...new Set([box.x0,box.x1,...clips.flatMap(v=>[v.x0,v.x1])])].sort((a,b)=>a-b);
    let best=null;const cx=(box.x0+box.x1)/2,cy=(box.y0+box.y1)/2;
    for(let i=0;i<xs.length;i++)for(let j=i+1;j<xs.length;j++){
      const a=xs[i],b=xs[j];if(b-a<2*hw)continue;
      let gaps=[[box.y0,box.y1]];
      for(const c of clips.filter(c=>c.x0<b&&c.x1>a))gaps=gaps.flatMap(([lo,hi])=>c.y0>=hi||c.y1<=lo?[[lo,hi]]:[[lo,Math.min(c.y0,hi)],[Math.max(lo,c.y1),hi]].filter(([u,v])=>v>u));
      for(const [u,v] of gaps){if(v-u<2*hh)continue;
        const px=(a+b)/2,py=(u+v)/2,score=(b-a)*(v-u),distance=Math.hypot(px-cx,py-cy);
        if(!best||score>best.score+1e-5||Math.abs(score-best.score)<1e-5&&distance<best.distance)best={px,py,score,distance};
      }
    }return best;
  };
  for(const c of layout.chambers){
    const txt=c.part.label.replace(/^Chamber (\d+)$/,"C$1").replace(/^Rear chamber$/,"C1").replace(/^Throat chamber$/,"C1");
    const font=14,halfW=font*.32*txt.length+3,halfH=font*.57+2;
    const left=x(c.x),right=x(c.x+c.w),top=y(c.y),bottom=y(c.y+c.h);
    const cy=(top+bottom)/2,cx=(left+right)/2,ys=[cy,top+halfH+3,bottom-halfH-3],xs=[cx,left+halfW+4,right-halfW-4];
    const rect=(px,py)=>({px,py,x0:px-halfW,x1:px+halfW,y0:py-halfH,y1:py+halfH});
    const clear=b=>b.x0>=left+1&&b.x1<=right-1&&b.y0>=top+1&&b.y1<=bottom-1&&!occupied.some(a=>overlaps(a,b));
    let p=rect(cx,cy);
    if(!clear(p)){
      const free=freeAirCenter({x0:left+2,x1:right-2,y0:top+2,y1:bottom-2},occupied,halfW,halfH);
      p=free?rect(free.px,free.py):null;
      if(!p||!clear(p))p=ys.flatMap(py=>xs.map(px=>rect(px,py))).sort((a,b)=>Math.hypot(a.px-cx,a.py-cy)-Math.hypot(b.px-cx,b.py-cy)).find(clear);
    }
    let external=false;
    if(!p){
      const cx=(left+right)/2,cy=(top+bottom)/2;
      const outside=[
        {...rect(cx,bottom+halfH+5),anchor:[cx,bottom],end:[cx,bottom+5]},
        {...rect(cx,top-halfH-5),anchor:[cx,top],end:[cx,top-5]},
        {...rect(left-halfW-5,cy),anchor:[left,cy],end:[left-5,cy]},
        {...rect(right+halfW+5,cy),anchor:[right,cy],end:[right+5,cy]}
      ];
      p=outside.find(b=>b.x0>=3&&b.x1<=W-3&&b.y0>=3&&b.y1<=H-3&&![...occupied,...chamberRects].some(a=>overlaps(a,b)));
      if(p){external=true;line(p.anchor,p.end,"hr-direct-label-leader");}
    }
    if(!p)continue;
    paint("text",{x:p.px,y:p.py,class:"hr-direct-chamber-label"+(external?" hr-direct-external-label":""),"text-anchor":"middle","dominant-baseline":"central","data-label-for":c.part.id,"data-label-placement":external?"leader":Math.hypot(p.px-cx,p.py-cy)<1e-6?"center":"nearest-air"},txt);
    occupied.push(p);
  }
  let endY=H;
  // Preserve the true side view when width changes perpendicular to it.
  // End-section rectangles depict assumed internal chamber cross-sections
  // with the SAME inset scale, never individually stretched to fit.
  if(showEndSections&&(layout.chambers.length>=3||(layout.compactCabinet&&layout.chambers.length>=2&&layout.chambers.some(c=>pos(c.part.sectionWidth)))||layout.grossWidthCorrected)){
    const parts=layout.chambers.map(c=>({part:c.part,w:c.part.sectionWidth??c.part.diam,h:c.part.sectionHeight??c.part.diam,rectangular:pos(c.part.sectionWidth)&&pos(c.part.sectionHeight)})).filter(p=>pos(p.w)&&pos(p.h));
    if(parts.length){
      const top=endY-14,step=(W-48)/parts.length;
      const crossScale=Math.min(s,(step-18)/Math.max(...parts.map(p=>p.w)),60/Math.max(...parts.map(p=>p.h)));
      const maxHeight=Math.max(...parts.map(p=>p.h))*crossScale;
      parts.forEach((p,i)=>{
        const cx=24+step*(i+.5),cy=top+14+maxHeight/2;
        const g=paint("g",{"data-chamber-end-section":p.part.id,"data-section-width-cm":p.w,"data-section-height-cm":p.h,"data-section-scale":crossScale});
        if(p.rectangular)g.append(svg("rect",{x:cx-p.w*crossScale/2,y:cy-p.h*crossScale/2,width:p.w*crossScale,height:p.h*crossScale,class:"hr-direct-inset-section"}));
        else g.append(svg("ellipse",{cx,cy,rx:p.w*crossScale/2,ry:p.h*crossScale/2,class:"hr-direct-inset-section"}));
        g.append(svg("text",{x:cx,y:top+14+maxHeight+14,class:"hr-direct-inset-label","text-anchor":"middle"},p.part.label.replace(/^Chamber (\d+)$/,"C$1")));
        const label=p.part.label.replace(/^Chamber (\d+)$/,"C$1");
        title(g,label+" · "+lengthLabel(p.w)+" × "+lengthLabel(p.h));
      });
      endY=top+14+maxHeight+24;
    }
  }
  model.setAttribute("viewBox",`0 0 ${W} ${endY}`);
  model.setAttribute("data-size-scale",String(s));
  model.setAttribute("data-mouth-clearance-multiple",String(layout.routing?.mouthClearance??normalizePortRouting().mouthClearance));
  model.setAttribute("data-minimum-bend-run-multiple",String(layout.routing?.bendRun??1));
  if(layout.compactCabinet){model.setAttribute("data-compact-cabinet","true");model.setAttribute("data-envelope-waste",String(cabinetEnvelopeWaste(layout)));}
  if(layout.offsetAssembly)model.setAttribute("data-offset-assembly","fitted");
  if(layout.grossVolumeAccounted!==undefined)model.setAttribute("data-gross-volume-accounted",String(layout.grossVolumeAccounted));
  model.setAttribute("data-cabinet-assumption",layout.assumedWidth===null?"equivalent-circular":"rectangular");
  if(layout.autoLayout)model.setAttribute("data-preview-auto-layout","true");
  return endY;
}
