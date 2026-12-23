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
const classes={
  board:"hr-cabinet-board",line:"hr-cabinet-line",air:"hr-cabinet-air",airway:"hr-cabinet-airway",
  trim:"hr-cabinet-trim",rail:"hr-cabinet-rail"
};
function frame(g,x=68,y=48,w=464,h=188){
  rect(g,x-3,y+7,w+6,h,classes.trim);
  rect(g,x,y,w,h,classes.board);
  // Face veneer and the fine exposed plywood edge are section features, not duct walls.
  line(g,x+5,y+5,x+w-5,y+5,classes.line);
  line(g,x+5,y+h-5,x+w-5,y+h-5,classes.line);
}
function box(g,x=68,y=48,w=464,h=188){
  frame(g,x,y,w,h);
  rect(g,x+10,y+10,w-20,h-20,classes.airway);
}
function driver(g,x,y,r=23,angle=0,{passive=false}={}){
  // The diaphragm faces left; rotate for mounts in horizontal partitions.
  const a=set(g,"g",{transform:`translate(${x} ${y}) rotate(${angle})`,
    "data-component":passive?"passive-radiator":"driver"});
  rect(a,-3,-r-3,6,2*r+6,classes.rail);
  path(a,`M-3,${-r} L${r*.71},${-r*.36} L${r*.71},${r*.36} L-3,${r} Z`,"hr-cabinet-cone");
  path(a,`M-3,${-r*.45} Q${-r*.63},0 -3,${r*.45}`,"hr-cabinet-dustcap");
  rect(a,r*.66,-r*.36,r*.44,r*.72,"hr-cabinet-motor");
  if(!passive)rect(a,r*.96,-r*.55,r*.46,r*1.1,"hr-cabinet-motor");
  for(const sign of [-1,1])path(a,`M0,${sign*r*.89} L${r*.88},${sign*r*.43}`,"hr-cabinet-basket");
}
function vPartition(g,x,top,bottom,holes=[]){
  let from=top;
  for(const [a,b] of [...holes,[bottom,bottom]].sort((p,q)=>p[0]-q[0])){
    if(a>from)rect(g,x-4,from,8,a-from,classes.board);
    from=Math.max(from,b);
  }
}
function hPartition(g,y,left,right,holes=[]){
  let from=left;
  for(const [a,b] of [...holes,[right,right]].sort((p,q)=>p[0]-q[0])){
    if(a>from)rect(g,from,y-4,a-from,8,classes.board);
    from=Math.max(from,b);
  }
}
function port(g,x,y,depth,opening=20,angle=0){
  const a=set(g,"g",{transform:`translate(${x} ${y}) rotate(${angle})`,"data-component":"port"});
  rect(a,0,-opening/2,depth,opening,classes.air);
  line(a,0,-opening/2,depth,-opening/2,classes.rail);
  line(a,0,opening/2,depth,opening/2,classes.rail);
}
function mouth(g,x,y,w){
  rect(g,x-8,y-w/2,16,w,classes.air);
  line(g,x-7,y-w/2,x+7,y-w/2,classes.rail);
  line(g,x-7,y+w/2,x+7,y+w/2,classes.rail);
}
const gap=(x,r)=>[x-r,x+r];
function duct(g,points){
  // Sweep two walls around a tapered center path. Bevel the bends rather than drawing network links.
  const sides=sign=>points.map(([x,y,w],i)=>{
    const a=points[Math.max(0,i-1)], b=points[Math.min(points.length-1,i+1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
    return `${(x+sign*w*.5*dy/l).toFixed(1)},${(y-sign*w*.5*dx/l).toFixed(1)}`;
  });
  const a=sides(1),b=sides(-1).reverse();
  const slot=path(g,`M${[...a,...b].join(" L")} Z`,classes.airway);
  slot.dataset.component="horn-passage";
}
function rearPocket(g,x,y,w,h){
  const a=rect(g,x,y,w,h,classes.airway);
  a.dataset.component="chamber";
}
function loaded(g,rear){
  frame(g);
  const throat=rear?109:153;
  if(!rear)rearPocket(g,80,158,67,65);
  duct(g,[[throat,185,22],[447,185,28],[490,158,40],[490,114,48],[449,91,52],[68,91,62]]);
  mouth(g,68,91,62);
  if(rear)mouth(g,68,185,42);
  driver(g,rear?78:145,185,20,rear?0:180);
}
function tapped(g,closeTap){
  frame(g);
  duct(g,[[95,89,16],[438,89,27],[486,110,34],[488,159,40],[444,191,45],[68,191,65]]);
  mouth(g,68,191,65);
  const x=closeTap?225:299, lower=closeTap?181:126;
  duct(g,[[x,92,24],[x,136,27]]);
  duct(g,[[x,143,29],[lower,156,27],[lower,189,27]]);
  driver(g,x,138,15,90);
}
function offset(g,n){
  frame(g);
  duct(g,[[91,88,16],[441,88,23],[490,112,30],[488,163,44],[450,192,50],[68,192,62]]);
  mouth(g,68,192,62);
  const x=[179,271,367][n];
  rearPocket(g,x-24,114,48,46);
  duct(g,[[x,89,24],[x,119,25]]);
  driver(g,x,120,16,90);
}
function stubbed(g,n){
  frame(g,68,62,464,158);
  rearPocket(g,80,80,52,64);
  duct(g,[[139,107,18],[260,104,24],[383,101,34],[532,99,52]]);
  const x=[159,249,349,489][n];
  duct(g,[[x,107,19],[x,178,22],[x-20,191,22]]);
  mouth(g,532,99,52);
  driver(g,132,110,19,180);
}
function compound(g,n){
  frame(g);
  const x=n===0?290:n===1?306:n===2?286:303;
  duct(g,[[68,94,53],[187,94,34],[x,99,24],[x,136,24]]);
  duct(g,[[x,145,25],[x,183,26],[419,180,37],[532,179,54]]);
  if(n>0)duct(g,[[x,183,24],[x-62,183,20],[x-91,203,20]]);
  if(n>2)duct(g,[[x,100,24],[x+68,100,20],[x+91,77,19]]);
  mouth(g,68,94,53);mouth(g,532,179,54);
  driver(g,x,141,17,270);
}
function paraflex(g,n){
  frame(g);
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
  mouth(g,532,188,65);
  driver(g,p,mounted,15,90);
}
function ordinary(g,id){
  box(g,116,51,367,184);
  mouth(g,116,143,63);driver(g,120,143,32);
  if(id==="bass-reflex")port(g,482,180,57,24,180);
  if(id==="passive-radiator"){
    mouth(g,482,147,71);driver(g,480,147,35,180,{passive:true});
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
  vPartition(g,mid,58,226,[gap(drive,28),...(id==="bp6s"?[gap(p2,12)]:[])]);
  driver(g,mid,drive,27,180);
  port(g,505,171,64,24,180);
  if(id==="bp6p")port(g,93,179,60,24);
  if(id==="bp6s")port(g,mid-38,p2,79,22);
}
function stackedBand(g,id){
  box(g);
  const upper=96, lower=185, mid=140, left=78, div=360, right=522, mount=222;
  const is8=id==="bp8s"||id==="bp8p", second=id==="bp8p", series=id==="bp8s";
  vPartition(g,div,58,is8?226:mid,[gap(upper,11),...(second?[gap(lower,11)]:[])]);
  hPartition(g,mid,left,is8?div:right,[gap(mount,29),...(series?[gap(304,12)]:[])]);
  driver(g,mount,mid,28,90);
  port(g,div-34,upper,70,20);
  if(series)port(g,304,mid-24,48,20,90);
  if(second)port(g,div-34,lower,70,20);
  port(g,532,is8?mid:upper,54,24,180);
  if(id==="bpc")port(g,532,lower,54,22,180);
}
function bandA(g){
  box(g);
  hPartition(g,143,78,522,[gap(209,30),gap(357,14)]);
  driver(g,209,143,28,90);
  port(g,357,105,76,25,90);port(g,532,94,66,21,180);port(g,532,189,66,24,180);
}
function dualReflex(g,id){
  box(g);
  const isAbc=id==="abc", mid=isAbc?331:307;
  mouth(g,68,127,65);driver(g,72,127,30);
  vPartition(g,mid,58,226,[gap(178,12)]);
  port(g,mid-39,178,78,22);port(g,532,178,61,25,180);
  if(isAbc)port(g,204,236,54,22,-90);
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
  const data=layouts[template?.id];
  if(!data)return null;
  const [draw,description]=data;
  const figure=document.createElement("figure");
  figure.className="hr-cabinet-preview";
  figure.dataset.enclosure=template.id;
  const title=(template.label||template.id)+" · illustrative cabinet cutaway";
  const cut=svg("svg",{viewBox:"0 0 600 280",class:"hr-cabinet-svg",role:"img","aria-label":title});
  cut.append(svg("title",{},title),svg("desc",{},description+" Not to scale."));
  draw(cut);
  const caption=document.createElement("figcaption");
  const note=document.createElement("strong");
  note.textContent="Example layout · not to scale";
  caption.append(note,document.createTextNode(description));
  figure.append(cut,caption);
  return figure;
}
