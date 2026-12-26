import test from 'node:test';import assert from 'node:assert/strict';
import {fitCandidates,findFitRecommendation,verifyFitCandidate,chooseVerifiedRecommendation} from '../fit-recommendation.js';
import {fitFingerprint} from '../fit-recommendation-client.js';
const diameter=a=>2*Math.sqrt(a/Math.PI),c=(id,v,l)=>({id,label:id,kind:'chamber',volume:v,depth:l,diam:diameter(v*1000/l)}),p=(id,a,l)=>({id,label:id,kind:'port',area:a,depth:l,diam:diameter(a)});
const params=v=>Object.keys(v).map(key=>({key,min:0,max:15000,tip:''}));
const values={Vc1:125,Vc2:50,Lc1:45,Lc2:18,Ap1:250,Ap2:300,Lp1:38.4,Lp2:44.7,Sd:731.1,Xmax:30,Lo1:0,Lo2:0};
const state={id:'bp6s',sections:{},values},template={id:'bp6s',family:'direct',mode:'stock-box',params:params(values)},input={id:'bp6s',parts:[c('chamber1',125,45),c('chamber2',50,18),p('port1',250,38.4),p('port2',300,44.7)],driverArea:731.1,driverExcursionCm:3,routing:{mouthClearance:1.5,bendRun:1}};
test('Auto-depth diagnostic suggests only verified C2 volume, keeps native record untouched',()=>{
 const job={state,template,input,mode:'auto',reason:'C2 driver rear clearance',details:['Largest C2 depth among tested shared sections: 30.62 cm; driver motor plus rear clearance needs 34.78 cm.']},before=JSON.stringify(job);
 const candidates=fitCandidates(job);assert.ok(candidates.length);assert.ok(candidates.every(c=>Object.keys(c.values).join()==='Vc2'));
 const result=findFitRecommendation(job,{budgetMs:30000});assert.ok(result.recommendation);assert.equal(result.recommendation.key,'Vc2');assert.ok(result.recommendation.to>50);assert.ok(result.recommendation.verifiedDepths.Lc2>=34.78);assert.equal(JSON.stringify(job),before);
});
test('port-limited box has nearby independently verified adjustment',()=>{
 const record={id:'bass-reflex',values:{Vrc:40,Lrc:35,Ap:600,Lpt:35,Sd:220},hornrespDriver:{dimensionsCm:{diameter:21,depth:10}}},model={id:record.id,family:'direct',mode:'stock-box',params:params(record.values)},inp={id:record.id,parts:[c('rearchamber',40,35),p('rearport',600,35)],driverArea:220,driverDimensions:record.hornrespDriver.dimensionsCm,routing:{mouthClearance:1.5,bendRun:1}};
 const job={state:record,template:model,input:inp,mode:'manual',reason:'port mouth clearance',details:[]},before=JSON.stringify(job);
 const result=findFitRecommendation(job,{budgetMs:30000});assert.ok(result.recommendation);assert.equal(result.recommendation.key,'Ap');assert.ok(result.recommendation.to<600&&result.recommendation.to>0);assert.ok(verifyFitCandidate(job,result.recommendation));assert.equal(JSON.stringify(job),before);
});
test('ratio mode applies linked volume/depth as one user setting, and invalid patch is not suggested',()=>{
 const job={state,template,input,mode:'ratio',reason:'C2 driver rear clearance',details:[]};
 const candidates=fitCandidates(job),r=candidates.find(c=>c.key==='Vc2');assert.ok(r.values.Lc2>18);assert.ok(Math.abs((r.values.Lc2/18)**3-r.to/50)<1e-9);
 assert.equal(verifyFitCandidate(job,{values:{Lc2:-1}}),null);
});
test('bounded search never returns unverified changes, signature invalidates native values and policy',()=>{
 const job={state,template,input,mode:'manual',reason:'port mouth clearance',details:[]};
 let count=0;const result=findFitRecommendation(job,{maxAttempts:3,verify:()=>{count++;return null;}});assert.equal(count,3);assert.equal(result.recommendation,null);
 const opts={routing:input.routing,autoLayout:false,compactCabinet:false},key=fitFingerprint(state,'manual',opts);
 assert.notEqual(key,fitFingerprint({...state,values:{...values,Vc1:126}},'manual',opts));
 assert.notEqual(key,fitFingerprint(state,'ratio',opts));
 assert.notEqual(key,fitFingerprint(state,'manual',{...opts,routing:{...opts.routing,mouthClearance:.75}}));
});
test('explicit recommendation is one history boundary even after recent edits to same field',async()=>{
 const {createDesktopFileActions}=await import('../desktop-file-actions.js');let record={id:'bp6s',sections:{},values:{Vc2:50,Lc2:18}};const history=createDesktopFileActions({getState:()=>record,loadState:s=>{record=s;history.noteState(s);},storage:{getItem:()=>null,setItem(){}}});
 history.resetHistory(record);record={...record,values:{Vc2:51,Lc2:18}};history.noteState(record);
 record={...record,values:{Vc2:74,Lc2:18}};history.noteState(record,{forceBoundary:true});await history.handle('undo');assert.equal(record.values.Vc2,51);
 await history.handle('redo');assert.equal(record.values.Vc2,74);
});

test('extreme internal BP6S port prioritizes its length and returns fully verified fit',()=>{
 const v={...values,Vc2:73.508,Lc1:66.844012060028,Lc2:35.500105761928,Lp2:1000};
 const job={state:{...state,values:v},template,input:{...input,parts:[c('chamber1',v.Vc1,v.Lc1),c('chamber2',v.Vc2,v.Lc2),p('port1',v.Ap1,v.Lp1),p('port2',v.Ap2,v.Lp2)]},mode:'auto',reason:'driver and port separation',portDiagnostics:[{id:'port1',from:'chamber1',to:'air',external:true,fits:true},{id:'port2',from:'chamber2',to:'chamber1',fits:false}],details:[]};
 assert.equal(fitCandidates(job)[0].key,'Lp2'); const before=JSON.stringify(job),r=findFitRecommendation(job,{budgetMs:15000});
 assert.ok(r.recommendation,JSON.stringify(r)); assert.equal(r.recommendation.key,'Lp2');assert.ok(r.recommendation.to<1000);assert.ok(verifyFitCandidate(job,r.recommendation));assert.equal(JSON.stringify(job),before);
});
test('extreme bass-reflex port identifies length without exhausting nearby candidates',()=>{
 const v={Vrc:60,Lrc:40,Ap:50,Lpt:1200,Sd:100},record={id:'bass-reflex',values:v,hornrespDriver:{dimensionsCm:{diameter:13,depth:5}}},model={id:record.id,family:'direct',mode:'stock-box',params:params(v)},inp={id:record.id,parts:[c('rearchamber',60,40),p('rearport',50,1200)],driverArea:100,driverDimensions:record.hornrespDriver.dimensionsCm,routing:{mouthClearance:1.5,bendRun:1}};
 const job={state:record,template:model,input:inp,mode:'manual',reason:'duct or component clearance',portDiagnostics:[{id:'rearport',from:'rearchamber',to:'air',fits:false}],details:[]};
 assert.equal(fitCandidates(job)[0].key,'Lpt');let r=findFitRecommendation(job,{budgetMs:15000}); assert.ok(r.recommendation,JSON.stringify(r));assert.equal(r.recommendation.key,'Lpt');assert.ok(verifyFitCandidate(job,r.recommendation));
});

test('already fitting straight exterior port is not diagnosed by its long length alone',()=>{
 const v={...values,Lp1:2000};const job={state:{...state,values:v},template,input:{...input,parts:[...input.parts.filter(p=>p.id!=='port1'),p('port1',v.Ap1,v.Lp1)]},mode:'auto',reason:'C2 driver rear clearance',portDiagnostics:[{id:'port1',from:'chamber1',to:'air',external:true,fits:true}]};
 assert.ok(fitCandidates(job).length);assert.ok(fitCandidates(job).every(c=>c.key==='Vc2'));
});
test('grossly oversized port area uses a coarse geometry probe before unrelated chamber changes',()=>{
 const v={Vrc:40,Lrc:35,Ap:3000,Lpt:35,Sd:220},record={id:'bass-reflex',values:v,hornrespDriver:{dimensionsCm:{diameter:21,depth:10}}},model={id:record.id,family:'direct',mode:'stock-box',params:params(v)},inp={id:record.id,parts:[c('rearchamber',40,35),p('rearport',3000,35)],driverArea:220,driverDimensions:record.hornrespDriver.dimensionsCm,routing:{mouthClearance:1.5,bendRun:1}};
 const job={state:record,template:model,input:inp,mode:'manual',reason:'port mouth clearance',portDiagnostics:[{id:'rearport',from:'rearchamber',to:'air',fits:false}]};
 assert.equal(fitCandidates(job)[0].key,'Ap');let r=findFitRecommendation(job,{budgetMs:15000});assert.ok(r.recommendation,JSON.stringify(r));assert.equal(r.recommendation.key,'Ap');assert.ok(verifyFitCandidate(job,r.recommendation));
});

test('choose smallest verified volume increase without comparing unlike raw units',()=>{
 const a={key:'Vc1',kind:'volume',from:500,to:520,priority:0},b={key:'Vc2',kind:'volume',from:30,to:39,priority:0};
 const area={key:'Ap2',kind:'area',from:100,to:75,priority:0};
 assert.equal(chooseVerifiedRecommendation([a,b]),b);
 assert.equal(chooseVerifiedRecommendation([a,b,area]),area);
 assert.equal(chooseVerifiedRecommendation([a,b,{...area,to:50}]),b);
});
test('search checks later smaller absolute chamber alternative rather than first verified percent',()=>{
 const j={state,template,input,mode:'manual',reason:'port separation',details:[]};
 const r=findFitRecommendation(j,{maxAttempts:80,verify:(_job,c)=>c.kind==='volume'&&(c.key==='Vc1'&&c.to>=135||c.key==='Vc2'&&c.to>=58)?c:null});
 assert.equal(r.recommendation.key,'Vc2');assert.ok(r.recommendation.to<60);
});
