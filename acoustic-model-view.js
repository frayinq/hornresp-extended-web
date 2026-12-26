const {directAcousticNetwork,drawDirectAcousticNetwork}=await import(new URL("./acoustic-direct-network.js"+new URL(import.meta.url).search,import.meta.url));
/** An unfolded acoustic projection. Geometry derives only from the native model,
 * without cabinet packing, gross displacement, fitting or acoustic compensation.
 * Areas are drawn as equivalent circular diameters, not a claimed box width.
 */
const {portCavities}=await import(new URL("./enclosure-port-topology.js"+new URL(import.meta.url).search,import.meta.url));
const {pathScope,stationControlLabel}=await import(new URL("./model-labels.js"+new URL(import.meta.url).search,import.meta.url));
const {annotateStations}=await import(new URL("./station-annotations.js"+new URL(import.meta.url).search,import.meta.url));
const {drawDriverProfile}=await import(new URL("./schematic-driver-art.js"+new URL(import.meta.url).search,import.meta.url));
const positive=v=>Number.isFinite(+v)&&+v>0;
const diameter=a=>2*Math.sqrt(Math.max(0,+a||0)/Math.PI);
const componentName=id=>id==='frontchamber'?'Vtc':id==='rearchamber'?'Vrc':id==='rearport'?'P':id.replace('chamber','C').replace('port','P');
const nativeComponents=new Set(['unbaffled','infinite_baffle','flat_baffle','h_frame','u_frame']);
export function acousticPlan({groups=[],geometry=[],template}){
 const paths=groups.map(g=>({...g,length:g.parts.reduce((s,p)=>s+(positive(p.l)?+p.l:0),0)})).filter(g=>g.length>0);
 const parts=geometry.filter(p=>positive(p.diam)&&(positive(p.depth)||
  (template.family==='direct'&&p.kind==='port'&&p.depth===0))).map(p=>({...p,
  area:p.kind==='chamber'?p.volume*1000/p.depth:p.area,
  name:componentName(p.id),
  connection:p.kind==='port'?portCavities[template.id]?.[+p.id.replace('port','')-1]?.map(n=>'C'+n)??(p.id==='rearport'?['Vrc']:[]):[]
 }));
 return {paths,parts};
}
export function drawAcousticModel(container,{template,state,groups,geometry,driverArea,passiveArea,baffleArea,frontDepth,rearDepth,driverOuter,driverDepth,tapLabels,getValue,units,profileRadius,svg,html,lengthLabel,areaLabel,volumeLabel,componentKeys}){
 const {paths,parts}=acousticPlan({groups,geometry,template});
 const W=500,left=31,right=469,span=right-left;
 const maxLength=Math.max(1,frontDepth+rearDepth,driverDepth,...paths.map(p=>p.length),...parts.map(p=>p.depth));
 const maxDiameter=Math.max(1,driverOuter,diameter(baffleArea),diameter(passiveArea),...paths.flatMap(g=>g.parts.flatMap(p=>[diameter(p.a),diameter(p.b)])),...parts.map(p=>p.diam));
 // In a direct acoustic view the components can share one or two
 // dimension rows. Fit the *whole* row and use its full width rather
 // than shrinking each item to a generic cabinet thumbnail.
 const inlineDriver=paths.length===0&&!nativeComponents.has(template.id)&&driverArea>0;
 const inlineItems=paths.length===0?[...parts,...(inlineDriver?[{id:'driver',depth:driverDepth,diam:driverOuter,kind:'driver'}]:[])]:[];
 const chunks=inlineItems.length>5?[inlineItems.slice(0,Math.ceil(inlineItems.length/2)),inlineItems.slice(Math.ceil(inlineItems.length/2))]:[inlineItems];
 const minGap=14;
 const rowConstraint=Math.min(...chunks.filter(c=>c.length).map(c=>(span-minGap*(c.length-1))/c.reduce((n,p)=>n+p.depth,0)),Infinity);
 const s=Math.min(span/maxLength,(inlineItems.length?168:112)/maxDiameter,rowConstraint,8);
 const model=svg('svg',{viewBox:'0 0 500 100',role:'img',class:'hr-schematic-svg hr-model-cutaway hr-acoustic-model','aria-label':template.label+' unfolded acoustic model','data-acoustic-view':'true','data-size-scale':s,'data-sectional-width':'equivalent-circular'});
 model.append(svg('desc',{},'Straight native acoustic lengths and equivalent circular cross-sectional diameters; net chamber volume only. Connectors denote acoustic junctions, not additional duct lengths. No cabinet packing is inferred.'));
 const figure=html('figure','hr-schematic-figure'),caption=html('figcaption','hr-schematic-readouts');
 figure.dataset.modelRows=String(Math.max(1,Math.min(3,paths.length||(inlineItems.length>5?2:1))));
 let y=10;
 const stationGroups=new Map(),componentAnchors=new Map(),driverAnchors=[];
 const connect=(a,b,id,spine=null)=>{
  if(!a||!b)return;
  const z=spine??(a.x+b.x)/2,pts=[a,[z,a.y],[z,b.y],b].map(p=>Array.isArray(p)?p:[p.x,p.y]);
  const wire=svg('path',{d:path(pts),class:'hr-acoustic-link',fill:'none','data-acoustic-junction':id});
  wire.append(svg('title',{},id+' · acoustic connection only'));model.append(wire);
 };
 const text=(x,z,label,anchor='start')=>model.append(svg('text',{x,y:z,class:'hr-schematic-station','text-anchor':anchor},label));
 const line=(x1,y1,x2,y2,cl,attrs={})=>svg('line',{x1,y1,x2,y2,class:cl,...attrs});
 const path=pts=>pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(4)+','+y.toFixed(4)).join(' ');
 function detail(label,measurements){
  const panel=html('div','hr-schematic-readout'),dl=html('dl','hr-schematic-measures');dl.dataset.measureCount=String(measurements.length);
  panel.append(html('p','hr-schematic-readout-path',label),dl);
  for(const [key,value] of measurements){const d=html('div','hr-schematic-measure');d.append(html('dt','',key),html('dd','',value));dl.append(d);}
  caption.append(panel);
 }
 const network=directAcousticNetwork(template,state,parts,{driverArea,driverOuter,driverDepth,passiveArea});
 if(network){
  drawDirectAcousticNetwork(model,network,{svg,detail,text,line,lengthLabel,areaLabel,volumeLabel,componentKeys,units,getValue,driverArea,driverOuter,driverDepth,state});
  figure.append(model,caption);container.replaceChildren(figure);return;
 }
 for(const group of paths){
  const active=group.parts.filter(p=>positive(p.l)),h=Math.max(1,...active.flatMap(p=>[diameter(p.a),diameter(p.b)]))*s;
  const cy=y+19+h/2,x0=(W-group.length*s)/2;
  text(left,y+9,group.label);
  let x=x0,distance=0;
  const layer=svg('g',{'data-path-group':group.id,'data-fold-count':0,'data-path-length-cm':group.length});
  let stations=[];
  for(const [i,p] of active.entries()){
   const a=[],b=[],L=+p.l,station=(group.stationOffset??1)+i;
   for(let j=0;j<=32;j++){const t=j/32,r=profileRadius(p,t)*s;a.push([x+L*s*t,cy-r]);b.push([x+L*s*t,cy+r]);}
   const d=svg('path',{d:path([...a,...b.reverse()])+' Z',class:'hr-schematic-horn hr-fold-passage hr-color-'+(i%2),'data-horn-segment':i+1,'data-length-cm':L,'data-area-start-cm2':p.a,'data-area-end-cm2':p.b});
   d.append(svg('title',{},stationControlLabel(pathScope(template,group.id),station)+'–'+stationControlLabel(pathScope(template,group.id),station+1)+': '+lengthLabel(L,units)));
   layer.append(d,svg('path',{d:path(a),class:'hr-fold-wall',fill:'none'}),svg('path',{d:path(b),class:'hr-fold-wall',fill:'none'}),line(x,cy-diameter(p.a)*s/2,x,cy+diameter(p.a)*s/2,'hr-fold-station',{'data-station':i+1,'data-distance-cm':distance}));
   stations.push({x,station:i+1,native:station,r:diameter(p.a)*s/2});
   x+=L*s;distance+=L;
  }
  const p=active.at(-1),station=(group.stationOffset??1)+active.length;
  stations.push({x,station:active.length+1,native:station,r:diameter(p.b)*s/2});
  layer.append(line(x,cy-diameter(p.b)*s/2,x,cy+diameter(p.b)*s/2,'hr-fold-station',{'data-station':active.length+1,'data-distance-cm':distance}),line(x0,cy,x,cy,'hr-schematic-center'));
  model.append(layer);
  const annotation=svg('g',{'data-station-annotations':group.id});
  annotateStations(annotation,stations.map(st=>({id:st.station,label:stationControlLabel(pathScope(template,group.id),st.native),outer:{x:st.x,y:cy+st.r},inner:{x:st.x,y:cy-st.r},priority:st.station===1||st.station===stations.length?3:1})),svg,{width:W});
  model.append(annotation);
  stationGroups.set(group.id,stations.map(st=>({...st,y:cy+st.r})));
  y=cy+h/2+22;
  if(template.mode==='offset'&&group.id==='main'||template.mode==='stubbed'&&group.id==='main'||template.mode==='compound'){
   const key=template.mode==='offset'?'entrystation':template.mode==='stubbed'?'stubstation':group.id+'entrystation',n=getValue(key);
   const st=stations[n-1];if(st){const label=template.mode==='stubbed'?'Stub junction':'Driver entry';model.append(line(st.x,cy-h/2-4,st.x,cy+h/2+4,'hr-direct-reference-plane',{'data-entry-station':n}),svg('title',{},label+' S'+n));}
  }
  detail(group.label,[['Length',lengthLabel(group.length,units)],['Start area',areaLabel(active[0].a,units)],['End area',areaLabel(p.b,units)]]);
 }
 const slots=new Map();
 if(inlineItems.length){
  let rowY=y;
  for(const row of chunks){
    const widths=row.map(p=>p.depth*s),rowWidth=widths.reduce((n,w)=>n+w,0)+minGap*(row.length-1);
    const rowH=Math.max(1,...row.map(p=>p.diam*s));
    let xx=(W-rowWidth)/2;
    row.forEach((p,i)=>{slots.set(p.id,{x:xx,cy:rowY+22+rowH/2,top:rowY,rowH});xx+=widths[i]+minGap;});
    rowY+=rowH+40;
  }
  y=rowY;
 }
 let pending=null;
 for(const part of parts){
  const h=part.diam*s,w=part.depth*s,half=span/2-12;
  const slot=slots.get(part.id);
  const side=!slot&&w<=half&&part.diam*s<=112;
  if(pending&&!side){y+=pending;pending=null;}
  const second=!!pending;
  const cx=side?(second?W*.75:W*.25):W/2;
  const cy=slot?slot.cy:y+18+h/2,x=slot?slot.x:cx-w/2,[q,l]=componentKeys(part);
  const title=part.name+(part.connection.length?' · '+part.connection.join(' ↔ ')+(part.connection.length===1?' ↔ Air':''):'');
  if(slot){text(x+w/2,slot.top+13,part.name,'middle');}
  else text(side?(second?W/2+12:left):left,y+9,title);
  const node=svg('rect',{x,y:cy-h/2,width:w,height:h,class:'hr-schematic-'+part.kind,'data-acoustic-component':part.id,'data-model-depth-cm':part.depth,'data-model-area-cm2':part.area,'data-equivalent-diameter-cm':part.diam,...(part.kind==='chamber'?{'data-model-volume-l':part.volume}:{})});
  componentAnchors.set(part.id,{left:{x,y:cy},right:{x:x+w,y:cy}});
  node.append(svg('title',{},title+' · '+part.label+': '+(part.kind==='chamber'?volumeLabel(part.volume,units,q)+' net · ':'')+lengthLabel(part.depth,units,l)+' × '+areaLabel(part.area,units,part.kind==='port'?q:null)+' (equivalent section)'));model.append(node,line(x,cy,x+w,cy,'hr-schematic-center'));
  const measurements=part.kind==='chamber'?[['Net volume',volumeLabel(part.volume,units,q)],['Depth',lengthLabel(part.depth,units,l)],['Cross-section',areaLabel(part.area,units)]]:[['Area',areaLabel(part.area,units,q)],['Length',lengthLabel(part.depth,units,l)]];
  const lo=part.kind==='chamber'&&/^chamber[1-9]$/.test(part.id)?getValue('lo'+part.id.slice(-1)):0;
  if(lo>0&&lo<=part.depth){const mark=x+lo*s;model.append(line(mark,cy-h/2,mark,cy+h/2,'hr-direct-reference-plane',{'data-lo-cm':lo}));detail(part.name+' · Lo',[['Driver offset',lengthLabel(lo,units)]]);}
  if(part.connection.length)measurements.push(['Connects',part.connection.join(' ↔ ')+(part.connection.length===1?' ↔ Air':'')]);
  detail(part.label,measurements);
  if(slot)continue;
  const row=18+h+15;
  if(!side)y+=row;
  else if(second){y+=Math.max(pending,row);pending=null;}
  else pending=row;
 }
 if(pending)y+=pending;
 // The unfolded horn has real source stations but does not claim a folded
 // mount. Each native source is drawn once and connected by dotted lines.
 const station=(g,i)=>{const a=stationGroups.get(g);return a?.[i<0?a.length+i:i];};
 const component=id=>componentAnchors.get(id);
 if(driverArea>0&&paths.length){
  let entries=[];
  const main=stationGroups.get('main');
  if(template.mode==='tapped'){
   entries=(tapLabels.length?tapLabels:[{index:1,mount:'single',pair:state.taps??template.taps}]).map(item=>({...item,front:station('main',item.pair[0]-1),rear:station('main',item.pair[1]-1)}));
  }else if(template.mode==='paraflex'){
   const n=Number(template.id.slice(2))||1,left=n===1||n===3;
   const mainFeed=left?station('mainClosed',-1):station('mainBetween',-1),mainReturn=left?station('mainBetween',-1):station('mainClosed',-1);
   const loop=station('loopClosed',-1),exitIn=station('loopExit',0),exitOut=station('loopExit',-1),middleEnd=station('loopMiddle',-1);
   connect(station('mainClosed',-1),station('mainBetween',0),'Main path continuation',W-10);
   connect(station('mainBetween',-1),station('mainMouth',0),'Main path continuation',W-20);
   connect(loop,station('loopMiddle',0),'Loop path continuation',10);
   let f=mainFeed,r=loop;
   if(n<3){connect(middleEnd,exitIn,'H7 return junction',W-15);connect(exitOut,mainReturn,'Main return junction',W-8);}
   else if(n===3){connect(middleEnd,mainReturn,'H6 return junction',W-12);connect(exitOut,mainFeed,'H7 main feed',W-6);f=exitIn;}
   else{connect(middleEnd,mainReturn,'H6 return junction',W-12);connect(loop,exitIn,'H7 loop feed',8);r=exitOut;}
   entries=[{index:1,front:f,rear:r}];
  }else if(template.mode==='compound'){
   entries=[{index:1,front:station('front',(getValue('frontentrystation')||1)-1),rear:station('rear',(getValue('rearentrystation')||1)-1)}];
  }else{
   if(template.mode==='stubbed')connect(station('main',(getValue('stubstation')||1)-1),station('stub',0),'Stub junction',W-12);
   const source=station('main',template.mode==='offset'?(getValue('entrystation')||1)-1:0);
   entries=[{index:1,front:template.mode==='serial-rear'?null:source,rear:template.mode==='serial-rear'?source:null}];
  }
  const h=driverOuter*s,w=driverDepth*s;
  for(const entry of entries){
   // A single horn can have multiple explicitly mounted sources; each
   // source retains its own native selected station pair.
   const fx=entry.front?.x??W*.25,rx=entry.rear?.x??W*.75,cx=Math.max(left+w/2,Math.min(right-w/2,(fx+rx)/2)),cy=y+16+h/2,leftSide={x:cx-w/2,y:cy},rightSide={x:cx+w/2,y:cy},flip=fx>rx;
   const glyph=svg('g',{'data-horn-driver':entry.index,'data-tap-front':entry.pair?.[0]??'','data-tap-rear':entry.pair?.[1]??'','data-acoustic-junctions':'true'});
   drawDriverProfile(glyph,(u,v)=>[cx-w/2+(flip?1-u:u)*w,cy+v*h/2],svg);model.append(glyph);
   const f=flip?rightSide:leftSide,r=flip?leftSide:rightSide;
   // Optional chamber and inline duct are part of the acoustic chain.
   function chain(source,face,chamberId,ductId,name,spine){
    const ch=component(chamberId),duct=component(ductId);
    let cur=face;
    if(ch){connect(cur,ch.left,name+' chamber',spine);cur=ch.right;}
    if(duct){connect(cur,duct.left,name+' duct',spine);cur=duct.right;}
    if(source)connect(cur,source,name+' station',!ch&&!duct&&template.mode==='tapped'?source.x:spine);
    return cur;
   }
   chain(entry.front,f,'frontchamber','port1','Front',6);
   const rearEnd=chain(entry.rear,r,'rearchamber','rearport','Rear',W-6);
   if(!entry.rear&&component('rearport'))connect(rearEnd,{x:W-12,y:rearEnd.y},'Rear mouth',W-8);
   text(cx,cy+h/2+12,'M'+entry.index+(entry.mount==='isobaric'?' ×2':''),'middle');y=cy+h/2+24;
  }
  detail('Driver',[['Sd',areaLabel(driverArea,units,'driver:Sd')],['Diameter'+(state.hornrespDriver?.dimensionsCm?.diameter?'':' (est.)'),lengthLabel(driverOuter,units)],['Mounting depth'+(state.hornrespDriver?.dimensionsCm?.depth?'':' (est.)'),lengthLabel(driverDepth,units)]]);
 }else if(driverArea>0){
  const slot=slots.get('driver');
  const driverH=driverOuter*s,baffleH=nativeComponents.has(template.id)?diameter(baffleArea)*s:0,cy=slot?slot.cy:y+18+Math.max(driverH,baffleH)/2,cx=slot?slot.x:nativeComponents.has(template.id)&&frontDepth+rearDepth>0?(W-(frontDepth+rearDepth)*s)/2+rearDepth*s:W/2;
  if(slot)text(slot.x+driverDepth*s/2,slot.top+13,'M1','middle');else text(left,y+9,'Driver');
  const g=svg('g',{'data-component':'driver','data-driver-area-cm2':driverArea,'data-diameter-cm':driverOuter,'data-depth-cm':driverDepth});
  drawDriverProfile(g,(u,v)=>[cx+u*driverDepth*s,cy+v*driverH/2],svg);model.append(g);
  if(nativeComponents.has(template.id)&&baffleArea>0){const r=Math.max(driverH,baffleH)/2;model.append(line(cx,cy-r,cx,cy-driverH/2,'hr-schematic-baffle'),line(cx,cy+driverH/2,cx,cy+r,'hr-schematic-baffle'));if(frontDepth||rearDepth){model.append(line(cx-rearDepth*s,cy-r,cx+frontDepth*s,cy-r,'hr-schematic-baffle',{'data-front-depth-cm':frontDepth,'data-rear-depth-cm':rearDepth}),line(cx-rearDepth*s,cy+r,cx+frontDepth*s,cy+r,'hr-schematic-baffle'));}y=Math.max(y,cy+r+10);}
  if(!slot)y=Math.max(y,cy+driverH/2+15);
  detail('Driver',[['Sd',areaLabel(driverArea,units,'driver:Sd')],['Diameter'+(state.hornrespDriver?.dimensionsCm?.diameter?'':' (est.)'),lengthLabel(driverOuter,units)],['Mounting depth'+(state.hornrespDriver?.dimensionsCm?.depth?'':' (est.)'),lengthLabel(driverDepth,units)]]);
 }
 if(passiveArea>0){
  const r=diameter(passiveArea)*s/2,cy=y+18+r;
  text(left,y+9,'PR');model.append(line(W/2,cy-r,W/2,cy+r,'hr-schematic-baffle',{'data-passive-area-cm2':passiveArea}));detail('Passive radiator',[['Area',areaLabel(passiveArea,units,'param:Sp1')]]);y=cy+r+15;
 }
 model.setAttribute('viewBox','0 0 '+W+' '+Math.max(y,80));
 figure.append(model,caption);container.replaceChildren(figure);
}
