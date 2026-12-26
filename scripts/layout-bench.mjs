import {readFileSync,writeFileSync} from 'node:fs';
import {catalog} from '../solver-catalog.js';
import {previewLockedChambers,chamberModeKeys} from '../chamber-depth-mode.js';
class E{
 constructor(tag){this.tag=tag;this.attrs={};this.dataset={};this.children=[];this.classList={add(){}}}
 setAttribute(k,v){this.attrs[k]=String(v)}getAttribute(k){return this.attrs[k]??null}removeAttribute(k){delete this.attrs[k]}
 append(...n){this.children.push(...n)}replaceChildren(...n){this.children=n}appendChild(n){this.append(n);return n}
 querySelectorAll(selector){return flatten(this).filter(n=>selector.split(",").some(s=>{const [tag,cl]=s.split(".");return (!tag||n.tag===tag)&&(!cl||(n.attrs.class||n.className||"").split(/\s+/).includes(cl))}))}
 querySelector(s){return this.querySelectorAll(s)[0]??null}
}
const flatten=n=>typeof n==="string"?[]:[n,...n.children.flatMap(flatten)];
const doc={createElement:t=>new E(t),createElementNS:(_,t)=>new E(t),createTextNode:t=>t};
globalThis.document=doc;
// Run with node scripts/layout-bench.mjs <record directory> <output.json> [source directory].
const root=process.argv[4]||'.',render=(await import(new URL('file://'+process.cwd()+'/'+root+'/visuals.js'))).renderSchematic;
const read=name=>JSON.parse(readFileSync(process.argv[2]+'/'+name,'utf8'));
const sets={};
let portRouter;
if(process.env.AVOID){const {AvoidLib}=await import('libavoid-js');await AvoidLib.load();portRouter=(await import('./avoid-adapter.mjs')).avoidAdapter(AvoidLib.getInstance());}
function measure(name,group,key,value){
 const {record}=read(name+'.hrgui.json');
 if(key)record.values[key]=value;
 const before=JSON.stringify(record),t=catalog.templates.find(t=>t.id===record.id),locks=previewLockedChambers(record,t);
 const auto=locks.length<Math.max(1,chamberModeKeys(t).length),container=new E('div');
 const start=performance.now();
 render(container,record,t,'metric',{nativeCabinet:true,portRouter,layoutKey:group==='all'?name:group,compactFallback:true,compactRouting:true,autoLayout:auto,
  previewDepthLocks:locks,preferInternalPorts:auto,preferDriverDistance:true,optimizeSeriesRail:auto,showEndSections:false});
 const ms=performance.now()-start,nodes=flatten(container).map(n=>n.attrs),a=nodes.find(n=>n?.viewBox);
 const ports=nodes.filter(n=>n?.['data-centerline-cm']||n?.['data-reference-centerline-cm']);
 const shape=[],paths=[];
 let hard=0,truth=0;
 for(const n of ports){
  const id=n['data-component']||n['data-acoustic-component'],pts=JSON.parse(n['data-centerline-cm']||n['data-reference-centerline-cm']);
  const length=pts.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1]),0);
  const field=id==='rearport'?'Lpt':id.replace('port','Lp').replace('chamber','Lc');
  if(Math.abs(length-record.values[field])>1e-6)hard++;
  shape.push([id,!!n['data-external-port'],pts.slice(1).map((p,i)=>p.map((v,j)=>Math.sign(v-pts[i][j])))]);
  paths.push(pts);
 }
 const fallback=a['data-schematic-fallback'];
 if(t.family==='direct'&&(!(+a['data-size-scale']>0)&&a['data-schematic-not-to-scale']!=='true'||fallback&&!flatten(container).some(n=>n.tag==='summary')))truth++;
 if(JSON.stringify(record)!==before||/NaN|undefined|Infinity/.test(JSON.stringify(a)))hard++;
 const depths=nodes.filter(n=>n?.['data-entered-depth-cm']&&Math.abs(+n['data-entered-depth-cm']-n['data-depth-cm'])>1e-6).length;
 const result={name,value,ms,hard,truth,depths,kind:fallback||a['data-placement']||'horn',shape:JSON.stringify(shape),paths};
 (sets[group]??=[]).push(result);
}
for(const c of read('cases.json'))measure(c.name,'all');
for(const [name,group,key,lo,delta,n] of [['reflex','threshold','Lpt',22,.25,81],['elbow','long','Lpt',43,.25,81],['repeated','fold','Lpt',199,.1,21],['series','series','Lp1',20,.01,12],['ttl','tap','Lo2',59,.02,21]]){
 for(let i=0;i<n;i++)measure(name,group,key,lo+i*delta);
}
for(const [group,rows] of Object.entries(sets)){
 const times=rows.map(r=>r.ms).sort((a,b)=>a-b),q=p=>times[Math.ceil(times.length*p)-1].toFixed(2);
 const changes=rows.slice(1).filter((r,i)=>r.shape!==rows[i].shape||r.kind!==rows[i].kind).length;
 const sum=k=>rows.reduce((s,r)=>s+r[k],0);
 console.log(group,rows.length,q(.5),q(.95),changes,sum('hard'),sum('truth'),sum('depths'),rows.reduce((a,b)=>a.ms>b.ms?a:b).name,q(1));
}
writeFileSync(process.argv[3],JSON.stringify(sets));
