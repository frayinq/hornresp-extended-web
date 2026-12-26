import {wallPorts} from '../wall-port.js';
import {inspectCabinet,directIntent} from '../cabinet-contract.js';
import {orthogonal} from './avoid-adapter.mjs';
export async function study(AvoidLib,path){
 const start=performance.now();
 await AvoidLib.load(path);
 const router=orthogonal(AvoidLib.getInstance()),load=performance.now()-start;
 const policy={mouthClearance:1.5,bendRun:1},runs=[];
 for(const engine of ['analytic','wasm']){
  const times=[],routes=[];
  let failed=0;
  for(const [Vrc,Lrc] of [[60,40],[150,60]])for(let i=0;i<201;i++){
   const Lpt=Lrc*(.4+i*.005),intent=directIntent('bass-reflex',{values:{Vrc,Lrc,Lpt,Sd:350,Ap:80}});
   const t=performance.now(),candidates=wallPorts(intent,policy,{router:engine==='wasm'?router:null});
   const valid=candidates.filter(l=>!inspectCabinet(intent,l).length);
   times.push(performance.now()-t);
   failed+=candidates.length-valid.length;
   routes.push(valid[0]?.mounts[1].points??null);
  }
  times.sort((a,b)=>a-b);
  runs.push({engine,median:times[200],p95:times[381],failed,placed:routes.filter(Boolean).length,routes});
 }
 const changes=runs[0].routes.filter((p,i)=>JSON.stringify(p)!==JSON.stringify(runs[1].routes[i])).length;
 return {load,changes,bridge:blockedBridge(AvoidLib.getInstance()),results:runs.map(({routes,...r})=>r)};
}
if(typeof window==='undefined'){
 const {AvoidLib}=await import('libavoid-js');
 console.log(JSON.stringify(await study(AvoidLib)));
}

// Stress the extra topology separately from the 56 acoustic records.
import {bridgeRouter} from './avoid-adapter.mjs';
import {referencePortCandidates} from '../reference-port-placement.js';
function blockedBridge(A){
 const rooms=[{key:'a',x:0,y:0,w:40,h:40},{key:'b',x:80,y:0,w:40,h:40},{key:'c',x:40,y:-25,w:40,h:90}];
 const problem={rooms,from:rooms[0],to:rooms[1],diam:10,depth:240,
  occupiedMouths:[0,40].map(at=>({axis:'y',at,center:60,r:65}))};
 const ordinary=referencePortCandidates(problem);
 const extended=referencePortCandidates({...problem,bridge:bridgeRouter(A)});
 if(!extended.length||extended.some(({points})=>Math.abs(points.slice(1).reduce((s,p,i)=>
  s+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0)-problem.depth)>1e-6))
  throw Error('No full-length path around obstacle');
 return [ordinary.length,extended.length];
}
