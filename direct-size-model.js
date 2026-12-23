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
export function directSizeLayout({id,parts,driverArea,driverDimensions={},passiveArea=0,baffleArea=0,frontDepth=0,rearDepth=0}){
  const d=pos(driverDimensions.diameter)?driverDimensions.diameter:diameter(driverArea)*1.2;
  const depth=pos(driverDimensions.depth)?driverDimensions.depth:d*.45;
  const p=new Map(parts.map(o=>[o.id,o])), chambers=[], mounts=[], walls=[], notes=[];
  const C=(i,x,y,rotated=false)=>{
    const part=p.get(i===0?"rearchamber":"chamber"+i);
    if(!part)return null;
    const r={part,x,y,w:rotated?part.diam:part.depth,h:rotated?part.depth:part.diam,rotated};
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
    const existing=mounts.filter(m=>m.axis===axis&&Math.abs(m.at-at)<eps);
    // Find a free opening on the wall. Prefer the requested location, then
    // the closest interval with enough actual space for the full aperture.
    const free=[[lo,hi]];
    for(const m of existing){
      const a=m.center-m.diam/2-1,b=m.center+m.diam/2+1;
      for(let i=free.length-1;i>=0;i--){
        const [l,r]=free[i];if(b<=l||a>=r)continue;
        free.splice(i,1,...[[l,Math.min(a,r)],[Math.max(b,l),r]].filter(([u,v])=>v>u));
      }
    }
    const preferred=lo+span*side;
    const slots=free.filter(([a,b])=>b-a>=diam-eps).map(([a,b])=>Math.min(b-diam/2,Math.max(a+diam/2,preferred)));
    slots.sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred));
    const center=slots[0]??preferred;
    if(!slots.length)notes.push((portPart?.label||type)+": aperture does not fit the assumed shared wall.");
    const extent=r=>r?(axis==="x"?r.w:r.h):0;
    let back=length, forward=0;
    if(type==="port"){
      // Straight duct crosses its mounting plane. Keep as much as possible
      // within its source chamber; use destination room for an internal duct.
      back=Math.min(length,extent(from)*.9);
      forward=length-back;
      if(to&&forward>extent(to)*.9+eps)notes.push(portPart.label+": straight duct needs folding or repositioning.");
    }else if(from&&length>extent(from)+eps)notes.push("Driver mounting depth exceeds the chamber depth in this layout.");
    mounts.push({type,axis,at,center,diam,length,sign,from:from?.part?.id??"air",to:to?.part?.id??"air",portPart,back,forward});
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
  if(BOXES.has(id)){
    const c=C(0,0,-(part(0)?.diam??0)/2);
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
      const rotateA=a.depth<required&&a.diam>a.depth;
      const rotateB=b.depth<required&&b.diam>b.depth;
      const c1=C(1,-(rotateA?a.diam:a.depth),-(rotateA?a.depth:a.diam),rotateA);
      const c2=C(2,-(rotateB?b.diam:b.depth),0,rotateB);
      const both=id==="bp8p";
      const c3=C(3,0,both?-c.diam/2:Math.min(-c.diam,-c1.h/2));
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
        const c1=C(1,0,-a.diam/2),c2=C(2,a.depth,-b.diam/2);
        driver(c1,"left",null,.35);
        port(id==="abc"?3:1,c1,"right",c2);
        if(id==="abc")port(1,c1,"bottom",null,.6);
        port(2,c2,"right");
      }else{
        const c2=C(2,-b.depth,-b.diam/2),c1=C(1,0,-a.diam/2);
        // Motor in Chamber 2, cone firing into Chamber 1.
        driver(c2,"right",c1,id==="bp6s"||id==="bpa"?.3:.5);
        port(1,c1,"right");
        if(id==="bp6p"||id==="bpa")port(2,c2,"left");
        if(id==="bp6s"||id==="bpa")port(id==="bpa"?3:2,c2,"right",c1,.82);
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
    const holes=mounts.filter(m=>m.axis===axis&&Math.abs(m.at-at)<eps).map(m=>[m.center-m.diam/2,m.center+m.diam/2]).sort((a,b)=>a[0]-b[0]);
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
  for(const m of mounts)for(const u of [m.sign*m.back,-m.sign*m.forward])for(const v of [m.center-m.diam/2,m.center+m.diam/2])points.push(pt(m.axis,m.at,u,v));
  if(!points.length)points.push([0,0],[1,1]);
  const minX=Math.min(...points.map(p=>p[0])),maxX=Math.max(...points.map(p=>p[0]));
  const minY=Math.min(...points.map(p=>p[1])),maxY=Math.max(...points.map(p=>p[1]));
  const W=500,scale=Math.min(8,440/Math.max(1,maxX-minX),220/Math.max(1,maxY-minY));
  const H=Math.max(108,(maxY-minY)*scale+52);
  return {mode:"cabinet",W,H,scale,chambers,mounts,boards,notes,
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
      "data-component":p.id,"data-depth-cm":p.depth,"data-diameter-cm":p.diam,"data-rotated":c.rotated?"true":"false"});
    title(node,p.label+": "+volumeLabel(p.volume)+" · "+lengthLabel(p.depth)+" deep");
  }
  for(const w of layout.boards){
    const a=w.axis==="x"?[x(w.at),y(w.lo)]:[x(w.lo),y(w.at)],b=w.axis==="x"?[x(w.at),y(w.hi)]:[x(w.hi),y(w.at)];
    line(a,b,"hr-direct-wall",{"data-wall-axis":w.axis,"data-wall-at":w.at,"data-wall-lo":w.lo,"data-wall-hi":w.hi});
  }
  for(const m of layout.mounts){
    const r=m.diam/2,meta={"data-component":m.portPart?.id??m.type,"data-diameter-cm":m.diam,"data-depth-cm":m.length,
      "data-mounted-from":m.from,"data-mounted-to":m.to,"data-wall-axis":m.axis,"data-wall-at":m.at,"data-wall-center":m.center};
    const g=paint("g",meta);
    const add=(tag,attrs)=>{const n=svg(tag,attrs);g.append(n);return n;};
    const shape=(points,cls)=>add("polygon",{points:points.map(([u,v])=>point(m,u,v).join(",")).join(" "),class:cls});
    const rail=(a,b,cls)=>{const p=point(m,...a),q=point(m,...b);add("line",{x1:p[0],y1:p[1],x2:q[0],y2:q[1],class:cls});};
    if(m.type==="port"){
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
  return true;
}
