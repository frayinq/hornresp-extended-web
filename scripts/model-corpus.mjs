// node scripts/model-corpus.mjs <output directory>  (run from source/)
import {mkdirSync,writeFileSync} from 'node:fs';
import {catalog} from '../solver-catalog.js';
import {newEditorRecord} from '../editor.js';
import {createProjectFile} from '../project-file.js';
const out=process.argv[2], cases=[];
mkdirSync(out,{recursive:true});
function add(name,id,values,expected,extras={}){
 const template=catalog.templates.find(t=>t.id===id),record={...newEditorRecord(template),...extras};
 for(const [k,v] of Object.entries(values)){
   if(!template.params.some(p=>p.key===k))throw Error(k);
   record.values[k]=v;
 }
 const {text}=createProjectFile({record,template,info:{name,comments:expected}});
 writeFileSync(out+'/'+name+'.hrgui.json',text);
 cases.push({name,id,expected});
}
const control={Vc1:90,Lc1:45,Ap1:120,Lp1:20,Vc2:70,Lc2:38,Ap2:90,Lp2:23};
add('sealed','sealed',{Vrc:60,Lrc:40},'Enclosed rear chamber, no port');
add('reflex','bass-reflex',{Vrc:60,Lrc:40,Ap:80,Lpt:18},'One external radiator, internal air displaced only once');
add('series','bp6s',control,'P2 joins C2 and C1, only P1 vents');
for(const modes of [['ratio','manual'],['manual','ratio'],['ratio','ratio']])
 add('series-'+modes.join('-'),'bp6s',control,'Keep ratio depths fixed and preserve both source depths',{chamberDepthModes:{Lc1:modes[0],Lc2:modes[1]}});
const driver={Sd:731.1,Bl:21.96,Cms:6.83e-5,Rms:16.98,Mmd:369.11,Le:3.37,Re:3.45};
const ttl={...driver,space:1,Eg:76.1,Vc1:98.5,Lc1:50,Ap1:588.3,Lp1:55.7,Vc2:92.6,Lc2:273.4,Ap2:300,Lp2:.01,Lo1:25,Lo2:75.2};
const series=(name,delta,expected)=>add(name,'bp6s',{...ttl,...delta},expected);
series('ttl',{},'C2 near path 198.2 cm and closed path 75.2 cm, estimated motor too deep for folded strip');
series('inverse',{Vc2:3,Lc2:4,Lp2:273.4,Lo1:0,Lo2:0},'Long P2 remains internal coupling. Refuse crossing or false motor fit');
add('eighth','bp8s',{...control,Vc3:65,Lc3:32,Ap3:150,Lp3:40,Lp1:215},'P1 joins C1 and C3 without entering C2. Only P3 vents');
for(const flip of [false,true]){
 const [a,b]=flip?[[6,80,12,35],[120,40,750,57]]:[[120,40,750,57],[6,80,12,35]];
 const chamber=(i,x)=>Object.fromEntries(['Vc','Lc','Ap','Lp'].map((k,j)=>[k+i,x[j]]));
 add(flip?'parallel-swapped':'parallel','bp6p',{...chamber(1,a),...chamber(2,b)},'Two outlets. Swap complete branches, keep driver orientation');
}
for(const [name,Lpt] of [['elbow',70],['repeated',200],['repeated-plus',200.01]])
 add(name,'bass-reflex',{Vrc:150,Lrc:60,Ap:80,Lpt},'Fixed depth. If routed internally check bend count, full length, exits and displacement',{chamberDepthModes:{Lrc:'ratio'}});
for(const s of [.75,1,1.25])
 add('scaled-'+s,'bass-reflex',{Sd:350*s*s,Vrc:90*s**3,Lrc:45*s,Ap:80*s*s,Lpt:32*s},'Geometrically similar, compare normalized lengths and placement',{hornrespDriver:{dimensionsCm:{diameter:26*s,depth:12*s}}});
for(const depth of [5,24.99,25,25.01,35])
 add('motor-'+depth,'sealed',{...driver,Vrc:depth*2,Lrc:depth},'Entered 40 × 25 cm motor. Depth below 25 cannot fit on intended end wall',{hornrespDriver:{dimensionsCm:{diameter:40,depth:25}},chamberDepthModes:{Lrc:'ratio'}});
// V133 folded reference changes family near 59.215 cm (bisection on 59..60).
const transition=59.215;
for(const Lo2 of [.01,10,35,...[-.01,.01].map(x=>+(transition+x).toFixed(4)),75.19,75.21,100,130,135,165,190,215,225,250,273.39])
 series('tap-'+Lo2,{Lo2},'Conserve Lo2 and 273.4 − Lo2 even at family changes. Never move driver to force fit');
for(const Lp2 of [0,.0001,.001,.0099,.0101,.1,1,5])
 series('gap-'+Lp2,{Lp2},'Keep aperture open with exact length');
for(const Lp2 of [0,.01])series('terminal-gap-'+Lp2,{Lo2:273.39,Lp2},'Keep the coupling in the network when a folded reference cannot be placed');
for(const Ap2 of [80,338.7,400,1970,2200])
 series('step-'+Ap2,{Ap2},'Preserve area transition, refuse impossible openings');
for(const [name,l] of [['early',[.1,1,250,80]],['late',[80,250,1,.1]],['spread',[.1,200,120,.1]]]){
 const a=[140,140,1600,90,2400];
 add('horn-'+name,'th',{rear_kind:'none',Vrc:0,Lrc:0,Ap:0,Lpt:0},'Taps at stations 2 and 4. Preserve expansion, contraction and short end segments',{taps:[2,4],sections:{main:l.map((l,i)=>({l,a:a[i],b:a[i+1],profile:['Cyl','Exp','Con','Par'][i]}))}});
}
writeFileSync(out+'/cases.json',JSON.stringify(cases,null,2));
