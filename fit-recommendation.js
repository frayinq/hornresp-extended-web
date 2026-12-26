const {directIntent,inspectCabinet}=await import(new URL("./cabinet-contract.js"+new URL(import.meta.url).search,import.meta.url));
const {directSizeLayout}=await import(new URL("./direct-size-model.js"+new URL(import.meta.url).search,import.meta.url));
const {proposeAutoDepth}=await import(new URL("./auto-depth.js"+new URL(import.meta.url).search,import.meta.url));
const {chamberVolumeResize,chamberRatioEdit,nativeChamberSize,chamberDimensionKey}=await import(new URL("./chamber-aspect-ratio.js"+new URL(import.meta.url).search,import.meta.url));
const {enclosureInputSpec,enclosureValueProblem,enclosureParamVisible}=await import(new URL("./enclosure-validation.js"+new URL(import.meta.url).search,import.meta.url));
const localRatio=(mode,state,key)=>mode!=="auto"&&(state.chamberDepthModes?.[key]?state.chamberDepthModes[key]==="ratio":mode==="ratio");
const positive=x=>Number.isFinite(x)&&x>0;
const diameter=a=>2*Math.sqrt(a/Math.PI);
const round=x=>Number(x.toPrecision(5));
const keysFor=part=>part.id==="rearchamber"?["Vrc","Lrc"]:part.id==="rearport"?["Ap","Lpt"]:
 /^chamber\d+$/.test(part.id)?["Vc"+part.id.slice(7),"Lc"+part.id.slice(7)]:/^port\d+$/.test(part.id)?["Ap"+part.id.slice(4),"Lp"+part.id.slice(4)]:[];
function param(template,state,key){const p=template.params?.find(p=>p.key===key);return p&&enclosureParamVisible(template,state,p)?enclosureInputSpec(template,state,p):null;}
function validPatch(template,state,values){
 const merged={...state,values:{...state.values,...values}};
 return Object.entries(values).every(([k,v])=>{
   const p=param(template,merged,k);
   return p&&positive(v)&&(p.min==null||v>=p.min)&&(p.max==null||v<=p.max)&&!enclosureValueProblem(template,merged,p,v);
 });
}
// These estimates only order probes; they are not fit criteria. A full gross-aware
// layout must verify every suggestion, including all other ports and the driver.
function portOutlier(part,input,diagnostic){
 const chambers=input.parts.filter(p=>p.kind==='chamber'&&positive(p.volume)&&positive(p.depth));
 const explicit=chambers.filter(p=>[diagnostic?.from,diagnostic?.to].includes(p.id));
 const hosts=explicit.length?explicit:chambers;
 if(!hosts.length||diagnostic?.external&&diagnostic?.fits)return null;
 const volume=hosts.reduce((n,p)=>n+p.volume*1000,0);
 const span=Math.max(...hosts.map(p=>Math.max(p.depth,diameter(p.volume*1000/p.depth))));
 const length=Math.max(part.diam,Math.min(volume/part.area,span*2.5));
 const minSpan=Math.max(...hosts.map(p=>Math.min(p.depth,diameter(p.volume*1000/p.depth))));
 const area=Math.PI*(minSpan/Math.max(1,input.routing?.mouthClearance??1.5)/2)**2;
 const l=part.depth/length,a=part.area/area;
 if(l>2.2&&l>=a)return {kind:'length',estimate:length,ratio:l};
 if(a>2.2)return {kind:'area',estimate:area,ratio:a};
 return null;
}
export function fitCandidates({state,template,input,mode,reason,details=[],portDiagnostics=[]}){
 const v=state.values, list=[], parts=input.parts||[];
 const detail=details.join(" ");
 const driverRear=/C2 driver rear|rear clearance/i.test(reason||"")||/C2.s available depth/i.test(detail),driverFront=/C1 driver front|front clearance/i.test(reason||"");
 const mentionedPort=String(reason).match(/\bP([1-9])\b/i)?.[1];
 const targetChamber=driverRear?"chamber2":driverFront?"chamber1":null;
 const outliers=new Map();
 for(const part of parts.filter(p=>p.kind==='port')){
   const d=portDiagnostics.find(d=>d.id===part.id);
   if(d?.fits===true)continue;
   const outlier=portOutlier(part,input,d);
   if(outlier)outliers.set(part.id,outlier);
 }
 const strong=outliers.size>0;
 const add=(key,to,kind,label,patch,priority=0,from=v[key],probe=0)=>{
   if(!positive(from)||!positive(to)||Math.abs(to-from)<1e-10||!validPatch(template,state,patch))return;
   const score=Math.abs(to/from-1);
   if(score>1.01)return;
   list.push({key,kind,label,from,to,values:patch,score,priority,probe});
 };
 const steps=[.08,.16,.28,.4,.6,.85,1];
 const available=Number(detail.match(/Largest C2 depth[^:]*:\s*([\d.]+)/i)?.[1]),needed=Number(detail.match(/needs\s*([\d.]+)\s*cm/i)?.[1]);
 const estimate=positive(available)&&positive(needed)?needed/available:0;
 for(const part of parts){
  const [q,k]=keysFor(part);if(!q||!param(template,state,q))continue;
  const isChamber=part.kind==="chamber",human=part.id==="rearchamber"?"Rear chamber":part.id==="rearport"?"Rear port":part.id.replace("chamber","C").replace("port","P");
  if(isChamber){
   if(targetChamber&&part.id!==targetChamber&&!strong)continue;
   const factors=targetChamber&&estimate>1?[Math.max(.05,estimate-1),Math.max(.08,estimate*1.08-1),Math.max(.16,estimate*1.18-1),.6,.85]:steps;
   for(const f of factors){
    const to=round(v[q]*(1+f));let patch={[q]:to};
    if(localRatio(mode,state,k)){const dim=chamberDimensionKey(q),res=chamberVolumeResize(q,v,to,param(template,state,dim)||{});if(res.error)continue;patch=res.values;}
    add(q,to,"volume",human+" volume",patch,targetChamber?0:1);
   }
   if(mode!=="auto"&&(!input.autoLayout||localRatio(mode,state,k))&&param(template,state,k)){
    const g=nativeChamberSize(k,v);
    const depthTarget=targetChamber&&part.id===targetChamber?Math.max(input.driverDimensions?.depth??diameter(input.driverArea)*1.2*.45,0)+(input.driverDimensions?.diameter??diameter(input.driverArea)*1.2)/2:0;
    const depthSteps=depthTarget>v[k]?[...steps,Math.min(1.01,depthTarget*1.015/v[k]-1)]:steps;
    for(const f of depthSteps){
      if(localRatio(mode,state,k)&&g){const to=round(g.ratio*(1+f));const r=chamberRatioEdit(k,v,to,param(template,state,k));if(!r.error)add(k,to,"ratio",human+" aspect ratio",{[k]:r.value},0,g.ratio);}
      else {const to=round(v[k]*(1+f));add(k,to,"length",human+" depth",{[k]:to},0);}
    }
   }
  }else if(!targetChamber||strong){
   const outlier=outliers.get(part.id);
   if(outlier){
     const key=outlier.kind==="length"?k:q;
     // Probe an estimated feasible gross-envelope scale before spending the
     // budget on many small changes that cannot address a huge outlier.
     for(const [i,f] of [1,.55,.25,.1].entries()){
       const to=round(Math.min(v[key]*.7,outlier.estimate*f));
       add(key,to,outlier.kind,human+" "+outlier.kind,{[key]:to},-outlier.ratio,v[key],-10+i);
     }
   }
   if(mentionedPort&&part.id!=="port"+mentionedPort&&!outlier)continue;
   for(const f of steps){const to=round(v[q]*(1-f));add(q,to,"area",human+" area",{[q]:to},0);if(param(template,state,k)){const length=round(v[k]*(1-f));add(k,length,"length",human+" length",{[k]:length},0);}}
  }
 }
 // Closest among tested candidates, with diagnostic preference only for equal changes.
 const unique=new Map();for(const c of list){const key=JSON.stringify(c.values);if(!unique.has(key))unique.set(key,c);}
 return [...unique.values()].sort((a,b)=>a.probe-b.probe||(a.probe<0?a.priority-b.priority:a.score-b.score)||a.priority-b.priority);
}
function physicalFit(l){return !!l&&!l.offsetProjection&&!l.notes?.length&&l.mounts.every(m=>m.apertureFits&&m.depthFits&&m.routeFits)&&l.grossVolumeAccounted!==false;}
export function verifyFitCandidate(job,candidate){
 const values={...job.state.values,...candidate.values},state={...job.state,values};
 if(!validPatch(job.template,job.state,candidate.values))return null;
 if(job.mode==="auto"){
  const fit=proposeAutoDepth(state,job.template,null,job.input.routing);
  return fit&&physicalFit(fit.layout)&&!inspectCabinet(directIntent(job.template.id,state),fit.layout).length?{...candidate,verifiedDepths:fit.depths}:null;
 }
 const parts=job.input.parts.map(p=>{
   const [q,k]=keysFor(p);if(!q)return p;
   const quantity=values[q]??(p.kind==="chamber"?p.volume:p.area),depth=values[k]??p.depth;
   return p.kind==="chamber"?{...p,volume:quantity,depth,diam:diameter(quantity*1000/depth)}:{...p,area:quantity,depth,diam:diameter(quantity)};
 });
 const offsets=(job.input.acousticOffsets||[]).map(o=>({...o,depth:values["Lc"+o.key.slice(2)]??o.depth,offset:values[o.key]??o.offset}));
 const l=directSizeLayout({...job.input,parts,acousticOffsets:offsets,previousLayout:null});
 return physicalFit(l)&&!inspectCabinet(directIntent(job.template.id,state,job.input.previewDepthLocks),l).length?candidate:null;
}
// Compare homogeneous chamber-volume increases in litres, but compare
// unlike controls by normalized change. Group first so the ordering is
// deterministic and does not compare square centimetres against litres.
const volumeIncrease=c=>c.kind==='volume'&&c.to>c.from;
const fraction=c=>Math.abs(c.to/c.from-1);
const increase=c=>c.to-c.from;
const byFraction=(a,b)=>fraction(a)-fraction(b)||a.priority-b.priority;
export function chooseVerifiedRecommendation(results){
 const volume=results.filter(volumeIncrease).sort((a,b)=>increase(a)-increase(b)||byFraction(a,b))[0];
 const other=results.filter(c=>!volumeIncrease(c)).sort(byFraction)[0];
 return [volume,other].filter(Boolean).sort(byFraction)[0]??null;
}
function canImprove(candidate,results){
 if(!results.length)return true;
 if(candidate.probe<0)return true;
 const best=chooseVerifiedRecommendation(results);
 const sameVolume=results.filter(volumeIncrease).sort((a,b)=>increase(a)-increase(b))[0];
 if(volumeIncrease(candidate)&&sameVolume&&increase(candidate)<increase(sameVolume))return true;
 return fraction(candidate)<fraction(best);
}
export function findFitRecommendation(job,{maxAttempts=16,budgetMs=9500,now=()=>performance.now(),verify=verifyFitCandidate}={}){
 const t=now();let attempted=0;const failed=[],verified=[];
 for(const candidate of fitCandidates(job)){
   if(attempted>=maxAttempts||now()-t>budgetMs)break;
   if(!canImprove(candidate,verified))continue;
   attempted++;
   const result=verify(job,candidate);if(result){
     // Refine the verified boundary with a smaller failed adjustment. Keep the
     // remaining budget for better alternatives, especially other volumes.
     let best=result;
     let lo=failed.filter(x=>x.key===result.key&&x.kind===result.kind&&x.score<result.score).sort((a,b)=>b.score-a.score)[0]??(result.probe<0?{...result,to:result.from,score:0}:null);
     for(let i=0;lo&&i<(result.probe<0?4:2)&&attempted<maxAttempts&&now()-t<budgetMs;i++){
       const to=round((lo.to+best.to)/2);
       const values={...best.values,[best.key]:to};
       if(best.kind==="ratio"){const edit=chamberRatioEdit(best.key,job.state.values,to,param(job.template,job.state,best.key)||{});if(edit.error)break;values[best.key]=edit.value;}
       else if(best.kind==="volume"&&localRatio(job.mode,job.state,chamberDimensionKey(best.key))){const resize=chamberVolumeResize(best.key,job.state.values,to,param(job.template,job.state,chamberDimensionKey(best.key))||{});if(resize.error)break;Object.assign(values,resize.values);}
       const mid={...best,to,values,score:Math.abs(to/best.from-1)};
       attempted++;const check=verify(job,mid);if(check)best=check;else lo=mid;
     }
     verified.push(best);
     // A verified correction of an obvious dimensional outlier is actionable;
     // don't spend the short worker budget proposing unrelated changes.
     if(result.probe<0)return {recommendation:best,attempted};
   }else failed.push(candidate);
 }
 return {recommendation:chooseVerifiedRecommendation(verified),attempted};
}
