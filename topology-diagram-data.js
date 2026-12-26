/**
 * Connectivity-only reference drawings for the New Record topology chooser.
 * These are deliberately not scaled cabinet layouts and do not alter the draft.
 *
 * Verified against stock Hornresp's recovered loudspeaker dispatch in
 * hornresp_topologies.py (TH/CH/PH and OD/SH) and hornresp_enclosures.py.
 * Paraflex port/driver routing was also checked against McBean's 2021 FIG
 * reference diagrams: diyAudio Hornresp post 6582658, attachments 934650–934653.
 */
const CH_SOURCE = "https://www.diyaudio.com/community/threads/hornresp.119854/page-671";
const PH_SOURCE = "https://www.diyaudio.com/community/threads/hornresp.119854/page-593";
const referenceDefault = "Connectivity only. Lengths, areas and folding are not shown to scale.";

const node = (id, x, y, kind, label, align="above", direction, extra={}) =>
  ({id,x,y,kind,label,align,...(direction?{direction}:{}),...extra});
const edge = (from,to,kind="duct",label="",via=[],extra={}) =>
  ({from,to,kind,...(label?{label}:{}),...(via.length?{via:via.map(([x,y])=>({x,y}))}:{}),...extra});
const duct = (a,b,label="",via=[],extra={}) => edge(a,b,"duct",label,via,extra);
const driver = (id,x,y,label="Driver",align="below",direction="right") => node(id,x,y,"driver",label,align,direction);
const driverLink = (a,b,via=[]) => edge(a,b,"driver","",via);
const diaphragmLink = (a,b) => edge(a,b,"diaphragm");
const joinLink = (a,b) => edge(a,b,"connection");
const close = (id,x,y,label="Closed",align="above",direction="left") => node(id,x,y,"closed",label,align,direction);
const mouth = (id,x,y,label="Mouth",align="above",direction="right") => node(id,x,y,"mouth",label,align,direction);
const station = (id,x,y,label="",align="above") => node(id,x,y,"station",label,align);
const joint = (id,x,y,label="",align="above") => node(id,x,y,"junction",label,align);
const chamber = (id,x,y,label,align="above",w=48,h=27) =>
  node(id,x,y,"chamber",label,align,undefined,{width:w,height:h});
const air = (id,x,y,align="above",direction="right") => node(id,x,y,"air","Open air",align,direction);
const pr = (id,x,y,label="Passive radiator",align="above") => node(id,x,y,"passive",label,align);
const port = (id,x,y,label,align="above",direction) => node(id,x,y,"port",label,align,direction);
const portEdges = (a,p,b,ap=[],pb=[]) => [edge(a,p,"port","",ap),edge(p,b,"port","",pb)];
const model = (label,group,description,nodes,edges, note=referenceDefault, reference) =>
  ({label,group,description,note,nodes,edges,...(reference ? {reference}:{})});

function tapped(second) {
  const th1=second===3, a=second===4?"s4":"s3", x=second===4?68:49;
  const label=th1?"TH1 · Tapped horn":"TH · Tapped horn";
  const nodes=[close("s1",9,37,"S1 · closed"),joint("s2",30,37,"S2 · tap 1"),
    (th1?joint:station)("s3",49,37,th1?"S3 · tap 2":"S3"),
    (th1?station:joint)("s4",68,37,th1?"S4":"S4 · tap 2"),mouth("s5",91,37,"S5 · mouth"),
    driver("drive",second===4?49:39.5,71,"One driver")];
  const key=["s1","s2","s3","s4","s5"];
  const lengths=["L12","L23","L34","L45"];
  const ducts=key.slice(1).map((b,i)=>duct(key[i],b,lengths[i],[],
    {startWidth:6+i*2,endWidth:8+i*2,labelOffset:14}));
  return model(label,"tapped",th1
    ? "In stock TH1 the two faces of the driver feed S2 and S3, leaving two segments from the second tap to the mouth."
    : "In stock four-segment TH the two faces of the driver feed S2 and S4, leaving one segment from the second tap to the mouth.",
    nodes,[...ducts,driverLink("drive","s2",[[30,71]]),driverLink("drive",a,[[x,71]])],
    "Stock four-segment reference. "+(th1?"Stock TH1 requires four segments. ":"Stock three-segment TH uses S2 and S3 instead. ")
      +"Our extended wizard lets you move both taps. Optional chambers and necks are omitted.");
}

function loaded(rear) {
  const label=rear?"Rear-loaded horn":"Front-loaded horn";
  const back=rear?air("outside",10,50,"above","left")
    :chamber("back",21,50,"Rear chamber");
  return model(label,"loaded",rear
    ? "One face of the driver feeds the horn. The exposed diaphragm on the other side also radiates."
    : "One driver face feeds the horn. The other is usually enclosed by a rear chamber.",
    [back,driver("d",38,50),station("throat",50,50,"Throat"),station("mid",67,50,"Segment break"),
    mouth("mouth",89,50)],[
      driverLink("d",rear?"outside":"back"),driverLink("d","throat"),duct("throat","mid","",[],{startWidth:5,endWidth:13}),
      duct("mid","mouth","",[],{startWidth:13,endWidth:24})],
    "Reference layout, not to scale. Throat chamber or adapter omitted. "+(!rear?"If configured, the rear chamber may have a vent.":"Both sources can be combined in the power graph."));
}

function offset(idx) {
  const mode=["OD","OD1","OD2"][idx-2], name=mode+" · Offset driver";
  const xs=[9,30,49,68,91], ids=["s1","s2","s3","s4","s5"];
  return model(name,"offset",
    "One driver face feeds the horn at S"+idx+". One branch runs back to the closed end; the other leads to the mouth.",
    [close("s1",xs[0],40,"S1 · closed"),...[2,3,4].map(n=>(n===idx?joint:station)("s"+n,xs[n-1],40,"S"+n+(n===idx?" · entry":""))),
      mouth("s5",xs[4],40,"S5 · mouth"),driver("d",xs[idx-1],72,"Driver","below","up")],
    [...ids.slice(1).map((v,i)=>duct(ids[i],v,"L"+(i+1)+(i+2),[],{startWidth:7+i*2,endWidth:9+i*2,labelOffset:14})),
      driverLink("d","s"+idx)],
    "Four-segment stock reference. The upstream branch ends closed. The extended design lets you move the driver entry to another internal station.");
}

function stubbed(idx) {
  const xs=[25,45,64,83], ids=["s1","s2","s3","s4"],x=xs[idx-1];
  const nodes=[driver("d",9,41,"Driver","below"),...ids.map((id,j)=>{
    if(j===3) return mouth(id,xs[j],41,"S4 · mouth");
    return (j===idx-1?joint:station)(id,xs[j],41,"S"+(j+1)+(j===idx-1?" · tee":""));
  }),close("stub",x,74,"Closed stub","below","down")];
  return model("SH"+idx+" · Stubbed horn","stubbed",
    "A closed side branch tees into the main horn at S"+idx+(idx===4?", the mouth in this three-segment stock example.":"."),
    nodes,[driverLink("d","s1"),...ids.slice(1).map((v,i)=>duct(ids[i],v,"L"+(i+1)+(i+2),[],{startWidth:7+i*2,endWidth:9+i*2,labelOffset:14})),
      duct("s"+idx,"stub","Stub",[],{startWidth:8,endWidth:8})],
    "Three main segments shown. The main mouth still radiates with the stub attached, even when the two share a station. The side branch is closed. Its junction and length are editable in the extended model.");
}

function compound(n) {
  const m=n===0?"CH":"CH"+n, hasFrontStub=n>0, hasRearStub=n===3, rearPieces=n>=2?2:1;
  const nodes=[driver("d",49,58,"One driver"),mouth("fout",89,32,hasFrontStub&&n>=2?"S3 · mouth 1":"Mouth 1"),
    mouth("rout",11,32,"S6 · mouth 2","above","left")];
  const edges=[];
  if(!hasFrontStub) {
    nodes.push(station("fin",61,32,"S1 · throat"));
    edges.push(driverLink("d","fin",[[61,58]]),duct("fin","fout","1–3 front segments",[],{startWidth:7,endWidth:24,labelOffset:16}));
  } else {
    nodes.push(joint("fin",70,32,"S2 · front entry"),close("fdead",53,32,"S1","above","left"));
    edges.push(driverLink("d","fin",[[70,58]]),duct("fin","fdead","Closed leg",[],{labelOffset:-14}),
        duct("fin","fout",n===1?"1–2 sections":"L23",[],{startWidth:9,endWidth:23,labelOffset:16}));
  }
  if (hasRearStub) {
    nodes.push(joint("rin",30,32,"S4/S5 · rear entry"),close("rdead",45,32,"S3","above","right"));
    edges.push(driverLink("d","rin",[[30,58]]),duct("rin","rdead","Closed leg",[],{labelOffset:-14}),
        duct("rin","rout","L56",[],{startWidth:9,endWidth:23,labelOffset:-16}));
  } else if (rearPieces===2) {
    nodes.push(station("rin",40,32,"S3 · rear throat"),station("rstep",26,32,"S4/S5"));
    edges.push(driverLink("d","rin",[[40,58]]),duct("rin","rstep","L34",[],{startWidth:7,endWidth:13,labelOffset:-16}),
        duct("rstep","rout","L56",[],{startWidth:13,endWidth:23,labelOffset:-16}));
  } else {
    nodes.push(station("rin",36,32,"S5 · rear throat"));
    edges.push(driverLink("d","rin",[[36,58]]),duct("rin","rout","L56",[],{startWidth:7,endWidth:23,labelOffset:-16}));
  }
  const descriptions=[
    "Both diaphragm faces feed separate horns at their throats. Stock CH has one to three front sections and one rear section.",
    "The front face enters its horn at S2, with a short closed leg back to S1. The rear face feeds a single-section horn at its throat.",
    "The front horn has a closed leg and offset entry at S2, as in CH1. The rear horn is throat-fed and has two serial sections rather than one.",
    "Both sides have offset entries: each faces a horn mouth in one direction and a closed leg in the other.",
  ];
  return model(m+" · Compound horn","compound",descriptions[n],nodes,edges,
    "Stock connectivity reference. Optional throat/rear chambers and adapter are omitted. The extended wizard varies the path section counts and the position of any offset entries; the two horn paths stay independent.",CH_SOURCE);
}

// H1–H4 retain the same routing and left-to-right orientation in all four
// original diagrams. H5 is the closed loop tail and H6/H7 are reconnected.
function paraflex(n) {
  const coords={s1:[10,67],s2:[31,67],s3:[48,67],s4:[66,67],s5:[89,67]};
  const nodes=[close("s1",...coords.s1,"S1 · closed","below"),joint("s2",...coords.s2,"S2","below"),
    station("s3",...coords.s3,"S3","below"),joint("s4",...coords.s4,"S4","below"),mouth("s5",...coords.s5,"S5 · mouth","below")];
  const edges=[
    duct("s1","s2","H1",[],{labelOffset:-13,startWidth:6,endWidth:8}),
    duct("s2","s3","H2",[],{labelOffset:-13,startWidth:8,endWidth:10}),
    duct("s3","s4","H3",[],{labelOffset:-13,startWidth:10,endWidth:12}),
    duct("s4","s5","H4",[],{labelOffset:-13,startWidth:12,endWidth:22}),
  ];
  const onLeft=n===1||n===3, x=onLeft?31:66, xClosed=onLeft?9:88, next=onLeft?"s4":"s2", nextX=onLeft?66:31, tap=onLeft?"s2":"s4";
  const ph12=n<3, y=ph12?25:17;
  nodes.push(close("s6",xClosed,y,"S6 · closed","above",onLeft?"left":"right"),joint("s7",x,y,"S7","above"));
  edges.push(duct("s6","s7","H5",[],{labelOffset:14}));
  if(ph12) {
    const s8X=(x+nextX)/2;
    nodes.push(station("s8",s8X,y,"S8","above"),driver("d",x,45,"Driver",onLeft?"left":"right","up"));
    edges.push(duct("s7","s8","H6",[],{labelOffset:onLeft?14:-14}),duct("s8",next,"H7",[[nextX,y]],
        {labelAt:{x:(s8X+nextX)/2,y:y+13},startWidth:9,endWidth:13}),
      driverLink("d","s7"),driverLink("d",tap));
    nodes.find(o=>o.id===next).label=(onLeft?"S4":"S2")+"/S9";
  } else {
    const s8Y=onLeft?46:42, dY=onLeft?32:54;
    nodes.push(station("s8-return",nextX,y,"S8","above"),
      station("s8-driver",x,s8Y,"S8",onLeft?"left":"right"),
      driver("d",x,dY,"Driver",onLeft?"left":"right","up"));
    edges.push(duct("s7","s8-return","H6",[],{labelOffset:onLeft?14:-14,startWidth:8,endWidth:10}),
        duct("s8-return",next,"",[],{startWidth:10,endWidth:10}));
    if(n===3) edges.push(driverLink("d","s7"),driverLink("d","s8-driver"),
      duct("s8-driver","s2","H7",[],{labelAt:{x:36,y:55},startWidth:9,endWidth:11}));
    else edges.push(duct("s7","s8-driver","H7",[],{labelAt:{x:71,y:32},startWidth:11,endWidth:9}),
      driverLink("d","s8-driver"),driverLink("d","s4"));
    nodes.find(o=>o.id===tap).label=(onLeft?"S2":"S4")+"/S9";
    // In PH4 H7 reaches the S7-area junction, with S9 at that junction, not at main S4.
    if(n===4) {
      nodes.find(o=>o.id==="s4").label="S4";
      nodes.find(o=>o.id==="s7").label="S7/S9";
    }
  }
  const descriptions=[
    "The driver connects the loop at S7 to the main horn at S2. The H6–H7 return joins the mouth-side junction at S4.",
    "The driver connects the loop at S7 to the main horn at S4. The H6–H7 return joins the closed-end-side junction at S2.",
    "H7 is on the driver-to-main S2 leg. The H6 return joins the mouth-side S4 junction separately.",
    "H7 is on the driver leg into the loop. The driver couples to main S4; the separate H6 return joins main S2.",
  ];
  return model("PH"+n+" · Paraflex","paraflex",descriptions[n-1],nodes,edges,
    "Stock reference. H1–H4 are the main horn; H5–H7 are the loop. S1 and S6 are closed. "
    +(ph12?"The loop meets the main horn at S9.":"S8 is an entered area used at two separate points, not an extra connection."),
    PH_SOURCE);
}

const drawings = {
  th:tapped(4),th1:tapped(3),
  "front-loaded":loaded(false),"rear-loaded":loaded(true)
};
for(let i=2;i<=4;i++) drawings[["od","od1","od2"][i-2]]=offset(i);
for(let i=1;i<=4;i++) drawings["sh"+i]=stubbed(i);
for(let i=0;i<=3;i++) drawings[i===0?"ch":"ch"+i]=compound(i);
for(let i=1;i<=4;i++) drawings["ph"+i]=paraflex(i);

export const topologyDiagrams=drawings;
// OD/SH rear termination is independent of the closed horn leg or stub.
// Match the bridge's _rear(): "none" or zero chamber dimensions omit the load.
export function hasRearChamber(template, state) {
  const v=state?.values ?? Object.fromEntries((template?.params||[]).map(p=>[p.key,p.value]));
  return v.rear_kind!=="none" && Number(v.Vrc)>0 && Number(v.Lrc)>0;
}
const rearVariants=new Map();
function hornRearVariant(base, enabled) {
  const key=(base.previewKey||base.label)+":"+enabled;
  if(rearVariants.has(key)) return rearVariants.get(key);
  let nodes=base.nodes, edges=base.edges;
  if(enabled){
    if(base.group==="offset"){
      nodes=nodes.map(n=>n.id==="d"?{...n,y:61,align:"right"}:{...n,y:n.y-8});
      nodes=[...nodes,chamber("rear",nodes.find(n=>n.id==="d").x,88,"Rear chamber","right",76,28)];
    } else {
      // Make room to the left of the throat without changing the branch order.
      nodes=nodes.map(n=>({...n,x:29+(n.x-9)*61/74}));
      nodes=[...nodes,chamber("rear",9,41,"Rear chamber","above",68,28)];
    }
    edges=[...edges,driverLink("d","rear")];
  }
  const result={...base,nodes,edges,
    description:base.description+(enabled?" The opposite driver face loads the rear chamber.":" No rear chamber is enabled."),
    note:base.note};
  rearVariants.set(key,result);
  return result;
}
export function hasThroatChamber(template,state) {
  const v=state?.values ?? Object.fromEntries((template?.params||[]).map(p=>[p.key,p.value]));
  return Number(v.Vtc)>0 && Number(v.Atc)>0;
}
export function chamberPreviewState(template,state) {
  const v=state?.values ?? Object.fromEntries((template?.params||[]).map(p=>[p.key,p.value]));
  return {
    front:hasThroatChamber(template,state),rear:hasRearChamber(template,state),
    rearKind:v.rear_kind,
    frontDuct:Number(v.Ap1)>0&&Number(v.Lp)>0,
    rearDuct:Number(v.Ap)>0&&Number(v.Lpt)>0,
    stuffing:v.horn_filling==="all"
  };
}
const chamberVariants=new Map();
function withChambers(base,c) {
  const key=JSON.stringify([base.previewKey||base.label,c.front,c.rear,c.rear?c.rearKind:null,c.front&&c.frontDuct,c.rear&&c.rearDuct,c.stuffing]);
  if(chamberVariants.has(key))return chamberVariants.get(key);
  let nodes=base.nodes.map(n=>({...n})),edges=base.edges.map(e=>({...e}));
  const find=id=>nodes.find(n=>n.id===id);
  const move=(id,x,y,align)=>{const n=find(id);if(n)Object.assign(n,{x,y,...(align?{align}:{})});};
  const addInline=(driverId,target,id,label,x,y,{ductAfter=false,ductBefore=false,align="above"}={})=>{
    const index=edges.findIndex(e=>e.from===driverId&&e.to===target);
    if(index<0)return;
    edges.splice(index,1);
    nodes.push(chamber(id,x,y,label,align,72,26));
    edges.push(ductBefore?edge(driverId,id,"port","Rear duct",[],{startWidth:6,endWidth:6}):driverLink(driverId,id));
    edges.push(ductAfter?edge(id,target,"port","Throat duct",[],{startWidth:6,endWidth:6}):joinLink(id,target));
  };
  let description=base.description;
  if(base.group==="offset"||base.group==="stubbed"){
    const original=hornRearVariant(base,c.rear);
    nodes=original.nodes.map(n=>({...n}));edges=original.edges.map(e=>({...e}));
    description=original.description;
    if(c.front){
      if(base.group==="offset"){
        for(const n of nodes)if(n.id!=="d"&&n.id!=="rear") n.y=20;
        const d=find("d");move("d",d.x,66,"right");
        if(c.rear)move("rear",d.x,92,"right");
        const target=edges.find(e=>e.from==="d"&&e.to!=="rear").to;
        addInline("d",target,"throat-chamber","Throat chamber",d.x,43,{align:"right"});
      }else{
        // Place the added chamber below the throat; the side branch remains
        // connected to exactly its original station, never to the chamber.
        const d=find("d"),st=find("s1");
        addInline("d","s1","throat-chamber","Throat chamber",(d.x+st.x)/2,16,{align:"above"});
      }
    }
  }else if(base.group==="loaded"){
    const isRear=base.label==="Rear-loaded horn";
    move("d",27,50);move("throat",57,50);move("mid",73,50);move("mouth",91,50);
    if(isRear)move("outside",7,50);
    else if(c.rear){
      move("back",8,50,"above");
      if(c.rearKind==="vented"&&c.rearDuct){
        nodes.push(port("rear-port",8,76,"Rear port","right","down"),air("rear-air",8,94,"right","down"));
        edges.push(...portEdges("back","rear-port","rear-air"));
      }
    }else{
      nodes=nodes.filter(n=>n.id!=="back");
      edges=edges.filter(e=>e.from!=="back"&&e.to!=="back");
    }
    description=isRear?"One driver face feeds the horn; the other is exposed.":"One driver face feeds the horn."+ (c.rear?c.rearKind==="vented"?" The rear chamber vents through a port.":" The opposite face loads a rear chamber.":" No rear chamber is enabled.");
    if(c.front)addInline("d","throat","throat-chamber","Throat chamber",42,50,{ductAfter:c.frontDuct,align:"above"});
  }else if(base.group==="tapped"||base.group==="compound"){
    const driverId=base.group==="tapped"?"drive":"d";
    const links=edges.filter(e=>e.from===driverId);
    const front=links[0]?.to,rear=links[1]?.to;
    if(c.front||c.rear){
      // Separate the driver row from the horn row so the two inline chambers
      // can be independently inserted without implying a new external outlet.
      for(const n of nodes)if(n.id!==driverId)n.y=26;
      move(driverId,find(driverId).x,92,"below");
      for(const e of edges)if(e.from===driverId)e.via=[];
      if(c.front)addInline(driverId,front,"throat-chamber","Throat chamber",find(front).x,58,{ductAfter:c.frontDuct,align:"left"});
      if(c.rear)addInline(driverId,rear,"rear-chamber","Rear chamber",find(rear).x,58,{ductBefore:base.group==="tapped"&&c.rearDuct,align:"right"});
    }
    description=base.description.replace(/Optional throat\/rear chambers and adapter are omitted\./g,"");
  }
  description+=" "+(c.front?"Throat chamber enabled.":"Throat chamber disabled.");
  if(["loaded","offset","stubbed","compound","tapped"].includes(base.group)&&base.label!=="Rear-loaded horn")
    description+=" "+(c.rear?"Rear chamber enabled.":"Rear chamber disabled.");
  if(c.stuffing)description+=" Horn stuffing enabled.";
  const result={...base,nodes,edges,description,
    note:"Illustrative acoustic routing, not to scale. Chamber connections follow the selected settings."};
  chamberVariants.set(key,result);return result;
}
// Draw the actual connection stations of a draft rather than stock-only
// numbers. Collapse unconnected intermediate stations on long paths so the
// topology stays readable even when the horn has hundreds of segments.
function draftHornReference(base,state){
  const n=state?.sections?.main?.length;
  if(base.group==="compound"){
    const f=state?.sections?.front?.length,r=state?.sections?.rear?.length;
    const fe=state?.values?.front_entry_station??1,re=state?.values?.rear_entry_station??1;
    if(!f||!r||![fe,re].every(Number.isInteger)||fe<1||fe>f||re<1||re>r)return base;
    const nodes=[driver("d",49,58,"One driver")],edges=[];
    for(const [side,count,entry,x,mouthX,closedX] of [["f",f,fe,70,91,53],["r",r,re,30,9,45]]){
      const label=side==="f"?"Front":"Rear",align=side==="f"?"above":"below";
      nodes.push((entry>1?joint:station)(side+"in",x,32,label+" S"+entry+(entry>1?" · entry":" · throat"),align));
      nodes.push(mouth(side+"out",mouthX,32,"S"+(count+1)+" · mouth",align,side==="f"?"right":"left"));
      edges.push(driverLink("d",side+"in",[[x,58]]));
      if(entry>1){
        nodes.push(close(side+"dead",closedX,32,"S1 · closed",align,side==="f"?"left":"right"));
        edges.push(duct(side+"in",side+"dead",(entry-1)+" closed "+(entry===2?"segment":"segments"),[],{labelOffset:-14}));
      }
      const live=count-entry+1;
      edges.push(duct(side+"in",side+"out",live+" "+(live===1?"segment":"segments"),[],{startWidth:8,endWidth:23,labelOffset:16}));
    }
    return {...base,previewKey:base.label+":"+f+":"+r+":"+fe+":"+re,nodes,edges,
      description:"Front horn: "+f+" segments, entry S"+fe+". Rear horn: "+r+" segments, entry S"+re+". "+(fe>1||re>1?"Offset entries retain their closed upstream legs.":"Both faces feed their respective throats.")};
  }
  if(base.group==="loaded"&&n){
    const isRear=base.label==="Rear-loaded horn",other=isRear?"outside":"back";
    const nodes=base.nodes.filter(x=>[other,"d"].includes(x.id)).map(x=>({...x}));
    nodes.push(station("throat",57,50,"S1 · throat"),mouth("mouth",91,50,"S"+(n+1)+" · mouth"));
    const edges=[driverLink("d",other),driverLink("d","throat")];
    if(n===1)edges.push(duct("throat","mouth","1 segment",[],{startWidth:5,endWidth:24}));
    else{
      const mid=Math.ceil(n/2)+1;
      nodes.push(station("mid",73,50,"S"+mid));
      edges.push(duct("throat","mid",(mid-1)+" segments",[],{startWidth:5,endWidth:13}),
        duct("mid","mouth",(n-mid+1)+" "+(n-mid+1===1?"segment":"segments"),[],{startWidth:13,endWidth:24}));
    }
    return {...base,previewKey:base.label+":"+n,nodes,edges};
  }
  if(!n||!["tapped","offset","stubbed"].includes(base.group))return base;
  const group=base.group;
  const taps=group==="tapped"?state.taps:group==="offset"?[state.values?.entry_station]:[state.values?.stub_station];
  if(!Array.isArray(taps)||taps.some(t=>!Number.isInteger(t)||t<1||t>n+1))return base;
  const stations=[...new Set([1,...taps,n+1,...(n<=4?Array.from({length:n+1},(_,i)=>i+1):[])])].sort((a,b)=>a-b);
  const firstX=group==="stubbed"?25:9,lastX=group==="stubbed"?83:91,y=group==="stubbed"?41:40;
  const x=Object.fromEntries(stations.map((v,i)=>[v,firstX+(lastX-firstX)*i/(stations.length-1)]));
  const nodes=stations.map(i=>i===n+1?mouth("s"+i,x[i],y,"S"+i+" · mouth"):
    i===1&&group!=="stubbed"?close("s1",x[i],y,"S1 · closed"):
    taps.includes(i)?joint("s"+i,x[i],y,"S"+i+(group==="tapped"?" · tap "+(taps.indexOf(i)+1):group==="offset"?" · entry":" · tee")):
    station("s"+i,x[i],y,"S"+i));
  const edges=stations.slice(1).map((i,j)=>{
    const a=stations[j],label=i===a+1?"L"+a+(a<9?"":"–")+i:(i-a)+" segments";
    return duct("s"+a,"s"+i,label,[],{startWidth:6+2*j,endWidth:8+2*j,labelOffset:14});
  });
  let description;
  if(group==="tapped"){
    nodes.push(driver("drive",(x[taps[0]]+x[taps[1]])/2,72,"One driver"));
    for(const t of taps)edges.push(driverLink("drive","s"+t,[[x[t],72]]));
    description="The driver feeds S"+taps[0]+" and S"+taps[1]+" on the same "+n+"-segment horn.";
  }else if(group==="offset"){
    nodes.push(driver("d",x[taps[0]],72,"Driver","below","up"));
    edges.push(driverLink("d","s"+taps[0]));
    description="One driver face feeds S"+taps[0]+"; the upstream horn leg ends closed and the downstream leg radiates.";
  }else{
    nodes.push(driver("d",9,41,"Driver","below"),close("stub",x[taps[0]],74,"Closed stub","below","down"));
    const count=state.sections.stub?.length;
    edges.push(driverLink("d","s1"),duct("s"+taps[0],"stub",count?count+" stub "+(count===1?"segment":"segments"):"Stub",[],{startWidth:8,endWidth:8}));
    description="A closed side branch tees into the main horn at S"+taps[0]+(taps[0]===n+1?", at the mouth.":".");
  }
  return {...base,previewKey:base.label+":"+n+":"+taps.join(",")+":"+(state.sections.stub?.length??0),nodes,edges,description};
}
function transmissionLineDiagram(id,template,state){
  const loaded=id==="mass-loaded-transmission-line",name=loaded?"Mass-loaded transmission line":"Transmission line";
  const rows=state?.sections?.main??template?.sections?.find(p=>p.group==="main")?.items??(loaded?[{a:350,b:350,l:60},{a:350,b:350,l:120},{a:80,b:80,l:18}]:[{a:350,b:350,l:60},{a:350,b:350,l:120}]);
  const n=rows.length,entry=Math.max(2,Math.min(n,state?.values?.entry_station??2));
  const stations=[...new Set([1,entry,n+1,...(n<=4?Array.from({length:n+1},(_,i)=>i+1):[]),...(loaded?[n]:[])])].sort((a,b)=>a-b);
  const x=Object.fromEntries(stations.map((v,i)=>[v,9+82*i/(stations.length-1)]));
  const maxArea=Math.max(1,...rows.flatMap(r=>[r.a,r.b])),w=a=>5+11*Math.sqrt(a/maxArea);
  const nodes=stations.map(i=>i===1?close("s1",x[i],28,"S1 · closed"):i===n+1?mouth("s"+i,x[i],28,"Line mouth"):i===entry?joint("s"+i,x[i],28,"S"+i+" · driver"):station("s"+i,x[i],28,"S"+i));
  const edges=stations.slice(1).map((b,i)=>{const a=stations[i];return duct("s"+a,"s"+b,b===a+1?"L"+a+(a<9?"":"–")+b:(b-a)+" segments",[],{startWidth:w(rows[a-1].a),endWidth:w(rows[b-2].b),labelOffset:14});});
  nodes.push(driver("d",x[entry],59,"Driver","right","up"),air("direct",x[entry],90,"right","down"));
  edges.push(driverLink("d","s"+entry),driverLink("d","direct"));
  return model(name,"transmission-line","One driver face feeds the line at S"+entry+"; the closed leg and radiating line mouth retain their native path lengths. The opposite diaphragm face radiates directly.",nodes,edges,
    loaded?"Connectivity only. The starter adds a smaller terminal tube as mass loading; actual segment geometry controls the response.":"Connectivity only. Both direct and line-mouth output may be combined.");
}
export function getTopologyDiagram(template,state) {
  const id=typeof template==="string"?template:template?.id;
  if(["transmission-line","mass-loaded-transmission-line"].includes(id))return transmissionLineDiagram(id,template,state);
  const data=topologyDiagrams[String(id||"").toLowerCase()] ||
      topologyDiagrams[String(template?.topology||"").toLowerCase()] || null;
  if(!data)return null;
  if(["loaded","offset","stubbed","compound","tapped"].includes(data.group)&&(state||template?.params))
    return withChambers(draftHornReference(data,state),chamberPreviewState(template,state));
  return data;
}

/** Classic model keeps the same verified acoustic topology, with explicit
 * station marks for every selected tapped-horn mount. No cabinet geometry
 * or fold is inferred from connectivity. */
const classicVariants=new WeakMap();
export function getClassicTopologyDiagram(template,state){
  const base=getTopologyDiagram(template,state);
  if(!base||base.group!=='tapped')return base;
  const n=state?.sections?.main?.length;
  const pairs=(state?.drivers?.rows?.length?state.drivers.rows.map(r=>r.taps):[state?.taps]).filter(p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isInteger(x)&&x>=2&&x<=n));
  if(pairs.length<=1)return base;
  const key=JSON.stringify([pairs,!!state?.drivers?.sharedChambers]);
  let variants=classicVariants.get(base);
  if(!variants){variants=new Map();classicVariants.set(base,variants);}
  if(variants.has(key))return variants.get(key);
  const remember=value=>{variants.set(key,value);return value;};
  const tapMounts=new Map();
  pairs.forEach((pair,i)=>pair.forEach((station,side)=>{
    const a=tapMounts.get(station)||[];a.push('M'+(i+1)+(side===0?'F':'R'));tapMounts.set(station,a);
  }));
  const same=pairs.every(p=>p[0]===pairs[0][0]&&p[1]===pairs[0][1]);
  if(same&&state?.drivers?.sharedChambers){
    return remember({...base,previewKey:(base.previewKey||base.label)+':shared-mounts:'+pairs.length,
      nodes:base.nodes.map(node=>({...node,...(node.id==='drive'?{label:pairs.length+' mounts'}:tapMounts.has(Number(node.id.slice(1)))?{classicTaps:tapMounts.get(Number(node.id.slice(1)))}:{})})),
      note:'Acoustic connection diagram; not to scale. These mounts share chambers and selected tap stations.'});
  }
  const stations=[...new Set([1,n+1,...tapMounts.keys(),...(n<=4?Array.from({length:n+1},(_,i)=>i+1):[])])].sort((a,b)=>a-b);
  const x=Object.fromEntries(stations.map(i=>[i,9+82*(i-1)/n]));
  const nodes=stations.map(i=>i===1?close('s1',x[i],25,'S1 · closed'):i===n+1?mouth('s'+i,x[i],25,'S'+i+' · mouth'):tapMounts.has(i)
    ?{...joint('s'+i,x[i],25,'S'+i+' · '+tapMounts.get(i).join('/')),classicTaps:tapMounts.get(i)}
    :station('s'+i,x[i],25,'S'+i));
  const edges=stations.slice(1).map((i,j)=>duct('s'+stations[j],'s'+i,i===stations[j]+1?'L'+stations[j]+(stations[j]<9?'':'–')+i:(i-stations[j])+' segments',[],{startWidth:6+2*j,endWidth:8+2*j,labelOffset:14}));
  pairs.forEach((pair,i)=>{
    const [a,b]=pair,mid=(x[a]+x[b])/2;
    const dx=(i%3-1)*4,y=61+(i%3)*13,id='drive'+(i+1);
    nodes.push(driver(id,mid+dx,y,'M'+(i+1)));
    for(const station of pair)edges.push(driverLink(id,'s'+station,[[x[station],y]]));
  });
  const chambers=chamberPreviewState(template,state);
  return remember({...base,previewKey:(base.previewKey||base.label)+':classic:'+pairs.map(p=>p.join('-')).join(','),
    nodes,edges,description:pairs.map((p,i)=>'Mount '+(i+1)+': S'+p[0]+' / S'+p[1]).join(' · '),
    note:'Acoustic tap-station routing only, not to scale.'+(chambers.front||chambers.rear?' Mount-specific chambers are omitted in this compact connection view; the experimental model shows their dimensions.':'')});
}


// These are reduced chamber networks. A chamber may be distributed, and its
// driver position, sealed sub-volumes, losses and optional passive swaps are
// not intended to be visible in a topology-selection thumbnail.
const boxNote = "Connections only; chamber and port dimensions are not shown.";
const c = (i,x,y) => chamber("c"+i,x,y,"Chamber "+i,"above",52,24);
const p = (i,x,y,align="above") => port("p"+i,x,y,"Port "+i,align);
const out = (i,x,y,align="above") => air("out"+i,x,y,align);
const d = (x,y) => driver("d",x,y);

function basicBP(id) {
  const config={
    bp4:["BP4 · 4th-order bandpass","One chamber vents through Port 1. The other driver face sees a sealed chamber."],
    bp6s:["BP6S · 6th-order series bandpass","Port 2 couples the two chambers internally. Only Port 1 vents to outside air."],
    bp6p:["BP6P · 6th-order parallel bandpass","Each driver face feeds its own chamber and exterior port. The two ports do not join inside."],
  }[id];
  const nodes=[d(49,40),c(2,29,40),c(1,68,40),p(1,81,40),out(1,95,40)];
  const edges=[driverLink("d","c1"),driverLink("d","c2"),...portEdges("c1","p1","out1")];
  if(id==="bp6p") {
    nodes.push(p(2,16,40),air("out2",5,40,"above","left"));
    edges.push(...portEdges("c2","p2","out2"));
  } else if(id==="bp6s") {
    nodes.push(p(2,49,72,"below"));
    edges.push(...portEdges("c2","p2","c1",[[29,72]],[[68,72]]));
  }
  return model(config[0],"bandpass-six",config[1],nodes,edges,boxNote);
}

function bp8parallel() {
  const nodes=[d(15,50),c(1,36,30),p(1,52,30),c(3,68,50),p(3,82,50),out(3,95,50),
    c(2,36,73),p(2,52,73,"below")];
  const edges=[driverLink("d","c1",[[15,30]]),driverLink("d","c2",[[15,73]]),
    ...portEdges("c1","p1","c3",[],[[68,30]]),...portEdges("c2","p2","c3",[],[[68,73]]),
    ...portEdges("c3","p3","out3")];
  return model("BP8P · 8th-order parallel bandpass","bandpass-eight",
    "Each driver chamber feeds the same third chamber, one through Port 1 and one through Port 2. Port 3 is the single outlet.",
    nodes,edges,boxNote);
}
function bp8series() {
  const nodes=[d(14,48),joint("join",26,30,"Drive-side junction","below"),
    c(1,42,30),p(1,55,30),c(3,68,30),p(3,81,30),out(3,95,30),c(2,32,73),p(2,52,73,"below")];
  const edges=[driverLink("d","join",[[14,30]]),driverLink("d","c2",[[14,73]]),joinLink("join","c1"),
    ...portEdges("c1","p1","c3"),...portEdges("c3","p3","out3"),
    ...portEdges("c2","p2","join",[],[[52,53],[26,53]])];
  return model("BP8S · 8th-order series bandpass","bandpass-eight",
    "Chamber 2 returns through Port 2 to the driver-side junction upstream of Chamber 1. Chamber 1 feeds Chamber 3 through Port 1; Port 3 vents outside.",
    nodes,edges,boxNote);
}
function bpa() {
  const nodes=[d(14,48),joint("a",25,29,"", "above"),c(1,39,29),p(1,60,29),out(1,85,29),
    c(2,39,72),joint("b",68,72,""),p(2,81,72,"below"),out(2,95,72),p(3,51,50)];
  const edges=[driverLink("d","a",[[14,29]]),joinLink("a","c1"),driverLink("d","c2",[[14,72]]),
    ...portEdges("c1","p1","out1"),joinLink("c2","b"),...portEdges("b","p2","out2"),
    ...portEdges("a","p3","b",[[25,50]],[[68,50]])];
  return model("BPA · Bandpass A","bandpass-abc",
    "Two external vents, Ports 1 and 2. Internal Port 3 links the first drive-side junction to the junction between Chamber 2 and Port 2.",
    nodes,edges,boxNote);
}
function bpbc(isC) {
  const nodes=[d(13,47),c(1,35,29),p(1,49,29),c(3,63,29),p(3,79,29),out(3,94,29),c(2,35,72)];
  const edges=[driverLink("d","c1",[[13,29]]),driverLink("d","c2",[[13,72]]),
    ...portEdges("c1","p1","c3"),...portEdges("c3","p3","out3")];
  if(isC) {
    nodes.push(p(2,60,72,"below"),out(2,82,72));
    edges.push(...portEdges("c2","p2","out2"));
  }
  return model(isC?"BPC · Bandpass C":"BPB · Bandpass B","bandpass-abc",isC
    ? "Chamber 1 feeds Chamber 3 through Port 1, then vents through Port 3. Chamber 2 separately vents through Port 2."
    : "Chamber 1 feeds Chamber 3 through Port 1, then vents through Port 3. The opposite Chamber 2 is sealed; there is no Port 2.",
    nodes,edges,boxNote);
}
function dbr() {
  const nodes=[air("front",7,26,"above","left"),d(25,44),c(1,42,70),p(1,55,70,"below"),
    c(2,69,70),p(2,83,70,"below"),out(2,96,70)];
  const edges=[driverLink("d","front",[[25,26]]),driverLink("d","c1",[[25,70]]),
    ...portEdges("c1","p1","c2"),...portEdges("c2","p2","out2")];
  return model("DBR · Double bass reflex","reflex",
    "The front diaphragm radiates directly. Behind it, Chamber 1 feeds Chamber 2 via internal Port 1; Port 2 vents to outside air.",
    nodes,edges,boxNote);
}
function abc() {
  const nodes=[air("front",6,23,"above","left"),d(19,43),c(1,36,63),joint("tee",49,63,"", "below"),
    p(1,66,41),out(1,91,41),p(3,61,79,"below"),c(2,72,79),p(2,83,79,"below"),out(2,96,79)];
  const edges=[driverLink("d","front",[[19,23]]),driverLink("d","c1",[[19,63]]),joinLink("c1","tee"),
    ...portEdges("tee","p1","out1",[[49,41]]),...portEdges("tee","p3","c2",[[49,79]]),...portEdges("c2","p2","out2")];
  return model("ABC · Two chambers, three ports","reflex",
    "Front diaphragm radiation plus two outside vents. Chamber 1 feeds Port 1 and also feeds Chamber 2 through internal Port 3. Chamber 2 vents through Port 2.",
    nodes,edges,boxNote);
}
function ordinaryBox(mode) {
  const pR=mode==="passive-radiator", vent=mode==="bass-reflex";
  const enclosed=!pR&&!vent;
  const nodes=[air("front",enclosed?22:10,43,"above","left"),driver("d",enclosed?50:33,43),
    chamber("ch",enclosed?78:56,43,"Rear chamber")];
  const edges=[driverLink("d","front"),driverLink("d","ch")];
  let description,label;
  if(pR) {
    nodes.push(pr("passive",76,43),air("out",94,43)); 
    edges.push(diaphragmLink("ch","passive"),diaphragmLink("passive","out"));
    description="The driver radiates directly from the front. Its rear chamber moves an unpowered diaphragm instead of a port.";
    label="Passive radiator box";
  } else if(vent) {
    nodes.push(port("rear-port",76,43,"Port"),air("out",94,43));
    edges.push(...portEdges("ch","rear-port","out"));
    description="The front diaphragm radiates directly; the rear chamber couples to air through an open vent.";
    label="Bass reflex · Vented box";
  } else {
    description="The front diaphragm radiates directly. The rear chamber has no port or passive diaphragm.";
    label="Sealed box";
  }
  return model(label,"reflex",description,nodes,edges,boxNote);
}
function direct(mode) {
  let label,description,note=referenceDefault;
  const front=air("front",90,48),rear=air("rear",10,48,"above","left");
  const nodes=[driver("d",50,48),front],edges=[];
  if(mode==="infinite_baffle") {
    edges.push(driverLink("d","front"));
    nodes.push(close("baffle",17,48,"Rear isolated","above","left"));
    label="Infinite baffle"; description="Only the front is radiated in this reference. The baffle isolates the rear side from the modeled field.";
    note="The rear isolation marker is not a sealed box or a modeled rear chamber.";
  } else if(mode==="unbaffled" || mode==="flat_baffle") {
    edges.push(driverLink("d","front"),driverLink("d","rear"));nodes.push(rear);
    label=mode==="unbaffled"?"Unbaffled driver":"Finite flat baffle";
    description=mode==="unbaffled"
      ?"Both diaphragm faces radiate without an enclosure or baffle extension."
      :"Both faces radiate from a finite baffle. The plate separates the openings without enclosing either side.";
    if(mode==="flat_baffle") {
      const b=station("plate",50,18,"Baffle");
      nodes.push(b);
      edges.push(edge("plate","d","wire"));
      note="The line to the baffle label is an annotation, not a duct. Baffle edge diffraction is represented by the selected solver model, not shown as a cabinet path.";
    }
  } else {
    label=mode==="h_frame"?"H-frame":"U-frame";
    description=mode==="h_frame"
      ?"A baffle holds the driver between front and rear ducts. Both ends are open."
      :"The rear face of the driver radiates through a duct; the front face opens directly to air.";
    nodes.push(mouth("r-mouth",21,48,"Rear mouth","below","left"),station("r-throat",37,48,"Rear throat","above"));
    edges.push(driverLink("d","r-throat"),duct("r-throat","r-mouth","Rear duct",[],{startWidth:17,endWidth:17,labelOffset:-14}));
    if(mode==="h_frame") {
      nodes.pop(); // redraw throats farther from the symbol in this two-duct model.
      nodes.push(station("r-throat",34,48,"Rear throat"),station("f-throat",66,48,"Front throat"),mouth("f-mouth",82,48,"Front mouth","below"));
      nodes.splice(nodes.findIndex(x=>x.id==="front"),1);
      edges.push(driverLink("d","f-throat"),duct("f-throat","f-mouth","Front duct",[],{startWidth:17,endWidth:17,labelOffset:14}));
    } else edges.push(driverLink("d","front"));
    note="Both faces radiate into air. "+(mode==="u_frame"?"This wizard preset puts the duct on the rear. ":"")+"Duct depths are editable; the reference is not to scale.";
  }
  return model(label,"direct-baffle",description,nodes,edges,note);
}

Object.assign(drawings,{
  bp4:basicBP("bp4"),bp6s:basicBP("bp6s"),bp6p:basicBP("bp6p"),
  bp8s:bp8series(),bp8p:bp8parallel(),bpa:bpa(),bpb:bpbc(false),bpc:bpbc(true),
  dbr:dbr(),abc:abc(),
  "bass-reflex":ordinaryBox("bass-reflex"),"passive-radiator":ordinaryBox("passive-radiator"),sealed:ordinaryBox("sealed"),
  infinite_baffle:direct("infinite_baffle"),unbaffled:direct("unbaffled"),flat_baffle:direct("flat_baffle"),
  h_frame:direct("h_frame"),u_frame:direct("u_frame"),
});

