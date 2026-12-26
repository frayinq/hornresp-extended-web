/** Arrange native acoustic elements as a connected *network*, not a cabinet.
 * Reference topology provides coordinates and connectivity only. Every
 * acoustic chamber and port is drawn to one common dimensional scale.
 */
const {getTopologyDiagram}=await import(new URL("./topology-diagram-data.js"+new URL(import.meta.url).search,import.meta.url));
const {drawDriverProfile}=await import(new URL("./schematic-driver-art.js"+new URL(import.meta.url).search,import.meta.url));
const d=a=>2*Math.sqrt(Math.max(0,a)/Math.PI);
const near=(a,b)=>Math.abs(a-b)<1e-4;
const physicalId=n=>n.id==='ch'?'rearchamber':n.id==='rear-port'?'rearport':/^c\d+$/.test(n.id)?'chamber'+n.id.slice(1):/^p\d+$/.test(n.id)?'port'+n.id.slice(1):null;
function cluster(nodes,axis,tolerance){
 const rows=[];
 for(const n of [...nodes].sort((a,b)=>a[axis]-b[axis])){
  const p=rows.at(-1);
  if(p&&n[axis]-p.start<=tolerance)p.nodes.push(n);
  else rows.push({start:n[axis],nodes:[n]});
 }
 return rows;
}
export function directAcousticNetwork(template,state,parts,{driverArea,driverOuter,driverDepth,passiveArea}){
 const topology=getTopologyDiagram(template,state);
 if(!topology||!parts.length||template.family!=='direct')return null;
 const partById=new Map(parts.map(p=>[p.id,p]));
 const nodes=topology.nodes.map(n=>{
  const id=physicalId(n),part=partById.get(id);
  if(id&&!part)return null;
  if(n.kind==='driver'&&driverArea>0)return {...n,width:driverDepth,height:driverOuter,kind:'driver'};
  if(n.kind==='passive'&&passiveArea>0)return {...n,width:0,height:d(passiveArea),kind:'passive'};
  if(part)return {...n,width:part.depth,height:part.diam,part};
  return {...n,width:0,height:0};
 }).filter(Boolean);
 if(!parts.every(p=>nodes.some(n=>n.part===p)))return null;
 // Cluster columns and rows only when reference points are close, and never
 // collide two physical components on the same cell. Keep logical order.
 let cols=cluster(nodes,'x',9),rows=cluster(nodes,'y',9);
 const cellOf=n=>[cols.findIndex(c=>c.nodes.includes(n)),rows.findIndex(c=>c.nodes.includes(n))];
 if(nodes.some(n=>nodes.some(m=>m!==n&&n.width&&m.width&&String(cellOf(n))===String(cellOf(m))))){cols=cluster(nodes,'x',0);rows=cluster(nodes,'y',0);}
 const W=500,H=238,gx=15,gy=19,pad=16;
 const widths=cols.map(c=>Math.max(0,...c.nodes.map(n=>n.width))),heights=rows.map(c=>Math.max(0,...c.nodes.map(n=>n.height)));
 const sum=x=>x.reduce((n,p)=>n+p,0);
 const minX=widths.filter(v=>v===0).length*7,minY=heights.filter(v=>v===0).length*7;
 const scale=Math.min((W-2*pad-gx*(cols.length-1)-minX)/Math.max(1,sum(widths)),(H-2*pad-gy*(rows.length-1)-minY)/Math.max(1,sum(heights)),8);
 if(!(scale>0))return null;
 const columnWidths=widths.map(v=>Math.max(7,v*scale)),rowHeights=heights.map(v=>Math.max(7,v*scale));
 const x0=(W-sum(columnWidths)-(cols.length-1)*gx)/2,y0=(H-sum(rowHeights)-(rows.length-1)*gy)/2;
 const centers=(arr,offset,gap)=>arr.map((v,i)=>offset+sum(arr.slice(0,i))+gap*i+v/2);
 const xx=centers(columnWidths,x0,gx),yy=centers(rowHeights,y0,gy);
 const placed=nodes.map(n=>{const [col,row]=cellOf(n);return {...n,cx:xx[col],cy:yy[row],w:n.width*scale,h:n.height*scale};});
 const byId=new Map(placed.map(n=>[n.id,n]));
 return {width:W,height:H,scale,nodes:placed,edges:topology.edges.filter(e=>byId.has(e.from)&&byId.has(e.to))};
}
const pointToward=(n,m)=>{
 const x=m.cx-n.cx,y=m.cy-n.cy;
 if(!n.w&&!n.h||n.kind==='passive')return [n.cx,n.cy];
 if(n.part?.kind==='port'||n.kind==='driver')return [n.cx+(x<0?-1:1)*n.w/2,n.cy];
 if(Math.abs(x)>=Math.abs(y)&&n.w)return [n.cx+Math.sign(x)*n.w/2,n.cy];
 return [n.cx,n.cy+Math.sign(y)*n.h/2];
};
export function drawDirectAcousticNetwork(model,network,{svg,detail,text,line,lengthLabel,areaLabel,volumeLabel,componentKeys,units,getValue,driverArea,driverOuter,driverDepth,state}){
 const put=(...n)=>model.append(...n),byId=new Map(network.nodes.map(n=>[n.id,n])),s=network.scale;
 // Dimensionless connections use a visibly dotted line; no drawn connector
 // is counted as part of the native port/duct. Native parts stay solid.
 for(const e of network.edges){
  const a=byId.get(e.from),b=byId.get(e.to),p=pointToward(a,b),q=pointToward(b,a);
  const mid=(p[0]+q[0])/2;
  const pts=near(p[0],q[0])||near(p[1],q[1])?[p,q]:[p,[mid,p[1]],[mid,q[1]],q];
  const edge=svg('path',{d:'M'+pts.map(p=>p.join(',')).join(' L'),class:'hr-acoustic-link',fill:'none','data-acoustic-from':e.from,'data-acoustic-to':e.to});
  edge.append(svg('title',{},'Acoustic connection only; no extra duct length'));put(edge);
 }
 for(const n of network.nodes){
  const x=n.cx-n.w/2,y=n.cy-n.h/2;
  if(n.part){
   const part=n.part,[q,l]=componentKeys(part);
   const node=svg('rect',{x,y,width:n.w,height:n.h,class:'hr-schematic-'+part.kind,'data-acoustic-component':part.id,'data-model-depth-cm':part.depth,'data-model-area-cm2':part.area,'data-equivalent-diameter-cm':part.diam,...(part.kind==='chamber'?{'data-model-volume-l':part.volume}:{})});
   node.append(svg('title',{},part.label+': '+(part.kind==='chamber'?volumeLabel(part.volume,units,q)+' net · ':'')+lengthLabel(part.depth,units,l)+' × '+areaLabel(part.area,units,part.kind==='port'?q:null)+' (equivalent section)'));
   if(part.kind==='port'&&part.depth<part.diam*.01){
    // The ends of a very short outlined rectangle rasterize as a cap.
    // Keep the dimensioned node for assistive data. Mark only the two
    // edges of the opening, leaving the acoustic connection unobstructed.
    node.setAttribute('style','fill:none;stroke:none');
    node.setAttribute('data-reference-aperture-plane','true');
    put(node);
    for(const edge of [y,y+n.h])put(line(n.cx-3,edge,n.cx+3,edge,'hr-direct-wall'));
   }else put(node,line(x,n.cy,x+n.w,n.cy,'hr-schematic-center'));
   text(n.cx,n.h>20&&n.w>24?n.cy+4:y-5,part.name,'middle');
   const lo=part.kind==='chamber'&&/^chamber[1-9]$/.test(part.id)?getValue('lo'+part.id.slice(-1)):0;
   if(lo>0&&lo<=part.depth)put(line(x+lo*s,y,x+lo*s,y+n.h,'hr-direct-reference-plane',{'data-lo-cm':lo}));
   const measurements=part.kind==='chamber'?[['Net volume',volumeLabel(part.volume,units,q)],['Depth',lengthLabel(part.depth,units,l)],['Cross-section',areaLabel(part.area,units)]]:[['Area',areaLabel(part.area,units,q)],['Length',lengthLabel(part.depth,units,l)]];
   if(lo>0)measurements.push(['Driver offset',lengthLabel(lo,units)]);
   detail(part.label,measurements);
  }else if(n.kind==='driver'){
   const front=byId.get('front')??byId.get('c1'),flip=front&&front.cx>n.cx;
   const g=svg('g',{'data-component':'driver','data-driver-area-cm2':driverArea,'data-diameter-cm':driverOuter,'data-depth-cm':driverDepth});
   drawDriverProfile(g,(u,v)=>[x+(flip?1-u:u)*n.w,n.cy+v*n.h/2],svg);put(g);
   detail('Driver',[['Sd',areaLabel(driverArea,units,'driver:Sd')],['Diameter'+(state.hornrespDriver?.dimensionsCm?.diameter?'':' (est.)'),lengthLabel(driverOuter,units)],['Mounting depth'+(state.hornrespDriver?.dimensionsCm?.depth?'':' (est.)'),lengthLabel(driverDepth,units)]]);
  }else if(n.kind==='passive'){
   put(line(n.cx,y,n.cx,y+n.h,'hr-schematic-baffle',{'data-passive-radiator':'true'}));text(n.cx,y-4,'PR','middle');
  }else if(n.kind==='air'||n.kind==='mouth'){
   put(line(n.cx,n.cy-5,n.cx,n.cy+5,'hr-fold-mouth',{'data-acoustic-air':n.id}));
  }else if(n.kind==='junction')put(svg('circle',{cx:n.cx,cy:n.cy,r:1.8,class:'hr-acoustic-junction'}));
 }
 model.setAttribute('data-size-scale',s);model.setAttribute('data-network-layout','true');model.setAttribute('viewBox','0 0 '+network.width+' '+network.height);
}
