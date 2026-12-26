/** Native-depth, full-bore reflex candidates. Dimensions are cm. No pixels
 * or previous frame coordinates take part in the feasibility calculation. */
const {projectedAirRegions}=await import(new URL("./projected-air-regions.js"+new URL(import.meta.url).search,import.meta.url));
const board=(axis,at,lo,hi)=>({axis,at,lo,hi});
const strip=([x,y],[u,v],r)=>({x0:Math.min(x,u)-(x===u?r:0),x1:Math.max(x,u)+(x===u?r:0),
 y0:Math.min(y,v)-(y===v?r:0),y1:Math.max(y,v)+(y===v?r:0)});
const near=(a,b)=>Math.abs(a-b)<=1e-7;
const length=pts=>pts.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1]),0);

// The independent router receives the same port end constraints as the
// analytical constructor. A shortest connector is only a proposal.
export function wallPorts(intent,routing,{external=false,labyrinth=true,router=null}={}){
 if(intent.id!=='bass-reflex'||!intent.single||intent.rooms.length!==1||intent.ports.length!==1)return [];
 const {frame,motor}=intent,c=intent.rooms[0],p=intent.ports[0],D=c.depth,L=p.length;
 const d=2*Math.sqrt(p.area/Math.PI),r=d/2,exit=d*routing.mouthClearance;
 const reserve=motor+frame/2;
 if(!(D>=reserve&&L>0&&frame>0&&d>0))return [];
 const displacement=external?0:p.area*L/1000,gross=c.volume+displacement,section=gross*1000/D;
 const ceiling=section/Math.max(frame,d),natural=Math.sqrt(section),floor=frame+d;
 const choices=[];
 function offer(h,vertical,seed,forward){
  if(h>ceiling+1e-7||h<floor-1e-7||forward<exit-1e-7||!Number.isFinite(h))return;
  const center=(d+h)/2;
  let points=seed;
  if(router&&!external){
   const obstacle={x:-r,y:center-frame/2-r,width:reserve+d,height:frame+d};
   points=router(seed,obstacle);
   if(!points||points.length!==seed.length||points.some((v,i)=>!v.every((x,j)=>near(x,seed[i][j]))))return;
  }
  if(!near(length(points),L))return;
  const boxes=points.slice(1).map((b,i)=>strip(points[i],b,r));
  for(const [x,y] of points.slice(1,-1))boxes.push({x0:x-r,x1:x+r,y0:y-r,y1:y+r});
  const part={...c,label:'Rear chamber',kind:'chamber',diam:2*Math.sqrt(section/Math.PI),
   sectionHeight:h,sectionWidth:section/h,grossVolume:gross,portDisplacement:displacement};
  const chamber={x:0,y:0,w:D,h,part,rotated:false};
  const air=projectedAirRegions(chamber,external?[]:boxes,d);
  if(!air.connected||air.substantiveSplit)return;
  const base={apertureFits:true,routeFits:true,depthFits:true,from:c.id,to:'air',forward:0};
  const driver={...base,type:'driver',axis:'x',diam:frame,length:motor,back:motor,sign:1,at:0,center,clearance:{front:frame/2,rear:frame/2}};
  const duct={...base,type:'port',diam:d,length:L,back:external?0:L,forward:external?L:0,external,externalExtent:external?L:0,
   sign:-1,axis:vertical?'y':'x',at:vertical?h:D,center:vertical?D-r:r,points,boxes,bends:points.length-2,
   minimumMouthClearance:exit,mouthClearance:forward,mouthClearanceRatio:forward/d,
   portPart:{id:p.id,kind:'port',area:p.area,diam:d,depth:L,label:'Rear port'}};
  const boards=[board('x',0,0,center-frame/2),board('x',0,center+frame/2,h),
   board('x',D,vertical?0:d,h),board('y',0,0,D),board('y',h,0,vertical?D-d:D)].filter(b=>b.hi>b.lo);
  const w=D+(external?L:0),scale=Math.min(8,440/w,220/h),H=Math.max(108,h*scale+52);
  const layout={mode:'cabinet',generator:external?'external-reflex':router?'avoid-wall':'wall-reflex',chambers:[chamber],
   mounts:[driver,duct],boards,notes:[],routing,portGap:frame/2,assumedWidth:section/h,projectedAirAudit:{[c.id]:air},
   grossVolumeAccounted:true,portDisplacement:external?{}:{[p.id]:{[c.id]:{length:L,displacement}}},
   scale,W:500,H,offsetX:250-w*scale/2,offsetY:(H-h*scale)/2};
  // All candidates share their full outer rail. Prefer the least section
  // distortion with a small cost per turn, then the longer outlet reserve.
  choices.push({layout,cost:Math.abs(Math.log(h/natural))+.14*duct.bends+.04*exit/forward});
 }
 if(external){
  const h=2*Math.sqrt(section/Math.PI);
  offer(h,false,[[D,r],[D+L,r]],D);
 }else{
  const h=Math.max(floor,natural);
  // Keep the same face through the straight-to-corner transition.
  // Use the other axis only when this family cannot accommodate a run.
  if(D>=reserve+d){
   const straight=Math.max(h,L+exit);
   offer(straight,true,[[D-r,straight],[D-r,straight-L]],straight-L);
   // Start at the adjacent face. Solve the complete L against both walls.
   // h-r + horizontal = L. End run >= r, outlet corridor >= exit.
   const corner=Math.max(floor,L-D+d+exit,Math.min(natural,L));
   if(labyrinth&&corner<=L){
    const end=D-d+corner-L;
    offer(corner,true,[[D-r,corner],[D-r,r],[end,r]],end);
   }
  }
  if(!choices.length)offer(h,false,[[D,r],[D-L,r]],D-L);
 }
 return choices.sort((a,b)=>a.cost-b.cost).map(c=>c.layout);
}
