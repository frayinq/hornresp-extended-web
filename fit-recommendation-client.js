const jobs=new WeakMap(),cache=new Map();
const debug=typeof window!=="undefined"&&new URLSearchParams(location.search).get("perf")==="1";
export function fitFingerprint(state,mode,options){
 return JSON.stringify([state.id,state.values,state.hornrespDriver?.dimensionsCm,state.autoDepth===true,mode,options.autoLayout,options.compactCabinet,options.routing,state.chamberDepthModes,options.previewDepthLocks]);
}
export function cancelFitRecommendation(container){
 const old=jobs.get(container);if(!old)return;clearTimeout(old.timer);clearTimeout(old.timeout);old.worker?.terminate();jobs.delete(container);
}
export function requestFitRecommendation(container,key,job,receive){
 if(typeof Worker!=="function"){receive({recommendation:null,attempted:0});return;}
 const existing=jobs.get(container);
 if(existing?.key===key){existing.receive=receive;return;}
 cancelFitRecommendation(container);
 if(cache.has(key)){receive(cache.get(key));return;}
 const entry={key,receive};jobs.set(container,entry);
 const done=(result)=>{
  if(jobs.get(container)!==entry)return;
  clearTimeout(entry.timeout);entry.worker?.terminate();jobs.delete(container);
  if(cache.size>=40)cache.delete(cache.keys().next().value);cache.set(key,result);
  if(debug)console.info("[Hornresp fit advice] complete",result.recommendation?"verified":"no verified fit","attempts",result.attempted);entry.receive(result);
 };
 entry.timer=setTimeout(()=>{
   try{
     const worker=new Worker(new URL("./fit-recommendation-worker.js"+new URL(import.meta.url).search,import.meta.url),{type:"module"});
     entry.worker=worker;if(debug)console.info("[Hornresp fit advice] worker started");worker.onmessage=e=>{if(e.data?.stage){if(debug)console.info("[Hornresp fit advice]",e.data.stage);return;}if(debug&&e.data?.error)console.info("[Hornresp fit advice] worker failed",e.data.error);done(e.data);};worker.onerror=e=>{if(debug)console.info("[Hornresp fit advice] worker error",e.message);done({recommendation:null,attempted:0});};
     entry.timeout=setTimeout(()=>done({recommendation:null,attempted:0}),20000);worker.postMessage(job);
   }catch{done({recommendation:null,attempted:0});}
 },350);
}
