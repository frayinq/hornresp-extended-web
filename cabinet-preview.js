const {pathScope,stationControlLabel}=await import(new URL("./model-labels.js"+new URL(import.meta.url).search,import.meta.url));
const {annotateStations}=await import(new URL("./station-annotations.js"+new URL(import.meta.url).search,import.meta.url));
const {drawDriverProfile}=await import(new URL("./schematic-driver-art.js"+new URL(import.meta.url).search,import.meta.url));
/** Illustrative cabinets for the chooser. None of these coordinates are solver inputs. */
const {chamberPreviewState}=await import(new URL("./topology-diagram-data.js"+new URL(import.meta.url).search,import.meta.url));
const NS="http://www.w3.org/2000/svg";
const svg=(tag,attrs={},text)=>{
  const n=document.createElementNS(NS,tag);
  for(const [key,value] of Object.entries(attrs)) n.setAttribute(key,value);
  if(text!=null)n.textContent=text;
  return n;
};
const set=(parent,tag,attrs)=>parent.appendChild(svg(tag,attrs));
const rect=(g,x,y,width,height,className)=>set(g,"rect",{x,y,width,height,class:className});
const line=(g,x1,y1,x2,y2,className)=>set(g,"line",{x1,y1,x2,y2,class:className});
const path=(g,d,className)=>set(g,"path",{d,class:className});
const WALL=8;
const classes={
  board:"hr-cabinet-board",line:"hr-cabinet-line",air:"hr-cabinet-air",airway:"hr-cabinet-airway"
};
function board(g,x,y,w,h){
  return set(g,"rect",{x,y,width:w,height:h,class:classes.board,"data-wall-thickness":WALL});
}
// Create one silhouette of the structural boards, rather than outlining a
// rectangle against its neighbor. Duct rails are separate parts, not in this union.
function joinedStock(g,wood){
  if(!wood.length)return;
  const split=i=>[...new Set(wood.flatMap(r=>[r[i],r[i+2]]))].sort((a,b)=>a-b);
  const xs=split(0),ys=split(1),nx=xs.length-1,ny=ys.length-1;
  const grid=Array.from({length:ny},(_,y)=>Array.from({length:nx},(_,x)=>
    wood.some(([l,t,r,b])=>xs[x]>=l&&xs[x+1]<=r&&ys[y]>=t&&ys[y+1]<=b)));
  const edges=new Map();
  const at=(x,y)=>y*xs.length+x;
  const edge=(x,y,u,v,dir)=>{
    const a=at(x,y),b=at(u,v);
    if(!edges.has(a))edges.set(a,[]);
    edges.get(a).push({b,dir});
  };
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)if(grid[y][x]){
    if(!grid[y-1]?.[x])edge(x,y,x+1,y,0);
    if(!grid[y][x+1])edge(x+1,y,x+1,y+1,1);
    if(!grid[y+1]?.[x])edge(x+1,y+1,x,y+1,2);
    if(!grid[y][x-1])edge(x,y+1,x,y,3);
  }
  const xy=k=>[xs[k%xs.length],ys[Math.floor(k/xs.length)]];
  const loops=[];
  while(edges.size){
    const start=edges.keys().next().value;
    let p=start,dir=edges.get(p)[0].dir;
    const loop=[];
    do{
      loop.push(xy(p));
      const next=edges.get(p);
      // Keep wood on the right even if two silhouettes touch at a single corner.
      const pick=[1,0,3,2].map(turn=>next.find(e=>e.dir===(dir+turn)%4)).find(Boolean);
      next.splice(next.indexOf(pick),1);if(!next.length)edges.delete(p);
      p=pick.b;dir=pick.dir;
    }while(p!==start);
    const corners=loop.filter(([x,y],i)=>{
      const [a,b]=loop.at(i-1),[c,d]=loop[(i+1)%loop.length];
      return !(x===a&&x===c||y===b&&y===d);
    });
    loops.push('M'+corners.map(p=>p.join(',')).join(' L')+' Z');
  }
  set(g,"path",{d:loops.join(' '),class:classes.board,"fill-rule":"evenodd",
    "data-component":"joined-direct-stock","data-wall-thickness":WALL});
}
function stock(wood,left,top,right,bottom){
  if(left<right&&top<bottom)wood.push([left,top,right,bottom]);
}
function stockSpans(from,to,holes,draw){
  let start=from;
  for(const [l,r] of [...holes].sort((a,b)=>a[0]-b[0])){
    if(l>start)draw(start,Math.min(l,to));
    start=Math.max(start,r);
  }
  if(start<to)draw(start,to);
}
function vPartition(wood,x,top,bottom,holes=[]){
  stockSpans(top,bottom,holes,(a,b)=>stock(wood,x-WALL/2,a,x+WALL/2,b));
}
function hPartition(wood,y,left,right,holes=[]){
  stockSpans(left,right,holes,(a,b)=>stock(wood,a,y-WALL/2,b,y+WALL/2));
}
const DEFAULT_BOX=[68,48,464,188];
function directBox(g,wood,[x,y,w,h]=DEFAULT_BOX,{left=[],right=[],top=[],bottom=[]}={}){
  rect(g,x+WALL,y+WALL,w-2*WALL,h-2*WALL,classes.airway).setAttribute("style","stroke:none");
  vPartition(wood,x+WALL/2,y,y+h,left);
  vPartition(wood,x+w-WALL/2,y,y+h,right);
  hPartition(wood,y+WALL/2,x,x+w,top);
  hPartition(wood,y+h-WALL/2,x,x+w,bottom);
}
// Defined Roll (#3), authored in face-up coordinates. The basket openings
// remain transparent. Keeping the exact profile here also preserves its contrast
// at icon scale, independently of the cabinet's material/theme colors.
const WOOFER_PROFILE=[
  ["basket", 'M28 23h9l7 11c14 18 28 34 50 41h51c21-7 37-24 51-42l7-10h9l-8 15c-11 17-30 37-50 44H86c-20-7-39-27-50-44z', "#9aa3ac"],
  ["mount-flange", 'M15 16h210v7H15z', "#9aa3ac"],
  ["cone", 'M34 23h172L165 41l-26 11h-38L75 41z', "#5d6771"],
  ["voice-coil", 'M112 26h16l-2 52h-12z', "#9aa3ac"],
  ["magnet", 'M63 80h114v34H63z', "#9aa3ac"],
  ["magnet-inset", 'M63 87h114v21H63z', "#5d6771"]
];
const WOOFER_SURROUND='M25 16c2-7 8-10 14-10h162c6 0 12 3 14 10z';
function driver(g,x,y,r=23,angle=0,{passive=false}={}){
  // Section profile: the flange sits on the baffle faces at both cut edges.
  const a=set(g,"g",{transform:`translate(${x} ${y}) rotate(${angle})`,
    "data-component":passive?"passive-radiator":"driver"});
  if(passive){
    for(const sign of [-1,1]){
      const rim=path(a,`M${-WALL*.55},${sign*r} H${WALL*.52}`,"hr-cabinet-basket");
      rim.setAttribute("style","stroke-width:2.7;stroke-linecap:round");
      rim.setAttribute("data-part","mount-flange");
    }
    // The compliant surround runs all the way from the top flange to the bottom one.
    path(a,`M0,${-r} C${-r*.29},${-r*.82} ${r*.03},${-r*.66} ${-r*.06},${-r*.55}
      V${r*.55} C${r*.03},${r*.66} ${-r*.29},${r*.82} 0,${r}
      C${r*.20},${r*.84} ${r*.28},${r*.69} ${r*.16},${r*.55} V${-r*.55}
      C${r*.28},${-r*.69} ${r*.20},${-r*.84} 0,${-r} Z`,"hr-cabinet-cone")
      .setAttribute("data-part","passive-diaphragm");
    return;
  }
  // The flange is 210 units across, centered at (120, 19.5).
  // Map its ends to the two existing baffle cut edges (+/-r).
  const profile=set(a,"g",{transform:`rotate(-90) scale(${r/105}) translate(-120 -19.5)`,
    "data-profile":"defined-roll"});
  for(const [part,d,fill] of WOOFER_PROFILE)
    set(profile,"path",{d,fill,"data-part":part});
  set(profile,"path",{d:WOOFER_SURROUND,fill:"#5d6771",stroke:"#a0aab4",
    "stroke-width":1.7,"stroke-linejoin":"round","data-part":"surround"});
}
function port(g,x,y,depth,opening=20,angle=0,{outside=false}={}){
  const a=set(g,"g",{transform:`translate(${x} ${y}) rotate(${angle})`,"data-component":"port"});
  const passage=rect(a,outside?-WALL:0,-opening/2,depth+(outside?WALL:0),opening,
    outside?classes.air:classes.airway);
  passage.setAttribute("style","stroke:none");
  // Both open ends have the same clear gap; vent walls are identical to the baffles.
  board(a,0,-opening/2-WALL,depth,WALL);
  board(a,0,opening/2,depth,WALL);
}
const gap=(x,r)=>[x-r,x+r];
function hornAir(scene,points,kind=""){scene.air.push({points,kind});}
function hornPanel(scene,points,shared=false){scene.panels.push({points,shared});}
const hornDriver=(scene,...args)=>{scene.drivers.push(args);};
const hornStation=(scene,...args)=>{scene.stations.push(args);};
function drawJunction(g,x,y,label,tx,ty){
  const group=set(g,"g",{"data-component":"duct-junction","aria-label":label});
  const leader=path(group,`M${x},${y} L${tx},${ty+(ty<y?5:-13)}`,classes.line);
  leader.setAttribute("style","stroke:var(--cabinet-edge);stroke-width:1.2;opacity:.72");
  set(group,"circle",{cx:x,cy:y,r:3.5,fill:"var(--cabinet-air)",stroke:"var(--cabinet-edge)","stroke-width":1.4});
  group.append(svg("text",{x:tx,y:ty,"text-anchor":"middle","font-size":13,"font-weight":600,fill:"var(--ink)"},label));
}
function drawHorn(g,draw,config){
  const scene={air:[],panels:[],drivers:[],stations:[],marks:[],labels:[],experimental:config.experimental,template:config.template};
  draw(scene);
  const coords=points=>points.map(p=>p.map(n=>Number(n.toFixed(3))).join(",")).join(" ");
  const profile=set(g,"g",{"data-component":"joined-cabinet"});
  scene.air.forEach(({points,kind})=>{
    const lined=kind==="rear-chamber"&&config.rearKind==="lined";
    const fill=kind?"color-mix(in srgb,var(--cabinet-interior) 70%,var(--accent))":
      config.stuffing?"color-mix(in srgb,var(--cabinet-interior) 65%,#888)":"var(--cabinet-interior)";
    set(profile,"polygon",{points:coords(points),class:classes.airway,
      style:"fill:"+fill+";"+(lined?"stroke:var(--accent);stroke-width:2;stroke-dasharray:3 4":"stroke:none"),
      ...(kind?{"data-component":kind}: {})});
  });
  // Two passes join the ends and corners cleanly. Each inner divider exists once,
  // as a single centerline with the same stock thickness as the rest of the cabinet.
  for(const edge of [true,false]){
    for(const {points,shared} of scene.panels) {
      const attrs={points:coords(points),fill:"none",
        stroke:edge?"var(--cabinet-edge)":"var(--cabinet-board)",
        "stroke-width":WALL+(edge?1.8:0),"stroke-linejoin":"miter","stroke-linecap":"square"};
      if(!edge){attrs["data-wall-thickness"]=WALL;if(shared)attrs["data-component"]="shared-partition";}
      set(profile,"polyline",attrs);
    }
  }
  // Stations are acoustic cross-sections, never extra pieces of plywood.
  const annotations=[];
  for(const mark of scene.marks){
    const gMark=set(g,"g",{"data-segment-station":mark.label,"aria-label":mark.label+(mark.tap?" · driver tap":"")});
    const attrs={x1:mark.x1,y1:mark.y1,x2:mark.x2,y2:mark.y2,stroke:mark.tap?"var(--accent)":"var(--cabinet-edge)","stroke-width":mark.tap?2:1.15,"stroke-dasharray":"4 4",opacity:mark.tap?1:.65};
    if(!mark.endpoint)set(gMark,"line",attrs);
    if(mark.showLabel||mark.tap){
      if(config.experimental){
        const a={x:mark.x1,y:mark.y1},b={x:mark.x2,y:mark.y2},want={x:mark.tx??mark.x1,y:mark.ty??mark.y1};
        const aNear=Math.hypot(a.x-want.x,a.y-want.y)<=Math.hypot(b.x-want.x,b.y-want.y);
        const parsed=mark.label.match(/(?:^([FR])?S|^Stub )(\d+)/);
        const group=mark.group??(parsed?.[1]==="F"?"front":parsed?.[1]==="R"?"rear":mark.label.startsWith("Stub")?"stub":"main");
        const scope=pathScope(config.template,group),offset=config.template?.sections?.find(p=>p.group===group)?.stationOffset??1;
        const label=parsed?stationControlLabel(scope,Number(parsed[2])+offset-1):mark.label;
        annotations.push({id:group+":"+mark.label,label,outer:aNear?a:b,inner:aNear?b:a,priority:mark.tap?3:mark.endpoint?2:1,font:scope?11:12});
      }else gMark.append(svg("text",{x:mark.tx??mark.x1+3,y:mark.ty??mark.y1+11,"font-size":mark.tap?12:10,"font-weight":mark.tap?650:500,fill:"var(--ink)"},mark.label));
    }
  }
  if(config.experimental){
    const avoid=scene.drivers.map(([x,y,r=23,angle=0])=>{
      const t=angle*Math.PI/180,cs=Math.cos(t),sn=Math.sin(t);
      const corners=[0,r*1.55].flatMap(u=>[-r,r].map(v=>[x+u*cs-v*sn,y+u*sn+v*cs]));
      return {l:Math.min(...corners.map(p=>p[0]))-4,r:Math.max(...corners.map(p=>p[0]))+4,
        t:Math.min(...corners.map(p=>p[1]))-4,b:Math.max(...corners.map(p=>p[1]))+4};
    });
    annotateStations(g,annotations,svg,{width:600,avoid});
  }
  for(const args of scene.drivers){
    if(!config.experimental){driver(g,...args);continue;}
    const [x,y,r=23,angle=0]=args,rad=angle*Math.PI/180;
    const a=set(g,"g",{"data-component":"driver","data-illustrative":"true"});
    drawDriverProfile(a,(u,v)=>[x+u*r*1.55*Math.cos(rad)-v*r*Math.sin(rad),y+u*r*1.55*Math.sin(rad)+v*r*Math.cos(rad)],svg);
  }
  for(const args of scene.stations){
    if(!config.experimental){drawJunction(g,...args);continue;}
    const [x,y,label,tx,ty]=args,station=String(label).match(/S\d+/)?.[0];
    // A visible centered station already identifies the same junction.
    if(station&&!scene.marks.some(mark=>mark.tap&&mark.label.includes(station)))drawJunction(g,x,y,station,tx,ty);
  }
  for(const label of scene.labels){if(config.experimental&&!/^[SH]\d+$/.test(label.text))continue;const item=set(g,"g",{"aria-label":label.text});set(item,"line",{x1:label.x,y1:label.y,x2:label.tx,y2:label.ty+5,stroke:"var(--cabinet-edge)","stroke-width":1,opacity:.75});item.append(svg("text",{x:label.tx,y:label.ty,"font-size":12,"text-anchor":"middle",fill:"var(--ink)"},label.text));}
}
// One straight shared board provides a steady flare in both directions of
// travel around the square return. The loaded layouts drive the opposite run.
const fold={left:90,right:540,top:56,bottom:224,tip:456};
const foldSlope=35/(fold.tip-fold.left);
const foldTop=[[fold.left,fold.top],[fold.right,fold.top],[fold.right,fold.bottom],[fold.left,fold.bottom]];
function foldDividerY(x,fromBottom=false){
  const y=100+(x-fold.left)*foldSlope;
  return fromBottom?fold.top+fold.bottom-y:y;
}
function foldAir(g){hornAir(g,foldTop);}
function foldWalls(g){hornPanel(g,foldTop);}
function foldDivider(g,{mount,fromBottom=false}={}){
  const at=x=>[x,foldDividerY(x,fromBottom)];
  const start=at(fold.left),end=at(fold.tip);
  if(!mount)hornPanel(g,[start,end],true);
  else{
    const [x,r]=mount;
    const span=r/Math.hypot(1,foldSlope);
    hornPanel(g,[start,at(x-span)],true);
    hornPanel(g,[at(x+span),end],true);
  }
}
// An inline chamber is an open-ended pocket at the driver connection,
// not a second sealed box. Its physical dimensions are illustrative only.
function inlineChamber(scene,x,y,r,angle,side,{duct=false,depth=24,kind="throat-chamber"}={}){
  const a=angle*Math.PI/180;
  const xy=(u,v)=>[x+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a)];
  const at=(u,v)=>xy(side*u,v),wide=r,narrow=duct?Math.max(7,r*.48):wide;
  const end=depth+(duct?8:0);
  const points=[at(0,-r),at(depth,-wide),at(end,-narrow),at(end,narrow),at(depth,wide),at(0,r)];
  hornAir(scene,points,kind);
  hornPanel(scene,[at(0,-r),at(depth,-wide),at(end,-narrow)]);
  hornPanel(scene,[at(0,r),at(depth,wide),at(end,narrow)]);
}
function loaded(g,rear,c){

  foldAir(g);foldWalls(g);foldDivider(g,{fromBottom:true});
  const r=18,y=202;
  const {left,bottom}=fold;
  const deck=x=>foldDividerY(x,true);
  // The optional closed/vented rear volume must not remain when disabled.
  hornPanel(g,[[left,deck(left)],[left,y-r]]);
  hornPanel(g,[[left,y+r],[left,bottom]]);
  const angle=rear?0:180;
  if(!rear&&c.rear){
    const back=22,top=deck(left),low=bottom,portTop=193,portBottom=208;
    hornAir(g,[[back,top],[left,top],[left,low],[back,low]],"rear-chamber");
    if(c.rearKind==="vented"&&c.rearDuct){
      hornPanel(g,[[left,top],[back,top],[back,portTop]]);
      hornPanel(g,[[back,portBottom],[back,low],[left,low]]);
      hornAir(g,[[back,portTop],[2,portTop],[2,portBottom],[back,portBottom]]);
      hornPanel(g,[[back,portTop],[2,portTop]]);
      hornPanel(g,[[back,portBottom],[2,portBottom]]);
    } else hornPanel(g,[[left,top],[back,top],[back,low],[left,low]]);
  }
  if(c.front)inlineChamber(g,left,y,r,angle,rear?1:-1,{duct:c.frontDuct,depth:24});
  hornDriver(g,left,y,r,angle);
  foldedMarks(g,foldedStations(c.mainCount,[],c.mainCount/2,{experimental:!!c.experimental}),{fromBottom:true});
}
// Map acoustic stations onto the two runs of the square fold. Choose an
// illustrative fold between a tapped driver's two junctions so those junctions
// land on opposite faces at the same shared partition, without adding walls.
export function foldedStations(count,taps=[],pivot=count/2,{experimental=false}={}){
  if(!Number.isInteger(count)||count<1)return [];
  const selected=taps.filter(n=>Number.isInteger(n)&&n>1&&n<=count);
  if(selected.length===2&&selected[0]<selected[1]){
    const a=selected[0]-1,b=count+1-selected[1];
    pivot=count*a/(a+b);
  }
  pivot=Math.max(.01,Math.min(count-.01,pivot));
  const left=experimental?fold.left:fold.left+25,end=experimental?fold.tip:fold.tip-22;
  return Array.from({length:count+1},(_,i)=>{
    const first=i<=pivot,progress=first?i/pivot:(count-i)/(count-pivot);
    return {station:i+1,first,x:left+(end-left)*progress,tap:selected.includes(i+1)};
  });
}
function foldedMarks(scene,stations,{fromBottom=false}={}){
  const n=stations.length-1,skip=Math.max(1,Math.ceil(n/12));
  for(const p of scene.experimental?stations:stations.slice(1,-1)){
    const endpoint=p.station===1||p.station===stations.length;
    if(!p.tap&&!endpoint&&(p.station-1)%skip!==0)continue;
    const bottom=p.first===fromBottom,divider=foldDividerY(p.x,fromBottom);
    const top=bottom?divider+WALL/2:fold.top+WALL/2;
    const low=bottom?fold.bottom-WALL/2:divider-WALL/2;
    if(low<=top)continue;
    scene.marks.push({label:"S"+p.station,x1:p.x,x2:p.x,y1:top,y2:low,tx:p.x+4,ty:bottom?low-4:top+11,tap:p.tap,endpoint,showLabel:n<=9||endpoint});
  }
}
function tapped(g,closeTap,c){
  foldAir(g);foldWalls(g);hornPanel(g,[[fold.left,fold.top],[fold.left,foldDividerY(fold.left)]]);
  const stations=foldedStations(c.mainCount,c.taps);
  const tap=stations.find(s=>s.tap);
  const x=tap?.x??(closeTap?231:323),r=17;
  foldDivider(g,{mount:[x,r]});
  const y=foldDividerY(x),angle=90+Math.atan(foldSlope)*180/Math.PI;
  if(c.front)inlineChamber(g,x,y,r,angle,-1,{duct:c.frontDuct,depth:20});
  if(c.rear)inlineChamber(g,x,y,r,angle,1,{duct:c.rearDuct,depth:24,kind:"rear-chamber"});
  foldedMarks(g,stations);
  hornDriver(g,x,y,r,angle);
}
function offset(g,n,c){
  const rear=c.rear;
  foldAir(g);
  const {left:start,top}=fold;
  const points=foldedStations(c.mainCount,[c.entry],Math.max(c.mainCount/2,c.entry-.5),{experimental:!!c.experimental});
  const x=points.find(p=>p.tap)?.x??[177,281,386][n],r=17,left=x-33,right=x+34,driveY=c.front?top-20:top,cap=driveY-30;
  if(rear)hornAir(g,[[left,cap],[right,cap],[right,driveY],[left,driveY]],"rear-chamber");
  hornPanel(g,[[start,top],[x-r,top]],true);
  hornPanel(g,[[x+r,top],...foldTop.slice(1)],true);
  if(rear)hornPanel(g,[[left,driveY],[left,cap],[right,cap],[right,driveY]]);
  if(rear&&c.front){hornPanel(g,[[left,driveY],[x-r,driveY]]);hornPanel(g,[[x+r,driveY],[right,driveY]]);}
  hornPanel(g,[[start,top],[start,foldDividerY(start)]]);
  foldDivider(g);
  if(c.front)inlineChamber(g,x,driveY,r,270,-1,{depth:20});
  foldedMarks(g,points);
  hornDriver(g,x,driveY,r,270);
}
function stubbed(g,n,c){
  const rear=c.rear;
  const throat=135,mouth=532,center=110,driveRadius=21;
  const half=x=>driveRadius+(x-throat)*(37/(mouth-throat));
  const lower=x=>center+half(x),upper=x=>center-half(x);
  const actual=c.mainCount&&Number.isInteger(c.stub);
  const station=actual?throat+(mouth-throat)*(c.stub-1)/c.mainCount:[163,272,390,mouth][n];
  const atMouth=actual?c.stub===c.mainCount+1:n===3;
  const left=atMouth?mouth-30:Math.max(throat,station-15),right=atMouth?mouth:Math.min(mouth,Math.max(throat+30,station+15));
  const cap=lower(station)+62, ly=lower(left), ry=lower(right);
  const throatTop=[throat,upper(throat)], throatBottom=[throat,lower(throat)];
  const mouthTop=[mouth,upper(mouth)], mouthBottom=[mouth,lower(mouth)];
  const driveX=c.front?throat-30:throat;
  const driveTop=[driveX,center-driveRadius],driveBottom=[driveX,center+driveRadius];
  const backTop=[driveX-56,77],backBottom=[driveX-56,143];
  hornAir(g,[throatTop,mouthTop,mouthBottom,throatBottom]);
  hornAir(g,[[left,ly],[right,ry],[right,cap],[left,cap]]);
  hornPanel(g,[throatTop,mouthTop]);
  if(left>throat)hornPanel(g,[throatBottom,[left,ly]],true);
  if(!atMouth)hornPanel(g,[[right,ry],mouthBottom],true);
  // No board across the entrance. SH4's exterior stub rail ends on the
  // same plane as the open main mouth, rather than implying a fifth station.
  hornPanel(g,[[left,ly],[left,cap],[right,cap],[right,ry]]);
  if(rear){
    hornAir(g,[backTop,driveTop,driveBottom,backBottom],"rear-chamber");
    hornPanel(g,[driveTop,backTop,backBottom,driveBottom]);
  }
  if(c.front)inlineChamber(g,driveX,center,driveRadius,180,-1,{depth:30});
  if(c.mainCount){const skip=Math.max(1,Math.ceil(c.mainCount/12));for(let i=c.experimental?0:1;i<(c.experimental?c.mainCount+1:c.mainCount);i++)if(i%skip===0||i+1===c.stub||i===c.mainCount){const x=throat+(mouth-throat)*i/c.mainCount;g.marks.push({label:"S"+(i+1),x1:x,x2:x,y1:upper(x)+4,y2:lower(x)-4,tap:i+1===c.stub,endpoint:i===0||i===c.mainCount,showLabel:c.mainCount<=9||i===0||i===c.mainCount});}}
  const stubCount=c.pathCounts?.stub||0;
  if(stubCount>0)for(let i=c.experimental?0:1;i<(c.experimental?stubCount+1:stubCount);i+=Math.max(1,Math.ceil(stubCount/8))){const yy=lower(station)+(cap-lower(station))*i/stubCount;g.marks.push({label:"Stub "+(i+1),x1:left+4,x2:right-4,y1:yy,y2:yy,endpoint:i===0||i===stubCount,showLabel:!!c.experimental});}
  hornDriver(g,driveX,center,driveRadius,180);
  hornStation(g,station,atMouth?center:lower(station),
    `S${actual?c.stub:n+1} · ${atMouth?"stub / mouth":"closed stub"}`,atMouth?477:station,262);
}
function compound(scene,n,c){
  // Back-to-back passages on opposite faces of one common baffle. Each
  // closed leg is part of its horn's air volume, not a second wall at the tee.
  const y=140, drive=[298,300,290,304][n], r=22;
  const frontEntry=c.frontEntry??(n>0?2:1),rearEntry=c.rearEntry??(n===3?2:1);
  const frontStart=frontEntry<=1?drive-r:n===1?207:n===2?184:172;
  const rearEnd=rearEntry<=1?drive+r:423;
  const left=65, right=535;
  // Each main path has a single, straight taper. The offset closed legs
  // remain distinct from the widening run they tee into.
  const rearMouth=[left,n>=2?62:64],rearThroat=[drive,n===3?105:n===2?107:110];
  const rearOutline=[rearMouth,rearThroat,[rearEnd,rearThroat[1]]];
  const frontThroat=[drive,n===0?169:n===3?180:175],frontMouth=[right,n===0||n===1?223:229];
  const frontOutline=[[frontStart,frontThroat[1]],frontThroat,frontMouth];
  hornAir(scene,[[left,y],...rearOutline,[rearEnd,y]]);
  hornAir(scene,[[frontStart,y],...frontOutline,[right,y]]);
  hornPanel(scene,[...rearOutline,[rearEnd,y]]);
  hornPanel(scene,[[frontStart,y],...frontOutline]);
  // A single physical rail over the whole layout, split only at the driver
  // aperture and at the two transitions between exterior and shared board.
  hornPanel(scene,[[left,y],[frontStart,y]]);
  hornPanel(scene,[[frontStart,y],[drive-r,y]],true);
  hornPanel(scene,[[drive+r,y],[rearEnd,y]],true);
  hornPanel(scene,[[rearEnd,y],[right,y]]);
  if(c.front)inlineChamber(scene,drive,y,r,270,-1,{depth:19});
  if(c.rear)inlineChamber(scene,drive,y,r,270,1,{depth:18,kind:"rear-chamber"});
  hornDriver(scene,drive,y,r,270);
  const frontCount=c.pathCounts?.front||0,rearCount=c.pathCounts?.rear||0;
  const markPath=(count,entry,start,mid,end,low,high,prefix)=>{
    for(let i=c.experimental?0:1;i<(c.experimental?count+1:count);i++){
      if(i%Math.max(1,Math.ceil(count/10))&&i+1!==entry&&i!==count)continue;
      const e=entry-1,t=i<=e&&e>0?start+(mid-start)*i/e:mid+(end-mid)*(i-e)/Math.max(1,count-e);
      scene.marks.push({label:prefix+"S"+(i+1),x1:t,x2:t,y1:low(t),y2:high(t),tap:i+1===entry,endpoint:i===0||i===count,showLabel:count<=7||i===0||i===count});
    }
  };
  markPath(frontCount,frontEntry,frontStart,drive,right,x=>y+4,x=>frontThroat[1]+Math.max(0,(x-drive)/(right-drive))*(frontMouth[1]-frontThroat[1])-4,"F");
  markPath(rearCount,rearEntry,rearEnd,drive,left,x=>rearThroat[1]+Math.max(0,(drive-x)/(drive-left))*(rearMouth[1]-rearThroat[1])+4,x=>y-4,"R");
  if(n>0)hornStation(scene,drive,y+18,`S${frontEntry} · front entry`,drive-66,249);
  if(n===3)hornStation(scene,drive,y-16,`S${rearEntry} · rear entry`,drive+72,42);
}
function paraflex(scene,n,c){
  // The main and return are cut against the SAME roof/floor. Apertures in
  // that board are either occupied by the driver or open at the return.
  const left=78,right=532,y=139,r=19;
  const reversed=n===2||n===4;
  const drive=reversed?373:220, merge=reversed?217:379;
  const mountY=n===3?111:n===4?165:y;
  const mergeGap=18;
  const loopMin=reversed?merge-mergeGap:106;
  const loopMax=reversed?494:merge+mergeGap;
  const neck=n>2?[
    [drive-42,y],[drive-30,mountY],[drive+30,mountY],[drive+42,y]
  ]:[];
  // Split the center profile at both real openings. One continuous panel
  // borders the neighboring passages; no unused slot follows the divider.
  const partial=[...neck,[left,y],[right,y],[loopMin,y],[loopMax,y]].sort((a,b)=>a[0]-b[0]);
  const roofAt=x=>{
    const rightIndex=partial.findIndex(p=>p[0]>=x);
    if(rightIndex<=0)return partial[0][1];
    const [a,b]=partial.slice(rightIndex-1,rightIndex+1);
    return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
  };
  const stops=[...new Set([...partial.map(p=>p[0]),drive-r,drive+r,merge-mergeGap,merge+mergeGap])].sort((a,b)=>a-b);
  const roof=stops.map(x=>[x,roofAt(x)]);
  // Linear widening on the main and return runs; the local H7 neck
  // deliberately remains a separate feature in PH3 and PH4.
  const base=[[left,175],[right,228]];
  const loopTop=reversed?[[loopMin,61],[loopMax,101]]:[[loopMin,101],[loopMax,61]];
  hornAir(scene,[...roof,...base.slice().reverse()]);
  const loopFloor=roof.filter(([x])=>x>=loopMin&&x<=loopMax);
  hornAir(scene,[...loopTop,...loopFloor.slice().reverse()]);
  hornPanel(scene,[[left,y],...base]);
  hornPanel(scene,[[loopMin,y],...loopTop,[loopMax,y]]);
  for(let i=1;i<roof.length;i++){
    const [a,b]=[roof[i-1],roof[i]], middle=(a[0]+b[0])/2;
    if(Math.abs(middle-drive)<r||Math.abs(middle-merge)<mergeGap)continue;
    hornPanel(scene,[a,b],middle>loopMin&&middle<loopMax);
  }
  const counts=c.pathCounts||{},s2=Math.min(drive,merge),s4=Math.max(drive,merge);
  for(const [name,a,b] of [["mainClosed",left,s2],["mainBetween",s2,s4],["mainMouth",s4,right]]){
    const count=counts[name]||0;
    for(let i=1;i<count;i+=Math.max(1,Math.ceil(count/8))){const x=a+(b-a)*i/count;scene.marks.push({label:name+" S"+(i+1),x1:x,x2:x,y1:roofAt(x)+5,y2:175+(x-left)*(228-175)/(right-left)-5,showLabel:false});}
  }
  if(n>=3)scene.labels.push({x:drive,y:mountY,tx:drive+(reversed?75:-75),ty:37,text:"H7 · horn neck"});
  hornDriver(scene,drive,mountY,r,90);
  const station=reversed?"S2":"S4";
  hornStation(scene,merge,y,n<3?`${station}/S9 · loop return`:`${station} · H6 return`,
    merge,251);
}
function ordinary(g,id){
  const wood=[];
  const right=id==="bass-reflex"?[gap(180,12)]:id==="passive-radiator"?[gap(147,35)]:[];
  directBox(g,wood,[116,51,367,184],{left:[gap(143,32)],right});
  joinedStock(g,wood);
  driver(g,120,143,32);
  if(id==="bass-reflex")port(g,483,180,57,24,180,{outside:true});
  if(id==="passive-radiator"){
    driver(g,479,147,35,180,{passive:true});
    for(const [label,x,y,lead] of [
      ["Powered driver",106,27,"M106,34 V125 L116,143"],
      ["Passive radiator",494,27,"M494,34 V125 L484,147"]
    ]){
      const mark=path(g,lead,classes.line);
      mark.setAttribute("style","stroke:var(--cabinet-edge);stroke-width:1.4;opacity:.7");
      g.append(svg("text",{x,y,"text-anchor":"middle","font-size":14,"font-weight":600,fill:"var(--ink)"},label));
    }
  }
}
function direct(g,id){
  const wood=[],y=139,r=35;
  const left=145, top=62, bottom=216, hFrame=id==="h_frame", uFrame=id==="u_frame";
  const right=hFrame?423:302;
  const x=hFrame?(left+right)/2:298;
  if(hFrame||uFrame){
    rect(g,left,top+WALL,right-left,bottom-top-2*WALL,classes.air);
    hPartition(wood,top+WALL/2,left,right);
    hPartition(wood,bottom-WALL/2,left,right);
    vPartition(wood,x,top,bottom,[gap(y,r)]);
    joinedStock(g,wood);
    line(g,left,top+WALL,left,bottom-WALL,"hr-cabinet-open-edge");
    if(hFrame)line(g,right,top+WALL,right,bottom-WALL,"hr-cabinet-open-edge");
  }else if(id!=="unbaffled"){
    const t=id==="infinite_baffle"?34:59,b=id==="infinite_baffle"?245:219;
    vPartition(wood,x,t,b,[gap(y,r)]);
    joinedStock(g,wood);
    if(id==="infinite_baffle"){
      line(g,x-18,t+7,x+18,t-4,classes.line);
      line(g,x-18,b+4,x+18,b-7,classes.line);
    }
  }
  driver(g,x,y,r);
}
function basicBand(g,id){
  const wood=[], mid=296, drive=139, p2=192;
  directBox(g,wood,[93,48,412,188],{left:id==="bp6p"?[gap(179,12)]:[],right:[gap(171,12)]});
  vPartition(wood,mid,48+WALL,236-WALL,[gap(drive,27),...(id==="bp6s"?[gap(p2,11)]:[])]);
  joinedStock(g,wood);
  driver(g,mid,drive,27,180);
  port(g,505,171,64,24,180,{outside:true});
  if(id==="bp6p")port(g,93,179,60,24,0,{outside:true});
  if(id==="bp6s")port(g,mid-38,p2,79,22);
}
function stackedBand(g,id){
  const wood=[],upper=96, lower=185, mid=140, left=68+WALL, div=360, right=532-WALL, mount=222;
  const is8=id==="bp8s"||id==="bp8p", second=id==="bp8p", series=id==="bp8s";
  directBox(g,wood,DEFAULT_BOX,{right:[gap(is8?mid:upper,12),...(id==="bpc"?[gap(lower,11)]:[])]});
  vPartition(wood,div,48+WALL,is8?236-WALL:mid,[gap(upper,10),...(second?[gap(lower,10)]:[])]);
  hPartition(wood,mid,left,is8?div:right,[gap(mount,28),...(series?[gap(304,10)]:[])]);
  joinedStock(g,wood);
  driver(g,mount,mid,28,90);
  port(g,div-34,upper,70,20);
  if(series)port(g,304,mid-24,48,20,90);
  if(second)port(g,div-34,lower,70,20);
  port(g,532,is8?mid:upper,54,24,180,{outside:true});
  if(id==="bpc")port(g,532,lower,54,22,180,{outside:true});
}
function bandA(g){
  const wood=[];
  directBox(g,wood,DEFAULT_BOX,{right:[gap(94,10.5),gap(189,12)]});
  hPartition(wood,143,68+WALL,532-WALL,[gap(209,28),gap(357,12.5)]);
  joinedStock(g,wood);
  driver(g,209,143,28,90);
  port(g,357,105,76,25,90);port(g,532,94,66,21,180,{outside:true});port(g,532,189,66,24,180,{outside:true});
}
function dualReflex(g,id){
  const wood=[], isAbc=id==="abc", mid=isAbc?331:307;
  directBox(g,wood,DEFAULT_BOX,{left:[gap(127,30)],right:[gap(178,12.5)],bottom:isAbc?[gap(204,11)]:[]});
  vPartition(wood,mid,48+WALL,236-WALL,[gap(178,11)]);
  joinedStock(g,wood);
  driver(g,72,127,30);
  port(g,mid-39,178,78,22);port(g,532,178,61,25,180,{outside:true});
  if(isAbc)port(g,204,236,54,22,-90,{outside:true});
}
const layouts={
  "front-loaded":[(g,c)=>loaded(g,false,c),"Folded horn in front of the driver."],
  "rear-loaded":[(g,c)=>loaded(g,true,c),"The exposed driver radiates directly; its rear face feeds a folded horn."],
  th:[(g,c)=>tapped(g,false,c),"A single driver bridges two points of the same folded horn."],
  th1:[(g,c)=>tapped(g,true,c),"The second tap sits closer to the first along the folded horn."],
  sealed:[g=>ordinary(g,"sealed"),"One airtight volume behind the driver, with no port or passive diaphragm."],
  "bass-reflex":[g=>ordinary(g,"bass-reflex"),"A duct vents the cavity behind the driver."],
  "passive-radiator":[g=>ordinary(g,"passive-radiator"),"An unpowered diaphragm sits on the opposite cabinet wall."],
  unbaffled:[g=>direct(g,"unbaffled"),"Both faces of the exposed driver radiate without a cabinet."],
  flat_baffle:[g=>direct(g,"flat_baffle"),"The driver is mounted in a finite plate, open at both sides."],
  infinite_baffle:[g=>direct(g,"infinite_baffle"),"An extended divider isolates the rear radiation; no box is implied."],
  h_frame:[g=>direct(g,"h_frame"),"The driver is mounted between two open ducts."],
  u_frame:[g=>direct(g,"u_frame"),"A rear duct surrounds the driver; the front is open."],
  bp4:[g=>basicBand(g,"bp4"),"The driver separates a sealed chamber from a chamber with one outside vent."],
  bp6s:[g=>basicBand(g,"bp6s"),"An internal duct couples two chambers; only one chamber vents outside."],
  bp6p:[g=>basicBand(g,"bp6p"),"The two chambers have separate outside vents."],
  bp8s:[g=>stackedBand(g,"bp8s"),"Two tuning ducts feed successive chambers before the single outside vent."],
  bp8p:[g=>stackedBand(g,"bp8p"),"Separate upper and lower chambers feed the same outlet chamber."],
  bpa:[bandA,"An internal duct joins two chambers that also have separate outside vents."],
  bpb:[g=>stackedBand(g,"bpb"),"The upper chambers vent in series, while the lower chamber stays sealed."],
  bpc:[g=>stackedBand(g,"bpc"),"The upper chambers vent in series, with a separate outside vent below."],
  dbr:[g=>dualReflex(g,"dbr"),"The front driver radiates directly; the chambers behind it vent in series."],
  abc:[g=>dualReflex(g,"abc"),"The two rear chambers are internally coupled and each has an outside vent."]
};
["od","od1","od2"].forEach((id,i)=>layouts[id]=[(g,c)=>offset(g,i,c),
  `The driver feeds internal station S${i+2}, with a closed horn leg upstream.`]);
for(let i=0;i<4;i++){
  layouts["sh"+(i+1)]=[(g,c)=>stubbed(g,i,c),`A closed side duct meets the main horn at S${i+1}.`];
  layouts[i===0?"ch":"ch"+i]=[(g,c)=>compound(g,i,c),[
    "Two independent horns load opposite faces of a single driver.",
    "The front path has an offset driver entry and a closed leg.",
    "The offset front horn and separate rear horn radiate from opposite outlets.",
    "Both horn entries are offset; there is a closed leg on each side."
  ][i]];
  layouts["ph"+(i+1)]=[(g,c)=>paraflex(g,i+1,c),[
    "The driver couples to the closed-side tap; the return turns toward the mouth.",
    "The driver couples to the mouth-side tap; the return turns toward the closed end.",
    "The narrow driver-side neck leads into the main horn below the driver.",
    "The narrow neck is above the driver; the separate return joins the main horn."
  ][i]];
}
export const cabinetPreviewIds=Object.freeze(Object.keys(layouts));
// For a horn without a verified fitted assembly, keep the actual acoustic
// topology visible rather than showing disjoint measured strips. Dimensions
// remain in the Size Model readouts; no schematic geometry enters the solver.
export function drawConnectedHornExample(model,template,state){
  const id=template?.id,data=Object.hasOwn(layouts,id)?layouts[id]:null;
  if(!data||! /^(?:front-loaded|rear-loaded|od[12]?|sh[1-4]|ch[1-3]?)$/.test(id))return false;
  const config={...chamberPreviewState(template,state),experimental:true,template,mainCount:state?.sections?.main?.length,
    entry:state?.values?.entry_station,stub:state?.values?.stub_station,
    pathCounts:Object.fromEntries(Object.entries(state?.sections||{}).map(([k,rows])=>[k,rows.length])),
    frontEntry:state?.values?.front_entry_station,rearEntry:state?.values?.rear_entry_station};
  model.replaceChildren(svg("title",{},(template.label||id)+" · connected illustrative cutaway"));
  model.setAttribute("viewBox","0 0 600 280");
  model.setAttribute("aria-label",(template.label||id)+" · connected illustrative cutaway; not to scale");
  model.setAttribute("data-illustrative","true");model.setAttribute("data-connected-horn-example",id);
  // Reuse chooser's common cabinet colors but keep the Experimental driver art.
  model.setAttribute("class","hr-schematic-svg hr-model-cutaway hr-cabinet-preview");
  drawHorn(model,scene=>data[0](scene,config),config);
  return true;
}
export function renderCabinetPreview(template,state){
  const id=template?.id, data=Object.hasOwn(layouts,id)?layouts[id]:null;
  if(!data)return null;
  const [draw,baseDescription]=data;
  const config={...chamberPreviewState(template,state),mainCount:state?.sections?.main?.length,taps:state?.taps??template?.taps,entry:state?.values?.entry_station,stub:state?.values?.stub_station,pathCounts:Object.fromEntries(Object.entries(state?.sections||{}).map(([k,rows])=>[k,rows.length])),frontEntry:state?.values?.front_entry_station,rearEntry:state?.values?.rear_entry_station};
  const optional=/^(?:front-loaded|rear-loaded|th1?|od[12]?|sh[1-4]|ch[1-3]?)$/.test(id);
  const currentDescription=/^th1?$/.test(id)&&config.mainCount&&config.taps?.length===2?`A ${config.mainCount}-segment folded horn; driver taps S${config.taps[0]} and S${config.taps[1]}. Dashed marks indicate acoustic stations, not walls.`:
    /^od[12]?$/.test(id)&&config.entry? `The driver feeds internal station S${config.entry}, with a closed horn leg upstream.`:
    /^sh[1-4]$/.test(id)&&config.stub?`A closed side duct meets the main horn at S${config.stub}.`:baseDescription;
  const description=currentDescription+(optional?
    " Throat chamber "+(config.front?"enabled.":"disabled.")+
    (id==="rear-loaded"?"":" Rear chamber "+(config.rear?(config.rearKind==="vented"?"vented.":config.rearKind==="lined"?"enabled (lined).":"enabled."):"disabled."))+
    (config.stuffing?" Horn stuffing enabled.":""):"");
  // Optional chamber colouring is distinct from the constant horn passage.
  const figure=document.createElement("figure");
  figure.className="hr-cabinet-preview";
  figure.dataset.enclosure=template.id;
  const title=(template.label||template.id)+" · illustrative cabinet cutaway";
  const cut=svg("svg",{viewBox:"0 0 600 280",class:"hr-cabinet-svg",role:"img","aria-label":title});
  cut.append(svg("title",{},title),svg("desc",{},description+" Not to scale."));
  if(/^(?:th1?|front-loaded|rear-loaded|od[12]?|sh[1-4]|ch[1-3]?|ph[1-4])$/.test(template.id))
    drawHorn(cut,scene=>draw(scene,config),config);
  else draw(cut);
  const caption=document.createElement("figcaption");
  caption.append(document.createTextNode(description));
  figure.append(cut,caption);
  return figure;
}
