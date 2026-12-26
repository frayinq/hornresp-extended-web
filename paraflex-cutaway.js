const {annotateStations}=await import(new URL("./station-annotations.js"+new URL(import.meta.url).search,import.meta.url));
const {pathScope,stationControlLabel}=await import(new URL("./model-labels.js"+new URL(import.meta.url).search,import.meta.url));
// Topology-first side cutaway fallback. The six groups of the PH solver
// define acoustic lengths/areas but not one unique cabinet fold or width.
// The shared partition below shows both actual junctions and the H7 neck
// on the correct driver face. The geometry is deliberately not to scale.
const {drawDriverProfile}=await import(new URL("./schematic-driver-art.js"+new URL(import.meta.url).search,import.meta.url));
const {pathLength,pathSamples,projectionDepth,projectionSpan}=await import(new URL("./responsive-horn-profile.js"+new URL(import.meta.url).search,import.meta.url));
const textValue=v=>Math.max(0,Number(v)||0);
export function drawParaflexCutaway(model,id,groups,svg,{radius,driverDiameter=25,driverDepth=15}={}){
  const n=Number(id.slice(2));if(n<1||n>4)return false;
  radius=radius||((p,t)=>Math.sqrt((textValue(p.a)*(1-t)+textValue(p.b)*t)/Math.PI));
  const partsOf=key=>groups.find(g=>g.id===key)?.parts||[];
  const len=key=>pathLength(partsOf(key));
  // Both acoustic paths meet at the same two junctions. Their independently
  // entered lengths cannot all fit one flat cut-plane without an implied
  // fold. Share the projected junction separation across the two returns
  // instead of fabricating sinusoidal bulges or moving walls arbitrarily.
  const between=len("mainBetween")+(.75*(len("loopMiddle")+(n<3?len("loopExit"):0)));
  const total=len("mainClosed")+between+len("mainMouth");
  const width=projectionSpan(total,{min:215,max:465,reference:100}),left=(500-width)/2,right=500-left,deck=144;
  const lengths=[len("mainClosed"),between,len("mainMouth")],base=width*.135,remain=width-base*3;
  const x2=left+base+remain*lengths[0]/(total||1),x4=x2+base+remain*lengths[1]/(total||1);
  const isLeft=n===1||n===3,drive=isLeft?x2:x4,join=isLeft?x4:x2;
  const r=Math.min(base*.4,35*driverDiameter/(driverDiameter+13));
  const depth=52*driverDepth/(driverDepth+16);
  const neckR=r+12, junctionR=Math.min(17,base*.26),neckHeight=projectionSpan(len("loopExit"),{min:13,max:46,reference:13});
  const mountY=n===3?deck-neckHeight:n===4?deck+neckHeight:deck;
  const loopSpan=projectionSpan(len("loopClosed"),{min:36,max:Math.max(37,isLeft?drive-left:right-drive),reference:10});
  const loopLeft=Math.max(left,drive-loopSpan),loopRight=Math.min(right,drive+loopSpan);
  const lmin=isLeft?loopLeft:join-junctionR,lmax=isLeft?join+junctionR:loopRight;
  const neck=n<3?[]:[[drive-neckR,deck],[drive-r-3,mountY],[drive+r+3,mountY],[drive+neckR,deck]];
  const roof=[...neck,[left,deck],[right,deck],[lmin,deck],[lmax,deck],
    [join-junctionR,deck],[join+junctionR,deck]].sort((a,b)=>a[0]-b[0]);
  const yy=x=>{
    const i=roof.findIndex(p=>p[0]>=x);
    if(i<=0)return deck;
    const [a,b]=roof.slice(i-1,i+1);return b[0]===a[0]?b[1]:a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
  };
  const junctionHalf=n<3?r:Math.min(neckR,Math.max(r+2,projectionDepth(n===3?partsOf("loopExit").at(-1)?.b:partsOf("loopExit")[0]?.a,{min:r*.65,span:r*1.35,reference:700})));
  const roofX=[...new Set([left,right,lmin,lmax,drive-junctionHalf,drive+junctionHalf,join-junctionR,join+junctionR])].sort((a,b)=>a-b);
  const profile=roofX.map(x=>[x,deck]);
  const innerY=(sign,x)=>sign>0?(n===3?deck:yy(x)):(n===4?deck:yy(x));
  const points=ps=>ps.map(p=>p.join(",")).join(" ");
  const sectionDepth=a=>projectionDepth(a,{min:15,span:115,reference:700});
  // The motor must not appear pressed against a passage wall just because
  // its real cabinet is underdetermined. Expand the projection of its
  // entire load side coherently if necessary, not one fake local bulge.
  const motorAreas=isLeft?[partsOf("loopClosed").at(-1)?.b,partsOf("loopMiddle")[0]?.a]:[partsOf("mainBetween").at(-1)?.b,partsOf("mainMouth")[0]?.a];
  const clearanceFactor=Math.max(1,(Math.abs(mountY-deck)+depth+r*.65)/Math.max(1,Math.min(...motorAreas.map(sectionDepth))));
  const displayDepth=(a,sign)=>sectionDepth(a)*(sign===(isLeft?-1:1)?clearanceFactor:1);
  const extent=[];
  const layer=svg("g",{"data-paraflex-cutaway":id,"data-illustrative":"true"});
  const poly=(ps,kind,attributes={})=>{extent.push(...ps);layer.append(svg("polygon",{points:points(ps),class:"hr-schematic-horn hr-fold-passage","data-acoustic-region":kind,...attributes}));};
  const wall=(ps,attributes={})=>layer.append(svg("polyline",{points:points(ps),class:"hr-fold-wall",fill:"none",...attributes}));
  const annotations=[];
  const middle=drive+(join-drive)*len("loopMiddle")/(len("loopMiddle")+len("loopExit")||1);
  const spans=[ ["mainClosed",left,x2,1],["mainBetween",x2,x4,1],["mainMouth",x4,right,1],
    ["loopClosed",isLeft?lmin:lmax,drive,-1],["loopMiddle",drive,n<3?middle:join,-1],
    ...(n<3?[["loopExit",middle,join,-1]]:[]) ];
  // Each actual section alters its corresponding air polygon and wall, not
  // merely the station marker. Both runs use the same palette and depth map.
  const drawn=new Map();
  for(const [key,start,end,sign] of spans){
    const samples=pathSamples(partsOf(key),radius),bound=[];
    for(const sample of samples){
      const inner=[],outer=[];
      for(const p of sample.points){
        const x=start+(end-start)*p.f,y=innerY(sign,x),d=displayDepth(p.a,sign);
        inner.push([x,y]);outer.push([x,deck+sign*d]);
      }
      poly([...inner,...outer.slice().reverse()],sign>0?"main":"loop",{"data-path-group-region":key,"data-horn-segment":sample.i+1});
      wall(outer,{"data-path-group-wall":key});
      if(bound.length){const a=bound.at(-1),b=outer[0]; if(Math.abs(a[1]-b[1])>.01)wall([a,b]);}
      bound.push(...outer);
    }
    drawn.set(key,{start,end,sign,bound,samples});
  }
  const term=(key,end=false)=>{const a=drawn.get(key)?.bound,p=end?a?.at(-1):a?.[0];if(p)wall([[p[0],yy(p[0])],p],{"data-closed-end":key});};
  term("mainClosed");term("loopClosed");
  // Close the loop's far wall down to the outer lip of the actual return.
  const returnKey=n<3?"loopExit":"loopMiddle",returnTip=drawn.get(returnKey)?.bound.at(-1),lip=join+(isLeft?junctionR:-junctionR);
  if(returnTip){poly([[join,deck],returnTip,[lip,returnTip[1]],[lip,deck]],"loop-return",{"data-return-region":returnKey});wall([returnTip,[lip,returnTip[1]],[lip,deck]]);}
  // Match the adjacent outer rails when independently entered endpoint areas
  // differ. This is a step at one junction, never a separating air wall.
  for(const [a,b] of [["mainClosed","mainBetween"],["mainBetween","mainMouth"],["loopClosed","loopMiddle"],...(n<3?[["loopMiddle","loopExit"]]:[])]){
    const p=drawn.get(a)?.bound.at(-1),q=drawn.get(b)?.bound[0];if(p&&q&&Math.abs(p[0]-q[0])<.001&&Math.abs(p[1]-q[1])>.001)wall([p,q]);
  }
  const mouth=drawn.get("mainMouth")?.bound.at(-1);if(mouth)layer.append(svg("line",{x1:mouth[0],y1:yy(mouth[0]),x2:mouth[0],y2:mouth[1],class:"hr-fold-mouth","data-end":"mouth"}));
  const outerFor=(key,x)=>{const o=drawn.get(key),p=o?.bound||[];if(!p.length)return yy(x);let best=p[0];for(const q of p)if(Math.abs(q[0]-x)<Math.abs(best[0]-x))best=q;return best[1];};
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i],m=(a[0]+b[0])/2;
    if(Math.abs(m-drive)<junctionHalf||Math.abs(m-join)<junctionR)continue;
    wall([a,b],{"data-shared-wall":m>=lmin&&m<=lmax?"true":"false"});
  }
  const feed=isLeft?"mainClosed:mainBetween":"mainBetween:mainMouth",
    ret=isLeft?"mainBetween:mainMouth":"mainClosed:mainBetween";
  const driver=svg("g",{"data-component":"driver","data-driver-junction":feed,"data-driver-loop":"loopClosed:loopMiddle",
    "data-driver-neck":n===3?"main":n===4?"loop":"none","data-illustrative":"true"});
  // First face in the PH solver is main-facing in PH1/3 and loop-facing
  // in PH2/4. A cone is drawn facing that load, not an arbitrary direction.
  drawDriverProfile(driver,(u,v)=>[drive+v*r,mountY+(isLeft?-1:1)*u*depth],svg);
  // Main mouth and closed ends, and a true return opening (no partition
  // across it and no fictitious second duct).
  layer.append(svg("line",{x1:join-junctionR,y1:deck,x2:join+junctionR,y2:deck,class:"hr-fold-mouth","data-return-opening":ret,
    "data-return-from":n<3?"loopExit":"loopMiddle"}));
  // Local section labels preserve actual input group identities and section
  // counts; mark fractional stations within the illustrative runs. Numeric
  // lengths are recorded separately in the model readouts, not implied by
  // this topological geometry.
  const group=(key,x1,x2,base,other,title)=>{
    const parts=groups.find(g=>g.id===key)?.parts||[];
    const len=parts.reduce((sum,p)=>sum+textValue(p.l),0);
    const g=svg("g",{"data-path-group":key,"data-path-length-cm":len,"data-section-count":parts.length});
    g.append(svg("title",{},title+" · "+parts.length+" sections, "+len.toFixed(2)+" cm actual length; illustration not to scale"));
    let sum=0;
    const scope=pathScope({mode:"paraflex"},key),offset=groups.find(g=>g.id===key)?.stationOffset??1;
    const fractions=[0,...parts.map(p=>{sum+=textValue(p.l);return len?sum/len:0;})];
    for(const [i,f] of fractions.entries()){
      const x=x1+(x2-x1)*f,a=base(x),b=other(x),station=offset+i,label=stationControlLabel(scope,station);
      const mark=svg("g",{"data-section-boundary":i,"aria-label":key+" S"+station+" cross-section"});
      mark.append(svg("title",{},title+" · S"+station+" cross-section"));
      if(i>0&&i<parts.length)mark.append(svg("line",{x1:x,y1:a+Math.sign(b-a)*4,x2:x,y2:b-Math.sign(b-a)*4,class:"hr-fold-station"}));
      g.append(mark);
      const outer=key.startsWith("main")?{x,y:b}:{x,y:a},inner=key.startsWith("main")?{x,y:a}:{x,y:b};
      annotations.push({id:key+":"+station,label,title:title+" · S"+station,outer,inner,font:10,priority:i===0||i===parts.length?3:1});
    }
    layer.append(g);
  };
  for(const [key,start,end,sign] of spans){
    const outer=x=>outerFor(key,x);
    group(key,start,end,sign>0?x=>innerY(sign,x):outer,sign>0?outer:x=>innerY(sign,x),key);
  }
  if(n<3){
    // H6 and H7 already rendered as responsive spans above.
  }else{

    const parts=groups.find(g=>g.id==="loopExit")?.parts||[];
    const len=parts.reduce((sum,p)=>sum+textValue(p.l),0),g=svg("g",{"data-path-group":"loopExit","data-path-length-cm":len,"data-section-count":parts.length});
    g.append(svg("title",{},"H7 · driver-to-"+(n===3?"main":"loop")+" neck · actual "+len.toFixed(2)+" cm"));
    const neckSamples=pathSamples(parts,radius);
    for(const sample of neckSamples){
      const a=[],b=[];
      for(const p of sample.points){const y=n===3?mountY+(deck-mountY)*p.f:deck+(mountY-deck)*p.f,half=projectionDepth(p.a,{min:r*.65,span:r*1.35,reference:700});a.push([drive-half,y]);b.push([drive+half,y]);}
      poly([...a,...b.slice().reverse()],"neck",{"data-path-group-region":"loopExit","data-horn-segment":sample.i+1});wall(a);wall(b);
    }
    let sum=0;const fractions=[0,...parts.map(p=>{sum+=textValue(p.l);return len?sum/len:0;})];
    const offset=groups.find(g=>g.id==="loopExit")?.stationOffset??1;
    for(const [i,f] of fractions.entries()){
      // H7's native direction is driver→main (PH3), loop→driver (PH4).
      const y=n===3?mountY+(deck-mountY)*f:deck+(mountY-deck)*f,station=offset+i,area=i?parts[i-1].b:parts[0]?.a,half=projectionDepth(area,{min:r*.65,span:r*1.35,reference:700});
      if(i>0&&i<parts.length)g.append(svg("line",{x1:drive-half,y1:y,x2:drive+half,y2:y,class:"hr-fold-station","data-section-boundary":i}));
      annotations.push({id:"loopExit:"+station,label:stationControlLabel("H7",station),title:"H7 · S"+station,outer:{x:drive+(isLeft?-half:half),y},inner:{x:drive+(isLeft?half:-half),y},font:10,priority:4});
    }
    layer.append(g);
  }
  layer.append(driver);
  const motorY=mountY+(isLeft?-depth:depth);
  const topY=Math.min(0,...extent.map(p=>p[1]-16)),bottomY=Math.max(290,...extent.map(p=>p[1]+20));
  annotateStations(layer,annotations,svg,{width:500,maxY:bottomY-12,avoid:[{l:drive-r-3,r:drive+r+3,t:Math.min(mountY,motorY)-3,b:Math.max(mountY,motorY)+3}]});
  model.replaceChildren(svg("title",{},id.toUpperCase()+" Paraflex · connected illustrative cutaway"),layer);
  model.setAttribute("viewBox",`0 ${topY} 500 ${bottomY-topY}`);model.setAttribute("data-illustrative","true");
  model.setAttribute("aria-label",id.toUpperCase()+" Paraflex connected illustration; not to scale. Actual driver, loop return, and main mouth.");
  return true;
}
