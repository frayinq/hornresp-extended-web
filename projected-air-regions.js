// Exact 2D free-air topology of an axis-aligned cabinet cut plane. The
// rectangles are projected duct bodies, NOT proof that the real circular
// duct spans all three-dimensional cavity width. Air-only clearance zones
// and zero-area baffle openings cannot become solid partitions.
const EPS=1e-7;
const finite=Number.isFinite;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function mergedCoords(values){const out=[];for(const v of values.sort((a,b)=>a-b))if(!out.length||v-out.at(-1)>EPS)out.push(v);return out;}
const index=(coords,v)=>{let lo=0,hi=coords.length;while(lo<hi){const m=(lo+hi)>>1;if(coords[m]<v-EPS)lo=m+1;else hi=m;}return Math.min(coords.length-1,lo);};
export function projectedAirRegions(room,boxes=[],bore=0){
 const {x,y,w,h}=room??{};if(![x,y,w,h].every(finite)||w<=EPS||h<=EPS)return {connected:false,regions:0,areas:[],freeArea:0,narrowArea:0,isolatedArea:0,substantiveSplit:true,pocketPenalty:0};
 const x2=x+w,y2=y+h,solids=[];
 for(const b of boxes){if(b?.airOnly||![b?.x0,b?.x1,b?.y0,b?.y1].every(finite))continue;const a={x0:clamp(b.x0,x,x2),x1:clamp(b.x1,x,x2),y0:clamp(b.y0,y,y2),y1:clamp(b.y1,y,y2)};if(a.x1-a.x0>EPS&&a.y1-a.y0>EPS)solids.push(a);}
 if(!solids.length)return {connected:true,regions:1,areas:[w*h],freeArea:w*h,narrowArea:0,isolatedArea:0,substantiveSplit:false,pocketPenalty:0};
 const xs=mergedCoords([x,x2,...solids.flatMap(b=>[b.x0,b.x1])]),ys=mergedCoords([y,y2,...solids.flatMap(b=>[b.y0,b.y1])]);
 const nx=xs.length-1,ny=ys.length-1,stride=nx+1,diff=new Int16Array(stride*(ny+1));
 // Mark rectangle coverage by a two-dimensional difference array: clips may
 // overlap at mitres or shared walls, with no double counting of material.
 for(const b of solids){const i0=index(xs,b.x0),i1=index(xs,b.x1),j0=index(ys,b.y0),j1=index(ys,b.y1);diff[j0*stride+i0]++;diff[j0*stride+i1]--;diff[j1*stride+i0]--;diff[j1*stride+i1]++;}
 const open=new Uint8Array(nx*ny);let freeArea=0,narrowArea=0;const wx=xs.slice(1).map((v,i)=>v-xs[i]),hy=ys.slice(1).map((v,j)=>v-ys[j]);
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*stride+i;diff[k]+=(i?diff[k-1]:0)+(j?diff[k-stride]:0)-(i&&j?diff[k-stride-1]:0);if(diff[k]===0){open[j*nx+i]=1;freeArea+=wx[i]*hy[j];}}
 const narrow=Math.max(0,bore*.35); // preference, never a required clearance
 const solid=(i,j)=>i<0||i>=nx||j<0||j>=ny||!open[j*nx+i];
 if(narrow>EPS)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(open[j*nx+i]){
   // Actual opposing boundaries, not artificial tiny grid subdivisions.
   if(wx[i]<narrow-EPS&&solid(i-1,j)&&solid(i+1,j)||hy[j]<narrow-EPS&&solid(i,j-1)&&solid(i,j+1))narrowArea+=wx[i]*hy[j];
 }
 const seen=new Uint8Array(open.length),queue=new Int32Array(open.length),areas=[];
 for(let k=0;k<open.length;k++){if(!open[k]||seen[k])continue;let head=0,tail=0,area=0;seen[k]=1;queue[tail++]=k;
  while(head<tail){const t=queue[head++],i=t%nx,j=(t/nx)|0;area+=wx[i]*hy[j];
   // A corner point is not an open channel. Every move shares a positive
   // length edge between adjacent free compressed cells.
   const add=n=>{if(open[n]&&!seen[n]){seen[n]=1;queue[tail++]=n;}};
   if(i>0)add(t-1);if(i+1<nx)add(t+1);if(j>0)add(t-nx);if(j+1<ny)add(t+nx);
  }areas.push(area);
 }
 areas.sort((a,b)=>b-a);const regions=areas.length,connected=regions===1;
 // Do not treat a tiny drafting sliver like a second meaningful chamber.
 // This is a visual ranking scale, not a new physical/acoustic clearance:
 // less than half a bore square or 1% of total free side area is a pocket.
 // Multiple little pockets collectively count when their total is material.
 const isolatedArea=areas.slice(1).reduce((n,a)=>n+a,0),materiality=Math.max(EPS,freeArea*.01,bore*bore*.5),substantiveSplit=regions===0||isolatedArea>=materiality;
 const pocketArea=narrowArea+isolatedArea;
 const pocketPenalty=pocketArea>EPS&&bore>EPS?Math.min(.45,.12+.28*pocketArea/Math.max(bore*bore,EPS)):0;
 return {connected,regions,areas,freeArea,narrowArea,isolatedArea,substantiveSplit,pocketPenalty};
}
