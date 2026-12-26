// Native Hornresp section laws that can be subdivided exactly without
// changing unrelated path boundaries. All dimensions are native metric.
const {serialAreaPairs}=await import(new URL("./horn-area-links.js"+new URL(import.meta.url).search,import.meta.url));
const names=p=>(p.profiles||[]).map(x=>Array.isArray(x)?x[0]:typeof x==="object"?x.value:x);
export const flareRangeProfiles=p=>names(p).filter(x=>["Con","Exp","Par","Cyl","Bes","Hyp"].includes(x));
const positive=n=>Number.isFinite(n)&&n>0;
const validArea=n=>positive(n)&&n>=.0001&&n<=1e7;
const almost=(a,b)=>Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
const metadata=(path,p)=>path.paramProfiles?.[p]??path.profileParams?.[p]??{};
export function flareRangeBounds(model,state,group,start,end){
 const path=model.sections?.find(p=>p.group===group),rows=state.sections?.[group]??[];
 if(!path||!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>rows.length||start>=end)return null;
 const selected=r=>r.group===group&&r.index>=start&&r.index<end;
 // Anchor editing is safe at real path ends only when no serial neighbor
 // outside the selection shares that boundary, even in stepped mode.
 const external=(index,side)=>serialAreaPairs(model,state).some(pair=>pair.some(r=>r.group===group&&r.index===index&&r.side===side)&&pair.some(r=>!selected(r)));
 return {path,rows,startArea:rows[start].a,endArea:rows[end-1].b,length:rows.slice(start,end).reduce((n,r)=>n+r.l,0),
   editStart:start===0&&!external(start,"a"),editEnd:end===rows.length&&!external(end-1,"b")};
}
function hypRate(a,b,t){
 const ratio=Math.sqrt(b/a),d=ratio*ratio-(1+t)*(1-t);
 if(d<0)return NaN;
 return Math.log((ratio+Math.sqrt(d))/(1+t));
}
export function rangeArea(profile,a,b,f,param){
 if(f===0)return a;if(f===1)return b;
 if(profile==="Con")return ((1-f)*Math.sqrt(a)+f*Math.sqrt(b))**2;
 if(profile==="Exp")return a*Math.exp(Math.log(b/a)*f);
 if(profile==="Par")return (1-f)*a+f*b;
 if(profile==="Cyl")return a;
 if(profile==="Bes"){
   if(param===0)return a;
   return a*(1+f*Math.expm1(Math.log(b/a)/param))**param;
 }
 if(profile==="Hyp"){
  const u=hypRate(a,b,param)*f;
  return a*(Math.cosh(u)+param*Math.sinh(u))**2;
 }
 return NaN;
}
export function planFlareRange(model,state,{group,start,end,profile,param,startArea,endArea,totalLength}){
 const fail=error=>({error});
 const info=flareRangeBounds(model,state,group,start,end);
 if(!info)return fail("Choose a valid start and end station.");
 const {path,rows,length,editStart,editEnd}=info;
 if(!flareRangeProfiles(path).includes(profile))return fail("That flare cannot be applied as one continuous native range.");
 const a=startArea??info.startArea,b=endArea??info.endArea;
 const targetLength=totalLength??length;
 if(totalLength!==undefined&&(start!==0||end!==rows.length))return fail("Total length is editable only for the full selected path.");
 if(!positive(targetLength)||rows.slice(start,end).some(r=>r.l*targetLength/length<.0001||r.l*targetLength/length>1e7))return fail("The requested length would exceed a segment’s native length limits.");
 if(!validArea(a)||!validArea(b)||!positive(length)||rows.slice(start,end).some(r=>!positive(r.l)))return fail("The range requires positive lengths and areas within the native limits.");
 if((!editStart&&a!==info.startArea)||(!editEnd&&b!==info.endArea))return fail("Keep the boundary areas when a station is shared with another segment or path.");
 if(profile==="Cyl"&&a!==b)return fail("Cylindrical ranges require equal endpoint areas. Set the free endpoint or adjust the station manually first.");
 if(profile==="Bes"||profile==="Hyp"){
   const meta=metadata(path,profile);param=param??meta.value??1;
   if(!Number.isFinite(param)||param<(meta.min??-10)||param>(meta.max??10))return fail("The flare parameter is outside its native range.");
   if(profile==="Bes"&&((param===0&&a!==b)||(param!==0&&a===b)||(param<0&&param>-1)))return fail("This Bessel exponent and these endpoints are not a valid native combination.");
 }
 let elapsed=0;
 const candidate=[];
 for(let i=start;i<end;i++){
   const f=elapsed/length;elapsed+=rows[i].l;
   const g=i===end-1?1:elapsed/length;
   const x=rangeArea(profile,a,b,f,param),y=rangeArea(profile,a,b,g,param);
   if(!validArea(x)||!validArea(y))return fail("The resulting cross-sectional areas exceed the native limits.");
   let value=param;
   if(profile==="Hyp"){
     const rate=hypRate(a,b,param),u=rate*f;
     if(!Number.isFinite(rate))return fail("These endpoint areas and Hypex T do not define a native profile.");
     // T is the normalized radius derivative at the local segment entrance.
     // Reusing global T at each junction would not reconstruct one horn.
     value=(Math.sinh(u)+param*Math.cosh(u))/(Math.cosh(u)+param*Math.sinh(u));
     const meta=metadata(path,profile);
     if(!Number.isFinite(value)||value<(meta.min??0)||value>(meta.max??10))return fail("A segment's derived Hypex T exceeds the native limits.");
     const localRate=hypRate(x,y,value);
     if(!almost(localRate,rate*(g-f)))return fail("The selected Hypex shape cannot be represented by independently valid native sections.");
   }
   const next={...rows[i],a:x,b:y,profile,...(totalLength!==undefined&&totalLength!==length?{l:rows[i].l*targetLength/length}:{})};delete next.param;
   if(profile==="Hyp"||profile==="Bes")next.param=value;
   candidate.push(next);
 }
 const replacement=rows.map((r,i)=>i>=start&&i<end?candidate[i-start]:r);
 return {group,rows:replacement,changed:JSON.stringify(replacement)!==JSON.stringify(rows)};
}
export function applyFlareRange(model,state,options){
 const plan=planFlareRange(model,state,options);if(plan.error||!plan.changed)return plan;
 state.sections[plan.group]=plan.rows;return plan;
}
