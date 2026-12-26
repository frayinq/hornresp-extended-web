// Acoustic port air is not part of the net chamber volume. Centreline
// length in each actual chamber × effective port area is the modeled air
// displacement. This does not estimate port wall or motor displacement.
const eps=1e-7;
export function segmentLengthInChamber(a,b,c){
 const horizontal=Math.abs(a[1]-b[1])<eps,vertical=Math.abs(a[0]-b[0])<eps;
 if(!horizontal&&!vertical)return 0;
 const axis=horizontal?0:1,t=1-axis,normal=[c.x,c.y][axis],span=[c.w,c.h][axis],across=[c.x,c.y][t],width=[c.w,c.h][t];
 // A crossing at the boundary is zero length; a centreline running
 // precisely ON the boundary is not a complete internal bore.
 if(a[t]<=across+eps||a[t]>=across+width-eps)return 0;
 return Math.max(0,Math.min(Math.max(a[axis],b[axis]),normal+span)-Math.max(Math.min(a[axis],b[axis]),normal));
}
export function chamberPortDisplacement(layout){
 const volumes=Object.fromEntries((layout?.chambers??[]).map(c=>[c.part.id,0])),ports={};
 if(layout?.offsetProjection)return {volumes,ports};
 for(const m of layout?.mounts??[]){
  if(m.type!=='port'||!m.routeFits||!m.apertureFits||!m.depthFits||!m.points?.length||m.external)continue;
  const p=m.portPart,byChamber={};
  for(const c of layout.chambers){
   if(c.part.id!==m.from&&c.part.id!==m.to)continue;
   const length=m.points.slice(1).reduce((sum,b,i)=>sum+segmentLengthInChamber(m.points[i],b,c),0);
   if(length<=eps)continue;
   const displacement=p.area*length/1000;byChamber[c.part.id]={length,displacement};volumes[c.part.id]+=displacement;
  }
  ports[p.id]=byChamber;
 }
 return {volumes,ports};
}
