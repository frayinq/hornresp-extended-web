/** Illustrative cabinets for the chooser. None of these coordinates are solver inputs. */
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
let clipSerial=0;
const classes={
  board:"hr-cabinet-board",line:"hr-cabinet-line",air:"hr-cabinet-air",airway:"hr-cabinet-airway"
};
function board(g,x,y,w,h){
  return set(g,"rect",{x,y,width:w,height:h,class:classes.board,"data-wall-thickness":WALL});
}
function casing(g,x,y,w,h){
  // Four panels measured from the same outside profile; no drop shadow or extra cap.
  board(g,x,y,w,WALL);
  board(g,x,y+h-WALL,w,WALL);
  board(g,x,y+WALL,WALL,h-2*WALL);
  board(g,x+w-WALL,y+WALL,WALL,h-2*WALL);
}
function box(g,x=68,y=48,w=464,h=188){
  const interior=rect(g,x+WALL,y+WALL,w-2*WALL,h-2*WALL,classes.airway);
  interior.setAttribute("style","stroke:none");
  casing(g,x,y,w,h);
}
function driver(g,x,y,r=23,angle=0,{passive=false}={}){
  // Section profile: the diaphragm faces left; the small end is the voice coil.
  const a=set(g,"g",{transform:`translate(${x} ${y}) rotate(${angle})`,
    "data-component":passive?"passive-radiator":"driver"});
  for(const sign of [-1,1]){
    const rim=path(a,`M${-WALL/2},${sign*r} H${WALL/2}`,"hr-cabinet-basket");
    rim.setAttribute("style","stroke-width:2.35;stroke-linecap:round");
  }
  if(passive){
    // A wide suspension and flat diaphragm, with no motor or struts behind it.
    path(a,`M0,${-r*.91} Q${-r*.20},${-r*.73} ${-r*.10},${-r*.56}
      V${r*.56} Q${-r*.20},${r*.73} 0,${r*.91}
      Q${r*.22},${r*.72} ${r*.13},${r*.54} V${-r*.54}
      Q${r*.22},${-r*.72} 0,${-r*.91} Z`,"hr-cabinet-cone")
      .setAttribute("data-part","passive-diaphragm");
    return;
  }
  for(const sign of [-1,1]){
    path(a,`M${WALL/2},${sign*(r-2)} Q${r*.52},${sign*r*.72} ${r*.72},${sign*r*.39}`,
      "hr-cabinet-basket").setAttribute("data-part","basket");
  }
  path(a,`M${r*.69},${-r*.36} H${r*.99} Q${r*1.2},${-r*.36} ${r*1.2},${-r*.17}
    V${r*.17} Q${r*1.2},${r*.36} ${r*.99},${r*.36} H${r*.69} Z`,
    "hr-cabinet-motor").setAttribute("data-part","magnet");
  path(a,`M0,${-r*.88} Q${r*.23},${-r*.72} ${r*.63},${-r*.26}
    L${r*.72},${-r*.23} V${r*.23} L${r*.63},${r*.26}
    Q${r*.23},${r*.72} 0,${r*.88} Q${r*.32},${r*.43} ${r*.45},${r*.23}
    V${-r*.23} Q${r*.32},${-r*.43} 0,${-r*.88} Z`,
    "hr-cabinet-cone").setAttribute("data-part","cone");
  path(a,`M${r*.46},${-r*.24} Q${r*.22},0 ${r*.46},${r*.24} Z`,
    "hr-cabinet-dustcap").setAttribute("data-part","dustcap");
}
function vPartition(g,x,top,bottom,holes=[]){
  let from=top;
  for(const [a,b] of [...holes,[bottom,bottom]].sort((p,q)=>p[0]-q[0])){
    if(a>from)board(g,x-WALL/2,from,WALL,a-from);
    from=Math.max(from,b);
  }
}
function hPartition(g,y,left,right,holes=[]){
  let from=left;
  for(const [a,b] of [...holes,[right,right]].sort((p,q)=>p[0]-q[0])){
    if(a>from)board(g,from,y-WALL/2,a-from,WALL);
    from=Math.max(from,b);
  }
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
function mouth(g,x,y,w){
  rect(g,x-WALL-2,y-w/2,2*WALL+4,w,classes.air);
}
const gap=(x,r)=>[x-r,x+r];
function duct(scene,points){
  // Sweep two walls around a tapered center path. Bevel the bends rather than drawing network links.
  const sides=sign=>points.map(([x,y,w],i)=>{
    const a=points[Math.max(0,i-1)], b=points[Math.min(points.length-1,i+1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
    return `${(x+sign*w*.5*dy/l).toFixed(1)},${(y-sign*w*.5*dx/l).toFixed(1)}`;
  });
  const a=sides(1),b=sides(-1).reverse();
  scene.voids.push({d:`M${[...a,...b].join(" L")} Z`,label:"horn-passage"});
}
function rearPocket(scene,x,y,w,h){
  scene.voids.push({d:`M${x},${y} h${w} v${h} h-${w} z`,label:"chamber"});
}
const hornFrame=(scene,x=68,y=48,w=464,h=188)=>{scene.bounds=[x,y,w,h];};
const hornMouth=(scene,...args)=>{scene.openings.push(args);};
const hornDriver=(scene,...args)=>{scene.drivers.push(args);};
const hornStation=(scene,...args)=>{scene.stations.push(args);};
function drawJunction(g,x,y,label,tx,ty){
  const group=set(g,"g",{"data-component":"duct-junction","aria-label":label});
  const leader=path(group,`M${x},${y} L${tx},${ty+(ty<y?5:-13)}`,classes.line);
  leader.setAttribute("style","stroke:var(--cabinet-edge);stroke-width:1.2;opacity:.72");
  set(group,"circle",{cx:x,cy:y,r:3.5,fill:"var(--cabinet-air)",stroke:"var(--cabinet-edge)","stroke-width":1.4});
  group.append(svg("text",{x:tx,y:ty,"text-anchor":"middle","font-size":13,"font-weight":600,fill:"var(--ink)"},label));
}
function drawHorn(g,draw){
  const scene={voids:[],bounds:[],openings:[],drivers:[],stations:[]};
  draw(scene);
  const [x,y,w,h]=scene.bounds;
  const id="hr-cabinet-clip-"+(++clipSerial);
  const defs=set(g,"defs",{});
  const clip=set(defs,"clipPath",{id});
  set(clip,"rect",{x,y,width:w,height:h});
  const passage=set(g,"g",{"clip-path":`url(#${id})`,"data-wall-thickness":WALL});
  // Paint each layer as a union. The void fill erases tee/overlap seams rather than
  // leaving phantom blocking lines. Space outside the eight-unit panels stays empty.
  const layers=[
    [classes.board,`fill:var(--cabinet-edge);stroke:var(--cabinet-edge);stroke-width:${2*WALL+2};stroke-linejoin:round`],
    [classes.board,`fill:var(--cabinet-board);stroke:var(--cabinet-board);stroke-width:${2*WALL};stroke-linejoin:round`],
    [classes.airway,"stroke-width:2.5"],
    [classes.airway,"stroke:none"]
  ];
  layers.forEach(([cls,style],i)=>{
    for(const {d,label} of scene.voids){
      const a=set(passage,"path",{d,class:cls,style});
      if(i===layers.length-1)a.dataset.component=label;
    }
  });
  for(const args of scene.openings)mouth(g,...args);
  for(const args of scene.drivers)driver(g,...args);
  for(const args of scene.stations)drawJunction(g,...args);
}
function loaded(g,rear){
  hornFrame(g);
  const throat=rear?78:153;
  if(!rear)rearPocket(g,80,158,67,65);
  duct(g,[[throat,185,22],[447,185,28],[490,158,40],[490,114,48],[449,91,52],[68,91,62]]);
  hornMouth(g,68,91,62);
  if(rear)hornMouth(g,68,185,42);
  hornDriver(g,rear?78:145,185,20,rear?0:180);
}
function tapped(g,closeTap){
  hornFrame(g);
  duct(g,[[95,89,16],[438,89,27],[486,110,34],[488,159,40],[444,191,45],[68,191,65]]);
  hornMouth(g,68,191,65);
  const x=closeTap?225:299, lower=closeTap?181:126;
  duct(g,[[x,92,24],[x,136,27]]);
  duct(g,[[x,143,29],[lower,156,27],[lower,189,27]]);
  hornDriver(g,x,138,15,90);
}
function offset(g,n){
  hornFrame(g);
  duct(g,[[91,88,16],[441,88,23],[490,112,30],[488,163,44],[450,192,50],[68,192,62]]);
  hornMouth(g,68,192,62);
  const x=[179,271,367][n];
  rearPocket(g,x-24,114,48,46);
  duct(g,[[x,89,24],[x,119,25]]);
  hornDriver(g,x,120,16,90);
}
function stubbed(g,n){
  hornFrame(g,68,62,464,158);
  rearPocket(g,80,80,52,64);
  const main=[[139,107,18],[260,104,24],[383,101,34],[532,99,52]];
  duct(g,main);
  const x=[159,249,349,532][n];
  const i=main.findIndex(p=>p[0]>=x);
  const [a,b]=[main[i-1],main[i]];
  const y=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
  // SH4 shares the mouth station: the closed leg slopes back into the box section.
  duct(g,n===3?[[x,y,19],[505,156,22],[505,178,22],[485,191,22]]:
    [[x,y,19],[x,178,22],[x-20,191,22]]);
  hornMouth(g,532,99,52);
  hornDriver(g,132,110,19,180);
  hornStation(g,x,y,n===3?"S4 · stub / mouth":`S${n+1} · closed stub`,n===3?472:x,48);
}
function compound(g,n){
  hornFrame(g);
  const x=n===0?290:n===1?306:n===2?286:303;
  duct(g,[[68,94,53],[187,94,34],[x,99,24],[x,136,24]]);
  duct(g,[[x,145,25],[x,183,26],[419,180,37],[532,179,54]]);
  if(n>0)duct(g,[[x,183,24],[x-62,183,20],[x-91,203,20]]);
  if(n>2)duct(g,[[x,100,24],[x+68,100,20],[x+91,77,19]]);
  hornMouth(g,68,94,53);hornMouth(g,532,179,54);
  hornDriver(g,x,141,17,270);
  if(n>0)hornStation(g,x,183,"S2 · front tee",x+29,248);
  if(n===3)hornStation(g,x,100,"S4/S5 · rear tee",x+20,40);
}
function paraflex(g,n){
  hornFrame(g);
  const reverse=n===2||n===4,p=reverse?377:220,q=reverse?220:377;
  const closed=reverse?506:91;
  duct(g,[[96,190,22],[280,190,33],[423,188,52],[532,188,65]]);
  duct(g,[[closed,84,20],[p,85,22],[q,91,24],[q,188,30]]);
  const mounted=n===3?118:n===4?153:138;
  // PH3/PH4 place the narrowed driver neck on opposite sides of the mount.
  duct(g,n===4?[[p,86,22],[p,100,22],[p,108,14],[p,117,22],[p,mounted-3,24]]:
    [[p,86,22],[p,mounted-3,24]]);
  duct(g,n===3?[[p,mounted+3,25],[p,140,22],[p,147,14],[p,156,25],[p,187,32]]:
    [[p,mounted+3,25],[p,187,32]]);
  hornMouth(g,532,188,65);
  hornDriver(g,p,mounted,15,90);
  const station=reverse?"S2":"S4";
  hornStation(g,q,189,n<3?`${station}/S9 · loop return`:`${station} · H6 return`,q,246);
}
function ordinary(g,id){
  box(g,116,51,367,184);
  mouth(g,116,143,64);driver(g,120,143,32);
  if(id==="bass-reflex")port(g,483,180,57,24,180,{outside:true});
  if(id==="passive-radiator"){
    mouth(g,483,147,70);driver(g,479,147,35,180,{passive:true});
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
  const x=298,y=139;
  if(id==="h_frame"||id==="u_frame"){
    const right=id==="h_frame"?423:309;
    rect(g,145,65,right-145,150,classes.air);
    hPartition(g,66,145,right);hPartition(g,212,145,right);
    vPartition(g,x,64,214,[gap(y,37)]);
    line(g,145,69,145,207,"hr-cabinet-open-edge");
    if(id==="h_frame")line(g,right,69,right,207,"hr-cabinet-open-edge");
  }else if(id!=="unbaffled"){
    const t=id==="infinite_baffle"?34:59,b=id==="infinite_baffle"?245:219;
    vPartition(g,x,t,b,[gap(y,36)]);
    if(id==="infinite_baffle"){
      line(g,x-18,t+7,x+18,t-4,classes.line);
      line(g,x-18,b+4,x+18,b-7,classes.line);
    }
  }
  driver(g,x,y,35);
}
function basicBand(g,id){
  box(g,93,48,412,188);
  const mid=296, drive=139, p2=192;
  vPartition(g,mid,48+WALL,236-WALL,[gap(drive,27),...(id==="bp6s"?[gap(p2,11)]:[])]);
  driver(g,mid,drive,27,180);
  port(g,505,171,64,24,180,{outside:true});
  if(id==="bp6p")port(g,93,179,60,24,0,{outside:true});
  if(id==="bp6s")port(g,mid-38,p2,79,22);
}
function stackedBand(g,id){
  box(g);
  const upper=96, lower=185, mid=140, left=68+WALL, div=360, right=532-WALL, mount=222;
  const is8=id==="bp8s"||id==="bp8p", second=id==="bp8p", series=id==="bp8s";
  vPartition(g,div,48+WALL,is8?236-WALL:mid,[gap(upper,10),...(second?[gap(lower,10)]:[])]);
  hPartition(g,mid,left,is8?div:right,[gap(mount,28),...(series?[gap(304,10)]:[])]);
  driver(g,mount,mid,28,90);
  port(g,div-34,upper,70,20);
  if(series)port(g,304,mid-24,48,20,90);
  if(second)port(g,div-34,lower,70,20);
  port(g,532,is8?mid:upper,54,24,180,{outside:true});
  if(id==="bpc")port(g,532,lower,54,22,180,{outside:true});
}
function bandA(g){
  box(g);
  hPartition(g,143,68+WALL,532-WALL,[gap(209,28),gap(357,12.5)]);
  driver(g,209,143,28,90);
  port(g,357,105,76,25,90);port(g,532,94,66,21,180,{outside:true});port(g,532,189,66,24,180,{outside:true});
}
function dualReflex(g,id){
  box(g);
  const isAbc=id==="abc", mid=isAbc?331:307;
  mouth(g,68,127,65);driver(g,72,127,30);
  vPartition(g,mid,48+WALL,236-WALL,[gap(178,11)]);
  port(g,mid-39,178,78,22);port(g,532,178,61,25,180,{outside:true});
  if(isAbc)port(g,204,236,54,22,-90,{outside:true});
}
const layouts={
  "front-loaded":[g=>loaded(g,false),"Folded horn in front of the driver; the rear face sits in a closed chamber."],
  "rear-loaded":[g=>loaded(g,true),"The exposed driver radiates directly; its rear face feeds a folded horn."],
  th:[g=>tapped(g,false),"A single driver bridges two points of the same folded horn."],
  th1:[g=>tapped(g,true),"The second tap sits closer to the first along the folded horn."],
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
["od","od1","od2"].forEach((id,i)=>layouts[id]=[g=>offset(g,i),
  `The driver feeds internal station S${i+2}, with a closed horn leg upstream.`]);
for(let i=0;i<4;i++){
  layouts["sh"+(i+1)]=[g=>stubbed(g,i),`A closed side duct meets the main horn at S${i+1}.`];
  layouts[i===0?"ch":"ch"+i]=[g=>compound(g,i),[
    "Two independent horns load opposite faces of a single driver.",
    "The front path has an offset driver entry and a closed leg.",
    "The offset front horn and separate rear horn radiate from opposite outlets.",
    "Both horn entries are offset; there is a closed leg on each side."
  ][i]];
  layouts["ph"+(i+1)]=[g=>paraflex(g,i+1),[
    "The driver couples to the closed-side tap; the return turns toward the mouth.",
    "The driver couples to the mouth-side tap; the return turns toward the closed end.",
    "The narrow driver-side neck leads into the main horn below the driver.",
    "The narrow neck is above the driver; the separate return joins the main horn."
  ][i]];
}
export const cabinetPreviewIds=Object.freeze(Object.keys(layouts));
export function renderCabinetPreview(template){
  const id=template?.id, data=Object.hasOwn(layouts,id)?layouts[id]:null;
  if(!data)return null;
  const [draw,description]=data;
  const figure=document.createElement("figure");
  figure.className="hr-cabinet-preview";
  figure.dataset.enclosure=template.id;
  const title=(template.label||template.id)+" · illustrative cabinet cutaway";
  const cut=svg("svg",{viewBox:"0 0 600 280",class:"hr-cabinet-svg",role:"img","aria-label":title});
  cut.append(svg("title",{},title),svg("desc",{},description+" Not to scale."));
  if(/^(?:th1?|front-loaded|rear-loaded|od[12]?|sh[1-4]|ch[1-3]?|ph[1-4])$/.test(template.id))
    drawHorn(cut,draw);
  else draw(cut);
  const caption=document.createElement("figcaption");
  const note=document.createElement("strong");
  note.textContent="Example layout · not to scale";
  caption.append(note,document.createTextNode(description));
  figure.append(cut,caption);
  return figure;
}
