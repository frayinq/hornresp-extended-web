// Explicit opt-in local diagnostics. No records, settings, identifiers or values logged.
export const enabled=typeof window!=="undefined"&&new URLSearchParams(location.search).get("perf")==="1";
const spans=new Map();
export function time(name,fn){
 if(!enabled)return fn();
 const t=performance.now();
 try{return fn();}finally{
   const ms=performance.now()-t,a=spans.get(name)||{n:0,total:0,max:0};a.n++;a.total+=ms;a.max=Math.max(a.max,ms);spans.set(name,a);
   if(ms>=100)console.info("[Hornresp perf]",name,Math.round(ms)+" ms");
 }
}
if(enabled){
 let gaps=[],last=performance.now(),long=[];
 function frame(t){gaps.push(t-last);last=t;requestAnimationFrame(frame);}
 requestAnimationFrame(frame);
 try{new PerformanceObserver(list=>{for(const e of list.getEntries())long.push(Math.round(e.duration));}).observe({entryTypes:["longtask"]});}catch{}
 setInterval(()=>{
   const ms=gaps.reduce((a,b)=>a+b,0),max=Math.max(0,...gaps),stats=Object.fromEntries([...spans].map(([name,a])=>[name,{n:a.n,total:Math.round(a.total),max:Math.round(a.max)}]));
   console.info("[Hornresp perf] frame summary",JSON.stringify({fps:Math.round(1000*gaps.length/Math.max(1,ms)),maxGap:Math.round(max),longTasks:long,spans:stats}));
   gaps=[];long=[];spans.clear();
 },3000);
}
