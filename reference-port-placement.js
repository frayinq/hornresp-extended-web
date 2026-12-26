/** Bounded orthogonal routes for dimensioned UNVERIFIED references only.
 * Port length and bore are physical, and every route has one or two actual
 * acoustic cavity mouths. No route may intersect an unrelated component.
 * This does not certify a cabinet or include internal displacement. */
const eps=1e-7,add=(p,d,l)=>[p[0]+d[0]*l,p[1]+d[1]*l],neg=d=>[-d[0],-d[1]];
const norm=(a,b)=>[Math.sign(b[0]-a[0]),Math.sign(b[1]-a[1])];
const length=p=>p.slice(1).reduce((n,q,i)=>n+Math.abs(q[0]-p[i][0])+Math.abs(q[1]-p[i][1]),0);
const box=(x0,y0,x1,y1)=>({x0,y0,x1,y1});
export const roomFootprint=c=>box(c.x,c.y,c.x+c.w,c.y+c.h);
export const overlaps=(a,b)=>a.x0<b.x1-eps&&a.x1>b.x0+eps&&a.y0<b.y1-eps&&a.y1>b.y0+eps;
const inside=(a,b)=>a.x0>=b.x0-eps&&a.x1<=b.x1+eps&&a.y0>=b.y0-eps&&a.y1<=b.y1+eps;
const segment=(a,b,r)=>a[0]===b[0]?box(a[0]-r,Math.min(a[1],b[1]),a[0]+r,Math.max(a[1],b[1])):box(Math.min(a[0],b[0]),a[1]-r,Math.max(a[0],b[0]),a[1]+r);
const faces=c=>[
 {axis:"x",at:c.x,lo:c.y,hi:c.y+c.h,normal:[-1,0]},
 {axis:"x",at:c.x+c.w,lo:c.y,hi:c.y+c.h,normal:[1,0]},
 {axis:"y",at:c.y,lo:c.x,hi:c.x+c.w,normal:[0,-1]},
 {axis:"y",at:c.y+c.h,lo:c.x,hi:c.x+c.w,normal:[0,1]}
].map(f=>({...f,room:c}));
const center=(f,n)=>f.axis==="x"?[f.at,n]:[n,f.at];
const opposing=(a,b)=>a.axis===b.axis&&Math.abs(a.at-b.at)<eps&&a.normal[0]===-b.normal[0]&&a.normal[1]===-b.normal[1];
const mouths=(f,r,lo=f.lo,hi=f.hi)=>hi-lo<2*r-eps?[]:[...new Set([lo+r,(lo+hi)/2,hi-r])].map(n=>({...f,point:center(f,n),center:n,r}));
const mouthBox=(m,len)=>segment(m.point,add(m.point,neg(m.normal),len),m.r);
const apertureBox=m=>mouthBox(m,0);
const planeConflict=(a,b)=>a.axis===b.axis&&Math.abs(a.at-b.at)<eps&&Math.abs(a.center-b.center)<a.r+b.r-eps;
const pathFootprints=(points,r)=>[
 ...points.slice(1).map((p,i)=>segment(points[i],p,r)),
 ...points.slice(1,-1).map(p=>box(p[0]-r,p[1]-r,p[0]+r,p[1]+r))
];
const pathSelfIntersects=(points,r)=>{
 const legs=points.slice(1).map((p,i)=>segment(points[i],p,r));
 return legs.some((a,i)=>legs.slice(i+2).some(b=>overlaps(a,b)));
};
function rails(points,r){
 if(points.length<2)return [];
 const dirs=points.slice(1).map((p,i)=>norm(points[i],p));
 return [-1,1].map(sign=>points.map((p,i)=>{const a=dirs[Math.max(0,i-1)],b=dirs[Math.min(dirs.length-1,i)],same=a[0]===b[0]&&a[1]===b[1];return[p[0]-sign*r*(a[1]+(same?0:b[1])),p[1]+sign*r*(a[0]+(same?0:b[0]))]}));
}
export function referencePortCandidates({rooms,from,to,diam,depth,obstacles=[],occupiedMouths=[],bridge=null,mouthClearance=1.5,bendRun=1}){
 const r=diam/2,min=diam*mouthClearance,bend=diam*bendRun,allBoxes=rooms.map(roomFootprint),result=[];
 const clear=m=>inside(mouthBox(m,min),roomFootprint(m.room))&&!obstacles.some(o=>overlaps(o,mouthBox(m,min)))&&!occupiedMouths.some(o=>planeConflict(m,o));
 const exterior=m=>clear(m)&&!rooms.filter(c=>c.key!==m.room.key).some(c=>overlaps(mouthBox({...m,normal:neg(m.normal)},Math.max(diam,min)),roomFootprint(c)));
 const fA=faces(from),fB=to?faces(to):[];
 const addRoute=(points,ends,domain,internal=false,clearanceBoxes=[])=>{
  if(Math.abs(length(points)-depth)>eps*Math.max(1,depth)||pathSelfIntersects(points,r))return;
  if(points.length>2&&points.some((p,i)=>i>0&&length([points[i-1],p])<bend-eps))return;
  const bodies=pathFootprints(points,r);
  if(bodies.some(b=>obstacles.some(o=>overlaps(o,b))))return;
  if(domain==="exterior"&&bodies.some(b=>allBoxes.some(o=>overlaps(b,o))))return;
  if(domain!=="exterior"&&bodies.some(b=>!inside(b,roomFootprint(domain))))return;
  result.push({points,ends,bodies,clearanceBoxes,rails:rails(points,r),bends:Math.max(0,points.length-2),external:domain==="exterior",internal});
 };
 // Shared-port options: the opening connects two actual faces. Route
 // entirely within either host room, with an actual free terminal there.
 if(to)for(const a of fA)for(const b of fB)if(opposing(a,b)){
  const lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi);
  for(const m of mouths(a,r,lo,hi)){
   const n={...b,point:m.point,center:m.center,r};
   for(const [source,host] of [[m,n],[n,m]]){
    if(!clear(source)||occupiedMouths.some(o=>planeConflict(host,o)))continue;
    if(depth<=eps){if(clear(host))result.push({points:[source.point],ends:[source,host],bodies:[],clearanceBoxes:[mouthBox(source,min),mouthBox(host,min)],rails:[],bends:0,external:false,internal:true});continue;}
    const p=source.point,q=add(p,source.normal,depth);
    const forward=segment(q,add(q,source.normal,min),r);
    if(!inside(forward,roomFootprint(host.room))||obstacles.some(o=>overlaps(o,forward)))continue;
    addRoute([p,q],[source,host],host.room,true,[mouthBox(source,min),forward]);
   }
  }
 }
 // Exposed faces: one-ended straight or L route to air (actual open
 // mouth at the far end), and two-ended exterior U between cavities.
 const aM=fA.flatMap(f=>mouths(f,r)).filter(exterior);
 if(!to){
  for(const m of aM){
   if(depth<=eps){result.push({points:[m.point],ends:[m],bodies:[],clearanceBoxes:[mouthBox(m,min)],rails:[],bends:0,external:true,internal:false});continue;}
   const terminal=p=>{const d=norm(p.at(-2),p.at(-1)),q=p.at(-1),ahead=segment(q,add(q,d,min),r);if(allBoxes.concat(obstacles).some(o=>overlaps(o,ahead)))return;addRoute(p,[m],"exterior",false,[mouthBox(m,min),ahead]);};
   terminal([m.point,add(m.point,m.normal,depth)]);
   for(const frac of [.25,.5,.75]){
    const lead=depth*frac,elbow=add(m.point,m.normal,lead);
    for(const d of [[-m.normal[1],m.normal[0]],[m.normal[1],-m.normal[0]]])terminal([m.point,elbow,add(elbow,d,depth-lead)]);
   }
  }
 }else{
  const bM=fB.flatMap(f=>mouths(f,r)).filter(exterior);
  if(bridge&&depth>4*bend){
   // The bridge engine proposes only the detour. Acceptance still
   // checks the complete mitres, bore, obstacle clearance and length.
   for(const a of aM)for(const b of bM){
    if(a.axis!==b.axis||a.normal[0]!==-b.normal[0]||a.normal[1]!==-b.normal[1])continue;
    const j=a.axis==='x'?0:1;
    if((a.point[j]-b.point[j])*a.normal[j]<=0)continue;
    for(const path of bridge({a,b,r,bend,depth,obstacles:allBoxes.concat(obstacles)})){
     if(path.length<4||!path.every(p=>p.every(Number.isFinite))||
        path.some((p,i)=>i&&p[0]!==path[i-1][0]&&p[1]!==path[i-1][1]))continue;
     if([a,b].some((end,i)=>{
      const point=path.at(i?-1:0),d=norm(point,path.at(i?-2:1));
      return d.some((v,k)=>v!==end.normal[k]||point[k]!==end.point[k]);
     }))continue;
     addRoute(path,[a,b],"exterior",false,[mouthBox(a,min),mouthBox(b,min)]);
    }
   }
  }
  for(const a of aM)for(const b of bM){
   // Same outward direction, unequal wall planes allowed. Solve the
   // outer crossbar plane exactly from total length (not a guessed U).
   if(a.normal[0]!==b.normal[0]||a.normal[1]!==b.normal[1])continue;
   const i=a.axis==="x"?0:1,j=1-i,sign=a.normal[i],span=Math.abs(a.point[j]-b.point[j]);
   const plane=(a.point[i]+b.point[i]+sign*(depth-span))/2;
   const legA=sign*(plane-a.point[i]),legB=sign*(plane-b.point[i]);
   if(span<bend-eps||legA<bend-eps||legB<bend-eps)continue;
   const p=add(a.point,a.normal,legA),q=add(b.point,b.normal,legB);
   addRoute([a.point,p,q,b.point],[a,b],"exterior",false,[mouthBox(a,min),mouthBox(b,min)]);
  }
 }
 return result.sort((a,b)=>Number(a.external)-Number(b.external)||a.bends-b.bends);
}
