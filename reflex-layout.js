/** Closed-form candidates for an internally vented rectangular chamber.
 * Solve the gross section first. Pack horizontal runs from one edge, then
 * put the driver in the remaining strip. No previous drawing or pixels. */
const {projectedAirRegions}=await import(new URL("./projected-air-regions.js"+new URL(import.meta.url).search,import.meta.url));
const rect=([x0,y0,x1,y1])=>({x0,y0,x1,y1});
const interval=(axis,at,lo,hi)=>({axis,at,lo,hi});
const success={apertureFits:true,routeFits:true,depthFits:true};
export function internalReflex(intent,routing,labyrinth=true){
 if(intent.id!=='bass-reflex'||!intent.single||intent.rooms.length!==1||intent.ports.length!==1)return null;
 const {frame,motor}=intent,c=intent.rooms[0],p=intent.ports[0],D=c.depth,L=p.length;
 const d=2*Math.sqrt(p.area/Math.PI),r=d/2,exit=d*routing.mouthClearance;
 if(!(L>0&&D>=motor+frame/2&&D>d&&d>0&&frame>0))return null;
 const displacement=L*p.area/1000,gross=c.volume+displacement,section=gross*1000/D;
 const maxHeight=section/Math.max(frame,d);
 // Each added U consumes exactly D of length: D-d plus a bore pitch.
 // A policy requiring wider pitch excludes this shared-rail family.
 const points=[[D,r]];
 let remaining=L,depthUsed=d,forward=0;
 for(let i=0;i<12;i++){
  const [x,y]=points.at(-1),dir=i%2?1:-1,span=i?D-d:D-r;
  const room=dir>0?D-x:x;
  if(remaining+exit<=room){
   if(i&&remaining<r)return null;
   points.push([x+dir*remaining,y]);forward=room-remaining;break;
  }
  if(!labyrinth||remaining<span+r||i&&span<routing.bendRun*d)return null;
  const next=x+dir*span;
  points.push([next,y]);remaining-=span;
  // A vertical terminal finishes before the driver band. Leave the
  // complete discharge corridor clear, including the motor allowance.
  if(remaining<d+r){
   points.push([next,y+remaining]);depthUsed=y+remaining+exit;forward=exit;break;
  }
  if(routing.bendRun>1)return null;
  points.push([next,y+d]);remaining-=d;depthUsed+=d;
  if(depthUsed+frame>maxHeight)return null;
 }
 if(!forward)return null;
 const h=Math.max(Math.sqrt(section),depthUsed+frame);
 if(h>maxHeight)return null;
 const width=section/h,center=(depthUsed+h)/2;
 const part={...c,label:'Rear chamber',kind:'chamber',diam:2*Math.sqrt(section/Math.PI),
  sectionHeight:h,sectionWidth:width,grossVolume:gross,portDisplacement:displacement};
 const chamber={x:0,y:0,w:D,h,part,rotated:false};
 const boxes=points.slice(1).map(([x,y],i)=>{
  const [u,v]=points[i];
  return rect(x===u?[x-r,v,x+r,y]:[Math.min(x,u),y-r,Math.max(x,u),y+r]);
 });
 for(const [x,y] of points.slice(1,-1))boxes.push(rect([x-r,y-r,x+r,y+r]));
 const air=projectedAirRegions(chamber,boxes,d);
 if(!air.connected||air.substantiveSplit)return null;
 const base={...success,axis:'x',from:c.id,to:'air',forward:0};
 const driver={...base,type:'driver',diam:frame,length:motor,back:motor,sign:1,at:0,center,clearance:{front:frame/2,rear:frame/2}};
 const duct={...base,type:'port',diam:d,length:L,back:L,sign:-1,at:D,center:r,points,boxes,bends:points.length-2,
   minimumMouthClearance:exit,mouthClearance:forward,mouthClearanceRatio:forward/d,
   portPart:{id:p.id,kind:'port',area:p.area,diam:d,depth:L,label:'Rear port'}};
 const boards=[interval('x',0,0,center-frame/2),interval('x',0,center+frame/2,h),
  interval('x',D,d,h),interval('y',0,0,D),interval('y',h,0,D)].filter(b=>b.hi>b.lo);
 const scale=Math.min(8,440/D,220/h),H=Math.max(108,h*scale+52);
 return {mode:'cabinet',generator:'internal-reflex',chambers:[chamber],mounts:[driver,duct],boards,notes:[],routing,
  portGap:frame/2,assumedWidth:width,projectedAirAudit:{[c.id]:air},grossVolumeAccounted:true,
  portDisplacement:{[p.id]:{[c.id]:{length:L,displacement}}},scale,W:500,H,offsetX:250-D*scale/2,offsetY:(H-h*scale)/2};
}
