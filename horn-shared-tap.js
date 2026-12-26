// Shared-baffle tapped-horn experiment. This is a geometric constraint solve,
// not a second acoustic solver. Each passage has an assumed constant width;
// its local sidewall separation is area/width. The sole fold wraps around
// the end of one shared partition. Each polyline centreline step has exactly
// the entered arc-length interval, including the curved turnaround.
const EPS=1e-7;
const n=v=>Math.max(0,Number(v)||0);
function bounds(points){return {minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),minY:Math.min(...points.map(p=>p.y)),maxY:Math.max(...points.map(p=>p.y))};}
function profile(parts,radius,width){
  const stations=[0];for(const p of parts)stations.push(stations.at(-1)+n(p.l));
  const total=stations.at(-1);
  function half(s){
    let lo=0,hi=parts.length-1;
    while(lo<hi){const m=(lo+hi)>>1;if(s>stations[m+1]+EPS)lo=m+1;else hi=m;}
    const l=n(parts[lo].l);
    return Math.PI*radius(parts[lo],l?Math.max(0,Math.min(1,(s-stations[lo])/l)):0)**2/(2*width);
  }
  // Do not silently bridge an abrupt mismatched cross-section boundary.
  for(let i=1;i<parts.length;i++)if(Math.abs(radius(parts[i-1],1)-radius(parts[i],0))>.001)return null;
  const minR=Math.min(...parts.flatMap(p=>[Math.PI*radius(p,0)**2/(2*width),Math.PI*radius(p,1)**2/(2*width)]));
  if(!(minR>0)||!(total>0))return null;
  const step=Math.max(.015,Math.min(.65,minR/3,total/150));
  if(total/step>12000)return null;
  const sample=(a,b)=>{
    if(b<a)return [];
    const q=[a,...stations.filter(x=>x>a+EPS&&x<b-EPS),b].sort((x,y)=>x-y),out=[a];
    for(let i=1;i<q.length;i++){const k=Math.max(1,Math.ceil((q[i]-q[i-1])/step));for(let j=1;j<=k;j++)out.push(q[i-1]+(q[i]-q[i-1])*j/k);}
    return out;
  };
  // Geometric centreline with one sidewall straight. The horizontal
  // projection is shorter when the flare changes the centreline height.
  const flat=(a,b)=>{
    const ss=sample(a,b),out=[{s:a,h:half(a),x:0}];
    for(let i=1;i<ss.length;i++){const s=ss[i],h=half(s),p=out.at(-1),ds=s-p.s,dr=h-p.h;if(Math.abs(dr)>ds)return null;out.push({s,h,x:p.x+Math.sqrt(Math.max(0,ds*ds-dr*dr))});}
    return out;
  };
  // Bend radius is the actual half-height. Sum angular increments so that
  // every chord has the same physical length as its acoustic interval.
  const bend=(a,b)=>{
    const ss=sample(a,b),out=[{s:a,h:half(a),theta:0}];
    for(let i=1;i<ss.length;i++){
      const s=ss[i],h=half(s),p=out.at(-1),ds=s-p.s;
      if(ds<Math.abs(h-p.h)-EPS||ds>h+p.h+EPS)return null;
      const cos=(h*h+p.h*p.h-ds*ds)/(2*h*p.h);
      out.push({s,h,theta:p.theta+Math.acos(Math.max(-1,Math.min(1,cos)))});
    }return out;
  };
  return {stations,total,half,sample,flat,bend};
}
export function sharedTapLayout(parts,{radius,driverDiameter,driverDepth,taps,excursionCm=0}={}){
  if(!Array.isArray(taps)||taps.length!==2||!(driverDiameter>0&&driverDepth>0)||taps[0]===taps[1])return null;
  const ordered=[...taps].sort((a,b)=>a-b);
  // Width must leave room around the frame in the out-of-plane dimension.
  for(const width of [driverDiameter+2,driverDiameter*1.1+2,driverDiameter*1.25+2,driverDiameter*1.5+2]){
    const p=profile(parts,radius,width);if(!p)continue;
    const front=p.stations[ordered[0]-1],rear=p.stations[ordered[1]-1];
    if(!(rear>front&&front>0&&rear<p.total))continue;
    const rim=driverDiameter/2,margin=1;
    if(2*p.half(p.stations[taps[1]-1])<driverDepth+margin+excursionCm)continue;
    const solveEnd=a=>{
      let lo=a,hi=rear;
      const big=p.bend(a,hi);if(!big||big.at(-1).theta<Math.PI)return null;
      for(let i=0;i<24;i++){const mid=(lo+hi)/2,run=p.bend(a,mid);if(!run)return null;if(run.at(-1).theta>Math.PI)hi=mid;else lo=mid;}
      const b=(lo+hi)/2,curve=p.bend(a,b);return curve?{b,curve}:null;
    };
    const balance=a=>{
      const end=solveEnd(a);if(!end)return null;
      const u=p.flat(front,a),v=p.flat(end.b,rear);
      if(!u||!v)return null;
      return {...end,a,diff:u.at(-1).x-v.at(-1).x};
    };
    // Locate a signed balance bracket before refining: both tap apertures
    // must land on precisely the same wall coordinate, not near each other.
    let left=null,right=null,prev=null;
    for(let k=0;k<=24;k++){const v=balance(front+(rear-front)*k/24);if(!v)continue;if(prev&&prev.diff<=0&&v.diff>=0){left=prev;right=v;break;}prev=v;}
    if(!left||!right)continue;
    for(let i=0;i<25;i++){const v=balance((left.a+right.a)/2);if(!v)break;if(v.diff>0)right=v;else left=v;}
    const fit=balance((left.a+right.a)/2);if(!fit||Math.abs(fit.diff)>.001)continue;
    const up=p.flat(0,fit.a),down=p.flat(fit.b,p.total);
    if(!up||!down)continue;
    const B=up.at(-1).x;
    const pts=[
      ...up.map(v=>({s:v.s,p:{x:v.x,y:-v.h,s:v.s},half:v.h,upper:{x:v.x,y:-2*v.h},lower:{x:v.x,y:0},inner:{x:v.x,y:0},outer:{x:v.x,y:-2*v.h}})),
      ...fit.curve.slice(1).map(v=>{const sin=Math.sin(v.theta),cos=Math.cos(v.theta),outer={x:B+2*v.h*sin,y:-2*v.h*cos},inner={x:B,y:0};return {s:v.s,p:{x:B+v.h*sin,y:-v.h*cos,s:v.s},half:v.h,upper:outer,lower:inner,inner,outer};}),
      ...down.slice(1).map(v=>{const x=B-v.x;return {s:v.s,p:{x,y:v.h,s:v.s},half:v.h,upper:{x,y:2*v.h},lower:{x,y:0},inner:{x,y:0},outer:{x,y:2*v.h}};})
    ];
    const nearest=s=>pts.reduce((b,v)=>Math.abs(v.s-s)<Math.abs(b.s-s)?v:b,pts[0]);
    const first=nearest(front),second=nearest(rear),cx=(first.p.x+second.p.x)/2;
    const minX=Math.max(up[0].x,B-down.at(-1).x);
    if(cx-rim-margin<minX||cx+rim+margin>B)continue;
    const rearUpper=taps[1]===ordered[0];
    const rearPts=pts.filter(v=>rearUpper?v.s<=fit.a+EPS:v.s>=fit.b-EPS);
    // The frame needs the full opening width, but the motor is much narrower.
    // Use a conservative basket envelope (rim radius at face, narrowing
    // toward the motor), including excursion/clearance, on the rear passage.
    const rearWindow=rearPts.filter(v=>Math.abs(v.p.x-cx)<=rim+margin);
    if(!rearWindow.length)continue;
    const needed=dx=>{
      const t=Math.abs(dx)/(rim+margin);
      if(t<=.43)return driverDepth+margin+excursionCm;
      if(t>=1)return margin;
      return (driverDepth+margin+excursionCm)*(1-t)/.57;
    };
    if(rearWindow.some(v=>2*v.half+EPS<needed(v.p.x-cx)))continue;
    const frontPts=pts.filter(v=>(rearUpper?v.s>=fit.b-EPS:v.s<=fit.a+EPS)&&Math.abs(v.p.x-cx)<=rim+margin);
    if(frontPts.some(v=>2*v.half<excursionCm+margin))continue;
    const polygons=parts.map((part,index)=>{
      const a=p.stations[index],b=p.stations[index+1],points=pts.filter(v=>v.s>=a-EPS&&v.s<=b+EPS);
      return {index,length:n(part.l),points,outline:[...points.map(v=>v.upper),...points.map(v=>v.lower).reverse()]};
    }).filter(p=>p.length>0&&p.points.length>1);
    const stations=p.stations.map((s,i)=>{const v=nearest(s);return {...v.p,half:v.half,station:i+1,upper:v.upper,lower:v.lower};});
    const route=pts.map(v=>v.p);
    return {width,polygons,stations,route,bounds:bounds(pts.flatMap(v=>[v.upper,v.lower])),length:p.total,folds:1,sharedBaffle:true,
      baffle:{x1:Math.min(up[0].x,B-down.at(-1).x),x2:B,y:0,hole1:cx-rim,hole2:cx+rim},
      mount:{x:cx,y:0,angle:rearUpper?-90:90,frontStation:taps[0],rearStation:taps[1]}};
  }
  return null;
}
