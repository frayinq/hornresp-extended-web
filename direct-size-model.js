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
const hits=(a,b,margin=0)=>a.x0<b.x1+margin-eps&&a.x1>b.x0-margin+eps&&a.y0<b.y1+margin-eps&&a.y1>b.y0-margin+eps;
const inside=(b,c)=>b.x0>=c.x-eps&&b.x1<=c.x+c.w+eps&&b.y0>=c.y-eps&&b.y1<=c.y+c.h+eps;
const segmentBox=(a,b,r)=>a[0]===b[0]?rect(a[0]-r,a[0]+r,Math.min(a[1],b[1]),Math.max(a[1],b[1])):rect(Math.min(a[0],b[0]),Math.max(a[0],b[0]),a[1]-r,a[1]+r);
const addPoint=(p,d,l)=>[p[0]+d[0]*l,p[1]+d[1]*l];
const cw=d=>[-d[1],d[0]], ccw=d=>[d[1],-d[0]];
const runLength=points=>points.slice(1).reduce((n,p,i)=>n+Math.abs(p[0]-points[i][0])+Math.abs(p[1]-points[i][1]),0);
function pathCandidates(start,direction,length,r,room,blocked){
  const all=[];
  const make=(dirs,lengths)=>{
    if(lengths.some((l,i)=>l<(dirs.length===1?eps:(i===0||i===dirs.length-1?r:2*r))-eps))return;
    const points=[start];dirs.forEach((d,i)=>points.push(addPoint(points.at(-1),d,lengths[i])));
    const boxes=points.slice(1).map((b,i)=>segmentBox(points[i],b,r));
    for(const [x,y] of points.slice(1,-1))boxes.push(rect(x-r,x+r,y-r,y+r));
    // A mouth must not discharge directly against a wall or another body.
    const last=points.at(-1),mouth=segmentBox(last,addPoint(last,dirs.at(-1),r),r);
    if(![...boxes,mouth].every(b=>inside(b,room)&&blocked.every(o=>!hits(b,o,.15))))return;
    if(boxes.slice(0,dirs.length).some((b,i)=>boxes.slice(i+2,dirs.length).some(c=>hits(b,c))))return;
    all.push({points,boxes,mouth,bends:dirs.length-1,length:runLength(points)});
  };
  make([direction],[length]);
  for(const turn of [cw,ccw]){
    const d2=turn(direction);
    for(const f of [.25,.33,.4,.5,.6,.67,.75]){
      make([direction,d2],[length*f,length*(1-f)]);
      for(const g of [.25,.4,.5,.6,.75])for(const d3 of [cw(d2),ccw(d2)])make([direction,d2,d3],[length*f,length*(1-f)*g,length*(1-f)*(1-g)]);
    }
  }
  return all.sort((a,b)=>a.bends-b.bends);
}
export function directSizeLayout(input){
  if(input.id==="bp6s"&&input.autoLayout){
    const chambers=input.parts.filter(p=>p.kind==="chamber"||/^chamber\d+$/.test(p.id));
    const d=pos(input.driverDimensions?.diameter)?input.driverDimensions.diameter:diameter(input.driverArea)*1.2;
    const largestPort=Math.max(0,...input.parts.filter(p=>p.kind==="port"||/port/.test(p.id)).map(p=>p.diam||0));
    if(chambers.length===2&&chambers.every(p=>pos(p.volume))){
      // Both chambers share the same rectangular cross-section. Select a
      // compact candidate, then derive each preview depth from V / (W × H).
      // No solver parameter (including driver offsets) is mutated.
      const w0=Math.max(d,largestPort,1),h0=Math.max(d+largestPort+2,largestPort*2+2,1);
      const candidates=[];
      for(const wf of [1.03,1.15,1.3,1.5,1.85])for(const hf of [1,1.1,1.25,1.5,1.8]){
        const width=w0*wf,height=h0*hf;
        const parts=input.parts.map(p=>chambers.includes(p)?{...p,enteredDepth:p.depth,depth:p.volume*1000/(width*height),sectionWidth:width,sectionHeight:height}:p);
        const candidate=layoutCandidate({...input,parts},{assumedWidth:width});
        if(candidate){candidate.autoLayout=true;candidates.push(candidate);}
        if(candidate&&!candidate.notes.length)return candidate;
      }
      if(candidates.length)return candidates.sort((a,b)=>a.notes.length-b.notes.length||a.mounts.filter(m=>!m.apertureFits||!m.routeFits||!m.depthFits).length-b.mounts.filter(m=>!m.apertureFits||!m.routeFits||!m.depthFits).length)[0];
    }
  }
  const first=layoutCandidate(input,{});
  if(!first || (!first.notes.length&&input.id!=="bp6s")) return first;
  const chamberParts=input.parts.filter(p=>p.kind==="chamber" || p.id==="rearchamber" || /^chamber\d+$/.test(p.id));
  const diameterDriver=pos(input.driverDimensions?.diameter)?input.driverDimensions.diameter:diameter(input.driverArea)*1.2;
  const largestPort=Math.max(0,...input.parts.filter(p=>p.kind==="port"||/port/.test(p.id)).map(p=>p.diam||0),diameter(input.passiveArea));
  const minWidth=Math.max(diameterDriver,largestPort,1);
  let best=first;
  const score=l=>l.notes.length*1e6+l.mounts.filter(m=>!m.apertureFits).length*1e7+l.mounts.filter(m=>!m.depthFits||!m.routeFits).length*1e5;
  // Acoustic depth and area do not uniquely specify a cabinet cross-section.
  // Try alternative rectangular sections only when the equivalent round
  // sections cannot accommodate the mounts. A common assumed internal width
  // preserves every chamber volume (height = V / depth / width).
  const widths=input.id==="bp6s"?[minWidth,minWidth*1.1,minWidth*1.25,minWidth*1.5,minWidth*2,null]:[null,minWidth,minWidth*1.1,minWidth*1.25,minWidth*1.5,minWidth*2,Math.max(minWidth,...chamberParts.map(p=>p.diam))];
  for(const width of new Set(widths)){
    const parts=width===null?input.parts:input.parts.map(p=>chamberParts.includes(p)?{
      ...p,sectionWidth:width,sectionHeight:(p.volume*1000/p.depth)/width
    }:p);
    // Rotate complete sections rather than stretching them; retain original
    // depth, volume and area in each model, regardless of drawing placement.
    for(let mask=0;mask<(input.id==="bp6s"?1:2**Math.min(chamberParts.length,3));mask++){
      const rotate=Object.fromEntries(chamberParts.map((p,i)=>[p.id,!!(mask&(1<<i))]));
      const cand=layoutCandidate({...input,parts},{rotate,assumedWidth:width});
      if(cand&&(score(cand)<score(best)||(score(cand)===score(best)&&input.id==="bp6s"&&best.assumedWidth===null)))best=cand;
      if(!best.notes.length)return best;
    }
  }
  return best;
}
function layoutCandidate({id,parts,driverArea,driverDimensions={},passiveArea=0,baffleArea=0,frontDepth=0,rearDepth=0},{rotate={},assumedWidth=null}={}){
  const d=pos(driverDimensions.diameter)?driverDimensions.diameter:diameter(driverArea)*1.2;
  const depth=pos(driverDimensions.depth)?driverDimensions.depth:d*.45;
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
  const attach=(type,axis,at,lo,hi,diam,length,sign,from,to,portPart=null,side=.5)=>{
    if(!pos(diam))return;
    const span=Math.max(0,hi-lo);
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
    const wallConflicts=mounts.filter(m=>m.apertureFits&&m.axis===axis&&Math.abs(m.at-at)<eps)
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
    const routeFits=apertureFits&&!!clearSlots.length;
    const center=clearSlots[0]??wallSlots[0]??preferred;
    if(apertureFits&&!routeFits)notes.push((portPart?.label||type)+": overlaps another component in this section; needs repositioning or a different cut plane.");
    mounts.push({type,axis,at,center,diam,length,sign,from:from?.part?.id??"air",to:to?.part?.id??"air",portPart,back,forward,apertureFits,depthFits,routeFits});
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
    attach(type,axis,at,lo,hi,di,len,sign,r,other,portPart,preferred);
  };
  const driver=(r,side,other,preferred)=>mount("driver",r,side,other,d,depth,null,preferred);
  const port=(i,r,side,other=null,preferred)=>{
    const v=vent(i);if(v)mount("port",r,side,other,v.diam,v.depth,v,preferred);
  };
  // Both BP6S ports must have a plausible open-ended duct inside the
  // cabinet. A folded P2 starts at the partition (rear mouth into C2),
  // and ends inside C1; P1 starts at an exterior opening and ends inside C1.
  const seriesDucts=(c1,c2)=>{
    const v2=vent(2),v1=vent(1),dm=mounts.find(m=>m.type==="driver");
    if(!v1||!v2||!dm||!dm.apertureFits)return false;
    const driverBox=rect(dm.at-dm.length,dm.at+.15,dm.center-dm.diam/2,dm.center+dm.diam/2);
    const wallsFor=(room,side,other,v)=>{
      const [axis,at,a,b,sign]=boundary(room,side),[lo,hi]=other?overlap(a,b,axis==="x"?other.y:other.x,axis==="x"?other.y+other.h:other.x+other.w):[a,b];
      const r=v.diam/2,span=hi-lo-2*r;if(span<0)return [];
      return [.18,.35,.5,.65,.82,.03,.97].map(t=>({axis,at,sign,center:lo+r+span*t}));
    };
    const routes=(room,side,other,v,blocked)=>wallsFor(room,side,other,v).flatMap(w=>{
      const r=v.diam/2,start=w.axis==="x"?[w.at,w.center]:[w.center,w.at];
      const d=w.axis==="x"?[w.sign,0]:[0,w.sign];
      const clear=other?segmentBox(start,addPoint(start,d,-r),r):null;
      if(clear&&(!inside(clear,other)||blocked.some(b=>hits(clear,b,.15))))return [];
      return pathCandidates(start,d,v.depth,r,room,blocked).map(p=>({...p,w,clear}));
    });
    const p2=[...routes(c2,"right",c1,v2,[driverBox]),...routes(c1,"left",c2,v2,[driverBox])];
    // When both straight mouths can be accommodated, allow one duct to
    // straddle its partition, then bend once or twice inside the front box.
    if(!p2.length){
      const r=v2.diam/2;
      for(const w of wallsFor(c1,"left",c2,v2)){
        const start=[w.at,w.center],d=[1,0];
        for(const back of [r,Math.min(v2.depth*.4,c2.w-r),Math.min(v2.depth*.5,c2.w-r)]){
          if(back<=eps||back>=v2.depth-r)continue;
          const rear=addPoint(start,d,-back),b=segmentBox(rear,start,r),clear=segmentBox(rear,addPoint(rear,d,-r),r);
          if(![b,clear].every(box=>inside(box,c2)&&!hits(box,driverBox,.15)))continue;
          for(const a of pathCandidates(start,d,v2.depth-back,r,c1,[driverBox]))p2.push({...a,points:[rear,...a.points],boxes:[b,...a.boxes],clear,w,back});
        }
      }
    }
    let best=null;
    for(const a of p2){
      for(const side of ["right","top","bottom"]){
        const options=routes(c1,side,null,v1,[driverBox,...a.boxes,a.mouth,...(a.clear?[a.clear]:[])]);
        const b=options.sort((x,y)=>x.bends-y.bends)[0];
        if(!b)continue;
        const score=a.bends+b.bends+(side==="right"?0:.1)+(a.w.sign===-1?0:.2);
        if(!best||score<best.score)best={a,b,score};
        if(score===0)break;
      }
      if(best?.score===0)break;
    }
    if(!best)return false;
    const mountRoute=(route,v,from,to)=>{
      const {axis,at,center,sign}=route.w;
      mounts.push({type:"port",axis,at,center,diam:v.diam,length:v.depth,sign:to==="air"?sign:-1,
        from,to,portPart:v,back:route.back??(to==="air"||sign===-1?v.depth:0),forward:route.back===undefined?(to==="air"||sign===-1?0:v.depth):v.depth-route.back,
        apertureFits:true,depthFits:true,routeFits:true,points:route.points,boxes:route.boxes,bends:route.bends});
    };
    mountRoute(best.a,v2,"chamber2","chamber1");mountRoute(best.b,v1,"chamber1","air");return true;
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
      const c3=C(3,0,both?-sc.h/2:Math.min(-sc.h,-c1.h/2),rotateC);
      driver(c2,"top",c1,.28);
      if(id==="bp8s")port(2,c2,"top",c1,.8);
      port(1,c1,"right",c3);
      if(both)port(2,c2,"right",c3);
      if(id==="bpc")port(2,c2,"right");
      port(3,c3,"right");
    }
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
        const c2=C(2,-sb.w,-sb.h/2,rb),c1=C(1,0,-sa.h/2,ra);
        // Motor in Chamber 2, cone firing into Chamber 1.
        driver(c2,"right",c1,id==="bp6s"||id==="bpa"?.3:.5);
        if(id==="bp6s"){
          if(!seriesDucts(c1,c2)){
            port(2,c2,"right",c1,.82);port(1,c1,"right");
            for(const m of mounts.filter(m=>m.type==="port"))m.routeFits=false;
            notes.push("No clear straight or two-bend series duct arrangement found in this assumed section; dashed ducts are not a valid cabinet route.");
          }
        }else{
          if(id==="bpa")port(3,c2,"right",c1,.82);
          port(1,c1,"right");
        }
        if(id==="bp6p"||id==="bpa")port(2,c2,"left");
      }
    }
  }else return null;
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
    const holes=mounts.filter(m=>m.apertureFits&&m.axis===axis&&Math.abs(m.at-at)<eps).map(m=>[m.center-m.diam/2,m.center+m.diam/2]).sort((a,b)=>a[0]-b[0]);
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
  return {mode:"cabinet",W,H,scale,chambers,mounts,boards,notes,assumedWidth,
    offsetX:(W-(maxX-minX)*scale)/2-minX*scale,offsetY:(H-(maxY-minY)*scale)/2-minY*scale};
}

export function drawDirectSizeModel(model,layout,id,{lengthLabel,areaLabel,volumeLabel}){
  if(!layout)return false;
  const {W,H,scale:s,offsetX:ox,offsetY:oy}=layout;
  const x=v=>ox+v*s,y=v=>oy+v*s;
  const paint=(tag,attrs,text)=>{const n=svg(tag,attrs,text);model.append(n);return n;};
  const title=(node,t)=>node.append(svg("title",{},t));
  const point=(m,u,v)=>m.axis==="x"?[x(m.at+m.sign*u),y(m.center+v)]:[x(m.center+v),y(m.at+m.sign*u)];
  const line=(a,b,cls,attrs={})=>paint("line",{x1:a[0],y1:a[1],x2:b[0],y2:b[1],class:cls,...attrs});
  for(const c of layout.chambers){
    const {part:p}=c;
    const node=paint("rect",{x:x(c.x),y:y(c.y),width:c.w*s,height:c.h*s,class:"hr-direct-chamber",
      "data-component":p.id,"data-depth-cm":p.depth,"data-diameter-cm":p.diam,
      "data-section-height-cm":p.sectionHeight??p.diam,"data-section-width-cm":p.sectionWidth??p.diam,
      "data-volume-litres":p.volume,...(p.enteredDepth?{"data-entered-depth-cm":p.enteredDepth}:{}),"data-rotated":c.rotated?"true":"false"});
    title(node,p.label+": "+volumeLabel(p.volume)+" · "+lengthLabel(p.depth)+" deep"+(p.enteredDepth?" (auto preview only; modeled "+lengthLabel(p.enteredDepth)+")":""));
  }
  for(const w of layout.boards){
    const a=w.axis==="x"?[x(w.at),y(w.lo)]:[x(w.lo),y(w.at)],b=w.axis==="x"?[x(w.at),y(w.hi)]:[x(w.hi),y(w.at)];
    line(a,b,"hr-direct-wall",{"data-wall-axis":w.axis,"data-wall-at":w.at,"data-wall-lo":w.lo,"data-wall-hi":w.hi});
  }
  for(const m of layout.mounts){
    const r=m.diam/2,meta={"data-component":m.portPart?.id??m.type,"data-diameter-cm":m.diam,"data-depth-cm":m.length,
      "data-mounted-from":m.from,"data-mounted-to":m.to,"data-wall-axis":m.axis,"data-wall-at":m.at,"data-wall-center":m.center,
      "data-aperture-fits":String(m.apertureFits),"data-depth-fits":String(m.depthFits),"data-route-fits":String(m.routeFits),
      "data-port-back-cm":m.back,"data-port-forward-cm":m.forward,"data-mount-direction":m.sign,...(m.points?{"data-centerline-cm":JSON.stringify(m.points),"data-bends":m.bends,"data-footprint-cm":JSON.stringify(m.boxes)}:{}),
      class:(!m.apertureFits||!m.depthFits||!m.routeFits)?"hr-direct-mount-unfitted":""};
    const g=paint("g",meta);
    const add=(tag,attrs)=>{const n=svg(tag,attrs);g.append(n);return n;};
    const shape=(points,cls)=>add("polygon",{points:points.map(([u,v])=>point(m,u,v).join(",")).join(" "),class:cls});
    const rail=(a,b,cls)=>{const p=point(m,...a),q=point(m,...b);add("line",{x1:p[0],y1:p[1],x2:q[0],y2:q[1],class:cls});};
    if(m.type==="port"&&m.points){
      // Draw the actual mitred duct as a filled path with the two rails;
      // butt ends deliberately leave both mouths open.
      const path=m.points.map(([a,b],i)=>(i?"L":"M")+x(a)+","+y(b)).join(" ");
      add("path",{d:path,class:"hr-direct-duct-outline",fill:"none","stroke-width":m.diam*s+3,"stroke-linejoin":"miter","stroke-linecap":"butt"});
      add("path",{d:path,class:"hr-direct-duct-air",fill:"none","stroke-width":Math.max(.4,m.diam*s-2),"stroke-linejoin":"miter","stroke-linecap":"butt"});
      const mid=m.points[0],next=m.points[1];paint("text",{x:x((mid[0]+next[0])/2),y:y((mid[1]+next[1])/2)+3,class:"hr-direct-port-label","text-anchor":"middle"},m.portPart.id.replace("port","P"));
      title(g,m.portPart.label+": "+areaLabel(m.portPart.area)+" × "+lengthLabel(m.length)+" centreline, "+m.bends+" bends");
    }else if(m.type==="port"){
      const a=-m.forward,b=m.back;
      shape([[a,-r],[b,-r],[b,r],[a,r]],"hr-direct-port-air");
      rail([a,-r],[b,-r],"hr-direct-wall");rail([a,r],[b,r],"hr-direct-wall");
      title(g,m.portPart.label+": "+areaLabel(m.portPart.area)+" × "+lengthLabel(m.length));
      const center=point(m,(a+b)/2,0);
      if(m.length*s>12&&m.diam*s>9)paint("text",{x:center[0],y:center[1]+3,class:"hr-direct-port-label","text-anchor":"middle"},m.portPart.id==="rearport"?"P":m.portPart.id.replace("port","P"));
    }else if(m.type==="driver"){
      const l=m.length;
      shape([[0,-r],[.19*l,-.68*r],[.66*l,-.35*r],[l,-.35*r],[l,.35*r],[.66*l,.35*r],[.19*l,.68*r],[0,r],[0,.88*r],[.58*l,.18*r],[.58*l,-.18*r],[0,-.88*r]],"hr-direct-driver-basket");
      shape([[0,-.84*r],[.48*l,-.23*r],[.48*l,.23*r],[0,.84*r],[.10*l,.84*r],[.57*l,.23*r],[.57*l,-.23*r],[.10*l,-.84*r]],"hr-direct-cone");
      shape([[.68*l,-.43*r],[l,-.43*r],[l,.43*r],[.68*l,.43*r]],"hr-direct-motor");
      // flange ends sit exactly on the two cut edges of the baffle.
      rail([0,-r],[0,-.86*r],"hr-direct-driver-rim");rail([0,.86*r],[0,r],"hr-direct-driver-rim");
      title(g,"Driver · nominal diameter "+lengthLabel(m.diam)+" · mounting depth "+lengthLabel(m.length));
    }else{
      rail([0,-r],[0,r],"hr-direct-driver-rim");
      title(g,"Passive radiator · "+lengthLabel(m.diam)+" equivalent diameter");
    }
  }
  // Labels are compact and do not act as separate topology nodes.
  for(const c of layout.chambers){
    const driverBehind=layout.mounts.find(m=>m.type==="driver"&&m.from===c.part.id);
    const onTop=driverBehind?.axis==="y"&&driverBehind?.sign===1;
    if(c.w*s>48&&c.h*s>20)paint("text",{x:x(c.x+c.w/2),y:onTop?y(c.y+c.h)-6:y(c.y)+13,class:"hr-schematic-station","text-anchor":"middle"},c.w*s<75?c.part.label.replace("Chamber ","C"):c.part.label);
  }
  model.setAttribute("viewBox",`0 0 ${W} ${H}`);
  model.setAttribute("data-size-scale",String(s));
  model.setAttribute("data-cabinet-assumption",layout.assumedWidth===null?"equivalent-circular":"rectangular");
  if(layout.autoLayout)model.setAttribute("data-preview-auto-layout","true");
  return true;
}
