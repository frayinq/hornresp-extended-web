/** Exact projected shared-wall length. Only physical longitudinal rails
 * and opposing chamber edges count; mouths, zero-length contacts and
 * duplicate intervals are excluded. Dimensionless scores use a native
 * scale (rather than pixels, or number of walls). A preference only. */
const positive=n=>Number.isFinite(n)&&n>0;
const len=points=>points.slice(1).reduce((s,b,i)=>s+Math.hypot(b[0]-points[i][0],b[1]-points[i][1]),0);
const normal=d=>[-d[1],d[0]];
const direction=(a,b)=>[Math.sign(b[0]-a[0]),Math.sign(b[1]-a[1])];
const edge=(axis,at,lo,hi,side,owner)=>({axis,at,lo,hi,side,owner});
const roomEdges=(r,owner)=>[
 edge("x",r.x,r.y,r.y+r.h,1,owner),
 edge("x",r.x+r.w,r.y,r.y+r.h,-1,owner),
 edge("y",r.y,r.x,r.x+r.w,1,owner),
 edge("y",r.y+r.h,r.x,r.x+r.w,-1,owner)
];
function ductRails(points,r,owner,tol){
 if(!positive(r)||points?.length<2)return [];
 // Collapse collinear runs so adjoining pieces of one rail never count
 // as additional walls. Mitres match the actual SVG longitudinal rails.
 const route=[];
 for(const p of points){
  if(route.length&&Math.hypot(p[0]-route.at(-1)[0],p[1]-route.at(-1)[1])<=tol)continue;
  if(route.length>=2){const a=direction(route.at(-2),route.at(-1)),b=direction(route.at(-1),p);if(a[0]===b[0]&&a[1]===b[1]){route[route.length-1]=p;continue;}}
  route.push(p);
 }
 if(route.length<2)return [];
 const ds=route.slice(1).map((p,i)=>direction(route[i],p)),out=[];
 for(const sign of [-1,1]){
  const rails=route.map((p,i)=>{
   const a=ds[Math.max(0,i-1)],b=ds[Math.min(ds.length-1,i)],u=normal(a),v=normal(b),same=a[0]===b[0]&&a[1]===b[1];
   return[p[0]+sign*r*(same?u[0]:u[0]+v[0]),p[1]+sign*r*(same?u[1]:u[1]+v[1])];
  });
  for(let i=1;i<rails.length;i++){
   const a=rails[i-1],b=rails[i],vertical=Math.abs(a[0]-b[0])<=tol,t=vertical?1:0,at=a[1-t],lo=Math.min(a[t],b[t]),hi=Math.max(a[t],b[t]);
   if(hi-lo<=tol)continue;
   // Interior direction distinguishes opposite airways at the same
   // partition from coincident representations of the same rail.
   out.push(edge(vertical?"x":"y",at,lo,hi,-sign*normal(ds[i-1])[1-t],owner));
  }
 }
 return out;
}
const common=(a,b,tol)=>{
 if(a.axis!==b.axis||Math.abs(a.at-b.at)>tol)return null;
 const lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi);
 return hi-lo>tol?edge(a.axis,a.at,lo,hi,0,null):null;
};
function unionLength(intervals,tol){
 const groups=[];
 for(const i of intervals){
  let g=groups.find(g=>g.axis===i.axis&&Math.abs(g.at-i.at)<=tol);
  if(!g){g={axis:i.axis,at:i.at,intervals:[]};groups.push(g);}
  g.intervals.push(i);
 }
 let total=0;
 for(const g of groups){
  let lo=Infinity,hi=-Infinity;
  for(const i of g.intervals.sort((a,b)=>a.lo-b.lo)){
   if(i.lo>hi+tol){if(hi>lo)total+=hi-lo;lo=i.lo;hi=i.hi;}else hi=Math.max(hi,i.hi);
  }
  if(hi>lo)total+=hi-lo;
 }
 return total;
}
function contacts(chambers,boards,ducts,tol){
 const walls=chambers.flatMap((r,i)=>roomEdges(r,i)),cc=[],dc=[],dd=[],self=[],cross=[];
 for(let i=0;i<walls.length;i++)for(let j=i+1;j<walls.length;j++){
  const a=walls[i],b=walls[j];if(a.owner===b.owner||a.side===b.side)continue;
  const contact=common(a,b,tol);if(!contact)continue;
  // Real solid segments only: subtract every physical mounted opening
  // using the same already-clipped boards the renderer draws.
  for(const board of boards){const v=common(contact,board,tol);if(v)cc.push(v);}
 }
 for(const rail of ducts)for(const board of boards){const v=common(rail,board,tol);if(v)dc.push(v);}
 for(let i=0;i<ducts.length;i++)for(let j=i+1;j<ducts.length;j++){
  const a=ducts[i],b=ducts[j];if(a.side===0||b.side===0||a.side===b.side)continue;
  const v=common(a,b,tol);if(v){dd.push(v);(a.owner===b.owner?self:cross).push(v);}
 }
 return {chamberShared:unionLength(cc,tol),ductWallShared:unionLength(dc,tol),ductRailShared:unionLength(dd,tol),selfShared:unionLength(self,tol),crossDuctShared:unionLength(cross,tol),generalTotal:unionLength([...cc,...dc,...cross],tol),total:unionLength([...cc,...dc,...dd],tol)};
}
export function sharedRouteWallQuality(points,r,room){
 const length=len(points),reference=2*length;
 if(!positive(reference)||!positive(r))return {total:0,fraction:0};
 const tol=Math.max(reference,r)*1e-8,rails=ductRails(points,r,"duct",tol);
 // Exclude the actual starting aperture if the route begins on a room
 // edge. An immediate bend may share the surrounding board, never its
 // open bore. The terminal mouth has already passed forward clearance.
 const d=direction(points[0],points[1]),axis=d[0]?"x":"y",along=d[0]?1:0;
 const start=points[0],at=start[1-along],lo=start[along]-r,hi=start[along]+r;
 const boards=roomEdges(room,0).flatMap(w=>w.axis!==axis||Math.abs(w.at-at)>tol?[w]:[
  {...w,hi:Math.min(w.hi,lo)},{...w,lo:Math.max(w.lo,hi)}
 ].filter(w=>w.hi-w.lo>tol));
 const raw=contacts([room],boards,rails,tol);
 return {...raw,fraction:Math.min(1,raw.total/reference),generalFraction:Math.min(1,raw.generalTotal/reference),selfFraction:Math.min(1,raw.selfShared/reference)};
}
const cache=new WeakMap();
export function sharedCabinetWallQuality(layout){
 if(!layout?.chambers?.length)return {total:0,fraction:0};
 if(cache.has(layout))return cache.get(layout);
 const chambers=layout.chambers,ports=(layout.mounts??[]).filter(m=>m.type==="port"&&m.routeFits&&m.apertureFits&&m.depthFits&&positive(m.diam)&&m.points?.length>1);
 // Native equivalent section + axial lengths: denominator does not
 // favor arbitrary assumed projected width and scales linearly.
 const reference=chambers.reduce((s,c)=>s+2*((c.part?.depth??c.w)+(c.part?.diam??c.h)),0)+ports.reduce((s,p)=>s+2*(p.length??len(p.points)),0);
 const tol=Math.max(Number.MIN_VALUE,reference)*1e-8,ducts=ports.flatMap((m,i)=>ductRails(m.points,m.diam/2,i,tol));
 const raw=contacts(chambers,layout.boards??[],ducts,tol),result={...raw,fraction:positive(reference)?Math.min(1,raw.total/reference):0,generalFraction:positive(reference)?Math.min(1,raw.generalTotal/reference):0,selfFraction:positive(reference)?Math.min(1,raw.selfShared/reference):0};
 cache.set(layout,result);return result;
}
