// Illustrative rectangular passage. The common out-of-plane width is an
// explicitly labelled assumption. Centreline lengths and A(s) are inputs.
const n=v=>Math.max(0,Number(v)||0), E=1e-7;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const dir=(a,b)=>({x:(b.x-a.x)/dist(a,b),y:(b.y-a.y)/dist(a,b)});
const normal=d=>({x:-d.y,y:d.x});
const offset=(p,v,r)=>({x:p.x+v.x*r,y:p.y+v.y*r});
function at(route,s){
  let i=route.findIndex((b,j)=>j>0&&s<=b.s+E);if(i<1)i=route.length-1;
  const a=route[i-1],b=route[i],d=dir(a,b),p={x:a.x+(s-a.s)*d.x,y:a.y+(s-a.s)*d.y,s};
  let v=normal(d);
  if(Math.abs(s-b.s)<E&&i+1<route.length){const w=normal(dir(b,route[i+1]));v={x:v.x+w.x,y:v.y+w.y};}
  return {...p,n:v};
}
function routeFor(total,run,pitch,folds){
  const route=[{x:0,y:0,s:0}];let x=0,y=0,s=0,sign=1;
  for(let i=0;i<=folds;i++){
    const l=i===folds?total-s:run;if(l<=E)return null;
    x+=sign*l;s+=l;route.push({x,y,s});
    if(i<folds){y+=pitch;s+=pitch;route.push({x,y,s});sign=-sign;}
  }return route;
}
function bounds(ps){return {minX:Math.min(...ps.map(p=>p.x)),maxX:Math.max(...ps.map(p=>p.x)),minY:Math.min(...ps.map(p=>p.y)),maxY:Math.max(...ps.map(p=>p.y))};}
function overlap(a,b){return a.minX<b.maxX-E&&b.minX<a.maxX-E&&a.minY<b.maxY-E&&b.minY<a.maxY-E;}
function measured(parts,radius,width,route){
  const ss=[0];for(const p of parts)ss.push(ss.at(-1)+n(p.l));
  const half=(i,t)=>Math.PI*radius(parts[i],t)**2/(2*width);
  const polys=parts.map((part,i)=>{
    const l=n(part.l),start=ss[i],end=ss[i+1];if(l<E)return null;
    const samples=[...Array.from({length:33},(_,j)=>start+l*j/32),...route.filter(v=>v.s>start+E&&v.s<end-E).map(v=>v.s)];
    const points=[...new Set(samples)].sort((a,b)=>a-b).map(s=>{const p=at(route,s),r=half(i,(s-start)/l);return {p,half:r,upper:offset(p,p.n,-r),lower:offset(p,p.n,r)};});
    return {index:i,length:l,points,outline:[...points.map(p=>p.upper),...points.map(p=>p.lower).reverse()]};
  }).filter(Boolean);
  const stations=ss.map((s,i)=>{const p=at(route,s),r=Math.max(i?half(i-1,1):0,i<parts.length?half(i,0):0);return {...p,station:i+1,half:r,upper:offset(p,p.n,-r),lower:offset(p,p.n,r)};});
  return {polygons:polys,stations,bounds:bounds(polys.flatMap(p=>p.outline))};
}
// Conservative corridor check over the widest actual profile on each arm.
function clear(route,parts,radius,width){
  const ss=[0];for(const p of parts)ss.push(ss.at(-1)+n(p.l));
  const maxHalf=(a,b)=>{
    let m=0;for(let i=0;i<parts.length;i++){const l=n(parts[i].l);if(!l)continue;
      const start=Math.max(a,ss[i]),end=Math.min(b,ss[i+1]);if(end<start)continue;
      for(let j=0;j<=16;j++)m=Math.max(m,Math.PI*radius(parts[i],(start+(end-start)*j/16-ss[i])/l)**2/(2*width));
    }return m;
  };
  const strips=[];
  for(let i=1;i<route.length;i++){const a=route[i-1],b=route[i],r=maxHalf(a.s,b.s)+1;
    if(dist(a,b)<2*r)return false;
    const v=normal(dir(a,b));strips.push(bounds([offset(a,v,r),offset(a,v,-r),offset(b,v,r),offset(b,v,-r)]));
  }
  for(let i=0;i<strips.length;i++)for(let j=i+2;j<strips.length;j++)if(overlap(strips[i],strips[j]))return false;
  return true;
}
export function hornLayout(groups,{radius,driverDiameter=0,driverDepth=0}={}){
  const maxArea=Math.max(1,...groups.flatMap(g=>g.parts.flatMap(p=>[n(p.a),n(p.b)])));
  const width=Math.max(20,driverDiameter*1.15,Math.sqrt(maxArea)*1.5);
  const layouts=groups.map((g,gi)=>{
    const parts=g.parts,length=parts.reduce((a,p)=>a+n(p.l),0);if(!length)return null;
    const depth=Math.max(1,...parts.flatMap(p=>[n(p.a),n(p.b)]))/width;
    const straight=routeFor(length,length,0,0);
    let best={route:straight,...measured(parts,radius,width,straight),folds:0,score:length+depth*.45};
    for(let folds=1;folds<=3;folds++)for(let pitch=Math.max(depth*.7,3);pitch<=Math.min(length*.52,depth*2.2+driverDepth);pitch+=Math.max(2,depth/8)){
      for(let ratio=.82;ratio<=1.36;ratio+=.09){
        const run=(length-folds*pitch)/(folds+1)*ratio;if(run<=0)continue;
        const route=routeFor(length,run,pitch,folds);if(!route||!clear(route,parts,radius,width))continue;
        const m=measured(parts,radius,width,route), b=m.bounds,w=b.maxX-b.minX,h=b.maxY-b.minY;
        let score=Math.max(w,h*1.35)+Math.min(w,h)*.13+folds*2;

        if(score<best.score*.995)best={route,...m,folds,score};
      }
    }return {...best,id:g.id,label:g.label,length,width};
  }).filter(Boolean);
  return {width,layouts};
}
