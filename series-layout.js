// Closed-form split of a straight coupling through a common baffle.
// Both ducts share outer rails. The driver occupies the middle band.
const {projectedAirRegions}=await import(new URL("./projected-air-regions.js"+new URL(import.meta.url).search,import.meta.url));
const edge=(axis,at,lo,hi)=>({axis,at,lo,hi});
const base={axis:'x',apertureFits:true,routeFits:true,depthFits:true};
export function straightSeries(intent,routing){
 if(intent.id!=='bp6s'||!intent.single||intent.ports.length!==2||intent.rooms.length!==2||intent.rooms.some(c=>c.offset))return null;
 const [a,b]=intent.rooms,[p,q]=intent.ports,{frame,motor}=intent;
 const D=a.depth,E=b.depth,d=2*Math.sqrt(p.area/Math.PI),e=2*Math.sqrt(q.area/Math.PI);
 const L=p.length,M=q.length,m=d*routing.mouthClearance,n=e*routing.mouthClearance;
 if(!(L>0&&M>0&&D>=L+m&&D>=frame/2&&E>=motor+frame/2&&E>=n&&D>=n&&D+E>=M+2*n))return null;
 const rear=Math.max(0,M-D+n,Math.min(M/2,E-n)),front=M-rear;
 const grossA=a.volume+(L*p.area+front*q.area)/1000,grossB=b.volume+rear*q.area/1000;
 const areaA=grossA*1000/D,areaB=grossB*1000/E;
 const maxH=Math.min(areaA/Math.max(frame,d,e),areaB/Math.max(frame,e));
 const h=Math.max(d+frame+e,Math.min(maxH,Math.sqrt((areaA+areaB)/2)));
 if(h>maxH||!Number.isFinite(h))return null;
 const center=(h+e-d)/2;
 const rooms=[a,b].map((c,i)=>{
  const gross=i?grossB:grossA,area=i?areaB:areaA;
  return {part:{...c,label:'Chamber '+(i+1),kind:'chamber',grossVolume:gross,portDisplacement:gross-c.volume,
   sectionWidth:area/h,sectionHeight:h,diam:2*Math.sqrt(area/Math.PI)},x:i?-E:0,y:0,w:c.depth,h,rotated:false};
 });
 const driver={...base,type:'driver',center,at:0,sign:-1,diam:frame,length:motor,back:motor,forward:0,
  from:b.id,to:a.id,clearance:{front:frame/2,rear:frame/2}};
 const port=(part,diam,at,y,start,end,from,to,clearance)=>({...base,type:'port',diam,at,center:y,sign:-1,
  length:part.length,back:at-Math.min(start,end),forward:Math.max(start,end)-at,from,to,
  portPart:{...part,depth:part.length,kind:'port',diam,label:'Port '+part.id.slice(-1)},
  points:[[start,y],[end,y]],boxes:[{x0:Math.min(start,end),x1:Math.max(start,end),y0:y-diam/2,y1:y+diam/2}],
  bends:0,minimumMouthClearance:diam*routing.mouthClearance,mouthClearance:clearance,mouthClearanceRatio:clearance/diam});
 const one=port(p,d,D,h-d/2,D,D-L,a.id,'air',D-L),two=port(q,e,0,e/2,-rear,front,b.id,a.id,Math.min(E-rear,D-front));
 const projectedAirAudit={};
 for(const room of rooms){
  const air=projectedAirRegions(room,[...one.boxes,...two.boxes],Math.min(d,e));
  if(!air.connected||air.substantiveSplit)return null;
  projectedAirAudit[room.part.id]=air;
 }
 const boards=[edge('x',-E,0,h),edge('x',0,e,center-frame/2),edge('x',0,center+frame/2,h),
  edge('x',D,0,h-d),edge('y',0,-E,D),edge('y',h,-E,D)].filter(b=>b.hi>b.lo);
 const scale=Math.min(8,440/(D+E),220/h),H=Math.max(108,h*scale+52);
 const air=(length,part)=>({length,displacement:length*part.area/1000});
 return {mode:'cabinet',generator:'straight-series',chambers:rooms,mounts:[driver,two,one],boards,notes:[],routing,
  portGap:frame/2,assumedWidth:Math.max(areaA,areaB)/h,variableSectionWidths:areaA!==areaB,projectedAirAudit,
  grossVolumeAccounted:true,portDisplacement:{[p.id]:{[a.id]:air(L,p)},[q.id]:{[a.id]:air(front,q),[b.id]:air(rear,q)}},
  scale,W:500,H,offsetX:250-(D-E)*scale/2,offsetY:(H-h*scale)/2};
}
