const {annotateStations}=await import(new URL("./station-annotations.js"+new URL(import.meta.url).search,import.meta.url));
// Topology-connected schematic fallback for a single direct tapped driver.
// It deliberately uses unscaled, drawable proportions; the fitted geometry
// solver remains the only source of a dimensioned physical assembly.
const {drawDriverProfile}=await import(new URL("./schematic-driver-art.js"+new URL(import.meta.url).search,import.meta.url));
const {sampleArea,projectionDepth,projectionSpan}=await import(new URL("./responsive-horn-profile.js"+new URL(import.meta.url).search,import.meta.url));
export function drawTappedCutaway(model,parts,taps,svg,{radius,driverDiameter=25,driverDepth=15,components=[]}={}){
  if(!Array.isArray(taps)||taps.length!==2||parts.length<3||taps.some(t=>!Number.isInteger(t)||t<2||t>parts.length)||taps[0]===taps[1])return false;
  const [early,late]=[...taps].sort((a,b)=>a-b);
  const lengths=[0];for(const p of parts)lengths.push(lengths.at(-1)+Math.max(0,Number(p.l)||0));
  const start=lengths[early-1],end=lengths[late-1],total=lengths.at(-1);
  if(!(start>0&&end>start&&total>end))return false;
  radius=radius||((p,t)=>Math.sqrt((p.a*(1-t)+p.b*t)/Math.PI));
  const width=projectionSpan(total,{min:245,max:465,reference:75}),left=(500-width)/2;
  const frontParts=components.filter(c=>c.id==='frontchamber'||c.id==='port1'),rearParts=components.filter(c=>c.id==='rearchamber'||c.id==='rearport');
  const componentLength=c=>projectionSpan(c.depth,{min:10,max:50,reference:15});
  const topGap=frontParts.reduce((sum,c)=>sum+componentLength(c),0),bottomGap=rearParts.reduce((sum,c)=>sum+componentLength(c),0),deck=135+topGap;
  const topRail=deck-topGap,bottomRail=deck+bottomGap;
  const r=Math.max(14,Math.min(48,driverDiameter*1.1)),depth=Math.max(18,Math.min(55,driverDepth*2.05));
  const turnWidth=projectionDepth(sampleArea(parts,radius,(start+end)/2/total),{min:22,span:65,reference:700});
  const right=left+width,tip=right-turnWidth;
  // The extra drawing room here is intentional, not a claim that a specific
  // entered path can turn around the rim or clear its motor.
  const cx=left+Math.min(.77,Math.max(.26,start/(start+total-end)))*(tip-left);
  const bendFraction= Math.min(.27,Math.max(.09,turnWidth/(turnWidth+2*(tip-cx))));
  const turnStart=(1-bendFraction)/2,turnEnd=1-turnStart;
  const topDistance=x=>x<=cx?start*(x-left)/(cx-left):start+(end-start)*turnStart*(x-cx)/(tip-cx);
  const bottomDistance=x=>x<=cx?end+(total-end)*(cx-x)/(cx-left):end-(end-start)*turnStart*(x-cx)/(tip-cx);
  const opening=s=>projectionDepth(sampleArea(parts,radius,s/total),{min:23,span:120,reference:700});
  const roof=x=>topRail-opening(topDistance(x)),floor=x=>bottomRail+opening(bottomDistance(x));
  const componentLabels=[];
  const region=svg("g",{"data-tapped-cutaway":"true","data-illustrative":"true"});
  const line=(x1,y1,x2,y2,cls="hr-fold-wall",attrs={})=>region.append(svg("line",{x1,y1,x2,y2,class:cls,...attrs}));
  const pt=(x,y)=>x+","+y;
  const label=(x,y,s,attrs={})=>region.append(svg("text",{x,y,class:"hr-schematic-station","text-anchor":"middle",...attrs},s));
  const loc=s=>{
    if(s<=start)return left+(cx-left)*s/start;
    if(s>=end)return cx-(cx-left)*(s-end)/(total-end);
    const f=(s-start)/(end-start);return f<=turnStart?cx+(tip-cx)*f/turnStart:f>=turnEnd?tip-(tip-cx)*(f-turnEnd)/turnStart:tip;
  };
  const xs=[...new Set([...Array.from({length:41},(_,i)=>left+(tip-left)*i/40),...lengths.map(loc),cx])].sort((a,b)=>a-b);
  const upper=xs.map(x=>[x,roof(x)]),lower=xs.map(x=>[x,floor(x)]);
  upper.push([right,roof(tip)]);lower.push([right,floor(tip)]);
  const passage=ps=>region.append(svg("polygon",{points:ps.map(p=>pt(...p)).join(" "),class:"hr-schematic-horn hr-fold-passage","data-projected-passage":"true"}));
  if(!components.length)passage([...upper,...lower.slice().reverse()]);
  else{passage([...upper,[right,topRail],[left,topRail]]);passage([...lower,[right,bottomRail],[left,bottomRail]]);passage([[tip,topRail],[right,topRail],[right,bottomRail],[tip,bottomRail]]);}
  for(const points of [upper,lower])region.append(svg('polyline',{points:points.map(p=>pt(...p)).join(' '),class:'hr-fold-wall',fill:'none'}));
  line(right,roof(tip),right,floor(tip));
  line(left,roof(left),left,topRail,"hr-fold-closed",{"data-end":"closed"});
  if(!components.length){
    line(left,deck,cx-r,deck,"hr-fold-shared-baffle",{"data-illustrative-shared-wall":"true"});
    line(cx+r,deck,tip,deck,"hr-fold-shared-baffle",{"data-illustrative-shared-wall":"true"});
  }else{
    // Clear gap between the two horn runs accommodates real chamber/adapter
    // sequences at the selected tap. This is a connected projected section,
    // not an invented measured shared-wall fit or an extra acoustic path.
    const topEnd=frontParts.at(-1),bottomEnd=rearParts.at(-1);
    const half=c=>c?projectionDepth(c.area??Math.PI*c.diam*c.diam/4,{min:9,span:30,reference:700}):r;
    const topHalf=half(topEnd),bottomHalf=half(bottomEnd);
    line(left,topRail,cx-topHalf,topRail);line(cx+topHalf,topRail,tip,topRail);line(left,bottomRail,cx-bottomHalf,bottomRail);line(cx+bottomHalf,bottomRail,tip,bottomRail);line(tip,topRail,tip,bottomRail);
    const chain=(items,sign)=>{let y=deck,current=r;for(const c of items){const end=y+sign*componentLength(c),h=half(c),points=[[cx-current,y],[cx-h,end],[cx+h,end],[cx+current,y]];region.append(svg('polygon',{points:points.map(p=>pt(...p)).join(' '),class:c.kind==='port'?'hr-schematic-port':'hr-schematic-chamber','data-acoustic-component':c.id,'data-model-depth-cm':c.depth,'data-model-area-cm2':c.area??Math.PI*c.diam*c.diam/4,'data-model-volume-l':c.volume??0}));line(cx-current,y,cx-h,end);line(cx+current,y,cx+h,end);componentLabels.push({id:"component:"+c.id,component:c.id,label:c.id==="frontchamber"?"C1":c.id==="rearchamber"?"C2":c.id==="port1"?"P1":"P2",outer:{x:cx-(current+h)/2,y:(y+end)/2},inner:{x:cx+(current+h)/2,y:(y+end)/2},font:10,priority:1});y=end;current=h;}};
    chain(frontParts,-1);chain(rearParts,1);
  }
  line(left,bottomRail,left,floor(left),"hr-fold-mouth",{"data-end":"mouth"});
  // Both tap stations share one true illustrative baffle aperture. Their
  // acoustic identities are exact; this is not a measured station placement.
  const rearBelow=taps[1]===late;
  const driver=svg("g",{"data-horn-driver":"1","data-tap-front":taps[0],"data-tap-rear":taps[1],"data-unassembled":"true","data-illustrative-mount":"true"});
  drawDriverProfile(driver,(u,v)=>[cx+v*r,deck+(rearBelow?1:-1)*u*depth],svg);
  region.append(driver);
  const pos=s=>{
    if(s<=start)return {x:left+(cx-left)*s/start,side:"top"};
    if(s>=end)return {x:cx-(cx-left)*(s-end)/(total-end),side:"bottom"};
    const t=(s-start)/(end-start);
    if(t<turnStart)return {x:cx+(tip-cx)*t/turnStart,side:"top"};
    if(t>turnEnd)return {x:tip-(tip-cx)*(t-turnEnd)/turnStart,side:"bottom"};
    return {x:tip,side:"turn",y:roof(tip)+(floor(tip)-roof(tip))*(t-turnStart)/bendFraction};
  };
  const annotations=[];
  lengths.forEach((s,i)=>{
    const station=i+1,p=pos(s),attr={"data-station":station,"data-distance-cm":s};
    const g=svg("g",{"data-illustrative-station":station,"data-actual-distance-cm":s});
    g.append(svg("title",{},"S"+station+" · "+s.toFixed(2)+" cm from closed end (drawing not to scale)"));
    const upper=p.side==='top',turn=p.side==='turn';
    const outer=turn?{x:right,y:p.y}:{x:p.x,y:upper?roof(p.x):floor(p.x)};
    const inner=turn?{x:tip,y:p.y}:{x:p.x,y:upper?topRail:bottomRail};
    const isTap=station===early||station===late,endpoint=station===1||station===lengths.length;
    // A selected tap station has its outer-wall tick, not a dashed line
    // through the cone and motor. All other boundaries keep a subtle line.
    if(!isTap&&!endpoint){
      const gap=Math.abs(p.x-cx);
      if(turn||gap>r+5)g.append(svg('line',{x1:outer.x+(inner.x-outer.x)*.05,y1:outer.y+(inner.y-outer.y)*.05,x2:inner.x+(outer.x-inner.x)*.05,y2:inner.y+(outer.y-inner.y)*.05,class:'hr-fold-station',...attr}));
    }
    if(parts.length<=12||isTap||endpoint||i%Math.ceil(parts.length/12)===0)annotations.push({id:station,label:'S'+station,outer,inner,priority:isTap?3:endpoint?2:1,
      ...(isTap?{extra:{'data-driver-station':station,'data-tap-face':station===taps[0]?'front':'rear'}}:{})});
    region.append(g);
  });
  annotateStations(region,[...annotations,...componentLabels],svg,{width:500,maxY:285+topGap+bottomGap,avoid:[{l:cx-r-2,r:cx+r+2,t:deck+(rearBelow?-2:-depth-2),b:deck+(rearBelow?depth+2:2)}]});
  model.replaceChildren(svg("title",{},"Tapped horn · connected illustrative cutaway, S"+taps[0]+" front and S"+taps[1]+" rear; no verified cabinet fit"),region);
  model.setAttribute("aria-label","Tapped horn: front S"+taps[0]+", rear S"+taps[1]+". Connected illustrative cutaway, not to scale; no verified physical fit.");
  model.setAttribute("viewBox",`0 0 500 ${300+topGap+bottomGap}`);
  model.setAttribute("data-illustrative","true");
  return true;
}
